/**
 * EIGENE BAUPLÄNE (Entwürfe von ChatGPT, für das Spiel begehbar & nutzbar überarbeitet)
 * ==================================================================================
 * Hier eingetragene Gebäude ersetzen die Standard-Designs aus Blueprints.js.
 * Schlüssel: sellStall, shop, storage, gate, lampPost
 *
 * Jeder Plan wird beim Start geprüft (gleich lange Zeilen, bekannte Blöcke, Größe).
 * Fehlerhafte Pläne werden mit einer Warnung in der Browserkonsole ignoriert,
 * dann wird das Standard-Design verwendet.
 *
 * Regeln, damit die Gebäude nutzbar bleiben:
 *  - Kein Boden in Schicht 0 innen (der Platz ist der Boden, sonst muss man hineinspringen).
 *  - Eingang in Zeile 0 (Vorderseite, Richtung Tor): mindestens 1 breit und 2 hoch frei.
 *  - [E] funktioniert im ganzen Gebäude und bis ca. 2 m davor.
 *
 * Format: siehe Kommentar oben in Blueprints.js.
 */
export const AI_BLUEPRINTS = {
  /** Marktstand: offene Front, Theke mit Kasse, gestreifte Markise, Schild darüber */
  sellStall: {
    legend: { L: 'log', P: 'planks', D: 'planks_dark', G: 'gold', E: 'screen', K: 'crate', B: 'barrel', H: 'hay', r: 'wool_red', W: 'wool_white', T: 'lamp' },
    layers: [
      ['L.......L', '.........', 'LPPPGPPPL', 'P.......P', 'P.......P', 'PKB...HKP', 'LPPPPPPPL'],
      ['L.......L', '.........', 'L...E...L', 'P.......P', 'P.......P', 'PK.....KP', 'LPPPPPPPL'],
      ['T.......T', '.........', 'L.......L', 'P.......P', 'P.......P', 'P.......P', 'LPPPPPPPL'],
      ['rWrWrWrWr', 'rWrWrWrWr', 'LDDDDDDDL', 'P.......P', 'P.......P', 'P.......P', 'LPPPPPPPL'],
      ['.........', 'DDDDDDDDD', 'rWrWrWrWr', 'rWrWrWrWr', 'rWrWrWrWr', 'rWrWrWrWr', 'LPPPPPPPL'],
    ],
    signs: [{ text: 'VERKAUF', x: 1, y: 4, w: 7, h: 1, row: 1, side: 'front' }],
  },

  /** Laden: Steinsockel, Tür in der Mitte, Fenster, Theke mit Terminal, blaues Stufendach */
  shop: {
    legend: { L: 'log', P: 'planks', D: 'planks_dark', S: 'stonebrick', B: 'roof_blue', G: 'glass', E: 'screen', T: 'lamp', K: 'crate', A: 'barrel' },
    layers: [
      ['SSSS.SSSS', 'S.......S', 'S.......S', 'S.......S', 'SKDDDDDAS', 'S.......S', 'SSSSSSSSS'],
      ['LGGP.PGGL', 'P.......P', 'G.......G', 'G.......G', 'P...E...P', 'P.......P', 'LPPPPPPPL'],
      ['LGGPPPGGL', 'P.......P', 'G.......G', 'G.......G', 'P.......P', 'PT.....TP', 'LPPPPPPPL'],
      ['LDDDDDDDL', 'D.......D', 'D.......D', 'D.......D', 'D.......D', 'D.......D', 'LDDDDDDDL'],
      ['BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB', 'BBBBBBBBB'],
      ['.........', '.BBBBBBB.', '.BBBBBBB.', '.BBBBBBB.', '.BBBBBBB.', '.BBBBBBB.', '.........'],
      ['.........', '.........', '..BBBBB..', '..BBBBB..', '..BBBBB..', '.........', '.........'],
      ['.........', '.........', '.........', '...BBB...', '.........', '.........', '.........'],
    ],
    signs: [{ text: 'SHOP', x: 2, y: 3, w: 5, h: 1, row: 0, side: 'front' }],
  },

  /** Lagerhof: Metallzaun mit Tor, Container an den Seiten & hinten, Lager-Terminal */
  storage: {
    legend: { D: 'metal_dark', O: 'container_orange', T: 'container_teal', B: 'container_blue', K: 'crate', A: 'barrel', E: 'screen', I: 'lamp' },
    layers: [
      ['DDDDDD...DDDDDD', 'D.............D', 'DOO..K....A.TTD', 'DOO.........TTD', 'DBBBBBBKBBBBBBD', 'DDDDDDDDDDDDDDD'],
      ['DDDDDD...DDDDDD', 'D.............D', 'DOO.........TTD', 'DOO.........TTD', 'DBBBBBBEBBBBBBD', 'DDDDDDDDDDDDDDD'],
      ['DDDDDDDDDDDDDDD', 'D.............D', 'D.............D', 'D.............D', 'DTTTTTTTOOOOOOD', 'DDDDDDDDDDDDDDD'],
      ['IDDDDDDDDDDDDDI', 'D.............D', 'D.............D', 'D.............D', 'DTTTTTTTOOOOOOD', 'DDDDDDDDDDDDDDD'],
    ],
    signs: [{ text: 'LAGER', x: 5, y: 2, w: 5, h: 1, row: 0, side: 'front' }],
  },
};

// Shop & Lager nutzen inzwischen die überarbeiteten Standard-Designs aus Blueprints.js
export const CUSTOM_BLUEPRINTS = { sellStall: AI_BLUEPRINTS.sellStall };
