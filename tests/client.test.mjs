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
import { RESOURCES } from '../src/world/BlockRegistry.js';
import { createPlayerState, Inventory } from '../src/player/PlayerState.js';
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

test('Material per Befehl: /gib füllt den Rucksack, der Rest und /lager gehen ins gemeinsame Lager', () => {
  const s = hostWorld(),
    ps = createPlayerState('w', { profileId: 'p', name: 'Host' }),
    said = [],
    chat = { note: (...a) => said.push(a.join(' ')) },
    store = s.state.economy.storage;
  const game = { state: s.state, host: s.host, inventory: new Inventory(ps), playerState: ps, net: { isHost: true } };
  const run = (t) => (said.length = 0, runCommand(game, t, chat), said.join(' | '));
  const cap = game.inventory.capacity,
    had = (k) => store[k] || 0;

  assert.match(run('/gib Eisenbarren 20'), /20× Eisenbarren/);
  assert.equal(ps.inventory.iron_bar, 20);
  // Rucksack voll: nichts geht verloren
  let before = had('stonebrick');
  run('/gib steinziegel 1.000');
  assert.equal(game.inventory.count, cap);
  assert.equal(ps.inventory.stonebrick + had('stonebrick') - before, 1000);
  // ohne Menge, Menge vorn, englischer Name, genauer Name vor längerem
  for (const [t, k, n] of [['/lager gold', 'gold', 100], ['/lager 30 goldbarren', 'gold_bar', 30], ['/storage iron_bar 7', 'iron_bar', 7], ['/lager Eisen 5', 'iron', 5], ['/lager kohle 99999999', 'coal', 100000]]) {
    before = had(k);
    run(t);
    assert.equal(had(k) - before, n, t);
  }
  // Ausrüstung belegt keinen Platz und gehört nicht ins Lager
  run('/gib fackel 10');
  assert.equal(ps.inventory.torch, 10);
  assert.match(run('/lager fackel 10'), /\/gib fackel 10/);
  assert.equal(had('torch'), 0);
  // nichts Unsinniges
  const all = JSON.stringify([store, ps.inventory]);
  for (const t of ['/gib', '/gib gibtesnicht 5', '/gib constructor', '/lager __proto__ 3', '/gib 50']) assert.ok(run(t), t);
  game.net.isHost = false;
  assert.match(run('/gib gold 5'), /Nur der Host/);
  assert.match(run('/lager gold 5'), /Nur der Host/);
  assert.equal(JSON.stringify([store, ps.inventory]), all);
  // Vorschläge führen genau das aus, was dasteht
  game.net.isHost = true;
  const list = suggest(game, '/lager eisen 50');
  assert.equal(list[0].text, '/lager Eisen 50');
  assert.ok(list.some((q) => q.text === '/lager Eisenbarren 50') && list.length <= 8);
  assert.ok(suggest(game, '/gi')[0].more);
  for (const r of Object.values(RESOURCES)) assert.equal(suggest(game, `/gib ${r.name} 3`)[0]?.label, r.name);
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
