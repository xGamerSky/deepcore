/** Behausungen der Goblins, Orks und Oger, Stärke nach Zahl der Helden, Zurückhaltung der Gegner und Ausweichen */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import { LAIRS } from '../src/adventure/world/Lairs.js';
import { usedTiles } from '../src/adventure/world/AdventureSites.js';
import { dwellers } from '../src/adventure/SpotHost.js';
import { MOBS, ASSAULT, DODGE, might, mobHp, mobBody, WEAPONS } from '../src/adventure/Rules.js';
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
function setup(state = WorldState.create({ name: 'Test', seed: '4711', hostName: 'Host', mode: 'adventure' })) {
  const net = new Net(),
    host = new HostManager({ state, net, profile: { name: 'Host', profileId: 'p0' }, remotePlayers: { applyList() {} } });
  const join = (i) => {
    host.addPlayer(i ? 'g' + i : 'host', { profileId: 'p' + i, name: 'Held ' + i, loadout: {} });
    return host.players.get(i ? 'g' + i : 'host');
  };
  const pl = join(0),
    adv = host.adventure;
  adv.populate = () => {};
  const run = (s, f) => {
    for (let i = 0; i < s; i += 0.05) {
      for (const p of host.players.values()) p.lastActive = performance.now();
      host.update(0.05);
      f?.();
    }
  };
  return { state, net, host, pl, adv, join, run, sites: state.world.gen.sites, h: adv.hero(pl) };
}
const S = setup(),
  LIST = S.sites.around('lair', 0, 53, 2600).map((q) => q.site),
  first = (kind) => LIST.find((q) => q.kind === kind);

test('Alle Arten kommen vor, die leichten nah am Start, und nie auf Wegen, in Orten oder auf Gebautem', () => {
  const level = (k) => {
    const l = LIST.filter((s) => s.kind === k).map((s) => s.level);
    assert.ok(l.length >= 3, `${k}: ${l.length}`);
    return l.reduce((a, b) => a + b, 0) / l.length;
  };
  const [a, b, c, d] = ['goblin_hut', 'goblin_village', 'orc_village', 'orc_fort'].map(level);
  assert.ok(a < b && b < c && c <= d + 1, [a, b, c, d].map((v) => v.toFixed(1)).join(' '));
  assert.ok(LIST[0].kind === 'goblin_hut' && LIST[0].level <= 3 && Math.hypot(LIST[0].x, LIST[0].z - 53) < 500, 'die erste Hütte ist nah und leicht');
  for (const s of LIST) {
    const q = LAIRS[s.kind];
    assert.ok(s.level >= MOBS[q.race].from, `${s.kind} ${s.level}`);
    assert.ok(!S.sites.town(s.x, s.z, s.r) && !S.sites.roads.within(s.x, s.z, s.r), s.kind);
    for (const o of S.sites.around('small', s.x, s.z, 90)) assert.ok(o.d > s.r + o.site.r, `${s.kind} an ${o.site.kind}`);
    assert.ok(S.sites.guarded(s.x, s.y + 1, s.z) && S.sites.spotAt(s.x, s.z) === s);
    if (s.kind === 'ogre_cave') assert.ok(s.y > 0, 'Oger wohnen am Berg');
  }
});

test('In älteren Welten bleibt frei, wo schon jemand gebaut hat', () => {
  const s = LIST[0],
    old = S.state.serialize ? S.state.serialize() : null;
  const cx = Math.floor((s.x + 3) / 16),
    cz = Math.floor((s.z - 2) / 16);
  assert.deepEqual(usedTiles({ [`${cx},0,${cz}`]: [1, 1], [`${cx},-9,${cz + 40}`]: [1, 1] }), [`${cx >> 1},${cz >> 1}`]);
  assert.ok(old);
  delete old.meta.used;
  old.terrain = { [`${cx},0,${cz}`]: [1, 1] };
  const w = new WorldState(old);
  const other = w.world.gen.sites.around('lair', s.x, s.z, s.r);
  assert.ok(!other.length, 'dort steht nichts mehr');
  assert.deepEqual(w.meta.used, [`${cx >> 1},${cz >> 1}`]);
  // die übrigen bleiben, wo sie sind
  const far = LIST.at(-1);
  assert.equal(w.world.gen.sites.near('lair', far.x, far.z).key, far.key);
});

test('Jeder Bewohner steht frei, und vom Eingang führt ein Weg zu allen und zur Truhe', () => {
  for (const kind of Object.keys(LAIRS))
    for (const s of LIST.filter((q) => q.kind === kind).slice(0, 4)) {
      s.ready();
      const at = s.foes[0],
        seen = new Set(),
        todo = [[Math.floor(at.x), at.y, Math.floor(at.z)]];
      seen.add(todo[0].join());
      let out = false;
      while (todo.length) {
        const [x, y, z] = todo.pop();
        if (Math.hypot(x - s.x, z - s.z) > s.r - 2) {
          out = true;
          continue;
        }
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const Y = S.adv.floor(x + dx + 0.5, z + dz + 0.5, y, 1.8, 1, 3),
            n = [x + dx, Y, z + dz];
          if (Y !== null && !seen.has(n.join())) seen.add(n.join()), todo.push(n);
        }
      }
      const name = `${kind} ${s.key}`;
      assert.ok(out, name + ': kein Weg nach draußen');
      const near = (p) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => seen.has([Math.floor(p.x) + dx, p.y, Math.floor(p.z) + dz].join()));
      assert.ok(near(s.chest), name + ': Truhe');
      S.adv.mobs.clear();
      for (const f of dwellers(s, 6).filter((q) => !q.extra)) {
        assert.ok(seen.has([Math.floor(f.x), f.y, Math.floor(f.z)].join()), `${name}: ${f.k} ${[f.x - s.x, f.z - s.z]}`);
        const y = S.adv.place(f.k, f.e, s.level, f.x, f.z, f.y, 2, 3);
        assert.ok(y !== null, `${name}: kein Platz für ${f.k} ${f.e} bei ${[f.x - s.x, f.z - s.z]}`);
        S.adv.spawn(f.k, f.x, y, f.z, s.level, f.e);
      }
      S.adv.mobs.clear();
    }
});

test('Bewohner: Hütte leicht, Dorf und Festung schwerer, Oger allein oder zu wenigen', () => {
  const n = (k, h = 1) => dwellers(first(k).ready(), h);
  assert.ok(n('goblin_hut').length <= 3 && n('goblin_hut').every((f) => !f.e));
  assert.ok(n('goblin_village').length > n('goblin_hut').length && n('goblin_village').some((f) => f.e === 1));
  assert.ok(n('orc_village').some((f) => f.k === 'orc' && f.e === 1));
  assert.ok(n('orc_fort').length > n('orc_village').length && n('orc_fort').some((f) => f.e === 2));
  for (const s of LIST.filter((q) => q.kind === 'ogre_cave')) assert.ok(dwellers(s.ready(), 1).length <= 2 && dwellers(s, 6).length <= 3 && dwellers(s).every((f) => f.k === 'ogre'));
  for (const k of Object.keys(LAIRS)) assert.ok(n(k, 6).length >= n(k, 1).length);
  // im Dorf kommen je Held mindestens zwei dazu, auch wenn alle Plätze schon besetzt sind
  for (const k of ['goblin_village', 'orc_village']) assert.ok(n(k, 6).length >= n(k, 1).length + 10 && n(k, 6).some((f) => f.extra));
});

test('Zu sechst stehen im Dorf auch die Zusätzlichen frei', () => {
  for (const kind of ['goblin_hut', 'goblin_village', 'orc_village']) {
    const s = setup(),
      q = first(kind),
      c = s.sites.near('lair', q.x, q.z).ready(),
      want = dwellers(c, 6).length,
      team = Array.from({ length: 6 }, (_, i) => ({ id: 'x' + i, p: [c.x, c.y + 1, c.z] }));
    s.adv.towns.spots.fill(c, team);
    const l = [...s.adv.mobs.values()].filter((m) => m.spot === c.key);
    assert.ok(l.length >= want - 1, `${kind}: ${l.length} von ${want}`);
    for (const m of l) assert.ok(!s.adv.solid(Math.floor(m.x), Math.floor(m.y + 0.01), Math.floor(m.z)) && s.adv.solid(Math.floor(m.x), Math.floor(m.y - 0.5), Math.floor(m.z)), kind);
  }
});

test('Klingenfächer: Ein großer Gegner fängt höchstens zwei Dolche', () => {
  const s = setup(),
    m = s.adv.spawn('orc', s.pl.p[0], s.pl.p[1], s.pl.p[2] + 3, 20, 2),
    w = WEAPONS.dagger,
    fan = new Map();
  let n = 0;
  s.adv.strike = () => n++;
  for (let i = 0; i < 7; i++) s.adv.fire(s.pl, { yaw: 0, x: 0, y: 0, z: 1 }, (i - 3) * 0.02, w.skill.dmg, w, { kind: 'knife', fan, range: 10, fast: 26 });
  assert.equal(s.adv.shots.length, 7);
  s.adv.moveShots(0.3, [s.pl]);
  assert.equal(n, 2);
  assert.equal(fan.get(m.id), 7);
  assert.equal(s.adv.shots.length, 0);
});

test('Goblinhütte räumen: Truhe erst danach, je größer der Ort, desto mehr Beute', () => {
  const loot = {};
  for (const kind of ['goblin_hut', 'orc_fort']) {
    const s = setup(),
      q = first(kind),
      c = s.sites.near('lair', q.x, q.z).ready();
    s.pl.adv.safeTo = 1e9;
    s.h.level = 30;
    s.pl.p = [c.chest.x, c.chest.y, c.chest.z - 1];
    s.run(0.4);
    const foes = () => [...s.adv.mobs.values()].filter((m) => m.spot === c.key);
    assert.equal(foes().length, dwellers(c, 1).length, kind);
    s.adv.handle(s.pl, { t: 'hSpot' });
    assert.equal(s.h.bag.length, 0);
    for (const m of foes()) {
      m.hate[s.pl.id] = 1;
      s.adv.slay(m);
    }
    const gold = s.h.gold;
    s.adv.handle(s.pl, { t: 'hSpot' });
    loot[kind] = s.net.local.find((m) => m.t === 'spot' && m.op === 'loot');
    assert.ok(s.h.gold > gold && loot[kind].items.length === LAIRS[kind].items);
  }
  assert.ok(loot.orc_fort.gold > loot.goblin_hut.gold * 3);
});

test('Je mehr Helden in der Welt sind, desto stärker sind die Gegner; geht jemand, werden sie wieder schwächer', () => {
  for (const e of [0, 1, 2]) for (let n = 2; n <= 6; n++) assert.ok(might(n, e).hp > might(n - 1, e).hp && might(n, e).dmg > might(n - 1, e).dmg);
  assert.deepEqual(might(1), { hp: 1, dmg: 1 });
  // zusammen mehr als allein in derselben Welt, und nie mehr Helden in der Nähe als in der Welt
  assert.ok(might(6, 0, 6).hp > might(6, 0, 1).hp && might(6, 0, 1).hp > 1);
  assert.deepEqual(might(1, 0, 6), might(1));
  const s = setup(),
    m = s.adv.spawn('orc', 200, 50, 200, 10);
  s.adv.think = () => {};
  s.run(0.1);
  assert.equal(m.max, mobHp('orc', 10));
  m.hp = m.max / 2;
  for (let i = 1; i < 6; i++) s.join(i);
  s.run(0.1);
  assert.equal(m.max, Math.round(mobHp('orc', 10) * might(6).hp));
  assert.ok(Math.abs(m.hp / m.max - 0.5) < 0.01, 'der Anteil am Leben bleibt');
  const raid = s.adv.spawn('orc', 200, 50, 210, 10);
  raid.raid = 'x';
  s.adv.muster(6);
  assert.equal(raid.max, mobHp('orc', 10), 'Angreifer einer Burg kommen schon in größerer Zahl');
  for (let i = 1; i < 6; i++) s.host.players.delete('g' + i);
  s.run(0.1);
  assert.equal(m.max, mobHp('orc', 10));
});

/** ebene Fläche weit weg von allem */
function field() {
  const s = setup(),
    w = s.state.world,
    X = 1200,
    Z = 200,
    Y = 60;
  for (let x = -26; x <= 26; x++)
    for (let z = -26; z <= 26; z++) {
      w.setBlock(X + x, Y - 1, Z + z, 6);
      for (let y = 0; y < 5; y++) w.setBlock(X + x, Y + y, Z + z, 0);
    }
  s.adv.towns.update = () => {};
  s.pl.p = [X + 0.5, Y, Z + 0.5];
  s.pl.adv.safeTo = 1e9;
  return { ...s, X, Y, Z, put: (k, d, a, e = 0) => s.adv.spawn(k, X + 0.5 + Math.sin(a) * d, Y, Z + 0.5 + Math.cos(a) * d, 10, e) };
}

test('Rote Gegner schauen erst und greifen nur zu wenigen an; wer getroffen wird, wehrt sich', () => {
  const s = field(),
    all = Array.from({ length: 8 }, (_, i) => s.put('goblin', 9 + (i % 2), i * 0.6)),
    on = () => all.filter((m) => m.target).length;
  s.run(0.6);
  assert.equal(on(), 0, 'noch schaut jeder nur');
  let most = 0;
  s.run(12, () => (most = Math.max(most, on())));
  assert.equal(most, ASSAULT.crowd);
  // einer der Wartenden wird getroffen: Er greift trotzdem an
  const m = all.find((q) => !q.target);
  s.adv.strike(s.pl, m, 0.01);
  assert.equal(m.target, s.pl.id);
  // fällt einer, rückt ein anderer nach
  for (const q of all.filter((o) => o.target)) s.adv.mobs.delete(q.id);
  s.run(5);
  assert.ok([...s.adv.mobs.values()].filter((q) => q.target).length > 0);
});

test('Aus der Ferne schauen sie nur, ganz nah greifen sie sofort an', () => {
  const s = field(),
    far = s.put('goblin', MOBS.goblin.see * 0.9, 0),
    near = s.put('goblin', MOBS.goblin.see * 0.3, 3);
  s.run(0.3);
  assert.ok(near.target && !far.target);
  s.run(3);
  assert.ok(!far.target);
});

test('Ausweichen lässt sich nicht aneinanderreihen', () => {
  const s = field(),
    a = s.pl.adv;
  a.stamina = 100;
  let n = 0;
  const at = [];
  s.run(20, () => {
    const was = a.dodgeAt;
    s.adv.handle(s.pl, { t: 'hDodge' });
    if (a.dodgeAt !== was) n++, at.push(a.dodgeAt);
  });
  assert.ok(n <= 9, `${n} Rollen in 20 s`);
  assert.ok(at[2] - at[1] > 1.8, 'nach zwei Rollen muss man warten');
  assert.ok(DODGE.cost * 2 <= 100, 'zwei hintereinander gehen immer');
});

test('Der Oger passt in seine Höhle', () => {
  for (const e of [0, 1]) assert.ok(mobBody('ogre', e, 23).h < 5);
});

test('Texte gibt es auf Englisch', () => {
  globalThis.document ??= { documentElement: {}, body: null };
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  const words = ['Oger', 'Ogerhäuptling', 'Hol dir die Beute aus der Truhe', ...Object.values(LAIRS).flatMap((q) => [q.name, `${q.name} geräumt`, `Haust mit seiner Bande hier: ${q.name}. Besiege dort alle Gegner.`]), '👥 3 Helden in der Welt: Die Gegner werden stärker.', '👥 Noch 2 Helden in der Welt: Die Gegner werden schwächer.', '👤 Ein Held allein: Die Gegner werden schwächer.'];
  assert.deepEqual(words.filter((w) => tr(w) === w), []);
});
