/**
 * Arrangement der Spielmusik: verteilt Akkorde, Melodie, Gegenstimme und Rhythmus auf die Instrumente.
 *
 * tick(m, e) wird für jedes Sechzehntel gerufen. m hat {synth, plan, prev}, e beschreibt den Moment:
 * {t Zeit, st Schritt im Takt, sec Abschnitt, lv Besetzung 0–3, ch Akkord, hold Takte bis zum nächsten
 *  Akkord (0 = kein Wechsel), bar, gbar, rise = letzter Takt vor einem stärkeren Abschnitt, arc Spannungsbogen}
 */
import { RANGE, mod } from './Compose.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const fit = (kind, n) => {
  const [lo, hi] = RANGE[kind] || [48, 90];
  while (n < lo) n += 12;
  while (n > hi) n -= 12;
  return n;
};

/** Mischung je Genre: Kanal → [Pegel, Hall, Echo, Platz im Stereobild] */
const MIX = {
  ambient: { pad: [0.9, 0.7], pad2: [0.7, 0.8], drone: [0.42, 0.3], lead: [1.9, 0.55, 0.25, -0.1], lead2: [0.6, 0.7, 0, 0.35], cnt: [0.8, 0.7, 0, 0.4], comp: [0.9, 0.6, 0.3], bass: [0.75, 0.3], fx: [0.8, 1, 0.3], perc: [0.8, 0.6] },
  industrial: { pad: [1.1, 0.4], drums: [1.35, 0.08], snare: [1.25, 0.25], perc: [1.5, 0.25], comp: [1, 0.25, 0.25], lead: [2.2, 0.3, 0.18], lead2: [1.3, 0.35, 0, 0.35], cnt: [1.1, 0.4, 0, -0.35], bass: [0.9, 0.08], fx: [0.7, 0.4] },
  orchestral: { pad: [0.85, 0.5], pad2: [0.7, 0.6, 0, 0.3], lead: [1.7, 0.45, 0, -0.2], lead2: [1.1, 0.55, 0, 0.3], cnt: [1, 0.5, 0, 0.35], bass: [0.62, 0.35, 0, 0.15], comp: [0.9, 0.45], drums: [0.85, 0.4], perc: [0.8, 0.5, 0, 0.1], choir: [0.75, 0.7], fx: [0.7, 0.7] },
  folk: { pad: [0.55, 0.4], comp: [0.95, 0.4], strum: [0.6, 0.35, 0, 0.6], lead: [1.5, 0.45, 0, -0.2], lead2: [1.05, 0.4, 0, 0.35], cnt: [0.85, 0.4, 0, 0.3], bass: [0.6, 0.2], drums: [0.85, 0.22], perc: [0.7, 0.3], drone: [0.6, 0.4, 0, -0.3] },
  synthwave: { pad: [0.85, 0.5], comp: [0.85, 0.3, 0.32], lead: [1.9, 0.35, 0.32], lead2: [1.1, 0.4, 0.3, 0.3], cnt: [0.9, 0.45, 0.2, -0.35], bass: [0.6, 0.05], drums: [0.8, 0.08], snare: [0.85, 0.5], perc: [0.7, 0.25], fx: [0.6, 0.6, 0.4] },
  elegy: { pad: [0.8, 0.6], pad2: [0.7, 0.65, 0, 0.3], drone: [0.4, 0.3], lead: [1.9, 0.5, 0.12, -0.08], lead2: [1, 0.6, 0, 0.32], cnt: [0.85, 0.55, 0, -0.32], comp: [0.95, 0.45, 0.14], bass: [0.66, 0.3], drums: [0.95, 0.4], perc: [0.8, 0.5], fx: [0.8, 0.8], air: [0.8, 0.12] },
};

export function setupMix(synth, p) {
  const g = p.genre;
  const beat = 60 / p.tr.bpm;
  synth.setDelay(beat * (p.tr.m === 6 ? 0.5 : 0.75), g === 'ambient' ? 0.42 : 0.3);
  for (const [name, [gain, rev, dly, pan]] of Object.entries(MIX[g])) synth.ch(name, { gain: name === 'lead' ? gain * Math.pow(10, (p.tr.leadDb || 0) / 20) : gain, rev, dly: (dly ?? 0) + (name === 'lead' && p.feat.has('echo') ? 0.4 : 0), pan: pan ?? 0 });
  if (g === 'industrial') synth.ch('dbass', { gain: 0.3, rev: 0.06, drive: 3.5, lp: 3200 });
  if (g === 'synthwave' && p.feat.has('dist')) synth.ch('dbass', { gain: 0.45, rev: 0.06, drive: 2.5, lp: 3600 });
}

// ====================================================================== Melodie und Begleitung

function lead(m, kind, t, n, dur, vel, prev, ch) {
  const s = m.synth;
  const slide = prev != null && Math.abs(prev - n) <= 2 && dur > 0.25 && Math.random() < 0.22 ? prev : null;
  switch (kind) {
    case 'choir':
      return s.choir(ch, t, [n], dur + 0.2, 0.07 * vel, 'o', { a: 0.22, r: 0.8 });
    case 'piano':
      return s.piano(ch, t, n, 0.11 * vel, dur);
    case 'epiano':
      return s.epiano(ch, t, n, 0.07 * vel, dur);
    case 'celesta':
      return s.celesta(ch, t, n, 0.05 * vel);
    case 'glass':
      return s.glass(ch, t, n, 0.06 * vel, dur);
    case 'cello':
      return s.strings(ch, t, [n], dur, 0.075 * vel, { a: 0.14, r: 0.5, cut: 2200 });
    case 'strings':
      return s.strings(ch, t, [n], dur, 0.06 * vel, { a: 0.18, r: 0.6 });
    case 'violin':
      return s.fiddle(ch, t, n, dur, 0.045 * vel, { a: 0.1, r: 0.4, vib: 12, from: slide });
    case 'synth':
      return s.lead(ch, t, n, dur * 0.9, 0.045 * vel, { wave: 'square', cut: 2600, from: slide });
    case 'bellsynth':
      s.bell(ch, t, n, 0.05 * vel, 0.6);
      return s.arp(ch, t, n, 0.03 * vel, 2600, { wave: 'triangle', dec: Math.min(0.6, dur) });
    case 'brass':
      return s.horn(ch, t, n, dur * 0.92, 0.055 * vel, { bright: 5 });
    case 'horn':
      return s.horn(ch, t, n, dur, 0.055 * vel, { bright: 3.4, a: 0.11 });
    case 'flute':
      return s.flute(ch, t, n, dur, 0.06 * vel, { from: slide });
    case 'whistle':
      return s.flute(ch, t, n, dur * 0.95, 0.05 * vel, { from: slide, vr: 6, vib: 10, breath: 0.45 });
    case 'fiddle':
      return s.fiddle(ch, t, n, dur * 0.95, 0.045 * vel, { from: slide });
    case 'lute':
      s.pluck(ch, t, n, 0.24 * vel, 0.7);
      if (dur > 0.7) s.pluck(ch, t + dur / 2, n, 0.11 * vel, 0.5);
      return;
    case 'harp':
      return s.pluck(ch, t, n, 0.2 * vel, 0.4);
    case 'shaku':
      return s.shaku(ch, t, n, dur * 0.95, 0.06 * vel, { from: slide });
    case 'erhu':
      // singt gebunden: gleitet in jeden nahen Ton
      return s.erhu(ch, t, n, dur, 0.05 * vel, { from: prev != null && prev !== n && Math.abs(prev - n) <= 5 ? prev : null });
    case 'koto':
      s.koto(ch, t, n, 0.24 * vel, 0, dur > 1);
      if (dur > 1.6) s.koto(ch, t + dur / 2, n - 12, 0.08 * vel);
      return;
    case 'shamisen':
      return s.shamisen(ch, t, n, 0.22 * vel);
    default:
      return s.lead(ch, t, n, dur * 0.92, 0.045 * vel, { from: slide, cut: m.plan.feat.has('dreamy') ? 2400 : 3600 });
  }
}

/** Vorschlagsnote kurz vor langen Tönen (Volksmusik, Flöte, Geige) */
const GRACE = new Set(['fiddle', 'whistle', 'flute', 'violin', 'shaku', 'erhu']);

function melody(m, e) {
  const p = m.plan;
  const notes = e.sec.mel[e.bar];
  const second = { ambient: 'strings', industrial: p.lead === 'brass' ? 'synth' : 'brass', synthwave: 'lead' }[p.genre];
  for (const n of notes) {
    if (n.st !== e.st) continue;
    const dur = n.len * p.sd;
    const level = n.hint ? 0.5 : [0.6, 0.78, 0.9, 1][e.lv];
    // hohe Töne und schwere Zeiten bekommen mehr Nachdruck
    const vel = level * e.arc * (n.st % p.beat === 0 ? 1 : 0.86) * (1 + (n.i - 3) * 0.012) * rnd(0.94, 1.04);
    const t = e.t + rnd(0, 0.008);
    if (!n.hint && GRACE.has(p.lead) && n.len >= 6 && e.lv >= 2 && Math.random() < 0.4) {
      lead(m, p.lead, t, p.base + p.semis(n.i + 1), 0.05, vel * 0.6, null, 'lead');
      lead(m, p.lead, t + 0.06, n.n, dur - 0.06, vel, null, 'lead');
    } else lead(m, p.lead, t, n.n, dur, vel, m.prev, 'lead');
    if (e.lv >= 3 && !n.hint) {
      const l2 = p.tr.lead2 || second;
      const m2 = p.genre === 'synthwave' ? n.n + 12 : p.genre === 'folk' ? thirdBelow(p, n, e.ch) : n.n - 12;
      lead(m, l2, e.t + 0.012, fit(l2, m2), dur, vel * 0.65, null, 'lead2');
    }
    m.prev = n.n;
  }
  // Gegenstimme trägt ab voller Besetzung
  if (e.lv >= 2 && p.tr.cnt) for (const n of e.sec.cnt[e.bar]) if (n.st === e.st) lead(m, p.tr.cnt, e.t + 0.01, fit(p.tr.cnt, n.n), n.len * p.sd, 0.42 + e.lv * 0.05, null, 'cnt');
}

/** zweite Stimme: Akkordton eine Terz bis Quinte unter der Melodie */
function thirdBelow(p, n, ch) {
  for (let d = 3; d <= 8; d++) if (ch.pcs.includes(mod(n.n - d, 12))) return n.n - d;
  return n.n - 12;
}

function pad(m, e, vel, o = {}) {
  const s = m.synth;
  const p = m.plan;
  if (!e.hold) return;
  const dur = e.hold * p.spb * p.sd;
  const N = e.ch.notes;
  switch (p.tr.pad) {
    case 'none':
      return;
    case 'strings':
      return s.strings('pad', e.t, N, dur, vel * 0.85, { a: o.a ?? 0.5, r: o.r ?? 0.9, cut: o.cut ?? 2600 });
    case 'choir':
      return s.choir('pad', e.t, N, dur, vel, e.lv >= 2 ? 'o' : 'u', { a: o.a ?? 0.7, r: o.r ?? 1.2 });
    case 'organ':
      return s.organ('pad', e.t, N, dur, vel * 0.8, { a: o.a ?? 0.2, r: o.r ?? 0.5 });
    case 'warm':
      return s.pad('pad', e.t, N, dur, { wave: 'triangle', voices: 3, det: 9, cut: 2600, a: o.a ?? 0.6, r: o.r ?? 1.2, vel: vel * 1.5, wide: 0.9 });
    case 'shimmer':
      s.pad('pad', e.t, N, dur, { wave: 'triangle', voices: 2, det: 6, cut: 1600, a: 1, r: 2, vel });
      return s.pad('pad', e.t, N.map((n) => n + 12), dur, { wave: 'sine', voices: 2, det: 5, cut: 5000, a: 1.2, r: 2.2, vel: vel * 1.2, wide: 1 });
    default:
      return s.pad('pad', e.t, N, dur, { wave: 'sawtooth', voices: 3, det: 13, cut: o.cut ?? 2400, q: o.q ?? 0.7, a: o.a ?? 0.35, r: o.r ?? 1, vel, sweep: o.sweep, wide: 0.9 });
  }
}

/** Ton der Begleitung; wandert im Stereobild mit der Tonhöhe des Musters */
function comp(m, e, n, vel, o = {}) {
  const s = m.synth;
  const pan = o.pan ?? ((n % 5) - 2) * 0.3;
  const t = e.t + rnd(0, 0.006);
  switch (m.plan.tr.comp) {
    case 'piano':
      return s.piano('comp', t, n, vel * 2.2, o.len ?? 0.8);
    case 'epiano':
      return s.epiano('comp', t, n, vel * 1.7, o.len ?? 0.8);
    case 'marimba':
      return s.marimba('comp', t, n, vel * 2.6, pan);
    case 'celesta':
      return s.celesta('comp', t, n + 12, vel * 1.1, pan);
    case 'glass':
      return s.glass('comp', t, n + 12, vel * 0.9, 0.6, pan);
    case 'bell':
      return s.bell('comp', t, n + 12, vel * 0.7, 0.5, pan);
    case 'harp':
      return s.pluck('comp', t, n, vel * 5, 0.42, 2.2, pan);
    case 'lute':
      return s.pluck('comp', t, n, vel * 4.6, 0.65, 2.2, pan);
    case 'dulcimer':
      return s.dulcimer('comp', t, n, vel * 4, pan);
    case 'koto':
      return s.koto('comp', t, n, vel * 4.6, pan, o.bend);
    case 'shamisen':
      return s.shamisen('comp', t, n, vel * 4.4, pan);
    case 'pizz':
      return s.pizz('comp', t, n, vel * 4.5, pan);
    case 'square':
      return s.arp('comp', t, n, vel, o.cut ?? 1800, { dec: o.dec ?? 0.16, wave: 'square', q: 4, pan });
    case 'pulse':
      return s.arp('comp', t, n, vel * 1.4, o.cut ?? 1800, { dec: o.dec ?? 0.14, wave: s._pulseWave(0.22), q: 4, pan });
    default:
      return s.arp('comp', t, n, vel, o.cut ?? 1800, { dec: o.dec ?? 0.16, wave: 'sawtooth', q: 5, pan });
  }
}

const tones = (ch) => [...ch.notes, ...ch.notes.map((n) => n + 12)];
const arpOf = (p, e) => (e.sec.s === 'B' ? p.pat.arpB : p.pat.arp);
const low = (n) => (n < 41 ? n : n - 12);

// ====================================================================== Genres

/** EP 01 – Dark Ambient: Bordun, Chor/Streicher, einzelne Klänge im Raum */
function ambient(m, e) {
  const s = m.synth;
  const { t, st, lv, ch } = e;
  const p = m.plan;
  const f = p.feat;
  const dur = e.hold * p.spb * p.sd;
  if (e.hold) {
    s.drone('drone', t, Math.max(26, ch.root - 12), dur + 0.5, 0.05 + lv * 0.008, 260 + lv * 80);
    pad(m, e, 0.042 + lv * 0.008, { a: 1.5, r: 2.2, cut: 1700 + lv * 300 });
    if (lv >= 2) s.strings('pad2', t, [ch.notes.at(-1) + 12], dur, 0.018 + lv * 0.004, { a: 2, r: 2, cut: 3000 });
    if (lv >= 3 && p.lead !== 'cello') s.bass('bass', t, ch.root, dur, 0.06, 'bowed');
    if (f.has('rumble') && Math.random() < 0.6) s.rumble('fx', t + rnd(0, 2), rnd(4, 7), 0.07);
    if (Math.random() < 0.14) s.anvil('fx', t + rnd(0.5, 3), 0.01, 0.25 + Math.random() * 0.2);
  }
  // gebrochene Akkorde: erst einzelne Töne, später fließend
  const every = [0, p.spb / 2, p.spb / 4, f.has('shimmer') ? 2 : p.spb / 4][lv];
  if (every && st % every === 0 && !(lv === 1 && e.bar % 2)) {
    const T = tones(ch);
    comp(m, e, T[arpOf(p, e)[((e.bar * p.spb + st) / every) % 8] % T.length], (0.02 + lv * 0.003) * (st ? 0.8 : 1), { len: 1.6 });
  }
  if (f.has('whisper') && st === 0 && Math.random() < 0.35) s.whisper('fx', t + rnd(0, 1), rnd(2.5, 4), 0.035, rnd(400, 900));
  if (f.has('drip') && Math.random() < 0.03) s.celesta('fx', t, p.base + 24 + p.semis(Math.floor(rnd(0, 7))), 0.022, rnd(-0.9, 0.9));
  if (f.has('heartbeat') && lv >= 1 && (st === 0 || st === 8)) {
    s.kick('perc', t, 0.18 + lv * 0.04, { tone: 40, from: 80, dec: 0.5, click: false });
    s.kick('perc', t + p.sd * 2.5, 0.11 + lv * 0.03, { tone: 38, from: 70, dec: 0.45, click: false });
  }
  if (lv >= 3 && st === 0 && e.bar % 2 === 0 && !f.has('heartbeat')) s.timpani('perc', t, low(ch.root), 0.08, 2.5);
  if (e.rise && st === p.spb / 2) s.swell('fx', t, p.sd * p.spb * 0.5, 0.035);
}

/** EP 02 – Industrial: Maschinenrhythmen, Metall, verzerrter Bass, Sequenzen */
function industrial(m, e) {
  const s = m.synth;
  const { t, st, lv, ch } = e;
  const p = m.plan;
  const f = p.feat;
  const P = p.pat;
  pad(m, e, 0.036 + lv * 0.003, { cut: 900 + lv * 420, q: 1.6, a: 0.4, r: 0.8 });
  // Werkhalle: Ticken und Klopfen schon im Vorspiel
  if (st % 4 === 2 && Math.random() < 0.4) s.metal('perc', t, 0.014, P.metalPitch * rnd(0.7, 1.3), 0.06, rnd(-0.9, 0.9));
  if (lv === 0 && e.bar >= e.sec.bars / 2 && st % 8 === 0 && e.sec.s === 'I') s.kick('drums', t, 0.28, { tone: 44, dec: 0.3 });
  const break_ = e.sec.s === 'B' && e.bar < 2; // Atempause zu Beginn des Gegenthemas
  const seq16 = f.has('seq16');
  if (lv >= 1) {
    if (!break_ && P.kick.includes(st) && !(e.lastBar && P.drumFill && st >= 12)) s.kick('drums', t, st === 0 ? 0.47 : 0.4, { tone: 44, dec: 0.32 });
    if (seq16 || st % 2 === 0) {
      const off = P.bass8[(seq16 ? st >> 1 : (st >> 1) + (e.bar % 2 && P.drumFill ? 1 : 0)) % 8];
      if (off >= 0) s.bass('dbass', t, ch.root + off, p.sd * (seq16 ? 0.9 : 1.6), st % 4 ? 0.07 : 0.085, 'dist', { cut: 480 + lv * 200 });
    }
    if (f.has('taiko') && (st === 0 || st === 8 || (lv >= 3 && (st === 6 || st === 14)))) s.taiko('drums', t, st % 8 === 0 ? 0.38 : 0.2, st % 8 ? 0.4 : -0.2);
  }
  // Sequenz: ab dem ersten Thema leise, dann offener
  if (lv >= 1 || (e.sec.s === 'I' && e.bar >= 2)) {
    const every = seq16 || lv >= 3 ? 1 : 2;
    if (st % every === 0) {
      const T = tones(ch);
      const k = (e.bar * p.spb + st) / every;
      comp(m, e, T[arpOf(p, e)[k % 8] % T.length], (0.017 + lv * 0.004) * (k % 4 ? 0.8 : 1.1), { cut: 1100 + 600 * lv + 700 * Math.sin(e.gbar * 0.4), dec: 0.14, len: 0.3, pan: k % 2 ? 0.6 : -0.6 });
    }
  }
  if (lv >= 2 && !break_) {
    if (f.has('halftime') ? st === 8 : st === 4 || st === 12) {
      s.snare('snare', t, 0.26, { tone: 180, dec: 0.2 });
      if (lv >= 3) s.clap('snare', t, 0.12);
    }
    if (st % 4 === 2) s.hat('perc', t, 0.075, lv >= 3 && st === 14);
    else if (st % 2 === 1 && lv >= 3) s.hat('perc', t, 0.03, false, -0.3);
    if (P.metal.includes(st)) s.metal('perc', t, 0.05, P.metalPitch, 0.18, st < 8 ? -0.7 : 0.7);
  }
  if (f.has('anvil') && lv >= 1 && (st === 0 || st === 6 || st === 12) && (lv >= 2 || e.bar % 2 === 0)) s.anvil('perc', t, st === 0 ? 0.045 : 0.03, st === 12 ? 0.92 : 1);
  if (f.has('steam')) {
    if (e.bar === 0 && st === 0) s.steam('fx', t, 1.6, 0.05);
    if (lv >= 1 && e.bar % 2 === 1 && st === 12) s.steam('fx', t, 0.45, 0.04);
  }
  if (e.lastBar && P.drumFill && lv >= 1 && st >= 12) s.snare('snare', t, 0.12 + (st - 12) * 0.05, { tone: 220, dec: 0.1 });
  if (e.rise && st === 0) s.steam('fx', t, p.sd * p.spb, 0.035);
}

/** EP 03 – Epic Orchestral: Streicher, Hörner, Harfe, Pauken, Chor */
function orchestral(m, e) {
  const s = m.synth;
  const { t, st, lv, ch } = e;
  const p = m.plan;
  const f = p.feat;
  const six = p.tr.m === 6;
  const dur = e.hold * p.spb * p.sd;
  if (e.hold) {
    pad(m, e, (0.042 + lv * 0.01) * e.arc, { a: lv ? 0.35 : 0.9, r: 0.8, cut: 2400 + lv * 700 });
    if (lv >= 1 && !f.has('ostinato')) s.bass('bass', t, ch.root, dur, 0.06 + lv * 0.01, 'bowed');
    if ((f.has('choir') && lv >= 2) || lv >= 3) s.choir('choir', t, ch.notes.map((n) => n + 12), dur, 0.03 + (lv - 2) * 0.018, 'a', { a: 0.4, r: 1 });
    if (lv >= 3) for (const n of ch.notes.slice(-2)) s.horn('pad2', t, n - 12, dur * 0.95, 0.024, { bright: 3, a: 0.25 });
    if (lv >= 2) s.timpani('perc', t, low(ch.root), 0.2 + (lv - 2) * 0.08);
  }
  if (lv >= 3 && st === (six ? 6 : 8)) s.timpani('perc', t, low(ch.root), 0.14);
  // treibende Achtel in den tiefen Streichern
  if (f.has('ostinato') && lv >= 1 && st % 2 === 0) {
    const k = (st / 2) % 4;
    s.bass('bass', t, ch.root + (k === 2 ? 12 : 0), p.sd * 1.5, (k === 0 ? 0.09 : 0.06) + lv * 0.008, 'bowed');
  }
  // Harfe, Klavier oder gezupfte Streicher brechen die Akkorde; auf dem Höhepunkt in Vierteln
  const every = lv >= 3 ? (six ? 6 : 4) : 2;
  if (st % every === 0) {
    const T = [ch.root + 12, ...tones(ch)];
    const k = st / 2;
    const o = p.pat.harp === 'up' ? k : p.pat.harp === 'updown' ? [0, 1, 2, 3, 4, 3, 2, 1][k % 8] : [0, 2, 1, 3, 2, 4, 3, 5][k % 8];
    comp(m, e, T[(o + (e.sec.s === 'B' ? 1 : 0)) % T.length], (0.024 + lv * 0.003) * (st % p.beat ? 0.8 : 1), { len: 0.9 });
  }
  if (f.has('taiko') && lv >= 2 && (st === 0 || st === 6 || st === 8 || (lv >= 3 && st === 11))) s.taiko('drums', t, st === 0 ? 0.36 : 0.22, st === 0 ? 0 : st === 8 ? 0.5 : -0.5);
  if (lv >= 3 && !f.has('taiko') && (st === 0 || st === p.spb / 2)) s.taiko('drums', t, st ? 0.16 : 0.26);
  // Beckenschlag auf den Beginn des Höhepunkts
  if (lv >= 3 && st === 0 && e.bar % 8 === 0) s.swell('fx', t - 0.02, 0.03, 0.07);
  if (e.rise && st === p.spb / 2) {
    s.roll('perc', t, low(ch.root), p.sd * p.spb * 0.5, 0.16);
    s.swell('fx', t, p.sd * p.spb * 0.5, 0.055);
  }
}

/** EP 04 – Medieval Folk: Laute, Hackbrett, Fiedel, Flöte, Dudelsack, Rahmentrommel */
function folk(m, e) {
  const s = m.synth;
  const { t, st, lv, ch } = e;
  const p = m.plan;
  const f = p.feat;
  const six = p.tr.m === 6;
  const calm = f.has('calm');
  const dur = e.hold * p.spb * p.sd;
  if (st % 2 === 0) {
    const k = st / 2;
    const L = p.pat.lute;
    const pi = L[(k + (e.sec.s === 'B' ? 2 : 0)) % L.length];
    const up = p.tr.comp === 'harp' ? 12 : 0;
    comp(m, e, (k === 0 ? ch.root + 12 : ch.notes[Math.max(0, pi - 1) % ch.notes.length]) + up, (k === 0 ? 0.04 : 0.028) * (lv ? 1 : 0.85));
  }
  // zweite Laute schlägt auf den Nachschlag Akkorde
  if (lv >= 2 && !calm && !f.has('harp') && (six ? st === 4 || st === 10 : st === 4 || st === 12))
    ch.notes.forEach((n, k) => s.pluck('strum', t + k * 0.012, n + (k ? 0 : 12), 0.12, 0.75, 1.2));
  pad(m, e, 0.04, { a: 0.8, r: 1.2, cut: 1800 });
  if (lv >= 1) {
    if (f.has('cello') || calm) {
      if (e.hold) s.bass('bass', t, ch.root, dur, 0.07, 'bowed');
    } else if (st === 0) s.pluck('bass', t, ch.root, 0.32, 0.45);
    else if (st === (six ? 6 : 8)) s.pluck('bass', t, ch.root + (e.bar % 2 ? 12 : 7) - (ch.root > 42 ? 12 : 0), 0.26, 0.4);
    if (!calm) {
      const hit = (six ? { 0: 0.3, 2: 0.1, 4: 0.12, 6: 0.24, 8: 0.1, 10: 0.12 } : { 0: 0.3, 4: 0.12, 6: 0.1, 8: 0.26, 12: 0.12, 14: 0.1 })[st];
      if (hit) s.bodhran('drums', t, hit * (lv >= 2 ? 1 : 0.65) * rnd(0.9, 1.05), st % (six ? 6 : 8) !== 0);
    }
  }
  if (lv >= 2) {
    if (f.has('tamb') && (six ? st === 6 || (lv >= 3 && st === 0) : st === 4 || st === 12)) s.tambourine('perc', t, 0.06);
    if (!calm && st % 4 === 2) s.shaker('perc', t, 0.028);
    else if (!calm && lv >= 3 && st % 2 === 0) s.shaker('perc', t, 0.016);
    if (f.has('bagpipe') && st === 0) s.bagDrone('drone', t, [p.tr.key - 12, p.tr.key - 5], p.sd * p.spb + 0.05, 0.022);
  }
  if (e.rise && st >= p.spb - (six ? 6 : 4) && !calm) s.bodhran('drums', t, 0.12 + 0.03 * (st % 6), true);
}

/** EP 05 – Synthwave: breite Flächen, Arpeggien, Pump-Effekt, kurze Hallsnare */
function synthwave(m, e) {
  const s = m.synth;
  const { t, st, lv, ch } = e;
  const p = m.plan;
  const f = p.feat;
  const P = p.pat;
  const dreamy = f.has('dreamy');
  pad(m, e, 0.055, { cut: dreamy ? 2000 : 2800, a: dreamy ? 1 : 0.3, r: 1, sweep: lv === 0 && e.bar === 0 ? 0.9 : 0 });
  if (e.hold && f.has('bright') && lv >= 2) s.bell('fx', t, ch.notes.at(-1) + 24, 0.02, 0.8);
  if (e.lv >= 1 || e.bar >= 2) {
    const every = dreamy || f.has('halfdrums') ? 2 : 1;
    if (st % every === 0) {
      const T = tones(ch);
      const k = (e.bar * p.spb + st) / every;
      const open = lv === 0 ? (e.bar / Math.max(1, e.sec.bars)) * 1400 : 0;
      comp(m, e, T[arpOf(p, e)[k % 8] % T.length], (0.018 + lv * 0.002) * (k % 4 ? 0.8 : 1.1), { cut: 900 + lv * 900 + open, dec: every > 1 ? 0.3 : 0.16, len: 0.4, pan: [-0.6, 0.2, 0.6, -0.2][k % 4] });
    }
  }
  const break_ = e.sec.s === 'B' && e.bar < 2;
  const drums = (!dreamy || lv >= 3) && !break_;
  if (lv >= 1) {
    const drive = f.has('drive');
    if (drive || st % 2 === 0) {
      const off = drive ? (st % 4 === 2 ? 12 : 0) : Math.max(0, P.bass8[st >> 1]);
      s.bass(f.has('dist') ? 'dbass' : 'bass', t, ch.root + off, p.sd * (drive ? 0.85 : 1.7), st % 4 ? 0.07 : 0.085, 'synth', { cut: 560 + lv * 180, q: 3 });
    }
    if (drums && P.kick.includes(st)) {
      s.kick('drums', t, 0.42, { tone: 48, dec: 0.3 });
      s.duck(['pad', 'comp', 'bass'], t, lv >= 3 ? 0.6 : 0.45);
    }
  }
  if (lv >= 2 && drums) {
    if (f.has('halfdrums') ? st === 8 : st === 4 || st === 12) s.snare('snare', t, 0.25, { gated: 0.26, tone: 190, hp: 1000 });
    if (st % 4 === 2) s.hat('perc', t, 0.07, lv >= 3 && st === 14);
    else if (st % 2 === 1 && lv >= 3) s.hat('perc', t, 0.026, false, -0.3);
  }
  if (f.has('beep') && (lv === 0 || e.sec.s === 'B') && Math.random() < 0.06) s.arp('fx', t, p.base + 24 + p.semis(Math.floor(rnd(0, 7))), 0.015, 4000, { wave: 'sine', dec: 0.08, pan: rnd(-0.8, 0.8) });
  // Tom-Läufe und Rauschen vor stärkeren Abschnitten
  if (e.rise && drums && st >= 12) s.kick('drums', t, 0.25, { from: 260 - (st - 12) * 30, tone: 120 - (st - 12) * 15, dec: 0.25, click: false });
  if (e.rise && st === 0) s.swell('fx', t, p.sd * p.spb, 0.045);
}

/** EP 06 – Japanese Elegy: viel Stille, wenige Töne; jedes Stück hat eine eigene Art zu trauern (feat) */
function elegy(m, e) {
  const s = m.synth;
  const { t, st, lv, ch } = e;
  const p = m.plan;
  const f = p.feat;
  const bar = p.spb * p.sd;
  const dur = e.hold * bar;
  const battle = f.has('battle');
  const puppet = f.has('puppet');
  if (e.hold) {
    pad(m, e, (0.034 + lv * 0.008) * e.arc, { a: battle ? 0.3 : 1.1, r: battle ? 0.8 : 1.8, cut: 1600 + lv * 500 });
    if (puppet) s.drone('drone', t, Math.max(28, p.tonic.root - 12), dur + 0.5, 0.05 + lv * 0.006, 240 + lv * 60);
    else if (lv >= 1 && !battle) s.bass('bass', t, ch.root, dur, 0.05 + lv * 0.01, 'bowed');
    if (lv >= 3 && !puppet) s.strings('pad2', t, [ch.notes.at(-1) + 12], dur, 0.03, { a: 0.8, r: 1.4, cut: 3200 });
    // Höhepunkt: der Chor öffnet sich
    if (lv >= 3 && f.has('grand')) s.choir('pad2', t, ch.notes.map((n) => n + 12), dur, 0.05, 'a', { a: 0.5, r: 1.4 });
  }

  // Begleitung: einzelne Töne mit Raum dazwischen, nur im Kampf durchgehend
  const T = tones(ch);
  if (battle) {
    if (lv >= 1 || e.bar >= 4) {
      const hit = [1, 0, 0.55, 0.7, 0, 0.55, 0.9, 0, 0.8, 0, 0.55, 0.7, 0.45, 0, 0.8, 0.5][st];
      const calm = e.sec.s === 'B';
      if (hit && (!calm || st % 4 === 0)) comp(m, e, (st % 8 === 0 ? ch.root + 12 : T[arpOf(p, e)[st >> 1] % T.length]), (0.026 + lv * 0.004) * hit, { pan: st % 4 ? 0.35 : -0.35 });
    }
  } else if (puppet) {
    // Spieluhr: läuft stur weiter, stockt aber jeden vierten Takt
    if (st % 2 === 0 && !(e.bar % 4 === 3 && st >= 6) && (lv >= 1 || e.bar >= 2)) comp(m, e, T[[0, 2, 1, 3, 2, 1][st / 2] % T.length], (0.02 + lv * 0.003) * (st ? 0.7 : 1), { pan: 0.4 });
  } else {
    const every = p.beat === 6 ? 2 : lv >= 2 || f.has('tender') ? 2 : 4;
    if (st % every === 0 && !(lv === 0 && st >= p.spb / 2)) {
      const k = st / every;
      const deep = [ch.root + 12, ...T];
      comp(m, e, deep[[0, 2, 3, 4, 5, 4, 3, 2][k % 8] % deep.length], (0.022 + lv * 0.004) * (st ? 0.72 : 1), { len: 1.8, bend: st === 0 && e.bar % 4 === 2 });
    }
  }
  // Koto-Lauf führt in stärkere Abschnitte
  if (e.rise && !battle && st === p.spb - 4 && p.tr.comp === 'koto') s.kotoRun('comp', t, (p.tr.penta || [0, 1, 2, 4, 5]).concat(7, 8, 9).map((i) => p.tonic.root + 12 + p.semis(i)), p.sd * 4, 0.11);

  // Umgebung
  if (f.has('wind') && st === 0 && e.bar % 4 === 0) s.air('air', t, bar * 3.2, 0.05, true);
  if (f.has('rain')) {
    if (st === 0 && e.bar % 2 === 0) s.air('air', t, bar * 2, 0.02 + (e.sec.s === 'C' ? 0.008 : 0));
    if (Math.random() < 0.1) s.marimba('fx', t + rnd(0, p.sd), p.base + 24 + p.semis([0, 2, 4, 7][Math.floor(rnd(0, 4))]), 0.012, rnd(-0.9, 0.9));
  }
  if (f.has('bonsho') && st === 0 && e.bar === 0) s.bonsho('fx', t, p.tonic.root, 0.15);
  if (f.has('furin') && Math.random() < 0.035) s.bell('fx', t + rnd(0, p.sd), p.base + 24 + p.semis([0, 1, 2, 4, 5][Math.floor(rnd(0, 5))]), 0.014, 0.6, rnd(-0.9, 0.9));
  if (puppet) {
    // Holzgelenke: unregelmäßiges Klacken, das näher kommt
    const joint = [0, 5, 7][e.bar % 3];
    if (st === joint || (lv >= 2 && st === joint + 1) || (lv >= 3 && st === 10)) s.clack('perc', t + rnd(0, 0.02), 0.05 + lv * 0.014, 0.8 + ((e.gbar * 7 + st) % 5) * 0.12, e.bar % 2 ? 0.7 : -0.7);
    if (f.has('whisper') && st === 0 && e.bar % 4 === 2 && Math.random() < 0.6) s.whisper('fx', t, rnd(2, 3.5), 0.03, rnd(400, 900));
    if (lv >= 3 && st === 0) s.taiko('drums', t, 0.2);
  }

  // Trommeln
  if (battle && lv >= 1 && e.sec.s !== 'B') {
    const hit = { 0: 0.4, 6: 0.22, 8: 0.32, 14: lv >= 2 ? 0.2 : 0, 11: lv >= 3 ? 0.2 : 0 }[st];
    if (hit) s.taiko('drums', t, hit, st % 8 ? (st > 8 ? 0.45 : -0.45) : 0);
    if (st % 2 === 0) s.bass('bass', t, ch.root + (st % 8 === 6 ? 12 : 0), p.sd * 1.5, (st % 8 ? 0.055 : 0.085) + lv * 0.006, 'bowed');
    if (lv >= 2 && (st === 4 || st === 12)) s.clack('perc', t, 0.07, 1.1, st === 4 ? -0.5 : 0.5);
    if (e.hold && lv >= 3) s.timpani('perc', t, low(ch.root), 0.24);
  } else if (battle && e.sec.s === 'B' && st === 0) s.taiko('drums', t, 0.16);
  if (battle && e.sec.s === 'I' && st === 0) s.taiko('drums', t, 0.2 + e.bar * 0.02);
  if (f.has('grand') && !battle && lv >= 3 && (st === 0 || st === 10)) s.taiko('drums', t, st ? 0.16 : 0.32);
  if (e.rise && lv >= 1 && st === p.spb / 2 && f.has('grand')) {
    s.roll('drums', t, low(ch.root), bar / 2, 0.13);
    s.swell('fx', t, bar / 2, 0.04);
  }
}

const PLAY = { ambient, industrial, orchestral, folk, synthwave, elegy };

export function tick(m, e) {
  PLAY[m.plan.genre](m, e);
  melody(m, e);
}

/** Schlussakkord */
export function finale(m, t) {
  const p = m.plan;
  const s = m.synth;
  const N = p.tonic.notes;
  const root = p.tonic.root;
  if (p.genre === 'ambient') s.choir('pad', t, N, 4, 0.05, 'u', { a: 0.3, r: 3 });
  else if (p.genre === 'orchestral') {
    s.strings('pad', t, N, 3.2, 0.06, { a: 0.1, r: 2.5 });
    s.timpani('perc', t, low(root), 0.25);
  } else if (p.genre === 'folk') [...N, N[0] + 12].forEach((n, k) => s.pluck('comp', t + k * 0.035, n, 0.16, 0.6, 2.2, (k - 1.5) * 0.3));
  else if (p.genre === 'elegy') {
    [root + 12, ...N, N[0] + 12].forEach((n, k) => s.koto('comp', t + k * 0.09, n, 0.12, (k - 2) * 0.3));
    s.strings('pad', t, N, 3, 0.035, { a: 0.5, r: 3, cut: 2000 });
    if (p.feat.has('bonsho') || p.feat.has('battle')) s.bonsho('fx', t, root, 0.14);
  } else s.pad('pad', t, N, 3.2, { wave: 'sawtooth', voices: 3, det: 12, cut: 2000, a: 0.05, r: 3, vel: 0.06 });
  s.bass('bass', t, root, 3, 0.07, p.genre === 'folk' || p.genre === 'elegy' ? 'bowed' : 'sub');
}
