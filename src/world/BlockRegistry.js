/**
 * Block- und Geologie-Registry.
 *
 * Jeder Block besitzt:
 *  - id        Material-ID (Uint16 im Chunk)
 *  - hp        Lebenspunkte (Abbauzeit = hp / Werkzeugkraft)
 *  - tier      benötigte Werkzeugstufe
 *  - value     Verkaufspreis pro Einheit (Credits)
 *  - drop      Ressourcen-Schlüssel, der beim Abbau entsteht
 *  - type      Materialtyp (soil, rock, ore, special)
 *  - tex       Beschreibung der prozeduralen Platzhalter-Textur
 *
 * Alles hier ist bewusst datengetrieben und kann erweitert/angepasst werden.
 */
import { PARTS, PART_PLACE, PART_SAWS, PART_MASONRY, SIDES, FAST_BELTS, BELT_SPEEDS } from './BuildParts.js';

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
  [69, 'lithium',      'Lithiumerz',        'ore',     28,   4,    3400,  '#6d8597', 'ore',     { spot: '#f5a3ff', metal: true }],
  [70, 'sapphire',     'Saphir',            'ore',     65,   5,    1400,  '#3b3d45', 'crystal', { spot: '#2f6bff' }],
  // Nexaris (fremde Welt)
  [71, 'xenosoil',     'Xeno-Erde',         'soil',    2,    2,    6,     '#5d3f7a', 'noise'],
  [72, 'voidstone',    'Leerenstein',       'rock',    70,   5,    40,    '#1d1430', 'speckle', { spot: '#7b4dff' }],
  [73, 'nexium',       'Nexium',            'ore',     80,   5,    2600,  '#1d1430', 'ore',     { spot: '#39ffb0', metal: true, core: 0.01 }],
  // Kiste mit anderer Blickrichtung (53 = Schloss nach −z)
  [118, 'chest_n',     'Kiste',             'soil',    1.0,  1,    0,     '#a0703c', 'chest',   { spot: '#c9ced6', drop: 'chest' }],
  [119, 'chest_e',     'Kiste',             'soil',    1.0,  1,    0,     '#a0703c', 'chest',   { spot: '#c9ced6', drop: 'chest' }],
  [120, 'chest_w',     'Kiste',             'soil',    1.0,  1,    0,     '#a0703c', 'chest',   { spot: '#c9ced6', drop: 'chest' }],
  // Böden und Gestein der neuen Biome (seit 0.9)
  [121, 'scree',       'Geröllboden',       'soil',    1.0,  1,    2,     '#7a6a55', 'gravel'],
  [122, 'sandstone',   'Sandstein',         'rock',    1.8,  2,    3,     '#d9a066', 'strata'],
  [123, 'mycel',       'Myzelboden',        'soil',    1.6,  2,    5,     '#6a3f8f', 'noise'],
  // Tiefe Schichten von Terra (2.500–25.000 m, seit 0.10)
  [127, 'gneiss',      'Gneis',             'rock',    300,  8,    180,   '#8a8a8a', 'strata'],
  [128, 'pegmatite',   'Pegmatit',          'rock',    600,  9,    260,   '#d9a5a0', 'speckle', { spot: '#2a2a2a' }],
  [129, 'granulite',   'Granulit',          'rock',    1100, 10,   360,   '#55504e', 'speckle', { spot: '#b8542e' }],
  [130, 'blueground',  'Blaugrund',         'rock',    1900, 11,   480,   '#3f5a5c', 'cracks'],
  [131, 'peridotite',  'Peridotit',         'rock',    3200, 12,   640,   '#6b7a2e', 'speckle', { spot: '#3e4a1a' }],
  [132, 'eclogite',    'Eklogit',           'rock',    5200, 13,   820,   '#6e7a6e', 'speckle', { spot: '#8c1f2e' }],
  [133, 'glowrock',    'Glutfels',          'rock',    8500, 14,   1050,  '#2a2422', 'cracks',  { spot: '#ff7a1a' }],
  [135, 'marble',      'Marmor',            'rock',    260,  8,    220,   '#e6e2da', 'cracks'],
  [134, 'xenocore',    'Xeno-Kerngestein',  'rock',    9000, 14,   1200,  '#10282e', 'speckle', { spot: '#2ee6d6' }],
  [136, 'wolfram',     'Wolframerz',        'ore',     340,  8,    3000,  '#8a8a8a', 'ore',     { spot: '#4a4f58', metal: true }],
  [137, 'graphite',    'Graphit',           'ore',     320,  8,    2600,  '#8a8a8a', 'ore',     { spot: '#1c1c20' }],
  [138, 'emerald',     'Smaragd',           'ore',     650,  9,    4200,  '#d9a5a0', 'crystal', { spot: '#2ecc71' }],
  [139, 'tantalum',    'Tantalerz',         'ore',     680,  9,    3800,  '#d9a5a0', 'ore',     { spot: '#7f93a8', metal: true }],
  [140, 'nickel',      'Nickelerz',         'ore',     1200, 10,   4800,  '#55504e', 'ore',     { spot: '#cfc79a', metal: true }],
  [141, 'molybdenum',  'Molybdänerz',       'ore',     1250, 10,   5200,  '#55504e', 'ore',     { spot: '#9fb2c8', metal: true }],
  [142, 'diamond',     'Diamant',           'ore',     2100, 11,   7000,  '#3f5a5c', 'crystal', { spot: '#e8f8ff', core: 0.03 }],
  [143, 'chromite',    'Chromit',           'ore',     3400, 12,   7200,  '#6b7a2e', 'ore',     { spot: '#3a332e', metal: true }],
  [144, 'peridot',     'Peridot',           'ore',     3300, 12,   7400,  '#6b7a2e', 'crystal', { spot: '#b5d33a' }],
  [145, 'garnet',      'Granat',            'ore',     5400, 13,   7600,  '#6e7a6e', 'crystal', { spot: '#9c1b2e' }],
  [146, 'rutile',      'Rutil',             'ore',     5600, 13,   8200,  '#6e7a6e', 'crystal', { spot: '#e0a83a' }],
  [147, 'iridium',     'Iridiumerz',        'ore',     8800, 14,   10500, '#2a2422', 'ore',     { spot: '#e8ecf2', metal: true, core: 0.06 }],
  [148, 'osmium',      'Osmiumerz',         'ore',     9200, 14,   12000, '#2a2422', 'ore',     { spot: '#8aa6c8', metal: true, core: 0.08 }],
  // Bauen (seit 0.10): Bretter aus der Kreissäge, Ziegel vom Steinmetz, Glas aus dem Schmelzofen
  [149, 'planks',      'Helle Bretter',     'wood',    1.5,  1,    3,     '#c08a4e', 'decor',   { decor: 'planks' }],
  [150, 'planks_dark', 'Dunkle Bretter',    'wood',    1.5,  1,    3,     '#7a4a2a', 'decor',   { decor: 'planks_dark' }],
  [151, 'stonebrick',  'Steinziegel',       'rock',    3.0,  2,    4,     '#8b8d92', 'decor',   { decor: 'stonebrick' }],
  [152, 'glass',       'Glas',              'rock',    0.6,  1,    6,     '#bfe6f5', null,      { see: 'glass_clear' }],
  [229, 'limebrick',   'Kalksteinziegel',   'rock',    2.4,  2,    5,     '#d9d2bd', 'brick'],
  [230, 'granitebrick','Granitziegel',      'rock',    6.0,  2,    15,    '#9a7f7a', 'brick'],
  // Farbglas (seit 0.10): Glas mit einem Erz als Farbstoff, ebenfalls aus dem Schmelzofen
  [207, 'glass_red',    'Rotes Glas',        'rock',    0.6,  1,    8,     '#d8433a', null,      { see: 'glass_red' }],
  [208, 'glass_yellow', 'Gelbes Glas',       'rock',    0.6,  1,    8,     '#f2c53a', null,      { see: 'glass_yellow' }],
  [209, 'glass_green',  'Grünes Glas',       'rock',    0.6,  1,    8,     '#4fae4a', null,      { see: 'glass_green' }],
  [210, 'glass_cyan',   'Türkises Glas',     'rock',    0.6,  1,    8,     '#3ac2c0', null,      { see: 'glass_cyan' }],
  [211, 'glass_blue',   'Blaues Glas',       'rock',    0.6,  1,    8,     '#3a6ee0', null,      { see: 'glass_blue' }],
  [212, 'glass_purple', 'Violettes Glas',    'rock',    0.6,  1,    8,     '#9a4fd0', null,      { see: 'glass_purple' }],
  [213, 'glass_white',  'Milchglas',         'rock',    0.6,  1,    8,     '#eef2f5', null,      { see: 'glass_white' }],
  [214, 'glass_smoke',  'Rauchglas',         'rock',    0.6,  1,    8,     '#4a4e56', null,      { see: 'glass_smoke' }],
  // Tiefe Schichten von Ignis, Glacius und Nexaris (2.500–24.000 m, seit 0.10)
  [182, 'tuff',        'Tuffstein',         'rock',    320,  8,    190,   '#cdbb9c', 'speckle', { spot: '#8f7f66' }],
  [183, 'saltrock',    'Salzgestein',       'rock',    1100, 10,   360,   '#d9826e', 'strata'],
  [184, 'magmatite',   'Magmatit',          'rock',    1150, 10,   380,   '#2e2222', 'speckle', { spot: '#8c2a22' }],
  [185, 'embermantle', 'Glutmantel',        'rock',    3300, 12,   660,   '#3a2a22', 'speckle', { spot: '#ff8a3a' }],
  [186, 'plasmarock',  'Plasmagestein',     'rock',    8600, 14,   1080,  '#2c2830', 'cracks',  { spot: '#ff4df0' }],
  [187, 'blueice',     'Blaueis',           'rock',    300,  8,    180,   '#3a6ab8', 'cracks'],
  [188, 'cryoslate',   'Kryo-Schiefer',     'rock',    1900, 11,   480,   '#5a6a7e', 'strata'],
  [189, 'hpice',       'Hochdruckeis',      'rock',    8400, 14,   1040,  '#9fe0e0', 'cracks'],
  [190, 'lumenrock',   'Leuchtkristallgestein', 'rock', 320, 8,    200,   '#3a3048', 'speckle', { spot: '#2ee6d6' }],
  [191, 'mycelrock',   'Myzelgestein',      'rock',    1150, 10,   380,   '#5a3f4f', 'noise'],
  [192, 'resonite',    'Resonanzstein',     'rock',    3300, 12,   660,   '#d8cfe8', 'strata'],
  [193, 'fireopal',    'Feueropal',         'ore',     340,  8,    3400,  '#cdbb9c', 'crystal', { spot: '#ff7a1a' }],
  [194, 'manganese',   'Manganerz',         'ore',     1200, 10,   5000,  '#2e2222', 'ore',     { spot: '#5a3a6a', metal: true }],
  [195, 'methane',     'Methanhydrat',      'ore',     320,  8,    3000,  '#3a6ab8', 'crystal', { spot: '#eef8ff', glow: true }],
  [196, 'potash',      'Kalisalz',          'ore',     1150, 10,   4600,  '#d9826e', 'crystal', { spot: '#ff9aa8' }],
  [197, 'borax',       'Borax',             'ore',     1180, 10,   4900,  '#d9826e', 'crystal', { spot: '#f4f4f0' }],
  [198, 'aquamarine',  'Aquamarin',         'ore',     2000, 11,   7000,  '#5a6a7e', 'crystal', { spot: '#7fd8ff' }],
  [199, 'glowcrystal', 'Leuchtkristall',    'ore',     340,  8,    3600,  '#3a3048', 'crystal', { spot: '#2ee6d6', glow: true }],
  [200, 'sporecap',    'Sporenkapsel',      'ore',     1200, 10,   5200,  '#5a3f4f', 'crystal', { spot: '#a04ad8' }],
  [201, 'resocrystal', 'Resonanzkristall',  'ore',     3400, 12,   7400,  '#d8cfe8', 'crystal', { spot: '#b388ff' }],
  [202, 'meteoriron',  'Meteoreisen',       'ore',     3300, 12,   6800,  '#d8cfe8', 'ore',     { spot: '#6a6e78', metal: true }],
  [203, 'plasmavein',  'Plasmaader',        'ore',     9000, 14,   11500, '#2c2830', 'crystal', { spot: '#ff4df0', glow: true }],
  [74, 'plasmaore',    'Plasmakristall',       'ore',     150,  6,    5200,  '#2b2238', 'crystal', { spot: '#ff4df0', glow: true, core: 0.03 }],
];

/**
 * Bäume aus echten Blöcken (seit 0.6): Stämme (Holz, Typ 'wood') und Laub der 18 Baumarten.
 * Texturen stehen bei den Deko-Blöcken (DecorIds), damit Wald und Umland gleich aussehen.
 * [id, key, name, Deko-Schlüssel (für die Texturen), Typ, hp, Wert, Farbe]
 */
// prettier-ignore
export const TREE_BLOCKS = [
  [75, 'oak_log',          'Eichenholz',          'log',              'wood',   2.0, 2, '#6b4a2b'],
  [76, 'birch_log',        'Birkenholz',          'birch_log',        'wood',   2.0, 2, '#d9d4c7'],
  [77, 'aspen_log',        'Espenholz',           'aspen_log',        'wood',   2.0, 2, '#c9ccbd'],
  [78, 'acacia_log',       'Akazienholz',         'acacia_log',       'wood',   2.0, 3, '#c66a2e'],
  [79, 'baobab_log',       'Affenbrotholz',       'baobab_log',       'wood',   2.4, 3, '#b59a78'],
  [80, 'cherry_log',       'Kirschholz',          'cherry_log',       'wood',   2.0, 4, '#c98f86'],
  [81, 'dark_oak_log',     'Dunkeleichenholz',    'dark_oak_log',     'wood',   2.4, 3, '#6e4c2c'],
  [82, 'dead_log',         'Totholz',             'dead_log',         'wood',   1.4, 1, '#a39a8c'],
  [83, 'mangrove_log',     'Mangrovenholz',       'mangrove_log',     'wood',   2.0, 3, '#a2483a'],
  [84, 'palm_log',         'Palmenholz',          'palm_log',         'wood',   1.8, 3, '#c4a774'],
  [85, 'redwood_log',      'Mammutholz',          'redwood_log',      'wood',   2.8, 4, '#b0603e'],
  [86, 'willow_log',       'Weidenholz',          'willow_log',       'wood',   1.8, 2, '#9c8a5e'],
  [87, 'leaves',           'Eichenlaub',          'leaves',           'leaves', 0.3, 0, '#3f8f3a'],
  [88, 'leaves_birch',     'Birkenlaub',          'leaves_birch',     'leaves', 0.3, 0, '#7cbc52'],
  [89, 'leaves_pine',      'Fichtennadeln',       'leaves_pine',      'leaves', 0.3, 0, '#2f5d3e'],
  [90, 'leaves_pine_snow', 'Verschneite Nadeln',  'leaves_pine_snow', 'leaves', 0.3, 0, '#eef3f8'],
  [91, 'leaves_cherry',    'Kirschblüten',        'leaves_cherry',    'leaves', 0.3, 0, '#e98fb8'],
  [92, 'leaves_maple',     'Ahornlaub',           'leaves_maple',     'leaves', 0.3, 0, '#d8642a'],
  [93, 'leaves_willow',    'Weidenlaub',          'leaves_willow',    'leaves', 0.3, 0, '#7fae4a'],
  [94, 'leaves_palm',      'Palmwedel',           'leaves_palm',      'leaves', 0.3, 0, '#4fa83a'],
  [95, 'leaves_acacia',    'Akazienlaub',         'leaves_acacia',    'leaves', 0.3, 0, '#7d9a32'],
  [96, 'leaves_dark_oak',  'Dunkeleichenlaub',    'leaves_dark_oak',  'leaves', 0.3, 0, '#2f6a26'],
  [97, 'leaves_redwood',   'Mammutnadeln',        'leaves_redwood',   'leaves', 0.3, 0, '#2f5d3e'],
  [98, 'leaves_mangrove',  'Mangrovenlaub',       'leaves_mangrove',  'leaves', 0.3, 0, '#4d8c34'],
  [99, 'leaves_cypress',   'Zypressenlaub',       'leaves_cypress',   'leaves', 0.3, 0, '#2c5a4a'],
  [100, 'leaves_baobab',   'Affenbrotlaub',       'leaves_baobab',    'leaves', 0.3, 0, '#8aa83e'],
  [101, 'leaves_larch',    'Lärchennadeln',       'leaves_larch',     'leaves', 0.3, 0, '#e0b43a'],
  [102, 'leaves_jacaranda','Jacarandablüten',     'leaves_jacaranda', 'leaves', 0.3, 0, '#9a6ad0'],
  [103, 'leaves_apple',    'Apfelbaumlaub',       'leaves_apple',     'leaves', 0.3, 0, '#4a9a3a'],
  [104, 'leaves_aspen',    'Espenlaub',           'leaves_aspen',     'leaves', 0.3, 0, '#e8d04a'],
  [105, 'cactus',          'Kaktus',              'cactus',           'plant',  0.6, 1, '#4f8a32'],
  // Bambuswald (seit 0.10, nur neue Welten)
  [204, 'bamboo',          'Bambus',              'bamboo',           'wood',   1.2, 2, '#8fbf4a'],
  [205, 'leaves_bamboo',   'Bambuslaub',          'leaves_bamboo',    'leaves', 0.3, 0, '#6fb84a'],
  // Neue Baumarten (seit 0.10, nur neue Welten)
  [225, 'leaves_olive',    'Olivenlaub',          'leaves_olive',     'leaves', 0.3, 0, '#8a9e76'],
  [226, 'leaves_magnolia', 'Magnolienblüten',     'leaves_magnolia',  'leaves', 0.3, 0, '#f2cfe0'],
  [227, 'leaves_fir',      'Tannennadeln',        'leaves_fir',       'leaves', 0.3, 0, '#245a3c'],
  [228, 'leaves_eucalyptus','Eukalyptuslaub',     'leaves_eucalyptus','leaves', 0.3, 0, '#7aa58e'],
];
/**
 * Bauteile mit eigener Form (seit 0.10): Treppen, Türen, Setzling.
 * Richtung n/e/s/w = Blickrichtung beim Setzen (n = +z). Treppen steigen in Blickrichtung an,
 * Türen sitzen an der Seite zum Spieler und schwenken um die linke Kante auf.
 */
const DIRS = ['n', 'e', 's', 'w'];
const STAIR_MATS = [
  ['planks', 'Helle Holztreppe', 'wood', 1.5, 3, '#c08a4e'],
  ['planks_dark', 'Dunkle Holztreppe', 'wood', 1.5, 3, '#7a4a2a'],
  ['stonebrick', 'Steintreppe', 'rock', 3.0, 4, '#8b8d92'],
];
let shapeId = 153;
for (const [mat, name, type, hp, value, color] of STAIR_MATS)
  for (const dir of DIRS) DEFS.push([shapeId++, `stairs_${mat}_${dir}`, name, type, hp, type === 'rock' ? 2 : 1, value, color, 'decor', { decor: mat, shape: 'stair', dir, drop: `stairs_${mat}` }]);
for (const dir of DIRS)
  for (const [top, open] of [[0, 0], [0, 1], [1, 0], [1, 1]])
    DEFS.push([shapeId++, `door${top ? '_top' : ''}_${dir}${open ? '_open' : ''}`, 'Holztür', 'wood', 1.5, 1, 8, '#7a4a2a', 'decor', { decor: 'planks_dark', shape: 'door', dir, open, top, drop: 'door' }]);
DEFS.push([shapeId++, 'sapling', 'Setzling', 'plant', 0.2, 1, 1, '#4f9a3a', 'decor', { decor: 'leaves', shape: 'sapling', drop: 'sapling' }]);

/**
 * Pflanzen (seit 0.10, nur neue Welten): kleine Teilblöcke ohne Kollision.
 * a = Kachel + Farbe für Teil 0 (Blüte, Halme), b = für Teil 1 (Stiel, Blätter),
 * Quader [x0,y0,z0,x1,y1,z1,Teil] wie bei SHAPE_BOXES.
 */
const STEM = 0.04;
const stem = (x, z, h) => [x - STEM, 0, z - STEM, x + STEM, h, z + STEM, 1];
// prettier-ignore
export const PLANTS = [
  [215, 'tallgrass', 'Hohes Gras', '#6fae3e', 'none', ['leaf', '#6aa83c'], ['leaf', '#5b9634'], [
    [0.18, 0, 0.30, 0.26, 0.62, 0.38], [0.44, 0, 0.14, 0.52, 0.86, 0.22], [0.66, 0, 0.56, 0.74, 0.58, 0.64],
    [0.34, 0, 0.64, 0.42, 0.76, 0.72], [0.72, 0, 0.20, 0.80, 0.48, 0.28], [0.52, 0, 0.42, 0.58, 0.68, 0.48]]],
  [216, 'fern', 'Farn', '#3f8a3a', 'fern', ['leaf', '#3f8f3a'], ['leaf', '#2f6f2c'], [
    stem(0.5, 0.5, 0.34), [0.08, 0.22, 0.43, 0.92, 0.3, 0.57], [0.43, 0.26, 0.08, 0.57, 0.34, 0.92],
    [0.2, 0.36, 0.2, 0.8, 0.42, 0.8]]],
  [217, 'poppy', 'Mohnblume', '#d8322a', 'poppy', ['blossom', '#e0382c'], ['leaf', '#4f8a32'], [
    stem(0.5, 0.5, 0.56), [0.26, 0.14, 0.46, 0.46, 0.2, 0.54, 1], [0.37, 0.52, 0.37, 0.63, 0.66, 0.63]]],
  [218, 'cornflower', 'Kornblume', '#4a6ee0', 'cornflower', ['blossom', '#4f74e8'], ['leaf', '#4f8a32'], [
    stem(0.5, 0.5, 0.6), [0.54, 0.22, 0.46, 0.72, 0.28, 0.54, 1], [0.39, 0.58, 0.39, 0.61, 0.72, 0.61]]],
  [219, 'daisy', 'Margerite', '#f2f0e4', 'daisy', ['blossom', '#f4f1e6'], ['leaf', '#4f8a32'], [
    stem(0.5, 0.5, 0.5), [0.3, 0.16, 0.46, 0.46, 0.22, 0.54, 1], [0.32, 0.5, 0.32, 0.68, 0.57, 0.68]]],
  [220, 'lavender', 'Lavendel', '#8a62c8', 'lavender', ['blossom', '#9268d4'], ['leaf', '#7a9a6a'], [
    stem(0.32, 0.4, 0.42), stem(0.6, 0.3, 0.5), stem(0.5, 0.66, 0.38), [0.24, 0, 0.24, 0.76, 0.16, 0.76, 1],
    [0.28, 0.42, 0.36, 0.36, 0.74, 0.44], [0.56, 0.5, 0.26, 0.64, 0.86, 0.34], [0.46, 0.38, 0.62, 0.54, 0.66, 0.7]]],
  [221, 'sunflower', 'Sonnenblume', '#f2c21a', 'sunflower', ['blossom', '#f4c414'], ['leaf', '#4a8a2c'], [
    [0.44, 0, 0.44, 0.56, 0.74, 0.56, 1], [0.2, 0.34, 0.44, 0.44, 0.4, 0.56, 1], [0.56, 0.5, 0.44, 0.8, 0.56, 0.56, 1],
    [0.22, 0.68, 0.36, 0.78, 1, 0.44]]],
  [222, 'reed', 'Schilf', '#7a8a4a', 'reed', ['leaf', '#6b4a2b'], ['leaf', '#7f9a4a'], [
    stem(0.3, 0.34, 0.94), stem(0.62, 0.28, 0.82), stem(0.48, 0.68, 0.98), stem(0.74, 0.6, 0.7),
    [0.26, 0.66, 0.3, 0.34, 0.86, 0.38], [0.44, 0.72, 0.64, 0.52, 0.92, 0.72]]],
  [223, 'mushroom_red', 'Fliegenpilz', '#d42a2a', 'mushroom_red', ['blossom', '#d8281f'], ['wool_white', '#e8e2d4'], [
    [0.42, 0, 0.42, 0.58, 0.3, 0.58, 1], [0.26, 0.28, 0.26, 0.74, 0.42, 0.74], [0.32, 0.42, 0.32, 0.68, 0.48, 0.68]]],
  [224, 'deadbush', 'Trockenbusch', '#8a6a42', 'none', ['dead_log_side', '#9a7a52'], ['dead_log_side', '#7a5a38'], [
    stem(0.5, 0.5, 0.3), [0.2, 0.26, 0.46, 0.8, 0.32, 0.54], [0.46, 0.4, 0.18, 0.54, 0.46, 0.82],
    [0.16, 0.32, 0.46, 0.22, 0.62, 0.54], [0.78, 0.32, 0.46, 0.84, 0.54, 0.54], [0.46, 0.46, 0.14, 0.54, 0.7, 0.2]]],
];
export const PLANT_SPEC = {};
for (const [id, key, name, color, drop, a, b, boxes] of PLANTS) {
  PLANT_SPEC[key] = { a, b, boxes: boxes.map((q) => (q.length < 7 ? [...q, 0] : q)) };
  DEFS.push([id, key, name, 'plant', 0.1, 1, 1, color, 'decor', { shape: 'plant', drop }]);
}

for (const [id, key, name, decor, type, hp, value, color] of TREE_BLOCKS)
  DEFS.push([id, key, name, type, hp, 1, value, color, 'decor', { decor, drop: type === 'leaves' ? 'none' : key }]);

/** Gras in der Farbe des Bioms (wie die Gras-Einfärbung in Minecraft); Schnee & Wüste nutzen Schnee bzw. Sand */
// prettier-ignore
export const BIOME_GRASS = [
  [106, 'forest', '#5fa83e'], [107, 'birch_forest', '#7cbc52'], [108, 'autumn_forest', '#a6a648'],
  [109, 'dark_forest', '#4c8a2e'], [110, 'cherry_grove', '#86c95a'], [111, 'taiga', '#5d8f52'],
  [112, 'redwood_forest', '#6b8a45'], [113, 'savanna', '#b1ad55'], [114, 'mediterranean', '#93b356'],
  [115, 'tropical', '#4fbf38'], [116, 'swamp', '#5a7a3c'], [117, 'mangrove_swamp', '#557f3a'],
  [124, 'tundra', '#8a9560'], [125, 'alpine', '#5e9460'], [126, 'flower_meadow', '#79c84c'],
  [206, 'bamboo_forest', '#6fae3e'],
];
for (const [id, biome, color] of BIOME_GRASS) DEFS.push([id, 'grass_' + biome, 'Grasboden', 'soil', 0.6, 1, 1, color, 'grass', { drop: 'dirt' }]);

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

/**
 * Rohstoffe, die es nur auf den anderen Planeten gibt: Verkaufswert nach Härte der Schicht, in der sie
 * zuerst vorkommen. Je Stufe 6 % mehr, so wie auch die Beschichtungen teurer werden – jede neue Schicht lohnt sich.
 * (Schnee und Packeis fehlen bewusst: Die gibt es auch in den kalten Biomen auf Terra.)
 */
// prettier-ignore
const PLANET_ROCK = { ash: 16, scoria: 17, magmarock: 18, tuff: 21, magmatite: 22, embermantle: 23, permafrost: 28, blueice: 31, saltrock: 32,
  cryoslate: 33, hpice: 35, xenosoil: 37, voidstone: 38, lumenrock: 40, mycelrock: 41, resonite: 42, plasmarock: 43,
  rimmoss: 45, rimearth: 45, rimstone: 46, rootrock: 47, mistrock: 48, cupstone: 49, stillrock: 50, bellrock: 51, starrock: 52 };
// prettier-ignore
const PLANET_ORE = { sulfur: 16, ruby: 18, cobalt: 19, fireopal: 21, manganese: 22, frostcrystal: 27, sapphire: 29, methane: 31, potash: 32, borax: 32,
  aquamarine: 33, nexium: 37, plasmaore: 39, glowcrystal: 40, sporecap: 41, resocrystal: 42, meteoriron: 42, plasmavein: 43,
  sunstone: 46, rootamber: 47, verdelite: 47, mistpearl: 48, kunzite: 49, larimar: 50, bellore: 51, starshard: 52, nightopal: 52 };
const byHardness = (start, hard) => Number((start * Math.pow(1.06, hard - 15)).toPrecision(2));
const planetValue = (key) => (PLANET_ROCK[key] ? byHardness(1200, PLANET_ROCK[key]) : PLANET_ORE[key] ? byHardness(13000, PLANET_ORE[key]) : 0);

DEFS.push(...PARTS);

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
    value: planetValue(key) || value,
    color,
    pattern,
    /** 'none' = ergibt nichts (Laub) */
    drop: extra.drop || key,
    /** Deko-Textur (Stämme & Laub): Schlüssel aus DecorIds */
    decor: extra.decor || null,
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
    /** durchsichtig (Glas): eigene Kachel mit Alphakanal, verdeckt Nachbarflächen nicht */
    see: extra.see || null,
    /** eigene Form: 'stair' | 'door' | 'sapling' | 'plant' | 'slab' | 'fence' | 'window' | 'sign' | 'furniture' (Richtung dir, Tür offen/oben) */
    shape: extra.shape || null,
    dir: extra.dir || null,
    open: !!extra.open,
    top: !!extra.top,
    /** Bauteil (BuildParts.js): Kacheln je Teil, Quader, Verbindung mit Nachbarn (Zaun, Rohr) */
    tiles: extra.tiles || null,
    boxes: extra.boxes || null,
    hit: extra.hit || null,
    join: extra.join || null,
    mask: extra.mask || 0,
    /** Halbstufe: voller Block, der aus zwei Stufen entsteht */
    full: extra.full || null,
    /** Feldfrucht: Sorte und Wachstumsstufe (Nature.js) */
    crop: extra.crop || null,
    stage: extra.stage || 0,
    solid: id !== 0 && !extra.fluid,
  };
  BLOCKS[id] = b;
  BLOCK_BY_KEY[key] = b;
}

export const AIR = 0;

/** Platz für Block-IDs (seit 0.10.10 zwei Byte pro Block statt einem) */
export const MAX_BLOCK_IDS = 1024;
/** Schnelle Nachschlagetabellen (Index = Block-ID) */
export const SOLID = new Uint8Array(MAX_BLOCK_IDS);
/** 0 = keine, 1 = Wasser, 2 = Lava */
export const FLUID = new Uint8Array(MAX_BLOCK_IDS);
/** Fluid-Level (0 Quelle … 7, 8 = fallend) */
export const FLUID_LEVEL = new Uint8Array(MAX_BLOCK_IDS);
/** 1 = fällt herunter (Sand, Kies) */
export const GRAVITY = new Uint8Array(MAX_BLOCK_IDS);
/** 1 = fest, aber durchsichtig (Glas) */
export const SEE = new Uint8Array(MAX_BLOCK_IDS);
/**
 * Teilblöcke: Quader [x0,y0,z0,x1,y1,z1,Teil] im Block (Teil 1 = zweite Kachel, z. B. Stamm des Setzlings).
 * SHAPE_BOXES = Darstellung, SHAPE_HIT = Kollision (Setzling: keine).
 */
export const SHAPE_BOXES = [];
/** 1 = Teilblock (Treppe, Tür, Setzling) */
export const SHAPE = new Uint8Array(MAX_BLOCK_IDS);
/** 1 = füllt den Block ganz und verdeckt die Nachbarflächen (fest, nicht durchsichtig, kein Teilblock) */
export const OCC = new Uint8Array(MAX_BLOCK_IDS);
export const SHAPE_HIT = [];
/** 1 = fest, aber ohne Kollision (Pflanzen, Setzling): Tiere und Spieler laufen hindurch */
export const SOFT = new Uint8Array(MAX_BLOCK_IDS);
/** 1 = Zaun: Tiere kommen nicht darüber */
export const FENCE = new Uint8Array(MAX_BLOCK_IDS);
/** Quader für Blickrichtung n entwerfen, für e/s/w um die Blockmitte drehen */
const turnBox = ([x0, y0, z0, x1, y1, z1, part = 0], dir) => {
  const p = (x, z) => (dir === 'e' ? [z, 1 - x] : dir === 's' ? [1 - x, 1 - z] : dir === 'w' ? [1 - z, x] : [x, z]);
  const [ax, az] = p(x0, z0),
    [bx, bz] = p(x1, z1);
  return [Math.min(ax, bx), y0, Math.min(az, bz), Math.max(ax, bx), y1, Math.max(az, bz), part];
};
const DOOR_T = 0.1875;
function shapeOf(b) {
  if (b.boxes) return b.boxes.map((q) => turnBox(q, b.dir));
  if (b.shape === 'stair') return [[0, 0, 0, 1, 0.5, 1], [0, 0.5, 0.5, 1, 1, 1]].map((q) => turnBox(q, b.dir));
  if (b.shape === 'door') return [b.open ? [0, 0, 0, DOOR_T, 1, 1] : [0, 0, 0, 1, 1, DOOR_T]].map((q) => turnBox(q, b.dir));
  if (b.shape === 'sapling') return [[0.44, 0, 0.44, 0.56, 0.42, 0.56, 1], [0.27, 0.34, 0.27, 0.73, 0.82, 0.73, 0]];
  if (b.shape === 'plant') return PLANT_SPEC[b.key].boxes;
  return null;
}
for (const b of BLOCKS) {
  SEE[b.id] = b.see ? 1 : 0;
  FENCE[b.id] = b.join === 'fence' ? 1 : 0;
  if (b.shape) {
    SHAPE_BOXES[b.id] = shapeOf(b);
    SHAPE_HIT[b.id] = b.hit ? b.hit : b.shape === 'sapling' || b.shape === 'plant' ? [] : SHAPE_BOXES[b.id];
    SOFT[b.id] = SHAPE_HIT[b.id].length ? 0 : 1;
  }
  GRAVITY[b.id] = b.gravity ? 1 : 0;
  SOLID[b.id] = b.solid ? 1 : 0;
  SHAPE[b.id] = b.shape ? 1 : 0;
  OCC[b.id] = b.solid && !b.see && !b.shape ? 1 : 0;
  FLUID[b.id] = b.fluid === 'water' ? 1 : b.fluid === 'lava' ? 2 : 0;
  FLUID_LEVEL[b.id] = b.level;
}
export const fluidId = (type, level) => FLUID_TYPES[type].base + level;
export const isSolidId = (id) => SOLID[id] === 1;

/** Block, an den sich ein Zaun anschließt (voller Block, Tür, Fenster oder anderer Zaun) */
const joinsFence = (id) => OCC[id] === 1 || BLOCKS[id]?.join === 'fence' || BLOCKS[id]?.shape === 'door' || BLOCKS[id]?.shape === 'window';
/** Zaun: Form passend zu den Nachbarn an (x,y,z). Andere Blöcke bleiben, wie sie sind. */
export function joinedId(world, x, y, z, id, fluidMachine = null) {
  const b = BLOCKS[id];
  if (b?.join === 'pipe') {
    // Rohr: verbindet sich mit Rohren rundherum und seitlich mit Maschinen, die Wasser oder Lava brauchen
    let mask = 0;
    SIDES.forEach(([dx, dy, dz], i) => {
      if (BLOCKS[world.getBlock(x + dx, y + dy, z + dz)]?.join === 'pipe' || (!dy && fluidMachine?.(x + dx, y, z + dz))) mask |= 1 << i;
    });
    return mask === b.mask ? id : BLOCK_BY_KEY[mask ? `pipe_${mask}` : 'pipe'].id;
  }
  if (b?.join !== 'fence') return id;
  let mask = 0;
  for (let i = 0; i < 4; i++) if (joinsFence(world.getBlock(x + SIDES[i][0], y, z + SIDES[i][2]))) mask |= 1 << i;
  return mask === b.mask ? id : BLOCK_BY_KEY[mask ? `${b.drop}_${mask}` : b.drop].id;
}

/** Beute einer Schatztruhe; auf anderen Planeten Erze aus deren ersten drei Schichten (gen: Geländegenerator) */
export function lootItems(rand = Math.random, gen = null, big = false) {
  const r = (a, b) => a + Math.floor(rand() * (b - a + 1));
  if (big && gen) {
    // Haupttruhe eines Tempels: von jedem Erz der ersten fünf Schichten etwas
    const out = { gold: r(15, 25) };
    for (const o of gen.layers.slice(0, 5).flatMap((l) => l.oreIds)) if (BLOCKS[o.id].drop !== 'none') out[BLOCKS[o.id].drop] = r(8, 16);
    return out;
  }
  if (gen && gen.planet.key !== 'terra') {
    const ores = [...new Set(gen.layers.slice(0, 3).flatMap((l) => l.oreIds.map((o) => BLOCKS[o.id].drop)))].filter((k) => k !== 'none');
    const out = { gold: r(2, 5) };
    for (let i = 0; i < 3 && ores.length; i++) out[ores.splice(Math.floor(rand() * ores.length), 1)[0]] = r(2, 5);
    return out;
  }
  return { copper: r(3, 8), silver: r(1, 4), gold: r(1, 3), quartz: r(2, 6) };
}

/** Was ein abgebauter Block ergibt (ohne Ertrags-Upgrade) */
export function blockYield(b, rand = Math.random) {
  return b.loot ? lootItems(rand) : b.drop === 'none' ? {} : { [b.drop]: 1 };
}
export const B = Object.fromEntries(BLOCKS.map((b) => [b.key.toUpperCase(), b.id]));

/** Ressourcen = Drop-Schlüssel, inkl. Anzeigename und Wert */
export const RESOURCES = {};
for (const b of BLOCKS) {
  if (!b.solid || b.unbreakable || b.loot || b.drop === 'none') continue;
  if (!RESOURCES[b.drop]) {
    const src = BLOCK_BY_KEY[b.drop] || b;
    RESOURCES[b.drop] = { key: b.drop, name: src.name.replace(/erz$/, ''), value: src.value, color: src.spot || src.color, metal: src.metal };
    // Teilblöcke (Treppe, Tür, Setzling): Bild aus dem Icon-Blatt statt Würfel
    if (b.shape && b.shape !== 'plant' && !b.boxes) RESOURCES[b.drop].icon = true;
  }
}
// Gegenstände, die keine Blöcke sind (liegen im Rucksack wie Rohstoffe)
RESOURCES.ladder = { key: 'ladder', name: 'Leiter', value: 1, color: '#a0703c', item: true };
RESOURCES.torch = { key: 'torch', name: 'Fackel', value: 1, color: '#ffb347', item: true };
RESOURCES.dynamite = { key: 'dynamite', name: 'Dynamit', value: 5, color: '#e53935', item: true };
RESOURCES.balloon = { key: 'balloon', name: 'Postballon', value: 200, color: '#e0503a', item: true };
RESOURCES.chest = { key: 'chest', name: 'Kiste', value: 5, color: '#a0703c', item: true };
RESOURCES.belt = { key: 'belt', name: 'Förderband', value: 5, color: '#2b2d33', item: true };
RESOURCES.belt2 = { key: 'belt2', name: 'Schnelles Förderband', value: 12, color: '#e0a53a', item: true };
RESOURCES.belt3 = { key: 'belt3', name: 'Turbo-Förderband', value: 60, color: '#4fb6ea', item: true };
RESOURCES.sorter = { key: 'sorter', name: 'Erzsortierer', value: 5, color: '#5a6172', item: true };
// Feldfrüchte und Fische (seit 0.11): normale Handelsware; Saat und Tierfutter sind Ausrüstung
for (const [key, name, value, color] of [
  ['wheat', 'Weizen', 14, '#e2b63e'], ['carrot', 'Karotte', 18, '#ff8c28'], ['pumpkin', 'Kürbis', 60, '#e07a1a'],
  ['trout', 'Forelle', 60, '#8fa37a'], ['carp', 'Karpfen', 90, '#c08a3e'], ['tropicalfish', 'Tropenfisch', 420, '#ff8a2a'], ['goldfish', 'Goldfisch', 6000, '#ffc933'],
  ['magmafish', 'Magmafisch', 9000, '#ff6a1f'], ['icefish', 'Eisfisch', 16000, '#a9dcf5'], ['glowfish', 'Leuchtfisch', 30000, '#5ff0d0'],
  ['cavefish', 'Blinder Höhlenfisch', 1500, '#f0c8c0'], ['lanternfish', 'Laternenfisch', 4200, '#ffb35a'], ['crystalfish', 'Kristallfisch', 12000, '#c9a4ff'],
])
  RESOURCES[key] = { key, name, value, color, icon: true, food: true };
for (const [key, name, value, color] of [['seed_wheat', 'Weizensaat', 1, '#d8b04a'], ['seed_carrot', 'Karottensaat', 1, '#e8842a'], ['seed_pumpkin', 'Kürbissaat', 2, '#e8c98a'], ['feed', 'Tierfutter', 5, '#b88d5a']])
  RESOURCES[key] = { key, name, value, color, item: true };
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
/** Kiste je Richtung, in die das Schloss zeigt (n = +z, e = +x, s = −z, w = −x) */
export const CHEST_ID = { n: 118, e: 119, s: 53, w: 120 };
export const isChest = (id) => id === 53 || (id >= 118 && id <= 120);
export const BELT_ID = { n: 54, e: 55, s: 56, w: 57 };
for (const [d, id] of Object.entries(BELT_ID)) BELT_DIR[id] = { n: [0, 1], e: [1, 0], s: [0, -1], w: [-1, 0] }[d];
/** Tempo je Band-Block (Blöcke pro Sekunde) */
export const BELT_SPEED = [];
for (const id of Object.values(BELT_ID)) BELT_SPEED[id] = BELT_SPEEDS.belt;
for (const [id, f] of Object.entries(FAST_BELTS)) {
  BELT_DIR[id] = BELT_DIR[BELT_ID[f.dir]];
  BELT_SPEED[id] = BELT_SPEEDS[f.key];
}
export const isBelt = (id) => !!BELT_DIR[id];

/** Blöcke, die Spieler aus dem Rucksack wieder setzen können */
/** Gegenstände, die beim Setzen je nach Blickrichtung zu einem Block werden */
export const PLACE_AS = {
  stairs_planks: (dir) => `stairs_planks_${dir}`,
  stairs_planks_dark: (dir) => `stairs_planks_dark_${dir}`,
  stairs_stonebrick: (dir) => `stairs_stonebrick_${dir}`,
  door: (dir) => `door_${dir}`,
  ...PART_PLACE,
};
export function isPlaceable(key) {
  if (key === 'belt' || PLACE_AS[key]) return true;
  const b = BLOCK_BY_KEY[key];
  if (b?.boxes && b.drop !== key) return false; // Zwischenformen (Zaun mit Anschluss, obere Stufe) entstehen nur in der Welt
  return !!b && b.solid && !b.unbreakable && b.type !== 'loot' && b.type !== 'special';
}
// Barren aus dem Schmelzofen (Rohstoffe, die nicht abgebaut, sondern hergestellt werden)
// Wert ≈ 1,4 × (Erze + Kohle) – Schmelzen lohnt sich also gegenüber dem Rohverkauf.
const coalV = RESOURCES.coal.value;
/** Rezept eines Bauteils: Name und Farbe stehen schon beim Block */
export const partRecipe = (r) => ({ ...r, name: RESOURCES[r.key].name, color: RESOURCES[r.key].color, block: true });
export const BARS = [
  { key: 'copper_bar', name: 'Kupferbarren', color: '#e8894a', in: { copper: 2, coal: 1 }, out: 1 },
  { key: 'tin_bar', name: 'Zinnbarren', color: '#dfe5ee', in: { tin: 2, coal: 1 }, out: 1 },
  { key: 'iron_bar', name: 'Eisenbarren', color: '#c9ccd2', in: { iron: 2, coal: 1 }, out: 1 },
  { key: 'bronze_bar', name: 'Bronzebarren', color: '#c98a3a', in: { copper: 3, tin: 1, coal: 1 }, out: 2 },
  { key: 'silver_bar', name: 'Silberbarren', color: '#f2f6ff', in: { silver: 2, coal: 1 }, out: 1 },
  { key: 'gold_bar', name: 'Goldbarren', color: '#ffd23f', in: { gold: 2, coal: 1 }, out: 1 },
  { key: 'platinum_bar', name: 'Platinbarren', color: '#c8f0ee', in: { platinum: 2, coal: 2 }, out: 1 },
  { key: 'titanium_bar', name: 'Titanbarren', color: '#8ab4ff', in: { titanium: 2, coal: 2 }, out: 1 },
  // kein Barren, sondern ein Block zum Bauen
  { key: 'glass', name: 'Glas', color: '#bfe6f5', in: { sand: 2, coal: 1 }, out: 2, block: true },
  { key: 'glass_red', name: 'Rotes Glas', color: '#d8433a', in: { sand: 2, coal: 1, copper: 1 }, out: 2, block: true },
  { key: 'glass_yellow', name: 'Gelbes Glas', color: '#f2c53a', in: { sand: 2, coal: 1, gold: 1 }, out: 2, block: true },
  { key: 'glass_green', name: 'Grünes Glas', color: '#4fae4a', in: { sand: 2, coal: 1, iron: 1 }, out: 2, block: true },
  { key: 'glass_cyan', name: 'Türkises Glas', color: '#3ac2c0', in: { sand: 2, coal: 1, iron: 1, cobalt: 1 }, out: 2, block: true },
  { key: 'glass_blue', name: 'Blaues Glas', color: '#3a6ee0', in: { sand: 2, coal: 1, cobalt: 1 }, out: 2, block: true },
  { key: 'glass_purple', name: 'Violettes Glas', color: '#9a4fd0', in: { sand: 2, coal: 1, cobalt: 1, copper: 1 }, out: 2, block: true },
  { key: 'glass_white', name: 'Milchglas', color: '#eef2f5', in: { sand: 2, coal: 1, tin: 1 }, out: 2, block: true },
  { key: 'glass_smoke', name: 'Rauchglas', color: '#4a4e56', in: { sand: 2, coal: 3 }, out: 2, block: true },
];
/** Holzgruppen für die Kreissäge: jede Holzart passt in das Rezept ihrer Gruppe */
export const GROUPS = {
  '@wood_light': { name: 'Holz (hell)', keys: ['oak_log', 'birch_log', 'aspen_log', 'acacia_log', 'baobab_log', 'dead_log', 'palm_log', 'willow_log'] },
  '@wood_dark': { name: 'Holz (dunkel)', keys: ['dark_oak_log', 'redwood_log', 'mangrove_log', 'cherry_log'] },
};
/** Kreissäge: Holz zu Brettern, daraus Treppen und Türen (Blöcke zum Bauen) */
export const SAWS = [
  { key: 'planks', name: 'Helle Bretter', color: '#c08a4e', in: { '@wood_light': 1 }, out: 4, block: true },
  { key: 'planks_dark', name: 'Dunkle Bretter', color: '#7a4a2a', in: { '@wood_dark': 1 }, out: 4, block: true },
  { key: 'stairs_planks', name: 'Helle Holztreppe', color: '#c08a4e', in: { planks: 3 }, out: 2, block: true },
  { key: 'stairs_planks_dark', name: 'Dunkle Holztreppe', color: '#7a4a2a', in: { planks_dark: 3 }, out: 2, block: true },
  { key: 'door', name: 'Holztür', color: '#7a4a2a', in: { planks_dark: 4 }, out: 1, block: true },
  ...PART_SAWS.map(partRecipe),
];
/** Steinmetz: Gesteine zu Ziegeln, daraus Treppen (Blöcke zum Bauen) */
export const MASONRY = [
  { key: 'stonebrick', name: 'Steinziegel', color: '#8b8d92', in: { stone: 2 }, out: 2, block: true },
  { key: 'limebrick', name: 'Kalksteinziegel', color: '#d9d2bd', in: { limestone: 2 }, out: 2, block: true },
  { key: 'granitebrick', name: 'Granitziegel', color: '#9a7f7a', in: { granite: 2 }, out: 2, block: true },
  { key: 'stairs_stonebrick', name: 'Steintreppe', color: '#8b8d92', in: { stonebrick: 3 }, out: 2, block: true },
  ...PART_MASONRY.map(partRecipe),
];
/** Legierungen aus dem Legierungsofen (Strom statt Kohle, seit 0.10) */
export const ALLOYS = [
  { key: 'carbide_bar', name: 'Wolframkarbid-Barren', color: '#4d5560', in: { wolfram: 2, graphite: 1 }, out: 1 },
  { key: 'nimo_bar', name: 'Nickel-Molybdän-Barren', color: '#a9c2dc', in: { nickel: 2, molybdenum: 1 }, out: 1 },
  { key: 'chromsteel_bar', name: 'Chromstahl-Barren', color: '#e4e9ef', in: { chromite: 2, iron_bar: 1 }, out: 1 },
  { key: 'superalloy_bar', name: 'Superlegierungs-Barren', color: '#6b4fd8', in: { iridium: 1, osmium: 1, rutile: 1 }, out: 1 },
];
/** Montagewerk: Barren zu Bauteilen für die großen Maschinen, dazu Rohre, Bänder, Metallzaun und Fenster */
export const ASSEMBLY = [
  { key: 'cog', name: 'Zahnrad', color: '#b9c0c8', in: { iron_bar: 1 }, out: 2 },
  { key: 'cable', name: 'Kabel', color: '#e8894a', in: { copper_bar: 1 }, out: 3 },
  { key: 'circuit', name: 'Platine', color: '#2f9e5b', in: { cable: 2, gold_bar: 1, quartz: 2 }, out: 1 },
  ...[
    { key: 'pipe', in: { iron_bar: 1 }, out: 4 },
    { key: 'belt2', in: { belt: 2, cog: 1 }, out: 2 },
    { key: 'belt3', in: { belt2: 2, circuit: 1 }, out: 2 },
    { key: 'fence_metal', in: { iron_bar: 1 }, out: 4 },
    { key: 'window_planks', in: { glass: 1, planks: 1 }, out: 2 },
    { key: 'window_planks_dark', in: { glass: 1, planks_dark: 1 }, out: 2 },
    { key: 'window_metal', in: { glass: 1, iron_bar: 1 }, out: 2 },
  ].map(partRecipe),
];
/** Raketentreibstoff aus der Raffinerie (Kohleverflüssigung, seit 0.10) */
export const FUELS = [{ key: 'rocket_fuel', name: 'Raketentreibstoff', color: '#ff8a2a', in: { coal: 4 }, out: 1 }];
const MADE = [...BARS, ...ALLOYS, ...ASSEMBLY, ...FUELS].filter((b) => !b.block); // Glas bleibt ein Block-Rohstoff
for (const b of MADE) RESOURCES[b.key] = { key: b.key, name: b.name, value: 0, color: b.color, bar: true };
function valueMade() {
  for (const b of MADE) {
    const inV = Object.entries(b.in).reduce((s, [k, n]) => s + (RESOURCES[k]?.value || (k === 'coal' ? coalV : 0)) * n, 0);
    RESOURCES[b.key].value = Math.round((inV * 1.4) / b.out);
  }
}
valueMade();

/**
 * Welten von vor 0.10 (meta.gen < 4) haben den wertvollen Xeno-Kern schon bei 2.500 m. Damit sich das Weitergraben
 * lohnt, sind dort die Erze der tieferen Schichten mehr wert: je Härtestufe 2 % über dem Kernkristall.
 * Zahl = Härte der Schicht, in der das Erz zuerst vorkommt.
 */
// prettier-ignore
const LEGACY_DEEP = { wolfram: 8, graphite: 8, emerald: 9, tantalum: 9, nickel: 10, molybdenum: 10, diamond: 11, chromite: 12, peridot: 12,
  garnet: 13, rutile: 13, iridium: 14, osmium: 14, sulfur: 16, ruby: 18, cobalt: 19, fireopal: 21 };
const BASE_VALUES = Object.fromEntries(Object.keys(LEGACY_DEEP).map((k) => [k, RESOURCES[k].value]));
/** Verkaufswerte passend zur Welt einstellen (beim Laden einer Welt, auf Host und Clients gleich) */
export function setWorldValues(gen) {
  for (const [k, hard] of Object.entries(LEGACY_DEEP))
    RESOURCES[k].value = gen >= 4 ? BASE_VALUES[k] : Math.max(BASE_VALUES[k], Number((RESOURCES.corecrystal.value * Math.pow(1.02, hard - 7)).toPrecision(3)));
  valueMade();
}
// Nicht verkaufbare Sonderressource (gemeinsam): Energiekerne werden separat geführt
export const resourceName = (k) => GROUPS[k]?.name || RESOURCES[k]?.name || k;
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
  { from: 2500, to: 4500, name: 'Gneis & Marmor', base: 'gneiss', alt: [['marble', 0.42]], ores: [['wolfram', 0.81], ['graphite', 0.8]] },
  { from: 4500, to: 7000, name: 'Pegmatit', base: 'pegmatite', alt: [], ores: [['lithium', 0.8], ['emerald', 0.84], ['tantalum', 0.82]] },
  { from: 7000, to: 10000, name: 'Granulit', base: 'granulite', alt: [], ores: [['nickel', 0.81], ['molybdenum', 0.82]] },
  { from: 10000, to: 13500, name: 'Diamant', base: 'blueground', alt: [], ores: [['diamond', 0.84]] },
  { from: 13500, to: 17000, name: 'Peridotit', base: 'peridotite', alt: [], ores: [['chromite', 0.81], ['peridot', 0.83]] },
  { from: 17000, to: 20500, name: 'Eklogit', base: 'eclogite', alt: [], ores: [['garnet', 0.82], ['rutile', 0.83]] },
  { from: 20500, to: 24000, name: 'Magmakammern', base: 'glowrock', alt: [], ores: [['iridium', 0.83], ['osmium', 0.84]], lava: 0.86 },
  { from: 24000, to: 25000, name: 'Xeno-Kern', base: 'xenocore', alt: [], ores: [['xenite', 0.81], ['corecrystal', 0.84]] },
];
/** Härte: jede Schicht genau eine Stufe mehr als die davor (Terra 1–15, weiter auf den anderen Planeten) */
TERRA_LAYERS.forEach((l, i) => (l.hard = i + 1));

/**
 * Welten von vor 0.10 (meta.gen < 4): bis 3.000 m bleibt alles wie gehabt (Xeno-Kern bei 2.500–3.000 m),
 * darunter folgen die neuen Schichten bis zum Kern bei 25.000 m. So ändert sich an bereits
 * erkundeten Stellen nichts.
 */
export const TERRA_LAYERS_LEGACY = [
  ...TERRA_LAYERS.slice(0, 7),
  { from: 2500, to: 3000, hard: 8, name: 'Xeno-Kern', base: 'xenostone', alt: [], ores: [['xenite', 0.81], ['corecrystal', 0.84]] },
  { ...TERRA_LAYERS[7], from: 3000 },
  ...TERRA_LAYERS.slice(8, 14),
  { ...TERRA_LAYERS[14], to: 25000 },
];

/** Tiefe des unzerstörbaren Planetenkerns */
export const CORE_DEPTH = 25000;

export function layerAtDepth(depth, layers = TERRA_LAYERS) {
  if (depth < 0) return { name: 'Oberfläche' };
  for (const l of layers) if (depth < l.to) return l;
  return { name: 'Planetenkern' };
}
