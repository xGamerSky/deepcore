/**
 * Versunkener Tempel (großer Ort auf Terra): Am Grund eines tiefen Sees steht eine Stufenpyramide, nur ihre Säule ragt
 * aus dem Wasser. Hinein kommt man tauchend: durch den Gang am Fuß, dann im Becken nach oben in die trockene Kammer.
 */
import { noise3 } from './Noise.js';
import { turf } from './SiteBuilder.js';

const { abs, hypot, max, min, round, floor, cos, sin, PI } = Math;
const D = -15, // Grund des Sees
  F = -11, // Boden der Kammer, zugleich Wasserspiegel im Becken
  R = 23;

export function sunkenInfo(b) {
  b.site.lamps = [
    ...[[-3.5, 3.5], [4.5, 3.5], [0.5, -2.5]].map(([x, z]) => ({ ...b.world(x, F + 3, z), range: 13, col: [0.4, 1, 0.9] })),
    { ...b.world(0.5, D + 3, -12.5), range: 13, col: [0.4, 0.95, 1] },
    { ...b.world(0.5, 11, 0.5), range: 16, col: [1, 0.78, 0.4] },
  ];
  b.site.halos = [{ ...b.world(0.5, 11.5, 0.5), col: [1, 0.75, 0.35], size: 9 }];
}

const ashlar = (b, x, y, z) => {
  const v = b.rnd(x, y, z);
  return v < 0.12 ? 'limestone' : v < 0.2 ? 'stonebrick' : 'limebrick';
};

export function sunken(b, r, g) {
  const s = b.site,
    top = turf(g, s.x, s.z);
  const edge = (x, z) => hypot(x, z) + (noise3((s.x + x) / 7, 0, (s.z + z) / 7, 0x71) - 0.5) * 5;
  /** Seegrund: außen flach, dann steil, in der Mitte eben */
  const bed = (x, z) => {
    const d = edge(x, z);
    return d > R ? 1 : max(D, -round(((R - d) / 8) ** 1.25 * 11) - 1);
  };
  b.base((x, z) => hypot(x, z) < R + 5, R + 5, (x, y) => (y === 0 ? top : 'dirt'), 6);
  for (let x = -R - 4; x <= R + 4; x++)
    for (let z = -R - 4; z <= R + 4; z++) {
      if (hypot(x, z) >= R + 5) continue;
      const f = bed(x, z);
      b.box(x, 1, z, x, 12, z, null);
      if (f > 0) {
        b.set(x, 0, z, edge(x, z) < R + 1.6 ? 'sand' : top);
        for (let y = -1; y >= D - 1; y--) b.fill(x, y, z, 'dirt');
        continue;
      }
      for (let y = f + 1; y <= 0; y++) b.set(x, y, z, 'water');
      const v = noise3((s.x + x) / 4, 0, (s.z + z) / 4, 0x72);
      b.set(x, f, z, f > -4 ? 'sand' : v > 0.6 ? 'gravel' : v < 0.35 ? 'clay' : 'sand');
      for (let y = f - 1; y >= D - 2; y--) b.fill(x, y, z, y > f - 3 ? 'clay' : 'stone');
    }

  // Stufenpyramide
  const half = (y) => (y <= D + 2 ? 11 : y <= D + 4 ? 10 : y <= D + 9 ? 8 : y === D + 10 ? 6 : y === D + 11 ? 5 : 3);
  for (let y = D; y <= D + 12; y++) {
    const h = half(y);
    for (let x = -h; x <= h; x++)
      for (let z = -h; z <= h; z++) {
        // Kanten bröckeln
        if (max(abs(x), abs(z)) === h && y > D && b.rnd(x, y, z, 3) < 0.07 && h !== half(y + 1)) continue;
        b.set(x, y, z, max(abs(x), abs(z)) === h && half(y + 1) !== h ? 'sandstone' : ashlar(b, x, y, z));
      }
  }
  // Säule bis über den Wasserspiegel, oben ein leuchtender Stein
  for (let y = D + 13; y <= 10; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if (y < 3 || !(x || z) || (y < 8 && !(x && z))) b.set(x, y, z, y % 5 === 0 ? 'sandstone' : 'limebrick');
  b.box(-1, 4, -1, 1, 4, 1, 'sandstone');
  b.set(0, 11, 0, 'crystal_amber');

  // Portal und Gang (unter Wasser), Becken in der Kammer
  b.box(-1, D + 1, -11, 1, D + 3, -2, 'water');
  b.box(-1, D + 4, -4, 1, F, -2, 'water');
  for (const x of [-3, 3]) {
    for (let y = D + 1; y <= D + 6; y++) b.set(x, y, -13, y === D + 1 || y === D + 6 ? 'sandstone' : 'limebrick');
    b.set(x, D + 7, -13, 'crystal_teal');
  }
  b.box(-3, D + 5, -12, 3, D + 5, -12, 'sandstone');
  for (const x of [-2, 2]) b.box(x, D + 1, -12, x, D + 4, -12, 'limebrick');
  b.box(-1, D + 1, -12, 1, D + 4, -12, 'water');
  // trockene Kammer
  b.box(-6, F + 1, -5, 6, F + 4, 6, null);
  b.box(-6, F, -5, 6, F, 6, (x, y, z) => (abs(x) <= 1 && z >= -4 && z <= -2 ? 'water' : abs(x) <= 2 && z >= -5 && z <= -1 ? 'sandstone' : (x + z) & 1 ? 'marble' : 'limebrick'));
  for (const x of [-4, 4]) for (const z of [-3, 1, 5]) b.box(x, F + 1, z, x, F + 4, z, (i, y) => (y === F + 1 || y === F + 4 ? 'sandstone' : 'marble'));
  for (const x of [-4, 4]) b.set(x, F + 2, 1, 'crystal_teal');
  // Altar mit dem Schatz, Statuen aus Stein
  b.box(-2, F + 1, 5, 2, F + 1, 6, 'sandstone');
  b.set(0, F + 2, 6, 'treasure');
  s.hoard = b.world(0, F + 2, 6);
  for (const x of [-2, 2]) {
    b.set(x, F + 2, 6, 'crystal_amber');
    b.set(x * 3, F + 1, 6, 'barrel');
  }
  // umgestürzte Säulen und eine zweite Truhe am Grund
  for (let i = 0; i < 5; i++) {
    const a = PI / 2 + (i - 2) * 0.62 + r(5) * 0.3,
      X = round(cos(a) * 15.5),
      Z = round(sin(a) * 15.5),
      f = bed(X, Z),
      h = i % 2 ? 6 : 3 + floor(r(10 + i) * 3);
    if (i === 2) {
      for (let k = 0; k < 6; k++) b.set(X - 3 + k, bed(X - 3 + k, Z) + 1, Z, 'marble');
      b.set(X, f + 1, Z - 2, 'treasure');
      b.set(X, f, Z - 2, 'stone');
    } else for (let y = f; y <= min(f + h, -2); y++) b.set(X, y, Z, y === f + h ? 'sandstone' : 'marble');
  }
}
