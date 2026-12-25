/** Zustand der Raketenkabine für Anzeigen, Lampen und Licht (CabinModel.js) – reine Rechnung, ohne Grafik */
import { FUEL_CAP } from './Rocket.js';
import { planetByKey } from '../progression/PlanetManager.js';
import { language } from '../core/i18n.js';

export const LOCALE = { de: 'de-DE', en: 'en-US' };

/** Werte für die Anzeigen aus dem Flug: mode/t wie in RocketClient.seat, m = Rampe */
export function cabinState(mode, t, m, { here, dest, total, spaceAt }) {
  const up = mode === 'up' || mode === 'gone',
    fly = t !== null && (up ? t > 0 : t < 5),
    count = up && t !== null && t <= 0 ? Math.max(1, Math.ceil(-t)) : null;
  const to = up && dest && dest !== here ? dest : null;
  const fuel = Math.max(0, Math.min(1, (m?.fuel ?? 0) / FUEL_CAP));
  const phase = !up ? (t !== null && t < 1.4 ? 'entry' : fly ? 'down' : 'landed') : count !== null ? 'count' : !fly ? (fuel < 0.5 ? 'fuel' : 'ready') : t > total - 3 ? 'entry' : t > spaceAt + 1.5 ? 'cruise' : 'climb';
  // glaubwürdige Zahlen: Höhe wächst erst langsam, im Reiseflug zählt der Weg zum Ziel
  let alt = 0,
    speed = 0,
    thrust = 0;
  if (up && fly) {
    alt = 2.2 * t * t * (1 + (t / spaceAt) ** 5 * 60);
    speed = t < spaceAt ? 260 * t * t : 260 * spaceAt ** 2 + (t - spaceAt) * 6200;
    thrust = phase === 'entry' ? 0.55 : phase === 'cruise' ? 0.4 : Math.min(1, 0.7 + t * 0.12);
    if (phase === 'entry') speed *= Math.max(0.3, (total - t) / 3);
  } else if (!up && fly) {
    alt = t < 1.4 ? 9000 * (1.6 - t) : 45 * (1 - t / 5) ** 2;
    speed = 24000 * (1 - t / 5) ** 3;
    thrust = 0.65;
  } else if (count !== null) thrust = count <= 3 ? (4 - count) * 0.2 : 0.05;
  const de = (n) => Math.round(n).toLocaleString(LOCALE[language()]);
  const name = (k) => planetByKey(k).name;
  return {
    phase,
    count,
    to,
    fromName: name(here),
    toName: to ? name(to) : '',
    fromCol: planetByKey(here).color,
    toCol: to ? planetByKey(to).color : '',
    way: up && fly ? Math.max(0, Math.min(1, (t - 1) / (total - 2))) : 0,
    alt: alt > 9999 ? de(alt / 1000) + ' km' : de(alt) + ' m',
    speed: de(speed) + ' km/h',
    eta: up && t !== null ? Math.max(0, Math.ceil(total - t)) + ' s' : '–',
    fuel,
    thrust,
    g: up && fly ? (phase === 'climb' ? 2.4 + thrust : phase === 'cruise' ? 0 : 1.8) : fly ? 1.7 : 1,
    alarm: count !== null || phase === 'entry' || (up && fly && t < 1),
    locked: !!fly,
    dim: count !== null ? 0.62 : fly ? (phase === 'cruise' ? 0.75 : 0.6) : 1,
    shake: up && t !== null && t > -2.5 && t < 2 ? 1 : 0,
  };
}
