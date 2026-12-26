/** Abenteuermodus: große Dungeons mit vielen Räumen, Platz für jeden Gegner, Fundtruhen und Endgegner in ihrer Halle */
import test from 'node:test';
import assert from 'node:assert/strict';
import { WorldState } from '../src/world/WorldState.js';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { Emitter } from '../src/core/util.js';
import { THEMES } from '../src/adventure/world/Dungeons.js';
import { DEEP } from '../src/adventure/world/DeepDungeons.js';
import { BACK } from '../src/adventure/Extras.js';
import { mobBody } from '../src/adventure/Rules.js';

class Net extends Emitter {
  constructor() {
    super();
    Object.assign(this, { localId: 'host', isHost: true, peers: new Map(), local: [] });
  }
  sendTo(id, msg) {
    this.local.push({ to: id, ...msg });
  }
  deliverLocal() {}
  broadcast() {}
}
function setup(seed) {
  const state = WorldState.create({ name: 'Test', seed, hostName: 'Host', mode: 'adventure' }),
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
  return { state, net, host, pl, adv, run, sites: state.world.gen.sites, h: adv.hero(pl) };
}
/** Felder, die ein Körper dieser Breite und Höhe zu Fuß erreicht */
function walk(s, from, h, r, reach = 115) {
  const first = [Math.floor(from.x), Math.round(from.y), Math.floor(from.z)],
    seen = new Set([first.join()]),
    todo = [first];
  while (todo.length) {
    const [x, y, z] = todo.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (Math.max(Math.abs(x + dx - from.x), Math.abs(z + dz - from.z)) > reach) continue;
      // draußen nur rund um den Eingang
      if (y > from.y - 6 && from.yaw !== undefined && Math.max(Math.abs(x - from.x), Math.abs(z - from.z)) > 24) continue;
      const Y = s.adv.floor(x + dx + 0.5, z + dz + 0.5, y, h, 1, 3),
        k = [x + dx, Y, z + dz].join();
      if (Y === null || seen.has(k) || (r > 0.55 && !s.adv.room(x + dx + 0.5, Y, z + dz + 0.5, r, h))) continue;
      seen.add(k);
      todo.push([x + dx, Y, z + dz]);
    }
  }
  return (p, d = 1) => {
    for (let x = -d; x <= d; x++) for (let z = -d; z <= d; z++) for (let y = -1; y <= 1; y++) if (seen.has([Math.floor(p.x) + x, Math.round(p.y) + y, Math.floor(p.z) + z].join())) return true;
    return false;
  };
}
/** alle Dungeons rund um das Startdorf */
const all = (s, dist) => ['start', 'medium'].flatMap((k) => s.sites.around(k, 0, 53, dist)).map((o) => o.site).filter((o) => o.kind === 'dungeon');

test('Dungeons haben viele Räume, alles darin ist zu Fuß erreichbar, der Endgegner hat eine große Halle', () => {
  const themes = new Set();
  let n = 0;
  for (const seed of ['4711', 'Birke', '99']) {
    const s = setup(seed),
      count = {};
    for (const site of all(s, 6500)) {
      if ((count[site.theme] = (count[site.theme] || 0) + 1) > 1) continue;
      const d = site.ready().dungeon,
        name = `${seed} ${site.theme} ${site.key}`,
        at = walk(s, d.entry, 1.8, 0.3),
        deep = d.deep.runes.length > 0;
      themes.add(site.theme);
      n++;
      assert.ok(d.rooms.length >= 8, `${name}: ${d.rooms.length} Räume`);
      assert.ok(d.rooms.every((q) => q.h >= 8 && q.hx >= 7 && q.hz >= 7), `${name}: kleiner Raum`);
      assert.ok(d.spawns.length >= 12 && d.finds.length >= 3, `${name}: ${d.spawns.length} Gegner, ${d.finds.length} Truhen`);
      for (const q of d.spawns) assert.ok(at(q), `${name}: Gegner ${q.k} ${[q.x - site.x, q.y - site.y, q.z - site.z]}`);
      for (const q of d.finds) assert.ok(at(q, 2), `${name}: Truhe ${[q.x - site.x, q.y - site.y, q.z - site.z]}`);
      for (const q of d.deep.traps) assert.ok(at(q), `${name}: Falle`);
      if (d.deep.hoard) assert.ok(at(d.deep.looseAt) && !at(d.deep.hoard), `${name}: Geheimkammer`);
      if (!deep) assert.ok(at(d.boss) && at(d.chest, 2), `${name}: Endgegner`);
      // jeder Gegner steht frei, auch als Anführer
      for (const q of d.spawns) {
        const B = mobBody(q.k, 1, site.level + 5);
        assert.ok(s.adv.floor(q.x, q.z, q.y, B.h, 1, 1) !== null && s.adv.room(q.x, q.y, q.z, B.r, B.h), `${name}: ${q.k} eingeklemmt`);
      }
      // in der Halle: doppelt so hoch wie der Endgegner, rundherum Platz für seinen Ansturm
      const B = mobBody(d.boss.k, 2, site.level + 5),
        hall = walk(s, d.boss, B.h, B.r, 40);
      for (let y = 0; y < Math.ceil(B.top * 1.5); y++) assert.ok(!s.adv.solid(Math.floor(d.boss.x), d.boss.y + y, Math.floor(d.boss.z)), `${name}: Decke bei ${y}`);
      for (const [x, z] of [[8, 0], [-8, 0], [0, 8], [0, -8], [6, 6], [-6, -6], [6, -6], [-6, 6]]) assert.ok(hall({ x: d.boss.den.x + x, y: d.boss.y, z: d.boss.den.z + z }, 0), `${name}: Kampfplatz ${x} ${z}`);
    }
  }
  assert.deepEqual([...themes].sort(), THEMES.map((t) => t.key).sort());
  assert.ok(DEEP.length === 4 && n > 20, `${n} Dungeons geprüft`);
});

test('Auch der größte Anführer kommt aus seinem Raum heraus bis zur Halle', () => {
  const s = setup('4711'),
    seen = new Set();
  for (const site of all(s, 6500)) {
    if (seen.has(site.theme)) continue;
    seen.add(site.theme);
    const d = site.ready().dungeon,
      big = d.spawns.filter((q) => mobBody(q.k, 1, site.level + 1).r > 0.9);
    if (!big.length || d.deep.runes.length) continue;
    const B = mobBody(big[0].k, 1, site.level + 1),
      at = walk(s, d.boss, B.h, B.r, 180);
    const stuck = big.filter((q) => !at(q, 1));
    assert.deepEqual(stuck.map((q) => [q.k, d.rooms.find((o) => Math.abs(o.x - q.x) <= o.hx + 1 && Math.abs(o.z - q.z) <= o.hz + 1)?.kind, q.x - site.x, q.z - site.z]), [], site.theme);
  }
});

test('Endgegner bleibt in seiner Halle und kehrt um, wenn man flieht', () => {
  const s = setup('4711'),
    site = all(s, 600)[0].ready(),
    d = site.dungeon,
    den = d.boss.den;
  s.pl.adv.safeTo = 1e9;
  s.h.hp = 1e6;
  s.pl.p = [d.boss.x + 4, d.boss.y, d.boss.z];
  s.run(0.3);
  const m = [...s.adv.mobs.values()].find((o) => o.e === 2);
  for (const o of [...s.adv.mobs.values()]) if (o !== m) s.adv.mobs.delete(o.id);
  s.run(1);
  assert.equal(m.target, 'host');
  s.pl.adv.safeTo = 1e9;
  for (const [x, z] of [[den.h + 9, 0], [0, den.h + 9], [-den.h - 9, 0], [0, -den.h - 9]]) {
    m.target = 'host';
    m.home = false;
    s.pl.p = [den.x + x, den.y, den.z + z];
    for (let i = 0; i < 100; i++) {
      s.run(0.05);
      s.pl.adv.safeTo = 1e9;
      assert.ok(Math.max(Math.abs(m.x - den.x), Math.abs(m.z - den.z)) <= den.h, 'verlässt die Halle');
    }
    s.run(2);
    assert.equal(m.target, null);
  }
  s.pl.p = [d.entry.x, d.entry.y, d.entry.z];
  for (let i = 0; i < 80 && m.home; i++) s.run(0.25);
  assert.equal(m.home, false);
  assert.ok(m.hp > 0);
});

test('Endgegner finden aus jeder Ecke ihrer Halle zurück, auch hinter Säulen und Kisten hervor', () => {
  const s = setup('4711'),
    seen = new Set();
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (const site of all(s, 6000)) {
    if (seen.has(site.theme)) continue;
    seen.add(site.theme);
    const d = site.ready().dungeon,
      den = d.boss.den;
    s.pl.adv.safeTo = 1e9;
    s.pl.p = [d.boss.x + 4, d.boss.y, d.boss.z];
    s.run(0.3);
    const m = [...s.adv.mobs.values()].find((o) => o.e === 2);
    for (const o of [...s.adv.mobs.values()]) if (o !== m) s.adv.mobs.delete(o.id);
    s.pl.p = [d.entry.x, d.entry.y, d.entry.z];
    const B = mobBody(m.k, 2, m.l);
    for (let n = 0, t = 0; n < 8 && t < 2000; t++) {
      const x = den.x + (rnd() * 2 - 1) * (den.h - 2),
        z = den.z + (rnd() * 2 - 1) * (den.h - 2),
        y = s.adv.floor(x, z, d.boss.y, B.h, 3, 3);
      if (y === null || !s.adv.room(x, y, z, B.r, B.h) || Math.hypot(x - m.hx, z - m.hz) < 9) continue;
      n++;
      Object.assign(m, { x, y, z, target: null, home: true, homeT: 0, way: null });
      for (let i = 0; i < 90 && m.home; i++) s.run(0.25);
      const left = Math.hypot(m.x - m.hx, m.z - m.hz);
      assert.ok(!m.home && left < 4, `${site.theme} ${m.k} aus ${(x - den.x).toFixed(1)} ${(z - den.z).toFixed(1)}: noch ${left.toFixed(1)}`);
    }
  }
  assert.equal(seen.size, 10);
});

test('Fundtruhen: jede einmal je Spieler, nur aus der Nähe, später wieder voll', () => {
  const s = setup('4711'),
    site = all(s, 600)[0].ready(),
    d = site.dungeon,
    send = (i) => s.adv.handle(s.pl, { t: 'hFind', i });
  s.pl.p = [d.entry.x, d.entry.y, d.entry.z];
  s.run(0.2);
  for (const id of [...s.adv.mobs.keys()]) s.adv.mobs.delete(id);
  send(0);
  assert.equal(s.h.gold, 0);
  d.finds.forEach((q, i) => {
    const before = s.h.gold;
    s.pl.p = [q.x, q.y, q.z];
    s.pl.adv.crypt = site;
    send(i);
    assert.ok(s.h.gold > before, `Truhe ${i}`);
    const now = s.h.gold;
    send(i);
    assert.equal(s.h.gold, now);
  });
  for (const i of [-1, 99, 'x', undefined, 0.5]) send(i);
  assert.equal(s.net.local.filter((m) => m.op === 'find').length, d.finds.length);
  s.state.meta.hoards[`${site.key}#${d.finds.length - 1}`].at -= BACK + 1;
  send(d.finds.length - 1);
  assert.equal(s.net.local.filter((m) => m.op === 'find').length, d.finds.length + 1);
});
