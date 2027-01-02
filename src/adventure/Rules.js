/**
 * Regeln des Abenteuermodus: Level, Ausrüstung, Waffen, Schmied, Monster. Reine Rechnung ohne Bild und Netz –
 * Host (AdventureHost.js), Anzeige (AdventureUI.js) und Tests benutzen dieselben Werte.
 *
 * Ausrüstung, Seltenheiten, Set-Boni, Heldenwerte je Level und Schmied stammen aus „Autobattle“ (eigenes Spiel des
 * Autors): dieselben Faktoren und Namen. Eigene Werte hier: Erfahrungskurve, Monster und die Waffenarten.
 *
 * Es gibt keine Klassen: Jeder kann alles tragen, die Waffe in der Hand bestimmt Angriff und Fähigkeit.
 */

import { BEASTS, TEMPERS } from './Beasts.js';
import { HOUSE, loadRest } from './Home.js';
import { STORY, STORY_VERSION, chapterOfOld, fromOld } from './Story.js';
import { GEMS, goodGem, loadBless, loadMeal, mealAdd } from './Extras.js';
import { MAX_LEVEL, smithing, worth } from './Leveling.js';
import { loadTalents, talentsOf, tuneWeapon } from './Talents.js';

export const isAdventure = (state) => state?.meta?.mode === 'adventure';

/** Der Stufenplan steht in Leveling.js */
export { MAX_LEVEL, xpFor, xpPay } from './Leveling.js';

/** Seltenheiten. mult: Faktor auf alle Werte, w: Gewicht beim Würfeln (Göttlich gibt es nur beim Schmied) */
export const RARITIES = [
  { q: 'n', name: 'Normal', mult: 1, w: 50, color: '#c8c8c8' },
  { q: 'u', name: 'Ungewöhnlich', mult: 1.4, w: 28, color: '#4fdc4a' },
  { q: 'r', name: 'Selten', mult: 1.9, w: 14, color: '#4aa0ff' },
  { q: 'e', name: 'Episch', mult: 2.6, w: 4, color: '#b768f5' },
  { q: 'l', name: 'Legendär', mult: 3.5, w: 1.5, color: '#ff9130' },
  { q: 'k', name: 'Mystisch', mult: 5, w: 0.3, color: '#ff4a4a' },
  { q: 'm', name: 'Einzigartig', mult: 8, w: 0.05, color: '#f0d820' },
  { q: 'g', name: 'Göttlich', mult: 10.5, w: 0, color: '#ff7ad0' },
];
/** ab dieser Seltenheit gehört ein Stück zu einem Set und braucht der Schmied Stahl */
export const EPIC = 3;
const MYTHIC = 5;
export const DIVINE = 7;

/** Ausrüstungsplätze mit Werten je Level: d Schaden, h Leben, k kritische Treffer (%), a Rüstung */
export const SLOTS = {
  weapon: { name: 'Waffe', d: 0.7, h: 0, k: 0.15, a: 0 },
  helmet: { name: 'Helm', d: 0, h: 2.5, k: 0, a: 1.4 },
  chest: { name: 'Rüstung', d: 0, h: 5, k: 0, a: 1.8 },
  gloves: { name: 'Handschuhe', d: 0.3, h: 0, k: 0.15, a: 0.5 },
  legs: { name: 'Hose', d: 0, h: 3, k: 0, a: 1 },
  boots: { name: 'Stiefel', d: 0, h: 1.5, k: 0.05, a: 0.6 },
  amulet: { name: 'Amulett', d: 0.4, h: 1, k: 0.2, a: 0 },
  ring: { name: 'Ring', d: 0.5, h: 0.5, k: 0.1, a: 0 },
};
export const SLOT_KEYS = Object.keys(SLOTS);

/** Sets: ab 4 Teilen wirkt der Bonus, bis 7 Teile wächst er. armorCap/critCap: Grenzen in Prozent */
export const SETS = {
  w: { name: 'Wächter', color: '#5fb85f', base: { hp: 25 }, per: { hp: 5 }, armorCap: 50, critCap: 25 },
  v: { name: 'Vollstrecker', color: '#e05a5a', base: { dmg: 10, crit: 2, hp: 2 }, per: { dmg: 5, crit: 1, hp: 1 }, armorCap: 25, critCap: 60 },
  s: { name: 'Schatten', color: '#6a9be0', base: { dodge: 10, hp: 0 }, per: { dodge: 5, hp: 1 }, armorCap: 35, critCap: 40 },
};
const NO_SET = { armorCap: 15, critCap: 50 };
const SET_MIN = 4,
  SET_MAX = 7;
/** Göttlich-Set: zählt alle göttlichen Teile und wirkt zusätzlich */
const DIVINE_SET = { base: 25, per: 3.75, max: 8 };

/**
 * Waffen. dmg: Schaden je Schlag (Faktor), every: Abstand der Schläge (s), range: Reichweite (m),
 * arc: halber Trefferwinkel (Bogenmaß), shot: Fernkampf mit Geschossgeschwindigkeit (m/s), set: Set ab Episch
 * special: Rechtsklick, cost: Ausdauer, cd: Abklingzeit (s)
 * step: Tempo kurz nach dem Schlag, wenn es von FOOTWORK.swing abweicht
 * cleave: so viele weitere Gegner (n) streift ein normaler Schlag mit diesem Anteil des Schadens (k)
 * Bogen und Stab haben freie Schüsse, bis der Gegner heran ist, und machen dafür weniger Schaden als alles im Nahkampf
 * (gemessen in tests/adventure-weapons.test.mjs). Sie reichen kaum weiter, als Monster sehen (MOBS.see).
 */
export const WEAPONS = {
  sword: { name: 'Schwert', set: 'w', dmg: 1, every: 0.45, range: 2.9, arc: 0.75, push: 3, cleave: { n: 1, k: 0.3 }, perk: 'Jeder dritte Schlag trifft 60 % härter und unterbricht Gegner beim Ausholen', special: { name: 'Wirbel', desc: 'Trifft alle Gegner rundum', cost: 35, cd: 4, dmg: 1.7, range: 3.6, arc: Math.PI, push: 5 },
    stagger: 16,
    skill: { name: 'Klingenwoge', desc: 'Eine Welle, die alle Gegner vor dir durchschneidet', cost: 30, cd: 6, dmg: 1.6, wave: { range: 10, speed: 21 } },
    ult: { name: 'Klingensturm', desc: 'Drei Sekunden lang trifft dein Schwert alles um dich herum', cd: 45, storm: { n: 10, every: 0.3, range: 4, dmg: 0.95 } } },
  heavy: { name: 'Schwere Klinge', set: 'v', dmg: 2.2, every: 0.95, range: 3.1, arc: 0.6, push: 5, breaks: true, cleave: { n: 2, k: 0.5 }, perk: 'Unterbricht Gegner beim Ausholen', special: { name: 'Erdstoß', desc: 'Schleudert Gegner im Umkreis weg und betäubt sie', cost: 45, cd: 7, dmg: 2.6, range: 4.5, arc: Math.PI, push: 9, stun: 1.2 },
    stagger: 30,
    skill: { name: 'Kriegsschrei', desc: 'Acht Sekunden lang 40 % weniger Schaden; Gegner in der Nähe greifen dich an statt deine Mitspieler', cost: 25, cd: 16, cry: 12 },
    ult: { name: 'Weltenbrecher', desc: 'Ein gewaltiger Hieb, der alle im weiten Umkreis trifft und betäubt', cd: 45, quake: { range: 7, dmg: 6.5, push: 12, stun: 3 } } },
  dagger: { name: 'Dolch', set: 's', dmg: 0.62, step: 0.85, every: 0.27, range: 2.4, arc: 0.6, push: 1, dot: { k: 'poison', chance: 0.3, dmg: 0.35, n: 4 }, perk: 'Vergiftet Gegner; von hinten doppelter Schaden', special: { name: 'Schattensprung', desc: 'Sprung nach vorn, der alles auf dem Weg trifft', cost: 30, cd: 3.5, dmg: 2.4, range: 6, arc: 0.45, push: 1, dash: 5 },
    stagger: 12,
    skill: { name: 'Klingenfächer', desc: 'Sieben Wurfdolche fliegen im Fächer und vergiften, höchstens zwei treffen denselben Gegner', cost: 30, cd: 6, dmg: 0.9, knives: 7, range: 10 },
    ult: { name: 'Schattentanz', desc: 'Sechs Sekunden lang trifft jeder Schlag kritisch und heilt dich', cd: 40, dance: 0.12 } },
  bow: { name: 'Bogen', set: 's', dmg: 0.93, step: 0.82, every: 0.7, range: 20, shot: 34, push: 2, head: 1.5, perk: 'Kopftreffer: 50 % mehr Schaden', special: { name: 'Dreifachschuss', desc: 'Drei Pfeile auf einmal', cost: 30, cd: 5, dmg: 0.7, shots: [-0.12, 0, 0.12] },
    stagger: 12,
    skill: { name: 'Pfeilhagel', desc: 'Pfeile regnen dorthin, wohin du zielst', cost: 35, cd: 9, dmg: 0.5, hail: { r: 3.2, n: 5, every: 0.35, wait: 0.6 } },
    ult: { name: 'Pfeilsturm', desc: 'Sechs Salven aus je fünf Pfeilen in Blickrichtung', cd: 40, volley: { n: 6, every: 0.25, dmg: 0.4, turns: [-0.16, -0.08, 0, 0.08, 0.16] } } },
  staff: { name: 'Zauberstab', set: 'w', dmg: 0.92, step: 0.82, every: 0.6, range: 16, shot: 22, magic: true, push: 1, dot: { k: 'burn', chance: 0.3, dmg: 0.3, n: 3 }, perk: 'Setzt Gegner in Brand', special: { name: 'Lichtwelle', desc: 'Heilt dich und Mitspieler in der Nähe', cost: 50, cd: 14, heal: 0.22, range: 9 },
    stagger: 12,
    skill: { name: 'Feuerkugel', desc: 'Explodiert beim Einschlag und setzt alle im Umkreis in Brand', cost: 30, cd: 8, dmg: 1.7, ball: { r: 3.1, speed: 18 } },
    ult: { name: 'Meteorschlag', desc: 'Ein Meteor schlägt dort ein, wohin du zielst', cd: 50, meteor: { r: 5, wait: 1.1, dmg: 5.5 } } },
};
export const WEAPON_KEYS = Object.keys(WEAPONS);

/** Namen je Seltenheit (n u r e l k m g) */
const NAMES = {
  sword: [['Rostiges Schwert', 'Einfaches Schwert'], ['Scharfes Schwert', 'Spitze Klinge'], ['Magieklinge', 'Runenschwert', 'Elfenklinge', 'Sturmklinge'], ['Drachentöter', 'Seelensäger'], ['Legendäre Klinge', 'Sonnenklinge', 'Flammschwert'], ['Götterschwert'], ['Klinge des Blutmondes'], ['Göttliche Klinge']],
  heavy: [['Holzkeule'], ['Sturmbeil'], ['Runenspalter'], ['Chaosklinge'], ['Flammenspalter'], ['Weltenzerstörer'], ['Zerstörer der Schöpfung'], ['Göttlicher Richter']],
  dagger: [['Messer'], ['Jagdmesser'], ['Mondsichel'], ['Schattenklinge'], ['Glutdorn'], ['Klinge des Untergangs'], ['Dorn der Apokalypse'], ['Göttlicher Dorn']],
  bow: [['Kurzbogen', 'Langbogen'], ['Jagdbogen'], ['Elfenbogen', 'Runenbogen'], ['Drachenbogen'], ['Sonnenbogen'], ['Bogen der Unendlichkeit'], ['Bogen des Blutmondes'], ['Göttlicher Bogen']],
  staff: [['Holzstab', 'Wanderstab'], ['Smaragdstab'], ['Runenstab', 'Kristallstab'], ['Seelenstab'], ['Flammenstab'], ['Stab der Ewigkeit'], ['Stab der Apokalypse'], ['Göttlicher Stab']],
  helmet: [['Lederhelm', 'Eisenhelm'], ['Kettenkopfschutz', 'Stahlhelm'], ['Runenhelm', 'Schuppenkopf'], ['Drachenhelm', 'Schattenmaske'], ['Legendärer Helm', 'Götterhelm'], ['Ewiger Helm', 'Helm des Weltenendes'], ['Helm des Blutmondes', 'Krone der Apokalypse'], ['Göttlicher Helm']],
  chest: [['Leinenhemd', 'Lederrüstung'], ['Verstärkte Lederrüstung', 'Kettenhemd'], ['Schuppenpanzer', 'Plattenpanzer'], ['Kampfrüstung', 'Drachenschuppen'], ['Legendärer Harnisch', 'Himmelspanzer'], ['Götterpanzer', 'Ewiger Harnisch'], ['Rüstung des Blutpakts', 'Harnisch des roten Mondes'], ['Göttlicher Harnisch']],
  gloves: [['Lederhandschuhe', 'Webhandschuhe'], ['Kettenfäustlinge', 'Kampfhandschuhe'], ['Spitzhandschuhe', 'Runenhandschuhe'], ['Feuerhandschuhe', 'Schattengriff'], ['Götterhandschuhe', 'Legendäre Fäuste'], ['Ewige Fäuste'], ['Klauen des Blutmondes'], ['Göttliche Fäuste']],
  legs: [['Leinenhose', 'Lederhose'], ['Kettenbeinschutz', 'Schuppenhose'], ['Plattenbeinharnisch', 'Runenhose'], ['Drachenbeinschutz', 'Schattenhose'], ['Legendäre Beinschienen', 'Himmelshose'], ['Götterbeinschienen'], ['Beinschienen des Blutmondes'], ['Göttliche Beinschienen']],
  boots: [['Lederstiefel', 'Reisestiefel'], ['Windstiefel', 'Leichte Stiefel'], ['Sturmstiefel', 'Runenstiefel'], ['Geisterstiefel', 'Schattenstiefel'], ['Götterstiefel', 'Legendäre Stiefel'], ['Ewige Stiefel'], ['Stiefel des roten Todes'], ['Göttliche Stiefel']],
  amulet: [['Holzamulett', 'Steinamulett'], ['Glücksamulett', 'Silberamulett'], ['Amulett der Weisen', 'Mondamulett'], ['Drachenamulett', 'Schicksalsamulett'], ['Legendäres Amulett', 'Himmelsauge'], ['Götteramulett', 'Ewiges Amulett'], ['Amulett des roten Chaos'], ['Göttliches Amulett']],
  ring: [['Eisenring', 'Kupferring'], ['Silberring', 'Bronzering'], ['Saphirring', 'Smaragdring'], ['Rubinring', 'Diamantring'], ['Legendärer Ring', 'Götterring'], ['Ewiger Ring', 'Ring der Unendlichkeit'], ['Ring des Blutmondes', 'Siegel der Apokalypse'], ['Göttlicher Ring']],
};
export const itemName = (it) => {
  const list = NAMES[it.s === 'weapon' ? it.w : it.s][it.r];
  return list[it.n % list.length];
};
/** Name der Bilddatei (public/assets/adventure/items bzw. hand) */
/** Was man an der Figur sieht: Platz → Bildname der Waffe und Rüstung */
export const wornOf = (gear) => Object.fromEntries(['weapon', 'helmet', 'chest', 'gloves', 'legs', 'boots'].filter((s) => gear?.[s]).map((s) => [s, itemArt(gear[s])]));
export const itemArt = (it) => (it.s === 'weapon' ? `${RARITIES[it.r].q}_${it.w}` : `${RARITIES[it.r].q}${it.c && it.c !== 'w' ? it.c : ''}_${it.s}`);

/** Seltenheit würfeln; luck > 1 macht seltene Stücke häufiger */
export function rollRarity(rnd, luck = 1) {
  const w = RARITIES.map((r, i) => r.w * Math.pow(luck, i));
  let x = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) if ((x -= w[i]) < 0) return i;
  return 0;
}

let itemSeq = 0;
const SET_KEYS = Object.keys(SETS);
/** Ausrüstungsstück erzeugen. Werte = Platz × Level × Seltenheit */
/** höchste Seltenheit, die Beute dieses Levels haben kann: Am Anfang Einfaches, das Beste erst spät */
export const rarityCap = (level) => (level < 6 ? 2 : level < 15 ? 3 : level < 32 ? 4 : level < 48 ? 5 : 6);
export function makeItem(rnd, level, { slot = null, weapon = null, rarity = null, set = null, luck = 1, better = 0 } = {}) {
  const s = slot || (rnd() < 0.26 ? 'weapon' : SLOT_KEYS[1 + Math.floor(rnd() * (SLOT_KEYS.length - 1))]),
    def = SLOTS[s],
    r = rarity ?? Math.min(rarityCap(level) + better, rollRarity(rnd, luck)),
    l = Math.max(1, Math.min(MAX_LEVEL, Math.round(level))),
    k = l * RARITIES[r].mult;
  const it = { id: `i${Date.now().toString(36)}${(itemSeq++).toString(36)}${Math.floor(rnd() * 1296).toString(36)}`, s, l, r, n: Math.floor(rnd() * 12) };
  if (s === 'weapon') {
    it.w = weapon || WEAPON_KEYS[Math.floor(rnd() * WEAPON_KEYS.length)];
    // Spanne: Die Waffe streut um diesen Anteil ihres Schadens nach oben und unten
    it.sp = Math.round(rnd() * 60) / 100;
  }
  if (r >= EPIC) it.c = s === 'weapon' ? WEAPONS[it.w].set : set || SET_KEYS[Math.floor(rnd() * 3)];
  if (def.d) it.d = Math.max(1, Math.round(def.d * k));
  if (def.h) it.h = Math.max(1, Math.round(def.h * k));
  if (def.k) it.k = Math.round(def.k * k * 10) / 10;
  if (def.a) it.a = Math.max(1, Math.round(def.a * k));
  return it;
}

/** grober Wert eines Stücks zum Vergleichen (Waffen verschiedener Art sind gleich stark) */
export const itemPower = (it) => (it ? Math.round((it.d || 0) * 10 + (it.h || 0) * 1 + (it.a || 0) * 2.5 + (it.k || 0) * 4) : 0);
export const itemGold = (it) => Math.max(1, Math.round(it.l * RARITIES[it.r].mult * 1.5));

// ------------------------------------------------------------------ Schmied

export const MATS = { e: { name: 'Eisen', color: '#b9c0c8' }, s: { name: 'Stahl', color: '#7fb2e8' }, t: { name: 'Titan', color: '#ff7ad0' } };
/** Zerlegen: Ausbeute aus Level × Seltenheit */
export function dismantle(it) {
  const k = it.l * RARITIES[it.r].mult;
  return { e: Math.max(1, Math.round(k * 0.4)), s: it.r >= EPIC ? Math.round(k * 0.12) : 0, t: it.r >= MYTHIC ? Math.max(1, Math.round(it.l * 0.04)) : 0 };
}
/** Herstellen: bis Selten aus Eisen, ab Episch aus Stahl, Göttlich zusätzlich aus Titan */
export function craftCost(level, r) {
  const k = level * RARITIES[r].mult * smithing(level);
  return { e: r < EPIC ? Math.max(1, Math.round(k * 0.8)) : 0, s: r >= EPIC ? Math.max(1, Math.round(k * 0.5)) : 0, t: r === DIVINE ? Math.max(1, Math.round(k * 0.02)) : 0 };
}
/** Natürliche Erze geben beim Abbauen sofort Schmiedematerial */
const ORE_MATS = { coal: { e: 1 }, copper: { e: 1 }, tin: { e: 1 }, iron: { e: 3 }, silver: { s: 1 }, gold: { s: 1 }, platinum: { s: 2 }, titanium: { t: 1 } };
/** @returns {{e:number,s:number,t:number}|null} Material aus einer Ladung abgebauter Rohstoffe */
export function oreMats(items) {
  const out = { e: 0, s: 0, t: 0 };
  for (const [k, n] of Object.entries(items)) for (const [m, per] of Object.entries(ORE_MATS[k] || {})) out[m] += per * n;
  return out.e + out.s + out.t ? out : null;
}
export const canPay = (mat, cost) => Object.keys(MATS).every((k) => (mat[k] || 0) >= cost[k]);

// ------------------------------------------------------------------ Held

/** Ausbaustufe von Spitzhacke, Axt und Schaufel: wächst mit dem Helden (Level 5, 10 und 15) */
export const toolLevel = (level) => Math.min(4, 1 + Math.floor(level / 5));
/** bis zu dieser Härte kommt die beste Spitzhacke; Bohrer gibt es im Abenteuermodus nicht */
export const MAX_HARDNESS = 5;

export const BAG_SIZE = 40;
export const MAX_POTIONS = 20;
export const POTION = { heal: 0.45, cd: 8 };
export const potionPrice = (level) => 10 + level * 4;

/** Neuer Held: rostiges Schwert und drei Heiltränke; Rüstung findet oder kauft man, Begleiter verdient man sich */
export function newHero() {
  const mid = () => 0;
  return {
    level: 1,
    xp: 0,
    gold: 0,
    hp: 100,
    potions: 3,
    mat: { e: 0, s: 0, t: 0 },
    gear: { weapon: makeItem(mid, 1, { slot: 'weapon', weapon: 'sword', rarity: 0 }) },
    bag: [],
    kills: 0,
    deaths: 0,
    /** Siege seit dem letzten Fund: Wer länger leer ausgeht, findet sicher etwas */
    dry: 0,
    food: { apple: 0, berry: 0, shroom: 0, herb: 0, meat: 0 },
    /** Edelsteine für Waffen */
    gems: { fire: 0, ice: 0, blood: 0 },
    /** gelernte Knoten je Baum (Talents.js); beim Lernen entsteht immer ein neues Objekt */
    talents: {},
    /** gegessenes Gericht { k, left: Sekunden } */
    meal: null,
    bless: null,
    rest: null,
    fame: {}, // Ansehen je Siedlung
    houses: {}, // eigene Häuser: Siedlung -> Ausbaustufe
    stash: [], // Truhe im Haus
    garden: {}, // zuletzt geerntet (ms)
    quests: [],
    /** erledigte Aufträge je Bewohner: Davon hängt sein nächstes Angebot ab */
    rounds: {},
    story: 0, // nächstes Kapitel der Geschichte
    tale: STORY_VERSION,
    lately: [], // zuletzt besiegte Dungeons, der letzte zuerst
    beaten: {}, // Art des Dungeons -> so oft bezwungen, mit _hard im schweren Modus
    done: 0,
    dungeons: 0,
    raids: 0,
    pets: [],
    pet: null,
    /** offene Wahl eines Begleiters */
    pick: 0,
    shop: null,
    /** zuletzt besuchte Siedlung: Dort steht man wieder auf, dorthin führt die Rückkehr */
    home: null,
    /** besuchte Siedlungen („x,z“): Dorthin fährt die Kutsche */
    seen: [],
  };
}

/** Gespeicherten Helden prüfen (alte oder beschädigte Stände) */
export function loadHero(h) {
  if (!h || typeof h !== 'object') return newHero();
  const n = (v, lo, hi, def) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def);
  const good = (it) => it && goodGem(it) && Object.hasOwn(SLOTS, it.s) && RARITIES[it.r] && typeof it.id === 'string' && Number.isInteger(it.n) && it.l >= 1 && it.l <= MAX_LEVEL && (it.s !== 'weapon' || Object.hasOwn(WEAPONS, it.w)) && (!it.c || Object.hasOwn(SETS, it.c)) && ['d', 'h', 'k', 'a', 'sp'].every((k) => it[k] === undefined || Number.isFinite(it[k]));
  const gear = {};
  for (const s of SLOT_KEYS) if (good(h.gear?.[s]) && h.gear[s].s === s) gear[s] = h.gear[s];
  if (!gear.weapon) gear.weapon = newHero().gear.weapon;
  const mat = Object.fromEntries(Object.keys(MATS).map((k) => [k, Math.floor(n(h.mat?.[k], 0, 1e9, 0))]));
  const int = (v, hi = 1e9) => Math.floor(n(v, 0, hi, 0)),
    obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}),
    fresh = newHero(),
    perTown = (o, hi) => Object.fromEntries(Object.entries(obj(o)).filter(([k, v]) => /^-?\d{1,6},-?\d{1,6}$/.test(k) && v > 0 && v <= hi).slice(0, 400));
  // Kapitel zählten bis 0.18.1 anders
  const old = h.tale !== STORY_VERSION;
  const quests = (Array.isArray(h.quests) ? h.quests : [])
    .filter((q) => q && typeof q.id === 'string' && typeof q.npc === 'string' && ['gather', 'kill', 'hunt', 'bounty', 'courier', 'escort', 'dungeon', 'mine', 'elite', 'raid', 'pet'].includes(q.type) && typeof q.what === 'string' && q.need >= 1 && Number.isFinite(q.gold + q.xp) && (!['kill', 'hunt'].includes(q.type) || Object.hasOwn(MOBS, q.what)) && (q.type !== 'courier' || typeof q.to === 'string') && (q.story === undefined || (Number.isInteger(q.story) && q.story >= 0 && q.story < STORY.length)) && (!['gather', 'pet'].includes(q.type) || Object.hasOwn(fresh.food, q.what)) && (!['dungeon', 'raid', 'bounty', 'courier', 'escort'].includes(q.type) || Number.isFinite(q.place?.x + q.place?.z)))
    .slice(0, 5)
    .map((q) => ({ ...q, have: int(q.have), ...(old && q.story !== undefined && { story: chapterOfOld(q.story), id: `story-${STORY[chapterOfOld(q.story)]?.id}` }) }));
  const pets = (Array.isArray(h.pets) ? h.pets : []).filter((k) => typeof k === 'string' && /^[a-z]{2,12}$/.test(k)).slice(0, 12);
  return {
    level: Math.floor(n(h.level, 1, MAX_LEVEL, 1)), xp: n(h.xp, 0, 1e9, 0), gold: int(h.gold, 1e12), hp: n(h.hp, 0, 1e6, 100), potions: int(h.potions, MAX_POTIONS), mat, gear, bag: (Array.isArray(h.bag) ? h.bag : []).filter(good).slice(0, BAG_SIZE), kills: int(h.kills), deaths: int(h.deaths), dry: int(h.dry),
    food: Object.fromEntries(Object.keys(fresh.food).map((k) => [k, int(h.food?.[k])])),
    gems: Object.fromEntries(Object.keys(GEMS).map((k) => [k, int(h.gems?.[k])])),
    talents: loadTalents(h.talents, Math.floor(n(h.level, 1, MAX_LEVEL, 1))),
    meal: loadMeal(h.meal),
    bless: loadBless(h.bless),
    rest: loadRest(h.rest),
    fame: perTown(h.fame, 1e6),
    houses: perTown(h.houses, HOUSE.length),
    garden: perTown(h.garden, 1e14),
    stash: (Array.isArray(h.stash) ? h.stash : []).filter(good).slice(0, HOUSE.at(-1).stash),
    quests,
    rounds: Object.fromEntries(Object.entries(obj(h.rounds)).filter(([, v]) => Number.isInteger(v) && v > 0).slice(0, 2000)),
    story: old ? quests.find((q) => q.story !== undefined)?.story ?? fromOld(int(h.story, STORY.length), h.level || 1) : int(h.story, STORY.length),
    tale: STORY_VERSION,
    lately: (Array.isArray(h.lately) ? h.lately : []).filter((k) => typeof k === 'string').slice(0, 4),
    beaten: Object.fromEntries(Object.entries(obj(h.beaten)).filter(([k, v]) => /^[a-z_]{2,24}$/.test(k) && v > 0).slice(0, 60)),
    done: int(h.done), dungeons: int(h.dungeons), raids: int(h.raids),
    pets, pet: pets.includes(h.pet) ? h.pet : null, pick: int(h.pick, 4),
    shop: typeof h.shop?.key === 'string' && Array.isArray(h.shop.sold) ? { key: h.shop.key, sold: h.shop.sold.filter(Number.isInteger) } : null,
    home: Number.isFinite(h.home?.x + h.home?.y + h.home?.z + h.home?.yaw) ? { x: h.home.x, y: h.home.y, z: h.home.z, yaw: h.home.yaw, n: String(h.home.n || '') } : null,
    seen: (Array.isArray(h.seen) ? h.seen : []).filter((k) => typeof k === 'string' && /^-?\d{1,6},-?\d{1,6}$/.test(k)).slice(0, 400),
  };
}

/** Getragene Teile je Set und wirkende Boni: { count: {w,v,s,g}, active: 'w'|…|null, hp, dmg, crit, dodge } (Prozent) */
export function setBonus(gear) {
  const count = { w: 0, v: 0, s: 0, g: 0 };
  for (const it of Object.values(gear)) {
    if (!it || it.r < EPIC) continue;
    if (it.c) count[it.c]++;
    if (it.r === DIVINE) count.g++;
  }
  const out = { count, active: null, hp: 0, dmg: 0, crit: 0, dodge: 0 };
  const best = SET_KEYS.reduce((a, b) => (count[b] > count[a] ? b : a));
  if (count[best] >= SET_MIN) {
    out.active = best;
    const more = Math.min(count[best], SET_MAX) - SET_MIN;
    for (const [k, v] of Object.entries(SETS[best].base)) out[k] = v + (SETS[best].per[k] || 0) * more;
  }
  if (count.g >= SET_MIN) {
    out.divine = DIVINE_SET.base + DIVINE_SET.per * (Math.min(count.g, DIVINE_SET.max) - SET_MIN);
  }
  return out;
}

/** Boni der Begleiter in Prozent (Namen und Texte in Quests.js) */
export const PET_ADD = { dog: { dmg: 6 }, cat: { crit: 4 }, fox: { gold: 12 }, penguin: { hp: 8 } };

/** Werte eines Helden aus Level und Ausrüstung */
export function heroStats(h) {
  const l = h.level - 1,
    sum = { d: 0, h: 0, k: 0, a: 0 };
  for (const it of Object.values(h.gear)) if (it) for (const k of Object.keys(sum)) sum[k] += it[k] || 0;
  const set = setBonus(h.gear),
    cap = SETS[set.active] || NO_SET,
    kind = WEAPONS[h.gear.weapon?.w] ? h.gear.weapon.w : 'sword',
    tal = talentsOf(h, kind),
    T = tal.sum,
    weapon = tuneWeapon(WEAPONS[kind], tal),
    pet = PET_ADD[h.pet] || {},
    meal = mealAdd(h),
    more = (1 + (T.dmg || 0) / 100) * (1 + (set.dmg + (pet.dmg || 0) + (meal.dmg || 0)) / 100) * (1 + (set.divine || 0) / 100),
    spread = Math.round((h.gear.weapon?.d || 0) * (h.gear.weapon?.sp || 0));
  const lo = (3 + l * 2 + sum.d - spread) * more,
    hi = (5 + l * 3 + sum.d + spread) * more;
  return {
    maxHp: Math.round((100 + l * 22 + sum.h) * (1 + (set.hp + (pet.hp || 0) + (meal.hp || 0)) / 100) * (1 + (T.hp || 0) / 100) * (1 + (set.divine || 0) / 100)),
    armor: Math.round(sum.a * (1 + (T.armor || 0) / 100)),
    /** Schaden vor dem Waffenfaktor */
    min: Math.max(1, Math.round(lo)),
    max: Math.max(1, Math.round(hi)),
    crit: Math.min(cap.critCap, 5 + sum.k + set.crit + (pet.crit || 0)) + (T.crit || 0),
    /** Zuschlag auf Gold von Gegnern (%) */
    greed: (pet.gold || 0) + (T.greed || 0),
    /** Schadensminderung in Prozent gegen einen Gegner gleichen Levels */
    soak: Math.min(cap.armorCap, ((sum.a * (1 + (T.armor || 0) / 100)) / (sum.a * (1 + (T.armor || 0) / 100) + h.level * 15)) * 100),
    armorCap: cap.armorCap,
    dodge: set.dodge + (T.dodge || 0),
    every: weapon.every,
    regen: (1 + h.level * 0.25) * (1 + (T.regen || 0) / 100),
    /** durch Essen und Segen: Ausdauer je Sekunde (Faktor), Leben je Sekunde (Anteil), Erfahrung (Faktor) */
    stam: 1 + ((meal.stam || 0) + (T.stam || 0)) / 100,
    feed: (meal.heal || 0) / 100,
    learn: 1 + ((meal.xp || 0) + (T.learn || 0)) / 100,
    set,
    kind,
    weapon,
    /** gelernte Boni (Talents.js) und erlernte Fähigkeiten */
    tal: T,
    moves: tal.moves,
  };
}
/** Anteil des Schadens, der durch die Rüstung kommt; gegen höhere Gegner schützt sie weniger */
export const soak = (st, level) => 1 - Math.min(st.armorCap, (st.armor / (st.armor + level * 15)) * 100) / 100;

// ------------------------------------------------------------------ Monster

/**
 * Monster. hp/dmg: Faktoren auf die Werte ihres Levels, r/h: Körper (m), speed: m/s, reach: Angriffsweite,
 * wind: Ausholen (s) – so lange sieht man den Angriff kommen –, every: Pause danach, shot: Fernkampf, night: nur nachts,
 * pack: tritt in Gruppen auf, lead: Name und Bild des Anführers, pic: Bild, w: Häufigkeit,
 * biomes: lebt nur dort, home: lebt vor allem dort (anderswo selten), mine: nur tief unter der Erde
 */
export const MOBS = {
  slime: { name: 'Schleim', pic: 'schleim', lead: ['Riesenschleim', 'schleim'], hp: 0.8, dmg: 0.75, scale: 0.7, r: 0.45, h: 0.8, top: 0.8, arm: 0.9, speed: 2.4, wind: 0.55, every: 1.3, see: 11, hop: true, pack: 2, from: 1, w: 5, home: ['plains', 'flower_meadow', 'cherry_grove', 'birch_forest', 'swamp', 'mangrove_swamp', 'tropical', 'forest'] },
  goblin: { name: 'Goblin-Krieger', pic: 'goblin_krieger', lead: ['Goblin-Häuptling', 'goblin_haeuptling'], hp: 1, dmg: 1, scale: 0.85, r: 0.36, wide: 0.46, h: 1.3, top: 1.5, arm: 1.05, speed: 3.9, wind: 0.5, every: 1.2, see: 16, pack: 1, from: 1, w: 4, home: ['forest', 'dark_forest', 'autumn_forest', 'plains', 'badlands', 'savanna'] },
  wolf: { name: 'Tollwütiger Wolf', pic: 'tollwuetiger_wolf', lead: ['Fluchwolf', 'fluchwolf'], hp: 0.85, dmg: 0.95, scale: 0.85, r: 0.34, len: 0.6, front: 0.97, h: 1.05, top: 1.2, arm: 0.8, speed: 5.2, wind: 0.4, every: 1.1, see: 19, pack: 2, from: 2, w: 3.5, home: ['forest', 'taiga', 'snowy_taiga', 'tundra', 'snowy_plains', 'alpine', 'dark_forest', 'redwood_forest'] },
  archer: { name: 'Goblin-Bogenschütze', pic: 'goblin_bogenschuetze', lead: ['Goblin-Meisterschütze', 'goblin_bogenschuetze'], hp: 0.7, dmg: 0.85, scale: 0.85, r: 0.36, h: 1.3, top: 1.5, reach: 20, speed: 3.4, wind: 0.8, every: 1.9, see: 22, shot: 19, from: 2, w: 1.6, home: ['forest', 'dark_forest', 'autumn_forest', 'badlands', 'savanna'] },
  spider: { name: 'Höhlenspinne', pic: 'kanalspinne', lead: ['Spinnenkönigin', 'kanalspinne'], hp: 0.75, dmg: 0.9, scale: 0.8, r: 0.6, len: 0.25, front: 0.62, h: 0.9, top: 0.95, arm: 0.85, speed: 4.9, wind: 0.35, every: 1, see: 15, deep: 5, dot: { k: 'poison', chance: 0.35, dmg: 0.22, n: 4 }, from: 3, w: 2.5, home: ['dark_forest', 'tropical', 'bamboo_forest', 'redwood_forest', 'mangrove_swamp'] },
  shaman: { name: 'Goblin-Schamane', pic: 'goblin_schamane', lead: ['Goblin-Oberschamane', 'goblin_schamane'], hp: 0.75, dmg: 1.15, scale: 0.92, r: 0.36, h: 1.3, top: 1.55, reach: 17, speed: 3.2, wind: 0.9, every: 2.3, see: 20, shot: 13, magic: true, dot: { k: 'burn', chance: 0.4, dmg: 0.2, n: 3 }, from: 4, w: 1.3, home: ['dark_forest', 'swamp', 'autumn_forest', 'badlands', 'bamboo_forest'] },
  phantom: { name: 'Nebelphantom', pic: 'nebelphantom', lead: ['Ruheloses Phantom', 'nebelphantom'], hp: 0.65, dmg: 1.1, scale: 0.95, r: 0.38, h: 1.95, top: 2.1, reach: 14, speed: 4.2, wind: 0.7, every: 1.9, see: 22, shot: 16, magic: true, float: true, from: 2, night: true, w: 4 },
  troll: { name: 'Waldtroll', pic: 'waldtroll', lead: ['Trollkönig', 'trollkoenig'], hp: 2.8, dmg: 1.75, scale: 0.92, r: 0.85, h: 2.5, top: 2.9, arm: 1.7, speed: 3.1, wind: 0.95, every: 1.9, see: 18, big: true, from: 5, w: 1.3, home: ['swamp', 'dark_forest', 'redwood_forest', 'taiga', 'mangrove_swamp', 'alpine'] },
  ogre: { name: 'Oger', pic: 'oger', lead: ['Ogerhäuptling', 'ogerhaeuptling'], hp: 3.3, dmg: 1.9, scale: 0.95, r: 0.95, h: 2.5, top: 2.75, arm: 1.7, speed: 3, wind: 1, every: 2, see: 16, big: true, deep: 2.5, from: 6, w: 1.2, biomes: ['alpine', 'badlands', 'taiga', 'snowy_taiga', 'tundra', 'redwood_forest', 'autumn_forest'] },
  orc: { name: 'Ork-Krieger', pic: 'ork_krieger', lead: ['Ork-Kriegsfürst', 'ork_kriegsfuerst'], hp: 1.5, dmg: 1.35, r: 0.62, h: 1.9, top: 2.05, arm: 1.35, speed: 3.8, wind: 0.6, every: 1.4, see: 18, from: 8, w: 3, home: ['badlands', 'savanna', 'desert', 'plains', 'mediterranean', 'tundra'] },
  golem: { name: 'Steingolem', pic: 'steingolem', lead: ['Runengolem', 'runengolem'], hp: 3.6, dmg: 1.85, r: 0.95, h: 2.45, top: 2.6, arm: 1.6, speed: 2.3, wind: 1.1, every: 2.2, see: 13, big: true, deep: 4, from: 10, w: 1.3, home: ['alpine', 'badlands', 'desert', 'tundra', 'mediterranean'] },
  // Monster der Biome (biomes) und der äußeren Regionen
  toad: { name: 'Giftkröte', pic: 'giftkroete', lead: ['Krötenmutter', 'kroetenmutter'], hp: 1.1, dmg: 0.95, r: 0.6, front: 0.67, h: 0.78, top: 0.8, arm: 1.2, speed: 2.9, wind: 0.55, every: 1.4, see: 13, hop: true, pack: 1, dot: { k: 'poison', chance: 0.6, dmg: 0.22, n: 4 }, from: 8, w: 6, biomes: ['swamp', 'mangrove_swamp'] },
  fungus: { name: 'Pilzling', pic: 'pilzling', lead: ['Pilzkönig', 'pilzkoenig'], hp: 0.9, dmg: 0.85, r: 0.37, h: 1.15, top: 1.32, arm: 1, speed: 3.3, wind: 0.55, every: 1.3, see: 14, pack: 2, dot: { k: 'poison', chance: 0.4, dmg: 0.2, n: 4 }, from: 7, w: 4.5, biomes: ['forest', 'dark_forest', 'birch_forest', 'autumn_forest', 'redwood_forest', 'swamp'] },
  bandit: { name: 'Wegelagerer', pic: 'wegelagerer', lead: ['Räuberhauptmann', 'raeuberhauptmann'], hp: 1, dmg: 1.1, scale: 1.05, r: 0.42, h: 1.58, top: 1.66, arm: 1.1, speed: 4.4, wind: 0.42, every: 1.1, see: 18, pack: 1, from: 10, w: 3.5, biomes: ['plains', 'forest', 'birch_forest', 'autumn_forest', 'cherry_grove', 'flower_meadow', 'mediterranean', 'bamboo_forest'] },
  kobold: { name: 'Frostkobold', pic: 'frostkobold', lead: ['Frostschamane', 'frostschamane'], hp: 0.9, dmg: 0.9, scale: 0.95, r: 0.36, h: 1.23, top: 1.48, reach: 14, speed: 4.2, wind: 0.7, every: 1.9, see: 19, shot: 15, magic: true, missile: 'ice', pack: 1, dot: { k: 'chill', chance: 0.35, dmg: 0.08, n: 3 }, from: 12, w: 5, biomes: ['snowy_plains', 'snowy_taiga', 'taiga', 'tundra', 'alpine'] },
  scorpion: { name: 'Riesenskorpion', pic: 'riesenskorpion', lead: ['Skorpionkönig', 'skorpionkoenig'], hp: 1.6, dmg: 1.3, scale: 1.15, r: 0.55, len: 0.5, front: 1.2, h: 1, top: 1.3, arm: 0.9, speed: 4.1, wind: 0.6, every: 1.5, see: 15, dot: { k: 'poison', chance: 0.5, dmg: 0.24, n: 4 }, from: 15, w: 5, biomes: ['desert', 'badlands'] },
  horror: { name: 'Moorschrecken', pic: 'moorschrecken', lead: ['Moorfürst', 'moorfuerst'], hp: 2.4, dmg: 1.6, scale: 1.05, r: 0.7, h: 2.02, top: 2.36, arm: 1.5, speed: 2.6, wind: 0.95, every: 1.9, see: 14, big: true, dot: { k: 'poison', chance: 0.3, dmg: 0.2, n: 4 }, from: 18, w: 4, biomes: ['swamp', 'mangrove_swamp', 'dark_forest'] },
  werewolf: { name: 'Werwolf', pic: 'werwolf', lead: ['Rudelführer', 'rudelfuehrer'], hp: 1.7, dmg: 1.35, scale: 1.05, r: 0.68, h: 2, top: 2.25, arm: 1.25, speed: 5, wind: 0.42, every: 1.1, see: 21, rush: true, night: true, from: 20, w: 4.5 },
  lizard: { name: 'Echsenkrieger', pic: 'echsenkrieger', lead: ['Echsenhäuptling', 'echsenhaeuptling'], hp: 1.5, dmg: 1.4, scale: 1.25, r: 0.52, h: 1.64, top: 1.9, arm: 1.8, speed: 4.3, wind: 0.6, every: 1.4, see: 18, pack: 1, from: 22, w: 5, biomes: ['tropical', 'palm_coast', 'bamboo_forest', 'mangrove_swamp'] },
  witch: { name: 'Moorhexe', pic: 'moorhexe', lead: ['Hexenmutter', 'hexenmutter'], hp: 1.1, dmg: 1.25, scale: 1.1, r: 0.4, h: 1.8, top: 2.4, reach: 17, speed: 3.7, wind: 0.85, every: 2, see: 22, shot: 15, magic: true, missile: 'bolt', dot: { k: 'poison', chance: 0.45, dmg: 0.2, n: 4 }, from: 24, w: 3.5, biomes: ['swamp', 'mangrove_swamp', 'dark_forest', 'autumn_forest', 'taiga'] },
  minotaur: { name: 'Minotaurus', pic: 'minotaurus', lead: ['Minotaurenfürst', 'minotaurenfuerst'], hp: 2.6, dmg: 1.8, scale: 1.15, r: 0.8, h: 2.3, top: 2.65, arm: 1.5, speed: 3.7, wind: 0.85, every: 1.8, see: 18, big: true, rush: true, from: 26, w: 4, biomes: ['savanna', 'mediterranean', 'badlands', 'plains'] },
  treant: { name: 'Baumhüter', pic: 'baumhueter', lead: ['Uralter Baumhüter', 'uralter_baumhueter'], hp: 4, dmg: 2, scale: 0.95, r: 0.95, h: 3.6, top: 4.15, arm: 1.7, speed: 2.2, wind: 1.15, every: 2.3, see: 14, big: true, quake: true, from: 30, w: 4, biomes: ['dark_forest', 'redwood_forest', 'forest', 'autumn_forest', 'birch_forest', 'cherry_grove'] },
  icegiant: { name: 'Eisriese', pic: 'eisriese', lead: ['Eisfürst', 'eisfuerst'], hp: 3.8, dmg: 2.1, scale: 1.18, r: 1.1, h: 2.95, top: 3.4, arm: 1.6, speed: 2.7, wind: 1.1, every: 2.1, see: 16, big: true, dot: { k: 'chill', chance: 0.7, dmg: 0.05, n: 4 }, from: 34, w: 4, biomes: ['snowy_plains', 'snowy_taiga', 'taiga', 'tundra', 'alpine'] },
  knight: { name: 'Schattenritter', pic: 'schattenritter', lead: ['Schattenfürst', 'schattenfuerst'], hp: 2, dmg: 1.25, scale: 1.45, r: 0.66, h: 1.95, top: 2.3, arm: 1.3, speed: 4.6, wind: 0.38, every: 0.85, see: 20, night: true, from: 38, w: 6 },
  flame: { name: 'Flammengeist', pic: 'flammengeist', lead: ['Seelenfeuer', 'seelenfeuer'], hp: 1.7, dmg: 1.5, scale: 1.45, r: 0.38, h: 1.95, top: 2.3, reach: 16, speed: 3.9, wind: 0.8, every: 2, see: 22, shot: 15, magic: true, missile: 'flame', float: true, dot: { k: 'burn', chance: 0.6, dmg: 0.2, n: 3 }, from: 42, w: 4, biomes: ['desert', 'badlands', 'savanna', 'mediterranean', 'palm_coast'] },
  demon: { name: 'Dämon', pic: 'daemon', lead: ['Dämonenfürst', 'daemonenfuerst'], hp: 4.2, dmg: 2.3, scale: 1.3, r: 1.05, h: 2.8, top: 3.55, arm: 1.6, speed: 3.9, wind: 0.9, every: 1.9, see: 22, big: true, spit: 14, missile: 'flame', dot: { k: 'burn', chance: 0.4, dmg: 0.2, n: 3 }, from: 48, w: 3, home: ['badlands', 'desert', 'dark_forest', 'savanna'] },
  // ferne Regionen
  mummy: { name: 'Mumie', pic: 'mumie', lead: ['Sonnenkönig', 'sonnenkoenig'], hp: 2.2, dmg: 1.45, scale: 1.42, r: 0.55, h: 2, top: 2.07, arm: 1.3, speed: 3.2, wind: 0.6, every: 1.5, see: 18, pack: 1, dot: { k: 'poison', chance: 0.45, dmg: 0.2, n: 4 }, from: 50, w: 5, biomes: ['desert', 'badlands', 'savanna', 'mediterranean'] },
  skeleton: { name: 'Knochenkrieger', pic: 'knochenkrieger', lead: ['Knochenfürst', 'knochenfuerst'], hp: 1.3, dmg: 1.25, scale: 1.27, r: 0.48, h: 2.2, top: 2.31, arm: 1.3, speed: 4.7, wind: 0.42, every: 1.05, see: 20, pack: 1, night: true, from: 52, w: 6 },
  lich: { name: 'Knochenmagier', pic: 'lich', lead: ['Erzlich', 'erzlich'], hp: 1.9, dmg: 1.45, scale: 1.45, r: 0.4, h: 1.85, top: 2.02, reach: 17, speed: 3.6, wind: 0.85, every: 1.9, see: 23, shot: 15, magic: true, missile: 'soul', float: true, dot: { k: 'chill', chance: 0.4, dmg: 0.08, n: 3 }, from: 58, w: 3, home: ['dark_forest', 'tundra', 'swamp', 'desert', 'snowy_taiga'] },
  crab: { name: 'Panzerkrabbe', pic: 'panzerkrabbe', lead: ['Korallenkrabbe', 'korallenkrabbe'], hp: 3.4, dmg: 1.7, scale: 1.68, r: 0.7, front: 0.86, h: 1.4, top: 1.76, arm: 0.9, speed: 3, wind: 0.8, every: 1.7, see: 16, big: true, from: 60, w: 5, biomes: ['palm_coast', 'tropical', 'mangrove_swamp', 'swamp'] },
  naga: { name: 'Tiefenwächter', pic: 'tiefenwaechter', lead: ['Tiefenfürst', 'tiefenfuerst'], hp: 2.3, dmg: 1.6, scale: 1.14, r: 0.68, h: 2.32, top: 2.6, arm: 1.8, speed: 4.1, wind: 0.65, every: 1.5, see: 20, spit: 15, missile: 'tide', pack: 1, dot: { k: 'chill', chance: 0.4, dmg: 0.06, n: 3 }, from: 62, w: 5, biomes: ['swamp', 'mangrove_swamp', 'tropical', 'palm_coast', 'bamboo_forest'] },
  gargoyle: { name: 'Wasserspeier', pic: 'gargoyle', lead: ['Uralter Wasserspeier', 'gargoylenfuerst'], hp: 2.8, dmg: 1.9, scale: 1.12, r: 0.75, h: 2.3, top: 2.65, arm: 1.5, speed: 3.9, wind: 0.8, every: 1.7, see: 20, big: true, rush: true, from: 66, w: 5, biomes: ['alpine', 'taiga', 'tundra', 'snowy_plains', 'snowy_taiga', 'dark_forest', 'redwood_forest'] },
  storm: { name: 'Sturmgeist', pic: 'sturmgeist', lead: ['Sturmfürst', 'sturmfuerst'], hp: 1.9, dmg: 1.5, scale: 1.26, r: 0.5, h: 2.02, top: 2.35, reach: 18, speed: 4.4, wind: 0.75, every: 1.8, see: 24, shot: 18, magic: true, missile: 'spark', float: true, from: 68, w: 4, home: ['alpine', 'plains', 'palm_coast', 'flower_meadow', 'cherry_grove', 'tundra'] },
  stalker: { name: 'Leerenjäger', pic: 'leerenjaeger', lead: ['Leerenfürst', 'leerenfuerst'], hp: 2.2, dmg: 1.4, scale: 1.1, r: 0.6, h: 2.3, top: 2.72, arm: 1.5, speed: 5.1, wind: 0.38, every: 0.95, see: 24, night: true, from: 72, w: 6 },
  dragon: { name: 'Drache', pic: 'drache', lead: ['Weltenfresser', 'weltenfresser'], hp: 4.2, dmg: 2.5, scale: 1.6, r: 0.62, len: 0.75, front: 1.62, h: 2.6, top: 2.95, arm: 0.85, speed: 4, wind: 0.95, every: 1.9, see: 26, big: true, spit: 16, missile: 'flame', dot: { k: 'burn', chance: 0.6, dmg: 0.2, n: 3 }, from: 76, w: 1.3 },
  // Monster, die nur in ihrer Landschaft leben, schon ab Level 1 (Figuren: MonsterHome.js)
  wasp: { name: 'Riesenwespe', pic: 'riesenwespe', lead: ['Wespenkönigin', 'wespenkoenigin'], hp: 0.6, dmg: 0.8, scale: 0.9, r: 0.28, len: 0.15, front: 0.44, h: 1.05, top: 1.2, arm: 0.7, speed: 4.8, wind: 0.4, every: 1.1, see: 15, float: true, buzz: true, pack: 2, dot: { k: 'poison', chance: 0.3, dmg: 0.15, n: 3 }, from: 1, w: 5, biomes: ['plains', 'flower_meadow', 'cherry_grove', 'savanna', 'mediterranean'] },
  rootling: { name: 'Wurzelwicht', pic: 'wurzelwicht', lead: ['Wurzelältester', 'wurzelaeltester'], hp: 0.9, dmg: 0.8, scale: 0.8, r: 0.34, h: 1.15, top: 1.35, arm: 0.9, speed: 3.4, wind: 0.5, every: 1.3, see: 13, pack: 2, from: 1, w: 5, biomes: ['forest', 'birch_forest', 'autumn_forest', 'dark_forest', 'redwood_forest', 'cherry_grove'] },
  cactus: { name: 'Kaktling', pic: 'kaktling', lead: ['Kaktuskönig', 'kaktuskoenig'], hp: 0.85, dmg: 0.75, scale: 0.88, r: 0.46, h: 1.15, top: 1.28, reach: 13, speed: 2.9, wind: 0.75, every: 1.8, see: 17, shot: 16, missile: 'thorn', pack: 1, from: 1, w: 5, biomes: ['desert', 'badlands'] },
  mudling: { name: 'Schlammling', pic: 'schlammling', lead: ['Schlammfürst', 'schlammfuerst'], hp: 1.05, dmg: 0.75, scale: 0.85, r: 0.5, h: 0.92, top: 1.25, arm: 0.9, speed: 2.5, wind: 0.6, every: 1.4, see: 12, hop: true, pack: 1, dot: { k: 'chill', chance: 0.35, dmg: 0.04, n: 2 }, from: 1, w: 5, biomes: ['swamp', 'mangrove_swamp', 'tropical', 'palm_coast', 'bamboo_forest'] },
  snowling: { name: 'Schneeschrat', pic: 'schneeschrat', lead: ['Schneekönig', 'schneekoenig'], hp: 0.8, dmg: 0.75, scale: 0.88, r: 0.36, h: 1.18, top: 1.32, reach: 14, speed: 3.1, wind: 0.75, every: 1.9, see: 18, shot: 14, missile: 'snow', pack: 1, dot: { k: 'chill', chance: 0.25, dmg: 0.04, n: 2 }, from: 1, w: 5, biomes: ['snowy_plains', 'snowy_taiga', 'taiga', 'tundra', 'alpine'] },
  beetle: { name: 'Skarabäus', pic: 'skarabaeus', lead: ['Goldener Skarabäus', 'goldener_skarabaeus'], hp: 1.5, dmg: 1, scale: 1.05, r: 0.5, len: 0.15, front: 0.71, h: 0.72, top: 0.8, arm: 0.8, speed: 3.4, wind: 0.55, every: 1.4, see: 14, pack: 1, from: 4, w: 4, biomes: ['desert', 'badlands', 'savanna', 'mediterranean'] },
  snapper: { name: 'Schnappkraut', pic: 'schnappkraut', lead: ['Menschenfresser', 'menschenfresser'], hp: 1.4, dmg: 1.25, scale: 1.1, r: 0.38, front: 0.53, h: 1.3, top: 1.46, arm: 1.5, speed: 1.9, wind: 0.5, every: 1.3, see: 11, dot: { k: 'poison', chance: 0.4, dmg: 0.18, n: 4 }, from: 5, w: 4, biomes: ['tropical', 'palm_coast', 'bamboo_forest', 'swamp', 'mangrove_swamp'] },
  scarecrow: { name: 'Vogelscheuche', pic: 'vogelscheuche', lead: ['Erntekönig', 'erntekoenig'], hp: 1.1, dmg: 1.15, r: 0.43, h: 1.85, top: 2.24, arm: 1.5, speed: 3.7, wind: 0.6, every: 1.4, see: 15, from: 6, w: 4, biomes: ['plains', 'flower_meadow', 'autumn_forest', 'birch_forest', 'cherry_grove', 'mediterranean'] },
  cobra: { name: 'Riesenkobra', pic: 'riesenkobra', lead: ['Kobrakönigin', 'kobrakoenigin'], hp: 1.1, dmg: 1.1, scale: 1.1, r: 0.48, front: 0.5, h: 1.35, top: 1.46, arm: 1.4, speed: 3.9, wind: 0.42, every: 1.3, see: 16, spit: 15, missile: 'bolt', dot: { k: 'poison', chance: 0.55, dmg: 0.22, n: 4 }, from: 9, w: 4, biomes: ['desert', 'savanna', 'tropical', 'palm_coast', 'bamboo_forest'] },
  harpy: { name: 'Harpyie', pic: 'harpyie', lead: ['Sturmharpyie', 'sturmharpyie'], hp: 1, dmg: 1.15, r: 0.44, h: 1.75, top: 2.07, arm: 1.1, speed: 5, wind: 0.42, every: 1.2, see: 22, float: true, rush: true, pack: 1, from: 14, w: 4, biomes: ['badlands', 'alpine', 'savanna', 'mediterranean', 'palm_coast', 'redwood_forest'] },
  yeti: { name: 'Yeti', pic: 'yeti', lead: ['Uralter Yeti', 'uralter_yeti'], hp: 2.6, dmg: 1.65, scale: 0.95, r: 0.92, h: 2.5, top: 2.9, arm: 1.6, speed: 3.4, wind: 0.85, every: 1.8, see: 17, big: true, rush: true, from: 18, w: 4, biomes: ['snowy_plains', 'snowy_taiga', 'taiga', 'tundra', 'alpine'] },
  centaur: { name: 'Zentaur', pic: 'zentaur', lead: ['Zentaurenfürst', 'zentaurenfuerst'], hp: 2.1, dmg: 1.55, scale: 1.25, r: 0.5, len: 0.5, front: 0.78, h: 2.15, top: 2.43, arm: 1.9, speed: 5.1, wind: 0.6, every: 1.5, see: 22, rush: true, pack: 1, from: 28, w: 4, biomes: ['plains', 'flower_meadow', 'cherry_grove', 'savanna', 'mediterranean', 'birch_forest'] },
  griffin: { name: 'Greif', pic: 'greif', lead: ['Königsgreif', 'koenigsgreif'], hp: 2.7, dmg: 1.75, scale: 1.45, r: 0.42, len: 0.6, front: 1.26, h: 1.95, top: 2.14, arm: 0.9, speed: 5, wind: 0.6, every: 1.5, see: 24, big: true, rush: true, from: 40, w: 4, biomes: ['alpine', 'redwood_forest', 'plains', 'flower_meadow', 'cherry_grove', 'savanna', 'mediterranean'] },
  wendigo: { name: 'Wendigo', pic: 'wendigo', lead: ['Hungernder König', 'hungernder_koenig'], hp: 2.5, dmg: 1.7, r: 0.68, h: 2.6, top: 3.4, arm: 1.7, speed: 4.6, wind: 0.5, every: 1.2, see: 20, rush: true, dot: { k: 'chill', chance: 0.4, dmg: 0.06, n: 3 }, from: 44, w: 4, biomes: ['dark_forest', 'taiga', 'snowy_taiga', 'forest', 'autumn_forest', 'redwood_forest', 'birch_forest'] },
  hydra: { name: 'Hydra', pic: 'hydra', lead: ['Uralte Hydra', 'uralte_hydra'], hp: 3.9, dmg: 2, scale: 1.3, r: 0.56, len: 0.55, front: 1.34, h: 2.4, top: 2.68, arm: 0.9, speed: 3.1, wind: 0.75, every: 1.5, see: 19, big: true, spit: 15, missile: 'bolt', dot: { k: 'poison', chance: 0.5, dmg: 0.2, n: 5 }, from: 46, w: 4, biomes: ['swamp', 'mangrove_swamp', 'tropical', 'palm_coast', 'bamboo_forest'] },
  frostwyrm: { name: 'Frostwyrm', pic: 'frostwyrm', lead: ['Ewiger Frost', 'ewiger_frost'], hp: 3.2, dmg: 1.9, scale: 1.5, r: 0.5, len: 0.8, front: 1.38, h: 2.1, top: 2.31, arm: 0.9, speed: 4.3, wind: 0.7, every: 1.6, see: 23, big: true, float: true, spit: 16, missile: 'ice', dot: { k: 'chill', chance: 0.6, dmg: 0.07, n: 4 }, from: 56, w: 4, biomes: ['snowy_plains', 'snowy_taiga', 'taiga', 'tundra', 'alpine'] },
  // Bergwerke und was man sonst tief unter der Erde trifft (mine: nie an der Oberfläche; Figuren: MonsterMine.js)
  digger: { name: 'Grubenkobold', pic: 'grubenkobold', lead: ['Kobold-Vorarbeiter', 'kobold_vorarbeiter'], hp: 0.9, dmg: 0.95, scale: 0.88, r: 0.36, h: 1.17, top: 1.3, arm: 1.1, speed: 3.9, wind: 0.5, every: 1.2, see: 15, pack: 1, mine: true, deep: 3, from: 1, w: 2 },
  bat: { name: 'Stollenfledermaus', pic: 'stollenfledermaus', lead: ['Blutschwinge', 'blutschwinge'], hp: 0.55, dmg: 0.8, scale: 0.85, r: 0.2, h: 1.35, top: 1.6, arm: 0.9, speed: 5.3, wind: 0.32, every: 0.95, see: 18, float: true, buzz: true, pack: 2, mine: true, deep: 2.5, from: 3, w: 2 },
  miner: { name: 'Grubengeist', pic: 'grubengeist', lead: ['Verschollener Steiger', 'verschollener_steiger'], hp: 1, dmg: 1.15, r: 0.4, h: 1.75, top: 1.88, reach: 14, speed: 3.6, wind: 0.75, every: 1.9, see: 20, shot: 14, magic: true, missile: 'soul', float: true, mine: true, deep: 2, from: 12, w: 2 },
  crawler: { name: 'Kristallkrabbler', pic: 'kristallkrabbler', lead: ['Prachtkrabbler', 'prachtkrabbler'], hp: 1.7, dmg: 1.2, scale: 1.1, r: 0.52, len: 0.15, front: 0.71, h: 0.88, top: 1.16, arm: 0.9, speed: 3.9, wind: 0.5, every: 1.3, see: 15, mine: true, deep: 2.5, from: 16, w: 2 },
  worm: { name: 'Felswurm', pic: 'felswurm', lead: ['Glutwurm', 'glutwurm'], hp: 3, dmg: 1.8, scale: 1.5, r: 0.66, front: 0.7, h: 1.85, top: 2.02, arm: 1.4, speed: 2.8, wind: 0.8, every: 1.7, see: 15, big: true, quake: true, mine: true, deep: 2, from: 34, w: 2 },
  borer: { name: 'Bohrkäfer', pic: 'bohrkaefer', lead: ['Panzerbohrer', 'panzerbohrer'], hp: 3.1, dmg: 1.85, scale: 1.6, r: 0.66, len: 0.2, front: 0.98, h: 1.36, top: 1.86, arm: 0.8, speed: 3.7, wind: 0.7, every: 1.6, see: 16, big: true, rush: true, mine: true, deep: 2, from: 56, w: 2 },
};
/** Monsterarten ohne die Tiere; danach stehen auch die Tiere in MOBS (mit temper) */
export const MONSTERS = Object.keys(MOBS);
Object.assign(MOBS, BEASTS);
/** Anführer: größer, zäher, bessere Beute */
export const ELITE = { hp: 4.6, dmg: 1.6, size: 1.3, xp: 5, chance: 0.07 };
/** Endgegner eines Dungeons und Heerführer eines Überfalls: eigene Angriffe mit Warnung am Boden */
export const BOSS = { hp: 17, dmg: 1.95, size: 1.9, xp: 14 };
/**
 * Je mehr Helden in der Welt sind, desto stärker sind alle Gegner, und noch einmal mehr, wenn die Helden zusammenstehen: Sonst
 * wäre jeder Kampf zu sechst leichter als allein. Wer allein loszieht, trifft so nicht auf Gegner für sechs. n: Helden in der Welt,
 * e: Rang, near: Helden bei diesem Gegner. Allein sind Endgegner schwächer als ihr Grundwert, denn niemand lenkt sie ab.
 * @returns {{hp: number, dmg: number}} Vielfache
 */
export const might = (n, e = 0, near = 1) => {
  const m = Math.max(0, Math.min(5, n - 1)),
    k = Math.max(0, Math.min(m, near - 1)) ** 0.75; // schon der zweite Held zählt viel
  return e === 2 ? { hp: 0.65 + 0.4 * m + 0.65 * k, dmg: 0.8 + 0.06 * m + 0.15 * k } : { hp: 1 + 0.35 * m + 0.55 * k, dmg: 1 + 0.08 * m + 0.22 * k };
};
/** So nah zählt ein Held als dabei (m) */
export const MIGHT_NEAR = 30;
/** Rang eines Monsters: 0 normal, 1 Anführer, 2 Endgegner */
export const RANK = [{ hp: 1, dmg: 1, size: 1, xp: 1 }, ELITE, BOSS];

/** Wächst mit dem Level: je Level über dem ersten Auftreten der Art um diesen Anteil, höchstens GROW_MAX */
const GROW = 0.01,
  GROW_MAX = 0.2,
  /** Körperhöhe je Rang: kein Endgegner ist kleiner als LOW, niemand größer als HIGH (sonst passt er nirgends mehr durch) */
  LOW = [0, 1.45, 2.8],
  HIGH = [4.4, 5.4, 6.9],
  /** halbe Breite des Spielers und Luft davor */
  HERO_R = 0.3;
const bodies = new Map();
/**
 * Körper eines Monsters. Alles, was mit Größe zu tun hat, kommt von hier: Bild, Trefferfläche, Abstand und Reichweite.
 * Die Maße in MOBS gelten für das ungeskalierte Modell: r halbe Breite, len halbe Länge der Körperachse (Vierbeiner),
 * front wie weit Kopf oder Scheren vorstehen, h Höhe bis zum Scheitel, top Spitze samt Hörnern, arm Reichweite vor dem Körper.
 * @returns {{size, r, len, h, top, gap, reach}} gap: so nah geht es heran, reach: ab dieser Entfernung schlägt es zu
 */
export function mobBody(kind, e = 0, level = 1) {
  const key = `${kind}|${+e}|${level}`;
  let b = bodies.get(key);
  if (b) return b;
  const m = MOBS[kind];
  let size = 1;
  if (!m.temper) {
    size = (m.scale || 1) * (1 + Math.min(GROW_MAX, GROW * Math.max(0, level - m.from))) * RANK[+e].size;
    size = Math.min(HIGH[+e], Math.max(LOW[+e], m.h * size)) / m.h;
  }
  // Anführer mancher Arten sind breiter gebaut
  const r = ((+e && m.wide) || m.r) * size,
    gap = Math.max(r + HERO_R + 0.2, (m.front || 0) * size + HERO_R);
  b = { size, r, len: (m.len || 0) * size, h: m.h * size, top: (m.top || m.h) * size, gap, reach: m.shot ? m.reach : gap + (m.arm || 0.5) * size ** 0.6 };
  bodies.set(key, b);
  return b;
}
export const bodyOf = (m) => mobBody(m.k, m.e, m.l);
/** Weg von (x, z) zur Körperachse des Monsters; d minus r ist der Abstand zu seiner Oberfläche */
export function toBody(m, b, x, z) {
  const s = Math.sin(m.yaw),
    c = Math.cos(m.yaw),
    t = b.len ? Math.max(-b.len, Math.min(b.len, (x - m.x) * s + (z - m.z) * c)) : 0,
    dx = m.x + s * t - x,
    dz = m.z + c * t - z;
  return { dx, dz, d: Math.hypot(dx, dz) };
}

/** Angriffe der Endgegner. wind: Vorwarnung (s), r: Umkreis (m), body: dazu kommt die halbe Körperbreite, dmg: Vielfaches ihres Schadens, cd: Pause danach (s) */
export const MOVES = {
  slam: { wind: 1.15, r: 3.6, body: true, dmg: 1.7, cd: 5.5 },
  charge: { wind: 0.85, r: 1.1, body: true, dmg: 1.5, cd: 6, len: 13 },
  rain: { wind: 1.35, r: 2.6, dmg: 1.3, cd: 6.5, n: 4 },
  summon: { wind: 0.9, r: 0, dmg: 0, cd: 5, n: 3 },
  ring: { wind: 1.3, r: 1.5, dmg: 1.4, cd: 6.5, n: 2, gap: 4.6, lag: 0.45 }, // Hexenring: zwei Ringe um den Endgegner, dazwischen ist man sicher
  // ab den fernen Regionen; gap: Abstand der Kreise (m), lag: so viel später trifft jeder weitere (s)
  rift: { wind: 0.8, r: 1.9, dmg: 1.4, cd: 5.5, n: 7, gap: 2.4, lag: 0.13 }, // Spalt, der auf einen Helden zuläuft
  cross: { wind: 1.15, r: 1.7, dmg: 1.4, cd: 6, n: 5, gap: 2.7, lag: 0.08 }, // vier Arme, dazwischen ist man sicher
  breath: { wind: 1.25, r: 1.5, dmg: 1.5, cd: 6.5, n: 4, gap: 2.8, lag: 0.12, dot: true }, // Kegel, nach außen breiter
  volley: { wind: 0.9, r: 0, dmg: 0.9, cd: 5, n: 7, fan: 0.21 }, // Fächer aus Geschossen; fan: Winkel dazwischen
};
/** welche Angriffe eine Art als Endgegner beherrscht */
export const BOSS_MOVES = { fungus: ['ring', 'slam', 'summon'], werewolf: ['charge', 'slam', 'summon', 'charge'], witch: ['ring', 'volley', 'summon', 'rain'], slime: ['slam', 'summon'], goblin: ['charge', 'slam', 'summon'], spider: ['charge', 'rain', 'summon'], shaman: ['rain', 'summon', 'rain'], troll: ['slam', 'charge', 'slam'], orc: ['charge', 'slam', 'rain'], ogre: ['slam', 'charge', 'slam'], golem: ['slam', 'rain', 'slam'], icegiant: ['rain', 'slam', 'slam'], knight: ['charge', 'slam', 'summon'], minotaur: ['charge', 'slam', 'charge'], demon: ['rain', 'charge', 'slam', 'summon'], mummy: ['rift', 'slam', 'summon', 'rain'], lich: ['volley', 'rift', 'summon', 'rain'], naga: ['cross', 'charge', 'volley', 'slam'], gargoyle: ['charge', 'slam', 'cross'], storm: ['volley', 'cross', 'rain', 'volley'], stalker: ['charge', 'rift', 'summon'], dragon: ['breath', 'charge', 'volley', 'cross', 'summon'],
  // seit 0.19
  wasp: ['volley', 'charge', 'summon'], rootling: ['ring', 'slam', 'summon'], cactus: ['volley', 'ring', 'summon'], mudling: ['slam', 'rain', 'summon'], snowling: ['volley', 'rain', 'summon'], beetle: ['charge', 'slam', 'charge'], snapper: ['slam', 'ring', 'rain'], scarecrow: ['rift', 'slam', 'summon'], cobra: ['volley', 'rift', 'charge'], harpy: ['charge', 'volley', 'summon'], yeti: ['slam', 'rain', 'charge'], centaur: ['charge', 'volley', 'charge', 'slam'], griffin: ['charge', 'cross', 'slam'], wendigo: ['charge', 'rift', 'summon'], hydra: ['breath', 'volley', 'slam', 'rain'], frostwyrm: ['breath', 'cross', 'volley', 'rain'],
  digger: ['slam', 'rain', 'summon', 'charge'], bat: ['charge', 'volley', 'summon'], miner: ['volley', 'ring', 'summon'], crawler: ['cross', 'slam', 'summon', 'rain'], worm: ['rift', 'slam', 'rain', 'summon'], borer: ['charge', 'cross', 'slam', 'summon'] };
/** Wen ein Endgegner zu Hilfe ruft; alle anderen rufen ihresgleichen */
export const HELPERS = { werewolf: 'wolf', witch: 'fungus', troll: 'goblin', golem: 'spider', orc: 'goblin', ogre: 'goblin', shaman: 'goblin', minotaur: 'bandit', demon: 'flame', mummy: 'skeleton', lich: 'skeleton', stalker: 'knight', dragon: 'stalker', scarecrow: 'rootling', wendigo: 'wolf', miner: 'bat', worm: 'digger', borer: 'crawler', griffin: 'harpy', hydra: 'snapper', frostwyrm: 'kobold' };
const BOSS_NAMES = { goblin: 'Goblin-Häuptling', spider: 'Spinnenkönigin', shaman: 'Goblin-Oberschamane', troll: 'Trollkönig', orc: 'Ork-Kriegsfürst', golem: 'Runengolem', slime: 'Riesenschleim', digger: 'Grubenkönig', crawler: 'Kristallmutter', worm: 'Felsenfresser', borer: 'Königin des Schlunds' };
export const mobName = (kind, elite) => (elite === 2 ? BOSS_NAMES[kind] || MOBS[kind].lead[0] : elite ? MOBS[kind].lead[0] : MOBS[kind].name);
export const mobPic = (kind, elite) => (elite ? MOBS[kind].lead[1] : MOBS[kind].pic);

/** Leben und Schaden wachsen etwas schneller als das Level, weil auch die Ausrüstung besser wird */
/** Endgegner werden zäher, weil Helden mit guter Ausrüstung schneller an Schaden gewinnen */
const bossHp = (level, e) => (e === 2 ? Math.min(3.2, 1 + 0.28 * (level - 1)) : 1);
/** Ausrüstung macht Helden schneller stark als das Level allein: Normale Gegner und Anführer halten deshalb mit, sonst würden sie später harmlos */
/** Helden lernen mit jedem Level Talente (Talents.js). Wer seine Punkte nutzt, gewinnt mehr dazu, als die Gegner hier zulegen */
const schooled = (level, k) => 1 + k * Math.min(1, (level - 1) / 45);
const tough = (level, e, k) => (e === 2 ? 1 : 1 + (k * (level - 1)) / (level + 14));
export const mobHp = (kind, level, elite = 0) => Math.round((10 + 14 * Math.pow(level, 1.12)) * MOBS[kind].hp ** (elite === 2 ? 0.5 : 1) * RANK[+elite].hp * bossHp(level, +elite) * tough(level, +elite, 0.75) * schooled(level, 0.35) * (elite === 2 ? 1 : MOBS[kind].hp > 2 ? 1 : 1.3));
export const mobDmg = (kind, level, elite = 0) => (5 + 4.6 * Math.pow(level, 1.07)) * MOBS[kind].dmg ** (elite === 2 ? 0.6 : 1) * RANK[+elite].dmg * tough(level, +elite, 0.2) * schooled(level, 0.06) * 0.82;
/** Erfahrung für einen Sieg; viel schwächere Monster lohnen sich kaum noch */
export const mobXp = (kind, level, elite, heroLevel) => Math.max(1, Math.round(worth(level, heroLevel) * (0.6 + MOBS[kind].hp * 0.4) * RANK[+elite].xp * (TEMPERS[MOBS[kind].temper]?.xp ?? 1)));
/** Beute höchstens zwei Level über dem Helden, damit er sie bald tragen kann */
export const lootLevel = (mobLevel, heroLevel) => Math.max(1, Math.min(mobLevel, heroLevel + 2));

/** Ausweichen: so lange ist man unverwundbar (s), Ausdauer; rest: so lange erholt sich die Ausdauer danach nicht (s) */
export const DODGE = { cost: 40, safe: 0.42, cd: 1, rest: 1.4 };
export const STAMINA = { max: 100, regen: 22 };
/**
 * Beinarbeit im Kampf: rückwärts (back) und kurz nach dem eigenen Schlag (swing, time s) ist man langsamer, sonst käme
 * kein Gegner je heran. calm: so lange nach dem letzten Schlag oder Treffer gilt es noch als Kampf (s)
 */
export const FOOTWORK = { back: 0.6, swing: 0.62, time: 0.3, calm: 4 };
/** Ein Schlag trifft das erste Ziel voll. Weitere: bei Fähigkeiten alle zu diesem Anteil, bei normalen Schlägen siehe WEAPONS.cleave */
export const CLEAVE = 0.6;
/**
 * Angriff der Monster. Beim Ausholen drehen sie mit und rücken nach (creep: Anteil des Tempos); im letzten Teil (lock, in s
 * zwischen min und max) steht die Richtung fest und sie springen vor (leap, m). team: so viele Nahkämpfer holen höchstens
 * gleichzeitig gegen einen Helden aus, gap: Abstand zwischen ihnen (s). dash: Spurt, wenn jemand davonläuft (Mindesttempo m/s,
 * Dauer, Pause), storm: Dauer und Pause, sobald ein Schuss aus mehr als from Metern trifft; alarm: so weit ruft ein getroffenes Monster
 * die übrigen herbei (m), lead: so weit zielen Schützen vor. crowd: so viele greifen einen Helden höchstens von sich aus an (Anführer
 * zählen doppelt), im Dungeon crypt. wary: so lange beobachten sie ihn erst (s), near: näher als dieser Anteil ihrer Sicht sind sie
 * sofort da, dare: weiter weg als dieser Anteil schauen sie nur
 */
export const ASSAULT = { creep: 0.6, lock: 0.4, min: 0.16, max: 0.45, leap: 1.5, off: 0.8, team: 2, gap: 0.35, dash: { speed: 6, time: 1.3, every: 4.5 }, storm: { from: 6, time: 2.2, every: 5 }, alarm: 11, lead: 0.92, crowd: 3, crypt: 4, wary: 1.4, near: 0.35, dare: 0.8 };
/** Nahkampf-Folge: Jeder dritte Schlag in schneller Folge ist stärker (window: Vielfaches des Schlagabstands) */
export const COMBO = { n: 3, dmg: 1.6, push: 1.8, arc: 0.3, range: 0.5, window: 2.4, cleave: { n: 2, k: 0.4 } };
/** Wer genau im Moment des Treffers ausweicht, kontert: Der nächste Schlag trifft kritisch und stärker */
export const COUNTER = { dmg: 1.6, time: 4 };
/** Zweite Fähigkeit der Waffe (WEAPONS.skill) ab diesem Level */
export const SKILL_LEVEL = 3;
/** Meisterschlag der Waffe (WEAPONS.ult) ab diesem Level; er kostet nichts, lädt aber lange */
export const ULT_LEVEL = 6;
/** Wirkungen von Kriegsschrei und Schattentanz: Dauer (s) */
export const CRY = { time: 8, soak: 0.4 };
export const DANCE = { time: 6 };
/**
 * Standfestigkeit der Anführer und Endgegner: Treffer zehren sie auf (WEAPONS.stagger je Sekunde Schlagabstand). Ist sie weg,
 * taumelt der Gegner, bricht seinen Angriff ab und nimmt mehr Schaden.
 */
export const POISE = { max: [0, 85, 300], time: [0, 2.5, 3.5], more: 1.35, counter: 20, rest: 3, back: 6 };
/** Gift und Feuer: Schaden je Sekunde */
export const DOTS = { poison: { name: 'Vergiftet', icon: '☠️', color: '#8fe04a' }, burn: { name: 'Brennt', icon: '🔥', color: '#ff8a3d' }, chill: { name: 'Unterkühlt', icon: '❄️', color: '#9fe0ff' } };
/** so schnell läuft ein unterkühlter Held noch */
export const CHILL = 0.62;
/** Stärkungen in der Anzeige */
export const BUFFS = { guard: { name: 'Klingenwall', icon: '⚔️', color: '#cfe8ff' }, hide: { name: 'Verborgen', icon: '🌫️', color: '#b9c0d8' }, cry: { name: 'Kriegsschrei', icon: '🛡️', color: '#ffc27a' }, dance: { name: 'Schattentanz', icon: '🗡️', color: '#c9a2ff' } };
/** nach so vielen Siegen ohne Fund liegt sicher etwas da (anfangs früher) */
export const DRY_MAX = (level) => (level < 4 ? 4 : 9);
/** Anteil des Goldes, das man bei einer Niederlage verliert */
export const DEATH_TAX = 0.1;
/** Aufhelfen: so lange liegt man am Boden, wenn Mitspieler da sind; wait: Dauer des Aufhelfens (s), range (m), hp: Anteil danach */
export const RESCUE = { time: 20, wait: 2.5, range: 3.2, hp: 0.4 };
/** Fahrt mit der Kutsche: Gold nach Strecke und Level */
export const farePrice = (dist, level) => Math.round(6 + (dist / 100) * (1 + level * 0.15));
/** So lange nach dem letzten Treffer fährt kein Kutscher los (s) */
export const COACH_CALM = 6;
