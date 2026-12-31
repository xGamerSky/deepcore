/**
 * Urwesen im Mehrspieler: Alle sehen dasselbe Tier an derselben Stelle. Wer ihm am nächsten ist (oder darauf reitet), führt
 * es und schickt fünfmal je Sekunde seinen Stand über den Host; bei den anderen folgt es diesem Stand. Allein wird nichts
 * verschickt. Die persönlichen Begegnungen (Geschenk des Hirschs, Lied, Schweben) erlebt weiterhin jeder für sich.
 */
const EVERY = 0.2; // s zwischen zwei Meldungen
const STALE = 1.4; // s ohne Meldung, dann übernimmt ein anderer
const CLOSER = 6; // m, die man näher sein muss, um die Führung zu übernehmen
const TAU = Math.PI * 2;
/** Uhr, die ein Ereignis auslöst (Glockenschlag, Lied, Kältehauch) */
const CLOCK = { bellwarden: 'next', heartkeeper: 'song', frostcolossus: 'puff' };

/** Meldung prüfen (Host und Empfänger): null = unbrauchbar */
export function cleanShare(m) {
  if (!m || !Number.isInteger(m.k) || m.k < 0 || m.k > 20 || !Array.isArray(m.s) || m.s.length !== 7) return null;
  if (!m.s.every((v) => Number.isFinite(v) && Math.abs(v) < 1e7) || !Number.isFinite(m.d) || m.d < 0) return null;
  return { t: 'ancient', k: m.k, d: Math.min(m.d, 1e4), r: m.r ? 1 : 0, s: m.s.slice() };
}

/** führt der andere? Reiter zuerst, dann der deutlich Nähere, bei Gleichstand die kleinere Kennung */
export function leads(other, mine) {
  if (other.r !== mine.r) return other.r > mine.r;
  if (Math.abs(other.d - mine.d) > CLOSER / 2) return other.d < mine.d;
  return other.id < mine.id;
}

export class AncientShare {
  constructor(game) {
    this.g = game;
    this.far = new Map(); // Ring -> letzte Meldung eines Mitspielers
  }

  /** vor dem Schritt: folgt dieses Tier gerade einem Mitspieler? */
  follow(a, dt, d, riding) {
    a.since = (a.since || 0) + dt;
    a.mine = { d, r: riding ? 1 : 0, id: this.g.net.localId };
    const k = a.ring.i,
      near = this.others(a);
    let f = this.far.get(k);
    if (f && (f.age += dt) >= STALE) f = null;
    // wer aufsteigt oder deutlich näher kommt, übernimmt; einem Reiter nimmt es keiner ab
    if (f && !f.r && (riding || d < f.d - CLOSER)) f = null;
    if (!f) this.far.delete(k);
    // eben erst aufgetaucht: kurz zuhören, ob es schon jemand führt
    a.led = !!f || (near && !riding && a.since < 0.8);
    a.far = f || null;
    if (a.led) return;
    a.sent = (a.sent ?? 0) - dt;
    if (!near || a.sent > 0) return;
    a.sent = EVERY;
    const r2 = (v) => +(+v || 0).toFixed(2);
    this.g.net.sendToHost({ t: 'ancient', k: a.ring.i, d: r2(d), r: riding ? 1 : 0, s: [r2(a.px), r2(a.py), r2(a.pz), +a.yaw.toFixed(3), r2(a.walk), a.moved ? 1 : 0, r2(a[CLOCK[a.id]] ?? -1)] }, true);
  }

  /** ist ein Mitspieler so nah, dass er das Tier auch sieht? */
  others(a) {
    for (const v of this.g.remotePlayers?.avatars.values() || []) {
      const q = v.root.position;
      if (Math.hypot(q.x - a.px, q.y - a.py, q.z - a.pz) < 300) return true;
    }
    return false;
  }

  /** Meldung eines Mitspielers */
  take(msg, homes) {
    const m = cleanShare(msg);
    if (!m) return;
    const id = String(msg.from || ''),
      a = homes.find((h) => h.ring.i === m.k),
      old = this.far.get(m.k);
    if (!a || id === this.g.net.localId) return;
    // zwei melden sich zugleich: der bessere Anspruch gilt
    if (old && old.id !== id && leads(old, { ...m, id })) return;
    if (a.v && !a.led && a.mine && !leads({ ...m, id }, a.mine)) return;
    this.far.set(m.k, { id, d: m.d, r: m.r, s: m.s, age: 0 });
    const key = CLOCK[a.id],
      v = m.s[6];
    if (key && v >= 0 && a.v) a[key] = v > (a[key] ?? v) + 2 && a[key] < 3 ? 0 : v;
  }

  /** nach dem Schritt: dem Stand des Führenden weich folgen */
  pull(a, dt) {
    const f = a.far;
    if (!f) return;
    const [x, y, z, yaw, walk] = f.s,
      jump = Math.hypot(x - a.px, y - a.py, z - a.pz) > 14,
      k = jump ? 1 : Math.min(1, dt * 6);
    a.px += (x - a.px) * k;
    a.py += (y - a.py) * k;
    a.pz += (z - a.pz) * k;
    a.yaw += ((((yaw - a.yaw) % TAU) + TAU * 1.5) % TAU - Math.PI) * k;
    // Ketten (Wurm, Drache) laufen selbst weiter und gleichen nur ihren Weg an
    if (a.want) {
      const at = walk + f.age * a.pace;
      a.walk += (at - a.walk) * (Math.abs(at - a.walk) > 20 ? 1 : Math.min(1, dt * 2));
    } else a.walk += (walk - a.walk) * (jump ? 1 : k);
  }
}

/** Säulenwandler: Er zieht bei jedem für sich umher, nur unter einem Reiter sehen ihn alle an derselben Stelle */
export function cleanStride(m) {
  const ok = (l, n) => Array.isArray(l) && l.length === n && l.every((v) => Number.isFinite(v) && Math.abs(v) < 1e7);
  return ok(m?.h, 3) && ok(m?.s, 6) ? { t: 'stride', h: m.h.slice(), s: m.s.slice() } : null;
}
export function sendStride(g, b, dt) {
  if ((b.sent = (b.sent ?? 0) - dt) > 0 || !g.remotePlayers?.avatars.size) return;
  b.sent = 0.15;
  const r2 = (v) => +v.toFixed(2);
  g.net.sendToHost({ t: 'stride', h: b.home.map(r2), s: [r2(b.x), r2(b.y), r2(b.z), +b.yaw.toFixed(3), r2(b.walk), b.moves ? 1 : 0] }, true);
}
/** beim Mitspieler: das Tier mit derselben Heimat folgt dem Reiter */
export function takeStride(life, msg) {
  const m = cleanStride(msg);
  if (!m) return;
  for (const o of life.live.values())
    for (const b of o.beasts) if (b.id === 'pillar' && b !== life.ride && Math.hypot(b.home[0] - m.h[0], b.home[1] - m.h[1], b.home[2] - m.h[2]) < 1.5) b.led = { s: m.s, age: 0 };
}
/** true = ein Mitspieler reitet darauf */
export function followStride(b, dt) {
  if (!b.led || (b.led.age += dt) > STALE) return (b.led = null), false;
  const [x, y, z, yaw, walk, moves] = b.led.s,
    k = Math.hypot(x - b.x, y - b.y, z - b.z) > 14 ? 1 : Math.min(1, dt * 7);
  b.x += (x - b.x) * k;
  b.y += (y - b.y) * k;
  b.z += (z - b.z) * k;
  b.yaw += ((((yaw - b.yaw) % TAU) + TAU * 1.5) % TAU - Math.PI) * k;
  b.walk += (walk - b.walk) * k;
  b.moves = !!moves;
  return true;
}
