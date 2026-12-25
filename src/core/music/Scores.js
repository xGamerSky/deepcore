/**
 * Durchkomponierte Stücke: Jedes erzählt eine kleine Geschichte zu seinem Titel. Kein Abschnitt wiederholt sich
 * unverändert – Tempo, Tonart, Besetzung und Lautstärke folgen der Handlung, dazwischen steht echte Stille.
 * Gespielt mit Aufnahmen echter Instrumente (Samples.js) und einigen erzeugten Klängen (Stage.js).
 */
import { Score, close } from './Score.js';

/** alle paar Schläge ein Herzschlag */
const heart = (s, from, to, v0, v1, every = 4) => {
  for (let b = from; b < to; b += every) {
    const v = v0 + ((v1 - v0) * (b - from)) / (to - from);
    s.add('bd', b, 'mp1', 1, v, { tight: true }).add('bd', b + 0.55, 'mp1', 1, v * 0.62, { tight: true });
  }
};

// ====================================================================== The Weight of Silence
/** Einer trägt eine Last, von der niemand wissen darf. Erinnerung an früher – dann bricht alles heraus. Am Ende bleibt der Satz unvollendet. */
function weightOfSilence() {
  const s = new Score('The Weight of Silence');
  const T1 = 'A4.1.5 D5.0.5~ F5.2 E5.1 D5.3 G4.1 Bb4.1 D5.1.5 C5.0.5 C#5.1 A4.2.5 -.0.5';
  const T2 = 'A4.1.5 D5.0.5~ A5.2 G5.1 F5.2 C5.1 Bb4.1 D5.1 C#5.1 E5.1 D5.3.5 -.0.5';

  // I – Stille: eine Glocke, Wind, ein Atemzug auf der Flöte
  s.part('Stille', { bars: 7, bpm: 52 });
  s.add('bonsho', 0, 38, 8, 0.6).add('gong', 0, 'gongmf', 8, 0.24);
  s.add('air', 0, 0, 28, 0.5).add('drone', 4, 38, 26, 0.5);
  s.mel('rec', 6, 'A4.1.5 D5.0.5~ F5.3.5', [0.4, 0.55, 0.3], { late: 0.03 }).mel('breath', 6, 'A4.1.5 D5.0.5~ F5.3.5', [0.4, 0.5, 0.3]);
  s.mel('rec', 14, 'E5.1 D5.4', [0.42, 0.4, 0.2]).mel('breath', 14, 'E5.1 D5.4', [0.4, 0.4, 0.2]);
  s.add('tranh', 12, 50, 4, 0.4).add('tranh', 12.5, 57, 4, 0.3).add('tranh', 20, 45, 4, 0.4).add('tranh', 20.5, 52, 4, 0.3).add('tranh', 21, 57, 4, 0.26);
  s.mel('rec', 22, 'C5.0.5 Bb4.0.5~ A4.4', [0.36, 0.42, 0.16]).mel('breath', 22, 'C5.0.5 Bb4.0.5~ A4.4', [0.4, 0.4, 0.2]);

  // II – Die Last: das Thema, allein über einer Saite
  s.part('Die Last', { bars: 8, bpm: 56, rit: 1.2 });
  let P = s.prog('Dm.4 Bb.4 Gm.4 A.4 Dm.4 F.4 Gm.2 A.2 Dm.4');
  s.mel('rec', 0, T1, [0.5, 0.62, 0.45]).mel('breath', 0, T1, [0.45, 0.5, 0.3]);
  s.mel('rec', 16, T2, [0.55, 0.72, 0.35]).mel('breath', 16, T2, [0.45, 0.6, 0.3]);
  s.arp('tranh', P, 48, '0.2.3.4.', 0.5, [0.38, 0.46], { ring: 4 });
  s.bass('cb', P, 38, [0.25, 0.42]);
  s.pad('vla', P.slice(4), 57, 3, [0.18, 0.4], { a: 0.9, r: 1.6 });
  s.pad('choir', P.slice(4), 57, 3, [0.18, 0.34], { spread: 1.2 });

  // III – Erinnerung: warm, in Dur, das Klavier trägt; ein Bild von früher
  s.part('Erinnerung', { bars: 9, bpm: 66, from: 58, rit: 1.5, over: 5 });
  P = s.prog('F.4 C/E.4 Dm.4 Bb.4 F/A.4 Gm.4 Bb.4 C.4 C.4');
  s.arp('pno', P, 41, '02345432', 0.5, [0.36, 0.52], { ring: 3 });
  s.mel('solo', 0, 'C5.1 F5.1 A5.2 G5.1.5 F5.0.5 E5.2 F5.1 E5.1 D5.2 D5.1 C5.1~ Bb4.2', [0.42, 0.6, 0.45]);
  s.mel('solo', 16, 'A4.1 C5.1 F5.2 G5.1 Bb5.1~ A5.1 G5.1 F5.2 D5.1 F5.1 E5.4 -.4', [0.48, 0.74, 0.3]);
  s.pad('vln', P.slice(2, 8), 65, 3, [0.18, 0.46], { a: 0.8 });
  s.mel('vc', 16, 'F3.4 G3.2 D3.2 F3.2 D3.2 G3.3.5 -.0.5', [0.4, 0.55, 0.3]);
  s.add('pno', 33, 'C5', 4, 0.3).add('pno', 34, 'E4', 4, 0.24).add('pno', 35, 'C#4', 3, 0.28);

  // IV – Die Nacht: dasselbe Thema, tief im Cello, ein Herz schlägt, etwas zieht herauf
  s.part('Die Nacht', { bars: 8, bpm: 60, from: 50 });
  P = s.prog('Dm.4 Gm/D.4 Dm.4 Bb/D.4 Dm.2 C.2 Bb.4 Gm.4 A.4');
  s.mel('vc', 0, 'A3.1.5 D4.0.5~ F4.2 Eb4.1 D4.3 A3.1 D4.1 F4.1.5 E4.0.5 F4.1 D4.2.5 -.0.5', [0.5, 0.62, 0.5]);
  s.mel('vc', 16, 'F4.1 E4.1 G4.1 E4.1 D4.1 F4.1 Bb4.2 A4.1 G4.1 Bb4.1 D4.1', [0.55, 0.85, 0.8]);
  s.bass('cb', P, 38, [0.42, 0.78]);
  s.pad('vla', P.slice(2), 56, 3, [0.16, 0.7], { a: 0.7 });
  s.pad('choir', P.slice(4), 57, 4, [0.2, 0.62], { spread: 1.4 });
  s.arp('spic', P.slice(4), 38, '0.1.2.1.', 0.25, [0.2, 0.7]);
  heart(s, 0, 24, 0.32, 0.62);
  s.pad('vln', P.slice(6), 70, 3, [0.3, 0.85], { a: 0.5 });
  s.mel('vln', 28, 'E5.1 G5.1 A5.1 C#6.0.8', [0.6, 0.9, 0.95], { ch: 'top' });
  s.add('cym', 24, 'cresc75s', 8, 0.6).add('timpr', 28, 45, 3.6, 0.7, { sw: [0.2, 0.6, 1.2] });

  // V – Ein ganzer Takt Stille. Nur Atem.
  s.part('Stille', { bars: 1, bpm: 52, m: 5 });
  s.add('breath', 1.6, 69, 1.6, 0.42);

  // VI – Alles bricht heraus: einen Ganzton höher, volle Streicher, Chor, Pauken
  s.part('Ausbruch', { bars: 10, bpm: 63, rit: 1.35, over: 6, key: 2 });
  P = s.prog('Dm.4 Bb.4 Gm.4 A.4 Dm.4 F.4 Gm.2 A.2 Bb.4 Gm.4 Asus.2 A.2');
  for (const [i, up, v] of [['vln', 0, 1], ['solo', 0, 0.95], ['tb', -12, 0.8], ['fl', 12, 0.62]]) s.mel(i, 0, T1, [0.86 * v, 0.96 * v, 0.84 * v], { up, ch: i === 'vln' ? 'top' : i }).mel(i, 16, 'A4.1.5 D5.0.5~ A5.2 G5.1 F5.2 C5.1 Bb4.1 D5.1 C#5.1 E5.1 F5.3 D5.1 G5.2 Bb5.2 E5.2 C#5.1.8', [0.9 * v, 1 * v, 0.9 * v], { up, ch: i === 'vln' ? 'top' : i });
  s.pad('vla', P, 60, 4, [0.8, 0.95], { a: 0.2 }).pad('vln', P, 69, 3, [0.62, 0.8], { a: 0.2 });
  s.pad('choir', P, 62, 4, [0.72, 0.95], { spread: 1.6, a: 0.25 });
  s.bass('cb', P, 38, [0.85, 0.95]).bass('vc', P, 45, [0.8, 0.92]);
  s.arp('pno', P, 38, '02345678', 0.5, [0.62, 0.78], { ring: 3 });
  s.mel('vc', 4, 'F4.2 D4.2 Bb3.2 G3.2 E3.1 A3.1 C#4.2 F4.2 D4.2 C4.2 A3.2', [0.7, 0.85, 0.7]);
  for (const b of [0, 8, 16, 24, 28, 32]) s.add('timp', b, b % 16 === 0 ? 38 : 43 - (b % 3), 4, 0.95).add('bd', b, 'ff', 4, 0.85).add('timp', b + 3, 45, 1, 0.6).add('timp', b + 3.5, 45, 1, 0.72);
  s.add('cym', 0, 'fff1', 8, 0.8).add('cym', 16, 'f1', 8, 0.72).add('gong', 28, 'gongfff', 8, 0.62).add('cym', 28, 'f1', 8, 0.7);

  // VII – Unvollendet: der Anfang kehrt zurück, die letzte Frage bleibt offen
  s.part('Unvollendet', { bars: 8, bpm: 48, rit: 1.5, over: 8 });
  s.add('air', 0, 0, 30, 0.45).add('drone', 0, 38, 26, 0.42);
  s.add('pno', 2, 'D3', 6, 0.32).add('pno', 3, 'A3', 6, 0.24).add('pno', 4, 'F4', 6, 0.26);
  s.mel('pno', 8, 'A4.1.5 D5.0.5 F5.4', [0.34, 0.4, 0.3], { sw: null, leg: 2 });
  s.add('pno', 10, 'Bb2', 6, 0.3).add('pno', 11, 'F3', 6, 0.22);
  s.pad('vla', s.prog('Bb.4 Gm.4 A.4', 12), 56, 3, [0.22, 0.12], { a: 1.4, r: 2.5 });
  s.mel('rec', 18, 'A4.1.5 D5.0.5~ E5.5', [0.36, 0.42, 0.12]).mel('breath', 18, 'A4.1.5 D5.0.5~ E5.5', [0.4, 0.45, 0.25]);
  s.add('bonsho', 26, 38, 6, 0.42);
  return s.done();
}

// ====================================================================== Rain on Empty Graves
/** Regen, ein leerer Friedhof, eine Hand am Klavier. Das Erinnern wird zum Sturm – und danach regnet es einfach weiter. */
function rainOnEmptyGraves() {
  const s = new Score('Rain on Empty Graves');
  const A1 = 'F#5.2 B4.1 D5.1 E5.1.5 D5.0.5 B4.2 A4.1 D5.1 F#5.1 A5.1 G5.1 F#5.1 E5.2';
  const A2 = 'F#5.2 B5.1 A5.1 G5.1.5 F#5.0.5 D5.2 E5.1 G5.1 F#5.1 E5.1 C#5.2 A#4.2';
  const HARM = 'Bm.4 G.4 D.4 A.4 Bm.4 G.4 Em.4 F#.4';

  // I – Regen: einzelne Tropfen auf den Tasten
  s.part('Regen', { bars: 5, bpm: 60 });
  s.add('rain', 0, 0, 260, 0.6);
  s.mel('pno', 2, 'F#5.3 -.1 B4.2 -.1 D5.4', [0.3, 0.36, 0.26], { sw: null, leg: 2 });
  s.add('pno', 10, 'B2', 7, 0.34).add('pno', 11, 'F#3', 6, 0.24).add('pno', 14, 'C#5', 3, 0.28).add('pno', 15.5, 'B4', 4, 0.26);

  // II – Am Grab: nur Klavier
  s.part('Am Grab', { bars: 8, bpm: 66, from: 60, rit: 1.25 });
  let P = s.prog(HARM);
  s.mel('pno', 0, A1, [0.48, 0.58, 0.44], { sw: null, leg: 1.25, ch: 'pnoL' }).mel('pno', 16, A2, [0.52, 0.66, 0.4], { sw: null, leg: 1.25, ch: 'pnoL' });
  s.arp('pno', P, 42, '0.23.32.', 0.5, [0.28, 0.38], { ring: 3 });

  // III – Ein Name auf dem Stein: Cello kommt dazu, das Klavier füllt sich
  s.part('Ein Name', { bars: 8, bpm: 70, from: 64, rit: 1.12 });
  P = s.prog('Bm.4 G.4 D/F#.4 A.4 Bm/A.4 G.4 Em.2 F#.2 Bm.4');
  s.mel('pno', 0, A1, [0.52, 0.62, 0.5], { sw: null, leg: 1.2, ch: 'pnoL' });
  s.mel('pno', 16, 'F#5.2 B5.1 C#6.1 D6.1.5 B5.0.5 G5.2 E5.1 G5.1 F#5.1 A#5.1 B5.4', [0.56, 0.74, 0.5], { sw: null, leg: 1.2, ch: 'pnoL' });
  s.arp('pno', P, 38, '02343234', 0.5, [0.34, 0.46], { ring: 3 });
  s.mel('vc', 0, '-.2 F#3.2 B3.3 G3.1 A3.2 F#3.2 E3.3 G3.1 F#3.2 A3.2 B3.3 D4.1 E4.2 C#4.2 B3.3.8', [0.38, 0.64, 0.45]);
  s.pad('vla', P.slice(4), 59, 3, [0.16, 0.42], { a: 0.9 });

  // IV – Erinnern: Geige und Streicher, es wird größer, das Tempo zieht an
  s.part('Erinnern', { bars: 8, bpm: 78, from: 70, rit: 1.3, over: 3 });
  P = s.prog('Em.4 A.4 D.4 G.4 Em.4 C.4 F#sus.4 F#.4');
  s.mel('solo', 0, 'B5.2 G5.2 A5.1 C#6.1~ A5.1 E5.1 F#5.3 D5.1 B5.2 D6.1~ B5.1', [0.55, 0.72, 0.66]);
  s.mel('solo', 16, 'G5.1 B5.1 E6.2~ D6.1 C6.1 B5.1 G5.1 F#5.1 B5.1 C#6.1 E6.1~ C#6.2 A#5.1.6', [0.68, 0.92, 0.9]);
  s.arp('pno', P, 40, '02345654', 0.5, [0.42, 0.72], { ring: 2.5 });
  s.pad('vla', P, 59, 3, [0.35, 0.8], { a: 0.5 }).pad('vln', P.slice(2), 67, 3, [0.25, 0.8], { a: 0.5 });
  s.bass('cb', P, 40, [0.4, 0.85]).bass('vc', P, 47, [0.4, 0.8]);
  heart(s, 16, 28, 0.4, 0.6);
  s.hits('sn', 28, 1, '2 2 3 3 | 4 4 5 5 | 6 6 7 7 | 9 9 . .', ['v31', 'v32'], [0.45, 0.9]);
  s.add('cym', 24, 'cresc4s', 8, 0.62).add('timpr', 28, 42, 3.4, 0.7, { sw: [0.2, 0.6, 1.2] });

  // V – Der Sturm: volle Besetzung, Schlagzeug, Gitarre; die zweite Hälfte steigt noch einmal
  s.part('Der Sturm', { bars: 8, bpm: 78 });
  P = s.prog(HARM);
  const storm = (X, up, v) => {
    for (const [i, u, k] of [['vln', 0, 1], ['solo', 0, 0.9], ['tb', -12, 0.85], ['pno', 12, 0.8], ['fl', 12, 0.55]]) s.mel(i, 0, A1, [0.82 * v * k, 0.92 * v * k, 0.86 * v * k], { up: u, ch: i === 'vln' ? 'top' : i === 'pno' ? 'pnoL' : i, sw: i === 'pno' ? null : undefined }).mel(i, 16, up, [0.88 * v * k, 1 * v * k, 0.9 * v * k], { up: u, ch: i === 'vln' ? 'top' : i === 'pno' ? 'pnoL' : i, sw: i === 'pno' ? null : undefined });
    s.pad('vla', X, 60, 4, [0.72 * v, 0.9 * v], { a: 0.2 }).pad('vln', X, 68, 3, [0.55 * v, 0.72 * v], { a: 0.2 });
    s.bass('cb', X, 40, [0.85 * v, 0.95 * v]);
    X.forEach(({ b, len, c }) => s.add('gtr', b, close(c.bass, 43), len * 0.98, 0.62 * v));
    s.arp('spic', X, 47, '02123212', 0.5, [0.6 * v, 0.8 * v]);
    s.hits('bd', 0, 8, '9... ...6 ..8. ....', ['f', 'mf1'], [0.75 * v, 0.9 * v]);
    s.hits('sn', 0, 8, '.... 9... .... 9.1.', ['v91', 'v92'], [0.6 * v, 0.75 * v]);
    s.hits('hh', 0, 8, '6.3. 6.3. 6.3. 6.4.', ['v31', 'v32'], [0.3 * v, 0.42 * v]);
  };
  storm(P, A2, 0.9);
  s.add('cym', 0, 'fff1', 8, 0.72).add('cym', 16, 'f1', 8, 0.6);
  s.hits('tomh', 30, 1, '5 . 6 . 7 . 8 .', ['v41'], [0.7, 0.9]);
  s.part('Der Sturm', { bars: 8, bpm: 82, rit: 1.5, over: 4, key: 2 });
  P = s.prog('Bm.4 G.4 D.4 A.4 Bm.4 G.4 Em.4 F#.4');
  storm(P, 'F#5.2 B5.1 A5.1 G5.1.5 F#5.0.5 D5.2 E5.1 G5.1 B5.1 C#6.1 A#5.2 F#5.1.7', 1);
  s.pad('choir', P, 62, 4, [0.62, 0.95], { spread: 1.6, a: 0.3 });
  for (const b of [0, 16, 28]) s.add('timp', b, 40, 4, 0.95).add('cym', b, 'fff1', 8, 0.78);
  s.add('timp', 30, 42, 1, 0.8).add('timp', 31, 42, 1, 0.9);

  // VI – Danach: es regnet weiter. Das Thema, halb so schnell, mit Lücken
  s.part('Danach', { bars: 9, bpm: 58, rit: 1.6, over: 8 });
  s.mel('pno', 2, 'F#5.3 B4.2 D5.3 -.2 E5.2 D5.1 B4.5', [0.36, 0.4, 0.24], { sw: null, leg: 1.8, ch: 'pnoL' });
  s.add('pno', 2.5, 'B2', 7, 0.3).add('pno', 3.5, 'F#3', 6, 0.22).add('pno', 12, 'G2', 7, 0.3).add('pno', 13, 'D3', 6, 0.22);
  s.pad('vla', s.prog('Bm.6 G.6 Em.6', 6), 57, 3, [0.24, 0.12], { a: 1.6, r: 3 });
  s.mel('vc', 20, 'B3.2 A3.2 F#3.5', [0.34, 0.36, 0.12]);
  // leere Quinte: weder Dur noch Moll
  s.add('pno', 29, 'B1', 7, 0.34).add('pno', 29.1, 'F#3', 7, 0.24).add('pno', 31, 'F#5', 5, 0.24);
  return s.done();
}

// ====================================================================== Last Stand at Dawn
/** Eine Kathedrale vor dem Morgengrauen. Der Marsch, ein letzter Gedanke an zu Hause, die Schlacht – und das erste Licht. */
function lastStandAtDawn() {
  const s = new Score('Last Stand at Dawn');
  const T1 = 'C5.3 D5.1 Eb5.2 D5.1 C5.1 Ab4.2 C5.2 B4.3 G4.1';
  const T2 = 'C5.2 G5.2 F5.1 Eb5.1 D5.1 C5.1 Ab4.1 C5.1 F5.1 Eb5.1 D5.2 B4.2';
  const HARM = 'Cm.4 Ab.4 Fm.4 G.4 Cm.4 Ab.4 Fm.4 G.4';

  // I – Die Kathedrale: Orgel, dann der Chor
  s.part('Kathedrale', { bars: 8, bpm: 62, rit: 1.35 });
  let P = s.prog(HARM);
  s.mel('org', 0, T1, [0.68, 0.8, 0.7], { sw: null }).mel('org', 16, T2, [0.78, 0.95, 0.88], { sw: null });
  s.pad('org', P, 55, 4, [0.38, 0.6], { sw: null }).bass('ped', P, 36, [0.6, 0.85], { sw: null });
  s.pad('choir', P.slice(4), 62, 4, [0.35, 0.8], { spread: 1.6 });
  s.add('bell', 0, 60, 8, 0.5).add('bell', 16, 60, 8, 0.6);
  s.add('timpr', 28, 43, 4.4, 0.6, { sw: [0.2, 0.6, 1.2] });

  // Schlag – und Stille
  s.part('Stille', { bars: 2, bpm: 62 });
  s.add('gong', 0, 'gongfff', 8, 0.66).add('bd', 0, 'ff', 4, 0.9).add('ped', 0, 36, 1.6, 0.7);
  s.add('bd', 5, 'mf1', 2, 0.42).add('bd', 6.5, 'mf1', 2, 0.5).add('bd', 7.25, 'mf1', 2, 0.55);

  // II – Der Marsch: Trommeln, tiefe Streicher, Sprechchor
  s.part('Marsch', { bars: 8, bpm: 86 });
  P = s.prog('Cm.8 Ab.4 G.4 Cm.8 Fm.4 G.4');
  const drums = (bars, v0, v1) => {
    s.hits('bd', 0, bars, '9..5 ..8. 9... ..6.', ['f', 'mf1'], [v0, v1]);
    s.hits('toml', 0, bars, '.... 7... ..5. 7.55', ['v31', 'v41'], [v0, v1]);
    s.hits('taiko', 0, bars, '8... .... 7... ....', [48], [v0 * 0.8, v1 * 0.8]);
  };
  drums(8, 0.62, 0.85);
  s.arp('spic', P, 38, '0.1.2.1.0.2.3.2.', 0.25, [0.5, 0.78]).arp('spic', P.slice(2), 48, '2123', 0.5, [0.4, 0.7], { pan: 0.4 });
  s.prog('Cm.4 Cm.4 Ab.4 G.4 Cm.4 Cm.4 Fm.4 G.4').forEach(({ b, c }, k) => {
    if (k >= 2) for (const x of k % 2 ? [0, 1.5, 3] : [0, 1.5]) for (const n of [0, 1, 2]) s.add('choir', b + x, close(c.pcs[n], 60), 0.45, 0.62 + k * 0.03, { a: 0.03, r: 0.25, vowel: k % 2 ? 'e' : 'o', pan: n - 1 });
    if (k >= 4) s.add('gtr', b, close(c.bass, 36), 0.35, 0.6, { mute: true }).add('gtr', b + 1.5, close(c.bass, 36), 0.3, 0.55, { mute: true }).add('gtr', b + 2.5, close(c.bass, 36), 1.4, 0.62);
  });
  s.bass('cb', P, 36, [0.5, 0.8]);
  s.mel('tb', 16, 'C4.3 G3.1 C4.2 Eb4.2 F4.3 Eb4.1 D4.2 B3.2', [0.9, 1, 1]);
  s.add('cym', 28, 'cresc4s', 5, 0.55);

  // III – Zu Hause: alles hält an. Klavier und Geige, Es-Dur
  s.part('Zu Hause', { bars: 8, bpm: 64, from: 58, rit: 1.4 });
  P = s.prog('Eb.4 Bb/D.4 Cm.4 Ab.4 Eb/G.4 Fm.4 Ab.4 G.4');
  s.arp('pno', P, 41, '0.2.3.4.', 0.5, [0.34, 0.44], { ring: 4 });
  s.mel('solo', 0, 'G5.2 Bb5.2~ F5.3 Eb5.1 G5.1 Eb5.1 C5.2 Eb5.1 Ab5.1 C6.2~', [0.42, 0.55, 0.6]);
  s.mel('solo', 16, 'Bb5.2 G5.2 Ab5.1 G5.1 F5.2 C5.1 Eb5.1 Ab5.2~ G5.2 D5.1 B4.0.8', [0.58, 0.66, 0.3]);
  s.pad('vla', P.slice(2), 58, 3, [0.16, 0.4], { a: 1 }).mel('vc', 16, 'Eb3.2 G3.2 F3.2 Ab3.2 C4.2 Ab3.2 G3.3.6', [0.35, 0.5, 0.3]);
  s.hits('sn', 24, 2, '1... 1... 1.1. 1111', ['v31', 'v32'], [0.18, 0.5]);

  // IV – Die Schlacht: Orgel, Chor, Gitarren, Trommeln
  s.part('Schlacht', { bars: 8, bpm: 94, from: 88 });
  P = s.prog(HARM);
  const fight = (v, low = 0) => {
    for (const [i, u, k] of [['vln', 0, 1], ['solo', 0, 0.9], ['tb', -12, 0.9], ['org', 0, 0.72], ['fl', 12, 0.55]]) s.mel(i, 0, T1, [0.85 * v * k, 0.95 * v * k, 0.88 * v * k], { up: u, ch: i === 'vln' ? 'top' : i, sw: i === 'org' ? null : undefined }).mel(i, 16, T2, [0.9 * v * k, 1 * v * k, 0.95 * v * k], { up: u, ch: i === 'vln' ? 'top' : i, sw: i === 'org' ? null : undefined });
    s.pad('org', P, 57 - low, 4, [0.55 * v, 0.72 * v], { sw: null }).bass('ped', P, 36, [0.75 * v, 0.85 * v], { sw: null });
    s.pad('choir', P, 63 - low, 4, [0.72 * v, 0.95 * v], { spread: 1.6, a: 0.12 }).pad('vla', P, 60 - low, 3, [0.7 * v, 0.85 * v], { a: 0.15 });
    s.arp('spic', P, 38, '0112', 0.25, [0.6 * v, 0.8 * v]).arp('spic', P, 48, '02321232', 0.5, [0.55 * v, 0.75 * v], { pan: 0.4 });
    P.forEach(({ b, c }) => {
      const n = close(c.bass, 38);
      for (const x of [0, 0.75, 1.5]) s.add('gtr', b + x, n, 0.3, 0.6 * v, { mute: true });
      s.add('gtr', b + 2, n, 1.9, 0.66 * v);
    });
    drums(8, 0.8 * v, 0.95 * v);
    s.hits('sn', 0, 8, '.... 9... .... 9..2', ['v91', 'v92'], [0.6 * v, 0.75 * v]).hits('hh', 0, 8, '5.3. 5.3. 5.3. 5.3.', ['v31', 'v32'], [0.3 * v, 0.4 * v]);
  };
  fight(0.9);
  s.add('cym', 0, 'fff1', 8, 0.75).add('cym', 16, 'f1', 8, 0.62).add('timp', 0, 36, 4, 0.9);
  // eine Quarte höher; endet auf C und öffnet damit die Tür nach C-Dur
  s.part('Schlacht', { bars: 8, bpm: 98, rit: 1.6, over: 4, key: 5 });
  fight(1, 5);
  for (const b of [0, 8, 16, 24]) s.add('timp', b, 36, 4, 0.95).add('cym', b, b % 16 ? 'f1' : 'fff1', 8, 0.76);
  s.add('gong', 24, 'gongf', 8, 0.55);
  s.hits('toml', 30, 1, '7 . 8 . 9 . 9 .', ['v41'], [0.8, 0.95]);

  // V – Erstes Licht: C-Dur, das Thema wird hell
  s.part('Stille', { bars: 1, bpm: 56 });
  s.add('bd', 0, 'ff', 4, 0.8);
  s.part('Erstes Licht', { bars: 10, bpm: 56, rit: 1.6, over: 6 });
  P = s.prog('C.4 F/C.4 C.4 G/B.4 Am.4 F.4 C/G.4 G.4 C.8');
  s.pad('vla', P, 57, 3, [0.18, 0.42], { a: 1.6, r: 2 }).pad('vln', P.slice(3), 67, 3, [0.12, 0.42], { a: 1.6, r: 2 });
  s.pad('choir', P.slice(4), 62, 4, [0.2, 0.46], { spread: 1.6, a: 1 });
  s.mel('solo', 0, '-.2 C5.1 D5.1 E5.3 D5.0.5 C5.0.5 G5.3 E5.1 D5.3 -.1', [0.34, 0.52, 0.44]);
  s.mel('solo', 16, 'E5.2 A5.2~ G5.1 F5.1 E5.1 C5.1 E5.2 G5.2 D5.1.5 C5.0.5 B4.1.5 D5.0.5 C5.7', [0.46, 0.7, 0.2]);
  s.arp('pno', P.slice(2, 8), 43, '0.2.3.4.', 0.5, [0.24, 0.36], { ring: 4 });
  s.bass('cb', P, 36, [0.25, 0.42]).pad('org', P.slice(6), 60, 4, [0.2, 0.42], { sw: null, a: 0.9, r: 2 });
  s.add('bell', 32, 72, 8, 0.4).add('bell', 36, 67, 8, 0.3);
  return s.done();
}

export const SCORES = { 'The Weight of Silence': weightOfSilence, 'Rain on Empty Graves': rainOnEmptyGraves, 'Last Stand at Dawn': lastStandAtDawn };

/** Ausgleich in dB (gemessen), damit alle Stücke der Sammlung ähnlich laut wirken */
const TRIM = {};

const made = new Map();
/** fertige Partitur (wird nur einmal geschrieben) oder null */
export function scoreOf(title) {
  if (!SCORES[title]) return null;
  if (!made.has(title)) made.set(title, { ...SCORES[title](), trim: TRIM[title] ?? 0 });
  return made.get(title);
}
