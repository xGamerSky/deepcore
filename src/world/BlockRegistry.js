/**
 * Block- und Geologie-Registry.
 *
 * Jeder Block besitzt:
 *  - id        Material-ID (Uint8 im Chunk)
 *  - hp        Lebenspunkte (Abbauzeit = hp / Werkzeugkraft)
 *  - tier      benötigte Werkzeugstufe
 *  - value     Verkaufspreis pro Einheit (Credits)
 *  - drop      Ressourcen-Schlüssel, der beim Abbau entsteht
 *  - type      Materialtyp (soil, rock, ore, special)
 *  - tex       Beschreibung der prozeduralen Platzhalter-Textur
 *
 * Alles hier ist bewusst datengetrieben und kann erweitert/angepasst werden.
 */

// prettier-ignore
const DEFS = [
  // id, key,          name,               type,     hp,   tier, value, color,     pattern, extra
  [0,  'air',          'Luft',              'air',     0,    0,    0,     '#000000', null],
  [1,  'grass',        'Grasboden',         'soil',    0.6,  1,    1,     '#6db644', 'grass',   { drop: 'dirt' }],
  [2,  'dirt',         'Erde',              'soil',    0.8,  1,    1,     '#8a5a36', 'noise'],
  [3,  'sand',         'Sand',              'soil',    0.7,  1,    1,     '#e3c88a', 'noise',   { gravity: true }],
  [4,  'clay',         'Lehm',              'soil',    1.4,  1,    2,     '#b5683f', 'strata'],
  [5,  'limestone',    'Kalkstein',         'rock',    2.2,  2,    4,     '#d9d2bd', 'cracks'],
  [6,  'stone',        'Gestein',           'rock',    3.0,  2,    3,     '#8b8d92', 'cracks'],
  [7,  'coal',         'Kohle',             'ore',     3.2,  2,    10,    '#8b8d92', 'ore',     { spot: '#1d1d22' }],
  [8,  'copper',       'Kupfererz',         'ore',     4.0,  2,    22,    '#8b8d92', 'ore',     { spot: '#e07b39', metal: true }],
  [9,  'deepstone',    'Tiefengestein',     'rock',    9,    3,    6,     '#5f6470', 'cracks'],
  [10, 'iron',         'Eisenerz',          'ore',     11,   3,    40,    '#5f6470', 'ore',     { spot: '#c9a48a', metal: true }],
  [11, 'tin',          'Zinnerz',           'ore',     10,   3,    35,    '#5f6470', 'ore',     { spot: '#d8dde6', metal: true }],
  [12, 'granite',      'Granit',            'rock',    20,   4,    12,    '#9a7f7a', 'speckle', { spot: '#e9ddd6' }],
  [13, 'silver',       'Silbererz',         'ore',     26,   4,    110,   '#9a7f7a', 'ore',     { spot: '#f2f6ff', metal: true }],
  [14, 'gold',         'Golderz',           'ore',     30,   4,    220,   '#9a7f7a', 'ore',     { spot: '#ffd23f', metal: true }],
  [15, 'basalt',       'Basalt',            'rock',    45,   5,    25,    '#3b3d45', 'cracks'],
  [16, 'platinum',     'Platinerz',         'ore',     60,   5,    600,   '#3b3d45', 'ore',     { spot: '#c8f0ee', metal: true }],
  [17, 'titanium',     'Titanerz',          'ore',     100,  6,    900,   '#3b3d45', 'ore',     { spot: '#8ab4ff', metal: true }],
  [18, 'abyssite',     'Abyssit',           'rock',    95,   6,    60,    '#2b2238', 'speckle', { spot: '#5a3f7a' }],
  [19, 'uranium',      'Uranerz',           'ore',     130,  6,    2500,  '#2b2238', 'ore',     { spot: '#7dff5a', glow: true, core: 0.02 }],
  [20, 'rareearth',    'Seltene Erden',     'ore',     120,  6,    2000,  '#2b2238', 'ore',     { spot: '#ff6ad5', metal: true }],
  [21, 'xenostone',    'Xenogestein',       'rock',    210,  7,    150,   '#16323a', 'speckle', { spot: '#2ee6d6' }],
  [22, 'xenite',       'Xenit',             'ore',     300,  7,    9000,  '#16323a', 'ore',     { spot: '#b388ff', metal: true, core: 0.05 }],
  [23, 'corecrystal',  'Kernkristall',      'ore',     500,  8,    14000, '#16323a', 'crystal', { spot: '#5ef2ff', core: 0.15 }],
  [24, 'bedrock',      'Planetenkern',      'special', 0,    99,   0,     '#1a0f0a', 'cracks',  { unbreakable: true }],
  [25, 'border',       'Grundstücksgrenze', 'special', 0,    99,   0,     '#4a4f5a', 'brick',   { unbreakable: true }],
  [26, 'flint',        'Feuerstein',        'ore',     1.2,  1,    6,     '#8a5a36', 'ore',     { spot: '#3e4148' }],
  [27, 'quartz',       'Quarz',             'ore',     2.6,  2,    15,    '#b5683f', 'crystal', { spot: '#f4f1ff' }],
  // Fundstücke (Höhlen & Geheimnisse)
  [28, 'fossil',       'Fossil',            'ore',     2.5,  2,    45,    '#d9d2bd', 'fossil',  { spot: '#f7f2e4' }],
  [29, 'treasure',     'Schatztruhe',       'loot',    1.2,  1,    0,     '#8a5a2b', 'chest',   { spot: '#ffd23f', loot: true }],
  [30, 'duck',         'Quietscheentchen',  'loot',    0.4,  1,    1000,  '#ffd23f', 'duck',    { spot: '#ff8c1a' }],
  // Early Game & Flüssigkeits-Reaktionen
  [31, 'gravel',       'Kies',              'soil',    0.9,  1,    2,     '#8e8a85', 'gravel',  { gravity: true }],
  [32, 'amber',        'Bernstein',         'ore',     1.3,  1,    35,    '#8a5a36', 'amber',   { spot: '#ffa21f' }],
  [33, 'obsidian',     'Obsidian',          'rock',    40,   4,    30,    '#1b1528', 'obsidian',{ spot: '#5b3d8f' }],
  [34, 'cobble',       'Bruchstein',        'rock',    2.6,  2,    2,     '#7d7f85', 'cobble'],
  // Von Spielern gebaut (35–52 sind Flüssigkeiten)
  [53, 'chest',        'Kiste',             'soil',    1.0,  1,    0,     '#a0703c', 'chest',   { spot: '#c9ced6' }],
  // Förderbänder (Richtung im Block: n = +z, e = +x, s = −z, w = −x)
  [54, 'belt_n',       'Förderband',        'soil',    0.6,  1,    0,     '#2b2d33', 'belt',    { drop: 'belt' }],
  [55, 'belt_e',       'Förderband',        'soil',    0.6,  1,    0,     '#2b2d33', 'belt',    { drop: 'belt' }],
  [56, 'belt_s',       'Förderband',        'soil',    0.6,  1,    0,     '#2b2d33', 'belt',    { drop: 'belt' }],
  [57, 'belt_w',       'Förderband',        'soil',    0.6,  1,    0,     '#2b2d33', 'belt',    { drop: 'belt' }],
  [58, 'sorter',       'Erzsortierer',      'soil',    1.2,  1,    0,     '#5a6172', 'sorter'],
  // Ignis (Vulkanplanet)
  [59, 'ash',          'Asche',             'soil',    1.0,  1,    3,     '#4a4644', 'noise',   { gravity: true }],
  [60, 'scoria',       'Schlacke',          'rock',    6,    3,    8,     '#5b3a32', 'speckle', { spot: '#2a1a16' }],
  [61, 'sulfur',       'Schwefel',          'ore',     7,    3,    70,    '#5b3a32', 'ore',     { spot: '#e8e23a' }],
  [62, 'magmarock',    'Glutgestein',       'rock',    30,   4,    20,    '#6a2a1a', 'speckle', { spot: '#ff7a1a' }],
  [63, 'ruby',         'Rubin',             'ore',     34,   4,    520,   '#6a2a1a', 'crystal', { spot: '#ff2d55' }],
  [64, 'cobalt',       'Kobalterz',         'ore',     55,   5,    1100,  '#3b3d45', 'ore',     { spot: '#3d6bff', metal: true }],
  // Glacius (Eisplanet)
  [65, 'snow',         'Schnee',            'soil',    0.5,  1,    2,     '#eef3f8', 'noise'],
  [66, 'ice',          'Packeis',           'rock',    4,    2,    6,     '#a8d4f0', 'cracks'],
  [67, 'permafrost',   'Permafrost',        'rock',    12,   3,    10,    '#6d8597', 'speckle', { spot: '#dbe9f5' }],
  [68, 'frostcrystal', 'Frostkristall',     'ore',     14,   3,    160,   '#6d8597', 'crystal', { spot: '#8ff3ff' }],
  [69, 'lithium',      'Lithiumerz',        'ore',     28,   4,    380,   '#6d8597', 'ore',     { spot: '#f5a3ff', metal: true }],
  [70, 'sapphire',     'Saphir',            'ore',     65,   5,    1400,  '#3b3d45', 'crystal', { spot: '#2f6bff' }],
  // Nexaris (fremde Welt)
  [71, 'xenosoil',     'Xeno-Erde',         'soil',    2,    2,    6,     '#5d3f7a', 'noise'],
  [72, 'voidstone',    'Leerenstein',       'rock',    70,   5,    40,    '#1d1430', 'speckle', { spot: '#7b4dff' }],
  [73, 'nexium',       'Nexium',            'ore',     80,   5,    2600,  '#1d1430', 'ore',     { spot: '#39ffb0', metal: true, core: 0.01 }],
  [74, 'plasmaore',    'Plasmakristall',       'ore',     150,  6,    5200,  '#2b2238', 'crystal', { spot: '#ff4df0', glow: true, core: 0.03 }],
];

/**
 * Flüssigkeiten wie in Minecraft: Quelle (Level 0), fließend (Level 1–7) und fallend.
 * Wasser: 35 Quelle, 36–42 fließend, 43 fallend · Lava: 44 Quelle, 45–51 fließend, 52 fallend
 */
export const FLUID_TYPES = {
  water: { key: 'water', name: 'Wasser', base: 35, step: 1, tick: 0.25, color: '#2f6fd6' },
  lava: { key: 'lava', name: 'Lava', base: 44, step: 2, tick: 1.5, color: '#ff6a00' },
};
for (const f of Object.values(FLUID_TYPES)) {
  for (let l = 0; l <= 8; l++) {
    const name = l === 0 ? f.name + ' (Quelle)' : l === 8 ? f.name + ' (fallend)' : f.name;
    DEFS.push([f.base + l, l === 0 ? f.key : `${f.key}_${l}`, name, 'fluid', 0, 99, 0, f.color, f.key, { fluid: f.key, level: l, unbreakable: true }]);
  }
}

export const BLOCKS = [];
export const BLOCK_BY_KEY = {};
for (const [id, key, name, type, hp, tier, value, color, pattern, extra = {}] of DEFS) {
  const b = {
    id,
    key,
    name,
    type,
    hp,
    tier,
    value,
    color,
    pattern,
    drop: extra.drop || key,
    spot: extra.spot || null,
    metal: !!extra.metal,
    glow: !!extra.glow,
    /** Chance auf einen Energiekern beim Abbau */
    coreChance: extra.core || 0,
    unbreakable: !!extra.unbreakable,
    /** Schatztruhe: beim Öffnen zufällige Beute (HostManager) */
    loot: !!extra.loot,
    /** Flüssigkeit: 'water' | 'lava' (nicht fest, nicht abbaubar) */
    fluid: extra.fluid || null,
    /** 0 = Quelle, 1–7 = fließend, 8 = fallend */
    level: extra.level ?? 0,
    /** fällt wie in Minecraft, wenn darunter nichts Festes ist (Sand, Kies) */
    gravity: !!extra.gravity,
    solid: id !== 0 && !extra.fluid,
  };
  BLOCKS[id] = b;
  BLOCK_BY_KEY[key] = b;
}

export const AIR = 0;

/** Schnelle Nachschlagetabellen (Index = Block-ID) */
export const SOLID = new Uint8Array(256);
/** 0 = keine, 1 = Wasser, 2 = Lava */
export const FLUID = new Uint8Array(256);
/** Fluid-Level (0 Quelle … 7, 8 = fallend) */
export const FLUID_LEVEL = new Uint8Array(256);
/** 1 = fällt herunter (Sand, Kies) */
export const GRAVITY = new Uint8Array(256);
for (const b of BLOCKS) {
  GRAVITY[b.id] = b.gravity ? 1 : 0;
  SOLID[b.id] = b.solid ? 1 : 0;
  FLUID[b.id] = b.fluid === 'water' ? 1 : b.fluid === 'lava' ? 2 : 0;
  FLUID_LEVEL[b.id] = b.level;
}
export const fluidId = (type, level) => FLUID_TYPES[type].base + level;
export const isSolidId = (id) => SOLID[id] === 1;

/** Beute einer Schatztruhe */
export function lootItems(rand = Math.random) {
  const r = (a, b) => a + Math.floor(rand() * (b - a + 1));
  return { copper: r(3, 8), silver: r(1, 4), gold: r(1, 3), quartz: r(2, 6) };
}

/** Was ein abgebauter Block ergibt (ohne Ertrags-Upgrade) */
export function blockYield(b, rand = Math.random) {
  return b.loot ? lootItems(rand) : { [b.drop]: 1 };
}
export const B = Object.fromEntries(BLOCKS.map((b) => [b.key.toUpperCase(), b.id]));

/** Ressourcen = Drop-Schlüssel, inkl. Anzeigename und Wert */
export const RESOURCES = {};
for (const b of BLOCKS) {
  if (!b.solid || b.unbreakable || b.loot) continue;
  if (!RESOURCES[b.drop]) {
    const src = BLOCK_BY_KEY[b.drop] || b;
    RESOURCES[b.drop] = { key: b.drop, name: src.name.replace(/erz$/, ''), value: src.value, color: src.spot || src.color, metal: src.metal };
  }
}
// Gegenstände, die keine Blöcke sind (liegen im Rucksack wie Rohstoffe)
RESOURCES.ladder = { key: 'ladder', name: 'Leiter', value: 1, color: '#a0703c', item: true };
RESOURCES.torch = { key: 'torch', name: 'Fackel', value: 1, color: '#ffb347', item: true };
RESOURCES.dynamite = { key: 'dynamite', name: 'Dynamit', value: 5, color: '#e53935', item: true };
RESOURCES.chest = { key: 'chest', name: 'Kiste', value: 5, color: '#a0703c', item: true };
RESOURCES.belt = { key: 'belt', name: 'Förderband', value: 5, color: '#2b2d33', item: true };
RESOURCES.sorter = { key: 'sorter', name: 'Erzsortierer', value: 5, color: '#5a6172', item: true };
RESOURCES.akku = { key: 'akku', name: 'Akku (geladen)', value: 40, color: '#3dd66b', item: true };
RESOURCES.akku_leer = { key: 'akku_leer', name: 'Akku (leer)', value: 20, color: '#8b9099', item: true };

/** Filter des Erzsortierers: Schlüssel -> { name, test(resourceKey) } */
export const SORT_FILTERS = {
  ores: { name: 'Alle Erze & Funde', test: (k) => BLOCK_BY_KEY[k]?.type === 'ore' },
  metal: { name: 'Metallerze', test: (k) => !!RESOURCES[k]?.metal },
  bars: { name: 'Barren', test: (k) => !!RESOURCES[k]?.bar },
  valuable: { name: 'Wertvoll (ab 20 ¢)', test: (k) => (RESOURCES[k]?.value || 0) >= 20 },
  fuel: { name: 'Kohle', test: (k) => k === 'coal' },
  items: { name: 'Ausrüstung', test: (k) => !!RESOURCES[k]?.item },
};
/** Passt ein Item zum Filter? filter = Filter-Schlüssel oder 'res:<Ressource>' */
export function sortMatches(filter, key) {
  if (!filter) return false;
  if (filter.startsWith('res:')) return filter.slice(4) === key;
  return !!SORT_FILTERS[filter]?.test(key);
}

/** Förderband-Richtungen: Block-ID -> [dx, dz] und Richtung -> Block-ID */
export const BELT_DIR = [];
export const BELT_ID = { n: 54, e: 55, s: 56, w: 57 };
for (const [d, id] of Object.entries(BELT_ID)) BELT_DIR[id] = { n: [0, 1], e: [1, 0], s: [0, -1], w: [-1, 0] }[d];
export const isBelt = (id) => !!BELT_DIR[id];

/** Blöcke, die Spieler aus dem Rucksack wieder setzen können */
export function isPlaceable(key) {
  if (key === 'belt') return true;
  const b = BLOCK_BY_KEY[key];
  return !!b && b.solid && !b.unbreakable && b.type !== 'loot' && b.type !== 'special';
}
// Barren aus dem Schmelzofen (Rohstoffe, die nicht abgebaut, sondern hergestellt werden)
// Wert ≈ 1,4 × (Erze + Kohle) – Schmelzen lohnt sich also gegenüber dem Rohverkauf.
const coalV = RESOURCES.coal.value;
export const BARS = [
  { key: 'copper_bar', name: 'Kupferbarren', color: '#e8894a', in: { copper: 2, coal: 1 }, out: 1 },
  { key: 'tin_bar', name: 'Zinnbarren', color: '#dfe5ee', in: { tin: 2, coal: 1 }, out: 1 },
  { key: 'iron_bar', name: 'Eisenbarren', color: '#c9ccd2', in: { iron: 2, coal: 1 }, out: 1 },
  { key: 'bronze_bar', name: 'Bronzebarren', color: '#c98a3a', in: { copper: 3, tin: 1, coal: 1 }, out: 2 },
  { key: 'silver_bar', name: 'Silberbarren', color: '#f2f6ff', in: { silver: 2, coal: 1 }, out: 1 },
  { key: 'gold_bar', name: 'Goldbarren', color: '#ffd23f', in: { gold: 2, coal: 1 }, out: 1 },
  { key: 'platinum_bar', name: 'Platinbarren', color: '#c8f0ee', in: { platinum: 2, coal: 2 }, out: 1 },
  { key: 'titanium_bar', name: 'Titanbarren', color: '#8ab4ff', in: { titanium: 2, coal: 2 }, out: 1 },
];
for (const b of BARS) {
  const inV = Object.entries(b.in).reduce((s, [k, n]) => s + (RESOURCES[k]?.value || (k === 'coal' ? coalV : 0)) * n, 0);
  RESOURCES[b.key] = { key: b.key, name: b.name, value: Math.round((inV * 1.4) / b.out), color: b.color, bar: true };
}
// Nicht verkaufbare Sonderressource (gemeinsam): Energiekerne werden separat geführt
export const resourceName = (k) => RESOURCES[k]?.name || k;
export const resourceValue = (k) => RESOURCES[k]?.value || 0;
export const resourceColor = (k) => RESOURCES[k]?.color || '#888';

/**
 * Geologische Schichten von Terra.
 * from/to: Tiefe in Metern (1 Block = 1 m). base: Grundgestein.
 * alt: [Material, Anteil] alternative Grundmaterialien (Taschen).
 * ores: [Material, Schwellwert] – je höher, desto seltener (Noise-Adern).
 */
export const TERRA_LAYERS = [
  { from: 0, to: 10, name: 'Oberboden', base: 'dirt', alt: [['sand', 0.3], ['gravel', 0.22]], ores: [['flint', 0.8], ['amber', 0.86]] },
  { from: 10, to: 50, name: 'Lehm & Kalkstein', base: 'clay', alt: [['limestone', 0.45], ['gravel', 0.12]], ores: [['quartz', 0.81], ['amber', 0.875]] },
  { from: 50, to: 150, name: 'Kohle- & Kupferschicht', base: 'stone', alt: [], ores: [['coal', 0.75], ['copper', 0.79]] },
  { from: 150, to: 300, name: 'Eisen- & Zinnschicht', base: 'deepstone', alt: [], ores: [['iron', 0.77], ['tin', 0.8]] },
  { from: 300, to: 600, name: 'Edelmetallschicht', base: 'granite', alt: [], ores: [['silver', 0.79], ['gold', 0.82]] },
  { from: 600, to: 1000, name: 'Basaltmantel', base: 'basalt', alt: [], ores: [['platinum', 0.8], ['titanium', 0.82]] },
  { from: 1000, to: 2500, name: 'Abyssische Kruste', base: 'abyssite', alt: [], ores: [['uranium', 0.82], ['rareearth', 0.81]] },
  { from: 2500, to: 3000, name: 'Xeno-Kern', base: 'xenostone', alt: [], ores: [['xenite', 0.81], ['corecrystal', 0.84]] },
];

export function layerAtDepth(depth, layers = TERRA_LAYERS) {
  if (depth < 0) return { name: 'Oberfläche' };
  for (const l of layers) if (depth < l.to) return l;
  return { name: 'Planetenkern' };
}
