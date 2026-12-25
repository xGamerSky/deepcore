/**
 * Klangerzeuger für die Spielmusik – alles per WebAudio synthetisiert (Aufnahmen echter Instrumente: Samples.js).
 * Jedes Instrument hängt an einem "Kanal" (Lautstärke + Anteil Hall/Echo), damit die
 * Genres ihren eigenen Raumklang bekommen: trockene Maschinenhalle, weite Höhle, Konzertsaal …
 */

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Räume: [Nachhall in s, Dämpfung der Höhen, Vorverzögerung in s, Pegel] */
const ROOMS = {
  ambient: [5.2, 0.75, 0.045, 1.05], // Höhle
  industrial: [1.9, 0.6, 0.02, 0.8], // Werkhalle
  orchestral: [2.9, 0.7, 0.03, 0.95], // Konzertsaal
  folk: [1.1, 0.8, 0.012, 0.75], // Wirtsstube
  synthwave: [2.4, 0.35, 0.03, 0.9], // Hallplatte
  elegy: [3.6, 0.72, 0.035, 0.95], // Tempelhalle
  stage: [4.4, 0.7, 0.04, 0.8], // Kathedrale, für die durchkomponierten Stücke
};

/** je Tonausgabe: berechnete Räume und Rauschen – gelten für alle Stücke */
const shared = new WeakMap();
function store(ctx) {
  let c = shared.get(ctx);
  if (!c) shared.set(ctx, (c = { rooms: new Map(), noise: null, ks: new Map() }));
  return c;
}

/** Stereo-Hall als erzeugte Impulsantwort (dicht, nach oben hin dunkler werdend) */
function makeImpulse(ctx, [secs, damp, pre]) {
  const sr = ctx.sampleRate;
  const p0 = Math.floor(sr * pre);
  const len = Math.floor(sr * secs);
  const buf = ctx.createBuffer(2, p0 + len, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const x = i / len;
      const a = Math.min(1, x * 60) * Math.pow(1 - x, 2.4);
      // Tiefpass wird mit der Zeit stärker: Höhen klingen schneller ab
      const k = 0.92 - damp * Math.sqrt(x) * 0.8;
      lp = lp * (1 - k) + (Math.random() * 2 - 1) * k;
      d[p0 + i] = lp * a;
    }
    // frühe Rückwürfe von Wänden, links und rechts verschieden
    for (let r = 0; r < 7; r++) {
      const at = p0 + Math.floor(sr * (0.004 + (r + (c ? 0.45 : 0)) * 0.0071 * (0.6 + secs * 0.25)));
      if (at < d.length) d[at] += (r % 2 ? -1 : 1) * 0.55 * Math.pow(0.78, r);
    }
  }
  return buf;
}

function tanhCurve(drive) {
  const n = 1024;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return c;
}

export class Synth {
  /** room: Name aus ROOMS; out: Ziel (Standard: Lautsprecher) */
  constructor(ctx, room = 'orchestral', out = ctx.destination) {
    this.ctx = ctx;
    const st = store(ctx);
    // Summe: Klangregelung → Kompressor → Begrenzer → Lautstärke
    this.mix = ctx.createGain();
    const cut = this._node('highpass', 28);
    const low = this._node('lowshelf', 110, -1.5);
    const mud = this._node('peaking', 330, -2);
    mud.Q.value = 0.8;
    const air = this._node('highshelf', 3800, 5);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 14;
    comp.ratio.value = 2.5;
    comp.attack.value = 0.015;
    comp.release.value = 0.25;
    this.trim = ctx.createGain();
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -5;
    lim.knee.value = 2;
    lim.ratio.value = 20;
    lim.attack.value = 0.002;
    lim.release.value = 0.12;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    [this.mix, cut, low, mud, air, comp, this.trim, lim, this.master, out].reduce((x, y) => (x.connect(y), y));
    this.bus = lim; // Abgriff für die Anzeige: vor der Lautstärke

    // Hall
    const R = ROOMS[room] || ROOMS.orchestral;
    if (!st.rooms.has(room)) st.rooms.set(room, makeImpulse(ctx, R));
    this.revIn = ctx.createGain();
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = st.rooms.get(room);
    this.revOut = ctx.createGain();
    this.revOut.gain.value = R[3];
    this.revIn.connect(this.reverb);
    this.reverb.connect(this.revOut);
    this.revOut.connect(this.mix);

    // Echo (links/rechts versetzt)
    this.dlyIn = ctx.createGain();
    this.dlyL = ctx.createDelay(2);
    this.dlyR = ctx.createDelay(2);
    this.dlyFb = ctx.createGain();
    this.dlyFb.gain.value = 0.35;
    const dlp = ctx.createBiquadFilter();
    dlp.type = 'lowpass';
    dlp.frequency.value = 2600;
    const panL = ctx.createStereoPanner();
    panL.pan.value = -0.6;
    const panR = ctx.createStereoPanner();
    panR.pan.value = 0.6;
    this.dlyIn.connect(this.dlyL);
    this.dlyL.connect(dlp);
    dlp.connect(this.dlyR);
    this.dlyR.connect(this.dlyFb);
    this.dlyFb.connect(this.dlyL);
    this.dlyL.connect(panL);
    this.dlyR.connect(panR);
    panL.connect(this.mix);
    panR.connect(this.mix);
    panL.connect(this.revIn);

    this.channels = new Map();
    this.noise = st.noise ??= this._noiseBuffer(2);
    this.ksCache = st.ks;
  }

  _node(type, f, gain = 0) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.gain.value = gain;
    return b;
  }

  _noiseBuffer(secs) {
    const ctx = this.ctx;
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secs), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  setDelay(secs, fb = 0.35) {
    const t = this.ctx.currentTime;
    this.dlyL.delayTime.setTargetAtTime(Math.min(1.9, secs), t, 0.05);
    this.dlyR.delayTime.setTargetAtTime(Math.min(1.9, secs), t, 0.05);
    this.dlyFb.gain.setTargetAtTime(fb, t, 0.05);
  }

  /**
   * Kanal holen oder anlegen. opt: {gain, rev, dly, pan, lp, hp, drive}
   * Bereits bestehende Kanäle werden auf die neuen Werte umgestellt (Genrewechsel).
   */
  ch(name, opt = {}) {
    const ctx = this.ctx;
    let c = this.channels.get(name);
    if (!c) {
      c = { in: ctx.createGain(), out: ctx.createGain(), pump: ctx.createGain(), rev: ctx.createGain(), dly: ctx.createGain(), pan: ctx.createStereoPanner(), spots: new Map() };
      let node = c.in;
      if (opt.drive) {
        const ws = ctx.createWaveShaper();
        ws.curve = tanhCurve(opt.drive);
        ws.oversample = '2x';
        node.connect(ws);
        node = ws;
      }
      c.lp = ctx.createBiquadFilter();
      c.lp.type = 'lowpass';
      c.lp.frequency.value = opt.lp || 18000;
      c.hp = ctx.createBiquadFilter();
      c.hp.type = 'highpass';
      c.hp.frequency.value = opt.hp || 20;
      node.connect(c.hp);
      c.hp.connect(c.lp);
      c.lp.connect(c.pump);
      c.pump.connect(c.out);
      c.out.connect(c.pan);
      c.pan.connect(this.mix);
      c.out.connect(c.rev);
      c.rev.connect(this.revIn);
      c.out.connect(c.dly);
      c.dly.connect(this.dlyIn);
      this.channels.set(name, c);
    } else if (!Object.keys(opt).length) return c;
    c.out.gain.value = opt.gain ?? 1;
    c.rev.gain.value = opt.rev ?? 0.25;
    c.dly.gain.value = opt.dly ?? 0;
    c.pan.pan.value = opt.pan ?? 0;
    c.lp.frequency.value = opt.lp || 18000;
    c.hp.frequency.value = opt.hp || 20;
    return c;
  }

  /** Eingang eines Kanals an einem Platz im Stereobild (-1 links … 1 rechts) */
  at(name, pan = 0) {
    const c = this.ch(name);
    const k = Math.round(pan * 5);
    if (!k) return c.in;
    let n = c.spots.get(k);
    if (!n) {
      n = this.ctx.createStereoPanner();
      n.pan.value = k / 5;
      n.connect(c.in);
      c.spots.set(k, n);
    }
    return n;
  }

  /** zwei Eingänge links/rechts vor einem gemeinsamen Ziel: verteilt verstimmte Stimmen */
  _sides(dest, width) {
    return [-width, width].map((v) => {
      const n = this.ctx.createStereoPanner();
      n.pan.value = v;
      n.connect(dest);
      return n;
    });
  }

  /** "Pumpen" (Sidechain-Effekt der Synthwave-Musik): Kanal duckt kurz bei jedem Kick */
  duck(names, t, depth = 0.55, rel = 0.28) {
    for (const n of names) {
      const c = this.channels.get(n);
      if (!c) continue;
      const g = c.pump.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(1 - depth, t);
      g.linearRampToValueAtTime(1, t + rel);
    }
  }

  /** ausblenden (fade in s) und danach vom Ausgang lösen */
  dispose(fade = 0.6) {
    const t = this.ctx.currentTime;
    const m = this.master;
    m.gain.cancelScheduledValues(t);
    m.gain.setValueAtTime(m.gain.value, t);
    m.gain.setTargetAtTime(0, t, fade / 4);
    setTimeout(() => {
      m.disconnect();
      this.revIn.disconnect();
      this.dlyFb.disconnect();
      this.mix.disconnect();
    }, fade * 1500 + 200);
  }

  // ------------------------------------------------------------------ Bausteine

  _osc(type, f, t, end, dest, detune = 0) {
    const o = this.ctx.createOscillator();
    if (typeof type === 'string') o.type = type;
    else o.setPeriodicWave(type);
    o.frequency.setValueAtTime(f, t);
    if (detune) o.detune.value = detune;
    o.connect(dest);
    o.start(t);
    o.stop(end);
    return o;
  }

  _gain(dest, v = 0) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    g.connect(dest);
    return g;
  }

  _filter(type, f, q, dest) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    if (q != null) b.Q.value = q;
    b.connect(dest);
    return b;
  }

  /** Hüllkurve: Anstieg a, Haltepegel bis dur, Ausklang r. Liefert das Ende. */
  _env(p, t, dur, a, peak, r, sus = 1, d = 0.2) {
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(peak, t + a);
    if (sus < 1) p.setTargetAtTime(peak * sus, t + a, d);
    const hold = Math.max(t + a + 0.01, t + dur);
    p.setValueAtTime(peak * sus, hold);
    p.linearRampToValueAtTime(0.0001, hold + r);
    return hold + r + 0.05;
  }

  _decay(p, t, peak, dec, a = 0.004) {
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.exponentialRampToValueAtTime(0.0001, t + a + dec);
    return t + a + dec + 0.05;
  }

  _vibrato(oscs, t, end, rate = 5.2, cents = 8, delay = 0.25) {
    const l = this.ctx.createOscillator();
    l.frequency.value = rate;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(cents, t + delay + 0.3);
    l.connect(g);
    for (const o of oscs) g.connect(o.detune);
    l.start(t);
    l.stop(end);
  }

  _noise(t, end, dest, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    s.playbackRate.value = rate;
    s.connect(dest);
    s.start(t, Math.random() * 1.5);
    s.stop(end);
    return s;
  }

  _pulseWave(duty) {
    this._pw ??= new Map();
    let w = this._pw.get(duty);
    if (!w) {
      const n = 32;
      const re = new Float32Array(n);
      const im = new Float32Array(n);
      for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      w = this.ctx.createPeriodicWave(re, im);
      this._pw.set(duty, w);
    }
    return w;
  }

  // ------------------------------------------------------------------ Flächen

  /** Synth-/Streicherfläche. o: {wave, voices, det, cut, q, a, r, vel, vib, sweep} */
  pad(ch, t, notes, dur, o = {}) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const f = this._filter('lowpass', o.cut ?? 1500, o.q ?? 0.5, g);
    const end = this._env(g.gain, t, dur, o.a ?? 0.8, (o.vel ?? 0.05) / Math.sqrt(notes.length), o.r ?? 1.5);
    if (o.sweep) {
      f.frequency.setValueAtTime(o.cut * 0.35, t);
      f.frequency.exponentialRampToValueAtTime(o.cut, t + dur * o.sweep);
    }
    const voices = o.voices ?? 2;
    const det = o.det ?? 8;
    const oscs = [];
    const side = this._sides(f, o.wide ?? 0.75);
    for (const n of notes) {
      for (let v = 0; v < voices; v++) {
        const d = voices === 1 ? 0 : -det + (2 * det * v) / (voices - 1);
        oscs.push(this._osc(o.wave ?? 'sawtooth', mtof(n), t, end, voices > 2 && v === (voices - 1) / 2 ? f : side[(v + notes.indexOf(n)) % 2], d + (Math.random() - 0.5) * 3));
      }
    }
    if (o.vib) this._vibrato(oscs, t, end, 4.8 + Math.random(), o.vib, 0.4);
    return end;
  }

  strings(ch, t, notes, dur, vel = 0.05, o = {}) {
    return this.pad(ch, t, notes, dur, { wave: 'sawtooth', voices: 3, det: 9, cut: o.cut ?? 3400, q: 0.3, a: o.a ?? 0.35, r: o.r ?? 0.7, vel, vib: 9, wide: o.wide ?? (notes.length > 1 ? 0.85 : 0.35) });
  }

  /** Chor ("Aah"/"Ooh"/"Uuh"): Sägezahn durch Vokal-Formanten */
  choir(ch, t, notes, dur, vel = 0.05, vowel = 'a', o = {}) {
    const F = { a: [[730, 1], [1090, 0.5], [2440, 0.22]], o: [[570, 1], [840, 0.45], [2410, 0.15]], u: [[320, 1], [870, 0.3], [2240, 0.1]], e: [[530, 1], [1840, 0.5], [2480, 0.2]] }[vowel];
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, o.a ?? 1.2, vel / Math.sqrt(notes.length), o.r ?? 1.8);
    const sum = this.ctx.createGain();
    for (const [fr, amp] of F) {
      const bp = this._filter('bandpass', fr, 7, this._gain(g, amp * 3));
      sum.connect(bp);
    }
    const oscs = [];
    const side = this._sides(sum, notes.length > 1 ? 0.9 : 0.4);
    for (const n of notes) [-11, 0, 12].forEach((d, k) => oscs.push(this._osc('sawtooth', mtof(n), t, end, k === 1 ? sum : side[k >> 1], d)));
    // Atem macht die Stimmen luftig
    this._noise(t, end, this._filter('bandpass', 5200, 0.6, this._gain(g, 0.05)));
    this._vibrato(oscs, t, end, 5, 10, 0.5);
    return end;
  }

  /** Flüstern: gefiltertes Rauschen mit wanderndem Formant */
  whisper(ch, t, dur, vel = 0.04, f0 = 600) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, dur * 0.4, vel, dur * 0.5);
    const bp = this._filter('bandpass', f0, 9, g);
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.linearRampToValueAtTime(f0 * (0.6 + Math.random() * 1.2), t + dur);
    this._noise(t, end, bp, 0.8);
    return end;
  }

  /** Tiefer Bordun mit langsam atmendem Filter */
  drone(ch, t, root, dur, vel = 0.06, cut = 320) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, Math.min(3, dur * 0.3), vel, 3);
    const f = this._filter('lowpass', cut, 2, g);
    const l = this.ctx.createOscillator();
    l.frequency.value = 0.05 + Math.random() * 0.06;
    const lg = this._gain(f.frequency, cut * 0.45);
    l.connect(lg);
    l.start(t);
    l.stop(end);
    this._osc('sawtooth', mtof(root), t, end, f, -6);
    this._osc('sawtooth', mtof(root + 12), t, end, f, 5);
    this._osc('sine', mtof(root - 12), t, end, this._gain(g, 1.4));
    return end;
  }

  /** Dudelsack-Bordun: schmale Pulswelle, nasal gefiltert */
  bagDrone(ch, t, notes, dur, vel = 0.03) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, 0.25, vel, 0.4);
    const bp = this._filter('bandpass', 1100, 0.8, g);
    for (const n of notes) this._osc(this._pulseWave(0.18), mtof(n), t, end, bp, (Math.random() - 0.5) * 6);
    return end;
  }

  // ------------------------------------------------------------------ Melodie-Instrumente

  piano(ch, t, n, vel = 0.1, len = 2) {
    // tiefe Töne links, hohe rechts – wie vor dem Flügel
    const c = { in: this.at(ch, clamp((n - 66) / 28, -0.6, 0.6)) };
    const f = mtof(n);
    const dec = Math.max(0.6, 3.2 - (n - 48) * 0.04) * Math.min(1.6, 0.6 + len * 0.4);
    const out = this._gain(c.in, 1);
    const lp = this._filter('lowpass', 900 + vel * 22000, 0.3, out);
    let end = t;
    for (let k = 1; k <= 6; k++) {
      const fk = f * k * Math.sqrt(1 + 0.00035 * k * k);
      if (fk > 9000) break;
      const g = this._gain(lp);
      const e = this._decay(g.gain, t, (vel / Math.pow(k, 1.15)) * (k === 1 ? 1 : 0.8), dec / Math.sqrt(k), 0.003);
      this._osc('sine', fk, t, e, g, (Math.random() - 0.5) * 2);
      end = Math.max(end, e);
    }
    // Anschlag
    const hg = this._gain(out);
    const he = this._decay(hg.gain, t, vel * 0.12, 0.03, 0.001);
    this._noise(t, he, this._filter('bandpass', 2500, 1, hg));
    return end;
  }

  bell(ch, t, n, vel = 0.05, long = 1, pan = 0) {
    const c = { in: this.at(ch, pan) };
    let end = t;
    for (const [r, a, d] of [[1, 1, 3.2], [2.76, 0.4, 1.7], [5.4, 0.16, 0.8], [8.93, 0.06, 0.4]]) {
      const g = this._gain(c.in);
      const e = this._decay(g.gain, t, vel * a, d * long, 0.004);
      this._osc('sine', mtof(n) * r, t, e, g);
      end = Math.max(end, e);
    }
    return end;
  }

  /** Kristall/Glas: weiche, schwebende Sinusklänge */
  glass(ch, t, n, vel = 0.05, dur = 2, pan = 0) {
    const c = { in: this.at(ch, pan) };
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur * 0.3, 0.03, vel, dur * 1.4, 0.6, 0.4);
    const o1 = this._osc('sine', mtof(n), t, end, g);
    const o2 = this._osc('sine', mtof(n) * 2.005, t, end, this._gain(g, 0.3));
    const o3 = this._osc('sine', mtof(n) * 3.99, t, end, this._gain(g, 0.08));
    this._vibrato([o1, o2, o3], t, end, 3.5, 4, 0.1);
    return end;
  }

  /** E-Piano: Sinus mit Frequenzmodulation, heller Anschlag */
  epiano(ch, t, n, vel = 0.08, len = 1) {
    const f = mtof(n);
    const dec = Math.max(0.7, 2.6 - (n - 48) * 0.03) * Math.min(1.5, 0.6 + len * 0.4);
    const g = this._gain(this.at(ch, clamp((n - 66) / 30, -0.5, 0.5)));
    const end = this._decay(g.gain, t, vel, dec, 0.004);
    const car = this._osc('sine', f, t, end, g);
    const mg = this._gain(car.frequency);
    this._decay(mg.gain, t, f * (0.6 + vel * 9), dec * 0.45, 0.002);
    this._osc('sine', f, t, end, mg, 3);
    const tg = this._gain(g);
    const te = this._decay(tg.gain, t, 0.16, 0.35, 0.002);
    this._osc('sine', f * 7, t, te, tg);
    return end;
  }

  /** Marimba/Holzstäbe: warmer Grundton, kurzer Oberton */
  marimba(ch, t, n, vel = 0.1, pan = 0) {
    const f = mtof(n);
    const to = this.at(ch, pan);
    let end = t;
    for (const [r, a, d] of [[1, 1, 0.75], [3.93, 0.32, 0.16], [9.6, 0.1, 0.05]]) {
      const g = this._gain(to);
      const e = this._decay(g.gain, t, vel * a, (d * 60) / Math.max(40, n - 6), 0.002);
      this._osc('sine', f * r, t, e, g);
      end = Math.max(end, e);
    }
    return end;
  }

  /** Celesta: kleine, helle Glöckchen */
  celesta(ch, t, n, vel = 0.05, pan = 0) {
    const f = mtof(n);
    const to = this.at(ch, pan);
    let end = t;
    for (const [r, a, d] of [[1, 1, 1.5], [2, 0.18, 0.9], [4.02, 0.28, 0.4]]) {
      const g = this._gain(to);
      const e = this._decay(g.gain, t, vel * a, d, 0.002);
      this._osc('sine', f * r, t, e, g);
      end = Math.max(end, e);
    }
    return end;
  }

  /** Orgel: Sinus-Register, leicht drehend */
  organ(ch, t, notes, dur, vel = 0.05, o = {}) {
    const g = this._gain(this.at(ch));
    const end = this._env(g.gain, t, dur, o.a ?? 0.06, vel / Math.sqrt(notes.length), o.r ?? 0.3);
    const side = this._sides(g, 0.6);
    const oscs = [];
    for (const n of notes)
      [[0.5, 0.5], [1, 1], [2, 0.45], [3, 0.22], [4, 0.14]].forEach(([r, a], k) => oscs.push(this._osc('sine', mtof(n) * r, t, end, this._gain(side[k % 2], a))));
    this._vibrato(oscs, t, end, o.rate ?? 0.9, 6, 0.1);
    return end;
  }

  /** Hackbrett: zwei helle, leicht verstimmte Saiten */
  dulcimer(ch, t, n, vel = 0.12, pan = 0) {
    this.pluck(ch, t, n, vel * 0.7, 0.9, 1.6, pan - 0.15);
    return this.pluck(ch, t + 0.007, n, vel * 0.5, 0.8, 1.6, pan + 0.2);
  }

  /** Streicher gezupft */
  pizz(ch, t, n, vel = 0.15, pan = 0) {
    this.pluck(ch, t, n, vel, 0.3, 0.5, pan);
    const g = this._gain(this.at(ch, pan));
    const e = this._decay(g.gain, t, vel * 0.45, 0.16, 0.003);
    this._osc('triangle', mtof(n), t, e, g);
    return e;
  }

  /** gezupfte Saite (Karplus-Strong, vorab berechnet und zwischengespeichert) */
  pluck(ch, t, n, vel = 0.1, bright = 0.5, secs = 2.2, pan = 0, bend = null) {
    const key = `${n}:${Math.round(bright * 9)}:${secs}`;
    let buf = this.ksCache.get(key);
    const sr = this.ctx.sampleRate;
    const f = mtof(n);
    const period = sr / f;
    const N = Math.max(2, Math.floor(period - 0.5));
    if (!buf) {
      const len = Math.floor(sr * secs);
      buf = this.ctx.createBuffer(1, len, sr);
      const y = buf.getChannelData(0);
      // Anregung: Rauschen, je nach Helligkeit geglättet
      let s = 0;
      for (let i = 0; i < N; i++) {
        const r = Math.random() * 2 - 1;
        s = s * (1 - bright) + r * bright;
        y[i] = s * (1 + (1 - bright));
      }
      // Ausklingzeit: tiefe Töne länger
      const t60 = Math.max(0.5, 2.6 - (n - 40) * 0.035);
      const loss = Math.pow(0.001, 1 / (t60 * f));
      for (let i = N; i < len; i++) y[i] = loss * 0.5 * (y[i - N] + y[i - N - 1 < 0 ? 0 : i - N - 1]);
      this.ksCache.set(key, buf);
    }
    const c = { in: this.at(ch, pan) };
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const rate = (N + 0.5) / period; // die Schleife schwingt mit N + 0,5 Abtastwerten, genau gestimmt wird hier
    src.playbackRate.value = rate;
    // Saite nach dem Anschlag nachziehen: bend = [Halbtöne, ab s, Dauer s]
    if (bend) {
      const [st, at, len] = bend;
      src.playbackRate.setValueAtTime(rate, t + at);
      src.playbackRate.linearRampToValueAtTime(rate * Math.pow(2, st / 12), t + at + len * 0.4);
      src.playbackRate.linearRampToValueAtTime(rate, t + at + len);
    }
    const g = this._gain(c.in, vel);
    src.connect(g);
    src.start(t);
    src.stop(t + buf.duration);
    return t + buf.duration;
  }

  // ------------------------------------------------------------------ Japanische Klänge

  /** Shakuhachi (Bambusflöte): viel Atem, von unten angeschliffen, Vibrato wächst mit der Länge */
  shaku(ch, t, n, dur, vel = 0.06, o = {}) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, 0.09, vel, 0.28, 0.82, 0.3);
    const f = mtof(n);
    const from = o.from != null ? mtof(o.from) : f * 0.955;
    const oscs = [[1, 'sine', 1], [2, 'sine', 0.16], [3, 'triangle', 0.07]].map(([k, wave, a]) => {
      const x = this._osc(wave, from * k, t, end, a === 1 ? g : this._gain(g, a));
      x.frequency.exponentialRampToValueAtTime(f * k, t + (o.from != null ? 0.09 : 0.14));
      // lange Töne sinken am Ende ein wenig ab
      if (dur > 1.2) {
        x.frequency.setValueAtTime(f * k, t + dur - 0.05);
        x.frequency.exponentialRampToValueAtTime(f * k * 0.975, t + dur + 0.28);
      }
      return x;
    });
    this._vibrato(oscs, t, end, 4.4 + Math.random() * 0.6, Math.min(34, 12 + dur * 9), Math.min(0.7, dur * 0.45));
    // Atem: kräftiger Anblasstoß, danach ein leises Rauschen im Ton
    const bg = this._gain(g, 0.3);
    bg.gain.setValueAtTime(1.1, t);
    bg.gain.setTargetAtTime(0.26, t + 0.05, 0.09);
    this._noise(t, end, this._filter('bandpass', f * 2.1, 1.1, bg));
    return end;
  }

  /** Erhu (zweisaitige Kniegeige): nasal, singend, gleitet von Ton zu Ton */
  erhu(ch, t, n, dur, vel = 0.05, o = {}) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, 0.1, vel, 0.24, 0.88, 0.3);
    const lp = this._filter('lowpass', 3600, 0.5, g);
    const k1 = this._filter('peaking', 780, 2.2, lp);
    k1.gain.value = 8;
    const k2 = this._filter('peaking', 1850, 2, k1);
    k2.gain.value = 5;
    const hp = this._filter('highpass', 240, 0.6, k2);
    const f = mtof(n);
    const oscs = [this._osc('sawtooth', f, t, end, hp, -3), this._osc('triangle', f, t, end, this._gain(hp, 0.7), 3)];
    const from = o.from != null ? mtof(o.from) : f * 0.97;
    for (const x of oscs) {
      x.frequency.setValueAtTime(from, t);
      x.frequency.exponentialRampToValueAtTime(f, t + (o.from != null ? 0.13 : 0.08));
    }
    this._vibrato(oscs, t, end, 5.6, Math.min(30, 14 + dur * 8), 0.16);
    this._noise(t, end, this._filter('bandpass', 3200, 0.8, this._gain(g, 0.03)));
    return end;
  }

  /** Koto: helle, lange Saite; long = Ton nach dem Anschlag nachziehen */
  koto(ch, t, n, vel = 0.15, pan = 0, long = false) {
    const g = this._gain(this.at(ch, pan));
    const e = this._decay(g.gain, t, vel * 0.22, 0.03, 0.001);
    this._noise(t, e, this._filter('bandpass', 3400, 1.4, g));
    return this.pluck(ch, t, n, vel, 0.78, 3.2, pan, long ? [0.9, 0.32, 0.5] : null);
  }

  /** Shamisen: kurzer, schnarrender Ton mit Schlag auf das Fell */
  shamisen(ch, t, n, vel = 0.15, pan = 0) {
    const to = this.at(ch, pan);
    const g = this._gain(to);
    const e = this._decay(g.gain, t, vel * 0.6, 0.07, 0.001);
    this._osc('triangle', 210, t, e, g);
    this._noise(t, e, this._filter('bandpass', 1500, 0.9, g));
    const b = this._gain(to);
    const be = this._decay(b.gain, t, vel * 0.2, 0.28, 0.002);
    this._osc('sawtooth', mtof(n), t, be, this._filter('bandpass', 2300, 1.6, b), 7);
    this.pluck(ch, t, n, vel, 0.95, 0.9, pan);
    return e;
  }

  /** Koto-Lauf durch die Töne notes */
  kotoRun(ch, t, notes, dur, vel = 0.08) {
    notes.forEach((n, k) => this.koto(ch, t + (dur * k) / notes.length, n, vel * (0.6 + (0.4 * k) / notes.length), -0.6 + (1.2 * k) / notes.length));
  }

  /** große Tempelglocke: tief, schwebend, sehr langer Ausklang */
  bonsho(ch, t, n, vel = 0.12) {
    const c = this.ch(ch);
    const f = mtof(n);
    let end = t;
    for (const [r, a, d] of [[0.5, 0.7, 9], [1, 1, 7], [1.007, 0.6, 7], [1.62, 0.4, 4.5], [2.32, 0.3, 3], [3.17, 0.16, 1.6], [4.4, 0.1, 0.8]]) {
      const g = this._gain(c.in);
      const e = this._decay(g.gain, t, vel * a, d, 0.006);
      this._osc('sine', f * r, t, e, g);
      end = Math.max(end, e);
    }
    const ng = this._gain(c.in);
    const ne = this._decay(ng.gain, t, vel * 0.6, 0.07, 0.002);
    this._noise(t, ne, this._filter('lowpass', 420, 0.6, ng));
    return end;
  }

  /** Schlaghölzer: trockenes Klacken, wie Gelenke einer Marionette */
  clack(ch, t, vel = 0.08, pitch = 1, pan = 0) {
    const to = this.at(ch, pan);
    for (const [r, a, d] of [[1, 1, 0.05], [1.68, 0.6, 0.035], [2.9, 0.3, 0.02]]) {
      const g = this._gain(to);
      const e = this._decay(g.gain, t, vel * a, d, 0.001);
      this._osc('sine', 980 * pitch * r, t, e, g);
    }
    const ng = this._gain(to);
    const ne = this._decay(ng.gain, t, vel * 0.4, 0.012, 0.001);
    this._noise(t, ne, this._filter('bandpass', 2600 * pitch, 1.2, ng));
  }

  /** Regen (Rauschteppich) oder Wind (wandernder, schmaler Ton im Rauschen) */
  air(ch, t, dur, vel = 0.03, wind = false) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, wind ? dur * 0.45 : 1.2, vel, wind ? dur * 0.5 : 1.4);
    const bp = this._filter('bandpass', wind ? 420 : 3800, wind ? 2.6 : 0.35, g);
    if (wind) {
      const f = 320 + Math.random() * 260;
      bp.frequency.setValueAtTime(f, t);
      bp.frequency.linearRampToValueAtTime(f * (1.3 + Math.random() * 0.7), t + dur * 0.5);
      bp.frequency.linearRampToValueAtTime(f * 0.85, end);
    }
    this._noise(t, end, bp, wind ? 0.8 : 1);
    return end;
  }

  /** Querflöte/Tin Whistle: Sinus + Atemgeräusch, verzögertes Vibrato */
  flute(ch, t, n, dur, vel = 0.06, o = {}) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, o.a ?? 0.05, vel, o.r ?? 0.12, 0.85, 0.15);
    const f = mtof(n);
    const o1 = this._osc('sine', f, t, end, g);
    const o2 = this._osc('triangle', f * 2, t, end, this._gain(g, 0.12));
    if (o.from != null) {
      o1.frequency.setValueAtTime(mtof(o.from), t);
      o1.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      o2.frequency.setValueAtTime(mtof(o.from) * 2, t);
      o2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.06);
    }
    this._vibrato([o1, o2], t, end, o.vr ?? 5.2, o.vib ?? 14, 0.25);
    const bg = this._gain(g, o.breath ?? 0.35);
    this._noise(t, end, this._filter('bandpass', f * 1.5, 1.2, bg));
    return end;
  }

  /** Geige/Fiedel: Sägezahn mit Korpus-Resonanzen */
  fiddle(ch, t, n, dur, vel = 0.05, o = {}) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, o.a ?? 0.06, vel, o.r ?? 0.15, 0.85, 0.2);
    const lp = this._filter('lowpass', 4200, 0.6, g);
    const pk = this._filter('peaking', 1300, 1.4, lp);
    pk.gain.value = 6;
    const pk2 = this._filter('peaking', 420, 1.6, pk);
    pk2.gain.value = 4;
    const f = mtof(n);
    const a = this._osc('sawtooth', f, t, end, pk2, -4);
    const b = this._osc('sawtooth', f, t, end, pk2, 4);
    if (o.from != null) {
      for (const x of [a, b]) {
        x.frequency.setValueAtTime(mtof(o.from), t);
        x.frequency.exponentialRampToValueAtTime(f, t + 0.07);
      }
    }
    this._vibrato([a, b], t, end, 5.8, o.vib ?? 14, 0.18);
    return end;
  }

  /** Horn/Blechbläser: Filter öffnet beim Anblasen */
  horn(ch, t, n, dur, vel = 0.05, o = {}) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, o.a ?? 0.09, vel, o.r ?? 0.35, 0.8, 0.25);
    const f = mtof(n);
    const lp = this._filter('lowpass', f * 1.2, 1.2, g);
    lp.frequency.setValueAtTime(f * 1.2, t);
    lp.frequency.linearRampToValueAtTime(f * (o.bright ?? 5), t + 0.12);
    lp.frequency.setTargetAtTime(f * (o.bright ?? 5) * 0.65, t + 0.12, 0.3);
    const a = this._osc('sawtooth', f, t, end, lp, -5);
    const b = this._osc('sawtooth', f, t, end, lp, 5);
    const s = this._osc('square', f / 2, t, end, this._gain(lp, 0.25));
    this._vibrato([a, b, s], t, end, 5, 6, 0.4);
    return end;
  }

  /** Synthwave-Lead: verstimmte Sägezähne, Gleiten, Filterhüllkurve */
  lead(ch, t, n, dur, vel = 0.05, o = {}) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur, 0.012, vel, o.r ?? 0.25, 0.75, 0.2);
    const f = mtof(n);
    const cut = o.cut ?? 3200;
    const lp = this._filter('lowpass', cut, o.q ?? 3, g);
    lp.frequency.setValueAtTime(cut * 1.6, t);
    lp.frequency.exponentialRampToValueAtTime(cut * 0.55, t + 0.35);
    const oscs = [this._osc(o.wave ?? 'sawtooth', f, t, end, lp, -9), this._osc(o.wave ?? 'sawtooth', f, t, end, lp, 9), this._osc('square', f / 2, t, end, this._gain(lp, 0.3))];
    if (o.from != null) {
      for (const x of oscs) {
        const k = x === oscs[2] ? 0.5 : 1;
        x.frequency.setValueAtTime(mtof(o.from) * k, t);
        x.frequency.exponentialRampToValueAtTime(f * k, t + 0.07);
      }
    }
    this._vibrato(oscs, t, end, 5.5, o.vib ?? 10, 0.35);
    return end;
  }

  /** kurzer Sequencer-/Arpeggio-Ton */
  arp(ch, t, n, vel = 0.04, cut = 2000, o = {}) {
    const c = { in: this.at(ch, o.pan ?? 0) };
    const g = this._gain(c.in);
    const end = this._decay(g.gain, t, vel, o.dec ?? 0.22, 0.003);
    const lp = this._filter('lowpass', cut, o.q ?? 6, g);
    lp.frequency.setValueAtTime(cut * 2.2, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.4), t + (o.dec ?? 0.22));
    this._osc(o.wave ?? 'square', mtof(n), t, end, lp);
    if (o.wave2) this._osc(o.wave2, mtof(n + 12), t, end, this._gain(lp, 0.4), 6);
    return end;
  }

  /** Bass in mehreren Spielarten: sub, synth, dist, bowed */
  bass(ch, t, n, dur, vel = 0.1, kind = 'sub', o = {}) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const f = mtof(n);
    if (kind === 'sub') {
      const end = this._env(g.gain, t, dur, 0.02, vel, 0.15, 0.9);
      this._osc('sine', f, t, end, g);
      this._osc('triangle', f, t, end, this._gain(g, 0.35));
      return end;
    }
    if (kind === 'bowed') {
      const end = this._env(g.gain, t, dur, 0.12, vel, 0.3, 0.85);
      const lp = this._filter('lowpass', 700, 0.7, g);
      const a = this._osc('sawtooth', f, t, end, lp, -4);
      const b = this._osc('sawtooth', f, t, end, lp, 5);
      this._vibrato([a, b], t, end, 5, 8, 0.3);
      return end;
    }
    // synth / dist: Filterhüllkurve
    const end = this._env(g.gain, t, dur, 0.006, vel, 0.08, 0.7, 0.12);
    const cut = o.cut ?? (kind === 'dist' ? 900 : 700);
    const lp = this._filter('lowpass', cut, o.q ?? 4, g);
    lp.frequency.setValueAtTime(cut * 2.5, t);
    lp.frequency.exponentialRampToValueAtTime(cut * 0.6, t + Math.min(0.3, dur));
    this._osc('sawtooth', f, t, end, lp, -7);
    this._osc(kind === 'dist' ? 'square' : 'sawtooth', f, t, end, lp, 7);
    this._osc('sine', f / 2, t, end, this._gain(g, 0.7));
    return end;
  }

  // ------------------------------------------------------------------ Schlagwerk

  kick(ch, t, vel = 0.4, o = {}) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const dec = o.dec ?? 0.42;
    const end = this._decay(g.gain, t, vel, dec, 0.002);
    const k = this._osc('sine', o.from ?? 150, t, end, g);
    k.frequency.exponentialRampToValueAtTime(o.tone ?? 48, t + 0.09);
    if (o.click !== false) {
      const cg = this._gain(c.in);
      const ce = this._decay(cg.gain, t, vel * 0.35, 0.012, 0.001);
      this._noise(t, ce, this._filter('highpass', 2500, 0.5, cg));
    }
    return end;
  }

  snare(ch, t, vel = 0.25, o = {}) {
    const c = this.ch(ch);
    const tg = this._gain(c.in);
    const te = this._decay(tg.gain, t, vel * 0.5, 0.1, 0.002);
    const tone = this._osc('triangle', o.tone ?? 200, t, te, tg);
    tone.frequency.exponentialRampToValueAtTime((o.tone ?? 200) * 0.75, t + 0.08);
    const ng = this._gain(c.in);
    let ne;
    if (o.gated) {
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(vel, t + 0.003);
      ng.gain.setTargetAtTime(vel * 0.45, t + 0.01, 0.05);
      ng.gain.setValueAtTime(vel * 0.4, t + o.gated);
      ng.gain.linearRampToValueAtTime(0.0001, t + o.gated + 0.02);
      ne = t + o.gated + 0.05;
    } else ne = this._decay(ng.gain, t, vel, o.dec ?? 0.18, 0.002);
    this._noise(t, ne, this._filter('highpass', o.hp ?? 1400, 0.6, ng));
    return ne;
  }

  clap(ch, t, vel = 0.2) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    g.gain.setValueAtTime(0.0001, t);
    for (const [dt, v] of [[0, 1], [0.011, 0.8], [0.023, 1]]) {
      g.gain.setValueAtTime(vel * v, t + dt);
      g.gain.exponentialRampToValueAtTime(vel * 0.15, t + dt + 0.009);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    this._noise(t, t + 0.25, this._filter('bandpass', 1200, 1.2, g));
  }

  hat(ch, t, vel = 0.08, open = false, pan = 0.2) {
    const c = { in: this.at(ch, pan) };
    const g = this._gain(c.in);
    const end = this._decay(g.gain, t, vel, open ? 0.28 : 0.045, 0.001);
    this._noise(t, end, this._filter('highpass', 7500, 0.7, g));
    return end;
  }

  shaker(ch, t, vel = 0.05, pan = -0.4) {
    const c = { in: this.at(ch, pan) };
    const g = this._gain(c.in);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    this._noise(t, t + 0.12, this._filter('bandpass', 6500, 1.5, g), 1.2);
  }

  /** Schellenkranz: kleine metallische Schellen */
  tambourine(ch, t, vel = 0.05) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._decay(g.gain, t, vel, 0.16, 0.002);
    const bp = this._filter('bandpass', 7200, 2.5, g);
    this._noise(t, end, bp);
    for (const r of [5200, 7700, 9100]) this._osc('square', r * (0.98 + Math.random() * 0.04), t, end, this._gain(bp, 0.15));
  }

  /** Metallschlag (Industrie): unharmonische Rechteckwellen */
  metal(ch, t, vel = 0.08, pitch = 1, dec = 0.3, pan = 0) {
    const c = { in: this.at(ch, pan) };
    const g = this._gain(c.in);
    const end = this._decay(g.gain, t, vel, dec, 0.001);
    const bp = this._filter('bandpass', 3200 * pitch, 1.1, g);
    for (const r of [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523]) this._osc('square', 310 * pitch * r, t, end, bp);
    return end;
  }

  /** Amboss: helles, lang klingendes Metall */
  anvil(ch, t, vel = 0.08, pitch = 1) {
    const c = this.ch(ch);
    let end = t;
    for (const [r, a, d] of [[1, 1, 1.4], [2.63, 0.6, 0.9], [4.17, 0.35, 0.6], [5.83, 0.2, 0.35], [7.6, 0.12, 0.2]]) {
      const g = this._gain(c.in);
      const e = this._decay(g.gain, t, vel * a, d, 0.001);
      this._osc('sine', 820 * pitch * r, t, e, g);
      end = Math.max(end, e);
    }
    const ng = this._gain(c.in);
    const ne = this._decay(ng.gain, t, vel * 0.8, 0.02, 0.001);
    this._noise(t, ne, this._filter('highpass', 3000, 0.5, ng));
    return end;
  }

  /** Dampfstoß */
  steam(ch, t, dur = 0.6, vel = 0.05) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur * 0.3, 0.04, vel, dur * 0.7);
    const bp = this._filter('bandpass', 2500, 0.9, g);
    bp.frequency.setValueAtTime(1800, t);
    bp.frequency.exponentialRampToValueAtTime(5200, t + dur);
    this._noise(t, end, bp);
    return end;
  }

  timpani(ch, t, n, vel = 0.25, dec = 1.6) {
    const c = this.ch(ch);
    const f = mtof(n);
    let end = t;
    for (const [r, a] of [[1, 1], [1.5, 0.5], [1.99, 0.3], [2.44, 0.15]]) {
      const g = this._gain(c.in);
      const e = this._decay(g.gain, t, vel * a, dec / r, 0.004);
      const o = this._osc('sine', f * r * 1.03, t, e, g);
      o.frequency.exponentialRampToValueAtTime(f * r, t + 0.12);
      end = Math.max(end, e);
    }
    const ng = this._gain(c.in);
    const ne = this._decay(ng.gain, t, vel * 0.5, 0.06, 0.002);
    this._noise(t, ne, this._filter('lowpass', 500, 0.5, ng));
    return end;
  }

  /** Paukenwirbel (Crescendo) */
  roll(ch, t, n, dur, vel = 0.15) {
    const steps = Math.floor(dur / 0.06);
    for (let i = 0; i < steps; i++) this.timpani(ch, t + i * 0.06, n, vel * (0.15 + (0.85 * i) / steps), 0.35);
  }

  taiko(ch, t, vel = 0.4, pan = 0) {
    const c = { in: this.at(ch, pan) };
    const g = this._gain(c.in);
    const end = this._decay(g.gain, t, vel, 0.75, 0.003);
    const o = this._osc('sine', 95, t, end, g);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.25);
    const ng = this._gain(c.in);
    const ne = this._decay(ng.gain, t, vel * 0.5, 0.12, 0.002);
    this._noise(t, ne, this._filter('lowpass', 380, 0.7, ng));
    return end;
  }

  /** Rahmentrommel (Bodhrán) */
  bodhran(ch, t, vel = 0.25, high = false) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._decay(g.gain, t, vel, high ? 0.12 : 0.26, 0.002);
    const o = this._osc('sine', high ? 160 : 105, t, end, g);
    o.frequency.exponentialRampToValueAtTime(high ? 120 : 72, t + 0.1);
    const ng = this._gain(c.in);
    const ne = this._decay(ng.gain, t, vel * 0.4, 0.05, 0.001);
    this._noise(t, ne, this._filter('bandpass', 900, 0.8, ng));
    return end;
  }

  /** Beckenschwall vor großen Abschnitten */
  swell(ch, t, dur, vel = 0.06) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    this._noise(t, t + dur + 0.7, this._filter('highpass', 5000, 0.4, g));
  }

  /** dumpfes Grollen aus der Tiefe */
  rumble(ch, t, dur, vel = 0.08) {
    const c = this.ch(ch);
    const g = this._gain(c.in);
    const end = this._env(g.gain, t, dur * 0.4, dur * 0.4, vel, dur * 0.6);
    this._noise(t, end, this._filter('lowpass', 110, 1.5, g), 0.5);
    return end;
  }
}
