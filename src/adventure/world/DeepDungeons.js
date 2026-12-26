/**
 * Die vier tiefen Dungeons für hohe Level. Alle haben denselben Weg – Vorraum, Fallengang, große Halle mit vier Runensteinen,
 * Tor, Thronsaal –, aber jede Art eine eigene Halle: Irrgarten, Eispfeiler, Säulenhalle oder Glutbecken. Vom Fallengang und
 * von der Halle gehen vier Nebenräume mit Truhen ab, vom Fallengang führt außerdem eine lose Mauer in eine Geheimkammer.
 * Fallen, Runen und Tor bedient der Host (DeepHost.js).
 */
import { Rooms, BOSS_H, BOSS_HALF, HALL_H } from './Rooms.js';
import { mobBody } from '../Rules.js';

const { abs, max, min, floor, hypot } = Math;

/** Runensteine: Block, Name und Farbe */
export const RUNES = [
  { key: 'crystal_teal', name: 'türkis', color: '#37e0cf' },
  { key: 'crystal_pink', name: 'rosa', color: '#ff6fb5' },
  { key: 'crystal_amber', name: 'gelb', color: '#ffc04a' },
  { key: 'crystal_violet', name: 'violett', color: '#a06bff' },
];
/** Sockel eines Runensteins: aus und berührt */
export const RUNE_BASE = ['obsidian', 'glowrock'];

export const DEEP = [
  { key: 'maze', name: 'Labyrinth des Minotaurus', from: 23, deep: true, mobs: ['minotaur', 'scorpion', 'lizard', 'bandit'], boss: 'minotaur', bossName: 'Minotaurenfürst', kinds: ['store', 'cells', 'pool', 'pillars'], crystal: 'crystal_amber', trap: 'spike', gate: 'fence_metal', secret: 'limestone', light: [1, 0.74, 0.42], wall: ['sandstone', 'limebrick'], floor: ['limestone', 'sandstone'], props: ['hay', 'barrel', 'crate'] },
  { key: 'frost', name: 'Eiskrypta', from: 31, deep: true, mobs: ['kobold', 'kobold', 'icegiant', 'phantom'], boss: 'icegiant', bossName: 'Eisfürst', kinds: ['grotto', 'shrine', 'pillars', 'store'], crystal: 'crystal_blue', trap: 'ice', gate: 'hpice', secret: 'snow', light: [0.55, 0.82, 1], wall: ['blueice', 'ice'], floor: ['snow', 'permafrost'], props: ['frostcrystal', 'snow', 'crystal_blue'] },
  { key: 'shadow', name: 'Schattenfestung', from: 37, deep: true, mobs: ['knight', 'phantom', 'orc', 'shaman'], boss: 'knight', bossName: 'Schattenfürst', kinds: ['cells', 'shrine', 'pillars', 'store'], crystal: 'crystal_violet', glow: [0.7, 0.45, 1], trap: 'dark', gate: 'fence_metal', secret: 'basalt', light: [0.72, 0.5, 1], wall: ['basalt', 'deepstone'], floor: ['deepstone', 'basalt'], props: ['crystal_violet', 'steel_dark', 'barrel'] },
  { key: 'ember', name: 'Glutschmiede', from: 44, deep: true, mobs: ['flame', 'demon', 'orc', 'lizard'], boss: 'demon', bossName: 'Dämonenfürst', kinds: ['mine', 'store', 'cells', 'pillars'], crystal: 'crystal_amber', glow: [1, 0.5, 0.2], ore: ['iron', 'gold'], trap: 'fire', gate: 'steel_dark', secret: 'scoria', light: [1, 0.45, 0.18], wall: ['scoria', 'basalt'], floor: ['basalt', 'granite'], props: ['steel_dark', 'coal', 'barrel'] },
];
export const DEEP_F = -36; // Boden

/** Halle C mit Mitte (CX, CZ); Gitter des Irrgartens: 7×7 Kammern, je fünf Blöcke breit. D: Thronsaal */
const CX = 32,
  CZ = -34,
  C = { x0: CX - 21, z0: CZ - 21, x1: CX + 21, z1: CZ + 21 },
  D = { x: -15, z: CZ },
  HALL = 14, // Höhe der Halle
  GATE = 10; // x der Wand mit dem Tor

/** Irrgarten: offene Wände als Set „x,z,Richtung“; ein paar Wände mehr fehlen, damit es Umwege gibt */
function maze(r) {
  const N = 7,
    open = new Set(),
    seen = new Set(['3,6']),
    todo = [[3, 6]];
  let n = 300;
  while (todo.length) {
    const [x, z] = todo.at(-1),
      next = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, c]) => x + a >= 0 && x + a < N && z + c >= 0 && z + c < N && !seen.has(`${x + a},${z + c}`));
    if (!next.length) {
      todo.pop();
      continue;
    }
    const [a, c] = next[floor(r(n++) * next.length) % next.length];
    open.add(`${min(x, x + a)},${min(z, z + c)},${a ? 'x' : 'z'}`);
    seen.add(`${x + a},${z + c}`);
    todo.push([x + a, z + c]);
  }
  for (let i = 0; i < 9; i++) {
    const x = floor(r(400 + i * 3) * 6),
      z = floor(r(401 + i * 3) * 6);
    open.add(`${x},${z},${r(402 + i * 3) < 0.5 ? 'x' : 'z'}`);
  }
  return open;
}

/**
 * Räume aushöhlen und einrichten.
 * @returns {{ hz: number, furnish: () => object }} hz: halbe Tiefe des Vorraums; furnish erst nach der Treppe aufrufen
 */
export function deepDungeon(b, r, { F, t, level }) {
  const s = b.site,
    o = new Rooms(b, { F, t, m: r(3) < 0.5 ? 1 : -1, light: t.light }),
    { m } = o,
    room = (x, z, hx, hz, h, kind) => ({ x, z, hx, hz, h, kind, cave: kind === 'grotto', doors: [] }),
    K = floor(r(5) * 4),
    kind = (i) => t.kinds[(K + i) % 4],
    entry = room(0, 0, 8, 8, 9, 'plain'),
    trapHall = room(CX, 0, 17, 7, 10, 'traps'),
    hall = room(CX, CZ, 21, 21, HALL, 'hall'),
    throne = room(D.x, D.z, BOSS_HALF, BOSS_HALF, BOSS_H, 'boss'),
    // Nebenräume: am Ende des Fallengangs, östlich und nördlich der Halle, der letzte liegt am weitesten weg
    east = room(65, 0, 9, 9, 9, kind(0)),
    side = room(68, CZ, 9, 11, 10, kind(1)),
    north = room(CX, -69, 11, 8, 10, kind(2)),
    far = room(-15, -69, 9, 8, 9, 'vault'),
    more = [east, side, north, far];
  for (const q of [entry, trapHall, hall, throne, ...more]) o.dig(q);
  const door = (q, x, z) => q.doors.push([x, z]);
  o.link(entry, trapHall);
  o.link(trapHall, hall);
  o.link(trapHall, east);
  door(east, 56, 0);
  o.link(hall, side);
  door(side, 59, CZ);
  o.link(hall, north);
  door(north, CX, -61);
  // Rundweg zwischen den östlichen Räumen; o verschiebt die Tür
  o.carve(64, CZ + 12, 68, -10, HALL_H);
  o.keep(63, -9, 69, -4);
  o.keep(63, CZ + 6, 69, CZ + 11);
  door(east, 66, -9);
  door(side, 66, CZ + 11);
  o.link(far, north);
  door(north, 21, -69);
  door(far, -6, -69);
  o.carve(4, CZ - 2, C.x0, CZ + 2, HALL_H);
  o.keep(-3, CZ - 3, 3, CZ + 3);
  // Geheimkammer
  o.carve(28, 10, 36, 16, 5);
  o.keep(30, 3, 34, 7);

  const furnish = () => {
    const spawns = [],
      traps = [],
      finds = [],
      { set, box, lamp, at } = Object.fromEntries(['set', 'box', 'lamp', 'at'].map((k) => [k, o[k].bind(o)])),
      wall = (x, y, z) => o.wall(x, y, z),
      // ist die Stelle verbaut, rückt der Gegner an die nächste freie
      put = (x, z, k, e = 0) => {
        const q = t.mobs[k % t.mobs.length],
          B = mobBody(q, 1, level + 5),
          rad = B.r + B.len > 0.9 ? 2 : 1;
        for (let d = 0; d < 5; d++)
          for (const [i, n] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]])
            if (o.clear(x + i * d, z + n * d, rad, Math.min(HALL_H, Math.ceil(B.top) + 1), false)) {
              o.taken.push([x + i * d, z + n * d]);
              return spawns.push({ ...at(x + i * d, 1, z + n * d), k: q, e });
            }
        return 0;
      };

    // ---- Vorraum: frei bleibt auch der Gang zur Treppe
    o.keep(m > 0 ? 2 : -6, 3, m > 0 ? 6 : -2, 8);
    o.furnish(entry);

    // ---- Fallengang: sieben Reihen lösen nacheinander aus
    for (const x of [15, 22, 42, 49]) for (const z of [-7, 7]) {
      box(x, 1, z, x, 10, z, t.wall[0]);
      set(x, 5, z - Math.sign(z), 'lantern');
      lamp(x, 5, z - Math.sign(z) * 1.6, 15);
    }
    [18, 22, 26, 30, 35, 39, 43].forEach((x, i) => {
      for (const z of [-5, -1.5, 2, 5].map(Math.floor)) {
        box(x - 1, 0, z - 1, x + 1, 0, z + 1, (X, y, Z) => (X === x && Z === z ? 'steel_dark' : (X + Z) & 1 ? 'obsidian' : undefined));
        traps.push({ ...at(x, 1, z), r: 1.5, at: i * 0.7, every: 5.2 });
      }
    });
    for (const [x, z, k] of [[24, -3, 0], [33, 4, 1], [37, -4, 0], [46, 3, 2]]) put(x, z, k);

    // ---- Geheimkammer hinter einer losen Mauer
    const loose = [];
    for (let y = 1; y <= 2; y++) for (let z = 8; z <= 9; z++) {
      set(CX, y, z, t.secret);
      loose.push([s.x + m * CX, s.y + F + y, s.z + z]);
    }
    box(CX - 1, 1, 16, CX + 1, 1, 16, 'marble');
    set(CX, 2, 16, 'chest');
    for (const x of [28, 36]) set(x, 1, 16, 'treasure');
    set(28, 1, 10, 'barrel');
    o.hang(CX, 13, 4, 10);

    // ---- Halle
    HALLS[t.key]({ r, b: o, set, box, lamp, wall, traps, at, put, t });
    const runes = [[C.x0 + 2, C.z0 + 2], [C.x1 - 2, C.z0 + 2], [C.x1 - 2, C.z1 - 2], [C.x0 + 2, C.z1 - 2]].map(([x, z], i) => {
      set(x, 1, z, RUNE_BASE[0]);
      set(x, 2, z, RUNES[i].key);
      for (let y = 3; y <= 4; y++) set(x, y, z, null);
      const c = RUNES[i].color;
      lamp(x, 3, z, 11, [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255));
      return { ...at(x, 1, z), c: i };
    });
    // Reihenfolge der Runen als Bild über dem Tor, von links nach rechts
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const k = floor(r(60 + i) * (i + 1)) % (i + 1);
      [order[i], order[k]] = [order[k], order[i]];
    }
    box(GATE, 8, CZ - 7, GATE, 12, CZ + 7, (x, y, z) => (y > 8 && y < 12 && abs(z - CZ) < 7 ? 'obsidian' : t.wall[0]));
    order.forEach((c, i) => {
      const z = CZ + m * (i * 3 - 4.5);
      for (const k of [floor(z), floor(z) + 1]) set(GATE, 10, k, RUNES[c].key);
    });
    lamp(C.x0 + 2, 10, CZ, 17, [1, 1, 1]);
    const gate = [];
    for (let y = 1; y <= HALL_H; y++) for (let z = CZ - 2; z <= CZ + 2; z++) {
      set(GATE, y, z, t.gate);
      gate.push([s.x + m * GATE, s.y + F + y, s.z + z]);
    }

    // ---- Nebenräume mit Truhen
    more.forEach((q, i) => {
      const got = o.furnish(q),
        find = got.find || o.nook(q);
      if (find) finds.push(find);
      for (let j = 0; j < 3; j++) put(q.x + [0, -4, 4][j], q.z + [4, -3, -2][j], K + i + j, q === far && !j ? 1 : 0);
    });

    // ---- Thronsaal: Säulenreihen, Podest mit Thron und Truhe
    const cx = D.x,
      cz = D.z;
    for (const x of [cx - 13, cx - 4.5, cx + 4.5, cx + 13].map(Math.round)) for (const z of [cz - 14, cz + 14]) {
      box(x - 1, 1, z - 1, x + 1, BOSS_H, z + 1, (X, y, Z) => (y < 3 || y > BOSS_H - 2 ? t.wall[0] : X === x || Z === z ? wall(X, y, Z) : undefined));
      const q = z - Math.sign(z - cz) * 2;
      set(x, 6, q, 'lantern');
      lamp(x, 6, q, 20);
    }
    for (const i of [-1, 1]) for (const k of [-1, 1]) o.hang(cx + i * 7, cz + k * 6, 10, 22);
    const X = cx - BOSS_HALF; // Wand hinter dem Thron
    box(X, 1, cz - 6, X + 4, 1, cz + 6, t.wall[0]);
    box(X + 5, 1, cz - 3, X + 5, 1, cz + 3, 'slab_granitebrick');
    box(X, 2, cz - 3, X + 1, 10, cz + 3, (x, y, z) => (x === X ? (abs(z - cz) + y < 12 ? 'obsidian' : undefined) : abs(z - cz) === 3 && y < 6 ? 'obsidian' : undefined));
    set(X + 1, 2, cz, 'chest');
    lamp(X + 2, 5, cz, 14, [1, 0.8, 0.4]);
    THRONES[t.key]({ b: o, set, box, lamp, cx, cz, X, t });
    b.seal(t.wall[0]);

    return {
      boss: { ...at(cx - 3, 1, cz), k: t.boss, name: t.bossName, den: { ...at(cx, 1, cz), h: BOSS_HALF } },
      chest: at(X + 1, 2, cz),
      spawns,
      finds,
      deep: {
        trap: t.trap,
        traps,
        runes,
        order,
        gate,
        gateBlock: t.gate,
        gateAt: at(GATE, 1, CZ),
        loose,
        looseBlock: t.secret,
        looseAt: { ...at(CX, 1, 6), dx: 0, dz: 1 },
        hoard: at(CX, 2, 16),
      },
      rooms: [entry, trapHall, hall, throne, ...more].map((q) => ({ ...at(q.x, 1, q.z), hx: q.hx, hz: q.hz, h: q.h, kind: q.kind })),
      level,
    };
  };
  return { hz: 8, furnish };
}

// ------------------------------------------------------------------ Hallen

const HALLS = {
  /** Irrgarten: sechs Blöcke hohe Mauern unter einer weit höheren Decke */
  maze({ r, b, set, box, lamp, wall, traps, at, put }) {
    const open = maze(r);
    box(C.x0, 1, C.z0, C.x1, 6, C.z1, (x, y, z) => {
      const i = x - C.x0,
        k = z - C.z0,
        ex = i % 6 === 0,
        ez = k % 6 === 0,
        cx = floor(i / 6),
        cz = floor(k / 6);
      if (!ex && !ez) return undefined;
      // außen: Eingänge vom Fallengang und von den Nebenräumen, Durchgang zum Tor
      if (((k === 42 || !k) && abs(x - CX) < 3) || ((i === 0 || i === 42) && abs(z - CZ) < 3)) return undefined;
      if (ex && !ez && i > 0 && i < 42 && open.has(`${cx - 1},${cz},x`)) return undefined;
      if (ez && !ex && k > 0 && k < 42 && open.has(`${cx},${cz - 1},z`)) return undefined;
      return y === 6 ? 'limebrick' : wall(x, y, z);
    });
    for (let i = 0; i < 7; i++)
      for (let k = 0; k < 7; k++) {
        const x = C.x0 + 3 + i * 6,
          z = C.z0 + 3 + k * 6,
          q = b.rnd(x, 7, z);
        if ((i + k) % 2 === 0) b.hang(x, z, 8, 15);
        if (q < 0.16 && (i || k)) traps.push({ ...at(x, 1, z), r: 2, at: q * 30, every: 4.2 });
        else if (q > 0.86) box(x, 0, z, x, 0, z, 'hay');
      }
    const cell = (i, k) => [C.x0 + 3 + i * 6, C.z0 + 3 + k * 6];
    for (const [i, x, z] of [[0, 1, 3], [1, 4, 5], [2, 5, 2], [3, 2, 1], [1, 6, 4], [2, 0, 5], [0, 4, 0], [3, 1, 6], [1, 3, 3]]) put(...cell(x, z), i, i === 3 ? 1 : 0);
  },

  /** Eishalle: gewaltige Pfeiler, gefrorener See in der Mitte, Zapfen an der Decke */
  frost({ b, set, box, lamp, put }) {
    box(C.x0, 0, C.z0, C.x1, 0, C.z1, (x, y, z) => (hypot(x - CX, z - CZ) < 14 + b.rnd(x, 0, z) ? 'ice' : undefined));
    for (const [x, z] of [[-11, -11], [11, -11], [-11, 11], [11, 11]].map(([i, k]) => [CX + i, CZ + k])) {
      box(x - 3, 1, z - 3, x + 3, HALL, z + 3, (X, y, Z) => {
        const d = hypot(X - x, Z - z),
          w = 1.6 + abs(y - 7.5) * 0.22;
        return d <= w + 0.35 ? (b.rnd(X, y, Z) < 0.2 ? 'hpice' : 'blueice') : undefined;
      });
      lamp(x - Math.sign(x - CX) * 4, 5, z - Math.sign(z - CZ) * 4, 18);
    }
    for (let x = C.x0 + 1; x < C.x1; x++) for (let z = C.z0 + 1; z < C.z1; z++) {
      const q = b.rnd(x, 9, z);
      // vor dem Bild über dem Tor bleibt die Decke frei
      if (q < 0.09 && (x > C.x0 + 8 || abs(z - CZ) > 9)) for (let y = HALL; y > HALL - 1 - q * 45; y--) set(x, y, z, y < HALL - 1 ? 'frostcrystal' : 'ice');
    }
    // Eiskristall über dem See
    for (let y = 0; y < 7; y++) box(CX - 3, 7 + y, CZ - 3, CX + 3, 7 + y, CZ + 3, (X, Y, Z) => (abs(X - CX) + abs(Z - CZ) <= [0, 1, 2, 3, 2, 1, 0][y] ? 'crystal_blue' : undefined));
    lamp(CX, 7, CZ, 26, [0.4, 0.75, 1]);
    for (const [x, z] of [[C.x0 + 5, CZ], [C.x1 - 5, CZ], [CX, C.z0 + 5], [CX, C.z1 - 5]]) lamp(x, 5, z, 18);
    for (const [i, x, z, e] of [[0, -5, 5, 0], [1, 5, 4, 0], [2, 0, -6, 0], [0, 15, -4, 0], [3, -15, -6, 1], [1, 2, -16, 0], [2, 16, 6, 0], [0, -4, 16, 0]]) put(CX + x, CZ + z, i, e);
  },

  /** Säulenhalle: roter Teppich, Banner und violette Kristallleuchter */
  shadow({ b, set, box, lamp, wall, put }) {
    box(CX - 1, 0, C.z0 + 5, CX + 1, 0, C.z1, 'cloth_red');
    box(C.x0, 0, CZ - 1, CX - 1, 0, CZ + 1, 'cloth_red');
    for (const x of [-16, -8, 8, 16].map((i) => CX + i)) for (const z of [-16, -8, 8, 16].map((i) => CZ + i)) {
      box(x - 1, 1, z - 1, x + 1, HALL, z + 1, (X, y, Z) => {
        const corner = X !== x && Z !== z;
        return y === 1 || y === HALL ? 'steel_dark' : corner ? undefined : wall(X, y, Z);
      });
      if (abs(x - CX) === 8) for (let y = 5; y <= 11; y++) set(x + 2 * Math.sign(CX - x), y, z, 'cloth_red');
    }
    for (const [x, z] of [[0, -12], [0, 12], [-12, 0], [12, 0], [0, 0]].map(([i, k]) => [CX + i, CZ + k])) {
      for (let y = 11; y <= HALL; y++) set(x, y, z, 'fence_metal');
      box(x - 2, 8, z - 2, x + 2, 10, z + 2, (X, y, Z) => (abs(X - x) + abs(Z - z) <= y - 8 ? 'crystal_violet' : undefined));
      lamp(x, 7.5, z, 21);
    }
    // Altäre in den Ecken neben den Säulen
    for (const x of [CX - 12, CX + 12]) {
      box(x - 2, 1, C.z0, x + 2, 1, C.z0 + 2, 'obsidian');
      box(x, 2, C.z0, x, 5, C.z0, 'crystal_violet');
    }
    for (const [i, x, z, e] of [[0, 0, -6, 0], [0, -12, 4, 0], [1, 12, 4, 0], [2, 18, -12, 1], [3, -18, -12, 0], [0, 12, -13, 0], [1, -4, 12, 0], [2, -12, -4, 0]]) put(CX + x, CZ + z, i, e);
    b.lamp(C.x0 + 5, 6, CZ, 14);
  },

  /** Glutbecken: Stege aus Basalt über glühendem Grund, Lava stürzt hinter Gittern herab */
  ember({ b, set, box, lamp, traps, at, put }) {
    const far = (x, z) => max(abs(x - CX), abs(z - CZ)),
      path = (x, z) => abs(x - CX) <= 3 || abs(z - CZ) <= 3 || far(x, z) >= 16 || far(x, z) <= 6;
    box(C.x0, 0, C.z0, C.x1, 0, C.z1, (x, y, z) => (path(x, z) ? undefined : null));
    box(C.x0, -1, C.z0, C.x1, -1, C.z1, (x, y, z) => (path(x, z) ? undefined : b.rnd(x, 4, z) < 0.6 ? 'magmarock' : 'embermantle'));
    for (const x of [CX - 11, CX + 11]) for (const z of [CZ - 11, CZ + 11]) {
      box(x - 2, -1, z - 2, x + 2, HALL, z + 2, (X, y, Z) => (hypot(X - x, Z - z) < 2.3 ? (b.rnd(X, y, Z) < 0.22 ? 'magmarock' : 'basalt') : undefined));
      lamp(x + 3 * Math.sign(CX - x), 2, z + 3 * Math.sign(CZ - z), 20, [1, 0.4, 0.12]);
    }
    // Lavafälle in den Wänden
    for (const [x, z, dx, dz] of [[C.x1, CZ - 11, 1, 0], [C.x1, CZ + 11, 1, 0], [CX - 11, C.z0, 0, -1], [CX + 11, C.z0, 0, -1]]) {
      for (let y = 1; y <= 11; y++) for (let i = -2; i <= 2; i++) {
        const X = x + dx + (dz ? i : 0),
          Z = z + dz + (dx ? i : 0);
        set(X, y, Z, 'fence_metal');
        set(X + dx, y, Z + dz, 'lava');
      }
      lamp(x - dx, 4, z - dz, 17, [1, 0.42, 0.1]);
    }
    // Amboss und Gussformen in der Mitte
    box(CX - 1, 1, CZ - 1, CX + 1, 1, CZ + 1, 'steel_dark');
    set(CX, 2, CZ, 'steel');
    for (const [x, z] of [[0, 13], [0, -13], [-13, 0], [13, 0]]) traps.push({ ...at(CX + x, 1, CZ + z), r: 2.4, at: (x + z) & 3, every: 4.4 });
    for (const [x, z] of [[-18, -18], [18, 0], [-18, 18], [0, 18]]) b.hang(CX + x, CZ + z, 8, 18);
    for (const [i, x, z, e] of [[0, 4, 4, 1], [1, 0, -5, 0], [2, 18, -14, 0], [3, -18, -14, 0], [0, 18, 13, 0], [2, -5, -3, 0], [1, 0, 18, 0], [0, -18, 6, 0]]) put(CX + x, CZ + z, i, e);
  },
};

// ------------------------------------------------------------------ Thronsäle (X: Wand hinter dem Thron)

const THRONES = {
  maze({ b, box, cx, cz, X }) {
    // Kampfsand mit Steinkreis
    box(cx - 13, 0, cz - 13, cx + 13, 0, cz + 13, (x, y, z) => (hypot(x - cx, z - cz) < 11.5 ? (b.rnd(x, 0, z) < 0.2 ? 'gravel' : 'sand') : hypot(x - cx, z - cz) < 12.5 ? 'limebrick' : undefined));
    // Hörner über dem Thron
    for (const k of [-1, 1]) for (const [y, z] of [[10, 1], [10, 2], [11, 3], [11, 4], [12, 5], [13, 5], [14, 4]]) box(X, y, cz + k * z, X, y, cz + k * z, 'marble');
  },
  frost({ b, set, box, cx, cz, X }) {
    box(cx - 13, 0, cz - 13, cx + 13, 0, cz + 13, (x, y, z) => (hypot(x - cx, z - cz) < 11 + b.rnd(x, 1, z) * 1.5 ? 'blueice' : undefined));
    for (const [z, h] of [[-6, 7], [-5, 9], [-4, 11], [4, 11], [5, 9], [6, 7]]) for (let y = 2; y <= h + 1; y++) set(X, y, cz + z, y > h ? 'crystal_blue' : 'hpice');
  },
  shadow({ set, box, lamp, cz, X }) {
    box(X + 5, 0, cz - 1, 3, 0, cz + 1, 'cloth_red');
    for (const z of [-6, 6]) for (let y = 3; y <= 13; y++) for (const k of [0, 1, 2]) set(X, y, cz + z + k * Math.sign(z), 'cloth_red');
    for (const y of [11, 12, 13]) set(X, y, cz, 'crystal_violet');
    lamp(X + 3, 11, cz, 20);
  },
  ember({ b, set, box, lamp, cx, cz, X }) {
    // glühender Ring um den Kampfplatz, dahinter Lava hinter Gittern
    box(cx - 13, 0, cz - 13, cx + 13, 0, cz + 13, (x, y, z) => (abs(hypot(x - cx, z - cz) - 11.5) < 0.6 ? 'magmarock' : b.rnd(x, 3, z) < 0.05 ? 'embermantle' : undefined));
    for (const k of [-1, 1]) for (let i = 9; i <= 12; i++) for (let y = 1; y <= 12; y++) {
      set(X - 1, y, cz + k * i, 'fence_metal');
      set(X - 2, y, cz + k * i, 'lava');
    }
    for (const z of [-10, 10]) lamp(X + 1, 4, cz + z, 19, [1, 0.42, 0.1]);
  },
};
