/**
 * Urwesen: acht riesige Geschöpfe des Abgrunds, in jedem Ring genau eines, das es nur ein einziges Mal gibt. Jedes lebt auf
 * einem bestimmten Land (AbyssLands.js), das am Seed hängt, und ist weithin zu sehen und zu hören. Keines tut einem etwas.
 * Weil sie über Hunderte Meter sichtbar sind, stehen sie auf dem errechneten Boden statt auf geladenen Chunks.
 */
import { hash3 } from './Noise.js';
import { M, leg, eye, ringOf, turnTo } from './AbyssBeasts.js';
import { AncientShare } from './AbyssShare.js';

const TAU = Math.PI * 2;
/** Sichtweite (m) und Abstand, ab dem man einem Urwesen begegnet ist */
const SEE = 230;

// prettier-ignore
export const ANCIENT_MODELS = {
  /** Wanderinsel: Schildkröte, auf deren Panzer ein ganzer Garten wächst */
  isleback: {
    body: [
      [1.5, 0.5, 1.9, 0, 0.74, 0.04, '#6f7a5c', { kind: 'rock', b: 0.2 }], [1.36, 0.3, 1.7, 0, 1.1, 0.04, '#7f8a68', { kind: 'rock', top: [0.82, 0.84], b: 0.12 }], [1.1, 0.12, 1.4, 0, 1.28, 0.04, '#6cae48', { kind: 'wool', b: 0.05 }], [1.3, 0.22, 1.7, 0, 0.48, 0.02, '#cdbb88', { kind: 'skin', b: 0.08 }],
      [0.12, 0.62, 0.12, 0.3, 1.6, 0.42, '#7a5636', { kind: 'skin' }], [0.66, 0.34, 0.66, 0.3, 1.98, 0.42, '#5a9e3e', { kind: 'wool', b: 0.1 }], [0.44, 0.24, 0.44, 0.24, 2.24, 0.4, '#79bd52', { kind: 'wool', b: 0.08 }],
      [0.09, 0.4, 0.09, -0.36, 1.5, 0.3, '#7a5636', { kind: 'skin' }], [0.42, 0.28, 0.42, -0.36, 1.78, 0.3, '#ffb4cf', { kind: 'wool', b: 0.08 }], [0.36, 0.04, 0.3, -0.24, 1.345, -0.34, '#58b8dc', { kind: 'crystal', glow: true }], [0.2, 0.2, 0.18, 0.34, 1.4, -0.36, '#8b8f86', { kind: 'rock', b: 0.05 }],
      ...M([0.1, 0.42, 0.06, 0.72, 0.8, 0.3, '#5a9e3e', { kind: 'feather' }]), ...M([0.1, 0.34, 0.06, 0.72, 0.84, -0.34, '#79bd52', { kind: 'feather' }]),
    ],
    head: { at: [0, 0.7, -0.84], parts: [[0.38, 0.34, 0.5, 0, 0.76, -1.08, '#8a9468', { kind: 'scale', b: 0.08 }], [0.5, 0.42, 0.5, 0, 0.92, -1.46, '#97a274', { kind: 'scale', mouth: true, front: [0.8, 0.8], b: 0.12 }], ...eye(0.2, 1.0, -1.58, 0.1, '#ffe08a'), [0.36, 0.08, 0.34, 0, 1.15, -1.4, '#6cae48', { kind: 'wool', b: 0.03 }], ...M([0.06, 0.3, 0.06, 0.12, 0.64, -1.62, '#6cae48', { kind: 'feather' }])] },
    tail: { at: [0, 0.6, 0.94], parts: [[0.22, 0.18, 0.5, 0, 0.56, 1.14, '#8a9468', { kind: 'scale', back: [0.4, 0.4] }]] },
    legs: [leg([[-0.58, -0.6], [0.58, -0.6]], 0.36, 0.6, '#8a9468', '#5a6248'), leg([[-0.58, 0.66], [0.58, 0.66]], 0.36, 0.6, '#8a9468', '#5a6248')],
  },
  /** Kronenhirsch: sein Geweih trägt die Lichter des Hängewaldes */
  crownstag: {
    body: [[0.46, 0.54, 1.14, 0, 1.24, 0.02, '#e9dfc6', { kind: 'fur', c2: '#b79f78', at: 0.75, front: [1.05, 1.1], b: 0.12 }], [0.5, 0.42, 0.34, 0, 1.4, -0.5, '#fff8e6', { kind: 'wool', b: 0.1 }], [0.3, 0.06, 0.9, 0, 1.52, 0.04, '#7fc46a', { kind: 'wool' }]],
    head: { at: [0, 1.46, -0.5], parts: [
      [0.24, 0.72, 0.28, 0, 1.76, -0.66, '#fff8e6', { kind: 'wool', r: [-0.35, 0, 0], b: 0.07 }], [0.26, 0.28, 0.5, 0, 2.12, -0.92, '#e9dfc6', { kind: 'fur', front: [0.6, 0.6], b: 0.07 }], [0.12, 0.08, 0.05, 0, 2.08, -1.18, '#3a2c22', { kind: 'flat' }], ...eye(0.12, 2.17, -0.95, 0.08, '#8ff0c0'), ...M([0.24, 0.1, 0.05, 0.22, 2.22, -0.76, '#d8c8a4', { kind: 'fur', r: [0, 0, 0.3] }]),
      ...M([0.09, 0.72, 0.09, 0.22, 2.54, -0.76, '#8a6a46', { kind: 'horn', r: [0.15, 0, -0.5] }]), ...M([0.08, 0.7, 0.08, 0.56, 2.98, -0.72, '#8a6a46', { kind: 'horn', r: [0, 0, -0.45] }]), ...M([0.07, 0.6, 0.07, 0.36, 2.98, -0.72, '#8a6a46', { kind: 'horn', r: [0.1, 0, 0.3] }]), ...M([0.07, 0.62, 0.07, 0.64, 2.78, -0.72, '#8a6a46', { kind: 'horn', r: [0, 0, -1.2] }]), ...M([0.06, 0.42, 0.06, 0.29, 2.62, -0.9, '#8a6a46', { kind: 'horn', r: [-0.9, 0, -0.3] }]),
      ...M([0.18, 0.18, 0.18, 0.72, 3.3, -0.72, '#9affc8', { kind: 'crystal', glow: true, b: 0.05 }]), ...M([0.16, 0.16, 0.16, 0.27, 3.26, -0.7, '#ffe79a', { kind: 'crystal', glow: true, b: 0.05 }]), ...M([0.16, 0.16, 0.16, 0.95, 2.9, -0.72, '#ffe79a', { kind: 'crystal', glow: true, b: 0.05 }]), ...M([0.3, 0.1, 0.24, 0.5, 2.82, -0.7, '#7fc46a', { kind: 'wool' }]),
    ] },
    tail: { at: [0, 1.34, 0.56], parts: [[0.14, 0.32, 0.12, 0, 1.3, 0.62, '#fff8e6', { kind: 'wool', r: [0.4, 0, 0] }]] },
    legs: [-0.4, 0.44].map((z) => ({ at: [[-0.16, z], [0.16, z]], y: 1.1, up: [[0.17, 0.6, 0.2, 0, 0.84, 0, '#d8c8a4', { kind: 'fur', bot: [0.7, 0.7] }], [0.11, 0.5, 0.12, 0, 0.34, 0, '#b79f78', { kind: 'fur' }], [0.14, 0.12, 0.16, 0, 0.06, -0.01, '#4a3a2a', { kind: 'horn' }]] })),
  },
  /** Steinwurm: pflügt in Bögen durch den Boden der Dunststufen */
  stoneworm: {
    body: [[1.0, 0.94, 1.1, 0, 0, 0, '#6a6e7e', { kind: 'rock', front: [1.05, 1.05], b: 0.2 }], ...ringOf(6, (a) => [0.2, 0.2, 0.56, Math.cos(a) * 0.38, Math.sin(a) * 0.38, -0.7, '#e8dcc0', { kind: 'horn', front: [0.2, 0.2] }]), [0.5, 0.5, 0.1, 0, 0, -0.56, '#ff9a5a', { kind: 'flat', glow: true }], ...M([0.14, 0.14, 0.08, 0.4, 0.4, -0.46, '#ffd27a', { kind: 'crystal', glow: true }]), [0.3, 0.4, 0.5, 0, 0.6, 0.1, '#8a90a4', { kind: 'rock', top: [0.4, 0.5], r: [0.3, 0, 0] }]],
  },
  stonelink: {
    body: [[0.96, 0.9, 1.0, 0, 0, 0, '#646878', { kind: 'rock', b: 0.18 }], [0.78, 0.72, 1.24, 0, 0, 0, '#ff9a5a', { kind: 'flat', glow: true }], [0.26, 0.4, 0.42, 0, 0.56, 0.05, '#8a90a4', { kind: 'rock', top: [0.4, 0.5], r: [0.35, 0, 0] }], ...M([0.3, 0.22, 0.4, 0.52, -0.05, 0, '#7c8296', { kind: 'rock', b: 0.05 }])],
  },
  /** Blütendrache: zieht wie ein Band aus Blüten über die Kelchgärten */
  petaldragon: {
    body: [
      [0.62, 0.54, 0.8, 0, 0, 0, '#ff9cc4', { kind: 'scale', c2: '#fff0d8', at: 0.4, b: 0.12 }], [0.52, 0.3, 0.6, 0, -0.04, -0.64, '#ffb0d0', { kind: 'scale', mouth: true, front: [0.7, 0.6], b: 0.08 }], ...eye(0.27, 0.14, -0.36, 0.12, '#7affc0'),
      ...M([0.07, 0.56, 0.07, 0.2, 0.46, 0.1, '#ffd97a', { kind: 'horn', r: [0.7, 0, -0.25] }]), ...M([0.03, 0.03, 1.0, 0.2, -0.06, -1.1, '#fff0a8', { kind: 'flat', glow: true, r: [0.25, -0.5, 0] }]), ...ringOf(9, (a) => [0.34, 0.09, 0.4, Math.cos(a) * 0.42, Math.sin(a) * 0.4, 0.34, ['#ff6fa8', '#ffd0e4', '#fff0a8'][Math.round(a * 9 / 6.28) % 3], { kind: 'feather', r: [0, 0, a], b: 0.02 }]),
    ],
  },
  petallink: {
    body: [[0.54, 0.48, 0.84, 0, 0, 0, '#ff9cc4', { kind: 'scale', c2: '#fff0d8', at: 0.4, b: 0.11 }], [0.1, 0.34, 0.4, 0, 0.36, 0.05, '#ff6fa8', { kind: 'feather', top: [1, 0.5], r: [0.4, 0, 0] }], ...M([0.46, 0.04, 0.34, 0.42, 0.06, 0.05, '#ffd0e4', { kind: 'feather', r: [0, -0.4, 0.3], pat: 'dots', pc: '#fff0a8' }])],
  },
  petaltail: {
    body: [[0.34, 0.32, 0.8, 0, 0, 0, '#ff9cc4', { kind: 'scale', c2: '#fff0d8', at: 0.4, back: [0.4, 0.4], b: 0.07 }], ...ringOf(6, (a) => [0.3, 0.05, 0.9, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.62, '#ffd0e4', { kind: 'feather', r: [Math.sin(a) * -0.4, Math.cos(a) * 0.4, a], pat: 'dots', pc: '#ff6fa8' }])],
  },
  /** Frostkoloss: Mammut mit Stoßzähnen aus klarem Eis */
  frostcolossus: {
    body: [[0.98, 1.0, 1.44, 0, 1.26, 0.08, '#8fb0cc', { kind: 'wool', c2: '#e8f4ff', at: 0.3, front: [1.02, 1.12], b: 0.2 }], [0.72, 0.3, 0.8, 0, 1.84, -0.1, '#f4faff', { kind: 'wool', b: 0.1 }], ...[-0.3, 0.05, 0.4].map((z, i) => [0.22, 0.5 - i * 0.07, 0.22, i % 2 ? 0.14 : -0.12, 2.12 - i * 0.12, z, '#9fe6ff', { kind: 'crystal', glow: true, top: [0.2, 0.2], r: [0.2, 0, i % 2 ? -0.2 : 0.2] }]), ...M([0.12, 0.7, 1.1, 0.48, 0.86, 0.1, '#7a9cba', { kind: 'wool', b: 0.04 }])],
    head: { at: [0, 1.56, -0.6], parts: [
      [0.7, 0.72, 0.6, 0, 1.7, -0.9, '#9cbad4', { kind: 'wool', top: [0.8, 0.8], b: 0.14 }], [0.5, 0.24, 0.42, 0, 2.1, -0.84, '#f4faff', { kind: 'wool', b: 0.09 }], ...eye(0.28, 1.74, -1.18, 0.09, '#bff4ff'), ...M([0.1, 0.5, 0.44, 0.42, 1.68, -0.74, '#86a6c2', { kind: 'skin', r: [0, 0.4, 0.15], b: 0.03 }]),
      [0.26, 0.5, 0.26, 0, 1.32, -1.22, '#8fb0cc', { kind: 'skin', r: [-0.25, 0, 0], b: 0.06 }], [0.2, 0.5, 0.2, 0, 0.9, -1.3, '#8fb0cc', { kind: 'skin', b: 0.05 }], [0.16, 0.36, 0.17, 0, 0.56, -1.36, '#a8c6de', { kind: 'skin', r: [-0.35, 0, 0], b: 0.04 }],
      ...M([0.13, 0.13, 0.7, 0.27, 1.3, -1.42, '#d8f8ff', { kind: 'crystal', glow: true, r: [-0.35, 0, 0] }]), ...M([0.1, 0.1, 0.56, 0.24, 1.3, -1.94, '#d8f8ff', { kind: 'crystal', glow: true, r: [0.4, 0.2, 0], front: [0.4, 0.4] }]),
    ] },
    tail: { at: [0, 1.4, 0.8], parts: [[0.1, 0.6, 0.1, 0, 1.2, 0.86, '#86a6c2', { kind: 'wool', r: [0.2, 0, 0] }], [0.18, 0.18, 0.16, 0, 0.88, 0.92, '#f4faff', { kind: 'wool' }]] },
    legs: [leg([[-0.3, -0.34], [0.3, -0.34]], 0.36, 0.92, '#86a6c2', '#dff2ff'), leg([[-0.3, 0.5], [0.3, 0.5]], 0.36, 0.92, '#86a6c2', '#dff2ff')],
  },
  /** Glockenwächter: trägt die Glocke, deren Klang den Fluch vertreibt */
  bellwarden: {
    body: [
      [1.0, 0.7, 0.64, 0, 1.84, 0, '#7a6a52', { kind: 'rock', b: 0.12 }], [0.7, 0.4, 0.5, 0, 1.36, 0, '#66583f', { kind: 'rock', b: 0.08 }], [0.84, 0.26, 0.58, 0, 1.12, 0, '#8a7858', { kind: 'rock', b: 0.06 }], [0.7, 0.14, 0.66, 0, 2.2, 0, '#6cae48', { kind: 'wool' }],
      [0.4, 0.34, 0.08, 0, 1.86, -0.34, '#3a3020', { kind: 'flat' }], [0.34, 0.26, 0.22, 0, 1.82, -0.42, '#e8b440', { kind: 'metal', glow: true, top: [0.6, 0.6], b: 0.04 }], [0.4, 0.06, 0.28, 0, 1.68, -0.42, '#c8922e', { kind: 'metal' }], [0.08, 0.1, 0.08, 0, 1.63, -0.42, '#6a4a1c', { kind: 'metal' }],
      ...M([0.44, 0.36, 0.56, 0.62, 2.1, 0, '#8a7858', { kind: 'rock', b: 0.09 }]), ...M([0.36, 0.08, 0.46, 0.62, 2.31, 0, '#7fbf55', { kind: 'wool' }]),
    ],
    head: { at: [0, 2.2, -0.04], parts: [[0.46, 0.44, 0.44, 0, 2.46, -0.08, '#8a7858', { kind: 'rock', b: 0.08 }], [0.54, 0.14, 0.5, 0, 2.74, -0.08, '#c8922e', { kind: 'metal', b: 0.04 }], [0.36, 0.2, 0.36, 0, 2.88, -0.08, '#e0ae42', { kind: 'metal', top: [0.4, 0.4] }], ...M([0.1, 0.07, 0.04, 0.11, 2.48, -0.31, '#ffe79a', { kind: 'flat', glow: true }]), [0.2, 0.06, 0.03, 0, 2.34, -0.31, '#3a3020', { kind: 'flat' }]] },
    legs: [
      { at: [[-0.26, 0], [0.26, 0]], y: 1.04, up: [[0.34, 0.56, 0.38, 0, 0.8, 0, '#66583f', { kind: 'rock', b: 0.07 }], [0.42, 0.56, 0.5, 0, 0.28, -0.03, '#8a7858', { kind: 'rock', b: 0.09 }]] },
      { at: [[-0.82, 0], [0.82, 0]], y: 2.04, up: [[0.28, 0.66, 0.32, 0, 1.72, 0, '#66583f', { kind: 'rock', b: 0.06 }], [0.42, 0.66, 0.46, 0, 1.12, -0.02, '#8a7858', { kind: 'rock', b: 0.09 }], [0.46, 0.12, 0.5, 0, 1.36, -0.02, '#c8922e', { kind: 'metal' }], [0.36, 0.26, 0.4, 0, 0.7, -0.04, '#7a6a52', { kind: 'rock', b: 0.07 }]] },
    ],
  },
  /** Himmelsqualle: unter ihrem Schirm verliert man jedes Gewicht */
  skyjelly: {
    body: [
      [1.7, 0.3, 1.7, 0, 1.6, 0, '#7f8cff', { kind: 'crystal', b: 0.12 }], [1.4, 0.36, 1.4, 0, 1.88, 0, '#a2aaff', { kind: 'crystal', top: [0.8, 0.8], b: 0.12 }], [0.9, 0.26, 0.9, 0, 2.14, 0, '#c8ceff', { kind: 'crystal', glow: true, top: [0.6, 0.6], b: 0.1 }], [0.7, 0.3, 0.7, 0, 1.38, 0, '#ffe9b0', { kind: 'flat', glow: true, b: 0.14 }],
      ...ringOf(12, (a) => [0.22, 0.26, 0.12, Math.cos(a) * 0.84, 1.42, Math.sin(a) * 0.84, '#b8a0ff', { kind: 'skin', glow: true, r: [0, Math.PI / 2 - a, 0], bot: [0.5, 0.6] }]), ...ringOf(6, (a) => [0.14, 0.05, 0.14, Math.cos(a) * 0.46, 2.08, Math.sin(a) * 0.46, '#ffffff', { kind: 'flat', glow: true }]),
    ],
    legs: ringOf(8, (a, i) => ({ at: [[Math.cos(a) * (i % 2 ? 0.28 : 0.68), Math.sin(a) * (i % 2 ? 0.28 : 0.68)]], y: 1.46, up: [[0.11, 0.8, 0.11, 0, 1.1, 0, '#a2aaff', { kind: 'skin', glow: true }], [0.08, 0.8, 0.08, 0.02, 0.36, 0, '#c8b4ff', { kind: 'skin', glow: true }], [0.05, 0.7, 0.05, 0, -0.32, 0.02, '#ffe0ff', { kind: 'flat', glow: true }]] })),
  },
  /** Herzhüterin: fünfschwänziger Geisterfuchs am Grund */
  heartkeeper: {
    body: [[0.46, 0.5, 1.0, 0, 0.94, 0.02, '#fff2f8', { kind: 'fur', c2: '#ffc4de', at: 0.35, back: [0.85, 0.85], b: 0.13 }], [0.52, 0.5, 0.3, 0, 1.04, -0.42, '#ffffff', { kind: 'wool', b: 0.1 }], [0.18, 0.18, 0.08, 0, 0.98, -0.6, '#ff5a9a', { kind: 'crystal', glow: true, r: [0, 0, 0.78] }]],
    head: { at: [0, 1.2, -0.46], parts: [[0.24, 0.36, 0.26, 0, 1.3, -0.54, '#fff2f8', { kind: 'fur', r: [-0.4, 0, 0], b: 0.06 }], [0.46, 0.38, 0.4, 0, 1.56, -0.7, '#fff8fb', { kind: 'fur', b: 0.11 }], [0.2, 0.16, 0.32, 0, 1.47, -0.98, '#ffffff', { kind: 'fur', front: [0.5, 0.5], b: 0.04 }], [0.07, 0.06, 0.04, 0, 1.5, -1.15, '#6a1840', { kind: 'flat' }], ...eye(0.15, 1.6, -0.88, 0.09, '#ff7ab8'), ...M([0.18, 0.46, 0.1, 0.17, 1.92, -0.64, '#fff2f8', { kind: 'fur', r: [0.1, 0, -0.2], top: [0.2, 0.5], inner: '#ff9cc8' }]), [0.1, 0.16, 0.03, 0, 1.68, -0.91, '#ff5a9a', { kind: 'flat', glow: true }]] },
    tail: { at: [0, 1.04, 0.46], parts: [-2, -1, 0, 1, 2].flatMap((k) => [[0.2, 0.2, 0.7, k * 0.2, 1.24 - Math.abs(k) * 0.06, 0.74, '#fff2f8', { kind: 'fur', r: [-0.6, k * 0.42, 0], b: 0.06 }], [0.28, 0.28, 0.66, k * 0.46, 1.62 - Math.abs(k) * 0.14, 1.12, '#ffd6e8', { kind: 'wool', r: [-0.7, k * 0.42, 0], b: 0.09 }], [0.22, 0.22, 0.34, k * 0.62, 1.9 - Math.abs(k) * 0.2, 1.4, '#ff7ab8', { kind: 'flat', glow: true, r: [-0.7, k * 0.42, 0], back: [0.3, 0.3], b: 0.05 }]]) },
    legs: [-0.34, 0.36].map((z) => ({ at: [[-0.15, z], [0.15, z]], y: 0.8, up: [[0.17, 0.5, 0.2, 0, 0.6, 0, '#fff2f8', { kind: 'fur', bot: [0.7, 0.7] }], [0.12, 0.4, 0.13, 0, 0.22, 0, '#ffc4de', { kind: 'fur' }], [0.16, 0.08, 0.2, 0, 0.04, -0.03, '#ff7ab8', { kind: 'flat', glow: true }]] })),
  },
};

/** Ring -> Modell, Größe, Begegnungsabstand, freier Platz (m) */
// prettier-ignore
export const ANCIENTS = {
  rim: { id: 'isleback', size: 8, near: 24, call: [92, 70, 3], text: 'Die Wanderinsel trägt einen ganzen Garten auf dem Rücken. Stell dich neben sie und steig auf!' },
  hang: { id: 'crownstag', size: 4.6, near: 17, call: [330, 495, 1.8], text: 'Der Kronenhirsch flieht vor jedem, der rennt. Bleib stehen, dann kommt er zu dir.' },
  mist: { id: 'stoneworm', size: 5.2, near: 34, call: [58, 44, 2.6], text: 'Der Steinwurm pflügt durch den Boden, als wäre er Wasser. Er bemerkt dich nicht einmal.' },
  cup: { id: 'petaldragon', size: 4, near: 34, call: [392, 587, 2.2], text: 'Der Blütendrache zieht seine Bahn über den Kelchgärten. Wo er fliegt, regnet es Blüten.' },
  still: { id: 'frostcolossus', size: 6.4, near: 22, call: [110, 165, 2.4], text: 'Der Frostkoloss wandert, seit es das Eis gibt. Sein Atem lässt die Luft gefrieren.' },
  bell: { id: 'bellwarden', size: 6.4, near: 24, call: [131, 130, 5], text: 'Der Glockenwächter! Solange seine Glocke klingt, ruht in weitem Umkreis der Fluch.' },
  star: { id: 'skyjelly', size: 8, near: 34, call: [523, 784, 3], text: 'Die Himmelsqualle nimmt allem sein Gewicht. Stell dich unter ihren Schirm!' },
  core: { id: 'heartkeeper', size: 4.4, near: 20, call: [587, 880, 2.4], text: 'Die Herzhüterin wacht am Grund über das Herz des Abgrunds. Sie hat auf dich gewartet.' },
};
export const ANCIENT_NAMES = { isleback: 'Wanderinsel', crownstag: 'Kronenhirsch', stoneworm: 'Steinwurm', petaldragon: 'Blütendrache', frostcolossus: 'Frostkoloss', bellwarden: 'Glockenwächter', skyjelly: 'Himmelsqualle', heartkeeper: 'Herzhüterin' };
const KEY = 'vorago:ancient:';
const COUNT = Object.keys(ANCIENTS).length;

/** Wo die acht leben: je Ring der freieste Platz auf einem seiner Länder. Reine Rechnung, bei allen Spielern gleich */
export function ancientHomes(A) {
  const W = A.lands,
    by = {};
  for (let k = 1; k < 190; k++) {
    const L = W.get(k);
    if (L && !L.flip) (by[L.ring.key] ||= []).push(L);
  }
  const out = [];
  for (const ring of A.rings) {
    const list = by[ring.key];
    if (!list || !ANCIENTS[ring.key]) continue;
    let best = null;
    // drei Länder zur Wahl, damit nicht immer das größte gewinnt
    for (let n = 0; n < Math.min(3, list.length); n++) {
      const L = list[Math.floor(hash3(ring.i, n, 91, A.seed) * list.length)];
      for (let i = 0; i < 40; i++) {
        const a = L.a + (hash3(i, n, 92, A.seed) * 2 - 1) * L.half * 0.8,
          R = L.R - L.deep * (0.15 + hash3(i, n, 93, A.seed) * 0.75),
          [x, z] = [A.x + Math.cos(a) * R, A.z + Math.sin(a) * R],
          s = space(W, L, x, z);
        if (s > (best?.free ?? 0)) best = { x, z, L, free: s };
      }
    }
    if (best) out.push({ ring, ...ANCIENTS[ring.key], L: best.L, x: best.x, z: best.z, y: W.top(best.L, best.x, best.z).y + 1, free: Math.min(46, best.free) });
  }
  return out;
}

/** freier Halbmesser auf einem Land: bis zum Rand, zum Wasser und zu den Riesen */
function space(W, L, x, z) {
  const c = W.top(L, x, z);
  if (!c || c.wet) return 0;
  let s = Math.min(c.w, c.e);
  for (const g of W.plan(L).giants) s = Math.min(s, Math.hypot(g.x - x, g.z - z) - g.foot);
  return s;
}

export class AbyssAncients {
  constructor(life, abyss) {
    this.life = life;
    this.A = abyss;
    this.calm = 0;
    this.share = new AncientShare(life.game);
  }

  /** Stand eines Urwesens von einem Mitspieler */
  hear(msg) {
    this.share.take(msg, this.homes);
  }

  get homes() {
    return (this.list ||= ancientHomes(this.A));
  }

  update(dt, p) {
    this.calm = Math.max(0, this.calm - dt);
    if (this.A.dist(p.x, p.z) > 640) return this.clear();
    let made = false;
    for (const a of this.homes) {
      const d = Math.hypot((a.px ?? a.x) - p.x, (a.py ?? a.y) - p.y, (a.pz ?? a.z) - p.z);
      if (d > SEE + (a.v ? 30 : 0)) {
        if (a.v) this.drop(a);
        continue;
      }
      if (!a.v) {
        if (made) continue;
        made = true;
        this.raise(a);
      }
      if (a.want > a.links.length) {
        const i = a.links.length,
          end = a.id === 'petaldragon' && i >= a.want - 1;
        a.links.push(this.make(end ? 'petaltail' : a.id === 'petaldragon' ? 'petallink' : 'stonelink', a.size * (1 - Math.max(0, i - 3) * 0.035)));
      }
      this.t = this.life.t;
      if (dt > 0) {
        const at = [a.px, a.py, a.pz, a.yaw];
        this.share.follow(a, dt, d, this.life.ride === a && !!this.life.game.player.mount);
        a.moved = false;
        ACTS[a.id](this, a, dt, p, d, this.life.touch);
        if (a.led) {
          // ein Mitspieler führt: der eigene Schritt zählt nicht, nur sein Stand
          if (!a.want) [a.px, a.py, a.pz, a.yaw] = at;
          this.share.pull(a, dt);
        }
      }
      if (!a.want) a.v.root.position.set(a.px, a.py, a.pz), (a.v.root.rotation.y = a.yaw);
      this.meet(a, dt, d);
    }
  }

  make(id, size) {
    const v = this.life.build(id, ANCIENT_MODELS[id], size);
    for (const m of v.root.getChildMeshes()) m.alwaysSelectAsActiveMesh = true;
    return v;
  }
  raise(a) {
    a.v = this.make(a.id, a.size);
    Object.assign(a, { px: a.x, py: a.y, pz: a.z, yaw: a.x % TAU, turn: 0, go: 0, wait: 2, walk: 0, since: 0, led: false, links: [], want: { stoneworm: 13, petaldragon: 15 }[a.id] || 0, cry: 4 });
  }
  drop(a) {
    if (this.life.ride === a) this.life.off();
    for (const v of [a.v, ...a.links]) v.root.dispose(false, false);
    a.v = null;
  }
  clear() {
    for (const a of this.list || []) if (a.v) this.drop(a);
  }

  /** Ruf aus der Ferne und die erste Begegnung */
  meet(a, dt, d) {
    const T = this.life.touch,
      g = T.g;
    if ((a.cry -= dt) <= 0) {
      a.cry = 26 + Math.random() * 22;
      const [f0, f1, len] = a.call;
      T.tone(d, f0, f1, len, 0.5, 'sine', SEE);
      T.tone(d, f0 * 1.5, f1 * 1.5, len * 0.8, 0.2, 'triangle', SEE);
    }
    if (d > a.near + a.size) return;
    const list = (g.playerState.deepPlaces ||= []);
    if (list.includes(KEY + a.ring.key)) return;
    list.push(KEY + a.ring.key);
    const n = list.filter((k) => k.startsWith(KEY)).length;
    g.ui.toast(`Urwesen entdeckt (${n} von ${COUNT}): ${ANCIENT_NAMES[a.id]}`, 'good', 9000);
    g.ui.toast(a.text, 'info', 9000);
    [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => g.sound.chime(f, 0.6), i * 150));
    if (n >= COUNT) g.achievements?.unlock('abyss_ancients');
  }
  met() {
    return (this.life.touch.g.playerState.deepPlaces || []).filter((k) => k.startsWith(KEY)).length;
  }

  /** ein Schritt auf dem Land; false = dort ist kein Platz */
  step(a, pace, dt) {
    if (a.led) return !!a.far?.s[5];
    const [sx, sz] = [Math.sin(a.yaw), Math.cos(a.yaw)],
      far = a.size * 1.3,
      x = a.px + sx * far,
      z = a.pz + sz * far;
    if (space(this.A.lands, a.L, x, z) < a.size * 0.7) return false;
    a.px += sx * pace * dt;
    a.pz += sz * pace * dt;
    a.walk += (dt * pace * 2.2) / a.size ** 0.8;
    a.moved = true;
    return true;
  }
  /** Boden unter den Füßen, weich nachgeführt */
  stand(a, dt) {
    const c = this.A.lands.top(a.L, a.px, a.pz);
    if (c) a.py += (c.y + 1 - a.py) * Math.min(1, dt * 2.5);
  }
  /** gemächlich im eigenen Revier umherziehen */
  roam(a, dt, pace, turn, still) {
    if (a.led) return !!a.far?.s[5];
    let moving = false;
    if (a.go > 0) {
      a.go -= dt;
      a.yaw = turnTo(a.yaw, a.turn, dt * turn);
      moving = this.step(a, pace, dt);
      if (!moving) a.turn = a.yaw + 1.4;
    } else if ((a.wait -= dt) <= 0) {
      a.go = 8 + Math.random() * 12;
      a.wait = still * (0.5 + Math.random());
      const [hx, hz] = [a.x - a.px, a.z - a.pz];
      a.turn = Math.hypot(hx, hz) > a.free ? Math.atan2(hx, hz) : Math.random() * TAU;
    }
    this.stand(a, dt);
    return moving;
  }
  gait(a, moving, amp) {
    if (a.led) moving = !!a.far?.s[5];
    a.v.legs.forEach((n, i) => (n.rotation.x += ((moving ? Math.sin(a.walk * 2 + (i % 2 ? Math.PI : 0) + (i >> 1) * 1.9) * amp : 0) - n.rotation.x) * 0.2));
  }
  /** Glieder auf einer Bahn aufreihen: path(Weg in m) -> [x, y, z] */
  chain(a, path, gap) {
    [a.v, ...a.links].forEach((v, i) => {
      const u = a.walk - i * gap,
        s = path(u),
        f = path(u + 0.8),
        [x, y, z] = [f[0] - s[0], f[1] - s[1], f[2] - s[2]];
      v.root.position.set(s[0], s[1], s[2]);
      v.root.rotation.y = Math.atan2(x, z);
      v.root.rotation.x = -Math.atan2(y, Math.hypot(x, z) || 1);
      v.root.rotation.z = Math.sin(this.t * 1.4 - i * 0.4) * 0.16;
      if (!i) [a.px, a.py, a.pz] = s;
    });
  }

  /** aufsteigen, wenn man neben der Wanderinsel steht */
  spot(p) {
    const a = (this.list || []).find((q) => q.id === 'isleback' && q.v);
    if (!a || Math.hypot(a.px - p.x, a.pz - p.z) > a.size * 1.7 || Math.abs(a.py - p.y) > 14) return null;
    return { kind: 'site', label: '<span class="key">E</span>Auf die Wanderinsel klettern', act: () => ((this.life.ride = a), (this.life.game.player.mount = [a.px, a.py + a.size * 1.35, a.pz])) };
  }
}

const face = (a, p, k) => (a.yaw = turnTo(a.yaw, Math.atan2(p.x - a.px, p.z - a.pz), k));
const flat = (a, p) => Math.hypot(a.px - p.x, a.pz - p.z);
const calmDown = (P) => Math.hypot(P.vel.x, P.vel.z) < 0.6;

const ACTS = {
  isleback(U, a, dt, p) {
    const L = U.life,
      P = L.game.player,
      up = P.mount && L.ride === a;
    let moving;
    if (up) {
      // lenken mit dem Blick, vorwärts mit der Lauftaste
      a.yaw = turnTo(a.yaw, P.yaw, dt * 0.5);
      moving = L.game.input.moveAxes()[1] > 0.1 && U.step(a, 4.6, dt);
      U.stand(a, dt);
      // wer zuerst aufsteigt, lenkt; der zweite sitzt daneben
      const [f, s] = a.led ? [-0.15, 0.4] : [0.3, 0];
      P.mount = [a.px + (Math.sin(a.yaw) * f + Math.cos(a.yaw) * s) * a.size, a.py + a.size * 1.35, a.pz + (Math.cos(a.yaw) * f - Math.sin(a.yaw) * s) * a.size];
      a.go = 0;
      a.wait = 6;
    } else if (flat(a, p) < 17) {
      // bleibt stehen, damit man aufsteigen kann
      moving = false;
      U.stand(a, dt);
    } else moving = U.roam(a, dt, 1.5, 0.3, 8);
    U.gait(a, moving, 0.3);
    a.v.head.rotation.x = Math.sin(U.t * 0.35) * 0.1;
    a.v.head.rotation.y = Math.sin(U.t * 0.22) * 0.25;
  },
  crownstag(U, a, dt, p, d, T) {
    const P = T.g.player,
      q = flat(a, p);
    let moving = false;
    a.quiet = q < 48 && calmDown(P) ? (a.quiet || 0) + dt : 0;
    if (q < 26 && Math.hypot(P.vel.x, P.vel.z) > 5) a.shy = 3;
    a.shy = Math.max(0, (a.shy || 0) - dt);
    if (a.shy > 0) {
      a.yaw = turnTo(a.yaw, Math.atan2(a.px - p.x, a.pz - p.z), dt * 3);
      moving = U.step(a, 8.5, dt);
      U.stand(a, dt);
    } else if (a.quiet > 1.5) {
      face(a, p, dt * 1.6);
      if (q > a.size * 2.7) moving = U.step(a, 2.6, dt);
      else if (!a.gift) {
        // neigt das Geweih: Der Fluch fällt von einem ab
        a.gift = 40;
        U.calm = 30;
        [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => T.tone(0, f, f, 1.2, 0.2, 'sine'), i * 170));
        T.g.ui.toast('Der Kronenhirsch neigt sein Geweih vor dir. Der Fluch lässt für eine Weile von dir ab.', 'good', 7000);
      }
      U.stand(a, dt);
    } else moving = U.roam(a, dt, 1.6, 0.8, 7);
    if (a.gift) a.gift = Math.max(0, a.gift - dt);
    const bow = a.gift > 32;
    U.gait(a, moving, a.shy > 0 ? 0.7 : 0.38);
    a.v.head.rotation.x += ((bow ? -0.6 : moving || a.quiet > 1.5 ? 0 : -0.75 + Math.sin(U.t * 0.8) * 0.2) - a.v.head.rotation.x) * Math.min(1, dt * 1.6);
    if (Math.random() < dt * (bow ? 14 : 3)) T.g.effects.burst(a.px + (Math.random() - 0.5) * 6, a.py + a.size * 2.9, a.pz + (Math.random() - 0.5) * 6, Math.random() < 0.5 ? '#9affc8' : '#ffe79a', 2, 1.2);
  },
  stoneworm(U, a, dt, p, d, T) {
    a.walk += dt * (a.pace = 6.5);
    const R = Math.max(16, Math.min(a.free * 0.8, 34)),
      amp = a.size * 2.7,
      path = (u) => {
        const w = u / R,
          [x, z] = [a.x + Math.cos(w) * R, a.z + Math.sin(w) * R];
        return [x, (U.A.lands.top(a.L, x, z)?.y ?? a.y) + Math.sin(u / 15) * amp - a.size * 0.5, z];
      };
    U.chain(a, path, a.size * 0.86);
    // Staub und Grollen dort, wo der Kopf den Boden durchbricht
    const out = Math.sin(a.walk / 15) * amp > a.size * 0.5;
    if (out !== a.out) {
      a.out = out;
      for (let i = 0; i < 5; i++) T.g.effects.burst(a.px + (Math.random() - 0.5) * a.size, a.py + 1, a.pz + (Math.random() - 0.5) * a.size, i % 2 ? '#6a6e7e' : '#a8acba', 12, 3.4);
      T.hiss(d, 120, 60, 1.6, 0.9, 130);
      T.tone(d, 64, 38, 1.4, 0.7, 'sine', 130);
    }
  },
  petaldragon(U, a, dt, p, d, T) {
    a.walk += dt * (a.pace = 11);
    const R = Math.max(26, Math.min(a.free + 14, 52));
    U.chain(a, (u) => [a.x + Math.cos(u / R) * R, a.y + 24 + Math.sin(u / 17) * 7 + Math.sin(u / 41) * 6, a.z + Math.sin(u / R) * R * (1 + Math.sin(u / 60) * 0.12)], a.size * 0.76);
    // Blütenregen entlang des ganzen Körpers
    if (Math.random() < dt * 22) {
      const v = [a.v, ...a.links][Math.floor(Math.random() * (a.links.length + 1))].root.position;
      T.g.effects.burst(v.x, v.y - 1.5, v.z, ['#ff9cc4', '#ffd0e4', '#fff0a8'][Math.floor(Math.random() * 3)], 2, 1.6);
    }
  },
  frostcolossus(U, a, dt, p, d, T) {
    const q = flat(a, p),
      watch = q < 15;
    const moving = watch ? (U.stand(a, dt), face(a, p, dt * 0.4), false) : U.roam(a, dt, 1.3, 0.35, 9);
    U.gait(a, moving, 0.3);
    // jeder Schritt lässt den Boden zittern
    const s = Math.floor((a.walk * 2) / Math.PI);
    if (moving && s !== a.tread) (a.tread = s), T.tone(d, 58, 34, 0.4, 0.6, 'sine', 90);
    a.puff = (a.puff ?? 6) - dt;
    if (a.puff < 0) {
      a.puff = 9 + Math.random() * 8;
      a.raise = 2.6;
      T.tone(d, 180, 420, 1.5, 0.4, 'sawtooth', 160);
      if (q < 14) T.flash('frost', 2600);
    }
    a.raise = Math.max(0, (a.raise || 0) - dt);
    const up = Math.sin((Math.min(a.raise, 2.6) / 2.6) * Math.PI);
    a.v.head.rotation.x = up * 0.45 + Math.sin(U.t * 0.6) * 0.05;
    a.v.head.rotation.y = Math.sin(U.t * 0.3) * 0.14;
    a.v.tail.rotation.z = Math.sin(U.t * 0.9) * 0.3;
    if (a.raise > 0) T.g.effects.burst(a.px + Math.sin(a.yaw) * a.size * 1.7, a.py + a.size * 1.3, a.pz + Math.cos(a.yaw) * a.size * 1.7, '#dff6ff', 2, 2.4);
  },
  bellwarden(U, a, dt, p, d, T) {
    a.next = (a.next ?? 3) - dt;
    const near = d < 70;
    if (a.next <= 0 && near) {
      a.next = 24;
      a.ring = 5;
      U.calm = Math.max(U.calm, 22);
      [131, 262, 393, 655].forEach((f, i) => T.tone(d, f, f * 0.995, 6 - i, 0.7 / (i + 1), 'sine', 190));
      T.g.effects.burst(a.px, a.py + a.size * 1.85, a.pz, '#ffe79a', 40, 7);
    }
    a.ring = Math.max(0, (a.ring || 0) - dt);
    let moving = false;
    if (d < 30) face(a, p, dt * 0.5), U.stand(a, dt);
    else moving = U.roam(a, dt, 1.2, 0.3, 14);
    U.gait(a, moving, 0.3);
    // schlägt sich mit der rechten Faust gegen die Glocke
    if (a.ring > 4.2) a.v.legs[3].rotation.x = -1.5 * Math.sin(((5 - a.ring) / 0.8) * Math.PI);
    a.v.body.rotation.z = Math.sin(U.t * 9) * 0.012 * a.ring;
    a.v.head.rotation.x = d < 30 ? -0.28 : 0;
    a.v.head.rotation.y = Math.sin(U.t * 0.3) * (d < 30 ? 0.05 : 0.4);
  },
  skyjelly(U, a, dt, p, d, T) {
    // eigene Uhr des Tieres, damit alle es an derselben Stelle schweben sehen
    a.walk += dt;
    const t = a.walk * 0.12,
      P = T.g.player;
    a.px = a.x + Math.cos(t) * Math.min(12, a.free * 0.4);
    a.pz = a.z + Math.sin(t * 0.8) * Math.min(12, a.free * 0.4);
    a.py = a.y + 13 + Math.sin(a.walk * 0.4) * 2.5;
    a.yaw += dt * 0.06;
    const s = Math.sin(U.t * 1.1);
    a.v.body.scaling.y = a.size * (1 + s * 0.07);
    a.v.body.scaling.x = a.v.body.scaling.z = a.size * (1 - s * 0.04);
    a.v.legs.forEach((n, i) => ((n.rotation.x = Math.sin(U.t * 0.7 + i * 1.1) * 0.16), (n.rotation.z = Math.cos(U.t * 0.6 + i * 1.7) * 0.16)));
    // unter dem Schirm: Der Boden lässt los, oben setzt sie einen sanft wieder ab
    const under = flat(a, p) < a.size * 0.95 && p.y > a.y - 4 && p.y < a.py + a.size * 1.1;
    if (under) U.calm = Math.max(U.calm, 6);
    if (under && !P.seatPos && !P.mount && !P.flyHack && !(a.pause > 0)) {
      const top = a.py + a.size * 0.8 - p.y;
      if (top < 2) (a.pause = 5), T.tone(0, 1046, 1568, 0.9, 0.25, 'sine');
      else P.vel.y += (Math.min(6.5, top) - P.vel.y) * Math.min(1, dt * 3) + 24 * dt;
      if (Math.random() < dt * 12) T.g.effects.burst(p.x, p.y + 0.4, p.z, '#c8ceff', 2, 1.2);
      if (!a.held) T.tone(0, 392, 1046, 1.6, 0.22, 'sine');
    }
    a.held = under;
    a.pause = Math.max(0, (a.pause || 0) - dt);
  },
  heartkeeper(U, a, dt, p, d, T) {
    const q = flat(a, p),
      all = U.met() >= COUNT;
    let moving = false;
    if (q < 26) {
      if (q > a.size * 2.4) moving = U.step(a, 3, dt);
      face(a, p, dt * 2);
      U.stand(a, dt);
      a.song = (a.song ?? 0.5) - dt;
      if (a.song <= 0) {
        a.song = 13;
        [587, 698, 880, 784, 698, 1174].forEach((f, i) => setTimeout(() => T.tone(d, f, f, 1.1, 0.22, 'sine', 60), i * 420));
        if (all) for (let i = 0; i < 9; i++) setTimeout(() => T.g.effects.burst(a.px + (Math.random() - 0.5) * 24, a.py + 9 + Math.random() * 9, a.pz + (Math.random() - 0.5) * 24, ['#ff7ab8', '#ffe79a', '#9affc8', '#a2aaff'][i % 4], 30, 5), i * 380);
      }
      if (all && !a.bowed) {
        a.bowed = 1;
        T.g.ui.toast('Du hast alle acht Urwesen gefunden. Die Herzhüterin verneigt sich vor dir.', 'good', 9000);
      }
      U.calm = Math.max(U.calm, 4);
    } else moving = U.roam(a, dt, 2, 0.8, 8);
    U.gait(a, moving, 0.5);
    a.v.tail.rotation.y = Math.sin(U.t * 0.8) * 0.16;
    a.v.tail.rotation.x = Math.sin(U.t * 0.6) * 0.1;
    a.v.head.rotation.x = q < 26 && all ? -0.5 : Math.sin(U.t * 0.5) * 0.08;
    a.v.head.rotation.z = q < 26 && !moving ? Math.sin(U.t * 0.7) * 0.2 : 0;
    if (Math.random() < dt * 6) T.g.effects.burst(a.px + (Math.random() - 0.5) * 7, a.py + 2 + Math.random() * 7, a.pz + (Math.random() - 0.5) * 7, '#ff9ad0', 1, 0.8);
  },
};
