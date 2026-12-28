/**
 * DEEPCORE – Einstiegspunkt.
 * Die App verwaltet Hauptmenü und Sitzungen (Welt erstellen, hosten, beitreten, importieren).
 *
 * Tipp zum Testen mit zwei Spielern im selben Browser: zweiten Tab mit ?profile=2 öffnen
 * (eigenes Profil + eigener lokaler Speicher, wie ein zweiter Rechner).
 */
import { setLanguage } from './core/i18n.js';
import { normalizeLoadout } from './progression/ToolRegistry.js';
import './styles.css';
import { Engine } from './core/babylon.js';
import { GameConfig } from './core/GameConfig.js';
import { loadBlockImage } from './world/TextureAtlas.js';
import { loadIcons } from './ui/Icons.js';
import { loadPaintedTools } from './player/PaintedTools.js';
import { Game } from './core/Game.js';
import { UI, setLoading } from './ui/UI.js';
import { MainMenu } from './ui/MainMenu.js';
import { SaveManager } from './save/SaveManager.js';
import { WorldState } from './world/WorldState.js';
import { createPlayerState } from './player/PlayerState.js';
import { isAdventure } from './adventure/Rules.js';
import { MultiplayerManager } from './multiplayer/MultiplayerManager.js';
import { PROTOCOL_VERSION } from './multiplayer/Protocol.js';
import { escapeHtml } from './core/util.js';
import { RecoveryManager } from './save/RecoveryManager.js';
import { applyDisplay } from './ui/Display.js';
import { Pad } from './core/Pad.js';
import { sanitizeLook } from './player/AvatarModel.js';

class App {
  constructor() {
    this.canvas = document.getElementById('renderCanvas');
    this.engine = new Engine(this.canvas, true, { stencil: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', useLargeWorldRendering: true }, true);
    this.ui = new UI();
    const slot = new URLSearchParams(location.search).get('profile') || '';
    this.saveManager = new SaveManager(slot.replace(/[^a-z0-9_-]/gi, '').slice(0, 12));
    this.recovery = new RecoveryManager(this.saveManager);
    this.game = null;
    /** Der letzte Beitritt scheiterte schon am Lobby-Server (nicht: der Host ist weg) */
    this.offline = false;
    window.addEventListener('resize', () => {
      this.engine.resize();
      // der Seitenzoom ändert die Pixeldichte: Auflösung neu festlegen
      this.game?.applyScale();
    });
  }

  async init() {
    // Desktop-App: unerwartete Fehler zusätzlich ins Fehlerprotokoll schreiben
    if (window.deepcoreDesktop) {
      window.deepcoreDesktop.log(`Spiel geladen (v${GameConfig.version}, ${navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] || ''}, WebGL2: ${!!document.createElement('canvas').getContext('webgl2')})`);
      window.addEventListener('error', (e) => window.deepcoreDesktop.log(`Fehler: ${e.message} @ ${e.filename}:${e.lineno}`));
      window.addEventListener('unhandledrejection', (e) => window.deepcoreDesktop.log(`Promise-Fehler: ${e.reason?.stack || e.reason}`));
    }
    this.profile = await this.saveManager.loadProfile();
    setLanguage(this.profile.settings?.lang || 'de');
    applyDisplay(this.profile.settings);
    this.pad = new Pad(this);
    this.menu = new MainMenu(this);
    // Bilder schon im Menü laden, damit sie beim Weltstart bereitliegen
    this.loadImages().catch(() => {});
    await this.menu.show();
    // Desktop-App: Der Spielprozess war abgestürzt und wurde neu geladen (electron/main.js)
    if (location.hash === '#absturz') {
      history.replaceState(null, '', location.pathname + location.search);
      this.ui.toast('Das Spiel ist abgestürzt und wurde neu gestartet. Dein letzter Speicherstand ist noch da.', 'warn', 12000);
    }
  }

  loadImages() {
    return Promise.all([loadBlockImage(this.profile.settings?.quality), loadIcons(), loadPaintedTools()]);
  }

  showMenu() {
    this.game = null;
    this.menu.show();
  }

  /** Ein Spiel, dessen Start gescheitert ist, abbauen: Sein Bild und seine Tasten liefen sonst hinter dem Menü weiter */
  dropGame() {
    try {
      this.game?.dispose();
    } catch (e) {
      console.error(e);
    }
    this.game = null;
  }

  async createWorld({ name, seed, mode = null }) {
    const state = WorldState.create({ name, seed, mode, hostName: this.profile.name });
    await this.saveManager.saveWorld(state.serialize());
    await this.hostWorld(state.meta.worldId);
  }

  /** Eigene (lokale) Weltkopie laden und als Host starten */
  /** Host-Übergabe: eigene (aktuelle) Weltkopie hosten und die Lobby mit demselben Code öffnen */
  async takeOverWorld(worldId, code, message) {
    if (!(await this.hostWorld(worldId))) return;
    await this.game.openLobby({ code, silent: true });
    this.ui.toast(`${message} Einladungscode bleibt ${code}.`, 'good', 9000);
  }

  async hostWorld(worldId) {
    setLoading('Lade Welt…');
    try {
      let data = await this.saveManager.getWorld(worldId);
      if (!data) throw new Error('Welt nicht gefunden.');
      let playerState = await this.saveManager.getPlayer(worldId, this.profile.profileId);
      // Ist der Wiederherstellungspunkt neuer (z. B. Tab geschlossen vor dem Speichern)? -> den nehmen
      const rec = await this.saveManager.getRecovery(worldId).catch(() => null);
      let fromRecovery = false;
      if (rec?.world?.meta && rec.world.meta.rev > data.meta.rev) {
        data = rec.world;
        if (rec.player && rec.player.profileId === this.profile.profileId) playerState = rec.player;
        fromRecovery = true;
      }
      if (data.meta.format > GameConfig.saveFormat) throw new Error('Dieser Spielstand stammt aus einer neueren Spielversion.');
      const state = new WorldState(data);
      playerState = playerState || createPlayerState(worldId, this.profile, isAdventure(state));
      const net = new MultiplayerManager();
      net.startHost();
      await this.loadImages();
      this.menu.hide();
      this.game = new Game(this);
      await this.game.start({ state, playerState, net });
      this.ui.toast(`Willkommen in „${state.meta.name}“! Klicke ins Bild, um zu spielen. [F1] Steuerung`, 'info', 6000);
      if (fromRecovery) this.ui.toast('Neuester Stand aus dem Wiederherstellungspunkt geladen.', 'good', 6000);
      return true;
    } catch (e) {
      console.error(e);
      this.dropGame();
      this.ui.toast('Fehler beim Laden: ' + e.message, 'bad', 6000);
      this.showMenu();
      return false;
    } finally {
      setLoading(null);
    }
  }

  /** Einer gehosteten Welt per Einladungscode beitreten */
  /** @returns {Promise<boolean>} true, wenn das Spiel gestartet wurde */
  async joinGame(code, { quiet = false, force = false } = {}) {
    this.offline = false;
    setLoading('Verbinde mit Lobby-Server…');
    const net = new MultiplayerManager();
    const queue = [];
    let waiter = null;
    const offQueue = net.on('hostMessage', (m) => {
      queue.push(m);
      waiter?.();
    });
    // nur bis zum Beitritt: Auch im laufenden Spiel kommen große Nachrichten in Teilen an (z. B. der Stand anderer
    // Planeten, sobald Spieler getrennt unterwegs sind) – die dürfen den Ladebildschirm nicht wieder einblenden
    const offProgress = net.on('progress', (p) => setLoading(`Empfange Weltstand… ${Math.round(p * 100)} %`));
    const nextImportant = (timeoutMs = 60000) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Der Host antwortet nicht.')), timeoutMs);
        const check = () => {
          const i = queue.findIndex((m) => ['welcome', 'versionConflict', 'error'].includes(m.t));
          if (i >= 0) {
            clearTimeout(timer);
            waiter = null;
            resolve(queue.splice(0, i + 1).pop());
          }
        };
        waiter = check;
        check();
      });
    const offDisc = net.on('disconnected', (r) => {
      queue.push({ t: 'error', msg: r });
      waiter?.();
    });

    try {
      const res = await net.join(code, this.profile.name);
      setLoading(`Verbunden – lade „${res.worldName || 'Welt'}“…`);
      const localMeta = await this.saveManager.getWorldMeta(res.worldId);
      const localPlayer = await this.saveManager.getPlayer(res.worldId, this.profile.profileId);
      const hello = (force) =>
        net.sendToHost({
          t: 'hello',
          protocol: PROTOCOL_VERSION,
          profileId: this.profile.profileId,
          name: this.profile.name,
          color: this.profile.settings?.color,
          look: this.profile.look,
          worldId: res.worldId,
          localRev: localMeta ? localMeta.rev : -1,
          loadout: normalizeLoadout(localPlayer ? { tools: localPlayer.tools, toolTier: localPlayer.toolTier, active: localPlayer.activeItem === 'block' ? 'hand' : localPlayer.activeTool, upgrades: localPlayer.upgrades } : {}),
          force,
        });
      hello(false);
      let msg = await nextImportant();
      if (msg.t === 'versionConflict') {
        setLoading(null);
        const ok = force || await this.ui.confirm({
          title: '⚠️ Neuerer Stand auf deinem Gerät',
          html: `<p>Deine lokale Kopie von „${escapeHtml(msg.worldName)}“ ist <b>neuer</b> (rev ${msg.yourRev}) als der Stand des Hosts ${escapeHtml(msg.hostName)} (rev ${msg.hostRev}).</p>
                 <div class="notice">Empfehlung: Abbrechen und selbst hosten, damit keine Fortschritte verloren gehen.</div>
                 <p class="muted">Wenn du trotzdem beitrittst, wird deine neuere Kopie vorher automatisch als Backup gesichert.</p>`,
          ok: 'Trotzdem beitreten',
          cancel: 'Abbrechen',
          danger: true,
        });
        if (!ok) {
          net.shutdown();
          return this.showMenu();
        }
        setLoading('Lade Weltstand…');
        // Neuere lokale Kopie explizit sichern
        const cur = await this.saveManager.getWorld(res.worldId);
        if (cur) await this.saveManager.addBackup(cur, 'vor Beitritt mit älterem Host-Stand');
        hello(true);
        msg = await nextImportant();
      }
      if (msg.t === 'error') throw new Error(msg.msg);
      offDisc();
      offProgress();
      const state = new WorldState(msg.world);
      const playerState = localPlayer || createPlayerState(state.meta.worldId, this.profile, isAdventure(state));
      await this.loadImages();
      this.menu.hide();
      this.game = new Game(this);
      const pending = queue.splice(0);
      // Ab hier nimmt das Spiel die Nachrichten selbst entgegen (Game.start meldet sich sofort an). Liefe die Warteschlange
      // weiter, bliebe jede Nachricht des Hosts bis zum Spielende im Speicher: in großen Welten hunderte MB pro Stunde.
      offQueue();
      await this.game.start({ state, playerState, net, pending, welcome: msg });
      setLoading(null);
      this.ui.toast(`Beigetreten: „${state.meta.name}“ von ${msg.hostName}. Klicke ins Bild, um zu spielen.`, 'good', 6000);
      return true;
    } catch (e) {
      console.error(e);
      net.shutdown();
      this.dropGame();
      this.offline = !!e.offline;
      if (quiet) return false;
      this.ui.toast('Beitritt fehlgeschlagen: ' + e.message, 'bad', 7000);
      this.showMenu();
      return false;
    } finally {
      if (!quiet) setLoading(null);
    }
  }

  async importWorld(file) {
    try {
      const read = await this.saveManager.readImportFile(file);
      if (read.bundle) return await this.importBundle(read.data);
      const { data, existing } = read;
      let html = `<p>„${escapeHtml(data.world.meta.name)}“ (rev ${data.world.meta.rev}) importieren?</p>`;
      if (existing) {
        html +=
          existing.rev > data.world.meta.rev
            ? `<div class="notice">Achtung: Du hast bereits einen <b>neueren</b> Stand dieser Welt (rev ${existing.rev}). Er wird vor dem Import als Backup gesichert.</div>`
            : `<div class="notice info">Ein älterer Stand (rev ${existing.rev}) wird ersetzt und als Backup gesichert.</div>`;
      }
      const foreign = await this.saveManager.foreignPlayer(data, this.profile.profileId);
      if (foreign) html += `<p>Die Datei enthält auch den Rucksack und die Werkzeuge von <b>${escapeHtml(data.player.name || '?')}</b>. Du hast in dieser Welt schon einen eigenen Spielstand.</p>`;
      const ok = await this.ui.confirm({ title: 'Welt importieren', html, ok: foreign ? 'Meinen Spielstand behalten' : 'Importieren', alt: foreign ? 'Meinen Spielstand ersetzen' : null });
      if (!ok) return;
      await this.saveManager.applyImport(foreign && ok !== 'alt' ? { ...data, player: null } : data, this.profile.profileId);
      this.ui.toast('Welt importiert.', 'good');
    } catch (e) {
      this.ui.toast('Import fehlgeschlagen: ' + e.message, 'bad', 6000);
    }
  }

  /** Mehrere Welten auf einmal übernehmen (Datei aus „Alle exportieren“) */
  async importBundle(data) {
    const rows = data.entries
      .map((e) => {
        const m = e.world.meta;
        const note = e.existing ? (e.existing.rev > m.rev ? ' <span class="warn">– hier neuer vorhanden, wird gesichert</span>' : ' <span class="muted">– ersetzt älteren Stand</span>') : '';
        return `<li><b>${escapeHtml(m.name)}</b> <span class="muted">(rev ${m.rev})</span>${note}</li>`;
      })
      .join('');
    const takeName = data.profile?.name && /^Spieler\d+$/.test(this.profile.name || '');
    const foreign = new Set();
    for (const e of data.entries) if (await this.saveManager.foreignPlayer(e, this.profile.profileId)) foreign.add(e);
    const ok = await this.ui.confirm({
      title: `${data.entries.length} Welt${data.entries.length === 1 ? '' : 'en'} übernehmen`,
      html: `<ul>${rows}</ul><p class="muted">Vorhandene Stände werden vorher als Backup gesichert.${foreign.size ? '' : ' Dein Fortschritt (Werkzeuge, Rucksack, Erfolge) wird mit übernommen.'}${takeName ? ` Spielername „${escapeHtml(data.profile.name)}“ wird übernommen.` : ''}</p>${foreign.size ? '<p>Die Datei stammt aus einem anderen Profil. In diesen Welten hast du schon einen eigenen Spielstand (Rucksack, Werkzeuge, Erfolge):</p>' : ''}${foreign.size ? `<ul>${[...foreign].map((e) => `<li>${escapeHtml(e.world.meta.name)}</li>`).join('')}</ul>` : ''}`,
      ok: foreign.size ? 'Meinen Spielstand behalten' : 'Übernehmen',
      alt: foreign.size ? 'Meinen Spielstand ersetzen' : null,
    });
    if (!ok) return;
    for (const e of data.entries) await this.saveManager.applyImport(foreign.has(e) && ok !== 'alt' ? { ...e, player: null } : e, this.profile.profileId);
    if (takeName) {
      this.profile.name = String(data.profile.name).slice(0, 24);
      if (data.profile.settings) this.profile.settings = { ...this.profile.settings, ...data.profile.settings };
      if (data.profile.look) this.profile.look = sanitizeLook(data.profile.look);
      await this.saveManager.saveProfile(this.profile);
    }
    this.ui.toast(`${data.entries.length} Welt${data.entries.length === 1 ? '' : 'en'} übernommen.`, 'good');
  }

  async exportAll() {
    try {
      const n = await this.saveManager.exportAll(this.profile);
      this.ui.toast(`${n} Welt${n === 1 ? '' : 'en'} exportiert – die Datei liegt in deinen Downloads.`, 'good', 5000);
    } catch (e) {
      this.ui.toast(e.message, 'warn');
    }
  }

  async restoreRecovery(worldId) {
    const meta = await this.recovery.restore(worldId, this.profile.profileId);
    if (meta) this.ui.toast(`Wiederherstellungspunkt (rev ${meta.rev}) übernommen.`, 'good');
  }
}

const app = new App();
app.init().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;inset:20px;color:#f88;z-index:999">${escapeHtml(e.stack || e.message)}</pre>`);
});
window.__app = app;
