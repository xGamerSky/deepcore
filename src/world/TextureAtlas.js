/**
 * Prozeduraler Textur-Atlas (Platzhalter-Assets).
 * Jede Blockart bekommt eine 32×32-Kachel im stilisierten Pixel-Look.
 * Später können hier echte Texturen aus public/assets/textures geladen werden.
 */
import { DynamicTexture, Texture } from '../core/babylon.js';
import { BLOCKS, BLOCK_BY_KEY } from './BlockRegistry.js';
import { ART, makeDraw, isoBlockIcon } from './BlockArt.js';
import { drawDecorTexture } from './DecorBlocks.js';
import { DECOR, DECOR_ID } from './DecorIds.js';

import { TILE, ATLAS_COLS, ATLAS_ROWS } from './AtlasLayout.js';
export { TILE, ATLAS_COLS, ATLAS_ROWS };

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

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const shade = ([r, g, b], f) => `rgb(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0})`;

/** Zeichnet eine Kachel in einen 2D-Kontext */
export function drawTile(ctx, ox, oy, pattern, color, spot, seed) {
  // Eigenes Block-Design vorhanden?
  if (ART[pattern]) {
    ART[pattern](makeDraw(ctx, ox, oy, seed), color);
    return;
  }
  // Stämme & Laub: Deko-Design (pattern = 'decor:<Texturname>')
  if (pattern.startsWith('decor:')) {
    drawDecorTexture(pattern.slice(6), ctx, ox, oy, 1000 + seed * 31);
    return;
  }
  const R = rng(seed * 7919 + 13);
  const base = hexToRgb(color);
  const px = (x, y, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(ox + x, oy + y, 1, 1);
  };
  // Grundrauschen in 2×2-Pixeln für stilisierten Look
  const noiseFill = (rgb, amount) => {
    for (let y = 0; y < TILE; y += 2)
      for (let x = 0; x < TILE; x += 2) {
        ctx.fillStyle = shade(rgb, 1 - amount + R() * amount * 2);
        ctx.fillRect(ox + x, oy + y, 2, 2);
      }
  };

  switch (pattern) {
    case 'grass': {
      noiseFill(base, 0.12);
      for (let i = 0; i < 70; i++) px((R() * TILE) | 0, (R() * TILE) | 0, shade(base, R() < 0.5 ? 0.78 : 1.2));
      break;
    }
    case 'grassSide': {
      noiseFill(hexToRgb('#8a5a36'), 0.12);
      const g = hexToRgb('#6db644');
      for (let x = 0; x < TILE; x += 2) {
        const h = 6 + ((R() * 5) | 0);
        for (let y = 0; y < h; y += 2) {
          ctx.fillStyle = shade(g, 0.85 + R() * 0.3);
          ctx.fillRect(ox + x, oy + y, 2, 2);
        }
      }
      break;
    }
    case 'strata': {
      noiseFill(base, 0.08);
      for (let y = 0; y < TILE; y += 8) {
        ctx.fillStyle = shade(base, 0.82);
        ctx.fillRect(ox, oy + y + ((R() * 3) | 0), TILE, 2);
      }
      break;
    }
    case 'fossil': {
      // Gestein mit Knochen-Abdruck (Wirbelsäule + Rippen)
      noiseFill(base, 0.08);
      const bone = hexToRgb(spot || '#f7f2e4');
      const line = (x0, y0, x1, y1) => {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let i = 0; i <= n; i++) {
          const x = Math.round(x0 + ((x1 - x0) * i) / n),
            y = Math.round(y0 + ((y1 - y0) * i) / n);
          px(x, y, shade(bone, 1));
          px(x + 1, y, shade(bone, 0.9));
          px(x, y + 1, shade(base, 0.6));
        }
      };
      line(5, 24, 27, 9); // Wirbelsäule
      for (let i = 0; i < 6; i++) {
        const x = 8 + i * 3.4,
          y = 22 - i * 2.4;
        line(x, y, x + 3, y + 7);
        line(x, y, x - 2, y - 6);
      }
      // Schädel
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 9) px(27 + x, 8 + y, shade(bone, x * x + y * y <= 2 ? 0.75 : 1.05));
      break;
    }
    case 'chest': {
      // Holztruhe mit Metallbändern und goldenem Schloss
      noiseFill(base, 0.1);
      ctx.fillStyle = shade(base, 0.65);
      for (let y = 4; y < TILE; y += 7) ctx.fillRect(ox, oy + y, TILE, 1);
      ctx.fillStyle = '#3a3f47';
      ctx.fillRect(ox, oy, TILE, 3);
      ctx.fillRect(ox, oy + TILE - 3, TILE, 3);
      ctx.fillRect(ox, oy, 3, TILE);
      ctx.fillRect(ox + TILE - 3, oy, 3, TILE);
      ctx.fillRect(ox, oy + 12, TILE, 2);
      const gold = hexToRgb(spot || '#ffd23f');
      ctx.fillStyle = shade(gold, 1);
      ctx.fillRect(ox + 13, oy + 10, 6, 8);
      ctx.fillStyle = shade(gold, 0.7);
      ctx.fillRect(ox + 15, oy + 13, 2, 3);
      break;
    }
    case 'duck': {
      // Gelbes Gummientchen im Würfel-Look: Auge + Schnabel
      noiseFill(base, 0.05);
      ctx.fillStyle = '#1b1b1f';
      ctx.fillRect(ox + 9, oy + 9, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 9, oy + 9, 2, 2);
      ctx.fillStyle = spot || '#ff8c1a';
      ctx.fillRect(ox + 4, oy + 16, 14, 5);
      ctx.fillStyle = shade(hexToRgb(spot || '#ff8c1a'), 0.75);
      ctx.fillRect(ox + 4, oy + 20, 14, 2);
      ctx.fillStyle = shade(base, 0.8);
      ctx.fillRect(ox + 20, oy + 18, 8, 6);
      break;
    }
    case 'cracks':
    case 'speckle':
    case 'brick':
    case 'ore':
    case 'crystal':
    case 'noise':
    default: {
      noiseFill(base, pattern === 'noise' ? 0.14 : 0.1);
      if (pattern === 'cracks' || pattern === 'ore' || pattern === 'crystal') {
        for (let c = 0; c < 3; c++) {
          let x = R() * TILE,
            y = R() * TILE;
          for (let s = 0; s < 9; s++) {
            px(x | 0, y | 0, shade(base, 0.68));
            x += R() * 2 - 0.5;
            y += R() * 2 - 1;
            if (x < 0 || y < 0 || x >= TILE || y >= TILE) break;
          }
        }
      }
      if (pattern === 'brick') {
        ctx.fillStyle = shade(base, 0.6);
        for (let y = 0; y < TILE; y += 8) {
          ctx.fillRect(ox, oy + y, TILE, 1);
          const off = (y / 8) % 2 ? 0 : 8;
          for (let x = off; x < TILE; x += 16) ctx.fillRect(ox + x, oy + y, 1, 8);
        }
      }
      if (pattern === 'speckle' && spot) {
        const s = hexToRgb(spot);
        for (let i = 0; i < 26; i++) {
          const x = (R() * 15) | 0,
            y = (R() * 15) | 0;
          ctx.fillStyle = shade(s, 0.8 + R() * 0.3);
          ctx.fillRect(ox + x * 2, oy + y * 2, 2, 2);
        }
      }
      if (pattern === 'ore' && spot) {
        const s = hexToRgb(spot);
        for (let i = 0; i < 6; i++) {
          const cx = 4 + R() * 24,
            cy = 4 + R() * 24,
            r = 2 + R() * 2.5;
          for (let y = -4; y <= 4; y++)
            for (let x = -4; x <= 4; x++) {
              const d = Math.hypot(x, y);
              if (d < r + 0.8 && d >= r - 0.2) px((cx + x) | 0, (cy + y) | 0, shade(base, 0.45));
              else if (d < r) px((cx + x) | 0, (cy + y) | 0, shade(s, x + y < 0 ? 1.25 : 0.95));
            }
        }
      }
      if (pattern === 'crystal' && spot) {
        const s = hexToRgb(spot);
        for (let i = 0; i < 4; i++) {
          const cx = 5 + R() * 22,
            cy = 5 + R() * 22,
            h = 4 + R() * 4;
          for (let y = -h; y <= h; y++) {
            const w = Math.round((1 - Math.abs(y) / h) * (h * 0.55));
            for (let x = -w; x <= w; x++) px((cx + x) | 0, (cy + y) | 0, shade(s, x < 0 ? 1.25 : 0.85));
          }
        }
      }
    }
  }
}

/**
 * Erstellt den Atlas. Liefert Textur + Kachelzuordnung pro Block (top/side/bottom).
 */
export function createBlockAtlas(scene) {
  const W = TILE * ATLAS_COLS,
    H = TILE * ATLAS_ROWS;
  const tex = new DynamicTexture('blockAtlas', { width: W, height: H }, scene, false, Texture.NEAREST_SAMPLINGMODE);
  tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  const ctx = tex.getContext();
  /** tiles[blockId] = [top, side, bottom] (Kachelindex) */
  const tiles = [];
  let next = 0;
  const place = (pattern, color, spot, seed) => {
    const t = next++;
    drawTile(ctx, (t % ATLAS_COLS) * TILE, Math.floor(t / ATLAS_COLS) * TILE, pattern, color, spot, seed);
    return t;
  };
  for (const b of BLOCKS) {
    if (!b.solid) continue;
    if (b.key.startsWith('belt_')) {
      // Förderband: Pfeil oben, Metallrahmen an den Seiten
      tiles.beltSide ??= place('belt_side', b.color, null, 777);
      tiles[b.id] = [place(b.key, b.color, null, b.id), tiles.beltSide, tiles.beltSide];
    } else if (b.pattern === 'grass') {
      const top = place('grass', b.color, null, b.id);
      const side = place('grassSide', b.color, null, b.id + 100);
      tiles[b.id] = [top, side, null];
    } else if (b.decor) {
      // Stämme & Laub mit den Deko-Texturen (gleiche Kachel wird nur einmal gezeichnet)
      const tex = DECOR[DECOR_ID[b.decor]].tex;
      tiles.decor ??= {};
      const tileOf = (name) => (tiles.decor[name] ??= place('decor:' + name, b.color, null, b.id));
      tiles[b.id] = [tileOf(tex.top), tileOf(tex.side), tileOf(tex.bottom)];
    } else {
      const t = place(ART[b.key] ? b.key : b.pattern, b.color, b.spot, b.id);
      tiles[b.id] = [t, t, t];
    }
  }
  // Grasunterseite = Erde (auch bei den Biom-Grasarten)
  for (const b of BLOCKS) if (b.pattern === 'grass') tiles[b.id][2] = tiles[2][0];
  delete tiles.decor;
  if (next > ATLAS_COLS * ATLAS_ROWS) console.warn(`[atlas] ${next} Kacheln, Platz für ${ATLAS_COLS * ATLAS_ROWS}`);
  tex.update(false);
  return { texture: tex, tiles };
}

/** Einzelne, wiederholbare Textur (für Bodenflächen außerhalb des Grundstücks) */
export function createTileTexture(scene, name, pattern, color, spot = null, seed = 1, repeat = 1) {
  const tex = new DynamicTexture(name, { width: TILE, height: TILE }, scene, false, Texture.NEAREST_SAMPLINGMODE);
  drawTile(tex.getContext(), 0, 0, pattern, color, spot, seed);
  tex.update(false);
  tex.uScale = tex.vScale = repeat;
  // DynamicTexture klemmt standardmäßig – Flüssigkeiten nutzen Welt-UVs und müssen kacheln
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

/** Isometrisches Inventar-Icon eines Blocks (Data-URL) */
export function blockIconUrl(key) {
  const b = BLOCK_BY_KEY[key];
  if (!b) return null;
  const pat = ART[b.key] ? b.key : b.pattern;
  const draw = (p) => (ctx) => drawTile(ctx, 0, 0, p, b.color, b.spot, b.id);
  if (b.decor) {
    const tex = DECOR[DECOR_ID[b.decor]].tex;
    return isoBlockIcon(key, draw('decor:' + tex.top), draw('decor:' + tex.side));
  }
  return b.pattern === 'grass' ? isoBlockIcon(key, draw('grass'), draw('grassSide')) : isoBlockIcon(key, draw(pat));
}
