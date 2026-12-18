/**
 * Grundbesitz (wie die Grenzen in Die Siedler).
 *
 * Das Grundstück (320 × 320 m) ist in Sektoren zu 32 × 32 m geteilt. Neue Welten besitzen nur
 * das ursprüngliche 64 × 64-Grundstück vor der Basis (4 Sektoren). Weitere Sektoren vermisst ein
 * Vermessungsturm: Er steht auf eigenem Land, braucht Strom und kostet je Sektor Credits.
 *
 * state.land = Set der Sektor-Schlüssel "sx,sz" (null = alles gehört euch, alte Spielstände).
 * Graben, Bauen, Sprengen und Maschinen gehen nur auf eigenem Land.
 */
import { GameConfig } from '../core/GameConfig.js';

export const SECTOR = 32;
/** Hinweis, wenn etwas auf noch nicht vermessenem Land passieren soll */
export const LAND_MSG = 'Dieses Land gehört euch noch nicht – mit einem Vermessungsturm erschließen.';
const W = GameConfig.world;
export const SECTORS_X = Math.ceil((W.maxX - W.minX + 1) / SECTOR);
export const SECTORS_Z = Math.ceil((W.maxZ - W.minZ + 1) / SECTOR);

export const sectorKey = (sx, sz) => sx + ',' + sz;
export const sectorOf = (x, z) => [Math.floor((x - W.minX) / SECTOR), Math.floor((z - W.minZ) / SECTOR)];

/** Blockbereich eines Sektors (inklusive) */
export function sectorRect(sx, sz) {
  const x0 = W.minX + sx * SECTOR,
    z0 = W.minZ + sz * SECTOR;
  return { x0, z0, x1: Math.min(W.maxX, x0 + SECTOR - 1), z1: Math.min(W.maxZ, z0 + SECTOR - 1) };
}

/** Alle Sektor-Schlüssel des Grundstücks */
export function allSectors() {
  const out = [];
  for (let sx = 0; sx < SECTORS_X; sx++) for (let sz = 0; sz < SECTORS_Z; sz++) out.push(sectorKey(sx, sz));
  return out;
}

/** Startgebiet: das ursprüngliche 64 × 64-Grundstück (x/z -32..31) direkt vor der Basis */
export function startLand() {
  const out = new Set();
  for (let x = -32; x < 32; x += SECTOR) for (let z = -32; z < 32; z += SECTOR) out.add(sectorKey(...sectorOf(x, z)));
  return out;
}

/** Für den Spielstand: Liste der Sektoren oder 'all' */
export const serializeLand = (land) => (land ? [...land] : 'all');

/** Gehört die Spalte (x,z) euch? */
export function ownsLand(state, x, z) {
  const land = state?.land;
  if (!land) return true;
  const [sx, sz] = sectorOf(x, z);
  return land.has(sectorKey(sx, sz));
}

/** Preis für den nächsten Sektor (steigt mit jedem vermessenen Sektor) */
export function landCost(owned) {
  const n = Math.max(0, owned - 4);
  return Math.round((1200 * Math.pow(1.09, n)) / 50) * 50;
}

/** Abstand eines Punkts zu einem Sektor (0 = liegt darin) */
export function distToSector(x, z, sx, sz) {
  const r = sectorRect(sx, sz);
  const dx = Math.max(r.x0 - x, 0, x - (r.x1 + 1)),
    dz = Math.max(r.z0 - z, 0, z - (r.z1 + 1));
  return Math.hypot(dx, dz);
}

/** Vermessungsreichweite eines Turms (m), wächst mit der Stufe */
export const surveyRange = (m) => 24 + 10 * (m.level || 0);
/** Vermessungsdauer eines Sektors in Sekunden (bei voller Netzversorgung kürzer) */
export const SURVEY_TIME = 90;

/** Noch nicht vermessene Sektoren in Reichweite eines Turms, der nächste zuerst */
export function surveyTargets(state, m) {
  if (!state.land) return [];
  const cx = m.x + 0.5,
    cz = m.z + 0.5;
  const range = surveyRange(m);
  const out = [];
  for (let sx = 0; sx < SECTORS_X; sx++)
    for (let sz = 0; sz < SECTORS_Z; sz++) {
      const k = sectorKey(sx, sz);
      if (state.land.has(k)) continue;
      const d = distToSector(cx, cz, sx, sz);
      if (d <= range) out.push({ k, sx, sz, d });
    }
  return out.sort((a, b) => a.d - b.d);
}

/**
 * Land beim Laden festlegen: gespeicherte Liste übernehmen; neue Welten/Planeten bekommen das
 * Startgebiet; alte Spielstände (schon bebaut, aber ohne Landliste) behalten das ganze Grundstück.
 */
export function loadLand(data) {
  if (data.land === 'all') return null;
  if (Array.isArray(data.land)) return new Set(data.land);
  const used = (data.machines && data.machines.length) || (data.terrain && Object.keys(data.terrain).length);
  return used ? null : startLand();
}
