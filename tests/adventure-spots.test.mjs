/** Abenteuermodus: kleine Entdeckungen – Monsterlager, überfallener Händler, Schreine */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import { BLESSINGS, SPOT_BACK, SHRINE_REST } from '../src/adventure/Extras.js';
import { gangOf } from '../src/adventure/SpotHost.js';
import { heroStats, MOBS } from '../src/adventure/Rules.js';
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
  return { state, net, host, pl, adv, sites: state.world.gen.sites, run, go, h: adv.hero(pl), send: (m) => adv.handle(pl, m), said: (op) => net.local.filter((m) => m.t === 'spot' && m.op === op) };
}
const S = setup(),
  LIST = S.sites.around('small', 0, 53, 2500).map((q) => q.site),
  of = (s, kind) => {
    const q = LIST.find((o) => o.kind === kind);
    return s.sites.near('small', q.x, q.z);
  };

test('Entdeckungen kommen vor, aber selten, nie in Siedlungen und nicht auf Wegen', () => {
  for (const k of ['camp', 'wagon', 'shrine']) {
    const l = LIST.filter((s) => s.kind === k);
    assert.ok(l.length >= 12 && l.length < 60, `${k}: ${l.length} auf 20 km²`);
    for (const s of l) {
      assert.ok(!S.sites.town(s.x, s.z, 10), k);
      assert.ok(!S.sites.roads.within(s.x, s.z, 6), k);
      assert.ok(s.level >= 1 && s.key === `${s.x},${s.z}`);
      assert.ok(S.sites.guarded(s.x, s.y + 1, s.z), 'nicht abbaubar');
    }
  }
  assert.equal(new Set(LIST.filter((s) => s.bless).map((s) => s.bless)).size, Object.keys(BLESSINGS).length);
});

test('Lager: Gegner stehen frei, Truhe ist zu Fuß durch das Tor erreichbar', () => {
  for (const s of LIST.filter((q) => q.kind === 'camp').slice(0, 6)) {
    const at = [s.x, s.y + 1, s.z - 14 + 4],
      seen = new Set([at.join()]),
      todo = [at];
    while (todo.length) {
      const [x, y, z] = todo.pop();
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const Y = S.adv.floor(x + dx + 0.5, z + dz + 0.5, y, 1.8, 1, 3);
        if (Y === null || Math.hypot(x + dx - s.x, z + dz - s.z) > 14) continue;
        const n = [x + dx, Y, z + dz].join();
        if (!seen.has(n)) seen.add(n), todo.push([x + dx, Y, z + dz]);
      }
    }
    assert.ok(seen.has([s.x, s.y + 1, s.z + 7].join()), `Truhe ${s.key}`);
    for (const f of s.foes) assert.ok(seen.has([Math.floor(f.x), f.y, Math.floor(f.z)].join()), `Gegner ${s.key} ${[f.x - s.x, f.z - s.z]}`);
  }
  for (const s of LIST) if (s.kind === 'camp' || s.kind === 'wagon') for (const k of gangOf(s)) assert.ok(MOBS[k].from <= s.level);
});

test('Lager räumen: Truhe erst danach, für jeden einmal, später kommen neue Gegner', () => {
  const s = setup(),
    c = of(s, 'camp').ready();
  s.pl.adv.safeTo = 1e9;
  s.go(c.chest, 0, -1);
  s.run(0.4);
  const foes = () => [...s.adv.mobs.values()].filter((m) => m.spot === c.key);
  assert.ok(foes().length >= 5 && foes().filter((m) => m.e === 1).length === 1);
  s.send({ t: 'hSpot' });
  assert.equal(s.h.bag.length, 0);
  for (const m of foes()) {
    m.hate[s.pl.id] = 1;
    s.adv.slay(m);
  }
  assert.equal(s.said('won').length, 1);
  const gold = s.h.gold,
    bag = s.h.bag.length;
  s.send({ t: 'hSpot' });
  s.send({ t: 'hSpot' });
  assert.ok(s.h.gold > gold && s.h.bag.length === bag + 1);
  s.run(1);
  assert.equal(foes().length, 0);
  s.state.meta.spots[c.key].at -= SPOT_BACK + 1;
  s.run(1);
  assert.equal(foes().length, 0, 'nicht, solange jemand dort steht');
  s.pl.p[0] += 60;
  s.run(1);
  assert.ok(foes().length >= 5);
  s.pl.p[0] += 200;
  s.run(1);
  assert.equal(foes().length, 0, 'weit weg verschwinden sie');
});

test('Händler retten: Dank erst, wenn die Angreifer weg sind', () => {
  const s = setup(),
    c = of(s, 'wagon').ready();
  s.pl.adv.safeTo = 1e9;
  s.go(c.npcs[0], 0, -1.5);
  s.run(0.4);
  s.send({ t: 'hSpot' });
  assert.equal(s.h.gold, 0);
  const foes = [...s.adv.mobs.values()].filter((m) => m.spot === c.key);
  assert.ok(foes.length >= 3);
  for (const m of foes) {
    m.hate[s.pl.id] = 1;
    s.adv.slay(m);
  }
  const gold = s.h.gold;
  s.send({ t: 'hSpot' });
  assert.ok(s.h.gold >= gold + 30);
});

test('Schrein: Segen stärkt neben dem Essen, läuft ab, und der Schrein ruht danach', () => {
  const s = setup(),
    c = of(s, 'shrine').ready(),
    q = BLESSINGS[c.bless];
  s.go(c.stone, 0, -2);
  s.send({ t: 'hSpot' });
  assert.equal(s.h.bless.k, c.bless);
  const base = heroStats({ ...s.h, bless: null }),
    now = heroStats(s.h);
  assert.ok(now.max > base.max || now.maxHp > base.maxHp || now.stam > base.stam || now.learn > base.learn, q.name);
  // zusammen mit einem Gericht zählt beides
  const both = heroStats({ ...s.h, level: 20, bless: { k: 'might', left: 9 }, meal: { k: 'roast', left: 9 } }),
    one = heroStats({ ...s.h, level: 20, bless: null, meal: { k: 'roast', left: 9 } });
  assert.ok(both.max > one.max);
  s.h.bless.left = 0.1;
  s.run(0.3);
  assert.equal(s.h.bless, null);
  s.send({ t: 'hSpot' });
  assert.equal(s.h.bless, null, 'ruht noch');
  s.state.meta.spots[c.key].rest.p0 -= SHRINE_REST + 1;
  s.send({ t: 'hSpot' });
  assert.ok(s.h.bless);
});

test('Texte der Entdeckungen gibt es auf Englisch', () => {
  globalThis.document ??= { documentElement: {}, body: null };
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  const words = ['Monsterlager', 'Überfallener Händler', 'Der Schrein schöpft neue Kraft: noch 12 min.', ...Object.values(BLESSINGS).flatMap((q) => [q.name, q.place, q.text, `Segen empfangen: ${q.text}`, `${q.place} · schöpft neue Kraft (3 min)`])];
  assert.deepEqual(words.filter((w) => tr(w) === w), []);
});
