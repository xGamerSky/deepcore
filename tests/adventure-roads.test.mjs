/** Abenteuermodus: Wege zwischen den Siedlungen – Netz, Belag und Begehbarkeit in echten Chunks */
import test from 'node:test';
import assert from 'node:assert/strict';
import { WorldState } from '../src/world/WorldState.js';
import { BLOCKS, FLUID } from '../src/world/BlockRegistry.js';

const world = (seed) => WorldState.create({ name: 'Test', seed, hostName: 'Host', mode: 'adventure' }).world.gen;
const key = (s) => s.x + ',' + s.z;
/** Blöcke aus frisch erzeugten Chunks */
function reader(gen) {
  const C = new Map();
  return (x, y, z) => {
    const k = [x >> 4, y >> 4, z >> 4].join();
    if (!C.has(k)) C.set(k, gen.generateChunk(x >> 4, y >> 4, z >> 4));
    return C.get(k)[(x & 15) + (z & 15) * 16 + (y & 15) * 256];
  };
}
const firm = (id) => !!id && BLOCKS[id].solid && !FLUID[id];

test('Städte hängen alle zusammen, jedes Dorf hat einen Weg zu einer Stadt', () => {
  for (const seed of ['4711', 'abc', '99']) {
    const r = world(seed).sites.roads,
      towns = r.towns(0, 0, 4200),
      up = new Map(),
      find = (k) => {
        while (up.has(k) && up.get(k) !== k) k = up.get(k);
        return k;
      };
    for (const { site } of towns)
      for (const l of r.links(site)) {
        assert.ok(l.stone && l.a.tier >= 2 && l.b.tier >= 2);
        // beide Enden kennen die Verbindung
        const other = l.a.x === site.x && l.a.z === site.z ? l.b : l.a;
        assert.ok(r.links(other).some((o) => o.key === l.key), l.key);
        up.set(find(key(l.a)), find(key(l.b)));
      }
    assert.equal(new Set(towns.filter((e) => e.d < 2600).map((e) => find(key(e.site)))).size, 1, seed + ': alle Städte verbunden');
    for (const { site } of r.towns(0, 0, 3000, 1)) {
      const [l] = r.links(site);
      assert.ok(l && !l.stone && l.b.tier >= 2, site.name);
    }
  }
});

test('Wege sind begehbar: fester Boden, freier Kopf, höchstens eine Stufe', () => {
  for (const seed of ['4711', 'abc']) {
    const g = world(seed),
      r = g.sites.roads,
      at = reader(g),
      stone = r.links(r.towns(0, 53, 1500)[0].site)[0],
      lane = r.links(g.sites.cell('start', 0, 0))[0];
    for (const w of [r.road(stone), r.road(lane)]) {
      let before = null;
      w.pts.forEach(([px, pz], i) => {
        const x = Math.round(px),
          z = Math.round(pz);
        let y = w.y[i] + 3;
        while (y > w.y[i] - 4 && !firm(at(x, y, z))) y--;
        assert.ok(firm(at(x, y, z)), `Boden bei ${x},${z}`);
        for (const h of [1, 2, 3]) assert.ok(!firm(at(x, y + h, z)), `Kopf frei bei ${x},${y + h},${z}`);
        if (before !== null) assert.ok(Math.abs(y - before) <= 1, `Stufe bei ${x},${z}`);
        before = y;
      });
    }
  }
});

test('Belag: Stein zwischen Städten, Erde oder Sand je nach Biom zum Dorf, Holz auf Brücken', () => {
  const seen = new Set();
  for (const seed of ['4711', 'abc']) {
    const g = world(seed),
      r = g.sites.roads;
    for (const tier of [1, 2])
      for (const { site } of r.towns(0, 53, tier === 1 ? 2600 : 1500, tier))
        for (const l of r.links(site).slice(0, 2))
          for (const col of r.road(l).cols.values())
            for (const e of col) {
              if (e.t !== 'road') continue;
              const k = BLOCKS[r.paving(e)].key,
                sandy = ['desert', 'savanna', 'mediterranean', 'palm_coast', 'tropical', 'badlands'].includes(g.biomes.at(e.x, e.z).id),
                want = l.stone ? ['cobble', 'stonebrick', 'stone', 'gravel'] : e.bridge ? ['planks_dark'] : sandy ? ['sand', 'sandstone'] : ['dirt', 'gravel'];
              assert.ok(want.includes(k), `${k} in ${g.biomes.at(e.x, e.z).id}`);
              seen.add(l.stone ? 'stone' : e.bridge ? 'bridge' : sandy ? 'sand' : 'dirt');
            }
  }
  assert.deepEqual([...seen].sort(), ['bridge', 'dirt', 'sand', 'stone']);
});

test('Gleiches Gelände, egal ob ein Weg vorausberechnet wurde und in welcher Reihenfolge Chunks entstehen', () => {
  const a = world('4711'),
    b = world('4711');
  for (let i = 0; i < 4000 && (i === 0 || b.sites.roads.job); i++) b.sites.roads.prepare(0, 53, 20);
  const w = a.sites.roads.road(a.sites.roads.links(a.sites.cell('start', 0, 0))[0]),
    spots = [0.2, 0.5, 0.8, 1].map((f) => w.pts[Math.floor(f * (w.pts.length - 1))]);
  const all = (g, l) => l.map(([x, z]) => [-1, 0, 1].map((y) => g.generateChunk(Math.floor(x / 16), y, Math.floor(z / 16)).join()).join('|'));
  assert.deepEqual(all(a, spots), all(b, [...spots].reverse()).reverse());
});

test('Der Bergbau-Modus bleibt ohne Wege', () => {
  assert.equal(WorldState.create({ name: 'Test', seed: '4711', hostName: 'Host' }).world.gen.sites?.roads, undefined);
});
