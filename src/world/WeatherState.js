/**
 * Wetter-Zustand (ohne Grafik, auf Host und Mitspielern gleich):
 * Der Host würfelt das Wetter und verteilt nur die Art (z. B. 'clear', 'rain', 'fog').
 * Gespeichert in meta.weather = { k, t } (t = Restdauer in Sekunden).
 *
 * Seit 0.9 hat jeder Planet eigenes Wetter (Nebel, Sturm, Hitzewelle, Aschesturm, Polarlicht,
 * Xeno-Sturm) und der Wind ist eine eigene, schwankende Größe in m/s. Er hängt nur von der
 * Wetterart und der gemeinsamen Spielzeit ab – Host und Mitspieler rechnen ihn gleich.
 */

/**
 * cloud/rain: 0..1 · wind: mittlere Windstärke (m/s) · fog: Nebel 0..1
 * gale: Sturm (Sand-/Schneesturm je nach Biom) · heat: Hitzeflimmern · aurora: Polarlicht nachts
 * planet: Wetter nur auf diesem Planeten
 */
export const WEATHERS = {
  clear: { key: 'clear', name: 'Klar', icon: '', cloud: 0, rain: 0, wind: 6 },
  cloudy: { key: 'cloudy', name: 'Bewölkt', icon: '☁', cloud: 0.55, rain: 0, wind: 8 },
  rain: { key: 'rain', name: 'Regen', icon: '🌧', snowIcon: '🌨', cloud: 0.85, rain: 0.65, wind: 9 },
  storm: { key: 'storm', name: 'Gewitter', icon: '⛈', snowIcon: '🌨', cloud: 1, rain: 1, wind: 14, thunder: true },
  fog: { key: 'fog', name: 'Nebel', icon: '🌫', cloud: 0.45, rain: 0, wind: 1.5, fog: 1 },
  gale: { key: 'gale', name: 'Sturm', icon: '💨', cloud: 0.7, rain: 0.25, wind: 19, gale: true },
  heat: { key: 'heat', name: 'Hitzewelle', icon: '🌡', cloud: 0, rain: 0, wind: 2.5, heat: true },
  ashstorm: { key: 'ashstorm', name: 'Aschesturm', icon: '🌋', cloud: 0.95, rain: 1, wind: 16, fog: 0.8, gale: true, planet: 'ignis' },
  aurora: { key: 'aurora', name: 'Polarlicht', icon: '✨', cloud: 0, rain: 0, wind: 4, aurora: true, planet: 'glacius' },
  xenostorm: { key: 'xenostorm', name: 'Xeno-Sturm', icon: '🌀', cloud: 1, rain: 0.9, wind: 15, thunder: true, xeno: true, planet: 'nexaris' },
};

/** Übergänge je Planet: von → [[nach, Gewicht], …] */
const NEXT = {
  terra: {
    clear: [['clear', 3], ['cloudy', 4], ['rain', 1], ['fog', 1], ['heat', 1]],
    cloudy: [['clear', 4], ['cloudy', 1], ['rain', 4], ['storm', 1], ['fog', 1], ['gale', 1]],
    rain: [['cloudy', 4], ['rain', 2], ['storm', 2], ['clear', 1], ['fog', 1]],
    storm: [['rain', 5], ['cloudy', 2], ['gale', 1]],
    fog: [['clear', 3], ['cloudy', 2]],
    gale: [['cloudy', 3], ['rain', 1], ['clear', 1]],
    heat: [['clear', 3], ['cloudy', 1], ['storm', 1]],
  },
  ignis: {
    clear: [['clear', 2], ['cloudy', 3], ['heat', 2], ['gale', 1]],
    cloudy: [['clear', 3], ['rain', 3], ['ashstorm', 2], ['gale', 1]],
    rain: [['cloudy', 3], ['ashstorm', 2], ['clear', 1]],
    ashstorm: [['rain', 3], ['cloudy', 2]],
    heat: [['clear', 3], ['cloudy', 1]],
    gale: [['cloudy', 2], ['clear', 1]],
  },
  glacius: {
    clear: [['clear', 2], ['cloudy', 3], ['aurora', 2], ['fog', 1]],
    cloudy: [['clear', 3], ['rain', 3], ['storm', 1], ['gale', 1], ['fog', 1]],
    rain: [['cloudy', 3], ['rain', 1], ['storm', 2], ['gale', 1]],
    storm: [['rain', 3], ['gale', 2], ['cloudy', 1]],
    gale: [['cloudy', 3], ['rain', 1]],
    aurora: [['clear', 3], ['cloudy', 1]],
    fog: [['clear', 2], ['cloudy', 2]],
  },
  nexaris: {
    clear: [['clear', 3], ['cloudy', 3], ['fog', 2]],
    cloudy: [['clear', 3], ['rain', 3], ['xenostorm', 2], ['fog', 1]],
    rain: [['cloudy', 3], ['rain', 1], ['xenostorm', 2]],
    xenostorm: [['rain', 3], ['cloudy', 2]],
    fog: [['clear', 2], ['cloudy', 2]],
  },
  vorago: {
    clear: [['clear', 3], ['cloudy', 3], ['fog', 2]],
    cloudy: [['clear', 3], ['rain', 2], ['fog', 2], ['gale', 1]],
    rain: [['cloudy', 3], ['rain', 1], ['storm', 1]],
    storm: [['rain', 3], ['cloudy', 1]],
    gale: [['cloudy', 3], ['clear', 1]],
    fog: [['clear', 2], ['cloudy', 2]],
  },
};
const DUR = {
  clear: [420, 960],
  cloudy: [270, 600],
  rain: [200, 480],
  storm: [130, 280],
  fog: [200, 460],
  gale: [130, 300],
  heat: [200, 420],
  ashstorm: [90, 200],
  aurora: [240, 480],
  xenostorm: [80, 180],
};

let current = 'clear';

export function setWeatherKind(k) {
  current = WEATHERS[k] ? k : 'clear';
}
export const weatherKind = () => current;
export const weatherDef = () => WEATHERS[current];

export function weatherDuration(k, rand = Math.random) {
  const [a, b] = DUR[k] || DUR.clear;
  return a + rand() * (b - a);
}

/** Nächste Wetterart auf einem Planeten (unbekannte/fremde Art -> wieder bei 'clear' anfangen) */
export function nextWeather(k, rand = Math.random, planet = 'terra') {
  const table = NEXT[planet] || NEXT.terra;
  const opts = table[k] || table.clear;
  let r = rand() * opts.reduce((s, o) => s + o[1], 0);
  for (const [n, w] of opts) if ((r -= w) <= 0) return n;
  return opts[0][0];
}

// ------------------------------------------------------------------ Wind

/** Ab dieser Windstärke drehen sich Windräder; bei NOMINAL liefern sie ihre Nennleistung */
export const WIND_CUT_IN = 2.5;
const WIND_NOMINAL = 6;
const wind = { v: 6, base: 6, dir: 0.6 };

/** Glatte Schwankung 0..1 aus Sinuswellen (gleich auf allen Rechnern bei gleicher Zeit) */
function wave(t, a, b, c) {
  const v = Math.sin(t / a + 1.3) * 0.5 + Math.sin(t / b + 4.1) * 0.3 + Math.sin(t / c + 2.2) * 0.2;
  return 0.5 + 0.5 * v;
}

/**
 * Wind weiterrechnen. t = Spielzeit in Sekunden (Tag * Tageslänge + Uhrzeit).
 * Ruhige Phasen (Flaute) entstehen durch die langsame Welle, Böen durch die schnelle.
 */
export function updateWind(dt, t) {
  const def = WEATHERS[current];
  wind.base += (def.wind - wind.base) * Math.min(1, dt / 25);
  const slow = wave(t, 97, 41, 23); // Minuten-Takt: Flaute bis kräftig
  const gust = wave(t, 3.1, 1.7, 0.9); // Böen
  const v = wind.base * (0.2 + 1.2 * slow) * (0.85 + 0.3 * gust);
  wind.v = Math.max(0, v);
  wind.dir = (t / 900 + Math.sin(t / 310) * 0.6) % (Math.PI * 2);
}

/** Windstärke in m/s */
export const windSpeed = () => wind.v;
/** Windrichtung (Bogenmaß, 0 = nach +x) */
export const windDir = () => wind.dir;

// ------------------------------------------------------------------ Sonne

let daylight = 1;
/** Tageslicht 0 (Nacht) … 1 (Tag), vom Tageszyklus gesetzt */
export const setDaylight = (l) => (daylight = Math.max(0, Math.min(1, l)));
/** Solaranlagen: Tageslicht, gemindert durch Wolken (bis −70 %), Nebel und Niederschlag */
export function solarFactor() {
  const d = WEATHERS[current];
  return daylight * (1 - 0.7 * d.cloud) * (1 - 0.5 * (d.fog || 0)) * (1 - 0.2 * d.rain) * (d.heat ? 1.15 : 1);
}

/** Windräder: 0 bei Flaute, 1 bei 6 m/s, höchstens 2 */
export function windFactor() {
  const v = wind.v;
  if (v < WIND_CUT_IN) return 0;
  return Math.min(2, v / WIND_NOMINAL);
}
