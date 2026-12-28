/**
 * Zentrale, konfigurierbare Spielwerte.
 * Tiefen, Materialwerte, Werkzeuge usw. liegen in eigenen Registries
 * (BlockRegistry, ToolRegistry, MachineRegistry), verweisen aber hierher.
 */
/**
 * Lautstärke beim allerersten Start (0–1), bis der Spieler sie in den Einstellungen selbst ändert –
 * danach gilt der gespeicherte Wert (profile.settings.volume / .music).
 */
export const DEFAULT_VOLUME = 0.2;
export const DEFAULT_MUSIC = 0.2;

export const GameConfig = {
  // eslint-disable-next-line no-undef
  version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev',
  /** Format der Speicherstände – bei inkompatiblen Änderungen erhöhen */
  saveFormat: 1,

  chunkSize: 16,

  /**
   * Welt in Blockkoordinaten, inklusive Grenzen.
   * Es erstreckt sich von der Basis (Stationen bei z ≈ 38–52) aus nach -z; das ursprüngliche
   * 64 × 64-Grundstück (x/z -32..31) liegt darin direkt vor der Basis.
   */
  world: {
    /**
     * Abbaubare Voxel-Welt (seit 0.6) mit Biomen und Bäumen, seit 0.13.2 ohne spürbaren Rand (500 km in jede
     * Richtung, mehr geben die Schlüssel der Chunks nicht her, siehe Chunk.js):
     * Chunks entstehen erst beim Erkunden aus dem Seed (wie in Minecraft), gespeichert werden nur Änderungen.
     * Seit 0.6.13 geht die Welt auch hinter der Basis weiter (keine unsichtbare Wand mehr);
     * die Basis selbst schützt eine Schutzzone (BaseZone.js). Landgrenzen gibt es seit 0.6.22 nicht mehr.
     */
    minX: -500000,
    maxX: 499999,
    minZ: -500000,
    maxZ: 499999,
    /** Weltrand bis 0.13.1: Welten von damals (meta.gen < 10) behalten davor ihr Gelände, dahinter geht es weiter */
    oldRim: { minX: -12000, maxX: 11999, minZ: -24000, maxZ: 11999 },
    /** Alte Weltkante (bis 0.6.12) – Bezug für Basis, Tor und den flachen Streifen davor */
    baseZ: 31,
    /** Das alte, feste Grundstück (320 × 320 m) – Gelände alter Welten */
    plot: { minX: -160, maxX: 159, minZ: -288, maxZ: 31 },
    /** Tiefe des unzerstörbaren Planetenkerns (in Metern / Blöcken) */
    coreDepth: 3000,
    /** Bis zu dieser Höhe lässt sich bauen (die höchsten Berge reichen bis gut 100 m) */
    buildTop: 160,
    /** Bewegungsgrenzen = Weltrand */
    roam: { minX: -500000, maxX: 499999, minZ: -500000, maxZ: 499999 },
    spawn: { x: 0.5, y: 0.05, z: 37.5, yaw: Math.PI },
  },

  render: {
    /** Chunks unterhalb/oberhalb der Spieler-Chunkebene, die gerendert werden */
    chunksBelow: 3,
    chunksAbove: 2,
    /** Sichtweite in Chunks: Oberflächen-Chunks bzw. Chunks unter Tage */
    surfaceRadius: 6,
    deepRadius: 3,
    /** Zeitbudget (ms) pro Frame zum Neuaufbau von Chunk-Meshes */
    meshBudgetMs: 6,
  },

  player: {
    height: 1.8,
    eye: 1.62,
    radius: 0.3,
    walkSpeed: 5.2,
    sprintSpeed: 8.4,
    jumpSpeed: 8.4,
    gravity: 26,
    mouseSensitivity: 0.0022,
    /** Dauer (s) der Rückkehr zur Oberfläche (Taste H) */
    recallTime: 2.5,
  },

  start: {
    credits: 25,
    backpack: 60,
  },

  stations: {
    sell: { x: -9, z: 41, radius: 4.5 },
    shop: { x: 9, z: 41, radius: 4.5 },
    storage: { x: 0, z: 49, radius: 5.5 },
  },

  net: {
    /** gilt auch für den Lobby-Server: dort MAX_PLAYERS in server/signaling.js mit ändern */
    maxPlayers: 6,
    /** Positionsupdates pro Sekunde */
    posRate: 15,
    /** Nach dieser Zeit ohne offenen DataChannel wird der Server-Relay genutzt */
    relayFallbackMs: 7000,
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }],
    /** Fragmentgröße für große Nachrichten (Welt-Snapshot beim Beitritt) */
    fragmentSize: 16000,
  },

  save: {
    /** Vollständiger Welt-Snapshot (Host) */
    autosaveMs: 120000,
    /** Persönlicher Spielstand */
    playerSaveMs: 30000,
    /** Absturz-Wiederherstellungspunkt */
    recoveryMs: 30000,
    /** Wichtige Ereignisse lösen nach dieser Verzögerung einen Snapshot aus */
    eventSaveDelayMs: 4000,
    backupsPerWorld: 6,
    /** Max. Offline-Produktion beim Laden einer Welt (ms) */
    maxOfflineMs: 8 * 3600 * 1000,
  },
};

/** Spielerfarben (Slot 0 = Host) */
/** Spielerfarben (Avatar, Chat, Karte, Rangliste) – frei wählbar in den Einstellungen */
export const PLAYER_COLORS = ['#ffb347', '#4fc3f7', '#9ccc65', '#f06292', '#ba68c8', '#ffd54f', '#4db6ac', '#ff7043'];

/**
 * Grafikqualität: Sichtweite (Chunks an der Oberfläche / unter Tage), Renderauflösung
 * (scale: 'dpr' = volle Bildschirmauflösung, 1 = einfache Pixel, >1 = gröber) und Niederschlagsdichte.
 */
export const QUALITY = {
  low: { name: 'Niedrig', surf: 4, deep: 2, scale: 1.5, precip: 0.4, sky: 0, water: 0 },
  medium: { name: 'Mittel', surf: 5, deep: 3, scale: 1, precip: 0.7, water: 1 },
  high: { name: 'Hoch', surf: 6, deep: 3, scale: 'dpr', precip: 1, water: 2 },
  ultra: { name: 'Ultra', surf: 8, deep: 4, scale: 'dpr', precip: 1, water: 3 },
};

/** Sichtweite in Chunks (Oberfläche / unter Tage), unabhängig von der Grafikqualität; dahinter folgt die einfache Fernsicht */
export const VIEW_RANGES = {
  auto: { name: 'Automatisch' },
  short: { name: 'Kurz', surf: 3, deep: 2 },
  medium: { name: 'Mittel', surf: 5, deep: 3 },
  far: { name: 'Weit', surf: 8, deep: 4 },
};
