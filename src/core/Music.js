/**
 * Spielmusik: "DEEPCORE – Original Soundtrack Collection" – 5 EPs × 6 Stücke (siehe music/Tracks.js).
 *
 * Alles wird live synthetisiert (music/Synth.js). Jedes Stück hat eine feste Form (Intro, Thema A,
 * Gegenthema B, Höhepunkt C, Ausklang) mit eigenen Akkorden und Melodien; die Melodien werden aus
 * dem Titel abgeleitet und sind deshalb bei jedem Abspielen gleich – nur Verzierungen variieren.
 *
 * Welche EP läuft, hängt vom Ort ab (Höhle, Tiefe, Basis, Maschinenpark, Oberwelt, fremder Planet)
 * oder von der Auswahl in den Einstellungen. Zwischen zwei Stücken gibt es eine kurze Pause.
 */
import { Synth } from './music/Synth.js';
import { TRACKS, EPS, SCALES, parseForm } from './music/Tracks.js';

const mod = (a, n) => ((a % n) + n) % n;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function seedOf(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GENRE = ['ambient', 'industrial', 'orchestral', 'folk', 'synthwave'];
/** Lautstärkeausgleich je EP (gemessen, damit alle EPs gleich laut wirken) */
const EP_TRIM = [1.1, 0.75, 1.15, 1.6, 1.1];

/** Tonumfang der Melodie-Instrumente (MIDI) */
const RANGE = {
  choir: [57, 76],
  piano: [60, 84],
  glass: [69, 91],
  cello: [45, 64],
  strings: [55, 77],
  synth: [60, 81],
  bellsynth: [67, 88],
  brass: [53, 72],
  horn: [53, 72],
  flute: [67, 89],
  whistle: [72, 93],
  violin: [64, 86],
  fiddle: [62, 84],
  lute: [55, 76],
  harp: [60, 84],
  lead: [60, 81],
};

/** Rhythmus-Bausteine für Melodietakte: [Startschritt, Länge] in Sechzehnteln */
const RH = {
  4: {
    slow: [[[0, 8], [8, 8]], [[0, 12], [12, 4]], [[0, 16]], [[0, 6], [6, 2], [8, 8]], [[0, 4], [4, 4], [8, 8]], [[4, 4], [8, 8]]],
    mid: [[[0, 4], [4, 4], [8, 6], [14, 2]], [[0, 3], [3, 3], [6, 2], [8, 8]], [[0, 2], [2, 2], [4, 4], [8, 4], [12, 4]], [[0, 6], [6, 2], [8, 4], [12, 4]], [[0, 4], [6, 2], [8, 8]], [[0, 8], [8, 4], [12, 4]]],
    fast: [[[0, 2], [2, 2], [4, 2], [6, 2], [8, 4], [12, 4]], [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 2], [14, 2]], [[0, 3], [3, 3], [6, 2], [8, 2], [10, 2], [12, 4]], [[0, 4], [4, 2], [6, 2], [8, 4], [12, 2], [14, 2]]],
    end: [[[0, 16]], [[0, 8], [8, 8]], [[0, 4], [4, 12]]],
  },
  6: {
    slow: [[[0, 6], [6, 6]], [[0, 4], [4, 2], [6, 6]], [[0, 12]], [[0, 6], [6, 4], [10, 2]]],
    mid: [[[0, 4], [4, 2], [6, 4], [10, 2]], [[0, 2], [2, 2], [4, 2], [6, 6]], [[0, 6], [6, 2], [8, 2], [10, 2]], [[0, 4], [4, 2], [6, 6]]],
    fast: [[[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2]], [[0, 4], [4, 2], [6, 2], [8, 2], [10, 2]], [[0, 2], [2, 2], [4, 2], [6, 4], [10, 2]], [[0, 4], [4, 2], [6, 4], [10, 2]]],
    end: [[[0, 12]], [[0, 6], [6, 6]], [[0, 4], [4, 8]]],
  },
};

// ====================================================================== Komposition

/** Baut aus den Stückdaten den kompletten Ablauf: Akkorde, Melodien, Begleitmuster */
export function compose(tr) {
  const R = makeRng(seedOf(tr.t));
  const pick = (a) => a[Math.floor(R() * a.length)];
  const sc = SCALES[tr.mode];
  const semis = (i) => 12 * Math.floor(i / 7) + sc[mod(i, 7)];
  const spb = tr.m === 6 ? 12 : 16;
  const beat = tr.m === 6 ? 6 : 4;
  const sd = 60 / tr.bpm / (tr.m === 6 ? 6 : 4);
  const feat = new Set(tr.feat || []);

  const chordCache = new Map();
  const chordOf = (tok) => {
    if (chordCache.has(tok)) return chordCache.get(tok);
    const [, dg, q, sev] = tok.match(/^(\d)([Mm]?)(\^?)$/);
    const d = +dg - 1;
    const idx = [d, d + 2, d + 4];
    if (sev) idx.push(d + 6);
    let pcs = idx.map((i) => tr.key + semis(i));
    if (q) {
      pcs[1] = pcs[0] + (q === 'M' ? 4 : 3);
      pcs[2] = pcs[0] + 7;
    }
    // Bass: Grundton zwischen 36 und 47
    let root = pcs[0];
    while (root > 47) root -= 12;
    while (root < 36) root += 12;
    // Mittellage: jeder Ton so nah wie möglich an 60
    const notes = pcs
      .map((p) => {
        let n = p;
        while (n > 66) n -= 12;
        while (n < 54) n += 12;
        return n;
      })
      .sort((a, b) => a - b);
    const ch = { tok, deg: d, idx: idx.map((i) => mod(i, 7)), root, notes, alt: q ? { idx: mod(d + 2, 7), pc: mod(pcs[1], 12) } : null };
    chordCache.set(tok, ch);
    return ch;
  };

  const secs = parseForm(tr.form);
  const progs = {};
  for (const s of new Set(secs.map((x) => x.s))) {
    const txt = tr.prog[s] ?? (s === 'I' ? tr.prog.A.split(' ')[0] : s === 'O' ? '4 1' : tr.prog.A);
    progs[s] = txt.split(' ').map(chordOf);
  }
  const chordAt = (s, bar) => {
    const p = progs[s];
    return p[Math.floor(bar / tr.harm) % p.length];
  };
  const tonic = chordOf('1');

  // ---- Melodien
  const lead = tr.lead;
  const [lo, hi] = RANGE[lead] || [60, 84];
  let base = tr.key;
  while (base < lo) base += 12;
  while (base >= lo + 12) base -= 12;
  let imin = -7;
  while (base + semis(imin) < lo) imin++;
  let imax = 14;
  while (base + semis(imax) > hi) imax--;
  const center = Math.round((imin + imax) / 2);

  const nearestCT = (x, ch, avoid = null) => {
    let best = x,
      bd = 99;
    for (let j = imin; j <= imax; j++) {
      if (!ch.idx.includes(mod(j, 7)) || j === avoid) continue;
      const d = Math.abs(j - x) + (R() < 0.5 ? 0.1 : 0);
      if (d < bd) {
        bd = d;
        best = j;
      }
    }
    return best;
  };
  const nearestDeg = (x, degs) => {
    let best = x,
      bd = 99;
    for (let j = imin; j <= imax; j++)
      if (degs.includes(mod(j, 7)) && Math.abs(j - x) < bd) {
        bd = Math.abs(j - x);
        best = j;
      }
    return best;
  };

  const g = GENRE[tr.ep];
  const order = ['slow', 'mid', 'fast'];
  const baseSpeed = {
    ambient: 0,
    industrial: 1,
    orchestral: tr.bpm < 80 ? 0 : 1,
    folk: feat.has('jig') || tr.bpm >= 100 ? 2 : feat.has('calm') ? 0 : 1,
    synthwave: tr.bpm < 90 ? 0 : 1,
  }[g];

  const genPhrase = (s, bias) => {
    const prog = progs[s];
    const cyc = Math.max(8, prog.length * tr.harm);
    let k = baseSpeed + (s === 'B' ? -1 : s === 'C' ? 1 : 0);
    if (g === 'ambient') k = Math.min(k, 1);
    const pal = RH[tr.m][order[clamp(k, 0, 2)]];
    const endPal = RH[tr.m].end;
    const rhA = pick(pal),
      rhB = pick(pal);
    const ctr = clamp(center + bias, imin + 2, imax - 2);
    let cur = nearestCT(ctr, chordAt(s, 0));
    let dir = R() < 0.5 ? 1 : -1;
    const bars = [];
    // Melodiebogen: steigt zur Mitte der Phrase an und fällt zum Ende
    const peak = 2 + Math.floor(R() * 3);
    for (let b = 0; b < cyc; b++) {
      const ch = chordAt(s, b);
      const last = b === cyc - 1;
      const aim = ctr + Math.round(Math.sin((Math.PI * (b + 0.5)) / cyc) * peak) - (b >= cyc - 2 ? 1 : 0);
      // Sequenz: Takt 3 greift das Motiv aus Takt 1 auf, verschoben auf den neuen Akkord
      if (b === 2 && cyc >= 4 && R() < 0.65) {
        const src = bars[0];
        const d = nearestCT(src[0].i + (R() < 0.5 ? 1 : -1), ch) - src[0].i;
        bars.push(src.map((n) => ({ ...n, i: clamp(n.i + d, imin, imax) })));
        cur = bars[b].at(-1).i;
        continue;
      }
      // in langen Phrasen: zweite Hälfte variiert die erste
      if (b >= 4 && !last && R() < 0.55) {
        bars.push(bars[b - 4].map((n) => ({ ...n, i: n.st % beat && R() < 0.4 ? clamp(n.i + (R() < 0.5 ? 1 : -1), imin, imax) : n.i })));
        cur = bars[b].at(-1).i;
        continue;
      }
      const rh = last ? pick(endPal) : R() < 0.8 ? (b % 2 ? rhB : rhA) : pick(pal);
      const notes = [];
      rh.forEach(([st, len], j) => {
        const strong = st % beat === 0;
        let i;
        if (b === 0 && j === 0) i = cur;
        else if (last && j === rh.length - 1) i = nearestDeg(cur, ch.idx.includes(4) ? [4, 0] : ch.idx);
        else if (strong) {
          if (Math.abs(cur - aim) > 1) dir = aim > cur ? 1 : -1;
          i = nearestCT(cur + dir * (R() < 0.5 ? 1 : 2), ch, R() < 0.75 ? cur : null);
        } else {
          i = cur + dir * (R() < 0.7 ? 1 : 2);
          if (R() < 0.25) dir = -dir;
        }
        if (i > imax) {
          i = imax - (i - imax);
          dir = -1;
        }
        if (i < imin) {
          i = imin + (imin - i);
          dir = 1;
        }
        i = clamp(i, imin, imax);
        if (R() < 0.15) dir = -dir;
        notes.push({ st, len, i });
        cur = i;
      });
      bars.push(notes);
    }
    // Nachsatz: gleiche Phrase, endet aber auf dem Grundton
    const p2 = bars.map((b) => b.map((n) => ({ ...n })));
    const lb = p2.at(-1);
    const ln = lb.at(-1);
    ln.i = nearestDeg(ln.i, [0]);
    return { cyc, p1: bars, p2 };
  };

  const mel = {};
  for (const s of ['A', 'B', 'C']) if (progs[s]) mel[s] = genPhrase(s, s === 'B' ? 2 : s === 'C' ? 1 : 0);

  // ---- Begleitmuster (fest pro Stück)
  const pat = {
    arp: pick([[0, 1, 2, 3, 2, 1, 0, 1], [0, 2, 1, 3, 0, 2, 1, 3], [0, 1, 2, 4, 3, 2, 1, 2], [0, 4, 2, 4, 1, 4, 2, 4], [0, 1, 2, 3, 4, 5, 4, 3]]),
    bass8: pick([[0, 0, 12, 0, 0, 12, 0, 7], [0, -1, 0, 0, 12, -1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0], [0, 12, 0, 12, 0, 12, 0, 12], [0, 0, -1, 0, 7, 0, -1, 12]]),
    kick: pick([[0, 4, 8, 12], [0, 6, 8, 12], [0, 3, 8, 10], [0, 8, 10]]),
    metal: [pick([2, 6, 10, 14]), pick([3, 7, 11, 15]), pick([5, 13])],
    metalPitch: 0.7 + R() * 0.8,
    lute: tr.m === 6 ? pick([[0, 2, 3, 1, 2, 3], [0, 1, 2, 3, 2, 1], [0, 3, 2, 0, 3, 2]]) : pick([[0, 1, 2, 3, 0, 2, 3, 1], [0, 2, 1, 3, 0, 3, 2, 1], [0, 1, 2, 1, 0, 3, 2, 3]]),
    harp: pick(['up', 'updown', 'wave']),
    drumFill: R() < 0.5,
  };
  if (feat.has('heartbeat')) pat.kick = [0, 3, 8, 11];
  if (feat.has('halftime') || feat.has('halfdrums')) pat.kick = [0, 10];
  if (feat.has('drive')) pat.kick = [0, 4, 8, 12];
  if (feat.has('straight')) pat.kick = [0, 4, 8, 12];

  return { tr, feat, secs, progs, chordAt, tonic, mel, base, semis, spb, beat, sd, pat, lead, genre: g };
}

// ====================================================================== Wiedergabe

export class Music {
  constructor(sound) {
    this.sound = sound;
    this.volume = 0.2; // wird von Game.applySettings überschrieben
    this.choice = 'auto'; // 'auto' oder EP-Nummer 0–4
    this.playing = false;
    this.rest = 8; // kurze Pause nach dem Laden
    this.plan = null;
    this.history = [];
    this.onTrack = null; // (track, ep) => void
    this.synth = null;
    this.wantEps = [2];
    this.mismatch = 0;
  }

  get now() {
    if (!this.playing || !this.plan) return null;
    const tr = this.plan.tr;
    return { title: tr.t, ep: EPS[tr.ep].name, epIndex: tr.ep };
  }

  _ensure() {
    const ctx = this.sound.ctx;
    if (!ctx) return null;
    if (!this.synth || this.synth.ctx !== ctx) this.synth = new Synth(ctx);
    return ctx;
  }

  _level() {
    return this.volume * 1.1 * (this.plan ? EP_TRIM[this.plan.tr.ep] : 1);
  }

  setVolume(v) {
    this.volume = v;
    if (this.synth && this.playing && !this.fading) this.synth.master.gain.setTargetAtTime(this._level(), this.sound.ctx.currentTime, 0.3);
  }

  /** 'auto' oder 0–4: feste EP */
  setChoice(c) {
    const v = c === 'auto' || c == null ? 'auto' : +c;
    if (v === this.choice) return;
    this.choice = v;
    if (this.playing && v !== 'auto' && this.plan.tr.ep !== v) this.skip();
  }

  /** aktuelles Stück ausblenden, gleich danach das nächste */
  skip() {
    if (this.playing) this._stop(1.2);
    this.rest = 1.6;
  }

  /** EPs, die an diesem Ort passen (erste = bevorzugt) */
  static epsFor(info) {
    const under = info.cover >= 6;
    if (info.machines >= 3) return [1];
    if (under) return info.depth >= 1500 ? [4, 0] : info.machines >= 1 ? [0, 1] : [0];
    if (info.planet && info.planet !== 'terra') return [4, 2];
    if (info.nearHome) return info.night ? [3] : [3, 2];
    return info.night ? [3, 0] : [2, 3];
  }

  _pickTrack(eps) {
    let ep = eps[0];
    if (eps.length > 1 && Math.random() < 0.35) ep = eps[1 + Math.floor(Math.random() * (eps.length - 1))];
    const list = TRACKS.filter((t) => t.ep === ep);
    const fresh = list.filter((t) => !this.history.includes(t.t));
    const tr = (fresh.length ? fresh : list)[Math.floor(Math.random() * (fresh.length || list.length))];
    this.history.push(tr.t);
    if (this.history.length > 12) this.history.shift();
    return tr;
  }

  /** zum Testen und für die Einstellungen: bestimmtes Stück sofort starten */
  play(ep, idx) {
    const tr = TRACKS.filter((t) => t.ep === ep)[idx ?? 0];
    if (!tr) return;
    if (this.playing) this._stop(0.4);
    this._start(tr, 0.6);
  }

  _setupMix(p) {
    const s = this.synth;
    const g = p.genre;
    const tr = p.tr;
    const beatSec = 60 / tr.bpm;
    s.setDelay(beatSec * (tr.m === 6 ? 0.5 : 0.75), g === 'ambient' ? 0.45 : 0.32);
    const echo = p.feat.has('echo') ? 0.55 : 0;
    const M = {
      ambient: { pad: [0.9, 0.85], pad2: [0.7, 0.9], drone: [0.45, 0.4], lead: [1.9, 0.7, 0.25 + echo], lead2: [0.6, 0.8], bass: [0.8, 0.5], fx: [0.8, 1, 0.2], perc: [0.8, 0.8] },
      industrial: { pad: [1.3, 0.4], drums: [1.5, 0.1], snare: [1.2, 0.25], perc: [0.9, 0.3], arp: [0.8, 0.3, 0.2], lead: [2.4, 0.35, 0.15], lead2: [1.4, 0.35], bass: [0.9, 0.1], fx: [0.6, 0.4] },
      orchestral: { pad: [0.85, 0.6], pad2: [0.7, 0.7], lead: [1.7, 0.55], lead2: [1.1, 0.6], bass: [0.6, 0.45], harp: [0.8, 0.55], drums: [0.9, 0.5], perc: [0.8, 0.6], choir: [0.8, 0.8], fx: [0.7, 0.8] },
      folk: { pad: [0.6, 0.45], lute: [0.8, 0.3], lead: [1.6, 0.35], lead2: [1.1, 0.35], bass: [0.55, 0.25], drums: [0.9, 0.2], perc: [0.6, 0.25], drone: [0.7, 0.4], harp: [0.8, 0.45] },
      synthwave: { pad: [0.8, 0.55], arp: [0.7, 0.35, 0.3], lead: [1.9, 0.4, 0.35], lead2: [1.2, 0.4, 0.3], bass: [0.6, 0.1], drums: [0.8, 0.12], snare: [0.85, 0.6], perc: [0.6, 0.3], fx: [0.6, 0.6, 0.4] },
    }[g];
    for (const c of s.channels.values()) c.out.gain.value = 0;
    for (const [name, [gain, rev, dly]] of Object.entries(M)) s.ch(name, { gain, rev, dly: dly ?? 0, lp: 18000, hp: 20 });
    if (g === 'industrial') s.ch('dbass', { gain: 0.3, rev: 0.1, drive: 3.5, lp: 2600 });
    if (g === 'synthwave') s.ch('dbass', { gain: p.feat.has('dist') ? 0.45 : 0, rev: 0.1, drive: 2.5, lp: 3200 });
    for (const c of s.channels.values()) c.pump.gain.cancelScheduledValues(0), (c.pump.gain.value = 1);
  }

  _start(tr, fadeIn = 2.5) {
    const ctx = this._ensure();
    if (!ctx) return;
    this.plan = compose(tr);
    this.playing = true;
    this.fading = false;
    this._setupMix(this.plan);
    this.si = 0;
    this.barInSec = 0;
    this.bar = 0;
    this.st = 0;
    this.occ = {};
    this.prevMel = null;
    this.nextT = ctx.currentTime + 0.25;
    const m = this.synth.master.gain;
    m.cancelScheduledValues(ctx.currentTime);
    m.setValueAtTime(Math.max(0.0001, m.value), ctx.currentTime);
    m.setTargetAtTime(this._level(), ctx.currentTime, fadeIn / 3);
    this.onTrack?.(tr, EPS[tr.ep]);
  }

  _stop(fade = 4) {
    if (!this.playing) return;
    const ctx = this.sound.ctx;
    this.fading = true;
    const m = this.synth.master.gain;
    m.cancelScheduledValues(ctx.currentTime);
    m.setValueAtTime(m.value, ctx.currentTime);
    m.setTargetAtTime(0, ctx.currentTime, fade / 3);
    this.playing = false;
  }

  _schedule() {
    const ctx = this.sound.ctx;
    const p = this.plan;
    // nach einem Ruckler (Tab im Hintergrund) nicht alles nachholen
    if (this.nextT < ctx.currentTime - 0.2) {
      const miss = Math.ceil((ctx.currentTime - this.nextT) / p.sd);
      for (let k = 0; k < miss && this.playing; k++) this._advance();
      this.nextT = ctx.currentTime + 0.05;
    }
    while (this.playing && this.nextT < ctx.currentTime + 0.3) {
      this._tick(this.nextT);
      this.nextT += p.sd;
      this._advance();
    }
  }

  _advance() {
    const p = this.plan;
    this.st++;
    if (this.st < p.spb) return;
    this.st = 0;
    this.bar++;
    this.barInSec++;
    if (this.barInSec >= p.secs[this.si].bars) {
      this.occ[p.secs[this.si].s] = (this.occ[p.secs[this.si].s] || 0) + 1;
      this.si++;
      this.barInSec = 0;
      if (this.si >= p.secs.length) {
        // Schlussakkord klingt aus, dann Pause
        this._finale(this.nextT + p.sd);
        this.playing = false;
        this.fading = true;
        const m = this.synth.master.gain;
        const t = this.nextT + 5;
        m.setTargetAtTime(0, t, 1.2);
        this.rest = rnd(25, 55) + 6;
      }
    }
  }

  _finale(t) {
    const p = this.plan;
    const s = this.synth;
    const ch = p.tonic;
    const g = p.genre;
    if (g === 'ambient') s.choir('pad', t, ch.notes, 4, 0.05, 'u', { a: 0.3, r: 3 });
    else if (g === 'orchestral') {
      s.strings('pad', t, ch.notes, 3.5, 0.06, { a: 0.1, r: 2.5 });
      s.timpani('perc', t, ch.root, 0.25);
    } else if (g === 'folk') {
      for (let k = 0; k < 4; k++) s.pluck('lute', t + k * 0.03, ch.notes[k % ch.notes.length] + (k > 2 ? 12 : 0), 0.18, 0.5);
      s.pluck('bass', t, ch.root, 0.25, 0.4);
    } else s.pad('pad', t, ch.notes, 3.5, { wave: 'sawtooth', voices: 3, det: 12, cut: 1800, a: 0.05, r: 3, vel: 0.06 });
    s.bass('bass', t, ch.root, 3, 0.07, g === 'folk' ? 'bowed' : 'sub');
  }

  _tick(t) {
    const p = this.plan;
    const sec = p.secs[this.si];
    const ch = p.chordAt(sec.s, this.barInSec);
    const lastBar = this.barInSec === sec.bars - 1;
    const next = p.secs[this.si + 1];
    const e = {
      t,
      st: this.st,
      sec,
      lv: sec.lv,
      ch,
      bar: this.barInSec,
      gbar: this.bar,
      chordChange: this.st === 0 && this.barInSec % p.tr.harm === 0,
      chordDur: p.tr.harm * p.spb * p.sd,
      lastBar,
      rise: lastBar && next && next.lv > sec.lv,
      first: this.barInSec === 0,
      occ: this.occ[sec.s] || 0,
    };
    // letzter Takt des Stücks: Grundakkord
    if (!next && this.barInSec >= sec.bars - p.tr.harm) e.ch = p.tonic;
    this['_' + p.genre](e);
    this._melody(e);
  }

  // ------------------------------------------------------------------ Melodie

  _melody(e) {
    const p = this.plan;
    const m = p.mel[e.sec.s];
    if (!m || e.lv < 1) return;
    const cycNo = Math.floor(e.bar / m.cyc);
    const lastCyc = Math.floor((e.sec.bars - 1) / m.cyc) === cycNo;
    const phrase = cycNo % 2 === 1 || lastCyc ? m.p2 : m.p1;
    const notes = phrase[e.bar % m.cyc];
    for (const n of notes) {
      if (n.st !== e.st) continue;
      let midi = p.base + p.semis(n.i);
      // alterierte Akkorde (z. B. Dur-Dominante in Moll): Terz anpassen
      if (e.ch.alt && mod(n.i, 7) === e.ch.alt.idx) midi += mod(e.ch.alt.pc - mod(midi, 12) + 6, 12) - 6;
      const dur = n.len * p.sd;
      const vel = [0, 0.75, 0.9, 1][e.lv] * (n.st % p.beat === 0 ? 1 : 0.85) * rnd(0.92, 1.04);
      this._lead(p.lead, e.t + rnd(0, 0.008), midi, dur, vel, this.prevMel, 'lead');
      if (e.lv >= 3) {
        const l2 = p.tr.lead2 || { ambient: 'strings', industrial: p.lead === 'brass' ? 'synth' : 'brass', synthwave: 'lead' }[p.genre];
        if (l2) {
          let m2 = midi + (p.genre === 'synthwave' ? 12 : -12);
          if (p.genre === 'folk') m2 = p.base + p.semis(n.i - 2); // Terz darunter
          const [lo, hi] = RANGE[l2] || [48, 90];
          while (m2 < lo) m2 += 12;
          while (m2 > hi) m2 -= 12;
          this._lead(l2, e.t + 0.01, m2, dur, vel * 0.7, null, 'lead2');
        }
      }
      this.prevMel = midi;
    }
  }

  _lead(kind, t, n, dur, vel, prev, ch) {
    const s = this.synth;
    const slide = prev != null && Math.abs(prev - n) <= 2 && Math.random() < 0.25 ? prev : null;
    switch (kind) {
      case 'choir':
        return s.choir(ch, t, [n], dur + 0.2, 0.07 * vel, 'o', { a: 0.25, r: 0.8 });
      case 'piano':
        return s.piano(ch, t, n, 0.11 * vel, dur);
      case 'glass':
        return s.glass(ch, t, n, 0.06 * vel, dur);
      case 'cello':
        return s.strings(ch, t, [n], dur, 0.075 * vel, { a: 0.15, r: 0.5, cut: 1800 });
      case 'strings':
        return s.strings(ch, t, [n], dur, 0.06 * vel, { a: 0.2, r: 0.6 });
      case 'violin':
        return s.fiddle(ch, t, n, dur, 0.045 * vel, { a: 0.12, r: 0.4, vib: 12 });
      case 'synth':
        return s.lead(ch, t, n, dur * 0.9, 0.045 * vel, { wave: 'square', cut: 2200, from: slide });
      case 'bellsynth':
        s.bell(ch, t, n, 0.05 * vel, 0.6);
        return s.arp(ch, t, n, 0.03 * vel, 2400, { wave: 'triangle', dec: Math.min(0.6, dur) });
      case 'brass':
        return s.horn(ch, t, n, dur * 0.92, 0.055 * vel, { bright: 4.5 });
      case 'horn':
        return s.horn(ch, t, n, dur, 0.055 * vel, { bright: 3.2, a: 0.12 });
      case 'flute':
        return s.flute(ch, t, n, dur, 0.06 * vel, { from: slide });
      case 'whistle':
        return s.flute(ch, t, n, dur * 0.95, 0.05 * vel, { from: slide, vr: 6, vib: 10, breath: 0.5 });
      case 'fiddle':
        return s.fiddle(ch, t, n, dur * 0.95, 0.045 * vel, { from: dur > 0.3 && Math.random() < 0.3 ? n + 2 : slide });
      case 'lute':
        s.pluck(ch, t, n, 0.24 * vel, 0.65);
        if (dur > 0.7) s.pluck(ch, t + dur / 2, n, 0.12 * vel, 0.5);
        return;
      case 'harp':
        return s.pluck(ch, t, n, 0.2 * vel, 0.35);
      case 'lead':
      default:
        return s.lead(ch, t, n, dur * 0.92, 0.045 * vel, { from: slide, cut: this.plan.feat.has('dreamy') ? 2000 : 3000 });
    }
  }

  // ------------------------------------------------------------------ Genres

  /** EP 01 – Dark Ambient: Bordun, Chor/Streicher, Klavier, Kristallglocken */
  _ambient(e) {
    const s = this.synth;
    const { t, st, lv, ch } = e;
    const p = this.plan;
    const f = p.feat;
    if (e.chordChange) {
      s.drone('drone', t, Math.max(26, ch.root - 12), e.chordDur + 0.5, 0.05 + lv * 0.008, 240 + lv * 70);
      if (f.has('shimmer')) s.pad('pad', t, ch.notes.map((n) => n + 12), e.chordDur, { wave: 'sine', voices: 2, det: 5, cut: 5000, a: 1.2, r: 2.2, vel: 0.08 });
      else if (p.lead === 'choir') s.strings('pad', t, ch.notes, e.chordDur, 0.035 + lv * 0.007, { a: 1.6, r: 2, cut: 1500 });
      else s.choir('pad', t, ch.notes, e.chordDur, 0.05 + lv * 0.008, lv >= 2 ? 'o' : 'u', { a: 1.5, r: 2.2 });
      if (lv >= 2) s.strings('pad2', t, [ch.notes.at(-1) + 12], e.chordDur, 0.018 + lv * 0.004, { a: 2, r: 2, cut: 2200 });
      if (lv >= 3 && p.lead !== 'cello') s.bass('bass', t, ch.root, e.chordDur, 0.06, 'bowed');
      if (f.has('rumble') && Math.random() < 0.6) s.rumble('fx', t + rnd(0, 2), rnd(4, 7), 0.07);
      if (Math.random() < 0.12) s.anvil('fx', t + rnd(0.5, 3), 0.01, 0.25 + Math.random() * 0.2);
    }
    if (f.has('whisper') && st === 0 && Math.random() < 0.35) s.whisper('fx', t + rnd(0, 1), rnd(2.5, 4), 0.035, rnd(400, 900));
    if (f.has('drip') && Math.random() < 0.02) s.bell('fx', t, p.base + 24 + p.semis(Math.floor(rnd(0, 7))), 0.018, 0.35);
    if (f.has('shimmer') && lv >= 2 && st % (lv >= 3 ? 2 : 4) === 0) {
      const tones = [...ch.notes, ...ch.notes.map((n) => n + 12)];
      s.glass('perc', t, tones[p.pat.arp[(st / 2) % 8] % tones.length] + 12, 0.018, 0.5);
    }
    if (f.has('heartbeat') && lv >= 1 && (st === 0 || st === 8)) {
      s.kick('perc', t, 0.18 + lv * 0.04, { tone: 40, from: 80, dec: 0.5, click: false });
      s.kick('perc', t + p.sd * 2.5, 0.11 + lv * 0.03, { tone: 38, from: 70, dec: 0.45, click: false });
    }
    if (lv >= 3 && st === 0 && e.bar % 2 === 0 && !f.has('heartbeat')) s.timpani('perc', t, ch.root - 12 < 33 ? ch.root : ch.root - 12, 0.08, 2.5);
    if (e.rise && st === p.spb / 2) s.swell('fx', t, p.sd * p.spb * 0.5, 0.03);
  }

  /** EP 02 – Industrial: Maschinenrhythmen, Metall, verzerrter Bass, Sequencer */
  _industrial(e) {
    const s = this.synth;
    const { t, st, lv, ch } = e;
    const p = this.plan;
    const f = p.feat;
    const P = p.pat;
    if (e.chordChange) s.pad('pad', t, ch.notes, e.chordDur, { wave: 'sawtooth', voices: 2, det: 10, cut: 600 + lv * 260, q: 2.5, a: 0.5, r: 0.8, vel: 0.04 });
    // Werkhallen-Geräusch: leises Ticken/Klopfen schon im Intro
    if (st % 4 === 2 && Math.random() < 0.35) s.metal('perc', t, 0.012, P.metalPitch * rnd(0.7, 1.3), 0.06);
    if (lv >= 1) {
      if (P.kick.includes(st) && !(e.lastBar && P.drumFill && st >= 12)) s.kick('drums', t, 0.45, { tone: 44, dec: 0.32 });
      const seq16 = f.has('seq16');
      if (seq16 || st % 2 === 0) {
        const off = seq16 ? P.bass8[(st >> 1) % 8] : P.bass8[st >> 1];
        if (off >= 0) s.bass('dbass', t, ch.root + off, p.sd * (seq16 ? 0.9 : 1.6), 0.08, 'dist', { cut: 450 + lv * 180 });
      }
      if (f.has('taiko') && (st === 0 || st === 8 || (lv >= 3 && (st === 6 || st === 14)))) s.taiko('drums', t, st % 8 === 0 ? 0.38 : 0.2);
    }
    if (lv >= 2) {
      const half = f.has('halftime');
      if (half ? st === 8 : st === 4 || st === 12) {
        s.snare('snare', t, 0.26, { tone: 180, dec: 0.2 });
        if (lv >= 3) s.clap('snare', t, 0.12);
      }
      if (st % 4 === 2) s.hat('perc', t, 0.06);
      else if (lv >= 3 && st % 2 === 1) s.hat('perc', t, 0.025);
      if (P.metal.includes(st)) s.metal('perc', t, 0.045, P.metalPitch, 0.18);
      const every = f.has('seq16') ? 1 : 2;
      if (st % every === 0) {
        const tones = [...ch.notes, ...ch.notes.map((n) => n + 12)];
        const n = tones[P.arp[(st / every) % 8] % tones.length];
        const cut = 900 + 500 * lv + 600 * Math.sin(e.gbar * 0.4);
        s.arp('arp', t, n, 0.028, cut, { dec: 0.14, wave: 'sawtooth' });
      }
    }
    if (f.has('anvil') && lv >= 1 && (st === 0 || st === 6 || st === 12) && (lv >= 2 || e.bar % 2 === 0)) s.anvil('perc', t, st === 0 ? 0.045 : 0.03, st === 12 ? 0.92 : 1);
    if (f.has('steam')) {
      if (e.first && st === 0) s.steam('fx', t, 1.6, 0.05);
      if (lv >= 1 && e.bar % 2 === 1 && st === 12) s.steam('fx', t, 0.45, 0.04);
    }
    if (e.lastBar && P.drumFill && lv >= 1 && st >= 12) s.snare('snare', t, 0.12 + (st - 12) * 0.05, { tone: 220, dec: 0.1 });
    if (e.rise && st === 0) s.steam('fx', t, p.sd * p.spb, 0.03);
  }

  /** EP 03 – Epic Orchestral: Streicher, Hörner, Harfe, Pauken, Chor */
  _orchestral(e) {
    const s = this.synth;
    const { t, st, lv, ch } = e;
    const p = this.plan;
    const f = p.feat;
    const six = p.tr.m === 6;
    if (e.chordChange) {
      s.strings('pad', t, ch.notes, e.chordDur, 0.04 + lv * 0.01, { a: lv ? 0.35 : 0.9, r: 0.8 });
      if (lv >= 1 && !f.has('ostinato')) s.bass('bass', t, ch.root, e.chordDur, 0.06 + lv * 0.01, 'bowed');
      if (lv >= 2 && (f.has('choir') || lv >= 3)) s.choir('choir', t, ch.notes.map((n) => n + 12), e.chordDur, 0.035 + (lv - 2) * 0.015, 'a', { a: 0.5, r: 1 });
      if (lv >= 3) for (const n of ch.notes.slice(-2)) s.horn('pad2', t, n - 12, e.chordDur * 0.95, 0.022, { bright: 2.5, a: 0.3 });
      if (lv >= 2) s.timpani('perc', t, ch.root < 41 ? ch.root : ch.root - 12, 0.2 + (lv - 2) * 0.08);
    }
    if (lv >= 3 && st === (six ? 6 : 8)) s.timpani('perc', t, ch.root < 41 ? ch.root : ch.root - 12, 0.14);
    // Streicher-Ostinato (treibende Achtel)
    if (f.has('ostinato') && lv >= 1 && st % 2 === 0) {
      const k = (st / 2) % 4;
      const n = ch.root + (k === 2 ? 12 : 0);
      s.bass('bass', t, n, p.sd * 1.5, (k === 0 ? 0.09 : 0.06) + lv * 0.008, 'bowed');
    }
    // Harfe: Akkord-Arpeggio
    if ((f.has('harp') || lv === 0) && lv <= 2 && st % 2 === 0) {
      const tones = [ch.root + 12, ...ch.notes, ...ch.notes.map((n) => n + 12)];
      const k = st / 2;
      const len = tones.length;
      const idx = p.pat.harp === 'up' ? k % len : p.pat.harp === 'updown' ? [0, 1, 2, 3, 4, 3, 2, 1][k % 8] % len : [0, 2, 1, 3, 2, 4, 3, 5][k % 8] % len;
      s.pluck('harp', t, tones[idx], 0.13 + lv * 0.02, 0.35);
    }
    if (f.has('taiko') && lv >= 2) {
      if (st === 0 || st === 6 || st === 8 || (lv >= 3 && st === 11)) s.taiko('drums', t, st === 0 ? 0.36 : 0.22);
    }
    if (e.rise) {
      if (st === p.spb / 2) {
        s.roll('perc', t, ch.root < 41 ? ch.root : ch.root - 12, p.sd * p.spb * 0.5, 0.16);
        s.swell('fx', t, p.sd * p.spb * 0.5, 0.05);
      }
    }
  }

  /** EP 04 – Medieval Folk: Laute, Fiedel, Flöte, Dudelsack, Rahmentrommel */
  _folk(e) {
    const s = this.synth;
    const { t, st, lv, ch } = e;
    const p = this.plan;
    const f = p.feat;
    const six = p.tr.m === 6;
    const calm = f.has('calm');
    // Laute (oder Harfe bei ruhigen Stücken): gezupfte Begleitung in Achteln
    if (st % 2 === 0) {
      const k = st / 2;
      const pi = p.pat.lute[k % p.pat.lute.length];
      const n = pi === 0 ? ch.root + 12 : ch.notes[(pi - 1) % ch.notes.length];
      const harp = f.has('harp');
      s.pluck(harp ? 'harp' : 'lute', t + rnd(0, 0.01), harp ? n + 12 : n, (pi === 0 ? 0.2 : 0.14) * (lv ? 1 : 0.8), harp ? 0.35 : 0.6);
    }
    if (e.chordChange && (calm || lv === 0)) s.pad('pad', t, ch.notes, e.chordDur, { wave: 'triangle', voices: 2, det: 6, cut: 1400, a: 0.8, r: 1.2, vel: 0.05 });
    if (lv >= 1) {
      if (f.has('cello') || calm) {
        if (e.chordChange) s.bass('bass', t, ch.root, e.chordDur, 0.07, 'bowed');
      } else if (st === 0 || st === (six ? 6 : 8)) s.pluck('bass', t, ch.root, 0.3, 0.4);
      if (!calm) {
        const pat = six ? { 0: 0.3, 2: 0.1, 4: 0.12, 6: 0.24, 8: 0.1, 10: 0.12 } : { 0: 0.3, 4: 0.12, 6: 0.1, 8: 0.26, 12: 0.12, 14: 0.1 };
        if (pat[st]) s.bodhran('drums', t, pat[st] * (lv >= 2 ? 1 : 0.7), st % (six ? 6 : 8) !== 0);
      }
    }
    if (lv >= 2) {
      if (f.has('tamb') && (six ? st === 6 || (lv >= 3 && st === 0) : st === 4 || st === 12)) s.tambourine('perc', t, 0.05);
      if (!calm && st % 2 === 1 && lv >= 3) s.shaker('perc', t, 0.02);
      if (f.has('bagpipe') && e.st === 0) s.bagDrone('drone', t, [p.tr.key - 12, p.tr.key - 5], p.sd * p.spb + 0.05, 0.025);
    }
    if (e.rise && st >= p.spb - (six ? 6 : 4) && !calm) s.bodhran('drums', t, 0.12 + 0.03 * (st % 6), true);
  }

  /** EP 05 – Synthwave: breite Flächen, Arpeggiator, Pump-Effekt, Gated Snare */
  _synthwave(e) {
    const s = this.synth;
    const { t, st, lv, ch } = e;
    const p = this.plan;
    const f = p.feat;
    const P = p.pat;
    const dreamy = f.has('dreamy');
    if (e.chordChange) {
      s.pad('pad', t, ch.notes, e.chordDur, { wave: 'sawtooth', voices: 3, det: 14, cut: dreamy ? 1600 : 2400, q: 0.7, a: dreamy ? 1 : 0.35, r: 1, vel: 0.06, sweep: lv === 0 && e.first ? 0.9 : 0 });
      if (f.has('bright') && lv >= 2) s.bell('fx', t, ch.notes.at(-1) + 24, 0.02, 0.8);
    }
    // Arpeggiator in Sechzehnteln, öffnet sich mit der Intensität
    const arpOn = lv >= 1 || e.bar >= 2;
    if (arpOn && (st % (dreamy && lv < 2 ? 2 : 1) === 0)) {
      const tones = [...ch.notes, ...ch.notes.map((n) => n + 12)];
      const n = tones[P.arp[st % 8] % tones.length];
      let cut = 700 + lv * 700 + (lv === 0 ? (e.bar / Math.max(1, e.sec.bars)) * 1200 : 0);
      s.arp('arp', t, n, 0.026, cut, { dec: dreamy ? 0.3 : 0.16, wave: 'sawtooth', wave2: lv >= 3 ? 'square' : null, q: 5 });
    }
    const drums = !dreamy || lv >= 3;
    if (lv >= 1) {
      // Bass: Oktaven in Achteln, bei "drive" in Sechzehnteln
      const drive = f.has('drive');
      if (drive || st % 2 === 0) {
        const k = drive ? st : st >> 1;
        const n = ch.root + (k % 2 ? 12 : 0);
        s.bass(f.has('dist') ? 'dbass' : 'bass', t, n, p.sd * (drive ? 0.85 : 1.7), 0.08, 'synth', { cut: 500 + lv * 150, q: 3 });
      }
      if (drums && P.kick.includes(st)) {
        s.kick('drums', t, 0.42, { tone: 48, dec: 0.3 });
        s.duck(['pad', 'arp', 'bass'], t, lv >= 3 ? 0.65 : 0.5);
      }
    }
    if (lv >= 2 && drums) {
      const half = f.has('halfdrums');
      if (half ? st === 8 : st === 4 || st === 12) s.snare('snare', t, 0.25, { gated: 0.26, tone: 190, hp: 1000 });
      if (st % 4 === 2) s.hat('perc', t, 0.055, lv >= 3 && st === 14);
      else if (lv >= 3 && st % 2 === 1) s.hat('perc', t, 0.02);
    }
    if (f.has('beep') && (lv === 0 || e.sec.s === 'B') && Math.random() < 0.06) s.arp('fx', t, p.base + 24 + p.semis(Math.floor(rnd(0, 7))), 0.015, 4000, { wave: 'sine', dec: 0.08 });
    // Tom-Fill vor stärkeren Abschnitten
    if (e.rise && drums && st >= 12) s.kick('drums', t, 0.25, { from: 260 - (st - 12) * 30, tone: 120 - (st - 12) * 15, dec: 0.25, click: false });
    if (e.rise && st === 0) s.swell('fx', t, p.sd * p.spb, 0.04);
  }

  // ------------------------------------------------------------------ Steuerung

  /**
   * info: {cover, depth, night, planet, machines, nearHome}
   * (alte Aufrufe mit (dt, cover, night) werden weiter verstanden)
   */
  update(dt, info, night) {
    const ctx = this.sound.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (typeof info === 'number') info = { cover: info, depth: info, night };
    if (this.volume <= 0.001) {
      if (this.playing) this._stop(1);
      return;
    }
    const eps = this.choice === 'auto' ? Music.epsFor(info) : [this.choice];
    this.wantEps = eps;
    if (this.playing) {
      // deutlicher Ortswechsel: wenn die laufende EP einige Sekunden nicht mehr passt, sanft wechseln
      if (!eps.includes(this.plan.tr.ep)) {
        this.mismatch += dt;
        if (this.mismatch > (this.choice === 'auto' ? 6 : 0.5)) {
          this._stop(4);
          this.rest = rnd(5, 9);
          this.mismatch = 0;
          return;
        }
      } else this.mismatch = 0;
      this._schedule();
    } else {
      this.rest -= dt;
      if (this.rest <= 0) {
        this.mismatch = 0;
        this._start(this._pickTrack(eps));
      }
    }
  }

  dispose() {
    this.playing = false;
    this.synth?.dispose();
    this.synth = null;
  }
}

export { TRACKS, EPS };
