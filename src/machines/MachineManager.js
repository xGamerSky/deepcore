/**
 * Hält die 3D-Ansichten aller Maschinen synchron zum (gespiegelten) Weltzustand.
 * Läuft bei allen Spielern; die Simulation selbst macht nur der Host (ProductionManager).
 */
import { createMachineView } from './Machine.js';
import { MACHINES } from './MachineRegistry.js';
import { powerNetworks, machinePower, cableEdges } from './Power.js';
import { rayAabb } from '../world/VoxelRaycast.js';
import { MeshBuilder, StandardMaterial, Color3, Vector3 } from '../core/babylon.js';

/** Kabel-Aufhängepunkt (Höhe über dem Boden) je Maschinenart */
function attachY(m) {
  const d = MACHINES[m.type];
  if (d.kind === 'pole') return 5.95;
  if (d.fuelless) return 4.6;
  if (d.kind === 'wallbox') return 1.9;
  if (d.kind === 'generator') return 2.2;
  return Math.min(3.4, 1.8 + d.size * 0.3);
}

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
    const nets = powerNetworks(machines);
    for (const [id, m] of machines) {
      let v = this.views.get(id);
      if (!v) this.views.set(id, (v = createMachineView(this.scene, m)));
      v.unpowered = machinePower(machines, m, nets).speed <= 0;
      v.setData(m);
      v.update(dt);
    }
    this.updateCables(machines);
  }

  /** Stromkabel zwischen verbundenen Maschinen (durchhängend) */
  updateCables(machines) {
    const edges = cableEdges(machines);
    if (edges === this._edges) return;
    this._edges = edges;
    for (const c of this.cables || []) c.dispose();
    this.cables = [];
    if (!this.cableMat) {
      this.cableMat = new StandardMaterial('cableMat', this.scene);
      this.cableMat.diffuseColor = Color3.FromHexString('#1c1e22');
      this.cableMat.specularColor = new Color3(0.2, 0.2, 0.2);
    }
    const top = (m) => {
      const s = MACHINES[m.type].size;
      return new Vector3(m.x + s / 2, m.baseY + 1 + attachY(m), m.z + s / 2);
    };
    for (const [a, b] of edges) {
      const ma = machines.get(a),
        mb = machines.get(b);
      if (!ma || !mb) continue;
      const p = top(ma),
        q = top(mb);
      const len = Vector3.Distance(p, q);
      const sag = 0.25 + len * 0.04;
      const path = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const v = Vector3.Lerp(p, q, t);
        v.y -= sag * 4 * t * (1 - t);
        path.push(v);
      }
      const tube = MeshBuilder.CreateTube('cable', { path, radius: 0.035, tessellation: 5 }, this.scene);
      tube.material = this.cableMat;
      tube.isPickable = false;
      tube.freezeWorldMatrix();
      this.cables.push(tube);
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
      if (MACHINES[m.type]?.kind === 'pole') continue; // Strommasten zählen nicht als Maschinen
      c.total++;
      c[m.status] = (c[m.status] || 0) + 1;
    }
    return c;
  }

  dispose() {
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
    for (const c of this.cables || []) c.dispose();
    this.cables = [];
    this.cableMat?.dispose();
  }
}
