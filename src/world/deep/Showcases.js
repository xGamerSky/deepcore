/** Vitrinen: zeigen das ausgestellte Mineral und drehen es langsam (nur in der Nähe gezeichnet) */
import { mineralNode } from './MineralView.js';
import { mineralOf } from './Minerals.js';

const RANGE = 34;

export class ShowcaseRenderer {
  constructor(game) {
    this.game = game;
    /** "x,y,z" -> { node, s } */
    this.views = new Map();
    this.t = 0;
  }
  update(dt) {
    this.turn = (this.turn || 0) + dt;
    const eye = this.game.player.pos;
    for (const v of this.views.values()) {
      const { position: q, rotation: r } = v.node.root;
      // Drusen sind hinten nur Fels: Sie zeigen dem Betrachter ihre offene Seite und schwingen nur leicht
      if (v.open) r.y = Math.atan2(eye.x - q.x, eye.z - q.z) + Math.sin(this.turn * 0.6) * 0.45;
      else r.y += dt * 0.45;
    }
    if ((this.t -= dt) > 0) return;
    this.t = 0.3;
    const { state, player, scene } = this.game,
      dist = (k) => {
        const [x, y, z] = k.split(',').map(Number);
        return Math.hypot(x - player.pos.x, y - player.pos.y, z - player.pos.z);
      };
    for (const [k, v] of this.views)
      if (state.showcases.get(k)?.s !== v.s || dist(k) > RANGE + 5) {
        v.node.dispose();
        this.views.delete(k);
      }
    for (const [k, f] of state.showcases) {
      if (this.views.has(k) || dist(k) > RANGE) continue;
      const [x, y, z] = k.split(',').map(Number),
        node = mineralNode(scene, f.s);
      node.root.position.set(x + 0.5, y + 0.36, z + 0.5);
      node.root.scaling.setAll(0.52);
      this.views.set(k, { node, s: f.s, open: mineralOf(f.s).form === 'geode' });
      return; // je Durchlauf eins, das verteilt die Arbeit
    }
  }
  dispose() {
    for (const v of this.views.values()) v.node.dispose();
    this.views.clear();
  }
}
