/**
 * Maschinen bestehen aus Dutzenden Einzelteilen (Platten, Balken, Nieten), und jedes kostet einen eigenen
 * Zeichenauftrag. Hier werden die ruhenden Teile einer Maschine je Material zu einem Mesh verschmolzen.
 *
 * Welche Teile ruhen, muss niemand angeben: Jede Maschine wird beobachtet. Bewegt sich ein Teil, wechselt es Material
 * oder wird es ausgeblendet, stehen noch im selben Bild wieder die Einzelteile da. Was sich mehrmals ändert (Rotor,
 * Bohrkopf, Blinklicht), bleibt danach für immer einzeln, der Rest wird nach kurzer Ruhe wieder verschmolzen.
 */
import { Mesh, Vector3, VertexData } from '../core/babylon.js';

/** Sekunden ohne Änderung bis zum Verschmelzen */
const CALM = 1.5;
/** so viele Änderungen machen ein Teil dauerhaft beweglich */
const RESTLESS = 3;

/** Alles, was das Aussehen eines Knotens bestimmt (die Geometrie selbst ändern Maschinen nie) */
function note(n, out) {
  const p = n.position,
    r = n.rotation,
    s = n.scaling;
  out.px = p.x;
  out.py = p.y;
  out.pz = p.z;
  out.rx = r.x;
  out.ry = r.y;
  out.rz = r.z;
  out.sx = s.x;
  out.sy = s.y;
  out.sz = s.z;
  out.on = n.isEnabled(false);
  out.mat = n.material;
  out.vis = n.visibility;
  out.layer = n.layerMask;
  out.parent = n.parent;
  return out;
}
function same(n, o) {
  const p = n.position,
    r = n.rotation,
    s = n.scaling;
  return (
    p.x === o.px && p.y === o.py && p.z === o.pz && r.x === o.rx && r.y === o.ry && r.z === o.rz && s.x === o.sx && s.y === o.sy && s.z === o.sz &&
    n.isEnabled(false) === o.on && n.material === o.mat && n.visibility === o.vis && n.layerMask === o.layer && n.parent === o.parent && !n.isDisposed()
  );
}

/** Geometrie verschieben; Normalen über die inverse Matrix, sonst stimmt das Licht auf gestreckten Teilen nicht */
function moveTo(vd, matrix) {
  const n = vd.normals && Float32Array.from(vd.normals);
  vd.transform(matrix);
  if (!n) return vd;
  const t = matrix.clone().invert().transpose(),
    v = new Vector3();
  for (let i = 0; i < n.length; i += 3) {
    Vector3.TransformNormalFromFloatsToRef(n[i], n[i + 1], n[i + 2], t, v);
    v.normalize();
    vd.normals[i] = v.x;
    vd.normals[i + 1] = v.y;
    vd.normals[i + 2] = v.z;
  }
  return vd;
}

export class MeshBaker {
  /** @param {import('../core/babylon.js').TransformNode} root  Wurzel der Maschine (sie selbst darf sich bewegen) */
  constructor(scene, root) {
    this.scene = scene;
    this.root = root;
    /** Änderungen je Knoten */
    this.moves = new Map();
    /** beobachtete Knoten: [Knoten, letzter Stand] */
    this.seen = [];
    this.baked = [];
    this.parts = [];
    this.calm = 0;
    this.watch();
  }

  /** Beweglich ist auch alles, was an einem beweglichen Teil hängt */
  restless(n) {
    for (; n && n !== this.root; n = n.parent) if ((this.moves.get(n) || 0) >= RESTLESS) return true;
    return false;
  }

  /** Alle noch ruhigen Knoten unter der Wurzel neu erfassen */
  watch() {
    this.seen = [];
    const visit = (n) => {
      for (const c of n.getChildren()) {
        if ((this.moves.get(c) || 0) >= RESTLESS || c.billboardMode || c.rotationQuaternion) continue;
        this.seen.push([c, note(c, {})]);
        visit(c);
      }
    };
    visit(this.root);
  }

  /**
   * Jedes Bild, solange die Maschine zu sehen ist (nach ihrer eigenen Animation).
   * @param {boolean} may  darf in diesem Bild verschmolzen werden? (höchstens eine Maschine je Bild)
   * @returns {boolean} true = gerade verschmolzen
   */
  update(dt, may) {
    let moved = false;
    for (const e of this.seen) {
      if (same(e[0], e[1])) continue;
      moved = true;
      this.moves.set(e[0], (this.moves.get(e[0]) || 0) + 1);
      note(e[0], e[1]);
    }
    if (moved) {
      this.release();
      this.watch();
      this.calm = 0;
      return false;
    }
    if (this.baked.length) return false;
    this.calm += dt;
    if (this.calm < CALM || !may) return false;
    this.bake();
    this.calm = -1e9; // erst nach der nächsten Änderung wieder
    return true;
  }

  /** Eignet sich ein Teil zum Verschmelzen? */
  fits(m) {
    if (!(m instanceof Mesh) || !m.material || !m.getTotalVertices() || m.hasThinInstances || m.instances?.length || m.skeleton) return false;
    if (!m.isEnabled(false) || m.visibility !== 1 || m.subMeshes?.length !== 1 || m.material.needAlphaBlendingForMesh(m)) return false;
    for (let n = m.parent; n && n !== this.root; n = n.parent) if (!n.isEnabled(false)) return false;
    return true;
  }

  bake() {
    this.watch();
    const groups = new Map();
    for (const [m] of this.seen) {
      if (!this.fits(m)) continue;
      const kinds = m.getVerticesDataKinds().sort().join();
      const key = [m.material.uniqueId, m.layerMask, m.renderingGroupId, m.receiveShadows, m.sideOrientation, kinds].join('|');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    }
    const inv = this.root.computeWorldMatrix(true).clone().invert();
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const all = list.map((m) => moveTo(VertexData.ExtractFromMesh(m, true, true), m.computeWorldMatrix(true).multiply(inv)));
      const vd = all.length > 1 ? all[0].merge(all.slice(1), true) : all[0];
      const [a] = list;
      const out = new Mesh('machineBaked', this.scene);
      vd.applyToMesh(out);
      out.material = a.material;
      out.parent = this.root;
      out.isPickable = false;
      out.layerMask = a.layerMask;
      out.renderingGroupId = a.renderingGroupId;
      out.receiveShadows = a.receiveShadows;
      out.sideOrientation = a.sideOrientation;
      this.baked.push(out);
      this.parts.push(...list);
    }
    // Die Einzelteile bleiben erhalten (die Maschine steuert sie weiter), stehen aber nicht mehr in der Objektliste
    const gone = new Set(this.parts);
    if (gone.size) this.scene.meshes = this.scene.meshes.filter((m) => !gone.has(m));
  }

  /** Einzelteile wieder zeigen */
  release() {
    if (!this.baked.length) return;
    for (const m of this.baked) m.dispose();
    for (const m of this.parts)
      if (!m.isDisposed()) {
        this.scene.meshes.push(m);
        m._resyncLightSources();
      }
    this.baked = [];
    this.parts = [];
  }

  /** Vor dem Entsorgen der Maschine: danach findet Babylon alle Teile wieder in der Szene */
  dispose() {
    this.release();
    this.seen = [];
  }
}
