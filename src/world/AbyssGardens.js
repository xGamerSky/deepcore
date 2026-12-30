/**
 * Gärten des Abgrunds: was auf den Terrassen, Inseln und Zwischenböden der einzelnen Ringe steht, dazu das Taucherlager am
 * Rand. Jeder Ring hat eigene Formen: Bäume, kopfüber wachsender Wald, Felsnadeln, Riesenkelche, Eisschollen, Ruinen, Kristalle.
 */
import { hash3 } from './Noise.js';
import { Builder } from './SiteBuilder.js';
import { RELICS, RELIC_TIERS } from './BuildParts.js';
import { WOB, REACH, shelfEdge, shelfDeep } from './Abyss.js';

const TAU = Math.PI * 2;
export const pick = (list, roll) => {
  let r = roll * list.reduce((n, [, w]) => n + w, 0);
  for (const [k, w] of list) if ((r -= w) < 0) return k;
  return list[0][0];
};

/**
 * Lager der Taucher am Rand, auf der Seite der Basis: Hütten, ein Steg über dem Abgrund und ein Kran mit Korb.
 * Koordinaten: z = 0 ist die Kante, negativ geht es hinaus über den Schacht.
 */
export function camp(A, r0) {
  const b = new Builder({ kind: 'camp', name: 'Taucherlager', size: 'camp', r: 26, key: 'camp' });
  let z0 = A.z + r0 - WOB - 1;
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
    b.site.spots = { scope: { ...b.world(-6.5, 1.2, -0.5), yaw: Math.PI } };
    b.set(-7, -1, -1, 'stonebrick');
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
export function crown(b, x, y, z, r, leaf, flat = 0.8) {
  const n = Math.ceil(r);
  for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j / flat, k) + b.rnd(x + i, y + j, z + k) * 0.9 < r + 0.2) b.fill(x + i, y + j, z + k, leaf);
}
/** Baum; dir −1 = hängt kopfüber */
export function tree(b, x, y, z, h, r, log, leaf, dir = 1) {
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

/** kleine Hütte mit Satteldach; ruin = 0 heil … 1 nur noch Mauerreste */
export function house(b, cx, y0, cz, w, d, h, { wall, corner, roof, floor = 'planks', light = 'crystal_amber', ruin = 0, door = 1, glass = 'glass_yellow' }) {
  for (let x = -w; x <= w; x++)
    for (let z = -d; z <= d; z++) {
      const edge = Math.abs(x) === w || Math.abs(z) === d,
        post = Math.abs(x) === w && Math.abs(z) === d;
      b.set(cx + x, y0 - 1, cz + z, floor);
      const top = ruin ? Math.round(h * (1 - ruin * b.rnd(cx + (x >> 1), y0, cz + (z >> 1), 5))) : h;
      for (let y = 0; y < h; y++) {
        if (!edge) {
          b.set(cx + x, y0 + y, cz + z, null);
          continue;
        }
        if (y >= top) continue;
        if (z === d * door && x === 0 && y < 2) b.set(cx + x, y0 + y, cz + z, null);
        else b.set(cx + x, y0 + y, cz + z, post ? corner : y % 4 === 1 && ((Math.abs(x) === w && z % 3 === 0) || (Math.abs(z) === d && Math.abs(x) === Math.max(2, w - 1))) ? (ruin ? null : glass) : wall);
      }
    }
  if (ruin > 0.3) return;
  for (let j = 0; j <= d + 1; j++)
    for (let x = -w - 1; x <= w + 1; x++) {
      for (const s of [1, -1]) b.set(cx + x, y0 + h + j, cz + s * (d + 1 - j), roof);
      if (Math.abs(x) === w) for (let z = -(d - j); z <= d - j; z++) b.set(cx + x, y0 + h + j, cz + z, wall);
    }
  if (light) b.set(cx, y0 + h - 1, cz, light);
}
/** Säule mit Kapitell */
export function column(b, x, y0, z, n, whole) {
  for (let j = 0; j < n; j++) b.set(x, y0 + j, z, 'oldbrick');
  if (whole) for (const [k, l] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(x + k, y0 + n, z + l, 'oldbrick_dark');
}
/** Spitze aus Kristall, Eis oder Fels: läuft nach oben (dir 1) oder unten zu */
export function spike(b, x, y0, z, n, w0, key, dir = 1, lean = 0, turn = 0) {
  for (let j = 0; j < n; j++) {
    const w = w0 * (1 - j / n),
      cx = x + Math.cos(turn) * lean * j,
      cz = z + Math.sin(turn) * lean * j,
      R = Math.ceil(w);
    for (let k = -R; k <= R; k++) for (let i = -R; i <= R; i++) if (Math.abs(i) + Math.abs(k) <= w + 0.3) b.set(Math.round(cx) + i, y0 + j * dir, Math.round(cz) + k, typeof key === 'function' ? key(j / n) : key);
  }
}

export function plant(A, b, ring, size) {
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
  const { flip, at, a: out } = b.site,
    cup = ring.key === 'cup' && at === 'wall';
  const pond = cup ? 0.84 : ring.key === 'rim' && r(1) < 0.35 ? 0.45 : 0,
    tops = [];
  for (let z = -size - 2; z <= size + 2; z++)
    for (let x = -size - 2; x <= size + 2; x++) {
      const v = q(x, z);
      if (v >= 1) continue;
      // Nische: über der Terrasse weicht die Wand zurück
      const roof = cup ? 0 : Math.floor(size * 0.62 * Math.sqrt(1 - v * v));
      for (let y = 1; y <= roof; y++) if (!free(x, y, z)) b.set(x, y, z, null);
      const h = shelfDeep(A, b.site, x, z, v),
        wet = v < pond;
      if (cup) {
        // Riesenkelch: Rand aus Blütenblatt, darin warmes Wasser, darunter die runde Schale
        const water = Math.max(1, Math.min(5, Math.floor(h * 0.4)));
        for (let y = 0; y > -h; y--) b.set(x, y, z, wet ? (y > -water ? 'water' : y > -h + 2 ? 'stem' : 'cap_pink') : y > -2 ? 'cap_pink' : 'stem');
        if (wet) b.set(x, 0, z, null), b.set(x, -1, z, 'water');
      } else if (ring.key === 'cup' && at === 'isle') for (let y = 0; y > -h; y--) b.set(x, y, z, y ? 'cap_pink' : v > 0.88 ? 'cap_pink' : 'cupmoss'); // treibendes Blütenblatt
      else {
        const [top, sub] = flip ? ['rootrock', rock] : ring.key === 'still' ? [b.rnd(x >> 1, 0, z >> 1) < 0.3 ? 'ice' : 'snow', 'ice'] : ring.key === 'bell' && at !== 'isle' ? [(x + z) & 3 ? 'oldbrick' : b.rnd(x, 0, z) < 0.5 ? 'bellmoss' : 'oldbrick_dark', 'oldbrick'] : [ring.moss, ring.moss === 'rimmoss' ? 'rimearth' : ring.moss];
        for (let y = 0; y > -h - (wet ? 3 : 0); y--) b.set(x, y, z, y === 0 && !wet ? top : wet && y > -3 ? 'water' : flip && y < -h + 3 ? 'rimmoss' : y > -3 || ring.key === 'still' ? sub : rock);
      }
      if (!wet) tops.push([x, z, v, h]);
    }
  if (cup) {
    // Stiel im Bogen zurück in die Wand, dazu ein Steg vom Kelchrand zum Fels
    const u = Math.cos(out),
      w = Math.sin(out),
      deep = 3 + size * 0.55,
      n = Math.round(size * 1.6 + 16);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = u * n * t * t * 0.95,
        y = -deep - Math.sin(t * 1.57) * size * 0.75,
        z = w * n * t * t * 0.95,
        q = 1.8 + size * 0.06 + t * 1.6,
        R = Math.ceil(q);
      for (let k = -R; k <= R; k++) for (let l = -R; l <= R; l++) for (let j = -R; j <= R; j++) if (Math.hypot(k, j, l) < q) b.set(Math.round(x + k), Math.round(y + j), Math.round(z + l), 'stem');
    }
    for (let i = Math.floor(size * 0.9); i < size * 1.25 + 16; i++) for (let k = -1; k <= 1; k++) b.set(Math.round(u * i - w * k), 0, Math.round(w * i + u * k), 'cherry_log');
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
  const roots = (count, len, key, n0) => each(count, 2, 0.1, 0.95, (x, z, h, i, v) => { for (let j = 0; j < len[0] + v * len[1]; j++) b.fill(x, -h - j, z, typeof key === 'function' ? key(i, j, v) : key); }, n0);
  if (ring.key === 'rim') {
    if (size > 17 && r(6) < 0.4) {
      const t = spot(8, 0, 0.35, 70);
      if (t) house(b, t[0], 1, t[1], 3, 3, 4, { wall: r(7) < 0.5 ? 'limebrick' : 'planks', corner: 'dark_oak_log', roof: r(8) < 0.5 ? 'planks_dark' : 'granitebrick' });
    }
    each(1 + big, 5, 0, 0.75, (x, z, h, i, v) => tree(b, x, 0, z, 4 + Math.round(v * 4), 2.6 + v * 1.4, i & 1 ? 'willow_log' : 'cherry_log', i & 1 ? 'leaves_willow' : 'leaves_magnolia'));
    roots(3 + big * 2, [3, 8], 'dangleroot', 40);
  } else if (ring.key === 'hang' && !flip) {
    // oben noch aufrecht: hohe, dichte Bäume mit breiten Kronen
    each(2 + big * 2, 5, 0, 0.8, (x, z, h, i, v) => tree(b, x, 0, z, 9 + Math.round(v * 11), 3.6 + v * 2.4, 'redwood_log', i % 3 ? 'leaves_willow' : 'leaves_redwood'));
    roots(5 + big * 2, [6, 16], (i) => (i % 3 ? 'dangleroot' : 'glowvine'), 80);
  } else if (ring.key === 'hang') {
    // Der Wald steht kopf: oben kahle Wurzeln, unten hängen Stämme und Kronen ins Leere
    each(3 + big * 2, 4, 0, 0.8, (x, z, h, i, v) => tree(b, x, -h + 1, z, 12 + Math.round(v * 20), 3.8 + v * 3, 'redwood_log', i % 3 ? 'leaves_willow' : 'leaves_jacaranda', -1));
    each(3 + big, 4, 0.1, 0.85, (x, z, h, i, v) => { let [X, Z] = [x, z]; for (let j = 1; j < 4 + v * 7; j++) { b.set(X, j, Z, 'redwood_log'); if (j % 2 === 0) (X += Math.round(b.rnd(x, j, z) * 2 - 1)), (Z += Math.round(b.rnd(z, j, x) * 2 - 1)), b.set(X, j, Z, 'redwood_log'); } }, 40);
    each(4 + big * 2, 2, 0.1, 0.95, (x, z, h, i, v) => { for (let j = 0; j < 4 + v * 10; j++) b.fill(x, -h - j, z, 'glowvine'); }, 80);
  } else if (ring.key === 'mist') {
    // kahle Stufen: nur Steinnadeln und Geröll
    each(1 + big, 3, 0, 0.6, (x, z, h, i, v) => spike(b, x, 1, z, 4 + Math.round(v * 13), 1.6 + v, 'mistrock'));
    each(2 + big, 3, 0, 0.8, (x, z, h, i, v) => spike(b, x, -h, z, 6 + Math.round(v * 16), 2.2, 'mistrock', -1), 40);
    each(2, 2, 0.3, 0.9, (x, z) => b.set(x, 1, z, 'cobble'), 60);
  } else if (cup) {
    // Ranken unter dem Kelch, Seerosen und Blüten auf dem Rand
    roots(6 + big, [4, 12], 'glowvine', 40);
    for (let i = 0; i < 2 + big; i++) {
      const q0 = Math.sqrt(r(610 + i)) * size * 0.6,
        w = r(640 + i) * TAU,
        [x, z] = [Math.round(Math.cos(w) * q0), Math.round(Math.sin(w) * q0)];
      for (const [k, l] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0]]) b.set(x + k, 0, z + l, 'cap_teal');
      if (r(670 + i) < 0.5) b.set(x, 1, z, 'skychalice');
    }
  } else if (ring.key === 'cup') {
    each(1 + big, 7, 0.1, 0.8, (x, z, h, i, v) => chalice(b, x, 0, z, 5 + Math.round(v * 9), 3 + Math.round(r(700 + i) * 2)));
    roots(3 + big, [4, 9], 'glowvine', 40);
  } else if (ring.key === 'still') {
    // Eisschollen: Kristalle aus Eis, Schneewehen, lange Zapfen
    each(1 + (big >> 1), 5, 0.1, 0.75, (x, z, h, i, v) => { for (let n = 0; n < 4; n++) spike(b, x, 1, z, 4 + Math.round(b.rnd(x, n, z) * (6 + v * 9)), 1.4 + v, n & 1 ? 'crystal_teal' : 'blueice', 1, n ? 0.45 : 0, n * 2.1 + v * 6); });
    each(2 + big, 4, 0, 0.8, (x, z, h, i, v) => { for (let k = -2; k <= 2; k++) for (let l = -2; l <= 2; l++) if (Math.hypot(k, l) < 1.4 + v && q(x + k, z + l) < 0.95) b.set(x + k, 1, z + l, 'snow'); }, 20);
    each(4 + big * 2, 2, 0, 0.9, (x, z, h, i, v) => spike(b, x, -h, z, 5 + Math.round(v * 17), 1.2 + v, i % 3 ? 'ice' : 'blueice', -1), 40);
  } else if (ring.key === 'bell') {
    // Ruinen eines vergessenen Volkes: Häuser, Säulen, Bogengänge; darunter hängen Glocken
    const floor = b.site.at === 'floor';
    each(floor ? 2 + big : 1 + (big >> 1), 9, 0, 0.62, (x, z, h, i, v) => {
      if (floor && v < 0.3) {
        // Turm
        const n = 12 + Math.round(v * 50);
        for (let y = 1; y <= n; y++) for (let k = -3; k <= 3; k++) for (let l = -3; l <= 3; l++) { const e = Math.max(Math.abs(k), Math.abs(l)); if (e === 3 && Math.abs(k) + Math.abs(l) < 6) b.set(x + k, y, z + l, y % 6 === 0 ? 'oldbrick_dark' : y % 6 > 2 && (k === 0 || l === 0) && y > 6 ? (b.rnd(x + k, y, z + l) < 0.35 ? 'crystal_amber' : null) : y === 1 + 0 && k === 0 && l === 3 ? null : 'oldbrick'); else if (y === n && e < 3) b.set(x + k, y, z + l, 'oldbrick_dark'); }
        spike(b, x, n + 1, z, 7, 3, 'oldgold');
        return;
      }
      house(b, x, 1, z, 3 + Math.round(v * 2), 3, 4 + Math.round(r(720 + i)) * 4, { wall: 'oldbrick', corner: 'oldbrick_dark', roof: 'oldbrick_dark', floor: 'oldbrick_dark', ruin: r(740 + i) < 0.45 ? 0.75 : 0.15, glass: 'crystal_amber' });
    });
    each(2 + big, 4, 0.3, 0.85, (x, z, h, i, v) => column(b, x, 1, z, 3 + Math.round(v * 6), v > 0.4), 20);
    if (!floor) each(1 + (big >> 1), 9, 0, 0.55, (x, z, h, i, v) => bell(b, x, -h + 1, z, 4 + Math.round(v * 12), size > 15), 50);
  } else {
    // Sternengrund und Kern: große schräge Kristalle nach oben und unten
    const gem = ['crystal_violet', 'crystal_blue', 'crystal_white', 'crystal_pink'];
    each(1 + big, 5, 0, 0.75, (x, z, h, i, v) => { for (let n = 0; n < 3; n++) spike(b, x, 1, z, 4 + Math.round(v * (n ? 7 : 16)), 1.2 + v * 1.4, gem[(i + n) % 4], 1, n ? 0.5 : 0.12, n * 2.4 + v * 6); });
    each(3 + big * 2, 3, 0, 0.9, (x, z, h, i, v) => spike(b, x, -h, z, 5 + Math.round(v * 14), 1.4, gem[(i + 1) % 4], -1), 40);
  }
  for (const [x, z] of tops) if (b.get(x, 1, z) === undefined && !flip && b.rnd(x, 2, z) < ring.grow) b.set(x, 1, z, pick(ring.plants, b.rnd(x, 3, z)));
  if (r(2) < 0.3 && size > 11) {
    const t = spot(3, 0, 0.95, 90);
    if (t) b.set(t[0], 1, t[1], r(3) < 0.45 ? 'treasure' : 'mineral');
  }
  const relic = relicFor(ring, r(4), r(5));
  if (relic) {
    const t = spot(3, 0, 0.9, 91);
    if (t) {
      b.set(t[0], 1, t[1], relic);
      b.site.relic = b.world(t[0], 1, t[1]);
    }
  }
  const glow = { rim: [1, 0.85, 0.55], hang: [0.8, 1, 0.6], mist: [0.85, 0.92, 1], cup: [1, 0.72, 0.86], still: [0.7, 0.9, 1], bell: [1, 0.78, 0.35], star: [0.66, 0.66, 1], core: [0.5, 1, 0.9] }[ring.key];
  lamps.push({ ...b.world(0.5, 4, 0.5), range: 16 + size * 0.7, col: glow });
  if (size > 13) lamps.push({ ...b.world(0.5, -size * 0.5 - 6, 0.5), range: 20, col: glow });
}

/** Fund einer Terrasse: roll entscheidet, ob dort überhaupt ein Relikt liegt, which über seine Stufe */
export function relicFor(ring, roll, which) {
  // je tiefer, desto eher etwas Besonderes; Einzigartiges liegt frühestens in den Kelchgärten
  if (roll > 0.09) return null;
  const deep = Math.min(ring.i, 6) * 0.012,
    pick = (t, share) => RELIC_TIERS[t].keys[Math.floor(share * RELIC_TIERS[t].keys.length) % RELIC_TIERS[t].keys.length],
    rest = (which * 97) % 1;
  if (which < 0.012 + deep * 0.4 && ring.i > 2) return pick(3, rest);
  if (which < 0.07 + deep * 1.4 && ring.i) return pick(2, rest);
  return which < 0.5 + deep ? RELICS[ring.i] || RELICS.at(-1) : pick(0, rest);
}
