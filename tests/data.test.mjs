/** Spieldaten: eindeutige Nummern, vorhandene Bilder, gültige Kosten und Rezepte */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLOCKS, RESOURCES, BARS, ALLOYS, FUELS } from '../src/world/BlockRegistry.js';
import { lootItems } from '../src/world/BlockRegistry.js';
import { TerrainGenerator } from '../src/world/TerrainGenerator.js';
import { MACHINES, DRILL_HEADS } from '../src/machines/MachineRegistry.js';
import { TOOLS } from '../src/progression/ToolRegistry.js';
import { GEAR, UPGRADES } from '../src/progression/UpgradeManager.js';
import { COATINGS } from '../src/progression/Coatings.js';
import { RESEARCH } from '../src/progression/Research.js';
import { PLANETS } from '../src/progression/PlanetManager.js';
import { QUESTS, ACHIEVEMENTS } from '../src/progression/Achievements.js';
import { ACTIONS } from '../src/core/KeyBindings.js';
import { iconTiles } from '../src/world/TextureAtlas.js';
import SHEET from '../src/world/blockTiles.json' with { type: 'json' };

const known = (k) => k === 'credits' || k === 'energyCores' || !!RESOURCES[k];

test('Blocknummern und Schlüssel sind eindeutig und passen in den Speicher', () => {
  const list = BLOCKS.filter(Boolean);
  assert.equal(new Set(list.map((b) => b.id)).size, list.length);
  assert.equal(new Set(list.map((b) => b.key)).size, list.length);
  assert.ok(Math.max(...list.map((b) => b.id)) < 1024);
});

test('Kosten nennen nur bekannte Rohstoffe', () => {
  const all = [...TOOLS, ...COATINGS, ...RESEARCH, ...DRILL_HEADS, ...Object.values(MACHINES), ...Object.values(GEAR)].map((x) => [x.name, x.cost]);
  for (const p of PLANETS) all.push([p.name, p.unlock]);
  for (const [name, cost] of all) for (const [k, n] of Object.entries(cost || {})) assert.ok(known(k) && n >= 0, `${name}: ${k}`);
});

test('Rezepte nennen nur bekannte Rohstoffe', () => {
  for (const r of [...BARS, ...ALLOYS, ...FUELS]) for (const k of Object.keys(r.in || {})) assert.ok(known(k), `${r.key}: ${k}`);
});

test('Jede Maschine hat ein Bild', () => {
  const sheet = readFileSync(new URL('../src/ui/iconSheet.json', import.meta.url), 'utf8');
  for (const [key, m] of Object.entries(MACHINES)) if (m.available) assert.ok(sheet.includes(`"m_${key}"`), m.name);
});

test('Jeder Block im Rucksack hat ein Inventarbild', () => {
  // fehlt eine Kachel, stürzt jedes Fenster ab, das den Block zeigt: Rucksack, Lager, Aufnahme-Filter, Maschinen
  for (const b of BLOCKS) {
    if (!b?.solid || !RESOURCES[b.key] || b.boxes || b.shape) continue; // Bauteile und Pflanzen haben eigene Bilder
    for (const [name] of iconTiles(b)) assert.ok(SHEET.tiles[name], `${b.name}: Kachel „${name}“`);
  }
});

test('Aufträge, Erfolge, Upgrades und Tasten sind eindeutig', () => {
  for (const list of [QUESTS, ACHIEVEMENTS, ACTIONS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  assert.equal(new Set(ACTIONS.map((a) => a.def)).size, ACTIONS.length);
  assert.ok(Object.keys(UPGRADES).length > 0);
});

test('Schatztruhen enthalten auf jedem Planeten echte Rohstoffe', () => {
  for (const p of PLANETS) {
    const gen = new TerrainGenerator('99', p.key, { gen: 7 });
    for (let i = 0; i < 30; i++) for (const [k, n] of Object.entries(lootItems(Math.random, gen))) assert.ok(RESOURCES[k] && n > 0, `${p.name}: ${k}`);
  }
});
