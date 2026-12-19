/**
 * Generative Hintergrundmusik (komplett synthetisiert, keine Audiodateien):
 * Je nach Ort und Tageszeit wird eine Stimmung gewählt – Tag, Nacht, Höhle, Tiefe.
 * Ein Stück dauert ein paar Minuten, danach folgt eine Pause (wie bei ruhigen Sandbox-Spielen),
 * damit die Musik nicht nervt. Wechselt der Ort deutlich, blendet das Stück sanft aus.
 */

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** Akkorde als MIDI-Noten (tiefster Ton = Bass) */
const MOODS = {
  day: {
    bpm: 76,
    chords: [
      [48, 55, 64, 71], // Cmaj7
      [45, 52, 60, 67], // Am7
      [41, 57, 64, 69], // Fmaj7
      [43, 55, 62, 69], // G6/9
      [40, 55, 59, 64], // Em
      [41, 53, 60, 69], // F
    ],
    scale: [60, 62, 64, 67, 69, 72, 74, 76, 79],
    arp: 0.55,
    bell: 0.06,
    pad: 0.5,
    bright: 1600,
  },
  night: {
    bpm: 58,
    chords: [
      [45, 57, 64, 71], // Am9
      [41, 57, 60, 64], // Fmaj7
      [48, 55, 64, 67], // C
      [40, 55, 62, 67], // Em7
    ],
    scale: [57, 60, 62, 64, 67, 69, 72, 76],
    arp: 0.25,
    bell: 0.1,
    pad: 0.55,
    bright: 1000,
  },
  cave: {
    bpm: 60,
    chords: [
      [38, 53, 57, 64], // Dm9
      [34, 53, 58, 62], // Bbmaj7
      [36, 55, 60, 64], // C
      [33, 52, 57, 60], // Am
    ],
    scale: [62, 64, 65, 67, 69, 72, 74],
    arp: 0.22,
    bell: 0.05,
    pad: 0.6,
    bright: 750,
  },
  deep: {
    bpm: 48,
    chords: [
      [36, 51, 55, 62], // Cm(add9)
      [32, 51, 56, 60], // Abmaj7
      [29, 48, 53, 56], // Fm
      [31, 50, 55, 59], // G
    ],
    scale: [60, 62, 63, 67, 68, 71],
    arp: 0.12,
    bell: 0.08,
    pad: 0.65,
    bright: 520,
  },
};

export class Music {
  constructor(sound) {
    this.sound = sound;
    this.volume = 0.2; // wird von Game.applySettings überschrieben
    this.mood = null;
    this.want = 'day';
    this.playing = false;
    this.rest = 10; // kurze Pause nach dem Laden
    this.bar = 0;
    this.bars = 0;
    this.nextBeat = 0;
    this.beat = 0;
    this.progression = [];
    this.out = null;
    this.fading = false;
  }

  _ensure() {
    if (this.out) return this.sound.ctx;
    const ctx = this.sound.ctx;
    if (!ctx) return null;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.bus = ctx.createGain();
    // Weiter Raumklang: Verzögerung mit Rückkopplung, dumpf gefiltert
    const dl = ctx.createDelay(1);
    dl.delayTime.value = 0.37;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    const wet = ctx.createGain();
    wet.gain.value = 0.45;
    this.bus.connect(this.out);
    this.bus.connect(dl);
    dl.connect(lp);
    lp.connect(fb);
    fb.connect(dl);
    lp.connect(wet);
    wet.connect(this.out);
    this.out.connect(ctx.destination);
    return ctx;
  }

  setVolume(v) {
    this.volume = v;
    if (this.out && this.playing && !this.fading) this.out.gain.setTargetAtTime(this._level(), this.sound.ctx.currentTime, 0.3);
  }

  _level() {
    return this.volume * 0.7;
  }

  /** Stimmung aus Tiefe und Tageszeit */
  static moodFor(depth, night) {
    if (depth >= 250) return 'deep';
    if (depth >= 6) return 'cave';
    return night ? 'night' : 'day';
  }

  // ------------------------------------------------------------------ Instrumente

  _pad(t, notes, len, m) {
    const ctx = this.sound.ctx;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = m.bright;
    f.Q.value = 0.4;
    const g = ctx.createGain();
    const v = m.pad * 0.07;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + len * 0.3);
    g.gain.setValueAtTime(v, t + len * 0.75);
    g.gain.linearRampToValueAtTime(0.0001, t + len + 1.2);
    f.connect(g);
    g.connect(this.bus);
    for (const n of notes.slice(1)) {
      for (const det of [-7, 6]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mtof(n);
        o.detune.value = det;
        o.connect(f);
        o.start(t);
        o.stop(t + len + 1.3);
      }
    }
    // Bass
    const b = ctx.createOscillator();
    b.type = 'sine';
    b.frequency.value = mtof(notes[0]);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.linearRampToValueAtTime(0.16, t + 0.6);
    bg.gain.setValueAtTime(0.16, t + len * 0.8);
    bg.gain.linearRampToValueAtTime(0.0001, t + len + 0.6);
    b.connect(bg);
    bg.connect(this.bus);
    b.start(t);
    b.stop(t + len + 0.7);
  }

  _pluck(t, note, vol, bright) {
    const ctx = this.sound.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = mtof(note);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(bright * 2.2, t);
    f.frequency.exponentialRampToValueAtTime(bright * 0.6, t + 0.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(f);
    f.connect(g);
    g.connect(this.bus);
    o.start(t);
    o.stop(t + 1.7);
  }

  _bell(t, note, vol) {
    const ctx = this.sound.ctx;
    for (const [ratio, amp, dec] of [[1, 1, 3], [2.76, 0.35, 1.6], [5.4, 0.12, 0.8]]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = mtof(note) * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * amp, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g);
      g.connect(this.bus);
      o.start(t);
      o.stop(t + dec + 0.05);
    }
  }

  // ------------------------------------------------------------------ Ablauf

  _startPiece(mood) {
    const ctx = this._ensure();
    if (!ctx) return;
    const m = MOODS[mood];
    this.mood = mood;
    this.playing = true;
    this.fading = false;
    this.bars = 12 + Math.floor(Math.random() * 3) * 4;
    this.bar = 0;
    this.beat = 0;
    // Akkordfolge: zufällige Reihenfolge, beginnt mit der Tonika, wird wiederholt
    const rest = m.chords.slice(1).sort(() => Math.random() - 0.5);
    this.progression = [m.chords[0], ...rest].slice(0, 4);
    this.motif = Array.from({ length: 8 }, () => (Math.random() < m.arp ? pick(m.scale) : 0));
    this.nextBeat = ctx.currentTime + 0.2;
    this.out.gain.cancelScheduledValues(ctx.currentTime);
    this.out.gain.setTargetAtTime(this._level(), ctx.currentTime, 1.5);
  }

  _stop(fade = 4) {
    if (!this.playing) return;
    const ctx = this.sound.ctx;
    this.fading = true;
    this.out.gain.cancelScheduledValues(ctx.currentTime);
    this.out.gain.setTargetAtTime(0, ctx.currentTime, fade / 3);
    this.playing = false;
  }

  _schedule() {
    const ctx = this.sound.ctx;
    const m = MOODS[this.mood];
    const spb = 60 / m.bpm / 2; // Achtel
    while (this.nextBeat < ctx.currentTime + 0.35) {
      const t = this.nextBeat;
      const step = this.beat % 8;
      const chord = this.progression[this.bar % this.progression.length];
      if (step === 0) this._pad(t, chord, spb * 8, m);
      // Melodie-Motiv mit leichten Variationen; Pausen erst im ersten Takt
      if (this.bar > 0) {
        let n = this.motif[step];
        if (n && Math.random() < 0.2) n = pick(m.scale);
        if (n) {
          const vel = (step % 2 ? 0.05 : 0.075) * rnd(0.75, 1);
          this._pluck(t + rnd(0, 0.012), n, vel, m.bright);
        }
      }
      if (step === 0 && Math.random() < m.bell * 4) this._bell(t + spb * pick([2, 4, 6]), pick(m.scale) + 12, 0.035);
      this.nextBeat += spb;
      this.beat++;
      if (this.beat % 8 === 0) {
        this.bar++;
        // nach der Hälfte bekommt das Motiv eine Variation
        if (this.bar % 8 === 0) this.motif = this.motif.map((x) => (Math.random() < 0.35 ? (Math.random() < m.arp ? pick(m.scale) : 0) : x));
        if (this.bar >= this.bars) {
          this._stop(6);
          this.rest = rnd(50, 110);
          return;
        }
      }
    }
  }

  /** depth: Meter unter der Oberfläche, night: Nacht an der Oberfläche */
  update(dt, depth, night) {
    if (!this.sound.ctx || this.sound.ctx.state !== 'running') return;
    const want = Music.moodFor(depth, night);
    if (this.volume <= 0.001) {
      if (this.playing) this._stop(1);
      return;
    }
    if (this.playing) {
      // deutlicher Ortswechsel (Oberfläche ↔ Höhle ↔ Tiefe): sanft aus, bald neues Stück
      const zone = (k) => (k === 'day' || k === 'night' ? 'surface' : k);
      if (zone(want) !== zone(this.mood)) {
        this._stop(4);
        this.rest = rnd(6, 12);
        return;
      }
      this._schedule();
    } else {
      this.rest -= dt;
      if (this.rest <= 0) this._startPiece(want);
    }
  }

  dispose() {
    if (this.out) {
      this._stop(1.5);
      const o = this.out;
      setTimeout(() => o.disconnect(), 3000);
      this.out = null;
    }
  }
}
