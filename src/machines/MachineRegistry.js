/**
 * Maschinentypen.
 * size     = Grundfläche (size × size Blöcke), die Maschine baut darunter Schicht für Schicht ab
 * power    = Abbaukraft (HP/s) auf Stufe 0, wächst mit Upgrades
 * tier     = Härtestufe auf Stufe 0 (+1 alle 2 Upgrade-Stufen)
 * maxDepth = maximale Arbeitstiefe in Metern
 * cost     = Kaufpreis (Credits + Materialien aus dem gemeinsamen Lager)
 * available= bereits implementiert? (andere sind für spätere Phasen vorgesehen)
 */
export const MACHINES = {
  excavator: {
    key: 'excavator',
    name: 'Automatischer Bagger',
    desc: 'Gräbt eine 3×3-Fläche Schicht für Schicht ab (nur Erde, Sand, Lehm).',
    size: 3,
    power: 1.2,
    tier: 1,
    maxTier: 1,
    maxDepth: 60,
    cost: { credits: 400 },
    upgradeBase: 300,
    color: '#f2b134',
    demand: 3,
    available: true,
  },
  stonedrill: {
    key: 'stonedrill',
    name: 'Steinbohrer',
    desc: 'Bohrt einen 1×1-Schacht durch Gestein. Upgrades erhöhen Kraft und Härtestufe.',
    size: 1,
    power: 3,
    tier: 2,
    maxTier: 5,
    maxDepth: 1000,
    cost: { credits: 2500, copper: 15 },
    upgradeBase: 1500,
    color: '#e8622c',
    demand: 6,
    available: true,
  },
  oredrill: {
    key: 'oredrill',
    name: 'Erzbohrer',
    desc: 'Bohrt sich nach unten und holt im Umkreis von 3 m nur Erze & Funde heraus – taubes Gestein bleibt stehen.',
    size: 1,
    scan: 3,
    oresOnly: true,
    power: 5,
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
    desc: 'Schmilzt Erze mit Kohle aus dem gemeinsamen Lager zu Barren – die bringen rund 40 % mehr als Erz und Kohle einzeln.',
    size: 2,
    cycle: 8,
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
    desc: 'Verbrennt Kohle aus dem Lager (oder per Förderband) und speist 15 kW ins Netz. Maschinen brauchen Strom – voll versorgt arbeiten sie mit Höchsttempo.',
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
    desc: 'Liefert ohne Brennstoff 4 kW – genug für einen Bagger. Nur an der Oberfläche. Bei Wind, Regen und Gewitter dreht es schneller (bis +70 %).',
    size: 1,
    power: 4,
    fuelless: true,
    cost: { credits: 700, limestone: 10 },
    upgradeBase: 600,
    color: '#d9dde3',
    available: true,
  },
  bigdrill: {
    key: 'bigdrill',
    name: 'Großbohranlage',
    desc: 'Riesiger Bohrkopf: trägt eine 5×5-Fläche Schicht für Schicht bis zum Planetenkern ab. Braucht viel Strom für volle Leistung.',
    size: 5,
    power: 14,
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

export function machineStats(m) {
  const def = MACHINES[m.type];
  const lvl = m.level || 0;
  if (def.kind === 'smelter') return { def, cycle: def.cycle / Math.pow(1.35, lvl), demand: machineDemand(m), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  if (def.kind === 'generator') return { def, kw: def.power * Math.pow(1.4, lvl), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  return {
    def,
    power: def.power * Math.pow(1.6, lvl),
    tier: Math.min(def.maxTier, def.tier + Math.floor(lvl / 2)),
    upgradeCost: Math.round(def.upgradeBase * Math.pow(2.4, lvl)),
  };
}

import { bonus } from '../progression/Research.js';
import { windFactor } from '../world/WeatherState.js';

/** Strombedarf einer Maschine (kW), steigt mit der Stufe */
export function machineDemand(m) {
  const def = MACHINES[m.type];
  return def.demand ? def.demand * (1 + 0.25 * (m.level || 0)) : 0;
}

/**
 * Maschinen brauchen Strom: Tempo = Versorgungsgrad × (1 + GRID_BOOST).
 * Ohne Strom stehen sie, voll versorgt laufen sie mit 175 % des Grundtempos.
 */
export const GRID_BOOST = 0.75;

/**
 * Stromnetz aus den Maschinen berechnen (Host und Clients rechnen identisch,
 * weil Status & Stufe aller Maschinen synchronisiert sind).
 * @returns {{supply:number, demand:number, ratio:number, boost:number, generators:number}}
 */
export function gridInfo(machines) {
  let supply = 0,
    demand = 0,
    generators = 0;
  for (const m of machines.values()) {
    const def = MACHINES[m.type];
    if (!def) continue;
    if (def.kind === 'generator') {
      generators++;
      if (m.status === 'active') supply += def.power * Math.pow(1.4, m.level || 0) * (def.fuelless ? windFactor() : 1);
    } else if (m.status === 'active') demand += machineDemand(m);
  }
  supply *= 1 + bonus('grid');
  const ratio = demand ? Math.min(1, supply / demand) : supply ? 1 : 0;
  return { supply, demand, ratio, speed: ratio * (1 + GRID_BOOST), generators };
}
