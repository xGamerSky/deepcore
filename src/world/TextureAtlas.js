/**
 * Textur-Atlas aller Blöcke: handgemalte Kacheln (Stil B) aus public/assets/textures/blocks.webp.
 * Bild und Lagetabelle (blockTiles.json) entstehen mit "npm run textures" aus art/textures.
 * Gelände, Gebäude und Icons nutzen denselben Atlas.
 */
import { DynamicTexture, Texture, Color4, Vector4 } from '../core/babylon.js';
import { tileUV, faceTile } from './AtlasLayout.js';
import { BLOCKS, BLOCK_BY_KEY, PLANT_SPEC } from './BlockRegistry.js';
import { isoBlockIcon, hexToRgb } from './BlockArt.js';
import { DECOR, DECOR_ID } from './DecorIds.js';
import SHEET from './blockTiles.json';

/** Mittlere Helligkeit der grauen Kacheln (Gras, Laub), die erst im Spiel gefärbt werden */
const NEUTRAL = 205;
/** Laub aus einer grauen Grundkachel + Farbe */
const LEAF = {
  leaves: ['leaf', '#4a9a2c'],
  leaves_birch: ['leaf', '#7cb648'],
  leaves_acacia: ['leaf', '#80982f'],
  leaves_dark_oak: ['leaf', '#2f6a24'],
  leaves_mangrove: ['leaf', '#45862c'],
  leaves_baobab: ['leaf', '#8aa53a'],
  leaves_aspen: ['leaf', '#e2c43c'],
  leaves_pine: ['needle', '#2f7048'],
  leaves_redwood: ['needle', '#3a6a3c'],
  leaves_cypress: ['needle', '#2f6654'],
  leaves_larch: ['needle', '#d6a733'],
  leaves_cherry: ['blossom', '#ee92bd'],
  leaves_jacaranda: ['blossom', '#a273dc'],
  leaves_olive: ['leaf', '#8a9e76'],
  leaves_magnolia: ['blossom', '#f2cfe0'],
  leaves_fir: ['needle', '#245a3c'],
  leaves_eucalyptus: ['leaf', '#7aa58e'],
};
/** Namen, die im Atlas anders heißen (z. B. Goldblock ↔ Golderz) */
const DECOR_ALIAS = { gold: 'goldblock' };
/** Förderbänder: gleiche Kachel, gedreht (Pfeil zeigt in Laufrichtung) */
/** Fläche mit dem Schloss je Kiste (Nummern wie in AtlasLayout.faceTile); Schatztruhe: Richtung je nach Fundort */
const CHEST_FRONT = { chest: 5, chest_n: 4, chest_e: 0, chest_w: 1, treasure: undefined };
const BELT_TURN = { belt_n: 0, belt_e: 4, belt_s: 2, belt_w: 5 };

let image = null;
let imageLow = null;

/**
 * Atlasbild laden (Grafik "Niedrig" nimmt die halbe Auflösung). Muss vor dem Weltstart fertig sein.
 */
export async function loadBlockImage(quality) {
  const low = quality === 'low';
  if (image && imageLow === low) return;
  const load = (file) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Block-Texturen konnten nicht geladen werden (${file}).`));
      img.src = `${import.meta.env.BASE_URL}assets/textures/${file}`;
    });
  image = await load(low ? 'blocks-low.webp' : 'blocks.webp');
  imageLow = low;
}

/** @type {{u,v,du,dv,w,h,turn,r,g,b}[]} alle benutzten Kacheln, Index = Kachelnummer */
const RECTS = [];
const INDEX = new Map();

/** Kachelnummer für Name + Farbe + Drehung */
function tile(name, color = null, turn = 0) {
  const key = `${name}|${color}|${turn}`;
  if (INDEX.has(key)) return INDEX.get(key);
  const t = SHEET.tiles[name];
  if (!t) throw new Error(`Block-Kachel fehlt: ${name}`);
  const [x, y, w, h] = t;
  const [r, g, b] = color ? hexToRgb(color).map((v) => v / NEUTRAL) : [1, 1, 1];
  RECTS.push({ u: x / SHEET.width, v: y / SHEET.height, du: SHEET.px / SHEET.width, dv: SHEET.px / SHEET.height, w, h, turn, r, g, b });
  INDEX.set(key, RECTS.length - 1);
  return RECTS.length - 1;
}

const decorTile = (name) => (LEAF[name] ? tile(...LEAF[name]) : tile(DECOR_ALIAS[name] || name));

/** [oben, Seite, unten] als Kachelnummern */
function blockFaces(b) {
  if (b.pattern === 'grass') return [tile('grass', b.color), tile('side:' + b.key), tile('dirt')];
  if (b.key in BELT_TURN) return [tile('belt', null, BELT_TURN[b.key]), tile('belt_side'), tile('belt_side')];
  if (b.key in CHEST_FRONT) {
    const n = b.key === 'treasure' ? 'treasure' : 'chest';
    const top = tile(n + '_top');
    return [top, tile(n + '_side'), top, { front: tile(n), back: tile(n + '_back'), topX: tile(n + '_top', null, 4), dir: CHEST_FRONT[b.key] }];
  }
  if (b.shape === 'door') {
    const wood = tile('planks_dark'),
      door = tile(b.top ? 'door_top' : 'door_bottom');
    const ns = b.dir === 'n' || b.dir === 's';
    return [wood, wood, wood, { front: door, back: door, topX: wood, dir: ns !== b.open ? 4 : 0 }];
  }
  if (b.shape === 'sapling') {
    const leaf = decorTile('leaves'),
      log = DECOR[DECOR_ID.log].tex;
    return [leaf, leaf, leaf, null, [decorTile(log.top), decorTile(log.side), decorTile(log.bottom)]];
  }
  if (b.shape === 'plant') {
    const { a, b: st } = PLANT_SPEC[b.key];
    const head = tile(...a),
      low = tile(...st);
    return [head, head, head, null, [low, low, low]];
  }
  if (b.see) {
    const t = tile(b.see);
    return [t, t, t];
  }
  if (b.decor) {
    const tex = DECOR[DECOR_ID[b.decor]].tex;
    return [decorTile(tex.top), decorTile(tex.side), decorTile(tex.bottom)];
  }
  const t = tile(b.key === 'border' ? 'stonebrick' : b.key);
  return [t, t, t];
}

/** Gelände: tiles[blockId] = [oben, Seite, unten], tiles.rects = Lage der Kacheln */
export function blockTiles() {
  const tiles = [];
  for (const b of BLOCKS) if (b.solid) tiles[b.id] = blockFaces(b);
  tiles.rects = RECTS;
  return tiles;
}
/** Gebäude und Umgebung: wie blockTiles, Index = Deko-ID */
export function decorTiles() {
  const tiles = DECOR.map((d) => (d ? [decorTile(d.tex.top), decorTile(d.tex.side), decorTile(d.tex.bottom)] : null));
  tiles.rects = RECTS;
  return tiles;
}

/** Eine Textur je Szene (Gelände und Gebäude teilen sie sich) */
const textures = new WeakMap();
export function blockTexture(scene) {
  if (textures.has(scene)) return textures.get(scene);
  const tex = new Texture('data:blockAtlas', scene, { noMipmap: false, invertY: false, samplingMode: Texture.TRILINEAR_SAMPLINGMODE, buffer: image });
  tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = imageLow ? 2 : 8;
  // Mipmaps nur so weit nutzen, wie der Rand um jede Kachel reicht (sonst mischen sich Nachbarn)
  const engine = scene.getEngine(),
    gl = engine._gl,
    it = tex.getInternalTexture();
  if (gl && it) {
    engine._bindTextureDirectly(gl.TEXTURE_2D, it, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, Math.log2(SHEET.pad) - (imageLow ? 1 : 0));
    engine._bindTextureDirectly(gl.TEXTURE_2D, null);
  }
  textures.set(scene, tex);
  return tex;
}

/** Ausschnitt aus dem Atlas als Canvas, bw×bh Blöcke groß */
function cut(name, bw, bh, px, color) {
  const [x, y] = SHEET.tiles[name];
  const f = image.width / SHEET.width;
  const c = document.createElement('canvas');
  c.width = bw * px;
  c.height = bh * px;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, x * f, y * f, bw * SHEET.px * f, bh * SHEET.px * f, 0, 0, c.width, c.height);
  if (color) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${hexToRgb(color).map((v) => Math.min(255, Math.round((v / NEUTRAL) * 255)))})`;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

/**
 * Eigene, endlos wiederholbare Textur aus einer Fläche (Flüssigkeiten, ferne Böden).
 * Eine Wiederholung ist tex.blocks Blöcke breit.
 */
export function repeatTexture(scene, name, tileName, color = null) {
  const [, , w, h] = SHEET.tiles[tileName];
  const px = imageLow ? 64 : 128;
  const src = cut(tileName, w, h, px, color);
  const tex = new DynamicTexture(name, { width: src.width, height: src.height }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  tex.getContext().drawImage(src, 0, 0);
  tex.update(false);
  tex.anisotropicFilteringLevel = imageLow ? 2 : 8;
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.blocks = w;
  return tex;
}

/** Oberseite (side: Seitenfläche) eines Blocks als px × px Farbpunkte für die Karte (RGBA) – oder null */
const swatches = new Map();
export function blockSwatch(id, px, side = false) {
  const k = id * 2 + (side ? 1 : 0);
  if (swatches.has(k)) return swatches.get(k);
  const b = BLOCKS[id];
  let out = null;
  if (b?.solid && image) {
    const r = RECTS[blockFaces(b)[side ? 1 : 0]];
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, r.u * image.width, r.v * image.height, r.du * image.width, r.dv * image.height, 0, 0, px, px);
    out = ctx.getImageData(0, 0, px, px).data;
    for (let i = 0; i < out.length; i += 4) {
      out[i] = Math.min(255, out[i] * r.r);
      out[i + 1] = Math.min(255, out[i + 1] * r.g);
      out[i + 2] = Math.min(255, out[i + 2] * r.b);
    }
  }
  swatches.set(k, out);
  return out;
}

/** Isometrisches Inventar-Icon eines Blocks (Data-URL) */
export function blockIconUrl(key) {
  const b = BLOCK_BY_KEY[key];
  if (!b || !image || !b.solid) return null;
  // Erze zeigen im Inventar die gemalte Originalkachel mit klar erkennbaren Brocken
  const one = (name, color) => () => cut(SHEET.tiles['icon:' + name] ? 'icon:' + name : name, 1, 1, 64, color);
  const decor = (name) => (LEAF[name] ? one(...LEAF[name]) : one(DECOR_ALIAS[name] || name));
  if (b.pattern === 'grass') return isoBlockIcon(key, one('grass', b.color), one('side:' + b.key));
  if (b.shape === 'plant') return plantIcon(key);
  if (b.decor) {
    const tex = DECOR[DECOR_ID[b.decor]].tex;
    return isoBlockIcon(key, decor(tex.top), decor(tex.side));
  }
  if (b.key in CHEST_FRONT) {
    const n = b.key === 'treasure' ? 'treasure' : 'chest';
    return isoBlockIcon(key, one(n + '_top'), one(n), one(n + '_side'));
  }
  if (b.key in BELT_TURN) return isoBlockIcon(key, one('belt'), one('belt_side'));
  return isoBlockIcon(key, one(b.key === 'border' ? 'stonebrick' : b.key));
}

/** Pflanzen-Icon: Seitenansicht der Quader (hintere zuerst), Blüte und Stiel je mit eigener Kachel */
const plantIcons = new Map();
function plantIcon(key) {
  if (plantIcons.has(key)) return plantIcons.get(key);
  const { a, b, boxes } = PLANT_SPEC[key];
  const src = [cut(a[0], 1, 1, 64, a[1]), cut(b[0], 1, 1, 64, b[1])];
  const S = 96,
    m = 8;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  // auf die Pflanze zoomen (die meisten füllen nur einen Teil des Blocks)
  const x0 = Math.min(...boxes.map((q) => q[0])),
    x1 = Math.max(...boxes.map((q) => q[3])),
    y1 = Math.max(...boxes.map((q) => q[4]));
  const k = (S - 2 * m) / Math.max(x1 - x0, y1),
    ox = (S - (x1 - x0) * k) / 2 - x0 * k;
  for (const q of [...boxes].sort((p, r) => r[5] - p[5])) {
    const w = Math.max(4, (q[3] - q[0]) * k),
      h = Math.max(4, (q[4] - q[1]) * k);
    const px = ox + q[0] * k - (w - (q[3] - q[0]) * k) / 2,
      py = S - m - q[4] * k;
    x.drawImage(src[q[6] ? 1 : 0], 0, 0, 64 * (q[3] - q[0]) || 4, 64 * (q[4] - q[1]) || 4, px, py, w, h);
    x.fillStyle = `rgba(0,0,0,${0.12 + q[5] * 0.1})`;
    x.fillRect(px + w - 1.5, py, 1.5, h);
  }
  const url = c.toDataURL();
  plantIcons.set(key, url);
  return url;
}

/** Texturausschnitt und Färbung für MeshBuilder.CreateBox (liegende Items, fallende Blöcke, Block in der Hand) */
export function blockBoxFaces(tiles, id) {
  const set = tiles[id] || [0, 0, 0];
  // Reihenfolge der Box-Flächen in Babylon: +z, −z, +x, −x, oben, unten
  const faces = [4, 5, 0, 1, 2, 3].map((f) => tiles.rects[faceTile(set, f, set[3]?.dir ?? 5) ?? 0]);
  return { faceUV: faces.map((t) => new Vector4(...tileUV(t))), faceColors: faces.map((t) => new Color4(t.r, t.g, t.b, 1)) };
}
