/** Tiere: bleiben hinter Zäunen und Wänden, auch bei schwacher Bildrate und schnellem Lauf */
import test from 'node:test';
import assert from 'node:assert/strict';
import { AnimalBody } from '../src/world/AnimalBody.js';
import { BLOCK_BY_KEY } from '../src/world/BlockRegistry.js';

const id = (k) => BLOCK_BY_KEY[k].id;
const FENCE = Object.keys(BLOCK_BY_KEY).find((k) => BLOCK_BY_KEY[k].join === 'fence' && BLOCK_BY_KEY[k].drop === k);

/** Ebene Welt (Boden bei y = 0) mit gesetzten Blöcken */
function flat() {
  const m = new Map(),
    k = (x, y, z) => `${x},${y},${z}`;
  const world = {
    gen: { inBounds: () => true },
    hasChunkAt: () => true,
    fluidAt: () => 0,
    getBlock: (x, y, z) => m.get(k(x, y, z)) ?? (y <= 0 ? id('stone') : 0),
  };
  const body = new AnimalBody({ chunks: { world }, env: null, machines: null });
  body.begin();
  return { body, set: (x, y, z, key) => m.set(k(x, y, z), key ? id(key) : 0) };
}
/** Kasten von (0,0) bis (n,n) */
const ring = (w, n, key, h = 1) => {
  for (let i = 0; i <= n; i++) for (const [x, z] of [[i, 0], [i, n], [0, i], [n, i]]) for (let y = 1; y <= h; y++) w.set(x, y, z, key);
};
const SIZES = { klein: { r: 0.35, h: 1, foot: 0.31, wide: 0.41 }, mittel: { r: 0.75, h: 2, foot: 0.52, wide: 0.88 }, gross: { r: 1.4, h: 3, foot: 0.98, wide: 1.65 } };

/** läuft wild in alle Richtungen; liefert die äußerste Stelle */
function rush(w, s, { x = 6, z = 6, steps = 6000, seed = 7 } = {}) {
  const a = { x, y: 1, z, base: 1, vy: 0 };
  let q = seed,
    dir = 0;
  const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const out = { lo: Infinity, hi: -Infinity, way: 0 };
  for (let i = 0; i < steps; i++) {
    if (i % 25 === 0) dir = rnd() * 6.283;
    const dt = [0.016, 0.033, 0.1][i % 3],
      v = [1.2, 4, 28][(i >> 5) % 3];
    if (!a.vy)
      for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
        const nx = a.x + Math.sin(dir + turn) * v * dt,
          nz = a.z + Math.cos(dir + turn) * v * dt,
          to = w.body.step(a, nx, nz, s);
        if (to === null) continue;
        out.way += Math.hypot(nx - a.x, nz - a.z);
        w.body.move(a, nx, nz, to, dt);
        break;
      }
    w.body.settle(a, s, dt);
    out.lo = Math.min(out.lo, a.x, a.z);
    out.hi = Math.max(out.hi, a.x, a.z);
  }
  return out;
}

for (const [name, s] of Object.entries(SIZES)) {
  test(`Zaun hält ein Tier auf (${name}), auch neben einer Erhöhung`, () => {
    const w = flat();
    ring(w, 12, FENCE);
    for (const [x, z] of [[1, 5], [1, 6], [2, 5], [11, 8], [6, 11]]) w.set(x, 1, z, 'stone');
    const r = rush(w, s);
    assert.ok(r.lo > 1 && r.hi < 12, `${r.lo.toFixed(2)} … ${r.hi.toFixed(2)}`);
    assert.ok(r.way > 50, 'es bewegt sich im Gehege');
  });
  test(`Keine Wand wird durchquert (${name})`, () => {
    const w = flat();
    ring(w, 12, 'stone', 3);
    const r = rush(w, s, { seed: 11 });
    assert.ok(r.lo > 1 && r.hi < 12, `${r.lo.toFixed(2)} … ${r.hi.toFixed(2)}`);
    assert.ok(r.way > 50);
  });
}

test('Eingebautes Tier weicht nicht durch die Wand aus', () => {
  const w = flat();
  ring(w, 4, FENCE);
  const a = { x: 1.5, y: 1, z: 1.5, base: 1 };
  w.set(1, 1, 1, 'stone');
  w.body.settle(a, SIZES.klein, 0.05);
  assert.ok(a.x > 1 && a.x < 4 && a.z > 1 && a.z < 4 && !(a.x < 2 && a.z < 2 && a.y < 2), JSON.stringify(a));
});

test('Geschlossene Türen halten auf, offene nicht', () => {
  const w = flat();
  const doors = Object.values(BLOCK_BY_KEY).filter((b) => b.shape === 'door');
  const shut = doors.find((b) => !b.open),
    open = doors.find((b) => b.open);
  w.set(3, 1, 3, shut.key);
  assert.equal(w.body.cell(3, 1, 3), 1);
  w.set(3, 1, 3, open.key);
  assert.equal(w.body.cell(3, 1, 3), 0);
});

test('Schräg vor einer Tür stellt sich ein Tier mittig und kommt durch', () => {
  const w = flat(),
    s = { r: 0.35, h: 1, foot: 0.3 };
  for (let x = 0; x < 12; x++) for (const y of [1, 2]) w.set(x, y, 5, 'stone');
  for (const y of [1, 2]) w.set(6, y, 5, null);
  for (const start of [6.02, 6.5, 6.97]) {
    const a = { x: start, y: 1, z: 3.5, base: 1, vy: 0 };
    for (let i = 0; i < 120; i++) {
      const next = w.body.step(a, a.x, a.z + 0.06, s) !== null ? [a.x, a.z + 0.06] : w.body.center(a, 0, 1, 0.06);
      const to = next && w.body.step(a, next[0], next[1], s);
      if (to != null) w.body.move(a, next[0], next[1], to, 0.016);
    }
    assert.ok(a.z > 7, `Start ${start}: z = ${a.z.toFixed(2)}`);
  }
  assert.equal(w.body.center({ x: 3.2, y: 1, z: 4.4, base: 1 }, 0, 1, 0.1), null, 'vor einer Wand kein Seitenschritt');
});

test('Schnauze und Schwanz ragen nicht in Stämme', () => {
  const R = { front: { len: 1.2, w: 0.2, lo: 0.6, hi: 1.5 }, back: { len: 0.7, w: 0.05, lo: 0.6, hi: 1 } };
  const settle = (w, a) => {
    for (let i = 0; i < 200; i++) w.body.tuck(a, R, false, 0.03);
    return w.body.inside(a, a.yaw, a.tuck, R);
  };
  const w = flat();
  for (const y of [1, 2, 3]) w.set(5, y, 5, 'oak_log');
  // yaw 0 = Blick nach -z: der Stamm steht 0,8 m vor der Mitte, die Schnauze reicht 1,2 m weit
  const a = { x: 5.5, y: 1, z: 6.8, yaw: 0 };
  assert.ok(w.body.inside(a, 0, 0, R) > 0);
  assert.equal(settle(w, a), 0);
  assert.ok(a.tuck > 0.3 && a.tuck < 0.7, `rückt zurück: ${a.tuck}`);
  // freies Feld: nichts verschiebt sich
  const b = { x: 20, y: 1, z: 20, yaw: 1 };
  assert.equal(settle(w, b), 0);
  assert.equal(b.tuck, 0);
  // quer im schmalen Gang: dreht sich in Gangrichtung
  const g = flat();
  for (let z = 0; z < 14; z++) for (const x of [4, 6]) for (const y of [1, 2]) g.set(x, y, z, 'stone');
  const c = { x: 5.5, y: 1, z: 7, yaw: 1.2 };
  assert.equal(settle(g, c), 0);
});
