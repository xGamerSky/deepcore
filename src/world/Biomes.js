/**
 * Biome wie in Minecraft.
 *
 * Aus dem Welten-Seed entstehen zwei großräumige Noise-Karten (Temperatur, Feuchtigkeit).
 * Beide werden in 5 Stufen eingeteilt; eine 5×5-Tabelle ordnet jeder Kombination
 * GENAU EIN Biom zu. Jedes Biom hat eigene Baumarten, Walddichte, Büsche, Felsen
 * und eine eigene Bodenfarbe (Gras wird wie in Minecraft pro Biom eingefärbt).
 *
 * Rund um Grundstück & Basis liegt immer eine Ebene (wie der Spawn in Minecraft).
 * Alles ist deterministisch: gleicher Seed = gleiche Biome auf allen Rechnern.
 */
import { hash3, noise2, fbm2, seedFrom } from './Noise.js';

/**
 * trees: [Baumart, Gewicht] (siehe Trees.js), density: Anteil bewaldeter Rasterzellen,
 * bush: Laub für Büsche (null = keine), rocks: Felshäufigkeit 0..1, snow: Schnee auf Bäumen
 */
export const BIOMES = [
  { id: 'plains', name: 'Ebene', ground: '#6db644', trees: [['oak', 3], ['birch', 1], ['apple', 1]], density: 0.035, bush: 'leaves', rocks: 0.3 },
  { id: 'forest', name: 'Laubwald', ground: '#5fa83e', trees: [['oak', 5], ['birch', 2], ['maple', 1]], density: 0.5, bush: 'leaves', rocks: 0.4 },
  { id: 'birch_forest', name: 'Birkenwald', ground: '#7cbc52', trees: [['birch', 5], ['aspen', 2]], density: 0.5, bush: 'leaves_birch', rocks: 0.3 },
  { id: 'autumn_forest', name: 'Herbstwald', ground: '#a6a648', trees: [['maple', 4], ['aspen', 2], ['oak', 1]], density: 0.45, bush: 'leaves_maple', rocks: 0.4 },
  { id: 'dark_forest', name: 'Dunkelwald', ground: '#4c8a2e', trees: [['dark_oak', 6], ['oak', 1]], density: 0.6, bush: 'leaves_dark_oak', rocks: 0.5 },
  { id: 'cherry_grove', name: 'Kirschhain', ground: '#86c95a', trees: [['cherry', 1]], density: 0.3, bush: 'leaves_cherry', rocks: 0.2 },
  { id: 'taiga', name: 'Taiga', ground: '#5d8f52', trees: [['pine', 5], ['larch', 2]], density: 0.5, bush: 'leaves_pine', rocks: 0.8 },
  { id: 'redwood_forest', name: 'Mammutwald', ground: '#6b8a45', trees: [['redwood', 3], ['pine', 2]], density: 0.45, bush: 'leaves_pine', rocks: 0.8 },
  { id: 'snowy_plains', name: 'Schneeebene', ground: '#eef2f6', trees: [['pine', 2], ['dead', 1]], density: 0.025, bush: null, rocks: 0.6, snow: true },
  { id: 'snowy_taiga', name: 'Verschneite Taiga', ground: '#e4ebf1', trees: [['pine', 1]], density: 0.4, bush: null, rocks: 0.7, snow: true },
  { id: 'savanna', name: 'Savanne', ground: '#b1ad55', trees: [['acacia', 4], ['baobab', 1]], density: 0.1, bush: 'leaves_acacia', rocks: 0.4 },
  { id: 'mediterranean', name: 'Zypressenhügel', ground: '#93b356', trees: [['cypress', 3], ['apple', 1]], density: 0.18, bush: 'leaves', rocks: 0.6 },
  { id: 'desert', name: 'Wüste', ground: '#e2d39a', trees: [['cactus', 6], ['dead', 1]], density: 0.06, bush: null, rocks: 0.2 },
  { id: 'palm_coast', name: 'Palmenstrand', ground: '#dcd39e', trees: [['palm', 1]], density: 0.14, bush: 'leaves_palm', rocks: 0.1 },
  { id: 'tropical', name: 'Tropenwald', ground: '#4fbf38', trees: [['jacaranda', 3], ['palm', 2]], density: 0.4, bush: 'leaves_palm', rocks: 0.2 },
  { id: 'swamp', name: 'Sumpf', ground: '#5a7a3c', trees: [['willow', 3], ['oak', 1], ['dead', 1]], density: 0.3, bush: 'leaves_willow', rocks: 0.1 },
  { id: 'mangrove_swamp', name: 'Mangrovensumpf', ground: '#557f3a', trees: [['mangrove', 1]], density: 0.45, bush: 'leaves_mangrove', rocks: 0.1 },
  // Biome der anderen Planeten
  { id: 'ashlands', name: 'Aschewüste', ground: '#3d3836', trees: [['dead', 1]], density: 0.035, bush: null, rocks: 0.9 },
  { id: 'cinder_fields', name: 'Schlackefelder', ground: '#5a3328', trees: [['dead', 1]], density: 0.01, bush: null, rocks: 1 },
  { id: 'ice_sheet', name: 'Eisschild', ground: '#e9f1f8', trees: [['pine', 1]], density: 0.015, bush: null, rocks: 0.5, snow: true },
  { id: 'alien_grove', name: 'Xeno-Hain', ground: '#6a4b8f', trees: [['jacaranda', 3], ['cherry', 1]], density: 0.35, bush: 'leaves_cherry', rocks: 0.3 },
  { id: 'crystal_plains', name: 'Kristallebene', ground: '#4b3a6e', trees: [['jacaranda', 1]], density: 0.04, bush: null, rocks: 0.6 },
  // Seit 0.9 (nur Welten mit meta.gen >= 3). surface: [oben, darunter, Fleck] als Block-Schlüssel
  { id: 'tundra', name: 'Tundra', ground: '#8a9560', trees: [['dead', 2], ['larch', 1], ['pine', 1]], density: 0.03, bush: 'leaves_larch', rocks: 0.9, surface: ['grass_tundra', 'dirt', 'scree'] },
  { id: 'alpine', name: 'Hochgebirge', ground: '#5e9460', trees: [['larch', 3], ['pine', 3]], density: 0.14, bush: 'leaves_pine', rocks: 1, surface: ['grass_alpine', 'dirt', 'scree'] },
  { id: 'flower_meadow', name: 'Blumenwiese', ground: '#79c84c', trees: [['birch', 2], ['apple', 2], ['cherry', 1]], density: 0.035, bush: 'leaves', rocks: 0.2, flowers: 0.07 },
  { id: 'badlands', name: 'Tafelland', ground: '#c98a52', trees: [['cactus', 3], ['dead', 1]], density: 0.04, bush: null, rocks: 0.3, surface: ['sand', 'sandstone', 'sandstone'], strata: true },
  { id: 'sulfur_flats', name: 'Schwefelfelder', ground: '#7a6a2e', trees: [['dead', 1]], density: 0.006, bush: null, rocks: 0.8, surface: ['scoria', 'scoria', 'sulfur'] },
  { id: 'obsidian_fields', name: 'Obsidianfelder', ground: '#2a2232', trees: [['dead', 1]], density: 0.01, bush: null, rocks: 1, surface: ['ash', 'scoria', 'obsidian'] },
  { id: 'glacier', name: 'Gletscher', ground: '#bfe0f5', trees: [], density: 0, bush: null, rocks: 0.3, snow: true, surface: ['ice', 'ice', 'snow'] },
  { id: 'frozen_tundra', name: 'Frosttundra', ground: '#7f8f8a', trees: [['dead', 2], ['pine', 1]], density: 0.02, bush: null, rocks: 0.9, snow: true, surface: ['scree', 'permafrost', 'snow'] },
  // Seit 0.10 (nur Welten mit meta.gen >= 4)
  { id: 'bamboo_forest', name: 'Bambuswald', ground: '#6fae3e', trees: [['bamboo', 8], ['cherry', 1]], density: 0.6, bush: 'leaves_bamboo', rocks: 0.3 },
  { id: 'mushroom_forest', name: 'Pilzwald', ground: '#6a3f8f', trees: [['mushroom', 4], ['jacaranda', 1]], density: 0.4, bush: null, rocks: 0.2, surface: ['mycel', 'xenosoil', 'mycel'] },
  // Vorago (seit 0.18)
  { id: 'rim_meadow', name: 'Kragenwiese', ground: '#8fb866', trees: [['cherry', 1], ['magnolia', 1]], density: 0.05, bush: 'leaves_cherry', rocks: 0.3, surface: ['rimmoss', 'rimearth', 'rimearth'] },
  { id: 'rim_forest', name: 'Kragenwald', ground: '#6f9a4e', trees: [['willow', 2], ['jacaranda', 1]], density: 0.35, bush: 'leaves_jacaranda', rocks: 0.3, surface: ['rimmoss', 'rimearth', 'rimearth'] },
  { id: 'rim_steps', name: 'Kahle Stufen', ground: '#c4ae88', trees: [['dead', 1]], density: 0.012, bush: null, rocks: 1, surface: ['rimstone', 'rimstone', 'rimearth'] },
];
/**
 * Ab gen 5 (neue Welten seit 0.10): zusätzliche Baumarten und Bodenpflanzen je Biom.
 * trees: wird an die Baumliste angehängt · plants: Anteil bewachsener Felder · mix: [Pflanze, Gewicht]
 */
// prettier-ignore
export const GEN5 = {
  plains:         { plants: 0.1,   mix: [['tallgrass', 8], ['poppy', 1], ['daisy', 1], ['cornflower', 1]] },
  forest:         { plants: 0.06,  mix: [['fern', 4], ['tallgrass', 3], ['mushroom_red', 1]], trees: [['magnolia', 1], ['fir', 1]] },
  birch_forest:   { plants: 0.07,  mix: [['fern', 2], ['tallgrass', 3], ['daisy', 1]] },
  autumn_forest:  { plants: 0.05,  mix: [['fern', 2], ['mushroom_red', 2], ['tallgrass', 2]] },
  dark_forest:    { plants: 0.05,  mix: [['fern', 5], ['mushroom_red', 2]] },
  cherry_grove:   { plants: 0.06,  mix: [['tallgrass', 3], ['daisy', 2]], trees: [['magnolia', 1]] },
  taiga:          { plants: 0.05,  mix: [['fern', 4], ['mushroom_red', 1]], trees: [['fir', 4]] },
  redwood_forest: { plants: 0.06,  mix: [['fern', 5]], trees: [['fir', 1]] },
  snowy_taiga:    { trees: [['fir', 2]] },
  savanna:        { plants: 0.07,  mix: [['tallgrass', 6], ['deadbush', 1]], trees: [['eucalyptus', 2]] },
  mediterranean:  { plants: 0.07,  mix: [['lavender', 4], ['tallgrass', 3], ['poppy', 1]], trees: [['olive', 4]] },
  desert:         { plants: 0.012, mix: [['deadbush', 1]] },
  badlands:       { plants: 0.015, mix: [['deadbush', 1]] },
  palm_coast:     { plants: 0.02,  mix: [['tallgrass', 1]] },
  tropical:       { plants: 0.06,  mix: [['fern', 4], ['tallgrass', 2]], trees: [['eucalyptus', 2]] },
  swamp:          { plants: 0.06,  mix: [['tallgrass', 2], ['fern', 2], ['reed', 2]] },
  mangrove_swamp: { plants: 0.04,  mix: [['fern', 1], ['reed', 2]] },
  tundra:         { plants: 0.03,  mix: [['tallgrass', 2], ['deadbush', 1]] },
  alpine:         { plants: 0.05,  mix: [['tallgrass', 3], ['daisy', 1], ['cornflower', 1]], trees: [['fir', 2]] },
  flower_meadow:  { plants: 0.14,  mix: [['poppy', 2], ['cornflower', 2], ['daisy', 2], ['sunflower', 1], ['lavender', 1], ['tallgrass', 3]], trees: [['magnolia', 2]] },
  bamboo_forest:  { plants: 0.04,  mix: [['fern', 3]] },
};
export const BIOME_BY_ID = Object.fromEntries(BIOMES.map((b, i) => [b.id, { ...b, index: i }]));
BIOMES.forEach((b, i) => (b.index = i));

/** Zeilen: Temperatur (eisig → heiß), Spalten: Feuchtigkeit (trocken → nass) */
const TABLE = [
  ['snowy_plains', 'snowy_plains', 'snowy_taiga', 'snowy_taiga', 'snowy_taiga'],
  ['plains', 'taiga', 'birch_forest', 'taiga', 'redwood_forest'],
  ['plains', 'autumn_forest', 'forest', 'birch_forest', 'dark_forest'],
  ['savanna', 'mediterranean', 'plains', 'cherry_grove', 'swamp'],
  ['desert', 'savanna', 'palm_coast', 'tropical', 'mangrove_swamp'],
].map((row) => row.map((id) => BIOME_BY_ID[id].index));

/** Seit 0.9 (gen 3): Tundra, Blumenwiese; Hochgebirge und Tafelland kommen aus dem Relief */
const TABLE3 = [
  ['snowy_plains', 'tundra', 'snowy_taiga', 'snowy_taiga', 'snowy_taiga'],
  ['tundra', 'taiga', 'birch_forest', 'taiga', 'redwood_forest'],
  ['plains', 'autumn_forest', 'forest', 'flower_meadow', 'dark_forest'],
  ['savanna', 'mediterranean', 'plains', 'cherry_grove', 'swamp'],
  ['desert', 'savanna', 'palm_coast', 'tropical', 'mangrove_swamp'],
].map((row) => row.map((id) => BIOME_BY_ID[id].index));

/** Planeten außer Terra: [Biom rund um die Basis, zweites Biom] */
const PLANET_BIOMES = {
  ignis: ['ashlands', 'cinder_fields'],
  glacius: ['ice_sheet', 'snowy_taiga'],
  nexaris: ['crystal_plains', 'alien_grove'],
  vorago: ['rim_meadow', 'rim_forest'],
};
/** gen 3: je Planet 2 × 2 Biome nach [warm/kalt][trocken/feucht]; das erste liegt rund um die Basis */
const PLANET_BIOMES3 = {
  ignis: [['ashlands', 'cinder_fields'], ['sulfur_flats', 'obsidian_fields']],
  glacius: [['ice_sheet', 'snowy_taiga'], ['frozen_tundra', 'glacier']],
  nexaris: [['crystal_plains', 'alien_grove'], ['mushroom_forest', 'alien_grove']],
  vorago: [['rim_meadow', 'rim_forest'], ['rim_steps', 'rim_forest']],
};

const TROPICAL = BIOME_BY_ID.tropical.index,
  CHERRY = BIOME_BY_ID.cherry_grove.index;

/**
 * gen 6 (neue Welten seit 0.10.9): klar getrennte Biome.
 * Jedes Biom hat eigene Baumarten und Pflanzen, die kein angrenzendes Biom teilt; auf anderen
 * Planeten dazu einen eigenen Boden. Überschreibt die Angaben aus BIOMES und GEN5.
 */
// prettier-ignore
const GEN6 = {
  plains:         { trees: [['oak', 2], ['apple', 3]], flora: { plants: 0.1, mix: [['tallgrass', 8], ['daisy', 1]] } },
  forest:         { trees: [['oak', 1]], density: 0.55, flora: { plants: 0.07, mix: [['fern', 4], ['tallgrass', 2]] } },
  birch_forest:   { trees: [['birch', 1]], flora: { plants: 0.07, mix: [['tallgrass', 3], ['daisy', 2]] } },
  autumn_forest:  { trees: [['maple', 3], ['aspen', 2]], density: 0.5, flora: { plants: 0.05, mix: [['mushroom_red', 1]] } },
  dark_forest:    { trees: [['dark_oak', 1]], flora: { plants: 0.06, mix: [['fern', 4], ['mushroom_red', 1]] } },
  cherry_grove:   { density: 0.4, flora: { plants: 0.08, mix: [['poppy', 1], ['daisy', 1]] } },
  taiga:          { trees: [['fir', 1]], flora: { plants: 0.05, mix: [['fern', 1]] } },
  redwood_forest: { trees: [['redwood', 1]], density: 0.5, flora: { plants: 0.08, mix: [['fern', 1]] } },
  snowy_plains:   { trees: [['dead', 1]] },
  snowy_taiga:    { trees: [['pine', 1]], density: 0.45 },
  savanna:        { flora: { plants: 0.14, mix: [['tallgrass', 8], ['deadbush', 1]] } },
  mediterranean:  { trees: [['cypress', 3], ['olive', 3]], density: 0.2, flora: { plants: 0.12, mix: [['lavender', 1]] } },
  palm_coast:     { flora: { plants: 0, mix: [['tallgrass', 1]] } },
  tropical:       { trees: [['jacaranda', 3], ['eucalyptus', 2]], density: 0.5, flora: { plants: 0.12, mix: [['fern', 1]] } },
  swamp:          { trees: [['willow', 1]], flora: { plants: 0.08, mix: [['reed', 1]] } },
  mangrove_swamp: { flora: { plants: 0.06, mix: [['reed', 1]] } },
  tundra:         { trees: [], density: 0, flora: { plants: 0.04, mix: [['deadbush', 1]] } },
  alpine:         { trees: [['larch', 1]], surface: ['scree', 'dirt', 'grass_alpine'], ground: '#7d705c', flora: { plants: 0.06, mix: [['cornflower', 3], ['tallgrass', 1]] } },
  flower_meadow:  { trees: [['magnolia', 1]], flora: { plants: 0.18, mix: [['poppy', 2], ['cornflower', 2], ['sunflower', 2], ['lavender', 1]] } },
  bamboo_forest:  { trees: [['bamboo', 1]] },
  badlands:       { trees: [['cactus', 1]] },
  cinder_fields:   { surface: ['scoria', 'scoria', 'scoria'] },
  obsidian_fields: { surface: ['obsidian', 'basalt', 'basalt'], ground: '#1f1a2c' },
  crystal_plains:  { surface: ['voidstone', 'xenosoil', 'voidstone'], ground: '#2a1d44' },
  alien_grove:    { trees: [['jacaranda', 1]], bush: 'leaves_jacaranda' },
  mushroom_forest: { trees: [['mushroom', 1]] },
  rim_meadow:     { flora: { plants: 0.14, mix: [['tallgrass', 6], ['lanternbloom', 2], ['daisy', 2]] } },
  rim_forest:     { flora: { plants: 0.1, mix: [['fern', 5], ['lanternbloom', 1]] } },
};
const BIOMES6 = BIOMES.map((b) => ({ ...b, ...GEN6[b.id] }));

/**
 * gen 6: Die Welt ist in Gebiete geteilt, jedes gehört zu einer von drei Gruppen. Benachbarte Gebiete
 * haben immer verschiedene Gruppen (Dreifärbung eines Sechseck-Rasters). Biome, die sich ähneln, stehen
 * in derselben Gruppe und grenzen deshalb nie aneinander.
 * Gruppe -> [kalt, gemäßigt, heiß]; Gruppe 0 enthält das Biom rund um die Basis.
 */
const GROUPS6 = {
  terra: [
    [['snowy_plains', 'snowy_taiga'], ['plains', 'forest', 'birch_forest', 'flower_meadow', 'cherry_grove'], ['mediterranean', 'tropical', 'bamboo_forest']],
    [['taiga'], ['dark_forest', 'redwood_forest'], ['swamp', 'mangrove_swamp']],
    [['tundra'], ['autumn_forest'], ['desert', 'savanna', 'palm_coast']],
  ],
  ignis: [[['ashlands']], [['cinder_fields', 'sulfur_flats']], [['obsidian_fields']]],
  glacius: [[['ice_sheet', 'snowy_taiga']], [['glacier']], [['frozen_tundra']]],
  nexaris: [[['alien_grove']], [['crystal_plains']], [['mushroom_forest']]],
  vorago: [[['rim_meadow']], [['rim_forest']], [['rim_steps']]],
};
/** Abstand der Gebiete (m) und Reihenabstand des Sechseck-Rasters */
const AREA = 340;
const ROW = 294;
/** Mitte des Gebiets mit Start-Grundstück und Basis */
const HOME_Z = 22;

const stretch = (n, k) => Math.max(0, Math.min(0.9999, (n - 0.5) * k + 0.5));

/** Biom-Karte eines Seeds; wird kachelweise (16 × 16) bei Bedarf berechnet und zwischengespeichert */
export class BiomeMap {
  /**
   * @param {number} gen  Gelände-Generation der Welt (ab 3 mit neuen Biomen)
   * @param {((x:number, z:number) => {mountain:number, canyon:number})|null} relief  Gebirgs-/Canyon-Anteil (gen 3)
   */
  constructor(seedValue, _extent = 0, planet = 'terra', gen = 1, relief = null) {
    this.seed = seedFrom('biome:' + seedValue + (planet === 'terra' ? '' : ':' + planet));
    this.planet = PLANET_BIOMES[planet] || null;
    this.gen3 = gen >= 3;
    this.gen4 = gen >= 4;
    /** gen 5 (seit 0.10): Biome viermal so groß – ein Wald, eine Wüste, eine Taiga erstrecken sich über viele hundert Meter */
    this.scale = gen >= 5 ? 4 : 1;
    this.planet3 = this.gen3 ? PLANET_BIOMES3[planet] || null : null;
    this.relief = relief;
    /** gen 6: klar getrennte Gebiete statt Temperatur-/Feuchtigkeitskarte */
    this.groups = gen >= 6 ? GROUPS6[planet] || GROUPS6.terra : null;
    this.list = this.groups ? BIOMES6 : BIOMES;
    this.areas = new Map();
    /** "tx,tz" -> Uint8Array(256) */
    this.tiles = new Map();
  }

  /** gen 6: Gebiet (Spalte i, Reihe j) mit Mittelpunkt und Biom */
  _area(i, j) {
    const k = i * 65536 + j;
    let a = this.areas.get(k);
    if (a) return a;
    const s = this.seed;
    const home = !i && !j;
    const jit = home ? 0 : AREA * 0.46;
    const x = (i + (j & 1) / 2) * AREA + (hash3(i, 1, j, s + 61) - 0.5) * jit;
    const z = HOME_Z + j * ROW + (hash3(i, 2, j, s + 61) - 0.5) * jit;
    a = { x, z, biome: 0 };
    a.biome = BIOME_BY_ID[home ? (this.planet ? this.groups[0][0][0] : 'plains') : this._pick(i, j, x, z)].index;
    this.areas.set(k, a);
    return a;
  }

  _pick(i, j, x, z) {
    // Dreifärbung: q = Achsen-Koordinate des versetzten Rasters
    const q = i - ((j - (j & 1)) >> 1);
    const c = (((q - j) % 3) + 3) % 3;
    const zones = this.groups[c];
    let zi = 0;
    if (zones.length > 1) {
      const r = this.relief?.(x, z);
      const canyon = r ? r.canyon : 0;
      if (r && r.mountain > 0.7) return 'alpine';
      const t = fbm2(x / 1500, z / 1500, this.seed + 101);
      zi = t < 0.41 ? 0 : t < 0.55 ? 1 : 2;
      if (canyon > 0.3 && zi === 2 && c === 2) return 'badlands';
    }
    const l = zones[zi];
    return l[Math.floor(hash3(i, 3, j, this.seed + 61) * l.length)];
  }

  /** gen 6: Biom des nächstgelegenen Gebiets; die Grenze ist eine klare, leicht geschwungene Linie */
  _compute6(x, z) {
    const s = this.seed;
    // weite Bögen für unterschiedlich große, natürlich geformte Gebiete (rund um die Basis ruhig)
    const far = Math.max(0, Math.min(1, (Math.sqrt(x * x + (z - HOME_Z) ** 2) - 90) / 220)) * 190;
    const wx = x + (noise2(x / 270, z / 270, s + 13) - 0.5) * far + (noise2(x / 95, z / 95, s + 11) - 0.5) * 56 + (noise2(x / 23, z / 23, s + 15) - 0.5) * 7;
    const wz = z + (noise2(x / 270, z / 270, s + 14) - 0.5) * far + (noise2(x / 95, z / 95, s + 12) - 0.5) * 56 + (noise2(x / 23, z / 23, s + 16) - 0.5) * 7;
    const j0 = Math.round((wz - HOME_Z) / ROW);
    let best = 1e18,
      b = 0;
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const i0 = Math.round(wx / AREA - (j & 1) / 2);
      for (let i = i0 - 1; i <= i0 + 1; i++) {
        const a = this._area(i, j);
        const d = (a.x - wx) ** 2 + (a.z - wz) ** 2;
        if (d < best) (best = d), (b = a.biome);
      }
    }
    return b;
  }

  _compute(x, z) {
    if (this.groups) return this._compute6(x, z);
    const s = this.seed,
      S = this.scale;
    // Grenzen leicht verwirbeln, damit sie natürlich aussehen (große Biome: weitere, sanftere Buchten)
    const wq = 22 * Math.sqrt(S),
      wa = 20 * Math.sqrt(S);
    const wx = x + (noise2(x / wq, z / wq, s + 11) - 0.5) * wa;
    const wz = z + (noise2(x / wq, z / wq, s + 12) - 0.5) * wa;
    // Ebene rund um die Basis (Spawn) und das Start-Grundstück davor (x/z −32…31)
    const dz = z - 45;
    const d = Math.sqrt(x * x + dz * dz) + (noise2(x / 14, z / 14, s + 13) - 0.5) * 20;
    const ds = Math.sqrt(x * x + z * z) + (noise2(x / 14, z / 14, s + 14) - 0.5) * 16;
    const pl = this.planet;
    if (d < 55 || ds < 66) return BIOME_BY_ID[pl ? pl[0] : 'plains'].index;
    const t = stretch(fbm2(wx / (130 * S), wz / (130 * S), s + 101), 2.1);
    const h = stretch(fbm2(wx / (110 * S), wz / (110 * S), s + 202), 2.1);
    if (this.gen3) return this._compute3(x, z, t, h);
    // Andere Planeten: nur zwei Biome, nach Feuchtigkeit verteilt
    if (pl) return BIOME_BY_ID[pl[h < 0.55 ? 0 : 1]].index;
    return TABLE[Math.floor(t * 5)][Math.floor(h * 5)];
  }

  /** Neue Welten (gen 3): mehr Biome, Hochgebirge auf Bergen, Tafelland in heißen Canyons */
  _compute3(x, z, t, h) {
    const p3 = this.planet3;
    if (p3) {
      // zweite Achse unabhängig von der Feuchtigkeit, damit alle vier Biome vorkommen
      const row = p3[t < 0.5 ? 0 : 1];
      return BIOME_BY_ID[row[h < 0.55 ? 0 : 1]].index;
    }
    const ti = Math.floor(t * 5),
      hi = Math.floor(h * 5);
    const r = this.relief?.(x, z);
    if (r) {
      // Hochgebirge, außer in den eisigen Zonen (dort bleibt Schnee)
      if (r.mountain > 0.62 && ti > 0) return BIOME_BY_ID.alpine.index;
      // Tafelland: Canyons in heißen, trockenen Gegenden
      if (r.canyon > 0.35 && ti >= 3 && hi <= 2) return BIOME_BY_ID.badlands.index;
    }
    const id = TABLE3[ti][hi];
    // gen 4: Bambuswald teilt sich warme, feuchte Gegenden mit Tropenwald und Kirschhain
    if (this.gen4 && (id === TROPICAL || id === CHERRY) && noise2(x / (90 * this.scale), z / (90 * this.scale), this.seed + 404) > 0.5) return BIOME_BY_ID.bamboo_forest.index;
    return id;
  }

  /** Biom-Index an einer Blockposition */
  indexAt(x, z) {
    x = Math.floor(x);
    z = Math.floor(z);
    const tx = x >> 4,
      tz = z >> 4;
    const k = tx * 65536 + tz;
    let t = this.tiles.get(k);
    if (!t) {
      if (this.tiles.size > 20000) this.tiles.clear();
      t = new Uint8Array(256);
      for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) t[lx + lz * 16] = this._compute(tx * 16 + lx, tz * 16 + lz);
      this.tiles.set(k, t);
    }
    return t[(x & 15) + (z & 15) * 16];
  }

  /** Biom-Objekt an einer Blockposition */
  at(x, z) {
    return this.list[this.indexAt(x, z)];
  }
}
