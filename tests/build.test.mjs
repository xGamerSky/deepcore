/** Bauen und Abbauen: Selbst Gesetztes kommt eins zu eins zurück, Türen klemmen niemanden ein, Türme sieht man ganz */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostWorld, meadow, pad, id, nothing } from './host-suite.mjs';
import { World } from '../src/world/World.js';
import { BLOCKS, BLOCK_BY_KEY } from '../src/world/BlockRegistry.js';
import { Player } from '../src/player/Player.js';
import { Planner, PLAN_SLOTS, copyPlan, turnKey, turnPlan } from '../src/player/Planner.js';
import { planItem } from '../src/multiplayer/BuildPlans.js';
import { presetSkip, sanitizeSkip } from '../src/player/PickupFilter.js';
import { ChunkRenderer } from '../src/world/ChunkRenderer.js';
import { chunkKey } from '../src/world/Chunk.js';

const cam = { position: { set() {} }, rotation: { set() {} } };
const still = { moveAxes: () => [0, 0], isDown: () => false, wasPressed: () => false };
/** Antworten des Hosts auf eine Anfrage */
const ask = (s, msg) => {
  s.net.local.length = 0;
  s.send(msg);
  return s.net.local;
};

test('Selbst gesetzter Sand, der fällt, gibt beim Abbau genau ein Stück zurück', () => {
  const s = hostWorld(),
    [x, y, z] = meadow(s.state);
  pad(s, x - 2, y, z - 2, 9, 12);
  s.state.world.setBlock(x, y + 3, z, id('stone')); // Ausleger, an den der Sand kommt
  s.pl.loadout = { ...s.pl.loadout, tools: { shovel: 5, pickaxe: 5 }, active: 'shovel', upgrades: { yield: 20 } };
  s.at(x + 2.5, y + 1, z + 2.5);
  let back = 0;
  for (let i = 0; i < 25; i++) {
    assert.ok(ask(s, { t: 'placeBlock', x: x + 1, y: y + 3, z, key: 'sand' }).some((m) => m.t === 'placedBlock'));
    s.run(1.5);
    back += ask(s, { t: 'mine', x: x + 1, y: y + 1, z, nx: 0, ny: 1, nz: 0 }).find((m) => m.t === 'reward').items.sand || 0;
  }
  assert.equal(back, 25);
});

test('Dynamit gibt selbst gesetzte Blöcke zurück, auch wenn der Aufnahme-Filter sie sonst liegen lässt', () => {
  const s = hostWorld(),
    [x, y, z] = meadow(s.state),
    rock = BLOCKS.find((b) => b?.unbreakable && b.solid).id;
  for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) for (let h = 0; h <= 8; h++) s.state.world.setBlock(x + dx, y + h, z + dz, h ? 0 : rock);
  s.pl.loadout.skip = sanitizeSkip(presetSkip('noRock'));
  assert.ok(s.pl.loadout.skip.includes('stone'));
  s.at(x + 0.5, y + 1, z + 0.5);
  for (let i = -1; i <= 1; i++) for (let h = 1; h <= 2; h++) s.send({ t: 'placeBlock', x: x + 3, y: y + h, z: z + i, key: 'stone' });
  s.net.local.length = 0;
  s.send({ t: 'dynamite', p: [x + 0.5, y + 2.6, z + 0.5], v: [5, 1, 0], room: 500 });
  s.run(6);
  const got = s.net.local.filter((m) => m.t === 'reward').reduce((n, m) => n + (m.items.stone || 0), 0);
  let left = 0;
  for (let i = -1; i <= 1; i++) for (let h = 1; h <= 2; h++) if (s.state.world.getBlock(x + 3, y + h, z + i)) left++;
  assert.ok(left < 6, 'es hat gesprengt');
  assert.equal(got + left, 6);
});

test('Auch auf hohen Bergen lässt sich bauen', () => {
  const s = hostWorld(),
    g = s.state.world.gen;
  let spot = null;
  for (let r = 100; r < 1500 && !spot; r += 6)
    for (let a = 0; a < 360 && !spot; a += 3) {
      const x = Math.round(Math.cos((a * Math.PI) / 180) * r),
        z = Math.round(Math.sin((a * Math.PI) / 180) * r),
        y = g.surfaceTop(x, z);
      if (y > 62 && !s.state.world.getBlock(x, y + 1, z)) spot = [x, y, z];
    }
  const [x, y, z] = spot;
  s.at(x + 1.5, y + 2, z + 0.5);
  assert.ok(ask(s, { t: 'placeBlock', x, y: y + 1, z, key: 'planks' }).some((m) => m.t === 'placedBlock'), `Höhe ${y + 1}`);
});

test('Wer im Türrahmen steht, wenn die Tür zugeht, rutscht zur Seite und landet nicht auf dem Dach', () => {
  const s = hostWorld(),
    [x, y, z] = meadow(s.state),
    w = s.state.world,
    planks = id('planks');
  for (const dz of [-0.4, -0.2, 0, 0.2, 0.4, 0.6]) {
    pad(s, x - 6, y, z - 6, 14, 12);
    for (let dx = -3; dx <= 3; dx++) for (let k = 0; k <= 6; k++) for (let h = 1; h <= 4; h++) if (h === 4 || Math.abs(dx) === 3 || !k || k === 6) w.setBlock(x + dx, y + h, z + k, planks);
    w.setBlock(x, y + 1, z, id('door_n_open'));
    w.setBlock(x, y + 2, z, id('door_top_n_open'));
    const p = new Player(cam, w, () => []);
    p.setPosition({ x: x + 0.5, y: y + 1, z: z + dz });
    for (let i = 0; i < 5; i++) p.update(1 / 60, still);
    s.at(p.pos.x, p.pos.y, p.pos.z);
    s.send({ t: 'door', x, y: y + 1, z });
    assert.equal(w.getBlock(x, y + 1, z), id('door_n'), 'die Tür ist zu');
    for (let i = 0; i < 5; i++) p.update(1 / 60, still);
    assert.ok(Math.abs(p.pos.y - (y + 1)) < 0.1, `${dz} m: Füße ${(p.pos.y - y - 1).toFixed(2)} m höher`);
    assert.ok(!p.collides(p.pos.x, p.pos.y, p.pos.z), 'und steckt nirgends fest');
  }
});

test('Bauplan: Türen drehen sich mit und stehen zu, jede Richtung dreht sich', () => {
  const NEXT = { n: 'e', e: 's', s: 'w', w: 'n' };
  const stuck = BLOCKS.filter((b) => b?.dir && planItem(b) && b.shape !== 'window' && BLOCK_BY_KEY[turnKey(b.key)].dir !== NEXT[b.dir]);
  assert.deepEqual(stuck.map((b) => b.key), []);
  const s = hostWorld(),
    [x, y, z] = meadow(s.state),
    w = s.state.world;
  pad(s, x - 8, y, z - 8, 20, 6);
  w.setBlock(x, y + 1, z, id('door_n_open')); // beim Kopieren stand die Tür gerade offen
  w.setBlock(x, y + 2, z, id('door_top_n_open'));
  const plan = turnPlan(copyPlan(w, [x, y + 1, z], [x, y + 2, z]));
  s.at(x + 2.5, y + 1, z + 2.5);
  s.send({ t: 'planBuild', pal: plan.pal, c: plan.c.map((v, i) => v + [x + 4, y + 1, z, 0][i % 4]), pack: { door: 1 } });
  assert.deepEqual([1, 2].map((h) => BLOCKS[w.getBlock(x + 4, y + h, z)]?.key), ['door_e', 'door_top_e']);
  s.send({ t: 'door', x: x + 4, y: y + 1, z });
  assert.equal(BLOCKS[w.getBlock(x + 4, y + 1, z)].key, 'door_e_open');
});

test('Sind alle Plätze für Baupläne voll, wird kein alter Plan verworfen', () => {
  const s = hostWorld(),
    [x, y, z] = meadow(s.state);
  pad(s, x - 2, y, z - 2, 6);
  const ps = { plans: [], activeItem: 'planner', inventory: {} },
    said = [],
    p = Object.assign(Object.create(Planner.prototype), { game: { playerState: ps, state: s.state, sound: nothing, ui: { toast: (t) => said.push(t) } } });
  for (let i = 0; i <= PLAN_SLOTS; i++) {
    p.plan = null;
    p.mark({ x, y, z });
    p.mark({ x: x + 1, y, z });
  }
  assert.equal(ps.plans.length, PLAN_SLOTS);
  assert.equal(ps.plans[0].name, 'Plan 1');
  assert.ok(p.plan, 'der neue Plan ist trotzdem in der Hand');
  assert.match(said.at(-1), /belegt/);
});

test('Türme sind aus jeder Entfernung ganz zu sehen, auch während jemand daran baut', () => {
  const s = hostWorld(),
    w = s.state.world,
    [x, y, z] = meadow(s.state),
    off = { setEnabled() {} };
  const view = () => Object.assign(Object.create(ChunkRenderer.prototype), { world: w, wanted: new Set(), dirty: new Set(), urgent: new Set(), links: new Map(), meshes: new Map(), ver: new Map(), ready: [], inFlight: 0, lavaLights: new Map(), farCache: new Map(), cxMin: -1e6, cxMax: 1e6, czMin: -1e6, czMax: 1e6, farTile: off, farTrunk: off, farCrown: off, farCone: off, bump() {}, disposeEntry() {} });
  const [cx, cz] = [x, z].map((v) => Math.floor(v / 16)),
    watcher = view(),
    at = { x: x + 60.5, y: y + 1, z: z + 0.5 };
  watcher.updateView(at);
  for (let h = y; h <= 90; h++) {
    w.setBlock(x, h, z, id('stone'));
    watcher.onBlockChange(x, h, z);
    watcher.updateView(at);
    assert.ok(watcher.wanted.has(chunkKey(cx, Math.floor(h / 16), cz)), `Block auf Höhe ${h}`);
  }
  for (const d of [0, 20, 40, 60]) {
    const v = view();
    v.updateView({ ...at, x: x + 0.5 + d });
    for (let cy = 0; cy <= 5; cy++) assert.ok(v.wanted.has(chunkKey(cx, cy, cz)), `${d} m weit weg, Ebene ${cy}`);
  }
});

test('Schatzkammern unter Säulenring und Steinkreis: Man kommt zu Fuß wieder heraus', () => {
  /** höchster Stand nach 8 Sekunden Laufen und Springen in eine Richtung */
  const climb = (w, [x, y, z], yaw) => {
    const p = new Player(cam, w, () => []);
    p.setPosition({ x, y, z, yaw });
    let t = 0,
      top = -1e9;
    const run = { moveAxes: () => [0, 1], isDown: (k) => k === 'Space', wasPressed: (k) => k === 'Space' && Math.floor(t * 60) % 30 === 0 };
    for (; t < 8; t += 1 / 60) {
      p.update(1 / 60, run);
      if (p.onGround) top = Math.max(top, p.pos.y);
    }
    return top;
  };
  let seen = 0;
  for (const seed of ['99', '4711']) {
    const ignis = new World(seed, 'ignis', { gen: 9 }),
      ring = ignis.gen.sites.around('large', 0, 0, 9000).map((q) => q.site.ready()).find((q) => q.hoard?.y === q.y - 7);
    if (ring) {
      seen++;
      assert.ok(climb(ignis, [ring.x + 8, ring.y - 8, ring.z + 2.5], Math.PI) >= ring.y, `Säulenring ${seed}`);
    }
    const nexaris = new World(seed, 'nexaris', { gen: 9 }),
      circle = nexaris.gen.sites.around('medium', 0, 0, 6000).map((q) => q.site).find((q) => q.kind === 'circle')?.ready();
    if (circle) {
      seen++;
      for (const [x, y, z, k] of circle.power.on) nexaris.setBlock(x, y, z, k ? id(k) : 0);
      assert.ok(climb(nexaris, [circle.x + 0.5, circle.y - 6, circle.z - 1.5], 0) >= circle.y, `Steinkreis ${seed}`);
    }
  }
  assert.ok(seen >= 2);
});
