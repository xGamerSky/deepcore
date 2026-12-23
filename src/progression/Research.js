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
  { id: 'mining1',   tier: 1, name: 'Gehärtete Klingen',   desc: '+10 % Abbaukraft für alle Spieler.',                      cost: { credits: 2000, copper_bar: 8 },                   effect: { mining: 0.1 } },
  { id: 'backpack1', tier: 1, name: 'Leichtbau-Rucksäcke', desc: '+20 Rucksackplätze für alle Spieler.',                      cost: { credits: 1500, copper_bar: 5 },                   effect: { backpack: 20 } },
  { id: 'trade1',    tier: 1, name: 'Handelsabkommen',      desc: '+10 % auf alle Verkaufspreise.',                           cost: { credits: 3000, tin_bar: 5 },                      effect: { trade: 0.1 } },
  { id: 'machines1', tier: 1, name: 'Getriebeöl',           desc: 'Alle Maschinen arbeiten 15 % schneller.',                  cost: { credits: 4000, iron_bar: 8 },                     effect: { machines: 0.15 } },
  // Stufe 2
  { id: 'mining2',   tier: 2, name: 'Bronzebeschläge',     desc: 'Weitere +15 % Abbaukraft.',                                cost: { credits: 15000, bronze_bar: 10 },                 needs: ['mining1'],   effect: { mining: 0.15 } },
  { id: 'yield1',    tier: 2, name: 'Erzaufbereitung',      desc: '+8 % Chance auf doppelte Ausbeute beim Abbau.',            cost: { credits: 20000, silver_bar: 5 },                  needs: ['mining1'],   effect: { yield: 0.08 } },
  { id: 'contracts', tier: 2, name: 'Kundennetzwerk',       desc: 'Ein vierter Lieferauftrag pro Tag.',                       cost: { credits: 8000, bronze_bar: 5 },                   needs: ['trade1'],    effect: { contracts: 1 } },
  { id: 'smelt1',    tier: 2, name: 'Hochofentechnik',      desc: 'Schmelzöfen arbeiten 25 % schneller.',                     cost: { credits: 10000, iron_bar: 10 },                   needs: ['machines1'], effect: { smelt: 0.25 } },
  { id: 'grid1',     tier: 2, name: 'Effiziente Generatoren', desc: '+25 % Leistung aller Generatoren und Windräder.',        cost: { credits: 12000, silver_bar: 5 },                  needs: ['machines1'], effect: { grid: 0.25 } },
  { id: 'battery1',  tier: 2, name: 'Lithium-Akkus',        desc: '+50 % Akkukapazität – Maschinen unter Tage laufen länger.', cost: { credits: 14000, copper_bar: 10, tin_bar: 5 }, needs: ['machines1'], effect: { battery: 0.5 } },
  { id: 'charge1',   tier: 2, name: 'Schnellladen',         desc: 'Wallboxen laden 50 % schneller.',                          cost: { credits: 10000, copper_bar: 12 },                 needs: ['grid1'],     effect: { charge: 0.5 } },
  // Stufe 3
  { id: 'battery2',  tier: 3, name: 'Festkörper-Akkus',     desc: 'Weitere +100 % Akkukapazität.',                            cost: { credits: 90000, gold_bar: 6, lithium: 20 },       needs: ['battery1', 'charge1'], effect: { battery: 1 } },
  { id: 'trade2',    tier: 3, name: 'Rohstoffbörse',        desc: 'Weitere +15 % auf alle Verkaufspreise.',                   cost: { credits: 60000, gold_bar: 5 },                    needs: ['trade1', 'contracts'], effect: { trade: 0.15 } },
  { id: 'mining3',   tier: 3, name: 'Platinlegierung',      desc: 'Weitere +20 % Abbaukraft.',                                cost: { credits: 80000, gold_bar: 5, platinum_bar: 3 },   needs: ['mining2'],   effect: { mining: 0.2 } },
  { id: 'backpack2', tier: 3, name: 'Titanrahmen',          desc: 'Weitere +40 Rucksackplätze.',                              cost: { credits: 50000, titanium_bar: 2 },                needs: ['backpack1'], effect: { backpack: 40 } },
  { id: 'machines2', tier: 3, name: 'Präzisionslager',      desc: 'Alle Maschinen arbeiten weitere 25 % schneller.',          cost: { credits: 100000, gold_bar: 10 },                  needs: ['smelt1', 'grid1'], effect: { machines: 0.25 } },
  { id: 'remote',    tier: 3, icon: 'm_terminal',  name: 'Fernsteuerung',           desc: 'Maschinen von überall be- und entladen (Inventar → Maschinen).', cost: { credits: 75000, gold_bar: 6, copper_bar: 20 }, needs: ['machines2'], effect: {} },
  // Stufe 4 – Materialien der tiefen Schichten (nur auf Planeten mit tiefem Kern)
  { id: 'mining4',   tier: 4, icon: 'r_mining3',   name: 'Wolframkarbid-Schneiden', desc: 'Weitere +25 % Abbaukraft.',                       cost: { credits: 3e6, carbide_bar: 15, platinum_bar: 5 },     needs: ['mining3'],   effect: { mining: 0.25 } },
  { id: 'battery3',  tier: 4, icon: 'r_battery2',  name: 'Graphit-Anoden',          desc: 'Weitere +150 % Akkukapazität.',                   cost: { credits: 5e6, graphite: 40, lithium: 30 },        needs: ['battery2'],  effect: { battery: 1.5 } },
  { id: 'heat1',     tier: 4,                    name: 'Wärmetauscher',           desc: 'Hitze in großer Tiefe bremst das Abbauen nur noch halb so stark.', cost: { credits: 6e6, nimo_bar: 15 }, needs: ['mining3'], effect: { heat: 0.5 } },
  { id: 'machines3', tier: 4, icon: 'r_machines2', name: 'Tantal-Kondensatoren',    desc: 'Alle Maschinen arbeiten weitere 40 % schneller.', cost: { credits: 8e6, tantalum: 40, gold_bar: 10 },       needs: ['machines2'], effect: { machines: 0.4 } },
  { id: 'trade3',    tier: 4, icon: 'r_trade2',    name: 'Edelsteinhandel',         desc: 'Weitere +20 % auf alle Verkaufspreise.',          cost: { credits: 15e6, emerald: 20, peridot: 10 },        needs: ['trade2'],    effect: { trade: 0.2 } },
  { id: 'yield2',    tier: 4, icon: 'r_yield1',    name: 'Diamantsiebe',            desc: 'Weitere +8 % Chance auf doppelte Ausbeute.',      cost: { credits: 20e6, diamond: 20 },                     needs: ['yield1'],    effect: { yield: 0.08 } },
  { id: 'rocketry',  tier: 3, name: 'Raumfahrt',            desc: 'Raketenbau: Reisen zu anderen Planeten (Menü → Planeten).', cost: { credits: 120000, gold_bar: 8, platinum_bar: 2 }, needs: ['machines2'], effect: {} },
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

/** Summe eines Bonus (mining, backpack, trade, machines, yield, contracts, smelt, grid, battery, charge, heat) */
export const bonus = (key) => totals[key] || 0;

/** Anzahl der Beschichtungen dieser Welt (siehe Coatings.js) */
export const coatingLevel = () => current.coating | 0;
/** Zahl der abgeschlossenen Forschungen (ohne Beschichtungen) */
export const researchCount = (research) => Object.keys(research || {}).filter((k) => k !== 'coating').length;

export const isResearched = (id) => !!current[id];

/** Darf erforscht werden? -> null oder Grund */
export function researchBlocker(r, research) {
  if (research[r.id]) return 'Bereits erforscht';
  const missing = (r.needs || []).filter((n) => !research[n]);
  if (missing.length) return 'Benötigt: ' + missing.map((n) => RESEARCH_BY_ID[n].name).join(', ');
  return null;
}
