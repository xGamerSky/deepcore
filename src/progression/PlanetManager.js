/**
 * Planeten (langfristige Progression).
 *
 * Jede Welt hat pro Planet ein eigenes Grundstück (Gelände, Maschinen, Kisten, Wegpunkte …).
 * Credits, Lager, Forschung und Statistiken gehören der ganzen Welt und reisen mit.
 * Die erste Reise zu einem Planeten kostet den Raketenbau (unlock), danach ist sie frei.
 *
 * layers  – Gesteinsschichten wie TERRA_LAYERS (Grundgestein, Beimischungen, Erze)
 * surface – Blöcke an der Oberfläche: top (oben), sub (darunter), patch (Flecken), pond (Teiche),
 *           lake: Flüssigkeit der unterirdischen Seen (1 Wasser, 2 Lava)
 * sky     – Farbton für Himmel & Nebel, weather – Niederschlag ('rain' | 'snow' | 'ash')
 */
import { TERRA_LAYERS, TERRA_LAYERS_LEGACY, CORE_DEPTH } from '../world/BlockRegistry.js';

// prettier-ignore
const IGNIS_TOP = [
  { from: 0, to: 12, name: 'Aschefelder', base: 'ash', alt: [['scoria', 0.3], ['obsidian', 0.08]], ores: [['sulfur', 0.78], ['coal', 0.8]] },
  { from: 12, to: 120, name: 'Schlackenkruste', base: 'scoria', alt: [['basalt', 0.25]], ores: [['sulfur', 0.79], ['iron', 0.79], ['copper', 0.8]] },
  { from: 120, to: 400, name: 'Glutgestein', base: 'magmarock', alt: [['obsidian', 0.15]], ores: [['ruby', 0.82], ['gold', 0.81]] },
  { from: 400, to: 1200, name: 'Basaltschlund', base: 'basalt', alt: [], ores: [['cobalt', 0.8], ['platinum', 0.81]] },
  { from: 1200, to: 2500, name: 'Abyssische Kruste', base: 'abyssite', alt: [], ores: [['uranium', 0.8], ['titanium', 0.81]] },
  { from: 2500, to: 3000, name: 'Xeno-Kern', base: 'xenostone', alt: [], ores: [['xenite', 0.8], ['corecrystal', 0.83]] },
];
// prettier-ignore
const GLACIUS_TOP = [
  { from: 0, to: 10, name: 'Schneedecke', base: 'snow', alt: [['ice', 0.35], ['gravel', 0.1]], ores: [['quartz', 0.8], ['frostcrystal', 0.86]] },
  { from: 10, to: 90, name: 'Packeis', base: 'ice', alt: [['permafrost', 0.3]], ores: [['frostcrystal', 0.8], ['tin', 0.8]] },
  { from: 90, to: 350, name: 'Permafrost', base: 'permafrost', alt: [], ores: [['lithium', 0.8], ['silver', 0.8]] },
  { from: 350, to: 1200, name: 'Gletschergrund', base: 'basalt', alt: [['ice', 0.1]], ores: [['sapphire', 0.82], ['platinum', 0.8]] },
  { from: 1200, to: 2500, name: 'Abyssische Kruste', base: 'abyssite', alt: [], ores: [['uranium', 0.81], ['rareearth', 0.8]] },
  { from: 2500, to: 3000, name: 'Xeno-Kern', base: 'xenostone', alt: [], ores: [['xenite', 0.8], ['corecrystal', 0.83]] },
];
// prettier-ignore
const NEXARIS_TOP = [
  { from: 0, to: 12, name: 'Xeno-Boden', base: 'xenosoil', alt: [['obsidian', 0.12]], ores: [['quartz', 0.8], ['nexium', 0.86]] },
  { from: 12, to: 300, name: 'Leerenstein', base: 'voidstone', alt: [], ores: [['nexium', 0.8], ['rareearth', 0.82]] },
  { from: 300, to: 1500, name: 'Plasmaschicht', base: 'abyssite', alt: [['voidstone', 0.2]], ores: [['plasmaore', 0.81], ['uranium', 0.81]] },
  { from: 1500, to: 3000, name: 'Xeno-Kern', base: 'xenostone', alt: [], ores: [['xenite', 0.79], ['corecrystal', 0.82]] },
];

const XENO_CORE = { from: 24000, to: 25000, name: 'Xeno-Kern', base: 'xenocore', alt: [], ores: [['xenite', 0.81], ['corecrystal', 0.84]] };

// Tiefe Schichten bis zum Kern bei 25.000 m (seit 0.10)
// prettier-ignore
const IGNIS_DEEP = [
  { from: 2500, to: 5500, name: 'Tuff & Feueropal', base: 'tuff', alt: [['scoria', 0.2]], ores: [['fireopal', 0.82], ['sulfur', 0.8]] },
  { from: 5500, to: 10000, name: 'Magmatit', base: 'magmatite', alt: [['obsidian', 0.15]], ores: [['chromite', 0.81], ['manganese', 0.81]] },
  { from: 10000, to: 17000, name: 'Glutmantel', base: 'embermantle', alt: [], ores: [['wolfram', 0.81], ['iridium', 0.84]], lava: 0.9 },
  { from: 17000, to: 24000, name: 'Schmelzzone', base: 'glowrock', alt: [['embermantle', 0.2]], ores: [['osmium', 0.83], ['ruby', 0.83]], lava: 0.8 },
];
// prettier-ignore
const GLACIUS_DEEP = [
  { from: 2500, to: 5500, name: 'Blaueis', base: 'blueice', alt: [['ice', 0.2]], ores: [['methane', 0.81], ['frostcrystal', 0.81]] },
  { from: 5500, to: 10000, name: 'Salzstock', base: 'saltrock', alt: [], ores: [['potash', 0.8], ['borax', 0.82]] },
  { from: 10000, to: 15000, name: 'Kryo-Schiefer', base: 'cryoslate', alt: [], ores: [['aquamarine', 0.82], ['sapphire', 0.83]] },
  { from: 15000, to: 19000, name: 'Unterirdischer Ozean', base: 'cryoslate', alt: [['blueice', 0.3]], ores: [['aquamarine', 0.84]], water: 0.68 },
  { from: 19000, to: 24000, name: 'Hochdruckeis', base: 'hpice', alt: [], ores: [['diamond', 0.83]] },
];
// prettier-ignore
const NEXARIS_DEEP = [
  { from: 1500, to: 5000, name: 'Leuchtkristall-Höhlen', base: 'lumenrock', alt: [['voidstone', 0.15]], ores: [['glowcrystal', 0.79], ['nexium', 0.82]] },
  { from: 5000, to: 10000, name: 'Myzelgestein', base: 'mycelrock', alt: [], ores: [['sporecap', 0.8], ['plasmaore', 0.82]] },
  { from: 10000, to: 17000, name: 'Resonanzstein', base: 'resonite', alt: [], ores: [['resocrystal', 0.82], ['meteoriron', 0.82]] },
  { from: 17000, to: 24000, name: 'Plasma-Adern', base: 'plasmarock', alt: [], ores: [['plasmavein', 0.81], ['osmium', 0.85]] },
];

/**
 * Neue Welten (meta.gen 4): obere Schichten bis zum alten Xeno-Kern, dann die tiefen Schichten, Kern bei 25.000 m.
 * Ältere Welten behalten alles bis 3.000 m (inkl. altem Xeno-Kern), darunter geht es mit den tiefen Schichten weiter.
 */
function withDepth(top, deep, hard) {
  const upper = top.slice(0, -1);
  // Härte zählt über die Planeten hinweg weiter: jede Schicht eine Stufe mehr als die davor
  [...upper, ...deep].forEach((l, i) => (l.hard = hard + i));
  top.at(-1).hard = deep[0].hard; // alter Xeno-Kern (nur ältere Welten)
  const core = { ...XENO_CORE, hard: hard + upper.length + deep.length };
  const legacy = [...top, { ...deep[0], from: top.at(-1).to }, ...deep.slice(1)];
  legacy[legacy.length - 1] = { ...legacy.at(-1), to: CORE_DEPTH };
  return { layers: [...upper, ...deep, core], legacyLayers: legacy, coreDepth: CORE_DEPTH };
}
const IGNIS = withDepth(IGNIS_TOP, IGNIS_DEEP, TERRA_LAYERS.at(-1).hard + 1);
const GLACIUS = withDepth(GLACIUS_TOP, GLACIUS_DEEP, IGNIS.layers.at(-1).hard + 1);
const NEXARIS = withDepth(NEXARIS_TOP, NEXARIS_DEEP, GLACIUS.layers.at(-1).hard + 1);

/** Vorago: die Ringe des Abgrunds, jeder mit eigenem Gestein. Der Schacht selbst steht in world/Abyss.js */
// prettier-ignore
const VORAGO_RINGS = [
  { from: 0, to: 16, name: 'Kragenboden', base: 'rimearth', alt: [['rimstone', 0.3]], ores: [['sunstone', 0.85]] },
  { from: 16, to: 900, name: 'Der Kragen', base: 'rimstone', alt: [], ores: [['sunstone', 0.8]] },
  { from: 900, to: 2600, name: 'Hängewald', base: 'rootrock', alt: [], ores: [['rootamber', 0.81], ['verdelite', 0.82]] },
  { from: 2600, to: 5000, name: 'Dunststufen', base: 'mistrock', alt: [], ores: [['mistpearl', 0.8], ['verdelite', 0.84]] },
  { from: 5000, to: 9000, name: 'Kelchgärten', base: 'cupstone', alt: [], ores: [['kunzite', 0.81], ['mistpearl', 0.84]] },
  { from: 9000, to: 14000, name: 'Stilles Wasser', base: 'stillrock', alt: [], ores: [['larimar', 0.81], ['kunzite', 0.84]] },
  { from: 14000, to: 19500, name: 'Glockengrund', base: 'bellrock', alt: [], ores: [['bellore', 0.8], ['larimar', 0.84]] },
  { from: 19500, to: 24000, name: 'Sternengrund', base: 'starrock', alt: [], ores: [['starshard', 0.81], ['nightopal', 0.82]] },
  XENO_CORE,
].map((l, i) => ({ ...l, hard: NEXARIS.layers.at(-1).hard + 1 + i }));
const VORAGO = { layers: VORAGO_RINGS, legacyLayers: VORAGO_RINGS, coreDepth: CORE_DEPTH };

export const PLANETS = [
  {
    key: 'terra',
    name: 'Terra',
    icon: '🌍',
    desc: 'Ausgangsplanet – Wälder, Wasser, normale Metalle und erste Technologien.',
    color: '#5fa84a',
    layers: TERRA_LAYERS,
    legacyLayers: TERRA_LAYERS_LEGACY,
    coreDepth: CORE_DEPTH,
    surface: { top: 'grass', sub: 'dirt', patch: 'sand', pond: 'water', lake: 1 },
    sky: [1, 1, 1],
    weather: 'rain',
  },
  {
    key: 'ignis',
    name: 'Ignis',
    icon: '🌋',
    desc: 'Vulkanplanet – Asche statt Gras, Lavateiche, Schwefel, Rubine und Kobalt.',
    color: '#ff6b35',
    ...IGNIS,
    surface: { top: 'ash', sub: 'ash', patch: 'scoria', pond: 'lava', lake: 2 },
    sky: [1.15, 0.62, 0.48],
    weather: 'ash',
    research: 'rocketry',
    unlock: { credits: 150000, iron_bar: 20, gold_bar: 5 },
  },
  {
    key: 'glacius',
    name: 'Glacius',
    icon: '❄',
    desc: 'Eisplanet – Schnee, Packeis, Frostkristalle, Lithium und Saphire.',
    color: '#8fd6ff',
    ...GLACIUS,
    surface: { top: 'snow', sub: 'ice', patch: 'ice', pond: 'ice', lake: 1 },
    sky: [0.88, 0.97, 1.08],
    weather: 'snow',
    needs: 'ignis',
    unlock: { credits: 600000, ruby: 10, platinum_bar: 10 },
  },
  {
    key: 'nexaris',
    name: 'Nexaris',
    icon: '🪐',
    desc: 'Fremde Welt – violetter Boden, Leerenstein, Nexium und Plasmakristalle.',
    color: '#b388ff',
    ...NEXARIS,
    surface: { top: 'xenosoil', sub: 'xenosoil', patch: 'voidstone', pond: 'water', lake: 1 },
    sky: [0.92, 0.62, 1.12],
    weather: 'rain',
    needs: 'glacius',
    unlock: { credits: 2500000, sapphire: 10, titanium_bar: 10, energyCores: 3 },
  },
  {
    key: 'vorago',
    name: 'Vorago',
    icon: '🕳',
    desc: 'Planet mit dem Abgrund – ein offener Schacht bis zum Kern, jeder Ring eine eigene Welt.',
    color: '#5fc8b0',
    ...VORAGO,
    surface: { top: 'rimmoss', sub: 'rimearth', patch: 'rimearth', pond: 'water', lake: 1 },
    sky: [0.94, 1.02, 0.98],
    weather: 'rain',
    needs: 'nexaris',
    unlock: { credits: 40000000, plasmavein: 20, resocrystal: 20, energyCores: 8 },
  },
];

export const PLANET_BY_KEY = Object.fromEntries(PLANETS.map((p) => [p.key, p]));
export const planetByKey = (k) => PLANET_BY_KEY[k] || PLANETS[0];

/**
 * Darf die Welt zu diesem Planeten reisen? -> null oder Grund.
 * Die Härte zählt nicht: Hinfliegen darf man auch, bevor die Bohrer das Gestein dort schaffen.
 */
export function travelBlocker(p, state) {
  const unlocked = state.planets?.unlocked || ['terra'];
  if (state.meta.planet === p.key) return 'Ihr seid bereits hier.';
  if (unlocked.includes(p.key)) return null;
  if (p.research && !state.research?.[p.research]) return 'Benötigt die Forschung „Raumfahrt“.';
  if (p.needs && !unlocked.includes(p.needs)) return `Erst ${planetByKey(p.needs).name} erreichen.`;
  return null;
}
