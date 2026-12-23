/** Waren pro Minute je Planet: hergestellt, verbraucht, verkauft (Fenster der letzten 60 Sekunden, nur beim Host). */
const SLOT = 5; // Sekunden je Abschnitt
const SLOTS = 12;

export class ProdStats {
  constructor() {
    this.slots = [new Map()];
    this.t = 0;
    /** gemessene Zeit (für die erste Minute hochrechnen) */
    this.time = 0;
  }
  add(key, made = 0, used = 0, sold = 0) {
    const cur = this.slots[0];
    const e = cur.get(key) || [0, 0, 0];
    e[0] += made;
    e[1] += used;
    e[2] += sold;
    cur.set(key, e);
  }
  tick(dt) {
    this.t += dt;
    this.time = Math.min(SLOT * SLOTS, this.time + dt);
    if (this.t < SLOT) return;
    this.t = 0;
    this.slots.unshift(new Map());
    if (this.slots.length > SLOTS) this.slots.length = SLOTS;
  }
  /** { key: [hergestellt, verbraucht, verkauft] } pro Minute */
  perMinute() {
    const sum = {};
    for (const s of this.slots)
      for (const [k, e] of s) {
        const o = (sum[k] ||= [0, 0, 0]);
        for (let i = 0; i < 3; i++) o[i] += e[i];
      }
    const f = 60 / Math.max(15, this.time);
    for (const o of Object.values(sum)) for (let i = 0; i < 3; i++) o[i] = Math.round(o[i] * f * 10) / 10;
    return sum;
  }
}
