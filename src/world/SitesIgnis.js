/** Orte auf Ignis: Vulkantempel (groß), Schmiede, Brücke und Lager (mittel), Basaltsäulen, Dampfquelle und Knochen (klein) */
import { pyramid, ring, volcano } from './VolcanoTemple.js';

const abs = Math.abs;
const pick = (r, list) => list[Math.floor(r * list.length)];

// ------------------------------------------------------------------ klein

/** Sechseckige Basaltsäulen, zur Mitte hin höher */
function columns(b, r) {
  const R = 8,
    tall = 7 + Math.floor(r(1) * 5);
  for (let z = -R; z <= R; z++)
    for (let x = -R; x <= R; x++) {
      const row = Math.floor(z / 2),
        col = Math.floor((x + (row & 1)) / 2);
      const cx = col * 2 - (row & 1) + 1,
        cz = row * 2 + 1,
        d = Math.hypot(cx, cz);
      const h = Math.round((1 - d / (R + 0.5)) * tall + (b.rnd(col, 0, row, 3) - 0.42) * 8);
      if (h <= 0 || d > R) continue;
      const g = b.ground(x, z);
      for (let y = Math.min(g, 0) - 1; y <= h; y++) b.set(x, y, z, y === h && b.rnd(col, 1, row, 4) < 0.3 ? 'obsidian' : 'basalt');
    }
}

/** Dampfquelle: flacher Kegel aus Schlacke mit Schwefelrand, aus dem es regelmäßig ausbricht */
function vent(b) {
  for (let z = -7; z <= 7; z++)
    for (let x = -7; x <= 7; x++) {
      const d = Math.hypot(x, z) + (b.rnd(x, 0, z, 6) - 0.5) * 1.3;
      if (d > 7) continue;
      const h = d < 1.6 ? -2 : Math.round((1 - d / 7) * 5.4),
        g = b.ground(x, z);
      for (let y = Math.min(g, 0) - 3; y <= h; y++) {
        const n = b.rnd(x, y, z, 7);
        b.set(x, y, z, d < 1.6 ? 'magmarock' : y === h && d < 3.4 ? (n < 0.3 ? 'sulfur' : 'tuff') : n < 0.18 ? 'basalt' : 'scoria');
      }
      for (let y = Math.max(h, g < 0 ? h : 0) + 1; y <= 6; y++) b.set(x, y, z, null);
    }
  b.site.vent = b.world(0.5, 4, 0.5);
}

/** Skelett eines Riesentiers, halb in der Asche versunken */
function bones(b, r) {
  const turn = r(1) < 0.5,
    set = (l, y, q) => (turn ? b.set(q, y, l, 'limestone') : b.set(l, y, q, 'limestone')),
    low = (l, q) => (turn ? b.ground(q, l) : b.ground(l, q));
  // Wirbelsäule, zum Schwanz hin abfallend
  const spine = (l) => Math.round(l < -2 ? 6 : 6 - (l + 2) * 0.55);
  for (let l = -8; l <= 9; l++) if (l % 4 !== 3) set(l, Math.max(low(l, 0) + 1, spine(l)), 0);
  // Rippen
  for (let l = -8; l <= 4; l += 3)
    for (const s of [-1, 1]) {
      const h = spine(l),
        w = l < 0 ? 4 : 3,
        broken = b.rnd(l, s, 0, 8) < 0.3;
      for (let k = 1; k <= w; k++) set(l, h - (k === w ? 1 : 0), s * k);
      for (let y = h - 2; y >= low(l, s * w); y--) if (!broken || y < h - 4 || y > h - 3) set(l, y, s * (y < 2 ? w - 1 : w));
    }
  // Schädel mit Augenhöhlen und Kiefer
  for (let l = -14; l <= -10; l++)
    for (let q = -2; q <= 2; q++)
      for (let y = 1; y <= 4; y++) {
        if ((abs(q) === 2 && (y === 4 || l === -14)) || (l === -14 && y > 2)) continue;
        if (abs(q) === 2 && l === -12 && y === 3) continue; // Auge
        if (y === 1 && (abs(q) < 2 || l === -10)) continue; // offener Kiefer
        set(l, y + Math.max(0, low(-12, 0)), q);
      }
  for (const s of [-1, 1]) set(-9, 4 + Math.max(0, low(-12, 0)), s);
}

// ------------------------------------------------------------------ mittel

/** Verlassene Schmiede: eingestürztes Dach, Esse mit Lava, Schornstein, Amboss; davor steht manchmal ein alter Roboter */
function forge(b, r) {
  const W = 7,
    D = 6;
  b.base((x, z) => abs(x) <= W + 2 && abs(z) <= D + 2, W + 2, 'basalt', 7);
  b.box(-W - 2, 1, -D - 2, W + 2, 13, D + 2, null);
  b.box(-W - 2, 0, -D - 2, W + 2, 0, D + 2, (x, y, z) => (b.rnd(x, 0, z) < 0.35 ? 'gravel' : 'basalt'));
  b.box(-W, 0, -D, W, 0, D, (x, y, z) => (b.rnd(x, 0, z) < 0.2 ? 'cobble' : 'stonebrick'));
  // Mauern: an einer Ecke eingestürzt
  const side = r(1) < 0.5 ? 1 : -1;
  for (let z = -D; z <= D; z++)
    for (let x = -W; x <= W; x++) {
      if (abs(x) !== W && abs(z) !== D) continue;
      const far = Math.hypot(x - side * W, z + D), // Abstand zur eingestürzten Ecke
        h = Math.min(5, Math.round(1 + far * 0.55 + b.rnd(x, 0, z, 9)));
      const door = z === -D && abs(x) <= 1,
        corner = abs(x) === W && abs(z) === D;
      for (let y = 1; y <= h; y++) {
        if (door && y <= 3) continue;
        const win = !corner && y >= 2 && y <= 3 && ((abs(x) === W && abs(z) === 2) || (z === D && abs(x) === 4));
        b.set(x, y, z, win ? null : corner || y === 1 ? 'basalt' : b.rnd(x, y, z) < 0.16 ? 'cobble' : 'stonebrick');
      }
    }
  // Dachbalken und Reste der Dachfläche
  for (let x = -W; x <= W; x++)
    for (let z = -D; z <= D; z++) {
      const far = Math.hypot(x - side * W, z + D);
      const y = 6 + Math.max(0, Math.floor((D - abs(z)) / 2));
      if (far > 8.5 + b.rnd(x, 1, z) * 2.5) b.set(x, y, z, 'planks_dark');
      else if (x % 4 === 0 && far > 4 && z > -D + 2) b.set(x, y, z, 'dead_log');
    }
  // Trümmer in der eingestürzten Ecke
  for (let i = 0; i < 16; i++) {
    const x = side * (W - 3 + Math.round(b.rnd(i, 0, 1) * 5)),
      z = -D - 1 + Math.round(b.rnd(i, 0, 2) * 5);
    if (abs(x) > 1) b.set(x, 1, z, pick(b.rnd(i, 0, 3), ['cobble', 'stonebrick', 'gravel']));
  }
  // Esse mit Lavabecken und Schornstein an der Rückwand
  const e = -side * 3;
  b.box(e - 2, 1, D - 3, e + 2, 1, D, 'basalt');
  b.box(e - 1, 1, D - 2, e + 1, 1, D - 1, 'lava');
  b.box(e - 2, 2, D - 2, e - 2, 4, D, 'basalt');
  b.box(e + 2, 2, D - 2, e + 2, 4, D, 'basalt');
  b.box(e - 1, 2, D, e + 1, 4, D, 'obsidian');
  b.box(e - 2, 5, D - 2, e + 2, 5, D, 'basalt');
  b.box(e - 1, 5, D - 1, e + 1, 5, D - 1, null);
  for (let y = 6; y <= 12; y++) for (let x = -1; x <= 1; x++) for (let z = -2; z <= 0; z++) b.set(e + x, y, D + z, x || z !== -1 ? (b.rnd(x, y, z) < 0.14 ? 'glowrock' : y === 12 ? 'granitebrick' : 'basalt') : null);
  b.set(e, 5, D - 1, null);
  // Amboss, Werkbank, Fässer, Truhe
  b.set(e, 1, 0, 'dark_oak_log');
  b.set(e, 2, 0, 'obsidian');
  const o = side * 5;
  b.set(o, 1, D - 1, 'treasure');
  b.set(o - side, 1, D - 1, 'crate');
  b.set(o, 1, D - 2, 'barrel');
  b.set(-side * 6, 1, -1, 'barrel');
  b.set(-side * 6, 1, 0, 'crate');
  b.set(-side * 6, 2, 0, 'crate');
  b.set(-side * 6, 1, 1, 'table');
  b.site.smoke = b.world(e + 0.5, 13, D - 0.5);
  if (r(2) < 0.6) b.site.resident = { ...b.world(-side * 3 + 0.5, 1, -D - 1 + 0.5), yaw: Math.PI, type: 'robot' };
}

/** Lager eines Siedlers: Hütte, Feuerstelle, Vorräte, kleiner Zaun – hier wohnt immer jemand */
function camp(b, r) {
  const m = r(1) < 0.5 ? 1 : -1;
  b.base((x, z) => abs(x) <= 8 && abs(z) <= 7, 8, 'basalt', 7);
  b.box(-8, 1, -7, 8, 9, 7, null);
  b.box(-8, 0, -7, 8, 0, 7, (x, y, z) => (b.rnd(x, 0, z) < 0.18 ? 'gravel' : b.rnd(x, 0, z, 1) < 0.1 ? 'scoria' : 'ash'));
  for (let z = -7; z <= 7; z++) for (let x = -8; x <= 8; x++) b.set(x, -1, z, 'basalt'); // Asche braucht festen Boden
  // Hütte mit Satteldach
  const X = m * 3;
  b.box(X - 4, 0, 0, X + 4, 0, 6, 'planks_dark');
  for (let y = 1; y <= 3; y++)
    for (let z = 0; z <= 6; z++)
      for (let x = X - 4; x <= X + 4; x++) {
        const ex = abs(x - X) === 4,
          ez = z === 0 || z === 6;
        if (!ex && !ez) continue;
        if (z === 0 && x === X && y <= 2) continue;
        const win = y === 2 && ((z === 0 && abs(x - X) === 2) || (ex && z === 3) || (z === 6 && abs(x - X) === 2));
        b.set(x, y, z, win ? 'glass_yellow' : ex && ez ? 'dark_oak_log' : y === 1 ? 'cobble' : 'planks');
      }
  for (let k = 0; k <= 4; k++) {
    for (let x = X - 5; x <= X + 5; x++) for (const z of [-1 + k, 7 - k]) b.set(x, 4 + k, z, 'planks_dark');
    for (const x of [X - 4, X + 4]) for (let z = k; z <= 6 - k; z++) b.set(x, 4 + k, z, z === k || z === 6 - k ? 'planks_dark' : 'planks');
  }
  b.box(X + 3, 1, 5, X + 3, 1, 5, 'treasure');
  b.set(X + 3, 1, 4, 'barrel');
  b.set(X - 3, 1, 5, 'shelf_s');
  b.set(X - 3, 2, 5, 'shelf_s');
  b.set(X - 2, 1, 5, 'table');
  // Feuerstelle: Lava in einem Steinring
  const F = -m * 4;
  for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(F + i, 1, -3 + j, 'cobble');
  b.set(F, 0, -3, 'magmarock');
  b.set(F, 1, -3, 'lava');
  b.set(F - 3, 1, -3, 'dead_log');
  b.set(F, 1, 0, 'dead_log');
  b.set(F + 1, 1, 0, 'dead_log');
  b.set(X - m * 5, 1, 2, 'crate');
  b.set(X - m * 5, 1, 3, 'crate');
  b.set(X - m * 5, 2, 3, 'crate');
  b.set(X - m * 5, 1, 4, 'barrel');
  b.site.smoke = b.world(F + 0.5, 2, -2.5);
  b.site.resident = { ...b.world(X + 0.5, 1, -1.5), yaw: Math.PI, type: 'settler' };
}

const WIDE = 34; // größte Breite, die eine Brücke überspannt
/** Sucht einen Lavafluss: Mitte zwischen zwei trockenen, flachen Ufern */
function river(g, x, z) {
  for (const [dx, dz] of [[1, 0], [0, 1]])
    for (let i = -96; i <= 96; i += 4) {
      if (!g.wetAt(x + dx * i, z + dz * i)) continue;
      let a = i,
        c = i;
      while (i - a < WIDE && g.wetAt(x + dx * (a - 1), z + dz * (a - 1))) a--;
      while (c - i < WIDE && g.wetAt(x + dx * (c + 1), z + dz * (c + 1))) c++;
      const w = c - a + 1;
      if (w < 9 || w > WIDE) {
        i = c;
        continue;
      }
      const m = Math.round((a + c) / 2),
        at = (l, q) => [x + dx * (m + l) + dz * q, z + dz * (m + l) + dx * q];
      const half = Math.ceil(w / 2);
      let ok = true;
      for (const l of [-half - 2, -half - 6, half + 2, half + 6]) for (const q of [-3, 0, 3]) ok &&= !g.wetAt(...at(l, q)) && abs(g.surfaceTop(...at(l, q))) <= 3;
      for (const q of [-3, 3]) ok &&= g.wetAt(...at(0, q));
      if (ok) return { x: at(0, 0)[0], z: at(0, 0)[1], top: 0, half, along: dx ? 'x' : 'z' };
      i = c;
    }
  return null;
}

/** Zerbrochene Brücke über einen Lavafluss: zwei Türme, Bögen, in der Mitte fehlt ein Stück */
function bridge(b, r, g, { half, along }) {
  const set = (l, y, q, k) => (along === 'x' ? b.set(l, y, q, k) : b.set(q, y, l, k)),
    ground = (l, q) => (along === 'x' ? b.ground(l, q) : b.ground(q, l));
  const L = half + 7,
    gap = 2 + Math.floor(half / 7);
  const mid = Math.round((r(1) - 0.5) * half * 0.6);
  const deck = (l) => 1 + Math.round(3 * Math.sqrt(Math.max(0, 1 - (l / L) ** 2)));
  for (let l = -L; l <= L; l++)
    for (let q = -3; q <= 3; q++) {
      const h = deck(l),
        jag = abs(l - mid) - gap - Math.floor(b.rnd(l > mid ? 1 : 0, 0, q, 5) * 2.5);
      const g0 = ground(l, q);
      for (let y = Math.max(h + 1, 1); y <= h + 5; y++) if (y > g0 - 1) set(l, y, q, null);
      if (jag < 0) continue;
      const rail = abs(q) === 3;
      set(l, h, q, rail ? 'basalt' : b.rnd(l, h, q) < 0.2 ? 'cobble' : 'stonebrick');
      if (rail) set(l, h + 1, q, l % 3 === 0 ? 'basalt' : b.rnd(l, 1, q) < 0.25 ? null : 'slab_stonebrick');
      // Pfeiler alle 8 Blöcke, dazwischen Bögen
      const k = (((l + 400) % 8) + 8) % 8,
        arch = Math.min(k, 8 - k);
      const down = arch === 0 || arch === 1 ? -12 : h - (arch === 2 ? 2 : 1);
      for (let y = h - 1; y >= down; y--) if (y > g0 || y >= h - 1) set(l, y, q, y < 0 ? 'obsidian' : 'basalt');
    }
  // Türme mit Feuerschalen
  for (const s of [-1, 1])
    for (const q of [-4, 4]) {
      const h = 7 - (b.rnd(s, 0, q, 2) < 0.35 ? 3 : 0);
      for (let l = 0; l <= 1; l++)
        for (let w = 0; w <= 1; w++) {
          const p = [s * (half + 2 + l), q + Math.sign(q) * w];
          for (let y = -8; y <= h; y++) if (y > ground(...p) - 2) set(p[0], y, p[1], y === h || y === 1 ? 'granitebrick' : 'basalt');
          if (h === 7) set(p[0], 8, p[1], l && w ? 'glass_yellow' : 'magmarock');
        }
    }
  const e = r(2) < 0.5 ? -1 : 1,
    l = e * (half + 5);
  set(l, deck(l) + 1, 2, 'treasure');
  set(l + e, deck(l + e) + 1, 2, 'crate');
}

const temple = (build) => ({ kind: 'temple', name: 'Vulkantempel', r: 24, slope: 5, high: 27, smoke: [0.5, 18, 0.5], build });

export const IGNIS_SITES = {
  large: [temple(pyramid), temple(ring), temple(volcano)],
  medium: [
    { kind: 'forge', name: 'Verlassene Schmiede', r: 10, slope: 3, high: 13, build: forge },
    { kind: 'bridge', name: 'Zerbrochene Brücke', r: 24, clear: 26, high: 9, spot: river, build: bridge },
    { kind: 'camp', name: 'Lager eines Siedlers', r: 10, slope: 3, high: 9, build: camp },
  ],
  small: [
    { kind: 'columns', name: 'Basaltsäulen', r: 8, slope: 4, build: columns },
    { kind: 'vent', name: 'Dampfquelle', r: 7, slope: 2, high: 6, build: vent },
    { kind: 'bones', name: 'Riesenknochen', r: 14, clear: 15, slope: 2, high: 8, build: bones },
  ],
};
