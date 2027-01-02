/** Ferne Regionen ab Level 50: neue Monster und ihre Bilder, Angriffe der neuen Endgegner, Überfälle, Lager und die Ziele der Geschichte */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fresh, hostWorld } from './host-suite.mjs';
import * as R from '../src/adventure/Rules.js';
import { STORY } from '../src/adventure/Story.js';
import { HARD } from '../src/adventure/DeepHost.js';
import { DEEP } from '../src/adventure/world/DeepDungeons.js';
import { RAIDERS } from '../src/adventure/TownHost.js';
import { gangOf } from '../src/adventure/SpotHost.js';
import { offerOf } from '../src/adventure/Quests.js';

const X = 200,
  Z = 200;
/** ebene Halle, ein Endgegner im Norden, der Held zehn Meter davor */
function arena(kind, dist = 10) {
  const s = hostWorld(fresh('99', 'adventure')),
    adv = s.host.adventure,
    w = s.state.world,
    Y = w.gen.surfaceTop(X, Z) + 1,
    stone = w.getBlock(X, Y - 1, Z);
  adv.populate = () => {};
  adv.towns.update = () => {};
  for (let x = -24; x <= 24; x++)
    for (let z = -24; z <= 24; z++) {
      w.setBlock(X + x, Y - 1, Z + z, stone);
      for (let h = 0; h < 14; h++) w.setBlock(X + x, Y + h, Z + z, 0);
    }
  s.pl.p = [X + 0.5, Y, Z + 0.5];
  adv.hero(s.pl).hp = 1e9;
  s.pl.adv.safeTo = 0;
  const m = adv.spawn(kind, X + 0.5, Y, Z + 0.5 + dist, R.MOBS[kind].from, 2),
    hits = [];
  adv.hurt = (pl, dmg, l, from) => hits.push({ id: pl.id, dmg, dot: from.dot });
  /** diesen Angriff ausführen und abwarten; move: was der Held derweil tut */
  const cast = (k, move = () => {}) => {
    m.nextMove = 0;
    m.moves = R.BOSS_MOVES[kind].indexOf(k) - 1;
    if (m.moves < 0) m.moves += R.BOSS_MOVES[kind].length;
    assert.equal(adv.bossMove(m, 0.05, s.pl, [s.pl], dist), true);
    assert.equal(m.cast.k, k);
    const zones = adv.zones.map((z) => ({ ...z }));
    move(s.pl, m);
    for (let t = 0; t < 4; t += 0.05) {
      if (m.cast) adv.bossMove(m, 0.05, s.pl, [s.pl], dist);
      adv.runZones(0.05, [s.pl]);
      adv.moveShots(0.05, [s.pl]);
    }
    return zones;
  };
  return { s, adv, m, hits, cast, Y };
}

test('Neue Arten: jede hat zwei Bilder, einen Namen für den Anführer und taucht irgendwo auf', () => {
  const far = R.MONSTERS.filter((k) => R.MOBS[k].from >= 50);
  assert.ok(far.length >= 9);
  for (const k of R.MONSTERS) for (const e of [0, 1]) assert.ok(existsSync(new URL(`../public/assets/adventure/mobs/${R.mobPic(k, e)}.webp`, import.meta.url)), `${k}: Bild ${R.mobPic(k, e)}`);
  for (const k of far) assert.notEqual(R.mobName(k, 0), R.mobName(k, 1));
  // alle acht Level kommt eine neue Art dazu, bis zum höchsten
  const from = [...new Set(R.MONSTERS.map((k) => R.MOBS[k].from))].sort((a, b) => a - b);
  for (let i = 1; i < from.length; i++) assert.ok(from[i] - from[i - 1] <= 8);
  assert.ok(R.MAX_LEVEL - from.at(-1) <= 8);
});

test('Endgegner: alle Angriffe gibt es, Helfer sind nicht stärker als sie selbst', () => {
  for (const [k, l] of Object.entries(R.BOSS_MOVES)) for (const mv of l) assert.ok(R.MOVES[mv], `${k}: ${mv}`);
  for (const t of DEEP.filter((o) => o.from >= 50)) assert.ok(new Set(R.BOSS_MOVES[t.boss]).size >= 3, t.key);
  for (const [k, h] of Object.entries(R.HELPERS)) assert.ok(R.MOBS[h].from <= Math.max(R.MOBS[k].from + 2, 8), `${k} ruft ${h}`);
});

test('Spalt: läuft auf den Helden zu, trifft ihn einmal; wer zur Seite geht, bleibt heil', () => {
  let a = arena('mummy');
  const z = a.cast('rift');
  assert.equal(z.length, R.MOVES.rift.n);
  for (let i = 1; i < z.length; i++) assert.ok(z[i].z < z[i - 1].z && z[i].t > z[i - 1].t, 'einer nach dem anderen');
  assert.equal(a.hits.length, 1, 'überlappende Kreise treffen nur einmal');
  a = arena('mummy');
  a.cast('rift', (pl) => (pl.p[0] += 3));
  assert.equal(a.hits.length, 0);
});

test('Kreuz: vier Arme, dazwischen ist man sicher', () => {
  let a = arena('naga', 7);
  assert.equal(a.cast('cross').length, R.MOVES.cross.n * 4);
  assert.equal(a.hits.length, 1);
  a = arena('naga', 7);
  a.cast('cross', (pl, m) => (pl.p = [m.x + 5.5, pl.p[1], m.z - 5.5]));
  assert.equal(a.hits.length, 0, 'schräg vor ihm trifft nichts');
});

test('Atem: ein Kegel, der nach außen breiter wird und brennt; hinter dem Drachen ist man sicher', () => {
  let a = arena('dragon', 9);
  const z = a.cast('breath'),
    n = R.MOVES.breath.n;
  assert.equal(z.length, (n * (n + 1)) / 2);
  const wide = (from) => Math.max(...z.slice(from).map((q) => q.x)) - Math.min(...z.slice(from).map((q) => q.x));
  assert.ok(wide(6) > 6, `außen ${wide(6)} m`);
  assert.equal(a.hits.length, 1);
  assert.equal(a.hits[0].dot.k, 'burn');
  a = arena('dragon', 9);
  a.cast('breath', (pl, m) => (pl.p[2] = m.z + 6));
  assert.equal(a.hits.length, 0);
});

test('Fächer: sieben Geschosse, jeden trifft höchstens eines, wer sich bewegt, findet eine Lücke', () => {
  let a = arena('lich', 4);
  a.cast('volley');
  const shots = a.s.net.local.filter((q) => q.t === 'shot');
  assert.equal(shots.length, R.MOVES.volley.n);
  assert.ok(shots.every((q) => q.k === 'soul'));
  assert.equal(a.hits.length, 1);
  a = arena('lich', 10);
  a.cast('volley', (pl) => (pl.p[0] += 1.05));
  assert.equal(a.hits.length, 0, 'zwischen zwei Geschossen');
});

test('An einer Wand oder über Wasser entsteht kein Kreis', () => {
  const a = arena('naga', 7),
    w = a.s.state.world;
  for (let x = -24; x <= 24; x++) for (let y = 0; y < 6; y++) w.setBlock(X + x, a.Y + y, Z + 12, w.getBlock(X, a.Y - 1, Z));
  const z = a.cast('cross');
  assert.ok(z.length < R.MOVES.cross.n * 4 && z.every((q) => Math.floor(q.z) !== Z + 12));
});

test('Überfälle und Lager: nur Arten, die es auf diesem Level schon gibt', () => {
  for (const r of RAIDERS) {
    // vereinzelt dürfen Vorboten dabei sein, aber höchstens vier Level früher
    for (const k of [...r.l, r.boss]) assert.ok(R.MOBS[k].from <= r.from + 4, `ab ${r.from}: ${k}`);
    assert.ok(R.BOSS_MOVES[r.boss], r.boss);
  }
  const seen = new Set();
  for (let level = 1; level <= R.MAX_LEVEL; level++)
    for (const kind of ['camp', 'wagon'])
      for (let x = 0; x < 12; x++) {
        const g = gangOf({ kind, level, x, z: x });
        assert.ok(g.length > 0 && g.every((k) => R.MOBS[k].from <= Math.max(level, 1)), `${kind} ${level}: ${g}`);
        g.forEach((k) => seen.add(k));
      }
  for (const k of ['skeleton', 'lich', 'naga', 'stalker', 'gargoyle', 'storm']) assert.ok(seen.has(k), k);
});

test('Geschichte: Jeder Dungeon und jede Burg ist in verschiedenen Welten zu finden und passt zum Level', () => {
  for (const seed of ['4711', 'Birke', '99']) {
    const sites = fresh(seed, 'adventure').world.gen.sites,
      start = sites.cell('start', 0, 0).ready(),
      key = `${start.key}:${start.npcs.findIndex((n) => n.role === 'elder')}`,
      hero = { ...R.newHero(), rounds: {}, quests: [] };
    STORY.forEach((c, i) => {
      if (c.type === 'bounty' || c.level < 23) return;
      const q = offerOf(sites, key, { ...hero, story: i, level: c.level });
      assert.deepEqual([q.story, q.type], [i, c.type], `${seed}: Kapitel ${i + 1}`);
      if (c.theme) assert.ok(q.lvl + (c.hard ? HARD.level : 0) >= c.level - 4 && q.lvl <= c.level + 5, `${seed}: Kapitel ${i + 1} für Level ${c.level} führt zu Level ${q.lvl}`);
      if (c.near) {
        const l = sites.around('large', start.x, start.z, 9500).find((o) => o.site.key === q.what).site.level;
        assert.ok(l >= c.level - c.near && l <= c.level + 4, `Burg mit Level ${l}`);
      }
    });
  }
});

test('Geschichte: Der Fürst der Glut und der Weltenfresser bringen besonderen Lohn, alle erfahren es', () => {
  const deeds = STORY.filter((c) => c.deed);
  assert.deepEqual(deeds.map((c) => c.theme), ['ember', 'void', 'void']);
  assert.equal(STORY.at(-1), deeds[2]);
  assert.ok(deeds[1].item > deeds[0].item && deeds[2].gems > deeds[1].gems && deeds[1].gems > deeds[0].gems && R.RARITIES[deeds[2].item]);
  const s = hostWorld(fresh('99', 'adventure')),
    adv = s.host.adventure,
    h = adv.hero(s.pl),
    said = [];
  s.host.notice = (t) => said.push(t);
  h.level = R.MAX_LEVEL;
  for (const c of deeds) {
    h.story = STORY.indexOf(c);
    const q = { id: 'x', npc: '0,0:0', type: 'dungeon', what: '0,0', story: h.story, need: 1, have: 1, gold: 1, xp: 1, item: c.item, gems: c.gems };
    h.quests = [q];
    adv.towns.finish(s.pl, q);
    assert.ok(said.at(-1).includes(c.deed), said.at(-1));
    assert.ok(h.bag.at(-1).r >= c.item);
  }
  assert.equal(h.story, STORY.length);
  assert.equal(said.length, 3);
});