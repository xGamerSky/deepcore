/** Maus fangen und freigeben: Kein Ablauf darf dazu führen, dass ein Fenster offen und der Zeiger trotzdem weg ist */
import test from 'node:test';
import assert from 'node:assert/strict';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Browser im Kleinen: Fangen und Freigeben dauern wie in echt einen Moment */
class Doc extends EventTarget {
  pointerLockElement = null;
  exitPointerLock() {
    setTimeout(() => this.set(null), 3);
  }
  set(el) {
    if (this.pointerLockElement === el) return;
    this.pointerLockElement = el;
    this.dispatchEvent(new Event('pointerlockchange'));
  }
}
globalThis.window = new EventTarget();
globalThis.document = new Doc();
const { InputManager } = await import('../src/core/InputManager.js');
const { isTextField } = await import('../src/core/util.js');

function setup() {
  document.pointerLockElement = null;
  const canvas = new EventTarget();
  canvas.asked = 0;
  canvas.refuse = 0; // so oft lehnt der Browser noch ab
  canvas.requestPointerLock = () => {
    canvas.asked++;
    if (canvas.refuse-- > 0) return Promise.reject(new Error('The user has exited the lock before this request was completed.'));
    return new Promise((ok) => setTimeout(() => (document.set(canvas), ok()), 5));
  };
  const input = new InputManager(canvas);
  const seen = [];
  input.on('lock', (on) => seen.push(on));
  return { canvas, input, seen, caught: () => document.pointerLockElement === canvas };
}
const key = (code, target = null) => {
  const e = new Event('keydown', { cancelable: true });
  Object.defineProperty(e, 'target', { value: target });
  window.dispatchEvent(Object.assign(e, { code }));
};

test('Klick fängt die Maus, ein Fenster gibt sie frei', async () => {
  const { input, seen, caught } = setup();
  input.requestLock();
  await wait(20);
  assert.ok(caught() && input.locked);
  input.releaseLock();
  assert.equal(input.locked, false, 'sofort keine Eingaben mehr');
  await wait(20);
  assert.ok(!caught());
  assert.deepEqual(seen, [true], 'eigene Freigabe öffnet kein Pausenmenü');
  input.dispose();
});

test('Rückfrage → Shop: Das zweite Fenster öffnet, bevor die Maus gefangen ist, sie bleibt frei', async () => {
  const { input, seen, caught } = setup();
  input.requestLock(); // Rückfrage geschlossen
  input.releaseLock(); // Shop wieder offen
  await wait(40);
  assert.ok(!caught(), 'Zeiger ist da');
  assert.ok(!input.locked);
  assert.deepEqual(seen, []);
  // danach ganz normal weiterspielen
  input.requestLock();
  await wait(20);
  assert.ok(caught() && input.locked);
  input.dispose();
});

test('Fenster auf und sofort wieder zu: Die Maus ist danach gefangen, ohne Pausenmenü', async () => {
  const { input, seen, caught } = setup();
  input.requestLock();
  await wait(20);
  input.releaseLock();
  input.requestLock();
  await wait(40);
  assert.ok(caught() && input.locked);
  assert.ok(!seen.includes(false));
  input.dispose();
});

test('Sperrzeit nach Esc: Ein Klick genügt, auch wenn der Browser zuerst ablehnt', async () => {
  const { canvas, input, caught } = setup();
  canvas.refuse = 2;
  input.requestLock();
  await wait(500);
  assert.equal(canvas.asked, 3);
  assert.ok(caught() && input.locked);
  input.dispose();
});

test('Kein weiterer Versuch, sobald ein Fenster offen ist oder der Spieler Esc drückt', async () => {
  const { canvas, input, seen, caught } = setup();
  canvas.refuse = 1;
  input.requestLock();
  await wait(20);
  input.releaseLock();
  await wait(300);
  assert.equal(canvas.asked, 1);
  assert.ok(!caught());
  input.requestLock();
  await wait(20);
  document.set(null); // Esc: der Browser gibt die Maus frei
  await wait(300);
  assert.equal(canvas.asked, 2);
  assert.ok(!caught() && !input.locked);
  assert.deepEqual(seen, [true, false], 'das Pausenmenü erfährt davon');
  input.dispose();
});

test('Tasten: Regler und Häkchen halten Esc nicht auf, Textfelder nur die übrigen Tasten', () => {
  const { input } = setup();
  const got = [];
  input.on('key', (c) => got.push(c));
  const field = (type, tagName = 'INPUT') => ({ tagName, type });
  key('Escape', field('range'));
  key('KeyE', field('checkbox'));
  key('KeyE', field('text'));
  key('Escape', field('text'));
  key('KeyI', field('textarea', 'TEXTAREA'));
  assert.deepEqual(got, ['Escape', 'KeyE', 'Escape']);
  assert.ok(isTextField(field('number')) && !isTextField(field('range')) && !isTextField(null));
  input.dispose();
});
