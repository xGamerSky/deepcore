/**
 * Schmelzofen-Rezepte und Auswahl (gemeinsam für Host-Simulation und Anzeige).
 */
import { BARS, RESOURCES, resourceName } from '../world/BlockRegistry.js';

export const RECIPES = BARS;
export const RECIPE_BY_KEY = Object.fromEntries(BARS.map((b) => [b.key, b]));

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
export function pickRecipe(choice, storage) {
  if (choice && choice !== 'auto') {
    const r = RECIPE_BY_KEY[choice];
    if (!r) return { reason: 'Unbekanntes Rezept' };
    if (hasAll(storage, r.in)) return { recipe: r };
    const miss = Object.entries(r.in)
      .filter(([k, n]) => (storage[k] || 0) < n)
      .map(([k, n]) => `${n - (storage[k] || 0)}× ${resourceName(k)}`);
    return { reason: `In den Slots fehlt: ${miss.join(', ')}` };
  }
  let best = null;
  for (const r of RECIPES) if (hasAll(storage, r.in) && (!best || recipeGain(r) > recipeGain(best))) best = r;
  if (best) return { recipe: best };
  if (!(storage.coal > 0)) return { reason: 'Keine Kohle in den Slots' };
  return { reason: 'Keine passenden Erze in den Slots' };
}
