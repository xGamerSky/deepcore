/**
 * Gemalte Werkzeuge und Gegenstände in der Hand (First Person).
 *
 * Das Bild (public/assets/textures/tools.webp, erzeugt mit "npm run icons") zeigt jedes Motiv senkrecht:
 * Griff unten, Kopf oben. Daraus entsteht ein plastischer Körper: Je weiter ein Punkt vom Umriss entfernt
 * ist, desto dicker wird er (bis zur Höchstdicke). Vorder- und Rückseite treffen sich am Umriss.
 *
 * Modell-Koordinaten: Bildebene = XY, unterste Bildkante bei y = 0, Mitte bei x = 0, Dicke entlang Z.
 */
import SHEET from './toolSheet.json' with { type: 'json' };
import { Mesh, VertexData, StandardMaterial, Texture, Color3, DynamicTexture } from '../core/babylon.js';

const PX = SHEET.px;
const STEP = 4; // Pixel je Gitterfeld
const N = PX / STEP;

let image = null,
  loading = null;
/** Bild laden (einmal pro Sitzung) */
export function loadPaintedTools() {
  return (loading ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve((image = img));
    img.onerror = () => {
      loading = null;
      reject(new Error('Werkzeuge konnten nicht geladen werden (tools.webp).'));
    };
    img.src = `${import.meta.env.BASE_URL}assets/textures/tools.webp`;
  }));
}
const extra = new Map(); // einzelne Bilder (Waffen des Abenteuermodus): Name → Leinwand
export const hasPainted = (name) => !!SHEET.icons[name] || extra.has(name);
/** Einzelnes Bild als Gegenstand für die Hand laden (Griff unten, Kopf oben) */
export async function registerPainted(name, url) {
  if (extra.has(name)) return;
  const img = new Image();
  img.src = url;
  await img.decode();
  extra.set(name, img);
}

const shapes = new Map();
/** Pixel, Abstand zum Umriss und Leuchtmaske eines Motivs */
function shapeOf(name) {
  const hit = shapes.get(name);
  if (hit) return hit;
  const own = extra.get(name),
    [sx, sy] = own ? [0, 0] : SHEET.icons[name];
  const c = document.createElement('canvas');
  c.width = c.height = PX;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(own || image, sx, sy, PX, PX, 0, 0, PX, PX);
  const im = x.getImageData(0, 0, PX, PX),
    d = im.data,
    W = PX + 1;
  // Abstand zum Umriss (zwei Durchläufe, Chamfer 3-4)
  const dist = new Float32Array(W * W);
  const inside = (px, py) => px < PX && py < PX && d[(py * PX + px) * 4 + 3] > 127;
  for (let y = 0; y < W; y++) for (let q = 0; q < W; q++) dist[y * W + q] = inside(q, y) ? 1e6 : 0;
  const at = (q, y) => (q < 0 || y < 0 || q >= W || y >= W ? 0 : dist[y * W + q]);
  for (let y = 0; y < W; y++)
    for (let q = 0; q < W; q++) if (at(q, y)) dist[y * W + q] = Math.min(at(q, y), at(q - 1, y) + 1, at(q, y - 1) + 1, at(q - 1, y - 1) + 1.33, at(q + 1, y - 1) + 1.33);
  for (let y = W - 1; y >= 0; y--)
    for (let q = W - 1; q >= 0; q--) if (at(q, y)) dist[y * W + q] = Math.min(at(q, y), at(q + 1, y) + 1, at(q, y + 1) + 1, at(q + 1, y + 1) + 1.33, at(q - 1, y + 1) + 1.33);
  let top = PX,
    bottom = 0;
  for (let y = 0; y < PX; y++) for (let q = 0; q < PX; q++) if (inside(q, y)) (top = Math.min(top, y)), (bottom = Math.max(bottom, y + 1));
  const out = { canvas: c, data: d, dist, W, top, bottom };
  shapes.set(name, out);
  return out;
}

const mats = new Map();
function materialOf(scene, name, glow) {
  const ck = `${name}@${scene.uid}`;
  const hit = mats.get(ck);
  if (hit) return hit;
  const s = shapeOf(name);
  const texOf = (draw, alpha) => {
    const t = new DynamicTexture('painted_' + name, { width: PX, height: PX }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
    draw(t.getContext());
    t.update(true);
    t.hasAlpha = alpha;
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    t.anisotropicFilteringLevel = 4;
    return t;
  };
  const m = new StandardMaterial('painted_' + name, scene);
  m.diffuseTexture = texOf((x) => {
    // Farbe über den Umriss hinausziehen, sonst entsteht beim Verkleinern ein heller Saum
    x.globalAlpha = 1;
    x.filter = 'blur(2px)';
    for (let i = 0; i < 3; i++) x.drawImage(s.canvas, 0, 0);
    x.filter = 'none';
    x.drawImage(s.canvas, 0, 0);
    const im = x.getImageData(0, 0, PX, PX);
    // Umriss glätten: Deckkraft leicht weichzeichnen und wieder steil machen (gegen Fransen)
    const soft = document.createElement('canvas');
    soft.width = soft.height = PX;
    const sx = soft.getContext('2d', { willReadFrequently: true });
    sx.filter = 'blur(1.2px)';
    sx.drawImage(s.canvas, 0, 0);
    const a = sx.getImageData(0, 0, PX, PX).data;
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = Math.max(0, Math.min(255, (a[i] - 128) * 3 + 128));
    x.putImageData(im, 0, 0);
  }, true);
  m.transparencyMode = 1; // Alpha-Test
  m.alphaCutOff = 0.45;
  m.specularColor = new Color3(0.12, 0.12, 0.12);
  m.specularPower = 24;
  m.emissiveColor = new Color3(0.2, 0.2, 0.2);
  if (glow) {
    // kräftige, helle Farben leuchten von selbst
    m.emissiveTexture = texOf((x) => {
      const im = x.createImageData(PX, PX);
      for (let i = 0; i < im.data.length; i += 4) {
        const r = s.data[i],
          g = s.data[i + 1],
          b = s.data[i + 2],
          hi = Math.max(r, g, b),
          sat = hi ? (hi - Math.min(r, g, b)) / hi : 0;
        const ok = s.data[i + 3] > 100 && glow(r, g, b, sat, hi);
        im.data[i] = im.data[i + 1] = im.data[i + 2] = ok ? hi : 0;
        im.data[i + 3] = 255;
      }
      x.putImageData(im, 0, 0);
    }, false);
  }
  mats.set(ck, m);
  return m;
}

/**
 * Plastisches Werkzeug aus dem Bild. height = Höhe des Motivs in Metern, thick = Höchstdicke (eine Seite),
 * round = Abstand vom Umriss (Pixel), ab dem die volle Dicke erreicht ist, glow = Auswahl leuchtender Pixel.
 */
export function paintedMesh(scene, name, { height = 0.6, thick = 0.02, round = 10, glow = null } = {}) {
  const s = shapeOf(name),
    k = height / (s.bottom - s.top);
  const pos = [],
    uv = [],
    idx = [],
    ids = new Map();
  const vert = (gx, gy, side) => {
    const key = (gy * (N + 1) + gx) * 2 + (side > 0 ? 1 : 0);
    let v = ids.get(key);
    if (v !== undefined) return v;
    const px = gx * STEP,
      py = gy * STEP,
      t = Math.min(1, s.dist[py * s.W + px] / round);
    // flach am Umriss (dort schneidet der Alpha-Test – sonst entstehen Fransen), gewölbt zur Mitte
    const z = thick * t * t * (3 - 2 * t);
    v = pos.length / 3;
    pos.push((px - PX / 2) * k, (s.bottom - py) * k, side * z);
    uv.push(px / PX, 1 - py / PX);
    ids.set(key, v);
    return v;
  };
  const filled = (gx, gy) => {
    for (let y = gy * STEP; y < (gy + 1) * STEP; y++) for (let x = gx * STEP; x < (gx + 1) * STEP; x++) if (s.data[(y * PX + x) * 4 + 3] > 90) return true;
    return false;
  };
  for (let gy = 0; gy < N; gy++)
    for (let gx = 0; gx < N; gx++) {
      if (!filled(gx, gy)) continue;
      for (const side of [-1, 1]) {
        const a = vert(gx, gy, side),
          b = vert(gx + 1, gy, side),
          c = vert(gx + 1, gy + 1, side),
          d = vert(gx, gy + 1, side);
        if (side < 0) idx.push(a, c, b, a, d, c);
        else idx.push(a, b, c, a, c, d);
      }
    }
  const normals = [];
  VertexData.ComputeNormals(pos, idx, normals);
  const vd = new VertexData();
  vd.positions = pos;
  vd.indices = idx;
  vd.uvs = uv;
  vd.normals = normals;
  const m = new Mesh('vmPainted', scene);
  vd.applyToMesh(m);
  m.material = materialOf(scene, name, glow);
  return m;
}
