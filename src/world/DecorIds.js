/**
 * Deko-Block-IDs und Baum-Daten ohne Babylon-Abhängigkeit (auch im Chunk-Worker nutzbar).
 * Die Kacheln dazu liegen im Textur-Atlas (TextureAtlas.js).
 */
/** Stamm: [key, Rinde, Holz innen, Rand oben] */
export const WOODS = [
  ['cherry_log', '#4a2b2e', '#c98f86', '#3f2527'],
  ['acacia_log', '#6f6a60', '#c66a2e', '#5e5a52'],
  ['dark_oak_log', '#3f2a17', '#6e4c2c', '#2e1f10'],
  ['redwood_log', '#7a3b24', '#b0603e', '#55281a'],
  ['mangrove_log', '#6a3328', '#a2483a', '#4a2219'],
  ['baobab_log', '#8e7a66', '#b59a78', '#6e5c4a'],
  ['dead_log', '#7d756b', '#a39a8c', '#5f584f'],
  ['willow_log', '#5c5238', '#9c8a5e', '#463e2a'],
];
/** Laub: [key, Farbe, Blüten-/Fruchtfarbe, Anzahl] */
export const LEAVES = [
  ['leaves_cherry', '#e98fb8', '#ffd6ea', 10],
  ['leaves_maple', '#d8642a', '#f2a03a', 6],
  ['leaves_willow', '#7fae4a', null, 0],
  ['leaves_palm', '#4fa83a', null, 0],
  ['leaves_acacia', '#7d9a32', null, 0],
  ['leaves_dark_oak', '#2f6a26', null, 0],
  ['leaves_redwood', '#2f5d3e', null, 0],
  ['leaves_mangrove', '#4d8c34', null, 0],
  ['leaves_cypress', '#2c5a4a', null, 0],
  ['leaves_baobab', '#8aa83e', null, 0],
  ['leaves_larch', '#e0b43a', '#f5d66a', 5],
  ['leaves_jacaranda', '#9a6ad0', '#c9a6f0', 8],
  ['leaves_apple', '#4a9a3a', '#d22b2b', 5],
  ['leaves_aspen', '#e8d04a', '#fff08a', 5],
  ['leaves_bamboo', '#6fb84a', null, 0],
];
/** Laub der neuen Baumarten (seit 0.10, nur neue Welten) */
export const LEAVES5 = [
  ['leaves_olive', '#8a9e76'],
  ['leaves_magnolia', '#f2cfe0'],
  ['leaves_fir', '#245a3c'],
  ['leaves_eucalyptus', '#7aa58e'],
];
// ------------------------------------------------------------------ Blöcke
const DEFS = [
  // key,           top,          side,              bottom,       optionen
  ['log', 'log_top', 'log_side', 'log_top'],
  ['birch_log', 'birch_top', 'birch_side', 'birch_top'],
  ['leaves', 'leaves', 'leaves', 'leaves'],
  ['leaves_birch', 'leaves_birch', 'leaves_birch', 'leaves_birch'],
  ['leaves_pine', 'leaves_pine', 'leaves_pine', 'leaves_pine'],
  ['planks', 'planks', 'planks', 'planks'],
  ['planks_dark', 'planks_dark', 'planks_dark', 'planks_dark'],
  ['cobble', 'cobble', 'cobble', 'cobble'],
  ['mossy', 'mossy', 'mossy', 'mossy'],
  ['stonebrick', 'stonebrick', 'stonebrick', 'stonebrick'],
  ['roof_red', 'roof_red', 'roof_red', 'planks_dark'],
  ['roof_blue', 'roof_blue', 'roof_blue', 'planks_dark'],
  ['glass', 'glass', 'glass', 'glass'],
  ['metal', 'metal', 'metal', 'metal'],
  ['metal_dark', 'metal_dark', 'metal_dark', 'metal_dark'],
  ['container_orange', 'metal', 'container_orange', 'metal_dark'],
  ['container_teal', 'metal', 'container_teal', 'metal_dark'],
  ['container_blue', 'metal', 'container_blue', 'metal_dark'],
  ['gold', 'gold', 'gold', 'gold'],
  ['crate', 'crate', 'crate', 'crate'],
  ['wool_red', 'wool_red', 'wool_red', 'wool_red'],
  ['wool_white', 'wool_white', 'wool_white', 'wool_white'],
  ['lamp', 'lamp', 'lamp', 'lamp', { glow: true }],
  ['screen', 'screen', 'screen', 'screen', { glow: true }],
  ['hay', 'hay_top', 'hay_side', 'hay_top'],
  ['barrel', 'barrel_top', 'barrel_side', 'barrel_top'],
  ['gravel', 'gravel', 'gravel', 'gravel'],
  ...WOODS.map(([key]) => [key, key + '_top', key + '_side', key + '_top']),
  ['palm_log', 'palm_top', 'palm_side', 'palm_top'],
  ['aspen_log', 'birch_top', 'aspen_side', 'birch_top'],
  ...LEAVES.map(([key]) => [key, key, key, key]),
  ['leaves_pine_snow', 'snow', 'pine_snow_side', 'leaves_pine'],
  ['cactus', 'cactus_top', 'cactus_side', 'cactus_top'],
  ['bamboo', 'bamboo_top', 'bamboo_side', 'bamboo_top'],
  ['snow', 'snow', 'snow', 'snow'],
  // Laub der Bäume ab gen 5 (hinten angehängt, damit die übrigen Deko-IDs gleich bleiben)
  ...LEAVES5.map(([key]) => [key, key, key, key]),
];

export const DECOR = [null];
export const DECOR_ID = {};
for (const [key, top, side, bottom, opt = {}] of DEFS) {
  const id = DECOR.length;
  DECOR.push({ id, key, tex: { top, side, bottom }, glow: !!opt.glow, solid: opt.solid !== false });
  DECOR_ID[key] = id;
}

