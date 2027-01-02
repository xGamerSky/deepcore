/**
 * Eine laufende Spielsitzung (als Host oder Client).
 *
 * Verbindet Welt, Darstellung, Spieler, Netzwerk, Simulation, Speichern und UI.
 * Für Host und Client ist der Ablauf identisch – der Unterschied: Beim Host
 * existiert zusätzlich der HostManager, der Anfragen prüft und die Welt verändert.
 */
import { freeSpot } from '../adventure/world/Plans.js';
import { AdventureClient } from '../adventure/AdventureClient.js';
import { isAdventure } from '../adventure/Rules.js';
import { AutoScale } from './AutoScale.js';
import { Pings } from '../ui/Pings.js';
import { openTrader } from '../ui/TraderUI.js';
import { EventsFx } from '../world/EventsFx.js';
import { SiteFx } from '../world/SiteFx.js';
import { DeepFx } from '../world/deep/DeepFx.js';
import { AbyssFx } from '../world/AbyssFx.js';
import { openResident } from '../ui/ResidentUI.js';
import { openFinds, openShowcase } from '../ui/FindsUI.js';
import { openStation } from '../ui/StationUI.js';
import { ReturnPortal } from '../world/ReturnPortal.js';
import { buildRemap } from './KeyBindings.js';
import { planetByKey } from '../progression/PlanetManager.js';
import { openMap } from '../ui/MapUI.js';
import { normalizeLoadout } from '../progression/ToolRegistry.js';
import { SceneManager } from './SceneManager.js';
import { tr } from './i18n.js';
import { applyDisplay, uiZoom } from '../ui/Display.js';
import { GraphicsFx } from './GraphicsFx.js';
import { SoundScape } from './SoundScape.js';
import { InputManager } from './InputManager.js';
import { Effects, Sound } from './Effects.js';
import { GameConfig, QUALITY, VIEW_RANGES, DEFAULT_VOLUME, DEFAULT_MUSIC } from './GameConfig.js';
import { Emitter, clamp, escapeHtml } from './util.js';
import { setBaseLayout, loadBase, STATIONS, STATION_KEYS } from '../world/BaseZone.js';
import { ItemDrops } from '../world/ItemDrops.js';
import { Gear } from '../player/Gear.js';
import { Footsteps } from '../player/Footsteps.js';
import { AchievementTracker } from '../progression/Achievements.js';
import { ChunkRenderer } from '../world/ChunkRenderer.js';
import { MiningSystem } from '../world/MiningSystem.js';
import { Player } from '../player/Player.js';
import { Inventory } from '../player/PlayerState.js';
import { RemotePlayers } from '../player/RemotePlayers.js';
import { MachineManager } from '../machines/MachineManager.js';
import { BuildSystem } from '../machines/BuildSystem.js';
import { MACHINES, machineDemand } from '../machines/MachineRegistry.js';
import { HostManager } from '../multiplayer/HostManager.js';
import { SyncManager } from '../multiplayer/SyncManager.js';
import { SnapshotManager } from '../multiplayer/SnapshotManager.js';
import { checkBeforeHosting } from '../multiplayer/WorldVersionManager.js';
import { playerStats, RETIRED_UPGRADES } from '../progression/UpgradeManager.js';
import { tubeBlocked } from '../world/Abyss.js';
import { RELIC_POWER } from '../world/BuildParts.js';
import { itemsCount, tradeable } from '../resources/Economy.js';
import { HUD } from '../ui/HUD.js';
import { ChatUI } from '../ui/ChatUI.js';
import { openShop } from '../ui/ShopUI.js';
import { openInventory, openSell, openStorage } from '../ui/InventoryUI.js';
import { openMachine, quickTransfer, removeMachine } from '../ui/MachineUI.js';
import { FallingBlocks } from '../world/FallingBlocks.js';
import { Animals } from '../world/Animals.js';
import { RocketClient } from '../machines/RocketClient.js';
import { Fish } from '../world/Fish.js';
import { Tutorial } from '../ui/Tutorial.js';
import { setResearch, bonus } from '../progression/Research.js';
import { batCap, wallboxKw, machinePower, powerNetworks } from '../machines/Power.js';
import { openPauseMenu, openHelp } from '../ui/MultiplayerUI.js';
import { setLoading } from '../ui/UI.js';
import { setPlanetLook, swapPlanet } from './PlanetSwap.js';
import { BLOCKS, BLOCK_BY_KEY, isChest, setWorldValues } from '../world/BlockRegistry.js';
import { WorldFx } from '../world/WorldFx.js';
import { Ambience } from '../world/Ambience.js';
import { Music } from './Music.js';
import { MiniPlayer, openMusic } from '../ui/MusicUI.js';
import { playerSettings } from './music/Playlist.js';
import { Weather } from '../world/Weather.js';
import { ensureHotbar, autoAdd, applySlot, slotHas, HOTBAR_SIZE } from '../player/Hotbar.js';
import { openChest } from '../ui/ChestUI.js';
import { openSorter } from '../ui/SorterUI.js';
import { openSign } from '../world/Signs.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { dayInfo, DAY_START, DAY_LEN } from './DayCycle.js';

/** Reichweite (m) um ein Stationsgebäude, in der [E] funktioniert */
const STATION_RANGE = 2;

export class Game extends Emitter {
  constructor(app) {
    super();
    this.app = app;
    this.engine = app.engine;
    this.canvas = app.canvas;
    this.ui = app.ui;
    this.saveManager = app.saveManager;
    this.profile = app.profile;
    this.running = false;
  }

  /**
   * @param {{state, playerState, net, pending?:any[], welcome?:any}} opts
   */
  async start({ state, playerState, net, pending = [], welcome = null }) {
    this.state = state;
    this.playerState = playerState;
    // Ausrüstung vereinheitlichen (alte Spielstände: eine Werkzeugstufe -> Schaufel/Spitzhacke/Maschinenwerkzeug)
    {
      const l = normalizeLoadout({ tools: playerState.tools, toolTier: playerState.toolTier, active: playerState.activeTool, upgrades: playerState.upgrades });
      playerState.tools = l.tools;
      playerState.activeTool = l.active;
      delete playerState.toolTier;
      delete playerState.active; // Fremdfeld (überschrieb sonst activeTool in playerStats)
      playerState.gear = playerState.gear || {};
      // Schnellleiste (9 Slots) anlegen bzw. aus der alten festen Belegung übernehmen
      ensureHotbar(playerState);
      applySlot(playerState);
    }
    this.net = net;
    this.inventory = new Inventory(playerState);

    // --- Darstellung
    this.sceneManager = new SceneManager(this.engine);
    this.scene = this.sceneManager.scene;
    this.input = new InputManager(this.canvas);
    setPlanetLook(this);
    if (!Number.isFinite(state.meta.dayTime)) state.meta.dayTime = DAY_START;
    setResearch(state.research);
    setWorldValues(state.meta.gen || 1);
    this.chunks = new ChunkRenderer(this.scene, state.world);
    this.gfx = new GraphicsFx(this.sceneManager);
    this.gfx.attach(this.chunks);
    this.drops = new ItemDrops(this);
    this.falling = new FallingBlocks(this);
    this.player = new Player(this.sceneManager.camera, state.world, () => this.colliders(), (x, y, z) => this.env.isSolid(x, y, z));
    if (playerState.position) this.player.setPosition((state.world.adventure && freeSpot(state.world, playerState.position)) || playerState.position);
    else this.goHome(0);
    this.gear = new Gear(this);
    this.pings = new Pings(this);
    this.eventsFx = new EventsFx(this);
    this.siteFx = new SiteFx(this);
    this.deepFx = new DeepFx(this);
    this.abyssFx = new AbyssFx(this);
    this.portal = new ReturnPortal(this);
    this.applySettings();
    this.sound = new Sound();
    this.sound.volume = this.profile.settings.volume ?? DEFAULT_VOLUME;
    this.music = new Music(this.sound, playerSettings(this.profile.settings));
    this.music.volume = this.profile.settings.music ?? DEFAULT_MUSIC;
    this.music.onChange = (player) => {
      this.profile.settings.player = player;
      this.saveManager.saveProfile(this.profile);
    };
    this.miniPlayer = new MiniPlayer(this);
    this.music.onTrack = () => {
      this.miniPlayer.announce();
    };
    this._musicInfo = null;
    this._musicT = 0;
    this.effects = new Effects(this.scene, this.sound);
    this.footsteps = new Footsteps(this);
    this.remotePlayers = new RemotePlayers(this.scene);
    this.remotePlayers.setLocalId(net.localId);
    this.remotePlayers.planet = this.state.meta.planet || 'terra';
    this.machines = new MachineManager(this.scene, () => this.state);
    this.mining = new MiningSystem(this);
    this.build = new BuildSystem(this);
    this.hud = new HUD(this);
    this.tutorial = new Tutorial(this);
    this.achievements = new AchievementTracker(this);
    this.player.onJump = () => (this.playerState.stats.jumps = (this.playerState.stats.jumps || 0) + 1);
    this.player.onFluidEnter = (t, vy) => {
      const p = this.player.pos;
      if (t === 1) {
        // leiser und nicht bei jedem kleinen Hüpfer erneut
        const now = performance.now();
        if (now - (this._splashT || 0) > 700) this.sound.playFx('splash', Math.min(0.8, 0.15 + Math.abs(vy) / 14));
        this._splashT = now;
        this.effects.burst(p.x, p.y + 0.3, p.z, '#9cc8ff', 14, 1.2);
      } else {
        this.sound.playFx('sizzle', 1);
        this.effects.burst(p.x, p.y + 0.3, p.z, '#ffb347', 18, 1.2);
      }
    };
    this.worldFx = new WorldFx(this);
    this.rocket = new RocketClient(this);
    this.ambience = new Ambience(this);
    this.soundscape = new SoundScape(this.sound);
    this.animals = new Animals(this);
    this.fish = new Fish(this);
    this.weather = new Weather(this);
    this.weather.density = (QUALITY[this.profile.settings.quality] || QUALITY.high).precip;
    this.adventure = isAdventure(state) ? new AdventureClient(this) : null;
    this.heat = 0;
    this.fluidSoundT = 0;
    this.fluidOverlay = document.getElementById('fluid-overlay');
    this.chat = new ChatUI(this);

    // --- Netzwerk & Simulation
    this.snapshots = new SnapshotManager(this);
    this.sync = new SyncManager(this);
    if (net.isHost) {
      this.host = new HostManager(this);
      const me = this.host.addPlayer(net.localId, { profileId: this.profile.profileId, name: this.profile.name, color: this.profile.settings.color, look: this.profile.look, loadout: this.loadout(), p: this.posArray() });
      this.remotePlayers.add(this.host.publicPlayer(me));
      // Keine Offline-Produktion: Maschinen arbeiten nur, solange jemand aktiv spielt
    } else if (welcome) {
      for (const p of welcome.players) this.remotePlayers.add(p);
    }
    this._offs = [net.on('hostMessage', (msg) => this.sync.handle(msg)), net.on('disconnected', (reason) => this.onDisconnected(reason)), net.on('lobby', () => this.ui.refresh(true))];
    for (const msg of pending) this.sync.handle(msg);

    // --- Eingabe & UI-Verhalten
    this.input.on('key', (code, e) => this.onKey(code, e));
    this.input.on('lock', (locked) => {
      if (!locked && this.running && !this.ui.panelOpen && !this.chat.open && !this.exiting) openPauseMenu(this);
    });
    this.ui.onOpenChange = (open) => {
      if (open) this.input.releaseLock();
      else if (this.running) this.input.requestLock();
    };
    // Kein „Klicken zum Weiterspielen“-Overlay mehr: Klick ins Spiel fängt die Maus wieder ein,
    // Pause/Rausgehen läuft über Esc (Pausenmenü)
    this._ctpClick = () => {
      this.sound._ensure();
      // Offener Chat: Der Klick ins Bild schließt ihn (und fängt die Maus). Bliebe er offen, nähme das Spiel keine Taste mehr an
      if (this.chat.open) return this.chat.close();
      this.input.requestLock();
    };
    this.canvas.addEventListener('click', this._ctpClick);
    this._onVis = () => this.onVisibility();
    document.addEventListener('visibilitychange', this._onVis);
    this._onUnload = () => {
      // Wiederherstellungspunkt + Hauptspielstand (IndexedDB schreibt meist noch fertig)
      this.snapshots.saveRecovery();
      if (this.net.isHost) {
        this.host.flush();
        this.snapshots.saveLocalCopy();
      }
    };
    window.addEventListener('beforeunload', this._onUnload);

    // --- Start
    this.chunks.buildAllNow(this.player.pos);
    this.hud.show(true);
    this.running = true;
    this.posT = 0;
    this.refreshT = 0;
    this.recallT = -1;
    this.pneumaticT = 0;
    this.engine.runRenderLoop(() => {
      // Ein Fehler, der hier hinausläuft, beendet die Bildschleife von Babylon für immer: Das Spiel stünde still
      try {
        this.frame();
      } catch (e) {
        this.onFrameError(e);
      }
    });
    window.__deepcore = this; // Debug-Zugriff in der Konsole

    // Sofort einen konsistenten Stand speichern (Weltliste, lokale Kopie)
    if (net.isHost) await this.snapshots.snapshot('Sitzungsstart');
    else await this.snapshots.saveLocalCopy();
    // aus dem Spiel genommene Upgrades beim Host erstatten lassen
    for (const key of Object.keys(playerState.upgrades || {}))
      if (RETIRED_UPGRADES[key]) {
        this.net.sendToHost({ t: 'retireUpgrade', key });
        delete playerState.upgrades[key];
        this.snapshots.savePlayer();
      }
    this.sendLoadout();
  }

  // ------------------------------------------------------------------ Hilfen

  loadout() {
    return { tools: { ...this.playerState.tools }, active: this.playerState.activeItem === 'block' ? 'hand' : this.playerState.activeTool, upgrades: { ...this.playerState.upgrades }, areaSel: this.playerState.areaSel ?? null, skip: this.playerState.pickupSkip || [] };
  }
  posArray() {
    const p = this.player?.pos;
    return p ? [p.x, p.y, p.z] : null;
  }
  /** Slot der Schnellleiste wählen (Tasten 1–9) */
  selectSlot(i) {
    const ps = this.playerState;
    this.build.stop();
    if (ps.hotSel === i) return;
    ps.hotSel = i;
    if (applySlot(ps)) this.sendLoadout();
    this.sound.play('ui');
  }

  /** Abbaufläche umschalten [C]: größte Fläche → … → 3×3 → einzelner Block → wieder größte */
  cycleArea() {
    const ps = this.playerState;
    if (ps.activeItem) return this.ui.toast('Nimm erst ein Werkzeug in die Hand.', 'info');
    const { area, maxArea } = playerStats(ps);
    if (!maxArea) return this.ui.toast('Kein Flächenabbau verfügbar – Upgrade „Abbaufläche“ im Shop kaufen.', 'info');
    const next = area > 0 ? area - 1 : maxArea;
    ps.areaSel = next === maxArea ? null : next;
    this.sendLoadout();
    this.sound.play('ui');
    this.ui.toast(next ? `Abbaufläche: ${next * 2 + 1}×${next * 2 + 1}` : 'Abbaufläche: aus (einzelner Block)', 'info');
  }

  /** Mausrad: durch alle 9 Slots der Schnellleiste */
  cycleSlot(dir) {
    const ps = this.playerState,
      step = dir > 0 ? 1 : HOTBAR_SIZE - 1;
    let i = (ps.hotSel + step) % HOTBAR_SIZE;
    // im Abenteuer sieht man die Slots nicht: leere überspringen
    if (this.adventure) for (let n = 0; n < HOTBAR_SIZE && !slotHas(ps, ps.hotbar[i]); n++) i = (i + step) % HOTBAR_SIZE;
    this.selectSlot(i);
  }

  /** Hand jeden Frame aus dem gewählten Slot ableiten (neue Werkzeuge/Gegenstände landen automatisch in freien Slots) */
  syncHand() {
    const ps = this.playerState;
    autoAdd(ps);
    if (applySlot(ps)) this.sendLoadout();
  }

  /** Spieler zum Startpunkt vor dem Lager setzen (ist der Platz zugebaut: darüber) */
  /** Ziel der Rückkehr: im Abenteuer die zuletzt besuchte Siedlung */
  homeSpot() {
    return this.adventure?.hero.home || this.state.base.home;
  }

  goHome(spread = 1) {
    const h = this.homeSpot();
    const x = h.x + (Math.random() - 0.5) * 2 * spread;
    const w = this.state.world;
    let y = h.y;
    const solid = (yy) => [-0.3, 0.3].some((dx) => [-0.3, 0.3].some((dz) => {
      const bx = Math.floor(x + dx), bz = Math.floor(h.z + dz), by = Math.floor(yy);
      return w.isSolid(bx, by, bz) || this.env.isSolid(bx, by, bz);
    }));
    for (let i = 0; i < 40 && (solid(y) || solid(y + 1) || solid(y + 1.8)); i++) y++;
    this.player.setPosition({ x, y, z: h.z, yaw: h.yaw, pitch: 0 });
  }

  /** Befehl /tp: neben einen Mitspieler stellen; ist dort kein Platz, genau auf seine Stelle */
  teleportBeside(t) {
    const pl = this.player;
    const dirs = [[0, 1], [1, 0], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    const spot = [2, 1.2]
      .flatMap((d) => dirs.map(([dx, dz]) => ({ x: t.x + dx * d, y: t.y + 0.02, z: t.z + dz * d })))
      .find((s) => !pl.collides(s.x, s.y, s.z) && pl.collides(s.x, s.y - 0.3, s.z));
    // an der freien Stelle zum Mitspieler schauen
    if (spot) pl.setPosition({ ...spot, yaw: Math.atan2(t.x - spot.x, t.z - spot.z), pitch: 0 });
    else pl.setPosition({ x: t.x, y: t.y, z: t.z });
    this.heat = 0;
    this.recallT = -1;
    document.getElementById('recall').classList.add('hidden');
    this.sound.play('ui');
  }

  /** Standorte der Basis-Gebäude haben sich geändert: Schutzzone und Darstellung erneuern */
  applyBase() {
    setBaseLayout(this.state.base);
    this.env.rebuildStations(this.state.base);
    if (this.ui.isPanel('map')) this.ui.refresh();
  }

  /** Host: Basis-Gebäude abbauen (Rückfrage: alle drei zusammen oder nur dieses) – danach startet der Bau-Modus */
  packStation(key) {
    const standing = STATION_KEYS.filter((k) => this.state.base[k]);
    const pack = (k) => () => {
      this.ui.closePanel();
      this.net.sendToHost({ t: 'packStation', k });
    };
    this.ui.openPanel({
      title: '🏗 Basis versetzen?',
      narrow: true,
      render: () => `<p>Abgebaute Gebäude stellst du mit [B] an einem neuen Platz wieder auf. So lange kann niemand sie benutzen.</p>
        <p>Der Inhalt des Lagers bleibt vollständig erhalten.</p>
        <p class="muted">Der Startpunkt und die Rückkehr [H] ziehen mit dem Lager um.</p>`,
      footer: () => `<button data-act="no">Abbrechen</button><button data-act="one">${escapeHtml(`Nur dieses: ${STATIONS[key].name}`)}</button>${standing.length > 1 ? `<button class="primary" data-act="all">Alle Gebäude abbauen (${standing.length})</button>` : ''}`,
      actions: { no: () => this.ui.closePanel(), one: pack([key]), all: pack([key, ...standing.filter((k) => k !== key)]) },
    });
  }

  /** Zurück zum Startpunkt (wie [H]) */
  startRecall() {
    if (this.rocket.seat) return this.ui.toast('Steig erst aus der Rakete aus.', 'bad');
    if (this.recallT < 0) this.recallT = 0;
    else this.cancelRecall();
  }

  /** [H] noch einmal: Rückkehr abbrechen */
  cancelRecall() {
    this.recallT = -1;
    document.getElementById('recall').classList.add('hidden');
    this.ui.toast('Rückkehr abgebrochen.', 'info', 2000);
  }

  sendLoadout() {
    this.net.sendToHost({ t: 'loadout', ...this.loadout() });
  }
  syncPlayerStateFromController() {
    if (!this.player) return;
    // in der Rakete: gespeichert wird der Platz neben der Rampe (sonst stünde man beim Laden in der Luft)
    const p = (this.player.seatPos && this.rocket?.exitSpot()) || this.player.pos;
    if (Number.isFinite(p.x + p.y + p.z)) this.playerState.position = { x: p.x, y: p.y, z: p.z, yaw: this.player.yaw, pitch: this.player.pitch };
    this.playerState.name = this.profile.name;
  }

  colliders() {
    return this.env.colliders.concat(this.machines.colliders());
  }

  applySettings() {
    const s = this.profile.settings;
    this.player.sensitivity = s.sensitivity;
    this.player.invertY = s.invertY;
    this.player.autoStep = s.autoStep !== false;
    this.sceneManager.camera.fov = (s.fov * Math.PI) / 180;
    if (this.sound) this.sound.volume = s.volume ?? DEFAULT_VOLUME;
    this.music?.setVolume(s.music ?? DEFAULT_MUSIC);
    // Grafikqualität
    const q = QUALITY[s.quality] || QUALITY.high;
    // Sichtweite: eigene Wahl oder passend zur Grafikqualität
    const view = VIEW_RANGES[s.view];
    GameConfig.render.surfaceRadius = view?.surf || q.surf;
    GameConfig.render.deepRadius = view?.deep || q.deep;
    applyDisplay(s);
    document.documentElement.dataset.plain = (q.water ?? 2) < 2 ? 'on' : ''; // Anzeigen ohne Unschärfe (styles.css)
    if (!s.autoScale) this.autoScale = null;
    else this.autoScale ??= new AutoScale();
    this.applyScale();
    if (this.weather) this.weather.density = q.precip;
    this.sceneManager.skyDetail = q.sky ?? 1;
    this.chunks?.setWaterQuality(q.water ?? 2, s.waterMirror ?? (q.water ?? 2) >= 2);
    if (this.gfx) {
      this.gfx.setQuality(q.water ?? 2);
    }
    this.showFps = !!s.fps;
    // Tastenbelegung
    this.input.setRemap(buildRemap(s.keys));
  }

  /** Auflösung des 3D-Bilds: Der Seitenzoom vergrößert nur die Oberfläche und wird herausgerechnet */
  applyScale() {
    const q = QUALITY[this.profile.settings.quality] || QUALITY.high;
    this.engine.setHardwareScalingLevel((q.scale === 'dpr' ? 1 / (window.devicePixelRatio || 1) : q.scale / uiZoom()) * (this.autoScale?.factor ?? 1));
  }

  updateSettings(patch) {
    Object.assign(this.profile.settings, patch);
    this.applySettings();
    this.saveManager.saveProfile(this.profile);
    this.ui.refresh();
  }

  /** Besonderen Ort betreten: einmal je Welt melden und als Wegpunkt vorschlagen */
  lookForPlaces(dt) {
    const { places, sites } = this.state.world.gen;
    if ((!places && !sites) || (this.placeT = (this.placeT || 0) - dt) > 0) return;
    this.placeT = 1;
    const p = this.player.pos,
      here = sites?.here(p.x, p.y, p.z) || places?.here(p.x, p.y, p.z);
    if (!here) return;
    const k = `${this.state.meta.planet}:${here.kind}:${here.x},${here.z}`,
      seen = (this.playerState.places ||= []);
    if (seen.includes(k)) return;
    seen.push(k);
    this.sound.play('coin', 0.7);
    this.ui.toast(here.size === 'small' || here.size === 'lair' || here.safe || here.dungeon ? `Entdeckt: ${tr(here.name)}!` : `Entdeckt: ${tr(here.name)}! Schau dich nach Truhen um.`, 'good', here.size === 'small' ? 3500 : 6000);
  }

  /** Nächstgelegene Station / Maschine für [E] */
  computeInteraction() {
    if (this.rocket.seat) return this.rocket.interaction();
    const p = this.player.pos;
    const folk = this.adventure?.town.interaction(p);
    if (folk) return folk;
    const mt = this.mining.machineTarget;
    // fertige Rakete: [E] steigt direkt ein, Tank und Ziel gibt es am Steuerpult in der Kabine (oder [Shift+E])
    if (mt && this.rocket.canBoard(mt)) return { kind: 'machine', board: true, id: mt.id, label: `<span class="key">E</span>Einsteigen · <span class="key">Shift+E</span>${escapeHtml(MACHINES[mt.type].name)} öffnen` };
    if (mt && (MACHINES[mt.type].kind === 'lamp' || MACHINES[mt.type].kind === 'switch')) {
      const on = MACHINES[mt.type].kind === 'lamp' ? !mt.off : !mt.dark;
      return { kind: 'machine', toggle: !on, id: mt.id, label: `<span class="key">E</span>${escapeHtml(MACHINES[mt.type].name)}: ${on ? 'ausschalten' : 'einschalten'} · <span class="key">Shift+E</span>öffnen · <span class="key">X</span>abbauen` };
    }
    // eine Rampe mit Rakete lässt sich nicht abbauen
    if (mt) return { kind: 'machine', id: mt.id, label: `<span class="key">E</span>${escapeHtml(MACHINES[mt.type].name)}${mt.stage ? '' : ' · <span class="key">X</span>abbauen'}` };
    const e = this.player.eye,
      f = this.player.forward;
    const hit = raycastVoxel(this.state.world, e.x, e.y, e.z, f.x, f.y, f.z, 5);
    if (hit && BLOCKS[hit.id]?.shape === 'door') return { kind: 'site', label: `<span class="key">E</span>${BLOCKS[hit.id].open ? 'Tür schließen' : 'Tür öffnen'}`, act: () => this.gear.useDoor(hit) };
    if (hit && hit.id === BLOCK_BY_KEY.showcase.id) return { kind: 'site', label: '<span class="key">E</span>Vitrine', act: () => openShowcase(this, `${hit.x},${hit.y},${hit.z}`) };
    // Kiste im Blick?
    if (this.state.chests.size || this.state.sorters.size || this.state.signs.size) {
      if (hit && isChest(hit.id)) return { kind: 'chest', id: `${hit.x},${hit.y},${hit.z}`, label: '<span class="key">E</span>Kiste öffnen' };
      if (hit && BLOCKS[hit.id]?.shape === 'sign') return { kind: 'sign', id: `${hit.x},${hit.y},${hit.z}`, label: '<span class="key">E</span>Schild beschriften' };
      if (hit && hit.id === BLOCK_BY_KEY.sorter.id) return { kind: 'sorter', id: `${hit.x},${hit.y},${hit.z}`, label: '<span class="key">E</span>Sortierer einstellen' };
    }
    const shopman = this.state.meta.trader;
    if (shopman && shopman.planet === this.state.meta.planet && Math.hypot(shopman.x - p.x, shopman.z - p.z) < 3.5 && Math.abs(shopman.y - p.y) < 3) return { kind: 'trader', label: '<span class="key">E</span>Mit dem Händler handeln' };
    const deep = this.deepFx.interaction(p);
    if (deep) return deep;
    const host = this.siteFx.residentNear(p);
    if (host) return { kind: 'resident', site: host, label: '<span class="key">E</span>Ansprechen' };
    const plant = this.siteFx.consoleNear(p);
    if (plant) return { kind: 'station', site: plant, label: '<span class="key">E</span>Generator' };
    const spot = this.siteFx.spotNear(p) || this.abyssFx.spotNear(p);
    if (spot) return spot;
    const pet = this.gear.taming.label();
    if (pet) return { kind: 'pet', label: pet };
    if (this.portal.near(p)) return { kind: 'portal', label: `<span class="key">E</span>${this.portal.label}` };
    let best = null;
    for (const k of STATION_KEYS) {
      const d = this.env.stationDist(k, p.x, p.z, p.y);
      if (d <= STATION_RANGE && (!best || d < best.d)) best = { kind: k, station: true, d, label: `<span class="key">E</span>${STATIONS[k].name}${this.net.isHost ? ' · <span class="key">X</span>versetzen' : ''}` };
    }
    return best;
  }

  // ------------------------------------------------------------------ Frame

  /** Fehler in einem Bild: melden (jeden nur einmal), das Bild trotzdem zeichnen und weiterspielen */
  onFrameError(e) {
    const key = String(e?.stack || e).slice(0, 400);
    this._frameErrors ||= new Set();
    if (!this._frameErrors.has(key) && this._frameErrors.size < 50) {
      this._frameErrors.add(key);
      console.error('[game] Fehler im Bild:', e);
      if (this._frameErrors.size === 1 && this.running && !this.exiting) this.ui.toast('Im Spiel ist ein Fehler aufgetreten. Es läuft weiter, speichere zur Sicherheit mit F5.', 'warn', 8000);
    }
    this.input.endFrame(); // sonst löst derselbe Tastendruck im nächsten Bild wieder aus
    try {
      this.scene.render();
    } catch {}
  }

  frame() {
    if (!this.running) return;
    // Beim Beenden ist die Simulation eingefroren: der gespeicherte Endstand bleibt der letzte Stand
    if (this.exiting) return;
    // Hinter offenen Fenstern reicht jedes zweite Bild, solange es flüssig läuft (die Zeit läuft trotzdem richtig weiter)
    this.frameMs = (this.frameMs || 0) + this.engine.getDeltaTime();
    if (this.ui.panelOpen && this.frameMs < 20) return;
    const ms = this.frameMs;
    this.frameMs = 0;
    if (this.autoScale && !this.ui.panelOpen && this.autoScale.update(ms)) this.applyScale();
    const dt = Math.min(0.05, ms / 1000);
    const locked = this.input.locked && !this.ui.panelOpen && !this.chat.open;

    if (locked) {
      const m = this.input.consumeMouse();
      this.player.look(m.dx, m.dy);
      if (m.wheel && this.build.active) this.build.cycle(m.wheel);
      else if (m.wheel) this.cycleSlot(m.wheel);
    } else this.input.consumeMouse();

    this.rocket.update(dt, locked ? this.input : null);
    this.player.update(dt, this.input);
    this.updateFluidHazards(dt);
    this.footsteps.update(dt);
    this.achievements.update(dt);
    this.updateDuck(dt);
    this.syncHand();
    const free = locked && !this.player.seatPos && !this.build.active;
    this.mining.update(dt, this.input, free && (!this.playerState.activeItem || this.playerState.activeItem === 'block'), free);
    this.gear.update(dt, this.input, locked && !this.player.seatPos && !this.build.active);
    // Einmaliger Tipp, wenn man sich tiefer eingegraben hat
    if (!this.stuckHintShown && this.player.cover >= 4) {
      this.stuckHintShown = true;
      this.ui.toast(this.adventure ? 'Tipp: Festgesteckt? [H] bringt dich zurück in deine Siedlung.' : 'Tipp: Festgesteckt? [H] bringt dich zum Startpunkt. Leitern & Enterhaken gibt es im Shop.', 'info', 8000);
    }
    if (locked) this.build.update(dt, this.input);
    this.adventure?.update(dt, this.input, free);
    this.interaction = locked ? this.computeInteraction() : null;

    // Rückkehr zur Basis
    if (this.recallT >= 0) {
      this.recallT += dt;
      const f = this.recallT / GameConfig.player.recallTime;
      const el = document.getElementById('recall');
      el.classList.remove('hidden');
      el.querySelector('.bar > div').style.width = Math.min(100, f * 100) + '%';
      if (f >= 1) {
        this.portal.remember();
        this.goHome();
        this.recallT = -1;
        el.classList.add('hidden');
        this.sound.play('coin');
        this.achievements.unlock('recall');
      }
    }
    this.pneumaticT -= dt;

    // Netzwerk: eigene Position senden
    this.posT -= dt;
    if (this.posT <= 0) {
      this.posT = 1 / GameConfig.net.posRate;
      const p = this.player.pos;
      this.net.sendToHost({ t: 'pos', p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], yaw: +this.player.yaw.toFixed(3), pitch: +this.player.pitch.toFixed(3), m: this.mining.active ? 1 : 0, c: this.rocket.cabinPos() }, true);
    }

    this.host?.update(dt);
    // Tageszeit: der Host zählt selbst, Mitspieler laufen lokal mit und werden regelmäßig korrigiert
    if (!this.host) {
      const meta = this.state.meta,
        t = meta.dayTime + dt;
      meta.dayTime = t % DAY_LEN;
      if (t >= DAY_LEN) meta.day = (meta.day || 0) + 1;
    }
    this.day = dayInfo(this.state.meta.dayTime);
    this.machines.update(dt);
    this.rocket.place();
    // Mitspieler: Brennstoff-Timer der Generatoren lokal weiterlaufen lassen (der Host korrigiert bei jeder neuen Kohle)
    // … ebenso Akkustand unter Tage und Ladefortschritt der Wallboxen
    if (!this.host) this.clientMachineTimers(dt);
    this.drops.update(dt);
    this.falling.update(dt);
    this.remotePlayers.update(dt, this.animals?.day, this.rocket);
    this.effects.update(dt, this.sceneManager.camera.position);
    this.eventsFx.update(dt);
    this.siteFx.update(dt);
    this.deepFx.update(dt);
    this.abyssFx.update(dt);
    this.portal.update(dt);
    this.worldFx.update(dt);
    this.pings.update(dt);
    this.lookForPlaces(dt);
    this.ambience.update(dt);
    this.soundscape.update(dt, this);
    this.weather.update(dt);
    this.music.update(dt, this.musicInfo(dt), this.day.night);
    this.env.update(dt, this.player?.pos);
    this.animals?.update(dt, this.sceneManager.camera.position, this.day.night);
    try {
      this.fish?.update(dt, this.sceneManager.camera.position);
    } catch (e) {
      // reine Deko: ein Fehler hier darf das Spiel nicht anhalten
      console.warn('Fische abgeschaltet:', e);
      this.fish?.dispose();
      this.fish = null;
    }
    this.chunks.updateView(this.player.pos);
    this.chunks.update(this.player.pos, false, dt);
    this.chunks.updateVisibility(this.sceneManager.camera.position, dt);
    this.machines.cull(this.chunks.vis, this.sceneManager.camera.position, dt);
    this.animals && (this.animals.sight = this.chunks.vis);
    this.sceneManager.moonCycle = ((((this.state.meta.day || 0) + this.day.p) % 8) + 8) % 8 / 8;
    this.sceneManager.updateAtmosphere(this.player.cover, this.sceneManager.camera.position, dt, this.player.eyeFluid, this.playerState.gear?.lamp ? 1 : 0, this.day, this.playerState.lavaproof);
    const sm = this.sceneManager;
    this.chunks.setWaterEnv(sm, sm.camera.position, [sm.sky, sm.sunMesh, sm.moonMesh, sm.stars, ...(this.env?.cloudTiles || [])]);
    if (this.chunks.hurry && !this.rocket.flight.active) this.chunks.hurry = false; // gelandet: wieder flüssig statt schnell
    // im All ist die Welt ausgeblendet: ihre Schattenkarte bleibt, wie sie ist
    this.gfx.update(sm.camera.position, this.player.cover < 10 && !this.player.eyeFluid && !this.rocket.flight.active, this.chunks);
    this.snapshots.update(dt);
    this.hud.update(dt);
    this.miniPlayer.update(dt);
    this.tutorial.update(dt);
    this.playerState.stats.playTimeS += dt;

    this.refreshT -= dt;
    if (this.refreshT <= 0) {
      this.refreshT = 0.5;
      this.ui.refresh(true);
    }
    this.input.endFrame();
    this.scene.render();
  }

  /**
   * Wasser & Lava am Spieler: Schwimmgeräusche, Überlagerung unter Wasser,
   * Hitze in Lava -> nach kurzer Zeit Rettung zur Basis (Items bleiben erhalten).
   */

  /** Mitspieler: Timer der Maschinen lokal weiterlaufen lassen, der Host korrigiert regelmäßig */
  clientMachineTimers(dt) {
    if (this.state.paused) return; // Host hat die Maschinen pausiert (niemand aktiv)
    let nets = null;
    for (const m of this.state.machines.values()) {
      if (m.status !== 'active') continue;
      const kind = MACHINES[m.type]?.kind;
      if (kind === 'generator') {
        if (m.fuel > 0) m.fuel = Math.max(0, m.fuel - dt);
      } else if (kind === 'wallbox') {
        if (!(m.slots?.akku_leer > 0)) continue;
        nets = nets || powerNetworks(this.state.machines);
        const p = machinePower(this.state.machines, m, nets);
        if (p.speed > 0) m.charge = Math.min(batCap() * 0.999, (m.charge || 0) + wallboxKw(m) * p.ratio * dt * (1 + bonus('grid')));
      } else if (m.ug && m.bat > 0) m.bat = Math.max(0, m.bat - machineDemand(m) * dt);
    }
  }
  updateFluidHazards(dt) {
    const pl = this.player;
    const moving = Math.hypot(pl.vel.x, pl.vel.z) > 0.6 || Math.abs(pl.vel.y) > 1;
    this.fluidSoundT -= dt;
    if (pl.inFluid && this.fluidSoundT <= 0) {
      if (pl.inFluid === 2) {
        this.sound.playFx('sizzle', 0.5);
        this.fluidSoundT = 0.55;
      } else if (moving) {
        this.sound.playFx('swim', 0.6);
        this.fluidSoundT = 0.7;
      }
    }
    // Befehl /lava: keine Hitze, keine Rettung zur Basis, klarere Sicht
    const safe = !!this.playerState.lavaproof;
    if (pl.inFluid === 2 && !safe) this.heat += dt;
    else this.heat = Math.max(0, this.heat - dt * 0.7);
    if (this.heat >= 2.2) {
      this.heat = 0;
      this.portal.remember();
      this.goHome();
      this.recallT = -1;
      document.getElementById('recall').classList.add('hidden');
      this.ui.toast('🔥 Viel zu heiß! Du wurdest zur Basis gerettet – dein Rucksack ist unversehrt.', 'bad', 6000);
      this.achievements.unlock('hot_feet');
    }
    const el = this.fluidOverlay;
    const cls = pl.eyeFluid === 1 ? 'water' : pl.eyeFluid === 2 ? (safe ? 'lava safe' : 'lava') : '';
    if (el.dataset.k !== cls) {
      el.dataset.k = cls;
      el.className = cls;
    }
    el.style.setProperty('--heat', Math.min(1, this.heat / 2.2).toFixed(3));
  }

  /** Easter Egg: in der Nähe des versteckten Quietscheentchens quakt es leise */
  updateDuck(dt) {
    this.duckT = (this.duckT ?? 3) - dt;
    if (this.duckT > 0) return;
    this.duckT = 3.5 + Math.random() * 4;
    const d = this.state.world.gen.duck;
    const p = this.player.pos;
    const dist = Math.hypot(d.x + 0.5 - p.x, d.y + 0.5 - p.y, d.z + 0.5 - p.z);
    if (dist > 12 || this.state.world.getBlock(d.x, d.y, d.z) !== BLOCK_BY_KEY.duck.id) return;
    this.sound.playBlock(BLOCK_BY_KEY.duck, 'break', Math.max(0.15, 1 - dist / 12));
  }

  /** Hintergrund-Tab: Host simuliert & synchronisiert weiter (rAF pausiert dort) */
  onVisibility() {
    clearInterval(this._bgTimer);
    if (this.exiting) return;
    if (document.hidden) {
      this.snapshots.savePlayer();
      this.snapshots.saveRecovery();
      if (this.net.isHost) {
        let last = performance.now();
        this._bgTimer = setInterval(() => {
          const now = performance.now();
          const dt = Math.min(5, (now - last) / 1000);
          last = now;
          this.host.update(dt);
          this.snapshots.update(dt);
        }, 250);
      }
    }
  }

  // ------------------------------------------------------------------ Eingaben

  onKey(code, e) {
    if (!this.running || this.chat.open) return;
    const panel = this.ui.panelOpen;
    if (code === 'F1') {
      e.preventDefault();
      if (this.ui.isPanel('help')) this.ui.closePanel();
      else openHelp(this);
      return;
    }
    if (code === 'F5') {
      e.preventDefault();
      if (!e.repeat) this.manualSave();
      return;
    }
    if (panel) {
      // Inventar: Maus über einem Gegenstand + Zifferntaste legt ihn in diesen Slot
      if (/^Digit[1-9]$/.test(code) && this.ui.current?.onDigit) return this.ui.current.onDigit(+code.slice(5) - 1);
      if (code === 'Escape') this.ui.closePanel();
      else if (this.ui.current?.onKey) this.ui.current.onKey(code);
      else if ((code === 'Tab' || code === 'KeyI') && this.ui.isPanel('inventory')) this.ui.closePanel();
      else if (code === 'KeyE' && ['shop', 'sell', 'storage', 'machine', 'trader', 'chest', 'sorter', 'resident', 'station', 'town', 'folk', 'showcase'].includes(this.ui.current?.key)) this.ui.closePanel();
      else if (code === 'KeyJ' && this.ui.isPanel('pause') && this.ui.current.tab === 'ach') this.ui.closePanel();
      else if (code === 'KeyN' && this.ui.isPanel('pause') && this.ui.current.tab === 'path') this.ui.closePanel();
      else if (code === 'KeyM' && this.ui.isPanel('map')) this.ui.closePanel();
      else if (code === 'KeyL' && this.ui.isPanel('finds')) this.ui.closePanel();
      if (code === 'Tab') e.preventDefault();
      return;
    }
    // „/“ öffnet die Konsole. Auf deutschen Tastaturen ist das Shift+7: beim Sprinten wählt es weiter Slot 7
    if (e?.key === '/' && this.input.map(e.code) === e.code && !['KeyW', 'KeyA', 'KeyS', 'KeyD'].some((k) => this.input.keys.has(k))) {
      e.preventDefault();
      this.chat.openInput('/');
      return;
    }
    if (!this.input.locked) {
      // Maus nicht gefangen (z. B. Wiedereinfangen nach dem Menü vom Browser abgelehnt):
      // Esc öffnet das Menü, jede andere Taste fängt die Maus wieder ein
      if (code === 'Escape') openPauseMenu(this);
      else this.input.requestLock();
      return;
    }
    // in der Raketenkabine: nicht graben, bauen oder zurückkehren
    if (this.rocket.seat && ['KeyR', 'KeyG', 'KeyB', 'KeyF', 'KeyX', 'KeyH', 'KeyC'].includes(code)) return;
    if (this.adventure?.dead) {
      if (code === 'KeyE' || code === 'Space') this.adventure.respawn();
      else if (code === 'Escape') openPauseMenu(this);
      return;
    }
    if (this.adventure) {
      if (code === 'KeyK') return this.adventure.ui.open();
      if (code === 'KeyQ') return this.adventure.dodge();
      if (code === 'KeyC') return this.adventure.potion();
      if (code === 'KeyF') return this.adventure.skill();
      if (code === 'KeyR') return this.adventure.ult();
      if (code === 'KeyG') return this.adventure.feat(0);
      if (code === 'KeyV') return this.adventure.feat(1);
      if (code === 'KeyL') return this.adventure.ui.open('skills');
      if (code === 'KeyJ') return this.adventure.ui.open('quests');
      if (code === 'KeyN') return this.adventure.town.guide.cycle();
      // Maschinen und Rohrpost gibt es in diesem Modus nicht
      if (['KeyB', 'KeyX'].includes(code)) return;
    }
    switch (code) {
      case 'KeyE': {
        const it = this.interaction;
        if (!it || it.kind === 'info') break;
        this.sound.play('ui');
        if (it.board && !e?.shiftKey) this.rocket.enter(it.id);
        else if (it.board) openMachine(this, it.id);
        else if (it.toggle !== undefined && !e?.shiftKey) this.net.sendToHost({ t: 'mpower', id: it.id, off: !it.toggle });
        else if (it.toggle !== undefined) openMachine(this, it.id);
        else if (it.kind === 'machine') e?.shiftKey ? quickTransfer(this, it.id) : openMachine(this, it.id);
        else if (it.kind === 'cabin') this.rocket.interact(it.act);
        else if (it.kind === 'pet') this.gear.taming.command(!!e?.shiftKey);
        else if (it.kind === 'portal') this.portal.enter();
        else if (it.kind === 'trader') openTrader(this);
        else if (it.kind === 'resident') openResident(this, it.site);
        else if (it.kind === 'station') openStation(this, it.site);
        else if (it.kind === 'site') it.act();
        else if (it.kind === 'shop') openShop(this);
        else if (it.kind === 'sell') openSell(this);
        else if (it.kind === 'storage') openStorage(this);
        else if (it.kind === 'chest') openChest(this, it.id);
        else if (it.kind === 'sorter') openSorter(this, it.id);
        else if (it.kind === 'sign') openSign(this, it.id);
        break;
      }
      case 'Tab':
      case 'KeyI':
        e.preventDefault();
        // im Abenteuer ist die Ausrüstung das Inventar
        if (this.adventure) this.adventure.ui.open();
        else openInventory(this);
        break;
      case 'KeyJ':
        openPauseMenu(this, 'ach');
        break;
      case 'KeyN':
        openPauseMenu(this, 'path');
        break;
      case 'KeyM':
        openMap(this);
        break;
      case 'KeyO':
        openMusic(this);
        break;
      case 'KeyL':
        openFinds(this);
        break;
      case 'KeyU':
        if (!this.adventure) this.gear.echo();
        break;
      case 'KeyR':
        if (this.build.active && this.build.rotate()) break;
        if (this.gear.planner.rotate()) break;
        this.gear.scan();
        break;
      case 'KeyP':
        this.gear.taming.command(!!e?.shiftKey);
        break;
      case 'KeyT':
        this.pings.send();
        break;
      case 'KeyG':
        this.gear.throwDynamite();
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
      case 'Digit5':
      case 'Digit6':
      case 'Digit7':
      case 'Digit8':
      case 'Digit9':
        this.selectSlot(+code.slice(5) - 1);
        break;
      case 'KeyB':
        this.build.toggle();
        break;
      case 'KeyF':
        this.gear.fireHook();
        break;
      case 'KeyX': {
        const mt = this.mining.machineTarget;
        if (mt) removeMachine(this, mt.id);
        else if (this.interaction?.station && this.net.isHost) this.packStation(this.interaction.kind);
        break;
      }
      case 'KeyH':
        // gehaltene Taste nicht mehrfach werten, sonst bricht sie die eigene Rückkehr ab
        if (!e?.repeat) this.startRecall();
        break;
      case 'KeyC':
        this.cycleArea();
        break;
      case 'KeyV': {
        const st = playerStats(this.playerState);
        if (this.tubeBlocked()) this.sendBalloon();
        else if (!st.pneumaticCooldown) this.ui.toast('Rohrpost-Upgrade im Shop kaufen, um von überall einzulagern.', 'warn');
        else if (this.pneumaticT > 0) this.ui.toast(`Rohrpost lädt noch (${Math.ceil(this.pneumaticT)} s).`, 'warn');
        else if (!itemsCount(tradeable(this.playerState.inventory))) this.ui.toast('Keine Rohstoffe im Rucksack.', 'info');
        else {
          const items = this.inventory.claim(tradeable(this.playerState.inventory), 'deposited');
          if (!itemsCount(items)) break;
          this.net.sendToHost({ t: 'deposit', items, remote: true });
          this.pneumaticT = st.pneumaticCooldown;
        }
        break;
      }
      case 'Escape':
        openPauseMenu(this);
        break;
      case 'Enter':
        this.chat.openInput();
        break;
    }
  }

  /** Hält der Fluch hier die Rohrpost auf? (Abgrund von Vorago) */
  tubeBlocked(y = this.player.pos.y) {
    return tubeBlocked(this.state.meta.planet, y);
  }

  /** Rucksack mit einem Postballon ins gemeinsame Lager schicken; einzigartige Relikte behält man bei sich */
  sendBalloon() {
    const load = tradeable(this.playerState.inventory);
    for (const k of Object.keys(RELIC_POWER)) delete load[k];
    if (!(this.inventory.spare('balloon') > 0)) return this.ui.toast('Der Fluch hält die Rohrpost auf. Postballons aus dem Shop tragen deine Funde nach oben.', 'warn', 6000);
    if (this.pneumaticT > 0) return this.ui.toast(`Der nächste Ballon ist gleich startklar (${Math.ceil(this.pneumaticT)} s).`, 'warn');
    if (!itemsCount(load)) return this.ui.toast('Keine Rohstoffe im Rucksack.', 'info');
    const items = this.inventory.claim({ ...load, balloon: 1 }, 'deposited');
    if (!items.balloon) return;
    this.net.sendToHost({ t: 'deposit', items, remote: true, balloon: true });
    this.pneumaticT = 4;
  }

  resume() {
    // Das Schließen fängt die Maus schon ein. Zweimal hintereinander verlangt, gibt der Browser sie gleich wieder frei
    if (this.ui.panelOpen) this.ui.closePanel();
    else this.input.requestLock();
  }

  // ------------------------------------------------------------------ Speichern / Multiplayer

  /** Laufendes Speichern abwarten (höchstens 5 s): Ein zweites daneben würde übersprungen */
  async savingDone() {
    for (let i = 0; i < 100 && this.snapshots.saving; i++) await new Promise((r) => setTimeout(r, 50));
  }

  async manualSave() {
    await this.savingDone();
    if (this.net.isHost) {
      const ok = await this.snapshots.snapshot('Manuell', { backup: true });
      this.ui.toast(ok ? `Welt gespeichert (rev ${this.state.meta.rev}) – Mitspieler erhalten den Stand.` : 'Speichern fehlgeschlagen!', ok ? 'good' : 'bad');
    } else {
      const ok = await this.snapshots.saveLocalCopy();
      this.ui.toast(ok ? `Lokale Weltkopie gespeichert (rev ${this.state.meta.rev}).` : 'Speichern fehlgeschlagen!', ok ? 'good' : 'bad');
    }
    this.ui.refresh();
  }

  async exportWorld() {
    await this.savingDone();
    if (this.net.isHost) await this.snapshots.snapshot('Export');
    else await this.snapshots.saveLocalCopy();
    await this.saveManager.exportWorld(this.state.meta.worldId, this.profile.profileId);
  }

  async openLobby({ code = null, silent = false } = {}) {
    const meta = this.state.meta;
    let check = { warnings: [] };
    if (!silent) {
      setLoading('Prüfe Weltversion beim Lobby-Server…');
      try {
        check = await checkBeforeHosting({ meta, saveManager: this.saveManager, net: this.net });
      } finally {
        setLoading(null);
      }
    }
    if (code) this.net.code = code;
    if (check.registryError) {
      this.ui.toast(check.registryError + ' Läuft der Server (npm run dev)?', 'bad', 6000);
      openPauseMenu(this, 'mp');
      return;
    }
    if (check.warnings.length) {
      const ok = await this.ui.confirm({
        title: '⚠️ Versionswarnung',
        html: check.warnings.map((w) => `<div class="notice">${escapeHtml(w)}</div>`).join('') + '<p>Trotzdem hosten?</p>',
        ok: 'Trotzdem hosten',
        danger: true,
      });
      if (!ok) return openPauseMenu(this, 'mp');
    }
    try {
      setLoading('Öffne Lobby…');
      await this.snapshots.snapshot('Lobby geöffnet');
      const code = await this.net.openLobby({ worldId: meta.worldId, worldName: meta.name, rev: meta.rev, snapshotId: meta.snapshotId, name: this.profile.name });
      if (!silent) this.ui.toast(`Lobby offen! Einladungscode: ${code}`, 'good', 8000);
    } catch (e) {
      this.ui.toast('Lobby konnte nicht geöffnet werden: ' + e.message, 'bad', 6000);
    } finally {
      setLoading(null);
    }
    if (!silent) openPauseMenu(this, 'mp');
  }

  async closeLobby() {
    // Mitspieler endgültig verabschieden (sonst würde ein Nachfolger die Welt übernehmen)
    if (this.net.peers.size) {
      this.net.broadcast({ t: 'sessionEnd', reason: `${this.profile.name} hat die Lobby geschlossen.` });
      await new Promise((r) => setTimeout(r, 300));
    }
    this.net.closeLobby();
    this.ui.toast('Lobby geschlossen. Die Welt läuft lokal weiter.', 'info');
    this.ui.refresh();
  }

  async requestExit() {
    const ok = await this.ui.confirm({
      title: this.net.isHost ? 'Sitzung beenden?' : 'Welt verlassen?',
      html: this.net.isHost
        ? this.net.peers.size && this.net.lobbyOpen
          ? `Die Welt wird gespeichert. <b>${escapeHtml(this.host.successionOrder()[0]?.name || 'Ein Mitspieler')}</b> übernimmt automatisch als Host – die anderen spielen mit demselben Einladungscode weiter.`
          : 'Die Welt wird gespeichert und alle Mitspieler erhalten den finalen Stand. Danach kann jeder Mitspieler die Welt mit seiner Kopie selbst hosten.'
        : 'Deine lokale Weltkopie und dein persönlicher Spielstand werden gespeichert.',
      ok: this.net.isHost ? 'Beenden & speichern' : 'Verlassen',
    });
    if (ok) this.exitToMenu();
    else openPauseMenu(this);
  }

  async exitToMenu() {
    if (this.exiting) return;
    this.exiting = true;
    clearInterval(this._bgTimer);
    setLoading('Speichere…');
    try {
      if (this.net.isHost) {
        // Simulation steht (frame() kehrt sofort zurück). Laufendes Autosave abwarten, sonst würde der Endstand übersprungen.
        await this.savingDone();
        await this.snapshots.snapshot('Sitzungsende', { backup: true });
        if (this.net.peers.size) {
          // Host-Übergabe: der am längsten verbundene Mitspieler übernimmt die Welt mit demselben Code
          const next = this.host.successionOrder()[0];
          const handover = next && this.net.lobbyOpen ? { profileId: next.profileId, name: next.name, code: this.net.code } : null;
          this.net.broadcast({ t: 'sessionEnd', handover, reason: handover ? `${this.profile.name} hat die Welt verlassen – ${next.name} übernimmt als Host.` : `${this.profile.name} hat die Sitzung beendet.` });
          // kurz auf Bestätigungen der Mitspieler warten
          const t0 = performance.now();
          while (performance.now() - t0 < 3000) {
            const a = this.snapshots.ackStatus();
            if (a.current >= a.total) break;
            await new Promise((r) => setTimeout(r, 100));
          }
          await new Promise((r) => setTimeout(r, 300)); // sessionEnd zustellen lassen
        }
      } else {
        this.net.sendToHost({ t: 'bye' });
        await this.snapshots.saveLocalCopy();
      }
      await this.saveManager.clearRecovery(this.state.meta.worldId);
    } catch (e) {
      console.error(e);
    }
    const meta = { ...this.state.meta };
    this.dispose();
    setLoading(null);
    this.app.showMenu();
    return meta;
  }

  /** Host hat die Sitzung regulär beendet (Client) */
  async onSessionEnded(reason) {
    if (this.exiting) return;
    this.exiting = true;
    // Der finale Snapshot kam direkt davor; eigene Kopie sicher speichern
    await new Promise((r) => setTimeout(r, 300));
    await this.snapshots.saveLocalCopy();
    await this.saveManager.clearRecovery(this.state.meta.worldId);
    const meta = { ...this.state.meta };
    this.dispose();
    this.app.showMenu();
    await this.ui.alert({
      title: 'Sitzung beendet',
      html: `<p>${escapeHtml(reason)}</p><div class="notice info">Deine vollständige Weltkopie <b>${escapeHtml(meta.name)}</b> (rev ${meta.rev}) ist lokal gespeichert. Du kannst die Welt jetzt im Hauptmenü selbst hosten.</div>`,
    });
  }

  /** Der Host hat die Welt geordnet verlassen und einen Nachfolger bestimmt */
  async onHandover(handover, reason) {
    if (this.exiting) return;
    this.exiting = true;
    await new Promise((r) => setTimeout(r, 300)); // finaler Snapshot kam direkt davor
    await this.snapshots.saveLocalCopy();
    const worldId = this.state.meta.worldId;
    this.dispose();
    if (handover.profileId === this.profile.profileId) {
      return this.app.takeOverWorld(worldId, handover.code, reason + ' Du bist jetzt Host.');
    }
    // Andere: dem neuen Host mit demselben Code folgen
    for (let attempt = 1; attempt <= 8; attempt++) {
      setLoading(`${handover.name} übernimmt als Host – verbinde (${attempt}/8)…`);
      await new Promise((r) => setTimeout(r, attempt === 1 ? 2500 : 2500));
      if (await this.app.joinGame(handover.code, { quiet: true, force: true })) {
        this.ui.toast(reason, 'info', 7000);
        return;
      }
    }
    setLoading(null);
    this.app.showMenu();
    this.ui.toast(`${handover.name} konnte die Welt nicht übernehmen. Deine Weltkopie ist gespeichert – du kannst sie selbst hosten.`, 'warn', 9000);
  }

  /** Verbindung zum Host verloren (Client) */
  async onDisconnected(reason) {
    if (this.exiting || this.net.isHost) return;
    this.exiting = true;
    await this.snapshots.saveLocalCopy();
    const code = this.net.code;
    const meta = { ...this.state.meta };
    this.dispose();
    // Kurze Aussetzer (WLAN, Router): automatisch neu verbinden – außer der Host hat dich entfernt
    const final = /entfernt|beendet/i.test(reason);
    if (!final && code) {
      const succ = this.succession;
      const iAmNext = succ?.order?.[0]?.profileId === this.profile.profileId;
      // Ist gerade der Lobby-Server unerreichbar, liegt es am eigenen Netz und nicht am Host: Dann nichts übernehmen
      const takeOver = () => {
        if (!iAmNext || this.app.offline) return false;
        setLoading(null);
        this.app.takeOverWorld(meta.worldId, code, 'Der Host ist nicht mehr erreichbar – du übernimmst die Welt als Host.');
        return true;
      };
      for (let attempt = 1; attempt <= 3; attempt++) {
        setLoading(`Verbindung verloren – verbinde neu (Versuch ${attempt}/3)…`);
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        if (await this.app.joinGame(code, { quiet: true, force: true })) return;
      }
      // Erst nach allen Versuchen ist der Host wohl wirklich weg. Schon nach dem ersten übernommen, spielten nach einem
      // kurzen Aussetzer beide dieselbe Welt getrennt weiter
      if (takeOver()) return;
      // Andere warten etwas länger, falls gerade ein Mitspieler die Welt übernimmt
      if (succ?.order?.length) {
        for (let attempt = 1; attempt <= 5; attempt++) {
          setLoading(iAmNext ? `Verbindung verloren – verbinde neu (Versuch ${attempt}/5)…` : `${succ.order[0].name} übernimmt vermutlich als Host – verbinde (${attempt}/5)…`);
          await new Promise((r) => setTimeout(r, 3000));
          if (await this.app.joinGame(code, { quiet: true, force: true })) return;
          if (takeOver()) return;
        }
      }
      setLoading(null);
    }
    this.app.showMenu();
    const retry = await this.ui.confirm({
      title: 'Verbindung verloren',
      html: `<p>${escapeHtml(reason)}</p><div class="notice info">Dein letzter bestätigter Stand (rev ${meta.rev}) ist lokal gespeichert.</div>`,
      ok: 'Erneut verbinden',
      cancel: 'Hauptmenü',
    });
    if (retry && code) this.app.joinGame(code);
  }

  /**
   * Mit der Rakete im All: Das Spiel wechselt auf den Zielplaneten, ohne neu zu laden (Ablauf siehe RocketClient).
   * move: beim Host schaltet das den Weltstand um; Mitspieler bekommen den Planeten mit der Nachricht.
   */
  onFlight(msg, move = null) {
    if (this.exiting) return;
    const st = this.state;
    try {
      if (move) move();
      else {
        st.planetData[msg.planet] = msg.data || {};
        st.switchPlanet(msg.planet);
        st.meta.rev = msg.rev;
        st.meta.weather = msg.weather || null;
        st.meta.arrival = { ...msg.arrival, due: Date.now() + (msg.wait || 0) };
      }
      for (const p of msg.players || []) {
        const inf = this.remotePlayers.info.get(p.id);
        if (inf) Object.assign(inf, { planet: p.planet, p: p.p });
      }
      swapPlanet(this);
      if (!this.rocket.arrive(msg.arrival.id)) {
        // nicht (mehr) in der Kabine: neben die Rampe stellen
        this.chunks.hurry = false;
        this.player.setPosition({ ...msg.pad });
        this.chunks.buildAllNow(this.player.pos);
      }
      this.snapshots.requestSave('Reise', 2);
    } catch (e) {
      console.error('[game] Planetenwechsel im Flug, lade neu:', e);
      this.reloadAfterFlight(msg);
    }
  }

  /** Notausgang: Ließ sich der Planet nicht im laufenden Spiel tauschen, startet es dort neu (mit Ladebildschirm) */
  async reloadAfterFlight(msg) {
    if (!this.net.isHost) return this.onTravel(msg.planet, msg);
    const p = planetByKey(msg.planet),
      { worldId } = this.state.meta,
      code = this.net.lobbyOpen ? this.net.code : null;
    this.exiting = true;
    setLoading(`🚀 Reise nach ${p.name}…`);
    this.running = false;
    clearInterval(this._bgTimer);
    await this.savingDone();
    if (this.player) this.player.seatPos = null;
    this.player.setPosition({ ...msg.pad });
    await this.snapshots.snapshot('Reise');
    this.dispose();
    setLoading(null);
    if (code) await this.app.takeOverWorld(worldId, code, `${p.icon} Willkommen auf ${p.name}!`);
    else await this.app.hostWorld(worldId);
  }

  /** Host, Befehl /planet: Grundstück wechseln, speichern, Spiel mit dem neuen Planeten neu laden. everyone: alle Mitspieler kommen mit */
  async travelTo(key, { everyone = false } = {}) {
    if (!this.net.isHost || this.exiting) return;
    const p = planetByKey(key);
    this.exiting = true;
    const code = this.net.lobbyOpen ? this.net.code : null;
    this.ui.closePanel();
    setLoading(`🚀 Start! Reise nach ${p.name}…`);
    this.running = false;
    clearInterval(this._bgTimer);
    this.engine.stopRenderLoop();
    // Schreibt gerade noch ein Speichern? Vor dem Wechsel abwarten: Sonst bliebe der Host am alten Ort, und die Rakete stünde doppelt da
    await this.savingDone();
    this.host.settle();
    const crew = everyone ? this.host.bringEveryone(key) : [];
    this.state.switchPlanet(key);
    this.player.setPosition({ ...this.state.base.home, pitch: 0 });
    this.player.seatPos = null;
    this.state.meta.rev++;
    await this.snapshots.snapshot('Reise');
    this.net.broadcast({ t: 'travel', planet: key, pad: everyone ? { ...this.state.base.home, pitch: 0 } : null, seats: crew });
    await new Promise((r) => setTimeout(r, 600));
    const worldId = this.state.meta.worldId;
    this.dispose();
    setLoading(null);
    if (code) await this.app.takeOverWorld(worldId, code, `${p.icon} Willkommen auf ${p.name}!`);
    else if (await this.app.hostWorld(worldId)) this.app.ui.toast(`${p.icon} Willkommen auf ${p.name}!`, 'good', 6000);
  }

  /** Mitspieler: der Host ist abgereist – am neuen Planeten wieder verbinden */
  async onTravel(key, msg = {}) {
    if (this.net.isHost || this.exiting) return;
    this.exiting = true;
    const p = planetByKey(key);
    const code = this.net.code;
    // Wer in der Kapsel sitzt, landet am Ziel; alle anderen bleiben, wo sie sind (der Host fliegt allein weiter)
    const seated = msg.pad && (msg.seats || []).includes(this.net.localId);
    if (seated) this.player.setPosition({ ...msg.pad });
    if (seated) this.player.seatPos = null;
    await this.snapshots.savePlayer();
    this.dispose();
    for (let attempt = 1; attempt <= 8; attempt++) {
      setLoading(seated ? `🚀 Reise nach ${p.name}… (Landung ${attempt}/8)` : `🚀 Der Host fliegt nach ${p.name} – du bleibst hier. Verbindung wird neu aufgebaut… (${attempt}/8)`);
      await new Promise((r) => setTimeout(r, 2000));
      if (await this.app.joinGame(code, { quiet: true, force: true })) {
        setLoading(null);
        if (seated) this.app.ui.toast(`${p.icon} Willkommen auf ${p.name}!`, 'good', 6000);
        return;
      }
    }
    setLoading(null);
    this.app.ui.toast(`Nach der Reise keine Verbindung zum Host – tritt mit dem Code ${code} erneut bei.`, 'bad', 9000);
    this.app.showMenu();
  }


  /** Ort für die Musikauswahl (einmal pro Sekunde neu bestimmt) */
  musicInfo(dt) {
    this._musicT -= dt;
    if (this._musicInfo && this._musicT > 0) return this._musicInfo;
    this._musicT = 1;
    const p = this.player.pos;
    let machines = 0;
    for (const m of this.state.machines.values()) {
      if (m.status !== 'active') continue;
      if (Math.hypot(m.x + 0.5 - p.x, (m.baseY ?? 0) - p.y, m.z + 0.5 - p.z) < 20) machines++;
    }
    const h = this.state.base?.home;
    const cover = this.player.cover;
    this._musicInfo = {
      cover,
      depth: this.player.depth,
      night: this.day.night,
      rain: this.weather.rain > 0.4,
      planet: this.state.meta.planet || 'terra',
      machines,
      nearHome: !!h && cover < 6 && Math.hypot(h.x - p.x, h.z - p.z) < 45,
      adv: this.adventure?.place ?? null,
    };
    return this._musicInfo;
  }
  /** Alles abbauen. Auch ein Spiel, das schon beim Start scheiterte: Dann fehlen Teile, der Rest muss trotzdem weg */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.running = false;
    clearInterval(this._bgTimer);
    this.engine.stopRenderLoop();
    for (const off of this._offs || []) off();
    this.host?.dispose();
    this.net?.shutdown();
    document.removeEventListener('visibilitychange', this._onVis);
    window.removeEventListener('beforeunload', this._onUnload);
    this.canvas.removeEventListener('click', this._ctpClick);
    document.getElementById('recall').classList.add('hidden');
    this.ui.onOpenChange = null;
    this.ui.closePanel();
    this.input?.releaseLock();
    this.input?.dispose();
    this.hud?.show(false);
    for (const part of ['chat', 'tutorial', 'build', 'mining', 'machines', 'drops', 'falling', 'adventure', 'gear', 'pings', 'eventsFx', 'siteFx', 'abyssFx', 'deepFx', 'portal', 'worldFx', 'ambience', 'soundscape', 'weather', 'music', 'achievements', 'remotePlayers', 'effects', 'gfx', 'chunks', 'animals', 'rocket', 'fish', 'env', 'scene'])
      try {
        this[part]?.dispose();
      } catch (e) {
        console.error('[game] Aufräumen:', part, e);
      }
    // AudioContext freigeben (Browser erlauben nur wenige gleichzeitig)
    const ctx = this.sound?.ctx;
    if (ctx) setTimeout(() => ctx.close().catch(() => {}), 2500);
    if (window.__deepcore === this) window.__deepcore = null;
  }
}
