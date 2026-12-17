/**
 * Eigene Abbau-Sounds für jeden Block – komplett synthetisiert (keine Audiodateien nötig).
 *
 * Jeder Block hat ein Rezept aus drei Bausteinen:
 *  - noise:  gefiltertes Rauschen, optional in mehrere "Körner" zerlegt (Knirschen, Rieseln, Bröseln)
 *  - tones:  Töne mit Abklingen, optional Tonhöhen-Rutsch (to), Obertöne (partials) und Tremolo (trem)
 *            -> Gesteinsklacken, Metall-Klingen, Kristall-Glocken
 *  - clicks: viele sehr kurze Klicks (Kies, Geigerzähler)
 *
 * kind 'hit'   = kurzer Schlag während des Abbauens (leiser, kürzer)
 * kind 'break' = voller Sound, wenn der Block zerbricht
 * Jede Wiedergabe variiert die Tonhöhe leicht, damit sich Wiederholungen nicht gleich anhören.
 */

/** Metall-Obertöne (unharmonisch wie bei einer angeschlagenen Platte) */
const METAL = [1, 2.76, 5.4];
/** Glocken-/Kristall-Obertöne */
const BELL = [1, 2.0, 3.0, 4.2];

// prettier-ignore
export const BLOCK_SOUNDS = {
  // --- Böden ---------------------------------------------------------------
  grass:     { noise: [{ f: 'bandpass', hz: 2600, q: 0.7, dur: 0.05, gain: 0.8, grains: 4, span: 0.13 }],
               tones: [{ hz: 150, type: 'sine', dur: 0.06, gain: 0.35 }] },
  dirt:      { noise: [{ f: 'lowpass', hz: 750, q: 0.8, dur: 0.07, gain: 1, grains: 3, span: 0.12 }],
               tones: [{ hz: 105, type: 'sine', dur: 0.08, gain: 0.45 }] },
  sand:      { noise: [{ f: 'bandpass', hz: 4200, q: 0.5, dur: 0.24, gain: 0.55, attack: 0.04 },
                       { f: 'highpass', hz: 6000, q: 0.5, dur: 0.03, gain: 0.25, grains: 5, span: 0.2 }] },
  clay:      { noise: [{ f: 'lowpass', hz: 480, q: 2, dur: 0.1, gain: 0.8 }],
               tones: [{ hz: 270, to: 110, type: 'sine', dur: 0.13, gain: 0.55 }] },
  flint:     { noise: [{ f: 'highpass', hz: 3200, q: 0.7, dur: 0.018, gain: 0.7, grains: 3, span: 0.08 }],
               tones: [{ hz: 2300, type: 'triangle', dur: 0.05, gain: 0.25 }, { hz: 180, type: 'sine', dur: 0.05, gain: 0.3 }] },

  // --- Gestein -------------------------------------------------------------
  limestone: { noise: [{ f: 'bandpass', hz: 1500, q: 1, dur: 0.05, gain: 0.8, grains: 3, span: 0.11 }],
               tones: [{ hz: 540, type: 'triangle', dur: 0.05, gain: 0.3 }] },
  stone:     { noise: [{ f: 'lowpass', hz: 1700, q: 0.9, dur: 0.16, gain: 0.9 }],
               tones: [{ hz: 310, type: 'square', dur: 0.05, gain: 0.12 }, { hz: 160, type: 'sine', dur: 0.08, gain: 0.35 }] },
  deepstone: { noise: [{ f: 'lowpass', hz: 1100, q: 1.2, dur: 0.18, gain: 0.95 }],
               tones: [{ hz: 215, type: 'square', dur: 0.06, gain: 0.12 }, { hz: 95, type: 'sine', dur: 0.12, gain: 0.45 }] },
  granite:   { noise: [{ f: 'bandpass', hz: 2300, q: 1.6, dur: 0.12, gain: 0.85 }],
               tones: [{ hz: 430, type: 'triangle', dur: 0.07, gain: 0.3 }, { hz: 1150, type: 'sine', dur: 0.05, gain: 0.18 }] },
  basalt:    { noise: [{ f: 'lowpass', hz: 650, q: 1, dur: 0.24, gain: 1 }],
               tones: [{ hz: 120, to: 80, type: 'sine', dur: 0.18, gain: 0.6 }],
               clicks: { n: 2, span: 0.04, hz: 2500, gain: 0.3 } },
  abyssite:  { noise: [{ f: 'lowpass', hz: 900, q: 1, dur: 0.2, gain: 0.8 }, { f: 'bandpass', hz: 620, q: 9, dur: 0.35, gain: 0.7 }],
               tones: [{ hz: 92, to: 60, type: 'sine', dur: 0.3, gain: 0.5 }] },
  xenostone: { noise: [{ f: 'bandpass', hz: 1500, q: 4, dur: 0.18, gain: 0.8 }],
               tones: [{ hz: 820, to: 300, type: 'sawtooth', dur: 0.2, gain: 0.12 }, { hz: 140, type: 'sine', dur: 0.12, gain: 0.35 }] },

  // --- Erze ----------------------------------------------------------------
  coal:      { noise: [{ f: 'lowpass', hz: 1300, q: 0.8, dur: 0.05, gain: 0.85, grains: 5, span: 0.16 }],
               tones: [{ hz: 240, type: 'triangle', dur: 0.05, gain: 0.25 }] },
  copper:    { noise: [{ f: 'lowpass', hz: 1700, q: 0.9, dur: 0.12, gain: 0.7 }],
               tones: [{ hz: 740, type: 'sine', dur: 0.38, gain: 0.32, partials: METAL }] },
  iron:      { noise: [{ f: 'lowpass', hz: 1200, q: 1, dur: 0.14, gain: 0.8 }],
               tones: [{ hz: 520, type: 'sine', dur: 0.32, gain: 0.3, partials: METAL }, { hz: 110, type: 'sine', dur: 0.1, gain: 0.35 }] },
  tin:       { noise: [{ f: 'bandpass', hz: 3000, q: 1.2, dur: 0.02, gain: 0.5, grains: 4, span: 0.12 }],
               tones: [{ hz: 1180, type: 'sine', dur: 0.24, gain: 0.26, partials: METAL }] },
  silver:    { noise: [{ f: 'bandpass', hz: 2400, q: 1.4, dur: 0.1, gain: 0.6 }],
               tones: [{ hz: 1560, type: 'sine', dur: 0.55, gain: 0.26, partials: METAL }] },
  gold:      { noise: [{ f: 'bandpass', hz: 2100, q: 1.4, dur: 0.1, gain: 0.6 }],
               tones: [{ hz: 990, type: 'sine', dur: 0.65, gain: 0.3, partials: BELL }, { hz: 1485, type: 'sine', dur: 0.4, gain: 0.12 }] },
  platinum:  { noise: [{ f: 'lowpass', hz: 900, q: 1, dur: 0.16, gain: 0.7 }],
               tones: [{ hz: 1320, type: 'sine', dur: 0.75, gain: 0.28 }, { hz: 1980, type: 'sine', dur: 0.5, gain: 0.12 }] },
  titanium:  { noise: [{ f: 'lowpass', hz: 800, q: 1.2, dur: 0.2, gain: 0.8 }],
               tones: [{ hz: 880, type: 'triangle', dur: 0.5, gain: 0.25, partials: METAL }, { hz: 130, type: 'sine', dur: 0.14, gain: 0.45 }] },
  uranium:   { noise: [{ f: 'lowpass', hz: 900, q: 1, dur: 0.14, gain: 0.6 }],
               tones: [{ hz: 60, type: 'sawtooth', dur: 0.35, gain: 0.12 }],
               clicks: { n: 9, span: 0.38, hz: 4000, gain: 0.55 } },
  rareearth: { noise: [{ f: 'bandpass', hz: 1800, q: 1.2, dur: 0.1, gain: 0.55 }],
               tones: [{ hz: 1760, type: 'sine', dur: 0.5, gain: 0.2, trem: 22 }, { hz: 2349, type: 'sine', dur: 0.45, gain: 0.14, trem: 17 }] },
  xenite:    { noise: [{ f: 'bandpass', hz: 1400, q: 3, dur: 0.12, gain: 0.6 }],
               tones: [{ hz: 1200, to: 2600, type: 'triangle', dur: 0.32, gain: 0.18 }, { hz: 600, type: 'sine', dur: 0.45, gain: 0.2, partials: METAL }] },
  corecrystal: { noise: [{ f: 'highpass', hz: 5000, q: 0.6, dur: 0.4, gain: 0.25, attack: 0.02 }],
               tones: [{ hz: 1318, type: 'sine', dur: 0.8, gain: 0.2, partials: BELL }, { hz: 1661, type: 'sine', dur: 0.75, gain: 0.16, delay: 0.07 },
                       { hz: 1975, type: 'sine', dur: 0.7, gain: 0.14, delay: 0.14 }] },
  quartz:    { noise: [{ f: 'highpass', hz: 4000, q: 0.7, dur: 0.02, gain: 0.5, grains: 4, span: 0.1 }],
               tones: [{ hz: 2093, type: 'sine', dur: 0.26, gain: 0.22, partials: BELL }, { hz: 3136, type: 'sine', dur: 0.18, gain: 0.1 }] },

  // --- Fundstücke ------------------------------------------------------------
  fossil:    { noise: [{ f: 'bandpass', hz: 2600, q: 2, dur: 0.03, gain: 0.6, grains: 3, span: 0.1 }],
               tones: [{ hz: 680, to: 420, type: 'triangle', dur: 0.12, gain: 0.25 }, { hz: 150, type: 'sine', dur: 0.08, gain: 0.3 }] },
  treasure:  { noise: [{ f: 'lowpass', hz: 700, q: 1.5, dur: 0.12, gain: 0.6 }],
               tones: [{ hz: 160, to: 120, type: 'triangle', dur: 0.25, gain: 0.3 },
                       { hz: 1568, type: 'sine', dur: 0.4, gain: 0.16, delay: 0.12, partials: BELL }, { hz: 2093, type: 'sine', dur: 0.4, gain: 0.14, delay: 0.2 },
                       { hz: 2637, type: 'sine', dur: 0.5, gain: 0.12, delay: 0.28 }] },
  // Quietscheentchen: zweimal „Quack“ (Sägezahn mit fallender Tonhöhe durch ein Nasenfilter)
  duck:      { noise: [{ f: 'bandpass', hz: 1200, q: 4, dur: 0.12, gain: 0.25 }],
               tones: [{ hz: 620, to: 430, type: 'sawtooth', dur: 0.16, gain: 0.22 }, { hz: 600, to: 400, type: 'sawtooth', dur: 0.18, gain: 0.2, delay: 0.24 }] },

  // --- Untergründe, die keine abbaubaren Blöcke sind (nur Schritte) ----------
  snow:      { noise: [{ f: 'bandpass', hz: 1900, q: 0.6, dur: 0.06, gain: 0.7, grains: 3, span: 0.09 }],
               tones: [{ hz: 120, type: 'sine', dur: 0.05, gain: 0.25 }] },
  plank:     { noise: [{ f: 'bandpass', hz: 900, q: 1.5, dur: 0.05, gain: 0.6 }],
               tones: [{ hz: 190, type: 'triangle', dur: 0.07, gain: 0.35 }, { hz: 420, type: 'sine', dur: 0.04, gain: 0.12 }] },
  mud:       { noise: [{ f: 'lowpass', hz: 520, q: 2.5, dur: 0.09, gain: 0.8 }],
               tones: [{ hz: 210, to: 120, type: 'sine', dur: 0.1, gain: 0.35 }] },
  gravel:    { noise: [{ f: 'bandpass', hz: 1800, q: 0.8, dur: 0.04, gain: 0.8, grains: 6, span: 0.2 }],
               clicks: { n: 7, span: 0.16, hz: 2600, gain: 0.25 } },
  cobble:    { noise: [{ f: 'lowpass', hz: 1500, q: 1, dur: 0.06, gain: 0.85, grains: 3, span: 0.12 }],
               tones: [{ hz: 260, type: 'square', dur: 0.04, gain: 0.1 }, { hz: 140, type: 'sine', dur: 0.08, gain: 0.35 }] },
  amber:     { noise: [{ f: 'bandpass', hz: 2200, q: 2, dur: 0.05, gain: 0.5 }],
               tones: [{ hz: 880, type: 'sine', dur: 0.18, gain: 0.25, partials: BELL }, { hz: 200, type: 'sine', dur: 0.06, gain: 0.25 }] },
  obsidian:  { noise: [{ f: 'highpass', hz: 3500, q: 0.8, dur: 0.03, gain: 0.6, grains: 2, span: 0.06 }],
               tones: [{ hz: 1250, type: 'triangle', dur: 0.12, gain: 0.25, partials: METAL }, { hz: 90, type: 'sine', dur: 0.12, gain: 0.45 }] },
};

/** Fallback nach Materialtyp, falls ein (neuer) Block kein eigenes Rezept hat */
const BY_TYPE = { soil: 'dirt', rock: 'stone', ore: 'iron', special: 'stone' };

export function recipeFor(block) {
  return BLOCK_SOUNDS[block?.key] || BLOCK_SOUNDS[BY_TYPE[block?.type]] || BLOCK_SOUNDS.stone;
}

const noiseCache = new WeakMap();
function noiseBuffer(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, b);
  }
  return b;
}

/** Hüllkurve: kurzer Anstieg, dann exponentielles Abklingen */
function env(ctx, dest, t, attack, dur, gain) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.01, dur));
  g.connect(dest);
  return g;
}

function playNoise(ctx, dest, t0, n, vol, pitch) {
  const buf = noiseBuffer(ctx);
  const grains = n.grains || 1;
  for (let i = 0; i < grains; i++) {
    const t = t0 + (grains > 1 ? (n.span || 0.1) * (i / (grains - 1)) * (0.7 + Math.random() * 0.6) : 0);
    const g = env(ctx, dest, t, n.attack || 0.003, n.dur, n.gain * vol * (grains > 1 ? 0.75 + Math.random() * 0.5 : 1));
    const f = ctx.createBiquadFilter();
    f.type = n.f;
    f.frequency.value = n.hz * pitch * (grains > 1 ? 0.85 + Math.random() * 0.3 : 1);
    f.Q.value = n.q ?? 1;
    f.connect(g);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = pitch;
    src.connect(f);
    src.start(t, Math.random() * 0.5, n.dur + 0.05);
  }
}

function playTone(ctx, dest, t0, tn, vol, pitch) {
  const t = t0 + (tn.delay || 0);
  const partials = tn.partials || [1];
  partials.forEach((ratio, i) => {
    const pg = (tn.gain * vol) / (1 + i * 1.6);
    const dur = tn.dur / (1 + i * 0.5);
    const g = env(ctx, dest, t, 0.002, dur, pg);
    let out = g;
    if (tn.trem) {
      // Tremolo: Lautstärke schnell schwanken lassen (Schimmern)
      const tg = ctx.createGain();
      tg.gain.value = 0.6;
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = tn.trem;
      lg.gain.value = 0.4;
      lfo.connect(lg);
      lg.connect(tg.gain);
      tg.connect(g);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
      out = tg;
    }
    const o = ctx.createOscillator();
    o.type = tn.type || 'sine';
    const hz = tn.hz * ratio * pitch;
    o.frequency.setValueAtTime(hz, t);
    if (tn.to) o.frequency.exponentialRampToValueAtTime(tn.to * ratio * pitch, t + dur);
    o.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  });
}

function playClicks(ctx, dest, t0, c, vol, pitch) {
  for (let i = 0; i < c.n; i++) {
    const t = t0 + Math.random() * c.span;
    const g = env(ctx, dest, t, 0.0005, 0.006 + Math.random() * 0.004, c.gain * vol * (0.6 + Math.random() * 0.4));
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = c.hz * pitch * (0.8 + Math.random() * 0.4);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.015);
  }
}

/**
 * Block-Sound abspielen.
 * @param {BaseAudioContext} ctx  (auch OfflineAudioContext, z. B. für Tests)
 * @param {AudioNode} dest
 * @param {object} block  Eintrag aus BLOCKS
 * @param {'hit'|'break'} kind
 * @param {number} vol  0..1
 * @param {number} [t0]  Startzeit (Standard: jetzt)
 */
export function playBlockSound(ctx, dest, block, kind, vol, t0 = ctx.currentTime) {
  const r = recipeFor(block);
  const hit = kind === 'hit';
  const pitch = (hit ? 1.08 : 1) * (0.94 + Math.random() * 0.12);
  for (const n of r.noise || []) {
    const nn = hit ? { ...n, grains: 1, dur: Math.min(n.dur, 0.06), gain: n.gain * 0.8 } : n;
    playNoise(ctx, dest, t0, nn, vol, pitch);
  }
  for (const tn of r.tones || []) {
    if (hit && tn.delay) continue; // Glocken-Arpeggio nur beim Zerbrechen
    const tt = hit ? { ...tn, dur: Math.min(tn.dur, 0.06 + tn.dur * 0.25), gain: tn.gain * 0.6, to: undefined, trem: undefined } : tn;
    playTone(ctx, dest, t0, tt, vol, pitch);
  }
  if (r.clicks) playClicks(ctx, dest, t0, hit ? { ...r.clicks, n: Math.max(1, Math.ceil(r.clicks.n / 3)), span: r.clicks.span * 0.4 } : r.clicks, vol, pitch);
}
