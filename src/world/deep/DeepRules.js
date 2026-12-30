/**
 * Regeln der Tiefe (seit 0.17): was in den Truhen liegt, womit Tore aufgehen und was das Tiefenvolk tauscht.
 * Host und Oberfläche benutzen dieselben Funktionen. Gemeinsamer Stand des Teams in meta.deepState:
 *   keys: Schlüssel am Bund · gates: { "planet:ort#nr": 1 } offen · maps: [{ p, x, y, z }] Schatzkarten
 *   finds: [{ s, d, p }] Mineralien · heart: { planet: 1 } geborgene Herzen
 */
import { hash3 } from '../Noise.js';
import { BLOCKS, BLOCK_BY_KEY, resourceValue } from '../BlockRegistry.js';

export const MAX_FINDS = 300;
export const HEART_CORES = 25;

export const deepState = (meta) => (meta.deepState ||= { keys: 0, gates: {}, maps: [], finds: [], heart: {} });
export const gateKey = (planet, site, i) => `${planet}:${site.key}#${i}`;
export const folkKey = (planet, site, i) => `${planet}:${site.key}#${i}`;

/** Änderung vom Host übernehmen (Ereignis ['dp', was, Wert]) */
export function applyDeep(meta, what, v) {
  const st = deepState(meta);
  if (what === 'keys' || what === 'maps' || what === 'finds') st[what] = v;
  else if (what === 'gate') st.gates[v] = 1;
  else if (what === 'heart') st.heart[v] = 1;
  else if (what === 'find') st.finds.push(v);
}

const same = (c, x, y, z) => c.x === x && c.y === y && c.z === z;

/** Ort aus seiner Mitte (Nachrichten nennen nur die), oder null */
export function siteAt(gen, x, y, z) {
  const s = gen.deep?.near(x, y, z);
  return s && s.x === x && s.y === y && s.z === z ? s.ready() : null;
}

/** Truhen hinter verschlossenen Toren – auch wenn jemand einen anderen Weg hinein findet. Liefert den Grund oder '' */
export function lockedDeep(state, planet, x, y, z) {
  const site = state.world.gen.deep?.near(x, y, z);
  if (!site) return '';
  const i = (site.ready().gates || []).findIndex((g) => g.chests.some((c) => same(c, x, y, z)));
  if (i < 0 || deepState(state.meta).gates[gateKey(planet, site, i)]) return '';
  return site.gates[i].kind === 'key' ? 'Verriegelt: Das alte Tor braucht einen Tiefenschlüssel.' : 'Verriegelt: Erst müssen die Kristalle in der richtigen Reihenfolge erklingen.';
}

/** Erze der Schicht an dieser Stelle (als Gegenstände) */
export function oresAt(gen, x, y, z) {
  const l = gen.layerFor(x, y, z, -1 - y),
    keys = [...new Set((l.oreIds || []).map((o) => BLOCKS[o.id].drop))].filter((k) => k !== 'none');
  return keys.sort((a, b) => resourceValue(b) - resourceValue(a));
}

/** Truhe in der Tiefe: { items, cores, key, map, mineral: Anzahl Versuche oder 0 } */
export function deepLoot(gen, x, y, z, rand = Math.random) {
  const site = gen.deep?.near(x, y, z)?.ready(),
    behind = site?.gates?.some((g) => g.chests.some((c) => same(c, x, y, z))),
    hoard = site?.hoards?.some((c) => same(c, x, y, z)),
    kind = site?.kind;
  const rich = behind || hoard ? 3 : kind === 'heart' ? 3 : kind === 'city' || kind === 'cache' ? 1.7 : 1;
  const ores = oresAt(gen, x, y, z),
    items = {};
  for (let i = 0; i < 3 && ores.length; i++) {
    // die wertvollsten Erze eher selten
    const k = ores.splice(Math.floor(rand() ** 0.8 * ores.length), 1)[0];
    items[k] = Math.round((3 + rand() * 5) * rich);
  }
  return {
    items,
    cores: rich > 2 ? 1 + Math.floor(rand() * 3) : rand() < 0.3 ? 1 : 0,
    key: !behind && rand() < (kind === 'station' ? 0.6 : kind === 'city' ? 0.12 : 0.22),
    map: kind !== 'cache' && rand() < (rich > 2 ? 0.3 : 0.14),
    mineral: hoard || kind === 'heart' ? 6 : behind ? (rand() < 0.6 ? 4 : 0) : rand() < 0.3 ? 1 : 0,
    hoard,
  };
}

/** Nächste verborgene Schatzkammer, die noch keine Karte hat und noch nicht geleert ist */
export function nearestCache(state, planet, x, y, z) {
  const D = state.world.gen.deep;
  if (!D) return null;
  const maps = deepState(state.meta).maps;
  const from = Math.min(y, -D.from - 80);
  for (const dist of [260, 480, 800]) {
    const hit = D.around(x, from, z, dist).find(({ site: s }) => {
      if (s.kind !== 'cache' || maps.some((m) => m.p === planet && same(m, s.x, s.y, s.z))) return false;
      const c = s.ready().hoards[0];
      return c && state.world.getBlock(c.x, c.y, c.z) === BLOCK_BY_KEY.treasure.id;
    });
    if (hit) return hit.site;
  }
  return null;
}

// ------------------------------------------------------------------ Tiefenvolk

export const FOLK = [
  { title: 'Kristallpflückerin', hello: 'Oh! Ein Oberlicht! Ihr riecht nach Gras. Habt ihr etwas, das in der Sonne gewachsen ist?' },
  { title: 'Schlüsselschmied', hello: 'Die alten Tore? Meine Urgroßmutter hat die Schlüssel gefeilt. Ich mache sie heute noch nach.' },
  { title: 'Steinsammler', hello: 'Pscht … hör genau hin. Jeder Stein summt anders. Keiner klingt wie der andere.' },
];
const FOLK_NAMES = ['Umbra', 'Tikko', 'Molo', 'Fenni', 'Drusa', 'Glimm', 'Orro', 'Pilka', 'Sunna', 'Brumm', 'Nixi', 'Karst'];
export const folkName = (site, i) => FOLK_NAMES[Math.floor(hash3(site.x, i * 7 + 1, site.z, site.y) * FOLK_NAMES.length)];

/** Dinge von oben, die unten niemand hat: [Gegenstand, Menge] */
const SUNNY = [['wheat', 24], ['carrot', 24], ['pumpkin', 12], ['trout', 8], ['carp', 8], ['planks', 60], ['tropicalfish', 4]];
/** Kristalle und Leuchtblöcke, die es sonst nur in den Höhlen gibt: [Gegenstand, Menge] */
const GLOWS = [['crystal_white', 12], ['crystal_violet', 12], ['crystal_green', 12], ['crystal_red', 12], ['crystal_amber', 12], ['glowcap', 16], ['glowmoss', 20], ['glowvine', 16], ['oldgold', 8]];

/** Drei Angebote: [{ give, n, get, m }]; get kann auch 'key', 'map', 'mineral' oder 'energyCores' sein */
export function folkOffers(gen, site, i, round) {
  const r = (n) => hash3(site.x + round * 11, n + i * 40, site.z, site.y ^ 0x5d1),
    from = (l, n, k) => l[(Math.floor(r(n) * l.length) + k) % l.length],
    ores = oresAt(gen, site.x, site.y, site.z);
  const sun = (n, k, f = 1) => {
    const [give, m] = from(SUNNY, n, k);
    return { give, n: Math.round(m * f) };
  };
  if (i === 0)
    return [0, 1, 2].map((k) => {
      const [get, m] = from(GLOWS, 2, k * 2);
      return { ...sun(1, k), get, m };
    });
  if (i === 1)
    return [
      { ...sun(1, 0, 2), get: 'key', m: 1 },
      { give: ores[Math.min(1, ores.length - 1)], n: 14, get: 'map', m: 1 },
      { ...sun(1, 1, 1.5), get: 'energyCores', m: 1 },
    ];
  return [
    { ...sun(1, 0, 1.5), get: 'mineral', m: 1 },
    { give: ores[0], n: 10, get: 'mineral', m: 1 },
    { ...sun(1, 1, 2), get: 'map', m: 1 },
  ];
}

/** Wie oft es ein Angebot je Lieferung gibt: Schlüssel, Karten und Mineralien nur einmal */
export const stockOf = (o) => (['key', 'map', 'mineral'].includes(o.get) ? 1 : 3);
