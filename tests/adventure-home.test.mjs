/** Abenteuermodus: Ansehen bei Siedlungen und das eigene Haus */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import { RANKS, HOUSE, HOUSE_RANK, GARDEN_REST, RESTED, fairPrice, housePrice, rankOf } from '../src/adventure/Home.js';
import { heroStats, loadHero, makeItem, potionPrice } from '../src/adventure/Rules.js';
import { dayInfo } from '../src/core/DayCycle.js';
import { tr, setLanguage } from '../src/core/i18n.js';

class Net extends Emitter {
  constructor() {
    super();
    Object.assign(this, { localId: 'host', isHost: true, peers: new Map(), local: [] });
  }
  sendTo(id, msg) {
    this.local.push({ to: id, ...msg });
  }
  deliverLocal(msg) {
    this.local.push(msg);
  }
  broadcast(msg, { includeLocal = false } = {}) {
    if (includeLocal) this.local.push(msg);
  }
}
function setup() {
  const state = WorldState.create({ name: 'Test', seed: '4711', hostName: 'Host', mode: 'adventure' }),
    net = new Net(),
    host = new HostManager({ state, net, profile: { name: 'Host', profileId: 'p0' }, remotePlayers: { applyList() {} } });
  host.addPlayer('host', { profileId: 'p0', name: 'Host', loadout: {} });
  const pl = host.players.get('host'),
    adv = host.adventure;
  adv.populate = () => {};
  const run = (s) => {
    for (let i = 0; i < s; i += 0.05) {
      pl.lastActive = performance.now();
      host.update(0.05);
    }
  };
  const go = (p, dx = 0, dz = 0) => (pl.p = [p.x + dx, p.y, p.z + dz]);
  return { state, net, host, pl, adv, sites: state.world.gen.sites, run, go, h: adv.hero(pl), send: (m) => adv.handle(pl, m), said: (op) => net.local.filter((m) => m.t === 'home' && m.op === op) };
}
const town = (s) => s.sites.town(0, 53).ready();

test('Jede Siedlung hat ein Haus zu verkaufen: Schild, Truhe, Bett und Garten sind zu Fuß erreichbar', () => {
  const s = setup(),
    kinds = new Set();
  for (const size of ['start', 'medium', 'large'])
    for (const { site } of s.sites.around(size, 0, 0, 5200)) {
      if (!site.safe || kinds.has(site.kind)) continue;
      kinds.add(site.kind);
      const q = site.ready().house;
      assert.ok(q, site.kind);
      const at = [Math.floor(q.sign.x), q.sign.y, Math.floor(q.sign.z)],
        seen = new Set([at.join()]),
        todo = [at];
      while (todo.length) {
        const [x, y, z] = todo.pop();
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const Y = s.adv.floor(x + dx + 0.5, z + dz + 0.5, y, 1.8, 1, 3);
          if (Y === null || Math.hypot(x + dx - q.sign.x, z + dz - q.sign.z) > 16) continue;
          const n = [x + dx, Y, z + dz];
          if (!seen.has(n.join())) seen.add(n.join()), todo.push(n);
        }
      }
      assert.ok(seen.size > 60, `${site.kind}: Schild steht frei`);
      for (const k of ['chest', 'bed', 'garden']) assert.ok(seen.has([Math.floor(q[k].x), q[k].y, Math.floor(q[k].z)].join()), `${site.kind}: ${k}`);
    }
  assert.deepEqual([...kinds].sort(), ['castle1', 'castle2', 'castle3', 'suburb', 'village']);
});

test('Ansehen wächst mit Aufträgen und senkt die Preise', () => {
  const s = setup(),
    k = town(s).key,
    i = town(s).npcs.findIndex((n) => n.role === 'merchant'),
    n = town(s).npcs[i];
  s.h.level = 20;
  s.adv.towns.finish(s.pl, { id: 'x', npc: `${k}:2`, type: 'dungeon', gold: 0, xp: 0, need: 1, have: 1 });
  assert.equal(rankOf(s.h, k), 0);
  s.adv.towns.finish(s.pl, { id: 'x', npc: `${k}:2`, type: 'gather', what: 'apple', gold: 0, xp: 0, need: 0, have: 1 });
  assert.equal(rankOf(s.h, k), 1);
  assert.equal(s.said('rank').length, 1);
  s.h.fame[k] = RANKS.at(-1).from;
  const price = potionPrice(s.h.level);
  assert.equal(fairPrice(price, s.h, k), Math.round(price * 0.8));
  s.pl.p = [n.x, n.y, n.z + 1];
  s.h.gold = 1000;
  s.h.potions = 0;
  s.send({ t: 'hBuy', npc: `${k}:${i}`, potion: 1 });
  assert.equal(s.h.gold, 1000 - fairPrice(price, s.h, k));
  assert.equal(fairPrice(100, s.h, 'woanders'), 100);
});

test('Haus kaufen und ausbauen: nur als Freund, mit genug Gold und am Schild', () => {
  const s = setup(),
    t = town(s),
    q = t.house,
    buy = () => s.send({ t: 'hHouse', op: 'buy' });
  s.h.gold = 1e5;
  s.go(q.sign);
  buy();
  assert.deepEqual(s.h.houses, {}, 'noch fremd');
  s.h.fame[t.key] = RANKS[HOUSE_RANK].from;
  s.h.gold = 1;
  buy();
  assert.deepEqual(s.h.houses, {}, 'zu wenig Gold');
  s.h.gold = 1e5;
  s.go(q.sign, 30);
  buy();
  assert.deepEqual(s.h.houses, {}, 'zu weit weg');
  s.go(q.sign);
  buy();
  assert.equal(s.h.houses[t.key], 1);
  assert.equal(s.h.gold, 1e5 - housePrice(t.tier, 0));
  s.go(q.chest);
  buy();
  buy();
  buy();
  assert.equal(s.h.houses[t.key], HOUSE.length);
  assert.deepEqual(loadHero(JSON.parse(JSON.stringify(s.h))).houses, s.h.houses);
});

test('Truhe, Bett und Garten', () => {
  const s = setup(),
    t = town(s),
    q = t.house;
  s.go(q.chest);
  s.h.bag = Array.from({ length: 22 }, (_, i) => ({ ...makeItem(Math.random, 1, { slot: 'boots' }), id: `i${i}` }));
  s.send({ t: 'hHouse', op: 'put', id: 'i0' });
  assert.equal(s.h.stash.length, 0, 'kein Haus');
  s.h.houses[t.key] = 1;
  for (let i = 0; i < 22; i++) s.send({ t: 'hHouse', op: 'put', id: `i${i}` });
  assert.deepEqual([s.h.stash.length, s.h.bag.length], [HOUSE[0].stash, 2]);
  s.send({ t: 'hHouse', op: 'take', id: 'i3' });
  s.send({ t: 'hHouse', op: 'take', id: 'i3' });
  assert.deepEqual([s.h.stash.length, s.h.bag.length], [HOUSE[0].stash - 1, 3]);
  assert.equal(loadHero(JSON.parse(JSON.stringify(s.h))).stash.length, HOUSE[0].stash - 1);
  // schlafen
  s.go(q.bed);
  s.h.hp = 5;
  s.state.meta.dayTime = 900;
  assert.ok(dayInfo(900).night);
  s.pl.adv.hitAt = -99;
  const was = heroStats(s.h).learn;
  s.send({ t: 'hHouse', op: 'sleep' });
  assert.equal(s.h.hp, heroStats(s.h).maxHp);
  assert.ok(heroStats(s.h).learn > was && !dayInfo(s.state.meta.dayTime).night);
  s.h.rest.left = 0.1;
  s.run(0.3);
  assert.equal(s.h.rest, null);
  // Garten erst nach dem Ausbau
  s.go(q.garden);
  s.send({ t: 'hHouse', op: 'garden' });
  assert.equal(s.h.food.apple, 0);
  s.h.houses[t.key] = 2;
  s.send({ t: 'hHouse', op: 'garden' });
  s.send({ t: 'hHouse', op: 'garden' });
  assert.equal(s.h.food.apple, HOUSE[1].garden);
  s.h.garden[t.key] -= GARDEN_REST + 1;
  s.send({ t: 'hHouse', op: 'garden' });
  assert.equal(s.h.food.apple, HOUSE[1].garden * 2);
});

test('Texte zu Ansehen und Haus gibt es auf Englisch', () => {
  globalThis.document ??= { documentElement: {}, body: null };
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  const words = [...RANKS.flatMap((r) => [r.name, `Du bist hier jetzt ${r.name}: 5 % Nachlass`]), ...HOUSE.map((q) => q.text), RESTED.rest.name, RESTED.rest.text, 'Dein Haus in Birkenhain', 'Dafür musst du in Birkenhain mindestens „Freund“ sein.', 'Truhe 1 / 20 · Tasche 3 / 30'];
  assert.deepEqual(words.filter((w) => tr(w) === w), []);
});
