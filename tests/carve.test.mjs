/** Gegenstände in der Hand: der geschnittene Körper ist geschlossen, glatt begrenzt und ohne schwarzen Rand */
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare, carve } from '../src/player/Carve.js';

const P = 64;
/** Bild aus einer Regel: (x, y) → [r, g, b, a] */
function picture(rule) {
  const d = new Uint8ClampedArray(P * P * 4);
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) d.set(rule(x, y), (y * P + x) * 4);
  return d;
}
const ring = (x, y) => Math.hypot(x - 32, y - 32);

for (const [name, rule] of [
  ['Scheibe', (x, y) => (ring(x, y) < 20 ? [200, 80, 40, 255] : [0, 0, 0, 0])],
  ['Ring mit Loch', (x, y) => (ring(x, y) < 24 && ring(x, y) > 12 ? [200, 80, 40, 255] : [0, 0, 0, 0])],
  ['bis an den Bildrand', (x) => (x < 30 ? [200, 80, 40, 255] : [0, 0, 0, 0])],
  ['schräge Klinge', (x, y) => (Math.abs(x - y) < 5 ? [200, 80, 40, 255] : [0, 0, 0, 0])],
])
  for (const step of [1, 2])
    test(`${name} (Raster ${step}): rundum geschlossen`, () => {
      const { pos, uv, idx } = carve(prepare(picture(rule), P), { height: 1, thick: 0.05, round: 6, step });
      assert.ok(idx.length > 100);
      assert.ok([...pos, ...uv].every(Number.isFinite));
      const at = (i) => [0, 1, 2].map((k) => Math.round(pos[i * 3 + k] * 1e5)).join();
      const edges = new Map();
      for (let i = 0; i < idx.length; i += 3) {
        const t = [at(idx[i]), at(idx[i + 1]), at(idx[i + 2])];
        if (new Set(t).size < 3) continue;
        for (let k = 0; k < 3; k++) {
          const a = t[k],
            b = t[(k + 1) % 3];
          edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) || 0) + 1);
        }
      }
      // jede Kante hat genau ihr Gegenstück: kein Loch, keine verdrehte Fläche
      const open = [...edges].filter(([e, n]) => edges.get(e.split('|').reverse().join('|')) !== n);
      assert.equal(open.length, 0);
    });

test('Die schwarze Comic-Kontur wird abgeschält, dunkle Teile im Inneren bleiben', () => {
  const s = prepare(picture((x, y) => (ring(x, y) < 6 ? [10, 10, 10, 255] : ring(x, y) < 20 ? [200, 80, 40, 255] : ring(x, y) < 24 ? [5, 5, 5, 255] : [0, 0, 0, 0])), P, { peel: 9 });
  assert.ok(s.bottom - s.top < 43 && s.bottom - s.top > 35, `Höhe ${s.bottom - s.top}`);
  const px = (x, y) => [...s.rgb.slice((y * P + x) * 4, (y * P + x) * 4 + 3)];
  assert.ok(px(32, 32)[0] < 40, 'der dunkle Kern ist noch da');
  assert.ok(px(32, 32 - 23)[0] > 150, 'am Rand steht die Farbe von innen');
});
