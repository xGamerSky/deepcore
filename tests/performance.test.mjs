/** Automatische Auflösung: regelt herunter, kommt zurück und wechselt nicht ständig hin und her */
import test from 'node:test';
import assert from 'node:assert/strict';
import { AutoScale, STEPS } from '../src/core/AutoScale.js';

/** seconds lang spielen; cost(factor) = Bildzeit in ms, begrenzt durch 60-Hz-Monitor */
function play(a, seconds, cost) {
  let t = 0,
    changes = 0;
  while (t < seconds) {
    const ms = Math.max(16.7, cost(a.factor));
    if (a.update(ms)) changes++;
    t += ms / 1000;
  }
  return changes;
}

test('schneller Rechner: volle Auflösung, keine Wechsel', () => {
  const a = new AutoScale();
  assert.equal(play(a, 120, () => 9), 0);
  assert.equal(a.factor, 1);
});

test('langsamer Rechner: wird gröber, bis es flüssig ist', () => {
  const a = new AutoScale();
  play(a, 7, (f) => 27 / f ** 2);
  assert.ok(27 / a.factor ** 2 < 20, 'noch zu langsam');
  assert.ok(a.step < STEPS.length - 1, 'gröber als nötig');
});

test('an der Grenze: kein ständiges Hin und Her', () => {
  const a = new AutoScale();
  play(a, 20, (f) => 24 / f ** 2);
  const n = play(a, 600, (f) => 24 / f ** 2);
  assert.ok(n <= 14, n + ' Wechsel in 10 Minuten');
});

test('ist die schwere Stelle vorbei, kommt die volle Auflösung zurück', () => {
  const a = new AutoScale();
  play(a, 15, () => 40);
  assert.equal(a.step, STEPS.length - 1);
  play(a, 90, () => 8);
  assert.equal(a.factor, 1);
});

test('einzelne Ruckler und Ladepausen ändern nichts', () => {
  const a = new AutoScale();
  for (let i = 0; i < 2000; i++) assert.equal(a.update(i % 90 === 0 ? 90 : i % 400 === 1 ? 900 : 16.7), false);
});
