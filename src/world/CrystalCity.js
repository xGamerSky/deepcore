/**
 * Schwebende Kristallstadt (großer Ort auf Nexaris): vier Inseln in der Luft. Eine Lichtsäule trägt einen zur ersten
 * hinauf; zwischen den Inseln entstehen Brücken aus Licht, sobald jemand an ihren Rand tritt (SitePower.js).
 */
import { noise3 } from './Noise.js';

const { abs, hypot, max, min, round, floor, ceil } = Math;

/** Inseln: Mitte, Radius, Höhe der Oberfläche über dem Boden */
const ISLES = [
  { x: 0, z: -22, r: 6.5, y: 24 },
  { x: 0, z: 0, r: 10.5, y: 26 },
  { x: -21, z: 7, r: 5.5, y: 24 },
  { x: 20, z: 9, r: 5.8, y: 29 },
];
const BRIDGES = [[0, 1], [1, 2], [1, 3]];

/** Brücke zwischen zwei Inseln: Endpunkte und Blöcke, drei breit */
function bridge(b, [i, j]) {
  const p = ISLES[i],
    q = ISLES[j],
    D = hypot(q.x - p.x, q.z - p.z),
    ux = (q.x - p.x) / D,
    uz = (q.z - p.z) / D,
    from = p.r - 2,
    to = D - q.r + 2,
    cells = [];
  for (let x = floor(min(p.x, q.x)) - 2; x <= max(p.x, q.x) + 2; x++)
    for (let z = floor(min(p.z, q.z)) - 2; z <= max(p.z, q.z) + 2; z++) {
      const s = (x - p.x) * ux + (z - p.z) * uz,
        across = abs((x - p.x) * uz - (z - p.z) * ux);
      if (s < from || s > to || across > 1.5) continue;
      // an beiden Enden ein Stück eben, dazwischen gleichmäßig steigend
      const t = max(0, min(1, (s - from - 1.5) / (to - from - 3))),
        w = b.world(x, round(p.y + (q.y - p.y) * t), z);
      cells.push([w.x, w.y, w.z]);
    }
  const end = (s, y) => b.world(p.x + ux * s + 0.5, y + 1, p.z + uz * s + 0.5);
  return { a: end(p.r - 1, p.y), b: end(D - q.r + 1, q.y), cells };
}

/** Was das Spiel wissen muss, bevor die Blöcke berechnet sind */
export function cityInfo(b) {
  const s = b.site,
    [first] = ISLES;
  s.lifts = [{ ...b.world(first.x + 0.5, 1, first.z + 0.5), top: s.y + first.y + 1, r: 1.45, ray: 120 }];
  s.bridges = BRIDGES.map((e) => bridge(b, e));
  // leuchtende Kristallspitzen bei Nacht: Mitte, Farbe, Größe
  const teal = [0.35, 1, 0.92],
    pink = [1, 0.4, 0.9];
  s.halos = [[0.5, 51, 0.5, teal, 26], [22.2, 47, 11.2, teal, 24], [-7.7, 36, -1.7, teal, 14], [5.8, 37, 7.9, teal, 14], [8.9, 34, -3, pink, 12], [-3.8, 32, -19.3, teal, 12], [-22.5, 32, 8.5, pink, 14], [0.5, 27, -5.5, teal, 12]].map(([x, y, z, col, size]) => ({ ...b.world(x, y, z), col, size }));
  s.lamps = [
    { ...b.world(0.5, 31, 0.5), range: 18, col: [0.8, 0.6, 1] },
    { ...b.world(0.5, 28, -21.5), range: 14, col: [0.5, 0.95, 1] },
    { ...b.world(-20.5, 28, 7.5), range: 14, col: [1, 0.6, 0.95] },
    { ...b.world(20.5, 33, 9.5), range: 14, col: [0.5, 0.95, 1] },
    { ...b.world(0.5, 3, -21.5), range: 14, col: [0.5, 0.95, 1] },
  ];
}

/** Insel: oben eben, unten ein zerklüfteter Kegel mit hängenden Kristallen */
function isle(b, { x: X, z: Z, r, y: Y }, hole) {
  const R = ceil(r + 1);
  for (let i = -R; i <= R; i++)
    for (let k = -R; k <= R; k++) {
      const x = X + i,
        z = Z + k,
        d = hypot(i, k) + (noise3((b.site.x + x) / 3, 0, (b.site.z + z) / 3, 0x7e) - 0.5) * 1.8;
      if (d > r || (hole && abs(i) <= 1 && abs(k) <= 1)) continue;
      const deep = 1 + round((1 - (d / r) ** 1.6) * r * 0.95 + b.rnd(x, 0, z) * 1.6);
      for (let n = 0; n <= deep; n++) {
        const v = noise3((b.site.x + x) / 4, (Y - n) / 4, (b.site.z + z) / 4, 0x7f);
        b.set(x, Y - n, z, n === 0 ? (v > 0.5 ? 'mycel' : 'xenosoil') : n < 3 ? 'xenosoil' : v > 0.62 ? 'lumenrock' : 'voidstone');
      }
      if (b.rnd(x, 1, z) < 0.09 && d < r - 1) for (let n = 1; n <= 2 + b.rnd(x, 2, z) * 4; n++) b.set(x, Y - deep - n, z, 'crystal_teal');
      if (hole && max(abs(i), abs(k)) === 2) b.set(x, Y, z, 'resonite');
    }
}

/** Geschliffener Kristall, unten schmaler, oben spitz, leicht geneigt */
export function shard(b, X, Y, Z, h, rad, tx, tz, key) {
  for (let y = -1; y <= h; y++) {
    const t = max(0, y) / h,
      w = t < 0.62 ? rad * (0.7 + 0.3 * (t / 0.62)) : rad * (1 - (t - 0.62) / 0.38),
      cx = X + tx * y,
      cz = Z + tz * y,
      R = ceil(rad);
    for (let x = floor(cx) - R; x <= cx + R; x++) for (let z = floor(cz) - R; z <= cz + R; z++) if (abs(x - cx) + abs(z - cz) <= w + 0.35) b.set(x, Y + y, z, key);
  }
}

/** Riesenpilz mit gewölbtem Hut */
export function toadstool(b, X, Y, Z, h, r, cap, dots) {
  for (let y = 0; y < h; y++) b.set(X, Y + y, Z, 'stem');
  for (let x = -r; x <= r; x++)
    for (let z = -r; z <= r; z++) {
      const d = hypot(x, z);
      if (d > r + 0.3) continue;
      const y = Y + h + round((1 - (d / (r + 0.3)) ** 2) * r * 0.45) - 1;
      b.set(X + x, y, Z + z, dots && b.rnd(X + x, 0, Z + z, 8) < 0.16 ? dots : cap);
      if (d > r - 0.8) b.set(X + x, y - 1, Z + z, cap);
    }
}

const oct = (x, z) => max(abs(x), abs(z), (abs(x) + abs(z)) * 0.72);

/** Palast aus Glas und Kristall in der Mitte der Hauptinsel */
function palace(b, Y) {
  const R = 5;
  for (let x = -7; x <= 7; x++)
    for (let z = -7; z <= 7; z++) {
      const o = oct(x, z);
      if (o <= R + 1) b.set(x, Y, z, o > R ? 'resonite' : o > 3.5 && o <= 4.2 ? 'lumenrock' : 'marble');
      const rib = abs(abs(x) - abs(z)) >= 2 && abs(abs(x) - abs(z)) <= 3 && o > R - 1;
      for (let y = 1; y <= 24; y++) {
        const w = y <= 11 ? R : (R + 0.8) * (1 - (y - 11) / 13.5);
        if (o > w || (o <= w - 1 && w > 1)) {
          if (o < w) b.set(x, Y + y, z, null);
          continue;
        }
        b.set(x, Y + y, z, y > 21 ? 'crystal_teal' : y === 6 || y === 11 ? 'resonite' : rib && y < 11 ? 'crystal_teal' : (y >> 1) % 3 === 0 ? 'glass_cyan' : 'glass_purple');
      }
    }
  b.box(-1, Y + 1, -6, 1, Y + 3, -4, null);
  for (const x of [-2, 2]) b.box(x, Y + 1, -5, x, Y + 4, -5, 'resonite');
  b.box(-1, Y + 4, -5, 1, Y + 4, -5, 'crystal_teal');
  // Podest mit dem Schatz
  b.box(-1, Y + 1, -1, 1, Y + 1, 1, 'marble');
  b.set(0, Y + 2, 0, 'treasure');
  b.site.hoard = b.world(0, Y + 2, 0);
  for (const [x, z] of [[-3, 1], [3, 1], [-2, 3], [2, 3]]) b.set(x, Y + 1, z, z === 1 ? 'crystal_blue' : 'crate');
}

export function city(b, r) {
  // Boden: Plattform der Lichtsäule, abgestürzte Kristalle
  const [A, B, G, T] = ISLES;
  b.base((x, z) => hypot(x - A.x, z - A.z) < 5, 28, (x, y) => (y >= -1 ? 'xenosoil' : 'voidstone'), 5);
  for (let x = -5; x <= 5; x++)
    for (let z = -5; z <= 5; z++) {
      const d = hypot(x, z);
      if (d >= 5) continue;
      b.box(A.x + x, 1, A.z + z, A.x + x, 6, A.z + z, null);
      b.set(A.x + x, 0, A.z + z, d < 1.6 ? 'lumenrock' : d > 3.9 ? 'resonite' : 'marble');
    }
  for (const [i, k] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) {
    for (let y = 1; y <= 3; y++) b.set(A.x + i, y, A.z + k, 'resonite');
    b.set(A.x + i, 4, A.z + k, 'crystal_teal');
  }
  for (let n = 0; n < 5; n++) {
    const a = r(20 + n) * 6.28,
      d = 7 + r(30 + n) * 9,
      x = round(Math.cos(a) * d),
      z = round(4 + Math.sin(a) * d);
    shard(b, x, b.ground(x, z), z, 3 + round(r(40 + n) * 4), 1.3, (r(50 + n) - 0.5) * 0.9, (r(60 + n) - 0.5) * 0.9, n % 2 ? 'crystal_teal' : 'crystal_pink');
  }

  isle(b, A, true);
  isle(b, B);
  isle(b, G);
  isle(b, T);
  for (const [x, z, h, k] of [[-4, 2, 6, 'crystal_teal'], [4, 1, 4, 'crystal_blue'], [-3, -4, 3, 'crystal_blue']]) shard(b, A.x + x, A.y + 1, A.z + z, h, 1.3, x * 0.04, z * 0.03, k);
  palace(b, B.y);
  for (const [x, z, h, w, k] of [[-8, -2, 9, 1.8, 'crystal_teal'], [8, -3, 7, 1.6, 'crystal_pink'], [-6, 6, 6, 1.5, 'crystal_pink'], [5, 7, 10, 1.9, 'crystal_teal'], [0, 9, 5, 1.4, 'crystal_blue'], [-6, -6, 4, 1.3, 'crystal_blue']]) shard(b, x, B.y + 1, z, h, w, x * 0.03, z * 0.03, k);
  // Garten
  toadstool(b, G.x - 2, G.y + 1, G.z + 1, 6, 3, 'cap_pink', 'cap_spot');
  toadstool(b, G.x + 2, G.y + 1, G.z + 3, 4, 2, 'cap_teal', 'cap_spot');
  toadstool(b, G.x + 1, G.y + 1, G.z - 3, 3, 1, 'cap_pink', null);
  b.set(G.x - 3, G.y + 1, G.z - 2, 'treasure');
  // Kristallnadel auf der höchsten Insel
  shard(b, T.x + 1, T.y + 1, T.z + 1, 17, 2.4, 0.03, 0.03, 'crystal_teal');
  shard(b, T.x + 3, T.y + 1, T.z - 2, 7, 1.5, 0.12, -0.1, 'crystal_pink');
  shard(b, T.x - 2, T.y + 1, T.z + 3, 6, 1.4, -0.12, 0.12, 'crystal_blue');
  b.set(T.x - 2, T.y + 1, T.z - 2, 'treasure');
}
