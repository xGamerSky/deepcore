/** Abenteuermodus: Wegweiser der Aufträge. Für jedes Kapitel gibt es ein Ziel, in jedem Dungeon einen Fußweg hin und zurück */
import test from 'node:test';
import assert from 'node:assert/strict';
import { WorldState } from '../src/world/WorldState.js';
import { BLOCK_BY_KEY } from '../src/world/BlockRegistry.js';
import { newHero, MOBS } from '../src/adventure/Rules.js';
import { STORY, ACTS } from '../src/adventure/Story.js';
import { RUNES, RUNE_BASE } from '../src/adventure/world/Runes.js';
import { Route, goalOf, nextRune, storyGoal, tellerNear, tracked } from '../src/adventure/Guide.js';
import { PARCELS, FORAGE, offerOf, questDone } from '../src/adventure/Quests.js';
import { tr, setLanguage } from '../src/core/i18n.js';

const world = WorldState.create({ name: 'Test', seed: '4711', hostName: 'Host', mode: 'adventure' }).world,
  { sites } = world.gen,
  home = { x: 4, y: 1, z: 60 },
  ctx = (hero, p = home, more = {}) => ({ sites, world, hero, p, mobs: [], finds: [], escorts: [], raid: null, cleared: {}, hard: new Set(), back: 900000, ...more }),
  steps = new Set();
/** Ein Ziel muss einen Ort und Worte haben */
const ok = (o, name) => {
  assert.ok(Number.isFinite(o.x + o.y + o.z) && /^#[0-9a-f]{6}$/i.test(o.c) && o.icon && o.n && o.step, `${name}: ${JSON.stringify(o)}`);
  steps.add(o.step);
  return o;
};
/** dem Weg folgen, bis er am Ziel ist */
function follow(r, from) {
  let p = from;
  for (let n = 0; n < 60; n++) {
    const w = r.path(p, 40);
    if (!w) return false;
    if (!w.left) return true;
    p = w.line.at(-1);
  }
  return false;
}

test('Jedes Kapitel der Geschichte hat ein genaues Ziel, danach geht es zur nächsten Erzählerin', () => {
  const t = tellerNear(sites, home.x, home.z);
  assert.ok(['elder', 'scout'].includes(t.npc.role));
  STORY.forEach((c, i) => {
    const h = Object.assign(newHero(), { level: c.level, story: i });
    ok(storyGoal(sites, h, home), c.id);
    let q = offerOf(sites, t.key, h);
    // die Suche nach Lagern läuft im Spiel nebenher, hier in einem Stück
    while (q?.wait && !sites.campsNear(t.site, 50));
    if (q?.wait) q = offerOf(sites, t.key, h);
    assert.equal(q?.story, i, c.id);
    h.quests.push(q);
    assert.equal(tracked(h), q);
    assert.equal(storyGoal(sites, h, home), null, 'es läuft schon eines');
    const g = goalOf(q, ctx(h));
    if (q.type === 'gather') {
      steps.add(g.step);
      ok(goalOf(q, ctx(h, home, { finds: [{ k: q.what, x: 9, y: 1, z: 60 }] })), c.id);
      h.food[q.what] = q.need;
    } else ok(g, c.id);
    q.have = q.need;
    assert.ok(questDone(q, h));
    const back = ok(goalOf(q, ctx(h)), c.id);
    assert.deepEqual([back.icon, Math.round(back.x), Math.round(back.z)], ['?', Math.round(t.npc.x), Math.round(t.npc.z)]);
  });
  // zu schwach für das nächste: sagen, wie viel fehlt
  const h = Object.assign(newHero(), { level: 5, story: 4 });
  assert.deepEqual([storyGoal(sites, h, home).need, storyGoal(sites, h, home).x], [STORY[4].level - 5, undefined]);
  assert.equal(storyGoal(sites, Object.assign(newHero(), { story: STORY.length }), home), null);
});

test('Verfolgt wird der gewählte Auftrag, sonst die Geschichte; „none“ zeigt nichts', () => {
  const h = { quests: [{ id: 'a' }, { id: 'b', story: 2 }, { id: 'c' }] };
  assert.deepEqual([tracked(h)?.id, tracked(h, 'c')?.id, tracked(h, 'weg')?.id, tracked(h, 'none')], ['b', 'c', 'b', null]);
  assert.equal(tracked({ quests: [] }), null);
});

test('Im Dungeon: Runen der Reihe nach, dann der Endgegner; leer oder im falschen Modus steht das da', () => {
  const s = sites.themed('frost').ready(),
    d = s.dungeon,
    h = Object.assign(newHero(), { level: 32 }),
    q = { id: 'q', type: 'dungeon', what: s.key, need: 1, have: 0, npc: '0,53:2', by: 'Edda', from: 'Birkenhain', boss: d.boss.name, place: { x: s.x, y: s.y, z: s.z, n: s.name } },
    put = (p, k) => world.setBlock(Math.floor(p.x), p.y, Math.floor(p.z), k ? BLOCK_BY_KEY[k].id : 0);
  for (const [x, y, z] of d.deep.gate) world.setBlock(x, y, z, BLOCK_BY_KEY[d.deep.gateBlock].id);
  // davor zeigt es auf den Eingang, von weitem wie aus der Nähe
  assert.equal(ok(goalOf(q, ctx(h, { x: s.x + 30, y: s.y + 1, z: s.z })), 'davor').x, d.entry.x);
  ok(goalOf(q, ctx(h)), 'weit weg');
  const p = d.spawns[0];
  for (let n = 0; n < d.deep.order.length; n++) {
    const g = ok(goalOf(q, ctx(h, p)), 'Rune');
    assert.equal(g.n, `Rune ${n + 1}: ${RUNES[d.deep.order[n]].name}`);
    put(nextRune(d.deep, world).at, RUNE_BASE[1]);
  }
  for (const [x, y, z] of d.deep.gate) world.setBlock(x, y, z, 0);
  assert.equal(nextRune(d.deep, world), null);
  assert.equal(ok(goalOf(q, ctx(h, p)), 'Endgegner').x, d.boss.x);
  assert.equal(ok(goalOf({ ...q, hard: true }, ctx(h, p)), 'schwer').x, d.altar.x);
  assert.equal(goalOf({ ...q, hard: true }, ctx(h, p, { hard: new Set([s.key]) })).x, d.boss.x);
  assert.match(ok(goalOf(q, ctx(h, p, { cleared: { [s.key]: { at: Date.now() - 300000 } } })), 'leer').step, /etwa 10 Minuten/);
});

test('Jagd, Lieferung, Geleit, Lager und Burg: das Nächste zuerst', () => {
  const h = Object.assign(newHero(), { level: 9 }),
    c = sites.around('large', 0, 53, 4500)[0].site.ready(),
    base = { id: 'q', need: 3, have: 0, npc: '0,53:2', by: 'Edda', from: 'Birkenhain' },
    place = { x: 300, y: 4, z: 90, n: 'Birkental' },
    wolf = { k: 'wolf', x: 20, y: 1, z: 60, e: 0, l: 3 },
    hunt = { ...base, type: 'kill', what: 'wolf', place: { ...place, r: 70 } };
  assert.equal(ok(goalOf(hunt, ctx(h, home, { mobs: [{ ...wolf, x: 60 }, wolf, { ...wolf, x: 9, dead: 1 }] })), 'Wolf').x, 20);
  const far = ok(goalOf(hunt, ctx(h)), 'Gegend'),
    near = ok(goalOf(hunt, ctx(h, { x: 310, y: 4, z: 90 })), 'dort');
  assert.deepEqual([far.r, far.in, near.in], [70, undefined, true]);
  steps.add(goalOf({ ...hunt, place: null }, ctx(h)).step);
  const esc = { ...base, type: 'escort', who: 'Elin', need: 1, place };
  assert.equal(ok(goalOf(esc, ctx(h, home, { escorts: [{ name: 'Elin', x: 50, y: 1, z: 60 }] })), 'Geleit').x, 50);
  assert.equal(ok(goalOf(esc, ctx(h, home, { escorts: [{ name: 'Elin', x: 6, y: 1, z: 60 }] })), 'Geleit').x, place.x);
  const raid = { ...base, type: 'raid', what: c.key, need: 1, place: { x: c.x, y: c.y, z: c.z, n: c.name } };
  assert.match(ok(goalOf(raid, ctx(h)), 'Burg').step, /Hauptmann/);
  assert.equal(ok(goalOf(raid, ctx(h, home, { raid: { k: c.key } })), 'Überfall').x, c.heart.x);
  ok(goalOf({ ...base, type: 'bounty', what: 'x', boss: 'Grimzahn', place }, ctx(h)), 'Lager');
  for (const what of Object.keys(PARCELS)) ok(goalOf({ ...base, type: 'courier', what, to: '0,53:2', who: 'Edda', place }, ctx(h)), 'Brief');
  for (const what of Object.keys(FORAGE)) steps.add(goalOf({ ...base, type: 'gather', what }, ctx(h)).step);
});

test('In jedem Dungeon führt der Weg vom Eingang zum Endgegner und von überall wieder hinaus', () => {
  const seen = new Set(),
    all = ['start', 'medium', 'mine'].flatMap((size) => sites.around(size, 0, 53, size === 'mine' ? 2600 : 9000)).map((o) => o.site);
  for (const s of all) {
    if (s.kind !== 'dungeon' || seen.has(s.theme)) continue;
    seen.add(s.theme);
    const d = s.ready().dungeon,
      r = new Route(s).aim(d.boss);
    assert.ok(follow(r, d.entry), `${s.theme}: hin`);
    for (const q of d.deep.runes) assert.ok(follow(r, q), `${s.theme}: Rune`);
    r.aim(d.entry);
    for (const [n, q] of [['Endgegner', d.boss], ['Truhe', d.chest], ...d.spawns.map((q) => [q.k, q]), ...d.finds.map((q) => ['Fund', q])]) assert.ok(follow(r, q), `${s.theme}: hinaus von ${n} ${[q.x - s.x, q.y - s.y, q.z - s.z]}`);
  }
  assert.ok(seen.size >= 18, `${seen.size} Arten`);
});

test('Alle Hinweise gibt es auf Englisch', () => {
  globalThis.document ??= { documentElement: {}, body: null };
  try {
    setLanguage('en');
  } catch {
    // kein Fenster da, die Texte gibt es trotzdem
  }
  const bad = [...steps].filter((x) => tr(x) === x || /[äöüß]|\b(der|die|das|und|mit|nach|zu|Gegend)\b/.test(tr(x).replace(/: [A-ZÄÖÜ][\wäöüß -]+$/, '').replace(/ (to|from|for) [A-ZÄÖÜ].*$/, '')));
  const more = [...ACTS, 'Dir fehlt noch 1 Level.', 'Ab Level 8 · dir fehlen noch 3 Level', '📖 Die Geschichte geht ab Level 6 weiter: „Die Späher des Fürsten“. Dir fehlt noch 1 Level.', 'Kapitel 12', 'Akt 2', `3. ${STORY[2].title}`].filter((x) => tr(x) === x && x !== 'Dir fehlt noch 1 Level.');
  try {
    setLanguage('de');
  } catch {
    // siehe oben
  }
  assert.deepEqual([bad, more], [[], []]);
  assert.ok(steps.size > 30 && MOBS.wolf);
});
