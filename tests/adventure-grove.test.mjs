/** Pilzgrotte, Hexengarten, Werwolf und Hexenring (0.16.0), und dass ältere Welten dabei bleiben, wie sie waren */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, hostWorld } from './host-suite.mjs';
import { WorldState } from '../src/world/WorldState.js';
import { MOBS, MOVES, BOSS_MOVES, bodyOf } from '../src/adventure/Rules.js';
import { THEMES, themeFor } from '../src/adventure/world/Dungeons.js';
import { knownRadius } from '../src/adventure/world/AdventureSites.js';

const dungeons = (state, dist = 9000) => ['start', 'medium'].flatMap((k) => state.world.gen.sites.around(k, 0, 53, dist)).map((o) => o.site).filter((s) => s.kind === 'dungeon'),
  list = (state) => dungeons(state).map((s) => `${s.key} ${s.theme}`),
  FRESH = THEMES.filter((t) => t.since).map((t) => t.key);

test('Neue Welten kennen die neuen Dungeons, jede Art kommt vor', () => {
  const state = fresh('4711', 'adventure');
  assert.equal(state.meta.known, 0);
  for (const k of ['fungus', 'garden']) {
    assert.ok(FRESH.includes(k));
    assert.ok(dungeons(state).some((s) => s.theme === k), k);
  }
  for (let l = 1; l <= 80; l++) for (const v of [0, 0.4, 0.99]) assert.ok(!FRESH.includes(themeFor(l, v, true).key), 'alte Dungeons bleiben bei den alten Arten');
});

test('Ältere Welten: Wo schon jemand war, bleibt jeder Dungeon, wie er ist; weiter draußen gibt es die neuen', () => {
  const now = fresh('4711', 'adventure'),
    old = now.serialize(),
    old2 = structuredClone(old);
  delete old.meta.known;
  old.heroes = { p0: { level: 20, seen: ['0,53', '-1500,2000'], quests: [{ place: { x: 100, z: 200 } }] } };
  const w = new WorldState(old);
  assert.equal(w.meta.known, Math.ceil(Math.hypot(1500, 2000)) + 900);
  const near = (s) => Math.hypot(s.x, s.z) < w.meta.known,
    a = dungeons(w),
    b = new Map(dungeons(now).map((s) => [s.key, s.theme]));
  assert.ok(a.filter(near).length > 5 && a.filter(near).every((s) => !FRESH.includes(s.theme)));
  assert.ok(a.some((s) => !near(s) && FRESH.includes(s.theme)));
  // dieselben Orte, und außerhalb dasselbe wie in einer neuen Welt
  assert.ok(a.every((s) => b.has(s.key) && (near(s) || b.get(s.key) === s.theme)));
  // einmal festgehalten: Es ändert sich nichts mehr, wenn die Helden weiterziehen, auch nicht beim Mitspieler
  const again = w.serialize();
  again.heroes.p0.seen.push('9000,0');
  assert.deepEqual(list(new WorldState(structuredClone(again))), list(w));
  // auch die Räume passen zur gemerkten Art
  const s = a.filter(near).find((q) => q.theme !== b.get(q.key));
  if (s) assert.equal(s.ready().dungeon.theme, s.theme);
  assert.equal(new WorldState(old2).meta.known, 0);
});

test('Wie weit jemand gekommen ist, verraten Blöcke, besuchte Orte, Aufträge und geräumte Dungeons', () => {
  const r = (o) => knownRadius(o) - 900;
  assert.equal(r({}), 0);
  assert.equal(r({ terrain: { '50,-3,0': [] } }), 800);
  assert.equal(r({ heroes: { a: { seen: ['300,-400'] }, b: null } }), 500);
  assert.equal(r({ heroes: { a: { quests: [{ place: { x: 0, z: 700 } }, {}, null] } } }), 700);
  assert.equal(r({ meta: { dungeons: { '-600,800': {} }, spots: { '10,10': {} } } }), 1000);
  assert.equal(r({ heroes: { a: { seen: ['kaputt', 7], quests: 'x' } } }), 0);
});

/** Endgegner auf freiem Feld, der gleich den Hexenring wirkt; stand: Abstand des Helden von seiner Körperoberfläche */
function cast(kind, stand) {
  const s = hostWorld(fresh('99', 'adventure')),
    pl = s.pl,
    adv = s.host.adventure,
    w = s.state.world,
    X = 200,
    Z = 200,
    Y = w.gen.surfaceTop(X, Z) + 1,
    stone = w.getBlock(X, Y - 1, Z);
  adv.populate = () => {};
  adv.towns.update = () => {};
  for (let x = -15; x <= 15; x++)
    for (let z = -15; z <= 15; z++) {
      w.setBlock(X + x, Y - 1, Z + z, stone);
      for (let h = 0; h < 9; h++) w.setBlock(X + x, Y + h, Z + z, 0);
    }
  adv.hero(pl);
  pl.adv.safeTo = 0;
  const m = adv.spawn(kind, X + 0.5, Y, Z + 0.5, MOBS[kind].from, 2);
  pl.p = [X + 0.5, Y, Z + 0.5 + bodyOf(m).r + stand];
  let hits = 0;
  adv.hurt = () => hits++;
  m.nextMove = 0;
  m.moves = BOSS_MOVES[kind].length - 1; // der erste Angriff der Liste
  assert.equal(adv.bossMove(m, 0.05, pl, [pl], 5), true);
  assert.equal(m.cast.k, 'ring');
  const zones = adv.zones.length;
  for (let i = 0; i < 60; i++) adv.runZones(0.05, [pl]);
  return { hits, zones };
}

test('Hexenring: Zwischen den beiden Ringen und außerhalb ist man sicher, darin trifft er genau einmal', () => {
  for (const k of ['fungus', 'witch']) {
    const mv = MOVES.ring,
      first = mv.r + 0.1,
      at = (d) => cast(k, d);
    const inner = at(first);
    assert.ok(inner.zones > 12 && inner.zones < 60, `${inner.zones} Kreise`);
    assert.equal(inner.hits, 1, k);
    assert.equal(at(first + mv.gap / 2).hits, 0, `${k}: dazwischen`);
    assert.equal(at(first + mv.gap).hits, 1, `${k}: äußerer Ring`);
    assert.equal(at(first + mv.gap + mv.r + 0.6).hits, 0, `${k}: außerhalb`);
  }
});

test('Werwölfe jagen nur nachts, Pilzlinge und Moorhexen leben in Wald und Moor', () => {
  assert.ok(MOBS.werewolf.night && !MOBS.werewolf.biomes);
  for (const k of ['fungus', 'witch']) assert.ok(MOBS[k].biomes.includes('dark_forest') && MOBS[k].biomes.includes('swamp') && MOBS[k].dot.k === 'poison');
});
