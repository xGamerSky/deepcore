/**
 * Tierwelt im handgemalten Klötzchen-Stil (Entwurf C von ChatGPT; Modelle in AnimalModels.js).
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
import { TransformNode } from '../core/babylon.js';
import { hash3, seedFrom } from './Noise.js';
import { treeRng } from './Trees.js';
import { GameConfig } from '../core/GameConfig.js';
import { BLOCKS, SOLID, SOFT } from './BlockRegistry.js';
import { MODELS } from './AnimalModels.js';
import { PaintedAnimal, modelRadius, modelHeight } from './AnimalPaint.js';
import { isAdventure } from '../adventure/Rules.js';
import { FarmAnimals } from './FarmAnimals.js';
import { Crowd, makeRoom, spread, straight, walk } from './AnimalWalk.js';
import { follow, track } from './Companion.js';
import { AnimalBody, RING } from './AnimalBody.js';
/** fest und im Weg (Pflanzen und Setzlinge zählen nicht) */
const blocks = (w, x, y, z) => {
  const id = w.getBlock(x, y, z);
  return SOLID[id] === 1 && !SOFT[id];
};

/** Raster der Tierreviere in der Voxel-Welt (m), Erzeugungs- und Abbauradius um den Spieler */
const VOX_CELL = 30,
  VOX_BIRD = 80,
  VOX_SPAWN = 170,
  VOX_DROP = 230;

// ---------------------------------------------------------------------------
// Tierarten
// Modelle: AnimalModels.js, gemalt und gebaut in AnimalPaint.js
// ---------------------------------------------------------------------------
/** Halbe Körperlänge einer Art (aus dem Modell, zwischengespeichert) */
export function bodyRadius(sp) {
  if (!sp) return 0.4;
  if (sp._r === undefined) sp._r = sp.model ? modelRadius(sp.model) : 0.4;
  return sp._r;
}

/** Breite des Tiers in Blöcken: Rumpf, Kopf (mit Ohren) und Geweih */
export function bodyWidth(sp) {
  if (sp._width) return sp._width;
  const m = sp.model,
    of = (parts, k = 1) => Math.max(0.2, ...(parts || []).map((b) => (Math.abs(b[3]) * 2 + b[0]) * k));
  return (sp._width = Math.max(of(m?.body), of(m?.head?.parts, m?.headScale || 1), of(m?.horns, m?.headScale || 1)));
}
/** Höchster Punkt von Kopf und Hörnern, wenn der Kopf um den Winkel g gesenkt ist */
function headTop(m, g) {
  const at = m.head.at,
    k = m.headScale || 1;
  let top = 0;
  for (const [, h, d, , y, z] of [...m.head.parts, ...(m.horns || [])])
    for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) top = Math.max(top, at[1] + (y + a * h - at[1]) * k * Math.cos(g) + (z + b * d - at[2]) * k * Math.sin(g));
  return top;
}
/** Wie klein macht sich eine Art unter einer niedrigen Decke? { top, body, low, steps: [[Winkel, Höhe], …] } */
export function stature(sp) {
  if (sp._stature) return sp._stature;
  const m = sp.model;
  if (!m?.head) return (sp._stature = { top: 1, body: 1, low: 1, steps: [[0, 1]] });
  const body = Math.max(...m.body.map((b) => b[4] + b[1] / 2)),
    steps = [[0, headTop(m, 0)]];
  if (!sp.upright)
    for (let g = 0.05; g <= (sp.graze || 0) + 0.001; g += 0.05) {
      const h = headTop(m, g);
      if (h < steps.at(-1)[1]) steps.push([g, h]);
    }
  return (sp._stature = { top: Math.max(body, steps[0][1]), body, low: Math.max(body, steps.at(-1)[1]) - CROUCH, steps });
}
/** So weit geht der Rumpf dabei in die Knie (m) */
const CROUCH = 0.25;

/** Breiter als ein Block oder selbst geduckt höher als zwei: passt nicht durch normale Gänge und wartet dann davor */
export const isBig = (sp) => bodyWidth(sp) > 1 || petSize(sp).h > 2;

/** Platzbedarf einer Art: Rumpfradius r, Standfläche foot, Höhe h in Blöcken */
export function bodySize(sp) {
  if (!sp._size) {
    const r = bodyRadius(sp);
    const h = sp.model ? Math.max(1, Math.min(4, Math.ceil(modelHeight(sp.model) - 0.3))) : 1;
    const half = bodyWidth(sp) / 2 + 0.02;
    sp._size = { r: Math.max(r, half), h, foot: Math.max(0.2, r * (h < 2 ? 0.9 : 0.7), half), wide: Math.max(r / 0.85, half) };
  }
  return sp._size;
}

/** Ruheabstand der Begleiter zum Spieler (dazu kommt die halbe Körperlänge) */
const PET_GAP = 1.8;
/** Darunter stünde der Begleiter im Spieler */
const PET_HIDE = 0.9;

/**
 * Begleiter kommen überall durch, wo der Spieler durchkommt (1 Block breit, 2 hoch), hohe Tiere ziehen dabei den Kopf
 * ein. Nur wer breiter als ein Block oder auch geduckt zu hoch ist, braucht mehr: Für sie muss der Spieler den Gang
 * groß genug graben.
 */
export function petSize(sp) {
  if (sp._pet) return sp._pet;
  const s = bodySize(sp),
    // knapp unter zwei Blöcken (Geweih): etwas Luft lassen, damit es sicher durch einen 2 breiten Gang kommt
    half = Math.min(bodyWidth(sp) / 2 + 0.02, bodyWidth(sp) < 2 ? 0.84 : 9),
    h = s.h < 2 ? 1 : Math.max(2, Math.ceil(stature(sp).low - 0.02));
  return (sp._pet = half > 0.52 ? { r: half, foot: half, h } : { r: Math.min(s.h < 2 ? 0.42 : 0.3, s.r), foot: Math.min(0.3, s.foot), h });
}

const FOREST = ['forest', 'birch_forest', 'autumn_forest', 'dark_forest', 'cherry_grove', 'redwood_forest'];

export const SPECIES = {
  deer: {
    name: 'Reh',
    biomes: ['plains', 'forest', 'birch_forest', 'autumn_forest', 'cherry_grove', 'mediterranean', 'flower_meadow'],
    herd: [2, 5], walk: 1.4, run: 6.5, flee: 13,
  },
  boar: {
    name: 'Wildschwein',
    biomes: ['forest', 'autumn_forest', 'dark_forest', 'taiga', 'swamp', 'mediterranean'],
    herd: [2, 4], walk: 1.1, run: 5, flee: 9,
  },
  fox: {
    name: 'Fuchs',
    biomes: ['plains', 'forest', 'birch_forest', 'autumn_forest', 'taiga', 'snowy_plains', 'snowy_taiga', 'tundra', 'alpine', 'flower_meadow'],
    herd: [1, 2], walk: 1.6, run: 7, flee: 11,
  },
  rabbit: {
    name: 'Hase',
    biomes: ['plains', 'cherry_grove', 'birch_forest', 'savanna', 'mediterranean', 'flower_meadow'],
    herd: [2, 5], walk: 1.2, run: 5.5, flee: 8, hop: true,
  },
  snowhare: {
    name: 'Schneehase',
    biomes: ['snowy_plains', 'snowy_taiga', 'tundra'],
    herd: [2, 4], walk: 1.2, run: 5.5, flee: 8, hop: true,
  },
  squirrel: {
    name: 'Eichhörnchen',
    biomes: FOREST,
    herd: [1, 3], walk: 1.6, run: 5, flee: 7, hop: true,
  },
  moose: {
    name: 'Elch',
    biomes: ['taiga', 'snowy_taiga', 'redwood_forest', 'snowy_plains', 'tundra'],
    herd: [1, 3], walk: 1.1, run: 4.5, flee: 11,
  },
  zebra: {
    name: 'Zebra',
    biomes: ['savanna'],
    herd: [4, 8], walk: 1.3, run: 7, flee: 13,
  },
  giraffe: {
    name: 'Giraffe',
    biomes: ['savanna'],
    herd: [2, 4], walk: 1.0, run: 4.5, flee: 13,
  },
  elephant: {
    name: 'Elefant',
    biomes: ['savanna', 'tropical'],
    herd: [2, 4], walk: 0.9, run: 3.5, flee: 9,
  },
  meerkat: {
    name: 'Erdmännchen',
    biomes: ['savanna', 'desert', 'badlands'],
    herd: [3, 6], walk: 1.0, run: 4, flee: 7, upright: true,
  },
  capybara: {
    name: 'Wasserschwein',
    biomes: ['swamp', 'mangrove_swamp', 'tropical', 'palm_coast'],
    herd: [3, 6], walk: 0.8, run: 3, flee: 6,
  },
  wolf: {
    name: 'Wolf',
    biomes: ['taiga', 'snowy_taiga', 'dark_forest', 'redwood_forest', 'alpine', 'tundra'],
    herd: [3, 5], walk: 1.7, run: 7.5, flee: 0,
  },
  bear: {
    name: 'Braunbär',
    biomes: ['forest', 'taiga', 'dark_forest', 'redwood_forest', 'autumn_forest', 'alpine'],
    herd: [1, 2], walk: 0.9, run: 4.5, flee: 0,
  },
  panda: {
    name: 'Panda',
    biomes: ['bamboo_forest'],
    herd: [1, 3], walk: 0.6, run: 2.2, flee: 6,
  },
  penguin: {
    name: 'Pinguin',
    biomes: ['snowy_plains', 'ice_sheet', 'glacier'],
    herd: [4, 8], walk: 0.55, run: 1.6, flee: 0, waddle: true, upright: true,
  },
  crocodile: {
    name: 'Krokodil',
    biomes: ['swamp', 'mangrove_swamp', 'tropical'],
    herd: [1, 2], walk: 0.5, run: 3, flee: 0,
  },
  // --- seit 0.10: mehr Tiere für die Biome -------------------------------------
  sheep: {
    name: 'Schaf',
    biomes: ['plains', 'flower_meadow', 'alpine', 'mediterranean'],
    herd: [3, 6], walk: 0.9, run: 4, flee: 8,
  },
  bison: {
    name: 'Wisent',
    biomes: ['plains', 'tundra', 'snowy_plains'],
    herd: [3, 6], walk: 0.8, run: 5, flee: 10,
  },
  ibex: {
    name: 'Steinbock',
    biomes: ['alpine', 'tundra'],
    herd: [2, 4], walk: 1.1, run: 6, flee: 12,
  },
  camel: {
    name: 'Kamel',
    biomes: ['desert', 'badlands'],
    herd: [2, 4], walk: 0.9, run: 4.5, flee: 9,
  },
  flamingo: {
    name: 'Flamingo',
    biomes: ['palm_coast', 'swamp', 'mangrove_swamp'],
    herd: [4, 8], walk: 0.6, run: 3, flee: 9,
  },
  turtle: {
    name: 'Schildkröte',
    biomes: ['palm_coast', 'swamp', 'mangrove_swamp', 'tropical'],
    herd: [1, 3], walk: 0.25, run: 0.6, flee: 0,
  },
  reindeer: {
    name: 'Rentier',
    biomes: ['tundra', 'snowy_plains', 'snowy_taiga'],
    herd: [3, 6], walk: 1.2, run: 6, flee: 12,
  },
  hedgehog: {
    name: 'Igel',
    biomes: ['forest', 'flower_meadow', 'autumn_forest', 'birch_forest'],
    herd: [1, 2], walk: 0.5, run: 1.5, flee: 4,
  },
  // --- andere Planeten ---------------------------------------------------------
  lavabeetle: {
    name: 'Lavakäfer',
    biomes: ['ashlands', 'cinder_fields'],
    herd: [2, 4], walk: 0.9, run: 3, flee: 0,
  },
  yeti: {
    name: 'Eis-Yeti',
    biomes: ['ice_sheet'],
    planetOnly: true,
    herd: [1, 1], walk: 0.8, run: 3, flee: 0, upright: true,
  },
  emberrunner: {
    name: 'Glutläufer',
    biomes: ['ashlands', 'cinder_fields'],
    herd: [2, 4], walk: 1.4, run: 6, flee: 9,
  },
  slagturtle: {
    name: 'Schlackenschildkröte',
    biomes: ['cinder_fields', 'ashlands'],
    herd: [1, 2], walk: 0.4, run: 0.4, flee: 0,
  },
  frostfox: {
    name: 'Frostfuchs',
    biomes: ['ice_sheet', 'snowy_taiga'],
    planetOnly: true,
    herd: [1, 3], walk: 1.6, run: 7, flee: 11,
  },
  iceseal: {
    name: 'Eisrobbe',
    biomes: ['ice_sheet'],
    herd: [3, 6], walk: 0.6, run: 2, flee: 6, waddle: true,
  },
  crystaldeer: {
    name: 'Kristallhirsch',
    biomes: ['alien_grove', 'crystal_plains'],
    herd: [2, 4], walk: 1.3, run: 6, flee: 12,
  },
};

/** Haustiere (Charakter-Editor, look.pt): Index → Art; Hund, Katze und Roboter gibt es nur als Begleiter */
export const PET_SPECIES = [null, 'dog', 'cat', 'fox', 'penguin', 'robot'];
/** Begleiter eines Spielers: gezähmtes Tier, sonst das gewählte Haustier */
export const petKind = (look) => (look?.tp && Object.hasOwn(SPECIES, look.tp) ? look.tp : PET_SPECIES[look?.pt | 0]);
Object.assign(SPECIES, {
  dog: {
    name: 'Hund', biomes: [], pet: true,
    herd: [1, 1], walk: 1.6, run: 6.5, flee: 0,
  },
  cat: {
    name: 'Katze', biomes: [], pet: true,
    herd: [1, 1], walk: 1.4, run: 6, flee: 0,
  },
  robot: {
    name: 'Roboter', biomes: [], pet: true,
    herd: [1, 1], walk: 1.6, run: 6.5, flee: 0, waddle: true, upright: true,
  },
});

/** Vögel: fliegen als Schwarm. Modell in Flughaltung, Flügel klappen um ihre Innenkante */
export const BIRDS = {
  songbird: {
    name: 'Singvogel',
    biomes: [...FOREST, 'plains', 'savanna', 'tropical', 'mediterranean', 'flower_meadow'],
    flock: [6, 12], speed: 7, alt: [12, 22], radius: [18, 32], flap: 18, day: true, sound: 'chirp',
  },
  goose: {
    name: 'Wildgans',
    biomes: ['plains', 'snowy_plains', 'swamp', 'mangrove_swamp', 'palm_coast', 'tundra'],
    flock: [5, 9], speed: 6, alt: [20, 30], radius: [40, 70], flap: 7, day: true, formation: 'v', sound: 'honk',
  },
  parrot: {
    name: 'Papagei',
    biomes: ['tropical', 'palm_coast', 'mangrove_swamp'],
    flock: [3, 6], speed: 6, alt: [9, 16], radius: [14, 24], flap: 14, day: true, sound: 'chirp',
  },
  jellyfish: {
    name: 'Xeno-Qualle',
    biomes: ['alien_grove', 'crystal_plains'],
    flock: [3, 6], speed: 1.1, alt: [3, 7], radius: [6, 12], flap: 1.6, always: true, bank: 0, bob: 0.8,
  },
  // seit 0.10: Schmetterlinge über Wiesen, Adler über Bergen und Steppe
  butterfly: {
    name: 'Schmetterling',
    biomes: ['flower_meadow', 'cherry_grove', 'plains', 'mediterranean'],
    flock: [5, 9], speed: 1.4, alt: [1.2, 2.6], radius: [4, 8], flap: 22, day: true, bank: 0, bob: 0.5, spread: [6, 1.2],
  },
  bluewing: {
    name: 'Bläuling',
    biomes: ['flower_meadow', 'tropical', 'birch_forest', 'bamboo_forest'],
    flock: [4, 8], speed: 1.3, alt: [1.2, 2.8], radius: [4, 8], flap: 24, day: true, bank: 0, bob: 0.5, spread: [6, 1.2],
  },
  eagle: {
    name: 'Adler',
    biomes: ['alpine', 'badlands', 'savanna', 'tundra', 'desert'],
    flock: [1, 2], speed: 9, alt: [30, 45], radius: [35, 60], flap: 4, day: true, bank: 0.35, bob: 3,
  },
  owl: {
    name: 'Eule',
    biomes: ['dark_forest', 'taiga', 'redwood_forest', 'birch_forest', 'autumn_forest', 'snowy_taiga'],
    flock: [1, 2], speed: 4, alt: [9, 15], radius: [14, 22], flap: 5, night: true,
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
  },
  carp: {
    name: 'Karpfen',
    biomes: ['swamp', 'cherry_grove', 'savanna', 'badlands', 'desert'],
    flock: [2, 4], speed: 1.0, radius: [2, 4], flap: 6, fluid: 1,
  },
  tropicalfish: {
    name: 'Tropenfisch',
    biomes: ['tropical', 'palm_coast', 'mangrove_swamp'],
    flock: [5, 9], speed: 2.0, radius: [2, 4], flap: 12, fluid: 1,
  },
  magmafish: {
    name: 'Magmafisch',
    biomes: ['ashlands', 'cinder_fields'],
    flock: [2, 4], speed: 1.2, radius: [2, 4], flap: 7, fluid: 2,
  },
  icefish: {
    name: 'Eisfisch',
    biomes: ['ice_sheet', 'glacier', 'frozen_tundra'],
    flock: [3, 6], speed: 1.3, radius: [2.5, 5], flap: 8, fluid: 1,
  },
  glowfish: {
    name: 'Leuchtfisch',
    biomes: ['alien_grove', 'crystal_plains', 'mushroom_forest'],
    flock: [4, 7], speed: 1.5, radius: [2.5, 4.5], flap: 10, fluid: 1,
  },
};
for (const sp of Object.values(FISH)) Object.assign(sp, { emis: 0.55, always: true, bank: 0, bob: 0.2, alt: [0, 0], spread: [1.6, 0.4], jit: 0.3 });

/** Höhlentiere: kleine Schwärme in größeren Hohlräumen unter Tage (alle Planeten) */
export const CAVE = {
  bat: {
    name: 'Fledermaus',
    flock: [3, 7], speed: 4.5, radius: [2.5, 4.5], flap: 16, sound: null,
  },
  glowmoth: {
    name: 'Leuchtfalter',
    flock: [4, 8], speed: 1.4, radius: [1.5, 3], flap: 11, sound: null,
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

const ZERO = Object.freeze([0, 0, 0]);

for (const tab of [SPECIES, BIRDS, FISH, CAVE]) for (const [id, sp] of Object.entries(tab)) sp.model = MODELS[id];
/** Arten, die den Kopf kaum senken (bodennah oder mit Rüssel) */
const GRAZE = { elephant: 0.3, crocodile: 0.08, iceseal: 0.1, lavabeetle: 0.1, turtle: 0.3, slagturtle: 0.3, hedgehog: 0.2, giraffe: 0.4, wolf: 0.5 };
for (const [id, sp] of Object.entries(SPECIES)) {
  const hip = sp.model.legs[0].y;
  // Schrittlänge passend zur Beinlänge (Füße rutschen nicht), Kopf beim Grasen bis kurz über den Boden
  sp.stride = sp.hop ? 5.5 : sp.waddle ? 9 : Math.PI / (2 * hip * Math.sin(0.42));
  const [, hy, hz] = sp.model.head.at;
  const reach = (sp.model.headScale || 1) * Math.max(...sp.model.head.parts.map((q) => Math.hypot(q[4] - hy, q[5] - hz)));
  sp.graze = GRAZE[id] ?? Math.min(1.2, 0.35 + (hy / Math.max(reach, 0.2)) * 0.45);
}

// ---------------------------------------------------------------------------
// Tierwelt
// ---------------------------------------------------------------------------
/** Ab dieser Entfernung (Blöcke) bewegen sich Beine und Kopf nur noch in jedem dritten Bild */
const POSE_FAR = 45;

export class Animals {
  /**
   * @param {object} game  braucht game.scene, game.env, game.sound, game.state.meta
   */
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.env = game.env;
    this.seed = seedFrom('animals:' + this.env.seed);
    /** fertige Modelle je Tierart (entstehen beim ersten Auftauchen, höchstens eins pro Bild) */
    this.models = new Map();
    this.built = 0;
    this.herds = [];
    this.flocks = [];
    /** Reviere in der Voxel-Welt: entstehen rund um den Spieler und verschwinden in der Ferne wieder */
    this.voxHerds = new Map();
    this.voxFlocks = new Map();
    /** Tiere, die der Host des Abenteuermodus steuert (MobView): { a, r, h } */
    this.guests = new Map();
    /** bereits geprüfte Rasterzellen (auch leere), damit sie nicht jede Sekunde neu geprüft werden */
    this.voxSeen = new Map();
    this.voxT = 0;
    this.t = 0;
    /** Haustiere je Spieler-ID: { kind, a } */
    this.pets = new Map();
    this.ground = new AnimalBody(game);
    /** alle sichtbaren Bodentiere, damit keins durch ein anderes läuft */
    this.crowd = new Crowd();
    this.ground.begin();
    this.farm = new FarmAnimals(this);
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
   * Guter Platz an der Oberfläche (zum Erscheinen und als Reviermitte)? Prüft den ganzen Körper
   * (Radius je Art). Beim Laufen zählt dagegen der Boden unter den Füßen, siehe AnimalBody.js.
   */
  canStand(h, x, z) {
    const r = bodyRadius(h.sp);
    if (!h.vox) {
      if (!this.free(x, z)) return false;
      for (const [ox, oz] of RING) if (this.env.isSolid(Math.floor(x + ox * r), 0, Math.floor(z + oz * r)) || this.env.isSolid(Math.floor(x + ox * r), 1, Math.floor(z + oz * r))) return false;
      return true;
    }
    if (!this.inRange(h, x, z)) return false;
    const gy = this.voxGround(x, z);
    if (gy === null || gy === undefined) return false;
    return this.ground.fits(x, z, gy + 1, bodySize(h.sp));
  }

  /** Gehört die Stelle zum Lebensraum der Art (ihre Biome, nicht der Basisplatz)? */
  inRange(h, x, z) {
    const w = this.world;
    const bx = Math.floor(x),
      bz = Math.floor(z);
    if (!w || w.gen.noTreeAt(bx, bz)) return false;
    return !h.sp.biomes?.length || h.sp.biomes.includes(w.gen.biomes.at(bx, bz).id);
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
    // im Abenteuermodus steuert der Host die Bodentiere, damit man gegen sie kämpfen kann
    if (!isAdventure(this.game.state)) for (let gx = Math.floor((cam.x - VOX_SPAWN) / C); gx <= Math.floor((cam.x + VOX_SPAWN) / C); gx++)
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
        let loading = false;
        for (let t = 0; t < 12; t++) {
          const x = gx * C + 2 + hash3(gx, 30 + t, gz, this.seed) * (C - 4),
            z = gz * C + 2 + hash3(gx, 50 + t, gz, this.seed) * (C - 4);
          const spot = this.waterSpot(x, z, sp.fluid, sp.radius[1]);
          if (spot === undefined) loading = true;
          if (!spot) continue;
          const f = this.makeFlock(id, x, z, hash3(gx, 23, gz, this.seed));
          f.base = spot.y;
          f.radius = spot.r;
          this.voxFlocks.set(k, f);
          break;
        }
        // Gelände lädt noch: später noch einmal suchen
        if (loading && !this.voxFlocks.has(k)) this.voxSeen.delete(k);
      }
  }

  /** Sind alle Chunks im Umkreis r (Meter) zwischen y0 und y1 da? Sonst würde das Gelände im Hauptthread erzeugt (Ruckler) */
  loadedAround(x, z, r, y0, y1) {
    const w = this.world;
    for (let y = y0; ; y = Math.min(y1, y + 16)) {
      for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) if (!w.hasChunkAt(Math.floor(x + ox), y, Math.floor(z + oz))) return false;
      if (y >= y1) return true;
    }
  }

  /** Stelle mit genug tiefer Flüssigkeit für einen Schwarm: Mitte und Kreis rundherum (undefined: Gelände lädt noch) */
  waterSpot(x, z, fluid, rMax) {
    const w = this.world;
    const bx = Math.floor(x),
      bz = Math.floor(z);
    const top = w.gen.surfaceTop(bx, bz);
    if (!this.loadedAround(x, z, Math.min(7.5, rMax + 1), top - 25, top + 6)) return undefined;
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
          if (!this.loadedAround(x, z, 5, y - 1, y + 1)) continue;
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
        if (this.canStand(hv, tx, tz) && animals.every((b) => Math.hypot(b.x - tx, b.z - tz) > bodyRadius(sp) * 2)) {
          ax = tx;
          az = tz;
          break;
        }
      }
      const gy = vox ? (this.voxGround(ax, az) ?? this.voxGround(x, z)) : null;
      animals.push({ x: ax, y: (gy ?? -1) + 1, z: az, yaw: R() * Math.PI * 2, state: 'idle', timer: R() * 4, tx: ax, tz: az, phase: R() * 10, horns: i % 3 === 0, graze: 0, speed: 0, view: null });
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
  painted(id, sp) {
    let m = this.models.get(id);
    if (!m) {
      this.built++;
      this.models.set(id, (m = new PaintedAnimal(this.scene, id, sp.model, sp.emis)));
    }
    return m;
  }
  /** Modell schon da, oder darf es in diesem Bild noch gemalt werden? (verteilt die Arbeit auf mehrere Bilder) */
  ready(id) {
    return this.models.has(id) || this.built < 1;
  }
  joint(parent, x, y, z) {
    const n = new TransformNode('aJoint', this.scene);
    n.parent = parent;
    n.position.set(x, y, z);
    return n;
  }

  /** Modell eines Bodentiers bauen; horns: dieses Tier trägt Geweih (nur Arten mit eigener Geweih-Gruppe) */
  buildAnimal(id, sp, horns = true) {
    const p = this.painted(id, sp),
      m = sp.model;
    const root = new TransformNode('animal_' + id, this.scene);
    const body = this.joint(root, 0, 0, 0);
    const v = { root, body, head: this.joint(body, ...m.head.at), tail: this.joint(body, ...m.tail.at), legs: [], shown: true };
    v.head.scaling.setAll(m.headScale || 1);
    p.attach('body', m.body, ZERO, body);
    p.attach('head', m.head.parts, m.head.at, v.head);
    if (m.horns && horns) p.attach('horns', m.horns, m.head.at, v.head);
    p.attach('tail', m.tail.parts, m.tail.at, v.tail);
    v.reach = p.reach();
    m.legs.forEach((l, i) =>
      l.at.forEach(([x, z]) => {
        const hip = this.joint(body, x, l.y, z);
        p.attach('leg' + i, l.up, [0, l.y, 0], hip, x > 0);
        let knee = null;
        if (l.low) {
          knee = this.joint(hip, 0, l.knee - l.y, 0);
          p.attach('shin' + i, l.low, [0, l.knee, 0], knee, x > 0);
        }
        v.legs.push({ hip, knee, y: l.y, back: i > 0 });
      }),
    );
    return v;
  }
  /** Fliegende und schwimmende Tiere: Rumpf, Schwanz und zwei (zweiteilige) Flügel bzw. Flossen */
  buildBird(id, sp) {
    const p = this.painted(id, sp),
      m = sp.model;
    const root = new TransformNode('bird_' + id, this.scene);
    const v = { root, wings: [], tails: [], shown: true };
    p.attach('body', m.body, ZERO, root);
    if (m.tail) {
      const t = this.joint(root, ...m.tail.at);
      p.attach('tail', m.tail.parts, m.tail.at, t);
      v.tails.push(t);
    }
    if (m.wing)
      for (const side of [-1, 1]) {
        const [x, y, z] = m.wing.at;
        const node = this.joint(root, side * x, y, z);
        p.attach('wing', m.wing.parts, m.wing.at, node, side < 0);
        let tip = null;
        if (m.wing.tip) {
          const a = m.wing.tip.at;
          tip = this.joint(node, side * (a[0] - x), a[1] - y, a[2] - z);
          p.attach('tip', m.wing.tip.parts, a, tip, side < 0);
        }
        v.wings.push({ node, tip, side });
      }
    return v;
  }
  disposeView(v) {
    v?.root.dispose();
  }

  /**
   * Sichtbarkeit eines Tiers: außerhalb des Blickfelds und hinter Gestein (sight) ganz ausblenden (spart Rechenzeit für Hunderte
   * Einzelteile). Rückgabe: true = sichtbar, Animation lohnt sich.
   */
  cull(v, x, y, z) {
    const planes = this.scene.frustumPlanes;
    // 3,5 Blöcke Rand wie beim Blickfeld: größer ist kein Tier
    let vis = !v.hide && (!this.sight || this.sight.sees(x - 3.5, y - 3.5, z - 3.5, x + 3.5, y + 3.5, z + 3.5));
    if (vis && planes?.length) {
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
    return vis;
  }

  // --- Simulation --------------------------------------------------------------
  update(dt, cam, night) {
    if (!cam) return;
    this.cam = cam;
    dt = Math.min(dt, 0.1);
    this.ground.begin();
    this.t += dt;
    this.built = 0;
    const day = (this.day ?? (night ? 0 : 1)) + (night ? -dt : dt) / 8;
    this.day = Math.max(0, Math.min(1, day));
    for (const m of this.models.values()) m.light(this.day);
    const NEAR = 120,
      FAR = 150;
    this.voxT -= dt;
    if (this.voxT <= 0) {
      this.voxT = 1;
      this.updateVox(cam);
    }
    this.gather();
    for (const h of this.allHerds()) {
      const d = Math.hypot(h.hx - cam.x, h.hz - cam.z);
      if (!h.active && d < NEAR && this.ready(h.id)) {
        h.active = true;
        for (const a of h.animals) {
          a.view = this.buildAnimal(h.id, h.sp, a.horns);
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
      if (show && !f.active && this.ready(f.id)) {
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
    this.farm.update(dt, cam);
  }

  /** Niedrige Decke: Kopf senken und etwas in die Knie gehen, damit nichts durch die Decke ragt */
  duck(a, sp, dt) {
    const S = stature(sp),
      D = (a.dk ??= { t: Math.random() * 0.12, head: 0, body: 0, toHead: 0, toBody: 0 });
    if ((D.t -= dt) <= 0 && this.world) {
      D.t = 0.12;
      const sx = Math.sin(a.yaw),
        sz = Math.cos(a.yaw),
        reach = a.view.reach?.front.len ?? 1;
      let room = Infinity;
      // über dem Rumpf, über dem Kopf und ein Stück voraus
      for (const d of [0, reach * 0.7, reach + 0.5]) room = Math.min(room, this.ground.ceiling(a.x - sx * d, a.y || 0, a.z - sz * d, S.top));
      a.room = room;
      const step = S.steps.find(([, h]) => h <= room - 0.05) || S.steps.at(-1);
      D.toHead = room === Infinity ? 0 : step[0];
      D.toBody = room === Infinity ? 0 : Math.max(0, Math.min(CROUCH, Math.max(step[1], S.body) - room + 0.03));
    }
    const k = Math.min(1, dt * 7);
    D.head += (D.toHead - D.head) * k;
    D.body += (D.toBody - D.body) * k;
    return D;
  }

  /** Alle sichtbaren Bodentiere anmelden (einmal je Bild) */
  gather() {
    const C = this.crowd;
    C.begin();
    const add = (a, sp, fixed) => {
      const b = bodySize(sp);
      C.add(a, b.r * 0.95, b.h, fixed);
    };
    for (const h of this.allHerds()) if (h.active) for (const a of h.animals) add(a, h.sp);
    for (const r of this.farm?.recs.values() || []) add(r.a, SPECIES[r.e.k], !!r.e.sit);
    for (const pet of this.pets.values()) add(pet.a, SPECIES[pet.kind], true);
    for (const q of this.guests?.values() || []) C.add(q.a, q.r, q.h, true);
  }

  /** Begleiter an einen freien Platz beim Spieler setzen (zur Not auf dessen Platz, der ist immer frei) */
  petTo(pet, p, yaw, rest, size) {
    const a = pet.a,
      G = this.ground,
      wide = isBig(SPECIES[pet.kind]);
    if (wide) size = bodySize(SPECIES[pet.kind]);
    const put = (x, y, z) => {
      // breites Tier: nur umsetzen, wenn es dadurch wirklich näher kommt (sonst wartet es vor dem Gang)
      if (wide && !pet.lost && Math.hypot(x - p.x, z - p.z) > Math.hypot(a.x - p.x, a.z - p.z) - 4 && Math.abs(a.y - p.y) < 6) return false;
      [a.x, a.y, a.z] = [x, y, z];
      a.base = y;
      a.vy = 0;
      a.climb = false;
      a.markX = undefined;
      a.easeTo = null;
      a.stuckT = a.tightT = a.v = 0;
      pet.goalT = 0;
      pet.slim = true;
      return true;
    };
    /** Standhöhe an (x, z), wenn der Begleiter dort hinpasst */
    const stand = (x, z, y) => {
      const f = G.floor(x, z, y + 1);
      return f !== undefined && Math.abs(f - y) <= 1.1 && !G.wet(x, z, f) && G.fits(x, z, f, size) ? f : null;
    };
    const spare = (x, z) => !this.crowd.hit(a, x, z);
    // rund um den Spieler, zuerst schräg hinter ihm; dazwischen darf keine Wand sein
    for (const ang of [2.6, -2.6, 3.14, 1.9, -1.9, 1.2, -1.2, 0.5, -0.5]) {
      const ux = Math.sin(yaw + ang),
        uz = Math.cos(yaw + ang);
      let f = null;
      for (const k of [0.2, 0.4, 0.6, 0.8, 1]) if ((f = stand(p.x + ux * rest * k, p.z + uz * rest * k, p.y)) === null) break;
      if (f !== null && spare(p.x + ux * rest, p.z + uz * rest)) return put(p.x + ux * rest, f, p.z + uz * rest);
    }
    // im Stollen: ein Stück zurück auf dem Weg des Spielers
    for (let i = pet.trail.length - 1; i >= 0; i--) {
      const [x, z, y] = pet.trail[i];
      if (Math.hypot(x - p.x, z - p.z) < rest - 0.5 || Math.abs(y - p.y) > 4) continue;
      const f = stand(x, z, y);
      if (f !== null) return put(x, f, z);
    }
    const near = G.nearest(p.x, p.y, p.z, size, 2.5);
    if (near) return put(...near);
    // ein breites Tier passt hier nirgends hin: es bleibt, wo es ist
    if (wide) return false;
    // enger Schacht: beim Spieler, dort bleibt er unsichtbar, bis er Abstand halten kann
    return put(p.x, p.y, p.z);
  }
  /** Kommt der Begleiter zum Spieler: auf direktem Weg oder über dessen Spur? */
  pathOpen({ a, trail }, p) {
    const G = this.ground,
      see = (x0, y0, z0, x1, y1, z1) => G.sight(x0, y0 + 0.6, z0, x1, y1 + 0.6, z1);
    if (see(a.x, a.y, a.z, p.x, p.y, p.z)) return true;
    let from = -1;
    trail.forEach(([x, z, y], i) => {
      if (Math.hypot(x - a.x, z - a.z) < 4 && see(a.x, a.y, a.z, x, y, z)) from = i;
    });
    if (from < 0) return false;
    for (let i = from; i < trail.length - 1; i++) {
      const [x, z, y] = trail[i],
        [u, w, v] = trail[i + 1];
      if (!see(x, y, z, u, v, w)) return false;
    }
    const [x, z, y] = trail.at(-1);
    return see(x, y, z, p.x, p.y, p.z);
  }
  updatePets(dt) {
    if (!this.world) return;
    const g = this.game;
    const owners = [];
    if (g.player?.pos) owners.push(['me', g.player.pos, g.adventure ? g.adventure.petOf('me') : petKind(g.profile?.look), g.player.yaw || 0, !!g.rocket?.seat]);
    for (const [id, av] of g.remotePlayers?.avatars || []) if (av.root) owners.push([id, av.root.position, g.adventure ? g.adventure.petOf(id) : petKind(av.look), av.target?.yaw || 0, !!av.target?.cabin]);
    const seen = new Set();
    for (const [id, p, kind, yaw, aboard] of owners) {
      if (!kind || !SPECIES[kind]) continue;
      seen.add(id);
      let pet = this.pets.get(id);
      if (pet && pet.kind !== kind) {
        this.disposeView(pet.a.view);
        pet = null;
      }
      const sp = SPECIES[kind],
        size = petSize(sp);
      if (!pet) {
        const a = { x: p.x, y: p.y, z: p.z, yaw, state: 'idle', timer: 0, phase: 0, graze: 0, speed: 0, view: null };
        a.view = this.buildAnimal(kind, sp);
        pet = { kind, a, trail: [], lost: true };
        this.pets.set(id, pet);
        pet.lost = !this.petTo(pet, p, yaw, PET_GAP + bodyRadius(sp), size);
      }
      const a = pet.a;
      // Ruheabstand zum Spieler; näher als inner kommt der Begleiter niemandem
      const rest = PET_GAP + bodyRadius(sp),
        inner = rest - 0.6,
        dist = Math.hypot(p.x - a.x, p.z - a.z);
      let near = null,
        gap = Infinity;
      for (const [, q] of owners) {
        const k = Math.hypot(q.x - a.x, q.z - a.z);
        if (Math.abs(q.y - a.y) < 2.2 && k < gap) [near, gap] = [q, k];
      }
      // Bewegung des Spielers (geglättet): der Begleiter weicht zur Seite aus statt vor ihm herzulaufen
      const lp = (pet.last ??= [p.x, p.z]),
        f = Math.min(1, dt * 8);
      pet.vx = (pet.vx || 0) * (1 - f) + ((p.x - lp[0]) / Math.max(dt, 0.001)) * f;
      pet.vz = (pet.vz || 0) * (1 - f) + ((p.z - lp[1]) / Math.max(dt, 0.001)) * f;
      pet.last = [p.x, p.z];
      track(pet, p, this.ground, size);
      let moving = false;
      // zu weit weg (Teleport, Schacht): direkt zum Spieler
      const far = pet.lost || dist > 16 || Math.abs(p.y - a.y) > 6;
      if (far && (pet.seekT = (pet.seekT || 0) - dt) <= 0) {
        // findet ein breites Tier dort keinen Platz, wartet es und versucht es gleich wieder
        if (this.petTo(pet, p, yaw, rest, size)) pet.lost = false;
        else pet.seekT = 0.5;
      } else if (!pet.lost) moving = follow(pet, p, owners, { rest, inner, gap, near, sizes: [bodySize(sp), size], big: isBig(sp), sp, G: this.ground, crowd: this.crowd, dt });
      a.speed = moving ? a.v : 0;
      // steht er nach einem engen Durchgang noch halb in der Wand: ein Stück zur Seite rücken
      if (moving && pet.slim) this.ground.middle(a, bodySize(sp), size, dt);
      const waits = !moving && a.follow && !pet.goal && isBig(sp); // Gang zu eng: davor stehen bleiben, nicht halb darin
      if (waits) {
        if (this.ground.ease(a, bodySize(sp), dt, 2, (x, z) => !this.crowd.hit(a, x, z))) [moving, a.speed] = [true, 1.2];
      } else if (moving || a.follow || a.away) a.easeTo = null;
      else if (this.ground.ease(a, bodySize(sp), dt, 1.2, (x, z) => owners.every(([, q]) => Math.hypot(q.x - x, q.z - z) > inner + 0.1) && Math.hypot(p.x - x, p.z - z) < rest + 1 && !this.crowd.hit(a, x, z))) [moving, a.speed] = [true, 1.2];
      // Kommt er nicht hinterher oder kann nicht ausweichen (Sackgasse), sucht er sich einen Platz beim Spieler
      if (a.follow) {
        // Fortschritt zählt, nicht Bewegung (sonst pendelt er vor einer Wand)
        if (a.markX === undefined || Math.hypot(a.x - a.markX, a.z - a.markZ) > 0.8) {
          a.markX = a.x;
          a.markZ = a.z;
          a.stuckT = Math.max(0, (a.stuckT || 0) - 0.5);
        } else if ((a.stuckT = (a.stuckT || 0) + dt) > 2.5) {
          // nur, wenn wirklich ein Weg offen ist: durch Wände, Zäune und geschlossene Türen geht es nicht
          if (!isBig(sp) && this.pathOpen(pet, p)) this.petTo(pet, p, yaw, rest, size);
          else a.stuckT = 1.5;
        }
      } else a.stuckT = 0;
      // enger Raum: umsetzen, solange er ohnehin ausgeblendet ist
      a.tightT = gap < PET_HIDE ? (a.tightT || 0) + dt : Math.min(0, (a.tightT || 0) + dt);
      if (a.tightT > 0.25) {
        this.petTo(pet, p, yaw, rest, size);
        a.tightT = -1.5; // im engen Raum nicht dauernd umspringen
      }
      a.state = moving ? 'walk' : 'idle';
      // Unter ihm geht es tief hinab (Spieler auf der Leiter, im Flug): auf Höhe des Spielers bleiben
      if (this.world) {
        const f = this.ground.floor(a.x, a.z, a.y);
        // mit derselben Standfläche wie beim Laufen, sonst rutscht er von jeder Stufe wieder ab
        this.ground.settle(a, pet.slim === false ? bodySize(sp) : size, dt, f !== undefined && f < p.y - 5 ? p.y : -Infinity);
      }
      // nie im Spieler stehen: ist wirklich kein Platz, bleibt er so lange unsichtbar
      // in der Rakete ist kein Platz für ihn: nach der Landung ist er wieder da
      a.view.hide = pet.lost || aboard || owners.some(([, q]) => Math.hypot(q.x - a.x, q.z - a.z) < PET_HIDE && Math.abs(q.y - a.y) < 1.8);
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
        } else {
          const room = makeRoom(a, dt);
          if (room) [a.tx, a.tz, a.state] = [...room, 'walk'];
        }
      }
      let moving = false;
      const roam = h.vox && this.inRange(h, a.x, a.z); // wer hinausgeraten ist, darf zurücklaufen
      if (a.vy) {
        // fällt gerade: erst landen
      } else if (a.state === 'walk' || a.state === 'flee') {
        const dx = a.tx - a.x,
          dz = a.tz - a.z,
          l = Math.hypot(dx, dz);
        const sp0 = a.state === 'flee' ? sp.run : sp.walk;
        if (l < 0.4) {
          a.state = 'idle';
          a.timer = 2 + R() * 6;
        } else {
          moving = walk(
            a, a.tx, a.tz, sp0, bodyRadius(sp), dt, this.crowd,
            (x, z) => (h.vox ? (roam && !this.inRange(h, x, z) ? null : this.ground.step(a, x, z, bodySize(sp))) : this.canStand(h, x, z) ? 0 : null),
            (x, z, to) => {
              if (h.vox) this.ground.move(a, x, z, to, dt);
              else [a.x, a.z] = [x, z];
            },
            (x, z) => (h.vox ? straight(this.ground, a, x, z, bodySize(sp)) : this.canStand(h, x, z)),
          );
          // kein Weg oder kein Fortschritt: kurz stehen bleiben, dann woanders hin
          a.lost = moving && l < (a.near ?? Infinity) - 0.2 ? 0 : (a.lost || 0) + dt;
          if (!a.lost) a.near = l;
          if (!moving || a.lost > 2.5) {
            a.state = 'idle';
            a.timer = 0.5 + R() * 2;
            moving = false;
          }
        }
        if (a.state === 'idle') {
          a.near = undefined;
          a.lost = a.v = 0;
        }
        a.speed = moving ? a.v : 0;
      } else a.speed = 0;
      if (h.vox && moving) a.easeTo = null;
      else if (h.vox && this.ground.ease(a, bodySize(sp), dt)) [moving, a.speed] = [true, 1.2];
      if (
        spread(
          a, this.crowd, dt,
          (x, z) => (h.vox ? this.ground.step(a, x, z, bodySize(sp)) : this.canStand(h, x, z) ? 0 : null),
          (x, z, to) => (h.vox ? this.ground.move(a, x, z, to, dt) : ([a.x, a.z] = [x, z])),
        ) && !moving
      )
        [moving, a.speed] = [true, 0.6];
      if (h.vox) this.ground.settle(a, bodySize(sp), dt);
      this.animate(a, sp, dt, moving);
    }
  }

  animate(a, sp, dt, moving) {
    const v = a.view;
    if (!v) return;
    // Bewegung weich ein- und ausblenden, damit Tiere nicht ruckartig anlaufen oder einfrieren
    a.go = (a.go || 0) + ((moving ? 1 : 0) - (a.go || 0)) * Math.min(1, dt * 6);
    if (a.go < 0.01) a.go = 0;
    a.phase += dt * (moving ? sp.stride * (a.speed || sp.walk) : 0);
    a.breath = (a.breath ?? a.phase) + dt;
    if (this.cam && !this.cull(v, a.x, (a.y || 0) + 0.8, a.z)) return;
    const p = a.phase,
      t = a.breath,
      go = a.go;
    if (v.reach) this.ground.tuck(a, v.reach, moving, dt);
    const back = a.tuck || 0,
      low = this.duck(a, sp, dt);
    v.root.position.set(a.x + Math.sin(a.yaw) * back, a.y || 0, a.z + Math.cos(a.yaw) * back);
    v.root.rotation.y = a.yaw;
    // Weit weg reicht jedes dritte Bild für Beine und Kopf (das Tier selbst läuft weiter flüssig)
    if (this.cam && (a.x - this.cam.x) ** 2 + (a.z - this.cam.z) ** 2 > POSE_FAR ** 2) {
      a.lag = (a.lag || 0) + dt;
      if ((a.beat = ((a.beat ?? Math.floor(Math.abs(a.x))) + 1) % 3)) return;
      dt = a.lag;
    }
    a.lag = 0;
    // Grasen: Kopf langsam senken, dabei kauen und ab und zu aufschauen
    const shy = a.tk?.shy;
    const grazeTarget = !moving && !shy && a.state === 'idle' && Math.sin(t * 0.35 + a.x) > 0.2 ? 1 : 0;
    a.graze += (grazeTarget - a.graze) * Math.min(1, dt * 1.6);
    const g = a.graze * a.graze * (3 - 2 * a.graze);
    a.look = (a.look ?? 1) + ((shy ? 0 : 1) - (a.look ?? 1)) * Math.min(1, dt * 4);
    const look = Math.sin(t * 0.43 + a.z) * Math.sin(t * 0.17) * a.look; // umschauen, mit Pausen
    if (sp.upright) {
      v.head.rotation.y = look * 1.1 * (1 - go * 0.7);
      v.head.rotation.x = Math.sin(t * 0.9) * 0.04;
    } else {
      v.head.rotation.x = -Math.max(sp.graze * g, low.head) + g * Math.sin(t * 5) * 0.035 + Math.sin(t * 0.8) * 0.03 * (1 - go) + Math.sin(p * 2 + 0.6) * 0.06 * go;
      v.head.rotation.y = look * 0.45 * (1 - g) * (1 - go * 0.8);
    }
    v.tail.rotation.y = Math.sin(t * 1.7) * 0.22 * (1 - go) + Math.sin(p) * 0.28 * go;
    v.tail.rotation.x = Math.sin(t * 1.1 + 1) * 0.05 + 0.1 * go;
    if (sp.hop) {
      // Hoppeln: strecken in der Luft, zusammenziehen bei der Landung
      const s = Math.sin(p),
        hop = Math.max(0, s) * go;
      v.body.position.y = hop * 0.22;
      v.body.rotation.x = Math.cos(p) * (s > 0 ? 0.24 : 0.06) * go;
      for (const l of v.legs) l.hip.rotation.x = (l.back ? 1 : -1) * (hop * 1.0 - (s < 0 ? 0.15 * go : 0));
    } else if (sp.waddle) {
      v.body.position.y = Math.abs(Math.sin(p)) * 0.05 * go;
      v.body.rotation.z = Math.sin(p) * 0.1 * go;
      v.body.rotation.y = Math.sin(p) * 0.08 * go;
      v.legs.forEach((l, i) => (l.hip.rotation.x = Math.sin(p + i * Math.PI) * 0.45 * go));
    } else {
      // Schritt im Kreuzgang; im Schwung nach vorne beugt sich das Knie, der Fuß hebt ab
      const run = a.state === 'flee' || a.speed > 3 ? 1.35 : 1;
      const amp = 0.42 * run * go;
      v.legs.forEach((l, i) => {
        const q = p + (i % 4 === 0 || i % 4 === 3 ? 0 : Math.PI) + (l.back ? 0.5 : 0);
        l.hip.rotation.x = Math.sin(q) * amp;
        if (l.knee) l.knee.rotation.x = -Math.max(0, Math.cos(q)) * 0.85 * run * go;
      });
      v.body.position.y = (Math.cos(p * 2) * 0.012 - 0.012) * go + Math.sin(t * 1.6) * 0.004;
      v.body.rotation.z = Math.sin(p) * 0.02 * go;
    }
    if (low.body > 0.005) v.body.position.y -= low.body;
    // Platz: Körper absenken, Beine einklappen (weich, auch beim Aufstehen)
    const down = a.state === 'sit' ? 1 : 0;
    a.down = (a.down ?? down) + (down - (a.down ?? down)) * Math.min(1, dt * 5);
    if (a.down > 0.01) {
      const k = a.down,
        L = v.legs[0]?.y || 0.3;
      v.body.position.y -= k * L * (sp.upright || sp.waddle ? 0.45 : 0.68);
      for (const l of v.legs) {
        l.hip.rotation.x = l.hip.rotation.x * (1 - k) + (l.back && !sp.upright && !sp.waddle ? -1.35 : 1.35) * k;
        if (l.knee) l.knee.rotation.x *= 1 - k;
      }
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
      if (!this.cull(v, bx, by, bz)) continue;
      v.root.position.set(bx, by, bz);
      v.root.rotation.y = yaw;
      v.root.rotation.z = -(sp.bank ?? 0.25) * f.dir;
      for (const t of v.tails) t.rotation.y = Math.sin(b.phase * sp.flap) * 0.5;
      // Flügelschlag mit Gleitphasen
      const glide = Math.sin(b.phase * 0.4) > 0.6;
      const flap = glide ? 0.15 : Math.sin(b.phase * sp.flap) * 0.9;
      const lag = glide ? 0.1 : Math.sin(b.phase * sp.flap - 1.1) * 0.7; // Flügelspitze schwingt nach
      for (const w of v.wings) {
        w.node.rotation.z = w.side * flap;
        if (w.tip) w.tip.rotation.z = w.side * lag;
      }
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

  /** Tier im Blick (zum Füttern): nächstes innerhalb von range oder null */
  aim(eye, f, range) {
    let best = null;
    for (const h of this.allHerds()) {
      if (!h.active) continue;
      const r = bodyRadius(h.sp) + 0.15,
        size = bodySize(h.sp);
      for (const a of h.animals) {
        const dx = a.x - eye.x,
          dy = (a.y || 0) + size.h / 2 - eye.y,
          dz = a.z - eye.z;
        const t = dx * f.x + dy * f.y + dz * f.z;
        if (t < 0 || t > range + r || (best && t > best.dist)) continue;
        const side = Math.hypot(dx - f.x * t, dz - f.z * t);
        if (side < Math.max(0.4, r) && Math.abs(dy - f.y * t) < size.h / 2 + 0.35) best = { h, a, dist: Math.max(0, t - r) };
      }
    }
    return best;
  }

  /** Irgendein Tier im Blick: gefüttert/zahm, der eigene Begleiter und (wild) auch Herdentiere */
  aimAny(eye, f, range, wild = false) {
    let best = null;
    const look = (a, sp) => {
      const r = bodyRadius(sp) + 0.15,
        h = bodySize(sp).h,
        dx = a.x - eye.x,
        dy = a.y + h / 2 - eye.y,
        dz = a.z - eye.z;
      const t = dx * f.x + dy * f.y + dz * f.z;
      if (t < 0 || t > range + r || Math.hypot(dx - f.x * t, dz - f.z * t) >= Math.max(0.4, r) || Math.abs(dy - f.y * t) >= h / 2 + 0.35) return null;
      return Math.max(0, t - r);
    };
    const take = (dist, x) => {
      if (dist !== null && (!best || dist < best.dist)) best = { ...x, dist };
    };
    for (const { e, a } of this.farm.recs.values()) take(look(a, SPECIES[e.k]), { kind: 'farm', id: e.k, e, a });
    const mate = this.pets.get('me');
    if (mate && !mate.a.view.hide) take(look(mate.a, SPECIES[mate.kind]), { kind: 'mate', id: mate.kind, a: mate.a });
    const w = wild && this.aim(eye, f, range);
    if (w) take(w.dist, { kind: 'wild', id: w.h.id, h: w.h, a: w.a });
    return best;
  }

  /** Ein gezähmtes Tier verlässt seine Herde */
  takeAway(h, a) {
    const i = h.animals.indexOf(a);
    if (i < 0) return;
    this.disposeView(a.view);
    a.view = null;
    h.animals.splice(i, 1);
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
    this.farm.dispose();
    for (const m of this.models.values()) m.dispose();
  }
}
