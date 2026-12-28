/** Vulkantempel auf Ignis: drei Entwürfe (A Feuerpyramide, B Säulenring im Lavasee, C Tor im Vulkan) */
const abs = Math.abs;

/** Dunkles Mauerwerk mit einzelnen glühenden Steinen */
const wall = (b, hot = 0.05) => (x, y, z) => {
  const r = b.rnd(x, y, z, 1);
  return r < hot ? 'glowrock' : r < 0.2 ? 'obsidian' : 'basalt';
};

/** Feuerschale: Becken aus Obsidian, darin Lava */
function bowl(b, x, y, z) {
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) b.set(x + i, y, z + j, 'obsidian');
  for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) b.set(x + i, y + 1, z + j, i && j ? 'magmarock' : 'obsidian');
  b.set(x, y + 1, z, 'lava');
}

function pillar(b, x, y0, z, h, cap = true) {
  for (let y = y0; y < y0 + h; y++) for (const i of [0, 1]) for (const j of [0, 1]) b.set(x + i, y, z + j, y === y0 || (cap && y === y0 + h - 1) ? 'granitebrick' : (y - y0) % 4 === 2 ? 'glowrock' : 'basalt');
}

/** A – Feuerpyramide: Stufenbau, Lava fließt an drei Seiten herab, Tor zwischen zwei Treppen, Schrein obenauf */
export function pyramid(b) {
  const R = 21,
    w = wall(b);
  b.base((x, z) => abs(x) <= R + 1 && abs(z) <= R + 1, R + 1, 'basalt');
  b.box(-R - 1, 1, -R - 5, R + 1, 30, R + 1, null);
  b.box(-R - 1, 0, -R - 1, R + 1, 0, R + 1, (x, y, z) => (b.rnd(x, y, z) < 0.25 ? 'granitebrick' : 'basalt'));
  // Stufen: je 3 hoch und 3 zurückgesetzt
  for (let y = 1; y <= 15; y++) {
    const tier = Math.floor((y - 1) / 3),
      h = R - 1 - tier * 3,
      rim = (y - 1) % 3 === 2;
    b.box(-h, y, -h, h, y, h, (x, yy, z) => {
      const edge = Math.max(abs(x), abs(z)) === h;
      if (rim && edge) return (abs(x) + abs(z)) % 4 === 0 ? 'magmarock' : 'granitebrick';
      return w(x, yy, z);
    });
    if (rim && tier < 4) for (const i of [-h, h]) for (const j of [-h, h]) (b.set(i, y + 1, j, 'obsidian'), b.set(i, y + 2, j, 'magmarock'));
  }
  // Treppen links und rechts vom Tor
  for (let i = 0; i < 15; i++)
    for (const s of [-1, 1])
      for (let k = 5; k <= 9; k++) {
        const z = -R + 1 - 1 + i,
          y = i + 1;
        const side = k === 5 || k === 9;
        for (let yy = 1; yy <= y; yy++) b.set(s * k, yy, z, yy === y && !side ? 'granitebrick' : 'basalt');
        for (let yy = y + 1; yy <= y + 4; yy++) b.set(s * k, yy, z, null);
        if (side) b.set(s * k, y + 1, z, i % 5 === 0 ? 'magmarock' : 'obsidian');
      }
  // Lavarinnen an den anderen drei Seiten
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1]])
    for (let i = 0; i <= 15; i++) {
      const d = R - i,
        y = i;
      for (let k = -3; k <= 3; k++) {
        const x = dx * d + dz * k,
          z = dz * d + dx * k;
        const rim = abs(k) >= 2;
        for (let yy = 1; yy < y; yy++) b.set(x, yy, z, 'basalt');
        b.set(x, y, z, rim ? 'obsidian' : 'lava');
        if (y) b.set(x, y - 1, z, 'basalt');
        for (let yy = y + 1; yy <= y + 3; yy++) b.set(x, yy, z, null);
        if (rim) b.set(x, y + 1, z, abs(k) === 2 ? 'obsidian' : i % 4 === 1 ? 'magmarock' : 'basalt');
      }
    }
  // unten ein Becken, das die Lava auffängt
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1]]) for (let k = -3; k <= 3; k++) (b.set(dx * (R + 1) + dz * k, 0, dz * (R + 1) + dx * k, 'obsidian'), b.set(dx * (R + 1) + dz * k, 1, dz * (R + 1) + dx * k, 'obsidian'));
  // Plattform mit Schrein und Lavabecken, aus dem die Rinnen gespeist werden
  const gully = (x, z) => (abs(x) > 6 && abs(z) <= 3) || (z > 6 && abs(x) <= 3); // dort kommen die Rinnen an
  b.box(-8, 15, -8, 8, 15, 8, (x, y, z) => (gully(x, z) ? undefined : abs(x) <= 1 && (z >= -2 || abs(x) + abs(z) <= 2) && z > -3 ? 'lava' : abs(z) <= 1 ? 'lava' : b.rnd(x, y, z) < 0.3 ? 'granitebrick' : 'obsidian'));
  b.box(-8, 14, -8, 8, 14, 8, (x, y, z) => (gully(x, z) ? undefined : 'basalt'));
  b.box(-2, 15, -2, 2, 16, 2, 'obsidian');
  b.box(-1, 17, -1, 1, 17, 1, 'magmarock');
  for (const i of [-6, 5]) for (const j of [-6, 5]) pillar(b, i, 16, j, 7);
  b.box(-7, 23, -7, 7, 23, 7, (x, y, z) => (abs(x) <= 2 && abs(z) <= 2 ? null : Math.max(abs(x), abs(z)) === 7 ? 'granitebrick' : 'basalt'));
  b.box(-5, 24, -5, 5, 24, 5, (x, y, z) => (abs(x) <= 2 && abs(z) <= 2 ? null : 'obsidian'));
  for (const i of [-7, 7]) for (const j of [-7, 7]) (b.set(i, 24, j, 'magmarock'), b.set(i, 25, j, 'glass_yellow'));
  // Tor und Gang
  b.box(-4, 1, -R - 1, 4, 9, -R + 4, (x, y, z) => (abs(x) === 4 || y >= 8 ? (y === 9 && x % 2 ? undefined : 'obsidian') : abs(x) === 3 || y === 7 ? 'granitebrick' : abs(x) === 2 || y === 6 ? 'magmarock' : null));
  b.box(-1, 1, -R - 1, 1, 5, -9, null);
  b.box(-1, 0, -R - 1, 1, 0, -9, 'granitebrick');
  for (let z = -R + 7; z < -9; z += 4) for (const x of [-2, 2]) b.set(x, 3, z, 'glowrock');
  hall(b, 9);
  for (const s of [-1, 1]) bowl(b, s * 3, 1, -R - 3), b.fill(s * 3, 0, -R - 3, 'basalt');
}

/** Innenraum: Säulen, Lava in den Ecken, Podest mit Truhen */
function hall(b, h) {
  b.box(-h, 0, -h, h, 0, h, (x, y, z) => ((x + z) % 2 ? 'basalt' : 'granitebrick'));
  b.box(-h, 1, -h, h, 8, h, null);
  b.box(-h, -1, -h, h, -1, h, 'basalt');
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      pillar(b, i * 5 - (i < 0 ? 1 : 0), 1, j * 5 - (j < 0 ? 1 : 0), 8);
      b.box(Math.min(i * (h - 2), i * h), 0, Math.min(j * (h - 2), j * h), Math.max(i * (h - 2), i * h), 0, Math.max(j * (h - 2), j * h), 'lava');
    }
  b.box(-2, 1, 1, 2, 1, 6, 'obsidian');
  b.box(-1, 2, 3, 1, 2, 5, 'granitebrick');
  b.set(0, 3, 4, 'treasure');
  for (const x of [-2, 2]) (b.set(x, 2, 6, 'treasure'), b.set(x, 2, 1, 'magmarock'));
  b.site.hoard = b.world(0, 3, 4);
}

/** B – Säulenring: runde Insel im Lavasee, vier Brücken, halb zerfallener Ring aus hohen Säulen */
export function ring(b) {
  const d = (x, z) => Math.hypot(x, z);
  const R = 22;
  b.base((x, z) => d(x, z) <= R + 0.5, R + 1, 'basalt');
  b.box(-R - 1, 1, -R - 1, R + 1, 26, R + 1, (x, y, z) => (d(x, z) <= R + 0.5 ? null : undefined));
  const bridge = (x, z) => abs(x) <= 2 || abs(z) <= 2;
  for (let z = -R; z <= R; z++)
    for (let x = -R; x <= R; x++) {
      const r = d(x, z);
      if (r > R + 0.5) continue;
      const moat = r > 13.5 && r < 18.5;
      if (moat) {
        b.set(x, -3, z, 'basalt');
        b.set(x, -2, z, 'lava');
        b.set(x, -1, z, 'lava');
        b.set(x, 0, z, null);
        if (bridge(x, z)) (b.set(x, 0, z, 'granitebrick'), (abs(x) === 2 && abs(z) > 2) || (abs(z) === 2 && abs(x) > 2) ? b.set(x, 1, z, 'obsidian') : 0);
      } else {
        for (const y of [-2, -1]) b.set(x, y, z, 'basalt');
        b.set(x, 0, z, r > 18.5 ? (b.rnd(x, 0, z) < 0.3 ? 'obsidian' : 'basalt') : (Math.round(r) % 4 === 0 ? 'granitebrick' : b.rnd(x, 0, z) < 0.06 ? 'glowrock' : 'basalt'));
      }
      if (r > R - 1 && !bridge(x, z)) b.set(x, 1, z, b.rnd(x, 1, z) < 0.35 ? null : 'obsidian');
    }
  // hohe Säulen auf der Insel, manche abgebrochen
  const N = 12,
    tall = [];
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI * 2,
      x = Math.round(Math.cos(a) * 11 - 0.5),
      z = Math.round(Math.sin(a) * 11 - 0.5);
    const full = b.rnd(i, 0, 0, 7) > 0.3;
    const h = full ? 13 : 4 + Math.floor(b.rnd(i, 0, 0, 8) * 5);
    pillar(b, x, 1, z, h, full);
    tall.push(full);
    if (!full) for (let k = 0; k < 4; k++) b.set(Math.round(x * 0.72) + (k & 1), 1, Math.round(z * 0.72) + (k >> 1), 'basalt');
  }
  // Ringbalken dort, wo beide Säulen stehen
  for (let z = -14; z <= 14; z++)
    for (let x = -14; x <= 14; x++) {
      const r = d(x, z);
      if (r < 9.6 || r > 12.6) continue;
      const i = Math.floor((((Math.atan2(z, x) + Math.PI * 2) / (Math.PI * 2)) * N - 0.5 + N) % N);
      if (!tall[i] || !tall[(i + 1) % N]) continue;
      b.set(x, 14, z, r > 11.6 || r < 10.5 ? 'granitebrick' : 'basalt');
      if (r > 10.4 && r < 11.8) b.set(x, 15, z, (x + z) % 3 === 0 ? 'magmarock' : 'obsidian');
    }
  // Mitte: Stufenpodest mit riesiger Flamme aus Glas
  for (let k = 0; k < 3; k++) for (let z = -6 + k; z <= 6 - k; z++) for (let x = -6 + k; x <= 6 - k; x++) if (d(x, z) <= 6.4 - k) b.set(x, 1 + k, z, d(x, z) > 5.4 - k ? 'granitebrick' : 'obsidian');
  for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) if (d(x, z) < 2.5) b.set(x, 3, z, 'lava');
  for (let y = 4; y <= 13; y++) {
    const w = (y < 7 ? 1.6 : 2.1 - (y - 7) * 0.32) + 0.2,
      ox = Math.sin(y * 0.9) * 0.7,
      oz = Math.cos(y * 1.1) * 0.6;
    for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) {
      const r = Math.hypot(x - ox, z - oz);
      if (r < w) b.set(x, y, z, r < w * 0.55 || y < 6 ? 'glass_yellow' : 'glass_red');
    }
  }
  for (const [x, z] of [[5, 5], [-5, 5], [5, -5], [-5, -5]]) (b.set(x, 1, z, 'obsidian'), b.set(x, 2, z, 'magmarock'));
  // Obelisken an den Brückenköpfen
  for (const [x, z] of [[4, 20], [-4, 20], [4, -20], [-4, -20], [20, 4], [20, -4], [-20, 4], [-20, -4]]) {
    for (let y = 1; y <= 5; y++) b.set(x, y, z, y === 4 ? 'magmarock' : 'obsidian');
    b.set(x, 6, z, 'glass_yellow');
  }
  // Kammer unter der Insel, Abstieg über eine Treppe
  b.box(-6, -9, -6, 6, -4, 6, (x, y, z) => (Math.max(abs(x), abs(z)) === 6 || y === -9 || y === -4 ? wall(b, 0.12)(x, y, z) : null));
  for (let i = 0; i <= 8; i++) for (const x of [7, 8]) {
    b.box(x, -i, -7 + i, x, -i + 3 > 0 ? 3 : -i + 3, -7 + i, null);
    b.set(x, -i, -7 + i, 'granitebrick');
  }
  // Durchgang zur Kammer; die unterste Stufe bleibt stehen, sonst kommt man nicht mehr hinauf
  b.box(6, -8, 1, 8, -5, 3, (x, y, z) => (x > 6 && y === -8 && z === 1 ? 'granitebrick' : null));
  b.box(6, -9, 1, 8, -9, 3, 'granitebrick');
  b.box(9, -9, -7, 9, -1, 3, 'basalt');
  b.box(7, -9, 4, 8, -5, 4, 'basalt');
  b.set(0, -8, 0, 'granitebrick');
  b.set(0, -7, 0, 'treasure');
  for (const [x, z] of [[-4, -4], [-4, 4]]) (b.set(x, -8, z, 'treasure'), b.set(x + 1, -8, z, 'magmarock'));
  b.site.hoard = b.world(0, -7, 0);
}

/** C – Tor im Vulkan: künstlicher Feuerberg mit Krater, Lavaströmen und einer großen Tempelfront */
export function volcano(b) {
  const R = 23;
  const height = (x, z) => {
    const r = Math.hypot(x, z) + (b.rnd(x >> 2, 0, z >> 2, 5) - 0.5) * 2.4 + Math.sin(Math.atan2(z, x) * 7) * 0.9;
    return r > R ? 0 : r < 5 ? 21 : Math.round(Math.pow(1 - (r - 5) / (R - 5), 1.25) * 23);
  };
  const front = -13; // Ebene der Tempelfront
  b.base((x, z) => Math.hypot(x, z) <= R + 1, R + 1, 'basalt');
  const vein = (x, z) => {
    const a = Math.atan2(z, x),
      r = Math.hypot(x, z);
    return [-0.42, 0.7, 1.9, 3.3, -2.72].some((v) => abs(Math.atan2(Math.sin(a - v - Math.sin(r * 0.45 + v * 5) * 0.07), Math.cos(a - v - Math.sin(r * 0.45 + v * 5) * 0.07))) * r < 1.1) && r > 5;
  };
  for (let z = -R; z <= R; z++)
    for (let x = -R; x <= R; x++) {
      const r = Math.hypot(x, z);
      if (r > R) continue;
      const h = height(x, z);
      if (z < front && abs(x) <= 13) {
        // Vorplatz
        b.set(x, 0, z, (x + z) % 2 ? 'basalt' : 'granitebrick');
        for (let y = 1; y <= 22; y++) b.set(x, y, z, null);
        continue;
      }
      for (let y = 1; y <= h; y++) {
        const n = b.rnd(x, y, z, 2);
        b.set(x, y, z, r < 7 && y > 15 ? (n < 0.5 ? 'magmarock' : 'obsidian') : n < 0.12 ? 'scoria' : n < 0.17 ? 'glowrock' : n < 0.4 ? 'obsidian' : 'basalt');
      }
      for (let y = h + 1; y <= 24; y++) b.set(x, y, z, null);
      if (r < 3.6) for (let y = 17; y <= 22; y++) b.set(x, y, z, y <= 19 ? 'lava' : null);
    }
  // Lavaströme in Rinnen
  for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) if (vein(x, z) && (z > front + 2 || abs(x) > 14)) {
    const h = height(x, z);
    if (h < 1) continue;
    b.set(x, h, z, 'lava');
    b.set(x, h - 1, z, 'basalt');
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!vein(x + i, z + j) && height(x + i, z + j) < h) for (let y = Math.max(1, height(x + i, z + j)); y <= h; y++) b.set(x + i, y, z + j, 'obsidian');
  }
  // Tempelfront: Stufen, sechs Säulen, Gebälk, Giebel
  for (let k = 0; k < 3; k++) b.box(-12 + k, 1, front - 4 + k, 12 - k, 1 + k, front, 'granitebrick');
  b.box(-11, 4, front, 11, 14, front, wall(b, 0.04));
  b.box(-10, 4, front - 2, 10, 13, front - 1, null);
  for (const x of [-10, -7, -4, 3, 6, 9]) pillar(b, x, 4, front - 2, 9);
  b.box(-11, 13, front - 2, 11, 14, front, (x, y) => (y === 13 ? 'granitebrick' : x % 3 === 0 ? 'magmarock' : 'obsidian'));
  for (let k = 0; k <= 5; k++) b.box(-11 + k * 2, 15 + k, front - 2, 11 - k * 2, 15 + k, front, (x) => (abs(x) >= 10 - k * 2 ? 'granitebrick' : k === 1 && abs(x) <= 1 ? 'glass_yellow' : 'basalt'));
  // Tor
  b.box(-3, 4, front, 3, 11, front, (x, y) => (abs(x) === 3 || y === 11 ? 'magmarock' : null));
  b.box(-2, 3, front, 2, 3, 4, 'granitebrick');
  b.box(-2, 4, front + 1, 2, 9, -9, null);
  for (const s of [-1, 1]) {
    bowl(b, s * 11, 1, front - 7);
    for (let y = 1; y <= 3; y++) b.set(s * 6, y, front - 5, 'obsidian');
    b.set(s * 6, 4, front - 5, 'glass_yellow');
  }
  // Halle mit Lavasäule in der Mitte
  b.box(-9, 3, -8, 9, 12, 9, (x, y, z) => (Math.hypot(x, z) > 10.5 ? undefined : y === 3 ? ((x + z) % 2 ? 'basalt' : 'granitebrick') : y === 12 ? 'obsidian' : null));
  b.box(-9, 2, -8, 9, 2, 9, 'basalt');
  for (const [x, z] of [[-6, -4], [5, -4], [-6, 4], [5, 4]]) pillar(b, x, 4, z, 8);
  for (let y = 4; y <= 17; y++) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) b.set(x, y, z, x || z ? (y > 11 || (x && z) ? 'obsidian' : y % 3 ? 'glowrock' : 'magmarock') : 'lava');
  b.box(-2, 4, 6, 2, 4, 8, 'obsidian');
  b.set(0, 5, 7, 'treasure');
  for (const x of [-2, 2]) (b.set(x, 5, 7, 'treasure'), b.set(x, 5, 8, 'magmarock'));
  b.site.hoard = b.world(0, 5, 7);
  b.seal('obsidian');
}
