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
import { readFileSync } from 'node:fs';
import { RESOURCES, BLOCK_BY_KEY } from '../src/world/BlockRegistry.js';
import { RESEARCH, setResearch } from '../src/progression/Research.js';
import { COATINGS } from '../src/progression/Coatings.js';
import { KIND_ORDER, maxLevel, mineCheck, toolFor } from '../src/progression/ToolRegistry.js';
import { EN } from '../src/core/i18n-en.js';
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

test('Geld, Kerne, Forschung, Werkzeug und Beschichtung per Befehl: ohne Kosten, für alle sichtbar, nur vom Host', () => {
  const s = hostWorld(),
    g = s.join(1),
    said = [],
    chat = { note: (...a) => said.push(a.join(' ')) },
    st = s.state,
    eco = st.economy;
  const ps = createPlayerState('w', { profileId: 'p0', name: 'Host' });
  const game = { state: st, host: s.host, playerState: ps, net: { isHost: true, localId: 'host' } };
  const run = (t) => (said.length = 0, runCommand(game, t, chat), said.join(' | '));
  const sync = () => (s.host.flush(), s.run(0.1), g.pull());

  // Beträge
  const earned = eco.totalEarned;
  for (const [t, v] of [['5000', 5000], ['1.000.000', 1e6], ['1,000,000', 1e6], ['2,5 mio', 2.5e6], ['1.5 mio', 1.5e6], ['1 mrd', 1e9], ['10k', 1e4], ['99999999999999', 1e12]]) {
    const before = eco.credits;
    run('/geld ' + t);
    assert.equal(eco.credits - before, v, t);
  }
  assert.equal(eco.totalEarned, earned, 'nicht verdient');
  const cores = eco.energyCores;
  run('/kerne 50');
  assert.equal(eco.energyCores, cores + 50);
  const now = [eco.credits, eco.energyCores].join();
  for (const t of ['/geld', '/geld abc', '/geld -5', '/geld 0', '/kerne viele', '/geld 1e9', '/geld ,', '/geld .']) assert.match(run(t), /Zum Beispiel/, t);
  assert.equal([eco.credits, eco.energyCores].join(), now);

  // Forschung: einzeln mit Voraussetzungen, dann alle
  run('/forschung Raumfahrt');
  assert.deepEqual(Object.keys(st.research).filter((k) => k !== 'coating').sort(), ['grid1', 'machines1', 'machines2', 'rocketry', 'smelt1']);
  assert.match(run('/forschung raumfahrt'), /habt ihr schon/);
  run('/forschung alle');
  assert.ok(RESEARCH.every((r) => st.research[r.id]));

  // Beschichtung: bis zur Stufe, nie zurück
  assert.match(run('/beschichtung kernkristall'), /letzten Bohrer/);
  assert.equal(st.research.coating, 2);
  assert.match(run('/beschichtung superlegierung'), /habt ihr schon/);
  assert.equal(st.research.coating, 2);
  sync();
  assert.deepEqual(g.state.research, st.research, 'der Mitspieler weiß es auch');
  assert.equal(g.state.economy.credits, eco.credits);

  // Werkzeuge: der Host vergibt sie, die Antwort kommt wie beim Kauf
  const tools = s.pl.loadout.tools;
  s.net.local.length = 0;
  run('/werkzeug laserbohrer');
  assert.equal(tools.power, 4);
  assert.match(run('/werkzeug presslufthammer'), /hast du schon/);
  assert.equal(tools.power, 4, 'nie schlechter');
  run('/werkzeug alle');
  assert.deepEqual({ ...tools }, Object.fromEntries(KIND_ORDER.map((k) => [k, maxLevel(k)])));
  assert.deepEqual(s.net.local.filter((m) => m.t === 'bought').map((m) => m.toolKind).at(-1), 'power');
  assert.ok(mineCheck(toolFor('power', tools.power), BLOCK_BY_KEY.ash, 16).ok, 'damit geht das Gestein auf Ignis');
  assert.equal(s.host.players.get(g.id).loadout.tools.power | 0, 0, 'nur für den, der es eingibt');
  run('/beschichtung alle');
  assert.equal(st.research.coating, COATINGS.length);

  // Vorschläge, Unsinn, Mitspieler
  st.research = {};
  assert.equal(suggest(game, '/forschung ')[0].text, '/forschung alle');
  assert.equal(suggest(game, '/beschichtung kern')[0].text, '/beschichtung Kernkristall');
  assert.equal(suggest(game, '/werkzeug laser')[0].text, '/werkzeug Laserbohrer');
  for (const t of ['/forschung', '/forschung quatsch', '/werkzeug constructor', '/beschichtung __proto__']) assert.match(run(t), /Zum Beispiel/, t);
  assert.deepEqual(st.research, {});
  game.net.isHost = false;
  for (const t of ['/geld 5', '/kerne 5', '/forschung alle', '/werkzeug alle', '/beschichtung alle']) assert.match(run(t), /nur der Host/, t);
  assert.deepEqual(st.research, {});
  setResearch({});
});

test('Texte der Befehle gibt es auf Englisch', () => {
  const src = readFileSync(new URL('../src/ui/Commands.js', import.meta.url), 'utf8');
  const texts = [...src.matchAll(/(?:note\(|\? |: |, )'([^'\n]*[a-zäöüß]{3}[^'\n]*[.:]|<[^']+>|[^'\n]+\(nur Host\))'/g)].map((m) => m[1]);
  assert.ok(texts.length > 35, String(texts.length));
  assert.deepEqual(texts.filter((t) => !EN[t]), []);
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
