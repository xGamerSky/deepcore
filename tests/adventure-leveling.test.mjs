/**
 * Stufenplan (src/adventure/Leveling.js): Hier geht ein gedachter Held mit den echten Regeln von Level 1 bis zum höchsten –
 * Monsterleben, Schaden, Beute, Schmied, Aufträge und die Gegner echter Dungeons. So fällt auf, wenn neue Monster, Dungeons
 * oder Waffen den Plan verschieben. Zum Vergleich: Für 0.13.1 ergibt dieselbe Rechnung rund 2,5 Stunden, gebraucht hat ein
 * Spieler etwa 2.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh } from './host-suite.mjs';
import * as R from '../src/adventure/Rules.js';
import { PLAN, LEAD, hoursTo, minutesFor } from '../src/adventure/Leveling.js';
import { STORY } from '../src/adventure/Story.js';
import { treeMax } from '../src/adventure/Talents.js';

/** Schaden je Sekunde als Vielfaches des Heldenschadens gegen einen und gegen fünf Gegner (wie in adventure-weapons.test.mjs) */
const MULT = { sword: [3.38, 7.6], heavy: [2.91, 7], dagger: [4.97, 7.4], bow: [2.42, 3.6], staff: [2.06, 3.6] };
/** Anteil der Zeit, in der man im Kampf wirklich trifft */
const FOCUS = 0.6;

/** Gegner von Dungeons aus allen Entfernungen: [[Art, Rang], …], der Endgegner zuletzt */
const dungeons = (() => {
  const sites = fresh('99', 'adventure').world.gen.sites,
    out = [];
  for (let x = 600; x < 11000; x += 900)
    for (const { site } of sites.around('medium', x, 0, 900).filter((o) => o.site.kind === 'dungeon').slice(0, 3)) {
      const d = site.ready().dungeon;
      out.push([...d.spawns.map((e) => [e.k, e.e ? 1 : 0]), [d.boss.k, 2]]);
    }
  return out;
})();

/** @returns {{at: Object<number, number>, gear: Object<number, number>, slow: number}} Stunden und Stärke der Ausrüstung je Level, längstes Level (min) */
function play(weapon, seed = 11) {
  let t = 0,
    since = 0,
    slow = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    h = R.newHero(),
    at = {},
    gear = {},
    worth = (it) => (it ? it.l * R.RARITIES[it.r].mult : 0);
  h.gear.weapon.w = weapon;
  const gain = (xp) => {
    h.xp += xp;
    while (h.level < R.MAX_LEVEL && h.xp >= R.xpFor(h.level)) {
      h.xp -= R.xpFor(h.level++);
      at[h.level] = t / 3600;
      gear[h.level] = R.SLOT_KEYS.reduce((a, k) => a + worth(h.gear[k]), 0) / R.SLOT_KEYS.length / h.level;
      if (h.level > 12) slow = Math.max(slow, (t - since) / 60);
      since = t;
    }
  };
  // Besseres anziehen, den Rest zerlegen
  const wear = (it) => {
    if (it.s === 'weapon') it.w = weapon;
    let old = it;
    if (it.l <= h.level + 2 && R.itemPower(it) > R.itemPower(h.gear[it.s])) {
      old = h.gear[it.s];
      h.gear[it.s] = it;
    }
    if (old) for (const [k, n] of Object.entries(R.dismantle(old))) h.mat[k] += n;
  };
  const top = (l) => (l < 8 ? 2 : l < 20 ? 3 : l < 36 ? 4 : R.DIVINE);
  const smith = () => {
    for (let i = 0; i < 8; i++) {
      const slot = [...R.SLOT_KEYS].sort((a, b) => worth(h.gear[a]) - worth(h.gear[b]))[0];
      let r = top(h.level);
      while (r >= 0 && !(h.level * R.RARITIES[r].mult > worth(h.gear[slot]) * 1.15 && R.canPay(h.mat, R.craftCost(h.level, r)))) r--;
      if (r < 0) return;
      for (const [k, n] of Object.entries(R.craftCost(h.level, r))) h.mat[k] -= n;
      wear(R.makeItem(rnd, h.level, { slot, weapon, rarity: r }));
    }
  };
  // Talente: ein voller Waffenbaum bringt gegen einzelne Gegner gut die Hälfte mehr Schaden, die Punkte kommen nach und nach
  const schooling = (l) => 1 + 0.55 * Math.min(1, (l - 1) / treeMax(weapon));
  const fight = (list, l, mult, rest) => {
    const st = R.heroStats(h),
      dps = ((st.min + st.max) / 2) * (1 + (st.crit / 100) * 0.8) * mult * FOCUS * schooling(h.level);
    t += list.reduce((a, [k, e]) => a + R.mobHp(k, l, e), 0) / dps + rest;
    for (const [k, e] of list) {
      gain(R.mobXp(k, l, e, h.level));
      if (rnd() < (e ? 1 : 0.17)) wear(R.makeItem(rnd, R.lootLevel(l, h.level), { luck: e ? 2.4 : 1 }));
    }
  };
  for (let run = 0; h.level < R.MAX_LEVEL && run < 2000; run++) {
    const l = h.level,
      [one, five] = MULT[weapon],
      list = dungeons[run % dungeons.length],
      crowd = list.filter(([, e]) => !e);
    // Hinweg mit ein paar Gegnern und einem Auftrag am Wegrand
    t += 210;
    for (let i = 0; i < 5; i++) fight([['goblin', 0]], l, one, 0);
    gain(R.xpPay(h.level) * 0.42);
    // im Dungeon kommen die meisten zu dritt, Anführer und Endgegner einzeln
    for (let i = 0; i < crowd.length; i += 3) fight(crowd.slice(i, i + 3), l, one + (five - one) / 2, 7);
    for (const m of list) if (m[1]) fight([m], l + (m[1] > 1 ? 1 : 0), one, 6);
    for (let i = 0; i < 2; i++) wear(R.makeItem(rnd, h.level, { luck: 1.8, better: 1 }));
    h.mat.e += 6 + Math.round(l * 1.6);
    h.mat.s += 2 + Math.round(l * 0.9);
    h.mat.t += l >= 8 ? 1 + Math.floor(l / 12) : 0;
    gain(R.xpPay(h.level) * 0.8);
    smith();
    t += 100; // zurück mit der Kutsche, Händler und Schmied
  }
  return { at, gear, slow };
}

const runs = Object.fromEntries(R.WEAPON_KEYS.map((w) => [w, play(w)])),
  mean = (l) => R.WEAPON_KEYS.reduce((a, w) => a + runs[w].at[l], 0) / R.WEAPON_KEYS.length,
  all = (l) => R.WEAPON_KEYS.map((w) => `${w} ${runs[w].at[l].toFixed(1)}`).join(', ');

test('Bis zum höchsten Level dauert es so lange wie geplant, mit jeder Waffe', () => {
  const plan = hoursTo(R.MAX_LEVEL);
  assert.ok(hoursTo(60) > 18 && hoursTo(60) < 22, `Plan bis 60: ${hoursTo(60).toFixed(1)} h`);
  assert.ok(plan > 30 && plan < 36, `Plan: ${plan.toFixed(1)} h`);
  assert.ok(Math.abs(mean(R.MAX_LEVEL) / plan - 1) < 0.15, `nachgespielt ${all(R.MAX_LEVEL)}, geplant ${plan.toFixed(1)}`);
  for (const w of R.WEAPON_KEYS) assert.ok(Math.abs(runs[w].at[R.MAX_LEVEL] / plan - 1) < 0.25, `${w}: ${runs[w].at[R.MAX_LEVEL].toFixed(1)} h`);
});

test('Der Weg ist gut verteilt: schneller Anfang, Geschichte bis zum höchsten Level, kein Level zieht sich ewig', () => {
  const end = STORY.at(-1).level;
  // zwischen zwei Kapiteln liegen höchstens rund zwei Stunden
  for (let i = 1; i < STORY.length; i++) assert.ok(mean(STORY[i].level) - (STORY[i - 1].level > 1 ? mean(STORY[i - 1].level) : 0) < 2.3, `Kapitel ${i + 1}`);
  assert.ok(mean(10) < 1.1, all(10));
  assert.equal(end, R.MAX_LEVEL);
  for (const w of R.WEAPON_KEYS) assert.ok(runs[w].slow < 62, `${w}: ${runs[w].slow.toFixed(0)} min für ein Level`);
  for (let l = 1; l < R.MAX_LEVEL; l++) assert.ok(R.xpFor(l + 1) > R.xpFor(l) && minutesFor(l + 1) >= minutesFor(l), 'Level ' + l);
});

test('Mehr Spielzeit macht Helden nicht zu stark: Beute und Schmied halten mit', () => {
  // die Ausrüstung hängt am Würfelglück: Mittel aus mehreren Durchläufen
  const lucky = [runs.sword, ...[77, 4242, 90210].map((seed) => play('sword', seed))],
    g = (l) => lucky.reduce((a, r) => a + r.gear[l], 0) / lucky.length;
  assert.ok(g(20) < 3 && g(40) < 4.8 && g(60) < 6.5 && g(80) < 7.5, [10, 20, 30, 40, 50, 60, 70, 80].map((l) => `${l}: ${g(l).toFixed(1)}`).join(', '));
  // Göttliches bleibt ein Fernziel, ist auf dem höchsten Level aber in ein paar Stunden zu schaffen
  const c = R.craftCost(R.MAX_LEVEL, R.DIVINE);
  assert.ok(c.s > 1500 && c.s < 5000 && c.t > 50 && c.t < 200, JSON.stringify(c));
});

test('Viel stärkere Gegner aus der Ferne zu besiegen, ist keine Abkürzung mehr', () => {
  for (const hero of [5, 20, 40, 60]) {
    assert.equal(R.mobXp('goblin', R.MAX_LEVEL, 0, hero), R.mobXp('goblin', hero + LEAD, 0, hero));
    assert.ok(R.mobXp('goblin', hero + 3, 0, hero) > R.mobXp('goblin', hero, 0, hero), 'etwas stärkere lohnen sich weiter');
    // auch ein Endgegner von ganz draußen hebt niemanden um mehrere Level
    assert.ok(R.mobXp('demon', R.MAX_LEVEL, 2, hero) < R.xpFor(hero) * (hero < 10 ? 4 : 1), `Level ${hero}`);
  }
  assert.ok(R.mobXp('goblin', 10, 0, 30) < R.mobXp('goblin', 30, 0, 30) * 0.05, 'viel schwächere bringen fast nichts');
});

test('Der Plan lässt sich verlängern', () => {
  for (let i = 1; i < PLAN.length; i++) assert.ok(PLAN[i][0] > PLAN[i - 1][0] && PLAN[i][1] >= PLAN[i - 1][1]);
  assert.equal(PLAN.at(-1)[0], R.MAX_LEVEL - 1, 'die letzte Zeile reicht bis zum höchsten Level');
  assert.equal(minutesFor(R.MAX_LEVEL + 20), PLAN.at(-1)[1]);
});
