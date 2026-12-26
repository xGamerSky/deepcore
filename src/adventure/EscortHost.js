/**
 * Geleit beim Host: Der Reisende läuft seinem Beschützer hinterher, unterwegs lauern Räuber. Kommt er heil im Ort an, ist der
 * Auftrag erledigt, verliert er alle Leben, ist er gescheitert.
 */
import { mobHp } from './Rules.js';
import { regionLevel } from './Regions.js';
import { gangOf } from './SpotHost.js';

const STOP = 2.6, // so nah läuft er heran (m)
  LOST = 45, // weiter weg: holt den Spieler ein
  HEAL = 6; // so lange nach einem Treffer erholt er sich (s)

export class EscortHost {
  constructor(town) {
    this.w = town;
    this.a = town.a;
    this.host = town.host;
    this.on = new Map(); // Profil -> Reisender
  }

  start(pl, q) {
    const l = q.lvl,
      [x, y, z] = pl.p,
      hp = Math.round(mobHp('orc', l) * 2.4),
      [fx, fz] = q.npc.split(':')[0].split(',').map(Number),
      total = Math.max(60, Math.hypot(q.place.x - fx, q.place.z - fz)),
      left = Math.hypot(q.place.x - x, q.place.z - z) / total;
    // raid: darf durch Siedlungen laufen (AdventureHost.step)
    const e = { id: `e${pl.profileId}`, escort: true, q, p: [x, y, z], b: { k: 'bandit', l: 1, e: 0, raid: 'escort', x, y, z }, hp, max: hp, yaw: pl.yaw || 0, s: 'idle', hitAt: -99, stuck: 0, total };
    e.ally = e;
    e.marks = [0.74, 0.42, ...(total > 900 ? [0.18] : [])].filter((m) => m < left);
    this.on.set(pl.profileId, e);
  }

  /** Ziele der Räuber: Spieler und Reisende */
  foes(players) {
    return this.on.size ? [...players, ...this.on.values()] : players;
  }
  hurt(e, dmg) {
    e.hp -= dmg;
    e.hitAt = this.a.time;
  }

  update(dt, players) {
    for (const [id, e] of this.on) if (![...this.host.players.values()].some((p) => p.profileId === id && p.adv && this.a.hero(p).quests.includes(e.q))) this.on.delete(id);
    for (const pl of players) {
      const q = this.a.hero(pl).quests.find((o) => o.type === 'escort' && !o.have);
      if (!q) continue;
      if (!this.on.has(pl.profileId)) this.start(pl, q);
      this.walk(this.on.get(pl.profileId), pl, dt, players);
    }
  }

  walk(e, pl, dt, players) {
    const b = e.b;
    e.s = 'idle';
    if (e.hp <= 0) {
      this.on.delete(pl.profileId);
      return this.w.failQuest(pl, e.q);
    }
    if (this.a.time - e.hitAt > HEAL) e.hp = Math.min(e.max, e.hp + e.max * 0.05 * dt);
    // unter die Erde kommt er nicht mit, er wartet oben
    if (pl.adv.crypt && pl.p[1] < b.y - 5) return;
    const dx = pl.p[0] - b.x,
      dz = pl.p[2] - b.z,
      d = Math.hypot(dx, dz);
    if (d > STOP) {
      const was = [b.x, b.z];
      e.yaw = Math.atan2(dx, dz);
      if (this.a.step(b, dx, dz, Math.min(d - STOP + 0.05, (d > 7 ? 6.6 : 4.4) * dt))) e.s = 'walk';
      e.stuck = Math.hypot(b.x - was[0], b.z - was[1]) < dt ? e.stuck + dt : Math.max(0, e.stuck - dt);
      if (d > LOST || (e.stuck > 3 && d > 6)) this.catchUp(e, pl);
    } else e.stuck = 0;
    const y = this.a.floor(b.x, b.z, b.y, 1.6, 0, 12);
    if (y !== null && y < b.y) b.y = y;
    e.p = [b.x, b.y, b.z];
    const t = this.w.sites.town(b.x, b.z);
    if (t?.key === e.q.what && Math.hypot(t.x - b.x, t.z - b.z) < t.safe - 5) {
      e.q.have = 1;
      this.on.delete(pl.profileId);
      return this.w.finish(pl, e.q);
    }
    const left = Math.hypot(e.q.place.x - b.x, e.q.place.z - b.z) / e.total;
    if (e.marks.length && left < e.marks[0] && !t && !this.w.quiet(b.x, b.y, b.z)) {
      e.marks.shift();
      this.ambush(e, pl, players);
    }
  }
  /** hängengeblieben oder abgehängt: steht wieder hinter dem Spieler */
  catchUp(e, pl) {
    for (const k of [2, 1.2, 0]) {
      const x = pl.p[0] - Math.sin(pl.yaw || 0) * k,
        z = pl.p[2] - Math.cos(pl.yaw || 0) * k,
        y = this.a.floor(x, z, pl.p[1], 1.6, 1, 4);
      if (y === null) continue;
      Object.assign(e.b, { x, y, z });
      e.stuck = 0;
      return;
    }
  }
  /** Kommt man von hier zu Fuß geradewegs hin? */
  clear(x, y, z, b) {
    const d = Math.hypot(b.x - x, b.z - z);
    for (let i = 1; i < d * 2; i++) {
      y = this.a.floor(x + ((b.x - x) * i) / (d * 2), z + ((b.z - z) * i) / (d * 2), y, 1.8, 1, 3);
      if (y === null) return false;
    }
    return Math.abs(y - b.y) < 1.5;
  }
  ambush(e, pl, players) {
    const zone = this.w.sites.regions.at(e.b.x, e.b.z),
      l = Math.max(1, Math.min(this.a.hero(pl).level + 1, regionLevel(zone, this.a.rnd()))),
      gang = gangOf({ kind: 'wagon', level: l, x: Math.round(e.b.x), z: Math.round(e.b.z) }),
      near = players.filter((p) => Math.hypot(p.p[0] - e.b.x, p.p[2] - e.b.z) < 50).length,
      n = 1 + near + Math.min(2, Math.floor(l / 7));
    let k = 0;
    for (let i = 0; i < 70 && k < n; i++) {
      const a = this.a.rnd() * 6.283,
        d = 12 + this.a.rnd() * 5,
        x = e.b.x + Math.sin(a) * d,
        z = e.b.z + Math.cos(a) * d,
        kind = gang[k % gang.length],
        y = this.a.place(kind, 0, l, x, z, e.b.y, 4, 6);
      // freie Bahn zum Reisenden, sonst bleiben sie an Hängen und Mauern hängen; notfalls geht es auch ohne
      if (y === null || (i < 50 && !this.clear(x, y, z, e.b))) continue;
      Object.assign(this.a.spawn(kind, x, y, z, l), { ambush: true, target: k & 1 ? pl.id : e.id });
      k++;
    }
    if (k) this.a.say(pl, { t: 'escort', op: 'ambush', n: e.q.who });
  }

  /** Reisende in der Nähe dieses Spielers, für die Anzeige */
  view(pl) {
    const r = (v) => Math.round(v * 100) / 100;
    return [...this.on.values()].filter((e) => Math.hypot(e.b.x - pl.p[0], e.b.z - pl.p[2]) < 90).map((e) => [e.id, e.q.who, r(e.b.x), r(e.b.y), r(e.b.z), r(e.yaw), Math.max(0, Math.round((e.hp / e.max) * 100)), e.s]);
  }
}
