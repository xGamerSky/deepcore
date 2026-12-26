/** Eigenes Haus auf der Seite des Spielers: Hinweise an Schild, Truhe, Bett und Garten und das Fenster dazu. */
import { fmt, escapeHtml } from '../core/util.js';
import { BAG_SIZE, itemPower } from './Rules.js';
import { FORAGE } from './Quests.js';
import { RANKS, HOUSE, HOUSE_RANK, GARDEN_REST, rankOf, housePrice, stashSize } from './Home.js';

const REACH = 2.6,
  E = '<span class="key">E</span>';

export class HomeClient {
  constructor(town) {
    this.w = town;
    this.c = town.c;
    this.g = town.g;
  }
  send(op, o) {
    this.g.net.sendToHost({ t: 'hHouse', op, ...o });
  }
  own(s) {
    return this.w.hero.houses?.[s.key] || 0;
  }

  interaction(p) {
    const s = this.w.sites.town(p.x, p.z),
      q = s?.ready().house;
    if (!q) return null;
    const near = (at) => {
      const D = Math.hypot(at.x - p.x, at.z - p.z);
      return D < REACH && Math.abs(at.y - p.y) < 2 && (D < 0.8 || Math.cos(Math.atan2(at.x - p.x, at.z - p.z) - this.g.player.yaw) > 0.4);
    };
    const l = this.own(s),
      open = () => this.panel(s);
    if (!l) return near(q.sign) || near(q.chest) ? { kind: 'site', label: `${E}Haus zu verkaufen`, act: open } : null;
    if (near(q.chest)) return { kind: 'site', label: `${E}Truhe öffnen`, act: open };
    if (near(q.bed)) return { kind: 'site', label: `${E}Schlafen`, act: () => this.send('sleep') };
    if (HOUSE[l - 1].garden && near(q.garden)) {
      const left = GARDEN_REST - (Date.now() - (this.w.hero.garden?.[s.key] || 0));
      return left > 0 ? { kind: 'info', label: `Garten · reif in ${Math.ceil(left / 60000)} min` } : { kind: 'site', label: `${E}Garten ernten`, act: () => this.send('garden') };
    }
    return near(q.sign) ? { kind: 'info', label: 'Dein Haus' } : null;
  }

  /** Ansehen in einer Siedlung als kleine Zeile */
  fameHtml(s) {
    const h = this.w.hero,
      n = h.fame?.[s.key] || 0,
      r = rankOf(h, s.key),
      next = RANKS[r + 1],
      part = next ? (n - RANKS[r].from) / (next.from - RANKS[r].from) : 1;
    return `<span class="fame" title="Ansehen wächst mit jedem Auftrag für diese Siedlung"><b>${RANKS[r].name}</b>${RANKS[r].off ? ` <em>−${RANKS[r].off} %</em>` : ''}<u><i style="width:${Math.round(part * 100)}%"></i></u></span>`;
  }

  panel(s) {
    const own = () => this.own(s),
      h = () => this.w.hero;
    this.g.ui.openPanel({
      key: 'town',
      cls: 'hero market',
      icon: '<span>🏡</span>',
      title: () => (own() ? `Dein Haus in ${s.name}` : `Haus in ${s.name}`),
      tabs: own()
        ? [
            { key: 'stash', label: 'Truhe', icon: '🧰' },
            { key: 'up', label: 'Ausbauen', icon: '🔨' },
          ]
        : null,
      tab: 'stash',
      render: (t) => (own() && t !== 'up' ? this.stashHtml() : this.buyHtml(s)),
      footer: () => `<div class="hero-foot"><span class="credits">🪙 ${fmt(h().gold)}</span>${this.fameHtml(s)}<span class="grow"></span>${own() ? `<span class="muted">Truhe ${h().stash.length} / ${stashSize(h())} · Tasche ${h().bag.length} / ${BAG_SIZE}</span>` : ''}</div>`,
      actions: { put: (id) => this.send('put', { id }), take: (id) => this.send('take', { id }), buy: () => this.send('buy') },
    });
  }
  buyHtml(s) {
    const h = this.w.hero,
      l = this.own(s),
      ok = rankOf(h, s.key) >= HOUSE_RANK;
    return `<p class="muted" style="margin:0 4px 6px">${l ? 'Ausbauten gelten sofort. Alle deine Häuser teilen sich eine Truhe.' : 'Schlafen, Ausrüstung lagern und später im eigenen Garten ernten.'}</p><div class="sgrid one">${HOUSE.map((q, i) => {
      const price = housePrice(s.tier, i),
        btn = i < l ? '<span class="good">✓ Fertig</span>' : i > l ? '' : `<button class="primary" data-act="buy" ${ok && h.gold >= price ? '' : 'disabled'}><span class="credits">🪙 ${fmt(price)}</span></button>`;
      return `<div class="srow" style="${i > l ? 'opacity:.5' : ''}"><em class="big">${['🏡', '🌻', '🏰'][i]}</em><div class="grow"><b>${['Haus', 'Garten und größere Truhe', 'Großer Garten und Schatzkammer'][i]}</b><small>${q.text}</small></div>${btn}</div>`;
    }).join('')}</div>${ok ? '' : `<p class="muted hd-tip">Ein Haus verkauft man nur Freunden. Erledige Aufträge für die Bewohner, bis du hier mindestens „${RANKS[HOUSE_RANK].name}“ bist.</p>`}`;
  }
  stashHtml() {
    const h = this.w.hero,
      row = (it, act, label, off) => this.w.ui.itemRow(it, `<button data-act="${act}" data-arg="${escapeHtml(it.id)}" ${off ? 'disabled' : ''}>${label}</button>`),
      sort = (l) => [...l].sort((a, b) => b.r - a.r || itemPower(b) - itemPower(a)),
      list = (l, act, label, off, none) => (l.length ? `<div class="sgrid">${sort(l).map((it) => row(it, act, label, off)).join('')}</div>` : `<p class="muted" style="padding:6px 10px">${none}</p>`);
    return `<h4 class="hs">In der Truhe</h4>${list(h.stash, 'take', 'Nehmen', h.bag.length >= BAG_SIZE, 'Die Truhe ist noch leer.')}<h4 class="hs">In der Tasche</h4>${list(h.bag, 'put', 'Einlagern', h.stash.length >= stashSize(h), 'Deine Tasche ist leer.')}`;
  }

  handle(msg) {
    const ui = this.c.ui;
    if (msg.op === 'rank') {
      const r = RANKS[msg.r];
      ui.banner(msg.n, r.off ? `Du bist hier jetzt ${r.name}: ${r.off} % Nachlass` : `Du bist hier jetzt ${r.name}`, 'good');
      this.g.sound.play('fanfare');
    } else if (msg.op === 'bought' || msg.op === 'up') {
      if (msg.op === 'bought') this.g.ui.closePanel();
      ui.banner(msg.op === 'up' ? 'Haus ausgebaut' : 'Willkommen zu Hause', msg.op === 'up' ? HOUSE[msg.l - 1].text : `Dein Haus in ${msg.n}`, 'good');
      this.g.sound.play('fanfare');
    } else if (msg.op === 'sleep') {
      this.g.ui.toast(msg.skip ? '🛏️ Du hast bis zum Morgen geschlafen: +10 % Erfahrung, +15 % Ausdauer' : '🛏️ Gut ausgeruht: +10 % Erfahrung, +15 % Ausdauer', 'good');
      this.c.sfx('magic');
    } else if (msg.op === 'garden') {
      for (const f of Object.values(FORAGE)) ui.feed(`<em>${f.icon}</em><div><b>+${msg.k} ${f.name}</b><small>Aus deinem Garten</small></div>`);
      this.c.sfx('cook');
    }
  }
}
