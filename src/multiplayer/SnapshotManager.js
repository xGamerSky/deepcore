/**
 * Snapshots & Speicherbestätigungen.
 *
 * Host:
 *   - speichert alle 2 Minuten (und kurz nach wichtigen Ereignissen) einen vollständigen
 *     Welt-Snapshot. Er enthält nur bestätigte, bereits angewendete Änderungen.
 *   - verschickt danach {t:'snapshot'} an alle Clients und sammelt deren Bestätigungen.
 * Client:
 *   - erhält über die Event-Pakete eine exakte Spiegelung des Host-Zustands,
 *     speichert diese beim Snapshot-Signal lokal (gleiche Snapshot-ID & rev) und bestätigt.
 * Alle:
 *   - persönlicher Spielstand alle 30 s, Wiederherstellungspunkt alle 30 s.
 */
import { GameConfig } from '../core/GameConfig.js';
import { newSnapshotId } from '../save/SaveManager.js';

export class SnapshotManager {
  constructor(game) {
    this.game = game;
    this.save = game.saveManager;
    this.acks = new Map();
    this.dirty = false;
    this.autosaveT = GameConfig.save.autosaveMs / 1000;
    this.playerT = GameConfig.save.playerSaveMs / 1000;
    this.recoveryT = GameConfig.save.recoveryMs / 1000;
    this.eventSaveT = -1;
    this.saving = false;
    this.count = 0;
    /** Für das HUD */
    this.status = { lastSavedAt: 0, rev: game.state.meta.rev, snapshotId: game.state.meta.snapshotId, error: null, confirmed: false };
  }

  get isHost() {
    return this.game.net.isHost;
  }

  markDirty() {
    this.dirty = true;
  }

  /** Wichtiges Ereignis -> zeitnah speichern (entprellt) */
  requestSave(reason, delayS = GameConfig.save.eventSaveDelayMs / 1000) {
    if (!this.isHost) return;
    // Ein laufender (längerer) Timer darf ein wichtigeres, schnelleres Speichern nicht verzögern
    if (this.eventSaveT < 0 || delayS < this.eventSaveT) {
      this.eventSaveT = delayS;
      this._eventReason = reason;
    }
  }

  update(dt) {
    if (this.isHost) {
      this.autosaveT -= dt;
      if (this.autosaveT <= 0) {
        this.autosaveT = GameConfig.save.autosaveMs / 1000;
        this.snapshot('Autosave');
      }
      if (this.eventSaveT >= 0) {
        this.eventSaveT -= dt;
        if (this.eventSaveT < 0) this.snapshot(this._eventReason || 'Ereignis');
      }
    }
    this.playerT -= dt;
    if (this.playerT <= 0) {
      this.playerT = GameConfig.save.playerSaveMs / 1000;
      this.savePlayer();
    }
    this.recoveryT -= dt;
    if (this.recoveryT <= 0) {
      this.recoveryT = GameConfig.save.recoveryMs / 1000;
      this.saveRecovery();
    }
  }

  // ------------------------------------------------------------------ Host

  /** Vollständigen Snapshot speichern und an Clients signalisieren */
  async snapshot(reason = 'Autosave', { backup = false } = {}) {
    if (!this.isHost || this.saving) return false;
    const g = this.game;
    this.saving = true;
    try {
      g.host.settle(); // Fallendes landet, dann alle Änderungen verschicken
      const meta = g.state.meta;
      meta.snapshotId = newSnapshotId();
      meta.savedAt = Date.now();
      meta.lastHost = g.profile.name;
      meta.gameVersion = GameConfig.version;
      const data = g.state.serialize();
      // Backups nur bei jedem 5. Autosave rotieren (häufige Abbau-Speicherungen sollen alte Backups nicht verdrängen)
      if (reason === 'Autosave') this.count++;
      await this.save.saveWorld(data, { backup: backup || (reason === 'Autosave' && this.count % 5 === 0), reason });
      await this.savePlayer();
      this.acks.clear();
      g.host?.syncPlanets?.();
      g.net.broadcast({ t: 'snapshot', snapshotId: meta.snapshotId, rev: meta.rev, savedAt: meta.savedAt, lastHost: meta.lastHost });
      g.net.reportRev(meta.worldId, meta.rev, meta.snapshotId, g.profile.name);
      this.dirty = false;
      this.status = { lastSavedAt: meta.savedAt, rev: meta.rev, snapshotId: meta.snapshotId, error: null, confirmed: true, reason };
      this.eventSaveT = -1;
      // Gerade vollständig gesichert: der nächste Wiederherstellungspunkt hat Zeit (sonst wird beim Graben doppelt gespeichert)
      this.recoveryT = (GameConfig.save.recoveryMs * 1.5) / 1000;
      g.emit?.('saved', this.status);
      return true;
    } catch (e) {
      console.error('[save] Snapshot fehlgeschlagen', e);
      this.status = { ...this.status, error: e.message };
      return false;
    } finally {
      this.saving = false;
    }
  }

  onAck(peerId, msg) {
    this.acks.set(peerId, { snapshotId: msg.snapshotId, rev: msg.rev, at: Date.now() });
  }
  forgetAck(peerId) {
    this.acks.delete(peerId);
  }

  /** Wie viele Mitspieler besitzen eine Kopie des letzten Snapshots? */
  ackStatus() {
    const remotes = [...this.game.host.players.keys()].filter((id) => id !== this.game.net.localId);
    const sid = this.status.snapshotId;
    const ok = remotes.filter((id) => this.acks.get(id)?.snapshotId === sid).length;
    return { total: remotes.length, current: ok };
  }

  // ------------------------------------------------------------------ Client

  /** Host hat einen Snapshot erstellt -> lokale Kopie mit identischem Stand speichern */
  async onHostSnapshot(msg) {
    const g = this.game;
    const meta = g.state.meta;
    meta.snapshotId = msg.snapshotId;
    meta.savedAt = msg.savedAt;
    meta.lastHost = msg.lastHost;
    if (msg.rev !== meta.rev) console.warn('[save] rev weicht ab', msg.rev, meta.rev);
    try {
      await this.save.saveWorld(g.state.serialize());
      await this.savePlayer();
      this.status = { lastSavedAt: Date.now(), rev: meta.rev, snapshotId: meta.snapshotId, error: null, confirmed: true };
      g.net.sendToHost({ t: 'snapAck', snapshotId: msg.snapshotId, rev: meta.rev });
    } catch (e) {
      this.status = { ...this.status, error: e.message };
    }
  }

  /** Aktuelle Spiegelung speichern (z. B. bei Verbindungsverlust oder Verlassen) */
  async saveLocalCopy() {
    const g = this.game;
    try {
      g.host?.settle();
      await this.save.saveWorld(g.state.serialize());
      await this.savePlayer();
      this.status = { ...this.status, lastSavedAt: Date.now(), rev: g.state.meta.rev, error: null };
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  }

  // ------------------------------------------------------------------ Alle

  async savePlayer() {
    const g = this.game;
    g.syncPlayerStateFromController?.();
    try {
      await this.save.savePlayer(g.playerState);
    } catch (e) {
      console.warn('[save] Spielerstand', e);
    }
  }

  async saveRecovery() {
    const g = this.game;
    if (!this.dirty && this.isHost) return;
    try {
      g.syncPlayerStateFromController?.();
      g.host?.settle();
      await this.save.saveRecovery(g.state.serialize(), g.playerState);
    } catch (e) {
      console.warn('[save] Wiederherstellungspunkt', e);
    }
  }
}
