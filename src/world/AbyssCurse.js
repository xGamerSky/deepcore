/**
 * Der Fluch des Abgrunds: Wer auf Vorago zu schnell aufsteigt, dem wird schwindlig. Je tiefer der Ring, desto stärker.
 * Er tut niemandem weh: Man wird nur langsamer und sieht schlechter, bis man kurz ausruht. Es geht nichts verloren.
 *
 * `low` ist die Höhe, an die sich der Körper gewöhnt hat. Sie folgt beim Abstieg sofort, beim Aufstieg nur langsam und in
 * Ruhe schneller. Erst wenn man weiter als `free` Meter darüber ist, beginnt der Fluch. Portal und Rückkehr zählen nicht.
 */
export const CURSE_FROM = 150;
/** je Ring: [freie Meter, größte Stärke 0–1] */
export const CURSE_RINGS = [[30, 0.35], [27, 0.5], [25, 0.6], [23, 0.7], [21, 0.8], [19, 0.9], [17, 1], [16, 1]];
/** Gewöhnung in m/s: beim Klettern und in Ruhe */
const SLOW = 1,
  REST = 7,
  REST_AFTER = 0.9;
/** Tiefenanzug: mehr Spielraum, schwächere Wirkung */
export const SUIT_FREE = 1.7,
  SUIT_EASE = 0.55;

/** Reine Rechnung, ohne Bild und Ton */
export class CurseState {
  constructor() {
    this.low = null;
    this.level = 0;
    this.still = 0;
  }
  /**
   * @param {number} y      Höhe des Spielers
   * @param {number} ring   Nummer des Rings
   * @param {boolean} suit  trägt den Tiefenanzug
   * @param {number} rank   Taucherrang 0–7: je Rang 6 % mehr Spielraum
   * @returns Stärke 0–1
   */
  step(dt, y, ring, suit = false, rank = 0) {
    const [free0, max0] = CURSE_RINGS[Math.min(ring, CURSE_RINGS.length - 1)],
      free = free0 * (suit ? SUIT_FREE : 1) * (1 + rank * 0.06),
      max = max0 * (suit ? SUIT_EASE : 1);
    // Sprung über viele Meter: Portal, Rückkehr, Befehl
    if (this.low === null || Math.abs(y - this.y) > 15) this.low = y;
    const v = dt > 0 ? (y - (this.y ?? y)) / dt : 0;
    this.y = y;
    this.still = Math.abs(v) < 0.4 ? this.still + dt : 0;
    this.resting = this.still > REST_AFTER;
    this.low = Math.min(y, this.low + (this.resting ? REST : SLOW) * dt);
    this.climb = (y - this.low) / free;
    const goal = max * Math.max(0, Math.min(1, this.climb - 1));
    this.level += Math.max(-dt * 0.45, Math.min(dt * 0.5, goal - this.level));
    return this.level;
  }
  reset() {
    this.low = null;
    this.level = this.climb = 0;
  }
}

export class AbyssCurse {
  constructor(game) {
    this.game = game;
    this.state = new CurseState();
    this.t = 0;
  }

  /** Taucherrang: der tiefste Ring, den man je betreten hat */
  rank() {
    const l = this.game.playerState.deepPlaces || [];
    if (l.length !== this.known) {
      this.known = l.length;
      this.best = Math.max(0, ...l.filter((k) => k.startsWith('vorago:ring')).map((k) => +k.slice(11)));
    }
    return this.best || 0;
  }

  update(dt, ring, depth) {
    const g = this.game,
      s = this.state,
      P = g.player;
    // Der Fluch liegt über dem ganzen Planeten, auch in Stollen neben dem Schacht
    const on = depth > CURSE_FROM && !P.seatPos && !P.flyHack;
    if (!on) {
      s.low = null;
      s.level = Math.max(0, s.level - dt * 0.6);
      s.climb = 0;
      s.resting = false;
    } else s.step(dt, P.pos.y, g.state.world.gen.abyss.ringAt(depth).i, !!g.playerState.gear?.divesuit, this.rank());
    const k = s.level;
    this.t += dt;
    P.curse = 1 - k * 0.45;
    // Schwindel: Bild wankt langsam; ohne Fluch steht es exakt gerade
    P.sway = k > 0.01 ? Math.sin(this.t * 1.1) * 0.075 * k : 0;
    P.swayYaw = k > 0.01 ? Math.sin(this.t * 0.73) * 0.03 * k : 0;
    this.show(k, on && s.climb > 0.55);
  }

  show(k, warn) {
    const c = this.game.engine.getRenderingCanvas();
    const blur = k > 0.12 ? Math.round((k - 0.12) * 28) / 10 : 0;
    if (blur !== this.blur) {
      this.blur = blur;
      c.style.filter = blur ? `blur(${blur}px) saturate(${(1 - k * 0.45).toFixed(2)})` : '';
    }
    if (!this.el) {
      if (!warn && k <= 0.01) return;
      this.el = document.createElement('div');
      this.el.id = 'curse';
      this.el.innerHTML = '<div class="cu-veil"></div><div class="cu-box"><b>Fluch des Abgrunds</b><i><u></u></i><span></span></div>';
      document.getElementById('hud').appendChild(this.el);
    }
    const s = this.state,
      box = this.el.children[1];
    this.el.children[0].style.opacity = Math.min(1, k * 1.15).toFixed(2);
    box.classList.toggle('on', warn || k > 0.02);
    box.classList.toggle('hit', k > 0.02);
    box.querySelector('u').style.width = Math.min(100, (s.climb || 0) * 50).toFixed(0) + '%';
    const text = k > 0.02 ? (s.resting ? 'Es wird besser …' : 'Bleib kurz stehen und ruh dich aus') : s.resting ? 'Du gewöhnst dich an die Höhe' : 'Du steigst zu schnell auf';
    if (text !== this.text) box.querySelector('span').textContent = this.text = text;
  }

  dispose() {
    const P = this.game.player;
    P.curse = 1;
    P.sway = P.swayYaw = 0;
    this.game.engine.getRenderingCanvas().style.filter = '';
    this.el?.remove();
    this.el = null;
  }
}
