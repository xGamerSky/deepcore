/**
 * Komposition der Spielmusik – reine Rechnung ohne Tonausgabe (dadurch testbar).
 *
 * Jede Melodie wächst aus einem kurzen Motiv (zwei Takte: Rhythmus + Linie). Eine Phrase dauert acht Takte:
 * Motiv, Wiederaufnahme, Steigerung, Schluss. Die erste Phrase endet offen, die zweite auf dem Grundton.
 * Aus vielen Entwürfen je Abschnitt gewinnt der musikalisch beste (score). Innerhalb einer EP bekommt
 * jedes Stück einen eigenen Rhythmus, eine eigene Linie und einen eigenen Aufbau.
 * Der Zufall hängt nur am Titel: dasselbe Stück klingt immer gleich.
 */
import { SCALES, TRACKS, parseForm } from './Tracks.js';

export const mod = (a, n) => ((a % n) + n) % n;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const GENRE = ['ambient', 'industrial', 'orchestral', 'folk', 'synthwave', 'elegy', 'folk'];
/** Länge einer Phrase in Takten */
export const CYC = 8;

/** Tonumfang der Instrumente (MIDI) */
export const RANGE = {
  choir: [57, 76],
  piano: [60, 84],
  epiano: [57, 81],
  glass: [69, 91],
  celesta: [69, 91],
  marimba: [57, 81],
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
  shaku: [62, 84],
  erhu: [62, 84],
  koto: [57, 81],
  shamisen: [55, 76],
};

/** Motiv-Rhythmen: zwei Takte in Sechzehnteln, "r" = Pause */
const CELLS = {
  4: {
    slow: ['8 8|16', '12 4|12 r4', '6 2 8|12 r4', 'r4 4 8|12 4', '4 4 8|8 8', '8 4 4|16'],
    mid: ['4 4 6 2|8 8', '6 2 4 4|12 r4', '3 3 2 8|4 4 8', 'r4 4 4 4|6 2 8', '8 4 4|6 2 4 4', '2 2 4 8|2 2 4 8'],
    fast: ['2 2 2 2 4 4|2 2 4 8', '3 3 2 4 4|3 3 2 8', '4 2 2 4 2 2|4 4 8', 'r2 2 2 2 4 4|r2 2 2 2 8', '2 2 4 2 2 4|2 2 2 2 8', '6 2 2 2 4|4 4 8'],
    end: ['16', '12 r4', '4 12'],
  },
  6: {
    slow: ['6 6|12', '4 2 6|12', '6 4 2|6 6', '10 2|12', 'r2 4 6|10 2', '6 2 2 2|12'],
    mid: ['4 2 4 2|6 6', '2 2 2 6|4 2 6', '6 2 2 2|4 2 6', '4 2 6|2 4 6', '6 4 2|2 2 2 6', '4 2 2 2 2|12'],
    fast: ['2 2 2 2 2 2|4 2 6', '4 2 2 2 2|4 2 4 2', '2 2 2 4 2|2 2 2 6', '4 2 4 2|2 2 2 4 2', '4 2 2 2 2|2 2 2 6', '2 2 2 2 2 2|2 2 2 6'],
    end: ['12', '10 r2', '6 r6'],
  },
};

/** Linien des Motivs über seine Länge (x = 0…1), in Tonleiterschritten */
const SHAPES = [
  (x) => 4 * Math.sin(Math.PI * x), // Bogen
  (x) => 4.5 * x, // Anstieg
  (x) => (x === 0 ? 0 : 5 - 4.5 * x), // Sprung nach oben, dann zurück
  (x) => 2.4 * Math.sin(2 * Math.PI * x), // Welle
  (x) => -4 * x, // Abstieg
  (x) => -3 * Math.sin(Math.PI * x), // Senke
];

/** Aufbau der ersten sechs Takte: [Motiv a/b/f(ragment), Lage in Schritten, gespiegelt] */
const PLANS = [
  [['a', 0], ['a', 1], ['f', 3]],
  [['a', 0], ['b', 2], ['a', 3]],
  [['a', -1], ['a', 1], ['a', 3]],
  [['a', 1], ['a', 0, 1], ['f', 3]],
  [['a', 0], ['b', 3], ['f', 2]],
  [['a', 1], ['a', -1], ['b', 4]],
];

export function seedOf(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parseCell(txt) {
  return txt.split('|').map((bar) => {
    let st = 0;
    const out = [];
    for (const tok of bar.trim().split(/\s+/)) {
      const rest = tok[0] === 'r';
      const len = +(rest ? tok.slice(1) : tok);
      if (!rest) out.push({ st, len });
      st += len;
    }
    return out;
  });
}

/**
 * Bewertet eine Phrase (Liste {i, len, strong, ct}) nach Regeln, die man singen kann: vor allem Schritte,
 * Sprünge werden aufgefangen, ein klarer Höhepunkt, keine Tonwiederholungs-Ketten, Umfang um eine Oktave.
 */
export function score(notes, mode, near = null) {
  let sc = 0,
    steps = 0,
    reps = 0;
  for (let k = 1; k < notes.length; k++) {
    const d = notes[k].i - notes[k - 1].i;
    const a = Math.abs(d);
    if (near ? near(notes[k - 1].i, notes[k].i) : a === 1) steps++;
    if (a === 0) {
      reps++;
      if (k > 1 && notes[k - 2].i === notes[k].i) sc -= 3;
    }
    if (a > 4) sc -= (a - 4) * 2.5;
    if (a >= 3 && k + 1 < notes.length) {
      const n = notes[k + 1].i - notes[k].i;
      if (Math.sign(n) === Math.sign(d) && Math.abs(n) > 1) sc -= 2;
    }
    // übermäßige Sekunde in harmonisch Moll meiden
    if (mode === 'harm' && a === 1 && mod(Math.min(notes[k].i, notes[k - 1].i), 7) === 5) sc -= 3;
  }
  // Töne außerhalb des Akkords: nur als Durchgang, nicht lang
  notes.forEach((n, k) => {
    if (n.ct) return;
    const p = notes[k - 1],
      q = notes[k + 1];
    if ((p && Math.abs(p.i - n.i) > 1) || (q && Math.abs(q.i - n.i) > 1)) sc -= 1.5;
    if (n.len >= 6) sc -= 3;
  });
  const share = steps / (notes.length - 1);
  sc -= Math.abs(share - 0.58) * 14;
  sc -= Math.max(0, reps / (notes.length - 1) - 0.14) * 20;
  const max = Math.max(...notes.map((n) => n.i)),
    min = Math.min(...notes.map((n) => n.i));
  const tops = notes.filter((n) => n.i === max).length;
  sc -= (tops - 1) * 1.6;
  const at = notes.findIndex((n) => n.i === max) / notes.length;
  if (at < 0.4 || at > 0.85) sc -= 3;
  const span = max - min;
  sc -= Math.max(0, 5 - span) * 2 + Math.max(0, span - 9) * 2;
  return sc;
}

/** Baut aus den Stückdaten den kompletten Ablauf: Akkorde je Takt, Melodien, Gegenstimme, Begleitmuster */
export function compose(tr) {
  const R = makeRng(seedOf(tr.t));
  const idx = TRACKS.filter((x) => x.ep === tr.ep).findIndex((x) => x.t === tr.t);
  const g = GENRE[tr.ep];
  const sc = SCALES[tr.mode];
  const semis = (i) => 12 * Math.floor(i / 7) + sc[mod(i, 7)];
  const spb = tr.m === 6 ? 12 : 16;
  const beat = tr.m === 6 ? 6 : 4;
  const half = spb / 2;
  const sd = 60 / tr.bpm / (tr.m === 6 ? 6 : 4);
  const feat = new Set(tr.feat || []);

  // ---- Akkorde: Stufe → Töne; shift = Tonleiterstufen, die über diesem Akkord verändert klingen
  const rawChord = (tok) => {
    const [, dg, q, sev] = tok.match(/^(\d)([Mm]?)(\^?)$/);
    const d = +dg - 1;
    const ids = [d, d + 2, d + 4];
    if (sev) ids.push(d + 6);
    const pcs = ids.map((i) => semis(i));
    const was = [...pcs];
    if (q) {
      pcs[1] = pcs[0] + (q === 'M' ? 4 : 3);
      pcs[2] = pcs[0] + 7;
    } else if (pcs[1] - pcs[0] === 3 && pcs[2] - pcs[0] === 6) pcs[0] -= 1; // verminderter Dreiklang → geliehener Dur-Akkord
    const shift = {};
    ids.forEach((i, k) => {
      if (pcs[k] !== was[k]) shift[mod(i, 7)] = pcs[k] - was[k];
    });
    let root = tr.key + pcs[0];
    while (root > 47) root -= 12;
    while (root < 36) root += 12;
    return { tok, deg: d, idx: ids.map((i) => mod(i, 7)), pcs: pcs.map((p) => mod(tr.key + p, 12)), root, shift };
  };
  /** Lage mit den kürzesten Wegen vom vorigen Akkord (Stimmführung) */
  const voice = (ch, prev) => {
    const opts = ch.pcs.map((pc) => {
      const o = [];
      for (let n = 53; n <= 70; n++) if (n % 12 === pc) o.push(n);
      return o;
    });
    let best = null,
      bs = Infinity;
    const walk = (k, acc) => {
      if (k < opts.length) return opts[k].forEach((n) => walk(k + 1, [...acc, n]));
      const v = [...acc].sort((a, b) => a - b);
      let c = Math.abs(v.reduce((a, b) => a + b, 0) / v.length - 61) * 0.5;
      for (let j = 1; j < v.length; j++) if (v[j] - v[j - 1] < 3) c += 2;
      if (prev) v.forEach((n) => (c += Math.min(...prev.map((m) => Math.abs(m - n)))));
      if (c < bs) {
        bs = c;
        best = v;
      }
    };
    walk(0, []);
    return { ...ch, notes: best };
  };
  const voiced = (toks) => {
    let prev = null;
    const out = toks.map((t) => {
      const c = voice(rawChord(t), prev);
      prev = c.notes;
      return c;
    });
    out[0] = voice(rawChord(toks[0]), prev); // Übergang zurück an den Anfang
    return out;
  };
  const tonic = voice(rawChord('1'), null);
  const resolves = g === 'ambient' || g === 'orchestral' || g === 'folk' || g === 'elegy';
  // Fünftonleiter: Nachbartöne liegen teils zwei Stufen auseinander und gelten trotzdem als Schritt
  const inScale = tr.penta ? (i) => tr.penta.includes(mod(i, 7)) : null;
  const near5 = tr.penta && ((a, b) => Math.abs(a - b) === 1 || (Math.abs(a - b) === 2 && !inScale((a + b) / 2)));
  const progs = {};
  for (const s of ['A', 'B', 'C']) if (tr.prog[s]) progs[s] = voiced(tr.prog[s].split(' '));

  const cycleChords = (s, second) => {
    const p = progs[s];
    const out = [];
    for (let b = 0; b < CYC; b++) out.push(p[Math.floor(b / tr.harm) % p.length]);
    if (second && resolves && !out[CYC - 1].idx.includes(0)) out[CYC - 1] = voice(rawChord('1'), out[CYC - 1].notes);
    return out;
  };

  // ---- Melodie
  const [lo, hi] = RANGE[tr.lead] || [60, 84];
  let base = tr.key;
  while (base < lo) base += 12;
  while (base >= lo + 12) base -= 12;
  let imin = -7;
  while (base + semis(imin) < lo) imin++;
  let imax = 14;
  while (base + semis(imax) > hi) imax--;
  const center = (imin + imax) / 2;
  const pitch = (i, ch) => base + semis(i) + (ch.shift[mod(i, 7)] || 0);
  const near = (x, ok) => {
    let best = null,
      bd = 99;
    for (let j = imin; j <= imax; j++) {
      const d = Math.abs(j - x);
      if (ok(mod(j, 7)) && d < bd) {
        bd = d;
        best = j;
      }
    }
    return best;
  };
  const nearCT = (x, ch) => near(x, (k) => ch.idx.includes(k));

  const speeds = ['slow', 'mid', 'fast'];
  const baseSpeed = {
    ambient: 0,
    industrial: 1,
    orchestral: tr.bpm < 80 ? 0 : 1,
    folk: feat.has('jig') || tr.bpm >= 100 ? 2 : feat.has('calm') ? 0 : 1,
    synthwave: tr.bpm < 90 ? 0 : 1,
    elegy: tr.bpm < 80 ? 0 : 1,
  }[g];
  const cellAt = (dv, k) => {
    const v = clamp(baseSpeed + dv, 0, g === 'ambient' ? 1 : 2);
    return parseCell(CELLS[tr.m][speeds[v]][mod(k + tr.ep, 6)]);
  };

  /** Motiv: Rhythmuszelle + Linie + kleine, feste Abweichungen */
  const newMotif = (cell, shape) => ({ cell, shape: SHAPES[mod(shape, 6)], amp: 0.7 + R() * 0.7, jit: cell.flat().map(() => (R() - 0.5) * 1.6) });

  const placeUnit = (kind, m, start, inv, out) => {
    let k = 0;
    for (let h = 0; h < 2; h++) {
      const bar = kind === 'f' ? m.cell[0] : m.cell[h];
      const notes = [];
      if (kind === 'f') k = 0;
      for (const { st, len } of bar) {
        const x = (kind === 'f' ? st : h * spb + st) / (kind === 'f' ? spb : 2 * spb);
        const raw = start + (kind === 'f' ? h : 0) + (inv ? -1 : 1) * (m.shape(x) * m.amp * (kind === 'f' ? 0.7 : 1) + (k ? m.jit[k] : 0));
        notes.push({ st, len, raw });
        k++;
      }
      out.push(notes);
    }
  };

  /**
   * Legt die Töne einer Phrase fest: der Weg mit den geringsten Kosten durch alle Noten. Nah an der
   * gewünschten Linie, Akkordtöne auf den schweren Zeiten, Schritte vor Sprüngen, Durchgänge aufgelöst.
   */
  const settle = (bars, chords, goal) => {
    const seq = bars.flatMap((bar, b) => bar.map((n) => ({ n, ch: chords[b], heavy: n.st % half === 0 || n.len >= 6, beat: n.st % beat === 0 })));
    const N = imax - imin + 1;
    const leap = [1.9, 0, 0.7, 1.3, 2.2, 4.5, 6.5, 6];
    let cost = null;
    const back = [];
    seq.forEach(({ n, ch, heavy, beat: onBeat }, k) => {
      const c = new Array(N),
        from = new Array(N).fill(0);
      for (let x = 0; x < N; x++) {
        const i = x + imin;
        const ct = ch.idx.includes(mod(i, 7));
        let e = 0.75 * Math.abs(i - n.raw) + (ct ? 0 : heavy ? 7 : onBeat ? 0.9 : 0.1);
        if (inScale && !inScale(i)) e += ct && heavy ? 2.4 : 5;
        if (k === seq.length - 1 && !goal(mod(i, 7))) e += 60;
        if (cost) {
          let bs = Infinity;
          for (let y = 0; y < N; y++) {
            const d = Math.abs(x - y);
            let t = cost[y] + (leap[d] ?? 14);
            if (d > 1) t += (ct ? 0 : 1.6) + (seq[k - 1].ch.idx.includes(mod(y + imin, 7)) ? 0 : 3);
            if (tr.mode === 'harm' && d === 1 && mod(Math.min(x, y) + imin, 7) === 5) t += 5;
            if (t < bs) {
              bs = t;
              from[x] = y;
            }
          }
          e += bs;
        }
        c[x] = e;
      }
      cost = c;
      back.push(from);
    });
    let x = cost.indexOf(Math.min(...cost));
    for (let k = seq.length - 1; k >= 0; k--) {
      seq[k].n.i = x + imin;
      delete seq[k].n.raw;
      x = back[k][x];
    }
    return bars;
  };

  const draft = (motifs, plan, lift, c1, c2) => {
    const line = [];
    plan.forEach(([kind, sh, inv], u) => placeUnit(kind, kind === 'b' ? motifs.b : motifs.a, center + lift + sh - 1.5, inv, line));
    // Schluss: Motivrhythmus läuft abwärts auf den Zielton zu
    const phrase = (chords, goal) => {
      const from = line[5].at(-1).raw;
      const to = near(from - 3, goal);
      const run = motifs.a.cell[0];
      const b6 = run.map(({ st, len }, k) => ({ st, len, raw: from + ((to - from) * k) / run.length + (k % 2 ? 0 : 0.7) }));
      const b7 = motifs.end.map(({ st, len }, k) => ({ st, len, raw: k === motifs.end.length - 1 ? to : to + 1 }));
      return settle([...line.map((b) => b.map((n) => ({ ...n }))), b6, b7], chords, goal);
    };
    const open = c1[7].idx.filter((k) => k !== 0);
    return { p1: phrase(c1, (k) => open.includes(k)), p2: phrase(c2, c2[7].idx.includes(0) ? (k) => k === 0 : (k) => c2[7].idx.includes(k)) };
  };

  const flat = (p, chords) => p.flatMap((bar, b) => bar.map((n) => ({ ...n, strong: n.st % beat === 0, ct: chords[b].idx.includes(mod(n.i, 7)) })));

  const best = (s, make) => {
    const c1 = cycleChords(s, false),
      c2 = cycleChords(s, true);
    let win = null,
      ws = -Infinity;
    for (let k = 0; k < 40; k++) {
      const m = make();
      const d = draft(m.motifs, m.plan, m.lift, c1, c2);
      const v = score(flat(d.p1, c1), tr.mode, near5) + score(flat(d.p2, c2), tr.mode, near5);
      if (v > ws) {
        ws = v;
        win = { ...d, motifs: m.motifs };
      }
    }
    for (const [p, c] of [[win.p1, c1], [win.p2, c2]]) p.forEach((bar, b) => bar.forEach((n) => (n.n = pitch(n.i, c[b]))));
    return { cyc: CYC, p1: win.p1, p2: win.p2, c1, c2, motifs: win.motifs, score: ws };
  };

  const endCell = parseCell(CELLS[tr.m].end[feat.has('jig') ? 2 : idx % 2])[0];
  const mel = {};
  mel.A = best('A', () => ({ motifs: { a: newMotif(cellAt(0, idx), idx + tr.ep * 2), b: newMotif(cellAt(0, idx + 2), idx + 3), end: endCell }, plan: PLANS[(idx * 5 + tr.ep) % 6], lift: -0.5 }));
  // Gegenthema: ruhiger, andere Linie, etwas höher
  if (progs.B) mel.B = best('B', () => ({ motifs: { a: newMotif(cellAt(-1, idx + 3), idx + tr.ep * 2 + 4), b: newMotif(cellAt(0, idx + 1), idx), end: endCell }, plan: PLANS[(idx * 5 + tr.ep + 2) % 6], lift: 1 }));
  // Höhepunkt: das Motiv aus A kehrt höher und dichter wieder
  if (progs.C) mel.C = best('C', () => ({ motifs: { a: { ...mel.A.motifs.a, amp: mel.A.motifs.a.amp * (0.9 + R() * 0.5), jit: mel.A.motifs.a.jit.map((j) => j + (R() - 0.5) * 1.8) }, b: newMotif(cellAt(1, idx), idx + tr.ep * 2), end: endCell }, plan: PLANS[(idx * 5 + tr.ep + (idx % 2 ? 1 : 4)) % 6], lift: 2 }));

  // ---- Gegenstimme: Akkordtöne in Tenorlage auf kürzestem Weg, meidet den Ton der Melodie
  const counter = (phrase, chords) => {
    let prev = 60;
    return phrase.map((bar, b) => {
      const ch = chords[b];
      const at = (st) => bar.filter((n) => n.st <= st).at(-1)?.n;
      const busy = bar.length > 3;
      return (busy || g === 'ambient' ? [[0, spb]] : [[0, half], [half, half]]).map(([st, len]) => {
        let bn = prev,
          bc = 99;
        for (let n = 53; n <= 71; n++) {
          if (!ch.pcs.includes(n % 12)) continue;
          const c = Math.abs(n - prev) + (n === prev ? 1.5 : 0) + (at(st) != null && at(st) % 12 === n % 12 ? 4 : 0) + (n % 12 === ch.pcs[1] ? -1 : 0) + Math.abs(n - 61) * 0.15;
          if (c < bc) {
            bc = c;
            bn = n;
          }
        }
        prev = bn;
        return { st, len, n: bn };
      });
    });
  };
  for (const m of Object.values(mel)) {
    m.k1 = counter(m.p1, m.c1);
    m.k2 = counter(m.p2, m.c2);
  }

  // ---- Ablauf: Akkord und Phrase für jeden Takt jedes Abschnitts
  const secs = parseForm(tr.form).map((x) => ({ ...x, chords: [], mel: [], cnt: [] }));
  let nBars = 0;
  for (const x of secs) {
    x.start = nBars;
    nBars += x.bars;
    const m = mel[x.s];
    for (let b = 0; b < x.bars; b++) {
      if (m) {
        const cyc = Math.floor(b / CYC);
        const second = cyc % 2 === 1 || cyc === Math.floor((x.bars - 1) / CYC);
        x.chords.push((second ? m.c2 : m.c1)[b % CYC]);
        x.mel.push((second ? m.p2 : m.p1)[b % CYC]);
        x.cnt.push((second ? m.k2 : m.k1)[b % CYC]);
      } else {
        x.chords.push(x.s === 'O' ? (b < x.bars / 2 ? voice(rawChord('4'), tonic.notes) : tonic) : x.bars >= 8 ? mel.A.c1[b % CYC] : mel.A.c1[0]);
        x.mel.push([]);
        x.cnt.push([]);
      }
    }
    // Vorspiel deutet das Motiv an, der Ausklang erinnert daran
    if (!m && x.bars >= 4) {
      const at = x.s === 'O' ? 0 : x.bars - 2;
      for (let h = 0; h < 2; h++) {
        const ch = x.chords[at + h];
        x.mel[at + h] = mel.A.p1[h].map((n) => {
          const i = n.st % beat === 0 || n.len >= 6 ? nearCT(n.i, ch) : n.i;
          return { ...n, i, n: pitch(i, ch), hint: true };
        });
      }
    }
    // gehaltene Akkorde: Anfang und Dauer in Takten
    x.hold = x.chords.map((c, b) => {
      if (b % tr.harm && x.chords[b - 1] === c) return 0;
      let n = 1;
      while (b + n < x.bars && (b + n) % tr.harm && x.chords[b + n] === c) n++;
      return n;
    });
  }

  // ---- Begleitmuster (fest pro Stück, B anders als A)
  const arps = [[0, 1, 2, 3, 2, 1, 0, 1], [0, 2, 1, 3, 0, 2, 1, 3], [0, 1, 2, 4, 3, 2, 1, 2], [0, 4, 2, 4, 1, 4, 2, 4], [0, 1, 2, 3, 4, 5, 4, 3], [0, 3, 1, 4, 2, 5, 1, 3]];
  const basses = [[0, 0, 12, 0, 0, 12, 0, 7], [0, -1, 0, 0, 12, -1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0], [0, 12, 0, 12, 0, 12, 0, 12], [0, 0, -1, 0, 7, 0, -1, 12], [0, -1, 0, 12, -1, 0, 7, 0]];
  const pat = {
    arp: arps[mod(idx + tr.ep, 6)],
    arpB: arps[mod(idx + tr.ep + 3, 6)],
    bass8: basses[mod(idx * 5 + tr.ep, 6)],
    kick: [[0, 4, 8, 12], [0, 6, 8, 12], [0, 3, 8, 10], [0, 8, 10], [0, 7, 8, 11], [0, 4, 8, 11, 12]][mod(idx + tr.ep, 6)],
    metal: [[2, 6, 10, 14][idx % 4], [3, 7, 11, 15][(idx * 3) % 4], [5, 13][idx % 2]],
    metalPitch: 0.7 + R() * 0.8,
    lute: tr.m === 6 ? [[0, 2, 3, 1, 2, 3], [0, 1, 2, 3, 2, 1], [0, 3, 2, 0, 3, 2]][idx % 3] : [[0, 1, 2, 3, 0, 2, 3, 1], [0, 2, 1, 3, 0, 3, 2, 1], [0, 1, 2, 1, 0, 3, 2, 3]][idx % 3],
    harp: ['up', 'updown', 'wave'][idx % 3],
    drumFill: R() < 0.6,
  };
  if (feat.has('heartbeat')) pat.kick = [0, 3, 8, 11];
  if (feat.has('halftime') || feat.has('halfdrums')) pat.kick = [0, 10];
  if (feat.has('drive') || feat.has('straight')) pat.kick = [0, 4, 8, 12];

  return { tr, idx, feat, secs, bars: nBars, seconds: nBars * spb * sd, tonic, mel, base, semis, spb, beat, sd, pat, lead: tr.lead, genre: g };
}
