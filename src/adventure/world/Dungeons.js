/**
 * Dungeons des Abenteuermodus: Eingang an der Oberfläche, darunter Räume und Gänge, am Ende der Raum des Endgegners.
 * Namen und Gegner der Gebiete stammen aus „Autobattle“. Das Bauwerk liefert Räume und Punkte (site.dungeon),
 * die Monster setzt der Host (DungeonHost.js).
 */
import { plateau, Plot, WARM } from './Houses.js';
import { DEEP, DEEP_F, deepDungeon } from './DeepDungeons.js';
import { Rooms, KINDS, toadstool, ROOM_H, BOSS_H, BOSS_HALF, HALL_H } from './Rooms.js';
import { mobBody } from '../Rules.js';

const { abs, max, min, floor, hypot } = Math;

/**
 * from: ab diesem Level, mobs: Bewohner, boss: Art des Endgegners, wall/floor: Blöcke [Hauptblock, Beimischung],
 * since: erst in dieser Version dazugekommen (themeFor), cave: Höhlen statt gemauerter Räume, kinds: Einrichtungen (Rooms.js), secret: lose Mauer der Geheimkammer
 */
export const THEMES = [
  { key: 'slum', name: 'Verfallene Unterstadt', from: 1, mobs: ['slime', 'goblin', 'spider'], boss: 'goblin', bossName: 'Goblin-Häuptling', wall: ['stonebrick', 'cobble'], floor: ['cobble', 'gravel'], props: ['barrel', 'crate'], kinds: ['cells', 'pool', 'store', 'pillars', 'gallery'], secret: 'stone', crystal: 'crystal_teal' },
  { key: 'spider', name: 'Spinnengewölbe', from: 4, mobs: ['spider', 'spider', 'slime'], boss: 'spider', bossName: 'Spinnenkönigin', wall: ['limestone', 'cobble'], floor: ['limestone', 'gravel'], props: ['mushroom_red', 'cloth_white'], cave: 0.65, kinds: ['nest', 'grotto', 'pool', 'nest', 'pillars'], secret: 'cobble', crystal: 'crystal_amber' },
  { key: 'goblin', name: 'Goblinlager', from: 6, mobs: ['goblin', 'archer', 'shaman'], boss: 'shaman', bossName: 'Goblin-Oberschamane', wall: ['stone', 'cobble'], floor: ['dirt', 'gravel'], props: ['crate', 'hay', 'barrel'], cave: 0.8, kinds: ['camp', 'mine', 'store', 'grotto', 'gallery'], secret: 'planks_dark', crystal: 'crystal_teal', ore: ['iron', 'coal'] },
  { key: 'fungus', name: 'Pilzgrotte', from: 8, since: 16, mobs: ['fungus', 'fungus', 'slime', 'spider'], boss: 'fungus', bossName: 'Pilzkönig', wall: ['mycelrock', 'stone'], floor: ['mycel', 'dirt'], props: ['mushroom_red', 'cap_pink', 'cap_teal'], cave: 1, kinds: ['fungi', 'pool', 'fungi', 'grotto', 'shrine'], secret: 'cobble', crystal: 'crystal_teal', glow: [0.4, 1, 0.85], light: [0.8, 0.95, 0.85] },
  { key: 'troll', name: 'Trollschlucht', from: 10, mobs: ['troll', 'wolf', 'goblin'], boss: 'troll', bossName: 'Trollkönig', wall: ['granite', 'stone'], floor: ['stone', 'gravel'], props: ['dark_oak_log', 'cobble'], cave: 1, kinds: ['grotto', 'camp', 'pool', 'mine', 'shrine'], secret: 'stone', crystal: 'crystal_amber', ore: ['copper', 'silver'] },
  { key: 'orc', name: 'Orkhöhlen', from: 14, mobs: ['orc', 'orc', 'shaman', 'wolf'], boss: 'orc', bossName: 'Ork-Kriegsfürst', wall: ['granitebrick', 'granite'], floor: ['granite', 'cobble'], props: ['barrel', 'crate', 'steel_dark'], cave: 0.5, kinds: ['camp', 'cells', 'mine', 'gallery', 'store'], secret: 'granite', crystal: 'crystal_pink', ore: ['iron', 'gold'] },
  { key: 'rune', name: 'Runenhalle', from: 18, mobs: ['golem', 'phantom', 'spider'], boss: 'golem', bossName: 'Runengolem', wall: ['limebrick', 'marble'], floor: ['marble', 'limestone'], props: ['crystal_blue', 'crystal_violet'], kinds: ['shrine', 'pillars', 'gallery', 'pool', 'cells'], secret: 'limestone', crystal: 'crystal_blue', glow: [0.45, 0.6, 1] },
  ...DEEP,
];
/** old: Dungeon liegt, wo in einer älteren Welt schon jemand war. Dort gibt es nur die Arten von damals, sonst sähe er plötzlich anders aus */
export const themeFor = (level, roll, old = false) => {
  const l = THEMES.filter((t) => t.from <= level && !(old && t.since)).slice(-3);
  return l[floor(roll * l.length) % l.length];
};

/** Umkreis eines Dungeons: Raster von 5×5 Feldern, dazu Geheimkammern am Rand */
export const DUNGEON_R = 94;
const GRID = 34; // Raster der Räume: neben die Halle des Endgegners passt noch ein Raum mit halber Breite 13
const FLOOR = -31; // Boden, tief genug für die hohe Halle
const SIDES = [[0, -1], [1, 0], [-1, 0], [0, 1]];

/**
 * Räume im Raster: ein gewundener Hauptweg zum Endgegner, davon zweigen Nebenräume ab, einzelne Rundwege verbinden sie.
 * @returns {{ rooms: {x, z, boss, leaf}[], links: [number, number][] }}
 */
function layout(r, main, extra) {
  const ok = (x, z) => abs(x) <= 2 && abs(z) <= 2 && !(x === 0 && z === 1); // dort liegt die Treppe
  let path;
  for (let a = 0; a < 60; a++) {
    path = [[0, 0]];
    for (let i = 1; i <= main; i++) {
      const [x, z] = path.at(-1),
        opts = SIDES.map(([p, q]) => [x + p, z + q]).filter(([p, q]) => ok(p, q) && !path.some(([c, d]) => c === p && d === q));
      if (!opts.length) break;
      path.push(opts[floor(r(200 + a * 9 + i) * opts.length) % opts.length]);
    }
    const [x, z] = path.at(-1);
    if (path.length === main + 1 && abs(x) + abs(z) > 1) break;
  }
  const rooms = path.map(([x, z]) => ({ x, z })),
    last = rooms.length - 1,
    links = path.slice(1).map((_, i) => [i, i + 1]),
    find = (x, z) => rooms.findIndex((q) => q.x === x && q.z === z);
  rooms[last].boss = true;
  for (let i = 0, n = 0; i < 40 && n < extra; i++) {
    const p = floor(r(800 + i) * rooms.length) % rooms.length,
      [dx, dz] = SIDES[floor(r(850 + i) * 4) % 4],
      x = rooms[p].x + dx,
      z = rooms[p].z + dz;
    if (p === last || !ok(x, z) || find(x, z) >= 0) continue;
    links.push([p, rooms.length]);
    rooms.push({ x, z });
    n++;
  }
  // Rundwege
  let loops = 0;
  rooms.forEach((q, i) => {
    for (const [dx, dz] of [[1, 0], [0, 1]]) {
      const k = find(q.x + dx, q.z + dz);
      if (k < 0 || i === last || k === last || loops > 1 || links.some((l) => l.includes(i) && l.includes(k)) || r(900 + i * 2 + dx) > 0.45) continue;
      links.push([i, k]);
      loops++;
    }
  });
  rooms.forEach((q, i) => (q.leaf = i > last && links.filter((l) => l.includes(i)).length === 1));
  return { rooms, links, last };
}

export function dungeon(b, r, g, level) {
  const s = b.site,
    t = THEMES.find((o) => o.key === s.theme) || themeFor(level, r(1)),
    F = t.deep ? DEEP_F : FLOOR,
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
  const inner = (t.deep ? deepDungeon : halls)(b, r, { F, t, level }),
    o = new Rooms(b, { F, t, light: WARM });
  // Treppe: vom Haus hinab in den ersten Raum (Stufen steigen nach −z an)
  const p = new Plot(b, 0, 0, 0),
    foot = 4 - F; // so viele Stufen
  // Absatz am Fuß der Treppe, von dort neben ihr zurück in den ersten Raum. Beides vor den Stufen, sonst schneidet es sie weg
  o.carve(-1, foot + 1, 5, foot + 4, 5);
  o.carve(3, inner.hz + 1, 5, foot + 1, 5);
  for (let z = inner.hz + 5; z < foot - 2; z += 7) o.hang(4, z, 5, 11);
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

  // so weit reicht die Treppe nach hinten: gehört noch zum Dungeon. tall: Höhe der höchsten Halle
  s.dungeon = { theme: t.key, level, altar, neck: foot + 5, entry: { ...b.world(0.5, 1, -7.5), yaw: 0 }, floor: s.y + F + 1, tall: BOSS_H + 2, ...inner.furnish() };
}

/** Wo steht ein Gegner dieser Art bequem? [freie Felder rundherum, Höhe] */
export const elbow = (k, level) => {
  const B = mobBody(k, 1, level + 5);
  return [B.r + B.len > 0.9 ? 2 : 1, min(HALL_H, Math.ceil(B.top) + 1)];
};

/** Räume der gewöhnlichen Dungeons */
function halls(b, r, { F, t, level }) {
  const s = b.site,
    small = level <= 3,
    { rooms: plan, links, last } = layout(r, small ? 4 : 5 + floor(r(2) * 1.99), small ? 3 : 4 + floor(r(3) * 1.99)),
    o = new Rooms(b, { F, t, light: t.light || WARM }),
    leaf = plan.findIndex((q) => q.leaf);
  let k = floor(r(4) * t.kinds.length);
  const rooms = plan.map((q, i) => {
    const v = (n) => r(40 + i * 5 + n),
      size = (n) => 8 + floor(v(n) * 5.99), // halbe Breite 8–13
      kind = i === last ? 'boss' : !i ? 'plain' : i === leaf ? 'vault' : t.kinds[k++ % t.kinds.length],
      R = { x: q.x * GRID, z: q.z * GRID, hx: size(0), hz: size(1), h: ROOM_H + floor(v(2) * 4.99), kind, boss: !!q.boss, leaf: q.leaf, doors: [] };
    if (kind === 'boss') Object.assign(R, { hx: BOSS_HALF, hz: BOSS_HALF, h: BOSS_H });
    else if (kind === 'gallery') Object.assign(R, { hx: max(R.hx, 11), hz: max(R.hz, 11), h: 13 });
    else if (kind === 'cells') R.hz = max(R.hz, 10);
    else if (kind === 'vault') Object.assign(R, { hx: 8, hz: 8, h: 9 });
    else if (!i) Object.assign(R, { hx: 9, hz: 9, h: 9 });
    // Kerker und Galerie sind immer gemauert, der Vorraum auch
    R.cave = i > 0 && kind !== 'gallery' && kind !== 'cells' && kind !== 'vault' && r(700 + i) < (t.cave || 0);
    if (R.cave) {
      R.hx = min(R.boss ? BOSS_HALF : 13, R.hx + 2);
      R.hz = min(R.boss ? BOSS_HALF : 13, R.hz + 2);
      R.h = max(R.h, 10);
    }
    return R;
  });
  for (const q of rooms) o.dig(q);
  const ways = links.map(([i, n], j) => {
    const A = rooms[i],
      C = rooms[n],
      along = A.z === C.z,
      free = (q) => (q.boss ? 0 : q.cave ? 2 : (along ? q.hz : q.hx) - 5),
      off = Math.round((r(600 + j) - 0.5) * 2 * min(free(A), free(C))),
      w = o.link(A, C, off, C.boss ? 3 : 2, C.boss ? 10 : HALL_H),
      pos = Math.sign(along ? C.x - A.x : C.z - A.z);
    A.doors.push(along ? [A.x + pos * A.hx, w.mid] : [w.mid, A.z + pos * A.hz]);
    C.doors.push(along ? [C.x - pos * C.hx, w.mid] : [w.mid, C.z - pos * C.hz]);
    return { ...w, i, n };
  });
  // Geheimkammer hinter der Wand eines gemauerten Raums, wo das Nachbarfeld leer ist
  let secret = null;
  for (let i = 0; i < 60 && !secret; i++) {
    const n = 1 + floor(r(300 + i) * (rooms.length - 1)),
      q = rooms[n],
      [dx, dz] = SIDES[floor(r(360 + i) * 4) % 4],
      gx = plan[n]?.x + dx,
      gz = plan[n]?.z + dz;
    if (!q || q.boss || (q.cave && i < 45) || q.kind === 'cells' || (gx === 0 && gz === 1) || plan.some((c) => c.x === gx && c.z === gz)) continue;
    // d Felder vor der Wand, w quer dazu
    const P = (d, w) => [q.x + dx * ((dx ? q.hx : q.hz) + d) + (dz ? w : 0), q.z + dz * ((dx ? q.hx : q.hz) + d) + (dx ? w : 0)],
      box = (d0, d1, w, fn) => {
        const [x0, z0] = P(d0, -w),
          [x1, z1] = P(d1, w);
        fn(min(x0, x1), min(z0, z1), max(x0, x1), max(z0, z1));
      };
    // Höhlen: der Gang beginnt schon in der Mitte
    if (q.cave) box(-q.hx, 0, 1, (...l) => o.carve(...l, 3));
    box(3, 8, 3, (...l) => o.carve(...l, 5));
    box(-4, 0, 2, (...l) => o.keep(...l));
    secret = { P, dx, dz };
  }

  const furnish = () => {
    const spawns = [],
      finds = [],
      traps = [];
    // der Gang zur Treppe bleibt frei
    o.keep(2, rooms[0].hz - 5, 6, rooms[0].hz);
    rooms.forEach((q, i) => {
      if (q.boss) return;
      const got = o.furnish(q);
      const find = got.find || (q.leaf && o.nook(q));
      if (find) finds.push(find);
      q.full = !!find;
      if (!i) return;
      // je größer der Raum, desto mehr Gegner
      const n = got.guard ? 2 : 2 + (q.hx * q.hz > 90) + (!small && r(80 + i) < 0.5);
      for (let j = 0; j < n; j++) {
        const kind = t.mobs[floor(r(170 + i * 7 + j) * t.mobs.length) % t.mobs.length],
          at = o.spot(q, ...elbow(kind, level), 70 + j);
        if (at) spawns.push({ ...at, k: kind, e: got.guard && !j && !small ? 1 : 0 });
      }
    });
    // mindestens drei Truhen, damit sich das Umsehen lohnt
    for (let i = rooms.length - 1; i > 0 && finds.length < 3; i--) {
      if (i === last || rooms[i].full) continue;
      const at = o.nook(rooms[i]);
      if (at) finds.push(at);
    }
    // Fallen in langen Gängen, sobald man sich zu helfen weiß
    if (level >= 6)
      ways.filter((w) => !rooms[w.n].boss && w.u1 - w.u0 >= 6).slice(1, 4).forEach((w, j) => {
        for (let u = w.u0 + 1, n = 0; u <= w.u1 - 1; u += 4, n++)
          for (const v of [-1.5, 1.5]) {
            const c = w.mid + Math.round(v),
              [x, z] = w.along ? [u, c] : [c, u];
            o.set(x, 0, z, 'steel_dark');
            traps.push({ ...o.at(x, 1, z), r: 1.3, at: j + n * 1.1, every: 4.6 });
          }
      });
    // Fackelschein in den Gängen
    for (const w of ways) {
      const u = (w.u0 + w.u1) >> 1,
        [x, z] = w.along ? [u, w.mid - w.w] : [w.mid - w.w, u];
      if (o.get(x, 5, z) !== 0) continue;
      o.set(x, 5, z, 'lantern');
      o.lamp(x, 5, z, 13, rooms[w.n].boss ? [1, 0.35, 0.2] : o.light);
    }
    const lose = [];
    let looseAt = null,
      hoard = null;
    if (secret) {
      const { P, dx, dz } = secret;
      for (let d = 1; d <= 2; d++) for (let y = 1; y <= 2; y++) {
        const [x, z] = P(d, 0);
        o.set(x, y, z, t.secret);
        lose.push([s.x + x, s.y + F + y, s.z + z]);
      }
      const [x, z] = P(8, 0);
      hoard = o.chest(x, z);
      for (const w of [-3, 3]) {
        const [tx, tz] = P(8, w);
        o.set(tx, 1, tz, 'treasure');
      }
      const [lx, lz] = P(5, 0);
      o.hang(lx, lz, 4, 10);
      const [ax, az] = P(-1, 0);
      looseAt = { ...o.at(ax, 1, az), dx, dz };
    }

    // ---- Halle des Endgegners: Mitte frei, Säulen und Kram nur am Rand
    const B = rooms[last],
      from = rooms[last - 1],
      dx = Math.sign(B.x - from.x),
      dz = Math.sign(B.z - from.z),
      cx = B.x + dx * (B.hx - 4),
      cz = B.z + dz * (B.hz - 4);
    if (!B.cave) o.ribs(B);
    o.box(B.x - 11, 0, B.z - 11, B.x + 11, 0, B.z + 11, (x, y, z) => {
      const d = hypot(x - B.x, z - B.z);
      return abs(d - 10.5) < 0.6 ? t.wall[0] : d < 9.9 && d > 9 ? t.floor[1] : d < 2.6 ? t.wall[1] : undefined;
    });
    // Podest mit der Truhe
    o.keep(cx - 3, cz - 3, cx + 3, cz + 3);
    o.box(cx - 2, 1, cz - 2, cx + 2, 1, cz + 2, (x, y, z) => (max(abs(x - cx), abs(z - cz)) === 2 ? 'slab_stonebrick' : 'marble'));
    const chest = o.chest(cx, cz, 2, null);
    BOSS_ROOMS[t.key](o, B, { dx, dz, cx, cz });
    for (const [i, n] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) o.hang(B.x + i * 9, B.z + n * 9, 9, 24);
    o.lamp(B.x, 6, B.z, 24, [1, 0.5, 0.3]);

    return {
      boss: { ...o.at(B.x + dx * 2, 1, B.z + dz * 2), k: t.boss, name: t.bossName, den: { ...o.at(B.x, 1, B.z), h: BOSS_HALF } },
      chest,
      spawns,
      finds,
      deep: { trap: 'spike', traps, runes: [], order: [], gate: [], loose: lose, looseBlock: t.secret, looseAt, hoard },
      rooms: rooms.map((q) => ({ ...o.at(q.x, 1, q.z), hx: q.hx, hz: q.hz, h: q.h, kind: q.kind })),
    };
  };
  return { hz: rooms[0].hz, furnish };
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
