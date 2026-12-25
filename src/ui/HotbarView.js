/**
 * Darstellung der Schnellleiste (Icon, Name, Beschriftung) – gemeinsam für HUD und Inventar.
 */
import { HOT_ITEMS, itemIconKey } from '../player/Items.js';
import { slotHas } from '../player/Hotbar.js';
import { TOOL_KINDS, toolFor } from '../progression/ToolRegistry.js';
import { itemIcon, toolIcon } from './Icons.js';
import { blockIconUrl } from '../world/TextureAtlas.js';
import { resourceName } from '../world/BlockRegistry.js';
import { fmt, fmtDec, escapeHtml } from '../core/util.js';

const ITEM = Object.fromEntries(HOT_ITEMS.map((i) => [i.key, i]));

/** { name, icon } eines Slot-Inhalts */
export function hotSlotVisual(ps, e) {
  if (!e) return { name: '', icon: '' };
  if (e.t === 'tool') {
    const lvl = ps.tools?.[e.k] || 0;
    const tool = toolFor(e.k, Math.max(1, lvl));
    return { name: lvl ? tool.name : TOOL_KINDS[e.k].name, icon: toolIcon(tool) };
  }
  if (e.t === 'item') {
    const it = ITEM[e.k];
    if (it.url) return { name: it.title(ps), icon: it.url(ps) };
    const ik = itemIconKey(it, ps);
    return { name: it.name, icon: itemIcon(ik) || blockIconUrl(ik) };
  }
  return { name: resourceName(e.k), icon: itemIcon(e.k) || blockIconUrl(e.k) };
}

/** Beschriftung über der Schnellleiste für den gewählten Slot */
export function hotSlotLabel(ps, e, stats) {
  if (!e) return '<span class="muted">Leerer Slot – im Inventar [I] belegen</span>';
  const { name } = hotSlotVisual(ps, e);
  if (!slotHas(ps, e)) return `<b>${escapeHtml(name)}</b> <span class="muted">· Nicht im Rucksack</span>`;
  if (e.t === 'tool') return `<b>${escapeHtml(name)}</b> <span class="muted">· Kraft ${fmtDec(stats.power)}${stats.maxArea ? ` · ${stats.area ? `${stats.area * 2 + 1}×${stats.area * 2 + 1}` : '1 Block'}` : ''}</span>`;
  if (e.t === 'item') {
    const it = ITEM[e.k];
    return `<b>${escapeHtml(it.title ? it.title(ps) : it.name)}</b> <span class="muted">· ${escapeHtml(it.info(ps))}${it.count ? ' Stück' : ''}</span>`;
  }
  return `<b>${escapeHtml(name)}</b> <span class="muted">· ${fmt(ps.inventory[e.k] || 0)} Stück · Rechtsklick setzt</span>`;
}
