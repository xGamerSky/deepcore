/**
 * Dungeons des Abenteuermodus: Eingang an der Oberfläche, darunter Räume und Gänge, am Ende der Raum des Endgegners.
 * Namen und Gegner der Gebiete stammen aus „Autobattle“. Das Bauwerk liefert Räume und Punkte (site.dungeon),
 * die Monster setzt der Host (DungeonHost.js).
 */
import { plateau, Plot, WARM } from './Houses.js';
import { DEEP, DEEP_F, deepDungeon } from './DeepDungeons.js';

const { abs, max, min, floor } = Math;

/** from: ab diesem Level, mobs: Bewohner, boss: Art des Endgegners, wall/floor: Blöcke [Hauptblock, Beimischung] */
export const THEMES = [
  { key: 'slum', name: 'Verfallene Unterstadt', from: 1, mobs: ['slime', 'goblin', 'spider'], boss: 'goblin', bossName: 'Goblin-Häuptling', wall: ['stonebrick', 'cobble'], floor: ['cobble', 'gravel'], props: ['barrel', 'crate'] },
  { key: 'spider', name: 'Spinnengewölbe', from: 4, mobs: ['spider', 'spider', 'slime'], boss: 'spider', bossName: 'Spinnenkönigin', wall: ['limestone', 'cobble'], floor: ['limestone', 'gravel'], props: ['mushroom_red', 'cloth_white'] },
  { key: 'goblin', name: 'Goblinlager', from: 6, mobs: ['goblin', 'archer', 'shaman'], boss: 'shaman', bossName: 'Goblin-Oberschamane', wall: ['stone', 'dark_oak_log'], floor: ['dirt', 'planks_dark'], props: ['crate', 'hay', 'barrel'] },
  { key: 'troll', name: 'Trollschlucht', from: 10, mobs: ['troll', 'wolf', 'goblin'], boss: 'troll', bossName: 'Trollkönig', wall: ['granite', 'stone'], floor: ['stone', 'gravel'], props: ['dark_oak_log', 'cobble'] },
  { key: 'orc', name: 'Orkhöhlen', from: 14, mobs: ['orc', 'orc', 'shaman', 'wolf'], boss: 'orc', bossName: 'Ork-Kriegsfürst', wall: ['granitebrick', 'granite'], floor: ['granite', 'cobble'], props: ['barrel', 'crate', 'steel_dark'] },
  { key: 'rune', name: 'Runenhalle', from: 18, mobs: ['golem', 'phantom', 'spider'], boss: 'golem', bossName: 'Runengolem', wall: ['limebrick', 'marble'], floor: ['marble', 'limestone'], props: ['crystal_blue', 'crystal_violet'] },
  ...DEEP,
];
export const themeFor = (level, roll) => {
  const l = THEMES.filter((t) => t.from <= level).slice(-3);
  return l[floor(roll * l.length) % l.length];
};

export const DUNGEON_R = 60;
const GRID = 22; // Raster der Räume

/** Räume als Weg durch das Raster: [[gx, gz], …], der letzte ist der Raum des Endgegners */
function route(r, n) {
  const path = [[0, 0]],
    used = new Set(['0,0']);
  for (let i = 1; i <= n; i++) {
    const [x, z] = path.at(-1),
      opts = [[0, -1], [1, 0], [-1, 0], [0, 1]].map(([a, c]) => [x + a, z + c]).filter(([a, c]) => !used.has(`${a},${c}`) && abs(a) <= 2 && abs(c) <= 2 && !(a === 0 && c === 1));
    if (!opts.length) break;
    const q = opts[floor(r(20 + i) * opts.length) % opts.length];
    used.add(q.join());
    path.push(q);
  }
  return path;
}

export function dungeon(b, r, g, level) {
  const s = b.site,
    t = themeFor(level, r(1)),
    F = t.deep ? DEEP_F : -17, // Boden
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

  // ---- Räume
  const path = route(r, 4 + floor(r(2) * 2.99)),
    at = path.map(([x, z]) => [x * GRID, z * GRID]),
    last = path.length - 1;
  // Die Eingangstreppe endet südlich des ersten Raums: Dieser liegt darum nicht unter dem Haus
  const rooms = at.map(([x, z], i) => {
    const boss = i === last,
      q = (n) => r(40 + i * 5 + n);
    return { x, z, hx: boss ? 9 : 4 + floor(q(0) * 3), hz: boss ? 9 : 4 + floor(q(1) * 3), h: boss ? 9 : 5 + floor(q(2) * 2), boss };
  });
  const carve = (x0, z0, x1, z1, h) => {
    b.box(x0 - 1, F - 1, z0 - 1, x1 + 1, F + h + 1, z1 + 1, (x, y, z) => {
      const inside = x >= x0 && x <= x1 && z >= z0 && z <= z1;
      if (inside && y > F && y <= F + h) return null;
      // schon ausgehöhlte Stellen anderer Räume bleiben frei
      if (b.get(x, y, z) === 0) return undefined;
      return y <= F ? mix(t.floor, x, y, z) : mix(t.wall, x, y, z);
    });
  };
  const deep = t.deep && deepDungeon(b, r, { F, t, carve, mix, level });
  if (!deep) {
    for (const q of rooms) carve(q.x - q.hx, q.z - q.hz, q.x + q.hx, q.z + q.hz, q.h);
    for (let i = 1; i < rooms.length; i++) {
      const a = rooms[i - 1],
        c = rooms[i];
      carve(min(a.x, c.x) - 1, min(a.z, c.z) - 1, max(a.x, c.x) + 1, max(a.z, c.z) + 1, 4);
    }
  }
  // Treppe: vom Haus hinab in den ersten Raum (Stufen steigen nach −z an)
  const p = new Plot(b, 0, 0, 0),
    foot = 4 - F; // so viele Stufen
  // Absatz am Fuß der Treppe, von dort neben ihr zurück in den ersten Raum. Beides vor den Stufen, sonst schneidet es sie weg
  carve(-1, foot + 1, 5, foot + 4, 4);
  carve(3, deep ? deep.hz : rooms[0].hz, 5, foot + 1, 4);
  b.set(5, F + 4, foot + 4, 'lantern');
  s.lamps.push({ ...b.world(4.5, F + 3.4, foot + 3.5), range: 10, col: WARM });
  for (let i = 0; i < -F; i++) {
    const z = 4 + 0 - i + (foot - 4),
      y = F + 1 + i;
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
  const base = { theme: t.key, level, altar, neck: foot + 5, entry: { ...b.world(0.5, 1, -7.5), yaw: 0 }, floor: s.y + F + 1 };
  if (deep) {
    s.dungeon = { ...base, ...deep.furnish() };
    return;
  }

  // ---- Einrichtung, Licht, Gegner
  const spawns = [];
  rooms.forEach((q, i) => {
    for (const [x, z] of [[q.x - q.hx, q.z - q.hz], [q.x + q.hx, q.z + q.hz], [q.x + q.hx, q.z - q.hz], [q.x - q.hx, q.z + q.hz]]) {
      if (b.rnd(x, 1, z) < 0.7) b.set(x, F + 1, z, t.props[floor(b.rnd(x, 2, z) * t.props.length)]);
    }
    const lx = q.hx - 1,
      lights = q.boss ? [[-lx, -lx], [lx, -lx], [-lx, lx], [lx, lx]] : [[0, 0]];
    for (const [x, z] of lights) {
      const y = q.boss ? F + 4 : F + q.h;
      if (q.boss) b.box(q.x + x, F + 1, q.z + z, q.x + x, F + 3, q.z + z, t.wall[0]);
      b.set(q.x + x, y, q.z + z, 'lantern');
      s.lamps.push({ ...b.world(q.x + x + 0.5, y - 0.6, q.z + z + 0.5), range: q.boss ? 15 : 12, col: q.boss ? [1, 0.4, 0.25] : WARM });
    }
    if (!i) return;
    if (q.boss) return;
    const n = 2 + floor(r(80 + i) * 2.99),
      list = [];
    for (let k = 0; k < n; k++) list.push({ ...b.world(q.x + 0.5 + floor((r(90 + i * 7 + k) - 0.5) * 2 * (q.hx - 1)), F + 1, q.z + 0.5 + floor((r(130 + i * 7 + k) - 0.5) * 2 * (q.hz - 1))), k: t.mobs[floor(r(170 + i * 7 + k) * t.mobs.length) % t.mobs.length] });
    spawns.push(...list);
  });
  const B = rooms[last],
    from = rooms[last - 1],
    dx = Math.sign(B.x - from.x),
    dz = Math.sign(B.z - from.z);
  // Truhe an der Wand gegenüber dem Eingang
  const cx = B.x + dx * 7,
    cz = B.z + dz * 7;
  b.box(cx - 1, F + 1, cz - 1, cx + 1, F + 1, cz + 1, 'marble');
  b.set(cx, F + 2, cz, 'chest');
  s.lamps.push({ ...b.world(cx + 0.5, F + 4, cz + 0.5), range: 9, col: [1, 0.8, 0.4] });
  s.dungeon = {
    ...base,
    boss: { ...b.world(B.x + 0.5 + dx * 2, F + 1, B.z + 0.5 + dz * 2), k: t.boss, name: t.bossName, r: 9 },
    chest: b.world(cx + 0.5, F + 2, cz + 0.5),
    spawns,
    rooms: rooms.map((q) => ({ ...b.world(q.x, F + 1, q.z), hx: q.hx, hz: q.hz })),
  };
}
