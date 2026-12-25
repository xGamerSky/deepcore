/**
 * Schreibwerkzeug für durchkomponierte Stücke (Scores.js): Abschnitte mit eigenem Tempo, Melodien und Akkorde als Text,
 * Lautstärkebögen über ganze Phrasen. Ergebnis ist eine nach Zeit sortierte Liste von Tönen.
 *
 * Melodie: "A4.1.5 D5.0.5 -.1 F5.2~" = Ton.Schläge, "-" Pause, "~" gleitet aus dem Ton davor, "!" betont.
 */
import { makeRng, seedOf } from './Compose.js';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pc = (s) => PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
export const midi = (s) => {
  const [, n, o] = s.match(/^([A-G][#b]?)(-?\d)$/);
  return pc(n) + 12 * (+o + 1);
};
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], sus: [0, 5, 7], sus2: [0, 2, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], add9: [0, 4, 7, 2], madd9: [0, 3, 7, 2], dim: [0, 3, 6] };

/** "F#m/A" → { pcs, bass } */
export function chord(txt) {
  const [, r, q, b] = txt.match(/^([A-G][#b]?)([a-z0-9]*)(?:\/([A-G][#b]?))?$/);
  const root = (pc(r) + 12) % 12;
  return { pcs: QUAL[q].map((x) => (root + x) % 12), root, bass: b ? (pc(b) + 12) % 12 : root };
}

/** Ton mit dieser Tonklasse, der am nächsten an near liegt */
export const close = (p, near) => near + ((((p - near) % 12) + 18) % 12) - 6;

/** höchste Lage (MIDI), die mit den Aufnahmen natürlich klingt */
const TOP = { tb: 69 };

export class Score {
  constructor(title) {
    this.R = makeRng(seedOf(title));
    this.ev = [];
    this.beats = [0]; // Zeitpunkt jedes Schlags in Sekunden
    this.marks = []; // Abschnitte: { name, t }
    this.key = 0;
    this.b0 = 0;
  }

  /** neuer Abschnitt; rit: letzte Schläge werden um diesen Faktor breiter (langsamer), from: Tempo am Anfang */
  part(name, { bars, bpm, m = 4, from = bpm, rit = 1, over = 4, key = 0 }) {
    this.b0 = this.beats.length - 1;
    this.key = key;
    this.m = m;
    const n = bars * m;
    this.marks.push({ name, t: this.beats.at(-1), bars });
    for (let k = 0; k < n; k++) {
      const tempo = from + (bpm - from) * Math.min(1, k / Math.max(1, n - 1));
      const slow = k >= n - over ? 1 + (rit - 1) * ((k - n + over + 1) / over) : 1;
      this.beats.push(this.beats.at(-1) + (60 / tempo) * slow);
    }
    this.n = n;
    return this;
  }

  /** Schlag im Abschnitt → Sekunden */
  time(b) {
    const x = this.b0 + b,
      k = Math.max(0, Math.min(this.beats.length - 2, Math.floor(x)));
    return this.beats[k] + (this.beats[k + 1] - this.beats[k]) * (x - k);
  }

  /** einzelner Ton: i Instrument, b Schlag, n Tonhöhe (Zahl, Name oder Aufnahme), len Schläge, v 0…1 */
  add(i, b, n, len, v, o = {}) {
    const loose = o.tight ? 0.002 : 0.012;
    const t = Math.max(0, this.time(b) + (this.R() - 0.35) * loose + (o.late ?? 0));
    const note = typeof n === 'number' ? n + this.key : /^[A-G][#b]?-?\d$/.test(n) ? midi(n) + this.key : n;
    const { ch, ...rest } = o;
    delete rest.tight;
    delete rest.late;
    if (rest.from != null) rest.from += this.key;
    this.ev.push({ t, i, ch: ch ?? i, n: note, d: this.time(b + len) - this.time(b), v: Math.max(0.05, Math.min(1, v * (0.96 + this.R() * 0.08))), o: rest });
    return this;
  }

  /** Melodie; v = [Anfang, Höhepunkt, Ende] der Phrase, up = Halbtöne versetzt, slow = Dauer mal Faktor */
  mel(i, b, txt, v, o = {}) {
    const { up = 0, slow = 1, leg = 1.02, peak = 0.62, ...rest } = o;
    const toks = txt.trim().split(/\s+/);
    const total = toks.reduce((a, x) => a + parseFloat(x.replace(/[~!]/g, '').slice(x.indexOf('.') + 1)), 0);
    let at = 0,
      prev = null;
    for (const x of toks) {
      const c = x.replace(/[~!]/g, ''),
        name = c.slice(0, c.indexOf('.')),
        len = parseFloat(c.slice(c.indexOf('.') + 1));
      // über der höchsten schönen Lage pausiert das Instrument, die anderen tragen die Spitze
      if (name !== '-' && midi(name) + up + this.key <= (TOP[i] ?? 127)) {
        const n = midi(name) + up,
          p = at / total,
          vel = p < peak ? v[0] + ((v[1] - v[0]) * p) / peak : v[1] + ((v[2] - v[1]) * (p - peak)) / (1 - peak);
        // lange Töne atmen: wachsen an und nehmen ab
        const sw = rest.sw === null ? undefined : (rest.sw ?? (len * slow >= 1.5 ? [0.82, 1.06, 0.72] : undefined));
        this.add(i, b + at * slow, n, len * slow * leg, vel * (x.includes('!') ? 1.15 : 1), { ...rest, sw, from: x.includes('~') && prev != null ? prev : undefined });
        prev = n;
      } else prev = null;
      at += len;
    }
    return this;
  }

  /** "Dm.4 Bb.2" → [{ b, len, c }] */
  prog(txt, b = 0) {
    return txt
      .trim()
      .split(/\s+/)
      .map((x) => {
        const k = x.lastIndexOf('.'),
          e = { b, len: +x.slice(k + 1), c: chord(x.slice(0, k)) };
        b += e.len;
        return e;
      });
  }

  /** liegende Akkorde in enger Führung; count Stimmen um center, v = [Anfang, Ende] über den ganzen Verlauf */
  pad(i, P, center, count, v, o = {}) {
    let prev = null;
    const last = P.at(-1).b + P.at(-1).len,
      first = P[0].b;
    for (const { b, len, c } of P) {
      let best = null,
        bs = Infinity;
      for (let start = center - 14; start <= center + 4; start++) {
        const k0 = c.pcs.indexOf(((start % 12) + 12) % 12);
        if (k0 < 0) continue;
        const sorted = [...c.pcs].sort((x, y) => ((x - start) % 12 + 24) % 12 - ((y - start) % 12 + 24) % 12);
        const N = [];
        for (let k = 0; k < count; k++) N.push(start + ((((sorted[k % sorted.length] - start) % 12) + 12) % 12) + 12 * Math.floor(k / sorted.length));
        const mid = N.reduce((x, y) => x + y, 0) / N.length;
        const cost = Math.abs(mid - center) * (prev ? 0.6 : 2) + (prev ? N.reduce((x, y, k) => x + Math.abs(y - prev[k]), 0) : 0);
        if (cost < bs) {
          bs = cost;
          best = N;
        }
      }
      prev = best;
      const at = (x) => v[0] + ((v[1] - v[0]) * (x - first)) / (last - first);
      const v0 = at(b),
        v1 = at(b + len),
        top = Math.max(v0, v1);
      best.forEach((n, k) => this.add(i, b, n, len * (o.leg ?? 1.03), top, { sw: o.sw === null ? undefined : [v0 / top, ((v0 + v1) / 2 / top) * 1.05, v1 / top], pan: o.spread ? (k / (count - 1 || 1) - 0.5) * o.spread : undefined, ...(o.a ? { a: o.a } : {}), ...(o.r ? { r: o.r } : {}), ch: o.ch }));
    }
    return this;
  }

  /** Bass: Grundton um near */
  bass(i, P, near, v, o = {}) {
    const N = P.length;
    P.forEach(({ b, len, c }, k) => this.add(i, b, close(c.bass, near), len * 1.02, v[0] + ((v[1] - v[0]) * k) / Math.max(1, N - 1), o));
    return this;
  }

  /** gebrochene Akkorde: pat = Stufen (0 Bass, 1… Akkordtöne aufwärts, "." Pause), step in Schlägen */
  arp(i, P, near, pat, step, v, o = {}) {
    const last = P.at(-1).b + P.at(-1).len,
      first = P[0].b;
    for (const { b, len, c } of P) {
      const root = close(c.bass, near);
      const N = [root];
      for (let n = root + 5; N.length < 9; n++) if (c.pcs.includes(((n % 12) + 12) % 12)) N.push(n);
      for (let k = 0; k * step < len - 0.01; k++) {
        const x = pat[k % pat.length];
        if (x === '.') continue;
        const p = (b + k * step - first) / (last - first);
        const accent = k === 0 ? 1 : k % 2 ? 0.8 : 0.88;
        this.add(i, b + k * step, N[+x], o.ring ?? Math.min(len - k * step, 2.5), (v[0] + (v[1] - v[0]) * p) * accent, { ...o, ring: undefined });
      }
    }
    return this;
  }

  /** Schlagfolge: 16tel-Raster je Takt, Zeichen 1…9 = Stärke; name(k) wählt die Aufnahme */
  hits(i, b, bars, pat, names, v, o = {}) {
    const G = pat.replace(/[\s|]/g, ''),
      S = this.m * 4;
    for (let k = 0; k < bars * S; k++) {
      const x = +G[k % G.length] || 0;
      if (x) this.add(i, b + k / 4, names[k % names.length], 1, (v[0] + ((v[1] - v[0]) * k) / (bars * S)) * (x / 9), { tight: true, ...o });
    }
    return this;
  }

  done() {
    this.ev.sort((a, b) => a.t - b.t);
    return { events: this.ev, channels: new Set(this.ev.map((e) => e.ch)), seconds: this.beats.at(-1), marks: this.marks };
  }
}
