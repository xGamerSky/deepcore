/**
 * Dünne Promise-Schicht über IndexedDB.
 *
 * Stores:
 *   worlds   – vollständige Welt-Snapshots (key: worldId)
 *   players  – persönliche Spielstände (key: "<worldId>:<profileId>")
 *   backups  – ältere Welt-Snapshots (auto-increment, Index worldId)
 *   recovery – Absturz-Wiederherstellungspunkte (key: worldId)
 *   kv       – Profil & Einstellungen
 */
const DB_VERSION = 1;

export class LocalSaveManager {
  constructor(dbName = 'deepcore') {
    this.dbName = dbName;
    this.db = null;
  }

  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('worlds')) db.createObjectStore('worlds', { keyPath: 'meta.worldId' });
        if (!db.objectStoreNames.contains('players')) db.createObjectStore('players', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('backups')) {
          const s = db.createObjectStore('backups', { keyPath: 'id', autoIncrement: true });
          s.createIndex('worldId', 'worldId');
        }
        if (!db.objectStoreNames.contains('recovery')) db.createObjectStore('recovery', { keyPath: 'worldId' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
      };
      req.onsuccess = () => resolve((this.db = req.result));
      req.onerror = () => reject(req.error);
    });
  }

  async _tx(store, mode, fn) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const s = tx.objectStore(store);
      let result;
      const r = fn(s);
      if (r && 'onsuccess' in r) r.onsuccess = () => (result = r.result);
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaktion abgebrochen'));
    });
  }

  get(store, key) {
    return this._tx(store, 'readonly', (s) => s.get(key));
  }
  put(store, value) {
    return this._tx(store, 'readwrite', (s) => s.put(value));
  }
  delete(store, key) {
    return this._tx(store, 'readwrite', (s) => s.delete(key));
  }
  getAll(store) {
    return this._tx(store, 'readonly', (s) => s.getAll());
  }
  getAllByIndex(store, index, value) {
    return this._tx(store, 'readonly', (s) => s.index(index).getAll(value));
  }
}
