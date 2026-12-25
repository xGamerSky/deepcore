/**
 * Aufnahmen echter Instrumente (public/assets/music) für die durchkomponierten Stücke (Scores.js).
 * Quelle: VSCO 2 Community Edition und VCSL von Versilian Studios, beide CC0 (gemeinfrei).
 *
 * Geladen wird nur, was das nächste Stück braucht; die Aufnahmen des vorigen Stücks werden losgelassen.
 */
import { mtof } from './Synth.js';

/** Instrument → { Name der Aufnahme: gemessene Tonhöhe (MIDI) }; p… = leise gespielt */
export const FILES = {
  bd: { crescmed: 0, f: 0, ff: 0, mf1: 0, mp1: 0 },
  bell: { 60: 60, 62: 62, 64: 64, 66: 66, 68: 68, 70: 70, 72: 72, 74: 74, 76: 76 },
  cb: { 30: 30.01, 34: 34.01, 36: 36.03, 38: 38, 40: 40, 42: 42.02, 44: 43.98, 45: 45.01 },
  cym: { cresc4s: 0, cresc75s: 0, f1: 0, fff1: 0 },
  fl: { 60: 60.01, 64: 63.98, 69: 68.96, 72: 71.99, 76: 76.02, 81: 81, 84: 83.99, 88: 87.99, 93: 93.01, 96: 96.04 },
  gong: { gong2f: 0, gongf: 0, gongfff: 0, gongmf: 0 },
  hh: { v31: 0, v32: 0, rr1: 0 },
  tb: { 41: 41, 46: 46, 50: 50, 53: 53, 60: 60, 63: 63, 65: 65 },
  org: { 36: 36.01, 39: 39.02, 42: 42.03, 45: 44.99, 48: 47.99, 51: 50.97, 54: 53.99, 57: 57, 60: 59.98, 63: 62.98, 66: 66, 69: 69, 72: 71.99, 75: 75, 78: 78, 81: 81.01, 84: 83.95 },
  ped: { 24: 23.97, 27: 26.98, 30: 30.02, 33: 32.97, 36: 35.97, 39: 39.07, 42: 41.99, 45: 45, 48: 47.96, 51: 51, 54: 53.98 },
  pno: { 31: 30.78, 36: 36.07, 43: 42.96, 48: 48, 53: 53, 57: 56.96, 60: 60.05, 64: 64.03, 67: 67.02, 71: 70.99, 74: 73.97, 77: 77.04, 81: 81, 84: 84.01, 91: 90.98, 96: 96.03, p57: 56.97, p81: 80.96, p71: 70.98, p36: 35.99, p48: 47.97, p60: 60.01, p84: 84.01, p96: 96, p74: 73.99, p64: 63.99, p53: 52.96, p77: 77.02, p31: 30.8, p43: 42.92, p67: 66.99, p91: 90.96 },
  rec: { 60: 60.06, 62: 62.04, 64: 64.19, 66: 65.98, 67: 67.03, 69: 69.03, 71: 70.99, 72: 72.04, 74: 73.98, 76: 76.02, 78: 78.05, 79: 79.05, 81: 81.03, 83: 82.97 },
  sn: { v31: 0, v32: 0, v61: 0, v62: 0, v91: 0, v92: 0, rollSNv52: 0 },
  solo: { 55: 54.99, 60: 60.02, 64: 64.04, 67: 67.08, 69: 69.13, 72: 72.05, 76: 76.19, 79: 79.06, 81: 80.97, 84: 83.79 },
  spic: { 36: 35.95, 40: 40.1, 43: 43, 47: 47.02, 50: 49.97, 53: 53.03, 57: 57.04, 60: 59.98, 64: 63.98, 67: 66.84, 71: 71.02, 74: 73.94, 77: 77.03 },
  timp: { 30: 29.6, 35: 34.6, 37: 37.35, 40: 40, 42: 42.2, p30: 29.6, p35: 34.6, p37: 37.35, p40: 40, p42: 42.2 },
  timpr: { 35: 34.6, 40: 40 },
  tomh: { v31: 0, v41: 0 },
  toml: { v31: 0, v41: 0 },
  tranh: { 47: 47.02, 49: 49.08, 51: 51.09, 54: 53.97, 56: 56.06, 59: 58.98, 61: 61.39, 63: 63.07, 66: 65.89, 68: 67.98, 71: 71.06, 73: 72.95, 75: 75.08, 78: 78.02, 80: 80.04, 83: 82.99 },
  vc: { 36: 36, 40: 40, 43: 43, 47: 47, 50: 49.97, 53: 53, 57: 56.99, 60: 59.98, 64: 64, 67: 66.95, 71: 71, 74: 74.07, 77: 77.03 },
  vla: { 48: 48, 52: 52, 55: 54.97, 59: 59, 62: 62.01, 65: 64.98, 69: 69.03 },
  vln: { 55: 55, 57: 57.01, 59: 58.98, 62: 62.01, 66: 65.99, 69: 68.99, 72: 71.98, 76: 76, 79: 79, 83: 83.03, 86: 86.01 },
};

/** Abspielweise: [Pegel, Anschlag s, Ausklang s, hell bei leise … laut (Hz), Kette möglich] */
const PLAY = {
  vln: [0.62, 0.28, 0.9, 1500, 9000, true],
  vla: [0.6, 0.26, 0.9, 1300, 7000, true],
  vc: [0.68, 0.22, 0.8, 1100, 7000, true],
  cb: [0.72, 0.2, 0.8, 700, 4000, true],
  solo: [0.75, 0.09, 0.4, 2200, 11000, true],
  fl: [0.7, 0.07, 0.35, 2500, 9000, true],
  tb: [0.66, 0.08, 0.4, 900, 6500, true],
  rec: [0.7, 0.05, 0.3, 2200, 8000, true],
  org: [0.5, 0.05, 0.55, 1800, 12000, true],
  ped: [0.7, 0.06, 0.6, 600, 3000, true],
  timpr: [0.8, 0.15, 0.5, 700, 6000, true],
  spic: [0.85, 0.002, 0.2, 1400, 9000],
  pno: [0.95, 0.002, 0.5, 1700, 13000],
  tranh: [0.75, 0.002, 1.2, 2200, 12000],
  bell: [0.5, 0.002, 4, 2500, 9000],
};
const DRUM = [0.95, 0.001, 0.4, 900, 16000];
/** Abtastrate der geladenen Aufnahmen: spart Speicher, Höhen über 16 kHz fehlen ohnehin */
const RATE = 32000;

const buffers = new Map(); // Name → Promise<AudioBuffer>

function load(id) {
  let p = buffers.get(id);
  if (!p) {
    p = fetch(`${import.meta.env?.BASE_URL ?? '/'}assets/music/${id}.m4a`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${id}: ${r.status}`))))
      .then((b) => new OfflineAudioContext(1, 1, RATE).decodeAudioData(b))
      .then((buf) => ({ buf, at: onset(buf) }));
    p.catch(() => buffers.delete(id));
    buffers.set(id, p);
  }
  return p;
}

/** Die Kompression schiebt vorn etwas Stille ein: Zeitpunkt des ersten hörbaren Tons */
function onset(buf) {
  const d = buf.getChannelData(0);
  const n = Math.min(d.length, RATE * 0.12);
  for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.004) return Math.max(0, i / RATE - 0.003);
  return 0;
}

/** passende Aufnahme: Name und Abspieltempo */
export function pick(inst, n, vel = 0.7) {
  const F = FILES[inst];
  if (!F) return null;
  if (typeof n === 'string') return F[n] === undefined ? null : { id: `${inst}-${n}`, rate: 1 };
  const soft = vel < 0.55;
  let best = null,
    bd = Infinity;
  for (const [k, midi] of Object.entries(F)) {
    const low = k[0] === 'p';
    // leise Aufnahmen für leise Töne, sonst die lauten
    const d = Math.abs(midi - n) + (low === soft || !('p' + k.replace('p', '') in F) ? 0 : 7);
    if (d < bd) {
      bd = d;
      best = [k, midi];
    }
  }
  return { id: `${inst}-${best[0]}`, rate: Math.pow(2, (n - best[1]) / 12) };
}

/** alle Aufnahmen eines Stücks laden, andere freigeben */
export async function loadSamples(events) {
  const need = new Set();
  for (const e of events) if (FILES[e.i]) need.add(pick(e.i, e.n, e.v).id);
  for (const id of buffers.keys()) if (!need.has(id)) buffers.delete(id);
  const got = new Map();
  await Promise.all([...need].map(async (id) => got.set(id, await load(id))));
  return got;
}

export class Sampler {
  constructor(synth, got) {
    this.s = synth;
    this.got = got;
  }

  /**
   * Ton spielen. o: {a Anschlag, r Ausklang, sw [Anfang, Mitte, Ende] Verlauf der Lautstärke, pan, from gleitet von diesem Ton,
   * skip Sekunden der Aufnahme überspringen}
   */
  play(ch, inst, t, n, dur, vel, o = {}) {
    const P = PLAY[inst] || DRUM;
    const p = pick(inst, n, vel);
    const smp = p && this.got.get(p.id);
    if (!smp) return t;
    const ctx = this.s.ctx;
    const [level, att, rel, dark, bright, chain] = P;
    const a = o.a ?? att,
      r = o.r ?? rel;
    const end = t + dur + r;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.3;
    const cut = (v) => dark + (bright - dark) * v * v;
    const amp = (v) => level * Math.pow(v, 1.12);
    lp.connect(g);
    g.connect(this.s.at(ch, o.pan ?? 0));
    const [v0, v1, v2] = (o.sw ?? [1, 1, 1]).map((x) => Math.min(1, x * vel));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp(v0), t + a);
    lp.frequency.setValueAtTime(cut(v0), t);
    if (o.sw && dur > a) {
      const m = t + Math.max(a + 0.01, dur * 0.55);
      g.gain.linearRampToValueAtTime(amp(v1), m);
      lp.frequency.linearRampToValueAtTime(cut(v1), m);
      if (dur > a + 0.05) {
        g.gain.linearRampToValueAtTime(amp(v2), Math.max(m + 0.01, t + dur));
        lp.frequency.linearRampToValueAtTime(cut(v2), Math.max(m + 0.01, t + dur));
      }
    } else g.gain.setValueAtTime(amp(v0), t + Math.max(a, dur));
    g.gain.setTargetAtTime(0.0001, t + Math.max(a + 0.02, dur) + 0.012, r / 3.5);

    // lange Töne: dieselbe Aufnahme setzt vor ihrem Ende weich überblendet neu an
    const len = (smp.buf.duration - smp.at) / p.rate;
    const X = 0.9;
    let at = t,
      first = true;
    for (let k = 0; k < 6; k++) {
      const skip = (first ? (o.skip ?? 0) : 0.9) + smp.at;
      const src = ctx.createBufferSource();
      src.buffer = smp.buf;
      src.playbackRate.value = p.rate;
      if (first && o.from != null && o.from !== n) {
        src.playbackRate.setValueAtTime(p.rate * (mtof(o.from) / mtof(n)), t);
        src.playbackRate.exponentialRampToValueAtTime(p.rate, t + 0.11);
      }
      const seg = len - (first ? (o.skip ?? 0) : 0.9) / p.rate - 0.45;
      const more = chain && at + seg < end - 0.3;
      let to = lp;
      if (more || !first) {
        to = ctx.createGain();
        to.connect(lp);
        if (!first) {
          to.gain.setValueAtTime(0.0001, at);
          to.gain.linearRampToValueAtTime(1, at + X);
        }
        if (more) {
          to.gain.setValueAtTime(1, Math.max(at + X, at + seg - X));
          to.gain.linearRampToValueAtTime(0.0001, at + seg);
        }
      }
      src.connect(to);
      src.start(at, skip);
      src.stop(more ? at + seg + 0.05 : end + r);
      if (!more) break;
      at += seg - X;
      first = false;
    }
    return end;
  }
}
