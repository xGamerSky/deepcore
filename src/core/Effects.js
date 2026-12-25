/**
 * Visuelle Effekte (Abbau-Partikel) und einfache, synthetisierte Platzhalter-Sounds.
 */
import { MeshBuilder, StandardMaterial, Color3, Color4, Vector3 } from './babylon.js';
import { BLOCKS } from '../world/BlockRegistry.js';
import { playBlockSound } from './BlockSounds.js';

const MAX = 260;

export class Effects {
  constructor(scene, sound) {
    this.scene = scene;
    this.sound = sound;
    const base = (this.base = MeshBuilder.CreateBox('particle', { size: 0.14 }, scene));
    const m = new StandardMaterial('particleMat', scene);
    m.diffuseColor = Color3.White();
    m.specularColor = Color3.Black();
    base.material = m;
    base.registerInstancedBuffer('color', 4);
    base.instancedBuffers.color = new Color4(1, 1, 1, 1);
    base.isVisible = false;
    base.isPickable = false;
    this.pool = [];
    this.live = [];
    this.listenerPos = new Vector3();
  }

  _get() {
    let p = this.pool.pop();
    if (!p) {
      if (this.live.length >= MAX) p = this.live.shift();
      else {
        const inst = this.base.createInstance('p');
        inst.isPickable = false;
        p = { inst, vel: new Vector3(), life: 0 };
      }
    }
    p.inst.setEnabled(true);
    return p;
  }

  burst(x, y, z, hex, count = 10, spread = 1) {
    const c = Color3.FromHexString(hex);
    for (let i = 0; i < count; i++) {
      const p = this._get();
      p.inst.position.set(x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, z + (Math.random() - 0.5) * spread);
      p.vel.set((Math.random() - 0.5) * 4, Math.random() * 4 + 1, (Math.random() - 0.5) * 4);
      p.life = 0.5 + Math.random() * 0.4;
      const f = 0.75 + Math.random() * 0.35;
      p.inst.instancedBuffers.color = new Color4(c.r * f, c.g * f, c.b * f, 1);
      p.inst.scaling.setAll(0.7 + Math.random() * 0.8);
      this.live.push(p);
    }
  }

  /** Effekt-Nachricht vom Host */
  handle(msg) {
    if (msg.k === 'break') {
      const b = BLOCKS[msg.id];
      if (!b) return;
      const spread = msg.n > 1 ? 2.5 : 1;
      this.burst(msg.x + 0.5, msg.y + 0.5, msg.z + 0.5, b.spot || b.color, Math.min(30, 8 + msg.n * 2), spread);
      if (b.spot && b.type === 'ore') this.burst(msg.x + 0.5, msg.y + 0.5, msg.z + 0.5, b.color, 5);
      const d = Vector3.Distance(this.listenerPos, new Vector3(msg.x, msg.y, msg.z));
      this.sound?.playBlock(b, 'break', Math.max(0, 1 - d / 30));
    }
    if (msg.k === 'door') {
      const d = Vector3.Distance(this.listenerPos, new Vector3(msg.x, msg.y, msg.z));
      this.sound?.playBlock(BLOCKS[75] /* Holz */, 'hit', Math.max(0, 0.9 - d / 25));
    }
  }

  /** Bunte Konfetti-Wolke (Easter Egg) */
  confetti(pos) {
    const cols = ['#ff5252', '#ffd23f', '#4fc3f7', '#9ccc65', '#ce93d8', '#ff9800'];
    for (let i = 0; i < 6; i++) this.burst(pos.x, pos.y + 0.8, pos.z, cols[i], 12, 2.2);
  }

  update(dt, listenerPos) {
    if (listenerPos) this.listenerPos.copyFrom(listenerPos);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.inst.setEnabled(false);
        this.live.splice(i, 1);
        this.pool.push(p);
        continue;
      }
      p.vel.y -= 14 * dt;
      p.inst.position.addInPlace(p.vel.scale(dt));
      p.inst.scaling.scaleInPlace(1 - dt * 1.5);
    }
  }

  dispose() {
    for (const p of [...this.live, ...this.pool]) p.inst.dispose();
    this.base.dispose();
  }
}

/** Sound-Synthesizer: Block-Sounds (eigene je Block, siehe BlockSounds.js) + einfache UI-Töne */
export class Sound {
  constructor() {
    this.ctx = null;
    this.volume = 0.2; // wird von Game.applySettings überschrieben
  }
  _ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        // Kompressor verhindert Übersteuern, wenn viele Blöcke gleichzeitig brechen
        this.master = this.ctx.createDynamicsCompressor();
        this.master.threshold.value = -14;
        this.master.ratio.value = 6;
        this.master.connect(this.ctx.destination);
        this._buildAmbience();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  /**
   * Höhlen-Klang: Hall (Faltung mit einer erzeugten Raumantwort: frühe Reflexionen + abklingender,
   * nach hinten dumpfer werdender Nachhall, stereo) als Send vom Master, dazu ein leises, tiefes Grollen.
   * Stärke wird über setAmbience geregelt.
   */
  _buildAmbience() {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 2.6);
    const ir = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        // Tiefpass wandert mit der Zeit nach unten -> Nachhall wird dumpfer
        const k = 0.55 - 0.45 * Math.min(1, t / 2);
        lp += k * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * Math.exp(-t / 0.55) * 0.9;
      }
      // frühe Reflexionen der Felswände
      for (const [tt, a] of [[0.023, 0.5], [0.041, 0.38], [0.067, 0.3], [0.11, 0.22], [0.19, 0.16], [0.27, 0.12]]) {
        const i = Math.floor((tt + ch * 0.004) * sr);
        if (i < len) d[i] += a * (Math.random() < 0.5 ? -1 : 1);
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    this.echoWet = ctx.createGain();
    this.echoWet.gain.value = 0;
    this.master.connect(conv);
    conv.connect(this.echoWet);
    this.echoWet.connect(ctx.destination);
    // Grollen: gefiltertes braunes Rauschen in Endlosschleife
    const rlen = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, rlen, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < rlen; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const rlp = ctx.createBiquadFilter();
    rlp.type = 'lowpass';
    rlp.frequency.value = 110;
    this.rumble = ctx.createGain();
    this.rumble.gain.value = 0;
    src.connect(rlp);
    rlp.connect(this.rumble);
    this.rumble.connect(ctx.destination);
    src.start();
  }

  /** Regenrauschen: level 0..1, muffled = unter Dach (dumpfer) */
  setRain(level, muffled = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    if (!this.rainGain) {
      if (level <= 0.01) return;
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      this.rainFilter = ctx.createBiquadFilter();
      this.rainFilter.type = 'lowpass';
      this.rainFilter.frequency.value = 5000;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 400;
      this.rainGain = ctx.createGain();
      this.rainGain.gain.value = 0;
      src.connect(hp);
      hp.connect(this.rainFilter);
      this.rainFilter.connect(this.rainGain);
      this.rainGain.connect(ctx.destination);
      src.start();
    }
    const t = ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(Math.max(0, level) * 0.16 * this.volume, t, 0.6);
    this.rainFilter.frequency.setTargetAtTime(muffled ? 900 : 5000, t, 0.4);
  }

  /** Windheulen: level 0..1 (Sturm), muffled = unter Dach. Rauschen durch einen wandernden Bandpass */
  setWind(level, muffled = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    if (!this.windGain) {
      if (level <= 0.01) return;
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0,
        b1 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99 * b0 + w * 0.06;
        b1 = 0.96 * b1 + w * 0.15;
        d[i] = (b0 + b1) * 1.6;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 420;
      this.windFilter.Q.value = 1.4;
      // langsames Auf und Ab der Tonhöhe (Heulen)
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.13;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 160;
      lfo.connect(lfoGain);
      lfoGain.connect(this.windFilter.frequency);
      lfo.start();
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      src.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(ctx.destination);
      src.start();
    }
    const t = ctx.currentTime;
    this.windGain.gain.setTargetAtTime(Math.max(0, level) * (muffled ? 0.06 : 0.14) * this.volume, t, 1.2);
  }

  /** Raketentriebwerk in der Kabine: tiefes Dröhnen (level 0..1), beim Eintritt in die Lufthülle dazu Fauchen (hiss 0..1) */
  setRocket(level, hiss = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    if (!this.rocketGain) {
      if (level <= 0.01) return;
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let b = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b = 0.985 * b + w * 0.1;
        d[i] = b * 1.5 + w * 0.12;
      }
      // Anfang und Ende überblenden, damit die Schleife nicht knackt
      const fade = ctx.sampleRate >> 2;
      for (let i = 0; i < fade; i++) d[len - fade + i] = d[len - fade + i] * (1 - i / fade) + d[i] * (i / fade);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = 0.25;
      this.rocketFilter = ctx.createBiquadFilter();
      this.rocketFilter.type = 'lowpass';
      this.rocketFilter.frequency.value = 120;
      this.rocketGain = ctx.createGain();
      this.rocketGain.gain.value = 0;
      src.connect(this.rocketFilter);
      this.rocketFilter.connect(this.rocketGain);
      this.rocketGain.connect(ctx.destination);
      src.start();
    }
    const t = ctx.currentTime;
    this.rocketFilter.frequency.setTargetAtTime(90 + level * 170 + hiss * 900, t, 0.4);
    this.rocketGain.gain.setTargetAtTime(Math.max(0, level) * 0.42 * this.volume, t, 0.35);
  }

  /** echo 0..1 (Hall in Höhlen), rumble 0..1 (Grollen in großer Tiefe) */
  setAmbience(echo, rumble) {
    if (!this.ctx || !this.echoWet) return;
    const t = this.ctx.currentTime;
    this.echoWet.gain.setTargetAtTime(Math.max(0, echo) * 0.55, t, 0.4);
    this.rumble.gain.setTargetAtTime(Math.max(0, rumble) * 0.5 * this.volume, t, 0.8);
  }

  /** Eigener Abbau-Sound des Blocks: 'hit' = Schlag beim Abbauen, 'break' = Block zerbricht */
  playBlock(block, kind, gain = 1) {
    if (!block || gain <= 0.02 || this.volume <= 0) return;
    const ctx = this._ensure();
    if (!ctx) return;
    playBlockSound(ctx, this.master, block, kind, this.volume * gain);
  }

  /** Gefiltertes Rauschen mit Hüllkurve (Basis vieler Effekt-Sounds) */
  _noise(t, len, type, f0, f1, vol, pow = 2, q = 1) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, pow);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  _tone(t, len, type, f0, f1, vol) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  /** Angeschlagener Kristall: glockenhell, klingt lange nach */
  chime(f, gain = 1) {
    if (gain <= 0.02 || this.volume <= 0) return;
    const ctx = this._ensure();
    if (!ctx) return;
    const v = this.volume * gain;
    for (const [k, len, vol] of [[1, 2.2, 0.2], [2.01, 1.4, 0.08], [3.98, 0.7, 0.045], [0.5, 1.8, 0.07]]) this._tone(ctx.currentTime, len, 'sine', f * k, f * k, v * vol);
  }

  /** Effekt-Sounds für Flüssigkeiten und Ausrüstung */
  playFx(kind, gain = 1) {
    if (gain <= 0.02 || this.volume <= 0) return;
    const ctx = this._ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const v = this.volume * gain;
    switch (kind) {
      case 'splash':
        this._noise(t, 0.45, 'bandpass', 1300, 380, v * 0.42, 2.2, 0.8);
        for (let i = 0; i < 4; i++) this._tone(t + 0.05 + i * 0.06 + Math.random() * 0.04, 0.06, 'sine', 500 + Math.random() * 700, 1200 + Math.random() * 600, v * 0.045);
        break;
      case 'swim':
        this._noise(t, 0.25, 'bandpass', 900, 500, v * 0.35, 2, 1.2);
        break;
      case 'sizzle':
        this._noise(t, 0.8, 'highpass', 2600, 4200, v * 0.55, 1.4, 0.7);
        for (let i = 0; i < 8; i++) this._noise(t + Math.random() * 0.6, 0.015, 'highpass', 3000, 3000, v * 0.5, 1, 1);
        break;
      case 'explosion':
        this._noise(t, 1.6, 'lowpass', 900, 70, v * 2.2, 1.6, 0.7);
        this._tone(t, 0.9, 'sine', 70, 32, v * 0.9);
        this._noise(t + 0.05, 1.0, 'bandpass', 2400, 600, v * 0.35, 3, 1);
        break;
      case 'fuse':
        this._noise(t, 0.3, 'highpass', 4500, 5200, v * 0.22, 0.6, 1);
        break;
      case 'scan':
        this._tone(t, 0.35, 'sine', 420, 1700, v * 0.25);
        this._tone(t + 0.32, 0.5, 'sine', 1760, 1760, v * 0.16);
        this._tone(t + 0.62, 0.45, 'sine', 1760, 1760, v * 0.07);
        break;
      case 'place':
        this._noise(t, 0.08, 'lowpass', 1400, 400, v * 0.8, 3, 1);
        this._tone(t, 0.09, 'triangle', 230, 160, v * 0.3);
        break;
      case 'bucket':
        this._tone(t, 0.18, 'triangle', 820, 760, v * 0.18);
        this._noise(t + 0.04, 0.35, 'bandpass', 700, 300, v * 0.6, 2, 2);
        break;
      case 'click':
        this._tone(t, 0.05, 'square', 1200, 900, v * 0.08);
        break;
      case 'chirp': { // Singvogel: zwei, drei schnelle Triller
        const f = 2600 + Math.random() * 1400;
        for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) this._tone(t + i * 0.09, 0.07, 'sine', f, f * (1.25 + Math.random() * 0.2), v * 0.09);
        break;
      }
      case 'honk': // Wildgans
        for (let i = 0; i < 2; i++) this._tone(t + i * 0.22, 0.16, 'sawtooth', 380, 300, v * 0.05);
        break;
      case 'slotin': // Ware rutscht in einen Maschinen-Slot
        this._noise(t, 0.12, 'bandpass', 900, 500, v * 0.5, 2, 1.5);
        this._tone(t + 0.06, 0.12, 'triangle', 320, 180, v * 0.28);
        this._tone(t + 0.1, 0.08, 'square', 140, 110, v * 0.06);
        break;
      case 'slotout': // Ware aus dem Ausgang nehmen
        this._tone(t, 0.09, 'triangle', 260, 420, v * 0.22);
        this._noise(t + 0.03, 0.1, 'highpass', 1600, 2400, v * 0.25, 1, 1.5);
        break;
      case 'pneumatic': // Rohrpost: Zischen + Plopp
        this._noise(t, 0.55, 'bandpass', 600, 3200, v * 0.5, 1.2, 0.8);
        this._tone(t + 0.5, 0.1, 'sine', 520, 180, v * 0.3);
        break;
      case 'drip': {
        const f = 1300 + Math.random() * 900;
        this._tone(t, 0.09, 'sine', f, f * 1.7, v * 0.22);
        this._tone(t + 0.02, 0.12, 'sine', f * 0.6, f * 0.9, v * 0.08);
        break;
      }
      case 'lavapop':
        this._tone(t, 0.18, 'sine', 140, 60, v * 0.4);
        this._noise(t, 0.25, 'lowpass', 600, 150, v * 0.5, 2, 1);
        break;
      case 'thunder':
        this._noise(t, 0.25, 'highpass', 1800, 900, v * 0.9, 1.5, 0.7);
        this._noise(t + 0.05, 3.2, 'lowpass', 420, 60, v * 2.6, 1.3, 0.8);
        this._noise(t + 0.6 + Math.random() * 0.5, 2.2, 'lowpass', 260, 50, v * 1.6, 1.6, 0.8);
        break;
      case 'bat':
        for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
          const f = 5200 + Math.random() * 2500;
          this._tone(t + i * 0.07, 0.035, 'sine', f, f * 0.75, v * 0.07);
        }
        break;
    }
  }

  play(kind, gain = 1) {
    if (gain <= 0.02 || this.volume <= 0) return;
    const ctx = this._ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.connect(this.master);
    const vol = this.volume * gain;
    if (kind === 'hit' || kind === 'dig' || kind === 'break') {
      const len = kind === 'hit' ? 0.06 : 0.18;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, kind === 'hit' ? 3 : 2);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = kind === 'dig' ? 900 : kind === 'hit' ? 2400 : 1600;
      src.connect(f);
      f.connect(g);
      g.gain.value = vol * (kind === 'hit' ? 0.5 : 0.9);
      src.start(t);
    } else if (kind === 'fanfare') {
      // Errungenschaft: kleine aufsteigende Dreiklang-Fanfare
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = ctx.createOscillator();
        const gg = ctx.createGain();
        o.type = 'triangle';
        o.frequency.value = f;
        const t0 = t + i * 0.09;
        gg.gain.setValueAtTime(0.0001, t0);
        gg.gain.linearRampToValueAtTime(vol * (i === 3 ? 0.32 : 0.22), t0 + 0.01);
        gg.gain.exponentialRampToValueAtTime(0.0001, t0 + (i === 3 ? 0.6 : 0.2));
        o.connect(gg);
        gg.connect(this.master);
        o.start(t0);
        o.stop(t0 + 0.65);
      });
    } else {
      // "coin" / "ui" / "error"
      const o = ctx.createOscillator();
      o.type = kind === 'error' ? 'square' : 'triangle';
      const f0 = kind === 'coin' ? 880 : kind === 'error' ? 180 : 520;
      o.frequency.setValueAtTime(f0, t);
      if (kind === 'coin') o.frequency.setValueAtTime(f0 * 1.5, t + 0.07);
      g.gain.setValueAtTime(vol * 0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.25);
    }
  }
}
