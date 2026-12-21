/**
 * Inventar-Icons: isometrische Blöcke (aus dem Textur-Atlas), Pixel-Icons für Gegenstände und Werkzeuge.
 */
import { BARS } from './BlockRegistry.js';
import { TOOL_ICON_ART } from './ToolIconArt.js';
const BAR_COLORS = Object.fromEntries(BARS.map((b) => [b.key, b.color]));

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

/**
 * Pixel-Icons für Gegenstände und Werkzeuge (16×16, Zeichen -> Farbe).
 * '.' = transparent
 */
const PIX = {
  ladder: {
    pal: { a: '#6b4423', b: '#a0703c', c: '#c89058' },
    art: ['..ab........ab..', '..ab........ab..', '..accccccccccb..', '..abbbbbbbbbbb..', '..ab........ab..', '..ab........ab..', '..accccccccccb..', '..abbbbbbbbbbb..', '..ab........ab..', '..ab........ab..', '..accccccccccb..', '..abbbbbbbbbbb..', '..ab........ab..', '..ab........ab..', '..ab........ab..', '..ab........ab..'],
  },
  torch: {
    pal: { y: '#fff3a0', o: '#ffb347', r: '#ff6a1a', w: '#8a5a2b', d: '#5e3b1b' },
    art: ['................', '.......yy.......', '......yooy......', '......oyyo......', '......orro......', '.......rr.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......dd.......', '................'],
  },
  dynamite: {
    pal: { r: '#e53935', d: '#a32020', l: '#ff8a80', b: '#3b2b20', s: '#ffd36a', g: '#cfcfcf' },
    art: ['............s...', '...........sgs..', '..........g.s...', '.........g......', '....rrrrrr......', '...rlrrrrrd.....', '...rlbbbbrd.....', '...rlrrrrrd.....', '...rlbbbbrd.....', '...rlrrrrrd.....', '...rlrrrrrd.....', '...rlbbbbrd.....', '...rlrrrrrd.....', '...rlrrrrrd.....', '....dddddd......', '................'],
  },
  compass: {
    pal: { o: '#4a4f5a', g: '#c9ced8', w: '#f2f4f8', r: '#e53935', b: '#2b2f38', y: '#ffd23f' },
    art: ['................', '.....oooooo.....', '...oogggggggo...', '..ogwwwwwwwwgo..', '..ogwwwrwwwwgo..', '.ogwwwwrrwwwwgo.', '.ogwwwwrrwwwwgo.', '.ogwwwwwyywwwgo.', '.ogwwwwwyywwwgo.', '.ogwwwwbbwwwwgo.', '.ogwwwwbbwwwwgo.', '..ogwwwwbwwwgo..', '..ogwwwwwwwwgo..', '...oogggggggo...', '.....oooooo.....', '................'],
  },
  scanner: {
    pal: { c: '#2b2f38', g: '#5a6172', s: '#53e0ff', l: '#bff6ff', y: '#ffd23f', r: '#e53935' },
    art: ['.........s......', '........s.s.....', '.......s...s....', '........s.s.....', '...cccccccccc...', '...cggggggggc...', '...cgsssssssgc..', '...cgslsssssgc..', '...cgssslsssgc..', '...cgsssssssgc..', '...cggggggggc...', '...cgyggrgggc...', '...cggggggggc...', '...cccccccccc...', '.....cc..cc.....', '................'],
  },
  bucket: {
    pal: { a: '#5a5f6a', b: '#9aa3ad', c: '#d6dbe3', d: '#3b3f47' },
    art: ['................', '....dddddddd....', '...d........d...', '..d..........d..', '..abbbbbbbbbba..', '..accccccccccа..'.replace('а', 'a'), '..abbbbbbbbbba..', '...abbbbbbbba...', '...abbbbbbbba...', '...abbbbbbbba...', '...abbbbbbbba...', '....abbbbbba....', '....abbbbbba....', '....aaaaaaaa....', '................', '................'],
  },
  chest: {
    pal: { d: '#5e3b1b', w: '#a0703c', l: '#c89058', m: '#e3e7ee', k: '#3a3f47' },
    art: ['................', '................', '..kkkkkkkkkkkk..', '..kllllllllllk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kkkkkmmkkkkk..', '..kwwwwmmwwwwk..', '..kwwwwwwwwwwk..', '..kddddddddddk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kddddddddddk..', '..kkkkkkkkkkkk..', '................', '................'],
  },
  sorter: {
    pal: { k: '#3a3f47', m: '#5a6172', l: '#8b9099', w: '#e3e7ee', y: '#ffc531' },
    art: ['................', '..kkkkkkkkkkkk..', '..kllllllllllk..', '..klmmmmmmmmmk..', '..klmmmwmmmmmk..', '..klmmwwwmmmmk..', '..klmwmwmwmmmk..', '..klmmmwmmmmmk..', '..klmmmwmmmymk..', '..klmmmwyyyyyk..', '..klmmmmmmmymk..', '..klmmmmmmmmmk..', '..kkkkkkkkkkkk..', '...k........k...', '................', '................'],
  },
  belt: {
    pal: { k: '#2b2d33', r: '#8b9099', y: '#ffc531', g: '#4a4e57' },
    art: ['................', '................', '..rkkkkkkkkkkr..', '..rkkkkyykkkkr..', '..rkkkyyyykkkr..', '..rkkyykkyykkr..', '..rkyykkkkyykr..', '..rkkkkyykkkkr..', '..rkkkyyyykkkr..', '..rkkyykkyykkr..', '..rkyykkkkyykr..', '..rkkkkkkkkkkr..', '..gggggggggggg..', '...g..g..g..g...', '................', '................'],
  },
  bucket_water: null,
  bucket_lava: null,
  lamp: {
    pal: { k: '#2b2f38', g: '#5a6172', y: '#fff3a0', o: '#ffd23f', s: '#8a5a2b' },
    art: ['................', '......kkkk......', '.....kyyyyk.....', '....kyooooyk....', '....kyooooyk....', '.....kyyyyk.....', '......kggk......', '......kggk......', '.....sssssss....', '....s.......s...', '...s.........s..', '...s.........s..', '...s.........s..', '....s.......s...', '.....sssssss....', '................'],
  },
  akku: {
    pal: { k: '#22262e', g: '#5a6172', l: '#3dd66b', d: '#1f8a45', w: '#e3e7ee', y: '#ffd23f' },
    art: ['................', '......gggg......', '......gwwg......', '...kkkkkkkkkk...', '...kggggggggk...', '...kglllllllk...', '...kgllyyllgk...', '...kglllyyllk...', '...kgllyylllk...', '...kgllllyylk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kggggggggk...', '...kkkkkkkkkk...', '................'],
  },
  akku_leer: {
    pal: { k: '#22262e', g: '#5a6172', l: '#3dd66b', d: '#3a3f47', w: '#e3e7ee', r: '#e53935' },
    art: ['................', '......gggg......', '......gwwg......', '...kkkkkkkkkk...', '...kggggggggk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kgrrrrrrrk...', '...kggggggggk...', '...kkkkkkkkkk...', '................'],
  },
  hook: {
    pal: { g: '#9aa3ad', d: '#5a5f6a', r: '#8a5a2b', l: '#c9a068' },
    art: ['.......g........', '......gdg.......', '.....g.d.g......', '....g..d..g.....', '...g...d...g....', '.......d........', '.......d........', '.......r........', '.......l........', '.......r........', '.......l........', '........r.......', '........l.......', '.........r......', '..........l.....', '................'],
  },
};

/** Barren-Icon in der Farbe des Metalls */
const INGOT_ART = ['................', '................', '................', '................', '....llllllll....', '...lmmmmmmmmd...', '..lmmmmmmmmmmd..', '.lmmmmmmmmmmmmd.', '.lllllllllllllld', '.lmmmmmmmmmmmmdd', '.lmmmmmmmmmmmmdd', '.lmmmmmmmmmmmmd.', '.ddddddddddddd..', '................', '................', '................'];
function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
export function ingotDef(color) {
  return { pal: { l: shadeHex(color, 1.45), m: color, d: shadeHex(color, 0.6) }, art: INGOT_ART };
}

function pixIcon(key, pal, art) {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const x = c.getContext('2d');
  art.forEach((row, y) => {
    for (let i = 0; i < 16; i++) {
      const ch = row[i];
      if (!ch || ch === '.' || !pal[ch]) continue;
      x.fillStyle = pal[ch];
      x.fillRect(i, y, 1, 1);
    }
  });
  return c.toDataURL();
}

/** Icon eines Gegenstands (Leiter, Fackel, Dynamit, Ausrüstung) – oder null */
export function itemIcon(key) {
  if (iconCache.has('i:' + key)) return iconCache.get('i:' + key);
  let def = PIX[key];
  if (key === 'bucket_water' || key === 'bucket_lava') {
    const b = PIX.bucket;
    def = { pal: { ...b.pal, c: key === 'bucket_water' ? '#3f86ff' : '#ff8a1a' }, art: b.art };
  }
  if (!def && /_bar$/.test(key)) def = ingotDef(BAR_COLORS[key] || '#c9ccd2');
  if (!def) return null;
  const url = pixIcon(key, def.pal, def.art);
  iconCache.set('i:' + key, url);
  return url;
}

/** Werkzeug-Icon (Schaufel / Spitzhacke / Maschinenwerkzeug) in der Materialfarbe */
export function toolIcon(kind, color, key = null) {
  // eigenes Design je Werkzeug (ChatGPT-Entwurf), sonst generisches Icon in der Materialfarbe
  const own = key && TOOL_ICON_ART[key];
  const ck = own ? `t:${key}` : `t:${kind}:${color}`;
  if (iconCache.has(ck)) return iconCache.get(ck);
  if (own) {
    const url = pixIcon(ck, own.pal, own.art);
    iconCache.set(ck, url);
    return url;
  }
  const m = hexToRgb(color);
  const pal = { h: shade(m, 1.3), m: shade(m, 1), d: shade(m, 0.66), o: '#1f1a16', w: '#a06a34', x: '#6b4423', k: '#2b2f38', l: '#5a3a24', g: '#5a6172', f: '#8d939c', y: '#ffd23f' };
  const art = {
    shovel: ['.........ooooo..', '........ohhhmmo.', '.......ohhmmmmdo', '.......ohmmmmddo', '.......ohmmmdddo', '........ommddoo.', '.......offooo...', '......owxo......', '.....owxo.......', '....owxo........', '...owxo.........', '..owxo..........', '.owxo...........', 'ollo............', 'l..l............', 'ollo............'],
    pickaxe: ['......oooo......', '....oohhmmoo....', '...ohmmmmmddo...', '..ohmdoooomddo..', '.ohmo..owxomddo.', '.ohdo.owxo..odo.', '.odo.owxo....odo', '.oo.owxo......oo', '...owxo.........', '..owxo..........', '.owxo...........', 'ollo............', 'olo.............', '.o..............', '................', '................'],
    axe: ['....ohhdo.......', '...ohhmmdo......', '..ohhmmmdo.oo...', '..ohhmmmmdowxo..', '...oohhmmdwxo...', '.....oohhdxo....', '.......owxddo...', '......owxodo....', '.....owxo.o.....', '....owxo........', '...owxo.........', '..owxo..........', '.olxo...........', 'ollo............', 'olo.............', '.o..............'],
    power: ['................', '...gggggg.......', '..gkkkkkkgmm....', '..gkyykkkgmmmhh.', '..gkkkkkkgmmmhhd', '..gkkkkkkgmm....', '...gggggg.......', '....gk..........', '....gk..........', '...ggk..........', '...gkk..........', '...gkk..........', '...ggg..........', '................', '................', '................'],
  }[kind];
  const url = art ? pixIcon(ck, pal, art) : null;
  iconCache.set(ck, url);
  return url;
}
