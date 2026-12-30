/**
 * Riesenhöhlen der Tiefe: Jede Schicht hat ihre eigene.
 *
 * Eine Höhle ist ein Höhenfeld: Zu jeder Spalte gehören Boden und Decke, dazwischen ist Luft (oder ein See). So steht
 * Wasser nie über, und jeder Chunk rechnet nur seine eigenen Spalten. Säulen, Kristalle und Pilze kommen als
 * Blockliste (SiteBuilder) darüber.
 */
import { BLOCK_BY_KEY, FLUID } from '../BlockRegistry.js';
import { hash3, noise2 } from '../Noise.js';
import { planClusters } from './GiantCrystals.js';

const CS = 16;
const ID = (k) => BLOCK_BY_KEY[k].id;
const TAU = Math.PI * 2;

/**
 * Bauart je Höhle: R Radius, up/down Höhe über/unter der Mitte, p Form (2 = Kugel, größer = steile Wände),
 * floor/roof/rim Blöcke [häufig, Flecken], lake Anteil des Bodens, den der See bedeckt, build Ausstattung, mood Licht.
 */
export const CAVERNS = {
  marble: { name: 'Marmorhalle', R: [30, 44], up: [15, 22], down: [7, 10], p: 3, floor: ['marble', 'gneiss'], roof: ['marble', 'gneiss'], lake: 0.22, build: marble, mood: [0.62, '#fff2dc', '#3a342b', 0.013] },
  giants: { name: 'Höhle der Riesenkristalle', R: [30, 44], up: [18, 26], down: [9, 13], p: 2.4, floor: ['pegmatite', 'pegmatite'], roof: ['pegmatite', 'pegmatite'], build: giants, mood: [0.62, '#e2d6ff', '#241a3c', 0.012] },
  fungus: { name: 'Leuchtpilzwald', R: [34, 50], up: [20, 27], down: [6, 9], p: 3.4, floor: ['glowmoss', 'deepmoss'], sub: 'mycel', roof: ['granulite', 'granulite'], lake: 0.16, build: fungus, mood: [0.58, '#b8fff0', '#0c2c30', 0.014] },
  pipe: { name: 'Diamantschlot', R: [15, 19], up: [44, 50], down: [44, 50], p: 9, floor: ['blueground', 'blueground'], roof: ['blueground', 'crystal_white'], rim: [['diamond', 0.05], ['crystal_blue', 0.05], ['crystal_white', 0.04]], lake: 0.8, build: pipe, mood: [0.6, '#d6ecff', '#10263c', 0.012] },
  grotto: { name: 'Peridotgrotte', R: [32, 46], up: [14, 20], down: [8, 12], p: 2.6, floor: ['deepmoss', 'peridotite'], roof: ['peridotite', 'peridotite'], rim: [['peridot', 0.05], ['crystal_green', 0.08]], lake: 0.32, build: grotto, mood: [0.6, '#dcffb0', '#1a2c10', 0.014] },
  druse: { name: 'Granatdruse', R: [24, 34], up: [22, 30], down: [18, 26], p: 2, floor: ['crystal_red', 'garnet'], roof: ['crystal_red', 'garnet'], rim: [['crystal_white', 0.7], ['garnet', 0.1]], build: druse, mood: [0.62, '#ffc2b0', '#380f12', 0.013] },
  magma: { name: 'Magmakammer', R: [36, 52], up: [20, 28], down: [12, 16], p: 2.8, floor: ['obsidian', 'glowrock'], roof: ['glowrock', 'basalt'], lake: 0.5, fluid: 'lava', build: magma, mood: [0.62, '#ffae78', '#3c1206', 0.013] },
  spires: { name: 'Halle der Xenonadeln', R: [36, 50], up: [22, 30], down: [12, 16], p: 2.6, floor: ['xenostone', 'xenocore'], roof: ['xenocore', 'xenocore'], rim: [['xenite', 0.03], ['crystal_teal', 0.06]], build: spires, mood: [0.6, '#a8fff4', '#06302e', 0.013] },
  lake: { name: 'Tiefer See', R: [44, 58], up: [18, 25], down: [15, 19], p: 2.4, floor: ['deepmoss', 'gravel'], sub: 'gravel', roof: null, lake: 0.68, build: lake, mood: [0.86, '#d2ecff', '#1d4263', 0.0095] },
  // andere Planeten
  ember: { name: 'Glutgewölbe', R: [32, 48], up: [16, 24], down: [10, 14], p: 2.8, floor: ['obsidian', 'magmarock'], roof: ['scoria', 'magmarock'], lake: 0.42, fluid: 'lava', build: magma, mood: [0.6, '#ffb088', '#3a1408', 0.013] },
  ice: { name: 'Eisdom', R: [32, 48], up: [18, 26], down: [8, 12], p: 2.6, floor: ['snow', 'blueice'], roof: ['blueice', 'ice'], rim: [['crystal_blue', 0.05], ['ice', 0.2]], lake: 0.25, build: ice, mood: [0.64, '#cfeaff', '#17324e', 0.013] },
  spore: { name: 'Sporengarten', R: [34, 50], up: [20, 27], down: [6, 9], p: 3.4, floor: ['glowmoss', 'mycel'], sub: 'mycelrock', roof: ['mycelrock', 'mycelrock'], lake: 0.16, build: fungus, mood: [0.58, '#f0c4ff', '#2a0f38', 0.014] },
};
/** Grundgestein der Schicht -> Höhle */
export const CAVERN_OF = {
  gneiss: 'marble', pegmatite: 'giants', granulite: 'fungus', blueground: 'pipe', peridotite: 'grotto', eclogite: 'druse', glowrock: 'magma', xenocore: 'spires', xenostone: 'spires',
  tuff: 'ember', magmatite: 'ember', embermantle: 'ember', blueice: 'ice', saltrock: 'giants', cryoslate: 'ice', hpice: 'ice', lumenrock: 'giants', mycelrock: 'spore', resonite: 'spires', plasmarock: 'spires',
};

const pick = (r, [a, b]) => Math.round(a + r * (b - a));

export class Cavern {
  constructor(gen, kind, x, y, z, seed, size = 1) {
    const C = CAVERNS[kind],
      r = (n) => hash3(x, n, z, seed ^ y);
    Object.assign(this, { gen, kind, C, x, y, z, seed });
    this.R = Math.round(pick(r(1), C.R) * size);
    this.up = Math.round(pick(r(2), C.up) * size);
    this.down = Math.round(pick(r(3), C.down) * size);
    const pair = (l) => l && l.map(ID);
    this.floorIds = pair(C.floor);
    this.subId = C.sub ? ID(C.sub) : 0;
    this.roofIds = pair(C.roof);
    this.rimIds = (C.rim || []).map(([k, p]) => [ID(k), p]);
    this.fluid = C.lake ? ID(C.fluid || 'water') : 0;
    /** oberste Seeschicht (y), darunter steht Wasser oder Lava */
    this.level = -1e9;
    this.cols = new Map();
    if (C.lake) this.level = this.shore(C.lake);
  }

  /** Höhe, unter der der gewünschte Anteil des Bodens liegt */
  shore(part) {
    const f = [];
    for (let dz = -this.R - 6; dz <= this.R + 6; dz += 4)
      for (let dx = -this.R - 6; dx <= this.R + 6; dx += 4) {
        const v = this.col(this.x + dx, this.z + dz);
        if (v) f.push(v.f);
      }
    f.sort((a, b) => a - b);
    return f[Math.floor(f.length * part)] ?? -1e9;
  }

  /** 0 in der Mitte, 1 am Rand; über 1 liegt Gestein */
  rho(x, z) {
    return Math.hypot(x - this.x, z - this.z) / this.R + (noise2(x / 13, z / 13, this.seed + 5) - 0.5) * (this.C.p > 6 ? 0.12 : 0.34);
  }

  /** { f: oberster Bodenblock, c: unterster Deckenblock } einer Spalte, null außerhalb */
  col(x, z) {
    const key = (x - this.x + 512) * 1024 + (z - this.z + 512);
    let v = this.cols.get(key);
    if (v !== undefined) return v;
    const q = this.rho(x, z);
    if (q >= 1) v = null;
    else {
      const e = Math.pow(1 - Math.pow(Math.max(0, q), this.C.p), 1 / this.C.p),
        s = this.seed;
      const bump = ((noise2(x / 9, z / 9, s + 6) - 0.5) * 3 + (noise2(x / 24, z / 24, s + 10) - 0.5) * this.down * 0.95) * e,
        hang = noise2(x / 11, z / 11, s + 7) * 0.45 * e;
      const f = Math.round(this.y - this.down * e + (this.C.flat ? 0 : bump)),
        c = Math.round(this.y + this.up * e * (1.12 - hang));
      v = c - f < 3 ? null : { f, c };
    }
    this.cols.set(key, v);
    return v;
  }

  /** Grundform in einen Chunk schneiden */
  carve(data, ox, oy, oz) {
    const W = this.R + 14;
    if (Math.abs(ox + 8 - this.x) > W + 8 || Math.abs(oz + 8 - this.z) > W + 8 || oy > this.y + this.up * 1.2 + 6 || oy + CS < this.y - this.down - 9) return;
    const F = this.floorIds,
      roof = this.roofIds,
      s = this.seed;
    for (let lz = 0; lz < CS; lz++)
      for (let lx = 0; lx < CS; lx++) {
        const x = ox + lx,
          z = oz + lz,
          at = lx + lz * CS,
          v = this.col(x, z);
        if (!v) {
          // Mantel: Hier darf nichts aus dem See hinaus- oder von außen hineinlaufen
          const q = this.rho(x, z);
          if (q > 1.35) continue;
          const lo = Math.max(oy, this.y - this.down - 6),
            hi = Math.min(oy + 15, this.y + this.up + 4);
          for (let y = lo; y <= hi; y++) {
            const i = at + (y - oy) * CS * CS;
            if (FLUID[data[i]] || (y <= this.level + 1 && !data[i])) data[i] = this.gen.layerFor(x, y, z, -1 - y).baseId;
            else if (q < 1.16 && data[i])
              for (const [id, p] of this.rimIds) if (hash3(x, y, z, s + id) < p) {
                data[i] = id;
                break;
              }
          }
          continue;
        }
        const patch = noise2(x / 6, z / 6, s + 8) > 0.6 ? 1 : 0;
        for (let y = Math.max(oy, v.f - 4); y <= Math.min(oy + 15, v.c + 3); y++) {
          const i = at + (y - oy) * CS * CS;
          if (y > v.f && y < v.c) data[i] = y <= this.level ? this.fluid : 0;
          else if (y === v.f) data[i] = y < this.level && this.fluid && !FLUID_HOT(this.C) ? ID('gravel') : F[patch];
          else if (y < v.f) {
            if (y >= v.f - 2 && this.subId) data[i] = this.subId;
            else if (!data[i] || FLUID[data[i]]) data[i] = this.gen.layerFor(x, y, z, -1 - y).baseId;
          } else if (y <= v.c + 1 && roof) data[i] = roof[hash3(x, y, z, s + 9) < 0.16 ? 1 : 0];
          else if (FLUID[data[i]]) data[i] = this.gen.layerFor(x, y, z, -1 - y).baseId;
        }
      }
  }

  /** Ausstattung: b = Builder mit Nullpunkt in der Höhlenmitte */
  furnish(b) {
    const t = new Tools(this, b);
    this.C.build(t);
    return t;
  }

  contains(x, y, z, m = 0) {
    const v = this.col(Math.floor(x), Math.floor(z));
    return !!v && y > v.f - 1 - m && y < v.c + 1 + m;
  }
}
const FLUID_HOT = (C) => C.fluid === 'lava';

/** Bauhilfen: Alles relativ zur Höhlenmitte */
class Tools {
  constructor(c, b) {
    Object.assign(this, { c, b, lamps: [], crystals: [], chests: [], falls: [], gates: [], folk: [], hoards: [], heart: null, n: 0 });
  }
  /** fortlaufender Zufall */
  r(a = 1, z = 0) {
    return z + hash3(this.c.x, ++this.n, this.c.z, this.c.seed ^ 0x77) * (a - z);
  }
  col(x, z) {
    const v = this.c.col(this.c.x + x, this.c.z + z);
    return v && { f: v.f - this.c.y, c: v.c - this.c.y };
  }
  get level() {
    return this.c.level - this.c.y;
  }
  /** Trockener Platz auf dem Boden: [x, z, Boden, Decke] oder null */
  spot(far = 0.85, near = 0, tries = 14) {
    for (let i = 0; i < tries; i++) {
      const a = this.r(TAU),
        d = Math.sqrt(this.r(far * far, near * near)) * this.c.R,
        x = Math.round(Math.cos(a) * d),
        z = Math.round(Math.sin(a) * d),
        v = this.col(x, z);
      if (v && v.f >= this.level && v.c - v.f > 4) return [x, z, v.f, v.c];
    }
    return null;
  }
  lamp(x, y, z, col, range = 17) {
    this.lamps.push({ ...this.b.world(x + 0.5, y + 0.5, z + 0.5), range, col });
  }
  chest(far = 0.8) {
    const s = this.spot(far, 0.15);
    if (!s) return;
    this.put(s[0], s[2] + 1, s[1], 'treasure');
    this.chests.push(s);
  }
  mineral(far = 0.9) {
    const s = this.spot(far, 0.2);
    if (s && !this.b.get(s[0], s[2] + 1, s[1])) this.put(s[0], s[2] + 1, s[1], 'mineral');
  }
  /** Fundstücke am Ende: jede Höhle hat Truhen und Mineralien */
  loot(chests, minerals) {
    for (let i = 0; i < chests; i++) this.chest();
    for (let i = 0; i < minerals; i++) this.mineral();
  }
  put(x, y, z, k) {
    this.b.set(x, y, z, k);
  }
  /** Scheibe mit Radius r */
  disc(x, y, z, r, k, rough = 0) {
    const n = Math.ceil(r);
    for (let dz = -n; dz <= n; dz++)
      for (let dx = -n; dx <= n; dx++) if (Math.hypot(dx, dz) <= r + (rough ? (this.b.rnd(x + dx, y, z + dz, 3) - 0.5) * rough : 0)) this.put(x + dx, y, z + dz, typeof k === 'function' ? k(x + dx, y, z + dz) : k);
  }
  /** Säule vom Boden bis zur Decke, oben und unten breiter */
  pillar(x, z, r, k) {
    const v = this.col(x, z);
    if (!v) return;
    for (let y = v.f - 1; y <= v.c; y++) {
      const d = Math.min(y - v.f, v.c - y),
        w = r + Math.max(0, 2.6 - d * 0.55);
      this.disc(x, y, z, w, k, 0.7);
    }
  }
  /** Balken von a nach b, Dicke w: schräge Kristalle */
  beam(a, b, w, k, tip = k) {
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]))) || 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        q = w * (t > 0.82 ? (1 - t) / 0.18 : 1),
        c = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * t),
        m = Math.ceil(q);
      for (let dy = -m; dy <= m; dy++)
        for (let dz = -m; dz <= m; dz++)
          for (let dx = -m; dx <= m; dx++) if (Math.abs(dx) + Math.abs(dy) * 0.6 + Math.abs(dz) <= q + 0.35) this.put(Math.round(c[0]) + dx, Math.round(c[1]) + dy, Math.round(c[2]) + dz, t > 0.9 ? tip : k);
    }
  }
  /** Kristallgruppe am Boden (up = 1) oder an der Decke (-1) */
  cluster(x, z, k, tall, up = 1, col = null) {
    const v = this.col(x, z);
    if (!v) return;
    const y = up > 0 ? v.f : v.c;
    for (const [dx, dz, h] of [[0, 0, 1], [1, 0, 0.6], [-1, 0, 0.45], [0, 1, 0.7], [0, -1, 0.35], [1, 1, 0.3]]) for (let i = 0; i <= Math.round(tall * h); i++) this.put(x + dx, y + i * up, z + dz, k);
    if (col) this.lamp(x, y + (tall + 1) * up, z, col, 15);
  }
  /** Ranken von der Decke */
  vines(n, max, k = 'glowvine') {
    for (let i = 0; i < n; i++) {
      const a = this.r(TAU),
        d = Math.sqrt(this.r()) * this.c.R * 0.9,
        x = Math.round(Math.cos(a) * d),
        z = Math.round(Math.sin(a) * d),
        v = this.col(x, z);
      if (!v || this.b.get(x, v.c, z) !== undefined) continue;
      const len = Math.min(2 + Math.floor(this.r(max)), v.c - Math.max(v.f, this.level) - 4);
      for (let j = 1; j <= len; j++) this.put(x, v.c - j, z, k);
    }
  }
  drips(n) {
    for (let i = 0; i < n; i++) {
      const a = this.r(TAU),
        d = Math.sqrt(this.r()) * this.c.R * 0.95,
        x = Math.round(Math.cos(a) * d),
        z = Math.round(Math.sin(a) * d),
        v = this.col(x, z);
      if (!v || v.c - v.f < 5 || this.b.get(x, v.c - 1, z) !== undefined) continue;
      const h = Math.floor(this.r(3));
      for (let j = 0; j < h; j++) this.put(x, v.c - 1 - j, z, 'limestone');
      this.put(x, v.c - 1 - h, z, 'drip_down');
      if (v.f >= this.level && this.r() < 0.6 && this.b.get(x, v.f + 1, z) === undefined) this.put(x, v.f + 1, z, 'drip_up');
    }
  }
  /** Wasser- oder Lavafall aus der Decke in den See */
  fall(k = 'water', w = 1) {
    for (let i = 0; i < 24; i++) {
      const a = this.r(TAU),
        d = this.r(0.75, 0.1) * this.c.R,
        x = Math.round(Math.cos(a) * d),
        z = Math.round(Math.sin(a) * d);
      const cells = [];
      for (let dz = 0; dz <= w; dz++) for (let dx = 0; dx <= w; dx++) cells.push([x + dx, z + dz, this.col(x + dx, z + dz)]);
      if (cells.some(([, , v]) => !v || v.f >= this.level - 1) || cells.some(([cx, cz, v]) => this.b.get(cx, v.c - 1, cz))) continue;
      const top = Math.max(...cells.map(([, , v]) => v.c)) + 1;
      for (const [cx, cz] of cells) {
        for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = this.col(cx + ox, cz + oz)?.c ?? top - 3; y <= top; y++) if (!cells.some(([p, q]) => p === cx + ox && q === cz + oz)) this.b.fill(cx + ox, y, cz + oz, 'cobble');
        this.put(cx, top + 1, cz, 'cobble');
        this.put(cx, top, cz, k);
        for (let y = top - 1; y > this.level; y--) this.put(cx, y, cz, k + '_8');
      }
      this.falls.push({ ...this.b.world(x + (w + 1) / 2, this.level + 1, z + (w + 1) / 2), top: this.c.y + top, hot: k === 'lava' });
      return true;
    }
    return false;
  }
}

function marble(t) {
  const n = 9 + Math.floor(t.r(6));
  for (let i = 0; i < n; i++) {
    const s = t.spot(0.82, 0.12);
    if (s) t.pillar(s[0], s[1], t.r(2.6, 1.4), (x, y, z) => (t.b.rnd(x, y, z, 1) < 0.08 ? 'quartz' : 'marble'));
  }
  t.drips(46);
  for (let i = 0; i < 6; i++) {
    const s = t.spot(0.8);
    if (s) t.cluster(s[0], s[1], i % 2 ? 'crystal_amber' : 'crystal_white', 2 + t.r(3), 1, i % 2 ? [1, 0.75, 0.4] : [1, 0.95, 0.86]);
  }
  t.fall();
  t.loot(2, 2);
}

/** Zwei Arten im Wechsel: glatte Amethystgruppen oder gerade Säulen aus Kristallblöcken */
function giants(t) {
  t.loot(2, 3);
  if (hash3(t.c.x, t.c.y, t.c.z, 0x6a7) < 0.5) return planClusters(t);
  for (let i = 0; i < 17; i++) {
    const s = t.spot(0.9, 0.08);
    // Truhen bleiben frei
    if (!s || t.chests.some((c) => Math.hypot(c[0] - s[0], c[1] - s[1]) < 6)) continue;
    const up = i % 4 !== 3,
      h = t.r(20, 8);
    for (let k = 0; k < 7; k++) {
      const a = (k / 6) * TAU,
        q = k ? 2.4 : 0,
        x = Math.round(s[0] + Math.cos(a) * q),
        z = Math.round(s[1] + Math.sin(a) * q),
        l = Math.min(s[3] - s[2] - 3, h * (k ? t.r(0.8, 0.2) : 1));
      for (let y = -1; y <= l; y++) t.disc(x, up ? s[2] + y : s[3] - y, z, y > l - 1 ? 0.3 : 1.1, y > l * 0.72 ? 'crystal_white' : 'crystal_violet');
    }
    t.lamp(s[0], up ? s[2] + h * 0.6 : s[3] - h * 0.6, s[1], [0.75, 0.6, 1], 22);
  }
}

function fungus(t) {
  const caps = [['cap_teal', [0.45, 1, 0.9]], ['cap_pink', [1, 0.55, 0.8]], ['cap_teal', [0.45, 1, 0.9]], ['cap_spot', [1, 0.92, 0.7]]];
  const n = 13 + Math.floor(t.r(7));
  for (let i = 0; i < n; i++) {
    const s = t.spot(0.84, 0.08);
    if (!s) continue;
    const [k, col] = caps[i % 4],
      h = Math.min(s[3] - s[2] - 5, Math.round(t.r(17, 6)));
    if (h < 4) continue;
    const r = Math.min(7, 2.5 + h * 0.33),
      lean = [t.r(0.24, -0.24), t.r(0.24, -0.24)];
    let x = s[0],
      z = s[1];
    for (let y = 0; y <= h; y++) {
      x = Math.round(s[0] + lean[0] * y);
      z = Math.round(s[1] + lean[1] * y);
      t.disc(x, s[2] + y, z, h > 9 ? 1.2 : 0.4, 'stem');
    }
    // Hut: Kuppel, unten offen, helle Tupfen
    const dome = Math.max(2, Math.round(r * 0.5));
    for (let y = 0; y <= dome; y++) {
      const q = r * Math.sqrt(1 - (y / (dome + 0.6)) ** 2);
      t.disc(x, s[2] + h + y, z, q, (px, py, pz) => (t.b.rnd(px, py, pz, 4) < 0.1 && k !== 'cap_spot' ? 'cap_spot' : k));
      if (y < dome - 1) t.disc(x, s[2] + h + y, z, q - 1.3, null);
    }
    t.disc(x, s[2] + h, z, h > 9 ? 1.2 : 0.4, 'stem');
    t.put(x, s[2] + h - 1, z, 'lightbox');
    t.lamp(x, s[2] + h - 2, z, col, 20);
  }
  for (let i = 0; i < 90; i++) {
    const s = t.spot(0.95);
    if (s && t.b.get(s[0], s[2] + 1, s[1]) === undefined) t.put(s[0], s[2] + 1, s[1], i % 4 ? 'glowcap' : 'fern');
  }
  t.vines(70, 9);
  t.loot(2, 2);
}

function pipe(t) {
  // Wendelsims an der Wand entlang, vom Grund bis unter die Decke
  const { R, up, down } = t.c,
    lo = -down + 9,
    hi = up - 8,
    steps = (hi - lo) * 5;
  for (let i = 0; i <= steps; i++) {
    const y = Math.round(lo + (i / steps) * (hi - lo)),
      a = (i / 5) * (4.4 / R);
    for (let d = R * 1.12; d > 3; d -= 0.6) {
      const x = Math.round(Math.cos(a) * d),
        z = Math.round(Math.sin(a) * d);
      if (!t.col(x, z)) continue;
      const wall = [0, 1, 2, 3, 4].findIndex((q) => !t.col(Math.round(Math.cos(a) * (d + q * 0.8)), Math.round(Math.sin(a) * (d + q * 0.8))));
      if (wall < 0) break;
      t.put(x, y, z, t.b.rnd(x, y, z, 2) < 0.1 ? 'crystal_blue' : 'blueground');
    }
    if (i % 60 === 30) t.lamp(Math.round(Math.cos(a) * R * 0.7), y + 2, Math.round(Math.sin(a) * R * 0.7), [0.7, 0.88, 1], 18);
  }
  // Kristalle ragen aus den Wänden
  for (let i = 0; i < 34; i++) {
    const a = t.r(TAU),
      y = t.r(hi, lo),
      d = R * 1.02,
      k = i % 3 ? 'crystal_white' : 'crystal_blue',
      len = t.r(6, 2.5);
    t.beam([Math.cos(a) * d, y, Math.sin(a) * d], [Math.cos(a) * (d - len), y + t.r(4, -1), Math.sin(a) * (d - len)], 0.9, k);
  }
  t.fall();
  for (let i = 0; i < 3; i++) t.mineral();
  t.chest();
}

function grotto(t) {
  for (let i = 0; i < 13; i++) {
    const s = t.spot(0.9);
    if (s) t.cluster(s[0], s[1], 'crystal_green', 2 + t.r(6), i % 3 ? 1 : -1, i % 2 ? [0.7, 1, 0.4] : null);
  }
  for (let i = 0; i < 5; i++) {
    const s = t.spot(0.75, 0.2);
    if (s) t.pillar(s[0], s[1], t.r(2.2, 1.2), (x, y, z) => (noise2((x + z) / 4, y / 5, t.c.seed + 3) > 0.56 ? 'deepmoss' : 'peridotite'));
  }
  for (let i = 0; i < 50; i++) {
    const s = t.spot(0.95);
    if (s && t.b.get(s[0], s[2] + 1, s[1]) === undefined) t.put(s[0], s[2] + 1, s[1], i % 3 ? 'fern' : 'glowcap');
  }
  t.vines(110, 8);
  t.fall();
  t.fall();
  t.loot(2, 2);
}

function druse(t) {
  // Kristalle wachsen von allen Wänden nach innen
  const { R, up, down } = t.c;
  for (let i = 0; i < 150; i++) {
    const a = t.r(TAU),
      e = Math.asin(t.r(1, -1)),
      dir = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)],
      at = [dir[0] * R * 0.98, dir[1] * (e > 0 ? up : down) * 0.98, dir[2] * R * 0.98],
      len = t.r(8, 2.5) * (i % 9 ? 1 : 1.7);
    t.beam(at, at.map((v, j) => v - dir[j] * len + t.r(1.5, -1.5)), t.r(1.5, 0.5), i % 7 === 0 ? 'garnet' : i % 11 === 0 ? 'crystal_pink' : 'crystal_red');
    if (i % 16 === 0) t.lamp(...at.map((v, j) => Math.round(v - dir[j] * (len + 2))), [1, 0.5, 0.42], 19);
  }
  t.loot(1, 4);
}

function magma(t) {
  const hex = (x, z, r, top, k) => {
    const v = t.col(x, z);
    if (v) for (let y = v.f - 1; y <= Math.min(top, v.c - 4); y++) t.disc(x, y, z, r, k);
  };
  // Basaltsäulen wie Trittsteine über dem Lavasee, zu den Seiten höher
  const n = Math.round(t.c.R * 1.5);
  for (let i = 0; i < n; i++) {
    const a = t.r(TAU),
      d = Math.sqrt(t.r(0.86)) * t.c.R,
      x = Math.round(Math.cos(a) * d),
      z = Math.round(Math.sin(a) * d);
    hex(x, z, t.r(2.4, 1.2), t.level + 1 + Math.floor(t.r(3) + (d / t.c.R) ** 2 * 7), i % 5 ? 'basalt' : 'obsidian');
  }
  // Weg quer durch die Kammer
  const a = t.r(TAU);
  for (let d = -t.c.R; d <= t.c.R; d++) {
    const bend = Math.sin(d / 9) * 5,
      x = Math.round(Math.cos(a) * d - Math.sin(a) * bend),
      z = Math.round(Math.sin(a) * d + Math.cos(a) * bend),
      v = t.col(x, z);
    if (v && v.f < t.level + 2) t.disc(x, t.level + 1, z, 1.9, (px, py, pz) => (t.b.rnd(px, py, pz, 2) < 0.2 ? 'obsidian' : 'basalt'));
  }
  t.fall('lava', 1);
  t.fall('lava', 1);
  t.b.seal('basalt');
  for (let i = 0; i < 8; i++) {
    const s = t.spot(0.9);
    if (s) t.cluster(s[0], s[1], 'crystal_amber', 2 + t.r(4), i % 2 ? 1 : -1, [1, 0.6, 0.25]);
  }
  t.loot(2, 2);
}

function spires(t) {
  for (let i = 0; i < 26; i++) {
    const s = t.spot(0.92, 0.05);
    if (!s) continue;
    const h = t.r(s[3] - s[2] - 3, 5),
      up = i % 3 !== 0,
      y = up ? s[2] - 1 : s[3] + 1,
      w = 1 + h * 0.13;
    for (let j = 0; j <= h; j++) t.disc(s[0], y + (up ? j : -j), s[1], w * (1 - j / (h + 1)), j > h - 3 ? 'crystal_teal' : 'xenocore', 0.5);
    if (i % 3 === 1) t.lamp(s[0], y + h + 1, s[1], [0.4, 1, 0.95], 20);
  }
  // schwebende Felsen mit Kristallen
  for (let i = 0; i < 7; i++) {
    const s = t.spot(0.6, 0.1);
    if (!s || s[3] - s[2] < 18) continue;
    const y = Math.round(s[2] + (s[3] - s[2]) * t.r(0.65, 0.4)),
      r = t.r(4.5, 2.5);
    for (let j = 0; j < 4; j++) t.disc(s[0], y - j, s[1], r * (1 - j / 4.4), j ? 'xenostone' : 'glowmoss', 0.8);
    for (let j = 1; j < 4; j++) t.put(s[0], y + j, s[1], 'crystal_teal');
    t.lamp(s[0], y + 5, s[1], [0.45, 1, 0.9], 18);
  }
  t.loot(2, 3);
}

function lake(t) {
  const isle = Math.round(t.r(7, 4)),
    v = t.col(0, 0);
  if (v) for (let y = v.f; y <= t.level + 1; y++) t.disc(0, y, 0, isle + (t.level - y) * 0.7, y > t.level ? 'deepmoss' : 'cobble', 1);
  if (v) {
    t.put(0, t.level + 2, 0, 'treasure');
    t.cluster(isle - 2, 0, 'crystal_blue', 0);
    for (let j = 1; j < 5; j++) t.put(-2, t.level + 1 + j, 1, j < 4 ? 'crystal_blue' : 'crystal_white');
    t.lamp(-2, t.level + 7, 1, [0.55, 0.8, 1], 24);
  }
  for (let i = 0; i < 3 + Math.floor(t.r(2)); i++) t.fall();
  for (let i = 0; i < 80; i++) {
    const s = t.spot(0.98, 0.5);
    if (s && t.b.get(s[0], s[2] + 1, s[1]) === undefined) t.put(s[0], s[2] + 1, s[1], ['glowcap', 'fern', 'reed'][i % 3]);
  }
  for (let i = 0; i < 9; i++) {
    const s = t.spot(0.95, 0.4);
    if (s) t.cluster(s[0], s[1], i % 2 ? 'crystal_blue' : 'crystal_teal', 1 + t.r(3), 1, [0.5, 0.85, 1]);
  }
  t.vines(120, 10);
  t.drips(30);
  t.loot(1, 2);
}

function ice(t) {
  for (let i = 0; i < 9; i++) {
    const s = t.spot(0.8, 0.12);
    if (s) t.pillar(s[0], s[1], t.r(2.4, 1.2), (x, y, z) => (t.b.rnd(x, y, z, 1) < 0.25 ? 'ice' : 'blueice'));
  }
  for (let i = 0; i < 60; i++) {
    const s = t.spot(0.95);
    if (!s) continue;
    const h = t.r(8, 2);
    for (let j = 0; j < h; j++) t.disc(s[0], s[3] - j, s[1], j < h * 0.4 ? 0.9 : 0.3, 'ice');
  }
  for (let i = 0; i < 10; i++) {
    const s = t.spot(0.9);
    if (s) t.cluster(s[0], s[1], i % 2 ? 'crystal_blue' : 'crystal_white', 2 + t.r(5), 1, [0.6, 0.85, 1]);
  }
  t.fall();
  t.loot(2, 2);
}
