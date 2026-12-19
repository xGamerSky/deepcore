/**
 * Schutzzone der Basis (seit 0.6.13).
 *
 * Die Basis mit Verkauf, Shop und Lager steht mitten in der abbaubaren Welt. Damit niemand die
 * Gebäude untergräbt oder zubaut, gilt um jedes Gebäude eine Schutzzone:
 *  - waagerecht: die Grundfläche plus BASE_PAD Blöcke nach vorn, hinten, links und rechts
 *  - senkrecht: BASE_PAD Blöcke unter dem Boden bis BASE_PAD Blöcke über dem Dach
 * Dort (und im Gebäude selbst) wird nichts gesetzt und nichts abgebaut.
 * Tor und Laternen am Platz sind mit einem kleinen Rand geschützt, damit sie nicht in der Luft hängen.
 */
import { GameConfig } from '../core/GameConfig.js';
import { BLUEPRINTS, blueprintSize, validateBlueprint } from './Blueprints.js';
import { CUSTOM_BLUEPRINTS } from './CustomBlueprints.js';

/** Abstand (Blöcke) um die Gebäude, in dem nicht gebaut/abgebaut wird */
export const BASE_PAD = 5;
export const BASE_MSG = 'Schutzzone der Basis – rund um die Gebäude wird nicht gebaut und nicht abgebaut.';

/** Bauplan wie in Environment.buildStations: eigener Plan, falls gültig, sonst Standard */
export function pickBlueprint(name) {
  const custom = CUSTOM_BLUEPRINTS?.[name];
  if (custom && !validateBlueprint(custom).length) return custom;
  return BLUEPRINTS[name];
}

/** Lampen an der Basis (Ecke x/z) – auch von Environment genutzt */
export const LAMP_POSTS = [
  [-4, 37],
  [5, 37],
  [-15, 38],
  [16, 38],
  [-15, 52],
  [16, 52],
];
/** Tor an der Basis (Ecke x/z) */
export const GATE_POS = [-4, GameConfig.world.baseZ + 3];

/** Grundfläche eines um (cx,cz) zentrierten Gebäudes: x0/z0 inklusive, x1/z1 exklusiv */
export function centeredRect(name, cx, cz) {
  const { w, d, h } = blueprintSize(pickBlueprint(name));
  const x0 = cx - Math.floor(w / 2),
    z0 = cz - Math.floor(d / 2);
  return { x0, z0, x1: x0 + w, z1: z0 + d, h };
}

let boxes = null;
/** Geschützte Quader { x0,x1,z0,z1 (exklusiv), y0,y1 (inklusive) } */
export function baseBoxes() {
  if (boxes) return boxes;
  const st = GameConfig.stations;
  const P = BASE_PAD;
  boxes = [];
  for (const [name, s] of [['sellStall', st.sell], ['shop', st.shop], ['storage', st.storage]]) {
    const r = centeredRect(name, s.x, s.z);
    boxes.push({ x0: r.x0 - P, x1: r.x1 + P, z0: r.z0 - P, z1: r.z1 + P, y0: -P, y1: r.h - 1 + P });
  }
  const small = (name, x, z) => {
    const { w, d, h } = blueprintSize(pickBlueprint(name));
    boxes.push({ x0: x - 1, x1: x + w + 1, z0: z - 1, z1: z + d + 1, y0: -2, y1: h });
  };
  small('gate', ...GATE_POS);
  for (const [x, z] of LAMP_POSTS) small('lampPost', x, z);
  return boxes;
}

/** Liegt der Block (x,y,z) in der Schutzzone der Basis? */
export function baseProtected(x, y, z) {
  for (const b of baseBoxes()) if (x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1 && y >= b.y0 && y <= b.y1) return true;
  return false;
}

/** Liegt die Spalte (x,z) irgendwo in der Schutzzone (egal in welcher Höhe)? */
export function baseColumn(x, z) {
  for (const b of baseBoxes()) if (x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1) return true;
  return false;
}
