/**
 * Stufenplan des Abenteuermodus: Hier steht, wie lange ein Held für jedes Level braucht. Die nötige Erfahrung folgt daraus.
 *
 * So kommt neuer Inhalt dazu:
 *  1. MAX_LEVEL erhöhen und PLAN um eine Zeile ergänzen, zum Beispiel [99, 54]. Die Regionen (Regions.js) wachsen von selbst
 *     nach außen mit, je Ring vier Level.
 *  2. Neue Monster in Rules.js (MOBS) mit from: ab diesem Level, neue Dungeons in world/Dungeons.js oder world/DeepDungeons.js.
 *  3. node --test tests/adventure-leveling.test.mjs spielt den ganzen Weg nach und meldet, wenn Plan und Wirklichkeit auseinanderlaufen.
 */
export const MAX_LEVEL = 80;

/** [Level, Minuten bis zum nächsten Level], dazwischen gleichmäßig. Bis Level 60 sind das zusammen rund 20 Stunden, bis Level 80 rund 33 */
export const PLAN = [
  [1, 1.5],
  [5, 4],
  [10, 8],
  [23, 16],
  [44, 29],
  [59, 36],
  [79, 45],
];

/** So lange dauert es von diesem Level zum nächsten (min) */
export function minutesFor(level) {
  const i = PLAN.findIndex(([l]) => l >= level);
  if (i < 0) return PLAN.at(-1)[1];
  if (!i) return PLAN[0][1];
  const [a, x] = PLAN[i - 1],
    [b, y] = PLAN[i];
  return x + ((y - x) * (level - a)) / (b - a);
}
/** So lange dauert es vom Anfang bis zu diesem Level (Stunden) */
export function hoursTo(level) {
  let sum = 0;
  for (let l = 1; l < level; l++) sum += minutesFor(l);
  return sum / 60;
}

/** Erfahrung für einen gewöhnlichen Gegner dieses Levels */
export const xpOf = (level) => 4 + level * 4.5;
/**
 * Was ein Held in einer Stunde verdient, gerechnet in gewöhnlichen Gegnern seines Levels. Wege, Endgegner und der Lohn
 * von Aufträgen sind eingerechnet (nachgespielt in tests/adventure-leveling.test.mjs).
 */
const perHour = (level) => 400 + level * 8;
/** Erfahrung bis zum nächsten Level */
export const xpFor = (level) => Math.round((xpOf(level) * perHour(level) * minutesFor(level)) / 60);
/** Grundwert für den Lohn von Aufträgen, Burgen und Fundstellen */
export const xpPay = (level) => Math.round(xpOf(level) * (5 + level * 0.6));

/** Mehr als so viele Level über dem Helden bringt ein Gegner nichts zusätzlich: Sonst steigt man auf, indem man weit draußen aus der Ferne schießt */
export const LEAD = 5;
/** Wie viel ein Gegner diesem Helden wert ist: stärkere etwas mehr, viel schwächere kaum noch etwas */
export function worth(level, heroLevel) {
  const diff = Math.min(LEAD, level - heroLevel);
  return xpOf(heroLevel + diff) * (diff >= 0 ? 1 + diff * 0.1 : Math.max(0.05, 1 + diff * 0.16));
}

/** So viel mehr Material braucht der Schmied: Wer länger für ein Level braucht, sammelt auch mehr und wäre sonst viel zu früh göttlich ausgerüstet */
export const smithing = (level) => 1 + level / 10;
