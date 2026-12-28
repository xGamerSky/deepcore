/** Abenteuermodus: Startdorf, Aufträge, Handel, Dungeons, Begleiter und Überfälle an einem echten Host */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import { BLOCKS } from '../src/world/BlockRegistry.js';
import * as R from '../src/adventure/Rules.js';
import * as Q from '../src/adventure/Quests.js';

class Net extends Emitter {
  constructor() {
    super();
    Object.assign(this, { localId: 'host', isHost: true, peers: new Map(), local: [] });
  }
  sendTo(id, msg) {
    this.local.push(msg);
  }
  deliverLocal(msg) {
    this.local.push(msg);
  }
  broadcast(msg, { includeLocal = false } = {}) {
    if (includeLocal) this.local.push(msg);
  }
}
function setup(seed = '4711') {
  const state = WorldState.create({ name: 'Test', seed, hostName: 'Host', mode: 'adventure' }),
    net = new Net(),
    host = new HostManager({ state, net, profile: { name: 'Host', profileId: 'p0' }, remotePlayers: { applyList() {} } });
  host.addPlayer('host', { profileId: 'p0', name: 'Host', loadout: {} });
  const pl = host.players.get('host'),
    adv = host.adventure,
    sites = state.world.gen.sites;
  adv.populate = () => {};
  const run = (s) => {
    for (let i = 0; i < s; i += 0.05) {
      pl.lastActive = performance.now();
      host.update(0.05);
    }
  };
  return { state, net, host, pl, adv, sites, run, h: adv.hero(pl), send: (m) => adv.handle(pl, m), start: sites.town(0, 53).ready() };
}
function goTo(s, role, site = s.start) {
  const i = site.ready().npcs.findIndex((n) => n.role === role);
  assert.ok(i >= 0, role);
  const n = site.npcs[i];
  s.pl.p = [n.x, n.y, n.z + 1];
  return `${site.key}:${i}`;
}
const dungeonOf = (s) => s.sites.nearest(0, 53, 600, (q) => q.kind === 'dungeon').ready();
const castleOf = (s, stage = 1) => {
  for (let i = -4; i <= 3; i++) for (let j = -4; j <= 3; j++) {
    const c = s.sites.cell('large', i, j);
    if (c?.stage === stage) return c.ready();
  }
  return null;
};
/** Welche Felder erreicht man zu Fuß? Set aus "x,y,z" */
function walk(s, from, reach = 70, top = reach) {
  const key = (p) => p.join(),
    first = [Math.floor(from.x), Math.round(from.y), Math.floor(from.z)],
    seen = new Set([key(first)]),
    todo = [first];
  while (todo.length) {
    const [x, y, z] = todo.pop();
    if (Math.max(Math.abs(x - from.x), Math.abs(z - from.z)) > (y > from.y - 6 ? top : reach)) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const Y = s.adv.floor(x + dx + 0.5, z + dz + 0.5, y, 1.8, 1, 3);
      if (Y === null) continue;
      const n = [x + dx, Y, z + dz];
      if (!seen.has(key(n))) {
        seen.add(key(n));
        todo.push(n);
      }
    }
  }
  return seen;
}
const nearBy = (seen, p, r = 2) => {
  for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) for (let y = -1; y <= 1; y++) if (seen.has([Math.floor(p.x) + x, Math.round(p.y) + y, Math.floor(p.z) + z].join())) return true;
  return false;
};

test('Das Abenteuer beginnt im Dorf mit Schmied, Händler und Auftraggebern, alle sind zu Fuß erreichbar', () => {
  for (const seed of ['1', '4711', 'Birke']) {
    const s = setup(seed),
      home = s.state.base.home;
    assert.equal(s.sites.town(home.x, home.z), s.start, seed);
    const roles = new Set(s.start.npcs.map((n) => n.role));
    for (const r of ['smith', 'merchant', 'elder', 'farmer', 'hunter']) assert.ok(roles.has(r), `${seed}: ${r}`);
    const seen = walk(s, home);
    s.start.npcs.forEach((n) => assert.ok(nearBy(seen, n), `${seed}: ${n.role} bei ${[n.x, n.y, n.z]}`));
    for (const n of s.start.npcs) for (let i = 0; i < 2; i++) assert.ok(!s.adv.solid(Math.floor(n.x), Math.floor(n.y) + i, Math.floor(n.z)), `${seed}: ${n.role} steckt fest`);
  }
});

test('Dungeons: vom Eingang bis zur Truhe begehbar, Gegner stehen frei', () => {
  for (const seed of ['1', '4711', 'Birke', '77', 'abc']) {
    const s = setup(seed),
      d = dungeonOf(s),
      seen = walk(s, d.dungeon.entry, 110, 24);
    for (const [n, p] of [['Endgegner', d.dungeon.boss], ['Truhe', d.dungeon.chest], ...d.dungeon.spawns.map((q) => ['Gegner', q])]) assert.ok(nearBy(seen, p, n === 'Truhe' ? 3 : 1), `${seed}: ${n} ${[p.x, p.y, p.z]}`);
  }
});

test('Burgen: Tor, Banner und Bewohner sind zu Fuß erreichbar', () => {
  const s = setup();
  for (const stage of [1, 2, 3]) {
    const c = castleOf(s, stage);
    if (!c) continue;
    const seen = walk(s, { x: c.gate.x, y: c.gate.y, z: c.gate.z - 3 }, 190);
    assert.ok(nearBy(seen, c.heart, 3), `Burg ${stage}: Banner`);
    for (const n of c.npcs) assert.ok(nearBy(seen, n), `Burg ${stage}: ${n.role} ${[n.x - c.x, n.y - c.y, n.z - c.z]}`);
  }
});

test('Zu Beginn: Schwert, keine Rüstung, kein Begleiter; Gegner lassen bald Rüstung fallen', () => {
  const s = setup();
  assert.deepEqual(Object.keys(s.h.gear), ['weapon']);
  assert.deepEqual([s.h.pets, s.h.pet], [[], null]);
  s.send({ t: 'hPet', op: 'choose', k: 'dog' });
  assert.deepEqual(s.h.pets, []);
  s.pl.p = [200, 0, 200];
  // fester Zufall, sonst schlägt der Test etwa jedes fünfzigste Mal fehl
  let r = 7;
  s.adv.rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 14; i++) {
    const m = s.adv.spawn('slime', 201, 0, 200, 1);
    m.hate[s.pl.id] = 1;
    s.adv.slay(m);
  }
  assert.ok(s.h.bag.some((it) => ['chest', 'helmet', 'legs', 'boots', 'gloves'].includes(it.s) && it.l <= s.h.level));
});

test('Sammelauftrag: annehmen, Früchte einsammeln, abgeben, Gold bekommen', () => {
  const s = setup(),
    key = goTo(s, 'farmer');
  s.send({ t: 'hQuest', op: 'turn', npc: key });
  assert.equal(s.h.gold, 0);
  s.send({ t: 'hQuest', op: 'take', npc: key });
  s.send({ t: 'hQuest', op: 'take', npc: key });
  assert.equal(s.h.quests.length, 1);
  const q = s.h.quests[0];
  // echte Fundstellen ablaufen
  let n = 0;
  for (let i = -30; i < 30 && s.h.food[q.what] < q.need; i++)
    for (let j = -30; j < 30 && s.h.food[q.what] < q.need; j++) {
      const f = Q.forageAt(s.state.world.gen, i, j);
      if (f?.k !== q.what) continue;
      n++;
      const id = `${i},${j}`,
        had = s.h.food[f.k];
      s.pl.p = [f.x + 6, f.y, f.z];
      s.send({ t: 'hForage', id });
      s.pl.p = [f.x, f.y, f.z];
      s.run(0.3);
      assert.equal(s.h.food[f.k], had, 'Hingehen allein oder aus der Ferne reicht nicht');
      s.send({ t: 'hForage', id });
      s.send({ t: 'hForage', id });
      assert.equal(s.h.food[f.k], had + f.n, 'einmal je Fundstelle');
    }
  assert.ok(n && s.h.food[q.what] >= q.need, `${n} Fundstellen`);
  s.send({ t: 'hQuest', op: 'turn', npc: key });
  assert.equal(s.h.quests.length, 1, 'zu weit weg');
  goTo(s, 'farmer');
  const gold = s.h.gold;
  s.send({ t: 'hQuest', op: 'turn', npc: key });
  assert.equal(s.h.gold, gold + q.gold);
  assert.deepEqual([s.h.quests.length, s.h.done], [0, 1]);
  assert.notEqual(Q.offerOf(s.sites, key, s.h).id, q.id, 'danach gibt es etwas Neues');
});

test('Pilze aus dem Gelände lassen sich einzeln aufheben, andere Blöcke nicht', () => {
  const s = setup(),
    w = s.state.world,
    y = w.gen.surfaceTop(300, 300) + 1,
    id = (k) => BLOCKS.find((b) => b?.key === k).id,
    pick = (at) => s.send({ t: 'hForage', at });
  s.pl.p = [300.5, y, 298.5];
  w.setBlock(300, y, 300, id('mushroom_red'));
  w.setBlock(301, y, 300, id('poppy'));
  s.pl.p[2] -= 9;
  pick([300, y, 300]);
  assert.equal(s.h.food.shroom, 0, 'zu weit weg');
  s.pl.p[2] += 9;
  pick([300, y, 300]);
  pick([300, y, 300]);
  assert.equal(s.h.food.shroom, 1);
  assert.equal(w.getBlock(300, y, 300), 0);
  for (const bad of [[301, y, 300], [300, y - 1, 300], 'x', [1, 2], [NaN, y, 300], [300.5, y, 300], {}]) pick(bad);
  assert.equal(s.h.food.shroom, 1);
  assert.equal(w.getBlock(301, y, 300), id('poppy'));
});

test('Jagdauftrag zählt nur die richtigen Gegner', () => {
  const s = setup(),
    key = goTo(s, 'hunter');
  s.send({ t: 'hQuest', op: 'take', npc: key });
  const q = s.h.quests[0],
    kill = (k) => {
      const m = s.adv.spawn(k, s.pl.p[0], s.pl.p[1], s.pl.p[2], 1);
      m.hate[s.pl.id] = 1;
      s.adv.slay(m);
    };
  kill(q.what === 'troll' ? 'orc' : 'troll');
  assert.equal(q.have, 0);
  for (let i = 0; i < q.need + 2; i++) kill(q.what);
  assert.equal(q.have, q.need);
});

test('Händler: nur in der Nähe, nur mit Gold, jedes Stück einmal, passend zum Level', () => {
  const s = setup(),
    key = goTo(s, 'merchant'),
    stock = Q.stockOf(s.start, s.h);
  assert.ok(stock.items.every((it) => it.l <= s.h.level));
  const buy = (i) => s.send({ t: 'hBuy', npc: key, i, key: stock.key });
  buy(0);
  assert.equal(s.h.gear.chest, undefined);
  s.h.gold = 1e4;
  buy(0);
  assert.equal(s.h.gear.chest?.s, 'chest', 'leerer Platz: gleich angelegt');
  assert.equal(s.h.gold, 1e4 - Q.shopPrice(stock.items[0]));
  const gold = s.h.gold;
  buy(0);
  for (const bad of [-1, 99, '__proto__', null]) s.send({ t: 'hBuy', npc: key, i: bad === null ? 0 : bad, key: stock.key });
  assert.equal(s.h.gold, gold, 'ausverkauft');
  s.pl.p = [200, 0, 200];
  buy(1);
  assert.equal(s.h.gold, gold, 'zu weit weg');
  // Verkaufen bringt weniger als der Einkauf kostet
  for (const it of stock.items) assert.ok(R.itemGold(it) < Q.shopPrice(it));
});

test('Dungeon: füllt sich, Endgegner öffnet die Truhe, sie gibt Rüstung des eigenen Levels und Material – genau einmal', () => {
  const s = setup(),
    d = dungeonOf(s),
    key = goTo(s, 'elder');
  s.send({ t: 'hQuest', op: 'take', npc: key });
  const q = s.h.quests[0];
  assert.equal(q.type, 'dungeon');
  assert.equal(Q.QUEST_COLOR[q.type], '#ff4d4d');
  s.pl.p = [d.dungeon.chest.x, d.dungeon.chest.y, d.dungeon.chest.z];
  s.pl.adv.safeTo = 1e9;
  s.run(0.4);
  const boss = [...s.adv.mobs.values()].find((m) => m.e === 2);
  assert.ok(boss && s.adv.mobs.size > 5);
  s.send({ t: 'hChest' });
  assert.equal(s.h.bag.length, 0, 'versiegelt');
  boss.hate[s.pl.id] = 1;
  s.adv.slay(boss);
  assert.equal(s.h.dungeons, 1);
  if (q.what === d.key) assert.ok(Q.questDone(q, s.h));
  const bag = s.h.bag.length,
    e = s.h.mat.e;
  s.send({ t: 'hChest' });
  s.send({ t: 'hChest' });
  assert.equal(s.h.bag.length, bag + 2);
  assert.ok(s.h.mat.e > e && s.h.bag.every((it) => it.l <= s.h.level + 1));
  s.run(2);
  assert.ok(![...s.adv.mobs.values()].some((m) => m.e === 2), 'kommt nicht sofort wieder');
});

test('Endgegner: angekündigter Schlag trifft nur, wer stehen bleibt', () => {
  for (const flee of [false, true]) {
    const s = setup(),
      d = dungeonOf(s),
      b = d.dungeon.boss;
    s.pl.p = [b.x, b.y, b.z];
    s.pl.adv.safeTo = -1;
    s.h.level = 40;
    s.h.hp = R.heroStats(s.h).maxHp;
    const m = s.adv.spawn('goblin', b.x, b.y, b.z, 3, 2);
    m.stun = 99;
    s.adv.warn({ x: b.x, y: b.y, z: b.z, r: 3, t: 1, dmg: 50, l: 40, name: 'x', by: m });
    if (flee) s.pl.p = [b.x + 5, b.y, b.z];
    const hp = s.h.hp;
    s.adv.towns.dungeons = () => {};
    s.run(1.3);
    assert.equal(s.h.hp < hp, !flee);
  }
});

test('Begleiter gibt es erst ab Level 8 für einen Auftrag der Tierhüterin', () => {
  const s = setup();
  let site = null;
  for (let i = -6; i <= 6 && !site; i++) for (let j = -6; j <= 6 && !site; j++) {
    const c = s.sites.cell('medium', i, j);
    if (c?.kind === 'suburb') site = c.ready();
  }
  const key = goTo(s, 'keeper', site);
  s.send({ t: 'hQuest', op: 'take', npc: key });
  assert.equal(s.h.quests.length, 0);
  s.h.level = Q.PET_LEVEL;
  s.send({ t: 'hQuest', op: 'take', npc: key });
  const q = s.h.quests[0];
  s.h.food[q.what] = q.need;
  s.send({ t: 'hQuest', op: 'turn', npc: key });
  s.send({ t: 'hPet', op: 'choose', k: 'constructor' });
  s.send({ t: 'hPet', op: 'choose', k: 'fox' });
  s.send({ t: 'hPet', op: 'choose', k: 'cat' });
  assert.deepEqual([s.h.pets, s.h.pet], [['fox'], 'fox']);
});

test('Überfall: Wellen kommen durchs Tor, Sieg belohnt, ohne Hilfe fällt die Burg und wird befreit', () => {
  const s = setup(),
    c = castleOf(s);
  s.h.level = Math.max(12, Q.raidFrom(c));
  s.h.hp = R.heroStats(s.h).maxHp;
  const key = goTo(s, 'captain', c);
  s.pl.adv.safeTo = 1e9;
  s.send({ t: 'hQuest', op: 'take', npc: key });
  const r = s.adv.towns.raids.get(c.key);
  assert.ok(r);
  for (let i = 0; i < 80 && s.adv.towns.raids.size; i++) {
    s.run(0.5);
    if (r.st === 'fight') for (const id of [...r.mobs]) if (s.adv.mobs.has(id)) s.adv.slay(s.adv.mobs.get(id));
  }
  assert.equal(s.adv.towns.raids.size, 0);
  assert.equal(s.h.raids, 1);
  assert.ok(Q.questDone(s.h.quests[0], s.h));
  // zweiter Überfall: niemand hilft
  const r2 = s.adv.towns.startRaid(c, 1);
  s.run(1.5);
  assert.ok(r2.mobs.size > 4);
  // meist gut 90 Sekunden, mit Pech einige Minuten
  for (let i = 0; i < 1800 && r2.st !== 'lost'; i++) {
    s.pl.p = [c.x, c.y + 60, c.z];
    s.run(0.5);
  }
  assert.equal(r2.st, 'lost', 'Angreifer erreichen das Banner, allein halten die Wachen nicht stand');
  goTo(s, 'smith', c);
  assert.equal(s.adv.towns.smithNear(s.pl), null, 'besetzt: kein Schmied');
  for (const id of [...r2.mobs]) s.adv.slay(s.adv.mobs.get(id));
  s.run(0.2);
  assert.equal(s.adv.towns.raids.size, 0);
});

test('Überfall: Schützen treffen an Mauerecken, nie durch Mauern, und stehen nicht ewig vor der Mauer', () => {
  const s = setup(),
    c = castleOf(s),
    w = s.state.world,
    r = s.adv.towns.startRaid(c, 1),
    guard = r.allies[0],
    X = Math.floor(c.x) + 60,
    Y = Math.floor(c.y) + 30,
    Z = Math.floor(c.z),
    stone = BLOCKS.find((b) => b?.key === 'stone').id;
  for (const id of [...r.mobs]) s.adv.mobs.delete(id);
  r.allies.length = 1;
  s.pl.p = [c.x, c.y + 60, c.z];
  for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) for (let h = -1; h < 5; h++) w.setBlock(X + x, Y + h, Z + z, h < 0 ? stone : 0);
  const m = s.adv.spawn('shaman', X - 5.5, Y, Z + 0.5, 12);
  m.raid = c.key;
  const loss = (from) => {
    const hp = guard.hp;
    s.adv.shoot({ x: from[0], y: Y + 1, z: from[1] }, { x: guard.p[0], y: Y + 1.1, z: guard.p[2] }, 13, { mob: m, dmg: 5, l: 12, name: 'x' });
    for (let i = 0; i < 40 && s.adv.shots.length; i++) s.adv.moveShots(0.05, [s.pl]);
    assert.equal(s.adv.shots.length, 0);
    return hp - guard.hp;
  };
  // Block direkt neben der Wache: schräg an der Ecke vorbei muss jeder Schuss treffen
  for (let y = 0; y < 3; y++) w.setBlock(X, Y + y, Z - 1, stone);
  guard.p = [X + 0.82, Y, Z + 0.03];
  for (let i = 0; i < 12; i++) assert.ok(loss([X + 4.7 - i * 0.02, Z - 5.1 + i * 0.07]) > 0, `Schuss ${i} an der Ecke`);
  // dieselbe Wache dicht hinter einer Mauer: kein Schuss geht hindurch
  for (let x = -8; x <= 8; x++) for (let y = 0; y < 5; y++) w.setBlock(X + x, Y + y, Z - 1, stone);
  for (let i = 0; i < 12; i++) assert.equal(loss([X - 3 + i * 0.6, Z - 5 + i * 0.05]), 0, `Schuss ${i} durch die Mauer`);
  // das Banner steht hinter der Mauer: der Schütze gibt es als Ziel auf und zieht weiter
  r.allies.length = 0;
  Object.assign(m, { x: X + 0.5, y: Y, z: Z - 5, target: 'heart', s: 'idle', wait: 0 });
  const heart = [...r.heart.p];
  r.heart.p = [X + 0.5, Y, Z + 5.5];
  s.adv.think(m, 0.05, [s.pl]);
  r.heart.p = heart;
  assert.equal(m.target, null);
  assert.notEqual(m.s, 'wind');
});

test('Siedlungen halten Monster fern und sind vor Abbau geschützt', () => {
  const s = setup();
  s.pl.p = [s.start.home.x, s.start.home.y, s.start.home.z];
  const m = s.adv.spawn('wolf', s.start.x, s.start.y, s.start.z - s.start.safe - 5, 1);
  s.run(10);
  assert.notEqual(s.sites.town(m.x, m.z), s.start);
  assert.ok(s.sites.guarded(s.start.x, s.start.y + 1, s.start.z));
  assert.ok(!s.sites.guarded(200, 0, 200));
});

test('Bewohner, Aufträge, Dungeons und Begleiter gibt es auch auf Englisch', async () => {
  const { setLanguage, tr } = await import('../src/core/i18n.js'),
    { THEMES } = await import('../src/adventure/world/Dungeons.js');
  globalThis.document ??= { documentElement: {}, body: null };
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  const missing = new Set(),
    word = (x) => (!x || tr(x) !== x ? 0 : missing.add(x));
  for (const r of Object.values(Q.ROLES)) for (const x of [r.title, ...r.talk]) word(x);
  for (const f of Object.values(Q.FORAGE)) for (const x of [f.name, `${f.name} sammeln`]) word(x);
  for (const p of Q.PETS) for (const x of [p.name, p.text]) word(x);
  for (const w of Object.values(R.WEAPONS)) for (const x of [w.perk, ...[w.special, w.skill, w.ult].flatMap((k) => [k.name, k.desc])]) word(x);
  for (const d of [...Object.values(R.DOTS), ...Object.values(R.BUFFS)]) word(`${d.icon} ${d.name}`);
  for (const t of THEMES) word(t.name);
  for (const k of Object.keys(R.MOBS)) word(`${R.mobName(k, 2)} besiegen`);
  const s = setup();
  for (const l of [1, 9]) {
    s.h.level = l;
    for (const site of [s.start, castleOf(s)])
      site.npcs.forEach((n, i) => {
        const q = Q.offerOf(s.sites, `${site.key}:${i}`, s.h);
        if (q?.wait) word(q.wait);
        else if (q) for (const x of [Q.questTitle(q), Q.questText(q)]) word(x);
      });
  }
  assert.deepEqual([...missing], []);
});
