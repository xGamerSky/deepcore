/** Orte auf Nexaris: Kristallstadt (groß), singender Steinkreis, Pilzdorf und Sternwarte (mittel), schwebende Felsen, Springpilze und Leuchtteich (klein) */
import { city, cityInfo, shard, toadstool } from './CrystalCity.js';
import { noise3 } from './Noise.js';

const { abs, hypot, round, floor, sin, cos, PI, max } = Math;
const soil = (x, y) => (y >= -1 ? 'xenosoil' : 'voidstone');

// ------------------------------------------------------------------ klein

/** Felsbrocken, die über dem Boden schweben, darunter hängen Kristalle */
function rocks(b, r) {
  const n = 5 + floor(r(1) * 2);
  b.site.lamps = [];
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1)) * PI * 2 + r(2) * 6,
      d = i ? 7.5 + r(10 + i) * 2.5 : 0,
      X = round(cos(a) * d),
      Z = round(sin(a) * d),
      R = i ? 1.7 + r(20 + i) * 1.1 : 3.4,
      Y = max(0, b.ground(X, Z)) + (i ? 5 + ((i * 3) % 5) * 2 + round(r(30 + i) * 2) : 9);
    for (let x = -4; x <= 4; x++)
      for (let z = -4; z <= 4; z++) {
        let low = 99;
        for (let y = -6; y <= 2; y++) {
          const e = (y < 0 ? hypot(x, z) + -y * 0.62 : hypot(x, y * 2.2, z)) + (noise3((b.site.x + X + x) / 2.5, y / 2.5, (b.site.z + Z + z) / 2.5, 0x33) - 0.5) * 1.6;
          if (e > R) continue;
          low = Math.min(low, y);
          b.set(X + x, Y + y, Z + z, b.rnd(X + x, y, Z + z) < 0.16 ? 'lumenrock' : 'voidstone');
        }
        if (low === 99) continue;
        for (let y = 2; y >= low; y--)
          if (b.get(X + x, Y + y, Z + z)) {
            b.set(X + x, Y + y, Z + z, 'xenosoil');
            break;
          }
        if (b.rnd(X + x, 9, Z + z) < 0.2) for (let k = 1; k <= 1 + b.rnd(X + x, 8, Z + z) * 3; k++) b.set(X + x, Y + low - k, Z + z, 'crystal_teal');
      }
    if (i < 2) b.site.lamps.push({ ...b.world(X + 0.5, Y - R - 1, Z + 0.5), range: 12, col: [0.45, 0.95, 0.9] });
  }
}

/** Springpilze: Wer auf einen Hut tritt, wird hochgefedert (SiteFx.carry) */
function bouncers(b, r) {
  b.site.bounce = [];
  const turn = r(1) * PI * 2;
  for (const [i, h, w] of [[0, 1, 2], [1, 3, 2], [2, 6, 3], [3, 1, 2], [4, 2, 2]]) {
    const a = turn + i * 1.25,
      X = round(cos(a) * 5),
      Z = round(sin(a) * 5),
      g = b.ground(X, Z);
    for (let y = 0; y <= h; y++) b.set(X, g + y, Z, 'stem');
    for (let x = -w; x <= w; x++) for (let z = -w; z <= w; z++) if (hypot(x, z) <= w + 0.3) b.set(X + x, g + h, Z + z, (x * 2 + z * 3 + 50) % 5 === 0 ? 'cap_spot' : 'cap_pink');
    b.site.bounce.push({ ...b.world(X + 0.5, g + h + 1, Z + 0.5), r: w + 0.6 });
  }
}

/** Teich, dessen Grund leuchtet */
function pond(b) {
  const at = (x, z) => hypot(x, z) + (noise3((b.site.x + x) / 4, 0, (b.site.z + z) / 4, 0x44) - 0.5) * 2.4;
  b.base((x, z) => hypot(x, z) < 9, 9, soil, 4);
  for (let x = -9; x <= 9; x++)
    for (let z = -9; z <= 9; z++) {
      if (hypot(x, z) >= 9) continue;
      const d = at(x, z),
        deep = d < 3 ? 3 : d < 4.8 ? 2 : 1;
      b.box(x, 1, z, x, 6, z, null);
      for (let y = -5; y <= 0; y++) b.set(x, y, z, y < -deep - 1 ? 'voidstone' : 'xenosoil');
      if (d < 6) {
        for (let y = 1 - deep; y <= 0; y++) b.set(x, y, z, 'water');
        b.set(x, -deep, z, b.rnd(x, 0, z) < 0.22 ? 'crystal_teal' : 'lumenrock');
      } else if (d < 7.2) b.set(x, 0, z, 'mycel');
    }
  for (const [x, z, h, k] of [[7, 2, 4, 'crystal_teal'], [-6, 5, 5, 'crystal_blue'], [-5, -6, 3, 'crystal_teal']]) shard(b, x, 1, z, h, 1.2, x * 0.03, z * 0.03, k);
  b.site.lamps = [{ ...b.world(0.5, 1.4, 0.5), range: 15, col: [0.3, 0.95, 0.85] }, { ...b.world(3.5, 1.2, -2.5), range: 10, col: [0.4, 0.8, 1] }];
}

// ------------------------------------------------------------------ mittel

/** Töne und Farben der fünf Klangkristalle */
const NOTES = [
  [392, [0.3, 1, 0.85], 'crystal_teal'],
  [440, [1, 0.35, 0.95], 'crystal_pink'],
  [523, [0.5, 0.8, 1], 'crystal_blue'],
  [587, [1, 0.6, 0.25], 'crystal_amber'],
  [698, [0.75, 0.6, 1], 'crystal_violet'],
];

/** Singender Steinkreis: Wer die Melodie nachspielt, öffnet die Kammer darunter */
function circle(b, r) {
  b.base((x, z) => hypot(x, z) < 11, 11, soil, 5);
  for (let x = -11; x <= 11; x++)
    for (let z = -11; z <= 11; z++) {
      const d = hypot(x, z);
      if (d >= 11) continue;
      b.box(x, 1, z, x, 9, z, null);
      b.set(x, 0, z, d < 3.2 ? 'resonite' : abs(d - 6.5) < 0.6 ? 'lumenrock' : d < 8 ? 'voidstone' : 'mycel');
    }
  // Kammer mit Treppe, verdeckt vom Boden des Kreises
  b.box(-3, -7, -6, 3, -2, 1, (x, y, z) => (abs(x) === 3 || z === -6 || z === 1 || y === -7 || y === -2 ? (b.rnd(x, y, z) < 0.12 ? 'lumenrock' : 'resonite') : null));
  b.box(-2, -7, 0, 2, -1, 6, (x, y, z) => (y === -7 && z < 1 ? undefined : z < 1 && abs(x) < 2 ? null : 'voidstone'));
  for (let i = 0; i <= 5; i++) b.box(-1, i - 6, i, 1, -1, i, (x, y) => (y === i - 6 ? 'resonite' : null));
  // Durchgang zur Kammer; die unterste Stufe bleibt stehen, sonst kommt man nicht mehr hinauf
  b.box(-1, -6, -1, 1, -3, 0, (x, y, z) => (y === -6 && z === 0 ? 'resonite' : null));
  for (const [x, z] of [[-2, -5], [2, -5]]) b.set(x, -6, z, 'crystal_teal');
  b.set(0, -6, -5, 'marble');
  b.set(0, -5, -5, 'treasure');
  const on = [];
  for (let x = -1; x <= 1; x++) for (let z = 0; z <= 5; z++) on.push([x, 0, z]);
  // Altar, von hier hört man die Melodie
  b.set(0, 1, -1, 'marble');
  b.set(0, 2, -1, 'crystal_teal');
  const a0 = PI / 2 + PI / 5,
    notes = NOTES.map(([f, col, key], i) => {
      const a = a0 + (i / 5) * PI * 2,
        x = round(cos(a) * 6.5),
        z = round(sin(a) * 6.5);
      b.set(x, 1, z, 'voidstone');
      for (let y = 2; y <= 4; y++) b.set(x, y, z, key);
      return { ...b.world(x + 0.5, 2.6, z + 0.5), f, col };
    });
  // äußerer Ring aus Steinen, einige tragen einen Querstein
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2,
      x = round(cos(a) * 9.3),
      z = round(sin(a) * 9.3),
      h = b.rnd(i, 0, 0) < 0.25 ? 2 : 5;
    for (let y = 1; y <= h; y++) b.set(x, y, z, b.rnd(x, y, z) < 0.14 ? 'lumenrock' : 'voidstone');
    const x2 = round(cos(a + PI / 5) * 9.3),
      z2 = round(sin(a + PI / 5) * 9.3);
    if (i % 3 === 0 && h === 5 && b.rnd(i + 1, 0, 0) >= 0.25) for (let k = 0; k <= 6; k++) b.set(round(x + ((x2 - x) * k) / 6), 6, round(z + ((z2 - z) * k) / 6), 'voidstone');
  }
  // Melodie: fünf Töne, nie derselbe zweimal hintereinander
  const seq = [floor(r(3) * 5)];
  while (seq.length < 5) seq.push((seq[seq.length - 1] + 1 + floor(r(3 + seq.length) * 4)) % 5);
  b.site.song = { notes, seq };
  b.site.lamps = [{ ...b.world(0.5, 3.5, -0.5), range: 14, col: [0.6, 0.8, 1] }, { ...b.world(0.5, -3.4, -2.5), range: 9, col: [0.4, 1, 0.9] }];
  b.site.power = {
    ...b.world(0.5, 1, -0.5),
    chest: b.world(0, -5, -5),
    on: on.map(([x, y, z]) => {
      const w = b.world(x, y, z);
      return [w.x, w.y, w.z, null, b.get(x, y, z)];
    }),
  };
}

/** Haus in einem Pilz: runder Stamm, großer Hut */
function house(b, X, Z, R, h, cap, door) {
  const W = R + 2;
  for (let x = -W; x <= W; x++)
    for (let z = -W; z <= W; z++) {
      const d = hypot(x, z);
      if (d <= R + 0.4) {
        b.set(X + x, 0, Z + z, 'planks');
        for (let y = 1; y <= h; y++) {
          const wall = d > R - 0.6,
            win = wall && (y === 2 || y === h - 1) && (abs(x) <= 0 || abs(z) <= 0);
          b.set(X + x, y, Z + z, wall ? (win ? 'glass_yellow' : 'stem') : null);
        }
      }
      if (d <= W + 0.2) {
        const y = h + 1 + round((1 - (d / (W + 0.2)) ** 2) * (W * 0.95));
        for (let k = h + 1; k <= y; k++) b.set(X + x, k, Z + z, k > y - 2 ? (b.rnd((X + x) >> 1, 0, (Z + z) >> 1, 7) < 0.13 && k === y ? 'cap_spot' : cap) : d < R ? null : cap);
        if (d > W - 0.9) b.set(X + x, h, Z + z, cap);
      }
    }
  for (let y = 1; y <= 2; y++) for (const k of [R, R - 1, R + 1]) b.set(X + door[0] * k, y, Z + door[1] * k, null);
}

/** Dorf aus Riesenpilzen; hier leben die Bewohner von Nexaris */
function village(b, r) {
  const m = r(1) < 0.5 ? 1 : -1;
  b.base((x, z) => hypot(x, z) < 14, 14, soil, 6);
  for (let x = -14; x <= 14; x++)
    for (let z = -14; z <= 14; z++) {
      if (hypot(x, z) >= 14) continue;
      b.box(x, 1, z, x, 16, z, null);
      b.set(x, 0, z, hypot(x, z) < 3.4 || (abs(z + x * 0.2) < 1.3 && abs(x) < 9) || (abs(x) < 1.3 && z > 0) ? 'resonite' : noise3((b.site.x + x) / 5, 0, (b.site.z + z) / 5, 0x55) > 0.45 ? 'mycel' : 'xenosoil');
    }
  house(b, m * -8, 0, 3, 6, 'cap_teal', [m, 0]);
  house(b, m * 8, -2, 3, 4, 'cap_pink', [-m, 0]);
  house(b, 0, 9, 2, 5, 'cap_teal', [0, -1]);
  b.set(m * -10, 1, 0, 'treasure');
  b.set(m * -9, 1, 2, 'barrel');
  b.set(m * -9, 1, -1, 'table');
  b.set(m * 9, 1, -3, 'crate');
  b.set(m * 9, 1, 0, 'barrel');
  b.set(0, 1, 10, 'crate');
  // Platz in der Mitte: Kristall statt Feuer, rundherum Sitze
  shard(b, 0, 1, 0, 4, 1.2, 0, 0, 'crystal_teal');
  for (const [x, z] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) b.set(x, 1, z, 'stem');
  for (const [x, z, h, w] of [[-4, -9, 4, 2], [5, -9, 6, 3], [9, 6, 3, 1], [-9, 7, 5, 2]]) toadstool(b, x, 1, z, h, w, w % 2 ? 'cap_pink' : 'cap_teal', 'cap_spot');
  b.site.lamps = [{ ...b.world(0.5, 4, 0.5), range: 15, col: [0.4, 1, 0.9] }, { ...b.world(m * -8 + 0.5, 3, 0.5), range: 10 }, { ...b.world(m * 8 + 0.5, 3, -1.5), range: 10 }];
  b.site.resident = { ...b.world(m * -3 + 0.5, 1, -2.5), yaw: PI, type: 'xeno' };
}

/** Alte Sternwarte: runder Turm mit offener Kuppel und großem Fernrohr */
function observatory(b, r) {
  const m = r(1) < 0.5 ? 1 : -1,
    R = 6;
  b.base((x, z) => hypot(x, z) < 9, 9, soil, 6);
  for (let x = -9; x <= 9; x++)
    for (let z = -9; z <= 9; z++) {
      const d = hypot(x, z);
      if (d >= 9) continue;
      b.box(x, 1, z, x, 15, z, null);
      b.set(x, 0, z, d <= R ? (abs(d - 3.6) < 0.5 ? 'lumenrock' : 'marble') : d < 7.4 ? 'resonite' : 'xenosoil');
      if (d > R + 0.4) continue;
      const wall = d > R - 0.7;
      if (wall) for (let y = 1; y <= 5; y++) b.set(x, y, z, y === 5 ? 'resonite' : (y === 2 || y === 3) && (abs(x) === 3 || abs(z) === 3) ? 'glass_purple' : b.rnd(x, y, z) < 0.12 ? 'lumenrock' : 'voidstone');
      // Kuppel mit einem Schlitz in Blickrichtung des Fernrohrs, hinten eingestürzt
      for (let y = 6; y <= 12; y++) {
        const e = hypot(d, (y - 5) * 1.02);
        if (e > R + 0.4 || e <= R - 0.7) continue;
        if (abs(x) <= 1 && z < 2) continue;
        if (z > 1 && b.rnd(x >> 1, y >> 1, z >> 1, 4) < 0.35) continue;
        b.set(x, y, z, (abs(x) === 2 && z < 2) || y === 6 ? 'steel_dark' : 'steel');
      }
    }
  for (let y = 1; y <= 3; y++) for (let x = -1; x <= 1; x++) for (const z of [6, 5]) b.set(x, y, z, null);
  // Fernrohr: Sockel und schräges Rohr durch den Schlitz
  b.box(-1, 1, 0, 1, 1, 2, 'resonite');
  b.box(0, 2, 1, 0, 3, 1, 'steel_dark');
  for (let t = -2; t <= 8; t++) {
    const z = round(1 - t * 0.72),
      y = round(4 + t * 0.72),
      w = t > 4 ? 1 : 0;
    for (let i = -w; i <= w; i++) for (let k = -w; k <= w; k++) b.set(i, y + k, z, t === 8 ? 'glass_cyan' : t % 4 === 0 ? 'steel_dark' : 'steel');
  }
  b.set(m * 4, 1, -2, 'table');
  b.set(m * 4, 1, -1, 'shelf_s');
  b.set(m * -4, 1, -2, 'treasure');
  b.set(m * -4, 1, -1, 'crate');
  b.site.scope = b.world(0.5, 1, 3.5);
  b.site.lamps = [{ ...b.world(0.5, 3.5, -2.5), range: 12, col: [0.7, 0.65, 1] }];
}

export const NEXARIS_SITES = {
  large: [{ kind: 'city', name: 'Schwebende Kristallstadt', r: 29, slope: 7, high: 54, info: cityInfo, build: city }],
  medium: [
    { kind: 'circle', name: 'Singender Steinkreis', r: 11, slope: 3, high: 9, build: circle },
    { kind: 'village', name: 'Pilzdorf', r: 14, slope: 3, high: 16, build: village },
    { kind: 'observatory', name: 'Alte Sternwarte', r: 9, slope: 3, high: 14, build: observatory },
  ],
  small: [
    { kind: 'rocks', name: 'Schwebende Felsen', r: 12, slope: 5, high: 20, build: rocks },
    { kind: 'bouncers', name: 'Springpilze', r: 8, slope: 3, high: 10, build: bouncers },
    { kind: 'pond', name: 'Leuchtteich', r: 9, slope: 2, high: 6, low: true, build: pond },
  ],
};
