/** Kochstelle: flackernde Flammen aus kleinen Quadern, in Siedlungen dazu gekreuzte Scheite und ein Kessel am Dreibein. */
import { Mesh, StandardMaterial, Color3, TransformNode } from '../core/babylon.js';
import { box } from './Coach.js';

const IRON = '#30343c',
  LOG = '#5a3a24',
  CHAR = '#2a1c16';
/** Flammen: x, z, Breite, Höhe, Farbe (0 außen, 1 mitte, 2 Kern) */
const FLAMES = [[0, 0, 0.34, 0.62, 0], [0.17, 0.08, 0.22, 0.44, 0], [-0.16, -0.1, 0.24, 0.48, 0], [0.04, -0.17, 0.2, 0.4, 1], [-0.07, 0.15, 0.2, 0.42, 1], [0.02, 0.02, 0.22, 0.36, 2]];
const COLORS = ['#ff6a1e', '#ffa030', '#ffe27a'];

function hearth(scene) {
  const o = [];
  for (const [a, y] of [[0.4, 0.1], [1.45, 0.2], [2.5, 0.12]]) {
    const l = box(scene, 0.17, 0.17, 1.05, 0, y, 0, LOG);
    l.rotation.y = a;
    o.push(l);
  }
  o.push(box(scene, 0.5, 0.07, 0.5, 0, 0.03, 0, CHAR));
  // Dreibein
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5,
      leg = box(scene, 0.07, 2.05, 0.07, Math.sin(a) * 0.42, 0.98, Math.cos(a) * 0.42, IRON);
    leg.rotation.set(-Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
    o.push(leg);
  }
  o.push(box(scene, 0.04, 0.62, 0.04, 0, 1.62, 0, IRON));
  // Kessel: Bauch, Rand, Suppe
  o.push(box(scene, 0.5, 0.3, 0.5, 0, 1.05, 0, IRON), box(scene, 0.38, 0.08, 0.38, 0, 0.87, 0, '#24272d'));
  for (const s of [-1, 1]) o.push(box(scene, 0.6, 0.08, 0.07, 0, 1.24, s * 0.27, '#444a55'), box(scene, 0.07, 0.08, 0.47, s * 0.27, 1.24, 0, '#444a55'));
  o.push(box(scene, 0.46, 0.03, 0.46, 0, 1.215, 0, '#c07a34'), box(scene, 0.1, 0.05, 0.1, 0.1, 1.23, 0.06, '#7fae4a'), box(scene, 0.09, 0.05, 0.09, -0.11, 1.23, -0.08, '#d8b48a'));
  return Mesh.MergeMeshes(o, true, true);
}

export class Fire {
  /** at: { x, y, z, pot } – pot: mit Scheiten und Kessel; sonst brennt es auf dem Holzblock, der dort liegt */
  constructor(scene, at, mat) {
    this.root = new TransformNode('fire', scene);
    this.root.position.set(at.x, at.y + (at.pot ? 0.12 : 0.98), at.z);
    if (at.pot) {
      this.pot = hearth(scene);
      this.pot.material = mat;
      this.pot.position.set(at.x, at.y, at.z);
      this.pot.isPickable = false;
    }
    this.mats = COLORS.map((c, i) => {
      const m = new StandardMaterial('fire' + i, scene);
      m.emissiveColor = Color3.FromHexString(c);
      m.diffuseColor = m.specularColor = Color3.Black();
      m.disableLighting = true;
      m.alpha = i === 2 ? 1 : 0.86;
      return m;
    });
    this.flames = FLAMES.map(([x, z, w, h, c], i) => {
      const b = box(scene, w, 1, w, x, 0, z, '#ffffff');
      b.useVertexColors = false;
      b.material = this.mats[c];
      b.parent = this.root;
      b.isPickable = false;
      return { b, x, z, h, p: i * 1.7 };
    });
  }
  update(t) {
    for (const f of this.flames) {
      const k = 0.78 + 0.22 * Math.sin(t * 9 + f.p) + 0.12 * Math.sin(t * 23 + f.p * 3),
        h = Math.max(0.12, f.h * k);
      f.b.scaling.set(1.05 - k * 0.2, h, 1.05 - k * 0.2);
      f.b.position.set(f.x + Math.sin(t * 5 + f.p) * 0.025, h / 2, f.z + Math.cos(t * 6 + f.p) * 0.025);
      f.b.rotation.y = f.p + Math.sin(t * 3 + f.p) * 0.2;
    }
  }
  dispose() {
    this.pot?.dispose();
    for (const f of this.flames) f.b.dispose();
    for (const m of this.mats) m.dispose();
    this.root.dispose();
  }
}
