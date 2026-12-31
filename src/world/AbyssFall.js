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
    if (stands && !P.grapple) {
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

  back(limit) {
    const g = this.game,
      P = g.player,
      foot = g.playerState.abyssFoot,
      // wer von weit oben kam, landet an seiner tiefsten Stelle
      to = this.safe && (!foot || this.safe[1] < foot[1] + 60) ? this.safe : foot || this.safe;
    this.state.reset();
    this.y = undefined;
    this.show(0);
    if (!to) return;
    P.setPosition({ x: to[0], y: to[1] + 0.1, z: to[2] });
    P.vel.set(0, 0, 0);
    this.touch.flash('fog', 1500);
    this.touch.hiss(0, 900, 200, 1.1, 0.7);
    const now = performance.now();
    if (now - (this.told ?? -1e9) < 20000) return;
    this.told = now;
    g.ui.toast(`Der Wind wirft dich zurück. In unbekannter Tiefe trägt er dich nur ${Math.floor(limit)} m weit.`, 'info', 6000);
    g.ui.toast('Leuchtende Eingänge in der Wand führen zu Treppen nach unten. Auch Plattformen in der Nähe helfen dir weiter.', 'info', 8000);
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
