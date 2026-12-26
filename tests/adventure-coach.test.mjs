/** Abenteuermodus: Kutsche zwischen besuchten Siedlungen und Aufhelfen nach einer Niederlage */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import * as R from '../src/adventure/Rules.js';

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
const coachOf = (site) => {
  const i = site.ready().npcs.findIndex((n) => n.role === 'coachman');
  return { i, n: site.npcs[i], key: `${site.key}:${i}` };
};

test('In jeder Siedlung steht eine Kutsche auf freiem, ebenem Boden', () => {
  const s = setup();
  for (const size of ['start', 'medium', 'large'])
    for (const { site } of s.sites.around(size, 0, 0, 3000)) {
      if (!site.safe) continue;
      const c = site.ready().coach,
        { n } = coachOf(site);
      assert.ok(c && n, site.name);
      for (let x = -3; x <= 3; x++)
        for (let z = -1; z <= 1; z++) {
          const at = [Math.floor(c.x) + x, c.y, Math.floor(c.z) + z];
          for (let y = 0; y < 3; y++) assert.ok(!s.adv.solid(at[0], at[1] + y, at[2]), `${site.kind} ${site.name}: ${x},${y},${z} ist zugebaut`);
          assert.ok(s.adv.solid(at[0], at[1] - 1, at[2]), `${site.kind}: Boden`);
        }
      for (let y = 0; y < 2; y++) assert.ok(!s.adv.solid(Math.floor(n.x) - 2, n.y + y, Math.floor(n.z)), `${site.kind}: Ankunft frei`);
    }
});

test('Die Kutsche fährt nur gegen Gold und nur zu besuchten Siedlungen', () => {
  const s = setup(),
    [pl] = s.pls,
    h = s.h(0),
    start = s.sites.town(0, 53),
    to = s.sites.roads.links(start)[0].b,
    c = coachOf(start);
  pl.p = [c.n.x, c.n.y, c.n.z - 1];
  s.run(1);
  assert.deepEqual(h.seen, [start.key], 'das Startdorf kennt man');
  h.gold = 500;
  const ride = () => s.adv.handle(pl, { t: 'hTravel', npc: c.key, to: to.key });
  ride();
  assert.equal(s.said('travel').length, 0, 'unbekanntes Ziel');
  h.seen.push(to.key);
  h.gold = 0;
  ride();
  assert.equal(s.said('travel').length, 0, 'ohne Gold');
  h.gold = 500;
  pl.adv.hitAt = s.adv.time;
  ride();
  assert.equal(s.said('travel').length, 0, 'nicht im Kampf');
  s.run(R.COACH_CALM + 1);
  ride();
  assert.equal(s.said('travel').length, 1);
  assert.equal(h.gold, 500 - R.farePrice(Math.hypot(to.x - start.x, to.z - start.z), h.level));
  assert.equal(s.sites.town(pl.p[0], pl.p[2]).key, to.key);
  s.run(1);
  assert.equal(h.home.n, to.name);
  assert.deepEqual(R.loadHero(JSON.parse(JSON.stringify(h))).seen, h.seen);
  assert.deepEqual(R.loadHero({ ...h, seen: ['x', 4, '1,2'] }).seen, ['1,2']);
});

test('Aufhelfen: nur aus der Nähe, ein Treffer bricht ab, sonst steht der Mitspieler ohne Kosten wieder auf', () => {
  const s = setup(['host', 'b']),
    [a, b] = s.pls,
    at = s.state.base.home;
  a.p = [at.x, at.y, at.z];
  b.p = [at.x + 10, at.y, at.z];
  s.run(4);
  const h = s.h(1);
  h.gold = 100;
  s.adv.hurt(b, 1e6, 1, { x: at.x, z: at.z, name: 'Test' });
  assert.equal(h.hp, 0);
  assert.equal(s.said('heroDown').at(-1).help, R.RESCUE.time);
  const help = () => s.adv.handle(a, { t: 'hRescue', id: 'b' });
  help();
  assert.equal(b.adv.rescue, null, 'zu weit weg');
  b.p = [at.x + 2, at.y, at.z];
  help();
  assert.ok(b.adv.rescue);
  s.run(1);
  s.adv.hurt(a, 5, 1, { x: at.x, z: at.z });
  s.run(3);
  assert.equal(h.hp, 0, 'Treffer bricht ab');
  help();
  s.run(R.RESCUE.wait + 0.3);
  assert.ok(h.hp > 0 && h.hp < R.heroStats(h).maxHp);
  assert.equal(h.gold, 100);
  assert.equal(s.said('heroUp').at(-1).by, 'host');
});

test('Zu spät: Nach 20 Sekunden geht es nur noch in der Siedlung weiter; allein gibt es keine Wartezeit', () => {
  const s = setup(['host', 'b']),
    [a, b] = s.pls,
    at = s.state.base.home;
  for (const p of s.pls) p.p = [at.x, at.y, at.z];
  s.run(4);
  s.adv.hurt(b, 1e6, 1, { x: at.x, z: at.z });
  s.run(R.RESCUE.time + 1);
  s.adv.handle(a, { t: 'hRescue', id: 'b' });
  assert.equal(b.adv.rescue, null);
  s.adv.hurt(a, 1e6, 1, { x: at.x, z: at.z });
  assert.equal(s.said('heroDown').at(-1).help, 0, 'niemand mehr auf den Beinen');
  s.adv.handle(b, { t: 'hRespawn' });
  assert.ok(s.h(1).hp > 0);
});
