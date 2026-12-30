/**
 * Raumfahrt (seit 0.10): Rakete auf der Startrampe in drei Etappen bauen, tanken, einsteigen, starten.
 *
 * Daten an der Rampe (Maschine, kind 'rocket'):
 *  - stage   0 = leere Rampe … 3 = Rakete fertig (Landeplatz: 3, sobald eine Rakete darauf steht)
 *  - fuel    Treibstoff im Tank (FUEL_CAP = Hin- und Rückflug)
 *  - seats   Spieler-IDs an Bord (max. SEATS), bewegen sich frei in der Kabine (Cabin.js)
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
/** Plätze für die ganze Gruppe (GameConfig.net.maxPlayers), je Fenster einer */
export const SEATS = 6;
/** Countdown und Flug (Sekunden): nach ASCENT Sekunden ist die Crew am Ziel */
export const COUNTDOWN = 10;
export const ASCENT = 16;
/** ab hier sieht die Crew durch die Fenster das Weltall statt des Planeten */
export const SPACE_AT = 5.5;
/**
 * Sekunden nach dem Abheben: Die Crew zieht zum Zielplaneten um, während sie draußen nur das All sieht. Der Rest des Flugs
 * gehört dem Aufbau der neuen Landschaft, damit es ohne Ladebildschirm zur Landung geht.
 */
export const TRAVEL_AT = 7;
/** so weit fliegt die Kabine höchstens, bis die Landschaft am Ziel steht: noch im Reiseflug, vor dem Eintritt in die Lufthülle */
export const HOLD_AT = ASCENT - 4.7;
/** Höhe über dem Landeplatz, in der die Landung beginnt */
export const LAND_FROM = 45;
/** Maße der Rakete über der Rampe: Oberkante Triebwerk, Kabinenboden (begehbar), Gesamthöhe */
export const ENGINE_TOP = 4.2;
export const CABIN_FLOOR = 12.6;
export const ROCKET_TOP = 21;
/** Innenraum: Abstand der acht Wände zur Mitte und Raumhöhe */
export const CABIN_R = 3;
export const CABIN_H = 3.3;
/**
 * Maßstab, in dem der Innenraum samt Crew und Kamera in der Rakete steht. Von innen ist davon nichts zu sehen (alles
 * schrumpft gleich), die Kabine darf so geräumiger sein als die Hülle auf der 5×5-Rampe.
 */
export const CABIN_SCALE = 2.25 / CABIN_R;
/** die Rakete auf dem Landeplatz sitzt etwas tiefer */
export const rocketBase = (pad) => (pad === 'landing' ? -0.5 : 0);

export const rocketReady = (m) => (m?.stage || 0) >= ROCKET_STAGES.length;

/** Winkel von Sitz i, jeder schaut durch sein Fenster nach außen: 0–3 an den Eckfenstern, 4 und 5 an den Seitenfenstern */
export const seatAngle = (i) => (i < 4 ? (i / 2 + 1 / 4) * Math.PI : (i - 4) * Math.PI);
export const SEAT_R = 2.05;

/**
 * Startzeit in der Uhr dieses Rechners. launchLocal gleicht eine abweichende Uhr des Hosts aus und gilt nur für den Start,
 * zu dem es gehört (launchFor) – ein alter Wert aus dem Spielstand würde die Rakete Milliarden Meter hoch setzen.
 */
const launchTime = (m) => (m?.launchAt ? (m.launchFor === m.launchAt && m.launchLocal) || m.launchAt : 0);
/** Höhe der Rakete über der Rampe während des Starts (m), aus der Startzeit */
export function rocketLift(m, now = Date.now()) {
  if (!launchTime(m)) return 0;
  const t = (now - launchTime(m)) / 1000;
  return t > 0 ? 2.2 * t * t : 0;
}
/** Sekunden bis zum Start (negativ = gestartet), null ohne Countdown */
export const countdownLeft = (m, now = Date.now()) => (launchTime(m) ? (launchTime(m) - now) / 1000 : null);

// Im All ist immer nur ein Planet zu sehen: Der Startplanet schrumpft zum Punkt und verschwindet, erst danach taucht das Ziel auf.
// k: Sekunden seit Erreichen des Alls. home: Größe des Startplaneten (1 bis 0), dest: Annäherung ans Ziel (0 bis 1)
const HOME_GONE = 4,
  DEST_SHOWS = 4.3;
export function planetsInView(k, span = ASCENT - SPACE_AT) {
  const x = Math.max(0, Math.min(1, (k - 2.3) / (HOME_GONE - 2.3)));
  return { home: (1 - x * x * (3 - 2 * x)) ** 1.5, dest: Math.max(0, Math.min(1, (k - DEST_SHOWS) / (span - DEST_SHOWS))) };
}
