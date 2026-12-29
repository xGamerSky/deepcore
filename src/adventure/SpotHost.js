/**
 * Kleine Entdeckungen beim Host (world/Spots.js) und die Behausungen der Goblins, Orks und Oger (world/Lairs.js): Wer sie räumt,
 * darf an die Truhe; wer den Händler rettet, bekommt ein Dankeschön; ein Schrein segnet jeden für eine Weile.
 */
import { MOBS, MATS, MAX_POTIONS, makeItem, xpPay } from './Rules.js';
import { BLESSINGS, BLESS_TIME, SPOT_BACK, SHRINE_REST, rollGem } from './Extras.js';
import { LAIRS } from './world/Lairs.js';

const SEE = 80, // ab hier stehen die Gegner da (m)
  DROP = 120,
  REACH = 4;
/** Wer in einem Lager haust oder einen Wagen überfällt; es zählt, was zum Level passt */
const GANGS = {
  camp: [['goblin', 'goblin', 'archer', 'shaman'], ['bandit', 'bandit', 'archer', 'goblin'], ['orc', 'orc', 'shaman', 'archer'], ['lizard', 'lizard', 'orc', 'shaman'], ['skeleton', 'skeleton', 'knight', 'lich'], ['naga', 'skeleton', 'naga', 'lich'], ['stalker', 'skeleton', 'gargoyle', 'storm']],
  wagon: [['goblin', 'goblin', 'archer'], ['bandit', 'bandit', 'archer'], ['orc', 'bandit', 'orc'], ['skeleton', 'skeleton', 'knight'], ['stalker', 'skeleton', 'skeleton']],
};
const LEAD = { camp: 1, wagon: 0 };
/** Rolle eines Platzes (Lairs.js) -> [Art, Rang]; wer für das Level noch zu stark ist, wird vom einfachen Krieger vertreten */
const ROLE = { w: [null, 0], a: ['archer', 0], s: ['shaman', 0], c: [null, 1], b: [null, 2] };
/**
 * Bewohner einer Behausung bei so vielen Helden in der Nähe: [{ x, y, z, k, e, extra }]. Sind es mehr als Plätze, stellen sich
 * einfache Krieger dazu (extra), sonst verteilen sich die Angriffe und jeder hätte es zusammen leichter als allein.
 */
export function dwellers(site, heroes = 1) {
  const q = LAIRS[site.kind],
    n = Math.min(site.kind === 'ogre_cave' ? site.foes.length : 30, Math.round(q.solo + q.more * (heroes - 1)) + (site.kind === 'ogre_cave' && Math.abs(site.x + site.z) % 5 < 2 ? 1 : 0));
  return Array.from({ length: n }, (_, i) => {
    const f = site.foes[i % site.foes.length];
    if (i >= site.foes.length) return { ...f, t: 'w', k: q.race, e: 0, extra: true };
    const [k, e] = ROLE[f.t];
    return { ...f, k: k && MOBS[k].from <= site.level ? k : q.race, e };
  });
}

/** Bande eines Orts: nur Arten, die auf diesem Level vorkommen */
export function gangOf(site) {
  const fit = GANGS[site.kind].filter((l) => MOBS[l[0]].from <= site.level);
  return (fit[Math.abs(site.x * 7 + site.z) % fit.length] || ['goblin']).filter((k) => MOBS[k].from <= site.level);
}

export class SpotHost {
  constructor(town) {
    this.w = town;
    this.a = town.a;
    this.host = town.host;
    this.on = new Map(); // Orte mit Gegnern: key -> { site, mobs, team }
    const meta = town.state.meta,
      now = Date.now();
    /** key -> { at, by: [Profile, die noch etwas bekommen] } für Lager und Händler, { rest: { Profil: ms } } für Schreine */
    this.done = meta.spots = Object.fromEntries(
      Object.entries(meta.spots || {}).filter(([, v]) => (Array.isArray(v?.by) && now - v.at < SPOT_BACK) || (v?.rest && typeof v.rest === 'object' && Object.values(v.rest).some((t) => now - t < SHRINE_REST))),
    );
  }
  cleared(site) {
    const d = this.done[site.key];
    return !!d && Date.now() - d.at < SPOT_BACK;
  }

  update(players) {
    for (const pl of players)
      for (const { d, site } of [...this.w.sites.around('small', pl.p[0], pl.p[2], SEE), ...this.w.sites.around('lair', pl.p[0], pl.p[2], SEE + 34)]) {
        if (!(GANGS[site.kind] || (LAIRS[site.kind] && d < SEE + site.r - 10)) || this.on.has(site.key) || this.cleared(site)) continue;
        // solange noch jemand mitten im geräumten Lager steht, kommt niemand zurück
        if (this.done[site.key] && players.some((p) => Math.hypot(p.p[0] - site.x, p.p[2] - site.z) < 32 + site.r)) continue;
        this.fill(site, players);
      }
    for (const [k, c] of this.on)
      if (!players.some((p) => Math.hypot(p.p[0] - c.site.x, p.p[2] - c.site.z) < DROP + c.site.r)) {
        for (const id of c.mobs) this.a.mobs.delete(id);
        this.on.delete(k);
      }
  }
  fill(site, players) {
    const s = site.ready(),
      lair = !!LAIRS[s.kind],
      gang = lair ? [] : gangOf(s),
      c = { site: s, mobs: new Set(), team: new Set() },
      near = players.filter((p) => Math.hypot(p.p[0] - s.x, p.p[2] - s.z) < DROP).length,
      n = Math.min(s.foes.length, (s.kind === 'camp' ? 4 : 3) + near),
      list = lair ? dwellers(s, near) : s.foes.slice(0, n).map((at, i) => ({ ...at, k: gang[i % gang.length], e: i < LEAD[s.kind] ? 1 : 0 }));
    delete this.done[s.key];
    for (const { x: x0, y: y0, z: z0, k, e, extra } of list) {
      let x = x0,
        z = z0,
        y = extra ? null : this.a.place(k, e, s.level, x, z, y0, 2, 3);
      // wer dazukommt, sucht sich rund um den Platz die erste freie Stelle
      for (let i = 0; extra && y === null && i < 16; i++) {
        const g = (i / 8) * Math.PI * 2,
          d = i < 8 ? 1.8 : 3;
        x = x0 + Math.sin(g) * d;
        z = z0 + Math.cos(g) * d;
        y = this.a.place(k, e, s.level, x, z, y0, 1, 1);
      }
      if (y === null) continue;
      const m = this.a.spawn(k, x, y, z, s.level, e);
      m.spot = s.key;
      c.mobs.add(m.id);
    }
    if (c.mobs.size) this.on.set(s.key, c);
  }

  /** ein Auftrag führt hierher: Die Bande ist wieder da */
  reset(key) {
    if (this.done[key]) delete this.done[key];
    this.sync();
  }
  /** ein Gegner des Orts ist besiegt: War es der letzte, gehört die Beute allen, die mitgekämpft haben oder dabei stehen */
  slain(m, players) {
    const c = this.on.get(m.spot);
    if (!c) return;
    c.mobs.delete(m.id);
    for (const p of players) c.team.add(p.profileId);
    if (c.mobs.size) return;
    const s = c.site;
    this.on.delete(s.key);
    for (const p of this.host.players.values()) if (p.adv && Math.hypot(p.p[0] - s.x, p.p[2] - s.z) < 28 + s.r) c.team.add(p.profileId);
    this.done[s.key] = { at: Date.now(), by: [...c.team] };
    for (const p of this.host.players.values())
      if (c.team.has(p.profileId)) {
        this.a.say(p, { t: 'spot', op: 'won', kind: s.kind });
        this.w.progress(p, (q) => q.type === 'bounty' && q.what === s.key);
      }
    this.sync();
  }

  onUse(pl) {
    const s = this.w.sites.spotAt(pl.p[0], pl.p[2]);
    if (!s || Math.abs(pl.p[1] - s.y) > 6) return;
    const at = s.ready().chest || s.stone || s.npcs?.[0];
    if (!at || Math.hypot(at.x - pl.p[0], at.z - pl.p[2]) > REACH) return;
    if (s.kind === 'shrine') return this.bless(pl, s);
    if (!this.cleared(s)) return this.host.fail(pl.id, s.kind !== 'wagon' ? 'Besiege zuerst alle Gegner im Lager.' : 'Vertreibe zuerst die Angreifer.');
    const d = this.done[s.key];
    if (!d.by.includes(pl.profileId)) return this.host.fail(pl.id, s.kind !== 'wagon' ? 'Die Truhe ist leer.' : 'Der Händler hat dir schon gedankt.');
    d.by = d.by.filter((id) => id !== pl.profileId);
    const h = this.a.hero(pl),
      l = Math.min(h.level, s.level + 2),
      rnd = this.a.rnd,
      camp = s.kind !== 'wagon',
      q = LAIRS[s.kind] || { loot: 1, items: 1 },
      gold = Math.round((camp ? 24 + l * 9 : 34 + l * 12) * q.loot * (0.9 + rnd() * 0.2)),
      mat = camp ? { e: Math.round((3 + l * 0.8) * q.loot), s: Math.round((1 + l * 0.45) * q.loot), t: l >= 12 ? Math.round(q.loot) : 0 } : null,
      gem = rnd() < (camp ? 0.35 * q.loot : 0.2) ? rollGem(rnd) : null,
      items = Array.from({ length: q.items }, () => this.w.give(pl, makeItem(rnd, l, { luck: (camp ? 1.6 : 1.3) + 0.1 * q.loot, better: 1 }))),
      xp = Math.round(xpPay(l) * 0.12 * q.loot);
    h.gold += gold;
    if (mat) for (const k of Object.keys(MATS)) h.mat[k] += mat[k];
    if (gem) h.gems[gem]++;
    h.potions = Math.min(MAX_POTIONS, h.potions + 1);
    this.a.say(pl, { t: 'spot', op: 'loot', kind: s.kind, gold, mat, gem, potion: 1, items, xp });
    this.a.gainXp(pl, xp);
    this.sync();
    this.a.send(pl);
  }

  bless(pl, s) {
    const d = (this.done[s.key] ||= { rest: {} }),
      left = SHRINE_REST - (Date.now() - (d.rest[pl.profileId] || 0));
    if (left > 0) return this.host.fail(pl.id, `Der Schrein schöpft neue Kraft: noch ${Math.ceil(left / 60000)} min.`);
    d.rest[pl.profileId] = Date.now();
    const h = this.a.hero(pl);
    h.bless = { k: s.bless, left: BLESS_TIME };
    // ein Segen heilt auch
    h.hp = this.a.maxHp(h);
    this.a.fx.push(['rune', s.stone.x, s.stone.y + 1, s.stone.z, BLESSINGS[s.bless].color, 4]);
    this.a.say(pl, { t: 'spot', op: 'bless', k: s.bless });
    this.sync();
    this.a.send(pl);
  }

  sync() {
    this.host.net.broadcast({ t: 'spot', op: 'state', l: this.done }, { includeLocal: true });
  }
}
