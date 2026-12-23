/** Englisch: Namen und Beschreibungen aus den Spieldaten sind übersetzt */
import test from 'node:test';
import assert from 'node:assert/strict';
import { setLanguage, tr } from '../src/core/i18n.js';
import { BLOCKS, RESOURCES } from '../src/world/BlockRegistry.js';
import { MACHINES } from '../src/machines/MachineRegistry.js';
import { TOOLS } from '../src/progression/ToolRegistry.js';
import { GEAR, UPGRADES } from '../src/progression/UpgradeManager.js';
import { RESEARCH } from '../src/progression/Research.js';
import { COATINGS } from '../src/progression/Coatings.js';
import { QUESTS, ACHIEVEMENTS } from '../src/progression/Achievements.js';
import { PLANETS } from '../src/progression/PlanetManager.js';
import { ACTIONS } from '../src/core/KeyBindings.js';
import { RIGHTS } from '../src/multiplayer/Rights.js';

test('Alle Namen und Beschreibungen gibt es auf Englisch', () => {
  globalThis.document ??= { documentElement: {}, body: null };
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  const all = new Set();
  for (const x of [...BLOCKS.filter(Boolean), ...Object.values(RESOURCES), ...Object.values(MACHINES).filter((m) => m.available), ...TOOLS, ...Object.values(GEAR), ...Object.values(UPGRADES), ...RESEARCH, ...COATINGS, ...QUESTS, ...ACHIEVEMENTS, ...ACTIONS, ...Object.values(RIGHTS), ...PLANETS.flatMap((p) => [p, ...p.layers])])
    for (const t of [x.name, x.desc, x.label, x.title, x.text]) if (typeof t === 'string' && t) all.add(t);
  // unverändert ist nur in Ordnung, wenn das Wort in beiden Sprachen gleich ist: Umlaute und typische deutsche Wörter verraten es
  const missing = [...all].filter((t) => tr(t) === t && /[äöüßÄÖÜ]|\b(und|der|die|das|mit|ein|eine|für|von|aus|den|im)\b/.test(t));
  assert.deepEqual(missing, []);
});
