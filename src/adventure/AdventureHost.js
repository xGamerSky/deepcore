/**
 * Abenteuermodus beim Host: Helden, Monster, Kampf und Beute.
 *
 * Nur der Host rechnet. Spieler melden, was sie tun (hAttack, hSpecial, hDodge …); der Host prüft Abstand, Winkel,
 * Abklingzeit und Ausdauer. Die Helden liegen je Profil im Weltspielstand (state.heroes), damit sie jeder Mitspieler
 * mitspeichert und die Welt auch von ihm weitergehostet werden kann. Monster werden nicht gespeichert.
 */
import { SOLID, SOFT, FLUID, BLOCKS } from '../world/BlockRegistry.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { dayInfo } from '../core/DayCycle.js';
import {
  MOBS, MONSTERS, ELITE, might, MIGHT_NEAR, MOVES, BOSS_MOVES, HELPERS, COMBO, COUNTER, CLEAVE, ASSAULT, SKILL_LEVEL, ULT_LEVEL, CRY, DANCE, POISE, DRY_MAX, DODGE, STAMINA, RESCUE, POTION, MAX_POTIONS, MAX_LEVEL, BAG_SIZE, SLOTS, SETS, WEAPONS, WEAPON_KEYS, RARITIES, EPIC, MATS, DEATH_TAX,
  newHero, loadHero, heroStats, soak, xpFor, mobHp, mobDmg, mobXp, mobName, mobBody, bodyOf, toBody, lootLevel, makeItem, itemPower, itemGold, itemName, dismantle, craftCost, canPay, oreMats,
} from './Rules.js';
import { TownHost } from './TownHost.js';
import { regionLevel } from './Regions.js';
import { BEASTS, TEMPERS, TURN_AT } from './Beasts.js';
import { SPECIES, bodySize } from '../world/Animals.js';
import { AnimalBody } from '../world/AnimalBody.js';
import { SMITH_MAX } from './Quests.js';
import { forget, learn, resetPrice } from './Talents.js';
import { FEAT_RUN, burstMark, chill, nearest, parry } from './Feats.js';
import { GEMS, GEM_BURN, GEM_COLD, GEM_DROP, GEM_LEECH, gemCost, gemOutCost, gemPower, gemsIn, rollGem } from './Extras.js';

const PER_PLAYER = 7, // so viele Monster um einen Spieler
  PER_MATE = 2, // und so viele mehr je Mitspieler in seiner Nähe
  AWAY = 0.25, // so viel seltener trifft man eine Art außerhalb ihrer bevorzugten Landschaften
  APART = 22, // so weit stehen zwei Gruppen beim Erscheinen mindestens auseinander (m)
  SPAWN = [26, 58], // Abstand beim Erscheinen (m)
  DROP = 95, // weiter weg von allen: verschwindet
  DEN_WAIT = 6, // so lange wartet ein Endgegner auf jemanden, der aus seiner Halle flieht (s)
  LEASH = 48, // so weit läuft ein Monster seinem Platz davon
  HERD = { max: 12, near: 100, dist: [58, 88], first: [26, 70], drop: 125, group: 5 }, // Tiere um jeden Spieler; first: gleich nach dem Betreten
  ANGRY = 14, // so lange bleibt ein geschlagenes Tier wütend (s)
  RATE = 0.1, // Abstand der Nachrichten (s)
  WILL = { every: 120, hp: 0.2, safe: 2.5 }, // Letzter Wille: höchstens so oft (s), Leben danach, so lange unverwundbar (s)
  QUICK = 0.15, // Jägerblick: so viel kürzer werden die Abklingzeiten je Kopftreffer (s)
  SPLIT = { range: 5.5, dmg: 0.6 }; // Funkenflug: so weit springt ein Funke über, Anteil des Schadens
/** Laub hält große Monster nicht auf, sie schieben sich mit dem Oberkörper hindurch */
const LEAF = new Set(BLOCKS.filter((b) => b?.key?.startsWith('leaves')).map((b) => b.id)),
  EYE = 2.3; // höchstens so weit oben liegt der Blick, sonst sähen Riesen im Wald nichts
const r2 = (v) => Math.round(v * 100) / 100;

/** in der Halle eines Endgegners? pad: Rand dazu */
const inDen = (d, x, z, pad) => Math.max(Math.abs(x - d.x), Math.abs(z - d.z)) < d.h + 0.5 + pad;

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
    this.heads = 1; // Helden in der Welt; davon hängt die Stärke der Gegner ab
    this.fx = []; // Treffer, Heilung … seit der letzten Nachricht
    this.tasks = []; // laufende Fähigkeiten: { pl, w, t, n, every, run }
    this.zones = []; // angekündigte Flächenangriffe: { x, y, z, r, t, dmg, l, name }
    const saved = this.state.heroes || {};
    this.state.heroes = Object.fromEntries(Object.entries(saved).map(([k, h]) => [k, loadHero(h)]));
    this.towns = new TownHost(this);
    // Tiere passen nur dort durch, wo ihr ganzer Körper Platz hat (wie im Bergbau); hier ist das Gelände immer geladen
    const w = this.state.world;
    this.body = new AnimalBody({});
    this.body.world = { gen: w.gen, hasChunkAt: () => true, getBlock: (x, y, z) => w.getBlock(x, y, z), fluidAt: (x, y, z) => w.fluidAt(x, y, z) };
  }

  // ------------------------------------------------------------------ Helden

  hero(pl) {
    const H = this.state.heroes;
    const h = (H[pl.profileId] ||= newHero());
    if (!pl.adv) {
      pl.adv = { guard: -99, guardDmg: 0, guardAt: -99, hide: -99, first: 1, featAt: [-99, -99], willAt: -999, stamina: STAMINA.max, hitAt: -99, atkAt: -99, specAt: -99, safeTo: 3, downTo: -99, rescue: null, dodgeAt: -99, potionAt: -99, dead: h.hp <= 0, combo: 0, counter: -99, dots: {}, skillAt: -99, ultAt: -99, cry: -99, dance: -99, storm: -99, town: null, crypt: null };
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
    return this.party().filter((pl) => this.hero(pl).hp > 0);
  }
  /** alle Helden, auch wer am Boden liegt: Wer mitgekämpft hat, bekommt seinen Anteil */
  party() {
    return [...this.host.players.values()].filter((pl) => pl.profileId && this.hero(pl));
  }

  maxHp(h) {
    return heroStats(h).maxHp;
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
      // wer am Boden liegt, steht davon nicht auf
      if (h.hp > 0) h.hp = heroStats(h).maxHp;
      this.fx.push(['lv', pl.id, h.level]);
      this.host.notice(`⭐ ${pl.name} erreicht Level ${h.level}!`, pl.id);
    }
  }

  hurt(pl, raw, level, from) {
    if (pl.ally) return this.towns.hurtAlly(pl, raw);
    const h = this.hero(pl),
      a = pl.adv;
    if (h.hp <= 0) return;
    if (this.time < a.safeTo) {
      // genau im richtigen Moment ausgewichen: Konter
      if (this.time - a.dodgeAt < DODGE.safe && a.counter < this.time) {
        a.counter = this.time + COUNTER.time;
        this.fx.push(['counter', pl.id]);
      } else this.fx.push(['miss', pl.id]);
      return;
    }
    if (a.guard > this.time && parry(this, pl, from)) return;
    const st = heroStats(h);
    if (this.rnd() * 100 < st.dodge) return void this.fx.push(['miss', pl.id]);
    const dmg = Math.max(1, Math.round(raw * soak(st, level) * (0.9 + this.rnd() * 0.2) * (a.cry > this.time ? 1 - CRY.soak : 1) * (1 - (st.tal.soak || 0) / 100)));
    h.hp = Math.max(0, h.hp - dmg);
    if (!h.hp && st.tal.will && this.time - a.willAt > WILL.every) {
      // Letzter Wille
      a.willAt = this.time;
      a.safeTo = this.time + WILL.safe;
      h.hp = Math.ceil(st.maxHp * WILL.hp);
      this.fx.push(['will', pl.id]);
    }
    a.hitAt = this.time;
    this.fx.push(['hurt', pl.id, dmg, r2(from.x), r2(from.z)]);
    if (from.dot && this.rnd() < from.dot.chance) a.dots[from.dot.k] = { dmg: dmg * from.dot.dmg, n: from.dot.n, t: 1 };
    if (h.hp <= 0) {
      a.dots = {};
      Object.assign(a, { cry: -99, dance: -99, storm: -99, guard: -99, hide: -99 });
      h.deaths++;
      a.dead = true;
      a.rescue = null;
      // Mitspieler auf den Beinen? Dann bleibt Zeit, sich aufhelfen zu lassen. Das Gold kostet erst das Aufstehen in der Siedlung
      const mates = this.alive().some((p) => p !== pl && Math.hypot(p.p[0] - pl.p[0], p.p[2] - pl.p[2]) < 120);
      a.downTo = mates ? this.time + RESCUE.time : -99;
      this.say(pl, { t: 'heroDown', by: from.name || '', lost: Math.floor(h.gold * DEATH_TAX), help: mates ? RESCUE.time : 0 });
      this.host.notice(mates ? `💀 ${pl.name} liegt am Boden. Hilf schnell auf!` : `💀 ${pl.name} wurde besiegt.`, pl.id);
      for (const m of this.mobs.values()) if (m.target === pl.id) m.target = null;
    }
    this.send(pl);
  }

  /** Gift und Feuer bei Helden und Monstern: einmal je Sekunde; Helden sterben daran nicht */
  tickDots(dt, all) {
    for (const pl of all) {
      const h = this.hero(pl);
      for (const [k, d] of Object.entries(pl.adv.dots)) {
        if ((d.t -= dt) > 0) continue;
        d.t += 1;
        if (h.hp > 1) {
          const n = Math.min(Math.ceil(h.hp) - 1, Math.max(1, Math.round(d.dmg * (1 - (heroStats(h).tal.purge || 0) / 100))));
          h.hp -= n;
          if (n > 0) this.fx.push(['dot', pl.id, n, k]);
        }
        if (--d.n <= 0 || h.hp <= 0) delete pl.adv.dots[k];
      }
    }
    for (const m of [...this.mobs.values()]) {
      // eigenes Gift oder Feuer der Waffe und der Brand des Feuerrubins laufen nebeneinander
      for (const f of ['dot', 'gem']) {
        const d = m[f];
        if (!d || (d.t -= dt) > 0) continue;
        d.t += 1;
        if (--d.n <= 0) m[f] = null;
        this.wound(m, Math.max(1, Math.round(d.dmg)), d.pl, d.k);
      }
    }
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
      need = Math.ceil(h - 0.15),
      Y = Math.floor(y + 0.01);
    for (let k = Y + up; k >= Y - down; k--) {
      if (!this.solid(X, k - 1, Z)) continue;
      for (let i = 0; i < need; i++) if (this.solid(X, k + i, Z) && !(i > 1 && LEAF.has(this.state.world.getBlock(X, k + i, Z)))) return null;
      return FLUID[this.state.world.getBlock(X, k, Z)] ? null : k;
    }
    return null;
  }
  /** Ist neben der Mitte Platz für den breiten Körper? Eine Stufe am Rand stört nicht */
  room(x, y, z, r, h) {
    const w = Math.min(r * 0.7, 1.1),
      top = Math.ceil(h - 0.15);
    for (let X = Math.floor(x - w); X <= Math.floor(x + w); X++)
      for (let Z = Math.floor(z - w); Z <= Math.floor(z + w); Z++) for (let k = 1; k < top; k++) if (this.solid(X, y + k, Z) && !(k > 1 && LEAF.has(this.state.world.getBlock(X, y + k, Z)))) return false;
    return true;
  }
  /** Höhe, in der ein neues Monster an (x, z) stehen kann, oder null: Wand, Wasser oder ein anderes im Weg */
  place(kind, e, level, x, z, y, up, down) {
    const b = mobBody(kind, e, level),
      at = this.floor(x, z, y, b.h, up, down);
    if (at === null || !this.room(x, at, z, b.r, b.h)) return null;
    for (const o of this.mobs.values()) if (Math.abs(o.y - at) < 3 && Math.hypot(o.x - x, o.z - z) < (bodyOf(o).r + b.r) * 0.9) return null;
    return at;
  }
  /** Trifft ein Held auf dieses Monster frei? Bei Riesen reicht es, Beine oder Rumpf zu sehen */
  open(x, y, z, m, b) {
    const from = { x, z },
      n = toBody(m, b, x, z),
      at = { x: x + n.dx, z: z + n.dz };
    return this.sees(from, y, at, m.y + Math.min(1.2, b.h * 0.6)) || (b.h > 2 && this.sees(from, y, at, m.y + b.h * 0.6));
  }
  /** Reicht das Monster in der Höhe an den Helden heran? Große schlagen auch jemanden auf einem Sockel */
  tall(b, dy) {
    return dy > -2.4 && dy < Math.max(2.3, b.h * 0.75 + 0.5);
  }
  sees(a, ya, b, yb) {
    const dx = b.x - a.x,
      dy = yb - ya,
      dz = b.z - a.z,
      d = Math.hypot(dx, dy, dz);
    return d < 0.5 || !raycastVoxel(this.state.world, a.x, ya, a.z, dx / d, dy / d, dz / d, d - 0.3, { pastPlants: true });
  }

  // ------------------------------------------------------------------ Monster

  spawn(kind, x, y, z, level, elite = false) {
    const id = ++this.seq,
      mul = might(this.heads, +elite).hp,
      hp = Math.round(mobHp(kind, level, elite) * mul);
    const m = { id, k: kind, l: level, e: +elite, x, y, z, hx: x, hz: z, yaw: this.rnd() * 6.28, hp, max: hp, s: 'idle', t: this.rnd() * 3, target: null, hate: {}, vx: 0, vz: 0, stun: 0, wait: 0, poise: POISE.max[+elite], poiseAt: -99, broken: -99, mul };
    this.mobs.set(id, m);
    return m;
  }
  /** Angreifer einer Burg kommen schon in größerer Zahl, wenn mehrere sie verteidigen: Nur ihr Anführer wird stärker */
  mightOf(m) {
    return might(m.raid && m.e < 2 ? 1 : this.heads, m.e, m.near);
  }
  /** Schaden eines Treffers */
  dmgOf(m) {
    return mobDmg(m.k, m.l, m.e) * this.mightOf(m).dmg;
  }
  /** Zählt die Helden der Welt; kommt jemand dazu oder geht, werden auch die Gegner in der Nähe stärker oder schwächer */
  muster(n, players = []) {
    n = Math.max(1, n);
    if (n !== this.heads) {
      const more = n > this.heads;
      this.heads = n;
      if (n > 1) this.host.notice(more ? `👥 ${n} Helden in der Welt: Die Gegner werden stärker.` : `👥 Noch ${n} Helden in der Welt: Die Gegner werden schwächer.`);
      else this.host.notice('👤 Ein Held allein: Die Gegner werden schwächer.');
    }
    for (const m of this.mobs.values()) {
      let near = 0;
      for (const p of players) near += Math.abs(p.p[1] - m.y) < 12 && Math.hypot(p.p[0] - m.x, p.p[2] - m.z) < MIGHT_NEAR;
      // mitten im Kampf wird niemand schwächer, nur weil einer zurückweicht
      m.near = m.target ? Math.max(m.near || 1, near) : Math.max(1, near);
      const mul = this.mightOf(m).hp;
      if (mul === m.mul) continue;
      const max = Math.round((m.max * mul) / m.mul);
      m.hp = Math.max(1, (m.hp / m.max) * max);
      m.max = max;
      m.mul = mul;
    }
  }

  populate() {
    const night = dayInfo(this.state.meta.dayTime).night > 0.5;
    const players = this.alive();
    for (const m of [...this.mobs.values()]) if (!players.some((p) => Math.hypot(p.p[0] - m.x, p.p[2] - m.z) < (MOBS[m.k].temper ? HERD.drop : DROP)) || (MOBS[m.k].night && !night && !m.target && !m.crypt)) if (!m.crypt && !m.raid && !m.spot) this.mobs.delete(m.id);
    for (const pl of players) {
      const [px, py, pz] = pl.p;
      if (pl.adv.crypt) continue;
      this.herd(pl, players);
      let near = 0;
      for (const m of this.mobs.values()) if (!m.crypt && !m.raid && !m.spot && !MOBS[m.k].temper) near += Math.hypot(px - m.x, pz - m.z) < 70;
      const mates = players.filter((p) => p !== pl && Math.hypot(p.p[0] - px, p.p[2] - pz) < 60).length;
      if (near >= (PER_PLAYER + PER_MATE * mates) * (night ? 1.4 : 1)) continue;
      const a = this.rnd() * 6.283,
        d = SPAWN[0] + this.rnd() * (SPAWN[1] - SPAWN[0]),
        x = Math.floor(px + Math.sin(a) * d) + 0.5,
        z = Math.floor(pz + Math.cos(a) * d) + 0.5;
      if (this.towns.quiet(x, py, z) || players.some((p) => Math.hypot(p.p[0] - x, p.p[2] - z) < SPAWN[0] - 2)) continue;
      const ground = this.state.world.gen.surfaceTop(Math.floor(px), Math.floor(pz)),
        deep = py < ground - 8;
      // nicht neben einer anderen Gruppe, sonst wird daraus eine Horde
      if (!deep && [...this.mobs.values()].some((m) => !MOBS[m.k].temper && Math.hypot(m.x - x, m.z - z) < APART)) continue;
      const
        // das Level kommt allein aus der Region: Es steigt weder mit dem Helden noch mit der Zeit
        zone = this.towns.sites.regions.at(x, z),
        level = regionLevel(zone, this.rnd(), deep),
        biome = this.state.world.gen.biomes.at(Math.floor(x), Math.floor(z)).id;
      const pool = MONSTERS.map((k) => [k, MOBS[k]]).filter(([, m]) => level >= m.from && (!m.mine || deep) && (!m.night || night) && (!m.biomes || m.biomes.includes(biome)));
      // manche Arten leben vor allem unter Tage, und in den äußeren Regionen machen die einfachen den starken Platz
      // und was schon oft in der Nähe ist, kommt seltener dazu
      const many = {};
      for (const m of this.mobs.values()) if (Math.hypot(px - m.x, pz - m.z) < 70) many[m.k] = (many[m.k] || 0) + 1;
      const weight = ([k, m]) => (m.w * (deep ? m.deep || (m.biomes ? 0.8 : 1) : (m.deep ? 0.5 : 1) * (m.biomes ? 2.6 : !m.home || m.home.includes(biome) ? 1 : AWAY))) / (1 + Math.max(0, level - m.from - 7) * 0.25) / (1 + (many[k] || 0));
      let w = this.rnd() * pool.reduce((s, e) => s + weight(e), 0);
      const kind = pool.find((e) => (w -= weight(e)) < 0)?.[0] || 'slime';
      // an der Oberfläche; ist der Spieler tief unter Tage, auf seiner Höhe in einem Gang
      const top = this.state.world.gen.surfaceTop(Math.floor(x), Math.floor(z)) + 1;
      const elite = level >= 2 && this.rnd() < ELITE.chance,
        y = this.place(kind, elite, level, x, z, deep ? py : top, deep ? 5 : 2, deep ? 8 : 4);
      if (y === null) continue;
      this.spawn(kind, x, y, z, level, elite);
      // viele treten in kleinen Gruppen auf, ein Anführer nie allein
      if (MOBS[kind].pack)
        for (let i = Math.floor(this.rnd() * (MOBS[kind].pack + 1)) + (elite ? 1 : 0); i > 0; i--) {
          const x2 = x + (this.rnd() - 0.5) * 6,
            z2 = z + (this.rnd() - 0.5) * 6,
            l2 = Math.max(MOBS[kind].from, regionLevel(zone, this.rnd(), deep)),
            y2 = this.place(kind, 0, l2, x2, z2, y, 1, 3);
          if (y2 !== null) this.spawn(kind, x2, y2, z2, l2);
        }
    }
  }

  /** Eine Herde des Bioms in die Nähe eines Spielers setzen; alle Tiere haben das Level der Region */
  herd(pl, players) {
    const [px, py, pz] = pl.p,
      gen = this.state.world.gen,
      many = {};
    if (py < gen.surfaceTop(Math.floor(px), Math.floor(pz)) - 8) return;
    let near = 0;
    for (const m of this.mobs.values())
      if (MOBS[m.k].temper && Math.hypot(px - m.x, pz - m.z) < HERD.near) {
        near++;
        many[m.k] = (many[m.k] || 0) + 1;
      }
    if (near >= HERD.max) return;
    // wer gerade erst dazukommt, soll nicht in eine leere Welt schauen
    const [d0, d1] = (pl.adv.herds = (pl.adv.herds || 0) + 1) <= 8 ? HERD.first : HERD.dist,
      a = this.rnd() * 6.283,
      d = d0 + this.rnd() * (d1 - d0),
      x = Math.floor(px + Math.sin(a) * d) + 0.5,
      z = Math.floor(pz + Math.cos(a) * d) + 0.5;
    if (this.towns.quiet(x, py, z) || players.some((p) => Math.hypot(p.p[0] - x, p.p[2] - z) < d0 - 2)) return;
    const biome = gen.biomes.at(Math.floor(x), Math.floor(z)).id,
      zone = this.towns.sites.regions.at(x, z),
      terra = this.state.meta.planet === 'terra',
      pool = Object.entries(BEASTS).filter(([, b]) => zone.hi >= b.from && SPECIES[b.sp].biomes.includes(biome) && !(terra && SPECIES[b.sp].planetOnly));
    const weight = ([k, b]) => TEMPERS[b.temper].w / (1 + (many[k] || 0));
    let w = this.rnd() * pool.reduce((s, e) => s + weight(e), 0);
    const kind = pool.find((e) => (w -= weight(e)) < 0)?.[0];
    if (!kind) return;
    const sp = SPECIES[BEASTS[kind].sp],
      n = Math.min(HERD.group, HERD.max - near, sp.herd[0] + Math.floor(this.rnd() * (sp.herd[1] - sp.herd[0] + 1)));
    for (let i = 0, put = 0; i < n * 3 && put < n; i++) {
      const x2 = x + (i ? (this.rnd() - 0.5) * 11 : 0),
        z2 = z + (i ? (this.rnd() - 0.5) * 11 : 0),
        y = this.stand(kind, x2, z2, gen.surfaceTop(Math.floor(x2), Math.floor(z2)) + 1);
      if (y === null) continue;
      this.spawn(kind, x2, y, z2, Math.max(BEASTS[kind].from, regionLevel(zone, this.rnd())));
      put++;
    }
  }
  /** Höhe, in der dieses Tier an (x, z) stehen kann, oder null (Baum, Wasser, anderes Tier im Weg) */
  stand(kind, x, z, top) {
    const G = this.body,
      s = bodySize(SPECIES[BEASTS[kind].sp]);
    if (this.towns.sites.town(x, z, 2)) return null;
    const y = G.support(x, z, top + 1, s.foot);
    if (y < top - 2 || G.wet(x, z, G.floor(x, z, top + 1)) || !G.fits(x, z, y, s) || !G.clear(x, z, y + 1, s.wide, Math.max(1, s.h - 1))) return null;
    for (const o of this.mobs.values()) if (Math.hypot(o.x - x, o.z - z) < bodyOf(o).r + BEASTS[kind].r) return null;
    return y;
  }

  /** Endgegner auf dem Heimweg: geradeaus, und wenn etwas im Weg steht, auf dem kürzesten freien Weg darum herum */
  goHome(m, dt, back) {
    const go = this.pace(m) * dt;
    let w = m.way;
    if (!w) w = m.way = { best: back, slow: 0, at: null };
    if (back < w.best - 0.3) {
      w.best = back;
      w.slow = 0;
    } else w.slow += dt;
    if (!w.at && w.slow > 0.8) {
      m.field ||= this.homeField(m);
      let near = 4;
      for (const c of m.field.values()) {
        const d = Math.hypot(c.x - m.x, c.z - m.z);
        if (d < near && Math.abs(c.y - m.y) < 3) {
          near = d;
          w.at = c;
        }
      }
      w.stuck = 0;
      m.around = 0;
    }
    let tx = m.hx,
      tz = m.hz;
    if (w.at) {
      if (Math.hypot(w.at.x - m.x, w.at.z - m.z) < 0.35 && w.at.next) {
        w.at = w.at.next;
        w.stuck = 0;
      }
      // klemmt es selbst hier, rückt es auf das freie Feld gleich nebenan
      if ((w.stuck += dt) > 2.5) {
        m.x = w.at.x;
        m.y = w.at.y;
        m.z = w.at.z;
        w.stuck = 0;
      }
      tx = w.at.x;
      tz = w.at.z;
    }
    const dx = tx - m.x,
      dz = tz - m.z,
      d = Math.hypot(dx, dz);
    m.s = 'idle';
    if (d < 0.01) return;
    m.yaw = Math.atan2(dx, dz);
    if (this.step(m, dx, dz, Math.min(go, d))) m.s = 'walk';
  }
  /** Alle Felder der Halle, von denen der Körper zu seinem Platz kommt, jedes mit dem nächsten Schritt dorthin */
  homeField(m) {
    const B = bodyOf(m),
      cell = (X, Z, y, next) => ({ x: X + 0.5, y, z: Z + 0.5, next }),
      X0 = Math.floor(m.hx),
      Z0 = Math.floor(m.hz),
      y0 = this.floor(X0 + 0.5, Z0 + 0.5, m.y, B.h, 4, 6),
      out = new Map();
    if (y0 === null) return out;
    const list = [cell(X0, Z0, y0, null)];
    out.set(X0 + ',' + Z0, list[0]);
    for (const c of list)
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = c.x + ax,
          z = c.z + az,
          k = Math.floor(x) + ',' + Math.floor(z);
        if (out.has(k) || !inDen(m.den, x, z, -B.r * 0.7)) continue;
        const y = this.floor(x, z, c.y, B.h, 3, 1);
        if (y === null || !this.room(x, y, z, B.r, B.h)) continue;
        const n = cell(Math.floor(x), Math.floor(z), y, c);
        out.set(k, n);
        list.push(n);
      }
    return out;
  }

  step(m, dx, dz, dist) {
    const def = MOBS[m.k],
      B = bodyOf(m),
      // durchs Burgtor ducken sich auch die Größten, in Dungeons sind alle Gänge hoch genug
      h = m.raid ? Math.min(B.h, 4) : B.h,
      len = Math.hypot(dx, dz) || 1;
    const go = (ax, az) => {
      const x = m.x + ax,
        z = m.z + az;
      // Siedlungen sind tabu, außer bei einem Überfall
      if (!m.raid && !m.crypt && this.towns.sites.town(x, z)) return false;
      // Endgegner verlassen ihre Halle nicht
      if (m.den && !inDen(m.den, x, z, -B.r * 0.7)) return false;
      const y = def.temper ? this.body.step(m, x, z, bodySize(SPECIES[def.sp])) : this.floor(x, z, m.y, h, 1, 3);
      if (y === null) return false;
      // Kanten: auch vorn am Körper muss Platz sein
      const e = Math.min(B.r, 0.45),
        l = Math.hypot(ax, az) || 1;
      if (!def.temper && this.floor(x + (ax / l) * e, z + (az / l) * e, m.y, h, 1, 3) === null) return false;
      // breite Körper: auch die Schultern müssen durchpassen (steckt es schon fest, darf es sich befreien)
      if (!def.temper && B.r > 0.55 && !this.room(x, y, z, B.r, h) && this.room(m.x, Math.floor(m.y + 0.01), m.z, B.r, h)) return false;
      for (const o of this.mobs.values()) {
        if (o === m) continue;
        const rr = (B.r + bodyOf(o).r) * 0.9,
          d2 = (o.x - x) ** 2 + (o.z - z) ** 2;
        if (d2 < rr * rr && Math.abs(o.y - m.y) < 2 && d2 < (o.x - m.x) ** 2 + (o.z - m.z) ** 2) return false;
      }
      m.x = x;
      m.z = z;
      m.y = y;
      return true;
    };
    const ux = (dx / len) * dist,
      uz = (dz / len) * dist,
      turn = (a) => go(ux * Math.cos(a) - uz * Math.sin(a), ux * Math.sin(a) + uz * Math.cos(a));
    // Endgegner, die sich festgelaufen haben: erst zurück, dann seitlich um das Hindernis herum
    if (m.around > this.time) {
      const a = m.around - this.time > 0.9 ? 2.5 : 1.4;
      if (turn(a * m.side) || turn(-a * m.side)) return true;
    }
    if (go(ux, uz)) return true;
    // seitlich am Hindernis vorbei; die einmal gewählte Seite bleibt eine Weile
    if (!m.side || this.time > m.sideT) {
      m.side = this.rnd() < 0.5 ? 1 : -1;
      m.sideT = this.time + 1.2;
    }
    for (const a of [0.8, 1.5]) for (const s of [m.side, -m.side]) if (turn(a * s)) return true;
    if (m.den && !(m.around > this.time)) {
      m.side = -m.side;
      m.around = m.sideT = this.time + 1.8;
    }
    return false;
  }

  /** Tempo eines Monsters; Frost bremst es */
  pace(m) {
    return MOBS[m.k].speed * (m.cold > this.time ? m.coldK : 1);
  }

  /** ohne die, die gerade im Rauch stehen */
  visible(players) {
    return players.some((p) => p.adv?.hide > this.time) ? players.filter((p) => !(p.adv?.hide > this.time)) : players;
  }
  think(m, dt, players) {
    const def = MOBS[m.k],
      B = bodyOf(m);
    if (m.raid) players = this.towns.foesOf(m, players);
    else if (m.ambush) players = this.towns.escorts.foes(players);
    if (m.mark && this.time > m.mark.to) {
      burstMark(this, m);
      if (!this.mobs.has(m.id)) return;
    }
    // Rauchbombe: Nur Endgegner lassen sich nicht täuschen
    if (m.e < 2) players = this.visible(players);
    // Rückstoß
    if (Math.abs(m.vx) + Math.abs(m.vz) > 0.3) {
      this.step(m, m.vx, m.vz, Math.min(0.45, Math.hypot(m.vx, m.vz) * dt));
      m.vx *= 1 - Math.min(1, dt * 7);
      m.vz *= 1 - Math.min(1, dt * 7);
    }
    if (m.e && m.poise < POISE.max[m.e] && this.time - m.poiseAt > POISE.rest) m.poise = Math.min(POISE.max[m.e], m.poise + POISE.back * dt);
    if (m.stun > 0) {
      m.stun -= dt;
      m.s = 'stun';
      return;
    }
    // abgegraben: herunterfallen
    const below = def.temper ? this.body.support(m.x, m.z, m.y, bodySize(SPECIES[def.sp]).foot) : this.floor(m.x, m.z, m.y, 1, 0, 12);
    if (below !== null && below < m.y) m.y = below;
    const tame = def.temper && def.temper !== 'wild';
    if (tame && this.graze(m, dt, players)) return;
    let pl = m.target && players.find((p) => p.id === m.target);
    // im Rauch aus den Augen verloren: Es steht ratlos da und erholt sich nicht; danach sucht es weiter
    if (!pl && m.lostBy) {
      if (this.time < m.lostTo) {
        m.target = null;
        m.s = 'idle';
        return;
      }
      pl = players.find((p) => p.id === m.lostBy && Math.hypot(p.p[0] - m.x, p.p[2] - m.z) < 16);
      m.target = pl ? pl.id : null;
      m.lostBy = null;
    }
    if (!pl) {
      m.target = null;
      // friedliche und ausgeglichene Tiere suchen sich keine Gegner
      let best = tame ? 0 : m.raid ? 12 : m.den ? m.den.h : def.see;
      for (const p of players) {
        // wer in einer Siedlung steht, ist vor den Monstern draußen sicher
        if (!m.raid && !m.crypt && p.adv?.town) continue;
        if (m.crypt && !p.ally && p.adv.crypt?.key !== m.crypt) continue;
        // wer draußen im Gang steht, lockt den Endgegner nicht wieder an
        if (m.den && !inDen(m.den, p.p[0], p.p[2], 3)) continue;
        const d = Math.hypot(p.p[0] - m.x, p.p[2] - m.z);
        if (d < best && Math.abs(p.p[1] - m.y) < 7 && this.sees(m, m.y + Math.min(EYE, B.h * 0.8), { x: p.p[0], z: p.p[2] }, p.p[1] + 1.4)) {
          best = d;
          m.target = p.id;
          pl = p;
        }
      }
      if (pl && !pl.ally && !tame) {
        if (this.wary(m, pl, best, def, dt)) return;
        this.fx.push(['see', m.id]);
      } else if (m.eye) m.eye = Math.max(0, m.eye - dt * 0.5);
    }
    if (m.den) {
      // wer die Halle verlässt, wird noch kurz erwartet
      m.lost = pl && !inDen(m.den, pl.p[0], pl.p[2], 3) ? (m.lost || 0) + dt : 0;
      if (m.lost > DEN_WAIT) {
        m.target = pl = null;
        m.home = true;
        m.homeT = 0;
        m.way = null;
      }
    }
    if (pl && !m.raid && Math.hypot(m.x - m.hx, m.z - m.hz) > (m.den ? 99 : m.crypt ? 34 : m.spot ? 26 : LEASH)) {
      m.target = pl = null;
      m.home = true;
      if (tame) m.hate = {};
    }
    if (!pl && m.raid) return this.march(m, dt);
    if (!pl || m.home) {
      // umherstreifen oder zurück zum Platz; dabei erholt es sich
      m.hp = Math.min(m.max, m.hp + m.max * 0.08 * dt);
      const back = Math.hypot(m.hx - m.x, m.hz - m.z);
      if (m.home && (back < 3 || (m.homeT = (m.homeT || 0) + dt) > 20)) {
        m.home = false;
        m.homeT = 0;
        m.way = null;
      }
      if (m.home && m.den) return this.goHome(m, dt, back);
      m.t -= dt;
      if (m.t <= 0) {
        m.t = 2 + this.rnd() * 4;
        m.dir = this.rnd() < 0.5 ? null : back > 9 ? Math.atan2(m.hx - m.x, m.hz - m.z) : this.rnd() * 6.283;
      }
      const dir = m.home ? Math.atan2(m.hx - m.x, m.hz - m.z) : m.dir;
      m.s = 'idle';
      if (dir != null) {
        m.yaw = dir;
        if (this.step(m, Math.sin(dir), Math.cos(dir), this.pace(m) * (m.home ? 1 : 0.4) * dt)) m.s = 'walk';
      }
      return;
    }
    const dx = pl.p[0] - m.x,
      dz = pl.p[2] - m.z,
      d = Math.hypot(dx, dz),
      dy = pl.p[1] - m.y,
      // Tiere bleiben eine Körperlänge entfernt, sonst stünde der Kopf im Spieler
      gap = def.temper ? bodySize(SPECIES[def.sp]).wide + 0.55 : B.gap,
      reach = def.temper ? gap + 0.5 : B.reach,
      from = m.y + Math.min(EYE, B.h * 0.75);
    if (m.e === 2 && this.bossMove(m, dt, pl, players, d)) return;
    // Schützen, die das Banner aus den Augen verlieren, ziehen weiter, statt ewig gegen die Mauer zu schießen
    if (pl.heart && def.shot && m.s !== 'wind' && !this.sees(m, from, { x: pl.p[0], z: pl.p[2] }, pl.p[1] + 1.1)) {
      m.target = null;
      return this.march(m, dt);
    }
    if (m.s === 'wind') {
      m.wait -= dt;
      this.lunge(m, dt, def, dx, dz, d, gap + (reach - gap) * 0.35);
      if (m.wait <= 0) {
        m.s = 'hit';
        m.wait = def.every;
        if (def.shot || m.spit) {
          this.shoot({ x: m.x, y: from, z: m.z }, this.ahead(pl, d, def.shot || def.spit), def.shot || def.spit, { mob: m, dmg: this.dmgOf(m) * (m.spit ? 0.6 : 1), l: m.l, name: mobName(m.k, m.e), magic: def.magic, kind: def.missile, dot: def.dot });
          m.spit = false;
        }
        else
          for (const p of players) {
            const ax = p.p[0] - m.x,
              az = p.p[2] - m.z,
              q = Math.hypot(ax, az);
            const off = Math.abs(Math.atan2(Math.sin(Math.atan2(ax, az) - m.yaw), Math.cos(Math.atan2(ax, az) - m.yaw)));
            // ein Schlag auf den Boden trifft rundherum; durch Wände schlägt niemand
            if (q < reach + 0.35 && this.tall(B, p.p[1] - m.y) && (off < ASSAULT.off || def.quake || q < B.r + 0.25) && (p.heart || this.sees(m, from, { x: p.p[0], z: p.p[2] }, p.p[1] + 1.2))) this.hurt(p, this.dmgOf(m), m.l, { x: m.x, z: m.z, name: mobName(m.k, m.e), dot: def.dot });
          }
      }
      return;
    }
    if (m.wait > 0) m.wait -= dt;
    m.yaw = Math.atan2(dx, dz);
    const far = d >= reach,
      clear = pl.heart || ((!far || def.spit || def.rush) && this.sees(m, from, { x: pl.p[0], z: pl.p[2] }, pl.p[1] + 1.2));
    if (far && clear && m.wait <= 0 && this.time > (m.trick || 0)) {
      // aus der Entfernung: Feuer spucken oder losstürmen
      if (def.spit && d > reach + 1.5 && d < 17) {
        m.trick = this.time + 4.5;
        Object.assign(m, { s: 'wind', wait: def.wind, spit: true, stuck: 0 });
        return;
      }
      if (def.rush && d > 5 && d < 14) {
        m.trick = this.time + 7;
        m.rush = this.time + 1.3;
        this.fx.push(['see', m.id]);
      }
    }
    if (!far && (def.shot ? Math.abs(dy) < 9 : this.tall(B, dy)) && clear) {
      if (m.wait <= 0 && !this.turnOf(m, pl, def)) this.prowl(m, dt, dx, dz, d, reach);
      else if (m.wait <= 0) {
        if (pl.adv && !def.shot) pl.adv.pressed = this.time;
        m.s = 'wind';
        m.wait = def.wind;
        m.spit = false;
      } else if (def.shot && d < 6 + B.r) m.s = this.step(m, -dx, -dz, this.pace(m) * 0.7 * dt) ? 'walk' : 'idle';
      // steht der Held schon im Körper: Platz machen
      else if (d < gap - (def.temper ? 0.35 : 0.2)) m.s = this.step(m, -dx, -dz, this.pace(m) * 0.6 * dt) ? 'walk' : 'idle';
      // zwischen zwei Schlägen nachrücken, statt an der Grenze der Reichweite stehen zu bleiben
      else if (!def.temper && !def.shot && d > gap + (reach - gap) * 0.4) m.s = this.step(m, dx, dz, this.pace(m) * 0.6 * dt) ? 'walk' : 'idle';
      else m.s = 'idle';
      m.stuck = 0;
      return;
    }
    const go = Math.min(this.pace(m) * this.hurry(m, dt, def, d, reach) * dt, d - gap),
      [ax, az] = this.flank(m, pl, dx, dz, d, gap);
    // unerreichbar über oder unter ihm zählt auch als festgefahren
    if (go > 0.001 && (this.step(m, ax, az, go) || (ax !== dx && this.step(m, dx, dz, go)))) {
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

  /** So viele Gegner sind schon hinter diesem Helden her; Anführer zählen doppelt */
  crowd(id) {
    let n = 0;
    for (const o of this.mobs.values()) if (o.target === id && !MOBS[o.k].temper) n += o.e ? 2 : 1;
    return n;
  }
  /**
   * Ein Gegner hat einen Helden entdeckt, stürzt sich aber nicht sofort auf ihn: Er schaut erst, und nur wenige greifen
   * gleichzeitig an, die übrigen warten. Wer getroffen wird, wehrt sich immer. @returns {boolean} es bleibt beim Schauen
   */
  wary(m, pl, d, def, dt) {
    if (m.home || m.raid || m.ambush || m.den || m.e === 2) return false;
    const k = ASSAULT;
    m.target = null;
    // im Dungeon kommen sie ohne zu zögern, aber auch dort nicht alle
    m.eye = m.crypt || d < def.see * k.near ? 1 : d < def.see * k.dare ? (m.eye || 0) + dt / k.wary : Math.min(0.5, m.eye || 0);
    if (m.eye >= 1 && this.crowd(pl.id) + (m.e ? 1 : 0) < (m.crypt ? k.crypt : k.crowd)) {
      m.eye = 0;
      m.target = pl.id;
      return false;
    }
    m.s = 'idle';
    m.yaw = Math.atan2(pl.p[0] - m.x, pl.p[2] - m.z);
    // zu nah für jemanden, der noch wartet: einen Schritt zurück
    if (d < 5 && this.step(m, m.x - pl.p[0], m.z - pl.p[2], this.pace(m) * 0.45 * dt)) m.s = 'walk';
    return true;
  }

  /** Ausholen: erst mitdrehen und nachrücken, zuletzt steht die Richtung fest und es springt vor. Eine Rolle oder ein Schritt zur Seite rettet, Rückwärtsgehen nicht */
  lunge(m, dt, def, dx, dz, d, near) {
    if (def.shot || m.spit) return void (m.yaw = Math.atan2(dx, dz));
    const lock = Math.min(ASSAULT.max, Math.max(ASSAULT.min, def.wind * ASSAULT.lock)),
      late = m.wait < lock;
    if (!late) m.yaw = Math.atan2(dx, dz);
    const v = late ? ASSAULT.leap / lock : this.pace(m) * ASSAULT.creep,
      ahead = dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw),
      go = Math.min(v * dt, ahead - near);
    if (go > 0.001 && d > near) this.step(m, Math.sin(m.yaw), Math.cos(m.yaw), go);
  }
  /** Darf es jetzt zuschlagen? Gegen einen Helden holen nur wenige Nahkämpfer gleichzeitig aus, und nie im selben Augenblick */
  turnOf(m, pl, def) {
    if (def.shot || m.e === 2 || !pl.adv) return true;
    if (this.time - (pl.adv.pressed ?? -9) < ASSAULT.gap) return false;
    let n = 0;
    for (const o of this.mobs.values()) if (o !== m && o.s === 'wind' && o.target === m.target && !MOBS[o.k].shot && ++n >= ASSAULT.team) return false;
    return true;
  }
  /** Warten, bis es dran ist: den Helden umkreisen */
  prowl(m, dt, dx, dz, d, reach) {
    const w = m.id & 1 ? 1 : -1,
      out = d < reach * 0.8 ? -0.5 : 0.15;
    m.s = this.step(m, dz * w + dx * out, -dx * w + dz * out, this.pace(m) * 0.5 * dt) ? 'walk' : 'idle';
  }
  /** Mehrere auf denselben Helden kommen von verschiedenen Seiten. @returns {number[]} Richtung */
  flank(m, pl, dx, dz, d, gap) {
    if (!pl.adv || m.e === 2 || MOBS[m.k].shot || d > 12) return [dx, dz];
    let mates = 0;
    for (const o of this.mobs.values()) if (o !== m && o.target === m.target && !MOBS[o.k].shot && Math.hypot(o.x - m.x, o.z - m.z) < 14) mates++;
    if (!mates) return [dx, dz];
    const side = ((m.id % 5) - 2) * 0.55 * Math.min(1, (d - gap) / 3),
      at = Math.atan2(-dx, -dz) + side;
    return [dx + Math.sin(at) * gap, dz + Math.cos(at) * gap];
  }
  /** Wer davonläuft, wird mit einem kurzen Spurt eingeholt. @returns {number} Vielfaches des Tempos */
  hurry(m, dt, def, d, reach) {
    if (m.rush > this.time) return 2.6;
    const k = ASSAULT.dash,
      go = m.dashTo > this.time ? Math.max(1.4, k.speed / def.speed) : 1;
    if (def.shot || m.e === 2) return go;
    if (d < reach + 0.6 || d > 16) m.behind = 0;
    else if ((m.behind = (m.behind || 0) + dt) > 0.5 && !(this.time < m.dashAt)) {
      m.dashAt = this.time + k.every + this.rnd();
      m.dashTo = this.time + k.time;
    }
    return go;
  }
  /** Schützen zielen dorthin, wo der Held gleich ist */
  ahead(pl, d, speed) {
    const v = pl.adv?.run || [0, 0],
      t = (d / speed) * ASSAULT.lead;
    return { x: pl.p[0] + v[0] * t, y: pl.p[1] + 1.1, z: pl.p[2] + v[1] * t };
  }

  /**
   * Friedliche und ausgeglichene Tiere: Wut verraucht nach einer Weile, friedliche laufen vor Spielern davon. Wer beim
   * Fliehen nicht weiterkommt, wehrt sich. @returns {boolean} gerade auf der Flucht
   */
  graze(m, dt, players) {
    const def = MOBS[m.k];
    if (m.target) {
      if (this.time < m.angry || m.s === 'wind') return false;
      m.target = null;
      m.hate = {};
      if (def.temper === 'neutral') m.home = true;
    }
    if (def.temper !== 'calm') return false;
    if (def.shy && !(m.fear?.t > 0.5))
      for (const p of players) if (!p.adv.crypt && Math.abs(p.p[1] - m.y) < 6 && Math.hypot(p.p[0] - m.x, p.p[2] - m.z) < def.shy) m.fear = { id: p.id, t: 2, hit: false };
    const f = m.fear,
      p = f && players.find((q) => q.id === f.id);
    if (!p || (f.t -= dt) <= 0) {
      m.fear = null;
      return false;
    }
    const dx = m.x - p.p[0],
      dz = m.z - p.p[2],
      x = m.x,
      z = m.z;
    // hier ist jetzt sein neuer Platz
    m.hx = m.x;
    m.hz = m.z;
    if (this.step(m, dx, dz, this.pace(m) * (f.hit ? 1 : 0.8) * dt)) {
      m.yaw = Math.atan2(m.x - x, m.z - z);
      m.s = 'walk';
      m.stuck = 0;
    } else {
      m.s = 'idle';
      m.stuck = (m.stuck || 0) + dt;
      // in die Enge getrieben
      if (f.hit && m.stuck > 0.8 && Math.hypot(dx, dz) < 5) this.anger(m, p);
    }
    return true;
  }
  anger(m, pl) {
    if (m.target !== pl.id) this.fx.push(['see', m.id]);
    Object.assign(m, { target: pl.id, angry: this.time + ANGRY, fear: null, home: false, stuck: 0 });
  }
  /** Ein Tier wurde getroffen (left: Leben danach): je nach Gemüt fliehen oder angreifen, die Herde reagiert mit */
  provoke(m, pl, left) {
    const def = MOBS[m.k],
      kin = [...this.mobs.values()].filter((o) => o !== m && o.k === m.k && !o.target && Math.hypot(o.x - m.x, o.z - m.z) < 13);
    if (def.temper === 'neutral') {
      this.anger(m, pl);
      // höchstens zwei Artgenossen helfen, sonst wäre jede große Herde tödlich
      const angry = [...this.mobs.values()].filter((o) => o !== m && o.k === m.k && o.target === pl.id).length;
      for (const o of kin.slice(0, Math.max(0, 2 - angry))) this.anger(o, pl);
      return;
    }
    if (m.target || left < m.max * TURN_AT) this.anger(m, pl);
    else m.fear = { id: pl.id, t: 6, hit: true };
    for (const o of kin) o.fear = { id: pl.id, t: 4, hit: false };
  }

  /** Angreifer einer Burg: durchs Tor zum Banner; hängen geblieben, geht es am Tor weiter */
  march(m, dt) {
    const to = this.towns.goal(m);
    m.s = 'idle';
    if (!to) return;
    const dx = to.x - m.x,
      dz = to.z - m.z;
    m.yaw = Math.atan2(dx, dz);
    if (this.step(m, dx, dz, this.pace(m) * 0.75 * dt)) {
      m.s = 'walk';
      m.stuck = 0;
    } else if ((m.stuck = (m.stuck || 0) + dt) > 5) {
      m.stuck = 0;
      const s = this.towns.raids.get(m.raid).site,
        x = s.gate.x + (this.rnd() - 0.5) * 2,
        z = s.gate.z + 7,
        y = this.floor(x, z, s.gate.y, 1, 2, 3);
      if (y !== null) Object.assign(m, { x, y, z, way: 1 });
    }
  }

  /** Endgegner: besondere Angriffe der Reihe nach, unter halbem Leben schneller. @returns {boolean} gerade beschäftigt */
  bossMove(m, dt, pl, players, d) {
    const list = BOSS_MOVES[m.k] || ['slam'];
    if (m.cast) {
      const c = m.cast,
        mv = MOVES[c.k];
      c.t -= dt;
      m.s = c.k === 'charge' && c.t <= 0 ? 'walk' : 'wind';
      if (c.k === 'charge') {
        if (c.t > 0) return true;
        // Ansturm: geradeaus, trifft jeden auf der Bahn einmal
        // in kleinen Schritten, sonst springt es bei wenig Bildern durch Wände und an Spielern vorbei
        const n = Math.ceil((17 * dt) / 0.45);
        let ok = true;
        m.around = 0;
        for (let i = 0; i < n && ok && c.left > 0; i++) {
          c.left -= (17 * dt) / n;
          ok = this.step(m, Math.sin(c.yaw), Math.cos(c.yaw), (17 * dt) / n);
          for (const p of players)
            if (!c.hit.has(p.id) && Math.hypot(p.p[0] - m.x, p.p[2] - m.z) < c.r && this.tall(bodyOf(m), p.p[1] - m.y)) {
              c.hit.add(p.id);
              this.hurt(p, this.dmgOf(m) * mv.dmg, m.l, { x: m.x, z: m.z, name: mobName(m.k, 2) });
            }
        }
        m.around = 0;
        if (c.left > 0 && ok) return true;
        m.s = 'idle';
      } else if (c.t > 0) return true;
      else {
        m.s = 'hit';
        if (c.k === 'summon') this.summon(m, mv.n);
        else if (c.k === 'volley') this.volley(m, c, mv);
      }
      m.cast = null;
      m.wait = 0.7;
      m.nextMove = mv.cd * (m.hp < m.max * 0.5 ? 0.65 : 1);
      return true;
    }
    if ((m.nextMove = (m.nextMove ?? 3) - dt) > 0 || m.s === 'wind' || d > 18) return false;
    let k = list[(m.moves = (m.moves || 0) + 1) % list.length];
    // Helfer nur, wenn nicht schon genug da sind
    if (k === 'summon' && [...this.mobs.values()].filter((o) => o !== m && Math.hypot(o.x - m.x, o.z - m.z) < 16).length > 5) k = 'slam';
    const mv = MOVES[k],
      R = mv.r + (mv.body ? bodyOf(m).r : 0),
      yaw = Math.atan2(pl.p[0] - m.x, pl.p[2] - m.z),
      hit = new Set(), // überlappende Kreise eines Angriffs treffen jeden nur einmal
      zone = (x, y, z, r, lag = 0) => this.warn({ x, y, z, r, t: r2(mv.wind + lag), dmg: this.dmgOf(m) * mv.dmg, l: m.l, name: mobName(m.k, 2), by: m, dot: mv.dot && MOBS[m.k].dot, once: mv.gap && hit }),
      // Kreis in Richtung w, a Meter vom Rand des Körpers entfernt, auf dem Boden dort; in Wänden keiner
      ring = (w, a, r, lag) => {
        const q = bodyOf(m).r + a,
          x = m.x + Math.sin(w) * q,
          z = m.z + Math.cos(w) * q,
          y = this.floor(x, z, m.y, 1, 2, 3);
        if (y !== null) zone(x, y, z, r, lag);
      };
    m.yaw = yaw;
    m.cast = { k, t: mv.wind, yaw, left: mv.len, r: R, hit };
    if (k === 'slam') zone(m.x, m.y, m.z, R);
    else if (k === 'rain') {
      const l = players.filter((p) => !p.heart && Math.hypot(p.p[0] - m.x, p.p[2] - m.z) < 20);
      for (let i = 0; i < mv.n + l.length - 1; i++) {
        const p = l[i % l.length] || pl,
          off = i < l.length ? 0 : 4.5,
          a = this.rnd() * 6.283;
        zone(p.p[0] + Math.sin(a) * off, p.p[1], p.p[2] + Math.cos(a) * off, mv.r);
      }
    } else if (k === 'rift') for (let i = 0; i < mv.n; i++) ring(yaw, 1 + i * mv.gap, mv.r, i * mv.lag);
    else if (k === 'cross') for (let i = 0; i < mv.n; i++) for (let j = 0; j < 4; j++) ring(yaw + (j * Math.PI) / 2, 1 + i * mv.gap, mv.r, i * mv.lag);
    else if (k === 'ring')
      for (let i = 0; i < mv.n; i++) {
        const a = mv.r + 0.1 + i * mv.gap,
          n = Math.ceil((6.283 * (bodyOf(m).r + a)) / (mv.r * 1.6));
        for (let j = 0; j < n; j++) ring(yaw + (j * 6.283) / n, a, mv.r, i * mv.lag);
      }
    else if (k === 'breath') for (let i = 0; i < mv.n; i++) for (let j = 0; j <= i; j++) ring(yaw + (i ? (j / i - 0.5) * 0.85 : 0), 1 + i * mv.gap, mv.r + i * 0.3, i * mv.lag);
    else if (k === 'volley') Object.assign(m.cast, { x: pl.p[0], y: pl.p[1] + 1.1, z: pl.p[2] });
    else if (k === 'charge') this.fx.push(['lane', r2(m.x), r2(m.y), r2(m.z), r2(yaw), mv.len, r2(R), mv.wind, m.id]);
    this.fx.push(['cast', m.id, k]);
    return true;
  }
  /** Fächer aus Geschossen dorthin, wo der Held beim Ausholen stand; jeden trifft höchstens eines */
  volley(m, c, mv) {
    const def = MOBS[m.k],
      hit = new Set(),
      d = Math.max(3, Math.hypot(c.x - m.x, c.z - m.z)),
      from = { x: m.x, y: m.y + Math.min(EYE, bodyOf(m).h * 0.75), z: m.z };
    for (let i = 0; i < mv.n; i++) {
      const a = c.yaw + (i - (mv.n - 1) / 2) * mv.fan;
      this.shoot(from, { x: m.x + Math.sin(a) * d, y: c.y, z: m.z + Math.cos(a) * d }, def.shot || def.spit || 14, { mob: m, dmg: this.dmgOf(m) * mv.dmg, l: m.l, name: mobName(m.k, 2), magic: true, kind: def.missile, dot: def.dot, once: hit });
    }
  }
  summon(m, n) {
    const pool = HELPERS[m.k] || m.k,
      ring = bodyOf(m).r + 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + this.rnd(),
        x = m.x + Math.sin(a) * ring,
        z = m.z + Math.cos(a) * ring,
        y = this.floor(x, z, m.y, mobBody(pool, 0, m.l).h, 1, 2);
      if (y === null) continue;
      const o = this.spawn(pool, x, y, z, Math.max(1, m.l - 2));
      Object.assign(o, { crypt: m.crypt, raid: m.raid, target: m.target, minion: true, way: 1 });
      this.towns.crypts.get(m.crypt)?.mobs.add(o.id);
      this.towns.raids.get(m.raid)?.mobs.add(o.id);
    }
  }
  /** Fläche ankündigen; nach Ablauf trifft sie alle, die noch darin stehen */
  warn(z) {
    this.zones.push(z);
    this.fx.push(['warn', r2(z.x), r2(z.y), r2(z.z), z.r, z.t, z.by?.id || 0]);
  }
  runZones(dt, players) {
    for (const z of [...this.zones]) {
      if ((z.t -= dt) > 0) continue;
      this.zones.splice(this.zones.indexOf(z), 1);
      this.fx.push(z.trap ? ['trap', r2(z.x), r2(z.y), r2(z.z), z.r, z.trap] : ['boom', r2(z.x), r2(z.y), r2(z.z), z.r]);
      // stirbt der Endgegner vorher, passiert nichts mehr
      if (z.by && !this.mobs.has(z.by.id)) continue;
      const all = z.by?.raid ? this.towns.foesOf(z.by, players) : players;
      for (const p of all) if (Math.hypot(p.p[0] - z.x, p.p[2] - z.z) < z.r + 0.2 && Math.abs(p.p[1] - z.y) < 2.2 && !z.once?.has(p.id)) {
        z.once?.add(p.id);
        this.hurt(p, z.dmg, z.l, { x: z.x, z: z.z, name: z.name, dot: z.dot });
      }
    }
  }

  // ------------------------------------------------------------------ Kampf

  /** factor: Vielfaches des Heldenschadens (Waffe bzw. Fähigkeit) */
  strike(pl, m, factor, { push = 0, stun = 0, dir = null, crit = true, breaks = false, dot = null, back = false, poise = 1, cold = 0 } = {}) {
    const h = this.hero(pl),
      st = heroStats(h),
      T = st.tal;
    const ctr = pl.adv.counter > this.time;
    if (ctr) {
      pl.adv.counter = -99;
      factor *= COUNTER.dmg * (1 + (T.counter || 0) / 100);
    }
    // ein taumelnder Gegner ist offen
    const open = m.broken > this.time,
      dance = pl.adv.dance > this.time;
    if (open) factor *= POISE.more;
    // Dolch in den Rücken
    if (back && dir && Math.cos(Math.atan2(dir[0], dir[1]) - m.yaw) > 0.5) factor *= 2 + (T.back || 0) / 100;
    // gelernte Boni
    if (T.boss && m.e) factor *= 1 + T.boss / 100;
    if (T.open && (open || m.stun > 0)) factor *= 1 + T.open / 100;
    if (T.top && st.kind === 'heavy' && h.hp < st.maxHp / 2) factor *= 1.25;
    if (pl.adv.cry > this.time) factor *= 1 + (st.weapon.skill.might || 0);
    const hid = pl.adv.hide > this.time;
    if (hid) {
      // der erste Treffer aus dem Rauch
      pl.adv.hide = -99;
      factor *= pl.adv.first;
    }
    if (m.mark?.pl === pl) factor *= 1 + m.mark.more;
    const c = ctr || dance || hid || (crit && this.rnd() * 100 < st.crit);
    const n = Math.max(1, Math.round((st.min + this.rnd() * (st.max - st.min)) * factor * (c ? 2 + (T.critDmg || 0) / 100 : 1)));
    if (m.mark?.pl === pl) m.mark.sum += n;
    m.hate[pl.id] = (m.hate[pl.id] || 0) + n;
    m.home = false;
    // wer am meisten Schaden macht, zieht das Monster auf sich
    if (MOBS[m.k].temper && MOBS[m.k].temper !== 'wild') this.provoke(m, pl, m.hp - n);
    else if (!m.target || (m.hate[pl.id] || 0) > (m.hate[m.target] || 0) * 1.25) m.target = pl.id;
    if (!MOBS[m.k].temper) this.alarm(m, pl);
    // wer schon ausholt, lässt sich nur von schweren Waffen beirren
    if (dir && push && (m.s !== 'wind' || breaks || stun)) {
      const k = m.e === 2 ? 0 : push / (m.e ? 2.2 : 1) / (MOBS[m.k].hp > 2 ? 2 : 1);
      m.vx += dir[0] * k;
      m.vz += dir[1] * k;
    }
    if (stun && m.e < 2) m.stun = Math.max(m.stun, m.e ? stun * 0.5 : stun);
    // schwere Treffer bringen Gegner aus dem Takt
    if (breaks && m.s === 'wind' && m.e < 2 && !(this.time < m.firm)) {
      m.firm = this.time + 4;
      m.s = 'idle';
      m.wait = MOBS[m.k].every;
      m.stun = Math.max(m.stun, 0.35);
    }
    if (dot && this.rnd() < dot.chance) m.dot = { k: dot.k, dmg: n * dot.dmg, n: dot.n, t: 1, pl };
    if (cold) chill(this, m, cold);
    // Edelstein in der Waffe
    const gem = h.gear.weapon.g?.k,
      power = gemPower(h.gear.weapon, gem);
    if (gem === 'fire' && this.rnd() < power) m.gem = { k: 'burn', dmg: n * GEM_BURN.dmg, n: GEM_BURN.n, t: 1, pl };
    if (gem === 'ice') {
      if (!(m.cold > this.time)) this.fx.push(['cold', m.id]);
      m.cold = this.time + GEM_COLD;
      m.coldK = 1 - power * (m.e === 2 ? 0.5 : 1);
    }
    const leech = (dance ? n * st.weapon.ult.dance : 0) + (gem === 'blood' ? Math.min(n * power, st.maxHp * GEM_LEECH) : 0);
    if (leech && h.hp > 0 && h.hp < st.maxHp) {
      h.hp = Math.min(st.maxHp, h.hp + leech);
      pl.adv.dirty = true;
    }
    this.fx.push(['hit', m.id, n, c ? 1 : 0, pl.id, open ? 1 : 0]);
    this.wound(m, n, null);
    if (!this.mobs.has(m.id)) this.onKill(pl, st);
    if (m.e && !open && this.mobs.has(m.id)) this.shake(m, st.every * st.weapon.stagger * poise + (ctr ? POISE.counter : 0));
  }
  /** Getroffen: Es ruft die übrigen in Sichtweite herbei und stürmt auf Schützen los, sonst ließe sich eine Gruppe gefahrlos einzeln abschießen */
  alarm(m, pl) {
    const k = ASSAULT.storm;
    if (!MOBS[m.k].shot && !(this.time < m.dashAt) && Math.hypot(pl.p[0] - m.x, pl.p[2] - m.z) > k.from + bodyOf(m).r) {
      m.dashAt = this.time + k.every;
      m.dashTo = this.time + k.time;
    }
    if (this.time < m.cried || m.raid || m.ambush) return;
    m.cried = this.time + 1;
    // auch gerufen kommen nicht alle auf einmal
    let room = (m.crypt ? ASSAULT.crypt : ASSAULT.crowd) - this.crowd(pl.id);
    for (const o of this.mobs.values()) {
      if (room <= 0) break;
      if (o === m || o.target || o.den || o.raid || o.ambush || o.crypt !== m.crypt || MOBS[o.k].temper || Math.hypot(o.x - m.x, o.z - m.z) > ASSAULT.alarm || Math.abs(o.y - m.y) > 5) continue;
      if (!this.sees(o, o.y + Math.min(EYE, bodyOf(o).h * 0.8), { x: m.x, z: m.z }, m.y + 1)) continue;
      Object.assign(o, { target: pl.id, home: false, eye: 0 });
      room -= o.e ? 2 : 1;
      this.fx.push(['see', o.id]);
    }
  }
  /** Standfestigkeit abziehen; ist sie weg, taumelt der Gegner und sein angekündigter Angriff fällt aus */
  shake(m, n) {
    m.poise -= n;
    m.poiseAt = this.time;
    if (m.poise > 0) return;
    const t = POISE.time[m.e];
    Object.assign(m, { poise: POISE.max[m.e], stun: t, broken: this.time + t, cast: null, s: 'stun', wait: MOBS[m.k].every });
    this.zones = this.zones.filter((z) => z.by !== m);
    this.fx.push(['break', m.id]);
  }
  /** Talente, die beim Besiegen wirken */
  onKill(pl, st) {
    const h = this.hero(pl),
      a = pl.adv,
      T = st.tal;
    if (T.flow) a.stamina = Math.min(STAMINA.max, a.stamina + T.flow);
    if (T.drain && h.hp > 0 && h.hp < st.maxHp) {
      h.hp = Math.min(st.maxHp, h.hp + (st.maxHp * T.drain) / 100);
      a.dirty = true;
    }
    if (T.top && st.kind === 'dagger') {
      a.specAt = -99;
      this.say(pl, { t: 'heroQuick', k: 'spec' });
    }
  }
  /** Leben abziehen; pl/kind nur bei Gift und Feuer (zeigt eine eigene Zahl) */
  wound(m, n, pl, kind = null) {
    if (!this.mobs.has(m.id)) return;
    m.hp -= n;
    if (kind) {
      if (pl) m.hate[pl.id] = (m.hate[pl.id] || 0) + n;
      this.fx.push(['mdot', m.id, n, kind]);
    }
    if (m.hp <= 0) this.slay(m);
  }

  slay(m) {
    this.mobs.delete(m.id);
    if (m.mark) burstMark(this, m);
    this.fx.push(['die', m.id]);
    const team = this.party().filter((pl) => m.hate[pl.id] || Math.hypot(pl.p[0] - m.x, pl.p[2] - m.z) < 45);
    this.towns.slain(m, team);
    // herbeigerufene Helfer geben weder Erfahrung noch Beute
    if (m.minion) return;
    const T = TEMPERS[MOBS[m.k].temper],
      calm = MOBS[m.k].temper === 'calm';
    for (const pl of team) {
      const h = this.hero(pl);
      const xp = Math.round(mobXp(m.k, m.l, m.e, h.level) * heroStats(h).learn),
        gold = Math.round((2 + m.l * 1.6) * (0.7 + this.rnd() * 0.6) * [1, 5, 14][m.e] * (T?.gold ?? 1) * (1 + heroStats(h).greed / 100));
      h.kills++;
      h.gold += gold;
      this.gainXp(pl, xp);
      const loot = { t: 'loot', xp, gold, x: r2(m.x), y: r2(m.y + 0.6), z: r2(m.z) };
      if (!calm && this.rnd() < (m.e ? 0.8 : 0.16) && h.potions < MAX_POTIONS) {
        h.potions++;
        loot.potion = 1;
      }
      // Tiere geben Fleisch fürs Lagerfeuer
      if (T) h.food.meat += loot.meat = bodyOf(m).r > 0.55 || m.e ? 2 : 1;
      if (m.e === 1 && this.rnd() < GEM_DROP) h.gems[(loot.gem = rollGem(this.rnd))]++;
      // friedliche Tiere tragen keine Ausrüstung bei sich
      if (!calm) h.dry++;
      if (!calm && (this.rnd() < (m.e ? 1 : 0.17) || h.dry >= DRY_MAX(h.level))) {
        h.dry = 0;
        // am Anfang zuerst Rüstung für leere Plätze, damit sich niemand lange im Hemd durchschlägt
        const empty = h.level < 6 ? ['chest', 'helmet', 'legs', 'boots', 'gloves'].filter((s) => !h.gear[s] && !h.bag.some((b) => b.s === s)) : [];
        const it = makeItem(this.rnd, empty.length ? Math.min(h.level, lootLevel(m.l, h.level)) : lootLevel(m.l, h.level), { luck: m.e ? 2.4 : 1, slot: empty.length && this.rnd() < 0.75 ? empty[0] : null });
        if (h.bag.length < BAG_SIZE) {
          h.bag.push(it);
          loot.item = it;
        } else {
          const g = itemGold(it);
          h.gold += g;
          loot.sold = [itemName(it), g];
        }
      }
      this.send(pl);
      this.say(pl, loot);
    }
  }

  /**
   * Nahkampf im Kegel vor dem Spieler: Der Gegner in der Mitte bekommt den vollen Schlag. cleave { n, k }: so viele weitere mit
   * diesem Anteil (ohne: alle zu CLEAVE); all: jeder voll
   */
  melee(pl, look, range, arc, dmg, { cleave = null, all = false, once = null, ...o } = {}) {
    const [px, py, pz] = pl.p,
      found = [];
    for (const m of [...this.mobs.values()]) {
      if (!this.mobs.has(m.id) || once?.has(m.id)) continue;
      const b = bodyOf(m),
        { dx, dz, d } = toBody(m, b, px, pz);
      if (d - b.r > range || m.y - py > 2.6 || py - m.y > b.h + 1) continue;
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - look), Math.cos(Math.atan2(dx, dz) - look)));
      if (d > Math.max(0.9, b.r) && off > arc + Math.atan2(b.r, d)) continue;
      if (!this.open(px, py + 1.4, pz, m, b)) continue;
      found.push({ m, dir: d > 0.1 ? [dx / d, dz / d] : [Math.sin(look), Math.cos(look)], rank: off * 1.4 + Math.max(0, d - b.r) * 0.35 });
    }
    found.sort((p, q) => p.rank - q.rank);
    const hits = cleave ? found.slice(0, 1 + cleave.n) : found;
    hits.forEach(({ m, dir }, i) => {
      once?.add(m.id);
      if (!i || all) return this.strike(pl, m, dmg, { ...o, dir });
      // gestreift: weniger Schaden, bei normalen Schlägen auch kein Stoß und keine Wirkung
      const k = cleave ? cleave.k : CLEAVE;
      this.strike(pl, m, dmg * k, { ...o, ...(cleave && { push: 0, breaks: false, dot: null }), poise: (o.poise ?? 1) * k, dir });
    });
    return hits.length;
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

  /** Explosion eines Helden: trifft alle Monster im Umkreis, das nächste voll */
  blast(pl, x, y, z, r, dmg, { once = null, ...o } = {}, kind = 'fire') {
    this.fx.push(['blast', r2(x), r2(y), r2(z), r, kind]);
    const found = [];
    for (const m of this.mobs.values()) {
      const b = bodyOf(m),
        { dx, dz, d } = toBody(m, b, x, z);
      if (d > r + b.r || y < m.y - 2.5 || y > m.y + b.h + 2.5 || once?.has(m.id)) continue;
      // nicht durch Wände
      if (d > 1 && !this.open(x, y + 0.6, z, m, b)) continue;
      found.push({ m, d, dir: d > 0.1 ? [dx / d, dz / d] : [0, 1] });
    }
    found.sort((p, q) => p.d - q.d);
    found.forEach(({ m, dir }, i) => {
      once?.add(m.id);
      this.strike(pl, m, dmg * (i ? CLEAVE : 1), { ...o, dir });
    });
  }
  /** Stelle am Boden, auf die ein Held zielt: der erste Gegner oder Block in Blickrichtung, höchstens range Meter weit */
  spot(pl, f, range) {
    const [px, py, pz] = pl.p,
      s = { x: px, y: py + 1.5, z: pz };
    for (let d = 0; d < range; d += 0.4) {
      const x = s.x + f.x * 0.4,
        y = s.y + f.y * 0.4,
        z = s.z + f.z * 0.4;
      if (this.solid(Math.floor(x), Math.floor(y), Math.floor(z))) break;
      Object.assign(s, { x, y, z });
      let m = null;
      for (const o of this.mobs.values()) {
        const b = bodyOf(o);
        if (y > o.y - 0.2 && y < o.y + b.h + 0.3 && toBody(o, b, x, z).d < b.r + 0.4) m = o;
      }
      if (m) return { x: m.x, y: m.y, z: m.z };
    }
    for (let i = 0; i < 24 && !this.solid(Math.floor(s.x), Math.floor(s.y) - 1, Math.floor(s.z)); i++) s.y--;
    return { ...s, y: Math.floor(s.y) };
  }
  /** Fähigkeit, die über eine Weile wirkt; endet mit dem Leben oder einem Waffenwechsel */
  task(pl, { wait = 0, n = 1, every = 0 }, run) {
    this.tasks.push({ pl, w: this.hero(pl).gear.weapon.w, t: wait, n, every, run });
  }
  runTasks(dt) {
    for (const k of [...this.tasks]) {
      const h = this.hero(k.pl);
      let off = h.hp <= 0 || h.gear.weapon.w !== k.w || !this.host.players.has(k.pl.id);
      k.t -= dt;
      while (!off && k.t <= 0) {
        k.run();
        k.t += k.every;
        off = --k.n <= 0;
      }
      if (off) this.tasks.splice(this.tasks.indexOf(k), 1);
    }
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
        const wall = this.solid(Math.floor(s.x), Math.floor(s.y), Math.floor(s.z));
        if (s.left <= 0 || (wall && !s.mob)) gone = true;
        else if (s.mob) {
          // erst der Treffer, dann die Mauer: wer dicht an einer Ecke steht, wäre sonst unverwundbar
          const p = (s.mob.raid ? this.towns.foesOf(s.mob, players) : s.mob.ambush ? this.towns.escorts.foes(players) : players).find((q) => Math.hypot(q.p[0] - s.x, q.p[2] - s.z) < 0.55 && s.y > q.p[1] - 0.1 && s.y < q.p[1] + 1.9);
          if (p) {
            if (!s.once?.has(p.id)) this.hurt(p, s.dmg, s.l, { x: s.mob.x, z: s.mob.z, name: s.name, dot: s.dot });
            s.once?.add(p.id);
            gone = true;
          } else gone = wall;
        } else
          for (const m of this.mobs.values()) {
            const b = bodyOf(m);
            if (s.y < m.y - (s.tall || 0.2) || s.y > m.y + b.h + (s.tall || 0.25) || toBody(m, b, s.x, s.z).d > b.r + (s.wide || 0.25)) continue;
            // oberes Viertel des Körpers: Kopftreffer
            if (s.hits) {
              // Welle: geht durch alle hindurch, trifft jeden einmal
              if (s.hits.has(m.id)) continue;
              s.hits.add(m.id);
              this.strike(s.pl, m, s.dmg * (s.hits.size > 1 ? s.keep || CLEAVE : 1), { push: s.push, dir: [s.vx / speed, s.vz / speed], poise: s.poise });
              continue;
            }
            if (s.boom) {
              gone = true;
              break;
            }
            gone = true;
            // Fächer: Ein einzelner Gegner fängt höchstens zwei Klingen, sonst träfen einen großen alle sieben
            if (s.fan) {
              const n = (s.fan.get(m.id) || 0) + 1;
              s.fan.set(m.id, n);
              if (n > 2) break;
            }
            const head = s.head && s.y > m.y + b.h * 0.74;
            this.strike(s.pl, m, s.dmg * (head ? s.head : 1), { push: s.push, dir: [s.vx / speed, s.vz / speed], dot: s.dot, poise: s.poise, cold: s.cold });
            if (head) this.onHead(s.pl);
            if (s.split && this.rnd() * 100 < s.split) this.leapSpark(s, m);
            break;
          }
      }
      if (gone) {
        this.shots.splice(this.shots.indexOf(s), 1);
        this.fx.push(['end', s.id]);
        if (s.boom) this.blast(s.pl, s.x - (s.vx / speed) * 0.4, s.y - (s.vy / speed) * 0.4, s.z - (s.vz / speed) * 0.4, s.boom, s.dmg, { push: 4, poise: s.poise, dot: s.dot });
      }
    }
  }

  /** Kopftreffer; mit „Jägerblick“ werden alle Abklingzeiten kürzer */
  onHead(pl) {
    this.fx.push(['head', pl.id]);
    const st = heroStats(this.hero(pl));
    if (!st.tal.top || st.kind !== 'bow') return;
    const a = pl.adv;
    a.specAt -= QUICK;
    a.skillAt -= QUICK;
    this.say(pl, { t: 'heroQuick', s: QUICK });
  }
  /** Funkenflug: Der Treffer springt auf den nächsten Gegner über */
  leapSpark(s, m) {
    const o = nearest(this, m, SPLIT.range);
    if (!o) return;
    const at = (q) => [q.x, q.y + bodyOf(q).h * 0.6, q.z].map(r2);
    this.fx.push(['bolt', ...at(m), ...at(o), 1]);
    this.strike(s.pl, o, s.dmg * SPLIT.dmg, { dot: s.dot, poise: 0.5 });
  }

  /** Blickrichtung aus einer Nachricht (Einheitsvektor) oder null */
  aim(msg) {
    const yaw = +msg.yaw,
      pitch = +msg.pitch;
    if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) return null;
    const c = Math.cos(pitch);
    return { yaw, x: Math.sin(yaw) * c, y: -Math.sin(pitch), z: Math.cos(yaw) * c };
  }
  fire(pl, f, turn, dmg, w, o = {}) {
    const s = Math.sin(turn),
      c = Math.cos(turn),
      x = f.x * c + f.z * s,
      z = f.z * c - f.x * s;
    const a = { x: pl.p[0] + x * 0.4, y: pl.p[1] + 1.5 - (o.low || 0), z: pl.p[2] + z * 0.4 };
    this.shoot(a, { x: a.x + x, y: a.y + f.y, z: a.z + z }, o.fast || w.shot, { pl, dmg, push: w.push, range: w.range, kind: w.magic ? 'spark' : 'arrow', head: w.head, dot: w.dot, ...o });
  }

  onAttack(pl, msg) {
    const h = this.hero(pl),
      a = pl.adv,
      f = this.aim(msg),
      st = heroStats(h);
    if (!f || h.hp <= 0 || this.time - a.atkAt < st.every * 0.85 || a.storm > this.time) return;
    // Folge: zählt nur, solange man im Takt bleibt
    a.combo = this.time - a.atkAt < st.every * COMBO.window ? (a.combo % COMBO.n) + 1 : 1;
    a.atkAt = this.time;
    const end = st.kind === 'sword' && a.combo === COMBO.n,
      T = st.tal;
    this.fx.push(['swing', pl.id, end ? 1 : 0]);
    if (st.weapon.shot) {
      this.fire(pl, f, 0, st.weapon.dmg, st.weapon, { split: T.split });
      if (T.twin && this.rnd() * 100 < T.twin) this.fire(pl, f, 0.035, st.weapon.dmg, st.weapon);
    } else this.melee(pl, f.yaw, st.weapon.range + (end ? COMBO.range : 0), st.weapon.arc + (end ? COMBO.arc : 0), st.weapon.dmg * (end ? COMBO.dmg * (1 + (T.third || 0) / 100) : 1), { push: st.weapon.push * (end ? COMBO.push : 1), breaks: st.weapon.breaks || end, dot: st.weapon.dot, back: st.weapon === WEAPONS.dagger, cleave: end ? COMBO.cleave : st.weapon.cleave || { n: 0 } });
    // Schwertmeister: eine kleine Woge läuft dem dritten Schlag voraus
    if (end && T.top) this.fire(pl, { yaw: f.yaw, x: Math.sin(f.yaw), y: 0, z: Math.cos(f.yaw) }, 0, 0.5, st.weapon, { kind: 'wave', range: 7, wide: 1, tall: 1.2, low: 0.3, fast: 19, hits: new Set(), push: 2, poise: 0.5 });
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
    else this.melee(pl, f.yaw, sp.range, sp.arc, sp.dmg, { push: sp.push, stun: sp.stun || 0, poise: 2.5 });
  }

  /** Zweite Fähigkeit der Waffe (ab Level 3) */
  onSkill(pl, msg) {
    const h = this.hero(pl),
      a = pl.adv,
      f = this.aim(msg),
      w = heroStats(h).weapon,
      sk = w.skill;
    if (!f || h.hp <= 0 || h.level < SKILL_LEVEL || this.time - a.skillAt < sk.cd * 0.95 || a.stamina < sk.cost - 3) return;
    a.skillAt = this.time;
    a.stamina = Math.max(0, a.stamina - sk.cost);
    this.fx.push(['skill', pl.id, h.gear.weapon.w]);
    // die Welle läuft flach über den Boden, egal wie steil man schaut
    if (sk.wave) this.fire(pl, { yaw: f.yaw, x: Math.sin(f.yaw), y: 0, z: Math.cos(f.yaw) }, 0, sk.dmg, w, { kind: 'wave', range: sk.wave.range, wide: 1.3, tall: 1.2, low: 0.3, hits: new Set(), poise: 2.5, push: 4, fast: sk.wave.speed });
    else if (sk.cry) {
      a.cry = this.time + CRY.time + (sk.more || 0);
      for (const m of this.mobs.values()) {
        if (Math.hypot(m.x - pl.p[0], m.z - pl.p[2]) > sk.cry || Math.abs(m.y - pl.p[1]) > 5 || (m.crypt && a.crypt?.key !== m.crypt)) continue;
        // wer noch nichts getan hat, hört nur einen lauten Schrei
        if (MOBS[m.k].temper && MOBS[m.k].temper !== 'wild' && !m.target) continue;
        m.hate[pl.id] = Math.max(0, ...Object.values(m.hate)) * 1.4 + 1;
        m.target = pl.id;
        m.home = false;
      }
    } else if (sk.knives) for (let i = 0, fan = new Map(); i < sk.knives; i++) this.fire(pl, f, (i - (sk.knives - 1) / 2) * 0.13, sk.dmg, w, { kind: 'knife', fan, range: sk.range, dot: { ...w.dot, chance: 1 }, poise: 1.2, fast: 26 });
    else if (sk.hail) {
      const s = this.spot(pl, f, w.range),
        k = sk.hail;
      this.fx.push(['area', r2(s.x), r2(s.y), r2(s.z), k.r, k.wait + k.n * k.every, 'hail']);
      this.task(pl, k, () => this.blast(pl, s.x, s.y + 0.4, s.z, k.r, sk.dmg, { poise: 0.8 }, 'hail'));
    } else if (sk.ball) this.fire(pl, f, 0, sk.dmg, w, { kind: 'ball', boom: sk.ball.r, dot: { ...w.dot, chance: 1 }, poise: 3, fast: sk.ball.speed });
  }

  /** Meisterschlag: stark, lädt aber lange (ab Level 6) */
  onUlt(pl, msg) {
    const h = this.hero(pl),
      a = pl.adv,
      f = this.aim(msg),
      w = heroStats(h).weapon,
      u = w.ult;
    if (!f || h.hp <= 0 || h.level < ULT_LEVEL || this.time - a.ultAt < u.cd * 0.97) return;
    a.ultAt = this.time;
    this.fx.push(['ult', pl.id, h.gear.weapon.w]);
    if (u.storm) {
      a.storm = this.time + u.storm.n * u.storm.every;
      this.task(pl, u.storm, () => {
        this.fx.push(['storm', pl.id]);
        this.melee(pl, pl.yaw || 0, u.storm.range, Math.PI, u.storm.dmg, { push: 0.6, all: true });
      });
    } else if (u.quake) this.melee(pl, f.yaw, u.quake.range, Math.PI, u.quake.dmg, { push: u.quake.push, stun: u.quake.stun, poise: 4, all: true });
    else if (u.dance) a.dance = this.time + DANCE.time + (u.more || 0);
    else if (u.volley) this.task(pl, u.volley, () => {
      // folgt dem Blick des Schützen
      const g = this.aim({ yaw: pl.yaw ?? f.yaw, pitch: pl.pitch ?? msg.pitch }) || f;
      for (const t of u.volley.turns) this.fire(pl, g, t, u.volley.dmg, w, { poise: 0.6 });
    });
    else {
      const s = this.spot(pl, f, w.range),
        k = u.meteor;
      this.fx.push(['area', r2(s.x), r2(s.y), r2(s.z), k.r, k.wait, 'meteor']);
      this.task(pl, k, () => this.blast(pl, s.x, s.y + 0.4, s.z, k.r, k.dmg, { push: 9, stun: 1.5, poise: 8, dot: { ...w.dot, chance: 1 } }, 'meteor'));
      if (heroStats(h).tal.top) this.shower(pl, s, k.wait, w);
    }
  }
  /** Meteorschauer: drei kleinere Einschläge rund um den großen */
  shower(pl, s, wait, w) {
    const turn = this.rnd() * 6.283;
    let i = 0;
    this.task(pl, { wait: wait - 0.1, n: 3, every: 0.28 }, () => {
      const a = turn + i++ * 2.094,
        x = s.x + Math.sin(a) * 3.2,
        z = s.z + Math.cos(a) * 3.2,
        y = this.floor(x, z, s.y, 1, 2, 4) ?? s.y;
      this.fx.push(['area', r2(x), r2(y), r2(z), 2.6, 0.7, 'meteor']);
      this.task(pl, { wait: 0.7 }, () => this.blast(pl, x, y + 0.4, z, 2.6, 1.1, { push: 4, poise: 2, dot: { ...w.dot, chance: 1 } }, 'meteor'));
    });
  }

  /** Erlernte Fähigkeit (Talents.js); msg.i: erste oder zweite der Waffe */
  onFeat(pl, msg) {
    const h = this.hero(pl),
      a = pl.adv,
      f = this.aim(msg),
      i = msg.i === 1 ? 1 : 0,
      st = heroStats(h),
      q = st.moves[i];
    if (!q || !f || h.hp <= 0 || this.time - a.featAt[i] < q.cd * 0.95 || a.stamina < q.cost - 3) return;
    // ohne Ziel verpufft nichts: Der Spieler behält Ausdauer und Abklingzeit
    if (FEAT_RUN[q.key](this, pl, f, q, st) === false) return void this.say(pl, { t: 'heroQuick', k: 'feat', i, cost: q.cost });
    a.featAt[i] = this.time;
    a.stamina = Math.max(0, a.stamina - q.cost);
    this.fx.push(['feat', pl.id, q.key]);
  }

  /** Punkt in den Fähigkeitenbaum stecken bzw. einen Baum zurücksetzen */
  onLearn(pl, msg) {
    const h = this.hero(pl),
      t = learn(h, String(msg.k), String(msg.id));
    if (!t) return;
    const was = heroStats(h).maxHp;
    h.talents = t;
    if (h.hp > 0) h.hp = Math.min(heroStats(h).maxHp, h.hp + Math.max(0, heroStats(h).maxHp - was));
    this.send(pl);
  }
  onForget(pl, msg) {
    const h = this.hero(pl),
      a = pl.adv,
      t = forget(h, String(msg.k)),
      price = resetPrice(h.level);
    if (!t) return;
    if (this.time - Math.max(a.hitAt, a.atkAt) < 5) return this.host.fail(pl.id, 'Mitten im Kampf kannst du nicht umlernen.');
    if (h.gold < price) return this.host.fail(pl.id, `Umlernen kostet ${price} Gold.`);
    h.gold -= price;
    h.talents = t;
    Object.assign(a, { guard: -99, hide: -99 });
    h.hp = Math.min(h.hp, heroStats(h).maxHp);
    this.send(pl);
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
    const cost = DODGE.cost - (heroStats(h).tal.roll || 0);
    if (h.hp <= 0 || this.time - a.dodgeAt < DODGE.cd * 0.9 || a.stamina < cost - 3) return;
    a.dodgeAt = this.time;
    a.stamina = Math.max(0, a.stamina - cost);
    a.tired = this.time + DODGE.rest;
    a.safeTo = Math.max(a.safeTo, this.time + DODGE.safe);
  }

  onPotion(pl) {
    const h = this.hero(pl),
      a = pl.adv;
    if (h.hp <= 0 || h.potions < 1 || h.hp >= heroStats(h).maxHp || this.time - a.potionAt < POTION.cd * 0.95) return;
    a.potionAt = this.time;
    h.potions--;
    const st = heroStats(h);
    this.heal(pl, st.maxHp * POTION.heal * (1 + (st.tal.potion || 0) / 100));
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

  /** Ablegen: zurück in die Tasche; ohne Waffe geht niemand los */
  onUnequip(pl, msg) {
    const h = this.hero(pl),
      it = Object.hasOwn(SLOTS, msg.slot) && h.gear[msg.slot];
    if (!it) return;
    if (msg.slot === 'weapon') return this.host.fail(pl.id, 'Eine Waffe brauchst du immer – lege einfach eine andere an.');
    if (h.bag.length >= BAG_SIZE) return this.host.fail(pl.id, 'Deine Tasche ist voll.');
    delete h.gear[msg.slot];
    h.bag.push(it);
    h.hp = Math.min(h.hp, heroStats(h).maxHp);
    this.send(pl);
  }

  /** schwächer als das Angelegte und nicht besonders selten: darf „alles Schwächere“ mitnehmen */
  worse(h, it) {
    const worn = h.gear[it.s];
    return it.r < EPIC && !it.g && worn && (it.s !== 'weapon' || it.w === worn.w) && itemPower(it) <= itemPower(worn);
  }

  /** Verwerten: Stücke aus der Tasche verkaufen (Gold) oder zerlegen (Eisen, Stahl, Titan); all: alles Schwächere */
  onScrap(pl, msg) {
    const h = this.hero(pl);
    const out = h.bag.filter((it) => (msg.all ? this.worse(h, it) : it.id === msg.id));
    if (!out.length) return;
    // zerlegen beim Schmied, verkaufen beim Händler
    if (msg.sell ? !this.towns.npc(pl, msg.npc, 'merchant') : !this.towns.smithNear(pl)) return this.host.fail(pl.id, msg.sell ? 'Verkaufen kannst du nur bei einem Händler.' : 'Zerlegen kann nur ein Schmied.');
    h.bag = h.bag.filter((it) => !out.includes(it));
    const got = { t: 'scrapped', n: out.length };
    // eingesetzte Steine gehen nicht verloren
    for (const it of out) if (it.g) h.gems[it.g.k] += gemsIn(it);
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
    const smith = this.towns.smithNear(pl);
    if (!smith) return this.host.fail(pl.id, 'Dafür brauchst du einen Schmied.');
    if (r > SMITH_MAX[smith.tier]) return this.host.fail(pl.id, 'So etwas Seltenes kann dieser Schmied nicht. Suche eine größere Siedlung.');
    if (h.bag.length >= BAG_SIZE) return this.host.fail(pl.id, 'Deine Tasche ist voll.');
    const cost = craftCost(h.level, r);
    if (!canPay(h.mat, cost)) return this.host.fail(pl.id, 'Dafür fehlt dir Material.');
    for (const k of Object.keys(MATS)) h.mat[k] -= cost[k];
    const it = makeItem(this.rnd, h.level, { slot, weapon: slot === 'weapon' ? msg.w : null, rarity: r, set: msg.set || (slot === 'weapon' ? WEAPONS[msg.w].set : null) });
    h.bag.push(it);
    this.say(pl, { t: 'crafted', item: it });
    this.send(pl);
  }

  /** Edelstein in eine Waffe setzen, eine Stufe weiter schleifen oder alle wieder herauslösen */
  onGem(pl, msg) {
    const h = this.hero(pl),
      it = [h.gear.weapon, ...h.bag].find((x) => x.id === msg.id && x.s === 'weapon');
    if (!it) return;
    if (!this.towns.smithNear(pl)) return this.host.fail(pl.id, 'Dafür brauchst du einen Schmied.');
    if (msg.out) {
      if (!it.g) return;
      const gold = gemOutCost(it);
      if (h.gold < gold) return this.host.fail(pl.id, 'Dafür fehlt dir Gold.');
      h.gold -= gold;
      h.gems[it.g.k] += gemsIn(it);
      delete it.g;
    } else {
      const k = it.g?.k || String(msg.k),
        cost = gemCost(it);
      if (!Object.hasOwn(GEMS, k) || !cost) return;
      if (h.gems[k] < cost.gems) return this.host.fail(pl.id, 'Dafür fehlen dir Edelsteine.');
      if (h.gold < cost.gold) return this.host.fail(pl.id, 'Dafür fehlt dir Gold.');
      h.gems[k] -= cost.gems;
      h.gold -= cost.gold;
      it.g = { k, n: cost.n };
    }
    this.say(pl, { t: 'gemmed', item: it });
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

  onRespawn(pl) {
    const h = this.hero(pl);
    if (h.hp > 0) return;
    h.gold -= Math.floor(h.gold * DEATH_TAX);
    h.hp = Math.round(heroStats(h).maxHp * 0.6);
    pl.adv.dead = false;
    pl.adv.downTo = -99;
    pl.adv.safeTo = this.time + 4;
    const to = h.home || this.state.base.home;
    this.say(pl, { t: 'heroUp', at: [to.x, to.y, to.z, to.yaw] });
    pl.p = [to.x, to.y, to.z];
    this.send(pl);
  }

  /** Einem Mitspieler am Boden aufhelfen: dauert kurz, jeder Treffer und Weggehen brechen es ab */
  onRescue(pl, msg) {
    const o = this.host.players.get(msg.id);
    if (!o || o === pl || !o.adv || this.hero(pl).hp <= 0 || this.hero(o).hp > 0 || this.time > o.adv.downTo || o.adv.rescue || this.apart(pl, o)) return;
    o.adv.rescue = { by: pl.id, t: RESCUE.wait, hit: pl.adv.hitAt };
    // wer gerade aufgerichtet wird, dem läuft die Zeit nicht davon
    o.adv.downTo = Math.max(o.adv.downTo, this.time + RESCUE.wait + 0.5);
    this.fx.push(['rescue', o.id, pl.id, RESCUE.wait]);
  }
  apart(a, b) {
    return Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) > RESCUE.range + 0.6 || Math.abs(a.p[1] - b.p[1]) > 3;
  }
  runRescue(pl, dt) {
    const a = pl.adv,
      r = a.rescue;
    if (!r) return;
    const by = this.host.players.get(r.by),
      h = this.hero(pl);
    if (h.hp > 0) return void (a.rescue = null);
    if (!by?.adv || this.hero(by).hp <= 0 || by.adv.hitAt !== r.hit || this.apart(by, pl)) {
      a.rescue = null;
      this.fx.push(['rescue', pl.id, r.by, 0]);
      return;
    }
    if ((r.t -= dt) > 0) return;
    a.rescue = null;
    a.dead = false;
    a.downTo = -99;
    a.safeTo = this.time + 3;
    h.hp = Math.round(heroStats(h).maxHp * RESCUE.hp);
    this.say(pl, { t: 'heroUp', by: by.name });
    this.host.notice(`🤝 ${by.name} hat ${pl.name} aufgeholfen.`);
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
      case 'hSkill':
        this.onSkill(pl, msg);
        return true;
      case 'hUlt':
        this.onUlt(pl, msg);
        return true;
      case 'hFeat':
        this.onFeat(pl, msg);
        return true;
      case 'hLearn':
        this.onLearn(pl, msg);
        return true;
      case 'hForget':
        this.onForget(pl, msg);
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
      case 'hUnequip':
        this.onUnequip(pl, msg);
        return true;
      case 'hScrap':
        this.onScrap(pl, msg);
        return true;
      case 'hCraft':
        this.onCraft(pl, msg);
        return true;
      case 'hGem':
        if (this.hero(pl).hp > 0) this.onGem(pl, msg);
        return true;
      case 'hRespawn':
        this.onRespawn(pl);
        return true;
      case 'hRescue':
        this.onRescue(pl, msg);
        return true;
    }
    return this.towns.handle(pl, msg);
  }

  // ------------------------------------------------------------------ Takt

  update(dt) {
    dt = Math.min(dt, 0.25);
    this.time += dt;
    const all = [...this.host.players.values()].filter((p) => p.profileId);
    for (const pl of all) {
      const h = this.hero(pl),
        a = pl.adv;
      if (h.meal && h.hp > 0 && (h.meal.left -= dt) <= 0) {
        h.meal = null;
        a.dirty = true;
      }
      for (const k of ['bless', 'rest'])
        if (h[k] && h.hp > 0 && (h[k].left -= dt) <= 0) {
          h[k] = null;
          a.dirty = true;
        }
      // geglättete Laufrichtung, für Schützen; Sprünge durch Kutsche oder Tod zählen nicht
      const [x, , z] = pl.p,
        [lx, lz] = a.last || [x, z],
        k = Math.min(1, dt * 6),
        v = [(x - lx) / dt, (z - lz) / dt];
      a.last = [x, z];
      if (Math.hypot(...v) > 24) a.run = [0, 0];
      else a.run = (a.run || [0, 0]).map((q, i) => q + (v[i] - q) * k);
      const st = heroStats(h);
      if (!(a.tired > this.time)) a.stamina = Math.min(STAMINA.max, a.stamina + STAMINA.regen * st.stam * dt);
      if (h.hp > st.maxHp) h.hp = st.maxHp;
      if (h.hp > 0 && h.hp < st.maxHp) {
        // außerhalb des Kampfes geht es deutlich schneller
        h.hp = Math.min(st.maxHp, h.hp + st.regen * (this.time - a.hitAt > 6 ? 1 + st.maxHp * 0.02 : 0.35) * dt + st.maxHp * st.feed * dt);
      }
    }
    // neue und beigetretene Helden einmal allen melden
    for (const pl of all)
      if (!pl.adv.told) {
        pl.adv.told = true;
        for (const p of all) this.send(p);
        this.towns.sync();
        this.towns.spots.sync();
        this.towns.tellAllPicked(pl);
      }
    for (const pl of all) this.runRescue(pl, dt);
    this.tickDots(dt, all);
    const players = this.alive();
    this.muster(all.length, players);
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.5;
      this.populate();
    }
    this.towns.update(dt, players);
    for (const m of [...this.mobs.values()]) if (this.mobs.has(m.id)) this.think(m, dt, players);
    this.runZones(dt, players);
    this.runTasks(dt);
    for (const pl of all)
      if (pl.adv.dirty) {
        pl.adv.dirty = false;
        this.send(pl);
      }
    this.moveShots(dt, players);
    this.sendT -= dt;
    if (this.sendT > 0) return;
    this.sendT = RATE;
    // zuerst, was geschehen ist, dann der Stand danach: Sonst sind besiegte Monster schon weg, ehe sie umfallen können
    if (this.fx.length) this.host.net.broadcast({ t: 'advFx', l: this.fx.splice(0) }, { includeLocal: true });
    const party = all.map((p) => {
      const h = this.hero(p);
      return [p.id, Math.ceil(h.hp), heroStats(h).maxHp, h.level, Math.round(p.adv.stamina), h.pet || 0, [...Object.keys(p.adv.dots), ...['cry', 'dance', 'guard', 'hide'].filter((k) => p.adv[k] > this.time)].join(), p.adv.counter > this.time ? 1 : 0, h.hp > 0 ? 0 : Math.max(0, Math.ceil(p.adv.downTo - this.time)) || 0];
    });
    for (const pl of all) {
      const l = [];
      for (const m of this.mobs.values()) if (Math.hypot(m.x - pl.p[0], m.z - pl.p[2]) < (MOBS[m.k].temper ? 115 : 80)) l.push([m.id, m.k, m.l, m.e, r2(m.x), r2(m.y), r2(m.z), r2(m.yaw), Math.ceil((m.hp / m.max) * 100), m.s, m.e ? (m.broken > this.time ? -1 : Math.ceil((m.poise / POISE.max[m.e]) * 100)) : 0]);
      this.host.net.sendTo(pl.id, { t: 'mobs', l, party, raid: this.towns.view(pl), esc: this.towns.escorts.view(pl) }, true);
    }
  }
}
