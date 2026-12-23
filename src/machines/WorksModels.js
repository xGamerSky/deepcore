/**
 * Modelle der ersten Werksgebäude: Schmelzofen und Kohlegenerator.
 * Gebaut wie der Steinmetz: gemauerte Teile aus den gemalten Blocktexturen, Technik aus Metallplatten.
 * Vorne ist +z; jede Seite zeigt etwas, weil man Maschinen von überall sieht.
 */
import { Color3, StandardMaterial } from '../core/babylon.js';
import { View, VIEWS, PAL, blockMat, flatMat, oreFill, coalFill, ingotMat } from './Machine.js';
import { panelMat } from './MachineTextures.js';

/** Ofenziegel: die Ziegeltextur rot eingefärbt (gebrannter Ton), pro Szene ein Material */
const clay = new WeakMap();
function clayMat(scene) {
  if (!clay.has(scene)) {
    const m = new StandardMaterial('mb_clay', scene);
    m.diffuseTexture = blockMat(scene, 'limebrick').diffuseTexture;
    m.specularColor = new Color3(0.04, 0.04, 0.04);
    m.diffuseColor = Color3.FromHexString('#c9785c');
    clay.set(scene, m);
  }
  return clay.get(scene);
}
/** Quader aus Ofenziegeln */
function bricks(v, name, w, h, d, x, y, z) {
  const m = v.tiled(name, w, h, d, 'limebrick', x, y, z);
  m.material = clayMat(v.scene);
  return m;
}

const filled = (o, test) => Object.keys(o || {}).some((k) => o[k] > 0 && test(k));

/** Schmelzofen (2×2): gemauerter Ofen mit gestuftem Schornstein, Gießrinne vorne und Gebläse hinten */
class SmelterView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    this.height = 3.85;
    this.solid = { h: 0.92, y0: 0, y1: 2.0 };
    this.attachY = 2.1;
    this.attachOff = [0.72, -0.72];
    this.tiled('found', 2, 0.25, 2, 'stonebrick', 0, 0.125, 0);
    // Ofenkörper, nach oben schmaler
    bricks(this, 'body', 1.56, 1.25, 1.3, 0, 0.87, -0.12);
    this.tiled('band', 1.66, 0.14, 1.4, 'stonebrick', 0, 1.55, -0.12);
    bricks(this, 'shoulder', 1.24, 0.4, 1.02, 0, 1.8, -0.16);
    this.tiled('rim', 1.34, 0.12, 1.12, 'stonebrick', 0, 2.05, -0.16);
    for (const x of [-0.76, 0.76]) for (const z of [-0.74, 0.5]) this.tiled('corner', 0.28, 1.36, 0.28, 'stonebrick', x, 0.9, z);
    // Ofenmaul mit Rundbogen aus Eisen
    this.glow = this.ownGlow(PAL.ember);
    this.box('mouthBack', 0.92, 0.86, 0.06, flatMat(scene, 'soot', '#1d1a18'), 0, 0.98, 0.55);
    this.box('glowLow', 0.66, 0.46, 0.04, this.glow, 0, 0.86, 0.585);
    this.box('glowTop', 0.42, 0.16, 0.04, this.glow, 0, 1.16, 0.585);
    for (const x of [-0.45, 0.45]) this.box('jamb', 0.12, 0.78, 0.14, M.anth, x, 0.92, 0.6);
    for (const x of [-0.33, 0.33]) this.box('arch', 0.24, 0.12, 0.14, M.anth, x, 1.3, 0.6).rotation.z = x < 0 ? 0.5 : -0.5;
    this.box('archTop', 0.48, 0.12, 0.14, M.anth, 0, 1.37, 0.6);
    // heller Kern und glühende Brocken
    this.hot = this.ownGlow('#ffe08a');
    this.box('core', 0.44, 0.2, 0.03, this.hot, 0, 0.78, 0.6);
    this.embers = [-0.22, -0.02, 0.2].map((x, i) => this.box('ember', 0.12, 0.1, 0.03, this.hot, x, 0.96 + (i % 2) * 0.09, 0.602));
    for (const x of [-0.17, 0.17]) this.box('grate', 0.05, 0.5, 0.04, M.dark, x, 0.86, 0.62);
    // Schlitze an den Seiten: auch von dort sieht man die Glut
    for (const s of [-1, 1])
      for (const z of [-0.34, 0.08]) {
        this.box('ventFrame', 0.05, 0.46, 0.24, M.anth, s * 0.79, 0.95, z);
        for (const y of [0.83, 1.05]) this.box('vent', 0.05, 0.1, 0.16, this.glow, s * 0.8, y, z);
      }
    // Gießrinne und Formen mit Barren
    this.box('runner', 0.22, 0.08, 0.2, M.anth, 0, 0.5, 0.7);
    this.melt = this.box('melt', 0.12, 0.03, 0.22, this.glow, 0, 0.55, 0.71);
    this.box('mold', 1.0, 0.16, 0.28, M.steel, 0, 0.33, 0.82);
    this.ingots = [-0.33, 0, 0.33].map((x) => this.box('ingot', 0.24, 0.09, 0.17, ingotMat(scene), x, 0.44, 0.82));
    // Trichter mit sichtbarem Erz
    this.cyl('hopper', 0.46, 0.5, M.steel, 0.14, 2.32, 0.02, null, { rt: 0.5, rb: 0.24, tess: 12 });
    this.torus('hopperRim', 0.5, 0.045, M.yellow, 0.14, 2.57, 0.02);
    this.ore = this.cyl('hopperOre', 0.43, 0.04, oreFill(scene), 0.14, 2.5, 0.02, null, { tess: 12 });
    // Schornstein hinten links, gestuft
    bricks(this, 'chimA', 0.62, 0.9, 0.56, -0.42, 2.3, -0.5);
    bricks(this, 'chimB', 0.46, 0.85, 0.42, -0.42, 3.15, -0.5);
    this.tiled('chimRing', 0.68, 0.1, 0.62, 'stonebrick', -0.42, 2.76, -0.5);
    this.tiled('chimCap', 0.6, 0.13, 0.56, 'stonebrick', -0.42, 3.62, -0.5);
    this.box('chimHole', 0.3, 0.02, 0.28, M.dark, -0.42, 3.695, -0.5);
    this.smoke(5, -0.42, 3.8, -0.5, { period: 3, rise: 2.2, size: 0.28 });
    // Gebläse hinten
    this.box('blower', 0.5, 0.62, 0.22, M.yellow, 0.34, 0.72, -0.86);
    const ring = this.cyl('blowRing', 0.24, 0.06, M.anth, 0.34, 0.74, -0.965, null, { tess: 16 });
    ring.rotation.x = Math.PI / 2;
    this.fan = this.node('fan', 0.34, 0.74, -0.99);
    for (let i = 0; i < 3; i++) this.box('blade', 0.38, 0.07, 0.02, M.light, 0, 0, 0, this.fan).rotation.z = (i * Math.PI) / 3;
    this.spin(this.fan, 'z', 12);
    // Bedienfeld und Lampe
    this.box('ctrl', 0.24, 0.34, 0.05, panelMat(scene), 0.76, 1.05, 0.655);
    this.lamp(-0.72, 1.7, 0.42, 0.07, 0.14);
    this.batMount = { x: -0.36, y: 0.72, z: -0.88, w: 0.5, h: 0.5, d: 0.16, side: 'z', sign: -1 };
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    if (!this.ingots) return;
    this.ore.setEnabled(filled(data.slots, (k) => k !== 'coal' && k !== 'akku'));
    const n = Object.entries(data.out || {}).reduce((s, [k, v]) => s + (k.endsWith('_bar') && v > 0 ? v : 0), 0);
    this.ingots.forEach((m, i) => m.setEnabled(n > i));
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    // Glut flackert zwischen dunklem Orange und hellem Gelb
    if (on) {
      const f = 0.8 + Math.sin(this.t * 5.3) * 0.12 + Math.sin(this.t * 12.7) * 0.08;
      this.glow.emissiveColor.set(1.0 * f, (0.5 + Math.sin(this.t * 2.1) * 0.12) * f, 0.12 * f);
    } else this.pulse(this.glow, 0.12);
    this.pulse(this.hot, on ? 0.9 + Math.sin(this.t * 7.7) * 0.1 : 0.05);
    this.embers.forEach((m, i) => (m.scaling.y = on ? 1 + Math.sin(this.t * (4 + i) + i * 2) * 0.5 : 0.4));
    if (this.melt.isEnabled(false) !== on) this.melt.setEnabled(on);
    this.updateSmoke(dt, on);
  }
}

/** Kohlegenerator (2×2): Dampfkessel über gemauerter Feuerung, Schwungrad und Dynamo, Kohlebunker */
class GeneratorView extends View {
  constructor(scene, data, world) {
    super(scene, data, world);
    const M = this.M;
    const metal = blockMat(scene, 'metal');
    this.height = 3.45;
    this.solid = { h: 0.92, y0: 0, y1: 1.75 };
    this.attachY = 1.55;
    this.attachOff = [0.62, 0.5];
    this.tiled('found', 2, 0.25, 2, 'stonebrick', 0, 0.125, 0);
    // Feuerung links, Kessel liegt darüber
    bricks(this, 'fire', 1.0, 0.72, 1.7, -0.42, 0.61, -0.05);
    this.tiled('fireTop', 1.08, 0.1, 1.78, 'stonebrick', -0.42, 1.0, -0.05);
    this.boiler = this.cyl('boiler', 0.42, 1.55, metal, -0.42, 1.36, -0.05, null, { tess: 18 });
    this.boiler.rotation.x = Math.PI / 2;
    for (const z of [-0.6, -0.05, 0.5]) this.cyl('strap', 0.45, 0.08, M.anth, -0.42, 1.36, z, null, { tess: 18 }).rotation.x = Math.PI / 2;
    this.cyl('front', 0.36, 0.06, M.anth, -0.42, 1.36, 0.75, null, { tess: 16 }).rotation.x = Math.PI / 2;
    this.cyl('gauge', 0.13, 0.04, M.light, -0.42, 1.42, 0.79, null, { tess: 14 }).rotation.x = Math.PI / 2;
    this.needle = this.node('needle', -0.42, 1.42, 0.815);
    this.box('needleBar', 0.02, 0.1, 0.01, flatMat(scene, 'needle', PAL.red), 0, 0.04, 0, this.needle);
    // Feuertür mit Glut
    this.glow = this.ownGlow(PAL.ember);
    this.box('doorFrame', 0.62, 0.48, 0.06, M.anth, -0.42, 0.58, 0.82);
    this.box('door', 0.46, 0.32, 0.03, this.glow, -0.42, 0.58, 0.85);
    this.hot = this.ownGlow('#ffe08a');
    this.box('core', 0.34, 0.12, 0.02, this.hot, -0.42, 0.5, 0.86);
    for (const x of [-0.13, 0, 0.13]) this.box('doorBar', 0.05, 0.34, 0.03, M.dark, -0.42 + x, 0.58, 0.87);
    this.box('sideGlow', 0.03, 0.12, 0.7, this.glow, -0.925, 0.5, -0.05);
    // Schornstein
    bricks(this, 'chim', 0.4, 1.3, 0.4, -0.42, 2.35, -0.55);
    this.cyl('chimPipe', 0.14, 0.5, M.steel, -0.42, 3.1, -0.55, null, { tess: 10 });
    this.cyl('chimCap', 0.2, 0.1, M.anth, -0.42, 3.35, -0.55, null, { tess: 10 });
    this.tiled('chimRim', 0.5, 0.1, 0.5, 'stonebrick', -0.42, 2.93, -0.55);
    this.smoke(5, -0.42, 3.5, -0.55, { period: 2.6, rise: 2, size: 0.26, hex: '#5d5f63' });
    // Schwungrad und Dynamo rechts
    this.tiled('dynBase', 0.72, 0.2, 1.0, 'metal_dark', 0.56, 0.35, 0.36);
    const dyn = this.cyl('dynamo', 0.3, 0.55, M.yellow, 0.72, 0.76, 0.36, null, { tess: 16 });
    dyn.rotation.z = Math.PI / 2;
    for (const x of [0.47, 0.96]) this.cyl('dynRim', 0.34, 0.06, M.anth, x, 0.76, 0.36, null, { tess: 16 }).rotation.z = Math.PI / 2;
    this.box('dynBox', 0.34, 0.16, 0.3, M.anth, 0.72, 1.12, 0.36);
    for (const z of [0.28, 0.44]) this.cyl('iso', 0.04, 0.2, M.light, 0.72, 1.28, z, null, { tess: 8 });
    this.wheel = this.node('wheel', 0.27, 0.86, 0.36);
    const w = this.node('w', 0, 0, 0, this.wheel);
    this.torus('ring', 0.44, 0.05, M.dark, 0, 0, 0, w).rotation.z = Math.PI / 2;
    for (let i = 0; i < 4; i++) this.box('spoke', 0.05, 0.86, 0.07, M.yellow, 0, 0, 0, w).rotation.x = (i * Math.PI) / 4;
    this.cyl('axle', 0.07, 0.24, M.light, 0, 0, 0, w, { tess: 10 }).rotation.z = Math.PI / 2;
    this.spin(this.wheel, 'x', 6);
    // Kohlebunker hinten rechts
    this.tiled('bunkFloor', 0.76, 0.1, 0.72, 'planks_dark', 0.56, 0.3, -0.56);
    for (const [bw, bd, x, z] of [[0.8, 0.08, 0.56, -0.9], [0.8, 0.08, 0.56, -0.22], [0.08, 0.72, 0.94, -0.56], [0.08, 0.72, 0.18, -0.56]]) this.tiled('bunk', bw, 0.62, bd, 'planks', x, 0.6, z);
    for (const x of [0.18, 0.94]) for (const z of [-0.9, -0.22]) this.box('bunkPost', 0.1, 0.72, 0.1, M.anth, x, 0.62, z);
    this.coal = this.box('coal', 0.68, 0.06, 0.6, coalFill(scene), 0.56, 0.78, -0.56);
    this.lumps = [[0.4, -0.68, 0.24], [0.66, -0.5, 0.28], [0.5, -0.4, 0.2]].map(([x, z, s]) => {
      const l = this.box('lump', s, s * 0.8, s, coalFill(scene), x, 0.84, z);
      l.rotation.set(0.3, x * 5, 0.2);
      return l;
    });
    this.box('panel', 0.05, 0.26, 0.3, panelMat(scene), 0.985, 0.62, 0.36);
    this.lamp(-0.42, 1.86, 0.4, 0.07, 0.14);
    this.fitHeight();
    this.setData(data);
  }
  setData(data) {
    super.setData(data);
    if (!this.lumps) return;
    const n = data.slots?.coal || 0;
    this.coal.setEnabled(n > 0);
    this.coal.position.y = 0.42 + Math.min(1, n / 50) * 0.42;
    this.lumps.forEach((l, i) => {
      l.setEnabled(n > i * 14);
      l.position.y = this.coal.position.y + 0.07;
    });
  }
  update(dt) {
    super.update(dt);
    const on = this.active;
    this.pulse(this.glow, on ? 0.82 + Math.sin(this.t * 6.1) * 0.1 + Math.sin(this.t * 13) * 0.08 : 0.12);
    this.pulse(this.hot, on ? 0.9 + Math.sin(this.t * 8.3) * 0.1 : 0.05);
    this.needle.rotation.z = on ? -0.9 + Math.sin(this.t * 3.1) * 0.12 : 1.4;
    this.updateSmoke(dt, on);
  }
}

Object.assign(VIEWS, { smelter: SmelterView, generator: GeneratorView });
