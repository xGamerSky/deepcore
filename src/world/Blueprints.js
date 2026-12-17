/**
 * Baupläne für Gebäude im Blockformat.
 *
 * FORMAT (eignet sich auch, um Designs z. B. von ChatGPT generieren zu lassen):
 *   legend:  Zeichen -> Deko-Block (siehe DecorBlocks.js), '.' oder ' ' = Luft
 *   layers:  von unten (y = 0) nach oben; jede Schicht ist ein Array von Zeilen.
 *            Zeile 0 = Vorderseite (zeigt zum Grundstück, also Richtung -z),
 *            Zeichen 0 = links (kleinstes x) aus Sicht eines Betrachters vor dem Gebäude.
 *   signs:   Schilder mit Text { text, x, y, w, h, row, side:'front'|'back'|'both' }
 *            (x/y/w/h in Blöcken relativ zum Ursprung, row = Zeile der Schildfläche)
 *
 * Verfügbare Blöcke: log, birch_log, leaves, leaves_birch, leaves_pine, planks, planks_dark,
 *   cobble, mossy, stonebrick, roof_red, roof_blue, glass, metal, metal_dark, container_orange,
 *   container_teal, container_blue, gold, crate, wool_red, wool_white, lamp, screen, hay, barrel, gravel
 */
import { DECOR_ID } from './DecorBlocks.js';

const STALL_ROOF = ['RWRWRWR', 'RWRWRWR', 'RWRWRWR', 'RWRWRWR', 'RWRWRWR'];

export const BLUEPRINTS = {
  /** Verkaufsstand: Marktstand mit gestreifter Markise, Theke, Goldblock */
  sellStall: {
    legend: { L: 'log', C: 'cobble', P: 'planks', D: 'planks_dark', G: 'gold', X: 'crate', B: 'barrel', R: 'wool_red', W: 'wool_white', Y: 'lamp', H: 'hay' },
    layers: [
      ['LCCCCCL', '.......', '.......', 'X.....B', 'LPPPPPL'],
      ['LG.D.XL', '.......', '.......', 'X......', 'LPPPPPL'],
      ['L.....L', 'Y.....Y', '.......', '.......', 'LPPPPPL'],
      STALL_ROOF,
      ['.DDDDD.', 'RWRWRWR', 'RWRWRWR', 'RWRWRWR', '.......'],
      ['.......', '.......', 'RWRWRWR', '.......', '.......'],
    ],
    signs: [{ text: 'VERKAUF', x: 1, y: 4, w: 5, h: 1, row: 0, side: 'front' }],
    extra: [
      // Heuballen neben dem Stand
      ['H', -1, 0, 3],
      ['H', -1, 0, 4],
      ['H', -1, 1, 4],
    ],
  },

  /** Shop: Holzhaus mit Steinsockel, Fenstern, Laternen, blauem Stufendach und Terminal */
  shop: {
    legend: { L: 'log', C: 'cobble', P: 'planks', D: 'planks_dark', g: 'glass', B: 'roof_blue', Y: 'lamp', M: 'screen' },
    layers: [
      ['.........', '.LCC.CCL.', '.C.....C.', '.C.....C.', '.C.....C.', '.C.....C.', '.LCCCCCL.', '.........'],
      ['.........', '.LPg.gPL.', '.P.....P.', '.g.....g.', '.g.....g.', '.P.DDD.P.', '.LPPPPPL.', '.........'],
      ['.........', '.LYPPPYL.', '.P.....P.', '.g.....g.', '.g.....g.', '.P.....P.', '.LPPMPPL.', '.........'],
      ['BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB'],
      ['..DDDDD..', '.BBBBBBB.', '.BBBBBBB.', '.BBBBBBB.', '.BBBBBBB.', '.BBBBBBB.', '.BBBBBBB.', '.........'],
      ['.........', '.........', '..BBBBB..', '..BBBBB..', '..BBBBB..', '..BBBBB..', '.........', '.........'],
      ['.........', '.........', '.........', '...BBB...', '...BBB...', '.........', '.........', '.........'],
    ],
    signs: [{ text: 'SHOP', x: 2, y: 4, w: 5, h: 1, row: 0, side: 'front' }],
  },

  /** Lager: gestapelte Schiffscontainer, Kisten, Fässer, Laternenmast */
  storage: {
    legend: { K: 'metal_dark', O: 'container_orange', T: 'container_teal', U: 'container_blue', X: 'crate', B: 'barrel', H: 'hay', L: 'log', Y: 'lamp', D: 'planks_dark' },
    layers: [
      ['...............', '.XX...B.X...HH.', 'KOOOOK...KTTTTK', 'KOOOOK.L.KTTTTK', 'KOOOOK...KTTTTK', '...............'],
      ['...............', '.X....B......H.', 'KOOOOK...KTTTTK', 'KOOOOK.L.KTTTTK', 'KOOOOK...KTTTTK', '...............'],
      ['...............', '...............', 'KOOOOK...KTTTTK', 'KOOOOK.L.KTTTTK', 'KOOOOK...KTTTTK', '...............'],
      ['...............', '...............', 'KUUUUK....DDDD.', 'KUUUUK.Y.......', 'KUUUUK.........', '...............'],
      ['...............', '...............', 'KUUUUK.........', 'KUUUUK.........', 'KUUUUK.........', '...............'],
      ['...............', '...............', 'KUUUUK.........', 'KUUUUK.........', 'KUUUUK.........', '...............'],
    ],
    signs: [{ text: 'LAGER', x: 10, y: 3, w: 4, h: 1, row: 2, side: 'front' }],
  },

  /** Tor zum Grundstück */
  gate: {
    legend: { L: 'log', D: 'planks_dark', Y: 'lamp' },
    layers: [['L.......L'], ['L.......L'], ['L.......L'], ['L.......L'], ['LDDDDDDDL'], ['LLLLLLLLL'], ['Y.......Y']],
    signs: [{ text: 'GRUNDSTÜCK TERRA-01', x: 1, y: 4, w: 7, h: 1, row: 0, side: 'both' }],
  },

  /** Laternenmast */
  lampPost: {
    legend: { L: 'log', Y: 'lamp', C: 'cobble' },
    layers: [['C'], ['L'], ['L'], ['Y']],
  },
};

/** Maße eines Bauplans */
export function blueprintSize(bp) {
  return { w: bp.layers[0][0].length, d: bp.layers[0].length, h: bp.layers.length };
}

/**
 * Prüft einen Bauplan. Liefert eine Liste von Fehlern (leer = gültig).
 * Wichtig für Pläne aus externen Quellen (z. B. ChatGPT).
 */
export function validateBlueprint(bp, limits = { w: 24, d: 16, h: 14 }) {
  const errors = [];
  if (!bp || typeof bp !== 'object') return ['Kein Objekt'];
  if (!bp.legend || typeof bp.legend !== 'object') errors.push('legend fehlt');
  if (!Array.isArray(bp.layers) || !bp.layers.length || !Array.isArray(bp.layers[0]) || !bp.layers[0].length) return [...errors, 'layers fehlt oder leer'];
  const d = bp.layers[0].length,
    w = String(bp.layers[0][0]).length;
  bp.layers.forEach((layer, y) => {
    if (!Array.isArray(layer) || layer.length !== d) errors.push(`Schicht ${y}: ${layer?.length} statt ${d} Zeilen`);
    else
      layer.forEach((row, r) => {
        if (typeof row !== 'string' || row.length !== w) errors.push(`Schicht ${y}, Zeile ${r}: Länge ${row?.length} statt ${w}`);
        else for (const ch of row) if (ch !== '.' && ch !== ' ' && !DECOR_ID[bp.legend?.[ch]]) errors.push(`Schicht ${y}, Zeile ${r}: unbekanntes Zeichen/Block "${ch}" -> ${bp.legend?.[ch]}`);
      });
  });
  if (w > limits.w || d > limits.d || bp.layers.length > limits.h) errors.push(`zu groß (${w}×${d}×${bp.layers.length})`);
  for (const s of bp.signs || []) if (typeof s.text !== 'string' || !(s.w > 0)) errors.push('ungültiges Schild');
  return errors.slice(0, 8);
}

/**
 * Setzt einen Bauplan in eine VoxelBatch.
 * @returns {Array} Schilder mit Weltkoordinaten
 */
export function placeBlueprint(batch, bp, ox, oz, oy = 0) {
  bp.layers.forEach((layer, y) => {
    layer.forEach((row, r) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (ch === '.' || ch === ' ') continue;
        const key = bp.legend[ch];
        if (!key) {
          console.warn(`[blueprint] Unbekanntes Zeichen "${ch}"`);
          continue;
        }
        batch.set(ox + i, oy + y, oz + r, DECOR_ID[key]);
      }
    });
  });
  for (const [ch, x, y, z] of bp.extra || []) batch.set(ox + x, oy + y, oz + z, DECOR_ID[bp.legend[ch]]);
  return (bp.signs || []).map((s) => ({ ...s, wx: ox + s.x, wy: oy + s.y, wz: oz + s.row }));
}
