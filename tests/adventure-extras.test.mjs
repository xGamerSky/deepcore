/** Abenteuermodus: Kochen am Lagerfeuer und Edelsteine für Waffen */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import * as R from '../src/adventure/Rules.js';
import { MEALS, GEMS, GEM_MAX, gemCost } from '../src/adventure/Extras.js';
import { FOOD } from '../src/adventure/Quests.js';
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
function setup(names = ['host']) {
  const state = WorldState.create({ name: 'Test', seed: '4711', hostName: 'Host', mode: 'adventure' }),
    net = new Net(),
    host = new HostManager({ state, net, profile: { name: 'Host', profileId: 'p0' }, remotePlayers: { applyList() {} } });
  names.forEach((id, i) => host.addPlayer(id, { profileId: 'p' + i, name: id, loadout: {} }));
  const pls = names.map((id) => host.players.get(id)),
    adv = host.adventure;
  adv.populate = () => {};
  const run = (s) => {
    for (let i = 0; i < s; i += 0.05) {
      for (const pl of pls) pl.lastActive = performance.now();
      host.update(0.05);
    }
  };
  return { state, net, host, pls, adv, sites: state.world.gen.sites, run, h: (i) => adv.hero(pls[i]), said: (t) => net.local.filter((m) => m.t === t) };
}
const atFire = (s, pl, dx = 2) => {
  const f = s.sites.cell('start', 0, 0).ready().cook;
  pl.p = [f.x + dx, f.y, f.z];
};

test('Jede Siedlung hat eine Feuerstelle, an die man herankommt', () => {
  const s = setup();
  const kinds = new Set();
  for (const size of ['start', 'medium', 'large'])
    for (const { site } of s.sites.around(size, 0, 0, 5200)) {
      if (!site.safe) continue;
      const f = site.ready().cook;
      assert.ok(f, site.kind);
      kinds.add(site.kind);
      let free = 0;
      for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const q = [Math.floor(f.x) + x, f.y, Math.floor(f.z) + z];
        if (!s.adv.solid(q[0], q[1], q[2]) && !s.adv.solid(q[0], q[1] + 1, q[2]) && s.adv.solid(q[0], q[1] - 1, q[2])) free++;
        assert.ok(s.sites.fireAt(q[0] + 0.5, q[1], q[2] + 0.5), `${site.kind}: in Reichweite`);
      }
      assert.equal(free, 4, `${site.kind} ${site.name}: rundum Platz`);
      for (const n of site.npcs) assert.ok(Math.hypot(n.x - f.x, n.z - f.z) > 3.6, `${site.kind}: ${n.role} steht im Feuer`);
    }
  assert.deepEqual([...kinds].sort(), ['castle1', 'castle2', 'castle3', 'suburb', 'village']);
});

test('Kochen: braucht Feuer und Zutaten, wirkt auf Zeit und auch für Mitspieler am Feuer', () => {
  const s = setup(['host', 'mia', 'tom']),
    [a, b, c] = s.pls,
    base = R.heroStats(s.h(0));
  Object.assign(s.h(0).food, { shroom: 4, herb: 5, berry: 1 });
  a.p = [500, 40, 500];
  s.adv.handle(a, { t: 'hCook', k: 'stew' });
  assert.equal(s.h(0).meal, null, 'ohne Feuer geht es nicht');
  atFire(s, a);
  atFire(s, b, -2);
  c.p = [a.p[0] + 30, a.p[1], a.p[2]];
  s.adv.handle(a, { t: 'hCook', k: 'roast' });
  assert.equal(s.h(0).meal, null, 'kein Fleisch');
  s.adv.handle(a, { t: 'hCook', k: 'constructor' });
  s.adv.handle(a, { t: 'hCook', k: 'stew' });
  assert.equal(s.h(0).meal.k, 'stew');
  assert.equal(s.h(1).meal.k, 'stew', 'isst mit');
  assert.equal(s.h(2).meal, null, 'zu weit weg');
  assert.deepEqual([s.h(0).food.shroom, s.h(0).food.herb], [1, 4]);
  assert.equal(R.heroStats(s.h(0)).maxHp, Math.round(base.maxHp * 1.15));
  assert.equal(s.h(0).hp, R.heroStats(s.h(0)).maxHp, 'das zusätzliche Leben ist gleich da');
  const n = s.h(0).potions;
  s.adv.handle(a, { t: 'hCook', k: 'potion' });
  assert.equal(s.h(0).potions, n + 1);
  assert.equal(s.h(1).potions, n, 'Tränke teilt man nicht');
  // gespeichert und geladen läuft es weiter
  assert.equal(R.loadHero(JSON.parse(JSON.stringify(s.h(0)))).meal.k, 'stew');
  assert.equal(R.loadHero({ ...s.h(0), meal: { k: 'potion', left: 5 } }).meal, null);
  s.h(0).meal.left = 1;
  s.run(1.5);
  assert.equal(s.h(0).meal, null);
  assert.ok(s.h(0).hp <= base.maxHp);
});

const beast = (s, pl, over = {}) => {
  const m = { id: 9000 + s.adv.mobs.size, k: 'orc', l: 5, e: 0, x: pl.p[0], y: pl.p[1], z: pl.p[2] + 1.5, yaw: 0, hx: pl.p[0], hz: pl.p[2], vx: 0, vz: 0, stun: 0, wait: 9, t: 1, s: 'idle', hate: {}, hp: 1e6, max: 1e6, poise: 0, poiseAt: -99, ...over };
  s.adv.mobs.set(m.id, m);
  return m;
};

test('Edelsteine: einsetzen, schleifen, herauslösen und beim Verkaufen zurückbekommen', () => {
  const s = setup(),
    [a] = s.pls,
    h = s.h(0),
    w = h.gear.weapon;
  Object.assign(h.gems, { fire: 9, ice: 1 });
  h.gold = 100000;
  a.p = [500, 40, 500];
  s.adv.handle(a, { t: 'hGem', id: w.id, k: 'fire' });
  assert.equal(w.g, undefined, 'nur beim Schmied');
  const smith = s.sites.cell('start', 0, 0).ready().npcs.find((n) => n.role === 'smith');
  a.p = [smith.x, smith.y, smith.z];
  s.adv.handle(a, { t: 'hGem', id: w.id, k: 'toString' });
  assert.equal(w.g, undefined);
  for (let i = 0; i < 5; i++) s.adv.handle(a, { t: 'hGem', id: w.id, k: i ? 'ice' : 'fire' });
  assert.deepEqual(w.g, { k: 'fire', n: GEM_MAX }, 'die Sorte bleibt, bis man sie herauslöst');
  assert.equal(h.gems.fire, 9 - 6);
  assert.equal(gemCost(w), null);
  assert.deepEqual(R.loadHero(JSON.parse(JSON.stringify(h))).gear.weapon.g, w.g);
  assert.notEqual(R.loadHero({ ...h, gear: { weapon: { ...w, g: { k: 'fire', n: 99 } } } }).gear.weapon.id, w.id, 'erfundene Stufen gelten nicht');
  s.adv.handle(a, { t: 'hGem', id: w.id, out: true });
  assert.equal(w.g, undefined);
  assert.equal(h.gems.fire, 9);
  const bow = R.makeItem(() => 0, 1, { slot: 'weapon', weapon: 'sword', rarity: 0 });
  h.bag.push(bow);
  s.adv.handle(a, { t: 'hGem', id: bow.id, k: 'ice' });
  s.adv.handle(a, { t: 'hScrap', all: true });
  assert.ok(h.bag.includes(bow), 'Waffen mit Stein fallen nicht unter „Schwächeres“');
  s.adv.handle(a, { t: 'hScrap', id: bow.id });
  assert.equal(h.gems.ice, 1);
});

test('Edelsteine wirken im Kampf: Brand, Kälte, Lebensraub', () => {
  const s = setup(),
    [a] = s.pls,
    h = s.h(0),
    w = h.gear.weapon;
  a.p = [500, 40, 500];
  const m = beast(s, a);
  w.g = { k: 'fire', n: 3 };
  for (let i = 0; i < 40 && !m.gem; i++) s.adv.strike(a, m, 1);
  assert.equal(m.gem.k, 'burn');
  const hp = m.hp;
  s.adv.tickDots(1.01, s.pls);
  assert.ok(m.hp < hp);
  w.g = { k: 'ice', n: 3 };
  const pace = s.adv.pace(m);
  s.adv.strike(a, m, 1);
  assert.ok(Math.abs(s.adv.pace(m) - pace * 0.55) < 1e-9);
  const boss = beast(s, a, { e: 2, l: 5, poise: 300 });
  s.adv.strike(a, boss, 1);
  assert.ok(s.adv.pace(boss) > pace * 0.7, 'Endgegner spüren weniger');
  s.adv.time += 3;
  assert.equal(s.adv.pace(m), pace);
  w.g = { k: 'blood', n: 3 };
  h.hp = 20;
  s.adv.strike(a, m, 50);
  const max = R.heroStats(h).maxHp;
  assert.ok(h.hp > 20 && h.hp <= 20 + max * 0.03 + 1e-9, `${h.hp}`);
});

test('Tiere geben Fleisch, Monster nicht', () => {
  const s = setup(),
    [a] = s.pls;
  a.p = [500, 40, 500];
  const calm = Object.keys(R.MOBS).find((k) => R.MOBS[k].temper === 'calm');
  s.adv.slay(beast(s, a));
  assert.equal(s.h(0).food.meat, 0);
  s.adv.slay(beast(s, a, { k: calm }));
  assert.ok(s.h(0).food.meat >= 1);
});

test('Gerichte und Edelsteine sind übersetzt, alle Zutaten gibt es', () => {
  for (const m of Object.values(MEALS)) for (const f of Object.keys(m.need)) assert.ok(FOOD[f]);
  globalThis.document ??= { documentElement: {}, body: null };
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  {
    const all = [...Object.values(MEALS).flatMap((m) => [m.name, m.text]), ...Object.values(FOOD).map((f) => f.name), ...Object.values(GEMS).flatMap((g) => [g.name, g.text(5)])];
    for (const x of all) assert.notEqual(tr(x), x, x);
  }
});
