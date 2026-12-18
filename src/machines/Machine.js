/**
 * Sichtbare 3D-Darstellung einer Maschine (Platzhalter-Modelle aus Grundformen).
 * Die Maschinen arbeiten sichtbar: Bohrkopf rotiert und fährt mit dem Schacht nach unten,
 * Statuslampe zeigt aktiv (grün) / blockiert (orange) / fertig (grau).
 */
import { MeshBuilder, TransformNode, StandardMaterial, Color3 } from '../core/babylon.js';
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
    } else if (data.type === 'bigdrill') {
      // Großbohranlage: breiter Bohrkopf mit Zähnen
      const disk = MeshBuilder.CreateCylinder('bdDisk', { diameter: s - 0.7, height: 0.35, tessellation: 16 }, scene);
      disk.material = bodyMat(scene, data.type);
      disk.parent = this.head;
      disk.position.y = 0.3;
      disk.isPickable = false;
      own.push(disk);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const r = (s - 1) / 2;
        const t = box('bdTooth', 0.26, 0.4, 0.26, M.bit, Math.cos(a) * r, 0.05, Math.sin(a) * r, this.head);
        t.rotation.y = -a;
      }
      const cone = MeshBuilder.CreateCylinder('bdCone', { diameterTop: 1.2, diameterBottom: 0.1, height: 0.8, tessellation: 8 }, scene);
      cone.material = M.bit;
      cone.parent = this.head;
      cone.position.y = 0.05;
      cone.isPickable = false;
      own.push(cone);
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
    this.lamp.material = data.status === 'active' && !this.unpowered ? M.lampOn : data.status === 'blocked' || this.unpowered ? M.lampWarn : M.lampOff;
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
    const active = this.data.status === 'active' && !this.unpowered;
    // Kopf weich nachführen
    const cur = this.head.position.y;
    const target = this._targetHeadY ?? 0;
    this.head.position.y = Math.abs(target - cur) > 6 ? target : cur + (target - cur) * Math.min(1, dt * 6);
    const top = 2.6;
    const len = Math.max(0.05, top - this.head.position.y - 0.8);
    this.shaft.scaling.y = len;
    this.shaft.position.y = top - len / 2;
    if (active) {
      this.spin += dt * (this.data.type === 'excavator' ? 2 : this.data.type === 'bigdrill' ? 3 : 14);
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

/**
 * Schmelzofen: gemauerter Ofen mit glühenden Ofenöffnungen und Schornstein.
 * Glut pulsiert, solange geschmolzen wird; Rauch steigt aus dem Schornstein.
 */
export class SmelterView {
  constructor(scene, data) {
    this.scene = scene;
    const M = mats(scene);
    const s = (this.size = MACHINES[data.type].size);
    const root = (this.root = new TransformNode('machine_' + data.id, scene));
    root.position.set(data.x + s / 2, data.baseY + 1, data.z + s / 2);
    if (!M.brick) {
      const mk = (name, hex) => {
        const m = new StandardMaterial(name, scene);
        m.diffuseColor = Color3.FromHexString(hex);
        m.specularColor = new Color3(0.05, 0.05, 0.05);
        return m;
      };
      M.brick = mk('mBrick', '#7d5a4a');
      M.brickDark = mk('mBrickDark', '#4e3a31');
      M.soot = mk('mSoot', '#26221f');
      M.glow = new StandardMaterial('mGlow', scene);
      M.glow.diffuseColor = new Color3(0, 0, 0);
      M.glow.specularColor = new Color3(0, 0, 0);
      M.glow.disableLighting = true;
      M.glow.emissiveColor = new Color3(1, 0.45, 0.08);
      M.glowOff = new StandardMaterial('mGlowOff', scene);
      M.glowOff.diffuseColor = Color3.FromHexString('#1a1412');
      M.glowOff.specularColor = new Color3(0, 0, 0);
      M.smoke = new StandardMaterial('mSmoke', scene);
      M.smoke.diffuseColor = Color3.FromHexString('#9a9a9a');
      M.smoke.emissiveColor = Color3.FromHexString('#555555');
      M.smoke.specularColor = new Color3(0, 0, 0);
      M.smoke.alpha = 0.55;
    }
    // Eigenes Glut-Material pro Ofen (pulsiert unabhängig)
    this.glowMat = M.glow.clone('mGlow_' + data.id);
    const own = (this.meshes = []);
    const box = (name, w, h, d, mat, x, y, z) => {
      const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
      b.material = mat;
      b.position.set(x, y, z);
      b.parent = root;
      b.isPickable = false;
      own.push(b);
      return b;
    };
    const H = 1.7;
    box('base', s, 0.25, s, M.brickDark, 0, 0.125, 0);
    box('body', s - 0.12, H - 0.4, s - 0.12, M.brick, 0, 0.25 + (H - 0.4) / 2, 0);
    box('cap', s, 0.18, s, M.brickDark, 0, H - 0.06, 0);
    // Mauerfugen (dunkle Bänder)
    for (const y of [0.6, 1.0]) box('joint', s - 0.1, 0.04, s - 0.1, M.brickDark, 0, y, 0);
    // Ofenöffnungen auf allen vier Seiten
    this.mouths = [];
    const off = (s - 0.12) / 2 + 0.01;
    for (const [x, z, ry] of [
      [0, -off, 0],
      [0, off, Math.PI],
      [-off, 0, Math.PI / 2],
      [off, 0, -Math.PI / 2],
    ]) {
      const frame = box('mouthFrame', 0.95, 0.7, 0.06, M.soot, x, 0.62, z);
      frame.rotation.y = ry;
      const g = MeshBuilder.CreatePlane('mouth', { width: 0.75, height: 0.5, sideOrientation: 2 }, scene);
      g.parent = root;
      g.position.set(x * 1.06 + Math.sign(x) * 0.03, 0.6, z * 1.06 + Math.sign(z) * 0.03);
      g.rotation.y = ry;
      g.isPickable = false;
      own.push(g);
      this.mouths.push(g);
    }
    // Schornstein
    box('chimney', 0.5, 1.3, 0.5, M.brickDark, s / 2 - 0.4, H + 0.6, s / 2 - 0.4);
    box('chimneyTop', 0.62, 0.12, 0.62, M.soot, s / 2 - 0.4, H + 1.28, s / 2 - 0.4);
    this.chimneyTop = new TransformNode('chimneyTop', scene);
    this.chimneyTop.parent = root;
    this.chimneyTop.position.set(s / 2 - 0.4, H + 1.35, s / 2 - 0.4);
    // Statuslampe
    this.lamp = MeshBuilder.CreateSphere('lamp', { diameter: 0.2, segments: 6 }, scene);
    this.lamp.parent = root;
    this.lamp.position.set(-s / 2 + 0.25, H + 0.12, -s / 2 + 0.25);
    this.lamp.isPickable = false;
    own.push(this.lamp);
    // Rauchwölkchen (wiederverwendet)
    this.puffs = [];
    for (let i = 0; i < 5; i++) {
      const p = MeshBuilder.CreateBox('puff', { size: 0.28 }, scene);
      p.material = M.smoke;
      p.parent = this.chimneyTop;
      p.isPickable = false;
      p.setEnabled(false);
      own.push(p);
      this.puffs.push({ mesh: p, t: i * 0.6 });
    }
    this.t = Math.random() * 10;
    this.setData(data);
  }

  setData(data) {
    this.data = data;
    const M = mats(this.scene);
    const active = data.status === 'active' && !this.unpowered;
    this.lamp.material = active ? M.lampOn : data.status === 'blocked' || this.unpowered ? M.lampWarn : M.lampOff;
    for (const g of this.mouths) g.material = active ? this.glowMat : M.glowOff;
  }

  get aabb() {
    const p = this.root.position,
      h = this.size / 2 + 0.05;
    return { min: [p.x - h, p.y, p.z - h], max: [p.x + h, p.y + 3.1, p.z + h] };
  }

  /** Der ganze Ofen ist massiv (man kann darauf stehen) */
  get collider() {
    const p = this.root.position,
      h = this.size / 2 - 0.02;
    return { min: [p.x - h, p.y, p.z - h], max: [p.x + h, p.y + 1.7, p.z + h] };
  }

  update(dt) {
    this.t += dt;
    const active = this.data.status === 'active' && !this.unpowered;
    if (active) {
      const f = 0.75 + Math.sin(this.t * 5.3) * 0.12 + Math.sin(this.t * 12.7) * 0.08;
      this.glowMat.emissiveColor.set(1.0 * f, 0.45 * f, 0.08 * f);
    }
    for (const p of this.puffs) {
      if (!active) {
        p.mesh.setEnabled(false);
        continue;
      }
      p.t = (p.t + dt) % 3;
      const k = p.t / 3;
      p.mesh.setEnabled(true);
      p.mesh.position.set(Math.sin(p.t * 2 + this.t * 0.3) * 0.15 * k, k * 2.2, Math.cos(p.t * 1.7) * 0.15 * k);
      const sc = 0.5 + k * 1.6;
      p.mesh.scaling.set(sc, sc, sc);
      p.mesh.visibility = 1 - k;
    }
  }

  dispose() {
    for (const m of this.meshes) m.dispose();
    this.glowMat.dispose();
    this.chimneyTop.dispose();
    this.root.dispose();
  }
}

/** Grundgerüst für einfache Maschinen-Ansichten (Generator, Windrad) */
class SimpleView {
  constructor(scene, data) {
    this.scene = scene;
    this.size = MACHINES[data.type].size;
    this.root = new TransformNode('machine_' + data.id, scene);
    this.root.position.set(data.x + this.size / 2, data.baseY + 1, data.z + this.size / 2);
    this.meshes = [];
    this.t = Math.random() * 10;
  }
  mat(name, hex, emissive = 0) {
    const M = mats(this.scene);
    M.extra = M.extra || {};
    if (!M.extra[name]) {
      const m = new StandardMaterial('mX_' + name, this.scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(0.12, 0.12, 0.12);
      if (emissive) m.emissiveColor = Color3.FromHexString(hex).scale(emissive);
      M.extra[name] = m;
    }
    return M.extra[name];
  }
  box(name, w, h, d, mat, x, y, z, parent = this.root) {
    const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene);
    b.material = mat;
    b.position.set(x, y, z);
    b.parent = parent;
    b.isPickable = false;
    this.meshes.push(b);
    return b;
  }
  lampAt(x, y, z) {
    this.lamp = MeshBuilder.CreateSphere('lamp', { diameter: 0.2, segments: 6 }, this.scene);
    this.lamp.parent = this.root;
    this.lamp.position.set(x, y, z);
    this.lamp.isPickable = false;
    this.meshes.push(this.lamp);
  }
  setData(data) {
    this.data = data;
    const M = mats(this.scene);
    if (this.lamp) this.lamp.material = data.status === 'active' ? M.lampOn : data.status === 'blocked' ? M.lampWarn : M.lampOff;
  }
  get aabb() {
    const p = this.root.position,
      h = this.size / 2 + 0.05;
    return { min: [p.x - h, p.y, p.z - h], max: [p.x + h, p.y + this.height, p.z + h] };
  }
  get collider() {
    const p = this.root.position,
      h = this.size / 2 - 0.02;
    return { min: [p.x - h, p.y, p.z - h], max: [p.x + h, p.y + this.solidHeight, p.z + h] };
  }
  dispose() {
    for (const m of this.meshes) m.dispose();
    for (const n of this.nodes || []) n.dispose();
    this.root.dispose();
  }
}

/** Kohlegenerator: Gehäuse, Schwungrad, Auspuff mit Rauch */
export class GeneratorView extends SimpleView {
  constructor(scene, data) {
    super(scene, data);
    const s = this.size;
    this.height = 2.6;
    this.solidHeight = 1.4;
    const body = this.mat('genBody', MACHINES[data.type].color);
    const dark = mats(scene).dark;
    const steel = mats(scene).steel;
    this.box('gBase', s, 0.2, s, dark, 0, 0.1, 0);
    this.box('gBody', s - 0.3, 1.2, s - 0.5, body, 0, 0.8, 0.1);
    this.box('gGrill', s - 0.25, 0.5, 0.06, dark, 0, 0.8, -s / 2 + 0.22);
    this.box('gPipe', 0.22, 1.3, 0.22, steel, s / 2 - 0.35, 2.0, s / 2 - 0.45);
    // Schwungrad an der Seite
    this.wheel = MeshBuilder.CreateCylinder('gWheel', { diameter: 0.9, height: 0.12, tessellation: 12 }, scene);
    this.wheel.material = steel;
    this.wheel.parent = this.root;
    this.wheel.rotation.z = Math.PI / 2;
    this.wheel.position.set(-s / 2 + 0.08, 0.85, 0.1);
    this.wheel.isPickable = false;
    this.meshes.push(this.wheel);
    this.spoke = this.box('gSpoke', 0.06, 0.8, 0.1, dark, 0, 0, 0, this.wheel);
    this.spoke.position.y = 0.07;
    this.glow = this.box('gGlow', 0.5, 0.18, 0.04, this.mat('genGlow', '#ff8a2a', 0.9), 0, 0.8, -s / 2 + 0.18);
    this.lampAt(s / 2 - 0.3, 1.5, -s / 2 + 0.35);
    this.puffs = [];
    const smoke = this.mat('genSmoke', '#8a8a8a');
    for (let i = 0; i < 4; i++) {
      const p = this.box('gPuff', 0.22, 0.22, 0.22, smoke, s / 2 - 0.35, 2.7, s / 2 - 0.45);
      p.setEnabled(false);
      this.puffs.push({ mesh: p, t: i * 0.7 });
    }
    this.setData(data);
  }
  update(dt) {
    this.t += dt;
    const active = this.data.status === 'active';
    if (active) this.wheel.rotation.x += dt * 9;
    this.glow.setEnabled(active);
    for (const p of this.puffs) {
      if (!active) {
        p.mesh.setEnabled(false);
        continue;
      }
      p.t = (p.t + dt) % 2.8;
      const k = p.t / 2.8;
      p.mesh.setEnabled(true);
      p.mesh.position.y = 2.7 + k * 2;
      const sc = 0.6 + k * 1.8;
      p.mesh.scaling.set(sc, sc, sc);
      p.mesh.visibility = 0.8 * (1 - k);
    }
  }
}

/** Windrad: Mast mit drehendem Rotor */
export class WindmillView extends SimpleView {
  constructor(scene, data) {
    super(scene, data);
    this.height = 6.2;
    this.solidHeight = 5.2;
    const white = this.mat('wmWhite', '#e9edf2');
    const dark = mats(scene).dark;
    this.box('wBase', 0.9, 0.3, 0.9, dark, 0, 0.15, 0);
    this.box('wMast', 0.3, 5, 0.3, white, 0, 2.8, 0);
    this.box('wNacelle', 0.45, 0.45, 0.9, white, 0, 5.4, 0.1);
    this.hub = new TransformNode('wHub', scene);
    this.hub.parent = this.root;
    this.hub.position.set(0, 5.4, -0.4);
    this.nodes = [this.hub];
    for (let i = 0; i < 3; i++) {
      const arm = new TransformNode('wArm', scene);
      arm.parent = this.hub;
      arm.rotation.z = (i / 3) * Math.PI * 2;
      this.nodes.push(arm);
      const blade = this.box('wBlade', 0.22, 1.9, 0.05, white, 0, 1.05, 0, arm);
      blade.rotation.y = 0.25;
    }
    this.box('wCap', 0.25, 0.25, 0.2, dark, 0, 0, 0, this.hub);
    this.lampAt(0.2, 5.75, 0.3);
    this.setData(data);
  }
  update(dt) {
    this.t += dt;
    const speed = this.data.status === 'active' ? 1.6 + Math.sin(this.t * 0.3) * 0.4 : 0;
    this.hub.rotation.z += dt * speed;
  }
}

/** Strommast: Holzmast mit Querträger und Isolatoren */
export class PoleView extends SimpleView {
  constructor(scene, data) {
    super(scene, data);
    this.height = 6.4;
    this.solidHeight = 6;
    const wood = this.mat('poleWood', '#7a5230');
    const woodD = this.mat('poleWoodD', '#5a3a20');
    const ins = this.mat('poleIns', '#d8e6f0', 0.15);
    const dark = mats(scene).dark;
    this.box('pFoot', 0.6, 0.25, 0.6, dark, 0, 0.12, 0);
    this.box('pMast', 0.26, 6, 0.26, wood, 0, 3.1, 0);
    for (let y = 0.8; y < 5.5; y += 0.9) this.box('pRing', 0.3, 0.05, 0.3, woodD, 0, y, 0);
    this.box('pArm', 1.5, 0.14, 0.16, woodD, 0, 5.75, 0);
    this.box('pBrace1', 0.08, 0.7, 0.08, woodD, -0.3, 5.45, 0).rotation.z = -0.7;
    this.box('pBrace2', 0.08, 0.7, 0.08, woodD, 0.3, 5.45, 0).rotation.z = 0.7;
    for (const x of [-0.62, 0, 0.62]) {
      this.box('pIns', 0.1, 0.16, 0.1, ins, x, 5.9, 0);
      this.box('pInsC', 0.14, 0.04, 0.14, ins, x, 5.88, 0);
    }
    this.lampAt(0, 6.15, 0);
    this.setData(data);
  }
  update() {}
}

/** Wallbox: Ladesäule mit Display, Ladebalken und Kabel */
export class WallboxView extends SimpleView {
  constructor(scene, data) {
    super(scene, data);
    this.height = 2.2;
    this.solidHeight = 1.9;
    const body = this.mat('wbBody', '#e9edf2');
    const blue = this.mat('wbBlue', MACHINES[data.type].color, 0.25);
    const dark = mats(scene).dark;
    this.box('wbFoot', 0.8, 0.15, 0.6, dark, 0, 0.08, 0);
    this.box('wbPost', 0.6, 1.7, 0.4, body, 0, 1.0, 0);
    this.box('wbStripe', 0.62, 0.12, 0.42, blue, 0, 1.6, 0);
    this.box('wbScreen', 0.4, 0.3, 0.02, dark, 0, 1.3, -0.21);
    this.bar = this.box('wbBar', 0.34, 0.06, 0.02, this.mat('wbBarOn', '#3dff6e', 0.9), 0, 1.22, -0.225);
    this.box('wbPlug', 0.16, 0.22, 0.14, dark, 0.22, 0.85, -0.25);
    // Kabelschlaufe
    for (let i = 0; i < 6; i++) {
      const a = (i / 5) * Math.PI;
      this.box('wbCable', 0.06, 0.06, 0.06, dark, 0.32 + Math.sin(a) * 0.12, 0.85 - (1 - Math.cos(a)) * 0.25, -0.25);
    }
    this.lampAt(0, 1.95, -0.1);
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    const f = Math.max(0.02, Math.min(1, (data.charge || 0) / 6000));
    this.bar.scaling.x = f;
    this.bar.position.x = -0.17 + 0.17 * f;
  }
  update(dt) {
    this.t += dt;
    this.bar.visibility = this.data.status === 'active' && !this.unpowered ? 0.6 + Math.sin(this.t * 4) * 0.4 : 0.4;
  }
}

/** Passende 3D-Ansicht je Maschinentyp */
export function createMachineView(scene, data) {
  const def = MACHINES[data.type];
  if (def?.kind === 'smelter') return new SmelterView(scene, data);
  if (def?.kind === 'generator') return def.fuelless ? new WindmillView(scene, data) : new GeneratorView(scene, data);
  if (def?.kind === 'pole') return new PoleView(scene, data);
  if (def?.kind === 'wallbox') return new WallboxView(scene, data);
  return new MachineView(scene, data);
}
