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
    available: true,
  },
  oredrill: { key: 'oredrill', name: 'Erzbohrer', desc: 'Fördert gezielt Erzadern (Phase 5).', size: 1, cost: { credits: 25000 }, available: false },
  conveyor: { key: 'conveyor', name: 'Förderband', desc: 'Transportiert Ressourcen (Phase 5).', size: 1, cost: { credits: 200 }, available: false },
  sorter: { key: 'sorter', name: 'Erzsortierer', desc: 'Trennt Materialien (Phase 5).', size: 1, cost: { credits: 8000 }, available: false },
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
    available: true,
  },
  generator: { key: 'generator', name: 'Generator', desc: 'Versorgt Maschinen mit Strom (Phase 7).', size: 2, cost: { credits: 10000 }, available: false },
  bigdrill: { key: 'bigdrill', name: 'Großbohranlage', desc: 'Baut 5×5-Bereiche automatisch ab (Phase 7).', size: 5, cost: { credits: 500000 }, available: false },
};

export function machineStats(m) {
  const def = MACHINES[m.type];
  const lvl = m.level || 0;
  if (def.kind === 'smelter') return { def, cycle: def.cycle / Math.pow(1.35, lvl), upgradeCost: Math.round(def.upgradeBase * Math.pow(2.2, lvl)) };
  return {
    def,
    power: def.power * Math.pow(1.6, lvl),
    tier: Math.min(def.maxTier, def.tier + Math.floor(lvl / 2)),
    upgradeCost: Math.round(def.upgradeBase * Math.pow(2.4, lvl)),
  };
}
