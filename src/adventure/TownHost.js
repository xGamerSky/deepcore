/**
 * Abenteuermodus beim Host, Teil 2: Siedlungen, Aufträge, Handel, Fundstellen, Dungeons und Überfälle auf Burgen.
 * Monster, Kampf und Beute einzelner Gegner stehen in AdventureHost.js.
 */
import { BLOCKS } from '../world/BlockRegistry.js';
import {
  COACH_CALM, farePrice, MATS, BAG_SIZE, MAX_POTIONS, RARITIES, heroStats, makeItem, mobHp, mobDmg, mobName, bodyOf, itemGold, potionPrice, xpPay,
} from './Rules.js';
import {
  FOOD, FORAGE_CELL, FORAGE_REACH, FORAGE_PLANTS, forageAt, forageGold, findNpc, offerOf, questDone, questWith, clears, countsFor, MAX_QUESTS, petOf, stockOf, shopPrice, raidFrom,
} from './Quests.js';

import { HomeHost } from './HomeHost.js';
import { FAME, FAME_RAID, FAME_STORY, fairPrice } from './Home.js';
import { STORY } from './Story.js';
import { EscortHost } from './EscortHost.js';
import { SpotHost } from './SpotHost.js';
import { DeepHost, HARD } from './DeepHost.js';
import { DUNGEON_R } from './world/Dungeons.js';
import { MEALS, FIRE_SHARE, canCook, rollGem } from './Extras.js';

const TALK = 6, // so nah muss man einem Bewohner sein (m)
  REGROW = 8 * 60, // Fundstellen wachsen nach (s)
  DUNGEON_BACK = 15 * 60, // Dungeon füllt sich wieder (s)
  RAID_EVERY = [9 * 60, 16 * 60], // Abstand der Überfälle, solange jemand in der Burg ist (s)
  WAVES = [0, 3, 4, 5],
  BREAK = 9; // Pause zwischen den Wellen (s)
/** Angreifer der Burgen: Es zählt die letzte Zeile, die zum Level der Burg passt */
export const RAIDERS = [
  { from: 1, l: ['goblin', 'goblin', 'wolf', 'archer'], boss: 'goblin' },
  { from: 12, l: ['goblin', 'orc', 'archer', 'shaman'], boss: 'orc' },
  { from: 20, l: ['orc', 'orc', 'troll', 'shaman', 'wolf'], boss: 'troll' },
  { from: 28, l: ['orc', 'orc', 'troll', 'bandit', 'shaman'], boss: 'minotaur' },
  { from: 44, l: ['orc', 'knight', 'troll', 'flame', 'shaman'], boss: 'demon' },
  { from: 54, l: ['skeleton', 'skeleton', 'knight', 'mummy', 'lich'], boss: 'lich' },
  { from: 66, l: ['gargoyle', 'skeleton', 'naga', 'skeleton', 'storm'], boss: 'gargoyle' },
  { from: 74, l: ['stalker', 'stalker', 'gargoyle', 'demon', 'storm'], boss: 'stalker' },
];

export class TownHost {
  constructor(adv) {
    this.a = adv;
    this.host = adv.host;
    this.state = adv.state;
    this.sites = this.state.world.gen.sites;
    this.picked = new Map(); // "gx,gz" -> { at: Zeitpunkt, k: Art }
    this.crypts = new Map(); // Dungeons, in deren Nähe jemand ist: key -> { site, mobs, boss, at }
    this.raids = new Map(); // laufende Überfälle: key -> Überfall
    this.calm = new Map(); // Burg -> Sekunden bis zum nächsten Überfall
    this.hard = new Set(); // Dungeons im schweren Modus, auch wenn gerade niemand in der Nähe ist
    this.t = 0;
    /** besiegte Endgegner: key -> { at: Zeitpunkt (ms), by: [Profile, die die Truhe noch öffnen dürfen] } */
    this.cleared = this.state.meta.dungeons = Object.fromEntries(Object.entries(this.state.meta.dungeons || {}).filter(([, v]) => Number.isFinite(v?.at) && Array.isArray(v.by)));
    this.deep = new DeepHost(this);
    this.spots = new SpotHost(this);
    this.escorts = new EscortHost(this);
    this.homes = new HomeHost(this);
  }

  // ------------------------------------------------------------------ Siedlungen

  /** alle Mitspieler: in welcher Siedlung stehen sie gerade? Sie wird zum neuen Zuhause */
  visit(pl) {
    // wer noch lädt, steht für den Host am Startpunkt: Das ist kein Besuch, sonst wäre bei jedem Beitritt das Zuhause weg
    if (pl.loading) return;
    const [x, y, z] = pl.p,
      s = this.sites.town(x, z),
      a = pl.adv;
    a.town = s && y > s.y - 9 ? s : null;
    a.crypt = this.sites.dungeonAt(x, y, z);
    if (!a.town || a.at === s.key) return;
    a.at = s.key;
    const h = this.a.hero(pl),
      at = s.ready().home;
    if (!h.seen.includes(s.key)) {
      h.seen.push(s.key);
      this.a.send(pl);
    }
    // noch besetzt: nach der Befreiung zählt der Besuch
    if (this.taken(s)) return void (a.at = null);
    const was = h.home;
    if (was && Math.hypot(was.x - at.x, was.z - at.z) < 1) return;
    h.home = { x: at.x, y: at.y + 0.05, z: at.z, yaw: at.yaw, n: s.name };
    this.a.say(pl, { t: 'arrive', n: s.name, kind: s.kind, first: !was });
    this.a.send(pl);
  }

  /** Bewohner, mit dem dieser Spieler gerade sprechen kann */
  npc(pl, key, role = null) {
    const f = findNpc(this.sites, key);
    if (!f || Math.hypot(f.npc.x - pl.p[0], f.npc.z - pl.p[2]) > TALK || Math.abs(f.npc.y - pl.p[1]) > 5 || (role && f.npc.role !== role)) return null;
    if (this.taken(f.site)) return void this.host.fail(pl.id, 'Die Burg ist besetzt. Vertreibt zuerst die Angreifer.');
    return f;
  }
  /** Schmied in Reichweite? Sein Rang bestimmt, was er kann */
  smithNear(pl) {
    const s = this.sites.town(pl.p[0], pl.p[2]);
    if (!s || this.taken(s)) return null;
    return (s.ready().npcs || []).some((n) => n.role === 'smith' && Math.hypot(n.x - pl.p[0], n.z - pl.p[2]) < TALK + 2) ? s : null;
  }
  taken(site) {
    return this.raids.get(site.key)?.st === 'lost';
  }

  // ------------------------------------------------------------------ Aufträge

  onQuest(pl, msg) {
    const h = this.a.hero(pl);
    if (msg.op === 'drop') {
      const n = h.quests.length;
      h.quests = h.quests.filter((q) => q.id !== msg.id);
      if (h.quests.length < n) this.a.send(pl);
      return;
    }
    const f = this.npc(pl, msg.npc);
    if (!f) return;
    const key = f.site.key + ':' + f.i,
      open = questWith(h, key, f.npc);
    if (msg.op === 'take') {
      // Überfall abgebrochen (alle waren weg): Der Hauptmann schlägt erneut Alarm
      if (open?.type === 'raid' && open.what === f.site.key && !questDone(open, h) && !this.raids.has(f.site.key)) return void this.startRaid(f.site, 12);
      if (open) return;
      let q = offerOf(this.sites, key, h);
      // nur ein Kopfgeld wartet auf die Suche nach Lagern: Sie jetzt zu Ende zu führen, hält das Spiel kurz an
      if (q?.wait && !f.site.camps) {
        this.sites.campsNear(f.site, 5000);
        q = offerOf(this.sites, key, h);
      }
      if (!q || q.wait) return;
      if (h.quests.length >= MAX_QUESTS) return this.host.fail(pl.id, `Mehr als ${MAX_QUESTS} Aufträge gleichzeitig gehen nicht.`);
      if (q.type === 'escort' && h.quests.some((o) => o.type === 'escort')) return this.host.fail(pl.id, 'Du begleitest schon jemanden.');
      if (q.type === 'bounty') this.spots.reset(q.what);
      if (q.type === 'dungeon' || q.type === 'mine') this.prepare(pl, q);
      if (q.type === 'raid' && q.what === f.site.key) {
        if (this.raids.has(f.site.key)) return this.host.fail(pl.id, 'Die Burg wird bereits angegriffen!');
        this.startRaid(f.site, 12);
      }
      h.quests.push(q);
      this.a.send(pl);
      this.a.say(pl, { t: 'quest', op: 'new', q });
      return;
    }
    if (msg.op !== 'turn' || !open) return;
    if (open.to === key || (open.type !== 'courier' && questDone(open, h))) this.finish(pl, open);
  }
  /**
   * Ein Auftrag führt in einen Dungeon. Wer in der Geschichte dessen Herrn schon besiegt hat, muss nicht noch einmal hinein;
   * sonst zieht sofort wieder jemand ein, falls der Dungeon gerade leer ist und niemand mehr darin steht.
   */
  prepare(pl, q) {
    const h = this.a.hero(pl);
    if (q.story !== undefined && q.theme && h.beaten[q.theme + (q.hard ? '_hard' : '')]) {
      q.have = q.need;
      this.host.net.sendTo(pl.id, { t: 'notice', text: `📜 ${q.boss}: Den hast du schon besiegt! Das zählt für dieses Kapitel.` });
      return;
    }
    const c = this.cleared[q.what],
      on = this.crypts.get(q.what);
    if (!c || (on && this.inside(on))) return;
    delete this.cleared[q.what];
    if (on) {
      on.done = false;
      this.fill(on);
    }
    this.sync();
  }
  /** Auftrag erledigt: Lohn auszahlen, der Auftraggeber hat danach etwas Neues */
  finish(pl, q) {
    const h = this.a.hero(pl);
    if (q.type === 'gather' || q.type === 'pet') h.food[q.what] -= q.need;
    h.quests = h.quests.filter((o) => o !== q);
    // ein Kapitel ändert nichts daran, was dieser Bewohner sonst zu bieten hat
    if (q.story === undefined) h.rounds[q.npc] = (h.rounds[q.npc] || 0) + 1;
    h.done++;
    h.gold += q.gold;
    h.potions = Math.min(MAX_POTIONS, h.potions + (q.potion || 0));
    const got = { t: 'quest', op: 'done', q };
    if (q.item !== undefined) got.item = this.give(pl, makeItem(this.a.rnd, h.level, { rarity: Math.max(q.item, this.luckyRarity(q.item)) }));
    if (q.gems) h.gems[(got.gem = rollGem(this.a.rnd))] += q.gems;
    if (q.pet) h.pick++;
    if (q.story !== undefined && q.story === h.story) {
      const { deed } = STORY[h.story++];
      if (deed) this.host.notice(`👑 ${pl.name} ${deed}!`);
      const next = STORY[h.story];
      got.next = next ? { level: next.level, title: next.title } : null;
    }
    this.a.say(pl, got);
    const fame = FAME[q.type] + (q.story !== undefined ? FAME_STORY : 0);
    this.homes.gain(pl, q.npc.split(':')[0], fame);
    // auch der Empfänger einer Lieferung und das Ziel eines Reisenden merken sich das
    if (q.type === 'courier') this.homes.gain(pl, q.to.split(':')[0], fame);
    if (q.type === 'escort') this.homes.gain(pl, q.what, fame >> 1);
    this.a.gainXp(pl, q.xp);
    this.a.send(pl);
  }
  /** Auftrag gescheitert */
  failQuest(pl, q) {
    const h = this.a.hero(pl);
    h.quests = h.quests.filter((o) => o !== q);
    h.rounds[q.npc] = (h.rounds[q.npc] || 0) + 1;
    this.a.say(pl, { t: 'quest', op: 'fail', q });
    this.a.send(pl);
  }
  /** Ziel eines Auftrags erreicht */
  progress(pl, test) {
    const h = this.a.hero(pl);
    let hit = false;
    for (const q of h.quests)
      if (q.have < q.need && test(q)) {
        q.have++;
        hit = true;
        this.a.say(pl, { t: 'quest', op: 'step', q });
      }
    if (hit) pl.adv.dirty = true;
  }
  /** kleine Aussicht auf eine Stufe mehr */
  luckyRarity(r) {
    return this.a.rnd() < 0.18 ? Math.min(5, r + 1) : r;
  }
  /** Stück in die Tasche; ist sie voll, wird es verkauft. @returns {{item, sold?:number}} */
  give(pl, it) {
    const h = this.a.hero(pl);
    if (h.bag.length < BAG_SIZE) {
      h.bag.push(it);
      return { item: it };
    }
    const g = itemGold(it);
    h.gold += g;
    return { item: it, sold: g };
  }

  /** ein Monster wurde besiegt: Aufträge aller Beteiligten zählen weiter */
  slain(m, players) {
    for (const pl of players) this.progress(pl, (q) => countsFor(q, m));
    const c = m.crypt && this.crypts.get(m.crypt);
    if (c) {
      c.mobs.delete(m.id);
      if (m.e === 2) this.bossDown(c, m, players);
    }
    const r = m.raid && this.raids.get(m.raid);
    if (r) r.mobs.delete(m.id);
    if (m.spot) this.spots.slain(m, players);
  }

  onPickPet(pl, msg) {
    const h = this.a.hero(pl);
    if (msg.op === 'choose') {
      if (h.pick < 1 || !petOf(msg.k) || h.pets.includes(msg.k)) return;
      h.pick--;
      h.pets.push(msg.k);
      h.pet = msg.k;
      this.host.notice(`🐾 ${pl.name} hat einen neuen Begleiter: ${petOf(msg.k).name}`);
    } else {
      if (msg.k !== null && !h.pets.includes(msg.k)) return;
      h.pet = msg.k;
    }
    h.hp = Math.min(h.hp, heroStats(h).maxHp);
    this.a.send(pl);
  }

  // ------------------------------------------------------------------ Handel

  onBuy(pl, msg) {
    const h = this.a.hero(pl),
      f = this.npc(pl, msg.npc, 'merchant');
    if (!f) return;
    if (msg.potion) {
      const n = Math.max(1, Math.min(5, msg.potion | 0)),
        cost = fairPrice(potionPrice(h.level), h, f.site.key) * n;
      if (h.potions + n > MAX_POTIONS) return this.host.fail(pl.id, 'Mehr Heiltränke kannst du nicht tragen.');
      if (h.gold < cost) return this.host.fail(pl.id, 'Dafür fehlt dir Gold.');
      h.gold -= cost;
      h.potions += n;
    } else {
      const stock = stockOf(f.site, h),
        i = msg.i | 0,
        it = stock.items[i];
      if (!it || stock.key !== msg.key) return;
      const cost = fairPrice(shopPrice(it), h, f.site.key);
      if (h.gold < cost) return this.host.fail(pl.id, 'Dafür fehlt dir Gold.');
      if (h.bag.length >= BAG_SIZE) return this.host.fail(pl.id, 'Deine Tasche ist voll.');
      h.gold -= cost;
      h.shop = { key: stock.key, sold: [...(h.shop?.key === stock.key ? h.shop.sold : []), i] };
      const own = { ...it, id: `b${Date.now().toString(36)}${Math.floor(this.a.rnd() * 1e6).toString(36)}` };
      h.bag.push(own);
      // Lücke in der Ausrüstung: gleich anlegen
      if (!h.gear[own.s] && own.l <= h.level) {
        h.bag.pop();
        h.gear[own.s] = own;
      }
      this.a.say(pl, { t: 'bought', item: own });
    }
    this.a.send(pl);
  }
  /** Gesammeltes verkaufen */
  onSellFood(pl, msg) {
    const h = this.a.hero(pl);
    if (!Object.hasOwn(FOOD, String(msg.k)) || !this.npc(pl, msg.npc, 'merchant')) return;
    // was ein offener Auftrag braucht, bleibt im Beutel
    const need = h.quests.reduce((s, q) => s + ((q.type === 'gather' || q.type === 'pet') && q.what === msg.k ? q.need : 0), 0),
      n = Math.max(0, h.food[msg.k] - need);
    if (!n) return this.host.fail(pl.id, 'Das brauchst du noch für einen Auftrag.');
    const gold = n * forageGold(msg.k, h.level);
    h.food[msg.k] -= n;
    h.gold += gold;
    this.a.say(pl, { t: 'scrapped', n, gold });
    this.a.send(pl);
  }

  // ------------------------------------------------------------------ Lagerfeuer

  /** Kochen: Tränke kommen in den Beutel, Gerichte stärken alle am Feuer */
  onCook(pl, msg) {
    const h = this.a.hero(pl),
      k = String(msg.k);
    if (!Object.hasOwn(MEALS, k)) return;
    if (!this.sites.fireAt(...pl.p)) return this.host.fail(pl.id, 'Dafür brauchst du ein Lagerfeuer.');
    const m = MEALS[k];
    if (!canCook(h.food, k)) return this.host.fail(pl.id, 'Dafür fehlen dir Zutaten.');
    if (m.potion && h.potions >= MAX_POTIONS) return this.host.fail(pl.id, 'Mehr Heiltränke kannst du nicht tragen.');
    for (const [f, n] of Object.entries(m.need)) h.food[f] -= n;
    if (m.potion) h.potions += m.potion;
    for (const p of m.add ? this.a.alive() : [pl]) {
      if (p !== pl && Math.hypot(p.p[0] - pl.p[0], p.p[1] - pl.p[1], p.p[2] - pl.p[2]) > FIRE_SHARE) continue;
      const o = this.a.hero(p);
      if (m.add) {
        // mehr Leben durch das Essen ist gleich da
        const was = heroStats(o).maxHp;
        o.meal = { k, left: m.time };
        o.hp = Math.min(heroStats(o).maxHp, o.hp + Math.max(0, heroStats(o).maxHp - was));
      }
      // zuerst der neue Stand, dann die Meldung dazu
      this.a.send(p);
      this.a.say(p, { t: 'cooked', k, by: p === pl ? null : pl.name });
    }
  }

  // ------------------------------------------------------------------ Kutsche

  /** Fahrt zu einer schon besuchten Siedlung */
  onTravel(pl, msg) {
    const h = this.a.hero(pl),
      f = this.npc(pl, msg.npc, 'coachman');
    if (!f || !h.seen.includes(msg.to) || msg.to === f.site.key) return;
    const [x, z] = msg.to.split(',').map(Number),
      to = this.sites.town(x, z);
    if (to?.key !== msg.to) return;
    if (this.raids.has(f.site.key) || this.a.time - pl.adv.hitAt < COACH_CALM) return this.host.fail(pl.id, 'Mitten im Kampf fährt niemand los.');
    if (this.raids.has(to.key)) return this.host.fail(pl.id, `${to.name} wird angegriffen. Dorthin fährt gerade niemand.`);
    if (this.escorts.on.has(pl.profileId)) return this.host.fail(pl.id, 'Du hast jemandem Geleit versprochen: Ihr müsst zu Fuß gehen.');
    const cost = fairPrice(farePrice(Math.hypot(to.x - f.site.x, to.z - f.site.z), h.level), h, f.site.key);
    if (h.gold < cost) return this.host.fail(pl.id, 'Dafür fehlt dir Gold.');
    h.gold -= cost;
    const c = to.ready().npcs.find((n) => n.role === 'coachman');
    // Ausstieg neben dem Kutscher auf der Straße, Blick in den Ort
    pl.p = [c.x - 2, c.y, c.z];
    pl.adv.safeTo = this.a.time + 8;
    this.a.say(pl, { t: 'travel', from: f.site.name, n: to.name, at: [...pl.p, 0] });
    this.a.send(pl);
  }

  // ------------------------------------------------------------------ Fundstellen

  /** Ein Spieler hebt eine Fundstelle auf (Taste E); id: Zelle „gx,gz“ */
  onForage(pl, msg) {
    if (msg.at) return this.pickPlant(pl, msg.at);
    const c = /^(-?\d{1,6}),(-?\d{1,6})$/.exec(String(msg.id));
    if (!c) return;
    const id = c[0],
      [x, y, z] = pl.p;
    // schon leer: Wer später dazukam, hat es vielleicht nicht mitbekommen
    if (this.tellPicked(pl, id)) return;
    // erst der Abstand, dann die Rechnung
    if (Math.hypot((+c[1] + 0.5) * FORAGE_CELL - x, (+c[2] + 0.5) * FORAGE_CELL - z) > FORAGE_CELL) return;
    const f = forageAt(this.state.world.gen, +c[1], +c[2]);
    if (!f || Math.hypot(f.x - x, f.z - z) > FORAGE_REACH + 1 || Math.abs(f.y - y) > 3.2) return;
    this.picked.set(id, { at: this.a.time, k: f.k });
    this.gather(pl, f.k, f.n, { id, left: REGROW });
  }
  /** Diese Fundstelle ist gerade leer: dem Spieler sagen, wie lange noch. @returns {boolean} false: Sie ist voll */
  tellPicked(pl, id) {
    const o = this.picked.get(id),
      left = o ? REGROW - (this.a.time - o.at) : 0;
    if (left > 0) this.a.say(pl, { t: 'picked', id, left, k: o.k });
    else this.picked.delete(id);
    return left > 0;
  }
  /** Neuer Mitspieler: Welche Fundstellen sind gerade leer? */
  tellAllPicked(pl) {
    for (const id of [...this.picked.keys()]) this.tellPicked(pl, id);
  }
  /** einzelner Pilz, der einfach so in der Landschaft steht */
  pickPlant(pl, at) {
    if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isInteger)) return;
    const [x, y, z] = at;
    if (Math.hypot(x + 0.5 - pl.p[0], z + 0.5 - pl.p[2]) > FORAGE_REACH + 1 || Math.abs(y - pl.p[1]) > 3.2) return;
    const key = BLOCKS[this.state.world.getBlock(x, y, z)]?.key;
    if (!Object.hasOwn(FORAGE_PLANTS, String(key))) return;
    this.host.setBlock(x, y, z, 0);
    this.gather(pl, FORAGE_PLANTS[key], 1, { at });
  }
  gather(pl, k, n, where) {
    const h = this.a.hero(pl);
    h.food[k] += n;
    // zuerst der neue Stand, dann die Meldungen dazu
    this.a.send(pl);
    this.host.net.broadcast({ t: 'picked', ...where, by: pl.id, k, n }, { includeLocal: true });
    for (const q of h.quests) if ((q.type === 'gather' || q.type === 'pet') && q.what === k) this.a.say(pl, { t: 'quest', op: 'step', q });
  }

  // ------------------------------------------------------------------ Dungeons

  isCleared(site) {
    const c = this.cleared[site.key];
    return !!c && Date.now() - c.at < DUNGEON_BACK * 1000;
  }

  /** Ist jemand unten? Wer nur am Eingang steht, zählt nicht */
  inside(c) {
    return [...this.host.players.values()].some((p) => p.adv?.crypt?.key === c.site.key && p.p[1] < c.site.y - 1);
  }

  dungeons(players) {
    const seen = new Map();
    // alle in Reichweite, nicht nur der nächste: Zwei können dicht nebeneinander liegen
    for (const pl of players) for (const size of ['start', 'medium', 'mine']) for (const { site } of this.sites.around(size, pl.p[0], pl.p[2], DUNGEON_R + 40)) if (site.kind === 'dungeon') seen.set(site.key, site);
    for (const s of seen.values()) {
      if (this.crypts.has(s.key)) continue;
      const c = { site: s.ready(), mobs: new Set(), boss: null, hard: this.hard.has(s.key) };
      this.crypts.set(s.key, c);
      if (this.isCleared(s)) c.done = true;
      else this.fill(c);
    }
    for (const [k, c] of this.crypts) {
      if (!seen.has(k)) {
        for (const id of c.mobs) this.a.mobs.delete(id);
        this.crypts.delete(k);
      } else if (c.done && !this.isCleared(c.site) && !this.inside(c)) {
        // nach einer Weile zieht wieder jemand ein – aber nie, während noch jemand unten ist
        c.done = false;
        this.fill(c);
      }
    }
  }
  fill(c) {
    const d = c.site.dungeon;
    // wer vom letzten Mal noch da ist, macht Platz
    for (const id of c.mobs) this.a.mobs.delete(id);
    c.mobs.clear();
    if (this.cleared[c.site.key]) {
      delete this.cleared[c.site.key];
      this.sync();
    }
    const put = (at, k, l, e) => {
      const m = this.a.spawn(k, at.x, at.y, at.z, l, e);
      m.crypt = c.site.key;
      c.mobs.add(m.id);
      return m;
    };
    this.deep.reset(c);
    for (const q of d.spawns) put(q, this.deep.kind(c, q.k), this.deep.level(c, d.level + (this.a.rnd() < 0.2 ? 1 : 0)), q.k !== d.boss.k && (q.e || this.a.rnd() < (c.hard ? HARD.elite : 0.08)) ? 1 : 0);
    c.boss = put(d.boss, d.boss.k, this.deep.level(c, d.level + 1), 2);
    c.boss.den = d.boss.den;
  }

  bossDown(c, m, players) {
    const s = c.site;
    c.done = true;
    // das Gefolge ergibt sich
    for (const id of [...c.mobs]) {
      const o = this.a.mobs.get(id);
      if (o && Math.hypot(o.x - s.dungeon.boss.x, o.z - s.dungeon.boss.z) < 22) {
        this.a.mobs.delete(id);
        c.mobs.delete(id);
        this.a.fx.push(['die', id]);
      }
    }
    const team = players.filter((p) => p.adv.crypt?.key === s.key || m.hate[p.id]);
    this.cleared[s.key] = { at: Date.now(), by: team.map((p) => p.profileId), hard: !!c.hard };
    c.hard = false;
    this.hard.delete(s.key);
    for (const pl of team) {
      const h = this.a.hero(pl);
      h.dungeons++;
      h.lately = [s.key, ...h.lately.filter((k) => k !== s.key)].slice(0, 4);
      for (const k of this.cleared[s.key].hard ? [s.theme, `${s.theme}_hard`] : [s.theme]) h.beaten[k] = (h.beaten[k] || 0) + 1;
      for (const q of h.quests)
        if (clears(q, s, this.cleared[s.key].hard) && q.have < q.need) {
          q.have++;
          this.a.say(pl, { t: 'quest', op: 'step', q });
        }
      this.a.say(pl, { t: 'crypt', op: 'won', n: s.name });
      pl.adv.dirty = true;
    }
    this.sync();
    // die Beteiligten sehen es groß, alle anderen als Meldung
    for (const p of this.host.players.values()) if (!team.includes(p)) this.host.net.sendTo(p.id, { t: 'notice', text: `🏆 ${s.name}: ${mobName(m.k, 2)} ist besiegt!` });
  }

  /** Truhe des Endgegners: für jeden Beteiligten einmal. Rüstung seines Levels und Material für den Schmied */
  onChest(pl) {
    const s = this.sites.dungeonAt(...pl.p),
      c = s && this.cleared[s.key],
      at = s?.dungeon.chest;
    if (!s || Math.hypot(at.x - pl.p[0], at.z - pl.p[2]) > 4.5) return;
    if (!c || !this.isCleared(s)) return this.host.fail(pl.id, 'Die Truhe ist versiegelt. Besiege zuerst den Endgegner.');
    if (!c.by.includes(pl.profileId)) return this.host.fail(pl.id, 'Die Truhe ist leer.');
    c.by = c.by.filter((id) => id !== pl.profileId);
    const h = this.a.hero(pl),
      hard = !!c.hard,
      l = Math.min(h.level, s.dungeon.level + 3 + (hard ? HARD.level : 0)),
      rnd = this.a.rnd,
      items = [];
    // ein Rüstungsteil an der schwächsten Stelle, dazu ein beliebiges Stück
    const weak = ['helmet', 'chest', 'gloves', 'legs', 'boots'].sort((x, y) => (h.gear[x] ? h.gear[x].l * RARITIES[h.gear[x].r].mult : 0) - (h.gear[y] ? h.gear[y].l * RARITIES[h.gear[y].r].mult : 0))[0];
    items.push(this.give(pl, makeItem(rnd, l, { slot: weak, rarity: this.luckyRarity((l >= 20 ? 3 : 2) + +hard) })));
    items.push(this.give(pl, makeItem(rnd, l, { luck: hard ? 3.4 : 2.2, better: 1 + +hard })));
    if (hard) items.push(this.give(pl, makeItem(rnd, l, { luck: 2.4, better: 1 })));
    const mat = { e: 6 + Math.round(l * 1.6), s: 2 + Math.round(l * 0.9), t: l >= 8 ? 1 + Math.floor(l / 12) : 0 };
    for (const k of Object.keys(MATS)) h.mat[k] += mat[k];
    const gold = Math.round((40 + l * 22) * (hard ? 1.8 : 1));
    h.gold += gold;
    h.potions = Math.min(MAX_POTIONS, h.potions + 2);
    const gem = rollGem(rnd);
    h.gems[gem] += hard ? 3 : 1;
    this.a.say(pl, { t: 'crypt', op: 'chest', items, mat, gold, potion: 2, gem, gems: hard ? 3 : 1 });
    this.sync();
    this.a.send(pl);
  }
  /** Stand der Dungeons an alle (für Truhen, Karte und den Speicherstand der Mitspieler) */
  sync() {
    const now = Date.now();
    for (const [k, v] of Object.entries(this.cleared)) if (now - v.at > DUNGEON_BACK * 1000) delete this.cleared[k];
    this.host.net.broadcast({ t: 'crypt', op: 'state', l: this.cleared, hard: [...this.hard] }, { includeLocal: true });
  }

  /** In Dungeons erscheinen keine fremden Monster, in Siedlungen gar keine */
  quiet(x, y, z) {
    return !!this.sites.town(x, z, 8) || !!this.sites.spotAt(x, z, 6) || !!this.sites.dungeonAt(x, y, z);
  }

  // ------------------------------------------------------------------ Überfälle

  /** Die Angreifer kommen aus der Region der Burg und haben deren Level; delay: Zeit bis zur ersten Welle */
  startRaid(site, delay = 25) {
    const s = site.ready(),
      l = s.level;
    const r = { site: s, l, st: 'warn', t: delay, wave: 0, waves: WAVES[s.stage] || 3, hp: 1, max: 1, mobs: new Set(), allies: [], team: new Set() };
    r.max = r.hp = Math.round(mobHp('goblin', l) * (9 + s.stage * 4));
    s.npcs.forEach((n, i) => {
      if (n.role !== 'guard') return;
      const hp = Math.round(mobHp('orc', l) * 1.9);
      r.allies.push({ id: `g${i}`, i, ally: r, p: [n.x, n.y, n.z], hx: n.x, hz: n.z, yaw: n.yaw, hp, max: hp, wait: 0, s: 'idle' });
    });
    r.heart = { id: 'heart', ally: r, heart: true, p: [s.heart.x, s.heart.y, s.heart.z] };
    this.raids.set(s.key, r);
    this.host.notice(`🔥 ${s.name} wird angegriffen! Helft den Wachen am Tor.`);
    return r;
  }

  raidWave(r) {
    const s = r.site,
      set = RAIDERS.filter((q) => q.from <= r.l).at(-1),
      team = Math.max(1, r.team.size),
      n = 4 + r.wave + s.stage + (team - 1) * 2,
      last = r.wave === r.waves;
    const put = (k, e) => {
      for (let i = 0; i < 14; i++) {
        // vor dem Tor auf der Straße
        const x = s.gate.x + (this.a.rnd() - 0.5) * 16,
          z = s.gate.z - 3 - this.a.rnd() * (6 + i),
          y = this.a.place(k, e, r.l, x, z, s.gate.y, 3, 6);
        if (y === null) continue;
        const m = this.a.spawn(k, x, y, z, r.l + (last ? 1 : 0), e);
        Object.assign(m, { raid: s.key, yaw: 0, way: 0 });
        r.mobs.add(m.id);
        return m;
      }
      return null;
    };
    for (let i = 0; i < n; i++) put(set.l[Math.floor(this.a.rnd() * set.l.length)], this.a.rnd() < 0.08 + r.wave * 0.03 ? 1 : 0);
    if (last) put(set.boss, 2);
  }

  raidStep(r, dt, players) {
    const s = r.site,
      near = players.filter((p) => Math.hypot(p.p[0] - s.x, p.p[2] - s.z) < s.safe + 45);
    for (const p of near) r.team.add(p.id);
    // niemand mehr da: Der Überfall verläuft sich
    r.lone = near.length ? 0 : (r.lone || 0) + dt;
    if (r.lone > 60) return this.endRaid(r, null);
    if (r.st === 'warn' || r.st === 'pause') {
      if ((r.t -= dt) > 0) return;
      r.st = 'fight';
      r.wave++;
      this.raidWave(r);
      return;
    }
    if (r.st === 'fight') {
      this.guards(r, dt);
      if (r.hp <= 0) {
        r.st = 'lost';
        r.allies = [];
        this.host.notice(`🏴 ${s.name} ist gefallen! Vertreibt die Besatzer, um die Burg zu befreien.`);
        return;
      }
      if (r.mobs.size) return;
      if (r.wave >= r.waves) return this.endRaid(r, true);
      r.st = 'pause';
      r.t = BREAK;
      // Wachen erholen sich, Gefallene kommen zurück
      for (const g of r.allies) g.hp = Math.min(g.max, Math.max(g.hp, 0) + g.max * 0.5);
      return;
    }
    // besetzt: Sind alle Angreifer besiegt, ist die Burg frei
    if (!r.mobs.size) this.endRaid(r, false);
  }

  /** won: true = gehalten, false = zurückerobert, null = abgebrochen */
  endRaid(r, won) {
    const s = r.site;
    this.raids.delete(s.key);
    this.calm.set(s.key, RAID_EVERY[0] + this.a.rnd() * (RAID_EVERY[1] - RAID_EVERY[0]));
    for (const id of r.mobs) this.a.mobs.delete(id);
    if (won === null) return;
    this.host.notice(won ? `🛡️ ${s.name} hält stand! Der Überfall ist abgewehrt.` : `⚔️ ${s.name} ist befreit!`);
    for (const pl of this.a.party()) {
      if (!r.team.has(pl.id) || Math.hypot(pl.p[0] - s.x, pl.p[2] - s.z) > s.safe + 60) continue;
      const h = this.a.hero(pl),
        k = won ? 1 : 0.4,
        gold = Math.round((60 + r.l * 26) * k * (1 + s.stage * 0.25)),
        mat = { e: Math.round((8 + r.l) * k), s: Math.round((2 + r.l * 0.6) * k), t: won && r.l >= 8 ? s.stage : 0 };
      h.gold += gold;
      h.raids++;
      for (const m of Object.keys(MATS)) h.mat[m] += mat[m];
      const items = won ? [this.give(pl, makeItem(this.a.rnd, h.level, { rarity: this.luckyRarity(s.stage > 1 ? 3 : 2) }))] : [];
      for (const q of h.quests)
        if (q.type === 'raid' && q.what === s.key && q.have < q.need) {
          q.have++;
          this.a.say(pl, { t: 'quest', op: 'step', q });
        }
      if (won) this.homes.gain(pl, s.key, FAME_RAID);
      this.a.say(pl, { t: 'raidEnd', won: !!won, gold, mat, items, xp: Math.round(xpPay(h.level) * 0.35 * k) });
      this.a.gainXp(pl, Math.round(xpPay(h.level) * 0.35 * k));
      this.a.send(pl);
    }
  }

  /** Wachen: den nächsten Angreifer in ihrer Nähe stellen, sonst zurück auf den Posten */
  guards(r, dt) {
    for (const g of r.allies) {
      if (g.hp <= 0) continue;
      let foe = null,
        best = 13;
      for (const id of r.mobs) {
        const m = this.a.mobs.get(id);
        if (!m || Math.hypot(m.x - g.hx, m.z - g.hz) > 20) continue;
        const d = Math.hypot(m.x - g.p[0], m.z - g.p[2]);
        if (d < best && Math.abs(m.y - g.p[1]) < 4) [foe, best] = [m, d];
      }
      g.wait -= dt;
      const tx = foe ? foe.x : g.hx,
        tz = foe ? foe.z : g.hz,
        dx = tx - g.p[0],
        dz = tz - g.p[2],
        d = Math.hypot(dx, dz),
        stop = foe ? 1.4 + bodyOf(foe).r : 0.4;
      g.s = 'idle';
      if (d > 0.3) g.yaw = Math.atan2(dx, dz);
      if (d > stop) {
        const k = Math.min(3.6 * dt, d - stop + 0.05) / d,
          x = g.p[0] + dx * k,
          z = g.p[2] + dz * k,
          y = this.a.floor(x, z, g.p[1], 1.8, 1, 3);
        if (y !== null) {
          g.p = [x, y, z];
          g.s = 'walk';
        }
      } else if (foe && g.wait <= 0) {
        g.wait = 1.15;
        g.s = 'hit';
        this.a.wound(foe, Math.round(mobDmg('goblin', r.l) * (0.9 + this.a.rnd() * 0.5)), null);
        if (!foe.target && this.a.mobs.has(foe.id)) foe.target = g.id;
      }
    }
  }
  /** ein Angreifer trifft eine Wache oder das Banner */
  hurtAlly(p, dmg) {
    const r = p.ally;
    if (p.escort) return this.escorts.hurt(p, dmg);
    if (p.heart) r.hp = Math.max(0, r.hp - dmg);
    else p.hp -= dmg;
  }
  /** Ziele eines Angreifers neben den Spielern */
  foesOf(m, players) {
    const r = this.raids.get(m.raid);
    return r ? [...players, ...r.allies.filter((g) => g.hp > 0), r.heart] : players;
  }
  /** nächster Punkt auf dem Weg: Tor, dann Banner */
  goal(m) {
    const r = this.raids.get(m.raid);
    if (!r) return null;
    const s = r.site,
      gate = s.stage ? { x: s.gate.x, z: s.gate.z + 9 } : r.heart;
    if (!m.way && Math.hypot(gate.x - m.x, gate.z - m.z) < 3) m.way = 1;
    if (!m.way && m.z > gate.z) m.way = 1;
    return m.way ? { x: s.heart.x, z: s.heart.z, end: true } : gate;
  }

  /** Überfälle beginnen von selbst, wenn ein erfahrener Held eine Weile in einer Burg ist */
  unrest(players, dt) {
    for (const pl of players) {
      const s = pl.adv.town;
      if (!s?.stage || this.raids.has(s.key) || this.a.hero(pl).level < raidFrom(s)) continue;
      const left = (this.calm.get(s.key) ?? 150 + this.a.rnd() * 240) - dt;
      this.calm.set(s.key, left);
      if (left <= 0) this.startRaid(s);
      return;
    }
  }

  // ------------------------------------------------------------------ Takt und Nachrichten

  update(dt, players) {
    for (const r of [...this.raids.values()]) this.raidStep(r, dt, players);
    this.deep.update(dt, players);
    this.escorts.update(dt, players);
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.25;
    for (const pl of players) {
      this.visit(pl);
      if (pl.adv.town) this.sites.campsNear(pl.adv.town, 6);
    }
    this.dungeons(players);
    this.spots.update(players);
    this.unrest(players, 0.25);
  }

  /** Überfall, den dieser Spieler sieht (für die Anzeige) */
  view(pl) {
    for (const r of this.raids.values()) {
      if (Math.hypot(pl.p[0] - r.site.x, pl.p[2] - r.site.z) > r.site.safe + 70) continue;
      return { k: r.site.key, n: r.site.name, st: r.st, t: Math.ceil(r.t), w: r.wave, ws: r.waves, hp: Math.round((r.hp / r.max) * 100), left: r.mobs.size, g: r.allies.filter((g) => g.hp > 0).map((g) => [g.i, +g.p[0].toFixed(2), +g.p[1].toFixed(2), +g.p[2].toFixed(2), +g.yaw.toFixed(2), Math.round((g.hp / g.max) * 100), g.s]) };
    }
    return null;
  }

  handle(pl, msg) {
    if (this.a.hero(pl).hp <= 0) return ['hQuest', 'hBuy', 'hSellFood', 'hPet', 'hChest', 'hTravel', 'hForage', 'hRescue', 'hCook', 'hRune', 'hHoard', 'hFind', 'hHard', 'hSpot', 'hHouse'].includes(msg.t);
    switch (msg.t) {
      case 'hQuest':
        this.onQuest(pl, msg);
        return true;
      case 'hBuy':
        this.onBuy(pl, msg);
        return true;
      case 'hSellFood':
        this.onSellFood(pl, msg);
        return true;
      case 'hPet':
        this.onPickPet(pl, msg);
        return true;
      case 'hForage':
        this.onForage(pl, msg);
        return true;
      case 'hChest':
        this.onChest(pl);
        return true;
      case 'hCook':
        this.onCook(pl, msg);
        return true;
      case 'hHouse':
        this.homes.handle(pl, msg);
        return true;
      case 'hSpot':
        this.spots.onUse(pl);
        return true;
      case 'hTravel':
        this.onTravel(pl, msg);
        return true;
    }
    return this.deep.handle(pl, msg);
  }
}
