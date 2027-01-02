/**
 * Erlernte Fähigkeiten beim Host (Werte: FEATS in Talents.js). Jede bekommt den Host des Abenteuers (A), den Spieler, seine
 * Blickrichtung f, die Fähigkeit q mit allen Verbesserungen und die Werte des Helden st.
 */
import { MOBS, bodyOf, toBody } from './Rules.js';

const r2 = (v) => Math.round(v * 100) / 100;
/** aus so vielen Grad zu jeder Seite fängt der Klingenwall Angriffe ab (Bogenmaß) */
const FRONT = 1.25;
/** Kälte bremst Gegner auf diesen Anteil ihres Tempos, Endgegner nur halb so stark */
const COLD = 0.5;

export const FEAT_RUN = {
  /** läuft mit dem Spieler mit und trifft jeden nur einmal */
  dash(A, pl, f, q) {
    const once = new Set();
    A.task(pl, { n: 6, every: 0.07 }, () => A.melee(pl, f.yaw, 2.3, 1.3, q.dmg, { push: 5, stun: q.stun, poise: 2.5, all: true, once }));
  },
  guard(A, pl, f, q) {
    Object.assign(pl.adv, { guard: A.time + q.time, guardDmg: q.dmg, guardAt: -99 });
  },
  leap(A, pl, f, q) {
    A.task(pl, { wait: q.wait }, () => A.blast(pl, pl.p[0], pl.p[1] + 0.3, pl.p[2], q.r, q.dmg, { push: 7, stun: q.stun, poise: 3.5, breaks: true }, 'quake'));
  },
  /** der Riss läuft über den Boden, steigt Stufen hinauf und endet an einer Wand */
  rift(A, pl, f, q) {
    const s = { x: pl.p[0], y: pl.p[1], z: pl.p[2], on: true },
      once = new Set();
    A.task(pl, { wait: 0.12, n: q.n, every: 0.11 }, () => {
      for (let i = 0; i < 2 && s.on; i++) {
        const x = s.x + (Math.sin(f.yaw) * q.step) / 2,
          z = s.z + (Math.cos(f.yaw) * q.step) / 2,
          y = A.floor(x, z, s.y, 1, 1, 3);
        if (y === null) s.on = false;
        else Object.assign(s, { x, y, z });
      }
      if (s.on) A.blast(pl, s.x, s.y + 0.3, s.z, q.r, q.dmg, { push: 4, stun: q.stun, poise: 3, once }, 'rift');
    });
  },
  /** Endgegner lassen sich nicht täuschen: Sie würden sich sonst in aller Ruhe erholen */
  smoke(A, pl, f, q) {
    const a = pl.adv;
    a.hide = A.time + q.time;
    a.first = q.first;
    for (const m of A.mobs.values()) {
      if (m.target !== pl.id || m.e === 2 || m.raid) continue;
      delete m.hate[pl.id];
      Object.assign(m, { target: null, lostTo: a.hide, lostBy: pl.id });
      if (m.s === 'wind') m.s = 'idle';
    }
    A.fx.push(['smoke', r2(pl.p[0]), r2(pl.p[1]), r2(pl.p[2]), q.time]);
  },
  mark(A, pl, f, q) {
    const m = inSight(A, pl, f, q.range);
    if (!m) return false;
    m.mark = { pl, to: A.time + q.time, more: q.more, burst: q.burst, r: q.r, sum: 0 };
    A.fx.push(['mark', m.id, q.time]);
  },
  vault(A, pl, f, q, st) {
    const fan = new Map();
    for (let i = 0; i < q.n; i++) A.fire(pl, f, (i - (q.n - 1) / 2) * 0.11, q.dmg, st.weapon, { kind: 'frost', fan, cold: q.cold, range: 16, head: 0, poise: 0.8 });
  },
  pierce(A, pl, f, q, st) {
    A.fire(pl, f, 0, q.dmg, st.weapon, { kind: 'lance', range: q.range, fast: 52, hits: new Set(), keep: 0.8, wide: 0.45, tall: 0.45, push: 5, poise: 3 });
  },
  nova(A, pl, f, q) {
    A.blast(pl, pl.p[0], pl.p[1] + 0.4, pl.p[2], q.r, q.dmg, { push: 2, stun: q.stun, cold: q.cold, poise: 2.5 }, 'ice');
  },
  /** erst das Ziel im Fadenkreuz, dann immer der nächste noch nicht getroffene */
  chain(A, pl, f, q) {
    let m = inSight(A, pl, f, q.range);
    if (!m) return false;
    let from = [pl.p[0] + f.x * 0.5, pl.p[1] + 1.3, pl.p[2] + f.z * 0.5],
      dmg = q.dmg;
    const hit = new Set();
    for (let i = 0; i <= q.n && m; i++) {
      const b = bodyOf(m),
        to = [m.x, m.y + b.h * 0.6, m.z];
      A.fx.push(['bolt', ...from.map(r2), ...to.map(r2)]);
      hit.add(m);
      const last = m;
      A.strike(pl, m, dmg, { stun: 0.25, poise: 2 });
      dmg *= q.keep;
      from = to;
      m = nearest(A, last, q.jump, hit);
    }
  },
};

/** Gegner im Fadenkreuz: der erste auf dem Blickstrahl, sonst der beste in einem schmalen Kegel */
export function inSight(A, pl, f, range) {
  const [px, py, pz] = pl.p,
    eye = py + 1.5;
  let best = null,
    rank = 0.3;
  for (const m of A.mobs.values()) {
    const b = bodyOf(m),
      { dx, dz, d } = toBody(m, b, px, pz);
    if (d - b.r > range) continue;
    const y = m.y + b.h * 0.55 - eye,
      len = Math.hypot(dx, y, dz) || 1,
      // Abstand des Blickstrahls von der Mitte, in Körperbreiten zählt er weniger
      off = Math.acos(Math.max(-1, Math.min(1, (dx * f.x + y * f.y + dz * f.z) / len))) - Math.atan2(Math.max(b.r, b.h * 0.4), len);
    const r = Math.max(0, off) + d * 0.002;
    if (r < rank && A.open(px, eye, pz, m, b)) {
      rank = r;
      best = m;
    }
  }
  return best;
}
/** nächster noch nicht getroffener Gegner um m herum, mit freier Sicht; friedliche Tiere bleiben außen vor */
export function nearest(A, m, range, hit) {
  let best = null,
    min = range;
  const y = m.y + bodyOf(m).h * 0.6;
  for (const o of A.mobs.values()) {
    if (o === m || hit?.has(o) || (MOBS[o.k].temper && !o.target)) continue;
    const b = bodyOf(o),
      d = toBody(o, b, m.x, m.z).d - b.r;
    if (d < min && Math.abs(o.y - m.y) < 5 && A.open(m.x, y, m.z, o, b)) {
      min = d;
      best = o;
    }
  }
  return best;
}

/** Klingenwall: kommt der Angriff von vorn? Dann prallt er ab; der Angreifer bekommt ihn höchstens dreimal je Sekunde zurück */
export function parry(A, pl, from) {
  const a = pl.adv,
    dx = from.x - pl.p[0],
    dz = from.z - pl.p[2],
    off = Math.atan2(dx, dz) - (pl.yaw || 0);
  if (Math.hypot(dx, dz) > 0.5 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > FRONT) return false;
  A.fx.push(['block', pl.id]);
  if (A.time - a.guardAt > 0.33) {
    const m = [...A.mobs.values()].find((o) => Math.abs(o.x - from.x) + Math.abs(o.z - from.z) < 0.05);
    if (m) {
      a.guardAt = A.time;
      const d = Math.hypot(m.x - pl.p[0], m.z - pl.p[2]) || 1;
      A.strike(pl, m, a.guardDmg, { push: 4, breaks: true, poise: 2, dir: [(m.x - pl.p[0]) / d, (m.z - pl.p[2]) / d] });
    }
  }
  return true;
}

/** Todesmal: am Ende oder beim Tod des Gezeichneten trifft ein Teil des gesammelten Schadens alle in der Nähe */
export function burstMark(A, m) {
  const k = m.mark;
  m.mark = null;
  const n = Math.round(k.sum * k.burst),
    b = bodyOf(m),
    y = m.y + b.h * 0.5;
  A.fx.push(['blast', r2(m.x), r2(y), r2(m.z), k.r, 'mark']);
  if (n < 1) return;
  for (const o of [...A.mobs.values()]) {
    if (o === m || (MOBS[o.k].temper && !o.target)) continue;
    const q = bodyOf(o);
    if (toBody(o, q, m.x, m.z).d > k.r + q.r || Math.abs(o.y - m.y) > 4 || !A.open(m.x, y, m.z, o, q)) continue;
    A.wound(o, n, k.pl, 'mark');
  }
  if (A.mobs.has(m.id)) A.wound(m, n, k.pl, 'mark');
}

/** Gegner unterkühlen: Er läuft eine Weile langsamer */
export function chill(A, m, secs) {
  if (!(m.cold > A.time)) A.fx.push(['cold', m.id]);
  const k = 1 - (1 - COLD) * (m.e === 2 ? 0.5 : 1);
  m.coldK = m.cold > A.time ? Math.min(m.coldK, k) : k;
  m.cold = Math.max(m.cold || 0, A.time + secs);
}
