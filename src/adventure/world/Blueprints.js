/**
 * Baupläne der gewöhnlichen Dungeons. Jede Art hat ihren eigenen Aufbau: Straße am Kanal, Stern aus Nestern, Lagerhöhle, Wendelgang
 * um einen Schacht, Schlucht, Kampfgrube mit Kaserne und ein Kreuz aus Hallen. Der Seed spiegelt sie, tauscht Räume und öffnet
 * andere Verbindungen, damit auch zwei Dungeons derselben Art nicht gleich sind.
 *
 * Ein Plan meldet beim Baukasten (Kit.js) Räume und Gänge an und gibt seinen ersten Raum zurück. Frei bleiben muss die Treppe:
 * x −4 bis 7, von dort bis z = 40. Alles liegt innerhalb von 92 Feldern um die Mitte.
 */
import { toadstool } from './Rooms.js';

const { abs, max, min, floor, round, hypot, sin, cos, PI } = Math;
const FIRE = [1, 0.5, 0.2];

// ------------------------------------------------------------------ Verfallene Unterstadt

/** Hausfront zur Straße: Fachwerk, erleuchtete Fenster, Vordach. z: Mauer, d: Richtung zur Straße */
function front(o, x, z, d, half) {
  const red = o.rnd(x, 91, z) < 0.5;
  for (let i = -half; i <= half; i++)
    for (let y = 1; y <= 11; y++) {
      const a = abs(i);
      if (o.get(x + i, y, z) === 0 || o.get(x + i, y, z) === undefined) continue;
      const beam = a === half || a === 2 || y === 6 || y === 11,
        pane = (y === 3 || y === 4) && (a === 4 || a === 5) ? 1 : (y === 8 || y === 9) && (a === 0 || a === 4 || a === 5) ? 2 : 0;
      o.set(x + i, y, z, pane ? (o.rnd(x + (i >> 1), pane, z) < 0.7 ? 'glass_yellow' : 'glass_smoke') : beam ? 'dark_oak_log' : o.rnd(x + i, y, z) < 0.13 ? 'oldbrick' : 'plaster');
    }
  for (let i = -2; i <= 2; i++) if (o.get(x + i, 6, z + d) === 0) o.set(x + i, 6, z + d, (i & 1) === (red ? 0 : 1) ? 'cloth_red' : 'cloth_white');
  for (let i = -half; i <= half; i++) if (o.get(x + i, 11, z + d) === 0) o.set(x + i, 11, z + d, 'slab_planks_dark');
  for (const i of [-5, 5]) o.lamp(x + i, 4, z + d * 1.5, 11, [1, 0.78, 0.4]);
}
function slum(K) {
  const L = K.small ? 30 : 43,
    X = K.small ? 0 : -6,
    Z = -30,
    start = K.room(0, 0, 9, 9, 9, 'ruin', { calm: true }),
    doors = [0],
    fronts = [];
  const street = K.room(X, Z, L, 8, 12, '', {
    n: K.small ? 4 : 7,
    deco(o) {
      for (const [x, z, d] of fronts) front(o, x, z, d, 8);
      // Kanal in der Mitte, Brücken vor den Türen
      for (let x = X - L; x <= X + L; x++) {
        const bridge = doors.some((c) => abs(c - x) < 2);
        for (let z = Z - 2; z <= Z + 2; z++) {
          if (abs(z - Z) === 2) o.set(x, 0, z, 'stonebrick');
          else for (let y = -2; y <= 0; y++) o.set(x, y, z, y === -2 ? 'cobble' : !y && bridge ? 'planks_dark' : 'water');
        }
      }
      for (let x = X - L + 7; x < X + L; x += 15) {
        for (let z = Z - 8; z <= Z + 8; z++) if (o.get(x, 10, z) === 0) o.set(x, 10, z, 'fence_metal');
        o.hang(x, Z, 8, 19);
      }
    },
  });
  K.way(start, street, { to: [0, Z] });
  const kinds = K.mix(['kitchen', 'sleep', 'study', 'armory', 'ruin', 'forge', 'sleep', 'kitchen']);
  for (const d of [-1, 1])
    for (let x = X - L + 9; x <= X + L - 7; x += 18) {
      // an der Treppe ist kein Platz, und hier und da fehlt ein Haus
      if (d > 0 && abs(x) < 20) continue;
      fronts.push([x, Z + d * 9, -d]);
      if (!K.small && K.v() < 0.15) continue;
      const h = K.room(x, Z + d * 19, 7, 7, 8, kinds.pop() || 'ruin');
      doors.push(x);
      K.way(street, h, { from: [x, Z], h: 5, trap: false, lit: false });
    }
  const B = K.boss(X + L + 22, Z);
  K.way(street, B, { w: 3, h: 10 });
  const square = K.room(X - L - 13, Z, 9, 9, 10, 'well');
  K.way(street, square);
  if (!K.small) {
    const [a, c] = K.mix(['vault', 'cells']);
    K.way(square, K.room(X - L - 13, Z - 29, 9, 9, 9, a));
    K.way(square, K.room(X - L - 13, Z + 29, 9, 9, 9, c));
  } else K.way(square, K.room(X - L - 13, Z + 29, 9, 9, 9, 'vault'));
  return start;
}

// ------------------------------------------------------------------ Spinnengewölbe

function spider(K) {
  const C = { x: 0, z: -44 },
    start = K.room(0, 0, 9, 9, 9, 'plain', { cave: true, calm: true }),
    hub = K.room(C.x, C.z, 17, 16, 15, '', {
      cave: true,
      n: 3,
      deco(o) {
        // großes Netz unter der Decke: Speichen und Ringe, in der Mitte hängt ein Kokon
        for (let a = 0; a < 12; a++) for (let d = 2; d < 17; d += 0.5) {
          const x = round(C.x + sin((a * PI) / 6) * d),
            z = round(C.z + cos((a * PI) / 6) * d);
          if (o.get(x, 9, z) === 0) o.set(x, 9, z, 'cloth_white');
        }
        for (const r of [4, 8, 12]) for (let a = 0; a < 6.283; a += 0.5 / r) {
          const n = (a / (PI / 6)) % 1,
            d = r - sin(n * PI) * 1.1,
            x = round(C.x + sin(a) * d),
            z = round(C.z + cos(a) * d);
          if (o.get(x, 9, z) === 0) o.set(x, 9, z, 'cloth_white');
        }
        o.box(C.x - 2, 8, C.z - 2, C.x + 2, 12, C.z + 2, (x, y, z) => (hypot(x - C.x, (y - 10) * 0.7, z - C.z) < 2.3 ? 'cloth_white' : undefined));
        o.lamp(C.x, 6, C.z, 24, [0.8, 0.95, 0.7]);
        for (const [x, z] of o.edge(hub)) if (o.rnd(x, 92, z) < 0.2) for (let y = 1; y < 8; y++) if (o.get(x, y, z) === 0) o.set(x, y, z, 'cloth_white');
      },
    });
  K.way(start, hub, { worm: 4 });
  const nest = (x, z, hx, hz, kind) => K.room(x, z, hx, hz, 9 + floor(K.v() * 4), kind, { cave: true }),
    kinds = K.mix(['nest', 'grotto', 'nest', 'fungi', 'pool', 'grotto']),
    spot = { w: [-47, -42, 11, 10], nw: [-35, -79, 10, 9], n: [0, -82, 10, 8], ne: [34, -79, 10, 9], sw: [-42, -9, 11, 9], se: [41, -6, 11, 9] },
    at = {};
  for (const k of Object.keys(spot)) {
    // ein Nest fehlt jedes Mal
    at[k] = nest(...spot[k], kinds.pop());
    K.way(hub, at[k], { worm: 3 + K.v() * 4 });
  }
  const far = nest(-76, -44 + round(K.v() * 24 - 12), 10, 9, 'vault');
  K.way(at.w, far, { worm: 3 });
  for (const [a, b] of K.mix([['nw', 'n'], ['n', 'ne'], ['w', 'nw'], ['sw', 'w']]).slice(0, 2)) K.way(at[a], at[b], { worm: 3 });
  const B = K.boss(64, -43, { cave: true });
  K.way(hub, B, { worm: 5, w: 3, h: 10 });
  return start;
}

// ------------------------------------------------------------------ Goblinlager

const hut = (o, x, z, cloth) => {
  // rundes Zelt auf Pfosten, zur Mitte offen
  for (let y = 1; y <= 6; y++)
    o.box(x - 3, y, z - 3, x + 3, y, z + 3, (X, Y, Z) => {
      const d = hypot(X - x, Z - z),
        r = y < 4 ? 3.2 : 3.2 - (y - 3) * 1.05;
      return d > r || d < r - 1.1 ? undefined : y < 4 ? (abs(X - x) < 2 && Z < z ? undefined : 'hay') : cloth;
    });
  o.set(x, 7, z, 'dark_oak_log');
};
function goblin(K) {
  const start = K.room(0, 50, 9, 8, 9, 'sleep', { calm: true }),
    C = { x: -41, z: 10 },
    camp = K.room(C.x, C.z, 29, 27, 15, '', {
      cave: true,
      n: 8,
      deco(o) {
        // großes Feuer, darum Zelte, Wachturm und Palisade vor dem Weg zum Häuptling
        o.box(C.x - 2, 1, C.z - 2, C.x + 2, 2, C.z + 2, (x, y, z) => (y === 1 ? (hypot(x - C.x, z - C.z) < 2.4 ? 'cobble' : undefined) : hypot(x - C.x, z - C.z) < 1.5 ? 'magmarock' : undefined));
        o.lamp(C.x, 4, C.z, 30, FIRE);
        for (let i = 0, n = 0; i < 60 && n < 8; i++) {
          const a = i * 2.4 + o.rnd(C.x, 1, C.z) * 6,
            r = 9 + o.rnd(C.z, i, C.x) * 14,
            x = round(C.x + sin(a) * r),
            z = round(C.z + cos(a) * r * 0.9);
          // zwischen den Zelten bleibt Platz zum Kämpfen
          if (o.clear(x, z, 4) && [[6, 0], [-6, 0], [0, 6], [0, -6]].every(([i, k]) => o.clear(x + i, z + k, 0, 1, false))) hut(o, x, z, n++ % 3 ? 'cloth_red' : 'cloth_white');
        }
        for (const [x, z] of [[C.x + 17, C.z - 12], [C.x - 17, C.z + 11]]) {
          if (!o.clear(x, z, 3)) continue;
          for (const i of [-2, 2]) for (const k of [-2, 2]) o.box(x + i, 1, z + k, x + i, 6, z + k, 'dark_oak_log');
          o.box(x - 2, 7, z - 2, x + 2, 7, z + 2, 'planks_dark');
          o.box(x - 2, 8, z - 2, x + 2, 8, z + 2, (X, y, Z) => (max(abs(X - x), abs(Z - z)) === 2 ? 'fence_planks_dark' : undefined));
          o.lamp(x, 9, z, 16, FIRE);
          o.set(x, 8, z, 'lantern');
        }
        for (let i = -11; i <= 11; i++) {
          const x = C.x + i,
            z = C.z - 20;
          if (abs(i) > 3 && o.clear(x, z, 0)) o.box(x, 1, z, x, 3 + (i & 1), z, 'dark_oak_log');
        }
        for (const [x, z] of o.edge(camp)) if (o.rnd(x, 93, z) < 0.1) o.set(x, 1, z, 'hay');
      },
    });
  K.way(start, camp, { turn: 'x', from: [0, 50], to: [-30, 10], h: 8 });
  const B = K.boss(-8, -60, { cave: true });
  K.way(camp, B, { turn: 'z', from: [C.x, C.z], w: 3, h: 10 });
  const kinds = K.mix(['camp', 'kitchen', 'armory', 'sleep', 'ruin']),
    hole = (x, z, hx, hz, k) => K.room(x, z, hx, hz, 9, k, { cave: K.v() < 0.5 && k !== 'armory' }),
    west = [hole(-81, 24, 8, 9, kinds.pop()), hole(-81, -4, 8, 9, kinds.pop())];
  K.way(camp, west[0], { from: [C.x, 24] });
  K.way(camp, west[1], { from: [C.x, -4] });
  if (K.v() < 0.6) K.way(west[0], west[1]);
  K.way(camp, K.room(-62, -38, 9, 8, 9, 'vault'), { from: [-62, C.z] });
  // zweiter Weg zum Häuptling: durch den alten Stollen, mit weniger Wachen
  const a = hole(38, 46, 10, 9, 'mine'),
    b = hole(40, 8, 10, 11, kinds.pop()),
    c = hole(38, -32, 11, 10, 'grotto');
  K.way(start, a, { turn: 'x' });
  K.way(a, b);
  K.way(b, c);
  K.way(c, B, { turn: 'z' });
  if (K.v() < 0.5) K.way(a, K.room(74, 44, 8, 8, 9, 'cells'), { turn: 'x' });
  else K.way(b, K.room(74, 10, 9, 9, 9, 'pool'), { turn: 'x' });
  return start;
}

// ------------------------------------------------------------------ Pilzgrotte

/** Wendelgang um den Schacht des Pilzkönigs: oben geht man hinein, unten steht man vor ihm */
function fungus(K) {
  const C = { x: 42, z: -30 },
    R = 29,
    TOP = 16,
    start = K.room(0, 0, 9, 9, 8, 'plain', { cave: true, calm: true, e: TOP }),
    B = K.boss(C.x, C.z, { round: true, h: 24 }),
    lobby = K.room(-2, -30, 9, 9, 8, 'fungi', { cave: true, e: TOP, n: 2 });
  K.way(start, lobby, { worm: 1, w: 2 });
  // Winkel 0: Westen (oben), 1: Süden (unten)
  const A = (u) => PI + u * PI * 1.5,
    E = (u) => TOP - floor(max(0, min(0.999, (u - 0.04) / 0.9)) * (TOP + 1)),
    p = (u, r = R) => [C.x + cos(A(u)) * r, C.z + sin(A(u)) * r],
    U = (x, z) => {
      const a = (Math.atan2(z - C.z, x - C.x) - PI + 4 * PI) % (2 * PI);
      return a / (PI * 1.5);
    };
  const side = [[0.17, 9, 8], [0.36, 10, 9], [0.53, 9, 9], [0.72, 8, 9]].map(([u, hx, hz], i) => {
    const e = E(u),
      [x, z] = p(u, R + 15);
    return { u, q: K.room(round(x), round(z), hx, hz, 9, ['fungi', 'grotto', 'vault', 'pool'][(i + (K.r(7) < 0.5 ? 0 : 2)) % 4], { cave: true, e }) };
  });
  const exit = K.room(C.x, C.z + 46, 10, 9, 9, 'fungi', { cave: true });
  K.carveLate = (o) => {
    for (let x = C.x - R - 5; x <= C.x + R + 5; x++)
      for (let z = C.z - R - 5; z <= C.z + R + 5; z++) {
        const d = hypot(x - C.x, z - C.z),
          u = U(x, z);
        if (abs(d - R) > 4.4 || u > 1.06) continue;
        const e = E(min(1, u)),
          air = abs(d - R) < 3.4 && u <= 1.03;
        for (let y = e - 2; y <= e + 9; y++) {
          if (o.get(x, y, z) === 0) continue;
          if (air && y > e && y <= e + 7) o.set(x, y, z, null);
          else o.set(x, y, z, y <= e ? o.mix(o.t.floor, x, y, z) : o.wall(x, y, z));
        }
        // vor jeder Stufe eine halbe
        if (air && E(min(1, u - 2.2 / (R * PI * 1.5))) > e) o.set(x, e + 1, z, 'slab_stone');
      }
    // Fenster in den Schacht: Man sieht von oben auf den Pilzkönig hinab
    for (let k = 1; k < 9; k++) {
      const u = k / 9 + 0.02,
        e = E(u);
      for (let d = R - 11; d <= R - 3; d += 0.5) for (const w of [-1.4, -0.7, 0, 0.7, 1.4]) for (let y = e + 1; y <= e + 5; y++) {
        const a = A(u) + w / d,
          x = round(C.x + cos(a) * d),
          z = round(C.z + sin(a) * d);
        if (y < e + 3) {
          if (o.get(x, y, z) !== 0) o.set(x, y, z, y === e + 1 ? o.wall(x, y, z) : 'fence_planks_dark');
        } else o.set(x, y, z, null);
      }
      const [lx, lz] = p(u, R + 2);
      o.lamp(lx, e + 4, lz, 15, k & 1 ? [0.35, 0.95, 0.85] : [1, 0.5, 0.75]);
    }
    for (let k = 0; k < 40; k++) {
      const u = k / 40 + 0.01,
        r = R + (k & 1 ? 2.6 : -2.6),
        [x, z] = p(u, r).map(round),
        v = o.on(E(u));
      if (v.get(x, 0, z) && v.get(x, 1, z) === 0 && v.get(x, 2, z) === 0) v.set(x, 1, z, k % 3 ? 'mushroom_red' : 'glowcap');
    }
    for (const { u, q } of side) {
      const v = o.on(q.e),
        n = 15;
      for (let i = 0; i <= n; i++) {
        const [x, z] = p(u, R + 2 + i).map(round);
        v.hollow(x - 3, z - 3, x + 3, z + 3, (a, c) => (hypot(a - x, c - z) < 2.9 ? 7 : 0));
        v.keep(x - 2, z - 2, x + 2, z + 2);
      }
      q.doors.push(p(u, R + 7).map(round));
    }
    // oben hinein, unten nach innen zum Endgegner und nach außen in die letzte Höhle
    o.on(TOP).carve(0, C.z - 2, C.x - R + 1, C.z + 2, 7);
    o.on(TOP).keep(0, C.z - 2, C.x - R + 1, C.z + 2);
    o.carve(C.x - 2, C.z + 12, C.x + 2, C.z + R, 10);
    o.keep(C.x - 3, C.z + 11, C.x + 3, C.z + R);
    o.carve(C.x - 2, C.z + R, C.x + 2, C.z + 46, 7);
    o.keep(C.x - 3, C.z + R, C.x + 3, C.z + 46);
    exit.doors.push([C.x, C.z + 37]);
    lobby.doors.push([7, C.z]);
  };
  K.face = [0, -1];
  // Bewohner auf dem Wendelgang
  K.later.push(() => [0.1, 0.26, 0.45, 0.62, 0.8, 0.93].forEach((u) => K.put(...p(u).map(round), E(u))));
  // hohe Pilze ragen an den Fenstern vorbei
  B.deco = (o) => {
    for (const [a, h] of [[0.6, 15], [2.2, 19], [3.6, 13], [5.1, 17]]) {
      const x = round(C.x + sin(a) * 15),
        z = round(C.z + cos(a) * 15);
      if (o.clear(x, z, 1)) toadstool(o, x, z, h);
    }
  };
  return start;
}

// ------------------------------------------------------------------ Trollschlucht

function troll(K) {
  const j = () => round(K.v() * 8 - 4),
    start = K.room(0, 0, 9, 9, 10, 'plain', { cave: true, calm: true }),
    bend = (x, z, kind) => K.room(x, z, 13, 12, 15, kind, { cave: true, n: 3 }),
    P = [bend(-44, -16, 'camp'), bend(36 + j(), -39, 'grotto'), bend(-41, -62 + (j() >> 1), 'mine')],
    B = K.boss(58, -72, { cave: true }),
    gorge = (a, b, worm) => K.way(a, b, { worm, w: 5, h: 14, brook: true });
  K.way(start, P[0], { worm: 3, w: 3, h: 9 });
  gorge(P[0], P[1], 5);
  gorge(P[1], P[2], 5);
  K.way(P[2], B, { worm: 3, w: 4, h: 12 });
  const cave = (x, z, hx, hz, k, from) => K.way(from, K.room(x, z, hx, hz, 10, k, { cave: k !== 'vault' }), { worm: 2 }),
    kinds = K.mix(['pool', 'camp', 'grotto', 'shrine']);
  cave(-77, -18, 10, 11, kinds[0], P[0]);
  cave(-76, -60, 10, 10, 'vault', P[2]);
  cave(-46, 20, 10, 9, kinds[1], P[0]);
  cave(74, -26, 11, 11, kinds[2], P[1]);
  if (K.v() < 0.65) cave(38, 2, 10, 10, kinds[3], P[1]);
  else K.way(K.rooms.at(-1), K.room(66, 6, 10, 9, 10, kinds[3], { cave: true }), { worm: 2 });
  K.later.push((o) => {
    for (const w of K.ways.filter((q) => q.brook)) {
      // Bach am Grund, darüber umgestürzte Stämme und Hängebrücken
      w.pts.forEach(([x, z], i) => {
        const X = round(x),
          Z = round(z);
        for (const [a, c] of [[0, 0], [1, 0], [0, 1]]) if (o.get(X + a, 1, Z + c) === 0) {
          o.set(X + a, 0, Z + c, i % 9 === 4 ? 'cobble' : 'water');
          o.set(X + a, -1, Z + c, 'gravel');
        }
        if (i % 11 !== 6) return;
        const [p, n] = [w.pts[i - 1], w.pts[i + 1] || w.pts[i]],
          l = hypot(n[0] - p[0], n[1] - p[1]) || 1,
          [ux, uz] = [-(n[1] - p[1]) / l, (n[0] - p[0]) / l];
        for (let d = -7; d <= 7; d += 0.5) for (const s of i % 22 === 6 ? [0] : [-0.6, 0.6]) {
          const a = round(x + ux * d - uz * s),
            c = round(z + uz * d + ux * s),
            y = i % 22 === 6 ? 8 : 9 - (abs(d) < 3 ? 1 : 0);
          if (o.get(a, y, c) === 0) o.set(a, y, c, i % 22 === 6 ? 'dark_oak_log' : 'slab_planks_dark');
        }
      });
    }
  });
  return start;
}

// ------------------------------------------------------------------ Orkhöhlen

function orc(K) {
  const start = K.room(0, 0, 9, 8, 9, 'armory', { calm: true }),
    Z = -41,
    pit = K.room(0, Z, 20, 18, 15, '', {
      oct: true,
      n: 5,
      deco(o) {
        // Kampfgrube: Sand in der Mitte, Ränge ringsum, Banner über den Toren
        o.box(-20, 0, Z - 18, 20, 0, Z + 18, (x, y, z) => {
          const d = hypot(x, (z - Z) * 1.1);
          return o.get(x, 1, z) !== 0 ? undefined : abs(d - 12.5) < 0.7 ? 'steel_dark' : d < 12 ? (o.rnd(x, 0, z) < 0.18 ? 'gravel' : 'sand') : undefined;
        });
        for (let x = -20; x <= 20; x++)
          for (let z = Z - 18; z <= Z + 18; z++) {
            const n = floor((hypot(x, (z - Z) * 1.1) - 13.2) / 1.6);
            if (n < 0 || o.isKept(x, z) || o.get(x, 1, z) !== 0) continue;
            for (let y = 1; y <= min(4, n + 1); y++) o.set(x, y, z, y === n + 1 && o.rnd(x, 1, z) < 0.3 ? 'slab_granitebrick' : 'granitebrick');
          }
        for (const [x, z] of [[-11, Z - 9], [11, Z - 9], [-11, Z + 9], [11, Z + 9]]) o.hang(x, z, 9, 20);
        o.lamp(0, 7, Z, 22, [1, 0.66, 0.4]);
        for (const x of [-7, 7]) for (let y = 7; y < 12; y++) for (const i of [0, 1]) if (o.get(x + i, y, Z - 17) === 0) o.set(x + i, y, Z - 17, 'cloth_red');
      },
    });
  K.way(start, pit);
  const kinds = K.mix(['sleep', 'armory', 'kitchen', 'sleep']),
    hall = K.room(-80, Z, 9, 9, 9, 'vault');
  // Kaserne: ein langer Flur mit Schlafsälen auf beiden Seiten
  K.way(pit, hall);
  for (const x of [-37, -58]) for (const d of [-1, 1]) K.way(pit, K.room(x, Z + d * 15, 9, 8, 8, kinds.pop()), { via: [[x, Z]], h: 6, trap: false, lit: false });
  const cook = K.room(0, -77, 14, 9, 10, 'kitchen');
  K.way(pit, cook);
  K.way(cook, K.room(37, -79, 10, 9, 10, 'forge'), { turn: 'x', to: [37, -77] });
  const jail = K.room(36, -6, 11, 11, 9, 'cells');
  K.way(start, jail, { from: [0, -2], to: [36, -2] });
  if (K.v() < 0.5) K.way(cook, K.room(-38, -79, 10, 9, 9, 'mine'), { to: [-38, -77] });
  else K.way(start, K.room(-36, -2, 10, 9, 9, 'mine'));
  const B = K.boss(62, Z);
  K.way(pit, B, { w: 3, h: 10 });
  K.later.push((o) => {
    // Ehrengang: Banner an beiden Wänden
    for (let x = 25; x < 42; x += 4) for (const z of [Z - 3, Z + 3]) for (let y = 4; y < 9; y++) if (o.get(x, y, z) === 0) o.set(x, y, z, 'cloth_red');
  });
  return start;
}

// ------------------------------------------------------------------ Runenhalle

function rune(K) {
  const Z = -46,
    start = K.room(0, 0, 9, 9, 10, 'pillars', { calm: true }),
    C = K.room(0, Z, 16, 16, 15, '', {
      oct: true,
      n: 3,
      deco(o) {
        // Kristall über einem Stufenpodest, Adern laufen in alle vier Arme
        o.box(-4, 1, Z - 4, 4, 2, Z + 4, (x, y, z) => (abs(x) + abs(z - Z) <= 6 - y * 2 ? 'marble' : undefined));
        for (let y = -4; y <= 4; y++) o.box(-2, 8 + y, Z - 2, 2, 8 + y, Z + 2, (x, Y, z) => (abs(x) + abs(z - Z) <= 2.4 - abs(y) * 0.5 ? 'crystal_blue' : undefined));
        o.lamp(0, 5, Z, 28, [0.5, 0.6, 1]);
        for (let d = 5; d <= 16; d++) for (const [x, z] of [[d, 0], [-d, 0], [0, d], [0, -d]]) o.set(x, 0, Z + z, 'crystal_blue');
        o.box(-15, 0, Z - 15, 15, 0, Z + 15, (x, y, z) => (abs(hypot(x, z - Z) - 10) < 0.5 ? 'crystal_violet' : undefined));
        for (const [x, z] of [[-11, -6], [11, -6], [-11, 6], [11, 6], [-6, -11], [6, -11], [-6, 11], [6, 11]]) if (o.clear(x, Z + z, 1)) o.column(x, Z + z, 15);
      },
    });
  K.way(start, C);
  const kinds = K.mix(['study', 'shrine', 'pool', 'gallery', 'study', 'pillars']),
    arm = (x, z, hx, hz) => K.room(x, z, hx, hz, 13, kinds.pop()),
    E = arm(38, Z, 11, 11),
    W = arm(-38, Z, 11, 11),
    N = arm(0, -80, 12, 9);
  for (const q of [E, W, N]) K.way(C, q);
  const corner = (x, z, k) => K.room(x, z, 9, 9, 10, k),
    ne = corner(38, -80, 'vault'),
    nw = corner(-38, -80, 'shrine'),
    se = corner(38, -10, 'study'),
    sw = corner(-38, -10, 'pillars');
  // der äußere Ring ist nie ganz geschlossen
  const ring = [[E, ne], [W, nw], [N, nw], [N, ne], [E, se], [W, sw], [start, se], [start, sw]],
    gap = floor(K.v() * 4);
  ring.forEach(([a, b], i) => i !== gap && K.way(a, b));
  const B = K.boss(72, Z);
  K.way(E, B, { w: 3, h: 10 });
  K.way(W, K.room(-72, Z, 10, 10, 10, 'shrine'));
  return start;
}

export const BLUEPRINTS = { slum, spider, goblin, fungus, troll, orc, rune };
