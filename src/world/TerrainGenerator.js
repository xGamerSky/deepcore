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
 *
 * Seit 0.9 (meta.gen >= 3, nur neue Welten) hat die Landschaft Relief: Hügel, Gebirge bis ~90 m
 * mit Fels und Schneegipfeln sowie Canyons mit Stufenwänden, in denen die Gesteinsschichten zu sehen sind.
 * "depth" bleibt die Tiefe unter der Grundoberfläche (y = -1); Berge liegen darüber (depth < 0).
 */
import { Places } from './Places.js';
import { Abyss } from './Abyss.js';
import { Deep } from './deep/Deep.js';
import { Sites, hasSites } from './Sites.js';
import { AdventureSites } from '../adventure/world/AdventureSites.js';
import { noise2, noise3, fbm2, seedFrom, hash3 } from './Noise.js';
import { B, BLOCKS, MAX_BLOCK_IDS, BLOCK_BY_KEY, TERRA_LAYERS, TREE_BLOCKS } from './BlockRegistry.js';
import { GameConfig } from '../core/GameConfig.js';
import { planetByKey } from '../progression/PlanetManager.js';
import { BiomeMap, GEN5 } from './Biomes.js';
import { growTree, pickFrom, treeRng } from './Trees.js';
import { DECOR_ID } from './DecorIds.js';
import { COAT_BASE, HP_GROWTH } from '../progression/Coatings.js';

const CS = GameConfig.chunkSize;
/** Böden der Biome auf anderen Planeten (zusätzlich zu den Schichten) */
const PLANET_GROUND = ['ash', 'scoria', 'basalt', 'obsidian', 'sulfur', 'snow', 'ice', 'permafrost', 'scree', 'xenosoil', 'voidstone', 'mycel', 'rimmoss', 'rimearth', 'cupmoss', 'stillmoss', 'bellmoss', 'starmoss'];
/** Baum-Raster (m) und größte seitliche Ausdehnung einer Krone */
const TREE_CELL = 5;
const TREE_REACH = 7;
/** Biome mit Flecken im Boden (gen 6): Sand in der Ebene, Schwefel, Wiesen im Geröll, Sandstein */
const PATCHY = new Set(['plains', 'sulfur_flats', 'alpine', 'badlands']);
/** Richtungen für den Abstand der Bäume zur Biomgrenze (gen 6) */
const BORDER_CHECK = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
/** Deko-ID (Baum-Baukasten) -> Terrain-Block-ID */
const DECOR_TO_BLOCK = new Uint16Array(256);
for (const [id, , , decor] of TREE_BLOCKS) DECOR_TO_BLOCK[DECOR_ID[decor]] = id;
/** Block-ID -> ist Laub (alles andere aus TREE_BLOCKS ist tragend: Holz, Kaktus) */
const IS_LEAF = new Uint8Array(MAX_BLOCK_IDS);
for (const [id, , , , type] of TREE_BLOCKS) if (type === 'leaves') IS_LEAF[id] = 1;
/** Block-ID -> ist Erz */
const IS_ORE = new Uint8Array(MAX_BLOCK_IDS);
for (const b of Object.values(BLOCK_BY_KEY)) if (b.type === 'ore') IS_ORE[b.id] = 1;
/** Nachbarn über Fläche oder Kante (Laub, das nur mit einer Ecke hängt, wirkt lose) */
const N18 = [];
for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) if ((dx || dy || dz) && Math.abs(dx) + Math.abs(dy) + Math.abs(dz) <= 2) N18.push([dx, dy, dz]);
/** Biom -> Oberflächenblock (nur Terra) */
const SURFACE = { snowy_plains: 'snow', snowy_taiga: 'snow', desert: 'sand', palm_coast: 'sand' };
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const band = (v, a, b) => smooth((v - a) / (b - a));
/** Relief (gen 3): ab dieser Höhe Fels statt Wiese, Schnee, keine Bäume */
const ROCK_LINE = 30;
const SNOW_LINE = 58;
const TREE_LINE = 44;
/** Tafelland (gen 3): Gesteinsbänder in Hängen und Canyonwänden (von oben nach unten, wiederholt) */
const STRATA = ['sandstone', 'sandstone', 'clay', 'sandstone', 'limestone', 'clay', 'clay', 'sandstone', 'sandstone', 'sandstone', 'gravel', 'clay', 'sandstone', 'limestone'].map((k) => BLOCK_BY_KEY[k].id);
/** Bodenpflanzen ab gen 5: Schlüssel -> Block-ID */
const PLANT_ID = (k) => BLOCK_BY_KEY[k].id;
const pickKey = (mix, roll) => {
  let t = 0;
  for (const [, w] of mix) t += w;
  let r = roll * t;
  for (const [k, w] of mix) if ((r -= w) < 0) return k;
  return mix[mix.length - 1][0];
};
/** Blumenwiese: bunte Blütenbüsche */
const FLOWERS = ['leaves_cherry', 'leaves_jacaranda', 'leaves_aspen', 'leaves_maple'].map((k) => BLOCK_BY_KEY[k].id);

export class TerrainGenerator {
  /**
   * @param {{legacy?: boolean}} opt  legacy = Welt von vor 0.6: altes Grundstück ohne Bäume/Biome
   */
  constructor(seed, planetKey = 'terra', opt = {}) {
    const planet = (this.planet = planetByKey(planetKey));
    this.terra = planet.key === 'terra';
    this.legacy = !!opt.legacy;
    /** Gelände-Generation (meta.gen): 1 = vor 0.6, 2 = offene Welt, 3 = mit Relief */
    this.genVersion = opt.gen || (this.legacy ? 1 : 2);
    this.relief = this.genVersion >= 3;
    /** gen 5: viermal größere Biome, neue Bäume und Bodenpflanzen */
    this.gen5 = this.genVersion >= 5;
    /** gen 6: klar getrennte Biome (Baumarten und Pflanzen stehen direkt am Biom) */
    this.gen6 = this.genVersion >= 6;
    this._trees5 = new Map();
    /** Spalten-Höhenbereich je Chunk-Spalte: "cx,cz" -> [min, max] */
    this.colRanges = new Map();
    this.biomes = new BiomeMap(seed, 0, planet.key, this.genVersion, this.relief ? (x, z) => this.reliefFactors(x, z) : null);
    this.treeSeed = seedFrom('trees:' + seed + ':' + planet.key);
    /** zwischengespeicherte Bäume: Zellschlüssel -> [x,y,z,id, …] */
    this.treeCache = new Map();
    this.surfIds = new Map();
    // Jeder Planet hat ein eigenes Gelände (gleicher Welt-Seed, anderer Planeten-Seed)
    this.seed = seedFrom(planet.key === 'terra' ? seed : `${seed}:${planet.key}`);
    const S = planet.surface;
    const id = (k) => BLOCK_BY_KEY[k].id;
    this.surf = { top: id(S.top), sub: id(S.sub), patch: id(S.patch), pond: id(S.pond), lake: S.lake === 2 ? B.LAVA : B.WATER, fossils: planet.key === 'terra' };
    const prep = (l) => ({
      ...l,
      baseId: BLOCK_BY_KEY[l.base].id,
      altIds: (l.alt || []).map(([k, f]) => ({ id: BLOCK_BY_KEY[k].id, f })),
      ids: new Set([l.base, ...(l.alt || []).map((a) => a[0]), ...(l.ores || []).map((o) => o[0])].map((k) => BLOCK_BY_KEY[k].id)),
      oreIds: (l.ores || []).map(([k, thr]) => ({ id: BLOCK_BY_KEY[k].id, thr, seed: seedFrom(k) ^ this.seed })),
    });
    // Welten vor 0.10 (gen < 4) behalten bis 3.000 m ihre Schichten, darunter geht es neu weiter
    const layers = (this.genVersion < 4 && planet.legacyLayers) || planet.layers || TERRA_LAYERS;
    this.layers = layers.map(prep);
    // Natürliche Blöcke anderer Planeten: auch an der Oberfläche mindestens so hart wie die erste Schicht
    this.baseHard = layers[0].hard;
    this.naturalIds = new Set(this.layers.flatMap((l) => [...l.ids]));
    if (!this.terra) for (const k of [S.top, S.sub, S.patch, 'sand', 'gravel', ...PLANET_GROUND]) this.naturalIds.add(id(k));
    // Gestein der Berge: erste Felsschicht des Planeten mit etwas Kohle bzw. ihrem ersten Erz (selten)
    const rock = layers.find((l) => l.from >= 50) || layers[Math.min(2, layers.length - 1)];
    this.mountainLayer = prep({ ...rock, name: 'Gebirge', alt: this.terra ? [['granite', 0.35], ['limestone', 0.25]] : [], ores: (rock.ores || []).slice(0, 1).map(([k, t]) => [k, Math.min(0.97, t + 0.11)]) });
    this.snowCaps = planet.key === 'terra' || planet.key === 'glacius';
    const w = GameConfig.world;
    this.minX = w.minX;
    this.maxX = w.maxX;
    this.minZ = w.minZ;
    this.maxZ = w.maxZ;
    /** gen 10: Die Welt geht überall weiter; ältere hatten bei 12 bzw. 24 km einen Rand */
    this.oldRim = this.genVersion < 10 ? w.oldRim : null;
    /** alte Weltkante (bis 0.6.12): davor bleibt das Gelände wie bisher, dahinter liegt die Basis */
    this.baseZ = w.baseZ;
    this.coreDepth = planet.coreDepth || w.coreDepth;
    this.plot = w.plot;
    // Ein Quietscheentchen pro Welt – versteckt in einer kleinen Grotte (Position aus dem Seed, im alten Grundstück)
    const h = (k) => hash3(k, 17, 4, this.seed ^ 0x5eed);
    const P = this.plot;
    this.duck = {
      x: P.minX + 24 + Math.floor(h(1) * (P.maxX - P.minX - 48)),
      z: P.minZ + 24 + Math.floor(h(2) * (P.maxZ - P.minZ - 48)),
      y: -1 - (22 + Math.floor(h(3) * 26)),
    };
    /** gen 7: verlassene Minen, Kristallhöhlen, Ruinen */
    this.places = this.genVersion >= 7 ? new Places(this, !!opt.adventure) : null;
    /** Vorago: der offene Schacht bis zum Kern */
    this.abyss = planet.key === 'vorago' ? new Abyss(this) : null;
    /** Höhlen und Orte in der Tiefe, nur im Bergbau; opt.deep = ab welcher Tiefe (ältere Welten: unter der tiefsten Grabung) */
    this.deep = !opt.adventure && opt.deep !== undefined && this.genVersion >= 4 ? new Deep(this, opt.deep) : null;
    /** gen 8: Bauwerke und Spuren an der Oberfläche */
    this.sites = opt.adventure && this.terra ? new AdventureSites(this, opt.used, opt.known, opt.dug) : hasSites(planet.key, this.genVersion) ? new Sites(this) : null;
  }

  /**
   * Abstand zum Weltrand. In älteren Welten zählt auch ihr früherer Rand, von innen wie von außen: Davor bleibt das
   * Gelände genau, wie es war, dahinter steigt es sanft wieder an.
   */
  rim(x, z) {
    const far = Math.min(x - this.minX, this.maxX - x, z - this.minZ, this.maxZ - z),
      R = this.oldRim;
    if (!R) return far;
    const d = Math.min(x - R.minX, R.maxX - x, z - R.minZ, R.maxZ - z);
    return Math.min(far, d >= 0 ? d : -1 - d);
  }

  /** Liegt (x, z) jenseits des früheren Weltrands? (nur ältere Welten) */
  beyond(x, z) {
    const R = this.oldRim;
    return !!R && (x < R.minX || x > R.maxX || z < R.minZ || z > R.maxZ);
  }

  /**
   * Orte: Eine Rasterzelle (Ecke x0, z0), durch die der frühere Rand läuft, sucht ihren Platz weiter nur davor.
   * Sonst rückten Dörfer und Burgen bestehender Welten an eine andere Stelle.
   */
  strays(x, z, x0, z0, cell) {
    return this.beyond(x, z) && !this.beyond(Math.max(x0, Math.min(x0 + cell - 1, 0)), Math.max(z0, Math.min(z0 + cell - 1, 0)));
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
    if (!this.legacy) return 1e9;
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
    if (this.legacyAt(x, z)) return null;
    if (!this.terra && !this.relief) return null;
    const biome = this.biomes.at(x, z);
    if (!this.terra && !biome.surface) return null;
    let ids = this.surfIds.get(biome.id);
    if (!ids) {
      const s = SURFACE[biome.id];
      if (this.relief && biome.surface) {
        ids = biome.surface.map((k) => BLOCK_BY_KEY[k].id);
        this.surfIds.set(biome.id, ids);
        return ids;
      }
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
    if (!this.inBounds(x, z) || this.abyss?.clears(x, z, 20)) return 0;
    const edge = Math.min(this.rim(x, z), this.bandEdge(z), this.plotEdge(x, z), this.baseEdge(x, z) + 4);
    if (edge < 8) return 0;
    if (Math.abs(x) < 16 && z > 6 && z < 90) return 0;
    const n = noise2(x / 26, z / 26, this.seed + 33);
    if (n < 0.76) return 0;
    // Relief: nur in Senken auf Grundhöhe (Ufer ringsum mindestens so hoch wie das Wasser)
    if (this.relief) for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.reliefAt(x + dx, z + dz)) return 0;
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
        // Relief: kein See, der an eine Canyonwand oder einen Canyonboden grenzen könnte
        if (this.relief && -1 - top > this.regionLow(rx, rz) - 10) return 0;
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

  /** Niedrigste Oberfläche einer See-Region (40×40) samt Rand – zwischengespeichert */
  regionLow(rx, rz) {
    const key = rx * 100003 + rz;
    this.lowCache ??= new Map();
    let v = this.lowCache.get(key);
    if (v !== undefined) return v;
    v = 1e9;
    for (let x = rx * 40 - 4; x <= rx * 40 + 44; x += 4) for (let z = rz * 40 - 4; z <= rz * 40 + 44; z += 4) v = Math.min(v, this.surfaceTop(x, z));
    if (this.lowCache.size > 20000) this.lowCache.clear();
    this.lowCache.set(key, v);
    return v;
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
    const edge = Math.min(this.rim(x, z), this.relief ? 1e9 : this.bandEdge(z), this.plotEdge(x, z), this.baseEdge(x, z) + 3);
    if (edge < 4) return -1; // zum Rand hin flach (Anschluss an die Umgebung)
    const n = fbm2(x / 15, z / 15, this.seed + 1);
    let h = Math.floor((n - 0.36) * 10); // 0..2
    if (h < 0) h = 0;
    if (h > 2) h = 2;
    if (edge < 6) h = Math.min(h, edge - 4);
    return -1 + h + (this.relief ? this.reliefAt(x, z, edge, h) : 0);
  }

  /**
   * Flüsse und Seen (gen 3): liefert ein wiederverwendetes Objekt
   * { wet: Wasserspalte, bed: Höhe des Grunds, shore: 1 = normales Gelände … 0 = flach auf Wasserhöhe,
   *   canyon: Faktor für Canyons (0 in der Nähe von Wasser), bank: Ufer (Sand) }.
   * Der Wasserspiegel liegt bei y = -1; Ufer liegen mindestens auf dieser Höhe, damit nichts ausläuft.
   */
  waterAt(x, z, edge = this.baseEdge(x, z) + 3) {
    const o = (this._w ??= {});
    o.wet = false;
    o.bed = 0;
    o.shore = 1;
    o.canyon = 1;
    o.bank = false;
    const k = smooth((edge - 76) / 220) * (this.abyss ? this.abyss.calm(x, z) : 1);
    if (k <= 0) return o;
    const s = this.seed;
    // Flüsse: gewundene Linien (Höhenlinie eines Rauschfelds) in etwa der Hälfte der Welt
    const R = band(fbm2(x / 900, z / 900, s + 31), 0.4, 0.52) * k;
    if (R > 0) {
      const wx = x + (noise2(x / 60, z / 60, s + 33) - 0.5) * 50,
        wz = z + (noise2(x / 60, z / 60, s + 34) - 0.5) * 50;
      const v = Math.abs(2 * noise2(wx / 380, wz / 380, s + 30) - 1);
      const half = 0.021 * Math.min(1, R * 2); // läuft zu den Enden hin schmal aus
      if (R > 0.2 && v < half) {
        o.wet = true;
        o.bed = -2 - Math.floor(2.99 * (1 - v / half) * Math.min(1, R * 2)); // 1–3 Blöcke tief
        return o;
      }
      o.shore = 1 - R + R * band(v, half + 0.012, 0.14); // Tal: zum Fluss hin flach
      // wo ein Flussbett liegt, endet jeder Canyon vor dem Ufer (sonst liefe der Fluss hinein)
      o.canyon = R > 0.15 ? band(v, 0.15, 0.26) : 1 - R + R * band(v, 0.15, 0.26);
      o.bank = R > 0.2 && v < half + 0.012;
    }
    // Seen: rundliche Becken, bis 5 Blöcke tief
    const nl = fbm2(x / 260, z / 260, s + 32) - (1 - k) * 0.4;
    if (nl > 0.6) {
      if (nl > 0.75) {
        o.wet = true;
        o.bed = -2 - Math.floor(4.99 * band(nl, 0.75, 0.81));
        return o;
      }
      o.shore = Math.min(o.shore, 1 - band(nl, 0.66, 0.745));
      o.canyon = Math.min(o.canyon, 1 - band(nl, 0.6, 0.68));
      if (nl > 0.735) o.bank = true;
    }
    return o;
  }

  /** Steht in dieser Spalte Wasser (Fluss/See, nur gen 3)? */
  wetAt(x, z) {
    return this.relief && this.waterAt(x, z).wet;
  }

  /**
   * Relief (gen 3) über der Grundhöhe: Hügel und Gebirge (+), Canyons (−), Flüsse und Seen.
   * Rund um die Basis steigt es erst nach und nach an, damit Spawn und Gebäude auf ebenem Land liegen.
   * h = kleine Grundhügel (0–2), die am Ufer ebenfalls verschwinden.
   */
  reliefAt(x, z, edge = this.baseEdge(x, z) + 3, h = 0) {
    const k = smooth((edge - 76) / 220) * (this.abyss ? this.abyss.calm(x, z) : 1); // Start-Grundstück und Basis bleiben eben
    if (k <= 0) return 0;
    const w = this.waterAt(x, z, edge);
    if (w.wet) return w.bed + 1 - h;
    const { shore, canyon } = w;
    const s = this.seed;
    // sanfte Hügel überall
    let up = band(fbm2(x / 70, z / 70, s + 20), 0.45, 0.85) * 12;
    // Gebirge: großräumige Regionen mit Graten (ridged noise)
    const M = band(fbm2(x / 520, z / 520, s + 21), 0.56, 0.7);
    if (M > 0) {
      const r1 = 1 - Math.abs(2 * noise2(x / 150, z / 150, s + 22) - 1);
      const r2 = 1 - Math.abs(2 * noise2(x / 55, z / 55, s + 23) - 1);
      const ridge = Math.pow(r1, 1.6) * 0.62 + r2 * r2 * 0.26 + noise2(x / 17, z / 17, s + 24) * 0.12;
      up += M * (14 + 82 * ridge * (0.5 + 0.5 * M));
    }
    // Canyons: gewundene Schluchten mit Stufenwänden (nicht im Gebirge, nicht am Wasser)
    let down = 0;
    const C = band(fbm2(x / 480, z / 480, s + 25), 0.54, 0.64) * (1 - M) * canyon;
    if (C > 0) {
      const wx = x + (noise2(x / 45, z / 45, s + 27) - 0.5) * 40,
        wz = z + (noise2(x / 45, z / 45, s + 28) - 0.5) * 40;
      const v = Math.abs(2 * noise2(wx / 170, wz / 170, s + 26) - 1);
      const prof = band(0.1 - v, 0, 0.06); // 0 am Rand, 1 in der Mitte
      down = Math.floor(C * prof * 7.99) * 4; // Stufen zu je 4 Blöcken, bis 28 tief
    }
    return Math.round(k * up * shore) - Math.round(k * down) - Math.round(h * (1 - shore));
  }

  /** Anteil Gebirge und Canyon-Region an einer Stelle (gen 3, für die Biome Hochgebirge und Tafelland) */
  reliefFactors(x, z) {
    const o = (this._rf ??= { mountain: 0, canyon: 0 });
    const k = smooth((this.baseEdge(x, z) + 3 - 76) / 220);
    if (k <= 0) {
      o.mountain = o.canyon = 0;
      return o;
    }
    const s = this.seed;
    const M = band(fbm2(x / 520, z / 520, s + 21), 0.56, 0.7);
    o.mountain = k * M;
    o.canyon = k * band(fbm2(x / 480, z / 480, s + 25), 0.5, 0.6) * (1 - M);
    return o;
  }

  /** Höchster/niedrigster Oberflächenblock einer Chunk-Spalte (zwischengespeichert) */
  columnRange(cx, cz) {
    const key = cx * 65536 + cz;
    let r = this.colRanges.get(key);
    if (r) return r;
    let lo = 1e9,
      hi = -1e9;
    if (!this.relief) (lo = -1), (hi = 1);
    else
      for (let lz = 0; lz < CS; lz++)
        for (let lx = 0; lx < CS; lx++) {
          const t = this.surfaceTop(cx * CS + lx, cz * CS + lz);
          if (t < lo) lo = t;
          if (t > hi) hi = t;
        }
    r = [lo, hi];
    if (this.colRanges.size > 20000) this.colRanges.clear();
    this.colRanges.set(key, r);
    return r;
  }

  /** Größter Höhenunterschied zu einem Nachbarn (ab 3 = Steilhang) */
  slopeAt(x, z, top = this.surfaceTop(x, z)) {
    let m = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) m = Math.max(m, Math.abs(this.surfaceTop(x + dx, z + dz) - top));
    return m;
  }

  isSandPatch(x, z) {
    if (this.baseArea(x, z)) return false;
    if (noise2(x / 9, z / 9, this.seed + 7) <= 0.7) return false;
    // gen 6: Flecken nur dort, wo sie nicht wie ein Stück des Nachbarbioms aussehen
    return !this.gen6 || PATCHY.has(this.biomes.at(x, z).id);
  }

  /**
   * Härtestufe eines Blocks an seinem Ort: Gestein und Erze zählen so viel wie ihre Schicht, egal um
   * welches Material es geht. Fremde Blöcke (gebaut, Holz, Kisten …) behalten ihre eigene Stufe.
   */
  hardnessAt(x, y, z, id) {
    const b = BLOCKS[id];
    if (!b || !this.naturalIds.has(id)) return b?.tier || 0;
    const depth = -1 - y;
    if (depth >= 0) {
      const l = this.layerFor(x, y, z, depth);
      if (l.ids.has(id)) return l.hard;
    }
    return this.terra ? b.tier : this.baseHard;
  }

  /** Haltbarkeit (HP) eines Blocks an seinem Ort: ab Härte 16 wächst sie mit jeder Schicht */
  hpAt(x, y, z, id) {
    const b = BLOCKS[id];
    const hard = this.terra ? 0 : this.hardnessAt(x, y, z, id);
    if (hard <= COAT_BASE + 1) return b.hp;
    return Math.max(b.hp, 9000 * Math.pow(HP_GROWTH, hard - COAT_BASE - 1) * (b.type === 'ore' ? 1.08 : 1));
  }

  /** Schicht mit leicht unregelmäßigen Grenzen */
  layerFor(x, y, z, depth) {
    const jitter = (noise2(x / 11, z / 11, this.seed + 3) - 0.5) * 8 + (noise3(x / 6, y / 6, z / 6, this.seed + 4) - 0.5) * 4;
    const d = depth + jitter;
    const L = this.layers;
    for (let i = 0; i < L.length; i++) if (d < L[i].to) return L[i];
    return L[L.length - 1];
  }

  /**
   * Oberste drei Blöcke im Relief: Schnee auf Gipfeln, Fels an Steilhängen und im Hochgebirge,
   * sonst Boden des Bioms. -1 = Gestein darunter (normale Schichten).
   */
  reliefSurface(x, y, z, top, sand, slope) {
    if (slope === null) slope = this.slopeAt(x, z, top);
    if (slope >= 3) return -1; // Felswand
    // Schnee auf ebenen Absätzen, ganz oben überall; Stufen dazwischen bleiben Fels
    const line = SNOW_LINE + Math.floor((noise2(x / 23, z / 23, this.seed + 40) - 0.5) * 12);
    if (this.snowCaps && top >= line && (slope === 0 || top >= line + 16)) return y === top ? B.SNOW : -1;
    if (this.snowCaps && top >= line) return -1;
    if (top >= ROCK_LINE + Math.floor(noise2(x / 13, z / 13, this.seed + 41) * 8)) {
      if (y < top) return -1;
      return noise2(x / 5, z / 5, this.seed + 42) > 0.62 ? B.GRAVEL : -1;
    }
    if (top <= 0 && this.waterAt(x, z).bank) return y >= top - 1 ? B.SAND : this.surf.sub;
    const bs = this.surfaceAt(x, z);
    if (y === top) return bs ? (sand ? bs[2] : bs[0]) : sand ? this.surf.patch : this.surf.top;
    // Erz als Fleck (Schwefelfelder) liegt nur obenauf
    return bs ? (sand && !IS_ORE[bs[2]] ? bs[2] : bs[1]) : sand ? this.surf.patch : this.surf.sub;
  }

  blockAt(x, y, z, top = this.surfaceTop(x, z), sand = this.isSandPatch(x, z), slope = null, wet = this.relief && top < -1 && this.wetAt(x, z), nearWet = wet) {
    if (this.isBorder(x, z)) return y <= -1 ? B.BORDER : 0;
    if (y > top) return wet && y <= -1 ? this.surf.lake : 0;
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
    const deepWet = depth >= 12;
    if (depth >= 1 && !(nearWet && depth < 12) && this.caveAt(x, y, z, depth) && (fluid = deepWet ? this.caveFluid(x, y, z, depth) : 0) !== -1) {
      if (fluid === 1) return this.surf.lake;
      if (fluid === 2) return B.LAVA;
      if (depth > 8 && hash3(x, y, z, this.seed ^ 0x7c5) < 0.0025 && !this.caveAt(x, y - 1, z, depth + 1) && this.caveAt(x, y + 1, z, depth - 1) && this.caveAt(x, y + 2, z, depth - 2)) return B.TREASURE;
      return 0;
    }
    if (this.relief && y > top - 3 && (top !== -1 || depth < 4)) {
      const id = wet ? (y === top && noise2(x / 6, z / 6, this.seed + 43) > 0.55 ? B.GRAVEL : B.SAND) : this.reliefSurface(x, y, z, top, sand, slope);
      if (id >= 0) return id;
    } else if (y > top - 3 && depth < 4) {
      const bs = this.surfaceAt(x, z);
      if (y === top) return bs ? (sand ? bs[2] : bs[0]) : sand ? this.surf.patch : this.surf.top;
      return bs ? (sand ? bs[2] : bs[1]) : sand ? this.surf.patch : this.surf.sub;
    }

    const layer = this.relief && depth < 0 ? this.mountainLayer : this.layerFor(x, y, z, depth);
    for (const ore of layer.oreIds) {
      if (noise3(x / 3.3, y / 3.3, z / 3.3, ore.seed) > ore.thr) return ore.id;
    }
    // Magmakammern: Lavataschen im Gestein
    if (layer.lava && noise3(x / 9, y / 7, z / 9, this.seed + 77) > layer.lava) return B.LAVA;
    // Unterirdischer Ozean (Glacius): große Wassertaschen
    if (layer.water && noise3(x / 14, y / 8, z / 14, this.seed + 78) > layer.water) return B.WATER;
    // Fossilien in Lehm & Kalkstein (selten)
    if (this.surf.fossils && depth > 9 && depth < 60 && hash3(x, y, z, this.seed ^ 0xf055) < 0.00035) return B.FOSSIL;
    // Tafelland: farbige Gesteinsbänder statt der oberen Schichten (Erze bleiben)
    if (this.relief && depth < 34 && this.terra && this.biomes.at(x, z).strata) {
      const j = y + 400 + Math.floor((noise2(x / 60, z / 60, this.seed + 44) - 0.5) * 6);
      return STRATA[j % STRATA.length];
    }
    for (const alt of layer.altIds) {
      if (noise3(x / 7, y / 7, z / 7, this.seed + 99) > 1 - alt.f * 0.75) return alt.id;
    }
    return layer.baseId;
  }

  /** Erzeugt die Rohdaten eines Chunks (Index = x + z*16 + y*256) */
  generateChunk(cx, cy, cz) {
    const data = new Uint16Array(CS * CS * CS);
    const ox = cx * CS,
      oy = cy * CS,
      oz = cz * CS;
    if (this.abyss?.hollow(ox, oy, oz)) {
      this.abyss.apply(data, ox, oy, oz);
      return data;
    }
    // Höhen der Spalten (mit Rand für die Hangneigung)
    const W = CS + 2,
      tops = new Int32Array(W * W),
      wets = new Uint8Array(W * W);
    let lo = 1e9,
      hi = -1e9;
    for (let lz = -1; lz <= CS; lz++)
      for (let lx = -1; lx <= CS; lx++) {
        const t = this.surfaceTop(ox + lx, oz + lz);
        tops[lx + 1 + (lz + 1) * W] = t;
        if (this.relief && t < -1 && this.wetAt(ox + lx, oz + lz)) wets[lx + 1 + (lz + 1) * W] = 1;
        if (t < lo) lo = t;
        if (t > hi) hi = t;
      }
    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        const x = ox + lx,
          z = oz + lz;
        if (!this.inBounds(x, z)) continue;
        const i = lx + 1 + (lz + 1) * W;
        const top = tops[i];
        const wet = wets[i] === 1;
        // neben Fluss/See keine Höhlen unter dem Wasserspiegel (das Wasser liefe hinein)
        const nearWet = wet || wets[i + 1] === 1 || wets[i - 1] === 1 || wets[i + W] === 1 || wets[i - W] === 1;
        if (oy > top && !(wet && oy <= -1) && !this.isBorder(x, z)) continue; // komplett Luft
        const sand = this.isSandPatch(x, z);
        const slope = Math.max(Math.abs(tops[i + 1] - top), Math.abs(tops[i - 1] - top), Math.abs(tops[i + W] - top), Math.abs(tops[i - W] - top));
        for (let ly = 0; ly < CS; ly++) {
          const id = this.blockAt(x, oy + ly, z, top, sand, slope, wet, nearWet);
          if (id) data[lx + lz * CS + ly * CS * CS] = id;
        }
      }
    }
    // Bäume (Kronen aus Nachbarspalten können höher reichen)
    if (oy + CS > Math.min(0, lo - 4) && oy < Math.max(32, hi + 48)) this.addTrees(data, ox, oy, oz);
    if (this.relief && oy + CS > lo && oy <= hi + 2) this.addPlants(data, ox, oy, oz, tops, wets);
    this.places?.apply(data, ox, oy, oz);
    this.abyss?.apply(data, ox, oy, oz);
    this.deep?.apply(data, ox, oy, oz);
    this.sites?.apply(data, ox, oy, oz);
    return data;
  }

  /**
   * Büsche und Blumen (gen 3): einzelne Laubblöcke auf dem Boden, nach Biom.
   * Jede Spalte entscheidet nur aus dem Seed – so setzen benachbarte Chunks dieselben Pflanzen.
   */
  plantAt(x, z, top, slope) {
    if (top < -1 || top >= ROCK_LINE || slope > 1 || this.noTreeAt(x, z)) return null;
    const biome = this.biomes.at(x, z);
    const s = this.treeSeed;
    const roll = hash3(x, 11, z, s);
    let id = 0;
    if (biome.flowers) {
      const rate = biome.flowers * (0.2 + 1.6 * fbm2(x / 18, z / 18, s + 404));
      if (roll < rate) id = FLOWERS[Math.floor(hash3(x, 12, z, s) * FLOWERS.length)];
    }
    if (!id && biome.bush && roll > 0.994) id = BLOCK_BY_KEY[biome.bush].id;
    // gen 5: Gras, Farne, Blumen, Pilze je Biom; Schilf an Ufern
    let small = false;
    if (this.gen5 && !id) {
      const e = biome.flora || GEN5[biome.id];
      const r2 = hash3(x, 16, z, s);
      if (e?.plants && r2 < e.plants * 1.7 && r2 < e.plants * (0.3 + 1.4 * fbm2(x / 24, z / 24, s + 505))) id = PLANT_ID(pickKey(e.mix, hash3(x, 15, z, s)));
      if (e && !biome.snow && hash3(x, 14, z, s) < 0.3 && this.waterAt(x, z).bank && !this.pondDepth(x, z)) return { id: PLANT_ID('reed'), h: 1 };
      small = !!id;
    }
    if (!id || this.pondDepth(x, z) || this.waterAt(x, z).bank) return null;
    return { id, h: !small && !biome.flowers && hash3(x, 13, z, s) < 0.35 ? 2 : 1 };
  }

  addPlants(data, ox, oy, oz, tops, wets) {
    const W = CS + 2;
    for (let lz = 0; lz < CS; lz++)
      for (let lx = 0; lx < CS; lx++) {
        const i = lx + 1 + (lz + 1) * W;
        if (wets[i]) continue;
        const top = tops[i];
        if (top + 1 >= oy + CS || top + 2 < oy) continue;
        const slope = Math.max(Math.abs(tops[i + 1] - top), Math.abs(tops[i - 1] - top), Math.abs(tops[i + W] - top), Math.abs(tops[i - W] - top));
        const p = this.plantAt(ox + lx, oz + lz, top, slope);
        if (!p) continue;
        // nur auf festem, natürlichem Boden (nicht auf Baumkronen oder über Höhleneingängen)
        for (let k = 1; k <= p.h; k++) {
          const ly = top + k - oy;
          if (ly < 0 || ly >= CS) continue;
          const idx = lx + lz * CS + ly * CS * CS;
          if (!data[idx]) data[idx] = p.id;
        }
      }
  }

  // ------------------------------------------------------------------ Bäume

  /** Keine Bäume: altes Grundstück alter Welten, Start-Grundstück, Weltrand */
  noTreeAt(x, z) {
    if (this.places?.clears(x, z) || this.sites?.clears(x, z) || this.abyss?.clears(x, z)) return true;
    if (this.legacyAt(x, z)) return true;
    if (x > -44 && x < 43 && z > -44 && z < 80) return true; // Start-Grundstück (−32…31) mit Rand und die Basis dahinter
    return Math.min(this.rim(x, z), this.bandEdge(z)) < 4;
  }

  /** Baumarten eines Bioms (ab gen 5 mit den neuen Arten) */
  treesOf(biome) {
    if (!this.gen5 || this.gen6) return biome.trees;
    let l = this._trees5.get(biome);
    if (!l) {
      const extra = GEN5[biome.id]?.trees;
      l = extra && biome.trees.length ? biome.trees.concat(extra) : biome.trees;
      this._trees5.set(biome, l);
    }
    return l;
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
    const sp = pickFrom(this.treesOf(biome), hash3(cx, 4, cz, s));
    // Große Bäume nur, wenn ihre Krone komplett im selben Biom steht
    // gen 6: das gilt für alle Bäume, damit keine Krone über die Biomgrenze ragt
    if (sp.r >= 4) for (const [dx, dz] of [[-4, -4], [4, 4], [-4, 4], [4, -4]]) if (this.biomes.at(x + dx, z + dz) !== biome) return null;
    if (this.gen6) for (const [dx, dz] of BORDER_CHECK) if (this.biomes.at(x + dx * (sp.r + 1), z + dz * (sp.r + 1)) !== biome) return null;
    if (this.pondDepth(x, z)) return null;
    const top = this.surfaceTop(x, z);
    // nicht über einem Höhleneingang
    if (this.caveAt(x, top, z, -1 - top)) return null;
    // Relief: keine Bäume über der Baumgrenze und an Steilhängen; weiter oben verschneit
    if (this.relief && (top >= TREE_LINE || top < -1 && this.wetAt(x, z) || this.waterAt(x, z).bank || this.slopeAt(x, z, top) >= 3)) return null;
    return { x, z, sp, top, snow: !!biome.snow || (this.relief && this.snowCaps && top >= SNOW_LINE - 12), prio: hash3(cx, 6, cz, s), rs: (hash3(cx, 5, cz, s) * 4294967296) >>> 0 };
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

  /**
   * Gewachsener Setzling: Baumart passend zum Biom, Stamm beginnt in (x, y, z).
   * Liefert [x,y,z,id, …]; der Host setzt davon nur, was in Luft fällt.
   */
  saplingTree(x, y, z, rand) {
    const biome = this.biomes.at(x, z);
    let sp = biome.trees?.length ? pickFrom(this.treesOf(biome), rand()) : null;
    if (!sp || sp.plant || sp.id === 'mushroom') sp = { id: 'oak' };
    const map = new Map();
    const key = (a, b, c) => a + ',' + b + ',' + c;
    const b = {
      set: (a, bb, c, id) => id && map.set(key(a, bb, c), id),
      setIfEmpty: (a, bb, c, id) => map.has(key(a, bb, c)) || map.set(key(a, bb, c), id),
      get: (a, bb, c) => map.get(key(a, bb, c)) || 0,
    };
    growTree(b, sp.id, x, z, rand, !!biome.snow);
    const out = [];
    for (const [kk, id] of map) {
      const bid = DECOR_TO_BLOCK[id];
      if (!bid) continue;
      const [a, bb, c] = kk.split(',').map(Number);
      out.push(a, bb + y, c, bid);
    }
    return out;
  }

  /** Blöcke eines Baums als flache Liste [x,y,z,id, …] (zwischengespeichert) */
  treeBlocks(cx, cz) {
    const k = cx * 1048576 + cz;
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
