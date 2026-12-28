/** Speichern, Laden und Host-Wechsel: Die Weltkopie jedes Mitspielers ist vollständig, und beim Speichern geht nichts verloren */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostWorld, fresh, meadow, copy, id } from './host-suite.mjs';
import { WorldState } from '../src/world/WorldState.js';
import { BLOCKS, FLUID } from '../src/world/BlockRegistry.js';
import { DAY_LEN } from '../src/core/DayCycle.js';

/** ebener Platz auf der Wiese, mit Erde und freiem Himmel */
function plot(s, r = 6, ground = 'dirt') {
  const [x, y, z] = meadow(s.state);
  for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) for (let h = 0; h <= 12; h++) s.host.setBlock(x + dx, y + h, z + dz, h ? 0 : id(ground));
  s.host.flush();
  return [x, y, z];
}
const GUEST = { profileId: 'p1', name: 'Gast1' };

test('Selbst Gesetztes gilt auch nach dem Host-Wechsel: Felder wachsen, Gebautes kommt eins zu eins zurück', () => {
  const s = hostWorld(),
    g = s.join(1),
    [x, y, z] = plot(s);
  g.pull();
  s.at(x + 0.5, y + 1, z - 2.5);
  for (let i = -3; i <= 3; i++) s.send({ t: 'placeBlock', x: x + i, y: y + 1, z, key: 'seed_wheat' });
  s.send({ t: 'placeBlock', x, y: y + 1, z: z + 2, key: 'glass' });
  s.send({ t: 'placeBlock', x: x + 1, y: y + 1, z: z + 2, key: 'glass' });
  s.send({ t: 'mine', x: x + 1, y: y + 1, z: z + 2, nx: 0, ny: 1, nz: 0 });
  s.run(0.2);
  g.pull();
  assert.ok(s.state.placed.size >= 8);
  assert.deepEqual([...g.state.placed].sort(), [...s.state.placed].sort());

  const h = hostWorld(g.state.serialize(), GUEST);
  for (let i = 0; i < 400; i++) h.host.growSaplings(10);
  for (let i = -3; i <= 3; i++) assert.ok(BLOCKS[h.state.world.getBlock(x + i, y + 1, z)].stage > 0, `Weizen ${i} wächst weiter`);
});

test('Felder aus Welten, die beim Host-Wechsel stehen geblieben waren, wachsen wieder', () => {
  const s = hostWorld(),
    [x, y, z] = plot(s);
  s.at(x + 0.5, y + 1, z - 2.5);
  for (const dx of [-20 + 20, 1, 2]) s.send({ t: 'placeBlock', x: x + dx, y: y + 1, z, key: 'seed_wheat' });
  const saved = copy(s.state.serialize());
  saved.placed = []; // so sah die Kopie eines Mitspielers bis 0.13.1 aus
  const back = new WorldState(saved);
  assert.deepEqual([...back.placed].sort(), [0, 1, 2].map((dx) => `${x + dx},${y + 1},${z}`).sort());
});

test('Spieltag und Akkus stimmen in jeder Kopie', () => {
  const s = hostWorld(),
    g = s.join(1);
  const m = { id: 'm1', type: 'windmill', x: 100, z: 100, baseY: 30, headY: 30, level: 0, status: 'active', slots: {}, out: {}, ug: false };
  s.state.machines.set(m.id, m);
  s.host.events.push(['m+', { ...m }]);
  for (let d = 0; d < 3; d++) {
    s.state.meta.dayTime = DAY_LEN - 0.5;
    s.run(1);
  }
  s.host.changedMachines.add('m1');
  s.host.timeSync = 0;
  s.run(0.1);
  g.pull();
  assert.ok(s.state.meta.day >= 3);
  assert.equal(g.state.meta.day, s.state.meta.day);
  assert.ok(!('bat' in g.state.machines.get('m1')), 'eine Windmühle hat keinen leeren Akku');
  const h = hostWorld(g.state.serialize(), GUEST);
  h.run(0.2);
  assert.deepEqual(h.state.economy.contracts.list, s.state.economy.contracts.list, 'die Aufträge des Tages bleiben');
  h.send({ t: 'removeMachine', id: 'm1' });
  assert.ok(!h.state.economy.storage.akku_leer, 'kein Akku aus dem Nichts');
});

test('Gespeichert, während Sand fällt: Er ist nach dem Laden noch da, beim Host und bei den Mitspielern', () => {
  const s = hostWorld(),
    g = s.join(1),
    [x, y, z] = plot(s);
  s.host.setBlock(x, y + 20, z, id('stone'));
  for (let i = 21; i < 33; i++) s.host.setBlock(x, y + i, z, id('sand'));
  s.host.setBlock(x, y + 20, z, 0);
  s.run(0.6);
  assert.ok(s.host.falling.length > 0, 'gerade in der Luft');
  s.host.settle();
  const sand = (st) => Array.from({ length: 40 }, (_, i) => st.world.getBlock(x, y + 1 + i, z)).map((b) => (b === id('sand') ? 1 : 0)).join('');
  assert.equal(sand(s.state), '1'.repeat(12) + '0'.repeat(28));
  assert.equal(sand(new WorldState(copy(s.state.serialize()))), sand(s.state));
  g.pull();
  assert.equal(sand(g.state), sand(s.state));
  assert.equal(s.host.falling.length + s.host.fallChecks.length, 0);
});

test('Gespeichert, während Wasser fließt: Nach dem Laden fließt es zu Ende', () => {
  const s = hostWorld(),
    [x, y, z] = plot(s, 10, 'stone');
  const wet = (st) => {
    let n = 0;
    for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) if (FLUID[st.world.getBlock(x + dx, y + 1, z + dz)]) n++;
    return n;
  };
  s.at(x + 2.5, y + 1, z + 0.5);
  s.send({ t: 'bucket', x, y: y + 1, z, mode: 'pour', fluid: 'water' });
  s.run(0.6);
  const early = wet(s.state),
    h = hostWorld(s.state.serialize());
  s.run(15);
  h.run(15);
  assert.ok(early > 0 && early < wet(s.state));
  assert.equal(wet(h.state), wet(s.state));
});

test('Kurze Funkstille in einer vollen Welt: Der Mitspieler kommt wieder auf seinen Platz', () => {
  const s = hostWorld();
  for (const n of [1, 2, 3, 4, 5]) assert.ok(s.join(n).state);
  assert.match(s.join(6).error?.msg || '', /voll/);
  s.net.peers.delete('g6');
  const back = s.join(3, 'g3neu'); // die alte Verbindung hat der Host noch nicht aufgegeben
  assert.ok(back.state, back.error?.msg);
  assert.equal(s.host.players.size, 6);
  assert.equal([...s.host.players.values()].filter((p) => p.profileId === 'p3').length, 1);
});

test('Ein Abenteuer, das auf einem anderen Planeten festsaß, öffnet sich wieder auf Terra', () => {
  const st = fresh('99', 'adventure');
  st.economy.credits = 777;
  const data = copy(st.serialize());
  // so hinterließ es der Befehl „/ignis“ bis 0.13.1
  const { waypoints, machines, drops, ladders, torches, chests, placed, sorters, signs, tame, terrain, base } = data;
  data.planetData = { terra: { waypoints, machines, drops, ladders, torches, chests, placed: ['1,2,3'], sorters, signs, tame, terrain, base } };
  data.meta.planet = data.planets.current = 'ignis';
  const back = new WorldState(data);
  assert.deepEqual([back.meta.planet, back.planets.current, back.economy.credits], ['terra', 'terra', 777]);
  assert.ok(back.placed.has('1,2,3'), 'mit dem Gelände von Terra');
  assert.ok(back.world.gen.sites.town(0, 53), 'das Startdorf steht');
});
