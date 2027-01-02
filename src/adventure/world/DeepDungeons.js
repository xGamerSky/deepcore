/**
 * Die zehn tiefen Dungeons für hohe Level: ihre Bewohner, Farben und Thronsäle. Den Aufbau bestimmen die Baupläne (DeepBlueprints.js),
 * Fallen, Runen und Tor bedient der Host (DeepHost.js).
 */
import { BOSS_H } from './Rooms.js';

const { abs, floor, hypot, atan2, sin, cos, PI } = Math;
export { RUNES, RUNE_BASE } from './Runes.js';

export const DEEP = [
  { key: 'maze', name: 'Labyrinth des Minotaurus', from: 23, deep: true, mobs: ['minotaur', 'scorpion', 'lizard', 'bandit'], boss: 'minotaur', bossName: 'Minotaurenfürst', crystal: 'crystal_amber', trap: 'spike', gate: 'fence_metal', secret: 'limestone', light: [1, 0.74, 0.42], wall: ['sandstone', 'limebrick'], floor: ['limestone', 'sandstone'], props: ['sandstone', 'slab_limebrick'] },
  { key: 'garden', name: 'Hexengarten', from: 27, since: 16, deep: true, mobs: ['witch', 'horror', 'werewolf', 'fungus'], boss: 'witch', bossName: 'Hexenmutter', crystal: 'crystal_violet', glow: [0.75, 0.5, 1], trap: 'thorn', gate: 'dark_oak_log', secret: 'cobble', light: [0.74, 1, 0.6], wall: ['stonebrick', 'mycelrock'], floor: ['grass', 'dirt'], props: ['mushroom_red', 'cap_pink'] },
  { key: 'frost', name: 'Eiskrypta', from: 31, deep: true, mobs: ['kobold', 'kobold', 'icegiant', 'phantom'], boss: 'icegiant', bossName: 'Eisfürst', crystal: 'crystal_blue', trap: 'ice', gate: 'hpice', secret: 'snow', light: [0.55, 0.82, 1], wall: ['blueice', 'ice'], floor: ['snow', 'permafrost'], props: ['frostcrystal', 'snow', 'crystal_blue'] },
  { key: 'shadow', name: 'Schattenfestung', from: 37, deep: true, mobs: ['knight', 'phantom', 'orc', 'shaman'], boss: 'knight', bossName: 'Schattenfürst', crystal: 'crystal_violet', glow: [0.7, 0.45, 1], trap: 'dark', gate: 'fence_metal', secret: 'basalt', light: [0.72, 0.5, 1], wall: ['basalt', 'deepstone'], floor: ['deepstone', 'basalt'], props: ['crystal_violet', 'steel_dark'] },
  { key: 'ember', name: 'Glutschmiede', from: 44, deep: true, mobs: ['flame', 'demon', 'orc', 'lizard'], boss: 'demon', bossName: 'Dämonenfürst', crystal: 'crystal_amber', glow: [1, 0.5, 0.2], ore: ['iron', 'gold'], trap: 'fire', gate: 'steel_dark', secret: 'scoria', light: [1, 0.45, 0.18], wall: ['scoria', 'basalt'], floor: ['basalt', 'granite'], props: ['steel_dark', 'coal'] },
  { key: 'tomb', name: 'Grab des Sonnenkönigs', from: 50, deep: true, mobs: ['mummy', 'skeleton', 'mummy', 'scorpion'], boss: 'mummy', bossName: 'Sonnenkönig', crystal: 'crystal_amber', glow: [1, 0.78, 0.3], trap: 'sun', gate: 'fence_metal', secret: 'sandstone', light: [1, 0.8, 0.46], wall: ['tuff', 'limebrick'], floor: ['limebrick', 'sandstone'], props: ['slab_limebrick', 'sandstone'] },
  { key: 'crypt', name: 'Gruft des Erzlichs', from: 56, deep: true, mobs: ['skeleton', 'lich', 'knight', 'phantom'], boss: 'lich', bossName: 'Erzlich', crystal: 'crystal_teal', glow: [0.4, 1, 0.78], trap: 'soul', gate: 'fence_metal', secret: 'cobble', light: [0.52, 1, 0.8], wall: ['deepstone', 'stonebrick'], floor: ['stonebrick', 'cobble'], props: ['cobble', 'slab_stonebrick'] },
  { key: 'abyss', name: 'Tempel der Tiefe', from: 63, deep: true, mobs: ['naga', 'crab', 'naga', 'lizard'], boss: 'naga', bossName: 'Tiefenfürst', crystal: 'crystal_blue', glow: [0.35, 0.8, 1], trap: 'tide', gate: 'fence_metal', secret: 'limestone', light: [0.42, 0.82, 1], wall: ['blueground', 'cryoslate'], floor: ['cryoslate', 'limestone'], props: ['cap_teal', 'cap_pink'] },
  { key: 'storm', name: 'Sturmfeste', from: 69, deep: true, mobs: ['storm', 'gargoyle', 'knight', 'gargoyle'], boss: 'storm', bossName: 'Sturmfürst', crystal: 'crystal_blue', glow: [0.6, 0.85, 1], trap: 'bolt', gate: 'steel_dark', secret: 'basalt', light: [0.74, 0.86, 1], wall: ['gneiss', 'steel_dark'], floor: ['basalt', 'gneiss'], props: ['steel_dark', 'crystal_blue'] },
  { key: 'void', name: 'Thron der Leere', from: 75, deep: true, mobs: ['stalker', 'gargoyle', 'lich', 'dragon'], boss: 'dragon', bossName: 'Weltenfresser', crystal: 'crystal_violet', glow: [0.75, 0.4, 1], trap: 'void', gate: 'crystal_violet', secret: 'basalt', light: [0.7, 0.46, 1], wall: ['voidstone', 'obsidian'], floor: ['obsidian', 'voidstone'], props: ['crystal_violet', 'voidstone', 'obsidian'] },
];
export const DEEP_F = -36; // Boden

/**
 * Thronsaal: Säulenreihen, gegenüber der Tür ein Podest mit Thron, darauf die Truhe. K: Baukasten, B: der Raum, (dx, dz): Richtung,
 * in die man ihn betritt. Gebaut wird in einer Ansicht, in der der Thron bei −x steht. Rückgabe: Weltpunkt der Truhe
 */
export function throneRoom(K, B, { dx, dz }) {
  const t = K.t,
    o = K.o.view({ x: B.x, z: B.z, turn: dx ? (dx < 0 ? 0 : 2) : dz < 0 ? 1 : 3 }),
    R = B.hx,
    set = o.set.bind(o),
    box = o.box.bind(o),
    lamp = o.lamp.bind(o),
    X = -R;
  for (const x of [-13, -4, 5, 13]) for (const z of [3 - R, R - 3]) {
    if (!o.clear(x, z, 1)) continue;
    o.box(x - 1, 1, z - 1, x + 1, B.h, z + 1, (a, y, c) => (o.get(a, y, c) !== 0 ? undefined : y < 3 || y > BOSS_H - 2 ? t.wall[0] : a === x || c === z ? o.wall(a, y, c) : undefined));
    const q = z - Math.sign(z) * 2;
    set(x, 6, q, 'lantern');
    lamp(x, 6, q, 20);
  }
  for (const i of [-1, 1]) for (const k of [-1, 1]) o.hang(i * 7, k * 6, 10, 22);
  // auch runde Säle und Höhlen bekommen hinter dem Thron eine gerade Wand
  box(X, 1, -7, X, BOSS_H, 7, (x, y, z) => (o.get(x - 1, y, z) ? undefined : null));
  box(X - 1, 1, -7, X - 1, BOSS_H, 7, (x, y, z) => (o.get(x, y, z) ? undefined : o.wall(x, y, z)));
  box(X, 1, -6, X + 4, 1, 6, t.wall[0]);
  box(X + 5, 1, -3, X + 5, 1, 3, 'slab_granitebrick');
  box(X, 2, -3, X + 1, 10, 3, (x, y, z) => (x === X ? (abs(z) + y < 12 ? 'obsidian' : undefined) : abs(z) === 3 && y < 6 ? 'obsidian' : undefined));
  set(X + 1, 2, 0, 'chest');
  lamp(X + 2, 5, 0, 14, [1, 0.8, 0.4]);
  THRONES[t.key]({ b: o, set, box, lamp, cx: 0, cz: 0, X, t });
  return o.at(X + 1, 2, 0);
}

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
