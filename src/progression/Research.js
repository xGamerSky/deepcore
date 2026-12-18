/**
 * Forschungsbaum (gemeinsam für die ganze Welt).
 *
 * Forschung kostet Credits und Barren aus dem gemeinsamen Lager und schaltet dauerhafte Boni frei.
 * Die freigeschalteten Knoten liegen in state.research ({ id: 1 }) und werden vom Host verteilt.
 * Damit Host und Clients dieselben Werte rechnen, hält dieses Modul den aktuellen Stand
 * (setResearch) – alle Bonus-Abfragen laufen über bonus().
 */

// prettier-ignore
export const RESEARCH = [
  // Stufe 1
  { id: 'mining1',   tier: 1, icon: '⛏', name: 'Gehärtete Klingen',   desc: '+10 % Abbaukraft für alle Spieler.',                      cost: { credits: 2000, copper_bar: 8 },                   effect: { mining: 0.1 } },
  { id: 'backpack1', tier: 1, icon: '🎒', name: 'Leichtbau-Rucksäcke', desc: '+20 Rucksackplätze für alle Spieler.',                      cost: { credits: 1500, copper_bar: 5 },                   effect: { backpack: 20 } },
  { id: 'trade1',    tier: 1, icon: '💰', name: 'Handelsabkommen',      desc: '+10 % auf alle Verkaufspreise.',                           cost: { credits: 3000, tin_bar: 5 },                      effect: { trade: 0.1 } },
  { id: 'machines1', tier: 1, icon: '⚙', name: 'Getriebeöl',           desc: 'Alle Maschinen arbeiten 15 % schneller.',                  cost: { credits: 4000, iron_bar: 8 },                     effect: { machines: 0.15 } },
  // Stufe 2
  { id: 'mining2',   tier: 2, icon: '⛏', name: 'Bronzebeschläge',     desc: 'Weitere +15 % Abbaukraft.',                                cost: { credits: 15000, bronze_bar: 10 },                 needs: ['mining1'],   effect: { mining: 0.15 } },
  { id: 'yield1',    tier: 2, icon: '✨', name: 'Erzaufbereitung',      desc: '+8 % Chance auf doppelte Ausbeute beim Abbau.',            cost: { credits: 20000, silver_bar: 5 },                  needs: ['mining1'],   effect: { yield: 0.08 } },
  { id: 'contracts', tier: 2, icon: '📋', name: 'Kundennetzwerk',       desc: 'Ein vierter Lieferauftrag pro Tag.',                       cost: { credits: 8000, bronze_bar: 5 },                   needs: ['trade1'],    effect: { contracts: 1 } },
  { id: 'smelt1',    tier: 2, icon: '🔥', name: 'Hochofentechnik',      desc: 'Schmelzöfen arbeiten 25 % schneller.',                     cost: { credits: 10000, iron_bar: 10 },                   needs: ['machines1'], effect: { smelt: 0.25 } },
  { id: 'grid1',     tier: 2, icon: '⚡', name: 'Effiziente Generatoren', desc: '+25 % Leistung aller Generatoren und Windräder.',        cost: { credits: 12000, silver_bar: 5 },                  needs: ['machines1'], effect: { grid: 0.25 } },
  { id: 'battery1',  tier: 2, icon: '🔋', name: 'Lithium-Akkus',        desc: '+50 % Akkukapazität – Maschinen unter Tage laufen länger.', cost: { credits: 14000, copper_bar: 10, tin_bar: 5 }, needs: ['machines1'], effect: { battery: 0.5 } },
  { id: 'charge1',   tier: 2, icon: '🔌', name: 'Schnellladen',         desc: 'Wallboxen laden 50 % schneller.',                          cost: { credits: 10000, copper_bar: 12 },                 needs: ['grid1'],     effect: { charge: 0.5 } },
  // Stufe 3
  { id: 'battery2',  tier: 3, icon: '🔋', name: 'Festkörper-Akkus',     desc: 'Weitere +100 % Akkukapazität.',                            cost: { credits: 90000, gold_bar: 6, lithium: 20 },       needs: ['battery1', 'charge1'], effect: { battery: 1 } },
  { id: 'trade2',    tier: 3, icon: '📈', name: 'Rohstoffbörse',        desc: 'Weitere +15 % auf alle Verkaufspreise.',                   cost: { credits: 60000, gold_bar: 5 },                    needs: ['trade1', 'contracts'], effect: { trade: 0.15 } },
  { id: 'mining3',   tier: 3, icon: '💎', name: 'Platinlegierung',      desc: 'Weitere +20 % Abbaukraft.',                                cost: { credits: 80000, gold_bar: 5, platinum_bar: 3 },   needs: ['mining2'],   effect: { mining: 0.2 } },
  { id: 'backpack2', tier: 3, icon: '🎒', name: 'Titanrahmen',          desc: 'Weitere +40 Rucksackplätze.',                              cost: { credits: 50000, titanium_bar: 2 },                needs: ['backpack1'], effect: { backpack: 40 } },
  { id: 'machines2', tier: 3, icon: '⚙', name: 'Präzisionslager',      desc: 'Alle Maschinen arbeiten weitere 25 % schneller.',          cost: { credits: 100000, gold_bar: 10 },                  needs: ['smelt1', 'grid1'], effect: { machines: 0.25 } },
  { id: 'rocketry',  tier: 3, icon: '🚀', name: 'Raumfahrt',            desc: 'Raketenbau: Reisen zu anderen Planeten (Menü → Planeten).', cost: { credits: 120000, gold_bar: 8, platinum_bar: 2 }, needs: ['machines2'], effect: {} },
];
export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]));

let current = {};
let totals = {};

/** Aktuellen Forschungsstand übernehmen (beim Laden und bei jeder Änderung) */
export function setResearch(research) {
  current = research || {};
  totals = {};
  for (const r of RESEARCH) {
    if (!current[r.id]) continue;
    for (const [k, v] of Object.entries(r.effect)) totals[k] = (totals[k] || 0) + v;
  }
}

/** Summe eines Bonus (mining, backpack, trade, machines, yield, contracts, smelt, grid, battery, charge) */
export const bonus = (key) => totals[key] || 0;

export const isResearched = (id) => !!current[id];

/** Darf erforscht werden? -> null oder Grund */
export function researchBlocker(r, research) {
  if (research[r.id]) return 'Bereits erforscht';
  const missing = (r.needs || []).filter((n) => !research[n]);
  if (missing.length) return 'Benötigt: ' + missing.map((n) => RESEARCH_BY_ID[n].name).join(', ');
  return null;
}
