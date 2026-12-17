/**
 * Gegenstände in der Hotbar (Tasten 4–8) – gemeinsame Definition für HUD, Mausrad und Inventar.
 */
export const HOT_ITEMS = [
  { key: 'ladder', slot: 4, name: 'Leiter', icon: 'ladder', has: (ps) => ps.inventory.ladder > 0, info: (ps) => `${ps.inventory.ladder || 0}`, count: true },
  { key: 'hook', slot: 5, name: 'Enterhaken', icon: 'hook', has: (ps) => !!ps.gear?.hook, info: () => '[F] · 24 m' },
  { key: 'torch', slot: 6, name: 'Fackel', icon: 'torch', has: (ps) => ps.inventory.torch > 0, info: (ps) => `${ps.inventory.torch || 0}`, count: true },
  { key: 'bucket', slot: 7, name: 'Eimer', icon: (ps) => (ps.bucket ? 'bucket_' + ps.bucket : 'bucket'), has: (ps) => !!ps.gear?.bucket, info: (ps) => (ps.bucket === 'water' ? 'Wasser' : ps.bucket === 'lava' ? 'Lava' : 'leer') },
  { key: 'dynamite', slot: 8, name: 'Dynamit', icon: 'dynamite', has: (ps) => ps.inventory.dynamite > 0, info: (ps) => `${ps.inventory.dynamite || 0}`, count: true },
];

export const itemIconKey = (it, ps) => (typeof it.icon === 'function' ? it.icon(ps) : it.icon);
