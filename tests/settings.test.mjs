/** Einstellungen: Bereiche, Suche, Zurücksetzen und englische Texte */
import test from 'node:test';
import assert from 'node:assert/strict';
import { items, findItems, defaultsFor, SETTING_TABS } from '../src/ui/SettingsUI.js';
import { EN } from '../src/core/i18n-en.js';

const game = (settings = {}) => ({
  profile: { settings: { sensitivity: 1, fov: 75, invertY: false, ...settings }, look: null },
  store: { world: { stats: {}, research: {} } },
});
globalThis.window ??= { deepcoreDesktop: { zoom() {} } }; // wie in der Desktop-App
const list = items(game());

test('Jede Einstellung gehört zu einem Bereich und hat Name, Erklärung und eigene Kennung', () => {
  assert.equal(new Set(list.map((i) => i.id)).size, list.length);
  for (const i of list) assert.ok(SETTING_TABS.some((t) => t.key === i.cat) && i.name && i.desc, i.id);
  for (const t of SETTING_TABS) assert.ok(list.some((i) => i.cat === t.key), t.key);
});

test('Alle Texte gibt es auch auf Englisch', () => {
  const missing = new Set();
  const need = (t) => t && !(t in EN) && missing.add(t);
  for (const quality of ['low', 'medium', 'high', 'ultra'])
    for (const view of ['auto', 'short', 'medium', 'far'])
      for (const i of items(game({ quality, view }))) [i.name, i.desc].forEach(need);
  SETTING_TABS.forEach((t) => need(t.label));
  missing.delete('Sprache / Language');
  assert.deepEqual([...missing], []);
});

test('Die Suche findet jede Einstellung über ihren Namen und verknüpft mehrere Wörter', () => {
  for (const i of list) assert.ok(findItems(list, i.name).some((x) => x.name === i.name || x.html === i.html), i.name);
  assert.deepEqual(findItems(list, 'MAUS umkehren').map((i) => i.id), ['invert']);
  assert.ok(findItems(list, 'fps').length >= 4);
  assert.equal(findItems(list, 'gibtesnicht').length, 0);
});

test('Zurücksetzen betrifft nur den eigenen Bereich und nie Charakter oder Farbe', () => {
  assert.deepEqual(defaultsFor(list, 'ctl'), { sensitivity: 1, invertY: false, autoStep: undefined, keys: undefined });
  assert.equal(defaultsFor(list, 'gfx').fov, 75);
  assert.deepEqual(defaultsFor(list, 'me'), {});
});
