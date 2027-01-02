/** Abenteuermodus: jeder Dungeon mit eigenem Aufbau, alte Welten, verzweigte Bergwerke, dazu ruhige Wolken und der Meteor */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Builder } from '../src/world/SiteBuilder.js';
import { WorldState } from '../src/world/WorldState.js';
import { BLOCKS, BLOCK_BY_KEY, SOLID } from '../src/world/BlockRegistry.js';
import { CS, chunkKey, localIndex } from '../src/world/Chunk.js';
import { hash3 } from '../src/world/Noise.js';
import { dungeon, THEMES } from '../src/adventure/world/Dungeons.js';
import { minePlan, MINES } from '../src/adventure/world/Mines.js';
import { PLANS, freeSpot } from '../src/adventure/world/Plans.js';
import { driftSky } from '../src/world/Clouds.js';
import { AdventureClient } from '../src/adventure/AdventureClient.js';

const flat = { surfaceTop: () => 0, blockAt: () => BLOCK_BY_KEY.grass.id };
function build(key, seed) {
  const t = THEMES.find((o) => o.key === key),
    level = Math.max(t.from, 1) + 1,
    b = new Builder({ kind: 'dungeon', key: '0,0', theme: key, r: 94, level });
  b.at(seed * 1000, 60, 0);
  b.ground = () => 0;
  dungeon(b, (i) => hash3(seed * 7, 100 + i, 3, 0x1234), flat, level);
  return b;
}

test('Jede Art Dungeon hat ihren eigenen Grundriss, Kisten und Fässer stehen in keinem', () => {
  const maps = [],
    no = new Set(['crate', 'barrel'].map((k) => BLOCK_BY_KEY[k].id));
  for (const { key } of THEMES) {
    const b = build(key, 1),
      d = b.site.dungeon,
      map = new Set();
    let junk = 0;
    for (const [x, y, z, id] of b.cells.values()) {
      if (no.has(id)) junk++;
      // Wände auf Augenhöhe, in Feldern von 2 m
      if (id && y === d.floor - b.site.y + 2) map.add(`${Math.floor(x / 2)},${Math.floor(z / 2)}`);
    }
    assert.equal(junk, 0, `${key}: Dekokisten`);
    assert.ok(d.rooms.length >= 8 && map.size > 120, `${key}: ${d.rooms.length} Räume, ${map.size} Wandstücke`);
    maps.push([key, map]);
  }
  for (const [a, A] of maps)
    for (const [b, B] of maps) {
      if (a >= b) continue;
      const both = [...A].filter((k) => B.has(k)).length,
        same = both / (A.size + B.size - both);
      assert.ok(same < 0.35, `${a} und ${b} gleichen sich zu ${Math.round(same * 100)} %`);
    }
});

test('Ältere Welten: Löcher der alten Räume verschwinden einmal, Gebautes daneben bleibt, niemand steckt im Gestein', () => {
  const fresh = WorldState.create({ name: 'T', seed: '4711', hostName: 'H', mode: 'adventure' }),
    s = fresh.world.gen.sites.first.ready(),
    d = s.dungeon,
    save = JSON.parse(JSON.stringify(fresh.serialize())),
    put = (x, y, z, id) => (save.terrain[[x, y, z].map((n) => Math.floor(n / CS)).join()] ??= []).push(localIndex(...[x, y, z].map((n) => ((n % CS) + CS) % CS)), id);
  assert.equal(fresh.meta.plans, PLANS);
  const gate = [s.x + Math.round(d.boss.x - s.x), d.floor, Math.floor(d.boss.z)],
    hut = [s.x + 40, s.y + 3, s.z + 40];
  assert.notEqual(s.blockAt(...gate), undefined);
  put(...gate, BLOCK_BY_KEY.obsidian.id);
  put(...hut, BLOCK_BY_KEY.planks.id);
  delete save.meta.plans;
  const old = new WorldState(JSON.parse(JSON.stringify(save)));
  assert.equal(old.meta.plans, PLANS);
  assert.equal(old.world.getBlock(...gate), fresh.world.getBlock(...gate), 'Loch ist weg');
  assert.equal(old.world.getBlock(...hut), BLOCK_BY_KEY.planks.id, 'Hütte steht noch');
  save.meta.plans = PLANS;
  assert.equal(new WorldState(save).world.getBlock(...gate), BLOCK_BY_KEY.obsidian.id, 'danach nie wieder');
  // gespeicherte Orte: frei bleibt, wer frei steht
  const world = fresh.world;
  let rock = null;
  for (let x = s.x - 90; x < s.x + 90 && !rock; x += 3) if (world.isSolid(x, d.floor + 2, s.z + 20)) rock = { x, y: d.floor + 2, z: s.z + 20 };
  assert.deepEqual([freeSpot(world, rock).x, freeSpot(world, rock).z], [d.entry.x, d.entry.z]);
  assert.equal(freeSpot(world, d.spawns[0]), null);
  assert.equal(freeSpot(world, { x: s.x + 40, y: s.y + 2, z: s.z + 40 }), null);
});

test('Bergwerke verzweigen sich: mehrere Ebenen, Sackgassen und ein langer Weg zum Anführer', () => {
  let ends = 0,
    forks = 0,
    n = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const levels = 2 + (seed % 2),
      p = minePlan((i) => hash3(seed, i, 9, 77), levels, false),
      deg = p.rooms.map((_, i) => p.links.filter((l) => l.a === i || l.b === i).length),
      seen = new Set([p.start]),
      todo = [p.start];
    while (todo.length) {
      const i = todo.pop();
      for (const l of p.links) for (const [a, b] of [[l.a, l.b], [l.b, l.a]]) if (a === i && !seen.has(b)) seen.add(b), todo.push(b);
    }
    assert.equal(seen.size, p.rooms.length, `${seed}: jede Kammer hängt am Netz`);
    assert.equal(new Set(p.rooms.map((q) => q.lv)).size, levels);
    assert.ok(p.way.length >= levels * 2, `${seed}: Weg über ${p.way.length} Kammern`);
    ends += deg.filter((k) => k === 1).length;
    forks += deg.filter((k) => k > 2).length;
    n++;
  }
  assert.ok(ends / n >= 3 && forks / n >= 2, `${ends / n} Sackgassen, ${forks / n} Abzweigungen`);
  assert.equal(new Set(MINES.map((m) => m.boss)).size, MINES.length, 'jedes Bergwerk hat seinen eigenen Anführer');
});

test('Bergwerk in der Welt: Gleise und Erze liegen frei, Erz darf man abbauen, den Rest nicht', () => {
  const sites = WorldState.create({ name: 'T', seed: '4711', hostName: 'H', mode: 'adventure' }).world.gen.sites;
  let s = null;
  for (let x = -2; x < 2 && !s; x++) for (let z = -2; z < 2 && !s; z++) s = sites.cell('mine', x, z);
  const d = s.ready().dungeon,
    [x, y, z] = d.deep.ores[0];
  assert.ok(d.deep.ores.length > 20 && d.rooms.length >= 10);
  assert.ok(SOLID[s.blockAt(x, y, z)] && !sites.guarded(x, y, z), 'Erz');
  assert.ok(sites.guarded(d.boss.x, d.floor, d.boss.z), 'Boden der Höhle');
  // nachwachsen darf nur, was dort auch wirklich in der Wand sitzt
  const ore = MINES.find((m) => m.key === d.theme).ore;
  for (const [a, b, c, k] of d.deep.ores) assert.ok(ore.includes(k) && BLOCKS[s.blockAt(a, b, c)].key === k, `${k} bei ${[a, b, c]}`);
});

test('Wolken ziehen gemächlich, auch im Sturm, beim Laufen und beim Wetterwechsel', () => {
  const s = { x: 0, z: 0, drift: 0, at: { x: 0, z: 0 } },
    step = (cam, scale, wind, dt = 1 / 60) => {
      const from = [s.x, s.z],
        at = { ...s.at };
      driftSky(s, dt, cam, scale, wind);
      const d = (a, b) => ((((a - b) % 640) + 960) % 640) - 320;
      // Weg der Wolken über dem Boden in m/s
      return Math.hypot(d(s.x, from[0]) * scale - (cam.x - at.x), d(s.z, from[1]) * scale - (cam.z - at.z)) / dt;
    };
  assert.ok(step({ x: 0, z: 0 }, 105, 4) < 1);
  assert.ok(step({ x: 0, z: 0 }, 290, 60) < 2.1, 'Sturm');
  assert.ok(step({ x: 3, z: -2 }, 180, 8) < 1.3, 'Laufen zählt nicht als Wind');
  assert.ok(step({ x: 3, z: -2 }, 181, 8) < 1.3, 'das Muster wächst');
});

test('Meteor: jeder Lichtschein verschwindet wieder, auch wenn beim Einschlag neue dazukommen', () => {
  const c = { flying: [], move: AdventureClient.prototype.moveFlying },
    made = [],
    fly = (life, run = () => {}) => {
      const m = { off: false, dispose: () => (m.off = true) };
      made.push(m);
      c.flying.push({ m, t: 0, life, run });
    };
  let landed = false;
  fly(0.9, (m, f) => {
    fly(0.3); // Schweif
    if (f > 0.9 && !landed) {
      landed = true;
      for (let i = 0; i < 8; i++) fly(0.5);
    }
  });
  for (let t = 0; t < 3; t += 1 / 60) c.move(1 / 60);
  assert.ok(landed && made.length > 40);
  assert.deepEqual([c.flying.length, made.filter((m) => !m.off).length], [0, 0]);
});
