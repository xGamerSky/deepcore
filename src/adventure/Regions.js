/**
 * Regionen des Abenteuermodus: Die Welt ist in feste Gebiete mit eigenem Namen und eigener Levelspanne geteilt. Gegner haben
 * immer das Level ihrer Region, egal wie stark der Held ist und wie lange er bleibt. Wer stärkere Gegner will, muss weiterziehen.
 *
 * Rund um das Startdorf liegt die Startregion (Level 1–3), weiter draußen folgen Ring um Ring vier Level mehr. Alles ergibt
 * sich aus dem Seed: Host und Anzeige kommen unabhängig voneinander zum selben Ergebnis.
 */
import { hash3 } from '../world/Noise.js';
import { MAX_LEVEL } from './Rules.js';

/** Mitte und Radius der Startregion: Startdorf und erster Dungeon liegen darin */
const HOME = { x: 0, z: -100, r: 390 };
const CELL = 560, // Raster der übrigen Regionen (m)
  RING = 480, // so breit ist ein Ring mit derselben Levelspanne (m)
  FIRST = HOME.r + 190; // näher an der Mitte liegt keine Regionsmitte
const START_NAME = 'Birkental';
/** Namen klingen draußen gefährlicher; je 16, damit Nachbarn nie gleich heißen */
const A = [
  ['Honig', 'Linden', 'Falken', 'Silber', 'Mühlen', 'Hirsch', 'Kiesel', 'Eichen', 'Sonnen', 'Klee', 'Ahorn', 'Fuchs', 'Bernstein', 'Amsel', 'Heidel', 'Weiden'],
  ['Raben', 'Wolfs', 'Nebel', 'Dornen', 'Sturm', 'Eber', 'Moor', 'Frost', 'Eulen', 'Grau', 'Bären', 'Donner', 'Eisen', 'Schlangen', 'Winter', 'Krähen'],
  ['Schatten', 'Grimm', 'Drachen', 'Blut', 'Toten', 'Fluch', 'Aschen', 'Nacht', 'Geister', 'Unheil', 'Gift', 'Teufels', 'Finster', 'Hexen', 'Trümmer', 'Henker'],
  ['Leeren', 'Knochen', 'Untergangs', 'Abgrund', 'Höllen', 'Schreckens', 'Seelen', 'Titanen', 'Sternen', 'Ewigkeits', 'Verdammnis', 'Runen', 'Gebein', 'Lindwurm', 'Splitter', 'Schicksals'],
];
const B = ['mark', 'heide', 'senke', 'höhen', 'weiten', 'lande', 'grund', 'wildnis'];
const pick = (l, v) => l[Math.floor(v * l.length) % l.length];

export class Regions {
  constructor(seed) {
    this.seed = seed ^ 0x2e91;
    this.cells = new Map();
    this.home = { key: 'home', name: START_NAME, x: HOME.x, z: HOME.z, ring: 0, lo: 1, hi: 3 };
  }

  /** Region der Rasterzelle oder null (zu nah am Start) */
  cell(gx, gz) {
    const k = gx * 4096 + gz;
    let c = this.cells.get(k);
    if (c !== undefined) return c;
    const r = (n) => hash3(gx, n, gz, this.seed),
      x = (gx + 0.15 + r(1) * 0.7) * CELL,
      z = (gz + 0.15 + r(2) * 0.7) * CELL,
      d = Math.hypot(x - HOME.x, z - HOME.z);
    if (d < FIRST) c = null;
    else {
      const ring = 1 + Math.floor((d - FIRST) / RING),
        lo = Math.min(MAX_LEVEL - 3, ring * 4);
      c = { key: `${gx},${gz}`, name: A[ring < 3 ? 0 : ring < 7 ? 1 : ring < 13 ? 2 : 3][(gx + gz * 4 + (this.seed & 15)) & 15] + pick(B, r(4)), x, z, ring, lo, hi: lo + 3 };
    }
    this.cells.set(k, c);
    return c;
  }

  /** Region an dieser Stelle: { key, name, x, z, ring, lo, hi } */
  at(x, z) {
    // geschwungene statt schnurgerader Grenzen
    const wx = x + 34 * Math.sin(z / 83) + 14 * Math.sin(z / 29 + x / 61),
      wz = z + 34 * Math.sin(x / 79 + 2) + 14 * Math.sin(x / 31 - z / 57);
    if (Math.hypot(wx - HOME.x, wz - HOME.z) < HOME.r) return this.home;
    const gx = Math.floor(wx / CELL),
      gz = Math.floor(wz / CELL);
    let best = null,
      bd = Infinity;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const c = this.cell(gx + i, gz + j);
        if (!c) continue;
        const d = (c.x - wx) ** 2 + (c.z - wz) ** 2;
        if (d < bd) [best, bd] = [c, d];
      }
    return best || this.home;
  }

  /** nächste Region, deren Gegner zu diesem Level passen */
  suited(x, z, level) {
    const ok = (c) => c.hi >= Math.min(level, MAX_LEVEL) - 3 && c.lo <= level + 1,
      here = this.at(x, z);
    if (ok(here)) return here;
    for (const d of [1500, 3500, 7000, 13000]) {
      const c = this.around(x, z, d).find(ok);
      if (c) return c;
    }
    return here;
  }

  /** Regionen, deren Mitte höchstens dist entfernt liegt, nächste zuerst */
  around(x, z, dist) {
    const out = Math.hypot(HOME.x - x, HOME.z - z) < dist ? [this.home] : [],
      n = Math.ceil(dist / CELL),
      gx = Math.floor(x / CELL),
      gz = Math.floor(z / CELL);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const c = this.cell(gx + i, gz + j);
        if (c && Math.hypot(c.x - x, c.z - z) < dist) out.push(c);
      }
    return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  }
}

/** So weit von der Mitte der Startregion liegen Regionen dieses Levels: [von, bis] (m) */
export const ringOf = (level) => {
  const ring = Math.max(0, Math.floor(Math.min(level, MAX_LEVEL - 3) / 4));
  return ring ? [FIRST + (ring - 1) * RING, FIRST + ring * RING] : [0, FIRST];
};

/** Level eines Gegners dieser Region; tief unter der Erde leben die stärksten */
export const regionLevel = (region, v, deep = false) => (deep ? region.hi : region.lo + Math.min(region.hi - region.lo, Math.floor(v * (region.hi - region.lo + 1))));
/** Wie schwer ist die Region für diesen Helden? hard: deutlich stärker, easy: lohnt sich kaum noch */
export const regionMood = (region, level) => (region.lo > level + 2 ? 'hard' : region.hi < level - 2 ? 'easy' : 'fair');
