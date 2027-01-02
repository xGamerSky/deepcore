/**
 * Wegweiser auf der Seite des Spielers: Zeichen am Ziel des verfolgten Auftrags (am Bildrand mit Richtung), im Dungeon eine Spur
 * aus Pfeilen auf dem Boden, dazu die Ziele für Kompass, Karte und Minimap. Die Rechnung steht in Guide.js.
 */
import { MeshBuilder, Vector3, Matrix } from '../core/babylon.js';
import { escapeHtml, fmtDist } from '../core/util.js';
import { Route, goalOf, storyGoal, tracked } from './Guide.js';
import { questTitle } from './Quests.js';

const ARROWS = 8, // Pfeile auf dem Boden
  AHEAD = 9, // so viele Schritte voraus steht das Zeichen auf dem Weg
  BACK = 15 * 60000, // so lange bleibt ein besiegter Dungeon leer (TownHost: DUNGEON_BACK)
  STORY = 'story-next';
const { abs, hypot, min, max, round } = Math;

export class GuideClient {
  constructor(town) {
    this.w = town;
    this.c = town.c;
    this.g = town.g;
    this.goals = []; // [{ id, q, …Ziel }]
    this.next = null; // nächstes Kapitel, solange keines offen ist
    this.now = null; // verfolgtes Ziel
    this.routes = new Map();
    this.way = null;
    this.t = this.time = 0;
    this.el = document.createElement('div');
    this.el.id = 'adv-guide';
    this.el.innerHTML = '<i><em></em></i><b></b><span></span>';
    this.c.layer.append(this.el);
    this.arrows = [];
  }
  get on() {
    return this.g.profile.settings?.guide !== false;
  }
  get pick() {
    return this.g.playerState.track;
  }
  set pick(id) {
    this.g.playerState.track = id;
    this.t = 0;
  }
  /** Auftrag verfolgen; noch einmal derselbe: gar keinen */
  follow(id) {
    this.pick = this.now?.id === id ? 'none' : id;
  }
  /** [N]: der Reihe nach durch alle Aufträge */
  cycle() {
    const l = [...(this.next?.x !== undefined ? [STORY] : []), ...this.w.hero.quests.map((q) => q.id)];
    if (!l.length) return this.g.ui.toast('Du hast gerade keinen Auftrag. Bewohner mit einem ! über dem Kopf brauchen Hilfe.', 'info');
    this.pick = l[(l.indexOf(this.now?.id) + 1) % l.length];
    this.refresh();
    this.g.sound.playFx('click', 0.6);
    if (this.now) this.c.ui.feed(`<em>🧭</em><div><b>${escapeHtml(this.title(this.now))}</b><small>${escapeHtml(this.now.step)}</small></div>`);
  }
  title(o) {
    return o.q ? questTitle(o.q) : o.title;
  }

  context() {
    const { w, g } = this;
    return {
      sites: w.sites, world: g.state.world, hero: w.hero, p: g.player.pos, mobs: this.c.mobs.values(), finds: [...w.finds.values()].filter((o) => o.mesh && o.f).map((o) => o.f),
      escorts: w.escorts.all.values(), raid: w.raid, cleared: g.state.meta.dungeons, hard: w.deep.hard, back: BACK,
    };
  }
  refresh() {
    const h = this.w.hero;
    this.goals = h.quests.map((q) => ({ id: q.id, q, ...goalOf(q, this.context()) }));
    this.next = storyGoal(this.w.sites, h, this.g.player.pos);
    const story = this.next?.x !== undefined ? { id: STORY, ...this.next } : null,
      q = tracked(h, this.pick);
    // ohne eigene Wahl geht die Geschichte vor
    this.now = this.pick === 'none' ? null : story && (this.pick === STORY || (!h.quests.some((o) => o.id === this.pick) && q?.story === undefined)) ? story : this.goals.find((o) => o.id === q?.id) || null;
    this.plan();
  }

  /** Wegenetz des Dungeons, in dem man steht, oder null (auch für die Minimap) */
  route(s) {
    let r = this.routes.get(s.key);
    if (!r) {
      this.routes.set(s.key, (r = new Route(s)));
      if (this.routes.size > 2) this.routes.delete(this.routes.keys().next().value);
    }
    return r;
  }
  /** Fußweg durch den Dungeon; liegt das Ziel draußen, führt er zum Ausgang */
  plan() {
    const p = this.g.player.pos,
      s = this.w.sites.dungeonAt(p.x, p.y, p.z),
      o = this.now;
    this.here = s && p.y < s.y + 2 ? s : null;
    this.way = null;
    if (!this.here || o?.x === undefined) return;
    const same = this.w.sites.dungeonAt(o.x, o.y, o.z) === s && o.y < s.y + 3,
      to = same ? o : s.dungeon.entry,
      r = this.route(s),
      // wer herumläuft (Gegner), verschiebt das Ziel nicht ständig
      near = r.to && hypot(r.to.x - to.x, r.to.z - to.z) < 3 && abs(r.to.y - to.y) < 3;
    if (!near) {
      r.to = { x: to.x, y: to.y, z: to.z };
      r.aim(r.to);
    }
    const w = r.path(p, 60);
    if (w) this.way = { ...w, out: !same };
  }

  update(dt) {
    this.time += dt;
    if ((this.t -= dt) <= 0) {
      this.t = 0.25;
      this.refresh();
    }
    this.draw();
    this.trail();
  }

  /** Zeichen am Ziel oder ein Stück voraus auf dem Weg dorthin */
  draw() {
    const o = this.now,
      g = this.g,
      p = g.player.pos,
      w = this.way,
      far = w && w.left > AHEAD + 2,
      at = o?.x === undefined ? null : far ? { ...w.line[min(AHEAD, w.line.length - 1)], up: 1.1 } : w?.out ? { ...w.line.at(-1), up: 1.1 } : { x: o.x, y: o.y, z: o.z, up: o.icon === '?' || o.icon === '!' ? 2.9 : 1.6 },
      d = at && (w ? w.left : hypot(at.x - p.x, at.z - p.z));
    this.left = o?.x === undefined ? null : round(w && !w.out ? w.left : hypot(o.x - p.x, o.z - p.z));
    const show = !!at && this.on && !this.c.dead && !o.in && d > 2.4 && !g.ui.panelOpen;
    if (show !== this.shown) this.el.style.display = (this.shown = show) ? '' : 'none';
    if (!show) return;
    const cam = g.sceneManager.camera,
      eng = g.engine,
      W = eng.getRenderWidth(),
      H = eng.getRenderHeight(),
      pos = new Vector3(at.x, at.y + at.up, at.z),
      local = Vector3.TransformCoordinates(pos, cam.getViewMatrix()),
      s = Vector3.Project(pos, Matrix.IdentityReadOnly, g.scene.getTransformMatrix(), { x: 0, y: 0, width: W, height: H, toGlobal: (a, b) => ({ x: 0, y: 0, width: a, height: b }) });
    let x = (s.x / W) * innerWidth,
      y = (s.y / H) * innerHeight,
      side = 0;
    const mx = 64;
    if (local.z <= 0.2 || x < mx || x > innerWidth - mx) {
      side = local.x > 0 ? 1 : -1;
      x = side > 0 ? innerWidth - mx : mx;
      y = innerHeight * 0.44;
    }
    y = max(96, min(innerHeight - 190, y));
    this.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    const key = `${o.id}|${o.icon}|${o.n}|${side}|${far}|${w?.out}`;
    if (key !== this.key) {
      this.key = key;
      this.el.style.setProperty('--c', o.c);
      this.el.className = side > 0 ? 'right' : side < 0 ? 'left' : '';
      this.el.querySelector('em').textContent = side || far || w?.out ? '➤' : o.icon;
      this.el.querySelector('i').classList.toggle('on', !side && !!(far || w?.out));
      this.el.querySelector('b').textContent = w?.out ? 'Zum Ausgang' : o.n || '';
    }
    const t = fmtDist(w ? w.left : this.left);
    if (t !== this.text) this.el.lastChild.textContent = this.text = t;
  }

  /** Pfeile auf dem Boden, die in Laufrichtung aufleuchten */
  trail() {
    const l = this.on && !this.c.dead && this.way?.line,
      p = this.g.player.pos;
    for (let i = 0; i < ARROWS; i++) {
      const k = 2 + i * 2,
        a = l && l[k],
        b = l && l[k + 1];
      let m = this.arrows[i];
      if (!a || !b) {
        m?.setEnabled(false);
        continue;
      }
      if (!m) {
        m = this.arrows[i] = MeshBuilder.CreateDisc('guide', { radius: 0.3, tessellation: 3 }, this.g.scene);
        m.isPickable = false;
      }
      m.setEnabled(true);
      m.material = this.w.mat(this.now.c, 0.95, true);
      m.position.set(a.x, a.y + 0.07, a.z);
      // liegt flach, die Spitze zeigt zum nächsten Schritt
      m.rotation.set(Math.PI / 2, Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2, 0);
      const d = hypot(a.x - p.x, a.z - p.z);
      m.visibility = (0.22 + 0.5 * max(0, Math.sin(this.time * 5 - i * 0.8))) * min(1, d / 2) * (1 - i / (ARROWS + 2));
    }
  }

  /** Ziele aller Aufträge für Kompass, Karte und Minimap: [{ x, z, c, icon, n, id, on, r }] */
  marks() {
    const l = this.goals.filter((o) => o.x !== undefined).map((o) => ({ x: o.x, y: o.y, z: o.z, c: o.c, icon: o.icon, n: o.n, id: o.id, r: o.r, on: o === this.now }));
    if (this.next?.x !== undefined) l.push({ ...this.next, id: STORY, on: this.now?.id === STORY });
    return l.sort((a, b) => a.on - b.on);
  }

  dispose() {
    for (const m of this.arrows) m.dispose();
    this.el.remove();
  }
}
