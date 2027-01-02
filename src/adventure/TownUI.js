/** Fenster und Anzeigen für Siedlungen: Gespräche, Aufträge, Händler, Schmied, Begleiter, Überfall und Belohnungen. */
import { escapeHtml, fmt, fmtDist } from '../core/util.js';
import { keyFor, keyLabel } from '../core/KeyBindings.js';
import { FOOD, FOOD_KEYS, forageGold, offerOf, questDone, questHave, questText, questTitle, questColor, questWith, nextChapter, MAX_QUESTS, PETS, stockOf, shopPrice, STOCK_KILLS, SMITH_MAX } from './Quests.js';
import { RARITIES, SLOTS, BAG_SIZE, MAX_POTIONS, EPIC, farePrice, itemName, itemGold, itemPower, dismantle, potionPrice } from './Rules.js';
import { fairPrice } from './Home.js';
import { ACTS, STORY, isTeller } from './Story.js';
import { MEALS, GEMS, canCook } from './Extras.js';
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

  /** Aufträge links unter der Heldenkarte: der verfolgte mit dem nächsten Schritt, die anderen in einer Zeile */
  trackHtml() {
    const h = this.c.hero,
      { guide } = this.w,
      { now, next } = guide,
      key = (id) => `<span class="key">${escapeHtml(keyLabel(keyFor(this.g.profile.settings?.keys, id)))}</span>`,
      far = (n) => (n === null || n === undefined ? '' : ` · ${fmtDist(n)}`),
      out = [];
    if (now) {
      const { q } = now,
        d = q && q.need > 1 && !questDone(q, h) ? `<div class="aq-bar"><i style="width:${Math.round((questHave(q, h) / q.need) * 100)}%"></i><b>${questHave(q, h)} / ${q.need}</b></div>` : '';
      out.push(`<div class="aq on ${q && questDone(q, h) ? 'done' : ''}" style="--qc:${q ? questColor(q) : '#c69bff'}"><b>${escapeHtml(guide.title(now))}</b><p>${escapeHtml(now.step)}</p>${d}${now.n ? `<span>${escapeHtml(now.n)}${now.in ? '' : far(guide.left)}</span>` : ''}</div>`);
    }
    for (const q of h.quests) if (q !== now?.q) out.push(`<div class="aq ${questDone(q, h) ? 'done' : ''}" style="--qc:${questColor(q)}"><span>${escapeHtml(questTitle(q))}${questDone(q, h) ? ' ✓' : q.need > 1 ? ` · ${questHave(q, h)} / ${q.need}` : ''}</span></div>`);
    if (next && next !== now && now?.id !== 'story-next') out.push(`<div class="aq next" style="--qc:#c69bff"><span>${escapeHtml(next.title)}</span><span>${next.need ? `Ab Level ${next.level} · dir ${next.need === 1 ? 'fehlt noch 1 Level' : `fehlen noch ${next.need} Level`}` : escapeHtml(next.step)}</span></div>`);
    if (!h.quests.length && !now) out.push('<div class="q-text">Sprich mit den Bewohnern, die ein <b style="color:#ffd23f">!</b> über dem Kopf haben. Rot führt in einen Dungeon.</div>');
    return `<div class="label">Aufträge</div>${out.join('')}${h.quests.length > 1 || (h.quests.length && next?.x !== undefined) ? `<div class="aq-foot">${key('path')} anderes Ziel · ${key('achievements')} alle</div>` : ''}`;
  }

  /** Meldungen zu Aufträgen */
  quest({ op, q, item, gem }) {
    const h = this.c.hero;
    if (op === 'new') {
      // was man gerade angenommen hat, will man meist auch tun
      this.w.guide.pick = q.id;
      this.c.sfx('coin');
      this.c.ui.feed(`<em>📜</em><div><b>${escapeHtml(questTitle(q))}</b><small>Auftrag angenommen</small></div>`);
    } else if (op === 'step') {
      // beim Host ist der Stand schon weiter, beim Mitspieler steht er in der Nachricht
      const have = q.type === 'gather' || q.type === 'pet' ? questHave(q, h) : q.have;
      this.c.ui.feed(`<em>${have >= q.need ? '✅' : '📜'}</em><div><b>${escapeHtml(questTitle(q))}</b><small>${have >= q.need ? `Erledigt! Zurück zu ${escapeHtml(q.by)}` : `${have} / ${q.need}`}</small></div>`);
      if (have >= q.need) this.g.sound.play('coin');
    } else if (op === 'fail') {
      this.c.ui.banner('Auftrag gescheitert', `${q.who} hat die Flucht ergriffen`, 'bad');
    } else if (op === 'done') {
      this.g.ui.closePanel();
      this.reward(q.story !== undefined ? questTitle(q) : q.type === 'escort' ? `${q.who} ist sicher angekommen` : 'Auftrag erledigt', { gold: q.gold, xp: q.xp, potion: q.potion, gem, gems: q.gems, items: item ? [item] : [] });
      this.g.sound.play('fanfare');
      if (q.story !== undefined) this.g.ui.toast(`„${STORY[q.story].end}“`, 'info', 12000);
      if (q.pet) setTimeout(() => this.c.ui.open('pets'), 900);
    }
  }

  /** Belohnung groß in der Mitte */
  reward(title, { gold, xp, potion, mat, gem, gems = 1, items = [] }) {
    this.c.ui.big(`<div class="rew"><h2>${escapeHtml(title)}</h2><div class="rew-row">${gold ? `<span class="credits">🪙 ${fmt(gold)}</span>` : ''}${xp ? `<span>⭐ ${fmt(xp)} EP</span>` : ''}${potion ? `<span>🧪 ${potion}</span>` : ''}${mat ? this.c.ui.costHtml(mat) : ''}${gem ? `<span style="color:${GEMS[gem].color}">${this.c.ui.gem(gem)} ${gems > 1 ? `${gems} × ` : ''}${GEMS[gem].name}</span>` : ''}</div>
      ${items.map(({ item: it, sold }) => `<div class="rew-item" style="--rc:${RARITIES[it.r].color}"><img src="${itemUrl(it)}" alt=""><div><b>${escapeHtml(itemName(it))}</b><small>${RARITIES[it.r].name} · ${SLOTS[it.s].name} · Level ${it.l}${sold ? ` · Tasche voll, verkauft für ${sold} Gold` : ''}</small></div></div>`).join('')}</div>`, 5200);
  }

  // ------------------------------------------------------------------ Gespräch

  talk(o) {
    const { npc } = o;
    if (this.w.raid?.k === o.site.key && this.w.raid.st === 'lost') return this.g.ui.toast('Die Burg ist besetzt. Vertreibt zuerst die Angreifer.', 'warn');
    if (npc.role === 'merchant') return this.shop(o);
    if (npc.role === 'smith') return this.smith(o);
    if (npc.role === 'coachman') return this.coach(o);
    if (!npc.quest) return this.g.ui.toast(`${npc.name}: „${npc.talk}“`, 'info', 4000);
    this.g.ui.openPanel({
      key: 'town',
      cls: 'talk',
      narrow: true,
      icon: `<span>${npc.icon}</span>`,
      title: () => `${npc.name} · ${npc.title}`,
      render: () => this.talkHtml(o),
      footer: () => `<div class="hero-foot"><span class="muted">${escapeHtml(o.site.name)}</span>${this.w.homes.fameHtml(o.site)}</div>`,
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
    return `<div class="rew-row"><span class="credits">🪙 ${fmt(q.gold)}</span><span>⭐ ${fmt(q.xp)} EP</span>${q.potion ? `<span>🧪 ${q.potion}</span>` : ''}${q.gems ? `<span>💎 ${q.gems}</span>` : ''}${q.item !== undefined ? `<span style="color:${RARITIES[q.item].color}">🛡️ Ausrüstung ab ${RARITIES[q.item].name}</span>` : ''}${q.pet ? '<span>🐾 Begleiter deiner Wahl</span>' : ''}</div>`;
  }
  questCard(q, act) {
    const h = this.c.hero,
      have = questHave(q, h);
    return `<div class="qcard" style="--qc:${questColor(q)}"><h3>${escapeHtml(questTitle(q))}${q.need > 1 ? ` <small>${have} / ${q.need}</small>` : ''}</h3><p>${escapeHtml(questText(q))}${q.type === 'dungeon' || q.type === 'bounty' ? ` <b class="${q.lvl > h.level + 2 ? 'bad' : ''}">Level ${q.lvl}</b>` : ''}</p>${this.payHtml(q)}${act}</div>`;
  }
  talkHtml(o) {
    const h = this.c.hero,
      mine = questWith(h, o.key, o.npc),
      say = (t) => `<p class="say">„${escapeHtml(t)}“</p>`;
    if (mine?.to === o.key) return say('Für mich? Darauf habe ich schon gewartet!') + this.questCard(mine, '<div class="hd-act"><button class="primary" data-act="turn">Übergeben</button></div>');
    if (mine) {
      const done = questDone(mine, h);
      return say(done ? 'Du hast es geschafft! Hier, das hast du dir verdient.' : 'Wie steht es um meine Bitte?') + this.questCard(mine, `<div class="hd-act">${done ? '<button class="primary" data-act="turn">Abschließen</button>' : mine.type === 'raid' && mine.what === o.site.key && !this.w.raid ? '<button class="primary" data-act="take">Erneut Alarm schlagen</button>' : ''}<button data-act="drop" data-arg="${escapeHtml(mine.id)}">Auftrag aufgeben</button></div>`);
    }
    const q = offerOf(this.w.sites, o.key, h);
    if (!q || q.wait) return say(q?.wait || o.npc.talk) + this.laterHtml(o.npc);
    const full = h.quests.length >= MAX_QUESTS;
    return say(o.npc.talk) + this.questCard(q, `<div class="hd-act"><button class="primary" data-act="take" ${full ? 'disabled' : ''}>${full ? 'Zu viele Aufträge' : q.type === 'raid' && q.what === o.site.key ? 'Annehmen – der Angriff beginnt gleich' : 'Annehmen'}</button></div>`);
  }

  /** Wer die Geschichte erzählt, sagt auch, ab wann sie weitergeht */
  laterHtml(npc) {
    const n = isTeller(npc) && nextChapter(this.c.hero);
    if (!n || n.open || n.q) return '';
    return `<p class="muted tale-next">📖 Die Geschichte geht ab Level ${n.c.level} weiter: „${escapeHtml(n.c.title)}“. ${n.need === 1 ? 'Dir fehlt noch 1 Level.' : `Dir fehlen noch ${n.need} Level.`}</p>`;
  }

  /** Geschichte zum Nachlesen: Akte und Kapitel, kommende nur mit ihrem Level */
  storyHtml() {
    const h = this.c.hero,
      n = nextChapter(h),
      at = n ? n.i : STORY.length,
      act = STORY[Math.min(at, STORY.length - 1)].act;
    // der laufende Akt steht oben
    return `<div class="tale">${ACTS.slice(0, act + 1)
      .map((name, a) => [name, a])
      .reverse()
      .map(([name, a]) => {
        const list = STORY.map((c, i) => [c, i]).filter(([c]) => c.act === a),
          done = list.filter(([, i]) => i < at).length;
        return `<section class="${done === list.length ? 'done' : ''}"><h3><small>Akt ${a + 1}</small>${escapeHtml(name)}<span>${done} / ${list.length}</span></h3>${list
          .map(([c, i]) => {
            if (i < at) return `<div class="ch done"><i>✓</i><div><b>${i + 1}. ${escapeHtml(c.title)}</b><p>${escapeHtml(c.end)}</p></div></div>`;
            if (i > at) return `<div class="ch off"><i>${i + 1}</i><div><b>Kapitel ${i + 1}</b><small>ab Level ${c.level}</small></div></div>`;
            const g = this.w.guide.goals.find((o) => o.q?.story !== undefined) || this.w.guide.next;
            return `<div class="ch now"><i>${i + 1}</i><div><b>${escapeHtml(c.title)}</b><p>${escapeHtml(c.text)}</p><small>${n.need ? `Ab Level ${c.level}. ${n.need === 1 ? 'Dir fehlt noch 1 Level.' : `Dir fehlen noch ${n.need} Level.`}` : escapeHtml(g?.step || '')}</small></div></div>`;
          })
          .join('')}</section>`;
      })
      .join('')}${act < ACTS.length - 1 ? '<p class="muted hd-tip">Die Geschichte hat vier Akte. Der nächste beginnt, wenn dieser zu Ende ist.</p>' : ''}</div>`;
  }

  /** Auftragsliste im Heldenfenster */
  listHtml() {
    const h = this.c.hero;
    if (!h.quests.length) return '<p class="muted" style="padding:18px">Du hast gerade keinen Auftrag. Bewohner mit einem ! über dem Kopf brauchen Hilfe.</p>';
    return `<div class="qlist">${h.quests.map((q) => this.questCard(q, `<p class="muted">${questDone(q, h) ? `Erledigt! Zurück zu ${escapeHtml(q.by)} (${escapeHtml(q.from)})` : `Von ${escapeHtml(q.by)} (${escapeHtml(q.from)})`}</p><div class="hd-act"><button class="${this.w.guide.now?.id === q.id ? 'primary' : ''}" data-act="follow" data-arg="${escapeHtml(q.id)}">${this.w.guide.now?.id === q.id ? '🧭 Wird gezeigt' : 'Weg zeigen'}</button><button data-act="drop" data-arg="${escapeHtml(q.id)}">Auftrag aufgeben</button></div>`)).join('')}</div>`;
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
      footer: () => `<div class="hero-foot"><span class="credits">🪙 ${fmt(h().gold)}</span>${this.w.homes.fameHtml(o.site)}<span class="grow"></span><span class="muted">Tasche ${h().bag.length} / ${BAG_SIZE}</span></div>`,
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
      p = fairPrice(potionPrice(h.level), h, o.site.key),
      price = (it) => fairPrice(shopPrice(it), h, o.site.key),
      left = STOCK_KILLS - (h.kills % STOCK_KILLS);
    return `<div class="srow potion"><em class="big">🧪</em><div class="grow"><b>Heiltrank</b><small>Heilt 45 % deines Lebens · du hast ${h.potions} von ${MAX_POTIONS}</small></div>${[1, 5].map((n) => `<button data-act="potion" data-arg="${n}" ${h.gold < p * n || h.potions + n > MAX_POTIONS ? 'disabled' : ''}>${n}× <span class="credits">🪙 ${fmt(p * n)}</span></button>`).join('')}</div>
      <div class="sgrid">${stock.items.map((it, i) => (it ? this.itemRow(it, `<button class="primary" data-act="buy" data-arg="${i}" ${h.gold < price(it) || h.bag.length >= BAG_SIZE ? 'disabled' : ''}><span class="credits">🪙 ${fmt(price(it))}</span></button>`) : '')).join('')}</div>
      <p class="muted hd-tip">Die Ware passt zu deinem Level. Neue Ware gibt es nach ${left} weiteren Siegen oder beim nächsten Level. Größere Siedlungen führen bessere Stücke.</p>`;
  }
  /** Schwächeres als das Angelegte (ohne Seltenes); gleiche Regel wie beim Host */
  weak() {
    const h = this.c.hero;
    return h.bag.filter((it) => it.r < EPIC && !it.g && h.gear[it.s] && (it.s !== 'weapon' || it.w === h.gear[it.s].w) && itemPower(it) <= itemPower(h.gear[it.s]));
  }
  sellHtml() {
    const h = this.c.hero,
      weak = this.weak(),
      food = FOOD_KEYS.filter((k) => h.food[k]).map((k) => {
        const need = h.quests.reduce((s, q) => s + ((q.type === 'gather' || q.type === 'pet') && q.what === k ? q.need : 0), 0),
          n = Math.max(0, h.food[k] - need);
        return `<div class="srow"><em class="big">${FOOD[k].icon}</em><div class="grow"><b>${h.food[k]} ${FOOD[k].name}</b><small>${need ? `${need} brauchst du für einen Auftrag` : 'Gut fürs Lagerfeuer'}</small></div><button data-act="food" data-arg="${k}" ${n ? '' : 'disabled'}>${n}× <span class="credits">🪙 ${fmt(n * forageGold(k, h.level))}</span></button></div>`;
      });
    const bag = [...h.bag].sort((a, b) => a.r - b.r || itemPower(a) - itemPower(b));
    if (!bag.length && !food.length) return '<p class="muted" style="padding:18px">Deine Tasche ist leer.</p>';
    return `${weak.length ? `<div class="hd-act"><button class="primary" data-act="sellAll">Schwächeres verkaufen (${weak.length}) <span class="credits">🪙 ${fmt(weak.reduce((s, it) => s + itemGold(it), 0))}</span></button></div>` : ''}<div class="sgrid">${food.join('')}${bag.map((it) => this.itemRow(it, `<button data-act="sell" data-arg="${escapeHtml(it.id)}"><span class="credits">🪙 ${fmt(itemGold(it))}</span></button>`)).join('')}</div>`;
  }

  // ------------------------------------------------------------------ Lagerfeuer

  cook() {
    this.g.ui.openPanel({
      key: 'town',
      cls: 'hero cook',
      icon: '<span>🔥</span>',
      title: () => 'Kochen am Lagerfeuer',
      render: () => this.cookHtml(),
      footer: () => this.c.ui.footHtml(),
      actions: { cook: (k) => this.send({ t: 'hCook', k }) },
      onKey: (code) => {
        if (code === 'KeyE') this.g.ui.closePanel();
      },
    });
  }
  cookHtml() {
    const h = this.c.hero,
      now = h.meal?.left > 0 && MEALS[h.meal.k];
    return `<p class="muted" style="margin:0 4px 4px">${now ? `Du hast gerade gegessen: ${now.name}. Ein neues Gericht ersetzt es.` : 'Ein Gericht wirkt eine Weile. Wer mit am Feuer steht, isst mit.'}</p><div class="sgrid">${Object.entries(MEALS)
      .map(([k, m]) => {
        const full = m.potion && h.potions >= MAX_POTIONS;
        return `<div class="srow"><em class="big">${m.icon}</em><div class="grow"><b>${m.name}</b><small class="st">${m.text}</small><small>${m.time ? `Hält ${m.time / 60} Minuten` : `Du hast ${h.potions} von ${MAX_POTIONS}`}</small><div class="need">${Object.entries(m.need).map(([f, n]) => `<span class="${h.food[f] < n ? 'bad' : ''}" title="${FOOD[f].name}">${FOOD[f].icon} ${h.food[f]}/${n}</span>`).join('')}</div></div><button class="primary" data-act="cook" data-arg="${k}" ${full || !canCook(h.food, k) ? 'disabled' : ''}>${m.potion ? 'Brauen' : 'Kochen'}</button></div>`;
      })
      .join('')}</div><p class="muted hd-tip">Äpfel, Beeren, Pilze und Kräuter findest du in der Natur, Fleisch bekommst du von erlegten Tieren. Achte darauf, was du noch für einen Auftrag brauchst.</p>`;
  }

  // ------------------------------------------------------------------ Kutsche

  coach(o) {
    this.g.ui.openPanel({
      key: 'town',
      cls: 'hero coach',
      icon: '<span>🐴</span>',
      title: () => `${o.npc.name} · ${o.npc.title}`,
      render: () => this.coachHtml(o),
      footer: () => `<div class="hero-foot"><span class="credits">🪙 ${fmt(this.c.hero.gold)}</span>${this.w.homes.fameHtml(o.site)}</div>`,
      actions: { ride: (to) => this.send({ t: 'hTravel', npc: o.key, to }) },
    });
  }
  coachHtml(o) {
    const h = this.c.hero,
      say = `<p class="say">„${escapeHtml(o.npc.talk)}“</p>`,
      list = h.seen
        .filter((k) => k !== o.site.key)
        .map((k) => {
          const [x, z] = k.split(',').map(Number),
            s = this.w.sites.town(x, z);
          return s?.key === k && { s, d: Math.hypot(s.x - o.site.x, s.z - o.site.z) };
        })
        .filter(Boolean)
        .sort((a, b) => a.d - b.d);
    if (!list.length) return `${say}<p class="muted" style="padding:10px 0">Du kennst noch keine andere Siedlung. Folge den Wegen: Wo du einmal warst, dorthin fährt ab dann die Kutsche.</p>`;
    return `${say}<div class="sgrid">${list
      .map(({ s, d }) => {
        const p = fairPrice(farePrice(d, h.level), h, o.site.key),
          R = this.w.sites.regions.at(s.x, s.z);
        return `<div class="srow"><em class="big">${s.stage ? '🏰' : s.kind === 'suburb' ? '🏘️' : '🛖'}</em><div class="grow"><b>${escapeHtml(s.name)}</b><small>${escapeHtml(R.name)} · Level ${R.lo}–${R.hi}</small><small>${fmt(Math.round(d / 10) * 10)} m</small></div><button class="primary" data-act="ride" data-arg="${s.key}" ${h.gold < p ? 'disabled' : ''}><span class="credits">🪙 ${fmt(p)}</span> Fahren</button></div>`;
      })
      .join('')}</div>`;
  }
  /** Fahrt: Landschaft zieht vorbei, bis das Gelände am Ziel steht */
  ride(msg) {
    this.g.ui.closePanel();
    document.getElementById('adv-ride')?.remove();
    const el = document.createElement('div'),
      hill = (seed, h, n) => {
        // nahtlos wiederholbar: Anfang und Ende gleich hoch
        let d = `M0 200`;
        for (let i = 0; i <= n; i++) d += ` L${((i / n) * 1200).toFixed(0)} ${(200 - h * (0.55 + 0.45 * Math.sin(((i % n) / n) * Math.PI * 2 * 3 + seed) * Math.cos(((i % n) / n) * Math.PI * 2 * 2 + seed * 2))).toFixed(0)}`;
        return `<path d="${d} L1200 200 Z"/>`;
      },
      tree = (x, s) => `<path d="M${x} 200 v-${16 * s} h-${14 * s} l${16 * s} -${44 * s} l${16 * s} ${44 * s} h-${14 * s} v${16 * s} z"/>`,
      strip = (c, body) => `<div class="rl ${c}"><svg viewBox="0 0 1200 200" preserveAspectRatio="none">${body}</svg><svg viewBox="0 0 1200 200" preserveAspectRatio="none">${body}</svg></div>`,
      wheel = (x, r) => `<g transform="translate(${x} ${118 - r})"><g class="rw"><circle r="${r}" fill="none" stroke-width="4"/><path d="M-${r} 0H${r}M0-${r}V${r}M-${r * 0.7}-${r * 0.7}L${r * 0.7} ${r * 0.7}M${r * 0.7}-${r * 0.7}L-${r * 0.7} ${r * 0.7}" stroke-width="2"/></g></g>`,
      horse = (x, k) => `<g transform="translate(${x} 0)"><path d="M0 72 q4 -12 16 -11 h28 q8 0 12 -8 l9 -18 q3 -5 8 -3 l3 -6 3 8 11 11 q3 5 -3 7 l-11 0 -7 16 q-1 14 -9 17 h-42 q-14 2 -18 -13z"/><path d="M1 66 q-10 4 -9 24" fill="none" stroke="#0b1018" stroke-width="5"/><g class="rg ${k}"><path d="M10 80 l-5 20 4 18 h5 l-3 -18 7 -19z"/><path d="M52 80 l8 18 -2 20 h5 l3 -21 -6 -18z"/></g><g class="rg ${k} o"><path d="M14 80 l5 20 -4 18 h5 l5 -19 -3 -19z"/><path d="M46 80 l-6 19 5 19 h5 l-3 -19 6 -18z"/></g></g>`;
    el.id = 'adv-ride';
    el.innerHTML = `<div class="moon"></div>${strip('far', hill(1, 150, 60))}${strip('mid', hill(4, 105, 48) + [90, 240, 330, 520, 700, 760, 930, 1090].map((x, i) => tree(x, 1 + (i % 3) * 0.3)).join(''))}${strip('near', '<path d="M0 176H1200V200H0Z"/>' + [60, 410, 830].map((x) => `<path d="M${x} 176 v-40 h5 v40z M${x - 6} 136 h17 v-14 h-17z"/>`).join(''))}
      <svg class="cart" viewBox="0 0 330 122"><path d="M20 40 q0 -10 10 -10 h78 q10 0 10 10 v42 q0 9 -10 9 h-78 q-10 0 -10 -9z M14 25 h110 v8 h-110z M36 8 h30 v17 h-30z M72 13 h28 v12 h-28z M118 66 h26 v7 h-26z M124 40 q6 -8 13 0 v26 h-13z"/><rect x="32" y="41" width="28" height="20" rx="3" class="win"/><rect x="77" y="41" width="28" height="20" rx="3" class="win"/><path d="M100 94 H196" stroke="#0b1018" stroke-width="4"/><path d="M136 58 Q180 50 226 66" fill="none" stroke="#0b1018" stroke-width="1.6"/>${wheel(42, 22)}${wheel(112, 17)}${horse(178, 'a')}${horse(214, 'b')}</svg>
      <div class="rt"><small>Unterwegs nach</small><b>${escapeHtml(msg.n)}</b></div>`;
    document.body.append(el);
    this.c.sfx('ride');
    const g = this.g,
      t0 = performance.now(),
      go = () => {
        if (!el.isConnected) return;
        const [x, y, z, yaw] = msg.at;
        // Boden am Ziel muss stehen, sonst fiele man hindurch
        g.player.setPosition({ x, y: y + 0.05, z, yaw, pitch: 0 });
        const t = performance.now() - t0,
          there = g.state.world.hasChunkAt(Math.floor(x), Math.floor(y) - 1, Math.floor(z));
        if (t < 3300 || (!there && t < 12000)) return setTimeout(go, 60);
        el.classList.add('out');
        setTimeout(() => el.remove(), 600);
        this.c.ui.banner(msg.n, 'Angekommen', '');
      };
    // erst wenn das Bild zugezogen ist
    setTimeout(go, 450);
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
        { key: 'gem', label: 'Edelsteine', icon: '💎' },
        { key: 'scrap', label: 'Zerlegen', icon: '♻️' },
      ],
      tab,
      render: (t) => (t === 'scrap' ? this.scrapHtml() : t === 'gem' ? ui.gemHtml() : ui.smithHtml()),
      footer: () => ui.footHtml(),
      actions: {
        ...ui.smithActions(),
        ...ui.gemActions(),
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
