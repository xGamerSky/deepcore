/**
 * Die Stadt rund um den Abgrund von Vorago: eine Promenade mit Brüstung an der Kante, dahinter Häuserzeilen, Gassen,
 * Plätze und Gärten, einmal ganz um das Loch. Acht Viertel mit eigenen Farben, alles aus dem Seed.
 * Auf der Seite der Basis bleibt sie offen: Dort liegen Startgrundstück und Taucherlager.
 */
import { hash3 } from './Noise.js';
import { BLOCK_BY_KEY } from './BlockRegistry.js';
import { Builder } from './SiteBuilder.js';
import { spike, tree } from './AbyssGardens.js';
import { RIM } from './Abyss.js';

const TAU = Math.PI * 2;
const CS = 16;
/** Bauplätze je Umrundung und Reihen: Abstand zur Kante (m) */
export const PLOTS = 204;
const ROWS = [17, 37, 57];
/** so weit reicht die Stadt hinter die Kante */
export const TOWN = 72;
/** Viertel: Name, Wände, Eckpfosten, Dächer */
// prettier-ignore
export const QUARTERS = [
  { name: 'Hafenviertel',      wall: ['planks', 'limebrick'],      post: 'dark_oak_log', roof: ['granitebrick', 'planks_dark'] },
  { name: 'Gildenviertel',     wall: ['stonebrick', 'limebrick'],  post: 'stonebrick',   roof: ['cloth_red', 'granitebrick'] },
  { name: 'Weberviertel',      wall: ['plaster', 'cloth_white'],   post: 'cherry_log',   roof: ['cloth_red', 'planks'] },
  { name: 'Oberstadt',         wall: ['marble', 'limebrick'],      post: 'marble',       roof: ['oldbrick_dark', 'planks_dark'] },
  { name: 'Mühlenviertel',     wall: ['plaster', 'planks'],        post: 'redwood_log',  roof: ['hay', 'planks_dark'] },
  { name: 'Schmiedeviertel',   wall: ['cobble', 'stonebrick'],     post: 'dark_oak_log', roof: ['oldbrick_dark', 'steel_dark'] },
  { name: 'Gärtnerviertel',    wall: ['limebrick', 'plaster'],     post: 'cherry_log',   roof: ['leaves_dark_oak', 'granitebrick'] },
  { name: 'Laternenviertel',   wall: ['planks_dark', 'plaster'],   post: 'dark_oak_log', roof: ['planks_dark', 'granitebrick'] },
];
const ID = (k) => BLOCK_BY_KEY[k].id;

/** Builder, der um Vierteldrehungen dreht: Türen zeigen so zur Promenade */
function turned(b, q) {
  const rot = [(x, z) => [x, z], (x, z) => [z, -x], (x, z) => [-x, -z], (x, z) => [-z, x]][q & 3];
  const face = { n: 'nesw', e: 'eswn', s: 'swne', w: 'wnes' };
  return {
    set(x, y, z, k) {
      const [a, c] = rot(x, z),
        m = k && /^(chair|shelf|sign|stairs_planks|door|door_top)_([nesw])$/.exec(k);
      b.set(a, y, c, m ? `${m[1]}_${face[m[2]][q & 3]}` : k);
    },
    rnd: (x, y, z, n) => b.rnd(x, y, z, n),
    get(x, y, z) {
      const [a, c] = rot(x, z);
      return b.get(a, y, c);
    },
    at: (x, z) => rot(x, z),
  };
}

export class AbyssTown {
  constructor(A) {
    this.A = A;
    this.gen = A.gen;
    this.seed = A.seed ^ 0x70f7;
    this.sites = new Map();
    this.turn = hash3(3, 1, 4, this.seed);
    this.road = [ID('stonebrick'), ID('cobble'), ID('limebrick'), ID('gravel')];
    this.lampId = ID('crystal_amber');
    this.postId = ID('fence_planks_dark');
  }

  /** Kante des Lochs in Richtung a (Halbmesser) */
  edge(a) {
    const A = this.A,
      b = A.rings[0].r,
      u = Math.cos(a),
      v = Math.sin(a);
    return A.wall(A.x + u * b, -2, A.z + v * b, b, b);
  }
  /** Startgrundstück, Basis und Taucherlager bleiben frei */
  blocked(x, z, r = 0) {
    return (Math.abs(x) < 52 + r && z > -74 - r) || Math.hypot(x - this.A.camp.x, z - this.A.camp.z) < 30 + r;
  }
  quarter(a) {
    return QUARTERS[Math.floor(((((a / TAU + this.turn) % 1) + 1) % 1) * QUARTERS.length)];
  }

  /** Bauplatz i in Reihe k: Ort oder null */
  plot(i, k) {
    i = ((i % PLOTS) + PLOTS) % PLOTS;
    const key = i * 4 + k;
    let s = this.sites.get(key);
    if (s !== undefined) return s;
    s = null;
    const r = (n) => hash3(i, k * 20 + n, 7, this.seed),
      a = ((i + 0.5 + (r(1) - 0.5) * 0.25 + (k === 1 ? 0.5 : 0)) / PLOTS) * TAU,
      R = this.edge(a) + ROWS[k],
      x = Math.round(this.A.x + Math.cos(a) * R),
      z = Math.round(this.A.z + Math.sin(a) * R),
      // alle siebzehn Plätze führt eine Straße hinaus, hinten stehen die Häuser lockerer
      street = i % 17 === 0 || (k === 1 && i % 17 === 16),
      special = k === 0 && !street && i % 34 === 9 ? 'square' : k === 1 && i % 51 === 26 ? 'hall' : k === 0 && i % 51 === 38 ? 'light' : null,
      near = k < 2 && [-1, 0, 1].some((j) => (j || k) && (this.kind(i + j) === 'square' || (k && j && (i + j) % 51 === 26)));
    if (!this.blocked(x, z, 9) && !street && !near && (special || r(2) < [0.93, 0.84, 0.5][k])) {
      const kind = special || (r(3) < [0.02, 0.1, 0.45][k] ? 'garden' : r(3) < 0.2 ? 'tower' : r(3) < 0.4 && !k ? 'shop' : 'house'),
        b = new Builder({ kind: 'town', what: kind, key: `t${i},${k}`, size: 8, r: special ? 15 : 9, a, i, k, q: this.quarter(a), lamps: [], w: 0, h: 0 });
      let y = -9;
      for (const [dx, dz] of [[0, 0], [4, 4], [-4, 4], [4, -4], [-4, -4]]) y = Math.max(y, this.gen.surfaceTop(x + dx, z + dz));
      b.at(x, y + 1, z);
      b.ground = (dx, dz) => this.gen.surfaceTop(x + dx, z + dz) - y;
      s = b.site;
      // Maße stehen sofort fest: Die Fernsicht braucht sie, ohne das Haus zu bauen
      Object.assign(s, shapeOf(s, r));
      s.plan = () => {
        raise(this, b, r);
        b.done();
      };
    }
    this.sites.set(key, s);
    return s;
  }
  kind(i) {
    i = ((i % PLOTS) + PLOTS) % PLOTS;
    return i % 17 && i % 34 === 9 ? 'square' : null;
  }

  /** alle Bauplätze, deren Mitte höchstens dist von (x, z) entfernt ist */
  around(x, z, dist) {
    const A = this.A,
      d = A.dist(x, z),
      out = [];
    if (d < 420 - dist || d > RIM + TOWN + dist) return out;
    const a = Math.atan2(z - A.z, x - A.x),
      span = Math.ceil(((dist + 20) / 460 / TAU) * PLOTS) + 1,
      mid = Math.floor((((a / TAU) % 1) + 1) * PLOTS);
    for (let i = mid - span; i <= mid + span; i++)
      for (let k = 0; k < ROWS.length; k++) {
        const s = this.plot(i, k);
        if (!s) continue;
        const D = Math.hypot(s.x - x, s.z - z);
        if (D < dist) out.push({ d: D, site: s });
      }
    return out;
  }
  all() {
    const out = [];
    for (let i = 0; i < PLOTS; i++) for (let k = 0; k < ROWS.length; k++) if (this.plot(i, k)) out.push(this.plot(i, k));
    return out;
  }

  apply(data, ox, oy, oz) {
    if (oy > 63 || oy < -16) return;
    const A = this.A,
      mid = A.dist(ox + 8, oz + 8);
    if (mid < 430 || mid > RIM + TOWN + 24) return;
    // Pflaster: Promenade, Gassen zwischen den Zeilen und Straßen hinaus
    const put = (lx, y, lz, id) => {
      if (y >= oy && y < oy + CS) data[lx + lz * CS + (y - oy) * CS * CS] = id;
    };
    for (let lz = 0; lz < CS; lz++)
      for (let lx = 0; lx < CS; lx++) {
        const x = ox + lx,
          z = oz + lz,
          d = A.dist(x, z),
          base = A.rings[0].r;
        if (d < base - 31 || d > RIM + TOWN || this.blocked(x, z)) continue;
        const e = d - A.wall(x, -2, z, d, base);
        if (e < 0 || e > TOWN) continue;
        const a = Math.atan2(z - A.z, x - A.x),
          s = (((a / TAU + 1) % 1) * PLOTS) / 17,
          side = Math.abs(s - Math.round(s)) * 17 * (TAU / PLOTS) * d, // Abstand zur Mitte der Straße
          walk = e < 8.5,
          lane = (e > 25.5 && e < 28.5) || (e > 46 && e < 48.5),
          out = side < 2.4 && e >= 8.5;
        if (!walk && !lane && !out) continue;
        const top = this.gen.surfaceTop(x, z),
          h = hash3(x, 1, z, this.seed);
        if (top < -1) continue;
        put(lx, top, lz, this.road[e < 1.8 ? 2 : lane && !out ? (h < 0.4 ? 1 : 3) : (Math.floor(e) === 7 && !out) || side > 1.6 + 2 * walk * 9 ? 2 : h < 0.22 ? 1 : 0]);
        put(lx, top + 1, lz, 0);
        put(lx, top + 2, lz, 0);
        if (e < 1.2) {
          // Brüstung mit Laternen, an den Straßen bleibt ein Durchlass zum Hinabspringen
          if (side < 2.4) continue;
          put(lx, top + 1, lz, this.road[2]);
          const l = (((a / TAU + 1) % 1) * PLOTS) % 1;
          if (Math.abs(l - 0.5) * (TAU / PLOTS) * d < 0.6) put(lx, top + 2, lz, this.road[2]), put(lx, top + 3, lz, this.lampId);
        }
      }
    for (const { site } of this.around(ox + 8, oz + 8, 36)) if (oy < site.y + 46) site.apply(data, ox, oy, oz);
  }

  /** Lampen der Brüstung in der Nähe */
  lamps(p) {
    const A = this.A,
      out = [];
    if (Math.abs(A.dist(p.x, p.z) - 490) > 70 || p.y < -30) return out;
    const mid = Math.floor(((Math.atan2(p.z - A.z, p.x - A.x) / TAU + 1) % 1) * PLOTS);
    for (let i = mid - 2; i <= mid + 2; i++) {
      const a = ((i + 0.5) / PLOTS) * TAU,
        R = this.edge(a) + 0.6,
        x = A.x + Math.cos(a) * R,
        z = A.z + Math.sin(a) * R;
      if (!this.blocked(x, z)) out.push({ x, y: this.gen.surfaceTop(Math.floor(x), Math.floor(z)) + 3.5, z, range: 15, col: [1, 0.8, 0.45] });
    }
    return out;
  }
}

/** Maße eines Bauwerks: halbe Breite, halbe Tiefe, Höhe der Wände, Dach und Wand als Block */
function shapeOf(s, r) {
  const wall = s.q.wall[r(5) < 0.62 ? 0 : 1],
    roof = s.q.roof[r(6) < 0.7 ? 0 : 1],
    o = { wall, roof };
  if (s.what === 'house') return { ...o, w: 3 + Math.round(r(7) * 1.4), dp: 3 + Math.round(r(8) * 0.8), h: r(9) < 0.35 ? 4 : r(9) < 0.85 ? 8 : 12 };
  if (s.what === 'shop') return { ...o, w: 4, dp: 3, h: 8 };
  if (s.what === 'tower') return { ...o, w: 3, dp: 3, h: 12 + Math.round(r(7) * 9), spire: 1 };
  if (s.what === 'hall') return { ...o, w: 9, dp: 6, h: 12 };
  if (s.what === 'light') return { ...o, w: 3, dp: 3, h: 28, spire: 1 };
  return { ...o, w: 0, dp: 0, h: 0 };
}

/** ein Bauwerk errichten */
function raise(T, b0, r) {
  const s = b0.site,
    { q, wall, roof, w, dp, h } = s,
    // Haustür (Seite +z) zeigt zur Kante
    dx = T.A.x - s.x,
    dz = T.A.z - s.z,
    turn = Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? 0 : 2) : dx > 0 ? 1 : 3,
    b = turned(b0, turn),
    lamp = (x, y, z, range = 15) => {
      const [a, c] = b.at(x, z);
      s.lamps.push({ ...b0.world(a + 0.5, y + 0.5, c + 0.5), range, col: [1, 0.8, 0.45] });
    };
  if (s.what === 'garden') {
    b0.base((x, z) => Math.hypot(x, z) < 7.5, 8, 'rimearth', 5);
    const field = r(11) < 0.5;
    for (let z = -6; z <= 6; z++)
      for (let x = -6; x <= 6; x++) {
        const e = Math.max(Math.abs(x), Math.abs(z));
        b.set(x, -1, z, e === 6 ? 'rimstone' : field && e < 5 ? 'rimearth' : 'rimmoss');
        for (let y = 1; y < 5; y++) b.set(x, y, z, null);
        b.set(x, 0, z, e === 6 ? (z === 6 && Math.abs(x) < 2 ? null : 'fence_planks_dark') : field && e < 5 && x % 2 === 0 ? ['wheat_3', 'carrot_3', 'pumpkin_3'][Math.floor(r(12) * 3)] : b.rnd(x, 0, z) < 0.22 ? ['tallgrass', 'lanternbloom', 'lavender', 'daisy'][Math.floor(b.rnd(z, 1, x) * 4)] : null);
      }
    if (!field) tree(b0, 0, -1, 0, 6 + Math.round(r(13) * 3), 3.4, r(14) < 0.5 ? 'cherry_log' : 'willow_log', r(14) < 0.5 ? 'leaves_magnolia' : 'leaves_willow');
    return;
  }
  if (s.what === 'square') {
    // Platz mit Brunnen, Marktständen und Lichterbäumen
    b0.base((x, z) => Math.hypot(x, z) < 11.5, 12, 'stonebrick', 5);
    for (let z = -11; z <= 11; z++)
      for (let x = -11; x <= 11; x++) {
        const d = Math.hypot(x, z);
        if (d > 11.4) continue;
        b.set(x, -1, z, d > 10 || (d > 4 && d < 5) ? 'limebrick' : (x + z) & 1 ? 'stonebrick' : 'cobble');
        for (let y = 0; y < 7; y++) b.set(x, y, z, d < 3.4 && y === 0 ? (d > 2.4 ? 'limebrick' : 'water') : null);
      }
    for (let y = 0; y < 4; y++) b.set(0, y, 0, 'limebrick');
    b.set(0, 4, 0, 'crystal_teal');
    lamp(0, 4, 0, 20);
    [[-8, 0], [8, 0], [0, -8]].forEach(([x, z], i) => {
      const cloth = i & 1 ? 'cloth_white' : 'cloth_red';
      for (const [k, l] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) for (let y = 0; y < 3; y++) b.set(x + k, y, z + l, 'fence_planks');
      for (let k = -2; k <= 2; k++) for (let l = -1; l <= 1; l++) b.set(x + k, 3, z + l, (k + 2) & 1 ? 'cloth_white' : cloth);
      for (let k = -1; k <= 1; k++) b.set(x + k, 0, z + 1, k ? 'crate' : 'barrel');
      b.set(x, 2, z, 'lantern');
      lamp(x, 2, z, 12);
    });
    for (const [x, z] of [[7, 7], [-7, 7], [7, -7], [-7, -7]]) tree(b0, x, -1, z, 5, 2.6, 'cherry_log', 'leaves_magnolia');
    // Händler hinter zwei der drei Auslagen
    s.keepers = [[-8, 0], [8, 0]].map(([x, z]) => {
      const [a, c] = b.at(x, z),
        [e, f] = b.at(x, z + 1);
      return { ...b0.world(a + 0.5, 0, c + 0.5), yaw: Math.atan2(e - a, f - c) };
    });
    return;
  }
  b0.base((x, z) => Math.abs(x) <= Math.max(w, dp) + 1 && Math.abs(z) <= Math.max(w, dp) + 1, Math.max(w, dp) + 1, 'cobble', 5);
  // Rohbau: Sockel, Wände mit Fachwerk und Fenstern, je vier Blöcke ein Geschoss
  for (let y = -1; y < h; y++)
    for (let z = -dp; z <= dp; z++)
      for (let x = -w; x <= w; x++) {
        const ex = Math.abs(x) === w,
          ez = Math.abs(z) === dp,
          f = ((y % 4) + 4) % 4,
          beam = y > 0 && f === 3;
        if (y === -1) b.set(x, y, z, 'planks');
        else if (!ex && !ez) b.set(x, y, z, beam && y < h - 1 ? (x > w - 2 && z < dp - 1 && z > dp - 6 ? null : 'planks') : null);
        else if (ex && ez) b.set(x, y, z, y === 0 ? 'cobble' : q.post);
        else if (z === dp && !x && y < 2) b.set(x, y, z, `door_${y ? 'top_' : ''}s`);
        else {
          const pane = (f === 1 || (f === 2 && h > 8)) && (ex ? Math.abs(z) % 2 === 1 || dp < 2 : Math.abs(x) === (w > 5 ? 3 : 2) || (y > 3 && !x) || (w > 5 && Math.abs(x) === 6));
          b.set(x, y, z, pane ? 'glass_yellow' : beam ? q.post === 'marble' || q.post === 'stonebrick' ? 'limebrick' : 'planks_dark' : y === 0 ? 'cobble' : wall);
        }
      }
  // Treppe hinauf und Einrichtung
  for (let f = 0; f < h - 4; f += 4) for (let j = 0; j < 4; j++) b.set(w - 1, f + j, dp - 2 - j, 'planks_dark');
  for (let f = 0; f < h; f += 4) {
    b.set(-w + 1, f + 2, -dp + 1, 'crystal_amber');
    lamp(-w + 1, f + 2, -dp + 1, 11);
    b.set(-w + 1, f, 0, f ? 'shelf_e' : 'table');
    b.set(-w + 1, f, 1, f ? 'crate' : 'chair_w');
    if (r(20 + f) < 0.5) b.set(-w + 1, f, -dp + 1, 'barrel');
  }
  // Licht über der Tür
  b.set(1, 2, dp + 1, 'lantern');
  lamp(1, 2, dp + 1, 13);
  if (s.what === 'shop') {
    // Markise, Auslage und Schild
    for (let x = -w; x <= w; x++) for (let j = 1; j <= 2; j++) b.set(x, 3, dp + j, x & 1 ? 'cloth_white' : 'cloth_red');
    for (const x of [-3, -2, 3]) b.set(x, 0, dp + 1, r(30 + x) < 0.5 ? 'crate' : 'barrel');
  } else if (s.what === 'house' && h > 4 && r(15) < 0.6) {
    // Balkon
    for (let x = -2; x <= 2; x++) b.set(x, 3, dp + 1, 'planks'), b.set(x, 4, dp + 1, 'fence_planks_dark');
    b.set(0, 4, dp, 'door_s');
    b.set(0, 5, dp, 'door_top_s');
  }
  if (s.what === 'light') {
    // Leuchtfeuer für die Taucher: Umgang und offene Laterne
    for (let z = -5; z <= 5; z++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, z) < 5.4) b.set(x, h, z, 'limebrick'), Math.hypot(x, z) > 4.3 && b.set(x, h + 1, z, 'fence_metal');
    for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) for (let y = 1; y < 6; y++) b.set(x, h + y, z, 'limebrick');
    for (let y = 1; y < 5; y++) for (const [x, z] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(x, h + y, z, 'crystal_amber');
    for (let j = 0; j < 5; j++) for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) if (Math.max(Math.abs(x), Math.abs(z)) <= 3 - j * 0.7) b.set(x, h + 6 + j, z, 'cloth_red');
    lamp(0, h + 3, 0, 34);
    return;
  }
  if (s.spire) {
    // spitzes Turmdach
    for (let j = 0; j <= 9; j++) {
      const e = (w + 1) * (1 - j / 9);
      for (let z = -w - 1; z <= w + 1; z++) for (let x = -w - 1; x <= w + 1; x++) if (Math.max(Math.abs(x), Math.abs(z)) <= e + 0.2) b.set(x, h + j, z, roof);
    }
    spike(b, 0, h + 10, 0, 3, 0.6, 'oldgold');
    return;
  }
  // Satteldach mit Überstand, Giebel, Schornstein
  const along = r(16) < 0.5 || w > dp + 1,
    [A, B] = along ? [w, dp] : [dp, w],
    put = (i, y, j, k) => (along ? b.set(i, y, j, k) : b.set(j, y, i, k));
  for (let j = 0; j <= B + 1; j++)
    for (let i = -A - 1; i <= A + 1; i++) {
      for (const e of [1, -1]) put(i, h + j, e * (B + 1 - j), roof);
      if (Math.abs(i) === A) for (let c = -(B - j); c <= B - j; c++) put(i, h + j, c, !c && j === 1 ? 'glass_yellow' : wall);
    }
  if (s.what !== 'hall') for (let y = 0; y < B + 3; y++) b.set(w - 1, h + y, -dp + 1, 'cobble');
  if (s.what === 'hall') {
    // Gildenhalle: Säulen vor dem Tor, Banner, Glockentürmchen
    for (const x of [-7, -3, 3, 7]) for (let y = 0; y < 8; y++) b.set(x, y, dp + 3, 'marble');
    for (let x = -9; x <= 9; x++) for (let z = dp + 1; z <= dp + 4; z++) b.set(x, 8, z, 'limebrick'), b.set(x, -1, z, 'limebrick');
    for (const x of [-5, 5]) for (let y = 3; y < 7; y++) b.set(x, y, dp + 1, 'cloth_red');
    for (let x = -1; x <= 1; x++) for (let y = 0; y < 3; y++) b.set(x, y, dp, null);
    for (let y = 0; y < 7; y++) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.set(x, h + dp + 1 + y, z, 'marble');
    spike(b, 0, h + dp + 8, 0, 6, 2.6, 'oldgold');
    b.set(0, h + dp + 5, 0, 'crystal_amber');
    lamp(0, 5, dp + 2, 20);
  }
}
