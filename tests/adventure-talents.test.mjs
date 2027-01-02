/** Fähigkeitenbaum: Punkte, Voraussetzungen, Wirkung im Kampf und die erlernten Fähigkeiten, mit dem echten Host gerechnet */
import test from 'node:test';
import assert from 'node:assert/strict';
import { copy, hostWorld, fresh, id } from './host-suite.mjs';
import { POISE, WEAPONS, WEAPON_KEYS, bodyOf, heroStats, loadHero, makeItem, newHero } from '../src/adventure/Rules.js';
import { FEATS, NEED, TREES, TREE_KEYS, forget, freePoints, learn, loadTalents, locked, nodeText, resetPrice, spent, spentIn, treeMax } from '../src/adventure/Talents.js';
import { SKILL_ICONS } from '../src/adventure/SkillIcons.js';
import { setLanguage, tr } from '../src/core/i18n.js';

/** alles lernen, was in diesem Baum geht */
function fill(h, k, only = () => true) {
  for (let more = true; more; ) {
    more = false;
    for (const q of TREES[k]) {
      const t = only(q) && learn(h, k, q.id);
      if (t) {
        h.talents = t;
        more = true;
      }
    }
  }
}

const s = hostWorld(fresh('99', 'adventure')),
  adv = s.host.adventure,
  [X, Y, Z] = [3000, 100, 3000],
  at = [X + 0.5, Y + 1, Z + 0.5];
for (let x = X - 14; x <= X + 14; x++) for (let z = Z - 14; z <= Z + 30; z++) s.state.world.setBlock(x, Y, z, id('stone'));
adv.populate = () => {};
/** frischer Held mit dieser Waffe auf einer leeren Fläche; talente: voller Baum */
function ready(weapon, { level = 40, full = true, think = false } = {}) {
  let q = 7;
  adv.rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  adv.mobs.clear();
  adv.shots.length = adv.tasks.length = adv.fx.length = s.net.local.length = 0;
  adv.think = think ? Object.getPrototypeOf(adv).think : () => {};
  const pl = s.pl,
    h = adv.hero(pl);
  Object.assign(h, { level, talents: {}, gold: 1e5, gear: { weapon: makeItem(() => 0.5, level, { slot: 'weapon', weapon, rarity: 0 }) } });
  Object.assign(h.gear.weapon, { sp: 0, k: -5 });
  if (full) fill(h, weapon);
  h.hp = heroStats(h).maxHp;
  Object.assign(pl.adv, { atkAt: -99, specAt: -99, skillAt: -99, ultAt: -99, featAt: [-99, -99], stamina: 100, combo: 0, cry: -99, dance: -99, hide: -99, guard: -99, safeTo: -99, hitAt: -99, willAt: -999, counter: -99, dots: {} });
  Object.assign(pl, { p: [...at], yaw: 0, pitch: 0 });
  return { pl, h };
}
const mob = (k, dx, dz, e = 0, level = 40) => {
  const m = adv.spawn(k, at[0] + dx, at[1], at[2] + dz, level, e);
  m.max = m.hp = 1e9;
  return m;
};
const lost = (m) => m.max - m.hp,
  aimAt = (m) => ({ yaw: Math.atan2(m.x - at[0], m.z - at[2]), pitch: -Math.atan2(m.y + bodyOf(m).h * 0.5 - at[1] - 1.5, Math.hypot(m.x - at[0], m.z - at[2])) }),
  run = (t) => {
    for (let i = 0; i < t; i += 1 / 30) adv.update(1 / 30);
  },
  fxOf = (k) => s.net.local.filter((m) => m.t === 'advFx').flatMap((m) => m.l).concat(adv.fx).filter((e) => e[0] === k);

test('Die Bäume sind in sich stimmig: Vorgänger darüber, jeder Knoten erreichbar, zwei Fähigkeiten je Waffe', () => {
  assert.deepEqual(TREE_KEYS, ['hero', ...WEAPON_KEYS]);
  const used = new Set();
  for (const k of TREE_KEYS) {
    const ids = new Set(TREES[k].map((q) => q.id));
    assert.equal(ids.size, TREES[k].length, `${k}: doppelte Namen`);
    for (const q of TREES[k]) {
      assert.ok(SKILL_ICONS.includes(q.icon), `${k}/${q.id}: Symbol ${q.icon}`);
      if (q.row) assert.equal(TREES[k].find((x) => x.id === q.from).row, q.row - 1);
      for (const [, a] of q.text.matchAll(/\{(\w+)\}/g)) assert.ok(q.add[a] > 0, `${k}/${q.id}: {${a}}`);
      if (q.move) used.add(q.move);
    }
    assert.equal(TREES[k].filter((q) => q.move).length, k === 'hero' ? 0 : 2);
    // mit genug Punkten lässt sich alles lernen, und auf jeder Reihe reichen die Knoten darüber für die nächste
    const h = { ...newHero(), level: 80 };
    fill(h, k);
    assert.equal(spentIn(h.talents, k), treeMax(k), k);
    NEED.forEach((n, r) => assert.ok(TREES[k].filter((q) => q.row < r).reduce((a, q) => a + q.max, 0) >= n, `${k}, Reihe ${r}`));
  }
  assert.deepEqual([...used].sort(), Object.keys(FEATS).sort());
  assert.ok(TREE_KEYS.reduce((a, k) => a + treeMax(k), 0) > 79 * 2, 'man muss sich entscheiden');
});

test('Punkte: einer je Level, alte Helden bekommen sie nachträglich, Voraussetzungen gelten', () => {
  const h = newHero();
  assert.equal(freePoints(h), 0);
  assert.equal(locked(h, 'sword', 'art'), 'points');
  h.level = 5;
  assert.equal(freePoints(h), 4);
  assert.equal(locked(h, 'sword', 'dash'), 'need');
  h.talents = learn(h, 'sword', 'art');
  h.talents = learn(h, 'sword', 'art');
  assert.equal(locked(h, 'sword', 'dash2'), 'need');
  h.talents = learn(h, 'sword', 'dash');
  assert.equal(heroStats(h).moves[0].key, 'dash');
  assert.equal(heroStats(h).moves[1], null);
  assert.equal(locked(h, 'sword', 'dash'), 'max');
  assert.equal(learn(h, 'sword', 'quatsch'), null);
  assert.equal(learn(h, 'constructor', 'art'), null);
  // nur die Waffe in der Hand zählt
  h.gear.weapon = makeItem(() => 0.5, 1, { slot: 'weapon', weapon: 'bow', rarity: 0 });
  assert.deepEqual(heroStats(h).moves, [null, null]);
  assert.equal(heroStats(h).weapon, WEAPONS.bow);
  // ein Held von früher hat noch keine Talente
  const old = copy({ ...newHero(), level: 30 });
  delete old.talents;
  assert.equal(freePoints(loadHero(old)), 29);
});

test('Gespeicherte Talente werden geprüft', () => {
  const h = { ...newHero(), level: 60 };
  fill(h, 'bow');
  assert.deepEqual(loadTalents(copy(h.talents), 60), h.talents);
  assert.deepEqual(loadTalents(copy(h.talents), 5), {}, 'mehr Punkte als Level: alles zurück');
  assert.deepEqual(loadTalents({ bow: { top: 1, vault: 1 } }, 60), {}, 'ohne Vorgänger');
  assert.deepEqual(loadTalents({ bow: { art: 99, fly: 3 }, mage: { art: 1 }, staff: 'x' }, 60), { bow: { art: 5 } });
  for (const bad of [null, 7, 'x', [], { sword: { art: -3 } }, { sword: { art: NaN } }]) assert.deepEqual(loadTalents(bad, 60), {});
  assert.deepEqual(loadHero(copy(h)).talents, h.talents);
});

test('Lernen und Umlernen beim Host', () => {
  const { pl, h } = ready('sword', { full: false, level: 10 });
  s.send({ t: 'hLearn', k: 'sword', id: 'art' });
  assert.deepEqual(h.talents, { sword: { art: 1 } });
  s.send({ t: 'hLearn', k: 'sword', id: 'top' });
  s.send({ t: 'hLearn', k: '__proto__', id: 'art' });
  s.send({ t: 'hLearn' });
  assert.equal(spent(h.talents), 1);
  s.send({ t: 'hLearn', k: 'hero', id: 'life' });
  assert.equal(h.hp, heroStats(h).maxHp, 'das zusätzliche Leben ist gleich da');
  // im Kampf nicht, ohne Gold nicht
  pl.adv.hitAt = adv.time;
  s.send({ t: 'hForget', k: 'sword' });
  pl.adv.hitAt = -99;
  h.gold = resetPrice(10) - 1;
  s.send({ t: 'hForget', k: 'sword' });
  assert.equal(spentIn(h.talents, 'sword'), 1);
  assert.equal(s.fails().length, 2);
  h.gold = resetPrice(10) + 3;
  s.send({ t: 'hForget', k: 'sword' });
  assert.deepEqual([h.talents, h.gold, freePoints(h)], [{ hero: { life: 1 } }, 3, 8]);
  assert.equal(forget(h, 'sword'), null);
});

test('Sturmangriff trifft jeden auf dem Weg einmal', () => {
  const { pl } = ready('sword'),
    a = mob('goblin', 0, 3),
    b = mob('goblin', 0.6, 6.5),
    c = mob('goblin', 0, -4);
  adv.onFeat(pl, { i: 0, yaw: 0, pitch: 0 });
  for (let i = 0; i < 14; i++) {
    pl.p = [at[0], at[1], at[2] + i * 0.62];
    adv.update(1 / 30);
  }
  const one = ((heroStats(adv.hero(pl)).min + heroStats(adv.hero(pl)).max) / 2) * heroStats(adv.hero(pl)).moves[0].dmg;
  for (const m of [a, b]) assert.ok(lost(m) > one * 0.7 && lost(m) < one * 2.4, `${lost(m)} statt ${one}`);
  assert.equal(lost(c), 0);
  assert.ok(pl.adv.stamina < 85);
  // noch nicht wieder bereit
  const was = lost(a);
  pl.p = [...at];
  adv.onFeat(pl, { i: 0, yaw: 0, pitch: 0 });
  run(0.6);
  assert.equal(lost(a), was);
});

test('Klingenwall: von vorn prallt alles ab und trifft zurück, von hinten nicht', () => {
  const { pl, h } = ready('sword'),
    a = mob('goblin', 0, 2);
  adv.onFeat(pl, { i: 1, yaw: 0, pitch: 0 });
  const hp = h.hp;
  adv.hurt(pl, 50, 40, { x: a.x, z: a.z, name: 'Goblin' });
  assert.equal(h.hp, hp);
  assert.ok(lost(a) > 0, 'der Angreifer bekommt es zurück');
  adv.hurt(pl, 50, 40, { x: at[0], z: at[2] - 3, name: 'Goblin' });
  assert.ok(h.hp < hp, 'im Rücken schützt er nicht');
  run(heroStats(h).moves[1].time + 0.1);
  const now = h.hp;
  adv.hurt(pl, 50, 40, { x: a.x, z: a.z, name: 'Goblin' });
  assert.ok(h.hp < now, 'danach ist er weg');
});

test('Sprungschlag und Erdspalte treffen dort, wo sie einschlagen, jeden nur einmal', () => {
  const { pl } = ready('heavy'),
    near = mob('goblin', 0, 1),
    far = mob('goblin', 0, 8);
  adv.onFeat(pl, { i: 0, yaw: 0, pitch: 0 });
  run(0.3);
  pl.p = [at[0], at[1], at[2] + 7];
  run(0.3);
  assert.equal(lost(near), 0);
  assert.ok(lost(far) > 0 && far.stun > 0);
  const t = ready('heavy'),
    line = [2.5, 6, 10].map((z) => mob('goblin', 0, z)),
    side = mob('goblin', 7, 5);
  adv.onFeat(t.pl, { i: 1, yaw: 0, pitch: 0 });
  run(1);
  const st = heroStats(t.h),
    most = st.max * st.moves[1].dmg * 1.5 * 2;
  for (const m of line) assert.ok(lost(m) > 0 && lost(m) < most, `${m.z - at[2]}: ${lost(m)}`);
  assert.equal(lost(side), 0);
  assert.ok(fxOf('blast').length >= 5);
});

test('Rauchbombe: Gegner verlieren dich und erholen sich dabei nicht, der erste Treffer sitzt; Endgegner bleiben dran', () => {
  const { pl, h } = ready('dagger', { think: true }),
    a = mob('goblin', 0, 4),
    boss = mob('orc', 3, 6, 2);
  for (const m of [a, boss]) Object.assign(m, { target: pl.id, hp: m.max / 2 });
  adv.onFeat(pl, { i: 0, yaw: 0, pitch: 0 });
  run(1);
  assert.equal(a.target, null);
  assert.equal(boss.target, pl.id);
  assert.equal(a.hp, a.max / 2, 'es nutzt die Pause nicht zum Erholen');
  const st = heroStats(h);
  adv.strike(pl, a, 1);
  assert.ok(a.max / 2 - a.hp > st.min * (1 + st.moves[0].first), 'erster Treffer aus dem Rauch');
  assert.ok(!(pl.adv.hide > adv.time));
  assert.equal(a.target, pl.id, 'danach sieht er dich wieder');
  // läuft der Rauch ab, sucht es den Spieler wieder (ohne den Endgegner, der ihn sonst inzwischen besiegt)
  adv.mobs.delete(boss.id);
  Object.assign(a, { target: pl.id });
  pl.adv.featAt[0] = -99;
  pl.adv.stamina = 100;
  adv.onFeat(pl, { i: 0, yaw: 0, pitch: 0 });
  Object.assign(a, { x: at[0], z: at[2] + 5 });
  h.hp = 1e6;
  run(st.moves[0].time + 0.3);
  assert.equal(a.target, pl.id);
});

test('Todesmal: mehr Schaden am Ziel, am Ende trifft es die Umstehenden; ohne Ziel kostet es nichts', () => {
  const { pl, h } = ready('dagger');
  adv.onFeat(pl, { i: 1, yaw: 0, pitch: 0 });
  assert.equal(pl.adv.stamina, 100);
  assert.equal(pl.adv.featAt[1], -99);
  assert.ok(s.net.local.some((m) => m.t === 'heroQuick' && m.k === 'feat' && m.i === 1));
  const a = mob('goblin', 0, 5),
    b = mob('goblin', 2, 5.5),
    c = mob('goblin', 0, 14);
  adv.onFeat(pl, { i: 1, ...aimAt(a) });
  assert.equal(a.mark?.pl, pl);
  adv.strike(pl, a, 1, { crit: false });
  adv.strike(pl, a, 1, { crit: false });
  const sum = lost(a);
  assert.equal(a.mark.sum, sum);
  adv.think = Object.getPrototypeOf(adv).think;
  adv.time = a.mark.to + 0.01;
  adv.think(a, 1 / 30, [pl]);
  const burst = Math.round(sum * heroStats(h).moves[1].burst);
  assert.deepEqual([lost(a) - sum, lost(b), lost(c)], [burst, burst, 0]);
  // stirbt der Gezeichnete vorher, entlädt es sich ebenso
  Object.assign(a, { mark: { pl, to: adv.time + 9, more: 0, burst: 0.5, r: 4, sum: 1000 }, hp: 1 });
  const was = lost(b);
  adv.strike(pl, a, 1);
  assert.ok(!adv.mobs.has(a.id));
  assert.ok(lost(b) - was >= 500);
});

test('Absprung verlangsamt, Durchschuss geht durch alle hindurch', () => {
  const { pl } = ready('bow'),
    a = mob('orc', 0, 6);
  adv.onFeat(pl, { i: 0, ...aimAt(a) });
  run(1);
  assert.ok(lost(a) > 0 && a.cold > adv.time && a.coldK < 0.7);
  const t = ready('bow'),
    row = [5, 9, 14, 20].map((z) => mob('goblin', 0, z));
  adv.onFeat(t.pl, { i: 1, ...aimAt(row[0]), pitch: 0.02 });
  run(1);
  for (const m of row) assert.ok(lost(m) > 0, `bei ${m.z - at[2]} m`);
});

test('Frostring friert alle ringsum fest, Kettenblitz springt weiter', () => {
  const { pl } = ready('staff'),
    ring = [0, 2, 4].map((a) => mob('goblin', Math.sin(a) * 4, Math.cos(a) * 4)),
    out = mob('goblin', 0, 12);
  adv.onFeat(pl, { i: 0, yaw: 0, pitch: 0 });
  for (const m of ring) assert.ok(m.stun > 1 && m.cold > adv.time);
  assert.equal(lost(out), 0);
  const t = ready('staff'),
    q = heroStats(t.h).moves[1],
    line = [5, 9, 13, 17, 21, 25, 29].map((z) => mob('goblin', 0, z)),
    alone = mob('goblin', 13, 2);
  adv.onFeat(t.pl, { i: 1, ...aimAt(line[0]) });
  const hit = line.filter((m) => lost(m) > 0);
  assert.equal(hit.length, Math.min(line.length, q.n + 1));
  assert.ok(lost(line[0]) > lost(hit.at(-1)));
  assert.equal(lost(alone), 0);
  assert.equal(fxOf('bolt').length, hit.length);
});

test('Letzter Wille rettet einmal in zwei Minuten, Kampffluss und Blutdurst wirken beim Besiegen', () => {
  const { pl, h } = ready('sword');
  h.level = 80;
  fill(h, 'hero');
  adv.hurt(pl, 1e7, 40, { x: at[0], z: at[2] + 2 });
  assert.ok(h.hp > 0);
  adv.hurt(pl, 1e7, 40, { x: at[0], z: at[2] + 2 });
  assert.ok(h.hp > 0, 'kurz unverwundbar');
  adv.time += 5;
  h.hp = 10;
  adv.hurt(pl, 1e7, 40, { x: at[0], z: at[2] + 2 });
  assert.equal(h.hp, 0);
  Object.assign(pl.adv, { dead: false, downTo: -99 });
  const a = ready('sword');
  a.pl.adv.stamina = 20;
  mob('goblin', 0, 2).hp = 1;
  adv.strike(a.pl, [...adv.mobs.values()][0], 1);
  assert.equal(a.pl.adv.stamina, 44);
  const b = ready('heavy');
  b.h.hp = 100;
  mob('goblin', 0, 2).hp = 1;
  adv.strike(b.pl, [...adv.mobs.values()][0], 1);
  assert.ok(Math.abs(b.h.hp - 100 - heroStats(b.h).maxHp * 0.04) < 1);
});

/** Schaden je Sekunde wie in adventure-weapons.test.mjs, mit allen Fähigkeiten; als Vielfaches des Heldenschadens ohne Talente */
function measure(weapon, full, dist, n = 1, head = false) {
  const { pl, h } = ready(weapon, { level: 45, full }),
    base = heroStats({ ...h, talents: {} }),
    st = heroStats(h),
    mobs = Array.from({ length: n }, (_, i) => {
      const m = mob(n > 1 ? 'goblin' : 'orc', i && Math.sin(i * 2.4) * 1.6, dist + (i && Math.cos(i * 2.4) * 1.6), n > 1 ? 0 : 2);
      m.max = m.hp = 1e12;
      return [m, m.x, m.z];
    }),
    b = bodyOf(mobs[0][0]),
    aim = { yaw: 0, pitch: -Math.atan2(mobs[0][0].y + b.h * (head ? 0.87 : 0.5) - (at[1] + 1.5), dist) },
    secs = 45,
    shake = adv.shake;
  adv.shake = () => {};
  for (let t = 0; t < secs; t += 1 / 30) {
    h.hp = st.maxHp;
    for (const [m, x, z] of mobs) Object.assign(m, { x, z, vx: 0, vz: 0, yaw: Math.PI });
    Object.assign(pl, { p: [...at], yaw: 0, pitch: aim.pitch });
    for (const f of ['onUlt', 'onSkill', 'onSpecial']) adv[f](pl, aim);
    for (const i of [0, 1]) adv.onFeat(pl, { ...aim, i });
    if (adv.time - pl.adv.atkAt >= st.every) adv.onAttack(pl, aim);
    adv.update(1 / 30);
    s.net.local.length = 0;
  }
  adv.shake = shake;
  return mobs.reduce((a, [m]) => a + lost(m), 0) / ((base.min + base.max) / 2) / secs;
}

test('Ein voller Baum macht deutlich stärker, aber mit jeder Waffe ähnlich viel', () => {
  const list = [['sword', 2.6], ['heavy', 2.8], ['dagger', 2.2], ['bow', 14], ['staff', 14]],
    gain = Object.fromEntries(list.map(([w, d]) => [w, measure(w, true, d, 1, w === 'bow') / measure(w, false, d, 1, w === 'bow')])),
    text = JSON.stringify(gain);
  for (const g of Object.values(gain)) assert.ok(g > 1.3 && g < 1.9, text);
  // die Reihenfolge bleibt: aus der Ferne weniger als im Nahkampf
  const sword = measure('sword', true, 2.6);
  assert.ok(measure('bow', true, 14, 1, true) < sword, 'Bogen');
  assert.ok(measure('staff', true, 14) < sword * 0.75, 'Stab');
});

test('Taumeln: Rüstungsbrecher wirkt schneller auf Anführer', () => {
  const need = (full) => {
    const { pl } = ready('heavy', { full }),
      m = mob('orc', 0, 2, 1);
    let n = 0;
    while (m.poise > 0 && !(m.broken > adv.time) && n < 99) {
      adv.strike(pl, m, 1);
      n++;
    }
    return n;
  };
  assert.ok(POISE.max[1] > 0 && need(true) <= need(false));
});

test('Alle Knoten gibt es auf Englisch', () => {
  try {
    setLanguage('en');
  } catch {
    // ohne Seite gibt es nichts zu übersetzen
  }
  const miss = [];
  for (const k of TREE_KEYS)
    for (const q of TREES[k])
      for (const text of [q.name, ...Array.from({ length: q.max }, (_, i) => nodeText(q, i + 1))]) if (tr(text) === text && text !== 'Berserker') miss.push(text);
  assert.deepEqual(miss, []);
  assert.equal(tr('Klingenwall: 0,5 s länger, 30 % mehr Schaden zurück'), 'Blade Wall: 0.5 s longer, returns 30% more damage');
  assert.equal(tr('Umlernen: 1.210 Gold'), 'Relearn: 1,210 gold');
});
