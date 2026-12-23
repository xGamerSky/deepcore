/** Spielweg ohne Sackgasse: von der Holzschaufel bis zur letzten Beschichtung, nur mit Material, das man schon erreicht */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANETS, travelBlocker } from '../src/progression/PlanetManager.js';
import { TOOLS, mineCheck } from '../src/progression/ToolRegistry.js';
import { COATINGS } from '../src/progression/Coatings.js';
import { setResearch, RESEARCH } from '../src/progression/Research.js';
import { BLOCK_BY_KEY, BARS, ALLOYS, FUELS } from '../src/world/BlockRegistry.js';
import { MACHINES, DRILL_HEADS } from '../src/machines/MachineRegistry.js';
import { recipesFor, groupKeys } from '../src/machines/Smelting.js';
import { GEAR } from '../src/progression/UpgradeManager.js';

function walk(mode) {
  const own = { shovel: 1, pickaxe: 0, axe: 0, power: 0 },
    have = new Set(['credits', 'energyCores', 'log', 'water']),
    planets = new Set(['terra']),
    research = { coating: 0 };
  let heads = 0,
    more = true;
  setResearch(research);
  const ok = (cost) => Object.keys(cost || {}).every((k) => have.has(k));
  const recipes = [...BARS, ...ALLOYS, ...FUELS, ...['assembler', 'stonemason', 'sawmill'].flatMap(recipesFor)];
  for (let guard = 0; more && guard < 600; guard++) {
    more = false;
    const tools = TOOLS.filter((t) => t.level === own[t.kind] && t.kind !== 'axe');
    for (const p of PLANETS) {
      if (!planets.has(p.key)) continue;
      for (const l of p[mode]) {
        if (!tools.some((t) => mineCheck(t, BLOCK_BY_KEY[l.base], l.hard).ok)) break;
        for (const k of [l.base, ...(l.alt || []).map((a) => a[0]), ...l.ores.map((o) => o[0])]) {
          const d = BLOCK_BY_KEY[k].drop;
          if (!have.has(d)) more = !!have.add(d);
        }
      }
    }
    for (const r of recipes) if (!have.has(r.key) && Object.keys(r.in).every((k) => groupKeys(k).some((x) => have.has(x)))) more = !!have.add(r.key);
    for (const r of RESEARCH) if (!research[r.id] && (r.needs || []).every((n) => research[n]) && ok(r.cost)) more = !!(research[r.id] = 1);
    for (const t of TOOLS) if (t.level === own[t.kind] + 1 && ok(t.cost)) more = !!(own[t.kind] = t.level);
    if (DRILL_HEADS[heads] && ok(DRILL_HEADS[heads].cost)) more = !!++heads;
    const c = COATINGS[research.coating];
    if (c && !TOOLS.some((t) => t.level > own[t.kind]) && ok(c.cost)) {
      research.coating = c.level;
      setResearch(research);
      more = true;
    }
    for (const p of PLANETS)
      if (!planets.has(p.key) && !travelBlocker(p, { planets: { unlocked: [...planets] }, research, meta: { planet: 'terra' } }) && ok(p.unlock)) more = !!planets.add(p.key);
  }
  setResearch({});
  return { own, planets, research, heads, have, ok };
}

for (const mode of ['layers', 'legacyLayers'])
  test(`Spielweg bis zum Ende (${mode === 'layers' ? 'neue' : 'alte'} Welten)`, () => {
    const r = walk(mode);
    assert.deepEqual(TOOLS.filter((t) => t.level > r.own[t.kind]).map((t) => t.name), [], 'nicht erreichbare Werkzeuge');
    assert.equal(r.research.coating, COATINGS.length, 'letzte Beschichtung');
    assert.equal(r.planets.size, PLANETS.length, 'alle Planeten');
    assert.equal(r.heads, DRILL_HEADS.length, 'alle Bohrköpfe');
    const missing = [...Object.values(MACHINES).filter((m) => m.available), ...Object.values(GEAR)].filter((m) => !r.ok(m.cost)).map((m) => `${m.name}: ${Object.keys(m.cost).filter((k) => !r.have.has(k))}`);
    assert.deepEqual(missing, [], 'nicht kaufbar');
  });
