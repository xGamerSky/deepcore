/**
 * Deterministisches Value-Noise.
 *
 * Wichtig für Multiplayer: Alle Spieler erzeugen das Terrain lokal aus dem Seed.
 * Damit das auf allen Rechnern bitgenau gleich ist, werden nur Integer-Hashing
 * (Math.imul) und Grundrechenarten benutzt – keine Math.sin/exp o. Ä., deren
 * letzte Bits sich zwischen JS-Engines unterscheiden könnten.
 */

// Als vorzeichenbehaftete 32-Bit-Zahlen geschrieben: Damit rechnet JavaScript ohne Umweg über Kommazahlen
const { imul, floor } = Math,
  KX = 0x27d4eb2d,
  KY = 0x165667b1,
  KZ = 0x9e3779b1 | 0,
  M1 = 0x85ebca6b | 0,
  M2 = 0xc2b2ae35 | 0;

/** letzter Schritt des Hashs: gut durchmischen -> [0, 1) */
function mix(h) {
  h ^= h >>> 15;
  h = imul(h, M1);
  h ^= h >>> 13;
  h = imul(h, M2);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ganzzahl-Hash -> [0, 1) */
export function hash3(x, y, z, seed) {
  return mix(imul(imul(imul((seed | 0) ^ (x | 0), KX) ^ (y | 0), KY) ^ (z | 0), KZ));
}

/**
 * 3D Value-Noise in [0,1): hash3 an den 8 Ecken der Zelle, dazwischen weich gemischt.
 * Braucht mehr als die Hälfte der Zeit beim Geländebau. Darum werden die gemeinsamen Zwischenschritte der Ecken nur einmal
 * gerechnet; das Ergebnis muss bitgenau dem von hash3 entsprechen (tests/terrain.test.mjs), sonst verändern sich Welten.
 */
export function noise3(x, y, z, seed) {
  const fx = floor(x),
    fy = floor(y),
    fz = floor(z),
    s = seed | 0,
    x0 = fx | 0,
    y0 = fy | 0,
    z0 = fz | 0,
    y1 = (y0 + 1) | 0,
    z1 = (z0 + 1) | 0;
  let tx = x - fx,
    ty = y - fy,
    tz = z - fz;
  tx = tx * tx * (3 - 2 * tx);
  ty = ty * ty * (3 - 2 * ty);
  tz = tz * tz * (3 - 2 * tz);
  const a = imul(s ^ x0, KX),
    b = imul(s ^ ((x0 + 1) | 0), KX),
    a0 = imul(a ^ y0, KY),
    b0 = imul(b ^ y0, KY),
    a1 = imul(a ^ y1, KY),
    b1 = imul(b ^ y1, KY);
  const c000 = mix(imul(a0 ^ z0, KZ)),
    c100 = mix(imul(b0 ^ z0, KZ)),
    c010 = mix(imul(a1 ^ z0, KZ)),
    c110 = mix(imul(b1 ^ z0, KZ)),
    c001 = mix(imul(a0 ^ z1, KZ)),
    c101 = mix(imul(b0 ^ z1, KZ)),
    c011 = mix(imul(a1 ^ z1, KZ)),
    c111 = mix(imul(b1 ^ z1, KZ));
  const x00 = c000 + (c100 - c000) * tx,
    x10 = c010 + (c110 - c010) * tx,
    x01 = c001 + (c101 - c001) * tx,
    x11 = c011 + (c111 - c011) * tx;
  const v0 = x00 + (x10 - x00) * ty,
    v1 = x01 + (x11 - x01) * ty;
  return v0 + (v1 - v0) * tz;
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
