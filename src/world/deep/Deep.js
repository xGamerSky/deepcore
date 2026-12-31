/**
 * Die Welt in der Tiefe (seit 0.17): Riesenhöhlen, Seen und seltene Orte ab 2.500 m, alles aus dem Seed.
 *
 * Raster aus Zellen von 192 × 144 × 192 m. Jeder Ort bleibt mit Abstand zum Rand in seiner Zelle, ein Chunk gehört also
 * immer zu genau einer. In Welten von früher entsteht nur unterhalb der tiefsten schon bearbeiteten Stelle etwas (meta.deep).
 */
import { hash3 } from '../Noise.js';
import { chunkKey } from '../Chunk.js';
import { Builder } from '../SiteBuilder.js';
import { Cavern, CAVERN_OF, CAVERNS } from './Caverns.js';
import { HEARTS } from './DeepSites.js';

export const CELL = 192,
  BAND = 144;
/** Ab hier gibt es Orte in der Tiefe */
export const DEEP_FROM = 2500;
/** Tiefe, unter der noch niemand gegraben oder gebaut hat (terrain: "cx,cy,cz" -> Änderungen); 0 = es stört nirgends */
export function untouchedBelow(terrain) {
  let low = 0;
  for (const k of Object.keys(terrain || {})) low = Math.min(low, +k.split(',')[1]);
  return low * -16 > DEEP_FROM ? low * -16 + 48 : 0;
}

/** Abstand der Mitte zum Zellenrand */
const EDGE = 74;

/** Anteile der Zellen, aufsummiert */
const SHARES = [[0.035, 'station'], [0.075, 'vault'], [0.115, 'riddle'], [0.155, 'village'], [0.27, 'lake'], [0.47, 'cache']];

export class Deep {
  constructor(gen, from = 0) {
    this.gen = gen;
    this.from = Math.max(DEEP_FROM, from);
    this.cache = new Map();
    this.last = null;
    /** Einmalige Orte, größer als eine Zelle: Kernkammer und (nur auf Terra) die Versunkene Stadt */
    this.big = [this.heart(), gen.terra ? this.city() : null].filter(Boolean);
  }

  /** Kernkammer: ganz unten, nicht weit neben dem Startpunkt */
  heart() {
    const g = this.gen,
      a = hash3(1, 2, 3, g.seed ^ 0x4ea7) * Math.PI * 2,
      d = 110 + hash3(4, 5, 6, g.seed ^ 0x4ea7) * 90;
    // auf Vorago mündet der Schacht genau in die Kernkammer
    const [x, z] = g.abyss ? [g.abyss.x, g.abyss.z] : [Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d)];
    return -46 - g.coreDepth + 14 < -this.from ? this.cavern('heart', x, -(g.coreDepth - 24), z, g.seed ^ 0xdee9) : null;
  }

  /** Versunkene Stadt um 12.000 m; in älteren Welten tiefer, falls dort schon gegraben wurde */
  city() {
    const g = this.gen,
      r = (n) => hash3(n, 8, 9, g.seed ^ 0xc17a),
      a = r(1) * Math.PI * 2,
      d = 260 + r(2) * 260,
      depth = Math.max(11700 + r(3) * 700, this.from + 120);
    return depth < g.coreDepth - 400 ? this.cavern('city', Math.round(Math.cos(a) * d), -Math.round(depth), Math.round(Math.sin(a) * d), g.seed ^ 0xdee9) : null;
  }

  cell(gx, gy, gz) {
    const l = this.last;
    if (l && l.gx === gx && l.gy === gy && l.gz === gz) return l.site;
    const key = `${gx},${gy},${gz}`;
    let site = this.cache.get(key);
    if (site === undefined) {
      // Was weit weg liegt, darf vergessen werden – es entsteht bei Bedarf genauso wieder
      if (this.cache.size > 500) for (const k of [...this.cache.keys()].slice(0, 250)) this.cache.delete(k);
      this.cache.set(key, (site = this.make(gx, gy, gz)));
    }
    this.last = { gx, gy, gz, site };
    return site;
  }

  near(x, y, z) {
    if (y > -this.from) return null;
    for (const b of this.big) if (Math.abs(x - b.x) < b.r + 6 && Math.abs(z - b.z) < b.r + 6 && y > b.y - 34 && y < b.y + 56) return b;
    return this.cell(Math.floor(x / CELL), Math.floor(y / BAND), Math.floor(z / CELL));
  }

  make(gx, gy, gz) {
    const g = this.gen,
      seed = g.seed ^ 0xdee9,
      r = (n) => hash3(gx * 31 + n, gy, gz, seed);
    const x = gx * CELL + EDGE + Math.floor(r(1) * (CELL - 2 * EDGE)),
      y = gy * BAND + BAND / 2 + Math.floor((r(2) - 0.5) * 20),
      z = gz * CELL + EDGE + Math.floor(r(3) * (CELL - 2 * EDGE));
    // ganz im erlaubten Bereich, mit Abstand zum Planetenkern und zum Weltrand
    if (-1 - (gy + 1) * BAND < this.from || -1 - gy * BAND > g.coreDepth - 20 || g.rim(x, z) < 90 || g.abyss?.dist(x, z) < 770) return null; // auf Vorago auch weg von der Wand des breitesten Rings
    if (this.big.some((b) => Math.abs(b.x - x) < b.r + 70 && Math.abs(b.z - z) < b.r + 70 && Math.abs(b.y - y) < 120)) return null;
    const roll = r(4);
    // seltene Orte zuerst, dann Seen, meist die Höhle der Schicht; der Rest ist Gestein mit einer verborgenen Schatzkammer
    const base = g.layerFor(x, y, z, -1 - y).base,
      kind = SHARES.find(([p]) => roll < p)?.[1] || CAVERN_OF[base];
    return kind ? this.cavern(kind, x, y, z, seed) : null;
  }

  cavern(kind, x, y, z, seed) {
    const c = new Cavern(this.gen, kind, x, y, z, seed),
      b = new Builder({ kind, name: CAVERNS[kind].name, deep: true, size: 'deep', r: c.R, cavern: c, key: `d${x},${y},${z}` });
    b.at(x, y, z);
    if (kind === 'heart') b.site.mood = HEARTS[this.gen.planet.key]?.mood;
    b.site.plan = () => {
      const t = c.furnish(b);
      Object.assign(b.site, { lamps: t.lamps, falls: t.falls, gates: t.gates, folk: t.folk, hoards: t.hoards, heart: t.heart, crystals: t.crystals });
      b.done();
    };
    return b.site;
  }

  apply(data, ox, oy, oz) {
    if (oy > -this.from) return;
    for (const s of this.big)
      if (Math.abs(ox + 8 - s.x) < s.r + 24 && Math.abs(oz + 8 - s.z) < s.r + 24 && Math.abs(oy + 8 - s.y) < 75) {
        s.cavern.carve(data, ox, oy, oz);
        s.apply(data, ox, oy, oz);
      }
    const s = this.cell(Math.floor(ox / CELL), Math.floor(oy / BAND), Math.floor(oz / CELL));
    if (!s) return;
    s.cavern.carve(data, ox, oy, oz);
    s.apply(data, ox, oy, oz);
  }

  /** Ort, in dem man gerade steht, oder null */
  here(x, y, z) {
    const s = this.near(x, y, z);
    return s && (s.cavern.contains(x, y, z, 1) || (this.big.includes(s) && Math.hypot(x - s.x, z - s.z) < 30 && y < s.y)) ? s : null;
  }

  /** Alle Chunks der Höhle, in der man steht (Sicht reicht dort weiter als sonst unter Tage) */
  innerChunks(x, y, z) {
    const s = this.here(x, y, z);
    if (!s) return [];
    if (s.inner) return s.inner;
    const [rx, up, down] = [s.r + 6, s.cavern.up * 1.15 + 2, s.cavern.down + (this.big.includes(s) ? 14 : 6)],
      out = [],
      f = (v) => Math.floor(v / 16);
    for (let cx = f(s.x - rx); cx <= f(s.x + rx); cx++)
      for (let cz = f(s.z - rx); cz <= f(s.z + rx); cz++) for (let cy = f(s.y - down); cy <= f(s.y + up); cy++) out.push(chunkKey(cx, cy, cz));
    return (s.inner = out);
  }

  /** Orte im Umkreis: [{ d, site }], nächster zuerst */
  around(x, y, z, dist) {
    const out = [],
      f = (v, n) => Math.floor(v / n);
    if (y - dist > -this.from) return out;
    for (let gx = f(x - dist, CELL); gx <= f(x + dist, CELL); gx++)
      for (let gy = f(y - dist, BAND); gy <= f(y + dist, BAND); gy++)
        for (let gz = f(z - dist, CELL); gz <= f(z + dist, CELL); gz++) {
          const site = this.cell(gx, gy, gz),
            d = site ? Math.hypot(site.x - x, site.y - y, site.z - z) : 1e9;
          if (d <= dist) out.push({ d, site });
        }
    for (const site of this.big) {
      const d = Math.hypot(site.x - x, site.y - y, site.z - z);
      if (d <= dist + site.r) out.push({ d, site });
    }
    return out.sort((a, b) => a.d - b.d);
  }
}
