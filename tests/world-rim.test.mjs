/** Die Welt hat keinen Rand mehr: Sie entsteht überall weiter, und bestehende Welten bleiben davor, wie sie waren */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { hostWorld, fresh, copy, id } from './host-suite.mjs';
import { WorldState } from '../src/world/WorldState.js';
import { TerrainGenerator } from '../src/world/TerrainGenerator.js';
import { AdventureSites } from '../src/adventure/world/AdventureSites.js';
import { BLOCK_BY_KEY, FLUID } from '../src/world/BlockRegistry.js';
import { chunkKey, keyToChunk } from '../src/world/Chunk.js';
import { fmtDist } from '../src/core/util.js';

const OLD = { minX: -12000, maxX: 11999, minZ: -24000, maxZ: 11999 };
/** Welt mit dem Gelände einer älteren Version */
const old = (seed, mode = null) => {
  const data = copy(fresh(seed, mode).serialize());
  data.meta.gen = 9;
  return new WorldState(data);
};

/** Prüfsumme der letzten 330 m vor dem früheren Rand */
function sum(g) {
  const h = createHash('sha1');
  for (let i = 0; i < 1500; i++) {
    const d = 1 + ((i * 37) % 330),
      along = -11000 + ((i * 7919) % 22000),
      [x, z] = [[-12000 + d, along], [11999 - d, along], [along, -24000 + d], [along, 11999 - d]][i % 4],
      top = g.surfaceTop(x, z);
    h.update(`${top},${g.blockAt(x, top, z)},${g.blockAt(x, top - 6, z)},${g.pondDepth(x, z)};`);
  }
  return h.digest('hex').slice(0, 16);
}

test('Bestehende Welten: Vor dem früheren Rand liegt jeder Block, wo er in 0.13.1 lag', () => {
  // mit 0.13.1 berechnet
  const was = { 'terra 9': 'f0c55255521a7db4', 'terra 5': '7501bfb0d8563c5e', 'ignis 9': 'cfe220daaffae2df' };
  for (const [k, v] of Object.entries(was)) {
    const [planet, gen] = k.split(' ');
    assert.equal(sum(new TerrainGenerator('99', planet, { gen: +gen })), v, k);
  }
});

test('Am früheren Rand steht keine Wand mehr, dahinter geht das Land weiter', () => {
  for (const g of [new TerrainGenerator('99', 'terra', { gen: 9 }), new TerrainGenerator('99', 'terra', { gen: 10 })]) {
    for (const [x, z] of [[OLD.minX, 0], [OLD.maxX, 300], [500, OLD.minZ], [-700, OLD.maxZ]]) {
      const top = g.surfaceTop(x, z);
      for (const y of [top, -3, -40]) assert.notEqual(g.blockAt(x, y, z), BLOCK_BY_KEY.border?.id ?? -1, `${x},${y},${z}`);
      assert.ok(!g.isBorder(x, z) && g.inBounds(x, z));
    }
    // außerhalb gibt es Hügel und Wasser, nicht nur eine leere Ebene
    let high = 0,
      wet = 0;
    for (let i = 0; i < 4000; i++) {
      const x = 14000 + ((i * 97) % 9000),
        z = -4000 + ((i * 53) % 8000);
      high += g.surfaceTop(x, z) > 6;
      wet += g.wetAt(x, z);
    }
    assert.ok(high > 200 && wet > 40, `${high} hohe, ${wet} nasse Spalten`);
  }
  // in älteren Welten schließen beide Seiten ohne Kante aneinander an
  const g = new TerrainGenerator('99', 'terra', { gen: 9 });
  for (let z = -9000; z < 9000; z += 450) for (let x = 11960; x < 12040; x++) assert.ok(Math.abs(g.surfaceTop(x, z) - g.surfaceTop(x + 1, z)) < 2, `Stufe bei ${x},${z}`);
});

test('Weit draußen: Chunks, Bäume und Schlüssel verwechseln nichts', () => {
  const g = new TerrainGenerator('99', 'terra', { gen: 10 });
  for (const [cx, cz] of [[31249, -31250], [-31250, 31249], [6250, 6251], [-900, 1200]]) {
    assert.deepEqual(keyToChunk(chunkKey(cx, 2, cz)), [cx, 2, cz]);
    const cy = Math.floor(g.surfaceTop(cx * 16 + 8, cz * 16 + 8) / 16);
    assert.ok(g.generateChunk(cx, cy, cz).some((v) => v), 'leer bei ' + cx);
  }
  // zwei Stellen, die sich früher einen Schlüssel geteilt hätten
  const a = g.treeBlocks(1, 100000),
    b = g.treeBlocks(2, 0);
  assert.ok(a !== b);
  assert.equal(g.inBounds(500000, 0), false);
});

test('Abenteuer: Siedlungen und Wege gibt es auch jenseits von 12 km', () => {
  const g = fresh('99', 'adventure').world.gen;
  assert.ok(g.sites instanceof AdventureSites);
  for (const [X, Z] of [[14000, 500], [90000, -70000]]) {
    const towns = ['medium', 'large'].flatMap((s) => g.sites.around(s, X, Z, 1600)).map((e) => e.site).filter((s) => s.safe);
    assert.ok(towns.length > 2, `nur ${towns.length} Siedlungen bei ${X}`);
    assert.ok(towns.every((s) => s.level >= 57));
    const link = towns.flatMap((s) => g.sites.roads.links(s))[0],
      road = g.sites.roads.road(link);
    assert.ok(road && road.cols.size > 5, 'kein Weg bei ' + X);
    // jede Spalte des Wegs liegt in dem Chunk, unter dem sie abgelegt ist
    const seen = new Set();
    for (const [, l] of road.cols) {
      const c = new Set(l.map((e) => Math.floor(e.x / 16) + ',' + Math.floor(e.z / 16)));
      assert.equal(c.size, 1);
      assert.ok(!seen.has([...c][0]));
      seen.add([...c][0]);
    }
  }
});

test('Bestehendes Abenteuer: Keine Siedlung am früheren Rand rückt an eine andere Stelle', () => {
  const g = old('99', 'adventure').world.gen,
    S = g.sites.S;
  for (const size of ['medium', 'large']) {
    const { cell } = S[size];
    // Zellen ganz jenseits des nördlichen und südlichen Rands gehören schon zum neuen Land
    for (let i = Math.floor(-12000 / cell); i <= Math.floor(OLD.maxZ / cell); i++) {
      const s = g.sites.cell(size, Math.floor(OLD.maxX / cell), i);
      // die Zelle, durch die der Rand läuft, baut nur davor
      if (s) assert.ok(!g.beyond(s.x, s.z) && g.rim(s.x, s.z) >= 160);
    }
  }
  // kein Weg führt über den früheren Rand
  for (const { site } of g.sites.around('medium', 11900, 0, 2500)) if (site.safe) for (const l of g.sites.roads.links(site)) assert.equal(g.beyond(l.a.x, l.a.z), g.beyond(l.b.x, l.b.z));
});

test('Host und Mitspieler bauen, graben und setzen Wegpunkte weit draußen', () => {
  for (const st of [fresh('99'), old('99')]) {
    const s = hostWorld(st),
      m = s.join(1),
      X = 150000,
      Z = -210000,
      y = s.state.world.gen.surfaceTop(X, Z);
    assert.ok(!m.error);
    s.at(X + 1.5, y + 1, Z + 1.5);
    s.host.setBlock(X, y + 2, Z, id('stone'));
    s.host.setBlock(X, y, Z, 0);
    s.send({ t: 'waypoint', op: 'add', x: X, y, z: Z, n: 'Fern' });
    s.run(1);
    m.pull();
    assert.equal(m.state.world.getBlock(X, y + 2, Z), id('stone'));
    assert.equal(m.state.world.getBlock(X, y, Z), 0);
    assert.ok(!FLUID[id('stone')]);
    // überlebt Speichern und Laden
    const back = new WorldState(copy(s.state.serialize()));
    assert.equal(back.world.getBlock(X, y + 2, Z), id('stone'));
    assert.equal(back.waypoints.at(-1)?.x, X);
  }
});

test('Entfernungen: ab 10 km in Kilometern', () => {
  assert.deepEqual([3.4, 950, 9999, 12345, 117400].map(fmtDist), ['3 m', '950 m', '9.999 m', '12,3 km', '117 km']);
});
