/** Fundbuch: Mineraliensammlung, Schlüssel und Schatzkarten des Teams – und das Fenster einer Vitrine */
import { escapeHtml, fmt, fmtDist } from '../core/util.js';
import { tr, language } from '../core/i18n.js';
import { planetByKey } from '../progression/PlanetManager.js';
import { deepState, MAX_FINDS } from '../world/deep/DeepRules.js';
import { mineralOf, mineralWorth, RARITY, PATTERNS, FORM_NAMES } from '../world/deep/Minerals.js';
import { mineralIcon, hasMineralIcon } from '../world/deep/MineralView.js';
import { drawnIcon } from './DrawnIcons.js';

/** „Gebänderter Velanit“ */
export function mineralName(f) {
  const m = mineralOf(f.s),
    word = PATTERNS[m.pattern],
    stem = language() === 'en' && m.stem.endsWith('it') ? m.stem + 'e' : m.stem;
  return (word ? tr(word) + ' ' : '') + stem;
}
const metres = (n) => Math.round(n).toLocaleString('de-DE');
const grams = (g) => (g >= 1000 ? `${(g / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} kg` : `${g} g`);

const SORTS = [['new', 'Neueste'], ['rare', 'Seltenste'], ['worth', 'Wertvollste'], ['deep', 'Tiefste']];
let sort = 'new',
  picked = null;

/** Stellen der Sammlung in gewählter Reihenfolge */
function order(finds) {
  const l = finds.map((f, i) => ({ f, i }));
  if (sort === 'rare') return l.sort((a, b) => mineralOf(b.f.s).rarity - mineralOf(a.f.s).rarity || mineralWorth(b.f) - mineralWorth(a.f));
  if (sort === 'worth') return l.sort((a, b) => mineralWorth(b.f) - mineralWorth(a.f));
  if (sort === 'deep') return l.sort((a, b) => b.f.d - a.f.d);
  return l.reverse();
}

const tile = ({ f, i }, act = 'pick') => {
  const m = mineralOf(f.s);
  return `<button class="mineral-tile ${picked === f.s ? 'on' : ''}" style="--r:${RARITY[m.rarity].color}" data-act="${act}" data-arg="${i}:${f.s}" title="${escapeHtml(mineralName(f))}"><img data-min="${f.s}" ${hasMineralIcon(f.s) ? `src="${mineralIcon(f.s)}"` : ''} alt=""></button>`;
};
/** Bilder nach und nach zeichnen, damit das Fenster sofort aufgeht */
function paint(root) {
  const todo = [...root.querySelectorAll('img[data-min]:not([src])')];
  const step = () => {
    const t0 = performance.now();
    while (todo.length && performance.now() - t0 < 9) {
      const im = todo.shift();
      if (!im.isConnected) return;
      im.src = mineralIcon(+im.dataset.min);
    }
    if (todo.length) requestAnimationFrame(step);
  };
  step();
}
const facts = (f) => {
  const m = mineralOf(f.s);
  return `<div class="mineral-card" style="--r:${RARITY[m.rarity].color}">
    <img src="${mineralIcon(f.s)}" alt="">
    <div class="grow"><b>${escapeHtml(mineralName(f))}</b>
      <div class="mineral-rare">${RARITY[m.rarity].name}</div>
      <div class="muted">${FORM_NAMES[m.form]}</div>
      <div class="muted">${grams(m.grams)}</div>
      <div class="muted"><span>Fundtiefe:</span> <span>${metres(f.d)} m</span></div>
      <div class="muted">${escapeHtml(planetByKey(f.p)?.name || '')}</div>
    </div></div>`;
};
const sorter = () => `<div class="row wrap mineral-sort">${SORTS.map(([k, n]) => `<button class="small ${sort === k ? 'active' : ''}" data-act="sort" data-arg="${k}">${n}</button>`).join('')}</div>`;

export function openFinds(game, tab = 'finds') {
  const st = () => deepState(game.state.meta);
  picked = null;
  game.ui.openPanel({
    key: 'finds',
    title: 'Fundbuch',
    icon: `<img src="${drawnIcon('mineral')}" alt="">`,
    live: true,
    tab,
    tabs: [
      { key: 'finds', label: 'Mineralien' },
      { key: 'keys', label: 'Schlüssel & Karten' },
    ],
    render: (t) => {
      const s = st();
      if (t === 'keys')
        return `<div class="row"><img src="${drawnIcon('deepkey')}" width="52" height="52" alt=""><div class="grow"><b>Tiefenschlüssel</b><div class="muted">Öffnen die Tresorräume unter 2.500 m. Ihr findet sie in Truhen der Tiefe, der Schlüsselschmied des Tiefenvolks macht auch welche.</div></div><b class="mineral-count">${s.keys}</b></div>
          <div class="section-title" style="margin-top:14px">Schatzkarten</div>
          ${
            s.maps.length
              ? s.maps
                  .map(
                    (m, i) => `<div class="trade-row"><img src="${drawnIcon('treasuremap')}" alt=""><div class="grow"><b>Verborgene Schatzkammer</b><div class="muted"><span>${escapeHtml(planetByKey(m.p)?.name || m.p)}</span> · <span>${metres(-m.y)} m tief</span>${
                      m.p === game.state.meta.planet ? ` · <span>${fmtDist(Math.hypot(m.x - game.player.pos.x, m.z - game.player.pos.z))} entfernt</span>` : ''
                    }</div></div>${m.p === game.state.meta.planet ? `<button class="small" data-act="mark" data-arg="${i}">Wegpunkt</button>` : ''}</div>`,
                  )
                  .join('')
              : '<p class="muted">Noch keine Karte. Manche Truhen in der Tiefe enthalten eine.</p>'
          }`;
      if (!s.finds.length) return '<p class="muted">Noch keine Mineralien. Baut in den Riesenhöhlen unter 2.500 m die Mineralstufen ab: Jedes Stück sieht anders aus, keins gibt es zweimal.</p>';
      const at = s.finds.findIndex((f) => f.s === picked),
        f = s.finds[at];
      return `${sorter()}
        ${f ? facts(f) + `<div class="row" style="margin:10px 0"><span class="muted grow">Stelle es in einer Vitrine aus oder verkaufe es.</span><button data-act="sell" data-arg="${at}:${f.s}">Verkaufen · ${fmt(mineralWorth(f))} ¢</button></div>` : ''}
        <div class="mineral-grid">${order(s.finds).map((q) => tile(q)).join('')}</div>`;
    },
    footer: (t) => (t === 'finds' ? `<span class="muted">${st().finds.length} / ${MAX_FINDS}</span>` : ''),
    actions: {
      sort: (k) => {
        sort = k;
        game.ui.refresh();
      },
      pick: (a) => {
        picked = +a.split(':')[1];
        game.ui.refresh();
      },
      sell: (a) => {
        const [i, s] = a.split(':').map(Number);
        game.net.sendToHost({ t: 'deep', op: 'sell', i, s });
        game.sound.play('coin', 0.6);
        picked = null;
      },
      mark: (i) => {
        const m = st().maps[+i];
        if (!(game.state.waypoints || []).some((w) => Math.hypot(w.x - m.x, w.z - m.z) < 3)) game.net.sendToHost({ t: 'waypoint', op: 'add', n: 'Schatzkarte', x: m.x, y: m.y, z: m.z });
        game.ui.toast('Wegpunkt gesetzt – der Kompass zeigt den Weg.', 'good');
      },
    },
    afterRender: paint,
  });
}

/** Vitrine: { k: "x,y,z" } – Stück ansehen, wechseln oder herausnehmen */
export function openShowcase(game, k) {
  picked = null;
  const send = (i, s) => {
    game.net.sendToHost({ t: 'deep', op: 'show', k, i, s });
    game.sound.playFx('slotin', 0.6);
  };
  game.ui.openPanel({
    key: 'showcase',
    title: 'Vitrine',
    icon: `<img src="${drawnIcon('mineral')}" alt="">`,
    live: true,
    render: () => {
      const f = game.state.showcases.get(k),
        finds = deepState(game.state.meta).finds;
      return `${f ? facts(f) + '<div class="row" style="margin:10px 0"><span class="grow"></span><button data-act="take">Herausnehmen</button></div>' : '<p class="muted">Die Vitrine ist leer.</p>'}
        <div class="section-title">${f ? 'Austauschen gegen' : 'Ausstellen'}</div>
        ${finds.length ? sorter() + `<div class="mineral-grid">${order(finds).map((q) => tile(q, 'put')).join('')}</div>` : '<p class="muted">Eure Sammlung ist leer. Mineralien findet ihr in den Riesenhöhlen unter 2.500 m.</p>'}`;
    },
    actions: {
      sort: (q) => {
        sort = q;
        game.ui.refresh();
      },
      put: (a) => send(...a.split(':').map(Number)),
      take: () => send(-1, 0),
    },
    afterRender: paint,
  });
}
