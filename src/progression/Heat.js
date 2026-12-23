/**
 * Hitze in großer Tiefe (Terra ab 10.000 m).
 * Es gibt kein Lebenssystem – Hitze bremst deshalb das Abbauen.
 * Kühlanzug schützt bis 20.500 m, Kühlanzug II bis zum Kern.
 */
import { bonus } from './Research.js';

export const HEAT_START = 10000;
export const SUIT_LIMIT = 20500;

/**
 * Klima der Planeten: Ohne die passende Ausrüstung baut man dort nur mit halber Kraft ab.
 * (Zusätzlich zur Hitze in großer Tiefe.)
 */
export const CLIMATE = {
  ignis: { gear: 'ashmask', icon: '🌋', label: 'Asche & Schwefeldampf' },
  glacius: { gear: 'thermosuit', icon: '❄', label: 'Eiseskälte' },
  nexaris: { gear: 'sporefilter', icon: '🍄', label: 'Giftige Sporen' },
};
export const CLIMATE_FACTOR = 0.5;
export const climateFactor = (planet, gear) => (CLIMATE[planet] && !gear?.[CLIMATE[planet].gear] ? CLIMATE_FACTOR : 1);

/** Gesteinstemperatur in °C (ca. 25 °C pro Kilometer) */
export function rockTemp(depth) {
  return Math.round(15 + Math.max(0, depth) * 0.025);
}

/** Bis zu welcher Tiefe schützt die Ausrüstung? */
export function heatLimit(gear) {
  if (gear?.coolsuit2) return Infinity;
  if (gear?.coolsuit) return SUIT_LIMIT;
  return HEAT_START;
}

/** Abbau-Faktor 0,2–1: je 4.000 m über der Schutzgrenze bis auf 20 % (Forschung „Wärmetauscher“ halbiert) */
export function heatFactor(depth, gear) {
  const over = depth - heatLimit(gear);
  if (over <= 0) return 1;
  return Math.max(0.2, 1 - (over / 4000) * (1 - bonus('heat')));
}
