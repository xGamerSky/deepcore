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
