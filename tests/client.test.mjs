/** Bedienung beim Mitspieler: doppelte Klicks, eigene Tasten, Controller, Befehle, Verbindung */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostWorld, id, meadow, nothing } from './host-suite.mjs';
import { ownKeys, buildRemap, conflicts } from '../src/core/KeyBindings.js';
import { InputManager } from '../src/core/InputManager.js';
import { Pad } from '../src/core/Pad.js';
import { COMMANDS, runCommand, suggest } from '../src/ui/Commands.js';
import { MultiplayerManager } from '../src/multiplayer/MultiplayerManager.js';
import { tradeable } from '../src/resources/Economy.js';
import { powerNetworks } from '../src/machines/Power.js';
import { setLanguage, tr } from '../src/core/i18n.js';

const key = (k) => `<span class="key">${k}</span>`;

test('Zweimal geklickt, bevor der Host antwortet: verkauft und eingelagert wird trotzdem nur einmal', () => {
  const s = hostWorld(),
    g = s.join(1),
    inv = g.game.playerState.inventory,
    { sell, storage } = s.state.base;
  Object.assign(inv, { iron: 40, copper: 10 });
  s.at(sell.x + 3, sell.y + 1, sell.z - 1, g.id);
  const click = (t, reply) => {
    const items = g.inventory.claim(tradeable(inv), reply);
    if (Object.keys(items).length) g.send({ t, items });
  };
  const before = s.state.economy.credits;
  for (let i = 0; i < 3; i++) click('sell', 'sold');
  g.pull();
  const sold = g.seen.filter((m) => m.t === 'sold');
  assert.equal(sold.length, 1);
  assert.equal(s.state.economy.credits - before, sold[0].value);
  assert.deepEqual([inv.iron || 0, inv.copper || 0], [0, 0]);

  s.at(storage.x + 3, storage.y + 1, storage.z - 1, g.id);
  inv.iron = 25;
  const had = s.state.economy.storage.iron || 0;
  for (let i = 0; i < 2; i++) click('deposit', 'deposited');
  g.pull();
  assert.equal((s.state.economy.storage.iron || 0) - had, 25);
  // nach der Antwort ist alles wieder frei
  inv.iron = 7;
  assert.equal(g.inventory.spare('iron'), 7);
});

test('Lehnt der Host ab, bleiben die Sachen verfügbar', () => {
  const s = hostWorld(),
    g = s.join(1),
    [x, y, z] = meadow(s.state);
  g.game.playerState.inventory.planks = 1;
  s.at(x + 0.5, y + 40, z + 0.5, g.id); // viel zu weit weg
  g.inventory.claim({ planks: 1 }, 'placedBlock');
  assert.equal(g.inventory.spare('planks'), 0);
  g.send({ t: 'placeBlock', x, y: y + 1, z, key: 'planks' });
  g.pull();
  assert.notEqual(s.state.world.getBlock(x, y + 1, z), id('planks'));
  assert.equal(g.inventory.spare('planks'), 1);
});

test('Hinweise nennen die selbst gewählten Tasten, die rechte Umschalttaste lässt sich belegen', () => {
  const html = `${key('E')}Ofen: einschalten · ${key('Shift+E')}öffnen · ${key('X')}abbauen`;
  assert.equal(ownKeys(html, {}), html);
  assert.equal(ownKeys(html, { interact: 'KeyF', sprint: 'KeyU' }), `${key('F')}Ofen: einschalten · ${key('U+F')}öffnen · ${key('X')}abbauen`);
  assert.equal(ownKeys(null, { interact: 'KeyF' }), null);
  const remap = buildRemap({ jump: 'ShiftRight' });
  assert.equal(remap.ShiftRight, 'Space');
  assert.equal(conflicts({ jump: 'ShiftRight' }).size, 0);
  // im Spiel: gedrückt meldet der InputManager die Standard-Taste
  globalThis.window = Object.assign(new EventTarget(), { innerWidth: 1, innerHeight: 1 });
  const doc = globalThis.document;
  globalThis.document = Object.assign(new EventTarget(), { pointerLockElement: null, exitPointerLock() {} });
  const input = new InputManager(new EventTarget()),
    got = [];
  input.on('key', (c) => got.push(c));
  input.remap = remap;
  const press = (code) => {
    const e = new Event('keydown', { cancelable: true });
    Object.defineProperty(e, 'target', { value: null });
    window.dispatchEvent(Object.assign(e, { code }));
  };
  press('ShiftRight');
  press('Space');
  assert.deepEqual(got.filter(Boolean), ['Space']);
  input.dispose();
  globalThis.document = doc;
});

test('Controller: Hinweise nennen Tasten, die es dort gibt', () => {
  const p = Object.assign(Object.create(Pad.prototype), { active: true });
  assert.equal(p.hint(`${key('E')}Ofen: einschalten · ${key('Shift+E')}öffnen · ${key('X')}abbauen`), `${key('X')}Ofen: einschalten · ${key('LB+X')}öffnen`);
  p.active = false;
  assert.match(p.hint(key('X') + 'abbauen'), /abbauen/);
});

test('Abenteuer: Planeten und Ereignisse gibt es dort nicht, im Bergbau schon', () => {
  const said = [],
    chat = { note: (...a) => said.push(a.join(' ')) },
    game = (adventure) => ({ adventure, state: { meta: { planet: 'terra' }, planets: { unlocked: ['terra'] } }, net: { isHost: true }, travelTo: () => said.push('REISE') });
  const mining = COMMANDS.filter((c) => c.mining).map((c) => c.name);
  assert.ok(mining.includes('planet') && mining.includes('ignis') && mining.includes('ereignis'));
  for (const name of mining) {
    said.length = 0;
    runCommand(game({}), `/${name} ignis`, chat);
    assert.match(said.join(), /nur im Bergbau-Modus/, name);
    assert.ok(!suggest(game({}), `/${name}`).some((q) => q.text === `/${name}`), name);
  }
  assert.ok(suggest(game({}), '/').length > 0);
  assert.ok(suggest(game(null), '/').some((q) => q.text === '/planet'));
});

test('Der Lobby-Server meldet den Host ab: Solange er sich direkt meldet, geht das Spiel weiter', () => {
  const real = globalThis.setTimeout,
    later = [];
  const lost = (mode, heard) => {
    const net = new MultiplayerManager(),
      out = [];
    net.role = 'client';
    net.on('disconnected', (r) => out.push(r));
    globalThis.setTimeout = (f) => later.push(f);
    net._hostLeft({ mode });
    globalThis.setTimeout = real;
    if (heard) net._heard = performance.now();
    for (const f of later.splice(0)) f();
    return out.length;
  };
  assert.equal(lost('direct', true), 0, 'nur der Draht zum Server riss');
  assert.equal(lost('direct', false), 1, 'der Host ist wirklich weg');
  assert.equal(lost('relay', true), 1, 'über den Server geht nichts mehr');
});

test('Stromnetze: Mehrere Planeten im Wechsel werden nicht jedes Mal neu berechnet', () => {
  const m = (n, type, x) => [n, { id: n, type, x, z: 0, baseY: 30, slots: {}, status: 'active' }];
  const here = new Map([m('a', 'windmill', 0), m('b', 'terminal', 6)]),
    there = new Map([m('c', 'windmill', 0)]),
    { edges } = powerNetworks(here);
  assert.equal(powerNetworks(there).nets.length, 1);
  assert.equal(powerNetworks(here).edges, edges);
  here.set(...m('d', 'terminal', 12));
  assert.notEqual(powerNetworks(here).edges, edges, 'eine neue Maschine zählt sofort');
});

test('Die neuen Texte gibt es auf Englisch', () => {
  globalThis.document ??= nothing;
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  const words = [
    'Das Spiel ist abgestürzt und wurde neu gestartet. Dein letzter Speicherstand ist noch da.',
    'Diesen Befehl gibt es nur im Bergbau-Modus.',
    'Ein Upgrade bringt hier nichts mehr. Mehr Kraft geben nur weitere Beschichtungen.',
    'Auf der Rampe steht eine Rakete. Abbauen geht erst, wenn sie abgeflogen ist.',
    'Ausgebaute Maschine abbauen?',
    'Trotzdem abbauen',
    'Voll ausgebaut',
    'Meinen Spielstand behalten',
    'Meinen Spielstand ersetzen',
    'Die Burg ist besetzt. Vertreibt zuerst die Angreifer.',
    'Nichts zu verkaufen.',
    'Tür öffnen',
    'Tür schließen',
    'Verbindung verloren – verbinde neu (Versuch 2/5)…',
  ];
  assert.deepEqual(words.filter((w) => tr(w) === w), []);
});
