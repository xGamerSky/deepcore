/**
 * Durchkomponierte Stücke für den Abenteuermodus (EP "Hearth & Hollow"). Auch hier hat jedes eine eigene Form:
 *   Lanterns of the Old Village  kehrt wieder: ein Tanz, zu dem man zwischen zwei ruhigen Erzählungen immer zurückkommt
 *   Where the Road Goes          steigt: beginnt mit Schritten, jede Landschaft liegt höher und weiter, nach einer Rast kommt das weite Land, der Schluss bleibt offen
 *   Below the Sealed Gate        kreist: immer derselbe Bass, vor und hinter dem Tor, und jedes Mal ist etwas anderes mit im Raum
 *   Crown of Embers              jagt: greift immer höher an, zieht sich erst kurz vor dem Ende zurück und kommt dann mit allem wieder
 */
import { Score, close } from './Score.js';

// ====================================================================== Lanterns of the Old Village
function lanterns() {
  const s = new Score('Lanterns of the Old Village');
  const DANCE = 'D5.1 G5.1 A5.1 B5.2 G5.1 A5.1.5 G5.0.5 E5.1 D5.3 E5.1 G5.1 A5.1 B5.1.5 A5.0.5 G5.1 A5.2 F#5.1 A5.2 -.1 D5.1 G5.1 A5.1 B5.2 D6.1 C6.1.5 B5.0.5 A5.1 G5.2 E5.1 D5.1 G5.1 B5.1 A5.1.5 G5.0.5 F#5.1 G5.4 -.2';
  const HARM = 'G.6 C.3 G/B.3 C.3 Em.3 D.6 G.3 Em.3 Am.3 C.3 G/D.3 D.3 G.6';
  let P;
  /** Zither und Klavier: Bass auf eins, zwei leichte Schläge danach */
  const sway = (v) => {
    for (const { b, len, c } of P)
      for (let x = 0; x < len; x += 3) {
        s.add('tranh', b + x, close(c.bass, 50), 2.6, v);
        for (const y of [1, 2]) for (const n of [0, 1, 2]) s.add('tranh', b + x + y + n * 0.03, close(c.pcs[n], 66), 1.2, v * (y === 1 ? 0.62 : 0.5));
      }
  };

  // I – Eine Flöte auf dem Dorfplatz
  s.part('Dorfplatz', { bars: 16, bpm: 128, m: 3 });
  P = s.prog(HARM);
  sway(0.56);
  s.mel('rec', 0, DANCE, [0.58, 0.68, 0.56]);

  // II – Die Geige steigt ein, jemand klopft auf ein Fass
  s.part('Tanz', { bars: 16, bpm: 132, m: 3 });
  P = s.prog(HARM);
  sway(0.6);
  s.mel('rec', 0, DANCE, [0.62, 0.72, 0.62]).mel('solo', 0, DANCE, [0.6, 0.74, 0.6], { up: -12 });
  s.mel('vc', 0, 'G2.3 B2.3 C3.3 B2.3 C3.3 E3.3 D3.3 D3.3 G2.3 E3.3 A2.3 C3.3 D3.3 D3.3 G2.5 -.1', [0.58, 0.64, 0.56]);
  s.hits('toml', 0, 16, '7... .... 3... 6... ..3. 4...', ['v31', 'v41'], [0.4, 0.46]).hits('hh', 0, 16, '.... 4... 4.2.', ['v31', 'v32'], [0.3, 0.34]);

  // III – Der Alte am Brunnen erzählt; niemand tanzt mehr
  s.part('Am Brunnen', { bars: 16, bpm: 104, m: 3, rit: 1.3 });
  P = s.prog('Em.6 Am.3 Em.3 G.3 D/F#.3 Em.6 Am.6 D.3 G.3 Em.3 D.3 Em.6');
  s.mel('vc', 0, 'E3.2 G3.1 B3.3 A3.1.5 G3.0.5 F#3.1 E3.3 G3.2 B3.1 D4.2 C4.1 B3.4 -.2 C4.2 B3.1 A3.2 G3.1 F#3.1 G3.1 A3.1 B3.3 E3.1 G3.1 B3.1 A3.2 F#3.1 E3.4 -.2', [0.56, 0.68, 0.48]);
  s.arp('pno', P, 40, '0.2.3.', 0.5, [0.36, 0.3], { ring: 3 });

  // IV – Und noch einmal, jetzt alle
  s.part('Alle tanzen', { bars: 16, bpm: 138, m: 3 });
  P = s.prog(HARM);
  sway(0.66);
  for (const [i, up, v, ch] of [['vln', 0, 0.9, 'top'], ['solo', 0, 1, 'solo'], ['fl', 12, 0.6, 'fl']]) s.mel(i, 0, DANCE, [0.78 * v, 0.9 * v, 0.8 * v], { up, ch });
  s.pad('vla', P, 60, 3, [0.56, 0.62], { a: 0.1 }).bass('cb', P, 38, [0.66, 0.72]);
  s.mel('tb', 0, 'G3.3 D4.3 C4.3 B3.3 C4.3 B3.3 A3.3 D4.3 G3.3 B3.3 C4.3 E4.3 D4.3 C4.3 B3.5 -.1', [0.46, 0.56, 0.5]);
  s.hits('toml', 0, 16, '9... ..4. 5... 8... 4.4. 6...', ['v31', 'v41'], [0.6, 0.7]).hits('sn', 0, 16, '.... 5... 5..2', ['v31', 'v32'], [0.34, 0.4]).hits('hh', 0, 16, '5... 5.3. 5.3.', ['v31', 'v32'], [0.4, 0.46]);

  // V – Die Laternen gehen aus, eine nach der anderen (C-Dur)
  s.part('Laternen', { bars: 12, bpm: 92, m: 3 });
  P = s.prog('C.6 Am.6 F.6 G.6 C.6 Dsus.3 D.3');
  ['E5', 'G4', 'C5', 'E4', 'A4', 'C5', 'G4', 'D5', 'E5', 'G4', 'A4', 'F#4'].forEach((n, k) => s.add('bell', k * 3, n, 5, 0.64 - k * 0.014));
  s.mel('rec', 6, 'E5.2 D5.1 C5.3 A4.2 C5.1 D5.3 B4.2 D5.1 E5.4 -.2 D5.6', [0.44, 0.52, 0.42]);

  // VI – Heimweg: das Klavier summt den Tanz noch einmal, ganz nah und langsam
  s.part('Heimweg', { bars: 16, bpm: 108, m: 3, rit: 1.5, over: 6 });
  P = s.prog(HARM);
  s.mel('pno', 0, DANCE, [0.48, 0.56, 0.44], { sw: null, leg: 1.3, ch: 'pnoL' });
  s.arp('pno', P, 43, '0.2.4.', 0.5, [0.34, 0.32], { ring: 3 });
  s.pad('vla', P.slice(6), 57, 3, [0.3, 0.38], { a: 0.8 });
  s.mel('solo', 24, 'B4.3 G4.3 E5.3 E4.3 G4.3 F#4.3 G4.5 -.1', [0.42, 0.5, 0.4]);
  return s.done();
}

// ====================================================================== Where the Road Goes
function road() {
  const s = new Score('Where the Road Goes');
  const WALK = 'A4.1 D5.1 E5.2 F#5.1.5 E5.0.5 D5.1 B4.1 C5.2 G4.2 A4.3.5 -.0.5 B4.1 D5.1 G5.2 F#5.1.5 E5.0.5 D5.2 E5.2 C5.1 E5.1 D5.3 -.1';
  const HARM = 'D.4 Bm.4 C.4 D.4 G.4 D/F#.4 C.4 D.4';
  const RIVER = 'F#5.2 E5.1 D5.1 C#5.2 A4.2 B4.1 C#5.1 D5.1 F#5.1 E5.3.5 -.0.5 G5.2 F#5.1 E5.1 D5.2 B4.2 A4.1 B4.1 C#5.1 E5.1 D5.3 -.1';
  let P;
  /** Schritte: links, rechts */
  const steps = (bars, v0, v1) => s.hits('toml', 0, bars, '7... 4... 6... 4.2.', ['v31', 'v41'], [v0, v1]);

  // I – Schritte vor der Tür
  s.part('Vor der Tür', { bars: 4, bpm: 100 });
  P = s.prog('D.8 C.4 D.4');
  s.arp('tranh', P, 50, '0.2.3.2.', 0.5, [0.38, 0.44], { ring: 2 });
  steps(4, 0.2, 0.28);

  // II – Feldweg
  s.part('Feldweg', { bars: 8, bpm: 102 });
  P = s.prog(HARM);
  s.arp('tranh', P, 50, '0.2.3.2.', 0.5, [0.44, 0.48], { ring: 2 });
  s.mel('rec', 0, WALK, [0.52, 0.62, 0.54]);
  steps(8, 0.28, 0.32);

  // III – Am Fluss: das Wasser läuft mit
  s.part('Am Fluss', { bars: 8, bpm: 104 });
  P = s.prog('Bm.4 F#m.4 G.4 A.4 Em.4 G.4 A.4 D.4');
  s.arp('pno', P, 43, '02345432', 0.5, [0.44, 0.48], { ring: 2.5 });
  s.mel('solo', 0, RIVER, [0.56, 0.68, 0.58]);
  s.mel('vc', 0, 'B2.4 F#3.4 G3.4 A3.4 E3.4 G3.4 A3.4 D3.3.5 -.0.5', [0.48, 0.54, 0.48]);

  // IV – Durch den Wald: dunkler, einen Ton höher, das Horn ruft von weit her
  s.part('Durch den Wald', { bars: 8, bpm: 104, key: 2 });
  P = s.prog('Dm.4 Bb.4 C.4 Dm.4 Gm.4 Dm/F.4 C.4 D.4');
  s.mel('tb', 0, 'A3.1 D4.1 E4.2 F4.1.5 E4.0.5 D4.1 Bb3.1 C4.2 G3.2 A3.3.5 -.0.5 Bb3.1 D4.1 G4.2 F4.1.5 E4.0.5 D4.2 E4.2 C4.1 E4.1 D4.3 -.1', [0.6, 0.72, 0.62]);
  s.pad('vla', P, 57, 4, [0.48, 0.6], { a: 0.3 }).bass('cb', P, 36, [0.52, 0.6]);
  s.arp('spic', P, 48, '0.2.3.2.', 0.5, [0.44, 0.54]);
  steps(8, 0.36, 0.46);

  // V – Auf der Anhöhe: zum ersten Mal sieht man weit
  s.part('Anhöhe', { bars: 8, bpm: 106, key: 5 });
  P = s.prog(HARM);
  for (const [i, up, v, ch] of [['vln', 0, 1, 'top'], ['solo', 0, 0.85, 'solo'], ['tb', -24, 0.8, 'tb']]) s.mel(i, 0, WALK, [0.72 * v, 0.84 * v, 0.76 * v], { up, ch });
  s.pad('vla', P, 56, 4, [0.64, 0.7], { a: 0.15 }).bass('cb', P, 36, [0.68, 0.74]);
  s.arp('spic', P, 48, '02321232', 0.5, [0.56, 0.64]).arp('pno', P, 38, '0.2.3.4.', 0.5, [0.5, 0.56], { ring: 2 });
  steps(8, 0.52, 0.6);
  s.add('timp', 0, 43, 4, 0.7).add('cym', 0, 'f1', 8, 0.5);

  // VI – Rast: der Rucksack liegt im Gras, einer pfeift vor sich hin
  s.part('Rast', { bars: 5, bpm: 88, key: 5 });
  P = s.prog('G.4 D/F#.4 Em.4 Asus.8');
  s.arp('tranh', P, 45, '0..2..3.', 0.5, [0.42, 0.34], { ring: 3 });
  s.mel('rec', 2, 'B4.1 D5.1 F#5.1.5 E5.0.5 D5.2 G5.1.5 F#5.0.5 E5.2 D5.1 E5.4 -.3', [0.44, 0.52, 0.42]);

  // VII – Weites Land: Fluss und Weg zugleich, alles klingt
  s.part('Weites Land', { bars: 16, bpm: 110, key: 5 });
  P = s.prog(HARM + ' Bm.4 F#m.4 G.4 A.4 Em.4 G.4 A.4 D.4');
  for (const [i, up, v, ch] of [['vln', 0, 1, 'top'], ['fl', 12, 0.6, 'fl'], ['tb', -24, 0.95, 'tb']]) s.mel(i, 0, WALK, [0.84 * v, 0.94 * v, 0.88 * v], { up, ch }).mel(i, 32, RIVER, [0.88 * v, 1 * v, 0.96 * v], { up, ch });
  s.mel('vc', 0, 'F#3.4 D3.4 E3.4 F#3.4 B3.4 A3.4 G3.4 F#3.4', [0.74, 0.8, 0.78]).mel('solo', 32, WALK, [0.6, 0.66, 0.62], { up: -12 });
  s.pad('choir', P, 60, 4, [0.62, 0.8], { spread: 1.5, a: 0.2 }).pad('vla', P, 56, 4, [0.72, 0.84], { a: 0.12 }).bass('cb', P, 36, [0.78, 0.88]);
  s.arp('spic', P, 48, '02321232', 0.5, [0.66, 0.78]);
  s.hits('toml', 0, 16, '8... 4... 7... 5.4.', ['v31', 'v41'], [0.64, 0.8]).hits('bd', 0, 16, '8... .... 6... ....', ['mf1'], [0.6, 0.76]).hits('sn', 0, 16, '.... 6... .... 6..2', ['v61', 'v62'], [0.36, 0.5]);
  for (const b of [0, 16, 32, 48]) s.add('timp', b, 43, 4, 0.8).add('cym', b, 'f1', 8, 0.56);

  // VIII – Und weiter: kein Schlussakkord, der letzte Klang zeigt nach vorn
  s.part('Und weiter', { bars: 4, bpm: 110, key: 5 });
  P = s.prog('C.4 G/B.4 Asus.8');
  for (const [i, up, v, ch] of [['vln', 0, 1, 'top'], ['fl', 12, 0.6, 'fl'], ['tb', -24, 1, 'tb']]) s.mel(i, 0, 'G5.2 E5.1 G5.1 A5.2 G5.2 A5.7.5 -.0.5', [0.96 * v, 1 * v, 1 * v], { up, ch });
  s.pad('choir', P, 62, 4, [0.86, 0.95], { spread: 1.5, a: 0.1 }).pad('vla', P, 56, 4, [0.9, 0.95], { a: 0.1 }).bass('cb', P, 36, [0.9, 0.95]);
  s.arp('spic', P, 48, '02321232', 0.5, [0.8, 0.9]).hits('toml', 0, 4, '8... 4... 7... 5.4.', ['v31', 'v41'], [0.8, 0.9]);
  s.add('timp', 0, 41, 4, 0.8).add('timpr', 8, 38, 7, 0.7, { sw: [0.6, 0.85, 1.1] }).add('cym', 8, 'cresc4s', 8, 0.6);
  return s.done();
}

// ====================================================================== Below the Sealed Gate
function gate() {
  const s = new Score('Below the Sealed Gate');
  const GROUND = 'C2.3 Eb2.1 Db2.4 Ab1.3 Bb1.1 G1.3.5 -.0.5';
  const HARM = 'Cm.4 Db.4 Ab.4 G.4';
  const round = (name, v, bpm = 60, o = {}) => {
    s.part(name, { bars: 4, bpm, ...o });
    s.mel('cb', 0, GROUND, [v, v * 1.05, v * 0.9]);
    return s.prog(HARM);
  };
  let P;
  // I – Vor dem Tor: jemand hat etwas in den Stein geritzt
  round('Inschriften', 0.56);
  s.mel('vc', 0, 'G3.2 Ab3.1 G3.1 F3.3 Ab3.1 C4.2 Eb4.1~ C4.1 B3.3 -.1', [0.56, 0.7, 0.5]);
  s.add('bell', 7, 'F4', 6, 0.3).add('bell', 15, 'G4', 6, 0.3);

  // II – Das Tor fällt zu: ein einziges Mal der volle Klang
  P = round('Das Tor', 0.95, 62);
  s.pad('org', P, 58, 4, [0.8, 0.86], { sw: null }).bass('ped', P, 36, [0.85, 0.9], { sw: null });
  s.pad('choir', P, 62, 4, [0.85, 0.95], { spread: 1.6, a: 0.12 }).pad('vla', P, 60, 4, [0.74, 0.8], { a: 0.15 });
  s.mel('tb', 0, 'G3.3 C4.1 F4.3 Db4.1 Eb4.2 C4.2 D4.2 B3.2', [0.9, 1, 0.92]).mel('vln', 0, 'G4.3 C5.1 F5.3 Db5.1 Eb5.2 C5.2 D5.2 B4.2', [0.84, 0.94, 0.86], { ch: 'top' });
  for (const b of [0, 4, 8, 12]) s.add('timp', b, [36, 37, 32, 31][b / 4], 4, 0.85).add('bd', b, 'f', 4, 0.8);
  s.add('gong', 0, 'gongfff', 10, 0.6).add('cym', 0, 'fff1', 8, 0.6).add('bell', 0, 'C5', 8, 0.5).add('bell', 8, 'Ab4', 8, 0.5);

  // III – Die Stufen hinab, im Dunkeln
  round('Die Stufen', 0.62);
  s.add('gong', 0, 'gongmf', 10, 0.5).add('timp', 8, 32, 4, 0.36);

  // IV – Stehen bleiben. Nur das Klavier traut sich noch
  s.part('Angehaltener Atem', { bars: 4, bpm: 56 });
  for (const [b, n, v] of [[1, 'C3', 0.60], [2, 'G4', 0.54], [3.5, 'Eb5', 0.56], [5, 'Db3', 0.58], [6.5, 'F5', 0.54], [9, 'Ab2', 0.58], [10.5, 'C5', 0.54], [13, 'G2', 0.58], [14, 'B4', 0.56]]) s.add('pno', b, n, 5, v);
  s.mel('vc', 0, 'C3.8 G2.8', [0.42, 0.46, 0.4]);

  // V – Tropfen: Glocken, weit weg
  round('Tropfen', 0.66);
  for (const [b, n, v] of [[1.5, 'Eb5', 0.66], [3, 'C5', 0.54], [5.5, 'F5', 0.66], [8.5, 'Eb5', 0.62], [10, 'C5', 0.54], [12.5, 'D5', 0.66], [14.5, 'B4', 0.54]]) s.add('bell', b, n, 6, v);

  // VI – Stimmen hinter der Wand
  P = round('Hinter der Wand', 0.6);
  s.pad('choir', P, 58, 3, [0.4, 0.56], { spread: 1.6, a: 1 });
  s.mel('rec', 1, 'G4.1.5 C5.0.5~ Eb5.2 -.0.5 Db5.1.5 F5.2 -.1 Eb5.1 C5.2 -.1 B4.2.5 -.0.5', [0.5, 0.6, 0.46]);

  // VII – Derselbe Bass, langsamer: es geht weiter nach unten
  P = round('Weiter hinab', 0.66, 54, { rit: 1.3 });
  s.pad('vla', P, 55, 3, [0.5, 0.36], { a: 0.8 });
  s.add('bell', 6, 'F5', 6, 0.34).add('bell', 14, 'G4', 8, 0.36);

  // VIII – Etwas kommt näher. Kein Schluss, es hört einfach auf
  P = round('Etwas kommt näher', 0.86, 66);
  s.arp('spic', P, 48, '0102010301020104', 0.25, [0.62, 0.9]).pad('vla', P, 56, 4, [0.4, 0.8], { a: 0.5 });
  s.hits('taiko', 0, 4, '8... ..5. 7... ....', [48], [0.66, 0.95]).hits('toml', 0, 4, '.... ..4. .... 6.45', ['v31', 'v41'], [0.5, 0.75]);
  s.mel('tb', 0, 'C3.3 Eb3.1 Db3.4 Ab3.3 Bb3.1 B3.3.5 -.0.5', [0.66, 0.9, 1]);
  s.add('timpr', 12, 43, 3.8, 0.7, { sw: [0.4, 0.8, 1.1] });
  return s.done();
}

// ====================================================================== Crown of Embers
function crown() {
  const s = new Score('Crown of Embers');
  const THEME = 'G3.1.5 Bb3.1.5 D4.1 C4.1.5 Bb3.1.5 A3.1 G3.1.5 D4.1.5 F4.1 Eb4.3 D4.1 C4.1.5 Eb4.1.5 G4.1 F4.1.5 Eb4.1.5 D4.1 Eb4.1.5 C4.1.5 G3.1 D4.3.5 -.0.5';
  const HARM = 'Gm.4 F.4 Bb.4 Eb.4 Cm.4 Bb.4 Cm.4 D.4';
  const CHASE = 'D5.1 G5.1 Bb5.1.5 A5.0.5 G5.1 F5.1 Eb5.2 C5.1 Eb5.1 G5.1.5 F5.0.5 Eb5.1 C5.1 D5.2 Bb4.1 D5.1 G5.1.5 A5.0.5 Bb5.1 C6.1 D6.2 C6.1 Bb5.1 A5.1 G5.1 F#5.4';
  const CHASE_H = 'Gm.4 Eb.4 Cm.4 Gm/Bb.4 Gm.4 Bb.4 Cm.4 D.4';
  const CROWN = 'Bb4.4 G4.2 Bb4.2 Eb5.4 D5.2 C5.2 Bb4.2 C5.2 D5.2 F5.2 Eb5.2 C5.2 D5.4';
  const CROWN_H = 'Eb.4 Eb/G.4 Cm.4 Bb.4 Eb.4 Bb/D.4 Cm.4 D.4';
  let P;
  /** 3 + 3 + 2 */
  const drums = (bars, v0, v1) => {
    s.hits('taiko', 0, bars, '9..3 ..8. ..3. 7.4.', [48], [v0, v1]);
    s.hits('bd', 0, bars, '9... ..8. .... 7...', ['f', 'mf1'], [v0, v1]);
    s.hits('toml', 0, bars, '...5 ...4 .5.. ..56', ['v31', 'v41'], [v0 * 0.8, v1 * 0.8]);
  };
  const theme = (v) => {
    P = s.prog(HARM);
    for (const [i, up, k] of [['tb', 0, 1], ['vc', 0, 0.95], ['org', 0, 0.55]]) s.mel(i, 0, THEME, [0.9 * v * k, 1 * v * k, 0.95 * v * k], { up, sw: i === 'org' ? null : undefined });
    s.arp('spic', P, 43, '0120210201202102', 0.25, [0.66 * v, 0.78 * v]).bass('cb', P, 36, [0.85 * v, 0.9 * v]);
    drums(8, 0.84 * v, 0.94 * v);
    s.add('timp', 0, 43, 4, 0.9 * v).add('cym', 0, 'f1', 8, 0.6 * v).add('timp', 16, 36, 4, 0.8 * v);
  };
  const chase = (v) => {
    P = s.prog(CHASE_H);
    for (const [i, up, k, ch] of [['vln', 0, 1, 'top'], ['solo', 0, 0.9, 'solo'], ['fl', 12, 0.5, 'fl']]) s.mel(i, 0, CHASE, [0.86 * v * k, 1 * v * k, 0.94 * v * k], { up, ch });
    s.arp('spic', P, 43, '0123', 0.25, [0.68 * v, 0.8 * v]).pad('vla', P, 60, 4, [0.68 * v, 0.76 * v], { a: 0.1 }).bass('cb', P, 36, [0.85 * v, 0.92 * v]);
    drums(8, 0.8 * v, 0.95 * v);
    s.hits('sn', 0, 8, '.... 9... .... 9.23', ['v91', 'v92'], [0.56 * v, 0.7 * v]);
  };
  const crownPart = (v) => {
    P = s.prog(CROWN_H);
    for (const [i, up, k, ch] of [['vln', 0, 1, 'top'], ['fl', 12, 0.6, 'fl'], ['tb', -12, 1, 'tb'], ['org', 0, 0.75, 'org']]) s.mel(i, 0, CROWN, [0.95 * v * k, 1 * v * k, 0.95 * v * k], { up, ch, sw: i === 'org' ? null : undefined });
    s.pad('choir', P, 62, 4, [0.95 * v, 1 * v], { spread: 1.6, a: 0.08 }).pad('org', P, 56, 3, [0.55 * v, 0.6 * v], { sw: null }).bass('ped', P, 36, [0.85 * v, 0.9 * v], { sw: null });
    s.hits('bd', 0, 8, '9... .... .... ..6.', ['ff', 'f'], [0.9 * v, 0.95 * v]).hits('sn', 0, 8, '.... .... 9... ....', ['v91', 'v92'], [0.7 * v, 0.76 * v]);
    for (const b of [0, 8, 16, 24]) s.add('timp', b, b % 16 ? 36 : 39, 4, 0.9 * v).add('cym', b, b % 16 ? 'f1' : 'fff1', 8, 0.66 * v);
    s.add('bell', 0, 63, 8, 0.55 * v).add('bell', 16, 63, 8, 0.5 * v);
  };

  // I – Es steht auf: Gong, Trommeln, der Chor stößt Silben aus
  s.part('Es steht auf', { bars: 8, bpm: 138 });
  P = s.prog('Gm.8 Eb.8 Cm.8 D.8');
  s.add('gong', 0, 'gongfff', 10, 0.7).add('cym', 0, 'fff1', 8, 0.7);
  drums(8, 0.8, 0.95);
  P.forEach(({ b, c }) => {
    for (const x of [0, 1.5, 3, 4, 5.5, 7]) for (const n of [0, 1, 2]) s.add('choir', b + x, close(c.pcs[n], 60), 0.5, 0.9, { a: 0.03, r: 0.25, vowel: x % 4 ? 'e' : 'o', pan: n - 1 });
  });
  s.bass('cb', P, 36, [0.8, 0.9]).arp('spic', P, 43, '0010001000100102', 0.25, [0.6, 0.8]);

  // II – Der Angriff
  s.part('Angriff', { bars: 8, bpm: 140 });
  theme(0.95);

  // III – Ihr rennt, IV – die Krone brennt
  s.part('Die Jagd', { bars: 8, bpm: 144 });
  chase(0.95);
  s.part('Die Krone', { bars: 8, bpm: 138 });
  crownPart(0.96);

  // V – Zorn: der Angriff noch einmal, einen Ganzton höher und schneller
  s.part('Zorn', { bars: 8, bpm: 146, key: 2 });
  theme(1);
  P.forEach(({ b, c }) => {
    for (const x of [0, 1.5, 3]) s.add('gtr', b + x, close(c.bass, 38), x === 3 ? 0.9 : 1.4, 0.6);
  });

  // VI – Glut: es zieht sich zurück und lauert. Der Puls bleibt, sonst fast nichts
  s.part('Glut', { bars: 12, bpm: 134 });
  P = s.prog('Gm.16 Eb.16 D.16');
  s.arp('spic', P, 43, '0.....0.....0.0.', 0.25, [0.4, 0.56]);
  s.mel('solo', 4, 'D5.3 Eb5.1~ D5.4 Bb4.3 C5.1 A4.4 -.4 -.4 G5.3 F5.1 Eb5.4 -.4 D5.3 F#5.1 A5.6', [0.42, 0.5, 0.6]);
  s.add('bell', 0, 67, 8, 0.36).add('bell', 16, 63, 8, 0.36).add('bell', 32, 62, 8, 0.4);
  s.hits('taiko', 36, 3, '4... ..3. 4... 5.5.', [48], [0.5, 0.9]);
  s.add('timpr', 42, 38, 5.8, 0.8, { sw: [0.3, 0.7, 1.1] });

  // VII – und es war nur ein Atemholen
  s.part('Letzte Jagd', { bars: 8, bpm: 150, key: 2 });
  chase(1);
  s.pad('choir', P, 62, 4, [0.8, 0.95], { spread: 1.6, a: 0.08 });
  s.part('Die Krone fällt', { bars: 8, bpm: 134, key: 2, rit: 1.3 });
  crownPart(1);

  // VIII – ein Schlag
  s.part('Ein Schlag', { bars: 1, bpm: 100, key: 2 });
  for (const n of [55, 58, 62, 67]) s.add('org', 0, n, 1, 0.8, { r: 0.5 }).add('choir', 0, n, 1, 0.9, { a: 0.03, r: 0.5 });
  s.add('tb', 0, 55, 0.9, 1).add('ped', 0, 43, 1, 0.9).add('vln', 0, 79, 0.9, 1, { ch: 'top' });
  s.add('bd', 0, 'ff', 4, 1).add('timp', 0, 43, 4, 1).add('gong', 0, 'gongfff', 8, 0.7).add('cym', 0, 'fff1', 8, 0.7);
  return s.done();
}

export const ADVENTURE_SCORES = { 'Lanterns of the Old Village': lanterns, 'Where the Road Goes': road, 'Below the Sealed Gate': gate, 'Crown of Embers': crown };
