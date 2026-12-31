/**
 * Die eigenwilligen Bewohner des Abgrunds (Vorago): Modelle und Verhalten. Manche sind bedrohlich, sie jagen, erschrecken
 * oder stoßen einen weg. Gekämpft wird nicht, niemand verliert etwas. Modelle wie in AnimalPaint.js, Kopf nach -z.
 */
import { sendStride, followStride } from './AbyssShare.js';
export const M = (p) => {
  const o = p[7],
    r = o?.r && [o.r[0], -o.r[1], -o.r[2]];
  return [p, [p[0], p[1], p[2], -p[3], p[4], p[5], p[6], r ? { ...o, r } : o]];
};
export const leg = (at, w, y, c, foot) => ({ at, y, up: [[w, y, w, 0, y / 2, 0, c, { kind: 'skin', bot: [0.75, 0.75] }], [w * 1.4, w * 0.5, w * 1.6, 0, w * 0.25, -w * 0.2, foot, { kind: 'flat', toes: 3 }]] });
export const eye = (x, y, z, s = 0.09, c = '#14161e') => M([0.04, s, s, x, y, z, c, { eyes: true, es: s * 0.6, kind: 'flat' }]);
export const ringOf = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i));

// prettier-ignore
export const BEAST_MODELS = {
  /** Himmelsschreiter: der Riesenvogel. Flügel aus drei Gliedern, langer Schweif mit Augenflecken */
  skylord: {
    body: [
      [0.6, 0.5, 1.5, 0, 0.5, 0, '#2f4f86', { kind: 'feather', c2: '#e9e2c8', at: 0.45, front: [0.7, 0.72], back: [0.4, 0.44], b: 0.1 }],
      [0.4, 0.14, 1.0, 0, 0.74, 0.05, '#4f7fc0', { kind: 'feather', top: [0.6, 0.8] }],
      [0.5, 0.2, 0.4, 0, 0.6, -0.7, '#f0d9a0', { kind: 'feather', b: 0.06 }],
    ],
    head: { at: [0, 0.6, -0.8], parts: [
      [0.24, 0.24, 0.66, 0, 0.68, -1.05, '#f0e6cc', { kind: 'feather', r: [0.25, 0, 0], b: 0.05 }], [0.3, 0.3, 0.4, 0, 0.82, -1.5, '#2f4f86', { kind: 'feather', c2: '#f0e6cc', at: 0.55, b: 0.07 }],
      [0.13, 0.14, 0.62, 0, 0.78, -1.95, '#e8a63a', { kind: 'horn', front: [0.3, 0.3], r: [-0.08, 0, 0] }], ...eye(0.155, 0.87, -1.55, 0.09),
      ...[0, 1, 2].map((i) => [0.05, 0.34 - i * 0.05, 0.07, 0, 1.08 - i * 0.02, -1.44 + i * 0.1, i & 1 ? '#7fd0ff' : '#e8a63a', { kind: 'feather', r: [0.5 + i * 0.2, 0, 0] }]),
    ] },
    wing: { at: [0.26, 0.6, -0.1], parts: [
      [1.3, 0.1, 0.86, 0.7, 0.62, 0, '#2f4f86', { kind: 'feather', c2: '#e9e2c8', at: 0.5, r: [0, -0.06, 0.05] }], [1.2, 0.07, 0.7, 1.85, 0.66, 0.1, '#3f69ab', { kind: 'feather', c2: '#e9e2c8', at: 0.5, r: [0, -0.18, 0.02] }],
      ...[0, 1, 2, 3, 4].map((i) => [0.98 - i * 0.07, 0.035, 0.17, 2.75 - i * 0.16, 0.66, -0.12 + i * 0.2, i & 1 ? '#7fd0ff' : '#24407a', { kind: 'feather', r: [0, -0.12 - i * 0.17, 0] }]),
    ] },
    tail: { at: [0, 0.52, 0.7], parts: [-1, 0, 1].flatMap((k) => [[0.2, 0.05, 1.7, k * 0.2, 0.52, 1.5, k ? '#3f69ab' : '#2f4f86', { kind: 'feather', r: [0, k * 0.16, 0], back: [0.6, 1] }], [0.3, 0.06, 0.36, k * 0.46, 0.53, 2.4, '#e8a63a', { kind: 'feather', pat: 'dots', pc: '#7fd0ff', b: 0.03 }]]) },
  },
  /** Raunvogel: hockt da wie ein Umhang und ahmt Stimmen nach */
  mimic: {
    body: [[0.62, 0.86, 0.6, 0, 0.72, 0.04, '#4a4652', { kind: 'feather', c2: '#77707f', at: 0.6, top: [0.62, 0.7], b: 0.1 }], [0.7, 0.24, 0.62, 0, 1.0, 0.02, '#35323d', { kind: 'feather', top: [0.8, 0.8], b: 0.08 }]],
    head: { at: [0, 1.1, -0.05], parts: [
      [0.42, 0.4, 0.4, 0, 1.28, -0.14, '#d8d2c4', { kind: 'feather', b: 0.12 }], [0.5, 0.2, 0.3, 0, 1.44, 0.02, '#35323d', { kind: 'feather', b: 0.08 }], ...eye(0.17, 1.3, -0.3, 0.14, '#1c1408'),
      [0.12, 0.12, 0.34, 0, 1.2, -0.46, '#c9853a', { kind: 'horn', front: [0.4, 0.4], r: [-0.3, 0, 0] }], ...M([0.1, 0.3, 0.05, 0.16, 1.6, 0.04, '#35323d', { kind: 'feather', r: [0.3, 0, -0.35] }]),
    ] },
    wing: { at: [0.3, 1.0, 0.05], parts: [[0.14, 0.78, 0.56, 0.36, 0.66, 0.08, '#3d3a46', { kind: 'feather', bot: [0.6, 0.5], b: 0.05 }], [0.1, 0.3, 0.24, 0.37, 0.2, 0.18, '#2a2832', { kind: 'feather', bot: [0.4, 0.4] }]] },
    tail: { at: [0, 0.4, 0.3], parts: [[0.34, 0.08, 0.6, 0, 0.28, 0.54, '#2a2832', { kind: 'feather', r: [0.4, 0, 0] }]] },
    legs: [leg([[-0.14, 0], [0.14, 0]], 0.08, 0.32, '#c9853a', '#8a5a28')],
  },
  /** Funkenschnabel: schwerer Schnabel wie ein Hammer; zwei fliegen aufeinander zu, dass es blitzt */
  clash: {
    body: [[0.4, 0.38, 0.86, 0, 0.36, 0, '#a8543a', { kind: 'feather', c2: '#f0d6a4', at: 0.5, back: [0.5, 0.5], b: 0.08 }]],
    head: { at: [0, 0.42, -0.4], parts: [[0.3, 0.32, 0.3, 0, 0.48, -0.55, '#a8543a', { kind: 'feather', b: 0.07 }], [0.34, 0.36, 0.5, 0, 0.46, -0.92, '#8d939c', { kind: 'metal', b: 0.06 }], [0.2, 0.12, 0.24, 0, 0.28, -0.74, '#6a7078', { kind: 'metal' }], ...eye(0.155, 0.54, -0.6, 0.08), [0.08, 0.26, 0.24, 0, 0.72, -0.46, '#ffb648', { kind: 'feather', r: [-0.4, 0, 0] }]] },
    wing: { at: [0.18, 0.44, 0], parts: [[0.62, 0.06, 0.52, 0.46, 0.44, 0.04, '#a8543a', { kind: 'feather', c2: '#f0d6a4', at: 0.5 }], [0.5, 0.05, 0.36, 0.96, 0.45, 0.12, '#5c2c22', { kind: 'feather', r: [0, -0.3, 0] }]] },
    tail: { at: [0, 0.36, 0.4], parts: [[0.3, 0.05, 0.5, 0, 0.36, 0.62, '#5c2c22', { kind: 'feather', back: [1.3, 1] }]] },
  },
  /** Windschlange: rot, mit Hautsegeln am ganzen Leib. Glieder hängen lose hintereinander (siehe AbyssLife) */
  serpent: {
    body: [[0.5, 0.42, 0.9, 0, 0.3, 0.1, '#c8323a', { kind: 'scale', c2: '#ffd9a0', at: 0.5, back: [0.85, 0.85], b: 0.08 }], [0.05, 0.26, 0.7, 0, 0.6, 0.12, '#ff8a3c', { kind: 'feather', top: [1, 0.6] }], ...M([0.7, 0.03, 0.66, 0.56, 0.32, 0.12, '#ff8a5a', { kind: 'skin', r: [0, -0.2, -0.12], pat: 'stripes', pc: '#c8323a' }])],
    head: { at: [0, 0.3, -0.3], parts: [
      [0.44, 0.34, 0.62, 0, 0.34, -0.62, '#d83a40', { kind: 'scale', c2: '#ffe2b0', at: 0.5, front: [0.6, 0.6], mouth: true, b: 0.09 }], ...eye(0.2, 0.44, -0.62, 0.11, '#2a1204'), ...M([0.06, 0.06, 0.6, 0.16, 0.56, -0.26, '#ffcf6a', { kind: 'horn', r: [-0.35, 0.2, 0] }]),
      ...M([0.4, 0.03, 0.34, 0.36, 0.36, -0.28, '#ff8a3c', { kind: 'skin', r: [0, -0.5, 0] }]), ...M([0.03, 0.03, 0.7, 0.14, 0.24, -1.12, '#ffcf6a', { kind: 'flat', r: [0, -0.35, 0] }]),
    ] },
  },
  /** Stachelwart: massig, voller Stacheln, ahnt jede Bewegung voraus */
  thorn: {
    body: [
      [1.0, 0.8, 1.3, 0, 0.86, 0.05, '#5d6472', { kind: 'skin', c2: '#a9adb0', at: 0.5, front: [0.8, 0.84], back: [0.72, 0.7], b: 0.16 }],
      ...[-0.36, 0, 0.36].flatMap((x, i) => [-0.4, -0.08, 0.24, 0.52].map((z, j) => [0.09, 0.72 - Math.abs(x) * 0.5 - j * 0.03, 0.09, x, 1.46 - Math.abs(x) * 0.4, z, (i + j) & 1 ? '#e8e0cc' : '#c9b98f', { kind: 'horn', top: [0.15, 0.15], r: [0.35, 0, -x * 1.3] }])),
      ...M([0.09, 0.09, 0.56, 0.54, 0.9, 0.25, '#e8e0cc', { kind: 'horn', back: [0.15, 0.15], r: [0, 0.7, 0] }]),
    ],
    head: { at: [0, 0.8, -0.6], parts: [
      [0.62, 0.5, 0.56, 0, 0.74, -0.88, '#6b7382', { kind: 'skin', c2: '#a9adb0', at: 0.5, front: [0.7, 0.7], mouth: true, b: 0.12 }], ...M([0.05, 0.1, 0.1, 0.27, 0.86, -0.98, '#ffb03a', { eyes: true, es: 0.07, kind: 'flat', glow: true }]),
      ...M([0.1, 0.1, 0.6, 0.22, 1.02, -0.92, '#e8e0cc', { kind: 'horn', back: [0.2, 0.2], r: [-0.9, 0, 0] }]), [0.14, 0.44, 0.14, 0, 1.14, -1.02, '#e8e0cc', { kind: 'horn', top: [0.2, 0.2], r: [0.35, 0, 0] }],
    ] },
    tail: { at: [0, 0.86, 0.66], parts: [[0.26, 0.24, 0.6, 0, 0.8, 0.95, '#5d6472', { kind: 'skin', back: [0.6, 0.6] }], ...M([0.07, 0.07, 0.4, 0.14, 0.84, 1.28, '#e8e0cc', { kind: 'horn', back: [0.2, 0.2], r: [0, 0.5, 0] }])] },
    legs: [leg([[-0.34, -0.36], [0.34, -0.36]], 0.26, 0.56, '#4c5260', '#33373f'), leg([[-0.34, 0.44], [0.34, 0.44]], 0.28, 0.56, '#4c5260', '#33373f')],
  },
  /** Säulenwandler: steht da wie eine Felssäule, darauf ein Stück Garten */
  pillar: {
    body: [
      [1.5, 1.5, 1.5, 0, 3.1, 0, '#8d99a4', { kind: 'rock', top: [1.06, 1.06], bot: [0.8, 0.8], b: 0.12 }], [1.72, 0.4, 1.72, 0, 4.0, 0, '#7f8b96', { kind: 'rock', b: 0.1 }], [1.6, 0.16, 1.6, 0, 4.24, 0, '#7fae58', { kind: 'wool', b: 0.05 }],
      [0.08, 0.5, 0.08, 0.6, 4.5, 0.55, '#6a4a2e', { kind: 'skin' }], [0.46, 0.4, 0.46, 0.6, 4.9, 0.55, '#8fbf55', { kind: 'wool', b: 0.12 }], ...[[-0.6, 0.5], [-0.66, -0.3], [0.62, -0.62]].map(([x, z], i) => [0.1, 0.18, 0.1, x, 4.36, z, i & 1 ? '#ffb0d8' : '#ffe08a', { kind: 'flat', glow: true }]),
    ],
    head: { at: [0, 2.6, -0.7], parts: [[0.7, 0.6, 0.4, 0, 2.62, -0.88, '#9aa6b0', { kind: 'rock', front: [0.8, 0.8], b: 0.08 }], ...M([0.13, 0.08, 0.04, 0.17, 2.7, -1.09, '#ffe9a0', { kind: 'flat', glow: true }])] },
    legs: ringOf(3, (a) => { const [x, z] = [Math.cos(a + 0.5) * 0.56, Math.sin(a + 0.5) * 0.56]; return { at: [[x, z]], y: 2.6, up: [[0.42, 1.3, 0.42, 0, 1.95, 0, '#808c97', { kind: 'rock', bot: [0.75, 0.75] }], [0.36, 1.3, 0.36, 0, 0.66, 0, '#8d99a4', { kind: 'rock', bot: [1.2, 1.2] }], [0.56, 0.16, 0.56, 0, 0.08, 0, '#6b7680', { kind: 'rock' }]] }; }),
  },
  /** Blütenlauscher: sieht zusammengefaltet aus wie eine große Blume */
  bloom: {
    body: [
      [0.3, 0.3, 0.3, 0, 0.34, 0, '#ffd86a', { kind: 'wool', b: 0.09 }], [0.34, 0.12, 0.34, 0, 0.16, 0, '#6aa884', { kind: 'skin', b: 0.04 }],
    ],
    head: { at: [0, 0.36, 0], parts: [...M([0.07, 0.1, 0.04, 0.08, 0.42, -0.16, '#2a1020', { eyes: true, es: 0.06, kind: 'flat' }]), [0.12, 0.04, 0.03, 0, 0.3, -0.16, '#8a2a50', { kind: 'flat' }], ...M([0.02, 0.3, 0.02, 0.06, 0.62, -0.04, '#ff9cc8', { kind: 'flat', r: [0.2, 0, -0.2] }])] },
    legs: ringOf(6, (a, i) => ({ at: [[Math.sin(a) * 0.12, -Math.cos(a) * 0.12]], y: 0.24, up: [[0.26, 0.04, 0.42, 0, 0.27, -0.22, i & 1 ? '#ff86c2' : '#ffb4d8', { kind: 'skin', front: [0.6, 1], pat: 'stripes', pc: '#fff0f6', b: 0.03 }]] })),
  },
  /** Nebelkrake: sitzt als Steinbeule an der Höhlenwand */
  fogpus: {
    body: [[0.8, 0.74, 0.8, 0, 0.66, 0, '#8d99a4', { kind: 'rock', c2: '#b4bec6', at: 0.6, top: [0.7, 0.7], b: 0.18, pat: 'dots', pc: '#6b7680' }], [0.3, 0.16, 0.3, 0.16, 1.02, 0.1, '#7f8b96', { kind: 'rock', b: 0.05 }]],
    head: { at: [0, 0.5, -0.3], parts: [...M([0.16, 0.16, 0.08, 0.2, 0.6, -0.4, '#ffe08a', { eyes: true, es: 0.1, kind: 'flat' }]), [0.18, 0.16, 0.2, 0, 0.36, -0.44, '#6b7680', { kind: 'skin', front: [0.7, 0.7] }]] },
    legs: ringOf(7, (a) => ({ at: [[Math.cos(a) * 0.28, Math.sin(a) * 0.28]], y: 0.34, up: [[0.17, 0.4, 0.17, Math.cos(a) * 0.2, 0.2, Math.sin(a) * 0.2, '#97a3ad', { kind: 'skin', r: [-Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7], bot: [0.7, 0.7] }], [0.12, 0.1, 0.12, Math.cos(a) * 0.42, 0.06, Math.sin(a) * 0.42, '#c98a8a', { kind: 'skin' }]] })),
  },
  /** Löcherling: flacher Nager der Wandhöhlen, liebt alles Süße */
  burrower: {
    body: [[0.4, 0.2, 0.56, 0, 0.18, 0, '#e8e2d6', { kind: 'fur', c2: '#fffaf0', at: 0.5, b: 0.08 }], [0.3, 0.05, 0.4, 0, 0.29, 0.02, '#b9a48a', { kind: 'fur' }]],
    head: { at: [0, 0.2, -0.24], parts: [[0.3, 0.2, 0.24, 0, 0.21, -0.36, '#e8e2d6', { kind: 'fur', b: 0.06, front: [0.7, 0.7] }], ...eye(0.13, 0.25, -0.4, 0.07), ...M([0.2, 0.24, 0.04, 0.17, 0.36, -0.26, '#f0b8b0', { kind: 'skin', r: [0, 0, -0.5], inner: '#ffd8d0', b: 0.02 }]), [0.05, 0.04, 0.04, 0, 0.2, -0.49, '#d87a80', { kind: 'flat' }]] },
    tail: { at: [0, 0.18, 0.28], parts: [[0.05, 0.05, 0.4, 0, 0.18, 0.46, '#f0b8b0', { kind: 'skin' }]] },
    legs: [leg([[-0.13, -0.14], [0.13, -0.14]], 0.08, 0.12, '#d6cfc0', '#f0b8b0'), leg([[-0.13, 0.16], [0.13, 0.16]], 0.09, 0.12, '#d6cfc0', '#f0b8b0')],
  },
  /** Reifkarpfen: schwimmt durch die Luft, sein Atem gefriert */
  frostfish: {
    body: [[0.34, 0.46, 0.86, 0, 0.4, 0, '#cfeaf6', { kind: 'scale', c2: '#ffffff', at: 0.55, front: [0.7, 0.7], back: [0.35, 0.5], b: 0.08, pat: 'patches', pc: '#5fb4d8' }], [0.04, 0.36, 0.5, 0, 0.67, 0.05, '#9fdcf4', { kind: 'skin', top: [1, 0.5], glow: true }]],
    head: { at: [0, 0.4, -0.42], parts: [[0.28, 0.34, 0.26, 0, 0.4, -0.54, '#e6f6fc', { kind: 'skin', mouth: true, front: [0.7, 0.7], b: 0.07 }], ...eye(0.14, 0.47, -0.52, 0.09), ...M([0.02, 0.02, 0.3, 0.1, 0.28, -0.74, '#5fb4d8', { kind: 'flat', r: [-0.4, -0.4, 0] }])] },
    wing: { at: [0.15, 0.34, -0.12], parts: [[0.5, 0.03, 0.26, 0.29, 0.32, 0, '#9fdcf4', { kind: 'skin', r: [0, -0.4, 0], glow: true }]] },
    tail: { at: [0, 0.4, 0.42], parts: [[0.04, 0.5, 0.44, 0, 0.4, 0.62, '#9fdcf4', { kind: 'skin', back: [1, 1.3], glow: true }]] },
  },
  /** Tintenschleier: treibt wie eine Blüte, verschwindet in einer dunklen Wolke */
  inkveil: {
    body: [[0.5, 0.36, 0.5, 0, 0.9, 0, '#5a3a6a', { kind: 'skin', c2: '#b07ac0', at: 0.6, top: [0.6, 0.6], b: 0.12 }], [0.16, 0.16, 0.16, 0, 0.68, 0, '#ffd070', { kind: 'flat', glow: true, b: 0.05 }]],
    legs: ringOf(6, (a, i) => ({ at: [[Math.cos(a) * 0.18, Math.sin(a) * 0.18]], y: 0.78, up: [[0.3, 0.7, 0.05, Math.cos(a) * 0.12, 0.42, Math.sin(a) * 0.12, i & 1 ? '#7a4a8c' : '#44305a', { kind: 'skin', r: [0, -a + 1.57, 0], bot: [1.5, 1], pat: 'dots', pc: '#ffcf70' }]] })),
  },
  /** Kreiselstein: sieht aus wie ein Findling, bis er sich dreht */
  spinner: {
    body: [[0.8, 0.34, 0.8, 0, 0.34, 0, '#6a5a44', { kind: 'rock', b: 0.1, bot: [0.7, 0.7] }], [0.62, 0.24, 0.62, 0, 0.6, 0, '#7f6c50', { kind: 'rock', b: 0.08 }], [0.36, 0.2, 0.36, 0, 0.8, 0, '#94805e', { kind: 'rock', b: 0.06 }], [0.14, 0.14, 0.14, 0, 0.95, 0, '#d9a93a', { kind: 'metal' }], ...ringOf(4, (a) => [0.16, 0.1, 0.34, Math.cos(a) * 0.44, 0.36, Math.sin(a) * 0.44, '#d9a93a', { kind: 'horn', r: [0, -a, 0] }])],
    head: { at: [0, 0.2, 0], parts: [...M([0.1, 0.08, 0.05, 0.14, 0.2, -0.32, '#ffcf5a', { eyes: true, es: 0.05, kind: 'flat', glow: true }])] },
  },
  /** Blendling: ein Funke mit Flügeln, der plötzlich aufleuchtet */
  dazzler: {
    body: [[0.26, 0.26, 0.4, 0, 0.3, 0, '#eef0ff', { kind: 'crystal', glow: true, b: 0.08 }], ...ringOf(5, (a) => [0.06, 0.34, 0.06, Math.cos(a) * 0.17, 0.3 + Math.sin(a) * 0.17, 0.06, '#b9a6ff', { kind: 'crystal', glow: true, r: [0, 0, a - 1.57] }])],
    head: { at: [0, 0.32, -0.2], parts: [[0.18, 0.18, 0.14, 0, 0.32, -0.26, '#cfd4ff', { kind: 'crystal', b: 0.05 }], ...eye(0.08, 0.34, -0.3, 0.06)] },
    wing: { at: [0.1, 0.36, 0], parts: [[0.52, 0.02, 0.3, 0.34, 0.37, -0.04, '#d4dcff', { kind: 'skin', r: [0, 0.2, 0], glow: true }], [0.36, 0.02, 0.24, 0.26, 0.36, 0.18, '#a894ff', { kind: 'skin', r: [0, -0.5, 0], glow: true }]] },
  },
  /** Astwerfer: langarmiger Kletterer, der ungebetene Gäste mit Nüssen bewirft */
  thrower: {
    body: [[0.46, 0.6, 0.38, 0, 0.62, 0, '#7a5a34', { kind: 'fur', c2: '#c8a870', at: 0.4, top: [1.1, 1], b: 0.1 }], [0.5, 0.2, 0.4, 0, 0.88, 0.04, '#6f9a44', { kind: 'wool', b: 0.06 }]],
    head: { at: [0, 0.96, -0.06], parts: [[0.38, 0.36, 0.34, 0, 1.1, -0.12, '#8a683e', { kind: 'fur', b: 0.09 }], [0.28, 0.22, 0.08, 0, 1.06, -0.3, '#e2c898', { kind: 'skin', mouth: true, b: 0.05 }], ...eye(0.09, 1.17, -0.31, 0.08), ...M([0.12, 0.14, 0.05, 0.22, 1.16, -0.08, '#e2c898', { kind: 'skin', b: 0.03 }]), [0.12, 0.2, 0.1, 0, 1.34, -0.1, '#6f9a44', { kind: 'feather' }]] },
    tail: { at: [0, 0.44, 0.18], parts: [[0.08, 0.08, 0.6, 0, 0.5, 0.38, '#7a5a34', { kind: 'fur', r: [-0.4, 0, 0] }], [0.08, 0.34, 0.08, 0, 0.74, 0.64, '#7a5a34', { kind: 'fur' }]] },
    legs: [{ at: [[-0.3, -0.02], [0.3, -0.02]], y: 0.84, up: [[0.13, 0.62, 0.14, 0, 0.54, 0, '#7a5a34', { kind: 'fur', bot: [0.8, 0.8] }], [0.16, 0.14, 0.18, 0, 0.18, -0.02, '#e2c898', { kind: 'skin', b: 0.04 }]] }, leg([[-0.14, 0.04], [0.14, 0.04]], 0.15, 0.36, '#7a5a34', '#e2c898')],
  },
  /** Pumpkröte: bläht sich zur Warnung auf und stößt eine Druckwelle aus */
  puffer: {
    body: [[0.8, 0.5, 0.8, 0, 0.36, 0.04, '#c85a8a', { kind: 'skin', c2: '#ffe0ec', at: 0.5, top: [0.75, 0.75], b: 0.16, pat: 'dots', pc: '#ff9cc8' }]],
    head: { at: [0, 0.4, -0.3], parts: [[0.66, 0.3, 0.3, 0, 0.44, -0.42, '#d86a98', { kind: 'skin', c2: '#ffe0ec', at: 0.5, mouth: true, b: 0.09 }], ...M([0.18, 0.18, 0.18, 0.22, 0.66, -0.36, '#d86a98', { kind: 'skin', b: 0.06 }]), ...M([0.05, 0.11, 0.11, 0.32, 0.67, -0.38, '#2a1204', { eyes: true, es: 0.08, kind: 'flat' }])] },
    wing: { at: [0.3, 0.36, -0.36], parts: [[0.3, 0.3, 0.3, 0.38, 0.36, -0.38, '#ffd0e2', { kind: 'skin', glow: true, b: 0.12 }]] },
    legs: [leg([[-0.32, -0.2], [0.32, -0.2]], 0.16, 0.2, '#c85a8a', '#ffd0e2'), leg([[-0.36, 0.3], [0.36, 0.3]], 0.22, 0.2, '#c85a8a', '#ffd0e2')],
  },
};
export const BEAST_SIZE = { mimic: 1.25, thorn: 1.35, pillar: 1.15, bloom: 1.5, fogpus: 1.2, burrower: 0.9, inkveil: 1, spinner: 1.2, dazzler: 0.8, thrower: 1, puffer: 1.05 };
export const BEAST_NAMES = {
  skylord: 'Himmelsschreiter', mimic: 'Raunvogel', clash: 'Funkenschnabel', serpent: 'Windschlange', thorn: 'Stachelwart', pillar: 'Säulenwandler', bloom: 'Blütenlauscher', fogpus: 'Nebelkrake', burrower: 'Löcherling', frostfish: 'Reifkarpfen', inkveil: 'Tintenschleier', spinner: 'Kreiselstein', dazzler: 'Blendling', thrower: 'Astwerfer', puffer: 'Pumpkröte',
};

// ------------------------------------------------------------------ Verhalten

export const turnTo = (a, b, k) => a + (((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI) * Math.min(1, k);
export const swing = (v, b, amp) => v.legs.forEach((n, i) => (n.rotation.x = Math.sin(b.walk + (i % 2 ? Math.PI : 0) + (i >> 1) * Math.PI) * amp));

/** Was den Tieren beim Spieler zur Verfügung steht */
export class Touch {
  constructor(game) {
    this.g = game;
    this.said = new Map();
  }
  /** wegstoßen: kein Schaden, nur Schwung */
  shove(x, z, power, up = 4) {
    const P = this.g.player,
      d = Math.hypot(P.pos.x - x, P.pos.z - z) || 1;
    if (P.seatPos || P.mount || P.flyHack) return;
    P.dash = { x: ((P.pos.x - x) / d) * power, z: ((P.pos.z - z) / d) * power, t: 0.22 };
    P.vel.y = Math.max(P.vel.y, up);
    this.flash('bump', 260);
  }
  /** kurzer Eindruck auf dem Bildschirm: bump, dazzle, ink, fog, frost */
  flash(kind, ms) {
    const hud = document.getElementById('hud');
    if (!hud || hud.querySelectorAll('.abyss-hit').length > 3) return;
    const e = document.createElement('div');
    e.className = 'abyss-hit ' + kind;
    e.style.animationDuration = ms + 'ms';
    hud.appendChild(e);
    setTimeout(() => e.remove(), ms);
  }
  tone(d, f0, f1, len, vol = 0.2, type = 'triangle', far = 40) {
    const s = this.g.sound,
      k = Math.max(0, 1 - d / far) * s.volume * vol;
    if (k > 0.002 && s._ensure()) s._tone(s.ctx.currentTime, len, type, f0, f1, k);
  }
  hiss(d, f0, f1, len, vol = 0.4, far = 40) {
    const s = this.g.sound,
      k = Math.max(0, 1 - d / far) * s.volume * vol;
    if (k > 0.002 && s._ensure()) s._noise(s.ctx.currentTime, len, 'bandpass', f0, f1, k);
  }
  /** beim ersten Mal erklären, was gerade passiert ist */
  tell(id, text) {
    const list = (this.g.playerState.deepPlaces ||= []),
      k = 'vorago:beast:' + id;
    if (list.includes(k)) return;
    list.push(k);
    this.g.ui.toast(text, 'info', 7000);
    if (list.filter((q) => q.startsWith('vorago:beast:')).length >= 8) this.g.achievements?.unlock('abyss_beasts');
  }
}

/** Schritt auf dem Boden; false = dort geht es nicht weiter */
export function step(L, b, pace, dt, ahead = 0.7) {
  const sx = Math.sin(b.yaw),
    sz = Math.cos(b.yaw),
    y = L.ground(b.x + sx * ahead, b.y, b.z + sz * ahead);
  if (y === null) return false;
  b.x += sx * pace * dt;
  b.z += sz * pace * dt;
  b.top = L.ground(b.x, b.y, b.z) ?? b.top;
  b.walk += dt * pace * 6;
  return true;
}
export const rest = (b, dt) => (b.y += ((b.top ?? b.y) - b.y) * Math.min(1, dt * 7));

/** Verhalten je Art: (Leben, Tier, dt, Spieler, Abstand, Touch) */
export const BEHAVE = {
  // steht völlig still und ruft mit fremder Stimme; kommt man nah, fliegt er auf
  mimic(L, b, dt, p, d, T) {
    const v = b.v,
      t = L.t + b.k;
    b.cool = (b.cool ?? 3 + b.k) - dt;
    if (b.flee > 0) {
      b.flee -= dt;
      const a = b.a0 + (9 - b.flee) * 0.5,
        h = Math.sin(((9 - b.flee) / 9) * Math.PI);
      b.x = b.home[0] + Math.cos(a) * h * 13;
      b.z = b.home[2] + Math.sin(a) * h * 13;
      b.y = b.home[1] + h * 15;
      b.yaw = Math.atan2(-Math.sin(a), Math.cos(a));
      v.wings.forEach((n, i) => (n.rotation.z = (i ? 1 : -1) * (1.2 + Math.sin(t * 9) * 0.6)));
      if (b.flee <= 0) (b.x = b.home[0]), (b.y = b.home[1]), (b.z = b.home[2]);
      return;
    }
    v.wings.forEach((n) => (n.rotation.z *= 0.9));
    b.yaw = turnTo(b.yaw, Math.atan2(p.x - b.x, p.z - b.z), dt * 1.4);
    v.head.rotation.z = Math.sin(t * 0.5) > 0.6 ? 0.5 : 0;
    if (d < 5) {
      (b.flee = 9), (b.a0 = L.t);
      T.hiss(d, 700, 260, 0.7, 0.7);
      T.tone(d, 620, 240, 0.5, 0.25, 'sawtooth');
      if (d < 3.4) T.shove(b.x, b.z, 7, 3);
      T.tell('mimic', 'Ein Raunvogel! Er ahmt Stimmen nach und lockt Taucher vom Weg.');
    } else if (d < 46 && b.cool <= 0) {
      b.cool = 14 + ((b.k * 7) % 12);
      // Stimme aus dem Nebel: mal ein Mitspieler, mal ein Ruf
      const names = [...(T.g.state.players?.values?.() || [])].map((q) => q.name).filter((n) => n && n !== T.g.profile?.name),
        say = ['Hier drüben …', 'Komm her …', 'Hallo? Ist da wer?', 'Hilf mir hoch …'][Math.floor(L.t) % 4];
      T.whisper?.(names.length && Math.random() < 0.6 ? names[Math.floor(Math.random() * names.length)] : '???', say);
      for (let i = 0; i < 4; i++) setTimeout(() => T.tone(d, 210 + ((i * 53) % 90), 180 + ((i * 31) % 70), 0.22, 0.3, 'triangle', 60), i * 190);
    }
  },
  // Revier: stellt sich in den Weg, noch bevor man abbiegt
  thorn(L, b, dt, p, d, T) {
    const v = b.v,
      P = T.g.player;
    b.cool = (b.cool || 0) - dt;
    let moving = false;
    if (d < 15) {
      if (!b.alert) {
        b.alert = true;
        T.hiss(d, 300, 900, 0.8, 0.5);
        T.tell('thorn', 'Ein Stachelwart bewacht sein Revier. Er ahnt jede Bewegung. Geh langsam außen herum!');
      }
      // wohin der Spieler in einer Sekunde will, aber nie weit weg vom eigenen Platz
      const tx = p.x + P.vel.x * 0.9,
        tz = p.z + P.vel.z * 0.9,
        fx = b.home[0] + (tx - b.home[0]) * 0.55,
        fz = b.home[2] + (tz - b.home[2]) * 0.55,
        go = Math.hypot(fx - b.x, fz - b.z);
      if (go > 0.5 && d > 2) {
        b.yaw = turnTo(b.yaw, Math.atan2(fx - b.x, fz - b.z), dt * 7);
        moving = step(L, b, Math.min(5.2, go * 2.4), dt, 1.1);
      } else b.yaw = turnTo(b.yaw, Math.atan2(p.x - b.x, p.z - b.z), dt * 6);
      if (d < 2.7 && b.cool <= 0) {
        b.cool = 1.6;
        T.shove(b.x, b.z, 11, 5);
        T.tone(d, 160, 70, 0.35, 0.5, 'square');
      }
    } else {
      b.alert = d < 22 && b.alert;
      const hx = b.home[0] - b.x,
        hz = b.home[2] - b.z;
      if (Math.hypot(hx, hz) > 1.5) (b.yaw = turnTo(b.yaw, Math.atan2(hx, hz), dt * 2)), (moving = step(L, b, 1.1, dt, 1.1));
    }
    rest(b, dt);
    swing(v, b, moving ? 0.4 : 0);
    v.body.scaling.y = v.body.scaling.x * (b.alert ? 1.08 + Math.sin(L.t * 14) * 0.015 : 1);
    if (v.tail) v.tail.rotation.y = Math.sin(L.t * (b.alert ? 9 : 1.5) + b.k) * 0.3;
  },
  // Felssäule auf drei Beinen; man kann auf ihr mitreiten
  pillar(L, b, dt, p, d, T) {
    const v = b.v,
      P = T.g.player,
      up = P.mount && b === L.ride,
      led = !up && followStride(b, dt);
    if (led) b.wait = 5;
    else if (up || b.go > 0) {
      b.go -= dt;
      // Ein Reiter lenkt mit dem Blick, sonst zieht er seine Runde
      if (up) b.want = P.yaw;
      b.yaw = turnTo(b.yaw, b.want, dt * (up ? 0.9 : 0.4));
      const walk = !up || T.g.input.moveAxes()[1] > 0.1;
      if (walk && !step(L, b, up ? 3.4 : 0.7, dt, 2.4)) (b.want = b.yaw + 1.6 + Math.random()), up || (b.go = 3);
      else if (walk) b.walk += dt * 0.6;
      b.moves = walk;
      if (walk && Math.floor(b.walk / 3.14) !== b.beat) (b.beat = Math.floor(b.walk / 3.14)), T.tone(d, 58, 34, 0.35, 0.8, 'sine', 34);
    } else {
      b.moves = false;
      if ((b.wait -= dt) <= 0) (b.wait = 9 + Math.random() * 16), (b.go = 6 + Math.random() * 9), (b.want = Math.hypot(b.home[0] - b.x, b.home[2] - b.z) > 34 ? Math.atan2(b.home[0] - b.x, b.home[2] - b.z) : Math.random() * 6.28);
    }
    if (up) sendStride(T.g, b, dt);
    if (!led) rest(b, dt);
    const k = b.moves ? 1 : 0;
    b.lift = (b.lift || 0) + (k - (b.lift || 0)) * Math.min(1, dt * 2);
    v.legs.forEach((n, i) => (n.rotation.x = Math.sin(b.walk * 0.5 + i * 2.1) * 0.26 * b.lift));
    // in Ruhe sinkt er zusammen: Dann sieht man nur eine Säule
    v.body.position.y = Math.abs(Math.sin(b.walk * 0.5)) * 0.12 * b.lift;
    v.head.setEnabled(b.lift > 0.2);
    if (up) P.mount = [b.x, b.y + v.body.position.y + 4.32 * v.body.scaling.x, b.z];
  },
  // Blume … bis man danebensteht
  bloom(L, b, dt, p, d, T) {
    const v = b.v;
    b.open = b.open || 0;
    if (d < 2.6 && b.open <= 0) {
      b.open = 7;
      b.want = Math.atan2(b.x - p.x, b.z - p.z);
      T.tone(d, 700, 1500, 0.28, 0.35, 'square');
      T.flash('bump', 220);
      T.tell('bloom', 'Das war gar keine Blume, sondern ein Blütenlauscher!');
    }
    const awake = b.open > 0;
    let moving = false;
    if (awake) {
      b.open -= dt;
      b.yaw = turnTo(b.yaw, b.want, dt * 8);
      moving = step(L, b, b.open > 4 ? 4.4 : 0.6, dt, 0.8);
      if (!moving) b.want += 1.3;
    }
    rest(b, dt);
    b.show = (b.show || 0) + ((awake ? 1 : 0) - (b.show || 0)) * Math.min(1, dt * 9);
    v.legs.forEach((n, i) => {
      const a = (i / 6) * Math.PI * 2;
      n.rotation.y = -a;
      // Blütenblätter: zu = Blume, auf dem Lauf nach unten geklappt wie Beine
      n.rotation.x = 0.62 - b.show * (1.25 + (moving ? Math.sin(b.walk * 3 + i * 1.9) * 0.5 : 0));
    });
    v.body.position.y = b.show * 0.24 + (moving ? Math.abs(Math.sin(b.walk * 3)) * 0.2 : 0);
    v.head.setEnabled(b.show > 0.15);
  },
  // sitzt getarnt da und vernebelt die Sicht
  fogpus(L, b, dt, p, d, T) {
    b.cool = (b.cool || 0) - dt;
    b.yaw = turnTo(b.yaw, Math.atan2(p.x - b.x, p.z - b.z), dt * 2);
    if (d < 6 && b.cool <= 0) {
      b.cool = 12;
      b.puff = 1;
      T.hiss(d, 1600, 300, 1.4, 0.6);
      T.flash('fog', 4200);
      T.tell('fogpus', 'Eine Nebelkrake! Ihre Wolke ist harmlos, aber man sieht die Hand vor Augen nicht.');
    }
    b.puff = Math.max(0, (b.puff || 0) - dt * 0.6);
    if (b.puff > 0.4 && Math.random() < dt * 40) T.g.effects.burst(b.x + (Math.random() - 0.5) * 3, b.y + 0.6 + Math.random() * 1.6, b.z + (Math.random() - 0.5) * 3, '#e4eaee', 3, 1.4);
    const s = b.v.body.scaling.x;
    b.v.body.scaling.y = s * (1 + b.puff * 0.35 + Math.sin(L.t * 1.4 + b.k) * 0.03);
    b.v.head.setEnabled(d < 9);
    b.v.legs.forEach((n, i) => (n.rotation.y = Math.sin(L.t * 0.8 + i) * 0.12));
  },
  // huscht, putzt sich, flitzt davon
  burrower(L, b, dt, p, d) {
    const scared = d < 4.5;
    if (scared) (b.want = Math.atan2(b.x - p.x, b.z - p.z) + Math.sin(b.k) * 0.6), (b.go = Math.max(b.go, 0.7));
    else if (b.go <= 0 && (b.wait -= dt) <= 0) (b.go = 0.4 + Math.random() * 1.1), (b.wait = 0.8 + Math.random() * 3), (b.want = Math.hypot(b.home[0] - b.x, b.home[2] - b.z) > 6 ? Math.atan2(b.home[0] - b.x, b.home[2] - b.z) : Math.random() * 6.28);
    let moving = false;
    if (b.go > 0) (b.go -= dt), (b.yaw = turnTo(b.yaw, b.want, dt * 10)), (moving = step(L, b, scared ? 4.6 : 2, dt, 0.5)), moving || (b.want += 1.5);
    rest(b, dt);
    swing(b.v, b, moving ? 0.7 : 0);
    // Männchen machen
    b.sit = (b.sit || 0) + ((!moving && d > 7 && Math.sin(L.t * 0.7 + b.k) > 0.3 ? 1 : 0) - (b.sit || 0)) * Math.min(1, dt * 6);
    b.v.body.rotation.x = -b.sit * 0.7;
    b.v.body.position.y = b.sit * 0.12;
  },
  // liegt wie ein Stein da, kreiselt los und rempelt
  spinner(L, b, dt, p, d, T) {
    const v = b.v;
    b.spin = b.spin || 0;
    b.cool = (b.cool || 0) - dt;
    if (b.go <= 0 && d < 8 && b.cool <= 0) {
      (b.go = 3.4), (b.want = Math.atan2(p.x - b.x, p.z - b.z)), (b.cool = 9);
      T.tone(d, 120, 520, 1.1, 0.25, 'sawtooth');
    }
    if (b.go > 0) {
      b.go -= dt;
      b.spin = Math.min(1, b.spin + dt * 1.3);
      if (b.spin > 0.8) {
        if (d > 2) b.want = turnTo(b.want, Math.atan2(p.x - b.x, p.z - b.z), dt * 1.2);
        const keep = b.yaw;
        b.yaw = b.want;
        if (!step(L, b, 6.5, dt, 0.8)) b.go = 0;
        b.yaw = keep;
        if (d < 1.5) T.shove(b.x, b.z, 9, 4), (b.go = 0), T.tone(d, 240, 90, 0.2, 0.5, 'square'), T.tell('spinner', 'Kreiselsteine sehen aus wie Findlinge, bis man ihnen zu nahe kommt.');
      }
    } else b.spin = Math.max(0, b.spin - dt * 0.6);
    rest(b, dt);
    v.body.rotation.y = Math.PI + (b.turn = (b.turn || 0) + dt * 26 * b.spin * b.spin);
    v.body.position.y = b.spin * 0.12;
    v.head.setEnabled(b.spin < 0.4 && d < 12 && Math.sin(L.t * 0.8 + b.k) > 0);
  },
  // wirft mit Nüssen
  thrower(L, b, dt, p, d, T) {
    const v = b.v;
    b.cool = (b.cool ?? 2) - dt;
    if (d < 20) b.yaw = turnTo(b.yaw, Math.atan2(p.x - b.x, p.z - b.z), dt * 5);
    if (d < 17 && d > 2.5 && b.cool <= 0 && !L.nut) {
      b.cool = 3.6 + Math.random() * 3;
      b.arm = 1;
      const t = 0.35 + d * 0.045,
        P = T.g.player;
      // auf die Stelle, an der man gleich ist, mit etwas Glück daneben
      const [tx, tz] = [p.x + P.vel.x * t * 0.7, p.z + P.vel.z * t * 0.7];
      L.nut = { x: b.x, y: b.y + 1.5, z: b.z, vx: (tx - b.x) / t, vz: (tz - b.z) / t, vy: (p.y + 1 - b.y - 1.5) / t + 4.9 * t, t: 0, from: b };
      T.tone(d, 520, 760, 0.12, 0.25, 'square');
      T.tell('thrower', 'Astwerfer mögen keine Gäste. Ihre Nüsse schubsen nur, aber pass auf die Kante auf!');
    }
    b.arm = Math.max(0, (b.arm || 0) - dt * 2);
    const hop = d > 20 && Math.sin(L.t * 1.3 + b.k) > 0.8 ? Math.abs(Math.sin(L.t * 9)) * 0.3 : 0;
    v.body.position.y = hop;
    v.legs.forEach((n, i) => (n.rotation.x = i === 1 ? -b.arm * 2.6 : i === 0 ? Math.sin(L.t * 2 + b.k) * 0.2 : 0));
    if (v.tail) v.tail.rotation.y = Math.sin(L.t * 1.8 + b.k) * 0.5;
  },
  // Kehlsack füllt sich als Warnung, dann kommt die Druckwelle
  puffer(L, b, dt, p, d, T) {
    const v = b.v;
    b.cool = (b.cool || 0) - dt;
    b.yaw = turnTo(b.yaw, Math.atan2(p.x - b.x, p.z - b.z), dt * (d < 14 ? 2 : 0));
    const was = b.air || 0;
    b.air = d < 7.5 && b.cool <= 0 ? was + dt / 2.6 : Math.max(0, was - dt * 0.8);
    if (b.air > 0.05 && Math.floor(b.air * 5) !== Math.floor(was * 5) && b.air > was) T.tone(d, 90 + b.air * 60, 140 + b.air * 90, 0.3, 0.4, 'sine');
    if (b.air >= 1) {
      (b.air = 0), (b.cool = 6);
      T.hiss(d, 500, 90, 0.7, 1);
      T.tone(d, 110, 44, 0.5, 0.7, 'sine');
      if (d < 8.5) T.shove(b.x, b.z, 13 - d * 0.8, 6);
      for (let i = 0; i < 12; i++) T.g.effects.burst(b.x + Math.cos(i * 0.52) * 2, b.y + 0.4, b.z + Math.sin(i * 0.52) * 2, '#ffd0e2', 2, 2);
      T.tell('puffer', 'Pumpkröten warnen erst: Bläht sich die Kehle, geh lieber ein Stück zurück.');
    }
    v.wings.forEach((n) => n.scaling.setAll(0.35 + b.air * 1.5 + Math.sin(L.t * 2 + b.k) * 0.06));
    v.body.scaling.y = v.body.scaling.x * (1 + b.air * 0.12);
    b.y = b.top ?? b.y;
  },
};
/** Arten, die über der Terrasse schweben statt zu laufen, und was sie tun, wenn man ihnen nahe kommt */
export const HOVER = {
  inkveil(L, b, dt, p, d, T) {
    b.cool = (b.cool || 0) - dt;
    if (d < 4 && b.cool <= 0) {
      b.cool = 11;
      T.flash('ink', 3400);
      T.hiss(d, 400, 120, 1.1, 0.5);
      b.away = 4;
      T.tell('inkveil', 'Tintenschleier hüllen alles in Dunkel, wenn man sie erschreckt.');
    }
  },
  dazzler(L, b, dt, p, d, T) {
    b.cool = (b.cool || 0) - dt;
    if (d < 5 && b.cool <= 0) {
      b.cool = 9;
      b.away = 3;
      T.flash('dazzle', 1500);
      T.tone(d, 1300, 2600, 0.5, 0.2, 'sine');
      T.tell('dazzler', 'Ein Blendling! Schau nicht direkt hin, wenn er zu funkeln beginnt.');
    }
  },
};
