/**
 * Die Wesen des Abgrunds beim Spieler: Bewohner der Terrassen und alles, was frei durch den Schacht zieht. Alle friedlich.
 * Reine Darstellung wie die Tiere der Tiefe; wo wer lebt, hängt am Seed.
 */
import { hash3 } from './Noise.js';
import { SOLID } from './BlockRegistry.js';
import { DeepLife } from './deep/DeepLife.js';
import { ABYSS_MODELS, SHELF_LIFE, SHAFT_LIFE } from './AbyssAnimals.js';

const SHOW = 64;
/** Abschnitte des Schachts, in denen je eine Gruppe zieht (m) */
const SPAN = 110;
const SIZE = { mossling: 1, petal: 0.85, jelly: 0.8, stilt: 1.25 };
const turnTo = (a, b, k) => a + (((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI) * Math.min(1, k);

export class AbyssLife extends DeepLife {
  constructor(game, abyss) {
    super(game);
    this.abyss = abyss;
    this.groups = new Map();
  }

  /** @param near  Terrassen in der Nähe: [{ site, d }] */
  update(dt, near) {
    this.t += dt;
    let made = 0;
    const p = this.game.player.pos;
    for (const { site, d } of near) {
      const kinds = SHELF_LIFE[site.ring?.key];
      if (!kinds || d > SHOW || this.live.has(site.key)) continue;
      const todo = kinds.flatMap(([id, n]) => Array.from({ length: id === 'stilt' && site.size < 14 ? 0 : Math.max(1, Math.round((n * site.size) / 16)) }, (_, i) => ({ id, i })));
      this.live.set(site.key, { site, todo, beasts: [], folk: [] });
    }
    for (const [k, o] of this.live) {
      if (Math.hypot(o.site.x - p.x, o.site.y - p.y, o.site.z - p.z) > SHOW + 34) {
        this.drop(o);
        this.live.delete(k);
        continue;
      }
      if (o.todo.length && !made && this.settle(o)) made++;
      for (const b of o.beasts) b.id === 'petal' || b.id === 'jelly' ? this.hover(b, dt, p) : this.walk(b, dt, p);
    }
    this.shaft(dt, p, made);
  }

  /** ein Tier auf seine Terrasse setzen */
  settle(o) {
    const s = o.site,
      { id, i } = o.todo[o.todo.length - 1],
      r = (n) => hash3(s.x + i * 17, n + id.length * 31, s.z, s.y);
    if (!this.game.state.world.hasChunkAt(s.x, s.y, s.z)) return false;
    o.todo.pop();
    for (let n = 0; n < 8; n++) {
      const a = r(n * 2) * 6.283,
        d = Math.sqrt(r(n * 2 + 1)) * s.size * 0.75,
        x = s.x + Math.cos(a) * d,
        z = s.z + Math.sin(a) * d,
        air = id === 'petal' || id === 'jelly',
        y = air ? s.y + 2.2 + r(30) * 5 : this.ground(x, s.y + 1, z, 1, 1);
      if (y === null || (air && SOLID[this.game.state.world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z))])) continue;
      if (id === 'stilt' && !this.tall(x, y, z)) continue;
      o.beasts.push({ id, x, y, z, home: [x, y, z], yaw: a, want: a, wait: r(31) * 4, go: 0, k: r(32) * 10, walk: 0, v: this.build(id, ABYSS_MODELS[id], SIZE[id] * (0.85 + r(33) * 0.35)) });
      return true;
    }
    return false;
  }

  /** genug Platz für die langen Beine der Glockenstelze? */
  tall(x, y, z) {
    const w = this.game.state.world;
    for (let j = 1; j < 6; j++) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (SOLID[w.getBlock(Math.floor(x + a), y + j, Math.floor(z + b))]) return false;
    return true;
  }

  hover(b, dt, p) {
    const v = b.v,
      d = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z),
      see = d < SHOW && d > 1.2;
    if (see !== v.on) v.root.setEnabled((v.on = see));
    if (!see) return;
    const jelly = b.id === 'jelly',
      t = this.t * (jelly ? 0.4 : 1) + b.k,
      q = t * 0.35,
      x = b.home[0] + Math.sin(q) * 2.4 + Math.sin(q * 2.7),
      z = b.home[2] + Math.cos(q * 0.9) * 2.4 + Math.sin(q * 1.9);
    if (!SOLID[this.game.state.world.getBlock(Math.floor(x), Math.floor(b.home[1]), Math.floor(z))]) {
      b.yaw = turnTo(b.yaw, Math.atan2(x - b.x, z - b.z), dt * 4);
      b.x = x;
      b.z = z;
    }
    v.root.position.set(b.x, b.home[1] + Math.sin(t * 1.7) * (jelly ? 1.1 : 0.4), b.z);
    v.root.rotation.y = b.yaw;
    this.flex(b.id, v, this.t + b.k);
  }

  /** Schwingen schlagen, Tentakel treiben, Schwanz wiegen */
  flex(id, v, t) {
    if (id === 'jelly') {
      const s = Math.sin(t * 2.2);
      v.body.scaling.y = v.body.scaling.x * (1 + s * 0.09);
      v.legs.forEach((n, i) => (n.rotation.x = Math.sin(t * 1.3 + i * 1.1) * 0.22) && (n.rotation.z = Math.cos(t * 1.1 + i * 1.7) * 0.22));
      return;
    }
    const [speed, amp] = id === 'petal' ? [13, 0.85] : id === 'whale' ? [0.9, 0.22] : [2.1, 0.34];
    v.wings.forEach((n, i) => (n.rotation.z = (i ? 1 : -1) * (Math.sin(t * speed) * amp + 0.06)));
    if (v.tail) id === 'whale' ? (v.tail.rotation.x = Math.sin(t * 0.9 + 1) * 0.16) : (v.tail.rotation.y = Math.sin(t * 1.4) * 0.22);
  }

  /** Moosling (weicht aus) und Glockenstelze (lässt sich nicht stören) */
  walk(b, dt, p) {
    const v = b.v,
      d = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z),
      see = d < SHOW;
    if (see !== v.on) v.root.setEnabled((v.on = see));
    if (!see) return;
    const big = b.id === 'stilt',
      shy = !big && d < 3.2,
      pace = big ? 0.5 : shy ? 2.6 : 0.6;
    if (shy) {
      b.want = Math.atan2(b.x - p.x, b.z - p.z) + Math.sin(b.k) * 0.5;
      b.go = Math.max(b.go, 0.6);
    } else if (b.go <= 0 && (b.wait -= dt) <= 0) {
      b.go = 2 + Math.random() * 4;
      b.wait = 3 + Math.random() * 7;
      const hx = b.home[0] - b.x,
        hz = b.home[2] - b.z;
      b.want = Math.hypot(hx, hz) > (big ? 4 : 7) ? Math.atan2(hx, hz) : Math.random() * 6.28;
    }
    let moving = false;
    if (b.go > 0) {
      b.go -= dt;
      b.yaw = turnTo(b.yaw, b.want, dt * (big ? 1.2 : 3.5));
      const sx = Math.sin(b.yaw),
        sz = Math.cos(b.yaw),
        ahead = big ? 1.6 : 0.6,
        y = this.ground(b.x + sx * ahead, b.y, b.z + sz * ahead);
      if (y !== null && (!big || this.tall(b.x + sx * ahead, y, b.z + sz * ahead))) {
        b.x += sx * pace * dt;
        b.z += sz * pace * dt;
        b.top = this.ground(b.x, b.y, b.z) ?? b.top;
        moving = true;
      } else {
        b.want = b.yaw + 2 + Math.random() * 2;
        b.go = Math.min(b.go, 1.2);
      }
    }
    b.y += ((b.top ?? b.y) - b.y) * Math.min(1, dt * 7);
    v.root.position.set(b.x, b.y, b.z);
    v.root.rotation.y = b.yaw;
    if (moving) b.walk += dt * pace * (big ? 3.2 : 9);
    v.legs.forEach((n, i) => (n.rotation.x = Math.sin(b.walk + (i % 2 ? Math.PI : 0) + (i >> 1) * Math.PI) * (moving ? (big ? 0.22 : 0.45) : 0)));
    const t = this.t + b.k;
    // in Ruhe senkt sich der Kopf zum Fressen
    if (v.head) v.head.rotation.x += ((moving ? 0 : big ? -0.5 - Math.sin(t * 0.7) * 0.4 : -0.35 + Math.sin(t * 5) * 0.06) - v.head.rotation.x) * Math.min(1, dt * 2);
    if (v.tail) v.tail.rotation.y = Math.sin(t * 1.6) * 0.3;
  }

  /** Höhe, in der eine Gruppe zieht, oder null (Brücke oder Zwischenboden im Weg) */
  lane(k, y0) {
    const A = this.abyss,
      depth = -1 - y0;
    for (let i = Math.floor((depth - 280) / 260); i <= Math.floor((depth + 20) / 260); i++) {
      const b = A.bridge(i);
      if (b && Math.abs(b.y + 4 - y0) < 17) return null;
    }
    const ring = A.ringAt(depth);
    return depth > 40 && depth - ring.from > 24 && ring.to - depth > 30 ? ring : null;
  }

  /** Rochen, Quallen und der Dunstwal kreisen in der Mitte des Schachts */
  shaft(dt, p, made) {
    const A = this.abyss,
      seed = A.seed,
      far = 100,
      k0 = Math.floor((-1 - p.y - far) / SPAN),
      k1 = Math.floor((-1 - p.y + far) / SPAN),
      on = A.dist(p.x, p.z) < 150;
    for (let k = k0; k <= k1 && on; k++) {
      if (k < 0 || this.groups.has(k)) continue;
      const y = -1 - k * SPAN - 20 - Math.round(hash3(k, 3, 5, seed) * 60),
        ring = this.lane(k, y),
        life = ring && SHAFT_LIFE[ring.key];
      this.groups.set(k, { k, y, life, beasts: [], n: life ? life[1] : 0 });
    }
    for (const [k, o] of this.groups) {
      if (!on || k < k0 || k > k1) {
        for (const b of o.beasts) b.v.root.dispose(false, false);
        this.groups.delete(k);
        continue;
      }
      if (o.beasts.length < o.n && !made) {
        const i = o.beasts.length,
          r = (n) => hash3(k, i, n + 40, seed),
          id = o.life[0];
        o.beasts.push({ id, r: id === 'whale' ? 15 : 8 + r(1) * 17, y: o.y + (id === 'whale' ? 0 : (r(2) - 0.5) * 34), a: r(3) * 6.283, w: (id === 'whale' ? 0.085 : id === 'jelly' ? 0.03 : 0.2 + r(4) * 0.12) * (r(5) < 0.5 ? -1 : 1), k: r(6) * 10, v: this.build(id, ABYSS_MODELS[id], o.life[2] * (0.8 + r(7) * 0.4)) });
        made = 1;
      }
      for (const b of o.beasts) {
        const t = this.t + b.k,
          a = b.a + this.t * b.w,
          jelly = b.id === 'jelly';
        b.v.root.position.set(A.x + Math.cos(a) * b.r, b.y + Math.sin(t * (b.id === 'whale' ? 0.16 : 0.4)) * (jelly ? 4 : 2.4), A.z + Math.sin(a) * b.r);
        // Blick entlang der Bahn, Rochen legen sich in die Kurve
        b.v.root.rotation.y = Math.atan2(-Math.sin(a) * b.w, Math.cos(a) * b.w);
        b.v.root.rotation.z = jelly ? 0 : Math.sign(b.w) * (b.id === 'whale' ? 0.1 : 0.28);
        this.flex(b.id, b.v, t);
      }
    }
  }

  dispose() {
    for (const o of this.groups.values()) for (const b of o.beasts) b.v.root.dispose(false, false);
    this.groups.clear();
    super.dispose();
  }
}
