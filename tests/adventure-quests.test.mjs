/** Abenteuermodus: Jagd, Kopfgeld, Botengang, Geleit und die Geschichte */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import * as Q from '../src/adventure/Quests.js';
import { STORY, ACTS } from '../src/adventure/Story.js';
import { MOBS, loadHero } from '../src/adventure/Rules.js';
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
  return { state, net, host, pl, adv, sites: state.world.gen.sites, run, go, h: adv.hero(pl), send: (m) => adv.handle(pl, m), said: (op) => net.local.filter((m) => m.t === 'quest' && m.op === op) };
}
const town = (s) => s.sites.town(0, 53).ready();
/** Bewohner eines Berufs, der gerade einen Auftrag dieser Art hat; stellt den Spieler daneben */
function giver(s, type, level, site = town(s)) {
  s.h.level = level;
  s.sites.campsNear(site, Infinity);
  for (let r = 0; r < 12; r++)
    for (let i = 0; i < site.npcs.length; i++) {
      const key = `${site.key}:${i}`;
      s.h.rounds[key] = r;
      if (Q.offerOf(s.sites, key, s.h)?.type !== type) continue;
      const n = site.npcs[i];
      s.pl.p = [n.x, n.y, n.z + 1];
      s.pl.adv.safeTo = 1e9;
      return key;
    }
  assert.fail(`niemand bietet ${type}`);
}
const take = (s, type, level, site) => {
  s.h.story = STORY.length;
  const key = giver(s, type, level, site);
  s.send({ t: 'hQuest', op: 'take', npc: key });
  const q = s.h.quests.find((o) => o.npc === key);
  assert.equal(q?.type, type);
  return q;
};

test('Jagd: nur Tiere der Umgebung, jedes erlegte zählt', () => {
  const s = setup(),
    q = take(s, 'hunt', 5);
  assert.ok(MOBS[q.what].temper);
  for (let i = 0; i < q.need; i++) {
    const m = s.adv.spawn(q.what, s.pl.p[0] + 2, s.pl.p[1], s.pl.p[2], 3);
    m.hate[s.pl.id] = 1;
    s.adv.slay(m);
  }
  assert.ok(Q.questDone(q, s.h));
  const gold = s.h.gold;
  s.send({ t: 'hQuest', op: 'turn', npc: q.npc });
  assert.equal(s.h.gold, gold + q.gold);
  assert.equal(s.h.quests.length, 0);
});

test('Kopfgeld: führt zu einem Lager in der Nähe, das dafür wieder besetzt ist', () => {
  const s = setup(),
    key = giver(s, 'bounty', 6);
  s.h.story = STORY.length;
  const what = Q.offerOf(s.sites, key, s.h).what;
  s.state.meta.spots[what] = { at: Date.now(), by: [] };
  s.adv.towns.spots.done[what] = s.state.meta.spots[what];
  s.send({ t: 'hQuest', op: 'take', npc: key });
  const q = s.h.quests[0];
  s.go(q.place, 0, 3);
  s.run(0.5);
  const foes = [...s.adv.mobs.values()].filter((m) => m.spot === q.what);
  assert.ok(foes.length >= 1);
  for (const m of foes) {
    m.hate[s.pl.id] = 1;
    s.adv.slay(m);
  }
  assert.ok(Q.questDone(q, s.h));
});

test('Botengang: Lohn gibt es beim Empfänger, nicht beim Absender', () => {
  const s = setup(),
    q = take(s, 'courier', 4);
  s.send({ t: 'hQuest', op: 'turn', npc: q.npc });
  s.send({ t: 'hQuest', op: 'turn', npc: q.to });
  assert.equal(s.h.quests.length, 1, 'zu weit weg');
  const f = Q.findNpc(s.sites, q.to);
  assert.ok(f && f.site.key !== town(s).key);
  assert.equal(Q.npcMark(s.sites, q.to, s.h).t, '?');
  s.pl.p = [f.npc.x, f.npc.y, f.npc.z + 1];
  s.send({ t: 'hQuest', op: 'turn', npc: q.to });
  assert.equal(s.h.quests.length, 0);
  assert.equal(s.h.gold, q.gold);
  assert.equal(s.h.rounds[q.npc] > 0, true);
});

test('Geleit: Der Reisende folgt bis ins Ziel, unterwegs gibt es Überfälle, dann kommt der Lohn von selbst', () => {
  const s = setup(),
    q = take(s, 'escort', 6),
    [x0, y0, z0] = s.pl.p;
  s.run(0.3);
  const e = s.adv.towns.escorts.on.get('p0');
  assert.ok(e && e.marks.length >= 2);
  assert.equal(s.adv.towns.escorts.view(s.pl).length, 1);
  // zweites Geleit geht nicht, die Kutsche auch nicht
  const D = Math.hypot(q.place.x - x0, q.place.z - z0);
  let worst = 0,
    fights = 0,
    y = y0;
  for (let i = 0; i <= D * 5 && s.h.quests.length; i++) {
    const k = Math.min(1, i / (D * 5)),
      x = x0 + (q.place.x - x0) * k,
      z = z0 + (q.place.z - z0) * k;
    y = s.adv.floor(x, z, y, 1.8, 6, 30) ?? s.state.world.gen.surfaceTop(Math.floor(x), Math.floor(z)) + 1;
    s.pl.p = [x, y, z];
    s.run(0.05);
    worst = Math.max(worst, Math.hypot(e.b.x - x, e.b.z - z));
    const foes = [...s.adv.mobs.values()].filter((m) => m.ambush);
    if (foes.length) fights++;
    for (const m of foes) s.adv.mobs.delete(m.id);
  }
  assert.ok(fights >= 2, `Überfälle: ${fights}`);
  assert.ok(worst < 50, `Abstand ${worst}`);
  assert.equal(s.h.quests.length, 0);
  assert.equal(s.h.gold, q.gold);
  assert.equal(s.adv.towns.escorts.on.size, 0);
});

test('Geleit: Räuber greifen den Reisenden an; stirbt er, ist der Auftrag gescheitert', () => {
  const s = setup(),
    q = take(s, 'escort', 6);
  // vor die Stadt
  const x = town(s).x + (q.place.x - town(s).x) * 0.4,
    z = town(s).z + (q.place.z - town(s).z) * 0.4;
  s.pl.p = [x, s.state.world.gen.surfaceTop(Math.floor(x), Math.floor(z)) + 1, z];
  s.run(0.3);
  const e = s.adv.towns.escorts.on.get('p0');
  s.h.hp = 1;
  s.pl.adv.safeTo = 1e9;
  const foes = () => [...s.adv.mobs.values()].filter((m) => m.ambush);
  if (!foes().length) s.adv.towns.escorts.ambush(e, s.pl, [s.pl]);
  assert.ok(foes().length >= 2);
  const hp = e.hp;
  s.run(12);
  assert.ok(e.hp < hp, 'getroffen');
  e.hp = 0;
  s.run(0.2);
  assert.equal(s.h.quests.length, 0);
  assert.equal(s.said('fail').length, 1);
  assert.equal(s.h.gold, 0);
});

test('Geschichte: alle Kapitel der Reihe nach, jedes mit erreichbarem Ziel und Lohn', () => {
  const s = setup(),
    i = town(s).npcs.findIndex((n) => n.role === 'elder'),
    key = `${town(s).key}:${i}`,
    n = town(s).npcs[i];
  s.sites.campsNear(town(s), Infinity);
  for (let c = 0; c < STORY.length; c++) {
    s.h.level = Math.max(1, STORY[c].level - 1);
    if (c) assert.equal(Q.offerOf(s.sites, key, s.h).story, undefined, 'erst ab dem Level');
    s.h.level = STORY[c].level;
    s.pl.p = [n.x, n.y, n.z + 1];
    s.send({ t: 'hQuest', op: 'take', npc: key });
    const q = s.h.quests[0];
    assert.deepEqual([q?.story, q?.type], [c, STORY[c].type]);
    // Kräuter und Pilze wachsen überall, alles andere hat einen Ort
    if (q.type === 'gather') assert.ok(q.need > 1);
    else assert.ok(Number.isFinite(q.place.x + q.place.z));
    assert.equal(loadHero(JSON.parse(JSON.stringify(s.h))).quests.length, 1, 'übersteht das Speichern');
    if (q.to) {
      const f = Q.findNpc(s.sites, q.to);
      s.pl.p = [f.npc.x, f.npc.y, f.npc.z + 1];
    } else if (q.type === 'gather') s.h.food[q.what] = q.need;
    else q.have = q.need;
    const gems = Object.values(s.h.gems).reduce((a, b) => a + b, 0);
    s.send({ t: 'hQuest', op: 'turn', npc: q.to || key });
    assert.equal(s.h.story, c + 1);
    assert.ok(Object.values(s.h.gems).reduce((a, b) => a + b, 0) > gems);
    s.h.quests = [];
    s.h.bag = [];
  }
  assert.equal(Q.offerOf(s.sites, key, s.h).story, undefined, 'danach normale Aufträge');
});

test('Texte der neuen Aufträge und der Geschichte gibt es auf Englisch', () => {
  globalThis.document ??= { documentElement: {}, body: null };
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  const s = setup(),
    words = STORY.flatMap((c) => [c.title, c.text, c.end, c.deed, c.boss].filter(Boolean)).concat(ACTS, Object.values(Q.PARCELS));
  for (const t of ['hunt', 'bounty', 'courier', 'escort']) {
    s.h.story = STORY.length;
    const q = Q.offerOf(s.sites, giver(s, t, 6), s.h);
    words.push(Q.questTitle(q), Q.questText(q));
  }
  assert.deepEqual(words.filter((w) => tr(w) === w), []);
});
