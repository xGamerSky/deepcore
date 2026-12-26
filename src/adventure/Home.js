/** Ansehen bei Siedlungen und das eigene Haus: reine Daten und Rechnung für Host, Anzeige und Tests. */

/** Stufen des Ansehens: ab Punkten, Nachlass bei Händler und Kutscher (%) */
export const RANKS = [
  { name: 'Fremder', from: 0, off: 0 },
  { name: 'Bekannter', from: 30, off: 5 },
  { name: 'Freund', from: 90, off: 10 },
  { name: 'Held', from: 200, off: 15 },
  { name: 'Ehrenbürger', from: 380, off: 20 },
];
/** Punkte je erledigtem Auftrag; ein Kapitel der Geschichte bringt etwas mehr */
export const FAME = { gather: 10, pet: 10, kill: 12, hunt: 12, courier: 10, escort: 20, bounty: 20, dungeon: 25, raid: 40 };
export const FAME_STORY = 10;
export const FAME_RAID = 30;
export const rankAt = (n) => RANKS.findLastIndex((r) => (n || 0) >= r.from);
export const rankOf = (h, key) => rankAt(h.fame?.[key]);
/** Preis nach Abzug des Nachlasses in dieser Siedlung */
export const fairPrice = (price, h, key) => Math.max(1, Math.round(price * (1 - RANKS[rankOf(h, key)].off / 100)));

/** Ein Haus verkauft man nur Freunden */
export const HOUSE_RANK = 2;
/** Ausbaustufen: Plätze in der Truhe, Garten, Preis als Vielfaches des Hauspreises */
export const HOUSE = [
  { stash: 20, garden: 0, cost: 1, text: 'Bett und eine Truhe mit 20 Plätzen' },
  { stash: 40, garden: 2, cost: 0.8, text: 'Truhe mit 40 Plätzen und ein Garten, der Früchte und Kräuter trägt' },
  { stash: 60, garden: 4, cost: 1.5, text: 'Truhe mit 60 Plätzen und doppelte Ernte im Garten' },
];
const PRICE = [0, 900, 1800, 3000, 5000, 9000];
/** Preis der nächsten Stufe (level: jetzige Stufe, 0 = noch keins) oder null */
export const housePrice = (tier, level = 0) => (HOUSE[level] ? Math.round(PRICE[tier] * HOUSE[level].cost) : null);
/** Alle Häuser teilen sich eine Truhe; es zählt das am besten ausgebaute */
export const stashSize = (h) => Object.values(h.houses || {}).reduce((m, l) => Math.max(m, HOUSE[l - 1]?.stash || 0), 0);
/** so oft trägt der Garten (ms) */
export const GARDEN_REST = 20 * 60 * 1000;

/** Nach dem Schlafen */
export const RESTED = { rest: { name: 'Ausgeruht', icon: '🛏️', add: { xp: 10, stam: 15 }, time: 900, text: '+10 % Erfahrung, +15 % Ausdauer', color: '#8fd0ff' } };
export const loadRest = (r) => (r?.k === 'rest' && r.left > 0 ? { k: 'rest', left: Math.min(r.left, RESTED.rest.time) } : null);
