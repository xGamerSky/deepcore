/**
 * Basis im Block-Stil (Minecraft-Optik): die Stationen (Verkauf, Shop, Lager), Tor und Laternen
 * aus Bauplänen (Blueprints.js) sowie flache Blockwolken. Seit 0.6.13 steht die Basis in der
 * Voxel-Welt (Gelände, Bäume und Tiere kommen von dort); Schutzzone siehe BaseZone.js.
 *
 * Alle Deko-Blöcke liegen in einer VoxelBatch -> wenige zusammengefasste Meshes,
 * Kollision exakt pro Block über isSolid().
 */
import { MeshBuilder, StandardMaterial, Color3, DynamicTexture, Texture, Mesh } from '../core/babylon.js';
import { GameConfig } from '../core/GameConfig.js';
import { createDecorAtlas, DECOR_ID } from './DecorBlocks.js';
import { VoxelBatch } from './VoxelModel.js';
import { placeBlueprint, validateBlueprint, blueprintSize } from './Blueprints.js';
import { generateForest, treeRng } from './Trees.js';
import { BiomeMap } from './Biomes.js';
import { CUSTOM_BLUEPRINTS } from './CustomBlueprints.js';
import { pickBlueprint, GATE_POS, LAMP_POSTS } from './BaseZone.js';
import { hash3, seedFrom } from './Noise.js';

export class Environment {
  constructor(scene, seed = 'deepcore', planet = 'terra') {
    this.scene = scene;
    /** Welten-Seed: bestimmt Wald, Büsche und Felsen (gleich auf allen Rechnern) */
    this.seed = planet === 'terra' ? seed : `${seed}:${planet}`;
    this.planet = planet;
    /** Biome aus dem Seed (Temperatur × Feuchtigkeit) */
    this.biomes = new BiomeMap(seed, 260, planet);
    /** Zusätzliche Box-Kollider (aktuell keine; Deko kollidiert pro Block) */
    this.colliders = [];
    this.nodes = [];
    this.clouds = [];
    this.batch = new VoxelBatch();
    this.signs = [];
    /** Grundflächen der Stationsgebäude: { sell|shop|storage: {x0,z0,x1,z1} } */
    this.stationRects = {};

    this.buildGround();
    this.buildStations();
    this.buildDecorMeshes();
    this.buildSigns();
    this.buildClouds();
  }

  /** Abstand (m) von einem Punkt zur Grundfläche einer Station (0 = drinnen) */
  stationDist(key, x, z) {
    const r = this.stationRects[key];
    if (!r) return Infinity;
    const dx = Math.max(r.x0 - x, 0, x - r.x1),
      dz = Math.max(r.z0 - z, 0, z - r.z1);
    return Math.hypot(dx, dz);
  }

  /** Biom an einer Position (für HUD & Generierung) */
  biomeAt(x, z) {
    return this.biomes.at(x, z);
  }

  /** Kollision mit Deko-Blöcken (Gebäude, Bäume) */
  isSolid(x, y, z) {
    return this.batch.isSolid(x, y, z);
  }

  add(n) {
    this.nodes.push(n);
    n.isPickable = false;
    return n;
  }

  // ------------------------------------------------------------------ Boden

  /**
   * Boden: seit 0.6.13 ist auch die Basis Teil der Voxel-Welt (flaches Gras, Kiesplatz aus dem Generator).
   * Hier entsteht nichts mehr – die frühere Bodenplatte hinter der Weltkante gibt es nicht mehr.
   */
  buildGround() {}

  /** Früher: Deko-Bereich hinter der Welt. Seit 0.6.13 leer (die Voxel-Welt hat eigene Bäume und Tiere) */
  natureBounds() {
    return { x0: 0, x1: -1, z0: 0, z1: -1 };
  }

  // ------------------------------------------------------------------ Gebäude

  buildStations() {
    const st = GameConfig.stations;
    /** Eigener Plan (CustomBlueprints.js), falls gültig – sonst Standard */
    const pick = (name) => {
      const custom = CUSTOM_BLUEPRINTS?.[name];
      if (custom) {
        const errors = validateBlueprint(custom);
        if (errors.length) console.warn(`[blueprint] Eigener Plan "${name}" ungültig, nutze Standard:`, errors);
      }
      return pickBlueprint(name);
    };
    const put = (name, ox, oz) => this.signs.push(...placeBlueprint(this.batch, pick(name), ox, oz));
    /** Gebäude um einen Mittelpunkt zentrieren */
    const putCentered = (name, cx, cz, station) => {
      const { w: bw, d: bd } = blueprintSize(pick(name));
      const ox = cx - Math.floor(bw / 2),
        oz = cz - Math.floor(bd / 2);
      put(name, ox, oz);
      // Grundfläche merken: [E] funktioniert im ganzen Gebäude und kurz davor
      this.stationRects[station] = { x0: ox, z0: oz, x1: ox + bw, z1: oz + bd };
    };
    putCentered('sellStall', st.sell.x, st.sell.z, 'sell');
    putCentered('shop', st.shop.x, st.shop.z, 'shop');
    putCentered('storage', st.storage.x, st.storage.z, 'storage');
    put('gate', ...GATE_POS);
    for (const [x, z] of LAMP_POSTS) put('lampPost', x, z);
  }

  // ------------------------------------------------------------------ Natur

  /** Bereiche ohne Deko-Natur: seit 0.6.13 überall (alles ist Voxel-Welt) */
  natureBlocked() {
    return true;
  }

  /** Deko-Natur hinter der Welt – seit 0.6.13 nicht mehr gebaut (bleibt für eigene Erweiterungen) */
  buildNature() {
    const R = treeRng(seedFrom('nature:' + this.seed));
    const blocked = (x, z, pad = 0) => this.natureBlocked(x, z, pad);

    // Bäume: Arten & Dichte aus Klimazonen des Seeds (wie Biome in Minecraft)
    const NB = this.natureBounds();
    this.forest = generateForest(this.batch, this.seed, this.biomes, { blocked: (x, z, pad) => blocked(x, z, pad), bounds: NB });
    const rx = () => Math.floor(NB.x0 + R() * (NB.x1 - NB.x0)),
      rz = () => Math.floor(NB.z0 + R() * (NB.z1 - NB.z0));
    // Anzahl an die Fläche anpassen (Referenz: 260 Büsche auf 260 × 260 m)
    const areaF = ((NB.x1 - NB.x0) * (NB.z1 - NB.z0)) / (260 * 260);
    const used = this.forest.positions.map(([x, z]) => [x, z, 2]);
    const free = (x, z, r) => used.every(([ux, uz, ur]) => Math.hypot(ux - x, uz - z) > r + ur);

    // Büsche
    for (let i = 0; i < 260 * areaF; i++) {
      const x = rx(),
        z = rz();
      if (blocked(x, z) || !free(x, z, 1)) continue;
      const leaf = DECOR_ID[this.biomes.at(x, z).bush];
      if (!leaf) continue; // z. B. Wüste, Schnee: keine Büsche
      this.batch.setIfEmpty(x, 0, z, leaf);
      if (R() < 0.5) this.batch.setIfEmpty(x + 1, 0, z, leaf);
      if (R() < 0.3) this.batch.setIfEmpty(x, 1, z, leaf);
    }
    // Felsen
    for (let i = 0; i < 140 * areaF; i++) {
      const x = rx(),
        z = rz();
      if (blocked(x, z) || !free(x, z, 2)) continue;
      if (R() > this.biomes.at(x, z).rocks) continue;
      const n = 2 + Math.floor(R() * 5);
      for (let j = 0; j < n; j++) {
        const dx = Math.floor(R() * 3) - 1,
          dz = Math.floor(R() * 3) - 1,
          dy = j > 3 ? 1 : 0;
        this.batch.setIfEmpty(x + dx, dy, z + dz, R() < 0.4 ? DECOR_ID.mossy : DECOR_ID.cobble);
      }
      used.push([x, z, 1.5]);
    }
  }

  buildDecorMeshes() {
    const s = this.scene;
    const atlas = createDecorAtlas(s);
    const m = new StandardMaterial('decorMat', s);
    m.diffuseTexture = atlas.texture;
    m.specularColor = Color3.Black();
    m.freeze();
    const gm = new StandardMaterial('decorGlowMat', s);
    // Ohne Beleuchtung: Ausgabe = Emissive × Textur × Vertexfarbe -> volle Helligkeit
    gm.diffuseTexture = atlas.texture;
    gm.emissiveColor = Color3.White();
    gm.disableLighting = true;
    gm.freeze();
    this.materials = [m, gm];
    this.textures = [atlas.texture];
    for (const mesh of this.batch.build(s, atlas.tiles, m, gm, 32)) this.add(mesh);
  }

  /** Schilder: Text im Pixel-Look auf den dunklen Brettern */
  buildSigns() {
    const s = this.scene;
    const PX = 24; // Texturpixel pro Block
    for (const sign of this.signs) {
      if (this.planet !== 'terra') sign.text = sign.text.replace('TERRA-01', this.planet.toUpperCase() + '-01');
      const W = sign.w * PX,
        H = sign.h * PX;
      const tex = new DynamicTexture('signTex_' + sign.text, { width: W, height: H }, s, false, Texture.NEAREST_SAMPLINGMODE);
      tex.hasAlpha = true;
      const ctx = tex.getContext();
      ctx.clearRect(0, 0, W, H);
      let size = Math.floor(H * 0.62);
      ctx.font = `bold ${size}px "Courier New", monospace`;
      while (ctx.measureText(sign.text).width > W - 6 && size > 6) {
        size--;
        ctx.font = `bold ${size}px "Courier New", monospace`;
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#2a1a0c';
      ctx.fillText(sign.text, W / 2 + 1, H / 2 + 2);
      ctx.fillStyle = '#ffe7a8';
      ctx.fillText(sign.text, W / 2, H / 2 + 1);
      tex.update();
      const mat = new StandardMaterial('signMat_' + sign.text, s);
      mat.diffuseTexture = tex;
      mat.emissiveTexture = tex;
      mat.emissiveColor = new Color3(0.35, 0.35, 0.35);
      mat.useAlphaFromDiffuseTexture = true;
      mat.specularColor = Color3.Black();
      this.materials.push(mat);
      const sides = sign.side === 'both' ? ['front', 'back'] : [sign.side || 'front'];
      for (const side of sides) {
        const p = MeshBuilder.CreatePlane('sign', { width: sign.w, height: sign.h }, s);
        p.material = mat;
        const cx = sign.wx + sign.w / 2,
          cy = sign.wy + sign.h / 2;
        // Vorderseite: Betrachter steht bei kleinerem z und blickt nach +z
        if (side === 'front') p.position.set(cx, cy, sign.wz - 0.02);
        else {
          p.position.set(cx, cy, sign.wz + 1.02);
          p.rotation.y = Math.PI;
        }
        p.freezeWorldMatrix();
        this.add(p);
      }
    }
  }

  /** Flache, blockige Wolken in großer Höhe */
  buildClouds() {
    const s = this.scene;
    const m = new StandardMaterial('cloudMat', s);
    m.diffuseColor = Color3.White();
    m.emissiveColor = new Color3(0.85, 0.87, 0.9);
    m.specularColor = Color3.Black();
    m.alpha = 0.88;
    m.fogEnabled = false;
    this.materials.push(m);
    const CELL = 12;
    const boxes = [];
    for (let gx = -30; gx < 30; gx++)
      for (let gz = -30; gz < 30; gz++) {
        const n = hash3(Math.floor(gx / 3), 0, Math.floor(gz / 3), 31) * 0.6 + hash3(gx, 1, gz, 31) * 0.4;
        if (n < 0.7) continue;
        const b = MeshBuilder.CreateBox('cloud', { width: CELL, height: 4, depth: CELL }, s);
        b.position.set(gx * CELL, 90, gz * CELL);
        boxes.push(b);
      }
    if (boxes.length) {
      const merged = Mesh.MergeMeshes(boxes, true, true);
      merged.material = m;
      merged.isPickable = false;
      this.cloudMesh = merged;
      this.nodes.push(merged);
      // 720-m-Wolkenfeld kachelweise um den Spieler wiederholen (die Welt ist viele Kilometer groß)
      this.cloudTiles = [merged];
      for (let i = 0; i < 8; i++) {
        const inst = merged.createInstance('cloudTile' + i);
        inst.isPickable = false;
        this.cloudTiles.push(inst);
        this.nodes.push(inst);
      }
      this.cloudDrift = 0;
    }
  }

  update(dt, pos) {
    if (!this.cloudMesh) return;
    const P = 720;
    this.cloudDrift = (this.cloudDrift + dt * 1.2) % P;
    const px = pos ? Math.round((pos.x - this.cloudDrift) / P) * P : 0,
      pz = pos ? Math.round(pos.z / P) * P : 0;
    let i = 0;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const t = this.cloudTiles[i++];
        t.position.set(px + a * P + this.cloudDrift, 0, pz + b * P);
      }
  }

  dispose() {
    for (const n of this.nodes) n.dispose();
    for (const m of this.materials || []) m.dispose();
    for (const t of this.textures || []) t.dispose();
  }
}
