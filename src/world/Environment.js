/**
 * Basis im Block-Stil (Minecraft-Optik): die Stationen (Verkauf, Shop, Lager), Tor und Laternen
 * aus Bauplänen (Blueprints.js) sowie flache Blockwolken. Seit 0.6.13 steht die Basis in der
 * Voxel-Welt (Gelände, Bäume und Tiere kommen von dort). Seit 0.7 sind die Gebäude versetzbar:
 * Standorte und Schutzzone siehe BaseZone.js, nach einem Umzug baut rebuildStations() neu.
 *
 * Jedes Gebäude liegt in einer eigenen VoxelBatch -> wenige zusammengefasste Meshes,
 * Kollision exakt pro Block über isSolid().
 */
import { MeshBuilder, StandardMaterial, Color3, Color4, DynamicTexture, Texture, Mesh } from '../core/babylon.js';
import { DECOR_ID } from './DecorIds.js';
import { blockTexture, decorTiles } from './TextureAtlas.js';
import { VoxelBatch } from './VoxelModel.js';
import { placeBlueprint } from './Blueprints.js';
import { generateForest, treeRng } from './Trees.js';
import { BiomeMap } from './Biomes.js';
import { pickBlueprint, stationRect, defaultBase, STATIONS, STATION_KEYS, GATE_POS, LAMP_POSTS } from './BaseZone.js';
import { hash3, seedFrom } from './Noise.js';

export class Environment {
  constructor(scene, seed = 'deepcore', planet = 'terra', base = defaultBase()) {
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
    /** Deko-Natur (seit 0.6.13 leer) */
    this.batch = new VoxelBatch();
    /** Je Gebäude: { batch, x0,x1,z0,z1 (exklusiv), y0,y1 } – für Kollision */
    this.buildings = [];
    /** Meshes, Materialien und Texturen der Gebäude (werden beim Umzug ersetzt) */
    this.stationNodes = [];
    this.stationMats = [];
    /** Grundflächen der stehenden Gebäude: { sell|shop|storage: {x0,z0,x1,z1,y0,h} } */
    this.stationRects = {};

    this.buildGround();
    this.buildMaterials();
    this.rebuildStations(base);
    this.buildClouds();
  }

  /** Abstand (m) von einem Punkt zur Grundfläche einer Station (0 = drinnen); Infinity: abgebaut oder andere Höhe */
  stationDist(key, x, z, y = null) {
    const r = this.stationRects[key];
    if (!r || (y !== null && (y < r.y0 - 1.5 || y > r.y0 + r.h + 4))) return Infinity;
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
    for (const b of this.buildings) if (x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1 && y >= b.y0 && y < b.y1 && b.batch.isSolid(x, y, z)) return true;
    return false;
  }

  /** Steht in dieser Spalte ein Gebäude? (Karte) */
  columnBuilt(x, z) {
    for (const b of this.buildings) if (x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1 && (b.batch.isSolid(x, b.y0 + 1, z) || b.batch.isSolid(x, b.y0 + 3, z))) return true;
    return false;
  }

  /** Nahe an einem Basis-Gebäude? */
  nearBase(x, z, dist = 14) {
    return STATION_KEYS.some((k) => this.stationDist(k, x, z) <= dist);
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

  /** Verkauf, Shop, Lager (und Tor/Laternen am ursprünglichen Platz) aus den Standorten neu aufbauen */
  rebuildStations(base) {
    for (const n of this.stationNodes) n.dispose();
    for (const m of this.stationMats) {
      m.diffuseTexture?.dispose();
      m.dispose();
    }
    this.stationNodes = [];
    this.stationMats = [];
    this.stationRects = {};
    this.buildings = [];
    const build = (batch, signs) => {
      const [m, gm] = this.materials;
      this.stationNodes.push(...batch.build(this.scene, this.decorTiles, m, gm, 32));
      this.buildSigns(signs);
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      batch.forEach((x, y, z) => {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1);
        z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
      });
      this.buildings.push({ batch, x0, x1, z0, z1, y0, y1 });
    };
    for (const k of STATION_KEYS) {
      const p = base[k];
      if (!p) continue;
      const batch = new VoxelBatch(p.y, [p.x, p.z]);
      const signs = placeBlueprint(batch, pickBlueprint(STATIONS[k].blueprint), p.x, p.z, p.y, p.r);
      build(batch, signs);
      // Grundfläche merken: [E] funktioniert im ganzen Gebäude und kurz davor
      this.stationRects[k] = stationRect(k, p);
    }
    if (base.gate) {
      const batch = new VoxelBatch();
      const signs = placeBlueprint(batch, pickBlueprint('gate'), ...GATE_POS);
      for (const [x, z] of LAMP_POSTS) placeBlueprint(batch, pickBlueprint('lampPost'), x, z);
      build(batch, signs);
    }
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

  /** Gemeinsame Materialien aller Deko-Blöcke (this.materials[0] = normal, [1] = leuchtend) */
  buildMaterials() {
    const s = this.scene;
    const atlas = blockTexture(s); // gehört der Szene, Gelände nutzt sie mit
    this.decorTiles = decorTiles();
    const m = new StandardMaterial('decorMat', s);
    m.diffuseTexture = atlas;
    m.specularColor = Color3.Black();
    m.freeze();
    const gm = new StandardMaterial('decorGlowMat', s);
    // Ohne Beleuchtung: Ausgabe = Emissive × Textur × Vertexfarbe -> volle Helligkeit
    gm.diffuseTexture = atlas;
    gm.emissiveColor = Color3.White();
    gm.disableLighting = true;
    gm.freeze();
    this.materials = [m, gm];
  }

  /** Schilder: Text im Pixel-Look auf den dunklen Brettern */
  buildSigns(signs) {
    const s = this.scene;
    const PX = 24; // Texturpixel pro Block
    for (const sign of signs) {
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
      this.stationMats.push(mat);
      for (const q of sign.planes) {
        const p = MeshBuilder.CreatePlane('sign', { width: sign.w, height: sign.h }, s);
        p.material = mat;
        p.isPickable = false;
        p.position.set(q.x, q.y, q.z);
        p.rotation.y = q.ry;
        p.freezeWorldMatrix();
        this.stationNodes.push(p);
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
        // dickere Wolken in der Mitte, Unterseite flach und dunkler, Oberseite heller
        const th = 3 + ((n - 0.7) / 0.3) * 6;
        const fc = (top, side, bot) => [side, side, side * 0.96, side * 0.96, top, bot].map((v) => new Color4(v, v, v, 1));
        const b = MeshBuilder.CreateBox('cloud', { width: CELL, height: th, depth: CELL, faceColors: fc(1, 0.9, 0.7) }, s);
        b.position.set(gx * CELL, 88 + th / 2, gz * CELL);
        boxes.push(b);
        if (n > 0.8 && hash3(gx, 2, gz, 31) > 0.35) {
          const w = CELL * (0.5 + hash3(gx, 3, gz, 31) * 0.3);
          const bh = 2 + hash3(gx, 4, gz, 31) * 3;
          const c = MeshBuilder.CreateBox('cloudTop', { width: w, height: bh, depth: w, faceColors: fc(1, 0.94, 0.85) }, s);
          c.position.set(gx * CELL + (hash3(gx, 5, gz, 31) - 0.5) * 3, 88 + th + bh / 2, gz * CELL + (hash3(gx, 6, gz, 31) - 0.5) * 3);
          boxes.push(c);
        }
      }
    if (boxes.length) {
      const merged = Mesh.MergeMeshes(boxes, true, true);
      merged.material = m;
      merged.isPickable = false;
      merged.hasVertexAlpha = false;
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
    for (const n of [...this.nodes, ...this.stationNodes]) n.dispose();
    for (const m of [...(this.materials || []), ...this.stationMats]) m.dispose();
    for (const t of [...(this.textures || []), ...this.stationMats.map((m) => m.diffuseTexture)]) t?.dispose();
  }
}
