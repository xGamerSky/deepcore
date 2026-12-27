/**
 * Übersichtliche Ansicht des gemeinsamen Lagers (Lager [E] und Inventar → Gemeinsames Lager).
 *
 * Zwei Ansichten, umschaltbar über der Liste:
 *  - Kategorien: Rohstoffe nach Art gruppiert, jede Gruppe einklappbar; sortiert nach Wert, Menge, Name
 *    oder von Hand (Ziehen innerhalb der Gruppe).
 *  - Eigene Ordnung: feste Fächer wie im Inventar, jeder Stapel lässt sich in jedes Fach ziehen.
 *
 * Die Ansicht gehört dem einzelnen Spieler (playerState.storeView), der Inhalt allen.
 */
import { RESOURCES, BLOCK_BY_KEY, resourceName, resourceValue, resourceColor } from '../world/BlockRegistry.js';
import { itemsValue } from '../resources/Economy.js';
import { resIcon } from './InventoryUI.js';
import { fmt, escapeHtml } from '../core/util.js';
import { tr } from '../core/i18n.js';

export const STORE_CATS = [
  { key: 'bar', name: 'Barren & Legierungen', icon: 'iron_bar' },
  { key: 'ore', name: 'Erze', icon: 'iron' },
  { key: 'gem', name: 'Edelsteine & Funde', icon: 'emerald' },
  { key: 'rock', name: 'Gestein', icon: 'stone' },
  { key: 'soil', name: 'Böden', icon: 'dirt' },
  { key: 'wood', name: 'Holz & Pflanzen', icon: 'oak_log' },
  { key: 'food', name: 'Ernte & Fische', icon: 'wheat' },
  { key: 'build', name: 'Baumaterial', icon: 'stonebrick' },
  { key: 'part', name: 'Bauteile', icon: 'cog' },
  { key: 'gear', name: 'Ausrüstung & Technik', icon: 'torch' },
];

/** Keine Metalle, sondern Edelsteine, Kristalle und Fundstücke */
const GEMS = new Set(
  'corecrystal flint quartz fossil amber ruby frostcrystal sapphire plasmaore emerald diamond peridot garnet fireopal aquamarine glowcrystal sporecap resocrystal plasmavein duck'.split(' '),
);
const BUILD = /^(glass|planks|stairs_|door|slab_|fence_|window_|sign$|table$|chair$|shelf$|barrel$|crate$)|brick$/;
const PARTS = new Set(['cog', 'cable', 'circuit', 'pipe']);

export function storeCat(key) {
  const r = RESOURCES[key];
  if (!r || r.item || key === 'rocket_fuel') return 'gear';
  if (r.food) return 'food';
  if (PARTS.has(key)) return 'part';
  if (BUILD.test(key)) return 'build';
  if (r.bar) return 'bar';
  if (GEMS.has(key)) return 'gem';
  const t = BLOCK_BY_KEY[key]?.type;
  if (t === 'soil' || t === 'rock') return t;
  return t === 'wood' || t === 'plant' ? 'wood' : 'ore';
}

const SORTS = { value: 'Wert', count: 'Menge', name: 'Name', own: 'Von Hand' };
/** Fächer pro Reihe in der eigenen Ordnung (muss zu .sv-grid in styles.css passen) */
const COLS = 9;

/** Ansicht des Spielers (fehlende oder kaputte Angaben werden ergänzt) */
export function storeView(ps) {
  const v = ps.storeView && typeof ps.storeView === 'object' ? ps.storeView : (ps.storeView = {});
  if (v.mode !== 'free') v.mode = 'cat';
  if (!SORTS[v.sort]) v.sort = 'value';
  for (const k of ['closed', 'order', 'slots']) if (!Array.isArray(v[k])) v[k] = [];
  return v;
}

const present = (items) => Object.keys(items || {}).filter((k) => items[k] > 0);

/** Rohstoffe in der eingestellten Reihenfolge */
function sorted(v, items, keys) {
  const worth = (k) => resourceValue(k) * items[k];
  const byValue = (a, b) => worth(b) - worth(a) || resourceName(a).localeCompare(resourceName(b));
  if (v.sort === 'count') return keys.sort((a, b) => items[b] - items[a] || byValue(a, b));
  if (v.sort === 'name') return keys.sort((a, b) => resourceName(a).localeCompare(resourceName(b)));
  if (v.sort === 'own') {
    const at = new Map(v.order.map((k, i) => [k, i]));
    return keys.sort((a, b) => (at.get(a) ?? 1e6) - (at.get(b) ?? 1e6) || byValue(a, b));
  }
  return keys.sort(byValue);
}

/** Nicht leere Kategorien mit ihren Rohstoffen: [{ key, name, icon, closed, keys }] */
export function storeGroups(ps, items) {
  const v = storeView(ps);
  const by = {};
  for (const k of present(items)) (by[storeCat(k)] ??= []).push(k);
  return STORE_CATS.filter((c) => by[c.key]).map((c) => ({ ...c, closed: v.closed.includes(c.key), keys: sorted(v, items, by[c.key]) }));
}

/** Kategorie auf- oder zuklappen */
export function toggleCat(ps, key) {
  const v = storeView(ps);
  v.closed = v.closed.includes(key) ? v.closed.filter((k) => k !== key) : [...v.closed, key];
}

/** Eigene Ordnung: neue Rohstoffe bekommen das erste freie Fach, leere behalten ihren Platz */
function fillSlots(v, items) {
  const seen = new Set();
  v.slots = v.slots.map((k) => (k && RESOURCES[k] && !seen.has(k) ? (seen.add(k), k) : null));
  const fresh = sorted({ ...v, sort: v.sort === 'own' ? 'value' : v.sort }, items, present(items).filter((k) => !seen.has(k)));
  for (const k of fresh) {
    const i = v.slots.indexOf(null);
    if (i >= 0) v.slots[i] = k;
    else v.slots.push(k);
  }
}

/** Eigene Ordnung lückenlos neu anlegen: nach Kategorie, darin nach der gewählten Sortierung */
export function tidySlots(ps, items) {
  storeView(ps).slots = storeGroups(ps, items).flatMap((g) => g.keys);
}

/** Ein Fach. side: 'store' | 'bag', at: Nummer des Fachs in der eigenen Ordnung */
function cell(k, n, side, selected, at) {
  const icon = resIcon(k);
  return `<button class="islot ${selected ? 'sel' : ''}" data-act="svPick" data-arg="${side}:${k}" data-sv="${side}:${k}" data-name="${escapeHtml(resourceName(k))}" ${at === undefined ? '' : `data-slot="${at}"`}>
    ${icon ? `<img src="${icon}" alt="">` : `<i class="dot big" style="background:${resourceColor(k)}"></i>`}<span class="c">${fmt(n)}</span></button>`;
}
const blank = (at) => `<div class="islot empty" ${at === undefined ? '' : `data-slot="${at}"`}></div>`;

/** Rucksack als Raster (linke Seite im Lagerfenster) */
export function bagHtml(items, selected) {
  const keys = present(items).sort((a, b) => resourceValue(b) * items[b] - resourceValue(a) * items[a]);
  const cells = keys.map((k) => cell(k, items[k], 'bag', selected === k));
  while (cells.length < 20 || cells.length % 4) cells.push(blank());
  return `<div class="igrid sv-grid bag">${cells.join('')}</div>`;
}

/** Werkzeugleiste + Inhalt des Lagers */
export function storeHtml(ps, items, { selected = null, query = '' } = {}) {
  const v = storeView(ps);
  const free = v.mode === 'free';
  const groups = storeGroups(ps, items);
  const seg = (act, list, cur) => `<div class="sv-seg">${list.map(([k, l]) => `<button class="small ${k === cur ? 'active' : ''}" data-act="${act}" data-arg="${k}">${l}</button>`).join('')}</div>`;
  const allClosed = groups.length > 0 && groups.every((g) => g.closed);
  const bar = `<div class="sv-bar">
      ${seg('svMode', [['cat', 'Kategorien'], ['free', 'Eigene Ordnung']], v.mode)}
      <input type="text" class="sv-search" placeholder="Suchen …" value="${escapeHtml(query)}" spellcheck="false" maxlength="30">
      ${free ? '<button class="small" data-act="svTidy" title="Alle Fächer lückenlos nach Kategorien ordnen">Aufräumen</button>' : `<button class="small" data-act="svAll">${allClosed ? 'Alle aufklappen' : 'Alle zuklappen'}</button>`}
    </div>
    ${free ? '' : `<div class="sv-bar sub"><span class="muted">Sortieren:</span>${seg('svSort', Object.entries(SORTS), v.sort)}</div>`}`;
  let body;
  if (!groups.length) body = '<p class="muted">Das Lager ist leer.</p>';
  else if (free) {
    fillSlots(v, items);
    const last = v.slots.reduce((m, k, i) => (k && items[k] > 0 ? i : m), 0);
    const total = (Math.floor(last / COLS) + 2) * COLS;
    const cells = [];
    for (let i = 0; i < total; i++) {
      const k = v.slots[i];
      cells.push(k && items[k] > 0 ? cell(k, items[k], 'store', selected === k, i) : blank(i));
    }
    body = `<div class="igrid sv-grid">${cells.join('')}</div>`;
  } else
    body = groups
      .map((g) => {
        const worth = itemsValue(Object.fromEntries(g.keys.map((k) => [k, items[k]])));
        const minis = g.closed ? `<span class="sv-mini">${g.keys.slice(0, 7).map((k) => `<img src="${resIcon(k) || ''}" alt="">`).join('')}${g.keys.length > 7 ? `<i>+${g.keys.length - 7}</i>` : ''}</span>` : '';
        return `<section class="sv-cat ${g.closed ? 'closed' : ''}" data-cat="${g.key}">
          <div class="sv-head" data-act="svCat" data-arg="${g.key}" title="${g.closed ? 'Aufklappen' : 'Zuklappen'}"><i class="sv-arrow"></i><img src="${resIcon(g.icon) || ''}" alt=""><b>${g.name}</b><span class="muted">${g.keys.length}</span>${minis}<span class="grow"></span><span class="credits">${fmt(worth)} ¢</span></div>
          <div class="igrid sv-grid">${g.keys.map((k) => cell(k, items[k], 'store', selected === k)).join('')}</div>
        </section>`;
      })
      .join('');
  return `${bar}<div class="sv-scroll">${body}<p class="muted sv-none" hidden>Nichts gefunden.</p></div>`;
}

/** Stapel in der Kategorie-Ansicht vor/hinter einen anderen derselben Kategorie legen */
function moveInCat(ps, items, key, target) {
  const v = storeView(ps);
  const groups = storeGroups(ps, items);
  const g = groups.find((x) => x.keys.includes(key));
  if (!g?.keys.includes(target)) return false;
  const from = g.keys.indexOf(key),
    to = g.keys.indexOf(target);
  g.keys.splice(from, 1);
  g.keys.splice(to, 0, key);
  const shown = groups.flatMap((x) => x.keys);
  // gerade leere Rohstoffe behalten ihren Rang hinter den sichtbaren
  v.order = [...shown, ...v.order.filter((k) => !shown.includes(k))];
  v.sort = 'own';
  return true;
}

function moveToSlot(ps, key, at) {
  const v = storeView(ps);
  while (v.slots.length <= at) v.slots.push(null);
  const from = v.slots.indexOf(key);
  if (from >= 0) v.slots[from] = v.slots[at];
  v.slots[at] = key;
}

/**
 * Steuerung für ein Fenster mit Lager-Ansicht.
 * @param {{ items: () => Object<string, number>, put?: (key:string)=>void, take?: (key:string)=>void }} opts
 *        put/take: ganzen Stapel ein-/auslagern (nur am Lager selbst)
 */
export function storeControls(game, { items, put, take }) {
  const ps = () => game.playerState;
  /** gewählter Stapel: { side, key } */
  let sel = null;
  let query = '';
  let scroll = 0;
  let tip = null;
  const hideTip = () => {
    tip?.remove();
    tip = null;
  };
  const redraw = () => {
    game.sound.playFx('click', 0.6);
    game.ui.refresh();
  };
  const transfer = (side, key) => (side === 'bag' ? put : take)?.(key);

  const filter = (root) => {
    const q = query.trim().toLocaleLowerCase();
    const box = root.querySelector('.sv-scroll');
    if (!box) return;
    box.classList.toggle('searching', !!q);
    let hits = 0;
    box.querySelectorAll('.islot').forEach((el) => {
      const ok = !q || !!el.dataset.sv && label(el).toLocaleLowerCase().includes(q);
      el.hidden = !ok;
      if (ok) hits++;
    });
    box.querySelectorAll('.sv-cat').forEach((c) => (c.hidden = !!q && !c.querySelector('.islot:not([hidden])')));
    const none = box.querySelector('.sv-none');
    if (none) none.hidden = !q || hits > 0;
  };
  const label = (el) => tr(el.dataset.name);

  const showTip = (el) => {
    hideTip();
    const [side, k] = el.dataset.sv.split(':');
    const n = (side === 'bag' ? ps().inventory : items())[k] || 0;
    tip = document.createElement('div');
    tip.className = 'sv-tip';
    tip.innerHTML = `<b>${escapeHtml(resourceName(k))}</b><br><span>${fmt(n)} × ${fmt(resourceValue(k))} ¢ = ${fmt(resourceValue(k) * n)} ¢</span>`;
    document.body.append(tip);
    const r = el.getBoundingClientRect();
    tip.style.left = Math.max(tip.offsetWidth / 2 + 6, Math.min(innerWidth - tip.offsetWidth / 2 - 6, r.left + r.width / 2)) + 'px';
    tip.style.top = (r.top > tip.offsetHeight + 14 ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + 'px';
  };

  const drag = (ev, el) => {
    if (ev.button !== 0) return;
    const [side, key] = el.dataset.sv.split(':');
    const x0 = ev.clientX,
      y0 = ev.clientY;
    let ghost = null;
    let last = ev;
    let timer = 0;
    const box = document.querySelector('#panel-root .sv-scroll');
    /** Ziel unter der Maus: { el, run } oder null */
    const target = (e) => {
      const at = document.elementFromPoint(e.clientX, e.clientY);
      if (!at) return null;
      const bag = at.closest('.sv-bag');
      if (bag) return side === 'store' && take ? { el: bag, run: () => transfer(side, key) } : null;
      const store = at.closest('.sv-store');
      if (!store) return null;
      const free = storeView(ps()).mode === 'free';
      const slot = at.closest('[data-slot]');
      if (free && slot) {
        return {
          el: slot,
          run: () => {
            moveToSlot(ps(), key, +slot.dataset.slot);
            if (side === 'bag') transfer(side, key);
          },
        };
      }
      if (side === 'bag') return put ? { el: store, run: () => transfer(side, key) } : null;
      const other = at.closest('[data-sv]');
      if (!other) return null;
      const k = other.dataset.sv.split(':')[1];
      return k !== key && storeCat(k) === storeCat(key) ? { el: other, run: () => moveInCat(ps(), items(), key, k) } : null;
    };
    const clear = () => document.querySelectorAll('#panel-root .over').forEach((n) => n.classList.remove('over'));
    const move = (e) => {
      last = e;
      if (!ghost) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
        hideTip();
        ghost = document.createElement('img');
        ghost.className = 'drag-ghost';
        ghost.src = el.querySelector('img')?.src || '';
        document.body.append(ghost);
        el.classList.add('dragging');
        // am oberen/unteren Rand mitscrollen
        timer = setInterval(() => {
          if (!box) return;
          const r = box.getBoundingClientRect();
          if (last.clientX < r.left || last.clientX > r.right) return;
          if (last.clientY < r.top + 36) box.scrollTop -= 12;
          else if (last.clientY > r.bottom - 36) box.scrollTop += 12;
        }, 16);
      }
      ghost.style.left = e.clientX + 'px';
      ghost.style.top = e.clientY + 'px';
      clear();
      target(e)?.el.classList.add('over');
    };
    const end = (e) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('blur', end);
      clearInterval(timer);
      if (!ghost) return;
      ghost.remove();
      el.classList.remove('dragging');
      clear();
      if (e.type !== 'pointerup') return;
      const t = target(e);
      if (!t) return;
      t.run();
      setTimeout(redraw, 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('blur', end);
  };

  return {
    /** gewählter Stapel, falls noch vorhanden: { side, key, n } */
    selected: () => {
      const n = sel ? (sel.side === 'bag' ? ps().inventory : items())[sel.key] || 0 : 0;
      if (!n) sel = null;
      return sel && { ...sel, n };
    },
    html: () => storeHtml(ps(), items(), { selected: sel?.side === 'store' ? sel.key : null, query }),
    afterRender: (root) => {
      hideTip();
      const box = root.querySelector('.sv-scroll');
      if (box) {
        box.scrollTop = scroll;
        box.addEventListener('scroll', () => {
          scroll = box.scrollTop;
          hideTip();
        });
      }
      root.querySelectorAll('[data-sv]').forEach((el) => {
        el.addEventListener('pointerdown', (e) => drag(e, el));
        el.addEventListener('pointerenter', (e) => !e.buttons && showTip(el));
        el.addEventListener('pointerleave', hideTip);
      });
      const input = root.querySelector('.sv-search');
      input?.addEventListener('input', () => {
        query = input.value;
        filter(root);
      });
      input?.addEventListener('keydown', (e) => {
        if (e.code !== 'Escape' && e.code !== 'Enter') return;
        // Esc leert erst die Suche, ohne Suchtext schließt es das Fenster
        if (e.code === 'Escape' && query) e.stopPropagation();
        if (e.code === 'Escape') query = input.value = '';
        input.blur();
        filter(root);
      });
      filter(root);
    },
    onClose: hideTip,
    actions: {
      svPick: (arg, _el, e) => {
        const [side, key] = arg.split(':');
        if (e?.shiftKey && (side === 'bag' ? put : take)) return transfer(side, key);
        sel = sel?.side === side && sel.key === key ? null : { side, key };
        redraw();
      },
      svMode: (m) => {
        storeView(ps()).mode = m;
        // beim ersten Mal nach Kategorien vorsortiert anfangen
        if (m === 'free' && !storeView(ps()).slots.length) tidySlots(ps(), items());
        scroll = 0;
        redraw();
      },
      svSort: (s) => {
        const v = storeView(ps());
        // „Von Hand“ beginnt mit der Reihenfolge, die gerade zu sehen ist
        if (s === 'own' && !v.order.length) v.order = storeGroups(ps(), items()).flatMap((g) => g.keys);
        v.sort = s;
        redraw();
      },
      svCat: (k) => {
        toggleCat(ps(), k);
        redraw();
      },
      svAll: () => {
        const v = storeView(ps());
        const g = storeGroups(ps(), items());
        v.closed = g.every((x) => x.closed) ? [] : STORE_CATS.map((c) => c.key);
        redraw();
      },
      svTidy: () => {
        tidySlots(ps(), items());
        redraw();
      },
    },
  };
}
