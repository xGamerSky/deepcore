/**
 * Wegkarte (Menü → Weg, Taste [N]): alle 44 Schichten der vier Planeten in der Reihenfolge ihrer Härte,
 * eigener Stand und der nächste Schritt mit fehlendem Material.
 */
import { PLANETS } from '../progression/PlanetManager.js';
import { TOOLS, toolFor, toolHardness, toolsOfKind, KIND_ORDER } from '../progression/ToolRegistry.js';
import { COATINGS, COAT_BASE, MAX_HARD } from '../progression/Coatings.js';
import { coatingLevel } from '../progression/Research.js';
import { layersFor } from '../progression/Sources.js';
import { BLOCK_BY_KEY, resourceName } from '../world/BlockRegistry.js';
import { resIcon } from './InventoryUI.js';
import { sourcesHtml } from './SourcesUI.js';
import { toolIcon } from './Icons.js';
import { fmt, escapeHtml } from '../core/util.js';

/** Härteste Schicht, die der Spieler gerade abbauen kann */
export function reachHardness(ps) {
  return Math.max(1, ...KIND_ORDER.filter((k) => k !== 'axe').map((k) => (ps.tools[k] ? toolHardness(toolFor(k, ps.tools[k])) : 0)));
}

/** Nächster Kauf auf dem Weg: Werkzeug oder Beschichtung ({ name, icon, hard, cost, tab }) oder null am Ziel */
export function nextStep(ps) {
  const reach = reachHardness(ps);
  if (reach >= MAX_HARD) return null;
  const drill = toolsOfKind('power').at(-1);
  if (reach >= COAT_BASE && (ps.tools.power || 0) >= drill.level) {
    const c = COATINGS[coatingLevel()];
    const main = Object.keys(c.cost).find((k) => k !== 'credits');
    return { name: `Beschichtung „${c.name}“`, icon: resIcon(main), hard: c.hard, cost: c.cost };
  }
  const t = TOOLS.filter((x) => x.kind !== 'axe' && toolHardness(x) > reach && x.level === (ps.tools[x.kind] || 0) + 1).sort((a, b) => a.hardness - b.hardness)[0]
    || TOOLS.find((x) => x.kind === 'power' && x.level === (ps.tools.power || 0) + 1);
  return t ? { name: t.name, icon: toolIcon(t), hard: toolHardness(t), cost: t.cost } : null;
}

function costRow(game, k, need) {
  const eco = game.state.economy;
  const have = k === 'credits' ? eco.credits : k === 'energyCores' ? eco.energyCores : (eco.storage[k] || 0) + (game.playerState.inventory[k] || 0);
  const ok = have >= need;
  const icon = k === 'credits' ? '<span class="pa-coin">¢</span>' : k === 'energyCores' ? '<span class="pa-coin">✦</span>' : `<img src="${resIcon(k) || ''}" alt="">`;
  return `<div class="pa-cost ${ok ? 'ok' : ''}">${icon}<span class="grow">${k === 'credits' ? 'Credits' : k === 'energyCores' ? 'Energiekerne' : escapeHtml(resourceName(k))}</span><b>${fmt(Math.min(have, need))} / ${fmt(need)}</b><div class="bar"><div style="width:${Math.min(100, (have / need) * 100)}%"></div></div></div>`;
}

export function pathHtml(game) {
  const ps = game.playerState;
  const reach = reachHardness(ps);
  const step = nextStep(ps);
  const total = PLANETS.reduce((n, p) => n + p.layers.length, 0);
  const layerAt = (h) => PLANETS.flatMap((p) => p.layers.map((l) => ({ p, l }))).find((x) => x.l.hard === h);
  const nx = step && layerAt(step.hard);
  const head = `<div class="pa-top">
    <div class="pa-now"><div class="label">Du schaffst</div><div class="pa-big">Härte ${reach}</div><div class="muted">${reach} von ${total} Schichten</div><div class="bar"><div style="width:${(reach / total) * 100}%"></div></div></div>
    ${step
      ? `<div class="pa-next"><div class="row"><img class="pa-ico" src="${step.icon || ''}" alt=""><div class="grow"><div class="label">Nächster Schritt</div><b>${escapeHtml(step.name)}</b><div class="muted">öffnet ${nx ? `${escapeHtml(nx.l.name)} (${nx.p.name})` : 'die nächste Schicht'}</div></div><button class="small primary" data-act="pathShop">Zum Shop</button></div>
          <div class="pa-costs">${Object.entries(step.cost).map(([k, n]) => costRow(game, k, n)).join('')}</div>${sourcesHtml(game, step.cost)}</div>`
      : '<div class="pa-next"><b>Geschafft!</b><p class="muted">Du kannst jede Schicht auf allen Planeten abbauen.</p></div>'}
  </div>`;
  const here = game.state.meta.planet || 'terra';
  const planets = PLANETS.map((p) => {
    const done = p.layers.filter((l) => l.hard <= reach).length;
    return `<div class="pa-planet" style="--pc:${p.color}">
      <div class="pa-ph"><span>${p.icon}</span><b>${p.name}</b>${p.key === here ? '<span class="chip">Hier bist du</span>' : ''}<span class="grow"></span><span class="muted">${done} / ${p.layers.length}</span></div>
      ${p.layers
        .map((l) => {
          // alte Welten: dieselbe Schicht liegt teils in anderer Tiefe
          const real = layersFor(p, game.state.meta.gen).find((x) => x.name === l.name && x.hard === l.hard) || l;
          const st = l.hard <= reach ? 'done' : step && l.hard === step.hard ? 'next' : 'locked';
          const ores = (l.ores || []).map(([k]) => BLOCK_BY_KEY[k]?.drop).filter(Boolean);
          return `<div class="pa-layer ${st}"><span class="pa-h">${l.hard}</span><img src="${resIcon(BLOCK_BY_KEY[l.base].drop) || ''}" alt=""><div class="grow"><b>${escapeHtml(l.name)}</b><div class="muted">${real.from.toLocaleString("de-DE")}–${real.to.toLocaleString("de-DE")} m</div></div>
            <span class="pa-ores">${ores.map((k) => `<img src="${resIcon(k) || ''}" title="${escapeHtml(resourceName(k))}" alt="">`).join('')}</span><span class="pa-st">${st === 'done' ? '✔' : st === 'next' ? '➜' : '🔒'}</span></div>`;
        })
        .join('')}</div>`;
  }).join('');
  return `${head}<div class="pa-grid">${planets}</div>`;
}
