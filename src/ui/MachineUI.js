/**
 * Detailansicht einer Maschine: Status, Strom (Netz oder Akku), Slots, Upgrade und Abbau.
 * Slots funktionieren wie in Satisfactory: Kohle, Erze und Akkus füllt ihr von Hand
 * (aus dem Rucksack oder dem Lager) oder per Förderband ein, Barren & Akkus nehmt ihr heraus.
 */
import { PICKUP_GROUPS, PICKUP_PRESETS, pickupAllowed, pickupKeys, presetSkip } from '../player/PickupFilter.js';
import { machineStats, machineSpent, MACHINES, machineDemand, upgradeHelps, hasStore, storeCap, storeUsed, storeUpgradeCost, STORE_MAX, BELT_FILTERS, tankCap, upgradable, batteryCap, batteryKw, DRILL_HEADS, HEAD_MIN_LEVEL, HEAD_POWER } from '../machines/MachineRegistry.js';
import { windSpeed, solarFactor, WIND_CUT_IN } from '../world/WeatherState.js';
import { RECIPE_BY_KEY, recipeGain, recipesFor, haveOf, groupKeys } from '../machines/Smelting.js';
import { FLUID_NAMES, COOL_LPS, COOL_BOOST, coolable, pumpRate } from '../machines/FluidNet.js';
import { machinePower, burns, fuelOf, FUEL_SLOT, slotSpec, batCap, REACH, wallboxKw, generatorKw, powerNetworks } from '../machines/Power.js';
import { resourceName, resourceValue } from '../world/BlockRegistry.js';
import { resIcon } from './InventoryUI.js';
import { sourcesHtml } from './SourcesUI.js';
import { itemIcon, iconImg } from './Icons.js';
import { fmt, fmtDec, escapeHtml } from '../core/util.js';
import { missingFor, costLabel } from '../resources/Economy.js';
import { ROCKET_STAGES, FUEL_CAP, FUEL_TRIP, SEATS, rocketReady, countdownLeft } from '../machines/Rocket.js';
import { PLANETS, travelBlocker } from '../progression/PlanetManager.js';

const fmtSec = (s) => (s >= 60 ? `${+(s / 60).toFixed(1)} min` : `${s} s`);
/** Restzeit als m:ss */
const fmtClock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} min`;
const icon = (k) => `<img class="ci" src="${resIcon(k) || itemIcon(k) || ''}" alt="">`;

/**
 * Maschine abbauen ([X] oder im Fenster). Der Bausatz kommt zurück. Was in Ausbaustufen, Speicher und Bohrköpfen steckt, ist weg:
 * Dann vorher fragen, bei einer voll ausgebauten Anlage sind das Hunderte Millionen.
 * @returns {Promise<boolean>} false = doch nicht abbauen
 */
export async function removeMachine(game, id) {
  const m = game.state.machines.get(id);
  if (!m) return true;
  const heads = DRILL_HEADS.slice(0, m.head || 0).reduce((n, h) => n + (h.cost.credits || 0), 0);
  const lost = machineSpent(m).credits - machineSpent({ type: m.type }).credits + heads;
  if (lost > 0) {
    const ok = await game.ui.confirm({
      title: 'Ausgebaute Maschine abbauen?',
      html: `<p><b>${escapeHtml(MACHINES[m.type].name)}</b></p><p>Der Bausatz kommt zurück ins Lager. Die Verbesserungen für <b>${fmt(lost)} ¢</b> gehen dabei verloren.</p>`,
      ok: 'Trotzdem abbauen',
      danger: true,
    });
    if (!ok) return false;
  }
  game.net.sendToHost({ t: 'removeMachine', id });
  return true;
}

export function openMachine(game, machineId) {
  const m0 = game.state.machines.get(machineId);
  const kind = m0 && MACHINES[m0.type]?.kind;
  const title = { alloy: '🔥 Legierungsofen', saw: '🪚 Kreissäge', mason: '🧱 Steinmetz', assembly: '⚙ Montagewerk', fuel: '⛽ Treibstoff-Raffinerie' }[MACHINES[m0?.type]?.recipes] || (kind === 'rocket' ? `🚀 ${MACHINES[m0.type].name}` : null) || { pump: '💧 Pumpe', tank: '🛢 Tank', terminal: '💰 Verkaufsterminal', lamp: '💡 Lampe', switch: '💡 Lichtschalter', teleporter: '🌀 Teleporter', smelter: '🔥 Schmelzofen', generator: '⚡ Stromerzeugung', pole: '🔌 Strommast', wallbox: '🔋 Wallbox', battery: '🔋 Batteriespeicher' }[kind] || '⚙️ Maschine';
  game.ui.openPanel({
    key: 'machine',
    title,
    icon: m0 ? iconImg('m_' + m0.type) : '',
    narrow: kind !== 'smelter',
    live: true,
    render: () => {
      const m = game.state.machines.get(machineId);
      if (!m) return '<p class="muted">Diese Maschine existiert nicht mehr.</p>';
      if (kind === 'pole') return poleHtml(game, m);
      if (kind === 'rocket') return rocketHtml(game, m);
      if (kind === 'tank') return tankHtml(game, m);
      if (kind === 'switch') return switchHtml(m);
      const ctl = powerCtlHtml(m, kind);
      if (kind === 'pump') return ctl + pumpHtml(game, m);
      if (kind === 'terminal') return ctl + terminalHtml(game, m);
      if (kind === 'lamp') return ctl + lampHtml(game, m);
      if (kind === 'teleporter') return ctl + teleporterHtml(game, m);
      if (kind === 'smelter') return ctl + smelterHtml(game, m);
      if (kind === 'generator') return ctl + generatorHtml(game, m);
      if (kind === 'wallbox') return ctl + wallboxHtml(game, m);
      if (kind === 'battery') return ctl + gridBatteryHtml(game, m);
      return ctl + minerHtml(game, m);
    },
    footer: () => {
      const m = game.state.machines.get(machineId);
      if (!m) return '';
      const st = machineStats(m);
      if (kind !== 'rocket' && !upgradable(m)) return '<button class="danger" data-act="remove">Abbauen (Bausatz zurück)</button>';
      if (kind === 'rocket') return (m.stage || 0) ? '' : '<button class="danger" data-act="remove">Abbauen (Bausatz zurück)</button>';
      const lvl = m.level || 0,
        more = lvl < 10 && upgradeHelps(m),
        can = more && game.state.economy.credits >= st.upgradeCost;
      const label = { smelter: '+50 % Tempo', generator: '+40 % Leistung', wallbox: '+40 % Ladeleistung', battery: '+50 % Speicher', pump: '+40 % Fördermenge', tank: '+50 % Fassungsvermögen' }[kind] || (more && machineStats({ ...m, level: lvl + 1 }).power < st.power * 1.9 ? 'Mehr Kraft' : 'Doppelte Kraft');
      return `<button class="danger" data-act="remove">Abbauen (Bausatz zurück)</button>
        <button class="primary" data-act="upgrade" ${can ? '' : 'disabled'}>${more ? `${label} · ${fmt(st.upgradeCost)} ¢` : 'Voll ausgebaut'}</button>`;
    },
    actions: {
      rstage: () => game.net.sendToHost({ t: 'rstage', id: machineId }),
      rfuel: () => game.net.sendToHost({ t: 'rfuel', id: machineId, have: game.inventory.claim({ rocket_fuel: game.playerState.inventory.rocket_fuel || 0 }, 'rfueled').rocket_fuel || 0 }),
      rdest: (k) => game.net.sendToHost({ t: 'rdest', id: machineId, planet: k }),
      rseat: (on) => {
        game.net.sendToHost({ t: 'rseat', id: machineId, on: on === '1' });
      },
      rlaunch: () => game.net.sendToHost({ t: 'rlaunch', id: machineId }),
      power: () => {
        const m = game.state.machines.get(machineId);
        if (m) game.net.sendToHost({ t: 'mpower', id: machineId, off: !m.off });
        game.sound.play('ui');
      },
      port: (id) => game.net.sendToHost({ t: 'mport', id: machineId, to: id }),
      label: (_, el) => game.net.sendToHost({ t: 'mlabel', id: machineId, label: el.value }),
      prio: (p) => {
        game.net.sendToHost({ t: 'mpower', id: machineId, prio: +p });
        game.sound.play('ui');
      },
      upgrade: () => {
        game.net.sendToHost({ t: 'upgradeMachine', id: machineId });
        game.sound.play('ui');
      },
      head: () => {
        game.net.sendToHost({ t: 'mhead', id: machineId });
        game.sound.play('ui');
      },
      remove: async () => {
        if (await removeMachine(game, machineId)) game.ui.closePanel();
        else if (game.running) openMachine(game, machineId);
      },
      recipe: (r) => {
        game.net.sendToHost({ t: 'machineRecipe', id: machineId, recipe: r });
        game.sound.play('ui');
      },
      // arg = key:n:src  (src = inv | storage)
      put: (arg) => {
        const [k, n, src] = String(arg).split(':');
        const have = src === 'storage' ? game.state.economy.storage[k] || 0 : game.inventory.spare(k);
        const amount = Math.min(n === 'all' ? have : +n, have);
        if (amount > 0) {
          if (src !== 'storage') game.inventory.claim({ [k]: amount }, 'slotPut');
          game.net.sendToHost({ t: 'mslot', id: machineId, op: 'put', key: k, n: amount, src });
        }
        game.sound.playFx(amount > 0 ? 'slotin' : 'click');
      },
      storeUp: () => {
        game.net.sendToHost({ t: 'mstore', id: machineId, op: 'upgrade' });
        game.sound.play('ui');
      },
      beltFilter: (f) => {
        game.net.sendToHost({ t: 'mstore', id: machineId, op: 'filter', filter: f });
        game.sound.play('ui');
      },
      keepAll: () => {
        game.net.sendToHost({ t: 'mstore', id: machineId, op: 'keepAll' });
        game.sound.play('ui');
      },
      purge: () => {
        game.net.sendToHost({ t: 'mstore', id: machineId, op: 'purge' });
        game.sound.play('ui');
      },
      keepPreset: (k) => sendKeep(game, machineId, presetSkip(k)),
      keepKey: (k) => {
        const skip = game.state.machines.get(machineId)?.keepSkip || [];
        sendKeep(game, machineId, skip.includes(k) ? skip.filter((x) => x !== k) : [...skip, k]);
      },
      keepGroup: (g) => {
        const skip = game.state.machines.get(machineId)?.keepSkip || [];
        const keys = pickupKeys(g);
        sendKeep(game, machineId, keys.every((k) => skip.includes(k)) ? skip.filter((k) => !keys.includes(k)) : [...skip, ...keys]);
      },
      ship: () => {
        const balloon = game.tubeBlocked(game.state.machines.get(machineId)?.y);
        if (balloon && (!(game.inventory.spare('balloon') > 0) || game.pneumaticT > 0)) return;
        if (balloon) game.pneumaticT = 4;
        game.net.sendToHost({ t: 'mstore', id: machineId, op: 'ship', balloon });
        game.sound.play('ui');
      },
      takeAll: () => {
        const m = game.state.machines.get(machineId);
        let room = game.inventory.free;
        for (const [k, n] of Object.entries(m?.out || {})) {
          if (!(n > 0) || room <= 0) continue;
          game.net.sendToHost({ t: 'mslot', id: machineId, op: 'take', key: k, n, room });
          room -= n;
        }
        game.sound.playFx('slotout');
      },
      take: (arg) => {
        const [k, n] = String(arg).split(':');
        game.net.sendToHost({ t: 'mslot', id: machineId, op: 'take', key: k, n: n === 'all' ? 1e9 : +n, room: game.inventory.free });
        game.sound.playFx('slotout');
      },
    },
  });
}

/**
 * Schnell-Transfer (Shift+E): alles Passende aus dem Rucksack einfüllen und den Ausgang
 * (Barren, Akkus) in den Rucksack nehmen.
 */
export function quickTransfer(game, machineId) {
  const m = game.state.machines.get(machineId);
  if (!m) return;
  const spec = slotSpec(m);
  const inv = game.playerState.inventory;
  const put = [];
  for (const k of Object.keys(inv)) {
    const cap = spec.accepts(k),
      have = game.inventory.spare(k);
    if (!cap || !(have > 0)) continue;
    const n = Math.min(have, cap - (m.slots?.[k] || 0));
    if (n > 0) {
      game.inventory.claim({ [k]: n }, 'slotPut');
      game.net.sendToHost({ t: 'mslot', id: machineId, op: 'put', key: k, n, src: 'inv' });
      put.push(`${n}× ${resourceName(k)}`);
    }
  }
  const took = [];
  for (const [k, n] of Object.entries(m.out || {})) {
    if (!(n > 0)) continue;
    game.net.sendToHost({ t: 'mslot', id: machineId, op: 'take', key: k, n, room: game.inventory.free });
    took.push(`${n}× ${resourceName(k)}`);
  }
  if (!put.length && !took.length) {
    game.ui.toast(spec.any ? 'Nichts Passendes im Rucksack und der Ausgang ist leer.' : 'Diese Maschine hat keine Slots.', 'warn');
    return;
  }
  game.sound.playFx(put.length ? 'slotin' : 'slotout');
  game.ui.toast([put.length ? 'Eingefüllt: ' + put.join(', ') : '', took.length ? 'Entnommen: ' + took.join(', ') : ''].filter(Boolean).join(' · '), 'good');
}

// ------------------------------------------------------------------ Bausteine

/** Ein/Aus-Schalter und Strom-Vorrang (nur Verbraucher am Netz) */
function powerCtlHtml(m, kind) {
  const off = !!m.off;
  const consumer = kind !== 'generator' && kind !== 'battery';
  const cool = coolable(m.type) ? coolHtml(m) : '';
  const prio = m.prio === 1 || m.prio === 3 ? m.prio : 2;
  const tips = { 1: 'Wird bei Strommangel zuerst versorgt', 2: 'Standard', 3: 'Bekommt bei Strommangel als Letzte Strom' };
  const prioHtml =
    consumer && !m.ug
      ? `<span class="muted">Vorrang</span>${[[1, 'Hoch'], [2, 'Normal'], [3, 'Niedrig']].map(([p, n]) => `<button class="small ${prio === p ? 'primary' : ''}" data-act="prio" data-arg="${p}" title="${tips[p]}">${n}</button>`).join('')}`
      : '';
  return `<div class="mc-power" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px">
    <button class="small ${off ? '' : 'primary'}" data-act="power" title="${off ? 'Maschine wieder einschalten' : 'Maschine anhalten – verbraucht dann keinen Strom und keinen Brennstoff'}">⏻ ${off ? 'Aus · Einschalten' : 'An · Ausschalten'}</button>
    <span style="flex:1"></span>${prioHtml}</div>${cool}`;
}

/** Wasserkühlung einer Abbau- oder Verarbeitungsmaschine */
function coolHtml(m) {
  const pct = Math.round((COOL_BOOST - 1) * 100);
  return `<div class="mc-cool ${m.cooled ? 'on' : ''}">💧 ${m.cooled ? `<b>Wassergekühlt</b> – läuft ${pct} % schneller` : `Wasser per Rohr an eine Seite anschließen: läuft dann ${pct} % schneller (${COOL_LPS} l/s)`}</div>`;
}

// ------------------------------------------------------------------ Pumpe, Tank, Terminal, Lampen, Teleporter

const head = (m) => {
  const def = MACHINES[m.type];
  return `<h3 style="margin:0 0 6px">${escapeHtml(def.name)}${upgradable(m) ? ` <span class="muted" style="font-weight:400">Stufe ${m.level || 0}${m.ug ? ' · unter Tage' : ''}</span>` : ''}</h3>
    <div class="muted" style="font-size:13px;margin-bottom:10px">${escapeHtml(def.desc)}</div>`;
};
const akkuHtml = (game, m) => (slotSpec(m).battery ? batteryHtml(game, m) + slotsHtml(game, m, ['akku']) : '');

function pumpHtml(game, m) {
  const lps = pumpRate(m);
  return `${head(m)}<table class="list">
      <tr><td>Status</td><td class="num">${statusTxt(game, m, 'pumpt')}</td></tr>
      <tr><td>Quelle</td><td class="num">${m.fluid ? `${m.fluid === 'lava' ? '🔥' : '💧'} ${FLUID_NAMES[m.fluid]}` : '<span class="warn">keine in Reichweite</span>'}</td></tr>
      <tr><td>Fördermenge</td><td class="num">${fmtDec(lps * (m.flow || 0))} l/s <span class="muted">(max. ${fmtDec(lps)} l/s)</span></td></tr>
      <tr><td>Gefördert</td><td class="num">${fmt(Math.round(m.mined || 0))} l</td></tr>
      <tr><td>Stromversorgung</td><td class="num">${powerTxt(game, m)}</td></tr>
    </table>${akkuHtml(game, m)}
    <p class="muted small-note">Rohre baut das Montagewerk. Sie verbinden sich von selbst mit Pumpen, Tanks, Kraftwerken und allen Maschinen, die Kühlwasser nutzen. In einem Rohrnetz fließt entweder Wasser oder Lava.</p>`;
}

function tankHtml(game, m) {
  const cap = tankCap(m),
    v = m.vol || 0;
  return `${head(m)}<table class="list">
      <tr><td>Inhalt</td><td class="num">${m.fluid && v > 0 ? FLUID_NAMES[m.fluid] : 'leer'}</td></tr>
      <tr><td>Füllstand</td><td class="num">${fmt(Math.round(v))} / ${fmt(Math.round(cap))} l</td></tr>
    </table>${batteryBar(v / cap)}
    <p class="muted small-note">Der Tank füllt sich mit dem Überschuss der Pumpen und springt ein, wenn sie nicht reichen.</p>`;
}

function terminalHtml(game, m) {
  return `${head(m)}<table class="list">
      <tr><td>Status</td><td class="num">${statusTxt(game, m, 'nimmt Waren an')}</td></tr>
      <tr><td>Verkauft</td><td class="num">${fmt(m.mined || 0)} Stück</td></tr>
      <tr><td>Eingenommen</td><td class="num">${fmt(m.earned || 0)} ¢</td></tr>
      <tr><td>Stromversorgung</td><td class="num">${powerTxt(game, m)}</td></tr>
    </table>${akkuHtml(game, m)}
    <p class="muted small-note">Führe ein Förderband auf eine der vier Seiten. Mit einem Erzsortierer davor behältst du, was du selbst brauchst. Ausrüstung wird nicht verkauft, sie geht ins Lager.</p>`;
}

function lampHtml(game, m) {
  return `${head(m)}<table class="list">
      <tr><td>Status</td><td class="num">${statusTxt(game, m, 'leuchtet')}</td></tr>
      <tr><td>Stromversorgung</td><td class="num">${powerTxt(game, m)}</td></tr>
    </table>${akkuHtml(game, m)}`;
}

const switchHtml = (m) => `${head(m)}<button class="${m.dark ? '' : 'primary'}" data-act="power">💡 ${m.dark ? 'Lampen einschalten' : 'Lampen ausschalten'}</button>`;

function teleporterHtml(game, m) {
  const all = game.state.machines;
  const others = [...all.values()].filter((o) => o.type === 'teleporter' && o.id !== m.id);
  const ok = (o) => !o.off && machinePower(all, o).speed > 0;
  return `${head(m)}<table class="list">
      <tr><td>Name</td><td class="num"><input class="tp-name" data-act="label" maxlength="24" value="${escapeHtml(m.label || '')}"></td></tr>
      <tr><td>Stromversorgung</td><td class="num">${powerTxt(game, m)}</td></tr>
    </table>
    <div class="section-title" style="margin-top:12px">Ziel wählen</div>
    ${others.length ? `<table class="list">${others.map((o) => `<tr><td><b>${escapeHtml(o.label || 'Station')}</b><br><span class="muted small-note">${o.baseY >= -2 ? 'Oberfläche' : `${fmt(-o.baseY)} m tief`} · ${fmt(Math.round(Math.hypot(o.x - m.x, o.baseY - m.baseY, o.z - m.z)))} m entfernt</span></td>
      <td class="num"><button class="small primary" data-act="port" data-arg="${o.id}" ${ok(m) && ok(o) ? '' : 'disabled'}>${ok(o) ? 'Teleportieren' : 'Kein Strom'}</button></td></tr>`).join('')}</table>` : '<p class="muted">Noch kein zweiter Teleporter auf diesem Planeten.</p>'}
    ${akkuHtml(game, m)}`;
}

/** Status-Text inkl. Stromproblem */
function statusTxt(game, m, activeLabel = 'arbeitet') {
  if (m.status === 'off') return '<span class="muted">● ausgeschaltet</span>';
  const p = machinePower(game.state.machines, m);
  if (m.status === 'active' && p.speed <= 0 && p.reason) return `<span class="bad">● steht</span> – ${escapeHtml(p.reason)}`;
  if (m.status === 'active') return `<span class="good">● ${activeLabel}</span>`;
  if (m.status === 'blocked') return `<span class="warn">● blockiert</span> – ${escapeHtml(m.reason || '')}`;
  return `<span class="muted">● fertig</span> – ${escapeHtml(m.reason || '')}`;
}

/** Strom-Zeile: Netz (Kabel) oder Akku (unter Tage) */
function powerTxt(game, m) {
  const p = machinePower(game.state.machines, m);
  const need = `${fmtDec(machineDemand(m))} kW`;
  if (p.mode === 'battery') {
    const pct = Math.round(((m.bat || 0) / batCap()) * 100);
    const left = machineDemand(m) ? (m.bat || 0) / machineDemand(m) : 0;
    return `${need} · <span class="${pct > 20 ? 'good' : pct > 0 ? 'warn' : 'bad'}">🔋 Akku ${pct} %</span>${pct > 0 ? ` <span class="muted">(noch ${fmtClock(left)} Laufzeit)</span>` : ''}`;
  }
  if (!p.net || (!p.net.generators && !p.net.batteries)) return `${need} · <span class="bad">kein Stromanschluss</span>`;
  const pct = Math.round(p.net.ratio * 100);
  return `${need} · ${p.net.supply ? `<span class="${pct >= 100 ? 'good' : 'warn'}">Netz ${pct} %</span> <span class="muted">(${fmtDec(p.net.supply)} / ${fmtDec(p.net.demand)} kW)</span>` : '<span class="bad">Netz ohne Strom</span>'}`;
}

function batteryBar(f, cls = 'good') {
  return `<div class="slot-bar"><i class="${cls}" style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i></div>`;
}

/**
 * Slot-Tabelle: Eingang (befüllen aus Rucksack / Lager, zurücknehmen) und Ausgang (entnehmen).
 * keys = Schlüssel, die immer angezeigt werden (auch wenn leer)
 */
function slotsHtml(game, m, keys = []) {
  const spec = slotSpec(m);
  const sl = m.slots || {};
  const out = m.out || {};
  const inv = game.playerState.inventory;
  const storage = game.state.economy.storage;
  const show = [...new Set([...keys, ...Object.keys(sl).filter((k) => sl[k] > 0)])];
  // passende Dinge im Rucksack / Lager, die noch nicht angezeigt werden
  const cands = (src) => Object.keys(src).filter((k) => src[k] > 0 && spec.accepts(k) && !show.includes(k));
  for (const k of [...cands(inv), ...cands(storage)]) if (!show.includes(k)) show.push(k);
  const row = (k) => {
    const cap = spec.accepts(k);
    const n = sl[k] || 0;
    const hi = inv[k] || 0,
      hs = storage[k] || 0;
    const btn = (lbl, act, arg, on, title = '') => `<button class="small" data-act="${act}" data-arg="${arg}" ${on ? '' : 'disabled'} title="${title}">${lbl}</button>`;
    return `<tr><td>${icon(k)}${escapeHtml(resourceName(k))}</td>
      <td class="num"><b>${fmt(n)}</b><span class="muted"> / ${fmt(cap)}</span></td>
      <td class="num slot-btns">
        ${btn(`🎒 +${hi > 1 ? 'Alle' : '1'}`, 'put', `${k}:all:inv`, hi > 0 && n < cap, `Aus dem Rucksack (${fmt(hi)})`)}
        ${btn(`📦 +${Math.min(hs, cap - n) >= 10 ? 10 : 'Alle'}`, 'put', `${k}:${Math.min(hs, cap - n) >= 10 ? 10 : 'all'}:storage`, hs > 0 && n < cap, `Aus dem gemeinsamen Lager (${fmt(hs)})`)}
        ${btn('↩', 'take', `${k}:all`, n > 0, 'Zurück in den Rucksack')}
      </td></tr>`;
  };
  // Maschinen mit eigenem Speicher zeigen hier nur Akkus; Ausbeute & Barren stehen im Speicher-Abschnitt
  const store = hasStore(m);
  const outKeys = Object.keys(out).filter((k) => out[k] > 0 && (!store || k === 'akku' || k === 'akku_leer'));
  return `<div class="section-title" style="margin-top:12px">Eingang</div>
    ${show.length ? `<table class="list slot-table">${show.map(row).join('')}</table>` : '<p class="muted small-note">Nichts Passendes im Rucksack oder Lager.</p>'}
    ${spec.out && (!store || outKeys.length) ? `<div class="section-title" style="margin-top:10px">Ausgang</div>
      ${outKeys.length ? `<table class="list slot-table">${outKeys
        .map((k) => `<tr><td>${icon(k)}${escapeHtml(resourceName(k))}</td><td class="num"><b>${fmt(out[k])}</b></td>
          <td class="num"><button class="small" data-act="take" data-arg="${k}:1">← 1</button> <button class="small primary" data-act="take" data-arg="${k}:all">← Alle</button></td></tr>`)
        .join('')}</table>` : '<p class="muted small-note">Leer.</p>'}` : ''}`;
}

/** Akku-Abschnitt für Maschinen unter Tage */
function batteryHtml(game, m) {
  if (!slotSpec(m).battery) return '';
  const f = (m.bat || 0) / batCap();
  return `<div class="section-title" style="margin-top:12px">🔋 Akku (unter Tage – keine Kabel)</div>
    ${batteryBar(f, f > 0.2 ? 'good' : 'bad')}
    <p class="muted small-note">Ist der Akku leer, wechselt die Maschine selbst auf den nächsten geladenen aus dem Slot und legt den leeren in den Ausgang. Leere Akkus lädt die Wallbox an der Oberfläche wieder auf.</p>`;
}

// ------------------------------------------------------------------ Abbaumaschinen

function minerHtml(game, m) {
  const st = machineStats(m);
  const next = (m.level || 0) < 10 ? machineStats({ ...m, level: (m.level || 0) + 1 }).power : 0;
  return `<h3 style="margin:0 0 6px">${escapeHtml(st.def.name)} <span class="muted" style="font-weight:400">Stufe ${m.level || 0}${m.ug ? ' · unter Tage' : ''}</span></h3>
    <div class="muted" style="font-size:13px;margin-bottom:10px">${escapeHtml(st.def.desc)}</div>
    <table class="list">
      <tr><td>Status</td><td class="num">${statusTxt(game, m)}</td></tr>
      <tr><td>Arbeitstiefe</td><td class="num">${m.baseY - m.headY} m (max. ${st.def.maxDepth} m)</td></tr>
      <tr><td>Abgebaute Blöcke</td><td class="num">${fmt(m.mined || 0)}</td></tr>
      <tr><td>Abbaukraft</td><td class="num">${fmtDec(st.power)} HP/s${next > st.power ? ` <span class="muted">→ ${fmtDec(next)} nach Upgrade</span>` : ''}</td></tr>
      <tr><td>Härtestufe</td><td class="num">${st.tier}${st.def.heads && st.tier >= st.def.maxTier ? (st.head < DRILL_HEADS.length ? ` <span class="muted">→ ${st.tier + 1} mit Bohrkopf</span>` : ' (max.)') : st.tier >= st.def.maxTier ? ' (max.)' : ` <span class="muted">→ ${st.tier + 1} ab Stufe ${(st.tier + 1 - st.def.tier) * 2}</span>`}</td></tr>
      <tr><td>Stromversorgung</td><td class="num">${powerTxt(game, m)}</td></tr>
      <tr><td>Speicher</td><td class="num">${storeTxt(m)}</td></tr>
      <tr><td>Aufnahme-Filter</td><td class="num">${m.keepSkip?.length ? `<span class="warn">${m.keepSkip.length} ausgeschlossen</span>` : 'behält alles'}</td></tr>
      <tr><td>Aufgestellt von</td><td class="num">${escapeHtml(m.placedBy || '–')}</td></tr>
    </table>
    ${st.def.heads ? headHtml(game, m, st) : ''}
    ${batteryHtml(game, m)}
    ${slotSpec(m).battery ? slotsHtml(game, m, ['akku']) : ''}
    ${storeHtml(game, m)}
    ${keepHtml(m)}
    <p class="muted small-note">Die Ausbeute geht auf ein wegführendes Förderband (so weit der Band-Filter es erlaubt) und sonst in den eigenen Speicher der Maschine – Kisten braucht es nicht mehr. Ist der Speicher voll, stoppt die Maschine. Upgrades: doppelte Kraft, +1 Härtestufe je 2 Stufen.</p>`;
}

/** Bohrköpfe der Großbohranlage: Härte über Stufe 7 hinaus (bis 14), bezahlt aus Credits und Lager */
function headHtml(game, m, st) {
  const n = st.head;
  const done = DRILL_HEADS.slice(0, n).map((h) => `<span class="good">✓ ${escapeHtml(h.name)}</span>`).join(' · ');
  const next = DRILL_HEADS[n];
  let body;
  if (!next) body = '<div class="good">Alle Bohrköpfe eingebaut – die Anlage bohrt bis zum Kern.</div>';
  else {
    const miss = new Set(missingFor(game.state.economy, next.cost).map((x) => x.key));
    const cost = Object.entries(next.cost)
      .map(([k, v]) => `<span class="${miss.has(k) ? 'bad' : ''}" style="display:inline-flex;align-items:center;gap:3px;margin-right:8px">${k === 'credits' ? `${fmt(v)} ¢` : `<img src="${resIcon(k) || ''}" alt="" style="width:18px;height:18px">${v}× ${escapeHtml(resourceName(k))}`}</span>`)
      .join('');
    const lvlOk = (m.level || 0) >= HEAD_MIN_LEVEL;
    body = `<div><b>${escapeHtml(next.name)}</b> <span class="muted">→ Härte ${st.def.maxTier + n + 1}, Bohrtempo ×${HEAD_POWER}</span></div>
      <div style="margin:4px 0">${cost}</div>${sourcesHtml(game, next.cost)}
      <button class="small" data-act="head" ${lvlOk && !miss.size ? '' : 'disabled'}>${lvlOk ? (miss.size ? 'Material fehlt im Lager' : 'Bohrkopf einbauen') : `Erst ab Maschinenstufe ${HEAD_MIN_LEVEL}`}</button>`;
  }
  return `<div class="box" style="margin:8px 0;padding:8px 10px;border:1px solid rgba(255,255,255,.12);border-radius:8px">
    <div class="label">Bohrköpfe ${n}/${DRILL_HEADS.length}</div>
    ${done ? `<div style="font-size:12px;margin:2px 0 6px">${done}</div>` : ''}
    ${body}
  </div>`;
}

/** Aufnahme-Filter einer Abbaumaschine an den Host schicken */
function sendKeep(game, id, skip) {
  game.net.sendToHost({ t: 'mstore', id, op: 'keep', skip: [...new Set(skip)] });
  game.sound.playFx('click', 0.6);
}

/** Aufnahme-Filter der Abbaumaschine: was sie behält (ausgeschlossenes wird verworfen) */
function keepHtml(m) {
  const skip = new Set(m.keepSkip || []);
  const same = (a) => a.length === skip.size && a.every((k) => skip.has(k));
  const presets = Object.entries(PICKUP_PRESETS)
    .map(([k, p]) => `<button class="small ${same(presetSkip(k)) ? 'primary' : ''}" data-act="keepPreset" data-arg="${k}">${escapeHtml(k === 'all' ? 'Alles behalten' : p.name)}</button>`)
    .join('');
  const groups = PICKUP_GROUPS.map((g) => {
    const keys = pickupKeys(g.key);
    const off = keys.filter((k) => skip.has(k)).length;
    const chips = keys
      .map((k) => `<button class="pf-ico ${skip.has(k) ? 'off' : 'on'}" data-act="keepKey" data-arg="${k}" title="${escapeHtml(resourceName(k))}: ${skip.has(k) ? 'wird verworfen' : 'wird behalten'}">${icon(k)}</button>`)
      .join('');
    return `<div class="pf-mrow"><button class="pf-gbtn ${off === keys.length ? 'off' : 'on'}" data-act="keepGroup" data-arg="${g.key}" title="${off === keys.length ? 'Ganze Gruppe behalten' : 'Ganze Gruppe verwerfen'}"><b>${escapeHtml(g.name)}</b><small>${keys.length - off} / ${keys.length} behalten</small></button><div class="pf-icons">${chips}</div></div>`;
  }).join('');
  // liegt noch Ausgeschlossenes von früher im Speicher?
  const junk = Object.entries(m.out || {}).reduce((a, [k, n]) => a + (pickupAllowed(m.keepSkip, k) ? 0 : n), 0);
  return `<div class="section-title" style="margin-top:12px">🧲 Aufnahme-Filter</div>
    <div class="belt-filter">${presets}</div>
    ${groups}
    <div class="belt-filter" style="margin-top:8px">
      <button class="small" data-act="keepAll">Für alle Abbaumaschinen übernehmen</button>
      ${junk ? `<button class="small danger" data-act="purge" title="Entfernt ausgeschlossene Blöcke endgültig aus dem Speicher">🗑 ${fmt(junk)} Ausgeschlossene wegwerfen</button>` : ''}
    </div>
    <p class="muted small-note">Was die Maschine nicht behalten soll, wird beim Abbauen verworfen – es kommt weder aufs Förderband noch in den Speicher. So füllt sich der Speicher nicht mit Erde und Gestein. Klick auf ein Symbol schaltet einzelne Blöcke um.</p>`;
}

/** Füllstand des eigenen Speichers */
function storeTxt(m) {
  const used = storeUsed(m),
    cap = storeCap(m);
  const f = used / cap;
  return `<span class="${f >= 1 ? 'bad' : f > 0.8 ? 'warn' : 'good'}">${fmt(used)} / ${fmt(cap)}</span> <span class="muted">· Stufe ${m.store || 0}/${STORE_MAX}</span>`;
}

/**
 * Eigener Speicher (Abbaumaschinen & Schmelzofen): Inhalt entnehmen, per Rohrpost ins Lager,
 * Speicher ausbauen und festlegen, was aufs wegführende Förderband darf.
 */
function storeHtml(game, m, { filter = true } = {}) {
  const out = Object.entries(m.out || {}).filter(([k, n]) => n > 0 && k !== 'akku' && k !== 'akku_leer');
  const used = storeUsed(m),
    cap = storeCap(m);
  const lvl = m.store || 0;
  const cost = storeUpgradeCost(m);
  const deep = game.tubeBlocked(m.y),
    left = game.playerState.inventory.balloon || 0,
    pneu = deep ? left > 0 : (game.playerState.upgrades?.pneumatic || 0) > 0;
  const cur = m.beltFilter || 'all';
  return `<div class="section-title" style="margin-top:12px">📦 Speicher · ${fmt(used)} / ${fmt(cap)}</div>
    ${batteryBar(used / cap, used >= cap ? 'bad' : 'good')}
    ${out.length ? `<table class="list slot-table">${out
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `<tr><td>${icon(k)}${escapeHtml(resourceName(k))}</td><td class="num"><b>${fmt(n)}</b></td>
        <td class="num"><button class="small" data-act="take" data-arg="${k}:1">← 1</button> <button class="small" data-act="take" data-arg="${k}:all">← Alle</button></td></tr>`)
      .join('')}</table>` : '<p class="muted small-note">Leer.</p>'}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">
      <button class="small primary" data-act="takeAll" ${out.length ? '' : 'disabled'}>🎒 Alles in den Rucksack</button>
      <button class="small" data-act="ship" ${out.length && pneu ? '' : 'disabled'} title="${pneu ? 'Alle Rohstoffe direkt ins gemeinsame Lager' : deep ? 'Der Fluch hält die Rohrpost auf: Dafür brauchst du einen Postballon (Shop → Ausrüstung)' : 'Braucht das Rohrpost-Upgrade (Shop → Upgrades)'}">${deep ? `🎈 Mit Ballon ins Lager (${left})` : '📮 Per Rohrpost ins Lager'}</button>
      <button class="small" data-act="storeUp" ${lvl < STORE_MAX && game.state.economy.credits >= cost ? '' : 'disabled'}>${lvl < STORE_MAX ? `⬆ Speicher ×2 (${fmt(cap * 2)}) · ${fmt(cost)} ¢` : 'Speicher voll ausgebaut'}</button>
    </div>
    ${filter ? `<div class="section-title" style="margin-top:12px">Aufs Förderband</div>
    <div class="belt-filter">${Object.entries(BELT_FILTERS)
      .map(([k, label]) => `<button class="small ${cur === k ? 'primary' : ''}" data-act="beltFilter" data-arg="${k}">${escapeHtml(label)}</button>`)
      .join('')}</div>
    <p class="muted small-note">Liegt ein Förderband direkt neben der Maschine, das von ihr wegführt, kommt alles Passende darauf – z. B. „Nur Erze & Funde“, damit der Bagger Erz und Kohle zum Schmelzofen schickt und Erde und Gestein im Speicher bleiben. Was nicht passt (oder bei Stau), landet im Speicher.</p>` : ''}`;
}

/**
 * Kurzinfo beim Anschauen einer Maschine (HUD): wichtigster Füllstand + Problem.
 */
export function machineBrief(game, m) {
  const def = MACHINES[m.type];
  const k = def.kind || 'miner';
  const p = machinePower(game.state.machines, m);
  const parts = [];
  if (burns(def)) {
    const coal = m.slots?.[fuelOf(def)] || 0;
    parts.push(`<span class="${coal ? 'good' : 'bad'}">${escapeHtml(resourceName(fuelOf(def)))} ${coal}/${FUEL_SLOT}</span>`);
    if (coal || m.fuel) parts.push(`noch ${fmtClock(coal * def.burn + (m.fuel || 0))}`);
  } else if (k === 'generator') parts.push(m.status === 'active' ? `<span class="good">${fmtDec(generatorKw(m))} kW</span>` : '<span class="warn">0 kW</span>', envTxt(def));
  else if (k === 'pump') parts.push(m.fluid ? `${FLUID_NAMES[m.fluid]} <span class="${m.flow ? 'good' : 'warn'}">${fmtDec(pumpRate(m) * (m.flow || 0))} l/s</span>` : '');
  else if (k === 'tank') parts.push(m.vol > 0 ? `${FLUID_NAMES[m.fluid]} <span class="good">${Math.round((m.vol / tankCap(m)) * 100)} %</span>` : 'leer');
  else if (k === 'terminal') parts.push(`<span class="good">${fmt(m.earned || 0)} ¢ eingenommen</span>`);
  else if (k === 'teleporter') parts.push(escapeHtml(m.label || ''));
  else if (k === 'battery') {
    const net = powerNetworks(game.state.machines).netOf.get(m.id);
    const pct = Math.round(((m.charge || 0) / batteryCap(m)) * 100);
    parts.push(`<span class="${pct > 15 ? 'good' : 'warn'}">🔋 ${pct} %</span>`);
    if (net?.batFlow > 0.05) parts.push('lädt');
    else if (net?.batFlow < -0.05) parts.push('gibt ab');
  }
  else if (k === 'wallbox') {
    parts.push(`Laden ${Math.round(((m.charge || 0) / batCap()) * 100)} %`);
    parts.push(`${m.slots?.akku_leer || 0} leer · <span class="good">${m.out?.akku || 0} geladen</span>`);
  } else if (k === 'smelter') {
    const sl = Object.entries(m.slots || {}).filter(([key, n]) => n > 0 && key !== 'akku');
    parts.push(sl.length ? sl.map(([key, n]) => `${n} ${escapeHtml(resourceName(key))}`).join(', ') : '<span class="warn">Slots leer</span>');
    const out = storeUsed(m);
    if (out) parts.push(`<span class="${out >= storeCap(m) ? 'bad' : 'good'}">${out}/${storeCap(m)} Stück im Speicher</span>`);
  } else if (k === 'miner') {
    const used = storeUsed(m),
      cap = storeCap(m);
    parts.push(`<span class="${used >= cap ? 'bad' : 'good'}">Speicher ${fmt(used)}/${fmt(cap)}</span>`);
  }
  if (m.cooled) parts.push('<span class="good">💧 gekühlt</span>');
  if (p.mode === 'battery') {
    const pct = Math.round(((m.bat || 0) / batCap()) * 100);
    parts.push(`<span class="${pct > 20 ? 'good' : 'bad'}">🔋 ${pct} %${m.slots?.akku ? ` (+${m.slots.akku})` : ''}</span>`);
  }
  if (m.status === 'off') parts.push('<span class="muted">⏻ aus</span>');
  else if (m.status === 'active' && p.speed <= 0 && p.reason) parts.push(`<span class="bad">⚡ ${escapeHtml(p.reason.split(' – ')[0])}</span>`);
  else if (m.status === 'blocked' && m.reason) parts.push(`<span class="warn">${escapeHtml(m.reason.split(' – ')[0])}</span>`);
  return parts.filter(Boolean).join(' · ');
}

// ------------------------------------------------------------------ Schmelzofen

const ing = (items) =>
  Object.entries(items)
    .map(([k, n]) => `${n}× ${escapeHtml(resourceName(k))}`)
    .join(' + ');

function smelterHtml(game, m) {
  const st = machineStats(m);
  const sl = m.slots || {};
  const choice = m.recipe || 'auto';
  const cur = m.cur && RECIPE_BY_KEY[m.cur];
  const can = (r) => Object.entries(r.in).every(([k, n]) => haveOf(sl, k) >= n);
  const batches = (r) => Math.min(...Object.entries(r.in).map(([k, n]) => Math.floor(haveOf(sl, k) / n)));
  const status = statusTxt(game, m, `${{ saw: 'sägt', mason: 'schneidet', assembly: 'montiert' }[st.def.recipes] || 'schmilzt'}${cur ? ` – ${escapeHtml(resourceName(cur.key))}` : ''}`);
  const list = recipesFor(m.type);
  const alloy = st.def.recipes === 'alloy';
  const saw = st.def.recipes === 'saw';
  const mason = st.def.recipes === 'mason';
  const asm = st.def.recipes === 'assembly';
  const wanted = choice !== 'auto' && RECIPE_BY_KEY[choice] ? Object.keys(RECIPE_BY_KEY[choice].in).filter((k) => !k.startsWith('@')) : alloy || saw || mason || asm ? [] : ['coal'];
  return `<p class="muted" style="margin-top:0">${
    asm
      ? 'Füllt Barren, Quarz oder Glas in die Slots – aus dem Rucksack, dem Lager oder per Förderband. Das Montagewerk baut daraus Bauteile für die großen Maschinen, Rohre, schnelle Förderbänder, Metallzäune und Fenster. Es läuft mit Strom.'
      : saw
      ? 'Füllt Holz (jede Baumart) oder Bretter in die Slots – aus dem Rucksack, dem Lager oder per Förderband. Die Kreissäge schneidet daraus Bretter, Treppen, Stufen, Türen, Zäune, Schilder und Möbel. Sie läuft mit Strom.'
      : mason
      ? 'Füllt Gestein, Kalkstein, Granit oder Steinziegel in die Slots – aus dem Rucksack, dem Lager oder per Förderband. Der Steinmetz schneidet daraus Ziegel, Treppen und Stufen zum Bauen. Er läuft mit Strom.'
      : alloy
      ? 'Füllt die Erze der Tiefe (und Eisenbarren für Chromstahl) in die Slots – aus dem Rucksack, dem Lager oder per Förderband. Der Legierungsofen schmilzt mit Strom, Kohle braucht es nicht. Fertige Legierungen gehen auf ein wegführendes Förderband oder in den eigenen Speicher.'
      : 'Füllt Erz und Kohle in die Slots (aus dem Rucksack, dem Lager oder per Förderband). Fertige Barren gehen auf ein wegführendes Förderband oder in den eigenen Speicher des Ofens. Barren bringen rund 40 % mehr als Erz und Kohle einzeln.'
  }</p>
    <table class="list">
      <tr><td>Status</td><td class="num">${status}</td></tr>
      <tr><td>Dauer pro Durchgang</td><td class="num">${fmtDec(st.cycle)} s · Stufe ${m.level || 0}</td></tr>
      <tr><td>Hergestellt</td><td class="num">${fmt(m.mined || 0)}</td></tr>
      <tr><td>Stromversorgung</td><td class="num">${powerTxt(game, m)}</td></tr>
    </table>
    ${batteryHtml(game, m)}
    <div class="two-col">
      <div>${slotsHtml(game, m, slotSpec(m).battery ? ['akku', ...wanted] : wanted)}${storeHtml(game, m, { filter: false })}</div>
      <div><div class="section-title" style="margin-top:12px">Rezept</div>
      <div class="recipes">
        <button class="recipe ${choice === 'auto' ? 'active' : ''}" data-act="recipe" data-arg="auto">
          <span class="r-name">⚙ Automatisch</span><span class="r-in muted">wählt das lohnendste Rezept, für das alles in den Slots ist</span></button>
        ${list.map(
          (r) => `<button class="recipe ${choice === r.key ? 'active' : ''} ${can(r) ? '' : 'dim'}" data-act="recipe" data-arg="${r.key}">
            <span class="r-name"><img src="${resIcon(r.key) || ''}" alt="">${r.out > 1 ? r.out + '× ' : ''}${escapeHtml(resourceName(r.key))}</span>
            <span class="r-in muted">${ing(r.in)}</span>
            <span class="r-val">${fmt(resourceValue(r.key) * r.out)} ¢ <small class="${recipeGain(r) < 0 ? 'bad' : 'good'}">${recipeGain(r) < 0 ? '−' : '+'}${fmt(Math.abs(recipeGain(r)))}</small>${can(r) ? ` <small class="muted">· ${fmt(batches(r))}× möglich</small>` : ''}</span>
          </button>`,
        ).join('')}
      </div></div>
    </div>`;
}

// ------------------------------------------------------------------ Generator / Windrad

function netTxt(game, m) {
  const net = powerNetworks(game.state.machines).netOf.get(m.id);
  if (!net) return '–';
  const pct = Math.round(net.ratio * 100);
  return `${fmtDec(net.supply)} kW Erzeugung / ${fmtDec(net.demand)} kW Bedarf · <b class="${net.ratio >= 1 ? 'good' : 'warn'}">${net.demand ? pct + ' %' : 'kein Verbraucher'}</b>`;
}

function generatorHtml(game, m) {
  const st = machineStats(m);
  const status = m.status === 'off' ? '<span class="muted">● ausgeschaltet</span>' : m.status === 'active' ? '<span class="good">● liefert Strom</span>' : `<span class="warn">● steht</span> – ${escapeHtml(m.reason || '')}`;
  const fuel = fuelOf(st.def),
    fName = resourceName(fuel);
  const coal = m.slots?.[fuel] || 0;
  const eats = burns(st.def);
  return `<h3 style="margin:0 0 6px">${escapeHtml(st.def.name)} <span class="muted" style="font-weight:400">Stufe ${m.level || 0}</span></h3>
    <div class="muted" style="font-size:13px;margin-bottom:10px">${escapeHtml(st.def.desc)}</div>
    <table class="list">
      <tr><td>Status</td><td class="num">${status}</td></tr>
      <tr><td>Leistung</td><td class="num">${fmtDec(m.status === 'active' ? generatorKw(m) : st.def.fuelless ? 0 : st.kw)} kW${st.def.fuelless ? ` <span class="muted">(Nennleistung ${fmtDec(st.kw)} kW)</span>` : ''}</td></tr>
      ${st.def.fuelless ? `<tr><td>${st.def.sun ? 'Sonne' : 'Wind'}</td><td class="num">${envTxt(st.def)}</td></tr>` : ''}
      ${st.def.lava ? `<tr><td>Lava</td><td class="num"><span class="${(m.flow || 0) >= 0.99 ? 'good' : 'warn'}">${fmtDec(st.def.lava * (m.flow || 0))} / ${fmtDec(st.def.lava)} l/s</span></td></tr>` : ''}
      ${!eats ? '' : `<tr><td>Brennstoff</td><td class="num">1 ${escapeHtml(fName)} je ${fmtSec(st.def.burn)} · noch ${m.status === 'active' ? fmtClock(m.fuel || 0) : '–'}</td></tr>
      <tr><td>Reicht noch</td><td class="num">${coal || m.fuel ? fmtClock(coal * st.def.burn + (m.fuel || 0)) : `<span class="bad">${fuel === 'coal' ? 'Kohle' : 'Uran'}-Slot leer</span>`}</td></tr>
      <tr><td>Verbrannt</td><td class="num">${fmt(m.burned || 0)} ${escapeHtml(fName)}</td></tr>`}
      <tr><td>Dieses Netz</td><td class="num">${netTxt(game, m)}</td></tr>
    </table>
    ${eats ? slotsHtml(game, m, [fuel]) : ''}
    <p class="muted small-note">Kabel verbinden sich von selbst: Maschine ↔ Maschine bis ${REACH.direct} m, über Strommasten weiter (Mast ↔ Maschine ${REACH.poleOther} m, Mast ↔ Mast ${REACH.pole} m). Jedes Netz versorgt nur die Maschinen, die daran hängen. Maschinen und Generatoren arbeiten nur, solange jemand aktiv spielt.</p>`;
}

// ------------------------------------------------------------------ Strommast & Wallbox

/** Startrampe / Landeplatz: Bau in Etappen, Tank, Ziel, Crew, Start */
function rocketHtml(game, m) {
  const def = MACHINES[m.type];
  const st = game.state;
  const stage = m.stage || 0;
  const ready = rocketReady(m);
  const me = game.net.localId;
  const seated = (m.seats || []).includes(me);
  const names = (m.seats || []).map((id) => escapeHtml(game.remotePlayers.info.get(id)?.name || (id === me ? game.profile.name : '?')));
  const left = countdownLeft(m);
  let html = `<p class="muted" style="margin-top:0">${escapeHtml(def.desc)}</p>`;
  if (def.pad === 'launch' || stage) {
    html += '<div class="section-title">Rakete</div><table class="list">';
    ROCKET_STAGES.forEach((s, i) => {
      const done = stage > i;
      const next = stage === i && def.pad === 'launch';
      const miss = next ? missingFor(st.economy, s.cost) : [];
      html += `<tr><td>${icon(s.icon)} ${escapeHtml(s.name)}</td><td class="num">${done ? '<span class="good">✔ gebaut</span>' : next ? `<button class="small ${miss.length ? '' : 'primary'}" data-act="rstage" ${miss.length ? 'disabled' : ''}>Bauen · ${escapeHtml(costLabel(s.cost))}</button>` : '<span class="muted">später</span>'}</td></tr>`;
    });
    html += '</table>';
    if (def.pad === 'launch' && ROCKET_STAGES[stage]) html += sourcesHtml(game, ROCKET_STAGES[stage].cost);
  }
  if (!ready) {
    if (def.pad === 'landing') html += '<p class="muted">Hier steht gerade keine Rakete. Raketen landen automatisch auf freien Landeplätzen.</p>';
    return html;
  }
  const fuel = m.fuel || 0;
  const have = (st.economy.storage.rocket_fuel || 0) + (game.playerState.inventory.rocket_fuel || 0);
  html += `<div class="section-title">Tank</div>
    <div class="row"><span class="grow">${icon('rocket_fuel')} ${fmtDec(fuel, 1)} / ${FUEL_CAP} Treibstoff <span class="muted">(ein Flug: ${FUEL_TRIP})</span></span>
    <button class="small" data-act="rfuel" ${fuel >= FUEL_CAP || !have ? 'disabled' : ''}>⛽ Tanken (${fmt(have)} da)</button></div>
    <div class="bar"><i style="width:${Math.min(100, (fuel / FUEL_CAP) * 100)}%"></i></div>`;
  const here = st.meta.planet || 'terra';
  html += '<div class="section-title">Ziel</div><div class="row" style="flex-wrap:wrap;gap:6px">';
  for (const p of PLANETS) {
    if (p.key === here) continue;
    const why = travelBlocker(p, st);
    const first = !st.planets.unlocked.includes(p.key) && p.unlock;
    html += `<button class="small ${m.dest === p.key ? 'primary' : ''}" data-act="rdest" data-arg="${p.key}" ${why ? `disabled title="${escapeHtml(why)}"` : ''}>${p.icon} ${p.name}${first ? ` · Erstflug ${escapeHtml(costLabel(p.unlock))}` : ''}</button>`;
  }
  html += '</div>';
  html += `<div class="section-title">Crew (${names.length}/${SEATS})</div><p>${names.join(', ') || '<span class="muted">noch niemand eingestiegen</span>'}</p>
    <p class="muted small-note">Nur wer an Bord ist, fliegt mit – alle anderen bleiben auf diesem Planeten und spielen hier weiter. In der Kabine könnt ihr herumlaufen; hinaus geht es an der Luke mit [E].</p>`;
  if (left !== null) html += `<p class="good" style="font-size:20px">🚀 Countdown: ${Math.max(0, Math.ceil(left))}</p>`;
  else
    html += `<div class="row" style="gap:8px">${seated ? '<button data-act="rseat" data-arg="0">Aussteigen</button>' : `<button class="primary" data-act="rseat" data-arg="1" ${(m.seats || []).length >= SEATS ? 'disabled' : ''}>Einsteigen</button>`}
      <button class="primary" data-act="rlaunch" ${seated && m.dest && fuel >= FUEL_TRIP ? '' : 'disabled'}>🚀 Start</button></div>`;
  return html;
}

function poleHtml(game, m) {
  const net = powerNetworks(game.state.machines).netOf.get(m.id);
  const members = net ? net.ids.map((id) => game.state.machines.get(id)).filter((x) => x && x.id !== m.id) : [];
  const names = {};
  for (const x of members) names[MACHINES[x.type].name] = (names[MACHINES[x.type].name] || 0) + 1;
  return `<p class="muted" style="margin-top:0">${escapeHtml(MACHINES.pole.desc)}</p>
    <table class="list">
      <tr><td>Netz</td><td class="num">${netTxt(game, m)}</td></tr>
      <tr><td>Angeschlossen</td><td class="num">${Object.entries(names).map(([k, n]) => `${n}× ${escapeHtml(k)}`).join('<br>') || '<span class="warn">nichts in Reichweite</span>'}</td></tr>
    </table>`;
}

/** Wind bzw. Sonne für Windrad und Solaranlage */
function envTxt(def) {
  if (!def.fuelless) return '';
  if (def.sun) {
    const f = solarFactor();
    return f < 0.02 ? '<span class="warn">Nacht – keine Sonne</span>' : `${Math.round(f * 100)} % Sonne`;
  }
  const v = windSpeed();
  return v < WIND_CUT_IN ? '<span class="warn">Windstille</span>' : `Wind ${Math.round(v)} m/s`;
}

// ------------------------------------------------------------------ Batteriespeicher

function gridBatteryHtml(game, m) {
  const st = machineStats(m);
  const net = powerNetworks(game.state.machines).netOf.get(m.id);
  const cap = batteryCap(m),
    c = m.charge || 0;
  const share = (n) => (n ? batteryKw(m) / n : 0);
  const kw = !net || m.status !== 'active' ? 0 : net.batFlow > 0 && c < cap ? net.batFlow * share(net.batIn) : net.batFlow < 0 && c > 0 ? net.batFlow * share(net.batOut) : 0;
  const state = m.status === 'off' ? '<span class="muted">● ausgeschaltet</span>' : m.status !== 'active' ? `<span class="warn">● steht</span> – ${escapeHtml(m.reason || '')}` : kw > 0.05 ? '<span class="good">● lädt</span>' : kw < -0.05 ? '<span class="good">● gibt Strom ab</span>' : c >= cap - 1 ? '<span class="good">● voll</span>' : '<span class="muted">● wartet</span>';
  const left = kw > 0.05 ? (cap - c) / kw : kw < -0.05 ? c / -kw : 0;
  return `<h3 style="margin:0 0 6px">${escapeHtml(st.def.name)} <span class="muted" style="font-weight:400">Stufe ${m.level || 0}</span></h3>
    <div class="muted" style="font-size:13px;margin-bottom:10px">${escapeHtml(st.def.desc)}</div>
    <table class="list">
      <tr><td>Status</td><td class="num">${state}</td></tr>
      <tr><td>Füllstand</td><td class="num">${fmt(Math.round(c / 1000))} / ${fmt(Math.round(cap / 1000))} MJ</td></tr>
      <tr><td>Leistung</td><td class="num">${fmtDec(Math.abs(kw))} kW <span class="muted">(max. ${fmtDec(batteryKw(m))} kW)</span>${left ? ` · ${kw > 0 ? 'voll' : 'leer'} in ${fmtClock(left)}` : ''}</td></tr>
      <tr><td>Dieses Netz</td><td class="num">${netTxt(game, m)}</td></tr>
    </table>
    ${batteryBar(c / cap)}
    <p class="muted small-note">Mehrere Speicher im selben Netz teilen sich Laden und Entladen. Kabel: Maschine ↔ Maschine bis ${REACH.direct} m, über Strommasten weiter.</p>`;
}

function wallboxHtml(game, m) {
  const st = machineStats(m);
  const p = machinePower(game.state.machines, m);
  const f = (m.charge || 0) / batCap();
  const kw = wallboxKw(m) * (p.ratio || 0);
  const left = kw > 0 && m.slots?.akku_leer ? (batCap() - (m.charge || 0)) / kw : 0;
  return `<h3 style="margin:0 0 6px">${escapeHtml(st.def.name)} <span class="muted" style="font-weight:400">Stufe ${m.level || 0}</span></h3>
    <div class="muted" style="font-size:13px;margin-bottom:10px">${escapeHtml(st.def.desc)}</div>
    <table class="list">
      <tr><td>Status</td><td class="num">${statusTxt(game, m, 'lädt')}</td></tr>
      <tr><td>Ladeleistung</td><td class="num">${fmtDec(kw)} kW <span class="muted">(max. ${fmtDec(wallboxKw(m))} kW)</span></td></tr>
      <tr><td>Stromversorgung</td><td class="num">${powerTxt(game, m)}</td></tr>
      <tr><td>Geladene Akkus</td><td class="num">${fmt(m.mined || 0)}</td></tr>
    </table>
    <div class="section-title" style="margin-top:12px">Aktueller Akku ${left ? `<span class="muted">· voll in ${fmtClock(left)}</span>` : ''}</div>
    ${batteryBar(f)}
    ${slotsHtml(game, m, ['akku_leer'])}
    <p class="muted small-note">Leere Akkus kommen aus Maschinen unter Tage (Ausgang). Neue Akkus gibt es im Shop unter „Ausrüstung“.</p>`;
}

