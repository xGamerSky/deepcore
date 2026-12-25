/** Fenster und Anzeigen für Siedlungen: Gespräche, Aufträge, Händler, Schmied, Begleiter, Überfall und Belohnungen. */
import { escapeHtml, fmt } from '../core/util.js';
import { FORAGE, FORAGE_KEYS, forageGold, offerOf, questDone, questHave, questText, questTitle, QUEST_COLOR, MAX_QUESTS, PETS, stockOf, shopPrice, STOCK_KILLS, SMITH_MAX } from './Quests.js';
import { RARITIES, SLOTS, BAG_SIZE, MAX_POTIONS, EPIC, itemName, itemGold, itemPower, dismantle, potionPrice } from './Rules.js';
import { itemUrl } from './AdventureUI.js';

export class TownUI {
  constructor(town) {
    this.w = town;
    this.c = town.c;
    this.g = town.g;
  }
  send(msg) {
    this.g.net.sendToHost(msg);
  }

  // ------------------------------------------------------------------ Anzeige im Spiel

  /** Überfall oben in der Mitte */
  hud() {
    const r = this.w.raid;
    this.c.ui.set('adv-raid', !r ? '' : `<div class="ar ${r.st}"><div class="ar-t">${escapeHtml(r.n)}</div><div class="ar-s">${r.st === 'warn' ? `Angriff in ${Math.max(0, r.t)} s` : r.st === 'pause' ? `Nächste Welle in ${Math.max(0, r.t)} s` : r.st === 'lost' ? `Besetzt – noch ${r.left} Gegner` : `Welle ${r.w} / ${r.ws} · ${r.left} Gegner`}</div>${r.st === 'lost' ? '' : `<div class="ar-b" title="Banner"><i style="width:${r.hp}%"></i></div>`}</div>`);
  }

  /** Aufträge links unter der Heldenkarte */
  trackHtml() {
    const h = this.c.hero,
      p = this.g.player.pos;
    if (!h.quests.length) return h.done ? '' : '<div class="label">Aufträge</div><div class="q-text">Sprich mit den Bewohnern, die ein <b style="color:#ffd23f">!</b> über dem Kopf haben. Rot führt in einen Dungeon.</div>';
    const goals = new Map(this.w.marks().map((m) => [m.id, m]));
    return `<div class="label">Aufträge</div>${h.quests
      .map((q) => {
        const done = questDone(q, h),
          m = goals.get(q.id),
          d = m && Math.round(Math.hypot(m.x - p.x, m.z - p.z));
        return `<div class="aq ${done ? 'done' : ''}" style="--qc:${QUEST_COLOR[q.type]}"><b>${escapeHtml(questTitle(q))}</b><span>${done ? `Zurück zu ${escapeHtml(q.by)}` : q.need > 1 ? `${questHave(q, h)} / ${q.need}` : escapeHtml(q.place?.n || '')}${d !== undefined && d > 6 ? ` · ${fmt(d)}\u00a0m` : ''}</span></div>`;
      })
      .join('')}`;
  }

  /** Meldungen zu Aufträgen */
  quest({ op, q, item }) {
    const h = this.c.hero;
    if (op === 'new') {
      this.c.sfx('coin');
      this.c.ui.feed(`<em>📜</em><div><b>${escapeHtml(questTitle(q))}</b><small>Auftrag angenommen</small></div>`);
    } else if (op === 'step') {
      // beim Host ist der Stand schon weiter, beim Mitspieler steht er in der Nachricht
      const have = q.type === 'gather' || q.type === 'pet' ? questHave(q, h) : q.have;
      this.c.ui.feed(`<em>${have >= q.need ? '✅' : '📜'}</em><div><b>${escapeHtml(questTitle(q))}</b><small>${have >= q.need ? `Erledigt! Zurück zu ${escapeHtml(q.by)}` : `${have} / ${q.need}`}</small></div>`);
      if (have >= q.need) this.g.sound.play('coin');
    } else if (op === 'done') {
      this.g.ui.closePanel();
      this.reward('Auftrag erledigt', { gold: q.gold, xp: q.xp, potion: q.potion, items: item ? [item] : [] });
      this.g.sound.play('fanfare');
      if (q.pet) setTimeout(() => this.c.ui.open('pets'), 900);
    }
  }

  /** Belohnung groß in der Mitte */
  reward(title, { gold, xp, potion, mat, items = [] }) {
    this.c.ui.big(`<div class="rew"><h2>${escapeHtml(title)}</h2><div class="rew-row">${gold ? `<span class="credits">🪙 ${fmt(gold)}</span>` : ''}${xp ? `<span>⭐ ${fmt(xp)} EP</span>` : ''}${potion ? `<span>🧪 ${potion}</span>` : ''}${mat ? this.c.ui.costHtml(mat) : ''}</div>
      ${items.map(({ item: it, sold }) => `<div class="rew-item" style="--rc:${RARITIES[it.r].color}"><img src="${itemUrl(it)}" alt=""><div><b>${escapeHtml(itemName(it))}</b><small>${RARITIES[it.r].name} · ${SLOTS[it.s].name} · Level ${it.l}${sold ? ` · Tasche voll, verkauft für ${sold} Gold` : ''}</small></div></div>`).join('')}</div>`, 5200);
  }

  // ------------------------------------------------------------------ Gespräch

  talk(o) {
    const { npc } = o;
    if (this.w.raid?.k === o.site.key && this.w.raid.st === 'lost') return this.g.ui.toast('Die Burg ist besetzt. Vertreibt zuerst die Angreifer.', 'warn');
    if (npc.role === 'merchant') return this.shop(o);
    if (npc.role === 'smith') return this.smith(o);
    if (!npc.quest) return this.g.ui.toast(`${npc.name}: „${npc.talk}“`, 'info', 4000);
    this.g.ui.openPanel({
      key: 'town',
      cls: 'talk',
      narrow: true,
      icon: `<span>${npc.icon}</span>`,
      title: () => `${npc.name} · ${npc.title}`,
      render: () => this.talkHtml(o),
      actions: {
        take: () => this.send({ t: 'hQuest', op: 'take', npc: o.key }),
        turn: () => this.send({ t: 'hQuest', op: 'turn', npc: o.key }),
        drop: (id) => this.send({ t: 'hQuest', op: 'drop', id }),
      },
      onKey: (code) => {
        if (code === 'KeyE') this.g.ui.closePanel();
      },
    });
  }
  payHtml(q) {
    return `<div class="rew-row"><span class="credits">🪙 ${fmt(q.gold)}</span><span>⭐ ${fmt(q.xp)} EP</span>${q.potion ? `<span>🧪 ${q.potion}</span>` : ''}${q.item !== undefined ? `<span style="color:${RARITIES[q.item].color}">🛡️ Ausrüstung ab ${RARITIES[q.item].name}</span>` : ''}${q.pet ? '<span>🐾 Begleiter deiner Wahl</span>' : ''}</div>`;
  }
  questCard(q, act) {
    const h = this.c.hero,
      have = questHave(q, h);
    return `<div class="qcard" style="--qc:${QUEST_COLOR[q.type]}"><h3>${escapeHtml(questTitle(q))}${q.need > 1 ? ` <small>${have} / ${q.need}</small>` : ''}</h3><p>${escapeHtml(questText(q))}${q.type === 'dungeon' ? ` <b class="${q.lvl > h.level + 2 ? 'bad' : ''}">Level ${q.lvl}</b>` : ''}</p>${this.payHtml(q)}${act}</div>`;
  }
  talkHtml(o) {
    const h = this.c.hero,
      mine = h.quests.find((q) => q.npc === o.key),
      say = (t) => `<p class="say">„${escapeHtml(t)}“</p>`;
    if (mine) {
      const done = questDone(mine, h);
      return say(done ? 'Du hast es geschafft! Hier, das hast du dir verdient.' : 'Wie steht es um meine Bitte?') + this.questCard(mine, `<div class="hd-act">${done ? '<button class="primary" data-act="turn">Abschließen</button>' : mine.type === 'raid' && !this.w.raid ? '<button class="primary" data-act="take">Erneut Alarm schlagen</button>' : ''}<button data-act="drop" data-arg="${escapeHtml(mine.id)}">Auftrag aufgeben</button></div>`);
    }
    const q = offerOf(this.w.sites, o.key, h);
    if (!q || q.wait) return say(q?.wait || o.npc.talk);
    const full = h.quests.length >= MAX_QUESTS;
    return say(o.npc.talk) + this.questCard(q, `<div class="hd-act"><button class="primary" data-act="take" ${full ? 'disabled' : ''}>${full ? 'Zu viele Aufträge' : q.type === 'raid' ? 'Annehmen – der Angriff beginnt gleich' : 'Annehmen'}</button></div>`);
  }

  /** Auftragsliste im Heldenfenster */
  listHtml() {
    const h = this.c.hero;
    if (!h.quests.length) return '<p class="muted" style="padding:18px">Du hast gerade keinen Auftrag. Bewohner mit einem ! über dem Kopf brauchen Hilfe.</p>';
    return `<div class="qlist">${h.quests.map((q) => this.questCard(q, `<p class="muted">${questDone(q, h) ? `Erledigt! Zurück zu ${escapeHtml(q.by)} (${escapeHtml(q.from)})` : `Von ${escapeHtml(q.by)} (${escapeHtml(q.from)})`}</p><div class="hd-act"><button data-act="drop" data-arg="${escapeHtml(q.id)}">Auftrag aufgeben</button></div>`)).join('')}</div>`;
  }

  /** Begleiter im Heldenfenster */
  petsHtml() {
    const h = this.c.hero;
    return `${h.pick ? '<p class="good" style="margin:0 0 10px">Ein Tier möchte dich begleiten. Welches soll es sein?</p>' : ''}<div class="pets">${PETS.map((p) => {
      const own = h.pets.includes(p.key),
        on = h.pet === p.key;
      return `<div class="pet ${on ? 'on' : ''} ${own || h.pick ? '' : 'off'}"><i>${p.icon}</i><b>${p.name}</b><span>${p.text}</span>${own ? `<button class="${on ? '' : 'primary'}" data-act="pet" data-arg="${on ? '' : p.key}">${on ? 'Zu Hause lassen' : 'Mitnehmen'}</button>` : h.pick ? `<button class="primary" data-act="petPick" data-arg="${p.key}">Auswählen</button>` : '<span class="muted">Noch nicht gefunden</span>'}</div>`;
    }).join('')}</div>${h.pets.length || h.pick ? '' : '<p class="muted hd-tip">Begleiter verdienst du dir: Sprich ab Level 8 mit einer Tierhüterin. Du findest sie in Vorstädten und großen Burgen.</p>'}`;
  }

  // ------------------------------------------------------------------ Händler

  shop(o, tab = 'buy') {
    const h = () => this.c.hero;
    this.sel = null;
    this.g.ui.openPanel({
      key: 'town',
      cls: 'hero market',
      icon: '<span>🪙</span>',
      title: () => `${o.npc.name} · ${o.npc.title}`,
      tabs: [
        { key: 'buy', label: 'Kaufen', icon: '🛒' },
        { key: 'sell', label: 'Verkaufen', icon: '💰' },
      ],
      tab,
      render: (t) => (t === 'sell' ? this.sellHtml() : this.buyHtml(o)),
      footer: () => `<div class="hero-foot"><span class="credits">🪙 ${fmt(h().gold)}</span><span class="grow"></span><span class="muted">Tasche ${h().bag.length} / ${BAG_SIZE}</span></div>`,
      actions: {
        buy: (i) => this.send({ t: 'hBuy', npc: o.key, i: +i, key: stockOf(o.site, h()).key }),
        potion: (n) => this.send({ t: 'hBuy', npc: o.key, potion: +n }),
        sell: (id) => this.send({ t: 'hScrap', id, sell: true, npc: o.key }),
        sellAll: () => this.send({ t: 'hScrap', all: true, sell: true, npc: o.key }),
        food: (k) => this.send({ t: 'hSellFood', k, npc: o.key }),
      },
    });
  }
  itemRow(it, act, note = '') {
    const h = this.c.hero,
      worn = h.gear[it.s],
      d = itemPower(it) - itemPower(worn),
      stats = [it.d && `+${it.d} Schaden`, it.h && `+${it.h} Leben`, it.a && `+${it.a} Rüstung`, it.k && `+${String(it.k).replace('.', ',')} % kritisch`].filter(Boolean).join(' · ');
    return `<div class="srow" style="--rc:${RARITIES[it.r].color}"><img src="${itemUrl(it)}" alt=""><div class="grow"><b>${escapeHtml(itemName(it))}</b><small>${RARITIES[it.r].name} · ${SLOTS[it.s].name} · Level ${it.l}${note}</small><small class="st">${stats}</small></div>${!worn ? '<em class="good">Platz frei</em>' : d > 0 ? '<em class="good">▲ besser</em>' : ''}${act}</div>`;
  }
  buyHtml(o) {
    const h = this.c.hero,
      stock = stockOf(o.site, h),
      p = potionPrice(h.level),
      left = STOCK_KILLS - (h.kills % STOCK_KILLS);
    return `<div class="srow potion"><em class="big">🧪</em><div class="grow"><b>Heiltrank</b><small>Heilt 45 % deines Lebens · du hast ${h.potions} von ${MAX_POTIONS}</small></div>${[1, 5].map((n) => `<button data-act="potion" data-arg="${n}" ${h.gold < p * n || h.potions + n > MAX_POTIONS ? 'disabled' : ''}>${n}× <span class="credits">🪙 ${fmt(p * n)}</span></button>`).join('')}</div>
      <div class="sgrid">${stock.items.map((it, i) => (it ? this.itemRow(it, `<button class="primary" data-act="buy" data-arg="${i}" ${h.gold < shopPrice(it) || h.bag.length >= BAG_SIZE ? 'disabled' : ''}><span class="credits">🪙 ${fmt(shopPrice(it))}</span></button>`) : '')).join('')}</div>
      <p class="muted hd-tip">Die Ware passt zu deinem Level. Neue Ware gibt es nach ${left} weiteren Siegen oder beim nächsten Level. Größere Siedlungen führen bessere Stücke.</p>`;
  }
  /** Schwächeres als das Angelegte (ohne Seltenes); gleiche Regel wie beim Host */
  weak() {
    const h = this.c.hero;
    return h.bag.filter((it) => it.r < EPIC && h.gear[it.s] && (it.s !== 'weapon' || it.w === h.gear[it.s].w) && itemPower(it) <= itemPower(h.gear[it.s]));
  }
  sellHtml() {
    const h = this.c.hero,
      weak = this.weak(),
      food = FORAGE_KEYS.filter((k) => h.food[k]).map((k) => {
        const need = h.quests.reduce((s, q) => s + ((q.type === 'gather' || q.type === 'pet') && q.what === k ? q.need : 0), 0),
          n = Math.max(0, h.food[k] - need);
        return `<div class="srow"><em class="big">${FORAGE[k].icon}</em><div class="grow"><b>${h.food[k]} ${FORAGE[k].name}</b><small>${need ? `${need} brauchst du für einen Auftrag` : 'Gesammelt in der Natur'}</small></div><button data-act="food" data-arg="${k}" ${n ? '' : 'disabled'}>${n}× <span class="credits">🪙 ${fmt(n * forageGold(k, h.level))}</span></button></div>`;
      });
    const bag = [...h.bag].sort((a, b) => a.r - b.r || itemPower(a) - itemPower(b));
    if (!bag.length && !food.length) return '<p class="muted" style="padding:18px">Deine Tasche ist leer.</p>';
    return `${weak.length ? `<div class="hd-act"><button class="primary" data-act="sellAll">Schwächeres verkaufen (${weak.length}) <span class="credits">🪙 ${fmt(weak.reduce((s, it) => s + itemGold(it), 0))}</span></button></div>` : ''}<div class="sgrid">${food.join('')}${bag.map((it) => this.itemRow(it, `<button data-act="sell" data-arg="${escapeHtml(it.id)}"><span class="credits">🪙 ${fmt(itemGold(it))}</span></button>`)).join('')}</div>`;
  }

  // ------------------------------------------------------------------ Schmied

  smith(o, tab = 'smith') {
    const ui = this.c.ui;
    ui.smithTop = SMITH_MAX[o.site.tier];
    ui.smith.r = Math.min(ui.smith.r, ui.smithTop);
    this.g.ui.openPanel({
      key: 'town',
      cls: 'hero',
      icon: '<span>🔨</span>',
      title: () => `${o.npc.name} · ${o.npc.title}`,
      tabs: [
        { key: 'smith', label: 'Herstellen', icon: '🔨' },
        { key: 'scrap', label: 'Zerlegen', icon: '♻️' },
      ],
      tab,
      render: (t) => (t === 'scrap' ? this.scrapHtml() : ui.smithHtml()),
      actions: {
        ...ui.smithActions(),
        scrap: (id) => this.send({ t: 'hScrap', id }),
        scrapAll: () => this.send({ t: 'hScrap', all: true }),
      },
    });
  }
  scrapHtml() {
    const h = this.c.hero,
      weak = this.weak(),
      bag = [...h.bag].sort((a, b) => a.r - b.r || itemPower(a) - itemPower(b));
    if (!bag.length) return '<p class="muted" style="padding:18px">Deine Tasche ist leer.</p>';
    return `<div class="hd-act">${weak.length ? `<button class="primary" data-act="scrapAll">Schwächeres zerlegen (${weak.length})</button>` : ''}<span class="grow"></span>${this.c.ui.mats(h.mat)}</div><div class="sgrid">${bag.map((it) => this.itemRow(it, `<button data-act="scrap" data-arg="${escapeHtml(it.id)}">${this.c.ui.costHtml(dismantle(it))}</button>`)).join('')}</div>`;
  }
}
