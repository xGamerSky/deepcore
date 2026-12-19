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
import { loadLand, serializeLand, loadClaims, serializeClaims } from './Land.js';

/** Diese Teile des Spielstands hat jeder Planet für sich */
const PLANET_FIELDS = ['waypoints', 'machines', 'drops', 'ladders', 'torches', 'chests', 'placed', 'sorters', 'terrain', 'land', 'claims'];

export class WorldState {
  constructor(data) {
    this.meta = data.meta;
    this.economy = data.economy;
    this.research = data.research || {};
    this.planets = data.planets || { current: 'terra', unlocked: ['terra'] };
    this.stats = data.stats || { blocksMined: 0, deepest: 0 };
    /** Koop-Statistik je Spielerprofil: { profileId: {name, color, mined, earned, deepest, placed, machines, contracts, playS} } */
    this.team = data.team || {};
    /** Gespeicherte Grundstücke der Planeten, auf denen ihr gerade NICHT seid: { key: {machines, terrain, …} } */
    this.planetData = data.planetData || {};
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
    /** Von Spielern gesetzte Blöcke ("x,y,z") – ergeben beim Abbau genau 1 Stück (kein Ertrags-Bonus) */
    this.placed = new Set(data.placed || []);
    // Welten von vor 0.6 (ohne meta.gen) behalten auf dem alten Grundstück ihr Gelände ohne Bäume
    this.world = new World(this.meta.seed, this.meta.planet, { legacy: !(this.meta.gen >= 2) });
    this.world.loadMods(data.terrain || {});
    /** Grundbesitz: Set der vermessenen Sektoren ("sx,sz"), null = ganzes Grundstück (siehe Land.js) */
    this.land = loadLand(data);
    /** laufende Vermessungen: Sektor -> { side, reach[], by } (Pfähle wandern Block für Block) */
    this.claims = loadClaims(data.claims);
  }

  /**
   * Zu einem anderen Planeten wechseln: aktuelles Grundstück einpacken, Ziel auspacken
   * (beim ersten Besuch: unberührtes Gelände).
   */
  switchPlanet(target) {
    const cur = this.meta.planet;
    if (target === cur) return;
    const snap = this.serialize();
    this.planetData[cur] = Object.fromEntries(PLANET_FIELDS.map((k) => [k, snap[k]]));
    const next = this.planetData[target] || {};
    delete this.planetData[target];
    this.meta.planet = target;
    this.planets.current = target;
    if (!this.planets.unlocked.includes(target)) this.planets.unlocked.push(target);
    this._loadPlanet(next);
  }

  static create({ name, seed, hostName }) {
    const now = Date.now();
    return new WorldState({
      meta: {
        format: GameConfig.saveFormat,
        gameVersion: GameConfig.version,
        worldId: uid('w'),
        name: name || 'Neue Welt',
        seed: seed || Math.floor(Math.random() * 1e9).toString(36),
        planet: 'terra',
        /** Gelände-Generation: 2 = offene Welt mit Biomen und Bäumen (seit 0.6) */
        gen: 2,
        createdAt: now,
        rev: 0,
        snapshotId: '',
        savedAt: now,
        lastHost: hostName || '',
      },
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
    return {
      meta: { ...this.meta },
      economy: JSON.parse(JSON.stringify(this.economy)),
      research: { ...this.research },
      waypoints: this.waypoints.map((w) => ({ ...w })),
      planets: JSON.parse(JSON.stringify(this.planets)),
      stats: { ...this.stats },
      team: JSON.parse(JSON.stringify(this.team || {})),
      machines: [...this.machines.values()].map((m) => ({ ...m })),
      drops: [...this.drops.values()].map((d) => ({ ...d })),
      ladders: [...this.ladders.values()].map((l) => ({ ...l })),
      torches: [...this.torches.values()].map((t) => ({ ...t })),
      chests: [...this.chests].map(([k, c]) => ({ k, items: { ...c.items }, by: c.by })),
      placed: [...this.placed],
      sorters: [...this.sorters].map(([k, f]) => ({ k, f })),
      terrain: this.world.serializeMods(),
      land: serializeLand(this.land),
      claims: serializeClaims(this.claims),
      planetData: JSON.parse(JSON.stringify(this.planetData)),
    };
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
