/**
 * Ein sichtbares Monster: Figur, weiche Bewegung zwischen den Nachrichten des Hosts und Animation
 * (laufen, ausholen, zuschlagen, taumeln, umfallen).
 */
import { MOBS, RANK } from './Rules.js';
import { MONSTER_MODELS } from './MonsterModels.js';

const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const ease = (a, b, k) => a + (b - a) * Math.min(1, k);

export class MobView {
  constructor(animals, [id, k, l, e, x, y, z, yaw, hp, s, poise]) {
    Object.assign(this, { id, k, l, e, x, y, z, yaw, hp, s, poise, tx: x, ty: y, tz: z, tyaw: yaw });
    this.def = MOBS[k];
    this.size = RANK[e].size;
    this.height = this.def.h * this.size;
    const look = MONSTER_MODELS[k];
    this.model = look.model[Math.min(e, 1)];
    this.stride = look.stride;
    this.v = animals.buildAnimal(`mob_${k}_${e}`, { model: this.model, emis: look.emis });
    this.parts = this.model.legs.flatMap((g, i) => g.at.map(([x0]) => ({ arm: g.arm || null, fan: g.fan, side: x0 < 0 ? -1 : 1, group: i })));
    this.phase = Math.random() * 6;
    this.go = 0;
    this.act = 0; // Zeit im aktuellen Zustand
    this.raise = 0;
    this.flash = 0;
    this.grow = 0;
    this.dead = 0;
  }

  /** Stand vom Host; er kommt etwa zehnmal pro Sekunde */
  set([, , , , x, y, z, yaw, hp, s, poise]) {
    // zu weit weg von der gezeigten Stelle (neu im Blick): springen statt gleiten
    if (Math.hypot(x - this.x, z - this.z) > 6) Object.assign(this, { x, y, z });
    this.tx = x;
    this.ty = y;
    this.tz = z;
    this.tyaw = yaw;
    this.hp = hp;
    this.poise = poise; // Standfestigkeit in Prozent, -1: taumelt
    if (s !== this.s) {
      this.s = s;
      this.act = 0;
    }
    this.seen = 0;
  }

  /** @returns {boolean} false, sobald die Figur entfernt werden kann */
  update(dt) {
    this.act += dt;
    this.seen = (this.seen || 0) + dt;
    const v = this.v,
      k = dt * 9;
    const ox = this.x,
      oz = this.z;
    if (!this.dead) {
      this.x = ease(this.x, this.tx, k);
      this.z = ease(this.z, this.tz, k);
      this.y = ease(this.y, this.ty, dt * (this.ty > this.y ? 12 : 8));
      this.yaw = turn(this.yaw, this.tyaw, Math.min(1, dt * 10));
    } else this.dead += dt;
    const speed = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 0.001);
    this.go = ease(this.go, !this.dead && speed > 0.25 ? 1 : 0, dt * 8);
    this.phase += (dt * Math.min(speed, 7) * this.stride) / (1.5 * this.size) + dt * 0.2;
    this.grow = Math.min(1, this.grow + dt * 3);
    this.flash = Math.max(0, this.flash - dt * 5);
    // Tod: umfallen, kurz liegen, schrumpfen
    const fall = this.dead ? Math.min(1, this.dead / 0.35) : 0,
      gone = this.dead ? Math.max(0, 1 - Math.max(0, this.dead - 0.7) / 0.35) : 1;
    v.root.position.set(this.x, this.y, this.z);
    v.root.rotation.set(0, this.yaw + Math.PI, 0);
    v.root.scaling.setAll(this.size * (0.2 + 0.8 * this.grow) * (1 + this.flash * 0.07) * Math.max(0.01, gone));
    v.body.position.set(0, 0, 0);
    v.body.rotation.set(0, 0, 0);
    v.body.scaling.setAll(1);
    this.pose(v, dt);
    if (fall && !this.def.hop) {
      v.body.rotation.z = fall * fall * 1.45;
      v.body.position.y = -0.1 * fall;
    } else if (fall) v.body.scaling.set(1 + fall * 0.5, Math.max(0.08, 1 - fall), 1 + fall * 0.5);
    if (this.s === 'stun' && !this.dead) v.body.rotation.z += Math.sin(this.act * 14) * 0.12;
    if (this.flash > 0) v.body.rotation.x += this.flash * 0.18;
    return !this.dead || gone > 0;
  }

  pose(v, dt) {
    const p = this.phase,
      t = this.act,
      def = this.def,
      go = this.go;
    const wind = this.s === 'wind' ? Math.min(1, t / def.wind) : 0,
      hit = this.s === 'hit' && t < 0.4 ? 1 - t / 0.4 : 0;
    // Ausholen steigt gleichmäßig, der Schlag selbst ist schnell
    this.raise = ease(this.raise, wind ? 1 : hit ? -0.25 : 0, dt * (wind ? 7 : 22));
    v.head.rotation.y = Math.sin(p * 0.3 + this.id) * 0.25 * (1 - go) * (this.s === 'idle' ? 1 : 0);
    if (def.hop) {
      // Schleim: hüpfen und zusammendrücken
      const s = Math.sin(p * 1.4),
        up = Math.max(0, s) * go,
        flat = (s < 0 ? -s * 0.22 * go : -up * 0.12) + wind * 0.32 - hit * 0.2 + Math.sin(p * 2) * 0.02;
      v.body.position.y = up * 0.34 + hit * 0.25;
      v.body.position.z = -hit * 0.4;
      v.body.scaling.set(1 + flat * 0.6, 1 - flat, 1 + flat * 0.6);
      return;
    }
    const armed = this.parts.some((q) => q.arm);
    if (!armed) {
      // Vierbeiner und Spinne: ducken und vorspringen
      v.body.position.z = wind * 0.18 - hit * 0.5;
      v.body.position.y = -wind * 0.1 + hit * 0.12 + Math.abs(Math.sin(p)) * 0.03 * go;
      v.body.rotation.x = wind * 0.12 - hit * 0.2;
      v.head.rotation.x = -wind * 0.2 + hit * 0.45;
      v.tail.rotation.y = Math.sin(p * 0.7) * 0.25;
      v.legs.forEach((l, i) => {
        const q = this.parts[i];
        if (q.fan !== undefined) {
          const step = p * 1.3 + q.group * 1.6 + (q.side > 0 ? Math.PI : 0);
          l.hip.rotation.y = q.fan * q.side * 0.9 + Math.sin(step) * 0.28 * go;
          l.hip.rotation.z = -q.side * Math.max(0, Math.cos(step)) * 0.18 * go;
          return;
        }
        const a = p + (i % 4 === 0 || i % 4 === 3 ? 0 : Math.PI) + (l.back ? 0.5 : 0);
        l.hip.rotation.x = Math.sin(a) * 0.65 * go - (l.back ? -1 : 1) * wind * 0.25;
        if (l.knee) l.knee.rotation.x = -Math.max(0, Math.cos(a)) * 0.9 * go - wind * 0.3;
      });
      return;
    }
    if (def.float) {
      v.body.position.y = 0.22 + Math.sin(p * 0.9) * 0.09;
      v.body.rotation.x = -0.16 * go;
      v.tail.rotation.x = 0.35 * go + Math.sin(p) * 0.08;
    } else {
      v.body.position.y = Math.abs(Math.sin(p)) * 0.035 * go;
      v.body.rotation.z = Math.sin(p) * 0.035 * go;
    }
    const both = def.shot || def.big;
    v.body.rotation.x += (this.raise > 0 ? this.raise * 0.1 : 0) - hit * 0.22;
    v.head.rotation.x = Math.sin(p * 2) * 0.03;
    v.legs.forEach((l, i) => {
      const q = this.parts[i];
      if (!q.arm) {
        const a = p + (q.side < 0 ? 0 : Math.PI);
        l.hip.rotation.x = Math.sin(a) * 0.62 * go;
        if (l.knee) l.knee.rotation.x = -Math.max(0, Math.cos(a)) * 0.8 * go;
        return;
      }
      const swing = Math.sin(p + (q.arm === 'r' ? Math.PI : 0)) * 0.45 * go + Math.sin(p * 0.5) * 0.03;
      // Fernkampf hebt die Arme nach vorn, Nahkampf holt über den Kopf aus
      const top = def.shot ? 1.5 : 2.5,
        part = q.arm === 'r' || both ? 1 : 0.25;
      l.hip.rotation.x = swing * (1 - Math.abs(this.raise)) + (this.raise > 0 ? this.raise * top * part : 0) + hit * 0.75 * part;
      l.hip.rotation.z = q.side * (def.float ? 0.25 : 0.08);
      if (l.knee) l.knee.rotation.x = def.shot && q.arm === 'r' && this.k === 'archer' ? this.raise * 0.9 : 0.12 + go * 0.25;
    });
  }

  die() {
    if (!this.dead) this.dead = 0.001;
  }
  dispose() {
    this.v.root.dispose();
  }
}
