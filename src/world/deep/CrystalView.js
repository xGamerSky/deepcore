/** Zeichnet die Riesenkristalle der nahen Höhlen: ein Netz je Höhle, eine gemeinsame, gemalte Oberfläche */
import { Mesh, VertexData, StandardMaterial, DynamicTexture, Texture, Color3, FresnelParameters } from '../../core/babylon.js';
import { hash3 } from '../Noise.js';
import { crystalMesh, crystalsAt } from './GiantCrystals.js';

let mat = null;
/** Helle Kanten, Wachstumsstreifen, Schleier und feine Risse im Inneren */
function paint(ctx, N) {
  const r = (n) => hash3(n, 5, 23, 0x77);
  ctx.fillStyle = '#d2d2de';
  ctx.fillRect(0, 0, N, N);
  // Lichtband schräg über die Fläche, wie eine Spiegelung
  const b = ctx.createLinearGradient(0, 0, N, 0);
  b.addColorStop(0.1, '#ffffff00');
  b.addColorStop(0.3, '#ffffff90');
  b.addColorStop(0.44, '#ffffff20');
  b.addColorStop(0.62, '#ffffff00');
  ctx.fillStyle = b;
  ctx.fillRect(0, 0, N, N);
  for (let i = 0; i < 6; i++) {
    ctx.globalAlpha = 0.04 + r(i) * 0.05;
    ctx.fillStyle = i % 3 ? '#ffffff' : '#5c5c7a';
    ctx.fillRect(r(i + 50) * N, 0, 1 + r(i + 100) * 4, N);
  }
  for (let i = 0; i < 34; i++) {
    const x = N * (0.12 + r(i + 150) * 0.76),
      y = r(i + 200) * N,
      w = N * (0.05 + r(i + 250) * 0.18);
    for (const dy of [-N, 0, N]) {
      const g = ctx.createRadialGradient(x, y + dy, 0, x, y + dy, w);
      g.addColorStop(0, i % 3 ? '#ffffff' : '#50506e');
      g.addColorStop(1, i % 3 ? '#ffffff00' : '#50506e00');
      ctx.globalAlpha = 0.1 + r(i + 300) * 0.2;
      ctx.fillStyle = g;
      ctx.fillRect(x - w, y + dy - w, w * 2, w * 2);
    }
  }
  ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < 16; i++) {
    let x = N * (0.05 + r(i + 350) * 0.8),
      y = N * (0.04 + r(i + 400) * 0.9);
    ctx.globalAlpha = 0.25 + r(i + 450) * 0.4;
    ctx.lineWidth = 0.8 + r(i + 500) * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) ctx.lineTo((x += N * (0.02 + r(i * 5 + k + 550) * 0.07)), (y += N * (r(i * 5 + k + 650) - 0.5) * 0.09));
    ctx.stroke();
  }
  // Kanten: heller Saum auf beiden Seiten jeder Fläche
  for (const [x, w] of [[0, 0.05], [1, -0.05]]) {
    const g = ctx.createLinearGradient(x * N, 0, (x + w) * N, 0);
    g.addColorStop(0, '#ffffffff');
    g.addColorStop(0.35, '#ffffffb0');
    g.addColorStop(1, '#ffffff00');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x, x + w) * N, 0, Math.abs(w) * N, N);
  }
  ctx.globalAlpha = 1;
}
function shine(ctx) {
  ctx.fillStyle = '#14101e';
  ctx.fillRect(0, 0, 128, 128);
  for (const [x, y, w, c, a] of [[40, 34, 34, '#ffffff', 0.95], [96, 60, 26, '#cfe0ff', 0.7], [66, 100, 40, '#8a6cff', 0.4], [18, 78, 20, '#ffd9f4', 0.5], [104, 16, 18, '#ffffff', 0.6]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, w);
    g.addColorStop(0, c);
    g.addColorStop(1, c + '00');
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  ctx.globalAlpha = 1;
}
function material(scene) {
  if (mat && mat.getScene() === scene) return mat;
  mat = new StandardMaterial('riesenkristall', scene);
  const N = 512,
    t = new DynamicTexture('riesenkristall', { width: N, height: N }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  paint(t.getContext(), N);
  t.update();
  t.anisotropicFilteringLevel = 8;
  mat.diffuseTexture = t;
  mat.emissiveColor = new Color3(1, 1, 1);
  // zum Rand hin heller, wie Licht, das im Stein gefangen ist
  const f = (mat.emissiveFresnelParameters = new FresnelParameters());
  f.bias = 0.08;
  f.power = 1.7;
  f.leftColor = new Color3(0.95, 0.95, 1);
  f.rightColor = new Color3(0.6, 0.6, 0.66);
  // Spiegelung: ein gemalter Lichtkranz wandert beim Vorbeigehen über die Flächen
  const e = new DynamicTexture('kristallglanz', { width: 128, height: 128 }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  shine(e.getContext());
  e.update();
  e.coordinatesMode = Texture.SPHERICAL_MODE;
  e.level = 0.55;
  mat.reflectionTexture = e;
  mat.specularColor = new Color3(0.9, 0.9, 1);
  mat.specularPower = 110;
  mat.alpha = 0.84;
  mat.needDepthPrePass = true;
  mat.backFaceCulling = false;
  mat.maxSimultaneousLights = 6;
  return mat;
}

export class CrystalView {
  constructor(game) {
    this.game = game;
    /** Höhle (key) -> { site, mesh, n: noch ganze Kristalle, dirty } */
    this.views = new Map();
    this.world = null;
  }
  /** Kristalle, an denen noch nichts fehlt */
  whole(site) {
    const w = this.world,
      gone = (q) => !w.getBlock(q[0] + site.x, q[1] + site.y, q[2] + site.z);
    return site.crystals.filter((c) => !gone(c.foot) && !c.cells.some(gone));
  }
  build(v) {
    const list = this.whole(v.site);
    v.dirty = false;
    v.mesh?.dispose();
    v.mesh = null;
    if (!list.length) return;
    const m = crystalMesh(list),
      mesh = (v.mesh = new Mesh('riesenkristalle', this.game.scene)),
      d = new VertexData();
    Object.assign(d, { positions: m.pos, normals: m.nor, uvs: m.uv, colors: m.col, indices: m.idx });
    d.applyToMesh(mesh);
    mesh.hasVertexAlpha = false;
    mesh.position.set(v.site.x + 0.5, v.site.y + 0.5, v.site.z + 0.5);
    mesh.material = material(this.game.scene);
    mesh.isPickable = false;
  }
  onChange(x, y, z) {
    for (const v of this.views.values()) {
      const hit = crystalsAt(v.site, x, y, z);
      if (!hit.length) continue;
      v.dirty = true;
      if (!this.world.getBlock(x, y, z) && Math.random() < 0.35) this.game.effects.burst(x + 0.5, y + 0.5, z + 0.5, hit[0].tone === 'rose' ? '#ffb8ea' : '#b79bff', 7, 1.4);
    }
  }
  /** near: [{ site, d }] der Höhlen in Sichtweite */
  update(near) {
    const w = this.game.state.world;
    if (w !== this.world) {
      this.dispose();
      this.world = w;
      this.off = w.on('change', (x, y, z) => this.onChange(x, y, z));
    }
    const keep = new Set();
    for (const { site } of near) {
      if (!site.crystals?.length) continue;
      keep.add(site.key);
      if (!this.views.has(site.key)) this.views.set(site.key, { site, mesh: null, dirty: true });
    }
    for (const [k, v] of this.views)
      if (!keep.has(k)) {
        v.mesh?.dispose();
        this.views.delete(k);
      }
  }
  /** jedes Bild: zersprungene Kristalle gleich verschwinden lassen */
  frame() {
    for (const v of this.views.values()) if (v.dirty) this.build(v);
  }
  dispose() {
    this.off?.();
    this.off = null;
    this.world = null;
    for (const v of this.views.values()) v.mesh?.dispose();
    this.views.clear();
  }
}
