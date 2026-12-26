/** Kochen am Lagerfeuer und Edelsteine für Waffen: reine Daten und Rechnung für Host, Anzeige und Tests. */
import { RESTED } from './Home.js';

// ------------------------------------------------------------------ Kochen

/** so nah muss man am Feuer stehen (m); wer als Mitspieler im Umkreis SHARE sitzt, isst mit */
export const FIRE_REACH = 3.2,
  FIRE_SHARE = 7;

/**
 * Gerichte und Tränke. need: Zutaten, add: Bonus in Prozent (hp Leben, dmg Schaden, stam Ausdauer je Sekunde, xp Erfahrung,
 * heal Leben je Sekunde), time: so lange wirkt es (s). Es wirkt immer nur das zuletzt gegessene Gericht.
 */
export const MEALS = {
  potion: { name: 'Heiltrank', icon: '🧪', need: { herb: 2, berry: 1 }, potion: 1, text: 'Kommt in den Beutel' },
  apples: { name: 'Bratäpfel', icon: '🍎', need: { apple: 3, berry: 1 }, add: { heal: 0.5 }, time: 480, text: 'Heilt jede Sekunde 0,5 % deines Lebens, auch im Kampf', color: '#ff8f6b' },
  cake: { name: 'Beerenkuchen', icon: '🥧', need: { berry: 3, apple: 1 }, add: { stam: 40 }, time: 600, text: 'Ausdauer kommt 40 % schneller zurück', color: '#9db4ff' },
  stew: { name: 'Pilzeintopf', icon: '🍲', need: { shroom: 3, herb: 1 }, add: { hp: 15 }, time: 600, text: '+15 % Leben', color: '#7ee08a' },
  roast: { name: 'Jägerbraten', icon: '🍖', need: { meat: 2, herb: 1 }, add: { dmg: 10 }, time: 600, text: '+10 % Schaden', color: '#ffb36b' },
  feast: { name: 'Festmahl', icon: '🍽️', need: { meat: 3, apple: 2, shroom: 2, herb: 1 }, add: { hp: 10, dmg: 8, stam: 20, xp: 10 }, time: 900, text: '+10 % Leben, +8 % Schaden, +20 % Ausdauer, +10 % Erfahrung', color: '#ffd76b' },
};
export const canCook = (food, k) => Object.entries(MEALS[k].need).every(([f, n]) => (food[f] || 0) >= n);
/** Wirkung des Gerichts, das ein Held im Magen hat, und des Segens, der auf ihm liegt, und einer guten Nacht */
export function mealAdd(h) {
  const a = (h.meal?.left > 0 && MEALS[h.meal.k]?.add) || {},
    more = [h.bless?.left > 0 && BLESSINGS[h.bless.k]?.add, h.rest?.left > 0 && RESTED.rest.add].filter(Boolean);
  if (!more.length) return a;
  const out = { ...a };
  for (const b of more) for (const k of Object.keys(b)) out[k] = (out[k] || 0) + b[k];
  return out;
}
/** gespeichertes Gericht prüfen */
export const loadMeal = (m) => (m && Object.hasOwn(MEALS, m.k) && MEALS[m.k].add && m.left > 0 ? { k: m.k, left: Math.min(m.left, MEALS[m.k].time) } : null);

// ------------------------------------------------------------------ Edelsteine

/** Stufe 1 bis 3 einer Waffe; Stufe n kostet n Steine */
export const GEM_MAX = 3;
/** by: Wert je Stufe in Prozent. fire: Chance auf Brand, ice: Tempoverlust, blood: Schaden, der als Leben zurückkommt */
export const GEMS = {
  fire: { name: 'Feuerrubin', color: '#ff6a3d', by: [25, 35, 45], text: (n) => `${n} % Chance, Gegner in Brand zu setzen` },
  ice: { name: 'Frostsaphir', color: '#7fd4ff', by: [25, 35, 45], text: (n) => `Getroffene Gegner sind ${n} % langsamer` },
  blood: { name: 'Blutstein', color: '#ff4a6e', by: [3, 5, 7], text: (n) => `${n} % deines Schadens heilen dich` },
};
/** Brand durch den Feuerrubin: Anteil des Treffers je Sekunde, Sekunden */
export const GEM_BURN = { dmg: 0.2, n: 3 };
/** Kälte: Dauer (s); Endgegner spüren nur die Hälfte */
export const GEM_COLD = 2.5;
/** ein Treffer heilt höchstens diesen Anteil des Lebens */
export const GEM_LEECH = 0.03;
export const gemText = (g) => GEMS[g.k].text(GEMS[g.k].by[g.n - 1]);
export const gemPower = (it, k) => (it?.g && it.g.k === k ? GEMS[k].by[it.g.n - 1] / 100 : 0);
/** Steine, die in einer Waffe stecken */
export const gemsIn = (it) => (it?.g ? (it.g.n * (it.g.n + 1)) / 2 : 0);
/** nächste Stufe einer Waffe: { n: Stufe, gems, gold } oder null, wenn sie fertig ist */
export function gemCost(it) {
  const n = (it.g?.n || 0) + 1;
  return n > GEM_MAX ? null : { n, gems: n, gold: (30 + it.l * 10) * n };
}
/** Herauslösen: Alle Steine kommen zurück */
export const gemOutCost = (it) => (15 + it.l * 4) * (it.g?.n || 0);
export const goodGem = (it) => it.g === undefined || (it.s === 'weapon' && !!it.g && Object.hasOwn(GEMS, it.g.k) && Number.isInteger(it.g.n) && it.g.n >= 1 && it.g.n <= GEM_MAX);
/** Anführer lassen öfter einen Stein fallen, in Dungeontruhen liegt immer einer */
export const GEM_DROP = 0.22;
export const rollGem = (rnd) => Object.keys(GEMS)[Math.floor(rnd() * 3) % 3];

/** So lange bleibt eine geleerte Geheimkammer leer (ms) */
export const BACK = 15 * 60 * 1000;

// ------------------------------------------------------------------ Kleine Entdeckungen

/** Segen eines Schreins: wirkt neben dem Essen. add wie bei MEALS, color: Farbe des Kristalls */
export const BLESSINGS = {
  might: { name: 'Segen der Kraft', place: 'Schrein der Kraft', icon: '🔥', add: { dmg: 12 }, text: '+12 % Schaden', color: '#ffb347' },
  life: { name: 'Segen des Lebens', place: 'Schrein des Lebens', icon: '💗', add: { hp: 12, heal: 0.3 }, text: '+12 % Leben, das sich langsam heilt', color: '#ff7ab8' },
  wind: { name: 'Segen des Windes', place: 'Schrein des Windes', icon: '🍃', add: { stam: 60 }, text: 'Ausdauer kommt 60 % schneller zurück', color: '#4fe6d4' },
  wisdom: { name: 'Segen der Weisheit', place: 'Schrein der Weisheit', icon: '✨', add: { xp: 20 }, text: '+20 % Erfahrung', color: '#b48bff' },
};
/** So lange wirkt ein Segen (s), so lange ruht der Schrein danach für diesen Helden (ms) */
export const BLESS_TIME = 480;
export const SHRINE_REST = 20 * 60 * 1000;
/** Monsterlager und Überfälle gibt es nach dieser Zeit erneut (ms) */
export const SPOT_BACK = 25 * 60 * 1000;
export const loadBless = (b) => (b && Object.hasOwn(BLESSINGS, b.k) && b.left > 0 ? { k: b.k, left: Math.min(b.left, BLESS_TIME) } : null);
