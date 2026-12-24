/**
 * Gefütterte und gezähmte Tiere in der Welt (seit 0.11.2), Darstellung und Verhalten.
 * Der Host verwaltet die Liste (multiplayer/Farm.js). Hier laufen sie in einem kleinen Umkreis um ihre Stelle herum,
 * kommen nie über Zäune oder durch Wände, machen auf Befehl Platz und folgen einem Spieler mit passendem Futter.
 */
import { SPECIES, bodyRadius, bodySize, petSize } from './Animals.js';
import { makeRoom, spread, straight, walk } from './AnimalWalk.js';
import { foodFor } from '../resources/Nature.js';

const NEAR = 100,
  FAR = 125,
  ROAM = 6, // so weit entfernt es sich beim Herumlaufen
  LURE = 9; // so weit riecht es das Futter

export class FarmAnimals {
  constructor(animals) {
    this.all = animals;
    this.game = animals.game;
    /** id -> { e, a, … } für die gerade sichtbaren */
    this.recs = new Map();
  }

  update(dt, cam) {
    const g = this.game,
      list = g.state.tame,
      G = this.all.ground;
    if (!list || !G.world) return;
    for (const [id, r] of this.recs)
      if (list.get(id) !== r.e || Math.hypot(r.e.x - cam.x, r.e.z - cam.z) > FAR) {
        const e = list.get(id);
        if (e && e.k === r.e.k && Math.hypot(e.x - cam.x, e.z - cam.z) <= FAR) r.e = e; // neuer Stand vom Host
        else {
          this.all.disposeView(r.a.view);
          this.recs.delete(id);
        }
      }
    for (const e of list.values()) {
      if (this.recs.has(e.id) || !SPECIES[e.k] || Math.hypot(e.x - cam.x, e.z - cam.z) > NEAR) continue;
      if (!G.world.hasChunkAt(Math.floor(e.x), Math.floor(e.y), Math.floor(e.z)) || !this.all.ready(e.k)) continue;
      const a = { x: e.x, y: e.y, z: e.z, yaw: e.yaw, state: e.sit ? 'sit' : 'idle', sit: e.sit, timer: 1 + Math.random() * 3, phase: Math.random() * 10, graze: 0, speed: 0, view: null };
      a.view = this.all.buildAnimal(e.k, SPECIES[e.k]);
      this.recs.set(e.id, { e, a, stuck: 0 });
    }
    for (const r of this.recs.values()) this.live(r, dt);
  }

  /** Lockt der eigene Spieler dieses Tier gerade mit Futter in der Hand? */
  lured(e, a) {
    const g = this.game,
      p = g.player.pos;
    return g.playerState.activeItem === 'feed' && !e.sit && Math.hypot(p.x - a.x, p.z - a.z) < LURE && Math.abs(p.y - a.y) < 4 && !!foodFor(e.k, g.playerState.inventory);
  }

  live(r, dt) {
    const { e, a } = r,
      sp = SPECIES[e.k],
      size = bodySize(sp),
      G = this.all.ground,
      p = this.game.player.pos;
    let moving = false,
      v = sp.walk;
    if (e.sit) {
      if (Math.hypot(e.x - a.x, e.y - a.y, e.z - a.z) > 0.3 && !a.vy && r.sat !== e) Object.assign(a, { x: e.x, y: e.y, z: e.z, base: e.y, yaw: e.yaw });
      r.sat = e;
      a.state = 'sit';
    } else {
      if (a.state === 'sit') Object.assign(a, { state: 'idle', timer: 1 });
      const lure = this.lured(e, a);
      if (lure) {
        r.led = true;
        const d = Math.hypot(p.x - a.x, p.z - a.z);
        a.state = 'idle';
        a.timer = 3;
        // stehen bleiben mit etwas Spielraum, damit es nicht zappelt
        r.go = d > (r.go ? 1.4 : 2.2) + bodyRadius(sp);
        v = Math.max(sp.walk * 1.8, Math.min(4.5, d));
        if (r.go && !a.vy) moving = this.walk(a, p.x, p.z, v, dt, this.squeeze(r, d, dt, sp));
      } else if (r.led) {
        r.led = false;
        this.sendMove(r);
      }
      if (lure) {
        r.sendT = (r.sendT ?? 1.5) - dt;
        if (r.sendT <= 0) {
          r.sendT = 1.5;
          if (Math.hypot(a.x - e.x, a.z - e.z) > 2) this.sendMove(r);
        }
      } else if (Math.hypot(a.x - e.x, a.z - e.z) > ROAM + 3 || Math.abs(a.y - e.y) > 8) {
        // ein Mitspieler hat es weitergeführt: hinterher, notfalls direkt hin
        v = Math.max(sp.walk * 1.8, 3);
        moving = !a.vy && this.walk(a, e.x, e.z, v, dt, this.squeeze(r, Math.hypot(a.x - e.x, a.z - e.z), dt, sp));
        if ((r.stuck = moving ? r.stuck + dt * 0.25 : r.stuck + dt) > 2) {
          r.stuck = 0;
          Object.assign(a, { x: e.x, y: e.y, z: e.z, base: e.y, vy: 0 });
        }
      } else {
        r.stuck = 0;
        if (a.state === 'idle' && (a.timer -= dt) <= 0) {
          const ang = Math.random() * Math.PI * 2,
            d = Math.random() * ROAM;
          Object.assign(a, { tx: e.x + Math.sin(ang) * d, tz: e.z + Math.cos(ang) * d, state: 'walk' });
        } else if (a.state === 'idle') {
          const room = makeRoom(a, dt);
          if (room) Object.assign(a, { tx: room[0], tz: room[1], state: 'walk' });
        }
        if (a.state === 'walk' && !a.vy) {
          if (Math.hypot(a.tx - a.x, a.tz - a.z) >= 0.4) moving = this.walk(a, a.tx, a.tz, v, dt, size);
          if (!moving) Object.assign(a, { state: 'idle', timer: 2 + Math.random() * 6 });
        }
      }
    }
    if (!moving) a.v = 0;
    a.speed = moving ? a.v : 0;
    if (moving && r.slim > 0) G.middle(a, size, petSize(sp), dt);
    if (moving || r.slim > 0) a.easeTo = null;
    else if (G.ease(a, size, dt, e.sit ? 1 : 2)) moving = !e.sit;
    const now = r.slim > 0 ? petSize(sp) : size;
    if (!e.sit && spread(a, this.all.crowd, dt, (x, z) => G.step(a, x, z, now), (x, z, to) => G.move(a, x, z, to, dt)) && !moving) [moving, a.speed] = [true, 0.6];
    // dieselbe Standfläche wie beim Laufen (in einer schmalen Lücke ist es schmal)
    G.settle(a, r.slim > 0 && !e.sit ? petSize(sp) : size, dt);
    this.all.animate(a, sp, dt, moving);
  }

  /** Kommt ein geführtes Tier nicht näher, macht es sich schmal: So passt es durch eine Lücke von einem Block */
  squeeze(r, dist, dt, sp) {
    if (r.slim > 0) {
      if ((r.slim -= dt) <= 0) r.best = dist;
      return petSize(sp);
    }
    if (r.best === undefined || dist < r.best - 0.25 || dist > r.best + 2) {
      r.best = dist;
      r.bestT = 0;
    } else if ((r.bestT += dt) > 0.6) r.slim = 2;
    return bodySize(sp);
  }

  /** Einen Schritt Richtung (tx, tz), an Hindernissen seitlich vorbei; false = kein Weg */
  walk(a, tx, tz, v, dt, size) {
    const G = this.all.ground;
    return walk(a, tx, tz, v, size.r, dt, this.all.crowd, (x, z) => G.step(a, x, z, size), (x, z, to) => G.move(a, x, z, to, dt), (x, z) => straight(G, a, x, z, size));
  }

  sendMove({ e, a }) {
    this.game.net.sendToHost({ t: 'animal', op: 'move', id: e.id, x: a.x, y: a.base ?? a.y, z: a.z, yaw: a.yaw });
  }

  dispose() {
    for (const r of this.recs.values()) this.all.disposeView(r.a.view);
    this.recs.clear();
  }
}
