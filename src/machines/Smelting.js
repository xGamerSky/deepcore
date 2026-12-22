/**
 * Schmelzofen-Rezepte und Auswahl (gemeinsam für Host-Simulation und Anzeige).
 */
import { BARS, ALLOYS, RESOURCES, resourceName } from '../world/BlockRegistry.js';
import { MACHINES } from './MachineRegistry.js';

export const RECIPES = BARS;
export const RECIPE_BY_KEY = Object.fromEntries([...BARS, ...ALLOYS].map((b) => [b.key, b]));
/** Rezepte eines Ofentyps (Schmelzofen: Barren, Legierungswerk: Legierungen) */
export const recipesFor = (type) => (MACHINES[type]?.recipes === 'alloy' ? ALLOYS : BARS);
/** Was darf in die Slots dieses Ofentyps? */
const ING = new Map();
export function ingredientsFor(type) {
  if (!ING.has(type)) ING.set(type, new Set(recipesFor(type).flatMap((r) => Object.keys(r.in))));
  return ING.get(type);
}

const hasAll = (storage, need) => Object.entries(need).every(([k, n]) => (storage[k] || 0) >= n);

/** Mehrwert eines Rezepts (Barrenwert − Wert der Zutaten) */
export function recipeGain(r) {
  const inV = Object.entries(r.in).reduce((s, [k, n]) => s + (RESOURCES[k]?.value || 0) * n, 0);
  return RESOURCES[r.key].value * r.out - inV;
}

/**
 * Nächstes Rezept für einen Ofen. choice = 'auto' oder Barren-Schlüssel.
 * @returns {{recipe?:object, reason?:string}}
 */
export function pickRecipe(choice, storage, list = RECIPES) {
  if (choice && choice !== 'auto') {
    const r = list.includes(RECIPE_BY_KEY[choice]) && RECIPE_BY_KEY[choice];
    if (!r) return { reason: 'Unbekanntes Rezept' };
    if (hasAll(storage, r.in)) return { recipe: r };
    const miss = Object.entries(r.in)
      .filter(([k, n]) => (storage[k] || 0) < n)
      .map(([k, n]) => `${n - (storage[k] || 0)}× ${resourceName(k)}`);
    return { reason: `In den Slots fehlt: ${miss.join(', ')}` };
  }
  let best = null;
  for (const r of list) if (hasAll(storage, r.in) && (!best || recipeGain(r) > recipeGain(best))) best = r;
  if (best) return { recipe: best };
  if (list === RECIPES && !(storage.coal > 0)) return { reason: 'Keine Kohle in den Slots' };
  return { reason: list === RECIPES ? 'Keine passenden Erze in den Slots' : 'Keine passenden Erze oder Barren in den Slots' };
}
