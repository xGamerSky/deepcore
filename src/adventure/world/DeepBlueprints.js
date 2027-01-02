/**
 * Baupläne der zehn tiefen Dungeons. In jedem liegen vier Runensteine, die das Tor zum Thronsaal öffnen, aber Weg und Aufbau sind
 * überall anders: Irrgarten um den Thron, Garten der Jahreszeiten, Eissee, Burg in der Höhle, Schmiedestraße am Glutstrom,
 * Grabachse, Katakomben, Tempelbecken, Ring der Blitze und Inseln über dem Nichts. Regeln wie in Blueprints.js.
 */
import { BLOCK_BY_KEY } from '../../world/BlockRegistry.js';

const { abs, max, min, floor, round, hypot, sign, sin, cos, atan2, PI } = Math;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ------------------------------------------------------------------ Labyrinth des Minotaurus

/** Irrgarten aus 12 × 12 Kammern, in seiner Mitte steht der Thronsaal (6 × 6 Kammern) */
function maze(K) {
  const Z = -47,
    N = 12,
    X0 = -36,
    Z0 = Z - 36,
    H = 12,
    start = K.room(0, 0, 8, 8, 9, 'plain', { calm: true }),
    hall = (i, k) => i > 2 && i < 9 && k > 2 && k < 9,
    strip = (x, z, hx, hz) => K.room(x, z, hx, hz, H, '', { dug: true, n: 0 }),
    S = strip(0, Z + 27, 36, 8),
    NN = strip(0, Z - 27, 36, 8);
  strip(-27, Z, 8, 17);
  strip(27, Z, 8, 17);
  const B = K.boss(0, Z, { hx: 17, hz: 17 });
  // Wände zwischen den Kammern: erst alle, dann gräbt sich ein Weg durch, dazu einige Abkürzungen
  const open = new Set(),
    wall = (i, k, a, c) => `${min(i, i + a)},${min(k, k + c)},${a ? 'x' : 'z'}`,
    seen = new Set(['5,11']),
    todo = [[5, 11]],
    ok = (i, k) => i >= 0 && k >= 0 && i < N && k < N && !hall(i, k);
  while (todo.length) {
    const [i, k] = todo.at(-1),
      next = SIDES.filter(([a, c]) => ok(i + a, k + c) && !seen.has(`${i + a},${k + c}`));
    if (!next.length) {
      todo.pop();
      continue;
    }
    const [a, c] = K.pick(next);
    open.add(wall(i, k, a, c));
    seen.add(`${i + a},${k + c}`);
    todo.push([i + a, k + c]);
  }
  for (let n = 0; n < 15; n++) {
    const i = floor(K.v() * N),
      k = floor(K.v() * N),
      [a, c] = K.pick(SIDES);
    if (ok(i, k) && ok(i + a, k + c)) open.add(wall(i, k, a, c));
  }
  // Vorplätze an Eingang und Tor
  for (const k of [2, 1, 11]) open.add(`5,${k},x`);
  for (const i of [5, 6]) open.add(`${i},1,z`);
  const mid = (i, k) => [X0 + 3 + i * 6, Z0 + 3 + k * 6],
    exits = [];
  K.before = (o) => o.carve(X0, Z0, X0 + 72, Z0 + 72, H);
  K.carveLate = (o) => {
    o.box(X0, 1, Z0, X0 + 72, H, Z0 + 72, (x, y, z) => {
      const i = x - X0,
        k = z - Z0,
        ex = i % 6 === 0,
        ez = k % 6 === 0,
        ci = floor(i / 6),
        ck = floor(k / 6);
      // Mauern des Thronsaals bis zur Decke
      if (i >= 18 && i <= 54 && k >= 18 && k <= 54) return i === 18 || i === 54 || k === 18 || k === 54 ? o.wall(x, y, z) : undefined;
      if ((!ex && !ez) || y > 6) return undefined;
      if (i === 0 || k === 0 || i === 72 || k === 72) return undefined;
      if (ex && !ez && open.has(`${ci - 1},${ck},x`)) return undefined;
      if (ez && !ex && open.has(`${ci},${ck - 1},z`)) return undefined;
      // freie Ecken auf den Vorplätzen
      if (ex && ez && i === 36 && (k === 12 || k === 6)) return undefined;
      return y === 6 ? 'limebrick' : o.wall(x, y, z);
    });
    for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) if (ok(i, k) && (i + k) % 3 === 0) o.hang(...mid(i, k), 8, 15);
  };
  K.way(start, S, { to: [0, Z + 33] });
  const kinds = K.mix(['study', 'cells', 'pool', 'pillars', 'well']);
  for (const [d, k] of K.mix([[1, 2], [1, 8], [-1, 2], [-1, 8]])) {
    const z = mid(0, k)[1],
      q = K.room(d * 51, z, 9, 9, 9, kinds.pop());
    K.way(k < 6 ? NN : S, q, { from: [d * 33, z], to: [d * 51, z] });
    exits.push(q);
  }
  K.way(exits[0], K.room(exits[0].x + sign(exits[0].x) * 26, exits[0].z, 9, 9, 9, 'vault'));
  K.way(NN, B, { from: [0, Z - 24], to: [0, Z], gate: true, trap: false });
  K.later.push(() => {
    for (const c of [[0, 0], [11, 0], [0, 11], [11, 11]]) K.rune(...mid(...c));
    // in den Sackgassen warten Fallen und Truhen
    let finds = 0;
    for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) {
      if (!ok(i, k) || (i % 11 === 0 && k % 11 === 0)) continue;
      const ways = SIDES.filter(([a, c]) => ok(i + a, k + c) && open.has(wall(i, k, a, c))).length,
        [x, z] = mid(i, k),
        q = K.v();
      if (ways === 1 && finds < 3 && K.o.clear(x, z, 1)) finds++, K.find(x, z, 0, 1, 'limebrick');
      else if (q < 0.1) K.trap(x, z, 2, q * 40, 4.2);
      else if (q > 0.84) K.put(x, z, 0, q > 0.975 ? 1 : 0);
    }
  });
  return start;
}

// ------------------------------------------------------------------ Hexengarten

const SEASONS = [
  { leaf: 'leaves_cherry', log: 'cherry_log', ground: 'grass_cherry_grove', plant: 'poppy', col: [1, 0.65, 0.85] },
  { leaf: 'leaves_dark_oak', log: 'dark_oak_log', ground: 'grass', plant: 'sunflower', col: [0.7, 1, 0.6] },
  { leaf: 'leaves_maple', log: 'oak_log', ground: 'grass_autumn_forest', plant: 'mushroom_red', col: [1, 0.66, 0.35] },
  { leaf: 'leaves_pine_snow', log: 'birch_log', ground: 'snow', plant: 'lavender', col: [0.7, 0.85, 1] },
];
const tree = (o, x, z, T) => {
  o.box(x, 1, z, x, 8, z, T.log);
  o.box(x - 4, 8, z - 4, x + 4, 12, z + 4, (X, y, Z) => (o.get(X, y, Z) === 0 && hypot(X - x, (y - 9.6) * 1.5, Z - z) < 3.9 - o.rnd(X, y, Z) * 0.7 ? T.leaf : undefined));
};
function garden(K) {
  const Z = -46,
    start = K.room(0, 0, 9, 9, 9, 'fungi', { calm: true, cave: true }),
    seasons = K.mix(SEASONS),
    court = (x, z, i) =>
      K.room(x, z, 14, 14, 14, '', {
        round: true,
        n: 3,
        deco(o, q) {
          // Garten einer Jahreszeit: Heckenkreis mit vier Lücken, Bäume, Blumen, in der Mitte der Runenstein
          const T = seasons[i];
          o.box(x - 14, 0, z - 14, x + 14, 0, z + 14, (X, y, c) => (o.get(X, 1, c) === 0 && o.get(X, 0, c) ? (abs(hypot(X - x, c - z) - 4.5) < 1 ? 'gravel' : T.ground) : undefined));
          o.box(x - 9, 1, z - 9, x + 9, 2, z + 9, (X, y, c) => (abs(hypot(X - x, c - z) - 8) < 0.6 && min(abs(X - x), abs(c - z)) > 2 && !o.isKept(X, c) && o.get(X, y, c) === 0 ? T.leaf : undefined));
          for (const [a, c] of [[9, 7], [-9, 7], [9, -7], [-9, -7], [0, 11], [0, -11]]) if (o.clear(x + a, z + c, 1)) tree(o, x + a, z + c, T);
          for (let n = 0; n < 50; n++) {
            const a = x + round((o.rnd(x, n, z, 1) - 0.5) * 24),
              c = z + round((o.rnd(x, n, z, 2) - 0.5) * 24);
            if (o.clear(a, c, 0)) o.set(a, 1, c, T.plant);
          }
          o.lamp(x, 8, z, 26, T.col);
          for (const a of [-6, 6]) o.hang(x + a, z, 9, 18);
        },
      }),
    sw = court(-42, -19, 0),
    se = court(42, -19, 1),
    nw = court(-42, -73, 2),
    ne = court(42, -73, 3),
    N = K.room(0, -83, 10, 7, 14, 'plain', { n: 2 }),
    kinds = K.mix(['shrine', 'graves', 'fungi', 'study']),
    west = K.room(-76, Z, 9, 10, 9, kinds[0]),
    east = K.room(76, Z, 9, 10, 9, kinds[1]);
  for (const q of [sw, se]) K.way(start, q, { worm: 4 });
  for (const q of [nw, ne]) K.way(q, N, { turn: 'z', from: [q.x, q.z], via: [[q.x, -83]] });
  K.way(sw, west, { worm: 3 });
  K.way(west, nw, { worm: 3 });
  K.way(se, east, { worm: 3 });
  K.way(east, ne, { worm: 3 });
  // ein Heckenweg verkürzt den Rundgang, mal links, mal rechts
  if (K.v() < 0.5) K.way(sw, nw, { worm: 2 });
  else K.way(se, ne, { worm: 2 });
  const B = K.boss(0, Z, { cave: true });
  K.way(N, B, { gate: true, trap: false });
  K.later.push(() => [sw, se, nw, ne].forEach((q) => K.rune(q.x, q.z)));
  return start;
}

// ------------------------------------------------------------------ Eiskrypta

function frost(K) {
  const Z = -45,
    X = -14,
    cave = (x, z, hx, hz, h, kind, opt) => K.room(x, z, hx, hz, h, kind, { cave: true, ...opt }),
    start = cave(0, 0, 9, 8, 9, 'grotto', { calm: true }),
    lake = cave(X, Z, 32, 23, 19, '', {
      n: 6,
      deco(o) {
        // zugefrorener See, Eissäulen bis zur Decke, darüber ein Kristall
        o.box(X - 32, 0, Z - 23, X + 32, 0, Z + 23, (x, y, z) => (o.get(x, 1, z) === 0 && hypot((x - X) / 23, (z - Z) / 15) < 1 + o.rnd(x, 0, z) * 0.06 ? 'ice' : undefined));
        for (const [a, c] of [[-20, -9], [-8, 12], [9, -12], [19, 9], [-3, -14]]) {
          const x = X + a,
            z = Z + c;
          if (!o.clear(x, z, 3)) continue;
          o.box(x - 4, 1, z - 4, x + 4, 19, z + 4, (i, y, k) => (o.get(i, y, k) === 0 && hypot(i - x, k - z) <= 1.5 + abs(y - 8) * 0.24 ? (o.rnd(i, y, k) < 0.2 ? 'hpice' : 'blueice') : undefined));
          o.lamp(x + 4, 4, z, 19);
        }
        for (let y = 0; y < 7; y++) o.box(X - 3, 8 + y, Z - 3, X + 3, 8 + y, Z + 3, (x, q, z) => (abs(x - X) + abs(z - Z) <= [0, 1, 2, 3, 2, 1, 0][y] ? 'crystal_blue' : undefined));
        o.lamp(X, 7, Z, 30, [0.4, 0.75, 1]);
        for (const x of [X - 24, X + 22]) o.lamp(x, 5, Z, 22);
      },
    });
  K.way(start, lake, { worm: 2, w: 3 });
  const kinds = K.mix(['grotto', 'shrine', 'graves', 'pool']),
    w1 = cave(-68, -31, 11, 11, 10, kinds[0]),
    w2 = cave(-66, -62, 10, 10, 10, 'vault', { cave: false }),
    n1 = cave(-36, -82, 11, 8, 10, kinds[1]),
    n2 = cave(6, -82, 11, 8, 10, kinds[2]),
    s1 = cave(-48, -3, 11, 10, 10, kinds[3]),
    s2 = cave(38, -7, 11, 10, 10, 'grotto');
  for (const q of [w1, n1, n2, s1]) K.way(lake, q, { worm: 2 });
  K.way(w1, w2, { worm: 1 });
  K.way(start, s2, { worm: 2 });
  if (K.v() < 0.5) K.way(n1, n2, { worm: 1 });
  else K.way(s1, w1, { worm: 2 });
  const ante = K.room(32, Z, 9, 9, 14, 'pillars', { n: 2 }),
    B = K.boss(66, Z, { cave: true });
  K.way(lake, ante, { w: 3 });
  K.way(ante, B, { gate: true, trap: false });
  K.later.push((o) => {
    for (const q of [w1, n1, n2, s1]) K.rune(q.x + (q === s1 ? -3 : 3), q.z);
    // Zapfen an der Decke der Seehöhle
    for (let x = X - 30; x < X + 30; x++) for (let z = Z - 21; z < Z + 21; z++) {
      const q = o.rnd(x, 9, z);
      if (q > 0.06 || o.get(x, 9, z) !== 0) continue;
      let top = 9;
      while (top < 22 && o.get(x, top, z) === 0) top++;
      for (let y = top - 1; y >= max(9, top - q * 90); y--) o.set(x, y, z, y > top - 2 ? 'ice' : 'frostcrystal');
    }
  });
  return start;
}

// ------------------------------------------------------------------ Schattenfestung

/** eine Burg in einer Höhle: Der Hof umgibt den Bergfried mit dem Thronsaal, die Runen liegen in den vier Türmen */
function shadow(K) {
  const Z = -48,
    O = 37,
    I = 20, // Außenmauer des Bergfrieds
    H = 21,
    start = K.room(0, 0, 8, 7, 9, 'plain', { calm: true }),
    strip = (x, z, hx, hz, n) => K.room(x, z, hx, hz, H, '', { dug: true, n }),
    S = strip(0, Z + 29, 36, 8, 4),
    N = strip(0, Z - 29, 36, 8, 3),
    W = strip(-29, Z, 8, 20, 2),
    E = strip(29, Z, 8, 20, 2);
  K.before = (o) => {
    o.carve(-O, Z - O, O, Z + O, H);
    o.box(-I, 1, Z - I, I, H, Z + I, (x, y, z) => (y < 18 ? o.wall(x, y, z) : max(abs(x), abs(z - Z)) >= I - 1 && y < 20 && (y < 19 || ((x + z) & 3) < 2) ? 'basalt' : undefined));
  };
  const B = K.boss(0, Z);
  K.way(start, S, { to: [0, Z + 30] });
  K.way(S, B, { from: [0, Z + 24], to: [0, Z], gate: true, trap: false });
  const towers = [[-51, -21, S], [51, -21, S], [-51, -75, N], [51, -75, N]].map(([x, z, from]) => {
    const q = K.room(x, z, 9, 9, 15, '', {
      round: true,
      n: 2,
      deco(o) {
        o.box(x - 9, 0, z - 9, x + 9, 0, z + 9, (X, y, c) => (abs(hypot(X - x, c - z) - 6) < 0.6 ? 'crystal_violet' : undefined));
        for (let y = 9; y < 15; y++) for (const [a, c] of [[7, 0], [-7, 0], [0, 7], [0, -7]]) if (o.get(x + a, y, z + c) === 0) o.set(x + a, y, z + c, 'cloth_red');
        o.lamp(x, 8, z, 20);
      },
    });
    K.way(from, q, { from: [sign(x) * 33, z], to: [x, z] });
    return q;
  });
  const kinds = K.mix(['armory', 'study', 'cells', 'sleep']);
  for (const [d, from] of [[-1, W], [1, E]]) {
    const q = K.room(d * 53, Z, 11, 11, 10, kinds.pop());
    K.way(from, q);
    if (K.v() < 0.6) K.way(q, towers[K.v() < 0.5 ? (d < 0 ? 0 : 1) : d < 0 ? 2 : 3], { turn: 'z' });
    if (d === (K.r(8) < 0.5 ? 1 : -1)) K.way(q, K.room(d * 80, Z, 9, 9, 9, 'vault'));
  }
  K.later.push((o) => {
    towers.forEach((q) => K.rune(q.x, q.z));
    // Bergfried: Strebepfeiler, Banner und Fenster mit violettem Licht
    for (const d of [-1, 1]) for (let i = -15; i <= 15; i += 6) for (const [x, z, ux, uz] of [[i, Z + d * (I + 1), 0, d], [d * (I + 1), Z + i, d, 0]]) {
      if (o.isKept(x, z)) continue;
      o.box(x, 1, z, x, 15, z, 'steel_dark');
      if (i < 15) for (let y = 7; y < 14; y++) o.set(x + (uz ? 3 : 0), y, z + (ux ? 3 : 0), 'cloth_red');
      o.lamp(x + ux * 2, 6, z + uz * 2, 13);
    }
    // Hof: tote Bäume, Gräber, Kristalle
    for (let n = 0; n < 60; n++) {
      const x = round((o.rnd(n, 1, Z) - 0.5) * 2 * O),
        z = Z + round((o.rnd(Z, 2, n) - 0.5) * 2 * O),
        q = o.rnd(x, 3, z);
      if (max(abs(x), abs(z - Z)) < I + 3 || !o.clear(x, z, 3)) continue;
      if (q < 0.3) {
        o.box(x, 1, z, x, 6, z, 'dead_log');
        for (const [a, c, y] of [[1, 0, 4], [-1, 0, 5], [0, 1, 6], [0, -1, 3], [2, 0, 5]]) o.set(x + a, y, z + c, 'dead_log');
      } else if (q < 0.6) {
        o.box(x, 1, z, x, 2, z, 'obsidian');
        o.box(x, 1, z + 1, x, 1, z + 2, 'slab_stonebrick');
      } else if (q < 0.8) {
        o.box(x, 1, z, x, 2 + (q > 0.7), z, 'crystal_violet');
        o.lamp(x, 3, z, 9);
      }
    }
    for (const [x, z] of [[-29, Z + 29], [29, Z + 29], [-29, Z - 29], [29, Z - 29], [0, Z - 29]]) o.hang(x, z, 11, 24);
    o.box(-1, 0, Z + I + 1, 1, 0, Z + O, 'cloth_red');
  });
  return start;
}

// ------------------------------------------------------------------ Glutschmiede

/** drei Werkhallen hintereinander, durch alle fließt der Glutstrom */
function ember(K) {
  const Z = -42,
    start = K.room(0, 0, 8, 8, 9, 'plain', { calm: true }),
    hallDeco = (kind) => (o, q) => {
      const { x: X, hx } = q;
      // Glutstrom in der Mitte mit drei Brücken
      for (let x = X - hx - 3; x <= X + hx + 3; x++) for (let z = Z - 2; z <= Z + 2; z++) {
        if (o.get(x, 1, z) !== 0 || abs(x - X) < 2 || abs(abs(x - X) - 12) < 2) continue;
        o.set(x, 0, z, null);
        o.set(x, -1, z, o.rnd(x, 4, z) < 0.6 ? 'magmarock' : 'embermantle');
      }
      for (const x of [X - 7, X + 7]) o.lamp(x, 2, Z, 20, [1, 0.42, 0.12]);
      for (const i of [-1, 1]) for (const k of [-1, 1]) o.hang(X + i * 10, Z + k * 9, 8, 18);
      for (const k of [-1, 1]) for (const i of [-10, -4, 4, 10]) {
        const x = X + i,
          z = Z + k * (q.hz - 2);
        if (!o.clear(x, z, 2)) continue;
        if (kind === 0) {
          // Hochöfen
          o.box(x - 2, 1, z - 2, x + 2, 13, z + 2, (a, y, c) => (o.get(a, y, c) === 0 && hypot(a - x, c - z) < 2.5 - max(0, y - 5) * 0.16 ? (c === z - k * 2 && y < 3 && abs(a - x) < 2 ? 'magmarock' : o.rnd(a, y, c) < 0.2 ? 'scoria' : 'oldbrick_dark') : undefined));
          o.lamp(x, 2, z - k * 3.4, 12, [1, 0.45, 0.12]);
        } else if (kind === 1) {
          // Gusstiegel an Ketten, darunter die Formen
          for (let y = 9; y < 14; y++) if (o.get(x, y, z) === 0) o.set(x, y, z, 'fence_metal');
          o.box(x - 1, 6, z - 1, x + 1, 8, z + 1, (a, y, c) => (y === 8 && a === x && c === z ? 'magmarock' : abs(a - x) + abs(c - z) < 2 || y > 6 ? 'steel_dark' : undefined));
          o.box(x - 1, 1, z - 1, x + 1, 1, z + 1, (a, y, c) => (a === x && c === z ? 'magmarock' : 'granitebrick'));
          o.lamp(x, 5, z - k * 2, 12, [1, 0.5, 0.15]);
        } else {
          // Ambosse und fertige Klingen
          o.set(x, 1, z, 'dark_oak_log');
          o.box(x - 1, 2, z, x + 1, 2, z, 'steel_dark');
          for (const a of [-2, 2]) if (o.clear(x + a, z + k, 0)) o.box(x + a, 1, z + k, x + a, 3, z + k, 'fence_metal');
        }
      }
    },
    work = (x, kind) => K.room(x, Z, 17, 14, 14, '', { n: 4, deco: hallDeco(kind) }),
    order = K.mix([0, 1, 2]),
    H1 = work(-64, order[0]),
    H2 = work(-26, order[1]),
    H3 = work(12, order[2]),
    kinds = K.mix(['mine', 'armory', 'sleep', 'cells', 'kitchen']),
    gate = K.room(-64, 0, 9, 9, 9, kinds.pop());
  K.way(start, gate, { w: 3 });
  K.way(gate, H1);
  K.way(H1, H2, { w: 4, h: 9, trap: false, lit: false });
  K.way(H2, H3, { w: 4, h: 9, trap: false, lit: false });
  const top = [H1, H2, H3].map((q, i) => {
    const n = K.room(q.x, -75, 11, 9, 10, i === 1 ? 'forge' : kinds.pop());
    K.way(q, n);
    return n;
  });
  const miss = floor(K.v() * 2);
  for (const i of [0, 1]) if (i !== miss) K.way(top[i], top[i + 1]);
  const s = K.room(38, -2, 11, 10, 9, 'vault');
  K.way(start, s, { from: [0, -2] });
  const B = K.boss(56, Z);
  K.way(H3, B, { gate: true, trap: false });
  K.later.push(() => {
    K.rune(H1.x - 14, Z - 9);
    K.rune(H2.x, Z + 9);
    K.rune(H3.x, Z - 9);
    K.rune(top[1].x, top[1].z + 3);
    for (const q of [H1, H2, H3]) for (const d of [-9, 9]) K.trap(q.x + d, Z + sign(d) * 5, 2.2, abs(q.x + d) % 4);
  });
  return start;
}

// ------------------------------------------------------------------ Grab des Sonnenkönigs

/** streng gespiegelte Grabanlage: eine Achse hinab zur Sonne, links und rechts die Kammern des Hofstaats */
function tomb(K) {
  const Z = -32,
    sand = (o, q) => {
      for (const [x, z] of o.edge(q)) if (o.rnd(x, 94, z) < 0.25) o.set(x, 1, z, o.rnd(x, 95, z) < 0.5 ? 'sand' : 'slab_limebrick');
    },
    start = K.room(0, 0, 8, 8, 9, 'plain', { calm: true, e: 7, deco: sand }),
    hall = K.room(0, Z, 24, 14, 15, '', {
      n: 6,
      deco(o, q) {
        // Säulen wie Lotosblüten, Mittelgang aus Marmor, Becken mit Sonnenlicht
        o.box(-2, 0, Z - 14, 2, 0, Z + 14, (x) => (abs(x) === 2 ? 'crystal_amber' : 'marble'));
        for (const x of [-20, -13, -6, 6, 13, 20]) for (const z of [Z - 7, Z + 7]) {
          if (!o.clear(x, z, 1)) continue;
          o.box(x - 2, 1, z - 2, x + 2, 15, z + 2, (X, y, c) => {
            const d = max(abs(X - x), abs(c - z));
            return y === 1 || (y > 11 && y < 15) ? (d <= (y === 1 ? 1 : y - 12) ? (y === 13 ? 'crystal_amber' : 'limebrick') : undefined) : abs(X - x) + abs(c - z) < 2 ? (y % 4 ? 'sandstone' : 'marble') : undefined;
          });
        }
        for (const x of [-10, 0, 10]) o.hang(x, Z, 9, 22);
        sand(o, q);
      },
    });
  K.way(start, hall, { trap: false });
  const grave = (o, q) => {
    // Sarkophag auf Stufen, Wächter aus Stein
    const { x: X, z: C } = q;
    if (o.clear(X, C + 4, 1)) {
      o.box(X - 2, 1, C + 3, X + 2, 1, C + 5, 'slab_limebrick');
      o.box(X - 1, 1, C + 4, X + 1, 1, C + 4, 'marble');
      o.box(X - 1, 2, C + 4, X + 1, 2, C + 4, 'oldgold');
    }
    for (const a of [-1, 1]) {
      const x = X + a * (q.hx - 1);
      for (const z of [C - 4, C + 4]) if (o.clear(x, z, 0)) o.box(x, 1, z, x, 5, z, (i, y) => (y === 5 ? 'crystal_amber' : y === 4 ? 'marble' : 'sandstone'));
    }
    sand(o, q);
  };
  const kinds = K.mix(['study', 'shrine', 'pillars', 'vault']),
    runes = [];
  for (const d of [-1, 1]) {
    const mid = K.room(d * 39, Z, 9, 9, 10, 'plain', { deco: sand }),
      n = K.room(d * 39, -64, 10, 10, 10, '', { n: 3, deco: grave }),
      s = K.room(d * 39, -2, 10, 9, 10, '', { n: 3, deco: grave }),
      out = K.room(d * 68, Z, 10, 12, 10, d < 0 ? kinds[0] : kinds[1]);
    K.way(hall, mid);
    K.way(mid, n);
    K.way(mid, s);
    K.way(mid, out);
    // nur eine der beiden Grabräuberröhren ist noch offen
    if (d === (K.r(9) < 0.5 ? 1 : -1)) K.way(out, n, { turn: 'z' });
    runes.push([n.x, n.z - 4], [s.x, s.z - 3]);
  }
  const B = K.boss(0, -72);
  K.way(hall, B, { gate: true, trap: false });
  K.later.push((o) => {
    for (const q of runes) K.rune(...q);
    for (const q of K.rooms) if (!q.kind && q !== hall) for (const a of [-5, 5]) o.hang(q.x + a, q.z, 7, 17);
    for (const x of [-16, 16]) for (const z of [-3, 3]) K.trap(x, Z + z, 2.2, abs(x + z) % 4);
  });
  return start;
}

// ------------------------------------------------------------------ Gruft des Erzlichs

/** Katakomben: ein Gitter aus Gängen mit Grabnischen, an den Kreuzungen Kammern */
function crypt(K) {
  const start = K.room(0, 0, 8, 8, 9, 'plain', { calm: true }),
    grid = {},
    at = (i, k) => grid[`${i},${k}`],
    X = [-78, -52, -26, 0, 26, 52, 78],
    Zs = [-27, -53, -79],
    kinds = K.mix(['graves', 'shrine', 'graves', 'cells', 'pillars', 'study', 'graves', 'ruin', 'pool', 'graves', 'well']),
    runeAt = ['0,0', '0,2', '2,2', '6,0'];
  for (let i = 0; i < 7; i++)
    for (let k = 0; k < 3; k++) {
      if (i > 3 && k) continue; // dort liegt der Thronsaal
      const key = `${i},${k}`,
        fixed = runeAt.includes(key) || key === '3,0',
        small = !fixed && K.v() < 0.4;
      grid[key] = small
        ? K.room(X[i], Zs[k], 3, 3, 8, '', { hidden: true })
        : K.room(X[i], Zs[k], 8, 8, 9, key === '6,0' ? 'graves' : kinds.pop() || 'graves', { guard: runeAt.includes(key) });
    }
  const edges = [];
  for (let i = 0; i < 7; i++) for (let k = 0; k < 3; k++) for (const [a, c] of [[1, 0], [0, 1]]) if (at(i, k) && at(i + a, k + c)) edges.push([at(i, k), at(i + a, k + c)]);
  // einige Gänge sind eingestürzt, aber alles bleibt erreichbar
  const whole = (l) => {
    const seen = new Set([at(3, 0)]);
    for (const q of seen) for (const [a, b] of l) if (a === q) seen.add(b);
    else if (b === q) seen.add(a);
    return seen.size === Object.keys(grid).length;
  };
  let open = edges,
    gone = 0;
  for (const e of K.mix(edges)) {
    if (gone > 4) break;
    const rest = open.filter((q) => q !== e);
    if (e.every((q) => q.x === 0) || !whole(rest)) continue;
    open = rest;
    gone++;
  }
  K.way(start, at(3, 0));
  for (const [a, b] of open) K.way(a, b, { niche: true });
  const ante = K.room(20, -66, 9, 9, 14, 'shrine', { n: 2 }),
    B = K.boss(57, -66);
  K.way(at(3, 2), ante, { via: [[0, -66]], trap: false });
  K.way(ante, B, { gate: true, trap: false });
  K.later.push((o) => {
    for (const key of runeAt) {
      const q = at(...key.split(',').map(Number));
      K.rune(q.x, q.z);
    }
    // Grabnischen in den Wänden der Gänge
    for (const w of K.ways.filter((q) => q.niche)) w.out.forEach((c, i) => {
      if (i % 4 !== 1 || i > w.out.length - 2) return;
      for (const v of [-3, 3]) for (const y of [1, 4]) {
        const [x, z] = [c.x + (c.uz ? v : 0), c.z + (c.ux ? v : 0)],
          free = [0, 1].every((n) => o.get(x + (c.ux ? n : 0), y, z + (c.uz ? n : 0))) && o.get(x - sign(c.uz ? v : 0), 1, z - sign(c.ux ? v : 0)) === 0;
        if (!free) continue;
        for (const n of [0, 1]) for (const h of [0, 1]) {
          const X = x + (c.ux ? n : 0),
            Zz = z + (c.uz ? n : 0),
            [bx, bz] = [X + sign(c.uz ? v : 0), Zz + sign(c.ux ? v : 0)];
          if (o.get(bx, y + h, bz) === undefined) o.set(bx, y + h, bz, o.wall(bx, y, bz));
          o.set(X, y + h, Zz, h ? null : o.rnd(x, y, z) < 0.25 ? 'crystal_teal' : 'slab_stonebrick');
        }
      }
    });
  });
  return start;
}

// ------------------------------------------------------------------ Plattformen und Stege (Tempel der Tiefe, Thron der Leere)

/** Inseln und ihre Verbindungen; jede Insel ist über wenigstens einen Steg zu erreichen */
function islands(K, list, links, extra) {
  return [...links, ...K.mix(extra).slice(0, 2)].map(([a, b]) => [list[a], list[b]]);
}

// ------------------------------------------------------------------ Tempel der Tiefe

function abyss(K) {
  const Z = -44,
    start = K.room(0, 0, 8, 7, 9, 'plain', { calm: true }),
    I = [[0, 24, 5], [-22, 14, 7], [-29, -9, 6], [-9, -18, 7], [3, 1, 9], [22, 15, 6], [33, 0, 7], [19, -18, 6]].map(([x, z, r]) => ({ x, z: Z + z, r })),
    way = islands(K, I, [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [3, 7]], [[4, 5], [7, 6], [1, 4], [4, 7]]);
  const sea = K.room(0, Z, 40, 28, 15, '', {
    at: [I[1], I[2], I[3], I[4], I[5], I[7], I[7], I[3]].map((q, i) => [q.x + (i & 1 ? 2 : -2), q.z + (i & 2 ? 2 : -2)]),
    deco(o) {
      o.lamp(I[4].x, 7, I[4].z, 26, [0.35, 0.8, 1]);
      // Säulentempel auf der größten Insel
      for (const a of [-5, 5]) for (const c of [-5, 5]) if (o.clear(I[4].x + a, I[4].z + c, 0)) o.box(I[4].x + a, 1, I[4].z + c, I[4].x + a, 8, I[4].z + c, (x, y) => (y === 1 || y === 8 ? 'marble' : 'limebrick'));
      o.box(I[4].x - 6, 9, I[4].z - 6, I[4].x + 6, 11, I[4].z + 6, (x, y, z) => (max(abs(x - I[4].x), abs(z - I[4].z)) === 15 - y || (y === 9 && max(abs(x - I[4].x), abs(z - I[4].z)) === 5) ? 'limebrick' : undefined));
      // Korallen auf den Inseln, Wasserfälle an den Wänden
      for (const q of I) for (let n = 0; n < 5; n++) {
        const a = o.rnd(q.x, n, q.z) * 6.28,
          x = round(q.x + cos(a) * (q.r - 1)),
          z = round(q.z + sin(a) * (q.r - 1)),
          h = 1 + floor(o.rnd(x, 1, z) * 3);
        if (!o.clear(x, z, 0) || o.get(x, h + 2, z) !== 0) continue;
        o.box(x, 1, z, x, h, z, 'stem');
        o.box(x - 1, h + 1, z - 1, x + 1, h + 1, z + 1, (X, y, c) => (abs(X - x) + abs(c - z) < 2 && o.get(X, y, c) === 0 ? (n & 1 ? 'cap_pink' : 'cap_teal') : undefined));
      }
      for (const x of [-30, -8, 14, 30]) {
        const z = Z - 28;
        for (let y = 1; y <= 12; y++) for (let i = -2; i <= 2; i++) if (!o.isKept(x + i, z)) {
          o.set(x + i, y, z - 1, 'fence_metal');
          o.set(x + i, y, z - 2, 'water');
          if (o.get(x + i, y, z - 3) === undefined) o.set(x + i, y, z - 3, o.wall(x + i, y, z - 3));
        }
        o.lamp(x, 4, z + 2, 17, [0.3, 0.7, 1]);
      }
      for (const q of I) o.lamp(q.x, 6, q.z, 16, [0.3, 0.75, 1]);
    },
  });
  K.carveLate = (o) => {
    K.water = BLOCK_BY_KEY.water.id;
    o.box(-41, -4, Z - 29, 41, 0, Z + 29, (x, y, z) => (y === -4 || abs(x) === 41 || abs(z - Z) === 29 ? (o.get(x, y, z) === 0 ? undefined : 'cryoslate') : 'water'));
    for (const q of I) o.box(q.x - q.r, -4, q.z - q.r, q.x + q.r, 0, q.z + q.r, (x, y, z) => (abs(x) <= 40 && abs(z - Z) <= 28 && hypot(x - q.x, z - q.z) <= q.r + 0.3 - (y < 0 ? 0.5 * y : 0) * -1 ? (y ? 'cryoslate' : o.rnd(x, 0, z) < 0.25 ? 'limebrick' : 'limestone') : undefined));
    for (const [a, b] of way) K.deck(a.x, a.z, 0, b.x, b.z, 0, 1.7, 'limebrick', 'slab_limebrick');
    for (const [q, x, z] of piers) K.deck(q.x, q.z, 0, x, z, 0, 2, 'planks_dark', 'slab_planks_dark');
    for (const [, x, z] of piers) for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) if (K.wet(x + a, 0, z + c)) o.set(x + a, 0, z + c, 'planks_dark');
  };
  const piers = [[I[0], 0, Z + 28], [I[6], 40, Z]],
    side = (x, z, kind, [px, pz], isle) => {
      const q = K.room(x, z, 9, kind === 'vault' ? 8 : 9, 9, kind);
      K.way(sea, q, { from: [px, pz], to: px === x ? [x, z] : [x, z] });
      piers.push([isle, px, pz]);
      return q;
    },
    kinds = K.mix(['grotto', 'shrine', 'pillars', 'graves', 'study']);
  K.way(start, sea, { to: [0, Z + 25], trap: false });
  const a = side(-54, Z + 12, kinds[0], [-38, Z + 12], I[1]),
    b = side(-54, Z - 14, kinds[1], [-38, Z - 14], I[2]);
  side(-16, -84, kinds[2], [-16, Z - 26], I[3]);
  side(20, -84, kinds[3], [20, Z - 26], I[7]);
  K.way(K.v() < 0.5 ? a : b, K.room(-80, Z + (K.v() < 0.5 ? 8 : -10), 9, 9, 9, 'vault'), { turn: 'x' });
  const B = K.boss(63, Z);
  K.way(sea, B, { from: [37, Z], to: [63, Z], gate: true, trap: false });
  K.later.push(() => {
    for (const i of [1, 3, 5, 4]) K.rune(I[i].x, I[i].z);
    for (const q of [I[2], I[7]]) K.trap(q.x, q.z, 2.3, q.r, 4.6);
  });
  return start;
}

// ------------------------------------------------------------------ Sturmfeste

/** ein runder Gang um die Kampfbühne; durch hohe Gitterfenster sieht man hinein */
function storm(K) {
  const Z = -46,
    R = 33,
    start = K.room(0, 0, 8, 7, 9, 'plain', { calm: true }),
    near = (x, z) => hypot(x, z - Z),
    B = K.boss(0, Z, { round: true, h: 19 }),
    N = K.room(0, Z - 32, 11, 7, 14, 'plain', { n: 2 }),
    kinds = K.mix(['study', 'armory', 'cells', 'shrine', 'pillars']),
    coil = (o, q) => {
      // Spule mit Kristall, Blitzadern im Boden
      for (const [a, c] of [[-5, -4], [5, 4], [5, -4], [-5, 4]]) if (o.clear(q.x + a, q.z + c, 1)) {
        o.box(q.x + a - 1, 1, q.z + c - 1, q.x + a + 1, 6, q.z + c + 1, (x, y, z) => (y % 3 === 1 || (x === q.x + a && z === q.z + c) ? 'steel_dark' : undefined));
        o.set(q.x + a, 7, q.z + c, 'crystal_blue');
        o.lamp(q.x + a, 8, q.z + c, 13);
      }
      for (let d = 1; d < 8; d++) for (const s of [-1, 1]) o.set(q.x + s * d, 0, q.z + ((d >> 1) & 1 ? 1 : 0), 'lumenrock');
    },
    out = [[37, -9], [-37, -9], [39, -81], [-39, -81]].map(([x, z]) => K.room(x, z, 8, 8, 10, '', { n: 3, deco: coil })),
    wings = [-1, 1].map((d) => K.room(d * 52, Z, 11, 10, 10, kinds.pop()));
  K.carveLate = (o) => {
    for (let x = -R - 5; x <= R + 5; x++)
      for (let z = Z - R - 5; z <= Z + R + 5; z++) {
        const d = abs(near(x, z) - R);
        if (d > 4.5) continue;
        for (let y = -1; y <= 11; y++) {
          if (o.get(x, y, z) === 0) continue;
          if (d < 3.5 && y > 0 && y <= 10) o.set(x, y, z, null);
          else o.set(x, y, z, y <= 0 ? o.mix(o.t.floor, x, y, z) : o.wall(x, y, z));
        }
      }
    // Gitterfenster zur Bühne, Spitzbögen an der Decke
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 2 * PI + PI / 16;
      if (abs(sin(a) + 1) < 0.2) continue;
      for (let d = 18; d <= R - 3; d += 0.5) for (const w of [-1.2, -0.6, 0, 0.6, 1.2]) for (let y = 4; y <= 8; y++) {
        const x = round(cos(a + w / d) * d),
          z = Z + round(sin(a + w / d) * d);
        if (o.get(x, y, z) !== 0) o.set(x, y, z, d < 20.5 ? 'fence_metal' : null);
      }
      for (const d of [-3, 3]) {
        const x = round(cos(a + 0.19) * (R + d)),
          z = Z + round(sin(a + 0.19) * (R + d));
        if (o.get(x, 1, z) === 0) o.box(x, 1, z, x, 10, z, (i, y) => (y % 4 === 0 ? 'crystal_blue' : 'steel_dark'));
      }
      o.lamp(cos(a) * R, 5, Z + sin(a) * R, 16);
    }
    for (let k = 0; k < 120; k++) {
      const a = (k / 120) * 2 * PI,
        r = R + ((k >> 1) & 1 ? 1 : -1) * 0.7;
      o.set(round(cos(a) * r), 0, Z + round(sin(a) * r), 'lumenrock');
    }
    for (const q of [...out, ...wings]) {
      const a = atan2(q.z - Z, q.x),
        len = hypot(q.x, q.z - Z);
      for (let d = R; d < len; d++) {
        const x = round(cos(a) * d),
          z = Z + round(sin(a) * d);
        o.hollow(x - 3, z - 3, x + 3, z + 3, (i, c) => (hypot(i - x, c - z) < 2.9 ? 7 : 0));
        o.keep(x - 2, z - 2, x + 2, z + 2);
      }
      q.doors.push([round(cos(a) * (R + 6)), Z + round(sin(a) * (R + 6))]);
    }
    o.carve(-2, Z + R, 2, -7, 7);
    o.keep(-3, -12, 3, -5);
    start.doors.push([0, -7]);
  };
  K.way(N, B, { gate: true, trap: false });
  // ein Flügel hat noch eine Kammer dahinter
  const w = K.pick(wings);
  K.way(w, K.room(w.x + sign(w.x) * 27, Z, 9, 9, 9, 'vault'));
  K.later.push(() => {
    out.forEach((q) => K.rune(q.x, q.z + 4));
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 2 * PI + 0.9;
      K.put(round(cos(a) * R), Z + round(sin(a) * R), 0, k === 4 ? 1 : 0);
      K.trap(round(cos(a + 0.35) * R), Z + round(sin(a + 0.35) * R), 2.1, k * 0.45, 3.6);
    }
  });
  return start;
}

// ------------------------------------------------------------------ Thron der Leere

/** Inseln über einem leuchtenden Abgrund; wer hinunterfällt, findet über zwei Treppen zurück */
function voidHall(K) {
  const Z = -46,
    LOW = 7,
    start = K.room(0, 0, 8, 7, 9, 'plain', { calm: true }),
    I = [[0, 28, 6, 0], [-20, 18, 7, 1], [-33, -4, 6, 0], [-15, -20, 8, 2], [-2, 2, 7, 3], [19, 15, 6, 1], [15, -18, 7, 1], [35, 0, 7, 0]].map(([x, z, r, e]) => ({ x, z: Z + z, r, e })),
    way = islands(K, I, [[0, 1], [1, 2], [2, 3], [3, 6], [6, 7], [0, 5]], [[5, 7], [1, 4], [4, 5], [3, 4], [4, 6]]),
    piers = [[I[0], 0, Z + 34], [I[7], 42, Z]];
  K.low = -LOW;
  const sea = K.room(0, Z, 42, 34, 20, '', {
    at: [...[I[1], I[2], I[3], I[4], I[5], I[6], I[3]].map((q, i) => [q.x + (i & 1 ? 2 : -2), q.z + (i & 2 ? 2 : -2), q.e]), [-24, Z + 2, -LOW], [22, Z + 4, -LOW], [6, Z - 20, -LOW]],
    deco(o) {
      // oben schweben Felsen, unten wachsen Kristalle
      for (const [x, z, y, r] of [[-26, -18, 16, 4], [12, 6, 17, 4], [-8, 20, 15, 3], [28, -16, 16, 4], [-34, 16, 15, 3], [2, -26, 15, 3]]) {
        o.box(x - r, y - r, Z + z - r, x + r, y, Z + z + r, (X, Y, c) => (o.get(X, Y, c) === 0 && hypot(X - x, c - Z - z) + (y - Y) * 1.1 <= r - o.rnd(X, Y, c) * 0.8 ? (o.rnd(X, 3, c) < 0.25 ? 'obsidian' : 'voidstone') : undefined));
        if (o.get(x, y - r - 1, Z + z) === 0) o.set(x, y - r - 1, Z + z, 'crystal_violet');
      }
      const p = o.on(-LOW);
      for (let n = 0; n < 46; n++) {
        const x = round((o.rnd(n, 1, Z) - 0.5) * 78),
          z = Z + round((o.rnd(Z, 2, n) - 0.5) * 62);
        if (!p.clear(x, z, 1)) continue;
        p.box(x - 1, 1, z - 1, x + 1, 4, z + 1, (X, y, c) => ((abs(X - x) + abs(c - z)) * 2 + y <= 2 + (n % 3) ? 'crystal_violet' : undefined));
        if (n % 3 === 0) p.lamp(x, 3, z, 15, [0.7, 0.3, 1]);
      }
      for (const q of I) o.lamp(q.x, q.e + 6, q.z, 18, [0.75, 0.5, 1]);
    },
  });
  K.carveLate = (o) => {
    o.box(-43, -LOW - 2, Z - 35, 43, 0, Z + 35, (x, y, z) => {
      const edge = abs(x) === 43 || abs(z - Z) === 35;
      if (o.get(x, y, z) === 0) return undefined;
      if (edge || y < -LOW) return o.wall(x, y, z);
      if (y > -LOW) return null;
      // glühende Risse drehen sich zur Mitte
      const d = hypot(x, z - Z),
        turn = (((atan2(z - Z, x) + d * 0.09) % (PI / 3)) + PI / 3) % (PI / 3);
      return d > 4 && turn < 3 / d + 0.06 ? 'crystal_violet' : 'voidstone';
    });
    for (const q of I) o.box(q.x - q.r, q.e - q.r, q.z - q.r, q.x + q.r, q.e, q.z + q.r, (x, y, z) => (abs(x) <= 42 && y > -LOW + 1 && hypot(x - q.x, z - q.z) + (q.e - y) * 1.25 <= q.r + 0.3 - (y < q.e ? o.rnd(x, y, z) : 0) ? (y === q.e && hypot(x - q.x, z - q.z) > q.r - 1 ? 'obsidian' : o.rnd(x, y, z) < 0.2 ? 'obsidian' : 'voidstone') : undefined));
    for (const [a, b] of way) K.deck(a.x, a.z, a.e, b.x, b.z, b.e, 1.7, 'lightbridge', 'slab_granitebrick');
    for (const [q, x, z] of piers) {
      K.deck(q.x, q.z, q.e, x, z, 0, 2, 'lightbridge', 'slab_granitebrick');
      for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) if (abs(x + a) <= 42 && abs(z + c - Z) <= 34 && !o.get(x + a, 0, z + c)) o.set(x + a, 0, z + c, 'obsidian');
    }
    // zwei Treppen aus dem Abgrund, an der Südwand
    for (const d of [-1, 1]) for (let i = 0; i <= LOW; i++) for (let w = 0; w < 3; w++) {
      const x = d * (20 - i),
        z = Z + 34 - w;
      if (i === LOW) {
        for (let k = d * 13; abs(k) > 2; k -= d) if (!o.get(k, 0, z)) o.set(k, 0, z, 'obsidian');
        continue;
      }
      for (let y = -LOW + 1; y < -LOW + 1 + i; y++) o.set(x, y, z, 'obsidian');
      o.stair(x, -LOW + 1 + i, z, 'stonebrick', -d, 0);
    }
  };
  K.way(start, sea, { to: [0, Z + 31], trap: false });
  const kinds = K.mix(['shrine', 'graves', 'pillars', 'study', 'ruin']),
    side = (x, z, from, isle, k) => {
      const q = K.room(x, z, 9, 9, 9, k);
      K.way(sea, q, { from, to: from[0] === x ? [x, z] : [x, from[1]] });
      piers.push([isle, ...from]);
      return q;
    },
    a = side(-58, Z + 18, [-40, Z + 18], I[1], kinds[0]),
    b = side(-58, Z - 12, [-40, Z - 12], I[2], kinds[1]);
  side(30, 4, [30, Z + 32], I[5], kinds[2]);
  side(-32, 4, [-32, Z + 32], I[1], kinds[3]);
  K.way(K.v() < 0.5 ? a : b, K.room(-82, Z + 3, 8, 9, 9, 'vault'), { turn: 'x' });
  const B = K.boss(66, Z);
  K.way(sea, B, { from: [39, Z], to: [66, Z], gate: true, trap: false });
  K.later.push(() => {
    for (const i of [2, 3, 4, 5]) K.rune(I[i].x, I[i].z, I[i].e);
    for (const [q, t] of [[I[1], 1], [I[6], 3]]) K.trap(q.x, q.z, 2.3, t, 4, q.e);
    K.find(-36, Z - 30, -LOW, 1, 'obsidian');
  });
  return start;
}

export const DEEP_BLUEPRINTS = { maze, garden, frost, shadow, ember, tomb, crypt, abyss, storm, void: voidHall };
