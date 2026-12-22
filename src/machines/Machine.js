/**
 * Sichtbare 3D-Darstellung der Gebäude – Designsatz „Industrial Mining“.
 * Gestaltung nach einer Teileliste aus ChatGPT (Style-Guide: Industrie-Gelb, Anthrazit,
 * Stahl, cyanfarbene Energie, orange Glut), umgesetzt mit den Pixel-Texturen des Spiels.
 *
 * Gemeinsame Regeln:
 *  - Ursprung = Mitte der Grundfläche auf Bodenhöhe, nichts ragt über die Grundfläche hinaus
 *  - Abbaumaschinen haben einen offenen Rahmen: der Schacht darunter bleibt frei,
 *    Bohrkopf und Gestänge fahren sichtbar mit nach unten
 *  - unter Tage wird das Modell auf die freie Raumhöhe gestaucht und bekommt einen Akku-Pack
 *  - Statuslampe: grün = läuft, orange = Problem, grau = fertig/aus
 */
import { MeshBuilder, TransformNode, StandardMaterial, Color3, Vector4 } from '../core/babylon.js';
import { repeatTexture } from '../world/TextureAtlas.js';
import { MACHINES } from './MachineRegistry.js';
import { rocketLift, countdownLeft, seatAngle, SEATS } from './Rocket.js';
import { batCap } from './Power.js';
import { batteryCap } from './MachineRegistry.js';
import { windFactor } from '../world/WeatherState.js';
import { plateMat, beamMat, grilleMat, hazardMat, panelMat, concreteMat, glassMat, texMat, batteryMat, woodMat, brickMat } from './MachineTextures.js';

/** Farbpalette des Style-Guides */
export const PAL = {
  yellow: '#D99A32',
  anthracite: '#343B40',
  steel: '#69747A',
  dark: '#252A2D',
  rust: '#B65E36',
  wood: '#805A38',
  energy: '#32D5B0',
  blue: '#43B9E8',
  ember: '#FF9D36',
  red: '#E84D3D',
  light: '#E4DCC7',
  white: '#F2F5F8',
};

// ---------------------------------------------------------------------------
// Materialien
// ---------------------------------------------------------------------------
const flatCache = new WeakMap();
/** einfarbiges Material (optional leuchtend), pro Szene zwischengespeichert */
function flatMat(scene, key, hex, { emissive = 0, unlit = false } = {}) {
  let st = flatCache.get(scene);
  if (!st) flatCache.set(scene, (st = new Map()));
  if (st.has(key)) return st.get(key);
  const c = Color3.FromHexString(hex);
  const m = new StandardMaterial('mf_' + key, scene);
  m.diffuseColor = c;
  m.specularColor = new Color3(0.12, 0.12, 0.12);
  if (emissive) m.emissiveColor = c.scale(emissive);
  if (unlit) {
    m.disableLighting = true;
    m.emissiveColor = c;
  }
  st.set(key, m);
  return m;
}
const LAMPS = { on: '#3dff6e', warn: '#ffae2b', off: '#6b6b6b' };
const lampMat = (scene, state) => flatMat(scene, 'lamp_' + state, LAMPS[state], { emissive: state === 'off' ? 0.2 : 0.95 });
const glowMat = (scene, hex) => flatMat(scene, 'glow' + hex, hex, { unlit: true });

const oreFill = (scene) =>
  texMat(scene, 'oreFill', (ctx) => {
    for (let y = 0; y < 32; y += 4)
      for (let x = 0; x < 32; x += 4) {
        ctx.fillStyle = ['#3a3a42', '#8d6e63', '#c9a48a', '#1d1d22'][(x * 7 + y * 3) % 4];
        ctx.fillRect(x, y, 4, 4);
      }
  });
const coalFill = (scene) =>
  texMat(scene, 'coalFill', (ctx) => {
    for (let y = 0; y < 32; y += 4)
      for (let x = 0; x < 32; x += 4) {
        ctx.fillStyle = (x + y) % 8 ? '#16161b' : '#4a4b57';
        ctx.fillRect(x, y, 4, 4);
      }
  });
/** gelbes Warnschild mit Blitz */
const voltSign = (scene) =>
  texMat(scene, 'voltSign', (ctx) => {
    ctx.fillStyle = '#1d1f22';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = PAL.yellow;
    ctx.fillRect(2, 2, 28, 28);
    ctx.fillStyle = '#1d1f22';
    for (const [x, y, w, h] of [
      [17, 5, 4, 3],
      [15, 8, 4, 3],
      [13, 11, 4, 3],
      [11, 14, 10, 3],
      [16, 17, 4, 3],
      [14, 20, 4, 3],
      [12, 23, 4, 4],
    ])
      ctx.fillRect(x, y, w, h);
  });
const ingotMat = (scene) =>
  texMat(scene, 'ingotOut', (ctx) => {
    ctx.fillStyle = '#c9ced6';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#eef1f5';
    ctx.fillRect(0, 0, 32, 6);
    ctx.fillStyle = '#8d939c';
    ctx.fillRect(0, 26, 32, 6);
  });

// ---------------------------------------------------------------------------
// Basisklasse
// ---------------------------------------------------------------------------
class View {
  constructor(scene, data, world) {
    this.scene = scene;
    this.data = data;
    this.world = world;
    const def = MACHINES[data.type];
    const s = (this.size = def.size);
    this.consumer = !!def.demand;
    this.root = new TransformNode('machine_' + data.id, scene);
    this.root.position.set(data.x + s / 2, data.baseY + 1, data.z + s / 2);
    // alles Gebaute hängt an body (wird unter Tage gestaucht), Bohrkopf & Gestänge direkt am root
    this.body = new TransformNode('machineBody_' + data.id, scene);
    this.body.parent = this.root;
    this.meshes = [];
    this.ownMats = [];
    this.lamps = [];
    this.spinners = [];
    this.puffs = [];
    this.scaleY = 1;
    this.t = Math.random() * 10;
    // Standard-Materialien des Style-Guides
    this.M = {
      yellow: plateMat(scene, PAL.yellow),
      anth: plateMat(scene, PAL.anthracite),
      steel: plateMat(scene, PAL.steel),
      dark: plateMat(scene, PAL.dark),
      beam: beamMat(scene, PAL.steel),
      beamDark: beamMat(scene, PAL.anthracite),
      light: plateMat(scene, PAL.light),
      hazard: hazardMat(scene),
      grille: grilleMat(scene),
      concrete: concreteMat(scene),
      glass: glassMat(scene),
      cyan: glowMat(scene, PAL.blue),
      energy: glowMat(scene, PAL.energy),
      rivet: flatMat(scene, 'rivet', '#9aa3ab'),
    };
  }

  // --- Bauteile ---------------------------------------------------------------
  add(mesh, mat, x, y, z, parent) {
    mesh.material = mat;
    mesh.position.set(x, y, z);
    mesh.parent = parent || this.body;
    mesh.isPickable = false;
    this.meshes.push(mesh);
    return mesh;
  }
  node(name, x, y, z, parent) {
    const n = new TransformNode(name, this.scene);
    n.parent = parent || this.body;
    n.position.set(x, y, z);
    return n;
  }
  box(name, w, h, d, mat, x, y, z, parent) {
    return this.add(MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene), mat, x, y, z, parent);
  }
  /** Zylinder (rt/rb für Kegel und Trichter) */
  cyl(name, r, h, mat, x, y, z, parent, { rt = r, rb = r, tess = 12 } = {}) {
    return this.add(MeshBuilder.CreateCylinder(name, { diameterTop: rt * 2, diameterBottom: rb * 2, height: h, tessellation: tess }, this.scene), mat, x, y, z, parent);
  }
  torus(name, r, tube, mat, x, y, z, parent) {
    return this.add(MeshBuilder.CreateTorus(name, { diameter: r * 2, thickness: tube * 2, tessellation: 18 }, this.scene), mat, x, y, z, parent);
  }
  /** quadratischer Rahmen aus vier Balken (Mitte bleibt offen) */
  frame(name, size, bar, h, mat, y, parent) {
    const o = size / 2 - bar / 2;
    this.box(name, size, h, bar, mat, 0, y, -o, parent);
    this.box(name, size, h, bar, mat, 0, y, o, parent);
    this.box(name, bar, h, size - 2 * bar, mat, -o, y, 0, parent);
    this.box(name, bar, h, size - 2 * bar, mat, o, y, 0, parent);
  }
  /** Nieten an den Ecken einer Fläche (z-Seite) */
  rivetsZ(w, h, x, y, z) {
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) this.box('rivet', 0.06, 0.06, 0.03, this.M.rivet, x + sx * (w / 2 - 0.08), y + sy * (h / 2 - 0.08), z);
  }
  lamp(x, y, z, r = 0.1, h = 0.16, parent) {
    const l = this.cyl('lamp', r, h, lampMat(this.scene, 'off'), x, y, z, parent, { tess: 8 });
    this.lamps.push(l);
    return l;
  }
  /** eigenes Leucht-Material (pulsiert unabhängig) */
  ownGlow(hex) {
    const m = new StandardMaterial('mg_' + this.data.id + '_' + this.ownMats.length, this.scene);
    m.diffuseColor = new Color3(0, 0, 0);
    m.specularColor = new Color3(0, 0, 0);
    m.disableLighting = true;
    m.emissiveColor = Color3.FromHexString(hex);
    m._base = Color3.FromHexString(hex);
    this.ownMats.push(m);
    return m;
  }
  pulse(m, k) {
    m.emissiveColor.set(m._base.r * k, m._base.g * k, m._base.b * k);
  }
  spin(mesh, axis, speed) {
    this.spinners.push({ mesh, axis, speed });
  }
  smoke(n, x, y, z, { period = 2.8, rise = 2, size = 0.24, hex = '#8a8a8a' } = {}) {
    const mat = flatMat(this.scene, 'smoke' + hex, hex, { emissive: 0.35 });
    for (let i = 0; i < n; i++) {
      const p = this.box('puff', size, size, size, mat, x, y, z);
      p.setEnabled(false);
      this.puffs.push({ mesh: p, t: (i / n) * period, period, rise, x, y, z });
    }
  }
  updateSmoke(dt, on) {
    for (const p of this.puffs) {
      if (!on) {
        p.mesh.setEnabled(false);
        continue;
      }
      p.t = (p.t + dt) % p.period;
      const k = p.t / p.period;
      p.mesh.setEnabled(true);
      p.mesh.position.set(p.x + Math.sin(p.t * 2 + this.t * 0.3) * 0.12 * k, p.y + k * p.rise, p.z + Math.cos(p.t * 1.7) * 0.12 * k);
      const sc = 0.6 + k * 1.8;
      p.mesh.scaling.set(sc, sc, sc);
      p.mesh.visibility = 0.85 * (1 - k);
    }
  }

  /** Raumhöhe prüfen: unter Tage (oder unter Überhängen) wird das Modell gestaucht */
  fitHeight() {
    const d = this.data,
      s = this.size,
      need = this.height;
    let free = need;
    if (this.world?.isSolid)
      outer: for (let k = 1; k <= Math.ceil(need); k++)
        for (let dz = 0; dz < s; dz++)
          for (let dx = 0; dx < s; dx++)
            if (this.world.isSolid(d.x + dx, d.baseY + k, d.z + dz)) {
              free = k - 1;
              break outer;
            }
    this.scaleY = Math.max(0.3, Math.min(1, free / need));
    this.body.scaling.y = this.scaleY;
  }

  // --- Zustand ----------------------------------------------------------------
  get active() {
    return this.data.status === 'active' && !(this.consumer && this.unpowered);
  }
  setData(data) {
    this.data = data;
    const st = this.active ? 'on' : data.status === 'blocked' || (this.consumer && this.unpowered) ? 'warn' : 'off';
    if (st !== this._lampState) {
      this._lampState = st;
      const m = lampMat(this.scene, st);
      for (const l of this.lamps) l.material = m;
    }
    this.battery(data);
  }
  /** unter Tage: Akku-Pack mit Ladeanzeige an der vorgesehenen Stelle */
  battery(data) {
    const b = this.batMount;
    if (data.ug && b && !this.batBar) {
      this.box('batPack', b.w, b.h, b.d, batteryMat(this.scene), b.x, b.y, b.z);
      this.box('batCap', b.w + 0.04, 0.05, b.d + 0.04, this.M.dark, b.x, b.y + b.h / 2 + 0.025, b.z);
      const mat = glowMat(this.scene, '#3dff6e');
      this.batBarH = b.h * 0.8;
      this.batBarY = b.y;
      this.batBar = b.side === 'z' ? this.box('batBar', 0.07, this.batBarH, 0.02, mat, b.x, b.y, b.z + b.sign * (b.d / 2 + 0.012)) : this.box('batBar', 0.02, this.batBarH, 0.07, mat, b.x + b.sign * (b.w / 2 + 0.012), b.y, b.z);
    }
    if (this.batBar) {
      const f = Math.max(0.03, Math.min(1, (data.bat || 0) / batCap()));
      if (f !== this._batF) {
        this._batF = f;
        this.batBar.scaling.y = f;
        this.batBar.position.y = this.batBarY - this.batBarH / 2 + (this.batBarH * f) / 2;
      }
    }
  }
  /** Drehteile weiterdrehen (nur im Betrieb) */
  turn(dt) {
    if (this.active) for (const sp of this.spinners) sp.mesh.rotation[sp.axis] += dt * sp.speed;
  }

  // --- Kollision & Auswahl ----------------------------------------------------
  /** Auswahlbox (Weltkoordinaten) */
  get aabb() {
    const p = this.root.position,
      h = this.size / 2 + 0.05;
    return { min: [p.x - h, p.y, p.z - h], max: [p.x + h, p.y + this.height * this.scaleY, p.z + h] };
  }
  /** massiver Teil (Spieler stoßen an / stehen darauf) */
  get collider() {
    const p = this.root.position,
      c = this.solid,
      k = this.scaleY;
    return { min: [p.x - c.h, p.y + c.y0 * k, p.z - c.h], max: [p.x + c.h, p.y + c.y1 * k, p.z + c.h] };
  }
  /** Höhe, an der Stromkabel ansetzen */
  get attach() {
    return this.attachY * this.scaleY;
  }
  /** Seitlicher Versatz des Kabelanschlusses zur Mitte [x, z] (Standard: mittig über der Maschine) */
  get attachOffset() {
    return this.attachOff || null;
  }
  update(dt) {
    this.t += dt;
    this.turn(dt);
  }
  dispose() {
    this.root.dispose();
    for (const m of this.ownMats) m.dispose();
  }
}

// ---------------------------------------------------------------------------
// Abbaumaschinen: Bohrkopf & Gestänge fahren mit dem Schacht nach unten
// ---------------------------------------------------------------------------
class MinerView extends View {
  /** shaft: Gestänge (am root), headAttach: Höhe im Kopf, an der das Gestänge endet */
  initHead({ shaft, shaftTop, headAttach }) {
    this.head = this.node('head', 0, 0, 0, this.root);
    this.shaft = shaft;
    shaft.parent = this.root;
    this.shaftTop = shaftTop;
    this.headAttach = headAttach;
  }
  setData(data) {
    super.setData(data);
    this._targetHeadY = data.headY - data.baseY + 0.02;
  }
  update(dt) {
    super.update(dt);
    const cur = this.head.position.y;
    const target = this._targetHeadY ?? 0;
    this.head.position.y = Math.abs(target - cur) > 6 ? target : cur + (target - cur) * Math.min(1, dt * 6);
    const top = this.shaftTop * this.scaleY;
    const bottom = this.head.position.y + this.headAttach;
    const len = Math.max(0.05, top - bottom);
    this.shaft.scaling.y = len;
    this.shaft.position.y = top - len / 2;
    if (this.active) this.work(dt);
  }
  work() {}
}

/** 1) Automatischer Bagger (3×3): Schaufelrad am Teleskoparm, Kabine, Drehkranz */
export class ExcavatorView extends MinerView {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 3.25;
    this.solid = { h: 0.9, y0: 0.9, y1: 2.9 };
    this.attachY = 2.9;
    // offener Grundrahmen über dem Abbaufeld
    this.frame('base', 3, 0.4, 0.4, M.anth, 0.2);
    for (const z of [-1.505, 1.505]) this.box('baseHz', 2.9, 0.12, 0.02, M.hazard, 0, 0.3, z);
    for (const x of [-0.75, 0.75]) this.box('crossBeam', 0.3, 0.3, 2.6, M.beam, x, 0.55, 0);
    // Drehkranz mit Bolzen
    const ring = this.cyl('turntable', 0.75, 0.2, M.dark, 0, 0.8, 0.15, null, { tess: 16 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.box('bolt', 0.12, 0.06, 0.12, M.rivet, Math.cos(a) * 0.6, 0.12, Math.sin(a) * 0.6, ring);
    }
    this.spin(ring, 'y', 0.5);
    // Maschinenkörper
    this.box('body', 2, 1, 1.6, M.yellow, 0, 1.4, 0.15);
    this.box('bodyHz', 2.02, 0.12, 1.62, M.hazard, 0, 0.96, 0.15);
    this.rivetsZ(2, 1, 0, 1.4, -0.665);
    this.rivetsZ(2, 1, 0, 1.4, 0.965);
    for (const x of [-1.01, 1.01]) this.box('sideLight', 0.03, 0.2, 0.14, M.cyan, x, 1.5, -0.35);
    // Motorabdeckung hinten links mit Lüftung & Auspuff
    this.box('motorCover', 1.0, 0.6, 0.9, M.anth, -0.45, 2.2, 0.45);
    this.box('motorVent', 0.02, 0.4, 0.6, M.grille, -0.96, 2.2, 0.45);
    this.box('motorVentTop', 0.7, 0.02, 0.6, M.grille, -0.45, 2.51, 0.45);
    this.cyl('exhaust', 0.08, 0.7, M.steel, -0.8, 2.75, 0.75);
    this.cyl('exhaustCap', 0.11, 0.06, M.dark, -0.8, 3.12, 0.75);
    this.smoke(3, -0.8, 3.2, 0.75, { period: 2.4, rise: 1.6, size: 0.18 });
    // Fahrerkabine vorne rechts, Fenster zum Schaufelrad
    this.box('cab', 0.9, 1.0, 0.9, M.steel, 0.5, 2.4, -0.25);
    this.box('cabWindow', 0.75, 0.6, 0.03, M.glass, 0.5, 2.5, -0.71);
    this.box('cabSide', 0.03, 0.5, 0.6, M.glass, 0.96, 2.5, -0.25);
    this.box('cabRoof', 1.0, 0.08, 1.0, M.dark, 0.5, 2.94, -0.25);
    this.lamp(0.5, 3.08, -0.25, 0.12, 0.2);
    // Ausleger mit Umlenkrolle
    this.box('boomBracket', 0.5, 0.3, 0.3, M.dark, 0, 1.6, -0.75);
    this.box('boom', 0.35, 2.0, 0.4, M.yellow, 0, 2.0, -0.95);
    this.box('boomHz', 0.37, 0.3, 0.42, M.hazard, 0, 2.7, -0.95);
    this.cyl('boomPulley', 0.2, 0.45, M.dark, 0, 3.0, -0.95).rotation.z = Math.PI / 2;
    this.batMount = { x: 0.5, y: 1.4, z: 1.08, w: 0.6, h: 0.5, d: 0.25, side: 'z', sign: 1 };
    // Teleskoparm + Schaufelrad (fahren nach unten)
    const shaft = this.box('arm', 0.25, 1, 0.3, M.steel, 0, 0, -0.95, this.root);
    this.initHead({ shaft, shaftTop: 1.0, headAttach: 0.55 });
    const axis = this.node('wheelAxis', 0, 0.55, -0.95, this.head);
    axis.rotation.z = Math.PI / 2;
    this.wheel = this.cyl('wheel', 0.5, 0.28, M.dark, 0, 0, 0, axis, { tess: 16 });
    this.cyl('hub', 0.12, 0.5, M.steel, 0, 0, 0, this.wheel);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const b = this.box('bucket', 0.22, 0.3, 0.3, M.steel, Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52, this.wheel);
      b.rotation.y = -a;
      this.box('tooth', 0.06, 0.32, 0.08, plateMat(scene, PAL.rust), 0.14, 0, 0, b);
    }
    this.fitHeight();
    this.setData(data);
  }
  work(dt) {
    this.wheel.rotation.y += dt * 3;
    this.body.position.x = Math.sin(this.t * 37) * 0.006;
  }
  update(dt) {
    super.update(dt);
    this.updateSmoke(dt, this.active);
  }
}

/** 2) Steinbohrer (1×1): schlanker Bohrturm mit Motor oben und langem Bohrgestänge */
export class StoneDrillView extends MinerView {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 5.05;
    this.solid = { h: 0.42, y0: 2.5, y1: 4.6 };
    this.attachY = 3.9;
    this.frame('base', 1, 0.15, 0.3, M.anth, 0.15);
    for (const z of [-0.505, 0.505]) this.box('baseHz', 0.98, 0.08, 0.02, M.hazard, 0, 0.2, z);
    this.frame('plate', 0.8, 0.1, 0.15, M.steel, 0.375);
    for (const x of [-0.32, 0.32]) for (const z of [-0.32, 0.32]) this.box('leg', 0.12, 3.6, 0.12, M.beam, x, 2.15, z);
    for (const y of [1.2, 2.4, 3.6]) this.frame('ring', 0.76, 0.08, 0.08, M.dark, y);
    this.box('deck', 0.8, 0.1, 0.8, M.grille, 0, 4.0, 0);
    this.box('motor', 0.55, 0.5, 0.55, M.yellow, 0, 4.3, 0);
    this.box('motorHz', 0.57, 0.08, 0.57, M.hazard, 0, 4.1, 0);
    this.box('motorVent', 0.57, 0.18, 0.3, M.grille, 0, 4.36, 0);
    const gear = this.cyl('gearHead', 0.28, 0.3, M.dark, 0, 4.7, 0, null, { tess: 10 });
    for (const a of [0, Math.PI]) this.box('gearBolt', 0.1, 0.06, 0.1, M.rivet, Math.cos(a) * 0.2, 0.17, Math.sin(a) * 0.2, gear);
    this.spin(gear, 'y', 5);
    this.lamp(0, 4.93, 0, 0.08, 0.12);
    this.box('ctrl', 0.3, 0.4, 0.08, M.anth, 0.32, 1.0, 0.41);
    this.box('ctrlScreen', 0.2, 0.15, 0.02, M.cyan, 0.32, 1.06, 0.455);
    this.batMount = { x: -0.32, y: 1.0, z: 0.43, w: 0.24, h: 0.4, d: 0.12, side: 'z', sign: 1 };
    const shaft = this.cyl('rod', 0.1, 1, M.steel, 0, 0, 0, this.root, { tess: 8 });
    this.initHead({ shaft, shaftTop: 4.05, headAttach: 0.64 });
    this.cyl('bitTip', 0.22, 0.5, M.light, 0, 0.25, 0, this.head, { rt: 0.22, rb: 0.02, tess: 6 });
    this.cyl('bitCollar', 0.15, 0.15, M.dark, 0, 0.57, 0, this.head, { tess: 8 });
    this.fitHeight();
    this.setData(data);
  }
  work(dt) {
    this.head.rotation.y += dt * 14;
  }
}

/** 3) Erzbohrer (1×1): Erkundungsturm mit Scannerplatte, Radarantenne und Scan-Ring */
export class OreDrillView extends MinerView {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 3.45;
    this.solid = { h: 0.3, y0: 0.75, y1: 2.6 };
    this.attachY = 2.0;
    this.frame('base', 1, 0.15, 0.3, M.anth, 0.15);
    this.torus('baseRing', 0.38, 0.06, M.steel, 0, 0.36, 0);
    for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) this.box('stilt', 0.1, 0.5, 0.1, M.beam, x, 0.5, z);
    this.box('collar', 0.7, 0.08, 0.7, M.dark, 0, 0.74, 0);
    this.box('tower', 0.5, 1.4, 0.5, M.yellow, 0, 1.45, 0);
    this.box('towerHz', 0.52, 0.08, 0.52, M.hazard, 0, 0.82, 0);
    for (const x of [-0.3, 0.3]) this.box('armor', 0.1, 1, 0.42, M.steel, x, 1.45, 0);
    this.box('display', 0.3, 0.35, 0.03, panelMat(scene), 0, 1.4, 0.265);
    this.box('neck', 0.15, 0.3, 0.15, M.steel, 0, 2.3, 0);
    this.box('scanPlate', 0.9, 0.1, 0.9, M.dark, 0, 2.5, 0);
    for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) this.box('cornerLight', 0.1, 0.1, 0.1, M.cyan, x, 2.58, z);
    this.coreMat = this.ownGlow(PAL.blue);
    this.cyl('scanCore', 0.25, 0.15, this.coreMat, 0, 2.62, 0, null, { tess: 12 });
    // Radarantenne (dreht sich)
    this.antenna = this.node('antenna', 0, 2.7, 0);
    this.cyl('antMast', 0.05, 0.65, M.steel, 0, 0.32, 0, this.antenna, { tess: 6 });
    this.torus('antRing', 0.3, 0.04, M.cyan, 0, 0.6, 0, this.antenna).rotation.x = 0.45;
    this.box('dishArm', 0.5, 0.05, 0.08, M.steel, 0.22, 0.45, 0, this.antenna);
    this.box('dishTip', 0.1, 0.1, 0.1, M.cyan, 0.47, 0.45, 0, this.antenna);
    this.lamp(0, 0.72, 0, 0.06, 0.1, this.antenna);
    this.spin(this.antenna, 'y', 2.5);
    // Scan-Ring am Boden (3 m Umkreis)
    this.ringMat = this.ownGlow(PAL.blue);
    this.ringMat.alpha = 0;
    this.scanRing = this.torus('scanRing', 1, 0.03, this.ringMat, 0, 0.12, 0, this.root);
    this.scanRing.setEnabled(false);
    this.batMount = { x: 0, y: 1.2, z: -0.31, w: 0.3, h: 0.4, d: 0.12, side: 'z', sign: -1 };
    const shaft = this.cyl('rod', 0.06, 1, M.steel, 0, 0, 0, this.root, { tess: 6 });
    this.initHead({ shaft, shaftTop: 0.55, headAttach: 0.45 });
    this.cyl('bitTip', 0.18, 0.4, M.light, 0, 0.2, 0, this.head, { rt: 0.18, rb: 0.02, tess: 6 });
    this.torus('bitRing', 0.15, 0.04, M.dark, 0, 0.42, 0, this.head);
    this.fitHeight();
    this.setData(data);
  }
  work(dt) {
    this.head.rotation.y += dt * 10;
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    this.pulse(this.coreMat, on ? 0.6 + Math.sin(this.t * 4) * 0.4 : 0.25);
    this.scanRing.setEnabled(on);
    if (on) {
      const k = (this.t % 2.5) / 2.5;
      const r = 0.4 + k * 2.6;
      this.scanRing.scaling.set(r, 1, r);
      this.ringMat.alpha = 0.8 * (1 - k);
    }
  }
}

/** 4) Großbohranlage (5×5): vier Stützpfeiler, Motorblock oben, riesiger Bohrkopf */
export class BigDrillView extends MinerView {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 11.1;
    this.solid = { h: 1.4, y0: 8.7, y1: 10.7 };
    this.attachY = 8.5;
    this.frame('found', 5, 0.5, 0.5, M.concrete, 0.25);
    this.frame('baseFrame', 4.6, 0.3, 0.3, M.beam, 0.65);
    for (const x of [-1.9, 1.9])
      for (const z of [-1.9, 1.9]) {
        this.box('pillar', 0.5, 8, 0.5, M.anth, x, 4.65, z);
        this.box('pillarHz', 0.54, 0.8, 0.54, M.hazard, x, 1.3, z);
        this.lamp(x, 8.85, z, 0.15, 0.2);
      }
    this.frame('midRing', 4.3, 0.3, 0.3, M.beam, 4.5);
    this.frame('topRing', 4.3, 0.4, 0.4, M.beam, 8.5);
    this.box('centerBeam', 4.0, 0.35, 0.4, M.beam, 0, 8.45, 0);
    // Getriebe dreht sich
    const gear = this.cyl('gearbox', 0.9, 0.5, M.steel, 0, 8.0, 0, null, { tess: 16 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      this.box('gearBolt', 0.18, 0.1, 0.18, M.dark, Math.cos(a) * 0.7, 0.28, Math.sin(a) * 0.7, gear);
    }
    this.spin(gear, 'y', 1.5);
    // Motorblock
    this.box('motor', 2.8, 1.5, 2.8, M.yellow, 0, 9.45, 0);
    this.box('motorHz', 2.84, 0.15, 2.84, M.hazard, 0, 8.8, 0);
    this.box('ventA', 2.84, 0.6, 1.6, M.grille, 0, 9.5, 0);
    this.box('ventB', 1.6, 0.6, 2.84, M.grille, 0, 9.5, 0);
    this.rivetsZ(2.8, 1.5, 0, 9.45, 1.415);
    this.rivetsZ(2.8, 1.5, 0, 9.45, -1.415);
    this.box('motorCover', 2, 0.5, 2, M.anth, 0, 10.45, 0);
    this.coreMat = this.ownGlow(PAL.blue);
    this.cyl('energyCore', 0.45, 0.4, this.coreMat, 0, 10.9, 0, null, { tess: 12 });
    // Kühlrohre mit gelegentlichem Dampf
    for (const x of [-1.2, 1.2]) {
      this.cyl('coolPipe', 0.12, 3.2, M.steel, x, 6.7, 0, null, { tess: 8 });
      this.cyl('coolCap', 0.16, 0.15, plateMat(scene, PAL.rust), x, 5.08, 0, null, { tess: 8 });
    }
    this.smoke(2, -1.2, 4.9, 0, { period: 3.2, rise: -1.2, size: 0.3, hex: '#d8dde2' });
    this.smoke(2, 1.2, 4.9, 0, { period: 3.6, rise: -1.2, size: 0.3, hex: '#d8dde2' });
    this.box('ctrl', 0.6, 0.5, 0.1, panelMat(scene), 1.9, 2.3, 2.2);
    this.batMount = { x: -1.9, y: 2.3, z: 2.3, w: 0.5, h: 0.7, d: 0.28, side: 'z', sign: 1 };
    // Bohrschaft + Bohrkopf
    const shaft = this.cyl('drillShaft', 0.45, 1, M.dark, 0, 0, 0, this.root, { tess: 12 });
    this.initHead({ shaft, shaftTop: 7.75, headAttach: 2.3 });
    this.cyl('drillTip', 0.9, 1.4, M.light, 0, 0.7, 0, this.head, { rt: 0.9, rb: 0.08, tess: 8 });
    this.cyl('drillHead', 1.0, 0.6, M.steel, 0, 1.7, 0, this.head, { tess: 16 });
    this.cyl('drillCollar', 0.6, 0.3, M.dark, 0, 2.15, 0, this.head, { tess: 12 });
    const rust = plateMat(scene, PAL.rust);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.box('drillTooth', 0.25, 0.4, 0.3, rust, Math.cos(a) * 1.0, 1.45, Math.sin(a) * 1.0, this.head).rotation.y = -a;
    }
    this.fitHeight();
    this.setData(data);
  }
  work(dt) {
    this.head.rotation.y += dt * 3;
    this.body.position.x = Math.sin(this.t * 31) * 0.01;
  }
  update(dt) {
    super.update(dt);
    this.pulse(this.coreMat, this.active ? 0.6 + Math.sin(this.t * 3) * 0.4 : 0.25);
    // Dampfstöße nur gelegentlich
    this.updateSmoke(dt, this.active && this.t % 9 < 3);
  }
}

// ---------------------------------------------------------------------------
// Schmelzofen
// ---------------------------------------------------------------------------
/** 5) Schmelzofen (2×2): Hochofen mit Trichter, Glutöffnung, Schornstein und Barren-Auslass */
export class SmelterView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 3.85;
    this.solid = { h: 0.85, y0: 0, y1: 2.3 };
    this.attachY = 2.3;
    this.box('found', 2, 0.3, 2, M.anth, 0, 0.15, 0);
    this.box('furnace', 1.7, 2, 1.7, M.dark, 0, 1.3, 0);
    for (const y of [0.55, 2.1]) this.box('band', 1.74, 0.1, 1.74, beamMat(scene, PAL.anthracite), 0, y, 0);
    for (const x of [-0.85, 0.85]) this.box('armor', 0.2, 1.8, 1.5, M.steel, x, 1.35, 0);
    this.box('front', 1.2, 1.4, 0.12, brickMat(scene, PAL.rust), 0, 1.35, 0.88);
    this.box('mouth', 0.85, 0.65, 0.06, flatMat(scene, 'soot', '#1d1a18'), 0, 1.3, 0.96);
    this.glow = this.ownGlow(PAL.ember);
    this.glowCore = this.box('glowCore', 0.65, 0.4, 0.03, this.glow, 0, 1.3, 0.995);
    // Trichter mit sichtbarem Erz
    this.cyl('hopper', 0.6, 0.8, M.steel, 0, 2.7, 0, null, { rt: 0.6, rb: 0.25, tess: 12 });
    this.torus('hopperRim', 0.6, 0.05, M.dark, 0, 3.1, 0);
    this.ore = this.cyl('hopperOre', 0.5, 0.04, oreFill(scene), 0, 3.02, 0, null, { tess: 12 });
    // Schornstein
    this.cyl('chimney', 0.2, 1.4, M.steel, 0.62, 3.0, -0.62, null, { tess: 10 });
    this.cyl('chimneyCap', 0.27, 0.12, M.anth, 0.62, 3.76, -0.62, null, { tess: 10 });
    this.smoke(5, 0.62, 3.85, -0.62, { period: 3, rise: 2.2, size: 0.28 });
    // Barren-Auslass
    this.box('chute', 0.5, 0.25, 0.2, M.steel, 0, 0.55, 0.9);
    this.ingot = this.box('ingot', 0.3, 0.1, 0.14, ingotMat(scene), 0, 0.72, 0.9);
    this.box('ctrl', 0.25, 0.45, 0.06, panelMat(scene), -0.75, 1.5, 0.9);
    this.lamp(-0.7, 2.4, 0.7, 0.08, 0.12);
    this.batMount = { x: 0, y: 1.2, z: -0.93, w: 0.6, h: 0.55, d: 0.14, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    this.ore.setEnabled(Object.keys(data.slots || {}).some((k) => k !== 'coal' && k !== 'akku' && data.slots[k] > 0));
    this.ingot.setEnabled(Object.keys(data.out || {}).some((k) => k.endsWith('_bar') && data.out[k] > 0));
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    // Glut flackert zwischen dunklem Orange und hellem Gelb
    if (on) {
      const f = 0.75 + Math.sin(this.t * 5.3) * 0.12 + Math.sin(this.t * 12.7) * 0.08;
      this.glow.emissiveColor.set(1.0 * f, (0.5 + Math.sin(this.t * 2.1) * 0.12) * f, 0.12 * f);
    } else this.pulse(this.glow, 0.12);
    this.updateSmoke(dt, on);
  }
}

/**
 * Legierungsofen (3×3): Hochofen-Turm aus Ziegeln mit glühender Gicht, Abstich mit Gießrinne
 * und drei Barrenformen vorne, Arbeitsgerüst mit gelbem Geländer hinten rechts, Gastanks rechts.
 */
export class AlloyView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    const stone = brickMat(scene, '#7c7770');
    const stoneDark = brickMat(scene, '#5b5752');
    this.height = 5.4;
    this.solid = { h: 1.4, y0: 0, y1: 3.2 };
    this.attachY = 2.6;
    this.box('found', 3, 0.3, 3, M.anth, 0, 0.15, 0);
    // Sockel und Turm (verjüngt in drei Absätzen)
    this.box('plinth', 2.2, 0.7, 2.2, stoneDark, -0.15, 0.65, -0.15);
    this.box('tower1', 1.9, 1.2, 1.9, stone, -0.15, 1.6, -0.15);
    this.box('ring1', 1.96, 0.12, 1.96, M.dark, -0.15, 2.2, -0.15);
    this.box('tower2', 1.6, 1.1, 1.6, stone, -0.15, 2.8, -0.15);
    this.box('ring2', 1.66, 0.12, 1.66, M.dark, -0.15, 3.35, -0.15);
    this.box('tower3', 1.3, 0.9, 1.3, stone, -0.15, 3.85, -0.15);
    // Gicht oben: glühender Rand
    this.glow = this.ownGlow(PAL.ember);
    this.box('throat', 1.1, 0.4, 1.1, M.anth, -0.15, 4.5, -0.15);
    for (const [dx, dz, w, d] of [[0, 0.56, 0.7, 0.04], [0, -0.56, 0.7, 0.04], [0.56, 0, 0.04, 0.7], [-0.56, 0, 0.04, 0.7]]) this.box('throatGlow', w, 0.18, d, this.glow, -0.15 + dx, 4.5, -0.15 + dz);
    this.box('throatTop', 0.8, 0.06, 0.8, this.glow, -0.15, 4.72, -0.15);
    this.smoke(5, -0.15, 4.9, -0.15, { period: 3.2, rise: 2.4, size: 0.32, hex: '#6f6a66' });
    // Abstich vorne: Öffnung mit Glut
    this.box('tapFrame', 0.9, 0.9, 0.12, M.dark, -0.15, 1.3, 0.81);
    this.glowCore = this.box('tapGlow', 0.6, 0.6, 0.04, this.glow, -0.15, 1.25, 0.88);
    // rote Banner links und rechts der Öffnung
    const red = plateMat(scene, '#a8352a');
    for (const x of [-0.85, 0.55]) this.box('banner', 0.26, 0.8, 0.03, red, x, 2.0, 0.81);
    // Gießrinne zu drei Barrenformen
    this.box('trough', 0.32, 0.1, 0.7, M.dark, -0.15, 0.58, 1.12);
    this.box('troughGlow', 0.2, 0.03, 0.66, this.glow, -0.15, 0.64, 1.12);
    this.molds = [];
    for (const x of [-0.75, -0.15, 0.45]) {
      this.box('mold', 0.46, 0.14, 0.32, M.dark, x, 0.37, 1.32);
      this.molds.push(this.box('moldGlow', 0.36, 0.03, 0.22, this.glow, x, 0.45, 1.32));
    }
    this.box('moldBar', 1.6, 0.06, 0.08, M.steel, -0.15, 0.4, 1.12);
    // Arbeitsgerüst hinten rechts mit gelbem Geländer
    for (const [x, z] of [[0.95, -1.35], [1.4, -1.35], [0.95, -0.35], [1.4, -0.35]]) this.box('post', 0.08, 3.0, 0.08, M.beamDark, x, 1.8, z);
    this.box('deck', 0.6, 0.08, 1.1, M.grille, 1.18, 3.3, -0.85);
    for (const z of [-1.38, -0.32]) this.box('rail', 0.6, 0.06, 0.05, M.yellow, 1.18, 3.75, z);
    this.box('railSide', 0.05, 0.06, 1.1, M.yellow, 1.46, 3.75, -0.85);
    for (const [x, z] of [[1.46, -1.38], [1.46, -0.32], [0.92, -1.38], [0.92, -0.32]]) this.box('railPost', 0.05, 0.45, 0.05, M.yellow, x, 3.55, z);
    for (const y of [1.1, 2.2]) {
      const b = this.box('brace', 0.05, 1.2, 0.05, M.beamDark, 1.4, y, -0.85);
      b.rotation.x = 0.75;
    }
    // Gastanks rechts vorne mit Leitung in den Turm
    for (const z of [0.35, 0.95]) {
      this.cyl('tank', 0.22, 0.9, M.light, 1.15, 0.75, z, null, { tess: 12 });
      this.cyl('tankCap', 0.23, 0.08, M.yellow, 1.15, 1.22, z, null, { tess: 12 });
    }
    const pipe = this.cyl('pipe', 0.06, 0.6, M.steel, 0.92, 1.45, 0.65, null, { tess: 8 });
    pipe.rotation.z = Math.PI / 2;
    this.box('panel', 0.06, 0.45, 0.3, panelMat(scene), 1.41, 0.95, -0.1);
    this.lamp(-1.2, 1.15, 0.92, 0.08, 0.12);
    this.batMount = { x: -0.15, y: 1.3, z: -1.26, w: 0.6, h: 0.55, d: 0.14, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    const full = Object.keys(data.out || {}).some((k) => k.endsWith('_bar') && data.out[k] > 0);
    for (const m of this.molds || []) m.setEnabled(full || this.active);
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    if (on) {
      const f = 0.8 + Math.sin(this.t * 4.1) * 0.12 + Math.sin(this.t * 11.3) * 0.07;
      this.glow.emissiveColor.set(1.0 * f, (0.55 + Math.sin(this.t * 1.7) * 0.1) * f, 0.15 * f);
    } else this.pulse(this.glow, 0.1);
    this.updateSmoke(dt, on);
  }
}

/** Kreissäge (2×2): Holzbalken-Gerüst mit Giebel, Kreissäge, Stamm auf der Werkbank, gelber Motor, Bretterstapel */
export class SawmillView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    const wood = woodMat(scene, '#b9783f');
    const woodD = woodMat(scene, '#7a4a2a');
    const plank = woodMat(scene, '#d79a55');
    this.height = 3.0;
    this.solid = { h: 0.9, y0: 0, y1: 2.6 };
    this.attachY = 2.3;
    // Steinsockel
    this.box('found', 2, 0.25, 2, brickMat(scene, '#8d877e'), 0, 0.125, 0);
    // Gerüst: vier Pfosten, Rahmen oben, Giebel mit Firstbalken
    for (const [x, z] of [[-0.85, -0.8], [0.85, -0.8], [-0.85, 0.35], [0.85, 0.35]]) this.box('post', 0.14, 2.0, 0.14, woodD, x, 1.25, z);
    for (const z of [-0.8, 0.35]) this.box('beamX', 1.84, 0.14, 0.14, wood, 0, 2.25, z);
    for (const x of [-0.85, 0.85]) this.box('beamZ', 0.14, 0.14, 1.29, wood, x, 2.25, -0.225);
    for (const x of [-0.85, 0.85])
      for (const sz of [-1, 1]) {
        const r = this.box('rafter', 0.12, 0.12, 0.8, woodD, x, 2.5, -0.225 + sz * 0.3);
        r.rotation.x = sz * 0.62;
      }
    this.box('ridge', 1.84, 0.12, 0.12, wood, 0, 2.72, -0.225);
    // Metallecken an den Balkenstößen
    for (const [x, z] of [[-0.85, -0.8], [0.85, -0.8], [-0.85, 0.35], [0.85, 0.35]]) this.box('cap', 0.2, 0.2, 0.2, M.steel, x, 2.25, z);
    // Werkbank
    this.box('bench', 1.5, 0.1, 0.8, wood, -0.1, 0.85, -0.15);
    for (const [x, z] of [[-0.75, -0.45], [0.55, -0.45], [-0.75, 0.15], [0.55, 0.15]]) this.box('leg', 0.08, 0.6, 0.08, woodD, x, 0.55, z);
    // Kreissäge: dreht sich um die z-Achse
    this.blade = this.node('blade', -0.15, 1.3, -0.15);
    this.blade.rotation.x = Math.PI / 2;
    const bladeSpin = this.node('bladeSpin', 0, 0, 0, this.blade);
    this.cyl('disc', 0.45, 0.03, M.light, 0, 0, 0, bladeSpin, { tess: 24 });
    this.cyl('hub', 0.1, 0.06, M.dark, 0, 0, 0, bladeSpin, { tess: 10 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const t = this.box('tooth', 0.08, 0.035, 0.05, M.steel, Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46, bladeSpin);
      t.rotation.y = -a + 0.5;
    }
    this.spin(bladeSpin, 'y', 14);
    this.box('guard', 1.0, 0.08, 0.1, M.dark, -0.15, 1.82, -0.15);
    // Stamm auf der Bank (vor dem Sägeblatt)
    this.log = this.node('log', 0, 0, 0);
    const bark = woodMat(scene, '#6b4a2b');
    const logC = this.cyl('logBody', 0.2, 0.8, bark, -0.62, 1.1, -0.15, this.log, { tess: 12 });
    logC.rotation.z = Math.PI / 2;
    const end = this.cyl('logEnd', 0.18, 0.02, plank, -1.02, 1.1, -0.15, this.log, { tess: 12 });
    end.rotation.z = Math.PI / 2;
    // Motor rechts mit Welle zum Blatt
    this.box('motor', 0.42, 0.45, 0.5, M.yellow, 0.72, 1.3, -0.35);
    this.box('motorBand', 0.44, 0.08, 0.52, M.dark, 0.72, 1.12, -0.35);
    this.cyl('motorFace', 0.13, 0.04, M.anth, 0.72, 1.3, -0.08, null, { tess: 10 }).rotation.x = Math.PI / 2;
    const shaft = this.cyl('shaft', 0.04, 0.8, M.steel, 0.3, 1.3, -0.15, null, { tess: 8 });
    shaft.rotation.z = Math.PI / 2;
    // Bretterstapel vorne rechts
    this.planks = [];
    for (let i = 0; i < 4; i++) this.planks.push(this.box('plank', 0.75, 0.07, 0.22 + (i % 2) * 0.02, plank, 0.45, 0.3 + i * 0.075, 0.68 - (i % 2) * 0.24));
    // Warnplatte vorne links und Statuslampe
    this.box('hazard', 0.6, 0.06, 0.25, M.hazard, -0.6, 0.28, 0.7);
    this.box('panel', 0.3, 0.3, 0.05, panelMat(scene), -0.6, 1.5, 0.43);
    this.lamp(-0.85, 2.42, 0.35, 0.06, 0.1);
    this.batMount = { x: 0, y: 1.0, z: -0.88, w: 0.5, h: 0.45, d: 0.12, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    const have = Object.values(data.out || {}).reduce((s, n) => s + (n > 0 ? n : 0), 0);
    (this.planks || []).forEach((p, i) => p.setEnabled(i === 0 || have > i * 8));
  }
  update(dt) {
    super.update(dt);
    // der Stamm rückt beim Sägen langsam vor
    if (this.log) this.log.position.x = this.active ? (this.t * 0.12) % 0.35 : 0;
  }
}

/** Gemalte Blocktextur als Material (wie die Blöcke in der Welt), pro Szene zwischengespeichert */
function blockMat(scene, tile) {
  let st = flatCache.get(scene);
  if (!st) flatCache.set(scene, (st = new Map()));
  const key = 'block_' + tile;
  if (!st.has(key)) {
    const m = new StandardMaterial('mb_' + tile, scene);
    m.diffuseTexture = repeatTexture(scene, 'mbt_' + tile, tile);
    m.specularColor = new Color3(0.04, 0.04, 0.04);
    st.set(key, m);
  }
  return st.get(key);
}
/** Ziegel und Gestein je Rezept bzw. Rohstoff (Kacheln im Block-Atlas) */
const CUT_ROCK = { stonebrick: 'stone', limebrick: 'limestone', granitebrick: 'granite', stairs_stonebrick: 'stone' };
const RAW_ROCK = { stone: 'stone', limestone: 'limestone', granite: 'granite', stonebrick: 'stone' };

/** Steinmetz (2×2): gemauerte Rückwand mit Ziegeldach, Diamantscheibe mit Wasserkühlung am gelben Schlitten, Ziegelstapel */
export class MasonView extends View {
  /** Quader mit Blocktextur in richtiger Größe (1 Kachel = 1 Block, nicht verzerrt) */
  tiled(name, w, h, d, tile, x, y, z, parent, k = 1) {
    const mat = blockMat(this.scene, tile),
      b = mat.diffuseTexture.blocks * k,
      o = ((x * 0.37 + z * 0.61 + 7) % 1) * 0.5;
    const uv = (a, c) => new Vector4(o, 0, o + a / b, c / b);
    const faceUV = [uv(w, h), uv(w, h), uv(d, h), uv(d, h), uv(w, d), uv(w, d)];
    return this.add(MeshBuilder.CreateBox(name, { width: w, height: h, depth: d, faceUV, wrap: true }, this.scene), mat, x, y, z, parent);
  }
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 2.9;
    this.solid = { h: 0.9, y0: 0, y1: 2.5 };
    this.attachY = 2.6;
    this.tiled('found', 2, 0.25, 2, 'stonebrick', 0, 0.125, 0);
    // Rückwand mit Eckpfeilern, vorne zwei Stahlstützen
    this.tiled('back', 1.5, 1.15, 0.18, 'limebrick', 0, 0.82, -0.85);
    this.tiled('backTop', 1.5, 0.1, 0.24, 'stone', 0, 1.44, -0.85);
    for (const x of [-0.84, 0.84]) {
      this.tiled('pillar', 0.3, 2.1, 0.3, 'stonebrick', x, 1.3, -0.83);
      this.box('post', 0.13, 2.1, 0.13, M.yellow, x, 1.3, 0.34);
      this.box('postFoot', 0.24, 0.12, 0.24, M.anth, x, 0.31, 0.34);
      this.box('side', 0.12, 0.12, 1.1, M.steel, x, 2.3, -0.25);
    }
    // Pultdach mit Dachziegeln, vorne höher
    const roof = this.node('roof', 0, 2.52, -0.24);
    roof.rotation.x = -0.2;
    this.tiled('roofTop', 1.98, 0.1, 1.44, 'roof_blue', 0, 0.04, 0, roof);
    this.tiled('roofUnder', 1.9, 0.06, 1.38, 'planks', 0, -0.04, 0, roof);
    this.tiled('eaves', 1.98, 0.14, 0.06, 'planks_dark', 0, 0, 0.72, roof);
    // Rolltisch mit Wasserwanne
    this.box('basin', 1.4, 0.16, 0.8, M.steel, 0, 0.55, -0.25);
    this.box('water', 1.3, 0.02, 0.7, M.cyan, 0, 0.64, -0.25);
    for (const [x, z] of [[-0.62, -0.58], [0.62, -0.58], [-0.62, 0.08], [0.62, 0.08]]) this.box('leg', 0.1, 0.3, 0.1, M.anth, x, 0.37, z);
    for (const z of [-0.62, 0.12]) this.box('rail', 1.44, 0.1, 0.06, M.yellow, 0, 0.72, z);
    for (let i = 0; i < 6; i++) this.cyl('roller', 0.05, 0.68, M.light, -0.58 + i * 0.232, 0.74, -0.25, null, { tess: 8 }).rotation.x = Math.PI / 2;
    // Laufschiene oben, Schlitten mit Motor, Scheibe und Wasserdüse
    this.box('track', 1.6, 0.12, 0.14, M.steel, 0, 2.14, -0.3);
    this.cart = this.node('cart', 0, 0, 0);
    this.box('cartBody', 0.46, 0.3, 0.4, M.yellow, 0, 1.96, -0.3, this.cart);
    this.box('cartBand', 0.48, 0.07, 0.42, M.dark, 0, 1.85, -0.3, this.cart);
    this.box('arm', 0.14, 0.55, 0.08, M.anth, 0, 1.58, -0.36, this.cart);
    this.box('guard', 0.5, 0.1, 0.12, M.yellow, 0, 1.76, -0.25, this.cart);
    const disc = this.node('disc', 0, 1.32, -0.25, this.cart);
    disc.rotation.x = Math.PI / 2;
    const spin = this.node('discSpin', 0, 0, 0, disc);
    this.cyl('blade', 0.38, 0.03, M.steel, 0, 0, 0, spin, { tess: 28 });
    this.cyl('bladeIn', 0.2, 0.045, M.light, 0, 0, 0, spin, { tess: 16 });
    this.cyl('hub', 0.08, 0.1, M.dark, 0, 0, 0, spin, { tess: 10 });
    // Diamantsegmente am Rand
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.box('segment', 0.06, 0.05, 0.11, M.cyan, Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38, spin).rotation.y = -a;
    }
    this.spin(spin, 'y', 16);
    this.cyl('nozzle', 0.035, 0.4, M.steel, 0.42, 1.64, -0.2, this.cart, { tess: 8 }).rotation.z = -0.5;
    this.jet = this.cyl('jet', 0.028, 0.4, M.cyan, 0.29, 1.3, -0.2, this.cart, { tess: 6 });
    this.jet.rotation.z = -0.25;
    this.jet.setEnabled(false);
    // Rohblock mit Schnittfuge, Ziegelstapel vorne rechts, Rohsteine vorne links – je Gestein ein Satz
    this.sets = {};
    for (const rock of ['stone', 'limestone', 'granite']) {
      const set = (this.sets[rock] = { block: [], bricks: [], raw: [] });
      for (const z of [-0.42, -0.09]) set.block.push(this.tiled('block', 0.92, 0.36, 0.27, rock, 0, 0.97, z));
      for (let row = 0; row < 4; row++)
        for (let i = 0; i < 3; i++) set.bricks.push(this.tiled('brick', 0.25, 0.115, 0.28, rock, 0.13 + i * 0.27 + (row % 2) * 0.05, 0.31 + row * 0.128, 0.74, null, 0.6));
      for (const [x, y, z, w, a] of [[-0.72, 0.4, 0.74, 0.3, 0.3], [-0.38, 0.37, 0.72, 0.24, 0.9], [-0.56, 0.62, 0.73, 0.22, 0.6]]) {
        const r = this.tiled('raw', w, w * 0.9, w, rock, x, y, z);
        r.rotation.set(0.1, a, 0.08);
        set.raw.push(r);
      }
    }
    this.box('panel', 0.05, 0.34, 0.3, panelMat(scene), 0.93, 1.4, 0.34);
    this.lamp(-0.84, 2.42, 0.34, 0.06, 0.12);
    this.batMount = { x: 0, y: 0.95, z: -0.94, w: 0.5, h: 0.45, d: 0.08, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    if (!this.sets) return;
    const most = (o, table) => table[Object.keys(o || {}).filter((k) => table[k] && o[k] > 0).sort((a, b) => o[b] - o[a])[0]];
    const raw = most(data.slots, RAW_ROCK),
      cur = CUT_ROCK[data.cur] || raw || 'stone', // auf dem Tisch liegt, was gerade geschnitten wird
      out = most(data.out, CUT_ROCK) || cur;
    const have = Object.values(data.out || {}).reduce((s, n) => s + (n > 0 ? n : 0), 0);
    for (const [rock, set] of Object.entries(this.sets)) {
      for (const m of set.block) m.setEnabled(rock === cur);
      for (const m of set.raw) m.setEnabled(rock === raw);
      set.bricks.forEach((m, i) => m.setEnabled(rock === out && (i < 3 || have > i * 4)));
    }
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    // der Schlitten fährt die Scheibe durch den Block hin und her
    if (on) this.cart.position.x = Math.sin(this.t * 0.9) * 0.42;
    if (this.jet.isEnabled(false) !== on) this.jet.setEnabled(on);
    if (on) this.jet.scaling.y = 0.9 + Math.sin(this.t * 23) * 0.1;
  }
}

// ---------------------------------------------------------------------------
// Raumfahrt (Entwurf C: weiß-graue Platten, dunkelgraue Teile, blau leuchtende Streifen)
// ---------------------------------------------------------------------------
/** Kabinenglas: kaum getönt, von beiden Seiten sichtbar */
function cabinGlass(scene) {
  const m = flatMat(scene, 'cabinGlass', '#9fe3ff');
  m.alpha = 0.08;
  m.backFaceCulling = false;
  return m;
}
/** Gierwinkel, mit dem die Vorderseite (z) einer Platte am Winkel a nach außen zeigt */
const faceOut = (a) => Math.atan2(Math.cos(a), Math.sin(a));

/** Rakete in drei Etappen an einen Knoten bauen; liefert die Teile zum Ein-/Ausblenden */
function buildRocket(v, parent) {
  const M = v.M,
    sc = v.scene;
  const white = plateMat(sc, PAL.white);
  const parts = { engine: v.node('rEngine', 0, 0, 0, parent), tank: v.node('rTank', 0, 0, 0, parent), capsule: v.node('rCapsule', 0, 0, 0, parent), outside: [] };
  // Triebwerk: Düse mit blauem Glühen, Block mit Leuchtband, vier weiße Flossen mit Leuchtkante
  const E = parts.engine;
  v.cyl('nozzle', 0.85, 1.0, M.dark, 0, 0.75, 0, E, { rt: 0.55, rb: 0.85, tess: 14 });
  v.cyl('nozzleGlow', 0.62, 0.04, M.cyan, 0, 0.24, 0, E, { tess: 14 });
  v.cyl('engBody', 1.1, 1.6, M.steel, 0, 2.05, 0, E, { tess: 14 });
  v.cyl('engBand', 1.12, 0.12, M.cyan, 0, 1.55, 0, E, { tess: 14 });
  v.cyl('engCollar', 1.14, 0.22, M.anth, 0, 2.8, 0, E, { tess: 14 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = v.box('fin', 1.1, 2.3, 0.16, white, Math.cos(a) * 1.35, 1.65, Math.sin(a) * 1.35, E);
    fin.rotation.y = -a;
    const edge = v.box('finGlow', 0.07, 1.7, 0.18, M.cyan, Math.cos(a) * 1.92, 1.55, Math.sin(a) * 1.92, E);
    edge.rotation.y = -a;
  }
  // Tank: weiß mit anthrazitfarbenen Ringen und zwei blauen Leuchtbändern
  const T = parts.tank;
  v.cyl('tank', 1.05, 4.4, white, 0, 5.1, 0, T, { tess: 14 });
  for (const y of [3.05, 7.15]) v.cyl('tankRing', 1.09, 0.25, M.anth, 0, y, 0, T, { tess: 14 });
  v.cyl('tankMid', 1.08, 0.18, M.steel, 0, 5.1, 0, T, { tess: 14 });
  for (const y of [4.1, 6.1]) v.cyl('tankGlow', 1.07, 0.1, M.cyan, 0, y, 0, T, { tess: 14 });
  v.box('tankPipe', 0.12, 3.8, 0.12, M.steel, 1.1, 5.1, 0, T);
  // Kapsel: Kabine mit vier Fenstern, Luke, Kegel mit Leuchtring und Spitze
  const C = parts.capsule;
  v.cyl('cabBase', 1.29, 0.25, M.anth, 0, 7.42, 0, C, { tess: 16 });
  v.cyl('cabin', 1.25, 2.5, white, 0, 8.8, 0, C, { tess: 16 });
  v.cyl('cabTop', 1.28, 0.16, M.anth, 0, 10.06, 0, C, { tess: 16 });
  v.cyl('coneGlow', 1.22, 0.08, M.cyan, 0, 10.2, 0, C, { tess: 16 });
  v.cyl('cone', 1.25, 2.1, white, 0, 11.2, 0, C, { rt: 0.35, rb: 1.25, tess: 16 });
  v.cyl('tip', 0.35, 0.6, M.anth, 0, 12.55, 0, C, { rt: 0.06, rb: 0.35, tess: 12 });
  v.box('beacon', 0.1, 0.16, 0.1, M.cyan, 0, 12.92, 0, C);
  for (let i = 0; i < SEATS; i++) {
    const a = seatAngle(i);
    const fr = v.box('winFrame', 0.92, 0.82, 0.06, M.anth, Math.cos(a) * 1.25, 8.88, Math.sin(a) * 1.25, C);
    const gl = v.box('window', 0.76, 0.66, 0.06, M.cyan, Math.cos(a) * 1.28, 8.88, Math.sin(a) * 1.28, C);
    fr.rotation.y = gl.rotation.y = faceOut(a);
    parts.outside.push(fr, gl);
  }
  v.box('hatch', 0.7, 1.4, 0.06, M.steel, 0, 8.45, 1.27, C);
  v.box('hatchGlow', 0.76, 0.05, 0.07, M.cyan, 0, 9.17, 1.27, C);
  parts.inside = buildCabin(v, C, white);
  return parts;
}

/** Innenraum der Kabine: nur für die eigene Crew sichtbar (auch im Weltall, Ebene SPACE_LAYER) */
function buildCabin(v, parent) {
  const M = v.M,
    sc = v.scene;
  const I = v.node('cabin', 0, 0, 0, parent);
  const wall = plateMat(sc, '#cfd7de');
  const glass = cabinGlass(sc);
  v.cyl('floor', 1.12, 0.08, M.dark, 0, 7.51, 0, I, { tess: 16 });
  v.cyl('ceiling', 1.12, 0.08, M.anth, 0, 10.0, 0, I, { tess: 16 });
  v.torus('ceilLight', 0.45, 0.04, M.cyan, 0, 9.93, 0, I);
  const R = 1.08,
    W = 0.92;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * R,
      z = Math.sin(a) * R,
      ry = faceOut(a);
    const parts = [];
    if (k % 2 === 0) {
      // Fensterwand (Sitzrichtung): Brüstung, Sturz, Pfosten, Glas
      parts.push(v.box('wallLow', W, 0.95, 0.05, wall, x, 8.03, z, I));
      parts.push(v.box('wallHigh', W, 0.7, 0.05, wall, x, 9.62, z, I));
      parts.push(v.box('winGlass', W - 0.1, 0.76, 0.02, glass, x * 1.01, 8.88, z * 1.01, I));
      parts.push(v.box('winRim', W, 0.04, 0.08, M.cyan, x * 0.99, 9.27, z * 0.99, I));
      // Armaturenbrett unter dem Fenster
      const d = v.box('dash', 0.62, 0.3, 0.26, M.anth, Math.cos(a) * 0.9, 8.25, Math.sin(a) * 0.9, I);
      const s = v.box('dashScreen', 0.5, 0.2, 0.02, panelMat(sc), Math.cos(a) * 0.77, 8.36, Math.sin(a) * 0.77, I);
      s.rotation.x = -0.5;
      parts.push(d, s);
    } else {
      parts.push(v.box('wall', W, 2.45, 0.05, wall, x, 8.77, z, I));
      parts.push(v.box('wallStrip', 0.06, 2.0, 0.07, M.cyan, x * 0.99, 8.77, z * 0.99, I));
      parts.push(v.box('locker', 0.5, 0.9, 0.06, M.steel, x * 0.97, 9.1, z * 0.97, I));
    }
    for (const p of parts) p.rotation.y = ry;
  }
  // vier Sitze mit Lehne zur Mitte
  for (let i = 0; i < SEATS; i++) {
    const a = seatAngle(i),
      c = Math.cos(a),
      s = Math.sin(a),
      ry = faceOut(a);
    v.box('seatLeg', 0.12, 0.35, 0.12, M.dark, c * 0.55, 7.72, s * 0.55, I);
    const seat = v.box('seat', 0.46, 0.1, 0.42, M.anth, c * 0.56, 7.92, s * 0.56, I);
    const back = v.box('seatBack', 0.46, 0.55, 0.08, M.anth, c * 0.33, 8.2, s * 0.33, I);
    const trim = v.box('seatTrim', 0.48, 0.04, 0.09, M.cyan, c * 0.33, 8.47, s * 0.33, I);
    seat.rotation.y = back.rotation.y = trim.rotation.y = ry;
  }
  for (const m of I.getChildMeshes()) m.layerMask = 0xffffffff;
  I.setEnabled(false);
  return I;
}

/** Innensicht für die eigene Crew an/aus: Kabine zeigen, Außenfenster ausblenden */
function setCabinView(v, on) {
  if (v._inside === on) return;
  v._inside = on;
  v.parts.inside.setEnabled(on);
  for (const m of v.parts.outside) m.setEnabled(!on);
}

/** Startrampe (5×5): Betonplatte mit leuchtender Flammengrube, weißer Gitterturm mit Versorgungsarm, Rakete in Etappen */
export class LaunchPadView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    const white = plateMat(scene, PAL.white);
    this.height = 14;
    this.solid = { h: 0.8, y0: 0, y1: 12 };
    this.attachY = 1;
    this.box('slab', 5, 0.3, 5, M.concrete, 0, 0.15, 0);
    for (const [w, d, x, z] of [[5, 0.25, 0, 2.37], [5, 0.25, 0, -2.37], [0.25, 4.5, 2.37, 0], [0.25, 4.5, -2.37, 0]]) this.box('edge', w, 0.08, d, M.steel, x, 0.34, z);
    for (const [w, d, x, z] of [[4.4, 0.06, 0, 2.2], [4.4, 0.06, 0, -2.2], [0.06, 4.4, 2.2, 0], [0.06, 4.4, -2.2, 0]]) this.box('edgeGlow', w, 0.04, d, M.cyan, x, 0.32, z);
    this.box('pit', 2.4, 0.06, 2.4, M.grille, 0, 0.32, 0);
    this.torus('pitGlow', 1.45, 0.05, M.cyan, 0, 0.33, 0);
    for (const [x, z] of [[-1.3, 0], [1.3, 0], [0, -1.3], [0, 1.3]]) this.box('clamp', 0.3, 0.7, 0.3, M.anth, x, 0.65, z);
    // Startturm hinten rechts (Gitter aus Pfosten und Streben)
    const tx = 1.9,
      tz = -1.9;
    for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) this.box('towerPost', 0.14, 13, 0.14, white, tx + dx, 6.8, tz + dz);
    for (let y = 1; y < 13.2; y += 1.4) {
      this.box('towerRing', 0.8, 0.09, 0.09, M.steel, tx, y, tz - 0.35);
      this.box('towerRing', 0.8, 0.09, 0.09, M.steel, tx, y, tz + 0.35);
      this.box('towerRing', 0.09, 0.09, 0.8, M.steel, tx - 0.35, y, tz);
      this.box('towerRing', 0.09, 0.09, 0.8, M.steel, tx + 0.35, y, tz);
      const b = this.box('brace', 0.06, 1.5, 0.06, M.beamDark, tx, y + 0.7, tz + 0.36);
      b.rotation.z = 0.5;
    }
    for (const y of [4.5, 9.1]) this.box('towerGlow', 0.82, 0.06, 0.06, M.cyan, tx - 0.36, y, tz);
    this.box('towerTop', 1.0, 0.14, 1.0, M.anth, tx, 13.35, tz);
    this.box('towerBeacon', 0.16, 0.25, 0.16, M.cyan, tx, 13.55, tz);
    this.lamp(tx + 0.3, 13.5, tz + 0.3, 0.07, 0.1);
    // Zugangsbrücke zur Kabine (schwenkt beim Start weg)
    this.arm = this.node('arm', tx - 0.35, 8.1, tz + 0.35);
    const arm = this.box('armBeam', 1.1, 0.14, 0.7, M.anth, -0.45, 0, 0.45, this.arm);
    arm.rotation.y = Math.PI / 4;
    const rail = this.box('armRail', 1.1, 0.05, 0.05, M.cyan, -0.2, 0.45, 0.7, this.arm);
    rail.rotation.y = Math.PI / 4;
    this.box('armHose', 0.07, 0.7, 0.07, M.dark, -0.6, -0.4, 0.6, this.arm);
    // Bedienpult vorne links
    this.box('desk', 0.6, 0.7, 0.4, M.anth, -1.9, 0.65, 1.9);
    this.box('deskPanel', 0.5, 0.3, 0.05, panelMat(scene), -1.9, 1.05, 2.12);
    this.box('deskGlow', 0.5, 0.04, 0.06, M.cyan, -1.9, 1.24, 2.12);
    // Rakete
    this.rocket = this.node('rocket', 0, 0, 0);
    this.parts = buildRocket(this, this.rocket);
    this.addFlames();
    this.smoke(10, 0, 0.5, 0, { period: 2.2, rise: 1.6, size: 1.2, hex: '#d6dde2' });
    this.fitHeight();
    this.setData(data);
  }
  /** blaue Triebwerksflamme mit hellem Kern */
  addFlames() {
    this.flame = this.ownGlow('#4fc3ff');
    this.flames = this.node('flames', 0, 0, 0, this.rocket);
    this.cyl('flame', 0.75, 2.6, this.flame, 0, -1.05, 0, this.flames, { rt: 0.75, rb: 0.1, tess: 10 });
    this.cyl('flameCore', 0.42, 1.6, this.ownGlow('#e8fbff'), 0, -0.6, 0, this.flames, { rt: 0.42, rb: 0.06, tess: 10 });
    for (const m of this.flames.getChildMeshes()) m.layerMask = 0xffffffff;
    this.flames.setEnabled(false);
  }
  setData(data) {
    super.setData(data);
    const s = data.stage || 0;
    this.parts.engine.setEnabled(s >= 1);
    this.parts.tank.setEnabled(s >= 2);
    this.parts.capsule.setEnabled(s >= 3);
  }
  setInside(on) {
    setCabinView(this, on);
  }
  update(dt) {
    super.update(dt);
    rocketMotion(this, dt);
  }
}

/** Landeplatz (5×5): flache Plattform mit blau leuchtendem Landekreis, Leuchtpfosten an den Ecken, Rampe */
export class LandingPadView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 14;
    this.solid = { h: 0.8, y0: 0, y1: 0.4 };
    this.attachY = 0.6;
    this.box('deck', 5, 0.4, 5, M.anth, 0, 0.2, 0);
    this.box('deckTop', 4.6, 0.02, 4.6, M.steel, 0, 0.41, 0);
    this.torus('ring', 1.7, 0.07, M.cyan, 0, 0.43, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const d = this.box('dash', 0.4, 0.03, 0.1, M.cyan, Math.cos(a) * 1.15, 0.43, Math.sin(a) * 1.15);
      d.rotation.y = -a;
    }
    for (const [w, d, x, z] of [[5, 0.2, 0, 2.4], [5, 0.2, 0, -2.4], [0.2, 4.6, 2.4, 0], [0.2, 4.6, -2.4, 0]]) this.box('rim', w, 0.06, d, M.steel, x, 0.43, z);
    for (const [x, z] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
      this.box('lampPost', 0.18, 0.6, 0.18, M.anth, x, 0.7, z);
      this.box('lampGlow', 0.2, 0.12, 0.2, M.cyan, x, 1.06, z);
    }
    this.lamp(-2.2, 1.2, 2.2, 0.07, 0.1);
    const ramp = this.box('ramp', 1.2, 0.08, 1.2, M.steel, 0, 0.18, 3.0);
    ramp.rotation.x = 0.32;
    this.rocket = this.node('rocket', 0, -0.5, 0);
    this.parts = buildRocket(this, this.rocket);
    LaunchPadView.prototype.addFlames.call(this);
    this.smoke(8, 0, 0.6, 0, { period: 2.2, rise: 1.6, size: 1.2, hex: '#d6dde2' });
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    const on = (data.stage || 0) >= 3;
    this.rocket.setEnabled(on);
  }
  setInside(on) {
    setCabinView(this, on);
  }
  update(dt) {
    super.update(dt);
    rocketMotion(this, dt);
  }
}

/** Start (Countdown, Flammen, Steigflug) und Landung (Ankunft aus dem All) einer Rakete */
function rocketMotion(v, dt) {
  const m = v.data;
  const left = countdownLeft(m);
  const base = v.rocket._baseY ?? (v.rocket._baseY = v.rocket.position.y);
  let y = base,
    fire = false;
  if (left !== null) {
    fire = left < 3;
    y = base + rocketLift(m);
    if (v.arm) v.arm.rotation.y = Math.min(1.2, Math.max(0, (3 - left) * 0.4));
  } else if (v.arm) v.arm.rotation.y = 0;
  // Landung: einmal nach der Ankunft von oben herab
  const arr = v.landing;
  if (arr) {
    // erst landen, wenn die Welt fertig geladen ist (sonst verpasst die Crew die Landung)
    if (document.getElementById('loading')?.classList.contains('hidden') !== false) arr.t += dt;
    const k = Math.min(1, arr.t / 5);
    y = base + 45 * Math.pow(1 - k, 2);
    fire = k < 1;
    if (k >= 1) v.landing = null;
  }
  v.rocket.position.y = y;
  v.flames.setEnabled(fire);
  if (fire) {
    const f = 0.8 + Math.random() * 0.4;
    v.flames.scaling.set(1, f, 1);
    v.flame.emissiveColor.set(0.3, 0.72 + Math.random() * 0.2, 1);
  }
  v.updateSmoke(dt, fire && y - base < 4);
}

/**
 * Treibstoff-Raffinerie (3×3, Entwurf C): weiße Halle mit Leuchtfenstern, zwei hohe Tanks mit blau leuchtendem
 * Treibstoff hinter Glas, liegende Drucktanks vorne rechts, Rohrbrücke und Abluftkamin.
 */
export class RefineryView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    const white = plateMat(scene, PAL.white);
    this.height = 4.6;
    this.solid = { h: 1.35, y0: 0, y1: 3.0 };
    this.attachY = 2.4;
    this.glow = this.ownGlow('#3fc8ff');
    this.box('found', 3, 0.25, 3, M.concrete, 0, 0.125, 0);
    // Halle vorne links
    this.box('hall', 1.5, 1.5, 1.3, white, -0.6, 1.0, 0.6);
    this.box('hallRoof', 1.6, 0.12, 1.4, M.anth, -0.6, 1.81, 0.6);
    for (const x of [-1.0, -0.6, -0.2]) this.box('hallWin', 0.26, 0.5, 0.03, this.glow, x, 1.15, 1.26);
    this.box('door', 0.4, 0.7, 0.03, M.steel, -1.15, 0.6, 1.26);
    this.box('panel', 0.03, 0.45, 0.35, panelMat(scene), -1.36, 1.0, 0.6);
    // zwei hohe Tanks hinten mit leuchtendem Treibstoff
    this.levels = [];
    for (const [x, z] of [[-0.75, -0.8], [0.25, -0.95]]) {
      this.cyl('tankBase', 0.46, 0.25, M.anth, x, 0.37, z, null, { tess: 14 });
      this.cyl('tank', 0.42, 2.7, white, x, 1.85, z, null, { tess: 14 });
      this.levels.push(this.cyl('fuel', 0.435, 1.3, this.glow, x, 1.7, z, null, { tess: 14 }));
      for (const y of [1.0, 2.4]) this.cyl('tankRing', 0.45, 0.1, M.anth, x, y, z, null, { tess: 14 });
      this.cyl('tankDome', 0.42, 0.35, M.anth, x, 3.37, z, null, { rt: 0.12, rb: 0.42, tess: 14 });
    }
    // liegende Drucktanks vorne rechts
    for (const z of [0.45, 1.1]) {
      const t = this.cyl('pressTank', 0.28, 1.2, M.steel, 0.8, 0.6, z, null, { tess: 12 });
      t.rotation.z = Math.PI / 2;
      const b = this.cyl('pressBand', 0.29, 0.1, this.glow, 0.8, 0.6, z, null, { tess: 12 });
      b.rotation.z = Math.PI / 2;
      for (const x of [0.35, 1.25]) this.box('saddle', 0.12, 0.3, 0.4, M.anth, x, 0.37, z);
    }
    // Rohrbrücke zwischen Tanks und Halle, Leitung zu den Drucktanks
    const p1 = this.cyl('pipe', 0.07, 1.0, M.steel, -0.25, 2.9, -0.87, null, { tess: 8 });
    p1.rotation.z = Math.PI / 2;
    this.cyl('pipeDown', 0.07, 1.6, M.steel, 0.65, 1.6, -0.2, null, { tess: 8 });
    const p2 = this.cyl('pipe2', 0.07, 0.6, M.steel, 0.65, 0.85, 0.15, null, { tess: 8 });
    p2.rotation.x = Math.PI / 2;
    // Abluftkamin hinten rechts
    this.cyl('stack', 0.16, 3.6, M.steel, 1.15, 2.05, -1.15, null, { tess: 10 });
    for (const y of [1.6, 2.9]) this.cyl('stackGlow', 0.17, 0.08, this.glow, 1.15, y, -1.15, null, { tess: 10 });
    this.cyl('stackCap', 0.22, 0.12, M.anth, 1.15, 3.9, -1.15, null, { tess: 10 });
    this.smoke(5, 1.15, 4.0, -1.15, { period: 3, rise: 2.2, size: 0.3, hex: '#e2e8ec' });
    this.lamp(-0.15, 1.95, 1.1, 0.08, 0.12);
    this.batMount = { x: -0.6, y: 1.0, z: -0.06, w: 0.5, h: 0.45, d: 0.12, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    // Füllstand der Tanks nach dem Treibstoff im Ausgang
    const f = Math.min(1, (data.out?.rocket_fuel || 0) / 10);
    for (const l of this.levels || []) {
      l.scaling.y = 0.25 + f * 1.5;
      l.position.y = 0.55 + (1.3 * l.scaling.y) / 2;
    }
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    this.pulse(this.glow, on ? 0.75 + Math.sin(this.t * 2.6) * 0.25 : 0.3);
    this.updateSmoke(dt, on);
  }
}

// ---------------------------------------------------------------------------
// Energie
// ---------------------------------------------------------------------------
/** 6) Kohlegenerator (2×2): Generatorblock, Kohletrichter, Auspuff, Kühler mit Lüfter */
export class GeneratorView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 3.35;
    this.solid = { h: 0.9, y0: 0, y1: 1.8 };
    this.attachY = 2.2;
    this.box('found', 2, 0.3, 2, M.anth, 0, 0.15, 0);
    this.box('baseFrame', 1.8, 0.3, 1.8, M.beam, 0, 0.45, 0);
    this.engine = this.node('engine', 0, 0, 0);
    const E = this.engine;
    this.box('genBlock', 1.4, 1.2, 1.3, M.yellow, 0, 1.2, 0, E);
    this.box('genHz', 1.42, 0.1, 1.32, M.hazard, 0, 0.66, 0, E);
    this.box('frontCover', 1.1, 0.9, 0.08, M.anth, 0, 1.2, 0.69, E);
    this.winMat = this.ownGlow(PAL.energy);
    this.box('genWindow', 0.65, 0.45, 0.03, this.winMat, 0, 1.2, 0.745, E);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) this.box('rivet', 0.06, 0.06, 0.03, M.rivet, sx * 0.47, 1.2 + sy * 0.37, 0.745, E);
    // Kohletrichter mit sichtbarer Kohle
    this.cyl('hopper', 0.55, 0.6, M.steel, 0, 2.1, 0, E, { rt: 0.55, rb: 0.2, tess: 12 });
    this.torus('hopperRim', 0.55, 0.04, M.dark, 0, 2.4, 0, E);
    this.coal = this.cyl('coal', 0.48, 0.04, coalFill(scene), 0, 2.33, 0, E, { tess: 12 });
    // Auspuff
    this.cyl('manifold', 0.13, 0.4, plateMat(scene, PAL.rust), 0.55, 2.0, -0.45, E, { tess: 8 });
    this.cyl('exhaust', 0.13, 1.0, M.steel, 0.55, 2.7, -0.45, E, { tess: 8 });
    this.cyl('exhaustCap', 0.19, 0.1, M.anth, 0.55, 3.25, -0.45, E, { tess: 8 });
    this.smoke(4, 0.55, 3.35, -0.45, { period: 2.6, rise: 2, size: 0.24, hex: '#5d5f63' });
    // Kühler mit drehendem Lüfter
    this.box('radiator', 0.25, 0.8, 0.9, M.grille, -0.85, 1.2, 0, E);
    this.fan = this.node('fan', -0.99, 1.2, 0, E);
    this.box('fanBlade', 0.03, 0.7, 0.1, M.dark, 0, 0, 0, this.fan);
    this.box('fanBlade', 0.03, 0.1, 0.7, M.dark, 0, 0, 0, this.fan);
    this.spin(this.fan, 'x', 9);
    // Bedienfeld & Status
    this.box('panelPost', 0.06, 0.2, 0.06, M.dark, 0.45, 1.88, 0.55, E);
    this.box('panel', 0.38, 0.3, 0.05, panelMat(scene), 0.45, 2.1, 0.55, E);
    this.lamp(-0.5, 1.88, 0.5, 0.08, 0.14, E);
    this.fitHeight();
    this.setData(data);
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    this.coal.setEnabled((this.data.slots?.coal || 0) > 0);
    this.pulse(this.winMat, on ? 0.65 + Math.sin(this.t * 3) * 0.35 : 0.15);
    this.engine.position.x = on ? Math.sin(this.t * 41) * 0.008 : 0;
    this.updateSmoke(dt, on);
  }
}

/** 7) Windrad (1×1): hoher Mast, Gondel, drei kantige Rotorblätter */
export class WindmillView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 8.3;
    this.solid = { h: 0.3, y0: 0, y1: 7.6 };
    this.attachY = 4.6;
    this.box('found', 1, 0.3, 1, M.concrete, 0, 0.15, 0);
    this.cyl('baseRing', 0.4, 0.3, M.steel, 0, 0.45, 0, null, { tess: 12 });
    this.box('towerFoot', 0.55, 1.2, 0.55, M.anth, 0, 1.0, 0);
    this.box('towerHz', 0.57, 0.1, 0.57, M.hazard, 0, 1.55, 0);
    this.box('door', 0.25, 0.5, 0.02, M.steel, 0, 0.85, -0.285);
    this.cyl('mast', 0.2, 7, M.steel, 0, 4.1, 0, null, { rt: 0.14, rb: 0.2, tess: 10 });
    for (const y of [2.6, 4.6]) this.cyl('mastRing', 0.2, 0.08, M.dark, 0, y, 0, null, { tess: 10 });
    this.box('nacelle', 0.65, 0.6, 1.2, M.anth, 0, 7.85, 0.1);
    this.box('nacelleBand', 0.67, 0.62, 0.25, M.yellow, 0, 7.85, -0.35);
    this.box('tailFin', 0.05, 0.5, 0.5, M.yellow, 0, 8.1, -0.62);
    this.lamp(0, 8.22, 0.25, 0.09, 0.14);
    // Rotor
    this.rotorSpeed = 0;
    this.hub = this.node('hub', 0, 7.9, 0.85);
    this.cyl('hubCyl', 0.3, 0.35, M.yellow, 0, 0, 0, this.hub, { tess: 12 }).rotation.x = Math.PI / 2;
    this.cyl('nose', 0.3, 0.3, M.yellow, 0, 0, 0.32, this.hub, { rt: 0, rb: 0.3, tess: 12 }).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const arm = this.node('arm', 0, 0, 0, this.hub);
      arm.rotation.z = (i / 3) * Math.PI * 2;
      this.box('blade', 0.25, 2.8, 0.08, M.light, 0, 1.65, 0, arm).rotation.y = 0.2;
      this.box('bladeTip', 0.26, 0.3, 0.09, flatMat(scene, 'bladeTip', PAL.red), 0, 2.9, 0, arm).rotation.y = 0.2;
    }
    this.fitHeight();
    this.setData(data);
  }
  update(dt) {
    this.t += dt;
    // dreht mit dem Wind (bei Windstille steht der Rotor)
    const target = this.data.status === 'active' ? 0.4 + windFactor() * 1.5 : 0;
    // nicht „spin“ nennen: so heißt schon die Methode der Basisklasse (der Rotor verschwand dadurch)
    this.rotorSpeed += (target - this.rotorSpeed) * Math.min(1, dt * 0.6);
    this.hub.rotation.z += dt * this.rotorSpeed;
  }
}

/** Solaranlage (2×2): zwei große Module mit hellem Rahmen, steil auf einem Stahlbock mit Betonfüßen (wie das Icon) */
export class SolarView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 2.4;
    this.solid = { h: 0.9, y0: 0, y1: 2.1 };
    // Kabel setzt am Anschlussmast vorne rechts an, nicht mitten im Modulfeld
    this.attachY = 1.42;
    this.attachOff = [0.86, -0.88];
    const cell = texMat(scene, 'solarCells2', (ctx) => {
      ctx.fillStyle = '#dfe6ee';
      ctx.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 6; y++)
        for (let x = 0; x < 4; x++) {
          const g = ctx.createLinearGradient(0, y * 5, 0, y * 5 + 5);
          g.addColorStop(0, '#2f63c8');
          g.addColorStop(1, '#173e94');
          ctx.fillStyle = g;
          ctx.fillRect(x * 8 + 1, y * 5 + 1, 7, 4);
        }
      // Glanzstreifen
      ctx.fillStyle = 'rgba(170,210,255,0.35)';
      for (let k = 0; k < 32; k++) ctx.fillRect(k, 31 - k, 1, 1), ctx.fillRect(k, 22 - k, 1, 1);
    });
    cell.specularColor = new Color3(0.8, 0.88, 1);
    cell.specularPower = 48;
    const frameMat = flatMat(scene, 'solarFrame', '#cfd6de');
    // Betonfüße und Stahlbock (vorne niedrig, hinten hoch)
    for (const x of [-0.7, 0.7])
      for (const z of [-0.65, 0.7]) this.box('foot', 0.36, 0.22, 0.36, M.concrete, x, 0.11, z);
    for (const x of [-0.7, 0.7]) {
      this.box('postF', 0.1, 0.5, 0.1, M.steel, x, 0.45, -0.65);
      this.box('postB', 0.1, 1.45, 0.1, M.steel, x, 0.92, 0.7);
      const brace = this.box('brace', 0.07, 0.95, 0.07, M.dark, x, 0.6, 0.25);
      brace.rotation.x = -0.9;
      this.box('base', 0.08, 0.08, 1.45, M.steel, x, 0.26, 0.02);
    }
    this.box('crossBar', 1.5, 0.08, 0.08, M.dark, 0, 1.55, 0.7);
    // Modulfeld: zwei hochkant stehende Module nebeneinander, steil geneigt
    const panel = this.node('panel', 0, 1.18, 0.05);
    panel.rotation.x = -0.62;
    for (const x of [-0.49, 0.49]) {
      this.box('frame', 0.96, 0.07, 1.78, frameMat, x, 0, 0, panel);
      this.box('module', 0.86, 0.03, 1.68, cell, x, 0.045, 0, panel);
      for (const z of [-0.86, 0.86]) this.box('clamp', 0.12, 0.05, 0.06, M.steel, x, 0.06, z, panel);
    }
    // Anschlussmast mit Wechselrichter und Isolator (vorne rechts, vor der unteren Modulkante)
    this.box('jFoot', 0.24, 0.16, 0.24, M.concrete, 0.86, 0.08, -0.88);
    this.box('jPost', 0.08, 1.3, 0.08, M.steel, 0.86, 0.8, -0.88);
    this.box('inverter', 0.3, 0.36, 0.14, M.anth, 0.86, 0.62, -0.96);
    this.lamp(0.86, 0.84, -0.96, 0.04, 0.07);
    this.box('jArm', 0.22, 0.05, 0.05, M.dark, 0.86, 1.36, -0.88);
    this.cyl('insulator', 0.05, 0.1, M.cyan, 0.86, 1.43, -0.88, null, { tess: 8 });
    this.fitHeight();
    this.setData(data);
  }
  update(dt) {
    this.t += dt;
  }
}

/** Batteriespeicher (1×1): drei Zellmodule mit grünen Ladebalken in einem dunklen Rahmen mit gelben Eckschützern, Rohrbügel oben (wie das Icon) */
export class GridBatteryView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 2.1;
    this.solid = { h: 0.45, y0: 0, y1: 1.7 };
    this.attachY = 1.6;
    const cellMat = flatMat(scene, 'gridCell', '#c9ccc4');
    const frame = flatMat(scene, 'gridFrame', '#4a4f57');
    this.box('base', 0.98, 0.14, 0.9, M.dark, 0, 0.07, 0);
    // Rahmen: Boden, Deckel, Seitenwand mit Lüftungsgitter
    this.box('floor', 0.94, 0.1, 0.86, frame, 0, 0.19, 0);
    this.box('lid', 0.94, 0.1, 0.86, frame, 0, 1.47, 0);
    this.box('side', 0.12, 1.2, 0.86, frame, 0.41, 0.83, 0);
    this.box('vent', 0.02, 0.45, 0.6, M.grille || M.dark, 0.475, 0.65, 0);
    this.box('bolt', 0.02, 0.22, 0.14, M.yellow, 0.475, 1.15, 0);
    // drei Zellen mit Fenster und Ladebalken
    this.barMat = this.ownGlow('#7dff3a');
    this.bars = [];
    for (let i = 0; i < 3; i++) {
      const x = -0.32 + i * 0.25;
      this.box('cell', 0.22, 1.18, 0.8, cellMat, x, 0.83, 0);
      this.box('cellTop', 0.16, 0.06, 0.3, M.dark, x, 1.55, 0);
      this.box('window', 0.15, 0.86, 0.02, flatMat(scene, 'barBack', '#0d1214'), x, 0.83, -0.41);
      const bar = this.box('bar', 0.11, 0.8, 0.02, this.barMat, x, 0.83, -0.425);
      this.bars.push(bar);
    }
    // gelbe Eckschützer
    for (const x of [-0.46, 0.46])
      for (const z of [-0.42, 0.42])
        for (const y of [0.22, 1.44]) this.box('corner', 0.12, 0.16, 0.12, M.yellow, x, y, z);
    // Rohrbügel mit gelben Muffen
    for (const x of [-0.32, 0.32]) {
      this.box('pipeUp', 0.08, 0.26, 0.08, M.steel, x, 1.65, 0);
      this.box('sleeve', 0.12, 0.1, 0.12, M.yellow, x, 1.6, 0);
    }
    this.box('pipe', 0.72, 0.08, 0.08, M.steel, 0, 1.78, 0);
    this.lamp(0.3, 1.56, -0.3, 0.04, 0.07);
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    const f = Math.max(0.04, Math.min(1, (data.charge || 0) / (batteryCap(data) || 1)));
    if (f !== this._f) {
      this._f = f;
      for (const bar of this.bars) {
        bar.scaling.y = f;
        bar.position.y = 0.43 + (0.8 * f) / 2;
      }
    }
  }
  update(dt) {
    this.t += dt;
    this.pulse(this.barMat, 0.7 + Math.sin(this.t * 2) * 0.2);
  }
}

/** 8) Strommast (1×1): Holzmast mit drei Querträgern, leuchtenden Isolatoren, Warnschild */
export class PoleView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 5.0;
    this.solid = { h: 0.15, y0: 0, y1: 4.85 };
    this.attachY = 4.75;
    const wood = woodMat(scene, PAL.wood);
    const woodD = woodMat(scene, '#5e4128');
    this.box('found', 0.8, 0.25, 0.8, M.concrete, 0, 0.125, 0);
    this.box('mast', 0.25, 4.6, 0.25, wood, 0, 2.55, 0);
    this.box('armLow', 1, 0.15, 0.2, woodD, 0, 4.0, 0);
    this.box('armMid', 0.8, 0.12, 0.2, woodD, 0, 4.35, 0);
    this.box('armTop', 1, 0.15, 0.2, woodD, 0, 4.7, 0);
    for (const sx of [-1, 1]) this.box('brace', 0.07, 0.65, 0.07, woodD, sx * 0.28, 3.68, 0).rotation.z = -sx * 0.54;
    const ins = flatMat(scene, 'insulator', PAL.blue, { emissive: 0.55 });
    for (const x of [-0.4, 0.4])
      for (const y of [4.17, 4.87]) {
        this.cyl('insulator', 0.06, 0.18, ins, x, y, 0, null, { tess: 8 });
        this.cyl('insulatorCap', 0.08, 0.03, M.dark, x, y - 0.06, 0, null, { tess: 8 });
      }
    this.cyl('insulator', 0.06, 0.18, ins, 0, 4.5, 0, null, { tess: 8 });
    this.box('sign', 0.25, 0.3, 0.03, voltSign(scene), 0, 1.3, 0.14);
    for (let i = 0; i < 5; i++) this.box('peg', 0.15, 0.04, 0.04, M.steel, i % 2 ? 0.15 : -0.15, 1.8 + i * 0.4, 0);
    this.lamp(0, 4.92, 0, 0.06, 0.1);
    this.fitHeight();
    this.setData(data);
  }
}

/** 9) Wallbox (1×1): Ladesäule mit senkrechtem Ladebalken, Stecker und eingelegten Akkus */
export class WallboxView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 2.35;
    this.solid = { h: 0.4, y0: 0, y1: 2.15 };
    this.attachY = 1.9;
    this.box('found', 1, 0.25, 1, M.anth, 0, 0.125, 0);
    this.box('plinth', 0.8, 0.3, 0.8, M.beam, 0, 0.4, 0);
    for (const x of [-0.28, 0.28]) this.box('plinthHz', 0.08, 0.3, 0.02, M.hazard, x, 0.4, 0.405);
    this.box('housing', 0.7, 1.6, 0.45, M.yellow, 0, 1.35, 0);
    for (const x of [-0.4, 0.4]) this.box('sidePanel', 0.1, 1.4, 0.4, M.anth, x, 1.35, 0);
    this.box('screenFrame', 0.5, 0.8, 0.06, M.dark, 0, 1.6, 0.255);
    this.box('barBack', 0.19, 0.69, 0.02, flatMat(scene, 'barBack', '#0d1214'), 0, 1.6, 0.288);
    this.barMat = this.ownGlow(PAL.energy);
    this.bar = this.box('chargeBar', 0.15, 0.65, 0.03, this.barMat, 0, 1.6, 0.295);
    this.box('screenHead', 0.3, 0.1, 0.03, M.cyan, 0, 2.07, 0.24);
    this.box('cap', 0.8, 0.06, 0.55, M.dark, 0, 2.18, 0);
    this.lamp(0, 2.28, 0, 0.07, 0.12);
    // Steckdose, Kabel und Stecker
    this.box('socket', 0.2, 0.28, 0.12, M.steel, 0.22, 0.95, 0.28);
    const cable = flatMat(scene, 'cable', '#1c1e22');
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      this.box('cable', 0.05, 0.05, 0.05, cable, 0.22 + 0.08 * t, 0.81 - 0.3 * Math.sin(Math.PI * t), 0.32 + 0.1 * Math.sin(Math.PI * t));
    }
    this.box('plug', 0.14, 0.22, 0.12, M.anth, 0.3, 0.7, 0.36);
    // eingelegte Akkus (leer hinten unten, geladen darüber)
    this.emptyBat = this.box('emptyBat', 0.5, 0.3, 0.22, batteryMat(scene), 0, 0.71, -0.34);
    this.fullBat = this.box('fullBat', 0.5, 0.3, 0.22, batteryMat(scene), 0, 1.03, -0.34);
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    const f = Math.max(0.03, Math.min(1, (data.charge || 0) / batCap()));
    if (f !== this._f) {
      this._f = f;
      this.bar.scaling.y = f;
      this.bar.position.y = 1.275 + (0.65 * f) / 2;
    }
    this.emptyBat.setEnabled((data.slots?.akku_leer || 0) > 0);
    this.fullBat.setEnabled((data.out?.akku || 0) > 0);
  }
  update(dt) {
    this.t += dt;
    this.pulse(this.barMat, this.active ? 0.65 + Math.sin(this.t * 4) * 0.35 : 0.35);
  }
}

/** Passende 3D-Ansicht je Maschinentyp */
export function createMachineView(scene, data, world) {
  const def = MACHINES[data.type];
  if (def?.kind === 'smelter') return def.recipes === 'alloy' ? new AlloyView(scene, data, world) : def.recipes === 'saw' ? new SawmillView(scene, data, world) : def.recipes === 'mason' ? new MasonView(scene, data, world) : def.recipes === 'fuel' ? new RefineryView(scene, data, world) : new SmelterView(scene, data, world);
  if (def?.kind === 'generator') return def.sun ? new SolarView(scene, data, world) : def.fuelless ? new WindmillView(scene, data, world) : new GeneratorView(scene, data, world);
  if (def?.kind === 'battery') return new GridBatteryView(scene, data, world);
  if (def?.kind === 'pole') return new PoleView(scene, data, world);
  if (def?.kind === 'rocket') return def.pad === 'launch' ? new LaunchPadView(scene, data, world) : new LandingPadView(scene, data, world);
  if (def?.kind === 'wallbox') return new WallboxView(scene, data, world);
  if (data.type === 'excavator') return new ExcavatorView(scene, data, world);
  if (data.type === 'oredrill') return new OreDrillView(scene, data, world);
  if (data.type === 'bigdrill') return new BigDrillView(scene, data, world);
  return new StoneDrillView(scene, data, world);
}
