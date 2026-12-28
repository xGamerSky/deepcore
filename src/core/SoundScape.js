/**
 * Klangkulisse (alles live erzeugt, keine Audiodateien):
 *  - laufende Maschinen in der Nähe: Bohrer schleifen, Schmelzöfen fauchen, Generatoren tuckern,
 *    Windräder rauschen – räumlich (links/rechts) und leiser mit der Entfernung
 *  - Wasser in der Nähe plätschert (Flüsse, Seen, Höhlenwasser)
 *  - nachts zirpen an der Oberfläche Grillen, am Wasser quaken Frösche
 */
import { FLUID } from '../world/BlockRegistry.js';
import { windFactor } from '../world/WeatherState.js';

const MAX_VOICES = 4;
const HEAR = 24; // Hörweite für Maschinen (m)

/** Klangart je Maschinentyp */
function voiceKind(type) {
  if (/drill|excavator/.test(type)) return 'drill';
  if (type === 'smelter' || type === 'alloyworks') return 'furnace';
  if (type === 'sawmill' || type === 'stonemason') return 'drill';
  if (type === 'assembler' || type === 'pump') return 'engine';
  if (type === 'lavaplant' || type === 'reactor') return 'furnace';
  if (type === 'generator') return 'engine';
  if (type === 'windmill') return 'wind';
  return null; // Solar, Speicher, Masten, Wallbox: lautlos
}

function noiseBuffer(ctx, sec, brown = false) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
}

export class SoundScape {
  /** @param {import('./Effects.js').Sound} sound */
  constructor(sound) {
    this.sound = sound;
    this.voices = new Map(); // Maschinen-ID -> Stimme
    this.scanT = 0;
    this.waterT = 0;
    this.water = { amount: 0, dist: 99 };
    this.critterT = 2;
    this.frogT = 4;
    this.bufs = null;
  }

  _ctx() {
    const ctx = this.sound.ctx;
    if (!ctx || ctx.state !== 'running') return null;
    if (!this.bufs) this.bufs = { white: noiseBuffer(ctx, 3), brown: noiseBuffer(ctx, 4, true) };
    return ctx;
  }

  // ------------------------------------------------------------------ Maschinen

  _makeVoice(ctx, kind) {
    const out = ctx.createGain();
    out.gain.value = 0;
    const pan = ctx.createStereoPanner();
    out.connect(pan);
    pan.connect(this.sound.master);
    const nodes = [];
    const src = (buf) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.loopStart = Math.random();
      nodes.push(s);
      return s;
    };
    const osc = (type, f) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      nodes.push(o);
      return o;
    };
    const filt = (type, f, q = 1) => {
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      return b;
    };
    const gain = (v) => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    };
    // Amplitudenmodulation (Rattern/Tuckern)
    const am = (target, rate, depth) => {
      const lfo = osc('sine', rate);
      const lg = gain(depth);
      lfo.connect(lg);
      lg.connect(target.gain);
    };
    if (kind === 'drill') {
      const n = src(this.bufs.white);
      const bp = filt('bandpass', 900, 2.2);
      const g = gain(0.5);
      n.connect(bp).connect(g).connect(out);
      am(g, 17, 0.25);
      const m = osc('sawtooth', 58);
      const lp = filt('lowpass', 260);
      m.connect(lp).connect(gain(0.18)).connect(out);
    } else if (kind === 'furnace') {
      const n = src(this.bufs.brown);
      const lp = filt('lowpass', 520);
      const g = gain(0.9);
      n.connect(lp).connect(g).connect(out);
      am(g, 0.7, 0.25);
      const c = src(this.bufs.white);
      const hp = filt('highpass', 2500);
      const cg = gain(0.05);
      c.connect(hp).connect(cg).connect(out);
      am(cg, 9.3, 0.05);
    } else if (kind === 'engine') {
      const a = osc('sawtooth', 46);
      const b = osc('square', 92);
      const lp = filt('lowpass', 320);
      const g = gain(0.32);
      a.connect(lp);
      b.connect(gain(0.4)).connect(lp);
      lp.connect(g).connect(out);
      am(g, 7.5, 0.16);
    } else if (kind === 'wind') {
      const n = src(this.bufs.brown);
      const bp = filt('bandpass', 340, 1.2);
      const g = gain(1.6);
      n.connect(bp).connect(g).connect(out);
      const lfo = osc('sine', 0.8);
      const lg = gain(0.9);
      lfo.connect(lg);
      lg.connect(g.gain);
      out.rotor = lfo;
    }
    for (const n of nodes) n.start();
    return { out, pan, nodes, kind };
  }

  _stopVoice(v) {
    const ctx = this.sound.ctx;
    const t = ctx.currentTime;
    v.out.gain.setTargetAtTime(0, t, 0.25);
    setTimeout(() => {
      for (const n of v.nodes) {
        try {
          n.stop();
        } catch {}
      }
      v.pan.disconnect();
    }, 1500);
  }

  _updateMachines(game, cam, yaw, cover) {
    const ctx = this._ctx();
    if (!ctx) return;
    // nächstgelegene laufende Maschinen mit Geräusch
    const near = [];
    for (const m of game.state.machines.values()) {
      const kind = voiceKind(m.type);
      if (!kind || m.status !== 'active') continue;
      const dx = m.x + 0.5 - cam.x,
        dy = (m.baseY ?? 0) + 1 - cam.y,
        dz = m.z + 0.5 - cam.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < HEAR) near.push({ m, kind, d, dx, dz });
    }
    near.sort((a, b) => a.d - b.d);
    const keep = new Set(near.slice(0, MAX_VOICES).map((n) => n.m.id));
    for (const [id, v] of this.voices)
      if (!keep.has(id)) {
        this._stopVoice(v);
        this.voices.delete(id);
      }
    const t = ctx.currentTime;
    const vol = this.sound.volume;
    const wf = Math.min(2, windFactor());
    for (const n of near.slice(0, MAX_VOICES)) {
      let v = this.voices.get(n.m.id);
      if (!v) this.voices.set(n.m.id, (v = this._makeVoice(ctx, n.kind)));
      const fall = Math.pow(1 - n.d / HEAR, 2);
      const base = n.kind === 'wind' ? 0.6 * Math.min(1, wf) : n.kind === 'drill' ? 0.6 : n.kind === 'furnace' ? 0.45 : 0.4;
      v.out.gain.setTargetAtTime(base * fall * vol, t, 0.3);
      // links/rechts relativ zur Blickrichtung (yaw 0 = +z)
      const rx = n.dx * Math.cos(yaw) - n.dz * Math.sin(yaw);
      v.pan.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, rx / Math.max(2, n.d))), t, 0.1);
      if (n.kind === 'wind' && v.out.rotor) v.out.rotor.frequency.setTargetAtTime(0.3 + wf * 0.6, t, 0.5);
    }
  }

  // ------------------------------------------------------------------ Wasser

  _scanWater(world, p) {
    let n = 0,
      best = 99;
    const x0 = Math.floor(p.x),
      y0 = Math.floor(p.y),
      z0 = Math.floor(p.z);
    for (let dx = -10; dx <= 10; dx += 2)
      for (let dz = -10; dz <= 10; dz += 2)
        for (let dy = -5; dy <= 2; dy++) {
          const x = x0 + dx,
            y = y0 + dy,
            z = z0 + dz;
          if (FLUID[world.getBlock(x, y, z)] !== 1 || FLUID[world.getBlock(x, y + 1, z)] === 1) continue;
          n++;
          best = Math.min(best, Math.hypot(dx, dy, dz));
          break;
        }
    this.water = { amount: Math.min(1, n / 18), dist: best };
  }

  _updateWater(eyeFluid) {
    const ctx = this._ctx();
    if (!ctx) return;
    const w = this.water;
    const level = w.dist < 12 ? w.amount * (1 - w.dist / 12) : 0;
    if (!this.waterGain) {
      if (level <= 0.01) return;
      const s = ctx.createBufferSource();
      s.buffer = this.bufs.brown;
      s.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 700;
      bp.Q.value = 0.8;
      // Plätschern: langsames Auf und Ab der Lautstärke und Klangfarbe
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.35;
      const lg = ctx.createGain();
      lg.gain.value = 260;
      lfo.connect(lg);
      lg.connect(bp.frequency);
      const g = ctx.createGain();
      g.gain.value = 0;
      s.connect(bp);
      bp.connect(g);
      g.connect(this.sound.master);
      s.start();
      lfo.start();
      this.waterNodes = [s, lfo];
      this.waterGain = g;
      this.waterFilter = bp;
    }
    const t = ctx.currentTime;
    this.waterGain.gain.setTargetAtTime(level * 1.1 * this.sound.volume * (eyeFluid ? 0.3 : 1), t, 0.8);
    this.waterFilter.Q.setTargetAtTime(eyeFluid ? 0.3 : 0.8, t, 0.5);
  }

  // ------------------------------------------------------------------ Nachtgeräusche

  /** Grille: Folge kurzer, hoher Pulse */
  _cricket(gain) {
    const ctx = this._ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.02;
    const f = 4200 + Math.random() * 900;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.sound.master);
    const reps = 2 + Math.floor(Math.random() * 3);
    for (let r = 0; r < reps; r++) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      const t = t0 + r * 0.16;
      g.gain.setValueAtTime(0, t);
      for (let k = 0; k < 4; k++) {
        g.gain.linearRampToValueAtTime(gain, t + k * 0.022 + 0.004);
        g.gain.linearRampToValueAtTime(0, t + k * 0.022 + 0.016);
      }
      o.connect(g);
      g.connect(pan);
      o.start(t);
      o.stop(t + 0.12);
    }
  }

  /** Frosch: zweimal kurz und tief */
  _frog(gain) {
    const ctx = this._ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.02;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.4 - 0.7;
    pan.connect(this.sound.master);
    const f = 150 + Math.random() * 60;
    for (let r = 0; r < 2; r++) {
      const o = ctx.createOscillator();
      o.type = 'square';
      const t = t0 + r * 0.17;
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * 1.35, t + 0.09);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 700;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.connect(lp);
      lp.connect(g);
      g.connect(pan);
      o.start(t);
      o.stop(t + 0.14);
    }
  }

  _updateCritters(dt, game, cover) {
    const day = game.day;
    const night = day ? 1 - day.light : 0;
    if (night < 0.55 || cover > 2 || game.player.eyeFluid) return;
    const terra = (game.state.meta.planet || 'terra') === 'terra';
    const wx = game.state.meta.weather?.k;
    if (!terra || ['rain', 'storm', 'gale'].includes(wx)) return;
    const vol = this.sound.volume;
    this.critterT -= dt;
    if (this.critterT <= 0) {
      this.critterT = 0.4 + Math.random() * 1.6;
      this._cricket(0.09 * vol * night);
    }
    if (this.water.amount > 0.15 && this.water.dist < 14) {
      this.frogT -= dt;
      if (this.frogT <= 0) {
        this.frogT = 2.5 + Math.random() * 6;
        this._frog(0.15 * vol * night * (1 - this.water.dist / 14));
      }
    }
  }

  // ------------------------------------------------------------------ Hauptschleife

  update(dt, game) {
    // Auch bei Lautstärke 0 weiterrechnen: Nur so werden Maschinen und Wasser, die schon klingen, stumm
    if (!this.sound.ctx) return;
    const player = game.player;
    const cam = game.sceneManager.camera.position;
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.5;
      this._updateMachines(game, cam, player.yaw || 0, player.cover);
    }
    this.waterT -= dt;
    if (this.waterT <= 0) {
      this.waterT = 1;
      this._scanWater(game.state.world, player.pos);
      this._updateWater(player.eyeFluid === 1);
    }
    this._updateCritters(dt, game, player.cover);
  }

  dispose() {
    for (const v of this.voices.values()) this._stopVoice(v);
    this.voices.clear();
    for (const n of this.waterNodes || []) {
      try {
        n.stop();
      } catch {}
    }
    this.waterGain?.disconnect();
    this.waterGain = null;
  }
}
