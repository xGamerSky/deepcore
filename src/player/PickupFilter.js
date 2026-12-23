/**
 * Aufnahme-Filter (seit 0.6.17): Jeder Spieler legt im Inventar fest, welche abgebauten Blöcke
 * in seinen Rucksack kommen. Was er ausschließt, wird beim Abbauen (auch mit 3×3/5×5 und Dynamit)
 * nicht aufgenommen und bleibt auch nicht liegen; liegende Items dieser Art hebt er nicht auf.
 *
 * Gespeichert als Liste der ausgeschlossenen Rohstoffe (playerState.pickupSkip), der Host bekommt
 * sie mit dem Loadout. Ausrüstung (Fackeln, Leitern …), Kisten und Sortierer kommen immer mit.
 */
import { RESOURCES, BLOCK_BY_KEY } from '../world/BlockRegistry.js';
import { isGearItem } from '../resources/Economy.js';

/** Gruppen für die Auswahl im Inventar */
export const PICKUP_GROUPS = [
  { key: 'soil', name: 'Böden' },
  { key: 'rock', name: 'Gestein' },
  { key: 'wood', name: 'Holz & Pflanzen' },
  { key: 'ore', name: 'Erze & Funde' },
];

/** Diese Rohstoffe werden nie gefiltert (eigene Bauteile, die man zurückhaben will) */
const ALWAYS = new Set(['chest', 'sorter']);

/** Gruppe eines Rohstoffs (null = nicht filterbar) */
export function pickupGroupOf(key) {
  if (ALWAYS.has(key) || isGearItem(key) || RESOURCES[key]?.bar) return null;
  if (RESOURCES[key]?.food) return null;
  const t = BLOCK_BY_KEY[key]?.type;
  if (t === 'soil') return 'soil';
  if (t === 'rock') return 'rock';
  if (t === 'wood' || t === 'plant') return 'wood';
  if (t === 'ore' || t === 'loot') return 'ore';
  return null;
}

/** Filterbare Rohstoffe einer Gruppe */
export const pickupKeys = (group) => Object.keys(RESOURCES).filter((k) => pickupGroupOf(k) === group);

/** Darf der Rohstoff in den Rucksack? */
export const pickupAllowed = (skip, key) => !skip || !skip.length || !pickupGroupOf(key) || !skip.includes(key);

/** Liste aus Spielstand/Netzwerk bereinigen */
export function sanitizeSkip(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((k) => typeof k === 'string' && pickupGroupOf(k)))].slice(0, 300);
}

/** Schnellwahl: Gruppen, die komplett ausgeschlossen werden */
export const PICKUP_PRESETS = {
  all: { name: 'Alles aufnehmen', skip: [] },
  noRock: { name: 'Ohne Erde & Gestein', skip: ['soil', 'rock'] },
  ores: { name: 'Nur Erze & Funde', skip: ['soil', 'rock', 'wood'] },
};
export const presetSkip = (key) => (PICKUP_PRESETS[key]?.skip || []).flatMap((g) => pickupKeys(g));
