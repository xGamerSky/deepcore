/**
 * Autoritative Host-Simulation.
 *
 * Der Host ist der einzige, der den gemeinsamen Weltzustand verändert.
 * Clients (und der lokale Spieler des Hosts) schicken Anfragen; der Host prüft
 * Reichweite, Werkzeug, Kosten usw., wendet das Ergebnis an und verteilt die
 * Änderungen als kompakte, nummerierte Event-Pakete (rev).
 */
import { AdventureHost } from '../adventure/AdventureHost.js';
import { isAdventure, toolLevel, wornOf } from '../adventure/Rules.js';
import { PLANET_BY_KEY, planetByKey, travelBlocker } from '../progression/PlanetManager.js';
import { WP_COLORS } from '../ui/MapUI.js';
import { WEATHERS, nextWeather, weatherDuration, setWeatherKind } from '../world/WeatherState.js';
import { GameConfig, PLAYER_COLORS } from '../core/GameConfig.js';
import { onAnimal } from './Farm.js';
import { sanitizeLook } from '../player/AvatarModel.js';
import { uid } from '../core/util.js';
import { joinedId, BLOCKS, RESOURCES, resourceName, lootItems } from '../world/BlockRegistry.js';
import { SIDES } from '../world/BuildParts.js';
import { COATINGS } from '../progression/Coatings.js';
import { normalizeLoadout, toolFor, maxLevel, mineCheck, TOOL_KINDS } from '../progression/ToolRegistry.js';
import { UPGRADES, upgradeCost, playerStats, GEAR, RETIRED_UPGRADES, retiredRefund } from '../progression/UpgradeManager.js';
import { MACHINES, machineStats, machineSpent, hasStore, storeCap, storeUsed, storeUpgradeCost, STORE_MAX, BELT_FILTERS, DRILL_HEADS, HEAD_MIN_LEVEL, upgradable, upgradeHelps } from '../machines/MachineRegistry.js';
import { ProductionManager } from '../machines/ProductionManager.js';
import { fluidMachineAt, takesFluid } from '../machines/FluidNet.js';
import { checkPlacement } from '../machines/Placement.js';
import { slotSpec, slotCount, CHEST_CAP, undergroundAt, BAT_CAP, machinePower } from '../machines/Power.js';
const BAT_CAP_HALF = BAT_CAP / 2;
import { tubeBlocked } from '../world/Abyss.js';
import { canAfford, pay, addItems, itemsValue, itemsCount, missingFor, costLabel, tradeable, isGearItem } from '../resources/Economy.js';
import { PROTOCOL_VERSION } from './Protocol.js';
import { cleanShare, cleanStride } from '../world/AbyssShare.js';
import { ACH_BY_ID, QUEST_BY_ID } from '../progression/Achievements.js';
import { fmt } from '../core/util.js';
import { FluidSim } from '../world/FluidSim.js';
import { baseProtected, BASE_MSG, STATIONS, STATION_KEYS, updateGate, homeInFrontOf, setBaseLayout, setGuard, stationRect } from '../world/BaseZone.js';
import { checkStation, levelSite } from '../machines/StationPlacement.js';
import { pickupAllowed, sanitizeSkip } from '../player/PickupFilter.js';

/** Nach so langer Untätigkeit aller Spieler pausieren die Maschinen (ms) */
const AFK_LIMIT = 3 * 60 * 1000;
/** Nachrichten, die ohne Zutun des Spielers kommen (zählen nicht als Aktivität) */
const PASSIVE_MSGS = new Set(['pos', 'snapAck', 'bye', 'achievement', 'questDone', 'pickup', 'loadout', 'dropItems']);
import { SOLID, FLUID, FLUID_LEVEL, GRAVITY, fluidId, isPlaceable, PLACE_AS, BLOCK_BY_KEY, BELT_DIR, BELT_SPEED, BELT_ID, CHEST_ID, SORT_FILTERS, sortMatches } from '../world/BlockRegistry.js';
import { DYNAMITE, simulateThrow } from '../player/Dynamite.js';
import { ROD_RANGE, BITE_S, STAGES, GROW_DRY, GROW_WET, WATER_REACH, biteWait, rollCatch, harvest } from '../resources/Nature.js';
import { buildPlan } from './BuildPlans.js';
import { WorldEvents } from './WorldEvents.js';
import { onResident } from './Residents.js';
import { onPower, onSong, onBridge, lockedAt } from './SitePower.js';
import { onDeep, openDeepChest, onMineral, dropShowcase, shatter } from './DeepHost.js';
import { RIGHTS, rightFor, allowed } from './Rights.js';
import { DAY_START, DAY_LEN } from '../core/DayCycle.js';
import { generateContracts } from '../resources/Contracts.js';
import { RESEARCH_BY_ID, researchBlocker, setResearch, isResearched } from '../progression/Research.js';
import { RECIPE_BY_KEY, recipesFor, cheapestOf } from '../machines/Smelting.js';
import { ROCKET_STAGES, FUEL_CAP, FUEL_TRIP, SEATS, COUNTDOWN, ASCENT, TRAVEL_AT, rocketReady, ROCKET_TOP } from '../machines/Rocket.js';

/** Maximale Anzahl liegender Item-Stapel und Lebensdauer (Sekunden, während gehostet) */
const DROP_LIMIT = 400;
const DROP_DESPAWN_S = 20 * 60;
/** So viele Stapel dürfen liegen und auf Bändern fahren – darüber behalten die Maschinen ihre Ausbeute */
const DROP_MAX = 1600;
/** Stehen auf einem Band so viele Stück einer Sorte, legt die Maschine davon nichts mehr nach */
const BELT_JAM = 200;
/** schnellstes Band (Blöcke pro Sekunde) */
const BELT_FAST = Math.max(...BELT_SPEED.filter(Boolean));

/** Laufzeitdaten des Hosts, die jeder geladene Planet für sich hat (siehe withPlanet) */
const PLANET_RUNTIME = ['events', 'changedMachines', 'falling', 'fallChecks', 'blasts', 'production', 'fluids', 'rocketLaunch', 'beltSync', 'beltSlot', '_growT', 'timeSync', 'prodSync'];
/** Reichweite eines Lichtschalters (m) und Akku-Verbrauch je Teleport unter Tage (kJ) */
const SWITCH_RANGE = 24;
const TELEPORT_KJ = 400;
/** Ereignisse, die die ganze Welt betreffen (gehen an alle Spieler, egal auf welchem Planeten) */
const GLOBAL_EVENTS = new Set(['eco', 'st', 'pause', 'rs', 'pn', 'dp']);

export class HostManager {
  constructor(game) {
    this.game = game;
    this.state = game.state;
    this.net = game.net;
    /** @type {Map<string, any>} */
    this.players = new Map();
    /** In dieser Sitzung vom Host entfernte Profile (dürfen nicht sofort wieder beitreten) */
    this.kickedProfiles = new Set();
    this.events = [];
    this.changedMachines = new Set();
    /** fallende Blöcke (Sand, Kies): { fid, id, x, z, y, vy } */
    this.falling = [];
    this.fallChecks = [];
    this.fallSeq = 0;
    this.econDirty = false;
    this.statsDirty = false;
    this.posTimer = 0;
    /** Planet, auf dem der Host selbst spielt (sein Spiel zeigt ihn); andere Planeten laufen über withPlanet */
    this.home = this.state.meta.planet || 'terra';
    /** Planet, dessen Daten gerade in this.state und den Laufzeitfeldern stehen */
    this.cur = this.home;
    this.worldEvents = new WorldEvents(this);
    /** Abenteuermodus: Helden, Monster und Kampf */
    this.adventure = isAdventure(this.state) ? new AdventureHost(this) : null;
    setGuard(this.state.world);
    /** Laufzeitdaten der übrigen geladenen Planeten: key -> { …PLANET_RUNTIME } */
    this.pctx = {};
    /** Ereignisse für alle Planeten (Wirtschaft, Statistik …) */
    this.globalEvents = [];
    /** Änderungszähler je Planet – für das Nachsenden an Mitspieler auf anderen Planeten (syncPlanets) */
    this.planetRev = {};
    /** Was auf den Bändern steht, je Bandanfang (alle halbe Sekunde neu gezählt, siehe beltQueue) */
    this.queues = new Map();
    this.resetRockets();

    this.hooks = {
      setBlock: (x, y, z, id) => this.setBlock(x, y, z, id),
      addOutput: (items, block, m) => this.addMachineOutput(items, block, m),
      machineChanged: (m) => this.changedMachines.add(m.id),
      addProduct: (items, m) => this.addProduct(items, m),
      outputBlocked: (m) => this.outputBlocked(m),
      econChanged: () => (this.econDirty = true),
      retireMachine: (m) => this.retireMachine(m),
      stonesBack: (items) => {
        addItems(this.state.economy.storage, items);
        this.econDirty = true;
        this.notice('🪨 Steinziegel macht jetzt der Steinmetz (Shop → Maschinen). Das Gestein aus der Kreissäge liegt im Lager.');
      },
    };
    this.production = new ProductionManager(this.state, this.hooks);
    this.retireKits();
    this.state.economy.autoSell = false; // Auto-Verkauf gibt es nicht mehr

    /** Wasser & Lava (nur der Host simuliert) */
    this.fluids = new FluidSim(this);
    /** gezündete Dynamitstangen: { id, pl, t, land, room } */
    this.blasts = [];

    this._offs = [
      this.net.on('peerMessage', (id, msg) => this.onMessage(id, msg)),
      this.net.on('peerClose', (id, reason) => this.removePlayer(id, reason)),
    ];
  }

  dispose() {
    for (const off of this._offs) off();
  }

  // ------------------------------------------------------------------ Mehrere Planeten

  /** Raketen: abgebrochener Countdown (Neustart, Absturz) und alte Sitzplätze aus dem Spielstand entfernen */
  resetRockets() {
    for (const m of this.state.machines.values())
      if (MACHINES[m.type]?.kind === 'rocket') {
        m.launchAt = 0;
        delete m.launchLocal;
        delete m.launchFor;
        m.seats = [];
        this.refundFare(m);
      }
  }

  /** Start doch nicht zustande gekommen: der schon bezahlte Erstflug kommt zurück */
  refundFare(m) {
    if (!m.fare) return;
    const { credits = 0, energyCores = 0, ...items } = m.fare;
    delete m.fare;
    const eco = this.state.economy;
    eco.credits += credits;
    eco.energyCores += energyCores;
    addItems(eco.storage, items);
    this.econDirty = true;
  }

  /** Freigeschaltete Planeten und wer wo ist: an alle, damit es auch in ihrer Weltkopie steht */
  planetsChanged() {
    this.globalEvents.push(['pn', JSON.parse(JSON.stringify(this.state.planets))]);
  }

  /** Planet erreicht: ab jetzt ist der Flug dorthin frei */
  unlockPlanet(key) {
    if (!this.state.planets.unlocked.includes(key)) this.state.planets.unlocked.push(key);
  }

  /** Planet eines Spielers */
  planetOf(pl) {
    return pl?.planet || this.home;
  }

  /** Spieler auf einem Planeten */
  playersOn(key) {
    return [...this.players.values()].filter((pl) => this.planetOf(pl) === key);
  }

  /** Planeten, auf denen gerade Mitspieler sind, außer dem des Hosts */
  otherPlanets() {
    const out = new Set();
    for (const pl of this.players.values()) if (this.planetOf(pl) !== this.home) out.add(this.planetOf(pl));
    return [...out];
  }

  /**
   * fn mit den Daten eines anderen Planeten ausführen (Mitspieler dort, der Host ist woanders).
   * Weltstand und Laufzeitdaten werden nur umgehängt – synchron, danach wieder zurück.
   */
  withPlanet(key, fn) {
    if (!key || key === this.cur) return fn();
    const prev = this.cur;
    this._switchTo(key);
    try {
      return fn();
    } finally {
      this._switchTo(prev);
    }
  }

  _switchTo(key) {
    const keep = {};
    for (const f of PLANET_RUNTIME) keep[f] = this[f];
    this.pctx[this.cur] = keep;
    this.state.use(key);
    const fresh = !this.pctx[key];
    const c = this.pctx[key] || { events: [], changedMachines: new Set(), falling: [], fallChecks: [], blasts: [], rocketLaunch: null, beltSync: 0, _growT: 10, timeSync: 0 };
    delete this.pctx[key];
    for (const f of PLANET_RUNTIME) this[f] = c[f];
    this.cur = key;
    if (fresh) {
      this.production = new ProductionManager(this.state, this.hooks);
      this.fluids = new FluidSim(this);
      this.resetRockets();
    }
    setBaseLayout(this.state.base);
    const wx = this.state.meta.weather;
    setWeatherKind(wx && WEATHERS[wx.k] ? wx.k : 'clear');
  }

  /** Nachricht an alle Spieler auf dem aktuellen Planeten (lokal: der Host, wenn er hier ist) */
  bcast(msg, { includeLocal = false, except = null, unreliable = false } = {}) {
    if (includeLocal && this.cur === this.home && except !== this.net.localId) this.net.deliverLocal(msg);
    for (const pl of this.players.values()) {
      if (pl.id === this.net.localId || pl.id === except || this.planetOf(pl) !== this.cur) continue;
      this.net.sendTo(pl.id, msg, unreliable);
    }
  }

  /** Meldung an alle auf dem aktuellen Planeten */
  planetNotice(text) {
    this.bcast({ t: 'notice', text }, { includeLocal: true });
  }
  /** Mindestens d Meter von allen Gebäuden der Basis entfernt? */
  offStations(x, z, d) {
    return STATION_KEYS.every((k) => this.stationDist(k, x, z) > d);
  }

  /** Markierung eines Spielers an alle auf seinem Planeten */
  onPing(pl, msg) {
    const p = [msg.x, msg.y, msg.z].map(Number);
    if (!p.every(Number.isFinite) || Math.hypot(p[0] - pl.p[0], p[1] - pl.p[1], p[2] - pl.p[2]) > 120) return;
    const now = performance.now();
    if (now - (pl.pingAt ?? -1e9) < 400) return;
    pl.pingAt = now;
    this.bcast({ t: 'ping', x: p[0], y: p[1], z: p[2], n: String(msg.n || '').slice(0, 30), from: pl.name, c: pl.color }, { includeLocal: true });
  }

  /** Rechte eines Mitspielers ändern (nur der Host) */
  onRights(pl, msg) {
    if (pl.id !== this.net.localId || !Object.hasOwn(RIGHTS, String(msg.right))) return;
    const pid = String(msg.pid || '').slice(0, 40);
    if (!pid) return;
    const all = (this.state.meta.rights ||= {}),
      r = (all[pid] ||= {});
    if (msg.on) delete r[msg.right];
    else r[msg.right] = 0;
    if (!Object.keys(r).length) delete all[pid];
    this.events.push(['rt', { ...all }]);
  }

  /** Abstand zu einer Station der Basis des aktuellen Planeten (wie Environment.stationDist) */
  stationDist(key, x, z, y = null) {
    const p = this.state.base?.[key];
    if (!p) return Infinity;
    const r = stationRect(key, p);
    if (y !== null && (y < r.y0 - 1.5 || y > r.y0 + r.h + 4)) return Infinity;
    return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
  }

  /**
   * Vor jedem Snapshot: Mitspielern auf anderen Planeten den aktuellen Stand der übrigen Planeten schicken,
   * damit auch ihre Weltkopie vollständig ist (jeder kann später hosten).
   */
  syncPlanets() {
    for (const pl of this.players.values()) {
      if (pl.id === this.net.localId) continue;
      const mine = this.planetOf(pl);
      pl.pdSent ||= {};
      for (const [key, rev] of Object.entries(this.planetRev)) {
        if (key === mine || pl.pdSent[key] === rev) continue;
        pl.pdSent[key] = rev;
        this.net.sendTo(pl.id, { t: 'pdata', planet: key, data: this.state.serializePlanet(key) });
      }
    }
  }

  // ------------------------------------------------------------------ Spieler

  addPlayer(id, info) {
    const used = new Set([...this.players.values()].map((p) => p.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    // Wunschfarbe, falls frei – sonst die erste freie Farbe
    const taken = new Set([...this.players.values()].filter((p) => p.profileId !== info.profileId).map((p) => p.color));
    const color = PLAYER_COLORS.includes(info.color) && !taken.has(info.color) ? info.color : PLAYER_COLORS.find((c) => !taken.has(c)) || PLAYER_COLORS[slot % PLAYER_COLORS.length];
    const pl = {
      id,
      profileId: info.profileId,
      name: String(info.name || 'Spieler').slice(0, 20),
      slot,
      color,
      look: sanitizeLook(info.look),
      p: info.p || [this.state.base.home.x, this.state.base.home.y, this.state.base.home.z],
      lastActive: performance.now(),
      yaw: 0,
      pitch: 0,
      m: 0,
      loadout: normalizeLoadout(info.loadout || {}),
      joinedAt: Date.now(),
    };
    this.players.set(id, pl);
    // auch der Host steht in der Liste: Übergibt er die Welt, findet er später auf seinen Planeten zurück
    if (id === this.net.localId && info.profileId && this.state.planets.players?.[info.profileId] !== this.home) {
      (this.state.planets.players ||= {})[info.profileId] = this.home;
      this.planetsChanged();
    }
    this.teamOf(pl);
    queueMicrotask(() => this.broadcastSuccession());
    return pl;
  }

  /** Koop-Statistik-Eintrag eines Spielers (je Profil, in der Welt gespeichert) */
  teamOf(pl) {
    if (!pl?.profileId) return null;
    const T = (this.state.team ||= {});
    let t = T[pl.profileId];
    if (!t) t = T[pl.profileId] = { name: pl.name, color: pl.color, mined: 0, earned: 0, deepest: 0, placed: 0, machines: 0, contracts: 0, playS: 0 };
    t.name = pl.name;
    t.color = pl.color;
    this.teamDirty = true;
    return t;
  }

  /** Statistik an alle verteilen (gedrosselt; zählt nicht als Weltänderung) */
  broadcastTeam() {
    const online = [...this.players.values()].map((p) => p.profileId).filter(Boolean);
    this.game.teamOnline = online;
    if (this.net.peers.size) this.net.broadcast({ t: 'team', team: this.state.team, online });
  }

  onColor(pl, msg) {
    const c = msg.color;
    if (!PLAYER_COLORS.includes(c)) return;
    if ([...this.players.values()].some((p) => p !== pl && p.color === c)) return this.fail(pl.id, 'Diese Farbe trägt schon ein Mitspieler.');
    pl.color = c;
    this.teamOf(pl);
    this.net.broadcast({ t: 'pcolor', id: pl.id, color: c }, { includeLocal: true });
    this.broadcastTeam();
  }

  /** Charakter-Editor: neues Aussehen an alle */
  onLook(pl, msg) {
    pl.look = sanitizeLook(msg.look);
    this.net.broadcast({ t: 'plook', id: pl.id, look: pl.look }, { includeLocal: true });
  }

  /** Nachfolge-Reihenfolge (nach Beitrittszeit) – übernimmt die Welt, falls der Host geht oder ausfällt */
  successionOrder() {
    return [...this.players.values()].filter((p) => p.id !== this.net.localId && p.profileId).map((p) => ({ profileId: p.profileId, name: p.name }));
  }

  broadcastSuccession() {
    if (this.net.peers.size) this.net.broadcast({ t: 'succ', order: this.successionOrder(), code: this.net.code });
  }

  /** Werkzeug-Stufen eines Spielers; im Abenteuer wachsen sie mit dem Helden */
  toolsOf(pl) {
    if (!this.adventure) return pl.loadout.tools;
    const l = toolLevel(this.adventure.hero(pl).level);
    return { shovel: l, pickaxe: l, axe: l, power: 0 };
  }

  /** Nummer des aktiven Werkzeugs (für die Darstellung bei anderen Spielern) */
  toolCode(pl) {
    return (toolFor(pl.loadout.active, pl.loadout.tools[pl.loadout.active]) || toolFor('shovel', 1)).code;
  }

  publicPlayer(pl) {
    return { id: pl.id, name: pl.name, color: pl.color, look: pl.look, p: pl.p, yaw: pl.yaw, pitch: pl.pitch, tool: this.toolCode(pl), planet: this.planetOf(pl), ...(this.adventure ? { worn: wornOf(this.adventure.hero(pl).gear) } : {}) };
  }

  /** Host entfernt einen Mitspieler aus der Sitzung */
  kickPlayer(id) {
    const p = this.players.get(id);
    if (!p || id === this.net.localId) return;
    if (p.profileId) this.kickedProfiles.add(p.profileId);
    this.reply(id, { t: 'kicked' });
    setTimeout(() => {
      this.net.kick(id);
      this.removePlayer(id, 'vom Host entfernt');
    }, 300);
  }

  removePlayer(id, reason) {
    const pl = this.players.get(id);
    if (!pl) return;
    this.players.delete(id);
    // aus der Raketenkapsel nehmen
    this.withPlanet(this.planetOf(pl), () => {
      for (const m of this.state.machines.values()) if (m.seats?.includes(id)) this.leaveSeat(m, id, `${pl.name} hat das Spiel verlassen – Start abgebrochen.`);
    });
    this.net.broadcast({ t: 'playerLeave', id, name: pl.name }, { includeLocal: true });
    this.broadcastSuccession();
    this.game.snapshots?.forgetAck(id);
  }

  // ------------------------------------------------------------------ Welt-API (nur Host)

  setBlock(x, y, z, id) {
    const k0 = `${x},${y},${z}`;
    const chest = this.state.chests.get(k0);
    const was = BLOCKS[this.state.world.getBlock(x, y, z)];
    id = this.joined(x, y, z, id);
    if (this.state.world.setBlock(x, y, z, id)) {
      // Tür: die andere Hälfte verschwindet mit (ohne eigenes Item)
      if (was?.shape === 'door' && BLOCKS[id]?.shape !== 'door') {
        const oy = was.top ? y - 1 : y + 1;
        if (BLOCKS[this.state.world.getBlock(x, oy, z)]?.shape === 'door') this.setBlock(x, oy, z, 0);
      }
      // Pflanze/Setzling darüber verliert den Boden und fällt ab
      if (!SOLID[id]) {
        const up = BLOCKS[this.state.world.getBlock(x, y + 1, z)];
        if (up?.shape === 'plant' || up?.shape === 'sapling') {
          this.setBlock(x, y + 1, z, 0);
          if (up.drop !== 'none') this.spawnDrop(up.drop, 1, x, y + 1, z);
        }
      }
      this.events.push(['b', x, y, z, id]);
      this.production?.pipes.onBlock(x, y, z, id);
      if (this.state.placed.delete(k0)) this.events.push(['pl-', k0]);
      this.joinAround(x, y, z);
      if (this.state.signs.has(k0) && BLOCKS[id]?.shape !== 'sign') {
        this.state.signs.delete(k0);
        this.events.push(['sg-', k0]);
      }
      if (was?.key === 'showcase' && id !== BLOCK_BY_KEY.showcase.id) dropShowcase(this, k0);
      if (!id) shatter(this, x, y, z, was?.key);
      if (this.state.sorters.has(k0) && id !== BLOCK_BY_KEY.sorter.id) {
        this.state.sorters.delete(k0);
        this.events.push(['so-', k0]);
      }
      // Kiste zerstört (Abbau, Sprengung …) -> Inhalt fällt als Items heraus
      if (chest) {
        this.state.chests.delete(k0);
        this.events.push(['ch-', k0]);
        for (const [k, n] of Object.entries(chest.items)) if (n > 0) this.spawnDrop(k, n, x, y, z);
      }
      this.fluids.onChange(x, y, z);
      // Sand & Kies in der Nachbarschaft prüfen (fallen, wenn darunter nichts Festes ist)
      if (!SOLID[id]) {
        this.fallChecks.push([x, y + 1, z], [x + 1, y, z], [x - 1, y, z], [x, y, z + 1], [x, y, z - 1]);
      }
      if (!id) {
        this.dropsFall(x, y, z);
        // Leitern, die an diesem Block hingen, fallen als Item herunter
        for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = `${x + nx},${y},${z + nz}`;
          const l = this.state.ladders.get(k);
          if (l && l.nx === nx && l.nz === nz) {
            this.state.ladders.delete(k);
            this.events.push(['l-', k]);
            this.spawnDrop('ladder', 1, l.x, l.y, l.z);
          }
        }
        // Fackeln, die an / auf diesem Block steckten, fallen herunter
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) {
          const k = `${x + dx},${y + dy},${z + dz}`;
          const t = this.state.torches.get(k);
          if (t && t.nx === dx && t.ny === dy && t.nz === dz) this.dropTorch(k);
        }
      }
    }
  }

  /** Block als selbst gesetzt merken (setBlock vergisst es) – auch bei den Mitspielern, denn jeder kann später hosten */
  markPlaced(x, y, z) {
    const k = `${x},${y},${z}`;
    if (this.state.placed.has(k)) return;
    this.state.placed.add(k);
    this.events.push(['pl', k]);
  }

  /** Zaun und Rohr: Form passend zu den Nachbarn (andere Blöcke bleiben gleich) */
  joined(x, y, z, id) {
    return joinedId(this.state.world, x, y, z, id, (a, b, c) => fluidMachineAt(this.state.machines, a, b, c));
  }
  rejoin(x, y, z) {
    const w = this.state.world,
      id = w.getBlock(x, y, z);
    if (!BLOCKS[id]?.join) return;
    const to = this.joined(x, y, z, id);
    if (to !== id && w.setBlock(x, y, z, to)) this.events.push(['b', x, y, z, to]);
  }
  /** Zäune und Rohre neben einer geänderten Stelle schließen an oder lösen sich */
  joinAround(x, y, z) {
    for (const [dx, dy, dz] of SIDES) this.rejoin(x + dx, y + dy, z + dz);
  }
  /** Rohre rund um eine aufgestellte oder abgebaute Maschine */
  joinMachine(m) {
    if (!takesFluid(m.type)) return;
    const s = MACHINES[m.type].size;
    for (const y of [m.baseY + 1, m.baseY + 2])
      for (let i = 0; i < s; i++) {
        this.rejoin(m.x + i, y, m.z - 1);
        this.rejoin(m.x + i, y, m.z + s);
        this.rejoin(m.x - 1, y, m.z + i);
        this.rejoin(m.x + s, y, m.z + i);
      }
  }

  // ------------------------------------------------------------------ Liegende Items

  /** Tiefste freie Zelle unter (x, y, z) – dort bleibt ein Item liegen */
  restY(x, y, z) {
    const w = this.state.world;
    let yy = y;
    while (yy > y - 120 && !w.isSolid(x, yy - 1, z)) yy--;
    return yy;
  }

  /**
   * Item in die Welt legen (nur gleiche Items an exakt derselben Stelle werden gestapelt).
   * belt = [dx, dz]: Anfang eines Förderbands, das in diese Richtung läuft.
   */
  spawnDrop(key, n, x, y, z, belt = null) {
    const drops = this.state.drops;
    const ry = this.restY(x, y, z);
    // viel los auf den Bändern: auch auf einen gleichen Stapel legen, der gerade erst losgefahren ist
    const ahead = belt && drops.size > DROP_LIMIT ? 4 : 0;
    let lying = 0,
      oldest = null;
    for (const d of drops.values()) {
      if (!d.mv) {
        lying++;
        if (!oldest || d.age > oldest.age) oldest = d;
      }
      if (d.k !== key || d.y !== ry) continue;
      const dx = Math.floor(d.x) - x,
        dz = Math.floor(d.z) - z;
      if (dx || dz) {
        const i = ahead && d.mv ? dx * belt[0] + dz * belt[1] : 0;
        if (i < 1 || i > ahead || dx !== i * belt[0] || dz !== i * belt[1]) continue;
      }
      d.n += n;
      d.age = 0;
      this.events.push(['d~', d.id, d.n, d.y]);
      return;
    }
    const d = { id: uid('d'), k: key, n, x: x + 0.5, y: ry, z: z + 0.5, age: 0 };
    if (belt) d.mv = 1;
    drops.set(d.id, d);
    this.events.push(['d+', { ...d }]);
    // Obergrenze: das älteste liegende Item verschwindet zuerst (was auf Bändern fährt, zählt nicht mit)
    if (!belt && lying >= DROP_LIMIT) {
      drops.delete(oldest.id);
      this.events.push(['d-', oldest.id]);
    }
  }

  /** Stapel d auf den gleichen Stapel o legen */
  mergeDrop(o, d) {
    o.n += d.n;
    o.age = 0;
    this.state.drops.delete(d.id);
    this.events.push(['d-', d.id], ['d~', o.id, o.n, o.y]);
  }

  /** Item ist vom Band gerollt und liegt still – gleiche Items an dieser Stelle kommen auf einen Stapel */
  dropRests(d) {
    d.mv = d.vx = d.vz = 0;
    const x = Math.floor(d.x),
      z = Math.floor(d.z);
    for (const o of this.state.drops.values()) if (o !== d && o.k === d.k && !o.mv && o.y === d.y && Math.floor(o.x) === x && Math.floor(o.z) === z) return this.mergeDrop(o, d);
    this.events.push(['dm', d.id, +d.x.toFixed(2), d.y, +d.z.toFixed(2), 0, 0]);
  }

  /** Block unter Items wurde entfernt -> Items fallen nach unten */
  dropsFall(x, y, z) {
    for (const d of this.state.drops.values()) {
      if (Math.floor(d.x) !== x || Math.floor(d.z) !== z || d.y !== y + 1) continue;
      d.y = this.restY(x, y + 1, z);
      this.events.push(['d~', d.id, d.n, d.y]);
    }
  }

  onPickup(pl, msg) {
    const d = this.state.drops.get(msg.id);
    if (!d) return this.reply(pl.id, { t: 'pickupFail', id: msg.id });
    if (Math.hypot(pl.p[0] - d.x, pl.p[2] - d.z) > 3.5 || Math.abs(pl.p[1] - d.y) > 4) return this.reply(pl.id, { t: 'pickupFail', id: msg.id });
    if (!pickupAllowed(pl.loadout.skip, d.k)) return this.reply(pl.id, { t: 'pickupFail', id: msg.id });
    const take = isGearItem(d.k) ? d.n : Math.min(d.n, Math.max(0, msg.room | 0));
    if (!take) return this.reply(pl.id, { t: 'pickupFail', id: msg.id });
    d.n -= take;
    if (d.n <= 0) {
      this.state.drops.delete(d.id);
      this.events.push(['d-', d.id]);
    } else this.events.push(['d~', d.id, d.n, d.y]);
    this.reply(pl.id, { t: 'reward', items: { [d.k]: take }, n: 0, pickup: true });
  }

  // ------------------------------------------------------------------ Leitern

  onPlaceLadder(pl, msg) {
    const x = msg.x | 0,
      y = msg.y | 0,
      z = msg.z | 0,
      nx = Math.sign(msg.nx | 0),
      nz = Math.sign(msg.nz | 0);
    const w = this.state.world;
    const k = `${x},${y},${z}`;
    if (Math.abs(nx) + Math.abs(nz) !== 1) return this.fail(pl.id, 'Leitern nur an Wände setzen.');
    if (baseProtected(x, y, z)) return this.fail(pl.id, BASE_MSG);
    if (!w.gen.inBounds(x, z) || w.isSolid(x, y, z) || this.state.ladders.has(k) || this.state.torches.has(k) || this.isMachineCell(x, y, z)) return this.fail(pl.id, 'Hier ist kein Platz für eine Leiter.');
    if (!w.isSolid(x - nx, y, z - nz)) return this.fail(pl.id, 'Die Leiter braucht eine Wand dahinter.');
    if (Math.hypot(x + 0.5 - pl.p[0], y + 0.5 - pl.p[1] - 1, z + 0.5 - pl.p[2]) > 7) return this.fail(pl.id, 'Zu weit entfernt.');
    const l = { x, y, z, nx, nz };
    this.state.ladders.set(k, l);
    this.events.push(['l+', l]);
    this.reply(pl.id, { t: 'ladderPlaced' });
  }

  onRemoveLadder(pl, msg) {
    const l = this.state.ladders.get(String(msg.key));
    if (!l) return;
    if (Math.hypot(l.x + 0.5 - pl.p[0], l.y + 0.5 - pl.p[1] - 1, l.z + 0.5 - pl.p[2]) > 7) return this.fail(pl.id, 'Zu weit entfernt.');
    this.state.ladders.delete(String(msg.key));
    this.events.push(['l-', String(msg.key)]);
    this.reply(pl.id, { t: 'reward', items: { ladder: 1 }, n: 0, pickup: true });
  }

  // ------------------------------------------------------------------ Fackeln

  onPlaceTorch(pl, msg) {
    const x = msg.x | 0,
      y = msg.y | 0,
      z = msg.z | 0;
    const nx = Math.sign(msg.nx | 0),
      ny = Math.sign(msg.ny | 0),
      nz = Math.sign(msg.nz | 0);
    const w = this.state.world;
    const k = `${x},${y},${z}`;
    if (Math.abs(nx) + Math.abs(ny) + Math.abs(nz) !== 1 || ny < 0) return this.fail(pl.id, 'Fackeln nur an Wände oder auf den Boden setzen.');
    const id = w.getBlock(x, y, z);
    if (baseProtected(x, y, z)) return this.fail(pl.id, BASE_MSG);
    if (!w.gen.inBounds(x, z) || SOLID[id] || FLUID[id] || this.state.torches.has(k) || this.state.ladders.has(k) || this.isMachineCell(x, y, z)) return this.fail(pl.id, 'Hier ist kein Platz für eine Fackel.');
    if (!w.isSolid(x - nx, y - ny, z - nz)) return this.fail(pl.id, 'Die Fackel braucht einen festen Block.');
    if (Math.hypot(x + 0.5 - pl.p[0], y + 0.5 - pl.p[1] - 1, z + 0.5 - pl.p[2]) > 7) return this.fail(pl.id, 'Zu weit entfernt.');
    const t = { x, y, z, nx, ny, nz };
    this.state.torches.set(k, t);
    this.events.push(['tc+', t]);
    this.reply(pl.id, { t: 'torchPlaced' });
  }

  onRemoveTorch(pl, msg) {
    const t = this.state.torches.get(String(msg.key));
    if (!t) return;
    if (Math.hypot(t.x + 0.5 - pl.p[0], t.y + 0.5 - pl.p[1] - 1, t.z + 0.5 - pl.p[2]) > 7) return this.fail(pl.id, 'Zu weit entfernt.');
    this.state.torches.delete(String(msg.key));
    this.events.push(['tc-', String(msg.key)]);
    this.reply(pl.id, { t: 'reward', items: { torch: 1 }, n: 0, pickup: true });
  }

  dropTorch(k) {
    const t = this.state.torches.get(k);
    if (!t) return;
    this.state.torches.delete(k);
    this.events.push(['tc-', k]);
    this.spawnDrop('torch', 1, t.x, t.y, t.z);
  }

  dropLadder(k) {
    const l = this.state.ladders.get(k);
    if (!l) return;
    this.state.ladders.delete(k);
    this.events.push(['l-', k]);
    this.spawnDrop('ladder', 1, l.x, l.y, l.z);
  }

  /** FluidSim: Flüssigkeit läuft in eine Zelle -> Fackel wird weggespült (als Item, nicht zerstört) */
  onFluidEnter(x, y, z) {
    const k = `${x},${y},${z}`;
    if (this.state.torches.has(k)) this.dropTorch(k);
  }

  // ------------------------------------------------------------------ Eimer

  onBucket(pl, msg) {
    const w = this.state.world;
    const x = msg.x | 0,
      y = msg.y | 0,
      z = msg.z | 0;
    if (!w.gen.inBounds(x, z)) return this.fail(pl.id, 'Außerhalb des Abbaugebiets.');
    if (baseProtected(x, y, z)) return this.fail(pl.id, BASE_MSG);
    if (Math.hypot(x + 0.5 - pl.p[0], y + 0.5 - pl.p[1] - 1, z + 0.5 - pl.p[2]) > 7) return this.fail(pl.id, 'Zu weit entfernt.');
    const id = w.getBlock(x, y, z);
    if (msg.mode === 'fill') {
      if (!FLUID[id] || FLUID_LEVEL[id] !== 0) return this.fail(pl.id, 'Hier ist keine Quelle – nur Quellblöcke lassen sich schöpfen.');
      const fluid = FLUID[id] === 1 ? 'water' : 'lava';
      this.setBlock(x, y, z, 0);
      this.reply(pl.id, { t: 'bucket', fluid });
      this.bcast({ t: 'fx', k: 'bucket', x, y, z, fluid }, { includeLocal: true });
    } else {
      const fluid = msg.fluid === 'lava' ? 'lava' : 'water';
      if (SOLID[id] || (FLUID[id] && FLUID_LEVEL[id] === 0) || this.isMachineCell(x, y, z)) return this.fail(pl.id, 'Hier lässt sich nichts ausgießen.');
      const k = `${x},${y},${z}`;
      if (this.state.torches.has(k)) this.dropTorch(k);
      this.setBlock(x, y, z, fluidId(fluid, 0));
      this.reply(pl.id, { t: 'bucket', fluid: null, poured: fluid });
      this.bcast({ t: 'fx', k: 'bucket', x, y, z, fluid }, { includeLocal: true });
    }
  }

  // ------------------------------------------------------------------ Dynamit

  onDynamite(pl, msg) {
    if (!Array.isArray(msg.p) || !Array.isArray(msg.v)) return;
    const p = msg.p.map(Number),
      v = msg.v.map(Number);
    if (p.length !== 3 || v.length !== 3 || ![...p, ...v].every(Number.isFinite)) return;
    if (Math.hypot(p[0] - pl.p[0], p[1] - pl.p[1] - 1.6, p[2] - pl.p[2]) > 3) return;
    const sp = Math.hypot(...v);
    if (sp > DYNAMITE.speed * 1.2) return;
    const { land } = simulateThrow(this.state.world, p, v);
    const id = uid('x');
    this.blasts.push({ id, pl: pl.id, t: DYNAMITE.fuse, land, room: Math.max(0, msg.room | 0) });
    this.reply(pl.id, { t: 'dynamiteThrown' });
    this.bcast({ t: 'fx', k: 'dyn', id, p, v, by: pl.id }, { includeLocal: true });
  }

  explode(b) {
    const w = this.state.world;
    const [lx, ly, lz] = b.land;
    const r = DYNAMITE.radius;
    const items = {};
    /** selbst gesetzte Blöcke: genau ein Stück zurück, auch trotz Aufnahme-Filter (wie beim Abbauen) */
    const back = {};
    const found = [];
    let n = 0,
      cores = 0,
      deepest = 0;
    const cx = Math.floor(lx),
      cy = Math.floor(ly),
      cz = Math.floor(lz);
    for (let y = cy - 3; y <= cy + 3; y++)
      for (let z = cz - 3; z <= cz + 3; z++)
        for (let x = cx - 3; x <= cx + 3; x++) {
          if (Math.hypot(x + 0.5 - lx, y + 0.5 - ly, z + 0.5 - lz) > r) continue;
          const id = w.getBlock(x, y, z);
          const bl = BLOCKS[id];
          if (!id || !bl.solid || bl.unbreakable || w.gen.hardnessAt(x, y, z, id) > DYNAMITE.maxTier || !w.gen.inBounds(x, z) || baseProtected(x, y, z) || this.isMachineCell(x, y, z)) continue;
          if (bl.loot && lockedAt(this.state, this.cur, x, y, z)) continue;
          const own = this.state.placed.has(`${x},${y},${z}`);
          this.setBlock(x, y, z, 0);
          if (own) {
            if (bl.crop) addItems(back, harvest(bl.crop, bl.stage));
            else if (bl.drop && bl.drop !== 'none') back[bl.drop] = (back[bl.drop] || 0) + 1;
            deepest = Math.max(deepest, -1 - y);
            n++;
            continue;
          }
          if (bl.key === 'mineral') onMineral(this, this.players.get(b.pl), x, y, z);
          const deep = bl.loot && openDeepChest(this, this.players.get(b.pl), x, y, z);
          if (deep) cores += deep.cores;
          if (bl.loot) for (const [k, v] of Object.entries(deep?.items || lootItems(Math.random, this.state.world.gen, w.gen.sites?.hoardAt(x, y, z)))) items[k] = (items[k] || 0) + v;
          else if (bl.drop && bl.drop !== 'none') items[bl.drop] = (items[bl.drop] || 0) + 1;
          if (bl.key === 'treasure' || bl.key === 'duck' || bl.key === 'fossil') found.push(bl.key);
          if (bl.coreChance && Math.random() < bl.coreChance) cores++;
          deepest = Math.max(deepest, -1 - y);
          n++;
        }
    // Ausbeute: was in den Rucksack des Werfers passt, sonst als Items an der Explosionsstelle
    const pl = this.players.get(b.pl);
    if (pl) for (const k of Object.keys(items)) if (!pickupAllowed(pl.loadout.skip, k)) delete items[k];
    addItems(items, back);
    let room = pl ? b.room : 0;
    const given = {};
    for (const [k, amount] of Object.entries(items)) {
      const take = Math.min(amount, room);
      room -= take;
      if (take) given[k] = take;
      if (amount > take) this.spawnDrop(k, amount - take, cx, cy, cz);
    }
    if (n) {
      const st = this.state.stats;
      st.blocksMined += n;
      st.deepest = Math.max(st.deepest, deepest);
      this.statsDirty = true;
      if (cores) {
        this.state.economy.energyCores += cores;
        this.econDirty = true;
      }
    }
    const tm = n && this.teamOf(pl);
    if (tm) {
      tm.mined += n;
      tm.deepest = Math.max(tm.deepest, deepest);
    }
    if (pl) this.reply(pl.id, { t: 'reward', items: given, n, cores, found, blast: n, depth: deepest, dropped: itemsCount(given) < itemsCount(items) });
    this.bcast({ t: 'fx', k: 'boom', id: b.id, x: lx, y: ly, z: lz, n }, { includeLocal: true });
  }

  /** Client konnte Items nicht aufnehmen (Rucksack voll) -> vor ihm ablegen */
  onDropItems(pl, msg) {
    const items = this.sanitizeItems(msg.items);
    const x = Math.floor(pl.p[0]),
      y = Math.floor(pl.p[1] + 0.2),
      z = Math.floor(pl.p[2]);
    for (const [k, n] of Object.entries(items)) this.spawnDrop(k, n, x, y, z);
  }

  /** Ins gemeinsame Lager */
  toStorage(items) {
    addItems(this.state.economy.storage, items);
    this.econDirty = true;
  }

  /**
   * Erzeugnisse (Barren aus dem Schmelzofen): aufs Förderband, sonst in den eigenen Speicher.
   * @returns {boolean} false = bleibt im Speicher (Ausgang) der Maschine
   */
  addProduct(items, m) {
    for (const [k, n] of Object.entries(items)) {
      if (!k.endsWith('_bar')) continue; // Bretter, Ziegel, Glas und Bauteile sind keine Barren
      this.state.stats.bars = (this.state.stats.bars || 0) + n;
      this.statsDirty = true;
    }
    return !!m && !itemsCount(this.beltPortion(m, items));
  }

  /** In den eigenen Speicher der Maschine legen (kleiner Überlauf beim letzten Block ist erlaubt) */
  storeAdd(m, items) {
    addItems((m.out = m.out || {}), items);
  }

  /**
   * Warum eine Maschine ihre Ausbeute nicht loswird (null = alles gut).
   * key: das eine Erzeugnis (Ofen) – ohne key muss das Band alles annehmen, was kommen kann (Abbaumaschine).
   */
  outputBlocked(m, key = null) {
    if (storeUsed(m) < storeCap(m)) return null;
    const found = this.state.drops.size < DROP_MAX && this.beltNext(m);
    if (found) {
      const f = m.beltFilter || 'all',
        q = this.beltQueue(found);
      if (key ? this.onBelt(f, key) && !(q[key] > BELT_JAM) : f === 'all' && !Object.values(q).some((n) => n > BELT_JAM)) return null;
    }
    return `Speicher voll (${fmt(storeCap(m))}) – Ausbeute entnehmen, per Band ableiten oder Speicher ausbauen`;
  }

  addMachineOutput(items, block, m) {
    const eco = this.state.economy;
    // Aufnahme-Filter der Maschine: ausgeschlossene Rohstoffe werden verworfen (weder Band noch Speicher)
    if (m?.keepSkip?.length) {
      items = { ...items };
      for (const k of Object.keys(items)) if (!pickupAllowed(m.keepSkip, k)) delete items[k];
    }
    const rest = m ? this.beltPortion(m, items) : items;
    if (itemsCount(rest)) {
      if (m) this.storeAdd(m, rest);
      else this.toStorage(rest);
    }
    if (block.key === 'mineral' && m) onMineral(this, null, m.x, (m.headY | 0) - (m.mined || 0) % 97, m.z);
    if (block.coreChance && Math.random() < block.coreChance) eco.energyCores++;
    this.state.stats.machineBlocks = (this.state.stats.machineBlocks || 0) + 1;
    this.econDirty = true;
  }

  /** Sammelt alle Änderungen dieses Frames zu einem Paket mit neuer Revision */
  flush() {
    if (this.changedMachines.size) {
      for (const id of this.changedMachines) {
        const m = this.state.machines.get(id);
        // bat null = noch nie ein Akku drin (0 wäre ein leerer Akku); fare = bezahlter Erstflug, solange der Countdown läuft
        if (m)
          this.events.push(['ms', id, { headY: m.headY, fluid: m.fluid || null, vol: Math.round(m.vol || 0), flow: m.flow || 0, cooled: m.cooled || 0, dark: m.dark || 0, label: m.label, earned: m.earned, mined: m.mined, status: m.status, reason: m.reason, level: m.level, cur: m.cur || null, recipe: m.recipe || 'auto', slots: { ...(m.slots || {}) }, out: { ...(m.out || {}) }, off: m.off ? 1 : 0, prio: m.prio || 2, head: m.head || 0, store: m.store || 0, beltFilter: m.beltFilter || 'all', keepSkip: m.keepSkip || [], bat: Number.isFinite(m.bat) ? Math.round(m.bat) : null, charge: Math.round(m.charge || 0), ug: !!m.ug, fuel: m.fuel ? Math.round(m.fuel * 10) / 10 : 0, stage: m.stage || 0, seats: [...(m.seats || [])], dest: m.dest || null, launchAt: m.launchAt || 0, fare: m.fare || null, burned: m.burned || 0, target: m.target || null, progress: m.progress || 0 }]);
      }
      this.changedMachines.clear();
    }
    if (this.econDirty) {
      this.globalEvents.push(['eco', this.state.economy]);
      this.econDirty = false;
    }
    if (this.statsDirty) {
      this.globalEvents.push(['st', this.state.stats]);
      this.statsDirty = false;
    }
    // Welt-Ereignisse aus der Planeten-Liste herausnehmen (gehen an alle)
    if (this.events.some((e) => GLOBAL_EVENTS.has(e[0]))) {
      this.globalEvents.push(...this.events.filter((e) => GLOBAL_EVENTS.has(e[0])));
      this.events = this.events.filter((e) => !GLOBAL_EVENTS.has(e[0]));
    }
    if (this.events.length) {
      // Terrain/Items geändert -> wenige Sekunden später sichern (entprellt)
      if (this.events.some((e) => e[0] === 'b' || e[0] === 'd+' || e[0] === 'd-' || e[0] === 'l+' || e[0] === 'l-' || e[0] === 'tc+' || e[0] === 'tc-')) this.game.snapshots?.requestSave('Abbau', 30); // Abbau: gebündelt alle 30 s (Absturzschutz zusätzlich über den Wiederherstellungspunkt)
      this.state.meta.rev++;
      this.planetRev[this.cur] = this.state.meta.rev;
      const msg = { t: 'ev', rev: this.state.meta.rev, e: this.events };
      this.events = [];
      this.bcast(msg);
      this.game.snapshots?.markDirty();
    }
    if (this.globalEvents.length) {
      this.state.meta.rev++;
      const msg = { t: 'ev', rev: this.state.meta.rev, e: this.globalEvents };
      this.globalEvents = [];
      this.net.broadcast(msg);
      this.game.snapshots?.markDirty();
    }
  }

  // ------------------------------------------------------------------ Förderbänder

  /**
   * Förderband neben einer Maschine (Laufrichtung weg von der Maschine)?
   * Was der Band-Filter der Maschine erlaubt, landet als Items auf dem Band.
   * @returns die Items, die nicht aufs Band durften oder konnten (Stau) – sie gehen in den Speicher
   */
  beltPortion(m, items) {
    const found = this.beltNext(m);
    const f = m.beltFilter || 'all';
    if (!found || f === 'none' || this.state.drops.size >= DROP_MAX) return items;
    const rest = {},
      queued = this.beltQueue(found),
      dir = BELT_DIR[this.state.world.getBlock(found[0], found[2], found[1])];
    for (const [k, n] of Object.entries(items)) {
      // je Sorte: eine verstopfte Abzweigung für Kohle hält das Eisen nicht auf
      if (this.onBelt(f, k) && !(queued[k] > BELT_JAM)) this.spawnDrop(k, n, found[0], found[2] + 1, found[1], dir);
      else rest[k] = n;
    }
    return rest;
  }

  /** Lässt der Band-Filter einer Maschine diesen Rohstoff aufs Band? */
  onBelt(filter, key) {
    return filter === 'all' || (filter !== 'none' && sortMatches(filter, key));
  }

  /**
   * Was auf der ganzen Strecke hinter einem Bandanfang steht: { Rohstoff: Stück }.
   * Folgt dem Band um Kurven, über Stufen und hinter Sortierern in jede Abzweigung.
   */
  beltQueue([sx, sz, sy]) {
    const id = `${this.cur},${sx},${sy},${sz}`;
    const known = this.queues.get(id);
    if (known) return known;
    const w = this.state.world,
      sorters = this.state.sorters,
      cells = new Set(),
      todo = [[sx, sy, sz]];
    while (todo.length && cells.size < 500) {
      const [x, y, z] = todo.pop(),
        dir = BELT_DIR[w.getBlock(x, y, z)],
        k = `${x},${y + 1},${z}`;
      if (!dir || cells.has(k)) continue;
      cells.add(k);
      const nx = x + dir[0],
        nz = z + dir[1];
      if (sorters.has(`${nx},${y},${nz}`) || sorters.has(`${nx},${y + 1},${nz}`)) {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const b = BELT_DIR[w.getBlock(nx + dx, y, nz + dz)];
          if (b && b[0] === dx && b[1] === dz) todo.push([nx + dx, y, nz + dz]);
        }
      } else todo.push([nx, this.restY(nx, y + 1, nz) - 1, nz]);
    }
    const queued = {};
    for (const d of this.state.drops.values()) if (!d.mv && cells.has(`${Math.floor(d.x)},${d.y},${Math.floor(d.z)}`)) queued[d.k] = (queued[d.k] || 0) + d.n;
    this.queues.set(id, queued);
    return queued;
  }

  /**
   * Wegführendes Förderband neben der Maschine -> [x, z, y] oder null.
   * Das Band darf auf dem Boden liegen (Höhe der Maschine) oder im Boden eingelassen sein.
   */
  beltNext(m) {
    const s = MACHINES[m.type].size;
    const w = this.state.world;
    for (const y of [m.baseY + 1, m.baseY])
      for (let i = -1; i <= s; i++)
        for (const [x, z, ax, az] of [
          [m.x + i, m.z - 1, 0, -1],
          [m.x + i, m.z + s, 0, 1],
          [m.x - 1, m.z + i, -1, 0],
          [m.x + s, m.z + i, 1, 0],
        ]) {
          const dir = BELT_DIR[w.getBlock(x, y, z)];
          if (dir && dir[0] === ax && dir[1] === az && !SOLID[w.getBlock(x, y + 1, z)]) return [x, z, y];
        }
    return null;
  }

  /** Items auf Förderbändern bewegen und am Bandende abliefern */
  updateBelts(dt) {
    this.beltSync = (this.beltSync || 0) - dt;
    const sync = this.beltSync <= 0;
    if (sync) {
      this.beltSync = 0.2;
      this.beltSlot = ((this.beltSlot || 0) + 1) % 10;
    }
    // Fenster des Hosts verdeckt: ein Schritt ist dann bis zu 5 s lang. In kleinen Schritten rechnen,
    // sonst springen die Items über Kurven, Sortierer und Kisten hinweg
    const steps = Math.max(1, Math.ceil(dt * BELT_FAST * 2));
    for (let i = 1; i <= steps; i++) this.stepBelts(dt / steps, sync && i === steps);
  }

  /**
   * Ein Schritt aller Bänder (höchstens ein halber Block weit). Mitspieler rechnen selbst weiter: gemeldet wird nur,
   * was losfährt, abbiegt, fällt oder anhält – und bei sync jedes zehnte fahrende Item zum Angleichen.
   */
  stepBelts(dt, sync) {
    const w = this.state.world;
    /** stehende Items je Feld und Sorte – gleiche kommen auf einen Stapel */
    const still = new Map();
    let i = 0;
    for (const d of this.state.drops.values()) {
      const cx = Math.floor(d.x),
        cz = Math.floor(d.z);
      const under = w.getBlock(cx, d.y - 1, cz);
      const dir = BELT_DIR[under],
        SPEED = BELT_SPEED[under];
      if (!dir) {
        if (d.mv) this.dropRests(d);
        continue;
      }
      d.age = 0;
      const y0 = d.y;
      // zur Bandmitte ziehen
      if (dir[0]) d.z += (cz + 0.5 - d.z) * Math.min(1, dt * 6);
      else d.x += (cx + 0.5 - d.x) * Math.min(1, dt * 6);
      let nx = d.x + dir[0] * SPEED * dt,
        nz = d.z + dir[1] * SPEED * dt;
      // Vorderkante des Items erreicht die nächste Zelle?
      const fx = Math.floor(d.x + dir[0] * 0.55),
        fz = Math.floor(d.z + dir[1] * 0.55);
      if (fx !== cx || fz !== cz) {
        const res = this.beltDeliver(d, fx, d.y, fz, dir);
        if (res === 'gone') continue;
        if (res === 'blocked') {
          nx = d.x;
          nz = d.z;
        }
      }
      const moved = nx !== d.x || nz !== d.z;
      d.x = nx;
      d.z = nz;
      // in eine neue Zelle gerutscht: ggf. herunterfallen
      const ncx = Math.floor(d.x),
        ncz = Math.floor(d.z);
      if ((ncx !== cx || ncz !== cz) && !SOLID[w.getBlock(ncx, d.y - 1, ncz)]) d.y = this.restY(ncx, d.y, ncz);
      const vx = moved ? dir[0] * SPEED : 0,
        vz = moved ? dir[1] * SPEED : 0,
        was = d.mv;
      d.mv = moved ? 1 : 0;
      if (!moved) {
        const k = `${cx},${d.y},${cz},${d.k}`,
          o = still.get(k);
        if (o) {
          this.mergeDrop(o, d);
          continue;
        }
        still.set(k, d);
      }
      const due = moved && i++ % 10 === this.beltSlot;
      if (d.mv !== was || vx !== (d.vx || 0) || vz !== (d.vz || 0) || d.y !== y0 || (sync && due)) {
        d.vx = vx;
        d.vz = vz;
        this.events.push(['dm', d.id, +d.x.toFixed(2), d.y, +d.z.toFixed(2), vx, vz]);
      }
    }
  }

  /** n Stück vom Stapel d abgeliefert: 'gone' (alles) oder 'blocked' (der Rest wartet am Bandende) */
  tookFrom(d, n) {
    d.n -= n;
    if (d.n > 0) {
      this.events.push(['d~', d.id, d.n, d.y]);
      return 'blocked';
    }
    this.state.drops.delete(d.id);
    this.events.push(['d-', d.id]);
    return 'gone';
  }

  /**
   * Item erreicht die Zelle (x,y,z) vor dem Band.
   * @returns 'gone' (abgeliefert) | 'blocked' (Wand) | 'free' (weiterrollen)
   */
  beltDeliver(d, x, y, z, dir = [0, 0]) {
    const w = this.state.world;
    const id = w.getBlock(x, y, z);
    // Items fahren eine Ebene über dem Band. Kisten und Sortierer stehen meist auf Bandhöhe (y - 1),
    // manchmal auf Item-Höhe – beides annehmen.
    const at = (map) => {
      for (const yy of [y - 1, y]) if (map.has(`${x},${yy},${z}`)) return [`${x},${yy},${z}`, yy];
      return [null, y];
    };
    const [chestK] = at(this.state.chests);
    const [sorterK] = at(this.state.sorters);
    const remove = () => this.tookFrom(d, d.n);
    // Kiste: nimmt so viel, wie noch hineinpasst
    const chest = chestK && this.state.chests.get(chestK);
    if (chest) {
      const take = Math.min(d.n, CHEST_CAP - itemsCount(chest.items));
      if (take <= 0) return 'blocked';
      chest.items[d.k] = (chest.items[d.k] || 0) + take;
      this.events.push(['ch', chestK, chest.items, chest.by]);
      return this.tookFrom(d, take);
    }
    // Erzsortierer: passende Items zur Seite, Rest geradeaus – jeweils auf ein wegführendes Band
    if (sorterK) {
      const din = dir;
      const match = sortMatches(this.state.sorters.get(sorterK), d.k);
      const outs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => {
        if (dx === -din[0] && dz === -din[1]) return false; // nicht zurück
        const bd = BELT_DIR[w.getBlock(x + dx, y - 1, z + dz)];
        return bd && bd[0] === dx && bd[1] === dz && !SOLID[w.getBlock(x + dx, y, z + dz)];
      });
      const straight = outs.find(([dx, dz]) => dx === din[0] && dz === din[1]);
      const side = outs.find(([dx, dz]) => dx !== din[0] || dz !== din[1]);
      const out = match ? side : straight;
      if (!out) return 'blocked';
      d.x = x + out[0] + 0.5 - out[0] * 0.45;
      d.z = z + out[1] + 0.5 - out[1] * 0.45;
      const v = BELT_SPEED[w.getBlock(x + out[0], y - 1, z + out[1])];
      d.mv = 1;
      d.vx = out[0] * v;
      d.vz = out[1] * v;
      this.events.push(['dm', d.id, +d.x.toFixed(2), d.y, +d.z.toFixed(2), d.vx, d.vz]);
      return 'gone';
    }
    // Maschine: Schmelzofen nimmt Zutaten an
    for (const m of this.state.machines.values()) {
      const s = MACHINES[m.type].size;
      if (x < m.x || x >= m.x + s || z < m.z || z >= m.z + s || y <= m.baseY || y > m.baseY + 4) continue;
      if (m.type === 'terminal') return this.sellAt(m, d) ? remove() : 'blocked';
      // Maschine mit passendem Slot (Ofen: Erze & Kohle, Generator: Kohle, Wallbox: leere Akkus …)
      m.slots = m.slots || {};
      // so viel, wie noch in den Slot passt – ein größerer Stapel würde sonst für immer davor stehen
      const take = Math.min(d.n, slotSpec(m).accepts(d.k) - (m.slots[d.k] || 0));
      if (take <= 0) return 'blocked';
      m.slots[d.k] = (m.slots[d.k] || 0) + take;
      if (m.status !== 'active' && !m.off) m.status = 'active';
      this.changedMachines.add(m.id);
      return this.tookFrom(d, take);
    }
    // Stationsgebäude: Lager bzw. Verkauf
    {
      const env = this;
      if (env.stationDist('storage', x + 0.5, z + 0.5, y) < 0.6) {
        this.toStorage({ [d.k]: d.n });
        return remove();
      }
      if (env.stationDist('sell', x + 0.5, z + 0.5, y) < 0.6) {
        const v = itemsValue(tradeable({ [d.k]: d.n }));
        const eco = this.state.economy;
        if (v) {
          eco.credits += v;
          eco.totalEarned += v;
          this.econDirty = true;
        } else addItems(eco.storage, { [d.k]: d.n });
        return remove();
      }
    }
    return SOLID[id] ? 'blocked' : 'free';
  }

  /** Verkaufsterminal: verkauft, was per Band ankommt (braucht Strom) */
  sellAt(m, d) {
    if (m.off || machinePower(this.state.machines, m).speed <= 0) return false;
    const eco = this.state.economy;
    const v = itemsValue(tradeable({ [d.k]: d.n }));
    if (v) {
      eco.credits += v;
      eco.totalEarned += v;
      m.earned = (m.earned || 0) + v;
      m.mined = (m.mined || 0) + d.n;
      this.production.stats.add(d.k, 0, 0, d.n);
      this.changedMachines.add(m.id);
    } else addItems(eco.storage, { [d.k]: d.n }); // Ausrüstung wird nicht verkauft
    this.econDirty = true;
    return true;
  }

  // ------------------------------------------------------------------ fallende Blöcke

  /** Prüft gesammelte Zellen: Sand/Kies ohne festen Untergrund beginnt zu fallen */
  processFallChecks() {
    const w = this.state.world;
    let budget = 96;
    while (this.fallChecks.length && budget-- > 0 && this.falling.length < 400) {
      const [x, y, z] = this.fallChecks.shift();
      const id = w.getBlock(x, y, z);
      if (!GRAVITY[id] || SOLID[w.getBlock(x, y - 1, z)]) continue;
      const fid = ++this.fallSeq;
      // own: selbst gesetzt – das bleibt der Block auch nach dem Fallen (sonst gäbe er beim Abbau mehr als ein Stück)
      this.falling.push({ fid, id, x, z, y, vy: 0, own: this.state.placed.has(`${x},${y},${z}`) });
      this.events.push(['fb', fid, x, y, z, id]);
      if (this.cur === this.home) this.game.falling?.start(fid, x, y, z, id);
      this.setBlock(x, y, z, 0); // stößt die Prüfung der Nachbarn (Säule darüber) an
    }
  }

  updateFalling(dt) {
    if (this.fallChecks.length) this.processFallChecks();
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.vy = Math.min(30, f.vy + 25 * dt);
      const ny = f.y - f.vy * dt;
      const land = this.landing(f, ny);
      if (land === null) {
        f.y = ny;
        continue;
      }
      this.falling.splice(i, 1);
      this.landFalling(f, land);
    }
  }

  /** Höhe, auf der ein fallender Block auf dem Weg bis ny aufschlägt (null = er fällt weiter) */
  landing(f, ny) {
    const w = this.state.world,
      bottom = -w.gen.coreDepth - 2;
    for (let c = Math.ceil(f.y) - 1; c >= Math.floor(ny); c--) if (c < bottom || SOLID[w.getBlock(f.x, c, f.z)]) return c + 1;
    return null;
  }

  /**
   * Vor jedem Speichern: Sand und Kies, die gerade fallen, landen sofort. Unterwegs stehen sie nirgends in der Welt
   * und wären nach dem Laden verschwunden. Danach haben auch die Mitspieler denselben Stand.
   */
  settle() {
    for (const key of new Set([this.home, ...Object.keys(this.pctx)])) {
      const c = this.pctx[key];
      if (c && !c.falling.length && !c.fallChecks.length) continue;
      this.withPlanet(key, () => {
        for (let i = 0; i < 400 && (this.falling.length || this.fallChecks.length); i++) {
          this.processFallChecks();
          // von unten nach oben, damit jeder Block auf dem vorigen zu liegen kommt
          for (const f of this.falling.splice(0).sort((a, b) => a.y - b.y)) this.landFalling(f, this.landing(f, -Infinity));
        }
        this.flush();
      });
    }
  }

  landFalling(f, y) {
    const w = this.state.world;
    while (SOLID[w.getBlock(f.x, y, f.z)]) y++;
    this.events.push(['fl', f.fid, y]);
    if (this.cur === this.home) this.game.falling?.land(f.fid, y);
    const block = BLOCKS[f.id];
    // Spieler oder Maschine im Weg -> zerfällt zu einem Item (niemand wird eingeschlossen)
    const hitsPlayer = this.playersOn(this.cur).some((pl) => pl.p && Math.abs(pl.p[0] - (f.x + 0.5)) < 0.8 && Math.abs(pl.p[2] - (f.z + 0.5)) < 0.8 && pl.p[1] < y + 1 && pl.p[1] + 1.8 > y);
    if (hitsPlayer || this.isMachineCell(f.x, y, f.z)) {
      this.spawnDrop(block.drop, 1, f.x, y, f.z);
      return;
    }
    const k = `${f.x},${y},${f.z}`;
    this.dropTorch(k);
    this.dropLadder(k);
    this.setBlock(f.x, y, f.z, f.id);
    if (f.own) this.markPlaced(f.x, y, f.z);
  }

  /** Spielt gerade jemand aktiv? (Bewegung, Umsehen oder Aktion in den letzten AFK_LIMIT ms) */
  anyoneActive() {
    const now = performance.now();
    for (const pl of this.players.values()) if (now - (pl.lastActive || 0) < AFK_LIMIT) return true;
    return false;
  }

  update(dt) {
    // Maschinen arbeiten nur, solange jemand aktiv spielt (keine Offline-/AFK-Produktion)
    const active = this.anyoneActive();
    if (!active !== !!this.state.paused) {
      this.state.paused = !active;
      this.globalEvents.push(['pause', !active]);
      this.notice(active ? '▶ Maschinen laufen wieder.' : '⏸ Maschinen pausiert – niemand spielt gerade aktiv.');
    }
    for (const pl of this.players.values()) {
      const t = pl.profileId && this.state.team?.[pl.profileId];
      if (t) t.playS += dt;
      else this.teamOf(pl);
    }
    this._queueT = (this._queueT ?? 0) - dt;
    if (this._queueT <= 0) {
      this._queueT = 0.5;
      this.queues.clear();
    }
    this._teamT = (this._teamT ?? 5) - dt;
    if (this._teamT <= 0) {
      this._teamT = 5;
      this.broadcastTeam();
      this.teamDirty = false;
    }
    // Tag-/Nacht-Zyklus (Host ist die Uhr, gilt auf allen Planeten)
    const meta = this.state.meta;
    const prevTime = Number.isFinite(meta.dayTime) ? meta.dayTime : DAY_START;
    meta.dayTime = (prevTime + dt) % DAY_LEN;
    if (meta.dayTime < prevTime) meta.day = (meta.day || 0) + 1;
    if (!this.adventure) this.ensureContracts();
    // Planet des Hosts, dann die Planeten, auf denen gerade Mitspieler sind
    this.updatePlanet(dt, active);
    for (const key of this.otherPlanets()) this.withPlanet(key, () => this.updatePlanet(dt, active));
    if (this.adventure) this.adventure.update(dt);
    else this.worldEvents.tickTrader(dt);
    this.flush();
    if (this.moving) {
      const msg = this.moving;
      this.moving = null;
      this.game.onFlight(msg, () => this.moveHome(msg.planet));
    }
    // Spielerpositionen verteilen (jeder sieht nur die Spieler auf seinem Planeten)
    this.posTimer -= dt;
    if (this.posTimer <= 0 && this.net.peers.size) {
      this.posTimer = 1 / GameConfig.net.posRate;
      const lists = {};
      for (const p of this.players.values()) (lists[this.planetOf(p)] ||= []).push([p.id, +p.p[0].toFixed(2), +p.p[1].toFixed(2), +p.p[2].toFixed(2), +p.yaw.toFixed(3), +p.pitch.toFixed(3), p.m, this.toolCode(p), p.c]);
      for (const p of this.players.values()) if (p.id !== this.net.localId) this.net.sendTo(p.id, { t: 'players', l: lists[this.planetOf(p)] || [] }, true);
      // auch die eigene Ansicht des Hosts aktualisieren (Avatare der Mitspieler)
      this.game.remotePlayers.applyList(lists[this.home] || [], this.net.localId);
    }
  }

  /** Simulation eines Planeten (this.state zeigt auf ihn) */
  updatePlanet(dt, active) {
    if (active) this.production.tick(dt);
    // Produktionsübersicht: alle 5 Sekunden Waren pro Minute an alle auf diesem Planeten
    this.prodSync = (this.prodSync || 0) - dt;
    if (this.prodSync <= 0 && this.state.machines.size) {
      this.prodSync = 5;
      const l = this.production.stats.perMinute();
      if (this.cur === this.home) this.state.prod = l;
      this.bcast({ t: 'prod', l });
    }
    this.updateFalling(dt);
    this.updateBelts(dt);
    // Wetter: der Host würfelt je Planet, alle anderen bekommen nur die Art
    const meta = this.state.meta;
    const planet = this.cur;
    let wx = meta.weather;
    // unbekannte Art oder Wetter eines anderen Planeten (nach einer Reise) -> klar
    if (!wx || !WEATHERS[wx.k] || (WEATHERS[wx.k].planet && WEATHERS[wx.k].planet !== planet)) {
      wx = meta.weather = { k: 'clear', t: weatherDuration('clear') };
      setWeatherKind('clear');
    }
    wx.t -= dt;
    let wxChanged = false;
    if (wx.t <= 0) {
      const k = nextWeather(wx.k, Math.random, planet);
      meta.weather = { k, t: weatherDuration(k) };
      setWeatherKind(k);
      wxChanged = true;
    }
    this.timeSync = (this.timeSync || 0) - dt;
    if ((this.timeSync <= 0 || wxChanged) && this.net.peers.size) {
      this.timeSync = 10;
      this.bcast({ t: 'time', v: +meta.dayTime.toFixed(2), d: meta.day || 0, w: meta.weather.k });
    }
    this.fluids.update(dt);
    this.growSaplings(dt);
    this.updateFishing(dt);
    if (!this.adventure) this.worldEvents.update(dt);
    this.updateRocket();
    // Dynamit
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      b.t -= dt;
      if (b.t <= 0) {
        this.blasts.splice(i, 1);
        this.explode(b);
      }
    }
    // Liegende Items verschwinden nach einer Weile (nur während gehostet wird)
    for (const d of this.state.drops.values()) {
      d.age += dt;
      if (d.age > DROP_DESPAWN_S) {
        this.state.drops.delete(d.id);
        this.events.push(['d-', d.id]);
      }
    }
    this.flush();
  }

  // ------------------------------------------------------------------ Nachrichten

  reply(id, msg) {
    this.net.sendTo(id, msg);
  }
  fail(id, text) {
    this.net.sendTo(id, { t: 'fail', msg: text });
  }
  notice(text, except = null) {
    this.net.broadcast({ t: 'notice', text }, { includeLocal: true, except });
  }

  onMessage(id, msg) {
    if (!msg || typeof msg.t !== 'string') return;
    if (msg.t === 'hello') return this.onHello(id, msg);
    const pl = this.players.get(id);
    if (!pl) return; // noch nicht angemeldet
    // Sitzung wird beendet: Endstand ist (bzw. wird gerade) gespeichert -> keine Änderungen mehr annehmen
    if (this.game.exiting && msg.t !== 'snapAck' && msg.t !== 'bye' && msg.t !== 'pos') return;
    // Schlüssel wie „constructor“ gibt es in jeder Nachschlagetabelle – sie würden z. B. das Guthaben zerstören
    if (msg.t !== 'chat' && msg.t !== 'waypoint') for (const k in msg) if (typeof msg[k] === 'string' && msg[k] in Object.prototype) return;
    if (!PASSIVE_MSGS.has(msg.t)) pl.lastActive = performance.now();
    return this.withPlanet(this.planetOf(pl), () => this.handle(id, msg, pl));
  }

  handle(id, msg, pl) {
    try {
      const right = rightFor(msg);
      if (right && id !== this.net.localId && !allowed(this.state.meta, pl.profileId, right)) {
        const why = `Der Host hat dir „${RIGHTS[right].name}“ nicht erlaubt.`;
        // wer weitergräbt, soll nicht mit Meldungen überschüttet werden
        const quiet = performance.now() - (pl.deniedAt || -1e9) < 3000;
        if (!quiet) pl.deniedAt = performance.now();
        if (msg.t === 'mine') return this.reply(id, { t: 'mineFail', x: msg.x, y: msg.y, z: msg.z, why: quiet ? '' : why });
        return quiet ? undefined : this.fail(id, why);
      }
      if (this.adventure?.handle(pl, msg)) return;
      switch (msg.t) {
        case 'pos':
          // aktiv = bewegt sich, sieht sich um oder baut ab
          if (msg.m || (Array.isArray(msg.p) && pl.p && Math.hypot(msg.p[0] - pl.p[0], msg.p[1] - pl.p[1], msg.p[2] - pl.p[2]) > 0.05) || Math.abs((+msg.yaw || 0) - (pl.yaw || 0)) > 0.01 || Math.abs((+msg.pitch || 0) - (pl.pitch || 0)) > 0.01) pl.lastActive = performance.now();
          if (Array.isArray(msg.p) && msg.p.length === 3 && msg.p.every(Number.isFinite)) {
            pl.p = msg.p;
            pl.loading = false;
          }
          pl.yaw = +msg.yaw || 0;
          pl.pitch = +msg.pitch || 0;
          pl.m = msg.m ? 1 : 0;
          // in einer Rakete: Platz in der Kabine [Rampe, x, y, z, Sitz], damit die Figur auch beim Flug genau dort steht
          pl.c = Array.isArray(msg.c) && typeof msg.c[0] === 'string' && msg.c.length === 5 && msg.c.slice(1, 4).every((v) => Number.isFinite(v) && Math.abs(v) < 5) && Number.isInteger(msg.c[4]) && msg.c[4] >= 0 && msg.c[4] <= SEATS ? msg.c : undefined;
          break;
        case 'loadout':
          // Werkzeug-Stufen bestimmt der Host (Käufe, im Abenteuer das Level des Helden); vom Client übernommen werden nur Auswahl & Upgrades
          pl.loadout = normalizeLoadout({ tools: this.toolsOf(pl), active: msg.active, upgrades: msg.upgrades, areaSel: msg.areaSel, skip: msg.skip });
          break;
        case 'mine':
          return this.onMine(pl, msg);
        case 'pickup':
          return this.onPickup(pl, msg);
        case 'placeLadder':
          return this.onPlaceLadder(pl, msg);
        case 'placeTorch':
          return this.onPlaceTorch(pl, msg);
        case 'removeTorch':
          return this.onRemoveTorch(pl, msg);
        case 'bucket':
          return this.onBucket(pl, msg);
        case 'dynamite':
          return this.onDynamite(pl, msg);
        case 'removeLadder':
          return this.onRemoveLadder(pl, msg);
        case 'dropItems':
          return this.onDropItems(pl, msg);
        case 'sell':
          return this.onSell(pl, msg);
        case 'sellStorage':
          return this.onSellStorage(pl, msg);
        case 'deliver':
          return this.onDeliver(pl, msg);
        case 'deposit':
          return this.onDeposit(pl, msg);
        case 'withdraw':
          return this.onWithdraw(pl, msg);
        case 'buy':
          return this.onBuy(pl, msg);
        case 'pcolor':
          return this.onColor(pl, msg);
        case 'plook':
          return this.onLook(pl, msg);
        case 'placeMachine':
          return this.onPlaceMachine(pl, msg);
        case 'removeMachine':
          return this.onRemoveMachine(pl, msg);
        case 'packStation':
          return this.onPackStation(pl, msg);
        case 'placeStation':
          return this.onPlaceStation(pl, msg);
        case 'upgradeMachine':
          return this.onUpgradeMachine(pl, msg);
        case 'mhead':
          return this.onMachineHead(pl, msg);
        case 'mslot':
          return this.onMachineSlot(pl, msg);
        case 'mstore':
          return this.onMachineStore(pl, msg);
        case 'machineRecipe':
          return this.onMachineRecipe(pl, msg);
        case 'mlabel':
          return this.onMachineLabel(pl, msg);
        case 'mport':
          return this.onTeleporter(pl, msg);
        case 'mpower':
          return this.onMachinePower(pl, msg);
        case 'placeBlock':
          return this.onPlaceBlock(pl, msg);
        case 'door':
          return this.onDoor(pl, msg);
        case 'ping':
          return this.onPing(pl, msg);
        case 'ancient':
        case 'stride': {
          // Stand eines Urwesens oder Reittiers: nur prüfen und an die anderen auf demselben Planeten weitergeben
          const m = (msg.t === 'ancient' ? cleanShare : cleanStride)(msg);
          if (m) this.bcast({ ...m, from: pl.id }, { includeLocal: true, except: pl.id, unreliable: true });
          return;
        }
        case 'rights':
          return this.onRights(pl, msg);
        case 'sitePower':
          return onPower(this, pl, msg);
        case 'siteSong':
          return onSong(this, pl, msg);
        case 'siteBridge':
          return onBridge(this, pl, msg);
        case 'deep':
          return onDeep(this, pl, msg);
        case 'resident':
          return onResident(this, pl, msg);
        case 'trade':
          return this.worldEvents.trade(pl, msg);
        case 'planBuild':
          return buildPlan(this, pl, msg);
        case 'fishCast':
          return this.onFishCast(pl, msg);
        case 'fishPull':
          return this.onFishPull(pl, msg);
        case 'rstage':
        case 'rfuel':
        case 'rseat':
        case 'rdest':
        case 'rlaunch':
          return this.onRocket(pl, msg);
        case 'chestPut':
          return this.onChestPut(pl, msg);
        case 'chestTake':
          return this.onChestTake(pl, msg);
        case 'chestShip':
          return this.onChestShip(pl, msg);
        case 'research':
          return this.onResearch(pl, msg);
        case 'coat':
          return this.onCoat(pl, msg);
        case 'retireUpgrade':
          return this.onRetireUpgrade(pl, msg);
        case 'waypoint':
          return this.onWaypoint(pl, msg);
        case 'travel':
          return this.onTravel(pl, msg);
        case 'sorterFilter': {
          const k = String(msg.k);
          const f = String(msg.f || '');
          if (!this.state.sorters.has(k)) return;
          if (!SORT_FILTERS[f] && !(f.startsWith('res:') && RESOURCES[f.slice(4)])) return;
          this.state.sorters.set(k, f);
          this.events.push(['so', k, f]);
          return;
        }
        case 'animal':
          return onAnimal(this, pl, msg);
        case 'sign': {
          const k = String(msg.k);
          const [x, y, z] = k.split(',').map(Number);
          if (!this.state.signs.has(k) || Math.hypot(x + 0.5 - pl.p[0], y - pl.p[1] - 1, z + 0.5 - pl.p[2]) > 9) return;
          const s = String(msg.s || '').split('\n').slice(0, 4).map((l) => l.slice(0, 18)).join('\n');
          this.state.signs.set(k, s);
          this.events.push(['sg', k, s]);
          return;
        }
        case 'chat': {
          const text = String(msg.text || '').slice(0, 200).trim();
          if (text) this.net.broadcast({ t: 'chat', from: pl.name, color: pl.color, text }, { includeLocal: true });
          break;
        }
        case 'achievement':
          return this.onAchievement(pl, msg);
        case 'questDone':
          return this.onQuestDone(pl, msg);
        case 'snapAck':
          this.game.snapshots?.onAck(id, msg);
          break;
        case 'bye':
          this.net.kick(id);
          this.removePlayer(id, 'verlassen');
          break;
      }
    } catch (e) {
      console.error('[host] Fehler bei', msg.t, e);
    }
  }

  onHello(id, msg) {
    if (msg.protocol !== PROTOCOL_VERSION) {
      this.reply(id, { t: 'error', msg: 'Unterschiedliche Spielversionen – bitte beide Spieler aktualisieren.' });
      return;
    }
    if (msg.profileId && this.kickedProfiles.has(msg.profileId)) {
      this.reply(id, { t: 'error', msg: 'Der Host hat dich aus dieser Sitzung entfernt.' });
      return;
    }
    // noch als alte Verbindung da (Leitung war kurz weg)? Die wird gleich ersetzt und belegt keinen Platz
    const back = [...this.players].some(([pid, p]) => pid !== this.net.localId && p.profileId && p.profileId === msg.profileId);
    if (this.players.size >= GameConfig.net.maxPlayers && !this.players.has(id) && !back) {
      this.reply(id, { t: 'error', msg: 'Die Welt ist voll.' });
      return;
    }
    const meta = this.state.meta;
    // Versionsschutz: hat der Client einen NEUEREN Stand dieser Welt, muss er das bestätigen
    if (msg.worldId === meta.worldId && typeof msg.localRev === 'number' && msg.localRev > meta.rev && !msg.force) {
      this.reply(id, { t: 'versionConflict', hostRev: meta.rev, yourRev: msg.localRev, hostName: this.game.profile.name, worldName: meta.name });
      this.notice(`${msg.name} besitzt einen neueren Stand dieser Welt (rev ${msg.localRev} > ${meta.rev}).`);
      return;
    }
    // Gleiches Profil doppelt -> alte Verbindung ersetzen (Wiederverbindung)
    for (const [pid, p] of this.players) {
      if (pid !== id && pid !== this.net.localId && p.profileId === msg.profileId) {
        this.net.kick(pid);
        this.removePlayer(pid, 'neu verbunden');
      }
    }
    this.flush();
    // Auf welchem Planeten ist der Spieler zuletzt gewesen? (Mitspieler können woanders sein als der Host)
    const where = this.state.planets.players?.[msg.profileId];
    const planet = id !== this.net.localId && where && PLANET_BY_KEY[where] && this.state.planets.unlocked.includes(where) ? where : this.home;
    if (msg.profileId && where !== planet) {
      (this.state.planets.players ||= {})[msg.profileId] = planet;
      this.planetsChanged();
    }
    const welcome = this.withPlanet(planet, () => {
      const pl = this.addPlayer(id, msg);
      pl.planet = planet;
      pl.loading = true; // wo er wirklich steht, meldet er erst nach dem Laden (pos)
      return { pl, world: this.state.serialize() };
    });
    const pl = welcome.pl;
    // was der Spieler schon hat, nicht noch einmal nachsenden
    pl.pdSent = { ...this.planetRev };
    this.reply(id, {
      t: 'welcome',
      you: id,
      color: pl.color,
      world: welcome.world,
      players: [...this.players.values()].map((p) => this.publicPlayer(p)),
      hostName: this.game.profile.name,
    });
    this.net.broadcast({ t: 'playerJoin', player: this.publicPlayer(pl) }, { includeLocal: true, except: id });
  }

  onMine(pl, msg) {
    const world = this.state.world;
    const x = msg.x | 0,
      y = msg.y | 0,
      z = msg.z | 0;
    const id = world.getBlock(x, y, z);
    const block = BLOCKS[id];
    const stats = playerStats(pl.loadout);
    const rejected = (why) => this.reply(pl.id, { t: 'mineFail', x, y, z, why });
    if (!id || block.unbreakable) return rejected('');
    if (baseProtected(x, y, z)) return rejected(BASE_MSG);
    const shut = block.loot && lockedAt(this.state, this.cur, x, y, z);
    if (shut) return rejected(shut);
    const check = mineCheck(stats.tool, block, world.gen.hardnessAt(x, y, z, id));
    if (!check.ok) return rejected(check.why);
    const ex = pl.p[0],
      ey = pl.p[1] + GameConfig.player.eye,
      ez = pl.p[2];
    const dist = Math.hypot(x + 0.5 - ex, y + 0.5 - ey, z + 0.5 - ez);
    if (dist > stats.reach + 2.5) return rejected('Zu weit entfernt');

    // Abbaufläche senkrecht zur getroffenen Fläche
    const cells = [[x, y, z]];
    const r = stats.area;
    if (r > 0) {
      // Schacht nach unten/oben: feste Mitte (der getroffene Block muss in der Fläche liegen) und bis zu 3 übersprungene Lagen
      const sh = Array.isArray(msg.shaft) && msg.shaft.length === 3 && msg.shaft.every(Number.isInteger) && Math.abs(msg.shaft[0] - x) <= r && Math.abs(msg.shaft[1] - z) <= r ? msg.shaft : null;
      const axis = sh ? 1 : msg.nx ? 0 : msg.nz ? 2 : 1;
      const mid = sh ? [sh[0], y, sh[1]] : [x, y, z];
      const skip = sh ? Math.max(-3, Math.min(3, sh[2] - y)) : 0;
      for (let l = 0; l <= Math.abs(skip); l++)
        for (let a = -r; a <= r; a++)
          for (let b = -r; b <= r; b++) {
            const c = [...mid];
            if (l) c[1] += l * Math.sign(skip);
            c[(axis + 1) % 3] += a;
            c[(axis + 2) % 3] += b;
            if (c[0] !== x || c[1] !== y || c[2] !== z) cells.push(c);
          }
    }

    const items = {};
    /** selbst gesetzte Blöcke (kommen immer zurück) */
    const back = {};
    /** abgebaute Blöcke je Art (für die Aufträge) */
    const mined = {};
    const found = [];
    let n = 0,
      cores = 0,
      hard = 0;
    for (const [cx, cy, cz] of cells) {
      const bid = world.getBlock(cx, cy, cz);
      const b = BLOCKS[bid];
      const can = !!bid && mineCheck(stats.tool, b, world.gen.hardnessAt(cx, cy, cz, bid)).ok;
      if (bid && SOLID[bid] && !b.unbreakable && !can) hard = bid;
      if (!can || !world.gen.inBounds(cx, cz) || baseProtected(cx, cy, cz)) continue;
      if (this.isMachineCell(cx, cy, cz) || (b.loot && lockedAt(this.state, this.cur, cx, cy, cz))) continue;
      const wasPlaced = this.state.placed.has(`${cx},${cy},${cz}`);
      this.setBlock(cx, cy, cz, 0);
      mined[b.key] = (mined[b.key] || 0) + 1;
      if (b.crop) {
        addItems(back, harvest(b.crop, b.stage));
        n++;
        continue;
      }
      if (wasPlaced) {
        // selbst gesetzter Block: genau 1 Stück zurück, keine Funde / Energiekerne (auch trotz Aufnahme-Filter)
        back[b.drop] = (back[b.drop] || 0) + 1;
        n++;
        continue;
      }
      if (b.loot) {
        // Schatztruhe: Beute statt Block
        const hoard = world.gen.sites?.hoardAt(cx, cy, cz),
          deep = openDeepChest(this, pl, cx, cy, cz);
        for (const [k, v] of Object.entries(deep?.items || lootItems(Math.random, this.state.world.gen, hoard))) items[k] = (items[k] || 0) + v;
        if (deep) cores += deep.cores;
        else if (hoard) {
          cores += 5;
          this.notice(`${pl.name} hat den großen Schatz gefunden: ${world.gen.sites.near('large', cx, cz).name}!`);
        } else if (Math.random() < 0.3) cores++;
      } else {
        const amount = b.type === 'loot' ? 1 : 1 + Math.floor(stats.yieldChance) + (Math.random() < stats.yieldChance % 1 ? 1 : 0);
        items[b.drop] = (items[b.drop] || 0) + amount;
      }
      if (b.key === 'mineral') onMineral(this, pl, cx, cy, cz);
      // Laub: ab und zu ein Setzling
      if (b.type === 'leaves' && Math.random() < 0.08) items.sapling = (items.sapling || 0) + 1;
      if (b.key === 'treasure' || b.key === 'duck' || b.key === 'fossil') found.push(b.key);
      if (b.key === 'amber' && Math.random() < 0.05) found.push('mosquito');
      if (b.coreChance && Math.random() < b.coreChance) cores++;
      n++;
    }
    delete items.none; // Laub ergibt nichts
    if (!n) return rejected('');
    this.adventure?.onMined(pl, items);
    // Aufnahme-Filter des Spielers: ausgeschlossene Rohstoffe werden nicht aufgenommen (und bleiben nicht liegen)
    for (const k of Object.keys(items)) if (!pickupAllowed(pl.loadout.skip, k)) delete items[k];
    addItems(items, back);
    delete items.none;
    // Was nicht in den Rucksack passt, bleibt als Item liegen (wie in Minecraft)
    let room = msg.room === undefined ? Infinity : Math.max(0, msg.room | 0);
    const given = {};
    for (const [k, amount] of Object.entries(items)) {
      const take = Math.min(amount, room);
      room -= take;
      if (take) given[k] = take;
      if (amount > take) this.spawnDrop(k, amount - take, x, y, z);
    }
    const st = this.state.stats;
    st.blocksMined += n;
    st.deepest = Math.max(st.deepest, -1 - y);
    this.statsDirty = true;
    const tm = this.teamOf(pl);
    if (tm) {
      tm.mined += n;
      tm.deepest = Math.max(tm.deepest, -1 - y);
    }
    if (cores) {
      this.state.economy.energyCores += cores;
      this.econDirty = true;
    }
    if (found.includes('duck')) this.notice(`🦆 ${pl.name} hat das Quietscheentchen gefunden! Quack!`, pl.id);
    this.reply(pl.id, { t: 'reward', items: given, n, cores, found, hard, block: block.key, mined, depth: -1 - y, dropped: Object.keys(given).length < Object.keys(items).length || itemsCount(given) < itemsCount(items) });
    this.bcast({ t: 'fx', k: 'break', x, y, z, id, n, by: pl.id }, { includeLocal: true });
  }

  /** Belohnungen (Credits für die gemeinsame Kasse) – pro Spieler & Sitzung nur einmal */
  claim(pl, key) {
    pl.claimed = pl.claimed || new Set();
    if (pl.claimed.has(key)) return false;
    pl.claimed.add(key);
    return true;
  }

  onAchievement(pl, msg) {
    const a = ACH_BY_ID[msg.id];
    if (!a || !this.claim(pl, 'a:' + a.id)) return;
    if (a.reward) {
      this.state.economy.credits += a.reward;
      this.econDirty = true;
    }
    this.notice(`${a.icon} ${pl.name}: Errungenschaft „${a.name}“`, pl.id);
  }

  onQuestDone(pl, msg) {
    const q = QUEST_BY_ID[String(msg.id)];
    if (!q || !this.claim(pl, 'q:' + q.id)) return;
    this.state.economy.credits += q.reward;
    this.econDirty = true;
  }

  isMachineCell(x, y, z) {
    for (const m of this.state.machines.values()) {
      const s = MACHINES[m.type].size;
      if (x >= m.x && x < m.x + s && z >= m.z && z < m.z + s && y > m.baseY && y <= m.baseY + 4) return true;
    }
    return false;
  }

  nearStation(pl, key, extra = 2.5) {
    // Gebäude-Grundfläche (+2 m) plus Toleranz für Positions-Verzögerung
    return this.stationDist(key, pl.p[0], pl.p[2], pl.p[1]) <= 2 + extra;
  }

  sanitizeItems(items) {
    const out = {};
    for (const [k, n] of Object.entries(items || {})) {
      const v = Math.floor(+n);
      if (v > 0 && v < 1e9) out[k] = v;
    }
    return out;
  }

  /** Neue Lieferaufträge bei Tageswechsel (oder wenn noch keine existieren) */
  ensureContracts() {
    const eco = this.state.economy;
    const day = this.state.meta.day || 0;
    if (eco.contracts && eco.contracts.day === day) return;
    const first = !eco.contracts;
    eco.contracts = { day, done: eco.contracts?.done || 0, list: generateContracts(this.state.meta.seed, day, this.state.stats.deepest || 0, [...this.state.machines.values()].some((m) => MACHINES[m.type]?.kind === 'smelter'), planetByKey(this.state.meta.planet).layers) };
    this.econDirty = true;
    if (!first) this.notice('📋 Neuer Tag – neue Lieferaufträge an der Verkaufsstation!');
  }

  onDeliver(pl, msg) {
    if (!this.nearStation(pl, 'sell')) return this.fail(pl.id, 'Du musst an der Verkaufsstation stehen.');
    const eco = this.state.economy;
    const c = eco.contracts?.list.find((x) => x.id === msg.id);
    if (!c) return this.fail(pl.id, 'Diesen Auftrag gibt es nicht mehr.');
    if (c.done) return this.fail(pl.id, `Auftrag bereits erfüllt (${c.by}).`);
    const fromInv = Math.max(0, Math.min(c.n, Math.floor(+msg.have) || 0));
    const fromStore = c.n - fromInv;
    // Das gemeinsame Lager wird nur angetastet, wenn der Spieler dem ausdrücklich zugestimmt hat
    if (fromStore && msg.useStorage !== true) return this.fail(pl.id, `Nicht genug ${resourceName(c.key)} im Rucksack.`);
    if ((eco.storage[c.key] || 0) < fromStore) return this.fail(pl.id, `Nicht genug ${resourceName(c.key)} (Rucksack + Lager).`);
    if (fromStore) {
      eco.storage[c.key] -= fromStore;
      if (eco.storage[c.key] <= 0) delete eco.storage[c.key];
    }
    c.done = true;
    c.by = pl.name;
    eco.contracts.done = (eco.contracts.done || 0) + 1;
    eco.credits += c.reward;
    eco.totalEarned += c.reward;
    const tmd = this.teamOf(pl);
    if (tmd) {
      tmd.contracts++;
      tmd.earned += c.reward;
    }
    this.econDirty = true;
    this.reply(pl.id, { t: 'delivered', id: c.id, items: fromInv ? { [c.key]: fromInv } : {}, reward: c.reward, bonus: c.bonus || null, total: eco.contracts.done });
    this.notice(`📋 ${pl.name} hat einen Auftrag erfüllt: ${c.n}× ${resourceName(c.key)} für ${fmt(c.reward)} ¢${fromStore ? ` (davon ${fromStore} aus dem Lager)` : ''}.`, pl.id);
  }

  onSell(pl, msg) {
    if (!this.nearStation(pl, 'sell')) return this.fail(pl.id, 'Du musst an der Verkaufsstation stehen.');
    const items = tradeable(this.sanitizeItems(msg.items));
    const value = itemsValue(items);
    if (!value) return this.fail(pl.id, 'Nichts zu verkaufen.');
    this.earn(pl, value);
    this.reply(pl.id, { t: 'sold', items, value });
    this.notice(`${pl.name} hat Rohstoffe für ${fmt(value)} ¢ verkauft.`, pl.id);
  }

  /** Direkt aus dem gemeinsamen Lager verkaufen (höchstens das, was wirklich noch dort liegt) */
  onSellStorage(pl, msg) {
    if (!this.nearStation(pl, 'storage')) return this.fail(pl.id, 'Du musst am Lager stehen.');
    const store = this.state.economy.storage;
    const items = {};
    for (const [k, n] of Object.entries(tradeable(this.sanitizeItems(msg.items)))) {
      const take = Math.min(n, store[k] || 0);
      if (take > 0) items[k] = take;
    }
    const value = itemsValue(items);
    if (!value) return this.fail(pl.id, 'Nichts zu verkaufen.');
    for (const [k, n] of Object.entries(items)) {
      store[k] -= n;
      if (store[k] <= 0) delete store[k];
    }
    this.earn(pl, value);
    this.reply(pl.id, { t: 'sold', items, value, storage: true });
    this.notice(`${pl.name} hat Lagerbestände für ${fmt(value)} ¢ verkauft.`, pl.id);
  }

  /** Verkaufserlös in die gemeinsame Kasse (und auf das Konto des Teams) */
  earn(pl, value) {
    const eco = this.state.economy;
    eco.credits += value;
    eco.totalEarned += value;
    this.econDirty = true;
    const team = this.teamOf(pl);
    if (team) team.earned += value;
  }

  /** Wie kommt etwas von y aus ins Lager? 'tube' | 'balloon'; sonst Meldung an den Spieler und null */
  shipWay(pl, y, msg) {
    if (tubeBlocked(this.state.meta.planet, y)) {
      if (msg.balloon) return 'balloon';
      this.fail(pl.id, 'Der Fluch hält die Rohrpost auf. Du brauchst einen Postballon.');
      return null;
    }
    if (pl.loadout.upgrades.pneumatic > 0) return 'tube';
    this.fail(pl.id, 'Rohrpost-Upgrade benötigt.');
    return null;
  }
  riseBalloon(x, y, z) {
    this.bcast({ t: 'fx', k: 'balloon', x, y, z }, { includeLocal: true });
  }

  onDeposit(pl, msg) {
    const remote = !!msg.remote;
    const way = remote && this.shipWay(pl, pl.p[1], msg);
    if (remote && !way) return;
    if (!remote && !this.nearStation(pl, 'storage') && !this.nearStation(pl, 'sell')) return this.fail(pl.id, 'Du musst am Lager stehen.');
    const items = tradeable(this.sanitizeItems(msg.items));
    if (!itemsCount(items)) return;
    this.toStorage(items);
    if (way === 'balloon') items.balloon = 1;
    this.reply(pl.id, { t: 'deposited', items, value: 0, remote, balloon: way === 'balloon' });
    if (way === 'balloon') this.riseBalloon(pl.p[0], pl.p[1] + 1, pl.p[2]);
  }

  /** Aus dem gemeinsamen Lager in den Rucksack (nur am Lager bzw. an der Verkaufsstation) */
  onWithdraw(pl, msg) {
    if (!this.nearStation(pl, 'storage') && !this.nearStation(pl, 'sell')) return this.fail(pl.id, 'Du musst am Lager stehen.');
    const eco = this.state.economy;
    const want = this.sanitizeItems(msg.items);
    let room = msg.room === undefined ? Infinity : Math.max(0, msg.room | 0);
    const given = {};
    for (const [k, n] of Object.entries(want)) {
      let take = Math.min(n, eco.storage[k] || 0);
      if (!isGearItem(k)) take = Math.min(take, room);
      if (take <= 0) continue;
      if (!isGearItem(k)) room -= take;
      given[k] = take;
      eco.storage[k] -= take;
      if (eco.storage[k] <= 0) delete eco.storage[k];
    }
    if (!itemsCount(given)) return this.fail(pl.id, 'Kein Platz im Rucksack.');
    this.econDirty = true;
    this.reply(pl.id, { t: 'withdrew', items: given });
  }

  onBuy(pl, msg) {
    const eco = this.state.economy;
    let cost,
      result,
      label;
    if (msg.kind === 'tool') {
      const kind = msg.toolKind;
      const level = msg.level | 0;
      const tool = TOOL_KINDS[kind] && toolFor(kind, level);
      const have = pl.loadout.tools[kind] || 0;
      if (!tool || level > maxLevel(kind)) return;
      if (level <= have) return this.fail(pl.id, 'Dieses Werkzeug besitzt du bereits.');
      if (level > have + 1) return this.fail(pl.id, 'Erst die vorherige Ausbaustufe kaufen.');
      cost = tool.cost;
      result = { t: 'bought', kind: 'tool', toolKind: kind, level };
      label = tool.name;
    } else if (msg.kind === 'gear') {
      const def = GEAR[msg.key];
      if (!def) return;
      cost = def.cost;
      result = { t: 'bought', kind: 'gear', key: msg.key };
      label = def.name;
    } else if (msg.kind === 'upgrade') {
      const u = UPGRADES[msg.key];
      const level = pl.loadout.upgrades[msg.key] || 0;
      if (!u || level >= u.max) return this.fail(pl.id, 'Maximale Stufe erreicht.');
      cost = { credits: upgradeCost(msg.key, level) };
      result = { t: 'bought', kind: 'upgrade', key: msg.key, level: level + 1 };
      label = `${u.name} Stufe ${level + 1}`;
    } else if (msg.kind === 'machine') {
      const def = MACHINES[msg.type];
      if (!def || !def.available) return this.fail(pl.id, 'Diese Maschine ist noch nicht verfügbar.');
      if (def.minCore && (this.state.world?.gen?.coreDepth || 0) < def.minCore) return this.fail(pl.id, 'Auf diesem Planeten gibt es dafür keine Rohstoffe.');
      cost = def.cost;
      result = { t: 'bought', kind: 'machine', type: msg.type };
      label = def.name;
    } else return;

    // Materialien, die im Lager fehlen, darf der Käufer direkt aus seinem Rucksack beisteuern
    const pack = msg.pack ? tradeable(this.sanitizeItems(msg.pack)) : null;
    if (pack) addItems(eco.storage, pack);
    const missing = missingFor(eco, cost);
    if (missing.length) {
      if (pack) for (const [k, n] of Object.entries(pack)) if ((eco.storage[k] -= n) <= 0) delete eco.storage[k];
      return this.fail(pl.id, 'Nicht genug: ' + costLabel(Object.fromEntries(missing.map((m) => [m.key, m.need - m.have]))));
    }
    pay(eco, cost);
    if (pack && itemsCount(pack)) result.pack = pack;
    this.econDirty = true;
    if (msg.kind === 'tool') {
      pl.loadout.tools[result.toolKind] = result.level;
      pl.loadout.active = result.toolKind;
    }
    if (msg.kind === 'upgrade') pl.loadout.upgrades[msg.key] = result.level;
    if (msg.kind === 'machine') eco.kits[msg.type] = (eco.kits[msg.type] || 0) + 1;
    this.reply(pl.id, result);
    this.notice(`${pl.name} hat ${label} gekauft.`, pl.id);
    this.game.snapshots?.requestSave('Kauf');
  }

  onPlaceMachine(pl, msg) {
    const def = MACHINES[msg.type];
    const eco = this.state.economy;
    if (!def || !(eco.kits[msg.type] > 0)) return this.fail(pl.id, 'Kein Bausatz dieser Maschine im Lager.');
    const x = msg.x | 0,
      y = msg.y | 0,
      z = msg.z | 0;
    const err = checkPlacement(this.state, msg.type, x, y, z, pl.p);
    if (err) return this.fail(pl.id, err);
    const m = {
      id: uid('m').slice(0, 11),
      type: msg.type,
      x,
      z,
      baseY: y,
      headY: y,
      level: 0,
      progress: 0,
      mined: 0,
      status: 'active',
      reason: '',
      placedBy: pl.name,
      placedAt: Date.now(),
      ug: undergroundAt(this.state.world, msg.type, x, y, z),
      slots: {},
      out: {},
    };
    this.state.machines.set(m.id, m);
    // Fackeln und Leitern im Bauraum fallen als Item heraus (sonst stecken sie in der Maschine)
    for (let dx = 0; dx < def.size; dx++)
      for (let dz = 0; dz < def.size; dz++)
        for (let h = 1; h <= 4; h++) {
          const k = `${x + dx},${y + h},${z + dz}`;
          this.dropTorch(k);
          this.dropLadder(k);
        }
    const tmm = this.teamOf(pl);
    if (tmm) tmm.machines++;
    eco.kits[msg.type]--;
    if (eco.kits[msg.type] <= 0) delete eco.kits[msg.type];
    this.econDirty = true;
    if (def.kind === 'teleporter') m.label = `Station ${[...this.state.machines.values()].filter((o) => o.type === msg.type).length}`;
    this.events.push(['m+', { ...m }]);
    this.joinMachine(m);
    this.notice(`${pl.name} hat aufgestellt: ${def.name}.`);
    this.game.snapshots?.requestSave('Maschine platziert');
  }

  // ------------------------------------------------------------------ Basis-Gebäude versetzen

  /** Verkauf, Shop und Lager abbauen (alle zusammen oder einzeln, nur der Host) – danach im Bau-Modus [B] neu aufstellen */
  onPackStation(pl, msg) {
    if (pl.id !== this.net.localId) return this.fail(pl.id, 'Nur der Host kann die Basis versetzen.');
    const base = this.state.base;
    const keys = (Array.isArray(msg.k) ? msg.k : [msg.k]).filter((k) => STATIONS[k] && base[k]);
    if (!keys.length) return;
    if (!keys.some((k) => this.nearStation(pl, k))) return this.fail(pl.id, 'Zu weit entfernt.');
    for (const k of keys) base[k] = null;
    updateGate(base);
    this.baseChanged();
    this.reply(pl.id, { t: 'stationPacked', k: keys[0] });
    this.notice(keys.length > 1 ? `🏗 ${pl.name} hat die Basis abgebaut und stellt sie woanders wieder auf.` : `🏗 ${pl.name} hat ein Gebäude abgebaut: ${STATIONS[keys[0]].name}. Es wird woanders wieder aufgestellt.`);
  }

  onPlaceStation(pl, msg) {
    if (pl.id !== this.net.localId) return this.fail(pl.id, 'Nur der Host kann die Basis versetzen.');
    const key = String(msg.k || '');
    const p = { x: msg.x | 0, y: msg.y | 0, z: msg.z | 0, r: (msg.r | 0) & 3 };
    const err = checkStation(this.state, key, p, this.playersOn(this.cur).map((q) => q.p), pl.p);
    if (err) return this.fail(pl.id, err);
    const base = this.state.base;
    levelSite(this.state, key, p, (x, y, z, id) => this.setBlock(x, y, z, id));
    base[key] = p;
    if (key === 'storage') base.home = homeInFrontOf(key, p);
    updateGate(base);
    this.baseChanged();
    this.notice(`🏗 ${pl.name} hat ein Gebäude aufgestellt: ${STATIONS[key].name}.${key === 'storage' ? ' Hier ist jetzt euer Startpunkt.' : ''}`);
  }

  /** Standorte an alle melden, eigene Darstellung und Schutzzone anpassen */
  baseChanged() {
    this.events.push(['base', JSON.parse(JSON.stringify(this.state.base))]);
    if (this.cur === this.home) this.game.applyBase();
    this.game.snapshots?.requestSave('Basis versetzt');
  }

  // ------------------------------------------------------------------ Blöcke setzen & Kisten

  /** Kiste, Schild und Sortierer brauchen nach dem Setzen ihren Zustand */
  afterPlace(k, key, block, pl) {
    if (key === 'chest') {
      this.state.chests.set(k, { items: {}, by: pl.name });
      this.events.push(['ch', k, {}, pl.name]);
    }
    if (block.shape === 'sign') {
      this.state.signs.set(k, '');
      this.events.push(['sg', k, '']);
    }
    if (key === 'sorter') {
      this.state.sorters.set(k, 'ores');
      this.events.push(['so', k, 'ores']);
    }
  }

  onPlaceBlock(pl, msg) {
    const key = String(msg.key || '');
    // Förderband und Kiste: Richtung kommt vom Client (Blickrichtung beim Setzen); das Schloss zeigt zum Spieler
    const dir = ['n', 'e', 's', 'w'].includes(msg.dir) ? msg.dir : 'n';
    let block =
      key === 'belt' ? BLOCKS[BELT_ID[msg.dir] || BELT_ID.n] : key === 'chest' ? BLOCKS[CHEST_ID[{ n: 's', e: 'w', s: 'n', w: 'e' }[msg.dir] || 's']] : PLACE_AS[key] ? BLOCK_BY_KEY[PLACE_AS[key](dir)] : BLOCK_BY_KEY[key];
    const x = msg.x | 0,
      y = msg.y | 0,
      z = msg.z | 0;
    if (block?.shape === 'slab' && msg.up) block = BLOCK_BY_KEY[key + '_top'];
    const no = (why) => this.reply(pl.id, { t: 'placeFail', key, why });
    if (!isPlaceable(key)) return no('Das lässt sich nicht setzen.');
    const w = this.state.world;
    if (!w.gen.inBounds(x, z) || w.gen.isBorder(x, z)) return no('Hier ist die Welt zu Ende.');
    if (baseProtected(x, y, z)) return no(BASE_MSG);
    if (y > GameConfig.world.buildTop || y < -w.gen.coreDepth) return no('Hier kann nicht gebaut werden.');
    const ex = pl.p[0],
      ey = pl.p[1] + GameConfig.player.eye,
      ez = pl.p[2];
    if (Math.hypot(x + 0.5 - ex, y + 0.5 - ey, z + 0.5 - ez) > 8) return no('Zu weit entfernt.');
    const cur = w.getBlock(x, y, z);
    // zwei gleiche Halbstufen ergeben einen vollen Block
    const merge = block.shape === 'slab' && BLOCKS[cur]?.shape === 'slab' && BLOCKS[cur].drop === key;
    if (merge) block = BLOCK_BY_KEY[block.full];
    else if (SOLID[cur]) return no('');
    const k = `${x},${y},${z}`;
    if (this.state.torches.has(k) || this.state.ladders.has(k)) return no('Da hängt schon etwas.');
    if (this.isMachineCell(x, y, z)) return no('Da steht eine Maschine.');
    const hasNeighbour = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([dx, dy, dz]) => SOLID[w.getBlock(x + dx, y + dy, z + dz)]);
    if (!hasNeighbour) return no('Blöcke brauchen einen Nachbarblock.');
    const door = block.shape === 'door';
    const below = BLOCKS[w.getBlock(x, y - 1, z)];
    // Setzling nur auf Erde oder Gras, Tür braucht festen Boden und zwei freie Felder
    if (block.shape === 'sapling' && !(below && (below.key === 'dirt' || below.pattern === 'grass'))) return no('Setzlinge wachsen nur auf Erde oder Gras.');
    if (block.crop && !(below && (below.key === 'dirt' || below.pattern === 'grass'))) return no('Säen kannst du nur auf Erde oder Gras.');
    if (block.shape === 'plant' && !(below && (below.key === 'dirt' || below.key === 'sand' || below.pattern === 'grass'))) return no('Pflanzen wachsen nur auf Erde, Gras oder Sand.');
    if (door) {
      const k2 = `${x},${y + 1},${z}`;
      if (!below?.solid || below.shape) return no('Türen brauchen festen Boden.');
      if (SOLID[w.getBlock(x, y + 1, z)] || this.state.torches.has(k2) || this.state.ladders.has(k2) || this.isMachineCell(x, y + 1, z) || baseProtected(x, y + 1, z)) return no('Über der Tür muss ein Feld frei sein.');
    }
    const h = door ? 2 : 1;
    for (const p of this.playersOn(this.cur)) {
      if (block.shape === 'sapling' || block.shape === 'plant') break;
      if (p.p && Math.abs(p.p[0] - (x + 0.5)) < 0.8 && Math.abs(p.p[2] - (z + 0.5)) < 0.8 && p.p[1] < y + h && p.p[1] + 1.8 > y) return no('Da steht jemand.');
    }
    this.setBlock(x, y, z, block.id);
    if (door) {
      this.setBlock(x, y + 1, z, BLOCK_BY_KEY[`door_top_${block.dir}`].id);
      this.markPlaced(x, y + 1, z);
    }
    this.markPlaced(x, y, z);
    const tmp = this.teamOf(pl);
    if (tmp) tmp.placed++;
    this.afterPlace(k, key, block, pl);
    if (block.gravity) this.fallChecks.push([x, y, z]);
    this.reply(pl.id, { t: 'placedBlock', key, at: block.shape === 'sign' ? k : undefined });
  }

  // ------------------------------------------------------------------ Raumfahrt

  /** Raketen-Aktionen an Startrampe/Landeplatz: Etappe bauen, tanken, einsteigen, Ziel, Start */
  onRocket(pl, msg) {
    const st = this.state;
    const m = st.machines.get(String(msg.id));
    const def = m && MACHINES[m.type];
    if (!def || def.kind !== 'rocket') return;
    const size = def.size || 5;
    const cx = m.x + size / 2,
      cz = m.z + size / 2;
    if (Math.hypot(cx - pl.p[0], cz - pl.p[2]) > 14 && !(m.seats || []).includes(pl.id)) return this.fail(pl.id, 'Die Rakete ist zu weit weg.');
    if (m.launchAt && msg.t !== 'rseat') return this.fail(pl.id, 'Der Countdown läuft schon.');
    m.seats = m.seats || [];
    const changed = () => this.production.hooks.machineChanged(m);
    if (msg.t === 'rstage') {
      if (def.pad !== 'launch') return this.fail(pl.id, 'Auf dem Landeplatz wird keine Rakete gebaut.');
      const s = ROCKET_STAGES[m.stage || 0];
      if (!s) return;
      const missing = missingFor(st.economy, s.cost);
      if (missing.length) return this.fail(pl.id, 'Es fehlt: ' + costLabel(Object.fromEntries(missing.map((x) => [x.key, x.need - x.have]))));
      pay(st.economy, s.cost);
      this.econDirty = true;
      m.stage = (m.stage || 0) + 1;
      changed();
      this.notice(`🚀 ${pl.name} hat ${s.name === 'Kapsel' ? 'die' : 'das'} ${s.name} der Rakete gebaut${rocketReady(m) ? ' – die Rakete ist fertig!' : '.'}`);
      this.game.snapshots?.requestSave('Rakete');
      return;
    }
    if (msg.t === 'rfuel') {
      if (!rocketReady(m)) return this.fail(pl.id, 'Erst die Rakete fertig bauen.');
      const room = Math.max(0, FUEL_CAP - (m.fuel || 0));
      // zuerst aus dem Lager, dann aus dem Rucksack des Spielers (msg.have)
      const eco = st.economy;
      const fromStore = Math.min(room, eco.storage.rocket_fuel || 0);
      const fromBag = Math.min(room - fromStore, Math.max(0, msg.have | 0));
      if (!fromStore && !fromBag) return this.fail(pl.id, room ? 'Kein Raketentreibstoff im Lager oder Rucksack (Treibstoff-Raffinerie).' : 'Der Tank ist schon voll.');
      if (fromStore) {
        eco.storage.rocket_fuel -= fromStore;
        if (eco.storage.rocket_fuel <= 0) delete eco.storage.rocket_fuel;
        this.econDirty = true;
      }
      m.fuel = (m.fuel || 0) + fromStore + fromBag;
      if (fromBag) this.reply(pl.id, { t: 'rfueled', n: fromBag });
      changed();
      return;
    }
    if (msg.t === 'rseat') {
      // nach dem Abheben steigt niemand mehr ein oder aus
      if (m.launchAt && Date.now() >= m.launchAt) return this.fail(pl.id, 'Die Rakete ist schon gestartet.');
      const i = m.seats.indexOf(pl.id);
      const out = `${pl.name} ist ausgestiegen – Start abgebrochen.`;
      if (msg.on) {
        if (!rocketReady(m)) return this.fail(pl.id, 'Die Rakete ist noch nicht fertig.');
        if (i < 0) {
          if (m.seats.length >= SEATS) return this.fail(pl.id, `Die Kapsel ist voll (${SEATS} Plätze).`);
          // Platz in einer anderen Rakete aufgeben
          const others = [...st.machines.values()].filter((o) => o !== m && o.seats?.includes(pl.id));
          if (others.some((o) => o.launchAt && Date.now() >= o.launchAt)) return this.fail(pl.id, 'Die Rakete ist schon gestartet.');
          for (const o of others) this.leaveSeat(o, pl.id, out);
          m.seats.push(pl.id);
        }
      } else if (i >= 0) this.leaveSeat(m, pl.id, out);
      changed();
      return;
    }
    if (msg.t === 'rdest') {
      const p = PLANET_BY_KEY[msg.planet];
      if (!p || p.key === (st.meta.planet || 'terra')) return;
      m.dest = p.key;
      changed();
      return;
    }
    if (msg.t === 'rlaunch') {
      if (!rocketReady(m)) return this.fail(pl.id, 'Die Rakete ist noch nicht fertig.');
      if (!m.seats.includes(pl.id)) return this.fail(pl.id, 'Erst einsteigen.');
      if ((m.fuel || 0) < FUEL_TRIP - 1e-6) return this.fail(pl.id, `Zu wenig Treibstoff: ${FUEL_TRIP} nötig, ${Math.floor(m.fuel || 0)} im Tank.`);
      const p = PLANET_BY_KEY[m.dest];
      if (!p) return this.fail(pl.id, 'Erst ein Ziel wählen.');
      const why = travelBlocker(p, st);
      if (why) return this.fail(pl.id, why);
      if (this.rocketLaunch) return this.fail(pl.id, 'Es startet gerade schon eine Rakete.');
      if (!st.planets.unlocked.includes(p.key) && p.unlock) {
        const missing = missingFor(st.economy, p.unlock);
        if (missing.length) return this.fail(pl.id, 'Für den Erstflug fehlt: ' + costLabel(Object.fromEntries(missing.map((x) => [x.key, x.need - x.have]))));
        pay(st.economy, p.unlock);
        m.fare = { ...p.unlock }; // kommt zurück, falls der Start abgebrochen wird
        this.econDirty = true;
      }
      m.launchAt = Date.now() + COUNTDOWN * 1000;
      this.rocketLaunch = { id: m.id, dest: p.key, at: m.launchAt + TRAVEL_AT * 1000, land: m.launchAt + ASCENT * 1000 };
      changed();
      this.notice(`🚀 Countdown! ${pl.name} startet die Rakete nach ${p.name}.`);
      this.bcast({ t: 'fx', k: 'rlaunch', id: m.id, at: m.launchAt, now: Date.now() }, { includeLocal: true });
    }
  }

  /** Spieler steigt aus; eine leere Kapsel startet nicht */
  leaveSeat(m, id, why) {
    m.seats = m.seats.filter((x) => x !== id);
    this.production.hooks.machineChanged(m);
    if (m.launchAt && !m.seats.length) this.abortLaunch(m, why);
  }

  abortLaunch(m, why) {
    m.launchAt = 0;
    if (this.rocketLaunch?.id === m.id) this.rocketLaunch = null;
    this.refundFare(m);
    this.production.hooks.machineChanged(m);
    this.bcast({ t: 'fx', k: 'rabort', id: m.id }, { includeLocal: true });
    if (why) this.notice('🚀 ' + why);
  }

  /** Befehl /planet: alle verbundenen Spieler ziehen mit um. Liefert, wer umzieht (wer schon dort ist, bleibt stehen) */
  bringEveryone(dest) {
    const P = (this.state.planets.players ||= {});
    const movers = [];
    for (const pl of this.players.values()) {
      if (this.planetOf(pl) !== dest) movers.push(pl.id);
      if (pl.profileId) P[pl.profileId] = dest;
    }
    this.unlockPlanet(dest);
    this.planetsChanged();
    return movers;
  }

  /**
   * Die Rakete ist im All → die Crew zieht zum Zielplaneten um. Niemand lädt neu: Mitspieler bekommen den Planeten über die
   * bestehende Leitung, der Host schaltet sein Spiel um (moveHome). Alle anderen bleiben, wo sie sind, und merken davon nichts.
   */
  updateRocket() {
    const r = this.rocketLaunch;
    if (!r || Date.now() < r.at) return;
    this.rocketLaunch = null;
    const m = this.state.machines.get(r.id);
    if (!m) return;
    const rocket = { fuel: Math.max(0, (m.fuel || 0) - FUEL_TRIP), seats: [...(m.seats || [])], from: this.state.meta.planet || 'terra' };
    m.stage = 0; // die Rakete ist weg, die Rampe bleibt
    m.fuel = 0;
    m.seats = [];
    m.launchAt = 0;
    m.dest = null;
    delete m.fare; // der Erstflug ist geglückt, das Geld ist ausgegeben
    this.production.hooks.machineChanged(m);
    this.unlockPlanet(r.dest);
    const P = (this.state.planets.players ||= {}),
      crew = new Set(rocket.seats);
    for (const pl of this.players.values()) if (pl.profileId) P[pl.profileId] = crew.has(pl.id) ? r.dest : this.planetOf(pl);
    this.planetsChanged();
    this.flush(); // die Crew kennt damit noch den letzten Stand hier
    const wait = Math.max(0, (r.land || 0) - Date.now());
    let arrival, rev, weather;
    const pad = this.withPlanet(r.dest, () => {
      const p = this.landRocket(rocket, wait);
      this.flush();
      ({ arrival, rev, weather } = this.state.meta);
      // wer schon dort ist, sieht die Rakete erst zur Landung
      this.bcast({ t: 'arrival', arrival, wait });
      return p;
    });
    const spot = { x: pad.x - 1.5, y: pad.baseY + 1, z: pad.z + 2.5, yaw: Math.PI / 2, pitch: 0 },
      players = [...this.players.values()].map((pl) => ({ ...this.publicPlayer(pl), planet: crew.has(pl.id) ? r.dest : this.planetOf(pl) })),
      msg = { t: 'travel', live: 1, planet: r.dest, pad: spot, seats: rocket.seats, arrival, wait, rev, weather, players };
    const guests = rocket.seats.filter((id) => id !== this.net.localId && this.players.has(id)),
      data = guests.length ? this.state.serializePlanet(r.dest) : null;
    for (const id of guests) {
      const pl = this.players.get(id);
      pl.planet = r.dest;
      pl.p = [spot.x, spot.y, spot.z];
      (pl.pdSent ||= {})[rocket.from] = this.planetRev[rocket.from];
      this.reply(id, { ...msg, data });
    }
    this.net.broadcast({ t: 'moved', ids: rocket.seats, planet: r.dest }, { includeLocal: true });
    this.notice(`🚀 Die Rakete ist unterwegs nach ${planetByKey(r.dest).name}.`);
    // Der Host fliegt mit: Sein Spiel wechselt den Planeten am Ende dieses Schritts (update), hier rechnet gerade noch der alte
    if (crew.has(this.net.localId)) this.moving = msg;
    else this.game.snapshots?.requestSave('Reise');
  }

  /** Der Host zieht um: Ab jetzt zeigt sein Spiel den Planeten dest. Bleiben Mitspieler zurück, läuft der alte weiter mit */
  moveHome(dest) {
    const from = this.home;
    if (from === dest) return;
    this.settle();
    // ohne Angabe gilt der Planet des Hosts – der ändert sich gerade
    for (const pl of this.players.values()) if (pl.id !== this.net.localId) pl.planet ||= from;
    this._switchTo(dest);
    this.home = dest;
    this.state.planets.current = dest;
    const me = this.players.get(this.net.localId);
    if (me) me.planet = dest;
    if (this.playersOn(from).length) return;
    delete this.pctx[from];
    this.state.park(from);
  }

  /**
   * Ankunft auf dem neuen Planeten (this.state ist schon umgeschaltet): freien Landeplatz suchen,
   * sonst einen neben der Basis aufbauen. Liefert die Landeplatz-Maschine.
   */
  landRocket(rocket, wait = 0) {
    const st = this.state;
    let pad = null;
    for (const m of st.machines.values()) {
      const def = MACHINES[m.type];
      // eine halb gebaute Rakete bleibt stehen: ihre Etappen sind bezahlt
      if (def?.kind === 'rocket' && !m.stage && (!pad || def.pad === 'landing')) pad = m;
    }
    if (!pad) {
      const gen = st.world.gen;
      const home = st.base.home;
      setBaseLayout(st.base);
      // Ring um die Basis absuchen: eben, außerhalb der Gebäude, Abstand zu Maschinen. Geprüft wird die
      // echte Welt (nicht nur das erzeugte Gelände), damit kein Landeplatz in Gebautes oder Bäume gerät.
      const w = st.world;
      const taken = (x, y, z) => {
        const id = w.getBlock(x, y, z),
          k = x + ',' + y + ',' + z;
        return SOLID[id] || FLUID[id] || st.placed.has(k) || st.torches.has(k) || st.ladders.has(k);
      };
      const fits = (x, z, air) => {
        let lo = Infinity,
          hi = -Infinity;
        for (let dx = -1; dx <= 5; dx++)
          for (let dz = -1; dz <= 5; dz++) {
            const cx = x + dx,
              cz = z + dz;
            if (!gen.inBounds(cx, cz) || gen.isBorder(cx, cz)) return null;
            const t = gen.surfaceTop(cx, cz);
            // vom Spieler aufgestockt oder abgetragen: Gebautes, kein freies Gelände
            if (!w.isSolid(cx, t, cz) || st.placed.has(cx + ',' + t + ',' + cz)) return null;
            for (let h = 0; h <= air; h++) if (baseProtected(cx, t + h, cz) || (h > 0 && taken(cx, t + h, cz))) return null;
            if (dx >= 0 && dx < 5 && dz >= 0 && dz < 5) {
              lo = Math.min(lo, t);
              hi = Math.max(hi, t);
            }
          }
        if (hi - lo > 1) return null;
        for (const o of st.machines.values()) {
          const ms = MACHINES[o.type]?.size || 1;
          if (x < o.x + ms + 1 && x + 6 > o.x && z < o.z + ms + 1 && z + 6 > o.z) return null;
        }
        return hi;
      };
      let best = null;
      // möglichst mit freiem Himmel über der ganzen Rakete, sonst wenigstens ein ebener Platz
      for (const air of [ROCKET_TOP, 9])
        for (let r = 12; r <= 120 && !best; r += 4)
          for (let i = 0, n = r > 60 ? 32 : 16; i < n && !best; i++) {
            const a = (i / n) * Math.PI * 2;
            const x = Math.round(home.x + Math.cos(a) * r) - 2,
              z = Math.round(home.z + Math.sin(a) * r) - 2;
            const y = fits(x, z, air);
            if (y !== null) best = { x, z, y };
          }
      if (!best) best = { x: Math.round(home.x) + 14, z: Math.round(home.z), y: gen.surfaceTop(Math.round(home.x) + 16, Math.round(home.z) + 2) };
      pad = { id: uid('m').slice(0, 11), type: 'landingpad', x: best.x, z: best.z, baseY: best.y, headY: best.y, level: 0, progress: 0, mined: 0, status: 'active', reason: '', placedBy: 'Raketen-Crew', placedAt: Date.now(), ug: false, slots: {}, out: {} };
      st.machines.set(pad.id, pad);
      this.events.push(['m+', { ...pad }]);
    }
    pad.stage = ROCKET_STAGES.length;
    pad.fuel = rocket.fuel;
    pad.seats = [];
    pad.dest = rocket.from;
    pad.launchAt = 0;
    this.production.hooks.machineChanged(pad);
    // Crew als Profil-IDs: Mitspieler bekommen nach der Reise neue Verbindungs-IDs
    const prof = (id) => (id === this.net.localId ? this.game.profile?.profileId : this.players.get(id)?.profileId);
    // due: dann setzt sie zur Landung an (für alle, die nicht mitfliegen)
    st.meta.arrival = { id: pad.id, at: Date.now(), due: Date.now() + wait, seats: rocket.seats, profiles: rocket.seats.map(prof).filter(Boolean) };
    return pad;
  }

  /** Gesetzte Setzlinge wachsen nach einigen Minuten (im Mittel 5) zu einem Baum der Biom-Art */
  /** Angel ausgeworfen: Der Host wartet den Biss ab … */
  onFishCast(pl, msg) {
    const w = this.state.world,
      [x, y, z] = [msg.x | 0, msg.y | 0, msg.z | 0];
    pl.fish = null;
    if (!FLUID[w.getBlock(x, y, z)] || Math.hypot(x + 0.5 - pl.p[0], y - pl.p[1], z + 0.5 - pl.p[2]) > ROD_RANGE + 3) return;
    pl.fish = { wait: biteWait(), bite: 0 };
  }

  /** … und gibt den Fang heraus, wenn rechtzeitig eingeholt wurde (mit Luft für die Leitung) */
  onFishPull(pl, msg) {
    const f = pl.fish;
    pl.fish = null;
    if (!f || !f.bite || msg.lost || f.bite > BITE_S + 0.8) return;
    const k = rollCatch(this.cur, Math.random, -1 - pl.p[1]);
    this.reply(pl.id, { t: 'caught', items: { [k]: 1 } });
    if (k === 'goldfish') this.notice(`${pl.name} hat einen Goldfisch gefangen!`, pl.id);
  }

  updateFishing(dt) {
    for (const pl of this.playersOn(this.cur)) {
      const f = pl.fish;
      if (!f) continue;
      if (f.bite) {
        if ((f.bite += dt) > BITE_S + 1.5) pl.fish = null;
      } else if ((f.wait -= dt) <= 0) {
        f.bite = 0.001;
        this.reply(pl.id, { t: 'fishBite' });
      }
    }
  }

  /** Feldfrucht eine Stufe weiter? Wasser im Umkreis verdoppelt das Tempo */
  growCrop(x, y, z, b) {
    if (b.stage >= STAGES - 1) return false;
    const r = Math.random();
    if (r > GROW_WET) return false;
    if (r <= GROW_DRY) return true;
    const w = this.state.world;
    for (let dx = -WATER_REACH; dx <= WATER_REACH; dx++) for (let dz = -WATER_REACH; dz <= WATER_REACH; dz++) for (let dy = -1; dy <= 0; dy++) if (FLUID[w.getBlock(x + dx, y + dy, z + dz)] === 1) return true;
    return false;
  }

  growSaplings(dt) {
    this._growT = (this._growT ?? 10) - dt;
    if (this._growT > 0) return;
    this._growT = 10;
    const w = this.state.world,
      sid = BLOCK_BY_KEY.sapling.id;
    const ready = [],
      crops = [];
    for (const k of this.state.placed) {
      const [x, y, z] = k.split(',').map(Number);
      const id = w.getBlock(x, y, z);
      if (id === sid) {
        if (Math.random() < 1 / 30) ready.push([x, y, z]);
      } else if (BLOCKS[id]?.crop && this.growCrop(x, y, z, BLOCKS[id])) crops.push([x, y, z, id + 1]);
    }
    for (const [x, y, z, id] of crops) {
      this.setBlock(x, y, z, id);
      this.markPlaced(x, y, z); // setBlock vergisst selbst Gesetztes – das Feld wächst weiter
    }
    for (const [x, y, z] of ready) {
      // Platz für den Stamm: drei freie Felder darüber
      if ([1, 2, 3].some((d) => SOLID[w.getBlock(x, y + d, z)])) continue;
      const list = w.gen.saplingTree(x, y, z, Math.random);
      this.setBlock(x, y, z, 0);
      for (let i = 0; i < list.length; i += 4) {
        const [bx, by, bz, id] = list.slice(i, i + 4);
        if (by > GameConfig.world.buildTop || !w.gen.inBounds(bx, bz) || baseProtected(bx, by, bz) || this.isMachineCell(bx, by, bz)) continue;
        const cur = w.getBlock(bx, by, bz);
        if (cur && !(bx === x && by === y && bz === z)) continue;
        this.setBlock(bx, by, bz, id);
      }
    }
  }

  /** Tür öffnen / schließen: beide Hälften tauschen gegen die offene bzw. geschlossene Form */
  onDoor(pl, msg) {
    const w = this.state.world;
    const x = msg.x | 0,
      z = msg.z | 0;
    let y = msg.y | 0;
    let b = BLOCKS[w.getBlock(x, y, z)];
    if (b?.shape !== 'door') return;
    if (Math.hypot(x + 0.5 - pl.p[0], y + 0.5 - (pl.p[1] + 1), z + 0.5 - pl.p[2]) > 7) return;
    if (b.top) b = BLOCKS[w.getBlock(x, --y, z)];
    if (b?.shape !== 'door' || b.top) return;
    const open = b.open ? '' : '_open';
    const own = [y, y + 1].filter((yy) => this.state.placed.has(`${x},${yy},${z}`));
    this.setBlock(x, y, z, BLOCK_BY_KEY[`door_${b.dir}${open}`].id);
    this.setBlock(x, y + 1, z, BLOCK_BY_KEY[`door_top_${b.dir}${open}`].id);
    for (const yy of own) this.markPlaced(x, yy, z);
    this.bcast({ t: 'fx', k: 'door', x, y, z, open: !!open }, { includeLocal: true });
  }

  chestNear(pl, k) {
    const c = this.state.chests.get(String(k));
    if (!c) return null;
    const [x, y, z] = String(k).split(',').map(Number);
    if (Math.hypot(x + 0.5 - pl.p[0], y + 0.5 - (pl.p[1] + 1), z + 0.5 - pl.p[2]) > 7) return null;
    return c;
  }

  onChestPut(pl, msg) {
    const c = this.chestNear(pl, msg.k);
    if (!c) return this.fail(pl.id, 'Die Kiste ist zu weit weg.');
    const items = this.sanitizeItems(msg.items);
    const room = CHEST_CAP - itemsCount(c.items);
    if (room <= 0) return this.fail(pl.id, `Die Kiste ist voll (${fmt(CHEST_CAP)} Items).`);
    // nur so viel, wie noch passt
    let left = room;
    for (const k of Object.keys(items)) {
      items[k] = Math.min(items[k], left);
      left -= items[k];
      if (items[k] <= 0) delete items[k];
    }
    if (!itemsCount(items)) return;
    addItems(c.items, items);
    this.events.push(['ch', String(msg.k), c.items, c.by]);
    this.reply(pl.id, { t: 'chestPut', items });
  }

  onChestTake(pl, msg) {
    const c = this.chestNear(pl, msg.k);
    if (!c) return this.fail(pl.id, 'Die Kiste ist zu weit weg.');
    const want = this.sanitizeItems(msg.items);
    let room = msg.room === undefined ? Infinity : Math.max(0, msg.room | 0);
    const given = {};
    for (const [k, n] of Object.entries(want)) {
      let take = Math.min(n, c.items[k] || 0);
      if (!isGearItem(k)) take = Math.min(take, room);
      if (take <= 0) continue;
      if (!isGearItem(k)) room -= take;
      given[k] = take;
      c.items[k] -= take;
      if (c.items[k] <= 0) delete c.items[k];
    }
    if (!itemsCount(given)) return this.fail(pl.id, 'Kein Platz im Rucksack.');
    this.events.push(['ch', String(msg.k), c.items, c.by]);
    this.reply(pl.id, { t: 'chestTook', items: given });
  }

  /** Kiste per Rohrpost ins gemeinsame Lager schicken (Rohstoffe, keine Ausrüstung) */
  onChestShip(pl, msg) {
    const c = this.chestNear(pl, msg.k);
    if (!c) return this.fail(pl.id, 'Die Kiste ist zu weit weg.');
    const [bx, by, bz] = String(msg.k).split(',').map(Number),
      way = this.shipWay(pl, by, msg);
    if (!way) return;
    const items = tradeable(c.items);
    if (!itemsCount(items)) return this.fail(pl.id, 'Keine Rohstoffe in der Kiste.');
    for (const k of Object.keys(items)) delete c.items[k];
    this.toStorage(items);
    this.events.push(['ch', String(msg.k), c.items, c.by]);
    this.reply(pl.id, { t: 'chestShipped', n: itemsCount(items), value: 0, balloon: way === 'balloon' });
    if (way === 'balloon') this.riseBalloon(bx + 0.5, by + 1, bz + 0.5);
  }

  /** Raketenstart (nur der Host): beim ersten Flug wird die Rakete bezahlt */
  onTravel(pl, msg) {
    // seit 0.10 nur noch mit einer Rakete (Startrampe), siehe onRocket
    return this.fail(pl.id, 'Reisen geht nur noch mit einer Rakete: Startrampe im Shop → Maschinen → Raumfahrt.');
    // eslint-disable-next-line no-unreachable
    if (pl.id !== this.net.localId) return this.fail(pl.id, 'Nur der Host kann die Rakete starten.');
    const p = PLANET_BY_KEY[msg.planet];
    if (!p) return;
    const st = this.state;
    const why = travelBlocker(p, st);
    if (why) return this.fail(pl.id, why);
    if (!st.planets.unlocked.includes(p.key) && p.unlock) {
      const missing = missingFor(st.economy, p.unlock);
      if (missing.length) return this.fail(pl.id, 'Nicht genug für die Rakete: ' + costLabel(Object.fromEntries(missing.map((m) => [m.key, m.need - m.have]))));
      pay(st.economy, p.unlock);
      this.econDirty = true;
    }
    this.notice(`🚀 ${pl.name} startet die Rakete nach ${p.name}!`);
    this.game.travelTo(p.key);
  }

  /** Wegpunkte setzen/löschen (gehören der Welt, alle sehen sie) */
  onWaypoint(pl, msg) {
    const st = this.state;
    if (msg.op === 'del') {
      const before = st.waypoints.length;
      st.waypoints = st.waypoints.filter((w) => w.id !== msg.id);
      if (st.waypoints.length === before) return;
    } else if (msg.op === 'add') {
      const x = Math.floor(+msg.x), y = Math.floor(+msg.y), z = Math.floor(+msg.z);
      // ganze Welt bis zum Kern und etwas Umland
      if (![x, y, z].every(Number.isFinite) || Math.abs(x) > 510000 || Math.abs(z) > 510000 || y < -26000 || y > 500) return;
      if (st.waypoints.length >= 40) return this.fail(pl.id, 'Höchstens 40 Wegpunkte – lösche erst einen alten.');
      const n = String(msg.n || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24) || 'Wegpunkt';
      st.waypoints.push({ id: uid('w').slice(0, 9), n, x, y, z, c: WP_COLORS[st.waypoints.length % WP_COLORS.length], by: pl.name });
    } else return;
    this.events.push(['wp', st.waypoints.map((w) => ({ ...w }))]);
    this.game.snapshots?.requestSave('Wegpunkt');
  }

  /** Nächste Beschichtung kaufen (gilt für alle Fusionsbohrer und voll ausgebauten Abbaumaschinen der Welt) */
  onCoat(pl, msg) {
    const st = this.state;
    const c = COATINGS[st.research.coating | 0];
    if (!c || c.level !== (msg.level | 0)) return this.fail(pl.id, 'Diese Beschichtung ist schon aufgetragen oder noch nicht an der Reihe.');
    if (pl.loadout.tools.power < maxLevel('power')) return this.fail(pl.id, `Erst den ${toolFor('power', maxLevel('power')).name} kaufen – nur er trägt Beschichtungen.`);
    const pack = msg.pack ? tradeable(this.sanitizeItems(msg.pack)) : null;
    if (pack) addItems(st.economy.storage, pack);
    const missing = missingFor(st.economy, c.cost);
    if (missing.length) {
      if (pack) for (const [k, n] of Object.entries(pack)) if ((st.economy.storage[k] -= n) <= 0) delete st.economy.storage[k];
      return this.fail(pl.id, 'Nicht genug: ' + costLabel(Object.fromEntries(missing.map((m) => [m.key, m.need - m.have]))));
    }
    pay(st.economy, c.cost);
    st.research.coating = c.level;
    setResearch(st.research);
    this.econDirty = true;
    this.events.push(['rs', { ...st.research }]);
    this.reply(pl.id, { t: 'bought', kind: 'coat', level: c.level, pack: pack && itemsCount(pack) ? pack : undefined });
    this.notice(`${pl.name} hat die Beschichtung „${c.name}“ aufgetragen: Härte ${c.hard} für alle.`, pl.id);
    this.game.snapshots?.requestSave('Beschichtung');
  }
  onResearch(pl, msg) {
    const r = RESEARCH_BY_ID[String(msg.id)];
    if (!r) return;
    const st = this.state;
    const why = researchBlocker(r, st.research);
    if (why) return this.fail(pl.id, why);
    const missing = missingFor(st.economy, r.cost);
    if (missing.length) return this.fail(pl.id, 'Nicht genug: ' + costLabel(Object.fromEntries(missing.map((m) => [m.key, m.need - m.have]))));
    pay(st.economy, r.cost);
    st.research[r.id] = 1;
    setResearch(st.research);
    this.econDirty = true;
    this.events.push(['rs', { ...st.research }]);
    this.notice(`🔬 ${pl.name} hat „${r.name}“ erforscht: ${r.desc}`);
    this.game.snapshots?.requestSave('Forschung');
  }

  // Befehle des Hosts (ui/Commands.js): dieselben Wege wie beim Kauf, nur ohne Kosten

  /** Credits und Energiekerne in die gemeinsame Kasse; zählt nicht als verdient */
  grantMoney({ credits = 0, energyCores = 0 }) {
    const eco = this.state.economy;
    eco.credits += credits;
    eco.energyCores += energyCores;
    this.econDirty = true;
    this.game.snapshots?.requestSave('Befehl');
  }

  /** Forschungen freischalten und Beschichtungen bis zu einer Stufe auftragen (nie zurücksetzen) */
  grantResearch(ids, coating = 0) {
    const st = this.state;
    for (const id of ids) st.research[id] = 1;
    if (coating > (st.research.coating | 0)) st.research.coating = coating;
    setResearch(st.research);
    this.events.push(['rs', { ...st.research }]);
    this.game.snapshots?.requestSave('Befehl');
  }

  /** Einem Spieler ein Werkzeug samt Vorstufen geben */
  grantTool(pl, kind, level) {
    pl.loadout.tools[kind] = level;
    pl.loadout.active = kind;
    this.reply(pl.id, { t: 'bought', kind: 'tool', toolKind: kind, level });
  }

  /** Maschine ein-/ausschalten und Strom-Vorrang setzen (1 hoch, 2 normal, 3 niedrig) */
  onMachinePower(pl, msg) {
    const m = this.state.machines.get(msg.id);
    if (!m || MACHINES[m.type].kind === 'pole') return;
    if (MACHINES[m.type].kind === 'switch') return this.onSwitch(m);
    if (msg.off !== undefined) {
      if (msg.off) {
        m.off = 1;
        m.status = 'off';
        m.reason = 'Ausgeschaltet';
      } else {
        delete m.off;
        m.status = 'active';
        m.reason = '';
      }
    }
    if (msg.prio !== undefined) {
      const p = +msg.prio;
      if (p === 1 || p === 3) m.prio = p;
      else delete m.prio;
    }
    this.changedMachines.add(m.id);
    if (MACHINES[m.type].kind === 'lamp') this.matchSwitches();
  }

  /** Lampen im Umkreis eines Lichtschalters */
  lampsOf(sw) {
    return [...this.state.machines.values()].filter((m) => MACHINES[m.type]?.kind === 'lamp' && Math.hypot(m.x - sw.x, m.baseY - sw.baseY, m.z - sw.z) <= SWITCH_RANGE);
  }

  /** Lichtschalter: alle Lampen im Umkreis gemeinsam an oder aus – brennt noch eine, gehen sie aus */
  onSwitch(sw) {
    const lamps = this.lampsOf(sw);
    const off = lamps.length ? lamps.some((m) => !m.off) : !sw.dark;
    for (const m of lamps) {
      if (off) m.off = 1;
      else delete m.off;
      m.status = off ? 'off' : 'active';
      m.reason = off ? 'Ausgeschaltet' : '';
      this.changedMachines.add(m.id);
    }
    if (!lamps.length) {
      sw.dark = off ? 1 : 0;
      this.changedMachines.add(sw.id);
    }
    this.matchSwitches();
  }

  /** Jeder Lichtschalter zeigt, ob seine Lampen brennen (mehrere Schalter können dieselben Lampen schalten) */
  matchSwitches() {
    for (const s of this.state.machines.values()) {
      if (MACHINES[s.type]?.kind !== 'switch') continue;
      const lamps = this.lampsOf(s),
        dark = lamps.every((m) => m.off) ? 1 : 0;
      if (!lamps.length || (s.dark || 0) === dark) continue;
      s.dark = dark;
      this.changedMachines.add(s.id);
    }
  }

  /** Teleporter benennen */
  onMachineLabel(pl, msg) {
    const m = this.state.machines.get(msg.id);
    if (MACHINES[m?.type]?.kind !== 'teleporter') return;
    m.label = String(msg.label || '').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Station';
    this.changedMachines.add(m.id);
  }

  /** Von einem Teleporter zum anderen: beide müssen Strom haben */
  onTeleporter(pl, msg) {
    const all = this.state.machines;
    const a = all.get(msg.id),
      b = all.get(msg.to);
    if (a === b || MACHINES[a?.type]?.kind !== 'teleporter' || MACHINES[b?.type]?.kind !== 'teleporter') return;
    if (Math.hypot(a.x + 1 - pl.p[0], a.z + 1 - pl.p[2]) > 8) return this.fail(pl.id, 'Zu weit entfernt.');
    for (const m of [a, b]) {
      if (m.off || machinePower(all, m).speed <= 0 || (m.ug && !this.production.battery(m))) return this.fail(pl.id, `„${m.label}“ hat keinen Strom.`);
    }
    for (const m of [a, b])
      if (m.ug) {
        m.bat = Math.max(0, m.bat - TELEPORT_KJ);
        this.changedMachines.add(m.id);
      }
    this.reply(pl.id, { t: 'teleported', x: b.x + 1, y: b.baseY + 1, z: b.z + 1, label: b.label });
    this.bcast({ t: 'fx', k: 'teleport', x: a.x + 1, y: a.baseY + 1, z: a.z + 1 }, { includeLocal: true });
    this.bcast({ t: 'fx', k: 'teleport', x: b.x + 1, y: b.baseY + 1, z: b.z + 1 }, { includeLocal: true });
  }

  onMachineRecipe(pl, msg) {
    const m = this.state.machines.get(msg.id);
    if (!m || MACHINES[m.type].kind !== 'smelter') return;
    const r = String(msg.recipe || 'auto');
    if (r !== 'auto' && !recipesFor(m.type).includes(RECIPE_BY_KEY[r])) return;
    m.recipe = r;
    m.status = 'active';
    this.changedMachines.add(m.id);
  }

  /**
   * Slots einer Maschine befüllen / leeren (Satisfactory-Prinzip).
   * put: aus dem Rucksack (src 'inv') oder dem gemeinsamen Lager (src 'storage') in den Eingang.
   * take: aus Ausgang oder Eingang in den Rucksack.
   */
  onMachineSlot(pl, msg) {
    const m = this.state.machines.get(msg.id);
    if (!m) return;
    const s = MACHINES[m.type].size;
    const far = Math.hypot(m.x + s / 2 - pl.p[0], m.baseY + 2 - (pl.p[1] + 1), m.z + s / 2 - pl.p[2]) > 9 + s / 2;
    if (far && MACHINES[m.type].kind === 'rocket') return this.fail(pl.id, 'Du bist zu weit von der Maschine weg.');
    if (far && !isResearched('remote')) return this.fail(pl.id, 'Du bist zu weit von der Maschine weg. Mit der Forschung „Fernsteuerung“ geht es von überall.');
    const key = String(msg.key || '');
    let n = Math.max(0, Math.floor(+msg.n || 0));
    if (!n || !RESOURCES[key]) return;
    const spec = slotSpec(m);
    m.slots = m.slots || {};
    m.out = m.out || {};
    if (msg.op === 'put') {
      const cap = spec.accepts(key);
      if (!cap) return this.fail(pl.id, `${resourceName(key)} passt hier nicht hinein.`);
      n = Math.min(n, cap - (m.slots[key] || 0));
      if (n <= 0) return this.fail(pl.id, 'Der Slot ist voll.');
      if (msg.src === 'storage') {
        const eco = this.state.economy;
        n = Math.min(n, eco.storage[key] || 0);
        if (n <= 0) return this.fail(pl.id, `Kein ${resourceName(key)} im Lager.`);
        eco.storage[key] -= n;
        if (eco.storage[key] <= 0) delete eco.storage[key];
        this.econDirty = true;
      } else this.reply(pl.id, { t: 'slotPut', items: { [key]: n } });
      m.slots[key] = (m.slots[key] || 0) + n;
    } else if (msg.op === 'take') {
      const from = (m.out[key] || 0) > 0 ? m.out : m.slots;
      n = Math.min(n, from[key] || 0);
      if (!isGearItem(key)) n = Math.min(n, Math.max(0, msg.room | 0));
      if (n <= 0) return this.fail(pl.id, (from[key] || 0) > 0 ? 'Kein Platz im Rucksack.' : 'Der Slot ist leer.');
      from[key] -= n;
      if (from[key] <= 0) delete from[key];
      this.reply(pl.id, { t: 'slotTook', items: { [key]: n } });
    } else return;
    if (m.status !== 'active' && MACHINES[m.type].kind !== 'pole') m.status = 'active'; // sofort neu prüfen
    this.changedMachines.add(m.id);
  }

  /** Eigener Speicher einer Maschine: ausbauen, Band-Filter wählen, per Rohrpost ins Lager schicken */
  onMachineStore(pl, msg) {
    const m = this.state.machines.get(msg.id);
    if (!m || !hasStore(m)) return;
    const def = MACHINES[m.type];
    if (msg.op === 'upgrade') {
      if ((m.store || 0) >= STORE_MAX) return this.fail(pl.id, 'Der Speicher ist schon voll ausgebaut.');
      const cost = { credits: storeUpgradeCost(m) };
      if (!canAfford(this.state.economy, cost)) return this.fail(pl.id, `Nicht genug Credits (${fmt(cost.credits)} ¢).`);
      pay(this.state.economy, cost);
      m.store = (m.store || 0) + 1;
      this.econDirty = true;
      this.notice(`${pl.name} hat einen Maschinenspeicher ausgebaut (${def.name}, jetzt ${fmt(storeCap(m))}).`);
    } else if (msg.op === 'filter') {
      if (!BELT_FILTERS[msg.filter]) return;
      m.beltFilter = msg.filter;
    } else if (msg.op === 'keep') {
      if (MACHINES[m.type].kind) return; // nur Abbaumaschinen
      const skip = sanitizeSkip(msg.skip);
      if (skip.length) m.keepSkip = skip;
      else delete m.keepSkip;
    } else if (msg.op === 'keepAll') {
      // Aufnahme-Filter dieser Maschine auf alle Abbaumaschinen übertragen
      if (def.kind) return;
      let n = 0;
      for (const o of this.state.machines.values()) {
        if (o === m || MACHINES[o.type].kind) continue;
        if (m.keepSkip?.length) o.keepSkip = [...m.keepSkip];
        else delete o.keepSkip;
        this.changedMachines.add(o.id);
        n++;
      }
      if (!n) return this.fail(pl.id, 'Es gibt keine weiteren Abbaumaschinen.');
      this.notice(`${pl.name} hat einen Aufnahme-Filter auf ${n} weitere Abbaumaschinen übertragen.`);
    } else if (msg.op === 'purge') {
      // schon eingelagerte, inzwischen ausgeschlossene Rohstoffe wegwerfen
      if (def.kind) return;
      for (const k of Object.keys(m.out || {})) if (!pickupAllowed(m.keepSkip, k)) delete m.out[k];
    } else if (msg.op === 'ship') {
      const way = this.shipWay(pl, m.y, msg);
      if (!way) return;
      const items = tradeable(m.out || {});
      if (!itemsCount(items)) return this.fail(pl.id, 'Der Speicher ist leer.');
      for (const k of Object.keys(items)) delete m.out[k];
      this.toStorage(items);
      this.reply(pl.id, { t: 'chestShipped', n: itemsCount(items), value: 0, balloon: way === 'balloon' });
      if (way === 'balloon') this.riseBalloon(m.x + 1, m.y + 3, m.z + 1);
    } else return;
    if (m.status === 'blocked') m.status = 'active'; // sofort neu prüfen
    this.changedMachines.add(m.id);
  }

  onRemoveMachine(pl, msg) {
    const m = this.state.machines.get(msg.id);
    if (!m) return;
    // Die Etappen einer Rakete kosten ein Vermögen und kämen nicht zurück
    if (MACHINES[m.type]?.kind === 'rocket' && m.stage) return this.fail(pl.id, 'Auf der Rampe steht eine Rakete. Abbauen geht erst, wenn sie abgeflogen ist.');
    this.state.machines.delete(m.id);
    const eco = this.state.economy;
    // Zutaten eines laufenden Schmelzvorgangs zurück ins Lager (Gruppe wie „helles Holz“: die billigste Sorte)
    if (m.cur && RECIPE_BY_KEY[m.cur]) for (const [k, n] of Object.entries(RECIPE_BY_KEY[m.cur].in)) addItems(eco.storage, { [cheapestOf(k)]: n });
    // Slot-Inhalte (Kohle, Erze, Barren, Akkus) ebenfalls ins Lager
    addItems(eco.storage, m.slots);
    addItems(eco.storage, m.out);
    this.batteryBack(m);
    // Bohrköpfe: das Material kommt zurück ins Lager (die Credits nicht)
    for (const h of DRILL_HEADS.slice(0, m.head || 0)) addItems(eco.storage, Object.fromEntries(Object.entries(h.cost).filter(([k]) => k !== 'credits')));
    eco.kits[m.type] = (eco.kits[m.type] || 0) + 1;
    this.econDirty = true;
    this.events.push(['m-', m.id]);
    this.joinMachine(m);
    this.notice(`${pl.name} hat abgebaut: ${MACHINES[m.type].name} (Bausatz zurück im Lager).`);
    this.game.snapshots?.requestSave('Maschine entfernt');
  }

  /** Eingesetzter Akku einer Maschine unter Tage kommt ins Lager (mehr als halb voll = geladen) */
  batteryBack(m) {
    if (m.ug && Number.isFinite(m.bat)) addItems(this.state.economy.storage, { [m.bat > BAT_CAP_HALF ? 'akku' : 'akku_leer']: 1 });
  }

  /**
   * Aus dem Spiel genommene Maschine (Steinbohrer, Vermessungsturm): entfernen und voll erstatten
   * (Kaufpreis + Upgrades in Credits, Materialien und Slot-Inhalte ins Lager).
   */
  retireMachine(m) {
    const def = MACHINES[m.type];
    const eco = this.state.economy;
    const { credits: spent, items } = machineSpent(m);
    // Vermessungsturm: eine schon bezahlte, noch nicht fertige Vermessung ebenfalls erstatten
    const credits = spent + (m.paid || 0);
    this.state.machines.delete(m.id);
    eco.credits += credits;
    addItems(eco.storage, items);
    addItems(eco.storage, m.slots);
    addItems(eco.storage, m.out);
    this.batteryBack(m);
    this.econDirty = true;
    this.events.push(['m-', m.id]);
    this.notice(`🔧 Der ${def.name} wurde aus dem Spiel genommen: Einer wurde abgebaut und erstattet (${costLabel({ credits, ...items })}).${def.retiredNote ? ' ' + def.retiredNote : ''}`);
    this.game.snapshots?.requestSave('Maschine erstattet');
  }

  /** Aus dem Spiel genommenes Upgrade eines Spielers voll erstatten (gemeinsame Kasse) */
  onRetireUpgrade(pl, msg) {
    const key = String(msg.key);
    const def = RETIRED_UPGRADES[key];
    const credits = def ? retiredRefund(key, pl.loadout.upgrades[key]) : 0;
    if (!credits) return;
    delete pl.loadout.upgrades[key];
    this.state.economy.credits += credits;
    this.econDirty = true;
    this.notice(`🔧 Das Upgrade „${def.name}“ wurde aus dem Spiel genommen und erstattet (${fmt(credits)} ¢).`);
    this.game.snapshots?.requestSave('Upgrade erstattet');
  }

  /** Bausätze aus dem Spiel genommener Maschinen im Lager erstatten */
  retireKits() {
    const eco = this.state.economy;
    for (const [type, n] of Object.entries(eco.kits || {})) {
      const def = MACHINES[type];
      if (!def?.retired || !(n > 0)) continue;
      delete eco.kits[type];
      const { credits, items } = machineSpent({ type });
      eco.credits += credits * n;
      for (let i = 0; i < n; i++) addItems(eco.storage, items);
      this.econDirty = true;
    }
  }

  /** Nächsten Bohrkopf in eine Großbohranlage einbauen (Credits + Material aus dem Lager) */
  onMachineHead(pl, msg) {
    const m = this.state.machines.get(msg.id);
    const def = m && MACHINES[m.type];
    if (!def?.heads) return;
    if ((m.level || 0) < HEAD_MIN_LEVEL) return this.fail(pl.id, `Bohrköpfe erst ab Maschinenstufe ${HEAD_MIN_LEVEL}.`);
    const n = m.head || 0;
    const next = DRILL_HEADS[n];
    if (!next) return this.fail(pl.id, 'Alle Bohrköpfe sind schon eingebaut.');
    if (!canAfford(this.state.economy, next.cost)) return this.fail(pl.id, 'Nicht genug Credits oder Material im Lager.');
    pay(this.state.economy, next.cost);
    m.head = n + 1;
    if (m.status === 'blocked') {
      m.status = 'active';
      m.reason = '';
    }
    this.econDirty = true;
    this.changedMachines.add(m.id);
    this.notice(`${pl.name} hat einen ${next.name} in die ${def.name} eingebaut.`);
  }

  onUpgradeMachine(pl, msg) {
    const m = this.state.machines.get(msg.id);
    if (!m) return;
    if (!upgradable(m)) return; // Masten, Lampen … haben keine Stufen
    if ((m.level || 0) >= 10) return this.fail(pl.id, 'Maximale Stufe erreicht.');
    if (!upgradeHelps(m)) return this.fail(pl.id, 'Ein Upgrade bringt hier nichts mehr. Mehr Kraft geben nur weitere Beschichtungen.');
    const st = machineStats(m);
    const cost = { credits: st.upgradeCost };
    if (!canAfford(this.state.economy, cost)) return this.fail(pl.id, `Nicht genug Credits (${fmt(st.upgradeCost)} ¢).`);
    pay(this.state.economy, cost);
    m.level = (m.level || 0) + 1;
    m.status = 'active';
    this.econDirty = true;
    this.changedMachines.add(m.id);
    this.notice(`${pl.name} hat einen ${st.def.name} auf Stufe ${m.level} verbessert.`);
  }
}
