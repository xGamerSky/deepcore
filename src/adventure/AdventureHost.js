/**
 * Abenteuermodus beim Host: Helden, Monster, Kampf und Beute.
 *
 * Nur der Host rechnet. Spieler melden, was sie tun (hAttack, hSpecial, hDodge …); der Host prüft Abstand, Winkel,
 * Abklingzeit und Ausdauer. Die Helden liegen je Profil im Weltspielstand (state.heroes), damit sie jeder Mitspieler
 * mitspeichert und die Welt auch von ihm weitergehostet werden kann. Monster werden nicht gespeichert.
 */
import { SOLID, SOFT, FLUID } from '../world/BlockRegistry.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { dayInfo } from '../core/DayCycle.js';
import {
  MOBS, ELITE, SAFE_R, DODGE, STAMINA, POTION, MAX_POTIONS, MAX_LEVEL, BAG_SIZE, SLOTS, SETS, WEAPONS, WEAPON_KEYS, RARITIES, EPIC, MATS, DEATH_TAX,
  newHero, loadHero, heroStats, soak, xpFor, mobHp, mobDmg, mobXp, mobName, zoneLevel, lootLevel, makeItem, itemPower, itemGold, itemName, dismantle, craftCost, canPay, potionPrice, oreMats,
} from './Rules.js';

const PER_PLAYER = 11, // so viele Monster um jeden Spieler
  SPAWN = [26, 58], // Abstand beim Erscheinen (m)
  DROP = 95, // weiter weg von allen: verschwindet
  LEASH = 48, // so weit läuft ein Monster seinem Platz davon
  RATE = 0.1; // Abstand der Nachrichten (s)
const r2 = (v) => Math.round(v * 100) / 100;

export class AdventureHost {
  constructor(host, rnd = Math.random) {
    this.host = host;
    this.rnd = rnd;
    this.state = host.state;
    this.mobs = new Map();
    this.shots = [];
    this.seq = 0;
    this.time = 0;
    this.spawnT = 0;
    this.sendT = 0;
    this.fx = []; // Treffer, Heilung … seit der letzten Nachricht
    const saved = this.state.heroes || {};
    this.state.heroes = Object.fromEntries(Object.entries(saved).map(([k, h]) => [k, loadHero(h)]));
  }

  // ------------------------------------------------------------------ Helden

  hero(pl) {
    const H = this.state.heroes;
    const h = (H[pl.profileId] ||= newHero());
    if (!pl.adv) {
      pl.adv = { stamina: STAMINA.max, hitAt: -99, atkAt: -99, specAt: -99, safeTo: 3, dodgeAt: -99, potionAt: -99, dead: h.hp <= 0 };
      pl.adv.safeTo = this.time + 3;
    }
    return h;
  }
  /** Stand eines Helden an alle (jeder speichert die Welt mit) */
  send(pl) {
    const h = this.hero(pl);
    this.host.net.broadcast({ t: 'hero', pid: pl.profileId, id: pl.id, h }, { includeLocal: true });
  }
  say(pl, msg) {
    this.host.net.sendTo(pl.id, msg);
  }
  alive() {
    return [...this.host.players.values()].filter((pl) => pl.profileId && this.hero(pl).hp > 0);
  }

  gainXp(pl, n) {
    const h = this.hero(pl);
    if (h.level >= MAX_LEVEL) return;
    h.xp += n;
    let up = 0;
    while (h.level < MAX_LEVEL && h.xp >= xpFor(h.level)) {
      h.xp -= xpFor(h.level);
      h.level++;
      up++;
    }
    if (up) {
      h.hp = heroStats(h).maxHp;
      this.fx.push(['lv', pl.id, h.level]);
      this.host.notice(`⭐ ${pl.name} erreicht Level ${h.level}!`);
    }
  }

  hurt(pl, raw, level, from) {
    const h = this.hero(pl),
      a = pl.adv;
    if (h.hp <= 0) return;
    if (this.time < a.safeTo) return void this.fx.push(['miss', pl.id]);
    const st = heroStats(h);
    if (this.rnd() * 100 < st.dodge) return void this.fx.push(['miss', pl.id]);
    const dmg = Math.max(1, Math.round(raw * soak(st, level) * (0.9 + this.rnd() * 0.2)));
    h.hp = Math.max(0, h.hp - dmg);
    a.hitAt = this.time;
    this.fx.push(['hurt', pl.id, dmg, r2(from.x), r2(from.z)]);
    if (h.hp <= 0) {
      const lost = Math.floor(h.gold * DEATH_TAX);
      h.gold -= lost;
      h.deaths++;
      a.dead = true;
      this.say(pl, { t: 'heroDown', by: from.name || '', lost });
      this.host.notice(`💀 ${pl.name} wurde besiegt.`, pl.id);
      for (const m of this.mobs.values()) if (m.target === pl.id) m.target = null;
    }
    this.send(pl);
  }

  // ------------------------------------------------------------------ Gelände

  solid(x, y, z) {
    const id = this.state.world.getBlock(x, y, z);
    return SOLID[id] === 1 && !SOFT[id];
  }
  /** Boden unter (x, z) nahe der Höhe y: höchstens up Blöcke hinauf, down hinunter; h = Platz nach oben. null: kein Weg */
  floor(x, z, y, h, up = 1, down = 4) {
    const X = Math.floor(x),
      Z = Math.floor(z),
      need = Math.ceil(h),
      Y = Math.floor(y + 0.01);
    for (let k = Y + up; k >= Y - down; k--) {
      if (!this.solid(X, k - 1, Z)) continue;
      for (let i = 0; i < need; i++) if (this.solid(X, k + i, Z)) return null;
      return FLUID[this.state.world.getBlock(X, k, Z)] ? null : k;
    }
    return null;
  }
  sees(a, ya, b, yb) {
    const dx = b.x - a.x,
      dy = yb - ya,
      dz = b.z - a.z,
      d = Math.hypot(dx, dy, dz);
    return d < 0.5 || !raycastVoxel(this.state.world, a.x, ya, a.z, dx / d, dy / d, dz / d, d - 0.3);
  }

  // ------------------------------------------------------------------ Monster

  spawn(kind, x, y, z, level, elite = false) {
    const id = ++this.seq,
      hp = mobHp(kind, level, elite);
    const m = { id, k: kind, l: level, e: elite ? 1 : 0, x, y, z, hx: x, hz: z, yaw: this.rnd() * 6.28, hp, max: hp, s: 'idle', t: this.rnd() * 3, target: null, hate: {}, vx: 0, vz: 0, stun: 0, wait: 0 };
    this.mobs.set(id, m);
    return m;
  }

  populate() {
    const night = dayInfo(this.state.meta.dayTime).night > 0.5,
      home = this.state.base.home;
    const players = this.alive();
    for (const m of [...this.mobs.values()]) if (!players.some((p) => Math.hypot(p.p[0] - m.x, p.p[2] - m.z) < DROP) || (MOBS[m.k].night && !night && !m.target)) this.mobs.delete(m.id);
    for (const pl of players) {
      const [px, py, pz] = pl.p;
      let near = 0;
      for (const m of this.mobs.values()) near += Math.hypot(px - m.x, pz - m.z) < 70;
      if (near >= PER_PLAYER * (night ? 1.4 : 1)) continue;
      const a = this.rnd() * 6.283,
        d = SPAWN[0] + this.rnd() * (SPAWN[1] - SPAWN[0]),
        x = Math.floor(px + Math.sin(a) * d) + 0.5,
        z = Math.floor(pz + Math.cos(a) * d) + 0.5,
        far = Math.hypot(x - home.x, z - home.z);
      if ((far < SAFE_R && py > this.state.world.gen.surfaceTop(Math.floor(px), Math.floor(pz)) - 8) || players.some((p) => Math.hypot(p.p[0] - x, p.p[2] - z) < SPAWN[0] - 2)) continue;
      const ground = this.state.world.gen.surfaceTop(Math.floor(px), Math.floor(pz)),
        deep = py < ground - 8,
        level = zoneLevel(far, deep ? ground - py : 0);
      const pool = Object.entries(MOBS).filter(([, m]) => level >= m.from && (!m.night || night));
      // manche Arten leben vor allem unter Tage
      // und was schon oft in der Nähe ist, kommt seltener dazu
      const many = {};
      for (const m of this.mobs.values()) if (Math.hypot(px - m.x, pz - m.z) < 70) many[m.k] = (many[m.k] || 0) + 1;
      const weight = ([k, m]) => (m.w * (deep ? m.deep || 1 : m.deep ? 0.5 : 1)) / (1 + (many[k] || 0));
      let w = this.rnd() * pool.reduce((s, e) => s + weight(e), 0);
      const kind = pool.find((e) => (w -= weight(e)) < 0)?.[0] || 'slime';
      // an der Oberfläche; ist der Spieler tief unter Tage, auf seiner Höhe in einem Gang
      const top = this.state.world.gen.surfaceTop(Math.floor(x), Math.floor(z)) + 1;
      const y = this.floor(x, z, deep ? py : top, MOBS[kind].h, deep ? 5 : 2, deep ? 8 : 4);
      if (y === null) continue;
      const elite = level >= 2 && this.rnd() < ELITE.chance,
        l = Math.max(1, level + (this.rnd() < 0.25 ? 1 : 0));
      this.spawn(kind, x, y, z, l, elite);
      // viele treten in kleinen Gruppen auf, ein Anführer nie allein
      if (MOBS[kind].pack)
        for (let i = Math.floor(this.rnd() * (MOBS[kind].pack + 1)) + (elite ? 1 : 0); i > 0; i--) {
          const x2 = x + (this.rnd() - 0.5) * 6,
            z2 = z + (this.rnd() - 0.5) * 6,
            y2 = this.floor(x2, z2, y, MOBS[kind].h, 1, 3);
          if (y2 !== null) this.spawn(kind, x2, y2, z2, l);
        }
    }
  }

  step(m, dx, dz, dist) {
    const def = MOBS[m.k],
      h = def.h * (m.e ? ELITE.size : 1),
      len = Math.hypot(dx, dz) || 1;
    const go = (ax, az) => {
      const x = m.x + ax,
        z = m.z + az;
      const y = this.floor(x, z, m.y, h, 1, 3);
      if (y === null) return false;
      // Kanten: auch vorn am Körper muss Platz sein
      const e = Math.min(def.r, 0.45),
        l = Math.hypot(ax, az) || 1;
      if (this.floor(x + (ax / l) * e, z + (az / l) * e, m.y, h, 1, 3) === null) return false;
      for (const o of this.mobs.values()) {
        if (o === m) continue;
        const rr = (def.r + MOBS[o.k].r) * 0.9,
          d2 = (o.x - x) ** 2 + (o.z - z) ** 2;
        if (d2 < rr * rr && Math.abs(o.y - m.y) < 2 && d2 < (o.x - m.x) ** 2 + (o.z - m.z) ** 2) return false;
      }
      m.x = x;
      m.z = z;
      m.y = y;
      return true;
    };
    const ux = (dx / len) * dist,
      uz = (dz / len) * dist;
    if (go(ux, uz)) return true;
    // seitlich am Hindernis vorbei; die einmal gewählte Seite bleibt eine Weile
    if (!m.side || this.time > m.sideT) {
      m.side = this.rnd() < 0.5 ? 1 : -1;
      m.sideT = this.time + 1.2;
    }
    for (const a of [0.8, 1.5]) for (const s of [m.side, -m.side]) if (go(ux * Math.cos(a * s) - uz * Math.sin(a * s), ux * Math.sin(a * s) + uz * Math.cos(a * s))) return true;
    return false;
  }

  think(m, dt, players) {
    const def = MOBS[m.k];
    // Rückstoß
    if (Math.abs(m.vx) + Math.abs(m.vz) > 0.3) {
      this.step(m, m.vx, m.vz, Math.min(0.45, Math.hypot(m.vx, m.vz) * dt));
      m.vx *= 1 - Math.min(1, dt * 7);
      m.vz *= 1 - Math.min(1, dt * 7);
    }
    if (m.stun > 0) {
      m.stun -= dt;
      m.s = 'stun';
      return;
    }
    // abgegraben: herunterfallen
    const below = this.floor(m.x, m.z, m.y, 1, 0, 12);
    if (below !== null && below < m.y) m.y = below;
    let pl = m.target && players.find((p) => p.id === m.target);
    if (!pl) {
      m.target = null;
      let best = def.see;
      for (const p of players) {
        const d = Math.hypot(p.p[0] - m.x, p.p[2] - m.z);
        if (d < best && Math.abs(p.p[1] - m.y) < 7 && this.sees(m, m.y + def.h * 0.8, { x: p.p[0], z: p.p[2] }, p.p[1] + 1.4)) {
          best = d;
          m.target = p.id;
          pl = p;
        }
      }
      if (pl) this.fx.push(['see', m.id]);
    }
    if (pl && Math.hypot(m.x - m.hx, m.z - m.hz) > LEASH) {
      m.target = pl = null;
      m.home = true;
    }
    if (!pl || m.home) {
      // umherstreifen oder zurück zum Platz; dabei erholt es sich
      m.hp = Math.min(m.max, m.hp + m.max * 0.08 * dt);
      const back = Math.hypot(m.hx - m.x, m.hz - m.z);
      if (m.home && (back < 3 || (m.homeT = (m.homeT || 0) + dt) > 20)) {
        m.home = false;
        m.homeT = 0;
      }
      m.t -= dt;
      if (m.t <= 0) {
        m.t = 2 + this.rnd() * 4;
        m.dir = this.rnd() < 0.5 ? null : back > 9 ? Math.atan2(m.hx - m.x, m.hz - m.z) : this.rnd() * 6.283;
      }
      const dir = m.home ? Math.atan2(m.hx - m.x, m.hz - m.z) : m.dir;
      m.s = 'idle';
      if (dir != null) {
        m.yaw = dir;
        if (this.step(m, Math.sin(dir), Math.cos(dir), def.speed * (m.home ? 1 : 0.4) * dt)) m.s = 'walk';
      }
      return;
    }
    const dx = pl.p[0] - m.x,
      dz = pl.p[2] - m.z,
      d = Math.hypot(dx, dz),
      dy = Math.abs(pl.p[1] - m.y),
      reach = def.reach * (m.e && !def.shot ? 1.25 : 1);
    if (m.s === 'wind') {
      m.wait -= dt;
      // beim Ausholen bleibt die Richtung fest: Wer zur Seite geht, wird verfehlt
      if (m.wait <= 0) {
        m.s = 'hit';
        m.wait = def.every;
        if (def.shot) this.shoot({ x: m.x, y: m.y + def.h * 0.75, z: m.z }, { x: pl.p[0], y: pl.p[1] + 1.1, z: pl.p[2] }, def.shot, { mob: m, dmg: mobDmg(m.k, m.l, m.e), l: m.l, name: mobName(m.k, m.e), magic: def.magic });
        else
          for (const p of players) {
            const ax = p.p[0] - m.x,
              az = p.p[2] - m.z,
              q = Math.hypot(ax, az);
            const off = Math.abs(Math.atan2(Math.sin(Math.atan2(ax, az) - m.yaw), Math.cos(Math.atan2(ax, az) - m.yaw)));
            if (q < reach + 0.35 && Math.abs(p.p[1] - m.y) < 2.4 && (off < 0.9 || q < 0.6)) this.hurt(p, mobDmg(m.k, m.l, m.e), m.l, { x: m.x, z: m.z, name: mobName(m.k, m.e) });
          }
      }
      return;
    }
    if (m.wait > 0) m.wait -= dt;
    m.yaw = Math.atan2(dx, dz);
    const clear = !def.shot || this.sees(m, m.y + def.h * 0.75, { x: pl.p[0], z: pl.p[2] }, pl.p[1] + 1.2);
    if (d < reach && dy < (def.shot ? 9 : 2.2) && clear) {
      if (m.wait <= 0) {
        m.s = 'wind';
        m.wait = def.wind;
      } else if (def.shot && d < 6) m.s = this.step(m, -dx, -dz, def.speed * 0.7 * dt) ? 'walk' : 'idle';
      else m.s = 'idle';
      m.stuck = 0;
      return;
    }
    if (this.step(m, dx, dz, Math.min(def.speed * dt, Math.max(0, d - 0.9)))) {
      m.s = 'walk';
      m.stuck = 0;
    } else {
      m.s = 'idle';
      // kommt nicht hin (Graben, Mauer): nach einer Weile aufgeben
      if ((m.stuck = (m.stuck || 0) + dt) > 7) {
        m.stuck = 0;
        m.target = null;
        m.home = true;
      }
    }
  }

  // ------------------------------------------------------------------ Kampf

  /** factor: Vielfaches des Heldenschadens (Waffe bzw. Fähigkeit) */
  strike(pl, m, factor, { push = 0, stun = 0, dir = null, crit = true } = {}) {
    const h = this.hero(pl),
      st = heroStats(h);
    const c = crit && this.rnd() * 100 < st.crit;
    const n = Math.max(1, Math.round((st.min + this.rnd() * (st.max - st.min)) * factor * (c ? 2 : 1)));
    m.hp -= n;
    m.hate[pl.id] = (m.hate[pl.id] || 0) + n;
    m.home = false;
    // wer am meisten Schaden macht, zieht das Monster auf sich
    if (!m.target || (m.hate[pl.id] || 0) > (m.hate[m.target] || 0) * 1.25) m.target = pl.id;
    if (dir && push) {
      const k = push / (m.e ? 2.2 : 1) / (MOBS[m.k].hp > 2 ? 2 : 1);
      m.vx += dir[0] * k;
      m.vz += dir[1] * k;
    }
    if (stun) m.stun = Math.max(m.stun, m.e ? stun * 0.5 : stun);
    this.fx.push(['hit', m.id, n, c ? 1 : 0, pl.id]);
    if (m.hp <= 0) this.slay(m);
  }

  slay(m) {
    this.mobs.delete(m.id);
    this.fx.push(['die', m.id]);
    for (const pl of this.alive()) {
      const near = Math.hypot(pl.p[0] - m.x, pl.p[2] - m.z) < 45;
      if (!m.hate[pl.id] && !near) continue;
      const h = this.hero(pl);
      const xp = mobXp(m.k, m.l, m.e, h.level),
        gold = Math.round((2 + m.l * 1.6) * (0.7 + this.rnd() * 0.6) * (m.e ? 5 : 1));
      h.kills++;
      h.gold += gold;
      this.gainXp(pl, xp);
      const loot = { t: 'loot', xp, gold, x: r2(m.x), y: r2(m.y + 0.6), z: r2(m.z) };
      if (this.rnd() < (m.e ? 0.8 : 0.16) && h.potions < MAX_POTIONS) {
        h.potions++;
        loot.potion = 1;
      }
      if (this.rnd() < (m.e ? 1 : 0.17)) {
        const it = makeItem(this.rnd, lootLevel(m.l, h.level), { luck: m.e ? 2.4 : 1 });
        if (h.bag.length < BAG_SIZE) {
          h.bag.push(it);
          loot.item = it;
        } else {
          const g = itemGold(it);
          h.gold += g;
          loot.sold = [itemName(it), g];
        }
      }
      this.say(pl, loot);
      this.send(pl);
    }
  }

  /** Nahkampf: alle Monster im Kegel vor dem Spieler */
  melee(pl, look, range, arc, dmg, o) {
    const [px, py, pz] = pl.p;
    let n = 0;
    for (const m of [...this.mobs.values()]) {
      const def = MOBS[m.k],
        size = m.e ? ELITE.size : 1,
        dx = m.x - px,
        dz = m.z - pz,
        d = Math.hypot(dx, dz);
      if (d - def.r * size > range || m.y - py > 2.6 || py - m.y > def.h * size + 1) continue;
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - look), Math.cos(Math.atan2(dx, dz) - look)));
      if (d > 0.9 && off > arc + Math.atan2(def.r * size, d)) continue;
      if (!this.sees({ x: px, z: pz }, py + 1.4, m, m.y + def.h * size * 0.6)) continue;
      this.strike(pl, m, dmg, { ...o, dir: d > 0.1 ? [dx / d, dz / d] : [Math.sin(look), Math.cos(look)] });
      n++;
    }
    return n;
  }

  /** Geschoss von a nach b (oder in Richtung f) */
  shoot(a, b, speed, o) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      dz = b.z - a.z,
      d = Math.hypot(dx, dy, dz) || 1;
    const s = { id: ++this.seq, x: a.x, y: a.y, z: a.z, vx: (dx / d) * speed, vy: (dy / d) * speed, vz: (dz / d) * speed, left: o.range || 30, ...o };
    this.shots.push(s);
    this.host.net.broadcast({ t: 'shot', id: s.id, k: o.kind || (o.magic ? 'bolt' : 'arrow'), p: [a.x, a.y, a.z].map(r2), v: [s.vx, s.vy, s.vz].map(r2), d: r2(s.left / speed) }, { includeLocal: true });
  }

  moveShots(dt, players) {
    for (const s of [...this.shots]) {
      const speed = Math.hypot(s.vx, s.vy, s.vz);
      let left = speed * dt,
        gone = false;
      while (left > 0 && !gone) {
        const k = Math.min(0.4, left) / speed;
        left -= 0.4;
        s.x += s.vx * k;
        s.y += s.vy * k;
        s.z += s.vz * k;
        s.left -= speed * k;
        if (s.left <= 0 || this.solid(Math.floor(s.x), Math.floor(s.y), Math.floor(s.z))) gone = true;
        else if (s.mob) {
          const p = players.find((q) => Math.hypot(q.p[0] - s.x, q.p[2] - s.z) < 0.55 && s.y > q.p[1] - 0.1 && s.y < q.p[1] + 1.9);
          if (p) {
            this.hurt(p, s.dmg, s.l, { x: s.mob.x, z: s.mob.z, name: s.name });
            gone = true;
          }
        } else
          for (const m of this.mobs.values()) {
            const def = MOBS[m.k],
              size = m.e ? ELITE.size : 1;
            if (Math.hypot(m.x - s.x, m.z - s.z) > def.r * size + 0.25 || s.y < m.y - 0.2 || s.y > m.y + def.h * size + 0.25) continue;
            this.strike(s.pl, m, s.dmg, { push: s.push, dir: [s.vx / speed, s.vz / speed] });
            gone = true;
            break;
          }
      }
      if (gone) {
        this.shots.splice(this.shots.indexOf(s), 1);
        this.fx.push(['end', s.id]);
      }
    }
  }

  /** Blickrichtung aus einer Nachricht (Einheitsvektor) oder null */
  aim(msg) {
    const yaw = +msg.yaw,
      pitch = +msg.pitch;
    if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) return null;
    const c = Math.cos(pitch);
    return { yaw, x: Math.sin(yaw) * c, y: -Math.sin(pitch), z: Math.cos(yaw) * c };
  }
  fire(pl, f, turn, dmg, w) {
    const s = Math.sin(turn),
      c = Math.cos(turn),
      x = f.x * c + f.z * s,
      z = f.z * c - f.x * s;
    const a = { x: pl.p[0] + x * 0.4, y: pl.p[1] + 1.5, z: pl.p[2] + z * 0.4 };
    this.shoot(a, { x: a.x + x, y: a.y + f.y, z: a.z + z }, w.shot, { pl, dmg, push: w.push, range: w.range, kind: w.magic ? 'spark' : 'arrow' });
  }

  onAttack(pl, msg) {
    const h = this.hero(pl),
      a = pl.adv,
      f = this.aim(msg),
      st = heroStats(h);
    if (!f || h.hp <= 0 || this.time - a.atkAt < st.every * 0.85) return;
    a.atkAt = this.time;
    this.fx.push(['swing', pl.id]);
    if (st.weapon.shot) this.fire(pl, f, 0, st.weapon.dmg, st.weapon);
    else this.melee(pl, f.yaw, st.weapon.range, st.weapon.arc, st.weapon.dmg, { push: st.weapon.push });
  }

  onSpecial(pl, msg) {
    const h = this.hero(pl),
      a = pl.adv,
      f = this.aim(msg),
      st = heroStats(h),
      sp = st.weapon.special;
    if (!f || h.hp <= 0 || this.time - a.specAt < sp.cd * 0.95 || a.stamina < sp.cost - 3) return;
    a.specAt = this.time;
    a.stamina = Math.max(0, a.stamina - sp.cost);
    this.fx.push(['spec', pl.id, h.gear.weapon.w]);
    if (sp.heal) {
      for (const p of this.alive()) {
        if (Math.hypot(p.p[0] - pl.p[0], p.p[2] - pl.p[2]) > sp.range) continue;
        this.heal(p, heroStats(this.hero(p)).maxHp * sp.heal);
      }
    } else if (sp.shots) for (const t of sp.shots) this.fire(pl, f, t, sp.dmg, st.weapon);
    else this.melee(pl, f.yaw, sp.range, sp.arc, sp.dmg, { push: sp.push, stun: sp.stun || 0 });
  }

  heal(pl, n) {
    const h = this.hero(pl),
      max = heroStats(h).maxHp,
      was = h.hp;
    h.hp = Math.min(max, h.hp + n);
    this.fx.push(['heal', pl.id, Math.round(h.hp - was)]);
    this.send(pl);
  }

  onDodge(pl) {
    const h = this.hero(pl),
      a = pl.adv;
    if (h.hp <= 0 || this.time - a.dodgeAt < DODGE.cd * 0.9 || a.stamina < DODGE.cost - 3) return;
    a.dodgeAt = this.time;
    a.stamina = Math.max(0, a.stamina - DODGE.cost);
    a.safeTo = Math.max(a.safeTo, this.time + DODGE.safe);
  }

  onPotion(pl) {
    const h = this.hero(pl),
      a = pl.adv;
    if (h.hp <= 0 || h.potions < 1 || h.hp >= heroStats(h).maxHp || this.time - a.potionAt < POTION.cd * 0.95) return;
    a.potionAt = this.time;
    h.potions--;
    this.heal(pl, heroStats(h).maxHp * POTION.heal);
  }

  /** Ausrüsten: aus der Tasche anlegen, das alte Stück wandert zurück */
  onEquip(pl, msg) {
    const h = this.hero(pl),
      i = h.bag.findIndex((it) => it.id === msg.id);
    if (i < 0) return;
    const it = h.bag[i],
      old = h.gear[it.s];
    if (it.l > h.level) return this.host.fail(pl.id, `Dafür brauchst du Level ${it.l}.`);
    h.gear[it.s] = it;
    if (old) h.bag[i] = old;
    else h.bag.splice(i, 1);
    h.hp = Math.min(h.hp, heroStats(h).maxHp);
    this.send(pl);
  }

  /** schwächer als das Angelegte und nicht besonders selten: darf „alles Schwächere“ mitnehmen */
  worse(h, it) {
    const worn = h.gear[it.s];
    return it.r < EPIC && worn && (it.s !== 'weapon' || it.w === worn.w) && itemPower(it) <= itemPower(worn);
  }

  /** Verwerten: Stücke aus der Tasche verkaufen (Gold) oder zerlegen (Eisen, Stahl, Titan); all: alles Schwächere */
  onScrap(pl, msg) {
    const h = this.hero(pl);
    const out = h.bag.filter((it) => (msg.all ? this.worse(h, it) : it.id === msg.id));
    if (!out.length) return;
    h.bag = h.bag.filter((it) => !out.includes(it));
    const got = { t: 'scrapped', n: out.length };
    if (msg.sell) h.gold += got.gold = out.reduce((s, it) => s + itemGold(it), 0);
    else {
      got.mat = { e: 0, s: 0, t: 0 };
      for (const it of out) for (const [k, n] of Object.entries(dismantle(it))) got.mat[k] += n;
      for (const k of Object.keys(MATS)) h.mat[k] += got.mat[k];
    }
    this.say(pl, got);
    this.send(pl);
  }

  /** Schmied: Stück des eigenen Levels herstellen */
  onCraft(pl, msg) {
    const h = this.hero(pl),
      slot = String(msg.slot),
      r = msg.r | 0;
    if (!Object.hasOwn(SLOTS, slot) || !RARITIES[r] || (slot === 'weapon' && !WEAPON_KEYS.includes(msg.w)) || (msg.set && !Object.hasOwn(SETS, msg.set))) return;
    if (h.bag.length >= BAG_SIZE) return this.host.fail(pl.id, 'Deine Tasche ist voll.');
    const cost = craftCost(h.level, r);
    if (!canPay(h.mat, cost)) return this.host.fail(pl.id, 'Dafür fehlt dir Material.');
    for (const k of Object.keys(MATS)) h.mat[k] -= cost[k];
    const it = makeItem(this.rnd, h.level, { slot, weapon: slot === 'weapon' ? msg.w : null, rarity: r, set: msg.set || (slot === 'weapon' ? WEAPONS[msg.w].set : null) });
    h.bag.push(it);
    this.say(pl, { t: 'crafted', item: it });
    this.send(pl);
  }

  /** Erze abgebaut: gibt sofort Material für den Schmied */
  onMined(pl, items) {
    const got = oreMats(items);
    if (!got) return;
    const h = this.hero(pl);
    for (const k of Object.keys(MATS)) h.mat[k] += got[k];
    this.say(pl, { t: 'oreMats', mat: got });
    this.send(pl);
  }

  onBuyPotion(pl) {
    const h = this.hero(pl),
      cost = potionPrice(h.level);
    if (h.potions >= MAX_POTIONS) return this.host.fail(pl.id, 'Mehr Heiltränke kannst du nicht tragen.');
    if (h.gold < cost) return this.host.fail(pl.id, 'Dafür fehlt dir Gold.');
    h.gold -= cost;
    h.potions++;
    this.send(pl);
  }

  onRespawn(pl) {
    const h = this.hero(pl);
    if (h.hp > 0) return;
    h.hp = Math.round(heroStats(h).maxHp * 0.6);
    pl.adv.dead = false;
    pl.adv.safeTo = this.time + 4;
    this.say(pl, { t: 'heroUp' });
    this.send(pl);
  }

  /** @returns {boolean} true, wenn die Nachricht zum Abenteuermodus gehört */
  handle(pl, msg) {
    switch (msg.t) {
      case 'hAttack':
        this.onAttack(pl, msg);
        return true;
      case 'hSpecial':
        this.onSpecial(pl, msg);
        return true;
      case 'hDodge':
        this.onDodge(pl);
        return true;
      case 'hPotion':
        this.onPotion(pl);
        return true;
      case 'hEquip':
        this.onEquip(pl, msg);
        return true;
      case 'hScrap':
        this.onScrap(pl, msg);
        return true;
      case 'hCraft':
        this.onCraft(pl, msg);
        return true;
      case 'hBuyPotion':
        this.onBuyPotion(pl);
        return true;
      case 'hRespawn':
        this.onRespawn(pl);
        return true;
    }
    return false;
  }

  // ------------------------------------------------------------------ Takt

  update(dt) {
    dt = Math.min(dt, 0.25);
    this.time += dt;
    const all = [...this.host.players.values()].filter((p) => p.profileId);
    for (const pl of all) {
      const h = this.hero(pl),
        a = pl.adv;
      a.stamina = Math.min(STAMINA.max, a.stamina + STAMINA.regen * dt);
      const st = heroStats(h);
      if (h.hp > 0 && h.hp < st.maxHp) {
        // außerhalb des Kampfes geht es deutlich schneller
        h.hp = Math.min(st.maxHp, h.hp + st.regen * (this.time - a.hitAt > 6 ? 1 + st.maxHp * 0.02 : 0.35) * dt);
      }
    }
    // neue und beigetretene Helden einmal allen melden
    for (const pl of all)
      if (!pl.adv.told) {
        pl.adv.told = true;
        for (const p of all) this.send(p);
      }
    const players = this.alive();
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.5;
      this.populate();
    }
    for (const m of [...this.mobs.values()]) if (this.mobs.has(m.id)) this.think(m, dt, players);
    this.moveShots(dt, players);
    this.sendT -= dt;
    if (this.sendT > 0) return;
    this.sendT = RATE;
    const party = all.map((p) => {
      const h = this.hero(p);
      return [p.id, Math.ceil(h.hp), heroStats(h).maxHp, h.level, Math.round(p.adv.stamina)];
    });
    for (const pl of all) {
      const l = [];
      for (const m of this.mobs.values()) if (Math.hypot(m.x - pl.p[0], m.z - pl.p[2]) < 80) l.push([m.id, m.k, m.l, m.e, r2(m.x), r2(m.y), r2(m.z), r2(m.yaw), Math.ceil((m.hp / m.max) * 100), m.s]);
      this.host.net.sendTo(pl.id, { t: 'mobs', l, party }, true);
    }
    if (this.fx.length) this.host.net.broadcast({ t: 'advFx', l: this.fx.splice(0) }, { includeLocal: true });
  }
}
