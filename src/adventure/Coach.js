/** Gespann der Kutscher: Kutsche mit zwei Pferden aus Quadern (ein Netz mit Eckfarben), Köpfe und Schweife bewegen sich leicht. */
import { MeshBuilder, Mesh, Color3, TransformNode } from '../core/babylon.js';

/** halbe Länge und Breite des Gespanns (m), dazu die Mitte vor bzw. hinter dem Ursprung */
export const COACH_SIZE = { len: 3.1, wide: 1.15, mid: 0.2 };

export const box = (scene, w, h, d, x, y, z, hex, rx = 0, rz = 0) => {
  const b = MeshBuilder.CreateBox('coach', { width: w, height: h, depth: d }, scene),
    c = Color3.FromHexString(hex),
    n = b.getTotalVertices();
  // Unterseiten und Flanken etwas dunkler, damit die Form auch ohne Textur lesbar bleibt
  const nor = b.getVerticesData('normal'),
    col = [];
  for (let i = 0; i < n; i++) {
    const k = nor[i * 3 + 1] > 0.5 ? 1.08 : nor[i * 3 + 1] < -0.5 ? 0.6 : Math.abs(nor[i * 3]) > 0.5 ? 0.92 : 0.82;
    col.push(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k), 1);
  }
  b.setVerticesData('color', col);
  b.position.set(x, y, z);
  b.rotation.set(rx, 0, rz);
  return b;
};
const WOOD = '#7a2f24',
  DARK = '#3a231a',
  GOLD = '#d9a441',
  IRON = '#3c4048',
  SPOKE = '#a8763c';

/** Rad in der Ebene x = fest: Felge aus acht Stücken, Speichen, Nabe */
function wheel(scene, out, x, z, r) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    out.push(box(scene, 0.13, 0.13, r * 0.86, x, r + Math.cos(a) * r * 0.93, z + Math.sin(a) * r * 0.93, IRON, a));
    if (i < 4) out.push(box(scene, 0.07, r * 1.8, 0.07, x, r, z, SPOKE, a));
  }
  out.push(box(scene, 0.22, 0.2, 0.2, x, r, z, GOLD));
}

function carriage(scene) {
  const o = [];
  const b = (...a) => o.push(box(scene, ...a));
  // Kasten: unten schmaler, Fensterband, gewölbtes Dach
  b(1.3, 0.35, 1.75, 0, 0.98, -1.55, DARK);
  b(1.56, 0.62, 2.05, 0, 1.42, -1.55, WOOD);
  b(1.6, 0.09, 2.1, 0, 1.76, -1.55, GOLD);
  for (const x of [-0.72, 0.72]) for (const z of [-2.52, -1.55, -0.58]) b(0.13, 0.72, 0.14, x, 2.12, z, WOOD);
  b(1.32, 0.68, 1.8, 0, 2.12, -1.55, '#26303c');
  for (const x of [-0.69, 0.69]) for (const z of [-2.04, -1.06]) {
    b(0.05, 0.5, 0.7, x, 2.12, z, '#f2d48a');
    b(0.07, 0.3, 0.16, x, 2.24, z - 0.27, '#a8322c');
    b(0.07, 0.3, 0.16, x, 2.24, z + 0.27, '#a8322c');
  }
  b(1.72, 0.13, 2.24, 0, 2.53, -1.55, DARK);
  b(1.4, 0.12, 1.94, 0, 2.65, -1.55, WOOD);
  // Gepäck auf dem Dach
  b(0.72, 0.36, 0.6, -0.2, 2.88, -2.05, '#8a5a30');
  b(0.75, 0.07, 0.12, -0.2, 2.9, -2.05, GOLD);
  b(0.5, 0.26, 0.76, 0.3, 2.84, -1.25, '#5b6b3c');
  // Tür mit Griff und Trittbrett
  for (const x of [-0.8, 0.8]) {
    b(0.03, 0.58, 0.74, x, 1.41, -1.55, '#93402f');
    b(0.06, 0.07, 0.12, x, 1.5, -1.3, GOLD);
    b(0.3, 0.06, 0.5, x * 1.06, 0.72, -1.55, IRON);
  }
  // Kutschbock
  b(1.3, 0.12, 0.62, 0, 1.36, -0.14, DARK);
  b(1.2, 0.14, 0.5, 0, 1.49, -0.18, '#a8322c');
  b(1.3, 0.55, 0.08, 0, 1.05, 0.28, WOOD, -0.35);
  // Laternen
  for (const x of [-0.86, 0.86]) {
    b(0.2, 0.3, 0.2, x, 1.98, -0.42, '#ffd880');
    b(0.24, 0.07, 0.24, x, 2.16, -0.42, IRON);
    b(0.24, 0.05, 0.24, x, 1.81, -0.42, IRON);
  }
  // Fahrwerk und Deichsel
  b(1.7, 0.1, 0.1, 0, 0.55, -2.35, IRON);
  b(1.6, 0.1, 0.1, 0, 0.42, -0.3, IRON);
  b(0.14, 0.14, 2.7, 0, 0.72, -1.4, DARK);
  b(0.1, 0.1, 2.9, 0, 0.86, 1.4, SPOKE);
  for (const x of [-0.85, 0.85]) {
    wheel(scene, o, x, -2.35, 0.55);
    wheel(scene, o, x, -0.3, 0.42);
  }
  return o;
}

/** Pferd, Blick nach +z; Kopf und Schweif sind eigene Netze */
function horse(scene, x, coat, mane) {
  const o = [],
    b = (w, h, d, X, y, z, hex, rx) => o.push(box(scene, w, h, d, x + X, y, z, hex, rx));
  b(0.56, 0.6, 1.35, 0, 1.12, 2.05, coat);
  b(0.5, 0.5, 0.34, 0, 1.16, 2.78, coat);
  for (const X of [-0.18, 0.18]) for (const z of [1.52, 2.62]) {
    b(0.17, 0.5, 0.2, X, 0.66, z, coat);
    b(0.14, 0.36, 0.15, X, 0.3, z, mane === '#e8dcc4' ? mane : '#2a1d16');
    b(0.18, 0.13, 0.2, X, 0.065, z + 0.01, '#1c1512');
  }
  // Geschirr
  b(0.62, 0.66, 0.13, 0, 1.13, 2.55, '#4a2a1a');
  b(0.6, 0.08, 1.3, 0, 1.06, 1.95, '#4a2a1a');
  b(0.1, 0.12, 0.1, 0, 1.5, 2.55, GOLD);
  const head = [];
  const h = (w, H, d, X, y, z, hex, rx) => head.push(box(scene, w, H, d, X, y, z, hex, rx));
  h(0.3, 0.78, 0.4, 0, 0.25, 0.12, coat, 0.5);
  h(0.11, 0.82, 0.16, 0, 0.34, -0.09, mane, 0.5);
  h(0.29, 0.32, 0.42, 0, 0.62, 0.42, coat, 0.2);
  h(0.24, 0.25, 0.34, 0, 0.52, 0.74, coat, 0.2);
  h(0.25, 0.15, 0.13, 0, 0.47, 0.9, '#4b3a34', 0.2);
  for (const X of [-0.1, 0.1]) h(0.08, 0.17, 0.07, X, 0.85, 0.32, coat);
  for (const X of [-0.15, 0.15]) h(0.03, 0.08, 0.08, X, 0.68, 0.5, '#120d0a');
  h(0.14, 0.12, 0.2, 0, 0.8, 0.42, mane, 0.2);
  h(0.31, 0.05, 0.05, 0, 0.55, 0.62, '#4a2a1a');
  const tail = [box(scene, 0.16, 0.72, 0.16, 0, -0.32, -0.06, mane, 0.14)];
  return { body: o, head, tail, x };
}
const join = (l, mat) => {
  const m = Mesh.MergeMeshes(l, true, true);
  m.material = mat;
  m.isPickable = false;
  return m;
};

export class Coach {
  /** mat: Material für Netze mit Eckfarben */
  constructor(scene, at, mat) {
    this.at = at;
    this.root = new TransformNode('coach', scene);
    const team = [horse(scene, -0.42, '#7a4a2a', '#241712'), horse(scene, 0.42, '#c9b79c', '#e8dcc4')];
    this.meshes = [join([...carriage(scene), ...team.flatMap((h) => h.body)], mat)];
    this.moving = [];
    for (const h of team) {
      const head = join(h.head, mat),
        tail = join(h.tail, mat);
      head.position.set(h.x, 1.3, 2.86);
      tail.position.set(h.x, 1.34, 1.36);
      this.moving.push([head, tail]);
      this.meshes.push(head, tail);
    }
    for (const m of this.meshes) m.parent = this.root;
    this.root.position.set(at.x, at.y, at.z);
    this.root.rotation.y = at.yaw;
  }
  update(t) {
    this.moving.forEach(([head, tail], i) => {
      const s = t + i * 2.7;
      // ab und zu nicken, sonst ruhig atmen
      head.rotation.x = Math.sin(s * 0.9) * 0.05 + Math.max(0, Math.sin(s * 0.37) - 0.75) * 1.5;
      head.rotation.y = Math.sin(s * 0.5) * 0.1;
      tail.rotation.z = Math.sin(s * 1.7) * 0.16;
    });
  }
  /** Schiebt jemanden aus dem Gespann heraus: neue Stelle [x, z] oder null */
  push(x, y, z, r = 0.3) {
    const { at } = this;
    if (y > at.y + 2.6 || y < at.y - 1.7) return null;
    const s = Math.sin(at.yaw),
      c = Math.cos(at.yaw),
      dx = x - at.x,
      dz = z - at.z,
      f = dx * s + dz * c - COACH_SIZE.mid,
      q = dx * c - dz * s,
      F = COACH_SIZE.len + r - Math.abs(f),
      Q = COACH_SIZE.wide + r - Math.abs(q);
    if (F <= 0 || Q <= 0) return null;
    const mf = F < Q ? F * Math.sign(f || 1) : 0,
      mq = F < Q ? 0 : Q * Math.sign(q || 1);
    return [x + mf * s + mq * c, z + mf * c - mq * s];
  }
  dispose() {
    for (const m of this.meshes) m.dispose();
    this.root.dispose();
  }
}
