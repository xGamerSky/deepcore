/**
 * Landschaften im Abgrund: Alle gut hundert Meter ragt ein ganzes Stück Land aus der Wand, oft mehrere hundert Blöcke lang,
 * mit Hügeln, Seen, Gärten und Riesen, die es nur in diesem Ring gibt (Baumriesen, Basaltsäulen, Kelche, Eissäulen,
 * Glockentürme, Kristalle). Land und Riesen werden je Chunk berechnet, AbyssFar zeichnet dieselben Formen grob.
 */
import { hash3, noise2, noise3 } from './Noise.js';
import { BLOCK_BY_KEY, FLUID } from './BlockRegistry.js';
import { PITCH, INNER } from './Abyss.js';

const CS = 16,
  TAU = Math.PI * 2;
/** Höhenabstand der Länder; jedes liegt gut 2,4 rad neben dem vorigen, so bleibt über jedem viel Luft */
export const STOREY = 135;
/** so weit reicht ein Land höchstens nach unten, Hügel und Riesen nach oben */
export const DEEP = 84;
export const HIGH = 112;

/** je Ring: hill Höhe der Hügel, lake Anteil der Seen (−1 = keine), giants Riesen je Land, under Boden unter dem Moos */
// prettier-ignore
const STYLE = {
  rim:   { hill: 15, lake: 0.36, giants: 5, under: 'rimearth' },
  hang:  { hill: 12, lake: 0.3, giants: 9, under: 'rimearth' },
  mist:  { hill: 18, lake: -1, giants: 8, under: null },
  cup:   { hill: 9, lake: 0.42, giants: 8, under: 'cupmoss' },
  still: { hill: 13, lake: 0.38, giants: 7, under: 'snow' },
  bell:  { hill: 6, lake: 0.32, giants: 9, under: 'oldbrick' },
  star:  { hill: 13, lake: -1, giants: 9, under: null },
  core:  { hill: 5, lake: -1, giants: 4, under: null },
};
const smooth = (t) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t));
const turn = (a) => a - TAU * Math.round(a / TAU);
const ids = new Map();
const idOf = (k) => {
  if (!ids.has(k)) ids.set(k, BLOCK_BY_KEY[k].id);
  return ids.get(k);
};

// ------------------------------------------------------------------ Riesen

/**
 * Riese als Folge von Stücken: { y0, y1, r0, r1, key, n (Ecken: 0 rund, 4 Quadrat, 5 Raute, 6 Sechseck), dx, dz, rough, fill, win, glow }.
 * Höhen ab dem Fuß; negativ = hängt nach unten.
 */
function giant(kind, r) {
  const out = [],
    add = (y0, y1, r0, r1, key, o) => out.push({ y0, y1, r0, r1, key, n: 0, dx: 0, dz: 0, rough: 0, ...o });
  if (kind === 'tree' || kind === 'hung') {
    // Baumriese: Wurzelanlauf, Stamm mit Ästen, breite Kronen in Stockwerken
    const [log, leaves] = kind === 'hung' || r(1) < 0.5 ? ['redwood_log', ['leaves_redwood', 'leaves_willow', 'leaves_jacaranda']] : ['cherry_log', ['leaves_magnolia', 'leaves_cherry', 'leaves_magnolia']],
      h = 44 + r(2) * 34,
      w = 2.6 + r(3) * 1.8,
      n = 3 + Math.floor(r(4) * 2);
    add(0, 7, w * 2.1, w * 1.1, log, { rough: 1.6 });
    add(7, h, w * 1.1, w * 0.6, log, { rough: 0.8 });
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        y = h * (0.52 + t * 0.48),
        a = r(10 + i) * TAU,
        off = (1 - t) * 8,
        R = 15 - t * 5 + r(20 + i) * 3,
        o = { dx: Math.cos(a) * off, dz: Math.sin(a) * off, rough: 4 },
        leaf = leaves[i % 3];
      add(y - 2, y + 1, R * 0.7, R, leaf, o);
      add(y + 1, y + 4, R, R * 0.8, leaf, o);
      add(y + 4, y + 6, R * 0.55, R * 0.3, leaf, o);
    }
    if (kind === 'hung') for (const s of out) [s.y0, s.y1, s.r0, s.r1] = [-s.y1, -s.y0, s.r1, s.r0];
  } else if (kind === 'stack') {
    // Felsnadel: Gesteinsbänke, oben ein bewachsener Tisch
    const h = 34 + r(2) * 42,
      w = 6 + r(3) * 4;
    for (let y = 0, i = 0; y < h; i++) {
      const d = 5 + r(30 + i) * 7,
        q = w * (1.25 - 0.75 * Math.sin(Math.min(1, y / h) * 2.6)) + r(50 + i) * 2;
      add(y, Math.min(h, y + d), q, q * 0.92, i % 3 === 1 ? 'rimearth' : 'rimstone', { rough: 2 });
      y += d;
    }
    add(h, h + 2, w * 1.5, w * 1.35, 'rimmoss', { rough: 2.5 });
  } else if (kind === 'basalt') {
    // Bündel aus Basaltsäulen, die höchste in der Mitte
    const h = 38 + r(2) * 52;
    add(0, h, 5, 5, 'mistrock', { n: 6 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + r(5),
        d = 6.5 + r(10 + i) * 6;
      add(0, h * (0.12 + r(20 + i) * 0.7), 3.6, 3.6, i % 4 ? 'mistrock' : 'cobble', { n: 6, dx: Math.cos(a) * d, dz: Math.sin(a) * d });
    }
  } else if (kind === 'goblet') {
    // Riesenkelch: Stiel, offene Schale voll Wasser
    const h = 24 + r(2) * 44,
      R = 10 + r(3) * 9;
    add(0, 5, 4.4, 2.6, 'stem', { rough: 1 });
    add(5, h, 2.5, 2.2, 'stem');
    add(h * 0.45, h * 0.45 + 2, 6, 3, 'cupmoss', { rough: 2 });
    add(h, h + 3, 3, R * 0.62, 'cap_pink');
    add(h + 3, h + 6, R * 0.62, R * 0.88, 'cap_pink', { fill: 'water' });
    add(h + 6, h + 9, R * 0.88, R, 'cap_pink', { fill: 'water' });
    add(h + 9, h + 10, R + 0.8, R + 0.8, 'cap_teal', { fill: null });
  } else if (kind === 'ice') {
    // gefrorene Fontäne: schmal in der Mitte, oben wie unten weit, daneben Splitter
    const h = 34 + r(2) * 44,
      w = 5 + r(3) * 4;
    for (let i = 0; i < 6; i++) {
      const q = (t) => w * (0.42 + 0.75 * (2 * t - 0.9) ** 2);
      add((h * i) / 6, (h * (i + 1)) / 6, q(i / 6), q((i + 1) / 6), i & 1 ? 'ice' : 'blueice', { rough: 1.6 });
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + r(6),
        n = 8 + r(10 + i) * 18;
      add(0, n, 2.6, 0.4, i % 2 ? 'crystal_teal' : 'blueice', { n: 5, dx: Math.cos(a) * (w + 4), dz: Math.sin(a) * (w + 4), lean: 0.25, a, glow: i % 2 ? 0.4 : 0 });
    }
  } else if (kind === 'tower') {
    // Turm des vergessenen Volks: drei Stockwerke mit Licht in den Fenstern, goldene Spitze
    const w = 6 + Math.round(r(3) * 2),
      h = 20 + r(2) * 22;
    let y = 0;
    for (let i = 0; i < 3; i++) {
      const d = Math.round((h * [1, 0.75, 0.5][i]) / 6) * 6 + 1,
        q = w - i * 1.5;
      add(y, y + d, q, q, 'oldbrick', { n: 4, win: true });
      add(y + d, y + d + 1, q + 1, q + 1, 'oldbrick_dark', { n: 4 });
      y += d + 1;
    }
    add(y, y + 10, w - 3.5, 0.3, 'oldgold', { n: 5 });
  } else if (kind === 'crystal') {
    // Kristalldruse: mehrere schräge Riesenkristalle
    const gem = ['crystal_violet', 'crystal_blue', 'crystal_white', 'crystal_pink'],
      m = 3 + Math.floor(r(4) * 3);
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU + r(5) * TAU,
        h = (i ? 20 : 40) + r(10 + i) * 34,
        w = 3 + r(20 + i) * 3,
        key = gem[(i + Math.floor(r(6) * 4)) % 4],
        o = { n: 5, dx: Math.cos(a) * (i ? 5 : 0), dz: Math.sin(a) * (i ? 5 : 0), lean: i ? 0.35 : 0.08, a, glow: 0.55 };
      add(-2, h * 0.72, w, w * 1.15, key, o);
      add(h * 0.72, h, w * 1.15, 0.3, key, o);
    }
  } else {
    // Glühpilz des Kerns
    const h = 16 + r(2) * 18,
      R = 8 + r(3) * 5,
      cap = r(4) < 0.5 ? 'cap_teal' : 'cap_pink';
    add(0, h, 2.6, 1.8, 'stem', { rough: 0.6 });
    add(h - 2, h + 1, R * 0.8, R, cap, { glow: 0.5 });
    add(h + 1, h + 4, R, R * 0.75, cap, { glow: 0.5 });
    add(h + 4, h + 6, R * 0.6, R * 0.25, cap, { glow: 0.5 });
  }
  return out;
}
const KINDS = { rim: ['stack', 'tree', 'stack'], hang: ['tree'], mist: ['basalt'], cup: ['goblet'], still: ['ice'], bell: ['tower'], star: ['crystal'], core: ['shroom'] };

/** Mitte eines schrägen Stücks auf der Höhe y */
export const segAt = (s, y) => (s.lean ? [s.dx + Math.cos(s.a) * s.lean * y, s.dz + Math.sin(s.a) * s.lean * y] : [s.dx, s.dz]);
/** Abstand zur Achse je nach Querschnitt */
const metric = (n, x, z) => (n === 4 ? Math.max(Math.abs(x), Math.abs(z)) : n === 5 ? (Math.abs(x) + Math.abs(z)) * 0.8 : n === 6 ? Math.max(Math.abs(z), Math.abs(x) * 0.866 + Math.abs(z) * 0.5) : Math.hypot(x, z));

/** Block eines Riesen an einer Stelle (dy ab dem Fuß): Nummer, 0 = Luft, undefined = gehört nicht dazu */
function giantAt(g, x, y, z, seed) {
  let found;
  for (const s of g.segs) {
    if (y < s.y0 || y >= s.y1) continue;
    const [cx, cz] = segAt(s, y),
      t = (y - s.y0) / (s.y1 - s.y0),
      R = s.r0 + (s.r1 - s.r0) * t + (s.rough ? (noise3((g.x + x) / 4, y / 4, (g.z + z) / 4, seed) - 0.5) * s.rough : 0),
      d = metric(s.n, x - cx, z - cz);
    if (d > R) continue;
    if (s.fill !== undefined && d < R - 2) {
      if (s.fill && found === undefined) found = idOf(s.fill);
      continue;
    }
    if (s.win && d > R - 1) {
      // Fensterreihen
      const e = Math.min(Math.abs(x - cx), Math.abs(z - cz)),
        f = Math.floor(y - s.y0) % 6;
      if (f === 0) return idOf('oldbrick_dark');
      if (f > 2 && Math.round(e) % 4 === 0 && e < R - 1) return hash3(g.x + Math.round(x + z), Math.floor(y / 6), g.z, seed) < 0.6 ? idOf('crystal_amber') : 0;
    }
    return idOf(s.key);
  }
  return found;
}

// ------------------------------------------------------------------ Länder

export class AbyssLands {
  constructor(A) {
    this.kept = new Map();
    this.A = A;
    this.all = new Map();
  }

  /** Land des Stockwerks k oder null */
  get(k) {
    let L = this.all.get(k);
    if (L === undefined) {
      if (this.all.size > 60) this.all.clear();
      this.all.set(k, (L = this.make(k)));
    }
    return L;
  }
  /** Länder, deren Boden zwischen zwei Tiefen liegt */
  between(d0, d1) {
    const out = [];
    for (let k = Math.max(1, Math.floor((d0 - 100) / STOREY)); k <= Math.floor((d1 - 60) / STOREY); k++) {
      const L = this.get(k);
      if (L && L.depth >= d0 && L.depth <= d1) out.push(L);
    }
    return out;
  }

  make(k) {
    const A = this.A,
      r = (n) => hash3(k, n, 83, A.seed),
      depth = 60 + k * STOREY + Math.round(r(1) * 40),
      ring = A.ringAt(depth);
    // Abstand zu den Zwischenböden und ihren Bauten
    if (k < 1 || depth - ring.from < 64 || ring.to - depth < 130 || depth > 24800) return null;
    const small = ring.r < 200,
      L = {
        k, depth, ring, y: -1 - depth, R: A.base(depth), style: STYLE[ring.key], rock: ring.rock,
        half: (0.52 + r(3) * 0.46) * Math.min(1.25, Math.sqrt(505 / ring.r)),
        deep: ring.r * (small ? 0.3 : 0.32 + r(4) * 0.17),
        a: k * 2.4 + r(2) * 0.5,
        flip: ring.key === 'hang' && A.flipped(depth),
        plots: [],
      };
    // nicht dort, wo ein besonderer Ort steht oder der Zwillingsfall herabstürzt
    for (let i = 0; i < 8; i++, L.a += 0.8) if (!(ring.i === 0 && Math.abs(turn(L.a - 1.04)) < L.half + 0.06) && !A.marks.some((m) => m.y - m.low - 150 < L.y && m.y + m.high + 60 > L.y && this.out(L, m.x, m.z) < m.r + 26)) return L;
    return null;
  }

  /** Abstand zum Umriss des Landes in Blöcken, negativ = darüber oder darunter (waagerecht gesehen) */
  out(L, x, z) {
    const A = this.A,
      d = A.dist(x, z),
      t = Math.abs(turn(Math.atan2(z - A.z, x - A.x) - L.a)) / L.half;
    if (t >= 1) return Math.max((t - 1) * L.half * d, L.R - d - L.deep) + 4;
    return L.R - d - L.deep * (1 - t * t) ** 0.55 - 14;
  }

  /** Säule des Landes ohne eingeebnete Plätze: h Höhe des Bodens, low Unterseite, w Abstand zur Kante, e zur Wand; null = nichts */
  raw(L, x, z) {
    const A = this.A,
      s = A.seed + L.k * 7,
      d = A.dist(x, z);
    if (d < L.R - L.deep - 16) return null;
    const ang = Math.atan2(z - A.z, x - A.x),
      t = turn(ang - L.a) / L.half;
    if (t <= -1 || t >= 1) return null;
    const e = L.R + A.sway(Math.cos(ang), Math.sin(ang), L.y) - d,
      w = L.deep * (1 - t * t) ** 0.55 * (0.84 + 0.32 * noise2(t * 3 + 40, L.k, s)) + (noise2(x / 24, z / 24, s + 1) - 0.5) * 26 - e;
    if (w <= 0) return null;
    const near = smooth((w - 4) / 26) * smooth((e - 13) / 26),
      n = noise2(x / 44, z / 44, s + 2) * 0.75 + noise2(x / 17, z / 17, s + 3) * 0.25,
      { hill, lake } = L.style;
    let h = 0;
    if (n > 0.5) h = (n - 0.5) * 2.4 * hill * near;
    else if (n < lake) h = -Math.min(5, 1 + (lake - n) * 26) * (near > 0.55 ? 1 : 0);
    // Dunststufen: kantige Stufen statt Hügel
    if (L.ring.key === 'mist') h = Math.round(h / 3) * 3;
    const spike = noise2(x / 5.5, z / 5.5, s + 5);
    return { h: Math.round(h), w, e, low: -Math.round(Math.min(DEEP, 3 + 22 * (1 - Math.exp(-w / 24)) + 46 * (1 - Math.exp(-w / 40)) * Math.max(0, 1 - Math.max(0, e) / L.deep) ** 1.4 + (noise2(x / 9, z / 9, s + 4) - 0.5) * 7 + Math.max(0, spike - 0.74) * 80 * smooth(w / 12))) };
  }

  /** wie raw(), an Gärten und am Fuß der Riesen eingeebnet */
  col(L, x, z, plots = this.plan(L).plots) {
    const c = this.raw(L, x, z);
    if (c)
      for (const p of plots) {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < p.r) c.h = p.h;
        else if (d < p.r + 9) c.h = Math.round(p.h + (c.h - p.h) * ((d - p.r) / 9));
        else continue;
        break;
      }
    return c;
  }

  /** alle 256 Säulen eines Chunks; übereinanderliegende Chunks teilen sie sich */
  cols(L, ox, oz, near) {
    const key = `${L.k},${ox},${oz}`;
    let l = this.kept.get(key);
    if (!l) {
      if (this.kept.size > 90) this.kept.clear();
      l = [];
      for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) l.push(this.col(L, ox + x, oz + z, near));
      this.kept.set(key, l);
    }
    return l;
  }

  /** Riesen und Gärten eines Landes festlegen */
  plan(L) {
    if (L.done) return L;
    L.done = true;
    const A = this.A,
      r = (n) => hash3(L.k, n, 84, A.seed),
      spot = (n, rad) => {
        for (let i = 0; i < 9; i++) {
          const q = (m) => r(n * 40 + i * 3 + m),
            a = L.a + (q(0) * 2 - 1) * L.half * 0.86,
            R = L.R - (rad + 12 + q(1) * (L.deep - rad * 2)),
            x = Math.round(A.x + Math.cos(a) * R),
            z = Math.round(A.z + Math.sin(a) * R),
            c = this.raw(L, x, z);
          if (!c || c.w < rad + 8 || c.e < rad + 12 || c.h < 0 || L.plots.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + rad + 11)) continue;
          return { x, z, a, c };
        }
        return null;
      };
    L.giants = [];
    L.gardens = [];
    const area = L.deep * L.half * 1.5 * (L.R - L.deep * 0.4),
      share = Math.min(1.5, area / 90000);
    for (let i = 0, n = Math.max(2, Math.round(L.style.giants * share)); i < n; i++) {
      const q = (m) => r(3000 + i * 80 + m),
        list = KINDS[L.ring.key],
        segs = giant(L.flip ? 'hung' : list[i % list.length], q),
        foot = Math.max(...segs.filter((s) => (L.flip ? s.y1 > -8 : s.y0 < 4)).map((s) => Math.hypot(s.dx, s.dz) + Math.max(s.r0, s.r1))) + 1,
        p = spot(i, foot + 3);
      if (!p) continue;
      L.plots.push({ x: p.x, z: p.z, r: foot, h: p.c.h });
      L.giants.push({
        x: p.x, z: p.z, segs, foot,
        y: L.y + (L.flip ? p.c.low + 5 : p.c.h + 1),
        r: Math.max(...segs.map((s) => Math.hypot(s.dx, s.dz) + Math.max(s.r0, s.r1) + (s.lean || 0) * Math.max(s.y1, -s.y0) + s.rough)) + 1,
        lo: Math.min(...segs.map((s) => s.y0)), hi: Math.max(...segs.map((s) => s.y1)),
      });
    }
    for (let i = 0, n = Math.min(30, Math.round(area / 2900)); i < n; i++) {
      const small = L.ring.key === 'core',
        size = Math.round(small ? 8 + r(5000 + i) * 6 : 12 + r(5000 + i) ** 1.6 * 22),
        p = spot(60 + i, size * 1.1);
      if (!p) continue;
      L.plots.push({ x: p.x, z: p.z, r: size * 1.12, h: p.c.h });
      L.gardens.push(A.shelf(L.ring, p.x, L.y + p.c.h, p.z, size, p.a, 'floor'));
    }
    return L;
  }

  // ------------------------------------------------------------------ in einen Chunk schneiden

  apply(data, ox, oy, oz) {
    const A = this.A,
      s = A.seed;
    for (const L of this.between(-1 - oy - CS - DEEP - 58, -1 - oy + HIGH + 8)) {
      if (this.out(L, ox + 8, oz + 8) > 40) continue;
      this.plan(L);
      const near = L.plots.filter((p) => Math.abs(p.x - ox - 8) < p.r + 20 && Math.abs(p.z - oz - 8) < p.r + 20),
        { style, ring } = L,
        under = style.under && idOf(style.under),
        moss = ring.mossId,
        ice = ring.key === 'still',
        ores = A.gen.layers.find((q) => q.to >= Math.min(ring.to, 25000)).oreIds,
        turns = (x, z) => Math.floor(((((Math.atan2(z - A.z, x - A.x) % TAU) + TAU) % TAU) / TAU) * PITCH);
      const cols = oy < L.y + style.hill + 4 && oy + CS > L.y - DEEP - 2 ? this.cols(L, ox, oz, near) : null;
      if (cols)
        for (let lz = 0; lz < CS; lz++)
          for (let lx = 0; lx < CS; lx++) {
            const x = ox + lx,
              z = oz + lz,
              c = cols[lx + lz * CS];
            if (!c) continue;
            const wall = c.e < INNER + 4,
              bare = noise2(x / 8, z / 8, s + 21) > 0.76,
              plant = !bare && c.h >= 0 && !L.flip && hash3(x, L.k, z, s ^ 0x3b1) < ring.grow * 0.6;
            for (let ly = 0; ly < CS; ly++) {
              const y = oy + ly - L.y,
                i = lx + lz * CS + ly * CS * CS;
              if (y < c.low || y > Math.max(0, c.h + 1)) continue;
              if (wall) {
                // Der Pfad führt an der Wand durch das Land hindurch
                const depth = -1 - oy - ly,
                  R = A.wall(x, oy + ly, z, A.dist(x, z), A.base(depth)),
                  d = A.dist(x, z);
                if (d >= R) {
                  if (d < R + 3 && !data[i] && ring.key !== 'mist' && y <= c.h) data[i] = L.rock;
                  continue;
                }
                const u = (((depth - turns(x, z)) % PITCH) + PITCH) % PITCH;
                if (ring.key !== 'mist' && d > R - 7 && u >= PITCH - 5) continue;
              }
              let id;
              if (y > c.h) id = c.h < 0 ? (ice ? (y === 0 ? idOf(hash3(x >> 1, 1, z >> 1, s) < 0.6 ? 'blueice' : 'ice') : idOf('water')) : idOf('water')) : plant && (!data[i] || FLUID[data[i]]) ? pickPlant(ring, hash3(z, L.k, x, s)) : undefined;
              else if (y === c.h) id = L.flip ? A.ids.rootrock : c.h < 0 ? under || L.rock : bare ? L.rock : moss;
              else if (y > c.h - 3 && under && !L.flip) id = under;
              else if (L.flip && y < c.low + 3) id = moss;
              else {
                id = L.rock;
                // Erzadern wie in der Schicht dahinter
                for (const o of ores) if (noise3(x / 3.3, (oy + ly) / 3.3, z / 3.3, o.seed) > o.thr) { id = o.id; break; }
              }
              if (id !== undefined) data[i] = id;
            }
          }
      for (const g of L.giants) {
        if (Math.abs(g.x - ox - 8) > g.r + 9 || Math.abs(g.z - oz - 8) > g.r + 9 || oy > g.y + g.hi || oy + CS <= g.y + g.lo) continue;
        for (let ly = 0; ly < CS; ly++)
          for (let lz = 0; lz < CS; lz++)
            for (let lx = 0; lx < CS; lx++) {
              const id = giantAt(g, ox + lx - g.x, oy + ly - g.y, oz + lz - g.z, s);
              if (id !== undefined) data[lx + lz * CS + ly * CS * CS] = id;
            }
      }
      for (const t of L.gardens) if (oy < t.y + 80 && oy + CS > t.y - 58) t.apply(data, ox, oy, oz);
    }
  }

  // ------------------------------------------------------------------ Auskunft

  /** Ist hier in der Nähe eines Landes oder Riesen kein Platz (für Terrassen, Brücken, besondere Orte)? */
  blocks(x, y, z, size) {
    for (const L of this.between(-1 - y - DEEP - 26, -1 - y + HIGH)) {
      const o = this.out(L, x, z);
      if (o > size + 8) continue;
      if (y < L.y + 42) return true;
      // weiter oben stören nur die Riesen
      if (this.plan(L).giants.some((g) => Math.hypot(g.x - x, g.z - z) < g.r + size && y - 30 < g.y + g.hi)) return true;
    }
    return false;
  }
  /** Freier Halbmesser um einen Punkt in der Luft, soweit Länder und Riesen ihn begrenzen */
  room(x, y, z, free) {
    for (const L of this.between(-1 - y - DEEP - 90, -1 - y + HIGH + 10)) {
      if (y > L.y - DEEP - 10 && y < L.y + L.style.hill + 14) free = Math.min(free, this.out(L, x, z));
      if (this.out(L, x, z) < 70) for (const g of this.plan(L).giants) if (y > g.y + g.lo - 6 && y < g.y + g.hi + 6) free = Math.min(free, Math.hypot(g.x - x, g.z - z) - g.r);
    }
    return free;
  }
  /** Steht in diesem Chunk etwas? */
  fills(ox, oy, oz) {
    const x = ox + 8,
      z = oz + 8;
    for (const L of this.between(-1 - oy - CS - DEEP - 58, -1 - oy + HIGH + 8)) {
      if (this.out(L, x, z) > 14) continue;
      if (oy < L.y + L.style.hill + 4 && oy + CS > L.y - DEEP) return true;
      this.plan(L);
      if (L.giants.some((g) => Math.abs(g.x - x) < g.r + 8 && Math.abs(g.z - z) < g.r + 8 && oy < g.y + g.hi && oy + CS > g.y + g.lo)) return true;
      if (L.gardens.some((t) => Math.abs(t.x - x) < t.r + 8 && Math.abs(t.z - z) < t.r + 8 && oy < t.y + 80 && oy + CS > t.y - 58)) return true;
    }
    return false;
  }
  /** Boden des Landes an einer Stelle (oberster Block) oder null; wet = dort steht Wasser */
  top(L, x, z) {
    const c = this.col(L, Math.floor(x), Math.floor(z));
    return c && { y: L.y + Math.max(0, c.h), wet: c.h < 0, w: c.w, e: c.e };
  }
}

function pickPlant(ring, roll) {
  let r = roll * ring.plantIds.reduce((n, [, w]) => n + w, 0);
  for (const [id, w] of ring.plantIds) if ((r -= w) < 0) return id;
  return ring.plantIds[0][0];
}
