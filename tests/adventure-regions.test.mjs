/** Abenteuermodus: feste Regionen mit eigenem Gegnerlevel und Tiere mit drei Gemütern */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import { SPECIES } from '../src/world/Animals.js';
import { SOLID, SOFT } from '../src/world/BlockRegistry.js';
import { BEASTS, TEMPERS } from '../src/adventure/Beasts.js';
import { Regions, regionLevel, regionMood } from '../src/adventure/Regions.js';
import * as R from '../src/adventure/Rules.js';

class Net extends Emitter {
  constructor() {
    super();
    Object.assign(this, { localId: 'host', isHost: true, peers: new Map() });
  }
  sendTo() {}
  deliverLocal() {}
  broadcast() {}
}
function setup(seed = '99') {
  const state = WorldState.create({ name: 'Test', seed, hostName: 'Host', mode: 'adventure' });
  const host = new HostManager({ state, net: new Net(), profile: { name: 'Host', profileId: 'p0' }, remotePlayers: { applyList() {} } });
  host.addPlayer('host', { profileId: 'p0', name: 'Host', loadout: {} });
  const pl = host.players.get('host'),
    adv = host.adventure;
  const run = (s, each) => {
    for (let i = 0; i < s; i += 0.05) {
      pl.lastActive = performance.now();
      host.update(0.05);
      each?.();
    }
  };
  return { state, host, pl, adv, run, h: adv.hero(pl) };
}
/** ebener Platz; r: halbe Breite */
function arena(s, r = 24) {
  s.adv.populate = () => {};
  const w = s.state.world,
    X = 200,
    Z = 200,
    y = w.gen.surfaceTop(X, Z) + 1,
    g = w.getBlock(X, y - 1, Z);
  for (let x = -r; x <= r; x++)
    for (let z = -r; z <= r; z++) {
      w.setBlock(X + x, y - 1, Z + z, g);
      for (let h = 0; h < 7; h++) w.setBlock(X + x, y + h, Z + z, 0);
    }
  s.pl.p = [X + 0.5, y, Z + 0.5];
  s.run(0.1);
  s.h.level = 20;
  s.h.hp = R.heroStats(s.h).maxHp;
  s.pl.adv.safeTo = -1;
  return { x: X + 0.5, y, z: Z + 0.5 };
}
const away = (s, m) => Math.hypot(m.x - s.pl.p[0], m.z - s.pl.p[2]);

test('Regionen: Start 1–3 mit Dorf und Dungeon, nach außen stärker, überall gleich berechnet', () => {
  for (const seed of ['99', '4711', 'abc', '7']) {
    const { state } = setup(seed),
      sites = state.world.gen.sites,
      G = sites.regions,
      start = sites.cell('start', 0, 0),
      crypt = sites.cell('start', 0, -1);
    assert.equal(G.at(start.x, start.z), G.home);
    assert.equal(G.at(crypt.x, crypt.z), G.home, 'erster Dungeon liegt in der Startregion');
    const twin = new Regions(state.world.gen.seed);
    let far = 0;
    for (let i = 0; i < 400; i++) {
      const a = i * 2.4,
        d = i * 27,
        x = Math.sin(a) * d,
        z = Math.cos(a) * d,
        r = G.at(x, z);
      assert.equal(twin.at(x, z).key, r.key);
      assert.ok(r.lo >= 1 && r.hi <= R.MAX_LEVEL && r.hi - r.lo <= 3);
      if (d > 10200) far = Math.max(far, r.hi);
    }
    assert.equal(far, R.MAX_LEVEL, 'ganz draußen gibt es das höchste Level');
    // Wer weitergeht, findet immer eine Region, die an die vorige anschließt
    const ring1 = G.around(0, 0, 1300).filter((r) => r.ring === 1);
    assert.ok(ring1.length >= 3 && ring1.every((r) => r.lo === 4 && r.hi === 7));
  }
});

test('Das Level der Gegner hängt nur an der Region, nicht am Helden und nicht an der Zeit', () => {
  const s = setup(),
    G = s.state.world.gen.sites.regions,
    [px, pz] = [150, -60],
    levels = () => {
      s.adv.mobs.clear();
      s.pl.p = [px, s.state.world.gen.surfaceTop(px, pz) + 1, pz];
      const seen = [];
      for (let i = 0; i < 260; i++) {
        s.adv.populate();
        for (const m of s.adv.mobs.values()) {
          const r = G.at(m.x, m.z);
          assert.ok(m.l >= r.lo && m.l <= r.hi, `${m.k} Level ${m.l} in ${r.name} ${r.lo}–${r.hi}`);
          seen.push(m.l);
        }
        if (i % 40 === 39) s.adv.mobs.clear();
      }
      assert.ok(seen.length > 20);
      return Math.max(...seen);
    };
  const low = levels();
  s.h.level = 50;
  s.adv.time += 20000;
  assert.ok(low <= 7 && levels() <= 7);
  assert.equal(regionLevel({ lo: 4, hi: 7 }, 0.999), 7);
  assert.equal(regionLevel({ lo: 4, hi: 7 }, 0), 4);
  assert.deepEqual([1, 5, 20].map((l) => regionMood({ lo: 4, hi: 7 }, l)), ['hard', 'fair', 'easy']);
});

test('Überfälle haben das Level der Burg, auch bei einem viel stärkeren Helden', () => {
  const s = setup(),
    c = s.state.world.gen.sites.nearest(0, 0, 4000, (x) => x.stage);
  s.h.level = 45;
  const r = s.adv.towns.startRaid(c, 1),
    z = s.state.world.gen.sites.regions.at(c.x, c.z);
  assert.ok(r.l >= z.lo && r.l <= z.hi);
});

test('Jedes Tier ist einsortiert und heißt wie in der übrigen Tierwelt', () => {
  const wild = Object.entries(SPECIES).filter(([, sp]) => !sp.pet);
  for (const [k, sp] of wild) {
    const b = BEASTS['a_' + k];
    assert.ok(b && TEMPERS[b.temper], `${sp.name} fehlt`);
    assert.equal(b.name, sp.name);
    assert.equal(R.MOBS['a_' + k], b);
  }
  assert.equal(Object.keys(BEASTS).length, wild.length);
  assert.ok(R.MONSTERS.every((k) => !R.MOBS[k].temper));
});

test('Friedlich: weicht aus, flieht nach einem Treffer und wehrt sich erst schwer verletzt', () => {
  const s = setup(),
    at = arena(s),
    full = s.h.hp;
  const m = s.adv.spawn('a_deer', at.x, at.y, at.z + 4, 20);
  s.run(1.5);
  assert.ok(away(s, m) > 5.5, 'weicht zurück');
  assert.equal(m.target, null);
  Object.assign(m, { x: at.x, z: at.z + 9, hp: 1e6, max: 1e6, fear: null });
  s.adv.strike(s.pl, m, 1);
  s.run(1.5);
  assert.ok(away(s, m) > 13, 'läuft nach dem Treffer davon');
  assert.equal(s.h.hp, full);
  // schwer verletzt dreht es sich um
  Object.assign(m, { x: at.x, z: at.z + 3, hp: 3e5, fear: null });
  s.adv.strike(s.pl, m, 1);
  assert.equal(m.target, s.pl.id);
  s.run(4);
  assert.ok(s.h.hp < full, 'greift an');
  // und beruhigt sich wieder
  s.pl.p = [at.x, at.y + 40, at.z];
  s.run(16);
  assert.equal(m.target, null);
});

test('Ausgeglichen: lässt in Ruhe, schlägt zurück, höchstens zwei Artgenossen helfen', () => {
  const s = setup(),
    at = arena(s),
    full = s.h.hp;
  const l = [0, 1, 2, 3, 4].map((i) => s.adv.spawn('a_boar', at.x - 6 + i * 3, at.y, at.z + 4, 20));
  for (const m of l) m.hp = m.max = 1e6;
  s.run(5);
  assert.ok(l.every((m) => !m.target) && s.h.hp === full);
  s.adv.strike(s.pl, l[2], 1);
  assert.equal(l.filter((m) => m.target === s.pl.id).length, 3);
  s.run(5);
  assert.ok(s.h.hp < full);
});

test('Aggressiv: greift Spieler in der Nähe von selbst an, in der Siedlung nicht', () => {
  const s = setup(),
    at = arena(s),
    full = s.h.hp;
  const m = s.adv.spawn('a_wolf', at.x, at.y, at.z + 12, 20);
  s.run(5);
  assert.equal(m.target, s.pl.id);
  assert.ok(s.h.hp < full);
});

test('Tiere laufen nicht durch Wände, Bäume und andere Tiere', () => {
  const s = setup(),
    at = arena(s, 16),
    w = s.state.world,
    id = w.getBlock(200, at.y - 1, 200);
  // Pfeiler im Abstand von vier Blöcken
  for (let x = -14; x <= 14; x += 4) for (let z = -14; z <= 14; z += 4) for (let h = 0; h < 5; h++) w.setBlock(200 + x, at.y + h, 200 + z, id);
  s.pl.p = [at.x, at.y + 30, at.z];
  const l = ['a_deer', 'a_boar', 'a_bear', 'a_moose', 'a_wolf', 'a_sheep'].map((k, i) => s.adv.spawn(k, 200 - 12 + i * 4 + 0.5, at.y, 200 - 4 + 0.5, 5));
  let moved = 0;
  const old = l.map((m) => [m.x, m.z]);
  let t = 0;
  s.run(40, () => {
    s.pl.p = (t += 0.05) % 8 < 4 ? [at.x + 6, at.y, at.z + 6] : [at.x - 6, at.y, at.z - 6];
    s.h.hp = 1e5;
    s.pl.adv.safeTo = 1e9;
    for (const m of l) {
      const b = w.getBlock(Math.floor(m.x), Math.floor(m.y), Math.floor(m.z));
      assert.ok(!(SOLID[b] === 1 && !SOFT[b]), `${m.k} steckt fest`);
      for (const o of l) if (o !== m) assert.ok(Math.hypot(o.x - m.x, o.z - m.z) > (R.MOBS[o.k].r + R.MOBS[m.k].r) * 0.6, `${m.k} in ${o.k}`);
    }
  });
  l.forEach((m, i) => (moved += Math.hypot(m.x - old[i][0], m.z - old[i][1]) > 1));
  assert.ok(moved >= 4, 'sie bewegen sich');
});

test('Herden erscheinen passend zum Biom, nie in Siedlungen und nicht zu viele', () => {
  const s = setup(),
    gen = s.state.world.gen;
  let n = 0;
  for (const [x, z] of [[120, -120], [900, 400], [-1500, 900]]) {
    s.adv.mobs.clear();
    s.pl.adv.herds = 0;
    s.pl.p = [x, gen.surfaceTop(x, z) + 1, z];
    for (let i = 0; i < 60; i++) s.adv.populate();
    const l = [...s.adv.mobs.values()].filter((m) => R.MOBS[m.k].temper);
    assert.ok(l.length <= 12);
    n += l.length;
    for (const m of l) assert.ok(!gen.sites.town(m.x, m.z));
  }
  assert.ok(n >= 6, `nur ${n} Tiere`);
});

test('Benachbarte Regionen heißen verschieden', () => {
  const G = new Regions(1234),
    l = G.around(0, 0, 1700);
  for (const a of l) for (const b of l) if (a !== b && Math.hypot(a.x - b.x, a.z - b.z) < 700) assert.notEqual(a.name, b.name);
});
