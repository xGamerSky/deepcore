/**
 * Maschinentypen.
 * size     = Grundfläche (size × size Blöcke), die Maschine baut darunter Schicht für Schicht ab
 * power    = Abbaukraft (HP/s) auf Stufe 0, wächst mit Upgrades
 * tier     = Härtestufe auf Stufe 0 (+1 alle 2 Upgrade-Stufen)
 * maxDepth = maximale Arbeitstiefe in Metern
 * cost     = Kaufpreis (Credits + Materialien aus dem gemeinsamen Lager)
 * available= bereits implementiert? (andere sind für spätere Phasen vorgesehen)
 * retired  = aus dem Spiel genommen (nicht im Shop; vorhandene werden beim Laden erstattet)
 */
export const MACHINES = {
  excavator: {
    key: 'excavator',
    name: 'Automatischer Bagger',
    desc: 'Gräbt eine 3×3-Fläche Schicht für Schicht ab. Startet in Erde, Sand und Lehm – Upgrades durchbrechen härtere Gesteinsschichten (+1 Härtestufe je 2 Stufen, bis Basalt).',
    size: 3,
    power: 0.1,
    tier: 1,
    maxTier: 5,
    maxDepth: 1000,
    cost: { credits: 400 },
    upgradeBase: 300,
    color: '#f2b134',
    demand: 3,
    available: true,
  },
  stonedrill: {
    key: 'stonedrill',
    name: 'Steinbohrer',
    desc: 'Aus dem Spiel genommen – der Automatische Bagger übernimmt (vorhandene werden erstattet).',
    retired: true,
    size: 1,
    power: 0.25,
    tier: 2,
    maxTier: 5,
    maxDepth: 1000,
    cost: { credits: 2500, copper: 15 },
    upgradeBase: 1500,
    color: '#e8622c',
    demand: 6,
    available: false,
  },
  oredrill: {
    key: 'oredrill',
    name: 'Erzbohrer',
    desc: 'Bohrt sich nach unten und holt im Umkreis von 3 m nur Erze & Funde heraus – taubes Gestein bleibt stehen.',
    size: 1,
    scan: 3,
    oresOnly: true,
    power: 0.45,
    tier: 3,
    maxTier: 6,
    maxDepth: 1500,
    cost: { credits: 25000, iron_bar: 10 },
    upgradeBase: 9000,
    color: '#7b5cd6',
    demand: 8,
    available: true,
  },
  smelter: {
    key: 'smelter',
    kind: 'smelter',
    name: 'Schmelzofen',
    desc: 'Schmilzt Erze mit Kohle zu Barren – die bringen rund 40 % mehr als Erz und Kohle einzeln. Zutaten in die Slots füllen (oder per Förderband), Barren entnehmen.',
    size: 2,
    cycle: 20,
    cost: { credits: 1500, clay: 30 },
    upgradeBase: 900,
    color: '#b5532a',
    demand: 4,
    available: true,
  },
  generator: {
    key: 'generator',
    kind: 'generator',
    name: 'Kohlegenerator',
    desc: 'Verbrennt Kohle aus seinem Kohle-Slot (bis 50 Stück, von Hand oder per Förderband) und speist 15 kW ins Netz. Nur an der Oberfläche.',
    size: 2,
    power: 15,
    burn: 120, // Sekunden pro Kohle
    cost: { credits: 2500, copper: 10 },
    upgradeBase: 1200,
    color: '#3f7a4a',
    available: true,
  },
  windmill: {
    key: 'windmill',
    kind: 'generator',
    name: 'Windrad',
    desc: 'Liefert ohne Brennstoff 4 kW – genug für einen Bagger in Kabel-Reichweite. Nur an der Oberfläche. Bei Wind, Regen und Gewitter dreht es schneller (bis +70 %).',
    size: 1,
    power: 4,
    fuelless: true,
    cost: { credits: 700, limestone: 10 },
    upgradeBase: 600,
    color: '#d9dde3',
    available: true,
  },
  pole: {
    key: 'pole',
    kind: 'pole',
    name: 'Strommast',
    desc: 'Verbindet Generatoren und Maschinen an der Oberfläche per Kabel: Mast ↔ Mast bis 20 m, Mast ↔ Maschine bis 12 m. Unter Tage gibt es keine Kabel – dort laufen Maschinen mit Akkus.',
    size: 1,
    cost: { credits: 120 },
    upgradeBase: 0,
    color: '#8a5a2b',
    available: true,
  },
  wallbox: {
    key: 'wallbox',
    kind: 'wallbox',
    name: 'Wallbox',
    desc: 'Lädt leere Akkus aus dem Stromnetz (12 kW). Geladene Akkus treiben Maschinen unter Tage an. Nur an der Oberfläche, braucht Netzanschluss.',
    size: 1,
    cost: { credits: 3000, copper: 20 },
    upgradeBase: 1500,
    color: '#2e8bff',
    demand: 12,
    available: true,
  },
  survey: {
    key: 'survey',
    kind: 'survey',
    name: 'Vermessungsturm',
    desc: 'Erschließt neues Land wie ein Grenzturm: vermisst nacheinander die fremden Grundstücks-Sektoren (32 × 32 m) am Rand eures Landes in seiner Reichweite. Die Grenzpfähle wandern dabei einzeln Block für Block vor – alle 15 Sekunden einer. Jeder Sektor kostet Credits (wird teurer, je mehr Land euch gehört) und braucht Strom. Upgrades erhöhen die Reichweite.',
    size: 2,
    cost: { credits: 900, limestone: 10 },
    upgradeBase: 2500,
    color: '#e84d3d',
    demand: 4,
    available: true,
  },
  bigdrill: {
    key: 'bigdrill',
    name: 'Großbohranlage',
    desc: 'Riesiger Bohrkopf: trägt eine 5×5-Fläche Schicht für Schicht bis zum Planetenkern ab. Braucht viel Strom für volle Leistung.',
    size: 5,
    power: 1.2,
    tier: 4,
    maxTier: 7,
    maxDepth: 3000,
    cost: { credits: 250000, iron_bar: 20, gold_bar: 5 },
    upgradeBase: 60000,
    color: '#c0392b',
    demand: 20,
    available: true,
  },
};

/**
 * Upgrade-Faktoren: Maschinen starten bewusst langsam, jede Stufe bringt viel
 * (Abbaukraft ×2 je Stufe – Stufe 3 = 8-fach, Stufe 10 = 1024-fach).
 */
export const MINER_UPGRADE = 2;
export const SMELT_UPGRADE = 1.5;

export function machineStats(m) {
  const def = MACHINES[m.type];
  const lvl = m.level || 0;
  if (def.kind === 'smelter') return { def, cycle: def.cycle / Math.pow(SMELT_UPGRADE, lvl), demand: machineDemand(m), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  if (def.kind === 'generator') return { def, kw: def.power * Math.pow(1.4, lvl), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  if (def.kind === 'wallbox') return { def, kw: def.demand * Math.pow(1.4, lvl), demand: machineDemand(m), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  if (def.kind === 'pole') return { def, upgradeCost: 0 };
  if (def.kind === 'survey') return { def, demand: machineDemand(m), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  return {
    def,
    power: def.power * Math.pow(MINER_UPGRADE, lvl),
    tier: Math.min(def.maxTier, def.tier + Math.floor(lvl / 2)),
    upgradeCost: Math.round(def.upgradeBase * Math.pow(2.4, lvl)),
  };
}


/**
 * Eigener Speicher (seit 0.6.15): Abbaumaschinen und Schmelzofen brauchen keine Kisten mehr.
 * Die Ausbeute geht aufs wegführende Förderband (nach Band-Filter) oder in den eigenen Speicher.
 * Der Speicher wird separat ausgebaut: jede Stufe verdoppelt ihn.
 */
export const STORE_MAX = 5;
/** Hat die Maschine einen eigenen Speicher? (Abbaumaschinen und Schmelzofen) */
export const hasStore = (m) => {
  const k = MACHINES[m.type]?.kind;
  return !k || k === 'smelter';
};
/** Fassungsvermögen des Speichers (Items bzw. Barren) */
export const storeCap = (m) => (MACHINES[m.type]?.kind === 'smelter' ? 100 : 500) * Math.pow(2, m.store || 0);
/** Kosten der nächsten Speicher-Stufe */
export const storeUpgradeCost = (m) => Math.round((MACHINES[m.type]?.kind === 'smelter' ? 2000 : 1000) * Math.pow(3, m.store || 0));
/** Belegung des Speichers (Akkus im Ausgang zählen nicht mit) */
export function storeUsed(m) {
  let n = 0;
  for (const [k, v] of Object.entries(m.out || {})) if (k !== 'akku' && k !== 'akku_leer') n += v;
  return n;
}
/** Band-Filter einer Maschine: was aufs Förderband darf (Rest bleibt im Speicher) */
export const BELT_FILTERS = {
  all: 'Alles',
  ores: 'Nur Erze & Funde',
  metal: 'Nur Metallerze',
  fuel: 'Nur Kohle',
  valuable: 'Nur Wertvolles (ab 20 ¢)',
  none: 'Nichts (alles in den Speicher)',
};

/** Was eine Maschine samt Upgrades gekostet hat (für Erstattungen) */
export function machineSpent(m) {
  const def = MACHINES[m.type];
  let credits = def.cost.credits || 0;
  for (let l = 0; l < (m.level || 0); l++) credits += machineStats({ type: m.type, level: l }).upgradeCost;
  for (let l = 0; l < (m.store || 0); l++) credits += storeUpgradeCost({ type: m.type, store: l });
  const items = Object.fromEntries(Object.entries(def.cost).filter(([k]) => k !== 'credits'));
  return { credits, items };
}

/** Strombedarf einer Maschine (kW), steigt mit der Stufe */
export function machineDemand(m) {
  const def = MACHINES[m.type];
  if (!def?.demand) return 0;
  if (def.kind === 'wallbox') return def.demand * Math.pow(1.4, m.level || 0);
  return def.demand * (1 + 0.25 * (m.level || 0));
}

/**
 * Maschinen brauchen Strom: Tempo = Versorgungsgrad × (1 + GRID_BOOST).
 * Ohne Strom stehen sie, voll versorgt laufen sie mit 175 % des Grundtempos.
 */
export const GRID_BOOST = 0.75;
