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
import { TERRA_LAYERS, CORE_DEPTH } from '../world/BlockRegistry.js';

// prettier-ignore
const IGNIS_LAYERS = [
  { from: 0, to: 12, name: 'Aschefelder', base: 'ash', alt: [['scoria', 0.3], ['obsidian', 0.08]], ores: [['sulfur', 0.78], ['coal', 0.8]] },
  { from: 12, to: 120, name: 'Schlackenkruste', base: 'scoria', alt: [['basalt', 0.25]], ores: [['sulfur', 0.79], ['iron', 0.79], ['copper', 0.8]] },
  { from: 120, to: 400, name: 'Glutgestein', base: 'magmarock', alt: [['obsidian', 0.15]], ores: [['ruby', 0.82], ['gold', 0.81]] },
  { from: 400, to: 1200, name: 'Basaltschlund', base: 'basalt', alt: [], ores: [['cobalt', 0.8], ['platinum', 0.81]] },
  { from: 1200, to: 2500, name: 'Abyssische Kruste', base: 'abyssite', alt: [], ores: [['uranium', 0.8], ['titanium', 0.81]] },
  { from: 2500, to: 3000, name: 'Xeno-Kern', base: 'xenostone', alt: [], ores: [['xenite', 0.8], ['corecrystal', 0.83]] },
];
// prettier-ignore
const GLACIUS_LAYERS = [
  { from: 0, to: 10, name: 'Schneedecke', base: 'snow', alt: [['ice', 0.35], ['gravel', 0.1]], ores: [['quartz', 0.8], ['frostcrystal', 0.86]] },
  { from: 10, to: 90, name: 'Packeis', base: 'ice', alt: [['permafrost', 0.3]], ores: [['frostcrystal', 0.8], ['tin', 0.8]] },
  { from: 90, to: 350, name: 'Permafrost', base: 'permafrost', alt: [], ores: [['lithium', 0.8], ['silver', 0.8]] },
  { from: 350, to: 1200, name: 'Gletschergrund', base: 'basalt', alt: [['ice', 0.1]], ores: [['sapphire', 0.82], ['platinum', 0.8]] },
  { from: 1200, to: 2500, name: 'Abyssische Kruste', base: 'abyssite', alt: [], ores: [['uranium', 0.81], ['rareearth', 0.8]] },
  { from: 2500, to: 3000, name: 'Xeno-Kern', base: 'xenostone', alt: [], ores: [['xenite', 0.8], ['corecrystal', 0.83]] },
];
// prettier-ignore
const NEXARIS_LAYERS = [
  { from: 0, to: 12, name: 'Xeno-Boden', base: 'xenosoil', alt: [['obsidian', 0.12]], ores: [['quartz', 0.8], ['nexium', 0.86]] },
  { from: 12, to: 300, name: 'Leerenstein', base: 'voidstone', alt: [], ores: [['nexium', 0.8], ['rareearth', 0.82]] },
  { from: 300, to: 1500, name: 'Plasmaschicht', base: 'abyssite', alt: [['voidstone', 0.2]], ores: [['plasmaore', 0.81], ['uranium', 0.81]] },
  { from: 1500, to: 3000, name: 'Xeno-Kern', base: 'xenostone', alt: [], ores: [['xenite', 0.79], ['corecrystal', 0.82]] },
];

export const PLANETS = [
  {
    key: 'terra',
    name: 'Terra',
    icon: '🌍',
    desc: 'Ausgangsplanet – Wälder, Wasser, normale Metalle und erste Technologien.',
    color: '#5fa84a',
    layers: TERRA_LAYERS,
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
    layers: IGNIS_LAYERS,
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
    layers: GLACIUS_LAYERS,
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
    layers: NEXARIS_LAYERS,
    surface: { top: 'xenosoil', sub: 'xenosoil', patch: 'voidstone', pond: 'water', lake: 1 },
    sky: [0.92, 0.62, 1.12],
    weather: 'rain',
    needs: 'glacius',
    unlock: { credits: 2500000, sapphire: 10, titanium_bar: 10, energyCores: 3 },
  },
];

export const PLANET_BY_KEY = Object.fromEntries(PLANETS.map((p) => [p.key, p]));
export const planetByKey = (k) => PLANET_BY_KEY[k] || PLANETS[0];

/** Darf die Welt zu diesem Planeten reisen? -> null oder Grund */
export function travelBlocker(p, state) {
  const unlocked = state.planets?.unlocked || ['terra'];
  if (state.meta.planet === p.key) return 'Ihr seid bereits hier.';
  if (unlocked.includes(p.key)) return null;
  if (p.research && !state.research?.[p.research]) return 'Benötigt die Forschung „Raumfahrt“.';
  if (p.needs && !unlocked.includes(p.needs)) return `Erst ${planetByKey(p.needs).name} erreichen.`;
  return null;
}
