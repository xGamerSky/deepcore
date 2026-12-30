/** Die Tiefe beim Spieler: Licht und Dunst der Riesenhöhlen, Lampen, Gischt an den Wasserfällen. */
import { Color3 } from '../../core/babylon.js';

const SEE = 150;
const moods = new Map();
const moodOf = (m) => {
  let v = moods.get(m);
  if (!v) moods.set(m, (v = { light: m[0], col: Color3.FromHexString(m[1]), fog: Color3.FromHexString(m[2]), density: m[3] }));
  return v;
};

export class DeepFx {
  constructor(game) {
    this.game = game;
    this.near = [];
    this.site = null;
    this.t = 0;
  }

  get deep() {
    return this.game.state.world.gen.deep;
  }

  update(dt) {
    const g = this.game,
      D = this.deep;
    if (!D) return;
    const p = g.player.pos;
    if ((this.t -= dt) <= 0) {
      this.t = 0.5;
      this.near = p.y < -D.from + SEE ? D.around(p.x, p.y, p.z, SEE) : [];
      // die Ausstattung der nahen Höhlen wird für Lampen und Wasserfälle gebraucht
      for (const { site, d } of this.near) if (d < SEE * 0.8) site.ready();
    }
    this.site = p.y < -D.from ? D.here(p.x, p.y, p.z) : null;
    const m = this.site?.mood || this.site?.cavern?.C.mood;
    if (m) g.sceneManager.mood = moodOf(m);
    else if (this.lit) g.sceneManager.mood = null;
    this.lit = !!m;
    for (const { site } of this.near)
      for (const f of site.falls || []) {
        const d = Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z);
        if (d < 55 && Math.random() < dt * 9) g.effects.burst(f.x + (Math.random() - 0.5) * 3, f.y + 0.2, f.z + (Math.random() - 0.5) * 3, f.hot ? '#ff9a3a' : '#d8f0ff', 3, 1.1);
      }
  }

  /** Lampen für den Lichtpool (WorldFx) */
  lampsNear(p) {
    const out = [];
    for (const { site } of this.near)
      for (const l of site.lamps || []) {
        const d = (l.x - p.x) ** 2 + (l.y - p.y) ** 2 + (l.z - p.z) ** 2;
        if (d < 46 * 46) out.push({ x: l.x, y: l.y, z: l.z, d, lava: false, lamp: l.range, col: l.col });
      }
    return out;
  }

  dispose() {
    if (this.lit) this.game.sceneManager.mood = null;
  }
}
