/**
 * Sichtbare 3D-Darstellung einer Maschine (Platzhalter-Modelle aus Grundformen).
 * Die Maschinen arbeiten sichtbar: Bohrkopf rotiert und fährt mit dem Schacht nach unten,
 * Statuslampe zeigt aktiv (grün) / blockiert (orange) / fertig (grau).
 */
import { MeshBuilder, TransformNode, StandardMaterial, Color3 } from '../core/babylon.js';
import { MACHINES } from './MachineRegistry.js';
import { batCap } from './Power.js';
import { plateMat, beamMat, grilleMat, hazardMat, panelMat, concreteMat, glassMat, texMat, batteryMat, woodMat, brickMat } from './MachineTextures.js';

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
    const body = plateMat(scene, def.color || '#f2b134');
    const beam = beamMat(scene);
    const T = {
      beam,
      grille: grilleMat(scene),
      hazard: hazardMat(scene),
      panel: panelMat(scene),
      concrete: concreteMat(scene),
      glass: glassMat(scene),
    };
    this.tmat = T;

    // Fundamente, Stützen mit Kreuzverstrebung, Rahmen
    for (const [lx, lz] of [
      [-half, -half],
      [half, -half],
      [-half, half],
      [half, half],
    ]) {
      box('foot', 0.42, 0.14, 0.42, T.concrete, lx, 0.07, lz);
      box('leg', 0.2, 2.6, 0.2, beam, lx, 1.3, lz);
    }
    const bl = Math.hypot(2 * half, 2.0);
    const ang = Math.atan2(2 * half, 2.0);
    for (const sgn of [-1, 1]) {
      box('braceX', 0.07, bl, 0.07, M.dark, 0, 1.4, sgn * half).rotation.z = sgn * ang;
      box('braceZ', 0.07, bl, 0.07, M.dark, sgn * half, 1.4, 0).rotation.x = sgn * ang;
    }
    box('beamA', s + 0.5, 0.12, 0.14, M.dark, 0, 0.3, -half);
    box('beamB', s + 0.5, 0.12, 0.14, M.dark, 0, 0.3, half);
    box('beamC', 0.14, 0.12, s + 0.5, M.dark, -half, 0.3, 0);
    box('beamD', 0.14, 0.12, s + 0.5, M.dark, half, 0.3, 0);
    // Rahmen oben: vier Träger + Gitterrost-Plattform
    for (const sgn of [-1, 1]) {
      box('topX', s + 0.55, 0.22, 0.22, beam, 0, 2.6, sgn * half);
      box('topZ', 0.22, 0.22, s + 0.55, beam, sgn * half, 2.6, 0);
    }
    box('deck', s + 0.3, 0.08, s + 0.3, T.grille, 0, 2.66, 0);
    // Geländer an der Plattform
    for (const sgn of [-1, 1]) {
      box('rail', s + 0.5, 0.05, 0.05, T.hazard, 0, 3.15, sgn * half);
      box('rail', 0.05, 0.05, s + 0.5, T.hazard, sgn * half, 3.15, 0);
    }
    for (const [lx, lz] of [
      [-half, -half],
      [half, -half],
      [-half, half],
      [half, half],
    ])
      box('post', 0.06, 0.5, 0.06, M.dark, lx, 2.9, lz);

    // Motorgehäuse mit Lüftungsgittern und Warnstreifen
    const motorW = Math.min(1.5, s * 0.72);
    this.top = 3.9;
    box('motor', motorW, 0.95, motorW, body, 0, 3.2, 0);
    box('motorBand', motorW + 0.04, 0.14, motorW + 0.04, T.hazard, 0, 2.8, 0);
    box('motorCap', motorW * 0.7, 0.18, motorW * 0.7, plateMat(scene, '#3a3f47'), 0, 3.76, 0);
    for (const sgn of [-1, 1]) {
      box('vent', 0.03, 0.5, motorW * 0.6, T.grille, sgn * (motorW / 2 + 0.015), 3.22, 0);
      box('vent', motorW * 0.6, 0.5, 0.03, T.grille, 0, 3.22, sgn * (motorW / 2 + 0.015));
    }
    // Auspuff
    box('exhaust', 0.14, 0.7, 0.14, M.steel, motorW / 2 - 0.12, 4.0, -motorW / 2 + 0.12);
    box('exhaustCap', 0.2, 0.06, 0.2, M.dark, motorW / 2 - 0.12, 4.36, -motorW / 2 + 0.12);
    // Schaltkasten mit Bildschirm am Rahmen
    box('ctrl', 0.5, 0.6, 0.22, plateMat(scene, '#4a505a'), -half + 0.45, 1.5, -half - 0.05);
    box('ctrlScreen', 0.42, 0.42, 0.02, T.panel, -half + 0.45, 1.52, -half - 0.17);

    // Typ-spezifische Aufbauten
    this.spinners = [];
    if (data.type === 'excavator') {
      // Fahrerkabine mit Scheiben
      box('cab', 0.7, 0.6, 0.6, body, -motorW / 2 - 0.1, 3.0, motorW / 2 - 0.2);
      box('cabGlass', 0.72, 0.36, 0.5, T.glass, -motorW / 2 - 0.1, 3.08, motorW / 2 - 0.2);
      box('cabRoof', 0.8, 0.06, 0.7, M.dark, -motorW / 2 - 0.1, 3.33, motorW / 2 - 0.2);
    } else if (data.type === 'stonedrill') {
      // Bohrturm mit Seilrolle
      for (const [lx, lz] of [
        [-0.35, -0.35],
        [0.35, -0.35],
        [-0.35, 0.35],
        [0.35, 0.35],
      ]) {
        const leg = box('derrick', 0.07, 1.9, 0.07, beam, lx * 0.8, 4.55, lz * 0.8);
        leg.rotation.z = lx * 0.22;
        leg.rotation.x = -lz * 0.22;
      }
      for (const y of [4.0, 4.6, 5.1]) box('derrickRing', 0.55 - (y - 4) * 0.25, 0.05, 0.55 - (y - 4) * 0.25, M.dark, 0, y, 0);
      const wheel = MeshBuilder.CreateCylinder('pulley', { diameter: 0.45, height: 0.08, tessellation: 12 }, scene);
      wheel.material = M.steel;
      wheel.parent = root;
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(0, 5.5, 0);
      wheel.isPickable = false;
      own.push(wheel);
      this.spinners.push({ mesh: wheel, axis: 'y', speed: 6 });
      this.top = 5.8;
    } else if (data.type === 'oredrill') {
      // Erzscanner: rotierende Antenne mit leuchtendem Kristall
      const mast = box('scanMast', 0.08, 0.8, 0.08, M.steel, 0, 4.2, 0);
      this.dish = new TransformNode('dish', scene);
      this.dish.parent = root;
      this.dish.position.set(0, 4.6, 0);
      const d1 = box('dishArm', 0.9, 0.06, 0.12, plateMat(scene, '#b9a3ff'), 0, 0, 0, this.dish);
      box('dishTip', 0.14, 0.14, 0.14, texMat(scene, 'crystalGlow', (ctx) => {
        ctx.fillStyle = '#b388ff';
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = '#efe3ff';
        ctx.fillRect(8, 8, 10, 10);
      }, { emissive: 0.8 }), 0.45, 0.05, 0, this.dish);
      this.spinners.push({ mesh: this.dish, axis: 'y', speed: 2.5 });
      void d1;
      void mast;
      this.top = 4.8;
    } else if (data.type === 'bigdrill') {
      // Hydraulikzylinder und zweiter Auspuff, Fahrerhaus
      for (const [lx, lz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        box('piston', 0.22, 1.2, 0.22, M.steel, lx * (motorW / 2 + 0.35), 3.2, lz * (motorW / 2 + 0.35));
        box('pistonRod', 0.1, 0.5, 0.1, M.bit, lx * (motorW / 2 + 0.35), 3.95, lz * (motorW / 2 + 0.35));
      }
      box('exhaust2', 0.18, 1.0, 0.18, M.steel, -motorW / 2 + 0.15, 4.15, -motorW / 2 + 0.15);
      box('cab', 0.9, 0.7, 0.8, body, half - 0.7, 3.05, half - 0.7);
      box('cabGlass', 0.92, 0.4, 0.6, T.glass, half - 0.7, 3.15, half - 0.7);
      this.top = 4.7;
    }

    // Statuslampe (Rundumleuchte)
    this.lamp = MeshBuilder.CreateSphere('lamp', { diameter: 0.24, segments: 6 }, scene);
    this.lamp.parent = root;
    this.lamp.position.set(motorW / 2 - 0.08, 3.92, motorW / 2 - 0.08);
    this.lamp.isPickable = false;
    own.push(this.lamp);
    this._box = box;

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
      const plate = box('scoop', s - 0.3, 0.25, s - 0.3, body, 0, 0.15, 0, this.head);
      for (let i = 0; i < 4; i++) {
        const t = box('tooth', 0.22, 0.3, 0.22, M.bit, -s / 2 + 0.5 + i * ((s - 1) / 3), -0.1, 0, this.head);
        t.rotation.x = Math.PI / 4;
      }
      plate.rotation.y = 0;
    } else if (data.type === 'bigdrill') {
      // Großbohranlage: breiter Bohrkopf mit Zähnen
      const disk = MeshBuilder.CreateCylinder('bdDisk', { diameter: s - 0.7, height: 0.35, tessellation: 16 }, scene);
      disk.material = body;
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
    // unter Tage: Akku-Pack mit Ladeanzeige
    if (data.ug && !this.batPack && this._box) {
      const half = this.size / 2 + 0.15;
      this.batPack = this._box('batPack', 0.32, 0.7, 0.6, batteryMat(this.scene), half + 0.22, 1.3, 0);
      this._box('batCap', 0.36, 0.06, 0.64, M.dark, half + 0.22, 1.68, 0);
      this.batBar = this._box('batBar', 0.02, 0.6, 0.08, texMat(this.scene, 'batGlow', (ctx) => {
        ctx.fillStyle = '#3dff6e';
        ctx.fillRect(0, 0, 32, 32);
      }, { emissive: 0.9 }), half + 0.39, 1.3, 0.2);
    }
    if (this.batBar) {
      const f = Math.max(0.03, Math.min(1, (data.bat || 0) / batCap()));
      this.batBar.scaling.y = f;
      this.batBar.position.y = 1.0 + 0.3 * f;
    }
  }

  /** Kollisions-/Auswahlbox (Weltkoordinaten) */
  get aabb() {
    const p = this.root.position,
      h = this.size / 2 + 0.25;
    return { min: [p.x - h, p.y, p.z - h], max: [p.x + h, p.y + (this.top || 3.9), p.z + h] };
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
    if (active) for (const sp of this.spinners) sp.mesh.rotation[sp.axis] += dt * sp.speed;
    if (active) {
      this.spin += dt * (this.data.type === 'excavator' ? 2 : this.data.type === 'bigdrill' ? 3 : 14);
      this.head.rotation.y = this.data.type === 'excavator' ? Math.sin(this.spin) * 0.15 : this.spin;
      this.head.position.x = this.data.type === 'excavator' ? Math.sin(this.spin * 3) * 0.04 : 0;
    }
  }

  dispose() {
    for (const m of this.meshes) m.dispose();
    this.head.dispose();
    this.dish?.dispose();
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
    const brick = brickMat(scene),
      brickD = brickMat(scene, '#5e3b2e'),
      iron = beamMat(scene, '#4a4f58');
    box('base', s, 0.25, s, concreteMat(scene), 0, 0.125, 0);
    box('body', s - 0.12, H - 0.4, s - 0.12, brick, 0, 0.25 + (H - 0.4) / 2, 0);
    box('cap', s, 0.18, s, brickD, 0, H - 0.06, 0);
    // Eisenbänder um den Ofen
    for (const y of [0.32, 1.3]) box('band', s - 0.06, 0.08, s - 0.06, iron, 0, y, 0);
    // Erztrichter oben
    box('hopper', 0.7, 0.3, 0.7, plateMat(scene, '#6b7280'), -s / 2 + 0.55, H + 0.15, s / 2 - 0.55);
    box('hopperTop', 0.9, 0.1, 0.9, plateMat(scene, '#4a505a'), -s / 2 + 0.55, H + 0.35, s / 2 - 0.55);
    this.ore = box('hopperOre', 0.72, 0.04, 0.72, texMat(scene, 'oreFill', (ctx) => {
      for (let y = 0; y < 32; y += 4) for (let x = 0; x < 32; x += 4) {
        ctx.fillStyle = ['#3a3a42', '#8d6e63', '#c9a48a', '#1d1d22'][(x * 7 + y * 3) % 4];
        ctx.fillRect(x, y, 4, 4);
      }
    }), -s / 2 + 0.55, H + 0.39, s / 2 - 0.55);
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
    box('chimney', 0.5, 1.3, 0.5, brickD, s / 2 - 0.4, H + 0.6, s / 2 - 0.4);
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
    this.ore?.setEnabled(Object.keys(data.slots || {}).some((k) => k !== 'coal' && k !== 'akku' && data.slots[k] > 0));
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
    const body = plateMat(scene, MACHINES[data.type].color);
    const dark = mats(scene).dark;
    const steel = mats(scene).steel;
    this.box('gBase', s, 0.2, s, concreteMat(scene), 0, 0.1, 0);
    this.box('gBody', s - 0.3, 1.2, s - 0.5, body, 0, 0.8, 0.1);
    this.box('gBand', s - 0.26, 0.12, s - 0.46, hazardMat(scene), 0, 0.26, 0.1);
    this.box('gGrill', s - 0.25, 0.5, 0.06, grilleMat(scene), 0, 0.8, -s / 2 + 0.22);
    // Kühlrippen an der Rückseite
    for (let i = 0; i < 5; i++) this.box('gFin', 0.05, 0.8, 0.3, beamMat(scene), -s / 2 + 0.45 + i * 0.25, 0.85, s / 2 - 0.05);
    // Kohletrichter (Kohle sichtbar, solange der Slot gefüllt ist)
    this.box('gHopper', 0.6, 0.35, 0.6, plateMat(scene, '#3a3f47'), -s / 2 + 0.55, 1.58, s / 2 - 0.6);
    this.coal = this.box('gCoal', 0.5, 0.05, 0.5, texMat(scene, 'coalFill', (ctx) => {
      for (let y = 0; y < 32; y += 4) for (let x = 0; x < 32; x += 4) {
        ctx.fillStyle = (x + y) % 8 ? '#16161b' : '#4a4b57';
        ctx.fillRect(x, y, 4, 4);
      }
    }), -s / 2 + 0.55, 1.77, s / 2 - 0.6);
    this.box('gPanel', 0.45, 0.35, 0.03, panelMat(scene), s / 2 - 0.5, 1.1, -s / 2 + 0.24);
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
    this.coal.setEnabled((this.data.slots?.coal || 0) > 0);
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
    const white = plateMat(scene, '#e9edf2');
    const dark = mats(scene).dark;
    this.box('wBase', 0.9, 0.3, 0.9, concreteMat(scene), 0, 0.15, 0);
    this.box('wMast', 0.3, 5, 0.3, white, 0, 2.8, 0);
    for (const y of [1.2, 2.6, 4.0]) this.box('wRing', 0.34, 0.06, 0.34, dark, 0, y, 0);
    this.box('wDoor', 0.18, 0.4, 0.02, plateMat(scene, '#8b9099'), 0, 0.55, -0.16);
    this.box('wNacelle', 0.45, 0.45, 0.9, white, 0, 5.4, 0.1);
    this.box('wStripe', 0.47, 0.08, 0.92, plateMat(scene, '#e53935'), 0, 5.4, 0.1);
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
    const wood = woodMat(scene, '#7a5230');
    const woodD = woodMat(scene, '#5a3a20');
    const ins = this.mat('poleIns', '#d8e6f0', 0.15);
    const dark = mats(scene).dark;
    this.box('pFoot', 0.6, 0.25, 0.6, concreteMat(scene), 0, 0.12, 0);
    this.box('pSign', 0.22, 0.22, 0.02, hazardMat(scene), 0, 1.6, -0.14);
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
    const body = plateMat(scene, '#e9edf2');
    const blue = this.mat('wbBlue', MACHINES[data.type].color, 0.25);
    const dark = mats(scene).dark;
    this.box('wbFoot', 0.8, 0.15, 0.6, concreteMat(scene), 0, 0.08, 0);
    this.box('wbRoof', 0.9, 0.06, 0.7, plateMat(scene, '#2e8bff'), 0, 1.9, -0.05);
    this.box('wbPost', 0.6, 1.7, 0.4, body, 0, 1.0, 0);
    this.box('wbStripe', 0.62, 0.12, 0.42, blue, 0, 1.6, 0);
    this.box('wbScreen', 0.4, 0.3, 0.02, panelMat(scene), 0, 1.3, -0.21);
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
    const f = Math.max(0.02, Math.min(1, (data.charge || 0) / batCap()));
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
