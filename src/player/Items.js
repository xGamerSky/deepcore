/**
 * Gegenstände für die Schnellleiste (siehe Hotbar.js) – gemeinsame Definition für HUD und Inventar.
 */
import { isPlaceable, resourceName } from '../world/BlockRegistry.js';
import { FOODS } from '../resources/Nature.js';

/** Futter im Rucksack: das Tierfutter, sonst Ernte oder Fisch */
export const foodInBag = (ps) => FOODS.find((k) => ps.inventory?.[k] > 0) || null;

/** Setzbare Blöcke im Rucksack (in Rucksack-Reihenfolge) */
export const placeableKeys = (ps) => Object.keys(ps.inventory || {}).filter((k) => ps.inventory[k] > 0 && isPlaceable(k));

export const HOT_ITEMS = [
  // Abenteuermodus: die angelegte Waffe (ps.weapon setzt AdventureClient.js, wird nicht gespeichert)
  { key: 'weapon', slot: 1, name: 'Waffe', icon: 'weapon', url: (ps) => ps.weapon?.url || '', title: (ps) => ps.weapon?.name || 'Waffe', has: (ps) => !!ps.weapon, info: (ps) => ps.weapon?.info || '' },
  { key: 'ladder', slot: 4, name: 'Leiter', icon: 'ladder', has: (ps) => ps.inventory.ladder > 0, info: (ps) => `${ps.inventory.ladder || 0}`, count: true },
  { key: 'hook', slot: 5, name: 'Enterhaken', icon: 'hook', has: (ps) => !!ps.gear?.hook, info: () => '[F] · 24 m' },
  { key: 'torch', slot: 6, name: 'Fackel', icon: 'torch', has: (ps) => ps.inventory.torch > 0, info: (ps) => `${ps.inventory.torch || 0}`, count: true },
  { key: 'bucket', slot: 7, name: 'Eimer', icon: (ps) => (ps.bucket ? 'bucket_' + ps.bucket : 'bucket'), has: (ps) => !!ps.gear?.bucket, info: (ps) => (ps.bucket === 'water' ? 'Wasser' : ps.bucket === 'lava' ? 'Lava' : 'leer') },
  { key: 'dynamite', slot: 8, name: 'Dynamit', icon: 'dynamite', has: (ps) => ps.inventory.dynamite > 0, info: (ps) => `${ps.inventory.dynamite || 0}`, count: true },
  { key: 'rod', slot: 9, name: 'Angel', icon: 'rod', has: (ps) => !!ps.gear?.rod, info: () => '' },
  { key: 'feed', slot: 9, name: 'Futter', icon: (ps) => foodInBag(ps) || 'feed', has: (ps) => !!foodInBag(ps), info: (ps) => `${ps.inventory[foodInBag(ps)] || 0} Portionen` },
  { key: 'planner', slot: 9, name: 'Bauplaner', icon: 'planner', has: (ps) => !!ps.gear?.planner, info: () => '' },
  {
    key: 'block',
    slot: 9,
    name: 'Bauen',
    icon: (ps) => ps.placeBlock || placeableKeys(ps)[0] || 'dirt',
    has: (ps) => placeableKeys(ps).length > 0,
    info: (ps) => (ps.placeBlock ? `${resourceName(ps.placeBlock)} · ${ps.inventory[ps.placeBlock] || 0} Stück` : ''),
    countOf: (ps) => ps.inventory[ps.placeBlock] || 0,
  },
];

export const itemIconKey = (it, ps) => (typeof it.icon === 'function' ? it.icon(ps) : it.icon);
