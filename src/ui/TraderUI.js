/** Handel mit dem reisenden Händler (Weltereignis): Er kauft aus dem gemeinsamen Lager und verkauft Seltenes. */
import { resourceName } from '../world/BlockRegistry.js';
import { escapeHtml, fmt } from '../core/util.js';
import { resIcon } from './InventoryUI.js';
import { iconUrl } from './Icons.js';

const nameOf = (k) => (k === 'energyCores' ? 'Energiekern' : resourceName(k));
const iconOf = (k) => `<img src="${(k === 'energyCores' ? iconUrl('energyCores') : resIcon(k)) || ''}" alt="">`;

export function openTrader(game) {
  game.ui.openPanel({
    key: 'trader',
    title: 'Reisender Händler',
    live: true,
    render: () => {
      const tr = game.state.meta.trader;
      if (!tr || tr.planet !== game.state.meta.planet) return '<p class="muted">Der Händler ist weitergezogen.</p>';
      const eco = game.state.economy;
      const row = (o, right, sub) => `<div class="trade-row">${iconOf(o.k)}<div class="grow"><b>${escapeHtml(nameOf(o.k))}</b><div class="muted">${sub}</div></div>${right}</div>`;
      return `<div class="row" style="margin-bottom:8px"><div class="grow muted">Er zahlt mehr als die Verkaufsstation und hat Seltenes dabei.</div><b class="credits">${fmt(eco.credits)} ¢</b></div>
        <div class="section-title">Er kauft (aus dem Lager)</div>
        ${tr.buy
          .map((o, i) => {
            const have = Math.min(o.n, eco.storage[o.k] || 0);
            return row(o, `<button ${have ? '' : 'disabled'} data-act="sell" data-arg="${i}:10">10</button><button class="primary" ${have ? '' : 'disabled'} data-act="sell" data-arg="${i}:${have}">Alle (${fmt(have)})</button>`, `<b class="credits">${fmt(o.price)} ¢</b> pro Stück · nimmt noch ${fmt(o.n)}`);
          })
          .join('')}
        <div class="section-title" style="margin-top:14px">Er verkauft</div>
        ${tr.sell.map((o, i) => row(o, `<button class="primary" ${o.n > 0 && eco.credits >= o.cost ? '' : 'disabled'} data-act="buy" data-arg="${i}">${fmt(o.cost)} ¢</button>`, o.n > 0 ? `${o.per} Stück · noch ${o.n}-mal` : 'ausverkauft')).join('')}
        <p class="muted" style="font-size:13px">Gekauftes liegt im gemeinsamen Lager.</p>`;
    },
    actions: {
      sell: (a) => {
        const [i, n] = a.split(':').map(Number);
        game.net.sendToHost({ t: 'trade', op: 'sell', i, n });
        game.sound.play('coin', 0.5);
      },
      buy: (i) => {
        game.net.sendToHost({ t: 'trade', op: 'buy', i: +i });
        game.sound.play('coin', 0.5);
      },
    },
  });
}
