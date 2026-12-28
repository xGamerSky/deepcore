import { COAT_BASE, MAX_HARD, coatHard, coatPower, coatingFor } from '../progression/Coatings.js';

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
    desc: 'Gräbt eine 3×3-Fläche Schicht für Schicht ab. Startet in Erde, Lehm und Kalkstein – Upgrades durchbrechen härtere Gesteinsschichten (+1 Härtestufe je 2 Stufen, bis Basalt).',
    size: 3,
    power: 0.1,
    tier: 2,
    maxTier: 6,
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
    retiredNote: 'Der Automatische Bagger übernimmt – seine Upgrades durchbrechen härteres Gestein.',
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
    tier: 4,
    maxTier: 7,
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
  sawmill: {
    key: 'sawmill',
    kind: 'smelter',
    recipes: 'saw',
    name: 'Kreissäge',
    desc: 'Sägt Holzstämme zu Brettern; aus Brettern werden Holztreppen und Türen. Läuft mit Strom – Stämme oder Bretter in die Slots füllen (oder per Förderband).',
    size: 2,
    cycle: 12,
    cost: { credits: 4000, iron_bar: 5 },
    upgradeBase: 2500,
    color: '#c08a4e',
    demand: 5,
    available: true,
  },
  stonemason: {
    key: 'stonemason',
    kind: 'smelter',
    recipes: 'mason',
    name: 'Steinmetz',
    desc: 'Schneidet Gestein, Kalkstein und Granit zu Ziegeln in ihrer Farbe; aus Steinziegeln werden Steintreppen. Läuft mit Strom – Steine in die Slots füllen (oder per Förderband).',
    size: 2,
    cycle: 10,
    cost: { credits: 2000, limestone: 20 },
    upgradeBase: 1500,
    color: '#a9a294',
    demand: 4,
    available: true,
  },
  refinery: {
    key: 'refinery',
    kind: 'smelter',
    recipes: 'fuel',
    name: 'Treibstoff-Raffinerie',
    desc: 'Verflüssigt Kohle zu Raketentreibstoff (4 Kohle → 1 Treibstoff). Läuft mit Strom. Eine volle Tankfüllung der Rakete reicht für Hin- und Rückflug.',
    size: 3,
    cycle: 15,
    cost: { credits: 30000, iron_bar: 15, copper_bar: 10 },
    upgradeBase: 8000,
    color: '#f2b134',
    demand: 10,
    available: true,
  },
  launchpad: {
    key: 'launchpad',
    kind: 'rocket',
    pad: 'launch',
    name: 'Startrampe',
    desc: 'Startturm mit Gerüst für eine Rakete. Die Rakete baut ihr hier in drei Etappen (Triebwerk, Tank, Kapsel), tankt sie mit Raketentreibstoff und steigt ein – bis zu sechs Spieler fliegen mit. Mehrere Startrampen = mehrere Raketen.',
    size: 5,
    cost: { credits: 50000, iron_bar: 20, stonebrick: 20 },
    upgradeBase: 0,
    color: '#f2b134',
    available: true,
  },
  landingpad: {
    key: 'landingpad',
    kind: 'rocket',
    pad: 'landing',
    name: 'Landeplatz',
    desc: 'Plattform, auf der ankommende Raketen landen. Fehlt auf dem Zielplanet ein freier Landeplatz, baut die Raketen-Crew bei der Ankunft automatisch einen neben der Basis.',
    size: 5,
    cost: { credits: 15000, stonebrick: 30, iron_bar: 5 },
    upgradeBase: 0,
    color: '#5b6470',
    available: true,
  },
  alloyworks: {
    key: 'alloyworks',
    kind: 'smelter',
    recipes: 'alloy',
    name: 'Legierungsofen',
    desc: 'Hochofen-Turm für die Metalle der Tiefe: schmilzt mit Strom statt Kohle Wolfram, Nickel, Molybdän, Chrom, Iridium und Osmium zu Legierungsbarren – die braucht ihr für die Bohrer, Bohrköpfe und Kühlanzüge der tiefen Schichten.',
    size: 3,
    cycle: 40,
    cost: { credits: 1.5e6, iron_bar: 40, titanium_bar: 10 },
    upgradeBase: 250000,
    color: '#d0632c',
    demand: 30,
    minCore: 5000,
    available: true,
  },
  assembler: {
    key: 'assembler',
    kind: 'smelter',
    recipes: 'assembly',
    name: 'Montagewerk',
    desc: 'Baut aus Barren Zahnräder, Kabel und Platinen für die großen Maschinen – dazu Rohre, schnelle Förderbänder, Metallzäune und Fenster. Läuft mit Strom, Barren in die Slots füllen (oder per Förderband).',
    size: 3,
    cycle: 14,
    cost: { credits: 12000, iron_bar: 15, copper_bar: 10 },
    upgradeBase: 7000,
    color: '#4f86c6',
    demand: 12,
    available: true,
  },
  terminal: {
    key: 'terminal',
    kind: 'terminal',
    name: 'Verkaufsterminal',
    desc: 'Verkauft sofort alles, was per Förderband ankommt – zum normalen Preis, die Credits gehen in die gemeinsame Kasse. Braucht Strom.',
    size: 2,
    cost: { credits: 40000, cog: 10, cable: 10, circuit: 2 },
    upgradeBase: 0,
    color: '#3dbb6a',
    demand: 2,
    available: true,
  },
  pump: {
    key: 'pump',
    kind: 'pump',
    name: 'Pumpe',
    desc: 'Fördert Wasser (40 l/s) oder Lava (12 l/s) aus einem See in der Nähe in die Rohre: höchstens 3 Blöcke daneben und 5 Blöcke darunter. Der See wird dabei nicht leer.',
    size: 1,
    cost: { credits: 5000, iron_bar: 5, cog: 4 },
    upgradeBase: 3000,
    color: '#43b9e8',
    demand: 3,
    available: true,
  },
  tank: {
    key: 'tank',
    kind: 'tank',
    name: 'Tank',
    desc: 'Speichert 20.000 Liter Wasser oder Lava aus den Rohren und gibt sie wieder ab, wenn die Pumpen nicht reichen. Braucht keinen Strom.',
    size: 2,
    capacity: 20000,
    cost: { credits: 6000, iron_bar: 12 },
    upgradeBase: 4000,
    color: '#69747a',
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
  lavaplant: {
    key: 'lavaplant',
    kind: 'generator',
    name: 'Lava-Kraftwerk',
    desc: 'Macht aus Lava 120 kW Strom. Braucht 4 l/s Lava aus einem Rohr – eine Pumpe am Lavasee versorgt drei Kraftwerke. Nur an der Oberfläche, am besten auf Ignis.',
    size: 3,
    power: 120,
    lava: 4, // Liter pro Sekunde
    cost: { credits: 350000, titanium_bar: 15, cog: 20, cable: 20, circuit: 4 },
    upgradeBase: 90000,
    color: '#e0561e',
    available: true,
  },
  reactor: {
    key: 'reactor',
    kind: 'generator',
    name: 'Uranreaktor',
    desc: 'Liefert 500 kW aus Uranerz: ein Stück reicht 3 Minuten, bis zu 50 passen hinein (von Hand oder per Förderband). Nur an der Oberfläche.',
    size: 4,
    power: 500,
    fuel: 'uranium',
    burn: 180,
    cost: { credits: 4e6, titanium_bar: 40, carbide_bar: 10, circuit: 20, cable: 40 },
    upgradeBase: 900000,
    color: '#5ac46a',
    available: true,
  },
  windmill: {
    key: 'windmill',
    kind: 'generator',
    name: 'Windrad',
    desc: 'Liefert ohne Brennstoff 4 kW bei 6 m/s Wind – genug für einen Bagger in Kabel-Reichweite. Nur an der Oberfläche. Bei Sturm bis doppelt so viel, bei Windstille steht es still.',
    size: 1,
    power: 4,
    fuelless: true,
    cost: { credits: 700, limestone: 10 },
    upgradeBase: 600,
    color: '#d9dde3',
    available: true,
  },
  solar: {
    key: 'solar',
    kind: 'generator',
    name: 'Solaranlage',
    desc: 'Liefert ohne Brennstoff 6 kW bei voller Sonne. Nur tagsüber und an der Oberfläche; Wolken, Regen und Nebel mindern die Leistung. Ein Batteriespeicher hebt den Strom für die Nacht auf.',
    size: 2,
    power: 6,
    fuelless: true,
    sun: true,
    cost: { credits: 1800, quartz: 15, copper: 10 },
    upgradeBase: 900,
    color: '#2b4f8a',
    available: true,
  },
  gridbattery: {
    key: 'gridbattery',
    kind: 'battery',
    name: 'Batteriespeicher',
    desc: 'Speichert Überschuss aus dem Stromnetz und gibt ihn ab, wenn Wind und Sonne nicht reichen – nachts, bei Flaute oder Bewölkung. Lädt und entlädt mit bis zu 8 kW, fasst 30 MJ. Nur an der Oberfläche.',
    size: 1,
    capacity: 30000, // kJ (= kW × s)
    rate: 8, // kW
    cost: { credits: 4000, copper: 25, tin: 10 },
    upgradeBase: 1500,
    color: '#3dbb6a',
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
  lamppost: {
    key: 'lamppost',
    kind: 'lamp',
    name: 'Laterne',
    desc: 'Helles, warmes Licht für Wege und Höfe. Braucht nur 0,2 kW, unter Tage läuft sie mit einem Akku. Schalten mit [E] oder per Lichtschalter.',
    size: 1,
    light: 20,
    cost: { credits: 300, cable: 1 },
    upgradeBase: 0,
    color: '#ffd98a',
    demand: 0.2,
    available: true,
  },
  floodlight: {
    key: 'floodlight',
    kind: 'lamp',
    name: 'Flutlicht',
    desc: 'Vier starke Scheinwerfer auf einem Mast, leuchten weit über den ganzen Platz. Schalten mit [E] oder per Lichtschalter.',
    size: 1,
    light: 38,
    cost: { credits: 2500, cable: 4, glass: 4, iron_bar: 2 },
    upgradeBase: 0,
    color: '#f2f5f8',
    demand: 1,
    available: true,
  },
  switch: {
    key: 'switch',
    kind: 'switch',
    name: 'Lichtschalter',
    desc: 'Schaltet mit [E] alle Lampen im Umkreis von 24 m gemeinsam an oder aus. Braucht keinen Strom.',
    size: 1,
    cost: { credits: 200, cable: 1 },
    upgradeBase: 0,
    color: '#c9ccd2',
    available: true,
  },
  teleporter: {
    key: 'teleporter',
    kind: 'teleporter',
    name: 'Teleporter',
    desc: 'Bringt dich sofort zu einem anderen Teleporter auf demselben Planeten, zum Beispiel von der Basis in die Mine. Beide brauchen Strom: Netz an der Oberfläche, Akku unter Tage. Jeder Sprung kostet dort 400 kJ aus dem Akku.',
    size: 2,
    cost: { credits: 250000, titanium_bar: 10, circuit: 8, cable: 20 },
    upgradeBase: 0,
    color: '#8a5cf0',
    demand: 1,
    available: true,
  },
  survey: {
    key: 'survey',
    kind: 'survey',
    name: 'Vermessungsturm',
    desc: 'Aus dem Spiel genommen – die ganze Welt ist frei (vorhandene werden erstattet).',
    retired: true,
    retiredNote: 'Grenzen gibt es nicht mehr – ihr könnt überall abbauen und bauen.',
    size: 2,
    cost: { credits: 900, limestone: 10 },
    upgradeBase: 2500,
    color: '#e84d3d',
    demand: 4,
    available: false,
  },
  bigdrill: {
    key: 'bigdrill',
    name: 'Großbohranlage',
    desc: 'Riesiger Bohrkopf: trägt eine 5×5-Fläche Schicht für Schicht bis zum Planetenkern ab. Braucht viel Strom für volle Leistung. Ab Stufe 6 lassen sich Bohrköpfe aus den Erzen der Tiefe einbauen (Härte bis 15), danach helfen Beschichtungen.',
    size: 5,
    power: 1.2,
    tier: 5,
    maxTier: 8,
    heads: true,
    maxDepth: 25000,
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

/**
 * Bohrköpfe der Großbohranlage: Jeder Kopf hebt die Härtestufe um 1 über Stufe 8
 * hinaus (bis 15) und beschleunigt das Bohren um ×1,6. Kopf n braucht Kopf n−1
 * und die Maschine auf Stufe 6 (Härte 8).
 */
export const DRILL_HEADS = [
  { name: 'Wolframkarbid-Bohrkopf', cost: { credits: 4e6, carbide_bar: 20 } },
  { name: 'Tantal-Bohrkopf', cost: { credits: 9e6, tantalum: 40, emerald: 15 } },
  { name: 'Molybdän-Bohrkopf', cost: { credits: 18e6, nimo_bar: 25 } },
  { name: 'Diamant-Bohrkopf', cost: { credits: 35e6, diamond: 30 } },
  { name: 'Chrom-Bohrkopf', cost: { credits: 70e6, chromsteel_bar: 25, peridot: 20 } },
  { name: 'Rutil-Bohrkopf', cost: { credits: 140e6, rutile: 35, garnet: 35 } },
  { name: 'Osmium-Bohrkopf', cost: { credits: 280e6, superalloy_bar: 25 } },
];
export const HEAD_POWER = 1.6;
/** Mindestkraft (HP/s) beschichteter Maschinen: so taugen auch Bagger und Erzbohrer auf anderen Planeten */
export const COATED_POWER = 3000;
/** Stufe, ab der Bohrköpfe eingebaut werden können */
export const HEAD_MIN_LEVEL = 6;
/** Höchste Härte aus eigener Kraft (mit allen Bohrköpfen, ohne Beschichtungen) */
export const reachTier = (def) => (def.heads ? def.maxTier + DRILL_HEADS.length : def.maxTier);
/** Kann die Maschine diese Härte je schaffen? Ab Härte 16 (andere Planeten) mit Vollausbau und Beschichtungen */
export const canReach = (def, tier) => tier <= reachTier(def) || (tier > COAT_BASE + 1 && tier <= MAX_HARD);

/** Warum eine Maschine an einem zu harten Block wartet */
export function hardReason(m, def, b, tier) {
  const what = `${b.name} zu hart (Stufe ${tier})`;
  if (tier <= def.maxTier) return `${what} – Upgrade auf Stufe ${(tier - def.tier) * 2} nötig`;
  if (tier <= reachTier(def)) return `${what} – ${DRILL_HEADS[tier - def.maxTier - 1].name} nötig${(m.level || 0) < HEAD_MIN_LEVEL ? ` (ab Maschinenstufe ${HEAD_MIN_LEVEL})` : ''}`;
  if (!canReach(def, tier)) return `${what} – für diese Maschine zu hart`;
  return tier > coatHard() ? `${what} – Beschichtung „${coatingFor(tier).name}“ nötig` : `${what} – erst Maschine voll ausbauen`;
}

export function machineStats(m) {
  const def = MACHINES[m.type];
  const lvl = m.level || 0;
  if (def.kind === 'smelter') return { def, cycle: def.cycle / Math.pow(SMELT_UPGRADE, lvl), demand: machineDemand(m), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  if (def.kind === 'generator') return { def, kw: def.power * Math.pow(1.4, lvl), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  if (def.kind === 'wallbox') return { def, kw: def.demand * Math.pow(1.4, lvl), demand: machineDemand(m), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  if (!def.upgradeBase) return { def, demand: machineDemand(m), upgradeCost: 0 };
  if (def.kind === 'pump' || def.kind === 'tank') return { def, demand: machineDemand(m), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  if (def.kind === 'battery') return { def, kw: batteryKw(m), cap: batteryCap(m), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  if (def.kind === 'survey') return { def, demand: machineDemand(m), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  const head = def.heads && lvl >= HEAD_MIN_LEVEL ? Math.min(DRILL_HEADS.length, m.head || 0) : 0;
  const own = Math.min(def.maxTier, def.tier + Math.floor(lvl / 2)) + head;
  const base = def.power * Math.pow(MINER_UPGRADE, lvl) * Math.pow(HEAD_POWER, head);
  // Voll ausgebaute Abbaumaschinen profitieren von den Beschichtungen der Welt (ab der zweiten: Härte 16)
  const coated = own >= reachTier(def) && coatHard() > COAT_BASE + 1;
  return {
    def,
    head,
    coated,
    power: coated ? Math.max(COATED_POWER, base) * coatPower() : base,
    tier: coated ? coatHard() : own,
    upgradeCost: Math.round(def.upgradeBase * Math.pow(2.4, lvl)),
  };
}

/**
 * Bringt ein weiteres Upgrade noch etwas? Beschichtete Bagger und Erzbohrer haben schon die Mindestkraft
 * (COATED_POWER). Aus eigener Kraft kämen sie auch auf Stufe 10 nicht darüber.
 */
export function upgradeHelps(m) {
  const now = machineStats(m);
  if (now.power === undefined) return true;
  const top = machineStats({ ...m, level: 10 });
  return top.power > now.power || top.tier > now.tier;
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

/** Tank: Fassungsvermögen in Litern, je Stufe ×1,5 */
export const tankCap = (m) => (MACHINES[m.type]?.capacity || 0) * Math.pow(1.5, m.level || 0);
/** Maschinen ohne Ausbaustufen (Strommast, Rakete, Lampen, Terminal …) */
export const upgradable = (m) => MACHINES[m.type]?.upgradeBase > 0;

/** Batteriespeicher: Kapazität (kJ) und Lade-/Entladeleistung (kW), je Stufe ×1,5 bzw. ×1,4 */
export const batteryCap = (m) => (MACHINES[m.type]?.capacity || 0) * Math.pow(1.5, m.level || 0);
export const batteryKw = (m) => (MACHINES[m.type]?.rate || 0) * Math.pow(1.4, m.level || 0);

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
