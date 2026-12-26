/**
 * Kleine Entdeckungen der Abenteuerwelt: Monsterlager mit Truhe, überfallener Händler und Schrein.
 * Sie liegen selten und abseits der Wege; was dort geschieht, steht in SpotHost.js und SpotClient.js.
 */
import { yard, FIRE } from '../../world/SitesTerra.js';
import { BLESSINGS } from '../Extras.js';

const { abs, hypot, floor, min } = Math;

/** Firstzelt: (x, z) Mitte der Öffnung, (dx, dz) Richtung nach hinten */
function tent(b, x, z, dx, dz, w, len, cloth, rim) {
  for (let l = 0; l < len; l++)
    for (let q = -w; q <= w; q++) {
      const X = x + dx * l + dz * q,
        Z = z + dz * l + dx * q,
        roof = w + 1 - abs(q);
      for (let y = 1; y <= roof; y++) b.set(X, y, Z, y === roof || l === len - 1 ? (l === 0 || l === len - 1 ? rim : cloth) : null);
      if (abs(q) < w) b.set(X, 0, Z, 'planks');
    }
}

/** Monsterlager: Palisade mit offenem Tor im Süden, drei Zelte um ein Feuer, im großen liegt die Beute */
function camp(b, r, g) {
  const R = 11;
  yard(b, g, 12, 9, (x, z) => (hypot(x, z) < 2.6 || (abs(x) < 2 && z < -2) ? 'gravel' : b.rnd(x, 0, z) < 0.35 ? 'dirt' : undefined));
  for (let x = -R; x <= R; x++)
    for (let z = -R; z <= R; z++) {
      const d = hypot(x, z);
      if (d < 9.9 || d >= 11.1 || (z < 0 && abs(x) < 3)) continue;
      const h = 3 + floor(b.rnd(x, 1, z) * 1.99);
      for (let y = 1; y <= h; y++) b.set(x, y, z, b.rnd(x, 2, z) < 0.4 ? 'oak_log' : 'dark_oak_log');
    }
  // Tor: zwei hohe Pfosten mit Tüchern und Laternen
  for (const x of [-3, 3]) {
    b.box(x, 1, -10, x, 6, -10, 'dark_oak_log');
    b.box(x, 3, -11, x, 5, -11, 'cloth_red');
    b.set(x, 7, -10, 'lantern');
  }
  b.box(-2, 6, -10, 2, 6, -10, 'dark_oak_log');
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(x, 1, z, 'slab_stone');
  b.set(0, 1, 0, 'dark_oak_log');
  tent(b, -5, 0, -1, 0, 2, 4, 'cloth_white', 'cloth_red');
  tent(b, 5, 0, 1, 0, 2, 4, 'cloth_white', 'cloth_red');
  tent(b, 0, 5, 0, 1, 3, 5, 'cloth_red', 'dark_oak_log');
  b.set(0, 1, 8, 'chest');
  for (const [x, y, z, k] of [[-2, 1, 7, 'barrel'], [2, 1, 7, 'crate'], [-6, 1, 5, 'crate'], [-7, 1, 5, 'crate'], [-6, 2, 5, 'barrel'], [6, 1, 5, 'hay'], [7, 1, 5, 'hay'], [6, 2, 5, 'hay'], [-6, 1, -5, 'barrel'], [7, 1, -4, 'crate'], [2, 1, -3, 'oak_log'], [-3, 1, -1, 'oak_log']]) b.set(x, y, z, k);
  const s = b.site;
  s.chest = b.world(0.5, 1, 8.5);
  s.cook = b.world(0.5, 1, 0.5);
  s.smoke = b.world(0.5, 1.9, 0.5);
  s.halos = [{ ...b.world(0.5, 2.2, 0.5), col: [1, 0.5, 0.15], size: 5 }];
  s.lamps = [{ ...b.world(0.5, 2.4, 0.5), range: 15, col: FIRE }, { ...b.world(0.5, 2.6, 6.5), range: 9, col: FIRE }, { ...b.world(0.5, 6, -11.5), range: 12, col: FIRE }];
  s.foes = [[0, 3], [-3, -3], [3, -4], [-4, 4], [4, 4], [0, -6], [-2, -8], [3, 1]].map(([x, z]) => b.world(x + 0.5, 1, z + 0.5));
}

/** Überfallener Händler: der Wagen ist zur Seite gekippt, die Ladung liegt verstreut */
function wagon(b, r, g) {
  const m = r(1) < 0.5 ? 1 : -1,
    set = (x, y, z, k) => b.set(m * x, y, z, k);
  yard(b, g, 8, 6, (x, z) => (abs(x + 1) < 1.6 || b.rnd(x, 0, z) < 0.12 ? 'gravel' : undefined));
  // Ladefläche liegt links auf, rechts stehen noch zwei Räder
  for (let z = -2; z <= 3; z++) {
    set(2, 1, z, 'slab_planks_dark_top');
    set(1, 1, z, 'slab_planks_dark');
    set(3, 2, z, 'slab_planks_dark');
    set(4, 2, z, 'planks');
  }
  for (const z of [-2, 3]) {
    set(4, 1, z, 'dark_oak_log');
    set(5, 1, z, 'dark_oak_log');
  }
  set(-1, 1, 3, 'dark_oak_log'); // abgerissenes Rad
  // zerrissene Plane über den hinteren zwei Dritteln
  for (let z = 0; z <= 3; z++) {
    set(4, 3, z, 'cloth_white');
    set(4, 4, z, 'cloth_white');
    if (z !== 1) set(3, 5, z, 'cloth_white');
    if (z > 1) set(2, 5, z, 'cloth_red');
    if (z === 3) for (let y = 3; y <= 4; y++) set(3, y, z, 'cloth_white');
  }
  set(3, 3, 2, 'crate');
  for (const [x, y, z, k] of [[-3, 1, 1, 'crate'], [-4, 1, 1, 'crate'], [-3, 2, 1, 'barrel'], [0, 1, -4, 'barrel'], [-4, 1, -3, 'crate'], [3, 1, -5, 'hay'], [-1, 1, 5, 'barrel'], [6, 1, 0, 'crate']]) set(x, y, z, k);
  set(4, 5, -2, 'lantern');
  for (let y = 3; y <= 4; y++) set(4, y, -2, 'fence_planks_dark');
  const s = b.site;
  s.npcs = [{ ...b.world(m * 0.5 + 0.5, 1, 1.5), yaw: m * -1.4, role: 'trader' }];
  s.lamps = [{ ...b.world(m * 4 + 0.5, 4.4, -2.6), range: 12, col: FIRE }];
  s.foes = [[-3, -2], [-2, 4], [2, -5], [-5, 0], [1, -6], [-5, 4]].map(([x, z]) => b.world(m * x + 0.5, 1, z + 0.5));
}

/** Schrein: Stufen, vier Säulen und ein Kristall in der Farbe seines Segens */
function shrine(b, r, g) {
  const s = b.site,
    q = BLESSINGS[s.bless];
  yard(b, g, 7, 9, (x, z) => (abs(x) < 1.5 && z < 0 ? 'gravel' : undefined));
  for (let x = -6; x <= 6; x++)
    for (let z = -6; z <= 6; z++) {
      const d = hypot(x, z);
      if (d < 4.6) b.set(x, 0, z, 'stonebrick');
      if (d < 3.6) b.set(x, 1, z, d > 2.6 ? 'slab_stonebrick' : 'stonebrick');
      else if (d > 4.8 && d < 6.6 && b.rnd(x, 3, z) < 0.3 && !(abs(x) < 2 && z < 0)) b.set(x, 1, z, ['lavender', 'daisy', 'poppy', 'cornflower'][floor(b.rnd(x, 4, z) * 4)]);
    }
  for (const x of [-3, 3])
    for (const z of [-3, 3]) {
      const h = min(6, 3 + floor(b.rnd(x, 5, z) * 5));
      b.set(x, 1, z, 'stonebrick');
      b.box(x, 2, z, x, h, z, 'marble');
      if (h > 4) b.set(x, h + 1, z, 'slab_stonebrick');
    }
  b.set(0, 2, 0, 'marble');
  b.set(0, 3, 0, 'slab_stonebrick');
  const col = [1, 3, 5].map((k) => parseInt(q.color.slice(k, k + 2), 16) / 255);
  s.stone = b.world(0.5, 2, 0.5); // darüber schwebt der Kristall (SpotClient)
  s.halos = [{ ...b.world(0.5, 5, 0.5), col, size: 5 }];
  s.lamps = [{ ...b.world(0.5, 5.4, 0.5), range: 13, col }];
}

export const SPOTS = {
  camp: { kind: 'camp', name: 'Monsterlager', r: 13, slope: 3, high: 9, build: camp },
  wagon: { kind: 'wagon', name: 'Überfallener Händler', r: 8, slope: 2, high: 6, build: wagon },
  shrine: {
    kind: 'shrine', name: 'Schrein', r: 7, slope: 3, high: 8, build: shrine,
    info: (b, r) => {
      const k = Object.keys(BLESSINGS);
      b.site.bless = k[floor(r(7) * k.length) % k.length];
      b.site.name = BLESSINGS[b.site.bless].place;
    },
  },
};
