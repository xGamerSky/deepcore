/**
 * Beschichtungen: der gemeinsame Weg durch alle Schichten nach dem letzten Bohrer.
 *
 * Jede Schicht ist genau eine Härtestufe härter als die davor: Terra 1–15, Ignis 16–25,
 * Glacius 26–36, Nexaris 37–44, Vorago 45–53 (Feld `hard` der Schichten). Die Werkzeuge reichen bis Härte 14,
 * jede Beschichtung hebt den Rutil-Fusionsbohrer und voll ausgebaute Abbaumaschinen um eine Stufe an.
 * Bezahlt wird mit den Erzen der Schicht, die man mit der vorherigen Stufe gerade erreicht hat.
 * Der Stand gilt für die ganze Welt und liegt in state.research.coating (wird mit der Forschung verteilt).
 */
import { coatingLevel } from './Research.js';

/** Härte, die Werkzeuge und Bohrköpfe ohne Beschichtung höchstens schaffen */
export const COAT_BASE = 14;
/** Jede Stufe: mehr Abbaukraft (das Gestein der Planeten wird langsamer zäher als das) */
export const COAT_POWER = 1.12;
export const HP_GROWTH = 1.1;

const C = (name, mats) => ({ name, mats });
// prettier-ignore
export const COATINGS = [
  // Terra
  C('Superlegierung',       { superalloy_bar: 8 }),
  C('Kernkristall',         { xenite: 20, corecrystal: 10 }),
  // Ignis
  C('Schwefelhärtung',      { sulfur: 60, coal: 60 }),
  C('Schlackenkeramik',     { scoria: 100, sulfur: 80 }),
  C('Rubinstaub',           { ruby: 30, gold_bar: 10 }),
  C('Kobaltkarbid',         { cobalt: 40, platinum_bar: 10 }),
  C('Urantitanat',          { uranium: 40, titanium_bar: 15 }),
  C('Feueropal',            { fireopal: 40, sulfur: 80 }),
  C('Manganchrom',          { manganese: 40, chromite: 40 }),
  C('Iridiumglut',          { iridium: 40, wolfram: 40 }),
  C('Osmiumrubin',          { osmium: 40, ruby: 50 }),
  C('Glutkern',             { xenite: 35, corecrystal: 25 }),
  // Glacius
  C('Frostquarz',           { frostcrystal: 40, quartz: 60 }),
  C('Packeiskeramik',       { frostcrystal: 60, tin_bar: 20 }),
  C('Lithiumsilber',        { lithium: 50, silver_bar: 20 }),
  C('Saphirglas',           { sapphire: 40, platinum_bar: 15 }),
  C('Seltenerdmagnet',      { rareearth: 60, uranium: 50 }),
  C('Methankühlung',        { methane: 50, frostcrystal: 60 }),
  C('Borkarbid',            { borax: 45, potash: 45 }),
  C('Aquamarin',            { aquamarine: 40, sapphire: 40 }),
  C('Tiefseekeramik',       { aquamarine: 70, cryoslate: 120 }),
  C('Hochdruckdiamant',     { diamond: 60, hpice: 120 }),
  C('Eiskern',              { xenite: 50, corecrystal: 35 }),
  // Nexaris
  C('Nexium',               { nexium: 40, quartz: 80 }),
  C('Leerenstein',          { nexium: 60, voidstone: 120 }),
  C('Plasmakristall',       { plasmaore: 50, uranium: 60 }),
  C('Leuchtkristall',       { glowcrystal: 60, nexium: 60 }),
  C('Sporenpanzer',         { sporecap: 60, plasmaore: 50 }),
  C('Resonanz',             { resocrystal: 55, meteoriron: 55 }),
  C('Plasmaader',           { plasmavein: 60, osmium: 60 }),
  // Vorago
  C('Plasmakern',           { xenite: 65, corecrystal: 45 }),
  C('Sonnenstein',          { sunstone: 40, rimearth: 100 }),
  C('Kragenkeramik',        { sunstone: 70, rimstone: 120 }),
  C('Harzverbund',          { rootamber: 50, verdelite: 50 }),
  C('Perlmutt',             { mistpearl: 60, verdelite: 60 }),
  C('Kunzitglas',           { kunzite: 60, mistpearl: 60 }),
  C('Larimarstille',        { larimar: 60, kunzite: 60 }),
  C('Glockenbronze',        { bellore: 70, larimar: 60 }),
  C('Sternenstaub',         { starshard: 70, nightopal: 60 }),
].map((c, i) => ({ name: c.name, level: i + 1, hard: COAT_BASE + 1 + i, cost: { credits: Math.round(20 * Math.pow(1.06, i)) * 1e6, ...c.mats } }));

/** Höchste Härte, die es gibt */
export const MAX_HARD = COAT_BASE + COATINGS.length;

/** Härte und Kraftfaktor mit den Beschichtungen dieser Welt */
export const coatHard = () => COAT_BASE + coatingLevel();
export const coatPower = () => Math.pow(COAT_POWER, coatingLevel());

/** Beschichtung, die für eine Härte nötig ist */
export const coatingFor = (hard) => COATINGS[hard - COAT_BASE - 1] || null;
