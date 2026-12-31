/** Die Wesen des Abgrunds (Vorago), gemalt wie alle anderen Tiere (Teile: siehe AnimalPaint.js, Kopf zeigt nach -z) */
import { BEAST_MODELS, BEAST_NAMES } from './AbyssBeasts.js';
import { MORE_MODELS, MORE_NAMES } from './AbyssMore.js';
import { ANCIENT_MODELS, ANCIENT_NAMES } from './AbyssAncients.js';

const M = (p) => {
  const o = p[7],
    r = o?.r && [o.r[0], -o.r[1], -o.r[2]];
  return [p, [p[0], p[1], p[2], -p[3], p[4], p[5], p[6], r ? { ...o, r } : o]];
};
const leg = (at, w, y, c, foot) => ({ at, y, up: [[w, y, w, 0, y / 2, 0, c, { kind: 'skin', bot: [0.75, 0.75] }], [w * 1.4, w * 0.5, w * 1.6, 0, w * 0.25, -w * 0.2, foot, { kind: 'flat', toes: 3 }]] });

/** Rochen: segelt mit weiten Schwingen durch den Schacht */
const ray = (back, belly, dot, glow = false) => ({
  body: [
    [0.5, 0.2, 0.95, 0, 0.3, 0, back, { kind: 'skin', c2: belly, at: 0.4, front: [0.62, 0.7], back: [0.4, 0.5], pat: 'dots', pc: dot, b: 0.05 }],
    [0.3, 0.09, 0.6, 0, 0.42, 0.04, back, { kind: 'skin', top: [0.6, 0.8], b: 0.03 }],
    ...[0.24, 0.04, -0.16].map((z) => [0.1, 0.04, 0.1, 0, 0.47, z, dot, { kind: 'flat', glow, b: 0.02 }]),
    ...M([0.08, 0.05, 0.26, 0.17, 0.28, -0.56, belly, { kind: 'skin', front: [0.5, 0.6], r: [0, 0.25, 0] }]),
    ...M([0.05, 0.05, 0.06, 0.15, 0.36, -0.36, '#14161e', { eyes: true, es: 0.04, kind: 'flat' }]),
  ],
  wing: {
    at: [0.22, 0.32, 0],
    parts: [
      [0.69, 0.1, 0.78, 0.41, 0.32, 0.02, back, { kind: 'skin', c2: belly, at: 0.4, r: [0, -0.12, 0], b: 0.04 }],
      [0.5, 0.07, 0.5, 0.95, 0.33, 0.1, back, { kind: 'skin', c2: belly, at: 0.4, r: [0, -0.32, 0], b: 0.03, pat: 'dots', pc: dot }],
      [0.26, 0.05, 0.22, 1.26, 0.33, 0.22, dot, { kind: 'skin', r: [0, -0.5, 0], b: 0.02, glow }],
    ],
  },
  tail: { at: [0, 0.3, 0.46], parts: [[0.09, 0.08, 0.6, 0, 0.3, 0.74, back, { kind: 'skin', back: [0.5, 0.5] }], [0.04, 0.04, 0.6, 0, 0.3, 1.3, back, { kind: 'skin', back: [0.4, 0.4] }], [0.14, 0.05, 0.16, 0, 0.3, 1.62, dot, { kind: 'skin', glow }]] },
});

export const ABYSS_MODELS = {
  /** Moosling: rundlicher Weider, auf dessen Rücken ein kleiner Garten wächst */
  mossling: {
    body: [
      [0.62, 0.46, 0.78, 0, 0.45, 0, '#c9a878', { kind: 'wool', c2: '#f0dcb8', at: 0.4, top: [0.84, 0.88], b: 0.1, sl: 0.05 }],
      [0.56, 0.14, 0.7, 0, 0.7, 0.02, '#6fae52', { kind: 'wool', top: [0.78, 0.8], b: 0.05, sl: 0.05 }],
      [0.04, 0.16, 0.04, 0.12, 0.84, 0.1, '#4c8a40', { kind: 'flat' }], [0.12, 0.1, 0.12, 0.12, 0.95, 0.1, '#ffd27a', { kind: 'flat', glow: true, b: 0.03 }],
      [0.04, 0.1, 0.04, -0.14, 0.8, -0.1, '#4c8a40', { kind: 'flat' }], [0.1, 0.08, 0.1, -0.14, 0.88, -0.1, '#ffb0d8', { kind: 'flat', glow: true, b: 0.03 }],
      [0.09, 0.07, 0.09, -0.08, 0.8, 0.24, '#fff0d0', { kind: 'flat', b: 0.02 }],
    ],
    head: {
      at: [0, 0.46, -0.36],
      parts: [
        [0.38, 0.32, 0.3, 0, 0.46, -0.48, '#e8cfa4', { kind: 'wool', c2: '#fbeed2', at: 0.5, mouth: true, front: [0.8, 0.8], b: 0.07 }],
        ...M([0.08, 0.09, 0.03, 0.11, 0.51, -0.62, '#1c1814', { eyes: true, es: 0.05, kind: 'flat' }]),
        [0.12, 0.07, 0.05, 0, 0.42, -0.64, '#8a5a48', { kind: 'flat', b: 0.02 }],
        ...M([0.2, 0.09, 0.13, 0.25, 0.56, -0.42, '#6fae52', { kind: 'feather', r: [0, -0.2, -0.35], front: [0.6, 0.8] }]),
      ],
    },
    tail: { at: [0, 0.5, 0.38], parts: [[0.18, 0.18, 0.16, 0, 0.52, 0.44, '#f0dcb8', { kind: 'wool', b: 0.06 }]] },
    legs: [leg([[-0.2, -0.22], [0.2, -0.22]], 0.14, 0.26, '#a8845a', '#6b4e36'), leg([[-0.2, 0.24], [0.2, 0.24]], 0.15, 0.26, '#a8845a', '#6b4e36')],
  },
  ray: ray('#5f9a86', '#e4f2da', '#cdf0a0'),
  starray: ray('#343a86', '#8e96e8', '#c8d4ff', true),
  /** Dunstwal: zieht einsam seine Kreise, so lang wie ein Haus */
  whale: {
    body: [
      [0.95, 0.72, 2.3, 0, 0.5, 0.1, '#7f97ab', { kind: 'skin', c2: '#e6eef2', at: 0.42, front: [0.72, 0.74], back: [0.42, 0.46], b: 0.14, pat: 'dots', pc: '#9fb6c6' }],
      [0.66, 0.16, 1.5, 0, 0.7, 0.02, '#8ea6b8', { kind: 'skin', top: [0.55, 0.8], b: 0.05 }],
      [0.05, 0.26, 0.36, 0, 0.84, 0.5, '#6f879b', { kind: 'skin', top: [0.6, 0.4], r: [0.3, 0, 0], b: 0.02 }],
      ...[-0.24, -0.08, 0.08, 0.24].map((x) => [0.04, 0.05, 1.2, x, 0.29, -0.25, '#c3d2dc', { kind: 'flat', r: [-0.04, 0, 0] }]),
      // Moos und Laternenblumen auf dem Rücken
      [0.42, 0.06, 0.62, 0.04, 0.79, -0.28, '#7fae70', { kind: 'wool', b: 0.03 }], [0.07, 0.1, 0.07, 0.1, 0.86, -0.32, '#ffd98a', { kind: 'flat', glow: true }], [0.06, 0.08, 0.06, -0.08, 0.85, -0.14, '#ffd98a', { kind: 'flat', glow: true }],
    ],
    head: {
      at: [0, 0.5, -1.0],
      parts: [
        [0.72, 0.58, 0.62, 0, 0.48, -1.3, '#8aa2b5', { kind: 'skin', c2: '#eef4f6', at: 0.45, front: [0.66, 0.62], mouth: true, b: 0.14 }],
        ...M([0.05, 0.08, 0.09, 0.34, 0.52, -1.26, '#10141c', { eyes: true, es: 0.05, kind: 'flat' }]),
        [0.05, 0.42, 0.05, 0, 0.82, -1.44, '#6f879b', { kind: 'flat', r: [-0.5, 0, 0] }], [0.13, 0.13, 0.13, 0, 1.0, -1.56, '#c8f4ff', { kind: 'flat', glow: true, b: 0.05 }],
      ],
    },
    wing: { at: [0.42, 0.34, -0.4], parts: [[1.0, 0.09, 0.42, 0.7, 0.34, -0.34, '#7f97ab', { kind: 'skin', c2: '#dfe9ee', at: 0.4, r: [0, -0.38, 0], b: 0.04 }], [0.42, 0.06, 0.26, 1.26, 0.34, -0.12, '#6f879b', { kind: 'skin', r: [0, -0.6, 0], b: 0.03 }]] },
    tail: { at: [0, 0.5, 1.2], parts: [[0.36, 0.3, 0.7, 0, 0.5, 1.5, '#7f97ab', { kind: 'skin', c2: '#dfe9ee', at: 0.4, back: [0.5, 0.45], b: 0.07 }], ...M([0.6, 0.07, 0.34, 0.32, 0.5, 1.95, '#6f879b', { kind: 'skin', r: [0, -0.5, 0], b: 0.03 }])] },
  },
  /** Kelchfalter */
  petal: {
    body: [[0.12, 0.12, 0.44, 0, 0.3, 0.02, '#fff0f6', { kind: 'wool', c2: '#ffc6de', at: 0.5, back: [0.5, 0.5], b: 0.03 }]],
    head: { at: [0, 0.32, -0.2], parts: [[0.14, 0.13, 0.12, 0, 0.33, -0.25, '#fff0f6', { kind: 'wool', b: 0.04 }], ...M([0.05, 0.06, 0.03, 0.05, 0.34, -0.31, '#3a1c30', { eyes: true, es: 0.03, kind: 'flat' }]), ...M([0.02, 0.16, 0.02, 0.05, 0.46, -0.28, '#d8709c', { kind: 'flat', r: [0.4, 0, -0.3] }])] },
    wing: { at: [0.05, 0.34, 0], parts: [[0.42, 0.02, 0.36, 0.27, 0.34, -0.1, '#ff9cc8', { kind: 'feather', r: [0, 0.3, 0], pat: 'dots', pc: '#fff0a8' }], [0.3, 0.02, 0.3, 0.2, 0.335, 0.2, '#ffc6e0', { kind: 'feather', r: [0, -0.4, 0], pat: 'dots', pc: '#ff7ab4' }]] },
  },
  /** Schwebequalle: leuchtet und pulsiert */
  jelly: {
    body: [
      [0.62, 0.2, 0.62, 0, 0.92, 0, '#7ff0ee', { kind: 'skin', glow: true, top: [0.66, 0.66], b: 0.06, pat: 'dots', pc: '#e0fffb' }],
      [0.68, 0.08, 0.68, 0, 0.79, 0, '#4fc6d0', { kind: 'skin', glow: true, b: 0.03 }],
      [0.22, 0.2, 0.22, 0, 0.67, 0, '#e8fff8', { kind: 'skin', glow: true, bot: [0.5, 0.5], b: 0.03 }],
    ],
    legs: [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24], [0, -0.28], [0, 0.28]].map((p, i) => ({
      at: [p], y: 0.76,
      up: [[0.05, 0.4, 0.05, 0, 0.56, 0, '#9ff6f0', { kind: 'skin', glow: true, bot: [0.7, 0.7] }], [0.035, 0.3 + (i % 3) * 0.1, 0.035, 0, 0.25 - (i % 3) * 0.05, 0, '#c8fffa', { kind: 'skin', glow: true, bot: [0.4, 0.4] }]],
    })),
  },
  /** Glockenstelze: hoch wie ein Haus, zupft in aller Ruhe Goldmoos */
  stilt: {
    body: [
      [0.52, 0.42, 0.86, 0, 2.5, 0, '#b98a4a', { kind: 'skin', c2: '#f2dfae', at: 0.4, top: [0.8, 0.86], b: 0.09, pat: 'dots', pc: '#8e6430' }],
      [0.36, 0.16, 0.6, 0, 2.76, 0.03, '#e2b84a', { kind: 'metal', top: [0.7, 0.8], b: 0.05 }],
      ...[-0.18, 0.04, 0.26].map((z) => [0.05, 0.14, 0.12, 0, 2.9, z, '#f0d070', { kind: 'metal', top: [0.5, 0.5] }]),
    ],
    head: {
      at: [0, 2.6, -0.4],
      parts: [
        [0.16, 0.86, 0.17, 0, 2.94, -0.56, '#c99a58', { kind: 'skin', r: [-0.35, 0, 0], b: 0.04 }],
        [0.26, 0.23, 0.42, 0, 3.36, -0.82, '#c99a58', { kind: 'skin', c2: '#f2dfae', at: 0.4, front: [0.6, 0.6], mouth: true, b: 0.05 }],
        ...M([0.03, 0.07, 0.07, 0.13, 3.41, -0.8, '#1c140c', { eyes: true, es: 0.045, kind: 'flat' }]),
        ...M([0.05, 0.26, 0.05, 0.08, 3.58, -0.66, '#8e6430', { kind: 'flat', r: [0.4, 0, -0.3] }]),
        ...M([0.13, 0.13, 0.13, 0.12, 3.73, -0.58, '#ffcf5a', { kind: 'metal', glow: true, b: 0.03 }]),
      ],
    },
    tail: { at: [0, 2.6, 0.42], parts: [[0.07, 0.07, 0.5, 0, 2.53, 0.56, '#b98a4a', { kind: 'skin', r: [0.4, 0, 0] }], [0.14, 0.16, 0.14, 0, 2.4, 0.82, '#ffcf5a', { kind: 'metal', b: 0.04 }]] },
    legs: [-0.3, 0.3].map((z) => ({
      at: [[-0.19, z], [0.19, z]], y: 2.4,
      up: [[0.13, 1.2, 0.13, 0, 1.84, 0, '#b98a4a', { kind: 'skin', bot: [0.7, 0.7] }], [0.13, 0.13, 0.13, 0, 1.22, 0, '#8e6430', { kind: 'skin', b: 0.04 }], [0.085, 1.16, 0.085, 0, 0.62, 0, '#a87a3e', { kind: 'skin', bot: [0.8, 0.8] }], [0.22, 0.08, 0.26, 0, 0.04, -0.04, '#6b4a24', { kind: 'flat', toes: 3 }]],
    })),
  },
};

Object.assign(ABYSS_MODELS, BEAST_MODELS, MORE_MODELS, ANCIENT_MODELS);

/**
 * Wer auf den Terrassen lebt: [Art, Anzahl, Anteil der Terrassen mit dieser Art, nur dort (wall, isle, floor)]
 * und wer frei durch den Schacht zieht: [[Art, Anzahl je Abschnitt, Größe, Anteil der Abschnitte] …]
 */
export const SHELF_LIFE = {
  rim: [['mossling', 2], ['petal', 2, 0.7], ['mimic', 1, 0.14], ['cloudsheep', 2, 0.55], ['lanternback', 1, 0.35]],
  hang: [['mossling', 2, 0.6], ['petal', 3], ['thrower', 1, 0.4], ['bloom', 2, 0.3], ['mimic', 1, 0.16], ['leafmantis', 1, 0.35], ['strider', 1, 0.4]],
  mist: [['burrower', 3, 0.8], ['thorn', 1, 0.35], ['mimic', 1, 0.25], ['fogpus', 1, 0.3], ['pillar', 1, 0.3, 'floor'], ['echohare', 2, 0.55], ['drifter', 4, 0.5]],
  cup: [['petal', 5], ['bloom', 3, 0.5, 'floor'], ['bloom', 1, 0.5, 'isle'], ['puffer', 1, 0.5], ['nectarbear', 1, 0.5], ['dancer', 2, 0.45]],
  still: [['jelly', 2, 0.4], ['pillar', 1, 0.3, 'floor'], ['thorn', 1, 0.22], ['skater', 2, 0.6], ['glassdeer', 1, 0.45]],
  bell: [['stilt', 1, 0.6], ['petal', 2, 0.4], ['spinner', 2, 0.5], ['inkveil', 2, 0.4], ['pillar', 1, 0.15, 'floor'], ['bellcrab', 2, 0.5], ['scribe', 1, 0.4], ['lanternback', 1, 0.2]],
  star: [['jelly', 2, 0.5], ['dazzler', 3, 0.7], ['spinner', 1, 0.25], ['orbiter', 1, 0.5], ['mirror', 1, 0.4]],
  core: [['jelly', 3], ['dazzler', 2], ['ember', 2, 0.8]],
};
/** Bewohner der Höhlen in den Dunststufen */
export const BURROW_LIFE = [['burrower', 4, 0.9], ['fogpus', 1, 0.45]];
export const SHAFT_LIFE = {
  rim: [['ray', 2, 1.5, 0.35], ['clash', 2, 2.2, 0.3]],
  hang: [['ray', 4, 1.9, 0.4], ['serpent', 1, 2.4, 0.22]],
  mist: [['whale', 1, 6.4, 0.4], ['clash', 2, 2.4, 0.2], ['serpent', 1, 2.8, 0.16]],
  cup: [['ray', 2, 1.6, 0.35], ['serpent', 1, 2.4, 0.16]],
  still: [['frostfish', 7, 1.8, 0.45], ['jelly', 7, 1.8, 0.3]],
  bell: [['ray', 2, 2, 0.35], ['inkveil', 5, 1.8, 0.3]],
  star: [['starray', 5, 2.1, 0.5], ['dazzler', 9, 1.3, 0.3]],
};
export const ABYSS_NAMES = { mossling: 'Moosling', ray: 'Segelrochen', starray: 'Sternenrochen', whale: 'Dunstwal', petal: 'Kelchfalter', jelly: 'Schwebequalle', stilt: 'Glockenstelze', ...BEAST_NAMES, ...MORE_NAMES, ...ANCIENT_NAMES };
