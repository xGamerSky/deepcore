/**
 * Weltereignisse (seit 0.11, Host-Teil): Meteoriteneinschlag, Erdbeben und der reisende Händler.
 * Alle 12 bis 22 Minuten passiert auf jedem Planeten, auf dem jemand spielt, etwas davon.
 */
import { BLOCKS, BLOCK_BY_KEY, RESOURCES, SOLID, FLUID, resourceName, resourceValue } from '../world/BlockRegistry.js';
import { baseProtected, GATE_POS } from '../world/BaseZone.js';
import { GameConfig } from '../core/GameConfig.js';
import { fmt } from '../core/util.js';

const wait = () => 720 + Math.random() * 600;
const FLIGHT_S = 5; // so lange sieht man den Meteoriten kommen
const TRADER_S = 480; // so lange bleibt der Händler
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class WorldEvents {
  constructor(host) {
    this.host = host;
    /** Planet -> Sekunden bis zum nächsten Ereignis */
    this.next = {};
    this.meteors = [];
  }

  update(dt) {
    const h = this.host,
      key = h.cur;
    this.next[key] = (this.next[key] ?? wait()) - dt;
    if (this.next[key] <= 0) {
      this.next[key] = wait();
      this.start(pick(['meteor', 'meteor', 'quake', 'trader']));
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      if (m.planet !== key || (m.t -= dt) > 0) continue;
      this.meteors.splice(i, 1);
      this.impact(m);
    }
  }

  /** Der Händler zieht nach seiner Zeit weiter – auch wenn auf seinem Planeten niemand mehr ist */
  tickTrader(dt) {
    const h = this.host,
      tr = h.state.meta.trader;
    if (!tr || (tr.t -= dt) > 0) return;
    if (tr.planet !== h.home && !h.otherPlanets().includes(tr.planet)) return void (h.state.meta.trader = null);
    h.withPlanet(tr.planet, () => {
      this.setTrader(null);
      h.planetNotice('Der Händler ist weitergezogen.');
    });
  }

  /** @returns {boolean} false, wenn es gerade nicht geht */
  start(kind) {
    if (kind === 'meteor') return this.meteor();
    if (kind === 'quake') return this.quake();
    if (kind === 'trader') return this.trader() || this.meteor();
    return false;
  }

  /** Oberster fester Block einer Spalte */
  top(x, z) {
    const w = this.host.state.world;
    let y = Math.min(GameConfig.world.buildTop, w.gen.surfaceTop(x, z) + 12);
    while (y > -30 && !SOLID[w.getBlock(x, y, z)]) y--;
    return y;
  }

  /** Erz passend dazu, wie tief das Team schon war (auf anderen Planeten: aus den ersten Schichten) */
  oreKey() {
    const h = this.host,
      gen = h.state.world.gen;
    const deep = h.cur === 'terra' ? h.state.stats.deepest || 0 : 0;
    const layers = gen.layers.filter((l, i) => i < 3 || l.from <= deep);
    const usable = layers.slice(h.cur === 'terra' ? -3 : 0).flatMap((l) => l.oreIds.map((o) => BLOCKS[o.id].key));
    return pick(usable.length ? usable : ['quartz']);
  }

  meteor() {
    const h = this.host,
      w = h.state.world;
    const people = h.playersOn(h.cur).filter((p) => p.p);
    if (!people.length) return false;
    for (let k = 0; k < 30; k++) {
      const p = pick(people).p,
        a = Math.random() * Math.PI * 2,
        d = 28 + Math.random() * 40;
      const x = Math.floor(p[0] + Math.cos(a) * d),
        z = Math.floor(p[2] + Math.sin(a) * d);
      if (!w.gen.inBounds(x, z)) continue;
      const y = this.top(x, z);
      // nie auf Gebautes, Maschinen, die Basis oder ins Wasser
      if (y < -20 || baseProtected(x, y, z) || FLUID[w.getBlock(x, y + 1, z)] || !this.wild(x, y, z, 7) || people.some((q) => Math.hypot(q.p[0] - x, q.p[1] - y, q.p[2] - z) < 14)) continue;
      const dir = Math.random() * Math.PI * 2;
      this.meteors.push({ planet: h.cur, t: FLIGHT_S, x, y, z });
      h.bcast({ t: 'fx', k: 'meteor', x: x + 0.5, y, z: z + 0.5, dx: Math.cos(dir), dz: Math.sin(dir), s: FLIGHT_S }, { includeLocal: true });
      return true;
    }
    return false;
  }

  /** Nur Natur im Umkreis r? (keine Maschine, kein selbst gesetzter Block, keine Schutzzone) */
  wild(x, y, z, r) {
    const st = this.host.state;
    for (const m of st.machines.values()) if (Math.hypot(m.x - x, m.z - z) < r + 5) return false;
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) for (let dy = -4; dy <= 5; dy++) if (st.placed.has(`${x + dx},${y + dy},${z + dz}`)) return false;
    return ![[-r, -r], [r, -r], [-r, r], [r, r]].some(([dx, dz]) => baseProtected(x + dx, y, z + dz));
  }

  impact({ x, y, z }) {
    const h = this.host,
      w = h.state.world;
    if (!this.wild(x, y, z, 5)) return;
    const R = 3.6 + Math.random();
    const near = [];
    for (let dy = -4; dy <= 8; dy++)
      for (let dz = -5; dz <= 5; dz++)
        for (let dx = -5; dx <= 5; dx++) {
          const id = w.getBlock(x + dx, y + dy, z + dz);
          if (!id || !SOLID[id] || BLOCKS[id].unbreakable) continue;
          const d = Math.hypot(dx, dy > 0 ? dy * 0.45 : dy * 1.25, dz);
          if (d < R) h.setBlock(x + dx, y + dy, z + dz, 0);
          else if (d < R + 1 && dy <= 0) near.push([x + dx, y + dy, z + dz]);
        }
    // Brocken im Kraterboden: Erz in einer Schale aus Basalt
    const ore = this.oreKey(),
      by = y - Math.floor(R / 1.25);
    let n = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const edge = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
          if (edge === 3) continue;
          h.setBlock(x + dx, by + dy, z + dz, BLOCK_BY_KEY[edge < 2 || Math.random() < 0.5 ? ore : 'cobble'].id);
          if (edge < 2) n++;
        }
    for (const [a, b, c] of near) if (Math.random() < 0.3) h.setBlock(a, b, c, BLOCK_BY_KEY.cobble.id);
    h.bcast({ t: 'fx', k: 'impact', x: x + 0.5, y: by + 1, z: z + 0.5, n: 'Meteorit' }, { includeLocal: true });
    h.planetNotice(`Ein Meteorit ist eingeschlagen! Im Krater steckt ${resourceName(ore)}.`);
  }

  /** Erdbeben: alles wackelt, unter Tage legt es eine Erzader frei */
  quake() {
    const h = this.host,
      w = h.state.world;
    const people = h.playersOn(h.cur).filter((p) => p.p);
    if (!people.length) return false;
    h.bcast({ t: 'fx', k: 'quake', s: 6 }, { includeLocal: true });
    let veins = 0;
    for (const p of people) {
      const [px, py, pz] = p.p.map(Math.floor);
      if (py > w.gen.surfaceTop(px, pz) - 6) continue;
      const gen = w.gen,
        layer = gen.layerFor(px, py, pz, -1 - py);
      if (!layer.oreIds.length) continue;
      const ore = pick(layer.oreIds).id;
      for (let k = 0; k < 40; k++) {
        const x = px + Math.floor((Math.random() - 0.5) * 22),
          y = py + Math.floor((Math.random() - 0.5) * 8),
          z = pz + Math.floor((Math.random() - 0.5) * 22);
        const cells = [];
        for (let dx = -2; dx <= 2; dx++)
          for (let dy = -1; dy <= 1; dy++)
            for (let dz = -2; dz <= 2; dz++) if (Math.hypot(dx, dy * 1.4, dz) < 2.3 && layer.ids.has(w.getBlock(x + dx, y + dy, z + dz)) && !h.state.placed.has(`${x + dx},${y + dy},${z + dz}`) && !h.isMachineCell(x + dx, y + dy, z + dz)) cells.push([x + dx, y + dy, z + dz]);
        if (cells.length < 14) continue;
        for (const [a, b, c] of cells) if (Math.random() < 0.7) h.setBlock(a, b, c, ore);
        h.bcast({ t: 'fx', k: 'vein', x: x + 0.5, y: y + 0.5, z: z + 0.5, n: BLOCKS[ore].name }, { includeLocal: true });
        veins++;
        break;
      }
    }
    h.planetNotice(veins ? 'Erdbeben! In der Nähe wurde eine Erzader freigelegt.' : 'Erdbeben! Unter Tage können dabei Erzadern frei werden.');
    return true;
  }

  // ------------------------------------------------------------------ Händler

  /** Freier Platz in der Nähe des Startpunkts */
  traderSpot() {
    const h = this.host,
      w = h.state.world,
      home = h.state.base.home;
    for (let r = 4; r <= 14; r++)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + r,
          x = Math.floor(home.x + Math.cos(a) * r),
          z = Math.floor(home.z + Math.sin(a) * r);
        const y = Math.floor(home.y);
        for (let yy = y + 2; yy >= y - 3; yy--) {
          const ground = (dx, dz) => SOLID[w.getBlock(x + dx, yy - 1, z + dz)] && !SOLID[w.getBlock(x + dx, yy, z + dz)] && !SOLID[w.getBlock(x + dx, yy + 1, z + dz)] && !h.isMachineCell(x + dx, yy, z + dz);
          let free = h.offStations(x, z, 2.5) && !(h.cur === 'terra' && Math.hypot(x - GATE_POS[0], z - GATE_POS[1]) < 6);
          // Platz für Figur und Karren, kein Baum im Rücken
          for (let dx = -2; free && dx <= 2; dx++) for (let dz = -2; free && dz <= 2; dz++) free = ground(dx, dz);
          if (free) return { x: x + 0.5, y: yy, z: z + 0.5 };
        }
      }
    return null;
  }

  trader() {
    const h = this.host,
      st = h.state;
    if (st.meta.trader) return false;
    const spot = this.traderSpot();
    if (!spot) return false;
    const terra = h.cur === 'terra',
      deep = terra ? st.stats.deepest || 0 : 0;
    const gen = st.world.gen;
    const ores = [...new Set(gen.layers.filter((l, i) => i < 2 || l.from <= deep).flatMap((l) => l.oreIds.map((o) => BLOCKS[o.id].key)))].filter((k) => resourceValue(k) > 0);
    const wants = [...ores].sort(() => Math.random() - 0.5).slice(0, Math.min(2, ores.length - 1));
    wants.push(pick(['wheat', 'carrot', 'pumpkin', 'carp']));
    const top = [...ores].sort((a, b) => resourceValue(b) - resourceValue(a));
    // was er kauft, verkauft er nicht – sonst ließe sich daran endlos verdienen
    const has = top.filter((k) => !wants.includes(k)).slice(0, 3).sort(() => Math.random() - 0.5)[0] || 'quartz';
    const v = resourceValue(top[0]);
    const home = st.base.home;
    this.setTrader({
      ...spot,
      yaw: Math.atan2(home.x - spot.x, home.z - spot.z),
      planet: h.cur,
      t: TRADER_S,
      buy: wants.map((k) => ({ k, n: RESOURCES[k].food ? 30 : 60, price: Math.max(2, Math.round(resourceValue(k) * (2 + Math.random()))) })),
      sell: [
        { k: 'energyCores', per: 1, n: 1, cost: Math.max(4000, Math.round(v * 80)) },
        { k: has, per: 10, n: 4, cost: Math.round(resourceValue(has) * 10 * 1.35) },
        { k: 'dynamite', per: 8, n: 3, cost: 70 },
      ],
    });
    h.planetNotice(`Ein reisender Händler ist an der Basis – er bleibt ${Math.round(TRADER_S / 60)} Minuten.`);
    return true;
  }

  setTrader(tr) {
    this.host.state.meta.trader = tr;
    this.host.events.push(['tr', tr ? JSON.parse(JSON.stringify(tr)) : null]);
  }

  /** Handel: { op: 'sell' (aus dem Lager an den Händler) | 'buy', i, n } */
  trade(pl, msg) {
    const h = this.host,
      st = h.state,
      tr = st.meta.trader,
      eco = st.economy;
    if (!tr || tr.planet !== h.cur) return h.fail(pl.id, 'Der Händler ist nicht mehr da.');
    if (Math.hypot(pl.p[0] - tr.x, pl.p[1] - tr.y, pl.p[2] - tr.z) > 7) return h.fail(pl.id, 'Geh näher an den Händler heran.');
    const o = (msg.op === 'buy' ? tr.sell : tr.buy)[msg.i | 0];
    if (!o || o.n <= 0) return h.fail(pl.id, 'Davon hat er genug.');
    if (msg.op === 'buy') {
      if (eco.credits < o.cost) return h.fail(pl.id, `Dafür fehlen ${fmt(o.cost - eco.credits)} ¢.`);
      eco.credits -= o.cost;
      o.n--;
      if (o.k === 'energyCores') eco.energyCores += o.per;
      else eco.storage[o.k] = (eco.storage[o.k] || 0) + o.per;
      h.notice(`${pl.name} kauft beim Händler: ${o.per}× ${o.k === 'energyCores' ? 'Energiekern' : resourceName(o.k)}.`);
    } else {
      const n = Math.min(o.n, eco.storage[o.k] || 0, Math.max(1, msg.n | 0));
      if (n <= 0) return h.fail(pl.id, `Kein ${resourceName(o.k)} im gemeinsamen Lager.`);
      eco.storage[o.k] -= n;
      if (eco.storage[o.k] <= 0) delete eco.storage[o.k];
      o.n -= n;
      eco.credits += n * o.price;
      eco.totalEarned += n * o.price;
      const t = h.teamOf(pl);
      if (t) t.earned += n * o.price;
      h.notice(`${pl.name} verkauft dem Händler ${n}× ${resourceName(o.k)} für ${fmt(n * o.price)} ¢.`);
    }
    h.econDirty = true;
    this.setTrader(tr);
  }
}
