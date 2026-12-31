/**
 * Weitere Bewohner des Abgrunds, je Ring zwei mit einer Eigenheit, die es sonst nirgends gibt: Sie führen zu Schätzen,
 * heben ab, erstarren unter dem Blick, springen einem nach, zerspringen und entstehen neu, spiegeln jede Bewegung …
 * Alle sind friedlich. Modelle wie in AnimalPaint.js (Kopf nach -z), Aufbau wie in AbyssBeasts.js.
 */
import { M, leg, eye, ringOf, turnTo, swing, step, rest } from './AbyssBeasts.js';
import { BLOCKS } from './BlockRegistry.js';

// prettier-ignore
export const MORE_MODELS = {
  /** Laternenkäfer: läuft zum nächsten Schatz oder Relikt voraus */
  lanternback: {
    body: [[0.5, 0.26, 0.72, 0, 0.32, 0, '#35564a', { kind: 'metal', b: 0.09, front: [0.8, 0.8] }], ...M([0.24, 0.1, 0.66, 0.12, 0.46, 0.03, '#4f8a6a', { kind: 'metal', b: 0.05, pat: 'dots', pc: '#ffd98a' }])],
    head: { at: [0, 0.3, -0.34], parts: [[0.32, 0.2, 0.2, 0, 0.3, -0.42, '#26403a', { kind: 'metal', b: 0.05 }], ...eye(0.13, 0.35, -0.5, 0.08, '#101418'), ...M([0.03, 0.03, 0.3, 0.08, 0.42, -0.6, '#26403a', { kind: 'flat', r: [0.5, -0.3, 0] }])] },
    tail: { at: [0, 0.4, 0.34], parts: [[0.07, 0.07, 0.2, 0, 0.42, 0.4, '#26403a', { kind: 'flat' }], [0.3, 0.32, 0.3, 0, 0.5, 0.58, '#ffd27a', { kind: 'crystal', glow: true, b: 0.07 }], [0.34, 0.06, 0.34, 0, 0.68, 0.58, '#35564a', { kind: 'metal' }]] },
    legs: [-0.22, 0, 0.22].map((z) => ({ at: [[-0.22, z], [0.22, z]], y: 0.28, up: [[0.24, 0.06, 0.06, -0.1, 0.28, 0, '#26403a', { kind: 'flat' }], [0.05, 0.3, 0.05, -0.21, 0.15, 0, '#26403a', { kind: 'flat' }]] })),
  },
  /** Wolkenschaf: bläht sich auf und schwebt davon, wenn man ihm zu nahe kommt */
  cloudsheep: {
    body: [[0.92, 0.7, 1.05, 0, 0.78, 0.04, '#f6f7ff', { kind: 'wool', b: 0.2 }], [0.66, 0.24, 0.74, 0, 1.18, 0.06, '#ffffff', { kind: 'wool', b: 0.1 }], ...M([0.3, 0.4, 0.6, 0.46, 0.8, 0.1, '#e8ecfb', { kind: 'wool', b: 0.12 }])],
    head: { at: [0, 0.86, -0.46], parts: [[0.32, 0.36, 0.3, 0, 0.86, -0.62, '#5a5468', { kind: 'fur', b: 0.07, front: [0.8, 0.8] }], [0.36, 0.16, 0.24, 0, 1.06, -0.56, '#ffffff', { kind: 'wool', b: 0.06 }], ...eye(0.14, 0.9, -0.72, 0.08), ...M([0.24, 0.1, 0.06, 0.24, 0.92, -0.54, '#6a6478', { kind: 'fur', r: [0, 0, -0.3] }])] },
    tail: { at: [0, 0.8, 0.54], parts: [[0.24, 0.24, 0.2, 0, 0.82, 0.6, '#ffffff', { kind: 'wool', b: 0.07 }]] },
    legs: [leg([[-0.24, -0.28], [0.24, -0.28]], 0.12, 0.5, '#5a5468', '#3a3646'), leg([[-0.24, 0.32], [0.24, 0.32]], 0.12, 0.5, '#5a5468', '#3a3646')],
  },
  /** Blattschleicherin: bewegt sich nur, wenn man nicht hinsieht */
  leafmantis: {
    body: [
      [0.24, 0.22, 1.1, 0, 0.78, 0.22, '#5f8f36', { kind: 'skin', c2: '#a8c860', at: 0.4, back: [0.4, 0.5], b: 0.06 }], [0.17, 0.72, 0.17, 0, 1.12, -0.36, '#6fa03c', { kind: 'skin', r: [-0.22, 0, 0], b: 0.04 }],
      ...M([0.44, 0.04, 1.0, 0.2, 0.93, 0.3, '#8fc052', { kind: 'feather', r: [0, 0, -0.35], back: [0.4, 1], pat: 'stripes', pc: '#6a9a38' }]), ...M([0.3, 0.03, 0.5, 0.16, 1.02, 0.02, '#b8d86a', { kind: 'feather', r: [0, 0.2, -0.5] }]),
    ],
    head: { at: [0, 1.46, -0.44], parts: [[0.34, 0.2, 0.2, 0, 1.5, -0.5, '#7fb046', { kind: 'skin', bot: [0.4, 0.7], b: 0.05 }], ...M([0.12, 0.14, 0.12, 0.16, 1.56, -0.52, '#ffe07a', { kind: 'flat', glow: true, b: 0.04 }]), ...M([0.02, 0.4, 0.02, 0.05, 1.76, -0.46, '#5f8f36', { kind: 'flat', r: [0.35, 0, -0.3] }])] },
    legs: [
      ...[-0.06, 0.44].map((z) => ({ at: [[-0.1, z], [0.1, z]], y: 0.76, up: [[0.42, 0.05, 0.05, -0.18, 0.84, 0, '#5f8f36', { kind: 'flat', r: [0, 0, -0.4] }], [0.045, 0.92, 0.045, -0.37, 0.46, 0, '#5f8f36', { kind: 'flat' }]] })),
      { at: [[-0.1, -0.44], [0.1, -0.44]], y: 1.22, up: [[0.08, 0.1, 0.46, 0, 1.2, -0.18, '#7fb046', { kind: 'skin', r: [0.4, 0, 0] }], [0.06, 0.42, 0.09, 0, 1.12, -0.38, '#a8c860', { kind: 'horn', r: [-0.3, 0, 0], bot: [0.4, 0.4] }]] },
    ],
  },
  /** Wurzelläufer: stakst auf sechs meterhohen Beinen über alles hinweg */
  strider: {
    body: [[0.34, 0.3, 1.5, 0, 2.1, 0, '#6a4630', { kind: 'skin', c2: '#8f6a48', at: 0.4, front: [0.7, 0.8], back: [0.4, 0.5], b: 0.07 }], [0.3, 0.12, 1.1, 0, 2.28, 0, '#7fae4a', { kind: 'wool', b: 0.04 }], ...[-0.3, 0.05, 0.4].map((z, i) => [0.05, 0.3, 0.05, i % 2 ? 0.06 : -0.05, 2.46, z, '#e8d080', { kind: 'flat', glow: true }])],
    head: { at: [0, 2.1, -0.72], parts: [[0.26, 0.24, 0.34, 0, 2.08, -0.86, '#7a5238', { kind: 'skin', front: [0.6, 0.6], b: 0.05 }], ...eye(0.12, 2.14, -0.9, 0.09, '#ffd98a'), ...M([0.03, 0.03, 0.6, 0.07, 2.3, -1.2, '#6a4630', { kind: 'flat', r: [0.5, -0.3, 0] }])] },
    legs: [-0.5, 0, 0.5].map((z) => ({ at: [[-0.12, z], [0.12, z]], y: 2.08, up: [[0.95, 0.09, 0.09, -0.4, 2.28, 0, '#6a4630', { kind: 'skin', r: [0, 0, -0.45] }], [0.07, 2.5, 0.07, -0.82, 1.25, 0, '#5a3a28', { kind: 'skin', bot: [0.6, 0.6] }]] })),
  },
  /** Echohase: springt, sobald man selbst springt */
  echohare: {
    body: [[0.4, 0.42, 0.56, 0, 0.36, 0.06, '#9aa6b2', { kind: 'fur', c2: '#e6ecf0', at: 0.4, b: 0.11 }]],
    head: { at: [0, 0.52, -0.2], parts: [[0.32, 0.3, 0.3, 0, 0.62, -0.3, '#a8b4c0', { kind: 'fur', b: 0.08 }], ...eye(0.13, 0.66, -0.4, 0.09, '#2a3a4a'), [0.06, 0.05, 0.03, 0, 0.58, -0.46, '#e8a0a8', { kind: 'flat' }], ...M([0.17, 0.78, 0.05, 0.14, 1.08, -0.22, '#8a96a4', { kind: 'skin', r: [0.2, 0, -0.28], inner: '#f0c8d0', top: [0.6, 1], b: 0.02 }])] },
    tail: { at: [0, 0.4, 0.32], parts: [[0.16, 0.16, 0.14, 0, 0.42, 0.36, '#ffffff', { kind: 'wool', b: 0.05 }]] },
    legs: [leg([[-0.12, -0.12], [0.12, -0.12]], 0.1, 0.2, '#9aa6b2', '#e6ecf0'), leg([[-0.15, 0.2], [0.15, 0.2]], 0.15, 0.24, '#8a96a4', '#e6ecf0')],
  },
  /** Schirmling: treibt wie ein Pusteblumensamen durch den Dunst */
  drifter: {
    body: [[0.16, 0.26, 0.16, 0, 0.2, 0, '#c8b48a', { kind: 'skin', bot: [0.4, 0.4], b: 0.04 }], ...eye(0.05, 0.24, -0.08, 0.05), [0.03, 0.62, 0.03, 0, 0.6, 0, '#e8e4d8', { kind: 'flat' }], [0.1, 0.1, 0.1, 0, 0.92, 0, '#ffffff', { kind: 'wool', glow: true }], ...ringOf(9, (a) => [0.5, 0.02, 0.05, Math.cos(a) * 0.23, 1.02, Math.sin(a) * 0.23, '#f4f8ff', { kind: 'feather', glow: true, r: [0, -a, 0.42] }])],
  },
  /** Nektarbär: döst satt neben den Kelchen, wälzt sich und gähnt */
  nectarbear: {
    body: [[0.86, 0.72, 0.98, 0, 0.62, 0.06, '#e2a24a', { kind: 'fur', c2: '#fff0cc', at: 0.42, b: 0.2 }], [0.5, 0.12, 0.5, 0, 1.0, 0.1, '#ff9cc8', { kind: 'feather', b: 0.04 }]],
    head: { at: [0, 0.78, -0.4], parts: [[0.6, 0.5, 0.46, 0, 0.84, -0.6, '#ecb05a', { kind: 'fur', b: 0.14 }], [0.28, 0.2, 0.14, 0, 0.74, -0.84, '#fff0cc', { kind: 'fur', mouth: true, b: 0.05 }], [0.1, 0.07, 0.05, 0, 0.83, -0.91, '#8a3a5a', { kind: 'flat' }], ...eye(0.17, 0.92, -0.83, 0.08), ...M([0.18, 0.18, 0.09, 0.22, 1.12, -0.56, '#d08a34', { kind: 'fur', inner: '#ffc6de', b: 0.05 }]), ...ringOf(5, (a) => [0.16, 0.05, 0.16, Math.cos(a) * 0.11, 1.12, -0.6 + Math.sin(a) * 0.11, '#ffb4d8', { kind: 'feather' }])] },
    tail: { at: [0, 0.6, 0.5], parts: [[0.18, 0.18, 0.14, 0, 0.64, 0.56, '#d08a34', { kind: 'fur', b: 0.05 }]] },
    legs: [leg([[-0.28, -0.26], [0.28, -0.26]], 0.24, 0.36, '#d08a34', '#7a4a20'), leg([[-0.28, 0.34], [0.28, 0.34]], 0.26, 0.36, '#d08a34', '#7a4a20')],
  },
  /** Blütentänzer: Kranich mit Blütenschweif; dreht Pirouetten, wenn man ihm ruhig zusieht */
  dancer: {
    body: [[0.36, 0.34, 0.74, 0, 1.1, 0.04, '#fff4fa', { kind: 'feather', c2: '#ffc0dc', at: 0.45, back: [0.5, 0.6], b: 0.09 }]],
    head: { at: [0, 1.2, -0.28], parts: [[0.11, 0.7, 0.12, 0, 1.52, -0.36, '#fff4fa', { kind: 'feather', r: [-0.12, 0, 0], b: 0.03 }], [0.17, 0.17, 0.24, 0, 1.92, -0.46, '#fff4fa', { kind: 'feather', b: 0.05 }], [0.05, 0.05, 0.36, 0, 1.9, -0.72, '#e8a63a', { kind: 'horn', front: [0.3, 0.3] }], ...eye(0.08, 1.95, -0.5, 0.05), [0.1, 0.08, 0.16, 0, 2.03, -0.44, '#e0407a', { kind: 'feather' }]] },
    wing: { at: [0.15, 1.2, -0.06], parts: [[0.6, 0.05, 0.5, 0.4, 1.2, 0.02, '#ffe4f0', { kind: 'feather' }], [0.5, 0.04, 0.36, 0.88, 1.2, 0.1, '#ff8ab8', { kind: 'feather', r: [0, -0.25, 0] }]] },
    tail: { at: [0, 1.1, 0.36], parts: [-2, -1, 0, 1, 2].map((k) => [0.13, 0.03, 0.8, k * 0.13, 1.16, 0.7, k % 2 ? '#ff8ab8' : '#ffd0e4', { kind: 'feather', r: [-0.35, k * 0.28, 0], back: [1.6, 1], pat: 'dots', pc: '#fff0a8' }]) },
    legs: [{ at: [[-0.1, 0.06], [0.1, 0.06]], y: 1.0, up: [[0.045, 1.02, 0.045, 0, 0.52, 0, '#c8606a', { kind: 'flat' }], [0.12, 0.03, 0.2, 0, 0.02, -0.06, '#c8606a', { kind: 'flat' }]] }],
  },
  /** Eisflitzer: nimmt Anlauf und rutscht auf dem Bauch */
  skater: {
    body: [[0.5, 0.42, 1.0, 0, 0.27, 0.04, '#4a6a92', { kind: 'skin', c2: '#f2f8ff', at: 0.5, back: [0.45, 0.5], front: [0.85, 0.9], b: 0.13, pat: 'dots', pc: '#8fb4d8' }]],
    head: { at: [0, 0.4, -0.4], parts: [[0.38, 0.36, 0.36, 0, 0.5, -0.54, '#4a6a92', { kind: 'skin', c2: '#f2f8ff', at: 0.5, b: 0.1 }], [0.2, 0.13, 0.12, 0, 0.44, -0.74, '#f2f8ff', { kind: 'skin', b: 0.04 }], [0.07, 0.05, 0.03, 0, 0.48, -0.81, '#1c2430', { kind: 'flat' }], ...eye(0.13, 0.58, -0.71, 0.1), ...M([0.06, 0.26, 0.06, 0.1, 0.72, -0.48, '#bfe8ff', { kind: 'crystal', glow: true, r: [0.5, 0, -0.2], top: [0.3, 0.3] }])] },
    wing: { at: [0.22, 0.2, -0.12], parts: [[0.44, 0.05, 0.24, 0.4, 0.14, -0.06, '#3a5678', { kind: 'skin', r: [0, -0.4, -0.12] }]] },
    tail: { at: [0, 0.24, 0.5], parts: [[0.18, 0.12, 0.24, 0, 0.24, 0.6, '#4a6a92', { kind: 'skin' }], ...M([0.34, 0.04, 0.22, 0.14, 0.24, 0.76, '#3a5678', { kind: 'skin', r: [0, -0.5, 0] }])] },
  },
  /** Glasreh: zerspringt in Splitter und entsteht woanders neu */
  glassdeer: {
    body: [[0.34, 0.4, 0.92, 0, 1.06, 0.02, '#bfeaff', { kind: 'crystal', front: [1, 1.05], b: 0.08 }], [0.22, 0.1, 0.6, 0, 1.28, 0.04, '#eefaff', { kind: 'crystal', glow: true }]],
    head: { at: [0, 1.2, -0.4], parts: [[0.17, 0.62, 0.2, 0, 1.46, -0.52, '#cdf0ff', { kind: 'crystal', r: [-0.3, 0, 0], b: 0.04 }], [0.2, 0.2, 0.38, 0, 1.78, -0.7, '#cdf0ff', { kind: 'crystal', front: [0.6, 0.6], b: 0.05 }], ...eye(0.095, 1.82, -0.7, 0.07, '#3a7aa0'), ...M([0.045, 0.62, 0.045, 0.14, 2.12, -0.56, '#7fd8ff', { kind: 'crystal', glow: true, r: [0.25, 0, -0.38], top: [0.4, 0.4] }]), ...M([0.045, 0.36, 0.045, 0.2, 2.13, -0.58, '#aef0ff', { kind: 'crystal', glow: true, r: [-0.5, 0, -0.5] }])] },
    tail: { at: [0, 1.14, 0.46], parts: [[0.08, 0.2, 0.1, 0, 1.18, 0.5, '#eefaff', { kind: 'crystal', glow: true, r: [0.4, 0, 0] }]] },
    legs: [-0.32, 0.36].map((z) => ({ at: [[-0.12, z], [0.12, z]], y: 0.94, up: [[0.1, 0.56, 0.12, 0, 0.7, 0, '#aee0f8', { kind: 'crystal', bot: [0.7, 0.7] }], [0.07, 0.46, 0.07, 0, 0.22, 0, '#8fd0f0', { kind: 'crystal' }]] })),
  },
  /** Glockenkrabbe: wohnt in einer verlorenen Glocke und lässt sie klingen */
  bellcrab: {
    body: [[0.86, 0.18, 0.86, 0, 0.42, 0.06, '#c8922e', { kind: 'metal', b: 0.05 }], [0.72, 0.4, 0.72, 0, 0.68, 0.06, '#e0ae42', { kind: 'metal', top: [0.72, 0.72], b: 0.06 }], [0.46, 0.18, 0.46, 0, 0.94, 0.06, '#e0ae42', { kind: 'metal', top: [0.6, 0.6], b: 0.05 }], [0.14, 0.14, 0.14, 0, 1.06, 0.06, '#8e6430', { kind: 'metal' }], [0.5, 0.2, 0.5, 0, 0.28, 0, '#b8503a', { kind: 'skin', b: 0.06 }]],
    head: { at: [0, 0.3, -0.24], parts: [...M([0.04, 0.24, 0.04, 0.1, 0.42, -0.42, '#b8503a', { kind: 'flat', r: [-0.35, 0, 0] }]), ...M([0.09, 0.09, 0.09, 0.1, 0.56, -0.47, '#1c140c', { eyes: true, es: 0.05, kind: 'flat', b: 0.02 }]), [0.3, 0.16, 0.24, 0, 0.27, -0.34, '#c86048', { kind: 'skin', b: 0.05 }], ...M([0.12, 0.12, 0.4, 0.3, 0.26, -0.4, '#b8503a', { kind: 'skin', r: [0, 0.5, 0] }]), ...M([0.24, 0.24, 0.32, 0.22, 0.3, -0.7, '#d86a4a', { kind: 'skin', front: [0.5, 0.7], b: 0.06 }])] },
    legs: [-0.12, 0.1, 0.32].map((z) => ({ at: [[-0.2, z], [0.2, z]], y: 0.28, up: [[0.42, 0.07, 0.07, -0.18, 0.32, 0, '#b8503a', { kind: 'skin', r: [0, 0, -0.2] }], [0.06, 0.38, 0.06, -0.37, 0.18, 0, '#9a4030', { kind: 'skin', bot: [0.5, 0.5] }]] })),
  },
  /** Archivar: Eulenwesen in Robe, blättert in einem Buch und erzählt von früher */
  scribe: {
    body: [[0.56, 0.86, 0.48, 0, 0.44, 0.02, '#5a4688', { kind: 'skin', top: [0.76, 0.8], b: 0.07 }], [0.59, 0.09, 0.51, 0, 0.08, 0.02, '#d9a93a', { kind: 'metal', b: 0.02 }], [0.5, 0.16, 0.44, 0, 0.86, 0.02, '#d9a93a', { kind: 'wool', b: 0.05 }], [0.44, 0.05, 0.3, 0, 0.6, -0.36, '#f4ead0', { kind: 'flat', r: [-0.4, 0, 0] }], [0.5, 0.04, 0.34, 0, 0.56, -0.36, '#8a3a2a', { kind: 'flat', r: [-0.4, 0, 0] }], ...M([0.15, 0.15, 0.36, 0.25, 0.62, -0.2, '#5a4a7e', { kind: 'skin', r: [0, 0.2, 0] }])],
    head: { at: [0, 0.94, 0], parts: [[0.5, 0.44, 0.42, 0, 1.12, -0.02, '#9a7a54', { kind: 'feather', c2: '#e8d8b4', at: 0.5, b: 0.12 }], ...M([0.2, 0.2, 0.05, 0.12, 1.15, -0.23, '#ffe9b0', { kind: 'flat', b: 0.03 }]), ...M([0.09, 0.09, 0.03, 0.12, 1.15, -0.265, '#1c140c', { kind: 'flat' }]), [0.08, 0.1, 0.1, 0, 1.04, -0.26, '#d98a2a', { kind: 'horn', r: [-0.4, 0, 0] }], ...M([0.1, 0.26, 0.08, 0.2, 1.36, 0, '#7a5a3a', { kind: 'feather', r: [0, 0, -0.4], top: [0.4, 0.6] }]), [0.3, 0.06, 0.3, 0, 1.36, 0, '#4a3a6a', { kind: 'flat' }]] },
  },
  /** Umläufling: ein Kern, den sechs Steine umkreisen (sie schweben frei) */
  orbiter: {
    free: true,
    body: [[0.44, 0.44, 0.44, 0, 1.1, 0, '#8f7cff', { kind: 'crystal', glow: true, b: 0.12 }], [0.3, 0.3, 0.3, 0, 1.1, 0, '#e0e4ff', { kind: 'crystal', glow: true, r: [0.78, 0.78, 0], b: 0.06 }]],
    head: { at: [0, 1.1, 0], parts: [...M([0.08, 0.12, 0.05, 0.1, 1.14, -0.24, '#151a3c', { eyes: true, es: 0.06, kind: 'flat' }])] },
    legs: ringOf(6, (a, i) => ({ at: [[0, 0]], y: 1.1, up: [[0.18, 0.16, 0.18, 0, 1.1 + (i % 2 ? 0.16 : -0.12), -0.62 - (i % 3) * 0.16, ['#5a5f9a', '#7fb4ff', '#b9a6ff'][i % 3], { kind: i % 2 ? 'crystal' : 'rock', glow: i % 2 === 1, b: 0.04 }]] })),
  },
  /** Spiegelwesen: macht jede Bewegung spiegelverkehrt nach */
  mirror: {
    body: [[0.52, 0.72, 0.3, 0, 1.08, 0, '#aeb8f0', { kind: 'crystal', b: 0.05 }], [0.3, 0.3, 0.04, 0, 1.14, -0.16, '#ffffff', { kind: 'crystal', glow: true }]],
    head: { at: [0, 1.44, 0], parts: [[0.46, 0.46, 0.46, 0, 1.68, 0, '#cdd6ff', { kind: 'crystal', b: 0.07 }], ...M([0.1, 0.07, 0.03, 0.11, 1.7, -0.235, '#26306a', { kind: 'flat', glow: true }])] },
    legs: [{ at: [[-0.13, 0], [0.13, 0]], y: 0.74, up: [[0.2, 0.74, 0.24, 0, 0.38, 0, '#8a96d8', { kind: 'crystal', b: 0.03 }]] }, { at: [[-0.34, 0], [0.34, 0]], y: 1.38, up: [[0.18, 0.7, 0.22, 0, 1.08, 0, '#9ca8e6', { kind: 'crystal', b: 0.03 }]] }],
  },
  /** Herzfunke: folgt einem und leuchtet den Weg */
  ember: {
    body: [[0.24, 0.3, 0.24, 0, 0.32, 0, '#ff9ad0', { kind: 'flat', glow: true, b: 0.07, top: [0.6, 0.6] }], [0.12, 0.22, 0.12, 0.02, 0.54, 0.02, '#ffd0ea', { kind: 'flat', glow: true, top: [0.3, 0.3] }], ...M([0.05, 0.07, 0.03, 0.06, 0.34, -0.12, '#3a1030', { eyes: true, es: 0.03, kind: 'flat' }]), ...M([0.16, 0.05, 0.07, 0.17, 0.3, 0, '#ffb8de', { kind: 'flat', glow: true, r: [0, 0, 0.4] }])],
    tail: { at: [0, 0.24, 0.1], parts: [[0.08, 0.08, 0.34, 0, 0.24, 0.24, '#ff7ab8', { kind: 'flat', glow: true, back: [0.3, 0.3] }]] },
  },
};
export const MORE_SIZE = { lanternback: 1, cloudsheep: 1, leafmantis: 1.35, strider: 1.5, echohare: 1.05, drifter: 1, nectarbear: 1.15, dancer: 1.1, skater: 1, glassdeer: 1.15, bellcrab: 1.05, scribe: 1.05, orbiter: 1.2, mirror: 1, ember: 0.9 };
export const MORE_AIR = { drifter: 1, ember: 1 };
export const MORE_NAMES = {
  lanternback: 'Laternenkäfer', cloudsheep: 'Wolkenschaf', leafmantis: 'Blattschleicherin', strider: 'Wurzelläufer', echohare: 'Echohase', drifter: 'Schirmling', nectarbear: 'Nektarbär', dancer: 'Blütentänzer',
  skater: 'Eisflitzer', glassdeer: 'Glasreh', bellcrab: 'Glockenkrabbe', scribe: 'Archivar', orbiter: 'Umläufling', mirror: 'Spiegelwesen', ember: 'Herzfunke',
};

/** gemütlich umherlaufen; pace 0 = nur stehen. Liefert, ob es sich bewegt */
function stroll(L, b, dt, { pace, area = 7, turn = 3, rest: still = 5, ahead = 0.7 }) {
  let moving = false;
  if (b.go > 0) {
    b.go -= dt;
    b.yaw = turnTo(b.yaw, b.want, dt * turn);
    moving = step(L, b, pace, dt, ahead);
    if (!moving) (b.want = b.yaw + 1.8 + Math.random() * 1.6), (b.go = Math.min(b.go, 1.4));
  } else if ((b.wait -= dt) <= 0) {
    b.go = 1.5 + Math.random() * 3.5;
    b.wait = still * (0.5 + Math.random());
    const [hx, hz] = [b.home[0] - b.x, b.home[2] - b.z];
    b.want = Math.hypot(hx, hz) > area ? Math.atan2(hx, hz) : Math.random() * 6.28;
  }
  rest(b, dt);
  return moving;
}
const face = (b, p, k) => (b.yaw = turnTo(b.yaw, Math.atan2(p.x - b.x, p.z - b.z), k));

const TALES = ['Früher läuteten hier hundert Glocken …', 'Wer zu schnell steigt, vergisst seinen Namen.', 'Unter den Sternen schlägt ein Herz.', 'Der Wächter schläft nicht. Er lauscht.', 'Das Riesenreh? Lass es zu dir kommen.', 'Wir haben nach unten gebaut, dem Licht entgegen.'];

export const MORE_BEHAVE = {
  lanternback(L, b, dt, p, d, T) {
    // sucht im Umkreis nach einem Fund und läuft voraus, solange man folgt
    if ((b.look = (b.look ?? 1) - dt) <= 0) {
      b.look = 6;
      b.find = null;
      const w = T.g.state.world,
        [bx, by, bz] = [b.x, b.y, b.z].map(Math.floor);
      let best = 1e9;
      for (let y = -4; y <= 5; y++)
        for (let z = -26; z <= 26; z++)
          for (let x = -26; x <= 26; x++) {
            const q = x * x + z * z + y * y * 6;
            if (q >= best || q < 4) continue;
            const id = w.getBlock(bx + x, by + y, bz + z);
            if (id && /^(treasure|mineral|relic_)/.test(BLOCKS[id].key)) (best = q), (b.find = [bx + x + 0.5, by + y, bz + z + 0.5]);
          }
    }
    let moving = false;
    if (b.find && d < 16) {
      const [dx, dz] = [b.find[0] - b.x, b.find[2] - b.z];
      if (Math.hypot(dx, dz) > 1.8) {
        b.yaw = turnTo(b.yaw, Math.atan2(dx, dz) + (b.dodge || 0), dt * 6);
        moving = d < 9 && step(L, b, 2.7, dt, 0.6);
        b.dodge = moving || d >= 9 ? (b.dodge || 0) * (1 - dt) : (b.dodge || 0.4) + dt * 2;
      } else b.yaw += dt * 5; // hier ist es!
      rest(b, dt);
      T.tell('lanternback', 'Ein Laternenkäfer! Folge ihm: Er riecht Schätze, Mineralien und Relikte.');
    } else moving = stroll(L, b, dt, { pace: 0.9 });
    swing(b.v, b, moving ? 0.5 : 0);
    b.v.tail.rotation.x = Math.sin(L.t * (b.find && d < 16 ? 9 : 2) + b.k) * 0.16;
  },
  cloudsheep(L, b, dt, p, d, T) {
    b.air = b.air || 0;
    if (d < 4 && b.air <= 0.02) {
      b.up = 7;
      T.tone(d, 300, 620, 0.5, 0.25, 'sine');
      T.tell('cloudsheep', 'Wolkenschafe blähen sich auf und schweben davon, bis die Luft wieder rein ist.');
    }
    b.up = Math.max(0, (b.up || 0) - dt);
    b.air += ((b.up > 0 ? 1 : 0) - b.air) * Math.min(1, dt * 0.7);
    const moving = b.air < 0.05 && stroll(L, b, dt, { pace: 0.7 });
    if (b.air >= 0.05) b.y = (b.top ?? b.home[1]) + b.air * 5.5 + Math.sin(L.t * 1.3 + b.k) * 0.3 * b.air;
    swing(b.v, b, moving ? 0.4 : b.air * 0.5);
    if (b.air > 0.05) b.walk += dt * 5;
    b.v.body.scaling.x = b.v.body.scaling.z * (1 + b.air * 0.25);
    b.v.head.rotation.x = moving || b.air > 0.05 ? 0 : -0.5 + Math.sin(L.t * 4 + b.k) * 0.06;
  },
  leafmantis(L, b, dt, p, d, T) {
    // Sieht der Spieler hin? Blickrichtung gegen Richtung zum Tier
    const P = T.g.player,
      l = Math.hypot(b.x - p.x, b.z - p.z) || 1,
      seen = ((b.x - p.x) * Math.sin(P.yaw) + (b.z - p.z) * Math.cos(P.yaw)) / l > 0.55;
    let moving = false;
    if (!seen && d < 26 && d > 2.6) {
      b.yaw = turnTo(b.yaw, Math.atan2(p.x - b.x, p.z - b.z), dt * 6);
      if (Math.hypot(b.x - b.home[0], b.z - b.home[2]) < 22) moving = step(L, b, 3.2, dt, 0.8);
      b.crept = (b.crept || 0) + dt;
    }
    if (seen && b.crept > 0.8 && d < 9) {
      T.hiss(d, 2200, 900, 0.4, 0.3);
      T.tell('leafmantis', 'War die gerade schon so nah? Die Blattschleicherin bewegt sich nur, wenn du nicht hinsiehst. Sie ist bloß neugierig.');
      b.crept = 0;
    }
    rest(b, dt);
    swing(b.v, b, moving ? 0.35 : 0);
    // unter dem Blick wiegt sie sich wie ein Blatt im Wind
    b.v.body.rotation.z = seen ? Math.sin(L.t * 1.4 + b.k) * 0.09 : 0;
  },
  strider(L, b, dt, p, d) {
    const moving = stroll(L, b, dt, { pace: 1.5, area: 16, turn: 1, rest: 4, ahead: 1.8 });
    b.v.legs.forEach((n, i) => (n.rotation.x = moving ? Math.sin(b.walk * 0.45 + (i % 2) * Math.PI + (i >> 1) * 2.1) * 0.24 : n.rotation.x * 0.94));
    b.v.body.position.y = Math.sin(b.walk * 0.9) * 0.06;
    b.v.head.rotation.y = d < 14 ? Math.sin(L.t) * 0.3 : 0;
  },
  echohare(L, b, dt, p, d, T) {
    const P = T.g.player;
    b.hop = b.hop || 0;
    b.vy = b.vy || 0;
    // springt der Spieler ab, springt er einen Augenblick später genauso
    const jump = !P.onGround && P.vel.y > 3 && b.ground;
    b.ground = P.onGround;
    if (jump && d < 24) {
      setTimeout(() => ((b.vy = 7.4), T.tone(d, 700, 1150, 0.12, 0.22, 'sine')), 260 + (b.k % 1) * 240);
      T.tell('echohare', 'Der Echohase springt dir jeden Sprung nach!');
    }
    if (b.vy || b.hop > 0) {
      b.hop += b.vy * dt;
      b.vy -= 21 * dt;
      if (b.hop <= 0) b.hop = b.vy = 0;
    }
    const moving = d < 24 && d > 3 ? (face(b, p, dt * 4), rest(b, dt), false) : stroll(L, b, dt, { pace: 1.8, rest: 3 });
    b.v.body.position.y = b.hop + (moving ? Math.abs(Math.sin(b.walk)) * 0.22 : 0);
    swing(b.v, b, moving ? 0.7 : b.hop > 0 ? 0.5 : 0);
    b.v.head.rotation.z = Math.sin(L.t * 0.9 + b.k) * 0.14;
  },
  nectarbear(L, b, dt, p, d, T) {
    // satt: legt sich auf den Rücken und strampelt
    b.full = (b.full ?? (b.k * 3) % 20) - dt;
    if (b.full < -14) b.full = 16 + Math.random() * 14;
    const roll = b.full < 0 && d > 3.5;
    b.roll = (b.roll || 0) + ((roll ? 1 : 0) - (b.roll || 0)) * Math.min(1, dt * 2.4);
    const moving = b.roll < 0.1 && stroll(L, b, dt, { pace: 0.8, rest: 6 });
    if (b.roll >= 0.1) rest(b, dt);
    b.v.body.rotation.z = b.roll * 2.9;
    b.v.body.position.y = b.roll * 1.05;
    if (b.roll > 0.5) b.v.legs.forEach((n, i) => (n.rotation.x = Math.sin(L.t * 3 + i * 1.7) * 0.5));
    else swing(b.v, b, moving ? 0.4 : 0);
    if (d < 7 && b.roll > 0.6) T.tell('nectarbear', 'Ein Nektarbär, randvoll mit Kelchnektar. Lass ihn dösen.');
  },
  dancer(L, b, dt, p, d, T) {
    const P = T.g.player;
    // Publikum: ein paar Augenblicke ruhig vor ihm stehen
    b.seen = d < 11 && Math.hypot(P.vel.x, P.vel.z) < 0.5 ? (b.seen || 0) + dt : 0;
    b.again = (b.again || 0) - dt;
    const bow = b.seen > 1.6 && b.again <= 0;
    if (bow && !(b.dance > 0)) {
      b.dance = 5;
      b.again = 16;
      [659, 784, 988, 784, 1046].forEach((f, i) => setTimeout(() => T.tone(d, f, f, 0.4, 0.22, 'sine'), i * 260));
      T.tell('dancer', 'Du hast still gewartet, und der Blütentänzer tanzt für dich!');
    }
    // manchmal tanzt er auch für sich allein
    if (!(b.dance > 0) && (b.idle = (b.idle ?? 8 + b.k) - dt) < 0) (b.idle = 18 + Math.random() * 20), (b.dance = 3);
    if (b.dance > 0) {
      b.dance -= dt;
      b.yaw += dt * 5.4;
      rest(b, dt);
      b.v.body.position.y = Math.abs(Math.sin(L.t * 5)) * 0.35;
      b.v.wings.forEach((n, i) => (n.rotation.z = (i ? 1 : -1) * (0.7 + Math.sin(L.t * 5) * 0.5)));
      b.v.legs[0].rotation.x = -0.9;
      b.v.tail.scaling.x = 1.5;
      if (Math.random() < dt * 9) T.g.effects.burst(b.x, b.y + 1.6, b.z, '#ffb0d4', 2, 1.4);
      return;
    }
    b.v.body.position.y *= 0.9;
    b.v.tail.scaling.x = 1;
    b.v.wings.forEach((n, i) => (n.rotation.z = (i ? 1 : -1) * -1.25));
    const moving = stroll(L, b, dt, { pace: 0.8, rest: 6 });
    swing(b.v, b, moving ? 0.45 : 0);
    b.v.head.rotation.x = moving ? Math.sin(b.walk * 2) * 0.08 : Math.sin(L.t * 0.6 + b.k) * 0.12;
  },
  skater(L, b, dt, p, d, T) {
    // Anlauf nehmen, dann lange auf dem Bauch rutschen und im Kreis austrudeln
    b.slide = b.slide || 0;
    if (b.slide <= 0.05 && (b.wait -= dt) <= 0) {
      b.wait = 2 + Math.random() * 4;
      b.slide = 1;
      b.want = Math.hypot(b.home[0] - b.x, b.home[2] - b.z) > 12 ? Math.atan2(b.home[0] - b.x, b.home[2] - b.z) : d < 7 ? Math.atan2(b.x - p.x, b.z - p.z) : Math.random() * 6.28;
      T.hiss(d, 1800, 700, 0.8, 0.16);
    }
    if (b.slide > 0.05) {
      const keep = b.yaw;
      b.yaw = b.want;
      if (!step(L, b, 8 * b.slide, dt, 0.8)) b.want += 2.2;
      b.yaw = b.slide > 0.5 ? turnTo(keep, b.want, dt * 9) : keep + dt * 7 * (0.6 - b.slide);
      b.slide *= 1 - dt * 0.7;
    }
    rest(b, dt);
    b.v.wings.forEach((n, i) => (n.rotation.y = (i ? 1 : -1) * (b.slide > 0.4 ? 0.5 : Math.sin(L.t * 2 + b.k) * 0.15)));
    b.v.head.rotation.x = b.slide > 0.3 ? 0.25 : Math.sin(L.t + b.k) * 0.1;
    b.v.tail.rotation.x = Math.sin(L.t * 3 + b.k) * 0.15;
    if (d < 9) T.tell('skater', 'Eisflitzer rutschen am liebsten den ganzen Tag auf dem Bauch.');
  },
  glassdeer(L, b, dt, p, d, T) {
    const s = (b.size ||= b.v.body.scaling.x);
    if (b.gone > 0) {
      b.gone -= dt;
      if (b.gone <= 0) T.g.effects.burst(b.x, b.y + 1.2, b.z, '#bff0ff', 16, 1.6), T.tone(d, 1200, 2400, 0.5, 0.2, 'sine');
      b.v.body.scaling.setAll(0.001);
      return;
    }
    b.form = Math.min(1, (b.form ?? 1) + dt * 1.6);
    b.v.body.scaling.setAll(s * b.form);
    if (d < 5 && b.form >= 1) {
      T.g.effects.burst(b.x, b.y + 1.2, b.z, '#e8fbff', 34, 3.4);
      T.g.effects.burst(b.x, b.y + 1.6, b.z, '#7fd8ff', 20, 2.6);
      [2637, 2093, 3136, 1760].forEach((f, i) => setTimeout(() => T.tone(d, f, f * 0.98, 0.5, 0.16, 'sine'), i * 60));
      T.tell('glassdeer', 'Das Glasreh ist zersprungen! Keine Sorge, ein Stück weiter setzt es sich neu zusammen.');
      // neuer Platz hinter dem Spieler oder daneben
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * 6.28,
          [x, z] = [b.home[0] + Math.cos(a) * (5 + i), b.home[2] + Math.sin(a) * (5 + i)],
          y = L.ground(x, b.y, z, 3, 3);
        if (y === null || Math.hypot(x - p.x, z - p.z) < 8) continue;
        (b.x = x), (b.z = z), (b.y = b.top = y);
        break;
      }
      b.gone = 1.6;
      b.form = 0;
      return;
    }
    const moving = stroll(L, b, dt, { pace: 0.9, rest: 5 });
    swing(b.v, b, moving ? 0.4 : 0);
    b.v.head.rotation.x = moving || d < 14 ? 0 : -0.55 + Math.sin(L.t * 3) * 0.05;
  },
  bellcrab(L, b, dt, p, d, T) {
    b.hide = b.hide || 0;
    if (d < 4.2 && b.hide <= 0) {
      b.hide = 6;
      b.ring = 1;
      [392, 784, 1176].forEach((f, i) => T.tone(d, f, f * 0.99, 2.4 - i * 0.5, 0.4 / (i + 1), 'sine', 60));
      T.tell('bellcrab', 'Dong! Glockenkrabben ziehen sich in ihre Glocke zurück, wenn man sie erschreckt.');
    }
    b.hide -= dt;
    b.ring = Math.max(0, (b.ring || 0) - dt * 0.5);
    b.in = (b.in || 0) + ((b.hide > 0 ? 1 : 0) - (b.in || 0)) * Math.min(1, dt * 10);
    const moving = b.in < 0.1 && stroll(L, b, dt, { pace: 0.8 });
    if (b.in >= 0.1) rest(b, dt);
    b.v.head.setEnabled(b.in < 0.6);
    b.v.body.position.y = -b.in * 0.3;
    b.v.body.rotation.z = Math.sin(L.t * 16) * 0.12 * b.ring;
    b.v.legs.forEach((n, i) => (n.scaling.setAll(1 - b.in * 0.7), (n.rotation.y = moving ? Math.sin(b.walk * 2 + i * 1.9) * 0.4 : 0)));
  },
  scribe(L, b, dt, p, d, T) {
    b.cool = (b.cool ?? 2) - dt;
    if (d < 9) {
      face(b, p, dt * 3);
      b.v.head.rotation.x = 0;
      if (b.cool <= 0 && d < 6) {
        b.cool = 11;
        T.whisper?.('Archivar', TALES[(b.tale = ((b.tale ?? Math.floor(b.k)) + 1) % TALES.length)]);
        for (let i = 0; i < 5; i++) setTimeout(() => T.tone(d, 260 + ((i * 71) % 110), 230 + ((i * 37) % 90), 0.16, 0.22), i * 150);
      }
    } else {
      stroll(L, b, dt, { pace: 0.5, rest: 9 });
      b.v.head.rotation.x = -0.35 + Math.sin(L.t * 0.7 + b.k) * 0.06; // liest
    }
    rest(b, dt);
    // Eulen drehen den Kopf ganz herum
    b.v.head.rotation.y = d >= 9 && Math.sin(L.t * 0.4 + b.k) > 0.8 ? turnTo(b.v.head.rotation.y, 2.6, dt * 3) : b.v.head.rotation.y * (1 - Math.min(1, dt * 4));
  },
  orbiter(L, b, dt, p, d, T) {
    b.wild = (b.wild || 0) + ((d < 6 ? 1 : 0) - (b.wild || 0)) * Math.min(1, dt * 1.4);
    b.spin = (b.spin || 0) + dt * (0.7 + b.wild * 4);
    b.v.legs.forEach((n, i) => ((n.rotation.y = b.spin * (1 + (i % 3) * 0.25) + (i / 6) * 6.28), (n.rotation.x = Math.sin(L.t * 0.6 + i) * 0.3), n.scaling.setAll(1 + b.wild * 0.5)));
    stroll(L, b, dt, { pace: 0.6, rest: 7 });
    b.v.body.position.y = Math.sin(L.t * 1.1 + b.k) * 0.18 + b.wild * 0.5;
    if (d < 6) T.tell('orbiter', 'Ein Umläufling: Je näher du kommst, desto wilder kreisen seine Steine.');
  },
  mirror(L, b, dt, p, d, T) {
    // Spiegelebene: die Mitte zwischen beiden beim ersten Blickkontakt
    const P = T.g.player;
    if (d < 13) {
      const q = b.was || p;
      const [dx, dz] = [p.x - q.x, p.z - q.z];
      if (Math.hypot(dx, dz) < 2) {
        // Achse zwischen den beiden: quer bleibt gleich, längs wird umgekehrt
        const l = Math.hypot(p.x - b.x, p.z - b.z) || 1,
          [ux, uz] = [(p.x - b.x) / l, (p.z - b.z) / l],
          along = dx * ux + dz * uz,
          [nx, nz] = [b.x + dx - 2 * along * ux, b.z + dz - 2 * along * uz],
          y = L.ground(nx, b.y, nz, 1, 1);
        if (y !== null && Math.hypot(nx - p.x, nz - p.z) > 1.4) (b.x = nx), (b.z = nz), (b.top = y);
        b.walk += Math.hypot(dx, dz) * 2.6;
        b.act = Math.hypot(dx, dz) > 0.004 ? 1 : (b.act || 0) * 0.85;
      }
      b.was = { x: p.x, z: p.z };
      face(b, p, 1);
      b.v.head.rotation.x = P.pitch ? Math.max(-0.7, Math.min(0.7, -P.pitch)) : 0;
      b.lift = P.onGround ? (b.lift || 0) * 0.7 : Math.max(0, Math.min(1.6, p.y - (b.top ?? b.y)));
      T.tell('mirror', 'Ein Spiegelwesen! Es macht jede deiner Bewegungen spiegelverkehrt nach.');
    } else {
      b.was = null;
      b.act = stroll(L, b, dt, { pace: 0.6, rest: 8 }) ? 1 : 0;
      b.lift = 0;
    }
    rest(b, dt);
    b.v.body.position.y = b.lift || 0;
    b.v.legs.forEach((n, i) => (n.rotation.x = Math.sin(b.walk + (i % 2) * Math.PI + (i > 1 ? Math.PI : 0)) * 0.6 * (b.act || 0)));
  },
};

/** Schwebende Arten: was sie tun, wenn man ihnen nahe kommt */
export const MORE_HOVER = {
  drifter(L, b, dt, p, d, T) {
    if (d < 5) (b.away = 3), T.tell('drifter', 'Schirmlinge treiben mit jedem Luftzug davon.');
  },
  ember(L, b, dt, p, d, T) {
    // rückt nach, bleibt aber immer ein paar Schritte vor einem
    if (d > 26) return;
    const P = T.g.player,
      [x, z] = [p.x + Math.sin(P.yaw + 0.5) * 4, p.z + Math.cos(P.yaw + 0.5) * 4],
      k = Math.min(1, dt * 1.1);
    b.home[0] += (x - b.home[0]) * k;
    b.home[1] += (p.y + 1.5 - b.home[1]) * k;
    b.home[2] += (z - b.home[2]) * k;
    if (Math.random() < dt * 5) T.g.effects.burst(b.x, b.home[1] + 0.4, b.z, '#ff9ad0', 1, 0.4);
    if (d < 9) T.tell('ember', 'Ein Herzfunke hat dich ins Herz geschlossen und leuchtet dir den Weg.');
  },
};
