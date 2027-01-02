/**
 * Bewohner der Bergwerke (seit 0.19): Was unter Tage gräbt, nagt und spukt. Aufbau und Bausteine wie in MonsterModels.js.
 */
import { M, scale, biped, phantom, pads, IRON, RUST, LEATHER, DARK, BONE } from './MonsterModels.js';
import { chief, crown } from './MonsterWilds.js';

const row = (l, f) => l.map(f);

/** Spitzhacke in der hängenden Hand */
const pick = (metal) => [
  [0.05, 0.05, 0.62, 0, 0.42, -0.16, '#6b4a2e', { kind: 'horn' }],
  [0.06, 0.16, 0.09, 0, 0.42, -0.45, metal, { kind: 'metal' }],
  [0.05, 0.24, 0.07, 0, 0.59, -0.42, metal, { kind: 'metal', top: [0.5, 0.2], r: [-0.3, 0, 0] }],
  [0.05, 0.24, 0.07, 0, 0.25, -0.42, metal, { kind: 'metal', bot: [0.5, 0.2], r: [0.3, 0, 0] }],
];
/** Grubenhelm mit Kerze bzw. Lampe */
const helmet = (c, light) => [
  [0.38, 0.14, 0.36, 0, 1.25, -0.01, c, { kind: 'metal', top: [0.72, 0.72], b: 0.04 }],
  [0.44, 0.04, 0.44, 0, 1.19, -0.02, c, { kind: 'metal' }],
  [0.11, 0.1, 0.06, 0, 1.26, -0.18, '#5a4a34', { kind: 'metal' }],
  [0.075, 0.075, 0.04, 0, 1.26, -0.215, light, { kind: 'flat', glow: true }],
];

// ------------------------------------------------------------------ Grubenkobold
const digger = () => {
  const S = '#b0785a',
    D = '#7f5240',
    m = biped({
      s: 0.98, b: 1.02, arm: 1.1, skin: S, skin2: D, cloth: '#5a5244', pants: '#473c30', right: pick(IRON),
      torso: [
        [0.34, 0.12, 0.3, 0, 0.94, 0, '#8a7a5a', { kind: 'fur', top: [0.8, 0.8] }],
        ...M([0.17, 0.13, 0.2, 0.22, 0.89, 0, '#5a5244', { kind: 'fur', b: 0.03 }]),
        [0.05, 0.46, 0.3, 0.05, 0.77, 0, LEATHER, { kind: 'flat', r: [0, 0, 0.65] }],
        // Rucksack voller Erz
        [0.32, 0.32, 0.18, 0, 0.8, 0.2, '#6a4a30', { kind: 'fur', top: [0.85, 0.9], b: 0.04 }],
        ...[[-0.08, 0.99, 0.2, '#e0a03a'], [0.07, 1.0, 0.17, '#c8d0d8'], [0.02, 0.98, 0.26, '#8a5ad0']].map(([x, y, z, c]) => [0.1, 0.09, 0.1, x, y, z, c, { kind: 'crystal', r: [0.3, x * 8, 0.2] }]),
      ],
      head: [
        [0.34, 0.28, 0.3, 0, 1.09, -0.03, S, { kind: 'skin', bot: [0.8, 0.85], b: 0.04 }],
        ...M([0.085, 0.09, 0.03, 0.08, 1.11, -0.18, '#fff2c0', { kind: 'flat', b: 0.02 }]),
        ...M([0.04, 0.05, 0.03, 0.075, 1.105, -0.195, '#1c120a', { kind: 'flat' }]),
        // rosa Maulwurfsnase, Schnurrhaare, Nagezähne
        [0.13, 0.12, 0.2, 0, 1.03, -0.25, S, { kind: 'skin', front: [0.7, 0.7] }],
        [0.08, 0.07, 0.06, 0, 1.045, -0.36, '#f09a9a', { kind: 'skin', b: 0.02 }],
        ...M([0.14, 0.012, 0.012, 0.1, 1.03, -0.31, '#3a2a20', { kind: 'flat', r: [0, 0.3, 0.12] }]),
        ...M([0.035, 0.08, 0.02, 0.022, 0.95, -0.28, BONE, { kind: 'horn' }]),
        ...M([0.05, 0.2, 0.18, 0.21, 1.12, 0.02, S, { kind: 'skin', inner: D, top: [0.6, 0.6], r: [0, 0, -0.9] }]),
        ...helmet('#a08a4a', '#ffd87a'),
      ],
    });
  m.tail = { at: [0, 0.5, 0.12], parts: [[0.06, 0.06, 0.3, 0, 0.44, 0.24, D, { kind: 'skin', r: [0.4, 0, 0] }], [0.045, 0.045, 0.28, 0, 0.36, 0.48, D, { kind: 'skin', back: [0.3, 0.3], r: [0.1, 0, 0] }]] };
  return m;
};

// ------------------------------------------------------------------ Stollenfledermaus
const bat = (c, belly, skin, eye) => ({
  body: [
    [0.34, 0.4, 0.3, 0, 0.94, 0.04, c, { kind: 'fur', c2: belly, at: 0.75, bot: [0.7, 0.75], b: 0.07 }],
    [0.2, 0.24, 0.05, 0, 0.94, -0.12, belly, { kind: 'fur', bot: [0.7, 1] }],
  ],
  head: {
    at: [0, 1.1, -0.06],
    parts: [
      [0.32, 0.27, 0.26, 0, 1.22, -0.1, c, { kind: 'fur', bot: [0.85, 0.85], b: 0.06 }],
      [0.14, 0.11, 0.1, 0, 1.17, -0.25, belly, { kind: 'skin', front: [0.8, 0.8] }],
      [0.07, 0.05, 0.04, 0, 1.21, -0.3, '#3a1c20', { kind: 'flat', top: [0.5, 1] }],
      ...M([0.065, 0.065, 0.03, 0.085, 1.26, -0.235, eye, { kind: 'flat', glow: true }]),
      ...M([0.025, 0.08, 0.025, 0.04, 1.09, -0.27, BONE, { kind: 'horn', bot: [0.15, 0.15] }]),
      ...M([0.15, 0.3, 0.07, 0.13, 1.45, -0.06, c, { kind: 'fur', inner: skin, top: [0.25, 0.5], r: [0, 0, -0.3] }]),
      ...M([0.08, 0.19, 0.03, 0.135, 1.42, -0.1, skin, { kind: 'skin', top: [0.3, 1], r: [0, 0, -0.3] }]),
    ],
  },
  tail: { at: [0, 0.78, 0.14], parts: [] },
  legs: [
    { at: [[-0.07, 0.04], [0.07, 0.04]], y: 0.78, fan: 0, up: [[0.05, 0.14, 0.05, 0, 0.7, 0, c, { kind: 'fur' }], [0.1, 0.05, 0.08, 0, 0.62, -0.02, DARK, { kind: 'horn', bot: [0.8, 0.5] }]] },
    {
      wing: true,
      at: [[-0.13, 0.04], [0.13, 0.04]],
      y: 1.04,
      up: [
        [0.5, 0.05, 0.05, -0.24, 1.14, 0, c, { kind: 'horn', r: [0, 0, -0.4] }],
        [0.05, 0.1, 0.04, -0.46, 1.28, 0, BONE, { kind: 'horn', top: [0.2, 0.2] }],
        [0.46, 0.04, 0.04, -0.66, 1.15, 0, c, { kind: 'horn', r: [0, 0, 0.35] }],
        [0.045, 0.56, 0.035, -0.46, 0.97, 0, c, { kind: 'horn', bot: [0.3, 0.5], r: [0, 0, 0.05] }],
        // Flughaut mit gezacktem Rand
        [0.44, 0.42, 0.022, -0.22, 0.98, 0.01, skin, { kind: 'skin', bot: [0.85, 1] }],
        [0.4, 0.42, 0.022, -0.62, 1.0, 0.01, skin, { kind: 'skin', bot: [0.5, 1], r: [0, 0, 0.2] }],
        ...row([-0.12, -0.34, -0.58], (x) => [0.18, 0.16, 0.022, x, 0.74, 0.01, skin, { kind: 'skin', bot: [0.1, 1] }]),
      ],
    },
  ],
});

// ------------------------------------------------------------------ Grubengeist: ein Steiger, der nie heimkam
const miner = (c, dark, light, eye, hat) => {
  const m = phantom(c, dark, light, eye);
  return {
    ...m,
    // ohne die Funken des Nebelphantoms
    body: m.body.slice(0, -4),
    head: {
      ...m.head,
      parts: [
        [0.34, 0.34, 0.32, 0, 1.58, 0.02, c, { kind: 'feather', bot: [0.8, 0.8], b: 0.05 }],
        ...M([0.09, 0.09, 0.04, 0.075, 1.6, -0.145, '#06140f', { kind: 'flat' }]),
        ...M([0.045, 0.045, 0.02, 0.075, 1.6, -0.17, eye, { kind: 'flat', glow: true }]),
        [0.24, 0.24, 0.1, 0, 1.44, -0.13, light, { kind: 'feather', bot: [0.3, 0.6] }],
        ...helmet(hat, '#fff2b0').map((p) => [...p.slice(0, 4), p[4] + 0.54, p[5] + 0.02, ...p.slice(6)]),
      ],
    },
    legs: m.legs.map((l) =>
      l.arm === 'r'
        ? { ...l, low: [...l.low, ...pick('#9ab0b4').map((p) => [...p.slice(0, 4), p[4] + 0.34, p[5], ...p.slice(6)])] }
        : { ...l, low: [...l.low, [0.02, 0.16, 0.02, 0, 0.64, -0.03, IRON, { kind: 'metal' }], [0.15, 0.2, 0.15, 0, 0.48, -0.03, eye, { kind: 'crystal', glow: true }], [0.18, 0.04, 0.18, 0, 0.6, -0.03, RUST, { kind: 'metal' }], [0.18, 0.04, 0.18, 0, 0.36, -0.03, RUST, { kind: 'metal' }]] },
    ),
  };
};

// ------------------------------------------------------------------ Kristallkrabbler
const crawler = (c, dark, gem, gem2, eye) => ({
  body: [
    [0.66, 0.3, 0.7, 0, 0.44, 0.1, c, { kind: 'rock', top: [0.78, 0.8], bot: [0.8, 0.85], b: 0.06 }],
    [0.48, 0.1, 0.5, 0, 0.6, 0.12, dark, { kind: 'rock', top: [0.7, 0.7] }],
    // Kristalle wachsen aus dem Rücken
    ...[[0, 0.14, 0.62, 0, -0.15, 0.17, 1], [-0.18, 0.06, 0.42, 0.45, 0.1, 0.13, 0], [0.19, 0.1, 0.46, -0.45, 0.05, 0.13, 0], [-0.1, 0.34, 0.4, 0.25, -0.6, 0.12, 0], [0.12, 0.36, 0.34, -0.3, -0.6, 0.11, 1], [0.05, -0.12, 0.3, -0.15, 0.5, 0.1, 0]].map(([x, z, h, rz, rx, w, g]) => [w, h, w, x - Math.sin(rz) * h * 0.4, 0.58 + h * 0.4, z + Math.sin(rx) * h * 0.4, g ? gem2 : gem, { kind: 'crystal', glow: !!g, top: [0.15, 0.15], r: [rx, 0, rz] }]),
  ],
  head: {
    at: [0, 0.42, -0.22],
    parts: [
      [0.42, 0.24, 0.24, 0, 0.4, -0.34, dark, { kind: 'rock', front: [0.8, 0.8], b: 0.04 }],
      ...M([0.06, 0.06, 0.03, 0.07, 0.45, -0.465, eye, { kind: 'flat', glow: true }]),
      ...M([0.04, 0.04, 0.03, 0.15, 0.46, -0.455, eye, { kind: 'flat', glow: true }]),
      ...M([0.1, 0.1, 0.3, 0.16, 0.34, -0.56, gem, { kind: 'crystal', front: [0.15, 0.2], r: [0, 0.3, 0] }]),
    ],
  },
  tail: { at: [0, 0.4, 0.44], parts: [] },
  legs: [-0.16, 0.08, 0.32].map((z, i) => ({
    at: [[-0.27, z], [0.27, z]],
    y: 0.42,
    fan: [0.6, 0, -0.6][i],
    up: [[0.11, 0.42, 0.12, -0.15, 0.55, 0, c, { kind: 'rock', r: [0, 0, 0.95] }], [0.1, 0.66, 0.1, -0.37, 0.34, 0, gem, { kind: 'crystal', r: [0, 0, -0.22], bot: [0.15, 0.15] }]],
  })),
});

// ------------------------------------------------------------------ Felswurm: bricht aus dem Boden, rundes Maul voller Zähne
const worm = (c, dark, flesh, glow) => {
  // Bogen aus Ringen: hinten steckt er im Geröll, vorn hebt er das Maul
  const seg = [[0.2, 0.62, 0.82, -1.2], [0.66, 0.66, 0.76, -0.9], [1.08, 0.5, 0.74, -0.55], [1.4, 0.2, 0.74, -0.1], [1.56, -0.18, 0.72, 0.3]];
  return {
    body: [
      ...seg.flatMap(([y, z, w, r], i) => [
        [w, w * 0.92, 0.4, 0, y, z, i % 2 ? c : dark, { kind: 'rock', r: [r, 0, 0], b: 0.1 }],
        [w * 1.06, w * 0.98, 0.1, 0, y + Math.sin(r) * 0.2, z - Math.cos(r) * 0.2, dark, { kind: 'rock', r: [r, 0, 0], b: 0.05 }],
      ]),
      ...row([0, 1, 2, 3, 4, 5, 6, 7], (i) => [0.34, 0.24 + (i % 3) * 0.08, 0.3, Math.sin(i * 0.785) * 0.52, 0.12, 0.66 + Math.cos(i * 0.785) * 0.46, i % 2 ? dark : c, { kind: 'rock', top: [0.6, 0.6], r: [0, i, 0] }]),
      ...[[1.0, 0.94], [1.42, 0.64], [1.82, 0.26]].map(([y, z], i) => [0.14, 0.4, 0.18, 0, y, z, glow, { kind: 'crystal', glow: true, top: [0.15, 0.2], r: [[1.1, 0.7, 0.2][i], 0, 0] }]),
    ],
    head: {
      at: [0, 1.56, -0.3],
      parts: [
        [0.76, 0.74, 0.34, 0, 1.5, -0.44, c, { kind: 'rock', b: 0.1, r: [0.35, 0, 0] }],
        [0.58, 0.56, 0.08, 0, 1.44, -0.62, flesh, { kind: 'skin', r: [0.35, 0, 0] }],
        [0.3, 0.3, 0.06, 0, 1.425, -0.66, glow, { kind: 'flat', glow: true, r: [0.35, 0, 0] }],
        // zwei Zahnkränze und vier Greifkiefer
        ...row([0, 1, 2, 3, 4, 5, 6, 7], (i) => [0.07, 0.07, 0.2, Math.sin(i * 0.785 + 0.39) * 0.24, 1.42 + Math.cos(i * 0.785 + 0.39) * 0.23, -0.72 - Math.cos(i * 0.785 + 0.39) * -0.08, BONE, { kind: 'horn', front: [0.15, 0.15], r: [0.35 + Math.cos(i * 0.785 + 0.39) * 0.4, -Math.sin(i * 0.785 + 0.39) * -0.4, 0] }]),
        ...M([0.14, 0.2, 0.44, 0.36, 1.44, -0.74, dark, { kind: 'rock', front: [0.3, 0.3], r: [0.3, 0.35, 0] }]),
        [0.2, 0.14, 0.44, 0, 1.78, -0.66, dark, { kind: 'rock', front: [0.3, 0.3], r: [-0.15, 0, 0] }],
        [0.2, 0.14, 0.4, 0, 1.08, -0.62, dark, { kind: 'rock', front: [0.3, 0.3], r: [0.8, 0, 0] }],
      ],
    },
    tail: { at: [0, 0.3, 0.8], parts: [] },
    legs: [],
  };
};

// ------------------------------------------------------------------ Bohrkäfer: Bohrkiefer, unter dem Panzer glüht es
const borer = (c, dark, glow, metal) => ({
  body: [
    [0.98, 0.56, 0.86, 0, 0.92, 0.3, c, { kind: 'metal', top: [0.66, 0.72], back: [0.74, 0.78], b: 0.12 }],
    [0.05, 0.12, 0.7, 0, 1.17, 0.28, glow, { kind: 'flat', glow: true }],
    ...row([0.1, 0.34, 0.58], (z) => M([0.1, 0.26, 0.06, 0.4 - z * 0.09, 0.96, z, glow, { kind: 'flat', glow: true, r: [0, 0, 0.3] }])).flat(),
    [0.9, 0.5, 0.42, 0, 0.9, -0.3, dark, { kind: 'metal', front: [0.84, 0.84], top: [0.74, 0.9], b: 0.09 }],
    ...M([0.14, 0.34, 0.16, 0.3, 1.22, -0.26, metal, { kind: 'horn', top: [0.15, 0.2], r: [-0.3, 0, -0.35] }]),
    [0.17, 0.86, 0.24, 0, 1.44, -0.24, metal, { kind: 'horn', top: [0.12, 0.2], r: [-0.35, 0, 0] }],
    [0.84, 0.18, 1.1, 0, 0.64, 0.14, dark, { kind: 'horn', bot: [0.7, 0.85] }],
  ],
  head: {
    at: [0, 0.84, -0.5],
    parts: [
      [0.6, 0.4, 0.34, 0, 0.82, -0.62, c, { kind: 'metal', front: [0.78, 0.8], b: 0.07 }],
      ...M([0.11, 0.09, 0.05, 0.19, 0.93, -0.78, glow, { kind: 'flat', glow: true, r: [0, 0, -0.35] }]),
      ...M([0.06, 0.06, 0.04, 0.26, 0.82, -0.765, glow, { kind: 'flat', glow: true }]),
      // zwei Bohrer, nach vorn immer schmaler, und dazwischen die Zange
      ...[[0.26, 0.3, -0.92], [0.21, 0.28, -1.16], [0.15, 0.26, -1.38], [0.08, 0.24, -1.58]].flatMap(([w, d, z], i) => M([w, w, d, 0.2, 0.7, z, i % 2 ? dark : metal, { kind: 'metal', front: [0.78, 0.78], r: [0, 0, i * 0.5] }])),
      ...M([0.07, 0.08, 0.28, 0.07, 0.62, -0.86, BONE, { kind: 'horn', front: [0.2, 0.3], r: [0, 0.2, 0] }]),
      ...M([0.045, 0.045, 0.5, 0.2, 1.1, -0.86, dark, { kind: 'horn', front: [0.4, 0.4], r: [0.5, -0.3, 0] }]),
    ],
  },
  tail: { at: [0, 0.84, 0.72], parts: [[0.52, 0.34, 0.26, 0, 0.8, 0.78, glow, { kind: 'crystal', glow: true, back: [0.5, 0.5], b: 0.05 }]] },
  legs: [-0.3, 0.08, 0.46].map((z, i) => ({
    at: [[-0.38, z], [0.38, z]],
    y: 0.68,
    fan: [0.55, 0, -0.55][i],
    up: [[0.16, 0.54, 0.17, -0.19, 0.82, 0, dark, { kind: 'metal', r: [0, 0, 0.95] }], [0.13, 0.96, 0.14, -0.49, 0.48, 0, c, { kind: 'metal', r: [0, 0, -0.24], bot: [0.2, 0.25] }]],
  })),
});

const gold = '#ffd24a';
export const MINE_MODELS = {
  digger: { stride: 5.2, model: [digger(), chief(digger(), { '#b0785a': '#8a6a78', '#7f5240': '#5c4452', '#5a5244': '#6a2f24', '#a08a4a': '#d8a83a', '#ffd87a': '#7dffe0', '#8a7a5a': '#3a3238' }, { body: scale(pads('#8d8a86', 1.05), 0.98), head: scale(crown(1.33, 0.13, gold, 0.9), 0.98) })] },
  bat: { stride: 5, model: [bat('#4a3c44', '#8a6f74', '#8f4a52', '#ffd23a'), bat('#6a1f2c', '#b06a6a', '#e0a050', '#7dfff0')] },
  miner: { stride: 3, emis: 0.42, model: [miner('#3f8f7a', '#1f5248', '#9affd8', '#d8fff0', '#b89a4a'), miner('#5a5aa0', '#2c2c5c', '#b8b8ff', '#fff0b0', '#8a2f3a')] },
  crawler: { stride: 6, model: [crawler('#5c6070', '#3c4050', '#7ac8f0', '#b8f4ff', '#ff5ad0'), crawler('#4a3c5a', '#2f2640', '#c86af0', '#ffb8ff', '#7dffb8')] },
  worm: { stride: 4, model: [worm('#8a6a5a', '#5c463c', '#a83a4a', '#ff9a3a'), worm('#5a5a68', '#3a3a48', '#6a2a8a', '#c65bff')] },
  borer: { stride: 6, model: [borer('#3a3648', '#221f2c', '#5affc0', '#a8a4b0'), borer('#6a1f34', '#3a1020', '#ffb02e', '#d8c48a')] },
};
