/** Tiere und Volk der Tiefe im selben handgemalten Stil wie alle anderen Tiere (Teile: siehe AnimalPaint.js, Kopf zeigt nach -z) */
const M = (p) => {
  const o = p[7],
    r = o?.r && [o.r[0], -o.r[1], -o.r[2]];
  return [p, [p[0], p[1], p[2], -p[3], p[4], p[5], p[6], r ? { ...o, r } : o]];
};
const stub = (at, w, y, c, fc) => ({ at, y, up: [[w, y, w, 0, y / 2, 0, c, { kind: 'skin', bot: [0.8, 0.8] }], [w * 1.5, 0.03, w * 1.7, 0, 0.015, -w * 0.3, fc, { kind: 'flat', toes: 3 }]] });

/** Kristallkrabbe: trägt einen Garten aus Kristallen auf dem Panzer */
const crab = (shell, dark, gem, gem2) => ({
  body: [
    [0.62, 0.1, 0.44, 0, 0.2, 0, dark, { kind: 'flat' }],
    [0.74, 0.2, 0.54, 0, 0.31, 0.01, shell, { kind: 'rock', top: [0.78, 0.76], b: 0.05 }],
    [0.5, 0.1, 0.36, 0, 0.44, 0.02, shell, { kind: 'rock', top: [0.7, 0.7], b: 0.04 }],
    [0.13, 0.34, 0.13, 0.02, 0.62, 0.04, gem, { kind: 'crystal', top: [0.3, 0.3], r: [0.1, 0.3, 0.05], glow: true }],
    [0.1, 0.24, 0.1, -0.16, 0.54, 0.09, gem2, { kind: 'crystal', top: [0.3, 0.3], r: [0.2, 0.6, 0.4], glow: true }],
    [0.1, 0.26, 0.1, 0.19, 0.54, 0.02, gem2, { kind: 'crystal', top: [0.3, 0.3], r: [-0.1, 0.2, -0.42], glow: true }],
    [0.07, 0.16, 0.07, -0.05, 0.53, -0.12, gem, { kind: 'crystal', top: [0.3, 0.3], r: [-0.35, 0.1, 0.1] }],
    // Scheren
    ...M([0.1, 0.1, 0.26, 0.36, 0.25, -0.3, dark, { kind: 'rock', r: [0, 0.35, 0] }]),
    ...M([0.17, 0.15, 0.22, 0.3, 0.27, -0.5, shell, { kind: 'rock', front: [0.6, 0.7], r: [0, 0.3, 0], b: 0.04 }]),
    ...M([0.05, 0.06, 0.16, 0.31, 0.3, -0.66, gem, { kind: 'crystal', front: [0.3, 0.4], r: [0, 0.55, 0] }]),
    ...M([0.04, 0.05, 0.14, 0.22, 0.25, -0.65, shell, { kind: 'rock', front: [0.3, 0.4], r: [0, -0.1, 0] }]),
  ],
  head: {
    at: [0, 0.34, -0.24],
    parts: [
      [0.3, 0.13, 0.1, 0, 0.3, -0.28, shell, { kind: 'rock', mouth: true, b: 0.03 }],
      ...M([0.035, 0.13, 0.035, 0.09, 0.41, -0.27, dark, { kind: 'flat', r: [0.15, 0, -0.12] }]),
      ...M([0.1, 0.1, 0.1, 0.1, 0.5, -0.28, '#1a1c2c', { eyes: true, es: 0.045, kind: 'flat', b: 0.03 }]),
    ],
  },
  tail: { at: [0, 0.22, 0.24], parts: [[0.22, 0.08, 0.1, 0, 0.22, 0.27, dark, { kind: 'flat', back: [0.6, 0.6] }]] },
  legs: [-0.14, 0.02, 0.18].map((z) => ({
    at: [[-0.4, z], [0.4, z]], y: 0.27,
    up: [[0.07, 0.29, 0.07, 0, 0.14, 0, dark, { kind: 'rock', bot: [0.35, 0.35] }], [0.1, 0.09, 0.09, 0, 0.27, 0, shell, { kind: 'rock' }]],
  })),
});

export const DEEP_MODELS = {
  crab: crab('#6f7fb0', '#454c74', '#8fe6ff', '#c9a4ff'),
  crab_ice: crab('#a9c6d8', '#6f8ea6', '#e8fbff', '#8fd0ff'),
  // Blinder Höhlenmolch: blass, mit roten Kiemenbüscheln
  newt: {
    body: [
      [0.2, 0.15, 0.62, 0, 0.15, 0.02, '#f0d2cc', { kind: 'skin', c2: '#fff0ea', at: 0.62, sec: [[0.8, 0.85], [1.05, 1.05], [0.95, 0.95], [1.08, 1.05], [0.75, 0.75]], pat: 'dots', pc: '#e2a9a4' }],
      [0.03, 0.07, 0.46, 0, 0.245, 0.06, '#e79a9a', { kind: 'skin', top: [0.4, 0.8] }],
    ],
    head: {
      at: [0, 0.16, -0.28],
      parts: [
        [0.25, 0.14, 0.24, 0, 0.17, -0.38, '#f0d2cc', { kind: 'skin', front: [0.7, 0.75], mouth: true, b: 0.04 }],
        ...M([0.03, 0.03, 0.02, 0.08, 0.215, -0.47, '#8a5a60', { kind: 'flat' }]),
        ...M([0.2, 0.05, 0.05, 0.19, 0.24, -0.29, '#e2566a', { kind: 'feather', r: [0, -0.4, 0.5], top: [0.5, 0.5] }]),
        ...M([0.19, 0.045, 0.045, 0.2, 0.17, -0.27, '#ee7484', { kind: 'feather', r: [0, -0.5, 0.05], top: [0.5, 0.5] }]),
        ...M([0.15, 0.04, 0.04, 0.17, 0.11, -0.27, '#e2566a', { kind: 'feather', r: [0, -0.4, -0.35], top: [0.5, 0.5] }]),
      ],
    },
    tail: { at: [0, 0.15, 0.3], parts: [[0.1, 0.13, 0.26, 0, 0.15, 0.42, '#f0d2cc', { kind: 'skin', back: [0.6, 0.9] }], [0.045, 0.15, 0.3, 0, 0.155, 0.66, '#eebfbc', { kind: 'skin', back: [0.4, 0.3] }]] },
    legs: [stub([[-0.13, -0.18], [0.13, -0.18]], 0.055, 0.11, '#ecc6c0', '#e2a9a4'), stub([[-0.13, 0.22], [0.13, 0.22]], 0.06, 0.11, '#ecc6c0', '#e2a9a4')],
  },
  // Lavaschnecke: Haus aus erstarrter Lava mit glühenden Rissen
  snail: {
    body: [
      [0.3, 0.11, 0.84, 0, 0.06, 0.02, '#c8562a', { kind: 'skin', c2: '#ffb04a', at: 0.55, front: [0.8, 0.9], back: [0.35, 0.4], b: 0.03 }],
      [0.4, 0.44, 0.48, 0, 0.35, 0.12, '#3a2f31', { kind: 'rock', c2: '#59393a', top: [0.72, 0.74], b: 0.08 }],
      [0.44, 0.27, 0.29, 0, 0.36, 0.11, '#4b3a3a', { kind: 'rock', b: 0.07 }],
      ...M([0.03, 0.2, 0.2, 0.225, 0.36, 0.11, '#ff8a2e', { kind: 'flat', glow: true, b: 0.03 }]),
      ...M([0.035, 0.1, 0.1, 0.235, 0.36, 0.11, '#3a2f31', { kind: 'rock' }]),
      [0.3, 0.04, 0.05, 0, 0.585, 0.06, '#ff8a2e', { kind: 'flat', glow: true }],
      [0.26, 0.04, 0.05, 0, 0.56, 0.22, '#ffb04a', { kind: 'flat', glow: true }],
    ],
    head: {
      at: [0, 0.12, -0.34],
      parts: [
        [0.24, 0.24, 0.2, 0, 0.18, -0.4, '#d8642f', { kind: 'skin', c2: '#ffb04a', at: 0.7, mouth: true, top: [0.85, 0.85], b: 0.05 }],
        ...M([0.04, 0.2, 0.04, 0.07, 0.36, -0.42, '#d8642f', { kind: 'skin', r: [0.2, 0, -0.2] }]),
        ...M([0.09, 0.09, 0.09, 0.09, 0.48, -0.45, '#fff2d0', { eyes: true, es: 0.045, kind: 'flat', b: 0.03 }]),
      ],
    },
    tail: { at: [0, 0.05, 0.4], parts: [[0.12, 0.05, 0.16, 0, 0.04, 0.48, '#c8562a', { kind: 'skin', back: [0.3, 0.4] }]] },
    legs: [],
  },
  // Glimmkäfer: kleiner Leuchthintern
  beetle: {
    body: [
      [0.22, 0.13, 0.22, 0, 0.14, -0.04, '#2f3d4c', { kind: 'flat', top: [0.8, 0.8], b: 0.04 }],
      ...M([0.13, 0.15, 0.26, 0.065, 0.17, 0.1, '#3b5a5e', { kind: 'flat', top: [0.7, 0.8], back: [0.75, 0.7], pat: 'dots', pc: '#8ff0d0', b: 0.04 }]),
      [0.17, 0.12, 0.14, 0, 0.13, 0.24, '#a8ff9a', { kind: 'flat', glow: true, back: [0.6, 0.6], b: 0.04 }],
    ],
    head: { at: [0, 0.14, -0.14], parts: [[0.16, 0.12, 0.12, 0, 0.14, -0.2, '#2f3d4c', { eyes: true, es: 0.04, kind: 'flat', b: 0.03 }], ...M([0.015, 0.015, 0.14, 0.05, 0.23, -0.28, '#2f3d4c', { kind: 'flat', r: [0.5, -0.4, 0] }])] },
    tail: { at: [0, 0.1, 0.3], parts: [[0.05, 0.05, 0.05, 0, 0.12, 0.31, '#d8ffc0', { kind: 'flat', glow: true }]] },
    legs: [-0.08, 0.03, 0.14].map((z) => ({ at: [[-0.13, z], [0.13, z]], y: 0.12, up: [[0.025, 0.12, 0.025, 0, 0.06, 0, '#22303a', { kind: 'flat' }]] })),
  },
  // Leuchtmotte
  moth: {
    body: [
      [0.07, 0.07, 0.2, 0, 0, 0.02, '#e8e0f4', { kind: 'fur', back: [0.6, 0.6] }],
      [0.09, 0.09, 0.09, 0, 0.01, -0.11, '#f6f0ff', { kind: 'fur', eyes: true, es: 0.03, b: 0.02 }],
      ...M([0.012, 0.012, 0.11, 0.03, 0.07, -0.17, '#c9b8f0', { kind: 'flat', r: [0.6, -0.5, 0] }]),
    ],
    wing: { at: [0.03, 0.02, 0], parts: [[0.2, 0.012, 0.17, 0.13, 0.02, -0.03, '#b9a4ff', { kind: 'flat', glow: true, pat: 'dots', pc: '#fff6c8' }], [0.13, 0.012, 0.12, 0.1, 0.015, 0.1, '#8fe6ff', { kind: 'flat', glow: true }]] },
  },
};

/** Tiefenvolk: klein, große Augen, Kapuzenmantel und Laterne */
const folk = (robe, dark, trim, skin, hat) => ({
  body: [
    [0.44, 0.34, 0.34, 0, 0.32, 0, robe, { kind: 'wool', sl: 0.06, top: [0.86, 0.86], bot: [1.12, 1.12], b: 0.05 }],
    [0.4, 0.3, 0.3, 0, 0.6, 0, robe, { kind: 'wool', sl: 0.06, top: [0.84, 0.86], b: 0.05 }],
    [0.52, 0.06, 0.42, 0, 0.16, 0, trim, { kind: 'flat' }],
    [0.42, 0.07, 0.33, 0, 0.47, 0, dark, { kind: 'flat' }],
    [0.09, 0.09, 0.03, 0, 0.47, -0.17, '#e8b94a', { kind: 'metal' }],
    [0.34, 0.32, 0.17, 0, 0.6, 0.22, '#7a5230', { kind: 'flat', c2: '#5e3d22', at: 0.6, b: 0.04 }],
    [0.4, 0.1, 0.12, 0, 0.79, 0.22, '#a88a5c', { kind: 'wool', sl: 0.05, b: 0.04 }],
    ...M([0.13, 0.12, 0.2, 0.12, 0.06, -0.03, '#5a3d28', { kind: 'flat', b: 0.03 }]),
    [0.12, 0.3, 0.13, -0.26, 0.58, 0, robe, { kind: 'wool', sl: 0.05, r: [0, 0, -0.14] }],
    [0.1, 0.09, 0.11, -0.29, 0.4, -0.01, skin, { kind: 'skin', toes: 3 }],
  ],
  head: {
    at: [0, 0.76, 0],
    parts: [
      [0.46, 0.38, 0.4, 0, 0.94, -0.02, skin, { kind: 'skin', eyes: true, es: 0.115, ey: 0.46, ex: 0.5, sclera: '#fff6c8', iris: '#1d2a3a', mouth: true, top: [0.9, 0.9], b: 0.07 }],
      [0.08, 0.07, 0.07, 0, 0.88, -0.24, skin, { kind: 'skin', b: 0.02 }],
      ...M([0.17, 0.12, 0.05, 0.29, 0.97, 0.02, skin, { inner: '#e8a8a0', kind: 'skin', r: [0, -0.3, 0.3], front: [0.9, 0.6] }]),
      ...hat,
    ],
  },
  tail: { at: [0, 0.4, 0.2], parts: [[0.1, 0.1, 0.05, 0, 0.3, 0.21, dark, { kind: 'flat' }]] },
  // rechter Arm mit Laterne (schwingt beim Winken)
  legs: [{
    at: [[0.25, 0]], y: 0.7,
    up: [
      [0.12, 0.3, 0.13, 0.01, 0.57, 0, robe, { kind: 'wool', sl: 0.05 }], [0.1, 0.09, 0.11, 0.02, 0.39, -0.01, skin, { kind: 'skin', toes: 3 }],
      [0.02, 0.09, 0.02, 0.02, 0.31, -0.02, '#3a3f48', { kind: 'metal' }], [0.13, 0.03, 0.13, 0.02, 0.26, -0.02, '#3a3f48', { kind: 'metal' }],
      [0.09, 0.12, 0.09, 0.02, 0.19, -0.02, '#ffd27a', { kind: 'flat', glow: true }], [0.13, 0.03, 0.13, 0.02, 0.12, -0.02, '#3a3f48', { kind: 'metal' }],
    ],
  }],
});
const cap = (c, dot) => [[0.6, 0.1, 0.56, 0, 1.14, 0, c, { kind: 'flat', pat: 'dots', pc: dot, top: [0.86, 0.86], b: 0.04 }], [0.46, 0.11, 0.42, 0, 1.24, 0, c, { kind: 'flat', pat: 'dots', pc: dot, top: [0.66, 0.66], b: 0.05 }]];
const goggles = [[0.5, 0.13, 0.44, 0, 1.13, 0, '#6b4a2e', { kind: 'flat', top: [0.8, 0.8], b: 0.05 }], ...M([0.14, 0.12, 0.05, 0.1, 1.1, -0.24, '#e8b94a', { kind: 'metal', b: 0.03 }]), ...M([0.09, 0.07, 0.02, 0.1, 1.1, -0.27, '#8fe6ff', { kind: 'flat', glow: true }])];
const hood = [[0.52, 0.24, 0.46, 0, 1.1, 0.04, '#4d5a7a', { kind: 'wool', sl: 0.06, top: [0.72, 0.76], b: 0.07 }], [0.5, 0.36, 0.12, 0, 0.94, 0.2, '#4d5a7a', { kind: 'wool', sl: 0.06, b: 0.05 }], [0.09, 0.2, 0.09, 0, 1.28, 0.06, '#c9a4ff', { kind: 'crystal', glow: true, top: [0.3, 0.3] }]];
export const FOLK_MODELS = [
  folk('#a2476a', '#5c2440', '#ffc6d8', '#b8c9b4', cap('#e36a8c', '#fff0e0')),
  folk('#8a5a34', '#4a2f1c', '#ffcf7a', '#c4b8a2', goggles),
  folk('#4d5a7a', '#2c3450', '#a9d8ff', '#a9bccb', hood),
];

/** Wer in welcher Höhle lebt: [Art, Anzahl] */
export const LIVES = {
  marble: [['newt', 5], ['moth', 4]],
  giants: [['crab', 7], ['moth', 3]],
  fungus: [['beetle', 8], ['moth', 8], ['newt', 3]],
  pipe: [['crab', 5]],
  grotto: [['newt', 5], ['beetle', 5]],
  druse: [['crab', 6]],
  magma: [['snail', 7]],
  spires: [['crab', 5], ['moth', 4]],
  lake: [['newt', 6], ['moth', 6]],
  ember: [['snail', 7]],
  ice: [['crab_ice', 6]],
  spore: [['beetle', 7], ['moth', 8]],
  village: [['beetle', 5], ['moth', 9]],
  city: [['beetle', 10], ['moth', 12], ['crab', 6]],
  station: [['newt', 3]],
  vault: [['moth', 5]],
  riddle: [['moth', 5], ['crab', 3]],
  heart: [['moth', 12]],
};
export const DEEP_NAMES = { crab: 'Kristallkrabbe', crab_ice: 'Eiskrabbe', newt: 'Höhlenmolch', snail: 'Lavaschnecke', beetle: 'Glimmkäfer', moth: 'Leuchtmotte' };
