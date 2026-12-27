import test from 'node:test';
import assert from 'node:assert/strict';
import { cabinState } from '../src/machines/CabinState.js';
import { enterCabin, moveInCabin, sitDown, standUp, seatSpot } from '../src/machines/Cabin.js';
import { ASCENT, SPACE_AT, FUEL_CAP, countdownLeft, rocketLift, planetsInView, CABIN_R, CABIN_H, CABIN_SCALE, SEATS } from '../src/machines/Rocket.js';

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

test('Kabine: geräumig, passt in die Hülle, und man kommt überall hin', () => {
  // Ecken der achteckigen Kabine liegen innerhalb der Rampe (5×5), die Decke unter dem Kegel
  assert.ok((CABIN_R / Math.cos(Math.PI / 8)) * CABIN_SCALE <= 2.5 && CABIN_H * CABIN_SCALE <= 2.9);
  const walk = (c, yaw, s = 3) => {
    for (let t = 0; t < s; t += 1 / 60) {
      moveInCabin(c, { moveAxes: () => [0, 1], isDown: () => false }, yaw, 1 / 60);
      for (let k = 0; k < 8; k++) assert.ok(c.x * Math.cos((k * Math.PI) / 4) + c.z * Math.sin((k * Math.PI) / 4) <= CABIN_R - 0.3, 'bleibt im Raum');
      for (let i = 0; i < SEATS; i++) assert.ok(Math.hypot(c.x - seatSpot(i)[0], c.z - seatSpot(i)[1]) > 0.45, 'steht nicht im Sitz');
    }
    return c;
  };
  for (let i = 0; i < SEATS; i++) {
    const c = walk(enterCabin(i), Math.PI); // von jedem Einstiegsplatz bis ans Pult
    assert.ok(c.z < -1.9, `Platz ${i} erreicht das Pult: ${c.z}`);
    walk(c, 0);
    assert.ok(c.z > 2.4, `und zurück zur Luke: ${c.z}`);
    sitDown(c, i);
    standUp(c);
    walk(c, 1.1 * i, 1);
  }
  // von der Mitte aus kommt man an jeden Sitz so nah heran, dass man sich hinsetzen kann
  for (let i = 0; i < SEATS; i++) {
    const [x, z] = seatSpot(i),
      c = walk({ ...enterCabin(0), x: 0, z: 0 }, Math.atan2(x, z));
    assert.ok(Math.hypot(c.x - x, c.z - z) < 0.7, `Sitz ${i} erreichbar`);
  }
});

test('Kabine: sechs Sitze an sechs Fenstern, niemand steht beim Einsteigen im anderen', () => {
  const near = (list, min) => list.every((a, i) => list.every((b, k) => i === k || Math.hypot(a[0] - b[0], a[1] - b[1]) >= min));
  const seats = Array.from({ length: SEATS }, (_, i) => seatSpot(i)),
    entry = Array.from({ length: SEATS }, (_, i) => [enterCabin(i).x, enterCabin(i).z]);
  assert.ok(near(seats, 1.2) && near(entry, 0.6));
  // Wand 2 ist die Luke, Wand 6 das Steuerpult: davor steht kein Sitz
  for (let i = 0; i < SEATS; i++) {
    const wall = (((Math.round((Math.atan2(seats[i][1], seats[i][0]) / Math.PI) * 4) % 8) + 8) % 8);
    assert.ok(wall !== 2 && wall !== 6, `Sitz ${i} steht vor Wand ${wall}`);
  }
});
