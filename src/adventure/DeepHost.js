/**
 * Dungeons beim Host, Teil 2: Fallen, Geheimkammer und Fundtruhen, das Runenrätsel mit Tor der vier tiefen Dungeons
 * (world/DeepDungeons.js) und der schwere Modus, den man am Blutstein vor jedem Dungeon einschaltet.
 */
import { BLOCK_BY_KEY } from '../world/BlockRegistry.js';
import { RUNES, RUNE_BASE } from './world/DeepDungeons.js';
import { MOBS, MATS, MAX_LEVEL, MAX_POTIONS, makeItem, mobDmg } from './Rules.js';
import { rollGem, BACK } from './Extras.js';

const REACH = 3.6, // so nah muss man an Rune, loser Mauer und Blutstein stehen (m)
  TRAP_SEE = 26, // Fallen lösen nur aus, wenn jemand in der Nähe ist
  TRAP_WARN = 0.95,
  VEIN_BACK = 20 * 60 * 1000; // so lange braucht abgebautes Erz im Bergwerk, bis es nachgewachsen ist (ms)
/** schwerer Modus: Level dazu, Anteil der Anführer unter den Bewohnern */
export const HARD = { level: 4, elite: 0.3 };
const id = (key) => BLOCK_BY_KEY[key].id;
const far = (pl, p) => Math.hypot(p.x - pl.p[0], p.z - pl.p[2]) > REACH || Math.abs(p.y - pl.p[1]) > 3;

export class DeepHost {
  constructor(town) {
    this.w = town;
    this.a = town.a;
    this.host = town.host;
    const meta = town.state.meta;
    /** geöffnete Geheimkammern: key -> { at: Zeitpunkt (ms), by: [Profile] } */
    this.hoards = meta.hoards = Object.fromEntries(Object.entries(meta.hoards || {}).filter(([, v]) => Date.now() - v?.at < BACK && Array.isArray(v.by)));
    /** wann die Erzadern eines Bergwerks zuletzt aufgefüllt wurden: key -> Zeitpunkt (ms) */
    this.veins = meta.veins = Object.fromEntries(Object.entries(meta.veins || {}).filter(([, t]) => Date.now() - t < VEIN_BACK));
  }

  /** Dungeon füllt sich: Tor zu, Runen aus, Mauer ganz */
  reset(c) {
    const d = c.site.dungeon.deep;
    c.traps = null;
    if (!d) return;
    c.runes = 0;
    c.open = false;
    c.found = false;
    for (const [x, y, z] of d.gate) this.put(x, y, z, d.gateBlock);
    for (const [x, y, z] of d.loose) this.put(x, y, z, d.looseBlock);
    d.runes.forEach((_, i) => this.glow(d, i, false));
    const k = c.site.key;
    if (d.ores && !(Date.now() - this.veins[k] < VEIN_BACK)) {
      this.veins[k] = Date.now();
      for (const [x, y, z, key] of d.ores) this.put(x, y, z, key);
    }
  }
  put(x, y, z, key) {
    if (this.w.state.world.getBlock(x, y, z) !== id(key)) this.host.setBlock(x, y, z, id(key));
  }
  glow(d, i, on) {
    const q = d.runes[i];
    this.put(Math.floor(q.x), q.y, Math.floor(q.z), RUNE_BASE[+on]);
  }

  update(dt, players) {
    for (const c of this.w.crypts.values()) {
      const d = c.site.dungeon.deep;
      if (!d || c.done) continue;
      const team = players.filter((p) => p.adv.crypt?.key === c.site.key);
      if (!team.length) continue;
      const T = (c.traps ||= d.traps.map((q) => q.at));
      for (let i = 0; i < T.length; i++) {
        if ((T[i] -= dt) > 0) continue;
        const q = d.traps[i];
        T[i] += q.every;
        if (team.some((p) => Math.hypot(p.p[0] - q.x, p.p[2] - q.z) < TRAP_SEE)) this.trap(c, q);
      }
    }
  }
  /** Falle: Der Boden leuchtet, dann schlägt sie zu */
  trap(c, q, r = q.r) {
    const l = c.site.dungeon.level;
    this.a.warn({ x: q.x, y: q.y, z: q.z, r, t: TRAP_WARN, dmg: mobDmg('orc', l) * 0.8, l, name: 'Eine Falle', trap: c.site.dungeon.deep.trap });
  }

  crypt(pl) {
    const s = pl.adv.crypt || this.w.sites.dungeonAt(...pl.p);
    return s && this.w.crypts.get(s.key);
  }

  /** Runenstein berührt: in der Reihenfolge des Bildes über dem Tor */
  onRune(pl, msg) {
    const c = this.crypt(pl),
      d = c?.site.dungeon.deep,
      q = d?.runes[msg.i];
    if (!q || c.open || far(pl, q)) return;
    if (d.order.indexOf(q.c) < c.runes) return;
    if (d.order[c.runes] !== q.c) {
      d.runes.forEach((_, i) => this.glow(d, i, false));
      c.runes = 0;
      this.a.fx.push(['rune', q.x, q.y, q.z, '#ff4a3a', 0]);
      this.a.say(pl, { t: 'crypt', op: 'rune', ok: false });
      this.trap(c, { x: q.x, y: q.y, z: q.z, r: 3.2 });
      return;
    }
    this.glow(d, msg.i, true);
    c.runes++;
    this.a.fx.push(['rune', q.x, q.y, q.z, RUNES[q.c].color, c.runes]);
    if (c.runes < d.order.length) return;
    c.open = true;
    for (const [x, y, z] of d.gate) this.host.setBlock(x, y, z, 0);
    this.a.fx.push(['gate', d.gateAt.x, d.gateAt.y, d.gateAt.z]);
    for (const p of this.host.players.values()) if (p.adv?.crypt?.key === c.site.key) this.a.say(p, { t: 'crypt', op: 'gate' });
  }

  /** Lose Mauer eindrücken, dahinter steht eine Truhe: für jeden einmal */
  onHoard(pl) {
    const c = this.crypt(pl),
      d = c?.site.dungeon.deep;
    if (!d?.hoard) return;
    const k = c.site.key;
    if (!c.found && !far(pl, d.looseAt)) {
      c.found = true;
      for (const [x, y, z] of d.loose) this.host.setBlock(x, y, z, 0);
      this.a.fx.push(['gate', d.looseAt.x, d.looseAt.y, d.looseAt.z + 1]);
      return;
    }
    if (far(pl, d.hoard)) return;
    if (!this.first(pl, k)) return;
    const h = this.a.hero(pl),
      l = c.site.dungeon.level,
      gem = rollGem(this.a.rnd),
      gold = 60 + l * 14,
      mat = { e: Math.round(l * 0.8), s: Math.round(l * 0.6), t: 1 + Math.floor(l / 20) };
    h.gold += gold;
    h.gems[gem]++;
    for (const m of Object.keys(MATS)) h.mat[m] += mat[m];
    h.potions = Math.min(MAX_POTIONS, h.potions + 1);
    this.a.say(pl, { t: 'crypt', op: 'hoard', gold, gem, mat, potion: 1 });
    this.a.send(pl);
  }

  /** Truhe eines Spielers: leert sie, falls er in letzter Zeit noch nicht dran war */
  first(pl, k) {
    let o = this.hoards[k];
    if (!o || Date.now() - o.at > BACK) o = this.hoards[k] = { at: Date.now(), by: [] };
    if (o.by.includes(pl.profileId)) return !!this.host.fail(pl.id, 'Die Truhe ist leer.');
    o.by.push(pl.profileId);
    return true;
  }

  /** Fundtruhe in einem Nebenraum: Gold und Material, oft ein Trank, manchmal Ausrüstung oder ein Edelstein */
  onFind(pl, msg) {
    const c = this.crypt(pl),
      q = Number.isInteger(msg.i) && c?.site.dungeon.finds[msg.i];
    if (!q || far(pl, q) || !this.first(pl, `${c.site.key}#${msg.i}`)) return;
    const h = this.a.hero(pl),
      rnd = this.a.rnd,
      l = Math.min(h.level + 1, c.site.dungeon.level + 1),
      out = { gold: Math.round((14 + l * 5) * (0.8 + rnd() * 0.5)), mat: { e: 1 + Math.round(l * 0.35), s: Math.round(l * 0.25), t: 0 }, items: [], potion: 0 };
    h.gold += out.gold;
    for (const m of Object.keys(MATS)) h.mat[m] += out.mat[m];
    if (rnd() < 0.5 && h.potions < MAX_POTIONS) h.potions += out.potion = 1;
    if (rnd() < 0.35) out.items.push(this.w.give(pl, makeItem(rnd, l, { luck: 1.4 })));
    else if (rnd() < 0.2) h.gems[(out.gem = rollGem(rnd))]++;
    this.a.say(pl, { t: 'crypt', op: 'find', i: msg.i, ...out });
    this.a.send(pl);
  }

  /** Blutstein vor dem Eingang: schwerer Modus an oder aus, solange niemand unten ist */
  onHard(pl) {
    const c = this.crypt(pl);
    if (!c || far(pl, c.site.dungeon.altar)) return;
    if (this.a.hero(pl).dungeons < 1) return this.host.fail(pl.id, 'Bezwinge zuerst einen Dungeon, dann hört der Blutstein auf dich.');
    if (c.done) return this.host.fail(pl.id, 'Der Dungeon ist leer. Komm später wieder.');
    if (this.w.inside(c)) return this.host.fail(pl.id, 'Das geht nur, solange niemand im Dungeon ist.');
    c.hard = !c.hard;
    if (c.hard) this.w.hard.add(c.site.key);
    else this.w.hard.delete(c.site.key);
    this.w.fill(c);
    this.a.fx.push(['rune', c.site.dungeon.altar.x, c.site.dungeon.altar.y + 1.5, c.site.dungeon.altar.z, '#ff2a4a', c.hard ? 4 : 0]);
    this.host.notice(c.hard ? `💀 ${c.site.name}: schwerer Modus. Gegner sind stärker, die Truhe ist es auch.` : `${c.site.name}: wieder normal schwer.`);
    this.w.sync();
  }

  /** Level und Rang eines Bewohners je nach Schwierigkeit */
  level(c, l) {
    return Math.min(MAX_LEVEL, l + (c.hard ? HARD.level : 0));
  }
  /** passt die Art zum Level? sonst die erste der Bewohner, die passt */
  kind(c, k) {
    const l = c.site.dungeon.level + 3;
    if (MOBS[k].from <= l) return k;
    return c.site.dungeon.spawns.map((q) => q.k).find((o) => MOBS[o].from <= l) || 'goblin';
  }

  handle(pl, msg) {
    if (msg.t === 'hRune') this.onRune(pl, msg);
    else if (msg.t === 'hHoard') this.onHoard(pl);
    else if (msg.t === 'hFind') this.onFind(pl, msg);
    else if (msg.t === 'hHard') this.onHard(pl);
    else return false;
    return true;
  }
}
