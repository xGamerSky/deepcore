/** Abenteuermodus zu zweit und über mehrere Sitzungen: Zuhause, Beute, schwerer Modus, Fundstellen, Burgen, Haus und Edelsteine */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostWorld, fresh, nothing } from './host-suite.mjs';
import { toolLevel, heroStats, xpFor } from '../src/adventure/Rules.js';
import { forageAt, raidFrom, offerOf } from '../src/adventure/Quests.js';
import { STORY } from '../src/adventure/Story.js';
import { RANKS, HOUSE_RANK } from '../src/adventure/Home.js';
import { AdventureUI } from '../src/adventure/AdventureUI.js';
import { PROTOCOL_VERSION } from '../src/multiplayer/Protocol.js';

function setup(seed = '4711') {
  const s = hostWorld(fresh(seed, 'adventure'));
  s.adv = s.host.adventure;
  s.adv.populate = () => {};
  s.sites = s.state.world.gen.sites;
  s.hero = (who = 'host') => s.adv.hero(s.host.players.get(who));
  s.h = s.hero();
  s.act = (msg, who = 'host') => s.adv.handle(s.host.players.get(who), msg);
  s.go = (p, dx = 0, dz = 0, who = 'host') => s.at(p.x + dx, p.y, p.z + dz, who);
  /** unverwundbar, bis der Test etwas anderes will */
  s.safe = (on = true) => {
    for (const p of s.host.players.values()) p.adv.safeTo = on ? 1e12 : -1;
  };
  s.fell = (who) => {
    const pl = s.host.players.get(who);
    pl.adv.safeTo = -1;
    while (s.hero(who).hp > 0) s.adv.hurt(pl, 5000, 10, { x: 0, z: 0, name: 'Test' });
  };
  return s;
}
/** Beitritt wie im Spiel, aber der Mitspieler lädt noch: Er hat seine Position noch nicht gemeldet */
function hello(s, n, who = 'g' + n) {
  const box = [];
  s.net.peers.set(who, box);
  s.send({ t: 'hello', protocol: PROTOCOL_VERSION, profileId: 'p' + n, name: 'Gast' + n, loadout: {} }, who);
  s.adv.populate = () => {};
  return box;
}
const pos = (s, who, [x, y, z]) => s.send({ t: 'pos', p: [x, y, z], yaw: 0, pitch: 0 }, who);
const firstTown = (s) => s.sites.town(0, 53).ready();
const dungeon = (s) => s.sites.nearest(0, 53, 600, (q) => q.kind === 'dungeon').ready();
const dwellers = (s, d) => [...s.adv.mobs.values()].filter((m) => m.crypt === d.key);

test('Werkzeuge wachsen auch beim Host mit dem Helden, für jeden Mitspieler', () => {
  const s = setup();
  hello(s, 1);
  const pl = s.host.players.get('g1');
  for (const level of [1, 5, 10, 20]) {
    s.hero('g1').level = level;
    s.send({ t: 'loadout', active: 'pickaxe', upgrades: {}, skip: [] }, 'g1');
    const l = toolLevel(level);
    assert.deepEqual([pl.loadout.tools.pickaxe, pl.loadout.tools.shovel, pl.loadout.tools.axe], [l, l, l], `Level ${level}`);
  }
});

test('Wer wieder beitritt, behält sein Zuhause, auch wenn das Laden dauert', () => {
  const s = setup(),
    start = s.state.base.home,
    far = ['medium', 'large'].flatMap((k) => s.sites.around(k, start.x, start.z, 5000)).map((q) => q.site).find((q) => q.safe && Math.hypot(q.x - start.x, q.z - start.z) > 400).ready();
  hello(s, 1);
  pos(s, 'g1', [far.home.x, far.home.y, far.home.z]);
  s.run(1);
  const home = { ...s.hero('g1').home };
  assert.equal(home.n, far.name);
  pos(s, 'g1', [far.x + 400, far.y, far.z + 400]);
  s.run(1);
  s.net.peers.delete('g1');
  s.host.removePlayer('g1');
  const box = hello(s, 1, 'g1b');
  s.run(3); // er lädt noch und steht für den Host am Startpunkt
  pos(s, 'g1b', [far.x + 400, far.y, far.z + 400]);
  s.run(1);
  assert.deepEqual({ ...s.hero('g1b').home }, home);
  assert.ok(!box.some((m) => m.t === 'arrive'), 'keine Meldung über einen Ort, an dem er nie war');
});

test('Wer beim Sieg am Boden liegt, bekommt seinen Anteil und bleibt liegen', () => {
  const s = setup();
  hello(s, 1);
  const d = dungeon(s),
    { boss: at } = d.dungeon;
  s.safe();
  s.go(at, -3);
  s.go(at, 3, 0, 'g1');
  s.run(0.4);
  const boss = dwellers(s, d).find((m) => m.e === 2),
    mia = s.hero('g1');
  boss.hate.g1 = boss.max * 0.9;
  boss.hate.host = 1;
  mia.xp = xpFor(mia.level) - 1; // der Sieg bringt den Aufstieg
  const before = { gold: mia.gold, level: mia.level, dungeons: mia.dungeons };
  s.fell('g1');
  s.adv.wound(boss, 1e9, null);
  s.run(0.2);
  assert.ok(mia.gold > before.gold && mia.level > before.level && mia.dungeons > before.dungeons, JSON.stringify(before));
  assert.equal(mia.hp, 0, 'der Aufstieg richtet niemanden auf');
  assert.ok(s.adv.towns.cleared[d.key].by.includes('p1'), 'und darf an die Truhe');
});

test('Der letzte Treffer kommt an, bevor das Monster aus der Liste verschwindet', () => {
  const s = setup();
  s.go(firstTown(s), 200);
  s.safe();
  const [x, y, z] = s.pl.p,
    m = s.adv.spawn('goblin', x, y, z + 2, 1);
  s.run(0.3);
  s.net.local.length = 0;
  m.hate.host = 1;
  s.adv.wound(m, 1e9, null);
  s.run(0.5);
  const order = s.net.local.filter((q) => q.t === 'mobs' || q.t === 'advFx'),
    die = order.findIndex((q) => q.t === 'advFx' && q.l.some((e) => e[0] === 'die')),
    gone = order.findIndex((q) => q.t === 'mobs' && !JSON.stringify(q.l).includes(`"${m.id}"`) && !q.l.some((e) => e[0] === m.id || e.id === m.id));
  assert.ok(die >= 0 && gone >= 0);
  assert.ok(die < gone, `Tod an Stelle ${die}, Liste ohne ihn an Stelle ${gone}`);
});

test('Schwerer Modus bleibt an, bis der Dungeon bezwungen ist oder jemand ihn ausschaltet', () => {
  const s = setup(),
    d = dungeon(s),
    { altar } = d.dungeon,
    shown = () => s.net.local.filter((m) => m.t === 'crypt' && m.op === 'state').at(-1).hard.includes(d.key),
    level = () => dwellers(s, d).find((m) => m.e === 2).l;
  s.h.dungeons = 1;
  s.safe();
  s.go(altar);
  s.run(0.4);
  const easy = level();
  s.act({ t: 'hHard' });
  const hard = level();
  assert.ok(hard > easy && shown());
  s.go(altar, 0, 900); // weit weg: der Host vergisst den Dungeon
  s.run(1);
  assert.equal(dwellers(s, d).length, 0);
  s.go(altar);
  s.run(0.5);
  assert.deepEqual([level(), shown()], [hard, true]);
  s.act({ t: 'hHard' });
  assert.deepEqual([level(), shown()], [easy, false]);
});

test('Ein Dungeon füllt sich wieder, ohne dass Gegner doppelt dastehen', () => {
  const s = setup(),
    d = dungeon(s),
    D = d.dungeon;
  s.safe();
  s.go(D.boss);
  s.run(0.4);
  const first = dwellers(s, d).length,
    boss = dwellers(s, d).find((m) => m.e === 2);
  boss.hate.host = 1;
  s.adv.slay(boss);
  s.run(0.3);
  assert.equal(dwellers(s, d).length, first - 1, 'die anderen leben noch');
  // wer nur am Eingang wartet, hält ihn nicht leer
  s.go(D.entry);
  s.run(1);
  s.adv.towns.cleared[d.key].at -= 24 * 3600 * 1000;
  s.run(1);
  assert.equal(dwellers(s, d).length, first);
  assert.equal(dwellers(s, d).filter((m) => m.e === 2).length, 1);
  assert.ok(!s.adv.towns.cleared[d.key], 'die Truhe ist auch wieder zu');
});

test('Geleerte Fundstellen: Wer dazukommt, erfährt davon', () => {
  const s = setup(),
    gen = s.state.world.gen;
  let f = null;
  for (let r = 0; r < 40 && !f; r++)
    for (let gx = -r; gx <= r && !f; gx++)
      for (let gz = -r; gz <= r && !f; gz++) {
        const q = Math.max(Math.abs(gx), Math.abs(gz)) === r && forageAt(gen, gx, gz);
        if (q) f = { ...q, id: `${gx},${gz}` };
      }
  s.at(f.x, f.y, f.z);
  const had = s.h.food[f.k];
  s.act({ t: 'hForage', id: f.id });
  assert.equal(s.h.food[f.k], had + f.n);
  const box = hello(s, 1);
  s.run(1);
  assert.ok(box.some((m) => m.t === 'picked' && m.id === f.id && m.left > 0), 'schon beim Beitritt');
  box.length = 0;
  s.at(f.x, f.y, f.z, 'g1');
  s.act({ t: 'hForage', id: f.id }, 'g1');
  assert.ok(box.some((m) => m.t === 'picked' && m.id === f.id), 'und wenn er es trotzdem versucht');
});

const castle = (s) => s.sites.around('large', 0, 53, 4500).map((q) => q.site).find((q) => q.stage).ready();

test('Überfall: Wer am Ende am Boden liegt, war trotzdem dabei', () => {
  const s = setup();
  hello(s, 1);
  const c = castle(s),
    T = s.adv.towns,
    mia = s.hero('g1');
  s.h.level = mia.level = Math.max(12, raidFrom(c));
  s.h.hp = heroStats(s.h).maxHp;
  mia.hp = heroStats(mia).maxHp;
  s.safe();
  s.go(c.heart);
  s.go(c.heart, 2, 0, 'g1');
  s.run(0.3);
  const r = T.startRaid(c, 1);
  for (let i = 0; i < 200 && T.raids.has(c.key); i++) {
    s.run(0.5);
    if (r.st !== 'fight') continue;
    if (r.wave === r.waves && mia.hp > 0) s.fell('g1');
    for (const id of [...r.mobs]) {
      const m = s.adv.mobs.get(id);
      if (m) (m.hate.g1 = 5), (m.hate.host = 5), s.adv.slay(m);
    }
  }
  assert.ok(!T.raids.has(c.key), 'abgewehrt');
  assert.deepEqual([s.h.raids, mia.raids], [1, 1]);
});

test('Eine besetzte Burg wird zum Zuhause, sobald sie befreit ist', () => {
  const s = setup(),
    c = castle(s),
    T = s.adv.towns;
  s.h.level = 30;
  s.safe();
  s.run(0.5);
  T.startRaid(c, 0);
  const lost = T.raids.get(c.key);
  s.at(c.x + c.safe + 60, c.y + 1, c.z);
  s.run(1.5);
  lost.hp = 0;
  s.run(1);
  assert.ok(T.taken(c));
  s.safe();
  s.go(c.home);
  s.run(1);
  assert.notEqual(s.h.home?.n, c.name, 'solange sie besetzt ist, nicht');
  s.net.local.length = 0;
  s.h.houses[c.key] = 1;
  s.act({ t: 'hHouse', op: 'sleep' });
  assert.match(s.fails().at(-1) || '', /besetzt/);
  for (let i = 0; i < 40 && T.taken(c); i++) {
    for (const id of [...lost.mobs]) {
      const m = s.adv.mobs.get(id);
      if (m) (m.hate.host = 1), s.adv.wound(m, 1e9, null);
    }
    s.safe();
    s.run(0.5);
  }
  s.run(1);
  assert.ok(!T.taken(c));
  assert.equal(s.h.home?.n, c.name);
});

test('Ein Haus lässt sich am Schild und an der Truhe kaufen', () => {
  for (const at of ['sign', 'chest']) {
    const s = setup(),
      t = firstTown(s);
    s.h.fame[t.key] = RANKS[HOUSE_RANK].from;
    s.h.gold = 1e5;
    s.go(t.house[at]);
    s.act({ t: 'hHouse', op: 'buy' });
    assert.equal(s.h.houses[t.key], 1, at);
  }
});

test('Edelsteine: Der Reiter beim Schmied öffnet sich auch mit einer fertig geschliffenen Waffe', () => {
  const s = setup(),
    t = firstTown(s),
    smith = t.npcs.find((n) => n.role === 'smith');
  Object.assign(s.h, { level: 20, gold: 1e6, gems: { fire: 20, ice: 20, blood: 20 } });
  s.go(smith, 0, 1);
  s.run(0.1);
  const ui = Object.assign(Object.create(AdventureUI.prototype), { c: { hero: s.h, stats: heroStats(s.h) }, g: nothing, gemSel: null, sel: null, key: () => 'Q' });
  for (let n = 0; n <= 3; n++) {
    assert.equal(s.h.gear.weapon.g?.n || 0, n);
    assert.ok(ui.gemHtml().length > 100, `Stufe ${n}`);
    if (n < 3) s.act({ t: 'hGem', id: s.h.gear.weapon.id, k: 'fire' });
  }
});

test('Die Geschichte geht für jedes Level weiter, auch wenn das Umland längst zu leicht ist', () => {
  const s = setup(),
    t = firstTown(s),
    key = `${t.key}:${t.npcs.findIndex((n) => n.role === 'elder')}`,
    chapter = STORY.findIndex((c) => c.type === 'bounty');
  while (!s.sites.campsNear(t, 1000));
  for (const level of [STORY[chapter].level, 25, 45, 60, 80]) {
    const q = offerOf(s.sites, key, { ...s.h, level, story: chapter });
    assert.deepEqual([q?.story, q?.type], [chapter, 'bounty'], `Level ${level}`);
  }
});
