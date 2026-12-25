/**
 * Abenteuermodus auf der Seite des Spielers: zeigt Monster, Geschosse und Treffer, nimmt Angriff, Fähigkeit,
 * Ausweichen und Heiltrank entgegen und hält die Waffe in der Hand. Gerechnet wird nur beim Host (AdventureHost.js).
 */
import { MeshBuilder, StandardMaterial, Color3, Vector3, Matrix } from '../core/babylon.js';
import { registerPainted } from '../player/PaintedTools.js';
import { heroTools } from '../progression/ToolRegistry.js';
import { MobView } from './MobView.js';
import { AdventureUI, handUrl, itemUrl } from './AdventureUI.js';
import { TownClient } from './TownClient.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { COMBO, DOTS, heroStats, loadHero, itemName, itemArt, RARITIES, DODGE, POTION, STAMINA, EPIC, mobName, MATS, toolLevel } from './Rules.js';

const BARS = 10, // so viele Lebensbalken über Monstern gleichzeitig
  FX_COLOR = { arrow: '#e8dcc0', bolt: '#c9f04a', spark: '#8fd8ff' };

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
    this.dodgeAt = -9;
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
    if (old !== art) registerPainted('w_' + art, handUrl(w)).then(() => (this.g.mining.vmTier = ''));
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
    if (this.g.ui.isPanel('hero')) this.g.ui.refresh();
  }

  // ------------------------------------------------------------------ Nachrichten

  handle(msg) {
    const g = this.g;
    switch (msg.t) {
      case 'hero':
        // beim Host ist es schon dasselbe Objekt
        if (!g.net.isHost) g.state.heroes[msg.pid] = msg.h;
        if (msg.pid === this.pid) this.refreshHero();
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
      case 'oreMats':
        this.ui.material(msg.mat);
        return true;
      case 'crafted':
        g.ui.toast(`🔨 Hergestellt: ${itemName(msg.item)}`, 'good');
        this.sfx('clang');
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
        else g.goHome();
        return true;
    }
    return this.town.handle(msg);
  }

  onMobs(msg) {
    this.town.onRaid(msg.raid || null);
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
    this.party = new Map(msg.party.map((p) => [p[0], { hp: p[1], max: p[2], level: p[3], stamina: p[4], pet: p[5] || null, dots: p[6] ? p[6].split(',') : [], counter: !!p[7] }]));
    const me = this.party.get(this.g.net.localId);
    if (me) {
      if (!this.g.net.isHost) this.hero.hp = me.hp;
      this.stamina = me.stamina;
      // nach dem Beitreten mit einem besiegten Helden: gleich wieder aufstehen
      if (me.hp <= 0 && !this.dead) this.handle({ t: 'heroDown', by: '', lost: 0 });
    }
    return true;
  }

  onShot(msg) {
    const arrow = msg.k === 'arrow';
    const m = arrow ? MeshBuilder.CreateBox('advArrow', { width: 0.035, height: 0.035, depth: 0.75 }, this.g.scene) : MeshBuilder.CreateSphere('advBolt', { diameter: 0.26, segments: 6 }, this.g.scene);
    m.material = this.mat(FX_COLOR[msg.k] || FX_COLOR.bolt, !arrow);
    m.isPickable = false;
    m.position.set(...msg.p);
    const v = new Vector3(...msg.v);
    m.lookAt(m.position.add(v));
    this.shots.set(msg.id, { m, v, left: msg.d, k: msg.k, t: 0 });
    this.sfx(arrow ? 'bow' : 'magic', this.near(msg.p[0], msg.p[2]) * 0.7);
    return true;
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
        this.number(m.x, m.y + m.height * 0.9, m.z, e[2], e[3] ? 'crit' : mine ? 'mine' : 'mate');
        fx.burst(m.x, m.y + m.height * 0.6, m.z, { slime: '#a4d62e', golem: '#9a9c9e', phantom: '#9a6cff', spider: '#4a4038' }[m.k] || '#b8483a', e[3] ? 9 : 5, 0.4);
        this.sfx(e[3] ? 'crit' : 'hit', this.near(m.x, m.z));
        if (mine) {
          this.focus = { id: m.id, t: 5 };
          this.kick = Math.max(this.kick || 0, e[3] ? 0.02 : 0.009);
        }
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
        this.number(m.x, m.y + m.height * 0.9, m.z, e[2], e[3]);
        fx.burst(m.x, m.y + m.height * 0.5, m.z, DOTS[e[3]].color, 3, 0.5);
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
        fx.burst(p.x, p.y + 1, p.z, '#6dffb0', 16, 1);
        if (e[1] === me && e[2]) this.ui.float(`+${e[2]}`, 'heal');
        this.sfx('heal', this.near(p.x, p.z));
        return;
      }
      case 'lv': {
        const p = this.spotOf(e[1]);
        if (p) fx.burst(p.x, p.y + 1, p.z, '#ffe27a', 40, 1.6);
        if (e[1] !== me) return;
        this.ui.levelUp(e[2]);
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
        if (e[1] !== me) this.sfx('swish', this.near(p.x, p.z));
        return;
      }
      case 'see': {
        const m = this.mobs.get(e[1]);
        if (m) this.number(m.x, m.y + m.height + 0.35, m.z, '!', 'see');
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
    if (this.time - this.atkAt < this.stats.every) return;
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
  dodge() {
    if (this.dead || this.g.player.seatPos || this.time - this.dodgeAt < DODGE.cd) return;
    if ((this.stamina ?? STAMINA.max) < DODGE.cost) return this.ui.float('Zu wenig Ausdauer', 'warn');
    this.dodgeAt = this.time;
    this.stamina -= DODGE.cost;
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
    if (free && !this.dead && this.weaponInHand) {
      if (input.mouse.left) this.attack();
      if (input.mouse.rightPressed) this.special();
    } else if (this.dead && input.mouse.leftPressed) this.respawn();
    this.stamina = Math.min(STAMINA.max, (this.stamina ?? STAMINA.max) + STAMINA.regen * dt);
    for (const v of this.mobs.values()) v.update(dt);
    this.gone = this.gone.filter((v) => {
      if (v.update(dt)) return true;
      v.dispose();
      return false;
    });
    for (const [id, s] of this.shots) {
      s.t += dt;
      s.m.position.addInPlaceFromFloats(s.v.x * dt, s.v.y * dt, s.v.z * dt);
      if (s.k !== 'arrow' && Math.random() < dt * 25) this.g.effects.burst(s.m.position.x, s.m.position.y, s.m.position.z, FX_COLOR[s.k], 1, 0.1);
      if (s.t > s.left + 0.3) {
        s.m.dispose();
        this.shots.delete(id);
      }
    }
    this.moveHand(dt);
    // Kamera: kurzer Ruck bei Treffern, Neigung beim Ausweichen
    const cam = this.g.sceneManager.camera;
    this.kick = Math.max(0, (this.kick || 0) - dt * 0.18);
    this.lean = (this.lean || 0) * Math.max(0, 1 - dt * 7);
    cam.rotation.z = -this.lean * 0.09 + (this.kick ? (Math.random() - 0.5) * this.kick : 0);
    if (this.kick) cam.rotation.x += (Math.random() - 0.5) * this.kick;
    const at = this.project(dt);
    this.town.update(dt, at);
    this.ui.update(dt);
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

  /** Sieht man das Monster, oder steht es hinter einer Wand? Je Monster höchstens viermal in der Sekunde geprüft */
  visible(m, c, d) {
    if (this.time < (m.lookAt || 0)) return m.inSight;
    m.lookAt = this.time + 0.2 + Math.random() * 0.1;
    const y = m.y + m.height * 0.8 - c.y;
    return (m.inSight = d < 1.5 || !raycastVoxel(this.g.state.world, c.x, c.y, c.z, (m.x - c.x) / d, y / d, (m.z - c.z) / d, d - 0.8));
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
      .filter(([d, m]) => (d < 26 || (m.e && d < 40)) && this.visible(m, c, d))
      .sort((a, b) => a[0] - b[0])
      .slice(0, BARS);
    while (this.bars.length < list.length) {
      const el = document.createElement('div');
      el.className = 'adv-bar';
      el.innerHTML = '<span></span><i><b></b></i>';
      this.layer.append(el);
      this.bars.push({ el, name: el.firstChild, fill: el.querySelector('b'), key: '', hp: -1 });
    }
    this.bars.forEach((b, i) => {
      const e = list[i],
        s = e && at(e[1].x, e[1].y + e[1].height + 0.32, e[1].z);
      b.el.style.display = s ? '' : 'none';
      if (!s) return;
      const m = e[1],
        key = `${m.k}${m.l}${m.e}${this.hero.level}`;
      if (b.key !== key) {
        b.key = key;
        const over = m.l - this.hero.level;
        b.name.textContent = `${mobName(m.k, m.e)} · ${m.l}`;
        b.el.className = `adv-bar ${['', 'elite', 'elite boss'][m.e]} ${over >= 3 ? 'hard' : over <= -4 ? 'easy' : ''}`;
      }
      if (b.hp !== m.hp) b.fill.style.width = (b.hp = m.hp) + '%';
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
    else if (kind === 'dash') s._noise(t, 0.24, 'bandpass', 420, 1300, v * 0.35, 1.4, 0.9);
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
    } else if (kind === 'roar') {
      s._tone(t, 0.7, 'sawtooth', 95 * r, 48, v * 0.3);
      s._noise(t, 0.6, 'lowpass', 620, 160, v * 0.55, 1.4);
    } else if (kind === 'horn') for (let i = 0; i < 2; i++) {
      s._tone(t + i * 0.55, 0.6, 'sawtooth', 147, 147, v * 0.12);
      s._tone(t + i * 0.55, 0.7, 'triangle', 220, 220, v * 0.2);
    } else if (kind === 'coin') {
      s._tone(t, 0.09, 'sine', 1180, 1180, v * 0.12);
      s._tone(t + 0.07, 0.18, 'sine', 1560, 1560, v * 0.12);
    } else if (kind === 'down') for (let i = 0; i < 4; i++) s._tone(t + i * 0.22, 0.5, 'triangle', [330, 294, 247, 165][i], [330, 294, 247, 160][i], v * 0.22);
  }

  dispose() {
    for (const v of [...this.mobs.values(), ...this.gone]) v.dispose();
    for (const s of this.shots.values()) s.m.dispose();
    this.town.dispose();
    heroTools.on = false;
    this.g.input.enabled = true;
    this.layer.remove();
    this.ui.dispose();
  }
}
