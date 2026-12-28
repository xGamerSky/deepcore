/** Abenteuermodus: Der erste Dungeon ist in jeder Welt ganz da und zu Fuß zu schaffen, auch wenn ein zweiter dicht daneben liegt */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostWorld, fresh, copy } from './host-suite.mjs';
import { WorldState } from '../src/world/WorldState.js';

/** Welt mit einem Startwert, gen = Stand des Geländes (ältere Welten behalten ihren) */
function setup(seed, gen = null) {
  let st = fresh(seed, 'adventure');
  if (gen) {
    const data = copy(st.serialize());
    data.meta.gen = gen;
    st = new WorldState(data);
  }
  const s = hostWorld(st);
  s.adv = s.host.adventure;
  s.adv.populate = () => {};
  s.sites = st.world.gen.sites;
  s.adv.hero(s.pl); // betritt die Welt
  return s;
}
/** vom Eingang aus zu Fuß: Wie nah kommt man an Endgegner und Truhe, und weiß das Spiel dabei, wo man ist? */
function walk(s, d) {
  const D = d.dungeon,
    e = [Math.floor(D.entry.x), Math.round(D.entry.y), Math.floor(D.entry.z)],
    seen = new Set([e.join()]),
    todo = [e],
    r = { boss: 99, chest: 99, lost: 0 };
  while (todo.length) {
    const [x, y, z] = todo.pop();
    for (const k of ['boss', 'chest']) if (Math.abs(y - D[k].y) < 3) r[k] = Math.min(r[k], Math.hypot(x + 0.5 - D[k].x, z + 0.5 - D[k].z));
    if (y < d.y - 8 && d.blockAt(x, y, z) !== undefined && s.sites.dungeonAt(x + 0.5, y, z + 0.5)?.key !== d.key) r.lost++;
    if ((y > D.entry.y - 6 && Math.max(Math.abs(x - D.entry.x), Math.abs(z - D.entry.z)) > 24) || Math.max(Math.abs(x - d.x), Math.abs(z - d.z)) > d.r + 2 || y < D.floor - 6) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const Y = s.adv.floor(x + dx + 0.5, z + dz + 0.5, y, 1.8, 1, 3);
      if (Y === null) continue;
      const p = [x + dx, Y, z + dz];
      if (!seen.has(p.join())) seen.add(p.join()), todo.push(p);
    }
  }
  return r;
}
const beside = (s, d) => s.sites.around('medium', d.x, d.z, 230).map((q) => q.site).find((q) => q.kind === 'dungeon');

for (const [seed, gen, why] of [
  ['abc', null, 'er ragt über seine Rasterzelle hinaus'],
  ['w282', 9, 'ein zweiter liegt so nah, dass beide ineinander ragen'],
])
  test(`Startwert ${seed}: ${why}`, () => {
    const s = setup(seed, gen),
      d = s.sites.first.ready(),
      r = walk(s, d);
    assert.ok(r.boss < 4, `Endgegner: bis auf ${r.boss.toFixed(0)} m heran`);
    assert.ok(r.chest < 4, `Truhe: bis auf ${r.chest.toFixed(0)} m heran`);
    assert.equal(r.lost, 0, 'das Spiel weiß überall, dass man in diesem Dungeon ist');
  });

test('Zwei Dungeons nebeneinander: In beiden wohnt jemand, und der Kampf im einen endet nicht am Rand des anderen', () => {
  const s = setup('w282', 9),
    a = s.sites.first.ready(),
    b = beside(s, a).ready();
  s.pl.adv.safeTo = 1e12;
  s.at(a.dungeon.boss.x + 2, a.dungeon.boss.y, a.dungeon.boss.z);
  s.run(0.6);
  const boss = (d) => [...s.adv.mobs.values()].find((m) => m.e === 2 && m.crypt === d.key);
  assert.ok(boss(a) && boss(b), 'beide Endgegner sind da');
  boss(a).hp *= 0.2;
  // näher am Nachbarn, aber noch in Reichweite
  const t = 0.62;
  s.at(a.x + (b.x - a.x) * t, a.dungeon.boss.y, a.z + (b.z - a.z) * t);
  s.run(0.6);
  s.at(a.dungeon.boss.x + 2, a.dungeon.boss.y, a.dungeon.boss.z);
  s.run(0.6);
  assert.ok(boss(a).hp < boss(a).max * 0.5, 'der angeschlagene Endgegner hat sich nicht erholt');
});

test('In neuen Welten hält alles Abstand vom ersten Dungeon', () => {
  let near = 0;
  for (const seed of ['w282', 'w337', 'w355', 'w862', 'abc']) {
    const s = fresh(seed, 'adventure').world.gen.sites,
      d = s.first;
    for (const size of ['medium', 'large']) for (const { site, d: m } of s.around(size, d.x, d.z, 420)) if (m < d.r + site.r) near++;
  }
  assert.equal(near, 0);
});
