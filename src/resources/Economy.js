/**
 * Wirtschaftslogik (reine Funktionen, vom Host autoritativ angewendet).
 *
 * Währungen/Ressourcen:
 *   credits      – normale Spielwährung (gemeinsam)
 *   storage      – Rohstoffe & Metalle im gemeinsamen Lager
 *   energyCores  – seltene Energiekerne (gemeinsam)
 */
import { resourceValue, resourceName, RESOURCES } from '../world/BlockRegistry.js';
import { fmt } from '../core/util.js';
import { bonus } from '../progression/Research.js';

export function itemsValue(items) {
  let v = 0;
  for (const [k, n] of Object.entries(items || {})) v += resourceValue(k) * n;
  // Forschung „Handelsabkommen“ / „Rohstoffbörse“
  const t = bonus('trade');
  return t ? Math.round(v * (1 + t)) : v;
}

/** Nur handelbare Rohstoffe (keine Ausrüstung wie Leitern) – für Verkaufen & Einlagern */
export function tradeable(items) {
  const out = {};
  for (const [k, n] of Object.entries(items || {})) if (n > 0 && RESOURCES[k] && !RESOURCES[k].item) out[k] = n;
  return out;
}

/** Rucksack-Ladung: Werkzeug-Items (Fackeln, Leitern, Dynamit …) belegen keinen Platz */
export function cargoCount(items) {
  let c = 0;
  for (const [k, n] of Object.entries(items || {})) if (!RESOURCES[k]?.item) c += n;
  return c;
}

/** Items zählen nie gegen die Rucksack-Kapazität */
export function isGearItem(key) {
  return !!RESOURCES[key]?.item;
}

export function itemsCount(items) {
  let c = 0;
  for (const n of Object.values(items || {})) c += n;
  return c;
}

/** Fehlende Bestandteile einer Kostenangabe {credits, energyCores, <ressource>: n} */
export function missingFor(economy, cost) {
  const missing = [];
  for (const [k, n] of Object.entries(cost || {})) {
    if (!n) continue;
    const have = k === 'credits' ? economy.credits : k === 'energyCores' ? economy.energyCores : economy.storage[k] || 0;
    if (have < n) missing.push({ key: k, need: n, have });
  }
  return missing;
}

export function canAfford(economy, cost) {
  return missingFor(economy, cost).length === 0;
}

export function pay(economy, cost) {
  for (const [k, n] of Object.entries(cost || {})) {
    if (!n) continue;
    if (k === 'credits') economy.credits -= n;
    else if (k === 'energyCores') economy.energyCores -= n;
    else {
      economy.storage[k] = (economy.storage[k] || 0) - n;
      if (economy.storage[k] <= 0) delete economy.storage[k];
    }
  }
}

export function addItems(target, items) {
  for (const [k, n] of Object.entries(items || {})) if (n > 0) target[k] = (target[k] || 0) + n;
}

export function costLabel(cost) {
  return Object.entries(cost || {})
    .filter(([, n]) => n)
    .map(([k, n]) => (k === 'credits' ? `${fmt(n)} ¢` : k === 'energyCores' ? `${n} Energiekerne` : `${n}× ${resourceName(k)}`))
    .join(' + ') || 'gratis';
}

/** Gesamtvermögen = Credits + Lagerwert */
export function netWorth(economy) {
  return economy.credits + itemsValue(economy.storage);
}
