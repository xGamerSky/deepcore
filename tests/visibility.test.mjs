// Verdeckte Maschinen und Tiere werden ausgeblendet – aber nie etwas, das man sehen kann.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ChunkVisibility, LINKS_OPEN, LINKS_SHUT, chunkLinks } from '../src/world/ChunkVisibility.js';
import { CS, chunkKey } from '../src/world/Chunk.js';
import { OCC, FLUID, FLUID_LEVEL } from '../src/world/BlockRegistry.js';
import { meshPad, PAD_SIZE } from '../src/world/ChunkMesher.js';

const ROCK = OCC.findIndex((v, i) => i > 0 && v);
const R = 3;

/** Zufällige Höhlenwelt: solid(x, y, z), dazu die Durchblicke aller Chunks */
function world(solid, cy0 = -1) {
  const links = new Map(),
    P = CS + 2;
  for (let cx = -R; cx <= R; cx++)
    for (let cy = -2; cy <= 1; cy++)
      for (let cz = -R; cz <= R; cz++) {
        const pad = new Uint16Array(P * P * P);
        for (let y = 0; y < CS; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) if (solid(cx * CS + x, cy * CS + y, cz * CS + z)) pad[1 + x + (z + 1) * P + (y + 1) * P * P] = ROCK;
        links.set(chunkKey(cx, cy, cz), chunkLinks(pad));
      }
  const v = new ChunkVisibility();
  v.compute([0, cy0, 0], R, -2, 1, links);
  return v;
}

// Der Chunk der Kamera gilt immer als offen, deshalb liegt die Höhle eine Ebene tiefer
const cave = (x, y, z) => Math.abs(x - 8) < 5 && Math.abs(z - 8) < 5 && y > -28 && y < -20;

test('Höhle ohne Öffnung: Maschinen und Tiere an der Oberfläche sind verdeckt', () => {
  const v = world((x, y, z) => y < 0 && !cave(x, y, z), -2);
  assert.equal(v.sees(6, -25, 6, 9, -22, 9), true); // in der Höhle
  assert.equal(v.sees(20, 1, 20, 24, 6, 24), false); // Oberfläche
  assert.equal(v.sees(6, 40, 6, 9, 60, 9), false); // hoch oben, außerhalb des Bereichs
  assert.equal(v.sees(200, 1, 0, 204, 6, 4), false); // weit weg
  assert.equal(v.sees(6, -25, 6, 9, 6, 9), true); // ragt von oben bis in die Höhle (Bohrgestänge)
});

test('Höhle mit Schacht nach oben: Oberfläche bleibt sichtbar', () => {
  const v = world((x, y, z) => y < 0 && !cave(x, y, z) && !(x === 8 && z === 8 && y >= -20), -2);
  assert.equal(v.sees(6, 1, 6, 9, 6, 9), true);
  assert.equal(v.sees(6, 40, 6, 9, 60, 9), true);
});

test('ohne Berechnung und bei unbekanntem Gelände gilt alles als sichtbar', () => {
  assert.equal(new ChunkVisibility().sees(0, 0, 0, 1, 1, 1), true);
  const v = new ChunkVisibility();
  v.compute([0, 0, 0], R, -2, 1, new Map());
  assert.equal(v.sees(500, 500, 500, 501, 501, 501), true);
  assert.ok(LINKS_OPEN[0] && !LINKS_SHUT[0]);
});

test('Gegenprobe: Was ein Sichtstrahl erreicht, wird nie ausgeblendet', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let hits = 0,
    hidden = 0;
  for (let n = 0; n < 4; n++) {
    const holes = Array.from({ length: 26 }, () => [(rnd() - 0.5) * 100, rnd() * 60 - 32, (rnd() - 0.5) * 100, 4 + rnd() * 7]);
    holes.push([8, -8, 8, 6]);
    const solid = (x, y, z) => !holes.some(([a, b, c, r]) => (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 < r * r);
    const v = world(solid);
    for (let i = 0; i < 1500; i++) {
      const d = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5],
        l = Math.hypot(...d);
      for (let t = 0; t < 150; t += 0.25) {
        const p = d.map((q, a) => [8.5, -7.5, 8.5][a] + (q / l) * t);
        const b = p.map(Math.floor);
        const inside = Math.abs(b[0] - 0) < R * CS && Math.abs(b[2]) < R * CS && b[1] >= -32 && b[1] < 32;
        if (inside && solid(...b)) break;
        hits++;
        assert.ok(v.sees(p[0] - 0.1, p[1] - 0.1, p[2] - 0.1, p[0] + 0.1, p[1] + 0.1, p[2] + 0.1), `verdeckt gemeldet bei ${p.map((q) => q.toFixed(1))}`);
      }
    }
    for (let i = 0; i < 300; i++) if (!v.sees((rnd() - 0.5) * 90, rnd() * 60 - 31, (rnd() - 0.5) * 90, 0, 0, 0) || !v.has(((rnd() * 7) | 0) - 3, ((rnd() * 4) | 0) - 2, ((rnd() * 7) | 0) - 3)) hidden++;
  }
  assert.ok(hits > 5000 && hidden > 20, `${hits} Strahlpunkte, ${hidden} verdeckt`);
});

test('Wasseroberfläche kennt Ufer (Grün) und Tiefe (Blau)', () => {
  const P = CS + 2,
    WATER = FLUID.findIndex((v, i) => v === 1 && FLUID_LEVEL[i] === 0);
  const pad = new Uint16Array(PAD_SIZE);
  // Becken: Ufer bei x < 4, flach (1 Block) bis x < 9, dahinter tief; Wasserspiegel auf y = 12
  for (let y = 0; y < P; y++)
    for (let z = 0; z < P; z++)
      for (let x = 0; x < P; x++) {
        const wx = x - 1,
          wy = y - 1;
        if (wy > 12) continue;
        pad[x + z * P + y * P * P] = wx < 4 || wy < (wx < 9 ? 12 : 2) ? ROCK : WATER;
      }
  const tiles = new Proxy([], { get: (t, k) => (k === 'rects' ? [{ r: 1, g: 1, b: 1, u: 0, v: 0, du: 1, dv: 1, w: 1, h: 1 }] : [0, 0, 0, null]) });
  const { water } = meshPad(pad, 0, 0, 0, tiles);
  const at = (x) => {
    for (let i = 0; i < water.positions.length / 3; i++) if (water.normals[i * 3 + 1] > 0.5 && water.positions[i * 3] === x) return [water.colors[i * 4 + 1], water.colors[i * 4 + 2]];
  };
  assert.deepEqual(at(4), [1, 0], 'Uferkante');
  assert.deepEqual(at(6), [0, 0], 'flach, ohne Ufer');
  assert.deepEqual(at(12), [0, 1], 'tief');
});
