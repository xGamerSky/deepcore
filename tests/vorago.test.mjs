/** Vorago: der offene Schacht, seine Ringe, der Fluch und die Beschichtungen */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TerrainGenerator } from '../src/world/TerrainGenerator.js';
import { BLOCKS, BLOCK_BY_KEY, SOLID, FLUID } from '../src/world/BlockRegistry.js';
import { PLANETS, planetByKey } from '../src/progression/PlanetManager.js';
import { COATINGS, MAX_HARD } from '../src/progression/Coatings.js';
import { CurseState, CURSE_RINGS } from '../src/world/AbyssCurse.js';
import { RELICS } from '../src/world/BuildParts.js';
import { PITCH } from '../src/world/Abyss.js';

const gen = (seed = 'v1') => new TerrainGenerator(seed, 'vorago', { gen: 12, deep: 0 });
/** Blöcke lesen wie im Spiel: aus fertigen Chunks */
const reader = (g) => {
  const c = new Map();
  return (x, y, z) => {
    const [cx, cy, cz] = [x, y, z].map((v) => Math.floor(v / 16)),
      k = `${cx},${cy},${cz}`;
    if (!c.has(k)) c.set(k, g.generateChunk(cx, cy, cz));
    return c.get(k)[x - cx * 16 + (z - cz * 16) * 16 + (y - cy * 16) * 256];
  };
};

test('Härte und Beschichtungen gehen lückenlos weiter', () => {
  const all = PLANETS.flatMap((p) => p.layers.map((l) => l.hard));
  const v = planetByKey('vorago').layers;
  assert.equal(v[0].hard, planetByKey('nexaris').layers.at(-1).hard + 1);
  v.forEach((l, i) => assert.equal(l.hard, v[0].hard + i));
  v.slice(1).forEach((l, i) => assert.equal(l.from, v[i].to));
  assert.equal(Math.max(...all), MAX_HARD);
  // jede Beschichtung ist mit dem bezahlbar, was man vorher schon abbauen kann
  for (const c of COATINGS.slice(-9))
    for (const k of Object.keys(c.cost).filter((k) => k !== 'credits')) {
      const first = Math.min(...PLANETS.flatMap((p) => p.layers.filter((l) => l.base === k || [...l.ores, ...l.alt].some((o) => o[0] === k)).map((l) => l.hard)));
      assert.ok(first < c.hard, `${c.name}: ${k} erst ab Härte ${first}`);
    }
});

test('Der Schacht ist offen, sein Pfad führt durchgehend hinab', () => {
  const g = gen(),
    A = g.abyss,
    at = reader(g);
  assert.equal(new TerrainGenerator('v1', 'nexaris', { gen: 12, deep: 0 }).abyss, null);
  // Mitte frei (außer an Brücken und Zwischenböden), Umland fest
  let free = 0;
  for (let y = -40; y > -240; y -= 5) if (!SOLID[at(A.x, y, A.z)]) free++;
  assert.ok(free > 34, 'frei: ' + free);
  // eine Umrundung: überall steht ein begehbarer Rand
  let steps = 0;
  for (let i = 0; i < 90; i++) {
    const a = ((i + 0.5) / 90) * Math.PI * 2,
      y = -1 - PITCH * 4 - Math.floor((a / (Math.PI * 2)) * PITCH);
    let ok = false;
    for (let d = 440; d < 520 && !ok; d++) {
      const x = Math.round(A.x + Math.cos(a) * d),
        z = Math.round(A.z + Math.sin(a) * d);
      for (const j of [-1, 0, 1]) if (SOLID[at(x, y + j, z)] && !SOLID[at(x, y + j + 1, z)] && !SOLID[at(x, y + j + 2, z)]) ok = true;
    }
    if (ok) steps++;
  }
  assert.ok(steps > 84, 'Pfad: ' + steps);
});

test('Nichts schwebt über dem Loch, der Rand ist eben erreichbar', () => {
  const g = gen('v2'),
    A = g.abyss,
    at = reader(g);
  for (let a = 0; a < 6.28; a += 0.3)
    for (const d of [10, 200, 330, 440]) {
      const x = Math.round(A.x + Math.cos(a) * d),
        z = Math.round(A.z + Math.sin(a) * d);
      if (Math.abs(x - A.camp.x) < 6 && z > A.z) continue; // Steg und Kran
      for (let y = 0; y < 4; y++) assert.equal(at(x, y, z), 0, `${x},${y},${z}`);
    }
  assert.ok(A.camp.z - g.baseZ < 0 && g.baseZ - A.camp.z < 80, 'Lager liegt nahe der Basis');
});

test('Jede Ringgrenze hat einen Boden mit Loch, unten wartet die Kernkammer', () => {
  const g = gen(),
    A = g.abyss,
    at = reader(g);
  for (const r of A.rings.slice(0, -1)) {
    const column = (x, z) => {
      let n = 0;
      for (let y = -1 - r.to; y <= -r.to + 12; y++) if (SOLID[at(x, y, z)]) n++;
      return n;
    };
    assert.equal(column(Math.round(r.hx), Math.round(r.hz)), 0, r.key + ': Loch');
    assert.ok(column(Math.round(2 * A.x - r.hx), Math.round(2 * A.z - r.hz)) >= 3, r.key + ': Boden');
  }
  const heart = g.deep.big.find((b) => b.kind === 'heart');
  assert.deepEqual([heart.x, heart.z], [A.x, A.z]);
  for (let y = -24910; y > -24960; y--) assert.ok(!SOLID[at(A.x, y, A.z)], 'offen bis zum Herz: ' + y);
  // keine anderen Höhlen im Schacht
  for (let gy = -170; gy < -20; gy += 7) for (const { site } of g.deep.around(A.x, gy * 144, A.z, 120)) assert.ok(A.dist(site.x, site.z) > 560 || site === heart);
});

test('Gleicher Seed, gleicher Abgrund; Wasser läuft nirgends aus der Wand', () => {
  const [a, b] = [gen('v3'), gen('v3')];
  for (const [x, y, z] of [[3, -20, -3], [2, -200, -8], [-2, -420, -5]]) assert.deepEqual(a.generateChunk(x, y, z), b.generateChunk(x, y, z));
  const A = a.abyss,
    at = reader(a),
    lava = new Set(BLOCKS.filter((q) => q && FLUID[q.id] === FLUID[BLOCK_BY_KEY.lava.id]).map((q) => q.id));
  for (let y = -3000; y > -3080; y -= 2)
    for (let i = 0; i < 40; i++) {
      const x = Math.round(A.x + Math.cos(i * 0.157) * 430),
        z = Math.round(A.z + Math.sin(i * 0.157) * 430);
      assert.ok(!lava.has(at(x, y, z)));
    }
});

test('Der Schacht ist rund 1000 Blöcke weit, leere Chunks werden nicht angemeldet', () => {
  const g = gen(),
    A = g.abyss;
  for (const D of [100, 3000, 7000, 12000, 22000]) {
    let sum = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      let d = 400;
      while (d < 600 && A.dist(A.x + Math.cos(a) * d, 0) >= 0 && d < A.wall(A.x + Math.cos(a) * d, -1 - D, A.z + Math.sin(a) * d, d, A.base(D))) d++;
      sum += d;
    }
    assert.ok(Math.abs((sum / 24) * 2 - 1000) < 70, `Durchmesser in ${D} m: ${(sum / 12).toFixed(0)}`);
  }
  let blank = 0;
  for (let i = 0; i < 260; i++) {
    const [x, y, z] = [A.x + ((i * 97) % 900) - 450, -60 - i * 91, A.z + ((i * 53) % 900) - 450].map((v) => Math.floor(v / 16));
    if (!A.blank(x * 16, y * 16, z * 16)) continue;
    blank++;
    assert.ok(g.generateChunk(x, y, z).every((v) => !v), `leer: ${x},${y},${z}`);
  }
  assert.ok(blank > 60, 'leere Chunks: ' + blank);
});

test('Terrassen tragen Gärten, Relikte sind selten, aber vorhanden', () => {
  const A = gen().abyss;
  let shelves = 0;
  const found = {};
  for (let k = 0; k < 560; k += 1)
    for (const s of A.band(k)) {
      shelves++;
      if (k % 24) continue;
      s.ready();
      for (const l of s.chunks.values()) for (let i = 1; i < l.length; i += 3) if (BLOCKS[l[i]]?.key.startsWith('relic_')) found[BLOCKS[l[i]].key] = (found[BLOCKS[l[i]].key] || 0) + 1;
    }
  const n = Object.values(found).reduce((a, b) => a + b, 0);
  assert.ok(shelves > 5000, 'Terrassen: ' + shelves);
  assert.ok(n >= 6 && n < shelves / 24 / 6, 'Relikte: ' + n);
  for (const k of RELICS) assert.ok(BLOCK_BY_KEY[k].value > 1e5);
});

test('Fluch: Pfad und Pausen sind frei, schnelles Klettern nicht, Sprünge zählen nie', () => {
  const run = (v, s, ring = 4, suit = false, rank = 0, c = new CurseState(), y0 = -10000) => {
    let y = y0,
      top = 0;
    for (let t = 0; t < s; t += 0.05) top = Math.max(top, c.step(0.05, (y += v * 0.05), ring, suit, rank));
    return { top, c, y };
  };
  assert.equal(run(-30, 20).top, 0, 'Abstieg');
  assert.equal(run(0.7, 120).top, 0, 'den Pfad hinauf');
  const fast = run(5, 20);
  assert.ok(fast.top > 0.7 && fast.top <= CURSE_RINGS[4][1]);
  assert.ok(run(5, 20, 4, true).top < fast.top * 0.7, 'Anzug');
  assert.ok(run(3, 11, 4, false, 7).top < run(3, 11).top, 'Rang');
  assert.ok(run(5, 20, 0).top < fast.top, 'oben schwächer');
  // ausruhen heilt vollständig
  const rest = run(0, 14, 4, false, 0, fast.c, fast.y);
  assert.ok(rest.c.level < 0.01, 'nach der Pause: ' + rest.c.level);
  // Portal und Rückkehr
  const c = new CurseState();
  c.step(0.05, -12000, 4);
  for (let i = 0; i < 40; i++) c.step(0.05, -500, 4);
  assert.equal(c.level, 0);
});
