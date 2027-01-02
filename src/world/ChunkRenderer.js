/**
 * Verwaltet die Chunk-Meshes:
 *  - lädt/entlädt Meshes abhängig von der Spielerposition: Sichtradius um den Spieler
 *    (Oberfläche weiter, unter Tage enger) und nur der relevante Tiefenbereich,
 *  - weiter entfernte Grundstücksflächen als günstige Bodenkacheln (ein Draw-Call, im Nebel),
 *  - baut nach Blockänderungen nur betroffene Chunks neu (inkl. Nachbarn an Rändern),
 *  - verteilt den Neuaufbau über mehrere Frames (Zeitbudget),
 *  - zeichnet nur Chunks, die durch Öffnungen von der Kamera aus zu sehen sind (ChunkVisibility.js),
 *  - rechnet die Geometrie neu geladener Chunks in Web Workern (Blockänderungen sofort im Hauptthread).
 */
import { Mesh, VertexData, StandardMaterial, Color3, MeshBuilder, Vector2, Vector3 } from '../core/babylon.js';
import { createWaterMaterial, WaterReflection } from './WaterMaterial.js';
import { GameConfig } from '../core/GameConfig.js';
import { CS, chunkKey, keyToChunk, toChunk, toLocal } from './Chunk.js';
import { meshPad, fillPad } from './ChunkMesher.js';
import { ChunkVisibility, chunkLinks, sameLinks, LINKS_OPEN } from './ChunkVisibility.js';
import { B } from './BlockRegistry.js';
import { blockTexture, blockTiles, repeatTexture } from './TextureAtlas.js';

/** Kleinster Schlüssel eines Chunks ab Ebene 1 (y ≥ 16) */
const ABOVE = chunkKey(-32768, 1, -32768);

/** Ferne Bodenkacheln bis hierhin (Chunks), ferne Klotz-Bäume bis hierhin – danach Nebel */
const FAR_RADIUS = 26;
const FAR_TREE_RADIUS = 20;
/** So viele Meter unter der Oberfläche verschluckt der Nebel die ferne Landschaft vollständig */
const FAR_HIDE_DEPTH = 32;
const NO_FLOATS = new Float32Array(0);
/** Mittelpunkte der vier fernen Säulen eines Chunks (Relief) */
const FAR_WATER = [0.27, 0.47, 0.78, 1];
const FAR_SNOW = [0.93, 0.95, 0.98, 1];
const FAR_ROCK = [0.58, 0.57, 0.56, 1];
const FAR_SUB = [[4, 4], [12, 4], [4, 12], [12, 12]];
/** Ferner Boden der anderen Planeten: mittlere Farbe der jeweiligen Bodentextur */
const FAR_GROUND = { [B.ASH]: '#535056', [B.SNOW]: '#cadaf3', [B.XENOSOIL]: '#56306e' };
const rgb = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const BARK = rgb('#5e4128'),
  BIRCH = rgb('#d9d4c7');
/** Ferne Baum-Klötze je Art: Höhe, Kronenradius, Kronenbeginn (Anteil), Stammbreite, Farben */
const FT = (h, r, c0, crown, trunk = BARK, tw = 1, extra = {}) => ({ h, r, c0, crown: rgb(crown), trunk, tw, ...extra });
const FAR_TREE = {
  oak: FT(7, 2.5, 0.45, '#3f8f3a'),
  birch: FT(8, 2, 0.45, '#7cbc52', BIRCH),
  aspen: FT(11, 2, 0.4, '#e8d04a', BIRCH),
  pine: FT(11, 2, 0.2, '#2f5d3e', BARK, 1, { snow: true, cone: true }),
  larch: FT(12, 2, 0.2, '#e0b43a', BARK, 1, { cone: true }),
  redwood: FT(21, 4, 0.45, '#2f5d3e', rgb('#7a3b24'), 2, { cone: true }),
  dead: FT(6, 0, 0, '#7d756b', rgb('#7d756b'), 1, { crownless: true }),
  maple: FT(9, 3, 0.4, '#d8642a'),
  apple: FT(7, 2, 0.45, '#4a9a3a'),
  cherry: FT(8, 3.5, 0.45, '#e98fb8', rgb('#4a2b2e')),
  dark_oak: FT(11, 4, 0.45, '#2f6a26', rgb('#3f2a17'), 2),
  willow: FT(7, 3, 0.35, '#7fae4a', rgb('#5c5238')),
  cypress: FT(12, 1, 0.2, '#2c5a4a', BARK, 1, { cone: true }),
  jacaranda: FT(8, 3.5, 0.5, '#9a6ad0'),
  acacia: FT(8, 4.5, 0.65, '#7d9a32', rgb('#6f6a60')),
  baobab: FT(11, 3.5, 0.7, '#8aa83e', rgb('#8e7a66'), 2),
  palm: FT(9, 3, 0.85, '#4fa83a', rgb('#8a7350')),
  mangrove: FT(9, 3, 0.45, '#4d8c34', rgb('#6a3328')),
  cactus: FT(2, 0, 0, '#4f8a32', rgb('#4f8a32'), 1, { crownless: true }),
  olive: FT(5, 3, 0.55, '#8a9e76', rgb('#6f6a60')),
  magnolia: FT(7, 3, 0.45, '#f2cfe0', rgb('#3f2a17')),
  fir: FT(13, 3, 0.15, '#245a3c', rgb('#3f2a17'), 1, { snow: true, cone: true }),
  eucalyptus: FT(12, 2.5, 0.7, '#7aa58e', rgb('#c9ccbd')),
};

/** Matrix eines skalierten, verschobenen Quaders anhängen */
const pushBox = (out, sx, sy, sz, x, y, z) => out.push(sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x, y, z, 1);

export class ChunkRenderer {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.tiles = blockTiles();
    this.material = new StandardMaterial('chunkMat', scene);
    this.material.diffuseTexture = blockTexture(scene);
    this.material.specularColor = Color3.Black();
    this.material.backFaceCulling = true;
    this.material.maxSimultaneousLights = 8; // Sonne, Himmel, Stirnlampe + Fackel-/Lavalichter
    this.material.freeze();
    // Glas: dieselbe Atlas-Textur als eigenes Texturobjekt mit Alphakanal, halbdurchsichtig gemischt
    const gt = blockTexture(scene).clone();
    gt.hasAlpha = true;
    this.glassMat = new StandardMaterial('glassMat', scene);
    this.glassMat.diffuseTexture = gt;
    this.glassMat.useAlphaFromDiffuseTexture = true;
    this.glassMat.transparencyMode = 2; // ALPHABLEND
    this.glassMat.specularColor = new Color3(0.35, 0.35, 0.35);
    this.glassMat.specularPower = 64;
    this.glassMat.backFaceCulling = false;
    this.glassMat.maxSimultaneousLights = 8;

    // Wasser: eigener Shader mit Wellen, Spiegelung und Sonnenglanz (siehe WaterMaterial.js)
    this.waterTex = repeatTexture(scene, 'waterTex', 'water');
    this.waterMat = createWaterMaterial(scene, this.waterTex);
    this.waterMat.setVector2('texScale', new Vector2(1 / this.waterTex.blocks, 1 / this.waterTex.blocks));
    this.waterQuality = 2;
    this.reflection = null;
    this._reflTick = 0;
    // Lava: selbstleuchtend
    const lm = new StandardMaterial('lavaMat', scene);
    lm.emissiveTexture = repeatTexture(scene, 'lavaTex', 'lava');
    lm.emissiveTexture.uScale = lm.emissiveTexture.vScale = 1 / lm.emissiveTexture.blocks;
    lm.diffuseColor = Color3.Black();
    lm.specularColor = Color3.Black();
    lm.disableLighting = true;
    lm.backFaceCulling = false;
    this.lavaMat = lm;
    this.fluidT = 0;
    /** chunkKey -> [[x,y,z], …] offene Lavaflächen (Lichtquellen) */
    this.lavaLights = new Map();

    /** @type {Map<number, Mesh>} */
    this.meshes = new Map();
    /** zählt jede Änderung am gezeichneten Gelände (Schattenkarte) */
    this.geoVersion = 0;
    /** Chunks, die (neu) gebaut werden müssen */
    this.dirty = new Set();
    /** Chunks im aktuellen Sichtbereich */
    this.wanted = new Set();
    this.center = '';
    /** Durchblick je Chunk (verbundene Seiten) und die daraus bestimmte Sichtbarkeit */
    this.links = new Map();
    this.vis = new ChunkVisibility();
    this.visDirty = 2; // 0 aktuell · 1 bei Gelegenheit · 2 sofort
    this.visT = 0;
    this.camChunk = '';
    this.farAt = '';
    this.farHidden = false;
    /** Versionszähler je Chunk: veraltete Worker-Ergebnisse werden verworfen */
    this.ver = new Map();
    /** Chunks mit Blockänderung -> sofort synchron bauen (keine sichtbare Lücke beim Graben) */
    this.urgent = new Set();
    this.ready = [];
    this.inFlight = 0;
    /** Chunks, deren Rohdaten gerade im Worker erzeugt werden */
    this.genPending = new Set();
    this.workers = [];
    this.startWorkers();

    const w = GameConfig.world;
    this.cxMin = toChunk(w.minX);
    this.cxMax = toChunk(w.maxX);
    this.czMin = toChunk(w.minZ);
    this.czMax = toChunk(w.maxZ);

    this._off = world.on('change', (x, y, z) => this.onBlockChange(x, y, z));
    this.buildFarTiles();
  }

  /**
   * Anderes Gelände zeigen (Ankunft mit der Rakete). Materialien, Spiegelung und Schatten bleiben; das neue Gelände entsteht
   * nach und nach, auch die ferne Landschaft. Ob alles da ist, sagt settled.
   */
  setWorld(world) {
    this._off?.();
    this.stopWorkers();
    for (const k of [...this.meshes.keys()]) this.disposeEntry(k);
    this.ready = [];
    for (const c of [this.dirty, this.wanted, this.urgent, this.links, this.ver, this.lavaLights, this.farTreeCache, this.farCache]) c.clear();
    this.wanted = new Set();
    this.farCols = null;
    this.center = this.camChunk = this.farAt = '';
    this.farNext = this.ahead = this.warming = this.warmed = null;
    this.farTodo = [];
    this.visDirty = 2;
    for (const m of [this.farTile, this.farTrunk, this.farCrown, this.farCone]) m.isVisible = false;
    this.world = world;
    /** niemand sieht zu: ferne Landschaft verteilt berechnen, dafür mehr Zeit je Bild */
    this.hurry = true;
    this.startWorkers();
    this._off = world.on('change', (x, y, z) => this.onBlockChange(x, y, z));
  }

  /** Ist alles in Sichtweite gebaut? */
  get settled() {
    return !!this.center && !this.dirty.size && !this.inFlight && !this.ready.length && !this.farNext && !this.farTodo?.length;
  }

  startWorkers() {
    if (typeof Worker === 'undefined') return;
    const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
    try {
      for (let i = 0; i < n; i++) {
        const w = new Worker(new URL('./meshWorker.js', import.meta.url), { type: 'module' });
        w.onmessage = (e) => {
          const m = e.data;
          if (m.gen) {
            this.genPending.delete(m.k);
            this.world.adoptChunk(m.k, m.data);
            return;
          }
          this.inFlight--;
          this.ready.push(m);
        };
        w.onerror = (e) => {
          // Worker kaputt -> auf synchrones Meshing zurückfallen
          console.warn('Mesh-Worker-Fehler, nutze Hauptthread', e.message);
          this.stopWorkers();
        };
        w.postMessage({ tiles: this.tiles, init: { seed: this.world.seed, planet: this.world.planet, legacy: this.world.legacy, gen: this.world.genVersion, adventure: this.world.adventure, used: this.world.used, known: this.world.known, dug: this.world.dug, deep: this.world.deep } });
        this.workers.push(w);
      }
    } catch (err) {
      console.warn('Mesh-Worker nicht verfügbar', err);
      this.stopWorkers();
    }
    this._wi = 0;
    this._jobId = 0;
  }

  stopWorkers() {
    for (const w of this.workers) w.terminate();
    this.workers = [];
    this.inFlight = 0;
    this.genPending.clear();
  }

  /**
   * Fehlende Rohdaten (Chunk + 26 Nachbarn) im Worker erzeugen lassen.
   * Liefert true, wenn alles vorhanden ist und der Chunk gemesht werden kann.
   */
  ensureGenerated(cx, cy, cz) {
    const w = this.world;
    const g = w.gen;
    let ok = true;
    for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx;
      if ((nx + 1) * CS - 1 < g.minX || nx * CS > g.maxX) continue; // außerhalb: getBlock braucht keine Daten
      for (let dz = -1; dz <= 1; dz++) {
        const nz = cz + dz;
        if ((nz + 1) * CS - 1 < g.minZ || nz * CS > g.maxZ) continue;
        for (let dy = -1; dy <= 1; dy++) {
          const k = chunkKey(nx, cy + dy, nz);
          if (w.chunks.has(k)) continue;
          ok = false;
          if (this.genPending.has(k) || this.genPending.size >= this.workers.length * 12) continue;
          this.genPending.add(k);
          this.workers[this._wi++ % this.workers.length].postMessage({ gen: true, k, cx: nx, cy: cy + dy, cz: nz });
        }
      }
    }
    return ok;
  }

  bump(k) {
    this.ver.set(k, (this.ver.get(k) || 0) + 1);
  }

  /** Bodenkacheln (16×16 m) für Grundstücksbereiche außerhalb der Sichtweite */
  buildFarTiles() {
    // Säule (16×16 m) statt flacher Kachel: Oberseite in Geländehöhe, damit ferne Berge stehen bleiben
    const tile = MeshBuilder.CreateBox('farTile', { size: 1 }, this.scene);
    const m = new StandardMaterial('farTileMat', this.scene);
    // Graues Gras, eingefärbt pro Kachel in der Bodenfarbe des Bioms (Instanzfarbe)
    m.diffuseTexture = repeatTexture(this.scene, 'farTileTex', 'grass');
    m.diffuseTexture.uScale = m.diffuseTexture.vScale = CS / m.diffuseTexture.blocks;
    m.specularColor = Color3.Black();
    tile.material = m;
    tile.isPickable = false;
    tile.alwaysSelectAsActiveMesh = true;
    this.farTile = tile;
    this.farMat = m;
    // Ferne Bäume als einfache Klötze (Stamm + Krone), damit Wälder am Horizont nicht verschwinden
    // Laub-/Rindenstruktur (graues Rauschen, eingefärbt per Instanzfarbe) statt Flachfarbe
    const pm = new StandardMaterial('farTreeMat', this.scene);
    pm.specularColor = Color3.Black();
    pm.diffuseColor = Color3.White();
    pm.diffuseTexture = repeatTexture(this.scene, 'farTreeTex', 'leaf');
    this.farTreeMat = pm;
    this.farTrunk = MeshBuilder.CreateBox('farTrunk', { size: 1 }, this.scene);
    this.farCrown = MeshBuilder.CreateBox('farCrown', { size: 1 }, this.scene);
    // Nadelbäume als spitze Kegel (Fichte, Lärche, Mammutbaum, Zypresse)
    this.farCone = MeshBuilder.CreateCylinder('farCone', { diameterTop: 0, diameterBottom: 1, height: 1, tessellation: 8 }, this.scene);
    for (const b of [this.farTrunk, this.farCrown, this.farCone]) {
      b.material = pm;
      b.isPickable = false;
      b.alwaysSelectAsActiveMesh = true;
      b.isVisible = false;
    }
    /** chunk "cx,cz" -> [[x, y0, z, trunkW, trunkH, crownW, crownY0, crownH, trunkRGB, crownRGB], …] */
    this.farTreeCache = new Map();
    /** fertige Instanzdaten je Chunk: beim Weitergehen kommen nur die neuen am Rand dazu */
    this.farCache = new Map();
  }

  /** Bäume eines Chunks (für die Klotz-Darstellung in der Ferne) */
  farTreesOf(cx, cz) {
    const k = cx + ',' + cz;
    let list = this.farTreeCache.get(k);
    if (list) return list;
    list = [];
    const g = this.world.gen;
    const c0x = Math.floor((cx * CS) / 5),
      c1x = Math.floor((cx * CS + CS - 1) / 5),
      c0z = Math.floor((cz * CS) / 5),
      c1z = Math.floor((cz * CS + CS - 1) / 5);
    for (let tx = c0x; tx <= c1x; tx++)
      for (let tz = c0z; tz <= c1z; tz++) {
        const t = g.treeAt(tx, tz);
        if (!t || t.x < cx * CS || t.x >= cx * CS + CS || t.z < cz * CS || t.z >= cz * CS + CS) continue;
        // gefällte Bäume (geänderter Chunk) nicht mehr zeigen
        if (this.world.mods.has(chunkKey(cx, toChunk(t.top + 1), cz)) && !this.world.getBlock(t.x, t.top + 1, t.z)) continue;
        const P = FAR_TREE[t.sp.id] || FAR_TREE.oak;
        const crown = t.snow && P.snow ? [0.92, 0.95, 0.97] : P.crown;
        // jeder Baum etwas anders groß (wie die echten Voxel-Bäume)
        const k = 0.85 + t.prio * 0.3;
        const h = P.h * k;
        list.push([t.x + 0.5, t.top + 1, t.z + 0.5, P.tw, h * (P.crownless ? 1 : 0.5), (P.r * 2 + 1) * (P.cone ? 1.1 : k), h * P.c0, h * (1 - P.c0) + 1, P.trunk, crown, !!P.crownless, !!P.cone]);
      }
    if (this.farTreeCache.size > 6000) this.farTreeCache.clear();
    this.farTreeCache.set(k, list);
    return list;
  }

  /** Instanzdaten (Matrizen, Farben) der fernen Darstellung eines Chunks: Boden, Stämme, Kronen, Kegel */
  farChunk(cx, cz, trees) {
    const key = cx * 65536 + cz;
    let e = this.farCache.get(key);
    if (!e) {
      const mats = [],
        cols = [];
      if (this.world.gen.relief) {
        // Relief: vier Säulen (8×8 m) je Chunk in Geländehöhe, Farbe nach Höhe (Wiese, Fels, Schnee)
        for (const [dx, dz] of FAR_SUB) {
          const x = cx * CS + dx,
            z = cz * CS + dz;
          if (this.world.gen.abyss?.over(x, z)) continue; // offener Schacht: den zeigt AbyssFar
          const t = this.world.gen.surfaceTop(x, z),
            water = t < -1 && this.world.gen.wetAt(x, z);
          const top = (water ? 0 : t + 1) - 0.03,
            bottom = Math.min(-8, top - 40);
          pushBox(mats, CS / 2, top - bottom, CS / 2, x, (top + bottom) / 2, z);
          const c = water ? FAR_WATER : this.farColor(cx * CS + CS / 2, cz * CS + CS / 2, top);
          const f = 0.9 + Math.max(-0.12, Math.min(0.12, top / 400)); // höher = etwas heller (Luftperspektive)
          cols.push(c[0] * f, c[1] * f, c[2] * f, 1);
        }
      } else {
        // flache Welten: dünne Platte knapp unter 0 wie früher
        pushBox(mats, CS, 0.06, CS, cx * CS + CS / 2, -0.06, cz * CS + CS / 2);
        cols.push(...this.farColor(cx * CS + CS / 2, cz * CS + CS / 2));
      }
      this.farCache.set(key, (e = { cx, cz, ground: [new Float32Array(mats), new Float32Array(cols)], trees: null }));
    }
    if (trees && !e.trees) {
      const tm = [],
        tc = [],
        cm = [],
        cc = [],
        km = [],
        kc = [];
      for (const [x, y0, z, tw, th, cw, cy0, ch, trunk, crown, bare, cone] of this.farTreesOf(cx, cz)) {
        pushBox(tm, tw, th, tw, x, y0 + th / 2, z);
        tc.push(trunk[0], trunk[1], trunk[2], 1);
        if (bare) continue;
        if (cone) {
          pushBox(km, cw, ch, cw, x, y0 + cy0 + ch / 2, z);
          kc.push(crown[0], crown[1], crown[2], 1);
        } else {
          // gestufte Krone (breiter Unterteil + schmalere Kuppe) statt eines einzelnen Quaders
          const lo = ch * 0.7;
          pushBox(cm, cw, lo, cw, x, y0 + cy0 + lo / 2, z);
          pushBox(cm, cw * 0.6, ch * 0.4, cw * 0.6, x, y0 + cy0 + ch * 0.8, z);
          cc.push(crown[0], crown[1], crown[2], 1, crown[0] * 1.08, crown[1] * 1.08, crown[2] * 1.08, 1);
        }
      }
      e.trees = [tm, tc, cm, cc, km, kc].map((a) => (a.length ? new Float32Array(a) : NO_FLOATS));
    }
    return e;
  }

  /** Kacheln für alle Spalten, deren Oberfläche gerade nicht als Mesh geladen ist */
  updateFarTiles(pcx, pcz, R) {
    const at = `${pcx},${pcz},${R}`;
    if (at === this.farAt) return; // nur höher oder tiefer: die ferne Landschaft bleibt gleich
    this.farAt = at;
    // Neue Chunks am äußersten Rand (im Dunst) kommen über die nächsten Bilder dazu, der Rest ist fertig
    const first = !this.farCache.size && !this.hurry;
    this.farTodo = [];
    // Boden, Stämme, Kronen, Kegel – je [Matrizen, Farben]
    const parts = Array.from({ length: 8 }, () => []);
    // Nur bis an den Nebel (die Welt selbst ist viele Kilometer groß)
    const FR = FAR_RADIUS,
      TR = FAR_TREE_RADIUS;
    for (let cx = Math.max(this.cxMin, pcx - FR); cx <= Math.min(this.cxMax, pcx + FR); cx++)
      for (let cz = Math.max(this.czMin, pcz - FR); cz <= Math.min(this.czMax, pcz + FR); cz++) {
        const d2 = (cx - pcx) ** 2 + (cz - pcz) ** 2;
        if (d2 <= R * R || d2 > FR * FR) continue;
        const near = d2 <= TR * TR;
        const have = this.farCache.get(cx * 65536 + cz);
        if (!first && !(have && (have.trees || !near))) {
          this.farTodo.push([cx, cz, near]);
          if (!have) continue;
        }
        const e = first ? this.farChunk(cx, cz, near) : have;
        parts[0].push(e.ground[0]);
        parts[1].push(e.ground[1]);
        if (near && e.trees) for (let i = 0; i < 6; i++) if (e.trees[i].length) parts[i + 2].push(e.trees[i]);
      }
    const join = (list) => {
      const out = new Float32Array(list.reduce((n, a) => n + a.length, 0));
      let o = 0;
      for (const a of list) {
        out.set(a, o);
        o += a.length;
      }
      return out;
    };
    [this.farTile, this.farTrunk, this.farCrown, this.farCone].forEach((mesh, i) => {
      const m = join(parts[i * 2]);
      mesh.thinInstanceSetBuffer('matrix', m, 16, true);
      mesh.thinInstanceSetBuffer('color', join(parts[i * 2 + 1]), 4, true);
      mesh.isVisible = m.length > 0;
    });
    if (this.farCache.size > 6000) for (const [k, e] of this.farCache) if (Math.abs(e.cx - pcx) > FR + 4 || Math.abs(e.cz - pcz) > FR + 4) this.farCache.delete(k);
  }

  /** Fehlende ferne Chunks nach und nach berechnen (höchstens ~2 ms je Bild), dann einmal übernehmen */
  stepFar() {
    if (!this.farTodo?.length || this.farHidden) return;
    const t0 = performance.now();
    while (this.farTodo.length && performance.now() - t0 < (this.hurry ? 5 : 2)) this.farChunk(...this.farTodo.pop());
    if (this.farTodo.length) return;
    const [x, z, R] = this.farAt.split(',').map(Number);
    this.farAt = '';
    this.updateFarTiles(x, z, R);
  }

  /** Bodenfarbe einer fernen Kachel (Terra: Biom, sonst Bodenblock des Planeten; altes Grundstück alter Welten bleibt grün; Berge: Fels und Schnee) */
  farColor(x, z, top = 0) {
    const g = this.world.gen;
    const k = (x >> 4) + ',' + (z >> 4);
    this.farCols ??= new Map();
    let c = this.farCols.get(k);
    if (!c) {
      const bio = g.biomes.at(x, z);
      let hex = !g.terra ? (g.relief && bio.surface ? bio.ground : FAR_GROUND[g.surf.top] || bio.ground) : g.legacyAt(x, z) ? '#6db644' : bio.ground;

      const n = parseInt(hex.slice(1), 16);
      const f = 1 / 0.82;
      c = [Math.min(1, (((n >> 16) & 255) / 255) * f), Math.min(1, (((n >> 8) & 255) / 255) * f), Math.min(1, ((n & 255) / 255) * f), 1];
      this.farCols.set(k, c);
    }
    if (g.relief && top > 66 && g.snowCaps) return FAR_SNOW;
    if (g.relief && top > 33) return FAR_ROCK;
    return c;
  }

  onBlockChange(x, y, z) {
    const cx = toChunk(x),
      cy = toChunk(y),
      cz = toChunk(z);
    this.farTreeCache?.delete(cx + ',' + cz);
    this.farCache.delete(cx * 65536 + cz);
    // Ein Turm wächst über die geladenen Ebenen hinaus: Sichtbereich neu bestimmen
    if (cy > 0 && !this.wanted.has(chunkKey(cx, cy, cz)) && this.wanted.has(chunkKey(cx, cy - 1, cz))) this.center = null;
    // Im Abgrund sind leere Chunks gar nicht angemeldet: Steht jetzt etwas darin, muss er dazu
    else if (this.shaft && !this.wanted.has(chunkKey(cx, cy, cz))) this.center = null;
    this.markDirty(cx, cy, cz, true);
    // Nachbarchunks bei Randblöcken (Flächen + AO)
    const lx = toLocal(x),
      ly = toLocal(y),
      lz = toLocal(z);
    if (lx === 0) this.markDirty(cx - 1, cy, cz, true);
    if (lx === CS - 1) this.markDirty(cx + 1, cy, cz, true);
    if (ly === 0) this.markDirty(cx, cy - 1, cz, true);
    if (ly === CS - 1) this.markDirty(cx, cy + 1, cz, true);
    if (lz === 0) this.markDirty(cx, cy, cz - 1, true);
    if (lz === CS - 1) this.markDirty(cx, cy, cz + 1, true);
  }

  markDirty(cx, cy, cz, urgent = false) {
    const k = chunkKey(cx, cy, cz);
    if (!this.wanted.has(k)) return;
    this.dirty.add(k);
    this.bump(k);
    if (urgent) this.urgent.add(k);
  }

  /** Sichtbereich anhand der Spielerposition bestimmen (nur neu, wenn der Spieler den Chunk wechselt) */
  updateView(playerPos) {
    const pcx = toChunk(Math.floor(playerPos.x)),
      pcy = toChunk(Math.floor(playerPos.y)),
      pcz = toChunk(Math.floor(playerPos.z));
    const R = GameConfig.render;
    const center = `${pcx},${pcy},${pcz},${R.surfaceRadius},${R.deepRadius}`;
    if (center === this.center) return;
    if (this.hurry && !this.center && this.warmed !== center) {
      // neues Gelände: erst die Geländehöhen über mehrere Bilder verteilt bestimmen (stepAhead), dann den Sichtbereich
      if (this.warming !== center) this.ahead = [pcx, pcz, R.surfaceRadius, 0];
      this.warming = center;
      if (this.ahead) return;
      this.warmed = center;
    }
    this.center = center;
    const g = this.world.gen;
    // an der Oberfläche weiter sehen; unter Tage reicht ein kleiner Radius (Nebel, Dunkelheit)
    const under = g.surfaceTop(Math.floor(playerPos.x), Math.floor(playerPos.z)) - playerPos.y;
    const surfR = under < 24 ? R.surfaceRadius : R.deepRadius + 1;
    const next = new Set();
    // Höchste Ebene je Spalte, in der jemand gebaut hat: Türme sieht man auch von Weitem ganz
    const built = new Map(),
      mods = this.world.mods;
    for (const k of mods.keys()) {
      if (k < ABOVE) continue; // unter Tage: in großen Welten fast alle
      const [cx, cy, cz] = keyToChunk(k);
      if (Math.abs(cx - pcx) <= surfR && Math.abs(cz - pcz) <= surfR) built.set(cx * 65536 + cz, Math.max(cy, built.get(cx * 65536 + cz) || 0));
    }
    for (let cx = Math.max(this.cxMin, pcx - surfR); cx <= Math.min(this.cxMax, pcx + surfR); cx++)
      for (let cz = Math.max(this.czMin, pcz - surfR); cz <= Math.min(this.czMax, pcz + surfR); cz++) {
        const d2 = (cx - pcx) ** 2 + (cz - pcz) ** 2;
        if (d2 > surfR * surfR) continue;
        // Oberfläche der Spalte (bei Bergen mehrere Chunk-Ebenen, inkl. Baumkronen) immer …
        const [lo, hi] = g.columnRange(cx, cz),
          top = Math.max(hi + 24, g.sites?.roof(cx, cz) ?? -1e9); // hohe Bauwerke, schwebende Inseln
        const upTo = Math.max(0, toChunk(top));
        for (let cy = Math.min(-1, toChunk(lo - 2)); cy <= upTo; cy++) next.add(chunkKey(cx, cy, cz));
        for (let cy = built.get(cx * 65536 + cz) || 0; cy > upTo; cy--) if (mods.has(chunkKey(cx, cy, cz))) next.add(chunkKey(cx, cy, cz));
        // … und rund um den Spieler auch darunter/darüber (Höhlen, Schächte)
        if (d2 <= R.deepRadius * R.deepRadius) for (let cy = pcy - R.chunksBelow; cy <= pcy + R.chunksAbove; cy++) next.add(chunkKey(cx, cy, cz));
      }
    // Abenteuer: Burgen und Dörfer sieht man schon von Weitem ganz, nicht nur das Stück in Sichtweite
    if (under < 24) for (const k of g.sites?.farChunks?.(pcx * 16 + 8, pcz * 16 + 8) || []) next.add(k);
    // im Dungeon alle seine Räume: Die Hallen sind weiter als die Sicht unter Tage
    for (const k of g.sites?.innerChunks?.(playerPos.x, playerPos.y, playerPos.z) || []) next.add(k);
    // Riesenhöhle: ganz zeigen, solange man darin steht
    for (const k of g.deep?.innerChunks(playerPos.x, playerPos.y, playerPos.z) || []) next.add(k);
    // Abgrund: rundum bis zur anderen Wand und weit hinunter
    const deepView = Math.max(4, Math.min(7, R.surfaceRadius)),
      wideView = Math.max(6, Math.min(9, R.surfaceRadius + 2)),
      inner = g.abyss?.innerChunks(playerPos.x, playerPos.y, playerPos.z, deepView, wideView, mods),
      shaft = inner || [];
    this.shaft = inner ? [deepView, wideView] : null;
    for (const k of shaft) next.add(k);
    this.showFar(under < FAR_HIDE_DEPTH);
    if (this.farHidden) this.farAt = '';
    else this.farNext = [pcx, pcz, surfR]; // im nächsten Bild (siehe stepAhead), sonst ruckelt es beim Chunkwechsel
    this.ahead = [pcx, pcz, surfR + 2, 0];
    // Speicher: weit entfernte, ungeänderte Chunk-Rohdaten verwerfen (werden bei Bedarf neu erzeugt)
    this.world.evictFar?.(pcx, pcy, pcz, Math.max(R.surfaceRadius, R.deepRadius, inner ? wideView : 0) + 4);
    // Entladen
    for (const k of this.wanted) {
      if (!next.has(k)) {
        this.disposeEntry(k);
        this.dirty.delete(k);
        this.urgent.delete(k);
        this.links.delete(k);
        this.bump(k);
      }
    }
    // Laden
    for (const k of next)
      if (!this.meshes.has(k) && !this.dirty.has(k)) {
        this.dirty.add(k);
        this.bump(k);
      }
    this.wanted = next;
    // Zähler verlassener Chunks nicht ewig sammeln (nur, wenn kein Worker mehr rechnet)
    if (this.ver.size > 20000 && !this.inFlight && !this.ready.length) this.ver.clear();
    // Bereich für die Sichtprüfung: an der Oberfläche alle geladenen Ebenen, tief unter Tage nur rund um den Spieler
    this.visR = inner ? Math.max(surfR, wideView) : surfR;
    this.visY = [pcy - R.chunksBelow, pcy + R.chunksAbove];
    if (under < FAR_HIDE_DEPTH + CS * 2 || inner)
      for (const k of next) {
        const cy = keyToChunk(k)[1];
        if (cy < this.visY[0]) this.visY[0] = cy;
        else if (cy > this.visY[1]) this.visY[1] = cy;
      }
    this.visDirty = 2;
  }

  /** Ferne Landschaft (Kacheln und Klotz-Bäume) ein- oder ausblenden */
  showFar(on) {
    if (on === !this.farHidden) return;
    this.farHidden = !on;
    for (const m of [this.farTile, this.farTrunk, this.farCrown, this.farCone]) m.setEnabled(on);
  }

  /**
   * Arbeit, die beim Betreten eines neuen Chunks anfiele, auf die Bilder davor und danach verteilen:
   * ferne Landschaft erst im nächsten Bild, Geländehöhen des Rands schon im Voraus.
   */
  stepAhead() {
    if (this.farNext) {
      const at = this.farNext;
      this.farNext = null;
      if (!this.farHidden) this.updateFarTiles(...at);
      return;
    }
    if (!this.ahead) return;
    const [cx, cz, R] = this.ahead,
      W = 2 * R + 1,
      t0 = performance.now();
    while (performance.now() - t0 < (this.hurry ? 5 : 0.7)) {
      const i = this.ahead[3]++;
      if (i >= W * W) return void (this.ahead = null);
      const x = cx - R + (i % W),
        z = cz - R + Math.floor(i / W);
      if (x >= this.cxMin && x <= this.cxMax && z >= this.czMin && z <= this.czMax) this.world.gen.columnRange(x, z);
    }
  }

  /** Verdeckte Chunks ausblenden (jedes Bild; gerechnet wird nur, wenn sich etwas geändert hat) */
  updateVisibility(camPos, dt = 0) {
    this.stepAhead();
    this.stepFar();
    if (!this.visY) return;
    const c = [toChunk(Math.floor(camPos.x)), toChunk(Math.floor(camPos.y)), toChunk(Math.floor(camPos.z))];
    const at = c.join();
    this.visT -= dt;
    if (at === this.camChunk && (!this.visDirty || (this.visDirty === 1 && this.visT > 0))) return;
    this.camChunk = at;
    this.visDirty = 0;
    this.visT = 0.25;
    this.vis.compute(c, this.visR, this.visY[0], this.visY[1], this.links);
    for (const [k, e] of this.meshes) this.showEntry(e, this.vis.has(...keyToChunk(k)));
  }

  showEntry(e, on) {
    if (e.on !== on) this.geoVersion++;
    e.on = on;
    for (const m of [e.solid, e.glass, e.water, e.lava]) if (m && m.isEnabled(false) !== on) m.setEnabled(on);
  }

  /** Durchblick eines Chunks merken; nach einer Blockänderung sofort neu prüfen (sonst fehlt kurz ein Stück Höhle) */
  setLinks(k, links, now) {
    if (sameLinks(this.links.get(k), links)) return;
    this.links.set(k, links);
    this.visDirty = now ? 2 : Math.max(1, this.visDirty);
  }

  disposeEntry(k) {
    this.geoVersion++;
    const e = this.meshes.get(k);
    if (!e) return;
    e.solid?.dispose();
    e.glass?.dispose();
    e.water?.dispose();
    e.lava?.dispose();
    this.meshes.delete(k);
    this.lavaLights.delete(k);
  }

  /** Offene Lavaflächen in der Nähe (für die Lichtquellen) */
  lavaLightsNear(pos, r) {
    const out = [];
    const r2 = r * r;
    for (const list of this.lavaLights.values())
      for (const p of list) {
        const d = (p[0] - pos.x) ** 2 + (p[1] - pos.y) ** 2 + (p[2] - pos.z) ** 2;
        if (d < r2) out.push({ x: p[0], y: p[1], z: p[2], d, lava: true });
      }
    return out;
  }

  /** Baut Meshes innerhalb des Zeitbudgets; nähere Chunks zuerst */
  update(playerPos, force = false, dt = 0) {
    // Flüssigkeiten animieren
    this.fluidT += dt;
    this.waterMat.setFloat('time', this.fluidT);
    this.waterMat.setVector2('texOff', new Vector2(Math.sin(this.fluidT * 0.35) * 0.03, this.fluidT * 0.045));
    const lt = this.lavaMat.emissiveTexture;
    lt.uOffset = this.fluidT * 0.0075;
    lt.vOffset = Math.sin(this.fluidT * 0.2) * 0.05;
    lt.level = 0.9 + Math.sin(this.fluidT * 2.1) * 0.08;
    const t0 = performance.now();
    const budget = GameConfig.render.meshBudgetMs + (this.hurry ? 3 : 0);
    // fertige Worker-Ergebnisse übernehmen
    while (this.ready.length) {
      this.applyResult(this.ready.shift());
      if (!force && performance.now() - t0 > budget) return;
    }
    if (!this.dirty.size) return;
    const useWorkers = this.workers.length > 0 && !force;
    const maxFlight = this.workers.length * 4;
    const pcx = playerPos.x / CS,
      pcy = playerPos.y / CS,
      pcz = playerPos.z / CS;
    const list = [...this.dirty].map((k) => {
      const [cx, cy, cz] = keyToChunk(k);
      const d = (cx + 0.5 - pcx) ** 2 + (cy + 0.5 - pcy) ** 2 * 2 + (cz + 0.5 - pcz) ** 2;
      return { k, cx, cy, cz, d };
    });
    list.sort((a, b) => a.d - b.d);
    for (const it of list) {
      const k = it.k;
      if (!useWorkers || this.urgent.has(k)) {
        this.rebuild(k, it.cx, it.cy, it.cz);
      } else {
        if (this.inFlight >= maxFlight) continue; // Worker ausgelastet – nur noch dringende Chunks
        if (!this.ensureGenerated(it.cx, it.cy, it.cz)) continue; // bleibt dirty, bis die Daten da sind
        const pad = fillPad(this.world, it.cx, it.cy, it.cz);
        if (!pad) {
          this.disposeEntry(k);
          this.setLinks(k, LINKS_OPEN, false);
        } else {
          const w = this.workers[this._wi++ % this.workers.length];
          this.inFlight++;
          w.postMessage({ id: ++this._jobId, k, v: this.ver.get(k), pad, ox: it.cx * CS, oy: it.cy * CS, oz: it.cz * CS }, [pad.buffer]);
        }
      }
      this.dirty.delete(k);
      this.urgent.delete(k);
      if (!force && performance.now() - t0 > budget) break;
    }
  }

  /** Ergebnis aus dem Worker – nur wenn der Chunk inzwischen nicht erneut geändert/entladen wurde */
  applyResult(m) {
    if (this.ver.get(m.k) !== m.v || !this.wanted.has(m.k)) return;
    const [cx, cy, cz] = keyToChunk(m.k);
    this.applyEntry(m.k, cx, cy, cz, m.geo);
    this.setLinks(m.k, m.links, false);
  }

  rebuild(k, cx, cy, cz) {
    const pad = fillPad(this.world, cx, cy, cz);
    this.applyEntry(k, cx, cy, cz, pad && meshPad(pad, cx * CS, cy * CS, cz * CS, this.tiles));
    this.setLinks(k, pad ? chunkLinks(pad) : LINKS_OPEN, true);
  }

  applyEntry(k, cx, cy, cz, geo) {
    this.geoVersion++;
    if (!geo) {
      this.disposeEntry(k);
      return;
    }
    let e = this.meshes.get(k);
    if (!e) this.meshes.set(k, (e = { solid: null, glass: null, water: null, lava: null, on: true }));
    e.solid = this.applyGeo(e.solid, geo.solid, `chunk_${cx}_${cy}_${cz}`, this.material);
    e.glass = this.applyGeo(e.glass, geo.glass, `glass_${cx}_${cy}_${cz}`, this.glassMat);
    e.water = this.applyGeo(e.water, geo.water, `water_${cx}_${cy}_${cz}`, this.waterMat);
    e.lava = this.applyGeo(e.lava, geo.lava, `lava_${cx}_${cy}_${cz}`, this.lavaMat);
    if (!e.on) this.showEntry(e, false); // neu entstandene Teile eines verdeckten Chunks
    if (geo.lavaLights.length) this.lavaLights.set(k, geo.lavaLights);
    else this.lavaLights.delete(k);
  }

  /**
   * Schattenwerfer: Gestein mehr als eine Chunk-Ebene unter der Oberfläche seiner Spalte liegt immer im Dunkeln und
   * wirft keinen sichtbaren Schatten – außer man sieht es gerade (offene Schächte).
   */
  *casters() {
    for (const [k, e] of this.meshes) {
      if (!e.solid) continue;
      const [cx, cy, cz] = keyToChunk(k);
      if (e.on !== false || (cy + 2) * CS > this.world.gen.columnRange(cx, cz)[0]) yield e.solid;
    }
  }

  /** Alle festen Chunk-Meshes (für Schatten) */
  *solids() {
    for (const e of this.meshes.values()) if (e.solid) yield e.solid;
  }

  /**
   * Wasserqualität: 0 einfach · ab 1 Wellen · 3 schärferes Spiegelbild.
   * mirror: echte Spiegelung an/aus (Einstellungen; ohne eigene Wahl an ab Qualität 2)
   */
  setWaterQuality(q, mirror = q >= 2) {
    this.waterQuality = q;
    this.waterMat.setFloat('detail', q >= 1 ? 1 : 0);
    this.waterMat.setFloat('waveAmp', q >= 1 ? 0.035 : 0.015);
    const ratio = q >= 3 ? 0.7 : q >= 2 ? 0.5 : 0.4;
    if (this.reflection && (!mirror || this.reflection.ratio !== ratio)) {
      this.reflection.dispose();
      this.reflection = null;
      // Shader wieder auf den Platzhalter (eine entsorgte Textur macht das Wasser unsichtbar)
      this.waterMat.setTexture('mirrorTex', this.waterTex);
    }
    if (!mirror) return;
    if (!this.reflection) {
      this.reflection = new WaterReflection(this.scene, this.waterMat, this.material.diffuseTexture, ratio);
      this.reflection.ratio = ratio;
    }
    this._reflTick = 0;
  }

  /**
   * Licht, Nebel und Himmel für den Wasser-Shader (jedes Bild) und die Spiegelung.
   * @param {import('../core/SceneManager.js').SceneManager} sm
   */
  setWaterEnv(sm, camPos, fixedMirror) {
    const m = this.waterMat;
    const sun = sm.sun,
      hemi = sm.hemi,
      lamp = sm.headlamp;
    const amb = hemi.diffuse.scale(hemi.intensity).add(new Color3(0.05, 0.1, 0.18));
    m.setVector3('camPos', camPos);
    m.setVector3('sunDir', sm.sunDirV || new Vector3(0, 1, 0));
    m.setColor3('sunCol', sun.diffuse.scale(sun.intensity));
    m.setColor3('ambient', amb);
    m.setColor3('skyZen', sm.skyZen || this.scene.fogColor);
    m.setColor3('skyHor', sm.skyHor || this.scene.fogColor);
    m.setColor3('fogColor', this.scene.fogColor);
    m.setFloat('fogDensity', this.scene.fogDensity);
    m.setColor3('lampCol', lamp.diffuse);
    m.setFloat('lampI', lamp.intensity);
    m.setFloat('lampRange', lamp.range);
    m.setFloat('sunVis', sm.sunVis ?? 1);
    const R = this.reflection;
    if (!R) return;
    // Spiegelung nur an der Oberfläche und wenn Wasser auf Meereshöhe in der Nähe ist
    if (--this._reflTick <= 0) {
      this._reflTick = 20;
      const solids = [],
        water = [];
      if (camPos.y > -6 && camPos.y < 90 && sm.sky.isVisible)
        for (const e of this.meshes.values()) {
          if (e.solid) solids.push(e.solid);
          if (!e.water) continue;
          const c = e.water.getBoundingInfo().boundingBox.centerWorld;
          if (c.y < 4 && c.y > -20 && Math.abs(c.x - camPos.x) < 96 && Math.abs(c.z - camPos.z) < 96) water.push(e.water);
        }
      R.refresh([...fixedMirror, this.farTile, this.farTrunk, this.farCrown, this.farCone], solids, water, camPos);
    }
    R.update(camPos);
    if (R.active) R.setEnv(sm, camPos);
  }

  applyGeo(mesh, geo, name, material) {
    if (!geo) {
      mesh?.dispose();
      return null;
    }
    if (!mesh) {
      mesh = new Mesh(name, this.scene);
      mesh.material = material;
      mesh.isPickable = false;
      mesh.checkCollisions = false;
      if (material === this.material) mesh.receiveShadows = !!this.receiveShadows;
    }
    const vd = new VertexData();
    vd.positions = geo.positions;
    vd.normals = geo.normals;
    vd.uvs = geo.uvs;
    vd.colors = geo.colors;
    vd.indices = geo.indices;
    vd.applyToMesh(mesh, false);
    mesh.freezeWorldMatrix();
    return mesh;
  }

  /** Chunks rund um den Spieler sofort aufbauen (z. B. beim Spielstart), der Rest folgt über mehrere Frames */
  buildAllNow(playerPos) {
    this.updateView(playerPos);
    const pcx = playerPos.x / CS,
      pcy = playerPos.y / CS,
      pcz = playerPos.z / CS;
    for (const k of [...this.dirty]) {
      const [cx, cy, cz] = keyToChunk(k);
      if ((cx + 0.5 - pcx) ** 2 + (cz + 0.5 - pcz) ** 2 > 9 || Math.abs(cy + 0.5 - pcy) > 2.5) continue;
      this.rebuild(k, cx, cy, cz);
      this.dirty.delete(k);
      this.urgent.delete(k);
      this.bump(k); // evtl. laufende Worker-Jobs für diesen Chunk sind damit überholt
    }
  }

  dispose() {
    this._off?.();
    this.stopWorkers();
    this.ready = [];
    for (const k of [...this.meshes.keys()]) this.disposeEntry(k);
    this.material.dispose();
    this.glassMat.dispose();
    this.reflection?.dispose();
    this.waterMat.dispose();
    this.waterTex.dispose();
    this.lavaMat.dispose();
    this.farTile?.dispose();
    this.farMat?.dispose();
    this.farTrunk?.dispose();
    this.farCrown?.dispose();
    this.farCone?.dispose();
    this.farTreeMat?.dispose();
  }
}
