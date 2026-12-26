/**
 * DEEPCORE – Original Soundtrack Collection (nach dem Soundtrack-Plan):
 * 6 EPs × 6 eigenständige Stücke, je etwa 2:30–4:00 Minuten, dazu eine EP mit 4 Stücken für den Abenteuermodus.
 *
 * Jedes Stück hat eigene Tonart, Tonleiter, Tempo, Akkordfolgen, Form und Hauptinstrument.
 * Die Melodien werden beim Start aus dem Titel abgeleitet (immer gleich für denselben Titel).
 *
 * Felder:
 *  key   Grundton (MIDI), mode Tonleiter, bpm Tempo, m Takt (4 = 4/4, 6 = 6/8, bpm dann in punktierten Vierteln)
 *  form  Abschnitte mit Taktzahl: I = Intro, A = Thema, B = Gegenthema, C = Höhepunkt, O = Ausklang
 *        optional ":Stufe" (0 nur Fläche … 3 volle Besetzung)
 *  harm  Takte pro Akkord, prog Akkordstufen je Abschnitt (M = Dur, m = Moll, ^ = mit Septime)
 *  penta Stufen der Fünftonleiter, an die sich die Melodie hält (0 = Grundton)
 *  secs  Länge der durchkomponierten Fassung in Scores.js; die übrigen Angaben gelten dann nur, wenn die Aufnahmen fehlen
 *  at    Ort im Abenteuermodus, für den das Stück geschrieben ist (town, wild, dungeon, boss)
 *  lead  Melodie-Instrument, lead2 Verdopplung auf dem Höhepunkt, feat Besonderheiten
 */

export const EPS = [
  { key: 'ambient', name: 'Echoes Beneath', genre: 'Dark Ambient', use: 'Höhlen, tiefe Minen, Kristallkammern' },
  { key: 'industrial', name: 'Iron & Industry', genre: 'Industrial', use: 'Maschinen, Förderanlagen, Fabriken' },
  { key: 'orchestral', name: 'Beyond the Mountains', genre: 'Epic Orchestral', use: 'Oberwelt, Gebirge, Entdeckungen' },
  { key: 'folk', name: 'Tales of the Frontier', genre: 'Medieval Folk', use: 'Basis, Händler, friedliche Momente' },
  { key: 'synthwave', name: 'Deepcore Protocol', genre: 'Sci-Fi Synthwave', use: 'große Tiefen, Hightech, fremde Planeten' },
  { key: 'elegy', name: 'Fallen Blossoms', genre: 'Japanese Elegy', use: 'Nacht, Regen, stille Wildnis' },
  { key: 'adventure', name: 'Hearth & Hollow', genre: 'Fantasy Adventure', use: 'Abenteuer: Siedlungen, Wege, Dungeons, Endgegner' },
];

export const TRACKS = [
  // ------------------------------------------------ EP 01 – Echoes Beneath (Dark Ambient)
  { ep: 0, t: 'Whispers in the Deep', key: 50, mode: 'minor', bpm: 54, m: 4, harm: 2, form: 'I2 A8 B8 A8 C8 A8 O4', prog: { A: '1 6 4 5m', B: '4 6 3 7', C: '6 7 1^ 1' }, lead: 'choir', feat: ['whisper'] },
  { ep: 0, t: 'Forgotten Tunnels', key: 45, mode: 'phrygian', bpm: 60, m: 4, harm: 2, form: 'I4 A8 B8 A8 C8 A8 O4', prog: { A: '1 2 1 7', B: '6 2 4 1', C: '4 2 7 1' }, lead: 'piano', feat: ['drip'] },
  { ep: 0, t: 'Crystal Resonance', key: 52, mode: 'lydian', bpm: 64, m: 4, harm: 2, form: 'I4 A8 B8 A8 C8 A8 O4', prog: { A: '1^ 2 1^ 5', B: '6 2 3 7m', C: '4 2 6 5' }, lead: 'glass', feat: ['shimmer'] },
  { ep: 0, t: 'Beneath the Earth', key: 48, mode: 'minor', bpm: 50, m: 4, harm: 2, form: 'I2 A8 B8 C8 A8 O4', prog: { A: '1 4 6 5M', B: '6 3 4 1', C: '4 7 3 5M' }, lead: 'cello', feat: ['heartbeat'] },
  { ep: 0, t: 'Echoes of the Lost', key: 54, mode: 'dorian', bpm: 58, m: 4, harm: 1, form: 'I4 A8 B8 A8 C8 A8 O4', prog: { A: '1 4 1 7', B: '3 4 5 1', C: '6 4 2 5' }, lead: 'piano', feat: ['echo'] },
  { ep: 0, t: 'The Endless Darkness', key: 47, mode: 'phrygian', bpm: 46, m: 4, harm: 2, form: 'I4 A8 B8 C8 A8 O4', prog: { A: '1 2 6 1', B: '4 2 3 1', C: '6 7 2 1' }, lead: 'strings', feat: ['rumble'] },

  // ------------------------------------------------ EP 02 – Iron & Industry (Industrial)
  { ep: 1, t: 'Steel Foundations', key: 52, mode: 'minor', bpm: 104, m: 4, harm: 2, form: 'I4 A16 B8 A16 C16 A8 O4', prog: { A: '1 6 7 1', B: '4 5 6 7', C: '6 4 1 5' }, lead: 'synth', feat: ['straight'] },
  { ep: 1, t: 'Mechanical Heartbeat', key: 45, mode: 'minor', bpm: 96, m: 4, harm: 2, form: 'I4 A16 B16 A8 C16 A16 O4', prog: { A: '1 1 6 7', B: '4 6 4 5', C: '1 3 6 5M' }, lead: 'bellsynth', feat: ['heartbeat'] },
  { ep: 1, t: 'The Great Excavation', key: 50, mode: 'phrygian', bpm: 88, m: 4, harm: 2, form: 'I4 A16 B8 A8 C16 A8 O4', prog: { A: '1 2 1 7', B: '6 7 1 2', C: '4 2 6 1' }, lead: 'brass', feat: ['halftime', 'taiko'] },
  { ep: 1, t: 'Pressure & Steam', key: 55, mode: 'minor', bpm: 112, m: 4, harm: 2, form: 'I4 A16 B16 A16 C16 A8 O4', prog: { A: '1 4 1 6', B: '6 7 1 5', C: '4 6 7 1' }, lead: 'synth', feat: ['steam'] },
  { ep: 1, t: 'Forged in Iron', key: 48, mode: 'harm', bpm: 120, m: 4, harm: 2, form: 'I8 A16 B16 A16 C16 A16 O4', prog: { A: '1 6 4 5', B: '4 1 6 5', C: '6 7 1 5' }, lead: 'brass', feat: ['anvil'] },
  { ep: 1, t: 'Factory Never Sleeps', key: 53, mode: 'dorian', bpm: 126, m: 4, harm: 2, form: 'I8 A16 B16 A16 C16 A16 O8', prog: { A: '1 7 4 1', B: '3 4 7 1', C: '6 7 1 1' }, lead: 'synth', feat: ['seq16'] },

  // ------------------------------------------------ EP 03 – Beyond the Mountains (Epic Orchestral)
  { ep: 2, t: 'A World to Discover', key: 50, mode: 'major', bpm: 84, m: 4, harm: 1, form: 'I4 A16 B8 A8 C16 A8 O4', prog: { A: '1 5 6 4', B: '4 1 2 5', C: '6 4 1 5' }, lead: 'flute', lead2: 'horn', feat: ['harp'] },
  { ep: 2, t: 'Across the Highlands', key: 55, mode: 'mixo', bpm: 60, m: 6, harm: 1, form: 'I4 A16 B16 A16 C16 A16 O4', prog: { A: '1 7 1 4', B: '4 5 7 1', C: '6 7 1 1' }, lead: 'violin', lead2: 'flute', feat: ['harp'] },
  { ep: 2, t: 'The Forgotten Kingdom', key: 52, mode: 'minor', bpm: 72, m: 4, harm: 1, form: 'I4 A8 B8 A8 C8 A8 O4', prog: { A: '1 6 3 7', B: '4 1 5M 1', C: '6 7 3 5M' }, lead: 'horn', lead2: 'violin', feat: ['choir'] },
  { ep: 2, t: 'Guardians of the Mountain', key: 45, mode: 'dorian', bpm: 96, m: 4, harm: 1, form: 'I4 A16 B16 A8 C16 A8 O4', prog: { A: '1 7 4 1', B: '3 4 5 1', C: '6 7 1 4' }, lead: 'horn', lead2: 'violin', feat: ['taiko', 'ostinato'] },
  { ep: 2, t: 'Journey into the Unknown', key: 53, mode: 'lydian', bpm: 76, m: 4, harm: 1, form: 'I4 A8 B8 A8 C8 B8 A8 O4', prog: { A: '1 2 1 7m', B: '6 2 5 1', C: '4 2 6 5' }, lead: 'violin', lead2: 'flute', feat: ['harp', 'choir'] },
  { ep: 2, t: 'Legends Never Die', key: 46, mode: 'major', bpm: 100, m: 4, harm: 1, form: 'I4 A16 B16 A16 C16 A16 O4', prog: { A: '1 4 6 5', B: '6 4 1 5', C: '4 5 3 6' }, lead: 'horn', lead2: 'violin', feat: ['ostinato', 'choir'] },

  // ------------------------------------------------ EP 04 – Tales of the Frontier (Medieval Folk)
  { ep: 3, t: "The Miner's Tavern", key: 50, mode: 'mixo', bpm: 108, m: 6, harm: 1, form: 'I8 A16 B16 A16 B16 C16 A16 B16 A16 O8', prog: { A: '1 7 1 5', B: '4 1 7 1', C: '6 7 1 1' }, lead: 'fiddle', lead2: 'whistle', feat: ['jig', 'tamb'] },
  { ep: 3, t: 'Hearth and Home', key: 53, mode: 'major', bpm: 72, m: 4, harm: 1, form: 'I4 A8 B8 A8 C8 A8 O4', prog: { A: '1 4 1 5', B: '6 4 1 5', C: '2 5 1 6' }, lead: 'flute', lead2: 'fiddle', feat: ['harp'] },
  { ep: 3, t: 'Roads of the Frontier', key: 57, mode: 'mixo', bpm: 104, m: 4, harm: 1, form: 'I4 A16 B16 A16 C16 A16 O4', prog: { A: '1 7 4 1', B: '4 5 7 1', C: '6 7 4 1' }, lead: 'whistle', lead2: 'fiddle', feat: ['bagpipe'] },
  { ep: 3, t: 'The Old Craftsman', key: 52, mode: 'dorian', bpm: 88, m: 4, harm: 1, form: 'I4 A16 B8 A16 C8 A8 O4', prog: { A: '1 4 1 7', B: '3 7 4 1', C: '6 4 5 1' }, lead: 'lute', lead2: 'flute', feat: ['cello'] },
  { ep: 3, t: 'Dancing by Lanternlight', key: 55, mode: 'major', bpm: 104, m: 6, harm: 1, form: 'I8 A16 B16 A16 B16 C16 A16 B16 A16 O8', prog: { A: '1 4 5 1', B: '6 4 5 1', C: '4 5 3 6' }, lead: 'fiddle', lead2: 'flute', feat: ['jig', 'tamb'] },
  { ep: 3, t: 'Home Beneath the Stars', key: 48, mode: 'major', bpm: 50, m: 6, harm: 1, form: 'I4 A16 B8 A16 C8 A8 O4', prog: { A: '1 6 4 5', B: '4 1 2 5', C: '6 3 4 5' }, lead: 'flute', lead2: 'harp', feat: ['harp', 'calm'] },

  // ------------------------------------------------ EP 05 – Deepcore Protocol (Sci-Fi Synthwave)
  { ep: 4, t: 'System Online', key: 45, mode: 'minor', bpm: 100, m: 4, harm: 1, form: 'I8 A16 B16 A16 C16 A8 O4', prog: { A: '1 6 3 7', B: '4 6 7 1', C: '6 7 1 5m' }, lead: 'lead', feat: ['beep'] },
  { ep: 4, t: 'Neon Depths', key: 50, mode: 'dorian', bpm: 88, m: 4, harm: 2, form: 'I8 A16 B8 A16 C8 A8 O4', prog: { A: '1 4 7 1', B: '3 4 5 1', C: '6 4 2 5m' }, lead: 'lead', feat: ['halfdrums'] },
  { ep: 4, t: 'Quantum Extraction', key: 52, mode: 'phrygian', bpm: 116, m: 4, harm: 1, form: 'I8 A16 B16 A16 C16 A16 O8', prog: { A: '1 2 1 7', B: '6 7 1 2', C: '4 2 6 7' }, lead: 'lead', feat: ['drive'] },
  { ep: 4, t: 'Digital Frontier', key: 48, mode: 'lydian', bpm: 108, m: 4, harm: 1, form: 'I8 A16 B16 A16 C16 A8 O4', prog: { A: '1 2 6 5', B: '4 2 1 5', C: '6 2 3 5' }, lead: 'lead', feat: ['bright'] },
  { ep: 4, t: 'Core Overload', key: 47, mode: 'harm', bpm: 124, m: 4, harm: 1, form: 'I8 A16 B16 A16 C16 A16 O8', prog: { A: '1 6 4 5', B: '4 5 1 6', C: '6 4 5 5' }, lead: 'lead', feat: ['drive', 'dist'] },
  { ep: 4, t: 'Beyond the Singularity', key: 53, mode: 'minor', bpm: 84, m: 4, harm: 2, form: 'I8 A16 B16 A8 C16 A8 O8', prog: { A: '1 6 3 7', B: '6 4 1 5m', C: '4 6 7 1' }, lead: 'lead', feat: ['dreamy'] },

  // ------------------------------------------------ EP 06 – Fallen Blossoms (Japanese Elegy): sechs Arten von Trauer
  // Opfer und Abschied
  { ep: 5, t: 'The Weight of Silence', secs: 169, key: 48, mode: 'minor', penta: [0, 1, 2, 4, 5], bpm: 56, m: 4, harm: 1, form: 'I4 A8 B8 A8 C8 A8:1 O4', prog: { A: '1 6 4 5m', B: '6 3 4 1', C: '6 7 1 5M' }, lead: 'shaku', lead2: 'strings', feat: ['wind', 'bonsho', 'grand'] },
  // unheimliche Einsamkeit
  { ep: 5, t: 'Strings of the Puppeteer', key: 56, mode: 'phrygian', penta: [0, 1, 3, 4, 5], bpm: 58, m: 6, harm: 2, form: 'I8 A16 B16 A16 C16 A8:1 O4', prog: { A: '1 2 1 4', B: '6 4 2 1', C: '4 2 6 1' }, lead: 'koto', lead2: 'glass', feat: ['puppet', 'whisper'] },
  // Trauer im Regen
  { ep: 5, t: 'Rain on Empty Graves', secs: 178, key: 50, mode: 'harm', bpm: 60, m: 4, harm: 1, form: 'I4 A8 B8 A8 C8 A8:1 O4', prog: { A: '1 6 4 5', B: '4 1 6 5', C: '6 4 1 5' }, lead: 'piano', lead2: 'violin', feat: ['rain'] },
  // Sehnsucht
  { ep: 5, t: 'Letters Never Sent', key: 52, mode: 'dorian', penta: [0, 2, 3, 4, 6], bpm: 66, m: 4, harm: 1, form: 'I4 A16 B8 A8 C8 A8:1 O4', prog: { A: '1 7 4 1', B: '3 7 4 5', C: '3 4 7 1' }, lead: 'erhu', lead2: 'flute', feat: ['tender'] },
  // Verzweiflung
  { ep: 5, t: 'Last Stand at Dawn', secs: 127, key: 51, mode: 'minor', penta: [0, 1, 2, 4, 5], bpm: 92, m: 4, harm: 1, form: 'I8 A16 B8:1 A16 C16 A8 O4', prog: { A: '1 6 7 1', B: '4 1 6 5m', C: '6 7 5M 1' }, lead: 'violin', lead2: 'shaku', feat: ['battle', 'grand'] },
  // Loslassen
  { ep: 5, t: 'When the Lanterns Fade', key: 52, mode: 'major', penta: [0, 1, 2, 4, 5], bpm: 44, m: 6, harm: 1, form: 'I4 A16:2 B8 A8:2 C8 A8:1 O4', prog: { A: '6 4 1 5', B: '4 5 3 6', C: '4 1 2 5' }, lead: 'choir', lead2: 'shaku', feat: ['furin', 'tender'] },

  // ------------------------------------------------ EP 07 – Hearth & Hollow (Fantasy Adventure): alle durchkomponiert (ScoresAdventure.js)
  { ep: 6, t: 'Lanterns of the Old Village', at: 'town', secs: 144, key: 55, mode: 'major', bpm: 104, m: 6, harm: 1, form: 'I4 A16 B16 A16 C16 A16 O4', prog: { A: '1 4 1 5', B: '6 2 5 1', C: '4 1 2 5' }, lead: 'flute', lead2: 'fiddle', feat: ['jig'] },
  { ep: 6, t: 'Where the Road Goes', at: 'wild', secs: 141, key: 50, mode: 'mixo', bpm: 100, m: 4, harm: 1, form: 'I4 A16 B16 A16 C16 O4', prog: { A: '1 6 7 1', B: '6 4 5 1', C: '4 1 7 1' }, lead: 'whistle', lead2: 'fiddle', feat: ['cello'] },
  { ep: 6, t: 'Below the Sealed Gate', at: 'dungeon', secs: 130, key: 48, mode: 'phrygian', bpm: 60, m: 4, harm: 1, form: 'I4 A8 B8 A8 C8 O4', prog: { A: '1 2 6 1', B: '4 2 6 1', C: '6 2 7 1' }, lead: 'flute', lead2: 'fiddle', feat: ['cello'] },
  { ep: 6, t: 'Crown of Embers', at: 'boss', secs: 119, key: 55, mode: 'minor', bpm: 138, m: 4, harm: 1, form: 'I4 A16 B16 A16 C16 O4', prog: { A: '1 7 3 6', B: '4 3 4 5', C: '6 1 4 5' }, lead: 'fiddle', lead2: 'whistle', feat: ['tamb'] },
];

/**
 * Besetzung je Stück (gleiche Reihenfolge wie TRACKS): [Fläche, Begleitung, Gegenstimme, Ausgleich in dB, Melodie in dB].
 * Beide Werte sind gemessen: Alle Stücke wirken gleich laut, die Melodie steht überall klar vor der Begleitung.
 */
const CAST = [
  ['strings', 'piano', 'cello', 0.1, -7],
  ['choir', 'marimba', 'strings', -0.6, 4.2],
  ['shimmer', 'glass', 'choir', -4.0, 6.3],
  ['choir', 'harp', 'horn', -2.1, -2.2],
  ['warm', 'epiano', 'cello', -2.4, -1.8],
  ['choir', 'bell', 'choir', -1.3, -2.8],

  ['saw', 'saw', 'brass', -2.0, -2.2],
  ['organ', 'marimba', 'synth', -1.9, 4.2],
  ['saw', 'pizz', 'strings', -3.1, 4.0],
  ['warm', 'square', 'epiano', -3.2, 0.1],
  ['strings', 'pizz', 'strings', -3.4, 2.9],
  ['organ', 'pulse', 'brass', -2.5, -3.9],

  ['strings', 'harp', 'cello', -0.8, 3.0],
  ['strings', 'pizz', 'horn', 0.0, 0.8],
  ['choir', 'celesta', 'cello', -0.7, 4.5],
  ['strings', 'pizz', 'strings', -0.0, 2.2],
  ['strings', 'piano', 'choir', -0.7, 2.2],
  ['strings', 'harp', 'brass', 0.2, 3.0],

  ['none', 'lute', 'cello', 0.6, 2.6],
  ['warm', 'harp', 'cello', 2.1, 1.4],
  ['none', 'dulcimer', 'fiddle', 4.3, 1.0],
  ['none', 'lute', 'whistle', 6.0, 3.0],
  ['none', 'dulcimer', 'cello', 2.1, 1.1],
  ['strings', 'harp', 'celesta', 6.7, -2.8],

  ['saw', 'saw', 'epiano', -0.4, 1.1],
  ['warm', 'epiano', 'strings', -2.9, 6.0],
  ['saw', 'pulse', 'synth', -0.4, 1.9],
  ['saw', 'celesta', 'epiano', -0.1, 1.6],
  ['saw', 'square', 'brass', -2.5, 2.9],
  ['choir', 'epiano', 'choir', -0.2, 3.1],

  ['choir', 'koto', 'cello', -0.4, 2],
  ['none', 'celesta', 'choir', 5.0, 1],
  ['strings', 'piano', 'cello', 1.2, 3],
  ['warm', 'koto', 'strings', -1.3, 1],
  ['organ', 'shamisen', 'strings', -2.1, 1.5],
  ['strings', 'koto', 'glass', 0.5, -7],

  ['none', 'dulcimer', 'cello', 2.1, 1.1],
  ['none', 'lute', 'whistle', 6.0, 3.0],
  ['none', 'lute', 'cello', 2.0, 2.0],
  ['none', 'dulcimer', 'fiddle', 4.3, 1.0],
];
TRACKS.forEach((t, i) => {
  [t.pad, t.comp, t.cnt, t.trim, t.leadDb] = CAST[i];
  t.no = i % 6;
});

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixo: [0, 2, 4, 5, 7, 9, 10],
  harm: [0, 2, 3, 5, 7, 8, 11],
};

/** Abschnitte aus dem Formtext: [{s:'A', bars:16, lv}] mit sinnvollen Standardstufen */
export function parseForm(form) {
  let nA = 0;
  return form.split(/\s+/).map((tok) => {
    const [, s, bars, lv] = tok.match(/^([A-Z])(\d+)(?::(\d))?$/);
    let level;
    if (lv != null) level = +lv;
    else if (s === 'I' || s === 'O') level = 0;
    else if (s === 'A') level = Math.min(3, 1 + nA++);
    else if (s === 'B') level = 2;
    else level = 3;
    return { s, bars: +bars, lv: level };
  });
}

/** Länge eines Stücks in Sekunden */
export function trackSeconds(tr) {
  if (tr.secs) return tr.secs; // durchkomponiert (Scores.js)
  const bar = (60 / tr.bpm) * (tr.m === 6 ? 2 : 4);
  return parseForm(tr.form).reduce((a, x) => a + x.bars, 0) * bar;
}
