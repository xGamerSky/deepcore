/**
 * Deko-Blöcke für Gebäude, Bäume und Umgebung (nicht abbaubar).
 * Gleiche 1-m-Blockgröße und gleicher Pixel-Look wie das Terrain.
 *
 * Jeder Block: key, tiles {top, side, bottom} (Texturnamen), glow (leuchtet), solid (Kollision).
 * Texturen werden prozedural gezeichnet (Platzhalter) – siehe TEXTURES unten.
 */
import { DynamicTexture, Texture } from '../core/babylon.js';
import { TILE } from './TextureAtlas.js';

export const DECOR_COLS = 16;
export const DECOR_ROWS = 8;

// ------------------------------------------------------------------ Zeichenhilfen
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgb = ([r, g, b], f = 1) => `rgb(${Math.max(0, Math.min(255, r * f)) | 0},${Math.max(0, Math.min(255, g * f)) | 0},${Math.max(0, Math.min(255, b * f)) | 0})`;

/** Kleiner Pinsel für eine Kachel: alles in 2×2-"Pixeln" für den Minecraft-Look */
function brush(ctx, ox, oy, seed) {
  const R = rng(seed);
  const p = (x, y, c, w = 2, h = 2) => {
    ctx.fillStyle = c;
    ctx.fillRect(ox + x, oy + y, w, h);
  };
  const noise = (base, amt, x0 = 0, y0 = 0, w = TILE, h = TILE) => {
    for (let y = y0; y < y0 + h; y += 2) for (let x = x0; x < x0 + w; x += 2) p(x, y, rgb(base, 1 - amt + R() * amt * 2));
  };
  return { R, p, noise };
}

// ------------------------------------------------------------------ Texturen
const TEXTURES = {
  log_side(ctx, ox, oy, s, color = '#6b4a2b') {
    const { R, p } = brush(ctx, ox, oy, s);
    const base = hex(color);
    for (let x = 0; x < TILE; x += 2) {
      const col = 0.8 + R() * 0.35;
      for (let y = 0; y < TILE; y += 2) p(x, y, rgb(base, col * (0.92 + R() * 0.12)));
    }
    for (let i = 0; i < 5; i++) {
      const x = ((R() * 16) | 0) * 2;
      const y0 = ((R() * 12) | 0) * 2;
      for (let y = y0; y < y0 + 10 && y < TILE; y += 2) p(x, y, rgb(base, 0.55));
    }
  },
  log_top(ctx, ox, oy, s, woodColor = '#b8905a', barkColor = '#5a3d22') {
    const { p } = brush(ctx, ox, oy, s);
    const wood = hex(woodColor);
    for (let y = 0; y < TILE; y += 2)
      for (let x = 0; x < TILE; x += 2) {
        const d = Math.max(Math.abs(x - 15), Math.abs(y - 15));
        const ring = Math.floor(d / 4) % 2;
        p(x, y, d >= 14 ? rgb(hex(barkColor), 1) : rgb(wood, ring ? 0.82 : 1));
      }
  },
  birch_side(ctx, ox, oy, s, color = '#e6e2d3', mark = '#2b2b2b') {
    const { R, p, noise } = brush(ctx, ox, oy, s);
    noise(hex(color), 0.05);
    for (let i = 0; i < 9; i++) {
      const x = ((R() * 14) | 0) * 2,
        y = ((R() * 16) | 0) * 2;
      p(x, y, mark, 4 + ((R() * 3) | 0) * 2, 2);
    }
  },
  birch_top(ctx, ox, oy, s) {
    const { p } = brush(ctx, ox, oy, s);
    for (let y = 0; y < TILE; y += 2)
      for (let x = 0; x < TILE; x += 2) {
        const d = Math.max(Math.abs(x - 15), Math.abs(y - 15));
        p(x, y, d >= 14 ? '#e6e2d3' : rgb(hex('#d8c08a'), Math.floor(d / 4) % 2 ? 0.86 : 1));
      }
  },
  leaves(ctx, ox, oy, s, color = '#3f8f3a', speck = null, specks = 0) {
    const { R, p, noise } = brush(ctx, ox, oy, s);
    const base = hex(color);
    noise(base, 0.14);
    for (let i = 0; i < 26; i++) p(((R() * 16) | 0) * 2, ((R() * 16) | 0) * 2, rgb(base, 0.55));
    for (let i = 0; i < 16; i++) p(((R() * 16) | 0) * 2, ((R() * 16) | 0) * 2, rgb(base, 1.3));
    // Blüten / Früchte
    for (let i = 0; i < specks; i++) p(((R() * 15) | 0) * 2, ((R() * 15) | 0) * 2, speck, 2 + ((R() * 2) | 0) * 2, 2 + ((R() * 2) | 0) * 2);
  },
  palm_side(ctx, ox, oy, s) {
    const { R, p } = brush(ctx, ox, oy, s);
    const base = hex('#a88b5c');
    for (let y = 0; y < TILE; y += 2) {
      const band = Math.floor(y / 6) % 2 ? 0.78 : 1.02;
      for (let x = 0; x < TILE; x += 2) p(x, y, rgb(base, band * (0.92 + R() * 0.12)));
    }
    for (let y = 4; y < TILE; y += 12) p(0, y, rgb(base, 0.55), TILE, 2);
  },
  leaves_birch(ctx, ox, oy, s) {
    TEXTURES.leaves(ctx, ox, oy, s, '#6aa84f');
  },
  leaves_pine(ctx, ox, oy, s) {
    TEXTURES.leaves(ctx, ox, oy, s, '#2e6b4a');
  },
  planks(ctx, ox, oy, s, color = '#b8874f') {
    const { R, p } = brush(ctx, ox, oy, s);
    const base = hex(color);
    for (let b = 0; b < 4; b++) {
      const tone = 0.9 + R() * 0.18;
      for (let y = b * 8; y < b * 8 + 8; y += 2) for (let x = 0; x < TILE; x += 2) p(x, y, rgb(base, tone * (0.95 + R() * 0.08)));
      p(0, b * 8 + 6, rgb(base, 0.6), TILE, 2);
      const seam = ((b * 11 + 6) % 28) + 2;
      p(seam, b * 8, rgb(base, 0.65), 2, 6);
    }
  },
  planks_dark(ctx, ox, oy, s) {
    TEXTURES.planks(ctx, ox, oy, s, '#7a5532');
  },
  cobble(ctx, ox, oy, s, color = '#8e9196', moss = false) {
    const { R, p } = brush(ctx, ox, oy, s);
    const base = hex(color);
    const pts = Array.from({ length: 11 }, () => [R() * TILE, R() * TILE, 0.8 + R() * 0.35]);
    for (let y = 0; y < TILE; y += 2)
      for (let x = 0; x < TILE; x += 2) {
        let d1 = 1e9,
          d2 = 1e9,
          best = 0;
        for (let i = 0; i < pts.length; i++) {
          // kachelbar: Abstand mit Umbruch
          let dx = Math.abs(x - pts[i][0]),
            dy = Math.abs(y - pts[i][1]);
          dx = Math.min(dx, TILE - dx);
          dy = Math.min(dy, TILE - dy);
          const d = dx * dx + dy * dy;
          if (d < d1) {
            d2 = d1;
            d1 = d;
            best = i;
          } else if (d < d2) d2 = d;
        }
        const edge = Math.sqrt(d2) - Math.sqrt(d1) < 2.2;
        let c = rgb(base, edge ? 0.55 : pts[best][2]);
        if (moss && !edge && R() < 0.35) c = rgb(hex('#5a8a3a'), 0.8 + R() * 0.3);
        p(x, y, c);
      }
  },
  mossy(ctx, ox, oy, s) {
    TEXTURES.cobble(ctx, ox, oy, s, '#8e9196', true);
  },
  stonebrick(ctx, ox, oy, s) {
    const { p, noise } = brush(ctx, ox, oy, s);
    const base = hex('#8a8c90');
    noise(base, 0.07);
    for (let r = 0; r < 4; r++) {
      p(0, r * 8 + 6, rgb(base, 0.55), TILE, 2);
      const off = r % 2 ? 0 : 8;
      for (let x = off; x < TILE; x += 16) p(x, r * 8, rgb(base, 0.55), 2, 6);
      p(0, r * 8, rgb(base, 1.15), TILE, 2);
    }
  },
  roof_red(ctx, ox, oy, s, color = '#b0413e') {
    const { R, p } = brush(ctx, ox, oy, s);
    const base = hex(color);
    for (let r = 0; r < 4; r++) {
      for (let y = 0; y < 8; y += 2) {
        const f = 1.15 - y * 0.06;
        for (let x = 0; x < TILE; x += 2) p(x, r * 8 + y, rgb(base, f * (0.94 + R() * 0.1)));
      }
      p(0, r * 8 + 6, rgb(base, 0.55), TILE, 2);
      const off = r % 2 ? 0 : 6;
      for (let x = off; x < TILE; x += 12) p(x, r * 8, rgb(base, 0.6), 2, 6);
    }
  },
  roof_blue(ctx, ox, oy, s) {
    TEXTURES.roof_red(ctx, ox, oy, s, '#3d6bb3');
  },
  glass(ctx, ox, oy, s) {
    const { p } = brush(ctx, ox, oy, s);
    p(0, 0, '#a9d8e6', TILE, TILE);
    p(0, 0, '#e8f7fb', TILE, 2);
    p(0, 30, '#e8f7fb', TILE, 2);
    p(0, 0, '#e8f7fb', 2, TILE);
    p(30, 0, '#e8f7fb', 2, TILE);
    for (let i = 0; i < 4; i++) p(6 + i * 2, 12 - i * 2, '#ffffff');
    for (let i = 0; i < 3; i++) p(18 + i * 2, 24 - i * 2, '#ffffff');
  },
  metal(ctx, ox, oy, s, color = '#a3abb5') {
    const { p, noise } = brush(ctx, ox, oy, s);
    const base = hex(color);
    noise(base, 0.05);
    p(0, 0, rgb(base, 1.18), TILE, 2);
    p(0, 0, rgb(base, 1.18), 2, TILE);
    p(0, 30, rgb(base, 0.7), TILE, 2);
    p(30, 0, rgb(base, 0.7), 2, TILE);
    for (const [x, y] of [
      [4, 4],
      [26, 4],
      [4, 26],
      [26, 26],
    ])
      p(x, y, rgb(base, 0.6));
  },
  metal_dark(ctx, ox, oy, s) {
    TEXTURES.metal(ctx, ox, oy, s, '#4b525c');
  },
  container(ctx, ox, oy, s, color) {
    const { R, p } = brush(ctx, ox, oy, s);
    const base = hex(color);
    for (let x = 0; x < TILE; x += 2) {
      const f = Math.floor(x / 4) % 2 ? 0.78 : 1.05;
      for (let y = 0; y < TILE; y += 2) p(x, y, rgb(base, f * (0.96 + R() * 0.06)));
    }
    p(0, 0, rgb(base, 0.6), TILE, 2);
    p(0, 30, rgb(base, 0.6), TILE, 2);
  },
  container_orange(ctx, ox, oy, s) {
    TEXTURES.container(ctx, ox, oy, s, '#d9732b');
  },
  container_teal(ctx, ox, oy, s) {
    TEXTURES.container(ctx, ox, oy, s, '#1f8f86');
  },
  container_blue(ctx, ox, oy, s) {
    TEXTURES.container(ctx, ox, oy, s, '#2f62a8');
  },
  gold(ctx, ox, oy, s) {
    const { p, noise } = brush(ctx, ox, oy, s);
    noise(hex('#f2c230'), 0.06);
    p(2, 2, '#fff1a6', 12, 2);
    p(2, 2, '#fff1a6', 2, 12);
    p(0, 30, '#b8860b', TILE, 2);
    p(30, 0, '#b8860b', 2, TILE);
  },
  crate(ctx, ox, oy, s) {
    TEXTURES.planks(ctx, ox, oy, s, '#a8783f');
    const { p } = brush(ctx, ox, oy, s + 1);
    const dark = '#5c3d1e';
    p(0, 0, dark, TILE, 4);
    p(0, 28, dark, TILE, 4);
    p(0, 0, dark, 4, TILE);
    p(28, 0, dark, 4, TILE);
    for (let i = 4; i < 28; i += 2) p(i, i, dark);
  },
  wool_red(ctx, ox, oy, s) {
    brush(ctx, ox, oy, s).noise(hex('#c23b33'), 0.07);
  },
  wool_white(ctx, ox, oy, s) {
    brush(ctx, ox, oy, s).noise(hex('#eeeeea'), 0.05);
  },
  lamp(ctx, ox, oy, s) {
    const { R, p } = brush(ctx, ox, oy, s);
    for (let y = 0; y < TILE; y += 2) for (let x = 0; x < TILE; x += 2) p(x, y, rgb(hex('#ffd56b'), 0.85 + R() * 0.3));
    const iron = '#3a3a3a';
    p(0, 0, iron, TILE, 3);
    p(0, 29, iron, TILE, 3);
    p(0, 0, iron, 3, TILE);
    p(29, 0, iron, 3, TILE);
    p(15, 0, iron, 2, TILE);
    p(0, 15, iron, TILE, 2);
  },
  screen(ctx, ox, oy, s) {
    const { R, p } = brush(ctx, ox, oy, s);
    p(0, 0, '#1b1f27', TILE, TILE);
    for (let y = 4; y < 28; y += 2) for (let x = 4; x < 28; x += 2) p(x, y, rgb(hex('#2ee6d6'), y % 6 === 0 ? 1.2 : 0.75 + R() * 0.2));
  },
  hay_side(ctx, ox, oy, s) {
    const { R, p } = brush(ctx, ox, oy, s);
    const base = hex('#d8b13c');
    for (let x = 0; x < TILE; x += 2) for (let y = 0; y < TILE; y += 2) p(x, y, rgb(base, 0.85 + R() * 0.3));
    p(0, 8, '#8a5a2b', TILE, 2);
    p(0, 22, '#8a5a2b', TILE, 2);
  },
  hay_top(ctx, ox, oy, s) {
    const { R, p } = brush(ctx, ox, oy, s);
    for (let x = 0; x < TILE; x += 2) for (let y = 0; y < TILE; y += 2) p(x, y, rgb(hex('#c9a233'), 0.8 + R() * 0.35));
  },
  barrel_side(ctx, ox, oy, s) {
    TEXTURES.planks(ctx, ox, oy, s, '#8a5c34');
    const { p } = brush(ctx, ox, oy, s + 3);
    p(0, 4, '#3d3d3d', TILE, 2);
    p(0, 26, '#3d3d3d', TILE, 2);
  },
  barrel_top(ctx, ox, oy, s) {
    const { p, noise } = brush(ctx, ox, oy, s);
    noise(hex('#7a5232'), 0.08);
    p(0, 0, '#3d3d3d', TILE, 2);
    p(0, 30, '#3d3d3d', TILE, 2);
    p(0, 0, '#3d3d3d', 2, TILE);
    p(30, 0, '#3d3d3d', 2, TILE);
  },
  gravel(ctx, ox, oy, s) {
    const { R, p, noise } = brush(ctx, ox, oy, s);
    noise(hex('#8f8a82'), 0.12);
    for (let i = 0; i < 20; i++) p(((R() * 16) | 0) * 2, ((R() * 16) | 0) * 2, R() < 0.5 ? '#6a655e' : '#b3ada3');
  },
};

// ------------------------------------------------------------------ Baumarten (Stämme & Laub)
/** Stamm: [key, Rinde, Holz innen, Rand oben] */
const WOODS = [
  ['cherry_log', '#4a2b2e', '#c98f86', '#3f2527'],
  ['acacia_log', '#6f6a60', '#c66a2e', '#5e5a52'],
  ['dark_oak_log', '#3f2a17', '#6e4c2c', '#2e1f10'],
  ['redwood_log', '#7a3b24', '#b0603e', '#55281a'],
  ['mangrove_log', '#6a3328', '#a2483a', '#4a2219'],
  ['baobab_log', '#8e7a66', '#b59a78', '#6e5c4a'],
  ['dead_log', '#7d756b', '#a39a8c', '#5f584f'],
  ['willow_log', '#5c5238', '#9c8a5e', '#463e2a'],
];
for (const [key, bark, wood, rim] of WOODS) {
  TEXTURES[key + '_side'] = (ctx, ox, oy, s) => TEXTURES.log_side(ctx, ox, oy, s, bark);
  TEXTURES[key + '_top'] = (ctx, ox, oy, s) => TEXTURES.log_top(ctx, ox, oy, s, wood, rim);
}
TEXTURES.aspen_side = (ctx, ox, oy, s) => TEXTURES.birch_side(ctx, ox, oy, s, '#c9ccbd', '#4a4a3a');
TEXTURES.palm_top = (ctx, ox, oy, s) => TEXTURES.log_top(ctx, ox, oy, s, '#c4a774', '#7d6640');

/** Laub: [key, Farbe, Blüten-/Fruchtfarbe, Anzahl] */
const LEAVES = [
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
];
for (const [key, color, speck, n] of LEAVES) TEXTURES[key] = (ctx, ox, oy, s) => TEXTURES.leaves(ctx, ox, oy, s, color, speck, n);

// Schnee, verschneite Fichtenzweige, Kaktus
TEXTURES.snow = (ctx, ox, oy, s) => {
  const { R, p, noise } = brush(ctx, ox, oy, s);
  noise(hex('#f2f5f8'), 0.04);
  for (let i = 0; i < 10; i++) p(((R() * 16) | 0) * 2, ((R() * 16) | 0) * 2, '#dfe7ef');
};
TEXTURES.pine_snow_side = (ctx, ox, oy, s) => {
  TEXTURES.leaves_pine(ctx, ox, oy, s);
  const { R, p } = brush(ctx, ox, oy, s + 7);
  for (let x = 0; x < TILE; x += 2) {
    const h = 4 + ((R() * 4) | 0) * 2;
    for (let y = 0; y < h; y += 2) p(x, y, rgb(hex('#f2f5f8'), 0.95 + R() * 0.05));
  }
};
TEXTURES.cactus_side = (ctx, ox, oy, s) => {
  const { R, p } = brush(ctx, ox, oy, s);
  const base = hex('#4f8a32');
  for (let x = 0; x < TILE; x += 2) {
    const f = x % 8 === 0 ? 0.7 : x % 8 === 4 ? 1.15 : 1;
    for (let y = 0; y < TILE; y += 2) p(x, y, rgb(base, f * (0.94 + R() * 0.1)));
  }
  for (let i = 0; i < 12; i++) p(((R() * 16) | 0) * 2, ((R() * 16) | 0) * 2, '#e8e2b0');
};
TEXTURES.cactus_top = (ctx, ox, oy, s) => {
  const { p, noise } = brush(ctx, ox, oy, s);
  noise(hex('#6aa84a'), 0.08);
  p(0, 0, '#3f6e28', TILE, 2);
  p(0, 30, '#3f6e28', TILE, 2);
  p(0, 0, '#3f6e28', 2, TILE);
  p(30, 0, '#3f6e28', 2, TILE);
  p(14, 14, '#9cd17a', 4, 4);
};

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
  ['snow', 'snow', 'snow', 'snow'],
];

export const DECOR = [null];
export const DECOR_ID = {};
for (const [key, top, side, bottom, opt = {}] of DEFS) {
  const id = DECOR.length;
  DECOR.push({ id, key, tex: { top, side, bottom }, glow: !!opt.glow, solid: opt.solid !== false });
  DECOR_ID[key] = id;
}

/** Atlas aus allen benötigten Texturen; liefert tiles[id] = [top, side, bottom] */
export function createDecorAtlas(scene) {
  const W = TILE * DECOR_COLS,
    H = TILE * DECOR_ROWS;
  const tex = new DynamicTexture('decorAtlas', { width: W, height: H }, scene, false, Texture.NEAREST_SAMPLINGMODE);
  tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  const ctx = tex.getContext();
  const index = {};
  let next = 0;
  const tileOf = (name) => {
    if (index[name] !== undefined) return index[name];
    const t = next++;
    TEXTURES[name](ctx, (t % DECOR_COLS) * TILE, Math.floor(t / DECOR_COLS) * TILE, 1000 + t * 31);
    return (index[name] = t);
  };
  const tiles = DECOR.map((d) => (d ? [tileOf(d.tex.top), tileOf(d.tex.side), tileOf(d.tex.bottom)] : null));
  tex.update(false);
  return { texture: tex, tiles };
}
