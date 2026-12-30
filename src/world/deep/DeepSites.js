/**
 * Seltene Orte der Tiefe: Forschungsstation, Tresorraum, Rätselkammer, Siedlung des Tiefenvolks, verborgene Schatzkammer,
 * dazu je Welt einmal die Versunkene Stadt und auf jedem Planeten die Kernkammer.
 * Jede Funktion bekommt die Bauhilfen aus Caverns.js (Nullpunkt = Höhlenmitte, F = Bodenhöhe) und trägt ein, was sich
 * dort bedienen lässt: gates (Tore), folk (Bewohner), heart (Herz des Planeten).
 */
import { CAVERNS } from './Caverns.js';

/** Kristallfarben der Rätsel: [Block, Name, Lichtfarbe] */
export const RIDDLE = [
  ['crystal_red', 'Rot', [1, 0.4, 0.35]],
  ['crystal_green', 'Grün', [0.6, 1, 0.45]],
  ['crystal_blue', 'Blau', [0.5, 0.7, 1]],
  ['crystal_amber', 'Gold', [1, 0.75, 0.3]],
];
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
/** Punkt um die Mitte drehen: k Vierteldrehungen */
const turn = (x, z, k) => (k === 0 ? [x, z] : k === 1 ? [z, -x] : k === 2 ? [-x, -z] : [-z, x]);

/** Raum aus unzerstörbarer Mauer mit Tor nach −z; innen Truhen. gate: { kind: 'key' | 'riddle' } */
function strongroom(t, x, F, z, w, d, h, gate, chests) {
  const b = t.b,
    hw = (w - 1) / 2;
  b.box(x - hw, F, z, x + hw, F + h, z + d - 1, (i, j, k) => (j === F || j === F + h || Math.abs(i - x) === hw || k === z || k === z + d - 1 ? 'oldwall' : null));
  // Boden und Schmuck innen
  b.box(x - hw + 1, F, z + 1, x + hw - 1, F, z + d - 2, (i, j, k) => ((i + k) & 1 ? 'oldbrick_dark' : 'oldbrick'));
  for (const s of [-1, 1]) for (let j = 1; j < h; j += h - 2) b.set(x + s * (hw - 1), F + j, z + d - 2, 'oldgold');
  t.lamp(x, F + h - 1, z + Math.floor(d / 2), [1, 0.8, 0.45], 14);
  // Tor: drei breit, vier hoch
  const cells = [];
  for (let i = -1; i <= 1; i++) for (let j = 1; j <= 4; j++) (b.set(x + i, F + j, z, 'oldgate_n'), cells.push(b.world(x + i, F + j, z)));
  for (const i of [-2, 2]) for (let j = 1; j <= 5; j++) b.set(x + i, F + j, z - 1, j === 5 ? 'oldgold' : 'oldbrick_dark');
  for (let i = -1; i <= 1; i++) b.set(x + i, F + 5, z - 1, 'oldgold');
  const list = chests.map(([i, k]) => (b.set(x + i, F + 1, z + k, 'treasure'), b.world(x + i, F + 1, z + k)));
  t.gates.push({ ...gate, at: b.world(x + 0.5, F + 1, z - 1), cells, chests: list });
}

/** Vier farbige Hebelkristalle und ein Wandbild mit der richtigen Reihenfolge */
function riddle(t, F, spots, mural) {
  const order = [0, 1, 2, 3].sort((a, b) => t.b.rnd(a, 7, 3) - t.b.rnd(b, 7, 3));
  const levers = spots.map(([x, z], i) => {
    t.disc(x, F + 1, z, 1.2, 'oldbrick_dark');
    t.put(x, F + 2, z, 'oldgold');
    t.put(x, F + 3, z, RIDDLE[i][0]);
    t.lamp(x, F + 4, z, RIDDLE[i][2], 11);
    return { ...t.b.world(x + 0.5, F + 3, z + 0.5), i };
  });
  // Wandbild: von links nach rechts gelesen
  const [mx, my, mz] = mural;
  t.b.box(mx - 1, my - 1, mz, mx + 9, my + 3, mz, 'oldbrick');
  order.forEach((c, i) => t.b.box(mx + i * 2 + (i ? 0 : 0), my, mz, mx + i * 2 + 1, my + 1, mz, (x, y) => (x === mx + i * 2 && (y === my || y === my + 1) ? RIDDLE[c][0] : 'oldbrick_dark')));
  t.b.box(mx - 1, my + 3, mz, mx + 9, my + 3, mz, 'oldgold');
  t.lamp(mx + 4, my + 1, mz - 3, [1, 0.9, 0.7], 13);
  return { kind: 'riddle', levers, order };
}

// ------------------------------------------------------------------ Tresorraum

function vault(t) {
  const F = -t.c.down,
    R = t.c.R;
  // Vorplatz mit Säulen, dahinter der Tresor halb in der Wand
  for (let z = -R; z <= R; z++) for (let x = -3; x <= 3; x++) if (t.col(x, z)) t.put(x, F, z, Math.abs(x) === 3 ? 'oldbrick_dark' : (x + z) % 4 ? 'oldbrick' : 'oldbrick_dark');
  for (let z = -R + 5; z < R - 8; z += 6)
    for (const x of [-5, 5]) {
      const v = t.col(x, z);
      if (!v) continue;
      const tall = t.r() < 0.3 ? 3 + Math.floor(t.r(3)) : v.c - F;
      for (let j = 0; j <= tall; j++) t.disc(x, F + j, z, j < 2 || j > tall - 2 ? 1.5 : 0.9, 'oldbrick');
      if (z % 12 === 1) t.lamp(x, F + 5, z, [0.7, 0.9, 1], 15);
    }
  strongroom(t, 0, F, R - 7, 11, 11, 7, { kind: 'key' }, [[-3, 8], [0, 8], [3, 8], [-3, 5], [3, 5]]);
  t.lamp(0, F + 4, R - 11, [1, 0.8, 0.4], 18);
  t.mineral();
  t.drips(20);
  t.vines(24, 5);
}

// ------------------------------------------------------------------ Rätselkammer

function riddlehall(t) {
  const F = -t.c.down,
    R = t.c.R;
  t.disc(0, F, 0, R * 0.62, (x, y, z) => (Math.abs(Math.hypot(x, z) - R * 0.5) < 0.7 ? 'oldgold' : (x + z) & 3 ? 'oldbrick' : 'oldbrick_dark'));
  const s = Math.round(R * 0.36);
  const gate = riddle(t, F, [[-s, -s], [s, -s], [-s, s - 2], [s, s - 2]], [-4, F + 3, -Math.round(R * 0.74)]);
  strongroom(t, 0, F, R - 7, 11, 11, 7, gate, [[-3, 8], [3, 8], [0, 8], [0, 5]]);
  for (let i = 0; i < 6; i++) {
    const q = t.spot(0.95, 0.7);
    if (q) t.cluster(q[0], q[1], RIDDLE[i % 4][0], 2 + t.r(3));
  }
  t.vines(30, 5);
  t.mineral();
}

// ------------------------------------------------------------------ Forschungsstation

function station(t) {
  const F = -t.c.down,
    b = t.b,
    rnd = (n) => b.rnd(n, 1, n * 3, 5);
  /** Modul: Stahlkiste mit Fenstern; doors: Seiten 0–3 mit Durchgang */
  const room = (x, z, w, d, name, doors) => {
    const X = x + w - 1,
      Z = z + d - 1;
    b.box(x, F, z, X, F + 5, Z, (i, j, k) => {
      const wall = i === x || i === X || k === z || k === Z;
      if (j === F) return (i + k) & 1 ? 'steel_dark' : 'steel';
      if (j === F + 5) return 'steel';
      if (!wall) return null;
      const corner = (i === x || i === X) && (k === z || k === Z);
      return corner ? 'steel_dark' : j === F + 3 && (i + k) % 3 === 0 ? 'glass' : j === F + 1 ? 'container' : 'steel';
    });
    for (const k of doors) {
      const [px, pz] = k === 0 ? [x + (w >> 1), Z] : k === 2 ? [x + (w >> 1), z] : k === 1 ? [X, z + (d >> 1)] : [x, z + (d >> 1)];
      for (let j = 1; j <= 3; j++) for (const s of [0, 1]) b.set(px + (k % 2 ? 0 : s), F + j, pz + (k % 2 ? s : 0), null);
    }
    for (let i = x + 2; i < X - 1; i += 4)
      for (let k = z + 2; k < Z - 1; k += 4) {
        const on = rnd(i * 7 + k) < 0.7;
        b.set(i, F + 5, k, on ? 'lightbox' : 'lightbox_off');
        if (on) t.lamp(i, F + 4, k, name === 'lab' ? [0.75, 1, 0.95] : [1, 0.92, 0.78], 12);
      }
  };
  room(-6, -6, 13, 13, 'hall', [0, 1, 2, 3]);
  room(-19, -5, 12, 11, 'lab', [1]);
  room(8, -5, 12, 11, 'beds', [3]);
  room(-5, 8, 11, 11, 'store', [2]);
  for (const [x0, z0, x1, z1] of [[-7, 0, -7, 1], [7, 0, 7, 1], [0, 7, 1, 7]]) b.box(x0, F, z0, x1, F, z1, 'steel_dark');
  for (const [x0, z0, x1, z1] of [[-7, -1, -7, 2], [7, -1, 7, 2], [-1, 7, 2, 7]]) b.box(x0, F + 1, z0, x1, F + 4, z1, (x, y, z) => (y === F + 4 || (x0 === x1 ? z === z0 || z === z1 : x === x0 || x === x1) ? 'steel' : null));
  // Halle: Bohrgestell über einem offenen Schacht
  b.box(-2, F - 4, -2, 2, F, 2, (x, y, z) => (Math.max(Math.abs(x), Math.abs(z)) === 2 ? 'steel_dark' : y === F - 4 ? 'crystal_teal' : null));
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) for (let j = 1; j <= 4; j++) b.set(x, F + j, z, 'fence_metal');
  t.lamp(0, F - 2, 0, [0.4, 1, 0.95], 16);
  // Labor
  for (let z = -3; z <= 3; z += 2) b.set(-18, F + 2, z, 'screen');
  for (let z = -3; z <= 3; z++) b.set(-17, F + 1, z, z % 3 ? 'table' : 'chair_w');
  for (const [x, z, k] of [[-13, -4, 'shelf_n'], [-12, -4, 'shelf_n'], [-11, -4, 'shelf_n'], [-13, 4, 'crystal_violet'], [-11, 4, 'crystal_green'], [-9, 4, 'mineral']]) b.set(x, F + 1, z, k);
  // Schlafraum
  for (let i = 0; i < 4; i++) {
    const x = 10 + i * 2;
    b.set(x, F + 1, -4, 'cloth_white');
    b.set(x, F + 1, -3, i % 2 ? 'cloth_red' : 'cloth_white');
  }
  for (const [x, z, k] of [[18, 3, 'table'], [17, 3, 'chair_e'], [18, 4, 'lantern'], [10, 4, 'barrel'], [11, 4, 'crate']]) b.set(x, F + 1, z, k);
  // Lager
  for (const [x, z, k] of [[-4, 17, 'crate'], [-4, 16, 'crate'], [-3, 17, 'barrel'], [4, 17, 'crate'], [4, 15, 'barrel'], [-4, 12, 'cart']]) b.set(x, F + 1, z, k);
  b.set(-4, F + 2, 17, 'crate');
  for (const [x, z] of [[0, 17], [2, 17], [-9, -4]]) {
    b.set(x, F + 1, z, 'treasure');
    t.chests.push([x, z, F]);
  }
  // Mast auf dem Dach, blinkt nicht mehr
  for (let j = 6; j < 11; j++) b.set(5, F + j, 5, 'fence_metal');
  t.drips(18);
  t.mineral();
  t.mineral();
}

// ------------------------------------------------------------------ Siedlung des Tiefenvolks

function village(t) {
  const F = -t.c.down,
    b = t.b,
    n = 5 + Math.floor(t.r(3)),
    R = t.c.R;
  // Dorfplatz mit Feuerkristall
  t.disc(0, F, 0, 6, (x, y, z) => ((x + z) & 1 ? 'cobble' : 'stonebrick'));
  t.disc(0, F + 1, 0, 1.5, 'oldbrick');
  for (let j = 2; j < 5; j++) t.put(0, F + j, 0, 'crystal_amber');
  t.lamp(0, F + 6, 0, [1, 0.78, 0.42], 26);
  const posts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3,
      d = R * 0.56,
      x = Math.round(Math.cos(a) * d),
      z = Math.round(Math.sin(a) * d),
      r = 3 + (i % 2),
      cap = i % 3 === 0 ? 'cap_pink' : i % 3 === 1 ? 'cap_teal' : 'cap_spot';
    if (!t.col(x, z)) continue;
    // Pilzhaus: Stiel als Wand, Hut als Dach
    for (let j = 0; j <= 4; j++) t.disc(x, F + j, z, r + 0.4, (px, py, pz) => (j === 0 ? 'planks' : Math.hypot(px - x, pz - z) > r - 0.6 ? 'stem' : null));
    for (let j = 0; j < 4; j++) {
      const q = (r + 2.6) * Math.sqrt(1 - (j / 4.4) ** 2);
      t.disc(x, F + 5 + j, z, q, (px, py, pz) => (b.rnd(px, py, pz, 4) < 0.12 && cap !== 'cap_spot' ? 'cap_spot' : cap));
    }
    // Tür zur Mitte, Fenster, Möbel, Laterne
    const dx = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? -Math.sign(Math.cos(a)) : 0,
      dz = dx ? 0 : -Math.sign(Math.sin(a));
    for (let k = r - 1; k <= r + 1; k++) for (let j = 1; j <= 3; j++) b.set(x + dx * k, F + j, z + dz * k, null);
    for (const s of [-1, 1]) b.set(x + (dz ? s * r : 0), F + 2, z + (dx ? s * r : 0), 'glass_yellow');
    b.set(x - dx * (r - 1), F + 1, z - dz * (r - 1), i % 2 ? 'barrel' : 'table');
    b.set(x - dx * (r - 1) + (dz ? 1 : 0), F + 1, z - dz * (r - 1) + (dx ? 1 : 0), i % 2 ? 'crate' : 'lantern');
    t.lamp(x, F + 4, z, [1, 0.82, 0.5], 9);
    // Weg zum Platz
    for (let k = 6; k < d - r; k++) for (const s of [0, 1]) t.put(Math.round(Math.cos(a) * k) + (dz ? s : 0), F, Math.round(Math.sin(a) * k) + (dx ? s : 0), 'cobble');
    posts.push([x + dx * (r + 3), z + dz * (r + 3), Math.atan2(dx, dz)]);
  }
  posts.slice(0, 3).forEach(([x, z, yaw], i) => {
    for (let j = 1; j <= 3; j++) b.set(x, F + j, z, null);
    t.put(x, F, z, 'cobble');
    t.folk.push({ ...b.world(x + 0.5, F + 1, z + 0.5), yaw, i });
  });
  // Pilzbeete hinter Zäunen
  for (let i = 0; i < 3; i++) {
    const a = ((i + 0.5) / 3) * Math.PI * 2,
      x = Math.round(Math.cos(a) * R * 0.8),
      z = Math.round(Math.sin(a) * R * 0.8);
    for (let k = -2; k <= 2; k++)
      for (let l = -2; l <= 2; l++) {
        if (!t.col(x + k, z + l)) continue;
        const edge = Math.max(Math.abs(k), Math.abs(l)) === 2;
        t.put(x + k, F, z + l, 'glowmoss');
        t.put(x + k, F + 1, z + l, edge ? 'fence_planks_dark' : 'glowcap');
      }
  }
  t.vines(60, 8);
  for (let i = 0; i < 30; i++) {
    const s = t.spot(0.95, 0.3);
    if (s && b.get(s[0], s[2] + 1, s[1]) === undefined && b.get(s[0], s[2], s[1]) === undefined) t.put(s[0], s[2] + 1, s[1], i % 3 ? 'glowcap' : 'fern');
  }
}

// ------------------------------------------------------------------ Verborgene Schatzkammer (nur mit Karte zu finden)

function cache(t) {
  const F = -t.c.down;
  t.disc(0, F, 0, 3.6, (x, y, z) => ((x + z) & 1 ? 'oldbrick' : 'oldbrick_dark'));
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
    t.put(x, F + 1, z, 'oldbrick');
    t.put(x, F + 2, z, 'oldgold');
  }
  t.put(0, F + 1, 0, 'oldgold');
  t.put(0, F + 2, 0, 'treasure');
  t.put(-1, F + 1, 0, 'treasure');
  t.put(1, F + 1, 0, 'mineral');
  t.hoards.push(t.b.world(0, F + 2, 0));
  t.lamp(0, F + 4, 0, [1, 0.8, 0.4], 14);
}

// ------------------------------------------------------------------ Kernkammer

/**
 * Jeder Planet hat sein eigenes Herz: moat Graben, bank Ufer, gem Kristall [Kern, viel, wenig], pair Kristalle am Rand,
 * light Lichtfarben [Herz, Rand], mood Stimmung wie bei den Höhlen, rock Bodenflecken.
 */
export const HEARTS = {
  terra: { moat: 'lava', bank: 'obsidian', gem: ['crystal_white', 'crystal_teal', 'crystal_blue'], pair: ['crystal_teal', 'crystal_violet'], light: [[0.45, 1, 0.95], [0.75, 0.55, 1]], mood: [0.72, '#c0fff6', '#0a2c30', 0.0105] },
  ignis: { moat: 'lava', bank: 'magmarock', gem: ['crystal_amber', 'crystal_red', 'crystal_amber'], pair: ['crystal_red', 'crystal_amber'], light: [[1, 0.5, 0.25], [1, 0.75, 0.3]], mood: [0.72, '#ffd0a8', '#38130a', 0.0105] },
  glacius: { moat: 'water', bank: 'blueice', floe: 'ice', gem: ['crystal_white', 'crystal_blue', 'crystal_white'], pair: ['crystal_blue', 'crystal_white'], light: [[0.6, 0.82, 1], [0.85, 0.95, 1]], mood: [0.78, '#dcefff', '#12304c', 0.0095] },
  nexaris: { moat: 'water', bank: 'glowmoss', gem: ['crystal_white', 'crystal_violet', 'crystal_pink'], pair: ['crystal_violet', 'crystal_green'], light: [[0.8, 0.5, 1], [0.5, 1, 0.6]], mood: [0.74, '#ecd2ff', '#26123c', 0.0105] },
  vorago: { moat: 'water', bank: 'starmoss', gem: ['crystal_white', 'crystal_teal', 'crystal_white'], pair: ['crystal_blue', 'crystal_amber'], light: [[0.7, 1, 0.95], [0.75, 0.7, 1]], mood: [0.78, '#d0fff2', '#0a3a34', 0.0095] },
};

function heart(t) {
  const H = HEARTS[t.c.gen.planet.key] || HEARTS.terra;
  const F = -t.c.down,
    R = t.c.R,
    b = t.b;
  // Ringgraben, vier Brücken, in der Mitte die Insel mit dem Herz
  for (let z = -R; z <= R; z++)
    for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, z),
        v = t.col(x, z);
      if (!v) continue;
      const lane = Math.min(Math.abs(x), Math.abs(z)) <= 2;
      if (d > 13 && d < 25) {
        for (let y = F - 5; y <= F; y++) t.put(x, y, z, lane && y >= F - 1 ? (Math.min(Math.abs(x), Math.abs(z)) === 2 ? 'oldgold' : 'oldbrick_dark') : y === F - 5 || (y <= F - 1 && (d < 14 || d > 24)) ? H.bank : y <= F - 2 ? (H.floe && y === F - 2 && b.rnd(x >> 1, 5, z >> 1) < 0.24 ? H.floe : H.moat) : null);
      } else if (d <= 27) t.put(x, F, z, Math.abs(d - 9) < 0.6 || Math.abs(d - 26) < 0.6 ? 'oldgold' : (x + z) & 1 ? 'oldbrick' : 'oldbrick_dark');
      else if (lane) t.put(x, F, z, 'oldbrick');
    }
  b.seal('obsidian');
  // Stufen zur Insel
  for (let j = 1; j <= 3; j++) t.disc(0, F + j, 0, 8 - j * 1.6, 'oldbrick');
  t.disc(0, F + 3, 0, 1.6, 'oldgold');
  // Das Herz: schwebender Kristall
  for (let j = -7; j <= 7; j++) t.disc(0, F + 15 + j, 0, Math.max(0, 4.4 * (1 - Math.abs(j) / 7.6)), (x, y, z) => H.gem[Math.hypot(x, z) < 1.2 ? 0 : b.rnd(x, y, z) < 0.3 ? 2 : 1], 0.4);
  for (let k = 0; k < 3; k++) t.lamp(0, F + 8 + k * 7, 0, H.light[0], 34);
  // Pfeiler rundherum mit Kristallen
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12,
      x = Math.round(Math.cos(a) * 30),
      z = Math.round(Math.sin(a) * 30),
      v = t.col(x, z);
    if (!v) continue;
    for (let y = F; y <= v.c; y++) t.disc(x, y, z, y < F + 3 || y > v.c - 4 ? 2.3 : 1.5, (y - F) % 7 === 6 ? 'oldgold' : 'oldbrick_dark');
    for (let j = 0; j < 4; j++) {
      const c = Math.round(Math.cos(a) * 26),
        d = Math.round(Math.sin(a) * 26);
      t.put(c, F + 1 + j, d, H.pair[i % 2]);
    }
    if (i % 2) t.lamp(Math.round(Math.cos(a) * 25), F + 6, Math.round(Math.sin(a) * 25), H.light[i % 4 === 1 ? 0 : 1], 20);
  }
  for (const [x, z] of DIRS) t.chests.push([x * 34, z * 34, F]) && t.col(x * 34, z * 34) && t.put(x * 34, F + 1, z * 34, 'treasure');
  t.heart = b.world(0.5, F + 4, 0.5);
}

// ------------------------------------------------------------------ Versunkene Stadt

function city(t) {
  const F = -t.c.down,
    R = t.c.R,
    b = t.b;
  const pave = (x, z) => ((x * 7 + z * 13) % 11 === 0 ? 'cobble' : (x + z) & 1 ? 'oldbrick' : 'oldbrick_dark');
  // Terrassen: innen Platz, dann Kanal, Unterstadt, 6 m höher die Oberstadt
  const T = 6,
    ring = 62;
  for (let z = -R; z <= R; z++)
    for (let x = -R; x <= R; x++) {
      const v = t.col(x, z),
        d = Math.hypot(x, z);
      if (!v) continue;
      const lane = Math.min(Math.abs(x), Math.abs(z)),
        main = lane <= 3;
      if (d > 27 && d < 34 && !main) {
        // Kanal mit Wasser
        for (let y = F - 3; y <= F; y++) t.put(x, y, z, y === F - 3 || d < 28 || d > 33 ? 'oldbrick_dark' : y < F ? 'water' : null);
        continue;
      }
      if (d <= ring) t.put(x, F, z, lane === 3 || Math.abs(d - 14) < 0.6 ? 'oldgold' : main || d < 27 ? pave(x, z) : b.rnd(x, 0, z) < 0.55 ? 'cobble' : 'deepmoss');
      else {
        const top = main ? Math.min(T, Math.max(0, Math.ceil((d - ring) / 1.5))) : T;
        for (let y = F; y <= F + top; y++) t.put(x, y, z, y === F + top ? (main ? pave(x, z) : b.rnd(x, 0, z) < 0.5 ? 'cobble' : 'deepmoss') : 'oldbrick_dark');
        for (let y = F + top + 1; y <= F + T + 1; y++) if (y < v.c) t.put(x, y, z, null);
      }
    }
  // Brüstung an der Terrassenkante
  for (let i = 0; i < 420; i++) {
    const a = (i / 420) * Math.PI * 2,
      x = Math.round(Math.cos(a) * (ring + 1)),
      z = Math.round(Math.sin(a) * (ring + 1));
    if (Math.min(Math.abs(x), Math.abs(z)) > 3 && b.rnd(x, 9, z) < 0.8) t.put(x, F + T + 1, z, i % 7 ? 'oldbrick' : 'oldgold');
  }
  // Häuser
  let chest = 0;
  const house = (cx, cz, y0, w, d, floors, ruin) => {
    const x0 = cx - (w >> 1),
      z0 = cz - (d >> 1),
      x1 = x0 + w - 1,
      z1 = z0 + d - 1,
      H = floors * 5;
    const side = Math.abs(cx) > Math.abs(cz) ? [cx > 0 ? x0 : x1, cz] : [cx, cz > 0 ? z0 : z1];
    for (let y = 0; y <= H; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          if (ruin && y > 2 + b.rnd(x >> 1, y >> 2, z >> 1, 2) * H * 0.9) continue;
          const wall = x === x0 || x === x1 || z === z0 || z === z1,
            corner = (x === x0 || x === x1) && (z === z0 || z === z1),
            deck = y % 5 === 0;
          let k = null;
          if (corner) k = 'oldbrick_dark';
          else if (deck && y) k = wall ? 'oldgold' : (x === x0 + 1 || x === x0 + 2) && y < H && z === z0 + 1 ? null : 'planks_dark';
          else if (deck) k = 'oldbrick_dark';
          else if (wall) k = y % 5 === 3 && (x + z) % 3 === 0 ? 'glass_yellow' : 'oldbrick';
          t.put(x, y0 + y, z, k);
        }
    for (let j = 1; j <= 3; j++) t.put(side[0], y0 + j, side[1], null);
    if (!ruin) {
      // Leiter-Ersatz: Stufen aus Kisten in der Ecke
      for (let f = 0; f < floors - 1; f++) for (let j = 1; j < 5; j++) t.put(x0 + 1 + (j & 1), y0 + f * 5 + j, z0 + 1, j < 4 ? 'slab_stonebrick' : null);
      t.put(x1 - 1, y0 + 1, z1 - 1, 'table');
      t.put(x1 - 1, y0 + 2, z1 - 1, 'lantern');
      t.put(x1 - 2, y0 + 1, z1 - 1, 'barrel');
      if (b.rnd(cx, 3, cz) < 0.6) t.lamp(cx, y0 + 3, cz, [1, 0.82, 0.48], 13);
      for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) if ((x + z) & 1) t.put(x, y0 + H + 1, z, 'oldbrick');
    }
    if (b.rnd(cx, 4, cz) < 0.24 && chest < 9) (chest++, t.put(x0 + 2, y0 + 1, z1 - 1, 'treasure'));
  };
  const lots = [];
  for (const [r, n, y] of [[43, 16, 0], [55, 20, 0], [73, 26, T], [84, 26, T]])
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2,
        x = Math.round(Math.cos(a) * r),
        z = Math.round(Math.sin(a) * r);
      if (Math.min(Math.abs(x), Math.abs(z)) < 9) continue;
      const w = 7 + 2 * Math.floor(b.rnd(i, r, 1) * 2),
        d = 7 + 2 * Math.floor(b.rnd(i, r, 2) * 2);
      if (Math.hypot(Math.abs(x) + w / 2, Math.abs(z) + d / 2) > R - 3 && y) continue;
      if (!t.col(x + 5, z + 5) || !t.col(x - 5, z - 5) || lots.some(([p, q]) => Math.max(Math.abs(p - x), Math.abs(q - z)) < 11)) continue;
      lots.push([x, z]);
      house(x, z, F + y, w, d, 1 + Math.floor(b.rnd(i, r, 3) * 3), b.rnd(i, r, 4) < 0.28);
    }
  // Türme in den vier Vierteln stützen die Decke
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = sx * 21,
      z = sz * 21,
      v = t.col(x, z);
    if (!v) continue;
    for (let y = F; y <= v.c; y++) t.disc(x, y, z, y < F + 4 || y > v.c - 5 ? 3.6 : 2.6, (y - F) % 9 === 8 ? 'oldgold' : 'oldbrick');
    for (let y = F + 12; y < v.c - 6; y += 12) t.lamp(x - sx * 5, y, z - sz * 5, [0.6, 0.95, 1], 24);
  }
  // Laternen und Säulen an den Prachtstraßen
  for (let d = 18; d < R - 6; d += 7)
    for (let k = 0; k < 4; k++)
      for (const s of [-5, 5]) {
        const [x, z] = turn(s, d, k),
          y = d > ring ? F + T : F;
        if (!t.col(x, z) || (d > 26 && d < 35)) continue;
        for (let j = 1; j <= 4; j++) t.put(x, y + j, z, j === 4 ? 'oldgold' : 'oldbrick_dark');
        t.put(x, y + 5, z, d % 2 ? 'lightbox' : 'crystal_teal');
        if ((d - 18) % 14 === 0) t.lamp(x, y + 7, z, d % 2 ? [1, 0.85, 0.55] : [0.45, 1, 0.95], 19);
      }
  // Stufentempel in der Mitte, Treppe nach −z, oben ein Leuchtfeuer, darunter die Krypta
  for (let s = 0; s < 6; s++) {
    const q = 13 - s * 2;
    b.box(-q, F + s * 3 + 1, -q, q, F + s * 3 + 3, q, (x, y, z) => {
      const e = Math.max(Math.abs(x), Math.abs(z));
      return e === q && y === F + s * 3 + 3 ? 'oldgold' : e >= q - 1 || s > 4 ? 'oldbrick' : 'oldbrick_dark';
    });
  }
  for (let j = 1; j <= 18; j++) b.box(-2, F + j, -18 + Math.round(j * 0.83), 2, F + j, -13 + Math.round(j * 0.72) + 2, (x) => (Math.abs(x) === 2 ? 'oldgold' : 'oldbrick'));
  for (let j = 1; j <= 18; j++) for (let k = 1; k <= 3; k++) b.box(-1, F + j + k, -18 + Math.round(j * 0.83), 1, F + j + k, -18 + Math.round(j * 0.83), null);
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) for (let j = 19; j < 24; j++) t.put(x, F + j, z, 'oldbrick_dark');
  b.box(-3, F + 24, -3, 3, F + 24, 3, 'oldgold');
  t.disc(0, F + 19, 0, 1, 'oldgold');
  for (let j = 20; j < 23; j++) t.put(0, F + j, 0, 'crystal_teal');
  t.lamp(0, F + 26, 0, [0.5, 1, 0.95], 40);
  t.lamp(0, F + 20, -4, [0.5, 1, 0.95], 26);
  // Krypta: Zugang hinter dem Tempel, Tor mit Farbrätsel, Wandbild über dem Eingang
  const C = F - 11;
  b.box(-10, C, -10, 10, C + 8, 12, (x, y, z) => (y === C ? ((x + z) & 1 ? 'oldbrick' : 'oldbrick_dark') : y === C + 8 || Math.abs(x) === 10 || z === -10 || z === 12 ? 'oldbrick' : null));
  for (let j = 0; j <= 11; j++) b.box(-1, F - j + 1, 24 - j, 1, F - j + 4, 24 - j, null), b.box(-1, F - j, 24 - j, 1, F - j, 24 - j, 'oldbrick'), b.box(-2, F - j, 24 - j, -2, F - j + 4, 24 - j, 'oldbrick'), b.box(2, F - j, 24 - j, 2, F - j + 4, 24 - j, 'oldbrick');
  b.box(-1, C + 1, 12, 1, C + 4, 13, null);
  const gate = riddle(t, C, [[-7, 8], [7, 8], [-7, -1], [7, -1]], [-4, C + 4, 11]);
  strongroom(t, 0, C, -18, 11, 9, 7, gate, [[-3, 1], [0, 1], [3, 1], [-3, 4], [3, 4]]);
  // Der Tresor öffnet zur Krypta hin (+z): Tor auf die andere Seite setzen
  for (let i = -1; i <= 1; i++) for (let j = 1; j <= 4; j++) (t.put(i, C + j, -18, 'oldwall'), t.put(i, C + j, -10, 'oldgate_n'));
  for (let i = -2; i <= 2; i++) for (let j = 1; j <= 5; j++) t.put(i, C + j, -19, 'oldwall');
  const g = t.gates.at(-1);
  g.at = b.world(0.5, C + 1, -8.5);
  g.cells = [];
  for (let i = -1; i <= 1; i++) for (let j = 1; j <= 4; j++) g.cells.push(b.world(i, C + j, -10));
  t.hoards.push(g.chests[1]);
  t.lamp(0, C + 6, 4, [1, 0.85, 0.55], 18);
  // Bewohner auf dem Platz
  for (const [i, [x, z, yaw]] of [[8, -17, 2.4], [-8, -17, -2.4], [17, 6, 1.6]].entries()) t.folk.push({ ...b.world(x + 0.5, F + 1, z + 0.5), yaw, i });
  for (let i = 0; i < 5; i++) t.mineral();
  t.vines(260, 14);
  // wo Häuser verfallen sind, hat sich die Tiefe die Stadt zurückgeholt
  for (let i = 0; i < 160; i++) {
    const s = t.spot(0.97, 0.32),
      y = s && (Math.hypot(s[0], s[1]) > ring ? F + T : F);
    if (s && b.get(s[0], y + 1, s[1]) === undefined && b.get(s[0], y, s[1]) !== undefined) t.put(s[0], y + 1, s[1], i % 3 ? 'glowcap' : 'fern');
  }
}

const flat = { flat: true, roof: null };
Object.assign(CAVERNS, {
  vault: { ...flat, name: 'Versiegelter Tresorraum', R: [20, 23], up: [11, 13], down: [6, 6], p: 4, floor: ['cobble', 'gravel'], build: vault, mood: [0.6, '#cfe6ff', '#16242e', 0.015] },
  riddle: { ...flat, name: 'Kammer der vier Farben', R: [21, 24], up: [13, 16], down: [6, 6], p: 4, floor: ['cobble', 'deepmoss'], build: riddlehall, mood: [0.62, '#f0dcff', '#211a30', 0.015] },
  station: { ...flat, name: 'Verlassene Forschungsstation', R: [27, 29], up: [11, 13], down: [7, 7], p: 5, floor: ['gravel', 'cobble'], build: station, mood: [0.62, '#dff2ff', '#1a262e', 0.014] },
  village: { ...flat, name: 'Siedlung des Tiefenvolks', R: [31, 35], up: [18, 21], down: [7, 7], p: 4, floor: ['deepmoss', 'glowmoss'], build: village, mood: [0.7, '#ffe6bf', '#1f2a24', 0.013] },
  cache: { ...flat, name: 'Verborgene Schatzkammer', R: [7, 7], up: [6, 6], down: [3, 3], p: 3, floor: ['cobble', 'gravel'], build: cache, mood: [0.62, '#ffe2a8', '#2a200e', 0.018] },
  heart: { ...flat, name: 'Kernkammer', R: [42, 42], up: [30, 30], down: [12, 12], p: 5, floor: ['obsidian', 'xenocore'], build: heart, mood: HEARTS.terra.mood },
  city: { ...flat, name: 'Versunkene Stadt', R: [96, 96], up: [44, 44], down: [12, 12], p: 6, floor: ['cobble', 'deepmoss'], build: city, mood: [0.8, '#cfeaf2', '#15323a', 0.0068] },
});
