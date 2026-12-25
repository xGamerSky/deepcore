/** Schaltpult einer stillgelegten Station: Generator mit Brennstoff aus dem gemeinsamen Lager starten */
import { resourceName } from '../world/BlockRegistry.js';
import { escapeHtml } from '../core/util.js';
import { resIcon } from './InventoryUI.js';
import { STARTERS, isPowered } from '../multiplayer/SitePower.js';

export function openStation(game, site) {
  const planet = game.state.meta.planet;
  game.ui.openPanel({
    key: 'station',
    title: 'Generator',
    live: true,
    render: () => {
      if (isPowered(game.state.meta, planet, site)) return '<p>Der Generator läuft. Licht und Heizung sind an, die Schatzkammer ist offen.</p>';
      const row = (f, i) => {
        const have = game.state.economy.storage[f.key] || 0;
        return `<div class="trade-row"><img src="${resIcon(f.key) || ''}" alt=""><div class="grow"><b>${f.n}× ${escapeHtml(resourceName(f.key))}</b><div class="muted">Im Lager: ${have}</div></div><button class="primary" ${have >= f.n ? '' : 'disabled'} data-act="start" data-arg="${i}">Einschalten</button></div>`;
      };
      return `<p>Die Anlage ist eingefroren und ohne Strom. Mit Brennstoff aus dem gemeinsamen Lager springt sie wieder an: Das Eis taut, und das Tor zur Schatzkammer öffnet sich.</p>
        <div class="section-title">Brennstoff</div>${STARTERS.map(row).join('')}
        <p class="muted" style="font-size:13px">Eine der beiden Sorten genügt. Der Generator läuft danach für immer.</p>`;
    },
    actions: {
      start: (i) => game.net.sendToHost({ t: 'sitePower', x: site.x, z: site.z, i: +i }),
    },
  });
}
