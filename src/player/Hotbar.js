/**
 * Schnellleiste (Minecraft-Stil): 9 frei belegbare Slots, Tasten 1–9 / Mausrad.
 * Belegt wird sie im Inventar per Ziehen (oder Maus über ein Item + Zifferntaste).
 *
 * Slot = null | { t: 'tool', k: 'shovel'|'pickaxe'|'axe'|'power' }
 *             | { t: 'item', k: 'ladder'|'hook'|'torch'|'bucket'|'dynamite' }
 *             | { t: 'block', k: <setzbarer Block, z. B. 'dirt', 'chest'> }
 *
 * Der Slot ist die einzige Quelle für das, was der Spieler in der Hand hat:
 * applySlot() leitet daraus activeTool / activeItem / placeBlock ab.
 */
import { HOT_ITEMS, placeableKeys } from './Items.js';
import { KIND_ORDER } from '../progression/ToolRegistry.js';
import { isPlaceable } from '../world/BlockRegistry.js';

export const HOTBAR_SIZE = 9;
const ITEM = Object.fromEntries(HOT_ITEMS.filter((i) => i.key !== 'block').map((i) => [i.key, i]));
/** bisherige feste Belegung – neue Werkzeuge/Gegenstände landen bevorzugt wieder dort */
const CANON = { 'tool:shovel': 0, 'tool:pickaxe': 1, 'tool:power': 2, 'item:ladder': 3, 'item:hook': 4, 'item:torch': 5, 'item:bucket': 6, 'item:dynamite': 7 };

export const slotKey = (e) => (e ? `${e.t}:${e.k}` : '');

/** 'tool:shovel' -> { t, k } (null, wenn ungültig) */
export function parseSlot(s) {
  const [t, k] = String(s || '').split(':');
  if (!k) return null;
  if (t === 'tool' && KIND_ORDER.includes(k)) return { t, k };
  if (t === 'item' && ITEM[k]) return { t, k };
  if (t === 'block' && isPlaceable(k)) return { t, k };
  return null;
}

/** Hat der Spieler das, was im Slot liegt? */
export function slotHas(ps, e) {
  if (!e) return false;
  if (e.t === 'tool') return (ps.tools?.[e.k] || 0) > 0;
  if (e.t === 'item') return !!ITEM[e.k]?.has(ps);
  return (ps.inventory?.[e.k] || 0) > 0;
}

/** Stückzahl für die Anzeige (null = keine Zahl) */
export function slotCount(ps, e) {
  if (!e) return null;
  if (e.t === 'block') return ps.inventory?.[e.k] || 0;
  if (e.t === 'item' && ITEM[e.k]?.count) return ps.inventory?.[e.k] || 0;
  return null;
}

/** Rucksack-Schlüssel, deren Stapel in der Schnellleiste liegen (werden im Rucksack-Raster nicht doppelt gezeigt) */
export function hotbarKeys(ps) {
  const out = new Set();
  for (const e of ps.hotbar || []) if (e && slotCount(ps, e) !== null) out.add(e.k);
  return out;
}

/** Alte Spielstände: Schnellleiste aus der bisherigen festen Belegung anlegen */
export function ensureHotbar(ps) {
  if (Array.isArray(ps.hotbar) && ps.hotbar.length === HOTBAR_SIZE) {
    ps.hotSeen = ps.hotSeen || {};
    if (!(ps.hotSel >= 0 && ps.hotSel < HOTBAR_SIZE)) ps.hotSel = 0;
    return;
  }
  const bar = new Array(HOTBAR_SIZE).fill(null);
  ps.hotSeen = {};
  for (const [sk, i] of Object.entries(CANON)) {
    const e = parseSlot(sk);
    if (slotHas(ps, e)) {
      bar[i] = e;
      ps.hotSeen[sk] = 1;
    }
  }
  const blk = ps.placeBlock && isPlaceable(ps.placeBlock) && ps.inventory?.[ps.placeBlock] > 0 ? ps.placeBlock : placeableKeys(ps)[0];
  if (blk) bar[8] = { t: 'block', k: blk };
  ps.hotbar = bar;
  // bisher gewähltes Werkzeug / Item übernehmen
  let sel = -1;
  if (ps.activeItem === 'block') sel = 8;
  else if (ps.activeItem) sel = bar.findIndex((e) => e?.t === 'item' && e.k === ps.activeItem);
  else sel = bar.findIndex((e) => e?.t === 'tool' && e.k === ps.activeTool);
  ps.hotSel = sel >= 0 ? sel : 0;
}

/** Neu erhaltene Werkzeuge & Gegenstände einmalig in einen freien Slot legen */
export function autoAdd(ps) {
  const seen = (ps.hotSeen = ps.hotSeen || {});
  let added = false;
  const offer = (e) => {
    const sk = slotKey(e);
    if (seen[sk] || !slotHas(ps, e)) return;
    seen[sk] = 1;
    if (ps.hotbar.some((s) => slotKey(s) === sk)) return;
    let i = CANON[sk];
    if (i === undefined || ps.hotbar[i]) i = ps.hotbar.indexOf(null);
    if (i >= 0) {
      ps.hotbar[i] = e;
      added = true;
    }
  };
  for (const k of KIND_ORDER) offer({ t: 'tool', k });
  for (const k of Object.keys(ITEM)) if (k !== 'feed' || ps.inventory?.feed > 0) offer({ t: 'item', k });
  return added;
}

/**
 * Slot belegen. Liegt dasselbe schon in einem anderen Slot, tauschen die beiden
 * (keine doppelten Einträge). e = null leert den Slot.
 */
export function setSlot(ps, i, e) {
  if (!(i >= 0 && i < HOTBAR_SIZE)) return;
  const sk = slotKey(e);
  const j = e ? ps.hotbar.findIndex((s) => slotKey(s) === sk) : -1;
  if (j >= 0 && j !== i) ps.hotbar[j] = ps.hotbar[i];
  ps.hotbar[i] = e;
  if (e) (ps.hotSeen = ps.hotSeen || {})[sk] = 1;
}

/** Slot mit diesem Inhalt (oder -1) */
export const findSlot = (ps, e) => ps.hotbar.findIndex((s) => slotKey(s) === slotKey(e));

/**
 * Hand aus dem gewählten Slot ableiten. activeItem 'empty' = leere Hand
 * (leerer Slot oder Gegenstand nicht mehr vorhanden).
 * @returns {boolean} true, wenn sich das Werkzeug geändert hat (Loadout an den Host senden)
 */
export function applySlot(ps) {
  const e = ps.hotbar[ps.hotSel];
  let tool = ps.activeTool,
    item = 'empty';
  if (e && slotHas(ps, e)) {
    if (e.t === 'tool') {
      tool = e.k;
      item = null;
    } else if (e.t === 'block') {
      item = 'block';
      ps.placeBlock = e.k;
    } else item = e.k;
  }
  // auch der Wechsel Werkzeug ↔ Block zählt: der Host muss wissen, womit abgebaut wird
  const changed = tool !== ps.activeTool || (item === 'block') !== (ps.activeItem === 'block');
  ps.activeTool = tool;
  ps.activeItem = item;
  return changed;
}

/**
 * Gerade Gekauftes in die Hand nehmen: vorhandenen Slot wählen, sonst in den ersten
 * freien Slot legen. @returns Slot-Index oder -1 (Schnellleiste voll)
 */
export function takeInHand(ps, e) {
  autoAdd(ps);
  let i = findSlot(ps, e);
  if (i < 0) {
    i = ps.hotbar.indexOf(null);
    if (i >= 0) setSlot(ps, i, e);
  }
  if (i >= 0) ps.hotSel = i;
  return i;
}
