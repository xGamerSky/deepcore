/**
 * Der Fluch des Abgrunds: Wer auf Vorago zu schnell aufsteigt, dem wird schwindlig. Je tiefer der Ring, desto stärker.
 * Er tut niemandem weh: Man wird nur langsamer und sieht schlechter, bis man kurz ausruht. Es geht nichts verloren.
 *
 * `low` ist die Höhe, an die sich der Körper gewöhnt hat. Sie folgt beim Abstieg sofort, beim Aufstieg nur langsam und in
 * Ruhe schneller. Erst wenn man weiter als `free` Meter darüber ist, beginnt der Fluch. Portal und Rückkehr zählen nicht.
 */
import { CURSE_FROM } from './Abyss.js';
import { tr } from '../core/i18n.js';

/** je Ring: [freie Meter, größte Stärke 0–1] */
export const CURSE_RINGS = [[30, 0.35], [27, 0.5], [25, 0.6], [23, 0.7], [21, 0.8], [19, 0.9], [17, 1], [16, 1]];
/** Gewöhnung in m/s: beim Klettern und in Ruhe */
const SLOW = 1,
  REST = 7,
  REST_AFTER = 0.9;
/** Tiefenanzug: mehr Spielraum, schwächere Wirkung */
export const SUIT_FREE = 1.7,
  SUIT_EASE = 0.55;

/**
 * Wie er sich je Ring anfühlt (jeweils bei voller Stärke): sway Wanken, blur Unschärfe, grey Farben verblassen, hue Farbstich
 * (Grad), dark Dunkel vom Rand her, mute Geräusche verstummen, ghosts Trugbilder, voices falsche Geräusche, slow Trägheit.
 */
// prettier-ignore
export const CURSE_FEEL = [
  { name: 'Schwindel',      sway: 1,   blur: 0.5, grey: 0.1,  hue: 0,   dark: 0.5, mute: 0,   ghosts: 0, voices: 0,   slow: 0.3 },
  { name: 'Höhenrausch',    sway: 1.5, blur: 1,   grey: 0,    hue: 45,  dark: 0.4, mute: 0.1, ghosts: 0, voices: 0.2, slow: 0.35 },
  { name: 'Trugbilder',     sway: 0.5, blur: 0.3, grey: 0.3,  hue: 0,   dark: 0.5, mute: 0.2, ghosts: 1, voices: 1,   slow: 0.3 },
  { name: 'Doppelsehen',    sway: 0.8, blur: 0.6, grey: 0,    hue: -40, dark: 0.4, mute: 0.2, ghosts: 0, voices: 0.3, slow: 0.4, twice: 1 },
  { name: 'Verblassen',     sway: 0.4, blur: 0.4, grey: 1,    hue: 0,   dark: 0.5, mute: 0.8, ghosts: 0, voices: 0,   slow: 0.45 },
  { name: 'Große Stille',   sway: 0.4, blur: 0.8, grey: 0.6,  hue: 20,  dark: 0.8, mute: 1,   ghosts: 0.4, voices: 0, slow: 0.55 },
  { name: 'Sternenblind',   sway: 0.8, blur: 1.1, grey: 0.7,  hue: 60,  dark: 1.2, mute: 0.9, ghosts: 0.6, voices: 0.6, slow: 0.5, twice: 0.6 },
  { name: 'Ruf der Tiefe',  sway: 1,   blur: 1,   grey: 0.8,  hue: 0,   dark: 1.3, mute: 0.9, ghosts: 1, voices: 1,   slow: 0.5, twice: 0.6 },
];
/** Trugbilder: Umrisse am Rand des Blickfelds */
const SHAPES = [
  'M50 6c10 0 14 9 13 18l-3 9c14 4 20 15 22 30l5 37H13l5-37c2-15 8-26 22-30l-3-9C36 15 40 6 50 6Z',
  'M8 60C20 30 34 44 50 46 66 44 80 30 92 60 76 54 66 64 56 62l4 34H40l4-34C34 64 24 54 8 60Z',
  'M50 12c22 0 34 16 32 34-1 12-8 18-8 28l4 24-10-14-6 14-8-14-6 14-8-14-8 14 2-26c0-10-10-14-11-26C22 28 28 12 50 12Z',
];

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
   * @param {number} ease   Erholung schneller: warmes Kelchwasser 3, sonst 1
   * @returns Stärke 0–1
   */
  step(dt, y, ring, suit = false, rank = 0, ease = 1) {
    const [free0, max0] = CURSE_RINGS[Math.min(ring, CURSE_RINGS.length - 1)],
      free = free0 * (suit ? SUIT_FREE : 1) * (1 + rank * 0.06),
      max = max0 * (suit ? SUIT_EASE : 1);
    // Sprung über viele Meter: Portal, Rückkehr, Befehl
    if (this.low === null || Math.abs(y - this.y) > 15) this.low = y;
    const v = dt > 0 ? (y - (this.y ?? y)) / dt : 0;
    this.y = y;
    this.still = Math.abs(v) < 0.4 ? this.still + dt : 0;
    this.resting = this.still > REST_AFTER;
    this.low = Math.min(y, this.low + (this.resting || ease > 1 ? REST * ease : SLOW) * dt);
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

  /** @param peace  Hier ruht der Fluch: Stille Wiese, Läuten der Großen Glocke oder ein Relikt */
  update(dt, ring, depth, peace = false) {
    const g = this.game,
      s = this.state,
      P = g.player;
    // Der Fluch liegt über dem ganzen Planeten, auch in Stollen neben dem Schacht
    const on = depth > CURSE_FROM && !P.seatPos && !P.mount && !P.flyHack && !peace,
      i = (this.i = g.state.world.gen.abyss.ringAt(Math.max(0, depth)).i),
      warm = i === 3 && P.inFluid === 1;
    if (!on) {
      s.low = null;
      s.level = Math.max(0, s.level - dt * 0.6);
      s.climb = 0;
      s.resting = false;
    } else s.step(dt, P.pos.y, i, !!g.playerState.gear?.divesuit, this.rank() + (this.bonus || 0), warm ? 3 : 1);
    this.peace = peace && depth > CURSE_FROM;
    this.warm = warm;
    const k = s.level,
      F = CURSE_FEEL[i];
    this.t += dt;
    P.curse = 1 - k * F.slow;
    // Schwindel: Bild wankt langsam; ohne Fluch steht es exakt gerade
    P.sway = k > 0.01 ? Math.sin(this.t * 1.1) * 0.075 * k * F.sway : 0;
    P.swayYaw = k > 0.01 ? Math.sin(this.t * 0.73) * 0.03 * k * F.sway : 0;
    this.listen(k * F.mute);
    if (k > 0.3) this.trick(dt, k, F);
    this.show(k, on && s.climb > 0.55, F);
  }

  /** Geräusche werden leiser; die Einstellung des Spielers bleibt gemerkt */
  listen(m) {
    const snd = this.game.sound;
    if (!snd) return;
    if (m > 0.02 || this.heard !== undefined) {
      if (this.heard === undefined || snd.volume !== this.set) this.heard = snd.volume;
      snd.volume = this.set = this.heard * (1 - m * 0.9);
      if (m <= 0.02) {
        snd.volume = this.heard;
        this.heard = undefined;
      }
    }
  }

  /** Trugbilder huschen durchs Blickfeld, Geräusche kommen von nirgendwo */
  trick(dt, k, F) {
    const snd = this.game.sound;
    if (F.voices && Math.random() < dt * 0.55 * k * F.voices) {
      const n = Math.floor(Math.random() * 4);
      if (n === 0) for (let i = 0; i < 4; i++) setTimeout(() => snd._ensure() && snd._noise(snd.ctx.currentTime, 0.12, 'lowpass', 420, 160, snd.volume * 0.7), i * 420);
      else if (n === 1) [311, 294, 262].forEach((f, i) => setTimeout(() => snd.chime(f, 0.35), i * 520));
      else if (n === 2) snd.playFx('swim', 0.7);
      else [520, 470, 560].forEach((f, i) => setTimeout(() => snd._ensure() && snd._tone(snd.ctx.currentTime, 0.3, 'triangle', f, f * 0.8, snd.volume * 0.12), i * 260));
    }
    if (F.ghosts && this.el && Math.random() < dt * 0.9 * k * F.ghosts && this.el.querySelectorAll('.cu-ghost').length < 3) {
      const e = document.createElement('div'),
        left = Math.random() < 0.5;
      e.className = 'cu-ghost';
      e.style.cssText = `left:${left ? 2 + Math.random() * 24 : 70 + Math.random() * 24}%;top:${18 + Math.random() * 40}%;width:${9 + Math.random() * 12}vh;--dx:${left ? 40 : -40}px`;
      e.innerHTML = `<svg viewBox="0 0 100 100"><path d="${SHAPES[Math.floor(Math.random() * SHAPES.length)]}"/><circle cx="43" cy="26" r="2.4"/><circle cx="57" cy="26" r="2.4"/></svg>`;
      this.el.appendChild(e);
      setTimeout(() => e.remove(), 2600);
    }
  }

  show(k, warn, F) {
    const c = this.game.engine.getRenderingCanvas(),
      q = k > 0.08 ? Math.round(k * 20) / 20 : 0,
      twice = q && F.twice ? Math.round(Math.sin(this.t * 0.9) * 3 + 6) * q * F.twice : 0,
      key = `${q},${this.i},${Math.round(twice)}`;
    if (key !== this.key) {
      this.key = key;
      const p = [];
      if (q) {
        if (F.blur) p.push(`blur(${(q * 2.4 * F.blur).toFixed(1)}px)`);
        if (F.grey) p.push(`saturate(${(1 - q * F.grey).toFixed(2)})`);
        if (F.hue) p.push(`hue-rotate(${Math.round(q * F.hue)}deg)`);
      }
      c.style.filter = p.join(' ');
      // das Bild dehnt sich und zieht sich zusammen
      c.style.transform = twice ? `scale(${(1 + twice * 0.004).toFixed(3)}, ${(1 - twice * 0.002).toFixed(3)})` : '';
    }
    if (!this.el) {
      if (!warn && k <= 0.01 && !this.peace) return;
      this.el = document.createElement('div');
      this.el.id = 'curse';
      this.el.innerHTML = '<div class="cu-veil"></div><div class="cu-box"><b></b><i><u></u></i><span></span></div>';
      document.getElementById('hud').appendChild(this.el);
    }
    const s = this.state,
      box = this.el.children[1];
    this.el.dataset.ring = this.i;
    this.el.children[0].style.opacity = Math.min(1, k * 1.15 * F.dark).toFixed(2);
    box.classList.toggle('on', warn || k > 0.02);
    box.classList.toggle('hit', k > 0.02);
    if (F.name !== this.name) box.querySelector('b').textContent = `${tr('Fluch des Abgrunds')}: ${tr((this.name = F.name))}`;
    box.querySelector('u').style.width = Math.min(100, (s.climb || 0) * 50).toFixed(0) + '%';
    const text = this.warm ? 'Das warme Wasser tut gut' : k > 0.02 ? (s.resting ? 'Es wird besser …' : 'Bleib kurz stehen und ruh dich aus') : s.resting ? 'Du gewöhnst dich an die Höhe' : 'Du steigst zu schnell auf';
    if (text !== this.text) box.querySelector('span').textContent = this.text = text;
  }

  dispose() {
    const P = this.game.player;
    P.curse = 1;
    P.sway = P.swayYaw = 0;
    this.listen(0);
    const c = this.game.engine.getRenderingCanvas();
    c.style.filter = c.style.transform = '';
    this.el?.remove();
    this.el = null;
  }
}
