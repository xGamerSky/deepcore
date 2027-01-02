/**
 * Bergwerke des Abenteuermodus: ein Förderturm an der Oberfläche, darunter zwei oder drei Ebenen aus verzweigten Stollen.
 * Jedes ist anders: Die Stollen wachsen aus dem Seed wie Wurzeln, Rampen verbinden die Ebenen an mehreren Stellen, und die
 * Schienen führen vom Eingang bis vor die Höhle des Endgegners. Ganz unten haust, was sich am tiefsten eingegraben hat.
 *
 * Der Host behandelt sie wie Dungeons (site.kind 'dungeon', site.mine). Ihre Erzadern darf man abbauen, sie wachsen nach.
 */
import { Rooms, HALL_H } from './Rooms.js';
import { Plot, plateau, WARM } from './Houses.js';
import { BLOCK_BY_KEY } from '../../world/BlockRegistry.js';
import { mobBody } from '../Rules.js';

const { abs, max, min, floor, round, hypot, ceil } = Math;

/** ab diesem Level, Bewohner, Endgegner, Gestein, Erze, Kristalle und Licht */
export const MINES = [
  { key: 'mine_shaft', name: 'Stillgelegte Mine', from: 1, levels: 2, mobs: ['digger', 'digger', 'bat', 'spider'], boss: 'digger', bossName: 'Grubenkönig', wall: ['stone', 'cobble'], floor: ['gravel', 'cobble'], props: ['cobble', 'gravel', 'slab_stone'], ore: ['coal', 'copper', 'iron'], crystal: 'crystal_amber', glow: [1, 0.75, 0.35], secret: 'cobble', light: [1, 0.76, 0.44], trap: 'spike' },
  { key: 'mine_crystal', name: 'Singende Mine', from: 16, levels: 3, mobs: ['crawler', 'digger', 'miner', 'bat'], boss: 'crawler', bossName: 'Kristallmutter', wall: ['deepstone', 'stone'], floor: ['gravel', 'deepstone'], props: ['crystal_blue', 'cobble', 'crystal_violet'], ore: ['iron', 'silver', 'coal'], crystal: 'crystal_blue', glow: [0.45, 0.7, 1], secret: 'stone', light: [0.72, 0.84, 1], trap: 'ice' },
  { key: 'mine_ember', name: 'Glutstollen', from: 36, levels: 3, mobs: ['worm', 'miner', 'digger', 'flame'], boss: 'worm', bossName: 'Felsenfresser', wall: ['basalt', 'scoria'], floor: ['scoria', 'gravel'], props: ['magmarock', 'cobble', 'scoria'], ore: ['gold', 'iron', 'silver'], crystal: 'crystal_red', glow: [1, 0.42, 0.16], secret: 'scoria', light: [1, 0.62, 0.3], trap: 'fire', hot: true },
  { key: 'mine_hollow', name: 'Der nagende Schlund', from: 57, levels: 3, mobs: ['borer', 'worm', 'miner', 'crawler'], boss: 'borer', bossName: 'Königin des Schlunds', wall: ['gneiss', 'voidstone'], floor: ['deepstone', 'gneiss'], props: ['crystal_violet', 'cobble', 'deepstone'], ore: ['platinum', 'gold', 'titanium'], crystal: 'crystal_violet', glow: [0.72, 0.4, 1], secret: 'gneiss', light: [0.84, 0.68, 1], trap: 'void' },
];
export const mineFor = (level) => MINES.filter((m) => m.from <= level).at(-1);

/** Umkreis und Böden der Ebenen */
export const MINE_R = 88;
const FLOORS = [-22, -35, -48];
const STEP = 24, // Raster der Kammern
  BACK = 8, // so weit liegt das Raster hinter dem Eingang
  SPAN = 3, // Felder in jede Richtung
  LOW = 5, // Höhe der Stollen
  BOSS_HALF = 15,
  BOSS_TALL = 12;
const SIDES = [[0, -1], [1, 0], [-1, 0], [0, 1]];

/**
 * Plan: Kammern { gx, gz, lv, x, z } und Verbindungen { a, b, ramp }. Jede Ebene wächst für sich, Rampen führen in die nächste.
 * Die Höhle des Endgegners belegt auf der untersten Ebene vier Felder.
 */
export function minePlan(r, levels, small) {
  let best = null;
  // führt der Weg zu schnell ans Ziel oder gibt es kaum Abzweigungen, wächst das Bergwerk noch einmal neu
  for (let i = 0; i < 12; i++) {
    const p = grown((n) => r(n + i * 700), levels, small),
      score = Math.min(p.way.length, levels * 3 + 1) + Math.min(3, p.rooms.filter((q) => q.leaf).length);
    if (!best || score > best.score) best = Object.assign(p, { score });
    if (score >= levels * 3 + 4) break;
  }
  return best;
}
function grown(r, levels, small) {
  const rooms = [],
    links = [],
    on = (lv, gx, gz) => rooms.findIndex((q) => q.lv === lv && q.gx === gx && q.gz === gz),
    inside = (gx, gz) => abs(gx) <= SPAN && gz >= -SPAN && gz <= SPAN - 1;
  let n = 0;
  const v = () => r(1000 + n++),
    pickOf = (l) => l[floor(v() * l.length) % l.length],
    add = (lv, gx, gz) => {
      // leicht versetzt, damit nichts nach Raster aussieht
      const q = { lv, gx, gz, x: gx * STEP + round((v() - 0.5) * 7), z: gz * STEP + BACK + round((v() - 0.5) * 7) };
      rooms.push(q);
      return rooms.length - 1;
    },
    // die Treppe von oben kommt hier an
    start = add(0, 0, 1);
  Object.assign(rooms[start], { x: 0, z: STEP + BACK });
  const last = levels - 1,
    den = { gx: pickOf([-3, 2]), gz: pickOf([-3, 1]) },
    isDen = (lv, gx, gz) => lv === last && gx >= den.gx && gx <= den.gx + 1 && gz >= den.gz && gz <= den.gz + 1,
    free = (lv, gx, gz) => inside(gx, gz) && on(lv, gx, gz) < 0 && !isDen(lv, gx, gz) && !(lv === 0 && gx === 0 && gz === 0);
  // wo eine Rampe zwischen zwei Feldern verläuft, darf auf beiden Ebenen kein Stollen denselben Weg nehmen
  const same = (q, c) => q.gx === c.gx && q.gz === c.gz,
    ramped = (lv, a, c) => links.some((l) => l.ramp && (rooms[l.a].lv === lv || rooms[l.b].lv === lv) && ((same(rooms[l.a], a) && same(rooms[l.b], c)) || (same(rooms[l.a], c) && same(rooms[l.b], a))));
  const grow = (lv, count) => {
    for (let i = 0, c = 0; i < 200 && c < count; i++) {
      const here = rooms.map((q, k) => [q, k]).filter(([q]) => q.lv === lv);
      // meist geht es am Ende weiter, sonst zweigt ein Stollen ab
      const [q, k] = v() < 0.45 ? here.at(-1) : pickOf(here),
        [dx, dz] = pickOf(SIDES);
      if (!free(lv, q.gx + dx, q.gz + dz) || ramped(lv, q, { gx: q.gx + dx, gz: q.gz + dz })) continue;
      links.push({ a: k, b: add(lv, q.gx + dx, q.gz + dz) });
      c++;
    }
  };
  const ramps = (lv, count) => {
    for (let i = 0, c = 0; i < 300 && c < count; i++) {
      const here = rooms.map((q, k) => [q, k]).filter(([q, k]) => q.lv === lv && k !== start),
        [q, k] = i < 30 ? here[max(0, here.length - 1 - c * 3)] || pickOf(here) : pickOf(here),
        [dx, dz] = pickOf(SIDES),
        gx = q.gx + dx,
        gz = q.gz + dz,
        under = on(lv + 1, q.gx, q.gz),
        to = on(lv + 1, gx, gz);
      // über und neben der Rampe muss alles massiv sein
      if (!inside(gx, gz) || isDen(lv + 1, gx, gz) || isDen(lv + 1, q.gx, q.gz) || on(lv, gx, gz) >= 0 || ramped(lv, q, { gx, gz })) continue;
      if (links.some((l) => (l.a === under && l.b === to) || (l.b === under && l.a === to)) || links.some((l) => l.ramp && (l.a === k || (to >= 0 && l.b === to)))) continue;
      // die zweite Rampe mündet, wo schon gegraben ist, sonst wird dort neu gegraben
      if (c && to < 0 && i < 220) continue;
      links.push({ a: k, b: to < 0 ? add(lv + 1, gx, gz) : to, ramp: true });
      c++;
    }
  };
  const many = small ? [5, 5] : levels === 2 ? [6, 7] : [6, 7, 7];
  for (let lv = 0; lv < levels; lv++) {
    grow(lv, many[lv] + floor(v() * 2));
    if (lv < last) {
      ramps(lv, 1);
    }
    if (lv) ramps(lv - 1, 1);
  }
  // Endgegner: von der Kammer aus, die vom Eingang am weitesten weg ist und an seine Höhle grenzt
  const dist = steps(rooms, links, start),
    gates = [];
  const touch = () => {
    rooms.forEach((q, k) => {
      if (q.lv !== last) return;
      for (const [dx, dz] of SIDES) if (isDen(last, q.gx + dx, q.gz + dz)) gates.push({ k, dx, dz });
    });
  };
  touch();
  // noch kein Stollen reicht heran: einen hin graben
  for (let i = 0; i < 60 && !gates.length; i++) {
    const here = rooms.map((q, k) => [q, k]).filter(([q]) => q.lv === last),
      far = (q) => min(...[0, 1].flatMap((a) => [0, 1].map((c) => abs(q.gx - den.gx - a) + abs(q.gz - den.gz - c))));
    here.sort((a, b) => far(a[0]) - far(b[0]));
    for (const [q, k] of here) {
      const s = SIDES.map(([dx, dz]) => [dx, dz]).filter(([dx, dz]) => free(last, q.gx + dx, q.gz + dz) && !ramped(last, q, { gx: q.gx + dx, gz: q.gz + dz })).sort((a, b) => far({ gx: q.gx + a[0], gz: q.gz + a[1] }) - far({ gx: q.gx + b[0], gz: q.gz + b[1] }))[0];
      if (!s) continue;
      links.push({ a: k, b: add(last, q.gx + s[0], q.gz + s[1]) });
      break;
    }
    touch();
  }
  const g = gates.sort((a, b) => (dist[b.k] ?? 99) - (dist[a.k] ?? 99))[0],
    boss = rooms.length;
  rooms.push({ lv: last, gx: den.gx, gz: den.gz, x: (den.gx + 0.5) * STEP, z: (den.gz + 0.5) * STEP + BACK, boss: true });
  links.push({ a: g.k, b: boss, den: [g.dx, g.dz] });
  // Rundwege auf jeder Ebene
  for (let i = 0, c = 0; i < 80 && c < levels; i++) {
    const a = floor(v() * boss),
      q = rooms[a],
      [dx, dz] = pickOf(SIDES),
      k = on(q.lv, q.gx + dx, q.gz + dz);
    if (k < 0 || k === boss || links.some((l) => (l.a === a && l.b === k) || (l.b === a && l.a === k)) || ramped(q.lv, q, rooms[k])) continue;
    links.push({ a, b: k });
    c++;
  }
  const way = path(rooms, links, start, boss);
  links.forEach((l) => (l.main = way.some((k, i) => i && ((way[i - 1] === l.a && k === l.b) || (way[i - 1] === l.b && k === l.a)))));
  rooms.forEach((q, k) => (q.leaf = k !== start && k !== boss && links.filter((l) => l.a === k || l.b === k).length === 1));
  return { rooms, links, start, boss, way };
}
function steps(rooms, links, from) {
  const d = { [from]: 0 },
    todo = [from];
  for (const k of todo)
    for (const l of links) {
      const o = l.a === k ? l.b : l.b === k ? l.a : -1;
      if (o >= 0 && d[o] === undefined) (d[o] = d[k] + 1), todo.push(o);
    }
  return d;
}
function path(rooms, links, from, to) {
  const d = steps(rooms, links, to),
    out = [from];
  while (out.at(-1) !== to) {
    const k = out.at(-1);
    out.push(links.flatMap((l) => (l.a === k ? [l.b] : l.b === k ? [l.a] : [])).sort((a, b) => d[a] - d[b])[0]);
  }
  return out;
}

export function mine(b, r, g, level) {
  const s = b.site,
    t = MINES.find((m) => m.key === s.theme) || mineFor(level),
    small = level <= 6,
    levels = t.levels,
    { rooms, links, start, boss } = minePlan(r, levels, small),
    L = FLOORS.slice(0, levels).map((F) => new Rooms(b, { F, t, light: t.light })),
    F0 = FLOORS[0],
    low = FLOORS[levels - 1];
  s.name = t.name;
  tower(b, r, g, t);

  // ---- Kammern
  const order = ['ore', 'bridge', 'lake', 'works', 'crystal', 'ore', 'rest', 'fall'],
    K = floor(r(7) * order.length);
  let k = 0;
  rooms.forEach((q, i) => {
    const v = (n) => r(40 + i * 5 + n),
      kind = i === boss ? 'boss' : i === start ? 'station' : q.leaf ? (k & 1 ? 'fall' : 'ore') : order[(K + k) % order.length];
    k++;
    const size = (n) => 6 + floor(v(n) * 4);
    Object.assign(q, { kind, hx: size(0), hz: size(1), h: 7 + floor(v(2) * 4), cave: kind !== 'station', doors: [] });
    if (kind === 'boss') Object.assign(q, { hx: BOSS_HALF, hz: BOSS_HALF, h: BOSS_TALL });
    if (kind === 'station') Object.assign(q, { hx: 7, hz: 6, h: 7 });
    if (kind === 'lake' || kind === 'bridge' || kind === 'works') Object.assign(q, { hx: max(q.hx, 8), hz: max(q.hz, 8), h: max(q.h, 9) });
    L[q.lv].dig(q);
  });
  const at = (lv, x, z) => L[lv].at(x, 1, z),
    ways = [];

  // ---- Stollen und Rampen
  const tunnels = [];
  for (const l of links) {
    const A = rooms[l.a],
      B = rooms[l.b],
      o = L[A.lv];
    if (l.ramp) continue;
    // zur Höhle des Endgegners geradeaus, sonst mit einem Knick in der Mitte
    const along = l.den ? !!l.den[0] : A.gz === B.gz,
      [u0, v0, u1, v1] = along ? [A.x, A.z, B.x, B.z] : [A.z, A.x, B.z, B.x],
      mid = round((u0 + u1) / 2),
      end = l.den ? v0 : v1,
      P = (u, w) => (along ? [u, w] : [w, u]),
      pts = l.den ? [P(u0, v0), P(u1, v0)] : [P(u0, v0), P(mid, v0), P(mid, v1), P(u1, v1)],
      tall = l.den ? HALL_H : LOW;
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]];
      o.carve(min(p[0], q[0]) - 2, min(p[1], q[1]) - 2, max(p[0], q[0]) + 2, max(p[1], q[1]) + 2, tall);
      o.keep(min(p[0], q[0]) - 2, min(p[1], q[1]) - 2, max(p[0], q[0]) + 2, max(p[1], q[1]) + 2);
      tunnels.push({ lv: A.lv, p, q, tall, main: l.main });
    }
    A.doors.push(P(u0 + Math.sign(u1 - u0) * (along ? A.hx : A.hz), v0));
    B.doors.push(P(u1 - Math.sign(u1 - u0) * (along ? B.hx : B.hz), end));
    ways.push({ a: l.a, b: l.b, pts: pts.map(([x, z]) => at(A.lv, x, z)) });
  }

  // Rampen zuletzt, damit kein Stollen ihre Stufen wegnimmt
  for (const l of links) if (l.ramp) ways.push({ a: l.a, b: l.b, pts: ramp(b, L, rooms[l.a], rooms[l.b], t, l.main) });

  // ---- Treppe vom Turm in die erste Ebene
  const S = rooms[start];
  down(b, 0, 0, 0, 1, 0, F0, t, 0, S.z - S.hz + 1);
  s.stairEnd = -F0;

  // ---- Ausbau der Stollen: Schienen auf dem Hauptweg, Holzrahmen, Laternen
  for (const { lv, p, q, tall, main } of tunnels) {
    const o = L[lv],
      along = p[1] === q[1],
      [u0, u1] = along ? [min(p[0], q[0]), max(p[0], q[0])] : [min(p[1], q[1]), max(p[1], q[1])],
      w = along ? p[1] : p[0],
      put = (u, y, n, key) => (along ? o.set(u, y, w + n, key) : o.set(w + n, y, u, key)),
      get = (u, y, n) => (along ? o.get(u, y, w + n) : o.get(w + n, y, u));
    for (let u = u0; u <= u1; u++) {
      if (main && get(u, 1, 0) === 0 && get(u, 0, 0)) put(u, 1, 0, along ? 'rail_x' : 'rail_z');
      // Rahmen nur, wo wirklich Wände sind: nicht in Kammern und nicht an Kreuzungen
      if ((u + lv * 3) % 6 || [-3, 3].some((n) => [1, 3].some((y) => !get(u, y, n))) || [-2, 2].some((n) => get(u, 1, n) !== 0)) continue;
      for (const n of [-2, 2]) for (let y = 1; y < tall; y++) put(u, y, n, 'dark_oak_log');
      for (let n = -2; n <= 2; n++) put(u, tall, n, 'dark_oak_log');
      if (((u / 6) | 0) % 2) continue;
      put(u, tall - 1, 1, 'lantern');
      const [x, z] = along ? [u, w + 1] : [w + 1, u];
      o.lamp(x, tall - 1.4, z, 12, main ? t.light : t.glow);
    }
  }

  // ---- Einrichtung
  const spawns = [],
    finds = [],
    traps = [],
    ores = [];
  // alle Kammern zuerst als freizuhaltende Wege kennzeichnen, dann möblieren
  rooms.forEach((q, i) => {
    const o = L[q.lv];
    if (i === boss) return;
    const got = MINE_KINDS[q.kind](o, q, t, r) || {};
    lightUp(o, q, t);
    veins(o, q, t, ores, q.kind === 'ore' ? 0.34 : q.kind === 'station' ? 0 : 0.1);
    if (got.find) finds.push(got.find);
    else if (q.leaf) {
      const f = o.nook(q);
      if (f) finds.push(f);
    }
    q.full = finds.length && (got.find || q.leaf);
    if (i === start) return;
    const n = (small ? 1 : 2) + (q.lv || q.leaf ? 1 : 0) - (q.kind === 'lake' ? 1 : 0);
    for (let j = 0; j < n; j++) {
      const kind = t.mobs[floor(r(170 + i * 7 + j) * t.mobs.length) % t.mobs.length],
        B = mobBody(kind, 1, level + 5),
        p = o.spot(q, B.r + B.len > 0.9 ? 2 : 1, min(HALL_H, ceil(B.top) + 1), 70 + j, 2.6);
      if (p) spawns.push({ ...p, k: kind, e: q.leaf && !j && !small ? 1 : 0 });
    }
  });
  for (let i = rooms.length - 1; i > 0 && finds.length < 4; i--) {
    if (i === boss || i === start || rooms[i].full) continue;
    const f = L[rooms[i].lv].nook(rooms[i]);
    if (f) finds.push(f);
  }
  // lockeres Gestein über langen Stollen
  if (level >= 6)
    tunnels.filter((q) => hypot(q.p[0] - q.q[0], q.p[1] - q.q[1]) > 8 && !q.main).slice(0, 5).forEach(({ lv, p, q }, j) => {
      const o = L[lv],
        [x, z] = [round((p[0] + q[0]) / 2), round((p[1] + q[1]) / 2)];
      if (o.get(x, 1, z) !== 0) return;
      o.box(x - 1, 0, z - 1, x + 1, 0, z + 1, (X, y, Z) => ((X + Z) & 1 ? 'cobble' : 'gravel'));
      traps.push({ ...o.at(x, 1, z), r: 1.7, at: j * 0.9, every: 4.4 });
    });
  const secret = hide(b, L, rooms, boss, start, t);

  // ---- Höhle des Endgegners
  const B = rooms[boss],
    o = L[B.lv],
    [dx, dz] = links.find((l) => l.den).den,
    cx = B.x + dx * (B.hx - 4),
    cz = B.z + dz * (B.hz - 4);
  den(o, B, t);
  veins(o, B, t, ores, 0.2);
  o.box(cx - 2, 1, cz - 2, cx + 2, 1, cz + 2, (x, y, z) => (o.get(x, 1, z) === undefined ? undefined : max(abs(x - cx), abs(z - cz)) === 2 ? 'slab_stone' : 'dark_oak_log'));
  for (let y = 2; y < 6; y++) o.box(cx - 2, y, cz - 2, cx + 2, y, cz + 2, (x, Y, z) => (o.get(x, Y, z) ? null : undefined));
  const chest = o.chest(cx, cz, 2, null);

  s.dungeon = {
    theme: t.key, level, altar: b.world(-6.5, 1, -6.5), neck: -F0 + 3, entry: { ...b.world(0.5, 1, -7.5), yaw: 0 }, floor: s.y + low + 1, tall: F0 - low + 13,
    boss: { ...o.at(B.x + dx * 2, 1, B.z + dz * 2), k: t.boss, name: t.bossName, den: { ...o.at(B.x, 1, B.z), h: BOSS_HALF } },
    chest, spawns, finds,
    deep: { trap: t.trap, traps, runes: [], order: [], gate: [], loose: secret?.loose || [], looseBlock: t.secret, looseAt: secret?.at || null, hoard: secret?.hoard || null, ores: ores.filter(([x, y, z, k]) => b.get(x - s.x, y - s.y, z - s.z) === BLOCK_BY_KEY[k].id) },
    rooms: rooms.map((q) => ({ ...at(q.lv, q.x, q.z), hx: q.hx, hz: q.hz, h: q.h, kind: q.kind })),
    ways, start, last: boss,
  };
}

/** Querschnitt einer Treppe nach unten: von (x0, z0) in Richtung (ux, uz), Boden y0 → y1; Schienen laufen daneben her */
function down(b, x0, z0, ux, uz, y0, y1, t, lead, end) {
  const n = y0 - y1,
    o = new Rooms(b, { F: 0, t, light: t.light }),
    p = new Plot(b, 0, 0, 0);
  for (let i = -lead; i <= max(n, end); i++) {
    const d = max(0, min(n, i)),
      y = y0 - d; // Boden dieser Stufe
    for (let w = -3; w <= 3; w++)
      for (let k = -1; k <= 6; k++) {
        const x = x0 + ux * i + uz * w,
          z = z0 + uz * i + ux * w,
          Y = y + k,
          solid = abs(w) === 3 || k === 6 || k <= 0;
        // über der Oberfläche deckt der Turm die Treppe ab
        if (Y > 0 || (solid && b.get(x, Y, z) === 0)) continue;
        if (k === 1 && !solid && i > 0 && i <= n) p.stair(x, Y, z, 'stonebrick', -ux, -uz);
        else if (!solid) b.set(x, Y, z, null);
        else b.set(x, Y, z, k <= 0 ? (w === 0 ? 'gravel' : o.mix(t.floor, x, Y, z)) : o.wall(x, Y, z));
      }
    // in einer Kammer stehen die Stufen auf einer Mauer
    if (i > 0 && i < n) for (let w = -2; w <= 2; w++) for (let k = 0; k > -6 && b.get(x0 + ux * i + uz * w, y + k, z0 + uz * i + ux * w) === 0; k--) b.set(x0 + ux * i + uz * w, y + k, z0 + uz * i + ux * w, o.wall(i, y + k, w));
    if (i > 3 && i < n && i % 6 === 3) {
      const X = x0 + ux * i + uz * 2,
        Z = z0 + uz * i + ux * 2;
      for (const w of [-2, 2]) for (let k = 2; k < 6; k++) b.set(x0 + ux * i + uz * w, y + k, z0 + uz * i + ux * w, 'dark_oak_log');
      for (let w = -1; w <= 1; w++) b.set(x0 + ux * i + uz * w, y + 5, z0 + uz * i + ux * w, 'dark_oak_log');
      b.set(X - uz, y + 4, Z - ux, 'lantern');
      b.site.lamps.push({ ...b.world(X - uz + 0.5, y + 3.6, Z - ux + 0.5), range: 12, col: t.light });
    }
  }
}

/** Rampe zwischen zwei Ebenen; Rückgabe: Punkte für die Wegweisung */
function ramp(b, L, A, B, t, main) {
  const along = A.gz === B.gz,
    dir = Math.sign(along ? B.gx - A.gx : B.gz - A.gz),
    [ux, uz] = along ? [dir, 0] : [0, dir],
    half = along ? A.hx : A.hz,
    oA = L[A.lv],
    oB = L[B.lv],
    n = oA.F - oB.F,
    // am Rand der oberen Kammer beginnt die Treppe, unten geht es gerade weiter bis in die Mitte
    sx = A.x + ux * half,
    sz = A.z + uz * half,
    len = abs(along ? B.x - sx : B.z - sz);
  oA.keep(min(A.x, sx) - 2, min(A.z, sz) - 2, max(A.x, sx) + 2, max(A.z, sz) + 2);
  const ex = sx + ux * max(n + 1, len),
    ez = sz + uz * max(n + 1, len);
  // unten schräg versetzt: das letzte Stück quer
  oB.carve(min(ex, B.x) - 2, min(ez, B.z) - 2, max(ex, B.x) + 2, max(ez, B.z) + 2, LOW);
  oB.keep(min(ex, B.x) - 3, min(ez, B.z) - 3, max(ex, B.x) + 3, max(ez, B.z) + 3);
  // erst danach die Stufen, sonst nimmt das Querstück die letzten wieder weg
  down(b, sx, sz, ux, uz, oA.F, oB.F, t, half, max(n + 1, len));
  oB.keep(min(sx + ux * n, ex) - 2, min(sz + uz * n, ez) - 2, max(sx + ux * n, ex) + 2, max(sz + uz * n, ez) + 2);
  A.doors.push([sx, sz]);
  B.doors.push(along ? [B.x - ux * B.hx, A.z] : [A.x, B.z - uz * B.hz]);
  if (main) oA.lamp(sx - ux, 4, sz - uz, 13, [0.5, 1, 0.6]);
  return [oA.at(A.x, 1, A.z), oA.at(sx, 1, sz), oB.at(sx + ux * (n + 1), 1, sz + uz * (n + 1)), oB.at(ex, 1, ez), oB.at(B.x, 1, B.z)];
}

/** Geheimkammer hinter loser Mauer: neben einer Kammer, wo auf dieser Ebene nichts ist */
function hide(b, L, rooms, boss, start, t) {
  for (let i = 1; i < rooms.length; i++) {
    const q = rooms[i];
    if (i === boss || i === start) continue;
    const o = L[q.lv];
    for (const [dx, dz] of SIDES) {
      const edge = dx ? q.hx : q.hz,
        P = (d, w) => [q.x + dx * (edge + d) + (dz ? w : 0), q.z + dz * (edge + d) + (dx ? w : 0)];
      let ok = true;
      for (let d = 2; d <= 10 && ok; d++) for (let w = -4; w <= 4; w++) for (const y of [0, 3, 6]) if (o.get(...[P(d, w)[0], y, P(d, w)[1]]) !== undefined) ok = false;
      if (!ok) continue;
      // Gang bis zur Mitte der Kammer: Höhlen haben einen unregelmäßigen Rand
      const box = (d0, d1, w, fn) => {
        const [x0, z0] = P(d0, -w),
          [x1, z1] = P(d1, w);
        fn(min(x0, x1), min(z0, z1), max(x0, x1), max(z0, z1));
      };
      box(-3, 3, 0, (...l) => o.carve(...l, 2));
      box(4, 8, 2, (...l) => o.carve(...l, 4));
      const loose = [];
      for (let d = 2; d <= 3; d++) for (let y = 1; y <= 2; y++) {
        const [x, z] = P(d, 0);
        o.set(x, y, z, t.secret);
        loose.push([b.site.x + x, b.site.y + o.F + y, b.site.z + z]);
      }
      const [x, z] = P(8, 0),
        hoard = o.chest(x, z),
        [lx, lz] = P(5, 1);
      o.set(lx, 1, lz, t.crystal);
      o.lamp(lx, 2.5, lz, 10, t.glow);
      const [ax, az] = P(0, 0);
      return { loose, hoard, at: { ...o.at(ax, 1, az), dx, dz } };
    }
  }
  return null;
}

/** Laternen an Ketten; tiefer unten leuchten eher Kristalle */
function lightUp(o, q, t) {
  const y = min(q.h - 2, 6);
  o.hang(q.x + 2, q.z + 1, y, 19);
  for (const [i, k] of [[-1, 1], [1, -1], [-1, -1], [1, 1]]) {
    const x = q.x + i * (q.hx - 3),
      z = q.z + k * (q.hz - 3);
    if (!o.clear(x, z, 1) || o.rnd(x, 81, z) > 0.55) continue;
    o.set(x, 1, z, t.crystal);
    if (o.rnd(x, 82, z) < 0.5) o.set(x, 2, z, t.crystal);
    o.lamp(x, 2.4, z, 9, t.glow);
  }
}
/** Erzadern in den Wänden, soweit man drankommt. Sie stehen in ores: Der Host lässt sie nachwachsen */
function veins(o, q, t, ores, share) {
  if (!share) return;
  for (let x = q.x - q.hx - 1; x <= q.x + q.hx + 1; x++)
    for (let z = q.z - q.hz - 1; z <= q.z + q.hz + 1; z++)
      for (let y = 1; y <= 4; y++) {
        const v = o.rnd(x >> 1, (y >> 1) + 50, z >> 1);
        if (v >= share || !WALLS(t, o.get(x, y, z)) || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => o.get(x + a, y, z + c) === 0)) continue;
        const key = t.ore[v < share * 0.5 ? 0 : v < share * 0.82 ? 1 : 2];
        o.set(x, y, z, key);
        ores.push([o.s.x + x, o.s.y + o.F + y, o.s.z + z, key]);
      }
}
const WALLS = (t, id) => id > 0 && t.wall.some((k) => BLOCK_BY_KEY[k].id === id);

/** Geröllhaufen */
const heap = (o, x, z, r, h, key = 'cobble') => o.box(x - r, 1, z - r, x + r, h, z + r, (X, y, Z) => (o.get(X, y, Z) === 0 && !o.isKept(X, Z) && hypot(X - x, Z - z) < r - (y - 1) * (r / h) + o.rnd(X, y, Z) * 0.7 ? (o.rnd(X, y, Z, 3) < 0.3 ? 'gravel' : key) : undefined));

const MINE_KINDS = {
  /** Ankunft unter der Treppe: abgestellte Loren, Werkbank */
  station(o, q) {
    for (let x = q.x - q.hx + 1; x < q.x + q.hx; x++) if (o.get(x, 1, q.z + 3) === 0 && !o.isKept(x, q.z + 3)) o.set(x, 1, q.z + 3, 'rail_x');
    for (const x of [q.x - 4, q.x + 4]) if (!o.isKept(x, q.z + 3)) o.set(x, 1, q.z + 3, 'cart');
    for (const i of [-1, 1]) if (o.clear(q.x + i * 5, q.z - q.hz, 0)) o.set(q.x + i * 5, 1, q.z - q.hz, 'table');
    o.ribs(q);
  },
  /** Erzkammer: ein Pfeiler voller Erz in der Mitte */
  ore(o, q) {
    for (const [i, k, r, h] of [[0, 0, 2, 9], [-3, 3, 2, 3], [4, -2, 1, 2]]) {
      const x = q.x + i,
        z = q.z + k;
      if (o.clear(x, z, r + 1)) o.box(x - r, 1, z - r, x + r, h, z + r, (X, y, Z) => (o.get(X, y, Z) === 0 && hypot(X - x, Z - z) <= r + 0.3 - (h > 4 ? 0.9 * (1 - abs(y - 4) / 5) : (y - 1) * 0.5) ? o.wall(X, y, Z) : undefined));
    }
    o.props(q, 0.1);
  },
  /** Schlucht: tiefer Graben mit Bohlenbrücken, an den Enden kommt man über Geröll wieder heraus */
  bridge(o, q) {
    const wide = q.hx >= q.hz;
    for (let u = -(wide ? q.hx : q.hz); u <= (wide ? q.hx : q.hz); u++) {
      const c = round(Math.sin(u / 3) * 1.3),
        depth = min(4, (wide ? q.hx : q.hz) - abs(u) - 1);
      for (let w = -2; w <= 2; w++) {
        const [x, z] = wide ? [q.x + u, q.z + c + w] : [q.x + c + w, q.z + u];
        if (depth < 1 || o.get(x, 1, z) !== 0) continue;
        const plank = o.isKept(x, z);
        for (let y = 0; y >= -depth; y--) o.set(x, y, z, y === -depth ? (o.rnd(x, 3, z) < 0.3 ? 'gravel' : o.wall(x, y, z)) : null);
        for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = -1; y >= -depth; y--) if (o.get(x + a, y, z + d) === undefined) o.set(x + a, y, z + d, o.wall(x + a, y, z + d));
        if (o.get(x, -depth - 1, z) === undefined) o.set(x, -depth - 1, z, o.wall(x, 0, z));
        if (plank) o.set(x, 0, z, 'planks_dark');
      }
    }
    o.props(q, 0.06);
  },
  /** unterirdischer See mit Steg */
  lake(o, q) {
    o.box(q.x - q.hx, -3, q.z - q.hz, q.x + q.hx, 0, q.z + q.hz, (x, y, z) => {
      const d = hypot((x - q.x) / (q.hx - 2.5), (z - q.z) / (q.hz - 2.5)) + (o.rnd(x >> 1, 5, z >> 1) - 0.5) * 0.16;
      if (d > 1) return y ? (d < 1.5 && o.get(x, y, z) === undefined ? o.wall(x, y, z) : undefined) : undefined;
      if (o.get(x, 1, z) !== 0) return undefined;
      if (y === -3) return o.wall(x, y, z);
      if (y === 0 && o.isKept(x, z)) return 'planks_dark';
      return 'water';
    });
    for (const [i, k] of [[-1, 1], [1, -1]]) o.lamp(q.x + i * 3, 1, q.z + k * 3, 12, [0.3, 0.75, 1]);
    o.props(q, 0.07);
  },
  /** Hebewerk: großes Rad zwischen Balken, Seil in die Tiefe */
  works(o, q) {
    if (!o.clear(q.x, q.z, 2)) return o.props(q, 0.1);
    for (const x of [q.x - 2, q.x + 2]) o.box(x, 1, q.z, x, 7, q.z, 'dark_oak_log');
    o.box(q.x - 2, 8, q.z, q.x + 2, 8, q.z, 'dark_oak_log');
    o.box(q.x, 1, q.z - 3, q.x, 7, q.z + 3, (x, y, z) => {
      const d = hypot(y - 4, z - q.z);
      return o.get(x, y, z) !== 0 ? undefined : d > 2.4 && d < 3.5 ? 'planks_dark' : d < 0.8 ? 'steel_dark' : d <= 2.4 && (y === 4 || z === q.z) ? 'fence_planks_dark' : undefined;
    });
    for (const i of [-1, 1]) if (o.clear(q.x + i * 5, q.z + i * 3, 1)) o.set(q.x + i * 5, 1, q.z + i * 3, i > 0 ? 'cart' : 'table');
    o.props(q, 0.1);
  },
  /** Kristallgrotte */
  crystal(o, q, t) {
    for (let i = 0; i < 26; i++) {
      const x = q.x + round((o.rnd(q.x + i, 31, q.z) - 0.5) * 2 * q.hx),
        z = q.z + round((o.rnd(q.x, 32, q.z + i) - 0.5) * 2 * q.hz),
        h = 2 + floor(o.rnd(x, 34, z) * 4);
      if (!o.clear(x, z, 3)) continue;
      o.box(x - 1, 1, z - 1, x + 1, h, z + 1, (X, y, Z) => ((X === x && Z === z) || (abs(X - x) + abs(Z - z) === 1 && y <= h * o.rnd(X, 8, Z)) ? t.crystal : undefined));
      o.lamp(x, h + 1, z, 12, t.glow);
    }
  },
  /** Rastplatz der Bergleute: Feuerstelle, Zelt, Heu zum Schlafen */
  rest(o, q) {
    if (o.clear(q.x + 3, q.z + 3, 1)) {
      o.set(q.x + 3, 1, q.z + 3, 'magmarock');
      for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) o.set(q.x + 3 + i, 1, q.z + 3 + k, 'slab_stone');
      o.lamp(q.x + 3, 2.2, q.z + 3, 15, [1, 0.55, 0.2]);
    }
    for (const [i, k] of [[-1, -1], [1, -1], [-1, 1]]) {
      const x = q.x + i * (q.hx - 3),
        z = q.z + k * (q.hz - 3);
      if (!o.clear(x, z, 1)) continue;
      o.set(x, 1, z, 'hay');
      o.set(x + 1, 1, z, 'hay');
    }
    o.props(q, 0.06);
  },
  /** eingestürzt: Geröll bis unter die Decke, dazwischen geborstene Balken */
  fall(o, q) {
    for (const [i, k, r, h] of [[-4, 3, 3, 5], [4, 4, 3, 4], [3, -4, 3, 6], [-4, -4, 2, 3]]) heap(o, q.x + i, q.z + k, r, h);
    for (let i = -2; i <= 2; i++) if (o.clear(q.x + i, q.z + 2, 0)) o.set(q.x + i, 1, q.z + 2, 'dark_oak_log');
    o.props(q, 0.1);
  },
};

/** Höhle des Endgegners: Kampfplatz in der Mitte, am Rand Kristalle, umgestürzte Stützen und angenagter Fels */
function den(o, q, t) {
  o.box(q.x - 12, 0, q.z - 12, q.x + 12, 0, q.z + 12, (x, y, z) => {
    const d = hypot(x - q.x, z - q.z);
    return o.get(x, 1, z) !== 0 ? undefined : abs(d - 10.5) < 0.6 ? t.wall[1] : d < 10 ? t.floor[0] : undefined;
  });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283,
      x = q.x + round(Math.sin(a) * 12.4),
      z = q.z + round(Math.cos(a) * 12.4);
    if (!o.clear(x, z, 1)) continue;
    const h = 2 + floor(o.rnd(x, 1, z) * 5);
    o.box(x - 1, 1, z - 1, x + 1, h, z + 1, (X, y, Z) => ((abs(X - x) + abs(Z - z)) * (h / 2) + y <= h ? (i & 1 ? t.crystal : o.wall(X, y, Z)) : undefined));
    if (i & 1) o.lamp(x, h + 1, z, 15, t.glow);
  }
  for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) o.hang(q.x + i * 7, q.z + k * 7, 7, 22);
  o.lamp(q.x, 5, q.z, 24, t.glow);
  if (t.hot) o.box(q.x - 14, 0, q.z - 14, q.x + 14, 0, q.z + 14, (x, y, z) => (abs(hypot(x - q.x, z - q.z) - 11.4) < 0.5 && o.get(x, 1, z) === 0 ? 'magmarock' : undefined));
}

/** Förderturm über dem Eingang: vier Holzbeine, Seilrad, Abraumhalde, Gleis ins Freie */
function tower(b, r, g, t) {
  const s = b.site;
  plateau(b, g, 14, 8, (x, z) => (abs(x) <= 2 && z < 3 ? 'gravel' : b.rnd(x, 0, z) < 0.25 ? 'gravel' : b.rnd(x, 1, z) < 0.1 ? 'cobble' : undefined));
  // Schacht und Mauern um die ersten Stufen
  b.box(-4, 0, -3, 4, 5, 9, (x, y, z) => (y === 0 ? 'cobble' : abs(x) === 4 || z === 9 ? (y > 4 && b.rnd(x, y, z) < 0.5 ? null : y === 5 ? 'dark_oak_log' : b.rnd(x, y, z) < 0.3 ? 'cobble' : 'planks_dark') : null));
  for (const x of [-4, 4]) for (const z of [-3, 3, 9]) b.box(x, 1, z, x, 6, z, 'dark_oak_log');
  b.box(-5, 6, -4, 5, 6, 10, (x, y, z) => ((x + z * 3) % 11 === 0 && z > 0 ? undefined : 'planks_dark'));
  b.box(-3, 5, -3, 3, 5, -3, 'dark_oak_log');
  // Gerüst: vier schräge Beine, oben das Rad
  for (const i of [-1, 1]) for (const k of [-1, 1]) for (let y = 7; y <= 14; y++) b.set(i * (4 - floor((y - 7) / 3)), y, 3 + k * (4 - floor((y - 7) / 3)), 'dark_oak_log');
  for (const y of [9, 12]) {
    const w = 4 - floor((y - 7) / 3);
    for (let i = -w; i <= w; i++) for (const k of [-w, w]) (b.set(i, y, 3 + k, 'dark_oak_log'), b.set(k, y, 3 + i, 'dark_oak_log'));
  }
  b.box(0, 13, -1, 0, 19, 7, (x, y, z) => {
    const d = hypot(y - 16, z - 3);
    return d > 2.5 && d < 3.5 ? 'steel_dark' : d < 0.8 ? 'steel' : d <= 2.5 && (y === 16 || z === 3) ? 'fence_metal' : undefined;
  });
  for (let y = 7; y <= 12; y++) b.set(0, y, 3, 'fence_metal');
  // Gleis, Loren, Halde
  for (let z = -12; z <= -1; z++) b.set(0, 1, z, 'rail_z');
  b.set(0, 1, -13, 'dark_oak_log');
  b.set(0, 1, -11, 'cart');
  const side = r(9) < 0.5 ? 1 : -1;
  for (let x = 5; x <= 12; x++) for (let z = -11; z <= -3; z++) {
    const h = 3.6 - hypot(x - 8.5, z + 7) * 0.95;
    for (let y = 1; y <= h; y++) if (side > 0 || x > 9) b.set(side > 0 ? x : x - 1, y, z, b.rnd(x, y, z) < 0.12 ? t.ore[0] : b.rnd(x, y, z) < 0.5 ? 'gravel' : 'cobble');
  }
  s.lamps = [];
  for (const x of [-3, 3]) {
    b.set(x, 4, -4, 'lantern');
    b.set(x, 5, -4, 'dark_oak_log');
    s.lamps.push({ ...b.world(x + 0.5, 3.6, -3.5), range: 13, col: WARM });
  }
  s.halos = [{ ...b.world(0.5, 3, -3.5), col: t.glow, size: 4.5 }];
  // Blutstein wie vor jedem Dungeon
  b.box(-7, 1, -7, -7, 2, -7, 'obsidian');
  b.set(-7, 3, -7, 'crystal_pink');
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(-7 + x, 1, -7 + z, 'slab_granitebrick');
  s.lamps.push({ ...b.world(-6.5, 3.6, -6.5), range: 9, col: [1, 0.2, 0.35] });
}
