/**
 * Deterministisches Value-Noise.
 *
 * Wichtig für Multiplayer: Alle Spieler erzeugen das Terrain lokal aus dem Seed.
 * Damit das auf allen Rechnern bitgenau gleich ist, werden nur Integer-Hashing
 * (Math.imul) und Grundrechenarten benutzt – keine Math.sin/exp o. Ä., deren
 * letzte Bits sich zwischen JS-Engines unterscheiden könnten.
 */

/** Ganzzahl-Hash -> [0, 1) */
export function hash3(x, y, z, seed) {
  let h = seed | 0;
  h = Math.imul(h ^ (x | 0), 0x27d4eb2d);
  h = Math.imul(h ^ (y | 0), 0x165667b1);
  h = Math.imul(h ^ (z | 0), 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade = (t) => t * t * (3 - 2 * t);

/** 3D Value-Noise in [0,1) */
export function noise3(x, y, z, seed) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    zi = Math.floor(z);
  const tx = fade(x - xi),
    ty = fade(y - yi),
    tz = fade(z - zi);
  const c000 = hash3(xi, yi, zi, seed),
    c100 = hash3(xi + 1, yi, zi, seed),
    c010 = hash3(xi, yi + 1, zi, seed),
    c110 = hash3(xi + 1, yi + 1, zi, seed),
    c001 = hash3(xi, yi, zi + 1, seed),
    c101 = hash3(xi + 1, yi, zi + 1, seed),
    c011 = hash3(xi, yi + 1, zi + 1, seed),
    c111 = hash3(xi + 1, yi + 1, zi + 1, seed);
  const x00 = c000 + (c100 - c000) * tx,
    x10 = c010 + (c110 - c010) * tx,
    x01 = c001 + (c101 - c001) * tx,
    x11 = c011 + (c111 - c011) * tx;
  const y0 = x00 + (x10 - x00) * ty,
    y1 = x01 + (x11 - x01) * ty;
  return y0 + (y1 - y0) * tz;
}

/** 2D Value-Noise in [0,1) */
export function noise2(x, z, seed) {
  return noise3(x, 0, z, seed);
}

/** Fraktales 2D-Noise (2 Oktaven) */
export function fbm2(x, z, seed) {
  return (noise2(x, z, seed) * 2 + noise2(x * 2.03, z * 2.03, seed + 17)) / 3;
}

/** Seed aus beliebigem String/Zahl ableiten */
export function seedFrom(value) {
  const s = String(value);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}
