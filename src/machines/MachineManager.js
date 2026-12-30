/**
 * Hält die 3D-Ansichten aller Maschinen synchron zum (gespiegelten) Weltzustand.
 * Läuft bei allen Spielern; die Simulation selbst macht nur der Host (ProductionManager).
 */
import { createMachineView } from './Machine.js';
import { MeshBaker } from './MeshBaker.js';
import './WorksModels.js';
import './UtilityModels.js'; // meldet seine Modelle bei Machine.js an
import { MACHINES } from './MachineRegistry.js';
import { powerNetworks, machinePower, cableEdges } from './Power.js';
import { rayAabb } from '../world/VoxelRaycast.js';
import { MeshBuilder, StandardMaterial, Color3, Vector3, DynamicTexture, Mesh } from '../core/babylon.js';

/** Warnsymbole über Maschinen: Emoji auf farbigem Kreis */
const ISSUE_ICONS = {
  power: ['⚡', '#e5533d'],
  battery: ['🔋', '#e5533d'],
  full: ['📦', '#e5533d'],
  fuel: ['🪨', '#f2a33a'],
  input: ['📥', '#f2a33a'],
};

/** Welches Problem hat eine Maschine (oder null)? */
function issueOf(m, p) {
  if (m.status === 'active' && p.speed <= 0 && p.reason) return p.mode === 'battery' ? 'battery' : 'power';
  if (m.status !== 'blocked') return null;
  const r = m.reason || '';
  if (r.startsWith('Speicher voll') || r.startsWith('Kisten voll') || r.startsWith('Ausgabe voll')) return 'full';
  if (/^(Kohle|Uran)-Slot leer/.test(r)) return 'fuel';
  // „Kein Holz …“, „Keine passenden Erze …“, „In den Slots fehlt …“: Es fehlt Material
  if (/^(Keine? |In den Slots)/.test(r)) return 'input';
  return null;
}

/** Kabel-Aufhängepunkt (Höhe über dem Boden) je Maschinenart */
function attachY(m) {
  const d = MACHINES[m.type];
  if (d.kind === 'pole') return 5.95;
  if (d.sun) return 1.2;
  if (d.kind === 'battery') return 1.9;
  if (d.fuelless) return 4.6;
  if (d.kind === 'wallbox') return 1.9;
  if (d.kind === 'generator') return 2.2;
  if (d.kind === 'lamp') return d.light > 30 ? 4.4 : 2.2;
  return Math.min(3.4, 1.8 + d.size * 0.3);
}

/** Zeitpunkt der zuletzt gezeigten Raketenlandung (je Profil auf diesem Rechner) lesen bzw. merken */
let lastLanding = null;
function landed(at) {
  const key = 'deepcore-landung' + location.search;
  try {
    if (at) localStorage.setItem(key, String(at));
    lastLanding = at || (lastLanding ?? (+localStorage.getItem(key) || 0));
  } catch {
    lastLanding = at || lastLanding || 0;
  }
  return lastLanding;
}

/** Dichte × Entfernung, ab der vom Nebel weniger als eine halbe Farbstufe übrig bleibt: exp(-2,5²) = 0,2 % */
const FOG_END = 2.5;
/** Radius je Block Entfernung, unter dem ein Teil keinen halben Bildpunkt mehr füllt */
const TINY = 0.0004;
const gap = (p, a, b) => Math.max(a - p, 0, p - b);

export class MachineManager {
  constructor(scene, getState) {
    this.scene = scene;
    this.getState = getState;
    /** @type {Map<string, MachineView>} */
    this.views = new Map();
    /** Darf die Landung arr jetzt beginnen? (RocketClient: die Crew wartet im All, bis die Landschaft steht) */
    this.mayLand = null;
    /** Bin ich mit dieser Rakete gekommen? */
    this.isCrew = null;
    /** nach einem Planetenwechsel: Modelle über mehrere Bilder verteilt bauen */
    this.filling = false;
  }

  /** Anderer Planet: alle Modelle weg, die neuen entstehen nach und nach */
  reset() {
    this.dispose();
    this._edges = null;
    this.filling = true;
  }

  update(dt) {
    const machines = this.getState().machines,
      t0 = performance.now();
    let open = false;
    for (const [id, v] of this.views) {
      if (!machines.has(id)) {
        this.drop(v);
        this.views.delete(id);
      }
    }
    // ohne Strom stehen Verbraucher still (Animation aus, Warnlampe)
    const nets = powerNetworks(machines);
    for (const [id, m] of machines) {
      let v = this.views.get(id);
      if (!v) {
        if (this.filling && performance.now() - t0 > 5) {
          open = true;
          continue;
        }
        this.views.set(id, (v = createMachineView(this.scene, m, this.getState().world)));
      }
      // gerade mit der Rakete angekommen: Landung zeigen (sie läuft erst los, wenn der Ladebildschirm weg ist).
      // Gemerkt wird auf diesem Rechner, nicht im Weltstand: sonst verpasst sie, wer nach dem Host ankommt.
      const arr = this.getState().meta?.arrival;
      if (arr && arr.id === id) {
        // die Crew darf sich Zeit lassen (Neuladen), Zuschauer sehen nur eine Landung, die gerade ansteht
        const fresh = !v.landing && landed() !== arr.at && Date.now() - (arr.due || arr.at) < (this.isCrew?.(arr) ? 180000 : 15000);
        v.away = fresh && this.mayLand?.(arr) === false; // noch im All: der Landeplatz ist leer
        if (fresh && !v.away) v.landing = { t: 0, arr };
        if (v.landing?.t > 0 && landed() !== arr.at) landed(arr.at);
      }
      const p = machinePower(machines, m, nets);
      // pausiert (niemand spielt aktiv) -> Maschinen stehen sichtbar still
      v.unpowered = p.speed <= 0 || !!this.getState().paused;
      v.setData(m);
      v.update(dt);
      this.updateIssue(v, m, issueOf(m, p), dt);
    }
    if (!open) this.filling = false;
    if (!this.filling) this.updateCables(machines);
  }

  /**
   * Maschinen ausblenden, von denen nichts zu sehen ist: hinter Gestein (von unter Tage aus der ganze Maschinenpark
   * oben) oder so weit weg, dass der Nebel sie ganz verschluckt. Gemessen wird mit allem, was dranhängt: Bohrgestänge
   * reichen weit nach unten, Raketen und Warnsymbole nach oben. Aus der Ferne fallen auch Kleinteile weg, die
   * keinen Bildpunkt mehr füllen.
   * @param {import('../world/ChunkVisibility.js').ChunkVisibility} vis
   * @param {{x: number, y: number, z: number}} cam
   * @param {number} dt
   */
  cull(vis, cam, dt) {
    let may = true; // höchstens eine Maschine je Bild verschmelzen
    const far = FOG_END / Math.max(1e-6, this.scene.fogDensity);
    for (const v of this.views.values()) {
      v.boxT = (v.boxT ?? 0) - dt;
      const fresh = v.boxT <= 0;
      if (fresh) {
        v.boxT = 0.8 + Math.random() * 0.4; // nicht alle im selben Bild
        v.box = v.root.getHierarchyBoundingVectors(true);
      }
      const { min, max } = v.box;
      const d = Math.hypot(gap(cam.x, min.x, max.x), gap(cam.y, min.y, max.y), gap(cam.z, min.z, max.z));
      if (fresh || v.visAt !== vis.version) {
        v.visAt = vis.version;
        v.open = vis.sees(min.x - 1, min.y - 1, min.z - 1, max.x + 1, max.y + 1, max.z + 1);
      }
      const on = !!v.landing || (v.open && d < far);
      if (v.root.isEnabled(false) !== on) v.root.setEnabled(on);
      // nach einem Teleport sofort, sonst zusammen mit der Box
      if (on) {
        v.baker ??= new MeshBaker(this.scene, v.root);
        if (v.baker.update(dt, may && !v.landing)) may = false;
      }
      if (on && (fresh || Math.abs(d - (v.trimAt ?? 0)) > 12)) this.trim(v, d);
    }
  }

  drop(v) {
    v.baker?.dispose();
    v.issueMesh?.dispose();
    v.dispose();
  }

  /** Kleinteile einer Maschine in der Entfernung d weglassen bzw. wieder zeigen */
  trim(v, d) {
    v.trimAt = d;
    const least = d * TINY;
    if (least < 0.02 && !v.trimmed) return; // nah dran: alles zeigen
    v.trimmed = least >= 0.02;
    for (const m of v.root.getChildMeshes()) {
      const show = !v.trimmed || m.getBoundingInfo().boundingSphere.radiusWorld >= least;
      if (m.isVisible !== show) m.isVisible = show;
    }
  }

  /** schwebendes Warnsymbol über der Maschine */
  updateIssue(v, m, issue, dt) {
    if (v._issue !== issue) {
      v._issue = issue;
      v.issueMesh?.dispose();
      v.issueMesh = null;
      if (issue) {
        const plane = MeshBuilder.CreatePlane('issue', { size: 0.8 }, this.scene);
        plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
        plane.material = this.issueMat(issue);
        plane.isPickable = false;
        plane.parent = v.root;
        v.issueMesh = plane;
        v._bob = Math.random() * 6;
      }
    }
    if (v.issueMesh) {
      v._bob += dt * 2.5;
      const top = v.aabb.max[1] - v.root.position.y;
      v.issueMesh.position.set(0, top + 0.8 + Math.sin(v._bob) * 0.12, 0);
    }
  }

  issueMat(issue) {
    this.issueMats = this.issueMats || {};
    if (this.issueMats[issue]) return this.issueMats[issue];
    const [emoji, col] = ISSUE_ICONS[issue];
    const tex = new DynamicTexture('issueTex_' + issue, { width: 128, height: 128 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.font = '72px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 70);
    tex.hasAlpha = true;
    tex.update();
    const mat = new StandardMaterial('issueMat_' + issue, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveColor = new Color3(1, 1, 1);
    mat.disableLighting = true;
    mat.useAlphaFromDiffuseTexture = true;
    mat.backFaceCulling = false;
    this.issueMats[issue] = mat;
    return mat;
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
      const v = this.views.get(m.id);
      const off = v?.attachOffset || [0, 0];
      return new Vector3(m.x + s / 2 + off[0], m.baseY + 1 + (v?.attach ?? attachY(m)), m.z + s / 2 + off[1]);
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

  /** Lampe an: eingeschaltet und mit Strom versorgt */
  isLit(m) {
    const v = this.views.get(m.id);
    return !!v && !m.off && m.status === 'active' && !v.unpowered;
  }

  counts() {
    const c = { active: 0, blocked: 0, done: 0, total: 0 };
    for (const m of this.getState().machines.values()) {
      if (['pole', 'lamp', 'switch'].includes(MACHINES[m.type]?.kind)) continue; // Strommasten und Lampen zählen nicht als Maschinen
      c.total++;
      c[m.status] = (c[m.status] || 0) + 1;
    }
    return c;
  }

  dispose() {
    for (const v of this.views.values()) this.drop(v);
    this.views.clear();
    for (const c of this.cables || []) c.dispose();
    this.cables = [];
    this.cableMat?.dispose();
    this.cableMat = null;
    for (const mt of Object.values(this.issueMats || {})) {
      mt.diffuseTexture?.dispose();
      mt.dispose();
    }
    this.issueMats = {};
  }
}
