/**
 * Deterministischer Terrain-Generator.
 *
 * Koordinaten: 1 Block = 1 m. Die Grundoberfläche liegt bei y = -1 (oberster Block),
 * der Spieler steht auf y = 0. Tiefe in Metern: depth = -1 - y.
 * Hügel erhöhen die Oberfläche lokal um bis zu 2 Blöcke.
 *
 * Die Generierung hängt nur vom Seed ab – abgebaute Blöcke werden separat als
 * Änderungen (World.mods) gespeichert und übertragen.
 *
 * Seit 0.6 reicht die Welt weit über das alte Grundstück hinaus: Die Oberfläche folgt den
 * Biomen (Gras in Biomfarbe, Schnee, Sand) und dort wachsen echte Bäume aus Holz- und Laubblöcken.
 * Welten von vor 0.6 (meta.gen < 2) behalten auf dem alten Grundstück ihr bisheriges Gelände.
 */
import { noise2, noise3, fbm2, seedFrom, hash3 } from './Noise.js';
import { B, BLOCK_BY_KEY, TERRA_LAYERS, TREE_BLOCKS } from './BlockRegistry.js';
import { GameConfig } from '../core/GameConfig.js';
import { planetByKey } from '../progression/PlanetManager.js';
import { BiomeMap } from './Biomes.js';
import { growTree, pickFrom, treeRng } from './Trees.js';
import { DECOR_ID } from './DecorIds.js';

const CS = GameConfig.chunkSize;
/** Baum-Raster (m) und größte seitliche Ausdehnung einer Krone */
const TREE_CELL = 5;
const TREE_REACH = 7;
/** Deko-ID (Baum-Baukasten) -> Terrain-Block-ID */
const DECOR_TO_BLOCK = new Uint8Array(256);
for (const [id, , , decor] of TREE_BLOCKS) DECOR_TO_BLOCK[DECOR_ID[decor]] = id;
/** Block-ID -> ist Laub (alles andere aus TREE_BLOCKS ist tragend: Holz, Kaktus) */
const IS_LEAF = new Uint8Array(256);
for (const [id, , , , type] of TREE_BLOCKS) if (type === 'leaves') IS_LEAF[id] = 1;
/** Nachbarn über Fläche oder Kante (Laub, das nur mit einer Ecke hängt, wirkt lose) */
const N18 = [];
for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) if ((dx || dy || dz) && Math.abs(dx) + Math.abs(dy) + Math.abs(dz) <= 2) N18.push([dx, dy, dz]);
/** Biom -> Oberflächenblock (nur Terra) */
const SURFACE = { snowy_plains: 'snow', snowy_taiga: 'snow', desert: 'sand', palm_coast: 'sand' };

export class TerrainGenerator {
  /**
   * @param {{legacy?: boolean}} opt  legacy = Welt von vor 0.6: altes Grundstück ohne Bäume/Biome
   */
  constructor(seed, planetKey = 'terra', opt = {}) {
    const planet = (this.planet = planetByKey(planetKey));
    this.terra = planet.key === 'terra';
    this.legacy = !!opt.legacy;
    this.biomes = new BiomeMap(seed, 0, planet.key);
    this.treeSeed = seedFrom('trees:' + seed + ':' + planet.key);
    /** zwischengespeicherte Bäume: Zellschlüssel -> [x,y,z,id, …] */
    this.treeCache = new Map();
    this.surfIds = new Map();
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
    /** alte Weltkante (bis 0.6.12): davor bleibt das Gelände wie bisher, dahinter liegt die Basis */
    this.baseZ = w.baseZ;
    this.coreDepth = w.coreDepth;
    this.plot = w.plot;
    // Ein Quietscheentchen pro Welt – versteckt in einer kleinen Grotte (Position aus dem Seed, im alten Grundstück)
    const h = (k) => hash3(k, 17, 4, this.seed ^ 0x5eed);
    const P = this.plot;
    this.duck = {
      x: P.minX + 24 + Math.floor(h(1) * (P.maxX - P.minX - 48)),
      z: P.minZ + 24 + Math.floor(h(2) * (P.maxZ - P.minZ - 48)),
      y: -1 - (22 + Math.floor(h(3) * 26)),
    };
  }

  /** Liegt (x,z) im alten Grundstück einer Welt von vor 0.6? Dort bleibt das alte Gelände. */
  legacyAt(x, z) {
    const P = this.plot;
    return this.legacy && x >= P.minX && x <= P.maxX && z >= P.minZ && z <= P.maxZ;
  }

  /**
   * Abstand zum Rand des alten Grundstücks (nur alte Welten, sonst groß) – innen wie außen,
   * damit das flache alte Grundstück sanft ins neue Gelände übergeht.
   */
  plotEdge(x, z) {
    if (!this.legacy) return 99;
    const P = this.plot;
    if (this.legacyAt(x, z)) return Math.min(x - P.minX, P.maxX - x, z - P.minZ, P.maxZ - z);
    return Math.max(P.minX - x, x - P.maxX, P.minZ - z, z - P.maxZ) - 1;
  }

  /**
   * Abstand zum flachen Streifen an der alten Weltkante (z = baseZ / baseZ+1). Vor der Kante
   * bleibt das Gelände dadurch exakt wie bis 0.6.12, dahinter steigt es sanft an.
   */
  bandEdge(z) {
    return z <= this.baseZ ? this.baseZ - z : z - this.baseZ - 1;
  }

  /** Basis-Gelände (Stationen, Platz, Umfeld): flach, ohne Teiche, Höhleneingänge und Bäume */
  baseArea(x, z) {
    return x > -44 && x < 43 && z > this.baseZ && z < 76;
  }

  /** Abstand (Blöcke) einer Spalte außerhalb des Basis-Geländes (0 = drinnen) */
  baseEdge(x, z) {
    const dx = Math.max(-43 - x, 0, x - 42),
      dz = Math.max(this.baseZ + 1 - z, 0, z - 75);
    return Math.max(dx, dz);
  }

  /** Kiesplatz vor den Stationen und Weg zum Tor */
  plazaAt(x, z) {
    return (x >= -15 && x < 15 && z >= 36 && z < 54) || (x >= -2 && x <= 2 && z > this.baseZ && z < 36);
  }

  /** Oberflächenblöcke einer Spalte: [oben, darunter, Fleck] nach Biom */
  surfaceAt(x, z) {
    if (this.plazaAt(x, z)) return [B.GRAVEL, B.DIRT, B.GRAVEL];
    if (!this.terra || this.legacyAt(x, z)) return null;
    const biome = this.biomes.at(x, z);
    let ids = this.surfIds.get(biome.id);
    if (!ids) {
      const s = SURFACE[biome.id];
      const grass = BLOCK_BY_KEY['grass_' + biome.id] || BLOCK_BY_KEY.grass;
      ids = s === 'sand' ? [B.SAND, B.SAND, B.SAND] : s === 'snow' ? [B.SNOW, B.DIRT, B.SNOW] : [grass.id, B.DIRT, B.SAND];
      this.surfIds.set(biome.id, ids);
    }
    return ids;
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
    if (depth < 12 && this.baseArea(x, z)) return false; // Basis nicht unterhöhlen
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
    const edge = Math.min(x - this.minX, this.maxX - x, z - this.minZ, this.maxZ - z, this.bandEdge(z), this.plotEdge(x, z), this.baseEdge(x, z) + 4);
    if (edge < 8) return 0;
    if (Math.abs(x) < 16 && z > 6 && z < 90) return 0;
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
    const edge = Math.min(x - this.minX, this.maxX - x, z - this.minZ, this.maxZ - z, this.bandEdge(z), this.plotEdge(x, z), this.baseEdge(x, z) + 3);
    if (edge < 4) return -1; // zum Rand hin flach (Anschluss an die Umgebung)
    const n = fbm2(x / 15, z / 15, this.seed + 1);
    let h = Math.floor((n - 0.36) * 10); // 0..2
    if (h < 0) h = 0;
    if (h > 2) h = 2;
    if (edge < 6) h = Math.min(h, edge - 4);
    return -1 + h;
  }

  isSandPatch(x, z) {
    if (this.baseArea(x, z)) return false;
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
    if (y > top - 3 && depth < 4) {
      const bs = this.surfaceAt(x, z);
      if (y === top) return bs ? (sand ? bs[2] : bs[0]) : sand ? this.surf.patch : this.surf.top;
      return bs ? (sand ? bs[2] : bs[1]) : sand ? this.surf.patch : this.surf.sub;
    }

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
    if (oy + CS > 0 && oy < 32) this.addTrees(data, ox, oy, oz);
    return data;
  }

  // ------------------------------------------------------------------ Bäume

  /** Keine Bäume: altes Grundstück alter Welten, Start-Grundstück, Weltrand */
  noTreeAt(x, z) {
    if (this.legacyAt(x, z)) return true;
    if (x > -44 && x < 43 && z > -44 && z < 80) return true; // Start-Grundstück (−32…31) mit Rand und die Basis dahinter
    return Math.min(x - this.minX, this.maxX - x, z - this.minZ, this.maxZ - z, this.bandEdge(z)) < 4;
  }

  /** Baum-Kandidat einer Rasterzelle (ohne Rücksicht auf Nachbarn) oder null */
  treeCandidate(cx, cz) {
    const s = this.treeSeed;
    const x = cx * TREE_CELL + Math.floor(hash3(cx, 1, cz, s) * TREE_CELL);
    const z = cz * TREE_CELL + Math.floor(hash3(cx, 2, cz, s) * TREE_CELL);
    if (!this.inBounds(x, z) || this.noTreeAt(x, z)) return null;
    const biome = this.biomes.at(x, z);
    // Dichte schwankt innerhalb des Bioms leicht (Lichtungen, dichtere Stellen)
    const density = biome.density * (0.55 + 0.9 * fbm2(x / 30, z / 30, s + 303));
    if (hash3(cx, 3, cz, s) >= density) return null;
    const sp = pickFrom(biome.trees, hash3(cx, 4, cz, s));
    // Große Bäume nur, wenn ihre Krone komplett im selben Biom steht
    if (sp.r >= 4) for (const [dx, dz] of [[-4, -4], [4, 4], [-4, 4], [4, -4]]) if (this.biomes.at(x + dx, z + dz) !== biome) return null;
    if (this.pondDepth(x, z)) return null;
    const top = this.surfaceTop(x, z);
    // nicht über einem Höhleneingang
    if (this.caveAt(x, top, z, -1 - top)) return null;
    return { x, z, sp, top, snow: !!biome.snow, prio: hash3(cx, 6, cz, s), rs: (hash3(cx, 5, cz, s) * 4294967296) >>> 0 };
  }

  /** Baum einer Zelle, falls er nicht mit einem Nachbarn höherer Priorität kollidiert */
  treeAt(cx, cz) {
    const c = this.treeCandidate(cx, cz);
    if (!c) return null;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        if (!i && !j) continue;
        const o = this.treeCandidate(cx + i, cz + j);
        if (!o || o.prio > c.prio) continue;
        const d2 = (o.x - c.x) ** 2 + (o.z - c.z) ** 2;
        if (d2 <= (o.sp.r + c.sp.r) ** 2 * 0.9) return null;
      }
    return c;
  }

  /** Blöcke eines Baums als flache Liste [x,y,z,id, …] (zwischengespeichert) */
  treeBlocks(cx, cz) {
    const k = cx * 100000 + cz;
    let list = this.treeCache.get(k);
    if (list) return list;
    list = [];
    const c = this.treeAt(cx, cz);
    if (c) {
      const map = new Map();
      const key = (x, y, z) => x + ',' + y + ',' + z;
      const b = {
        set: (x, y, z, id) => id && map.set(key(x, y, z), id),
        setIfEmpty: (x, y, z, id) => {
          const kk = key(x, y, z);
          if (!map.has(kk)) map.set(kk, id);
        },
        get: (x, y, z) => map.get(key(x, y, z)) || 0,
      };
      growTree(b, c.sp.id, c.x, c.z, treeRng(c.rs), c.snow);
      const y0 = c.top + 1;
      const blocks = new Map();
      for (const [kk, id] of map) {
        const bid = DECOR_TO_BLOCK[id];
        if (bid) blocks.set(kk, bid);
      }
      // Laub, das nicht (über Fläche/Kante) mit dem Holz verbunden ist, weglassen – keine schwebenden Einzelblöcke
      const keep = new Set();
      const stack = [];
      for (const [kk, bid] of blocks)
        if (!IS_LEAF[bid]) {
          keep.add(kk);
          stack.push(kk);
        }
      while (stack.length) {
        const [x, y, z] = stack.pop().split(',').map(Number);
        for (const [dx, dy, dz] of N18) {
          const nk = x + dx + ',' + (y + dy) + ',' + (z + dz);
          if (!keep.has(nk) && blocks.has(nk) && IS_LEAF[blocks.get(nk)]) {
            keep.add(nk);
            stack.push(nk);
          }
        }
      }
      for (const kk of keep) {
        const bid = blocks.get(kk);
        const [x, y, z] = kk.split(',').map(Number);
        list.push(x, y + y0, z, bid);
        // Wurzeln/Stelzen am Boden bis aufs Gelände verlängern, wenn es neben dem Stamm tiefer liegt
        if (y === 0 && !IS_LEAF[bid]) for (let yy = y0 - 1, t = this.surfaceTop(x, z); yy > t && yy >= y0 - 3; yy--) list.push(x, yy, z, bid);
      }
    }
    if (this.treeCache.size > 4000) this.treeCache.clear();
    this.treeCache.set(k, list);
    return list;
  }

  /** Bäume, die in diesen Chunk ragen, in die Rohdaten schreiben (nur in Luft) */
  addTrees(data, ox, oy, oz) {
    const c0x = Math.floor((ox - TREE_REACH) / TREE_CELL),
      c1x = Math.floor((ox + CS + TREE_REACH) / TREE_CELL),
      c0z = Math.floor((oz - TREE_REACH) / TREE_CELL),
      c1z = Math.floor((oz + CS + TREE_REACH) / TREE_CELL);
    for (let cz = c0z; cz <= c1z; cz++)
      for (let cx = c0x; cx <= c1x; cx++) {
        const list = this.treeBlocks(cx, cz);
        for (let i = 0; i < list.length; i += 4) {
          const lx = list[i] - ox,
            ly = list[i + 1] - oy,
            lz = list[i + 2] - oz;
          if (lx < 0 || ly < 0 || lz < 0 || lx >= CS || ly >= CS || lz >= CS) continue;
          if (!this.inBounds(list[i], list[i + 2])) continue;
          const idx = lx + lz * CS + ly * CS * CS;
          if (!data[idx]) data[idx] = list[i + 3];
        }
      }
  }
}
