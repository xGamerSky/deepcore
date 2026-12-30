/**
 * Shop: Werkzeuge, Ausrüstung, Upgrades, Maschinen-Bausätze und Forschung.
 * Gekauft wird mit gemeinsamen Credits (+ Materialien aus dem gemeinsamen Lager, Lücken aus dem Rucksack).
 * Werkzeuge und Upgrades gehören danach dem kaufenden Spieler.
 *
 * Aufbau (Entwürfe von ChatGPT): links Kategorien, in der Mitte die Artikel, rechts der Detailbereich
 * mit großem Bild, Werten, Kosten und Kaufknopf.
 *
 * Der Shop wächst mit dem Spielfortschritt der Welt (drei Ausbaustufen, je ein eigener Stil):
 *   A  Bergbau-Händler     – von Anfang an (Holz, Pergament, Laternen)
 *   B  Handelskontor       – ab 150 m Tiefe oder 3 Forschungen (Stein, große Pixel-Slots)
 *   C  Mining Corporation  – ab 600 m Tiefe oder 10 Forschungen (Metall, Warnstreifen, Leuchtakzente)
 * Einmal erreichte Stufen bleiben für den Spieler dauerhaft freigeschaltet (in allen Welten, profile.settings.shopUnlocked).
 * Welcher Stil genutzt wird, wählt der Spieler unter Einstellungen → Shop-Design (oder oben im Shop):
 * profile.settings.shopStyle = 'grow' (immer die neueste Stufe) | 'a' | 'b' | 'c'; sonst 'd' = einheitliches Fensterdesign (Standard).
 * (Bis 0.9 hieß der Schlüssel shopTheme – bewusst neu, damit der Shop bei allen einheitlich startet.)
 */
import { TOOL_KINDS, KIND_ORDER, toolsOfKind, toolHardness } from '../progression/ToolRegistry.js';
import { UPGRADES, upgradeCost, GEAR } from '../progression/UpgradeManager.js';
import { MACHINES } from '../machines/MachineRegistry.js';
import { COATINGS, COAT_POWER } from '../progression/Coatings.js';
import { PLANETS } from '../progression/PlanetManager.js';
import { RESEARCH, researchBlocker, researchCount } from '../progression/Research.js';
import { canAfford, missingFor } from '../resources/Economy.js';
import { resourceName } from '../world/BlockRegistry.js';
import { fmt, fmtDec, escapeHtml } from '../core/util.js';
import { iconImg, itemIcon, toolIcon } from './Icons.js';
import { resIcon } from './InventoryUI.js';
import { sourcesHtml } from './SourcesUI.js';

// ------------------------------------------------------------------ Ausbaustufen

export const SHOP_THEMES = [
  { key: 'a', name: 'Bergbau-Händler', depth: 0, research: 0 },
  { key: 'b', name: 'Handelskontor', depth: 150, research: 3 },
  { key: 'c', name: 'Mining Corporation', depth: 600, research: 10 },
];

/** Höchste freigeschaltete Ausbaustufe (0–2): Tiefe des Teams oder Anzahl Forschungen */
export function shopLevel(state) {
  const deep = state.stats?.deepest || 0;
  const n = researchCount(state.research);
  let lvl = 0;
  SHOP_THEMES.forEach((t, i) => {
    if (deep >= t.depth || n >= t.research) lvl = i;
  });
  return lvl;
}

/** Höchste Stufe, die dieser Spieler freigeschaltet hat: Fortschritt dieser Welt oder früher erreicht */
export function unlockedLevel(game) {
  const own = Math.min(SHOP_THEMES.length - 1, game.profile?.settings?.shopUnlocked || 0);
  return game.state ? Math.max(shopLevel(game.state), own) : own;
}

/** Neue Stufe in dieser Welt erreicht? -> dauerhaft für den Spieler merken (liefert die neue Stufe oder 0) */
export function syncShopUnlock(game) {
  const lvl = game.state ? shopLevel(game.state) : 0;
  if (lvl <= (game.profile?.settings?.shopUnlocked || 0)) return 0;
  game.updateSettings({ shopUnlocked: lvl });
  return lvl;
}

/** Shop im einheitlichen Fensterdesign? (Standard, solange kein eigener Shop-Stil gewählt ist) */
export function unifiedShop(game) {
  const pick = game.profile?.settings?.shopStyle;
  return pick !== 'grow' && !SHOP_THEMES.some((t) => t.key === pick);
}

/** Aktiver Stil: der in den Einstellungen gewählte (falls freigeschaltet), sonst die neueste Stufe */
export function themeIndex(game) {
  const lvl = unlockedLevel(game);
  const pick = SHOP_THEMES.findIndex((t) => t.key === game.profile?.settings?.shopStyle);
  return pick >= 0 && pick <= lvl ? pick : lvl;
}

// ------------------------------------------------------------------ Hilfen

/** Was eine Härtestufe umfasst (für die Beschreibung) */
const HARDNESS_LABEL = {
  3: 'Kalkstein, Gestein, Kohle, Kupfer, Quarz',
  4: '+ Tiefengestein, Eisen, Zinn',
  5: '+ Granit, Silber, Gold',
  6: 'alles bis Basalt, Platin & Titan',
  7: '+ Abyssit, Uran, Seltene Erden',
  8: '+ Gneis, Marmor, Wolfram, Graphit',
  9: '+ Pegmatit, Smaragd, Tantal',
  10: '+ Granulit, Nickel, Molybdän',
  11: '+ Blaugrund, Diamant',
  12: '+ Peridotit, Chromit, Peridot',
  13: '+ Eklogit, Granat, Rutil',
  14: '+ Glutfels, Iridium, Osmium – trägt Beschichtungen',
};
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
const GEAR_GROUPS = [
  { key: 'light', label: 'Licht & Orientierung', keys: ['compass', 'torches', 'lamp', 'scanner', 'echo'] },
  { key: 'climb', label: 'Klettern & Sprengen', keys: ['ladders', 'hook', 'bucket', 'dynamite'] },
  { key: 'heat', label: 'Schutz vor Hitze, Kälte, Sporen & Fluch', keys: ['coolsuit', 'coolsuit2', 'ashmask', 'thermosuit', 'sporefilter', 'divesuit'] },
  { key: 'nature', label: 'Angeln, Felder & Tiere', keys: ['rod', 'seed_wheat', 'seed_carrot', 'seed_pumpkin', 'feed'] },
  { key: 'logistics', label: 'Bauen, Logistik & Strom', keys: [] }, // alles Übrige
];
const MACHINE_GROUPS = [
  { key: 'mining', label: 'Abbau', test: (d) => !d.kind },
  { key: 'power', label: 'Stromversorgung', test: (d) => ['generator', 'pole', 'wallbox', 'battery'].includes(d.kind) },
  { key: 'fluid', label: 'Pumpen & Tanks', test: (d) => d.kind === 'pump' || d.kind === 'tank' },
  { key: 'process', label: 'Verarbeitung', test: (d) => (d.kind === 'smelter' && d.recipes !== 'fuel') || d.kind === 'terminal' },
  { key: 'light', label: 'Licht & Reisen', test: (d) => ['lamp', 'switch', 'teleporter'].includes(d.kind) },
  { key: 'space', label: 'Raumfahrt', test: (d) => d.kind === 'rocket' || d.recipes === 'fuel' },
];

const img = (src, cls = '') => (src ? `<img class="${cls}" src="${src}" alt="">` : '');

/**
 * Materialien aus dem Rucksack, die die Lücke im gemeinsamen Lager schließen.
 * {} = Lager reicht, null = auch mit Rucksack nicht genug.
 */
function packFor(game, cost) {
  const inv = game.playerState.inventory || {};
  const pack = {};
  for (const m of missingFor(game.state.economy, cost)) {
    if (m.key === 'credits' || m.key === 'energyCores') return null;
    const need = m.need - m.have;
    if ((inv[m.key] || 0) < need) return null;
    pack[m.key] = need;
  }
  return pack;
}

/** Kosten als Zeilen mit Symbol; fehlende Posten rot */
function costLines(game, cost) {
  const eco = game.state.economy;
  const miss = new Map(missingFor(eco, cost).map((m) => [m.key, m]));
  const inv = game.playerState.inventory || {};
  const rows = Object.entries(cost || {})
    .filter(([, n]) => n)
    .map(([k, n]) => {
      const m = miss.get(k);
      // fehlt im Lager, liegt aber im Rucksack -> nicht rot
      const bad = m && (k === 'credits' || k === 'energyCores' || (inv[k] || 0) < m.need - m.have);
      const ic = k === 'credits' ? '<span class="coin"></span>' : k === 'energyCores' ? iconImg('energyCores', 'ci') : img(resIcon(k) || itemIcon(k), 'ci');
      const label = k === 'credits' ? `${fmt(n)} ¢` : k === 'energyCores' ? `${n} Energiekerne` : `${n}× ${escapeHtml(resourceName(k))}`;
      return `<div class="cl ${bad ? 'bad' : ''}">${ic}<span>${label}</span></div>`;
    });
  return rows.length ? rows.join('') : '<div class="cl">gratis</div>';
}
/** Material, das ein Kauf aus dem gemeinsamen Lager nehmen würde */
function storageUse(game, cost) {
  const st = game.state.economy.storage || {};
  return Object.entries(cost || {})
    .filter(([k, n]) => n && k !== 'credits' && k !== 'energyCores' && (st[k] || 0) > 0)
    .map(([k, n]) => ({ key: k, n: Math.min(n, st[k]), have: st[k] }));
}

/**
 * Das Lager gehört allen Spielern der Welt: vor einem Kauf, der Material daraus nimmt, nachfragen.
 * Abschaltbar über „Nicht mehr fragen“ bzw. in den Einstellungen.
 * sel: Auswahl im Shop – nach der Frage geht er wieder an derselben Stelle auf.
 */
async function confirmStorage(game, cost, what, sel) {
  if (game.profile.settings.confirmStorage === false) return true;
  const use = storageUse(game, cost);
  if (!use.length) return true;
  const tab = game.ui.current?.tab;
  let noAsk = false;
  const onChange = (e) => {
    if (e.target?.id === 'csNoAsk') noAsk = e.target.checked;
  };
  document.addEventListener('change', onChange);
  const ok = await game.ui.confirm({
    title: 'Material aus dem Lager verwenden?',
    html: `<p>Für <b>${escapeHtml(what)}</b> wird aus dem <b>gemeinsamen Lager</b> genommen:</p>
      <div>${use.map((u) => `<div style="display:flex;align-items:center;gap:8px;margin:6px 0"><img src="${resIcon(u.key) || itemIcon(u.key) || ''}" alt="" style="width:26px;height:26px;object-fit:contain"><span>${fmt(u.n)}× ${escapeHtml(resourceName(u.key))} <span class="muted">(im Lager: ${fmt(u.have)})</span></span></div>`).join('')}</div>
      <p class="muted">Das Lager gehört allen Spielern dieser Welt.</p>
      <label class="setting toggle" style="margin-top:8px"><span class="grow">Nicht mehr fragen</span><input type="checkbox" id="csNoAsk"/><i class="sw"></i></label>`,
    ok: 'Kaufen',
  });
  document.removeEventListener('change', onChange);
  if (ok && noAsk) game.updateSettings({ confirmStorage: false });
  openShop(game, tab, sel);
  return ok;
}

const packHint = (pack) => (pack && Object.keys(pack).length ? `<div class="pack">🎒 ${Object.entries(pack).map(([k, n]) => `${n}× ${escapeHtml(resourceName(k))}`).join(', ')} kommt aus deinem Rucksack</div>` : '');

// ------------------------------------------------------------------ Artikel je Reiter

/**
 * Ein Artikel: { id, name, icon(html), badge, stats:[[symbol, text]], desc, state, note, cost, act, arg, btn, extra }
 * state: owned (gekauft) | buy (kaufbar) | poor (zu teuer) | locked (gesperrt)
 */
function toolSections(game) {
  const ps = game.playerState;
  return KIND_ORDER.map((kind) => {
    const have = ps.tools[kind] || 0;
    const tools = toolsOfKind(kind);
    const cur = tools.find((t) => t.level === have);
    const items = tools.map((tool) => {
      const owned = tool.level <= have;
      const next = tool.level === have + 1;
      const pack = packFor(game, tool.cost);
      const d = (v, base) => (!owned && base != null && v > base ? ` <i class="up">(+${fmtDec(v - base)})</i>` : '');
      const prev = tools.find((t) => t.level === tool.level - 1);
      return {
        id: tool.key,
        name: tool.name,
        icon: img(toolIcon(tool)),
        badge: `Stufe ${ROMAN[tool.level] || tool.level}`,
        stats: [
          ['⛏', `Kraft: ${fmtDec(tool.power)}${d(tool.power, cur?.power)}`],
          ['◆', `Härte: ${toolHardness(tool)}`],
          ['↔', `Reichweite: ${fmtDec(tool.reach)} m${d(tool.reach, cur?.reach)}`],
          ...(tool.area ? [['▦', `Fläche: ${tool.area * 2 + 1}×${tool.area * 2 + 1}`]] : []),
          ...(tool.energy ? [['⚡', `${tool.energy} kW`]] : []),
        ],
        desc: kind === 'shovel' ? 'Weiche Böden: Gras, Erde, Sand, Lehm, Feuerstein.' : kind === 'axe' ? 'Holz & Kakteen – rund 3× schneller als mit der Spitzhacke.' : `Baut ab: ${HARDNESS_LABEL[tool.hardness] || `Härte ${tool.hardness}`}`,
        state: owned ? 'owned' : !next ? 'locked' : pack ? 'buy' : 'poor',
        note: !owned && !next ? `Vorherige Stufe nötig${prev ? ` (${prev.name})` : ''}` : '',
        cost: tool.cost,
        pack: next ? pack : null,
        act: 'tool',
        arg: `${kind}:${tool.level}`,
        btn: 'Kaufen',
        level: tool.level,
      };
    });
    return {
      key: kind,
      label: kind === 'power' ? 'Maschinen\u00ADwerkzeug' : TOOL_KINDS[kind].name,
      icon: img(toolIcon(tools[Math.max(0, have - 1)] || tools[0])),
      intro: TOOL_KINDS[kind].desc,
      items,
      ladder: true,
    };
  });
}

/** Alle Schichten in Reihenfolge der Härte: [{hard, name, planet}] */
const LAYER_OF = Object.fromEntries(PLANETS.flatMap((p) => p.layers.map((l) => [l.hard, { name: l.name, planet: p.name }])));

/** Beschichtungen: gemeinsamer Weg durch die Schichten nach dem letzten Bohrer */
function coatingSection(game) {
  const have = game.state.research?.coating | 0;
  const last = toolsOfKind('power').at(-1);
  const drill = (game.playerState.tools.power || 0) >= last.level;
  const items = COATINGS.map((c) => {
    const owned = c.level <= have;
    const next = c.level === have + 1;
    const pack = packFor(game, c.cost);
    const main = Object.keys(c.cost).find((k) => k !== 'credits');
    const l = LAYER_OF[c.hard];
    return {
      id: 'coat' + c.level,
      name: c.name,
      icon: img(resIcon(main) || itemIcon(main)),
      badge: `Härte ${c.hard}`,
      stats: [
        ['🌍', `${l.planet}: ${l.name}`],
        ['⛏', `Kraft +${Math.round((COAT_POWER - 1) * 100)} %`],
      ],
      desc: `Härtet alle ${last.name} der Welt und voll ausgebaute Abbaumaschinen auf Stufe ${c.hard}.`,
      state: owned ? 'owned' : !next || !drill ? 'locked' : pack ? 'buy' : 'poor',
      ownedLabel: 'Aufgetragen',
      note: owned ? '' : !next ? `Vorherige Stufe nötig (${COATINGS[c.level - 2].name})` : !drill ? `Erst den ${last.name} kaufen` : '',
      cost: c.cost,
      pack: next ? pack : null,
      act: 'coat',
      arg: String(c.level),
      btn: 'Auftragen',
    };
  });
  return {
    key: 'coat',
    label: 'Beschich\u00ADtungen',
    icon: img(resIcon('corecrystal')),
    count: `${have}/${COATINGS.length}`,
    intro: 'Jede Schicht ist eine Stufe härter als die davor. Beschichtungen führen den letzten Bohrer durch den Xeno-Kern und weiter nach Ignis, Glacius und Nexaris. Sie gelten für die ganze Welt.',
    items,
  };
}

function gearSections(game) {
  const ps = game.playerState;
  const all = Object.keys(GEAR);
  const used = new Set(GEAR_GROUPS.flatMap((g) => g.keys));
  return GEAR_GROUPS.map((g) => {
    const keys = (g.keys.length ? g.keys : all.filter((k) => !used.has(k))).filter((k) => GEAR[k]);
    const items = keys.map((key) => {
      const d = GEAR[key];
      const owned = d.once && ps.gear?.[key];
      const pack = packFor(game, d.cost);
      return {
        id: key,
        name: d.name,
        icon: img(itemIcon(d.icon)),
        badge: d.once ? 'Einmalig' : `${d.amount || 1} Stück`,
        stats: d.item ? [['🎒', `Im Rucksack: ${fmt(ps.inventory[d.item] || 0)}`]] : [],
        desc: d.desc,
        state: owned ? 'owned' : pack ? 'buy' : 'poor',
        cost: d.cost,
        pack,
        act: 'gear',
        arg: key,
        btn: 'Kaufen',
      };
    });
    return { key: g.key, label: g.label, icon: items[0]?.icon || '', intro: 'Ausrüstung für unter Tage. Festgesteckt? [H] bringt dich jederzeit zum Startpunkt.', items };
  }).filter((s) => s.items.length);
}

function upgradeSections(game) {
  const ps = game.playerState;
  const eco = game.state.economy;
  const items = Object.entries(UPGRADES).map(([key, u]) => {
    const lvl = ps.upgrades[key] || 0;
    const maxed = lvl >= u.max;
    const cost = upgradeCost(key, lvl);
    return {
      id: key,
      name: u.name,
      icon: iconImg('up_' + key),
      badge: `Stufe ${lvl}/${u.max}`,
      stats: [['▮', `<span class="bar"><b style="width:${Math.round((lvl / u.max) * 100)}%"></b></span>`]],
      desc: u.desc,
      state: maxed ? 'owned' : eco.credits >= cost ? 'buy' : 'poor',
      note: '',
      ownedLabel: 'Maximal',
      cost: maxed ? null : { credits: cost },
      act: 'upgrade',
      arg: key,
      btn: `Stufe ${lvl + 1} kaufen`,
    };
  });
  return [{ key: 'personal', label: 'Persönlich', icon: iconImg('cat_upgrades'), intro: 'Upgrades sind persönliche Ausrüstung, bezahlt aus der gemeinsamen Kasse.', items }];
}

function machineStatsLine(d) {
  if (d.kind === 'pole') return [['🔗', 'Mast ↔ Mast 20 m'], ['🔗', 'Mast ↔ Maschine 12 m'], ['☀', 'nur oberirdisch']];
  if (d.kind === 'wallbox') return [['⚡', `Lädt Akkus mit ${d.demand} kW`], ['☀', 'nur oberirdisch']];
  if (d.kind === 'generator') return [['▦', `Fläche ${d.size}×${d.size}`], ['⚡', `${d.power} kW`], d.sun ? ['☀', 'nur tagsüber'] : d.fuelless ? ['💨', 'braucht Wind'] : d.lava ? ['🔥', `${d.lava} l/s Lava`] : ['🔥', `1 ${resourceName(d.fuel || 'coal')} je ${d.burn >= 60 ? d.burn / 60 + ' min' : d.burn + ' s'}`]];
  if (d.kind === 'pump') return [['💧', 'Wasser 40 l/s'], ['🔥', 'Lava 12 l/s'], ['⚡', `${d.demand} kW`]];
  if (d.kind === 'tank') return [['▦', `Fläche ${d.size}×${d.size}`], ['🛢', `${fmt(d.capacity)} Liter`]];
  if (d.kind === 'lamp') return [['💡', `leuchtet ${d.light} m weit`], ['⚡', `${fmtDec(d.demand)} kW`]];
  if (d.kind === 'switch') return [['💡', 'schaltet Lampen bis 24 m']];
  if (d.kind === 'terminal' || d.kind === 'teleporter') return [['▦', `Fläche ${d.size}×${d.size}`], ['⚡', `${d.demand} kW`]];
  if (d.kind === 'battery') return [['🔋', `${d.capacity / 1000} MJ`], ['⚡', `${d.rate} kW`], ['☀', 'nur oberirdisch']];
  if (d.kind === 'smelter') return [['▦', `Fläche ${d.size}×${d.size}`], ['⏱', `${d.cycle} s pro ${['saw', 'mason', 'assembly'].includes(d.recipes) ? 'Durchgang' : 'Barren'}`], ['⚡', `${d.demand} kW`]];
  return [
    ['▦', `Fläche ${d.size}×${d.size}`],
    ['⛏', `Kraft ${fmtDec(d.power)} · Härte ${d.tier}–${d.maxTier}`],
    ['⬇', `bis ${d.maxDepth} m${d.scan ? ` · Umkreis ${d.scan} m` : ''}`],
    ['⚡', `${d.demand} kW`],
  ];
}

function machineSections(game) {
  const eco = game.state.economy;
  const core = game.state.world?.gen?.coreDepth || 0;
  const defs = Object.values(MACHINES).filter((d) => !d.retired && !(d.minCore && core < d.minCore));
  return MACHINE_GROUPS.map((g) => {
    const items = defs.filter(g.test).map((d) => {
      const pack = packFor(game, d.cost);
      const kits = eco.kits?.[d.key] || 0;
      return {
        id: d.key,
        name: d.name,
        icon: iconImg('m_' + d.key),
        badge: kits ? `${kits}× im Lager` : `${d.size}×${d.size}`,
        stats: d.available ? machineStatsLine(d) : [],
        desc: d.desc,
        state: !d.available ? 'locked' : pack ? 'buy' : 'poor',
        note: d.available ? '' : 'Kommt in einer späteren Phase',
        cost: d.cost,
        pack: d.available ? pack : null,
        act: 'machine',
        arg: d.key,
        btn: 'Bausatz kaufen',
      };
    });
    return {
      key: g.key,
      label: g.label,
      icon: items[0]?.icon || '',
      intro: 'Bausätze liegen im gemeinsamen Lager, aufstellen mit [B]. Strom an der Oberfläche per Kabel (Windrad, Generator, Strommasten), unter Tage mit Akkus aus der Wallbox. Abbaumaschinen sammeln ihre Ausbeute im eigenen Speicher oder schicken sie per Förderband weiter.',
      items,
    };
  }).filter((s) => s.items.length);
}

function researchSections(game) {
  const done = game.state.research || {};
  const eco = game.state.economy;
  const deep = (game.state.world?.gen?.coreDepth || 0) > 3000;
  return (deep ? [1, 2, 3, 4] : [1, 2, 3]).map((tier) => {
    const items = RESEARCH.filter((r) => r.tier === tier).map((r) => {
      const owned = !!done[r.id];
      const blocker = owned ? null : researchBlocker(r, done);
      return {
        id: r.id,
        name: r.name,
        icon: iconImg(r.icon || 'r_' + r.id),
        badge: `Stufe ${ROMAN[tier]}`,
        stats: [],
        desc: r.desc,
        state: owned ? 'owned' : blocker ? 'locked' : canAfford(eco, r.cost) ? 'buy' : 'poor',
        ownedLabel: 'Erforscht',
        note: blocker || '',
        cost: r.cost,
        act: 'research',
        arg: r.id,
        btn: 'Erforschen',
      };
    });
    const n = items.filter((i) => i.state === 'owned').length;
    return {
      key: 't' + tier,
      label: `Stufe ${ROMAN[tier]}`,
      icon: iconImg(['', 'cat_research', 'r_smelt1', 'r_rocketry', 'r_mining3'][tier]),
      count: `${n}/${items.length}`,
      intro: 'Forschung gilt für die ganze Welt und alle Mitspieler – für immer. Bezahlt mit Credits und Barren aus dem gemeinsamen Lager.',
      items,
    };
  });
}

const SECTIONS = { tools: (game) => [...toolSections(game), coatingSection(game)], gear: gearSections, upgrades: upgradeSections, machines: machineSections, research: researchSections };

// ------------------------------------------------------------------ Darstellung

const STATE_LABEL = { owned: 'Im Besitz', buy: 'Kaufbar', poor: 'Zu teuer', locked: 'Gesperrt' };

function actionHtml(it, big = false) {
  if (it.state === 'owned') return `<div class="okbox">✓ ${it.ownedLabel || 'Im Besitz'}</div>`;
  if (it.state === 'locked') return `<div class="lockbox">🔒 <span>${escapeHtml(it.note || 'Gesperrt')}</span></div>`;
  const can = it.state === 'buy';
  return `<button class="buy ${can ? 'primary' : ''} ${big ? 'buy-lg' : ''}" ${can ? '' : 'disabled'} data-act="${it.act}" data-arg="${escapeHtml(it.arg)}">🛒 ${escapeHtml(can ? it.btn : 'Noch nicht genug')}</button>`;
}

function itemHtml(game, it, selected) {
  const price = it.state === 'owned' || it.state === 'locked' || !it.cost ? '' : `<div class="price">${costLines(game, it.cost)}</div>`;
  return `<div class="shop-item st-${it.state} ${selected ? 'sel' : ''}" data-act="sel" data-arg="${escapeHtml(it.id)}" title="${escapeHtml(STATE_LABEL[it.state])}">
    <div class="ico">${it.icon}</div>
    <div class="nm"><span class="t">${escapeHtml(it.name)}</span><span class="badge">${escapeHtml(it.badge)}</span></div>
    <div class="st">${it.stats
      .slice(0, 3)
      .map(([s, t]) => `<div><i>${s}</i> ${t}</div>`)
      .join('')}</div>
    <div class="act">${price}${actionHtml(it)}</div>
  </div>`;
}

function detailHtml(game, it) {
  if (!it) return '<div class="muted">Wähle einen Artikel.</div>';
  return `<div class="big">${it.icon}</div>
    <h3>${escapeHtml(it.name)}</h3>
    <div class="badge center">${escapeHtml(it.badge)}</div>
    ${it.stats.length ? `<div class="dstats">${it.stats.map(([s, t]) => `<div><i>${s}</i> ${t}</div>`).join('')}</div>` : ''}
    <p class="ddesc">${escapeHtml(it.desc)}</p>
    ${it.cost && it.state !== 'owned' ? `<div class="dcost"><div class="lbl">Kosten:</div>${costLines(game, it.cost)}${packHint(it.pack)}</div>${sourcesHtml(game, it.cost)}` : ''}
    <div class="dact">${actionHtml(it, true)}</div>
    <div class="stamp st-${it.state}">${STATE_LABEL[it.state]}</div>`;
}

/** Stufenleiste (im Stil B sichtbar): I > II > III > IV */
function ladderHtml(sec) {
  return `<div class="shop-ladder"><span class="lt">${escapeHtml(sec.label)} – Stufenübersicht</span>${sec.items
    .map((it, i) => `${i ? '<span class="arr">›</span>' : ''}<div class="lstep st-${it.state}" data-act="sel" data-arg="${escapeHtml(it.id)}" title="${escapeHtml(it.name)}">${it.icon}<b>${ROMAN[it.level] || ''}</b>${it.state === 'locked' ? '<span class="lk">🔒</span>' : ''}</div>`)
    .join('')}</div>`;
}

function nextStageHtml(game) {
  const lvl = unlockedLevel(game);
  const next = SHOP_THEMES[lvl + 1];
  if (!next) return '<div class="shop-next done">🏆 Höchste Ausbaustufe</div>';
  const deep = game.state.stats?.deepest || 0;
  const n = researchCount(game.state.research);
  return `<div class="shop-next"><div class="lbl">Nächster Ausbau</div><b>${escapeHtml(next.name)}</b>
    <div>ab ${fmt(next.depth)} m Tiefe <span class="muted">(${fmt(deep)} m)</span></div>
    <div>oder ${next.research} Forschungen <span class="muted">(${n}/${next.research})</span></div></div>`;
}

export function openShop(game, tab = 'tools', sel = {}) {
  if (!game.running) return; // Spiel ist vorbei: Eine Rückfrage war noch offen, als der Host beendet hat
  const send = (msg) => {
    game.net.sendToHost(msg);
    game.sound.play('ui');
  };
  /** Material aus dem Rucksack, das beim Host noch nicht angekommen ist, nicht ein zweites Mal beisteuern */
  const pack = (cost) => game.inventory.claim(packFor(game, cost) || {}, 'bought');
  // Neues Design freigeschaltet? -> kurze Meldung
  const fresh = syncShopUnlock(game);
  if (fresh) {
    const fixed = game.profile.settings.shopStyle !== 'grow';
    game.ui.toast(`🏗 Der Shop wurde ausgebaut: ${SHOP_THEMES[fresh].name}!${fixed ? ' Neues Design unter Einstellungen → Shop-Design wählbar.' : ''}`, 'good', 6000);
  }
  // sel: Auswahl je Reiter (Kategorie + Artikel)
  const view = (t) => {
    const secs = SECTIONS[t](game);
    const s = (sel[t] = sel[t] || {});
    const sec = secs.find((x) => x.key === s.cat) || secs[0];
    s.cat = sec.key;
    let it = sec.items.find((x) => x.id === s.item);
    if (!it) it = sec.items.find((x) => x.state === 'buy' || x.state === 'poor') || sec.items[0];
    s.item = it?.id;
    return { secs, sec, it };
  };
  game.ui.openPanel({
    key: 'shop',
    cls: 'shop',
    icon: () => (unifiedShop(game) ? iconImg('cat_tools') : ''),
    title: () => {
      if (unifiedShop(game)) return 'Shop';
      const th = SHOP_THEMES[themeIndex(game)];
      return `<span class="shop-brand"><b>DEEPCORE</b><small>${escapeHtml(th.name)}</small></span>`;
    },
    live: true,
    tab,
    tabs: [
      { key: 'tools', label: 'Werkzeuge', icon: iconImg('cat_tools') },
      { key: 'gear', label: 'Ausrüstung', icon: iconImg('cat_gear') },
      { key: 'upgrades', label: 'Upgrades', icon: iconImg('cat_upgrades') },
      { key: 'machines', label: 'Maschinen', icon: iconImg('cat_machines') },
      { key: 'research', label: 'Forschung', icon: iconImg('cat_research') },
    ],
    headerExtra: () => {
      const cur = themeIndex(game);
      const max = unlockedLevel(game);
      const credits = `<div class="credits shop-credits"><span class="coin"></span> ${fmt(game.state.economy.credits)} ¢</div>`;
      if (unifiedShop(game)) return credits;
      return `<div class="shop-style" title="Shop-Design (auch unter Einstellungen → Shop-Design)">${SHOP_THEMES.map(
        (t, i) => `<button class="${i === cur ? 'on' : ''}" ${i > max ? 'disabled' : ''} data-act="theme" data-arg="${t.key}" title="${escapeHtml(t.name)}${i > max ? ` – ab ${t.depth} m Tiefe oder ${t.research} Forschungen` : ''}">${i > max ? '🔒' : t.key.toUpperCase()}</button>`,
      ).join('')}</div>${credits}`;
    },
    render: (t) => {
      const th = SHOP_THEMES[themeIndex(game)];
      // Stil am Panel setzen (das Panel-Element wird bei jedem Rendern neu gebaut -> afterRender)
      sel._theme = unifiedShop(game) ? null : th.key;
      const { secs, sec, it } = view(t);
      return `<div class="shop-wrap">
        <nav class="shop-cats">${secs
          .map((s) => `<button class="shop-cat ${s.key === sec.key ? 'on' : ''}" data-act="cat" data-arg="${s.key}"><span class="ico">${s.icon}</span><span class="cn">${escapeHtml(s.label)}${s.count ? `<small>${s.count}</small>` : ''}</span></button>`)
          .join('')}
          ${unifiedShop(game) ? '' : nextStageHtml(game)}
        </nav>
        <section class="shop-main">
          <div class="shop-sechead"><span class="ico">${sec.icon}</span><div><h3>${escapeHtml(sec.label)}</h3><p>${escapeHtml(sec.intro || '')}</p></div></div>
          <div class="shop-items">${sec.items.map((x) => itemHtml(game, x, x.id === it?.id)).join('')}</div>
          ${sec.ladder ? ladderHtml(sec) : ''}
        </section>
        <aside class="shop-detail">${detailHtml(game, it)}</aside>
      </div>`;
    },
    afterRender: (root) => {
      const p = root.querySelector('.panel.shop');
      if (!p || !sel._theme) return;
      p.classList.remove('d');
      p.dataset.theme = sel._theme;
    },
    actions: {
      cat: (k) => {
        const s = (sel[game.ui.current.tab] = sel[game.ui.current.tab] || {});
        s.cat = k;
        s.item = null;
        game.sound.play('ui');
        game.ui.refresh();
      },
      sel: (id) => {
        const s = (sel[game.ui.current.tab] = sel[game.ui.current.tab] || {});
        if (s.item === id) return;
        s.item = id;
        game.ui.refresh();
      },
      theme: (k) => {
        game.updateSettings({ shopStyle: k });
        game.sound.play('ui');
      },
      tool: async (arg) => {
        const [toolKind, level] = String(arg).split(':');
        const tool = toolsOfKind(toolKind).find((t) => t.level === +level);
        if (tool && !(await confirmStorage(game, tool.cost, tool.name, sel))) return;
        send({ t: 'buy', kind: 'tool', toolKind, level: +level, pack: tool ? pack(tool.cost) : null });
      },
      coat: async (level) => {
        const c = COATINGS[+level - 1];
        if (!c || !(await confirmStorage(game, c.cost, c.name, sel))) return;
        send({ t: 'coat', level: c.level, pack: pack(c.cost) });
      },
      upgrade: (key) => send({ t: 'buy', kind: 'upgrade', key }),
      gear: async (key) => {
        if (GEAR[key] && !(await confirmStorage(game, GEAR[key].cost, GEAR[key].name, sel))) return;
        send({ t: 'buy', kind: 'gear', key, pack: GEAR[key] ? pack(GEAR[key].cost) : null });
      },
      machine: async (type) => {
        if (MACHINES[type] && !(await confirmStorage(game, MACHINES[type].cost, MACHINES[type].name, sel))) return;
        send({ t: 'buy', kind: 'machine', type, pack: MACHINES[type] ? pack(MACHINES[type].cost) : null });
      },
      research: async (id) => {
        const r = RESEARCH.find((x) => x.id === id);
        if (r && !(await confirmStorage(game, r.cost, r.name, sel))) return;
        send({ t: 'research', id });
      },
    },
  });
}
