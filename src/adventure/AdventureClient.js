/**
 * Abenteuermodus auf der Seite des Spielers: zeigt Monster, Geschosse und Treffer, nimmt Angriff, Fähigkeit,
 * Ausweichen und Heiltrank entgegen und hält die Waffe in der Hand. Gerechnet wird nur beim Host (AdventureHost.js).
 */
import { MeshBuilder, StandardMaterial, DynamicTexture, Color3, Vector3, Matrix } from '../core/babylon.js';
import { heroTools } from '../progression/ToolRegistry.js';
import { MobView } from './MobView.js';
import { AdventureUI, itemUrl } from './AdventureUI.js';
import { bolt, featBlast, featFx, markOn, smoke } from './FeatFx.js';
import { freePoints } from './Talents.js';
import { TownClient } from './TownClient.js';
import { regionMood } from './Regions.js';
import { GEMS } from './Extras.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { COMBO, DOTS, heroStats, loadHero, itemName, itemArt, RARITIES, DODGE, FOOTWORK, POTION, STAMINA, SKILL_LEVEL, ULT_LEVEL, EPIC, CHILL, toBody, mobName, MATS, toolLevel, wornOf } from './Rules.js';

const BARS = 10, // so viele Lebensbalken über Monstern gleichzeitig
  FX_COLOR = { arrow: '#e8dcc0', bolt: '#c9f04a', spark: '#8fd8ff', wave: '#bfe6ff', knife: '#a8f06a', ball: '#ff8a3d', ice: '#a6e6ff', flame: '#ff9a3a', soul: '#6dffc8', tide: '#58c8ff', thorn: '#f2e6b8', snow: '#f4faff', frost: '#bfeaff', lance: '#ffe9a0' };
const TRAIL = { frost: 1, lance: 1, snow: 1, bolt: 1, spark: 1, ice: 1, flame: 1, soul: 1, tide: 1 };
const BLAST = { fire: ['#ff8a3d', '#ffd23f'], hail: ['#e8dcc0', '#cfe8ff'], meteor: ['#ff5a2a', '#ffc04a'] };

export class AdventureClient {
  constructor(game) {
    this.g = game;
    this.mobs = new Map();
    this.gone = [];
    this.shots = new Map();
    this.party = new Map();
    this.time = 0;
    this.atkAt = -9;
    this.specAt = -99;
    this.skillAt = -99;
    this.ultAt = -99;
    this.featAt = [-99, -99]; // erlernte Fähigkeiten
    this.flying = []; // Druckwellen, Klingenbögen, fallende Meteore
    this.dodgeAt = -9;
    this.hurtAt = -9;
    this.potionAt = -99;
    this.combo = 0;
    this.swing = null;
    this.dead = false;
    this.focus = null; // Monster in der Anzeige oben
    this.numbers = [];
    this.bars = [];
    this.ui = new AdventureUI(this);
    this.layer = document.createElement('div');
    this.layer.id = 'adv-layer';
    document.getElementById('hud').prepend(this.layer);
    this.mats = {};
    this.town = new TownClient(this);
    heroTools.on = true;
    this.refreshHero();
  }

  get pid() {
    return this.g.profile.profileId;
  }
  get hero() {
    return this._hero;
  }
  /** Held aus dem Weltstand (kommt vom Host); Werte und Waffe in der Hand neu bestimmen */
  refreshHero() {
    const H = (this.g.state.heroes ||= {});
    this._hero = H[this.pid] ||= loadHero(null);
    this.stats = heroStats(this._hero);
    const w = this._hero.gear.weapon,
      art = itemArt(w),
      ps = this.g.playerState;
    const old = ps.weapon?.art;
    ps.weapon = { art, r: w.r, kind: w.w, url: itemUrl(w), name: itemName(w), info: `${RARITIES[w.r].name} · Schaden ${this.stats.min}–${this.stats.max}` };
    // nicht mitspeichern: ergibt sich immer aus dem Helden
    Object.defineProperty(ps, 'weapon', { enumerable: false, configurable: true, writable: true, value: ps.weapon });
    if (old !== art) this.g.mining.vmTier = '';
    // Werkzeuge werden mit dem Helden besser
    const tl = toolLevel(this._hero.level);
    if (ps.tools.pickaxe !== tl) {
      const better = tl > ps.tools.pickaxe;
      Object.assign(ps.tools, { shovel: tl, pickaxe: tl, axe: tl });
      if (this.g.running) {
        this.g.sendLoadout();
        if (better) this.g.ui.toast('⛏ Deine Werkzeuge sind besser geworden.', 'good');
      }
    }
    if (this.g.ui.isPanel('hero') || this.g.ui.isPanel('town')) this.g.ui.refresh();
  }

  // ------------------------------------------------------------------ Nachrichten

  handle(msg) {
    const g = this.g;
    switch (msg.t) {
      case 'hero':
        // beim Host ist es schon dasselbe Objekt
        if (!g.net.isHost) g.state.heroes[msg.pid] = msg.h;
        if (msg.pid === this.pid) this.refreshHero();
        else g.remotePlayers.setWorn(msg.id, wornOf(msg.h.gear));
        return true;
      case 'mobs':
        return this.onMobs(msg);
      case 'shot':
        return this.onShot(msg);
      case 'advFx':
        for (const e of msg.l) this.onFx(e);
        return true;
      case 'loot':
        return this.onLoot(msg);
      case 'scrapped': {
        const got = msg.gold ? `${msg.gold} Gold` : Object.entries(msg.mat || {}).filter(([, n]) => n).map(([k, n]) => `${n} ${MATS[k].name}`).join(', ');
        g.ui.toast(`${msg.n} ${msg.n === 1 ? 'Stück' : 'Stücke'} verwertet: ${got}`, 'good');
        this.sfx(msg.gold ? 'coin' : 'clang');
        return true;
      }
      case 'heroQuick':
        // der Host verkürzt eine Abklingzeit oder nimmt eine Fähigkeit ohne Ziel zurück
        if (msg.s) {
          this.specAt -= msg.s;
          this.skillAt -= msg.s;
        } else if (msg.k === 'spec') this.specAt = -99;
        else if (msg.k === 'feat') {
          this.featAt[msg.i] = -99;
          this.stamina = Math.min(STAMINA.max, this.stamina + msg.cost);
          this.ui.float('Kein Gegner im Fadenkreuz', 'warn');
        }
        return true;
      case 'oreMats':
        this.ui.material(msg.mat);
        return true;
      case 'crafted':
        g.ui.toast(`🔨 Hergestellt: ${itemName(msg.item)}`, 'good');
        this.sfx('clang');
        return true;
      case 'gemmed':
        g.ui.toast(msg.item.g ? `💎 ${itemName(msg.item)}: ${GEMS[msg.item.g.k].name} Stufe ${msg.item.g.n}` : '💎 Die Edelsteine sind wieder in deinem Beutel.', 'good');
        this.sfx('clang');
        this.sfx('magic', 0.6);
        return true;
      case 'heroDown':
        this.dead = true;
        this.deadAt = this.time;
        g.input.enabled = false;
        g.ui.closePanel();
        this.ui.showDeath(msg);
        this.sfx('down');
        return true;
      case 'heroUp':
        this.dead = false;
        g.input.enabled = true;
        this.ui.hideDeath();
        if (msg.at) g.player.setPosition({ x: msg.at[0], y: msg.at[1], z: msg.at[2], yaw: msg.at[3], pitch: 0 });
        else if (msg.by) {
          this.ui.banner('Wieder auf den Beinen', `${msg.by} hat dir aufgeholfen`, 'good');
          this.sfx('magic');
        } else g.goHome();
        return true;
    }
    return this.town.handle(msg);
  }

  onMobs(msg) {
    this.town.onRaid(msg.raid || null);
    this.town.escorts.set(msg.esc);
    const seen = new Set();
    for (const m of msg.l) {
      seen.add(m[0]);
      const v = this.mobs.get(m[0]);
      if (v) v.set(m);
      else this.mobs.set(m[0], new MobView(this.g.animals, m));
    }
    for (const [id, v] of this.mobs)
      if (!seen.has(id)) {
        this.mobs.delete(id);
        if (v.dead) this.gone.push(v);
        else v.dispose();
      }
    this.ui.downTime(msg.party.find((p) => p[0] === this.g.net.localId)?.[8] || 0);
    this.party = new Map(msg.party.map((p) => [p[0], { hp: p[1], max: p[2], level: p[3], stamina: p[4], pet: p[5] || null, dots: p[6] ? p[6].split(',') : [], counter: !!p[7], down: p[8] || 0 }]));
    for (const a of this.g.remotePlayers.avatars.values()) a.down = this.party.get(a.id)?.hp <= 0;
    const me = this.party.get(this.g.net.localId);
    if (me) {
      if (!this.g.net.isHost) this.hero.hp = me.hp;
      this.stamina = me.stamina;
      this.chilled = me.dots.includes('chill');
      // nach dem Beitreten mit einem besiegten Helden: gleich wieder aufstehen
      if (me.hp <= 0 && !this.dead) this.handle({ t: 'heroDown', by: '', lost: 0 });
    }
    return true;
  }

  onShot(msg) {
    const arrow = msg.k === 'arrow',
      long = msg.k === 'lance';
    const m = arrow
      ? MeshBuilder.CreateBox('advArrow', { width: 0.035, height: 0.035, depth: 0.75 }, this.g.scene)
      : long || msg.k === 'frost'
        ? MeshBuilder.CreateBox('advLance', { width: long ? 0.08 : 0.05, height: long ? 0.08 : 0.05, depth: long ? 2.4 : 0.8 }, this.g.scene)
      : msg.k === 'wave'
        ? this.crescent(1.5, 1.15, 1.2)
        : msg.k === 'knife'
          ? MeshBuilder.CreateBox('advKnife', { width: 0.12, height: 0.03, depth: 0.55 }, this.g.scene)
          : MeshBuilder.CreateSphere('advBolt', { diameter: msg.k === 'ball' ? 0.5 : 0.2, segments: 6 }, this.g.scene);
    m.material = this.mat(msg.k === 'ball' ? '#fff0b8' : msg.k === 'wave' ? '#e8f6ff' : FX_COLOR[msg.k] || FX_COLOR.bolt, !arrow);
    m.isPickable = false;
    m.position.set(...msg.p);
    const v = new Vector3(...msg.v);
    m.lookAt(m.position.add(v));
    if (msg.k === 'wave') {
      // aufrecht und schräg, flach sähe man sie nur als Strich
      m.rotation.x = -1.1;
      m.rotation.z = 0.5;
      m.visibility = 0.9;
      const g = this.glow('#6fb8ff', 3.4);
      g.parent = m;
    } else if (msg.k !== 'arrow') {
      const g = this.glow(FX_COLOR[msg.k] || FX_COLOR.bolt, { ball: 2.6, knife: 0.7, lance: 2 }[msg.k] || 1);
      g.parent = m;
    }
    this.shots.set(msg.id, { m, v, left: msg.d, k: msg.k, t: 0 });
    if (msg.k !== 'wave' && msg.k !== 'knife') this.sfx(arrow ? 'bow' : 'magic', this.near(msg.p[0], msg.p[2]) * 0.7);
    return true;
  }

  /** weich leuchtender Fleck, der immer zur Kamera zeigt */
  glow(color, size) {
    const key = 'glow' + color;
    if (!this.mats[key]) {
      if (!this.soft) {
        const t = (this.soft = new DynamicTexture('advSoft', 64, this.g.scene, false)),
          c = t.getContext(),
          r = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        for (const [at, a] of [[0, 1], [0.25, 0.8], [0.55, 0.28], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`);
        c.clearRect(0, 0, 64, 64);
        c.fillStyle = r;
        c.fillRect(0, 0, 64, 64);
        t.hasAlpha = true;
        t.update();
      }
      const m = (this.mats[key] = new StandardMaterial('adv_' + key, this.g.scene));
      m.diffuseColor = m.specularColor = Color3.Black();
      m.emissiveColor = Color3.FromHexString(color);
      m.opacityTexture = this.soft;
      m.disableLighting = true;
      m.backFaceCulling = false;
      m.alphaMode = 1; // Licht addiert sich
      m.fogEnabled = false;
    }
    const p = MeshBuilder.CreatePlane('advGlow', { size }, this.g.scene);
    p.billboardMode = 7;
    p.material = this.mats[key];
    p.isPickable = false;
    return p;
  }
  /** Leuchten, das an einer Stelle aufblitzt und vergeht */
  flare(x, y, z, color, size, life = 0.3, grow = 0.6) {
    const m = this.glow(color, size);
    this.fly(m, null, life, (q, f) => {
      q.position.set(x, y, z);
      q.scaling.setAll(1 + f * grow);
      q.visibility = (1 - f) ** 1.5;
    });
  }
  /** Ring, der sich am Boden ausbreitet */
  ring(x, y, z, r, color, life = 0.5) {
    this.fly(MeshBuilder.CreateTorus('advRing', { diameter: 2, thickness: 0.14, tessellation: 40 }, this.g.scene), color, life, (m, f) => {
      const k = r * (1 - (1 - f) ** 2);
      m.position.set(x, y + 0.2, z);
      m.scaling.set(Math.max(0.01, k), 1 + f * 4, Math.max(0.01, k));
      m.visibility = 0.9 * (1 - f);
    });
  }
  /** flacher Klingenbogen, Öffnung nach hinten */
  crescent(r, arc = 1.15, back = 0) {
    const a = [],
      b = [];
    for (let i = 0; i <= 16; i++) {
      const f = i / 16,
        w = (f - 0.5) * 2 * arc,
        d = Math.sin(f * Math.PI) * 0.34 * r;
      a.push(new Vector3(Math.sin(w) * r, 0, Math.cos(w) * r - back));
      b.push(new Vector3(Math.sin(w) * (r - d), 0, Math.cos(w) * (r - d) - back));
    }
    return MeshBuilder.CreateRibbon('advArc', { pathArray: [a, b], sideOrientation: 2 }, this.g.scene);
  }
  /** Figur, die sich kurz bewegt und dann verschwindet; run(m, Fortschritt 0–1) */
  fly(m, color, life, run) {
    if (color) m.material = this.mat(color, true);
    m.isPickable = false;
    run(m, 0);
    this.flying.push({ m, t: 0, life, run });
  }
  /** Ein Effekt darf beim Bewegen neue auslösen (Glutspur des Meteors): Sie kommen in die neue Liste, sonst blieben sie für immer stehen */
  moveFlying(dt) {
    const now = this.flying;
    this.flying = [];
    for (const q of now) {
      q.t += dt;
      if (q.t >= q.life) q.m.dispose();
      else {
        this.flying.push(q);
        q.run(q.m, q.t / q.life);
      }
    }
  }
  /** Klingenbogen, der einmal um einen Spieler fegt */
  sweep(p, r, color, life = 0.28, from = 0) {
    this.fly(this.crescent(r, 1.3), color, life, (m, f) => {
      m.position.set(p.x, p.y + 0.75, p.z);
      m.rotation.y = from + f * 6.283;
      m.rotation.x = 0.12;
      m.visibility = 0.75 * (1 - f * f);
    });
  }
  /** Funken um einen Spieler herum; die eigenen im Kreis mit Abstand, sonst verdecken sie die Sicht */
  aura(p, color, n) {
    if (p !== this.g.player.pos) return this.g.effects.burst(p.x, p.y + 1, p.z, color, n, 1.5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283;
      this.g.effects.burst(p.x + Math.sin(a) * 3, p.y + 0.2, p.z + Math.cos(a) * 3, color, 1, 0.5);
    }
  }
  blast(x, y, z, r, kind) {
    if (featBlast(this, x, y, z, r, kind)) return;
    const [c1, c2] = BLAST[kind] || BLAST.fire,
      small = kind === 'hail';
    if (!small) {
      this.flare(x, y + 0.5, z, c1, r * 3.4, 0.45, 0.5);
      this.flare(x, y + 0.5, z, '#fff2c8', r * 1.9, 0.28, 0.4);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + Math.random();
        this.flare(x + Math.sin(a) * r * 0.6, y + 0.6 + Math.random(), z + Math.cos(a) * r * 0.6, i & 1 ? c1 : c2, r * 0.9, 0.4 + Math.random() * 0.4, 0.8);
      }
      this.ring(x, y - 0.3, z, r, c2, 0.45);
    }
    for (let i = 0; i < (small ? 6 : 14); i++) {
      const a = Math.random() * 6.283,
        q = Math.sqrt(Math.random()) * r;
      this.g.effects.burst(x + Math.sin(a) * q, y + 0.2, z + Math.cos(a) * q, i & 1 ? c1 : c2, small ? 1 : 3, 0.4);
    }
    if (small)
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * 6.283,
          q = Math.sqrt(Math.random()) * r,
          h = 7 + Math.random() * 3;
        this.fly(MeshBuilder.CreateBox('advRain', { width: 0.04, height: 0.8, depth: 0.04 }, this.g.scene), c1, 0.16 + Math.random() * 0.1, (m, f) => m.position.set(x + Math.sin(a) * q, y + h * (1 - f), z + Math.cos(a) * q));
      }
    const near = this.near(x, z);
    this.sfx(small ? 'bow' : 'boom', near * (small ? 0.6 : 1));
    if (!small) this.kick = Math.max(this.kick || 0, near * (kind === 'meteor' ? 0.09 : 0.04));
  }

  mat(hex, glow) {
    const key = hex + glow;
    if (!this.mats[key]) {
      const m = (this.mats[key] = new StandardMaterial('adv_' + key, this.g.scene));
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = Color3.Black();
      if (glow) {
        m.emissiveColor = m.diffuseColor;
        m.disableLighting = true;
      }
    }
    return this.mats[key];
  }

  /** Lautstärke nach Entfernung (0–1) */
  near(x, z) {
    const p = this.g.player.pos;
    return Math.max(0, 1 - Math.hypot(x - p.x, z - p.z) / 30);
  }
  /** Stelle eines Spielers (auch die eigene) */
  spotOf(id) {
    if (id === this.g.net.localId) return this.g.player.pos;
    const a = this.g.remotePlayers.avatars?.get(id);
    return a?.root?.position || null;
  }

  /** Begleiter eines Spielers (id oder 'me'): nur, was er sich verdient hat */
  petOf(id) {
    return id === 'me' ? this.hero.pet : this.party.get(id)?.pet || null;
  }

  onFx(e) {
    if (this.town.onFx(e)) return;
    const g = this.g,
      me = g.net.localId,
      fx = g.effects;
    switch (e[0]) {
      case 'hit': {
        const m = this.mobs.get(e[1]);
        if (!m) return;
        m.flash = 1;
        const mine = e[4] === me;
        this.number(m.x, this.above(m, 0.9), m.z, e[2], (e[3] ? 'crit' : mine ? 'mine' : 'mate') + (e[5] ? ' open' : ''));
        fx.burst(m.x, Math.min(this.above(m, 0.6), m.y + 2), m.z, { slime: '#a4d62e', golem: '#9a9c9e', phantom: '#9a6cff', spider: '#4a4038' }[m.k] || '#b8483a', e[3] ? 9 : 5, 0.4);
        this.sfx(e[3] ? 'crit' : 'hit', this.near(m.x, m.z));
        if (mine) {
          this.focus = { id: m.id, t: 5 };
          this.kick = Math.max(this.kick || 0, e[3] ? 0.02 : 0.009);
        } else g.remotePlayers.avatars.get(e[4])?.strike();
        return;
      }
      case 'die': {
        const m = this.mobs.get(e[1]);
        if (!m) return;
        m.die();
        m.hp = 0;
        fx.burst(m.x, m.y + m.height * 0.5, m.z, '#d8d2c4', 14, 0.9);
        this.sfx('die', this.near(m.x, m.z));
        return;
      }
      case 'hurt': {
        if (e[1] === me) {
          this.ui.hurt(e[3], e[4]);
          this.hurtAt = this.time;
          this.kick = 0.045;
          // im Kampf keine Rückkehr zum Startpunkt
          if (g.recallT >= 0) {
            g.recallT = -1;
            g.ui.toast('Rückkehr abgebrochen – du wurdest getroffen.', 'warn');
          }
          this.sfx('ouch');
          const p = g.player.pos;
          this.number(p.x, p.y + 1.3, p.z, e[2], 'own');
        } else {
          const p = this.spotOf(e[1]);
          if (p) fx.burst(p.x, p.y + 1, p.z, '#b8483a', 5, 0.4);
        }
        return;
      }
      case 'counter':
        if (e[1] === me) {
          this.ui.float('Konter! Dein nächster Schlag trifft kritisch', 'counter');
          this.sfx('counter');
        }
        return;
      case 'dot':
        if (e[1] === me) {
          const p = g.player.pos;
          this.number(p.x, p.y + 1.3, p.z, e[2], e[3]);
        }
        return;
      case 'mdot': {
        const m = this.mobs.get(e[1]);
        if (!m) return;
        this.number(m.x, this.above(m, 0.9), m.z, e[2], e[3]);
        if (DOTS[e[3]]) fx.burst(m.x, m.y + m.height * 0.5, m.z, DOTS[e[3]].color, 3, 0.5);
        return;
      }
      case 'cold': {
        const m = this.mobs.get(e[1]);
        if (m) fx.burst(m.x, m.y + m.height * 0.4, m.z, GEMS.ice.color, 12, 0.7);
        return;
      }
      case 'break': {
        const m = this.mobs.get(e[1]);
        this.town.unwarn(e[1]);
        if (!m) return;
        m.poise = -1;
        this.number(m.x, this.above(m, 1) + 0.5, m.z, 'Taumelt!', 'broke');
        fx.burst(m.x, m.y + m.height * 0.7, m.z, '#ffe27a', 22, 1.2);
        const near = this.near(m.x, m.z);
        this.sfx('break', near);
        this.kick = Math.max(this.kick || 0, near * 0.05);
        return;
      }
      case 'area': {
        const [, x, y, z, r, t, kind] = e;
        this.town.warn(x, y, z, r, t, 0, kind === 'meteor' ? '#ff9a3a' : '#5ab8ff');
        if (kind === 'meteor') {
          const halo = this.glow('#ff7a2a', 8);
          let puff = 0;
          const m = MeshBuilder.CreateSphere('advMeteor', { diameter: 2.2, segments: 3 }, g.scene);
          halo.parent = m;
          this.fly(m, '#ffd27a', t, (q, f) => {
            const k = 1 - f;
            q.position.set(x + k * 14, y + 1 + k * 34, z + k * 9);
            if (f > puff) {
              puff = f + 0.03;
              this.flare(q.position.x, q.position.y, q.position.z, f % 0.06 < 0.03 ? '#d8431a' : '#b8601a', 3.4, 0.45, -0.6);
            }
          });
        }
        return;
      }
      case 'blast':
        return this.blast(...e.slice(1));
      case 'feat': {
        const p = this.spotOf(e[1]);
        if (p) featFx(this, p, e[2]);
        if (e[1] !== me) g.remotePlayers.avatars.get(e[1])?.strike();
        return;
      }
      case 'smoke':
        return smoke(this, ...e.slice(1));
      case 'mark':
        return markOn(this, e[1], e[2]);
      case 'bolt':
        return bolt(this, e.slice(1, 4), e.slice(4, 7), e[7]);
      case 'block': {
        const p = this.spotOf(e[1]);
        if (!p) return;
        if (e[1] === me) {
          this.ui.float('Abgewehrt', 'counter');
          this.kick = Math.max(this.kick || 0, 0.02);
        }
        this.sweep(p, 1.9, '#e6f5ff', 0.2, Math.random() * 6.283);
        this.sfx('clang', this.near(p.x, p.z));
        return;
      }
      case 'will': {
        const p = this.spotOf(e[1]);
        if (!p) return;
        this.aura(p, '#ffe27a', 30);
        this.ring(p.x, p.y, p.z, 4, '#ffe27a', 0.7);
        this.sfx('magic', this.near(p.x, p.z));
        if (e[1] === me) this.ui.banner('Letzter Wille', 'Du stehst noch! Bring dich in Sicherheit.', 'warn');
        return;
      }
      case 'skill':
      case 'ult': {
        const p = this.spotOf(e[1]);
        if (!p) return;
        const ult = e[0] === 'ult',
          near = this.near(p.x, p.z);
        if (ult) {
          this.aura(p, '#ff6a3a', 24);
          this.sfx('ult', near);
        }
        if (e[2] === 'heavy') {
          const c = ult ? '#ffb04a' : '#ffc27a',
            r = ult ? 8.5 : 6;
          this.ring(p.x, p.y, p.z, r, c, ult ? 0.55 : 0.7);
          if (ult) this.ring(p.x, p.y, p.z, r * 0.65, '#fff0c8', 0.4);
          this.sfx(ult ? 'boom' : 'roar', near);
          if (ult) {
            this.kick = Math.max(this.kick || 0, near * 0.09);
            for (let i = 9; i < 26; i++) fx.burst(p.x + Math.sin(i) * (i / 3), p.y + 0.3, p.z + Math.cos(i) * (i / 3), i & 1 ? '#c9a878' : '#8a7a68', 2, 0.6);
          }
        } else if (e[2] === 'dagger' && ult) this.aura(p, '#b58cff', 30);
        else if (!ult) this.sfx(e[2] === 'staff' ? 'magic' : 'swish', near);
        return;
      }
      case 'storm': {
        const p = this.spotOf(e[1]);
        if (!p) return;
        const from = Math.random() * 6.283;
        this.sweep(p, 3.9, '#d8f0ff', 0.32, from);
        this.sweep(p, 3.2, '#8fc8ff', 0.32, from + 3.14);
        this.sfx('swish', this.near(p.x, p.z));
        return;
      }
      case 'head':
        if (e[1] === me) this.ui.float('Kopftreffer', 'counter');
        return;
      case 'cast': {
        const m = this.mobs.get(e[1]);
        if (m) this.sfx('roar', this.near(m.x, m.z));
        return;
      }
      case 'miss':
        if (e[1] === me) this.ui.float('Ausgewichen', 'dodge');
        return;
      case 'heal': {
        const p = this.spotOf(e[1]);
        if (!p) return;
        this.aura(p, '#6dffb0', 14);
        if (e[1] === me && e[2]) this.ui.float(`+${e[2]}`, 'heal');
        this.sfx('heal', this.near(p.x, p.z));
        return;
      }
      case 'lv': {
        const p = this.spotOf(e[1]);
        if (p) this.aura(p, '#ffe27a', 36);
        if (e[1] !== me) return;
        this.ui.levelUp(e[2]);
        // der Region entwachsen: einmal je Region auf die Karte hinweisen
        if (this.region && regionMood(this.region, e[2]) === 'easy' && this.grown !== this.region) {
          this.grown = this.region;
          g.ui.toast('Die Gegner dieser Region sind dir nicht mehr gewachsen. Auf der Karte stehen die Level der Nachbarregionen.', 'good', 7000);
        }
        g.sound.play('fanfare');
        return;
      }
      case 'spec': {
        const p = this.spotOf(e[1]);
        if (!p) return;
        const c = { sword: '#cfe8ff', heavy: '#c9a878', dagger: '#b58cff', bow: '#e8dcc0', staff: '#8dffd0' }[e[2]];
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * 6.283,
            r = e[2] === 'heavy' ? 2.6 : 1.8;
          if (e[2] !== 'bow' && e[2] !== 'dagger') fx.burst(p.x + Math.sin(a) * r, p.y + 0.4, p.z + Math.cos(a) * r, c, 2, 0.4);
        }
        if (e[2] === 'sword') this.sweep(p, 3.6, '#dff1ff', 0.32);
        if (e[1] !== me) this.sfx('swish', this.near(p.x, p.z));
        return;
      }
      case 'see': {
        const m = this.mobs.get(e[1]);
        if (m) this.number(m.x, this.above(m, 1) + 0.35, m.z, '!', 'see');
        return;
      }
      case 'end': {
        const s = this.shots.get(e[1]);
        if (!s) return;
        fx.burst(s.m.position.x, s.m.position.y, s.m.position.z, FX_COLOR[s.k] || FX_COLOR.bolt, 6, 0.2);
        s.m.dispose();
        this.shots.delete(e[1]);
      }
    }
  }

  onLoot(msg) {
    const g = this.g;
    this.number(msg.x, msg.y + 0.5, msg.z, `+${msg.xp} EP`, 'xp');
    this.ui.loot(msg);
    g.effects.burst(msg.x, msg.y, msg.z, '#ffcf5a', 6, 0.4);
    if (msg.item && msg.item.r >= EPIC) g.sound.play('fanfare');
    else this.sfx('coin', 0.7);
    return true;
  }

  // ------------------------------------------------------------------ Eingabe

  get weaponInHand() {
    return this.g.playerState.activeItem === 'weapon';
  }
  aim() {
    const p = this.g.player;
    return { yaw: +p.yaw.toFixed(4), pitch: +p.pitch.toFixed(4) };
  }
  /** Rest der Abklingzeit von 0 (bereit) bis 1 */
  cool(at, cd) {
    return Math.max(0, Math.min(1, 1 - (this.time - at) / cd));
  }

  attack() {
    if (this.time - this.atkAt < this.stats.every || this.time < (this.stormTo || 0)) return;
    // Schlagfolge wie beim Host: nur im Takt zählt sie weiter
    this.combo = this.time - this.atkAt < this.stats.every * COMBO.window ? (this.combo % COMBO.n) + 1 : 1;
    this.atkAt = this.time;
    const end = this.combo === COMBO.n && this.hero.gear.weapon.w === 'sword';
    this.swing = { t: 0, len: Math.min(0.42, this.stats.every * 0.85), kind: this.hero.gear.weapon.w, side: this.combo % 2 ? 1 : -1, special: end };
    this.g.net.sendToHost({ t: 'hAttack', ...this.aim() });
    if (!this.stats.weapon.shot) this.sfx('swish', this.stats.weapon.dmg > 2 || end ? 1 : 0.7);
  }
  special() {
    const sp = this.stats.weapon.special;
    if (this.time - this.specAt < sp.cd) return;
    if ((this.stamina ?? STAMINA.max) < sp.cost) return this.ui.float('Zu wenig Ausdauer', 'warn');
    this.specAt = this.time;
    this.swing = { t: 0, len: 0.55, kind: this.hero.gear.weapon.w, side: 1, special: true };
    this.g.net.sendToHost({ t: 'hSpecial', ...this.aim() });
    if (sp.dash) {
      const p = this.g.player;
      p.dash = { x: Math.sin(p.yaw) * 22, z: Math.cos(p.yaw) * 22, t: sp.dash / 22 };
    }
    this.sfx(sp.stun ? 'slam' : 'swish', 1);
  }
  /** Zweite Fähigkeit der Waffe */
  skill() {
    if (this.dead || !this.weaponInHand) return;
    const w = this.stats.weapon,
      sk = w.skill;
    if (this.hero.level < SKILL_LEVEL) return this.ui.float(`Ab Level ${SKILL_LEVEL}`, 'warn');
    if (this.time - this.skillAt < sk.cd) return;
    if ((this.stamina ?? STAMINA.max) < sk.cost) return this.ui.float('Zu wenig Ausdauer', 'warn');
    this.skillAt = this.time;
    this.stamina -= sk.cost;
    this.swing = { t: 0, len: 0.45, kind: this.hero.gear.weapon.w, side: -1, special: true };
    this.g.net.sendToHost({ t: 'hSkill', ...this.aim() });
  }
  /** Erlernte Fähigkeit aus dem Fähigkeitenbaum; i: erste oder zweite der Waffe */
  feat(i) {
    if (this.dead || !this.weaponInHand) return;
    const q = this.stats.moves[i];
    if (!q) return this.ui.float(freePoints(this.hero) ? 'Lerne sie zuerst im Fähigkeitenbaum' : 'Noch nicht erlernt', 'warn');
    if (this.time - this.featAt[i] < q.cd) return;
    if ((this.stamina ?? STAMINA.max) < q.cost) return this.ui.float('Zu wenig Ausdauer', 'warn');
    this.featAt[i] = this.time;
    this.stamina -= q.cost;
    this.swing = { t: 0, len: 0.5, kind: this.hero.gear.weapon.w, side: i ? 1 : -1, special: true };
    this.g.net.sendToHost({ t: 'hFeat', i, ...this.aim() });
    const p = this.g.player,
      go = (len, time) => (p.dash = { x: (Math.sin(p.yaw) * len) / time, z: (Math.cos(p.yaw) * len) / time, t: time });
    if (q.key === 'dash') go(q.len, 0.4);
    else if (q.key === 'leap') {
      // bis kurz vor den nächsten Gegner, sonst acht Meter weit
      go(Math.max(1, Math.min(8, this.ahead(9) - 1.4)), q.wait);
      p.vel.y = 6.6;
      p.onGround = false;
    } else if (q.key === 'vault') {
      go(-5.5, 0.34);
      p.vel.y = 5;
      p.onGround = false;
    }
  }
  /** Abstand bis zum nächsten Gegner geradeaus, höchstens max */
  ahead(max) {
    const p = this.g.player,
      s = Math.sin(p.yaw),
      c = Math.cos(p.yaw);
    for (const m of this.mobs.values()) {
      const dx = m.x - p.pos.x,
        dz = m.z - p.pos.z,
        far = dx * s + dz * c - m.body.r;
      if (!m.dead && far > 0 && Math.abs(dx * c - dz * s) < m.body.r + 0.8 && Math.abs(m.y - p.pos.y) < 4) max = Math.min(max, far);
    }
    return max;
  }
  /** Ausdauer für eine Rolle, mit „Abrollen“ weniger */
  get rollCost() {
    return DODGE.cost - (this.stats.tal.roll || 0);
  }
  /** Meisterschlag: lädt lange */
  ult() {
    if (this.dead || !this.weaponInHand) return;
    const u = this.stats.weapon.ult;
    if (this.hero.level < ULT_LEVEL) return this.ui.float(`Ab Level ${ULT_LEVEL}`, 'warn');
    if (this.time - this.ultAt < u.cd) return;
    this.ultAt = this.time;
    if (u.storm) this.stormTo = this.time + u.storm.n * u.storm.every;
    this.swing = { t: 0, len: 0.6, kind: this.hero.gear.weapon.w, side: 1, special: true };
    this.g.net.sendToHost({ t: 'hUlt', ...this.aim() });
    this.kick = Math.max(this.kick || 0, 0.03);
  }
  dodge() {
    if (this.dead || this.g.player.seatPos || this.time - this.dodgeAt < DODGE.cd) return;
    if ((this.stamina ?? STAMINA.max) < this.rollCost) return this.ui.float('Zu wenig Ausdauer', 'warn');
    this.dodgeAt = this.time;
    this.stamina -= this.rollCost;
    const p = this.g.player,
      [mx, my] = this.g.input.moveAxes();
    // ohne Richtung: einen Schritt zurück
    const fx = mx || my ? mx : 0,
      fz = mx || my ? my : -1;
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw);
    p.dash = { x: (s * fz + c * fx) * 13, z: (c * fz - s * fx) * 13, t: 0.24 };
    this.lean = fx || -0.6;
    this.g.net.sendToHost({ t: 'hDodge' });
    this.sfx('dash');
  }
  potion() {
    if (this.dead || this.time - this.potionAt < POTION.cd) return;
    if (!this.hero.potions) return this.ui.float('Keine Heiltränke', 'warn');
    if (this.hero.hp >= this.stats.maxHp) return this.ui.float('Du bist gesund', 'heal');
    this.potionAt = this.time;
    this.g.net.sendToHost({ t: 'hPotion' });
  }
  respawn() {
    if (this.dead && this.time - this.deadAt > 1.5) this.g.net.sendToHost({ t: 'hRespawn' });
  }

  // ------------------------------------------------------------------ Bild

  update(dt, input, free) {
    this.time += dt;
    const p = this.g.player.pos;
    this.g.state.world.gen.sites.roads.prepare(p.x, p.z);
    if (free && !this.dead && this.weaponInHand) {
      if (input.mouse.left) this.attack();
      if (input.mouse.rightPressed) this.special();
    } else if (this.dead && input.mouse.leftPressed) this.respawn();
    if (this.time - this.dodgeAt > DODGE.rest) this.stamina = Math.min(STAMINA.max, (this.stamina ?? STAMINA.max) + STAMINA.regen * this.stats.stam * dt);
    // beim Mitspieler läuft die Zeit des Essens hier mit, bis der Host sie berichtigt
    if (!this.g.net.isHost && this.hero.hp > 0) for (const q of [this.hero.meal, this.hero.bless, this.hero.rest]) if (q) q.left = Math.max(0, q.left - dt);
    for (const v of this.mobs.values()) v.update(dt);
    this.footwork();
    this.shove(dt);
    this.gone = this.gone.filter((v) => {
      if (v.update(dt)) return true;
      v.dispose();
      return false;
    });
    for (const [id, s] of this.shots) {
      s.t += dt;
      s.m.position.addInPlaceFromFloats(s.v.x * dt, s.v.y * dt, s.v.z * dt);
      if (s.k === 'ball' && (s.puff = (s.puff || 0) - dt) <= 0) {
        s.puff = 0.03;
        this.flare(s.m.position.x, s.m.position.y, s.m.position.z, '#ff6a2a', 1.3, 0.35, -0.6);
      } else if (TRAIL[s.k] && s.t > 0.15 && Math.random() < dt * 25) this.g.effects.burst(s.m.position.x, s.m.position.y, s.m.position.z, FX_COLOR[s.k], 1, 0.1);
      if (s.t > s.left + 0.3) {
        s.m.dispose();
        this.shots.delete(id);
      }
    }
    this.moveFlying(dt);
    // Klingensturm: das Schwert fegt ohne Pause hin und her
    if (this.time < (this.stormTo || 0) && !this.swing) this.swing = { t: 0, len: 0.3, kind: 'sword', side: (this.turn = -(this.turn || 1)), special: true };
    this.moveHand(dt);
    // Kamera: kurzer Ruck bei Treffern, Neigung beim Ausweichen
    const cam = this.g.sceneManager.camera;
    this.kick = Math.max(0, (this.kick || 0) - dt * 0.18);
    this.lean = (this.lean || 0) * Math.max(0, 1 - dt * 7);
    cam.rotation.z = -this.lean * 0.09 + (this.kick ? (Math.random() - 0.5) * this.kick : 0);
    if (this.kick) cam.rotation.x += (Math.random() - 0.5) * this.kick;
    this.lookForRegion(dt);
    const at = this.project(dt);
    this.town.update(dt, at);
    this.ui.update(dt);
  }

  /** Ort für die Musik: boss (Endgegner wach, Überfall), dungeon, town oder wild */
  get place() {
    const p = this.g.player.pos,
      raid = this.town.raid;
    let boss = raid?.st === 'fight';
    if (!boss && !this.dead) for (const m of this.mobs.values()) if (m.e === 2 && !m.dead && (m.hp < 100 || (m.s !== 'idle' && m.s !== 'walk')) && Math.hypot(m.x - p.x, m.z - p.z) < 32 && Math.abs(m.y - p.y) < 14) boss = true;
    // kurze Pausen im Kampf ändern nichts
    if (boss) this.bossAt = this.time;
    if (boss || this.time - (this.bossAt ?? -99) < 4) return 'boss';
    const S = this.town.sites;
    return S.dungeonAt(p.x, p.y, p.z) ? 'dungeon' : S.town(p.x, p.z) ? 'town' : 'wild';
  }

  /** Neue Region betreten: Name und Level der Gegner einmal groß zeigen */
  lookForRegion(dt) {
    const p = this.g.player.pos,
      R = this.g.state.world.gen.sites.regions.at(p.x, p.z);
    this.region ??= R;
    // an der Grenze nicht hin und her melden, und nicht unten im Dungeon: Der reicht unter mehreren Regionen durch
    this.regionT = R === this.region || this.g.sceneManager.mood ? 0 : (this.regionT || 0) + dt;
    if (this.regionT < 1.2) return;
    this.region = R;
    const mood = regionMood(R, this.hero.level);
    this.ui.banner(R.name, `Gegner: Level ${R.lo} bis ${R.hi}`, mood === 'hard' ? 'warn' : '');
    if (mood === 'hard') this.sfx('horn');
  }

  /** Waffe in der Hand schwingen, stechen, spannen */
  moveHand(dt) {
    const vm = this.g.mining.vm;
    if (!this.weaponInHand) {
      if (this.posed) {
        vm.rotation.set(0, 0, 0);
        vm.position.set(0.38, -0.36, 0.62);
        this.posed = false;
      }
      return;
    }
    this.posed = true;
    const p = this.g.player,
      walk = Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 5),
      bob = Math.sin(this.time * 9) * 0.012 * walk;
    let x = 0.4,
      y = -0.36 + bob,
      z = 0.62,
      rx = 0,
      ry = 0,
      rz = 0;
    const s = this.swing;
    if (s) {
      s.t += dt;
      const f = s.t / s.len;
      if (f >= 1) this.swing = null;
      else {
        // Schlag: kurz ausholen, schnell durchziehen, weich zurück
        const cut = f < 0.18 ? -f / 0.18 : f < 0.5 ? -1 + ((f - 0.18) / 0.32) * 2 : 1,
          k = f < 0.5 ? 1 : 1 - (f - 0.5) / 0.5;
        if (s.kind === 'sword') {
          ry = -cut * 1.15 * s.side * k;
          rz = 0.75 * s.side * k;
          rx = (s.special ? 0.7 : 0.45) * k;
          x -= cut * 0.28 * s.side * k + 0.12 * k;
          y += 0.1 * k;
        } else if (s.kind === 'heavy') {
          rx = (cut < 0 ? cut * 0.9 : cut * 1.25) * k;
          y += (cut < 0 ? 0.2 : -0.05) * k;
          z += (cut > 0 ? 0.15 : -0.08) * k;
          x -= 0.18 * k;
        } else if (s.kind === 'dagger') {
          z += (cut > 0 ? 0.38 : -0.12) * k;
          rx = 0.45 * k;
          x -= 0.2 * k;
          ry = -0.35 * s.side * k;
        } else if (s.kind === 'bow') {
          z -= (1 - f) * 0.14;
          rx = -(1 - f) * 0.08;
        } else {
          z += Math.sin(f * Math.PI) * 0.2;
          rx = Math.sin(f * Math.PI) * 0.5;
          y += Math.sin(f * Math.PI) * 0.08;
        }
      }
    }
    vm.position.set(x, y, z);
    vm.rotation.set(rx, ry, rz);
  }

  // ------------------------------------------------------------------ Zahlen und Balken über den Köpfen

  number(x, y, z, text, cls) {
    if (this.numbers.length > 40) this.numbers.shift().el.remove();
    const el = document.createElement('div');
    el.className = 'adv-num ' + cls;
    el.textContent = text;
    this.layer.append(el);
    this.numbers.push({ el, x: x + (Math.random() - 0.5) * 0.5, y, z: z + (Math.random() - 0.5) * 0.5, t: 0, life: cls === 'see' ? 0.8 : 0.95 });
  }

  /** Höhe für Zahlen und Namen über einem Monster: dicht vor einem Riesen so tief, dass sie im Bild bleiben */
  above(m, k) {
    const c = this.g.sceneManager.camera.position,
      d = Math.hypot(m.x - c.x, m.z - c.z);
    return Math.min(m.y + (k < 1 ? m.height * k : m.body.top), Math.max(m.y + 1.5, c.y + 0.25 + d * 0.3));
  }
  /** Beinarbeit im Kampf: kurz nach dem eigenen Schlag und rückwärts ist man langsamer */
  footwork() {
    const pl = this.g.player,
      busy = this.time - this.atkAt < FOOTWORK.time;
    pl.slow = (1 + (this.stats.tal.run || 0) / 100) * (this.chilled ? CHILL : 1) * (busy ? this.stats.weapon.step || FOOTWORK.swing : 1);
    pl.back = this.time - Math.max(this.atkAt, this.hurtAt) < FOOTWORK.calm ? FOOTWORK.back : 1;
    pl.steady = busy;
  }
  /** Durch Monster kann man nicht hindurchlaufen: Wer in einem steht, wird sanft hinausgeschoben (nie in eine Wand) */
  shove(dt) {
    const pl = this.g.player,
      p = pl.pos;
    if (this.dead || pl.seatPos || pl.dash || this.time - this.dodgeAt < DODGE.safe) return;
    for (const m of this.mobs.values()) {
      if (m.dead || p.y > m.y + m.body.h || p.y + 1.7 < m.y) continue;
      const n = toBody(m, m.body, p.x, p.z),
        deep = m.body.r + 0.25 - n.d;
      if (deep <= 0) continue;
      const k = Math.min(deep, 9 * dt) / (n.d || 1),
        x = p.x - (n.d ? n.dx : 0.7) * k,
        z = p.z - (n.d ? n.dz : 0.7) * k;
      if (!pl.collides(x, p.y, p.z)) p.x = x;
      if (!pl.collides(p.x, p.y, z)) p.z = z;
    }
  }

  /** Sieht man das Monster, oder steht es hinter einer Wand? Je Monster höchstens viermal in der Sekunde geprüft */
  visible(m, c, d) {
    if (this.time < (m.lookAt || 0)) return m.inSight;
    m.lookAt = this.time + 0.2 + Math.random() * 0.1;
    const y = m.y + Math.min(2.4, m.height * 0.8) - c.y;
    return (m.inSight = d < 1.5 || !raycastVoxel(this.g.state.world, c.x, c.y, c.z, (m.x - c.x) / d, y / d, (m.z - c.z) / d, d - 0.8, { pastPlants: true }));
  }

  project(dt) {
    const g = this.g,
      eng = g.engine,
      w = eng.getRenderWidth(),
      h = eng.getRenderHeight(),
      cam = g.sceneManager.camera,
      view = cam.getViewMatrix(),
      mat = g.scene.getTransformMatrix(),
      vp = { x: 0, y: 0, width: w, height: h, toGlobal: (a, b) => ({ x: 0, y: 0, width: a, height: b }) };
    const at = (x, y, z) => {
      const pos = new Vector3(x, y, z);
      if (Vector3.TransformCoordinates(pos, view).z < 0.3) return null;
      const s = Vector3.Project(pos, Matrix.IdentityReadOnly, mat, vp);
      return [(s.x / w) * innerWidth, (s.y / h) * innerHeight];
    };
    this.numbers = this.numbers.filter((n) => {
      n.t += dt;
      const f = n.t / n.life;
      if (f >= 1) {
        n.el.remove();
        return false;
      }
      const s = at(n.x, n.y + f * 0.9, n.z);
      n.el.style.opacity = s ? Math.min(1, (1 - f) * 2.2) : 0;
      if (s) n.el.style.transform = `translate(-50%,-50%) translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px) scale(${(1 + Math.max(0, 0.18 - n.t) * 4).toFixed(2)})`;
      return true;
    });
    // Balken der nächsten Monster
    const c = cam.position;
    const list = [...this.mobs.values()]
      .filter((m) => !m.dead)
      .map((m) => [Math.hypot(m.x - c.x, m.y - c.y, m.z - c.z), m])
      .filter(([d, m]) => (d < (m.def.temper ? (m.hp < 100 || m.def.temper === 'wild' ? 24 : 16) : 26) || (m.e && d < 40)) && this.visible(m, c, d))
      .sort((a, b) => a[0] - b[0])
      .slice(0, BARS);
    while (this.bars.length < list.length) {
      const el = document.createElement('div');
      el.className = 'adv-bar';
      el.innerHTML = '<span></span><i><b></b></i><u><b></b></u>';
      this.layer.append(el);
      this.bars.push({ el, name: el.firstChild, fill: el.querySelector('i b'), poise: el.querySelector('u b'), key: '', hp: -1 });
    }
    this.bars.forEach((b, i) => {
      const e = list[i],
        s = e && at(e[1].x, this.above(e[1], 1) + 0.32, e[1].z);
      b.el.style.display = s ? '' : 'none';
      if (!s) return;
      const m = e[1],
        key = `${m.k}${m.l}${m.e}${this.hero.level}`;
      if (b.key !== key) {
        b.key = key;
        const over = m.l - this.hero.level;
        b.name.textContent = `${mobName(m.k, m.e)} · ${m.l}`;
        b.el.className = `adv-bar ${['', 'elite', 'elite boss'][m.e]} ${m.def.temper || (over >= 3 ? 'hard' : over <= -4 ? 'easy' : '')}`; // Tiere: Farbe des Gemüts
      }
      if (b.hp !== m.hp) b.fill.style.width = (b.hp = m.hp) + '%';
      if (m.e) {
        b.poise.style.width = Math.max(0, m.poise) + '%';
        b.el.classList.toggle('broken', m.poise < 0);
      }
      b.el.style.opacity = Math.min(1, (40 - e[0]) / 14).toFixed(2);
      b.el.style.transform = `translate(-50%,-100%) translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px) scale(${Math.max(0.65, Math.min(1, 9 / e[0])).toFixed(2)})`;
    });
    return at;
  }

  // ------------------------------------------------------------------ Klang

  sfx(kind, gain = 1) {
    const s = this.g.sound;
    if (gain < 0.03 || s.volume <= 0 || !s._ensure()) return;
    const t = s.ctx.currentTime,
      v = s.volume * gain,
      r = 0.92 + Math.random() * 0.16;
    if (kind === 'swish') s._noise(t, 0.2, 'bandpass', 700 * r, 2300 * r, v * 0.32, 1.6, 1.3);
    else if (kind === 'hit') {
      s._noise(t, 0.09, 'lowpass', 1500 * r, 320, v * 0.6, 2.5);
      s._tone(t, 0.12, 'triangle', 190 * r, 70, v * 0.32);
    } else if (kind === 'crit') {
      s._noise(t, 0.13, 'lowpass', 2600, 380, v * 0.7, 2.2);
      s._tone(t, 0.18, 'triangle', 240 * r, 60, v * 0.4);
      s._tone(t + 0.01, 0.25, 'sine', 1350 * r, 980, v * 0.1);
    } else if (kind === 'ouch') {
      s._tone(t, 0.22, 'triangle', 150 * r, 62, v * 0.5);
      s._noise(t, 0.12, 'lowpass', 800, 200, v * 0.5, 2);
    } else if (kind === 'die') {
      s._noise(t, 0.35, 'lowpass', 900, 130, v * 0.42, 1.8);
      s._tone(t, 0.3, 'triangle', 130 * r, 45, v * 0.3);
    } else if (kind === 'bow') {
      s._tone(t, 0.14, 'triangle', 420 * r, 150, v * 0.3);
      s._noise(t, 0.16, 'bandpass', 2100, 900, v * 0.2, 2, 1.5);
    } else if (kind === 'magic') {
      s._tone(t, 0.28, 'sine', 520 * r, 1040 * r, v * 0.16);
      s._tone(t + 0.03, 0.26, 'triangle', 780 * r, 390, v * 0.1);
    } else if (kind === 'heal') for (let i = 0; i < 3; i++) s._tone(t + i * 0.08, 0.4, 'sine', [523, 659, 784][i], [523, 659, 784][i], v * 0.12);
    else if (kind === 'cook') {
      for (let i = 0; i < 5; i++) s._noise(t + i * 0.11, 0.16, 'highpass', 2600 + i * 300, 3800, v * 0.14, 1.4);
      for (let i = 0; i < 3; i++) s._tone(t + 0.35 + i * 0.09, 0.4, 'sine', [392, 494, 587][i], [392, 494, 587][i], v * 0.12);
    } else if (kind === 'dash') s._noise(t, 0.24, 'bandpass', 420, 1300, v * 0.35, 1.4, 0.9);
    else if (kind === 'slam') {
      s._noise(t + 0.12, 0.45, 'lowpass', 700, 70, v * 0.9, 1.7);
      s._tone(t + 0.12, 0.4, 'sine', 90, 38, v * 0.7);
    } else if (kind === 'clang') {
      s._tone(t, 0.35, 'triangle', 1180 * r, 1160 * r, v * 0.16);
      s._tone(t, 0.22, 'sine', 2430 * r, 2400 * r, v * 0.09);
      s._noise(t, 0.05, 'highpass', 2600, 2600, v * 0.25, 2);
    } else if (kind === 'counter') {
      s._tone(t, 0.3, 'triangle', 880, 1320, v * 0.2);
      s._tone(t + 0.05, 0.3, 'sine', 1760, 2640, v * 0.1);
    } else if (kind === 'break') {
      s._tone(t, 0.45, 'triangle', 1560 * r, 1500 * r, v * 0.22);
      s._tone(t, 0.3, 'sine', 2900 * r, 2600 * r, v * 0.12);
      s._noise(t, 0.3, 'lowpass', 1800, 160, v * 0.8, 1.8);
    } else if (kind === 'boom') {
      s._noise(t, 0.7, 'lowpass', 1100, 60, v * 1, 1.6);
      s._tone(t, 0.55, 'sine', 105, 34, v * 0.8);
    } else if (kind === 'ult') {
      s._tone(t, 0.5, 'sawtooth', 110, 220, v * 0.16);
      s._tone(t, 0.6, 'triangle', 220, 440, v * 0.2);
      s._noise(t, 0.45, 'bandpass', 400, 2600, v * 0.4, 1.4, 0.8);
    } else if (kind === 'ready') {
      s._tone(t, 0.35, 'triangle', 440, 440, v * 0.16);
      s._tone(t + 0.1, 0.5, 'triangle', 660, 660, v * 0.16);
    } else if (kind === 'heart') {
      s._tone(t, 0.12, 'sine', 62, 45, v * 0.6);
      s._tone(t + 0.17, 0.14, 'sine', 55, 40, v * 0.45);
    } else if (kind === 'roar') {
      s._tone(t, 0.7, 'sawtooth', 95 * r, 48, v * 0.3);
      s._noise(t, 0.6, 'lowpass', 620, 160, v * 0.55, 1.4);
    } else if (kind === 'horn') for (let i = 0; i < 2; i++) {
      s._tone(t + i * 0.55, 0.6, 'sawtooth', 147, 147, v * 0.12);
      s._tone(t + i * 0.55, 0.7, 'triangle', 220, 220, v * 0.2);
    } else if (kind === 'ride') {
      // Hufschlag im Trab und ein wenig Räderrollen
      for (let i = 0; i < 17; i++) s._noise(t + 0.35 + i * 0.19 + (i & 1) * 0.03, 0.06, 'bandpass', i & 1 ? 900 : 700, 400, v * 0.55 * Math.min(1, (17 - i) / 5), 3);
      s._noise(t + 0.3, 3.4, 'lowpass', 210, 150, v * 0.35, 1.2);
    } else if (kind === 'coin') {
      s._tone(t, 0.09, 'sine', 1180, 1180, v * 0.12);
      s._tone(t + 0.07, 0.18, 'sine', 1560, 1560, v * 0.12);
    } else if (kind === 'down') for (let i = 0; i < 4; i++) s._tone(t + i * 0.22, 0.5, 'triangle', [330, 294, 247, 165][i], [330, 294, 247, 160][i], v * 0.22);
  }

  dispose() {
    for (const v of [...this.mobs.values(), ...this.gone]) v.dispose();
    for (const s of [...this.shots.values(), ...this.flying]) s.m.dispose();
    this.soft?.dispose();
    this.town.dispose();
    heroTools.on = false;
    Object.assign(this.g.player, { slow: 1, back: 1, steady: false });
    this.g.input.enabled = true;
    this.layer.remove();
    this.ui.dispose();
  }
}
