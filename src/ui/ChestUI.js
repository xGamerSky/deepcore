/**
 * Kiste: ein gesetzter Lagerblock (gehört allen). Inhalt verwaltet der Host (state.chests).
 * Praktisch als Zwischenlager tief unten in der Mine – kein Weg zurück zur Oberfläche nötig.
 */
import { resourceName, resourceValue } from '../world/BlockRegistry.js';
import { tradeable, itemsCount, itemsValue } from '../resources/Economy.js';
import { fmt, escapeHtml } from '../core/util.js';
import { resIcon } from './InventoryUI.js';
import { CHEST_CAP } from '../machines/Power.js';
import { playerStats } from '../progression/UpgradeManager.js';

function rows(items, dir) {
  const list = Object.entries(items || {})
    .filter(([, n]) => n > 0)
    .sort((a, b) => resourceValue(b[0]) * b[1] - resourceValue(a[0]) * a[1]);
  if (!list.length) return `<p class="muted">${dir === 'put' ? 'Rucksack ist leer.' : 'Die Kiste ist leer.'}</p>`;
  const arrow = dir === 'put' ? '→' : '←';
  return `<table class="list chest-table">${list
    .map(
      ([k, n]) => `<tr><td><img class="ci" src="${resIcon(k) || ''}" alt="">${escapeHtml(resourceName(k))}</td>
        <td class="num">${fmt(n)}</td>
        <td class="num"><button class="small" data-act="${dir}" data-arg="${k}:1">${arrow} 1</button>
        ${n > 1 ? `<button class="small" data-act="${dir}" data-arg="${k}:${n}">${arrow} Alle</button>` : ''}</td></tr>`,
    )
    .join('')}</table>`;
}

export function openChest(game, key) {
  const chest = () => game.state.chests.get(key);
  const put = (all) => {
    const items = game.inventory.claim(all, 'chestPut');
    if (itemsCount(items)) game.net.sendToHost({ t: 'chestPut', k: key, items });
  };
  const take = (items) => {
    if (itemsCount(items)) game.net.sendToHost({ t: 'chestTake', k: key, items, room: game.inventory.free });
  };
  game.ui.openPanel({
    key: 'chest',
    title: '🧰 Kiste',
    live: true,
    render: () => {
      const c = chest();
      if (!c) return '<p class="muted">Diese Kiste gibt es nicht mehr.</p>';
      const inv = game.playerState.inventory;
      return `<p class="muted" style="margin-top:0">Gemeinsame Kiste${c.by ? ` von <b>${escapeHtml(c.by)}</b>` : ''} – alle Mitspieler können sie benutzen. Wird sie abgebaut, fällt der Inhalt heraus.</p>
        <div class="two-col">
          <div><div class="section-title">Dein Rucksack · ${fmt(game.inventory.count)}/${fmt(game.inventory.capacity)}</div>${rows(inv, 'put')}</div>
          <div><div class="section-title">Kiste · ${fmt(itemsCount(c.items))} / ${fmt(CHEST_CAP)} · ${fmt(itemsValue(c.items))} ¢</div>${rows(c.items, 'take')}</div>
        </div>`;
    },
    footer: () => {
      const c = chest();
      if (!c) return '';
      const deep = game.tubeBlocked(+key.split(',')[1]),
        left = game.playerState.inventory.balloon || 0,
        pn = deep ? left > 0 : game.playerState.upgrades?.pneumatic > 0;
      const wait = Math.ceil(game.pneumaticT || 0);
      return `${pn ? `<button data-act="ship" ${itemsCount(tradeable(c.items)) && wait <= 0 ? '' : 'disabled'} title="Rohstoffe der Kiste ins gemeinsame Lager schicken">${deep ? `🎈 Mit Ballon ins Lager (${left})` : '📮 Per Rohrpost ins Lager'}${wait > 0 ? ` (${wait} s)` : ''}</button>` : ''}
        <button data-act="takeAll" ${itemsCount(c.items) ? '' : 'disabled'}>Alles nehmen</button>
        <button class="primary" data-act="putAll" ${itemsCount(tradeable(game.playerState.inventory)) ? '' : 'disabled'}>Rohstoffe einlagern</button>`;
    },
    actions: {
      put: (arg) => {
        const [k, n] = arg.split(':');
        put({ [k]: Math.min(+n, game.playerState.inventory[k] || 0) });
      },
      take: (arg) => {
        const [k, n] = arg.split(':');
        take({ [k]: +n });
      },
      putAll: () => put(tradeable(game.playerState.inventory)),
      ship: () => {
        if ((game.pneumaticT || 0) > 0) return;
        const balloon = game.tubeBlocked(+key.split(',')[1]);
        if (balloon && !(game.inventory.spare('balloon') > 0)) return;
        game.net.sendToHost({ t: 'chestShip', k: key, balloon });
        game.pneumaticT = balloon ? 4 : playerStats(game.playerState).pneumaticCooldown;
        game.sound.playFx('pneumatic');
      },
      takeAll: () => {
        const c = chest();
        if (!c) return;
        // Ausrüstung immer, Rohstoffe so viele in den Rucksack passen (prüft der Host)
        const items = {};
        for (const [k, n] of Object.entries(c.items)) if (n > 0) items[k] = n;
        take(items);
      },
    },
  });
}
