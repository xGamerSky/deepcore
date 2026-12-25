/**
 * Bühne für die durchkomponierten Stücke: Aufstellung der Instrumente im Raum und die Klänge, für die es keine
 * Aufnahme gibt (Chor, Atem der Flöte, verzerrte Gitarre, Regen, Wind, Tempelglocke).
 */
import { mtof } from './Synth.js';
import { Sampler } from './Samples.js';

/** Kanal → [Pegel, Hall, Platz im Stereobild, Zusätze] – hinten im Saal mehr Hall */
const SEATS = {
  rec: [1.4, 0.5, -0.08],
  breath: [0.5, 0.5, -0.08],
  solo: [2, 0.42, -0.15],
  fl: [1.0, 0.5, 0.1],
  top: [1.75, 0.5, -0.25],
  vln: [0.6, 0.5, -0.3],
  vla: [0.64, 0.5, 0.15],
  vc: [1.05, 0.42, 0.32],
  cb: [0.8, 0.3, 0.2],
  spic: [0.75, 0.3, 0.1],
  tb: [1.35, 0.6, 0.25],
  pno: [0.7, 0.32, 0],
  pnoL: [1.25, 0.36, 0],
  tranh: [0.8, 0.42, 0.2],
  org: [0.54, 0.55, 0],
  ped: [0.75, 0.35, 0],
  bell: [0.6, 0.7, 0.35],
  choir: [0.8, 0.75, 0],
  gtr: [0.3, 0.14, 0, { drive: 9, lp: 3600, hp: 85 }],
  bd: [0.95, 0.3, 0],
  taiko: [0.7, 0.35, 0],
  timp: [0.8, 0.45, 0.3],
  timpr: [0.8, 0.45, 0.3],
  tomh: [0.75, 0.32, -0.35],
  toml: [0.8, 0.32, 0.3],
  sn: [0.55, 0.32, -0.05],
  hh: [0.4, 0.12, 0.3],
  cym: [0.5, 0.4, -0.3],
  gong: [0.6, 0.45, 0.1],
  bonsho: [0.9, 0.6, 0],
  drone: [0.6, 0.2, 0],
  air: [0.6, 0.3, 0],
  rain: [0.8, 0.1, 0],
};

/** used: Kanäle, die im Stück vorkommen – jeder weitere kostet Rechenzeit */
export function setupStage(synth, got, used) {
  for (const [name, [gain, rev, pan, more]] of Object.entries(SEATS)) if (used.has(name)) synth.ch(name, { gain, rev, pan, ...more });
  synth.mix.gain.value = 0.46; // Luft nach oben: Höhepunkte sollen atmen, nicht am Begrenzer kleben
  return new Sampler(synth, got);
}

/** verzerrte Gitarre: Quinte und Oktave; mute = abgedämpfter Anschlag */
function guitar(s, t, n, dur, v, mute) {
  const g = s._gain(s.ch('gtr').in);
  const lp = s._filter('lowpass', mute ? 700 : 2400, 0.7, g);
  const d = mute ? 0.16 : dur;
  const end = mute ? s._decay(g.gain, t, 0.5 * v, 0.2, 0.003) : s._env(g.gain, t, d, 0.006, 0.42 * v, 0.14, 0.8, 0.5);
  lp.frequency.setValueAtTime(mute ? 1500 : 4200, t);
  lp.frequency.exponentialRampToValueAtTime(mute ? 380 : 1900, t + (mute ? 0.1 : 0.5));
  const side = s._sides(lp, 0.7);
  for (const [k, a] of [[0, 0.5], [7, 0.4], [12, 0.26]]) for (const j of [0, 1]) s._osc('sawtooth', mtof(n + k), t + j * 0.006, end, s._gain(side[j], a), j ? 7 : -7);
  const p = s._gain(g);
  s._noise(t, s._decay(p.gain, t, 0.25 * v, 0.02, 0.001), s._filter('bandpass', 2200, 0.9, p));
}

/** Atem über der Flöte: Rauschen auf der Tonhöhe, kräftiger beim Anblasen */
function breath(s, t, n, dur, v) {
  const g = s._gain(s.ch('breath').in);
  const end = s._env(g.gain, t, dur, 0.05, 0.12 * v, 0.3, 0.5, 0.25);
  s._noise(t, end, s._filter('bandpass', mtof(n) * 2, 2.2, g));
  s._noise(t, end, s._filter('bandpass', mtof(n) * 4.1, 1.4, s._gain(g, 0.35)));
}

/** Regen: gleichmäßiges Rauschen, darüber einzelne Tropfen */
function rain(s, t, dur, v) {
  const c = s.ch('rain').in;
  const g = s._gain(c);
  const end = s._env(g.gain, t, dur, 4, 0.045 * v, 6);
  s._noise(t, end, s._filter('highpass', 1400, 0.3, s._filter('lowpass', 7500, 0.3, g)));
  s._noise(t, end, s._filter('bandpass', 420, 0.5, s._gain(g, 0.5)));
}

/** einen Ton der Partitur auf die Bühne bringen */
export function fire(sampler, e, t, skip = 0) {
  const s = sampler.s,
    { n, v, o } = e,
    d = Math.max(0.05, e.d - skip);
  switch (e.i) {
    case 'choir': {
      const pk = Math.max(...(o.sw ?? [1]));
      return s.choir('choir', t, [n], d, 0.085 * v * Math.min(1, pk), o.vowel ?? (v > 0.6 ? 'a' : v > 0.34 ? 'o' : 'u'), { a: Math.min(o.a ?? 0.8, d * 0.6), r: o.r ?? 1.3 });
    }
    case 'breath':
      return breath(s, t, n, d, v);
    case 'gtr':
      return guitar(s, t, n, d, v, o.mute);
    case 'rain':
      return rain(s, t, d, v);
    case 'air':
      return s.air('air', t, d, 0.05 * v, true);
    case 'drone':
      return s.drone('drone', t, n, d, 0.09 * v, 280);
    case 'bonsho':
      return s.bonsho('bonsho', t, n, 0.2 * v);
    case 'taiko':
      return s.taiko('taiko', t, 0.42 * v);
    default:
      return sampler.play(e.ch, e.i, t, n, d, v, skip ? { ...o, skip, a: 0.12, from: undefined } : o);
  }
}
