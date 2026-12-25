import test from 'node:test';
import assert from 'node:assert/strict';
import { cabinState } from '../src/machines/CabinState.js';
import { ASCENT, SPACE_AT, FUEL_CAP, countdownLeft, rocketLift, planetsInView } from '../src/machines/Rocket.js';

const trip = { here: 'terra', dest: 'ignis', total: ASCENT, spaceAt: SPACE_AT };
const at = (mode, t, fuel = FUEL_CAP) => cabinState(mode, t, { fuel }, trip);

test('Kabine: Anzeigen folgen dem ganzen Flug', () => {
  assert.equal(at('up', null).phase, 'ready');
  assert.equal(at('up', null, 0).phase, 'fuel');
  assert.deepEqual([at('up', -9.2).phase, at('up', -9.2).count, at('up', -0.1).count], ['count', 10, 1]);
  const seen = [];
  let way = -1;
  for (let t = 0.1; t <= ASCENT + 5; t += 0.1) {
    const s = at(t > ASCENT ? 'gone' : 'up', t);
    if (seen.at(-1) !== s.phase) seen.push(s.phase);
    assert.ok(s.way >= way && s.way <= 1, 'der Weg läuft nur vorwärts');
    assert.ok(s.thrust >= 0 && s.thrust <= 1 && s.fuel <= 1);
    assert.ok(!/NaN|undefined|Infinity|-\d/.test(s.alt + s.speed + s.eta), s.alt + s.speed + s.eta);
    way = s.way;
  }
  assert.deepEqual(seen, ['climb', 'cruise', 'entry']);
  assert.deepEqual([0.5, 3, 5.2, null].map((t) => at('down', t).phase), ['entry', 'down', 'landed', 'landed']);
});

test('Kabine: Luke nur im Flug verriegelt, wie beim Aussteigen', () => {
  for (const [mode, t, locked] of [['up', null, false], ['up', -5, false], ['up', 0.5, true], ['up', 12, true], ['down', 2, true], ['down', null, false], ['landed', null, false]]) assert.equal(at(mode, t).locked, locked, mode + ' ' + t);
});

test('Rakete: die Startzeit eines früheren Flugs zählt nicht für den neuen', () => {
  const now = 1e12,
    launchAt = now + 5000;
  // Uhr des Hosts geht 2 s vor: der eigene Ausgleich gilt nur für genau diesen Start
  assert.equal(countdownLeft({ launchAt, launchLocal: launchAt - 2000, launchFor: launchAt }, now), 3);
  const old = { launchAt, launchLocal: now - 3 * 86400e3, launchFor: launchAt - 86400e3 };
  assert.equal(countdownLeft(old, now), 5);
  assert.equal(rocketLift(old, now), 0);
  assert.equal(countdownLeft({ launchAt, launchLocal: now - 3 * 86400e3 }, now), 5);
  assert.equal(countdownLeft({ launchAt: 0, launchLocal: launchAt, launchFor: 0 }, now), null);
});

test('Raketenflug: nie zwei Planeten zugleich zu sehen', () => {
  const span = ASCENT - SPACE_AT;
  assert.deepEqual(planetsInView(0), { home: 1, dest: 0 });
  assert.deepEqual(planetsInView(span), { home: 0, dest: 1 });
  let last = planetsInView(0);
  for (let k = 0; k <= span + 1; k += 0.02) {
    const v = planetsInView(k);
    assert.ok(v.home === 0 || v.dest === 0, `bei ${k.toFixed(2)} s`);
    assert.ok(v.home <= last.home && v.dest >= last.dest, 'der eine schrumpft nur, der andere wächst nur');
    last = v;
  }
});
