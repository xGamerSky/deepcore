/**
 * Raumfahrt (seit 0.10): Rakete auf der Startrampe in drei Etappen bauen, tanken, einsteigen, starten.
 *
 * Daten an der Rampe (Maschine, kind 'rocket'):
 *  - stage   0 = leere Rampe … 3 = Rakete fertig (Landeplatz: 3, sobald eine Rakete darauf steht)
 *  - fuel    Treibstoff im Tank (FUEL_CAP = Hin- und Rückflug)
 *  - seats   Spieler-IDs in der Kapsel (max. SEATS)
 *  - dest    Zielplanet
 *  - launchAt  Startzeit (Date.now()), solange der Countdown läuft
 */
export const ROCKET_STAGES = [
  { key: 'engine', name: 'Triebwerk', icon: 'rocket_engine', cost: { credits: 40000, iron_bar: 20, copper_bar: 15 } },
  { key: 'tank', name: 'Treibstofftank', icon: 'rocket_tank', cost: { credits: 40000, iron_bar: 15, tin_bar: 10 } },
  { key: 'capsule', name: 'Kapsel', icon: 'rocket_capsule', cost: { credits: 50000, gold_bar: 5, glass: 10 } },
];
/** volle Tankfüllung = Hin- und Rückflug */
export const FUEL_CAP = 20;
export const FUEL_TRIP = FUEL_CAP / 2;
export const SEATS = 4;
/** Countdown und Steigflug (Sekunden) */
export const COUNTDOWN = 10;
export const ASCENT = 5;

export const rocketReady = (m) => (m?.stage || 0) >= ROCKET_STAGES.length;

/** Sitzplatz i in der Kapsel (relativ zur Mitte der Rampe, Füße) */
export function seatOffset(i) {
  const a = (i / SEATS) * Math.PI * 2 + Math.PI / 4;
  return [Math.cos(a) * 0.45, 6.1, Math.sin(a) * 0.45];
}

/** Höhe der Rakete über der Rampe während des Starts (m), aus der Startzeit */
/** Startzeit in der Uhr dieses Rechners (launchLocal gleicht eine abweichende Uhr des Hosts aus) */
const launchTime = (m) => (m?.launchAt ? m.launchLocal || m.launchAt : 0);
export function rocketLift(m, now = Date.now()) {
  if (!launchTime(m)) return 0;
  const t = (now - launchTime(m)) / 1000;
  return t > 0 ? 2.2 * t * t : 0;
}
/** Sekunden bis zum Start (negativ = gestartet), null ohne Countdown */
export const countdownLeft = (m, now = Date.now()) => (launchTime(m) ? (launchTime(m) - now) / 1000 : null);
