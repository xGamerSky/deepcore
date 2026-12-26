/**
 * Orte auf Terra (ab meta.gen 9), Spuren früherer Menschen: Burgruine und versunkener Tempel (groß),
 * Windmühle, Schiffswrack und alte Mine (mittel), Brunnen, Lagerfeuer und Wegweiser (klein)
 */
import { castle, castleInfo } from './Castle.js';
import { sunken, sunkenInfo } from './SunkenTemple.js';
import { turf } from './SiteBuilder.js';
import { noise3 } from './Noise.js';

const { abs, hypot, round, floor, sin, cos, PI, max, min, sqrt } = Math;
export const FIRE = [1, 0.7, 0.38];

/** Platz freiräumen und mit dem Boden der Umgebung belegen; path(x, z) => Block oder undefined */
export function yard(b, g, R, high, path) {
  const top = turf(g, b.site.x, b.site.z);
  b.base((x, z) => hypot(x, z) < R, R, (x, y) => (y === 0 ? top : 'dirt'), 5);
  for (let x = -R; x <= R; x++)
    for (let z = -R; z <= R; z++) {
      if (hypot(x, z) >= R) continue;
      b.box(x, 1, z, x, high, z, null);
      b.set(x, 0, z, path?.(x, z) || top);
    }
}

// ------------------------------------------------------------------ klein

/** Ziehbrunnen mit Dach */
function well(b, r, g) {
  yard(b, g, 4.5, 7, (x, z) => (max(abs(x), abs(z)) === 2 && b.rnd(x, 0, z) < 0.7 ? 'gravel' : undefined));
  for (let x = -1; x <= 1; x++)
    for (let z = -1; z <= 1; z++) {
      for (let y = -9; y <= 1; y++) b.set(x, y, z, x || z ? (b.rnd(x, y, z) < 0.25 ? 'stonebrick' : 'cobble') : y < -8 ? 'cobble' : y <= -4 ? 'water' : null);
    }
  for (const x of [-1, 1]) for (let y = 2; y <= 3; y++) b.set(x, y, 0, 'fence_planks_dark');
  b.set(0, 3, 0, 'dark_oak_log');
  b.set(0, 2, 0, 'fence_planks');
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) b.set(x, 4, z, abs(x) < 2 && abs(z) < 2 ? 'planks_dark' : 'slab_planks_dark');
  b.box(-1, 5, 0, 1, 5, 0, 'slab_planks_dark');
  b.set(2, 1, 2, 'barrel');
}

/** Verlassenes Lagerfeuer: glüht noch, jemand war gerade erst hier */
function campfire(b, r, g) {
  const m = r(1) < 0.5 ? 1 : -1;
  yard(b, g, 8, 5, (x, z) => (hypot(x, z) < 2.4 ? 'gravel' : undefined));
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(x, 1, z, 'slab_stone');
  b.set(0, 1, 0, 'dark_oak_log');
  for (let i = -1; i <= 1; i++) {
    b.set(m * 3, 1, i, 'oak_log');
    if (i < 1) b.set(i, 1, -3, 'oak_log');
  }
  // Firstzelt, offen zum Feuer
  for (let l = 0; l <= 4; l++)
    for (let q = -2; q <= 2; q++) {
      const roof = 3 - abs(q),
        x = m * -(3 + l);
      for (let y = 1; y <= roof; y++) b.set(x, y, q, y === roof || l === 4 ? (l % 4 === 0 ? 'cloth_red' : 'cloth_white') : null);
      if (abs(q) < 2) b.set(x, 0, q, 'planks');
    }
  b.set(m * 3, 1, 3, 'crate');
  b.site.cook = b.world(0.5, 1, 0.5);
  b.site.smoke = b.world(0.5, 1.9, 0.5);
  b.site.halos = [{ ...b.world(0.5, 2.2, 0.5), col: [1, 0.5, 0.15], size: 5 }];
  b.site.lamps = [{ ...b.world(0.5, 2.4, 0.5), range: 14, col: FIRE }];
}

/** Wegweiser: Die Pfeile (SiteFx) zeigen zum nächsten mittleren und großen Ort */
function signpost(b, r, g) {
  yard(b, g, 2.6, 5, (x, z) => (b.rnd(x, 0, z) < 0.4 ? 'gravel' : undefined));
  b.set(0, 1, 0, 'cobble');
  for (let y = 2; y <= 4; y++) b.set(0, y, 0, 'fence_planks_dark');
  b.site.post = b.world(0.5, 3.4, 0.5);
}

// ------------------------------------------------------------------ mittel

/** Windmühle: Turm mit Haube, Flügel drehen sich (SiteFx), daneben ein Weizenfeld. Hier wohnt der Müller */
function mill(b, r, g) {
  const m = r(1) < 0.5 ? 1 : -1;
  yard(b, g, 13, 20, (x, z) => (abs(x) < 1.2 && z < -4 ? 'gravel' : undefined));
  for (let y = 0; y <= 13; y++) {
    const R = 4.6 - y * 0.11;
    for (let x = -5; x <= 5; x++)
      for (let z = -5; z <= 5; z++) {
        const d = hypot(x, z);
        if (d > R) continue;
        const wall = d > R - 1.05,
          win = wall && (y === 6 || y === 7 || y === 11) && (x === 0 || z === 0);
        b.set(x, y, z, y === 0 || y === 5 || y === 10 ? (wall && y ? 'dark_oak_log' : 'planks') : wall ? (win ? 'glass_yellow' : y <= 3 ? (b.rnd(x, y, z) < 0.25 ? 'cobble' : 'stonebrick') : 'plaster') : null);
      }
  }
  // Haube
  for (let k = 0; k <= 4; k++) for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) if (hypot(x, z) <= 4.4 - k * 0.95 && (hypot(x, z) > 3.2 - k * 0.95 || k === 4)) b.set(x, 14 + k, z, 'planks_dark');
  // Tür und Einrichtung
  for (let y = 1; y <= 3; y++) for (let z = -5; z <= -3; z++) b.set(0, y, z, y === 3 ? 'dark_oak_log' : null);
  for (const [x, z, k] of [[-2, 1, 'barrel'], [-2, 0, 'crate'], [2, 1, 'crate'], [2, 0, 'table'], [0, 2, 'treasure'], [1, 2, 'barrel'], [-1, 2, 'crate']]) b.set(x, 1, z, k);
  b.set(2, 2, 1, 'crate');
  b.box(0, 1, 0, 0, 9, 0, 'dark_oak_log'); // Königswelle
  b.box(-1, 2, -1, 1, 2, 1, (x, y, z) => (x || z ? 'slab_stone' : undefined));
  b.site.blades = { ...b.world(0.5, 11.5, -4.6), r: 7.4 };
  // Weizenfeld mit Zaun
  for (let x = 7; x <= 12; x++)
    for (let z = -5; z <= 5; z++) {
      if (hypot(x, z) > 12.4) continue;
      const rim = x === 7 || abs(z) === 5 || hypot(x + 1, z) > 12.4 || hypot(x, abs(z) + 1) > 12.4;
      b.set(m * x, 0, z, rim ? turf(g, b.site.x, b.site.z) : 'dirt');
      if (!(x === 7 && z === 0)) b.set(m * x, 1, z, rim ? 'fence_planks' : 'wheat_3');
    }
  for (const [x, y, z] of [[-6, 1, 3], [-7, 1, 3], [-6, 1, 4], [-6, 2, 3]]) b.set(m * x, y, z, 'hay');
  b.set(m * -6, 1, -4, 'cart');
  b.set(2, 3, -5, 'lantern');
  b.set(-2, 3, -5, 'lantern');
  b.site.lamps = [{ ...b.world(0.5, 3.4, -5.6), range: 12, col: FIRE }, { ...b.world(0.5, 3.6, 0.5), range: 9, col: FIRE }];
  b.site.resident = { ...b.world(m * 3 + 0.5, 1, -6.5), yaw: PI, type: 'miller' };
}

/** Liegt hier in der Nähe ein Ufer? Sucht um den Zufallspunkt herum einen flachen Strand */
function shore(g, x0, z0) {
  for (let d = 0; d <= 60; d += 12)
    for (let i = 0; i < (d ? 8 : 1); i++) {
      const x = round(x0 + cos(i * 0.785) * d),
        z = round(z0 + sin(i * 0.785) * d),
        t = g.surfaceTop(x, z);
      if (t < 0 || t > 3 || g.wetAt(x, z)) continue;
      let wet = 0,
        ok = true;
      for (let k = 0; k < 8 && ok; k++) {
        const px = round(x + cos(k * 0.785) * 13),
          pz = round(z + sin(k * 0.785) * 13),
          h = g.surfaceTop(px, pz);
        if (g.wetAt(px, pz) && h < -1) wet++;
        else ok = abs(h - t) <= 4;
      }
      if (ok && wet >= 2 && wet <= 5) return { x, z, top: t };
    }
  return null;
}

/** Schiffswrack: in zwei Teile zerbrochen am Strand; hier angelt jemand */
function wreck(b, r, g) {
  const turn = r(1) < 0.5,
    m = r(2) < 0.5 ? 1 : -1;
  const set = (l, y, q, k) => (turn ? b.set(q, y, m * l, k) : b.set(m * l, y, q, k));
  const at = (l, y, q) => (turn ? b.world(q + 0.5, y, m * l + 0.5) : b.world(m * l + 0.5, y, q + 0.5));
  b.base((x, z) => hypot(x, z) < 13, 13, 'sand', 6);
  for (let x = -13; x <= 13; x++)
    for (let z = -13; z <= 13; z++) {
      if (hypot(x, z) >= 13) continue;
      b.box(x, 1, z, x, 14, z, null);
      b.set(x, 0, z, 'sand');
    }
  /** halbe Breite des Rumpfs */
  const half = (l, y) => {
    const t = abs(l) / 11,
      w = l > 0 ? 3.9 * sqrt(max(0, 1 - t ** 2.3)) : 3.9 * (1 - 0.25 * t ** 3);
    return w * (0.55 + 0.45 * sqrt(max(0, min(1, (y + 1) / 4))));
  };
  const D = 4;
  /** Bug (l > 0): abgebrochen, nach vorn angehoben und einen Block zur Seite gerutscht */
  const put = (l, y, q, k) => (l > 0 ? set(l + 1, y - 1 + round((l - 2) * 0.32), q + 1, k) : set(l, y, q, k));
  for (let l = -11; l <= 11; l++)
    for (let q = -5; q <= 5; q++)
      for (let y = -2; y <= D + 1; y++) {
        const rail = y === D + 1;
        if (abs(l) < 1 || abs(q) > half(l, min(y, D)) + 0.3) continue;
        const outer = abs(q) + 1 > half(l, min(y, D)) + 0.3 || abs(l) === 11 || (l > 0 && abs(q) > half(l + 1, y) + 0.3),
          torn = abs(l) <= 2 ? b.rnd(l, y, q) < 0.3 + (y + 2) * 0.09 : noise3((b.site.x + l) / 3, y / 2.4, (b.site.z + q) / 3, 0x81) > 0.67;
        if (rail) {
          if (outer && abs(l) > 2 && b.rnd(l, 9, q) < 0.75) put(l, y, q, 'fence_planks_dark');
          continue;
        }
        if (y === D && !outer) {
          if (l > 3 || l < -4) put(l, y, q, 'planks');
          continue;
        }
        if (!outer && y > -1) continue;
        if (torn && y > 0) continue;
        put(l, y, q, y === D ? 'dark_oak_log' : y === 2 ? 'planks' : 'planks_dark');
      }
  // Kiel und Spanten in der Bruchstelle
  for (let l = -2; l <= 3; l++) set(l, 0, 0, 'dark_oak_log');
  for (const l of [-2, 0, 2]) for (const e of [-1, 1]) for (let y = 0; y <= 2 + floor(b.rnd(l, 0, e) * 3); y++) set(l, y, e * 3 + (l > 0 ? 1 : 0), 'dark_oak_log');
  for (let i = 0; i < 4; i++) set(12 + i, D + 2 + (i >> 1), 1, 'dark_oak_log'); // Bugspriet
  // Achterdeck mit Resten der Kajüte
  for (let l = -11; l <= -6; l++)
    for (let q = -3; q <= 3; q++) {
      if (abs(q) > half(l, D) + 0.3) continue;
      set(l, D, q, 'planks');
      const wall = l === -11 || l === -6 || abs(q) + 1 > half(l, D) + 0.3;
      if (wall && !(l === -6 && !q)) for (let y = 1; y <= 1 + b.rnd(l, 4, q) * 3; y++) set(l, D + y, q, 'planks_dark');
    }
  set(-10, D + 1, 0, 'treasure');
  set(-9, D + 1, 1, 'crate');
  for (let i = 0; i <= 4; i++) set(-5 + i, D - 1 - i + 1, -1, i < 4 ? 'planks' : 'sand'); // Planke hinauf
  for (let i = 0; i <= 3; i++) for (let y = 0; y < D - i; y++) set(-5 + i, y, -1, 'planks_dark');
  // Großmast mit zerrissenem Segel, der Fockmast liegt im Sand
  for (let y = 0; y <= 12; y++) set(-4, y, 1, 'dark_oak_log');
  for (let q = -3; q <= 5; q++) {
    set(-4, 11, q, 'dark_oak_log');
    if (q !== 1) for (let k = 1; k <= 2 + floor(b.rnd(q >> 1, 5, 0) * 4); k++) set(-4, 11 - k, q, 'cloth_white');
  }
  for (let i = 0; i <= 8; i++) set(3 - i, 1, 8, 'dark_oak_log');
  for (let k = -2; k <= 2; k++) set(-3, 1, 8 + k, 'dark_oak_log');
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) if (b.rnd(i, 1, k) < 0.8) set(-2 + i, 1, 8 + k, 'cloth_white');
  for (const [l, q, k] of [[1, -5, 'crate'], [0, -6, 'barrel'], [6, 7, 'crate'], [0, 5, 'barrel']]) set(l, 1, q, k);
  // Platz des Anglers: Feuer, Hocker, Trockengestell
  for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(4 + i, 1, -8 + k, 'slab_stone');
  set(4, 1, -8, 'dark_oak_log');
  set(7, 1, -7, 'oak_log');
  for (const l of [-1, 1]) for (let y = 1; y <= 2; y++) set(l * 2, y, -9, 'fence_planks');
  for (let l = -2; l <= 2; l++) set(l, 3, -9, 'fence_planks');
  b.site.cook = at(4, 1, -8);
  b.site.smoke = at(4, 1.6, -8);
  b.site.halos = [{ ...at(4, 2.2, -8), col: [1, 0.5, 0.15], size: 5 }];
  b.site.lamps = [{ ...at(4, 2.6, -8), range: 13, col: FIRE }];
  b.site.resident = { ...at(6, 1, -9), yaw: turn ? PI / 2 : PI, type: 'angler' };
}

/** Alte Mine: Felshügel mit Stolleneingang, Schienen und Loren; am Eingang handelt jemand mit Fundstücken */
function mine(b, r, g) {
  const m = r(1) < 0.5 ? 1 : -1;
  yard(b, g, 13, 13, (x, z) => (z < -1 && abs(x) < 3 + b.rnd(x, 0, z) * 2 ? 'gravel' : undefined));
  // Hügel
  for (let x = -11; x <= 11; x++)
    for (let z = -3; z <= 12; z++) {
      if (hypot(x, z) >= 12.8) continue;
      const n = noise3((b.site.x + x) / 4, 0, (b.site.z + z) / 4, 0x91),
        h = 9.5 * (1 - (x / 11.5) ** 2 - ((z - 5) / 8.6) ** 2) + (n - 0.5) * 3;
      for (let y = 1; y <= h; y++) {
        const v = noise3((b.site.x + x) / 3, y / 3, (b.site.z + z) / 3, 0x92);
        b.set(x, y, z, y > h - 1 && z > 1 ? turf(g, b.site.x, b.site.z) : v > 0.68 ? 'cobble' : v < 0.3 ? 'granite' : 'stone');
      }
    }
  // Stollen: schräg hinunter, dann waagerecht
  const floorAt = (z) => (z <= 0 ? 0 : max(-7, -z));
  for (let z = -4; z <= 19; z++) {
    const f = floorAt(z);
    for (let x = -3; x <= 3; x++)
      for (let y = f - 1; y <= f + 5; y++) {
        const inn = abs(x) <= 1 && y > f && y <= f + 3 + (z > 0 && z < 8 ? 1 : 0);
        if (inn) b.set(x, y, z, null);
        else if (z > -2 && (y <= 0 || b.get(x, y, z) === undefined)) b.set(x, y, z, y === f ? 'gravel' : b.rnd(x, y, z) < 0.07 && y < -2 ? (b.rnd(x, y, z, 2) < 0.5 ? 'coal' : 'copper') : 'stone');
      }
    for (let x = -1; x <= 1; x++) b.set(x, f, z, z > 0 && z < 8 ? 'stairs_stonebrick_s' : 'gravel');
    if (z <= 0 || z >= 8) b.set(0, f + 1, z, 'rail_z');
    // Holzrahmen
    if (z === -4 || z === -1 || (z >= 8 && z % 4 === 0)) {
      for (const x of [-2, 2]) b.box(x, f, z, x, f + 4, z, 'dark_oak_log');
      b.box(-2, f + 4, z, 2, f + 4, z, 'dark_oak_log');
      if (z > 0) b.set(1, f + 3, z, 'lantern');
    }
  }
  for (let x = -3; x <= 3; x++) for (let y = 5; y <= 6; y++) if (abs(x) < 3 || y < 6) b.set(x, y, -3, 'stone');
  // Kammer am Ende: eingestürzt, Truhe
  b.box(-5, -8, 14, 5, -2, 20, (x, y, z) => (y === -7 ? 'gravel' : abs(x) === 5 || z === 20 || z === 14 || y === -8 || y === -2 ? (abs(x) <= 1 && z === 14 && y > -7 && y < -3 ? undefined : b.rnd(x, y, z) < 0.12 ? 'coal' : 'stone') : null));
  for (let z = 14; z <= 17; z++) b.set(0, -6, z, 'rail_z');
  for (let x = -4; x <= 4; x++) for (let z = 17; z <= 19; z++) for (let y = -6; y <= -6 + (z - 16) * b.rnd(x, 0, z) * 1.6 - 0.6; y++) if (abs(x) > 1 || z > 18) b.set(x, y, z, 'cobble');
  b.set(3, -6, 15, 'treasure');
  b.set(-3, -6, 15, 'crate');
  b.set(-4, -6, 16, 'barrel');
  b.set(0, -6, 12, 'cart');
  b.set(-2, -3, 17, 'lantern');
  // Gleis draußen, Lore, Halde, Prellbock
  for (let z = -11; z <= -5; z++) b.set(0, 1, z, 'rail_z');
  b.set(0, 1, -12, 'dark_oak_log');
  b.set(0, 1, -9, 'cart');
  for (let x = 4; x <= 9; x++) for (let z = -8; z <= -3; z++) for (let y = 1; y <= 3.4 - hypot(x - 6.5, z + 5.5) * 1.1; y++) b.set(m * x, y, z, b.rnd(x, y, z) < 0.5 ? 'gravel' : 'cobble');
  // Stand des Händlers
  const X = -7,
    Z = -7;
  for (const [i, k] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) for (let y = 1; y <= 3; y++) b.set(m * (X + i), y, Z + k, 'fence_planks_dark');
  for (let i = -2; i <= 2; i++) for (let k = -1; k <= 1; k++) b.set(m * (X + i), 4, Z + k, i & 1 ? 'cloth_white' : 'cloth_red');
  for (let i = -1; i <= 1; i++) b.set(m * (X + i), 1, Z - 1, 'table');
  for (const [i, k, q] of [[-2, 0, 'barrel'], [2, 2, 'crate'], [1, 2, 'crate']]) b.set(m * (X + i), 1, Z + k, q);
  b.set(m * (X + 2), 3, Z - 2, 'lantern');
  b.site.lamps = [{ ...b.world(m * (X + 2) + 0.5, 3, Z - 1.6), range: 12, col: FIRE }, { ...b.world(1.5, -4, 8.5), range: 11, col: FIRE }, { ...b.world(-1.5, -3.4, 16.5), range: 12, col: FIRE }];
  b.site.resident = { ...b.world(m * X + 0.5, 1, Z + 0.5), yaw: PI, type: 'merchant' };
}

export const TERRA_SITES = {
  since: 9,
  large: [
    { kind: 'castle', name: 'Burgruine', r: 27, slope: 6, high: 36, info: castleInfo, build: castle },
    { kind: 'sunken', name: 'Versunkener Tempel', r: 28, slope: 4, high: 13, low: true, info: sunkenInfo, build: sunken },
  ],
  medium: [
    { kind: 'mill', name: 'Alte Windmühle', r: 13, slope: 4, high: 20, on: (biome) => !biome.snow, build: mill },
    { kind: 'wreck', name: 'Schiffswrack', r: 13, slope: 4, high: 12, spot: shore, build: wreck },
    { kind: 'mine', name: 'Alter Mineneingang', r: 13, slope: 4, high: 13, build: mine },
  ],
  small: [
    { kind: 'well', name: 'Brunnen', r: 5, slope: 2, high: 6, build: well },
    { kind: 'campfire', name: 'Verlassenes Lagerfeuer', r: 8, slope: 2, high: 5, build: campfire },
    { kind: 'signpost', name: 'Wegweiser', r: 3, slope: 2, high: 5, build: signpost },
  ],
};
