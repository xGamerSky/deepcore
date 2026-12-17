/**
 * Visuelle Effekte (Abbau-Partikel) und einfache, synthetisierte Platzhalter-Sounds.
 */
import { MeshBuilder, StandardMaterial, Color3, Color4, Vector3 } from '@babylonjs/core';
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
    this.volume = 0.35;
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
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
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

  /** Effekt-Sounds für Flüssigkeiten und Ausrüstung */
  playFx(kind, gain = 1) {
    if (gain <= 0.02 || this.volume <= 0) return;
    const ctx = this._ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const v = this.volume * gain;
    switch (kind) {
      case 'splash':
        this._noise(t, 0.5, 'bandpass', 1400, 380, v * 1.1, 2.2, 0.8);
        for (let i = 0; i < 5; i++) this._tone(t + 0.05 + i * 0.06 + Math.random() * 0.04, 0.07, 'sine', 500 + Math.random() * 700, 1200 + Math.random() * 600, v * 0.12);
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
