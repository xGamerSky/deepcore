/**
 * Sichtbare 3D-Darstellung einer Maschine (Platzhalter-Modelle aus Grundformen).
 * Die Maschinen arbeiten sichtbar: Bohrkopf rotiert und fährt mit dem Schacht nach unten,
 * Statuslampe zeigt aktiv (grün) / blockiert (orange) / fertig (grau).
 */
import { MeshBuilder, TransformNode, StandardMaterial, Color3 } from '@babylonjs/core';
import { MACHINES } from './MachineRegistry.js';

let sharedMats = null;
function mats(scene) {
  if (sharedMats && sharedMats.scene === scene) return sharedMats;
  const mk = (name, hex, emissive = 0) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.15, 0.15, 0.15);
    if (emissive) m.emissiveColor = Color3.FromHexString(hex).scale(emissive);
    return m;
  };
  sharedMats = {
    scene,
    steel: mk('mSteel', '#6b7280'),
    dark: mk('mDark', '#2d3139'),
    bit: mk('mBit', '#c9ced6'),
    lampOn: mk('mLampOn', '#3dff6e', 0.9),
    lampWarn: mk('mLampWarn', '#ffae2b', 0.9),
    lampOff: mk('mLampOff', '#777777', 0.3),
    body: {},
  };
  return sharedMats;
}
function bodyMat(scene, type) {
  const M = mats(scene);
  if (!M.body[type]) {
    const m = new StandardMaterial('mBody_' + type, scene);
    m.diffuseColor = Color3.FromHexString(MACHINES[type].color || '#f2b134');
    m.specularColor = new Color3(0.2, 0.2, 0.2);
    M.body[type] = m;
  }
  return M.body[type];
}

export class MachineView {
  constructor(scene, data) {
    this.scene = scene;
    this.data = data;
    const def = MACHINES[data.type];
    const M = mats(scene);
    const s = def.size;
    this.size = s;
    const root = (this.root = new TransformNode('machine_' + data.id, scene));
    root.position.set(data.x + s / 2, data.baseY + 1, data.z + s / 2);
    const own = [];
    const box = (name, w, h, d, mat, x, y, z, parent = root) => {
      const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
      b.material = mat;
      b.position.set(x, y, z);
      b.parent = parent;
      b.isPickable = false;
      own.push(b);
      return b;
    };
    const half = s / 2 + 0.15;

    // Rahmen & Stützen (stehen auf den Nachbarblöcken)
    for (const [lx, lz] of [
      [-half, -half],
      [half, -half],
      [-half, half],
      [half, half],
    ])
      box('leg', 0.18, 2.6, 0.18, M.steel, lx, 1.3, lz);
    box('frameTop', s + 0.5, 0.2, s + 0.5, M.steel, 0, 2.6, 0);
    box('beamA', s + 0.5, 0.12, 0.14, M.dark, 0, 0.2, -half);
    box('beamB', s + 0.5, 0.12, 0.14, M.dark, 0, 0.2, half);
    box('beamC', 0.14, 0.12, s + 0.5, M.dark, -half, 0.2, 0);
    box('beamD', 0.14, 0.12, s + 0.5, M.dark, half, 0.2, 0);

    // Motorgehäuse
    const motorW = Math.min(1.4, s * 0.7);
    box('motor', motorW, 0.9, motorW, bodyMat(scene, data.type), 0, 3.15, 0);
    box('motorCap', motorW * 0.6, 0.25, motorW * 0.6, M.dark, 0, 3.72, 0);
    // Schild/Akzent
    box('stripe', motorW + 0.02, 0.12, motorW + 0.02, M.dark, 0, 2.85, 0);

    // Statuslampe
    this.lamp = MeshBuilder.CreateSphere('lamp', { diameter: 0.22, segments: 6 }, scene);
    this.lamp.parent = root;
    this.lamp.position.set(motorW / 2 - 0.05, 3.85, motorW / 2 - 0.05);
    this.lamp.isPickable = false;
    own.push(this.lamp);

    // Schaft + Bohrkopf (bewegen sich nach unten)
    this.shaft = MeshBuilder.CreateCylinder('shaft', { diameter: 0.16, height: 1, tessellation: 8 }, scene);
    this.shaft.material = M.steel;
    this.shaft.parent = root;
    this.shaft.isPickable = false;
    own.push(this.shaft);

    this.head = new TransformNode('head', scene);
    this.head.parent = root;
    if (data.type === 'excavator') {
      // Baggerschaufel: Platte mit Zähnen
      const plate = box('scoop', s - 0.3, 0.25, s - 0.3, bodyMat(scene, data.type), 0, 0.15, 0, this.head);
      for (let i = 0; i < 4; i++) {
        const t = box('tooth', 0.22, 0.3, 0.22, M.bit, -s / 2 + 0.5 + i * ((s - 1) / 3), -0.1, 0, this.head);
        t.rotation.x = Math.PI / 4;
      }
      plate.rotation.y = 0;
    } else {
      const bit = MeshBuilder.CreateCylinder('bit', { diameterTop: 0.75, diameterBottom: 0.05, height: 0.9, tessellation: 6 }, scene);
      bit.material = M.bit;
      bit.parent = this.head;
      bit.position.y = 0.45;
      bit.isPickable = false;
      own.push(bit);
      const ring = MeshBuilder.CreateTorus('ring', { diameter: 0.6, thickness: 0.1, tessellation: 12 }, scene);
      ring.material = M.dark;
      ring.parent = this.head;
      ring.position.y = 0.8;
      ring.isPickable = false;
      own.push(ring);
    }
    this.meshes = own;
    this.spin = 0;
    this.setData(data);
  }

  setData(data) {
    this.data = data;
    const M = mats(this.scene);
    this.lamp.material = data.status === 'active' ? M.lampOn : data.status === 'blocked' ? M.lampWarn : M.lampOff;
    // Kopf sitzt auf der aktuell bearbeiteten Schicht
    const headLocalY = data.headY + 1 - (data.baseY + 1);
    this._targetHeadY = headLocalY + 0.02;
  }

  /** Kollisions-/Auswahlbox (Weltkoordinaten) */
  get aabb() {
    const p = this.root.position,
      h = this.size / 2 + 0.25;
    return { min: [p.x - h, p.y, p.z - h], max: [p.x + h, p.y + 3.9, p.z + h] };
  }

  /** Nur der obere Teil blockiert Spieler (damit man unter dem Rahmen nicht feststeckt) */
  get collider() {
    const p = this.root.position,
      h = Math.min(0.75, this.size * 0.35);
    return { min: [p.x - h, p.y + 2.5, p.z - h], max: [p.x + h, p.y + 3.9, p.z + h] };
  }

  update(dt) {
    const active = this.data.status === 'active';
    // Kopf weich nachführen
    const cur = this.head.position.y;
    const target = this._targetHeadY ?? 0;
    this.head.position.y = Math.abs(target - cur) > 6 ? target : cur + (target - cur) * Math.min(1, dt * 6);
    const top = 2.6;
    const len = Math.max(0.05, top - this.head.position.y - 0.8);
    this.shaft.scaling.y = len;
    this.shaft.position.y = top - len / 2;
    if (active) {
      this.spin += dt * (this.data.type === 'excavator' ? 2 : 14);
      this.head.rotation.y = this.data.type === 'excavator' ? Math.sin(this.spin) * 0.15 : this.spin;
      this.head.position.x = this.data.type === 'excavator' ? Math.sin(this.spin * 3) * 0.04 : 0;
    }
  }

  dispose() {
    for (const m of this.meshes) m.dispose();
    this.head.dispose();
    this.root.dispose();
  }
}
