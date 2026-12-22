/**
 * Tierwelt im Minecraft-Stil – Entwürfe nach Vorschlägen aus ChatGPT („Voxel Wildlife Pack“).
 *
 *  - Herdentiere am Boden: grasen und wandern um ihr Revier (keine Flucht vor Spielern)
 *  - Vögel: Schwärme kreisen über ihrem Gebiet, Gänse fliegen in V-Formation, Eulen nur nachts
 *  - jedes Biom hat eigene Tiere (Savanne: Zebras, Giraffen, Elefanten, Erdmännchen …),
 *    die anderen Planeten eigene Kreaturen (Glutläufer, Frostfuchs, Kristallhirsch …)
 *
 * Tiere sind reine Deko: jeder Rechner simuliert sie selbst (Reviere hängen am Seed, sind also
 * überall gleich). Modelle entstehen erst in Sichtweite; gleiche Körperteile werden als
 * Instanzen gezeichnet, damit auch viele Tiere kaum Leistung kosten.
 */
import { MeshBuilder, TransformNode, StandardMaterial, DynamicTexture, Texture, Color3 } from '../core/babylon.js';
import { hash3, seedFrom } from './Noise.js';
import { treeRng } from './Trees.js';
import { GameConfig } from '../core/GameConfig.js';
import { BLOCKS, SOLID, SOFT } from './BlockRegistry.js';
/** fest und im Weg (Pflanzen und Setzlinge zählen nicht) */
const blocks = (w, x, y, z) => {
  const id = w.getBlock(x, y, z);
  return SOLID[id] === 1 && !SOFT[id];
};

/** Augen (je Tier bis zu 6 Einzelteile) nur bis zu dieser Entfernung zeigen – weiter weg sind sie kleiner als ein Pixel */
const EYE_DIST = 26;

/** Raster der Tierreviere in der Voxel-Welt (m), Erzeugungs- und Abbauradius um den Spieler */
const VOX_CELL = 30,
  VOX_BIRD = 80,
  VOX_SPAWN = 170,
  VOX_DROP = 230;

// ---------------------------------------------------------------------------
// Tierarten
// Teile: [Gruppe, B, H, T, x, y, z, Farbe, Optionen]  (Kopf zeigt nach -z, y = Mitte der Box)
// Gruppen: body (fest), head (nickt, Drehpunkt headPivot), tail (wedelt), leg (schwingt),
//          wingL / wingR (Flügelschlag). Optionen: { eyes, glow, tex: 'stripes' | 'spots' }
// ---------------------------------------------------------------------------
const legs = (w, h, dx, dz, c, tex) => [
  ['leg', w, h, w, -dx, h / 2, -dz, c, { tex }],
  ['leg', w, h, w, dx, h / 2, -dz, c, { tex }],
  ['leg', w, h, w, -dx, h / 2, dz, c, { tex }],
  ['leg', w, h, w, dx, h / 2, dz, c, { tex }],
];
const pair = (g, w, h, d, x, y, z, c, o) => [
  [g, w, h, d, -x, y, z, c, o],
  [g, w, h, d, x, y, z, c, o],
];

/** Prüfpunkte rund um den Körper (Richtungen, mit dem Körperradius skaliert) */
const RING = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
];
/** Halbe Körperlänge einer Art (aus den Modellteilen, zwischengespeichert) */
function bodyRadius(sp) {
  if (!sp) return 0.4;
  if (sp._r === undefined) {
    let r = 0.3;
    for (const [, w, , d, x, , z] of sp.parts) r = Math.max(r, Math.abs(x) + w / 2, Math.abs(z) + d / 2);
    sp._r = Math.min(1.4, r * 0.85);
  }
  return sp._r;
}

const FOREST = ['forest', 'birch_forest', 'autumn_forest', 'dark_forest', 'cherry_grove', 'redwood_forest'];

export const SPECIES = {
  deer: {
    name: 'Reh',
    biomes: ['plains', 'forest', 'birch_forest', 'autumn_forest', 'cherry_grove', 'mediterranean', 'flower_meadow'],
    herd: [2, 5], walk: 1.4, run: 6.5, flee: 13,
    headPivot: [0, 1.1, -0.45], tailPivot: [0, 1.05, 0.55],
    parts: [
      ...legs(0.13, 0.6, 0.17, 0.38, '#795036'),
      ['body', 0.5, 0.55, 1.1, 0, 0.87, 0, '#95613D'],
      ['body', 0.1, 0.03, 0.1, -0.12, 1.15, -0.15, '#F0E7D5'],
      ['body', 0.1, 0.03, 0.1, 0.1, 1.15, 0.2, '#F0E7D5'],
      ['head', 0.25, 0.55, 0.28, 0, 1.3, -0.52, '#95613D'],
      ['head', 0.34, 0.34, 0.45, 0, 1.6, -0.65, '#95613D', { eyes: true }],
      ['head', 0.22, 0.16, 0.2, 0, 1.53, -0.95, '#D9B99A'],
      ...pair('head', 0.08, 0.2, 0.06, 0.15, 1.82, -0.58, '#7a4d30'),
      ['tail', 0.14, 0.16, 0.12, 0, 1.02, 0.6, '#F0E7D5'],
    ],
  },
  boar: {
    name: 'Wildschwein',
    biomes: ['forest', 'autumn_forest', 'dark_forest', 'taiga', 'swamp', 'mediterranean'],
    herd: [2, 4], walk: 1.1, run: 5, flee: 9,
    headPivot: [0, 0.7, -0.55], tailPivot: [0, 0.85, 0.58],
    parts: [
      ...legs(0.18, 0.35, 0.22, 0.38, '#44352C'),
      ['body', 0.7, 0.6, 1.15, 0, 0.65, 0, '#594638'],
      ['body', 0.12, 0.1, 0.9, 0, 0.99, 0, '#3a2d24'],
      ['head', 0.5, 0.48, 0.5, 0, 0.7, -0.78, '#594638', { eyes: true }],
      ['head', 0.35, 0.25, 0.22, 0, 0.6, -1.08, '#9A7760'],
      ...pair('head', 0.06, 0.12, 0.06, 0.15, 0.55, -1.12, '#F0E7D5'),
      ...pair('head', 0.14, 0.18, 0.1, 0.2, 1.0, -0.68, '#80604D'),
      ['tail', 0.1, 0.25, 0.1, 0, 0.75, 0.62, '#594638'],
    ],
  },
  fox: {
    name: 'Fuchs',
    biomes: ['plains', 'forest', 'birch_forest', 'autumn_forest', 'taiga', 'snowy_plains', 'snowy_taiga', 'tundra', 'alpine', 'flower_meadow'],
    herd: [1, 2], walk: 1.6, run: 7, flee: 11,
    headPivot: [0, 0.55, -0.38], tailPivot: [0, 0.55, 0.38],
    parts: [
      ...legs(0.1, 0.32, 0.13, 0.27, '#3C302A'),
      ['body', 0.38, 0.36, 0.8, 0, 0.5, 0, '#D66A28'],
      ['body', 0.3, 0.06, 0.6, 0, 0.32, 0, '#E9D5B7'],
      ['head', 0.36, 0.32, 0.34, 0, 0.62, -0.52, '#D66A28', { eyes: true, iris: '#5a3a10' }],
      ['head', 0.18, 0.14, 0.22, 0, 0.56, -0.78, '#E9D5B7'],
      ['head', 0.07, 0.07, 0.05, 0, 0.6, -0.9, '#222222'],
      ...pair('head', 0.09, 0.16, 0.06, 0.11, 0.85, -0.5, '#D66A28'),
      ['tail', 0.2, 0.2, 0.55, 0, 0.5, 0.62, '#D66A28'],
      ['tail', 0.2, 0.2, 0.15, 0, 0.5, 0.96, '#F2EDE4'],
    ],
  },
  rabbit: {
    name: 'Hase',
    biomes: ['plains', 'cherry_grove', 'birch_forest', 'savanna', 'mediterranean', 'flower_meadow'],
    herd: [2, 5], walk: 1.2, run: 5.5, flee: 8, hop: true,
    headPivot: [0, 0.38, -0.18], tailPivot: [0, 0.33, 0.2],
    parts: [
      ...pair('leg', 0.14, 0.18, 0.26, 0.11, 0.09, 0.12, '#A38C73'),
      ...pair('leg', 0.08, 0.16, 0.08, 0.08, 0.08, -0.15, '#A38C73'),
      ['body', 0.3, 0.28, 0.42, 0, 0.3, 0, '#B9A58A'],
      ['head', 0.26, 0.26, 0.26, 0, 0.48, -0.25, '#C7B69D', { eyes: true }],
      ...pair('head', 0.07, 0.3, 0.05, 0.07, 0.74, -0.22, '#B9A58A'),
      ['head', 0.05, 0.05, 0.03, 0, 0.45, -0.39, '#e8a0a0'],
      ['tail', 0.14, 0.14, 0.1, 0, 0.33, 0.24, '#F2EEE6'],
    ],
  },
  snowhare: {
    name: 'Schneehase',
    biomes: ['snowy_plains', 'snowy_taiga', 'tundra'],
    herd: [2, 4], walk: 1.2, run: 5.5, flee: 8, hop: true,
    headPivot: [0, 0.38, -0.18], tailPivot: [0, 0.33, 0.2],
    parts: [
      ...pair('leg', 0.14, 0.18, 0.26, 0.11, 0.09, 0.12, '#e3e6ea'),
      ...pair('leg', 0.08, 0.16, 0.08, 0.08, 0.08, -0.15, '#e3e6ea'),
      ['body', 0.3, 0.28, 0.42, 0, 0.3, 0, '#f4f6f8'],
      ['head', 0.26, 0.26, 0.26, 0, 0.48, -0.25, '#f4f6f8', { eyes: true }],
      ...pair('head', 0.07, 0.3, 0.05, 0.07, 0.74, -0.22, '#f4f6f8'),
      ...pair('head', 0.07, 0.06, 0.05, 0.07, 0.87, -0.22, '#2b2b2b'),
      ['tail', 0.14, 0.14, 0.1, 0, 0.33, 0.24, '#ffffff'],
    ],
  },
  squirrel: {
    name: 'Eichhörnchen',
    biomes: FOREST,
    herd: [1, 3], walk: 1.6, run: 5, flee: 7, hop: true,
    headPivot: [0, 0.3, -0.14], tailPivot: [0, 0.28, 0.16],
    parts: [
      ...legs(0.07, 0.12, 0.08, 0.12, '#80502E'),
      ['body', 0.2, 0.22, 0.32, 0, 0.22, 0, '#A85D2C'],
      ['head', 0.2, 0.2, 0.2, 0, 0.36, -0.2, '#B96B32', { eyes: true }],
      ...pair('head', 0.05, 0.09, 0.04, 0.06, 0.5, -0.2, '#80502E'),
      ['tail', 0.16, 0.4, 0.14, 0, 0.45, 0.24, '#C17A40'],
      ['tail', 0.16, 0.12, 0.14, 0, 0.68, 0.18, '#C17A40'],
    ],
  },
  moose: {
    name: 'Elch',
    biomes: ['taiga', 'snowy_taiga', 'redwood_forest', 'snowy_plains', 'tundra'],
    herd: [1, 3], walk: 1.1, run: 4.5, flee: 11,
    headPivot: [0, 1.55, -0.7], tailPivot: [0, 1.6, 0.75],
    parts: [
      ...legs(0.17, 0.9, 0.3, 0.5, '#59402F'),
      ['body', 0.8, 0.85, 1.5, 0, 1.32, 0, '#76503A'],
      ['body', 0.6, 0.2, 0.5, 0, 1.83, -0.35, '#6a4632'],
      ['head', 0.4, 0.6, 0.45, 0, 1.75, -0.8, '#76503A'],
      ['head', 0.45, 0.45, 0.6, 0, 2.05, -1.05, '#805A38', { eyes: true }],
      ['head', 0.35, 0.3, 0.35, 0, 1.95, -1.45, '#B58C6A'],
      ...pair('head', 0.55, 0.1, 0.4, 0.45, 2.35, -1.0, '#A58B6B'),
      ...pair('head', 0.08, 0.22, 0.08, 0.62, 2.5, -1.12, '#A58B6B'),
      ['tail', 0.15, 0.2, 0.1, 0, 1.55, 0.78, '#59402F'],
    ],
  },
  zebra: {
    name: 'Zebra',
    biomes: ['savanna'],
    herd: [4, 8], walk: 1.3, run: 7, flee: 13,
    headPivot: [0, 1.45, -0.65], tailPivot: [0, 1.5, 0.7],
    parts: [
      ...legs(0.15, 0.85, 0.25, 0.5, '#f0ede4', 'stripes'),
      ['body', 0.7, 0.8, 1.4, 0, 1.25, 0, '#f0ede4', { tex: 'stripes' }],
      ['head', 0.35, 0.75, 0.4, 0, 1.75, -0.75, '#f0ede4', { tex: 'stripes' }],
      ['head', 0.1, 0.75, 0.25, 0, 1.85, -0.62, '#242424'],
      ['head', 0.36, 0.4, 0.55, 0, 2.1, -1.0, '#f0ede4', { tex: 'stripes', eyes: true }],
      ['head', 0.3, 0.2, 0.25, 0, 2.0, -1.32, '#343434'],
      ...pair('head', 0.08, 0.18, 0.06, 0.12, 2.38, -0.9, '#f0ede4'),
      ['tail', 0.1, 0.6, 0.1, 0, 1.2, 0.74, '#343434'],
    ],
  },
  giraffe: {
    name: 'Giraffe',
    biomes: ['savanna'],
    herd: [2, 4], walk: 1.0, run: 4.5, flee: 13,
    headPivot: [0, 1.95, -0.55], tailPivot: [0, 1.95, 0.7],
    parts: [
      ...legs(0.18, 1.2, 0.25, 0.5, '#E5B84E', 'spots'),
      ['body', 0.75, 0.85, 1.4, 0, 1.62, 0, '#E5B84E', { tex: 'spots' }],
      ['head', 0.35, 2.0, 0.4, 0, 2.9, -0.6, '#E5B84E', { tex: 'spots' }],
      ['head', 0.06, 1.8, 0.1, 0, 2.9, -0.38, '#805A38'],
      ['head', 0.4, 0.45, 0.6, 0, 4.05, -0.85, '#E5B84E', { tex: 'spots', eyes: true }],
      ['head', 0.3, 0.25, 0.3, 0, 3.95, -1.25, '#D9A94A'],
      ...pair('head', 0.08, 0.25, 0.08, 0.12, 4.38, -0.75, '#805A38'),
      ['tail', 0.08, 0.7, 0.08, 0, 1.6, 0.72, '#805A38'],
    ],
  },
  elephant: {
    name: 'Elefant',
    biomes: ['savanna', 'tropical'],
    herd: [2, 4], walk: 0.9, run: 3.5, flee: 9,
    headPivot: [0, 2.1, -1.0], tailPivot: [0, 2.1, 1.0],
    parts: [
      ...legs(0.45, 1.0, 0.5, 0.65, '#777D7B'),
      ['body', 1.5, 1.4, 2.0, 0, 1.7, 0, '#858A88'],
      ['head', 1.1, 1.1, 0.9, 0, 2.3, -1.35, '#858A88', { eyes: true }],
      ['head', 0.3, 1.1, 0.3, 0, 1.45, -1.75, '#777D7B'],
      ['head', 0.26, 0.26, 0.36, 0, 0.98, -1.85, '#777D7B'],
      ...pair('head', 0.12, 1.0, 0.8, 0.62, 2.35, -1.2, '#999D98'),
      ...pair('head', 0.12, 0.12, 0.45, 0.3, 1.75, -1.9, '#E8DCC2'),
      ['tail', 0.1, 0.7, 0.1, 0, 1.75, 1.03, '#777D7B'],
    ],
  },
  meerkat: {
    name: 'Erdmännchen',
    biomes: ['savanna', 'desert', 'badlands'],
    herd: [3, 6], walk: 1.0, run: 4, flee: 7, upright: true,
    headPivot: [0, 0.65, 0], tailPivot: [0, 0.25, 0.12],
    parts: [
      ...pair('leg', 0.1, 0.2, 0.12, 0.08, 0.1, 0, '#80603D'),
      ['body', 0.25, 0.45, 0.25, 0, 0.43, 0, '#B68B58'],
      ...pair('body', 0.07, 0.25, 0.07, 0.15, 0.5, -0.08, '#B68B58'),
      ['head', 0.24, 0.24, 0.26, 0, 0.78, -0.05, '#C49A65', { eyes: true }],
      ['head', 0.14, 0.12, 0.14, 0, 0.74, -0.22, '#E2D1B4'],
      ['tail', 0.08, 0.45, 0.08, 0, 0.2, 0.18, '#80603D'],
    ],
  },
  capybara: {
    name: 'Wasserschwein',
    biomes: ['swamp', 'mangrove_swamp', 'tropical', 'palm_coast'],
    herd: [3, 6], walk: 0.8, run: 3, flee: 6,
    headPivot: [0, 0.6, -0.45], tailPivot: [0, 0.6, 0.48],
    parts: [
      ...legs(0.14, 0.25, 0.22, 0.32, '#76523D'),
      ['body', 0.6, 0.55, 0.95, 0, 0.52, 0, '#956B4C'],
      ['head', 0.42, 0.42, 0.5, 0, 0.7, -0.65, '#A77B59', { eyes: true }],
      ['head', 0.36, 0.25, 0.2, 0, 0.62, -0.95, '#76523D'],
      ...pair('head', 0.1, 0.1, 0.08, 0.16, 0.94, -0.55, '#76523D'),
    ],
  },
  wolf: {
    name: 'Wolf',
    biomes: ['taiga', 'snowy_taiga', 'dark_forest', 'redwood_forest', 'alpine', 'tundra'],
    herd: [3, 5], walk: 1.7, run: 7.5, flee: 0,
    headPivot: [0, 0.8, -0.45], tailPivot: [0, 0.78, 0.5],
    parts: [
      ...legs(0.12, 0.45, 0.14, 0.32, '#5d5f63'),
      ['body', 0.44, 0.44, 0.95, 0, 0.66, 0, '#7d8087'],
      ['body', 0.48, 0.5, 0.36, 0, 0.72, -0.3, '#8b8e95'],
      ['body', 0.32, 0.08, 0.7, 0, 0.42, 0.02, '#c9cbcf'],
      ['head', 0.38, 0.36, 0.38, 0, 0.86, -0.62, '#7d8087', { eyes: true, iris: '#5a3a10' }],
      ['head', 0.2, 0.16, 0.26, 0, 0.78, -0.9, '#b9bcc1'],
      ['head', 0.08, 0.07, 0.05, 0, 0.83, -1.04, '#1e1e1e'],
      ...pair('head', 0.1, 0.16, 0.07, 0.12, 1.1, -0.58, '#5d5f63'),
      ['tail', 0.14, 0.14, 0.5, 0, 0.66, 0.68, '#6b6e74'],
    ],
  },
  bear: {
    name: 'Braunbär',
    biomes: ['forest', 'taiga', 'dark_forest', 'redwood_forest', 'autumn_forest', 'alpine'],
    herd: [1, 2], walk: 0.9, run: 4.5, flee: 0,
    headPivot: [0, 1.15, -0.7], tailPivot: [0, 1.05, 0.75],
    parts: [
      ...legs(0.28, 0.55, 0.28, 0.5, '#4a3222'),
      ['body', 0.95, 0.85, 1.45, 0, 1.0, 0, '#6a4630'],
      ['body', 0.8, 0.25, 0.5, 0, 1.5, -0.35, '#5e3e2a'],
      ['head', 0.6, 0.55, 0.52, 0, 1.15, -0.95, '#6a4630', { eyes: true, iris: '#5a3a10' }],
      ['head', 0.3, 0.24, 0.24, 0, 1.03, -1.3, '#a77f5c'],
      ['head', 0.12, 0.09, 0.05, 0, 1.1, -1.43, '#1e1e1e'],
      ...pair('head', 0.16, 0.16, 0.1, 0.22, 1.5, -0.88, '#4a3222'),
      ['tail', 0.18, 0.16, 0.14, 0, 1.15, 0.78, '#5e3e2a'],
    ],
  },
  panda: {
    name: 'Panda',
    biomes: ['bamboo_forest'],
    herd: [1, 3], walk: 0.6, run: 2.2, flee: 6,
    headPivot: [0, 1.0, -0.6], tailPivot: [0, 0.95, 0.65],
    parts: [
      ...legs(0.26, 0.5, 0.26, 0.45, '#1e1e22'),
      ['body', 0.85, 0.75, 1.25, 0, 0.9, 0, '#f2f0ea'],
      ['body', 0.9, 0.79, 0.36, 0, 0.9, -0.3, '#1e1e22'],
      ['head', 0.56, 0.5, 0.48, 0, 1.02, -0.82, '#f2f0ea', { eyes: true, sclera: '#1e1e22', iris: '#4a3a30' }],
      // schwarze Augenflecken, leicht schräg nach außen unten
      ...pair('head', 0.19, 0.16, 0.02, 0.15, 1.08, -1.052, '#1e1e22'),
      ['head', 0.24, 0.18, 0.16, 0, 0.92, -1.12, '#f2f0ea'],
      ['head', 0.1, 0.07, 0.05, 0, 0.98, -1.21, '#1e1e22'],
      ...pair('head', 0.2, 0.2, 0.12, 0.24, 1.33, -0.76, '#1e1e22'),
      ['tail', 0.14, 0.12, 0.1, 0, 1.0, 0.66, '#f2f0ea'],
    ],
  },
  penguin: {
    name: 'Pinguin',
    biomes: ['snowy_plains', 'ice_sheet', 'glacier'],
    herd: [4, 8], walk: 0.55, run: 1.6, flee: 0, waddle: true, upright: true,
    headPivot: [0, 0.95, 0], tailPivot: [0, 0.2, 0.22],
    parts: [
      ...pair('leg', 0.14, 0.06, 0.2, 0.1, 0.03, -0.06, '#f0a028'),
      ['body', 0.46, 0.75, 0.42, 0, 0.45, 0, '#23262b'],
      ['body', 0.36, 0.6, 0.05, 0, 0.42, -0.21, '#f4f4f0'],
      ...pair('body', 0.07, 0.42, 0.22, 0.26, 0.55, 0, '#23262b'),
      ['head', 0.36, 0.32, 0.34, 0, 0.98, -0.02, '#23262b', { eyes: true }],
      ['head', 0.26, 0.12, 0.04, 0, 1.0, -0.2, '#f4f4f0'],
      ['head', 0.1, 0.07, 0.14, 0, 0.94, -0.25, '#f0a028'],
      ['tail', 0.2, 0.06, 0.12, 0, 0.12, 0.24, '#23262b'],
    ],
  },
  crocodile: {
    name: 'Krokodil',
    biomes: ['swamp', 'mangrove_swamp', 'tropical'],
    herd: [1, 2], walk: 0.5, run: 3, flee: 0,
    headPivot: [0, 0.32, -0.8], tailPivot: [0, 0.3, 0.8],
    parts: [
      ...legs(0.16, 0.2, 0.36, 0.5, '#3f4f26'),
      ['body', 0.62, 0.3, 1.6, 0, 0.32, 0, '#4f6230'],
      ['body', 0.1, 0.08, 1.4, -0.14, 0.5, 0, '#3f4f26'],
      ['body', 0.1, 0.08, 1.4, 0.14, 0.5, 0, '#3f4f26'],
      ['body', 0.52, 0.06, 1.3, 0, 0.17, 0, '#b4b27a'],
      ['head', 0.46, 0.24, 0.45, 0, 0.36, -1.0, '#4f6230', { eyes: true, iris: '#5a3a10' }],
      ['head', 0.36, 0.14, 0.55, 0, 0.29, -1.45, '#4f6230'],
      ...pair('head', 0.03, 0.05, 0.4, 0.15, 0.22, -1.45, '#ecebd8'),
      ['tail', 0.36, 0.22, 0.8, 0, 0.3, 1.18, '#4f6230'],
      ['tail', 0.2, 0.14, 0.6, 0, 0.27, 1.85, '#3f4f26'],
    ],
  },
  // --- seit 0.10: mehr Tiere für die Biome -------------------------------------
  sheep: {
    name: 'Schaf',
    biomes: ['plains', 'flower_meadow', 'alpine', 'mediterranean'],
    herd: [3, 6], walk: 0.9, run: 4, flee: 8,
    headPivot: [0, 0.95, -0.45], tailPivot: [0, 0.9, 0.52],
    parts: [
      ...legs(0.14, 0.45, 0.22, 0.38, '#3a3330'),
      ['body', 0.8, 0.65, 1.05, 0, 0.82, 0, '#ECE8DF'],
      ['body', 0.7, 0.12, 0.9, 0, 1.18, 0, '#F4F1EA'],
      ['head', 0.36, 0.4, 0.42, 0, 1.0, -0.64, '#3a3330', { eyes: true, iris: '#7a5a20' }],
      ['head', 0.42, 0.14, 0.32, 0, 1.25, -0.6, '#ECE8DF'],
      ...pair('head', 0.18, 0.07, 0.1, 0.26, 1.08, -0.58, '#3a3330'),
      ['tail', 0.18, 0.2, 0.14, 0, 0.9, 0.56, '#ECE8DF'],
    ],
  },
  bison: {
    name: 'Wisent',
    biomes: ['plains', 'tundra', 'snowy_plains'],
    herd: [3, 6], walk: 0.8, run: 5, flee: 10,
    headPivot: [0, 1.2, -0.75], tailPivot: [0, 1.4, 0.8],
    parts: [
      ...legs(0.2, 0.6, 0.3, 0.55, '#2e231c'),
      ['body', 0.95, 0.95, 1.6, 0, 1.15, 0, '#5a4232'],
      ['body', 0.9, 0.5, 0.7, 0, 1.75, -0.35, '#4a3426'],
      ['body', 1.02, 0.95, 0.5, 0, 1.25, -0.55, '#3e2b1f'],
      ['head', 0.6, 0.6, 0.5, 0, 1.15, -1.02, '#3e2b1f', { eyes: true, iris: '#3a2a1a' }],
      ['head', 0.42, 0.3, 0.2, 0, 0.98, -1.32, '#2b201a'],
      ['head', 0.25, 0.3, 0.15, 0, 0.75, -1.1, '#2b201a'],
      ...pair('head', 0.08, 0.22, 0.08, 0.34, 1.45, -0.95, '#d9cfbf'),
      ['tail', 0.08, 0.5, 0.08, 0, 1.2, 0.82, '#2e231c'],
    ],
  },
  ibex: {
    name: 'Steinbock',
    biomes: ['alpine', 'tundra'],
    herd: [2, 4], walk: 1.1, run: 6, flee: 12,
    headPivot: [0, 1.05, -0.45], tailPivot: [0, 0.95, 0.48],
    parts: [
      ...legs(0.11, 0.55, 0.18, 0.35, '#6e5a46'),
      ['body', 0.45, 0.5, 0.95, 0, 0.82, 0, '#8c7558'],
      ['body', 0.4, 0.08, 0.75, 0, 0.58, 0, '#e4dccd'],
      ['head', 0.24, 0.4, 0.24, 0, 1.02, -0.46, '#8c7558'],
      ['head', 0.3, 0.32, 0.42, 0, 1.25, -0.64, '#8c7558', { eyes: true, iris: '#7a5a20' }],
      ['head', 0.1, 0.16, 0.08, 0, 1.02, -0.8, '#4a3d30'],
      ...pair('head', 0.07, 0.45, 0.1, 0.09, 1.6, -0.5, '#6b5a45'),
      ...pair('head', 0.07, 0.1, 0.3, 0.09, 1.82, -0.36, '#6b5a45'),
      ['tail', 0.08, 0.14, 0.08, 0, 0.98, 0.5, '#4a3d30'],
    ],
  },
  camel: {
    name: 'Kamel',
    biomes: ['desert', 'badlands'],
    herd: [2, 4], walk: 0.9, run: 4.5, flee: 9,
    headPivot: [0, 1.7, -0.7], tailPivot: [0, 1.65, 0.72],
    parts: [
      ...legs(0.16, 1.1, 0.25, 0.5, '#b88b52'),
      ['body', 0.7, 0.7, 1.4, 0, 1.45, 0, '#c89a5e'],
      ['body', 0.5, 0.45, 0.55, 0, 1.98, 0, '#c09058'],
      ['head', 0.28, 0.75, 0.3, 0, 1.75, -0.82, '#c89a5e'],
      ['head', 0.32, 0.32, 0.6, 0, 2.2, -1.05, '#c89a5e', { eyes: true, iris: '#4a3018' }],
      ['head', 0.26, 0.22, 0.2, 0, 2.12, -1.42, '#a87a48'],
      ...pair('head', 0.06, 0.12, 0.06, 0.12, 2.42, -0.95, '#a87a48'),
      ['tail', 0.08, 0.5, 0.08, 0, 1.45, 0.74, '#a87a48'],
    ],
  },
  flamingo: {
    name: 'Flamingo',
    biomes: ['palm_coast', 'swamp', 'mangrove_swamp'],
    herd: [4, 8], walk: 0.6, run: 3, flee: 9,
    headPivot: [0, 1.15, -0.2], tailPivot: [0, 1.05, 0.3],
    parts: [
      ...pair('leg', 0.05, 0.8, 0.05, 0.07, 0.4, 0, '#e07a8a'),
      ['body', 0.36, 0.36, 0.6, 0, 1.0, 0, '#f49ab0'],
      ...pair('body', 0.06, 0.28, 0.45, 0.2, 1.02, 0.02, '#ef7f9a'),
      ['head', 0.08, 0.55, 0.08, 0, 1.38, -0.24, '#f49ab0'],
      ['head', 0.16, 0.16, 0.22, 0, 1.68, -0.3, '#f49ab0', { eyes: true }],
      ['head', 0.07, 0.1, 0.18, 0, 1.62, -0.48, '#2b2b2b'],
      ['tail', 0.2, 0.1, 0.18, 0, 1.05, 0.36, '#2b2b2b'],
    ],
  },
  turtle: {
    name: 'Schildkröte',
    biomes: ['palm_coast', 'swamp', 'mangrove_swamp', 'tropical'],
    herd: [1, 3], walk: 0.25, run: 0.6, flee: 0,
    headPivot: [0, 0.3, -0.4], tailPivot: [0, 0.24, 0.4],
    parts: [
      ...legs(0.14, 0.14, 0.26, 0.28, '#6f8f4e'),
      ['body', 0.7, 0.3, 0.8, 0, 0.3, 0, '#5b6e3a'],
      ['body', 0.5, 0.12, 0.6, 0, 0.5, 0, '#4a5a2e'],
      ['body', 0.66, 0.06, 0.76, 0, 0.13, 0, '#c9bd86'],
      ['head', 0.22, 0.18, 0.24, 0, 0.3, -0.52, '#6f8f4e', { eyes: true }],
      ['tail', 0.08, 0.06, 0.14, 0, 0.24, 0.46, '#6f8f4e'],
    ],
  },
  reindeer: {
    name: 'Rentier',
    biomes: ['tundra', 'snowy_plains', 'snowy_taiga'],
    herd: [3, 6], walk: 1.2, run: 6, flee: 12,
    headPivot: [0, 1.12, -0.45], tailPivot: [0, 1.1, 0.58],
    parts: [
      ...legs(0.13, 0.6, 0.18, 0.4, '#5a4a3c'),
      ['body', 0.55, 0.6, 1.15, 0, 0.9, 0, '#8a7562'],
      ['body', 0.58, 0.5, 0.4, 0, 0.95, -0.4, '#e8e0d2'],
      ['head', 0.28, 0.5, 0.3, 0, 1.3, -0.52, '#e8e0d2'],
      ['head', 0.32, 0.32, 0.46, 0, 1.58, -0.7, '#8a7562', { eyes: true, iris: '#3a2a1a' }],
      ['head', 0.22, 0.16, 0.2, 0, 1.5, -0.97, '#5a4a3c'],
      ...pair('head', 0.06, 0.45, 0.06, 0.14, 1.95, -0.6, '#d6c7a8'),
      ...pair('head', 0.06, 0.06, 0.3, 0.14, 2.12, -0.48, '#d6c7a8'),
      ...pair('head', 0.22, 0.06, 0.06, 0.25, 2.0, -0.62, '#d6c7a8'),
      ['tail', 0.14, 0.14, 0.1, 0, 1.1, 0.6, '#e8e0d2'],
    ],
  },
  hedgehog: {
    name: 'Igel',
    biomes: ['forest', 'flower_meadow', 'autumn_forest', 'birch_forest'],
    herd: [1, 2], walk: 0.5, run: 1.5, flee: 4,
    headPivot: [0, 0.16, -0.2], tailPivot: [0, 0.2, 0.24],
    parts: [
      ...legs(0.06, 0.08, 0.12, 0.12, '#5a4636'),
      ['body', 0.36, 0.26, 0.46, 0, 0.2, 0, '#6b5444'],
      ['body', 0.4, 0.2, 0.44, 0, 0.3, 0.03, '#4a3a2e'],
      ['head', 0.2, 0.16, 0.2, 0, 0.16, -0.3, '#c8b08e', { eyes: true }],
      ['head', 0.06, 0.05, 0.06, 0, 0.15, -0.43, '#1e1e1e'],
    ],
  },
  // --- andere Planeten ---------------------------------------------------------
  lavabeetle: {
    name: 'Lavakäfer',
    biomes: ['ashlands', 'cinder_fields'],
    herd: [2, 4], walk: 0.9, run: 3, flee: 0,
    headPivot: [0, 0.35, -0.45], tailPivot: [0, 0.35, 0.5],
    parts: [
      ...legs(0.07, 0.25, 0.36, 0.32, '#2a2423'),
      ...pair('leg', 0.07, 0.25, 0.07, 0.38, 0.125, 0, '#2a2423'),
      ['body', 0.68, 0.3, 0.95, 0, 0.4, 0.05, '#2f2a29'],
      ['body', 0.06, 0.08, 0.9, 0, 0.58, 0.05, '#ff7a24', { glow: true }],
      ...pair('body', 0.05, 0.07, 0.6, 0.2, 0.56, 0.1, '#ff9a3a', { glow: true }),
      ['head', 0.4, 0.26, 0.3, 0, 0.38, -0.55, '#3a3230', { eyes: true }],
      ...pair('head', 0.06, 0.06, 0.22, 0.12, 0.32, -0.78, '#ffd35a', { glow: true }),
      ['tail', 0.3, 0.15, 0.12, 0, 0.36, 0.55, '#ff7a24', { glow: true }],
    ],
  },
  yeti: {
    name: 'Eis-Yeti',
    biomes: ['ice_sheet'],
    planetOnly: true,
    herd: [1, 1], walk: 0.8, run: 3, flee: 0, upright: true,
    headPivot: [0, 2.0, 0], tailPivot: [0, 1.0, 0.35],
    parts: [
      ...pair('leg', 0.32, 0.75, 0.36, 0.24, 0.375, 0, '#dfe9ee'),
      ['body', 1.0, 1.05, 0.7, 0, 1.25, 0, '#f2f7fa'],
      ...pair('body', 0.26, 0.95, 0.3, 0.63, 1.15, -0.05, '#e3edf2'),
      ...pair('body', 0.28, 0.2, 0.32, 0.63, 0.6, -0.05, '#8fb6cc'),
      ['head', 0.62, 0.58, 0.58, 0, 2.05, -0.05, '#f2f7fa'],
      ['head', 0.42, 0.34, 0.06, 0, 2.0, -0.35, '#8fb6cc', { eyes: true }],
      ...pair('head', 0.08, 0.2, 0.08, 0.34, 2.38, -0.05, '#c6dbe6'),
      ['tail', 0.2, 0.2, 0.1, 0, 1.0, 0.38, '#e3edf2'],
    ],
  },
  emberrunner: {
    name: 'Glutläufer',
    biomes: ['ashlands', 'cinder_fields'],
    herd: [2, 4], walk: 1.4, run: 6, flee: 9,
    headPivot: [0, 0.5, -0.5], tailPivot: [0, 0.45, 0.5],
    parts: [
      ...legs(0.16, 0.25, 0.22, 0.35, '#393432'),
      ['body', 0.6, 0.45, 1.0, 0, 0.48, 0, '#393432'],
      ['body', 0.3, 0.15, 0.65, 0, 0.78, 0, '#FF792F', { glow: true }],
      ['head', 0.45, 0.4, 0.4, 0, 0.6, -0.68, '#493A35'],
      ...pair('head', 0.1, 0.1, 0.06, 0.15, 0.68, -0.89, '#FFE45C', { glow: true }),
      ['tail', 0.25, 0.25, 0.65, 0, 0.4, 0.82, '#493A35'],
      ['tail', 0.1, 0.05, 0.5, 0, 0.54, 0.82, '#FF792F', { glow: true }],
    ],
  },
  slagturtle: {
    name: 'Schlackenschildkröte',
    biomes: ['cinder_fields', 'ashlands'],
    herd: [1, 2], walk: 0.4, run: 0.4, flee: 0,
    headPivot: [0, 0.45, -0.55], tailPivot: [0, 0.3, 0.55],
    parts: [
      ...legs(0.22, 0.3, 0.35, 0.35, '#51433C'),
      ['body', 0.9, 0.25, 1.1, 0, 0.35, 0, '#493A35'],
      ['body', 1.0, 0.6, 1.1, 0, 0.75, 0, '#343B40'],
      ['body', 0.4, 0.12, 0.4, 0, 1.1, 0, '#FF792F', { glow: true }],
      ['head', 0.4, 0.35, 0.4, 0, 0.5, -0.75, '#51433C', { eyes: true }],
      ['tail', 0.15, 0.15, 0.3, 0, 0.3, 0.68, '#51433C'],
    ],
  },
  frostfox: {
    name: 'Frostfuchs',
    biomes: ['ice_sheet', 'snowy_taiga'],
    planetOnly: true,
    herd: [1, 3], walk: 1.6, run: 7, flee: 11,
    headPivot: [0, 0.55, -0.38], tailPivot: [0, 0.55, 0.38],
    parts: [
      ...legs(0.1, 0.32, 0.13, 0.27, '#B5D9E8'),
      ['body', 0.4, 0.38, 0.8, 0, 0.5, 0, '#E8F4F7'],
      ['head', 0.36, 0.32, 0.34, 0, 0.62, -0.52, '#DCECF2', { eyes: true }],
      ['head', 0.18, 0.14, 0.22, 0, 0.56, -0.78, '#B5D9E8'],
      ...pair('head', 0.09, 0.18, 0.06, 0.11, 0.86, -0.5, '#8DC8E8'),
      ['tail', 0.3, 0.3, 0.55, 0, 0.52, 0.62, '#F4FAFF'],
      ['tail', 0.3, 0.3, 0.15, 0, 0.52, 0.96, '#8DC8E8'],
    ],
  },
  iceseal: {
    name: 'Eisrobbe',
    biomes: ['ice_sheet'],
    herd: [3, 6], walk: 0.6, run: 2, flee: 6, waddle: true,
    headPivot: [0, 0.4, -0.55], tailPivot: [0, 0.2, 0.6],
    parts: [
      ...pair('leg', 0.25, 0.08, 0.4, 0.42, 0.06, -0.25, '#8BBED3'),
      ['body', 0.7, 0.55, 1.2, 0, 0.32, 0, '#A9D6E8'],
      ['body', 0.55, 0.1, 0.9, 0, 0.08, 0, '#E9F5F7'],
      ['head', 0.5, 0.45, 0.45, 0, 0.55, -0.75, '#BBDDEB', { eyes: true }],
      ['head', 0.28, 0.18, 0.2, 0, 0.48, -1.0, '#D7EBF0'],
      ['tail', 0.45, 0.08, 0.25, 0, 0.15, 0.7, '#8BBED3'],
    ],
  },
  crystaldeer: {
    name: 'Kristallhirsch',
    biomes: ['alien_grove', 'crystal_plains'],
    herd: [2, 4], walk: 1.3, run: 6, flee: 12,
    headPivot: [0, 1.2, -0.45], tailPivot: [0, 1.05, 0.55],
    parts: [
      ...legs(0.13, 0.75, 0.2, 0.35, '#46686D'),
      ['body', 0.6, 0.6, 1.1, 0, 1.05, 0, '#557C80'],
      ['body', 0.12, 0.15, 0.12, 0, 1.42, -0.2, '#43DCCB', { glow: true }],
      ['body', 0.12, 0.15, 0.12, 0, 1.42, 0.2, '#43DCCB', { glow: true }],
      ['head', 0.3, 0.6, 0.35, 0, 1.45, -0.55, '#659B9C'],
      ['head', 0.4, 0.4, 0.45, 0, 1.85, -0.7, '#659B9C', { eyes: true }],
      ...pair('head', 0.12, 0.65, 0.12, 0.22, 2.3, -0.65, '#43DCCB', { glow: true }),
      ['tail', 0.2, 0.2, 0.2, 0, 1.05, 0.6, '#43DCCB', { glow: true }],
    ],
  },
};

/** Haustiere (Charakter-Editor, look.pt): Index → Art; Hund, Katze und Roboter gibt es nur als Begleiter */
export const PET_SPECIES = [null, 'dog', 'cat', 'fox', 'penguin', 'robot'];
Object.assign(SPECIES, {
  dog: {
    name: 'Hund', biomes: [], pet: true,
    herd: [1, 1], walk: 1.6, run: 6.5, flee: 0,
    headPivot: [0, 0.6, -0.35], tailPivot: [0, 0.6, 0.35],
    parts: [
      ...legs(0.11, 0.32, 0.13, 0.25, '#b9814a'),
      ['body', 0.36, 0.34, 0.72, 0, 0.5, 0, '#c9925a'],
      ['body', 0.3, 0.06, 0.5, 0, 0.32, 0, '#efe2cf'],
      ['head', 0.34, 0.32, 0.32, 0, 0.7, -0.48, '#c9925a', { eyes: true }],
      ['head', 0.2, 0.15, 0.2, 0, 0.62, -0.72, '#efe2cf'],
      ['head', 0.08, 0.07, 0.05, 0, 0.67, -0.83, '#1e1e1e'],
      ...pair('head', 0.08, 0.2, 0.1, 0.19, 0.68, -0.44, '#8a5a30'),
      ['body', 0.38, 0.06, 0.08, 0, 0.6, -0.33, '#d6403a'],
      ['tail', 0.08, 0.08, 0.36, 0, 0.66, 0.5, '#c9925a'],
    ],
  },
  cat: {
    name: 'Katze', biomes: [], pet: true,
    herd: [1, 1], walk: 1.4, run: 6, flee: 0,
    headPivot: [0, 0.45, -0.3], tailPivot: [0, 0.48, 0.3],
    parts: [
      ...legs(0.08, 0.26, 0.09, 0.22, '#4a4a52'),
      ['body', 0.26, 0.26, 0.6, 0, 0.38, 0, '#5c5c66'],
      ['body', 0.27, 0.05, 0.12, 0, 0.46, 0.05, '#3e3e46'],
      ['head', 0.3, 0.26, 0.26, 0, 0.55, -0.38, '#5c5c66', { eyes: true }],
      ['head', 0.14, 0.08, 0.06, 0, 0.5, -0.52, '#e8e2da'],
      ...pair('head', 0.08, 0.1, 0.05, 0.09, 0.72, -0.38, '#4a4a52'),
      ['tail', 0.07, 0.07, 0.5, 0, 0.6, 0.48, '#5c5c66'],
    ],
  },
  robot: {
    name: 'Roboter', biomes: [], pet: true,
    herd: [1, 1], walk: 1.6, run: 6.5, flee: 0, waddle: true, upright: true,
    headPivot: [0, 0.75, 0], tailPivot: [0, 0.45, 0.2],
    parts: [
      ...pair('leg', 0.12, 0.22, 0.16, 0.12, 0.11, 0, '#4a5058'),
      ['body', 0.44, 0.4, 0.36, 0, 0.42, 0, '#f2b134'],
      ['body', 0.3, 0.06, 0.37, 0, 0.42, 0, '#2c3036'],
      ['body', 0.18, 0.12, 0.04, 0, 0.5, -0.19, '#43dccb', { glow: true }],
      ['head', 0.36, 0.26, 0.3, 0, 0.78, 0, '#cfd5db'],
      ['head', 0.28, 0.1, 0.04, 0, 0.8, -0.16, '#43dccb', { glow: true }],
      ['head', 0.04, 0.18, 0.04, 0, 1.0, 0, '#4a5058'],
      ['head', 0.08, 0.08, 0.08, 0, 1.12, 0, '#ff5a3a', { glow: true }],
      ['tail', 0.16, 0.16, 0.08, 0, 0.45, 0.22, '#4a5058'],
    ],
  },
});

/** Vögel: fliegen als Schwarm. Modell in Flughaltung, Flügel klappen um ihre Innenkante */
export const BIRDS = {
  songbird: {
    name: 'Singvogel',
    biomes: [...FOREST, 'plains', 'savanna', 'tropical', 'mediterranean', 'flower_meadow'],
    flock: [6, 12], speed: 7, alt: [12, 22], radius: [18, 32], flap: 18, day: true, sound: 'chirp',
    parts: [
      ['body', 0.25, 0.22, 0.4, 0, 0, 0, '#43B9E8'],
      ['body', 0.22, 0.2, 0.2, 0, 0.08, -0.28, '#43B9E8', { eyes: true }],
      ['body', 0.1, 0.06, 0.12, 0, 0.06, -0.43, '#D99A32'],
      ['body', 0.14, 0.05, 0.22, 0, 0.02, 0.3, '#D99A32'],
      ['wingL', 0.32, 0.04, 0.26, -0.28, 0.05, 0, '#2875A8'],
      ['wingR', 0.32, 0.04, 0.26, 0.28, 0.05, 0, '#2875A8'],
    ],
  },
  goose: {
    name: 'Wildgans',
    biomes: ['plains', 'snowy_plains', 'swamp', 'mangrove_swamp', 'palm_coast', 'tundra'],
    flock: [5, 9], speed: 6, alt: [20, 30], radius: [40, 70], flap: 7, day: true, formation: 'v', sound: 'honk',
    parts: [
      ['body', 0.4, 0.36, 0.75, 0, 0, 0, '#E6E0D2'],
      ['body', 0.14, 0.14, 0.42, 0, 0.1, -0.56, '#E6E0D2'],
      ['body', 0.2, 0.2, 0.25, 0, 0.12, -0.86, '#E6E0D2', { eyes: true }],
      ['body', 0.12, 0.08, 0.16, 0, 0.1, -1.05, '#D99A32'],
      ['body', 0.22, 0.06, 0.2, 0, 0.04, 0.46, '#C8C5BC'],
      ['wingL', 0.6, 0.05, 0.4, -0.5, 0.1, 0, '#C8C5BC'],
      ['wingR', 0.6, 0.05, 0.4, 0.5, 0.1, 0, '#C8C5BC'],
    ],
  },
  parrot: {
    name: 'Papagei',
    biomes: ['tropical', 'palm_coast', 'mangrove_swamp'],
    flock: [3, 6], speed: 6, alt: [9, 16], radius: [14, 24], flap: 14, day: true, sound: 'chirp',
    parts: [
      ['body', 0.26, 0.26, 0.4, 0, 0, 0, '#28A85A'],
      ['body', 0.24, 0.22, 0.22, 0, 0.1, -0.28, '#E84D3D', { eyes: true }],
      ['body', 0.12, 0.12, 0.12, 0, 0.05, -0.44, '#343B40'],
      ['body', 0.12, 0.05, 0.45, 0, 0, 0.4, '#D99A32'],
      ['wingL', 0.36, 0.04, 0.26, -0.3, 0.05, 0, '#2874C7'],
      ['wingR', 0.36, 0.04, 0.26, 0.3, 0.05, 0, '#2874C7'],
    ],
  },
  jellyfish: {
    name: 'Xeno-Qualle',
    biomes: ['alien_grove', 'crystal_plains'],
    flock: [3, 6], speed: 1.1, alt: [3, 7], radius: [6, 12], flap: 1.6, always: true, bank: 0, bob: 0.8,
    parts: [
      ['body', 0.8, 0.4, 0.8, 0, 0, 0, '#b76cf0', { glow: true }],
      ['body', 0.55, 0.2, 0.55, 0, 0.26, 0, '#d6a4ff', { glow: true }],
      ['body', 0.3, 0.2, 0.3, 0, -0.05, 0, '#43dccb', { glow: true }],
      ...pair('body', 0.05, 0.7, 0.05, 0.22, -0.55, -0.18, '#9a5ad8'),
      ...pair('body', 0.05, 0.9, 0.05, 0.18, -0.65, 0.2, '#9a5ad8'),
      ['body', 0.05, 1.0, 0.05, 0, -0.7, 0, '#43dccb', { glow: true }],
      ['wingL', 0.2, 0.04, 0.6, -0.48, -0.15, 0, '#9a5ad8'],
      ['wingR', 0.2, 0.04, 0.6, 0.48, -0.15, 0, '#9a5ad8'],
    ],
  },
  // seit 0.10: Schmetterlinge über Wiesen, Adler über Bergen und Steppe
  butterfly: {
    name: 'Schmetterling',
    biomes: ['flower_meadow', 'cherry_grove', 'plains', 'mediterranean'],
    flock: [5, 9], speed: 1.4, alt: [1.2, 2.6], radius: [4, 8], flap: 22, day: true, bank: 0, bob: 0.5, spread: [6, 1.2],
    parts: [
      ['body', 0.04, 0.04, 0.18, 0, 0, 0, '#2b2b2b'],
      ['wingL', 0.2, 0.02, 0.22, -0.11, 0, 0, '#f2a93b'],
      ['wingR', 0.2, 0.02, 0.22, 0.11, 0, 0, '#f2a93b'],
    ],
  },
  bluewing: {
    name: 'Bläuling',
    biomes: ['flower_meadow', 'tropical', 'birch_forest', 'bamboo_forest'],
    flock: [4, 8], speed: 1.3, alt: [1.2, 2.8], radius: [4, 8], flap: 24, day: true, bank: 0, bob: 0.5, spread: [6, 1.2],
    parts: [
      ['body', 0.04, 0.04, 0.16, 0, 0, 0, '#2b2b2b'],
      ['wingL', 0.18, 0.02, 0.2, -0.1, 0, 0, '#5aa8ff', { emis: 0.25 }],
      ['wingR', 0.18, 0.02, 0.2, 0.1, 0, 0, '#5aa8ff', { emis: 0.25 }],
    ],
  },
  eagle: {
    name: 'Adler',
    biomes: ['alpine', 'badlands', 'savanna', 'tundra', 'desert'],
    flock: [1, 2], speed: 9, alt: [30, 45], radius: [35, 60], flap: 4, day: true, bank: 0.35, bob: 3,
    parts: [
      ['body', 0.4, 0.36, 0.8, 0, 0, 0, '#5a3e28'],
      ['body', 0.28, 0.26, 0.3, 0, 0.06, -0.5, '#f2efe6', { eyes: true, iris: '#7a5a10' }],
      ['body', 0.12, 0.1, 0.14, 0, 0.02, -0.7, '#e0b030'],
      ['tail', 0.4, 0.05, 0.3, 0, 0, 0.52, '#f2efe6'],
      ['wingL', 1.0, 0.05, 0.45, -0.68, 0.04, 0, '#4a3220'],
      ['wingR', 1.0, 0.05, 0.45, 0.68, 0.04, 0, '#4a3220'],
    ],
  },
  owl: {
    name: 'Eule',
    biomes: ['dark_forest', 'taiga', 'redwood_forest', 'birch_forest', 'autumn_forest', 'snowy_taiga'],
    flock: [1, 2], speed: 4, alt: [9, 15], radius: [14, 22], flap: 5, night: true,
    parts: [
      ['body', 0.38, 0.36, 0.45, 0, 0, 0, '#805A38'],
      ['body', 0.4, 0.34, 0.32, 0, 0.12, -0.3, '#956B48'],
      ...pair('body', 0.1, 0.1, 0.04, 0.1, 0.15, -0.47, '#E9C45B', { glow: true }),
      ['body', 0.08, 0.1, 0.06, 0, 0.08, -0.48, '#D99A32'],
      ['body', 0.26, 0.05, 0.2, 0, 0, 0.3, '#59402F'],
      ['wingL', 0.5, 0.05, 0.36, -0.42, 0.06, 0, '#59402F'],
      ['wingR', 0.5, 0.05, 0.36, 0.42, 0.06, 0, '#59402F'],
    ],
  },
};

/**
 * Wassertiere: schwimmen als Schwarm im Kreis durch Seen und Flüsse (fluid 1 = Wasser, 2 = Lava).
 * Gruppe 'tail' schlägt seitlich, 'wingL'/'wingR' sind Flossen.
 */
export const FISH = {
  trout: {
    name: 'Forelle',
    biomes: [...FOREST, 'plains', 'taiga', 'snowy_taiga', 'alpine', 'mediterranean', 'flower_meadow', 'tundra', 'snowy_plains'],
    flock: [3, 6], speed: 1.6, radius: [2.5, 5], flap: 9, fluid: 1,
    parts: [
      ['body', 0.16, 0.24, 0.5, 0, 0, 0, '#8a9a6a', { eyes: true }],
      ['body', 0.17, 0.06, 0.4, 0, -0.02, 0.02, '#d98a8a'],
      ['body', 0.04, 0.1, 0.18, 0, 0.16, 0.02, '#6b7a52'],
      ['tail', 0.04, 0.22, 0.18, 0, 0, 0.32, '#6b7a52'],
      ['wingL', 0.1, 0.02, 0.1, -0.12, -0.08, -0.1, '#b0b98f'],
      ['wingR', 0.1, 0.02, 0.1, 0.12, -0.08, -0.1, '#b0b98f'],
    ],
  },
  carp: {
    name: 'Karpfen',
    biomes: ['swamp', 'cherry_grove', 'savanna', 'badlands', 'desert'],
    flock: [2, 4], speed: 1.0, radius: [2, 4], flap: 6, fluid: 1,
    parts: [
      ['body', 0.2, 0.3, 0.55, 0, 0, 0, '#c9a24a', { eyes: true }],
      ['body', 0.04, 0.12, 0.25, 0, 0.2, 0, '#a07a30'],
      ['tail', 0.04, 0.28, 0.2, 0, 0, 0.36, '#a07a30'],
      ['wingL', 0.12, 0.02, 0.12, -0.14, -0.1, -0.08, '#d9b45c'],
      ['wingR', 0.12, 0.02, 0.12, 0.14, -0.1, -0.08, '#d9b45c'],
    ],
  },
  tropicalfish: {
    name: 'Tropenfisch',
    biomes: ['tropical', 'palm_coast', 'mangrove_swamp'],
    flock: [5, 9], speed: 2.0, radius: [2, 4], flap: 12, fluid: 1,
    parts: [
      ['body', 0.1, 0.24, 0.3, 0, 0, 0, '#ff8a1e', { eyes: true }],
      ['body', 0.11, 0.25, 0.05, 0, 0, -0.04, '#f8f8f8'],
      ['body', 0.11, 0.25, 0.05, 0, 0, 0.08, '#f8f8f8'],
      ['tail', 0.03, 0.18, 0.12, 0, 0, 0.2, '#ff8a1e'],
      ['wingL', 0.06, 0.02, 0.08, -0.07, -0.06, -0.04, '#222'],
      ['wingR', 0.06, 0.02, 0.08, 0.07, -0.06, -0.04, '#222'],
    ],
  },
  magmafish: {
    name: 'Magmafisch',
    biomes: ['ashlands', 'cinder_fields'],
    flock: [2, 4], speed: 1.2, radius: [2, 4], flap: 7, fluid: 2,
    parts: [
      ['body', 0.18, 0.24, 0.55, 0, 0, 0, '#3a2a26', { eyes: true }],
      ['body', 0.19, 0.08, 0.45, 0, 0.02, 0, '#ff8a2a', { glow: true }],
      ['tail', 0.04, 0.24, 0.2, 0, 0, 0.36, '#ff6a1a', { glow: true }],
      ['wingL', 0.1, 0.02, 0.12, -0.12, -0.08, -0.08, '#ff6a1a', { glow: true }],
      ['wingR', 0.1, 0.02, 0.12, 0.12, -0.08, -0.08, '#ff6a1a', { glow: true }],
    ],
  },
  icefish: {
    name: 'Eisfisch',
    biomes: ['ice_sheet', 'glacier', 'frozen_tundra'],
    flock: [3, 6], speed: 1.3, radius: [2.5, 5], flap: 8, fluid: 1,
    parts: [
      ['body', 0.14, 0.2, 0.55, 0, 0, 0, '#cfe8f2', { eyes: true }],
      ['body', 0.15, 0.05, 0.45, 0, 0.08, 0, '#8dc8e8'],
      ['tail', 0.04, 0.2, 0.18, 0, 0, 0.35, '#8dc8e8'],
      ['wingL', 0.12, 0.02, 0.1, -0.12, -0.06, -0.1, '#e9f6fb'],
      ['wingR', 0.12, 0.02, 0.1, 0.12, -0.06, -0.1, '#e9f6fb'],
    ],
  },
  glowfish: {
    name: 'Leuchtfisch',
    biomes: ['alien_grove', 'crystal_plains', 'mushroom_forest'],
    flock: [4, 7], speed: 1.5, radius: [2.5, 4.5], flap: 10, fluid: 1,
    parts: [
      ['body', 0.14, 0.2, 0.42, 0, 0, 0, '#2a5560', { eyes: true }],
      ['body', 0.15, 0.06, 0.36, 0, 0.06, 0, '#43dccb', { glow: true }],
      ['tail', 0.04, 0.2, 0.16, 0, 0, 0.28, '#b76cf0', { glow: true }],
      ['wingL', 0.1, 0.02, 0.1, -0.1, -0.06, -0.06, '#43dccb', { glow: true }],
      ['wingR', 0.1, 0.02, 0.1, 0.1, -0.06, -0.06, '#43dccb', { glow: true }],
    ],
  },
};
for (const sp of Object.values(FISH)) {
  sp.parts = sp.parts.map((p) => (p[8]?.glow ? p : [...p.slice(0, 8), { ...(p[8] || {}), emis: 0.9 }]));
}
for (const sp of Object.values(FISH)) Object.assign(sp, { always: true, bank: 0, bob: 0.2, alt: [0, 0], spread: [1.6, 0.4], jit: 0.3 });

/** Höhlentiere: kleine Schwärme in größeren Hohlräumen unter Tage (alle Planeten) */
export const CAVE = {
  bat: {
    name: 'Fledermaus',
    flock: [3, 7], speed: 4.5, radius: [2.5, 4.5], flap: 16, sound: null,
    parts: [
      ['body', 0.16, 0.16, 0.26, 0, 0, 0, '#3b3036'],
      ['body', 0.16, 0.14, 0.14, 0, 0.04, -0.18, '#3b3036', { eyes: true }],
      ...pair('body', 0.04, 0.08, 0.03, 0.06, 0.14, -0.18, '#2a2226'),
      ['wingL', 0.36, 0.02, 0.22, -0.26, 0.02, 0, '#241c20'],
      ['wingR', 0.36, 0.02, 0.22, 0.26, 0.02, 0, '#241c20'],
    ],
  },
  glowmoth: {
    name: 'Leuchtfalter',
    flock: [4, 8], speed: 1.4, radius: [1.5, 3], flap: 11, sound: null,
    parts: [
      ['body', 0.06, 0.06, 0.16, 0, 0, 0, '#d8ff7a', { glow: true }],
      ['wingL', 0.16, 0.02, 0.14, -0.1, 0, 0, '#9ee05a', { glow: true }],
      ['wingR', 0.16, 0.02, 0.14, 0.1, 0, 0, '#9ee05a', { glow: true }],
    ],
  },
};
for (const sp of Object.values(CAVE)) Object.assign(sp, { always: true, bank: 0.15, bob: 0.4, alt: [0, 0], cave: true, spread: [1.6, 0.8], jit: 0.5 });

/**
 * Neue Biome der anderen Planeten bekommen die Tiere ähnlicher Biome.
 * Terra-Biome (Tundra, Hochgebirge, Blumenwiese, Tafelland …) stehen direkt in den Listen der Arten,
 * damit kein Tier in einem unpassenden Biom auftaucht.
 */
const BIOME_ALIKE = {
  sulfur_flats: ['ashlands'],
  obsidian_fields: ['cinder_fields'],
  glacier: ['ice_sheet'],
  frozen_tundra: ['ice_sheet', 'snowy_taiga'],
  mushroom_forest: ['alien_grove'],
};
for (const tab of [SPECIES, BIRDS])
  for (const sp of Object.values(tab)) for (const [id, like] of Object.entries(BIOME_ALIKE)) if (like.some((b) => sp.biomes?.includes(b)) && !sp.biomes.includes(id)) sp.biomes.push(id);

// ---------------------------------------------------------------------------
// Texturen & Materialien
// ---------------------------------------------------------------------------
function tex16(scene, name, draw) {
  const t = new DynamicTexture(name, { width: 16, height: 16 }, scene, false, Texture.NEAREST_SAMPLINGMODE);
  const ctx = t.getContext();
  draw(ctx);
  t.update(false);
  return t;
}
function makeTextures(scene, seed) {
  const R = treeRng(seed);
  const px = (ctx, x, y, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 1, 1);
  };
  const fur = tex16(scene, 'animalFur', (ctx) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const v = 200 + Math.floor(R() * 55);
      px(ctx, x, y, `rgb(${v},${v},${v})`);
    }
  });
  const stripes = tex16(scene, 'animalStripes', (ctx) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const band = (x + (y >> 2)) % 4 < 2;
      const v = band ? 235 + Math.floor(R() * 20) : 30 + Math.floor(R() * 15);
      px(ctx, x, y, `rgb(${v},${v},${v})`);
    }
  });
  const spots = tex16(scene, 'animalSpots', (ctx) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(ctx, x, y, R() < 0.5 ? '#f3d27a' : '#ecc86d');
    for (const [x, y, w, h] of [[1, 1, 4, 3], [8, 2, 5, 4], [3, 7, 4, 4], [10, 9, 4, 3], [1, 12, 3, 3], [7, 13, 5, 2]]) {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(x, y, w, h);
    }
  });
  return { fur, stripes, spots };
}

const ZERO = Object.freeze([0, 0, 0]);

// ---------------------------------------------------------------------------
// Tierwelt
// ---------------------------------------------------------------------------
export class Animals {
  /**
   * @param {object} game  braucht game.scene, game.env, game.sound, game.state.meta
   */
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.env = game.env;
    this.seed = seedFrom('animals:' + this.env.seed);
    this.tex = makeTextures(this.scene, this.seed);
    this.mats = new Map();
    this.sources = new Map();
    this.herds = [];
    this.flocks = [];
    /** Reviere in der Voxel-Welt: entstehen rund um den Spieler und verschwinden in der Ferne wieder */
    this.voxHerds = new Map();
    this.voxFlocks = new Map();
    /** bereits geprüfte Rasterzellen (auch leere), damit sie nicht jede Sekunde neu geprüft werden */
    this.voxSeen = new Map();
    this.voxT = 0;
    this.t = 0;
    /** Haustiere je Spieler-ID: { kind, a } */
    this.pets = new Map();
    this.spawn();
  }

  get world() {
    return this.game.chunks?.world || null;
  }

  /**
   * Boden in der Voxel-Welt: oberster fester Block (ohne Baumstämme/Laub) in Geländehöhe,
   * darüber zwei freie Blöcke und kein Wasser. Liefert die Block-Y oder null
   * (undefined: Gelände noch nicht geladen – dann nichts im Hauptthread erzeugen).
   */
  voxGround(x, z) {
    const w = this.world;
    if (!w) return null;
    const bx = Math.floor(x),
      bz = Math.floor(z);
    if (!w.gen.inBounds(bx, bz)) return null;
    const top = w.gen.surfaceTop(bx, bz);
    if (!w.hasChunkAt(bx, top - 8, bz) || !w.hasChunkAt(bx, top + 5, bz)) return undefined;
    for (let y = top + 3; y >= top - 8; y--) {
      const id = w.getBlock(bx, y, bz);
      if (!id) continue;
      const b = BLOCKS[id];
      if (b?.fluid || w.fluidAt(bx, y, bz)) return null;
      if (!blocks(w, bx, y, bz)) continue;
      if (b?.type === 'wood' || b?.type === 'leaves' || b?.type === 'plant') return null;
      if (blocks(w, bx, y + 1, bz) || blocks(w, bx, y + 2, bz) || w.fluidAt(bx, y + 1, bz)) return null;
      return y;
    }
    return null;
  }

  /**
   * Darf ein Tier hier stehen? Prüft nicht nur den Mittelpunkt, sondern den ganzen Körper
   * (Radius je Art), damit kein Tier halb durch einen Baumstamm läuft.
   * Voxel-Welt: max. 1 Block Stufe zur bisherigen Höhe.
   */
  canStand(h, x, z, fromY = null) {
    const r = bodyRadius(h.sp);
    if (!h.vox) {
      if (!this.free(x, z)) return false;
      for (const [ox, oz] of RING) if (this.env.isSolid(Math.floor(x + ox * r), 0, Math.floor(z + oz * r)) || this.env.isSolid(Math.floor(x + ox * r), 1, Math.floor(z + oz * r))) return false;
      return true;
    }
    const w = this.world;
    if (!w || w.gen.noTreeAt(Math.floor(x), Math.floor(z))) return false;
    // Tiere verlassen die Biome ihrer Art nicht
    if (h.sp.biomes?.length && !h.sp.biomes.includes(w.gen.biomes.at(Math.floor(x), Math.floor(z)).id)) return false;
    const gy = this.voxGround(x, z);
    if (gy === null || gy === undefined) return false;
    if (fromY !== null && Math.abs(gy + 1 - fromY) > 1.01) return false;
    for (const [ox, oz] of RING) {
      const bx = Math.floor(x + ox * r),
        bz = Math.floor(z + oz * r);
      if (blocks(w, bx, gy + 1, bz) || blocks(w, bx, gy + 2, bz)) return false;
    }
    return true;
  }

  /** Reviere der Voxel-Welt um den Spieler anlegen bzw. entfernen (etwa 1× pro Sekunde) */
  updateVox(cam) {
    const w = this.world;
    if (!w) return;
    const terra = this.env.planet === 'terra';
    const near = (x, z, r) => Math.hypot(x - cam.x, z - cam.z) < r;
    for (const [k, h] of this.voxHerds)
      if (!near(h.home[0], h.home[1], VOX_DROP)) {
        for (const a of h.animals) this.disposeView(a.view);
        this.voxHerds.delete(k);
      }
    for (const [k, f] of this.voxFlocks)
      if (!near(f.x, f.z, VOX_DROP + f.radius) || (f.sp.cave && Math.abs(f.base - cam.y) > 80)) {
        for (const b of f.birds) this.disposeView(b.view);
        this.voxFlocks.delete(k);
      }
    for (const [k, [x, z, y]] of this.voxSeen) if (!near(x, z, VOX_DROP) || (y !== undefined && Math.abs(y - cam.y) > 80)) this.voxSeen.delete(k);
    const groundIds = Object.keys(SPECIES);
    const C = VOX_CELL;
    for (let gx = Math.floor((cam.x - VOX_SPAWN) / C); gx <= Math.floor((cam.x + VOX_SPAWN) / C); gx++)
      for (let gz = Math.floor((cam.z - VOX_SPAWN) / C); gz <= Math.floor((cam.z + VOX_SPAWN) / C); gz++) {
        const k = 'h' + gx + ',' + gz;
        if (this.voxSeen.has(k) || this.voxHerds.has(k)) continue;
        const x = gx * C + 6 + hash3(gx, 2, gz, this.seed) * (C - 12);
        const z = gz * C + 6 + hash3(gx, 3, gz, this.seed) * (C - 12);
        if (!near(x, z, VOX_SPAWN)) continue;
        const bx = Math.floor(x),
          bz = Math.floor(z);
        const gy = hash3(gx, 1, gz, this.seed) > 0.4 || !w.gen.inBounds(bx, bz) || w.gen.noTreeAt(bx, bz) ? null : this.voxGround(x, z);
        if (gy === undefined) continue; // Gelände lädt noch – später erneut prüfen
        this.voxSeen.set(k, [x, z]);
        if (gy === null) continue;
        const biome = w.gen.biomes.at(bx, bz).id;
        const options = groundIds.filter((id) => SPECIES[id].biomes.includes(biome) && !(terra && SPECIES[id].planetOnly));
        if (!options.length) continue;
        const id = options[Math.floor(hash3(gx, 4, gz, this.seed) * options.length)];
        this.voxHerds.set(k, this.makeHerd(id, x, z, hash3(gx, 5, gz, this.seed), true));
      }
    const birdIds = Object.keys(BIRDS);
    const B = VOX_BIRD;
    for (let gx = Math.floor((cam.x - VOX_SPAWN) / B); gx <= Math.floor((cam.x + VOX_SPAWN) / B); gx++)
      for (let gz = Math.floor((cam.z - VOX_SPAWN) / B); gz <= Math.floor((cam.z + VOX_SPAWN) / B); gz++) {
        const k = 'f' + gx + ',' + gz;
        if (this.voxSeen.has(k) || this.voxFlocks.has(k)) continue;
        const x = gx * B + 20 + hash3(gx, 12, gz, this.seed) * (B - 40);
        const z = gz * B + 20 + hash3(gx, 13, gz, this.seed) * (B - 40);
        if (!near(x, z, VOX_SPAWN)) continue;
        this.voxSeen.set(k, [x, z]);
        if (hash3(gx, 11, gz, this.seed) > 0.55) continue;
        const bx = Math.floor(x),
          bz = Math.floor(z);
        if (!w.gen.inBounds(bx, bz)) continue;
        const biome = w.gen.biomes.at(bx, bz).id;
        const options = birdIds.filter((id) => BIRDS[id].biomes.includes(biome));
        if (!options.length) continue;
        const id = options[Math.floor(hash3(gx, 14, gz, this.seed) * options.length)];
        const f = this.makeFlock(id, x, z, hash3(gx, 15, gz, this.seed));
        f.base = w.gen.surfaceTop(bx, bz) + 1;
        this.voxFlocks.set(k, f);
      }
    this.spawnFish(cam, near);
    this.spawnCave(cam);
  }

  /** Fischschwärme: Raster 40 m, je Zelle eine Stelle mit mindestens 2 Blöcken tiefem Wasser (bzw. Lava) */
  spawnFish(cam, near) {
    const w = this.world;
    const ids = Object.keys(FISH);
    const C = 40;
    for (let gx = Math.floor((cam.x - VOX_SPAWN) / C); gx <= Math.floor((cam.x + VOX_SPAWN) / C); gx++)
      for (let gz = Math.floor((cam.z - VOX_SPAWN) / C); gz <= Math.floor((cam.z + VOX_SPAWN) / C); gz++) {
        const k = 'w' + gx + ',' + gz;
        if (this.voxSeen.has(k) || this.voxFlocks.has(k)) continue;
        const cx = gx * C + C / 2,
          cz = gz * C + C / 2;
        if (!near(cx, cz, VOX_SPAWN)) continue;
        const bx = Math.floor(cx),
          bz = Math.floor(cz);
        if (!w.gen.inBounds(bx, bz)) {
          this.voxSeen.set(k, [cx, cz]);
          continue;
        }
        const top = w.gen.surfaceTop(bx, bz);
        if (!w.hasChunkAt(bx, top - 12, bz) || !w.hasChunkAt(bx, top + 6, bz)) continue;
        this.voxSeen.set(k, [cx, cz]);
        if (hash3(gx, 21, gz, this.seed) > 0.75) continue;
        const biome = w.gen.biomes.at(bx, bz).id;
        const options = ids.filter((id) => FISH[id].biomes.includes(biome));
        if (!options.length) continue;
        const id = options[Math.floor(hash3(gx, 22, gz, this.seed) * options.length)];
        const sp = FISH[id];
        for (let t = 0; t < 12; t++) {
          const x = gx * C + 2 + hash3(gx, 30 + t, gz, this.seed) * (C - 4),
            z = gz * C + 2 + hash3(gx, 50 + t, gz, this.seed) * (C - 4);
          const spot = this.waterSpot(x, z, sp.fluid, sp.radius[1]);
          if (!spot) continue;
          const f = this.makeFlock(id, x, z, hash3(gx, 23, gz, this.seed));
          f.base = spot.y;
          f.radius = spot.r;
          this.voxFlocks.set(k, f);
          break;
        }
      }
  }

  /** Stelle mit genug tiefer Flüssigkeit für einen Schwarm: Mitte und Kreis rundherum */
  waterSpot(x, z, fluid, rMax) {
    const w = this.world;
    const bx = Math.floor(x),
      bz = Math.floor(z);
    const top = w.gen.surfaceTop(bx, bz);
    let surf = null;
    for (let y = top + 6; y >= top - 12; y--)
      if (w.fluidAt(bx, y, bz) === fluid) {
        surf = y;
        break;
      } else if (w.isSolid(bx, y, bz)) return null;
    if (surf === null) return null;
    let bottom = surf;
    while (bottom > surf - 12 && w.fluidAt(bx, bottom - 1, bz) === fluid) bottom--;
    if (surf - bottom < 1) return null;
    // dicht unter der Oberfläche, damit man die Fische durch das Wasser sieht
    const y = surf + 0.3;
    const yi = surf;
    for (let r = rMax; r >= 1.5; r -= 1) {
      let ok = true;
      for (const [ox, oz] of RING) if (w.fluidAt(Math.floor(x + ox * (r + 1)), yi, Math.floor(z + oz * (r + 1))) !== fluid) ok = false;
      if (ok) return { y, r };
    }
    return null;
  }

  /** Höhlentiere: nur unter Tage, in Hohlräumen nahe dem Spieler (Raster 20 × 12 × 20 m) */
  spawnCave(cam) {
    const w = this.world;
    const cbx = Math.floor(cam.x),
      cbz = Math.floor(cam.z);
    if (!w.gen.inBounds(cbx, cbz) || cam.y > w.gen.surfaceTop(cbx, cbz) - 8) return;
    const ids = Object.keys(CAVE);
    const C = 20,
      CY = 12,
      R = 40;
    for (let gx = Math.floor((cam.x - R) / C); gx <= Math.floor((cam.x + R) / C); gx++)
      for (let gy = Math.floor((cam.y - R) / CY); gy <= Math.floor((cam.y + R) / CY); gy++)
        for (let gz = Math.floor((cam.z - R) / C); gz <= Math.floor((cam.z + R) / C); gz++) {
          const k = 'c' + gx + ',' + gy + ',' + gz;
          if (this.voxSeen.has(k) || this.voxFlocks.has(k)) continue;
          const x = gx * C + 3 + hash3(gx, gy * 7 + 1, gz, this.seed) * (C - 6),
            y = gy * CY + 2 + Math.floor(hash3(gx, gy * 7 + 2, gz, this.seed) * (CY - 4)),
            z = gz * C + 3 + hash3(gx, gy * 7 + 3, gz, this.seed) * (C - 6);
          const bx = Math.floor(x),
            bz = Math.floor(z);
          if (!w.gen.inBounds(bx, bz)) continue;
          if (!w.hasChunkAt(bx, y, bz)) continue;
          this.voxSeen.set(k, [x, z, y]);
          if (hash3(gx, gy * 7 + 4, gz, this.seed) > 0.45) continue;
          if (y > w.gen.surfaceTop(bx, bz) - 6) continue;
          // Hohlraum: Mitte, darüber/darunter und ein Kreis rundherum frei
          const free = (a, b, c) => !w.getBlock(Math.floor(a), b, Math.floor(c));
          if (!free(x, y, z) || !free(x, y + 1, z) || !free(x, y - 1, z)) continue;
          let r = 0;
          for (let rr = 4; rr >= 1.5 && !r; rr -= 1) if (RING.every(([ox, oz]) => free(x + ox * (rr + 0.8), y, z + oz * (rr + 0.8)))) r = rr;
          if (!r) continue;
          const id = ids[Math.floor(hash3(gx, gy * 7 + 5, gz, this.seed) * ids.length)];
          const f = this.makeFlock(id, x, z, hash3(gx, gy * 7 + 6, gz, this.seed));
          f.base = y + 0.5;
          f.radius = r;
          this.voxFlocks.set(k, f);
        }
  }

  // --- Reviere festlegen (deterministisch aus dem Seed) -----------------------
  spawn() {
    const env = this.env;
    const NB = env.natureBounds();
    const RB = GameConfig.world.roam;
    const groundIds = Object.keys(SPECIES);
    const birdIds = Object.keys(BIRDS);
    const terra = env.planet === 'terra';
    // Bodentiere: Raster 30 m, etwa jedes zweite Feld hat eine Herde
    const C = 30;
    for (let gx = Math.floor(NB.x0 / C); gx <= Math.floor(NB.x1 / C); gx++)
      for (let gz = Math.floor(NB.z0 / C); gz <= Math.floor(NB.z1 / C); gz++) {
        const h = hash3(gx, 1, gz, this.seed);
        if (h > 0.5) continue;
        const x = gx * C + 6 + hash3(gx, 2, gz, this.seed) * (C - 12);
        const z = gz * C + 6 + hash3(gx, 3, gz, this.seed) * (C - 12);
        if (env.natureBlocked(x, z, 6)) continue;
        // Reviere nur im begehbaren Umland (+10 m), damit man die Tiere auch erreicht
        if (x < RB.minX - 10 || x > RB.maxX + 10 || z < RB.minZ - 10 || z > RB.maxZ + 10) continue;
        const biome = env.biomeAt(x, z).id;
        const options = groundIds.filter((id) => SPECIES[id].biomes.includes(biome) && !(terra && SPECIES[id].planetOnly));
        if (!options.length) continue;
        const id = options[Math.floor(hash3(gx, 4, gz, this.seed) * options.length)];
        this.herds.push(this.makeHerd(id, x, z, hash3(gx, 5, gz, this.seed)));
      }
    // Vögel: Raster 80 m
    const B = 80;
    for (let gx = Math.floor(NB.x0 / B); gx <= Math.floor(NB.x1 / B); gx++)
      for (let gz = Math.floor(NB.z0 / B); gz <= Math.floor(NB.z1 / B); gz++) {
        if (hash3(gx, 11, gz, this.seed) > 0.55) continue;
        const x = gx * B + 20 + hash3(gx, 12, gz, this.seed) * (B - 40);
        const z = gz * B + 20 + hash3(gx, 13, gz, this.seed) * (B - 40);
        if (x < RB.minX - 20 || x > RB.maxX + 20 || z < RB.minZ - 20 || z > RB.maxZ + 20) continue;
        const biome = env.biomeAt(x, z).id;
        const options = birdIds.filter((id) => BIRDS[id].biomes.includes(biome));
        if (!options.length) continue;
        const id = options[Math.floor(hash3(gx, 14, gz, this.seed) * options.length)];
        this.flocks.push(this.makeFlock(id, x, z, hash3(gx, 15, gz, this.seed)));
      }
  }

  makeHerd(id, x, z, r, vox = false) {
    const sp = SPECIES[id];
    const R = treeRng(Math.floor(r * 1e9));
    const n = sp.herd[0] + Math.floor(R() * (sp.herd[1] - sp.herd[0] + 1));
    const animals = [];
    const hv = { vox, sp };
    for (let i = 0; i < n; i++) {
      let ax = x,
        az = z;
      for (let k = 0; k < 8; k++) {
        const tx = x + (R() - 0.5) * 10,
          tz = z + (R() - 0.5) * 10;
        if (this.canStand(hv, tx, tz)) {
          ax = tx;
          az = tz;
          break;
        }
      }
      const gy = vox ? this.voxGround(ax, az) : null;
      animals.push({ x: ax, y: gy === null || gy === undefined ? 0 : gy + 1, z: az, yaw: R() * Math.PI * 2, state: 'idle', timer: R() * 4, tx: ax, tz: az, phase: R() * 10, graze: 0, speed: 0, view: null });
    }
    return { id, sp, hx: x, hz: z, home: [x, z], animals, flee: 0, R, active: false, vox };
  }

  makeFlock(id, x, z, r) {
    const sp = BIRDS[id] || FISH[id] || CAVE[id];
    const [sxz, sy] = sp.spread || [7, 3];
    const R = treeRng(Math.floor(r * 1e9) + 7);
    const n = sp.flock[0] + Math.floor(R() * (sp.flock[1] - sp.flock[0] + 1));
    const birds = [];
    for (let i = 0; i < n; i++) {
      // V-Formation: abwechselnd links/rechts hinter dem Leitvogel
      const off = sp.formation === 'v' ? [(i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.6, 0, Math.ceil(i / 2) * 1.4] : [(R() - 0.5) * sxz, (R() - 0.5) * sy, (R() - 0.5) * sxz];
      birds.push({ off, phase: R() * 10, view: null });
    }
    return {
      id, sp, x, z, birds, R,
      angle: R() * Math.PI * 2,
      radius: sp.radius[0] + R() * (sp.radius[1] - sp.radius[0]),
      alt: sp.alt[0] + R() * (sp.alt[1] - sp.alt[0]),
      dir: R() < 0.5 ? 1 : -1,
      active: false,
      chirpT: 3 + R() * 6,
    };
  }

  /** Bodenfeld frei? (kein Baum/Fels, nicht auf dem Grundstück, im Umland) */
  free(x, z) {
    const env = this.env;
    if (env.natureBlocked(x, z, 2)) return false;
    const NB = env.natureBounds();
    if (x < NB.x0 || x > NB.x1 || z < NB.z0 || z > NB.z1) return false;
    const bx = Math.floor(x),
      bz = Math.floor(z);
    return !env.isSolid(bx, 0, bz) && !env.isSolid(bx, 1, bz);
  }

  // --- Modelle ---------------------------------------------------------------
  material(hex, opt = {}) {
    const key = hex + (opt.tex || '') + (opt.glow ? 'g' : '') + (opt.emis ? 'e' + opt.emis : '');
    let m = this.mats.get(key);
    if (!m) {
      m = new StandardMaterial('animalMat_' + key, this.scene);
      m.diffuseTexture = this.tex[opt.tex] || this.tex.fur;
      m.diffuseColor = opt.tex ? Color3.White() : Color3.FromHexString(hex);
      m.specularColor = Color3.Black();
      if (opt.glow) {
        m.emissiveColor = Color3.FromHexString(hex);
        m.disableLighting = true;
        if (!opt.tex) m.diffuseTexture = null;
      } else if (opt.emis) m.emissiveColor = Color3.FromHexString(hex).scale(opt.emis); // leuchtet etwas durch das Wasser
      this.mats.set(key, m);
    }
    return m;
  }
  /** Quell-Mesh je Tierart & Teil (wird nur instanziert, steht selbst weit unter der Welt) */
  source(key, w, h, d, mat) {
    let s = this.sources.get(key);
    if (!s) {
      s = MeshBuilder.CreateBox('animalSrc_' + key, { width: w, height: h, depth: d }, this.scene);
      s.material = mat;
      s.position.set(0, -5000, 0);
      s.isPickable = false;
      s.alwaysSelectAsActiveMesh = false;
      this.sources.set(key, s);
    }
    return s;
  }
  inst(key, w, h, d, mat, parent, x, y, z) {
    const m = this.source(key, w, h, d, mat).createInstance('animal');
    m.parent = parent;
    m.position.set(x, y, z);
    m.isPickable = false;
    return m;
  }

  /** Modell eines Bodentiers bauen */
  buildAnimal(id, sp) {
    const root = new TransformNode('animal_' + id, this.scene);
    const v = { root, head: null, tail: null, legs: [], body: null, eyes: [], shown: true, eyesOn: true };
    this._eyeSink = v.eyes;
    v.body = new TransformNode('aBody', this.scene);
    v.body.parent = root;
    const hp = sp.headPivot || ZERO,
      tp = sp.tailPivot || ZERO;
    v.head = new TransformNode('aHead', this.scene);
    v.head.parent = v.body;
    v.head.position.set(...hp);
    v.tail = new TransformNode('aTail', this.scene);
    v.tail.parent = v.body;
    v.tail.position.set(...tp);
    sp.parts.forEach(([g, w, h, d, x, y, z, hex, opt = {}], i) => {
      const mat = this.material(hex, opt);
      const key = id + i;
      let parent = v.body,
        px = x,
        py = y,
        pz = z;
      if (g === 'head') [parent, px, py, pz] = [v.head, x - hp[0], y - hp[1], z - hp[2]];
      else if (g === 'tail') [parent, px, py, pz] = [v.tail, x - tp[0], y - tp[1], z - tp[2]];
      else if (g === 'leg') {
        const pivot = new TransformNode('aLeg', this.scene);
        pivot.parent = v.body;
        pivot.position.set(x, y + h / 2, z);
        v.legs.push(pivot);
        [parent, px, py, pz] = [pivot, 0, -h / 2, 0];
      }
      this.inst(key, w, h, d, mat, parent, px, py, pz);
      if (opt.eyes) this.eyes(id + 'e' + i, w, h, d, parent, px, py, pz, opt);
    });
    return v;
  }
  /**
   * Gesicht vorne an einem Kopf: zwei Augen aus Augenweiß, dunkler Pupille (leicht zur Mitte und nach unten
   * versetzt, wirkt lebendig) und einem hellen Lichtpunkt; darunter ein dunkler Nasenpunkt.
   * Kleine Köpfe (Fische, Käfer) bekommen nur Pupille und Lichtpunkt.
   */
  eyes(key, w, h, d, parent, x, y, z, opt = {}) {
    const zf = z - d / 2;
    const s = Math.max(0.045, Math.min(w, h) * 0.2);
    const small = Math.min(w, h) < 0.22;
    const ex = w * 0.27,
      ey = y + h * 0.14;
    const white = this.material(opt.sclera || '#f4f1ea'),
      pupil = this.material(opt.iris || '#1a1412'),
      shine = this.material('#ffffff', { glow: true });
    const sink = this._eyeSink || [];
    for (const sx of [-1, 1]) {
      if (!small) sink.push(this.inst(key + 'w', s, s * 1.05, 0.02, white, parent, x + sx * ex, ey, zf - 0.004));
      const ps = small ? s : s * 0.62;
      sink.push(this.inst(key + 'p', ps, ps * (small ? 1 : 1.15), 0.02, pupil, parent, x + sx * (ex - (small ? 0 : s * 0.16)), ey - (small ? 0 : s * 0.12), zf - 0.008));
      sink.push(this.inst(key + 'h', ps * 0.38, ps * 0.38, 0.02, shine, parent, x + sx * (ex - (small ? 0 : s * 0.16)) - sx * ps * 0.18, ey + ps * 0.22 - (small ? 0 : s * 0.12), zf - 0.012));
    }
  }
  buildBird(id, sp) {
    const root = new TransformNode('bird_' + id, this.scene);
    const v = { root, wings: [], tails: [], eyes: [], shown: true, eyesOn: true };
    this._eyeSink = v.eyes;
    sp.parts.forEach(([g, w, h, d, x, y, z, hex, opt = {}], i) => {
      const mat = this.material(hex, opt);
      const key = 'b' + id + i;
      if (g === 'tail') {
        // Schwanzflosse: schlägt seitlich um ihre Vorderkante
        const pivot = new TransformNode('aTail', this.scene);
        pivot.parent = root;
        pivot.position.set(x, y, z - d / 2);
        v.tails.push(pivot);
        this.inst(key, w, h, d, mat, pivot, 0, 0, d / 2);
      } else if (g === 'wingL' || g === 'wingR') {
        const side = g === 'wingL' ? -1 : 1;
        const pivot = new TransformNode('aWing', this.scene);
        pivot.parent = root;
        pivot.position.set(x - side * (w / 2), y, z);
        v.wings.push({ node: pivot, side });
        this.inst(key, w, h, d, mat, pivot, side * (w / 2), 0, 0);
      } else {
        this.inst(key, w, h, d, mat, root, x, y, z);
        if (opt.eyes) this.eyes(key + 'e', w, h, d, root, x, y, z, opt);
      }
    });
    return v;
  }
  disposeView(v) {
    v?.root.dispose();
  }

  /**
   * Sichtbarkeit eines Tiers: außerhalb des Blickfelds ganz ausblenden (spart Rechenzeit für Hunderte
   * Einzelteile), Augen nur in der Nähe zeigen. Rückgabe: true = sichtbar, Animation lohnt sich.
   */
  cull(v, x, y, z, cam) {
    const planes = this.scene.frustumPlanes;
    let vis = true;
    if (planes?.length) {
      for (const p of planes)
        if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.d < -3.5) {
          vis = false;
          break;
        }
    }
    if (vis !== v.shown) {
      v.shown = vis;
      v.root.setEnabled(vis);
    }
    if (!vis) return false;
    const near = (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2 < EYE_DIST * EYE_DIST;
    if (near !== v.eyesOn) {
      v.eyesOn = near;
      for (const e of v.eyes) e.setEnabled(near);
    }
    return true;
  }

  // --- Simulation --------------------------------------------------------------
  update(dt, cam, night) {
    if (!cam) return;
    this.cam = cam;
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const NEAR = 120,
      FAR = 150;
    this.voxT -= dt;
    if (this.voxT <= 0) {
      this.voxT = 1;
      this.updateVox(cam);
    }
    for (const h of this.allHerds()) {
      const d = Math.hypot(h.hx - cam.x, h.hz - cam.z);
      if (!h.active && d < NEAR) {
        h.active = true;
        for (const a of h.animals) {
          a.view = this.buildAnimal(h.id, h.sp);
          a.view.root.position.set(a.x, a.y || 0, a.z);
        }
      } else if (h.active && d > FAR) {
        h.active = false;
        for (const a of h.animals) {
          this.disposeView(a.view);
          a.view = null;
        }
      }
      if (h.active) this.updateHerd(h, dt, cam);
    }
    for (const f of this.allFlocks()) {
      const show = (f.sp.always || (f.sp.night ? night : !night)) && Math.hypot(f.x - cam.x, f.z - cam.z) < NEAR + f.radius && (!f.sp.cave || Math.abs(f.base - cam.y) < 40);
      if (show && !f.active) {
        f.active = true;
        for (const b of f.birds) b.view = this.buildBird(f.id, f.sp);
      } else if (!show && f.active) {
        f.active = false;
        for (const b of f.birds) {
          this.disposeView(b.view);
          b.view = null;
        }
      }
      if (f.active) this.updateFlock(f, dt, cam);
    }
    this.updatePets(dt);
  }

  /** Haustiere: folgen ihrem Spieler (eigener Spieler und Mitspieler, Art aus dem Look) */
  updatePets(dt) {
    const g = this.game;
    const owners = [];
    if (g.player?.pos) owners.push(['me', g.player.pos, g.profile?.look?.pt | 0, g.player.yaw || 0]);
    for (const [id, av] of g.remotePlayers?.avatars || []) if (av.root) owners.push([id, av.root.position, av.look?.pt | 0, av.target?.yaw || 0]);
    const seen = new Set();
    for (const [id, p, pt, yaw] of owners) {
      const kind = PET_SPECIES[pt];
      if (!kind || !SPECIES[kind]) continue;
      seen.add(id);
      let pet = this.pets.get(id);
      if (pet && pet.kind !== kind) {
        this.disposeView(pet.a.view);
        pet = null;
      }
      const sp = SPECIES[kind];
      if (!pet) {
        const a = { x: p.x + 1.2, y: p.y, z: p.z + 1.2, yaw, state: 'idle', timer: 0, phase: 0, graze: 0, speed: 0, view: null };
        a.view = this.buildAnimal(kind, sp);
        pet = { kind, a };
        this.pets.set(id, pet);
      }
      const a = pet.a;
      // Platz neben/hinter dem Spieler
      const sx = p.x - Math.sin(yaw) * 1.4 + Math.cos(yaw) * 0.9,
        sz = p.z - Math.cos(yaw) * 1.4 - Math.sin(yaw) * 0.9;
      const dx = sx - a.x,
        dz = sz - a.z,
        d = Math.hypot(dx, dz);
      let moving = false;
      if (d > 16 || Math.abs(p.y - a.y) > 6) {
        // zu weit weg (Teleport, Schacht): direkt zum Spieler
        a.x = sx;
        a.z = sz;
        a.y = p.y;
      } else if (d > 0.6) {
        const v = Math.min(d > 4 ? sp.run : sp.walk * 1.6, d * 3);
        const step = Math.min(d, v * dt);
        a.x += (dx / d) * step;
        a.z += (dz / d) * step;
        a.speed = v;
        moving = true;
        const want = Math.atan2(-dx, -dz);
        a.yaw += ((((want - a.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI)) * Math.min(1, dt * 8);
      } else a.speed = 0;
      a.state = moving ? 'walk' : 'idle';
      // Boden suchen: von Spielerhöhe aus nach unten
      const w = this.world;
      let gy = p.y;
      if (w) {
        const bx = Math.floor(a.x),
          bz = Math.floor(a.z);
        for (let y = Math.floor(p.y) + 1; y >= Math.floor(p.y) - 4; y--)
          if (blocks(w, bx, y - 1, bz) && !blocks(w, bx, y, bz)) {
            gy = y;
            break;
          }
      }
      a.y += (gy - a.y) * Math.min(1, dt * 10);
      this.animate(a, sp, dt, moving);
    }
    for (const [id, pet] of this.pets)
      if (!seen.has(id)) {
        this.disposeView(pet.a.view);
        this.pets.delete(id);
      }
  }

  updateHerd(h, dt, cam) {
    const sp = h.sp,
      R = h.R;
    // Tiere fliehen nicht mehr vor Spielern (Wunsch des Spielers) – h.flee bleibt 0
    h.flee = Math.max(0, h.flee - dt);
    // Revier wandert langsam
    if (R() < dt / 40) {
      const nx = h.home[0] + (R() - 0.5) * 24,
        nz = h.home[1] + (R() - 0.5) * 24;
      if (this.canStand(h, nx, nz)) [h.hx, h.hz] = [nx, nz];
    }
    for (const a of h.animals) {
      if (h.flee > 0) {
        if (a.state !== 'flee') {
          const dx = a.x - cam.x,
            dz = a.z - cam.z,
            l = Math.hypot(dx, dz) || 1;
          a.tx = a.x + (dx / l) * 18 + (R() - 0.5) * 6;
          a.tz = a.z + (dz / l) * 18 + (R() - 0.5) * 6;
          a.state = 'flee';
        }
      } else if (a.state === 'flee') {
        a.state = 'idle';
        a.timer = 1 + R() * 3;
      }
      if (a.state === 'idle') {
        a.timer -= dt;
        if (a.timer <= 0) {
          a.tx = h.hx + (R() - 0.5) * 16;
          a.tz = h.hz + (R() - 0.5) * 16;
          a.state = 'walk';
        }
      }
      let moving = false;
      if (a.state === 'walk' || a.state === 'flee') {
        const dx = a.tx - a.x,
          dz = a.tz - a.z,
          l = Math.hypot(dx, dz);
        const sp0 = a.state === 'flee' ? sp.run : sp.walk;
        if (l < 0.4) {
          a.state = 'idle';
          a.timer = 2 + R() * 6;
        } else {
          const step = Math.min(l, sp0 * dt);
          // Hindernis (Baum, Fels)? -> seitlich ausweichen statt stehen zu bleiben
          let ux = dx / l,
            uz = dz / l,
            ok = false;
          for (const ang of [0, 0.7, -0.7, 1.4, -1.4]) {
            const c = Math.cos(ang),
              s = Math.sin(ang);
            const vx = ux * c - uz * s,
              vz = ux * s + uz * c;
            if (this.canStand(h, a.x + vx * step, a.z + vz * step, h.vox ? a.y : null)) {
              ux = vx;
              uz = vz;
              ok = true;
              break;
            }
          }
          if (ok) {
            a.x += ux * step;
            a.z += uz * step;
            if (h.vox) a.gy = this.voxGround(a.x, a.z);
            moving = true;
            const want = Math.atan2(-ux, -uz);
            let diff = ((want - a.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            a.yaw += diff * Math.min(1, dt * 6);
          } else {
            a.state = 'idle';
            a.timer = 0.5 + R();
          }
        }
        a.speed = moving ? sp0 : 0;
      } else a.speed = 0;
      if (h.vox) {
        // Höhe weich nachführen (Stufen, abgebauter Boden)
        if (a.gy === undefined || !moving) a.gy = this.voxGround(a.x, a.z);
        const want = a.gy === null || a.gy === undefined ? a.y : a.gy + 1;
        a.y += (want - a.y) * Math.min(1, dt * 10);
      }
      this.animate(a, sp, dt, moving);
    }
  }

  animate(a, sp, dt, moving) {
    const v = a.view;
    if (!v) return;
    a.phase += dt * (moving ? 3 + a.speed * 1.6 : 1);
    if (this.cam && !this.cull(v, a.x, (a.y || 0) + 0.8, a.z, this.cam)) return;
    const p = a.phase;
    v.root.position.set(a.x, a.y || 0, a.z);
    v.root.rotation.y = a.yaw;
    // Grasen: Kopf langsam senken, solange das Tier steht
    const grazeTarget = !moving && a.state === 'idle' && Math.sin(p * 0.35 + a.x) > 0.2 ? 1 : 0;
    a.graze += (grazeTarget - a.graze) * Math.min(1, dt * 2);
    if (sp.upright) {
      v.head.rotation.y = Math.sin(p * 0.7) * 0.8; // Wache halten: Kopf dreht sich
    } else {
      v.head.rotation.x = -0.65 * a.graze + (moving ? Math.sin(p * 2) * 0.05 : Math.sin(p * 0.8) * 0.03);
    }
    v.tail.rotation.y = Math.sin(p * (moving ? 3 : 1.5)) * 0.35;
    if (sp.hop) {
      // Hoppeln: Sprünge statt Beinschwingen
      const hop = moving ? Math.abs(Math.sin(p * 1.6)) : 0;
      v.body.position.y = hop * 0.25;
      v.body.rotation.x = moving ? Math.cos(p * 1.6) * 0.15 : 0;
      v.legs.forEach((l, i) => (l.rotation.x = moving ? (i < 2 ? -1 : 1) * hop * 0.6 : 0));
    } else if (sp.waddle) {
      v.body.position.y = moving ? Math.abs(Math.sin(p * 2)) * 0.08 : 0;
      v.body.rotation.z = moving ? Math.sin(p * 2) * 0.08 : 0;
      v.legs.forEach((l, i) => (l.rotation.y = moving ? Math.sin(p * 2 + i * Math.PI) * 0.4 : 0));
    } else {
      const amp = moving ? Math.min(0.7, 0.35 + a.speed * 0.06) : 0;
      v.legs.forEach((l, i) => (l.rotation.x = Math.sin(p * 2 + (i === 0 || i === 3 ? 0 : Math.PI)) * amp));
      v.body.position.y = moving ? Math.abs(Math.sin(p * 2)) * 0.03 : 0;
    }
  }

  updateFlock(f, dt, cam) {
    const sp = f.sp;
    f.angle += ((sp.speed / f.radius) * dt) * f.dir;
    const cx = f.x + Math.cos(f.angle) * f.radius,
      cz = f.z + Math.sin(f.angle) * f.radius;
    // Flugrichtung = Tangente an den Kreis
    const vx = -Math.sin(f.angle) * f.dir,
      vz = Math.cos(f.angle) * f.dir;
    const yaw = Math.atan2(-vx, -vz);
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    const alt = (f.base || 0) + f.alt + Math.sin(this.t * 0.3 + f.x) * (sp.bob ?? 2);
    const jit = sp.jit ?? 1;
    for (const b of f.birds) {
      const v = b.view;
      if (!v) continue;
      b.phase += dt;
      const [ox, oy, oz] = b.off;
      // Formation mitdrehen (lokal: -z = vorne)
      const wx = ox * cos + oz * sin,
        wz = -ox * sin + oz * cos;
      const bx = cx + wx + Math.sin(b.phase * 1.3) * 0.4 * jit,
        by = alt + oy + Math.sin(b.phase * 2.1) * 0.5 * jit,
        bz = cz + wz + Math.cos(b.phase * 1.1) * 0.4 * jit;
      if (!this.cull(v, bx, by, bz, cam)) continue;
      v.root.position.set(bx, by, bz);
      v.root.rotation.y = yaw;
      v.root.rotation.z = -(sp.bank ?? 0.25) * f.dir;
      for (const t of v.tails) t.rotation.y = Math.sin(b.phase * sp.flap) * 0.5;
      // Flügelschlag mit Gleitphasen
      const glide = Math.sin(b.phase * 0.4) > 0.6;
      const flap = glide ? 0.15 : Math.sin(b.phase * sp.flap) * 0.9;
      for (const w of v.wings) w.node.rotation.z = -w.side * flap;
    }
    // Vogelstimmen in der Nähe
    if (sp.sound && this.game.sound) {
      f.chirpT -= dt;
      if (f.chirpT <= 0) {
        f.chirpT = 2 + f.R() * 7;
        const d = Math.hypot(cx - cam.x, alt - cam.y, cz - cam.z);
        if (d < 40) this.game.sound.playFx(sp.sound, 0.5 * (1 - d / 40));
      }
    }
  }

  /** Anzahl Tiere in Sichtweite (für Tests & HUD) */
  stats() {
    let ground = 0,
      birds = 0;
    for (const h of this.allHerds()) if (h.active) ground += h.animals.length;
    for (const f of this.allFlocks()) if (f.active) birds += f.birds.length;
    return { herds: this.herds.length + this.voxHerds.size, flocks: this.flocks.length + this.voxFlocks.size, ground, birds };
  }

  *allHerds() {
    yield* this.herds;
    yield* this.voxHerds.values();
  }

  *allFlocks() {
    yield* this.flocks;
    yield* this.voxFlocks.values();
  }

  dispose() {
    for (const h of this.allHerds()) for (const a of h.animals) this.disposeView(a.view);
    for (const f of this.allFlocks()) for (const b of f.birds) this.disposeView(b.view);
    for (const pet of this.pets.values()) this.disposeView(pet.a.view);
    for (const s of this.sources.values()) s.dispose();
    for (const m of this.mats.values()) m.dispose();
    for (const t of Object.values(this.tex)) t.dispose();
  }
}
