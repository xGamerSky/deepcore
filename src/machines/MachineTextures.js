/**
 * Prozedurale Pixel-Texturen für Maschinen & Gebäude (32×32, scharf wie die Blöcke).
 * Jede Textur wird pro Szene nur einmal erzeugt und als Material zwischengespeichert.
 */
import { DynamicTexture, StandardMaterial, Texture, Color3 } from '../core/babylon.js';
import { rng, hexToRgb, shade } from '../world/BlockArt.js';

const S = 32;
const cache = new WeakMap();

function store(scene) {
  if (!cache.has(scene)) cache.set(scene, new Map());
  return cache.get(scene);
}

/**
 * Material mit gezeichneter Textur.
 * @param {string} key  eindeutiger Name (inkl. Farbe)
 * @param {(ctx, R) => void} draw
 */
export function texMat(scene, key, draw, { emissive = 0, spec = 0.12, uv = 1 } = {}) {
  const st = store(scene);
  if (st.has(key)) return st.get(key);
  const tex = new DynamicTexture('mt_' + key, { width: S, height: S }, scene, false, Texture.NEAREST_SAMPLINGMODE);
  const ctx = tex.getContext();
  draw(ctx, rng(key.length * 977 + key.charCodeAt(0) * 31));
  tex.update(false);
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = tex.vScale = uv;
  const m = new StandardMaterial('mtm_' + key, scene);
  m.diffuseTexture = tex;
  m.specularColor = new Color3(spec, spec, spec);
  if (emissive) {
    m.emissiveTexture = tex;
    m.emissiveColor = new Color3(emissive, emissive, emissive);
  }
  st.set(key, m);
  return m;
}

const px = (ctx, x, y, c, w = 1, h = 1) => {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
};
function noise(ctx, R, rgb, amount = 0.08, step = 2) {
  for (let y = 0; y < S; y += step) for (let x = 0; x < S; x += step) px(ctx, x, y, shade(rgb, 1 - amount + R() * amount * 2), step, step);
}

/** lackiertes Blech mit Rand, Nieten und Kratzern */
export function plateMat(scene, hex) {
  return texMat(scene, 'plate' + hex, (ctx, R) => {
    const c = hexToRgb(hex);
    noise(ctx, R, c, 0.05);
    for (let i = 0; i < S; i++) {
      px(ctx, i, 0, shade(c, 1.3));
      px(ctx, 0, i, shade(c, 1.2));
      px(ctx, i, S - 1, shade(c, 0.55));
      px(ctx, S - 1, i, shade(c, 0.6));
    }
    for (const [x, y] of [[3, 3], [S - 5, 3], [3, S - 5], [S - 5, S - 5]]) {
      px(ctx, x, y, shade(c, 1.45), 2, 2);
      px(ctx, x + 1, y + 1, shade(c, 0.5));
    }
    // abgeplatzter Lack & Kratzer
    for (let i = 0; i < 5; i++) px(ctx, (4 + R() * 24) | 0, (4 + R() * 24) | 0, shade([150, 150, 155], 0.8 + R() * 0.3), 1 + ((R() * 2) | 0), 1);
    for (let k = 0; k < 2; k++) {
      let x = 6 + R() * 20,
        y = 6 + R() * 20;
      for (let i = 0; i < 6; i++) px(ctx, (x += 1) | 0, (y += R() - 0.3) | 0, shade(c, 0.75));
    }
  });
}

/** gelb-schwarze Warnstreifen */
export function hazardMat(scene) {
  return texMat(scene, 'hazard', (ctx) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) px(ctx, x, y, Math.floor((x + y) / 8) % 2 ? '#1d1d20' : '#f5c118');
    for (let i = 0; i < S; i++) {
      px(ctx, i, 0, 'rgba(255,255,255,0.25)');
      px(ctx, i, S - 1, 'rgba(0,0,0,0.35)');
    }
  });
}

/** Lüftungsgitter */
export function grilleMat(scene) {
  return texMat(scene, 'grille', (ctx) => {
    px(ctx, 0, 0, '#2a2d33', S, S);
    for (let y = 3; y < S - 2; y += 4) {
      px(ctx, 2, y, '#0e0f12', S - 4, 2);
      px(ctx, 2, y + 2, '#5a606b', S - 4, 1);
    }
    for (let i = 0; i < S; i++) {
      px(ctx, i, 0, '#6b7280');
      px(ctx, 0, i, '#6b7280');
      px(ctx, i, S - 1, '#16181c');
      px(ctx, S - 1, i, '#16181c');
    }
  });
}

/** Stahlträger mit Lochreihe */
export function beamMat(scene, hex = '#7a818c') {
  return texMat(scene, 'beam' + hex, (ctx, R) => {
    const c = hexToRgb(hex);
    noise(ctx, R, c, 0.05);
    px(ctx, 0, 0, shade(c, 1.3), S, 2);
    px(ctx, 0, S - 2, shade(c, 0.55), S, 2);
    for (let y = 4; y < S; y += 8) {
      px(ctx, 13, y, shade(c, 0.35), 6, 4);
      px(ctx, 13, y, shade(c, 0.2), 6, 1);
    }
  });
}

/** Ziegelmauerwerk */
export function brickMat(scene, hex = '#8a4b38') {
  return texMat(scene, 'brick' + hex, (ctx, R) => {
    const c = hexToRgb(hex);
    px(ctx, 0, 0, '#5d5550', S, S);
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 8 : 0;
      for (let b = -1; b < 3; b++) {
        const x0 = b * 16 + off + 1,
          y0 = row * 8 + 1;
        const t = shade(c, 0.85 + R() * 0.3);
        for (let y = 0; y < 6; y++)
          for (let x = 0; x < 14; x++) {
            const xx = x0 + x;
            if (xx < 0 || xx >= S) continue;
            px(ctx, xx, y0 + y, y === 0 ? shade(hexToRgb('#c07a60'), 0.9 + R() * 0.2) : y === 5 ? shade(c, 0.7) : R() < 0.08 ? shade(c, 0.75) : t);
          }
      }
    }
  });
}

/** Holz (senkrechte Maserung) */
export function woodMat(scene, hex = '#7a5230') {
  return texMat(scene, 'wood' + hex, (ctx, R) => {
    const c = hexToRgb(hex);
    for (let x = 0; x < S; x++) {
      const t = 0.85 + Math.sin(x * 0.9) * 0.08 + R() * 0.06;
      for (let y = 0; y < S; y++) px(ctx, x, y, shade(c, t + (R() < 0.04 ? -0.2 : 0)));
    }
    for (let k = 0; k < 2; k++) {
      const x = (4 + R() * 24) | 0,
        y = (4 + R() * 24) | 0;
      px(ctx, x, y, shade(c, 0.5), 2, 3);
    }
  });
}

/** Bedienfeld: Bildschirm mit Kurven, Knöpfe */
export function panelMat(scene) {
  return texMat(
    scene,
    'panel',
    (ctx) => {
      px(ctx, 0, 0, '#3a3f47', S, S);
      px(ctx, 3, 3, '#0b1f14', 26, 14);
      for (let x = 4; x < 28; x++) px(ctx, x, 10 + Math.round(Math.sin(x * 0.6) * 3), '#3dff8a');
      px(ctx, 4, 5, '#3dff8a', 8, 1);
      px(ctx, 4, 7, '#2aa860', 5, 1);
      for (const [x, c] of [[4, '#e53935'], [11, '#ffd23f'], [18, '#3dd66b'], [25, '#2e8bff']]) {
        px(ctx, x, 21, '#16181c', 5, 5);
        px(ctx, x + 1, 22, c, 3, 3);
      }
      px(ctx, 3, 28, '#6b7280', 26, 1);
    },
    { emissive: 0.35 },
  );
}

/** Akku-Pack: Gehäuse mit Zellen */
export function batteryMat(scene) {
  return texMat(scene, 'battery', (ctx) => {
    px(ctx, 0, 0, '#22262e', S, S);
    for (let i = 0; i < 4; i++) {
      px(ctx, 3 + i * 7, 4, '#3a3f47', 5, 24);
      px(ctx, 4 + i * 7, 5, '#2b8a4a', 3, 22);
      px(ctx, 4 + i * 7, 5, '#5df08a', 1, 22);
    }
    px(ctx, 12, 14, '#ffd23f', 3, 2);
    px(ctx, 14, 16, '#ffd23f', 3, 2);
  });
}

/** Beton / Fundament */
export function concreteMat(scene) {
  return texMat(scene, 'concrete', (ctx, R) => {
    noise(ctx, R, hexToRgb('#8d8f93'), 0.06, 1);
    for (let i = 0; i < 12; i++) px(ctx, (R() * S) | 0, (R() * S) | 0, '#6b6d71');
    px(ctx, 0, 15, '#76787c', S, 1);
    px(ctx, 15, 0, '#76787c', 1, S);
  });
}

/** Glas (Kabinenfenster) */
export function glassMat(scene) {
  const m = texMat(scene, 'glass', (ctx) => {
    px(ctx, 0, 0, '#5fa8d3', S, S);
    for (let i = 0; i < 10; i++) px(ctx, 6 + i, 4 + i, '#d9f1ff', 2, 1);
    for (let i = 0; i < 5; i++) px(ctx, 18 + i, 4 + i, '#bfe6ff', 1, 1);
    for (let i = 0; i < S; i++) {
      px(ctx, i, 0, '#2d3139');
      px(ctx, 0, i, '#2d3139');
      px(ctx, i, S - 1, '#2d3139');
      px(ctx, S - 1, i, '#2d3139');
    }
  });
  m.specularColor = new Color3(0.6, 0.6, 0.6);
  return m;
}
