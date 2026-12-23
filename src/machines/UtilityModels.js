/**
 * Modelle der Versorgungs-Gebäude (seit 0.11): Montagewerk, Verkaufsterminal, Pumpe, Tank,
 * Lava-Kraftwerk, Uranreaktor, Lampen, Lichtschalter, Teleporter.
 * Gebaut wie der Steinmetz: gemauerte Teile aus den gemalten Blocktexturen, Technik aus Metallplatten.
 * Vorne ist +z. Rohre treffen die Seitenwände in 0,5 m Höhe.
 */
import { View, VIEWS, PAL, blockMat, flatMat, glowMat } from './Machine.js';
import { panelMat, plateMat, glassMat } from './MachineTextures.js';
import { tankCap } from './MachineRegistry.js';

/** Rohrstutzen an einer Seite: dir = [x, z] nach außen */
function port(v, x, z, dir) {
  const c = v.cyl('port', 0.17, 0.22, v.M.steel, x + dir[0] * 0.1, 0.5, z + dir[1] * 0.1, null, { tess: 10 });
  const r = v.cyl('portRim', 0.23, 0.07, v.M.dark, x + dir[0] * 0.2, 0.5, z + dir[1] * 0.2, null, { tess: 10 });
  for (const m of [c, r]) dir[0] ? (m.rotation.z = Math.PI / 2) : (m.rotation.x = Math.PI / 2);
}
/** Stutzen an allen vier Seiten */
const ports = (v, half) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d) => port(v, d[0] * (half - 0.22), d[1] * (half - 0.22), d));

/** Montagewerk (3×3): offene Halle mit Dach, Montageband und zwei Roboterarmen */
class AssemblerView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 3.1;
    this.solid = { h: 1.35, y0: 0, y1: 2.6 };
    this.attachY = 2.9;
    this.tiled('found', 3, 0.25, 3, 'stonebrick', 0, 0.125, 0);
    this.tiled('floor', 2.6, 0.04, 2.6, 'metal_dark', 0, 0.27, 0);
    this.tiled('back', 2.5, 1.9, 0.2, 'limebrick', 0, 1.2, -1.35);
    for (const x of [-1.35, 1.35]) {
      this.tiled('pillarB', 0.3, 2.4, 0.3, 'stonebrick', x, 1.45, -1.32);
      this.box('postF', 0.16, 2.4, 0.16, M.yellow, x, 1.45, 1.32);
      this.box('foot', 0.28, 0.12, 0.28, M.anth, x, 0.31, 1.32);
      this.tiled('sideLow', 0.16, 0.55, 2.3, 'limebrick', x, 0.52, 0);
    }
    const roof = this.node('roof', 0, 2.78, 0);
    roof.rotation.x = -0.1;
    this.tiled('roofTop', 3, 0.1, 3, 'roof_blue', 0, 0.05, 0, roof);
    this.tiled('roofUnder', 2.9, 0.06, 2.9, 'planks', 0, -0.03, 0, roof);
    this.box('beam', 2.8, 0.14, 0.14, M.steel, 0, 2.5, 0.1);
    // Montageband
    this.box('bench', 2.3, 0.34, 0.8, M.steel, 0, 0.6, 0.15);
    this.box('belt', 2.3, 0.06, 0.62, M.dark, 0, 0.8, 0.15);
    for (const z of [-0.22, 0.52]) this.box('rail', 2.3, 0.1, 0.06, M.yellow, 0, 0.84, z);
    this.parts = [];
    for (let i = 0; i < 4; i++) {
      const n = this.node('part', 0, 0.9, 0.15);
      if (i % 2) {
        this.cyl('cogA', 0.17, 0.07, M.light, 0, 0, 0, n, { tess: 14 });
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          this.box('tooth', 0.07, 0.07, 0.07, M.light, Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19, n).rotation.y = -a;
        }
        this.cyl('hole', 0.06, 0.08, M.dark, 0, 0.004, 0, n, { tess: 10 });
      } else {
        this.box('board', 0.34, 0.04, 0.26, flatMat(scene, 'pcb', '#2f9e5b'), 0, 0, 0, n);
        this.box('chip', 0.12, 0.05, 0.1, M.dark, 0.03, 0.03, 0, n);
        this.box('pins', 0.04, 0.045, 0.2, flatMat(scene, 'pins', '#f2c53a'), -0.13, 0.02, 0, n);
      }
      this.parts.push(n);
    }
    // zwei Greifarme an der Schiene
    this.arms = [-0.55, 0.55].map((x, i) => {
      const a = this.node('arm', x, 2.42, 0.12);
      this.box('armBase', 0.34, 0.2, 0.34, M.anth, 0, 0, 0, a);
      const up = this.node('up', 0, -0.05, 0, a);
      this.box('armUp', 0.14, 0.75, 0.14, M.yellow, 0, -0.38, 0, up);
      const lo = this.node('lo', 0, -0.75, 0, up);
      this.cyl('joint', 0.11, 0.2, M.dark, 0, 0, 0, lo, { tess: 10 }).rotation.x = Math.PI / 2;
      this.box('armLo', 0.1, 0.42, 0.1, M.steel, 0, -0.24, 0, lo);
      for (const s of [-1, 1]) this.box('claw', 0.04, 0.16, 0.1, M.dark, s * 0.07, -0.5, 0, lo);
      return { up, lo, i };
    });
    // Schaltschrank und Kisten hinten
    this.box('cabinet', 0.6, 1.1, 0.3, M.anth, 0.85, 0.85, -1.08);
    this.box('panel', 0.42, 0.42, 0.03, panelMat(scene), 0.85, 1.1, -0.92);
    this.tiled('crate', 0.55, 0.55, 0.45, 'crate', -0.85, 0.56, -1.0);
    this.tiled('crate', 0.4, 0.4, 0.4, 'crate', -0.8, 1.03, -1.0);
    ports(this, 1.5);
    this.lamp(1.35, 2.72, 1.32, 0.07, 0.12);
    this.batMount = { x: 0, y: 0.95, z: -1.47, w: 0.5, h: 0.45, d: 0.06, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
  update(dt) {
    super.update(dt);
    if (this.active) this.move = (this.move || 0) + dt;
    const t = this.move || 0;
    this.parts.forEach((p, i) => (p.position.x = (((t * 0.35 + i * 0.55) % 2.2) + 2.2) % 2.2 - 1.1));
    for (const a of this.arms) {
      a.up.rotation.z = Math.sin(t * 1.6 + a.i * 2) * 0.28;
      a.lo.rotation.z = -Math.sin(t * 1.6 + a.i * 2) * 0.42;
      a.up.rotation.x = Math.sin(t * 2.3 + a.i) * 0.1;
    }
  }
}

/** Verkaufsterminal (2×2): Kiosk mit Annahmeluke, Waage und Kursanzeige */
class TerminalView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 2.7;
    this.solid = { h: 0.92, y0: 0, y1: 2.1 };
    this.attachY = 2.4;
    this.tiled('found', 2, 0.2, 2, 'stonebrick', 0, 0.1, 0);
    this.tiled('body', 1.7, 1.5, 1.7, 'limebrick', 0, 0.95, 0);
    this.tiled('band', 1.74, 0.16, 1.74, 'planks_dark', 0, 1.62, 0);
    this.tiled('roof', 2, 0.12, 2, 'roof_red', 0, 1.78, 0);
    this.tiled('roof2', 1.3, 0.12, 1.3, 'roof_red', 0, 1.9, 0);
    // Annahmeluken auf allen vier Seiten (Bandhöhe)
    for (const [x, z, r] of [[0, 0.86, 0], [0, -0.86, 0], [0.86, 0, 1], [-0.86, 0, 1]]) {
      this.box('hatch', r ? 0.05 : 0.86, 0.62, r ? 0.86 : 0.05, M.dark, x, 0.68, z);
      this.box('hatchTop', r ? 0.09 : 1, 0.08, r ? 1 : 0.09, M.yellow, x, 1.03, z);
      for (const s of [-0.24, 0, 0.24]) this.box('flap', r ? 0.06 : 0.2, 0.52, r ? 0.2 : 0.06, M.grille, x + (r ? 0 : s), 0.7, z + (r ? s : 0));
    }
    // Kursanzeige auf dem Dach
    this.box('mast', 0.1, 0.3, 0.1, M.anth, 0, 2.08, 0);
    this.box('screenBox', 1.1, 0.5, 0.14, M.anth, 0, 2.42, 0);
    this.screen = this.ownGlow('#4df08a');
    const heights = [0.12, 0.2, 0.16, 0.28, 0.24, 0.36];
    for (const s of [1, -1]) {
      this.box('screen', 1, 0.42, 0.02, flatMat(scene, 'scr', '#0d1a16'), 0, 2.42, s * 0.075);
      heights.forEach((h, i) => this.box('bar', 0.09, h, 0.01, this.screen, s * (-0.38 + i * 0.15), 2.24 + h / 2, s * 0.09));
    }
    this.lamp(0.85, 1.9, 0.85, 0.06, 0.12);
    this.batMount = { x: -0.55, y: 1.32, z: 0.9, w: 0.4, h: 0.3, d: 0.06, side: 'z', sign: 1 };
    this.fitHeight();
    this.setData(data);
  }
  update(dt) {
    super.update(dt);
    if (this.data.mined !== this._sold) {
      this._sold = this.data.mined;
      this.flash = 1;
    }
    this.flash = Math.max(0, (this.flash || 0) - dt * 2);
    this.pulse(this.screen, this.active ? 0.75 + this.flash * 0.6 : 0.12);
  }
}

/** Pumpe (1×1): Sockel, Motor mit Schwungrad, Saugrohr nach unten */
class PumpView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 1.75;
    this.solid = { h: 0.46, y0: 0, y1: 1.4 };
    this.attachY = 1.6;
    this.tiled('found', 1, 0.2, 1, 'stonebrick', 0, 0.1, 0);
    this.cyl('casing', 0.32, 0.6, M.yellow, 0, 0.5, 0, null, { tess: 14 });
    for (const y of [0.24, 0.78]) this.cyl('flange', 0.37, 0.07, M.anth, 0, y, 0, null, { tess: 14 });
    ports(this, 0.5);
    this.box('motor', 0.42, 0.42, 0.42, M.anth, 0, 1.05, 0);
    this.box('fins', 0.46, 0.3, 0.3, M.grille, 0, 1.05, 0);
    this.fly = this.node('fly', 0.27, 1.05, 0);
    const w = this.node('w', 0, 0, 0, this.fly);
    this.torus('ring', 0.2, 0.035, M.steel, 0, 0, 0, w).rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) this.box('spoke', 0.04, 0.38, 0.05, M.steel, 0, 0, 0, w).rotation.x = (i * Math.PI) / 3;
    this.spin(this.fly, 'x', 7);
    this.box('panel', 0.24, 0.2, 0.03, panelMat(scene), -0.05, 1.05, 0.235);
    this.gauge = { water: glowMat(scene, PAL.blue), lava: glowMat(scene, '#ff7a1a') };
    this.eye = this.cyl('eye', 0.09, 0.05, M.dark, 0, 0.52, 0.32, null, { tess: 12 });
    this.eye.rotation.x = Math.PI / 2;
    this.lamp(0.12, 1.36, 0.1, 0.06, 0.12);
    this.batMount = { x: 0, y: 1.05, z: -0.27, w: 0.3, h: 0.34, d: 0.1, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    if (this.eye) this.eye.material = this.gauge[data.fluid] || this.M.dark;
  }
}

/** Tank (2×2): stehender Kessel mit Schauglas, das den Füllstand zeigt */
class TankView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 2.9;
    this.solid = { h: 0.92, y0: 0, y1: 2.7 };
    this.attachY = 2.6;
    this.tiled('found', 2, 0.2, 2, 'stonebrick', 0, 0.1, 0);
    const steel = blockMat(scene, 'metal');
    this.cyl('kettle', 0.88, 2.1, steel, 0, 1.3, 0, null, { tess: 20 });
    for (const y of [0.32, 1.0, 1.68, 2.32]) this.cyl('hoop', 0.92, 0.1, M.anth, 0, y, 0, null, { tess: 20 });
    this.cyl('dome', 0.88, 0.22, steel, 0, 2.46, 0, null, { rt: 0.5, rb: 0.88, tess: 20 });
    this.cyl('lid', 0.28, 0.12, M.yellow, 0, 2.62, 0, null, { tess: 14 });
    ports(this, 1);
    // Schauglas vorne und hinten
    this.levels = [];
    for (const s of [1, -1]) {
      this.box('glassFrame', 0.44, 1.7, 0.1, M.dark, 0, 1.38, s * 0.88);
      this.box('glassBack', 0.3, 1.56, 0.02, flatMat(scene, 'tankIn', '#1a2026'), 0, 1.38, s * 0.935);
      const l = this.box('level', 0.28, 1.54, 0.02, glowMat(scene, PAL.blue), 0, 1.38, s * 0.95);
      this.levels.push(l);
      for (let i = 0; i < 4; i++) this.box('mark', 0.1, 0.02, 0.01, M.light, -0.1, 0.8 + i * 0.38, s * 0.965);
    }
    // Leiter an der Seite
    for (const z of [-0.16, 0.16]) this.box('ladder', 0.04, 2.3, 0.04, M.yellow, 0.95, 1.35, z);
    for (let i = 0; i < 7; i++) this.box('rung', 0.03, 0.03, 0.32, M.yellow, 0.95, 0.4 + i * 0.32, 0);
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    if (!this.levels) return;
    const f = Math.min(1, (data.vol || 0) / (tankCap(data) || 1));
    if (f === this._f && data.fluid === this._fl) return;
    this._f = f;
    this._fl = data.fluid;
    for (const l of this.levels) {
      l.setEnabled(f > 0.002);
      l.scaling.y = Math.max(0.01, f);
      l.position.y = 0.61 + (1.54 * f) / 2;
      l.material = glowMat(this.scene, data.fluid === 'lava' ? '#ff7a1a' : PAL.blue);
    }
  }
}

/** Lava-Kraftwerk (3×3): gemauerter Ofen mit Lavabecken hinter Glas, Turbine und Schornstein */
class LavaPlantView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 4.4;
    this.solid = { h: 1.4, y0: 0, y1: 2.5 };
    this.attachY = 3;
    this.tiled('found', 3, 0.25, 3, 'basalt', 0, 0.125, 0);
    this.tiled('body', 2.5, 1.7, 1.9, 'granitebrick', 0, 1.1, -0.35);
    this.tiled('band', 2.6, 0.18, 2, 'basalt', 0, 2.02, -0.35);
    for (const x of [-1.22, 1.22]) this.tiled('corner', 0.3, 1.9, 0.3, 'stonebrick', x, 1.2, 0.58);
    // Becken mit Lava hinter Glas
    this.lava = this.ownGlow('#ff6a12');
    this.lavaTop = this.ownGlow('#ffb040');
    this.box('window', 1.8, 0.95, 0.06, M.dark, 0, 1.05, 0.62);
    this.box('lavaGlow', 1.62, 0.6, 0.05, this.lava, 0, 0.92, 0.65);
    this.crust = [0, 1, 2, 3].map((i) => this.box('crust', 0.28, 0.07, 0.02, this.lavaTop, -0.55 + i * 0.37, 0.85 + (i % 2) * 0.22, 0.685));
    this.box('glass', 1.66, 0.82, 0.03, glassMat(scene), 0, 1.05, 0.71);
    for (const x of [-0.42, 0.42]) this.box('bar', 0.07, 0.9, 0.06, M.anth, x, 1.05, 0.73);
    // Turbine vorne auf dem Sockel
    this.tiled('turbBase', 2.2, 0.3, 0.6, 'metal_dark', 0, 0.4, 1.15);
    const turb = this.cyl('turbine', 0.26, 1.5, M.yellow, -0.2, 0.72, 1.15, null, { tess: 14 });
    turb.rotation.z = Math.PI / 2;
    for (const x of [-0.95, 0.55]) this.cyl('turbRim', 0.31, 0.1, M.anth, x, 0.72, 1.15, null, { tess: 14 }).rotation.z = Math.PI / 2;
    this.fan = this.node('fan', 0.72, 0.72, 1.15);
    for (let i = 0; i < 4; i++) this.box('blade', 0.05, 0.5, 0.1, M.light, 0, 0, 0, this.fan).rotation.x = (i * Math.PI) / 4;
    this.spin(this.fan, 'x', 14);
    this.box('genBox', 0.3, 0.5, 0.5, M.anth, 0.98, 0.78, 1.15);
    // Dampfkessel oben und Schornstein
    const boiler = this.cyl('boiler', 0.42, 1.8, blockMat(scene, 'metal'), -0.15, 2.5, -0.35, null, { tess: 16 });
    boiler.rotation.z = Math.PI / 2;
    for (const x of [-0.85, 0.55]) this.cyl('strap', 0.46, 0.1, M.yellow, x, 2.5, -0.35, null, { tess: 16 }).rotation.z = Math.PI / 2;
    this.cyl('chimney', 0.24, 2.0, blockMat(scene, 'granitebrick'), 0.95, 3.1, -0.85, null, { rt: 0.2, rb: 0.28, tess: 12 });
    this.cyl('chimneyRim', 0.27, 0.12, M.anth, 0.95, 4.12, -0.85, null, { tess: 12 });
    this.smoke(5, 0.95, 4.2, -0.85, { period: 3.2, rise: 2.4, size: 0.3, hex: '#b9b4ae' });
    ports(this, 1.5);
    this.box('panel', 0.05, 0.4, 0.4, panelMat(scene), 1.28, 1.2, -0.2);
    this.lamp(-1.22, 2.24, 0.58, 0.08, 0.14);
    this.fitHeight();
    this.setData(data);
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    this.pulse(this.lava, on ? 0.85 + Math.sin(this.t * 1.7) * 0.15 : 0.14);
    this.pulse(this.lavaTop, on ? 0.9 + Math.sin(this.t * 2.9) * 0.1 : 0.1);
    if (on) this.crust.forEach((c, i) => (c.position.x = -0.55 + i * 0.37 + Math.sin(this.t * 0.6 + i * 1.7) * 0.12));
    this.updateSmoke(dt, on);
  }
}

/** Uranreaktor (4×4): Kuppelbau, grün leuchtender Kern hinter Fenstern, Transformatoren davor */
class ReactorView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    const white = plateMat(scene, PAL.white);
    this.height = 4.9;
    this.solid = { h: 1.85, y0: 0, y1: 3.4 };
    this.attachY = 3.2;
    this.tiled('found', 4, 0.25, 4, 'stonebrick', 0, 0.125, 0);
    for (const [w, d, x, z] of [[4, 0.12, 0, 1.94], [4, 0.12, 0, -1.94], [0.12, 4, 1.94, 0], [0.12, 4, -1.94, 0]]) this.box('hazard', w, 0.06, d, M.hazard, x, 0.28, z);
    this.cyl('hall', 1.5, 2.2, blockMat(scene, 'limebrick'), 0, 1.35, -0.25, null, { tess: 24 });
    for (const y of [0.4, 2.42]) this.cyl('ring', 1.57, 0.16, M.anth, 0, y, -0.25, null, { tess: 24 });
    // Kuppel in drei Stufen
    for (const [y, h, rb, rt] of [[2.72, 0.5, 1.5, 1.3], [3.17, 0.42, 1.3, 0.92], [3.5, 0.26, 0.92, 0.4]]) this.cyl('dome', rb, h, white, 0, y, -0.25, null, { rb, rt, tess: 24 });
    this.cyl('cap', 0.42, 0.14, M.yellow, 0, 3.68, -0.25, null, { tess: 16 });
    this.cyl('vent', 0.16, 0.9, M.steel, 0, 4.15, -0.25, null, { tess: 10 });
    this.beacon = this.ownGlow('#ff4030');
    this.cyl('beacon', 0.09, 0.14, this.beacon, 0, 4.68, -0.25, null, { tess: 8 });
    // Fenster rund um den Kern
    this.core = this.ownGlow('#5cff8a');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const n = this.node('win', Math.sin(a) * 1.5, 1.5, -0.25 + Math.cos(a) * 1.5);
      n.rotation.y = a;
      this.box('frame', 0.6, 0.95, 0.1, M.dark, 0, 0, 0, n);
      this.box('glow', 0.44, 0.78, 0.04, this.core, 0, 0, 0.05, n);
      this.box('mull', 0.05, 0.8, 0.05, M.anth, 0, 0, 0.07, n);
    }
    // Beladetür mit Strahlenzeichen, Transformatoren
    this.box('door', 0.8, 1.3, 0.2, M.yellow, 0, 0.95, 1.28);
    this.cyl('sign', 0.24, 0.04, M.dark, 0, 1.2, 1.4, null, { tess: 18 }).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      this.box('leaf', 0.13, 0.13, 0.02, M.yellow, Math.sin(a) * 0.13, 1.2 + Math.cos(a) * 0.13, 1.43).rotation.z = -a;
    }
    for (const x of [-1.45, 1.45]) {
      this.box('trafo', 0.6, 0.8, 0.6, M.anth, x, 0.68, 1.45);
      this.box('trafoFins', 0.64, 0.6, 0.44, M.grille, x, 0.68, 1.45);
      for (const dx of [-0.16, 0.16]) for (let k = 0; k < 3; k++) this.cyl('iso', 0.08, 0.07, M.light, x + dx, 1.14 + k * 0.1, 1.45, null, { tess: 8 });
      for (const dx of [-0.16, 0.16]) this.cyl('isoTop', 0.04, 0.12, M.cyan, x + dx, 1.45, 1.45, null, { tess: 8 });
    }
    this.box('panel', 0.42, 0.34, 0.05, panelMat(scene), 0.72, 1.3, 1.22).rotation.y = 0.5;
    this.lamp(-0.62, 1.75, 1.2, 0.08, 0.14);
    this.fitHeight();
    this.setData(data);
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    this.pulse(this.core, on ? 0.8 + Math.sin(this.t * 2.2) * 0.2 : 0.1);
    this.pulse(this.beacon, on ? (Math.sin(this.t * 3.4) > 0.2 ? 1 : 0.15) : 0.1);
  }
}

/** Lampe: Leuchtkörper hell, wenn sie an ist und Strom hat */
class LampView extends View {
  glow(hex) {
    this.bulb = this.ownGlow(hex);
    return this.bulb;
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    if (on === this._on) return;
    this._on = on;
    this.pulse(this.bulb, on ? 1 : 0.12);
  }
}
class LamppostView extends LampView {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 2.95;
    this.solid = { h: 0.18, y0: 0, y1: 2.8 };
    this.attachY = 2.2;
    this.tiled('foot', 0.5, 0.22, 0.5, 'stonebrick', 0, 0.11, 0);
    this.box('foot2', 0.32, 0.14, 0.32, M.anth, 0, 0.29, 0);
    this.box('pole', 0.12, 1.9, 0.12, M.anth, 0, 1.3, 0);
    for (const y of [0.42, 2.18]) this.box('collar', 0.18, 0.08, 0.18, M.yellow, 0, y, 0);
    this.box('plate', 0.46, 0.06, 0.46, M.anth, 0, 2.27, 0);
    this.box('bulb', 0.28, 0.36, 0.28, this.glow('#ffdf9a'), 0, 2.48, 0);
    for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) this.box('rod', 0.045, 0.4, 0.045, M.anth, x, 2.49, z);
    this.box('hat', 0.52, 0.08, 0.52, M.anth, 0, 2.72, 0);
    this.box('hat2', 0.3, 0.08, 0.3, M.anth, 0, 2.8, 0);
    this.box('knob', 0.09, 0.1, 0.09, M.yellow, 0, 2.88, 0);
    this.batMount = { x: 0, y: 0.75, z: -0.12, w: 0.2, h: 0.34, d: 0.12, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
}
class FloodlightView extends LampView {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 5.1;
    this.solid = { h: 0.22, y0: 0, y1: 4.9 };
    this.attachY = 4.2;
    this.box('foot', 0.9, 0.24, 0.9, M.concrete, 0, 0.12, 0);
    this.box('hz', 0.46, 0.5, 0.46, M.hazard, 0, 0.45, 0);
    for (const [x, z] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) this.box('post', 0.06, 4, 0.06, M.steel, x, 2.5, z);
    for (let i = 0; i < 7; i++) this.box('brace', 0.3, 0.05, 0.3, M.anth, 0, 0.95 + i * 0.5, 0);
    this.box('head', 0.4, 0.14, 0.4, M.anth, 0, 4.5, 0);
    const g = this.glow('#fff4d8');
    for (let i = 0; i < 4; i++) {
      const n = this.node('spot', 0, 4.72, 0);
      n.rotation.y = (i * Math.PI) / 2;
      const s = this.node('tilt', 0, 0, 0.3, n);
      s.rotation.x = 0.35;
      this.box('case', 0.52, 0.36, 0.16, M.yellow, 0, 0, 0, s);
      this.box('lens', 0.44, 0.28, 0.03, g, 0, 0, 0.09, s);
    }
    this.batMount = { x: 0, y: 1.2, z: -0.24, w: 0.28, h: 0.4, d: 0.14, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
}

/** Lichtschalter: kleiner Pfosten mit Kipphebel */
class SwitchView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 1.35;
    this.solid = { h: 0.16, y0: 0, y1: 1.3 };
    this.attachY = 1.2;
    this.tiled('foot', 0.44, 0.16, 0.44, 'stonebrick', 0, 0.08, 0);
    this.box('post', 0.14, 0.75, 0.14, M.anth, 0, 0.5, 0);
    this.box('box', 0.44, 0.44, 0.24, M.yellow, 0, 1.05, 0);
    this.led = this.ownGlow('#3dff6e');
    this.levers = [];
    for (const s of [1, -1]) {
      this.box('face', 0.34, 0.34, 0.02, M.dark, 0, 1.05, s * 0.125);
      const l = this.node('lever', 0, 1.05, s * 0.14);
      this.box('stick', 0.09, 0.17, 0.07, M.light, 0, 0.06, 0, l);
      this.levers.push([l, s]);
      this.box('led', 0.06, 0.06, 0.02, this.led, 0.11, 1.17, s * 0.137);
    }
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    if (!this.levers || this._d === !!data.dark) return;
    this._d = !!data.dark;
    for (const [l, s] of this.levers) l.rotation.x = (this._d ? Math.PI - 0.5 : 0.5) * s;
    this.pulse(this.led, this._d ? 0.12 : 1);
  }
}

/** Teleporter (2×2): Plattform mit zwei Bögen und schwebenden Lichtringen */
class TeleporterView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 3;
    this.solid = { h: 0.98, y0: 0, y1: 0.3 };
    this.attachY = 2.7;
    this.attachOff = [0.85, 0.85];
    this.tiled('found', 2, 0.24, 2, 'obsidian', 0, 0.12, 0);
    this.beam = this.ownGlow('#a47bff');
    this.cyl('pad', 0.72, 0.05, M.anth, 0, 0.265, 0, null, { tess: 24 });
    this.torus('padRing', 0.72, 0.035, this.beam, 0, 0.29, 0);
    this.torus('padRing2', 0.4, 0.025, this.beam, 0, 0.29, 0);
    for (const x of [-0.85, 0.85])
      for (const z of [-0.85, 0.85]) {
        this.box('pylon', 0.2, 2.3, 0.2, M.anth, x, 1.4, z);
        this.box('strip', 0.06, 1.8, 0.22, this.beam, x, 1.4, z);
        this.box('tip', 0.26, 0.14, 0.26, M.yellow, x, 2.6, z);
      }
    for (const z of [-0.85, 0.85]) this.box('arch', 1.9, 0.12, 0.14, M.steel, 0, 2.74, z);
    for (const x of [-0.85, 0.85]) this.box('arch', 0.14, 0.12, 1.9, M.steel, x, 2.74, 0);
    this.rings = [0, 1, 2].map(() => this.torus('ring', 0.62, 0.025, this.beam, 0, 1, 0));
    this.lamp(0.85, 2.86, -0.85, 0.06, 0.1);
    this.batMount = { x: -0.85, y: 0.8, z: -1.0, w: 0.3, h: 0.4, d: 0.12, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    this.pulse(this.beam, on ? 0.85 + Math.sin(this.t * 2.4) * 0.15 : 0.12);
    this.rings.forEach((r, i) => {
      if (r.isEnabled(false) !== on) r.setEnabled(on);
      const k = (this.t * 0.35 + i / 3) % 1;
      r.position.y = 0.35 + k * 2.1;
      const s = 0.4 + Math.sin(k * Math.PI) * 0.7;
      r.scaling.set(s, 1, s);
    });
  }
}

Object.assign(VIEWS, {
  assembler: AssemblerView,
  terminal: TerminalView,
  pump: PumpView,
  tank: TankView,
  lavaplant: LavaPlantView,
  reactor: ReactorView,
  lamppost: LamppostView,
  floodlight: FloodlightView,
  switch: SwitchView,
  teleporter: TeleporterView,
});
