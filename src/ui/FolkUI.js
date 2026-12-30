/** Gespräch mit dem Tiefenvolk: Tauschangebote und ein Hinweis auf die Versunkene Stadt */
import { resourceName } from '../world/BlockRegistry.js';
import { escapeHtml, fmtDist } from '../core/util.js';
import { resIcon } from './InventoryUI.js';
import { iconUrl } from './Icons.js';
import { drawnIcon } from './DrawnIcons.js';
import { residentState } from '../multiplayer/Residents.js';
import { FOLK, folkName, folkKey, folkOffers, stockOf } from '../world/deep/DeepRules.js';

const metres = (n) => Math.round(n).toLocaleString('de-DE');
const SPECIAL = { key: ['Tiefenschlüssel', 'deepkey'], map: ['Schatzkarte', 'treasuremap'], mineral: ['Unbekanntes Mineral', 'mineral'] };
const nameOf = (k) => SPECIAL[k]?.[0] || (k === 'energyCores' ? 'Energiekern' : resourceName(k));
const iconOf = (k) => `<img src="${(SPECIAL[k] ? drawnIcon(SPECIAL[k][1]) : k === 'energyCores' ? iconUrl('energyCores') : resIcon(k)) || ''}" alt="">`;
const DIRS = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];

export function openFolk(game, site, i) {
  const planet = game.state.meta.planet,
    gen = game.state.world.gen,
    key = folkKey(planet, site, i),
    who = FOLK[i % FOLK.length];
  const big = gen.deep.big.find((b) => b.kind === 'city') || gen.deep.big[0];
  game.ui.openPanel({
    key: 'folk',
    title: folkName(site, i),
    live: true,
    render: () => {
      const s = residentState(game.state.meta, key),
        eco = game.state.economy;
      const row = (o, n) => {
        const left = stockOf(o) - s.used[n],
          have = eco.storage[o.give] || 0,
          ok = left > 0 && have >= o.n;
        return `<div class="trade-row">${iconOf(o.give)}<div class="grow"><b>${o.n}× ${escapeHtml(nameOf(o.give))}</b><div class="muted">Im Lager: ${have}</div></div><span class="muted">→</span>${iconOf(o.get)}<div class="grow"><b>${o.m}× ${escapeHtml(nameOf(o.get))}</b><div class="muted">${left > 0 ? `noch ${left}×` : 'ausverkauft'}</div></div><button class="small ${ok ? 'primary' : ''}" ${ok ? '' : 'disabled'} data-act="swap" data-arg="${n}:${s.r}">Tauschen</button></div>`;
      };
      const wait = s.t ? Math.max(1, Math.ceil((s.t - Date.now()) / 60000)) : 0;
      const dir = big && DIRS[Math.round((((Math.atan2(big.x - site.x, -(big.z - site.z)) / (Math.PI * 2)) * 8 + 8) % 8)) % 8];
      return `<div class="mineral-rare" style="--r:#6ff5e2">${who.title}</div><p class="muted" style="margin-top:4px">${who.hello}</p>
        ${big ? `<div class="section-title">Alte Geschichten</div><div class="row"><div class="grow">${big.kind === 'city' ? 'Unsere Vorfahren kamen aus einer großen Stadt. Sie liegt noch immer dort unten, im Wasser und im Dunkeln.' : 'Ganz unten schlägt etwas. Langsam, wie ein Herz. Wer es berührt, vergisst es nie.'}<div class="muted"><span>${metres(-big.y)} m tief</span> · <span>${fmtDist(Math.hypot(big.x - site.x, big.z - site.z))} entfernt</span> · <span>Richtung ${dir}</span></div></div><button class="small" data-act="mark">Wegpunkt</button></div>` : ''}
        <div class="section-title" style="margin-top:14px">Tauschhandel</div>
        ${folkOffers(gen, site, i, s.r).map(row).join('')}
        <p class="muted" style="font-size:13px">Getauscht wird aus dem gemeinsamen Lager.${wait ? ` Neue Angebote in ${wait} Minuten.` : ''}</p>`;
    },
    actions: {
      swap: (a) => {
        const [o, r] = a.split(':').map(Number);
        game.net.sendToHost({ t: 'deep', op: 'trade', x: site.x, y: site.y, z: site.z, i, o, r });
        game.sound.play('coin', 0.5);
      },
      mark: () => {
        if (!(game.state.waypoints || []).some((w) => Math.hypot(w.x - big.x, w.z - big.z) < 3 && Math.abs(w.y - big.y) < 40)) game.net.sendToHost({ t: 'waypoint', op: 'add', n: big.name, x: big.x, y: big.y, z: big.z });
        game.ui.toast('Wegpunkt gesetzt – der Kompass zeigt den Weg.', 'good');
      },
    },
  });
}
