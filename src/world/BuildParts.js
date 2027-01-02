/**
 * Bauteile mit eigener Form (seit 0.11): Halbstufen, Zäune, Fenster, Schilder, Möbel.
 * Reine Daten ohne Babylon (auch im Chunk-Worker nutzbar); BlockRegistry macht daraus Blöcke.
 *
 * Quader [x0,y0,z0,x1,y1,z1,Teil]: Teil 0/1 = erste/zweite Kachel, Teil 2 = Glasscheibe (durchsichtig).
 * Blickrichtung n (+z) entwerfen, für e/s/w dreht die BlockRegistry.
 */
/** Seiten für Zäune und Rohre: Bit -> Richtung. Zäune nutzen nur die ersten vier. */
export const SIDES = [
  [0, 0, 1],
  [1, 0, 0],
  [0, 0, -1],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
];
import { CROPS, STAGES } from '../resources/Nature.js';

const DIRS = ['n', 'e', 's', 'w'];

/** [Schlüssel, Name, Sorte, Härte, Stufe, Wert, Farbe, Kacheln] */
export const PARTS = [];
let id = 231;
const part = (key, name, type, hp, tier, value, color, extra) => PARTS.push([id++, key, name, type, hp, tier, value, color, 'decor', { part: true, drop: key, ...extra }]);

// ------------------------------------------------------------------ Halbstufen
// prettier-ignore
const SLABS = [
  ['planks', 'Helle Holzstufe', 'wood', 1, 1, 1, '#c08a4e'],
  ['planks_dark', 'Dunkle Holzstufe', 'wood', 1, 1, 1, '#7a4a2a'],
  ['stone', 'Steinstufe', 'rock', 2, 2, 1, '#8b8d92'],
  ['stonebrick', 'Steinziegelstufe', 'rock', 2, 2, 2, '#8b8d92'],
  ['limebrick', 'Kalksteinstufe', 'rock', 1.6, 2, 2, '#d9d2bd'],
  ['granitebrick', 'Granitstufe', 'rock', 4, 2, 7, '#9a7f7a'],
];
for (const [mat, name, type, hp, tier, value, color] of SLABS)
  for (const top of [false, true])
    part(`slab_${mat}${top ? '_top' : ''}`, name, type, hp, tier, value, color, {
      shape: 'slab', top, full: mat, drop: `slab_${mat}`, tiles: [mat], boxes: [[0, top ? 0.5 : 0, 0, 1, top ? 1 : 0.5, 1]],
    });

// ------------------------------------------------------------------ Zäune (16 Formen je nach Nachbarn)
const fenceBoxes = (mask, metal) => {
  const p = metal ? 0.44 : 0.39,
    r = metal ? 0.47 : 0.45,
    out = [[p, 0, p, 1 - p, 1, 1 - p]];
  for (const [y0, y1] of metal ? [[0.12, 0.18], [0.84, 0.9]] : [[0.34, 0.5], [0.72, 0.88]]) {
    if (mask & 1) out.push([r, y0, 1 - p, 1 - r, y1, 1]);
    if (mask & 2) out.push([1 - p, y0, r, 1, y1, 1 - r]);
    if (mask & 4) out.push([r, y0, 0, 1 - r, y1, p]);
    if (mask & 8) out.push([0, y0, r, p, y1, 1 - r]);
  }
  // Metallzaun: senkrechte Stäbe zwischen den Holmen
  if (metal)
    for (const [bit, x, z] of [[1, 0.5, 0.68], [1, 0.5, 0.86], [2, 0.68, 0.5], [2, 0.86, 0.5], [4, 0.5, 0.32], [4, 0.5, 0.14], [8, 0.32, 0.5], [8, 0.14, 0.5]])
      if (mask & bit) out.push([x - 0.02, 0.18, z - 0.02, x + 0.02, 0.84, z + 0.02]);
  return out;
};
for (const [mat, name, type, hp, value, color] of [
  ['planks', 'Heller Holzzaun', 'wood', 1.2, 2, '#c08a4e'],
  ['planks_dark', 'Dunkler Holzzaun', 'wood', 1.2, 2, '#7a4a2a'],
  ['metal', 'Metallzaun', 'rock', 3, 6, '#9aa3ab'],
])
  for (let m = 0; m < 16; m++)
    part(`fence_${mat}${m ? '_' + m : ''}`, name, type, hp, 1, value, color, {
      shape: 'fence', join: 'fence', mask: m, drop: `fence_${mat}`, tiles: [mat === 'metal' ? 'metal_dark' : mat], boxes: fenceBoxes(m, mat === 'metal'),
    });

// ------------------------------------------------------------------ Fenster (Rahmen + Scheibe)
const F = 0.09,
  A = 0.42,
  Z = 0.58;
const WINDOW = [
  [0, 0, A, F, 1, Z], [1 - F, 0, A, 1, 1, Z], [F, 0, A, 1 - F, F, Z], [F, 1 - F, A, 1 - F, 1, Z],
  [0.47, F, 0.46, 0.53, 1 - F, 0.54], [F, 0.47, 0.46, 0.47, 0.53, 0.54], [0.53, 0.47, 0.46, 1 - F, 0.53, 0.54],
  [F, F, 0.49, 1 - F, 1 - F, 0.51, 2],
];
for (const [mat, name, type, color] of [['planks', 'Helles Holzfenster', 'wood', '#c08a4e'], ['planks_dark', 'Dunkles Holzfenster', 'wood', '#7a4a2a'], ['metal', 'Metallfenster', 'rock', '#9aa3ab']])
  for (const dir of ['n', 'e'])
    part(`window_${mat}_${dir}`, name, type, 1, 1, mat === 'metal' ? 12 : 8, color, { shape: 'window', dir, drop: `window_${mat}`, tiles: [mat, mat, 'glass_clear'], boxes: WINDOW });

// ------------------------------------------------------------------ Schild und Möbel
for (const dir of DIRS)
  part(`sign_${dir}`, 'Schild', 'wood', 0.8, 1, 2, '#c08a4e', {
    shape: 'sign', dir, drop: 'sign', tiles: ['planks', 'planks_dark'], boxes: [[0.05, 0.4, 0.45, 0.95, 0.95, 0.53], [0.45, 0, 0.53, 0.55, 0.9, 0.61, 1]],
  });
const LEGS = (h, i = 0.08, t = 0.12) => [[i, 0, i, i + t, h, i + t, 1], [1 - i - t, 0, i, 1 - i, h, i + t, 1], [i, 0, 1 - i - t, i + t, h, 1 - i, 1], [1 - i - t, 0, 1 - i - t, 1 - i, h, 1 - i, 1]];
part('table', 'Tisch', 'wood', 1.2, 1, 6, '#c08a4e', { shape: 'furniture', tiles: ['planks', 'planks_dark'], boxes: [[0, 0.82, 0, 1, 0.94, 1], ...LEGS(0.82)] });
for (const dir of DIRS)
  part(`chair_${dir}`, 'Stuhl', 'wood', 1, 1, 4, '#c08a4e', {
    shape: 'furniture', dir, drop: 'chair', tiles: ['planks', 'planks_dark'],
    boxes: [[0.18, 0.42, 0.18, 0.82, 0.5, 0.82], ...LEGS(0.42, 0.2, 0.09), [0.2, 0.5, 0.2, 0.29, 1, 0.29, 1], [0.71, 0.5, 0.2, 0.8, 1, 0.29, 1], [0.29, 0.66, 0.22, 0.71, 0.94, 0.27]],
  });
for (const dir of DIRS)
  part(`shelf_${dir}`, 'Regal', 'wood', 1.5, 1, 8, '#7a4a2a', {
    shape: 'furniture', dir, drop: 'shelf', tiles: ['planks_dark', 'wool_red'],
    boxes: [
      [0, 0, 0.94, 1, 1, 1], [0, 0, 0.55, 0.07, 1, 0.94], [0.93, 0, 0.55, 1, 1, 0.94], [0.07, 0, 0.55, 0.93, 0.07, 0.94], [0.07, 0.47, 0.55, 0.93, 0.53, 0.94], [0.07, 0.93, 0.55, 0.93, 1, 0.94],
      [0.12, 0.07, 0.68, 0.2, 0.4, 0.92, 1], [0.22, 0.07, 0.7, 0.32, 0.36, 0.92, 1], [0.34, 0.07, 0.68, 0.41, 0.42, 0.92, 1], [0.6, 0.53, 0.68, 0.7, 0.86, 0.92, 1], [0.72, 0.53, 0.7, 0.8, 0.82, 0.92, 1], [0.82, 0.53, 0.68, 0.9, 0.88, 0.92, 1],
    ],
  });
part('barrel', 'Fass', 'wood', 1.5, 1, 6, '#7a4a2a', { shape: 'furniture', tiles: [['barrel_top', 'barrel_side', 'barrel_top']], boxes: [[0.1, 0, 0.1, 0.9, 1, 0.9]] });
part('crate', 'Holzkiste (Deko)', 'wood', 1.5, 1, 6, '#c08a4e', { tiles: ['crate'] });

// ------------------------------------------------------------------ Rohre (64 Formen: Anschlüsse n e s w oben unten)
const pipeBoxes = (mask) => {
  const a = 0.34,
    b = 0.66,
    out = [];
  const straight = mask === 5 || mask === 10 || mask === 48;
  // Knoten in der Mitte (gerade Rohre laufen durch), Flansch an jedem Anschluss
  if (!straight) out.push([0.3, 0.3, 0.3, 0.7, 0.7, 0.7, 1]);
  const arm = (axis, plus) => {
    const lo = [a, a, a],
      hi = [b, b, b],
      f0 = [0.29, 0.29, 0.29],
      f1 = [0.71, 0.71, 0.71];
    lo[axis] = plus ? (straight ? 0.5 : 0.7) : 0;
    hi[axis] = plus ? 1 : straight ? 0.5 : 0.3;
    f0[axis] = plus ? 0.92 : 0;
    f1[axis] = plus ? 1 : 0.08;
    out.push([...lo, ...hi], [...f0, ...f1, 1]);
  };
  SIDES.forEach((d, i) => {
    if (mask & (1 << i)) arm(d[0] ? 0 : d[1] ? 1 : 2, d[0] + d[1] + d[2] > 0);
  });
  return out;
};
for (let m = 0; m < 64; m++)
  part(`pipe${m ? '_' + m : ''}`, 'Rohr', 'rock', 1.5, 1, 8, '#9aa3ab', { shape: 'pipe', join: 'pipe', mask: m, drop: 'pipe', tiles: ['metal', 'metal_dark'], boxes: pipeBoxes(m) });

// ------------------------------------------------------------------ schnellere Förderbänder
/** Tempo in Blöcken pro Sekunde je Bandstufe */
export const BELT_SPEEDS = { belt: 1.6, belt2: 3.2, belt3: 5.6 };
export const FAST_BELTS = {};
for (const [key, name, color] of [['belt2', 'Schnelles Förderband', '#e0a53a'], ['belt3', 'Turbo-Förderband', '#4fb6ea']])
  for (const dir of DIRS) {
    FAST_BELTS[id] = { key, dir };
    PARTS.push([id++, `${key}_${dir}`, name, 'soil', 0.6, 1, 0, color, 'belt', { drop: key }]);
  }

// ------------------------------------------------------------------ Feldfrüchte (vier Stufen, 0 = frisch gesät)
const stalk = (x, z, h, w = 0.05, y = 0, p = 1) => [x - w, y, z - w, x + w, h, z + w, p];
const SPOTS = [[0.2, 0.24], [0.5, 0.18], [0.8, 0.26], [0.24, 0.54], [0.54, 0.5], [0.82, 0.58], [0.18, 0.82], [0.48, 0.8], [0.78, 0.84]];
/** Blätter am Boden, Größe s */
const leaves = (x, z, s, y = 0.04) => [[x - s, y, z - 0.05, x + s, y + 0.07, z + 0.05, 1], [x - 0.05, y + 0.05, z - s, x + 0.05, y + 0.12, z + s, 1]];
const CROP_LOOK = {
  // [Farbe, Kacheln (Frucht, Grün) je Stufe, Quader je Stufe]
  wheat: ['#e2b63e', (s) => [{ t: 'blossom', c: '#f0c64a' }, { t: s > 1 ? 'blossom' : 'leaf', c: s === 3 ? '#c9a23c' : s === 2 ? '#a8ae42' : '#6fae3e' }], (s) =>
    SPOTS.flatMap(([x, z], i) => {
      const h = [0.16, 0.38, 0.62, 0.68][s] + (i % 3) * 0.05;
      return s < 2 ? [stalk(x, z, h, 0.035)] : [stalk(x, z, h, 0.03), [x - 0.06, h - 0.04, z - 0.06, x + 0.06, h + (s === 3 ? 0.24 : 0.12), z + 0.06, s === 3 ? 0 : 1]];
    })],
  carrot: ['#ff8c28', () => [{ t: 'blossom', c: '#ff8c28' }, { t: 'leaf', c: '#4fae3a' }], (s) =>
    [[0.26, 0.28], [0.74, 0.26], [0.5, 0.52], [0.24, 0.76], [0.76, 0.76]].flatMap(([x, z], i) => {
      const h = [0.12, 0.24, 0.36, 0.46][s] + (i % 2) * 0.05;
      const top = [stalk(x, z, h, 0.03, s === 3 ? 0.12 : 0), ...(s ? leaves(x, z, 0.06 + s * 0.035, h * 0.6) : [])];
      return s === 3 ? [...top, [x - 0.08, 0, z - 0.08, x + 0.08, 0.13, z + 0.08, 0]] : top;
    })],
  pumpkin: ['#e07a1a', () => [{ t: 'blossom', c: '#ec821e' }, { t: 'leaf', c: '#4f8f34' }], (s) => [
    ...(s === 0 ? [stalk(0.5, 0.5, 0.16, 0.04), ...leaves(0.5, 0.5, 0.14, 0.08)] : []),
    ...(s > 0 ? [[0.08, 0, 0.46, 0.92, 0.07, 0.54, 1], ...leaves(0.2, 0.24, 0.08 + s * 0.04), ...leaves(0.8, 0.78, 0.08 + s * 0.04)] : []),
    ...(s === 2 ? [[0.38, 0, 0.38, 0.62, 0.2, 0.62, 0]] : []),
    ...(s === 3 ? [[0.2, 0.04, 0.26, 0.8, 0.5, 0.74, 0], [0.26, 0.02, 0.2, 0.74, 0.52, 0.8, 0], [0.46, 0.52, 0.46, 0.54, 0.64, 0.54, 1]] : []),
  ]],
};
for (const [crop, c] of Object.entries(CROPS))
  for (let s = 0; s < STAGES; s++) {
    const [color, tiles, boxes] = CROP_LOOK[crop];
    PARTS.push([id++, `${crop}_${s}`, c.name, 'plant', 0.1, 1, 1, color, 'decor', { part: true, shape: 'plant', crop, stage: s, drop: s === STAGES - 1 ? crop : c.seed, tiles: tiles(s), boxes: boxes(s) }]);
  }

// ------------------------------------------------------------------ Baustoffe der Orte auf den Planeten (seit 0.12)
part('steel', 'Stahlwand', 'rock', 5, 2, 12, '#9aa3ab', { tiles: ['metal'] });
part('steel_dark', 'Dunkle Stahlwand', 'rock', 5, 2, 12, '#4b4f57', { tiles: ['metal_dark'] });
part('container', 'Containerwand', 'rock', 5, 2, 12, '#e0702a', { tiles: ['container_orange'] });
part('lightbox', 'Leuchtblock', 'rock', 2, 1, 15, '#fff1c9', { tiles: [{ t: 'borax', c: '#fff6dc' }] });
part('lightbox_off', 'Leuchtblock', 'rock', 2, 1, 15, '#59616a', { drop: 'lightbox', tiles: [{ t: 'borax', c: '#59616a' }] });
part('screen', 'Bildschirm', 'rock', 2, 1, 15, '#2a8f9a', { tiles: ['screen'] });
part('cloth_red', 'Roter Stoff', 'soil', 0.8, 1, 4, '#c0282d', { tiles: ['wool_red'] });
part('cloth_white', 'Weißer Stoff', 'soil', 0.8, 1, 4, '#e9e4d8', { tiles: ['wool_white'] });
// Schmuckkristalle: sehen wertvoll aus, sind aber kein Erz
for (const [key, name, c] of [['teal', 'Türkiser Kristall', '#8cfff2'], ['pink', 'Rosa Kristall', '#ff86e2'], ['blue', 'Blauer Kristall', '#86c2ff'], ['violet', 'Violetter Kristall', '#b392ff'], ['amber', 'Bernsteinfarbener Kristall', '#ffb866']])
  part('crystal_' + key, name, 'rock', 2, 1, 12, c, { tiles: [{ t: 'diamond', c }] });
for (const [key, name, c, t] of [['cap_pink', 'Rosa Pilzhut', '#ff8ac0', 'snow'], ['cap_teal', 'Türkiser Pilzhut', '#62f0d8', 'snow'], ['cap_spot', 'Heller Pilzhut', '#fff4dc', 'snow'], ['stem', 'Pilzstiel', '#fff0dc', 'limestone']])
  part(key, name, 'soil', 0.8, 1, 4, c, { tiles: [{ t, c }] });
PARTS.push([id++, 'lightbridge', 'Lichtbrücke', 'rock', 0.6, 1, 1, '#7ff3ee', null, { see: 'glass_cyan', drop: 'none' }]);
part('lantern', 'Alte Laterne', 'rock', 0.8, 1, 10, '#ffc45a', { shape: 'furniture', tiles: ['lamp', 'metal_dark'], boxes: [[0.27, 0, 0.27, 0.73, 0.7, 0.73], [0.22, 0.7, 0.22, 0.78, 0.78, 0.78, 1], [0.45, 0.78, 0.45, 0.55, 1, 0.55, 1]] });
part('plaster', 'Heller Putz', 'rock', 1.5, 1, 4, '#ece4d2', { tiles: [{ t: 'limestone', c: '#fffaf0' }] });
part('hay', 'Strohballen', 'soil', 0.8, 1, 5, '#d9b04a', { tiles: [['hay_top', 'hay_side', 'hay_top']] });
part('rail_z', 'Alte Schiene', 'rock', 0.8, 1, 6, '#8a8f98', { shape: 'furniture', tiles: ['metal', 'planks_dark'], boxes: [[0.2, 0.06, 0, 0.29, 0.14, 1], [0.71, 0.06, 0, 0.8, 0.14, 1], [0.08, 0, 0.1, 0.92, 0.06, 0.28, 1], [0.08, 0, 0.6, 0.92, 0.06, 0.78, 1]] });
part('cart', 'Alte Lore', 'rock', 1.5, 1, 20, '#5b616a', {
  shape: 'furniture', tiles: ['metal_dark', 'coal'],
  boxes: [[0.08, 0.2, 0.02, 0.92, 0.3, 0.98], [0.04, 0.3, 0, 0.14, 0.86, 1], [0.86, 0.3, 0, 0.96, 0.86, 1], [0.14, 0.3, 0, 0.86, 0.86, 0.1], [0.14, 0.3, 0.9, 0.86, 0.86, 1], [0.14, 0.3, 0.1, 0.86, 0.74, 0.9, 1], [0.16, 0, 0.12, 0.26, 0.22, 0.34], [0.74, 0, 0.12, 0.84, 0.22, 0.34], [0.16, 0, 0.66, 0.26, 0.22, 0.88], [0.74, 0, 0.66, 0.84, 0.22, 0.88]],
});

// ------------------------------------------------------------------ Die Welt in der Tiefe (seit 0.17, src/world/deep)
for (const [key, name, c] of [['white', 'Weißer Kristall', '#c9d2e6'], ['green', 'Grüner Kristall', '#9df07a'], ['red', 'Roter Kristall', '#ff6a6a']])
  part('crystal_' + key, name, 'rock', 2, 1, 12, c, { tiles: [{ t: 'diamond', c }] });
part('deepmoss', 'Tiefenmoos', 'soil', 0.8, 1, 4, '#3f8f62', { tiles: [{ t: 'grass', c: '#3f8f62' }] });
part('glowmoss', 'Leuchtmoos', 'soil', 0.8, 1, 6, '#5fe6c0', { tiles: [{ t: 'grass', c: '#5fe6c0' }] });
part('oldbrick', 'Alter Tiefenziegel', 'rock', 6, 2, 14, '#7f9aa0', { tiles: [{ t: 'stonebrick', c: '#a9ccd2' }] });
part('oldbrick_dark', 'Dunkler Tiefenziegel', 'rock', 6, 2, 14, '#46545e', { tiles: [{ t: 'stonebrick', c: '#5f7280' }] });
part('oldgold', 'Goldverzierung', 'rock', 6, 2, 60, '#e2b84a', { tiles: ['goldblock'] });
// Tropfsteine: von unten und von oben
part('drip_up', 'Tropfstein', 'rock', 1.5, 1, 6, '#cfc6b4', { shape: 'furniture', drop: 'drip_up', tiles: ['limestone'], boxes: [[0.16, 0, 0.16, 0.84, 0.3, 0.84], [0.27, 0.3, 0.27, 0.73, 0.65, 0.73], [0.39, 0.65, 0.39, 0.61, 1, 0.61]] });
part('drip_down', 'Tropfstein', 'rock', 1.5, 1, 6, '#cfc6b4', { shape: 'furniture', drop: 'drip_up', tiles: ['limestone'], boxes: [[0.16, 0.7, 0.16, 0.84, 1, 0.84], [0.27, 0.35, 0.27, 0.73, 0.7, 0.73], [0.39, 0, 0.39, 0.61, 0.35, 0.61]] });
part('glowcap', 'Leuchtpilz', 'plant', 0.1, 1, 3, '#7ff0e0', {
  shape: 'plant', tiles: [{ t: 'snow', c: '#7ff0e0' }, { t: 'limestone', c: '#e8f4ee' }],
  boxes: [[0.44, 0, 0.44, 0.56, 0.42, 0.56, 1], [0.28, 0.38, 0.28, 0.72, 0.52, 0.72, 0], [0.36, 0.52, 0.36, 0.64, 0.6, 0.64, 0], [0.14, 0, 0.66, 0.22, 0.2, 0.74, 1], [0.08, 0.18, 0.6, 0.28, 0.27, 0.8, 0], [0.74, 0, 0.2, 0.8, 0.26, 0.26, 1], [0.68, 0.24, 0.14, 0.86, 0.32, 0.32, 0]],
});
part('glowvine', 'Leuchtranke', 'plant', 0.1, 1, 3, '#58d8a0', {
  shape: 'plant', tiles: [{ t: 'blossom', c: '#9dffd8' }, { t: 'leaf', c: '#3f9a6a' }],
  boxes: [[0.47, 0, 0.47, 0.53, 1, 0.53, 1], [0.34, 0.68, 0.42, 0.48, 0.8, 0.56, 1], [0.52, 0.4, 0.46, 0.68, 0.5, 0.6, 1], [0.4, 0.14, 0.4, 0.6, 0.3, 0.6, 0]],
});
/** Verschlossene Tore der Tiefe: Nur Schlüssel oder Rätsel öffnen sie */
for (const dir of ['n', 'e'])
  part(`oldgate_${dir}`, 'Altes Tor', 'rock', 1, 1, 0, '#e2b84a', {
    shape: 'furniture', dir, drop: 'none', unbreakable: true, tiles: ['metal_dark', 'goldblock'],
    boxes: [...[0.06, 0.29, 0.52, 0.75].map((x) => [x, 0, 0.42, x + 0.19, 1, 0.58]), [0, 0.12, 0.38, 1, 0.24, 0.62, 1], [0, 0.76, 0.38, 1, 0.88, 0.62, 1]],
  });
part('oldwall', 'Versiegelte Mauer', 'rock', 1, 1, 0, '#3c4a55', { drop: 'none', unbreakable: true, tiles: [{ t: 'stonebrick', c: '#4e6070' }] });
/** Mineralstufe: ergibt beim Abbau ein einzigartiges Mineral (Minerals.js) */
part('mineral', 'Mineralstufe', 'rock', 3, 1, 0, '#d8c8ff', {
  shape: 'furniture', drop: 'none', tiles: [{ t: 'diamond', c: '#e6dcff' }, 'granite'],
  boxes: [[0.1, 0, 0.12, 0.9, 0.2, 0.88, 1], [0.38, 0.2, 0.36, 0.64, 0.92, 0.62], [0.18, 0.2, 0.5, 0.4, 0.6, 0.72], [0.6, 0.2, 0.22, 0.8, 0.68, 0.42], [0.24, 0.2, 0.2, 0.4, 0.46, 0.36], [0.62, 0.2, 0.62, 0.78, 0.44, 0.78]],
});
/** Vitrine: zeigt ein Mineral (state.showcases) */
part('showcase', 'Vitrine', 'wood', 1.5, 1, 40, '#7a4a2a', {
  shape: 'furniture', tiles: ['planks_dark', 'goldblock', { t: 'wool_white', c: '#2c2f45' }],
  // ohne Scheiben: Durch gemaltes Glas war das Muster der Steine kaum zu erkennen
  boxes: [
    [0.04, 0, 0.04, 0.96, 0.3, 0.96], [0.1, 0.35, 0.1, 0.9, 0.365, 0.9, 2], [0.02, 0.3, 0.02, 0.98, 0.35, 0.98, 1], [0.02, 0.95, 0.02, 0.98, 1, 0.98, 1],
    ...[[0.02, 0.02], [0.93, 0.02], [0.02, 0.93], [0.93, 0.93]].map(([x, z]) => [x, 0.35, z, x + 0.05, 0.95, z + 0.05, 1]),
  ],
});

/** Was beim Setzen nach Blickrichtung gedreht wird: Gegenstand -> Blockschlüssel */
export const PART_PLACE = {
  sign: (d) => `sign_${d}`,
  chair: (d) => `chair_${d}`,
  shelf: (d) => `shelf_${d}`,
  belt2: (d) => `belt2_${d}`,
  belt3: (d) => `belt3_${d}`,
  ...Object.fromEntries(Object.entries(CROPS).map(([k, c]) => [c.seed, () => `${k}_0`])),
  ...Object.fromEntries(['planks', 'planks_dark', 'metal'].map((m) => [`window_${m}`, (d) => `window_${m}_${d === 'n' || d === 's' ? 'n' : 'e'}`])),
};
/** Rezepte für die Kreissäge (Holz) und den Steinmetz (Stein) */
export const PART_SAWS = [
  { key: 'slab_planks', in: { planks: 1 }, out: 2 },
  { key: 'slab_planks_dark', in: { planks_dark: 1 }, out: 2 },
  { key: 'fence_planks', in: { planks: 2 }, out: 3 },
  { key: 'fence_planks_dark', in: { planks_dark: 2 }, out: 3 },
  { key: 'sign', in: { planks: 1 }, out: 1 },
  { key: 'table', in: { planks: 3 }, out: 1 },
  { key: 'chair', in: { planks: 2 }, out: 1 },
  { key: 'shelf', in: { planks_dark: 3 }, out: 1 },
  { key: 'barrel', in: { planks_dark: 3 }, out: 1 },
  { key: 'crate', in: { planks: 3 }, out: 1 },
  { key: 'showcase', in: { planks_dark: 2, glass: 2, gold_bar: 1 }, out: 1 },
];
export const PART_MASONRY = [
  { key: 'slab_stone', in: { stone: 1 }, out: 2 },
  { key: 'slab_stonebrick', in: { stonebrick: 1 }, out: 2 },
  { key: 'slab_limebrick', in: { limebrick: 1 }, out: 2 },
  { key: 'slab_granitebrick', in: { granitebrick: 1 }, out: 2 },
];
/** Körper der Riesenkristalle: unsichtbar, aber fest. Gezeichnet werden sie glatt (deep/CrystalView.js) */
for (const [key, drop, c] of [['bigcrystal', 'crystal_violet', '#a07cff'], ['bigcrystal_rose', 'crystal_pink', '#ff9ae0']])
  part(key, 'Riesenkristall', 'rock', 3, 1, 12, c, { shape: 'furniture', drop, tiles: [{ t: 'diamond', c }], boxes: [], hit: [[0, 0, 0, 1, 1, 1]] });

// ------------------------------------------------------------------ Vorago, der Planet mit dem Abgrund (seit 0.18)
// prettier-ignore
for (const [key, name, type, hp, tier, value, color, tex, tint, extra] of [
  ['rimmoss',    'Kragenmoos',      'soil', 2,     2,  6,     '#7fae58', 'grass',      '#86b65c'],
  ['rimearth',   'Kragenerde',      'soil', 2,     2,  6,     '#8a6a4c', 'dirt',       '#e0c0a0'],
  ['rimstone',   'Kragenfels',      'rock', 9000,  14, 1200,  '#cdb894', 'limestone',  '#cdb894'],
  ['rootrock',   'Wurzelgestein',   'rock', 9000,  14, 1200,  '#7d8a56', 'tuff',       '#a2b878'],
  ['mistrock',   'Dunstfels',       'rock', 9000,  14, 1200,  '#9fb4c2', 'gneiss',     '#cfe4f2'],
  ['cupstone',   'Kelchstein',      'rock', 9000,  14, 1200,  '#d79aa6', 'limestone',  '#dc9cab'],
  ['stillrock',  'Stillstein',      'rock', 9000,  14, 1200,  '#6fb6bd', 'resonite',   '#86c6cc'],
  ['bellrock',   'Glockenstein',    'rock', 9000,  14, 1200,  '#c79a52', 'pegmatite',  '#e0b87a'],
  ['starrock',   'Sternenfels',     'rock', 9000,  14, 1200,  '#3b3f78', 'cryoslate',  '#8488d8'],
  ['cupmoss',    'Kelchmoos',       'soil', 2,     2,  8,     '#e88fb4', 'grass',      '#e893b8'],
  ['stillmoss',  'Stillmoos',       'soil', 2,     2,  8,     '#58c0b8', 'grass',      '#62cfc6'],
  ['bellmoss',   'Goldmoos',        'soil', 2,     2,  8,     '#d8b04e', 'grass',      '#e0b956'],
  ['starmoss',   'Sternmoos',       'soil', 2,     2,  8,     '#6a62d0', 'grass',      '#7a72e0'],
  ['sunstone',   'Sonnenstein',     'ore',  9200,  14, 14000, '#ff9a4a', 'fireopal',   '#ffd9a8'],
  ['rootamber',  'Wurzelharz',      'ore',  9200,  14, 14000, '#e0a030', 'amber',      '#ffe0a0'],
  ['verdelite',  'Verdelith',       'ore',  9200,  14, 14000, '#4fc08a', 'emerald',    '#d8ffe8'],
  ['mistpearl',  'Nebelperle',      'ore',  9200,  14, 14000, '#e6eef6', 'borax',      '#dcecff'],
  ['kunzite',    'Kunzit',          'ore',  9200,  14, 14000, '#ff8fc8', 'potash',     '#ffb4e0'],
  ['larimar',    'Larimar',         'ore',  9200,  14, 14000, '#5fd0e8', 'aquamarine', '#b4f4ff'],
  ['bellore',    'Glockenerz',      'ore',  9200,  14, 14000, '#e8b048', 'gold',       '#ffd090', { metal: true }],
  ['starshard',  'Sternsplitter',   'ore',  9200,  14, 14000, '#aab4ff', 'diamond',    '#b0b8ff', { glow: true }],
  ['nightopal',  'Nachtopal',       'ore',  9200,  14, 14000, '#8a5cf0', 'sporecap',   '#c8b4ff', { glow: true }],
])
  part(key, name, type, hp, tier, value, color, { spot: color, tiles: [{ t: tex, c: tint }], ...extra });
/** Pflanzen des Abgrunds: leuchtende Blüten und was von der Decke hängt */
part('lanternbloom', 'Laternenblume', 'plant', 0.1, 1, 4, '#ffd27a', {
  shape: 'plant', tiles: [{ t: 'snow', c: '#ffb52e' }, { t: 'leaf', c: '#5f9a4e' }],
  boxes: [[0.47, 0, 0.47, 0.53, 0.7, 0.53, 1], [0.47, 0.66, 0.36, 0.53, 0.72, 0.5, 1], [0.38, 0.36, 0.22, 0.62, 0.64, 0.46, 0], [0.42, 0.3, 0.26, 0.58, 0.36, 0.42, 0], [0.24, 0, 0.6, 0.3, 0.34, 0.66, 1], [0.18, 0.3, 0.54, 0.36, 0.46, 0.72, 0], [0.56, 0, 0.6, 0.8, 0.06, 0.8, 1]],
});
part('skychalice', 'Himmelskelch', 'plant', 0.1, 1, 4, '#ffb0d8', {
  shape: 'plant', tiles: [{ t: 'snow', c: '#ff86c2' }, { t: 'leaf', c: '#6aa884' }],
  boxes: [[0.46, 0, 0.46, 0.54, 0.4, 0.54, 1], [0.36, 0.4, 0.36, 0.64, 0.48, 0.64, 0], [0.28, 0.48, 0.28, 0.72, 0.56, 0.72, 0], [0.24, 0.56, 0.24, 0.32, 0.72, 0.76, 0], [0.68, 0.56, 0.24, 0.76, 0.72, 0.76, 0], [0.32, 0.56, 0.24, 0.68, 0.72, 0.32, 0], [0.32, 0.56, 0.68, 0.68, 0.72, 0.76, 0], [0.12, 0, 0.3, 0.4, 0.08, 0.5, 1]],
});
part('starlichen', 'Sternflechte', 'plant', 0.1, 1, 4, '#9fb0ff', {
  shape: 'plant', tiles: [{ t: 'snow', c: '#8ea6ff' }, { t: 'leaf', c: '#4a4a98' }],
  boxes: [[0.1, 0, 0.1, 0.9, 0.04, 0.9, 1], [0.2, 0.04, 0.2, 0.32, 0.24, 0.32, 0], [0.6, 0.04, 0.24, 0.74, 0.16, 0.38, 0], [0.34, 0.04, 0.6, 0.46, 0.34, 0.72, 0], [0.7, 0.04, 0.68, 0.8, 0.22, 0.78, 0], [0.48, 0.04, 0.42, 0.56, 0.12, 0.5, 0]],
});
part('dangleroot', 'Hängewurzel', 'plant', 0.1, 1, 3, '#8a7048', {
  shape: 'plant', tiles: [{ t: 'log_side', c: '#cdb088' }, { t: 'leaf', c: '#7fae58' }],
  boxes: [[0.45, 0, 0.45, 0.55, 1, 0.55, 0], [0.24, 0.3, 0.6, 0.3, 1, 0.66, 0], [0.66, 0.5, 0.28, 0.72, 1, 0.34, 0], [0.34, 0.12, 0.38, 0.5, 0.24, 0.52, 1], [0.54, 0.6, 0.5, 0.7, 0.72, 0.64, 1]],
});
/** Relikte: Fundstücke eines vergessenen Volkes, je Ring eine Art. Sie liegen selten auf den Terrassen. */
const PLINTH = [0.18, 0, 0.18, 0.82, 0.14, 0.82, 1];
function relic([key, name, value, color, tiles, boxes]) {
  part(key, name, 'rock', 2, 1, value, color, { shape: 'furniture', tiles, boxes: [PLINTH, ...boxes] });
  return key;
}
// prettier-ignore
export const RELICS = [
  ['relic_compass', 'Relikt: Kompass ohne Nadel',  5e5,  '#e2b84a', ['goldblock', 'stonebrick', { t: 'diamond', c: '#8fe6ff' }], [[0.26, 0.2, 0.42, 0.74, 0.28, 0.58], [0.26, 0.72, 0.42, 0.74, 0.8, 0.58], [0.2, 0.26, 0.42, 0.28, 0.74, 0.58], [0.72, 0.26, 0.42, 0.8, 0.74, 0.58], [0.42, 0.42, 0.42, 0.58, 0.58, 0.58, 2]]],
  ['relic_seed',    'Relikt: Ewiger Keimling',     8e5,  '#8fe07a', [{ t: 'leaf', c: '#8fe07a' }, 'stonebrick', { t: 'diamond', c: '#c8ffb0' }], [[0.36, 0.14, 0.36, 0.64, 0.46, 0.64, 2], [0.46, 0.46, 0.46, 0.54, 0.7, 0.54], [0.54, 0.62, 0.44, 0.8, 0.7, 0.56], [0.22, 0.54, 0.44, 0.46, 0.62, 0.56]]],
  ['relic_prism',   'Relikt: Nebelprisma',         1.2e6, '#dcecff', [{ t: 'diamond', c: '#e8f2ff' }, 'stonebrick'], [[0.32, 0.24, 0.32, 0.68, 0.44, 0.68], [0.38, 0.44, 0.38, 0.62, 0.66, 0.62], [0.44, 0.66, 0.44, 0.56, 0.84, 0.56], [0.42, 0.14, 0.42, 0.58, 0.24, 0.58]]],
  ['relic_cup',     'Relikt: Kelch der Gärtner',   1.8e6, '#ff9ccc', [{ t: 'marble', c: '#ffb4d8' }, 'stonebrick', { t: 'diamond', c: '#9fe8ff' }], [[0.44, 0.14, 0.44, 0.56, 0.42, 0.56], [0.3, 0.42, 0.3, 0.7, 0.5, 0.7], [0.24, 0.5, 0.24, 0.32, 0.78, 0.76], [0.68, 0.5, 0.24, 0.76, 0.78, 0.76], [0.32, 0.5, 0.24, 0.68, 0.78, 0.32], [0.32, 0.5, 0.68, 0.68, 0.78, 0.76], [0.32, 0.5, 0.32, 0.68, 0.7, 0.68, 2]]],
  ['relic_mirror',  'Relikt: Spiegel der Stille',  2.6e6, '#6fd8e0', [{ t: 'goldblock', c: '#bfe8e8' }, 'stonebrick', { t: 'diamond', c: '#a8f8ff' }], [[0.24, 0.14, 0.44, 0.32, 0.9, 0.56], [0.68, 0.14, 0.44, 0.76, 0.9, 0.56], [0.32, 0.82, 0.44, 0.68, 0.9, 0.56], [0.32, 0.14, 0.44, 0.68, 0.22, 0.56], [0.32, 0.22, 0.48, 0.68, 0.82, 0.52, 2]]],
  ['relic_bell',    'Relikt: Stumme Glocke',       3.8e6, '#ffcf5a', ['goldblock', 'stonebrick', 'metal_dark'], [[0.42, 0.8, 0.42, 0.58, 0.9, 0.58, 2], [0.36, 0.62, 0.36, 0.64, 0.8, 0.64], [0.3, 0.38, 0.3, 0.7, 0.62, 0.7], [0.24, 0.26, 0.24, 0.76, 0.38, 0.76], [0.45, 0.16, 0.45, 0.55, 0.26, 0.55, 2]]],
  ['relic_star',    'Relikt: Gefangener Stern',    5.5e6, '#c4ccff', [{ t: 'diamond', c: '#d8deff' }, 'stonebrick', 'metal_dark'], [[0.4, 0.38, 0.4, 0.6, 0.72, 0.6], [0.3, 0.46, 0.4, 0.7, 0.64, 0.6], [0.4, 0.46, 0.3, 0.6, 0.64, 0.7], [0.22, 0.14, 0.22, 0.28, 0.9, 0.28, 2], [0.72, 0.14, 0.72, 0.78, 0.9, 0.78, 2], [0.72, 0.14, 0.22, 0.78, 0.9, 0.28, 2], [0.22, 0.14, 0.72, 0.28, 0.9, 0.78, 2], [0.22, 0.86, 0.22, 0.78, 0.92, 0.78, 2]]],
].map(relic);
// prettier-ignore
const MORE = [
  ['relic_shard',     'Relikt: Beschriftete Scherbe',  9e4,   '#c98a5a', [{ t: 'marble', c: '#d99a68' }, 'stonebrick', { t: 'diamond', c: '#7fd8e8' }], [[0.26, 0.14, 0.44, 0.74, 0.44, 0.54], [0.34, 0.44, 0.44, 0.66, 0.62, 0.54], [0.44, 0.62, 0.44, 0.56, 0.72, 0.54], [0.36, 0.24, 0.42, 0.42, 0.4, 0.56, 2], [0.48, 0.24, 0.42, 0.62, 0.3, 0.56, 2], [0.48, 0.36, 0.42, 0.54, 0.54, 0.56, 2]]],
  ['relic_lamp',      'Relikt: Lampe der ersten Taucher', 1.6e5, '#ffca70', ['metal_dark', 'stonebrick', { t: 'lamp', c: '#ffd890' }], [[0.32, 0.14, 0.32, 0.68, 0.22, 0.68], [0.36, 0.22, 0.36, 0.64, 0.56, 0.64, 2], [0.32, 0.56, 0.32, 0.68, 0.64, 0.68], [0.3, 0.2, 0.3, 0.36, 0.6, 0.36], [0.64, 0.2, 0.64, 0.7, 0.6, 0.7], [0.64, 0.2, 0.3, 0.7, 0.6, 0.36], [0.3, 0.2, 0.64, 0.36, 0.6, 0.7], [0.38, 0.72, 0.46, 0.62, 0.78, 0.54], [0.38, 0.64, 0.46, 0.44, 0.72, 0.54], [0.56, 0.64, 0.46, 0.62, 0.72, 0.54]]],
  ['relic_hourglass', 'Relikt: Stehende Sanduhr',      9e6,   '#ffe08a', ['goldblock', 'stonebrick', { t: 'diamond', c: '#fff0b8' }], [[0.26, 0.14, 0.26, 0.74, 0.22, 0.74], [0.26, 0.84, 0.26, 0.74, 0.92, 0.74], [0.34, 0.22, 0.34, 0.66, 0.44, 0.66, 2], [0.45, 0.44, 0.45, 0.55, 0.62, 0.55, 2], [0.34, 0.62, 0.34, 0.66, 0.84, 0.66, 2], [0.27, 0.22, 0.27, 0.32, 0.84, 0.32], [0.68, 0.22, 0.68, 0.73, 0.84, 0.73], [0.68, 0.22, 0.27, 0.73, 0.84, 0.32], [0.27, 0.22, 0.68, 0.32, 0.84, 0.73]]],
  ['relic_crown',     'Relikt: Krone ohne König',      1.3e7, '#ffc94a', ['goldblock', { t: 'marble', c: '#7a2f4a' }, { t: 'diamond', c: '#c06bff' }], [[0.24, 0.14, 0.24, 0.76, 0.24, 0.76, 1], [0.24, 0.24, 0.24, 0.76, 0.42, 0.32], [0.24, 0.24, 0.68, 0.76, 0.42, 0.76], [0.24, 0.24, 0.32, 0.32, 0.42, 0.68], [0.68, 0.24, 0.32, 0.76, 0.42, 0.68], [0.24, 0.42, 0.24, 0.34, 0.6, 0.34], [0.66, 0.42, 0.24, 0.76, 0.6, 0.34], [0.24, 0.42, 0.66, 0.34, 0.6, 0.76], [0.66, 0.42, 0.66, 0.76, 0.6, 0.76], [0.44, 0.42, 0.22, 0.56, 0.7, 0.32], [0.45, 0.3, 0.2, 0.55, 0.38, 0.24, 2]]],
  ['relic_heart',     'Relikt: Herz des Abgrunds',     2.4e7, '#ff5a7a', [{ t: 'diamond', c: '#ff5a7a' }, 'goldblock', { t: 'diamond', c: '#ffd0da' }], [[0.36, 0.3, 0.4, 0.64, 0.46, 0.6], [0.28, 0.46, 0.38, 0.72, 0.7, 0.62], [0.28, 0.7, 0.4, 0.46, 0.8, 0.6], [0.54, 0.7, 0.4, 0.72, 0.8, 0.6], [0.44, 0.2, 0.44, 0.56, 0.3, 0.56], [0.44, 0.5, 0.36, 0.56, 0.62, 0.64, 2]]],
  ['relic_eye',       'Relikt: Auge der Tiefe',        2.4e7, '#7fe8ff', [{ t: 'marble', c: '#f0f6ff' }, 'goldblock', { t: 'diamond', c: '#38c8ff' }], [[0.3, 0.3, 0.3, 0.7, 0.7, 0.7], [0.36, 0.24, 0.36, 0.64, 0.76, 0.64], [0.38, 0.38, 0.26, 0.62, 0.62, 0.3, 2], [0.38, 0.38, 0.7, 0.62, 0.62, 0.74, 2], [0.26, 0.38, 0.38, 0.3, 0.62, 0.62, 2], [0.7, 0.38, 0.38, 0.74, 0.62, 0.62, 2], [0.44, 0.14, 0.44, 0.56, 0.24, 0.56, 1]]],
  ['relic_feather',   'Relikt: Feder des Himmelsschreiters', 2.4e7, '#b8f0ff', [{ t: 'snow', c: '#cdf4ff' }, 'goldblock', { t: 'diamond', c: '#6ad8ff' }], [[0.47, 0.14, 0.47, 0.53, 0.94, 0.53, 2], [0.36, 0.3, 0.48, 0.47, 0.72, 0.52], [0.53, 0.36, 0.48, 0.66, 0.78, 0.52], [0.4, 0.72, 0.48, 0.47, 0.88, 0.52], [0.53, 0.78, 0.48, 0.6, 0.9, 0.52], [0.31, 0.36, 0.48, 0.36, 0.62, 0.52], [0.66, 0.44, 0.48, 0.7, 0.68, 0.52]]],
];
MORE.forEach(relic);
// Schienen quer dazu (Bergwerke im Abenteuer, seit 0.19)
part('rail_x', 'Alte Schiene', 'rock', 0.8, 1, 6, '#8a8f98', { shape: 'furniture', tiles: ['metal', 'planks_dark'], boxes: [[0, 0.06, 0.2, 1, 0.14, 0.29], [0, 0.06, 0.71, 1, 0.14, 0.8], [0.1, 0, 0.08, 0.28, 0.06, 0.92, 1], [0.6, 0, 0.08, 0.78, 0.06, 0.92, 1]] });
/** Relikte nach Seltenheit: was es ist, Farbe der Meldung und was die einzigartigen bewirken, solange man sie trägt */
export const RELIC_TIERS = [
  { name: 'Fundstück', keys: ['relic_shard', 'relic_lamp'] },
  { name: 'Selten', keys: RELICS },
  { name: 'Kostbar', keys: ['relic_hourglass', 'relic_crown'] },
  { name: 'Einzigartig', keys: ['relic_heart', 'relic_eye', 'relic_feather'] },
];
export const RELIC_POWER = {
  relic_heart: 'Im Rucksack: Der Fluch lässt dir viel mehr Spielraum.',
  relic_eye: 'Im Rucksack: Relikte in deiner Nähe funkeln und klingen.',
  relic_feather: 'Im Rucksack: Die Leertaste trägt dich im ganzen Schacht langsam nach oben.',
};
export const relicTier = (key) => RELIC_TIERS.findIndex((t) => t.keys.includes(key));
