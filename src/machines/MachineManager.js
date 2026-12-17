/**
 * Hält die 3D-Ansichten aller Maschinen synchron zum (gespiegelten) Weltzustand.
 * Läuft bei allen Spielern; die Simulation selbst macht nur der Host (ProductionManager).
 */
import { createMachineView } from './Machine.js';
import { gridInfo, MACHINES } from './MachineRegistry.js';
import { rayAabb } from '../world/VoxelRaycast.js';

export class MachineManager {
  constructor(scene, getState) {
    this.scene = scene;
    this.getState = getState;
    /** @type {Map<string, MachineView>} */
    this.views = new Map();
  }

  update(dt) {
    const machines = this.getState().machines;
    for (const [id, v] of this.views) {
      if (!machines.has(id)) {
        v.dispose();
        this.views.delete(id);
      }
    }
    // ohne Strom stehen Verbraucher still (Animation aus, Warnlampe)
    const unpowered = !gridInfo(machines).supply;
    for (const [id, m] of machines) {
      let v = this.views.get(id);
      if (!v) this.views.set(id, (v = createMachineView(this.scene, m)));
      v.unpowered = unpowered && MACHINES[m.type]?.kind !== 'generator';
      v.setData(m);
      v.update(dt);
    }
  }

  colliders() {
    return [...this.views.values()].map((v) => v.collider);
  }

  /** Strahl gegen Maschinen -> nächste getroffene Maschine */
  pick(origin, dir, maxDist) {
    let best = null;
    for (const v of this.views.values()) {
      const { min, max } = v.aabb;
      const d = rayAabb(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, min, max);
      if (d >= 0 && d <= maxDist && (!best || d < best.dist)) best = { machine: v.data, dist: d };
    }
    return best;
  }

  counts() {
    const c = { active: 0, blocked: 0, done: 0, total: 0 };
    for (const m of this.getState().machines.values()) {
      c.total++;
      c[m.status] = (c[m.status] || 0) + 1;
    }
    return c;
  }

  dispose() {
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
  }
}
