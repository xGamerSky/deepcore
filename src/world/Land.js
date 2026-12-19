/**
 * Grundbesitz (wie die Grenzen in Die Siedler).
 *
 * Die Welt ist in Sektoren zu 32 × 32 m geteilt. Neue Welten besitzen nur das eingezäunte
 * Start-Grundstück vor der Basis (64 × 64 m, 4 Sektoren). Weitere Sektoren vermisst ein
 * Vermessungsturm: Er steht auf eigenem Land, braucht Strom und kostet je Sektor Credits.
 * Seit 0.6 gibt es keine feste Höchstgrenze mehr – das Land reicht bis in die Biome der ganzen Welt.
 *
 * Sektor-Schlüssel "sx,sz" zählen ab der Ecke des alten Grundstücks (GameConfig.world.plot),
 * damit gespeicherte Sektoren gültig bleiben; Sektoren davor haben negative Nummern.
 *
 * state.land = Set der Sektor-Schlüssel. Graben, Bauen, Sprengen und Maschinen gehen nur auf eigenem Land.
 *
 * Vermessung (seit 0.6.5) wie die Grenzsteine in Die Siedler: Die Grenze springt nicht mehr um einen
 * ganzen Sektor, sondern die Pfähle wandern einzeln Block für Block in den Sektor hinein.
 * state.claims = Map Sektor -> { side, reach[POLES], by }: side = Seite, an der euer Land anliegt
 * ('w','e','n','s'), reach[i] = wie weit (Blöcke, 0…32) Pfahl i schon vorgerückt ist.
 * Alles zwischen der alten Grenze und der Pfahl-Linie gehört euch bereits.
 */
import { GameConfig } from '../core/GameConfig.js';

export const SECTOR = 32;
/** Hinweis, wenn etwas auf noch nicht vermessenem Land passieren soll */
export const LAND_MSG = 'Dieses Land gehört euch noch nicht – mit einem Vermessungsturm erschließen.';
const W = GameConfig.world;
const OX = W.plot.minX,
  OZ = W.plot.minZ;

export const sectorKey = (sx, sz) => sx + ',' + sz;
export const sectorOf = (x, z) => [Math.floor((x - OX) / SECTOR), Math.floor((z - OZ) / SECTOR)];
/** Sektor-Bereich der ganzen Welt (inklusive) */
export const SX0 = sectorOf(W.minX, W.minZ)[0],
  SZ0 = sectorOf(W.minX, W.minZ)[1],
  SX1 = sectorOf(W.maxX, W.maxZ)[0],
  SZ1 = sectorOf(W.maxX, W.maxZ)[1];
/** Anzahl Sektoren der ganzen Welt */
export const SECTOR_TOTAL = (SX1 - SX0 + 1) * (SZ1 - SZ0 + 1);
export const inSectorGrid = (sx, sz) => sx >= SX0 && sx <= SX1 && sz >= SZ0 && sz <= SZ1;

/** Blockbereich eines Sektors (inklusive, auf die Welt begrenzt) */
export function sectorRect(sx, sz) {
  const x0 = OX + sx * SECTOR,
    z0 = OZ + sz * SECTOR;
  return { x0: Math.max(W.minX, x0), z0: Math.max(W.minZ, z0), x1: Math.min(W.maxX, x0 + SECTOR - 1), z1: Math.min(W.maxZ, z0 + SECTOR - 1) };
}

/** Alle Sektoren des alten, festen Grundstücks (320 × 320 m) */
export function plotSectors() {
  const out = new Set();
  const P = W.plot;
  for (let x = P.minX; x <= P.maxX; x += SECTOR) for (let z = P.minZ; z <= P.maxZ; z += SECTOR) out.add(sectorKey(...sectorOf(x, z)));
  return out;
}

/**
 * Basis-Sektoren (x -32..31, z 32..63): Seit 0.6.13 geht die Welt hinter der Weltkante weiter.
 * Die Basis gehört jedem Team von Anfang an, damit dort keine Grundstücksgrenze verläuft.
 */
export function baseSectors() {
  const out = new Set();
  for (let x = -32; x < 32; x += SECTOR) out.add(sectorKey(...sectorOf(x, GameConfig.world.baseZ + 1)));
  return out;
}

/** Startgebiet: das ursprüngliche 64 × 64-Grundstück (x/z -32..31) direkt vor der Basis plus die Basis selbst */
export function startLand() {
  const out = baseSectors();
  for (let x = -32; x < 32; x += SECTOR) for (let z = -32; z < 32; z += SECTOR) out.add(sectorKey(...sectorOf(x, z)));
  return out;
}

/** Für den Spielstand: Liste der Sektoren */
export const serializeLand = (land) => (land ? [...land] : 'all');

/** Abstand der Grenzpfähle (m) und Pfähle je Sektorkante */
export const POLE_STEP = 4;
export const POLES = SECTOR / POLE_STEP + 1;
/** Sekunden, bis der nächste Pfahl einen Block weiterrückt (bei voller Stromversorgung) */
export const POLE_TIME = 15;

/** Vermessungen für Spielstand / Netzwerk */
export const serializeClaims = (claims) => (claims && claims.size ? Object.fromEntries(claims) : {});
export function loadClaims(data) {
  const out = new Map();
  for (const [k, c] of Object.entries(data || {})) if (c && Array.isArray(c.reach) && 'wens'.includes(c.side)) out.set(k, { side: c.side, reach: c.reach.slice(0, POLES).map((n) => Math.max(0, Math.min(SECTOR, n | 0))), by: c.by || null });
  return out;
}

/**
 * Lage einer Spalte im vermessenen Sektor: j = Position entlang der Ausgangskante (0…31),
 * d = Abstand von der Kante ins Neuland (0…31).
 */
function claimLocal(side, sx, sz, x, z) {
  const x0 = OX + sx * SECTOR,
    z0 = OZ + sz * SECTOR;
  const lx = x - x0,
    lz = z - z0;
  if (side === 'w') return [lz, lx];
  if (side === 'e') return [lz, SECTOR - 1 - lx];
  if (side === 'n') return [lx, lz];
  return [lx, SECTOR - 1 - lz];
}

/** Vorrückweite der Pfahl-Linie an Position j (Blöcke), linear zwischen zwei Pfählen */
export function claimReachAt(c, j) {
  const t = (j + 0.5) / POLE_STEP;
  const i = Math.min(POLES - 2, Math.floor(t));
  const f = t - i;
  return c.reach[i] + (c.reach[i + 1] - c.reach[i]) * f;
}

/** Weltkoordinate eines Pfahls (Kante + Vorrückweite) */
export function claimPole(side, sx, sz, i, reach) {
  const x0 = OX + sx * SECTOR,
    z0 = OZ + sz * SECTOR;
  const j = i * POLE_STEP;
  if (side === 'w') return [x0 + reach, z0 + j];
  if (side === 'e') return [x0 + SECTOR - reach, z0 + j];
  if (side === 'n') return [x0 + j, z0 + reach];
  return [x0 + j, z0 + SECTOR - reach];
}

/** Gehört die Spalte (x,z) euch? */
export function ownsLand(state, x, z) {
  const land = state?.land;
  if (!land) return true;
  const [sx, sz] = sectorOf(x, z);
  const k = sectorKey(sx, sz);
  if (land.has(k)) return true;
  const c = state.claims?.get(k);
  if (!c) return false;
  const [j, d] = claimLocal(c.side, sx, sz, x, z);
  return d < claimReachAt(c, j);
}

/** Nachbarsektor je Seite */
export const SIDE_DIR = { w: [-1, 0], e: [1, 0], n: [0, -1], s: [0, 1] };

/** Seite, an der euer Land an einen Sektor grenzt (zum Turm hin bevorzugt), sonst null */
export function claimSide(land, sx, sz, tx = null, tz = null) {
  let best = null,
    bd = Infinity;
  for (const side of 'wens') {
    const [dx, dz] = SIDE_DIR[side];
    if (!land.has(sectorKey(sx + dx, sz + dz))) continue;
    const r = sectorRect(sx + dx, sz + dz);
    const d = tx === null ? 0 : Math.hypot((r.x0 + r.x1) / 2 - tx, (r.z0 + r.z1) / 2 - tz);
    if (d < bd) [best, bd] = [side, d];
  }
  return best;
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
/** Noch nicht vermessene Sektoren in Reichweite eines Turms, die an euer Land grenzen – der nächste zuerst */
export function surveyTargets(state, m) {
  if (!state.land) return [];
  const cx = m.x + 0.5,
    cz = m.z + 0.5;
  const range = surveyRange(m);
  const out = [];
  const [msx, msz] = sectorOf(cx, cz);
  const n = Math.ceil(range / SECTOR) + 1;
  for (let sx = Math.max(SX0, msx - n); sx <= Math.min(SX1, msx + n); sx++)
    for (let sz = Math.max(SZ0, msz - n); sz <= Math.min(SZ1, msz + n); sz++) {
      const k = sectorKey(sx, sz);
      if (state.land.has(k)) continue;
      // Grenzen wachsen nur am Rand des eigenen Landes weiter (keine Inseln)
      const c = state.claims?.get(k);
      if (!c && !claimSide(state.land, sx, sz)) continue;
      // von einem anderen Turm gerade vermessen
      if (c?.by && c.by !== m.id && state.machines?.get(c.by)?.target === k) continue;
      const d = distToSector(cx, cz, sx, sz);
      if (d <= range) out.push({ k, sx, sz, d, started: !!c });
    }
  // angefangene Vermessungen zuerst fertig machen
  return out.sort((a, b) => b.started - a.started || a.d - b.d);
}

/**
 * Land beim Laden festlegen: gespeicherte Liste übernehmen; neue Welten/Planeten bekommen das
 * Startgebiet; alte Spielstände, denen das ganze alte Grundstück gehörte ('all' bzw. schon bebaut,
 * aber ohne Landliste), behalten genau dieses Grundstück – die neue, größere Welt muss vermessen werden.
 */
export function loadLand(data) {
  let land;
  if (data.land === 'all') land = plotSectors();
  else if (Array.isArray(data.land)) land = new Set(data.land);
  else {
    const used = (data.machines && data.machines.length) || (data.terrain && Object.keys(data.terrain).length);
    land = used ? plotSectors() : startLand();
  }
  // Basis gehört immer dazu (auch in Spielständen von vor 0.6.13)
  for (const k of baseSectors()) land.add(k);
  return land;
}
