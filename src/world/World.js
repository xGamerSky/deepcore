/**
 * Voxel-Terrain einer Welt.
 *
 * - Chunk-Daten werden bei Bedarf deterministisch aus dem Seed erzeugt.
 * - Jede Änderung (Abbau, Maschinen) wird zusätzlich in `mods` festgehalten.
 *   Nur diese Änderungen werden gespeichert und übertragen – nie ganze Chunks.
 * - Änderungen lösen 'change'-Events aus, auf die der ChunkRenderer reagiert.
 */
import { Emitter } from '../core/util.js';
import { TerrainGenerator } from './TerrainGenerator.js';
import { BLOCKS, SOLID, FLUID } from './BlockRegistry.js';
import { CS, CS2, chunkKey, keyToChunk, localIndex, toChunk, toLocal } from './Chunk.js';

/** So lange bzw. so viele Chunks bleiben für die Spiellogik im Speicher (je 4 KB) */
const PIN_MS = 10 * 60 * 1000;
const PIN_MAX = 1500;

export class World extends Emitter {
  constructor(seed, planet = 'terra', opt = {}) {
    super();
    this.seed = seed;
    this.planet = planet;
    this.legacy = !!opt.legacy;
    this.genVersion = opt.gen || (this.legacy ? 1 : 2);
    /** Abenteuermodus: Dörfer, Burgen und Dungeons statt der Orte des Bergbaus */
    this.adventure = !!opt.adventure;
    /** Abenteuer: Felder, auf denen schon gebaut oder gegraben wurde (Kennung siehe AdventureSites) */
    this.used = opt.used || [];
    this.known = opt.known || 0;
    this.dug = opt.dug || [];
    /** ab dieser Tiefe gibt es Riesenhöhlen und Orte (undefined = gar nicht) */
    this.deep = opt.deep;
    this.gen = new TerrainGenerator(seed, planet, { legacy: this.legacy, gen: this.genVersion, adventure: this.adventure, used: this.used, known: this.known, dug: this.dug, deep: this.deep });
    /** @type {Map<number, Uint16Array>} */
    this.chunks = new Map();
    /** @type {Map<number, Map<number, number>>} chunkKey -> (lokaler Index -> Block-ID) */
    this.mods = new Map();
    this.modCount = 0;
    /** Von der Spiellogik direkt gebrauchte Chunks (ferne Maschinen, Förderbänder, Wasser): chunkKey -> Zeitpunkt */
    this.pins = new Map();
    this._lastKey = -1;
    this._lastChunk = null;
  }

  /** Liefert (und erzeugt ggf.) die Daten eines Chunks inkl. gespeicherter Änderungen */
  getChunkData(cx, cy, cz) {
    const k = chunkKey(cx, cy, cz);
    if (k === this._lastKey) return this._lastChunk;
    let data = this.chunks.get(k);
    if (!data) {
      data = this.gen.generateChunk(cx, cy, cz);
      const m = this.mods.get(k);
      if (m) for (const [i, id] of m) data[i] = id;
      this.chunks.set(k, data);
      this.pins.set(k, performance.now());
    }
    this._lastKey = k;
    this._lastChunk = data;
    return data;
  }

  /** Im Worker erzeugte Rohdaten übernehmen (falls der Chunk inzwischen nicht schon existiert) */
  adoptChunk(k, data) {
    if (this.chunks.has(k)) return;
    const m = this.mods.get(k);
    if (m) for (const [i, id] of m) data[i] = id;
    this.chunks.set(k, data);
  }

  /** Rohdaten weit entfernter Chunks verwerfen (Speicher). Änderungen bleiben in `mods` erhalten. */
  evictFar(pcx, pcy, pcz, keep) {
    if (this.chunks.size < 3000) return;
    // Was die Spiellogik weit weg vom Spieler braucht, bleibt eine Weile da – sonst entsteht es ständig neu (Ruckler)
    const old = performance.now() - PIN_MS;
    for (const [k, t] of this.pins) if (t < old || this.pins.size > PIN_MAX) this.pins.delete(k);
    for (const k of this.chunks.keys()) {
      if (this.pins.has(k)) continue;
      const [cx, cy, cz] = keyToChunk(k);
      if (Math.abs(cx - pcx) > keep || Math.abs(cz - pcz) > keep || Math.abs(cy - pcy) > keep) this.chunks.delete(k);
    }
    this._lastKey = -1;
    this._lastChunk = null;
  }

  /** Sind die Rohdaten des Chunks an dieser Position schon da (ohne sie zu erzeugen)? */
  hasChunkAt(x, y, z) {
    return this.chunks.has(chunkKey(toChunk(x), toChunk(y), toChunk(z)));
  }

  /** Block-ID an Weltkoordinate. Außerhalb des Grundstücks: unter 0 fest, darüber Luft */
  getBlock(x, y, z) {
    if (!this.gen.inBounds(x, z)) return y < 0 ? 25 : 0;
    const data = this.getChunkData(toChunk(x), toChunk(y), toChunk(z));
    return data[toLocal(x) + toLocal(z) * CS + toLocal(y) * CS2];
  }

  isSolid(x, y, z) {
    return SOLID[this.getBlock(x, y, z)] === 1;
  }

  /** 0 = keine Flüssigkeit, 1 = Wasser, 2 = Lava */
  fluidAt(x, y, z) {
    return FLUID[this.getBlock(x, y, z)];
  }

  /**
   * Setzt einen Block und protokolliert die Änderung.
   * Darf im Multiplayer nur vom Host (bzw. beim Anwenden bestätigter Host-Events) aufgerufen werden.
   */
  setBlock(x, y, z, id) {
    if (!this.gen.inBounds(x, z)) return false;
    const cx = toChunk(x),
      cy = toChunk(y),
      cz = toChunk(z);
    const data = this.getChunkData(cx, cy, cz);
    const li = localIndex(toLocal(x), toLocal(y), toLocal(z));
    const old = data[li];
    if (old === id) return false;
    data[li] = id;
    const k = chunkKey(cx, cy, cz);
    let m = this.mods.get(k);
    if (!m) this.mods.set(k, (m = new Map()));
    if (!m.has(li)) this.modCount++;
    m.set(li, id);
    this.emit('change', x, y, z, old, id);
    return true;
  }

  blockDef(x, y, z) {
    return BLOCKS[this.getBlock(x, y, z)];
  }

  /** Oberster fester Block einer Spalte (für Rückkehr zur Oberfläche / Platzierung) */
  topSolidY(x, z, fromY = 8) {
    for (let y = fromY; y > -this.gen.coreDepth - 2; y--) if (this.isSolid(x, y, z)) return y;
    return -this.gen.coreDepth;
  }

  /** Kompakte Serialisierung: { "cx,cy,cz": [idx, id, idx, id, ...] } */
  serializeMods() {
    const out = {};
    for (const [k, m] of this.mods) {
      if (!m.size) continue;
      const arr = new Array(m.size * 2);
      let i = 0;
      for (const [li, id] of m) {
        arr[i++] = li;
        arr[i++] = id;
      }
      out[keyToChunk(k).join(',')] = arr;
    }
    return out;
  }

  loadMods(obj) {
    this.mods.clear();
    this.chunks.clear();
    this._lastKey = -1;
    this.modCount = 0;
    for (const [s, arr] of Object.entries(obj || {})) {
      const [cx, cy, cz] = s.split(',').map(Number);
      const m = new Map();
      for (let i = 0; i < arr.length; i += 2) m.set(arr[i], arr[i + 1]);
      this.mods.set(chunkKey(cx, cy, cz), m);
      this.modCount += m.size;
    }
  }

  /** Tiefster abgebauter Punkt (für Statistiken) */
  deepestMod() {
    let min = 0;
    for (const k of this.mods.keys()) {
      const [, cy] = keyToChunk(k);
      if (cy * CS < min) min = cy * CS;
    }
    return -min;
  }
}
