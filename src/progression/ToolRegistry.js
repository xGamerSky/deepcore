/**
 * Werkzeuge (persönliche Ausrüstung) – Minecraft-Prinzip:
 *
 *  - SCHAUFEL     gräbt weiche Böden (Härte 1: Gras, Erde, Sand, Lehm, Feuerstein) schnell ab,
 *                 kann aber kein Gestein und keine Erze abbauen.
 *  - SPITZHACKE   nötig für Gestein & Erze. Die Ausbaustufe entscheidet, wie harte Erze gehen:
 *                 Holz -> Kalkstein/Kohle/Kupfer, Stein -> Eisen/Zinn, Eisen & Stahl -> Silber/Gold.
 *                 Weiche Böden gehen auch, aber langsam (wie in Minecraft).
 *  - AXT         fällt Bäume: Holz und Kakteen gehen schnell (ohne Axt nur 40 %), kein Gestein.
 *  - MASCHINENWERKZEUG  erst für die Tiefen, die nichts mehr mit Minecraft zu tun haben
 *                 (ab dem Basaltmantel, 600 m): Presslufthammer, Bohrer, Laser, Plasma.
 *                 Baut alles bis zu seiner Härtestufe ab.
 *
 * Jede Werkzeugart hat eigene Ausbaustufen; gekaufte Werkzeuge landen in der Schnellleiste.
 * hardness = maximale Härtestufe. Jede Schicht ist eine Stufe härter als die davor (TerrainGenerator.hardnessAt);
 *            jedes Werkzeug kostet nur Material aus Schichten, die man mit dem vorherigen erreicht.
 *            Über Härte 14 hinaus geht es mit Beschichtungen (Coatings.js).
 * power    = Abbaukraft (HP pro Sekunde), reach = Reichweite (m), area = 0: 1 Block, 1: 3×3, 2: 5×5
 * cost     = Credits + Materialien aus dem gemeinsamen Lager
 */
import { sanitizeSkip } from '../player/PickupFilter.js';
import { COAT_BASE, coatHard, coatingFor } from './Coatings.js';

export const TOOL_KINDS = {
  shovel: { key: 'shovel', name: 'Schaufel', slot: 1, desc: 'Gräbt weiche Böden schnell ab (Gras, Erde, Sand, Lehm, Feuerstein). Kein Gestein, keine Erze.' },
  pickaxe: { key: 'pickaxe', name: 'Spitzhacke', slot: 2, desc: 'Für Gestein und Erze. Je besser das Material, desto härtere Erze. Weiche Böden gehen nur langsam.' },
  axe: { key: 'axe', name: 'Axt', slot: 4, desc: 'Fällt Bäume: Holz und Kakteen gehen schnell. Weiche Böden nur langsam, kein Gestein.' },
  power: { key: 'power', name: 'Maschinenwerkzeug', slot: 3, desc: 'Für die tiefen, fremdartigen Schichten ab 600 m. Baut alles bis zur eigenen Härtestufe ab.' },
};
export const KIND_ORDER = ['shovel', 'pickaxe', 'axe', 'power'];

/** Faktor, wenn eine Spitzhacke weichen Boden abbaut (wie in Minecraft deutlich langsamer) */
export const PICK_ON_SOIL = 0.35;
/** Faktor für Holz ohne Axt */
export const WOOD_NO_AXE = 0.4;

const T = (kind, level, key, name, hardness, power, reach, area, cost, color, extra = {}) => ({ kind, level, key, name, hardness, power, reach, area, cost, color, ...extra });

export const TOOLS = [
  // Schaufeln: nur weiche Böden (Holz bis Härte 1, ab Stein auch Lehm), jede Stufe schneller
  T('shovel', 1, 'wood_shovel', 'Holzschaufel', 1, 0.9, 4.2, 0, { credits: 0 }, '#a0703c', { mat: 'wood' }),
  T('shovel', 2, 'stone_shovel', 'Steinschaufel', 2, 1.5, 4.3, 0, { credits: 40, limestone: 10 }, '#8e9196', { mat: 'stone' }),
  T('shovel', 3, 'iron_shovel', 'Eisenschaufel', 2, 2.4, 4.5, 0, { credits: 600, iron: 10 }, '#d6dbe0', { mat: 'iron' }),
  T('shovel', 4, 'steel_shovel', 'Stahlschaufel', 2, 3.6, 4.8, 0, { credits: 5000, iron: 20, coal: 20 }, '#7f9bb3', { mat: 'steel' }),

  // Spitzhacken: Material bestimmt die Härte
  T('pickaxe', 1, 'wood_pickaxe', 'Holzspitzhacke', 3, 1.2, 4.2, 0, { credits: 30 }, '#a0703c', { mat: 'wood' }),
  T('pickaxe', 2, 'stone_pickaxe', 'Steinspitzhacke', 4, 2.4, 4.3, 0, { credits: 150, limestone: 20 }, '#8e9196', { mat: 'stone' }),
  T('pickaxe', 3, 'iron_pickaxe', 'Eisenspitzhacke', 5, 4.5, 4.5, 0, { credits: 1500, iron: 20 }, '#d6dbe0', { mat: 'iron' }),
  T('pickaxe', 4, 'steel_pickaxe', 'Stahlspitzhacke', 5, 7.5, 4.8, 0, { credits: 10000, iron: 40, coal: 30 }, '#7f9bb3', { mat: 'steel' }),

  // Maschinenwerkzeuge: erst für die nicht-Minecraft-Schichten
  T('power', 1, 'jackhammer', 'Presslufthammer', 6, 12, 5, 0, { credits: 60000, silver: 30, gold: 10 }, '#f2b134', { energy: 2 }),
  T('power', 2, 'motordrill', 'Motorbohrer', 7, 25, 5.5, 0, { credits: 300000, platinum: 30 }, '#e8622c', { energy: 5 }),
  T('power', 3, 'industrialdrill', 'Industrieller Bohrer', 8, 50, 6, 1, { credits: 1500000, titanium: 30, rareearth: 10 }, '#ffcf33', { energy: 12 }),
  T('power', 4, 'laserdrill', 'Laserbohrer', 8, 110, 8, 1, { credits: 6000000, uranium: 15, rareearth: 25 }, '#ff3b6b', { energy: 30 }),
  T('power', 5, 'plasmadrill', 'Plasmabohrer', 8, 240, 9, 2, { credits: 18000000, wolfram: 25, graphite: 25, energyCores: 5 }, '#7c4dff', { energy: 80 }),

  // Äxte (seit 0.6): für Holz – hinten angehängt, damit die Netzwerk-Nummern der anderen Werkzeuge bleiben
  T('axe', 1, 'wood_axe', 'Holzaxt', 1, 1.6, 4.2, 0, { credits: 25 }, '#a0703c', { mat: 'wood' }),
  T('axe', 2, 'stone_axe', 'Steinaxt', 1, 2.8, 4.3, 0, { credits: 120, limestone: 15 }, '#8e9196', { mat: 'stone' }),
  T('axe', 3, 'iron_axe', 'Eisenaxt', 1, 4.5, 4.5, 0, { credits: 1200, iron: 15 }, '#d6dbe0', { mat: 'iron' }),
  T('axe', 4, 'steel_axe', 'Stahlaxt', 1, 7, 4.8, 0, { credits: 8000, iron: 30, coal: 25 }, '#7f9bb3', { mat: 'steel' }),

  // Tiefe Schichten (seit 0.10) – immer am Ende anhängen, die Reihenfolge ergibt die Netzwerk-Nummer.
  T('power', 6, 'wolframdrill', 'Wolframkarbid-Bohrer', 9, 420, 9.5, 2, { credits: 25e6, carbide_bar: 15, graphite: 10 }, '#5d6b7a', { energy: 120 }),
  T('power', 7, 'tantaldrill', 'Tantal-Schlagbohrer', 10, 750, 10, 2, { credits: 45e6, tantalum: 30, emerald: 10 }, '#6f8fb0', { energy: 170 }),
  T('power', 8, 'molydrill', 'Molybdän-Kernbohrer', 11, 1300, 10, 2, { credits: 80e6, nimo_bar: 20, molybdenum: 10 }, '#9fb2c8', { energy: 240 }),
  T('power', 9, 'diamonddrill', 'Diamantbohrkrone', 12, 2200, 10.5, 2, { credits: 140e6, diamond: 25 }, '#e8f8ff', { energy: 330 }),
  T('power', 10, 'thermodrill', 'Chrom-Thermobohrer', 13, 3600, 11, 2, { credits: 250e6, chromsteel_bar: 20, peridot: 15 }, '#ff7a3a', { energy: 450 }),
  T('power', 11, 'fusiondrill', 'Rutil-Fusionsbohrer', 14, 6000, 11, 2, { credits: 450e6, rutile: 25, garnet: 25, chromsteel_bar: 20, energyCores: 10 }, '#ffd54a', { energy: 600 }),
];
TOOLS.forEach((t, i) => (t.code = i + 1)); // kompakte Nummer fürs Netzwerk

export const TOOL_BY_KEY = Object.fromEntries(TOOLS.map((t) => [t.key, t]));
export const toolsOfKind = (kind) => TOOLS.filter((t) => t.kind === kind);
export const toolFor = (kind, level) => TOOLS.find((t) => t.kind === kind && t.level === level) || null;
export const toolByCode = (code) => TOOLS[(code | 0) - 1] || TOOLS[0];
/** Bloße Hand (Block in der Hand statt Werkzeug): langsam, nur weiche Blöcke und Holz, ohne Upgrades */
export const HAND = T('hand', 0, 'hand', 'Hand', 1, 0.5, 4, 0, {}, '#d9a679');

export const maxLevel = (kind) => toolsOfKind(kind).length;

/** Schwächstes Werkzeug, das einen Block abbauen kann (für Hinweise) */
export function weakestToolFor(block, tier = block.tier) {
  if (block.type === 'wood' || block.type === 'plant') return TOOL_BY_KEY.wood_axe;
  if (tier <= 1) return TOOLS[0];
  const coat = coatingFor(tier);
  if (coat) return { kind: 'power', key: 'coating', name: `Beschichtung „${coat.name}“` };
  return TOOLS.find((t) => t.kind !== 'shovel' && t.kind !== 'axe' && t.hardness >= tier) || null;
}

/** Letzter Bohrer: nur er trägt Beschichtungen */
export const COATED_TOOL = 'fusiondrill';
/** Härte eines Werkzeugs einschließlich der Beschichtungen dieser Welt */
export const toolHardness = (tool) => (tool.key === COATED_TOOL ? Math.max(tool.hardness, coatHard()) : tool.hardness);

/**
 * Kann dieses Werkzeug den Block abbauen? tier = Härte an seinem Ort (gen.hardnessAt)
 * @returns {{ok:boolean, factor:number, why?:string}}
 */
/** Abenteuermodus: keine Bohrer, die Werkzeuge wachsen mit dem Helden */
export const heroTools = { on: false };

export function mineCheck(tool, block, tier = block?.tier) {
  if (!block || block.unbreakable) return { ok: false, factor: 0, why: block ? `${block.name} ist unzerstörbar.` : '' };
  if (!tool) return { ok: false, factor: 0, why: 'Kein Werkzeug ausgewählt.' };
  if (heroTools.on && tier > tool.hardness && tool.kind === 'pickaxe') return { ok: false, factor: 0, why: `${block.name} ist zu hart – mit deinem Level werden auch deine Werkzeuge besser.` };
  const digsClay = tool.kind === 'shovel' && block.type === 'soil' && tier <= tool.hardness;
  if (!digsClay && (tool.kind === 'shovel' || tool.kind === 'axe' || tool.kind === 'hand') && tier > 1) {
    const need = weakestToolFor(block, tier);
    if (tool.kind === 'hand') return { ok: false, factor: 0, why: `${block.name} geht nicht mit der Hand – nimm ein Werkzeug.` };
    return { ok: false, factor: 0, why: `${block.name} braucht eine ${need?.kind === 'power' ? need.name : 'Spitzhacke'} – ${tool.kind === 'axe' ? 'Axt' : 'Schaufel'} geht nicht.` };
  }
  if (tier > toolHardness(tool)) {
    const need = weakestToolFor(block, tier);
    return { ok: false, factor: 0, why: `${block.name} braucht mindestens: ${need ? need.name : '?'}.` };
  }
  // Holz & Kakteen: ohne Axt nur langsam; Laub geht mit allem schnell
  if (block.type === 'wood' || block.type === 'plant') return { ok: true, factor: tool.kind === 'power' || tool.kind === 'axe' ? 1 : WOOD_NO_AXE };
  if (block.type === 'leaves') return { ok: true, factor: 1 };
  const factor = (tool.kind === 'pickaxe' || tool.kind === 'axe') && tier <= 1 ? PICK_ON_SOIL : 1;
  return { ok: true, factor };
}

/**
 * Ausrüstung eines Spielers vereinheitlichen (auch alte Spielstände mit "toolTier").
 * loadout = { tools: {shovel, pickaxe, power}, active: 'shovel'|'pickaxe'|'power', upgrades }
 */
export function normalizeLoadout(src = {}) {
  let tools = src.tools && typeof src.tools === 'object' ? { ...src.tools } : null;
  if (!tools) {
    // Umstellung vom alten System (eine Werkzeugstufe 1–8)
    const old = Math.max(1, Math.min(8, src.toolTier | 0 || 1));
    tools = {
      shovel: old >= 2 ? 3 : 1,
      pickaxe: old >= 5 ? 4 : old >= 2 ? old - 1 : 0,
      power: old >= 5 ? old - 4 : 0,
    };
  }
  for (const k of KIND_ORDER) tools[k] = Math.max(k === 'shovel' ? 1 : 0, Math.min(maxLevel(k), tools[k] | 0));
  let active = src.active === 'hand' || KIND_ORDER.includes(src.active) ? src.active : 'shovel';
  if (active !== 'hand' && !tools[active]) active = 'shovel';
  const areaSel = Number.isInteger(src.areaSel) && src.areaSel >= 0 && src.areaSel <= 9 ? src.areaSel : null;
  return { tools, active, upgrades: { ...(src.upgrades || {}) }, areaSel, skip: sanitizeSkip(src.skip) };
}

/** Aktives Werkzeug einer Ausrüstung */
export function activeTool(loadout) {
  const tools = loadout.tools || normalizeLoadout(loadout).tools;
  // Spielerstand: Block in der Hand = kein Werkzeug (nicht mit dem zuletzt benutzten weitergraben)
  const kind = loadout.activeItem === 'block' ? 'hand' : loadout.active || loadout.activeTool || 'shovel';
  if (kind === 'hand') return HAND;
  return toolFor(kind, tools[kind]) || TOOLS[0];
}
