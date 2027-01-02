/**
 * Oberfläche des Abenteuermodus: Lebensbalken, Heldenkarte, Gegneranzeige, Meldungen und das Heldenfenster
 * (Ausrüstung, Tasche, Schmied).
 */
import { escapeHtml, fmt, fmtDec } from '../core/util.js';
import { keyFor, keyLabel } from '../core/KeyBindings.js';
import { profilePortrait } from '../ui/CharacterEditor.js';
import { Stage } from '../ui/CharacterStudio.js';
import { hotSlotVisual } from '../ui/HotbarView.js';
import { dropItems, hotRow, resIcon, slotGrid, startDrag } from '../ui/InventoryUI.js';
import { hotbarKeys, parseSlot, setSlot, slotHas, slotKey } from '../player/Hotbar.js';
import { HOT_ITEMS } from '../player/Items.js';
import { KIND_ORDER } from '../progression/ToolRegistry.js';
import { resourceName } from '../world/BlockRegistry.js';
import {
  SLOTS, SLOT_KEYS, RARITIES, SETS, WEAPONS, WEAPON_KEYS, MATS, EPIC, DIVINE, BAG_SIZE, MAX_LEVEL, POTION, STAMINA, DODGE,
  DOTS, BUFFS, SKILL_LEVEL, ULT_LEVEL, itemName, itemArt, itemPower, wornOf, xpFor, craftCost, canPay, mobName, mobPic,
} from './Rules.js';

import { skillIcon } from './SkillIcons.js';
import { FEATS, freePoints, talentsOf } from './Talents.js';
import { TalentUI } from './TalentUI.js';
import { FOOD, FOOD_KEYS } from './Quests.js';
import { RESTED } from './Home.js';
import { BLESSINGS, MEALS, GEMS, GEM_MAX, gemText, gemCost, gemOutCost, gemsIn } from './Extras.js';
import { TEMPERS } from './Beasts.js';

const BASE = `${import.meta.env?.BASE_URL ?? '/'}assets/adventure/`;
export const itemUrl = (it) => `${BASE}items/${itemArt(it)}.webp`;
const slotUrl = (s) => `${BASE}items/n_${s === 'weapon' ? 'sword' : s}.webp`;
const mobUrl = (k, e) => `${BASE}mobs/${mobPic(k, e)}.webp`;

/** Felder der Fähigkeiten am unteren Rand, von links nach rechts; feat0/feat1 nur, wenn erlernt */
const SLOTS_ON = ['spec', 'skill', 'ult', 'feat0', 'feat1', 'dodge', 'potion'];
const STATS = { d: ['Schaden', ''], h: ['Leben', ''], a: ['Rüstung', ''], k: ['Kritisch', ' %'] };
const pct = (v) => Math.max(0, Math.min(100, v)).toFixed(1);

export class AdventureUI {
  constructor(client) {
    this.c = client;
    this.g = client.g;
    this.queue = [];
    this.cache = {};
    this.talents = new TalentUI(this, (w) => itemUrl({ s: 'weapon', w, r: 4 }));
    const hud = document.getElementById('hud');
    this.el = document.createElement('div');
    this.el.id = 'adv-hud';
    this.el.innerHTML = `<div class="adv-top"><div id="adv-raid"></div><div id="adv-focus"></div></div><div id="adv-low"></div><div id="adv-hurt"></div><div id="adv-msg"></div><div id="adv-loot"></div><div id="adv-level"></div><div id="adv-dead" class="hidden"></div>`;
    hud.append(this.el);
    this.vital = document.createElement('div');
    this.vital.id = 'adv-vital';
    hud.querySelector('.hud-bc').insertBefore(this.vital, document.getElementById('hotbar'));
    hud.classList.add('adventure');
    this.sel = null;
    this.smith = { slot: 'weapon', w: 'sword', r: 0, set: 'w' };
  }

  set(id, html) {
    if (this.cache[id] === html) return;
    this.cache[id] = html;
    document.getElementById(id).innerHTML = html;
  }
  key(id) {
    return escapeHtml(keyLabel(keyFor(this.g.profile.settings?.keys, id)));
  }

  // ------------------------------------------------------------------ Anzeige im Spiel

  update(dt) {
    const c = this.c,
      h = c.hero,
      st = c.stats;
    // Balken laufen jedes Bild weich mit, Texte nur bei Änderung
    const hp = Math.max(0, h.hp);
    this.shown = this.shown === undefined ? hp : this.shown + (hp - this.shown) * Math.min(1, dt * 12);
    this.trail = Math.max(this.shown, (this.trail ?? hp) - st.maxHp * dt * 0.35);
    const v = this.v || this.build(),
      w = st.weapon,
      part = (el, name, f) => el.style.setProperty(name, Math.max(0, Math.min(1, f)).toFixed(4));
    part(v.life, '--v', this.shown / st.maxHp);
    part(v.life, '--t', this.trail / st.maxHp);
    part(v.stam, '--v', (c.stamina ?? 100) / STAMINA.max);
    const cd = (k, at, time, off) => {
      const left = c.cool(at, time),
        s = Math.ceil(left * time);
      part(v[k], '--c', left);
      this.text(k, v[k].querySelector('u'), s > 1 ? s : '');
      v[k].classList.toggle('off', !!off);
      // gerade wieder bereit: kurz aufblitzen
      if (this.busy[k] && left <= 0) {
        v[k].classList.remove('pop');
        void v[k].offsetWidth;
        v[k].classList.add('pop');
      }
      this.busy[k] = left > 0;
    };
    cd('spec', c.specAt, w.special.cd, c.stamina < w.special.cost);
    cd('skill', c.skillAt, w.skill.cd, c.stamina < w.skill.cost);
    cd('ult', h.level < ULT_LEVEL ? -999 : c.ultAt, w.ult.cd);
    for (const i of [0, 1]) if (st.moves[i]) cd('feat' + i, c.featAt[i], st.moves[i].cd, c.stamina < st.moves[i].cost);
    cd('dodge', c.dodgeAt, DODGE.cd, c.stamina < c.rollCost);
    cd('potion', c.potionAt, POTION.cd, !h.potions);
    const low = hp > 0 && hp / st.maxHp < 0.3;
    this.vital.classList.toggle('low', low);
    document.getElementById('adv-low').className = low ? 'on' : '';
    if (low && (this.beat = (this.beat || 0) - dt) <= 0) {
      this.beat = 1.1;
      c.sfx('heart');
    }
    this.exp(dt, h);

    this.t = (this.t || 0) - dt;
    if (c.focus && (c.focus.t -= dt) <= 0) c.focus = null;
    if (this.t > 0) return;
    this.t = 0.1;
    this.text('life', v.life.lastChild, `${fmt(Math.ceil(hp))} / ${fmt(st.maxHp)}`);
    this.text('n', v.potion.querySelector('b'), h.potions);
    const me = c.party.get(this.g.net.localId),
      dots = (me?.dots || []).map((k) => [k, DOTS[k] || BUFFS[k]]).map(([, d]) => `<b style="--c:${d.color}">${d.icon} ${d.name}</b>`).join('') + (me?.counter ? '<b style="--c:#ffe27a">⚔️ Konter bereit</b>' : '') + this.mealHtml(h);
    if (this.cache.dots !== dots) {
      v.dots.innerHTML = this.cache.dots = dots;
      // der Hinweis „E …“ rückt darüber
      document.getElementById('hud').classList.toggle('has-dots', !!dots);
    }
    // Symbole und Tasten, wenn sich Waffe, Level oder Belegung ändern
    const kind = h.gear.weapon.w,
      state = [kind, h.level >= SKILL_LEVEL, h.level >= ULT_LEVEL, ...['dodge', 'area', 'hook', 'scan', 'hero', 'dynamite', 'pneumatic'].map((k) => this.key(k)), ...st.moves.map((q) => q?.key), this.g.profile.look && JSON.stringify(this.g.profile.look)].join();
    if (this.cache.state !== state) {
      this.cache.state = state;
      const put = (k, icon, key, title, from = 1) => {
        const lock = h.level < from;
        v[k].classList.toggle('lock', lock);
        v[k].querySelector('span').innerHTML = skillIcon(icon);
        v[k].querySelector('kbd').innerHTML = lock ? `Lv ${from}` : key;
        v[k].title = title;
      };
      put('spec', kind + '_s', 'RMT', `${w.special.name}: ${w.special.desc}`);
      put('skill', kind + '_k', this.key('hook'), `${w.skill.name}: ${w.skill.desc}`, SKILL_LEVEL);
      put('ult', kind + '_u', this.key('scan'), `${w.ult.name}: ${w.ult.desc}`, ULT_LEVEL);
      // erlernte Fähigkeiten erscheinen erst, wenn es sie gibt
      ['dynamite', 'pneumatic'].forEach((k, i) => {
        const q = st.moves[i];
        v['feat' + i].classList.toggle('hidden', !q);
        if (q) put('feat' + i, q.key, this.key(k), `${q.name}: ${q.desc}`);
      });
      put('dodge', 'dodge', this.key('dodge'), 'Ausweichen');
      put('potion', 'potion', this.key('area'), 'Heiltrank');
      const p = this.g.profile,
        face = profilePortrait(p.look, p.settings?.color || undefined, () => (this.cache.state = ''));
      v.face.style.backgroundImage = `url(${face})`;
      v.face.querySelector('kbd').innerHTML = this.key('hero');
    }
    this.vital.classList.toggle('counter', !!me?.counter);
    // freie Fähigkeitspunkte
    const free = freePoints(h);
    this.text('pts', v.face.querySelector('u'), free > 0 ? `★${free}` : '');
    // Pfeil am Porträt: In der Tasche liegt etwas Besseres
    v.face.classList.toggle('better', h.bag.some((it) => it.l <= h.level && (it.s !== 'weapon' || it.w === kind) && itemPower(it) > itemPower(h.gear[it.s])));
    this.focusBar();
  }

  text(id, el, t) {
    if (this.cache['t' + id] !== t) el.textContent = this.cache['t' + id] = t;
  }

  /** Heldentafel: Porträt mit Level, darin Leben, Ausdauer und Erfahrung, daneben die Fähigkeiten */
  build() {
    const skill = (k) => `<div class="av-skill" data-k="${k}"><span></span><i></i><u></u><b></b><kbd></kbd></div>`;
    this.vital.innerHTML = `<div class="av-info"><span class="av-dots"></span></div>
      <div class="av-face"><b></b><kbd></kbd><u title="Freie Fähigkeitspunkte"></u></div>
      <div class="av-life"><i class="trail"></i><i class="fill"></i><em></em><span></span></div>
      <div class="av-stam" title="Ausdauer"><i class="fill"></i><em></em></div>
      <div class="av-skills">${SLOTS_ON.map(skill).join('')}</div>
      <div class="av-exp"><i class="gain"></i><i class="fill"></i><em></em><span></span></div>`;
    const q = (x) => this.vital.querySelector(x);
    this.busy = {};
    this.v = { life: q('.av-life'), stam: q('.av-stam'), exp: q('.av-exp'), face: q('.av-face'), dots: q('.av-dots') };
    for (const k of SLOTS_ON) this.v[k] = q(`[data-k=${k}]`);
    return this.v;
  }

  /** Erfahrung: Neues leuchtet kurz hell auf, dann zieht der Balken nach; beim Aufstieg läuft er erst voll */
  exp(dt, h) {
    const v = this.v.exp,
      top = h.level >= MAX_LEVEL,
      now = h.level + (top ? 0 : Math.min(0.9999, h.xp / xpFor(h.level)));
    if (this.xp === undefined || now < this.xp || now - this.xp > 3) this.xp = now;
    if (now - this.xp > 0.0005) {
      if ((this.xpT = (this.xpT ?? 0.35) - dt) <= 0) this.xp = Math.min(now, this.xp + Math.max(0.15, (now - this.xp) * 2.5) * dt);
    } else {
      this.xp = now;
      this.xpT = 0.35;
    }
    const lv = Math.floor(this.xp),
      f = top ? 1 : this.xp - lv;
    v.style.setProperty('--v', f.toFixed(4));
    v.style.setProperty('--g', (top ? 1 : Math.min(1, now - lv)).toFixed(4));
    if (this.xpLv !== undefined && lv > this.xpLv) {
      v.classList.remove('up');
      void v.offsetWidth;
      v.classList.add('up');
    }
    this.xpLv = lv;
    this.text('face', this.v.face.firstChild, lv);
    this.text('xp', v.lastChild, top ? 'Höchstes Level' : `${fmt(Math.floor(h.xp))} / ${fmt(xpFor(h.level))} EP`);
  }

  /** Gegner oben in der Mitte: der zuletzt getroffene, sonst ein Anführer in der Nähe */
  focusBar() {
    const c = this.c;
    let m = c.focus && c.mobs.get(c.focus.id);
    if (!m) {
      const p = this.g.player.pos;
      for (const x of c.mobs.values()) if (x.e && !x.dead && x.s !== 'idle' && Math.hypot(x.x - p.x, x.z - p.z) < 22) m = x;
    }
    this.set('adv-focus', !m || m.dead ? '' : `<div class="af ${['', 'elite', 'elite boss'][m.e]} ${m.def.temper || ''}">${m.def.temper ? `<span class="af-paw" style="color:${TEMPERS[m.def.temper].color}">🐾</span>` : `<img src="${mobUrl(m.k, m.e)}" alt="">`}<div class="grow"><div class="af-n"><b>${escapeHtml(mobName(m.k, m.e))}</b><span>${m.def.temper ? `<em style="color:${TEMPERS[m.def.temper].color}">${TEMPERS[m.def.temper].name}</em> · ` : ''}Level ${m.l}</span></div><div class="af-b"><i style="width:${m.hp}%"></i></div>${m.e ? `<div class="af-p ${m.poise < 0 ? 'broken' : ''}"><i style="width:${Math.max(0, m.poise)}%"></i>${m.poise < 0 ? '<span>Taumelt: mehr Schaden!</span>' : ''}</div>` : ''}</div></div>`);
  }

  /** oben links: Leben der Mitspieler; allein bleibt die Ecke leer */
  matesHtml() {
    return this.g.remotePlayers
      .list()
      .filter((p) => p.id !== this.g.net.localId && this.c.party.has(p.id))
      .map((p) => {
        const s = this.c.party.get(p.id);
        return `<div class="ac-mate ${s.hp > 0 ? '' : 'down'}"><span style="color:${escapeHtml(p.color)}">●</span> ${escapeHtml(p.name)} <small>${s.hp > 0 ? `Level ${s.level}` : s.down ? `Am Boden · ${s.down} s` : 'Besiegt'}</small><div class="ac-bar"><i style="width:${pct((s.hp / s.max) * 100)}%"></i></div></div>`;
      })
      .join('');
  }
  /** gegessenes Gericht, Segen und gute Nacht mit Restzeit */
  mealHtml(h) {
    return this.lasting(h.meal, MEALS) + this.lasting(h.bless, BLESSINGS) + this.lasting(h.rest, RESTED);
  }
  lasting(q, list) {
    const m = q?.left > 0 && list[q.k],
      s = m && Math.ceil(q.left);
    return m ? `<b style="--c:${m.color}" title="${m.text}">${m.icon} ${m.name} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b>` : '';
  }
  gem(k) {
    return `<i class="gem" style="--gc:${GEMS[k].color}"></i>`;
  }
  gems(g) {
    return Object.keys(GEMS).filter((k) => g[k]).map((k) => `<span title="${GEMS[k].name}">${this.gem(k)} ${g[k]}</span>`).join('');
  }
  mats(m) {
    return Object.entries(MATS)
      .map(([k, d]) => `<span class="ac-mat" title="${d.name}"><i style="background:${d.color}"></i>${fmt(m[k] || 0)}</span>`)
      .join('');
  }

  float(text, cls) {
    const el = document.createElement('div');
    el.className = 'am ' + cls;
    el.textContent = text;
    const box = document.getElementById('adv-msg');
    box.replaceChildren(el);
    setTimeout(() => el.remove(), 900);
  }

  /** Treffer: roter Rand, der zeigt, woher er kam */
  hurt(x, z) {
    const p = this.g.player,
      a = Math.atan2(x - p.pos.x, z - p.pos.z) - p.yaw;
    const el = document.createElement('div');
    el.className = 'ah';
    el.style.setProperty('--a', a + 'rad');
    document.getElementById('adv-hurt').append(el);
    setTimeout(() => el.remove(), 700);
  }

  material(mat) {
    this.feed(`<div><b>${this.costHtml(mat)}</b><small>Material für den Schmied</small></div>`);
  }
  feed(html, r = 0, ms = 3500) {
    const box = document.getElementById('adv-loot');
    const el = document.createElement('div');
    el.className = 'al r' + r;
    el.innerHTML = html;
    box.append(el);
    while (box.children.length > 6) box.firstChild.remove();
    setTimeout(() => el.classList.add('out'), ms);
    setTimeout(() => el.remove(), ms + 400);
  }
  loot(msg) {
    const add = (html, r, ms) => this.feed(html, r, ms);
    if (msg.item) {
      const it = msg.item,
        r = RARITIES[it.r],
        better = itemPower(it) > itemPower(this.c.hero.gear[it.s]);
      add(`<img src="${itemUrl(it)}" alt=""><div><b style="color:${r.color}">${escapeHtml(itemName(it))}</b><small>${r.name} · Level ${it.l}${better ? ' · <span class="good">▲ besser</span>' : ''}</small></div>`, it.r, 3500 + it.r * 900);
    }
    if (msg.sold) add(`<div><b>${escapeHtml(msg.sold[0])}</b><small>Tasche voll – verkauft für ${msg.sold[1]} Gold</small></div>`);
    if (msg.potion) add('<em>🧪</em><div><b>Heiltrank</b></div>');
    if (msg.gem) add(`${this.gem(msg.gem)}<div><b style="color:${GEMS[msg.gem].color}">${GEMS[msg.gem].name}</b><small>Edelstein für den Schmied</small></div>`, 3, 5500);
    if (msg.meat) add(`<em>🥩</em><div><b>+${msg.meat} Fleisch</b><small>Im Beutel: ${this.c.hero.food.meat}</small></div>`);
  }

  levelUp(level) {
    const w = this.c.stats.weapon,
      learn = level === SKILL_LEVEL ? [w.skill, 'hook', 'k'] : level === ULT_LEVEL ? [w.ult, 'scan', 'u'] : null;
    const extra = learn ? `<div class="lvl-new"><i>${skillIcon(`${this.c.hero.gear.weapon.w}_${learn[2]}`)}</i><div><b>${learn[0].name}</b> <span class="key">${this.key(learn[1])}</span><small>${learn[0].desc}</small></div></div>` : '';
    this.big(`<div class="lvl"><small>Level aufgestiegen</small><b>${level}</b><span>Mehr Leben, mehr Schaden</span><span class="lvl-pt">★ 1 Fähigkeitspunkt <span class="key">${this.key('finds')}</span></span>${extra}</div>`, extra ? 5000 : 3200);
  }

  /** Schriftzug oben: Ankunft in einer Siedlung, Welle, Sieg */
  banner(title, text, cls) {
    this.big(`<div class="abn ${cls}"><b>${escapeHtml(title)}</b><span>${escapeHtml(text)}</span></div>`, 4000);
  }

  /** Große Meldungen in der Bildmitte: eine nach der anderen, wartet schon die nächste, geht es schneller */
  big(html, ms) {
    this.queue.push([html, ms]);
    if (this.queue.length > 5) this.queue.shift();
    if (!this._lv) this.nextBig();
    else if (!this.hurry) {
      this.hurry = true;
      clearTimeout(this._lv);
      this._lv = setTimeout(() => this.nextBig(), Math.max(0, 1700 - (performance.now() - this.bigAt)));
    }
  }
  nextBig() {
    const el = document.getElementById('adv-level'),
      e = this.queue.shift();
    this.hurry = this.queue.length > 0;
    this._lv = 0;
    if (!el) return;
    el.innerHTML = e ? e[0] : '';
    if (!e) return;
    this.bigAt = performance.now();
    this._lv = setTimeout(() => this.nextBig(), this.hurry ? 1700 : e[1]);
  }

  /** Sekunden, in denen einem noch aufgeholfen werden kann */
  downTime(s) {
    const el = document.getElementById('adv-help');
    if (!el || this.help === s) return;
    this.help = s;
    el.innerHTML = s ? `<b>${s}</b> Mitspieler können dir jetzt aufhelfen` : '';
  }
  showDeath({ by, lost }) {
    this.help = null;
    const el = document.getElementById('adv-dead');
    el.classList.remove('hidden');
    el.innerHTML = `<div><h1>Besiegt</h1>${by ? `<p>Gefallen durch: <b>${escapeHtml(by)}</b></p>` : ''}<p id="adv-help"></p>${lost ? `<p>In der Siedlung aufstehen kostet ${fmt(lost)} Gold</p>` : ''}<p class="muted">Deine Ausrüstung behältst du.</p><p class="go">Klicke, um dort wieder aufzustehen: ${escapeHtml(this.c.hero.home?.n || 'Startdorf')}</p></div>`;
  }
  hideDeath() {
    document.getElementById('adv-dead').classList.add('hidden');
  }

  dispose() {
    clearTimeout(this._lv);
    this.el.remove();
    this.vital.remove();
    document.getElementById('hud').classList.remove('adventure');
  }

  // ------------------------------------------------------------------ Heldenfenster

  /** erlernbare Fähigkeit mit den Verbesserungen des Helden; noch nicht gelernt: ihre Grundwerte */
  featOf(kind, key) {
    return talentsOf(this.c.hero, kind).moves.find((q) => q?.key === key) || FEATS[key];
  }

  open(tab = 'gear') {
    this.talents.reset();
    const g = this.g,
      ps = g.playerState,
      send = (msg) => g.net.sendToHost(msg);
    this.sel = this.stack = null;
    let last = null; // [Stück, Zeit] des letzten Klicks: Das Fenster zeichnet dazwischen neu, ein dblclick käme nicht an
    g.ui.openPanel({
      key: 'hero',
      cls: 'hero',
      icon: '<span>⚔️</span>',
      title: () => 'Held',
      tabs: [
        { key: 'gear', label: 'Ausrüstung', icon: '🛡️' },
        { key: 'skills', label: 'Fähigkeiten', icon: '✨' },
        { key: 'pack', label: 'Rucksack', icon: '🎒' },
        { key: 'quests', label: 'Aufträge', icon: '📜' },
        { key: 'story', label: 'Geschichte', icon: '📖' },
        { key: 'pets', label: 'Begleiter', icon: '🐾' },
      ],
      tab,
      live: true,
      render: (t) => (t === 'skills' ? this.talents.html() : t === 'quests' ? this.c.town.ui.listHtml() : t === 'story' ? this.c.town.ui.storyHtml() : t === 'pets' ? this.c.town.ui.petsHtml() : t === 'pack' ? this.packHtml() : this.gearHtml()),
      footer: () => this.footHtml(),
      onKey: (code) => {
        if (['KeyK', 'KeyI', 'KeyJ', 'KeyL', 'Tab'].includes(code)) g.ui.closePanel();
      },
      // Rucksack: Maus über einem Gegenstand + Ziffer legt ihn auf diese Taste
      onDigit: (i) => {
        const e = parseSlot([...document.querySelectorAll('#panel-root [data-drag]:hover')].pop()?.dataset.drag);
        if (!e) return;
        setSlot(ps, i, e);
        g.sound.playFx('click', 0.7);
        g.ui.refresh();
      },
      onClose: () => {
        this.stage?.dispose();
        this.stage = null;
        this.tip(null);
      },
      actions: {
        pick: (id) => {
          const twice = last && last[0] === id && performance.now() - last[1] < 400;
          last = [id, performance.now()];
          if (twice) {
            last = null;
            this.sel = null;
            this.wear(id);
            return g.ui.refresh();
          }
          this.sel = this.sel === id ? null : id;
          g.ui.refresh();
        },
        equip: (id) => this.wear(id),
        follow: (id) => {
          this.c.town.guide.follow(id);
          this.c.town.guide.refresh();
          g.ui.refresh();
        },
        off: (slot) => this.takeOff(slot),
        ...this.talents.actions(),
        turn: (d) => this.stage?.turn((this.stage.goal ?? this.stage.yaw) - d * (Math.PI / 4)),
        hotsel: (i) => {
          g.selectSlot(+i);
          g.ui.refresh();
        },
        stack: (k) => {
          this.stack = this.stack === k ? null : k;
          g.ui.refresh();
        },
        put1: () => dropItems(g, this.stack, 1),
        putAll: () => dropItems(g, this.stack, ps.inventory[this.stack] || 0),
        drop: (id) => send({ t: 'hQuest', op: 'drop', id }),
        pet: (k) => send({ t: 'hPet', op: 'set', k: k || null }),
        petPick: (k) => send({ t: 'hPet', op: 'choose', k }),
      },
      afterRender: (root) => this.wire(root),
    });
  }

  /** Stück anlegen bzw. ablegen; der Host prüft und schickt den neuen Stand */
  wear(id) {
    const h = this.c.hero,
      it = h.bag.find((x) => x.id === id);
    if (!it) return;
    if (this.sel === id) this.sel = null;
    this.g.net.sendToHost({ t: 'hEquip', id });
    if (it.l <= h.level) this.c.sfx('clang');
  }
  takeOff(slot) {
    this.sel = null;
    this.g.net.sendToHost({ t: 'hUnequip', slot });
    if (slot !== 'weapon') this.g.sound.playFx('click', 0.7);
  }

  /** Nach jedem Zeichnen: Figur einsetzen, Ziehen, Rechtsklick und Vergleich beim Überfahren anschließen */
  wire(root) {
    const g = this.g,
      p = g.profile;
    this.tip(null);
    for (const el of root.querySelectorAll('[data-drag]')) el.addEventListener('pointerdown', (ev) => startDrag(g, ev, el));
    const spot = root.querySelector('.hero-stage');
    if (!spot) return;
    if (this.stage) spot.prepend(this.stage.canvas);
    else {
      const canvas = document.createElement('canvas');
      spot.prepend(canvas);
      this.stage = new Stage(canvas, { hall: /^#[0-9a-f]{6}$/i.test(p.settings?.color) ? p.settings.color : '#3f7f9f' });
    }
    this.stage.show({ ...p.look, pt: 0, tp: undefined }, p.settings?.color || undefined, wornOf(this.c.hero.gear));
    for (const el of root.querySelectorAll('.hero-grid .hi[data-arg]')) {
      const it = this.find(el.dataset.arg);
      if (!it) continue;
      el.addEventListener('pointerdown', (ev) => this.dragGear(ev, el, it));
      el.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        if (el.dataset.bag) this.wear(it.id);
        else this.takeOff(it.s);
      });
      el.addEventListener('pointerenter', () => !this.dragging && this.tip(it, el));
      el.addEventListener('pointerleave', () => this.tip(null));
    }
  }
  find(id) {
    const h = this.c.hero;
    return h.bag.find((x) => x.id === id) || Object.values(h.gear).find((x) => x?.id === id);
  }

  /** Vergleich mit dem Angelegten neben der Maus */
  tip(it, el) {
    this.tipEl?.remove();
    this.tipEl = null;
    if (!it || this.sel === it.id) return;
    const h = this.c.hero,
      worn = h.gear[it.s],
      t = (this.tipEl = document.createElement('div'));
    t.className = 'hi-tip';
    t.innerHTML = `${this.detail(it, worn && worn !== it ? worn : null, true)}<p class="muted">${worn === it ? (it.s === 'weapon' ? 'Angelegt' : 'Angelegt · Rechtsklick legt es ab') : it.l > h.level ? `Ab Level ${it.l}` : 'Auf die Figur ziehen oder Doppelklick: anlegen'}</p>`;
    document.body.append(t);
    const r = el.getBoundingClientRect(),
      w = t.offsetWidth,
      k = t.offsetHeight;
    t.style.left = Math.max(8, r.right + 10 + w > innerWidth ? r.left - w - 10 : r.right + 10) + 'px';
    t.style.top = Math.max(8, Math.min(innerHeight - k - 8, r.top - 8)) + 'px';
  }

  /** Ausrüstung mit der Maus ziehen: aus der Tasche auf die Figur (oder ihren Platz), vom Körper zurück in die Tasche */
  dragGear(ev, el, it) {
    if (ev.button !== 0) return;
    const root = document.getElementById('panel-root'),
      bag = !!el.dataset.bag,
      fits = it.l <= this.c.hero.level,
      x0 = ev.clientX,
      y0 = ev.clientY;
    let ghost = null;
    const zone = () => root.querySelector(bag ? '.hero-doll' : '.hero-bag'),
      over = (e) => {
        const z = zone();
        return z && document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.hero-doll, .hero-bag') === z;
      };
    const move = (e) => {
      if (!ghost) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
        this.dragging = true;
        this.tip(null);
        ghost = document.createElement('img');
        ghost.className = 'drag-ghost gear';
        ghost.src = itemUrl(it);
        document.body.append(ghost);
        el.classList.add('lift');
        zone()?.classList.add('want', fits || !bag ? 'ok' : 'no');
        if (bag) root.querySelector(`.hi[data-slot=${it.s}]`)?.classList.add('goal');
      }
      ghost.style.left = e.clientX + 'px';
      ghost.style.top = e.clientY + 'px';
      zone()?.classList.toggle('over', !!over(e));
    };
    const end = (e) => {
      for (const [k, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) window.removeEventListener(k, f);
      this.dragging = false;
      if (!ghost) return;
      ghost.remove();
      el.classList.remove('lift');
      zone()?.classList.remove('want', 'ok', 'no', 'over');
      root.querySelector('.hi.goal')?.classList.remove('goal');
      // erst nach dem Loslassen: solange die Maustaste gilt, zeichnet das Fenster nicht neu
      if (e.type === 'pointerup' && over(e)) setTimeout(() => (bag ? this.wear(it.id) : this.takeOff(it.s)), 0);
    };
    for (const [k, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) window.addEventListener(k, f);
  }

  /** Knöpfe des Schmieds (Fenster: TownUI.smith) */
  smithActions() {
    return {
      slot: (s) => this.choose({ slot: s }),
      kind: (w) => this.choose({ w }),
      rare: (r) => this.choose({ r: +r }),
      setk: (k) => this.choose({ set: k }),
      craft: () => this.g.net.sendToHost({ t: 'hCraft', slot: this.smith.slot, w: this.smith.w, r: this.smith.r, set: this.smith.slot === 'weapon' ? undefined : this.smith.set }),
    };
  }
  choose(o) {
    Object.assign(this.smith, o);
    this.g.ui.refresh();
  }

  tile(it, { bag = false, slot = null, act = 'pick', on = it && this.sel === it.id } = {}) {
    if (!it) return `<div class="hi empty" ${slot ? `data-slot="${slot}"` : ''}>${slot ? `<img src="${slotUrl(slot)}" alt=""><small>${SLOTS[slot].name}</small>` : ''}</div>`;
    const h = this.c.hero,
      r = RARITIES[it.r],
      up = bag && it.l <= h.level && itemPower(it) > itemPower(h.gear[it.s]);
    return `<button class="hi ${on ? 'on' : ''} ${bag && it.l > h.level ? 'high' : ''}" style="--rc:${r.color}" data-act="${act}" data-arg="${escapeHtml(it.id)}" ${bag ? 'data-bag="1"' : `data-slot="${it.s}"`} data-title="${escapeHtml(itemName(it))}"><img src="${itemUrl(it)}" alt=""><small>${it.l}</small>${up ? '<b>▲</b>' : ''}${it.g ? `<u style="--gc:${GEMS[it.g.k].color}"></u>` : ''}</button>`;
  }

  /** Beschreibung eines Stücks, auf Wunsch im Vergleich zum Angelegten */
  detail(it, worn = null, short = false) {
    const r = RARITIES[it.r],
      w = it.s === 'weapon' && WEAPONS[it.w];
    const rows = Object.entries(STATS)
      .filter(([k]) => it[k] || worn?.[k])
      .map(([k, [name, unit]]) => {
        const v = it[k] || 0,
          d = worn ? Math.round((v - (worn[k] || 0)) * 10) / 10 : 0;
        const val = k === 'd' && it.sp ? `${Math.max(0, Math.round(v * (1 - it.sp)))}–${Math.round(v * (1 + it.sp))}` : '+' + fmtDec(v);
        return `<div><span>${name}</span><b>${val}${unit}${d ? ` <em class="${d > 0 ? 'good' : 'bad'}">${d > 0 ? '+' : '−'}${fmtDec(Math.abs(d))}</em>` : ''}</b></div>`;
      })
      .join('');
    return `<div class="hd-head"><img src="${itemUrl(it)}" alt=""><div><h3 style="color:${r.color}">${escapeHtml(itemName(it))}</h3><div class="muted">${r.name} · ${SLOTS[it.s].name} · Level ${it.l}</div></div></div>
      <div class="hd-rows">${rows}</div>
      ${w ? `<div class="hd-note"><b>${w.name}</b> · ${fmtDec(1 / w.every)} Schläge/s<br><b>Eigenheit</b>: ${w.perk}</div><div class="hd-skills">${short ? '' : [['s', w.special, 'RMT', 1], ['k', w.skill, this.key('hook'), SKILL_LEVEL], ['u', w.ult, this.key('scan'), ULT_LEVEL]].map(([k, a, key, from]) => `<div class="${this.c.hero.level < from ? 'lock' : ''}"><i>${skillIcon(`${it.w}_${k}`)}</i><div><b>${a.name}</b> <span class="key">${key}</span>${this.c.hero.level < from ? `<em>Ab Level ${from}</em>` : ''}<small>${a.desc}</small></div></div>`).join('')}</div>` : ''}
      ${it.g ? `<div class="hd-note" style="color:${GEMS[it.g.k].color}">${this.gem(it.g.k)} ${GEMS[it.g.k].name} ${'★'.repeat(it.g.n)}<br><span>${gemText(it.g)}</span></div>` : ''}
      ${it.c ? `<div class="hd-note" style="color:${SETS[it.c].color}">Set: ${SETS[it.c].name}</div>` : ''}`;
  }

  /** Rucksack: Tasten 1–9 belegen, Werkzeuge und gesammelte Blöcke */
  packHtml() {
    const g = this.g,
      ps = g.playerState,
      inv = g.inventory,
      used = new Set(ps.hotbar.map(slotKey));
    if (this.stack && !(ps.inventory[this.stack] > 0)) this.stack = null;
    // Werkzeuge und Waffe, die gerade auf keiner Taste liegen
    const spare = [...KIND_ORDER.map((k) => ({ t: 'tool', k })), ...HOT_ITEMS.filter((i) => i.key !== 'block' && !i.count).map((i) => ({ t: 'item', k: i.key }))].filter((e) => slotHas(ps, e) && !used.has(slotKey(e)));
    const n = ps.inventory[this.stack];
    return `<div class="hero-pack">
      <div class="section-title">Tasten 1–9</div>
      ${hotRow(ps)}
      <p class="muted hd-tip">Ziehe Werkzeuge und Blöcke auf eine Taste. Im Spiel wechselst du mit den Ziffern oder dem Mausrad.</p>
      ${spare.length ? `<div class="section-title">Nicht belegt</div><div class="igrid">${spare.map((e) => { const v = hotSlotVisual(ps, e); return `<div class="islot" data-drag="${slotKey(e)}"><img src="${v.icon}" alt=""><span class="tip"><b>${escapeHtml(v.name)}</b></span></div>`; }).join('')}</div>` : ''}
      <div class="section-title">Gesammelt <span class="muted">${inv.count} / ${inv.capacity}</span></div>
      ${slotGrid(ps.inventory, { selected: this.stack, act: 'stack', drag: true, hide: hotbarKeys(ps), min: 18, value: false })}
      ${this.stack ? `<div class="idetail"><img src="${resIcon(this.stack) || ''}" alt=""><div class="grow"><b>${escapeHtml(resourceName(this.stack))}</b> <span class="muted">× ${fmt(n)}</span></div><button class="small" data-act="put1">1 ablegen</button><button class="small" data-act="putAll">Alle ablegen</button></div>` : ''}
    </div>`;
  }

  bonusText(b) {
    return [b.hp && `+${fmtDec(b.hp)} % Leben`, b.dmg && `+${fmtDec(b.dmg)} % Schaden`, b.crit && `+${fmtDec(b.crit)} % kritisch`, b.dodge && `${fmtDec(b.dodge)} % Ausweichen`].filter(Boolean).join(' · ');
  }

  gearHtml() {
    const c = this.c,
      h = c.hero,
      st = c.stats,
      p = this.g.profile;
    const all = [...h.bag, ...Object.values(h.gear)],
      it = this.sel && all.find((x) => x.id === this.sel),
      worn = it && h.gear[it.s] === it;
    const sets = [];
    for (const [k, d] of Object.entries(SETS))
      if (st.set.count[k]) sets.push(`<div class="hs ${st.set.active === k ? 'on' : ''}" style="--sc:${d.color}"><b>${d.name}</b> ${st.set.count[k]}/7${st.set.active === k ? `<br>${this.bonusText(st.set)}` : '<br><span class="muted">wirkt ab 4 Teilen</span>'}</div>`);
    if (st.set.count.g) sets.push(`<div class="hs ${st.set.divine ? 'on' : ''}" style="--sc:${RARITIES[DIVINE].color}"><b>Göttlich</b> ${st.set.count.g}/8${st.set.divine ? `<br>+${fmtDec(st.set.divine)} % Schaden und Leben` : '<br><span class="muted">wirkt ab 4 Teilen</span>'}</div>`);
    const tile = (n, v, sub = '') => `<div><span>${n}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
    const stats = `<div class="hero-stats">${tile('Leben', fmt(st.maxHp))}${tile('Schaden', `${fmt(st.min)}–${fmt(st.max)}`)}${tile('Rüstung', fmt(st.armor), `−${Math.round(st.soak)} % Schaden`)}${tile('Kritisch', `${fmtDec(st.crit)} %`)}${tile('Ausweichen', `${fmtDec(st.dodge)} %`)}</div>`;
    const side = !it
      ? `${sets.join('')}<p class="muted hd-tip">Ziehe ein Stück aus der Tasche auf deine Figur, um es anzulegen. Ein Doppelklick geht auch.</p>`
      : `${this.detail(it, worn ? null : h.gear[it.s])}
        ${worn ? `<div class="hd-act">${it.s === 'weapon' ? '<p class="good">✓ angelegt</p>' : `<button data-act="off" data-arg="${it.s}">Ablegen</button>`}</div>` : `<div class="hd-act"><button class="primary" data-act="equip" data-arg="${it.id}" ${it.l > h.level ? 'disabled' : ''}>${it.l > h.level ? `Ab Level ${it.l}` : 'Anlegen'}</button></div>`}`;
    // bessere Stücke zuerst, damit man Neues sofort sieht
    const bag = [...h.bag].sort((a, b) => b.r - a.r || itemPower(b) - itemPower(a));
    const doll = (list) => list.map((s) => this.tile(h.gear[s], { slot: s })).join('');
    return `<div class="hero-grid">
      <div class="hero-left">
        <div class="hero-doll"><div class="col">${doll(['helmet', 'chest', 'legs', 'boots'])}</div>
          <div class="hero-stage"><button class="ce-turn l" data-act="turn" data-arg="-1" title="Drehen">‹</button><button class="ce-turn r" data-act="turn" data-arg="1" title="Drehen">›</button><div class="hs-name"><b>${escapeHtml(p.name)}</b><span>Level ${h.level}</span></div></div>
          <div class="col">${doll(['weapon', 'gloves', 'amulet', 'ring'])}</div></div>
        ${stats}
      </div>
      <div class="hero-right">
        <div class="hero-bag"><div class="section-title">Tasche <span class="muted">${h.bag.length} / ${BAG_SIZE}</span></div><div class="hb-grid">${bag.map((x) => this.tile(x, { bag: true })).join('')}${'<div class="hi empty"></div>'.repeat(Math.max(0, BAG_SIZE - bag.length))}</div></div>
        <div class="hero-side">${side}</div>
      </div>
    </div>`;
  }

  costHtml(cost, have = null) {
    return Object.entries(MATS)
      .filter(([k]) => cost[k])
      .map(([k, d]) => `<span class="ac-mat ${have && (have[k] || 0) < cost[k] ? 'bad' : ''}" title="${d.name}"><i style="background:${d.color}"></i>${fmt(cost[k])}</span>`)
      .join('');
  }

  footHtml() {
    const h = this.c.hero;
    return `<div class="hero-foot"><span class="credits">🪙 ${fmt(h.gold)}</span>${this.mats(h.mat)}<span class="grow"></span><span>🧪 ${h.potions}</span>${this.gems(h.gems)}${FOOD_KEYS.filter((k) => h.food[k]).map((k) => `<span title="${FOOD[k].name}">${FOOD[k].icon} ${h.food[k]}</span>`).join('')}</div>`;
  }

  /** Schmied: Edelsteine in Waffen setzen */
  gemHtml() {
    const h = this.c.hero,
      list = [h.gear.weapon, ...h.bag.filter((it) => it.s === 'weapon').sort((a, b) => b.r - a.r || itemPower(b) - itemPower(a))],
      it = list.find((x) => x.id === this.gemSel) || list[0],
      cost = gemCost(it),
      step = (k, n) => `<small class="${it.g?.n >= n ? 'has' : ''}">${'★'.repeat(n)} ${GEMS[k].text(GEMS[k].by[n - 1])}</small>`;
    return `<div class="smith"><div class="grow">
        <div class="section-title">Waffe</div>
        <div class="gem-list">${list.map((x) => this.tile(x, { act: 'gemPick', on: x === it })).join('')}</div>
        <div class="section-title">Edelstein</div>
        <div class="gem-rows">${Object.entries(GEMS).map(([k, g]) => {
          const mine = it.g?.k === k,
            other = it.g && !mine;
          return `<div class="srow gemrow ${mine ? 'on' : ''}" style="--gc:${g.color}">${this.gem(k)}<div class="grow"><b>${g.name} <small>× ${h.gems[k]}</small></b>${[1, 2, 3].map((n) => step(k, n)).join('')}</div>${!cost ? (mine ? '<em class="good">Fertig geschliffen</em>' : '') : `<button class="primary" data-act="gem" data-arg="${k}" ${other || h.gems[k] < cost.gems || h.gold < cost.gold ? 'disabled' : ''}>${mine ? `Auf Stufe ${cost.n}` : 'Einsetzen'}<span>${this.gem(k)} ${cost.gems} <span class="credits">🪙 ${fmt(cost.gold)}</span></span></button>`}</div>`;
        }).join('')}</div>
        <p class="muted hd-tip">Eine Waffe trägt eine Sorte Edelstein in bis zu ${GEM_MAX} Stufen. Steine findest du in den Truhen der Dungeons und bei Anführern. Verkaufst oder zerlegst du die Waffe, bekommst du sie zurück.</p>
      </div>
      <div class="hero-side">${this.detail(it, null, true)}
        ${it.g ? `<div class="hd-act"><button data-act="gemOut" ${h.gold < gemOutCost(it) ? 'disabled' : ''}>${gemsIn(it) === 1 ? 'Edelstein' : `${gemsIn(it)} Edelsteine`} herauslösen <span class="credits">🪙 ${fmt(gemOutCost(it))}</span></button></div>` : ''}</div>
    </div>`;
  }
  gemActions() {
    const id = () => [this.c.hero.gear.weapon, ...this.c.hero.bag].find((x) => x.id === this.gemSel)?.id || this.c.hero.gear.weapon.id;
    return {
      gemPick: (x) => {
        this.gemSel = x;
        this.g.ui.refresh();
      },
      gem: (k) => this.g.net.sendToHost({ t: 'hGem', id: id(), k }),
      gemOut: () => this.g.net.sendToHost({ t: 'hGem', id: id(), out: true }),
    };
  }

  smithHtml() {
    const h = this.c.hero,
      s = this.smith,
      cost = craftCost(h.level, s.r),
      set = s.slot === 'weapon' ? WEAPONS[s.w].set : s.set;
    // Vorschau mit denselben Formeln wie beim Herstellen (ohne die Spanne, die wird gewürfelt)
    const k = h.level * RARITIES[s.r].mult,
      def = SLOTS[s.slot];
    const look = { s: s.slot, w: s.w, r: s.r, l: h.level, n: 0, c: s.r >= EPIC ? set : undefined, d: def.d && Math.max(1, Math.round(def.d * k)), h: def.h && Math.max(1, Math.round(def.h * k)), k: def.k && Math.round(def.k * k * 10) / 10, a: def.a && Math.max(1, Math.round(def.a * k)) };
    const opt = (act, arg, on, html, style = '') => `<button class="hs-opt ${on ? 'on' : ''}" data-act="${act}" data-arg="${arg}" style="${style}">${html}</button>`;
    return `<div class="smith">
      <div class="grow">
        <div class="section-title">Was soll es werden?</div>
        <div class="hs-row">${SLOT_KEYS.map((x) => opt('slot', x, s.slot === x, `<img src="${slotUrl(x)}" alt=""><span>${SLOTS[x].name}</span>`)).join('')}</div>
        ${s.slot === 'weapon' ? `<div class="section-title">Waffenart</div><div class="hs-row">${WEAPON_KEYS.map((x) => opt('kind', x, s.w === x, `<img src="${BASE}items/${RARITIES[s.r].q}_${x}.webp" alt=""><span>${WEAPONS[x].name}</span>`)).join('')}</div>` : ''}
        <div class="section-title">Seltenheit</div>
        <div class="hs-row">${RARITIES.slice(0, (this.smithTop ?? 2) + 1).map((x, i) => opt('rare', i, s.r === i, `<b>${x.name}</b><span>${this.costHtml(craftCost(h.level, i), h.mat)}</span>`, `--rc:${x.color}`)).join('')}</div>
        ${s.slot !== 'weapon' && s.r >= EPIC ? `<div class="section-title">Set</div><div class="hs-row">${Object.entries(SETS).map(([x, d]) => opt('setk', x, s.set === x, `<b>${d.name}</b><span>${this.bonusText(d.base)} ab 4 Teilen</span>`, `--rc:${d.color}`)).join('')}</div>` : ''}
        <p class="muted hd-tip">Eisen bekommst du aus jedem zerlegten Stück, Stahl ab Episch und Titan ab Mystisch. Am meisten Material liegt in den Truhen der Dungeons, auch abgebaute Erze geben etwas. Schmiede in größeren Siedlungen können Selteneres herstellen, Göttliches nur der einer Königsburg.</p>
      </div>
      <div class="hero-side">${this.detail(look, h.gear[s.slot])}
        <div class="hd-act"><button class="primary" data-act="craft" ${canPay(h.mat, cost) && h.bag.length < BAG_SIZE ? '' : 'disabled'}>Herstellen ${this.costHtml(cost, h.mat)}</button></div>
        <div class="ac-gold" style="justify-content:center">Vorrat: ${this.mats(h.mat)}</div></div>
    </div>`;
  }
}
