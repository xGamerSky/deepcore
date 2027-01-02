/**
 * Dungeons des Abenteuermodus: Eingang an der Oberfläche, darunter Räume und Gänge, am Ende der Raum des Endgegners.
 * Namen und Gegner der Gebiete stammen aus „Autobattle“. Das Bauwerk liefert Räume und Punkte (site.dungeon),
 * die Monster setzt der Host (DungeonHost.js).
 */
import { plateau, Plot, WARM } from './Houses.js';
import { DEEP, DEEP_F, throneRoom } from './DeepDungeons.js';
import { BLUEPRINTS } from './Blueprints.js';
import { DEEP_BLUEPRINTS } from './DeepBlueprints.js';
import { Kit } from './Kit.js';
import { KINDS, toadstool } from './Rooms.js';

const { abs, max, min, floor, hypot } = Math;

/**
 * from: ab diesem Level, mobs: Bewohner, boss: Art des Endgegners, wall/floor: Blöcke [Hauptblock, Beimischung],
 * since: erst in dieser Version dazugekommen (themeFor), F: tiefster Boden, props: Schutt und Schmuck an den Wänden, secret: lose Mauer der Geheimkammer
 */
export const THEMES = [
  { key: 'slum', name: 'Verfallene Unterstadt', from: 1, mobs: ['slime', 'goblin', 'spider'], boss: 'goblin', bossName: 'Goblin-Häuptling', wall: ['stonebrick', 'cobble'], floor: ['cobble', 'gravel'], props: ['cobble', 'slab_stonebrick', 'gravel'], secret: 'stone', crystal: 'crystal_teal' },
  { key: 'spider', name: 'Spinnengewölbe', from: 4, mobs: ['spider', 'spider', 'slime'], boss: 'spider', bossName: 'Spinnenkönigin', wall: ['limestone', 'cobble'], floor: ['limestone', 'gravel'], props: ['mushroom_red', 'cloth_white'], secret: 'cobble', crystal: 'crystal_amber' },
  { key: 'goblin', name: 'Goblinlager', step: 'planks_dark', from: 6, mobs: ['goblin', 'archer', 'shaman'], boss: 'shaman', bossName: 'Goblin-Oberschamane', wall: ['stone', 'cobble'], floor: ['dirt', 'gravel'], props: ['hay', 'cobble', 'slab_planks_dark'], secret: 'planks_dark', crystal: 'crystal_teal', ore: ['iron', 'coal'] },
  { key: 'fungus', name: 'Pilzgrotte', F: -41, from: 8, since: 16, mobs: ['fungus', 'fungus', 'slime', 'spider'], boss: 'fungus', bossName: 'Pilzkönig', wall: ['mycelrock', 'stone'], floor: ['mycel', 'dirt'], props: ['mushroom_red', 'cap_pink', 'cap_teal'], secret: 'cobble', crystal: 'crystal_teal', glow: [0.4, 1, 0.85], light: [0.8, 0.95, 0.85] },
  { key: 'troll', name: 'Trollschlucht', from: 10, mobs: ['troll', 'wolf', 'goblin'], boss: 'troll', bossName: 'Trollkönig', wall: ['granite', 'stone'], floor: ['stone', 'gravel'], props: ['dark_oak_log', 'cobble'], secret: 'stone', crystal: 'crystal_amber', ore: ['copper', 'silver'] },
  { key: 'orc', name: 'Orkhöhlen', from: 14, mobs: ['orc', 'orc', 'shaman', 'wolf'], boss: 'orc', bossName: 'Ork-Kriegsfürst', wall: ['granitebrick', 'granite'], floor: ['granite', 'cobble'], props: ['cobble', 'steel_dark', 'slab_granitebrick'], secret: 'granite', crystal: 'crystal_pink', ore: ['iron', 'gold'] },
  { key: 'rune', name: 'Runenhalle', from: 18, mobs: ['golem', 'phantom', 'spider'], boss: 'golem', bossName: 'Runengolem', wall: ['limebrick', 'marble'], floor: ['marble', 'limestone'], props: ['crystal_blue', 'crystal_violet'], secret: 'limestone', crystal: 'crystal_blue', glow: [0.45, 0.6, 1] },
  ...DEEP,
];
/** old: Dungeon liegt, wo in einer älteren Welt schon jemand war. Dort gibt es nur die Arten von damals, sonst sähe er plötzlich anders aus */
export const themeFor = (level, roll, old = false) => {
  const l = THEMES.filter((t) => t.from <= level && !(old && t.since)).slice(-3);
  return l[floor(roll * l.length) % l.length];
};

/** Umkreis eines Dungeons: So weit dürfen die Baupläne reichen */
export const DUNGEON_R = 94;
const FLOOR = -31; // Boden, tief genug für die hohe Halle

export function dungeon(b, r, g, level) {
  const s = b.site,
    t = THEMES.find((o) => o.key === s.theme) || themeFor(level, r(1)),
    F = t.F ?? (t.deep ? DEEP_F : FLOOR),
    mix = (list, x, y, z) => (b.rnd(x, y, z, 5) < 0.25 ? list[1] : list[0]);
  s.name = t.name;
  // ---- Eingang: halb verfallenes Steinhaus, Treppe nach +z hinab
  plateau(b, g, 13, 8, (x, z) => (abs(x) <= 1 && z < 0 ? (b.rnd(x, 0, z) < 0.6 ? 'cobble' : 'gravel') : b.rnd(x, 0, z) < 0.12 ? 'gravel' : undefined));
  // hinten lang genug, dass über den ersten Stufen Platz für den Kopf ist
  b.box(-4, 0, -5, 4, 5, 11, (x, y, z) => {
    if (!y) return 'cobble';
    if (abs(x) === 4 || z === 11) return y > 3 + b.rnd(x, 0, z) * 3 ? null : mix(['stonebrick', 'cobble'], x, y, z);
    return null;
  });
  for (const x of [-3, 3]) {
    b.box(x, 1, -5, x, 6, -5, 'stonebrick');
    for (let y = 2; y <= 5; y++) b.set(x, y, -6, 'cloth_red');
    b.set(x + (x > 0 ? -1 : 1), 4, -5, 'lantern');
    (s.lamps ||= []).push({ ...b.world(x + 0.5, 4.4, -5.5), range: 13, col: [1, 0.35, 0.2] });
  }
  b.box(-3, 6, -5, 3, 6, -5, 'stonebrick');
  s.halos = [{ ...b.world(0.5, 3.5, -4.5), col: [1, 0.2, 0.12], size: 5 }];
  // Blutstein neben dem Eingang: Dort schaltet man den schweren Modus ein (DeepHost.js)
  b.box(-7, 1, -7, -7, 2, -7, 'obsidian');
  b.set(-7, 3, -7, 'crystal_pink');
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(-7 + x, 1, -7 + z, 'slab_granitebrick');
  s.lamps.push({ ...b.world(-6.5, 3.6, -6.5), range: 9, col: [1, 0.2, 0.35] });
  const altar = b.world(-6.5, 1, -6.5);

  // ---- Räume: jede Art nach ihrem eigenen Bauplan
  const K = new Kit(b, r, { F, t, level }),
    first = { ...BLUEPRINTS, ...DEEP_BLUEPRINTS }[t.key](K),
    low = F + first.e, // so tief führt die Treppe
    o = K.o.on(first.e),
    side = o.m * 4; // der Gang neben der Treppe liegt immer bei x = 4
  K.dig();
  // Treppe: vom Haus hinab in den ersten Raum (Stufen steigen nach −z an)
  const p = new Plot(b, 0, 0, 0),
    foot = 4 - low; // so viele Stufen
  if (first.z > foot) {
    // der erste Raum liegt hinter dem Fuß der Treppe
    o.carve(-1, foot + 1, 1, first.z - first.hz - 1, 5);
    first.doors.push([0, first.z - first.hz]);
    K.lanes = [[-2, first.z - first.hz, 2, first.z - first.hz + 5]];
  } else {
    // Absatz am Fuß, von dort neben der Treppe zurück. Beides vor den Stufen, sonst schneidet es sie weg
    o.carve(min(-1, side - 1), foot + 1, max(1, side + 1), foot + 4, 5);
    o.carve(side - 1, first.hz + 1, side + 1, foot + 1, 5);
    if (first.cave) o.carve(side - 1, first.hz - 3, side + 1, first.hz + 1, 5);
    for (let z = first.hz + 5; z < foot - 2; z += 7) o.hang(side, z, 5, 11);
    first.doors.push([side, first.hz]);
    K.lanes = [[side - 2, first.hz - 5, side + 2, first.hz]];
  }
  b.set(first.z > foot ? 1 : 5, low + 4, foot + 3, 'lantern');
  s.lamps.push({ ...b.world(first.z > foot ? 0.6 : 4.5, low + 3.4, foot + 3.5), range: 10, col: WARM });
  for (let i = 0; i < -low; i++) {
    const z = 4 + 0 - i + (foot - 4),
      y = low + 1 + i;
    if (z < -4) break;
    for (let x = -2; x <= 2; x++)
      for (let k = -1; k <= 5; k++) {
        const wall = abs(x) === 2 || k === 5;
        if (y + k > 0 || (wall && b.get(x, y + k, z) === 0)) continue;
        if (k === 0 && !wall) p.stair(x, y, z, 'stonebrick', 0, -1);
        else if (k < 0) b.set(x, y + k, z, 'stonebrick');
        else b.set(x, y + k, z, wall ? mix(t.wall, x, y + k, z) : null);
      }
    if (i % 5 === 2) {
      b.set(-2, y + 3, z, 'lantern');
      s.lamps.push({ ...b.world(-0.8, y + 3, z + 0.5), range: 10, col: WARM });
    }
  }
  s.stairEnd = foot;

  // so weit reicht die Treppe nach hinten: gehört noch zum Dungeon
  s.dungeon = { theme: t.key, level, altar, neck: foot + 5, entry: { ...b.world(0.5, 1, -7.5), yaw: 0 }, ...K.furnish(t.deep ? throneRoom : arena) };
}

/** Halle der gewöhnlichen Endgegner: Mitte frei, Säulen und Schmuck nur am Rand, hinten ein Podest mit der Truhe */
function arena(K, B, { dx, dz, cx, cz }) {
  const { o, t } = K;
  if (!B.cave && !B.round) o.ribs(B);
  o.box(B.x - 11, 0, B.z - 11, B.x + 11, 0, B.z + 11, (x, y, z) => {
    const d = hypot(x - B.x, z - B.z);
    return abs(d - 10.5) < 0.6 ? t.wall[0] : d < 9.9 && d > 9 ? t.floor[1] : d < 2.6 ? t.wall[1] : undefined;
  });
  o.keep(cx - 3, cz - 3, cx + 3, cz + 3);
  o.box(cx - 2, 1, cz - 2, cx + 2, 1, cz + 2, (x, y, z) => (o.get(x, 1, z) !== 0 ? undefined : max(abs(x - cx), abs(z - cz)) === 2 ? 'slab_stonebrick' : 'marble'));
  const chest = o.chest(cx, cz, 2, null);
  BOSS_ROOMS[t.key](o, B, { dx, dz, cx, cz });
  for (const [i, n] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) o.hang(B.x + i * 9, B.z + n * 9, 9, 24);
  o.lamp(B.x, 6, B.z, 24, [1, 0.5, 0.3]);
  return chest;
}

/** vier Paare Säulen am Rand der Halle, wo keine Tür und kein Podest ist */
const rim = (o, q, fn) => {
  for (const u of [-13, -5, 5, 13]) for (const [x, z] of [[q.x + u, q.z - 14], [q.x + u, q.z + 14], ...(abs(u) < 9 ? [[q.x - 14, q.z + u], [q.x + 14, q.z + u]] : [])]) if (o.clear(x, z, 1)) fn(x, z, u);
};

/** Hallen der Endgegner. Innerhalb von 11 Feldern um die Mitte steht nichts: Dort kämpft man */
const BOSS_ROOMS = {
  slum(o, q) {
    // geborstene Säulen
    rim(o, q, (x, z, u) => {
      const h = o.rnd(x, 1, z) < 0.45 ? 3 + floor(o.rnd(x, 2, z) * 5) : q.h;
      o.column(x, z, h);
      if (h < q.h) o.box(x - 1, h, z - 1, x + 1, h, z + 1, (a, y, c) => (o.rnd(a, 3, c) < 0.5 ? 'cobble' : null));
      else if (abs(u) < 9) for (let y = 5; y < 11; y++) for (const [i, k] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (abs(x + i - q.x) + abs(z + k - q.z) < abs(x - q.x) + abs(z - q.z) && o.get(x + i, y, z + k) === 0) o.set(x + i, y, z + k, 'cloth_red');
    });
    o.props(q, 0.3, 3);
  },
  spider(o, q) {
    KINDS.nest(o, q, true);
    rim(o, q, (x, z) => {
      const h = 2 + floor(o.rnd(x, 1, z) * 3);
      o.box(x - 1, 1, z - 1, x + 1, h, z + 1, (a, y, c) => (hypot(a - x, (y - h / 2) * (2.4 / h), c - z) < 1.6 ? 'cloth_white' : undefined));
    });
    // Kokons hängen von der Decke
    for (const [i, k] of [[-11, 4], [11, -4], [4, 11], [-4, -11]]) {
      let top = 8;
      while (top < 22 && o.get(q.x + i, top, q.z + k) === 0) top++;
      for (let y = 9; y < top; y++) o.set(q.x + i, y, q.z + k, 'cloth_white');
      o.box(q.x + i - 1, 9, q.z + k - 1, q.x + i + 1, 11, q.z + k + 1, (a, y, c) => (abs(a - q.x - i) + abs(c - q.z - k) < 2 ? 'cloth_white' : undefined));
    }
  },
  goblin(o, q) {
    rim(o, q, (x, z, u) => {
      if (abs(u) > 9) {
        o.box(x - 1, 1, z - 1, x + 1, 1, z + 1, (a, y, c) => (a === x && c === z ? 'magmarock' : 'slab_stone'));
        o.lamp(x, 2.6, z, 15, [1, 0.5, 0.2]);
      } else {
        for (let y = 1; y < 10; y++) o.set(x, y, z, 'dark_oak_log');
        for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = 6; y < 9; y++) if (o.get(x + i, y, z + k) === 0) o.set(x + i, y, z + k, 'cloth_red');
      }
    });
    o.props(q, 0.35, 2);
  },
  fungus(o, q) {
    rim(o, q, (x, z, u) => toadstool(o, x, z, abs(u) > 9 ? 9 : 8));
    // ruhiger grauer Kampfplatz: Darauf sieht man die roten Kreise des Hexenrings
    o.box(q.x - 13, 0, q.z - 13, q.x + 13, 0, q.z + 13, (x, y, z) => {
      const d = hypot(x - q.x, z - q.z);
      return abs(d - 12.4) < 0.6 ? 'cap_teal' : d < 12 ? (o.rnd(x, 1, z) < 0.2 ? 'gravel' : 'stone') : undefined;
    });
    o.props(q, 0.3);
  },
  troll(o, q) {
    // Felsbrocken und entwurzelte Stämme
    rim(o, q, (x, z, u) => {
      if (abs(u) > 9) return o.box(x - 1, 1, z - 1, x + 1, 4, z + 1, (a, y, c) => (hypot(a - x, (y - 1.6) * 0.8, c - z) < 1.7 ? o.wall(a, y, c) : undefined));
      const along = abs(z - q.z) > abs(x - q.x);
      o.box(x - (along ? 2 : 0), 1, z - (along ? 0 : 2), x + (along ? 2 : 0), 1, z + (along ? 0 : 2), (a, y, c) => (o.open(a, c) && !o.isKept(a, c) ? 'dark_oak_log' : undefined));
      o.set(x, 2, z, 'dark_oak_log');
    });
    o.props(q, 0.1);
  },
  orc(o, q) {
    rim(o, q, (x, z, u) => {
      o.column(x, z, q.h);
      if (abs(u) < 9) for (const [i, k] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (abs(x + i - q.x) + abs(z + k - q.z) < abs(x - q.x) + abs(z - q.z)) for (let y = 4; y < 12; y++) if (o.get(x + i, y, z + k) === 0) o.set(x + i, y, z + k, y === 11 ? 'steel_dark' : 'cloth_red');
    });
    // Glutrinne um den Kampfplatz
    o.box(q.x - 13, 0, q.z - 13, q.x + 13, 0, q.z + 13, (x, y, z) => (abs(hypot(x - q.x, z - q.z) - 12) < 0.55 ? 'magmarock' : undefined));
    o.props(q, 0.2, 2);
  },
  rune(o, q) {
    rim(o, q, (x, z, u) => {
      o.column(x, z, q.h);
      const c = abs(u) > 9 ? 'crystal_violet' : 'crystal_blue';
      for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const y of [5, 6, 10]) if (abs(x + i - q.x) + abs(z + k - q.z) < abs(x - q.x) + abs(z - q.z)) o.set(x + i, y, z + k, c);
      o.lamp(x + Math.sign(q.x - x) * 2, 5.5, z + Math.sign(q.z - z) * 2, 13, [0.5, 0.55, 1]);
    });
    // Runenkreis im Boden
    o.box(q.x - 8, 0, q.z - 8, q.x + 8, 0, q.z + 8, (x, y, z) => {
      const d = hypot(x - q.x, z - q.z);
      return abs(d - 7) < 0.5 ? 'crystal_blue' : d < 7 && (x === q.x || z === q.z || abs(x - q.x) === abs(z - q.z)) && d > 3 ? 'crystal_violet' : undefined;
    });
  },
};
