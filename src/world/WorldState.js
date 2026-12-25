/**
 * Gemeinsamer Weltspielstand (Speicherbereich A).
 *
 * Enthält alles, was allen Spielern gemeinsam gehört:
 * Terrain-Änderungen, Maschinen, gemeinsames Lager & Geld, Forschung, Planeten.
 * Persönliche Daten (Inventar, Werkzeug, Position) liegen in PlayerState.
 *
 * Versionierung:
 *   worldId     – eindeutige, unveränderliche ID der Welt
 *   rev         – Revisionszähler, wird vom Host bei jeder bestätigten Änderung erhöht
 *   snapshotId  – ID des letzten vollständigen Snapshots
 *   savedAt     – Zeitstempel des Snapshots
 */
import { GameConfig } from '../core/GameConfig.js';
import { uid } from '../core/util.js';
import { World } from './World.js';
import { loadBase, STATION_KEYS } from './BaseZone.js';

/** Diese Teile des Spielstands hat jeder Planet für sich (lebende Objekte) */
const LIVE_FIELDS = ['waypoints', 'machines', 'drops', 'ladders', 'torches', 'chests', 'placed', 'sorters', 'signs', 'tame', 'world', 'base'];

/** Speicherform der Planetenteile (aus lebenden Objekten wie in LIVE_FIELDS) */
function serializeFields(o) {
  return {
    waypoints: o.waypoints.map((w) => ({ ...w })),
    machines: [...o.machines.values()].map((m) => ({ ...m })),
    drops: [...o.drops.values()].map((d) => ({ ...d })),
    ladders: [...o.ladders.values()].map((l) => ({ ...l })),
    torches: [...o.torches.values()].map((t) => ({ ...t })),
    chests: [...o.chests].map(([k, c]) => ({ k, items: { ...c.items }, by: c.by })),
    placed: [...o.placed],
    sorters: [...o.sorters].map(([k, f]) => ({ k, f })),
    signs: [...o.signs].map(([k, s]) => ({ k, s })),
    tame: [...o.tame.values()].map((e) => ({ ...e })),
    terrain: o.world.serializeMods(),
    base: JSON.parse(JSON.stringify(o.base)),
  };
}

export class WorldState {
  constructor(data) {
    this.meta = data.meta;
    this.economy = data.economy;
    // Beschädigte Zahlen (z. B. aus einem fehlerhaften Stand) nicht weitertragen
    for (const k of ['credits', 'energyCores', 'totalEarned']) if (!Number.isFinite(this.economy[k])) this.economy[k] = 0;
    for (const [k, n] of Object.entries(this.economy.storage || {})) if (!Number.isFinite(n) || n <= 0) delete this.economy.storage[k];
    this.research = data.research || {};
    this.planets = data.planets || { current: 'terra', unlocked: ['terra'] };
    this.stats = data.stats || { blocksMined: 0, deepest: 0 };
    /** Koop-Statistik je Spielerprofil: { profileId: {name, color, mined, earned, deepest, placed, machines, contracts, playS} } */
    this.team = data.team || {};
    /** Gespeicherte Grundstücke der Planeten, auf denen ihr gerade NICHT seid: { key: {machines, terrain, …} } */
    this.planetData = data.planetData || {};
    /** Abenteuermodus: Helden je Spielerprofil (siehe adventure/Rules.js) */
    this.heroes = data.heroes || {};
    /**
     * Nur beim Host: weitere gerade geladene Planeten (dort sind Mitspieler, während der Host woanders ist).
     * key -> { …LIVE_FIELDS, weather }
     */
    this.live = {};
    this.meta.planet = this.meta.planet || 'terra';
    this._loadPlanet(data);
  }

  /** Felder, die zum Grundstück eines Planeten gehören (der Rest gehört der ganzen Welt) */
  _loadPlanet(data) {
    /** Wegpunkte (für alle Mitspieler): [{id,n,x,y,z,c,by}] */
    this.waypoints = Array.isArray(data.waypoints) ? data.waypoints : [];
    /** @type {Map<string, object>} */
    this.machines = new Map((data.machines || []).map((m) => [m.id, m]));
    /** Liegende Items (wie in Minecraft), z. B. wenn der Rucksack voll war: id -> {id,k,n,x,y,z,age} */
    this.drops = new Map((data.drops || []).map((d) => [d.id, d]));
    /** Leitern: "x,y,z" -> { x, y, z, nx, nz } (nx/nz zeigen von der Wand weg) */
    this.ladders = new Map((data.ladders || []).map((l) => [`${l.x},${l.y},${l.z}`, l]));
    /** Fackeln: "x,y,z" -> { x, y, z, nx, ny, nz } (Normale zeigt vom Halteblock weg) */
    this.torches = new Map((data.torches || []).map((t) => [`${t.x},${t.y},${t.z}`, t]));
    /** Kisten: "x,y,z" -> { items:{}, by } */
    this.chests = new Map((data.chests || []).map((c) => [c.k, { items: c.items || {}, by: c.by || '' }]));
    /** Erzsortierer: "x,y,z" -> Filter ('ores', 'bars', 'res:gold' …) */
    this.sorters = new Map((data.sorters || []).map((o) => [o.k, o.f || 'ores']));
    /** Schilder: "x,y,z" -> Text */
    this.signs = new Map((data.signs || []).map((o) => [o.k, String(o.s || '')]));
    /** Gefütterte und gezähmte Tiere: id -> { id, k, x, y, z, yaw, fed, tame, sit, pet, pid, by } (Farm.js) */
    this.tame = new Map((data.tame || []).filter((e) => Number.isFinite(e.x + e.y + e.z)).map((e) => [e.id, e]));
    /** Von Spielern gesetzte Blöcke ("x,y,z") – ergeben beim Abbau genau 1 Stück (kein Ertrags-Bonus) */
    this.placed = new Set(data.placed || []);
    // Welten von vor 0.6 (ohne meta.gen) behalten auf dem alten Grundstück ihr Gelände ohne Bäume
    this.world = new World(this.meta.seed, this.meta.planet, { legacy: !(this.meta.gen >= 2), gen: this.meta.gen || 1, adventure: this.meta.mode === 'adventure' });
    this.world.loadMods(data.terrain || {});
    /** Standorte von Verkauf, Shop, Lager und Startpunkt (siehe BaseZone.js) */
    this.base = loadBase(data.base);
    // Abenteuer: Startpunkt ist der Brunnenplatz des Startdorfs
    if (this.world.adventure) Object.assign(this.base, { home: this.world.gen.sites.home(), gate: false });
  }

  /**
   * Zu einem anderen Planeten wechseln: aktuelles Grundstück einpacken, Ziel auspacken
   * (beim ersten Besuch: unberührtes Gelände).
   */
  switchPlanet(target) {
    const cur = this.meta.planet;
    if (target === cur) return;
    this.planetData[cur] = serializeFields(this);
    this.meta.planet = target;
    this.planets.current = target;
    if (!this.planets.unlocked.includes(target)) this.planets.unlocked.push(target);
    if (this.live[target]) {
      this._unpack(this.live[target]);
      delete this.live[target];
    } else {
      const next = this.planetData[target] || {};
      delete this.planetData[target];
      this._loadPlanet(next);
    }
  }

  /**
   * Host: kurz auf einen anderen geladenen Planeten umschalten (Mitspieler dort), ohne etwas einzupacken.
   * Nur synchron benutzen und danach zurückschalten (siehe HostManager.withPlanet).
   */
  use(target) {
    const cur = this.meta.planet;
    if (target === cur) return;
    this.live[cur] = this._pack();
    this.meta.planet = target;
    if (this.live[target]) {
      this._unpack(this.live[target]);
      delete this.live[target];
    } else {
      const next = this.planetData[target] || {};
      delete this.planetData[target];
      this._loadPlanet(next);
      this.meta.weather = null;
    }
  }

  /** Ist ein Planet gerade (beim Host) geladen? */
  isLoaded(key) {
    return key === this.meta.planet || !!this.live[key];
  }

  _pack() {
    const o = { weather: this.meta.weather };
    for (const k of LIVE_FIELDS) o[k] = this[k];
    return o;
  }

  _unpack(o) {
    for (const k of LIVE_FIELDS) this[k] = o[k];
    this.meta.weather = o.weather;
  }

  /** mode 'adventure': Abenteuermodus – ohne Shop, Verkauf und Lager, dafür mit Helden und Monstern */
  static create({ name, seed, hostName, mode = null }) {
    const now = Date.now();
    const adventure = mode === 'adventure';
    return new WorldState({
      meta: {
        format: GameConfig.saveFormat,
        gameVersion: GameConfig.version,
        worldId: uid('w'),
        name: name || 'Neue Welt',
        seed: seed || Math.floor(Math.random() * 1e9).toString(36),
        planet: 'terra',
        /** Gelände-Generation: 2 = offene Welt mit Biomen und Bäumen (seit 0.6), 3 = mit Bergen und Canyons (seit 0.9),
         *  4 = tiefe Schichten bis 25.000 m, 5 = viermal so große Biome (beides seit 0.10),
         *  6 = klar getrennte Biome (seit 0.10.9), 7 = verlassene Minen, Kristallhöhlen und Ruinen (seit 0.11),
         *  8 = Bauwerke und Spuren an der Oberfläche (seit 0.12) */
        gen: 9,
        createdAt: now,
        rev: 0,
        snapshotId: '',
        savedAt: now,
        lastHost: hostName || '',
        ...(adventure ? { mode } : {}),
      },
      ...(adventure ? { base: { ...Object.fromEntries(STATION_KEYS.map((k) => [k, null])), gate: false } } : {}),
      economy: {
        credits: GameConfig.start.credits,
        storage: {},
        kits: {},
        energyCores: 0,
        autoSell: false,
        totalEarned: 0,
      },
    });
  }

  /** Vollständiger, JSON-fähiger Snapshot des Weltzustands */
  serialize() {
    const planetData = JSON.parse(JSON.stringify(this.planetData));
    for (const [k, o] of Object.entries(this.live)) planetData[k] = serializeFields(o);
    return {
      meta: { ...this.meta },
      economy: JSON.parse(JSON.stringify(this.economy)),
      research: { ...this.research },
      planets: JSON.parse(JSON.stringify(this.planets)),
      stats: { ...this.stats },
      team: JSON.parse(JSON.stringify(this.team || {})),
      ...(this.meta.mode === 'adventure' ? { heroes: JSON.parse(JSON.stringify(this.heroes)) } : {}),
      ...serializeFields(this),
      planetData,
    };
  }

  /** Speicherform eines Planeten (aktuell, geladen oder gespeichert) */
  serializePlanet(key) {
    if (key === this.meta.planet) return serializeFields(this);
    if (this.live[key]) return serializeFields(this.live[key]);
    return this.planetData[key] ? JSON.parse(JSON.stringify(this.planetData[key])) : null;
  }

  /** Kurzinfo für Listen / Versionsvergleich */
  get summary() {
    return {
      worldId: this.meta.worldId,
      name: this.meta.name,
      rev: this.meta.rev,
      snapshotId: this.meta.snapshotId,
      savedAt: this.meta.savedAt,
    };
  }
}
