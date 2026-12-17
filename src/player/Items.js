/**
 * Gegenstände in der Hotbar (Tasten 4–9) – gemeinsame Definition für HUD, Mausrad und Inventar.
 */
import { isPlaceable, resourceName } from '../world/BlockRegistry.js';

/** Setzbare Blöcke im Rucksack (in Rucksack-Reihenfolge) */
export const placeableKeys = (ps) => Object.keys(ps.inventory || {}).filter((k) => ps.inventory[k] > 0 && isPlaceable(k));

export const HOT_ITEMS = [
  { key: 'ladder', slot: 4, name: 'Leiter', icon: 'ladder', has: (ps) => ps.inventory.ladder > 0, info: (ps) => `${ps.inventory.ladder || 0}`, count: true },
  { key: 'hook', slot: 5, name: 'Enterhaken', icon: 'hook', has: (ps) => !!ps.gear?.hook, info: () => '[F] · 24 m' },
  { key: 'torch', slot: 6, name: 'Fackel', icon: 'torch', has: (ps) => ps.inventory.torch > 0, info: (ps) => `${ps.inventory.torch || 0}`, count: true },
  { key: 'bucket', slot: 7, name: 'Eimer', icon: (ps) => (ps.bucket ? 'bucket_' + ps.bucket : 'bucket'), has: (ps) => !!ps.gear?.bucket, info: (ps) => (ps.bucket === 'water' ? 'Wasser' : ps.bucket === 'lava' ? 'Lava' : 'leer') },
  { key: 'dynamite', slot: 8, name: 'Dynamit', icon: 'dynamite', has: (ps) => ps.inventory.dynamite > 0, info: (ps) => `${ps.inventory.dynamite || 0}`, count: true },
  {
    key: 'block',
    slot: 9,
    name: 'Bauen',
    icon: (ps) => ps.placeBlock || placeableKeys(ps)[0] || 'dirt',
    has: (ps) => placeableKeys(ps).length > 0,
    info: (ps) => (ps.placeBlock ? `${resourceName(ps.placeBlock)} · ${ps.inventory[ps.placeBlock] || 0} Stück · [9] wechselt` : ''),
    countOf: (ps) => ps.inventory[ps.placeBlock] || 0,
  },
];

export const itemIconKey = (it, ps) => (typeof it.icon === 'function' ? it.icon(ps) : it.icon);
