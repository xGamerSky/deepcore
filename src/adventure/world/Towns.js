/** Siedlungen des Abenteuermodus: Dorf, ländliche Vorstadt und Burgen in drei Stufen (Wehrburg, Ritterburg, Königsburg). */
import { spiral } from '../../world/Castle.js';
import { plateau, Plot, house, smithy, stall, field, pen, tree, fountain, board, post, hearth, windmill, paving, pickOf } from './Houses.js';

const { abs, max, min, hypot, floor, PI } = Math;

/** Bewohner eintragen: role bestimmt Gespräch und Aussehen (siehe Townsfolk.js und Quests.js) */
const person = (b, role, at, extra) => (b.site.npcs ||= []).push({ role, ...at, ...extra });
const here = (b, x, z, yaw, y = 1) => ({ ...b.world(x + 0.5, y, z + 0.5), yaw });
/** Kutsche mit Kutscher; (x, z): Mitte des Gespanns, es steht längs der x-Achse und schaut nach +x. Kommt immer zuletzt, sonst verschieben sich die Bewohner */
const coach = (b, x, z) => {
  b.site.coach = { ...b.world(x + 0.5, 1, z + 0.5), yaw: PI / 2 };
  person(b, 'coachman', here(b, x - 4, z + 1, PI));
};
/** Spaziergänger: geht zwischen zwei Punkten hin und her */
const stroll = (b, x0, z0, x1, z1) => person(b, 'folk', here(b, x0, z0, 0), { to: b.world(x1 + 0.5, 1, z1 + 0.5) });

export const VILLAGE_R = 38,
  SUBURB_R = 50;

/** Dorf: Brunnenplatz, Schmiede, Marktstand, Wirtshaus und ein paar Höfe */
export function village(b, r, g) {
  const R = VILLAGE_R,
    onPath = (x, z) => hypot(x, z) < 8.5 || (abs(x) <= 1 && z < 0) || (abs(z) <= 1 && abs(x) < R) || (abs(x) <= 1 && z < 13);
  plateau(b, g, R, 10, (x, z) => (onPath(x, z) ? paving(b, x, z) : undefined));
  fountain(b, 0, 0);
  const roofs = ['planks_dark', 'planks', 'stonebrick'];
  const smith = smithy(b, -14, -10, 1),
    shop = stall(b, 13, -9, 3, 'cloth_red'),
    inn = house(b, 0, 18, 0, { w: 13, d: 9, floors: 2, stone: true, use: 'inn' });
  const elder = house(b, -17, 9, 1, { w: 9, d: 7, floors: 2, roof: pickOf(r(1), roofs) });
  house(b, 17, 8, 3, { w: 7, d: 7, roof: pickOf(r(2), roofs), use: 'own' });
  house(b, -9, -26, 1, { w: 7, d: 7, roof: pickOf(r(3), roofs) });
  house(b, 9, -26, 3, { w: 7, d: 7, roof: pickOf(r(4), roofs) });
  field(b, -21, 23, 0, 6, 5, pickOf(r(5), ['wheat', 'carrot']));
  field(b, 21, 22, 0, 6, 5, pickOf(r(6), ['pumpkin', 'wheat']));
  board(b, 6, -8, 0);
  hearth(b, -5, 5);
  for (const [x, z] of [[-3, -12], [3, -20], [-3, -32], [-26, -3], [26, 3], [-9, 6], [9, 7]]) post(b, x, z);
  for (const [x, z] of [[-24, -21], [25, -20], [-29, 9], [28, 11], [11, 30]]) tree(b, x, z, pickOf(r(x & 63), ['leaves_apple', 'leaves', 'leaves_cherry']));
  // Zaun ums Dorf, offen an den Wegen
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
    // auch über Eck geschlossen: jede Zelle am Rand, die einen Nachbarn außerhalb hat
    const inside = (i, k) => hypot(i, k) <= R - 2,
      rim = inside(x, z) && !(inside(x + 1, z) && inside(x - 1, z) && inside(x, z + 1) && inside(x, z - 1));
    const d = rim || (inside(x, z) && !inside(x + Math.sign(x), z + Math.sign(z)) && x && z);
    if (d && !onPath(x, z) && !(abs(x) < 3 && z < 0) && abs(z) > 2) b.set(x, 1, z, 'fence_planks_dark');
  }
  person(b, 'smith', smith.spot(0, 1, -4.2));
  person(b, 'merchant', shop.spot(0, 1, 0));
  person(b, 'elder', elder.spot(2, 1, -5));
  person(b, 'farmer', here(b, -13, 15, 2.4));
  person(b, 'hunter', here(b, 5, -11, PI));
  person(b, 'folk', inn.spot(-3, 1, -6));
  for (const x of [-3, 3]) person(b, 'guard', here(b, x, -R + 4, PI));
  stroll(b, -20, 0, -6, 1);
  stroll(b, 1, -30, 0, -9);
  stroll(b, 7, 3, 22, 0);
  coach(b, 7, -32);
  b.site.home = here(b, 0, -5, PI);
}

/** Vorstadt: weit verstreute Höfe, Mühle, Obstgarten, Weiden */
export function suburb(b, r, g) {
  const R = SUBURB_R,
    road = (x, z) => abs(z - 5 * Math.sin(x / 13)) < 1.8 || (abs(x - 3 * Math.sin(z / 11)) < 1.5 && z < 0) || hypot(x, z) < 6.5;
  plateau(b, g, R, 11, (x, z) => (road(x, z) ? (b.rnd(x, 0, z) < 0.75 ? 'gravel' : 'cobble') : undefined));
  fountain(b, 0, 0);
  const roofs = ['planks', 'planks_dark'];
  const smith = smithy(b, -15, -12, 1),
    shop = stall(b, 13, -9, 3, 'cloth_white');
  house(b, -33, -13, 2, { w: 9, d: 7, roof: pickOf(r(1), roofs) });
  house(b, -35, 15, 0, { w: 7, d: 7, roof: pickOf(r(2), roofs), use: 'own' });
  house(b, 34, -11, 2, { w: 9, d: 7, floors: 2, roof: pickOf(r(3), roofs) });
  house(b, 18, 17, 0, { w: 9, d: 9, use: 'barn', roof: 'planks_dark' });
  const lodge = house(b, -12, 16, 0, { w: 9, d: 7, roof: pickOf(r(4), roofs) });
  windmill(b, 29, 30);
  field(b, -25, 30, 0, 8, 6, 'wheat');
  field(b, 8, 34, 0, 9, 6, pickOf(r(5), ['carrot', 'pumpkin']));
  field(b, 27, -29, 0, 8, 6, 'wheat');
  pen(b, 37, 9, 6, 5);
  for (let x = -29; x <= -11; x += 6) for (const z of [-35, -28]) tree(b, x, z, 'leaves_apple');
  board(b, 6, -6, 0);
  hearth(b, 5, 7);
  for (const [x, z] of [[-8, -4], [-24, -7], [22, 9], [-22, 0], [3, -22], [4, -40], [24, -3]]) post(b, x, z);
  person(b, 'smith', smith.spot(0, 1, -4.2));
  person(b, 'merchant', shop.spot(0, 1, 0));
  person(b, 'farmer', here(b, -22, 22, 2.8));
  person(b, 'hunter', here(b, 6, -9, PI));
  person(b, 'scout', here(b, -6, -9, PI));
  person(b, 'keeper', lodge.spot(3, 1, -5));
  for (const x of [-4, 4]) person(b, 'guard', here(b, x, -R + 5, PI));
  stroll(b, -30, -5, -10, -3);
  stroll(b, 12, 4, 30, 4);
  coach(b, 12, -40);
  b.site.home = here(b, 0, -6, PI);
}

// ------------------------------------------------------------------ Burgen

const STAGE = {
  1: { W: 27, wall: 8, tower: 12, keep: [15, 13, 13], name: 'Wehrburg' },
  2: { W: 45, wall: 10, tower: 17, keep: [19, 17, 21], name: 'Ritterburg' },
  3: { W: 80, wall: 13, tower: 23, keep: [27, 25, 37], inner: 32, name: 'Königsburg' },
};
export const CASTLE_NAMES = Object.fromEntries(Object.entries(STAGE).map(([k, s]) => [k, s.name]));
export const castleR = (stage) => STAGE[stage].W + 7;

const brick = (b, x, y, z) => {
  const v = b.rnd(x, y, z);
  return v < 0.1 ? 'cobble' : v < 0.17 ? 'stone' : 'stonebrick';
};

/** Rundturm mit Zinnen und spitzem Dach */
function tower(b, X, Z, h, R = 4, roof = true) {
  for (let x = -R - 1; x <= R + 1; x++)
    for (let z = -R - 1; z <= R + 1; z++) {
      const d = hypot(x, z);
      if (d <= R + 0.4) {
        const rim = d > R - 0.75;
        for (let y = 0; y <= h; y++) if (rim) b.set(X + x, y, Z + z, y % 7 === 4 && (!x || !z) ? null : brick(b, X + x, y, Z + z));
        b.set(X + x, h, Z + z, 'stonebrick');
      }
      if (d <= R + 1.4 && d > R + 0.4) {
        b.set(X + x, h, Z + z, 'stonebrick');
        if ((x + z) & 1) b.set(X + x, h + 1, Z + z, 'stonebrick');
      }
    }
  if (!roof) return;
  for (let k = 0; k <= R * 2 + 1; k++) {
    const q = R - k / 2;
    for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) if (hypot(x, z) <= q + 0.3 && hypot(x, z) > q - 1.3) b.set(X + x, h + 1 + k, Z + z, k ? 'planks_dark' : 'stonebrick');
  }
  for (let y = 0; y < 4; y++) b.set(X, h + R * 2 + 2 + y, Z, 'fence_metal');
  for (let x = 1; x <= 3; x++) for (let y = 2; y <= 3; y++) b.set(X + x, h + R * 2 + 2 + y, Z, 'cloth_red');
}

/** Ringmauer (halbe Seite W) mit Wehrgang, Zinnen, Ecktürmen und Tor nach −z */
function ring(b, W, h, th, extra) {
  for (let t = -W; t <= W; t++)
    for (const [x, z, ix, iz] of [[t, -W, 0, 1], [t, W, 0, -1], [-W, t, 1, 0], [W, t, -1, 0]])
      for (let k = 0; k < 3; k++) {
        const X = x + ix * k,
          Z = z + iz * k;
        if (max(abs(X), abs(Z)) > W) continue;
        for (let y = 0; y <= h; y++) b.set(X, y, Z, brick(b, X, y, Z));
        if (k === 0) {
          b.set(X, h + 1, Z, 'stonebrick');
          if (t & 1) b.set(X, h + 2, Z, 'stonebrick');
        }
      }
  for (const x of [-W + 1, W - 1]) for (const z of [-W + 1, W - 1]) tower(b, x, z, th);
  if (extra) {
    for (const t of extra) for (const [x, z] of [[t, W - 1], [-W + 1, t], [W - 1, t]]) tower(b, x, z, th - 4);
    for (const t of extra) if (abs(t) > 12) tower(b, t, -W + 1, th - 4);
  }
  // Torhaus
  for (const x of [-7, 7]) tower(b, x, -W + 1, h + 4, 3);
  b.box(-4, 0, -W - 1, 4, h + 4, -W + 4, (x, y, z) => (y && abs(x) <= 2 && y <= (abs(x) === 2 ? 4 : 5) ? null : y === h + 4 && ((x + z) & 1) ? null : brick(b, x, y, z)));
  b.box(-2, 5, -W + 1, 2, 5, -W + 1, 'fence_metal');
  for (const x of [-4, 4]) for (let y = 3; y <= h; y++) b.set(x, y, -W - 2, y === 3 ? null : 'cloth_red');
  for (const x of [-3, 3]) {
    b.set(x, 3, -W - 2, 'lantern');
    (b.site.lamps ||= []).push({ ...b.world(x + 0.5, 3.5, -W - 1.5), range: 14, col: [1, 0.72, 0.4] });
  }
  // Treppe auf den Wehrgang
  const p = new Plot(b, 0, 0, 0);
  for (let i = 0; i <= h; i++) for (const q of [3, 4]) {
    p.stair(12 + i, i + 0 || 0, -W + q, 'stonebrick', 1, 0);
    for (let y = 0; y < i; y++) b.set(12 + i, y, -W + q, 'stonebrick');
  }
}

/** Bergfried: Halle mit Thron, Wendeltreppe bis aufs Dach */
function keep(b, cx, cz, [w, d, h], stage) {
  const hw = (w - 1) / 2,
    hd = (d - 1) / 2,
    F = 6;
  b.box(cx - hw, 0, cz - hd, cx + hw, h, cz + hd, (X, y, Z) => {
    const x = X - cx,
      z = Z - cz,
      ex = abs(x) === hw,
      ez = abs(z) === hd;
    if (y === 0) return (x + z) & 1 ? 'stonebrick' : 'marble';
    if (!ex && !ez) return y % F === 0 || y === h ? 'planks' : null;
    const along = ex ? z : x;
    if (ex && ez) return 'stonebrick';
    if (y % F > 1 && y % F < 5 && abs(along) % 4 === 2 && y < h - 1) return 'glass_yellow';
    return y % F === 0 ? 'stonebrick' : brick(b, X, y, Z);
  });
  // Zinnen und Ecktürmchen
  for (let x = -hw - 1; x <= hw + 1; x++) for (let z = -hd - 1; z <= hd + 1; z++) if (abs(x) === hw + 1 || abs(z) === hd + 1) {
    b.set(cx + x, h, cz + z, 'stonebrick');
    b.set(cx + x, h + 1, cz + z, 'stonebrick');
    if ((x + z) & 1) b.set(cx + x, h + 2, cz + z, 'stonebrick');
  }
  for (const x of [-hw, hw]) for (const z of [-hd, hd]) if (stage > 1 || z > 0) tower(b, cx + x, cz + z, h + 5, stage === 3 ? 4 : 3);
  if (stage === 3) {
    // Hauptturm in der Mitte des Dachs
    b.box(cx - 5, h + 1, cz - 5, cx + 5, h + 12, cz + 5, (X, y, Z) => (max(abs(X - cx), abs(Z - cz)) === 5 ? (y % 5 === 3 && (X - cx) % 2 === 0 ? 'glass_yellow' : brick(b, X, y, Z)) : null));
    b.box(cx - 1, h + 1, cz - 5, cx + 1, h + 3, cz - 5, null);
    for (let k = 0; k <= 12; k++) {
      const q = 6 - k / 2;
      b.box(cx - 6, h + 13 + k, cz - 6, cx + 6, h + 13 + k, cz + 6, (X, y, Z) => {
        const m = max(abs(X - cx), abs(Z - cz));
        return m <= q && m > q - 1.4 ? 'planks_dark' : undefined;
      });
    }
    for (let y = 0; y < 5; y++) b.set(cx, h + 25 + y, cz, 'fence_metal');
  }
  // Wendeltreppe hinten links
  const X = cx - hw + 4,
    Z = cz + hd - 4;
  b.box(X - 2, 1, Z - 2, X + 2, h, Z + 2, null);
  b.box(X - 1, 1, Z - 1, X + 1, h - 1, Z + 1, 'stonebrick');
  spiral(b, X, Z, 0, floor(h / 3));
  for (let y = F; y < h; y += F) b.box(X + 3, y + 1, Z - 2, X + 3, y + 3, Z + 2, null);
  // Eingang, Teppich, Thron
  b.box(cx - 1, 1, cz - hd, cx + 1, 4, cz - hd, null);
  b.box(cx - 1, 0, cz - hd + 1, cx + 1, 0, cz + hd - 2, 'cloth_red');
  b.box(cx + 2, 1, cz + hd - 2, cx + 4, 1, cz + hd - 1, 'marble');
  b.set(cx + 3, 2, cz + hd - 1, 'chair_n');
  for (const x of [-4, 4]) for (let z = -hd + 3; z <= hd - 8; z += 4) b.box(cx + x, 1, cz + z, cx + x, F - 1, cz + z, 'marble');
  for (const x of [-3, 3]) for (let y = 3; y <= min(h - 2, 12); y++) b.set(cx + x, y, cz - hd - 1, 'cloth_red');
  for (const [x, z] of [[-2, -hd - 1], [2, -hd - 1], [3, 0], [-3, 0]]) {
    b.set(cx + x, z ? 3 : F - 1, cz + z, 'lantern');
    (b.site.lamps ||= []).push({ ...b.world(cx + x + 0.5, z ? 3.4 : F - 1, cz + z + 0.5), range: 14, col: [1, 0.72, 0.4] });
  }
}

/** Kirche mit Glockenturm */
function chapel(b, cx, cz, k) {
  const p = new Plot(b, cx, cz, k);
  p.box(-4, 0, -8, 4, 9, 8, (x, y, z) => {
    const wall = abs(x) === 4 || abs(z) === 8;
    if (!y) return 'marble';
    if (!wall) return null;
    return abs(x) === 4 && z % 4 === 0 && y > 2 && y < 7 ? (z % 8 ? 'glass_blue' : 'glass_red') : 'limebrick';
  });
  for (let i = 0; i <= 5; i++) p.box(-5 + i, 9 + i, -9, 5 - i, 9 + i, 9, (x, y, z) => (abs(x) === 5 - i || i === 5 ? 'planks_dark' : abs(z) === 8 ? 'limebrick' : undefined));
  p.box(-3, 0, -13, 3, 22, -8, (x, y, z) => (abs(x) === 3 || z === -13 || z === -8 ? (y > 16 && y < 21 && (abs(x) < 2 || (z > -12 && z < -9)) ? null : 'limebrick') : y === 16 ? 'planks' : null));
  p.box(-1, 1, -13, 1, 4, -8, null);
  for (let i = 0; i <= 8; i++) p.box(-4, 23 + i, -14, 4, 23 + i, -7, (x, y, z) => (max(abs(x), abs(z + 10.5) + 0.5) <= 4 - i / 2 ? 'planks_dark' : undefined));
  p.lamp(0, 19, -10, 16);
  p.lamp(0, 5, 0, 14);
  for (let z = -4; z <= 4; z += 2) for (const x of [-2, 2]) p.set(x, 1, z, 'slab_planks_dark');
}

/** Burg; stage 1–3 */
export function castle(b, r, g, stage) {
  const S = STAGE[stage],
    W = S.W,
    street = (x, z) => {
      if (max(abs(x), abs(z)) > W + 7) return false;
      if (abs(x) <= 2 && z < 6) return true;
      if (stage > 1 && abs(z + W * 0.45) <= 1.5 && abs(x) < W - 6) return true;
      if (stage === 3 && ((abs(abs(x) - 58) <= 1.5 && abs(z) < 60) || (abs(z - 56) <= 1.5 && abs(x) < 60) || (abs(z) <= 1.5 && abs(x) > 34 && abs(x) < 60))) return true;
      return hypot(x, z + W * 0.45) < 5 + stage * 2;
    };
  plateau(b, g, W + 7, 11, (x, z) => (street(x, z) ? paving(b, x, z) : undefined), true);
  ring(b, W, S.wall, S.tower, stage === 2 ? [0] : stage === 3 ? [-40, 0, 40] : null);
  if (S.inner) ring(b, S.inner, S.wall + 2, S.tower + 5, null);
  const kz = stage === 1 ? 11 : stage === 2 ? 17 : 10;
  keep(b, 0, kz, S.keep, stage);
  const mz = -floor(W * 0.45);
  // Bannerplatz: Fällt das Banner, haben die Angreifer die Burg eingenommen
  const hz = mz;
  b.box(-1, 1, hz - 1, 1, 1, hz + 1, 'stonebrick');
  b.box(0, 2, hz, 0, 8, hz, 'dark_oak_log');
  for (let x = 1; x <= 3; x++) for (let y = 5; y <= 7; y++) b.set(x, y, hz, 'cloth_red');
  b.site.heart = b.world(0.5, 1, hz - 1.5);
  b.site.gate = b.world(0.5, 1, -W - 3);
  const roofs = ['planks_dark', 'stonebrick', 'planks'],
    H = (x, z, k, o) => house(b, x, z, k, { roof: pickOf(r(200 + x * 3 + z), roofs), ...o });
  let smith, shop, inn;
  if (stage === 1) {
    smith = smithy(b, -16, mz, 1);
    shop = stall(b, 15, mz, 3);
    inn = H(-17, 9, 1, { w: 9, d: 7, stone: true });
    H(18, 9, 3, { w: 9, d: 7, stone: true, use: 'own' });
  } else if (stage === 2) {
    smith = smithy(b, -15, mz - 9, 2);
    shop = stall(b, 14, mz - 8, 2);
    inn = H(-19, mz + 9, 0, { w: 13, d: 9, floors: 2, stone: true, use: 'inn' });
    H(19, mz + 9, 0, { w: 9, d: 9, floors: 2, stone: true });
    H(32, mz - 8, 2, { w: 9, d: 7, floors: 2 });
    H(-32, mz - 8, 2, { w: 9, d: 7 });
    H(34, mz + 8, 0, { w: 7, d: 7, use: 'own' });
    H(-34, mz + 9, 0, { w: 7, d: 7, floors: 2 });
    chapel(b, -29, 20, 1);
    H(29, 14, 3, { w: 9, d: 9, floors: 2, stone: true });
    H(29, 28, 3, { w: 9, d: 9, floors: 2 });
  } else {
    // Unterstadt zwischen den Ringen
    smith = smithy(b, -16, mz - 10, 2);
    shop = stall(b, 15, mz - 10, 2);
    stall(b, 25, mz - 10, 2, 'cloth_white');
    inn = H(-30, mz - 10, 2, { w: 13, d: 9, floors: 2, stone: true, use: 'inn' });
    for (const x of [-46, 40, 52, -66, 66]) H(x, mz - 11, 2, { w: 9, d: 9, floors: 2 });
    for (const [i, x] of [-16, 16, 46, -46].entries()) H(x, mz - 27, 2, { w: 9, d: 7, floors: 1 + (i & 1) });
    for (const m of [-1, 1]) {
      for (const [i, z] of [-20, -8, 10, 22, 36].entries()) {
        H(m * 67, z, m > 0 ? 3 : 1, { w: 9, d: 9, floors: 1 + (i % 2), stone: i % 3 === 0 });
        H(m * 48, z, m > 0 ? 1 : 3, { w: 9, d: 9, floors: 2 - (i % 2) });
      }
    }
    for (const x of [-46, -32, -18, 18, 32, 46]) H(x, 65, 0, { w: 9, d: 9, floors: 2 });
    for (const x of [-30, -16, 16, 30]) H(x, 47, 2, { w: 9, d: 9, floors: x & 4 ? 1 : 2, use: x === 16 ? 'own' : 'home' });
    chapel(b, 0, 48, 2);
    for (const x of [-22, 22]) for (const z of [-22, 24]) tree(b, x, z, 'leaves_cherry', 5);
  }
  for (let z = -W + 9; z < mz - 4; z += 9) for (const x of [-4, 4]) post(b, x, z);
  if (stage > 1) for (let x = 12; x < W - 8; x += 13) for (const m of [-1, 1]) post(b, m * x, mz + 3);
  if (stage === 3) for (const m of [-1, 1]) for (let z = -26; z <= 50; z += 13) post(b, m * 55, z);
  hearth(b, ...[[-8, -1], [-8, -2], [30, mz - 4]][stage - 1]);
  person(b, 'smith', smith.spot(0, 1, -4.2));
  person(b, 'merchant', shop.spot(0, 1, 0));
  person(b, 'captain', here(b, 5, mz - 3, PI));
  person(b, 'hunter', here(b, -5, mz - 3, PI));
  person(b, 'scout', here(b, 5, mz + 3, PI));
  person(b, 'farmer', inn.spot(3, 1, stage === 1 ? -5 : -6));
  if (stage > 1) person(b, 'keeper', here(b, -6, mz + 3, PI));
  if (stage === 3) person(b, 'elder', here(b, 3, kz + 8, PI));
  const n = [0, 6, 10, 16][stage];
  for (let i = 0; i < n; i++) {
    const m = i & 1 ? 1 : -1,
      q = i >> 1;
    person(b, 'guard', q < 2 ? here(b, m * (4 + q * 3), -W + 8 + q * 3, PI) : here(b, m * (7 + (q - 2) * 2), mz - 4 + ((q * 3) % 7), PI));
  }
  stroll(b, 1, -W + 9, 1, mz - 6);
  if (stage > 1) {
    stroll(b, 10, mz, W - 12, mz);
    stroll(b, -10, mz + 1, -W + 12, mz + 1);
  }
  if (stage === 3) {
    stroll(b, 58, -30, 58, 40);
    stroll(b, -58, 35, -58, -30);
    stroll(b, -40, 56, 40, 56);
  }
  // vor dem Tor, neben der Straße
  coach(b, 13, -W - 5);
  b.site.home = here(b, 0, -W + 12, 0);
}
