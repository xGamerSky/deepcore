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

  /** Shop: zweistöckiges Fachwerkhaus mit Steinsockel, Markise über der Tür, Fenstern, Laternen, Stufendach mit Schornstein und Terminal */
  shop: {
    legend: { L: 'log', C: 'cobble', T: 'stonebrick', P: 'planks', D: 'planks_dark', g: 'glass', B: 'roof_blue', Y: 'lamp', M: 'screen', R: 'wool_red', W: 'wool_white', X: 'crate', A: 'barrel', G: 'gold' },
    layers: [
      ['.........', '.LTT.TTL.', '.T.....T.', '.T.....T.', '.T.....T.', '.T.DGD.T.', '.LTTTTTL.'],
      ['.........', '.LPg.gPL.', '.P.....P.', '.g.....g.', '.g.....g.', '.P.DMD.P.', '.LPPPPPL.'],
      ['..RWRWR..', '.LPPPPPL.', '.P.....P.', '.g.....g.', '.g.....g.', '.P.....P.', '.LPPMPPL.'],
      ['.Y.....Y.', '.LDDDDDL.', '.D.....D.', '.D.....D.', '.D.....D.', '.D.....D.', '.LDDDDDL.'],
      ['..DDDDD..', '.LPPPPPL.', '.g.....g.', '.P.....P.', '.P.....P.', '.g.....g.', '.LPgPgPL.'],
      ['BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB'],
      ['.........', '.BBBBBBB.', '.BBBBBBB.', '.BBBBBBB.', '.BBBBBBB.', '.BBBBBTB.', '.BBBBBBB.'],
      ['.........', '.........', '..BBBBB..', '..BBBBB..', '..BBBBB..', '..BBBBT..', '.........'],
      ['.........', '.........', '.........', '...BBB...', '...BBB...', '......T..', '.........'],
      ['.........', '.........', '.........', '....Y....', '.........', '......T..', '.........'],
    ],
    signs: [{ text: 'SHOP', x: 2, y: 4, w: 5, h: 1, row: 0, side: 'front' }],
  },

  /** Lager: Lagerhalle aus Blech mit Rolltor und Satteldach, daneben gestapelte Container und ein Verladekran */
  storage: {
    legend: { K: 'metal_dark', M: 'metal', O: 'container_orange', T: 'container_teal', U: 'container_blue', X: 'crate', B: 'barrel', H: 'hay', R: 'roof_red', Y: 'lamp', D: 'planks_dark', S: 'stonebrick' },
    layers: [
      ['XX.......B...HH', 'KMM...MMK.KOOOK', 'M.......M.KOOOK', 'M.......M.KOOOK', 'M..XXB..M.KOOOK', 'KMMMMMMMK.SSKSS'],
      ['X........B....H', 'KMM...MMK.KOOOK', 'M.......M.KOOOK', 'M.......M.KOOOK', 'M..XX...M.KOOOK', 'KMMMMMMMK...K..'],
      ['...............', 'KMM...MMK.KTTTK', 'M.......M.KTTTK', 'M.......M.KTTTK', 'M...X...M.KTTTK', 'KMMMMMMMK...K..'],
      ['...............', 'KMMKKKMMK.KTTTK', 'M.......M.KTTTK', 'M.......M.KTTTK', 'M.......M.KTTTK', 'KMMMMMMMK...K..'],
      ['..Y.....Y......', 'KMMMMMMMK.KUUUK', 'M.......M.KUUUK', 'M.......M.KUUUK', 'M.......M.KUUUK', 'KMMMMMMMK...K..'],
      ['RRRRRRRRR......', 'RRRRRRRRR.KUUUK', 'RRRRRRRRR.KUUUK', 'RRRRRRRRR.KUUUK', 'RRRRRRRRR.KUUUK', 'RRRRRRRRR...K..'],
      ['.RRRRRRR.......', '.RRRRRRR.......', '.RRRRRRR.......', '.RRRRRRR.......', '.RRRRRRR.......', '.RRRRRRR....K..'],
      ['..RRRRR.....Y..', '..RRRRR........', '..RRRRR........', '..RRRRR........', '..RRRRR........', '..RRRRR.....K..'],
      ['...RRR......K..', '...RRR......K..', '...RRR......K..', '...RRR......K..', '...RRR......K..', '...RRR......K..'],
    ],
    signs: [{ text: 'LAGER', x: 2, y: 4, w: 5, h: 1, row: 1, side: 'front' }],
  },

  /** Tor an der Basis */
  gate: {
    legend: { L: 'log', D: 'planks_dark', Y: 'lamp' },
    layers: [['L.......L'], ['L.......L'], ['L.......L'], ['L.......L'], ['LDDDDDDDL'], ['LLLLLLLLL'], ['Y.......Y']],
    signs: [{ text: 'BASIS TERRA-01', x: 1, y: 4, w: 7, h: 1, row: 0, side: 'both' }],
  },

  /** Laternenmast */
  lampPost: {
    legend: { L: 'log', Y: 'lamp', C: 'cobble' },
    layers: [['C'], ['L'], ['L'], ['Y']],
  },
};

/** Maße eines Bauplans; r = Drehung in Vierteldrehungen (0–3) */
export function blueprintSize(bp, r = 0) {
  const w = bp.layers[0][0].length,
    d = bp.layers[0].length;
  return r & 1 ? { w: d, d: w, h: bp.layers.length } : { w, d, h: bp.layers.length };
}

/**
 * Punkt (x,z) eines Bauplans drehen: Vorderseite zeigt danach nach -z (0), +x (1), +z (2), -x (3).
 * n = 1 für ganze Blöcke, 0 für Punkte.
 */
function turn(x, z, w, d, r, n) {
  if (r === 1) return [d - n - z, x];
  if (r === 2) return [w - n - x, d - n - z];
  if (r === 3) return [z, w - n - x];
  return [x, z];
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
 * Setzt einen Bauplan in eine VoxelBatch (ox/oz = kleinste Ecke der gedrehten Grundfläche).
 * @returns {Array} Schilder: { text, w, h, side, planes: [{ x, y, z, ry }] } in Weltkoordinaten
 */
export function placeBlueprint(batch, bp, ox, oz, oy = 0, r = 0) {
  const { w, d } = blueprintSize(bp);
  const put = (x, y, z, id) => {
    const [tx, tz] = turn(x, z, w, d, r, 1);
    batch.set(ox + tx, oy + y, oz + tz, id);
  };
  bp.layers.forEach((layer, y) => {
    layer.forEach((row, z) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (ch === '.' || ch === ' ') continue;
        const key = bp.legend[ch];
        if (!key) {
          console.warn(`[blueprint] Unbekanntes Zeichen "${ch}"`);
          continue;
        }
        put(i, y, z, DECOR_ID[key]);
      }
    });
  });
  for (const [ch, x, y, z] of bp.extra || []) put(x, y, z, DECOR_ID[bp.legend[ch]]);
  return (bp.signs || []).map((s) => {
    const sides = s.side === 'both' ? ['front', 'back'] : [s.side || 'front'];
    const planes = sides.map((side) => {
      // Vorderseite: Betrachter steht vor dem Gebäude und blickt darauf
      const [tx, tz] = turn(s.x + s.w / 2, side === 'front' ? s.row - 0.02 : s.row + 1.02, w, d, r, 0);
      return { x: ox + tx, y: oy + s.y + s.h / 2, z: oz + tz, ry: -r * (Math.PI / 2) + (side === 'back' ? Math.PI : 0) };
    });
    return { text: s.text, w: s.w, h: s.h, planes };
  });
}
