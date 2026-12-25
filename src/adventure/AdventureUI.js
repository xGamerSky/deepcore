/**
 * Oberfläche des Abenteuermodus: Lebensbalken, Heldenkarte, Gegneranzeige, Meldungen und das Heldenfenster
 * (Ausrüstung, Tasche, Schmied).
 */
import { escapeHtml, fmt, fmtDec } from '../core/util.js';
import { keyFor, keyLabel } from '../core/KeyBindings.js';
import { profilePortrait } from '../ui/CharacterEditor.js';
import {
  SLOTS, SLOT_KEYS, RARITIES, SETS, WEAPONS, WEAPON_KEYS, MATS, EPIC, DIVINE, BAG_SIZE, MAX_LEVEL, POTION, STAMINA, DODGE,
  DOTS, BUFFS, SKILL_LEVEL, ULT_LEVEL, itemName, itemArt, itemPower, xpFor, craftCost, canPay, mobName, mobPic,
} from './Rules.js';

import { skillIcon } from './SkillIcons.js';
import { FORAGE, FORAGE_KEYS } from './Quests.js';

const BASE = `${import.meta.env?.BASE_URL ?? '/'}assets/adventure/`;
export const itemUrl = (it) => `${BASE}items/${itemArt(it)}.webp`;
export const handUrl = (it) => `${BASE}hand/${itemArt(it)}.webp`;
const slotUrl = (s) => `${BASE}items/n_${s === 'weapon' ? 'sword' : s}.webp`;
const mobUrl = (k, e) => `${BASE}mobs/${mobPic(k, e)}.webp`;

const STATS = { d: ['Schaden', ''], h: ['Leben', ''], a: ['Rüstung', ''], k: ['Kritisch', ' %'] };
const pct = (v) => Math.max(0, Math.min(100, v)).toFixed(1);

export class AdventureUI {
  constructor(client) {
    this.c = client;
    this.g = client.g;
    this.queue = [];
    this.cache = {};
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
    cd('dodge', c.dodgeAt, DODGE.cd, c.stamina < DODGE.cost);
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
      dots = (me?.dots || []).map((k) => [k, DOTS[k] || BUFFS[k]]).map(([, d]) => `<b style="--c:${d.color}">${d.icon} ${d.name}</b>`).join('') + (me?.counter ? '<b style="--c:#ffe27a">⚔️ Konter bereit</b>' : '');
    if (this.cache.dots !== dots) v.dots.innerHTML = this.cache.dots = dots;
    // Symbole und Tasten, wenn sich Waffe, Level oder Belegung ändern
    const kind = h.gear.weapon.w,
      state = [kind, h.level >= SKILL_LEVEL, h.level >= ULT_LEVEL, ...['dodge', 'area', 'hook', 'scan', 'hero'].map((k) => this.key(k)), this.g.profile.look && JSON.stringify(this.g.profile.look)].join();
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
      put('dodge', 'dodge', this.key('dodge'), 'Ausweichen');
      put('potion', 'potion', this.key('area'), 'Heiltrank');
      const p = this.g.profile,
        face = profilePortrait(p.look, p.settings?.color || undefined, () => (this.cache.state = ''));
      v.face.style.backgroundImage = `url(${face})`;
      v.face.querySelector('kbd').innerHTML = this.key('hero');
    }
    this.vital.classList.toggle('counter', !!me?.counter);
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
      <div class="av-face"><b></b><kbd></kbd></div>
      <div class="av-life"><i class="trail"></i><i class="fill"></i><em></em><span></span></div>
      <div class="av-stam" title="Ausdauer"><i class="fill"></i><em></em></div>
      <div class="av-skills">${['spec', 'skill', 'ult', 'dodge', 'potion'].map(skill).join('')}</div>
      <div class="av-exp"><i class="gain"></i><i class="fill"></i><em></em><span></span></div>`;
    const q = (x) => this.vital.querySelector(x);
    this.busy = {};
    this.v = { life: q('.av-life'), stam: q('.av-stam'), exp: q('.av-exp'), face: q('.av-face'), dots: q('.av-dots') };
    for (const k of ['spec', 'skill', 'ult', 'dodge', 'potion']) this.v[k] = q(`[data-k=${k}]`);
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
    this.set('adv-focus', !m || m.dead ? '' : `<div class="af ${['', 'elite', 'elite boss'][m.e]}"><img src="${mobUrl(m.k, m.e)}" alt=""><div class="grow"><div class="af-n"><b>${escapeHtml(mobName(m.k, m.e))}</b><span>Level ${m.l}</span></div><div class="af-b"><i style="width:${m.hp}%"></i></div>${m.e ? `<div class="af-p ${m.poise < 0 ? 'broken' : ''}"><i style="width:${Math.max(0, m.poise)}%"></i>${m.poise < 0 ? '<span>Taumelt: mehr Schaden!</span>' : ''}</div>` : ''}</div></div>`);
  }

  /** oben links: Leben der Mitspieler; allein bleibt die Ecke leer */
  matesHtml() {
    return this.g.remotePlayers
      .list()
      .filter((p) => p.id !== this.g.net.localId && this.c.party.has(p.id))
      .map((p) => {
        const s = this.c.party.get(p.id);
        return `<div class="ac-mate"><span style="color:${escapeHtml(p.color)}">●</span> ${escapeHtml(p.name)} <small>Level ${s.level}</small><div class="ac-bar"><i style="width:${pct((s.hp / s.max) * 100)}%"></i></div></div>`;
      })
      .join('');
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
  }

  levelUp(level) {
    const w = this.c.stats.weapon,
      learn = level === SKILL_LEVEL ? [w.skill, 'hook', 'k'] : level === ULT_LEVEL ? [w.ult, 'scan', 'u'] : null;
    const extra = learn ? `<div class="lvl-new"><i>${skillIcon(`${this.c.hero.gear.weapon.w}_${learn[2]}`)}</i><div><b>${learn[0].name}</b> <span class="key">${this.key(learn[1])}</span><small>${learn[0].desc}</small></div></div>` : '';
    this.big(`<div class="lvl"><small>Level aufgestiegen</small><b>${level}</b><span>Mehr Leben, mehr Schaden</span>${extra}</div>`, extra ? 5000 : 3200);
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

  showDeath({ by, lost }) {
    const el = document.getElementById('adv-dead');
    el.classList.remove('hidden');
    el.innerHTML = `<div><h1>Besiegt</h1>${by ? `<p>Gefallen durch: <b>${escapeHtml(by)}</b></p>` : ''}${lost ? `<p>Verloren: ${fmt(lost)} Gold</p>` : ''}<p class="muted">Deine Ausrüstung behältst du.</p><p class="go">Klicke, um wieder aufzustehen: ${escapeHtml(this.c.hero.home?.n || 'Startdorf')}</p></div>`;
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

  open(tab = 'gear') {
    const g = this.g,
      send = (msg) => g.net.sendToHost(msg);
    this.sel = null;
    g.ui.openPanel({
      key: 'hero',
      cls: 'hero',
      icon: '<span>⚔️</span>',
      title: () => 'Held',
      tabs: [
        { key: 'gear', label: 'Ausrüstung', icon: '🛡️' },
        { key: 'quests', label: 'Aufträge', icon: '📜' },
        { key: 'pets', label: 'Begleiter', icon: '🐾' },
      ],
      tab,
      render: (t) => (t === 'quests' ? this.c.town.ui.listHtml() : t === 'pets' ? this.c.town.ui.petsHtml() : this.gearHtml()),
      footer: () => this.footHtml(),
      onKey: (code) => {
        if (code === 'KeyK' || code === 'Tab') g.ui.closePanel();
      },
      actions: {
        pick: (id) => {
          this.sel = this.sel === id ? null : id;
          g.ui.refresh();
        },
        equip: (id) => {
          send({ t: 'hEquip', id });
          this.sel = null;
        },
        drop: (id) => send({ t: 'hQuest', op: 'drop', id }),
        pet: (k) => send({ t: 'hPet', op: 'set', k: k || null }),
        petPick: (k) => send({ t: 'hPet', op: 'choose', k }),
      },
      afterRender: (root) => {
        for (const el of root.querySelectorAll('.hi[data-bag]')) el.addEventListener('dblclick', () => send({ t: 'hEquip', id: el.dataset.arg }));
      },
    });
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

  tile(it, { bag = false, slot = null } = {}) {
    if (!it) return `<div class="hi empty">${slot ? `<img src="${slotUrl(slot)}" alt=""><small>${SLOTS[slot].name}</small>` : ''}</div>`;
    const h = this.c.hero,
      r = RARITIES[it.r],
      up = bag && it.l <= h.level && itemPower(it) > itemPower(h.gear[it.s]);
    return `<button class="hi ${this.sel === it.id ? 'on' : ''} ${bag && it.l > h.level ? 'high' : ''}" style="--rc:${r.color}" data-act="pick" data-arg="${escapeHtml(it.id)}" ${bag ? 'data-bag="1"' : ''} title="${escapeHtml(itemName(it))}"><img src="${itemUrl(it)}" alt=""><small>${it.l}</small>${up ? '<b>▲</b>' : ''}</button>`;
  }

  /** Beschreibung eines Stücks, auf Wunsch im Vergleich zum Angelegten */
  detail(it, worn = null) {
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
      ${w ? `<div class="hd-note"><b>${w.name}</b> · ${fmtDec(1 / w.every)} Schläge/s<br><b>Eigenheit</b>: ${w.perk}</div><div class="hd-skills">${[['s', w.special, 'RMT', 1], ['k', w.skill, this.key('hook'), SKILL_LEVEL], ['u', w.ult, this.key('scan'), ULT_LEVEL]].map(([k, a, key, from]) => `<div class="${this.c.hero.level < from ? 'lock' : ''}"><i>${skillIcon(`${it.w}_${k}`)}</i><div><b>${a.name}</b> <span class="key">${key}</span>${this.c.hero.level < from ? `<em>Ab Level ${from}</em>` : ''}<small>${a.desc}</small></div></div>`).join('')}</div>` : ''}
      ${it.c ? `<div class="hd-note" style="color:${SETS[it.c].color}">Set: ${SETS[it.c].name}</div>` : ''}`;
  }

  bonusText(b) {
    return [b.hp && `+${fmtDec(b.hp)} % Leben`, b.dmg && `+${fmtDec(b.dmg)} % Schaden`, b.crit && `+${fmtDec(b.crit)} % kritisch`, b.dodge && `${fmtDec(b.dodge)} % Ausweichen`].filter(Boolean).join(' · ');
  }

  gearHtml() {
    const c = this.c,
      h = c.hero,
      st = c.stats,
      p = this.g.profile;
    const face = profilePortrait(p.look, p.settings?.color || undefined, () => this.g.ui.isPanel('hero') && this.g.ui.refresh());
    const all = [...h.bag, ...Object.values(h.gear)],
      it = this.sel && all.find((x) => x.id === this.sel),
      worn = it && h.gear[it.s] === it;
    const row = (n, v) => `<div><span>${n}</span><b>${v}</b></div>`;
    const sets = [];
    for (const [k, d] of Object.entries(SETS))
      if (st.set.count[k]) sets.push(`<div class="hs ${st.set.active === k ? 'on' : ''}" style="--sc:${d.color}"><b>${d.name}</b> ${st.set.count[k]}/7${st.set.active === k ? `<br>${this.bonusText(st.set)}` : '<br><span class="muted">wirkt ab 4 Teilen</span>'}</div>`);
    if (st.set.count.g) sets.push(`<div class="hs ${st.set.divine ? 'on' : ''}" style="--sc:${RARITIES[DIVINE].color}"><b>Göttlich</b> ${st.set.count.g}/8${st.set.divine ? `<br>+${fmtDec(st.set.divine)} % Schaden und Leben` : '<br><span class="muted">wirkt ab 4 Teilen</span>'}</div>`);
    const side = !it
      ? `<div class="hd-stats">${row('Leben', `${fmt(Math.ceil(h.hp))} / ${fmt(st.maxHp)}`)}${row('Schaden', `${fmt(st.min)}–${fmt(st.max)}`)}${row('Rüstung', `${fmt(st.armor)} <em class="muted">−${Math.round(st.soak)} % Schaden</em>`)}${row('Kritisch', `${fmtDec(st.crit)} %`)}${st.dodge ? row('Ausweichen', `${fmtDec(st.dodge)} %`) : ''}${row('Erholung', `${fmtDec(st.regen)}/s`)}${row('Besiegte Gegner', fmt(h.kills))}</div>${sets.join('')}
        <p class="muted hd-tip">Klicke auf ein Stück für Einzelheiten. Ein Doppelklick legt es an.</p>`
      : `${this.detail(it, worn ? null : h.gear[it.s])}
        ${worn ? '<p class="good">✓ angelegt</p>' : `<div class="hd-act"><button class="primary" data-act="equip" data-arg="${it.id}" ${it.l > h.level ? 'disabled' : ''}>${it.l > h.level ? `Ab Level ${it.l}` : 'Anlegen'}</button></div><p class="muted hd-tip">Verkaufen kannst du beim Händler, zerlegen beim Schmied.</p>`}`;
    // bessere Stücke zuerst, damit man Neues sofort sieht
    const bag = [...h.bag].sort((a, b) => b.r - a.r || itemPower(b) - itemPower(a));
    const doll = (list) => list.map((s) => this.tile(h.gear[s], { slot: s })).join('');
    return `<div class="hero-grid">
      <div class="hero-doll"><div class="col">${doll(SLOT_KEYS.slice(0, 4))}</div><div class="hero-face"><div class="pic" style="background-image:url(${face})"></div><b>${escapeHtml(p.name)}</b><span>Level ${h.level}</span></div><div class="col">${doll(SLOT_KEYS.slice(4))}</div></div>
      <div class="hero-side">${side}</div>
      <div class="hero-bag"><div class="section-title">Tasche <span class="muted">${h.bag.length} / ${BAG_SIZE}</span></div><div class="hb-grid">${bag.map((x) => this.tile(x, { bag: true })).join('')}${'<div class="hi empty"></div>'.repeat(Math.max(0, BAG_SIZE - bag.length))}</div></div>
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
    return `<div class="hero-foot"><span class="credits">🪙 ${fmt(h.gold)}</span>${this.mats(h.mat)}<span class="grow"></span><span>🧪 ${h.potions}</span>${FORAGE_KEYS.filter((k) => h.food[k]).map((k) => `<span title="${FORAGE[k].name}">${FORAGE[k].icon} ${h.food[k]}</span>`).join('')}</div>`;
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
