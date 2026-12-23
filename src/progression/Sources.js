/**
 * Woher bekommt man einen Rohstoff? (seit 0.11.1) – für Shop, Wegkarte, Rakete und Bohrköpfe.
 * Fundorte kommen aus den Schichten der eigenen Welt (alte Welten haben den Xeno-Kern schon bei 2.500 m),
 * Barren und Bauteile nennen Maschine und Rezept, danach folgen die Fundorte ihrer Zutaten.
 */
import { PLANETS } from './PlanetManager.js';
import { BLOCK_BY_KEY, BARS, SAWS, MASONRY, ALLOYS, ASSEMBLY, FUELS, GROUPS, resourceName } from '../world/BlockRegistry.js';

const MAKERS = [
  ['Schmelzofen', BARS],
  ['Legierungsofen', ALLOYS],
  ['Montagewerk', ASSEMBLY],
  ['Kreissäge', SAWS],
  ['Steinmetz', MASONRY],
  ['Treibstoff-Raffinerie', FUELS],
];
const meters = (n) => n.toLocaleString('de-DE');
const dropOf = (k) => BLOCK_BY_KEY[k]?.drop;

/** Schichten eines Planeten, wie sie in dieser Welt wirklich liegen */
export const layersFor = (planet, gen) => ((gen || 1) < 4 && planet.legacyLayers) || planet.layers;

/** Fundorte: [{ planet, from, to, layer }], zuerst auf dem Planeten, auf dem man gerade ist */
export function findSpots(key, gen, here = 'terra') {
  const order = [...PLANETS].sort((a, b) => (b.key === here) - (a.key === here));
  for (const p of order) {
    const layers = layersFor(p, gen);
    const pick = (test) => layers.filter(test).map((l) => ({ planet: p.name, from: l.from, to: l.to, layer: l.name }));
    const ores = pick((l) => (l.ores || []).some(([k]) => dropOf(k) === key));
    const hits = ores.length ? ores : pick((l) => dropOf(l.base) === key || (l.alt || []).some(([k]) => dropOf(k) === key));
    if (hits.length) return hits;
  }
  return [];
}

/** Rezept eines Barrens oder Bauteils: { maker, in, out } oder null */
export function recipeOf(key) {
  for (const [maker, list] of MAKERS) {
    const r = list.find((x) => x.key === key);
    if (r) return { maker, in: r.in, out: r.out };
  }
  return null;
}

/** Eine Zeile je Rohstoff der Kosten, dahinter die Zutaten: [{ key, text }] */
export function sourceRows(cost, gen, here) {
  const rows = [],
    seen = new Set(['credits', 'energyCores']),
    todo = Object.keys(cost || {}).filter((k) => cost[k]);
  while (todo.length) {
    const key = todo.shift();
    if (seen.has(key)) continue;
    seen.add(key);
    const r = recipeOf(key);
    if (r) {
      rows.push({ key, text: `${r.maker}: ${Object.entries(r.in).map(([k, n]) => `${n}× ${resourceName(k)}`).join(' + ')}` });
      todo.push(...Object.keys(r.in));
      continue;
    }
    if (GROUPS[key]) {
      rows.push({ key, text: 'Bäume fällen' });
      continue;
    }
    // höchstens zwei Stellen nennen, die flachsten zuerst
    for (const s of findSpots(key, gen, here).slice(0, 2)) rows.push({ key, text: `${s.planet} · ${meters(s.from)}–${meters(s.to)} m · ${s.layer}` });
  }
  return rows;
}
