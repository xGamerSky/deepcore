/**
 * Lieferaufträge (Auftragstafel an der Verkaufsstation).
 *
 * Jeden Spieltag erzeugt der Host drei Aufträge (leicht / mittel / schwer) aus
 * Rohstoffen, die das Team in seiner bisherigen Tiefe tatsächlich finden kann.
 * Ein Auftrag zahlt deutlich mehr als der normale Verkauf und wird gemeinsam
 * erfüllt: Rucksack des Liefernden zuerst, der Rest aus dem gemeinsamen Lager – aber nur,
 * wenn der Spieler dem vorher zugestimmt hat (deliver.useStorage).
 *
 * Gespeichert in economy.contracts = { day, done, list:[{id,key,n,reward,bonus,tier,done,by}] }
 * – damit wird alles automatisch mit den Wirtschaftsdaten synchronisiert und gespeichert.
 */
import { TERRA_LAYERS, BARS, resourceValue } from '../world/BlockRegistry.js';
import { bonus } from '../progression/Research.js';

export const CONTRACT_TIERS = [
  { tier: 'easy', label: 'Leicht', min: 20, max: 40, mult: 1.6, floor: 15 },
  { tier: 'mid', label: 'Mittel', min: 10, max: 25, mult: 2.0, floor: 30 },
  { tier: 'hard', label: 'Schwer', min: 5, max: 15, mult: 2.6, floor: 60 },
];

/** Auftraggeber je Schwierigkeit (passend zu einfachen bzw. edlen Rohstoffen) */
const CLIENTS = {
  easy: ['Baufirma Fundament', 'Gärtnerei Grünfink', 'Straßenbau Kieselweg', 'Ziegelei Rotstein'],
  mid: ['Glaserei Klarsicht', 'Schmiede Eisenfaust', 'Bergbau-Genossenschaft', 'Bildhauerei Meißel'],
  hard: ['Juwelier Funkel', 'Forschungslabor Tiefblick', 'Raumfahrtwerft Orbit', 'Museum für Erdgeschichte'],
};

/** Kleiner deterministischer Zufallsgenerator (mulberry32) */
function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rohstoffe, die bis zur gegebenen Tiefe vorkommen (Grundgestein, Beimischungen, Erze) */
export function reachableResources(depth, withBars = false, layers = TERRA_LAYERS) {
  const reach = Math.max(12, depth + 20);
  const out = [];
  for (const l of layers) {
    if (l.from > reach) break;
    const deepest = l.from + 30 > reach; // gerade erst angekratzt -> nur Grundgestein
    for (const k of [l.base, ...l.alt.map((a) => a[0]), ...(deepest ? [] : l.ores.map((o) => o[0]))]) {
      if (!out.some((o) => o.key === k)) out.push({ key: k, from: l.from });
    }
  }
  // Mit Schmelzofen: Barren, deren Zutaten erreichbar sind
  if (withBars) for (const b of BARS) if (Object.keys(b.in).every((k) => out.some((o) => o.key === k))) out.push({ key: b.key, from: 0, bar: true });
  return out;
}

/** Drei neue Aufträge für einen Spieltag */
export function generateContracts(seed, day, depth, withBars = false, layers = TERRA_LAYERS) {
  const r = rng(`${seed}|contracts|${day}`);
  const pool = reachableResources(depth, withBars, layers);
  const used = new Set();
  const list = [];
  // Forschung „Kundennetzwerk“: ein zusätzlicher mittlerer Auftrag
  const tiers = bonus('contracts') ? [...CONTRACT_TIERS.slice(0, 2), CONTRACT_TIERS[1], CONTRACT_TIERS[2]] : CONTRACT_TIERS;
  tiers.forEach((t, j) => {
    const i = CONTRACT_TIERS.indexOf(t);
    // leicht: eher oberflächennahe Rohstoffe, schwer: die tiefsten / wertvollsten
    const sorted = pool.filter((p) => !used.has(p.key)).sort((a, b) => resourceValue(a.key) - resourceValue(b.key));
    if (!sorted.length) return;
    const span = Math.max(1, Math.ceil(sorted.length / 2));
    const start = i === 0 ? 0 : i === 1 ? Math.floor((sorted.length - span) / 2) : sorted.length - span;
    const pick = sorted[Math.min(sorted.length - 1, start + Math.floor(r() * span))];
    used.add(pick.key);
    let n = t.min + Math.floor(r() * (t.max - t.min + 1));
    if (pick.bar) n = Math.max(3, Math.round(n / 2)); // Barren sind aufwendiger
    const reward = Math.max(t.floor, Math.ceil(resourceValue(pick.key) * n * t.mult));
    const bonus = t.tier === 'hard' ? (r() < 0.5 ? { dynamite: 2 } : { torch: 6 }) : t.tier === 'mid' && r() < 0.35 ? { torch: 3 } : null;
    list.push({ id: `${day}-${j}`, tier: t.tier, key: pick.key, n, reward, bonus, client: CLIENTS[t.tier][Math.floor(r() * CLIENTS[t.tier].length)], done: false, by: '' });
  });
  return list;
}

export const tierLabel = (tier) => CONTRACT_TIERS.find((t) => t.tier === tier)?.label || tier;
