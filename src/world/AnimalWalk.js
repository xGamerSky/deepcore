/**
 * Laufen für alle Bodentiere (Wildtiere, gefütterte Tiere, Begleiter).
 *
 *  - Ein Tier läuft immer dorthin, wohin es schaut, dreht sich mit begrenztem Tempo und fährt sanft an.
 *  - Um Hindernisse entscheidet es sich für eine Seite und bleibt dabei, statt in jedem Bild neu zu wählen.
 *  - Crowd kennt alle sichtbaren Tiere: Keins läuft in ein anderes hinein, stehende machen Platz.
 */
const TAU = Math.PI * 2;
const FAN = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6];
const CELL = 4;
const PLAN = 0.2; // so lange gilt eine Entscheidung (s)
const PLAN_FREE = 0.4; // auf freiem Weg (stößt es doch an, plant es sofort neu)

/** Winkel auf -π … π bringen */
export const wrap = (a) => a - TAU * Math.round(a / TAU);
/** Blickrichtung (yaw) für einen Weg nach (dx, dz) */
export const yawTo = (dx, dz) => Math.atan2(-dx, -dz);

export class Crowd {
  constructor() {
    this.map = new Map();
    this.list = [];
  }
  begin() {
    this.map.clear();
    this.list.length = 0;
  }
  /** r: Radius, h: Höhe des Tiers; fixed: weicht nicht aus (macht Platz) */
  add(a, r, h, fixed = false) {
    const e = (a.crowd ??= { a });
    e.r = r;
    e.h = h;
    e.fixed = fixed;
    this.list.push(e);
    const k = this.key(Math.floor(a.x / CELL), Math.floor(a.z / CELL));
    const c = this.map.get(k);
    if (c) c.push(e);
    else this.map.set(k, [e]);
  }
  key(cx, cz) {
    return cx * 100003 + cz;
  }
  /** Alle Tiere, die a an (x, z) berühren würde: [Eintrag, Tiefe] */
  touching(a, x, z) {
    const out = [],
      cx = Math.floor(x / CELL),
      cz = Math.floor(z / CELL),
      y = a.y || 0,
      r = a.crowd?.r ?? 0.4,
      h = a.crowd?.h ?? 1;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const e of this.map.get(this.key(cx + i, cz + j)) || []) {
          const b = e.a;
          if (b === a || (b.y || 0) > y + h || y > (b.y || 0) + e.h) continue;
          const d = r + e.r - Math.hypot(b.x - x, b.z - z);
          if (d > 0) out.push([e, d]);
        }
    return out;
  }
  /** Tier, mit dem sich a an (x, z) am stärksten überschneidet: [Eintrag, Tiefe] oder null */
  hit(a, x, z) {
    let best = null;
    for (const t of this.touching(a, x, z)) if (!best || t[1] > best[1]) best = t;
    return best;
  }
  /** Darf a von seinem Platz nach (x, z)? Wer schon zu nah steht, darf nur weiter weg – von jedem Tier, das er berührt */
  open(a, x, z) {
    for (const [e] of this.touching(a, x, z)) {
      const b = e.a;
      if (Math.hypot(b.x - x, b.z - z) > Math.hypot(b.x - a.x, b.z - a.z) + 1e-6) continue;
      if (!e.fixed) b.yieldTo = a; // bittet um Platz
      return false;
    }
    return true;
  }
}

/** Stehen Tiere ineinander, rücken sie langsam auseinander. test wie bei walk; liefert true, solange es rückt */
export function spread(a, crowd, dt, test, go) {
  if (a.vy || a.climb) return false;
  let sx = 0,
    sz = 0,
    deep = 0;
  for (const [e, d] of crowd.touching(a, a.x, a.z)) {
    const dx = a.x - e.a.x,
      dz = a.z - e.a.z,
      l = Math.hypot(dx, dz);
    // genau aufeinander: jedes in seine eigene Richtung
    const [ux, uz] = l > 0.02 ? [dx / l, dz / l] : [Math.sin((a.phase || 0) * 7), Math.cos((a.phase || 0) * 7)];
    sx += ux * d;
    sz += uz * d;
    deep = Math.max(deep, d);
  }
  // etwas Spiel, damit zwei Nachbarn nicht dauernd hin und her rücken
  a.apart = deep > (a.apart ? 0.04 : 0.15);
  const l = Math.hypot(sx, sz);
  if (!a.apart || l < 0.03) return false;
  const d = dt * Math.min(0.9, 0.2 + l);
  for (const [ux, uz] of [[sx / l, sz / l], [sx > 0 ? 1 : -1, 0], [0, sz > 0 ? 1 : -1]]) {
    const x = a.x + ux * d,
      z = a.z + uz * d,
      to = test(x, z);
    if (to === null) continue;
    go(x, z, to);
    return true;
  }
  return false;
}

/** Ziel, um einem anderen Tier Platz zu machen (oder null) */
export function makeRoom(a, dt) {
  a.roomT = (a.roomT || 0) - dt;
  if (a.roomT > 0) return null;
  const from = a.yieldTo;
  a.yieldTo = null;
  if (!from) return null;
  a.roomT = 1.5;
  const d = Math.hypot(a.x - from.x, a.z - from.z);
  // zur Seite, nicht vor dem anderen her
  const ang = (d > 0.05 ? Math.atan2(a.x - from.x, a.z - from.z) : a.yaw) + (Math.random() < 0.5 ? 0.6 : -0.6);
  const far = (a.crowd?.r ?? 0.5) + (from.crowd?.r ?? 0.5) + 0.8 - Math.min(d, 1);
  return [a.x + Math.sin(ang) * far, a.z + Math.cos(ang) * far];
}

/** Kommt das Tier auf gerader Linie nach (x, z)? */
export function straight(G, a, x, z, size) {
  const q = { x: a.x, y: a.base ?? a.y, z: a.z, base: a.base ?? a.y };
  const l = Math.hypot(x - a.x, z - a.z),
    n = Math.ceil(l / 0.35);
  // die ersten Zentimeter genauer: dort entscheidet sich, ob es überhaupt loskommt
  for (const d of [0.05, 0.15, ...Array.from({ length: n }, (_, i) => (l * (i + 1)) / n)]) {
    if (d > l + 1e-9) continue;
    const nx = a.x + ((x - a.x) * d) / l,
      nz = a.z + ((z - a.z) * d) / l;
    const to = G.land(q, nx, nz, size);
    if (to === null) return false;
    q.x = nx;
    q.z = nz;
    q.y = q.base = to;
  }
  return true;
}

/**
 * Ein Bild lang Richtung (tx, tz) laufen.
 * test(x, z) liefert die Standhöhe oder null, go(x, z, to) führt den Schritt aus.
 * clear(x, z): Ist der gerade Weg dorthin frei (auch über mehrere Stufen)?
 * want: gewünschtes Tempo (m/s). Liefert true, solange das Tier in Bewegung ist (auch beim Drehen).
 */
export function walk(a, tx, tz, want, r, dt, crowd, test, go, clear, turnRate = 7) {
  const dx = tx - a.x,
    dz = tz - a.z,
    l = Math.hypot(dx, dz);
  a.v ??= 0;
  if (l < 0.02) {
    a.v = 0;
    return false;
  }
  const aim = yawTo(dx, dz);
  const free = (yaw, d) => {
    const x = a.x - Math.sin(yaw) * d,
      z = a.z - Math.cos(yaw) * d;
    return crowd.open(a, x, z) && clear(x, z);
  };
  a.planT = (a.planT || 0) - dt;
  a.badT = (a.badT || 0) - dt;
  if ((a.pauseT = (a.pauseT || 0) - dt) > 0) {
    a.v = 0; // kein Durchkommen: ruhig stehen statt hin und her zu drehen
    return false;
  }
  if (a.planT <= 0 || a.way === undefined) {
    a.planT = PLAN;
    const look = Math.min(l, Math.max(0.45, Math.min(0.9, r)));
    let best = Infinity,
      way = null,
      side = 0;
    for (const off of FAN) {
      const s = Math.sign(off);
      const cost = Math.abs(off) + 0.25 * Math.abs(wrap(aim + off - a.yaw)) + (a.side && s && s !== a.side ? 1.3 : 0);
      if (cost >= best || (a.badT > 0 && Math.abs(wrap(aim + off - a.bad)) < 0.3) || !free(aim + off, look)) continue;
      [best, way, side] = [cost, aim + off, s];
    }
    if (way !== null) a.sideT = side ? 1.2 : (a.sideT || 0) - PLAN_FREE;
    if (side) a.side = side;
    else if (!(a.sideT > 0)) a.side = 0; // Seite noch kurz merken
    if (way !== null && !side) a.planT = PLAN_FREE + Math.random() * 0.1; // verteilt auf mehrere Bilder
    a.way = way;
  } else if (!a.side) a.way = a.way === null ? null : aim;
  if (a.way === null) {
    a.v = 0;
    a.way = undefined;
    a.planT = PLAN;
    return false;
  }
  const off = wrap(a.way - a.yaw);
  a.yaw = wrap(a.yaw + Math.sign(off) * Math.min(Math.abs(off), turnRate * dt * Math.min(1, 0.25 + Math.abs(off) * 1.6)));
  const left = Math.abs(wrap(a.way - a.yaw));
  const goal = want * Math.max(0, Math.cos(Math.min(left * 1.25, Math.PI / 2)));
  a.v += Math.max(-24 * dt, Math.min(14 * dt, goal - a.v));
  const d = Math.min(l, a.v * dt);
  if (d < 1e-4) return left > 0.02;
  for (const yaw of [a.yaw, a.way]) {
    const x = a.x - Math.sin(yaw) * d,
      z = a.z - Math.cos(yaw) * d;
    const to = crowd.open(a, x, z) ? test(x, z) : null;
    if (to === null) continue;
    go(x, z, to);
    if (a.badT <= 0) a.fails = 0;
    return true;
  }
  // hier geht es doch nicht weiter: diese Richtung eine Weile meiden
  if (left < 0.1) {
    [a.bad, a.badT, a.planT] = [a.way, 0.7, 0];
    if ((a.fails = (a.fails || 0) + 1) > 1) [a.pauseT, a.fails] = [0.5, 0];
  }
  a.v *= 0.5;
  return left > 0.02;
}
