/**
 * Speichersystem (über IndexedDB).
 *
 * - Jeder Spieler speichert eine VOLLSTÄNDIGE Kopie des gemeinsamen Weltstands
 *   sowie seinen persönlichen Spielstand – damit jeder die Welt später selbst hosten kann.
 * - Schutz vor Rückschritten: Wird ein Weltstand durch einen ÄLTEREN (niedrigere rev)
 *   ersetzt, wird der neuere vorher automatisch als Backup gesichert.
 * - Rollierende Backups, Export/Import als JSON-Datei, Absturz-Wiederherstellung.
 */
import { LocalSaveManager } from './LocalSaveManager.js';
import { GameConfig } from '../core/GameConfig.js';
import { uid, clone } from '../core/util.js';
import { randomLook, sanitizeLook } from '../player/AvatarModel.js';

const EXPORT_FORMAT = 'deepcore-world';
/** Alle Welten + persönliche Spielstände + Profil in einer Datei (Umzug Browser -> App, Backup) */
const BUNDLE_FORMAT = 'deepcore-bundle';

export class SaveManager {
  /** @param {string} slot – Profil-Slot (für mehrere Spieler im selben Browser, z. B. ?profile=2) */
  constructor(slot = '') {
    this.slot = slot;
    this.db = new LocalSaveManager(slot ? `deepcore-${slot}` : 'deepcore');
  }

  // ------------------------------------------------------------ Profil
  async loadProfile() {
    let p = await this.db.get('kv', 'profile');
    if (!p) {
      p = { key: 'profile', profileId: uid('u'), name: 'Spieler' + Math.floor(Math.random() * 900 + 100), settings: { sensitivity: 1, fov: 75, invertY: false } };
      await this.db.put('kv', p);
    }
    p.settings = { sensitivity: 1, fov: 75, invertY: false, ...(p.settings || {}) };
    // Aussehen der Spielfigur: ältere Profile bekommen einen zufälligen Look (im Editor änderbar)
    if (!p.look) {
      p.look = randomLook();
      await this.db.put('kv', p);
    } else p.look = sanitizeLook(p.look);
    return p;
  }
  saveProfile(p) {
    return this.db.put('kv', { ...p, key: 'profile' });
  }

  // ------------------------------------------------------------ Welten
  async listWorlds() {
    const all = await this.db.getAllRaw('worlds');
    const recoveries = await this.db.getAllRaw('recovery');
    return all
      .map((w) => {
        const rec = recoveries.find((r) => r.worldId === w.meta.worldId);
        return {
          ...w.meta,
          credits: w.economy?.credits || 0,
          machines: (w.machines || []).length,
          deepest: w.stats?.deepest || 0,
          heroLevel: Math.max(1, ...Object.values(w.heroes || {}).map((h) => h?.level || 1)),
          recovery: rec && rec.world.meta.rev > w.meta.rev ? { rev: rec.world.meta.rev, at: rec.at } : null,
        };
      })
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  }

  getWorld(worldId) {
    return this.db.get('worlds', worldId);
  }

  async getWorldMeta(worldId) {
    const w = await this.db.getRaw('worlds', worldId);
    return w ? w.meta : null;
  }

  /**
   * Speichert einen vollständigen Welt-Snapshot.
   * Ein vorhandener NEUERER Stand wird nie stillschweigend überschrieben, sondern zuerst gesichert.
   */
  async saveWorld(data, { backup = false, reason = '' } = {}) {
    const existing = await this.db.getRaw('worlds', data.meta.worldId);
    if (existing) {
      const older = existing.meta.rev > data.meta.rev;
      if (older || backup) await this.addBackup(existing, older ? 'vor Überschreiben durch älteren Stand' : reason || 'Sicherungspunkt');
    }
    await this.db.put('worlds', data);
    return data.meta;
  }

  /**
   * Welt durch einen gewählten Stand ersetzen (Backup, Import). Gesichert wird vorher der neueste eigene Stand – das ist
   * nach dem Schließen des Fensters oft der Wiederherstellungspunkt. Der wird danach gelöscht: Mit seiner höheren rev
   * käme sonst beim nächsten Start wieder er zum Zug, und der gewählte Stand ginge verloren.
   */
  async _replaceWorld(data, reason) {
    const worldId = data.meta.worldId;
    let own = await this.getWorld(worldId);
    const rec = await this.getRecovery(worldId).catch(() => null);
    if (rec?.world?.meta && rec.world.meta.rev > (own?.meta.rev ?? -1)) {
      own = rec.world;
      const p = rec.player,
        saved = p?.profileId && (await this.getPlayer(worldId, p.profileId));
      // Der persönliche Spielstand wird öfter gesichert als die Welt: Es gilt, was zuletzt gespeichert wurde
      if (p?.profileId && !(saved?.savedAt > rec.at)) await this.savePlayer({ ...p, worldId });
    }
    if (own) await this.addBackup(own, reason);
    await this.db.put('worlds', data);
    await this.clearRecovery(worldId);
    return data.meta;
  }

  async deleteWorld(worldId) {
    await this.db.delete('worlds', worldId);
    await this.db.delete('recovery', worldId);
    for (const id of await this.db.getKeysByIndex('backups', 'worldId', worldId)) await this.db.delete('backups', id);
    const players = await this.db.getAll('players');
    for (const p of players) if (p.worldId === worldId) await this.db.delete('players', p.key);
  }

  // ------------------------------------------------------------ Backups
  async addBackup(worldData, reason) {
    await this.db.put('backups', { worldId: worldData.meta.worldId, rev: worldData.meta.rev, at: Date.now(), reason, data: worldData });
    // Älteste zuerst löschen (fortlaufende Schlüssel; die Backups selbst müssen dafür nicht geladen werden)
    const ids = await this.db.getKeysByIndex('backups', 'worldId', worldData.meta.worldId);
    for (const id of ids.slice(0, Math.max(0, ids.length - GameConfig.save.backupsPerWorld))) await this.db.delete('backups', id);
  }

  async listBackups(worldId) {
    const list = await this.db.getAllByIndex('backups', 'worldId', worldId);
    return list.sort((a, b) => b.at - a.at);
  }

  async restoreBackup(id) {
    const b = await this.db.get('backups', id);
    if (!b) throw new Error('Backup nicht gefunden');
    return this._replaceWorld(b.data, 'vor Wiederherstellung');
  }

  // ------------------------------------------------------------ Persönlicher Spielstand
  getPlayer(worldId, profileId) {
    return this.db.get('players', `${worldId}:${profileId}`);
  }
  savePlayer(state) {
    return this.db.put('players', { ...clone(state), key: `${state.worldId}:${state.profileId}`, savedAt: Date.now() });
  }

  // ------------------------------------------------------------ Absturz-Wiederherstellung
  saveRecovery(worldData, playerData) {
    return this.db.put('recovery', { worldId: worldData.meta.worldId, at: Date.now(), world: worldData, player: playerData });
  }
  getRecovery(worldId) {
    return this.db.get('recovery', worldId);
  }
  clearRecovery(worldId) {
    return this.db.delete('recovery', worldId);
  }

  // ------------------------------------------------------------ Export / Import
  async exportWorld(worldId, profileId) {
    const world = await this.getWorld(worldId);
    if (!world) throw new Error('Welt nicht gefunden');
    const player = profileId ? await this.getPlayer(worldId, profileId) : null;
    const payload = { format: EXPORT_FORMAT, version: GameConfig.saveFormat, exportedAt: Date.now(), world, player };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const safe = world.meta.name.replace(/[^a-z0-9äöüß_-]+/gi, '_');
    a.download = `deepcore-${safe}-rev${world.meta.rev}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  }

  /** Alle Welten dieses Profils in eine Datei – zum Umziehen (z. B. vom Browser in die App) oder als Backup */
  async exportAll(profile) {
    const worlds = await this.db.getAll('worlds');
    if (!worlds.length) throw new Error('Keine Welten vorhanden.');
    const entries = [];
    for (const world of worlds) entries.push({ world, player: (await this.getPlayer(world.meta.worldId, profile.profileId)) || null });
    const payload = { format: BUNDLE_FORMAT, version: GameConfig.saveFormat, exportedAt: Date.now(), profile: { name: profile.name, settings: profile.settings, look: profile.look }, entries };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    a.download = `deepcore-alle-welten-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
    return entries.length;
  }

  /** Liest eine Exportdatei und prüft sie. Speichert noch nichts. */
  async readImportFile(file) {
    const text = await file.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('Die Datei ist kein gültiger DEEPCORE-Export.');
    }
    if (data.version > GameConfig.saveFormat) throw new Error('Die Datei stammt aus einer neueren Spielversion.');
    if (data.format === BUNDLE_FORMAT && Array.isArray(data.entries)) {
      const entries = data.entries.filter((e) => e?.world?.meta?.worldId);
      if (!entries.length) throw new Error('Die Datei enthält keine Welten.');
      for (const e of entries) e.existing = await this.getWorldMeta(e.world.meta.worldId);
      return { bundle: true, data: { ...data, entries } };
    }
    if (data.format !== EXPORT_FORMAT || !data.world?.meta?.worldId) throw new Error('Unbekanntes Dateiformat.');
    const existing = await this.getWorldMeta(data.world.meta.worldId);
    return { data, existing };
  }

  /** Bringt die Datei den Spielstand eines anderen Profils mit, obwohl es in dieser Welt schon einen eigenen gibt? */
  async foreignPlayer({ world, player }, profileId) {
    return !!player && player.profileId !== profileId && !!(await this.getPlayer(world.meta.worldId, profileId));
  }

  async applyImport(data, profileId) {
    await this._replaceWorld(data.world, 'vor Import');
    if (data.player && profileId) await this.savePlayer({ ...data.player, profileId, worldId: data.world.meta.worldId });
    return data.world.meta;
  }
}

/** Neue Snapshot-ID */
export const newSnapshotId = () => uid('s').slice(0, 13);
