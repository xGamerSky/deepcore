/**
 * Station unter dem Eis (großer Ort auf Glacius): oben Kuppel, Funkmast und Antenne, unten eine Halle mit vier Räumen.
 * Alles ist dunkel und vereist. Wer den Generator startet (multiplayer/SitePower.js), bringt die Lampen zum Leuchten,
 * taut das Eis in den Gängen und öffnet die Schatzkammer. Welche Blöcke sich dabei ändern, steht in site.power.on.
 */
import { noise3 } from './Noise.js';

const { abs, hypot, round, atan2, PI } = Math;
const F = -12, // Boden der Räume
  C = -5, // Decke
  MAST = 25;
/** Seite, auf der Mast und Tanks stehen (für das Licht, bevor die Station gebaut ist) */
const side = (r) => (r(1) < 0.5 ? 1 : -1);
/** Leuchtbänder [x, y, z, entlang z?] */
const LAMPS = [
  ...[[-5, -5], [5, -5], [-5, 5], [5, 5], [-4, 14], [4, 14], [-4, 19], [4, 19], [14, -3], [18, 3], [14, 3], [18, -3], [-14, 0], [-18, 3], [-18, -3], [-3, -15], [3, -15], [0, -18]].map(([x, z]) => [x, C, z]),
  ...[[0, 9], [9, 0], [-9, 0]].map(([x, z]) => [x, F + 5, z, !x]),
];
/** Was das Spiel schon wissen muss, bevor die Blöcke der Station berechnet sind: Mastlicht, Schaltpult, Lampen */
export function stationInfo(b, r) {
  const s = b.site;
  s.beacon = b.world(side(r) * 14 + 0.5, MAST + 1.5, 7.5);
  s.power = b.world(0.5, F + 1, 12.5);
  s.lamps = LAMPS.map(([x, y, z]) => ({ ...b.world(x + 0.5, y - 1.1, z + 0.5), range: 20, col: [1, 0.86, 0.64] }));
  s.lamps.push(b.world(-2.5, F + 4, 0.5), b.world(0.5, 4, -4.5));
}

/** Zusammenhängende Eisflecken auf Wänden und Boden */
const frost = (b, x, y, z) => noise3((b.site.x + x) / 3.2, y / 3.2, (b.site.z + z) / 3.2, 0x1ce) > 0.71;

/** Boden, Wände und Decke eines Raums; innen Luft */
function room(b, x0, z0, x1, z1) {
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++)
      for (let y = F; y <= C; y++) {
        const ex = x === x0 || x === x1,
          ez = z === z0 || z === z1;
        let k = null;
        if (y === F) k = frost(b, x, y, z) ? 'ice' : x - x0 === 1 || x1 - x === 1 || z - z0 === 1 || z1 - z === 1 ? 'steel' : 'steel_dark';
        else if (y === C) k = 'steel_dark';
        else if (ex || ez) k = y === F + 1 || y === C - 1 || (ex && ez) || (ex ? z : x) % 4 === 0 ? 'steel_dark' : frost(b, x, y, z) ? 'ice' : 'steel';
        b.set(x, y, z, k);
      }
}

/** Gang der Breite 3, vier hoch; along: Richtung x oder z */
function hallway(b, along, from, to) {
  for (let l = from; l <= to; l++)
    for (let q = -2; q <= 2; q++)
      for (let y = F; y <= F + 5; y++) {
        const inside = abs(q) < 2 && y > F && y < F + 5;
        const k = inside ? null : y === F ? (q ? 'steel_dark' : 'steel') : 'steel_dark';
        along === 'x' ? b.set(l, y, q, k) : b.set(q, y, l, k);
      }
}

/** Wendeltreppe vom Boden der Halle zur Kuppel um eine Lichtsäule, 12 Stufen je Runde */
function stairs(b) {
  b.box(-3, C, -3, 3, -1, 3, (x, y, z) => (abs(x) === 3 || abs(z) === 3 ? 'steel_dark' : null));
  b.box(-2, F + 1, -2, 2, 0, 2, null);
  b.box(-1, F + 1, -1, 1, 1, 1, (x, y, z) => (x && z ? 'steel_dark' : x || z ? ((y - F) % 4 === 0 ? 'steel_dark' : 'glass_cyan') : 'lightbox_off'));
  b.box(-1, 2, -1, 1, 2, 1, 'steel_dark');
  const go = [[1, 0, 'e'], [0, 1, 'n'], [-1, 0, 'w'], [0, -1, 's']];
  let x = -2,
    z = -2,
    y = F;
  for (const [dx, dz, dir] of go) {
    for (let i = 1; i <= 3; i++) {
      x += dx;
      z += dz;
      y++;
      b.set(x, y, z, `stairs_stonebrick_${dir}`);
      if (y > F + 1) b.set(x, y - 1, z, 'steel_dark');
    }
    x += dx;
    z += dz;
    b.set(x, y, z, 'steel_dark');
  }
  // Geländer oben, offen bei der letzten Stufe
  for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) if ((abs(i) === 3 || abs(k) === 3) && !(i <= -2 && k <= -2)) b.set(i, 1, k, 'fence_metal');
}

function dome(b) {
  const R = 9.2;
  b.box(-10, 1, -10, 10, 10, 10, (x, y, z) => (hypot(x, z) < 10.4 ? null : undefined));
  for (let x = -10; x <= 10; x++)
    for (let z = -10; z <= 10; z++) {
      const d = hypot(x, z);
      if (d <= R && (abs(x) > 2 || abs(z) > 2)) b.set(x, 0, z, d > R - 1.2 || d < 5 ? 'steel_dark' : 'steel');
      for (let y = 1; y <= 9; y++) {
        const e = hypot(d, y * 1.08);
        if (e > R || e <= R - 1.15) continue;
        const a = ((atan2(z, x) / PI) * 4 + 8.5) % 1,
          rib = abs(a - 0.5) < 0.1 || y === 5;
        b.set(x, y, z, y <= 2 ? 'container' : rib ? 'steel_dark' : y <= 4 ? 'glass_cyan' : y >= 6 && b.rnd(x, 0, z, 2) < 0.75 ? 'snow' : 'steel');
      }
    }
  // Schleuse nach Süden
  b.box(-3, 0, -14, 3, 4, -8, (x, y, z) => (y === 0 ? 'steel_dark' : abs(x) === 3 || y === 4 ? (hypot(x, z) < 8 ? undefined : y === 4 && b.rnd(x, 1, z) < 0.6 ? 'snow' : 'container') : null));
  for (const x of [-2, 2]) b.box(x, 1, -14, x, 3, -14, 'steel_dark');
  b.box(-1, 1, -9, 1, 3, -7, null);
  // Rampe davor: führt hinauf durch höheres Gelände oder hinunter zu tieferem
  for (let k = 1; k <= 12; k++) {
    const z = -14 - k,
      g = [-2, 0, 2].map((x) => b.ground(x, z)),
      up = Math.max(...g) > 0,
      h = up ? Math.min(k - 1, Math.max(...g)) : Math.max(1 - k, Math.min(...g));
    for (let x = -2; x <= 2; x++) {
      for (let y = h + 1; y <= Math.max(h + 4, b.ground(x, z) + 1); y++) b.set(x, y, z, null);
      for (let y = h; y > Math.min(h, b.ground(x, z)) - 2; y--) b.set(x, y, z, 'snow');
    }
    if (k > 2 && g.every((v) => Math.abs(v - h) <= 1)) break;
  }
  // Einrichtung
  for (const [x, z, k] of [[-6, 4, 'crate'], [-6, 5, 'crate'], [-5, 5, 'barrel'], [6, 4, 'barrel'], [6, 3, 'crate'], [0, 7, 'screen'], [-1, 7, 'screen'], [1, 7, 'screen'], [5, -5, 'crate']]) b.set(x, 1, z, k);
  b.set(-6, 2, 5, 'crate');
}

/** Funkmast mit rotem Blinklicht – von Weitem zu sehen */
function mast(b, X, Z) {
  const g = Math.min(...[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => b.ground(X + i, Z + k)))),
    H = MAST;
  b.box(X - 2, g - 1, Z - 2, X + 2, g + 1, Z + 2, 'steel_dark');
  // unten ein Gitterturm aus vier Streben, oben eine einzelne Stange mit Querträgern
  for (let y = g + 2; y <= H; y++) {
    const wide = y <= 16;
    if (!wide || y % 4 === 0) b.set(X, y, Z, 'steel_dark');
    if (wide) for (const [i, k] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.set(X + i, y, Z + k, y % 4 ? 'fence_metal' : 'container');
    if (y % 4 === 0) for (const [i, k] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) b.set(X + i, y, Z + k, wide ? 'steel_dark' : 'fence_metal');
  }
  b.set(X, H + 1, Z, 'glass_red');
}

/** Schräg gestellte Schüsselantenne */
function dish(b, X, Z) {
  const g = b.ground(X, Z),
    n = [-0.45, 0.8, 0.4].map((v) => v / hypot(0.45, 0.8, 0.4)),
    M = [X, 7, Z];
  b.box(X - 1, g - 1, Z - 1, X + 1, 2, Z + 1, 'steel_dark');
  b.box(X, 3, Z, X, 6, Z, 'steel_dark');
  for (let x = -6; x <= 6; x++)
    for (let y = -6; y <= 6; y++)
      for (let z = -6; z <= 6; z++) {
        const a = x * n[0] + y * n[1] + z * n[2],
          d = hypot(x - a * n[0], y - a * n[1], z - a * n[2]);
        if (d <= 5.6 && abs(a - d * d * 0.085) < 0.62) b.set(M[0] + x, M[1] + y, M[2] + z, d > 4.7 ? 'container' : d < 1 ? 'steel_dark' : 'steel');
      }
  for (let t = 1; t <= 5; t++) b.set(...M.map((v, i) => round(v + n[i] * t)), t === 5 ? 'container' : 'fence_metal');
}

export function station(b, r) {
  const on = [];
  /** Block, der sich beim Einschalten ändert */
  const later = (x, y, z, key) => on.push([x, y, z, key]);
  room(b, -7, -7, 7, 7);
  room(b, -7, 11, 7, 21);
  room(b, 11, -6, 21, 6);
  room(b, -21, -6, -11, 6);
  room(b, -5, -20, 5, -11);
  for (const [a, from, to] of [['z', 7, 11], ['x', 7, 11], ['x', -11, -7], ['z', -11, -7]]) hallway(b, a, from, to);

  // Lampen: erst dunkel, später hell
  for (const [x, y, z, alongZ] of LAMPS)
    for (const i of [-1, 0, 1]) {
      const p = alongZ ? [x, y, z + i] : [x + i, y, z];
      b.set(...p, 'lightbox_off');
      later(...p, 'lightbox');
    }

  // Generator: liegende Trommel mit Fenstern, davor das Pult
  for (let x = -4; x <= 4; x++)
    for (let y = -2; y <= 2; y++)
      for (let z = -2; z <= 2; z++) {
        const d = hypot(y, z);
        if (d > 2.4) continue;
        const Y = F + 3 + y,
          Z = 17 + z,
          ring = abs(x) === 4 || x === 0,
          win = !ring && d > 1.5 && y >= 0;
        b.set(x, Y, Z, ring ? 'steel_dark' : win ? 'glass_smoke' : d < 1.5 ? 'lightbox_off' : 'steel');
        if (win) later(x, Y, Z, 'glass_yellow');
        else if (!ring && d < 1.5) later(x, Y, Z, 'lightbox');
      }
  for (const x of [-5, 5]) b.box(x, F + 1, 17, x, C - 1, 17, 'pipe_48');
  b.box(-1, F + 1, 13, 1, F + 1, 13, 'steel_dark');
  b.set(0, F + 1, 13, 'screen');
  for (const [x, z] of [[-6, 12], [-5, 12], [-6, 13], [6, 12]]) b.set(x, F + 1, z, 'barrel');
  b.set(6, F + 1, 20, 'crate');
  b.set(5, F + 1, 20, 'crate');

  // Labor: Kristalle in Glasröhren, Bildschirme, Regale
  for (const z of [-4, 4])
    for (const x of [14, 17]) {
      b.set(x, F + 1, z, 'steel_dark');
      b.set(x, F + 2, z, 'frostcrystal');
      b.box(x, F + 3, z, x, F + 4, z, 'glass_cyan');
      b.set(x, F + 5, z, 'steel_dark');
      b.set(x, C - 1, z, 'steel_dark');
    }
  for (const z of [-2, -1, 0, 1, 2]) {
    b.set(20, F + 1, z, 'table');
    b.set(21, F + 3, z, 'screen');
  }
  b.set(20, F + 1, 5, 'treasure');
  b.set(20, F + 1, -5, 'crate');
  b.set(19, F + 1, -5, 'barrel');

  // Quartier: Betten, Tisch, Regale
  for (const z of [-5, -3, 3, 5]) {
    b.box(-19, F + 1, z, -18, F + 1, z, 'slab_planks');
    b.set(-20, F + 1, z, 'cloth_white');
  }
  for (const x of [-15, -14]) b.set(x, F + 1, 3, 'table');
  b.set(-15, F + 1, 4, 'chair_s');
  b.set(-14, F + 1, 2, 'chair_n');
  for (const x of [-16, -15, -14]) b.set(x, F + 1, -5, 'crate');
  b.set(-15, F + 2, -5, 'barrel');
  b.set(-20, F + 1, 0, 'treasure');

  // Schatzkammer hinter einem Stahltor
  b.box(-4, F, -19, 4, F, -12, (x, y, z) => (abs(x) === 4 || z === -19 || z === -12 ? 'container' : 'steel_dark'));
  for (const x of [-4, 4]) for (const z of [-19, -17, -13]) b.box(x, F + 1, z, x, F + 1 + (z === -19 ? 1 : 0), z, 'crate');
  b.box(-1, F + 1, -19, 1, F + 1, -17, 'steel_dark');
  b.set(0, F + 2, -18, 'treasure');
  b.site.hoard = b.world(0, F + 2, -18);
  for (let x = -1; x <= 1; x++)
    for (let y = F + 1; y <= F + 4; y++)
      for (const z of [-9, -10]) {
        b.set(x, y, z, z === -9 && (y === F + 2 || y === F + 4) ? 'container' : z === -9 ? 'steel' : 'steel_dark');
        later(x, y, z, null);
      }

  // Eis: Zapfen vom Boden und zugefrorene Gänge; taut beim Einschalten
  const ice = (x, y, z) => {
    if (b.get(x, y, z) !== 0) return;
    b.set(x, y, z, b.rnd(x, y, z, 3) < 0.4 ? 'blueice' : 'ice');
    later(x, y, z, null);
  };
  for (const s of [-1, 1]) for (let x = 8; x <= 9; x++) for (let z = -1; z <= 1; z++) for (let y = F + 1; y <= F + 4; y++) ice(s * x, y, z);
  for (const [X, Z, w, h] of [[5, -5, 2.4, 5], [-5, 5, 2, 4], [-6, -4, 1.5, 3], [5, 15, 1.6, 3], [18, 4, 2.6, 4], [-13, -4, 2, 4]])
    for (let y = 0; y < h; y++) for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) if (hypot(i, k) < w * (1 - y / h) + 0.3) ice(X + i, F + 1 + y, Z + k);
  dome(b);
  stairs(b);
  for (let y = F + 1; y <= 1; y++) later(0, y, 0, 'lightbox');

  const m = side(r);
  mast(b, m * 14, 7);
  dish(b, -m * 14, 8);
  // Tanks neben der Kuppel
  for (const Z of [-7, -12])
    for (let x = 0; x < 8; x++)
      for (let y = 0; y <= 4; y++)
        for (let k = -2; k <= 2; k++) {
          const X = m * (11 + x);
          if (hypot(y - 2, k) < 2.3) b.set(X, 1 + y, Z + k, y === 4 && b.rnd(X, 0, Z + k) < 0.7 ? 'snow' : x === 1 || x === 6 ? 'container' : 'steel');
          else if (y === 0 && (x === 1 || x === 6)) b.set(X, 1, Z + k, 'steel_dark');
        }
  // Schneewehe an der Rückseite, Boden rundherum
  for (let x = -12; x <= 12; x++)
    for (let z = 2; z <= 14; z++)
      for (let y = 1; y <= 5; y++) if (((x + m * 2) / 10) ** 2 + (y / 5.2) ** 2 + ((z - 7) / 6.5) ** 2 < 1 && hypot(x, z, y * 1.08) > 9.2) b.fill(x, y, z, 'snow');
  b.base((x, z) => hypot(x, z) < 11 || (abs(x) <= 4 && z < 0 && z > -16) || (m * x > 9 && m * x < 20 && z < -3 && z > -16), 20, (x, y) => (y >= -1 ? 'snow' : 'permafrost'), 4);
  b.site.power.on = on.map(([x, y, z, key]) => {
    const w = b.world(x, y, z);
    return [w.x, w.y, w.z, key, b.get(x, y, z)]; // zuletzt: Block vor dem Einschalten
  });
}
