/**
 * Schmelzofen-Rezepte und Auswahl (gemeinsam für Host-Simulation und Anzeige).
 */
import { BARS, ALLOYS, SAWS, MASONRY, FUELS, ASSEMBLY, GROUPS, RESOURCES, resourceName } from '../world/BlockRegistry.js';
import { MACHINES } from './MachineRegistry.js';

export const RECIPES = BARS;
export const RECIPE_BY_KEY = Object.fromEntries([...BARS, ...ALLOYS, ...SAWS, ...MASONRY, ...FUELS, ...ASSEMBLY].map((b) => [b.key, b]));
const LISTS = { alloy: ALLOYS, saw: SAWS, mason: MASONRY, fuel: FUELS, assembly: ASSEMBLY };
/** Rezepte eines Maschinentyps (Schmelzofen: Barren + Glas, Legierungsofen: Legierungen, Kreissäge: Bretter, Steinmetz: Ziegel) */
export const recipesFor = (type) => LISTS[MACHINES[type]?.recipes] || BARS;
/** Schlüssel einer Zutat: Gruppe (z. B. „@wood_light“) oder ein einzelner Rohstoff */
export const groupKeys = (k) => GROUPS[k]?.keys || [k];
/** Menge einer Zutat in den Slots (Gruppen zusammengezählt) */
export const haveOf = (slots, k) => groupKeys(k).reduce((s, x) => s + (slots[x] || 0), 0);
/** n Stück einer Zutat aus den Slots nehmen (bei Gruppen der Reihe nach) */
export function takeFrom(slots, k, n) {
  for (const x of groupKeys(k)) {
    const t = Math.min(n, slots[x] || 0);
    if (!t) continue;
    slots[x] -= t;
    if (slots[x] <= 0) delete slots[x];
    n -= t;
    if (!n) break;
  }
}
/** Was darf in die Slots dieses Maschinentyps? */
const ING = new Map();
export function ingredientsFor(type) {
  if (!ING.has(type)) ING.set(type, new Set(recipesFor(type).flatMap((r) => Object.keys(r.in).flatMap(groupKeys))));
  return ING.get(type);
}

const hasAll = (storage, need) => Object.entries(need).every(([k, n]) => haveOf(storage, k) >= n);

/** Wert einer Zutat (Gruppe: billigste Holzart) */
const valueOf = (k) => Math.min(...groupKeys(k).map((x) => RESOURCES[x]?.value || 0));
/** Rohstoff für eine Zutat, wenn nicht mehr bekannt ist, welcher drin war (Gruppe: der billigste) */
export const cheapestOf = (k) => groupKeys(k).reduce((a, b) => ((RESOURCES[b]?.value || 0) < (RESOURCES[a]?.value || 0) ? b : a));
/** Mehrwert eines Rezepts (Barrenwert − Wert der Zutaten) */
export function recipeGain(r) {
  const inV = Object.entries(r.in).reduce((s, [k, n]) => s + valueOf(k) * n, 0);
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
      .filter(([k, n]) => haveOf(storage, k) < n)
      .map(([k, n]) => `${n - haveOf(storage, k)}× ${resourceName(k)}`);
    return { reason: `In den Slots fehlt: ${miss.join(', ')}` };
  }
  let best = null;
  for (const r of list) if (hasAll(storage, r.in) && (!best || recipeGain(r) > recipeGain(best))) best = r;
  if (best) return { recipe: best };
  if ((list === RECIPES || list === FUELS) && !(storage.coal > 0)) return { reason: 'Keine Kohle in den Slots' };
  if (list === SAWS) return { reason: 'Kein Holz in den Slots' };
  if (list === MASONRY) return { reason: 'Kein Gestein, Kalkstein oder Granit in den Slots' };
  if (list === ASSEMBLY) return { reason: 'Keine passenden Barren oder Bauteile in den Slots' };
  return { reason: list === RECIPES ? 'Keine passenden Erze in den Slots' : 'Keine passenden Erze oder Barren in den Slots' };
}
