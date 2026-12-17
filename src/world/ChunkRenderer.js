/**
 * Verwaltet die Chunk-Meshes:
 *  - lädt/entlädt Meshes abhängig von der Spielerposition: Sichtradius um den Spieler
 *    (Oberfläche weiter, unter Tage enger) und nur der relevante Tiefenbereich,
 *  - weiter entfernte Grundstücksflächen als günstige Bodenkacheln (ein Draw-Call, im Nebel),
 *  - baut nach Blockänderungen nur betroffene Chunks neu (inkl. Nachbarn an Rändern),
 *  - verteilt den Neuaufbau über mehrere Frames (Zeitbudget).
 */
import { Mesh, VertexData, StandardMaterial, Color3, MeshBuilder, Matrix } from '../core/babylon.js';
import { GameConfig } from '../core/GameConfig.js';
import { CS, chunkKey, keyToChunk, toChunk, toLocal } from './Chunk.js';
import { buildChunkGeometry } from './ChunkMesher.js';
import { createBlockAtlas, createTileTexture } from './TextureAtlas.js';

export class ChunkRenderer {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    const atlas = createBlockAtlas(scene);
    this.tiles = atlas.tiles;
    this.material = new StandardMaterial('chunkMat', scene);
    this.material.diffuseTexture = atlas.texture;
    this.material.specularColor = Color3.Black();
    this.material.backFaceCulling = true;
    this.material.maxSimultaneousLights = 8; // Sonne, Himmel, Stirnlampe + Fackel-/Lavalichter
    this.material.freeze();

    // Wasser: halbtransparent, beidseitig, Textur wandert langsam (Strömung)
    const wm = new StandardMaterial('waterMat', scene);
    wm.diffuseTexture = createTileTexture(scene, 'waterTex', 'water', '#2f6fd6', null, 7);
    wm.alpha = 0.72;
    wm.backFaceCulling = false;
    wm.twoSidedLighting = true;
    wm.specularColor = new Color3(0.25, 0.3, 0.35);
    wm.emissiveColor = new Color3(0.05, 0.1, 0.18);
    wm.maxSimultaneousLights = 8;
    this.waterMat = wm;
    // Lava: selbstleuchtend
    const lm = new StandardMaterial('lavaMat', scene);
    lm.emissiveTexture = createTileTexture(scene, 'lavaTex', 'lava', '#ff6a00', null, 9);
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
    /** Chunks, die (neu) gebaut werden müssen */
    this.dirty = new Set();
    /** Chunks im aktuellen Sichtbereich */
    this.wanted = new Set();
    this.center = '';

    const w = GameConfig.world;
    this.cxMin = toChunk(w.minX);
    this.cxMax = toChunk(w.maxX);
    this.czMin = toChunk(w.minZ);
    this.czMax = toChunk(w.maxZ);

    this._off = world.on('change', (x, y, z) => this.onBlockChange(x, y, z));
    this.buildFarTiles();
  }

  /** Bodenkacheln (16×16 m) für Grundstücksbereiche außerhalb der Sichtweite */
  buildFarTiles() {
    const tile = MeshBuilder.CreateGround('farTile', { width: CS, height: CS }, this.scene);
    const m = new StandardMaterial('farTileMat', this.scene);
    m.diffuseTexture = createTileTexture(this.scene, 'farTileTex', 'grass', '#6db644', null, 1);
    m.diffuseTexture.uScale = CS;
    m.diffuseTexture.vScale = CS;
    m.specularColor = Color3.Black();
    tile.material = m;
    tile.isPickable = false;
    tile.position.y = -0.03;
    tile.alwaysSelectAsActiveMesh = true;
    this.farTile = tile;
    this.farMat = m;
  }

  /** Kacheln für alle Spalten, deren Oberfläche gerade nicht als Mesh geladen ist */
  updateFarTiles(pcx, pcz, R) {
    const mats = [];
    for (let cx = this.cxMin; cx <= this.cxMax; cx++)
      for (let cz = this.czMin; cz <= this.czMax; cz++) {
        if ((cx - pcx) ** 2 + (cz - pcz) ** 2 <= R * R) continue;
        mats.push(Matrix.Translation(cx * CS + CS / 2, 0, cz * CS + CS / 2));
      }
    const buf = new Float32Array(mats.length * 16);
    mats.forEach((mm, i) => mm.copyToArray(buf, i * 16));
    this.farTile.thinInstanceSetBuffer('matrix', buf, 16, true);
    this.farTile.isVisible = mats.length > 0;
  }

  onBlockChange(x, y, z) {
    const cx = toChunk(x),
      cy = toChunk(y),
      cz = toChunk(z);
    this.markDirty(cx, cy, cz);
    // Nachbarchunks bei Randblöcken (Flächen + AO)
    const lx = toLocal(x),
      ly = toLocal(y),
      lz = toLocal(z);
    if (lx === 0) this.markDirty(cx - 1, cy, cz);
    if (lx === CS - 1) this.markDirty(cx + 1, cy, cz);
    if (ly === 0) this.markDirty(cx, cy - 1, cz);
    if (ly === CS - 1) this.markDirty(cx, cy + 1, cz);
    if (lz === 0) this.markDirty(cx, cy, cz - 1);
    if (lz === CS - 1) this.markDirty(cx, cy, cz + 1);
  }

  markDirty(cx, cy, cz) {
    const k = chunkKey(cx, cy, cz);
    if (this.wanted.has(k)) this.dirty.add(k);
  }

  /** Sichtbereich anhand der Spielerposition bestimmen (nur neu, wenn der Spieler den Chunk wechselt) */
  updateView(playerPos) {
    const pcx = toChunk(Math.floor(playerPos.x)),
      pcy = toChunk(Math.floor(playerPos.y)),
      pcz = toChunk(Math.floor(playerPos.z));
    const center = `${pcx},${pcy},${pcz}`;
    if (center === this.center) return;
    this.center = center;
    const R = GameConfig.render;
    const cyLo = Math.min(-1, pcy - R.chunksBelow);
    const cyHi = Math.max(0, pcy + R.chunksAbove);
    // an der Oberfläche weiter sehen; unter Tage reicht ein kleiner Radius (Nebel, Dunkelheit)
    const surfR = pcy >= -2 ? R.surfaceRadius : R.deepRadius + 1;
    const next = new Set();
    for (let cy = cyLo; cy <= cyHi; cy++) {
      // Oberflächen-Chunks (cy 0/-1) immer; tiefe Chunks nur nahe dem Spieler
      if (cy < -1 && (cy < pcy - R.chunksBelow || cy > pcy + R.chunksAbove)) continue;
      const rad = cy >= -1 ? surfR : R.deepRadius;
      for (let cx = Math.max(this.cxMin, pcx - rad); cx <= Math.min(this.cxMax, pcx + rad); cx++)
        for (let cz = Math.max(this.czMin, pcz - rad); cz <= Math.min(this.czMax, pcz + rad); cz++) {
          if ((cx - pcx) ** 2 + (cz - pcz) ** 2 > rad * rad) continue;
          next.add(chunkKey(cx, cy, cz));
        }
    }
    this.updateFarTiles(pcx, pcz, surfR);
    // Speicher: weit entfernte, ungeänderte Chunk-Rohdaten verwerfen (werden bei Bedarf neu erzeugt)
    this.world.evictFar?.(pcx, pcy, pcz, Math.max(R.surfaceRadius, R.deepRadius) + 4);
    // Entladen
    for (const k of this.wanted) {
      if (!next.has(k)) {
        this.disposeEntry(k);
        this.dirty.delete(k);
      }
    }
    // Laden
    for (const k of next) if (!this.meshes.has(k)) this.dirty.add(k);
    this.wanted = next;
  }

  disposeEntry(k) {
    const e = this.meshes.get(k);
    if (!e) return;
    e.solid?.dispose();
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
    const wt = this.waterMat.diffuseTexture;
    wt.uOffset = Math.sin(this.fluidT * 0.35) * 0.12;
    wt.vOffset = this.fluidT * 0.18;
    const lt = this.lavaMat.emissiveTexture;
    lt.uOffset = this.fluidT * 0.03;
    lt.vOffset = Math.sin(this.fluidT * 0.2) * 0.2;
    lt.level = 0.9 + Math.sin(this.fluidT * 2.1) * 0.08;
    if (!this.dirty.size) return;
    const t0 = performance.now();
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
      this.rebuild(it.k, it.cx, it.cy, it.cz);
      this.dirty.delete(it.k);
      if (!force && performance.now() - t0 > GameConfig.render.meshBudgetMs) break;
    }
  }

  rebuild(k, cx, cy, cz) {
    const geo = buildChunkGeometry(this.world, cx, cy, cz, this.tiles);
    if (!geo) {
      this.disposeEntry(k);
      return;
    }
    let e = this.meshes.get(k);
    if (!e) this.meshes.set(k, (e = { solid: null, water: null, lava: null }));
    e.solid = this.applyGeo(e.solid, geo.solid, `chunk_${cx}_${cy}_${cz}`, this.material);
    e.water = this.applyGeo(e.water, geo.water, `water_${cx}_${cy}_${cz}`, this.waterMat);
    e.lava = this.applyGeo(e.lava, geo.lava, `lava_${cx}_${cy}_${cz}`, this.lavaMat);
    if (geo.lavaLights.length) this.lavaLights.set(k, geo.lavaLights);
    else this.lavaLights.delete(k);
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
    }
  }

  dispose() {
    this._off?.();
    for (const k of [...this.meshes.keys()]) this.disposeEntry(k);
    this.material.dispose();
    this.waterMat.dispose();
    this.lavaMat.dispose();
    this.farTile?.dispose();
    this.farMat?.dispose();
  }
}
