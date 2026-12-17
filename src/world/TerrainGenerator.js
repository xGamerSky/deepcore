/**
 * Deterministischer Terrain-Generator.
 *
 * Koordinaten: 1 Block = 1 m. Die Grundoberfläche liegt bei y = -1 (oberster Block),
 * der Spieler steht auf y = 0. Tiefe in Metern: depth = -1 - y.
 * Hügel erhöhen die Oberfläche lokal um bis zu 2 Blöcke.
 *
 * Die Generierung hängt nur vom Seed ab – abgebaute Blöcke werden separat als
 * Änderungen (World.mods) gespeichert und übertragen.
 */
import { noise2, noise3, fbm2, seedFrom, hash3 } from './Noise.js';
import { B, BLOCK_BY_KEY, TERRA_LAYERS } from './BlockRegistry.js';
import { GameConfig } from '../core/GameConfig.js';
import { planetByKey } from '../progression/PlanetManager.js';

const CS = GameConfig.chunkSize;

export class TerrainGenerator {
  constructor(seed, planetKey = 'terra') {
    const planet = (this.planet = planetByKey(planetKey));
    // Jeder Planet hat ein eigenes Gelände (gleicher Welt-Seed, anderer Planeten-Seed)
    this.seed = seedFrom(planet.key === 'terra' ? seed : `${seed}:${planet.key}`);
    const S = planet.surface;
    const id = (k) => BLOCK_BY_KEY[k].id;
    this.surf = { top: id(S.top), sub: id(S.sub), patch: id(S.patch), pond: id(S.pond), lake: S.lake === 2 ? B.LAVA : B.WATER, fossils: planet.key === 'terra' };
    this.layers = (planet.layers || TERRA_LAYERS).map((l) => ({
      ...l,
      baseId: BLOCK_BY_KEY[l.base].id,
      altIds: (l.alt || []).map(([k, f]) => ({ id: BLOCK_BY_KEY[k].id, f })),
      oreIds: (l.ores || []).map(([k, thr]) => ({ id: BLOCK_BY_KEY[k].id, thr, seed: seedFrom(k) ^ this.seed })),
    }));
    const w = GameConfig.world;
    this.minX = w.minX;
    this.maxX = w.maxX;
    this.minZ = w.minZ;
    this.maxZ = w.maxZ;
    this.coreDepth = w.coreDepth;
    // Ein Quietscheentchen pro Welt – versteckt in einer kleinen Grotte (Position aus dem Seed)
    const h = (k) => hash3(k, 17, 4, this.seed ^ 0x5eed);
    this.duck = {
      x: this.minX + 24 + Math.floor(h(1) * (this.maxX - this.minX - 48)),
      z: this.minZ + 24 + Math.floor(h(2) * (this.maxZ - this.minZ - 48)),
      y: -1 - (22 + Math.floor(h(3) * 26)),
    };
  }

  /**
   * Höhlen wie in Minecraft – aus dem Seed, daher in jeder Welt anders:
   *  - "Spaghetti"-Tunnel: dort, wo zwei unabhängige 3D-Rauschfelder beide nahe 0,5 liegen
   *    (Schnittlinie zweier gewundener Flächen) -> lange, verzweigte Gänge
   *  - große Kammern ("Käsehöhlen") ab 25 m Tiefe
   *  - Regionen mit vielen bzw. kaum Höhlen; an wenigen Stellen reichen Gänge bis an die Oberfläche
   */
  caveAt(x, y, z, depth = -1 - y) {
    if (depth < 1 || depth > this.coreDepth - 12) return false;
    if (depth < 4) {
      if (noise2(x / 47, z / 47, this.seed + 506) < 0.8) return false; // Eingänge nur stellenweise
      // nicht direkt neben Teichen (das Wasser würde sonst ungestützt in den Gang laufen)
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.pondDepth(x + dx, z + dz)) return false;
    }
    const s = this.seed;
    const region = noise2(x / 150, z / 150, s + 501);
    const w = 0.018 + region * 0.034;
    const sx = x / 26,
      sy = y / 13,
      sz = z / 26;
    const a = noise3(sx, sy, sz, s + 502);
    if (Math.abs(a - 0.5) < w && Math.abs(noise3(sx, sy, sz, s + 503) - 0.5) < w) return true;
    // zweites, feineres Tunnelnetz in größerer Tiefe
    if (depth > 40) {
      const b = noise3(x / 15, y / 9, z / 15, s + 504);
      if (Math.abs(b - 0.5) < w * 0.7 && Math.abs(noise3(x / 15, y / 9, z / 15, s + 505) - 0.5) < w * 0.7) return true;
    }
    if (depth > 25) {
      const c = (noise3(x / 38, y / 20, z / 38, s + 507) * 2 + noise3(x / 13, y / 9, z / 13, s + 508)) / 3;
      if (c > 0.765 - region * 0.05) return true;
    }
    return false;
  }

  /**
   * Teiche an der Oberfläche: Tiefe 0 (kein Teich) bis 3. Wasseroberfläche liegt bei y = -1.
   * Rund um den Startbereich bleibt es trocken.
   */
  pondDepth(x, z) {
    if (!this.inBounds(x, z)) return 0;
    const edge = Math.min(x - this.minX, this.maxX - x, z - this.minZ, this.maxZ - z);
    if (edge < 8) return 0;
    if (Math.abs(x) < 16 && z > 6) return 0;
    const n = noise2(x / 26, z / 26, this.seed + 33);
    if (n < 0.76) return 0;
    return 1 + Math.min(2, Math.floor((n - 0.76) * 16));
  }

  /**
   * Unterirdische Seen (Wasser bis ~260 m) und Lavaseen (ab 290 m) wie Minecrafts Aquifere:
   * pro Region (40×40) und Tiefenband ein Pegel. Liefert für eine Höhlenzelle
   * 0 = trocken, 1 = Wasser, 2 = Lava, 3 = Boden unter dem See (bleibt fest).
   */
  poolAt(x, y, z, depth = -1 - y) {
    const rx = Math.floor(x / 40),
      rz = Math.floor(z / 40),
      s = this.seed;
    if (depth >= 12 && depth < 260) {
      const k = Math.floor((depth - 12) / 62);
      if (hash3(rx, k, rz, s ^ 0xa11) < 0.42) {
        const top = 12 + 62 * k + Math.floor(hash3(rx, k + 50, rz, s ^ 0xa12) * 36);
        const bottom = top + 3 + Math.floor(hash3(rx, k + 90, rz, s ^ 0xa13) * 8);
        if (depth >= top && depth <= bottom) return 1;
        if (depth === bottom + 1) return 3;
      }
      return 0;
    }
    if (depth >= 290) {
      const k = Math.floor((depth - 290) / 70);
      if (hash3(rx, k, rz, s ^ 0x1a5a) < Math.min(0.75, 0.45 + k * 0.02)) {
        const top = 290 + 70 * k + Math.floor(hash3(rx, k + 50, rz, s ^ 0x1a5b) * 40);
        const bottom = top + 2 + Math.floor(hash3(rx, k + 90, rz, s ^ 0x1a5c) * 7);
        if (depth >= top && depth <= bottom) return 2;
        if (depth === bottom + 1) return 3;
      }
    }
    return 0;
  }

  /** Flüssigkeit einer Höhlenzelle inkl. Barrieren an Regionsgrenzen (-1 = fest) */
  caveFluid(x, y, z, depth) {
    const own = this.poolAt(x, y, z, depth);
    if (own === 3) return -1;
    const mx = ((x % 40) + 40) % 40,
      mz = ((z % 40) + 40) % 40;
    if (mx === 0 || mx === 39 || mz === 0 || mz === 39) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (Math.floor((x + dx) / 40) === Math.floor(x / 40) && Math.floor((z + dz) / 40) === Math.floor(z / 40)) continue;
        const nb = this.poolAt(x + dx, y, z + dz, depth);
        if (nb === 3) continue;
        if (nb !== own) return -1; // unterschiedliche Pegel -> dünne Felswand (wie Minecraft-Aquifere)
      }
    }
    return own;
  }

  /** Grotte des Quietscheentchens? 0 = nein, 1 = Luft, 2 = Entchen */
  duckCell(x, y, z) {
    const d = this.duck;
    const dx = x - d.x,
      dy = y - d.y,
      dz = z - d.z;
    if (dx < -1 || dx > 1 || dz < -1 || dz > 1 || dy < 0 || dy > 2) return 0;
    return !dx && !dy && !dz ? 2 : 1;
  }

  inBounds(x, z) {
    return x >= this.minX && x <= this.maxX && z >= this.minZ && z <= this.maxZ;
  }

  isBorder(x, z) {
    return x === this.minX || x === this.maxX || z === this.minZ || z === this.maxZ;
  }

  /** Höhe des obersten festen Blocks einer Spalte */
  surfaceTop(x, z) {
    const edge = Math.min(x - this.minX, this.maxX - x, z - this.minZ, this.maxZ - z);
    if (edge < 4) return -1; // zum Rand hin flach (Anschluss an die Umgebung)
    const n = fbm2(x / 15, z / 15, this.seed + 1);
    let h = Math.floor((n - 0.36) * 10); // 0..2
    if (h < 0) h = 0;
    if (h > 2) h = 2;
    if (edge < 6) h = Math.min(h, edge - 4);
    return -1 + h;
  }

  isSandPatch(x, z) {
    return noise2(x / 9, z / 9, this.seed + 7) > 0.7;
  }

  /** Schicht mit leicht unregelmäßigen Grenzen */
  layerFor(x, y, z, depth) {
    const jitter = (noise2(x / 11, z / 11, this.seed + 3) - 0.5) * 8 + (noise3(x / 6, y / 6, z / 6, this.seed + 4) - 0.5) * 4;
    const d = depth + jitter;
    const L = this.layers;
    for (let i = 0; i < L.length; i++) if (d < L[i].to) return L[i];
    return L[L.length - 1];
  }

  blockAt(x, y, z, top = this.surfaceTop(x, z), sand = this.isSandPatch(x, z)) {
    if (this.isBorder(x, z)) return y <= -1 ? B.BORDER : 0;
    if (y > top) return 0;
    const depth = -1 - y;
    if (depth >= this.coreDepth) return B.BEDROCK;
    const duck = this.duckCell(x, y, z);
    if (duck) return duck === 2 ? B.DUCK : 0;
    // Teiche
    if (depth < 4) {
      const pd = this.pondDepth(x, z);
      if (pd) {
        if (y > -1) return 0;
        if (y >= -pd) return this.surf.pond;
        if (y === -pd - 1) return this.surf.sub;
      }
    }
    // Höhlen (oben nur an Eingängen); auf dem Höhlenboden liegen selten Schatztruhen
    let fluid = 0;
    if (depth >= 1 && this.caveAt(x, y, z, depth) && (fluid = depth >= 12 ? this.caveFluid(x, y, z, depth) : 0) !== -1) {
      if (fluid === 1) return this.surf.lake;
      if (fluid === 2) return B.LAVA;
      if (depth > 8 && hash3(x, y, z, this.seed ^ 0x7c5) < 0.0025 && !this.caveAt(x, y - 1, z, depth + 1) && this.caveAt(x, y + 1, z, depth - 1) && this.caveAt(x, y + 2, z, depth - 2)) return B.TREASURE;
      return 0;
    }
    if (y === top) return sand ? this.surf.patch : this.surf.top;
    if (y > top - 3 && depth < 4) return sand ? this.surf.patch : this.surf.sub;

    const layer = this.layerFor(x, y, z, depth);
    for (const ore of layer.oreIds) {
      if (noise3(x / 3.3, y / 3.3, z / 3.3, ore.seed) > ore.thr) return ore.id;
    }
    // Fossilien in Lehm & Kalkstein (selten)
    if (this.surf.fossils && depth > 9 && depth < 60 && hash3(x, y, z, this.seed ^ 0xf055) < 0.00035) return B.FOSSIL;
    for (const alt of layer.altIds) {
      if (noise3(x / 7, y / 7, z / 7, this.seed + 99) > 1 - alt.f * 0.75) return alt.id;
    }
    return layer.baseId;
  }

  /** Erzeugt die Rohdaten eines Chunks (Index = x + z*16 + y*256) */
  generateChunk(cx, cy, cz) {
    const data = new Uint8Array(CS * CS * CS);
    const ox = cx * CS,
      oy = cy * CS,
      oz = cz * CS;
    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        const x = ox + lx,
          z = oz + lz;
        if (!this.inBounds(x, z)) continue;
        const top = this.surfaceTop(x, z);
        if (oy > top && !this.isBorder(x, z)) continue; // komplett Luft
        const sand = this.isSandPatch(x, z);
        for (let ly = 0; ly < CS; ly++) {
          const id = this.blockAt(x, oy + ly, z, top, sand);
          if (id) data[lx + lz * CS + ly * CS * CS] = id;
        }
      }
    }
    return data;
  }
}
