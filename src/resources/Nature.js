/**
 * Natur (seit 0.11): Fische zum Angeln, Feldfrüchte zum Anbauen und was Tiere gerne fressen.
 * Reine Daten und Regeln – Client (Fishing.js, Taming.js) und Host benutzen dieselben.
 */

/** Fang je Planet: [Gegenstand, Gewicht]. Der Goldfisch ist überall selten. */
export const CATCH = {
  terra: [['trout', 52], ['carp', 34], ['tropicalfish', 12], ['goldfish', 2]],
  ignis: [['magmafish', 98], ['goldfish', 2]],
  glacius: [['icefish', 98], ['goldfish', 2]],
  nexaris: [['glowfish', 98], ['goldfish', 2]],
  vorago: [['lanternfish', 60], ['crystalfish', 36], ['goldfish', 4]],
};
/** In den Seen der Tiefe beißt etwas ganz anderes (ab DEEP_LAKE m) */
export const DEEP_LAKE = 2400;
export const DEEP_CATCH = [['cavefish', 56], ['lanternfish', 31], ['crystalfish', 12], ['goldfish', 1]];
export const FISH_KEYS = ['trout', 'carp', 'tropicalfish', 'magmafish', 'icefish', 'glowfish', 'cavefish', 'lanternfish', 'crystalfish', 'goldfish'];
/** Reichweite der Angel (m) und Zeit zum Anschlagen, wenn einer beißt (s) */
export const ROD_RANGE = 14;
export const BITE_S = 1.6;
/** Wartezeit bis zum Biss (s) */
export const biteWait = (rand = Math.random) => 3 + rand() * 9;

export function rollCatch(planet, rand = Math.random, depth = 0) {
  const list = depth > DEEP_LAKE && planet !== 'ignis' ? DEEP_CATCH : CATCH[planet] || CATCH.terra;
  let r = rand() * list.reduce((s, c) => s + c[1], 0);
  for (const [k, w] of list) if ((r -= w) <= 0) return k;
  return list[0][0];
}

/** Feldfrüchte: Saat, Ernte [von, bis] und Wachstumsstufen (0 … STAGES − 1) */
export const STAGES = 4;
export const CROPS = {
  wheat: { name: 'Weizen', seed: 'seed_wheat', yield: [2, 4] },
  carrot: { name: 'Karotten', seed: 'seed_carrot', yield: [2, 4] },
  pumpkin: { name: 'Kürbis', seed: 'seed_pumpkin', yield: [1, 2] },
};
/** Chance je Wachstumsschritt (alle 10 s): trocken bzw. mit Wasser im Umkreis von 4 Blöcken */
export const GROW_DRY = 1 / 18,
  GROW_WET = 1 / 9,
  WATER_REACH = 4;

/** Ernte: reif = Frucht und 1–2 Saat, unreif = nur die Saat zurück */
export function harvest(crop, stage, rand = Math.random) {
  const c = CROPS[crop];
  if (stage < STAGES - 1) return { [c.seed]: 1 };
  const [a, b] = c.yield;
  return { [crop]: a + Math.floor(rand() * (b - a + 1)), [c.seed]: 1 + (rand() < 0.4 ? 1 : 0) };
}

/** Futter: was Pflanzenfresser und was Fleischfresser mögen (Tierfutter mögen alle) */
export const PLANT_FOOD = ['wheat', 'carrot', 'pumpkin'];
export const FOODS = ['feed', ...PLANT_FOOD, ...FISH_KEYS.filter((k) => k !== 'goldfish')];
const MEAT_EATERS = new Set(['fox', 'wolf', 'bear', 'penguin', 'crocodile', 'yeti', 'ice_yeti', 'frostfox', 'iceseal', 'seal']);
export const eats = (species, food) => food === 'feed' || (MEAT_EATERS.has(species) ? !PLANT_FOOD.includes(food) : PLANT_FOOD.includes(food));
/** Passendes Futter aus dem Rucksack (Tierfutter zuletzt) */
export const foodFor = (species, inv) => [...FOODS.slice(1), 'feed'].find((k) => inv?.[k] > 0 && eats(species, k)) || null;
/** Wie oft gefüttert werden muss, bis ein Tier zahm ist: kleine schneller als große */
export const feedsNeeded = (radius) => Math.max(2, Math.min(6, Math.round(1 + radius * 4)));
