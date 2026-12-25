/**
 * Burgruine (großer Ort auf Terra): Ringmauer, vier Ecktürme, eingestürztes Haupthaus, darunter der Kerker.
 * Die Schatzkammer dort öffnet erst der Hebel oben im letzten heilen Turm (SitePower.js).
 */
import { noise3 } from './Noise.js';
import { turf } from './SiteBuilder.js';

const { abs, max, min, round } = Math;
const W = 17, // halbe Seitenlänge der Ringmauer
  TOP = 18, // Plattform des Turms
  F = -7; // Boden des Kerkers

const brick = (b, x, y, z) => {
  const v = b.rnd(x, y, z);
  return v < 0.17 ? 'cobble' : v < 0.23 ? 'stone' : 'stonebrick';
};

/** Tor der Schatzkammer: 3 breit, 3 hoch */
const gate = () => [-1, 0, 1].flatMap((x) => [1, 2, 3].map((y) => [x, F + y, -10]));

export function castleInfo(b) {
  const s = b.site;
  s.power = { ...b.world(W + 0.5, TOP + 1, W - 0.5), lever: true };
  s.lamps = [
    ...[[-1.5, 3, -W - 1.6], [2.5, 3, -W - 1.6], [W + 0.5, 3, W + 0.5], [W + 0.5, TOP + 3, W + 0.5]].map(([x, y, z]) => ({ ...b.world(x, y, z), range: 13, col: [1, 0.72, 0.4] })),
    ...[[0.5, -0.5], [0.5, -5.5], [-2.5, -12.5], [3.5, -12.5]].map(([x, z]) => ({ ...b.world(x, F + 3, z), range: 11, col: [1, 0.68, 0.36] })),
  ];
}

/** Wendeltreppe um einen Kern von 3 × 3, je Seite drei Stufen und ein Absatz */
export function spiral(b, X, Z, y0, sides) {
  const go = [[1, 0, 'e'], [0, 1, 'n'], [-1, 0, 'w'], [0, -1, 's']];
  let x = X - 2,
    z = Z - 2,
    y = y0;
  for (let i = 0; i < sides; i++) {
    const [dx, dz, dir] = go[i % 4];
    for (let k = 0; k < 3; k++) {
      x += dx;
      z += dz;
      y++;
      b.set(x, y, z, `stairs_stonebrick_${dir}`);
      if (y > y0 + 1) b.set(x, y - 1, z, 'stonebrick');
    }
    x += dx;
    z += dz;
    b.set(x, y, z, 'stonebrick');
  }
}

/** Eckturm; ragged: abgebrochen in dieser Höhe */
function tower(b, X, Z, h, ragged) {
  for (let x = -3; x <= 3; x++)
    for (let z = -3; z <= 3; z++) {
      const wall = max(abs(x), abs(z)) === 3,
        cut = ragged ? h + round((noise3((X + x) / 3, 1, (Z + z) / 3, b.site.x) - 0.5) * 9) : h;
      b.set(X + x, 0, Z + z, 'cobble');
      for (let y = 1; y <= max(cut, 1); y++) {
        const slit = wall && (x === 0 || z === 0) && y % 6 > 2 && y % 6 < 5;
        b.set(X + x, y, Z + z, wall && !slit ? brick(b, X + x, y, Z + z) : null);
      }
    }
}

export function castle(b, r, g) {
  const s = b.site,
    ground = turf(g, s.x, s.z);
  b.base((x, z) => max(abs(x), abs(z)) <= W + 4, W + 4, (x, y) => (y === 0 ? ground : 'dirt'), 6);
  // Hof freiräumen, Pflaster vom Tor zum Haupthaus
  b.box(-W - 4, 1, -W - 4, W + 4, 12, W + 4, null);
  b.box(-W - 4, 0, -W - 4, W + 4, 0, W + 4, (x, y, z) => (abs(x) <= 2 && z < -5 ? (b.rnd(x, 0, z) < 0.75 ? 'cobble' : 'gravel') : noise3((s.x + x) / 5, 0, (s.z + z) / 5, 0x61) > 0.66 ? 'gravel' : ground));

  // Ringmauer mit Zinnen und Breschen
  for (let t = -W; t <= W; t++)
    for (const [side, x, z, ix, iz] of [[0, t, -W, 0, 1], [1, t, W, 0, -1], [2, -W, t, 1, 0], [3, W, t, -1, 0]]) {
      const n = noise3((s.x + t) / 7, side * 5, s.z / 7, 0x62),
        h = side === 0 && abs(t) < 5 ? 8 : n > 0.62 ? max(1, round(8 - (n - 0.62) * 34)) : 8;
      for (let k = 0; k < 2; k++)
        for (let y = 0; y <= h; y++) {
          const X = x + ix * k,
            Z = z + iz * k;
          if (y === h && h === 8 && (k || t & 1)) continue; // Zinnen
          b.set(X, y, Z, brick(b, X, y, Z));
        }
      if (h < 5) for (let q = 1; q < 4; q++) if (b.rnd(t, side, q, 4) < 0.45) b.set(x + ix * (1 + q), 1, z + iz * (1 + q), 'cobble');
    }
  // Torbau mit halb hochgezogenem Gitter
  b.box(-4, 1, -W - 2, 4, 9, -W + 2, (x, y, z) => (abs(x) <= 1 && y <= 5 && !(abs(x) === 1 && y === 5) ? null : (y === 9 && (x & 1 || abs(z + W) < 2)) ? null : brick(b, x, y, z)));
  for (let x = -1; x <= 1; x++) for (let y = 4; y <= 5; y++) if (y < 5 || !x) b.set(x, y, -W, 'fence_metal');
  for (const x of [-2, 2]) b.set(x, 3, -W - 3, 'lantern');
  for (const x of [-3, 3]) for (let y = 4; y <= 7; y++) b.set(x, y, -W - 3, y === 4 && b.rnd(x, y, 0) < 0.5 ? null : 'cloth_red');

  // Türme: einer steht noch
  tower(b, -W, -W, 10, true);
  tower(b, W, -W, 7, true);
  tower(b, -W, W, 13, true);
  tower(b, W, W, TOP, false);
  b.box(W - 1, 1, W - 1, W + 1, TOP - 1, W + 1, 'cobble');
  spiral(b, W, W, 0, 6);
  for (let y = 1; y <= 3; y++) b.box(W - 5, y, W - 2, W - 3, y, W - 2, null); // Eingang vom Hof
  b.box(W - 4, TOP, W - 4, W + 4, TOP, W + 4, (x, y, z) => {
    const i = x - W,
      k = z - W;
    return (i === 2 && k <= 0 && k >= -2) || (k === -2 && i >= 1 && i <= 2) ? null : abs(i) === 4 || abs(k) === 4 ? 'stonebrick' : 'planks';
  });
  b.box(W - 4, TOP + 1, W - 4, W + 4, TOP + 6, W + 4, null);
  for (let i = -4; i <= 4; i++) for (const k of [-4, 4]) for (const [x, z] of [[i, k], [k, i]]) for (let y = 1; y <= (i & 1 ? 1 : 2); y++) b.set(W + x, TOP + y, W + z, brick(b, x, y, z));
  // Spitzdach auf vier Pfosten
  for (const i of [-3, 3]) for (const k of [-3, 3]) b.box(W + i, TOP + 1, W + k, W + i, TOP + 4, W + k, 'dark_oak_log');
  for (let k = 0; k <= 5; k++) for (let x = -5 + k; x <= 5 - k; x++) for (let z = -5 + k; z <= 5 - k; z++) if (max(abs(x), abs(z)) >= 4 - k) b.set(W + x, TOP + 5 + k, W + z, 'planks_dark');
  for (let y = 0; y < 5; y++) b.set(W, TOP + 11 + y, W, 'fence_planks_dark');
  for (let x = 1; x <= 4; x++) for (let y = 13; y <= 15; y++) if (x < 4 || y !== 14) b.set(W + x, TOP + y, W, 'cloth_red');
  // Hebel, Laterne, Truhe
  b.set(W, TOP + 1, W, 'stonebrick');
  b.set(W, TOP + 2, W, 'fence_metal');
  b.set(W - 2, TOP + 1, W + 2, 'treasure');
  b.set(W, TOP + 4, W, 'lantern');

  // Haupthaus, Dach eingestürzt
  const [X0, X1, Z0, Z1] = [-9, 6, -5, 12];
  for (let x = X0; x <= X1; x++)
    for (let z = Z0; z <= Z1; z++) {
      const wall = x === X0 || x === X1 || z === Z0 || z === Z1,
        h = round(3 + noise3((s.x + x) / 5, 0, (s.z + z) / 5, 0x63) * 9);
      b.set(x, 0, z, (x + z) & 1 ? 'stonebrick' : 'marble');
      if (!wall) {
        if (b.rnd(x, 1, z) < 0.05 && z > 0) b.set(x, 1, z, b.rnd(x, 2, z) < 0.5 ? 'cobble' : 'planks_dark');
        continue;
      }
      for (let y = 1; y <= h; y++) {
        const along = x === X0 || x === X1 ? z : x,
          win = along % 4 === 0 && y >= 3 && y <= 5 && h > 5;
        b.set(x, y, z, win ? null : brick(b, x, y, z));
      }
    }
  b.box(-1, 1, Z0, 1, 4, Z0, null);
  for (const [x, z] of [[-6, -1], [-6, 6], [3, 6]]) for (let y = 1; y <= 4 + b.rnd(x, 0, z) * 4; y++) b.set(x, y, z, 'stonebrick');
  for (let z = 8; z <= 10; z++) b.set(-4, 1, z, 'table');
  for (const [x, z, k] of [[-5, 9, 'chair_e'], [-3, 9, 'chair_w'], [-8, 11, 'barrel'], [-7, 11, 'crate'], [-8, 10, 'crate'], [5, 11, 'shelf_s'], [4, 11, 'shelf_s']]) b.set(x, 1, z, k);
  // im Hof: Heuwagen aus Fässern, Holzstapel
  for (const [x, y, z, k] of [[11, 1, -9, 'crate'], [12, 1, -9, 'crate'], [11, 2, -9, 'crate'], [12, 1, -7, 'barrel'], [-12, 1, 2, 'dark_oak_log'], [-12, 1, 3, 'dark_oak_log'], [-13, 1, 2, 'dark_oak_log'], [-12, 2, 2, 'dark_oak_log']]) b.set(x, y, z, k);

  // Treppe aus der Halle hinunter in den Kerker (nach −z), Gang mit Zellen, am Ende die Schatzkammer
  b.box(-7, F - 1, -17, 7, F + 5, 3, (x, y, z) => (y <= F ? (b.rnd(x, y, z) < 0.3 ? 'gravel' : 'cobble') : brick(b, x, y, z)));
  b.box(-1, F + 1, -9, 1, F + 4, 1, null);
  for (let i = 1; i <= 7; i++) {
    const z = 8 - i;
    for (let x = -2; x <= 2; x++)
      for (let y = F - 1; y <= 0; y++) b.set(x, y, z, abs(x) === 2 ? brick(b, x, y, z) : y > -i ? null : y === -i ? (y === F ? 'cobble' : 'stairs_stonebrick_n') : 'cobble');
  }
  b.box(-1, F + 1, 1, 1, F + 4, 1, null);
  for (let z = 1; z <= 7; z++) for (const x of [-2, 2]) b.set(x, 1, z, 'fence_metal');
  for (let x = -1; x <= 1; x++) b.set(x, 1, 1, 'fence_metal');
  for (let x = -1; x <= 1; x++) b.set(x, 0, 1, 'stonebrick');
  for (const m of [-1, 1])
    for (const z of [-3, -8]) {
      b.box(min(m * 3, m * 6), F + 1, z, max(m * 3, m * 6), F + 3, z + 2, null);
      for (let k = 0; k <= 2; k++) for (let y = 1; y <= 3; y++) b.set(m * 2, F + y, z + k, k === 1 && y < 3 && (m > 0 || z < -5) ? null : 'fence_metal');
      b.set(m * 6, F + 1, z, 'slab_planks');
      if (b.rnd(m, z, 2) < 0.6) b.set(m * 6, F + 1, z + 2, 'barrel');
    }
  b.box(-4, F + 1, -16, 4, F + 4, -11, null);
  b.box(-1, F + 1, -16, 1, F + 1, -15, 'marble');
  b.set(0, F + 2, -16, 'treasure');
  s.hoard = b.world(0, F + 2, -16);
  for (const [x, z, k] of [[-4, -16, 'crate'], [-4, -15, 'crate'], [4, -16, 'barrel'], [4, -15, 'crate'], [-4, -11, 'barrel']]) b.set(x, F + 1, z, k);
  for (const x of [-3, 3]) b.set(x, F + 1, -13, 'lantern');
  for (const z of [-1, -6]) b.set(0, F + 4, z, 'lantern');
  s.power.on = gate().map(([x, y, z]) => {
    b.set(x, y, z, x && y === F + 2 ? 'steel' : 'steel_dark');
    const w = b.world(x, y, z);
    return [w.x, w.y, w.z, null, b.get(x, y, z)];
  });
}
