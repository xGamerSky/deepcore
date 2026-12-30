/**
 * Der Abgrund von Vorago (seit 0.18): ein offener runder Schacht vom Land bis zum Kern, alles aus dem Seed.
 *
 * An der Wand windet sich ein Pfad hinab, dazu ragen Terrassen mit Gärten in den Schacht. An jeder Ringgrenze liegt
 * ein Zwischenboden mit einem Loch, jedes Mal an anderer Stelle. Die Ringe selbst (Gestein, Erze, Härte) stehen als
 * Schichten in PlanetManager.js, hier steht, wie sie aussehen. Koordinaten: y = -1 - Tiefe.
 */
import { hash3, noise2, noise3 } from './Noise.js';
import { chunkKey } from './Chunk.js';
import { BLOCK_BY_KEY, FLUID } from './BlockRegistry.js';
import { Builder } from './SiteBuilder.js';
import { RELICS } from './BuildParts.js';

const CS = 16;
const ID = (k) => BLOCK_BY_KEY[k].id;
const TAU = Math.PI * 2;
/** Höhe einer Umrundung des Pfads */
export const PITCH = 40;
/** Terrassen: Höhe eines Bands */
const BAND = 44;
/** so weit weicht die Wand höchstens vom Halbmesser des Rings ab */
export const WOB = 31;
/** so weit ragt der Pfad höchstens über die Wand hinaus */
export const INNER = WOB + 14;
/** weiter als das reicht der Schacht nirgends */
export const REACH = 515 + WOB;
/** Dicke der Zwischenböden */
export const PLATE = 8;
/** Höhenabstand der Brücken und der Wasserfälle */
const BRIDGE = 90,
  FALL = 40;
/** Terrassen an der Wand und freie Inseln je Band, Gärten auf einem Zwischenboden */
const TERRACES = 11,
  ISLES = 5,
  GARDENS = 60;
/** Der Schacht mündet in die Kernkammer */
const OPEN_TO = 24958,
  LAST = 24936;

/**
 * Aussehen der Ringe (nach Grenze `to` in PlanetManager): r Halbmesser, moss Boden der Terrassen, plants, falls Wasserfälle
 * je 100 m, stars Anteil leuchtender Steine in der Wand, mood [Grundlicht, Farbe, Dunst, Dichte].
 */
// prettier-ignore
const LOOK = [
  { to: 900,   key: 'rim',   r: 485, hole: 120, moss: 'rimmoss',   plants: [['tallgrass', 6], ['lanternbloom', 2], ['fern', 3]], grow: 0.3, falls: 0.9, mood: [0.72, '#f2f6e4', '#a9c8c4', 0.0016] },
  { to: 2600,  key: 'hang',  r: 505, hole: 110, moss: 'rimmoss',   plants: [['fern', 6], ['lanternbloom', 2]], grow: 0.34, falls: 0.5, mood: [0.62, '#dcf5c2', '#4f7a5a', 0.0019] },
  { to: 5000,  key: 'mist',  r: 480, hole: 130, moss: 'mistrock',  plants: [['lanternbloom', 1], ['fern', 1]], grow: 0.05, falls: 0.7, mood: [0.7, '#e4eef8', '#9db4c6', 0.0024] },
  { to: 9000,  key: 'cup',   r: 515, hole: 120, moss: 'cupmoss',   plants: [['skychalice', 5], ['fern', 1]], grow: 0.3, falls: 1.2, mood: [0.74, '#ffe2ee', '#b9809c', 0.0016] },
  { to: 14000, key: 'still', r: 490, hole: 110, moss: 'stillmoss', plants: [['skychalice', 1], ['glowcap', 3]], grow: 0.12, falls: 0.5, mood: [0.68, '#cbf6f6', '#1f6872', 0.0018] },
  { to: 19500, key: 'bell',  r: 505, hole: 120, moss: 'bellmoss',  plants: [['lanternbloom', 4], ['tallgrass', 1]], grow: 0.2, falls: 0.2, mood: [0.76, '#ffe6b0', '#8a5e28', 0.0017] },
  { to: 24000, key: 'star',  r: 485, hole: 70, moss: 'starmoss',  plants: [['starlichen', 5], ['glowcap', 1]], grow: 0.24, falls: 0.1, stars: 0.022, mood: [0.62, '#c8ccff', '#191a4a', 0.0016] },
  { to: 25001, key: 'core',  r: 150, hole: 15, moss: 'glowmoss',  plants: [['glowcap', 1], ['starlichen', 1]], grow: 0.16, falls: 0, stars: 0.03, mood: [0.7, '#c0fff0', '#0a3a34', 0.004] },
];
const STARS = ['crystal_white', 'crystal_blue', 'crystal_violet', 'crystal_white'];

const mod = (a, n) => ((a % n) + n) % n;
const smooth = (t) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t));
const pick = (list, roll) => {
  let r = roll * list.reduce((n, [, w]) => n + w, 0);
  for (const [k, w] of list) if ((r -= w) < 0) return k;
  return list[0][0];
};

export class Abyss {
  constructor(gen) {
    this.gen = gen;
    const s = (this.seed = gen.seed ^ 0xab55);
    this.x = Math.round((hash3(1, 5, 9, s) - 0.5) * 50);
    // Die Kante liegt gut 60 m vor der Basis, egal wie sie dort gerade verläuft
    this.z = gen.baseZ - 64 - Math.round(LOOK[0].r + this.sway(0, 1, 0));
    let from = 0;
    this.rings = LOOK.map((l, i) => {
      const a = (hash3(i, 7, 3, s) + i * 0.42) * TAU,
        r = {
          ...l, i, from, name: gen.layers.find((q) => q.to >= Math.min(l.to, 25000)).name, rock: gen.layers.find((q) => q.to >= Math.min(l.to, 25000)).baseId, mossId: ID(l.moss),
          plantIds: l.plants.map(([k, w]) => [ID(k), w]),
          // Loch im Zwischenboden am Ende des Rings; das letzte liegt mitten über der Kernkammer
          hx: this.x + Math.cos(a) * (l.key === 'star' ? 40 : 230), hz: this.z + Math.sin(a) * (l.key === 'star' ? 40 : 230),
        };
      from = l.to;
      return r;
    });
    Object.assign(this.rings.at(-1), { hx: this.x, hz: this.z, to: LAST });
    this.starIds = STARS.map(ID);
    this.water = [ID('water'), ID('water_8')];
    this.shelves = new Map();
    this.camp = camp(this);
  }

  /** Abstand zur Mitte des Schachts */
  dist(x, z) {
    return Math.hypot(x - this.x, z - this.z);
  }
  ringAt(depth) {
    const R = this.rings;
    for (let i = 0; i < R.length; i++) if (depth < R[i].to) return R[i];
    return R[R.length - 1];
  }
  /** Halbmesser einer Tiefe ohne Unebenheiten, an den Grenzen gleitend */
  base(depth) {
    const q = this.ringAt(depth),
      p = this.rings[q.i - 1],
      n = this.rings[q.i + 1];
    if (p && depth - q.from < 24) return p.r + (q.r - p.r) * smooth(0.5 + (depth - q.from) / 48);
    if (n && q.to - depth < 24) return q.r + (n.r - q.r) * smooth(0.5 - (q.to - depth) / 48);
    return q.r;
  }
  /** Halbmesser an einer Stelle der Wand */
  wall(x, y, z, d, base) {
    const u = d > 1 ? (x - this.x) / d : 1,
      v = d > 1 ? (z - this.z) / d : 0,
      s = this.seed;
    return base + this.sway(u, v, y) + (noise3(x / 38, y / 30, z / 38, s + 2) - 0.5) * 16 + (noise3(x / 9, y / 7, z / 9, s + 1) - 0.5) * 6;
  }
  /** große Buchten und Vorsprünge der Wand in Richtung (u, v) */
  sway(u, v, y) {
    return (noise3(u * 2.2, y / 90, v * 2.2, this.seed) - 0.5) * 40;
  }
  /** Loch in der Oberfläche? */
  over(x, z) {
    const d = this.dist(x, z);
    return d < LOOK[0].r + WOB && d < this.wall(x, -2, z, d, LOOK[0].r);
  }

  /** 0 am Schacht … 1 weit weg: dort flachen Berge und Flüsse ab */
  calm(x, z) {
    return smooth((this.dist(x, z) - REACH - 8) / 90);
  }
  /** Liegt die Spalte im Schacht oder dicht am Rand (kein Baum, kein Teich, kein Ort)? */
  clears(x, z, margin = 5) {
    return this.dist(x, z) < LOOK[0].r + WOB + margin || (Math.abs(x - this.camp?.x) < 17 && z > this.z && z < this.camp?.z + 20);
  }
  /** Ist hier Luft des Schachts? Liefert den Ring oder null */
  here(x, y, z) {
    const depth = -1 - y;
    if (depth > OPEN_TO || depth < -6) return null;
    const d = this.dist(x, z);
    const ring = this.ringAt(Math.max(0, depth)),
      base = this.base(depth);
    if (d > base + WOB + 26) return null;
    if (d < base - WOB || d < this.wall(x, y, z, d, base) + 3) return ring;
    // in der Nische über einer Terrasse
    const k = Math.floor((depth - 26) / BAND);
    for (let i = k - 1; i <= k + 1; i++) for (const t of this.band(i)) if (y >= t.y - 1 && y < t.y + t.size * 0.7 && Math.hypot(x - t.x, z - t.z) < t.size * 1.1) return ring;
    return null;
  }
  /** Liegt ein ganzer Chunk im Freien? Dann braucht er kein Gestein */
  hollow(ox, oy, oz) {
    if (oy > -17 || -1 - oy > OPEN_TO - 20) return false;
    const far = Math.max(this.dist(ox, oz), this.dist(ox + 15, oz), this.dist(ox, oz + 15), this.dist(ox + 15, oz + 15));
    return far < Math.min(this.base(-1 - oy), this.base(-17 - oy)) - WOB - 1;
  }

  // ------------------------------------------------------------------ Bauteile

  /** Brücken: ein Felsbogen je 260 m, quer durch den Schacht */
  bridge(k) {
    const c = (this.bridges ||= new Map());
    let b = c.get(k);
    if (b !== undefined) return b;
    const r = (n) => hash3(k, n, 77, this.seed),
      depth = Math.round(120 + k * BRIDGE + r(1) * (BRIDGE - 20)),
      ring = this.ringAt(depth),
      a = r(2) * TAU,
      // Bögen über die Buchten der Wand: Ganz hinüber reicht hier keine Brücke
      off = ring.r - 18 - r(4) * 34;
    b = r(3) < 0.8 && ring.to - depth > 40 && depth - ring.from > 60 && depth < 23900 ? { y: -1 - depth, cos: Math.cos(a), sin: Math.sin(a), off, half: Math.sqrt(ring.r ** 2 - off ** 2) + 6, w: 3 + r(5) * 3, rise: 6 + r(6) * 10, ring } : null;
    if (c.size > 400) c.clear();
    c.set(k, b);
    return b;
  }

  /** Wasserfälle: je Stufe höchstens einer */
  fall(k) {
    const c = (this.falls ||= new Map());
    let f = c.get(k);
    if (f !== undefined) return f;
    const r = (n) => hash3(k, n, 78, this.seed),
      from = k * FALL + Math.round(r(1) * 30),
      ring = this.ringAt(from + 20);
    f = k >= 0 && from < 24000 && (k === 0 || r(2) < ring.falls * 0.9) ? { from: k ? from : 0, to: Math.min(from + 90 + Math.round(r(3) * 100), ring.to - 1), a: k ? r(4) * TAU : 1.1, w: 2 + r(5) ** 2 * 6 } : null;
    if (c.size > 400) c.clear();
    c.set(k, f);
    return f;
  }

  /** Terrassen eines Bands: [Site, …] */
  band(k) {
    let l = this.shelves.get(k);
    if (l) return l;
    l = [];
    const r = (n) => hash3(k, n, 79, this.seed),
      turn = r(1) * TAU;
    if (k >= 0) {
      for (let j = 0; j < TERRACES + ISLES; j++) {
        const isle = j >= TERRACES,
          depth = 26 + k * BAND + Math.round(r(10 + j) * (BAND - 8)),
          ring = this.ringAt(depth);
        if (depth - ring.from < 14 || ring.to - depth < 30 || depth > 24850 || (ring.key === 'core' && j % 4)) continue;
        // im Kragen ist die Luft klar: Dort bleibt die Mitte frei, Inseln schweben erst im Dunst darunter
        if (isle && ring.key === 'rim') continue;
        const a = isle ? r(20 + j) * TAU : turn + (j * TAU) / TERRACES + (r(20 + j) - 0.5) * 0.5,
          size = Math.round((ring.key === 'core' ? 6 : 11) + r(40 + j) ** 1.7 * (ring.key === 'core' ? 6 : 22)),
          R = isle ? Math.sqrt(r(60 + j)) * (this.base(depth) - INNER - size * 1.4) : this.base(depth) + this.sway(Math.cos(a), Math.sin(a), -1 - depth) - size * 0.22;
        l.push(this.shelf(ring, Math.round(this.x + Math.cos(a) * R), -1 - depth, Math.round(this.z + Math.sin(a) * R), size, a));
      }
      // Gärten auf dem Zwischenboden, in dessen Höhe dieses Band liegt
      const q = this.ringAt(26 + k * BAND),
        floor = q.to - PLATE - 1;
      if (q.key !== 'core' && Math.floor((floor - 26) / BAND) === k)
        for (let j = 0; j < GARDENS; j++) {
          const a = r(100 + j) * TAU,
            size = Math.round(9 + r(200 + j) ** 1.7 * 16),
            R = Math.sqrt(r(300 + j)) * (Math.min(q.r, this.rings[q.i + 1].r + 300) - INNER - size),
            x = Math.round(this.x + Math.cos(a) * R),
            z = Math.round(this.z + Math.sin(a) * R);
          if (Math.hypot(x - q.hx, z - q.hz) > q.hole + size + 6) l.push(this.shelf(q, x, -1 - floor, z, size, a));
        }
    }
    if (this.shelves.size > 300) for (const key of [...this.shelves.keys()].slice(0, 150)) this.shelves.delete(key);
    this.shelves.set(k, l);
    return l;
  }

  shelf(ring, x, y, z, size, a) {
    const b = new Builder({ kind: 'shelf', ring, size, r: size + 10, a, key: `a${x},${y},${z}` });
    b.at(x, y, z);
    b.site.plan = () => {
      plant(this, b, ring, size);
      b.done();
    };
    return b.site;
  }

  // ------------------------------------------------------------------ in einen Chunk schneiden

  apply(data, ox, oy, oz) {
    const top = -1 - oy,
      low = top - 15; // Tiefen im Chunk: low … top
    if (top < 0 && low < -24) return;
    if (low > OPEN_TO || Math.hypot(ox + 8 - this.x, oz + 8 - this.z) > REACH + 30) return;
    const s = this.seed,
      bridges = [],
      falls = [];
    for (let k = Math.floor((low - 120 - BRIDGE - 30) / BRIDGE); k <= Math.floor((top - 120 + 30) / BRIDGE); k++) {
      const b = this.bridge(k);
      if (b && Math.abs(oy + 8 - b.y) < 30) bridges.push(b);
    }
    for (let k = Math.floor((low - 230) / FALL); k <= Math.floor(top / FALL); k++) {
      const f = this.fall(k);
      if (f && f.from <= top && f.to >= low) falls.push(f);
    }
    const bases = [];
    for (let ly = 0; ly < CS; ly++) bases.push(this.base(Math.max(0, -1 - oy - ly)));
    for (let lz = 0; lz < CS; lz++)
      for (let lx = 0; lx < CS; lx++) {
        const x = ox + lx,
          z = oz + lz,
          d = this.dist(x, z);
        if (d > REACH) continue;
        const ang = mod(Math.atan2(z - this.z, x - this.x), TAU),
          turn = Math.floor((ang / TAU) * PITCH),
          wide = 7 + noise2(x / 13, z / 13, s + 4) * 5;
        let above = -1; // Block über der Zelle (−1 = unbekannt)
        for (let ly = CS - 1; ly >= 0; ly--) {
          const y = oy + ly,
            depth = -1 - y;
          if (depth < -8 || depth > OPEN_TO) continue;
          const at = lx + lz * CS + ly * CS * CS,
            base = bases[ly];
          if (d > base + WOB + 3) continue;
          const R = d < base - INNER ? 1e4 : this.wall(x, y, z, d, base);
          // Hügel am Kragen enden an der Kante
          if (depth < 0) {
            if (d < R) data[at] = 0;
            continue;
          }
          if (d >= R) {
            // Wand: nichts darf herauslaufen; tief unten funkeln Steine darin
            if (d < R + 3 && FLUID[data[at]]) data[at] = this.gen.layerFor(x, y, z, depth).baseId;
            else if (d < R + 1.2 && data[at]) {
              const q = this.ringAt(depth);
              if (q.stars && hash3(x, y, z, s ^ 0x57a) < q.stars) data[at] = this.starIds[Math.floor(hash3(z, y, x, s) * 4)];
            }
            above = data[at];
            continue;
          }
          const ring = this.ringAt(depth);
          let id = this.solid(x, y, z, d, R, depth, ring, mod(depth - turn, PITCH), wide, bridges);
          if (id) {
            // Moos und Pflanzen, wo der Himmel frei ist
            if (above === -1) above = this.open(x, y + 1, z, d, turn, wide, bridges) ? 0 : 1;
            if (!above && depth > 0) {
              if (noise2(x / 7, z / 7, s + depth) < 0.74) id = ring.mossId;
              if (ly < CS - 1 && hash3(x, y, z, s ^ 0x9a7) < ring.grow * 0.5) data[at + CS * CS] ||= pick(ring.plantIds, hash3(z, y, x, s ^ 0x9a8));
            }
          } else
            for (const f of falls) {
              if (depth < f.from || depth > f.to || d < R - 2.3) continue;
              const off = Math.abs(mod(ang - f.a + Math.PI, TAU) - Math.PI) * d;
              if (off < f.w) id = this.water[(depth - f.from) % 14 ? 1 : 0];
            }
          data[at] = id;
          above = id && !FLUID[id] ? id : 0;
        }
      }
    for (let k = Math.floor((low - 90) / BAND); k <= Math.floor((top + 60) / BAND); k++) for (const t of this.band(k)) if (oy < t.y + 40 && oy + CS > t.y - 58) t.apply(data, ox, oy, oz);
    if (oy < 24 && oy > -48) this.camp.apply(data, ox, oy, oz);
  }

  open(x, y, z, d, turn, wide, bridges) {
    const depth = -1 - y;
    if (depth < 0) return true;
    const base = this.base(depth),
      R = d < base - INNER ? 1e4 : this.wall(x, y, z, d, base);
    return d < R && !this.solid(x, y, z, d, R, depth, this.ringAt(depth), mod(depth - turn, PITCH), wide, bridges);
  }

  /** Pfad, Zwischenboden oder Brücke innerhalb des Schachts */
  solid(x, y, z, d, R, depth, ring, under, wide, bridges) {
    // Pfad: oben breit, nach unten hin schmaler
    if (under < 3 && depth > 1 && d > R - wide + under * under * 0.7) return ring.rock;
    if (ring.to - depth <= PLATE + 3) {
      const bump = noise2(x / 12, z / 12, this.seed + 5) * 5 - 2,
        t = ring.to - depth; // Abstand zur Ringgrenze
      if (t <= PLATE + bump && t > (noise2(x / 6, z / 6, this.seed + 6) - 0.4) * 4 && Math.hypot(x - ring.hx, z - ring.hz) > ring.hole - t * 0.3 + (noise2(x / 5, z / 5, this.seed + 7) - 0.5) * 5) return ring.rock;
    }
    for (const b of bridges) {
      const dx = x - this.x,
        dz = z - this.z,
        across = Math.abs(-dx * b.sin + dz * b.cos - b.off),
        along = (dx * b.cos + dz * b.sin) / b.half,
        w = b.w + (noise2(x / 8, z / 8, this.seed + 8) - 0.5) * 2.4;
      if (across > w || Math.abs(along) > 1.2) continue;
      const yt = Math.round(b.y + b.rise * (1 - along * along)),
        thick = 2.4 + 6 * along * along * along * along - (across / w) ** 2 * 1.6;
      if (y <= yt && y > yt - thick) return b.ring.rock;
    }
    return 0;
  }

  // ------------------------------------------------------------------ Sicht

  /** Gibt es in diesem Chunk mitten im Schacht überhaupt etwas zu zeichnen? */
  blank(ox, oy, oz) {
    if (!this.hollow(ox, oy, oz)) return false;
    const top = -1 - oy,
      low = top - 15,
      x = ox + 8,
      z = oz + 8,
      d = this.dist(x, z);
    if (d > this.base(top) - INNER - 12) return false; // Pfad
    const q = this.ringAt(top);
    if (q.to - top < PLATE + 6 || low - q.from < 1) return false;
    for (let k = Math.floor((low - 120 - BRIDGE - 30) / BRIDGE); k <= Math.floor((top - 120 + 30) / BRIDGE); k++) {
      const b = this.bridge(k);
      if (b && Math.abs(oy + 8 - b.y) < 34 && Math.abs(-(x - this.x) * b.sin + (z - this.z) * b.cos - b.off) < b.w + 14) return false;
    }
    for (let k = Math.floor((low - 90) / BAND); k <= Math.floor((top + 60) / BAND); k++)
      for (const t of this.band(k)) if (Math.abs(x - t.x) < t.r + 8 && Math.abs(z - t.z) < t.r + 8 && oy < t.y + 40 && oy + CS > t.y - 58) return false;
    return true;
  }

  /**
   * Chunks des Schachts um den Spieler: Er sieht hier viel weiter als sonst unter Tage. Was dahinter liegt, zeigt AbyssFar.
   * Null, wenn er gar nicht im Schacht ist.
   * @param {number} n  Sichtweite in Chunks nach unten (nach oben eine weniger)
   * @param {number} R  Sichtweite in Chunks zur Seite
   * @param {{has: Function}} mods  bebaute Chunks: Die zählen auch dann, wenn sonst nur Luft darin wäre
   */
  innerChunks(x, y, z, n, R, mods) {
    // (das Lager steht oben am Rand und lädt mit dem Land)
    const depth = -1 - y;
    if (this.dist(x, z) > REACH + (depth < 24 ? 60 : 4) || depth > OPEN_TO || (depth > 24 && !this.here(x, y, z))) return null;
    const [px, cy, pz] = [x, y, z].map((v) => Math.floor(v / CS)),
      out = [];
    for (let cx = px - R; cx <= px + R; cx++)
      for (let cz = pz - R; cz <= pz + R; cz++) {
        const d = this.dist(cx * CS + 8, cz * CS + 8);
        if ((cx - px) ** 2 + (cz - pz) ** 2 > R * R || d > REACH + 12) continue;
        for (let k = cy - n; k <= Math.min(cy + n - 1, 0); k++) {
          const key = chunkKey(cx, k, cz);
          if (mods?.has(key) || (d < this.base(Math.max(0, -9 - k * CS)) + WOB + 12 && !this.blank(cx * CS, k * CS, cz * CS))) out.push(key);
        }
      }
    return out;
  }

  /** Terrassen in der Nähe (Lampen, Tiere) */
  around(x, y, z, dist) {
    const depth = -1 - y,
      out = [];
    if (this.dist(x, z) > REACH + dist) return out;
    for (let k = Math.floor((depth - dist - 70) / BAND); k <= Math.floor((depth + dist) / BAND); k++)
      for (const site of this.band(k)) {
        const d = Math.hypot(site.x - x, site.y - y, site.z - z);
        if (d < dist) out.push({ d, site });
      }
    return out;
  }
}

/**
 * Lager der Taucher am Rand, auf der Seite der Basis: Hütten, ein Steg über dem Abgrund und ein Kran mit Korb.
 * Koordinaten: z = 0 ist die Kante, negativ geht es hinaus über den Schacht.
 */
function camp(A) {
  const b = new Builder({ kind: 'camp', name: 'Taucherlager', size: 'camp', r: 26, key: 'camp' });
  let z0 = A.z + LOOK[0].r - WOB - 1;
  while (A.dist(A.x, z0) < A.wall(A.x, -2, z0, z0 - A.z, A.base(1)) && z0 < A.z + REACH) z0++;
  b.at(A.x, 0, z0 + 2);
  b.site.plan = () => {
    // Platz: eben, mit Kragenfels gepflastert
    for (let z = -2; z <= 17; z++)
      for (let x = -15; x <= 15; x++) {
        if (Math.hypot(x / 15.5, (z - 5) / 12.5) > 1) continue;
        for (let y = 1; y <= 8; y++) b.set(x, y - 1, z, null);
        b.set(x, -1, z, Math.abs(x) < 2 || b.rnd(x, 0, z) < 0.34 ? 'rimstone' : 'rimmoss');
        for (let y = -2; y >= -5; y--) b.fill(x, y, z, 'rimearth');
      }
    // Steg mit Geländer
    for (let z = -17; z <= 0; z++)
      for (let x = -2; x <= 2; x++) {
        b.set(x, -1, z, (x + z) & 1 ? 'planks' : 'planks_dark');
        if (Math.abs(x) === 2 || z === -17) b.set(x, 0, z, 'fence_planks_dark');
        if (Math.abs(x) === 2 && z % 5 === 0) for (let j = 1; j < 9; j++) b.fill(Math.sign(x) * 2, -1 - j, z + j, 'dark_oak_log');
      }
    // Kran: Mast, Ausleger, Kette mit Korb und Licht
    for (let y = 0; y <= 9; y++) b.set(4, y, -1, 'dark_oak_log');
    for (let z = -13; z <= 2; z++) b.set(4, 10, z, 'dark_oak_log');
    for (let i = 1; i <= 4; i++) b.set(4, 10 - i, -1 - i, 'planks_dark');
    for (let y = 9; y >= -19; y--) b.set(4, y, -13, 'fence_metal');
    b.box(3, -23, -14, 5, -20, -12, (x, y, z) => (y === -23 ? 'planks_dark' : x === 4 && z === -13 ? (y === -20 ? 'planks_dark' : y === -22 ? 'crystal_amber' : null) : y === -22 ? 'fence_planks_dark' : null));
    // Hütten
    const hut = (cx, cz, wall, roof, door) => {
      b.box(cx - 3, -1, cz - 3, cx + 3, 3, cz + 3, (x, y, z) => {
        const ex = Math.abs(x - cx),
          ez = Math.abs(z - cz),
          edge = ex === 3 || ez === 3;
        if (y === -1) return 'planks';
        if (!edge) return null;
        if (ex === 3 && ez === 3) return 'dark_oak_log';
        if (x - cx === door * 3 && ez < 1 && y < 2) return null;
        return y === 1 && (ex === 0 || ez === 0 || ez === 2) && x - cx !== door * 3 ? 'glass_yellow' : wall;
      });
      for (let j = 0; j <= 4; j++) b.box(cx - 4, 4 + j, cz - 4 + j, cx + 4, 4 + j, cz + 4 - j, (x, y, z) => (Math.abs(z - cz) === 4 - j ? roof : Math.abs(x - cx) === 3 ? wall : null));
      b.set(cx - door * 2, 0, cz + 2, 'barrel');
      b.set(cx - door * 2, 0, cz - 2, 'crate');
      b.set(cx, 0, cz + 2, 'table');
      b.set(cx, 3, cz, 'crystal_amber');
    };
    hut(-9, 7, 'planks', 'granitebrick', 1);
    hut(9, 9, 'limebrick', 'planks_dark', -1);
    // Laternenpfähle, Kisten, Feuerstelle
    const lamps = (b.site.lamps = []);
    for (const [x, z] of [[-4, 0], [-4, 12], [4, 14], [-2, -17], [2, -17]]) {
      for (let y = 0; y < 3; y++) b.set(x, y, z, 'fence_planks_dark');
      b.set(x, 3, z, 'crystal_amber');
      lamps.push({ ...b.world(x + 0.5, 3.5, z + 0.5), range: 17, col: [1, 0.8, 0.45] });
    }
    for (const [x, z, k] of [[6, 1, 'barrel'], [7, 1, 'crate'], [7, 2, 'barrel'], [-6, 1, 'crate']]) b.set(x, 0, z, k);
    b.done();
  };
  return b.site;
}

// ------------------------------------------------------------------ Terrassen und ihre Gärten

/** Kugelige Krone aus Laub */
function crown(b, x, y, z, r, leaf, flat = 0.8) {
  const n = Math.ceil(r);
  for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j / flat, k) + b.rnd(x + i, y + j, z + k) * 0.9 < r + 0.2) b.fill(x + i, y + j, z + k, leaf);
}
/** Baum; dir −1 = hängt kopfüber */
function tree(b, x, y, z, h, r, log, leaf, dir = 1) {
  for (let j = 1; j <= h; j++) b.set(x, y + j * dir, z, log);
  crown(b, x, y + h * dir, z, r, leaf);
  if (h > 7) {
    const a = b.rnd(x, 3, z) * TAU;
    for (let i = 1; i <= 3; i++) b.set(Math.round(x + Math.cos(a) * i), y + Math.round(h * 0.55) * dir, Math.round(z + Math.sin(a) * i), log);
    crown(b, Math.round(x + Math.cos(a) * 4), y + Math.round(h * 0.55) * dir, Math.round(z + Math.sin(a) * 4), r * 0.62, leaf);
  }
}
/** Glocke aus Gold an einer Kette */
const BELL = [1, 2, 3, 3, 3, 4, 4, 5];
function bell(b, x, y, z, chain, size) {
  for (let j = 1; j <= chain; j++) b.set(x, y - j, z, 'fence_metal');
  BELL.slice(size ? 0 : 1).forEach((r0, j) => {
    const r = size ? r0 : r0 - 1,
      Y = y - chain - 1 - j;
    for (let k = -r; k <= r; k++)
      for (let i = -r; i <= r; i++) {
        const d = Math.hypot(i, k);
        if (d < r + 0.4 && (d > r - 0.8 || j === 0)) b.set(x + i, Y, z + k, j === BELL.length - 2 ? 'oldbrick_dark' : 'oldgold');
      }
  });
  for (let j = 0; j < 4; j++) b.set(x, y - chain - 4 - j, z, 'oldbrick_dark');
  b.set(x, y - chain - 8, z, 'crystal_amber');
}
/** Riesenkelch: Stiel mit offener Schale voller Wasser */
function chalice(b, x, y, z, h, r) {
  for (let j = 1; j < h; j++) b.set(x, y + j, z, 'cherry_log');
  for (let j = 0; j <= 3; j++) {
    const q = r * [0.45, 0.75, 0.94, 1][j];
    for (let k = -r; k <= r; k++)
      for (let i = -r; i <= r; i++) {
        const d = Math.hypot(i, k);
        if (d > q) continue;
        const shell = j === 0 || d > r * [0, 0.45, 0.75, 0.94][j] - 0.4;
        if (shell) b.set(x + i, y + h + j, z + k, 'leaves_cherry');
        else if (j < 3) b.set(x + i, y + h + j, z + k, 'water');
      }
  }
}

/** Umriss einer Terrasse: 0 Mitte … 1 Rand (x, z von ihrer Mitte aus) */
export const shelfEdge = (A, t, x, z) => Math.hypot(x, z) / t.size + (noise2((t.x + x) / 6, (t.z + z) / 6, A.seed + t.y) - 0.5) * 0.3;
/** Dicke einer Terrasse an einer Stelle mit Umriss v */
export const shelfDeep = (A, t, x, z, v) => Math.max(1, Math.ceil(t.size * 0.55 * (1 - v ** 1.7) + (noise2((t.x + x) / 4, (t.z + z) / 4, A.seed + 9) - 0.5) * 4));

function plant(A, b, ring, size) {
  const { x: sx, y: sy, z: sz } = b.site,
    G = A.gen,
    s = A.seed,
    depth = -1 - sy,
    rock = G.layerFor(sx, sy, sz, depth).base,
    r = (n) => hash3(sx, n, sz, s ^ sy),
    lamps = (b.site.lamps = []);
  const q = (x, z) => shelfEdge(A, b.site, x, z);
  const free = (x, y, z) => {
    const d = A.dist(sx + x, sz + z);
    return d < A.wall(sx + x, sy + y, sz + z, d, A.base(Math.max(0, depth - y))) - 0.5;
  };
  const pond = ring.key === 'still' ? 0.7 : ring.key === 'cup' ? 0.6 : ring.key === 'rim' && r(1) < 0.35 ? 0.45 : 0,
    tops = [];
  for (let z = -size - 2; z <= size + 2; z++)
    for (let x = -size - 2; x <= size + 2; x++) {
      const v = q(x, z);
      if (v >= 1) continue;
      // Nische: über der Terrasse weicht die Wand zurück
      const roof = Math.floor(size * 0.62 * Math.sqrt(1 - v * v));
      for (let y = 1; y <= roof; y++) if (!free(x, y, z)) b.set(x, y, z, null);
      const h = shelfDeep(A, b.site, x, z, v),
        wet = pond && v < pond;
      for (let y = 0; y > -h - (wet ? 3 : 0); y--) b.set(x, y, z, y === 0 && !wet ? ring.moss : wet && y > -3 && v < pond ? 'water' : y > -3 ? (ring.moss === 'rimmoss' ? 'rimearth' : ring.moss) : rock);
      if (!wet) tops.push([x, z, v, h]);
    }
  // gut verteilte Plätze auf dem Trockenen
  const taken = [],
    spot = (gap, lo = 0, hi = 0.8, n = 0) => {
      for (let i = 0; i < 30; i++) {
        const t = tops[Math.floor(r(100 + n * 31 + i) * tops.length)];
        if (t && t[2] >= lo && t[2] <= hi && taken.every(([x, z]) => Math.hypot(x - t[0], z - t[1]) > gap)) return taken.push(t), t;
      }
      return null;
    },
    each = (count, gap, lo, hi, f, n0 = 0) => {
      for (let i = 0; i < count; i++) {
        const t = spot(gap, lo, hi, n0 + i);
        if (t) f(t[0], t[1], t[3], i, r(500 + n0 + i));
      }
    },
    big = Math.round((size * size) / 90);
  if (ring.key === 'rim') {
    each(1 + big, 5, 0, 0.75, (x, z, h, i, v) => tree(b, x, 0, z, 4 + Math.round(v * 4), 2.6 + v * 1.4, i & 1 ? 'willow_log' : 'cherry_log', i & 1 ? 'leaves_willow' : 'leaves_magnolia'));
    each(3 + big * 2, 2, 0.2, 0.95, (x, z, h, i, v) => { for (let j = 0; j < 3 + v * 8; j++) b.fill(x, -h - j, z, 'dangleroot'); }, 40);
  } else if (ring.key === 'hang') {
    // Der Wald wächst kopfüber: Stämme aus der Unterseite, Kronen im Leeren
    each(3 + big * 2, 4, 0, 0.8, (x, z, h, i, v) => tree(b, x, -h + 1, z, 9 + Math.round(v * 14), 3.2 + v * 2.4, 'redwood_log', i % 3 ? 'leaves_willow' : 'leaves_jacaranda', -1));
    each(1 + big, 6, 0, 0.7, (x, z, h, i, v) => tree(b, x, 0, z, 5 + Math.round(v * 4), 2.8 + v, 'redwood_log', 'leaves_willow'), 40);
    each(4 + big * 2, 2, 0.1, 0.95, (x, z, h, i, v) => { for (let j = 0; j < 6 + v * 14; j++) b.fill(x, -h - j, z, i % 3 ? 'dangleroot' : 'glowvine'); }, 80);
  } else if (ring.key === 'mist') {
    // Kahle Stufen: Steinnadeln und schwebende Brocken im Dunst
    each(1 + big, 5, 0, 0.7, (x, z, h, i, v) => { const n = 5 + Math.round(v * 11); for (let j = 1; j <= n; j++) { const w = (1 - j / (n + 1)) * 2.3; for (let k = -2; k <= 2; k++) for (let l = -2; l <= 2; l++) if (Math.hypot(k, l) <= w) b.set(x + k, j, z + l, rock); } b.set(x, n + 1, z, 'crystal_white'); });
    each(2 + big, 5, 0, 0.8, (x, z, h, i, v) => { const n = 6 + Math.round(v * 16); for (let j = 0; j < n; j++) { const w = (1 - j / n) * 2.4; for (let k = -2; k <= 2; k++) for (let l = -2; l <= 2; l++) if (Math.hypot(k, l) <= w) b.fill(x + k, -h - j, z + l, rock); } }, 40);
  } else if (ring.key === 'cup') {
    each(1 + big, 7, 0.55, 0.8, (x, z, h, i, v) => chalice(b, x, 0, z, 5 + Math.round(v * 8), 3 + Math.round(r(700 + i) * 2)));
    each(3 + big, 3, 0.1, 0.95, (x, z, h, i, v) => { for (let j = 0; j < 4 + v * 9; j++) b.fill(x, -h - j, z, 'glowvine'); }, 40);
  } else if (ring.key === 'still') {
    each(1 + (big >> 1), 7, 0.65, 0.85, (x, z, h, i, v) => tree(b, x, 0, z, 5 + Math.round(v * 3), 3 + v, 'willow_log', 'leaves_willow'));
    each(3 + big, 3, 0.1, 0.9, (x, z, h, i, v) => { const n = 4 + Math.round(v * 9); for (let j = 0; j < n; j++) b.fill(x, -h - j, z, j < n - 3 ? 'stillrock' : 'crystal_teal'); }, 40);
  } else if (ring.key === 'bell') {
    each(1 + (big >> 1), 11, 0, 0.55, (x, z, h, i, v) => bell(b, x, -h + 1, z, 4 + Math.round(v * 12), size > 13));
    // Säulenreste eines vergessenen Volkes
    each(2 + big, 4, 0.3, 0.8, (x, z, h, i, v) => { const n = 2 + Math.round(v * 6); for (let j = 1; j <= n; j++) b.set(x, j, z, 'oldbrick'); if (n > 5) for (const [k, l] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(x + k, n + 1, z + l, k || l ? 'oldbrick' : 'oldgold'); }, 40);
  } else {
    // Sternengrund und Kern: Kristallnadeln nach oben und unten
    const gem = ['crystal_violet', 'crystal_blue', 'crystal_white', 'crystal_pink'];
    each(2 + big * 2, 4, 0, 0.8, (x, z, h, i, v) => { const n = 3 + Math.round(v * 8); for (let j = 1; j <= n; j++) { b.set(x, j, z, gem[i % 4]); if (j < n * 0.5) for (const [k, l] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (b.rnd(x + k, j, z + l) < 0.7) b.fill(x + k, j, z + l, gem[i % 4]); } });
    each(3 + big * 2, 3, 0, 0.9, (x, z, h, i, v) => { for (let j = 0; j < 4 + v * 10; j++) b.fill(x, -h - j, z, gem[(i + 1) % 4]); }, 40);
  }
  for (const [x, z] of tops) if (b.get(x, 1, z) === undefined && b.rnd(x, 2, z) < ring.grow) b.set(x, 1, z, pick(ring.plants, b.rnd(x, 3, z)));
  if (r(2) < 0.3 && size > 11) {
    const t = spot(3, 0, 0.8, 90);
    if (t) b.set(t[0], 1, t[1], r(3) < 0.45 ? 'treasure' : 'mineral');
  }
  if (r(4) < 0.07 && RELICS[ring.i]) {
    const t = spot(3, 0, 0.7, 91);
    if (t) b.set(t[0], 1, t[1], RELICS[ring.i]);
  }
  const glow = { rim: [1, 0.85, 0.55], hang: [0.8, 1, 0.6], mist: [0.85, 0.92, 1], cup: [1, 0.72, 0.86], still: [0.45, 0.95, 1], bell: [1, 0.78, 0.35], star: [0.66, 0.66, 1], core: [0.5, 1, 0.9] }[ring.key];
  lamps.push({ ...b.world(0.5, 4, 0.5), range: 16 + size * 0.7, col: glow });
  if (size > 13) lamps.push({ ...b.world(0.5, -size * 0.5 - 6, 0.5), range: 20, col: glow });
}
