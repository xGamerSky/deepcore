/** Abenteuermodus: die tiefen Dungeons mit Fallen, Runentor und Geheimkammer, dazu der schwere Modus */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import { BLOCK_BY_KEY } from '../src/world/BlockRegistry.js';
import { DEEP, RUNES, RUNE_BASE } from '../src/adventure/world/DeepDungeons.js';
import { HARD } from '../src/adventure/DeepHost.js';
import { BOSS_MOVES } from '../src/adventure/Rules.js';
import { BACK } from '../src/adventure/Extras.js';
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
  return { state, net, host, pl, adv, sites: state.world.gen.sites, run, go, h: adv.hero(pl), send: (m) => adv.handle(pl, m), said: (op) => net.local.filter((m) => m.t === 'crypt' && m.op === op) };
}
/** je ein Dungeon jeder Art, für alle Tests nur einmal gesucht (Startwert 4711) */
const spots = {};
const found = (s) => {
  if (!Object.keys(spots).length)
    for (const { site } of s.sites.around('medium', 0, 53, 13000)) if (DEEP.some((t) => t.key === site.theme)) spots[site.theme] ??= [site.x, site.z];
  return Object.fromEntries(Object.entries(spots).map(([k, [x, z]]) => [k, s.sites.near('medium', x, z).ready()]));
};
/** Welche Felder erreicht man zu Fuß? */
function walk(s, from) {
  const first = [Math.floor(from.x), Math.round(from.y), Math.floor(from.z)],
    seen = new Set([first.join()]),
    todo = [first];
  while (todo.length) {
    const [x, y, z] = todo.pop();
    if (Math.max(Math.abs(x - from.x), Math.abs(z - from.z)) > (y > from.y - 6 ? 24 : 110)) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const Y = s.adv.floor(x + dx + 0.5, z + dz + 0.5, y, 1.8, 1, 3);
      if (Y === null) continue;
      const n = [x + dx, Y, z + dz];
      if (seen.has(n.join())) continue;
      seen.add(n.join());
      todo.push(n);
    }
  }
  return (p, r = 1) => {
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) for (let y = -1; y <= 1; y++) if (seen.has([Math.floor(p.x) + x, Math.round(p.y) + y, Math.floor(p.z) + z].join())) return true;
    return false;
  };
}
/** hineinstellen, ohne dass Gegner stören */
function enter(s, site) {
  s.go(site.dungeon.spawns[0]);
  s.pl.adv.safeTo = 1e9;
  s.run(0.3);
  const c = s.adv.towns.crypts.get(site.key);
  assert.ok(c && s.pl.adv.crypt?.key === site.key);
  return c;
}
const solve = (s, d) => {
  for (const c of d.order) {
    const i = d.runes.findIndex((q) => q.c === c);
    s.go(d.runes[i], 0, 1.4);
    s.send({ t: 'hRune', i });
  }
};
const S = setup(),
  ALL = found(S);

test('Alle tiefen Dungeons kommen vor: erst ist nur die Halle erreichbar, nach den Runen auch Endgegner und Truhe', () => {
  assert.deepEqual(Object.keys(ALL).sort(), DEEP.map((t) => t.key).sort());
  for (const [k, site] of Object.entries(ALL)) {
    const q = site.dungeon,
      d = q.deep,
      c = enter(S, site);
    let at = walk(S, q.entry);
    for (const o of d.runes) assert.ok(at(o, 2), `${k}: Rune ${o.c}`);
    for (const o of q.spawns) assert.ok(at(o), `${k}: Gegner ${[o.x - site.x, o.y - site.y, o.z - site.z]}`);
    for (const o of d.traps) assert.ok(at(o), `${k}: Falle`);
    assert.ok(at(d.looseAt) && !at(d.hoard, 2) && !at(q.boss) && !at(q.chest), `${k}: Tor und Mauer sind zu`);
    solve(S, d);
    assert.ok(c.open, k);
    at = walk(S, q.entry);
    assert.ok(at(q.boss) && at(q.chest, 3) && !at(d.hoard, 2), `${k}: Thronsaal`);
    S.go(d.looseAt);
    S.send({ t: 'hHoard' });
    assert.ok(walk(S, q.entry)(d.hoard, 2), `${k}: Geheimkammer`);
    assert.ok(BOSS_MOVES[q.boss.k], `${k}: Angriffe des Endgegners`);
  }
});

test('Runen: falsche löscht alle und löst eine Falle aus, aus der Ferne geht nichts, neu gefüllt ist alles wieder zu', () => {
  const s = setup(),
    site = found(s).frost,
    d = site.dungeon.deep,
    c = enter(s, site),
    base = (q) => s.state.world.getBlock(Math.floor(q.x), q.y, Math.floor(q.z)),
    lit = () => d.runes.filter((q) => base(q) === BLOCK_BY_KEY[RUNE_BASE[1]].id).length,
    idx = (n) => d.runes.findIndex((q) => q.c === d.order[n]);
  s.send({ t: 'hRune', i: idx(0) });
  for (const i of [9, -1, 'x', undefined]) s.send({ t: 'hRune', i });
  assert.equal(lit(), 0);
  s.go(d.runes[idx(0)], 1);
  s.send({ t: 'hRune', i: idx(0) });
  s.send({ t: 'hRune', i: idx(0) });
  assert.deepEqual([c.runes, lit()], [1, 1], 'zweimal berühren schadet nicht');
  s.go(d.runes[idx(2)], 1);
  s.pl.adv.safeTo = 0;
  const hp = s.h.hp;
  s.send({ t: 'hRune', i: idx(2) });
  assert.deepEqual([c.runes, lit(), s.said('rune').length], [0, 0, 1]);
  s.run(1.2);
  assert.ok(s.h.hp < hp, 'die Falle trifft, wer stehen bleibt');
  s.h.hp = hp;
  s.pl.adv.safeTo = 1e9;
  solve(s, d);
  assert.ok(c.open && s.said('gate').length === 1);
  assert.ok(d.gate.every((g) => !s.state.world.getBlock(...g)));
  s.adv.towns.fill(c);
  assert.ok(!c.open && lit() === 0 && d.gate.every((g) => s.state.world.getBlock(...g) === BLOCK_BY_KEY[d.gateBlock].id));
});

test('Fallen: warnen zuerst, treffen nur, wer im Feld bleibt, und ruhen ohne Besuch', () => {
  const s = setup(),
    site = found(s).ember,
    d = site.dungeon.deep,
    c = enter(s, site),
    foes = [...c.mobs];
  for (const id of foes) s.adv.mobs.delete(id);
  c.mobs.clear();
  const kinds = [],
    q = d.traps[4];
  const watch = (sec) => {
    for (let i = 0; i < sec * 20; i++) {
      s.adv.fx = Object.assign([], { push: (...a) => (kinds.push(...a.map((e) => e[0])), a.length) });
      s.run(0.05);
    }
  };
  s.go(q);
  s.pl.adv.safeTo = 0;
  const hits = [],
    hurt = s.adv.hurt.bind(s.adv);
  s.adv.hurt = (p, dmg, l, by) => (hits.push(by.name), hurt(p, 0, l, by));
  watch(q.every + 1.2);
  assert.ok(kinds.indexOf('warn') >= 0 && kinds.indexOf('warn') < kinds.indexOf('trap'));
  assert.deepEqual([...new Set(hits)], ['Eine Falle']);
  // gleich neben der Falle ist man sicher, und man kann dort auch stehen
  const at = walk(s, site.dungeon.entry),
    safe = [...Array(16)].map((_, i) => ({ x: q.x + Math.cos(i * 0.3927) * (q.r + 1), y: q.y, z: q.z + Math.sin(i * 0.3927) * (q.r + 1) })).find((o) => at(o, 0) && d.traps.every((t) => Math.hypot(t.x - o.x, t.z - o.z) > t.r + 0.6));
  assert.ok(safe, 'Platz neben der Falle');
  s.go(safe);
  s.adv.zones.length = hits.length = 0;
  watch(q.every);
  assert.deepEqual(hits, []);
});

test('Geheimkammer: Mauer eindrücken, Truhe einmal leeren, später füllt sie sich wieder', () => {
  const s = setup(),
    site = found(s).maze,
    d = site.dungeon.deep;
  enter(s, site);
  s.go(d.hoard, 0, -1);
  s.h.gold = 0;
  s.go(d.looseAt);
  s.send({ t: 'hHoard' });
  assert.equal(s.h.gold, 0, 'erst fällt nur die Mauer');
  assert.ok(d.loose.every((g) => !s.state.world.getBlock(...g)));
  s.go(d.hoard, 0, -1);
  s.send({ t: 'hHoard' });
  const gold = s.h.gold;
  assert.ok(gold > 100 && Object.values(s.h.gems).reduce((a, b) => a + b, 0) === 1);
  s.send({ t: 'hHoard' });
  assert.equal(s.h.gold, gold);
  s.state.meta.hoards[site.key].at -= BACK + 1;
  s.send({ t: 'hHoard' });
  assert.ok(s.h.gold > gold);
});

test('Schwerer Modus: erst nach einem Sieg, nicht während jemand unten ist, stärkere Gegner und bessere Truhe', () => {
  const s = setup(),
    site = found(s).shadow,
    a = site.dungeon.altar;
  assert.ok(walk(s, { x: a.x, y: a.y, z: a.z + 2 })(site.dungeon.entry, 2), 'Blutstein steht am Eingang');
  s.pl.adv.safeTo = 1e9;
  s.go(a, 0, 2);
  s.run(0.3);
  const c = s.adv.towns.crypts.get(site.key),
    boss = () => s.adv.mobs.get([...c.mobs].find((id) => s.adv.mobs.get(id).e === 2)),
    level = boss().l,
    count = c.mobs.size;
  s.send({ t: 'hHard' });
  assert.ok(!c.hard, 'braucht erst einen Sieg');
  s.h.dungeons = 1;
  s.send({ t: 'hHard' });
  assert.ok(c.hard);
  assert.deepEqual([boss().l, c.mobs.size], [level + HARD.level, count]);
  assert.deepEqual(s.said('state').at(-1).hard, [site.key]);
  s.send({ t: 'hHard' });
  assert.deepEqual([c.hard, boss().l], [false, level]);
  s.send({ t: 'hHard' });
  const b = boss();
  s.go(site.dungeon.chest);
  s.run(0.2);
  b.hate[s.pl.id] = 1;
  s.adv.slay(b);
  const bag = s.h.bag.length;
  s.send({ t: 'hChest' });
  assert.equal(s.h.bag.length, bag + 3);
  assert.equal(s.said('chest').at(-1).gems, 3);
  assert.ok(!c.hard, 'gilt nur für diesen Durchgang');
});

test('Texte der tiefen Dungeons gibt es auf Englisch', () => {
  globalThis.document ??= { documentElement: {}, body: null };
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  const words = [...DEEP.flatMap((t) => [t.name, t.bossName]), ...RUNES.map((q) => `Runenstein berühren (${q.name})`), 'Eine Falle', 'Geheimkammer', '💀 Eiskrypta: schwerer Modus. Gegner sind stärker, die Truhe ist es auch.', 'Eiskrypta: wieder normal schwer.'];
  assert.deepEqual(words.filter((w) => tr(w) === w), []);
});
