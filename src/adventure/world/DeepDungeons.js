/**
 * Die zehn tiefen Dungeons für hohe Level. Alle haben denselben Weg – Vorraum, Fallengang, große Halle mit vier Runensteinen,
 * Tor, Thronsaal –, aber jede Art eine eigene Halle, vom Irrgarten bis zu den schwebenden Felsen der Leere. Vom Fallengang und
 * von der Halle gehen vier Nebenräume mit Truhen ab, vom Fallengang führt außerdem eine lose Mauer in eine Geheimkammer.
 * Fallen, Runen und Tor bedient der Host (DeepHost.js).
 */
import { Rooms, BOSS_H, BOSS_HALF, HALL_H } from './Rooms.js';
import { mobBody } from '../Rules.js';

const { abs, max, min, floor, hypot, atan2, sin, cos, PI } = Math;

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
  { key: 'garden', name: 'Hexengarten', from: 27, since: 16, deep: true, mobs: ['witch', 'horror', 'werewolf', 'fungus'], boss: 'witch', bossName: 'Hexenmutter', kinds: ['fungi', 'shrine', 'store', 'graves'], crystal: 'crystal_violet', glow: [0.75, 0.5, 1], trap: 'thorn', gate: 'dark_oak_log', secret: 'cobble', light: [0.74, 1, 0.6], wall: ['stonebrick', 'mycelrock'], floor: ['grass', 'dirt'], props: ['mushroom_red', 'barrel', 'cap_pink'] },
  { key: 'frost', name: 'Eiskrypta', from: 31, deep: true, mobs: ['kobold', 'kobold', 'icegiant', 'phantom'], boss: 'icegiant', bossName: 'Eisfürst', kinds: ['grotto', 'shrine', 'pillars', 'store'], crystal: 'crystal_blue', trap: 'ice', gate: 'hpice', secret: 'snow', light: [0.55, 0.82, 1], wall: ['blueice', 'ice'], floor: ['snow', 'permafrost'], props: ['frostcrystal', 'snow', 'crystal_blue'] },
  { key: 'shadow', name: 'Schattenfestung', from: 37, deep: true, mobs: ['knight', 'phantom', 'orc', 'shaman'], boss: 'knight', bossName: 'Schattenfürst', kinds: ['cells', 'shrine', 'pillars', 'store'], crystal: 'crystal_violet', glow: [0.7, 0.45, 1], trap: 'dark', gate: 'fence_metal', secret: 'basalt', light: [0.72, 0.5, 1], wall: ['basalt', 'deepstone'], floor: ['deepstone', 'basalt'], props: ['crystal_violet', 'steel_dark', 'barrel'] },
  { key: 'ember', name: 'Glutschmiede', from: 44, deep: true, mobs: ['flame', 'demon', 'orc', 'lizard'], boss: 'demon', bossName: 'Dämonenfürst', kinds: ['mine', 'store', 'cells', 'pillars'], crystal: 'crystal_amber', glow: [1, 0.5, 0.2], ore: ['iron', 'gold'], trap: 'fire', gate: 'steel_dark', secret: 'scoria', light: [1, 0.45, 0.18], wall: ['scoria', 'basalt'], floor: ['basalt', 'granite'], props: ['steel_dark', 'coal', 'barrel'] },
  { key: 'tomb', name: 'Grab des Sonnenkönigs', from: 50, deep: true, mobs: ['mummy', 'skeleton', 'mummy', 'scorpion'], boss: 'mummy', bossName: 'Sonnenkönig', kinds: ['graves', 'store', 'pillars', 'shrine'], crystal: 'crystal_amber', glow: [1, 0.78, 0.3], trap: 'sun', gate: 'fence_metal', secret: 'sandstone', light: [1, 0.8, 0.46], wall: ['tuff', 'limebrick'], floor: ['limebrick', 'sandstone'], props: ['barrel', 'marble', 'crate'] },
  { key: 'crypt', name: 'Gruft des Erzlichs', from: 56, deep: true, mobs: ['skeleton', 'lich', 'knight', 'phantom'], boss: 'lich', bossName: 'Erzlich', kinds: ['graves', 'shrine', 'cells', 'pillars'], crystal: 'crystal_teal', glow: [0.4, 1, 0.78], trap: 'soul', gate: 'fence_metal', secret: 'cobble', light: [0.52, 1, 0.8], wall: ['deepstone', 'stonebrick'], floor: ['stonebrick', 'cobble'], props: ['barrel', 'cobble', 'crate'] },
  { key: 'abyss', name: 'Tempel der Tiefe', from: 63, deep: true, mobs: ['naga', 'crab', 'naga', 'lizard'], boss: 'naga', bossName: 'Tiefenfürst', kinds: ['pool', 'grotto', 'shrine', 'pillars'], crystal: 'crystal_blue', glow: [0.35, 0.8, 1], trap: 'tide', gate: 'fence_metal', secret: 'limestone', light: [0.42, 0.82, 1], wall: ['blueground', 'cryoslate'], floor: ['cryoslate', 'limestone'], props: ['cap_teal', 'barrel', 'cap_pink'] },
  { key: 'storm', name: 'Sturmfeste', from: 69, deep: true, mobs: ['storm', 'gargoyle', 'knight', 'gargoyle'], boss: 'storm', bossName: 'Sturmfürst', kinds: ['pillars', 'cells', 'shrine', 'store'], crystal: 'crystal_blue', glow: [0.6, 0.85, 1], trap: 'bolt', gate: 'steel_dark', secret: 'basalt', light: [0.74, 0.86, 1], wall: ['gneiss', 'steel_dark'], floor: ['basalt', 'gneiss'], props: ['steel_dark', 'crystal_blue', 'barrel'] },
  { key: 'void', name: 'Thron der Leere', from: 75, deep: true, mobs: ['stalker', 'gargoyle', 'lich', 'dragon'], boss: 'dragon', bossName: 'Weltenfresser', kinds: ['shrine', 'grotto', 'pillars', 'graves'], crystal: 'crystal_violet', glow: [0.75, 0.4, 1], trap: 'void', gate: 'crystal_violet', secret: 'basalt', light: [0.7, 0.46, 1], wall: ['voidstone', 'obsidian'], floor: ['obsidian', 'voidstone'], props: ['crystal_violet', 'voidstone', 'obsidian'] },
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

  /** Hexengarten: zwei Heckenringe mit versetzten Durchgängen um einen Kessel, außen alte Bäume mit violettem Laub */
  garden({ b, set, box, lamp, traps, at, put }) {
    const hedge = (x, z) => {
      const i = abs(x - CX),
        k = abs(z - CZ),
        d = hypot(i, k);
      // innerer Ring: offen in den vier Richtungen, äußerer: offen in den Schrägen
      return (abs(d - 8.5) < 0.6 && min(i, k) > 2.4) || (abs(d - 14) < 0.6 && abs(i - k) > 4.2);
    };
    box(C.x0, 0, C.z0, C.x1, 0, C.z1, (x, y, z) => (abs(hypot(x - CX, z - CZ) - 11.2) < 1.6 && b.rnd(x, 0, z) < 0.8 ? 'gravel' : hypot(x - CX, z - CZ) < 5 ? 'mycel' : undefined));
    box(C.x0, 1, C.z0, C.x1, 3, C.z1, (x, y, z) => (hedge(x, z) && (y < 3 || b.rnd(x, 5, z) < 0.55) ? (b.rnd(x, y, z) < 0.12 ? 'leaves_jacaranda' : 'leaves_dark_oak') : undefined));
    // Kessel über der Glut
    box(CX - 1, 1, CZ - 1, CX + 1, 3, CZ + 1, (x, y, z) => (y === 1 ? (abs(x - CX) + abs(z - CZ) === 2 ? 'steel_dark' : 'magmarock') : x === CX && z === CZ ? (y === 3 ? 'crystal_teal' : 'steel_dark') : 'steel_dark'));
    lamp(CX, 5, CZ, 22, [0.45, 1, 0.55]);
    for (const [x, z] of [[-17, 7], [17, -7], [7, 17], [-7, -17]].map(([i, k]) => [CX + i, CZ + k])) {
      box(x, 1, z, x, 11, z, 'dark_oak_log');
      box(x - 3, 9, z - 3, x + 3, 12, z + 3, (X, y, Z) => (hypot(X - x, (y - 10.4) * 1.3, Z - z) < 3.3 && b.get(X, y, Z) === 0 ? (b.rnd(X, y, Z) < 0.8 ? 'leaves_jacaranda' : undefined) : undefined));
      lamp(x - 2 * Math.sign(x - CX), 5, z - 2 * Math.sign(z - CZ), 16, [0.8, 0.55, 1]);
    }
    for (const [x, z] of [[-11, 0], [11, 0], [0, 11], [0, -11]]) traps.push({ ...at(CX + x, 1, CZ + z), r: 2.2, at: abs(x * 2 + z) % 4, every: 4.4 });
    for (const [x, z] of [[-17, -8], [17, 8], [-8, 17], [8, -17]]) b.hang(CX + x, CZ + z, 8, 18);
    for (const [i, x, z, e] of [[0, 0, 5, 0], [1, -5, -1, 0], [2, 11, 3, 0], [3, -11, 4, 0], [3, 3, -11, 0], [0, 17, 12, 0], [2, -12, -17, 1], [1, 2, 18, 0]]) put(CX + x, CZ + z, i, e);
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
    fall({ set, lamp }, 'lava', [1, 0.42, 0.1]);
    // Amboss und Gussformen in der Mitte
    box(CX - 1, 1, CZ - 1, CX + 1, 1, CZ + 1, 'steel_dark');
    set(CX, 2, CZ, 'steel');
    for (const [x, z] of [[0, 13], [0, -13], [-13, 0], [13, 0]]) traps.push({ ...at(CX + x, 1, CZ + z), r: 2.4, at: (x + z) & 3, every: 4.4 });
    for (const [x, z] of [[-18, -18], [18, 0], [-18, 18], [0, 18]]) b.hang(CX + x, CZ + z, 8, 18);
    for (const [i, x, z, e] of [[0, 4, 4, 1], [1, 0, -5, 0], [2, 18, -14, 0], [3, -18, -14, 0], [0, 18, 13, 0], [2, -5, -3, 0], [1, 0, 18, 0], [0, -18, 6, 0]]) put(CX + x, CZ + z, i, e);
  },

  /** Grabkammer: Stufenpyramide mit goldener Spitze, vier Obelisken, Sarkophage an den Wänden */
  tomb({ b, set, box, lamp, traps, at, put }) {
    box(CX - 7, 1, CZ - 7, CX + 7, 5, CZ + 7, (x, y, z) => {
      const d = max(abs(x - CX), abs(z - CZ));
      return d > 8 - y ? undefined : d === 8 - y ? 'limebrick' : 'sandstone';
    });
    box(CX - 1, 6, CZ - 1, CX + 1, 7, CZ + 1, (x, y, z) => (abs(x - CX) + abs(z - CZ) <= 7 - y || y === 6 ? 'crystal_amber' : undefined));
    lamp(CX, 9, CZ, 24, [1, 0.8, 0.36]);
    for (const x of [CX - 13, CX + 13]) for (const z of [CZ - 13, CZ + 13]) {
      box(x - 1, 1, z - 1, x + 1, 10, z + 1, (X, y, Z) => (y < 3 || abs(X - x) + abs(Z - z) < (y < 8 ? 2 : 1) ? (y % 3 ? 'marble' : 'crystal_amber') : undefined));
      set(x, 11, z, 'crystal_amber');
      lamp(x - 2 * Math.sign(x - CX), 5, z - 2 * Math.sign(z - CZ), 17);
    }
    for (const x of [-14, -9, 9, 14]) for (const z of [C.z0 + 1, C.z1 - 3]) grave(box, CX + x, z, CX + x, z + 2, 'marble', 'slab_limebrick');
    for (const z of [-14, -9, 9, 14]) for (const x of [C.x0 + 1, C.x1 - 3]) grave(box, x, CZ + z, x + 2, CZ + z, 'marble', 'slab_limebrick');
    for (const [x, z] of [[0, 12], [0, -12], [-12, 0], [12, 0]]) traps.push({ ...at(CX + x, 1, CZ + z), r: 2.4, at: (x + z) & 3, every: 4.4 });
    for (const [x, z] of [[-16, -5], [16, 5], [-5, 16], [5, -16]]) b.hang(CX + x, CZ + z, 8, 18);
    for (const [i, x, z, e] of [[0, 4, 11, 0], [1, 11, 4, 0], [3, -11, -4, 0], [0, 3, -12, 1], [1, -5, 14, 0], [1, 15, -7, 0], [2, -15, 6, 0], [1, 9, -10, 0]]) put(CX + x, CZ + z, i, e);
  },

  /** Gräberfeld: Reihen von Gräbern um einen Kreis aus Seelenfeuer, hohe Säulen vor den Türen */
  crypt({ b, box, lamp, traps, at, put }) {
    box(CX - 5, 0, CZ - 5, CX + 5, 0, CZ + 5, (x, y, z) => {
      const d = hypot(x - CX, z - CZ);
      return d < 2.6 ? 'crystal_teal' : d < 4.6 ? 'obsidian' : undefined;
    });
    for (let y = 0; y < 7; y++) box(CX - 3, 6 + y, CZ - 3, CX + 3, 6 + y, CZ + 3, (X, Y, Z) => (abs(X - CX) + abs(Z - CZ) <= [0, 1, 2, 2, 2, 1, 0][y] ? 'crystal_teal' : undefined));
    lamp(CX, 4, CZ, 24, [0.4, 1, 0.75]);
    for (const x of [-10, -6, 6, 10]) for (const z of [-15, -10, -6, 5, 9, 14]) {
      const q = b.rnd(CX + x, 7, CZ + z);
      if (q < 0.2) continue;
      box(CX + x, 1, CZ + z - 1, CX + x, q < 0.5 ? 2 : 1, CZ + z - 1, 'marble');
      box(CX + x, 1, CZ + z, CX + x, 1, CZ + z + 1, 'slab_stonebrick');
    }
    for (const [x, z] of [[-15, -7], [-15, 7], [15, -7], [15, 7], [-4, -17], [4, -17], [-4, 17], [4, 17]]) b.column(CX + x, CZ + z, HALL);
    for (const [x, z] of [[-8, -12], [8, 12], [8, -8], [-8, 7]]) traps.push({ ...at(CX + x, 1, CZ + z), r: 2.2, at: abs(x + z) % 4, every: 4.2 });
    for (const [x, z] of [[0, -11], [0, 11], [-11, 0], [11, 0], [-17, -13], [17, 13]]) b.hang(CX + x, CZ + z, 7, 18);
    for (const [i, x, z, e] of [[0, 0, -8, 0], [0, 1, 9, 0], [1, 12, 1, 0], [2, -12, 0, 1], [0, 17, -12, 0], [0, -17, 12, 0], [1, 0, -14, 0], [3, -17, -12, 0]]) put(CX + x, CZ + z, i, e);
  },

  /** Tempelinsel: Säulendach in der Mitte, rundum ein Wassergraben mit vier Stegen, Wasserfälle in den Wänden */
  abyss({ b, set, box, lamp, traps, at, put }) {
    const moat = (x, z) => {
      const d = hypot(x - CX, z - CZ);
      return d >= 8 && d <= 13.4 && abs(x - CX) > 2 && abs(z - CZ) > 2;
    };
    box(C.x0, -2, C.z0, C.x1, 0, C.z1, (x, y, z) => (moat(x, z) ? (y === -2 ? 'cryoslate' : 'water') : undefined));
    for (const x of [CX - 4, CX + 4]) for (const z of [CZ - 4, CZ + 4]) box(x, 1, z, x, 8, z, (X, y) => (y === 1 || y === 8 ? 'marble' : 'limebrick'));
    box(CX - 5, 9, CZ - 5, CX + 5, 11, CZ + 5, (x, y, z) => (max(abs(x - CX), abs(z - CZ)) <= 14 - y ? (y === 9 && max(abs(x - CX), abs(z - CZ)) < 4 ? undefined : 'limebrick') : undefined));
    box(CX - 1, 6, CZ - 1, CX + 1, 8, CZ + 1, (x, y, z) => (abs(x - CX) + abs(z - CZ) + abs(y - 7) < 2 ? 'crystal_blue' : undefined));
    lamp(CX, 5, CZ, 22, [0.35, 0.8, 1]);
    for (const [x, z] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) lamp(CX + x, 2, CZ + z, 16, [0.2, 0.62, 1]);
    fall({ set, lamp }, 'water', [0.3, 0.7, 1]);
    // Korallen
    for (const [x, z, h, k] of [[-14, 8, 2, 0], [15, 9, 3, 1], [-9, 16, 2, 1], [9, -16, 3, 0], [16, -8, 2, 0], [-8, -17, 2, 1], [9, 17, 2, 0], [16, 14, 1, 1]]) {
      box(CX + x, 1, CZ + z, CX + x, h, CZ + z, 'stem');
      box(CX + x - 1, h + 1, CZ + z - 1, CX + x + 1, h + 1, CZ + z + 1, (X, y, Z) => (abs(X - CX - x) + abs(Z - CZ - z) < 2 ? (k ? 'cap_pink' : 'cap_teal') : undefined));
    }
    for (const [x, z] of [[0, 11], [0, -11], [-11, 0], [11, 0]]) traps.push({ ...at(CX + x, 1, CZ + z), r: 2.3, at: (x + z) & 3, every: 4.6 });
    for (const [x, z] of [[-17, -14], [17, 0], [-17, 14], [5, 18]]) b.hang(CX + x, CZ + z, 8, 18);
    for (const [i, x, z, e] of [[0, 0, 5, 0], [2, 0, -5, 0], [1, 17, -13, 0], [1, -16, 3, 0], [0, 14, 16, 0], [0, -15, -12, 1], [3, 3, 16, 0], [2, -3, -16, 0]]) put(CX + x, CZ + z, i, e);
  },

  /** Blitzfänger: Podest mit hohem Turm, vier kleinere Spulen, leuchtende Adern im Boden; hier schlägt es ständig ein */
  storm({ b, set, box, lamp, traps, at, put }) {
    for (const i of [-1, 1]) for (const k of [-1, 1]) for (let d = 7; d <= 17; d++) for (const o of d % 4 < 2 ? [0, 1] : [1, 2]) set(CX + i * d, 0, CZ + k * (d - o), 'lumenrock');
    box(CX - 6, 1, CZ - 6, CX + 6, 2, CZ + 6, (x, y, z) => {
      const d = max(abs(x - CX), abs(z - CZ));
      return d > 7 - y ? undefined : d === 7 - y ? 'steel_dark' : 'gneiss';
    });
    const coil = (x, z, y0, y1, r) => {
      box(x - r, y0, z - r, x + r, y1, z + r, (X, y, Z) => (max(abs(X - x), abs(Z - z)) <= (y % 3 === 0 ? r : r - 1) ? 'steel_dark' : undefined));
      box(x - r, y1 + 1, z - r, x + r, y1 + 3, z + r, (X, y, Z) => (abs(X - x) + abs(Z - z) + abs(y - y1 - 2) <= r ? 'crystal_blue' : undefined));
    };
    coil(CX, CZ, 3, 10, 2);
    lamp(CX + 3, 9, CZ + 3, 26, [0.7, 0.88, 1]);
    lamp(CX - 3, 9, CZ - 3, 26, [0.7, 0.88, 1]);
    for (const x of [CX - 13, CX + 13]) for (const z of [CZ - 13, CZ + 13]) {
      coil(x, z, 1, 6, 1);
      lamp(x - 2 * Math.sign(x - CX), 6, z - 2 * Math.sign(z - CZ), 18);
    }
    [[-10, 0], [0, 10], [10, 0], [0, -10], [-15, 7], [7, 15], [15, -7], [-7, -15]].forEach(([x, z], i) => traps.push({ ...at(CX + x, 1, CZ + z), r: 2.1, at: i * 0.45, every: 3.6 }));
    for (const [x, z] of [[-18, 0], [18, 0], [0, 18], [0, -18]]) lamp(CX + x, 5, CZ + z, 18);
    for (const [i, x, z, e] of [[0, 9, 8, 0], [1, -9, 8, 0], [2, 9, -9, 0], [0, -10, -8, 1], [3, 0, 16, 0], [0, 17, -4, 0], [1, -17, -6, 0], [2, 3, -16, 0]]) put(CX + x, CZ + z, i, e);
  },

  /** Zerbrochene Halle: glühende Risse drehen sich zur Mitte, darüber schweben Felsen */
  void({ b, box, lamp, traps, at, put }) {
    const rift = (x, z) => {
      const d = hypot(x - CX, z - CZ),
        turn = (((atan2(z - CZ, x - CX) + d * 0.2) % (PI / 2)) + PI / 2) % (PI / 2);
      return d > 5 && d < 17 && turn < 2.4 / d + 0.12 && abs(x - CX) > 2 && abs(z - CZ) > 2;
    };
    box(C.x0, -1, C.z0, C.x1, 0, C.z1, (x, y, z) => (rift(x, z) ? (y ? (b.rnd(x, 4, z) < 0.7 ? 'crystal_violet' : 'voidstone') : null) : undefined));
    for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) lamp(CX + x, 2, CZ + z, 18, [0.7, 0.3, 1]);
    // schwebende Felsen: oben breit, unten spitz, mit einem Kristall als Spitze
    for (const [x, z, y, r] of [[-12, -9, 12, 4], [12, -12, 13, 3], [9, 12, 12, 4], [-10, 12, 13, 3], [15, 3, 13, 3], [2, -15, 12, 3]]) {
      box(CX + x - r, y - r, CZ + z - r, CX + x + r, y, CZ + z + r, (X, Y, Z) => (hypot(X - CX - x, Z - CZ - z) + (y - Y) * 1.1 <= r - b.rnd(X, Y, Z) * 0.8 ? (b.rnd(X, 3, Z) < 0.25 ? 'obsidian' : 'voidstone') : undefined));
      box(CX + x, y - r - 1, CZ + z, CX + x, y - r + 1, CZ + z, 'crystal_violet');
      lamp(CX + x, y - r - 2, CZ + z, 15);
    }
    // Riss in der Mitte
    box(CX - 3, 5, CZ - 3, CX + 3, 13, CZ + 3, (x, y, z) => {
      const d = abs(x - CX) + abs(z - CZ) + abs(y - 9) * 0.7;
      return d <= 1.5 ? 'crystal_violet' : d <= 3.2 ? 'obsidian' : undefined;
    });
    lamp(CX, 4, CZ, 24, [0.8, 0.45, 1]);
    for (const [x, z] of [[-13, 0], [13, 0], [0, 13], [0, -13], [5, 5], [-5, -5]]) traps.push({ ...at(CX + x, 1, CZ + z), r: 2.3, at: abs(x * 2 + z) % 5, every: 4 });
    for (const [x, z] of [[-18, -4], [18, 4], [-4, 18], [4, -18]]) b.hang(CX + x, CZ + z, 8, 18);
    for (const [i, x, z, e] of [[0, 0, 6, 0], [0, 2, -7, 0], [3, 17, 11, 0], [1, -17, -11, 0], [2, 11, -1, 0], [0, -12, 2, 1], [1, 4, 17, 0], [2, -4, -17, 0]]) put(CX + x, CZ + z, i, e);
  },
};

/** Sarkophag oder Grab: Sockel mit Deckplatte */
const grave = (box, x0, z0, x1, z1, base, lid) => {
  box(x0, 1, z0, x1, 1, z1, base);
  box(x0, 2, z0, x1, 2, z1, lid);
};
/** Vier Fälle aus Lava oder Wasser hinter Gittern in den Wänden der Halle */
const fall = ({ set, lamp }, what, col) => {
  for (const [x, z, dx, dz] of [[C.x1, CZ - 11, 1, 0], [C.x1, CZ + 11, 1, 0], [CX - 11, C.z0, 0, -1], [CX + 11, C.z0, 0, -1]]) {
    for (let y = 1; y <= 11; y++) for (let i = -2; i <= 2; i++) {
      const X = x + dx + (dz ? i : 0),
        Z = z + dz + (dx ? i : 0);
      set(X, y, Z, 'fence_metal');
      set(X + dx, y, Z + dz, what);
    }
    lamp(x - dx, 4, z - dz, 17, col);
  }
};
// ------------------------------------------------------------------ Thronsäle (X: Wand hinter dem Thron)

const THRONES = {
  maze({ b, box, cx, cz, X }) {
    // Kampfsand mit Steinkreis
    box(cx - 13, 0, cz - 13, cx + 13, 0, cz + 13, (x, y, z) => (hypot(x - cx, z - cz) < 11.5 ? (b.rnd(x, 0, z) < 0.2 ? 'gravel' : 'sand') : hypot(x - cx, z - cz) < 12.5 ? 'limebrick' : undefined));
    // Hörner über dem Thron
    for (const k of [-1, 1]) for (const [y, z] of [[10, 1], [10, 2], [11, 3], [11, 4], [12, 5], [13, 5], [14, 4]]) box(X, y, cz + k * z, X, y, cz + k * z, 'marble');
  },
  garden({ b, set, box, lamp, cx, cz, X }) {
    // Wiese im Pilzkreis: Auf Grün sieht man die roten Kreise des Hexenrings. Über dem Thron eine Mondsichel
    box(cx - 13, 0, cz - 13, cx + 13, 0, cz + 13, (x, y, z) => {
      const d = hypot(x - cx, z - cz);
      return abs(d - 12.4) < 0.6 ? 'cap_teal' : d < 12 ? 'grass' : undefined;
    });
    box(X, 6, cz - 5, X, BOSS_H, cz + 5, (x, y, z) => (hypot(y - 11, z - cz) < 5.2 ? (hypot(y - 12, z - cz - 2) >= 4.1 ? 'crystal_amber' : 'obsidian') : undefined));
    for (const k of [-1, 1]) for (let y = 2; y <= 6; y++) set(X, y, cz + k * 7, 'leaves_dark_oak');
    lamp(X + 3, 11, cz, 22, [1, 0.85, 0.5]);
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
  tomb({ box, lamp, cx, cz, X }) {
    // Sonne im Boden und über dem Thron
    box(cx - 13, 0, cz - 13, cx + 13, 0, cz + 13, (x, y, z) => {
      const d = hypot(x - cx, z - cz);
      return d < 2.6 ? 'crystal_amber' : d < 11.5 ? (floor((atan2(z - cz, x - cx) / PI + 1) * 8) & 1 ? 'sandstone' : 'marble') : d < 12.6 ? 'crystal_amber' : undefined;
    });
    box(X, 8, cz - 5, X, BOSS_H, cz + 5, (x, y, z) => {
      const d = hypot(y - 12, z - cz);
      return d < 2.5 || (d > 3.4 && d < 5.3 && floor((atan2(y - 12, z - cz) / PI + 1) * 8) & 1) ? 'crystal_amber' : d < 5.6 ? 'obsidian' : undefined;
    });
    lamp(X + 3, 11, cz, 22, [1, 0.8, 0.3]);
  },
  crypt({ set, box, lamp, cx, cz, X }) {
    // sechszackiger Stern im Kreis
    box(cx - 13, 0, cz - 13, cx + 13, 0, cz + 13, (x, y, z) => {
      const d = hypot(x - cx, z - cz);
      if (d >= 12.4) return undefined;
      if (d > 11.2) return 'crystal_teal';
      for (let i = 0; i < 6; i++) if (abs((x - cx) * cos((i * PI) / 3) + (z - cz) * sin((i * PI) / 3) - 5.7) < 0.6) return 'crystal_teal';
      return 'obsidian';
    });
    // Schädel über dem Thron
    ['.#######.', '#########', '#oo###oo#', '#oo###oo#', '####.####', '.#######.', '.#.#.#.#.'].forEach((row, i) => [...row].forEach((c, k) => c !== '.' && set(X, 15 - i, cz - 4 + k, c === 'o' ? 'crystal_teal' : 'marble')));
    lamp(X + 3, 12, cz, 22, [0.4, 1, 0.75]);
  },
  abyss({ set, box, lamp, cx, cz, X }) {
    box(cx - 13, 0, cz - 13, cx + 13, 0, cz + 13, (x, y, z) => {
      const d = hypot(x - cx, z - cz) + sin(atan2(z - cz, x - cx) * 6) * 0.5;
      return d < 12 ? (floor(d / 1.5) & 1 ? 'limestone' : 'blueice') : undefined;
    });
    // Muschel über dem Thron, daneben Wasserfälle
    box(X, 10, cz - 5, X, 15, cz + 5, (x, y, z) => (hypot(y - 10, z - cz) <= 5.4 ? (floor((atan2(y - 10, z - cz) / PI) * 9) & 1 ? 'crystal_blue' : 'marble') : undefined));
    for (const k of [-1, 1]) for (let i = 9; i <= 12; i++) for (let y = 1; y <= 12; y++) {
      set(X - 1, y, cz + k * i, 'fence_metal');
      set(X - 2, y, cz + k * i, 'water');
    }
    for (const z of [-10, 10]) lamp(X + 1, 4, cz + z, 19, [0.3, 0.7, 1]);
  },
  storm({ set, box, lamp, cx, cz, X }) {
    // Blitze laufen vom Kampfplatz in alle Richtungen
    box(cx - 13, 0, cz - 13, cx + 13, 0, cz + 13, (x, y, z) => (abs(hypot(x - cx, z - cz) - 12) < 0.6 ? 'steel_dark' : undefined));
    for (let i = 0; i < 8; i++) for (let d = 3; d < 11; d += 0.5) {
      const a = (i * PI) / 4 + (floor(d / 1.5) & 1 ? 0.16 : -0.1);
      set(Math.round(cx + cos(a) * d), 0, Math.round(cz + sin(a) * d), 'lumenrock');
    }
    for (const [y, z] of [[16, 1], [15, 1], [15, 0], [14, 0], [13, -1], [12, -2], [12, -1], [12, 0], [12, 1], [11, 1], [10, 0], [9, 0], [8, -1]]) for (const k of [0, 1]) set(X, y, cz + z + k, 'crystal_blue');
    lamp(X + 3, 12, cz, 24, [0.7, 0.88, 1]);
  },
  void({ box, lamp, cx, cz, X }) {
    // Strudel im Boden, Riss in der Wand
    box(cx - 13, 0, cz - 13, cx + 13, 0, cz + 13, (x, y, z) => {
      const d = hypot(x - cx, z - cz),
        turn = (((atan2(z - cz, x - cx) + d * 0.3) % (PI / 1.5)) + PI / 1.5) % (PI / 1.5);
      return d < 12.4 ? (turn < 0.55 || d > 11.6 ? 'crystal_violet' : 'voidstone') : undefined;
    });
    box(X, 7, cz - 5, X, BOSS_H, cz + 5, (x, y, z) => {
      const d = hypot(y - 11.5, z - cz);
      return d < 3.4 ? 'glass_purple' : d < 4.8 ? 'crystal_violet' : undefined;
    });
    lamp(X + 3, 11, cz, 24, [0.75, 0.4, 1]);
  },
};
