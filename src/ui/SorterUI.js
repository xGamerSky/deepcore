/**
 * Erzsortierer: Filter wählen. Passende Items gehen zur Seite, der Rest geradeaus.
 */
import { SORT_FILTERS, RESOURCES, resourceName } from '../world/BlockRegistry.js';
import { escapeHtml } from '../core/util.js';
import { resIcon } from './InventoryUI.js';

export function openSorter(game, key) {
  game.ui.openPanel({
    key: 'sorter',
    title: '🔀 Erzsortierer',
    narrow: true,
    live: true,
    render: () => {
      const f = game.state.sorters.get(key);
      if (f === undefined) return '<p class="muted">Diesen Sortierer gibt es nicht mehr.</p>';
      const res = Object.keys(RESOURCES).filter((k) => !RESOURCES[k].item);
      return `<p class="muted" style="margin-top:0">Ein Förderband führt <b>in</b> den Sortierer. Items, die zum Filter passen, gehen auf ein Band, das <b>zur Seite</b> wegführt – alles andere auf das Band <b>geradeaus</b>. Fehlt das passende Band, staut sich das Item.</p>
        <div class="section-title">Filter</div>
        <div class="recipes">${Object.entries(SORT_FILTERS)
          .map(([k, d]) => `<button class="recipe ${f === k ? 'active' : ''}" data-act="filter" data-arg="${k}"><span class="r-name">${escapeHtml(d.name)}</span></button>`)
          .join('')}</div>
        <div class="section-title" style="margin-top:12px">… oder ein bestimmter Rohstoff</div>
        <div class="sorter-res">${res
          .map((k) => `<button class="small ${f === 'res:' + k ? 'primary' : ''}" data-act="filter" data-arg="res:${k}" title="${escapeHtml(resourceName(k))}"><img src="${resIcon(k) || ''}" alt="">${escapeHtml(resourceName(k))}</button>`)
          .join('')}</div>`;
    },
    actions: {
      filter: (f) => {
        game.net.sendToHost({ t: 'sorterFilter', k: key, f });
        game.sound.play('ui');
      },
    },
  });
}
