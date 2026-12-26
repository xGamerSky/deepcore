/**
 * Gemalte Werkzeuge und Gegenstände in der Hand (First Person).
 *
 * Das Bild (public/assets/textures/tools.webp, erzeugt mit "npm run icons") zeigt jedes Motiv senkrecht:
 * Griff unten, Kopf oben. Carve.js schneidet daraus einen plastischen Körper mit glattem Umriss und Seitenfläche.
 *
 * Modell-Koordinaten: Bildebene = XY, unterste Bildkante bei y = 0, Mitte bei x = 0, Dicke entlang Z.
 */
import SHEET from './toolSheet.json' with { type: 'json' };
import { prepare, carve } from './Carve.js';
import { Mesh, VertexData, StandardMaterial, Texture, Color3, DynamicTexture } from '../core/babylon.js';

const PX = SHEET.px;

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
/** Umriss, Farben und Leuchtmaske eines Motivs */
function shapeOf(name) {
  const hit = shapes.get(name);
  if (hit) return hit;
  const own = extra.get(name),
    [sx, sy] = own ? [0, 0] : SHEET.icons[name];
  const c = document.createElement('canvas');
  c.width = c.height = PX;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(own || image, sx, sy, PX, PX, 0, 0, PX, PX);
  const data = x.getImageData(0, 0, PX, PX).data;
  // die gemalten Blätter haben eine schwarze Comic-Kontur: als Symbol gut, in der Hand nicht
  const out = { ...prepare(data, PX, { peel: own ? 0 : 9 }), data, bodies: new Map() };
  shapes.set(name, out);
  return out;
}

const mats = new Map();
function materialOf(scene, name, glow) {
  const ck = `${name}@${scene.uid}`;
  const hit = mats.get(ck);
  if (hit) return hit;
  const s = shapeOf(name);
  const texOf = (draw) => {
    const t = new DynamicTexture('painted_' + name, { width: PX, height: PX }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
    draw(t.getContext());
    t.update(true);
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    t.anisotropicFilteringLevel = 4;
    return t;
  };
  const m = new StandardMaterial('painted_' + name, scene);
  // deckend, die Farbe reicht über den Umriss hinaus: Den Rand schneidet die Form, nicht das Bild
  m.diffuseTexture = texOf((x) => x.putImageData(new ImageData(s.rgb, PX, PX), 0, 0));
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
    });
  }
  mats.set(ck, m);
  // Vorschau-Szenen kommen und gehen: nichts behalten, was zu ihnen gehört
  scene.onDisposeObservable.addOnce(() => mats.delete(ck));
  return m;
}

/**
 * Plastisches Werkzeug aus dem Bild. height = Höhe des Motivs in Metern, thick = Höchstdicke (eine Seite),
 * round = Abstand vom Umriss (Pixel), ab dem die volle Dicke erreicht ist, glow = Auswahl leuchtender Pixel.
 */
export function paintedMesh(scene, name, { height = 0.6, thick = 0.02, round = 10, glow = null, step = 2, edge = 0.42 } = {}) {
  const s = shapeOf(name),
    key = `${height},${thick},${round},${step},${edge}`;
  let vd = s.bodies.get(key);
  if (!vd) {
    const { pos, uv, idx } = carve(s, { height, thick, round, step, edge });
    vd = new VertexData();
    vd.positions = pos;
    vd.indices = idx;
    vd.uvs = uv;
    vd.normals = [];
    VertexData.ComputeNormals(pos, idx, vd.normals);
    s.bodies.set(key, vd);
  }
  const m = new Mesh('vmPainted', scene);
  vd.applyToMesh(m);
  m.material = materialOf(scene, name, glow);
  return m;
}
