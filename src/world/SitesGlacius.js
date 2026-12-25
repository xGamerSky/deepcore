/** Orte auf Glacius: Station unter dem Eis (groß), eingefrorenes Schiff, Forscherlager und Fischerhütte (mittel), Eisbogen, Eishöhle und Fahnenreihe (klein) */
import { station, stationInfo } from './IceStation.js';
import { noise3 } from './Noise.js';

const { abs, hypot, round, floor, sin, cos, PI, sqrt, max, min } = Math;

/** Eis mit breiten dunklen Adern */
const iceAt = (b, x, y, z) => (noise3((b.site.x + x) / 5, y / 4, (b.site.z + z) / 5, 0x51ce) > 0.6 ? 'blueice' : 'ice');

// ------------------------------------------------------------------ klein

/** Eisbogen mit Zapfen */
function arch(b, r) {
  const a = r(1) * PI,
    dx = cos(a),
    dz = sin(a),
    H = 8 + r(2) * 3;
  for (let x = -11; x <= 11; x++)
    for (let z = -11; z <= 11; z++) {
      const l = x * dx + z * dz,
        q = -x * dz + z * dx;
      if (abs(q) > 2.6 || abs(l) > 9.5) continue;
      const mid = H * (1 - (l / 8.2) ** 2),
        thick = 1.5 + (abs(l) / 9) * 1.3 + (b.rnd(x, 0, z, 1) - 0.5) * 0.8;
      for (let y = min(b.ground(x, z), 0) - 2; y <= H + 3; y++) {
        // Abstand senkrecht zum Bogen: außen steiler
        const d = abs(y - mid) / sqrt(1 + (0.24 * H * l * 0.124) ** 2);
        if (d < thick - abs(q) * 0.25) b.set(x, y, z, y > mid + thick - 1.4 && abs(l) < 5 ? 'snow' : iceAt(b, x, y, z));
      }
      if (abs(q) < 1.6 && abs(l) < 5.5 && b.rnd(x, 3, z) < 0.3) for (let k = 0; k < 1 + b.rnd(x, 4, z) * 3; k++) b.set(x, floor(mid - thick) - k, z, 'ice');
    }
}

/** Kleine Höhle aus Eis, innen leuchten Kristalle blau */
function grotto(b, r) {
  const a = r(1) * PI * 2,
    ex = cos(a),
    ez = sin(a);
  for (let x = -9; x <= 9; x++)
    for (let z = -9; z <= 9; z++) {
      const d = hypot(x, z) + (b.rnd(x >> 1, 0, z >> 1, 1) - 0.5) * 1.6,
        g = b.ground(x, z);
      if (d > 8.6) continue;
      for (let y = min(g, 0) - 1; y <= 8; y++) {
        const out = (d / 8.6) ** 2 + (y / 7.4) ** 2 < 1,
          inn = (d / 6) ** 2 + ((y - 0.4) / 5) ** 2 < 1,
          door = x * ex + z * ez > 0 && abs(-x * ez + z * ex) < 1.7 && y <= 3;
        if (y <= 0) b.set(x, y, z, iceAt(b, x, y, z));
        else if (door || inn) b.set(x, y, z, null);
        else if (out) b.set(x, y, z, (d / 8.6) ** 2 + ((y + 1.2) / 7.4) ** 2 >= 1 && y > 3 ? 'snow' : iceAt(b, x, y, z));
        else if (y <= g) b.set(x, y, z, null);
      }
    }
  b.site.lamps = [];
  for (let i = 0; i < 6; i++) {
    const w = a + PI + (i - 2.5) * 0.72,
      x = round(cos(w) * 4),
      z = round(sin(w) * 4),
      h = 1 + floor(b.rnd(i, 0, 0, 5) * 3);
    for (let y = 1; y <= h; y++) b.set(x, y, z, b.rnd(i, y, 1, 5) < 0.5 ? 'aquamarine' : 'frostcrystal');
    if (i % 2) b.site.lamps.push({ ...b.world(x + 0.5 - cos(w) * 1.2, h + 0.8, z + 0.5 - sin(w) * 1.2), col: [0.35, 0.75, 1], range: 12 });
  }
}

/** Fahnen im Schnee: Die Reihe zeigt zum nächsten größeren Ort */
function flags(b, r, g) {
  const s = b.site,
    to = g.sites.around('medium', s.x, s.z, 1200)[0]?.site,
    a = to ? Math.atan2(to.z - s.z, to.x - s.x) : r(1) * PI * 2;
  for (let i = -3; i <= 3; i++) {
    const x = round(cos(a) * i * 6.5 + sin(a) * (b.rnd(i, 0, 1) - 0.5) * 2.5),
      z = round(sin(a) * i * 6.5 - cos(a) * (b.rnd(i, 0, 1) - 0.5) * 2.5),
      y = b.ground(x, z);
    if (b.rnd(i, 0, 2) < 0.12) continue; // umgeweht
    for (let k = 0; k <= 4; k++) b.set(x, y + k, z, k ? 'fence_planks_dark' : 'cobble');
    // Tuch weht quer zur Reihe, das letzte Fähnchen ist größer
    const n = i === 3 ? 3 : 2,
      along = abs(cos(a)) > abs(sin(a));
    for (let w = 1; w <= n; w++) for (let k = 3; k <= 4; k++) if (w < n || k === 4 || i === 3) b.set(x + (along ? 0 : w), y + k, z + (along ? w : 0), 'cloth_red');
  }
}

// ------------------------------------------------------------------ mittel

/** Segelschiff, vom Eis eingeschlossen: Einstieg durch ein Loch im Rumpf */
function ship(b, r) {
  const turn = r(1) < 0.5,
    m = r(2) < 0.5 ? 1 : -1;
  const set = (l, y, q, k) => (turn ? b.set(q, y, m * l, k) : b.set(m * l, y, q, k));
  const L = 15,
    D = 5; // halbe Länge, Deckhöhe
  /** halbe Breite des Rumpfs: Bug (l > 0) spitz, Heck stumpf, nach unten schmaler */
  const half = (l, y) => {
    const t = abs(l) / L,
      w = l > 0 ? 4.7 * sqrt(max(0, 1 - t ** 2.4)) : 4.7 * (1 - 0.28 * t ** 3);
    return w * (0.62 + 0.38 * sqrt(max(0, min(1, (y + 3) / 6))));
  };
  const hull = (l, y, q) => abs(l) <= L && abs(q) <= half(l, y) + 0.3;
  // Eisfläche mit aufgetürmten Schollen
  const inside = (x, z) => ((turn ? z : x) / 19) ** 2 + ((turn ? x : z) / 10) ** 2 < 1;
  b.box(-19, 1, -19, 19, 16, 19, (x, y, z) => (inside(x, z) ? null : undefined));
  for (let y = -3; y <= 0; y++) for (let x = -19; x <= 19; x++) for (let z = -19; z <= 19; z++) if (inside(x, z)) b.set(x, y, z, iceAt(b, x, y, z));
  for (let i = 0; i < 26; i++) {
    const a = b.rnd(i, 0, 0, 2) * PI * 2,
      l = cos(a) * 14.5,
      q = sin(a) * 6.6;
    for (let k = 0; k <= 3; k++) for (let w = -1; w <= 1; w++) if (b.rnd(i, k, w, 3) < 0.75 - k * 0.2) set(round(l + w), 1 + k, round(q + Math.sign(q) * (k >> 1)), k % 2 ? 'blueice' : 'ice');
  }
  // Rumpf und Laderaum
  for (let l = -L; l <= L; l++)
    for (let q = -6; q <= 6; q++)
      for (let y = -3; y <= D; y++) {
        if (!hull(l, y, q)) continue;
        const shell = y === -3 || !hull(l + 1, y, q) || !hull(l - 1, y, q) || !hull(l, y, q + 1) || !hull(l, y, q - 1);
        const hole = q > 0 && l >= 2 && l <= 5 && y >= 1 && y <= 3 && !(l === 5 && y === 3) && !(l === 2 && y === 3);
        if (shell) set(l, y, q, hole ? null : y === D ? 'dark_oak_log' : y === 3 ? 'container' : b.rnd(l, y, q) < 0.1 ? 'planks' : 'planks_dark');
        else set(l, y, q, y === D ? (b.rnd(l, 0, q, 4) < 0.35 ? 'snow' : b.rnd(l, 0, q, 5) < 0.06 ? null : 'planks') : y === -2 ? 'planks_dark' : null);
      }
  // vor dem Loch bis zum Laderaum: Schräge aus Eis, innen eine Treppe aus Kisten
  for (let l = 2; l <= 5; l++) for (let q = 5; q <= 6; q++) for (let y = 1; y <= 3; y++) set(l, y, q, null);
  for (const [q, h] of [[3, 0], [2, -1]]) for (let l = 3; l <= 4; l++) for (let y = -1; y <= h; y++) set(l, y, q, 'planks_dark');
  // Reling, Achterdeck mit Kajüte
  for (let l = -L; l <= L; l++) for (const s of [-1, 1]) if (half(l, D) > 1.2 && b.rnd(l, 1, s, 6) > 0.12) set(l, D + 1, s * floor(half(l, D) + 0.3), 'fence_planks_dark');
  for (let l = -14; l <= -8; l++)
    for (let q = -4; q <= 4; q++) {
      if (abs(q) > half(l, D) + 0.3) continue;
      const wall = l === -14 || l === -8 || abs(q) + 1 > half(l, D) + 0.3;
      for (let y = D + 1; y <= D + 3; y++) {
        const door = l === -8 && q === 0 && y <= D + 2,
          win = y === D + 2 && ((l === -14 && abs(q) === 2) || (abs(q) >= 3 && (l === -10 || l === -12)));
        set(l, y, q, wall && !door ? (win ? 'glass_yellow' : y === D + 3 ? 'dark_oak_log' : 'planks_dark') : null);
      }
      set(l, D, q, 'planks');
      set(l, D + 4, q, b.rnd(l, 2, q) < 0.6 ? 'snow' : 'planks');
      if (wall) set(l, D + 5, q, 'fence_planks_dark');
    }
  set(-13, D + 1, 0, 'treasure');
  set(-13, D + 1, 1, 'crate');
  set(-12, D + 1, -2, 'table');
  // Niedergang vom Deck in den Laderaum
  for (let i = 0; i < 3; i++) for (let q = -1; q <= 0; q++) set(-5 + i, D, q, null);
  for (let i = 0; i <= 5; i++) for (let q = -1; q <= 0; q++) for (let y = -1; y <= D - 1 - i; y++) set(-6 + i, y, q, 'planks');
  // Ladung
  for (const [l, q, y, k] of [[8, 0, -1, 'crate'], [8, 1, -1, 'crate'], [8, 0, 0, 'crate'], [9, -1, -1, 'barrel'], [7, -2, -1, 'barrel'], [0, -3, -1, 'crate'], [1, -3, -1, 'crate'], [0, -3, 0, 'barrel'], [10, 0, -1, 'treasure']]) set(l, y, q, k);
  // Masten, Rahen und zerrissene Segel
  for (const [l, h] of [[7, 15], [-3, 18]]) {
    for (let y = -2; y <= h; y++) set(l, y, l === -3 ? 2 : 0, 'dark_oak_log');
    const Q = l === -3 ? 2 : 0;
    for (const [y, w] of [[h - 2, 4], [h - 7, 6]]) {
      for (let q = -w; q <= w; q++) {
        set(l, y, Q + q, 'dark_oak_log');
        const down = 1 + floor(b.rnd(l, y, q >> 1, 7) * 4.4);
        if (q && b.rnd(l, y, q >> 1, 8) > 0.25) for (let k = 1; k <= down; k++) set(l, y - k, Q + q, 'cloth_white');
        else if (q && b.rnd(l, y, q, 9) < 0.5) set(l, y - 1, Q + q, 'ice');
      }
    }
    set(l, h + 1, Q, 'cloth_red');
    set(l - 1, h + 1, Q, 'cloth_red');
  }
  for (let i = 0; i < 5; i++) set(L + i, D + 1 + (i >> 1), 0, 'dark_oak_log'); // Bugspriet
  b.base(inside, 19, (x, y) => (y >= -1 ? 'snow' : 'ice'), 6);
  b.site.lamps = [{ ...b.world(turn ? 0.5 : m * -11 + 0.5, D + 2.5, turn ? m * -11 + 0.5 : 0.5), range: 12 }];
}

/** Firstzelt; Eingang bei q = −4 */
function tent(set, X, Z, key, stripe) {
  for (let l = -4; l <= 4; l++)
    for (let q = -3; q <= 3; q++) {
      const top = 4 - abs(q);
      set(X + q, 0, Z + l, 'planks');
      for (let y = 1; y <= top; y++) {
        const skin = y === top || abs(q) === 3,
          back = l === 4 || (l === -4 && !(abs(q) <= 1 && y <= 2));
        set(X + q, y, Z + l, skin ? (l % 4 === 0 ? stripe : key) : back ? key : null);
      }
    }
}

/** Forscherlager: Zelte, Funkmast, Bohrgestell für Eiskerne; hier wohnt immer jemand */
function lab(b, r) {
  const m = r(1) < 0.5 ? 1 : -1,
    set = (x, y, z, k) => b.set(m * x, y, z, k);
  b.base((x, z) => hypot(x, z * 1.1) <= 13, 13, (x, y) => (y >= -1 ? 'snow' : 'permafrost'), 5);
  b.box(-13, 1, -12, 13, 15, 12, (x, y, z) => (hypot(x, z * 1.1) <= 13 ? null : undefined));
  b.box(-13, 0, -12, 13, 0, 12, (x, y, z) => (hypot(x, z * 1.1) <= 13 ? (b.rnd(x, 0, z) < 0.12 ? 'ice' : 'snow') : undefined));
  tent(set, -7, 4, 'container', 'cloth_white');
  tent(set, 2, 6, 'cloth_red', 'cloth_white');
  // Einrichtung der Zelte
  set(-8, 1, 7, 'table');
  set(-7, 1, 7, 'screen');
  set(-6, 1, 7, 'crate');
  set(1, 1, 9, 'treasure');
  set(2, 1, 9, 'crate');
  set(3, 1, 8, 'slab_planks');
  set(3, 1, 7, 'slab_planks');
  // Bohrgestell mit Eiskernen
  const X = 8,
    Z = -3;
  for (const [i, k] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) for (let y = 1; y <= 8; y++) set(X + round(i * (1 - y / 9)), y, Z + round(k * (1 - y / 9)), y % 4 ? 'fence_metal' : 'steel_dark');
  for (let y = -3; y <= 9; y++) set(X, y, Z, y > 0 ? 'pipe_48' : 'blueice');
  set(X, 5, Z, 'container');
  set(X, 9, Z, 'steel_dark');
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3 - i; k++) for (let w = 0; w < 3; w++) set(X - 1 + w, 1 + i, Z - 6 + k + (i >> 1), w === 1 ? 'blueice' : 'ice');
  // Funkmast
  for (let y = 1; y <= 13; y++) set(-10, y, -3, y % 3 ? 'fence_metal' : 'steel_dark');
  set(-10, 14, -3, 'glass_red');
  b.site.beacon = b.world(m * -10 + 0.5, 14.5, -2.5);
  // Feuerstelle, Vorräte, Fahne
  for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(-1 + i, 1, -5 + k, 'cobble');
  set(-1, 1, -5, 'dark_oak_log');
  for (const [x, z] of [[-3, -7], [1, -7], [2, -4]]) set(x, 1, z, 'crate');
  for (const [x, y, z, k] of [[-11, 1, 1, 'barrel'], [-11, 1, 2, 'barrel'], [6, 1, 3, 'barrel'], [7, 1, 3, 'barrel'], [6, 2, 3, 'crate']]) set(x, y, z, k);
  for (let y = 1; y <= 5; y++) set(4, y, -8, 'fence_metal');
  for (let i = 1; i <= 3; i++) for (let y = 4; y <= 5; y++) set(4 + i, y, -8, i === 2 ? 'cloth_white' : 'cloth_red');
  b.site.smoke = b.world(m * -1 + 0.5, 1.6, -4.5);
  b.site.lamps = [{ ...b.world(m * -7 + 0.5, 2.6, 4.5), range: 11 }, { ...b.world(m * 2 + 0.5, 2.6, 6.5), range: 11 }];
  b.site.resident = { ...b.world(m * -2 + 0.5, 1, -2.5), yaw: PI, type: 'researcher' };
}

/** Hütte eines Eisfischers auf einem zugefrorenen Teich, daneben sein Angelloch */
function fisher(b, r) {
  const m = r(1) < 0.5 ? 1 : -1,
    set = (x, y, z, k) => b.set(m * x, y, z, k);
  const R = (x, z) => hypot(x, z) + (b.rnd(x >> 1, 0, z >> 1, 1) - 0.5) * 1.4;
  b.base((x, z) => hypot(x, z) <= 11, 11, (x, y) => (y >= -1 ? 'snow' : 'permafrost'), 5);
  for (let x = -11; x <= 11; x++)
    for (let z = -11; z <= 11; z++) {
      if (hypot(x, z) > 11) continue;
      b.box(x, 1, z, x, 9, z, null);
      const d = R(x, z);
      b.set(x, 0, z, d < 9 ? iceAt(b, x, 0, z) : 'snow');
      b.set(x, -1, z, d < 9 ? 'ice' : 'snow');
    }
  // Hütte auf Kufen
  const X = -3,
    Z = 3;
  for (const q of [-3, 3]) for (let l = -4; l <= 4; l++) set(X + q, 1, Z + l, 'dark_oak_log');
  for (let x = -3; x <= 3; x++)
    for (let z = -3; z <= 3; z++) {
      set(X + x, 1, Z + z, abs(x) === 3 ? 'dark_oak_log' : 'planks_dark');
      const ex = abs(x) === 3,
        ez = abs(z) === 3;
      for (let y = 2; y <= 4; y++) {
        const door = z === -3 && x === 0 && y <= 3,
          win = y === 3 && ((ex && z === 0) || (ez && abs(x) === 2 && z < 0));
        set(X + x, y, Z + z, (ex || ez) && !door ? (win ? 'glass_yellow' : ex && ez ? 'dark_oak_log' : 'planks') : null);
      }
    }
  for (let k = 0; k <= 4; k++) for (let l = -4; l <= 4; l++) for (const s of [-1, 1]) set(X + s * (4 - k), 5 + (k >> 1), Z + l, b.rnd(k, 0, l, 6) < 0.75 ? 'snow' : 'planks_dark');
  for (const z of [-3, 3]) for (let x = -2; x <= 2; x++) set(X + x, 5, Z + z, 'planks');
  for (let x = -1; x <= 1; x++) for (const z of [-3, 3]) set(X + x, 6, Z + z, 'planks');
  set(X, 1, Z - 4, 'stairs_planks_n');
  // Ofen mit Rohr, Kiste, Bank
  set(X + 2, 2, Z + 2, 'cobble');
  for (let y = 3; y <= 8; y++) set(X + 2, y, Z + 2, y < 5 ? 'pipe_48' : 'cobble');
  set(X - 2, 2, Z + 2, 'treasure');
  set(X - 2, 2, Z, 'barrel');
  set(X - 2, 2, Z + 1, 'crate');
  b.site.smoke = b.world(m * (X + 2) + 0.5, 9, Z + 2.5);
  // Angelloch: Wasser, von Eis eingefasst
  for (let x = 4; x <= 5; x++)
    for (let z = -4; z <= -3; z++) {
      for (let y = -3; y <= -2; y++) for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) if (b.get(m * (x + i), y, z + k) !== 35) set(x + i, y, z + k, 'ice');
    }
  for (let x = 4; x <= 5; x++) for (let z = -4; z <= -3; z++) for (let y = -2; y <= 0; y++) set(x, y, z, 'water');
  set(3, 1, -5, 'crate');
  set(6, 1, -2, 'barrel');
  // Trockengestell für Fische
  for (const x of [2, 6]) for (let y = 1; y <= 3; y++) set(x, y, 5, 'fence_planks_dark');
  for (let x = 2; x <= 6; x++) set(x, 4, 5, 'dark_oak_log');
  for (const x of [3, 5]) set(x, 3, 5, 'fence_planks');
  b.site.lamps = [{ ...b.world(m * X + 0.5, 3.6, Z + 0.5), range: 11 }];
  b.site.resident = { ...b.world(m * 2 + 0.5, 1, -2.5), yaw: m > 0 ? PI * 0.6 : -PI * 0.6, type: 'fisher' };
}

/** Verschneiter Boden, keine Tundra */
const on = (biome) => biome.id !== 'frozen_tundra';

export const GLACIUS_SITES = {
  large: [{ kind: 'station', name: 'Station unter dem Eis', r: 24, slope: 3, high: 27, on, info: stationInfo, build: station }],
  medium: [
    { kind: 'lab', name: 'Forscherlager', r: 13, slope: 3, high: 15, on, build: lab },
    { kind: 'ship', name: 'Eingefrorenes Schiff', r: 19, slope: 4, high: 19, low: true, on, build: ship },
    { kind: 'fisher', name: 'Hütte des Eisfischers', r: 11, slope: 3, high: 10, low: true, on, build: fisher },
  ],
  small: [
    { kind: 'arch', name: 'Eisbogen', r: 10, slope: 5, high: 12, build: arch },
    { kind: 'grotto', name: 'Blaue Eishöhle', r: 9, slope: 3, high: 8, on, build: grotto },
    { kind: 'flags', name: 'Fahnenreihe', r: 20, slope: 7, high: 8, on, build: flags },
  ],
};
