/**
 * Detailansicht einer Maschine: Status, Tiefe, Ausbeute, Upgrade und Abbau.
 */
import { machineStats, MACHINES, gridInfo, machineDemand } from '../machines/MachineRegistry.js';
import { RECIPES, RECIPE_BY_KEY, recipeGain } from '../machines/Smelting.js';
import { resourceName, resourceValue } from '../world/BlockRegistry.js';
import { resIcon } from './InventoryUI.js';
import { fmt, fmtDec, escapeHtml } from '../core/util.js';

export function openMachine(game, machineId) {
  const m0 = game.state.machines.get(machineId);
  if (m0 && MACHINES[m0.type]?.kind === 'smelter') return openSmelter(game, machineId);
  if (m0 && MACHINES[m0.type]?.kind === 'generator') return openGenerator(game, machineId);
  game.ui.openPanel({
    key: 'machine',
    title: '⚙️ Maschine',
    narrow: true,
    live: true,
    render: () => {
      const m = game.state.machines.get(machineId);
      if (!m) return '<p class="muted">Diese Maschine existiert nicht mehr.</p>';
      const st = machineStats(m);
      const unpowered = m.status === 'active' && !gridInfo(game.state.machines).supply;
      const statusTxt = unpowered ? '<span class="bad">● kein Strom</span> – Windrad oder Kohlegenerator bauen' : m.status === 'active' ? '<span class="good">● arbeitet</span>' : m.status === 'blocked' ? `<span class="warn">● blockiert</span> – ${escapeHtml(m.reason)}` : `<span class="muted">● fertig</span> – ${escapeHtml(m.reason)}`;
      return `<h3 style="margin:0 0 6px">${escapeHtml(st.def.name)} <span class="muted" style="font-weight:400">Stufe ${m.level || 0}</span></h3>
        <div class="muted" style="font-size:13px;margin-bottom:10px">${escapeHtml(st.def.desc)}</div>
        <table class="list">
          <tr><td>Status</td><td class="num">${statusTxt}</td></tr>
          <tr><td>Arbeitstiefe</td><td class="num">${m.baseY - m.headY} m (max. ${st.def.maxDepth} m)</td></tr>
          <tr><td>Abgebaute Blöcke</td><td class="num">${fmt(m.mined || 0)}</td></tr>
          <tr><td>Abbaukraft</td><td class="num">${st.power.toFixed(1)} HP/s</td></tr>
          <tr><td>Härtestufe</td><td class="num">${st.tier}${st.tier >= st.def.maxTier ? ' (max.)' : ''}</td></tr>
          <tr><td>Strombedarf</td><td class="num">${powerTxt(game, m)}</td></tr>
          <tr><td>Aufgestellt von</td><td class="num">${escapeHtml(m.placedBy || '–')}</td></tr>
        </table>
        <p class="muted" style="font-size:13px">Ausbeute geht direkt ins gemeinsame Lager. Upgrades: +60 % Kraft, +1 Härtestufe je 2 Stufen.</p>`;
    },
    footer: () => {
      const m = game.state.machines.get(machineId);
      if (!m) return '';
      const st = machineStats(m);
      const can = game.state.economy.credits >= st.upgradeCost && (m.level || 0) < 10;
      return `<button class="danger" data-act="remove">Abbauen (Bausatz zurück)</button>
        <button class="primary" data-act="upgrade" ${can ? '' : 'disabled'}>Upgrade · ${fmt(st.upgradeCost)} ¢</button>`;
    },
    actions: {
      upgrade: () => {
        game.net.sendToHost({ t: 'upgradeMachine', id: machineId });
        game.sound.play('ui');
      },
      remove: () => {
        game.net.sendToHost({ t: 'removeMachine', id: machineId });
        game.ui.closePanel();
      },
    },
  });
}

const ing = (items) =>
  Object.entries(items)
    .map(([k, n]) => `${n}× ${escapeHtml(resourceName(k))}`)
    .join(' + ');

/** Schmelzofen: Rezeptwahl, Status, Upgrade */
function openSmelter(game, machineId) {
  const footer = () => {
    const m = game.state.machines.get(machineId);
    if (!m) return '';
    const st = machineStats(m);
    const can = game.state.economy.credits >= st.upgradeCost && (m.level || 0) < 10;
    return `<button class="danger" data-act="remove">Abbauen (Bausatz zurück)</button>
      <button class="primary" data-act="upgrade" ${can ? '' : 'disabled'}>Schneller · ${fmt(st.upgradeCost)} ¢</button>`;
  };
  game.ui.openPanel({
    key: 'machine',
    title: '🔥 Schmelzofen',
    live: true,
    render: () => {
      const m = game.state.machines.get(machineId);
      if (!m) return '<p class="muted">Dieser Ofen existiert nicht mehr.</p>';
      const st = machineStats(m);
      const storage = game.state.economy.storage;
      const choice = m.recipe || 'auto';
      const cur = m.cur && RECIPE_BY_KEY[m.cur];
      const statusTxt = m.status === 'active' && !gridInfo(game.state.machines).supply
        ? '<span class="bad">● kein Strom</span> – Windrad oder Kohlegenerator bauen'
        : m.status === 'active'
          ? `<span class="good">● schmilzt</span>${cur ? ` – ${escapeHtml(resourceName(cur.key))}` : ''}`
          : `<span class="warn">● wartet</span> – ${escapeHtml(m.reason || '')}`;
      const can = (r) => Object.entries(r.in).every(([k, n]) => (storage[k] || 0) >= n);
      const batches = (r) => Math.min(...Object.entries(r.in).map(([k, n]) => Math.floor((storage[k] || 0) / n)));
      return `<p class="muted" style="margin-top:0">Der Ofen holt sich Erze und Kohle selbst aus dem <b>gemeinsamen Lager</b> und legt die Barren dort wieder ab.
          Bringt also Erz und Kohle ins Lager (Taste <span class="key">E</span> am Lager oder Rohrpost). Barren verkauft ihr wie Rohstoffe – mit rund 40 % Aufschlag.</p>
        <table class="list">
          <tr><td>Status</td><td class="num">${statusTxt}</td></tr>
          <tr><td>Dauer pro Durchgang</td><td class="num">${fmtDec(st.cycle)} s · Stufe ${m.level || 0}</td></tr>
          <tr><td>Hergestellte Barren</td><td class="num">${fmt(m.mined || 0)}</td></tr>
          <tr><td>Strombedarf</td><td class="num">${powerTxt(game, m)}</td></tr>
          <tr><td>Kohle im Lager</td><td class="num">${fmt(storage.coal || 0)}</td></tr>
          ${m.input && Object.keys(m.input).length ? `<tr><td>Per Förderband angeliefert</td><td class="num">${ing(m.input)}</td></tr>` : ''}
        </table>
        <p class="muted small-note">Tipp: Ein Förderband, das vom Ofen wegführt, nimmt die Barren mit. Bänder, die in den Ofen laufen, liefern Erz und Kohle direkt an.</p>
        <div class="section-title" style="margin-top:14px">Rezept</div>
        <div class="recipes">
          <button class="recipe ${choice === 'auto' ? 'active' : ''}" data-act="recipe" data-arg="auto">
            <span class="r-name">⚙ Automatisch</span><span class="r-in muted">wählt das lohnendste Rezept, für das alles im Lager ist</span></button>
          ${RECIPES.map(
            (r) => `<button class="recipe ${choice === r.key ? 'active' : ''} ${can(r) ? '' : 'dim'}" data-act="recipe" data-arg="${r.key}">
              <span class="r-name"><img src="${resIcon(r.key) || ''}" alt="">${r.out > 1 ? r.out + '× ' : ''}${escapeHtml(resourceName(r.key))}</span>
              <span class="r-in muted">${ing(r.in)}</span>
              <span class="r-val">${fmt(resourceValue(r.key) * r.out)} ¢ <small class="good">+${fmt(recipeGain(r))}</small>${can(r) ? ` <small class="muted">· ${fmt(batches(r))}× möglich</small>` : ''}</span>
            </button>`,
          ).join('')}
        </div>`;
    },
    footer,
    actions: {
      recipe: (r) => {
        game.net.sendToHost({ t: 'machineRecipe', id: machineId, recipe: r });
        game.sound.play('ui');
      },
      upgrade: () => {
        game.net.sendToHost({ t: 'upgradeMachine', id: machineId });
        game.sound.play('ui');
      },
      remove: () => {
        game.net.sendToHost({ t: 'removeMachine', id: machineId });
        game.ui.closePanel();
      },
    },
  });
}

/** Strombedarf + aktueller Netz-Bonus */
function powerTxt(game, m) {
  const gr = gridInfo(game.state.machines);
  const pct = Math.round(gr.ratio * 100);
  return `${fmtDec(machineDemand(m))} kW · ${gr.supply ? `<span class="${pct >= 100 ? 'good' : 'warn'}">Versorgung ${pct} %</span>` : '<span class="bad">kein Strom</span>'}`;
}

const fmtSec = (s) => (s >= 60 ? `${+(s / 60).toFixed(1)} min` : `${s} s`);
/** Restzeit als m:ss */
const fmtClock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} min`;

/** Generator / Windrad */
function openGenerator(game, machineId) {
  game.ui.openPanel({
    key: 'machine',
    title: '⚡ Stromerzeugung',
    narrow: true,
    live: true,
    render: () => {
      const m = game.state.machines.get(machineId);
      if (!m) return '<p class="muted">Diese Maschine existiert nicht mehr.</p>';
      const st = machineStats(m);
      const gr = gridInfo(game.state.machines);
      const statusTxt = m.status === 'active' ? '<span class="good">● liefert Strom</span>' : `<span class="warn">● steht</span> – ${escapeHtml(m.reason || '')}`;
      return `<h3 style="margin:0 0 6px">${escapeHtml(st.def.name)} <span class="muted" style="font-weight:400">Stufe ${m.level || 0}</span></h3>
        <div class="muted" style="font-size:13px;margin-bottom:10px">${escapeHtml(st.def.desc)}</div>
        <table class="list">
          <tr><td>Status</td><td class="num">${statusTxt}</td></tr>
          <tr><td>Leistung</td><td class="num">${fmtDec(st.kw)} kW</td></tr>
          ${st.def.fuelless ? '' : `<tr><td>Brennstoff</td><td class="num">1 Kohle je ${fmtSec(st.def.burn)} · noch ${m.status === 'active' ? fmtClock(m.fuel || 0) : '–'}</td></tr>
          <tr><td>Kohle im Lager</td><td class="num">${fmt(game.state.economy.storage.coal || 0)}${m.input?.coal ? ` · ${fmt(m.input.coal)} per Band` : ''}</td></tr>
          <tr><td>Verbrannt</td><td class="num">${fmt(m.burned || 0)} Kohle</td></tr>`}
          <tr><td>Netz gesamt</td><td class="num">${fmtDec(gr.supply)} kW Erzeugung / ${fmtDec(gr.demand)} kW Bedarf</td></tr>
          <tr><td>Versorgung</td><td class="num"><b class="${gr.ratio >= 1 ? 'good' : 'warn'}">${Math.round(gr.ratio * 100)} %</b></td></tr>
        </table>
        <p class="muted small-note">Maschinen brauchen Strom: Ohne Netz stehen sie, bei teilweiser Versorgung laufen sie anteilig langsamer. Offline laufen Windräder weiter, Kohlegeneratoren solange die Kohle im Lager reicht.</p>`;
    },
    footer: () => {
      const m = game.state.machines.get(machineId);
      if (!m) return '';
      const st = machineStats(m);
      const can = game.state.economy.credits >= st.upgradeCost && (m.level || 0) < 10;
      return `<button class="danger" data-act="remove">Abbauen (Bausatz zurück)</button>
        <button class="primary" data-act="upgrade" ${can ? '' : 'disabled'}>+40 % Leistung · ${fmt(st.upgradeCost)} ¢</button>`;
    },
    actions: {
      upgrade: () => {
        game.net.sendToHost({ t: 'upgradeMachine', id: machineId });
        game.sound.play('ui');
      },
      remove: () => {
        game.net.sendToHost({ t: 'removeMachine', id: machineId });
        game.ui.closePanel();
      },
    },
  });
}
