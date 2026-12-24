/**
 * Begleiter: läuft seinem Spieler nach, hält Abstand und weicht aus.
 *
 * Er sucht sich einen Platz neben dem Spieler (spot) und geht dorthin; gibt es keinen geraden Weg, folgt er der Spur
 * des Spielers. Ziele gelten eine Weile, damit er sich nicht dauernd umentscheidet.
 */
import { straight, walk } from './AnimalWalk.js';

const TRAIL = 60;
const RAYS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6, Math.PI];

/** Mitte des Gangs am Spieler, sonst die Mitte seines Blocks (breite Tiere: zwischen zwei Blöcken) */
const middle = (G, p, size) => {
  const [x, z] = G.lane(p.x, p.y, p.z);
  const own = (v) => (size.foot > 0.5 ? Math.round(v) : Math.floor(v) + 0.5);
  return [x ?? own(p.x), z ?? own(p.z)];
};

/** Spur des Spielers fortschreiben; Punkte dicht an einer Wand rücken in die Mitte des Durchgangs */
export function track(pet, p, G, size) {
  const T = pet.trail,
    l = T.at(-1);
  if (l && Math.hypot(l[3] - p.x, l[4] - p.z) <= 0.5) return;
  const f = G.floor(p.x, p.z, p.y + 0.5);
  let [x, z] = [p.x, p.z];
  if (f !== undefined && !G.fits(x, z, f, size)) {
    const [cx, cz] = middle(G, p, size);
    [x, z] = [[x, cz], [cx, z], [cx, cz]].find(([u, w]) => G.fits(u, w, f, size)) || [x, z];
  }
  T.push([x, z, p.y, p.x, p.z]);
  if (T.length > TRAIL) T.shift();
}

/** Freier Platz im Abstand rest um den Spieler, möglichst nah am Begleiter: [x, z, schmal] oder null */
function spot(pet, p, owners, rest, inner, sizes, G, crowd) {
  const a = pet.a,
    from = Math.hypot(a.x - p.x, a.z - p.z),
    base = from > 0.05 ? Math.atan2(a.x - p.x, a.z - p.z) : a.yaw,
    pv = Math.hypot(pet.vx, pet.vz);
  const [cx, cz] = middle(G, p, sizes[1]);
  const list = [
    ...RAYS.map((o) => [p.x + Math.sin(base + o) * rest, p.z + Math.cos(base + o) * rest]),
    // im schmalen Gang genau in der Mitte
    [p.x + rest, cz],
    [p.x - rest, cz],
    [cx, p.z + rest],
    [cx, p.z - rest],
  ].map(([x, z]) => {
    const ux = (x - p.x) / rest,
      uz = (z - p.z) / rest;
    // nicht vor dem laufenden Spieler herlaufen
    const ahead = pv > 1 ? Math.max(0, (ux * pet.vx + uz * pet.vz) / pv) * 3 : 0;
    return [Math.hypot(x - a.x, z - a.z) + ahead, x, z];
  }).sort((m, n) => m[0] - n[0]);
  for (const slim of [false, true])
    for (const [, x, z] of list) {
      if (owners.some(([, q]) => Math.abs(q.y - a.y) < 2.2 && Math.hypot(q.x - x, q.z - z) < inner) || crowd.hit(a, x, z)) continue;
      // der Weg dorthin führt nicht durch den Spieler
      const lx = x - a.x,
        lz = z - a.z,
        k = Math.max(0, Math.min(1, ((p.x - a.x) * lx + (p.z - a.z) * lz) / (lx * lx + lz * lz || 1)));
      if (Math.hypot(a.x + lx * k - p.x, a.z + lz * k - p.z) < Math.min(1, from - 0.05)) continue;
      if (straight(G, a, x, z, sizes[+slim])) return [x, z, slim];
    }
  return null;
}

/** Jüngster Punkt der Spur, den er gerade erreichen kann */
function onTrail(pet, p, inner, sizes, G, big) {
  const a = pet.a,
    T = pet.trail;
  for (let i = T.length - 1; i >= 0; i--) {
    const [x, z] = T[i];
    const d = Math.hypot(x - a.x, z - a.z);
    if (d > 9 || Math.hypot(x - p.x, z - p.z) < inner) continue;
    let open = null;
    for (const slim of [false, true]) {
      // schmal nur, wenn es danach auch weitergeht; vor einem zu engen Gang wartet er draußen mit genug Platz
      if (slim && !(open ??= T.slice(i + 1, i + 4).every((q) => fitsAt(G, q, sizes[1])))) continue;
      if (!straight(G, a, x, z, sizes[+slim])) continue;
      // steht schon am besten Punkt; geht es dort weiter, stellt er sich genau davor, sonst wartet er mit etwas Spiel
      open ??= T.slice(i + 1, i + 4).every((q) => fitsAt(G, q, sizes[1]));
      return d < (big && !open ? 1.8 : 0.25) ? null : [x, z, slim];
    }
  }
  return null;
}

/** Passt er an diese Stelle der Spur? */
function fitsAt(G, [x, z, y], size) {
  const f = G.floor(x, z, y + 1);
  return f !== undefined && G.fits(x, z, f, size);
}

/**
 * Ein Bild Bewegung. sizes: [ganzer Körper, schmal]; near/gap: nächster Spieler und Abstand zu ihm.
 * Liefert true, wenn er läuft.
 */
export function follow(pet, p, owners, { rest, inner, gap, near, sizes, big, sp, G, crowd, dt }) {
  const a = pet.a,
    dist = Math.hypot(p.x - a.x, p.z - a.z);
  const hit = crowd.hit(a, a.x, a.z);
  a.packT = hit && hit[1] > 0.25 ? (a.packT || 0) + dt : 0;
  const was = a.away ? 'A' : a.follow ? 'F' : '';
  a.follow = dist > (a.follow ? rest + 0.2 : rest + 1.2);
  // kommt der Spieler auf ihn zu, weicht er früher aus
  const closing = near === p && gap > 0.05 ? Math.max(0, ((a.x - p.x) * pet.vx + (a.z - p.z) * pet.vz) / gap) : 0;
  a.away = !a.follow && (gap < (a.away ? rest - 0.2 : Math.min(rest - 0.1, inner + closing * 0.3)) || a.packT > 0.5);
  if (was !== (a.away ? 'A' : a.follow ? 'F' : '')) pet.goalT = 0;
  if (!a.away && !a.follow) {
    a.v = 0;
    pet.goal = null;
    return false;
  }
  if (a.vy) return false;
  // kommt er so nicht weiter, macht er sich schmal
  if (a.stuckT > 0.8 && !big) pet.thinT = 2;
  if ((pet.thinT = (pet.thinT || 0) - dt) > 0) sizes = [sizes[1], sizes[1]];
  pet.goalT = (pet.goalT || 0) - dt;
  if (pet.goalT <= 0) {
    pet.goalT = 0.25;
    const from = a.away && near ? near : p;
    pet.goal = spot(pet, from, owners, rest + (a.away ? Math.min(3, closing * 0.6) : 0), inner, sizes, G, crowd);
    if (!pet.goal && a.follow && (pet.goal = onTrail(pet, p, inner, sizes, G, big)))
      // vor einem Durchgang erst genau davor stellen, statt unterwegs umzuplanen
      if (big && Math.hypot(pet.goal[0] - a.x, pet.goal[1] - a.z) < 3) pet.goalT = 1.2;
  }
  const t = pet.goal;
  if (!t) {
    a.v = 0;
    return false;
  }
  const d = Math.hypot(t[0] - a.x, t[1] - a.z);
  if (d < 0.12) {
    a.v = 0;
    pet.goalT = Math.min(pet.goalT, 0.05);
    return false;
  }
  // Rückstand bestimmt das Tempo: beim Sprinten kommt er nach, kurz vor dem Ziel wird er langsam
  const lag = a.follow ? dist - rest : d;
  const v = Math.min(Math.max(sp.run, dist * 1.8), Math.max(sp.walk, a.away ? 2.5 + closing + (rest - gap) * 3 : lag * 2.6));
  const size = sizes[+t[2]];
  pet.slim = t[2] || pet.thinT > 0;
  /** Nicht näher an einen Spieler heran als inner */
  const apart = (x, z) => {
    if (!near || gap > 6) return true;
    const k = Math.hypot(near.x - x, near.z - z);
    return k >= inner || k >= gap - 1e-6;
  };
  return walk(
    a, t[0], t[1], v, size.r, dt, crowd,
    (x, z) => (apart(x, z) ? G.step(a, x, z, size) : null),
    (x, z, to) => G.move(a, x, z, to, dt),
    (x, z) => apart(x, z) && straight(G, a, x, z, size),
    a.away ? 16 : 10,
  );
}
