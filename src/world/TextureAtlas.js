/**
 * Textur-Atlas aller Blöcke: handgemalte Kacheln (Stil B) aus public/assets/textures/blocks.webp.
 * Bild und Lagetabelle (blockTiles.json) entstehen mit "npm run textures" aus art/textures.
 * Gelände, Gebäude und Icons nutzen denselben Atlas.
 */
import { DynamicTexture, Texture, Color4, Vector4 } from '../core/babylon.js';
import { tileUV, faceTile } from './AtlasLayout.js';
import { BLOCKS, BLOCK_BY_KEY, PLANT_SPEC, SHAPE_BOXES } from './BlockRegistry.js';
import { isoBlockIcon, hexToRgb } from './BlockArt.js';
import { DECOR, DECOR_ID } from './DecorIds.js';
import SHEET from './blockTiles.json' with { type: 'json' };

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
/** schnellere Bänder: gleiche Kachel, eingefärbt */
const BELT_TINT = { belt: null, belt2: '#d8a03c', belt3: '#58b4e6' };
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
  if (b.tiles) {
    // Bauteil: Teil 0, dann (Ausrichtung) und die Kacheln der übrigen Teile
    const set = (t) => (Array.isArray(t) ? t.map((n) => tile(n)) : Array(3).fill(t.t ? tile(t.t, t.c) : tile(t)));
    const [a, ...rest] = b.tiles.map(set);
    return [...a, null, ...rest];
  }
  if (b.pattern === 'grass') return [tile('grass', b.color), tile('side:' + b.key), tile('dirt')];
  const belt = b.pattern === 'belt' && 'belt_' + b.key.slice(-1);
  if (belt) return [tile('belt', BELT_TINT[b.drop], BELT_TURN[belt]), tile('belt_side', BELT_TINT[b.drop]), tile('belt_side', BELT_TINT[b.drop])];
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

/** Kacheln fürs Inventar-Icon eines ganzen Blocks: [oben, links, rechts] als [Name, Farbe]; fehlt eine Seite, gilt die davor */
export function iconTiles(b) {
  const decor = (name) => LEAF[name] || [DECOR_ALIAS[name] || name];
  if (b.pattern === 'grass') return [['grass', b.color], ['side:' + b.key]];
  if (b.decor) {
    const tex = DECOR[DECOR_ID[b.decor]].tex;
    return [decor(tex.top), decor(tex.side)];
  }
  if (b.key in CHEST_FRONT) {
    const n = b.key === 'treasure' ? 'treasure' : 'chest';
    return [[n + '_top'], [n], [n + '_side']];
  }
  if (b.pattern === 'belt') return [['belt', BELT_TINT[b.drop]], ['belt_side', BELT_TINT[b.drop]]];
  const tile = b.tiles?.[0];
  if (typeof tile === 'string') return [[tile]];
  if (Array.isArray(tile)) return [[tile[0]], [tile[1]]]; // [oben, Seite, unten], z. B. Strohballen
  if (tile?.t) {
    // helle Tönung abdunkeln, sonst schneidet die Zeichenfläche sie ab und der Farbton geht verloren
    const rgb = hexToRgb(tile.c),
      k = Math.min(1, NEUTRAL / Math.max(...rgb));
    return [[tile.t, '#' + rgb.map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('')]];
  }
  return [[b.key === 'border' ? 'stonebrick' : b.key]];
}

/** Ersatzbild in der Farbe des Blocks */
const spare = new Map();
function spareIcon(key) {
  if (!spare.has(key)) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = (BLOCK_BY_KEY[key] || PART_BLOCK[key])?.color || '#8b9099';
    g.fillRect(10, 10, 44, 44);
    spare.set(key, c.toDataURL());
  }
  return spare.get(key);
}
/** Isometrisches Inventar-Icon eines Blocks (Data-URL). Ein fehlendes Bild darf nie ein ganzes Fenster lahmlegen. */
export function blockIconUrl(key) {
  if (spare.has(key)) return spare.get(key);
  try {
    return drawBlockIcon(key);
  } catch (e) {
    console.error('[icons] Bild fehlt:', key, e);
    return spareIcon(key);
  }
}
function drawBlockIcon(key) {
  const b = BLOCK_BY_KEY[key] || PART_BLOCK[key];
  if (!b || !image || !b.solid) return null;
  if (b.boxes) return shapeIcon(key, b);
  if (b.shape === 'plant') return plantIcon(key);
  // Erze zeigen im Inventar die gemalte Originalkachel mit klar erkennbaren Brocken
  const one = ([name, color]) => () => cut(SHEET.tiles['icon:' + name] ? 'icon:' + name : name, 1, 1, 64, color);
  return isoBlockIcon(key, ...iconTiles(b).map(one));
}

/** Bauteile, deren Gegenstand kein eigener Block ist (Stuhl, Fenster …): schönste Ansicht fürs Bild */
const PART_BLOCK = {};
for (const b of BLOCKS) if (b.boxes?.length && (!PART_BLOCK[b.drop] || b.mask === 10 || b.key === 'chair_s')) PART_BLOCK[b.drop] = b;
/** Isometrisches Bild aus den Quadern eines Bauteils (sichtbar: oben, +x und −z) */
const shapeIcons = new Map();
function shapeIcon(key, b) {
  if (shapeIcons.has(key)) return shapeIcons.get(key);
  if (b.join && PART_BLOCK[b.drop]) b = PART_BLOCK[b.drop];
  const boxes = SHAPE_BOXES[b.id],
    set = blockFaces(b);
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const P = (x, y, z) => [(x + z - 1) * 0.866, (x - z) * 0.5 - y];
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (const q of boxes)
    for (const x of [q[0], q[3]]) for (const y of [q[1], q[4]]) for (const z of [q[2], q[5]]) {
      const [a, d] = P(x, y, z);
      x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, d); y1 = Math.max(y1, d);
    }
  const k = Math.min(120 / Math.max(x1 - x0, y1 - y0), 92),
    ox = S / 2 - ((x0 + x1) / 2) * k,
    oy = S / 2 - ((y0 + y1) / 2) * k;
  // Fläche: Ecke o, Kanten u und v (Weltvektoren), Ausschnitt der Kachel wie im Mesh
  const face = (r, o, u, v, a0, b0, a1, b1, shade, alpha) => {
    const [px, py] = P(...o),
      [ux, uy] = P(o[0] + u[0], o[1] + u[1], o[2] + u[2]),
      [vx, vy] = P(o[0] + v[0], o[1] + v[1], o[2] + v[2]);
    const w = Math.max(1, (a1 - a0) * r.du * image.width),
      h = Math.max(1, (b1 - b0) * r.dv * image.height);
    g.save();
    g.setTransform(((ux - px) * k) / w, ((uy - py) * k) / w, ((vx - px) * k) / h, ((vy - py) * k) / h, ox + px * k, oy + py * k);
    g.globalAlpha = alpha;
    g.drawImage(image, r.u * image.width + a0 * r.du * image.width, r.v * image.height + b0 * r.dv * image.height, w, h, 0, 0, w + 0.4 * (w / Math.max(1, Math.abs(ux - px) * k)), h);
    g.fillStyle = `rgba(0,0,0,${shade})`;
    g.fillRect(0, 0, w, h);
    g.restore();
  };
  const far = (q) => (q[0] + q[3]) / 2 - (q[2] + q[5]) / 2 + (q[1] + q[4]) / 2;
  for (const q of [...boxes].sort((p, r) => far(p) - far(r))) {
    const t = q[6] ? set[3 + q[6]] : set,
      R = (i) => RECTS[t[i]],
      [ax, ay, az, bx, by, bz] = q,
      dx = bx - ax, dy = by - ay, dz = bz - az;
    face(R(1), [bx, by, az], [0, 0, dz], [0, -dy, 0], az, 1 - by, bz, 1 - ay, 0.3, 1);
    face(R(1), [ax, by, az], [dx, 0, 0], [0, -dy, 0], ax, 1 - by, bx, 1 - ay, 0.12, 1);
    face(R(0), [ax, by, az], [dx, 0, 0], [0, 0, dz], ax, az, bx, bz, 0, 1);
  }
  const url = c.toDataURL();
  shapeIcons.set(key, url);
  return url;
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
