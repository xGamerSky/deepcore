/**
 * Basis-Gebäude: Standorte, Grundflächen und Schutzzone.
 *
 * Verkauf, Shop und Lager stehen seit 0.7 nicht mehr fest am Spawn: Sie lassen sich abbauen und
 * anderswo neu aufstellen. Die Standorte liegen je Planet im Spielstand (WorldState.base):
 *   { sell|shop|storage: { x, y, z, r } | null,  home: { x, y, z, yaw },  gate: boolean }
 *  - x/z = kleinste Ecke der (gedrehten) Grundfläche, y = Höhe des Bodens, auf dem man steht
 *  - r   = Drehung: Vorderseite zeigt nach 0 Norden (-z), 1 Osten (+x), 2 Süden (+z), 3 Westen (-x)
 *  - null = abgebaut, wartet auf einen neuen Platz (Bau-Modus [B])
 *  - home = Startpunkt und Ziel der Rückkehr [H], zieht mit dem Lager um
 *  - gate = Tor und Laternen am ursprünglichen Platz (verschwinden, wenn dort nichts mehr steht)
 *
 * Um jedes Gebäude gilt eine Schutzzone, in der nichts gesetzt und nichts abgebaut wird:
 * Grundfläche plus BASE_PAD Blöcke rundum, dazu BASE_PAD Blöcke unter dem Boden und über dem Dach.
 */
import { GameConfig } from '../core/GameConfig.js';
import { BLUEPRINTS, blueprintSize, validateBlueprint } from './Blueprints.js';
import { CUSTOM_BLUEPRINTS } from './CustomBlueprints.js';

/** Abstand (Blöcke) um die Gebäude, in dem nicht gebaut/abgebaut wird */
export const BASE_PAD = 5;
export let BASE_MSG = 'Schutzzone der Basis – rund um die Gebäude wird nicht gebaut und nicht abgebaut.';
const MINING_MSG = BASE_MSG;
/** Abenteuermodus: Siedlungen und Dungeons sind geschützt */
let guard = null;
export function setGuard(world) {
  guard = world?.adventure ? world.gen.sites : null;
  BASE_MSG = guard ? 'Siedlungen und Dungeons sind geschützt – hier wird nicht gebaut und nicht abgebaut.' : MINING_MSG;
}

/** Die drei Basis-Gebäude: Bauplan, Name und Symbol */
export const STATIONS = {
  sell: { blueprint: 'sellStall', name: 'Verkaufsstation', icon: '💰', color: '#ffd23f' },
  shop: { blueprint: 'shop', name: 'Shop', icon: '🛒', color: '#4f8fe8' },
  storage: { blueprint: 'storage', name: 'Gemeinsames Lager', icon: '📦', color: '#e8862c' },
};
export const STATION_KEYS = Object.keys(STATIONS);

/** Richtung der Vorderseite je Drehung */
export const FRONT_DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Bauplan: eigener Plan, falls gültig, sonst Standard */
const picked = {};
export function pickBlueprint(name) {
  if (picked[name]) return picked[name];
  const custom = CUSTOM_BLUEPRINTS?.[name];
  const errors = custom ? validateBlueprint(custom) : [];
  if (errors.length) console.warn(`[blueprint] Eigener Plan "${name}" ungültig, nutze Standard:`, errors);
  return (picked[name] = custom && !errors.length ? custom : BLUEPRINTS[name]);
}

/** Lampen am ursprünglichen Platz (Ecke x/z) – auch von Environment genutzt */
export const LAMP_POSTS = [
  [-4, 37],
  [5, 37],
  [-15, 38],
  [16, 38],
  [-15, 52],
  [16, 52],
];
/** Tor am ursprünglichen Platz (Ecke x/z) */
export const GATE_POS = [-4, GameConfig.world.baseZ + 3];

/** Grundfläche eines Gebäudes: x0/z0 inklusive, x1/z1 exklusiv, y0 = Boden, h = Höhe */
export function stationRect(key, p) {
  const { w, d, h } = blueprintSize(pickBlueprint(STATIONS[key].blueprint), p.r);
  return { x0: p.x, z0: p.z, x1: p.x + w, z1: p.z + d, y0: p.y, h };
}

/** Ursprünglicher Standort (Spawn) */
function defaultStation(key) {
  const s = GameConfig.stations[key];
  const { w, d } = blueprintSize(pickBlueprint(STATIONS[key].blueprint));
  return { x: s.x - Math.floor(w / 2), y: 0, z: s.z - Math.floor(d / 2), r: 0 };
}

const isDefault = (key, p) => {
  const q = defaultStation(key);
  return !!p && p.x === q.x && p.y === q.y && p.z === q.z && p.r === q.r;
};

export function defaultBase() {
  const base = { home: { ...GameConfig.world.spawn }, gate: true };
  for (const k of STATION_KEYS) base[k] = defaultStation(k);
  return base;
}

/** Standorte aus dem Spielstand übernehmen (fehlende/ungültige Angaben = ursprünglicher Platz) */
export function loadBase(data) {
  const base = defaultBase();
  if (!data || typeof data !== 'object') return base;
  const num = (...v) => v.every(Number.isFinite);
  for (const k of STATION_KEYS) {
    const p = data[k];
    if (p === null) base[k] = null;
    else if (p && num(p.x, p.y, p.z)) base[k] = { x: p.x | 0, y: p.y | 0, z: p.z | 0, r: (p.r | 0) & 3 };
  }
  const h = data.home;
  if (h && num(h.x, h.y, h.z, h.yaw)) base.home = { x: h.x, y: h.y, z: h.z, yaw: h.yaw };
  base.gate = data.gate !== false;
  return base;
}

/** Tor & Laternen verschwinden, sobald kein Gebäude mehr am ursprünglichen Platz steht */
export function updateGate(base) {
  base.gate = base.gate && STATION_KEYS.some((k) => isDefault(k, base[k]));
}

/** Startpunkt vor der Mitte der Vorderseite des Lagers, Blick vom Gebäude weg */
export function homeInFrontOf(key, p) {
  const r = stationRect(key, p);
  const [fx, fz] = FRONT_DIR[p.r];
  const cx = (r.x0 + r.x1) / 2,
    cz = (r.z0 + r.z1) / 2;
  const dist = 2.5;
  return {
    x: fx ? (fx > 0 ? r.x1 + dist : r.x0 - dist) : cx,
    y: p.y + 0.05,
    z: fz ? (fz > 0 ? r.z1 + dist : r.z0 - dist) : cz,
    yaw: Math.atan2(fx, fz),
  };
}

// ------------------------------------------------------------------ Schutzzone (aktuelle Welt)

let layout = defaultBase();
let boxes = null;

/** Standorte der gerade geladenen Welt setzen (beim Start und nach jedem Umzug) */
export function setBaseLayout(base) {
  layout = base || defaultBase();
  boxes = null;
}

/** Geschützter Quader eines Gebäudes { x0,x1,z0,z1 (exklusiv), y0,y1 (inklusive) } */
export function stationZone(key, p) {
  const P = BASE_PAD;
  const r = stationRect(key, p);
  return { x0: r.x0 - P, x1: r.x1 + P, z0: r.z0 - P, z1: r.z1 + P, y0: r.y0 - P, y1: r.y0 + r.h - 1 + P };
}

function baseBoxes() {
  if (boxes) return boxes;
  boxes = [];
  for (const k of STATION_KEYS) if (layout[k]) boxes.push(stationZone(k, layout[k]));
  if (layout.gate) {
    const small = (name, x, z) => {
      const { w, d, h } = blueprintSize(pickBlueprint(name));
      boxes.push({ x0: x - 1, x1: x + w + 1, z0: z - 1, z1: z + d + 1, y0: -2, y1: h });
    };
    small('gate', ...GATE_POS);
    for (const [x, z] of LAMP_POSTS) small('lampPost', x, z);
  }
  return boxes;
}

/** Liegt der Block (x,y,z) in der Schutzzone der Basis? */
export function baseProtected(x, y, z) {
  if (guard) return guard.guarded(x, y, z);
  for (const b of baseBoxes()) if (x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1 && y >= b.y0 && y <= b.y1) return true;
  return false;
}
