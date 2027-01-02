/**
 * Fähigkeitenbaum: Jede Waffenart hat einen eigenen Baum, dazu kommt einer für den Helden selbst. Je Level gibt es einen Punkt.
 * Der Baum einer Waffe wirkt nur, solange man sie trägt; die Punkte bleiben darin stecken, bis man ihn zurücksetzt.
 *
 * Reine Rechnung ohne Bild und Netz: Host (AdventureHost.js, Feats.js), Anzeige (TalentUI.js) und Tests benutzen dieselben Werte.
 */

export const TREE_KEYS = ['hero', 'sword', 'heavy', 'dagger', 'bow', 'staff'];

/**
 * Erlernbare Fähigkeiten, zwei je Waffe. cost: Ausdauer, cd: Abklingzeit (s), dmg: Faktor auf den Schaden des Helden.
 * Was sie tun, steht in Feats.js
 */
export const FEATS = {
  dash: { name: 'Sturmangriff', desc: 'Du stürmst vor und triffst alle auf dem Weg', cost: 30, cd: 9, dmg: 1.5, stun: 0.6, len: 8 },
  guard: { name: 'Klingenwall', desc: 'Kurze Zeit prallen Angriffe von vorn ab und treffen den Angreifer selbst', cost: 30, cd: 16, dmg: 1.2, time: 3 },
  leap: { name: 'Sprungschlag', desc: 'Ein weiter Sprung, der mit voller Wucht endet und betäubt', cost: 35, cd: 10, dmg: 1.9, stun: 0.9, r: 3.4, wait: 0.5 },
  rift: { name: 'Erdspalte', desc: 'Der Boden bricht vor dir auf und wirft alle in der Linie um', cost: 35, cd: 12, dmg: 1.5, stun: 1, r: 1.9, n: 5, step: 2.3 },
  smoke: { name: 'Rauchbombe', desc: 'Gegner verlieren dich aus den Augen, dein erster Treffer aus dem Rauch ist verheerend', cost: 30, cd: 18, first: 2, time: 4 },
  mark: { name: 'Todesmal', desc: 'Der Gegner im Fadenkreuz nimmt mehr Schaden; am Ende entlädt sich das Mal auf alle um ihn herum', cost: 25, cd: 18, time: 8, more: 0.1, burst: 0.12, r: 4, range: 16 },
  vault: { name: 'Absprung', desc: 'Du springst zurück und schießt fünf Frostpfeile, die Gegner verlangsamen', cost: 25, cd: 9, dmg: 0.4, cold: 4, n: 5 },
  pierce: { name: 'Durchschuss', desc: 'Ein mächtiger Pfeil, der alle Gegner in einer Linie durchbohrt', cost: 35, cd: 12, dmg: 1.9, range: 30 },
  nova: { name: 'Frostring', desc: 'Eis bricht um dich herum hervor, friert Gegner kurz fest und verlangsamt sie', cost: 30, cd: 13, dmg: 1, stun: 1.2, cold: 5, r: 5 },
  chain: { name: 'Kettenblitz', desc: 'Ein Blitz, der von Gegner zu Gegner springt', cost: 35, cd: 10, dmg: 2.1, n: 4, jump: 6.5, keep: 0.8, range: 18 },
};

/** So viele Punkte müssen schon im Baum stecken, bevor die Reihe offen ist */
export const NEED = [0, 2, 5, 9, 14, 20];

/** Knoten: Spalte 0–2, Name, Text ({x}: Wert aus add mal Stufe), Stufen, Wirkung je Stufe, Symbol */
const node = (id, col, name, text, max, add, icon, more) => ({ id, col, name, text, max, add, icon, ...more });
const art = (name, weapon) => node('art', 1, name, `+{dmg} % Schaden mit ${weapon}`, 5, { dmg: 2 }, 'blade');
const pace = (name) => node('pace', 0, name, 'Du greifst {speed} % schneller an', 3, { speed: 3 }, 'speed');
const move = (k) => node(k, 1, FEATS[k].name, FEATS[k].desc, 1, {}, k, { move: k });
const firm = (name) => node('firm', 2, name, 'Du nimmst {soak} % weniger Schaden', 3, { soak: 3 }, 'shield');

const ROWS = {
  sword: [
    [art('Schwertkunst', 'dem Schwert')],
    [pace('Schneller Takt'), move('dash'), node('wide', 2, 'Weite Klinge', 'Normale Schläge streifen {wide} Gegner mehr', 2, { wide: 1 }, 'wide')],
    [node('third', 0, 'Vollendeter Hieb', 'Der dritte Schlag einer Folge trifft {third} % härter', 3, { third: 10 }, 'third'), node('dash2', 1, 'Wucht des Sturms', 'Sturmangriff: +{m1Dmg} % Schaden, {m1Cd} s schneller bereit', 2, { m1Dmg: 20, m1Cd: 1 }, 'dash', { up: 1 }), node('spec2', 2, 'Großer Wirbel', 'Wirbel: +{specDmg} % Schaden, lädt {specCd} % schneller', 3, { specDmg: 8, specCd: 7 }, 'sword_s', { up: 1 })],
    [node('skill2', 0, 'Weite Woge', 'Klingenwoge: +{skillDmg} % Schaden, {waveLen} m weiter', 3, { skillDmg: 10, waveLen: 2 }, 'sword_k', { up: 1 }), move('guard'), firm('Fester Stand')],
    [node('flow', 0, 'Kampffluss', 'Jeder besiegte Gegner gibt dir {flow} Ausdauer zurück', 2, { flow: 12 }, 'flow'), node('guard2', 1, 'Vergeltung', 'Klingenwall: {m2Time} s länger, {m2Dmg} % mehr Schaden zurück', 2, { m2Time: 0.5, m2Dmg: 30 }, 'guard', { up: 1 }), node('ult2', 2, 'Endloser Sturm', 'Zusätzliche Treffer beim Klingensturm: {ultN}', 3, { ultN: 1 }, 'sword_u', { up: 1 })],
    [node('top', 1, 'Schwertmeister', 'Jeder dritte Schlag einer Folge schickt eine kleine Klingenwoge voraus', 1, { top: 1 }, 'star')],
  ],
  heavy: [
    [art('Rohe Kraft', 'der schweren Klinge')],
    [pace('Mehr Schwung'), move('leap'), firm('Dickes Fell')],
    [node('crush', 0, 'Rüstungsbrecher', 'Anführer und Endgegner taumeln {crush} % früher', 3, { crush: 8 }, 'crush'), node('leap2', 1, 'Einschlag', 'Sprungschlag: +{m1Dmg} % Schaden, {m1R} m weiter', 2, { m1Dmg: 20, m1R: 0.5 }, 'leap', { up: 1 }), node('spec2', 2, 'Bebende Erde', 'Erdstoß: +{specDmg} % Schaden, lädt {specCd} % schneller', 3, { specDmg: 8, specCd: 7 }, 'heavy_s', { up: 1 })],
    [node('skill2', 0, 'Kampfgebrüll', 'Kriegsschrei: {cryTime} s länger, dabei {cryDmg} % mehr Schaden', 3, { cryTime: 1, cryDmg: 3 }, 'heavy_k', { up: 1 }), move('rift'), node('open', 2, 'Kein Erbarmen', '+{open} % Schaden gegen betäubte und taumelnde Gegner', 3, { open: 5 }, 'open')],
    [node('drain', 0, 'Blutdurst', 'Jeder besiegte Gegner heilt dich um {drain} % deines Lebens', 2, { drain: 2 }, 'drain'), node('rift2', 1, 'Tiefer Riss', 'Erdspalte: +{m2Dmg} % Schaden, betäubt {m2Stun} s länger', 2, { m2Dmg: 20, m2Stun: 0.4 }, 'rift', { up: 1 }), node('ult2', 2, 'Ende der Welt', 'Weltenbrecher: +{ultDmg} % Schaden, {ultCd} s schneller bereit', 3, { ultDmg: 8, ultCd: 3 }, 'heavy_u', { up: 1 })],
    [node('top', 1, 'Berserker', 'Unter der Hälfte deines Lebens machst du 25 % mehr Schaden', 1, { top: 1 }, 'star')],
  ],
  dagger: [
    [art('Klingenspiel', 'dem Dolch')],
    [pace('Flinke Finger'), move('smoke'), node('venom', 2, 'Starkes Gift', 'Dein Gift wirkt {dot} % stärker', 3, { dot: 6 }, 'venom')],
    [node('back', 0, 'Hinterhalt', 'Treffer von hinten: +{back} % Schaden', 3, { back: 6 }, 'back'), node('smoke2', 1, 'Dichter Rauch', 'Rauchbombe: {m1Cd} s schneller bereit, erster Treffer +{m1First} % Schaden', 2, { m1Cd: 1, m1First: 25 }, 'smoke', { up: 1 }), node('spec2', 2, 'Tiefer Schatten', 'Schattensprung: +{specDmg} % Schaden, lädt {specCd} % schneller', 3, { specDmg: 5, specCd: 4 }, 'dagger_s', { up: 1 })],
    [node('skill2', 0, 'Voller Fächer', 'Zusätzliche Dolche beim Klingenfächer: {knives}, +{skillDmg} % Schaden', 3, { knives: 1, skillDmg: 4 }, 'dagger_k', { up: 1 }), move('mark'), node('evade', 2, 'Flüchtig', 'Du weichst {dodge} % der Angriffe von selbst aus', 3, { dodge: 3 }, 'evade')],
    [node('sharp', 0, 'Wunder Punkt', 'Kritische Treffer: +{critDmg} % Schaden', 2, { critDmg: 6 }, 'crit'), node('mark2', 1, 'Tiefes Mal', 'Todesmal: {m2More} % mehr Schaden, entlädt {m2Burst} % mehr', 2, { m2More: 2, m2Burst: 4 }, 'mark', { up: 1 }), node('ult2', 2, 'Langer Tanz', 'Schattentanz dauert {ultTime} s länger', 3, { ultTime: 0.5 }, 'dagger_u', { up: 1 })],
    [node('top', 1, 'Meuchler', 'Nach jedem besiegten Gegner ist Schattensprung sofort wieder bereit', 1, { top: 1 }, 'star')],
  ],
  bow: [
    [art('Bogenkunst', 'dem Bogen')],
    [pace('Schnelle Hand'), move('vault'), node('aim', 2, 'Ruhiges Auge', 'Kopftreffer: +{head} % Schaden', 3, { head: 3 }, 'crit')],
    [node('far', 0, 'Weitschuss', 'Deine Pfeile fliegen {far} m weiter und schneller', 3, { far: 2 }, 'far'), node('vault2', 1, 'Eisiger Abschied', 'Absprung: +{m1Dmg} % Schaden, {m1Cd} s schneller bereit', 2, { m1Dmg: 20, m1Cd: 1 }, 'vault', { up: 1 }), node('spec2', 2, 'Dichte Salve', 'Dreifachschuss: +{specDmg} % Schaden, lädt {specCd} % schneller', 3, { specDmg: 5, specCd: 5 }, 'bow_s', { up: 1 })],
    [node('skill2', 0, 'Langer Hagel', 'Zusätzliche Schauer beim Pfeilhagel: {hailN}', 2, { hailN: 1 }, 'bow_k', { up: 1 }), move('pierce'), node('kite', 2, 'Leichtfüßig', 'Beim Schießen läufst du {step} % schneller', 3, { step: 5 }, 'boot')],
    [node('twin', 0, 'Zweiter Pfeil', '{twin} % Chance auf einen zweiten Pfeil', 2, { twin: 4 }, 'twin'), node('pierce2', 1, 'Schwere Spitze', 'Durchschuss: +{m2Dmg} % Schaden, {m2Cd} s schneller bereit', 2, { m2Dmg: 15, m2Cd: 1 }, 'pierce', { up: 1 }), node('ult2', 2, 'Himmel voller Pfeile', 'Zusätzliche Salven beim Pfeilsturm: {volleyN}', 2, { volleyN: 1 }, 'bow_u', { up: 1 })],
    [node('top', 1, 'Jägerblick', 'Kopftreffer lassen Dreifachschuss und Pfeilhagel schneller wieder laden', 1, { top: 1 }, 'star')],
  ],
  staff: [
    [art('Magiekunde', 'dem Zauberstab')],
    [pace('Flinker Zauber'), move('nova'), node('flame', 2, 'Lodernde Glut', 'Gegner brennen {dotChance} % öfter und {dot} % stärker', 3, { dotChance: 6, dot: 14 }, 'flame')],
    [node('mind', 0, 'Klarer Geist', 'Ausdauer kehrt {stam} % schneller zurück', 3, { stam: 6 }, 'flow'), node('nova2', 1, 'Tiefer Frost', 'Frostring: {m1R} m weiter, friert {m1Stun} s länger', 2, { m1R: 0.7, m1Stun: 0.3 }, 'nova', { up: 1 }), node('spec2', 2, 'Helles Licht', 'Lichtwelle heilt {specHeal} % mehr, lädt {specCd} % schneller', 3, { specHeal: 8, specCd: 5 }, 'staff_s', { up: 1 })],
    [node('skill2', 0, 'Große Flamme', 'Feuerkugel: +{skillDmg} % Schaden, {ballR} m weiter', 3, { skillDmg: 8, ballR: 0.3 }, 'staff_k', { up: 1 }), move('chain'), firm('Schutzzauber')],
    [node('split', 0, 'Funkenflug', '{split} % Chance, dass ein Treffer auf einen zweiten Gegner überspringt', 2, { split: 15 }, 'split'), node('chain2', 1, 'Langer Blitz', 'Zusätzliche Sprünge beim Kettenblitz: {m2N}, +{m2Dmg} % Schaden', 2, { m2N: 1, m2Dmg: 10 }, 'chain', { up: 1 }), node('ult2', 2, 'Schwerer Meteor', 'Meteorschlag: +{ultDmg} % Schaden, {ultCd} s schneller bereit', 3, { ultDmg: 8, ultCd: 3 }, 'staff_u', { up: 1 })],
    [node('top', 1, 'Meteorschauer', 'Nach dem Meteor schlagen noch drei kleinere ein', 1, { top: 1 }, 'star')],
  ],
  hero: [
    [node('life', 1, 'Zähigkeit', '+{hp} % Leben', 5, { hp: 2 }, 'heart')],
    [node('plate', 0, 'Harte Schale', '+{armor} % Rüstung', 3, { armor: 4 }, 'shield'), node('breath', 1, 'Langer Atem', 'Ausdauer kehrt {stam} % schneller zurück', 3, { stam: 5 }, 'flow'), node('herbs', 2, 'Kräuterkunde', 'Heiltränke heilen {potion} % mehr', 3, { potion: 8 }, 'potion')],
    [node('sense', 0, 'Scharfe Sinne', '+{crit} % kritische Treffer', 3, { crit: 1 }, 'crit'), node('roll', 1, 'Abrollen', 'Ausweichen kostet {roll} weniger Ausdauer', 3, { roll: 4 }, 'dodge'), node('mend', 2, 'Gute Genesung', 'Du erholst dich {regen} % schneller', 3, { regen: 15 }, 'mend')],
    [node('boss', 0, 'Großwildjäger', '+{boss} % Schaden gegen Anführer und Endgegner', 3, { boss: 3 }, 'crown'), node('run', 1, 'Leichter Schritt', 'Du läufst {run} % schneller', 3, { run: 2 }, 'boot'), node('luck', 2, 'Spürnase', 'Gegner lassen {greed} % mehr Gold fallen', 3, { greed: 6 }, 'coin')],
    [node('counter', 0, 'Meisterkonter', 'Dein Konter trifft {counter} % härter', 3, { counter: 12 }, 'counter'), node('mind', 1, 'Wissbegier', '+{learn} % Erfahrung', 3, { learn: 2 }, 'book'), node('pure', 2, 'Reines Blut', 'Gift und Feuer brennen {purge} % schwächer', 2, { purge: 20 }, 'venom')],
    [node('top', 1, 'Letzter Wille', 'Ein tödlicher Treffer lässt dir einmal in zwei Minuten noch Leben und macht dich kurz unverwundbar', 1, { will: 1 }, 'star')],
  ],
};

/** TREES[k]: alle Knoten des Baums, mit Reihe (row) und Vorgänger (from) */
export const TREES = Object.fromEntries(
  TREE_KEYS.map((k) => [
    k,
    ROWS[k].flatMap((list, row) => list.map((q) => ({ ...q, row, from: row ? (ROWS[k][row - 1].find((p) => p.col === q.col) || ROWS[k][row - 1][0]).id : null }))),
  ]),
);
export const treeMax = (k) => TREES[k].reduce((a, q) => a + q.max, 0);

/** ein Punkt je Level nach dem ersten */
export const pointsAt = (level) => Math.max(0, level - 1);
export const spentIn = (t, k) => Object.values(t?.[k] || {}).reduce((a, n) => a + n, 0);
export const spent = (t) => TREE_KEYS.reduce((a, k) => a + spentIn(t, k), 0);
export const freePoints = (h) => pointsAt(h.level) - spent(h.talents);

/** Warum sich ein Knoten nicht lernen lässt: 'max', 'need', 'from', 'points' oder null (geht) */
export function locked(h, k, id) {
  // k und id kommen auch aus Nachrichten der Mitspieler
  const q = TREE_KEYS.includes(k) && TREES[k].find((x) => x.id === id);
  if (!q) return 'none';
  const t = h.talents?.[k] || {};
  if ((t[id] || 0) >= q.max) return 'max';
  if (spentIn(h.talents, k) < NEED[q.row]) return 'need';
  if (q.from && !t[q.from]) return 'from';
  return freePoints(h) < 1 ? 'points' : null;
}
/** @returns neuer Stand der Talente (immer ein neues Objekt, daran hängt der Zwischenspeicher) oder null */
export function learn(h, k, id) {
  if (locked(h, k, id)) return null;
  return { ...h.talents, [k]: { ...h.talents?.[k], [id]: (h.talents?.[k]?.[id] || 0) + 1 } };
}
/** Umlernen: Alle Punkte eines Baums kommen zurück */
export const resetPrice = (level) => 10 + level * 12;
export function forget(h, k) {
  if (!TREE_KEYS.includes(k) || !spentIn(h.talents, k)) return null;
  const t = { ...h.talents };
  delete t[k];
  return t;
}

/** Gespeicherten Stand prüfen: unbekannte Knoten und solche ohne Vorgänger fallen heraus, die Punkte sind dann wieder frei */
export function loadTalents(raw, level) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const k of TREE_KEYS) {
    const from = raw[k];
    if (!from || typeof from !== 'object') continue;
    const t = {};
    let sum = 0;
    for (const q of TREES[k]) {
      const n = Math.min(q.max, Math.floor(+(Object.hasOwn(from, q.id) ? from[q.id] : 0)) || 0);
      if (n < 1 || sum < NEED[q.row] || (q.from && !t[q.from])) continue;
      t[q.id] = n;
      sum += n;
    }
    if (sum) out[k] = t;
  }
  return spent(out) > pointsAt(level) ? {} : out;
}

const fmt = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
/** Text eines Knotens auf einer Stufe */
export const nodeText = (q, rank) => q.text.replace(/\{(\w+)\}/g, (_, k) => fmt(q.add[k] * rank));

// ------------------------------------------------------------------ Wirkung

const NONE = { sum: {}, moves: [null, null] },
  cache = new WeakMap();
/** Summe aller gelernten Boni für diese Waffe (Held + Waffe) und ihre erlernten Fähigkeiten */
export function talentsOf(h, kind) {
  const t = h.talents;
  if (!t) return NONE;
  let by = cache.get(t);
  if (!by) cache.set(t, (by = {}));
  if (by[kind]) return by[kind];
  const sum = {},
    got = [];
  for (const k of ['hero', kind]) {
    const ranks = t[k];
    if (!ranks) continue;
    for (const q of TREES[k]) {
      const n = ranks[q.id] || 0;
      if (!n) continue;
      if (q.move) got.push(q.move);
      for (const [a, v] of Object.entries(q.add)) sum[a] = (sum[a] || 0) + v * n;
    }
  }
  const moves = TREES[kind].filter((q) => q.move).map((q, i) => (got.includes(q.move) ? tuneMove(q.move, i + 1, sum) : null));
  return (by[kind] = { sum, moves });
}

/** erlernte Fähigkeit mit ihren Verbesserungen (m1…/m2…) */
function tuneMove(key, i, s) {
  const m = { key, ...FEATS[key] },
    v = (k) => s[`m${i}${k}`] || 0;
  if (m.dmg) m.dmg *= 1 + v('Dmg') / 100;
  m.cd -= v('Cd');
  if (m.time) m.time += v('Time');
  if (m.r) m.r += v('R');
  if (m.stun) m.stun += v('Stun');
  if (m.n) m.n += v('N');
  if (m.first) m.first += v('First') / 100;
  if (m.more) m.more += v('More') / 100;
  if (m.burst) m.burst += v('Burst') / 100;
  return m;
}

/** Waffe mit allen gelernten Verbesserungen; ohne Talente bleibt es dieselbe */
const tuned = new WeakMap();
export function tuneWeapon(base, t) {
  const s = t.sum;
  if (t === NONE || !Object.keys(s).length) return base;
  let w = tuned.get(t);
  if (w) return w;
  const pct = (k) => 1 + (s[k] || 0) / 100;
  w = { ...base, special: { ...base.special }, skill: { ...base.skill }, ult: { ...base.ult } };
  w.every = base.every / pct('speed');
  w.stagger = base.stagger * pct('crush');
  if (w.cleave && s.wide) w.cleave = { ...w.cleave, n: w.cleave.n + s.wide };
  if (w.dot) w.dot = { ...w.dot, dmg: w.dot.dmg * pct('dot'), chance: Math.min(1, w.dot.chance + (s.dotChance || 0) / 100) };
  if (w.head) w.head += (s.head || 0) / 100;
  if (s.far && w.shot) {
    w.range += s.far;
    w.shot *= 1 + s.far * 0.03;
  }
  if (s.step) w.step = Math.min(1, (w.step || 1) * pct('step'));
  // Rechtsklick
  if (w.special.dmg) w.special.dmg *= pct('specDmg');
  if (w.special.heal) w.special.heal *= pct('specHeal');
  w.special.cd /= pct('specCd');
  // zweite Fähigkeit
  const k = w.skill;
  if (k.dmg) k.dmg *= pct('skillDmg');
  if (k.wave) k.wave = { ...k.wave, range: k.wave.range + (s.waveLen || 0) };
  if (k.cry) Object.assign(k, { more: s.cryTime || 0, might: (s.cryDmg || 0) / 100 });
  if (k.knives) k.knives += s.knives || 0;
  if (k.hail) k.hail = { ...k.hail, n: k.hail.n + (s.hailN || 0) };
  if (k.ball) k.ball = { ...k.ball, r: k.ball.r + (s.ballR || 0) };
  // Meisterschlag
  const u = w.ult;
  u.cd -= s.ultCd || 0;
  if (u.storm) u.storm = { ...u.storm, n: u.storm.n + (s.ultN || 0) };
  if (u.quake) u.quake = { ...u.quake, dmg: u.quake.dmg * pct('ultDmg') };
  if (u.dance) u.more = s.ultTime || 0;
  if (u.volley) u.volley = { ...u.volley, n: u.volley.n + (s.volleyN || 0) };
  if (u.meteor) u.meteor = { ...u.meteor, dmg: u.meteor.dmg * pct('ultDmg') };
  tuned.set(t, w);
  return w;
}
