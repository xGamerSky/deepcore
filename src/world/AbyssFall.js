/**
 * Unbekannte Tiefe: Der Aufwind trägt einen nur dorthin zurück, wo man schon einmal gestanden hat. Neue Tiefe will zu Fuß
 * erreicht sein – über den Pfad, die Felstreppen (AbyssSteps.js), Terrassen und Länder. Ein Sprung reicht gerade bis zur
 * nächsten Plattform; wer weiter fällt, den wirft der Abgrund zurück auf festen Boden. Verloren geht dabei nichts.
 *
 * Eine Windung des Pfads ist 40 m hoch. Die Sprungweite bleibt immer darunter, sonst ließe sich der Weg einfach überspringen.
 */
import { tr } from '../core/i18n.js';

/** freier Fall in unbekannter Tiefe (m), dazu je Taucherrang und mit Tiefenanzug */
export const FALL_FREE = 24,
  FALL_RANK = 1,
  FALL_SUIT = 5;
/** Der letzte Sprung durch das Loch in die Kernkammer ist frei */
const LAST_LEAP = 24850;
export const fallLimit = (rank = 0, suit = false) => FALL_FREE + Math.min(7, rank) * FALL_RANK + (suit ? FALL_SUIT : 0);

/** fester Boden mitten unter den Füßen und Platz für den Kopf; eine Kante, an der man gerade abrutscht, zählt nicht */
export function firm(w, x, y, z) {
  const [X, Y, Z] = [Math.floor(x), Math.floor(y + 0.1), Math.floor(z)];
  return w.isSolid(X, Math.floor(y - 0.4), Z) && !w.isSolid(X, Y + 1, Z);
}
/** dieselbe Stelle oder die nächste feste daneben, sonst null */
export function firmNear(w, [x, y, z]) {
  if (firm(w, x, y, z)) return [x, y, z];
  const [X, Y, Z] = [Math.floor(x), Math.round(y), Math.floor(z)];
  let best = null,
    far = 1e9;
  for (let dx = -3; dx <= 3; dx++)
    for (let dz = -3; dz <= 3; dz++)
      for (let dy = -2; dy <= 2; dy++) {
        const q = dx * dx + dz * dz + dy * dy * 1.5;
        if (q < far && firm(w, X + dx, Y + dy, Z + dz) && !w.isSolid(X + dx, Y + dy, Z + dz)) (far = q), (best = [X + dx + 0.5, Y + dy, Z + dz + 0.5]);
      }
  return best;
}
/** Pfad vor der nächsten Felstreppe, nicht tiefer als die Ausgangsstelle: { at, yaw } */
export function pathNear(w, A, [x, y, z]) {
  const depth = -y,
    list = A.steps
      .between(depth - 130, depth + 2)
      .filter((s) => !s.open && s.d0 <= depth + 2)
      .map((s) => ({ s, q: Math.hypot(A.x + s.u * s.in0 - x, A.z + s.v * s.in0 - z) + (depth - s.d0) * 3 }))
      .sort((a, b) => a.q - b.q);
  for (const { s } of list.slice(0, 12))
    for (let r = s.in0 + 1; r > s.in0 - 8; r--)
      for (const dy of [0, 1, -1]) {
        const at = [Math.floor(A.x + s.u * r) + 0.5, -s.d0 + dy, Math.floor(A.z + s.v * r) + 0.5];
        if (firm(w, ...at) && !w.isSolid(Math.floor(at[0]), at[1], Math.floor(at[2]))) return { at, yaw: Math.atan2(s.u, s.v), s };
      }
  return null;
}

/** Reine Rechnung, ohne Bild und Ton */
export class FallState {
  constructor() {
    this.foot = null;
    this.over = 0;
  }
  /**
   * @param {number} y       Höhe des Spielers
   * @param {boolean} stands steht, klettert oder reitet
   * @param {number} known   tiefste Stelle, an der man schon gestanden hat (m, positiv)
   * @param {number} limit   erlaubter Fall
   * @returns {boolean} zu weit gefallen
   */
  step(y, stands, known, limit) {
    if (stands || this.foot === null) this.foot = y;
    this.over = Math.max(0, Math.min(this.foot, -1 - known) - y);
    this.share = this.over / limit;
    return this.over > limit && -1 - y < LAST_LEAP;
  }
  reset() {
    this.foot = null;
    this.over = this.share = 0;
  }
}

export class AbyssFall {
  constructor(game, touch) {
    this.game = game;
    this.touch = touch;
    this.state = new FallState();
    this.safe = null;
  }

  update(dt, ring, rank) {
    const g = this.game,
      P = g.player,
      p = P.pos,
      s = this.state;
    if (P.seatPos || P.flyHack || p.y > 40) {
      s.reset();
      return this.show(0);
    }
    const me = g.playerState,
      foot = me.abyssFoot,
      stands = P.onGround || P.onLadder || !!P.mount || !!P.grapple || (P.inFluid && this.shallow(p)),
      limit = fallLimit(rank, !!me.gear?.divesuit);
    // Sprung über viele Meter: Portal, Rückkehr, Befehl
    if (this.y === undefined || Math.abs(p.y - this.y) > 15) s.reset();
    this.y = p.y;
    if (stands && !P.grapple && !P.mount && firm(g.state.world, p.x, p.y, p.z)) {
      this.safe = [p.x, p.y, p.z];
      if (-1 - p.y > (foot?.[3] || 0)) me.abyssFoot = [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1), Math.round(-1 - p.y)];
    }
    // neben dem Schacht, etwa im selbst gegrabenen Stollen, gilt nichts davon
    if (!ring) {
      s.foot = p.y;
      return this.show(0);
    }
    if (s.step(p.y, stands, me.abyssFoot?.[3] || 0, limit)) return this.back(limit);
    this.show(s.share, limit - s.over);
    if (s.share > 0.4 && (this.t = (this.t || 0) - dt) < 0) (this.t = 0.5), this.touch.hiss(0, 260 + s.share * 500, 160, 0.6, 0.25 + s.share * 0.4);
  }

  /** Becken und Seen fangen einen auf, ein Wasserfall nicht */
  shallow(p) {
    const w = this.game.state.world,
      [x, y, z] = [p.x, p.y, p.z].map(Math.floor);
    for (let k = 0; k < 7; k++) if (w.isSolid(x, y - k, z)) return true;
    return false;
  }

  /**
   * Zurück auf festen Boden. Von einer einsamen Plattform käme man sonst nie weiter: Nach dem ersten Mal bietet E den Weg
   * zum Pfad an, beim dritten Mal an derselben Stelle (oder wenn dort kein Halt ist) geht es von selbst dorthin.
   */
  back(limit) {
    const g = this.game,
      foot = g.playerState.abyssFoot,
      w = g.state.world,
      now = performance.now(),
      // wer von weit oben kam, landet an seiner tiefsten Stelle
      want = this.safe && (!foot || this.safe[1] < foot[1] + 60) ? this.safe : foot || this.safe;
    let to = want && firmNear(w, want);
    if (to && this.last && Math.hypot(to[0] - this.last.at[0], to[1] - this.last.at[1], to[2] - this.last.at[2]) < 20) this.last.n++;
    else this.last = { at: to || [0, 1e9, 0], n: 1 };
    const path = pathNear(w, w.gen.abyss, to || want || [g.player.pos.x, g.player.pos.y, g.player.pos.z]);
    this.offer = null;
    if (path && (!to || this.last.n > 2)) return this.toPath(path);
    to ||= want;
    if (!to) return false;
    this.put(to);
    if (path) this.offer = { path, at: to, until: now + 60000 };
    if (now - (this.told ?? -1e9) < 20000) return true;
    this.told = now;
    g.ui.toast(`Der Wind wirft dich zurück. In unbekannter Tiefe trägt er dich nur ${Math.floor(limit)} m weit.`, 'info', 6000);
    if (path) g.ui.toast('Kommst du hier nicht weiter? Mit E trägt dich der Wind auf den Pfad zur nächsten Felstreppe.', 'info', 9000);
    return true;
  }

  put(to, yaw) {
    const P = this.game.player;
    this.state.reset();
    this.y = undefined;
    this.show(0);
    P.setPosition({ x: to[0], y: to[1] + 0.1, z: to[2], yaw });
    P.vel.set(0, 0, 0);
    this.touch.flash('fog', 1500);
    this.touch.hiss(0, 900, 200, 1.1, 0.7);
  }

  /** auf den Pfad, mit Blick auf den Eingang der Felstreppe */
  toPath(path) {
    this.offer = this.last = null;
    this.safe = path.at;
    this.put(path.at, path.yaw);
    this.game.ui.toast('Der Wind setzt dich auf dem Pfad ab. Vor dir liegt eine Felstreppe, die nach unten führt.', 'good', 8000);
    return true;
  }

  /** Angebot nach einem Rückwurf, solange man noch in der Nähe steht */
  spot(p) {
    const o = this.offer;
    if (!o) return null;
    if (performance.now() > o.until || Math.hypot(p.x - o.at[0], p.y - o.at[1], p.z - o.at[2]) > 20) return (this.offer = null);
    return { kind: 'site', label: '<span class="key">E</span>Zum Pfad tragen lassen', act: () => this.toPath(o.path) };
  }

  show(k, left = 0) {
    if (!this.el) {
      if (k < 0.3) return;
      this.el = document.createElement('div');
      this.el.id = 'abyss-fall';
      this.el.innerHTML = `<div class="cu-veil"></div><div class="cu-box"><b>${tr('Unbekannte Tiefe')}</b><i><u></u></i><span></span></div>`;
      document.getElementById('hud').appendChild(this.el);
    }
    const on = k >= 0.3,
      m = Math.max(0, Math.ceil(left));
    if (!on && !this.on) return;
    this.on = on;
    this.el.children[0].style.opacity = on ? Math.min(1, (k - 0.3) * 1.4).toFixed(2) : 0;
    this.el.children[1].classList.toggle('on', on);
    if (!on) return;
    this.el.querySelector('u').style.width = Math.max(0, 100 - k * 100).toFixed(0) + '%';
    if (m !== this.m) this.el.querySelector('span').textContent = tr(`Such dir festen Boden: noch ${(this.m = m)} m`);
  }

  dispose() {
    this.el?.remove();
    this.el = null;
  }
}
