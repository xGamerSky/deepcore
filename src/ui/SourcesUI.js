/** Kasten „So bekommt ihr es“: Fundort oder Rezept für jedes Material einer Kostenliste */
import { sourceRows } from '../progression/Sources.js';
import { resourceName } from '../world/BlockRegistry.js';
import { resIcon } from './InventoryUI.js';
import { itemIcon } from './Icons.js';
import { escapeHtml } from '../core/util.js';

export function sourcesHtml(game, cost) {
  const meta = game.state.meta;
  const rows = sourceRows(cost, meta.gen, meta.planet || 'terra');
  if (!rows.length) return '';
  return `<div class="srcs"><div class="srcs-t">So bekommt ihr es</div>${rows
    .filter((r, i) => rows[i - 1]?.key !== r.key)
    .map((r) => {
      const where = rows.filter((x) => x.key === r.key).map((x) => `<span>${escapeHtml(x.text)}</span>`);
      return `<div class="src"><img src="${resIcon(r.key) || itemIcon(r.key) || ''}" alt=""><div><b>${escapeHtml(resourceName(r.key))}</b>${where.join('')}</div></div>`;
    })
    .join('')}</div>`;
}
