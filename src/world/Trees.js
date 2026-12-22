/**
 * Bäume im Minecraft-Stil: 18 Baumarten (+ Kakteen), verteilt nach Biomen (siehe Biomes.js).
 *
 *  - Jedes Biom hat seine eigenen Baumarten und Walddichte -> keine wild gemischten Wälder.
 *  - Kandidaten liegen auf einem Raster mit Zufallsversatz; alles hängt nur vom Seed ab.
 *    -> Gleicher Seed = gleicher Wald auf allen Rechnern; neuer Seed = neue Landschaft.
 *  - In Schnee-Biomen bekommen Fichten Schnee auf die Zweige.
 */
import { DECOR_ID as D } from './DecorIds.js';
import { hash3, fbm2, seedFrom } from './Noise.js';
import { BIOMES } from './Biomes.js';

/** Deterministischer Zufallsgenerator (nur Integer-Operationen) */
export function treeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DIRS8 = [...DIRS, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1)); // ganze Zufallszahl a..b

// ------------------------------------------------------------------ Bau-Helfer
function column(b, x, z, y0, y1, id) {
  for (let y = y0; y < y1; y++) b.set(x, y, z, id);
}
function trunk2(b, x, z, y0, y1, id) {
  for (let y = y0; y < y1; y++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) b.set(x + dx, y, z + dz, id);
}
/** Ellipsoid aus Blättern (Mittelpunkt darf halbzahlig sein), Rand leicht ausgefranst */
function blob(b, cx, cy, cz, rx, ry, rz, id, R, rough = 0.25) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) {
        if (y < 0) continue;
        const dx = (x - cx) / rx,
          dy = (y - cy) / ry,
          dz = (z - cz) / rz;
        const d = dx * dx + dy * dy + dz * dz;
        if (d > 1) continue;
        if (d > 0.55 && R() < rough) continue;
        b.setIfEmpty(x, y, z, id);
      }
}
/** Flache Blätterscheibe; ohne Ecken, Rand ausgefranst */
function disc(b, cx, y, cz, r, id, R, rough = 0.3) {
  for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
      const dx = x - cx,
        dz = z - cz;
      const d = dx * dx + dz * dz;
      if (d > r * r + 0.6) continue;
      if (d > (r - 1) * (r - 1) + 0.6 && R() < rough) continue;
      b.setIfEmpty(x, y, z, id);
    }
}

/** Holz-Linie von A nach B, die Blöcke immer über eine ganze Fläche verbindet (keine losen Ecken) */
function path(b, x0, y0, z0, x1, y1, z1, id) {
  let x = x0,
    y = y0,
    z = z0;
  b.set(x, y, z, id);
  while (x !== x1 || y !== y1 || z !== z1) {
    if (x !== x1) x += Math.sign(x1 - x);
    else if (z !== z1) z += Math.sign(z1 - z);
    else y += Math.sign(y1 - y);
    b.set(x, y, z, id);
  }
}

// ------------------------------------------------------------------ Baumarten
function oakLike(b, x, z, R, log, leaf, h, wide) {
  column(b, x, z, 0, h, log);
  for (let y = h - 3; y <= h; y++) {
    const r = y >= h - 1 ? 1 : 2;
    for (let dx = -r; dx <= r; dx++)
      for (let dz = -r; dz <= r; dz++) {
        const corner = Math.abs(dx) === r && Math.abs(dz) === r;
        if (corner && (y === h || R() < 0.5)) continue;
        b.setIfEmpty(x + dx, y, z + dz, leaf);
      }
  }
  b.setIfEmpty(x, h + 1, z, leaf);
  if (wide) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (Math.abs(dx) + Math.abs(dz) <= 4 && (Math.abs(dx) === 3 || Math.abs(dz) === 3)) b.setIfEmpty(x + dx, h - 2, z + dz, leaf);
}

function conifer(b, x, z, R, log, leaf, h, startY, pattern) {
  column(b, x, z, 0, h, log);
  b.setIfEmpty(x, h, z, leaf);
  b.setIfEmpty(x, h + 1, z, leaf);
  for (let y = h - 1; y >= startY; y--) {
    const fromTop = h - y;
    const r = fromTop < 2 ? 1 : pattern(fromTop);
    for (let dx = -r; dx <= r; dx++)
      for (let dz = -r; dz <= r; dz++) {
        if (r >= 2 && Math.abs(dx) === r && Math.abs(dz) === r) continue;
        if (r === 1 && Math.abs(dx) === 1 && Math.abs(dz) === 1 && fromTop < 2) continue;
        b.setIfEmpty(x + dx, y, z + dz, leaf);
      }
  }
}

const GROW = {
  // --- neue Arten (seit 0.10, nur neue Welten)
  olive(b, x, z, R) {
    // kurzer, knorriger Stamm mit breiter, flacher graugrüner Krone
    const h = ri(R, 3, 4);
    const [ax, az] = DIRS[ri(R, 0, 3)];
    column(b, x, z, 0, h - 1, D.acacia_log);
    b.set(x + ax, h - 1, z + az, D.acacia_log);
    b.set(x + ax, h, z + az, D.acacia_log);
    b.set(x - ax, h - 1, z - az, D.acacia_log);
    blob(b, x, h + 0.6, z, 3.2, 1.4, 3.2, D.leaves_olive, R, 0.35);
  },
  magnolia(b, x, z, R) {
    const h = ri(R, 4, 5);
    column(b, x, z, 0, h, D.dark_oak_log);
    const [ax, az] = DIRS[ri(R, 0, 3)];
    b.set(x + ax, h - 1, z + az, D.dark_oak_log);
    blob(b, x, h, z, 2.9, 2.1, 2.9, D.leaves_magnolia, R, 0.3);
    blob(b, x + 2 * ax, h - 0.5, z + 2 * az, 1.8, 1.4, 1.8, D.leaves_magnolia, R, 0.3);
  },
  fir(b, x, z, R) {
    // Tanne: dichter, nach unten breiter werdender Kegel
    const h = ri(R, 10, 13);
    conifer(b, x, z, R, D.dark_oak_log, D.leaves_fir, h, 2, (f) => Math.min(3, 1 + Math.floor(f / 3) - (f % 3 === 0 ? 1 : 0)));
  },
  eucalyptus(b, x, z, R) {
    // hoher, heller Stamm mit lockeren Kronenbüscheln
    const h = ri(R, 9, 12);
    column(b, x, z, 0, h, D.aspen_log);
    const [ax, az] = DIRS[ri(R, 0, 3)];
    b.set(x + ax, h - 3, z + az, D.aspen_log);
    b.set(x + 2 * ax, h - 2, z + 2 * az, D.aspen_log);
    blob(b, x, h + 0.5, z, 2.4, 1.4, 2.4, D.leaves_eucalyptus, R, 0.4);
    blob(b, x + 2 * ax, h - 1.2, z + 2 * az, 1.7, 1.1, 1.7, D.leaves_eucalyptus, R, 0.4);
  },
  oak(b, x, z, R) {
    oakLike(b, x, z, R, D.log, D.leaves, ri(R, 4, 6), R() < 0.3);
  },
  birch(b, x, z, R) {
    oakLike(b, x, z, R, D.birch_log, D.leaves_birch, ri(R, 5, 7), false);
  },
  pine(b, x, z, R) {
    conifer(b, x, z, R, D.log, D.leaves_pine, ri(R, 7, 10), 3, (f) => (f % 2 === 0 ? 2 : 1));
  },
  larch(b, x, z, R) {
    conifer(b, x, z, R, D.log, D.leaves_larch, ri(R, 8, 11), 2, (f) => (f % 3 === 0 ? 2 : 1));
  },
  cherry(b, x, z, R) {
    const h = ri(R, 4, 5);
    column(b, x, z, 0, h + 1, D.cherry_log);
    const [ax, az] = DIRS[ri(R, 0, 3)];
    b.set(x + ax, h - 1, z + az, D.cherry_log);
    b.set(x + ax, h, z + az, D.cherry_log);
    b.set(x + 2 * ax, h, z + 2 * az, D.cherry_log);
    b.set(x - ax, h, z - az, D.cherry_log);
    blob(b, x, h + 1, z, 3.6, 1.6, 3.6, D.leaves_cherry, R);
    blob(b, x + 2 * ax, h + 1.5, z + 2 * az, 2.4, 1.5, 2.4, D.leaves_cherry, R);
  },
  maple(b, x, z, R) {
    const h = ri(R, 5, 7);
    column(b, x, z, 0, h, D.log);
    blob(b, x, h - 1, z, 3.1, 3, 3.1, D.leaves_maple, R, 0.35);
    b.setIfEmpty(x, h + 2, z, D.leaves_maple);
  },
  willow(b, x, z, R) {
    const h = ri(R, 5, 6);
    column(b, x, z, 0, h + 1, D.willow_log);
    blob(b, x, h, z, 3.6, 1.8, 3.6, D.leaves_willow, R, 0.2);
    // herabhängende Zweige
    for (let dx = -4; dx <= 4; dx++)
      for (let dz = -4; dz <= 4; dz++) {
        const d = dx * dx + dz * dz;
        if (d < 6 || d > 14 || R() < 0.45) continue;
        const len = ri(R, 2, 4);
        for (let y = h - 1; y >= Math.max(1, h - 1 - len); y--) b.setIfEmpty(x + dx, y, z + dz, D.leaves_willow);
      }
  },
  palm(b, x, z, R) {
    const h = ri(R, 6, 8);
    const [lx, lz] = DIRS[ri(R, 0, 3)];
    let px = x,
      pz = z;
    for (let y = 0; y < h; y++) {
      if (y === Math.floor(h * 0.45) || y === Math.floor(h * 0.8)) {
        b.set(px, y, pz, D.palm_log); // Versatz mit Fläche verbinden (sonst wirkt der Stamm zerbrochen)
        px += lx;
        pz += lz;
      }
      b.set(px, y, pz, D.palm_log);
    }
    b.setIfEmpty(px, h, pz, D.leaves_palm);
    b.setIfEmpty(px, h + 1, pz, D.leaves_palm);
    for (const [dx, dz] of DIRS8) {
      const diag = dx !== 0 && dz !== 0;
      const len = diag ? 2 : ri(R, 3, 4);
      for (let i = 1; i <= len; i++) b.setIfEmpty(px + dx * i, i === len && !diag ? h - 1 : h, pz + dz * i, D.leaves_palm);
    }
  },
  acacia(b, x, z, R) {
    const h0 = ri(R, 3, 4);
    column(b, x, z, 0, h0, D.acacia_log);
    const [ax, az] = DIRS[ri(R, 0, 3)];
    const steps = ri(R, 2, 3);
    let cx = x,
      cz = z,
      y = h0;
    for (let s = 0; s < steps; s++) {
      b.set(cx, y, cz, D.acacia_log); // Stufe auffüllen: Ast wächst schräg, aber zusammenhängend
      cx += ax;
      cz += az;
      b.set(cx, y, cz, D.acacia_log);
      y++;
    }
    disc(b, cx, y, cz, 3, D.leaves_acacia, R);
    disc(b, cx, y + 1, cz, 1.6, D.leaves_acacia, R, 0.1);
    // zweiter, kleinerer Ast in die Gegenrichtung
    if (R() < 0.7) {
      b.set(x - ax, h0 - 1, z - az, D.acacia_log);
      b.set(x - ax, h0, z - az, D.acacia_log);
      b.set(x - 2 * ax, h0, z - 2 * az, D.acacia_log);
      disc(b, x - 2 * ax, h0 + 1, z - 2 * az, 2, D.leaves_acacia, R);
    }
  },
  dark_oak(b, x, z, R) {
    const h = ri(R, 6, 8);
    trunk2(b, x, z, 0, h, D.dark_oak_log);
    // Wurzelansätze
    for (const [dx, dz] of [[-1, 0], [-1, 1], [2, 0], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]]) if (R() < 0.35) b.set(x + dx, 0, z + dz, D.dark_oak_log);
    blob(b, x + 0.5, h, z + 0.5, 4.5, 2.2, 4.5, D.leaves_dark_oak, R, 0.3);
    blob(b, x + 0.5, h + 2, z + 0.5, 2.6, 1.2, 2.6, D.leaves_dark_oak, R, 0.2);
  },
  redwood(b, x, z, R) {
    const h = ri(R, 15, 20);
    trunk2(b, x, z, 0, h, D.redwood_log);
    const start = Math.floor(h * 0.45);
    for (let y = h; y >= start; y--) {
      const fromTop = h - y;
      let r = Math.min(4, 1 + Math.floor(fromTop / 3));
      if (fromTop % 3 === 2) r -= 1;
      if (r > 0) disc(b, x + 0.5, y, z + 0.5, r + 0.5, D.leaves_redwood, R, 0.15);
    }
    trunk2(b, x, z, h, h + 2, D.leaves_redwood);
    b.setIfEmpty(x, h + 2, z, D.leaves_redwood);
  },
  mangrove(b, x, z, R) {
    const h = ri(R, 6, 7);
    column(b, x, z, 2, h, D.mangrove_log);
    // Stelzwurzeln: vom Stamm schräg nach außen und hinunter bis zum Boden (durchgehend verbunden)
    for (const [dx, dz] of DIRS8) {
      if (R() < 0.45) continue;
      path(b, x, 2, z, x + dx, 2, z + dz, D.mangrove_log);
      path(b, x + dx, 2, z + dz, x + 2 * dx, 1, z + 2 * dz, D.mangrove_log);
      b.set(x + 2 * dx, 0, z + 2 * dz, D.mangrove_log);
    }
    b.set(x, 1, z, D.mangrove_log);
    b.set(x, 0, z, D.mangrove_log);
    blob(b, x, h, z, 3.2, 2, 3.2, D.leaves_mangrove, R, 0.3);
  },
  cypress(b, x, z, R) {
    const h = ri(R, 8, 11);
    column(b, x, z, 0, h, D.log);
    for (let y = 2; y <= h + 1; y++) {
      b.setIfEmpty(x, y, z, D.leaves_cypress);
      if (y >= h) continue;
      for (const [dx, dz] of DIRS) b.setIfEmpty(x + dx, y, z + dz, D.leaves_cypress);
      if (y >= 3 && y <= h - 3) for (const [dx, dz] of DIRS8.slice(4)) if (R() < 0.5) b.setIfEmpty(x + dx, y, z + dz, D.leaves_cypress);
    }
  },
  baobab(b, x, z, R) {
    const h = ri(R, 7, 9);
    trunk2(b, x, z, 0, h, D.baobab_log);
    // dicker Bauch
    for (let y = 1; y < h - 2; y++) for (const [dx, dz] of [[-1, 0], [-1, 1], [2, 0], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]]) b.set(x + dx, y, z + dz, D.baobab_log);
    for (const [dx, dz] of DIRS) {
      const bx1 = dx > 0 ? x + 2 : dx < 0 ? x - 1 : x + ri(R, 0, 1);
      const bz1 = dz > 0 ? z + 2 : dz < 0 ? z - 1 : z + ri(R, 0, 1);
      b.set(bx1, h - 1, bz1, D.baobab_log);
      b.set(bx1, h, bz1, D.baobab_log);
      b.set(bx1 + dx, h, bz1 + dz, D.baobab_log);
      b.set(bx1 + dx, h + 1, bz1 + dz, D.baobab_log);
      disc(b, bx1 + dx, h + 2, bz1 + dz, 1.6, D.leaves_baobab, R, 0.2);
    }
    disc(b, x + 0.5, h, z + 0.5, 1.5, D.leaves_baobab, R, 0);
  },
  jacaranda(b, x, z, R) {
    const h = ri(R, 5, 6);
    column(b, x, z, 0, h, D.dark_oak_log);
    for (const [dx, dz] of DIRS) {
      if (R() < 0.4) continue;
      b.set(x + dx, h - 1, z + dz, D.dark_oak_log);
      b.set(x + dx, h, z + dz, D.dark_oak_log);
      b.set(x + 2 * dx, h, z + 2 * dz, D.dark_oak_log);
    }
    blob(b, x, h + 1, z, 4.2, 1.6, 4.2, D.leaves_jacaranda, R, 0.35);
  },
  apple(b, x, z, R) {
    const h = ri(R, 4, 5);
    column(b, x, z, 0, h, D.log);
    blob(b, x, h, z, 2.6, 2.2, 2.6, D.leaves_apple, R, 0.25);
  },
  dead(b, x, z, R) {
    const h = ri(R, 4, 7);
    column(b, x, z, 0, h, D.dead_log);
    const n = ri(R, 2, 3);
    for (let i = 0; i < n; i++) {
      const [dx, dz] = DIRS[ri(R, 0, 3)];
      const y = ri(R, 2, h - 1);
      b.set(x + dx, y, z + dz, D.dead_log);
      if (R() < 0.6) {
        // Ast steigt schräg nach außen (statt eines Kreuzes aus geraden Klötzen)
        b.set(x + dx, y + 1, z + dz, D.dead_log);
        b.set(x + 2 * dx, y + 1, z + 2 * dz, D.dead_log);
        b.set(x + 2 * dx, y + 2, z + 2 * dz, D.dead_log);
      }
    }
  },
  cactus(b, x, z, R) {
    column(b, x, z, 0, ri(R, 2, 3), D.cactus);
  },
  /** Riesenpilz (Nexaris): heller Stiel, flacher violetter oder rosa Hut mit überhängendem Rand */
  mushroom(b, x, z, R) {
    const h = ri(R, 5, 8);
    column(b, x, z, 0, h, D.birch_log);
    const r = 2.6 + R() * 0.9;
    const cap = R() < 0.5 ? D.leaves_jacaranda : D.leaves_cherry;
    disc(b, x, h + 1, z, r - 1.2, cap, R, 0.1);
    disc(b, x, h, z, r, cap, R, 0.1);
    for (let dx = -4; dx <= 4; dx++)
      for (let dz = -4; dz <= 4; dz++) {
        const d = Math.hypot(dx, dz);
        if (d > r - 0.9 && d <= r + 0.3 && R() > 0.25) b.setIfEmpty(x + dx, h - 1, z + dz, cap);
      }
  },
  /** Bambus: Horst aus dünnen, hohen Rohren; Laubbüschel an den oberen Knoten und an der Spitze */
  bamboo(b, x, z, R) {
    const n = ri(R, 3, 6);
    const spots = [[0, 0]];
    for (let i = 0; spots.length < n && i < 20; i++) {
      const s = [ri(R, -2, 2), ri(R, -2, 2)];
      if (!spots.some(([a, c]) => Math.abs(a - s[0]) + Math.abs(c - s[1]) < 2)) spots.push(s);
    }
    for (const [dx, dz] of spots) {
      const h = ri(R, 7, 13);
      column(b, x + dx, z + dz, 0, h, D.bamboo);
      for (let y = h - 5; y < h; y += 2) {
        const [ox, oz] = DIRS[ri(R, 0, 3)];
        b.setIfEmpty(x + dx + ox, y, z + dz + oz, D.leaves_bamboo);
        if (R() < 0.5) b.setIfEmpty(x + dx + 2 * ox, y + 1, z + dz + 2 * oz, D.leaves_bamboo);
      }
      blob(b, x + dx, h, z + dz, 1.3, 1.6, 1.3, D.leaves_bamboo, R, 0.35);
    }
  },
  aspen(b, x, z, R) {
    const h = ri(R, 8, 10);
    column(b, x, z, 0, h, D.aspen_log);
    blob(b, x, h - 1, z, 2.1, 3.6, 2.1, D.leaves_aspen, R, 0.2);
  },
};

/** Baumarten (r = Platzbedarf / Abstand zu Nachbarbäumen) */
export const TREE_SPECIES = [
  { id: 'oak', name: 'Eiche', r: 2 },
  { id: 'birch', name: 'Birke', r: 2 },
  { id: 'pine', name: 'Fichte', r: 2 },
  { id: 'larch', name: 'Lärche', r: 2 },
  { id: 'redwood', name: 'Mammutbaum', r: 4 },
  { id: 'aspen', name: 'Espe', r: 2 },
  { id: 'dead', name: 'Toter Baum', r: 2 },
  { id: 'maple', name: 'Ahorn', r: 3 },
  { id: 'apple', name: 'Apfelbaum', r: 2 },
  { id: 'cherry', name: 'Kirschbaum', r: 3 },
  { id: 'dark_oak', name: 'Dunkeleiche', r: 4 },
  { id: 'willow', name: 'Trauerweide', r: 4 },
  { id: 'cypress', name: 'Zypresse', r: 2 },
  { id: 'jacaranda', name: 'Palisander', r: 4 },
  { id: 'acacia', name: 'Akazie', r: 4 },
  { id: 'baobab', name: 'Affenbrotbaum', r: 4 },
  { id: 'palm', name: 'Palme', r: 3 },
  { id: 'mangrove', name: 'Mangrove', r: 4 },
  { id: 'cactus', name: 'Kaktus', r: 2, plant: true },
  { id: 'mushroom', name: 'Riesenpilz', r: 4 },
  { id: 'bamboo', name: 'Bambus', r: 3 },
  { id: 'olive', name: 'Olivenbaum', r: 3 },
  { id: 'magnolia', name: 'Magnolie', r: 3 },
  { id: 'fir', name: 'Tanne', r: 3 },
  { id: 'eucalyptus', name: 'Eukalyptus', r: 3 },
];
const SPECIES = Object.fromEntries(TREE_SPECIES.map((s) => [s.id, s]));

/** Einen Baum einer bestimmten Art setzen */
export function placeTree(batch, kind, x, z, rand) {
  (GROW[kind] || GROW.oak)(batch, x, z, rand);
}

export function pickFrom(list, roll) {
  let total = 0;
  for (const [, w] of list) total += w;
  let r = roll * total;
  for (const [id, w] of list) if ((r -= w) < 0) return SPECIES[id];
  return SPECIES[list[list.length - 1][0]];
}

/** Schnee auf die obersten Fichtenblätter eines Baumes legen */
function snowCap(b, x, z) {
  for (let dx = -3; dx <= 4; dx++)
    for (let dz = -3; dz <= 4; dz++)
      for (let y = 26; y >= 0; y--) {
        const id = b.get(x + dx, y, z + dz);
        if (!id) continue;
        if (id === D.leaves_pine || id === D.leaves_fir) b.set(x + dx, y, z + dz, D.leaves_pine_snow);
        break;
      }
}

/** Einen Baum (inkl. Schnee in Schnee-Biomen) in einen Baukasten mit set/setIfEmpty/get setzen */
export function growTree(b, kind, x, z, rand, snow = false) {
  (GROW[kind] || GROW.oak)(b, x, z, rand);
  if (snow) snowCap(b, x, z);
}

/**
 * Wald aus dem Welten-Seed erzeugen – pro Biom eigene Arten & Dichte.
 * @param {import('./Biomes.js').BiomeMap} biomes
 * @param {(x:number, z:number) => boolean} blocked  Bereiche ohne Bäume (Grundstück, Stationen)
 */
export function generateForest(batch, seedValue, biomes, { blocked, range = 150, cell = 5, bounds = null } = {}) {
  const seed = seedFrom('forest:' + seedValue);
  const used = [];
  // Raster für die Abstandsprüfung (statt alle Bäume zu vergleichen)
  const grid = new Map();
  const near = (x, z) => {
    const out = [];
    const gx = Math.floor(x / 16),
      gz = Math.floor(z / 16);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of grid.get(gx + i + ',' + (gz + j)) || []) out.push(t);
    return out;
  };
  const counts = {};
  const perBiome = {};
  const n = Math.ceil(range / cell);
  const B = bounds ? { cx0: Math.floor(bounds.x0 / cell), cx1: Math.ceil(bounds.x1 / cell), cz0: Math.floor(bounds.z0 / cell), cz1: Math.ceil(bounds.z1 / cell) } : { cx0: -n, cx1: n, cz0: -n, cz1: n };
  for (let cz = B.cz0; cz <= B.cz1; cz++)
    for (let cx = B.cx0; cx <= B.cx1; cx++) {
      const x = cx * cell + Math.floor(hash3(cx, 1, cz, seed) * cell);
      const z = cz * cell + Math.floor(hash3(cx, 2, cz, seed) * cell);
      if (blocked?.(x, z, 0)) continue;
      const biome = biomes.at(x, z);
      // Dichte schwankt innerhalb des Bioms leicht (Lichtungen, dichtere Stellen)
      const density = biome.density * (0.55 + 0.9 * fbm2(x / 30, z / 30, seed + 303));
      if (hash3(cx, 3, cz, seed) >= density) continue;
      const sp = pickFrom(biome.trees, hash3(cx, 4, cz, seed));
      // Krone darf weder ins Grundstück/den Stationsplatz ragen noch in fremde Kronen
      // (vorher 0.6 × Abstand: Stämme stachen durch die Nachbarkrone)
      if (blocked?.(x, z, sp.r)) continue;
      if (!near(x, z).every(([ux, uz, ur]) => (ux - x) * (ux - x) + (uz - z) * (uz - z) > (ur + sp.r) * (ur + sp.r) * 0.9)) continue;
      // Große Bäume nur, wenn ihre Krone komplett im selben Biom steht
      if (sp.r >= 4 && (biomes.at(x - 4, z - 4) !== biome || biomes.at(x + 4, z + 4) !== biome || biomes.at(x - 4, z + 4) !== biome || biomes.at(x + 4, z - 4) !== biome)) continue;
      GROW[sp.id](batch, x, z, treeRng((hash3(cx, 5, cz, seed) * 4294967296) >>> 0));
      if (biome.snow) snowCap(batch, x, z);
      used.push([x, z, sp.r]);
      const gk = Math.floor(x / 16) + ',' + Math.floor(z / 16);
      (grid.get(gk) || grid.set(gk, []).get(gk)).push([x, z, sp.r]);
      counts[sp.id] = (counts[sp.id] || 0) + 1;
      perBiome[biome.id] = (perBiome[biome.id] || 0) + 1;
    }
  return { total: used.length, counts, perBiome, positions: used };
}

