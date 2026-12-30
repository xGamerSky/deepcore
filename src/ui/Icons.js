/**
 * Gemalte Icons (Werkzeuge, Ausrüstung, Upgrades, Maschinen, Forschung, Barren) aus public/assets/textures/icons.webp.
 * Bild und Lagetabelle (iconSheet.json) entstehen mit "npm run icons" aus art/icons.
 */
import SHEET from './iconSheet.json' with { type: 'json' };
import { blockIconUrl } from '../world/TextureAtlas.js';
import { drawnIcon, TINTED } from './DrawnIcons.js';

let image = null,
  loading = null;
/** Icon-Bild laden (einmal pro Sitzung) */
export function loadIcons() {
  return (loading ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      image = img;
      document.documentElement.style.setProperty('--ic-coin', `url(${iconUrl('credits')})`);
      resolve();
    };
    img.onerror = () => {
      loading = null;
      reject(new Error('Icons konnten nicht geladen werden (icons.webp).'));
    };
    img.src = `${import.meta.env.BASE_URL}assets/textures/icons.webp`;
  }));
}

const cache = new Map();
/** Icon als Data-URL – oder null, wenn es keins mit diesem Namen gibt */
export function iconUrl(name) {
  if (cache.has(name)) return cache.get(name);
  const drawn = drawnIcon(name);
  if (drawn) return drawn;
  const tint = TINTED[name],
    pos = SHEET.icons[tint ? tint[0] : name];
  if (!pos || !image) return null;
  const c = document.createElement('canvas');
  c.width = c.height = SHEET.px;
  const ctx = c.getContext('2d');
  if (tint) ctx.filter = tint[1];
  ctx.drawImage(image, pos[0], pos[1], SHEET.px, SHEET.px, 0, 0, SHEET.px, SHEET.px);
  const url = c.toDataURL();
  cache.set(name, url);
  return url;
}
/** Icon direkt auf eine Zeichenfläche malen (mittig bei x, y) */
export function drawIcon(ctx, name, x, y, size) {
  const pos = SHEET.icons[name];
  if (pos && image) ctx.drawImage(image, pos[0], pos[1], SHEET.px, SHEET.px, x - size / 2, y - size / 2, size, size);
}
/** Icon als <img> (leer, wenn es fehlt) */
export const iconImg = (name, cls = '') => {
  const src = iconUrl(name);
  return src ? `<img class="${cls}" src="${src}" alt="">` : '';
};

/** Gegenstände, die als Block aufgestellt werden, zeigen ihren Block */
const AS_BLOCK = { chest: 'chest', sorter: 'sorter', belt: 'belt_n', belt2: 'belt2_n', belt3: 'belt3_n' };
/** Icon eines Gegenstands (Leiter, Fackel, Ausrüstung, Barren) – oder null */
export const itemIcon = (key) => (AS_BLOCK[key] ? blockIconUrl(AS_BLOCK[key]) : iconUrl(key));
export const toolIcon = (tool) => iconUrl(tool.art || tool.key);
