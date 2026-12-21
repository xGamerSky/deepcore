/**
 * Isometrische Block-Icons (aus dem Textur-Atlas) und kleine Farbhelfer. Alle übrigen Icons: ui/Icons.js
 */

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
export const shade = ([r, g, b], f) => `rgb(${clamp255(r * f)},${clamp255(g * f)},${clamp255(b * f)})`;

// ====================================================================== Inventar-Icons

const iconCache = new Map();

/**
 * Isometrischer Block (wie im Minecraft-Inventar) als Data-URL.
 * topTile/sideTile/rightTile liefern die Kachel als Canvas (beliebige Größe).
 */
export function isoBlockIcon(key, topTile, sideTile = topTile, rightTile = sideTile) {
  const ck = 'b:' + key;
  if (iconCache.has(ck)) return iconCache.get(ck);
  const top = topTile(),
    side = sideTile(),
    right = rightTile === sideTile ? side : rightTile();
  const S = 2; // doppelte Auflösung (96×96) für scharfe Anzeige
  const c = document.createElement('canvas');
  c.width = c.height = 48 * S;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  const face = (img, a, b, cc, dd, e, f, dark) => {
    x.setTransform(a * S, b * S, cc * S, dd * S, e * S, f * S);
    x.drawImage(img, 0, 0, 32, 32);
    if (dark) {
      x.fillStyle = `rgba(0,0,0,${dark})`;
      x.fillRect(0, 0, 32, 32);
    }
  };
  face(side, 22 / 32, 11 / 32, 0, 24 / 32, 2, 12.5, 0.22);
  face(right, 22 / 32, -11 / 32, 0, 24 / 32, 24, 23.5, 0.4);
  face(top, 22 / 32, 11 / 32, -22 / 32, 11 / 32, 24, 1.5, 0);
  x.setTransform(1, 0, 0, 1, 0, 0);
  const url = c.toDataURL();
  iconCache.set(ck, url);
  return url;
}
