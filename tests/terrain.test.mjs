/**
 * Bestehende Welten dürfen sich nie ändern: Für jede Gelände-Generation und jeden Planeten liegt ein Fingerabdruck
 * in terrain.json. Neues Gelände bekommt eine neue Generation; nur dann mit „npm run test:terrain“ ergänzen.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { TerrainGenerator } from '../src/world/TerrainGenerator.js';

const FILE = new URL('./terrain.json', import.meta.url);
const WRITE = process.env.TERRAIN_WRITE === '1';
const known = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const GENS = [1, 2, 3, 4, 5, 6, 7, 8];

for (const planet of ['terra', 'ignis', 'glacius', 'nexaris'])
  test(`Gelände unverändert: ${planet}`, () => {
    for (const gen of GENS) {
      const g = new TerrainGenerator('99', planet, { gen, legacy: gen < 2 });
      const h = createHash('md5');
      for (let i = 0; i < 18; i++) h.update(Buffer.from(Uint16Array.from(g.generateChunk(((i * 37) % 120) - 60, [-1, 0, 1][i % 3], ((i * 53) % 120) - 60)).buffer));
      const key = `${planet}/${gen}`,
        sum = h.digest('hex');
      if (WRITE && !known[key]) known[key] = sum;
      assert.equal(sum, known[key], `Generation ${gen} auf ${planet} sieht anders aus als bisher`);
    }
    if (WRITE) writeFileSync(FILE, JSON.stringify(known, null, 1) + '\n');
  });

test('Rauschen: die schnelle Rechnung liefert bitgenau dasselbe wie die einfache', async () => {
  const { hash3, noise3 } = await import('../src/world/Noise.js');
  // die ursprüngliche Schreibweise als Maßstab; ändert sich hier etwas, sehen alle Welten anders aus
  const hash = (x, y, z, seed) => {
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
  };
  const fade = (t) => t * t * (3 - 2 * t),
    lerp = (a, b, t) => a + (b - a) * t;
  const plain = (x, y, z, s) => {
    const [i, j, k] = [x, y, z].map(Math.floor),
      [u, v, w] = [fade(x - i), fade(y - j), fade(z - k)],
      row = (b, c) => lerp(hash(i, b, c, s), hash(i + 1, b, c, s), u);
    return lerp(lerp(row(j, k), row(j + 1, k), v), lerp(row(j, k + 1), row(j + 1, k + 1), v), w);
  };
  const r = (n, k) => (hash(n, k, 5, 77) - 0.5) * 2;
  for (let n = 0; n < 60000; n++) {
    const far = [3, 400, 3e4, 3e9][n % 4],
      p = [r(n, 1) * far, r(n, 2) * far, n % 5 ? r(n, 3) * far : 0, Math.floor(r(n, 4) * 4e9)];
    if (n % 7 === 0) p[0] = Math.floor(p[0]); // genau auf der Ecke
    assert.ok(Object.is(noise3(...p), plain(...p)), 'noise3 ' + p);
    assert.ok(Object.is(hash3(...p), hash(...p)), 'hash3 ' + p);
  }
});
