/**
 * Monster der Biome und der äußeren Regionen (Aufbau und Bausteine wie in MonsterModels.js). Die Anführer entstehen aus
 * demselben Modell mit anderen Farben und etwas Schmuck. Größe und Trefferfläche: Rules.mobBody.
 */
import { M, scale, biped, phantom, pads, sabre, IRON, RUST, LEATHER, DARK, BONE } from './MonsterModels.js';

// ------------------------------------------------------------------ Sumpf
const toad = (c, dark, belly, wart) => ({
  body: [
    [0.92, 0.46, 0.9, 0, 0.36, 0.14, c, { kind: 'skin', c2: belly, at: 0.72, pat: 'dots', pc: dark, top: [0.72, 0.74], b: 0.09 }],
    [0.78, 0.2, 0.5, 0, 0.2, -0.24, belly, { kind: 'skin', b: 0.07 }],
    ...M([0.3, 0.32, 0.56, 0.47, 0.24, 0.36, c, { kind: 'skin', pat: 'dots', pc: dark, top: [0.7, 0.75], b: 0.07 }]),
    ...M([0.26, 0.08, 0.42, 0.56, 0.05, 0.02, dark, { kind: 'skin', toes: 3 }]),
    ...M([0.17, 0.3, 0.19, 0.42, 0.18, -0.34, c, { kind: 'skin', b: 0.05 }]),
    ...M([0.24, 0.07, 0.26, 0.45, 0.04, -0.46, dark, { kind: 'skin', toes: 3 }]),
    ...[[-0.2, 0.62, 0.1, 0.13], [0.16, 0.63, 0.24, 0.11], [0.02, 0.62, 0.42, 0.14], [-0.28, 0.5, 0.42, 0.1], [0.3, 0.52, 0.02, 0.1]].map(([x, y, z, k]) => [k, k * 0.7, k, x, y, z, wart, { kind: 'skin', glow: true, top: [0.6, 0.6] }]),
  ],
  head: {
    at: [0, 0.46, -0.24],
    parts: [
      [0.78, 0.3, 0.46, 0, 0.5, -0.42, c, { kind: 'skin', pat: 'dots', pc: dark, front: [0.82, 0.8], top: [0.86, 0.86], b: 0.08 }],
      [0.74, 0.13, 0.42, 0, 0.32, -0.43, belly, { kind: 'skin', front: [0.84, 0.8], b: 0.05 }],
      [0.68, 0.035, 0.4, 0, 0.39, -0.45, '#4a1c1c', { kind: 'flat' }],
      ...M([0.2, 0.2, 0.2, 0.25, 0.68, -0.42, c, { kind: 'skin', b: 0.05 }]),
      ...M([0.14, 0.12, 0.03, 0.26, 0.69, -0.53, '#ffcf3a', { kind: 'flat', glow: true }]),
      ...M([0.11, 0.03, 0.02, 0.26, 0.69, -0.548, '#180c04', { kind: 'flat' }]),
      ...M([0.03, 0.03, 0.02, 0.07, 0.55, -0.655, '#22300e', { kind: 'flat' }]),
    ],
  },
  tail: { at: [0, 0.2, 0.5], parts: [] },
  legs: [],
});

const horror = () => {
  const V = '#5d6b2c',
    D = '#3c4720',
    m = biped({
      s: 1.55, b: 1.3, arm: 1.45, kind: 'fur', skin: V, skin2: D, cloth: '#4d5a28', pants: D, boots: '#4a3a26',
      torso: [
        [0.6, 0.2, 0.42, 0, 0.96, 0.03, '#6f7f34', { kind: 'fur', top: [0.75, 0.75] }],
        ...[-0.22, -0.1, 0.03, 0.16].map((x, i) => [0.07, 0.42 - (i % 2) * 0.12, 0.05, x, 0.66, -0.17, i % 2 ? '#7f9040' : '#475421', { kind: 'fur', bot: [0.3, 0.5] }]),
        ...M([0.09, 0.5, 0.06, 0.28, 0.62, 0.1, '#475421', { kind: 'fur', bot: [0.3, 0.5] }]),
        ...[[-0.2, 1.06, 0.02], [0.24, 1.05, 0.08]].map(([x, y, z]) => [0.03, 0.1, 0.03, x, y, z, '#e8dfc4', { kind: 'horn' }]),
        ...[[-0.2, 1.12, 0.02, 0.17], [0.24, 1.1, 0.08, 0.13]].map(([x, y, z, k]) => [k, 0.06, k, x, y, z, '#c2503a', { kind: 'skin', pat: 'dots', pc: '#f2e6c8', top: [0.5, 0.5] }]),
      ],
      head: [
        [0.36, 0.3, 0.32, 0, 1.08, -0.08, D, { kind: 'fur', top: [0.75, 0.8] }],
        [0.4, 0.12, 0.36, 0, 1.24, -0.06, '#6f7f34', { kind: 'fur', top: [0.6, 0.6] }],
        ...M([0.08, 0.06, 0.03, 0.08, 1.11, -0.245, '#d7ff5a', { kind: 'flat', glow: true, r: [0, 0, -0.25] }]),
        ...[-0.1, -0.035, 0.035, 0.1].map((x, i) => [0.045, 0.2 + (i % 3) * 0.05, 0.04, x, 0.93, -0.23, i % 2 ? V : '#7f9040', { kind: 'fur', bot: [0.3, 0.5] }]),
        ...M([0.035, 0.28, 0.035, 0.12, 1.38, -0.02, '#5a4128', { kind: 'horn', top: [0.3, 0.3], r: [0, 0, -0.45] }]),
        ...M([0.03, 0.15, 0.03, 0.22, 1.42, -0.02, '#5a4128', { kind: 'horn', top: [0.3, 0.3], r: [0, 0, 0.5] }]),
      ],
    });
  m.body.splice(2, 4);
  return m;
};

// ------------------------------------------------------------------ Wald, Nacht, Moor
/** Pilzling: kurzer Stiel mit Gesicht, darüber ein breiter Hut mit Tupfen */
const fungus = (cap, dark, spot, skin, skin2) => {
  const m = biped({
    s: 0.92, b: 1.25, arm: 0.95, skin, skin2, cloth: skin, pants: skin2, boots: skin2,
    torso: [
      [0.52, 0.07, 0.38, 0, 0.93, 0, '#fff6df', { kind: 'feather', bot: [0.86, 0.86] }],
      ...[[-0.13, 0.72], [0.1, 0.66], [0.02, 0.82]].map(([x, y]) => [0.07, 0.05, 0.02, x, y, -0.145, skin2, { kind: 'flat' }]),
    ],
    head: [
      [0.36, 0.24, 0.32, 0, 1.06, -0.02, skin, { kind: 'skin', eyes: true, es: 0.06, ey: 0.5, sclera: '#ffe9a0', iris: '#2a1010', brow: skin2 }],
      [0.13, 0.03, 0.02, 0, 0.985, -0.185, '#3a1c1c', { kind: 'flat' }],
      [0.72, 0.05, 0.72, 0, 1.16, 0, '#f3dfb8', { kind: 'feather' }],
      [0.9, 0.13, 0.9, 0, 1.23, 0, cap, { kind: 'skin', c2: dark, at: 0.8, top: [0.84, 0.84], b: 0.06 }],
      [0.68, 0.14, 0.68, 0, 1.35, 0, cap, { kind: 'skin', top: [0.55, 0.55], b: 0.06 }],
      ...[[-0.22, 1.32, -0.24, 0.12], [0.2, 1.31, -0.27, 0.09], [0.02, 1.41, -0.12, 0.13], [0.27, 1.32, 0.08, 0.13], [-0.25, 1.33, 0.14, 0.1], [0.06, 1.36, 0.26, 0.12]].map(([x, y, z, k]) => [k, 0.05, k, x, y, z, spot, { kind: 'skin', top: [0.7, 0.7] }]),
    ],
  });
  m.body.splice(2, 4);
  return m;
};

const claws = [-0.045, 0, 0.045].map((x) => [0.025, 0.05, 0.13, x, 0.39, -0.11, BONE, { kind: 'horn', front: [0.25, 0.3], r: [0.35, 0, 0] }]);
/** Werwolf: aufrecht, breite Schultern, Wolfskopf mit Mähne, zerrissene Hose */
const werewolf = () => {
  const F = '#5d5650',
    D = '#35302e',
    m = biped({
      s: 1.68, b: 1.28, arm: 1.4, kind: 'fur', skin: F, skin2: D, cloth: F, pants: '#4a4458', boots: D, right: claws, left: claws,
      torso: [
        [0.6, 0.2, 0.4, 0, 0.95, 0.04, D, { kind: 'fur', top: [0.75, 0.8] }],
        [0.3, 0.3, 0.05, 0, 0.78, -0.14, '#8d7f6c', { kind: 'fur', bot: [0.7, 1] }],
        ...[0.98, 0.84, 0.7].map((y, i) => [0.12, 0.2 - i * 0.03, 0.14, 0, y, 0.18, D, { kind: 'fur', top: [0.2, 0.3], r: [-0.6, 0, 0] }]),
        ...M([0.02, 0.2, 0.05, 0.13, 0.8, -0.165, '#8a2a22', { kind: 'flat', r: [0, 0, 0.35] }]),
      ],
      head: [
        [0.31, 0.28, 0.28, 0, 1.11, -0.08, F, { kind: 'fur', eyes: true, es: 0.05, ey: 0.44, sclera: '#ffd84a', iris: '#1a0c04', brow: D, top: [0.85, 0.9] }],
        [0.17, 0.11, 0.24, 0, 1.08, -0.3, F, { kind: 'fur', front: [0.8, 0.85] }],
        [0.13, 0.04, 0.19, 0, 1.015, -0.28, '#7a1f1c', { kind: 'skin' }],
        [0.15, 0.05, 0.21, 0, 0.975, -0.26, '#8d7f6c', { kind: 'fur', r: [-0.2, 0, 0] }],
        [0.075, 0.05, 0.04, 0, 1.125, -0.425, '#191210', { kind: 'flat' }],
        ...M([0.024, 0.07, 0.024, 0.06, 1.01, -0.39, '#fff6e0', { kind: 'horn', bot: [0.2, 0.2] }]),
        ...M([0.02, 0.05, 0.02, 0.055, 1.02, -0.32, '#fff6e0', { kind: 'horn', bot: [0.2, 0.2] }]),
        ...M([0.1, 0.2, 0.06, 0.12, 1.31, -0.03, D, { kind: 'fur', inner: '#a8705a', top: [0.12, 0.5], r: [-0.15, 0, -0.22] }]),
        ...M([0.08, 0.24, 0.16, 0.17, 1.03, 0.02, D, { kind: 'fur', bot: [0.25, 0.4], r: [0, 0, 0.18] }]),
      ],
    });
  m.tail = { at: [0, 0.95, 0.25], parts: scale([[0.12, 0.12, 0.3, 0, 0.5, 0.23, F, { kind: 'fur', r: [0.55, 0, 0] }], [0.17, 0.17, 0.34, 0, 0.35, 0.44, D, { kind: 'fur', r: [0.65, 0, 0], back: [0.3, 0.3] }]], 1.68) };
  m.body.splice(4, 2);
  return m;
};

const crook = [
  [0.05, 1.2, 0.05, 0, 0.62, -0.05, '#4a3524', { kind: 'horn' }],
  [0.045, 0.2, 0.045, -0.06, 1.28, -0.05, '#4a3524', { kind: 'horn', r: [0, 0, 0.5] }],
  [0.04, 0.16, 0.04, -0.03, 1.42, -0.05, '#5a4330', { kind: 'horn', r: [0, 0, -0.7] }],
  [0.12, 0.15, 0.12, 0.005, 1.27, -0.05, '#a6ff5a', { kind: 'crystal', glow: true, top: [0.5, 0.5], bot: [0.5, 0.5] }],
];
/** Hexe: bodenlanges Kleid, Umhang, krumme Nase und ein Spitzhut mit geknickter Spitze */
const witch = () => {
  const C = '#46325e',
    D = '#2c1f3e',
    S = '#94b060',
    S2 = '#6e8842',
    m = biped({
      s: 1.42, b: 0.98, arm: 0.95, skin: S, skin2: S2, cloth: C, pants: D, boots: '#241a18', right: crook,
      torso: [
        [0.52, 0.34, 0.44, 0, 0.36, 0.01, C, { kind: 'feather', c2: D, at: 0.75, top: [0.72, 0.72] }],
        [0.6, 0.14, 0.5, 0, 0.14, 0.01, D, { kind: 'feather', top: [0.88, 0.88] }],
        [0.48, 0.1, 0.34, 0, 0.94, 0.02, D, { kind: 'feather', top: [0.8, 0.8] }],
        [0.46, 0.76, 0.05, 0, 0.56, 0.19, D, { kind: 'feather', top: [0.8, 1], r: [-0.08, 0, 0] }],
        [0.05, 0.07, 0.04, 0, 0.87, -0.16, '#a6ff5a', { kind: 'crystal', glow: true }],
        ...M([0.09, 0.11, 0.07, 0.17, 0.55, -0.17, '#8a5a34', { kind: 'horn' }]),
      ],
      head: [
        [0.28, 0.27, 0.27, 0, 1.09, -0.03, S, { kind: 'skin', eyes: true, es: 0.05, ey: 0.42, sclera: '#fff2a0', iris: '#2a1040', brow: '#4c5f2c', bot: [0.7, 0.8] }],
        [0.06, 0.06, 0.17, 0, 1.05, -0.23, S2, { kind: 'skin', front: [0.45, 0.5], r: [0.35, 0, 0] }],
        [0.09, 0.08, 0.08, 0, 0.955, -0.13, S2, { kind: 'skin', bot: [0.5, 0.6], r: [-0.3, 0, 0] }],
        [0.12, 0.02, 0.02, 0, 1.0, -0.15, '#33401c', { kind: 'flat' }],
        ...M([0.09, 0.36, 0.12, 0.155, 0.98, 0.02, '#b9b4a6', { kind: 'fur', bot: [0.4, 0.5] }]),
        [0.26, 0.36, 0.07, 0, 0.98, 0.13, '#b9b4a6', { kind: 'fur', bot: [0.5, 0.6] }],
        [0.66, 0.045, 0.66, 0, 1.235, -0.01, D, { kind: 'feather' }],
        [0.33, 0.17, 0.33, 0, 1.33, 0, C, { kind: 'feather', top: [0.72, 0.72] }],
        [0.345, 0.05, 0.345, 0, 1.275, 0, '#c79a3a', { kind: 'flat' }],
        [0.22, 0.18, 0.22, 0, 1.48, 0.03, C, { kind: 'feather', top: [0.6, 0.6], r: [0.2, 0, 0] }],
        [0.12, 0.2, 0.12, 0, 1.6, 0.12, D, { kind: 'feather', top: [0.2, 0.2], r: [0.95, 0, 0] }],
      ],
    });
  m.body.splice(4, 2);
  return m;
};

// ------------------------------------------------------------------ Wüste, Savanne
const scorpion = (c, dark, sting) => ({
  body: [
    [0.62, 0.24, 0.52, 0, 0.36, -0.14, c, { kind: 'horn', front: [0.8, 0.8], top: [0.82, 0.86], b: 0.05 }],
    ...[0.16, 0.34, 0.5].map((z, i) => [0.58 - i * 0.09, 0.23 - i * 0.02, 0.17, 0, 0.36, z, i % 2 ? c : dark, { kind: 'horn', top: [0.8, 0.9], b: 0.04 }]),
    [0.4, 0.07, 0.36, 0, 0.5, -0.14, dark, { kind: 'horn', top: [0.7, 0.75] }],
  ],
  head: {
    at: [0, 0.36, -0.36],
    parts: [
      [0.4, 0.18, 0.18, 0, 0.36, -0.46, dark, { kind: 'horn', front: [0.8, 0.8] }],
      ...M([0.055, 0.055, 0.03, 0.07, 0.42, -0.555, '#ff5a2a', { kind: 'flat', glow: true }]),
      ...M([0.035, 0.035, 0.03, 0.14, 0.41, -0.545, '#ff5a2a', { kind: 'flat', glow: true }]),
      ...M([0.13, 0.12, 0.38, 0.36, 0.34, -0.56, c, { kind: 'horn', r: [0, -0.55, 0] }]),
      ...M([0.25, 0.19, 0.32, 0.44, 0.35, -0.86, c, { kind: 'horn', front: [0.75, 0.8], b: 0.05 }]),
      ...M([0.09, 0.13, 0.32, 0.53, 0.35, -1.12, dark, { kind: 'horn', front: [0.25, 0.4], r: [0, 0.2, 0] }]),
      ...M([0.08, 0.12, 0.27, 0.37, 0.35, -1.1, dark, { kind: 'horn', front: [0.25, 0.4], r: [0, -0.2, 0] }]),
    ],
  },
  tail: {
    at: [0, 0.4, 0.56],
    parts: [
      [0.23, 0.2, 0.27, 0, 0.46, 0.68, dark, { kind: 'horn', r: [-0.5, 0, 0] }],
      [0.21, 0.27, 0.2, 0, 0.68, 0.82, c, { kind: 'horn', r: [-0.15, 0, 0] }],
      [0.2, 0.27, 0.18, 0, 0.93, 0.8, dark, { kind: 'horn', r: [0.3, 0, 0] }],
      [0.18, 0.25, 0.17, 0, 1.13, 0.67, c, { kind: 'horn', r: [0.85, 0, 0] }],
      [0.2, 0.18, 0.25, 0, 1.21, 0.46, dark, { kind: 'horn', b: 0.05 }],
      [0.08, 0.09, 0.26, 0, 1.12, 0.26, sting, { kind: 'horn', glow: true, front: [0.15, 0.2], r: [-0.55, 0, 0] }],
    ],
  },
  legs: [-0.27, -0.1, 0.07, 0.24].map((z, i) => ({
    at: [[-0.24, z], [0.24, z]],
    y: 0.34,
    fan: [0.6, 0.2, -0.25, -0.7][i],
    up: [
      [0.08, 0.34, 0.09, -0.14, 0.42, 0, c, { kind: 'horn', r: [0, 0, 1.05] }],
      [0.06, 0.52, 0.07, -0.35, 0.25, 0, dark, { kind: 'horn', r: [0, 0, -0.3], bot: [0.3, 0.3] }],
    ],
  })),
});

const spear = [
  [0.045, 0.045, 1.5, 0, 0.42, -0.2, '#7a5636', { kind: 'horn' }],
  [0.04, 0.15, 0.34, 0, 0.42, -1.08, IRON, { kind: 'metal', front: [0.4, 0.1] }],
  [0.07, 0.08, 0.08, 0, 0.42, -0.88, '#b23a2a', { kind: 'feather' }],
];
const lizard = () => {
  const G = '#3f8f6a',
    L = '#d9c98a',
    m = biped({
      s: 1.32, b: 1.08, arm: 1.05, kind: 'scale', skin: G, skin2: '#2d6b50', cloth: '#a8552a', pants: '#2d6b50', boots: '#2d6b50', armor: '#c28a34', right: spear,
      left: [[0.06, 0.62, 0.46, 0.1, 0.5, -0.02, '#c28a34', { kind: 'metal', top: [1, 0.6], bot: [1, 0.5] }], [0.05, 0.24, 0.2, 0.14, 0.5, -0.02, '#a8552a', { kind: 'horn', top: [1, 0.4], bot: [1, 0.4] }]],
      torso: [
        [0.3, 0.32, 0.05, 0, 0.77, -0.14, L, { kind: 'scale' }],
        [0.42, 0.07, 0.31, 0, 0.93, 0, '#c28a34', { kind: 'metal' }],
        ...[0.92, 0.8, 0.68].map((y) => [0.05, 0.13, 0.14, 0, y, 0.18, '#e0632c', { kind: 'feather', back: [0.4, 0.3], r: [-0.5, 0, 0] }]),
      ],
      head: [
        [0.27, 0.25, 0.3, 0, 1.12, 0, G, { kind: 'scale', eyes: true, es: 0.055, ey: 0.36, sclera: '#ffd23a', iris: '#160c04', brow: '#235440', top: [0.82, 0.88] }],
        [0.2, 0.12, 0.3, 0, 1.08, -0.26, G, { kind: 'scale', front: [0.7, 0.7] }],
        [0.18, 0.055, 0.28, 0, 0.985, -0.24, L, { kind: 'scale', front: [0.7, 0.8] }],
        ...M([0.022, 0.05, 0.022, 0.07, 1.01, -0.34, BONE, { kind: 'horn', bot: [0.2, 0.2] }]),
        ...M([0.022, 0.05, 0.022, 0.08, 1.01, -0.22, BONE, { kind: 'horn', bot: [0.2, 0.2] }]),
        ...[-0.06, 0.06, 0.17].map((z, i) => [0.045, 0.24 - i * 0.04, 0.12, 0, 1.31 - i * 0.05, z, '#e0632c', { kind: 'feather', top: [0.4, 0.35], r: [-0.4, 0, 0] }]),
        ...M([0.03, 0.18, 0.14, 0.16, 1.12, 0.1, '#e0632c', { kind: 'feather', back: [0.4, 0.5], r: [0, 0.6, 0] }]),
      ],
    });
  m.tail = { at: [0, 0.72, 0.16], parts: scale([[0.2, 0.2, 0.36, 0, 0.5, 0.28, G, { kind: 'scale', r: [0.55, 0, 0] }], [0.15, 0.15, 0.4, 0, 0.32, 0.56, G, { kind: 'scale', r: [0.35, 0, 0] }], [0.1, 0.1, 0.38, 0, 0.23, 0.88, '#2d6b50', { kind: 'scale', back: [0.3, 0.3] }]], 1.32) };
  return m;
};

const bigAxe = [
  [0.06, 0.06, 1.1, 0, 0.42, -0.3, '#4d3320', { kind: 'horn' }],
  [0.05, 0.3, 0.24, 0, 0.6, -0.74, IRON, { kind: 'metal', top: [1, 1.6] }],
  [0.05, 0.3, 0.24, 0, 0.24, -0.74, IRON, { kind: 'metal', bot: [1, 1.6] }],
  [0.09, 0.14, 0.14, 0, 0.42, -0.74, RUST, { kind: 'metal' }],
];
const minotaur = () =>
  biped({
    s: 1.8, b: 1.36, arm: 1.45, kind: 'fur', skin: '#7a4a2c', skin2: '#5a3420', cloth: '#7a4a2c', pants: '#4a2a1a', boots: '#2a1c14', right: bigAxe,
    torso: [
      [0.5, 0.2, 0.36, 0, 0.94, 0.03, '#4a2a1a', { kind: 'fur', top: [0.8, 0.8] }],
      [0.36, 0.24, 0.05, 0, 0.82, -0.14, '#a06a44', { kind: 'fur' }],
      [0.07, 0.62, 0.32, 0.02, 0.78, 0, LEATHER, { kind: 'flat', r: [0, 0, 0.7] }],
      ...pads('#8a7a5a', 1.38),
    ],
    head: [
      [0.31, 0.3, 0.3, 0, 1.1, -0.06, '#7a4a2c', { kind: 'fur', eyes: true, es: 0.05, ey: 0.34, sclera: '#ff6a3a', iris: '#200804', brow: '#3a2012', top: [0.9, 0.9] }],
      [0.22, 0.17, 0.22, 0, 1.02, -0.27, '#a06a44', { kind: 'fur', front: [0.9, 0.85] }],
      ...M([0.045, 0.04, 0.02, 0.055, 1.05, -0.385, '#2a120a', { kind: 'flat' }]),
      [0.09, 0.02, 0.025, 0, 0.955, -0.39, '#e0b03a', { kind: 'metal' }],
      ...M([0.02, 0.06, 0.025, 0.045, 0.985, -0.39, '#e0b03a', { kind: 'metal' }]),
      [0.26, 0.12, 0.26, 0, 1.28, -0.02, '#4a2a1a', { kind: 'fur', top: [0.7, 0.7] }],
      ...M([0.24, 0.1, 0.1, 0.26, 1.24, -0.02, BONE, { kind: 'horn', r: [0, 0, 0.12] }]),
      ...M([0.09, 0.22, 0.09, 0.4, 1.36, -0.05, BONE, { kind: 'horn', top: [0.25, 0.25], r: [0.2, 0, 0.12] }]),
      ...M([0.16, 0.07, 0.09, 0.22, 1.12, 0.03, '#5a3420', { kind: 'fur', r: [0, 0, -0.3] }]),
    ],
  });

// ------------------------------------------------------------------ Schnee
const shard = [
  [0.05, 0.05, 0.22, 0, 0.42, -0.04, '#5a6a7a', { kind: 'flat' }],
  [0.1, 0.13, 0.5, 0, 0.42, -0.38, '#a6e6ff', { kind: 'crystal', glow: true, front: [0.15, 0.15] }],
  [0.07, 0.08, 0.2, 0, 0.5, -0.22, '#d8f6ff', { kind: 'crystal', front: [0.2, 0.2], r: [0.4, 0, 0] }],
];
const kobold = () =>
  biped({
    s: 0.98, b: 1.05, arm: 1.05, skin: '#7fb4d8', skin2: '#4f86b0', cloth: '#e9eef2', pants: '#8a9aa8', boots: '#c9b08a', right: shard,
    torso: [[0.48, 0.15, 0.36, 0, 0.94, 0, '#ffffff', { kind: 'wool', top: [0.85, 0.85] }], [0.44, 0.09, 0.32, 0, 0.6, 0, '#ffffff', { kind: 'wool' }]],
    head: [
      [0.34, 0.27, 0.3, 0, 1.12, -0.03, '#7fb4d8', { kind: 'skin', eyes: true, es: 0.064, ey: 0.42, sclera: '#eaffff', iris: '#0c3a6a', brow: '#35648c', bot: [0.86, 0.9] }],
      [0.08, 0.08, 0.14, 0, 1.08, -0.23, '#4f86b0', { kind: 'skin', front: [0.5, 0.5] }],
      [0.2, 0.04, 0.03, 0, 1.0, -0.185, '#1c3450', { kind: 'flat' }],
      ...[-0.05, 0.05].map((x) => [0.03, 0.045, 0.03, x, 1.0, -0.195, '#ffffff', { kind: 'horn', bot: [0.3, 0.3] }]),
      ...M([0.1, 0.27, 0.05, 0.26, 1.17, 0.01, '#7fb4d8', { kind: 'skin', inner: '#cfeaf6', top: [0.12, 0.5], r: [0, 0.2, -1.0] }]),
      ...[[-0.11, 0.2, 0.25], [0, 0.3, 0], [0.11, 0.2, -0.25]].map(([x, h, r]) => [0.09, h, 0.09, x, 1.26 + h / 3, 0.02, '#c4efff', { kind: 'crystal', glow: true, top: [0.15, 0.15], r: [-0.15, 0, r] }]),
    ],
  });

const iceClub = [
  [0.08, 0.08, 0.5, 0, 0.42, -0.14, '#6b5a48', { kind: 'horn' }],
  [0.24, 0.26, 0.5, 0, 0.42, -0.6, '#8fd2f2', { kind: 'crystal', back: [0.5, 0.5] }],
  ...M([0.1, 0.1, 0.22, 0.14, 0.46, -0.62, '#d8f6ff', { kind: 'crystal', front: [0.2, 0.2], r: [0, -0.9, 0] }]),
  [0.1, 0.24, 0.1, 0, 0.62, -0.66, '#d8f6ff', { kind: 'crystal', top: [0.2, 0.2] }],
];
const iceGiant = () =>
  biped({
    s: 2.25, b: 1.36, arm: 1.55, skin: '#a9cde0', skin2: '#7ba7c2', cloth: '#5d7488', pants: '#48596a', boots: '#e4ebf0', armor: '#d5dfe6', right: iceClub,
    torso: [
      [0.62, 0.17, 0.42, 0, 0.95, 0.02, '#f4f8fb', { kind: 'wool', top: [0.8, 0.8] }],
      [0.5, 0.62, 0.07, 0, 0.64, 0.19, '#dfe8ee', { kind: 'wool', bot: [0.8, 1] }],
      ...[[-0.3, 0.2], [-0.2, 0.28], [0.22, 0.26], [0.32, 0.18]].map(([x, h]) => [0.08, h, 0.09, x, 1.08, 0.06, '#8fdcff', { kind: 'crystal', glow: true, top: [0.15, 0.15], r: [-0.2, 0, -x] }]),
    ],
    head: [
      [0.29, 0.29, 0.28, 0, 1.11, -0.05, '#a9cde0', { kind: 'skin', eyes: true, es: 0.045, ey: 0.36, sclera: '#d8fbff', iris: '#1c6fd0', brow: '#f4f8fb', top: [0.88, 0.9] }],
      [0.07, 0.1, 0.09, 0, 1.07, -0.22, '#7ba7c2', { kind: 'skin', top: [0.6, 0.6] }],
      [0.3, 0.12, 0.12, 0, 0.98, -0.15, '#eaf4fa', { kind: 'wool' }],
      ...[-0.1, 0, 0.1].map((x, i) => [0.09, i === 1 ? 0.34 : 0.24, 0.07, x, i === 1 ? 0.83 : 0.87, -0.19, '#bfeaff', { kind: 'crystal', bot: [0.15, 0.3] }]),
      [0.32, 0.1, 0.31, 0, 1.26, -0.04, '#f4f8fb', { kind: 'wool', top: [0.8, 0.8] }],
      ...[-0.11, 0, 0.11].map((x, i) => [0.07, i === 1 ? 0.24 : 0.17, 0.07, x, 1.38, -0.04, '#8fdcff', { kind: 'crystal', glow: true, top: [0.1, 0.1], r: [0, 0, -x * 2] }]),
    ],
  });

// ------------------------------------------------------------------ Wald
const treant = () => {
  const B = '#6a4a2e',
    D = '#48301d',
    G = '#5f9a34',
    m = biped({
      s: 2.3, b: 1.2, arm: 1.4, kind: 'horn', skin: B, skin2: D, cloth: B, pants: D, boots: D,
      torso: [
        [0.46, 0.44, 0.34, 0, 0.76, 0, B, { kind: 'horn', top: [1.08, 1], bot: [0.8, 0.85] }],
        ...[-0.14, 0.02, 0.15].map((x, i) => [0.05, 0.36 - i * 0.05, 0.05, x, 0.74, -0.17, D, { kind: 'horn', r: [0, 0, (i - 1) * 0.12] }]),
        ...M([0.24, 0.17, 0.3, 0.32, 1.0, 0.02, G, { kind: 'feather', top: [0.7, 0.7], r: [0, 0, -0.25] }]),
        ...M([0.05, 0.3, 0.05, 0.36, 1.16, 0.06, D, { kind: 'horn', top: [0.3, 0.3], r: [0, 0, -0.5] }]),
        [0.1, 0.1, 0.05, -0.04, 0.84, -0.19, '#ffb03a', { kind: 'crystal', glow: true, r: [0, 0, 0.78] }],
        [0.24, 0.1, 0.05, 0.04, 0.6, -0.17, '#7fb04a', { kind: 'fur', bot: [0.7, 1] }],
      ],
      head: [
        [0.29, 0.34, 0.28, 0, 1.12, -0.04, B, { kind: 'horn', top: [0.9, 0.9] }],
        ...M([0.075, 0.05, 0.03, 0.07, 1.14, -0.185, '#ffcf4a', { kind: 'flat', glow: true, r: [0, 0, -0.3] }]),
        [0.28, 0.06, 0.07, 0, 1.2, -0.17, D, { kind: 'horn' }],
        [0.16, 0.05, 0.03, 0, 1.01, -0.185, '#20140a', { kind: 'flat' }],
        [0.06, 0.13, 0.12, 0, 1.08, -0.21, D, { kind: 'horn', front: [0.5, 0.6], r: [0.2, 0, 0] }],
        ...[-0.09, 0, 0.09].map((x, i) => [0.08, 0.2 + (i === 1 ? 0.08 : 0), 0.05, x, 0.88, -0.17, '#7fb04a', { kind: 'fur', bot: [0.3, 0.6] }]),
        // Krone: Äste, daran einzelne Laubballen in verschiedenen Höhen
        [0.16, 0.24, 0.16, 0, 1.38, 0, B, { kind: 'horn', top: [0.7, 0.7] }],
        ...M([0.07, 0.36, 0.07, 0.2, 1.38, 0.02, D, { kind: 'horn', top: [0.6, 0.6], r: [0, 0, -0.85] }]),
        ...M([0.3, 0.24, 0.32, 0.36, 1.52, 0.02, G, { kind: 'feather', top: [0.75, 0.75], bot: [0.8, 0.8], b: 0.07 }]),
        [0.4, 0.3, 0.38, -0.05, 1.62, 0.06, '#6faa3a', { kind: 'feather', top: [0.7, 0.7], bot: [0.8, 0.8], b: 0.08 }],
        [0.28, 0.22, 0.26, 0.15, 1.7, -0.08, '#86c24c', { kind: 'feather', top: [0.7, 0.7], bot: [0.8, 0.8], b: 0.07 }],
        [0.3, 0.2, 0.22, -0.1, 1.45, -0.18, '#86c24c', { kind: 'feather', top: [0.75, 0.75], bot: [0.7, 0.7], b: 0.06 }],
        [0.34, 0.26, 0.24, 0.02, 1.44, 0.22, G, { kind: 'feather', top: [0.75, 0.75], bot: [0.7, 0.7], b: 0.07 }],
      ],
    });
  m.body.splice(2, 4);
  return m;
};

const knife = [
  [0.05, 0.05, 0.16, 0, 0.42, -0.02, DARK, { kind: 'flat' }],
  [0.13, 0.04, 0.03, 0, 0.42, -0.11, RUST, { kind: 'metal' }],
  [0.03, 0.08, 0.3, 0, 0.42, -0.27, IRON, { kind: 'metal', front: [0.5, 0.2] }],
];
const bandit = () =>
  biped({
    s: 1.2, b: 1.02, skin: '#c99a72', skin2: '#6a4a34', cloth: '#4f3f34', pants: '#3b3a40', boots: '#33261d', armor: '#6e5238', right: sabre, left: knife,
    torso: [
      [0.07, 0.56, 0.32, 0.02, 0.76, 0, LEATHER, { kind: 'flat', r: [0, 0, 0.7] }],
      [0.44, 0.13, 0.34, 0, 0.95, 0.01, '#8a2f28', { kind: 'fur', top: [0.75, 0.75] }],
      [0.4, 0.64, 0.05, 0, 0.62, 0.17, '#6e2620', { kind: 'fur', bot: [0.85, 1] }],
      ...[-0.1, 0.0, 0.1].map((x) => [0.04, 0.1, 0.04, x - 0.02, 0.76 + x * 0.8, -0.17, IRON, { kind: 'metal', bot: [0.4, 0.4] }]),
    ],
    head: [
      [0.27, 0.27, 0.26, 0, 1.12, -0.03, '#c99a72', { kind: 'skin', eyes: true, es: 0.05, ey: 0.42, sclera: '#f4efe2', iris: '#3a2412', brow: '#2a1a10' }],
      [0.285, 0.12, 0.275, 0, 1.04, -0.035, '#8a2f28', { kind: 'fur' }],
      [0.33, 0.14, 0.33, 0, 1.25, 0.0, '#4f3f34', { kind: 'fur', top: [0.75, 0.75] }],
      ...M([0.05, 0.27, 0.27, 0.155, 1.12, 0.02, '#4f3f34', { kind: 'fur' }]),
      [0.33, 0.3, 0.07, 0, 1.12, 0.13, '#4f3f34', { kind: 'fur' }],
      [0.14, 0.16, 0.12, 0, 1.3, 0.16, '#4f3f34', { kind: 'fur', top: [0.3, 0.3], r: [-0.7, 0, 0] }],
    ],
  });

// ------------------------------------------------------------------ äußere Regionen
const greatsword = [
  [0.05, 0.05, 0.34, 0, 0.42, 0, '#2a1c3a', { kind: 'flat' }],
  [0.34, 0.07, 0.07, 0, 0.42, -0.2, '#4a4658', { kind: 'metal' }],
  [0.045, 0.17, 0.92, 0, 0.42, -0.7, '#5d586e', { kind: 'metal', front: [0.5, 0.35] }],
  [0.052, 0.04, 0.76, 0, 0.42, -0.62, '#b06cff', { kind: 'flat', glow: true }],
];
const knight = () => {
  const A = '#3a3848',
    B = '#262433',
    P = '#b06cff';
  return biped({
    s: 1.5, b: 1.18, arm: 1.3, kind: 'metal', skin: A, skin2: B, cloth: A, pants: B, boots: '#1c1a26', armor: '#4c485e', right: greatsword,
    torso: [
      [0.44, 0.26, 0.33, 0, 0.84, -0.01, '#4c485e', { kind: 'metal', bot: [0.85, 0.9] }],
      [0.05, 0.2, 0.03, 0, 0.84, -0.185, P, { kind: 'flat', glow: true }],
      ...M([0.13, 0.03, 0.03, 0.08, 0.89, -0.18, P, { kind: 'flat', glow: true, r: [0, 0, 0.5] }]),
      ...pads('#4c485e', 1.24),
      [0.46, 0.72, 0.05, 0, 0.6, 0.18, '#3a1450', { kind: 'fur', bot: [1.1, 1], r: [-0.08, 0, 0] }],
    ],
    head: [
      [0.28, 0.32, 0.3, 0, 1.13, -0.02, A, { kind: 'metal', top: [0.8, 0.85] }],
      [0.22, 0.045, 0.03, 0, 1.15, -0.18, P, { kind: 'flat', glow: true }],
      [0.05, 0.25, 0.05, 0, 1.08, -0.17, '#4c485e', { kind: 'metal' }],
      [0.24, 0.1, 0.06, 0, 1.01, -0.16, '#4c485e', { kind: 'metal', bot: [0.6, 1] }],
      [0.05, 0.14, 0.32, 0, 1.33, 0.02, '#4c485e', { kind: 'metal', back: [1, 0.5] }],
      ...M([0.07, 0.22, 0.08, 0.17, 1.28, -0.02, '#1c1a26', { kind: 'horn', r: [0, 0, -0.8] }]),
      ...M([0.055, 0.22, 0.06, 0.25, 1.43, -0.03, '#1c1a26', { kind: 'horn', top: [0.15, 0.15], r: [0, 0, 0.12] }]),
    ],
  });
};

const flame = () => {
  const m = phantom('#ff7a1c', '#b32c08', '#ffd84a', '#fffbe0');
  m.head.parts = [
    [0.34, 0.36, 0.34, 0, 1.58, 0, '#e8500e', { kind: 'feather', c2: '#ffb02e', at: 0.6, top: [0.7, 0.75] }],
    ...M([0.08, 0.06, 0.02, 0.075, 1.6, -0.18, '#fffbe0', { kind: 'flat', glow: true, r: [0, 0, -0.35] }]),
    [0.16, 0.07, 0.02, 0, 1.48, -0.178, '#fff0a0', { kind: 'flat', glow: true }],
    ...[[0, 0.42, 0, 0], [-0.13, 0.3, 0.04, 0.35], [0.13, 0.32, 0.04, -0.35], [-0.05, 0.26, 0.13, 0.15], [0.07, 0.24, -0.09, -0.1]].map(([x, h, z, r], i) => [0.16, h, 0.15, x, 1.74 + h / 3, z, i % 2 ? '#ffd84a' : '#ff8a1e', { kind: 'feather', glow: true, top: [0.1, 0.1], r: [-0.1, 0, r] }]),
  ];
  // Flammen statt Tuch: glatte, züngelnde Oberfläche
  for (const l of [m.body, m.head.parts, m.tail.parts, ...m.legs.flatMap((l) => [l.up, l.low || []])]) for (const p of l) if (p[7]?.kind === 'feather') p[7] = { ...p[7], kind: 'fur' };
  m.body.push([0.2, 0.24, 0.05, 0, 1.12, -0.18, '#fff0a0', { kind: 'crystal', glow: true, top: [0.4, 1], bot: [0.3, 1] }]);
  return m;
};

const hellblade = [
  [0.06, 0.06, 0.36, 0, 0.42, 0, DARK, { kind: 'flat' }],
  [0.3, 0.09, 0.08, 0, 0.42, -0.21, '#2a1c1c', { kind: 'horn' }],
  [0.05, 0.22, 0.44, 0, 0.42, -0.46, '#33262a', { kind: 'metal' }],
  [0.05, 0.28, 0.4, 0, 0.45, -0.84, '#33262a', { kind: 'metal', front: [0.4, 0.15] }],
  [0.056, 0.07, 0.72, 0, 0.36, -0.62, '#ff7a1c', { kind: 'flat', glow: true }],
];
const demon = () => {
  const R = '#a82a20',
    D = '#6d1512';
  return biped({
    s: 2.15, b: 1.3, arm: 1.45, skin: R, skin2: D, cloth: R, pants: '#2a1a1c', boots: '#1c1214', armor: '#3a2a2c', right: hellblade,
    torso: [
      ...M([0.2, 0.16, 0.05, 0.11, 0.86, -0.15, '#c23a2a', { kind: 'skin', b: 0.03 }]),
      ...[[-0.06, 0.74, 0.5], [0.05, 0.68, -0.4], [0.0, 0.8, 0.1]].map(([x, y, r]) => [0.022, 0.14, 0.03, x, y, -0.165, '#ffb02e', { kind: 'flat', glow: true, r: [0, 0, r] }]),
      ...pads('#3a2a2c', 1.36),
      // Flügel: Knochen oben, darunter gespannte Haut
      ...M([0.08, 0.68, 0.08, 0.4, 1.16, 0.26, D, { kind: 'horn', r: [0, 0, -0.7] }]),
      ...M([0.07, 0.7, 0.07, 0.75, 1.11, 0.26, D, { kind: 'horn', bot: [0.3, 0.3], r: [0, 0, 0.38] }]),
      ...M([0.09, 0.14, 0.08, 0.62, 1.47, 0.26, BONE, { kind: 'horn', top: [0.2, 0.2] }]),
      ...M([0.62, 0.6, 0.025, 0.53, 1.09, 0.265, '#8a231c', { kind: 'skin', top: [0.2, 1], r: [0, 0, -0.08] }]),
      ...[[0.3, 0.2], [0.5, 0.28], [0.7, 0.2]].flatMap(([x, h]) => M([0.2, h, 0.025, x, 0.8 - h / 2 + 0.03 * (x > 0.6), 0.265, '#8a231c', { kind: 'skin', bot: [0.15, 1] }])),
    ],
    head: [
      [0.28, 0.29, 0.28, 0, 1.11, -0.05, R, { kind: 'skin', top: [0.86, 0.9] }],
      ...M([0.075, 0.04, 0.03, 0.07, 1.13, -0.195, '#ffd23a', { kind: 'flat', glow: true, r: [0, 0, -0.35] }]),
      [0.28, 0.055, 0.07, 0, 1.18, -0.18, D, { kind: 'skin' }],
      [0.24, 0.11, 0.1, 0, 0.99, -0.16, D, { kind: 'skin', bot: [0.75, 0.9] }],
      [0.17, 0.03, 0.03, 0, 1.03, -0.21, '#ffb02e', { kind: 'flat', glow: true }],
      ...M([0.025, 0.06, 0.025, 0.06, 1.025, -0.225, BONE, { kind: 'horn', bot: [0.2, 0.2] }]),
      ...M([0.1, 0.16, 0.1, 0.14, 1.27, -0.06, '#2a1c1c', { kind: 'horn', r: [0.3, 0, -0.7] }]),
      ...M([0.085, 0.24, 0.085, 0.25, 1.4, -0.12, '#2a1c1c', { kind: 'horn', r: [0.35, 0, -0.15] }]),
      ...M([0.06, 0.18, 0.06, 0.24, 1.57, -0.19, '#4a3434', { kind: 'horn', top: [0.15, 0.15], r: [0.35, 0, 0.45] }]),
    ],
  });
};

/** Anführer: Farben tauschen, Schmuck ergänzen (head/body in Metern des fertigen Modells) */
export function chief(m, colors, { head = [], body = [] } = {}) {
  const c = (v) => colors[v] || v,
    dye = (l) => l.map((p) => [...p.slice(0, 6), c(p[6]), { ...p[7], ...(p[7]?.c2 ? { c2: c(p[7].c2) } : {}), ...(p[7]?.pc ? { pc: c(p[7].pc) } : {}), ...(p[7]?.sclera ? { sclera: c(p[7].sclera) } : {}) }]);
  return {
    ...m,
    body: [...dye(m.body), ...body],
    head: { ...m.head, parts: [...dye(m.head.parts), ...head] },
    tail: { ...m.tail, parts: dye(m.tail.parts) },
    legs: m.legs.map((l) => ({ ...l, up: dye(l.up), ...(l.low ? { low: dye(l.low) } : {}) })),
  };
}
/** Krone aus Zacken um den Kopf; y: Höhe, w: halbe Breite */
export const crown = (y, w, c, s = 1) => [[0, -w], [-w, 0], [w, 0], [0, w], [-w * 0.75, -w * 0.75], [w * 0.75, -w * 0.75]].map(([x, z], i) => [0.06 * s, (i < 1 ? 0.24 : 0.16) * s, 0.05 * s, x * s, y * s, z * s, c, { kind: 'metal', top: [0.2, 0.5] }]);

const LEADERS = {
  toad: () => toad('#7a5aa8', '#4c3474', '#d8c0e8', '#ff9a3a'),
  fungus: () => {
    const m = fungus('#7b3fb0', '#52247c', '#ffe07a', '#e6d9ee', '#a78fbe');
    return { ...m, head: { ...m.head, parts: [...m.head.parts, ...scale(crown(1.44, 0.17, '#ffd24a'), 0.92)] } };
  },
  werewolf: () => chief(werewolf(), { '#5d5650': '#c9c6c2', '#35302e': '#77747a', '#8d7f6c': '#efe9df', '#4a4458': '#5a1f24', '#ffd84a': '#ff5a4a' }, { body: scale(pads('#6a5a4a', 1.3), 1.68) }),
  witch: () => chief(witch(), { '#46325e': '#6a1f3a', '#2c1f3e': '#2a0f1c', '#94b060': '#b7a7c8', '#6e8842': '#8a78a0', '#a6ff5a': '#ff5ad0', '#b9b4a6': '#e9e4f0' }, { body: scale(pads('#8a7a5a', 0.95, false), 1.42) }),
  bandit: () => chief(bandit(), { '#4f3f34': '#2f2a3c', '#8a2f28': '#c79a3a', '#6e2620': '#6a2a8a', '#6e5238': '#8a7a5a' }, { body: scale(pads('#8a7a5a', 1.15), 1.2), head: scale([[0.05, 0.3, 0.09, 0.15, 1.42, 0.06, '#e8e0c8', { kind: 'feather', top: [0.3, 0.4], r: [-0.4, 0, -0.35] }]], 1.2) }),
  kobold: () => chief(kobold(), { '#7fb4d8': '#8f9be0', '#4f86b0': '#5a62b0', '#e9eef2': '#3f4a78', '#c4efff': '#e0b8ff', '#a6e6ff': '#d49aff', '#8a9aa8': '#4a5488' }, { body: [[0.12, 0.14, 0.06, 0, 0.8, -0.17, '#d49aff', { kind: 'crystal', glow: true }]] }),
  scorpion: () => scorpion('#8f2f2c', '#4a1a1e', '#ffb02e'),
  horror: () => chief(horror(), { '#5d6b2c': '#5a4a6b', '#3c4720': '#33283f', '#6f7f34': '#7a5f8f', '#7f9040': '#8a6fa0', '#475421': '#43324f', '#4d5a28': '#4f3f60', '#d7ff5a': '#ff8a5a' }, { head: scale([[0.05, 0.34, 0.05, 0, 1.44, -0.02, '#5a4128', { kind: 'horn', top: [0.3, 0.3] }]], 1.55) }),
  lizard: () => chief(lizard(), { '#3f8f6a': '#8f3f5a', '#2d6b50': '#5f2a40', '#e0632c': '#ffd24a', '#a8552a': '#3a3a68', '#235440': '#4a1c2c' }, { body: scale(pads('#c28a34', 1.2), 1.32) }),
  minotaur: () => chief(minotaur(), { '#7a4a2c': '#3a3540', '#5a3420': '#28242c', '#4a2a1a': '#1c1a20', '#a06a44': '#6a6070', '#8a7a5a': '#a8322a', '#3a2012': '#141216' }, { head: scale(M([0.11, 0.06, 0.12, 0.3, 1.24, -0.02, '#e0b03a', { kind: 'metal', r: [0, 0, 0.12] }]), 1.8) }),
  treant: () => chief(treant(), { '#5f9a34': '#c8692a', '#6faa3a': '#d98a2e', '#86c24c': '#e8b03a', '#7fb04a': '#b86a2a', '#6a4a2e': '#5c4c48', '#48301d': '#3a2e2c', '#ffcf4a': '#8affb0', '#ffb03a': '#8affb0' }),
  icegiant: () => chief(iceGiant(), { '#a9cde0': '#8fa6d8', '#7ba7c2': '#6478b0', '#5d7488': '#3a3560', '#48596a': '#2c2a4c', '#8fdcff': '#c09aff', '#8fd2f2': '#b08af0', '#bfeaff': '#dcc4ff', '#d5dfe6': '#c8a24a' }),
  knight: () => chief(knight(), { '#b06cff': '#ff4a5a', '#3a1450': '#6a0f1a', '#4c485e': '#5e4a50', '#3a3848': '#40343c', '#262433': '#2a2026' }, { head: scale(crown(1.33, 0.14, '#c8a24a'), 1.5) }),
  flame: () => chief(flame(), { '#ff7a1c': '#2f8aff', '#b32c08': '#1438a8', '#ffd84a': '#8fe8ff', '#e8500e': '#1f5ae0', '#ffb02e': '#6fd0ff', '#ff8a1e': '#3fa0ff', '#fff0a0': '#e0ffff' }),
  demon: () => chief(demon(), { '#a82a20': '#3d3546', '#6d1512': '#231f2b', '#c23a2a': '#4d4459', '#8a231c': '#5a1f6a', '#ffb02e': '#c65bff', '#ffd23a': '#e79bff', '#ff7a1c': '#c65bff' }, { head: scale(crown(1.3, 0.12, '#c8a24a'), 2.15) }),
};

export const WILD_MODELS = Object.fromEntries(
  Object.entries({
    toad: { stride: 5, make: () => toad('#6f8f3a', '#46611f', '#d8d08e', '#b6e84a') },
    fungus: { stride: 5.4, make: () => fungus('#c8452e', '#8f2a1c', '#fff2dc', '#ecdcb8', '#b89a6c') },
    werewolf: { stride: 4, make: werewolf },
    witch: { stride: 4, make: witch },
    horror: { stride: 3.6, make: horror },
    scorpion: { stride: 6, make: () => scorpion('#c08a42', '#6e4522', '#b6ff4a') },
    lizard: { stride: 4.4, make: lizard },
    minotaur: { stride: 3.3, make: minotaur },
    kobold: { stride: 5.2, make: kobold },
    icegiant: { stride: 2.7, make: iceGiant },
    treant: { stride: 2.6, make: treant },
    bandit: { stride: 4.8, make: bandit },
    knight: { stride: 3.8, make: knight },
    flame: { stride: 3, emis: 0.75, make: flame },
    demon: { stride: 2.8, make: demon },
  }).map(([k, { make, ...o }]) => [k, { ...o, model: [make(), LEADERS[k]()] }]),
);
