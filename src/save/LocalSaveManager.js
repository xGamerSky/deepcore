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

/**
 * Blockänderungen (terrain: { "cx,cy,cz": [Index, Block, …] }) liegen in der Datenbank als kompakte Uint16-Felder.
 * Der Browser kopiert sie beim Speichern in einem Rutsch – mit normalen Listen stand das Bild in großen Welten
 * bei jedem Speichern kurz still. Nach außen (Laden, Export, Mitspieler) bleiben es normale Listen,
 * ältere Spielstände mit Listen werden unverändert gelesen.
 */
const mapTerrain = (t, fn) => {
  const out = {};
  for (const k in t) out[k] = fn(t[k]);
  return out;
};
const packList = (a) => (Array.isArray(a) && a.every((v) => Number.isInteger(v) && v >= 0 && v < 65536) ? Uint16Array.from(a) : a);
const unpackList = (a) => (a instanceof Uint16Array ? Array.from(a) : a);

/** Terrain einer Welt samt aller Planeten umwandeln (flache Kopie, das Original bleibt unberührt) */
function convertWorld(w, fn) {
  if (!w || typeof w !== 'object') return w;
  const out = { ...w };
  if (w.terrain) out.terrain = mapTerrain(w.terrain, fn);
  if (w.planetData) {
    out.planetData = {};
    for (const [k, p] of Object.entries(w.planetData)) out.planetData[k] = p?.terrain ? { ...p, terrain: mapTerrain(p.terrain, fn) } : p;
  }
  return out;
}

/** In welchem Feld eines Datensatzes die Welt steckt ('' = der Datensatz selbst) */
const WORLD_FIELD = { worlds: '', recovery: 'world', backups: 'data' };
function convert(store, rec, fn) {
  const f = WORLD_FIELD[store];
  if (f === undefined || !rec) return rec;
  return f ? { ...rec, [f]: convertWorld(rec[f], fn) } : convertWorld(rec, fn);
}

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

  async get(store, key) {
    return convert(store, await this.getRaw(store, key), unpackList);
  }
  /** Wie gespeichert, ohne Umwandlung (schnell; nur für Metadaten und zum direkten Weiterspeichern) */
  getRaw(store, key) {
    return this._tx(store, 'readonly', (s) => s.get(key));
  }
  put(store, value) {
    const packed = convert(store, value, packList);
    return this._tx(store, 'readwrite', (s) => s.put(packed));
  }
  delete(store, key) {
    return this._tx(store, 'readwrite', (s) => s.delete(key));
  }
  async getAll(store) {
    return (await this.getAllRaw(store)).map((r) => convert(store, r, unpackList));
  }
  getAllRaw(store) {
    return this._tx(store, 'readonly', (s) => s.getAll());
  }
  async getAllByIndex(store, index, value) {
    return (await this._tx(store, 'readonly', (s) => s.index(index).getAll(value))).map((r) => convert(store, r, unpackList));
  }
  /** Nur die Schlüssel (aufsteigend), ohne die Datensätze zu laden */
  getKeysByIndex(store, index, value) {
    return this._tx(store, 'readonly', (s) => s.index(index).getAllKeys(value));
  }
}
