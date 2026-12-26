/**
 * Durchkomponierte Stücke: Jedes erzählt eine kleine Geschichte zu seinem Titel – und jedes hat eine eigene Form.
 *   The Weight of Silence  fällt: voll besetzt am Anfang, mit jeder Strophe verstummt jemand; das Ende ist leise, bleibt aber gut hörbar
 *   Rain on Empty Graves   bricht: gleichmäßiger Fluss, früher Einbruch ohne Vorwarnung, langes warmes Weitergehen
 *   Last Stand at Dawn     steht: sofort volle Kraft, harte Stufen, durchgehender Puls, Schluss auf dem lautesten Schlag
 * Neue Stücke bitte nicht wieder nach „leise – Steigerung – Höhepunkt – leise“ bauen (tests/music.test.mjs prüft das).
 * Gespielt mit Aufnahmen echter Instrumente (Samples.js) und einigen erzeugten Klängen (Stage.js).
 */
import { Score, close } from './Score.js';
import { ADVENTURE_SCORES } from './ScoresAdventure.js';

// ====================================================================== The Weight of Silence
/** Am Anfang singen alle. Dann geht einer nach dem anderen, und das Schweigen dazwischen wiegt jedes Mal schwerer. Kein Ausbruch, nur Verlust. */
function weightOfSilence() {
  const s = new Score('The Weight of Silence');
  const T1 = 'A4.1.5 D5.0.5~ F5.2 E5.1 D5.3 G4.1 Bb4.1 D5.1.5 C5.0.5 C#5.1 A4.2.5 -.0.5';
  const T2 = 'A4.1.5 D5.0.5~ A5.2 G5.1 F5.2 C5.1 Bb4.1 D5.1 C#5.1 E5.1 D5.3.5 -.0.5';

  // I – Alle: ohne Einleitung mitten hinein, breit und warm
  s.part('Alle', { bars: 8, bpm: 66, rit: 1.25 });
  let P = s.prog('Dm.4 Bb.4 Gm.4 A.4 Dm.4 F.4 Gm.2 A.2 Dm.4');
  for (const [i, up, v] of [['vln', 0, 1], ['solo', 0, 0.9], ['fl', 12, 0.6]]) s.mel(i, 0, T1, [0.74 * v, 0.84 * v, 0.72 * v], { up, ch: i === 'vln' ? 'top' : i }).mel(i, 16, T2, [0.76 * v, 0.86 * v, 0.62 * v], { up, ch: i === 'vln' ? 'top' : i });
  s.pad('vla', P, 59, 4, [0.68, 0.6], { a: 0.25 }).pad('choir', P, 60, 4, [0.5, 0.4], { spread: 1.5, a: 0.4 });
  s.bass('cb', P, 38, [0.7, 0.6]);
  s.mel('vc', 0, 'D3.2 F3.2 Bb3.2 F3.2 G3.2 D3.2 E3.2 C#3.2 D3.2 A3.2 C4.2 A3.2 Bb3.1 G3.1 A3.2 D3.4', [0.66, 0.72, 0.55]);
  s.arp('pno', P, 38, '02345432', 0.5, [0.52, 0.44], { ring: 3 });
  s.arp('tranh', P, 50, '..3...2.', 0.5, [0.4, 0.34], { ring: 3 });

  s.part('Stille', { bars: 1, bpm: 60, m: 2 });

  // II – Die Geigen, die Flöte und der Chor sind fort. Eine Geige bleibt übrig und merkt es erst jetzt
  s.part('Einer weniger', { bars: 8, bpm: 61, rit: 1.3 });
  P = s.prog('Bb.4 F/A.4 Gm.4 Dm.4 Bb.4 C.4 Gm.2 A.2 Dm.4');
  s.mel('solo', 0, 'D5.1.5 F5.0.5~ A5.2 G5.1 F5.2 C5.1 D5.1 Bb4.1 G4.1.5 A4.0.5 F4.3 -.1', [0.6, 0.72, 0.5]);
  s.mel('solo', 16, 'D5.1.5 F5.0.5~ Bb5.2 A5.1 G5.2 E5.1 D5.1 Bb4.1 C#5.1 E5.1 D5.3 -.1', [0.62, 0.74, 0.4]);
  s.pad('vla', P, 57, 3, [0.46, 0.34], { a: 0.5 }).bass('cb', P, 38, [0.5, 0.36]);
  s.arp('pno', P, 38, '0.2.3.4.', 0.5, [0.42, 0.34], { ring: 4 });

  s.part('Stille', { bars: 1, bpm: 56, m: 2 });

  // III – Cello und Klavier, zwei Alte, die sich an früher erinnern (F-Dur)
  s.part('Zu zweit', { bars: 8, bpm: 58, rit: 1.4 });
  P = s.prog('F.4 C/E.4 Dm.4 Bb.4 F/A.4 Gm.4 Bb.2 C.2 F.4');
  s.mel('vc', 0, 'C4.1 F4.1 A4.2 G4.1.5 F4.0.5 E4.2 F4.1 E4.1 D4.2 D4.1 C4.1~ Bb3.2', [0.68, 0.78, 0.6]);
  s.mel('vc', 16, 'A3.1 C4.1 F4.2 G4.1 F4.1 D4.2 D4.1 F4.1 E4.1 C4.1 F3.3.5 -.0.5', [0.66, 0.76, 0.52]);
  P.forEach(({ b, c }, k) => {
    s.add('pno', b, close(c.bass, 41), 4, 0.5 - k * 0.01);
    c.pcs.forEach((p, j) => s.add('pno', b + 1 + j * 0.02, close(p, 58), 3, 0.4 - k * 0.01));
  });

  s.part('Stille', { bars: 1, bpm: 56, m: 2 });

  // IV – Flöte und Zither
  s.part('Eine Saite', { bars: 8, bpm: 56, rit: 1.2 });
  P = s.prog('Dm.4 Bb.4 Gm.4 A.4 Dm.4 Bb.4 Gm.2 A.2 Dm.4');
  const F1 = 'A4.1.5 D5.0.5~ F5.2 E5.1 D5.3 G4.1 Bb4.1 D5.1.5 C5.0.5 C#5.1 A4.2.5 -.0.5';
  const F2 = 'A4.1.5 D5.0.5~ F5.2 E5.1 D5.3 Bb4.1 D5.1 C#5.2 D5.3.5 -.0.5';
  s.mel('rec', 0, F1, [0.66, 0.76, 0.6]);
  s.mel('rec', 16, F2, [0.64, 0.72, 0.56]);
  s.arp('tranh', P, 48, '0.2.3.4.', 0.5, [0.62, 0.54], { ring: 4 });

  // V – Allein: die Flöte über einem einzigen tiefen Ton. Leise, aber nah; der letzte Satz bleibt eine Frage
  s.part('Allein', { bars: 7, bpm: 54, rit: 1.2 });
  for (const [b, x] of [[1, 'A4.1.5 D5.0.5~ F5.4'], [8, 'E5.1 D5.4.5'], [15, 'G4.1 Bb4.1 A4.4'], [22, 'A4.1.5 D5.0.5~ E5.3.5']]) s.mel('rec', b, x, [0.58 - b * 0.004, 0.65 - b * 0.004, 0.48 - b * 0.003]);
  s.mel('vc', 0, 'D3.8 Bb2.7 G2.6 A2.7', [0.46, 0.46, 0.38]);
  return s.done();
}

// ====================================================================== Rain on Empty Graves
/** Das Klavier ist der Regen: gleichmäßig unten, darüber einzelne hohe Tropfen. Kein Rauschen, das klang wie eine Störung.
 *  Mitten im Satz reißt der Schmerz auf, viel zu früh und ohne Vorwarnung. Der Rest ist der lange Weg nach Hause. */
function rainOnEmptyGraves() {
  const s = new Score('Rain on Empty Graves');
  const DROPS = '024354';
  const M1 = 'F#5.2 D5.1 B4.3 D5.1 E5.1 F#5.1 E5.3 F#5.2 B5.1 A5.1 G5.2 E5.1 G5.1 F#5.1 C#5.3';
  /** einzelne hohe Tropfen, unregelmäßig zwischen den Schlägen */
  const drops = (from, to, v) => {
    for (let b = from; b < to; b += 1.25 + Math.floor(s.R() * 5) * 0.5) s.add('pno', b, [78, 83, 85, 86, 90][Math.floor(s.R() * 5)], 3, v * (0.75 + s.R() * 0.4), { pan: s.R() * 1.6 - 0.8 });
  };
  const pianoTop = { sw: null, leg: 1.2, ch: 'pnoL' };

  // I – Regen: nur das Fließen
  s.part('Regen', { bars: 8, bpm: 88, m: 3 });
  drops(1.25, 23, 0.4);
  let P = s.prog('Bm.6 G.6 Bm.6 F#.6');
  s.arp('pno', P, 47, DROPS, 0.5, [0.42, 0.46], { ring: 2 });

  // II – Am Grab: eine schlichte Melodie; ihr zweiter Satz wird nicht fertig
  s.part('Am Grab', { bars: 15, bpm: 92, m: 3 });
  P = s.prog('Bm.3 G.3 D.3 A.3 Bm.3 G.3 Em.3 F#.3 Bm.3 G.3 D.3 Em.3 Bm.3 G.3 Em.3');
  s.arp('pno', P, 45, DROPS, 0.5, [0.4, 0.42], { ring: 2 });
  s.mel('pno', 0, M1, [0.48, 0.56, 0.44], pianoTop);
  s.mel('pno', 24, 'F#5.2 D5.1 B4.3 D5.1 F#5.1 A5.1 G5.2 E5.1 F#5.1 B5.2 D6.1 B5.2 G5.1 E5.1 -.1', [0.48, 0.54, 0.44], pianoTop);
  s.mel('vc', 24, 'B2.3 G3.3 F#3.3 E3.3 D3.3 G3.3 E3.2 -.1', [0.3, 0.36, 0.3]);

  // III – Der Bruch: ein fremder Akkord, volle Streicher, das Klavier hämmert. Kein Schlagzeug, kein Marsch
  s.part('Der Bruch', { bars: 14, bpm: 102, m: 3, rit: 1.5, over: 3 });
  P = s.prog('C.6 Em.3 Bm.3 G.3 C.3 F#sus.3 F#.3 Bm.3 G.3 Em.3 C.3 F#.6');
  const CRY = 'G5.3 E5.1 G5.1 C6.1 B5.3 F#5.1 B5.1 D6.1 D6.2 B5.1 E6.2~ C6.1 C#6.2 B5.1 A#5.3 D6.3 B5.1 D6.1 G5.1 E6.2~ B5.1 G5.1 E5.1 C5.1 C#5.4 -.2';
  for (const [i, up, v, ch] of [['vln', 0, 1, 'top'], ['solo', 0, 0.95, 'solo'], ['vc', -12, 0.8, 'vc'], ['pno', 0, 0.9, 'pnoL']]) s.mel(i, 0, CRY, [1 * v, 0.96 * v, 0.72 * v], { up, ch, ...(i === 'pno' ? { sw: null } : {}) });
  s.pad('vla', P, 60, 4, [0.95, 0.72], { a: 0.06 }).pad('vln', P, 67, 3, [0.8, 0.6], { a: 0.06 });
  s.bass('cb', P, 36, [1, 0.75]);
  s.arp('pno', P, 36, DROPS, 0.5, [0.85, 0.55], { ring: 2 });
  s.arp('spic', P.slice(0, -1), 47, '0213', 0.25, [0.74, 0.55]);
  P.slice(0, 7).forEach(({ b, len, c }) => s.add('gtr', b, close(c.bass, 40), len * 0.98, 0.46));
  s.add('gong', 0, 'gongfff', 8, 0.6).add('cym', 0, 'fff1', 8, 0.8).add('timp', 0, 36, 5, 1).add('timp', 12, 43, 4, 0.8).add('cym', 24, 'f1', 8, 0.66).add('timp', 24, 47, 4, 0.8);

  // IV – Nachhall: der Regen war nie weg. Das Klavier findet nur mit Lücken zurück
  s.part('Nachhall', { bars: 8, bpm: 84, from: 66, m: 3 });
  P = s.prog('Bm.6 Em.6 G.6 A.6');
  s.arp('pno', P.slice(0, 2), 47, '0...3...4...', 0.5, [0.44, 0.42], { ring: 3 });
  drops(0.75, 23, 0.36);
  s.arp('pno', P.slice(2), 45, '024.54', 0.5, [0.4, 0.42], { ring: 2 });
  s.mel('vc', 2, 'B2.6 -.1 E3.5 -.1 G3.4 A3.4', [0.52, 0.56, 0.54]);

  // V – Weitergehen: dieselbe Melodie in D-Dur, das Cello nimmt sie an die Hand. Bleibt auf einer Höhe, wird nur wärmer
  s.part('Weitergehen', { bars: 32, bpm: 90, m: 3, rit: 1.15, over: 3 });
  P = s.prog('D.3 A/C#.3 Bm.3 G.3 D/F#.3 Em.3 A.6 D.3 A/C#.3 Bm.3 F#m/A.3 G.3 D/F#.3 Em.3 A.3 Bm.3 G.3 D.3 A/C#.3 Bm.3 G.3 Em.3 A.3 D.3 A/C#.3 Bm.3 G.3 D/F#.3 G.3 A.3 A.3');
  s.arp('pno', P, 43, DROPS, 0.5, [0.34, 0.42], { ring: 2 });
  s.mel('vc', 0, 'F#4.2 E4.1 C#4.3 D4.1 E4.1 F#4.1 D4.2 B3.1 A3.2 D4.1 G4.2 F#4.1 E4.5 -.1', [0.52, 0.6, 0.46]);
  s.mel('vc', 24, 'F#4.2 A4.1 E4.3 F#4.1 E4.1 D4.1 C#4.3 B3.1 D4.1 G4.1 F#4.2 D4.1 E4.2 G4.1 E4.2 -.1', [0.54, 0.62, 0.5]);
  s.mel('solo', 48, 'F#5.2 D5.1 B4.3 D5.1 E5.1 F#5.1 E5.3 F#5.2 B5.1 A5.1 G5.2 E5.1 G5.1 B5.1 A5.2 C#5.1', [0.5, 0.62, 0.54]);
  s.mel('solo', 72, 'D5.2 F#5.1 E5.2 A5.1 F#5.1 B5.2 D6.1~ B5.1 G5.1 A5.2 F#5.1 G5.1 B5.1 D6.1 C#6.2 B5.1 A5.3', [0.56, 0.64, 0.56]);
  s.mel('vc', 48, 'D3.3 G3.3 F#3.3 E3.3 D3.3 B3.3 G3.3 A3.3 F#3.3 E3.3 D3.3 G3.3 A3.3 B3.3 A3.3 G3.3', [0.4, 0.46, 0.4]);
  s.pad('vla', P.slice(7), 57, 3, [0.24, 0.46], { a: 0.9 }).pad('vln', P.slice(15), 66, 3, [0.2, 0.42], { a: 1 });
  s.bass('cb', P.slice(15), 38, [0.34, 0.46]);

  // VI – Der Regen hört auf. H-Dur, ein ruhiger voller Klang, das Klavier darf stehen bleiben
  s.part('Es hört auf', { bars: 9, bpm: 74, m: 3, rit: 1.5, over: 9 });
  P = s.prog('G.6 A.6 B.15');
  s.arp('pno', P.slice(0, 2), 43, DROPS, 0.5, [0.4, 0.36], { ring: 2 });
  s.mel('solo', 0, 'B5.3 D6.2 B5.1 C#6.3 A5.2 E5.1 F#5.9 -.3', [0.56, 0.6, 0.34]);
  s.pad('vla', P, 58, 3, [0.46, 0.4], { a: 0.8, r: 2.5 }).pad('vln', P, 66, 3, [0.4, 0.34], { a: 0.8, r: 2.5 }).bass('cb', P, 38, [0.46, 0.4]);
  s.add('pno', 12, 'B2', 9, 0.42).add('pno', 12.5, 'F#3', 9, 0.32).add('pno', 13, 'B3', 9, 0.32).add('pno', 13.5, 'D#4', 9, 0.36).add('pno', 15, 'F#5', 8, 0.34).add('pno', 18, 'B5', 8, 0.3);
  return s.done();
}

// ====================================================================== Last Stand at Dawn
/** Keine Einleitung, kein Abschied: Der Angriff läuft schon. Dreimal reißt der Lärm ab und kommt härter zurück, der Puls steht nie still. Schluss auf dem letzten Schlag. */
function lastStandAtDawn() {
  const s = new Score('Last Stand at Dawn');
  const T1 = 'C5.3 D5.1 Eb5.2 D5.1 C5.1 Ab4.2 C5.2 B4.3 G4.1';
  const T2 = 'C5.2 G5.2 F5.1 Eb5.1 D5.1 C5.1 Ab4.1 C5.1 F5.1 Eb5.1 D5.2 B4.2';
  const HARM = 'Cm.4 Ab.4 Fm.4 G.4 Cm.4 Ab.4 Fm.4 G.4';
  let P;
  const drums = (bars, v0, v1) => {
    s.hits('bd', 0, bars, '9..5 ..8. 9... ..6.', ['f', 'mf1'], [v0, v1]);
    s.hits('toml', 0, bars, '.... 7... ..5. 7.55', ['v31', 'v41'], [v0, v1]);
    s.hits('taiko', 0, bars, '8... .... 7... ....', [48], [v0 * 0.8, v1 * 0.8]);
  };
  const chug = (v) =>
    P.forEach(({ b, len, c }) => {
      for (let x = 0; x < len; x += 4) {
        for (const y of [0, 0.75, 1.5]) s.add('gtr', b + x + y, close(c.bass, 38), 0.3, 0.6 * v, { mute: true });
        s.add('gtr', b + x + 2, close(c.bass, 38), 1.9, 0.66 * v);
      }
    });
  const fight = (v, low = 0) => {
    for (const [i, u, k] of [['vln', 0, 1], ['solo', 0, 0.9], ['tb', -12, 0.9], ['org', 0, 0.72], ['fl', 12, 0.55]]) s.mel(i, 0, T1, [0.92 * v * k, 0.96 * v * k, 0.9 * v * k], { up: u, ch: i === 'vln' ? 'top' : i, sw: i === 'org' ? null : undefined }).mel(i, 16, T2, [0.92 * v * k, 1 * v * k, 0.96 * v * k], { up: u, ch: i === 'vln' ? 'top' : i, sw: i === 'org' ? null : undefined });
    s.pad('org', P, 57 - low, 4, [0.66 * v, 0.72 * v], { sw: null }).bass('ped', P, 36, [0.8 * v, 0.85 * v], { sw: null });
    s.pad('choir', P, 63 - low, 4, [0.85 * v, 0.95 * v], { spread: 1.6, a: 0.08 }).pad('vla', P, 60 - low, 3, [0.78 * v, 0.85 * v], { a: 0.1 });
    s.arp('spic', P, 38, '0112', 0.25, [0.7 * v, 0.8 * v]).arp('spic', P, 48, '02321232', 0.5, [0.65 * v, 0.75 * v], { pan: 0.4 });
    chug(v);
    drums(8, 0.86 * v, 0.95 * v);
    s.hits('sn', 0, 8, '.... 9... .... 9..2', ['v91', 'v92'], [0.66 * v, 0.75 * v]).hits('hh', 0, 8, '5.3. 5.3. 5.3. 5.3.', ['v31', 'v32'], [0.36 * v, 0.4 * v]);
    for (const b of [0, 16]) s.add('timp', b, 36, 4, 0.95 * v).add('cym', b, b ? 'f1' : 'fff1', 8, 0.76 * v);
  };

  // I – Angriff: der erste Ton ist schon der volle
  s.part('Angriff', { bars: 8, bpm: 108 });
  P = s.prog(HARM);
  fight(0.92);
  s.add('gong', 0, 'gongfff', 8, 0.6);

  // II – Deckung: schlagartig nur Trommel und Atem; der Puls läuft weiter
  s.part('Deckung', { bars: 8, bpm: 108 });
  P = s.prog('Cm.16 Ab.8 G.8');
  s.add('bd', 0, 'f', 2, 0.6);
  s.hits('taiko', 0, 8, '5... ..3. 4... ....', [48], [0.62, 0.7]);
  s.arp('spic', P, 38, '0...0.1.0...2.1.', 0.25, [0.42, 0.54]);
  s.mel('tb', 8, 'G3.1.5 C4.2.5 Eb4.1.5 D4.2.5 -.4 C4.1.5 Ab3.2.5 B3.4', [0.58, 0.64, 0.58]);
  s.hits('sn', 24, 2, '1... 1.1. 1... 1.11', ['v31', 'v32'], [0.3, 0.4]);

  // III – Gegenschlag: der Chor ruft, Posaunen führen, andere Melodie
  s.part('Gegenschlag', { bars: 8, bpm: 112 });
  P = s.prog('Cm.4 Bb.4 Ab.4 G.4 Cm.4 Eb/Bb.4 Fm.4 G.4');
  P.forEach(({ b, c }, k) => {
    for (const x of k % 2 ? [0, 1.5, 3] : [0, 1.5, 2.5]) for (const n of [0, 1, 2]) s.add('choir', b + x, close(c.pcs[n], 62), 0.5, 0.95, { a: 0.03, r: 0.25, vowel: k % 2 ? 'e' : 'o', pan: n - 1 });
  });
  const CALL = 'C4.1.5 C4.0.5 Eb4.2 D4.1.5 Bb3.0.5 F4.2 Eb4.1.5 C4.0.5 Ab4.2 G4.3 -.1 G4.1.5 Eb4.0.5 C4.2 Bb3.1.5 Eb4.0.5 G4.2 Ab4.1 G4.1 F4.1 Eb4.1 D4.2 B3.2';
  s.mel('tb', 0, CALL, [1, 1, 1]).mel('vc', 0, CALL, [0.85, 0.9, 0.9]).mel('org', 0, CALL, [0.6, 0.66, 0.66], { sw: null });
  s.arp('spic', P, 38, '0112', 0.25, [0.74, 0.84]).arp('spic', P, 50, '2323', 0.25, [0.5, 0.66], { pan: 0.4 });
  s.bass('ped', P, 36, [0.8, 0.85], { sw: null }).bass('cb', P, 36, [0.85, 0.9]);
  chug(0.95);
  drums(8, 0.88, 0.95);
  s.add('timp', 0, 36, 4, 0.95).add('cym', 0, 'f1', 8, 0.7).add('timp', 16, 36, 4, 0.9);

  // IV – In der Kathedrale: Orgel allein, draußen schlägt es weiter
  s.part('In der Kathedrale', { bars: 8, bpm: 112 });
  P = s.prog('Ab.4 Eb/G.4 Fm.4 Cm.4 Db.4 Ab/C.4 G.8');
  s.mel('org', 0, 'C5.2 Eb5.2 Bb4.3 Eb5.1 Ab4.2 C5.2 G4.4 F5.2 Db5.2 Eb5.2 C5.2 D5.4 B4.3 -.1', [0.88, 0.96, 0.9], { sw: null });
  s.pad('org', P, 56, 3, [0.56, 0.62], { sw: null }).bass('ped', P, 36, [0.5, 0.56], { sw: null });
  s.hits('bd', 0, 8, '4... .... 3... ....', ['mf1', 'mp1'], [0.5, 0.6]);
  s.add('bell', 0, 60, 8, 0.4).add('bell', 16, 60, 8, 0.4);

  // V – Zweite Welle: eine Quarte höher
  s.part('Zweite Welle', { bars: 8, bpm: 114, key: 5 });
  P = s.prog(HARM);
  fight(0.96, 5);

  // VI – Eng: zwei Takte Luft, dann wird alles kürzer und schneller
  s.part('Atemzug', { bars: 2, bpm: 114 });
  s.hits('taiko', 0, 2, '6... ..4. 6... ..4.', [48], [0.5, 0.6]);
  s.hits('sn', 4, 1, '2.2. 3.3. 4.4. 5555', ['v31', 'v32'], [0.4, 0.8]);
  s.part('Eng', { bars: 8, bpm: 130, from: 118 });
  P = s.prog('Cm.2 Bb.2 Ab.2 G.2 Cm.2 Bb.2 Ab.2 G.2 Fm.2 Cm.2 Db.2 G.2 Fm.2 G.2 Ab.2 Bb.2');
  const CLIMB = 'C5.1 Eb5.1 D5.1 F5.1 Eb5.1 C5.1 D5.1 B4.1 C5.1 Eb5.1 D5.1 F5.1 Eb5.1 Ab5.1 G5.2 Ab5.1 F5.1 G5.1 Eb5.1 F5.1 Db5.1 D5.1 G5.1 Ab5.1 C6.1 B5.1 G5.1 C6.2 D6.2';
  for (const [i, up, v] of [['vln', 0, 1], ['solo', 0, 0.9], ['tb', -12, 0.95], ['org', 0, 0.7]]) s.mel(i, 0, CLIMB, [0.9 * v, 1 * v, 1 * v], { up, ch: i === 'vln' ? 'top' : i, sw: null });
  s.pad('choir', P, 62, 4, [0.8, 1], { spread: 1.6, a: 0.06, r: 0.5 }).pad('vla', P, 59, 3, [0.8, 0.9], { a: 0.08 }).pad('org', P, 57, 3, [0.6, 0.74], { sw: null });
  s.bass('ped', P, 36, [0.82, 0.9], { sw: null }).arp('spic', P, 38, '0112', 0.25, [0.76, 0.88]);
  P.forEach(({ b, c }) => s.add('gtr', b, close(c.bass, 38), 1.9, 0.62));
  s.hits('bd', 0, 8, '9... 7... 9... 7.7.', ['f', 'mf1'], [0.9, 1]).hits('sn', 0, 8, '..7. ..7. ..7. ..77', ['v91', 'v92'], [0.66, 0.8]).hits('toml', 0, 8, '.5.5 .5.5 .5.5 .5.5', ['v31', 'v41'], [0.6, 0.8]);

  // VII – Morgen: C-Dur mit allem, was noch steht. Der letzte Schlag ist das Ende
  s.part('Morgen', { bars: 8, bpm: 116 });
  P = s.prog('C.4 G/B.4 Am.4 F.4 C/G.4 Ab.4 Bb.8');
  const SUN = 'C5.3 D5.1 E5.2 D5.1 B4.1 C5.2 E5.2 A5.3 G5.1 G5.2 C6.2 C6.1 Bb5.1 Ab5.1 Eb5.1 F5.2 Bb5.2 D6.3 Bb5.1';
  for (const [i, up, v] of [['vln', 0, 1], ['solo', 0, 0.95], ['tb', -12, 0.95], ['org', 0, 0.78], ['fl', 12, 0.55]]) s.mel(i, 0, SUN, [1 * v, 1 * v, 1 * v], { up, ch: i === 'vln' ? 'top' : i, sw: i === 'org' ? null : undefined });
  s.pad('org', P, 58, 4, [0.74, 0.8], { sw: null }).bass('ped', P, 36, [0.88, 0.95], { sw: null }).bass('cb', P, 36, [0.9, 0.95]);
  s.pad('choir', P, 64, 4, [0.95, 1], { spread: 1.6, a: 0.08 }).pad('vla', P, 60, 4, [0.85, 0.95], { a: 0.1 });
  s.arp('spic', P, 48, '02321232', 0.5, [0.8, 0.9]);
  P.forEach(({ b, len, c }) => s.add('gtr', b, close(c.bass, 38), len * 0.98, 0.64));
  drums(8, 0.95, 1);
  s.hits('sn', 0, 8, '.... 9... .... 9..2', ['v91', 'v92'], [0.75, 0.85]);
  for (const b of [0, 8, 16, 24]) s.add('timp', b, b === 24 ? 46 : 36, 4, 1).add('cym', b, b % 16 ? 'f1' : 'fff1', 8, 0.78);
  s.add('timpr', 28, 43, 3.9, 0.8, { sw: [0.5, 0.8, 1.2] });
  s.add('bell', 0, 72, 8, 0.6).add('bell', 16, 67, 8, 0.6);

  s.part('Der letzte Schlag', { bars: 1, bpm: 100, m: 6 });
  for (const [k, n] of [48, 55, 60, 64, 67, 72].entries()) s.add('org', 0, n, 0.7, 0.8, { r: 0.4 }).add('choir', 0, 55 + [0, 5, 9, 12, 17, 21][k], 0.7, 0.9, { a: 0.03, r: 0.3, pan: k / 3 - 1 });
  s.add('ped', 0, 36, 0.7, 0.95).add('tb', 0, 60, 0.6, 1).add('gtr', 0, 36, 0.6, 0.66).add('vln', 0, 72, 0.6, 1, { ch: 'top' });
  s.add('bd', 0, 'ff', 4, 1).add('timp', 0, 36, 4, 1).add('taiko', 0, 48, 2, 0.9).add('cym', 0, 'fff1', 8, 0.8).add('gong', 0, 'gongfff', 8, 0.7);
  return s.done();
}

export const SCORES = { 'The Weight of Silence': weightOfSilence, 'Rain on Empty Graves': rainOnEmptyGraves, 'Last Stand at Dawn': lastStandAtDawn, ...ADVENTURE_SCORES };

/** Ausgleich in dB (gemessen), damit alle Stücke der Sammlung ähnlich laut wirken */
const TRIM = { 'Last Stand at Dawn': -1.5 };

const made = new Map();
/** fertige Partitur (wird nur einmal geschrieben) oder null */
export function scoreOf(title) {
  if (!SCORES[title]) return null;
  if (!made.has(title)) made.set(title, { ...SCORES[title](), trim: TRIM[title] ?? 0 });
  return made.get(title);
}
