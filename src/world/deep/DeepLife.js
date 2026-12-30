/**
 * Leben in der Tiefe: friedliche Tiere je Höhle und das Tiefenvolk in seinen Siedlungen.
 * Reine Darstellung bei jedem Spieler (wie die Fische): Fundorte hängen am Seed, gelaufen wird für sich.
 */
import { TransformNode } from '../../core/babylon.js';
import { hash3 } from '../Noise.js';
import { SOLID, FLUID } from '../BlockRegistry.js';
import { PaintedAnimal } from '../AnimalPaint.js';
import { DEEP_MODELS, FOLK_MODELS, LIVES } from './DeepAnimalModels.js';

const SHOW = 62,
  HIDE = 80;
const PACE = { crab: 0.8, crab_ice: 0.8, newt: 0.55, snail: 0.16, beetle: 0.7, moth: 1.1 };
const SIZE = { crab: 1, crab_ice: 1, newt: 1.15, snail: 1.1, beetle: 1, moth: 1.2 };
const turnTo = (a, b, k) => a + (((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI) * Math.min(1, k);

export class DeepLife {
  constructor(game) {
    this.game = game;
    this.models = new Map();
    /** Ort -> { site, beasts, folk } */
    this.live = new Map();
    this.t = 0;
  }

  painted(id, model) {
    let p = this.models.get(id);
    if (!p) this.models.set(id, (p = new PaintedAnimal(this.game.scene, 'tief_' + id, model, 0.4)));
    return p;
  }

  /** Figur zusammensetzen: Der Kopf der Modelle zeigt nach -z, hier nach +z gedreht */
  build(id, model, size = 1) {
    const p = this.painted(id, model);
    const node = (parent, x = 0, y = 0, z = 0) => {
      const n = new TransformNode('tief', this.game.scene);
      n.parent = parent;
      n.position.set(x, y, z);
      return n;
    };
    const root = node(null),
      body = node(root);
    body.rotation.y = Math.PI;
    body.scaling.setAll(size);
    p.attach('body', model.body, [0, 0, 0], body);
    const v = { root, body, legs: [], wings: [], on: true };
    if (model.head) p.attach('head', model.head.parts, model.head.at, (v.head = node(body, ...model.head.at)));
    if (model.tail) p.attach('tail', model.tail.parts, model.tail.at, (v.tail = node(body, ...model.tail.at)));
    (model.legs || []).forEach((l, i) =>
      l.at.forEach(([x, z]) => {
        const hip = node(body, x, l.y, z);
        p.attach('leg' + i, l.up, [0, l.y, 0], hip, x > 0 && l.at.length > 1);
        v.legs.push(hip);
      }),
    );
    if (model.wing)
      for (const s of [-1, 1]) {
        const w = node(body, s * model.wing.at[0], model.wing.at[1], model.wing.at[2]);
        p.attach('wing', model.wing.parts, model.wing.at, w, s < 0);
        v.wings.push(w);
      }
    return v;
  }

  /** Boden unter (x, z) nahe der Höhe y: Höhe der Standfläche oder null (Wasser, Wand, Abgrund) */
  ground(x, y, z, up = 1, down = 1) {
    const w = this.game.state.world,
      bx = Math.floor(x),
      bz = Math.floor(z);
    for (let j = Math.floor(y) + up; j >= Math.floor(y) - down; j--) {
      if (!w.hasChunkAt(bx, j, bz)) return null;
      const id = w.getBlock(bx, j, bz),
        under = w.getBlock(bx, j - 1, bz);
      if (!SOLID[id] && !FLUID[id] && SOLID[under] && !SOLID[w.getBlock(bx, j + 1, bz)]) return FLUID[under] ? null : j;
    }
    return null;
  }

  /** Tiere einer Höhle aussetzen */
  spawn(o) {
    const c = o.site.cavern,
      s = o.site;
    const g = this.game,
      w = g.state.world;
    for (; o.next < o.todo.length; o.next++) {
      const { id, i } = o.todo[o.next],
        r = (n) => hash3(s.x + i * 17, n, s.z + id.length * 5, s.y);
      const a = r(1) * Math.PI * 2,
        d = Math.sqrt(r(2)) * c.R * 0.82,
        dx = Math.round(Math.cos(a) * d),
        dz = Math.round(Math.sin(a) * d),
        v = c.col(s.x + dx, s.z + dz);
      if (!v) continue;
      const x = s.x + dx + 0.5,
        z = s.z + dz + 0.5;
      if (!w.hasChunkAt(Math.floor(x), v.f, Math.floor(z))) return; // Gelände lädt noch
      const air = id === 'moth',
        y = this.ground(x, v.f + 1, z, 6, 4);
      if (y === null) continue;
      o.beasts.push({
        id, x, z, y: air ? y + 2.3 + r(3) * 3.5 : y, home: [x, y, z], yaw: r(4) * 6.28, want: r(4) * 6.28, wait: r(5) * 4, go: 0, k: r(6) * 10, walk: 0,
        v: this.build(id, DEEP_MODELS[id], SIZE[id] * (0.85 + r(7) * 0.3)),
      });
      if (++this.made >= 1) {
        o.next++;
        return; // höchstens ein Tier je Bild aufbauen
      }
    }
  }

  drop(o) {
    for (const b of [...o.beasts, ...o.folk]) b.v.root.dispose(false, false);
  }

  update(dt, near) {
    this.t += dt;
    this.made = 0;
    const p = this.game.player.pos;
    for (const { site, d } of near) {
      if (d - site.r > SHOW * 0.6 || this.live.has(site.key) || (!LIVES[site.kind] && !site.folk?.length)) continue;
      const todo = (LIVES[site.kind] || []).flatMap(([id, n]) => Array.from({ length: n }, (_, i) => ({ id, i })));
      this.live.set(site.key, { site, todo, next: 0, beasts: [], folk: [] });
    }
    for (const [k, o] of this.live) {
      const far = Math.hypot(o.site.x - p.x, o.site.y - p.y, o.site.z - p.z) - o.site.r;
      if (far > HIDE) {
        this.drop(o);
        this.live.delete(k);
        continue;
      }
      if (o.next < o.todo.length && this.made < 1) this.spawn(o);
      if (o.site.folk?.length > o.folk.length && this.made < 1) {
        const f = o.site.folk[o.folk.length],
          v = this.build('folk' + (f.i % 3), FOLK_MODELS[f.i % 3], 1.12);
        v.root.position.set(f.x, f.y, f.z);
        v.root.rotation.y = f.yaw;
        o.folk.push({ f, v });
        this.made++;
      }
      for (const b of o.beasts) this.move(b, dt, p);
      for (const q of o.folk) this.stand(q, dt, p);
    }
  }

  /** Bewohner: drehen sich zum Spieler und heben die Laterne */
  stand({ f, v }, dt, p) {
    const d = Math.hypot(p.x - f.x, p.z - f.z),
      near = d < 8;
    v.root.setEnabled(d < SHOW);
    if (d >= SHOW) return;
    v.root.rotation.y = turnTo(v.root.rotation.y, near ? Math.atan2(p.x - f.x, p.z - f.z) : f.yaw, dt * 4);
    const t = this.t + f.i * 2;
    v.body.position.y = Math.abs(Math.sin(t * (near ? 2.4 : 1.1))) * (near ? 0.035 : 0.012);
    v.head.rotation.z = Math.sin(t * 0.8) * 0.06;
    v.head.rotation.y = near ? 0 : Math.sin(t * 0.45) * 0.5;
    if (v.legs[0]) v.legs[0].rotation.x = near ? 0.9 + Math.sin(t * 3) * 0.12 : 0.12 + Math.sin(t * 1.1) * 0.05;
  }

  move(b, dt, p) {
    const d = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z),
      v = b.v,
      see = d < SHOW && (b.id !== 'moth' || d > 1.3); // Motten nicht direkt vor dem Gesicht
    if (see !== v.on) v.root.setEnabled((v.on = see));
    if (!see) return;
    const t = this.t + b.k;
    if (b.id === 'moth') {
      // flattert um seinen Platz
      const q = t * 0.35,
        x = b.home[0] + Math.sin(q) * 2.6 + Math.sin(q * 2.7) * 1.1,
        z = b.home[2] + Math.cos(q * 0.9) * 2.6 + Math.sin(q * 1.9) * 1.1;
      const w = this.game.state.world;
      if (!SOLID[w.getBlock(Math.floor(x), Math.floor(b.y), Math.floor(z))]) {
        b.yaw = turnTo(b.yaw, Math.atan2(x - b.x, z - b.z), dt * 5);
        b.x = x;
        b.z = z;
      }
      v.root.position.set(b.x, b.y + Math.sin(t * 1.7) * 0.35, b.z);
      v.root.rotation.y = b.yaw;
      v.wings.forEach((n, i) => (n.rotation.z = (i ? 1 : -1) * (Math.sin(t * 17) * 0.75 + 0.2)));
      return;
    }
    // laufen, stehen bleiben, vor Füßen ausweichen
    const shy = d < 1.8,
      pace = PACE[b.id] * (shy && b.id !== 'snail' ? 2.4 : 1);
    if (shy) {
      b.want = Math.atan2(b.x - p.x, b.z - p.z) + Math.sin(b.k) * 0.5;
      b.go = Math.max(b.go, 0.6);
    } else if (b.go <= 0 && (b.wait -= dt) <= 0) {
      b.go = 2 + Math.random() * 4;
      b.wait = 1.5 + Math.random() * 5;
      const hx = b.home[0] - b.x,
        hz = b.home[2] - b.z;
      b.want = Math.hypot(hx, hz) > 9 ? Math.atan2(hx, hz) : Math.random() * 6.28;
    }
    let moving = false;
    if (b.go > 0) {
      b.go -= dt;
      b.yaw = turnTo(b.yaw, b.want, dt * 3.5);
      // Krabben laufen seitwärts
      const dir = b.yaw + (b.id.startsWith('crab') ? Math.PI / 2 : 0),
        sx = Math.sin(dir),
        sz = Math.cos(dir),
        y = this.ground(b.x + sx * (pace * dt + 0.4), b.y, b.z + sz * (pace * dt + 0.4));
      if (y !== null) {
        b.x += sx * pace * dt;
        b.z += sz * pace * dt;
        const here = this.ground(b.x, b.y, b.z);
        if (here !== null) b.top = here;
        moving = true;
      } else {
        b.want = b.yaw + 2 + Math.random() * 2;
        b.go = Math.min(b.go, 1.2);
      }
    }
    b.y += ((b.top ?? b.y) - b.y) * Math.min(1, dt * 9);
    v.root.position.set(b.x, b.y, b.z);
    v.root.rotation.y = b.yaw;
    if (moving) b.walk += dt * pace * 11;
    v.legs.forEach((n, i) => {
      const s = Math.sin(b.walk + (i % 2 ? Math.PI : 0) + (i >> 1) * 1.6) * (moving ? 0.5 : 0);
      if (b.id.startsWith('crab')) n.rotation.z = (i % 2 ? 1 : -1) * (0.35 + s * 0.5);
      else n.rotation.x = s;
    });
    if (v.tail) v.tail.rotation.y = Math.sin(moving ? b.walk * 0.6 : t * 1.2) * (b.id === 'newt' ? 0.45 : 0.1);
    if (v.head) v.head.rotation.y = moving ? 0 : Math.sin(t * 0.9) * 0.3;
    if (b.id === 'snail') v.body.scaling.z = v.body.scaling.x * (1 + Math.sin(t * 2.4) * (moving ? 0.07 : 0.015));
  }

  /** Bewohner in Reichweite: { site, i } */
  folkNear(p) {
    for (const o of this.live.values())
      for (const { f } of o.folk) if (Math.hypot(f.x - p.x, f.z - p.z) < 3.2 && Math.abs(f.y - p.y) < 3) return { site: o.site, i: f.i };
    return null;
  }

  dispose() {
    for (const o of this.live.values()) this.drop(o);
    this.live.clear();
    for (const m of this.models.values()) m.dispose();
    this.models.clear();
  }
}
