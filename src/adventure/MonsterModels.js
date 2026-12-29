/**
 * Monster des Abenteuermodus als bewegliche Figuren im handgemalten Stil der Tiere (Aufbau der Teile: AnimalPaint.js).
 * Vorlage sind die Monsterbilder aus „Autobattle“. Blick nach -z, die rechte Hand liegt bei -x.
 *
 * legs[0] sind die Beine; Arme stehen einzeln in legs (Kennung arm: 'r' | 'l'), damit eine Hand eine Waffe tragen kann.
 * Hängt der Arm, zeigt die Waffe nach vorn; über den Kopf gehoben zeigt sie nach oben und hinten.
 */

/** Teil und sein Spiegelbild (links/rechts) */
const M = (p) => {
  const o = p[7];
  const r = o?.r && [o.r[0], -o.r[1], -o.r[2]];
  return [p, [p[0], p[1], p[2], -p[3], p[4], p[5], p[6], r ? { ...o, r } : o]];
};
const scale = (parts, s) => parts.map((p) => [p[0] * s, p[1] * s, p[2] * s, p[3] * s, p[4] * s, p[5] * s, p[6], p[7] && { ...p[7], ...(p[7].es ? { es: p[7].es * s } : {}) }]);

const IRON = '#8d8a86',
  RUST = '#8a5f42',
  LEATHER = '#5f412c',
  DARK = '#33261d',
  BONE = '#e6dcc0';

/** Klinge, Beil, Stab … in der hängenden Hand (y = 0.42), zeigt nach vorn (-z) */
const cleaver = [
  [0.05, 0.05, 0.22, 0, 0.42, -0.06, DARK, { kind: 'flat' }],
  [0.035, 0.17, 0.34, 0, 0.45, -0.32, IRON, { kind: 'metal', front: [1, 0.86] }],
  [0.036, 0.05, 0.1, 0, 0.385, -0.42, RUST, { kind: 'metal' }],
];
const sabre = [
  [0.05, 0.05, 0.2, 0, 0.42, -0.04, DARK, { kind: 'flat' }],
  [0.15, 0.05, 0.04, 0, 0.42, -0.15, RUST, { kind: 'metal' }],
  [0.03, 0.1, 0.34, 0, 0.42, -0.33, IRON, { kind: 'metal' }],
  [0.03, 0.12, 0.26, 0, 0.46, -0.58, IRON, { kind: 'metal', r: [0.3, 0, 0], front: [0.6, 0.35] }],
];
const club = [
  [0.09, 0.09, 0.34, 0, 0.42, -0.1, '#6b4a2e', { kind: 'horn' }],
  [0.17, 0.17, 0.42, 0, 0.43, -0.44, '#7a5636', { kind: 'horn', back: [0.6, 0.6] }],
  ...M([0.05, 0.05, 0.05, 0.1, 0.45, -0.42, BONE, { kind: 'horn' }]),
  [0.05, 0.06, 0.05, 0, 0.54, -0.54, BONE, { kind: 'horn' }],
  [0.19, 0.19, 0.05, 0, 0.43, -0.3, DARK, { kind: 'flat' }],
];
const axe = [
  [0.06, 0.06, 0.95, 0, 0.42, -0.26, '#5a3d27', { kind: 'horn' }],
  [0.05, 0.42, 0.26, 0, 0.42, -0.6, IRON, { kind: 'metal', back: [1, 0.55] }],
  [0.06, 0.1, 0.12, 0, 0.42, -0.6, RUST, { kind: 'metal' }],
  [0.05, 0.08, 0.16, 0, 0.42, -0.82, IRON, { kind: 'metal', front: [0.3, 0.2] }],
];
const bow = [
  [0.05, 0.05, 0.22, 0, 0.42, 0, DARK, { kind: 'flat' }],
  [0.04, 0.045, 0.28, 0, 0.45, -0.22, '#7a5636', { kind: 'horn', r: [-0.3, 0, 0] }],
  [0.04, 0.045, 0.28, 0, 0.45, 0.22, '#7a5636', { kind: 'horn', r: [0.3, 0, 0] }],
  [0.03, 0.035, 0.16, 0, 0.53, -0.4, '#94704a', { kind: 'horn', r: [-0.7, 0, 0] }],
  [0.03, 0.035, 0.16, 0, 0.53, 0.4, '#94704a', { kind: 'horn', r: [0.7, 0, 0] }],
  [0.01, 0.01, 0.92, 0, 0.57, 0, '#e8e0c8', { kind: 'flat' }],
];
const wand = [
  [0.05, 1.15, 0.05, 0, 0.6, -0.05, '#5a3d27', { kind: 'horn' }],
  ...M([0.035, 0.2, 0.04, 0.07, 1.22, -0.05, '#7a5636', { kind: 'horn', r: [0, 0, -0.35] }]),
  [0.13, 0.17, 0.13, 0, 1.3, -0.05, '#d2f04a', { kind: 'crystal', glow: true, top: [0.5, 0.5], bot: [0.5, 0.5] }],
  [0.03, 0.14, 0.05, -0.05, 1.06, -0.05, '#b23a2a', { kind: 'feather' }],
];

/** Aufrechte Figur. b: Breite, s: Gesamtgröße; right/left: was die Hände tragen */
function biped({ s = 1, b = 1, skin, skin2, cloth, armor, pants, boots = LEATHER, right = [], left = [], torso = [], head, kind = 'skin', arm = 1 }) {
  const armParts = (extra, side) => ({
    at: [[side * (0.2 * b + 0.085 * arm) * s, 0]],
    y: 0.9 * s,
    knee: 0.66 * s,
    up: scale([[0.13 * arm, 0.28, 0.14 * arm, 0, 0.79, 0, skin, { kind }], ...(armor ? [[0.17 * arm, 0.12, 0.19 * arm, 0, 0.9, 0, armor, { kind: 'metal', top: [0.75, 0.8] }]] : [])], s),
    low: scale([[0.12 * arm, 0.22, 0.13 * arm, 0, 0.56, 0, skin, { kind, c2: skin2, at: 0.75 }], [0.135 * arm, 0.1, 0.145 * arm, 0, 0.6, 0, LEATHER, { kind: 'flat' }], [0.12 * arm, 0.1, 0.13 * arm, 0, 0.43, -0.01, skin2, { kind, toes: 3 }], ...extra], s),
    arm: side < 0 ? 'r' : 'l',
  });
  return {
    body: scale(
      [
        [0.34 * b, 0.16, 0.25, 0, 0.53, 0, pants, { kind: 'flat' }],
        [0.42 * b, 0.38, 0.28, 0, 0.76, 0, cloth, { kind: kind === 'rock' ? 'rock' : 'fur', bot: [0.84, 0.9], top: [0.92, 0.9] }],
        [0.38 * b, 0.065, 0.285, 0, 0.6, 0, DARK, { kind: 'flat' }],
        [0.08, 0.075, 0.03, 0, 0.6, -0.15, '#b08a4a', { kind: 'metal' }],
        [0.19 * b, 0.24, 0.035, 0, 0.45, -0.135, cloth, { kind: 'fur', bot: [0.7, 1] }],
        [0.24 * b, 0.26, 0.035, 0, 0.44, 0.13, cloth, { kind: 'fur', bot: [0.8, 1] }],
        ...torso,
      ],
      s,
    ),
    head: { at: [0, 0.96 * s, -0.02 * s], parts: scale(head, s) },
    tail: { at: [0, 0.5 * s, 0.1 * s], parts: [] },
    legs: [
      {
        at: [[-0.1 * b * s, 0], [0.1 * b * s, 0]],
        y: 0.52 * s,
        knee: 0.28 * s,
        up: scale([[0.16 * b, 0.28, 0.18, 0, 0.39, 0, pants, { kind: 'flat' }]], s),
        low: scale([[0.14 * b, 0.2, 0.15, 0, 0.19, 0, skin, { kind, c2: boots, at: 0.4 }], [0.16 * b, 0.1, 0.25, 0, 0.05, -0.045, boots, { kind: 'flat', top: [0.9, 0.85] }]], s),
      },
      armParts(right, -1),
      armParts(left, 1),
    ],
  };
}

/** Goblinkopf: breites Gesicht, lange Ohren, krumme Nase, Hauer */
const goblinHead = (skin, dark, extra = [], iris = '#2a1408') => [
  [0.34, 0.27, 0.3, 0, 1.1, -0.03, skin, { kind: 'skin', eyes: true, es: 0.062, ey: 0.4, sclera: '#ffd84a', iris, brow: dark, bot: [0.86, 0.9], top: [0.86, 0.9] }],
  [0.24, 0.09, 0.07, 0, 0.995, -0.16, dark, { kind: 'skin', bot: [0.85, 0.9] }],
  [0.085, 0.08, 0.13, 0, 1.07, -0.23, dark, { kind: 'skin', front: [0.55, 0.6], r: [-0.25, 0, 0] }],
  ...M([0.028, 0.07, 0.028, 0.075, 1.035, -0.19, BONE, { kind: 'horn', top: [0.3, 0.3] }]),
  ...M([0.12, 0.3, 0.05, 0.28, 1.15, 0.01, skin, { kind: 'skin', inner: '#c98a6a', top: [0.12, 0.5], r: [0, 0.2, -1.15] }]),
  ...extra,
];
const orcHead = (skin, dark, extra = []) => [
  [0.31, 0.28, 0.3, 0, 1.1, -0.03, skin, { kind: 'skin', eyes: true, es: 0.05, ey: 0.36, sclera: '#ffcf5a', iris: '#5a0f08', brow: dark, top: [0.84, 0.88] }],
  [0.29, 0.13, 0.13, 0, 1.0, -0.15, dark, { kind: 'skin', bot: [0.86, 0.9] }],
  [0.09, 0.06, 0.05, 0, 1.085, -0.19, dark, { kind: 'skin' }],
  ...M([0.04, 0.13, 0.04, 0.1, 1.08, -0.21, BONE, { kind: 'horn', top: [0.25, 0.25] }]),
  ...M([0.08, 0.16, 0.05, 0.19, 1.14, 0, skin, { kind: 'skin', top: [0.2, 0.5], r: [0, 0, -0.8] }]),
  ...extra,
];

const pads = (c, b = 1, spike = true) => [...M([0.2, 0.13, 0.25, 0.23 * b, 0.95, 0, c, { kind: 'metal', r: [0, 0, -0.22], top: [0.8, 0.85] }]), ...(spike ? M([0.05, 0.12, 0.05, 0.27 * b, 1.05, 0, IRON, { kind: 'metal', top: [0.1, 0.1], r: [0, 0, -0.35] }]) : [])];
const fur = (c, b) => [[0.5 * b, 0.16, 0.36, 0, 0.94, 0.03, c, { kind: 'fur', top: [0.8, 0.8] }], [0.42 * b, 0.6, 0.06, 0, 0.66, 0.17, c, { kind: 'fur', bot: [0.75, 1], r: [-0.08, 0, 0] }]];
const antlers = M([0.035, 0.26, 0.035, 0.12, 1.34, 0, '#a08a64', { kind: 'horn', r: [0, 0, -0.5] }]).concat(M([0.03, 0.16, 0.03, 0.2, 1.42, 0, '#a08a64', { kind: 'horn', r: [0, 0, 0.35] }]), M([0.03, 0.14, 0.03, 0.13, 1.35, -0.06, '#a08a64', { kind: 'horn', r: [0.6, 0, -0.2] }]));

const slime = (c, light, deep) => ({
  body: [
    [0.98, 0.2, 0.98, 0, 0.1, 0, deep, { kind: 'skin', top: [0.88, 0.88], b: 0.08 }],
    [0.84, 0.5, 0.84, 0, 0.38, 0, c, { kind: 'skin', c2: deep, at: 0.78, top: [0.8, 0.8], b: 0.1 }],
    [0.6, 0.2, 0.6, 0, 0.7, 0, light, { kind: 'skin', c2: c, at: 0.5, top: [0.62, 0.62], b: 0.08 }],
    [0.16, 0.08, 0.05, -0.2, 0.66, -0.34, '#f6ffd2', { kind: 'flat', r: [-0.3, 0, 0.3] }],
    ...M([0.1, 0.26, 0.07, 0.28, 0.3, -0.42, light, { kind: 'skin', bot: [0.5, 0.6] }]),
    ...M([0.07, 0.3, 0.1, 0.43, 0.34, 0.1, light, { kind: 'skin', bot: [0.5, 0.6] }]),
    [0.09, 0.2, 0.07, 0.04, 0.24, -0.45, light, { kind: 'skin', bot: [0.4, 0.6] }],
  ],
  head: { at: [0, 0.4, -0.3], parts: [...M([0.13, 0.15, 0.06, 0.15, 0.5, -0.41, '#14200a', { kind: 'flat', b: 0.02 }]), ...M([0.045, 0.05, 0.02, 0.13, 0.54, -0.445, '#f4ffe0', { kind: 'flat' }]), [0.26, 0.05, 0.05, 0, 0.36, -0.43, '#1d3010', { kind: 'flat' }]] },
  tail: { at: [0, 0.1, 0.4], parts: [] },
  legs: [],
});

const wolf = (c, mane, belly, eye, glow) => ({
  body: [
    [0.42, 0.46, 0.5, 0, 0.7, -0.24, c, { kind: 'fur', c2: belly, at: 0.8, front: [0.85, 0.85] }],
    [0.33, 0.36, 0.62, 0, 0.7, 0.26, c, { kind: 'fur', c2: belly, at: 0.8, back: [0.86, 0.9] }],
    ...[-0.46, -0.28, -0.1, 0.1, 0.3].map((z, i) => [0.1, 0.2 - i * 0.018, 0.17, 0, 0.98 - i * 0.02, z, mane, { kind: 'fur', top: [0.15, 0.3], r: [-0.55, 0, 0] }]),
    ...M([0.09, 0.22, 0.13, 0.2, 0.86, -0.34, mane, { kind: 'fur', top: [0.3, 0.4], r: [-0.4, 0, -0.5] }]),
    ...(glow ? M([0.02, 0.22, 0.05, 0.215, 0.76, -0.2, glow, { kind: 'flat', glow: true, r: [0.5, 0, 0] }]).concat(M([0.02, 0.05, 0.2, 0.175, 0.76, 0.22, glow, { kind: 'flat', glow: true, r: [0.3, 0, 0] }])) : M([0.02, 0.12, 0.1, 0.212, 0.74, -0.16, '#8a2a22', { kind: 'skin' }])),
  ],
  head: {
    at: [0, 0.82, -0.46],
    parts: [
      [0.32, 0.28, 0.28, 0, 0.88, -0.6, c, { kind: 'fur', eyes: true, es: 0.06, ey: 0.42, sclera: eye, iris: '#1a0c04', brow: mane, top: [0.85, 0.9] }],
      [0.17, 0.11, 0.26, 0, 0.85, -0.82, c, { kind: 'fur', front: [0.8, 0.85] }],
      [0.15, 0.05, 0.24, 0, 0.74, -0.79, belly, { kind: 'fur', r: [-0.28, 0, 0] }],
      [0.13, 0.05, 0.2, 0, 0.785, -0.8, '#7a1f1c', { kind: 'skin' }],
      [0.075, 0.05, 0.04, 0, 0.895, -0.955, '#191210', { kind: 'flat' }],
      ...M([0.025, 0.07, 0.025, 0.06, 0.775, -0.92, '#fff6e0', { kind: 'horn', bot: [0.2, 0.2] }]),
      ...M([0.022, 0.05, 0.022, 0.055, 0.79, -0.86, '#fff6e0', { kind: 'horn', bot: [0.2, 0.2] }]),
      ...M([0.12, 0.2, 0.06, 0.12, 1.09, -0.52, mane, { kind: 'fur', inner: '#a8705a', top: [0.12, 0.5], r: [-0.3, 0, -0.25] }]),
      ...M([0.07, 0.2, 0.12, 0.17, 0.82, -0.5, mane, { kind: 'fur', bot: [0.2, 0.4], r: [0, 0, 0.15] }]),
    ],
  },
  tail: { at: [0, 0.8, 0.55], parts: [[0.13, 0.13, 0.28, 0, 0.76, 0.66, c, { kind: 'fur', r: [-0.35, 0, 0] }], [0.17, 0.17, 0.34, 0, 0.62, 0.9, mane, { kind: 'fur', r: [-0.55, 0, 0], back: [0.3, 0.3] }]] },
  legs: [
    { at: [[-0.16, -0.36], [0.16, -0.36]], y: 0.62, knee: 0.34, up: [[0.14, 0.34, 0.18, 0, 0.48, 0, c, { kind: 'fur', bot: [0.8, 0.8] }]], low: [[0.1, 0.32, 0.11, 0, 0.19, 0, c, { kind: 'fur' }], [0.13, 0.07, 0.19, 0, 0.035, -0.035, mane, { kind: 'flat', toes: 3 }]] },
    { at: [[-0.14, 0.42], [0.14, 0.42]], y: 0.62, knee: 0.34, up: [[0.15, 0.36, 0.24, 0, 0.48, 0, c, { kind: 'fur', bot: [0.7, 0.6] }]], low: [[0.095, 0.32, 0.11, 0, 0.19, 0.02, c, { kind: 'fur' }], [0.13, 0.07, 0.19, 0, 0.035, -0.02, mane, { kind: 'flat', toes: 3 }]] },
  ],
});

const spider = (c, hair, eye) => ({
  body: [
    [0.42, 0.28, 0.44, 0, 0.44, -0.12, c, { kind: 'fur', front: [0.85, 0.85] }],
    [0.7, 0.56, 0.74, 0, 0.62, 0.48, c, { kind: 'fur', c2: hair, at: 0.72, front: [0.7, 0.7], back: [0.7, 0.7], top: [0.8, 0.85], b: 0.1 }],
    [0.12, 0.03, 0.4, 0, 0.905, 0.46, '#8a2a22', { kind: 'flat' }],
    ...M([0.12, 0.03, 0.12, 0.13, 0.895, 0.4, '#8a2a22', { kind: 'flat' }]),
  ],
  head: {
    at: [0, 0.44, -0.34],
    parts: [
      [0.36, 0.25, 0.24, 0, 0.44, -0.44, hair, { kind: 'fur', front: [0.85, 0.85] }],
      ...M([0.07, 0.07, 0.03, 0.06, 0.48, -0.56, eye, { kind: 'flat', glow: true }]),
      ...M([0.045, 0.045, 0.03, 0.135, 0.5, -0.555, eye, { kind: 'flat', glow: true }]),
      ...M([0.035, 0.035, 0.03, 0.05, 0.545, -0.55, eye, { kind: 'flat', glow: true }]),
      ...M([0.08, 0.17, 0.08, 0.08, 0.3, -0.56, c, { kind: 'horn', bot: [0.25, 0.4], r: [0.2, 0, 0.12] }]),
    ],
  },
  tail: { at: [0, 0.5, 0.8], parts: [] },
  legs: [-0.27, -0.1, 0.07, 0.22].map((z, i) => ({
    at: [[-0.17, z], [0.17, z]],
    y: 0.44,
    fan: [0.75, 0.25, -0.25, -0.8][i],
    up: [
      [0.085, 0.46, 0.085, -0.17, 0.58, 0, c, { kind: 'fur', r: [0, 0, 0.9] }],
      [0.065, 0.74, 0.065, -0.44, 0.36, 0, hair, { kind: 'fur', r: [0, 0, -0.26], bot: [0.35, 0.35] }],
    ],
  })),
});

const golem = (c, dark, rune, crystals) => {
  const m = biped({
    s: 2.05,
    b: 1.35,
    arm: 1.7,
    kind: 'rock',
    skin: c,
    skin2: dark,
    cloth: c,
    pants: dark,
    boots: dark,
    armor: null,
    torso: [
      ...M([0.27, 0.24, 0.34, 0.3, 0.95, 0.01, c, { kind: 'rock', r: [0, 0, -0.2] }]),
      [0.34, 0.2, 0.07, 0, 0.82, -0.15, dark, { kind: 'rock' }],
      [0.05, 0.16, 0.03, 0, 0.83, -0.19, rune, { kind: 'flat', glow: true }],
      ...M([0.09, 0.04, 0.03, 0.07, 0.87, -0.19, rune, { kind: 'flat', glow: true, r: [0, 0, 0.6] }]),
      ...M([0.03, 0.11, 0.1, 0.44, 0.95, 0, rune, { kind: 'flat', glow: true, r: [0.78, 0, 0] }]),
      ...(crystals ? [[0.1, 0.34, 0.1, 0.24, 1.18, 0.06, rune, { kind: 'crystal', glow: true, top: [0.2, 0.2], r: [-0.2, 0, -0.35] }], [0.08, 0.26, 0.08, 0.34, 1.12, 0.02, rune, { kind: 'crystal', glow: true, top: [0.2, 0.2], r: [0.1, 0, -0.7] }], [0.09, 0.28, 0.09, -0.28, 1.14, 0.08, rune, { kind: 'crystal', glow: true, top: [0.2, 0.2], r: [-0.3, 0, 0.4] }]] : []),
    ],
    head: [
      [0.25, 0.22, 0.24, 0, 1.08, -0.05, c, { kind: 'rock', top: [0.85, 0.85] }],
      [0.27, 0.07, 0.1, 0, 1.13, -0.14, dark, { kind: 'rock' }],
      ...M([0.06, 0.03, 0.03, 0.055, 1.07, -0.175, rune, { kind: 'flat', glow: true }]),
      [0.16, 0.06, 0.08, 0, 0.99, -0.15, dark, { kind: 'rock' }],
    ],
  });
  // Steine statt Gürtel und Lendenschurz
  m.body.splice(2, 4);
  return m;
};

const phantom = (c, dark, light, eye) => ({
  body: [
    [0.44, 0.5, 0.3, 0, 1.18, 0, c, { kind: 'feather', c2: dark, at: 0.6, top: [0.75, 0.8] }],
    [0.54, 0.46, 0.38, 0, 0.78, 0.03, dark, { kind: 'feather', c2: c, at: 0.7, top: [0.82, 0.8] }],
    ...[[-0.2, -0.1], [0, -0.14], [0.2, -0.08], [-0.13, 0.14], [0.12, 0.16]].map(([x, z], i) => [0.17, 0.5 - (i % 2) * 0.12, 0.13, x, 0.42, z, i % 2 ? c : dark, { kind: 'feather', c2: light, at: 0.65, bot: [0.12, 0.2] }]),
    ...M([0.22, 0.16, 0.28, 0.22, 1.38, 0, dark, { kind: 'feather', top: [0.6, 0.7], r: [0, 0, -0.4] }]),
    ...[[-0.1, 1.2, -0.16], [0.12, 1.05, -0.17], [0.02, 0.8, -0.18], [-0.16, 0.7, -0.15]].map(([x, y, z]) => [0.035, 0.035, 0.02, x, y, z, '#ffe9c0', { kind: 'flat', glow: true, r: [0, 0, 0.78] }]),
  ],
  head: {
    at: [0, 1.42, 0],
    parts: [
      [0.36, 0.38, 0.36, 0, 1.6, 0.02, dark, { kind: 'feather', top: [0.6, 0.7], c2: c, at: 0.7 }],
      [0.25, 0.25, 0.04, 0, 1.56, -0.16, '#0c0618', { kind: 'flat' }],
      ...M([0.055, 0.045, 0.02, 0.06, 1.59, -0.185, eye, { kind: 'flat', glow: true }]),
      [0.16, 0.24, 0.14, 0, 1.78, 0.12, dark, { kind: 'feather', top: [0.2, 0.3], r: [-0.8, 0, 0] }],
    ],
  },
  tail: { at: [0, 0.5, 0.2], parts: [[0.24, 0.5, 0.1, 0, 0.45, 0.25, c, { kind: 'feather', c2: light, at: 0.6, bot: [0.2, 0.4], r: [-0.4, 0, 0] }]] },
  legs: ['r', 'l'].map((arm, i) => ({
    arm,
    at: [[i ? 0.29 : -0.29, 0]],
    y: 1.36,
    knee: 1.06,
    up: [[0.17, 0.36, 0.18, 0, 1.2, 0, c, { kind: 'feather' }]],
    low: [[0.2, 0.32, 0.2, 0, 0.94, 0, dark, { kind: 'feather', top: [0.7, 0.7], c2: light, at: 0.75 }], ...[-0.045, 0, 0.045].map((x) => [0.025, 0.17, 0.03, x, 0.72, -0.03, '#b9a8e0', { kind: 'horn', bot: [0.3, 0.4], r: [0.15, 0, 0] }])],
  })),
});

const GOB = '#7d8a45',
  GOB2 = '#616b34';
const goblin = (o) => biped({ s: 1.02, b: 1, skin: GOB, skin2: GOB2, cloth: '#6e4a30', pants: '#4c3a2a', ...o });
const orc = (o) => biped({ s: 1.5, b: 1.22, arm: 1.25, skin: '#6f7f42', skin2: '#566332', cloth: '#5b4636', pants: '#43352a', boots: '#6b4a32', armor: '#7d6250', ...o });
const troll = (o) => biped({ s: 1.95, b: 1.3, arm: 1.5, skin: '#8a7a4c', skin2: '#6d6038', cloth: '#6b5a34', pants: '#5a4a2a', boots: '#7a6b42', ...o });
const moss = [...M([0.12, 0.3, 0.06, 0.2, 0.86, -0.13, '#7f8a2c', { kind: 'fur', bot: [0.3, 0.6] }]), [0.2, 0.34, 0.05, 0, 0.78, -0.16, '#8a9434', { kind: 'fur', bot: [0.3, 0.6] }], [0.44, 0.4, 0.07, 0, 0.82, 0.16, '#6f7a26', { kind: 'fur', bot: [0.6, 1] }]];
const trollHead = (extra) => [
  [0.3, 0.28, 0.28, 0, 1.08, -0.05, '#8a7a4c', { kind: 'skin', eyes: true, es: 0.045, ey: 0.36, sclera: '#ffe27a', iris: '#1c1206', brow: '#5a4a2a', top: [0.8, 0.85] }],
  [0.09, 0.13, 0.12, 0, 1.04, -0.23, '#6d6038', { kind: 'skin', top: [0.6, 0.7] }],
  [0.27, 0.1, 0.09, 0, 0.965, -0.17, '#6d6038', { kind: 'skin' }],
  ...M([0.035, 0.1, 0.035, 0.09, 1.02, -0.22, BONE, { kind: 'horn', top: [0.3, 0.3] }]),
  ...M([0.09, 0.2, 0.05, 0.19, 1.08, 0.02, '#8a7a4c', { kind: 'skin', top: [0.2, 0.5], r: [0, 0, -1] }]),
  [0.32, 0.09, 0.3, 0, 1.23, -0.03, '#7f8a2c', { kind: 'fur', top: [0.75, 0.75] }],
  [0.2, 0.26, 0.05, 0, 0.86, -0.18, '#7f8a2c', { kind: 'fur', bot: [0.25, 0.6] }],
  ...extra,
];
/** Oger: massig und kahl, dicker Bauch, vorstehender Kiefer mit zwei Hauern, ein Ohrring */
const OGRE = '#b58a5e',
  OGRE2 = '#94693f';
const ogre = (o) => biped({ s: 2, b: 1.42, arm: 1.6, skin: OGRE, skin2: OGRE2, cloth: '#7a5a3a', pants: '#5c4530', boots: OGRE2, ...o });
const belly = [[0.5, 0.36, 0.2, 0, 0.72, -0.12, OGRE, { kind: 'skin', c2: OGRE2, at: 0.85, top: [0.75, 0.7], bot: [0.86, 0.8] }], [0.05, 0.05, 0.02, 0, 0.68, -0.225, OGRE2, { kind: 'flat' }], ...M([0.24, 0.12, 0.07, 0.13, 0.9, -0.15, OGRE, { kind: 'skin' }]), [0.09, 0.62, 0.05, -0.12, 0.79, -0.2, LEATHER, { kind: 'flat', r: [0, 0, 0.7] }]];
const ogreHead = (extra) => [
  [0.29, 0.25, 0.28, 0, 1.08, -0.06, OGRE, { kind: 'skin', eyes: true, es: 0.04, ey: 0.42, sclera: '#ffe9b0', iris: '#3a1408', brow: OGRE2, top: [0.72, 0.78] }],
  [0.32, 0.13, 0.16, 0, 0.985, -0.14, OGRE2, { kind: 'skin', top: [0.92, 0.9] }],
  [0.1, 0.09, 0.09, 0, 1.055, -0.22, OGRE2, { kind: 'skin' }],
  ...M([0.045, 0.13, 0.045, 0.11, 1.07, -0.21, BONE, { kind: 'horn', top: [0.25, 0.25] }]),
  ...M([0.06, 0.1, 0.05, 0.165, 1.08, 0, OGRE, { kind: 'skin', top: [0.5, 0.6], r: [0, 0, -0.5] }]),
  [0.05, 0.05, 0.02, 0.19, 1.01, 0, '#d8a83a', { kind: 'metal' }],
  ...extra,
];
const feathers = (c) => [-0.1, 0, 0.1].map((x, i) => [0.05, 0.26 - Math.abs(i - 1) * 0.06, 0.03, x, 1.33, 0.02, i % 2 ? '#d9a441' : c, { kind: 'feather', top: [0.3, 1], r: [-0.25, 0, -x * 3] }]);

/** Bausteine für weitere Monster (MonsterWilds.js, MonsterFar.js) */
export { M, scale, biped, phantom, pads, sabre, IRON, RUST, LEATHER, DARK, BONE };

/** Modelle je Monsterart: [normal, Anführer]. stride: Schrittlänge der Animation */
export const MONSTER_MODELS = {
  slime: { stride: 5, model: [slime('#9ccf2a', '#c6ee58', '#5f9318'), slime('#b04adf', '#d98aff', '#6d2496')] },
  goblin: {
    stride: 5.2,
    model: [
      goblin({ right: cleaver, torso: [[0.06, 0.4, 0.3, 0.04, 0.78, 0, LEATHER, { kind: 'flat', r: [0, 0, 0.75] }], [0.17, 0.17, 0.04, -0.03, 0.77, -0.16, IRON, { kind: 'metal' }], [0.18, 0.12, 0.22, 0.24, 0.95, 0, IRON, { kind: 'metal', r: [0, 0, -0.2] }]], head: goblinHead(GOB, GOB2, [[0.12, 0.09, 0.2, 0, 1.27, 0.01, DARK, { kind: 'fur', top: [0.5, 0.8] }]]) }),
      goblin({ b: 1.25, arm: 1.3, armor: '#7d6250', right: club, torso: [...fur('#7a6248', 1.2), ...pads('#7d6250', 1.2)], head: goblinHead(GOB, GOB2, [...antlers, [0.36, 0.08, 0.32, 0, 1.25, -0.02, DARK, { kind: 'fur' }]], '#7a0f0a') }),
    ],
  },
  wolf: { stride: 4.2, model: [wolf('#6a665e', '#3c3936', '#a08a70', '#f2e14a', null), wolf('#5a5364', '#332c40', '#7a7084', '#e79bff', '#c04dff')] },
  archer: {
    stride: 5.2,
    model: [
      goblin({ left: bow, cloth: '#5c5236', torso: [[0.13, 0.34, 0.1, 0.1, 0.86, 0.19, LEATHER, { kind: 'flat', r: [0, 0, -0.35] }], ...[0.16, 0.2, 0.24].map((x) => [0.02, 0.16, 0.03, x, 1.08, 0.19, '#e8e0c8', { kind: 'feather', r: [0, 0, -0.35] }])], head: goblinHead(GOB, GOB2, [[0.36, 0.06, 0.32, 0, 1.2, -0.03, '#7a4a2c', { kind: 'flat' }], ...feathers('#c0442e').slice(1)]) }),
      goblin({ b: 1.15, left: bow, armor: '#6e5a3a', cloth: '#6a2f24', torso: [...fur('#5c4c38', 1.1), [0.13, 0.34, 0.1, 0.1, 0.9, 0.24, LEATHER, { kind: 'flat', r: [0, 0, -0.35] }]], head: goblinHead(GOB, GOB2, [[0.36, 0.09, 0.32, 0, 1.21, -0.03, '#7a241c', { kind: 'flat' }], ...feathers('#e0c040')], '#7a0f0a') }),
    ],
  },
  spider: { stride: 6, model: [spider('#2c2826', '#453d38', '#ff3b2e'), spider('#3a1f2c', '#5e2f40', '#ffd23b')] },
  shaman: {
    stride: 5,
    model: [
      goblin({ right: wand, cloth: '#7a3a2a', pants: '#6a5238', torso: [[0.5, 0.12, 0.34, 0, 0.94, 0.01, '#5c4630', { kind: 'fur', top: [0.8, 0.8] }], [0.4, 0.62, 0.06, 0, 0.62, 0.17, '#8a3226', { kind: 'fur', bot: [0.8, 1] }], ...M([0.05, 0.07, 0.04, 0.08, 0.86, -0.17, BONE, { kind: 'horn' }]), [0.05, 0.08, 0.04, 0, 0.83, -0.17, '#5ec0a0', { kind: 'crystal' }]], head: goblinHead('#86905a', '#67704a', [[0.36, 0.08, 0.32, 0, 1.23, -0.03, '#8a6a3c', { kind: 'flat' }], ...feathers('#c0442e'), [0.13, 0.22, 0.06, 0, 0.89, -0.18, '#b9b4a0', { kind: 'fur', bot: [0.3, 0.6] }]]) }),
      goblin({ b: 1.15, right: wand, cloth: '#46306a', pants: '#3a2a50', torso: [...fur('#4a3a60', 1.1), [0.06, 0.1, 0.05, 0, 0.83, -0.18, '#c04dff', { kind: 'crystal', glow: true }]], head: goblinHead('#86905a', '#67704a', [...antlers, ...feathers('#8a4de0'), [0.13, 0.24, 0.06, 0, 0.88, -0.18, '#d8d4c4', { kind: 'fur', bot: [0.3, 0.6] }]], '#5a0f8a') }),
    ],
  },
  phantom: { stride: 3, emis: 0.45, model: [phantom('#5a35a8', '#2a1658', '#9a6cff', '#f4ecff'), phantom('#a83562', '#4a1030', '#ff7aa8', '#fff0c0')] },
  troll: { stride: 3, model: [troll({ right: club, torso: moss, head: trollHead(M([0.03, 0.2, 0.03, 0.1, 1.36, 0, '#6b5230', { kind: 'horn', r: [0, 0, -0.4] }])) }), troll({ b: 1.4, armor: '#5e5040', right: club, torso: [...fur('#7a5c3c', 1.35), ...moss], head: trollHead(antlers) })] },
  ogre: {
    stride: 2.8,
    model: [
      ogre({ right: club, torso: belly, head: ogreHead([[0.07, 0.15, 0.07, 0, 1.25, 0.03, DARK, { kind: 'fur', top: [0.4, 0.4], r: [-0.3, 0, 0] }]]) }),
      ogre({ b: 1.5, armor: '#6b5a4a', right: club, cloth: '#6a2f24', torso: [...belly, ...fur('#4a3a30', 1.4), ...M([0.07, 0.08, 0.05, 0.09, 0.93, -0.2, BONE, { kind: 'horn' }])], head: ogreHead(antlers) }),
    ],
  },
  orc: {
    stride: 4,
    model: [
      orc({ right: sabre, left: [[0.05, 0.52, 0.52, 0.1, 0.52, -0.02, '#7a5636', { kind: 'horn' }], [0.055, 0.58, 0.06, 0.1, 0.52, -0.27, IRON, { kind: 'metal' }], [0.055, 0.58, 0.06, 0.1, 0.52, 0.23, IRON, { kind: 'metal' }], [0.03, 0.24, 0.2, 0.13, 0.52, -0.02, '#a03324', { kind: 'flat' }]], torso: [...pads('#7d6250', 1.2), [0.32, 0.22, 0.04, 0, 0.83, -0.15, '#7d6250', { kind: 'metal' }]], head: orcHead('#6f7f42', '#566332', [[0.09, 0.13, 0.1, 0, 1.29, 0.04, '#241a14', { kind: 'fur', top: [0.5, 0.6] }]]) }),
      orc({ s: 1.55, b: 1.35, right: axe, cloth: '#7a241c', armor: '#5e4a40', torso: [...fur('#4a3a30', 1.25), ...pads('#5e4a40', 1.35), [0.36, 0.24, 0.05, 0, 0.83, -0.15, '#5e4a40', { kind: 'metal' }], [0.03, 0.9, 0.03, 0.12, 1.2, 0.2, '#5a3d27', { kind: 'horn' }], [0.02, 0.3, 0.34, 0.12, 1.48, 0.37, '#b22a20', { kind: 'flat' }]], head: orcHead('#6f7f42', '#566332', [[0.33, 0.1, 0.32, 0, 1.24, -0.03, IRON, { kind: 'metal', top: [0.8, 0.8] }], ...M([0.06, 0.24, 0.06, 0.2, 1.32, -0.02, BONE, { kind: 'horn', top: [0.2, 0.2], r: [0, 0, -0.45] }])]) }),
    ],
  },
  golem: { stride: 2.6, model: [golem('#8b8d8f', '#66686c', '#4ff0ff', false), golem('#6d6872', '#4d4854', '#c65bff', true)] },
};
