/**
 * Chunk-Worker: erzeugt Gelände und berechnet Chunk-Geometrie abseits des Hauptthreads.
 * Eingang: { tiles, init:{seed, planet} } einmalig, danach
 *   { gen:true, k, cx, cy, cz }  -> { gen:true, k, data }
 *   { id, k, v, pad, ox, oy, oz } -> { id, k, v, geo, links }
 * Alle Arrays werden übertragen (transfer, keine Kopie).
 */
import { meshPad } from './ChunkMesher.js';
import { chunkLinks } from './ChunkVisibility.js';
import { TerrainGenerator } from './TerrainGenerator.js';

let tiles = null;
let gen = null;

self.onmessage = (e) => {
  const m = e.data;
  if (m.tiles) {
    tiles = m.tiles;
    gen = new TerrainGenerator(m.init.seed, m.init.planet, { legacy: m.init.legacy, gen: m.init.gen, adventure: m.init.adventure, used: m.init.used, known: m.init.known, dug: m.init.dug, deep: m.init.deep });
    return;
  }
  if (m.gen) {
    const data = gen.generateChunk(m.cx, m.cy, m.cz);
    self.postMessage({ gen: true, k: m.k, data }, [data.buffer]);
    return;
  }
  const geo = meshPad(m.pad, m.ox, m.oy, m.oz, tiles);
  const transfer = [];
  if (geo)
    for (const g of [geo.solid, geo.glass, geo.water, geo.lava])
      if (g) transfer.push(g.positions.buffer, g.normals.buffer, g.uvs.buffer, g.colors.buffer, g.indices.buffer);
  self.postMessage({ id: m.id, k: m.k, v: m.v, geo, links: chunkLinks(m.pad) }, transfer);
};
