/** Reiter „Fähigkeiten“ im Heldenfenster: links die Bäume, in der Mitte der Baum, rechts der gewählte Knoten */
import { escapeHtml, fmt } from '../core/util.js';
import { SKILL_LEVEL, ULT_LEVEL, WEAPONS } from './Rules.js';
import { skillIcon } from './SkillIcons.js';
import { NEED, TREES, TREE_KEYS, freePoints, locked, nodeText, resetPrice, spentIn, treeMax } from './Talents.js';

const LOOK = { hero: ['Held', '#2fdccf'], sword: ['Schwert', '#6fb2ff'], heavy: ['Schwere Klinge', '#ff9a52'], dagger: ['Dolch', '#b58cff'], bow: ['Bogen', '#8fd46a'], staff: ['Zauberstab', '#5fd8e8'] };
const ROW = 75; // Höhe einer Reihe (px)
/** Tasten der beiden erlernten Fähigkeiten (KeyBindings.js) */
const FEAT_KEYS = ['dynamite', 'pneumatic'];

export class TalentUI {
  /** @param ui AdventureUI; pic(art): Bild einer Waffe */
  constructor(ui, pic) {
    this.ui = ui;
    this.pic = pic;
    this.last = null;
  }
  get h() {
    return this.ui.c.hero;
  }
  /** beim Öffnen: Baum der getragenen Waffe, kein Knoten gewählt */
  reset() {
    this.tree = this.h.gear.weapon.w;
    this.sel = null;
    this.sure = false;
  }

  actions() {
    const g = this.ui.g;
    return {
      tree: (k) => {
        this.tree = k;
        this.sel = null;
        this.sure = false;
        g.ui.refresh();
      },
      node: (id) => {
        // zweiter Klick auf denselben Knoten lernt ihn
        const twice = this.last?.[0] === id && performance.now() - this.last[1] < 400;
        this.last = [id, performance.now()];
        this.sel = id;
        this.sure = false;
        if (twice) {
          this.last = null;
          this.learn(id);
        }
        g.ui.refresh();
      },
      learn: () => this.learn(this.sel),
      forget: () => {
        if (!this.sure) this.sure = true;
        else {
          this.sure = false;
          g.net.sendToHost({ t: 'hForget', k: this.tree });
          this.ui.c.sfx('magic', 0.6);
        }
        g.ui.refresh();
      },
    };
  }
  learn(id) {
    if (!id || locked(this.h, this.tree, id)) return;
    this.ui.g.net.sendToHost({ t: 'hLearn', k: this.tree, id });
    this.ui.c.sfx('counter', 0.8);
  }

  html() {
    const h = this.h,
      k = this.tree,
      free = freePoints(h),
      worn = h.gear.weapon.w;
    const side = TREE_KEYS.map((t) => {
      const [name, color] = LOOK[t],
        n = spentIn(h.talents, t);
      return `<button class="tal-tab ${t === k ? 'on' : ''}" style="--tc:${color}" data-act="tree" data-arg="${t}">
        <i>${t === 'hero' ? skillIcon('heart') : `<img src="${this.pic(t)}" alt="">`}</i><span><b>${name}</b><small>${t === worn ? 'Getragen' : t === 'hero' ? 'Wirkt immer' : 'Nur mit dieser Waffe'}</small></span><em class="${n ? 'has' : ''}">${n}</em></button>`;
    }).join('');
    return `<div class="tal" style="--tc:${LOOK[k][1]}">
      <div class="tal-side"><div class="tal-free ${free ? 'has' : ''}"><b>${free}</b><span>${free === 1 ? 'freier Punkt' : 'freie Punkte'}</span></div>${side}<p class="muted">Jedes neue Level bringt einen Punkt.</p></div>
      ${this.treeHtml(k)}
      <div class="tal-info">${this.sel ? this.nodeHtml(k, this.sel) : this.barHtml()}</div>
    </div>`;
  }

  treeHtml(k) {
    const h = this.h,
      ranks = h.talents?.[k] || {},
      sum = spentIn(h.talents, k),
      list = TREES[k],
      by = Object.fromEntries(list.map((q) => [q.id, q])),
      x = (q) => q.col * 100 + 50,
      y = (q) => q.row * ROW + ROW / 2;
    const lines = list
      .filter((q) => q.from)
      .map((q) => {
        const p = by[q.from],
          on = ranks[q.id] ? 'on' : ranks[q.from] && sum >= NEED[q.row] ? 'open' : '';
        // vom Anfang fächert es sich auf, sonst geht es senkrecht hinunter
        const d = p.col === q.col ? `M${x(p)} ${y(p)}V${y(q)}` : `M${x(p)} ${y(p)}C${x(p)} ${y(p) + ROW * 0.6} ${x(q)} ${y(p) + ROW * 0.4} ${x(q)} ${y(q)}`;
        return `<path class="${on}" d="${d}"/>`;
      })
      .join('');
    const nodes = list
      .map((q) => {
        const n = ranks[q.id] || 0,
          why = locked(h, k, q.id),
          cls = [n && 'has', n >= q.max && 'full', !why && 'can', !n && (why === 'need' || why === 'from') && 'shut', q.move && 'feat', this.sel === q.id && 'on'].filter(Boolean).join(' ');
        return `<button class="tal-node ${cls}" style="left:${x(q) / 3}%;top:${y(q)}px" data-act="node" data-arg="${q.id}" data-title="${escapeHtml(q.name)}"><i>${skillIcon(q.icon)}</i>${q.up ? '<u>+</u>' : ''}<small>${n}/${q.max}</small></button>`;
      })
      .join('');
    const gates = NEED.map((n, r) => (n && sum < n ? `<span class="tal-gate" style="top:${r * ROW}px">ab ${n} Punkten</span>` : '')).join('');
    return `<div class="tal-tree">
      <div class="tal-head"><h3>${LOOK[k][0]}</h3><span class="muted">${sum} von ${treeMax(k)} Punkten</span><span class="grow"></span>${sum ? `<button class="small ghost" data-act="forget">${this.sure ? 'Wirklich alles verlernen?' : `Umlernen: ${fmt(resetPrice(h.level))} Gold`}</button>` : ''}</div>
      <div class="tal-map" style="height:${ROW * NEED.length}px"><svg viewBox="0 0 300 ${ROW * NEED.length}" preserveAspectRatio="none">${lines}</svg>${gates}${nodes}</div>
    </div>`;
  }

  nodeHtml(k, id) {
    const h = this.h,
      q = TREES[k].find((x) => x.id === id),
      n = h.talents?.[k]?.[id] || 0,
      why = locked(h, k, id),
      // ohne Zahlen im Text ändert sich auf der nächsten Stufe nichts
      steps = q.max > 1;
    const hint = {
      need: `Dafür müssen ${NEED[q.row]} Punkte in diesem Baum stecken`,
      from: `Lerne zuerst: ${TREES[k].find((x) => x.id === q.from)?.name}`,
      points: 'Kein Punkt frei – steige im Level auf',
      max: 'Vollständig gelernt',
    }[why];
    const key = q.move && FEAT_KEYS[TREES[k].filter((x) => x.move).indexOf(q)],
      m = q.move && this.ui.featOf(k, q.move);
    return `<div class="tal-card"><i class="big ${q.move ? 'feat' : ''}">${skillIcon(q.icon)}${q.up ? '<u>+</u>' : ''}</i><h3>${escapeHtml(q.name)}</h3>
        <div class="pips">${'<s class="on"></s>'.repeat(n)}${'<s></s>'.repeat(q.max - n)}</div></div>
      ${m ? `<div class="tal-key"><span class="key">${this.ui.key(key)}</span><span>${m.cost} Ausdauer</span><span>${fmtSec(m.cd)}</span></div>` : ''}
      ${n || !steps ? `<div class="tal-text ${n ? 'now' : ''}">${n && steps ? '<small>Jetzt</small>' : ''}<p>${escapeHtml(nodeText(q, Math.max(1, n)))}</p></div>` : ''}
      ${steps && n < q.max ? `<div class="tal-text"><small>${n ? 'Nächste Stufe' : 'Stufe 1'}</small><p>${escapeHtml(nodeText(q, n + 1))}</p></div>` : ''}
      <span class="grow"></span>
      ${hint ? `<p class="tal-hint ${why === 'max' ? 'good' : ''}">${hint}</p>` : ''}
      ${why === 'max' ? '' : `<button class="primary" data-act="learn" ${why ? 'disabled' : ''}>${n ? 'Verbessern' : 'Lernen'}</button>`}`;
  }

  /** ohne gewählten Knoten: alle Fähigkeiten dieser Waffe mit ihren Tasten */
  barHtml() {
    const h = this.h,
      k = this.tree === 'hero' ? h.gear.weapon.w : this.tree,
      w = WEAPONS[k],
      ui = this.ui,
      feats = TREES[k].filter((q) => q.move);
    const row = (icon, name, desc, key, lock, cls = '') => `<div class="${lock ? 'lock' : ''}"><i class="${cls}">${skillIcon(icon)}</i><div><b>${name}</b> <span class="key">${key}</span>${lock ? ` <em>${lock}</em>` : ''}<small>${desc}</small></div></div>`;
    return `<h3>Deine Fähigkeiten</h3><p class="muted">${LOOK[k][0]}</p><div class="hd-skills tal-bar">
      ${row(`${k}_s`, w.special.name, w.special.desc, 'RMT')}
      ${row(`${k}_k`, w.skill.name, w.skill.desc, ui.key('hook'), h.level < SKILL_LEVEL && `Ab Level ${SKILL_LEVEL}`)}
      ${row(`${k}_u`, w.ult.name, w.ult.desc, ui.key('scan'), h.level < ULT_LEVEL && `Ab Level ${ULT_LEVEL}`)}
      ${feats.map((q, i) => row(q.icon, q.name, q.text, ui.key(FEAT_KEYS[i]), !h.talents?.[k]?.[q.id] && 'Noch nicht erlernt', 'feat')).join('')}
    </div>`;
  }
}
const fmtSec = (s) => `alle ${String(Math.round(s * 10) / 10).replace('.', ',')} s`;
