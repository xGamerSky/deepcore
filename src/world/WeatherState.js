/**
 * Wetter-Zustand (ohne Grafik, auf Host und Mitspielern gleich):
 * Der Host würfelt das Wetter und verteilt nur die Art ('clear' | 'cloudy' | 'rain' | 'storm').
 * Gespeichert in meta.weather = { k, t } (t = Restdauer in Sekunden).
 */

export const WEATHERS = {
  clear: { key: 'clear', name: 'Klar', icon: '', cloud: 0, rain: 0, wind: 1 },
  cloudy: { key: 'cloudy', name: 'Bewölkt', icon: '☁', cloud: 0.55, rain: 0, wind: 1.15 },
  rain: { key: 'rain', name: 'Regen', icon: '🌧', snowIcon: '🌨', cloud: 0.85, rain: 0.65, wind: 1.3 },
  storm: { key: 'storm', name: 'Gewitter', icon: '⛈', snowIcon: '🌨', cloud: 1, rain: 1, wind: 1.7, thunder: true },
};

/** Übergänge: von → [[nach, Gewicht], …] und Dauer in Sekunden */
const NEXT = {
  clear: [['clear', 3], ['cloudy', 4], ['rain', 1]],
  cloudy: [['clear', 4], ['cloudy', 1], ['rain', 4], ['storm', 1]],
  rain: [['cloudy', 4], ['rain', 2], ['storm', 2], ['clear', 1]],
  storm: [['rain', 5], ['cloudy', 2]],
};
const DUR = { clear: [240, 600], cloudy: [150, 360], rain: [120, 300], storm: [80, 180] };

let current = 'clear';

export function setWeatherKind(k) {
  current = WEATHERS[k] ? k : 'clear';
}
export const weatherKind = () => current;
export const weatherDef = () => WEATHERS[current];
/** Windräder liefern bei Wind mehr Strom */
export const windFactor = () => WEATHERS[current].wind;

export function weatherDuration(k, rand = Math.random) {
  const [a, b] = DUR[k] || DUR.clear;
  return a + rand() * (b - a);
}

export function nextWeather(k, rand = Math.random) {
  const opts = NEXT[k] || NEXT.clear;
  let r = rand() * opts.reduce((s, o) => s + o[1], 0);
  for (const [n, w] of opts) if ((r -= w) <= 0) return n;
  return opts[0][0];
}
