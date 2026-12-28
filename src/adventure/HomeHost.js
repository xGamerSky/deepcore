/** Ansehen und eigenes Haus beim Host: kaufen, ausbauen, Truhe, Bett und Garten. */
import { BAG_SIZE } from './Rules.js';
import { FORAGE_KEYS } from './Quests.js';
import { RANKS, HOUSE, HOUSE_RANK, GARDEN_REST, RESTED, rankAt, rankOf, housePrice, stashSize } from './Home.js';
import { dayInfo, DAY_LEN } from '../core/DayCycle.js';

const REACH = 4;

export class HomeHost {
  constructor(town) {
    this.w = town;
    this.a = town.a;
    this.host = town.host;
  }

  /** Ansehen in einer Siedlung wächst */
  gain(pl, key, n) {
    if (!n) return;
    const h = this.a.hero(pl),
      was = rankOf(h, key);
    h.fame[key] = (h.fame[key] || 0) + n;
    const now = rankAt(h.fame[key]);
    if (now === was) return;
    const [x, z] = key.split(',').map(Number),
      s = this.w.sites.town(x, z);
    this.a.say(pl, { t: 'home', op: 'rank', r: now, n: s?.name || '' });
  }

  handle(pl, msg) {
    const s = this.w.sites.town(pl.p[0], pl.p[2])?.ready(),
      q = s?.house,
      h = this.a.hero(pl);
    if (!q) return;
    if (this.w.taken(s)) return this.host.fail(pl.id, 'Die Burg ist besetzt. Vertreibt zuerst die Angreifer.');
    const near = (at) => Math.hypot(at.x - pl.p[0], at.z - pl.p[2]) < REACH && Math.abs(at.y - pl.p[1]) < 3,
      own = h.houses[s.key] || 0,
      fail = (t) => this.host.fail(pl.id, t);
    if (msg.op === 'buy') {
      // zu kaufen ist es am Schild und an der Truhe, auszubauen nur an der Truhe
      if (!near(q.chest) && (own || !near(q.sign))) return;
      const price = housePrice(s.tier, own);
      if (price === null) return;
      if (rankOf(h, s.key) < HOUSE_RANK) return fail(`Dafür musst du in ${s.name} mindestens „${RANKS[HOUSE_RANK].name}“ sein.`);
      if (h.gold < price) return fail('Dafür fehlt dir Gold.');
      h.gold -= price;
      h.houses[s.key] = own + 1;
      this.a.say(pl, { t: 'home', op: own ? 'up' : 'bought', n: s.name, l: own + 1 });
      if (!own) this.host.notice(`🏡 ${pl.name} hat ein Haus in ${s.name} gekauft.`);
      return this.a.send(pl);
    }
    if (!own) return;
    if (msg.op === 'put' || msg.op === 'take') {
      if (!near(q.chest)) return;
      const [from, to, max] = msg.op === 'put' ? [h.bag, h.stash, stashSize(h)] : [h.stash, h.bag, BAG_SIZE],
        i = from.findIndex((it) => it.id === msg.id);
      if (i < 0) return;
      if (to.length >= max) return fail(msg.op === 'put' ? 'Die Truhe ist voll.' : 'Deine Tasche ist voll.');
      to.push(...from.splice(i, 1));
      return this.a.send(pl);
    }
    if (msg.op === 'sleep') {
      if (!near(q.bed)) return;
      if (this.a.time - pl.adv.hitAt < 8) return fail('Mitten im Kampf kannst du nicht schlafen.');
      h.rest = { k: 'rest', left: RESTED.rest.time };
      h.hp = this.a.maxHp(h);
      // wer allein spielt, schläft bis zum Morgen; mit Mitspielern läuft die Nacht weiter
      const meta = this.host.state.meta,
        alone = [...this.host.players.values()].filter((p) => p.profileId).length === 1,
        skip = alone && dayInfo(meta.dayTime).night;
      if (skip) {
        meta.dayTime = DAY_LEN / 24;
        meta.day = (meta.day || 0) + 1;
      }
      this.a.say(pl, { t: 'home', op: 'sleep', skip });
      return this.a.send(pl);
    }
    if (msg.op === 'garden') {
      const n = HOUSE[own - 1].garden;
      if (!n || !near(q.garden)) return;
      const left = GARDEN_REST - (Date.now() - (h.garden[s.key] || 0));
      if (left > 0) return fail(`Der Garten braucht noch ${Math.ceil(left / 60000)} min.`);
      h.garden[s.key] = Date.now();
      for (const k of FORAGE_KEYS) h.food[k] += n;
      this.a.say(pl, { t: 'home', op: 'garden', k: n });
      this.a.send(pl);
    }
  }
}
