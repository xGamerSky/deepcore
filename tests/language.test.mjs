/** Englische Texte mit Zahlen und Zeiten: Hier blieb schon einmal ein deutscher Rest stehen */
import test from 'node:test';
import assert from 'node:assert/strict';

test('Zeitangaben und Speicherstände erscheinen auf Englisch vollständig', async () => {
  const body = { nodeType: 1, getAttribute: () => null };
  Object.assign(globalThis, {
    document: { documentElement: {}, body, createTreeWalker: () => ({ nextNode: () => null }) },
    NodeFilter: {},
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
  });
  const { setLanguage, tr } = await import('../src/core/i18n.js');
  setLanguage('en');
  const want = {
    'vor 36 s · rev 2': '36 s ago · rev 2',
    'vor 3 min': '3 min ago',
    'gerade eben · rev 3': 'just now · rev 3',
    '✓ Lokale Weltkopie aktuell': '✓ Local world copy up to date',
    'Kopien bei Mitspielern: 2/3': 'Copies with other players: 2/3',
    'gespeichert vor 3 min · zuletzt gehostet von Max · rev 9': 'saved 3 min ago · last hosted by Max · rev 9',
    'gespeichert gerade eben · zuletzt gehostet von Max · rev 9': 'saved just now · last hosted by Max · rev 9',
    '⚠ Wiederherstellungspunkt mit neuerem Stand (rev 3, vor 3 min) – evtl. nach Absturz.': '⚠ Recovery point with a newer state (rev 3, 3 min ago) – possibly after a crash.',
  };
  for (const [de, en] of Object.entries(want)) assert.equal(tr(de), en);
  setLanguage('de');
});

test('Texte aus der Welt in der Tiefe erscheinen auf Englisch vollständig', async () => {
  const { setLanguage, tr } = await import('../src/core/i18n.js');
  setLanguage('en');
  const want = {
    '12.357 m tief': '12,357 m deep',
    'Richtung Süden': 'to the south',
    'Verkaufen · 237 K ¢': 'Sell · 237 K ¢',
    'Max hat einen Tiefenschlüssel gefunden! (2 am Schlüsselbund)': 'Max has found a deep key! (2 on the key ring)',
    'Max hat eine Schatzkarte gefunden: Eine Schatzkammer liegt 140 m entfernt in 12300 m Tiefe.': 'Max has found a treasure map: a treasure chamber lies 140 m away at 12300 m depth.',
    'Entdeckt: Versunkene Stadt!': 'Discovered: Sunken City!',
    'Roten Kristall anschlagen': 'Strike the red crystal',
  };
  for (const [de, en] of Object.entries(want)) assert.equal(tr(de), en);
  setLanguage('de');
});
