/**
 * Basis-Gebäude (Verkauf, Shop, Lager) neu aufstellen: gemeinsame Regeln für Host (Prüfung)
 * und Client (Vorschau im Bau-Modus) sowie das Einebnen des Bauplatzes durch den Host.
 */
import { MACHINES } from './MachineRegistry.js';
import { BLOCKS, BLOCK_BY_KEY, SOLID } from '../world/BlockRegistry.js';
import { STATIONS, STATION_KEYS, FRONT_DIR, stationRect, stationZone } from '../world/BaseZone.js';

/** So viele Blöcke dürfen Hügel abgetragen bzw. Senken aufgefüllt werden */
export const MAX_CUT = 5;
export const MAX_FILL = 5;
/** Reichweite beim Aufstellen (Abstand Spieler – Grundfläche) */
export const STATION_REACH = 20;
const TREE_R = 4;

const isTree = (id) => {
  const t = BLOCKS[id]?.type;
  return t === 'wood' || t === 'leaves' || t === 'plant';
};
const overlaps = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

/** Fläche, die eingeebnet wird: Grundfläche + 1 Block rundum, vor dem Eingang 3 Blöcke */
export function levelRect(key, p) {
  const r = stationRect(key, p);
  const [fx, fz] = FRONT_DIR[p.r];
  return { x0: r.x0 - (fx < 0 ? 3 : 1), x1: r.x1 + (fx > 0 ? 3 : 1), z0: r.z0 - (fz < 0 ? 3 : 1), z1: r.z1 + (fz > 0 ? 3 : 1) };
}

/**
 * Standort, wenn auf Block (bx, by, bz) gezielt wird: Das Gebäude beginnt am Zielblock und
 * erstreckt sich in Blickrichtung (dx, dz) vom Spieler weg.
 */
export function stationOrigin(key, bx, by, bz, r, dx, dz) {
  const q = stationRect(key, { x: 0, y: 0, z: 0, r });
  const w = q.x1,
    d = q.z1;
  if (Math.abs(dx) > Math.abs(dz)) return { x: dx > 0 ? bx : bx - w + 1, y: by + 1, z: bz - Math.floor(d / 2), r };
  return { x: bx - Math.floor(w / 2), y: by + 1, z: dz > 0 ? bz : bz - d + 1, r };
}

/** Drehung, bei der die Vorderseite zum Spieler zeigt (Blickrichtung dx, dz) */
export function facingRotation(dx, dz) {
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 3 : 1;
  return dz > 0 ? 0 : 2;
}

/** Prüft einen Standort. @returns {string|null} Grund, warum es nicht geht */
export function checkStation(state, key, p, players = [], placer = null) {
  if (!STATIONS[key]) return 'Unbekanntes Gebäude.';
  if (state.base[key]) return 'Dieses Gebäude steht schon.';
  const w = state.world,
    gen = w.gen;
  const r = stationRect(key, p);
  const lv = levelRect(key, p);
  const zone = stationZone(key, p);
  const ground = gen.surfaceTop(Math.floor(p.x), Math.floor(p.z));
  if (p.y < Math.min(-4, ground - 4) || p.y > Math.max(45, ground + 6)) return 'Nur an der Oberfläche möglich.';
  if (!gen.inBounds(zone.x0, zone.z0) || !gen.inBounds(zone.x1, zone.z1)) return 'Zu nah am Rand der Welt.';
  if (placer) {
    const d = Math.hypot(Math.max(r.x0 - placer[0], 0, placer[0] - r.x1), Math.max(r.z0 - placer[2], 0, placer[2] - r.z1));
    if (d > STATION_REACH) return 'Zu weit entfernt.';
  }
  for (const q of players) if (q && q[0] > r.x0 - 0.4 && q[0] < r.x1 + 0.4 && q[2] > r.z0 - 0.4 && q[2] < r.z1 + 0.4 && q[1] > p.y - 6 && q[1] < p.y + r.h + 1) return 'Da steht jemand.';
  // Abstand zu den anderen Basis-Gebäuden
  const wide = { x0: r.x0 - 1, x1: r.x1 + 1, z0: r.z0 - 1, z1: r.z1 + 1 };
  for (const k of STATION_KEYS) if (state.base[k] && overlaps(wide, stationRect(k, state.base[k]))) return 'Zu nah an einem anderen Gebäude der Basis.';
  // In der Schutzzone ließe sich nichts mehr ändern -> sie muss frei von eigenen Bauten sein
  for (const m of state.machines.values()) {
    const s = MACHINES[m.type]?.size || 1;
    if (m.baseY >= zone.y0 - 1 && m.baseY <= zone.y1 && overlaps(zone, { x0: m.x, x1: m.x + s, z0: m.z, z1: m.z + s })) return 'Im Umkreis von 5 Blöcken steht noch eine Maschine.';
  }
  const has = state.placed.size || state.chests.size;
  if (has)
    for (let x = zone.x0; x < zone.x1; x++)
      for (let z = zone.z0; z < zone.z1; z++)
        for (let y = zone.y0; y <= zone.y1; y++) {
          const k = `${x},${y},${z}`;
          if (state.placed.has(k) || state.chests.has(k)) return 'Im Umkreis von 5 Blöcken stehen noch selbst gesetzte Blöcke oder Kisten.';
        }
  // Gelände: Hügel bis MAX_CUT abtragen, Senken bis MAX_FILL auffüllen, freier Himmel darüber
  for (let x = lv.x0; x < lv.x1; x++)
    for (let z = lv.z0; z < lv.z1; z++) {
      for (let y = p.y + MAX_CUT; y <= p.y + 24; y++) {
        const id = w.getBlock(x, y, z);
        if (id && SOLID[id] && !isTree(id)) return 'Das Gelände ist hier zu steil.';
      }
      let deep = 0;
      while (deep <= MAX_FILL && !groundAt(w, x, p.y - 1 - deep, z)) deep++;
      if (deep > MAX_FILL) return 'Der Boden fällt hier zu tief ab.';
    }
  return null;
}

const groundAt = (w, x, y, z) => {
  const id = w.getBlock(x, y, z);
  return !!SOLID[id] && !isTree(id);
};

/**
 * Host: Bauplatz vorbereiten – Bäume fällen, Hügel abtragen, Senken auffüllen, Kiesboden legen.
 * set(x, y, z, id) ändert einen Block (und meldet ihn den Mitspielern).
 */
export function levelSite(state, key, p, set) {
  const w = state.world;
  const r = stationRect(key, p);
  const lv = levelRect(key, p);
  const others = STATION_KEYS.filter((k) => k !== key && state.base[k]).map((k) => stationRect(k, state.base[k]));
  const top = p.y + Math.max(r.h, 6) + 1;
  const cells = [];
  for (let x = lv.x0; x < lv.x1; x++) for (let z = lv.z0; z < lv.z1; z++) if (!others.some((o) => x >= o.x0 && x < o.x1 && z >= o.z0 && z < o.z1)) cells.push([x, z]);

  // Bäume, die in den Bauplatz ragen: Stamm vollständig fällen …
  const seen = new Set();
  const trunks = [];
  const queue = [];
  const visit = (x, y, z) => {
    const k = `${x},${y},${z}`;
    if (seen.has(k) || BLOCKS[w.getBlock(x, y, z)]?.type !== 'wood' || state.placed.has(k)) return;
    seen.add(k);
    queue.push([x, y, z]);
  };
  for (const [x, z] of cells) for (let y = p.y - 1; y <= top; y++) visit(x, y, z);
  while (queue.length && trunks.length < 1500) {
    const c = queue.shift();
    trunks.push(c);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) if (dx || dy || dz) visit(c[0] + dx, c[1] + dy, c[2] + dz);
  }
  for (const [x, y, z] of trunks) set(x, y, z, 0);
  // … und das Laub, das an keinem stehenden Stamm mehr hängt
  const loose = new Map();
  for (const [x, y, z] of trunks)
    for (let dx = -TREE_R; dx <= TREE_R; dx++)
      for (let dz = -TREE_R; dz <= TREE_R; dz++)
        for (let dy = -2; dy <= TREE_R; dy++) if (BLOCKS[w.getBlock(x + dx, y + dy, z + dz)]?.type === 'leaves') loose.set(`${x + dx},${y + dy},${z + dz}`, [x + dx, y + dy, z + dz]);
  const held = (x, y, z) => {
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let dy = -3; dy <= 1; dy++) if (BLOCKS[w.getBlock(x + dx, y + dy, z + dz)]?.type === 'wood') return true;
    return false;
  };
  for (const [x, y, z] of loose.values()) if (!held(x, y, z)) set(x, y, z, 0);

  // Hügel abtragen (von oben, damit nichts nachrutscht)
  for (const [x, z] of cells) for (let y = top; y >= p.y; y--) if (w.getBlock(x, y, z)) set(x, y, z, 0);
  // Senken von unten auffüllen, oben Kies
  const DIRT = BLOCK_BY_KEY.dirt.id,
    GRAVEL = BLOCK_BY_KEY.gravel.id;
  for (const [x, z] of cells) {
    let y = p.y - 1;
    while (y > p.y - 2 - MAX_FILL && !groundAt(w, x, y, z)) y--;
    for (y++; y < p.y - 1; y++) set(x, y, z, DIRT);
    // Kies nur auf festem Untergrund (sonst würde er fallen)
    set(x, p.y - 1, z, SOLID[w.getBlock(x, p.y - 2, z)] ? GRAVEL : DIRT);
  }
}
