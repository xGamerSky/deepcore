/**
 * Inventar (persönlich), Verkaufsstation und gemeinsame Lagerverwaltung.
 */
import { STATIONS, STATION_KEYS } from '../world/BaseZone.js';
import { PLANETS } from '../progression/PlanetManager.js';
import { KIND_ORDER, TOOL_KINDS, toolFor } from '../progression/ToolRegistry.js';
import { resourceName, resourceColor, resourceValue, RESOURCES, BLOCK_BY_KEY, isPlaceable } from '../world/BlockRegistry.js';
import { blockIconUrl } from '../world/TextureAtlas.js';
import { iconImg, itemIcon, toolIcon } from './Icons.js';
import { RELIC_POWER, RELIC_TIERS, relicTier } from '../world/BuildParts.js';
import { itemsValue, itemsCount, netWorth, tradeable } from '../resources/Economy.js';
import { MACHINES } from '../machines/MachineRegistry.js';
import { isResearched } from '../progression/Research.js';
import { gridSummary, machinePower, powerNetworks } from '../machines/Power.js';
import { openMachine, machineBrief } from './MachineUI.js';
import { tierLabel } from '../resources/Contracts.js';
import { DAY_LEN } from '../core/DayCycle.js';
import { playerStats, UPGRADES, GEAR } from '../progression/UpgradeManager.js';
import { fmt, fmtDec, escapeHtml } from '../core/util.js';
import { FOODS } from '../resources/Nature.js';
import { SPECIES } from '../world/Animals.js';
import { parseSlot, setSlot, slotKey, slotHas, slotCount, hotbarKeys } from '../player/Hotbar.js';
import { hotSlotVisual } from './HotbarView.js';
import { bagHtml, storeControls, storeGroups, toggleCat } from './StorageView.js';
import { PICKUP_GROUPS, PICKUP_PRESETS, pickupKeys, presetSkip, sanitizeSkip } from '../player/PickupFilter.js';

/** Was lässt sich aus dem Rucksack in die Schnellleiste ziehen? ('item:torch', 'block:dirt' …) */
function dragOf(k) {
  if (k === 'ladder' || k === 'torch' || k === 'dynamite') return 'item:' + k;
  if (FOODS.includes(k)) return 'item:feed';
  return isPlaceable(k) ? 'block:' + k : '';
}

/** Zahme Tiere: welches begleitet dich? */
function petRow(game) {
  const own = Object.keys(game.playerState.tamed || {}).filter((k) => SPECIES[k]);
  if (!own.length) return '';
  const now = game.profile.look?.tp || '';
  const btn = (k, name) => `<button class="small ${now === k ? 'primary' : ''}" data-act="pet" data-arg="${k}">${escapeHtml(name)}</button>`;
  return `<div class="section-title" style="margin-top:14px">Begleiter</div><div class="chips">${btn('', 'Ohne')}${own.map((k) => btn(k, SPECIES[k].name)).join('')}</div>`;
}

/** Schnellleiste im Inventar: 9 Ablageflächen */
export function hotRow(ps) {
  return `<div class="hotrow">${ps.hotbar
    .map((e, i) => {
      const v = hotSlotVisual(ps, e);
      const cnt = slotCount(ps, e);
      return `<div class="islot hot ${ps.hotSel === i ? 'sel' : ''} ${e && !slotHas(ps, e) ? 'gone' : ''}" data-hot="${i}" data-act="hotsel" data-arg="${i}" ${e ? `data-drag="${slotKey(e)}"` : ''}>
        <span class="hn">${i + 1}</span>${e ? `<img src="${v.icon}" alt="">` : ''}${cnt !== null ? `<span class="c">${fmt(cnt)}</span>` : ''}
        ${e ? `<span class="tip"><b>${escapeHtml(v.name)}</b></span>` : ''}
      </div>`;
    })
    .join('')}</div>`;
}

/**
 * Ziehen mit der Maus (Pointer-Events): Quelle [data-drag] -> Ziel [data-hot].
 * Ein Slot der Schnellleiste, der ins Leere gezogen wird, wird geleert.
 */
export function startDrag(game, ev, el) {
  if (ev.button !== 0) return;
  const ps = game.playerState;
  const src = el.dataset.drag;
  const fromHot = el.dataset.hot !== undefined ? +el.dataset.hot : -1;
  const x0 = ev.clientX,
    y0 = ev.clientY;
  let ghost = null;
  const over = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-hot]');
  const move = (e) => {
    if (!ghost && Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
    if (!ghost) {
      ghost = document.createElement('img');
      ghost.className = 'drag-ghost';
      ghost.src = el.querySelector('img')?.src || '';
      document.body.append(ghost);
    }
    ghost.style.left = e.clientX + 'px';
    ghost.style.top = e.clientY + 'px';
    document.querySelectorAll('.hotrow .over').forEach((n) => n.classList.remove('over'));
    over(e)?.classList.add('over');
  };
  const up = (e) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    if (!ghost) return;
    ghost.remove();
    const tgt = over(e);
    if (tgt) setSlot(ps, +tgt.dataset.hot, parseSlot(src));
    else if (fromHot >= 0) setSlot(ps, fromHot, null);
    else return;
    game.sound.playFx('click', 0.7);
    setTimeout(() => game.ui.refresh(), 0);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

/** Icon (Data-URL) einer Ressource bzw. eines Gegenstands */
export function resIcon(key) {
  if (RESOURCES[key]?.item || RESOURCES[key]?.bar || RESOURCES[key]?.icon) return itemIcon(key);
  // auch Bauteile, deren Gegenstand kein eigener Block ist (Stuhl, Schild, Fenster …)
  if (BLOCK_BY_KEY[key] || isPlaceable(key)) return blockIconUrl(key);
  return null;
}

/** In welchen Schichten kommt eine Ressource vor? */
function whereFound(key) {
  if (key.startsWith('relic_')) return `${RELIC_TIERS[relicTier(key)].name} · ${RELIC_POWER[key] || 'Terrassen im Abgrund von Vorago'}`;
  const out = [];
  for (const p of PLANETS) {
    for (const l of p.layers) {
      const keys = [l.base, ...(l.alt || []).map((a) => a[0]), ...(l.ores || []).map((o) => o[0])];
      if (keys.includes(key) || (key === 'dirt' && l.from === 0 && p.key === 'terra')) out.push(`${p.key === 'terra' ? '' : p.name + ': '}${l.name} (${l.from}–${l.to} m)`);
    }
  }
  const extra = {
    fossil: 'Lehm & Kalkstein (9–60 m), selten',
    duck: 'Nur ein einziges pro Welt …',
    obsidian: 'Entsteht, wenn Wasser auf eine Lavaquelle trifft',
    cobble: 'Entsteht, wenn Wasser auf fließende Lava trifft',
    gravel: 'Oberboden, Lehm & Kalkstein',
    ladder: 'Shop → Ausrüstung',
    torch: 'Shop → Ausrüstung',
    dynamite: 'Shop → Ausrüstung',
    balloon: 'Shop → Ausrüstung',
    feed: 'Shop → Ausrüstung',
    wheat: 'Selbst anbauen (Saat im Shop)',
    carrot: 'Selbst anbauen (Saat im Shop)',
    pumpkin: 'Selbst anbauen (Saat im Shop)',
    seed_wheat: 'Shop → Ausrüstung oder aus der Ernte',
    seed_carrot: 'Shop → Ausrüstung oder aus der Ernte',
    seed_pumpkin: 'Shop → Ausrüstung oder aus der Ernte',
    trout: 'Angeln auf Terra',
    carp: 'Angeln auf Terra',
    tropicalfish: 'Angeln auf Terra',
    goldfish: 'Angeln, überall sehr selten',
    magmafish: 'Angeln in der Lava auf Ignis',
    icefish: 'Angeln auf Glacius',
    glowfish: 'Angeln auf Nexaris',
    cavefish: 'Angeln in den Seen der Tiefe (ab 2.500 m)',
    lanternfish: 'Angeln in den Seen der Tiefe (ab 2.500 m)',
    crystalfish: 'Angeln in den Seen der Tiefe, selten',
  }[key];
  return extra || out.join(' · ') || '–';
}

/** Slot-Raster (Minecraft-Stil) */
export function slotGrid(items, { min = 27, selected = null, act = 'pick', drag = false, hide = null, value = true } = {}) {
  const entries = Object.entries(items || {})
    .filter(([k, n]) => n > 0 && !hide?.has(k))
    // Rohstoffe zuerst (nach Wert), Ausrüstungs-Items (Fackeln, Leitern, Dynamit) ans Ende
    .sort((a, b) => !!RESOURCES[a[0]]?.item - !!RESOURCES[b[0]]?.item || resourceValue(b[0]) * b[1] - resourceValue(a[0]) * a[1]);
  const cells = entries.map(([k, n]) => {
    const icon = resIcon(k);
    const dk = drag ? dragOf(k) : '';
    return `<button class="islot ${selected === k ? 'sel' : ''}" data-act="${act}" data-arg="${k}" ${dk ? `data-drag="${dk}"` : ''}>
      ${icon ? `<img src="${icon}" alt="">` : `<i class="dot big" style="background:${resourceColor(k)}"></i>`}
      <span class="c">${n >= 1000 ? fmt(n) : n}</span>
      <span class="tip"><b>${escapeHtml(resourceName(k))}</b>${value ? `<br>${fmt(n)} × ${fmt(resourceValue(k))} ¢ = <b>${fmt(resourceValue(k) * n)} ¢</b>` : ''}</span>
    </button>`;
  });
  const total = Math.max(min, Math.ceil(cells.length / 9) * 9);
  while (cells.length < total) cells.push('<div class="islot empty"></div>');
  return `<div class="igrid">${cells.join('')}</div>`;
}

/** [I] / [Tab] – Inventar: Rucksack (Raster), Ausrüstung, gemeinsames Lager, Statistik */
export function openInventory(game, tab = 'inv') {
  let selected = null;
  const store = storeControls(game, { items: () => game.state.economy.storage });
  game.ui.openPanel({
    onClose: store.onClose,
    afterRender: (root) => {
      store.afterRender(root);
      root.querySelectorAll('[data-drag]').forEach((el) => el.addEventListener('pointerdown', (ev) => startDrag(game, ev, el)));
    },
    // Maus über einem Gegenstand + Zifferntaste: direkt in diesen Slot
    onDigit: (i) => {
      const hovered = [...document.querySelectorAll('#panel-root [data-drag]:hover')].pop();
      const e = parseSlot(hovered?.dataset.drag);
      if (!e) return;
      setSlot(game.playerState, i, e);
      game.sound.playFx('click', 0.7);
      game.ui.refresh();
    },
    key: 'inventory',
    title: () => `${iconImg('up_backpack', 'tic')} Inventar`,
    cls: 'inv-panel',
    live: true,
    tab,
    tabs: [
      { key: 'inv', label: 'Rucksack & Ausrüstung', icon: iconImg('cat_gear') },
      { key: 'filter', label: 'Aufnahme-Filter', icon: iconImg('filter') },
      { key: 'storage', label: 'Gemeinsames Lager', icon: '📦' },
      { key: 'machines', label: 'Maschinen', icon: iconImg('cat_machines') },
      { key: 'prod', label: 'Produktion', icon: iconImg('m_assembler') || iconImg('cat_machines') },
      { key: 'stats', label: 'Statistik', icon: '📊' },
    ],
    render: (t) => {
      const ps = game.playerState;
      const eco = game.state.economy;
      if (t === 'inv') {
        const st = playerStats(ps);
        const inv = game.inventory;
        if (selected && !(ps.inventory[selected] > 0)) selected = null;
        const pct = Math.min(100, (inv.count / inv.capacity) * 100);
        const inHot = hotbarKeys(ps);
        const tools = KIND_ORDER.map((k) => {
          const lvl = ps.tools[k] || 0;
          const tool = lvl ? toolFor(k, lvl) : null;
          return `<div class="eq ${tool ? '' : 'off'} ${tool && ps.activeTool === k && !ps.activeItem ? 'on' : ''}" ${tool ? `data-drag="tool:${k}" title="In die Schnellleiste ziehen"` : ''}>
            <div class="eqi">${tool ? `<img src="${toolIcon(tool)}" alt="">` : ''}</div>
            <div><b>${tool ? escapeHtml(tool.name) : escapeHtml(TOOL_KINDS[k].name)}</b><div class="muted">${tool ? `Kraft ${fmtDec(tool.power)}` : k === 'power' ? 'ab 600 m im Shop' : 'im Shop erhältlich'}</div></div>
          </div>`;
        }).join('');
        const gearKeys = ['compass', 'lamp', 'hook', 'bucket', 'scanner', 'echo', 'rod', 'planner'];
        const gear = gearKeys
          .map((k) => {
            const d = GEAR[k];
            const own = !!ps.gear?.[k];
            const ic = k === 'bucket' && ps.bucket ? 'bucket_' + ps.bucket : d.icon;
            const drag = own && ['hook', 'bucket', 'rod', 'planner'].includes(k) ? `data-drag="item:${k}"` : '';
            return `<div class="gslot ${own ? '' : 'off'}" ${drag} title="${escapeHtml(d.name)}${own ? '' : ' (nicht gekauft)'} – ${escapeHtml(d.desc)}"><img src="${itemIcon(ic)}" alt=""><span>${escapeHtml(d.name)}</span></div>`;
          })
          .join('');
        const ups = Object.entries(ps.upgrades).filter(([k, l]) => l > 0 && UPGRADES[k]);
        let detail = '<div class="idetail muted">Klicke auf einen Stapel für Details.</div>';
        if (selected) {
          const n = ps.inventory[selected];
          const b = BLOCK_BY_KEY[selected];
          detail = `<div class="idetail">
            <img src="${resIcon(selected) || ''}" alt="">
            <div class="grow">
              <b>${escapeHtml(resourceName(selected))}</b> <span class="muted">× ${fmt(n)}</span>
              <div class="muted">${RESOURCES[selected]?.item ? 'Ausrüstung' : `Wert ${fmt(resourceValue(selected))} ¢ pro Stück · zusammen <b class="credits">${fmt(resourceValue(selected) * n)} ¢</b>`}${b && b.tier ? ` · Härte ${b.tier}` : ''}</div>
              <div class="muted" style="font-size:12px">Fundort: ${escapeHtml(whereFound(selected))}</div>
            </div>
            <div class="stack" style="gap:4px">
              <button class="small" data-act="drop1">1 ablegen</button>
              <button class="small" data-act="dropAll">Alle ablegen</button>
            </div>
          </div>`;
        }
        return `<div class="inv-layout">
          <div class="inv-left">
            <div class="section-title">Werkzeuge</div>
            <div class="stack" style="gap:6px">${tools}</div>
            <div class="section-title" style="margin-top:14px">Ausrüstung</div>
            <div class="ggrid">${gear}</div>
            ${petRow(game)}
            <div class="section-title" style="margin-top:14px">Upgrades</div>
            <div class="chips">${ups.length ? ups.map(([k, l]) => `<span class="chip">${escapeHtml(UPGRADES[k]?.name || k)} ${l}</span>`).join('') : '<span class="muted" style="font-size:13px">Noch keine – siehe Shop.</span>'}</div>
            <div class="muted" style="font-size:12.5px;margin-top:10px">Reichweite ${fmtDec(st.reach)} m · Kraft ${fmtDec(st.power)}</div>
          </div>
          <div class="inv-right">
            <div class="row"><div class="section-title grow" style="margin:0">Rucksack</div><b class="${inv.full ? 'bad' : ''}">${inv.count} / ${inv.capacity}</b><span class="muted">· ${fmt(itemsValue(tradeable(ps.inventory)))} ¢</span></div>
            <div class="bar ${inv.full ? 'full' : ''}" style="margin:6px 0 10px"><div style="width:${pct}%"></div></div>
            <div class="section-title" style="margin:0 0 6px">Schnellleiste – Werkzeuge, Gegenstände und Blöcke hierher ziehen</div>
            ${hotRow(ps)}
            <div class="muted" style="font-size:12px;margin:4px 0 12px">Ziehen: in einen Slot legen · Maus darauf + Taste 1–9: direkt in diesen Slot · Slot herausziehen: leeren</div>
            ${slotGrid(ps.inventory, { selected, drag: true, hide: inHot })}
            ${detail}
          </div>
        </div>`;
      }
      if (t === 'storage') {
        const kits = Object.entries(eco.kits || {}).filter(([, n]) => n > 0).map(([k, n]) => `${n}× ${MACHINES[k].name}`);
        for (const k of STATION_KEYS) if (!game.state.base[k]) kits.push(`1× ${STATIONS[k].name}`);
        return `<div class="row" style="margin-bottom:10px"><div class="grow">Lagerwert <b class="credits">${fmt(itemsValue(eco.storage))} ¢</b> · Energiekerne <b>✦ ${eco.energyCores || 0}</b></div></div>
          <div class="sv-store">${store.html()}</div>
          <div class="section-title" style="margin-top:16px">Maschinen-Bausätze</div>
          ${kits.length ? `<div class="chips">${kits.map((t) => `<span class="chip">${escapeHtml(t)}</span>`).join('')}</div>` : '<p class="muted">Keine.</p>'}
          <p class="muted" style="font-size:13px">Einlagern, entnehmen & verkaufen am <b>Lager</b> in der Basis [E].</p>`;
      }
      if (t === 'filter') return pickupFilterHtml(ps);
      if (t === 'machines') return machinesOverview(game);
      if (t === 'prod') return productionHtml(game);
      const s = game.state.stats;
      const tile = (l, v, sub = '') => `<div class="tile"><div class="label">${l}</div><div class="tv">${v}</div>${sub ? `<div class="ts">${sub}</div>` : ''}</div>`;
      return `<div class="section-title">Du</div>
        <div class="tiles">
          ${tile('Abgebaut', fmt(ps.stats.blocksMined), 'Blöcke')}
          ${tile('Tiefster Punkt', `${fmt(ps.stats.deepest)} m`)}
          ${tile('Verkauft', `${fmt(ps.stats.earned)} ¢`)}
          ${tile('Spielzeit', `${Math.floor(ps.stats.playTimeS / 60)} min`)}
          ${tile('Sprünge', fmt(ps.stats.jumps || 0))}
          ${tile('Gesprengt', fmt(ps.stats.blasted || 0), 'Blöcke mit Dynamit')}
        </div>
        <div class="section-title">Welt (gemeinsam)</div>
        <div class="tiles">
          ${tile('Abgebaut', fmt(s.blocksMined || 0), 'alle Spieler')}
          ${tile('Maschinen', fmt(s.machineBlocks || 0), 'Blöcke abgebaut')}
          ${tile('Tiefster Punkt', `${fmt(s.deepest || 0)} m`)}
          ${tile('Verdient', `${fmt(eco.totalEarned || 0)} ¢`)}
          ${tile('Vermögen', `${fmt(netWorth(eco))} ¢`)}
          ${tile('Revision', fmt(game.state.meta.rev))}
        </div>`;
    },
    actions: {
      pet: (k) => {
        game.gear.taming.choose(k || null);
        game.ui.refresh();
      },
      hotsel: (i) => {
        game.playerState.hotSel = +i;
        game.sound.playFx('click', 0.6);
        game.ui.refresh();
      },
      pick: (k) => {
        selected = selected === k ? null : k;
        game.sound.playFx('click', 0.6);
        game.ui.refresh();
      },
      ...store.actions,
      mwp: (id) => {
        const m = game.state.machines.get(id);
        if (!m) return;
        const sz = MACHINES[m.type].size;
        game.net.sendToHost({ t: 'waypoint', op: 'add', n: MACHINES[m.type].name, x: m.x + Math.floor(sz / 2), y: m.baseY + 1, z: m.z + Math.floor(sz / 2) });
        game.ui.toast('Wegpunkt gesetzt – der Kompass zeigt den Weg.', 'good');
      },
      mopen: (id) => openMachine(game, id),
      mtog: (id) => {
        const m = game.state.machines.get(id);
        if (m) game.net.sendToHost({ t: 'mpower', id, off: !m.off });
        game.sound.playFx('click', 0.6);
      },
      drop1: () => dropItems(game, selected, 1),
      dropAll: () => dropItems(game, selected, game.playerState.inventory[selected] || 0),
      pfPreset: (k) => setPickupSkip(game, presetSkip(k)),
      pfKey: (k) => {
        const skip = game.playerState.pickupSkip || [];
        setPickupSkip(game, skip.includes(k) ? skip.filter((x) => x !== k) : [...skip, k]);
      },
      pfGroup: (g) => {
        const skip = game.playerState.pickupSkip || [];
        const keys = pickupKeys(g);
        const allOff = keys.every((k) => skip.includes(k));
        setPickupSkip(game, allOff ? skip.filter((k) => !keys.includes(k)) : [...skip, ...keys]);
      },
    },
  });
}

/** Aufnahme-Filter speichern und dem Host melden */
function setPickupSkip(game, list) {
  game.playerState.pickupSkip = sanitizeSkip(list);
  game.sendLoadout();
  game.sound.playFx('click', 0.6);
  game.ui.refresh();
}

/** Inhalt des Tabs „Aufnahme-Filter“ */
function pickupFilterHtml(ps) {
  const skip = new Set(ps.pickupSkip || []);
  const same = (a) => a.length === skip.size && a.every((k) => skip.has(k));
  const presets = Object.entries(PICKUP_PRESETS)
    .map(([k, p]) => `<button class="small ${same(presetSkip(k)) ? 'primary' : ''}" data-act="pfPreset" data-arg="${k}">${escapeHtml(p.name)}</button>`)
    .join('');
  const groups = PICKUP_GROUPS.map((g) => {
    const keys = pickupKeys(g.key);
    const off = keys.filter((k) => skip.has(k)).length;
    const chips = keys
      .map((k) => {
        const on = !skip.has(k);
        return `<button class="pf-item ${on ? 'on' : 'off'}" data-act="pfKey" data-arg="${k}" title="${escapeHtml(resourceName(k))}: ${on ? 'wird aufgenommen' : 'wird nicht aufgenommen'}"><img src="${resIcon(k) || ''}" alt=""><span>${escapeHtml(resourceName(k))}</span></button>`;
      })
      .join('');
    return `<div class="pf-group">
      <div class="row"><div class="section-title grow" style="margin:0">${escapeHtml(g.name)} <span class="muted">· ${keys.length - off} / ${keys.length} aktiv</span></div>
        <button class="small" data-act="pfGroup" data-arg="${g.key}">${off === keys.length ? 'Alle aufnehmen' : 'Keine aufnehmen'}</button></div>
      <div class="pf-grid">${chips}</div>
    </div>`;
  }).join('');
  return `<p class="muted" style="font-size:13px;margin-top:0">Lege fest, welche abgebauten Blöcke in deinen Rucksack kommen – praktisch beim Flächenabbau (3×3 / 5×5) und mit Dynamit. Ausgeschlossene Blöcke werden <b>nicht aufgenommen und bleiben auch nicht liegen</b>. Ausrüstung, Kisten und selbst gesetzte Blöcke bekommst du immer zurück.</p>
    <div class="row" style="gap:6px;margin-bottom:12px"><span class="muted">Schnellwahl:</span>${presets}</div>
    ${groups}`;
}

/** Items vor dem Spieler ablegen (bleiben als aufsammelbare Items liegen) */
export function dropItems(game, key, n) {
  if (!key || !(n > 0)) return;
  const have = game.playerState.inventory[key] || 0;
  n = Math.min(n, have);
  game.inventory.remove({ [key]: n });
  game.net.sendToHost({ t: 'dropItems', items: { [key]: n } });
  if (game.playerState.activeItem === key && !(game.playerState.inventory[key] > 0)) game.playerState.activeItem = null;
  game.drops?.suppressPickup?.(key, 3);
  game.sound.play('ui');
  game.ui.refresh();
}

/**
 * Auswahl-Tabelle zum Verkaufen (Verkaufsstation: aus dem Rucksack, Lager: aus dem gemeinsamen Lager)
 * grouped: nach Kategorien gegliedert und einklappbar (wie im Lager)
 * @param {() => Object<string, number>} stock  verkäuflicher Bestand
 */
function sellPicker(game, stock, { column, empty, hint, grouped = false }) {
  /** Auswahl: Ressource -> Anzahl, die verkauft werden soll */
  const sel = {};
  const clampSel = () => {
    const have = stock();
    for (const k of Object.keys(sel)) sel[k] = Math.max(0, Math.min(have[k] || 0, Math.floor(sel[k]) || 0));
  };
  const chosen = () => {
    clampSel();
    return Object.fromEntries(Object.entries(sel).filter(([, n]) => n > 0));
  };
  const clear = () => {
    for (const k of Object.keys(sel)) delete sel[k];
  };
  const render = () => {
    clampSel();
    const entries = Object.entries(stock()).sort((a, b) => resourceValue(b[0]) * b[1] - resourceValue(a[0]) * a[1]);
    if (!entries.length) return `<p class="muted">${empty}</p>`;
    const pick = chosen();
    const row = ([k, n]) => {
      const v = sel[k] || 0;
      return `<tr><td><img class="ci" src="${resIcon(k) || ''}" alt="">${escapeHtml(resourceName(k))}</td>
        <td class="num">${fmt(n)}</td>
        <td class="num muted">${fmt(itemsValue({ [k]: 1 }))} ¢</td>
        <td class="num"><div class="amount">
          <button class="small" data-act="add" data-arg="${k}:-10">−10</button><button class="small" data-act="add" data-arg="${k}:-1">−1</button>
          <input type="number" min="0" max="${n}" value="${v}" data-act="set" data-arg="${k}">
          <button class="small" data-act="add" data-arg="${k}:1">+1</button><button class="small" data-act="add" data-arg="${k}:10">+10</button>
          <button class="small" data-act="all" data-arg="${k}">Alle</button>
        </div></td>
        <td class="num">${v ? fmt(itemsValue({ [k]: v })) + ' ¢' : '<span class="muted">–</span>'}</td></tr>`;
    };
    const all = stock();
    const rows = grouped
      ? storeGroups(game.playerState, all)
          .map((g) => {
            const picked = Object.fromEntries(g.keys.filter((k) => sel[k] > 0).map((k) => [k, sel[k]]));
            return `<tr class="sv-row ${g.closed ? 'closed' : ''}"><td colspan="3"><div class="sv-head" data-act="cat" data-arg="${g.key}" title="${g.closed ? 'Aufklappen' : 'Zuklappen'}"><i class="sv-arrow"></i><img src="${resIcon(g.icon) || ''}" alt=""><b>${g.name}</b><span class="muted">${g.keys.length}</span></div></td>
              <td class="num"><button class="small" data-act="catAll" data-arg="${g.key}">${itemsCount(picked) ? 'Keine' : 'Alle'}</button></td>
              <td class="num">${itemsCount(picked) ? fmt(itemsValue(picked)) + ' ¢' : ''}</td></tr>${g.closed ? '' : g.keys.map((k) => row([k, all[k]])).join('')}`;
          })
          .join('')
      : entries.map(row).join('');
    return `<p class="muted" style="margin-top:0">${hint}</p>
      <table class="list sell-table"><tr><th>Ressource</th><th class="num">${column}</th><th class="num">Preis</th><th class="num">Verkaufen</th><th class="num">Erlös</th></tr>
      ${rows}</table>
      <div class="row" style="margin-top:14px"><div class="grow">Ausgewählt: <b>${fmt(itemsCount(pick))}</b> Blöcke
        <button class="small" data-act="selAll">Alles auswählen</button> <button class="small" data-act="selNone">Auswahl leeren</button></div>
        <div class="big credits">${fmt(itemsValue(pick))} ¢</div></div>`;
  };
  const actions = {
    add: (arg) => {
      const [k, d] = arg.split(':');
      sel[k] = (sel[k] || 0) + +d;
      game.sound.play('ui', 0.4);
      game.ui.refresh();
    },
    set: (k, el) => {
      sel[k] = +el.value;
      el.blur();
      game.ui.refresh();
    },
    all: (k) => {
      sel[k] = stock()[k] || 0;
      game.ui.refresh();
    },
    cat: (key) => {
      toggleCat(game.playerState, key);
      game.sound.playFx('click', 0.6);
      game.ui.refresh();
    },
    catAll: (key) => {
      const have = stock();
      const keys = storeGroups(game.playerState, have).find((g) => g.key === key)?.keys || [];
      const off = keys.some((k) => sel[k] > 0);
      for (const k of keys) sel[k] = off ? 0 : have[k];
      game.ui.refresh();
    },
    selAll: () => {
      Object.assign(sel, stock());
      game.ui.refresh();
    },
    selNone: () => {
      clear();
      game.ui.refresh();
    },
  };
  return { chosen, clear, render, actions };
}

/** Verkaufsstation [E] */
export function openSell(game, tab = 'sell') {
  if (!game.running) return; // Spiel ist vorbei: Eine Rückfrage war noch offen, als der Host beendet hat
  // Leitern & andere Ausrüstung werden nicht verkauft
  const inv = () => tradeable(game.playerState.inventory);
  const pick = sellPicker(game, inv, {
    column: 'Im Rucksack',
    empty: 'Keine Rohstoffe im Rucksack – geh graben!',
    hint: 'Wähle aus, was und wie viel du verkaufen willst. Erlöse fließen in die gemeinsame Kasse aller Spieler.',
  });
  game.ui.openPanel({
    key: 'sell',
    title: '💰 Verkaufsstation',
    live: true,
    tab,
    tabs: [
      { key: 'sell', label: 'Verkaufen' },
      { key: 'contracts', label: `Aufträge${openContracts(game) ? ` (${openContracts(game)})` : ''}` },
    ],
    render: (t) => {
      if (t === 'contracts') return renderContracts(game);
      return pick.render();
    },
    footer: (t) => {
      if (t === 'contracts') return '';
      const has = itemsCount(inv()) > 0;
      const any = itemsCount(pick.chosen()) > 0;
      return `<button data-act="deposit" ${any ? '' : 'disabled'}>Auswahl ins Lager</button>
        <button data-act="sellAll" ${has ? '' : 'disabled'}>Alles verkaufen</button>
        <button class="primary" data-act="sellSel" ${any ? '' : 'disabled'}>Auswahl verkaufen</button>`;
    },
    actions: {
      ...pick.actions,
      sellSel: () => {
        const items = game.inventory.claim(pick.chosen(), 'sold');
        if (!itemsCount(items)) return;
        game.net.sendToHost({ t: 'sell', items });
        pick.clear();
      },
      sellAll: () => {
        const items = game.inventory.claim(inv(), 'sold');
        if (itemsCount(items)) game.net.sendToHost({ t: 'sell', items });
      },
      deliver: async (id) => {
        const c = game.state.economy.contracts?.list.find((x) => x.id === id);
        if (!c || c.done) return;
        const have = Math.min(c.n, game.playerState.inventory[c.key] || 0);
        if (game.inventory.spare(c.key) < have) return; // schon unterwegs
        const fromStore = c.n - have;
        if (fromStore > 0) {
          // Lager gehört allen: nur mit ausdrücklicher Zustimmung dafür verwenden
          const name = escapeHtml(resourceName(c.key));
          const ok = await game.ui.confirm({
            title: 'Rohstoffe aus dem Lager verwenden?',
            html: `<p>Für diesen Auftrag fehlen dir <b>${fmt(fromStore)}× ${name}</b> im Rucksack.</p>
              <p>${have ? `${fmt(have)}× kommen aus deinem Rucksack, ` : ''}<b>${fmt(fromStore)}×</b> würden aus dem <b>gemeinsamen Lager</b> genommen (dort liegen ${fmt(game.state.economy.storage[c.key] || 0)}).</p>
              <p class="muted">Lohn: ${fmt(c.reward)} ¢ für die gemeinsame Kasse.</p>`,
            ok: 'Ja, Lager verwenden',
          });
          openSell(game, 'contracts');
          if (!ok) return;
        }
        if (have) game.inventory.claim({ [c.key]: have }, 'delivered');
        game.net.sendToHost({ t: 'deliver', id, have, useStorage: fromStore > 0 });
        game.sound.play('ui');
      },
      deposit: () => {
        const items = game.inventory.claim(pick.chosen(), 'deposited');
        if (!itemsCount(items)) return;
        game.net.sendToHost({ t: 'deposit', items });
        pick.clear();
      },
    },
  });
}

/** Anzahl offener Lieferaufträge */
function openContracts(game) {
  return (game.state.economy.contracts?.list || []).filter((c) => !c.done).length;
}

/** Auftragstafel */
function renderContracts(game) {
  const ct = game.state.economy.contracts;
  if (!ct?.list?.length) return '<p class="muted">Noch keine Aufträge – sie erscheinen in Kürze.</p>';
  const eco = game.state.economy;
  const day = game.day;
  const left = day ? Math.max(0, Math.round(((1 - day.p) * DAY_LEN) / 60)) : null;
  return `<p class="muted" style="margin-top:0">Kunden bestellen jeden Tag neue Rohstoffe – und zahlen deutlich mehr als beim normalen Verkauf.
      Geliefert wird aus deinem Rucksack. Fehlt etwas, kannst du – nach Rückfrage – den Rest aus dem gemeinsamen Lager nehmen.${left !== null ? ` Neue Aufträge in ca. <b>${left} min</b> (bei Sonnenaufgang).` : ''}</p>
    <div class="cards contracts">${ct.list
      .map((c) => {
        const inv = game.playerState.inventory[c.key] || 0;
        const store = eco.storage[c.key] || 0;
        const have = Math.min(c.n, inv + store);
        const ok = have >= c.n;
        const pct = Math.round((have / c.n) * 100);
        const plain = resourceValue(c.key) * c.n;
        const bonus = c.bonus ? Object.entries(c.bonus).map(([k, n]) => `${n}× ${escapeHtml(resourceName(k))}`).join(', ') : '';
        return `<div class="card contract ${c.done ? 'owned' : ''} tier-${c.tier}">
          <div class="ct-tier">${tierLabel(c.tier)}</div>
          <h3><img class="gear-ic" src="${resIcon(c.key) || ''}" alt="">${c.n}× ${escapeHtml(resourceName(c.key))}</h3>
          <div class="desc">${escapeHtml(c.client || '')}</div>
          <div class="stats">Lohn <b class="credits">${fmt(c.reward)} ¢</b> <span class="muted">(Verkauf: ${fmt(plain)} ¢)</span>${bonus ? `<br>Bonus: ${bonus}` : ''}</div>
          ${c.done ? `<div class="good">✓ Erfüllt${c.by ? ` von ${escapeHtml(c.by)}` : ''}</div>` : `<div class="bar"><div style="width:${pct}%"></div></div>
          <div class="muted" style="font-size:12px">Rucksack ${fmt(inv)} · Lager ${fmt(store)} · ${fmt(have)}/${fmt(c.n)}</div>
          <button class="${ok ? 'primary' : ''}" ${ok ? '' : 'disabled'} data-act="deliver" data-arg="${c.id}">${!ok ? 'Noch nicht genug' : inv >= c.n ? 'Liefern' : 'Liefern (mit Lager) …'}</button>`}
        </div>`;
      })
      .join('')}</div>
    <p class="muted" style="font-size:12px">Erfüllte Aufträge insgesamt: <b>${fmt(ct.done || 0)}</b></p>`;
}

/** Lager [E] – gemeinsame Lagerverwaltung: einlagern, entnehmen und verkaufen */
export function openStorage(game, tab = 'move') {
  if (!game.running) return; // Spiel ist vorbei: Eine Rückfrage war noch offen, als der Host beendet hat
  const stock = () => tradeable(game.state.economy.storage);
  const pick = sellPicker(game, stock, {
    column: 'Im Lager',
    grouped: true,
    empty: 'Das Lager ist leer.',
    hint: 'Verkaufe direkt aus dem gemeinsamen Lager. Metalle werden für Werkzeuge und Maschinen gebraucht – verkaufe sie nicht alle!',
  });
  const sell = (items) => {
    if (itemsCount(items)) game.net.sendToHost({ t: 'sellStorage', items });
  };
  const put = (all) => {
    const items = game.inventory.claim(all, 'deposited');
    if (itemsCount(items)) game.net.sendToHost({ t: 'deposit', items });
  };
  const take = (items) => {
    if (itemsCount(items)) game.net.sendToHost({ t: 'withdraw', items, room: game.inventory.free });
  };
  const store = storeControls(game, {
    items: () => game.state.economy.storage,
    put: (k) => put(tradeable({ [k]: game.playerState.inventory[k] || 0 })),
    take: (k) => take({ [k]: game.state.economy.storage[k] || 0 }),
  });
  game.ui.openPanel({
    key: 'storage',
    title: '📦 Gemeinsames Lager',
    cls: 'store-panel',
    afterRender: store.afterRender,
    onClose: store.onClose,
    live: true,
    tab,
    tabs: [
      { key: 'move', label: 'Einlagern & Entnehmen' },
      { key: 'sell', label: 'Verkaufen' },
    ],
    render: (t) => {
      if (t === 'sell') return pick.render();
      const eco = game.state.economy;
      const sel = store.selected();
      return `<div class="sv-layout">
        <div class="sv-bag"><div class="section-title">Dein Rucksack · ${fmt(game.inventory.count)}/${fmt(game.inventory.capacity)}</div>
          ${bagHtml(tradeable(game.playerState.inventory), sel?.side === 'bag' ? sel.key : null)}
          <p class="muted sv-help">Ziehen: umräumen, einlagern oder entnehmen<br>Shift + Klick: ganzer Stapel<br>Klick: Menge unten wählen</p></div>
        <div class="sv-store"><div class="section-title">Lager (alle Spieler) · ${fmt(itemsValue(eco.storage))} ¢</div>${store.html()}</div>
      </div>`;
    },
    footer: (t) => {
      if (t === 'sell')
        return `<button data-act="sellAll" ${itemsCount(stock()) ? '' : 'disabled'}>Lager komplett verkaufen</button>
          <button class="primary" data-act="sellSel" ${itemsCount(pick.chosen()) ? '' : 'disabled'}>Auswahl verkaufen</button>`;
      const eco = game.state.economy;
      const sel = store.selected();
      const dir = sel?.side === 'bag' ? 'put' : 'take';
      const info = sel
        ? `<img class="ci" src="${resIcon(sel.key) || ''}" alt=""><b>${escapeHtml(resourceName(sel.key))}</b><span class="muted">× ${fmt(sel.n)}</span>
          <span class="muted">${dir === 'put' ? 'Einlagern:' : 'Entnehmen:'}</span>${[1, 10, 64].filter((x) => x < sel.n).map((x) => `<button class="small" data-act="${dir}" data-arg="${sel.key}:${x}">${x}</button>`).join('')}
          <button class="small" data-act="${dir}" data-arg="${sel.key}:${sel.n}">Alle</button>`
        : '<span class="muted">Klicke auf einen Stapel, um eine Menge zu wählen.</span>';
      return `<div class="grow sv-pick">${info}</div>
        <button data-act="takeAll" ${itemsCount(eco.storage) ? '' : 'disabled'}>Alles entnehmen</button>
        <button class="primary" data-act="putAll" ${itemsCount(tradeable(game.playerState.inventory)) ? '' : 'disabled'}>Rucksack einlagern</button>`;
    },
    actions: {
      ...pick.actions,
      ...store.actions,
      sellSel: () => {
        sell(pick.chosen());
        pick.clear();
      },
      sellAll: async () => {
        const ok = await game.ui.confirm({
          title: 'Lager verkaufen?',
          html: `<p>Alle Rohstoffe und Metalle im gemeinsamen Lager werden für <b>${fmt(itemsValue(stock()))} ¢</b> verkauft.</p>
            <p class="muted">Mitspieler brauchen sie vielleicht für Werkzeuge und Maschinen.</p>`,
          ok: 'Verkaufen',
        });
        if (ok) sell(stock());
        openStorage(game, 'sell');
      },
      put: (arg) => {
        const [k, n] = arg.split(':');
        put({ [k]: Math.min(+n, game.playerState.inventory[k] || 0) });
      },
      take: (arg) => {
        const [k, n] = arg.split(':');
        take({ [k]: +n });
      },
      putAll: () => put(tradeable(game.playerState.inventory)),
      takeAll: () => {
        const items = {};
        for (const [k, n] of Object.entries(game.state.economy.storage)) if (n > 0) items[k] = n;
        take(items);
      },
    },
  });
}

/** Übersicht aller Maschinen: Status, Strom, Füllstände, Wegpunkt */
/** Produktionsübersicht: Strom, Waren pro Minute, Engpässe */
function productionHtml(game) {
  const list = [...game.state.machines.values()].filter((m) => MACHINES[m.type]);
  const g = gridSummary(game.state.machines);
  const tile = (l, v, sub = '', cls = '') => `<div class="tile"><div class="label">${l}</div><div class="tv ${cls}">${v}</div>${sub ? `<div class="ts">${sub}</div>` : ''}</div>`;
  const stat = Object.entries(game.state.prod || {});
  const money = stat.reduce((s, [k, e]) => s + e[2] * resourceValue(k), 0);
  const rows = stat
    .map(([k, [made, used, sold]]) => ({ k, made, used, sold, net: made - used - sold }))
    .sort((a, b) => b.made + b.used + b.sold - (a.made + a.used + a.sold));
  // Engpässe: gleiche Gründe zusammenfassen, häufigste zuerst
  const why = new Map();
  const nets = powerNetworks(game.state.machines);
  for (const m of list) {
    const p = machinePower(game.state.machines, m, nets);
    const r = m.status === 'blocked' ? m.reason : m.status === 'active' && p.speed <= 0 && p.reason ? p.reason : m.status === 'active' && p.mode === 'grid' && p.ratio < 0.99 ? 'Zu wenig Strom – läuft gedrosselt' : '';
    if (!r) continue;
    const key = `${m.type}|${r}`;
    if (!why.has(key)) why.set(key, { m, r, n: 0 });
    why.get(key).n++;
  }
  const n1 = (v) => (v ? fmtDec(v) : '–');
  return `<div class="tiles">
      ${tile('Strom', `${fmtDec(g.supply)} kW`, `Bedarf ${fmtDec(g.demand)} kW`, g.demand > g.supply + 0.01 ? 'bad' : 'good')}
      ${tile('Batterien', g.capacity ? `${Math.round((g.stored / g.capacity) * 100)} %` : '–', g.capacity ? (g.flow > 0.05 ? 'laden' : g.flow < -0.05 ? 'geben ab' : 'in Ruhe') : 'keine gebaut')}
      ${tile('Verkauf per Band', `${fmt(Math.round(money))} ¢`, 'pro Minute')}
    </div>
    <div class="section-title">Engpässe</div>
    ${why.size ? `<table class="list">${[...why.values()].sort((a, b) => b.n - a.n).slice(0, 8).map((w) => `<tr><td><span class="warn">●</span> <b>${w.n > 1 ? w.n + '× ' : ''}${escapeHtml(MACHINES[w.m.type].name)}</b><br><span class="small-note">${escapeHtml(w.r)}</span></td><td class="num"><button class="small" data-act="mopen" data-arg="${w.m.id}">Details</button></td></tr>`).join('')}</table>` : '<p class="good">Alles läuft – kein Engpass.</p>'}
    <div class="section-title">Waren pro Minute</div>
    ${rows.length ? `<table class="list prod-table"><tr class="muted"><td>Ware</td><td class="num">hergestellt</td><td class="num">verbraucht</td><td class="num">verkauft</td><td class="num">Bilanz</td></tr>${rows.map((r) => `<tr><td><img class="ci" src="${resIcon(r.k) || ''}" alt="">${escapeHtml(resourceName(r.k))}</td><td class="num">${n1(r.made)}</td><td class="num">${n1(r.used)}</td><td class="num">${n1(r.sold)}</td><td class="num ${r.net < 0 ? 'bad' : 'good'}">${r.net > 0 ? '+' : r.net < 0 ? '−' : ''}${fmtDec(Math.abs(r.net))}</td></tr>`).join('')}</table>` : '<p class="muted">In der letzten Minute wurde nichts hergestellt.</p>'}`;
}

function machinesOverview(game) {
  const list = [...game.state.machines.values()].filter((m) => MACHINES[m.type] && MACHINES[m.type].kind !== 'pole');
  if (!list.length) return '<p class="muted">Noch keine Maschinen – Bausätze gibt es im Shop (Reiter „Maschinen“), aufstellen mit [B].</p>';
  const p = game.player.pos;
  const order = { blocked: 0, active: 1, done: 2 };
  list.sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  const poles = game.state.machines.size - list.length;
  return `<p class="muted" style="margin-top:0">${list.length} Maschinen${poles ? ` · ${poles} Strommasten` : ''}. Probleme stehen oben.</p>
    <div class="remote ${isResearched('remote') ? 'on' : ''}">${iconImg('m_terminal')}<div>${isResearched('remote')
      ? '<b>Fernsteuerung aktiv</b><span>Unter „Steuern“ könnt ihr jede Maschine von hier aus be- und entladen.</span>'
      : '<b>Fernsteuerung noch nicht erforscht</b><span>Ein- und Ausschalten geht schon von hier. Be- und entladen von überall schaltet ihr im Shop unter „Forschung“ frei.</span>'}</div></div>
    <table class="list mach-table">${list
      .map((m) => {
        const dist = Math.round(Math.hypot(m.x - p.x, m.baseY - p.y, m.z - p.z));
        const dot = m.status === 'active' ? 'good' : m.status === 'blocked' ? 'warn' : 'muted';
        return `<tr>
          <td><span class="${dot}">●</span> <b>${escapeHtml(MACHINES[m.type].name)}</b> <span class="muted">Stufe ${m.level || 0}${m.ug ? ' · unter Tage' : ''}</span><br>
            <span class="small-note">${machineBrief(game, m) || '<span class="good">läuft</span>'}</span></td>
          <td class="num muted">${dist} m</td>
          <td class="num" style="white-space:nowrap"><button class="small" data-act="mwp" data-arg="${m.id}" title="Wegpunkt setzen">📍</button> ${['rocket', 'switch', 'tank'].includes(MACHINES[m.type].kind) ? '' : `<button class="small ${m.off ? '' : 'primary'}" data-act="mtog" data-arg="${m.id}" title="${m.off ? 'Einschalten' : 'Ausschalten'}">⏻</button> `}<button class="small" data-act="mopen" data-arg="${m.id}">${isResearched('remote') ? 'Steuern' : 'Details'}</button></td>
        </tr>`;
      })
      .join('')}</table>`;
}
