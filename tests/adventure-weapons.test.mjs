/**
 * Waffen im Vergleich, mit dem echten Host gemessen: Wer aus der Ferne trifft, trägt kaum Gefahr und darf deshalb nicht so viel
 * Schaden machen wie jemand, der direkt am Gegner steht.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostWorld, fresh, id } from './host-suite.mjs';
import { WEAPONS, bodyOf, heroStats, makeItem, xpFor, xpPay, MAX_LEVEL } from '../src/adventure/Rules.js';

const LEVEL = 30,
  SECS = 60;
/** Schaden je Sekunde als Vielfaches des Heldenschadens und Heilung je Sekunde (Anteil des Lebens), mit allen Fähigkeiten */
function measure(weapon, { dist, head = false, n = 1 }) {
  const s = hostWorld(fresh('99', 'adventure')),
    adv = s.host.adventure,
    [X, Y, Z] = [3000, 100, 3000];
  for (let x = X - 8; x <= X + 8; x++) for (let z = Z - 4; z <= Z + 26; z++) s.state.world.setBlock(x, Y, z, id('stone'));
  let q = 7;
  adv.rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  adv.populate = adv.think = adv.shake = () => {};
  const pl = s.pl,
    h = adv.hero(pl),
    at = [X + 0.5, Y + 1, Z + 0.5];
  h.level = LEVEL;
  h.gear = { weapon: makeItem(() => 0.5, LEVEL, { slot: 'weapon', weapon, rarity: 0 }) };
  Object.assign(h.gear.weapon, { sp: 0, k: -5 });
  const st = heroStats(h),
    mobs = Array.from({ length: n }, (_, i) => {
      const m = adv.spawn(n > 1 ? 'goblin' : 'orc', at[0] + (i && Math.sin(i * 2.4) * 1.6), at[1], at[2] + dist + (i && Math.cos(i * 2.4) * 1.6), LEVEL, n > 1 ? 0 : 2);
      m.max = m.hp = 1e12;
      return [m, m.x, m.z];
    }),
    aim = { yaw: 0, pitch: -Math.atan2(mobs[0][0].y + bodyOf(mobs[0][0]).h * (head ? 0.87 : 0.5) - (at[1] + 1.5), dist) };
  let healed = 0;
  adv.heal = (p, v) => (healed += v / st.maxHp);
  for (let t = 0; t < SECS; t += 1 / 30) {
    h.hp = st.maxHp;
    for (const [m, x, z] of mobs) Object.assign(m, { x, z, vx: 0, vz: 0, yaw: Math.PI });
    Object.assign(pl, { p: [...at], yaw: 0, pitch: aim.pitch });
    for (const f of ['onUlt', 'onSkill', 'onSpecial']) adv[f](pl, aim);
    pl.p = [...at];
    if (adv.time - pl.adv.atkAt >= st.every) adv.onAttack(pl, aim);
    adv.update(1 / 30);
  }
  return { dps: mobs.reduce((a, [m]) => a + m.max - m.hp, 0) / ((st.min + st.max) / 2) / SECS, heal: healed / SECS };
}

test('Bogen und Zauberstab machen weniger Schaden als das Schwert, sind aber brauchbar', () => {
  const sword = measure('sword', { dist: 2.6 }).dps,
    part = (w, o) => measure(w, o).dps / sword;
  const head = part('bow', { dist: 20, head: true }),
    body = part('bow', { dist: 20 }),
    staff = part('staff', { dist: 20 });
  assert.ok(head > 0.65 && head < 0.9, `Bogen mit Kopftreffern: ${head.toFixed(2)}`);
  assert.ok(body > 0.4 && body < 0.7, `Bogen: ${body.toFixed(2)}`);
  assert.ok(staff > 0.4 && staff < 0.65, `Stab: ${staff.toFixed(2)}`);
});

test('Gegen Gruppen bleiben beide hinter dem Schwert, und der Stab heilt nicht nebenbei alles weg', () => {
  const sword = measure('sword', { dist: 2.6, n: 5 }).dps,
    bow = measure('bow', { dist: 8, n: 5 }).dps,
    staff = measure('staff', { dist: 12, n: 5 });
  assert.ok(bow < sword * 0.5 && staff.dps < sword * 0.5, `Schwert ${sword.toFixed(1)}, Bogen ${bow.toFixed(1)}, Stab ${staff.dps.toFixed(1)}`);
  assert.ok(staff.heal > 0.01 && staff.heal < 0.02, `Heilung ${staff.heal.toFixed(3)}`);
  assert.ok(staff.dps > measure('staff', { dist: 12 }).dps * 1.8, 'seine Stärke sind Gruppen');
});

test('Aufstieg: am Anfang zügig, später dauert es länger', () => {
  const wins = (l) => xpFor(l) / (4 + l * 4.5);
  assert.ok(wins(1) < 7 && wins(10) < 17);
  assert.ok(wins(44) > 50);
  for (let l = 1; l < MAX_LEVEL; l++) assert.ok(xpFor(l + 1) > xpFor(l));
  // Aufträge gleichen das längere Leveln nicht wieder aus: anfangs fast ein Level, später gut die Hälfte
  const share = (l) => xpPay(l) / xpFor(l);
  assert.ok(share(1) > 0.9 && share(44) > 0.5 && share(44) < 0.65);
  assert.ok(WEAPONS.bow.perk.includes(`${Math.round((WEAPONS.bow.head - 1) * 100)} %`), 'Text und Wert passen zusammen');
});
