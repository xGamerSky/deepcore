/**
 * Behausungen der Monster: Goblinhütten und -dörfer, Orkdörfer und -festungen, Ogerhöhlen. Je weiter draußen, desto
 * mächtiger. Wo sie liegen, entscheidet AdventureSites.js, wer darin steht, SpotHost.js.
 */
import { yard, FIRE } from '../../world/SitesTerra.js';

const { abs, hypot, floor, min, max, round, sin, cos, PI } = Math;
const LOG = 'dark_oak_log';

/** Punkt auf einem Kreis, Winkel ab Norden (+z) im Uhrzeigersinn */
const polar = (a, d) => [round(sin(a) * d), round(cos(a) * d)];

/** Runde Hütte mit Strohdach; die Tür zeigt zur Mitte des Orts. R: Radius innen */
function hut(b, x, z, R, wall = LOG, dir = null) {
  const [dx, dz] = dir || (abs(x) > abs(z) ? [-Math.sign(x), 0] : [0, -Math.sign(z) || -1]);
  for (let i = -R - 2; i <= R + 2; i++)
    for (let k = -R - 2; k <= R + 2; k++) {
      const d = hypot(i, k),
        door = i * dx + k * dz > 0 && abs(i * dz + k * dx) < 1.5;
      if (d < R + 1.5) {
        b.set(x + i, 0, z + k, 'dirt');
        for (let y = 1; y <= 3; y++) b.set(x + i, y, z + k, d < R + 0.5 || (door && y < 3) ? null : b.rnd(x + i, y, z + k) < 0.3 ? 'planks_dark' : wall);
      }
      // Dach: nach oben enger werdende Ringe
      for (let y = 0; y <= R + 1; y++) {
        const q = R + 2.2 - y;
        if (d < q && d >= q - 1.7) b.set(x + i, 4 + y, z + k, 'hay');
      }
    }
}

/** Langhaus der Orks: Balkenwände, dunkles Satteldach. Der Giebel mit der Tür zeigt nach (dx, dz) */
function longhouse(b, x, z, dx, dz, w = 3, l = 5) {
  const at = (q, y, t, k) => b.set(x + dz * q + dx * t, y, z + dx * q + dz * t, k);
  for (let t = -l; t <= l; t++)
    for (let q = -w; q <= w; q++) {
      const side = abs(q) === w,
        end = abs(t) === l;
      at(q, 0, t, 'planks_dark');
      for (let y = 1; y <= 3; y++) at(q, y, t, side || end ? (t === l && abs(q) < 2 ? null : side && abs(t) % 3 === 1 && y === 2 ? 'fence_planks_dark' : LOG) : null);
      // Giebel
      if (end) for (let y = 4; y <= 3 + w - abs(q); y++) at(q, y, t, 'planks_dark');
      else for (let y = 4; y <= 3 + w - abs(q); y++) at(q, y, t, null);
    }
  for (let t = -l - 1; t <= l + 1; t++) for (let q = -w - 1; q <= w + 1; q++) at(q, 4 + w - abs(q), t, q ? 'planks_dark' : LOG);
  for (const q of [-2, 2]) for (let y = 2; y <= 3; y++) at(q, y, l + 1, 'cloth_red');
}

/** Palisade: Ring aus Pfählen mit Tor im Süden (halbe Breite gate). gaps: Anteil der fehlenden Pfähle */
function palisade(b, R, h, gate, gaps = 0) {
  for (let x = -R - 1; x <= R + 1; x++)
    for (let z = -R - 1; z <= R + 1; z++) {
      const d = hypot(x, z);
      if (d < R - 0.6 || d >= R + 0.6 || (z < 0 && abs(x) <= gate)) continue;
      if (b.rnd(x, 7, z) < gaps) continue;
      const n = h + floor(b.rnd(x, 1, z) * 1.99);
      for (let y = 1; y <= n; y++) b.set(x, y, z, b.rnd(x, 2, z) < 0.35 ? 'oak_log' : LOG);
    }
  // Torpfosten mit Tüchern und Laternen
  for (const x of [-gate - 1, gate + 1]) {
    b.box(x, 1, -R, x, h + 3, -R, LOG);
    b.box(x, h, -R - 1, x, h + 2, -R - 1, 'cloth_red');
    b.set(x, h + 4, -R, 'lantern');
  }
  b.box(-gate, h + 3, -R, gate, h + 3, -R, LOG);
}

/** Wachgerüst: vier Pfosten, Plattform, Laterne */
function watch(b, x, z, h) {
  for (const i of [-1, 1]) for (const k of [-1, 1]) b.box(x + i, 1, z + k, x + i, h, z + k, LOG);
  b.box(x - 2, h + 1, z - 2, x + 2, h + 1, z + 2, 'planks_dark');
  for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) if (max(abs(i), abs(k)) === 2) b.set(x + i, h + 2, z + k, 'fence_planks_dark');
  b.box(x, h + 2, z, x, h + 4, z, LOG);
  b.set(x, h + 5, z, 'lantern');
  b.site.lamps.push({ ...b.world(x + 0.5, h + 5.4, z + 0.5), range: 13, col: FIRE });
}

/** Feuerstelle in der Mitte, an der man nach dem Kampf auch kochen kann */
function hearth(b, x, z, big = false) {
  const s = b.site;
  for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(x + i, 1, z + k, 'slab_stone');
  if (big) for (const i of [-1, 1]) for (const k of [-1, 1]) b.set(x + i, 1, z + k, 'cobble');
  b.set(x, 1, z, LOG);
  s.cook = b.world(x + 0.5, 1, z + 0.5);
  s.smoke = b.world(x + 0.5, 1.9, z + 0.5);
  s.halos = [{ ...b.world(x + 0.5, 2.2, z + 0.5), col: [1, 0.5, 0.15], size: big ? 7 : 5 }];
  s.lamps.push({ ...b.world(x + 0.5, 2.6, z + 0.5), range: big ? 19 : 15, col: FIRE });
}
const junk = (b, list) => {
  for (const [x, y, z, k] of list) b.set(x, y, z, k);
};
const lamp = (b, x, y, z, range = 11) => b.site.lamps.push({ ...b.world(x + 0.5, y, z + 0.5), range, col: FIRE });
/** Plätze der Bewohner: [x, z, Rolle]. Rollen: w Krieger, a Schütze, s Schamane, c Anführer, b Herr der Festung */
const posts = (b, list, y = 1) => (b.site.foes = list.map(([x, z, t, h = y]) => ({ ...b.world(x + 0.5, h, z + 0.5), t })));
const paths = (b, R) => (x, z) => (hypot(x, z) < R ? 'gravel' : abs(x) < 2 && z < 0 ? 'gravel' : b.rnd(x, 0, z) < 0.3 ? 'dirt' : undefined);

function goblinHut(b, r, g) {
  const s = b.site,
    m = r(1) < 0.5 ? 1 : -1;
  s.lamps = [];
  yard(b, g, 10, 9, paths(b, 2.4));
  hut(b, m * 2, 4, 3, 'oak_log', [0, -1]);
  b.set(m * 2, 1, 6, 'chest');
  s.chest = b.world(m * 2 + 0.5, 1, 6.5);
  hearth(b, -m * 3, -2);
  // windschiefer Zaun
  for (let i = 0; i < 26; i++) {
    const [x, z] = polar((i / 26) * 2 * PI, 8.4);
    if ((abs(x) > 2 || z > 0) && b.rnd(x, 5, z) < 0.55) b.set(x, 1, z, 'fence_planks');
  }
  junk(b, [[-m * 5, 1, 2, 'crate'], [-m * 5, 1, 3, 'barrel'], [m * 6, 1, -1, 'hay'], [m * 5, 1, 0, 'crate']]);
  lamp(b, m * 2, 2.6, 4, 9);
  posts(b, [[-m * 3, 1, 'w'], [m * 3, -3, 'w'], [-m * 5, -4, 'a'], [m, -6, 'w'], [-m * 1, -4, 's']]);
}

function goblinVillage(b, r, g) {
  const s = b.site;
  s.lamps = [];
  yard(b, g, 25, 12, paths(b, 5));
  palisade(b, 22, 3, 3, 0.12);
  hearth(b, 0, 0, true);
  for (const a of [62, 118, 242, 298]) hut(b, ...polar((a * PI) / 180, 15), 3, r(a) < 0.5 ? LOG : 'oak_log');
  // Hütte des Häuptlings
  hut(b, 0, 14, 4, LOG, [0, -1]);
  b.set(0, 1, 17, 'chest');
  s.chest = b.world(0.5, 1, 17.5);
  for (const x of [-3, 3]) {
    b.box(x, 1, 8, x, 4, 8, LOG);
    b.set(x, 5, 8, 'lantern');
    b.box(x, 2, 7, x, 3, 7, 'cloth_red');
  }
  watch(b, -8, -15, 5);
  lamp(b, 0, 2.6, 14);
  lamp(b, 0, 6, -22, 13);
  junk(b, [[8, 1, -14, 'hay'], [9, 1, -14, 'hay'], [8, 2, -14, 'hay'], [11, 1, -12, 'crate'], [-15, 1, 0, 'barrel'], [-15, 1, 1, 'crate'], [15, 1, 0, 'crate'], [15, 1, -1, 'crate'], [15, 2, 0, 'barrel'], [7, 1, 17, 'barrel'], [-7, 1, 17, 'crate']]);
  posts(b, [[0, 7, 'c'], [-2, -17, 'w'], [2, -17, 'w'], [-9, 2, 'w'], [9, 2, 'a'], [3, 5, 's'], [-8, -5, 'w'], [8, -6, 'w'], [-4, 5, 'a'], [12, 0, 'a'], [-12, 0, 's'], [0, -10, 'w']]);
}

function orcVillage(b, r, g) {
  const s = b.site;
  s.lamps = [];
  yard(b, g, 30, 13, paths(b, 6));
  palisade(b, 27, 5, 3);
  hearth(b, 0, -2, true);
  for (const m of [-1, 1]) {
    longhouse(b, m * 17, 8, -m, 0);
    longhouse(b, m * 17, -8, -m, 0);
    watch(b, m * 9, -20, 6);
  }
  // Halle des Kriegsherrn
  longhouse(b, 0, 17, 0, -1, 4, 6);
  b.set(0, 1, 21, 'chest');
  s.chest = b.world(0.5, 1, 21.5);
  lamp(b, 0, 3, 17, 12);
  lamp(b, 0, 7, -27, 13);
  // Pfahl mit Bannern
  b.box(7, 1, 4, 7, 8, 4, LOG);
  b.box(8, 5, 4, 9, 7, 4, 'cloth_red');
  junk(b, [[-8, 1, 15, 'crate'], [-8, 2, 15, 'barrel'], [-9, 1, 15, 'crate'], [8, 1, 15, 'barrel'], [9, 1, 15, 'barrel'], [22, 1, 0, 'hay'], [22, 1, 1, 'hay'], [22, 2, 0, 'hay'], [-22, 1, 0, 'crate'], [-22, 1, 1, 'barrel'], [-6, 1, 3, 'oak_log'], [-6, 1, 4, 'oak_log']]);
  posts(b, [[0, 8, 'c'], [-2, -22, 'w'], [2, -22, 'w'], [-9, 1, 'w'], [10, 0, 'w'], [4, 5, 's'], [-7, -10, 'w'], [8, -11, 'a'], [-4, 6, 'w'], [12, -4, 'a'], [-12, -3, 's'], [0, -12, 'w']]);
}

/** Festung: runder Steinwall mit sechs Türmen und Torhaus, innen Kasernen und die Terrasse des Kriegsfürsten */
function orcFort(b, r, g) {
  const s = b.site,
    R = 33,
    stone = (x, y, z) => {
      const v = b.rnd(x, y, z);
      return v < 0.45 ? 'granitebrick' : v < 0.7 ? 'granite' : v < 0.88 ? 'cobble' : 'stonebrick';
    };
  s.lamps = [];
  yard(b, g, 40, 22, (x, z) => (hypot(x, z) < 8 || (abs(x) < 3 && z < 14) ? (b.rnd(x, 3, z) < 0.5 ? 'cobble' : 'gravel') : b.rnd(x, 0, z) < 0.45 ? 'dirt' : undefined));
  for (let x = -R - 2; x <= R + 2; x++)
    for (let z = -R - 2; z <= R + 2; z++) {
      const d = hypot(x, z);
      if (d < R - 0.6 || d >= R + 1.6) continue;
      if (z < 0 && abs(x) <= 3) continue;
      for (let y = 1; y <= 7; y++) b.set(x, y, z, stone(x, y, z));
      // Zinnen außen, spitze Pfähle dazwischen
      if (d >= R + 0.6) b.set(x, 8, z, (x + z) & 1 ? 'granitebrick' : LOG);
      if (d >= R + 0.6 && !((x + z) & 1)) b.set(x, 9, z, LOG);
    }
  const tower = (cx, cz, h, q) => {
    for (let x = -q - 1; x <= q + 1; x++)
      for (let z = -q - 1; z <= q + 1; z++) {
        const d = hypot(x, z);
        if (d >= q + 0.5) continue;
        for (let y = 1; y <= h; y++) b.set(cx + x, y, cz + z, stone(cx + x, y, cz + z));
        if (d >= q - 0.6) b.set(cx + x, h + 1, cz + z, (x + z) & 1 ? 'granitebrick' : null);
      }
    b.box(cx, h + 1, cz, cx, h + 4, cz, LOG);
    b.box(cx + 1, h + 3, cz, cx + 2, h + 4, cz, 'cloth_red');
    b.set(cx, h + 5, cz, 'lantern');
    lamp(b, cx, h + 5.4, cz, 14);
  };
  for (const a of [40, 90, 140, 220, 270, 320]) tower(...polar((a * PI) / 180, R), 11, 3);
  // Torhaus: zwei Türme, dazwischen der Bogen
  for (const m of [-1, 1]) tower(m * 6, -R, 12, 2);
  b.box(-3, 6, -R - 1, 3, 8, -R + 1, (x, y, z) => stone(x, y, z));
  b.box(-2, 5, -R - 1, 2, 5, -R - 1, 'fence_metal');
  b.box(-1, 7, -R - 2, 1, 10, -R - 2, 'cloth_red');
  hearth(b, 0, -6, true);
  for (const m of [-1, 1]) {
    longhouse(b, m * 20, -10, -m, 0, 3, 6);
    longhouse(b, m * 20, 5, -m, 0, 3, 6);
    // Reihen aus Pfählen lenken den Weg zur Terrasse
    for (let k = 0; k < 7; k++) b.box(m * (7 + k), 1, -17, m * (7 + k), 3 + (k & 1), -17, LOG);
    lamp(b, m * 14, 3, 5, 12);
  }
  // Terrasse: eine Stufe hoch, dahinter Mauer, Thron und Schatz
  for (let x = -10; x <= 10; x++)
    for (let z = 14; z <= 26; z++) {
      if (hypot(x, z) > 30) continue;
      b.set(x, 1, z, x === -10 || x === 10 || z === 14 ? 'slab_granitebrick' : 'granitebrick');
      if (z >= 25 && abs(x) < 8) for (let y = 2; y <= 9 - (abs(x) >> 1); y++) b.set(x, y, z, stone(x, y, z));
    }
  b.box(-1, 2, 23, 1, 2, 24, LOG);
  b.set(0, 3, 23, 'chair_n');
  for (const x of [-6, -3, 3, 6]) b.box(x, 3, 24, x, 6, 24, 'cloth_red');
  for (const x of [-8, 8]) {
    b.box(x, 2, 17, x, 6, 17, LOG);
    b.set(x, 7, 17, 'lantern');
    lamp(b, x, 7.4, 17, 14);
  }
  b.set(4, 2, 23, 'chest');
  s.chest = b.world(4.5, 2, 23.5);
  junk(b, [[-5, 2, 23, 'crate'], [-6, 2, 23, 'barrel'], [6, 2, 23, 'barrel'], [12, 1, 18, 'hay'], [12, 2, 18, 'hay'], [13, 1, 18, 'hay'], [-12, 1, 18, 'crate'], [-13, 1, 18, 'crate'], [-12, 2, 18, 'barrel'], [9, 1, -22, 'crate'], [-9, 1, -22, 'barrel']]);
  posts(b, [[0, 18, 'b', 2], [-6, 10, 'c'], [-2, -27, 'w'], [2, -27, 'w'], [-10, -8, 'w'], [10, -8, 'w'], [6, 10, 's'], [-9, 3, 'w'], [9, 3, 'a'], [-11, -13, 'a'], [11, -13, 'w'], [6, 12, 'c'], [-5, -20, 'w'], [5, -20, 's'], [-12, 7, 'w'], [12, 7, 'w'], [0, 4, 'a'], [0, -12, 'w']]);
}

/** Ogerhöhle: Felskuppe am Hang, der Eingang zeigt talwärts (spot.d: 0 Süden, 1 Westen, 2 Norden, 3 Osten) */
function ogreCave(b, r, g, { d }) {
  const s = b.site,
    [ux, uz] = [[0, -1], [-1, 0], [0, 1], [1, 0]][d],
    // eigene Achsen: t zum Eingang hin, q quer dazu
    at = (q, t) => [ux * t + uz * q, uz * t - ux * q],
    set = (q, y, t, k) => {
      const [x, z] = at(q, t);
      b.set(x, y, z, k);
    },
    rock = (q, y, t) => {
      const v = b.rnd(q, y, t);
      return v < 0.6 ? 'stone' : v < 0.85 ? 'granite' : 'cobble';
    };
  s.lamps = [];
  const inside = (q, y, t) => hypot(q / 5.6, (y - 1) / 6.2, (t + 1) / 6.6) < 1 || (t > 0 && abs(q) <= 3 - (y > 4 ? 1 : 0) && y <= 5);
  for (let q = -10; q <= 10; q++)
    for (let t = -11; t <= 13; t++) {
      const e = hypot(q / 9.4, (min(t, 7) + 1) / 9.8);
      const [x, z] = at(q, t);
      if (t > 7 && abs(q) > 4) continue;
      // Boden und Unterbau
      if (e < 1.05 || (t > 0 && abs(q) <= 4)) {
        b.set(x, 0, z, b.rnd(x, 1, z) < 0.5 ? 'gravel' : 'stone');
        for (let y = -1; y >= -6; y--) b.fill(x, y, z, 'stone');
      }
      for (let y = 1; y <= 10; y++) {
        if (inside(q, y, t)) set(q, y, t, null);
        // Kuppe nur, wo sonst Luft wäre: Der Berg selbst bleibt, wie er ist
        else if (t <= 8 && hypot(q / 9.2, (y - 1) / (8.6 + b.rnd(q, 9, t) * 1.2), (t + 1) / 9.6) < 1) b.fill(x, y, z, rock(q, y, t));
      }
      // vor dem Eingang ist der Hang frei
      if (t > 8 && abs(q) <= 4) for (let y = 1; y <= 7; y++) set(q, y, t, null);
    }
  hearth(b, ...at(0, -1));
  s.halos[0].size = 4;
  const [cx, cz] = at(0, -6);
  b.set(cx, 1, cz, 'chest');
  s.chest = b.world(cx + 0.5, 1, cz + 0.5);
  // Knochen und Beute vergangener Mahlzeiten
  for (const [q, t] of [[-4, -2], [4, -3], [-3, 4], [3, 6]]) {
    const [x, z] = at(q, t);
    b.set(x, 1, z, b.rnd(x, 2, z) < 0.5 ? 'fossil' : 'barrel');
  }
  for (const q of [-4, 4]) {
    for (let y = 1; y <= 3; y++) set(q, y, 9, LOG);
    set(q, 4, 9, 'lantern');
  }
  const [lx, lz] = at(-4, 9);
  lamp(b, lx, 4.4, lz, 12);
  posts(b, [[...at(0, 4), 'w'], [...at(2, -4), 'w'], [...at(-2, -4), 'c']]);
}

/** solo/more: so viele stehen für einen Helden da und je weiterem in der Nähe; loot: Vielfaches der Lagerbeute */
export const LAIRS = {
  goblin_hut: { kind: 'goblin_hut', race: 'goblin', name: 'Goblinhütte', r: 13, slope: 3, high: 10, build: goblinHut, solo: 3, more: 0.6, loot: 0.7, items: 1 },
  goblin_village: { kind: 'goblin_village', race: 'goblin', name: 'Goblindorf', r: 28, slope: 6, high: 14, build: goblinVillage, solo: 7, more: 1.5, loot: 1.6, items: 1 },
  orc_village: { kind: 'orc_village', race: 'orc', name: 'Orkdorf', r: 33, slope: 7, high: 15, build: orcVillage, solo: 7, more: 1.5, loot: 2, items: 2 },
  orc_fort: { kind: 'orc_fort', race: 'orc', name: 'Orkfestung', r: 43, slope: 9, high: 22, build: orcFort, solo: 11, more: 2, loot: 3.5, items: 3 },
  ogre_cave: { kind: 'ogre_cave', race: 'ogre', name: 'Ogerhöhle', r: 15, slope: 0, high: 13, build: ogreCave, solo: 1, more: 0.4, loot: 1.2, items: 1 },
};
export const OGRE_FROM = 6; // Level, ab dem Oger hausen
const MOUNTAIN = 14; // ab dieser Höhe gilt ein Hang als Gebirge (m)

/** Welche Siedlung passt zu diesem Level? v: Zufall 0–1, step: 0 die beste, höher: eine kleinere, weil kein Platz war */
export function lairFor(level, v, step = 0) {
  const row = level < 4 ? ['goblin_hut'] : level < 8 ? ['goblin_hut', 'goblin_village'] : level < 12 ? ['goblin_village', 'orc_village', 'goblin_hut', 'orc_village'] : level < 20 ? ['orc_village', 'orc_fort', 'goblin_village', 'orc_village'] : ['orc_fort', 'orc_village', 'orc_fort', 'orc_village', 'goblin_village'];
  let k = row[floor(v * row.length) % row.length];
  for (; step > 0; step--) k = { orc_fort: 'orc_village', orc_village: level < 14 ? 'goblin_village' : 'orc_village', goblin_village: level < 12 ? 'goblin_hut' : 'goblin_village' }[k] || k;
  return k;
}

/** Platz für eine Höhle: ein trockener Hang im Gebirge, der zum Eingang hin abfällt. { top, d } oder null */
export function cragAt(g, x, z) {
  const t0 = g.surfaceTop(x, z);
  if (t0 < MOUNTAIN || t0 > 80) return null;
  let best = null;
  for (const [d, ux, uz] of [[0, 0, -1], [1, -1, 0], [2, 0, 1], [3, 1, 0]]) {
    const front = g.surfaceTop(x + ux * 11, z + uz * 11),
      back = g.surfaceTop(x - ux * 9, z - uz * 9);
    // hinten höher als vorn, aber keine Klippe; der Boden liegt auf Höhe des Eingangs
    if (back - front < 4 || back - front > 16 || t0 - front > 8 || t0 < front - 1) continue;
    if (!best || back - front > best.fall) best = { top: front, d, fall: back - front };
  }
  if (!best) return null;
  for (let i = 0; i < 8; i++) {
    const px = round(x + cos((i / 8) * 2 * PI) * 12),
      pz = round(z + sin((i / 8) * 2 * PI) * 12);
    if (g.wetAt(px, pz) || g.pondDepth(px, pz) || abs(g.surfaceTop(px, pz) - best.top) > 18) return null;
  }
  return best;
}
