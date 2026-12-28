/**
 * Persönlicher Spielstand (Speicherbereich B) – gehört nur dem jeweiligen Spieler
 * und wird nie mit dem gemeinsamen Weltinventar vermischt.
 */
import { playerStats } from '../progression/UpgradeManager.js';
import { cargoCount, isGearItem } from '../resources/Economy.js';

/** adventure: Abenteuermodus – Waffe, einfache Werkzeuge und Fackeln gehören von Anfang an dazu */
export function createPlayerState(worldId, profile, adventure = false) {
  return {
    key: `${worldId}:${profile.profileId}`,
    worldId,
    profileId: profile.profileId,
    name: profile.name,
    inventory: {},
    /** Ausbaustufe je Werkzeugart (0 = nicht vorhanden) */
    tools: adventure ? { shovel: 1, pickaxe: 1, axe: 1, power: 0 } : { shovel: 1, pickaxe: 0, power: 0 },
    activeTool: 'shovel',
    /** Gegenstand in der Hand statt Werkzeug: null | 'ladder' | 'hook' */
    activeItem: null,
    /** Einmal-Ausrüstung, z. B. { hook: 1 } */
    gear: {},
    upgrades: {},
    position: null,
    stats: { blocksMined: 0, earned: 0, deepest: 0, playTimeS: 0 },
    savedAt: 0,
    ...(adventure
      ? {
          inventory: { torch: 12 },
          gear: { compass: 1 },
          hotbar: ['item:weapon', 'tool:pickaxe', 'tool:axe', 'tool:shovel', 'item:torch', null, null, null, null].map((s) => (s ? { t: s.split(':')[0], k: s.split(':')[1] } : null)),
          hotSel: 0,
          hotSeen: { 'item:weapon': 1, 'tool:pickaxe': 1, 'tool:axe': 1, 'tool:shovel': 1, 'item:torch': 1 },
        }
      : {}),
  };
}

/** Antwortet der Host so lange (ms) nicht, gilt eine Sendung nicht mehr als unterwegs */
const ON_WAY_MS = 3000;

/** Rucksack des Spielers */
export class Inventory {
  constructor(state) {
    this.state = state;
    /** Zum Host geschickt, aber noch nicht beantwortet: [{ items, reply, at }] */
    this.way = [];
  }
  get items() {
    return this.state.inventory;
  }
  get count() {
    return cargoCount(this.state.inventory);
  }
  get capacity() {
    return playerStats(this.state).capacity;
  }
  get free() {
    return Math.max(0, this.capacity - this.count);
  }
  get full() {
    return this.free <= 0;
  }
  /** Fügt so viel hinzu wie passt; gibt Überschuss zurück */
  add(items) {
    const overflow = {};
    for (const [k, n] of Object.entries(items)) {
      const fit = isGearItem(k) ? n : Math.min(n, this.free);
      if (fit > 0) this.state.inventory[k] = (this.state.inventory[k] || 0) + fit;
      if (n - fit > 0) overflow[k] = n - fit;
    }
    return overflow;
  }
  remove(items) {
    for (const [k, n] of Object.entries(items)) {
      this.state.inventory[k] = (this.state.inventory[k] || 0) - n;
      if (this.state.inventory[k] <= 0) delete this.state.inventory[k];
    }
  }

  /** Anzahl, die nicht schon zum Host unterwegs ist */
  spare(k) {
    const now = performance.now();
    this.way = this.way.filter((w) => now - w.at < ON_WAY_MS);
    return Math.max(0, this.way.reduce((n, w) => n - (w.items[k] || 0), this.state.inventory[k] || 0));
  }

  /**
   * Sachen zum Host schicken: gibt zurück, was davon noch frei ist, und merkt es sich bis zu seiner Antwort (`reply` = deren Art).
   * Der Rucksack wird erst mit der Antwort kleiner. Ein zweiter Klick davor schickte sonst dieselben Sachen noch einmal,
   * sie wären doppelt verkauft oder eingelagert.
   */
  claim(items, reply) {
    const out = {};
    for (const [k, n] of Object.entries(items)) {
      const m = Math.min(n, this.spare(k));
      if (m > 0) out[k] = m;
    }
    if (Object.keys(out).length) this.way.push({ items: out, reply, at: performance.now() });
    return out;
  }

  /** Antwort ist da: die älteste Sendung dieser Art (ohne `reply`: überhaupt) ist angekommen */
  arrived(reply = null) {
    const i = this.way.findIndex((w) => !reply || w.reply === reply);
    if (i >= 0) this.way.splice(i, 1);
  }
}
