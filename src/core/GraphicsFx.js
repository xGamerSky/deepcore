/**
 * Licht und Bildeffekte je Grafikqualität:
 *  - Hoch: Kantenglättung (FXAA) und Farbabstimmung – kostet kaum etwas.
 *  - Ultra: dazu Sonnen- bzw. Mondschatten (Schattenkarte um den Spieler, auf Texel ausgerichtet,
 *    damit nichts flimmert) und dezentes Leuchten (Bloom).
 *  MSAA im Effekt-Puffer wäre auf hochauflösenden Bildschirmen zu teuer – FXAA kostet fast nichts.
 *  - Niedrig/Mittel: nichts davon – so bleibt es auf schwachen Rechnern flüssig.
 */
import { ShadowGenerator, DefaultRenderingPipeline, Vector3, Matrix } from './babylon.js';

const PRESETS = {
  0: null,
  1: null,
  2: { map: 0, bloom: 0 },
  3: { map: 4096, size: 120, bloom: 0.22, every: 1 },
};

export class GraphicsFx {
  /** @param {import('./SceneManager.js').SceneManager} sm */
  constructor(sm) {
    this.sm = sm;
    this.scene = sm.scene;
    this.level = -1;
    this.shadow = null;
    this.pipeline = null;
    this.casters = [];
    this.tick = 0;
  }

  /** Chunk-Renderer, dessen Meshes Schatten empfangen */
  attach(chunks) {
    this.chunks = chunks;
  }

  setQuality(level) {
    if (level === this.level) return;
    this.level = level;
    const P = PRESETS[level];
    this.shadow?.dispose();
    this.shadow = null;
    this.pipeline?.dispose();
    this.pipeline = null;
    if (P?.map) {
      // Schatten der Sonne (nachts des Mondes)
      const sun = this.sm.sun;
      sun.autoUpdateExtends = false;
      sun.shadowFrustumSize = P.size;
      sun.shadowMinZ = 1;
      sun.shadowMaxZ = 400;
      const sg = new ShadowGenerator(P.map, sun, true);
      sg.usePercentageCloserFiltering = true;
      sg.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
      sg.bias = 0.0006;
      sg.normalBias = 0.015;
      sg.setDarkness(0.35);
      sg.frustumEdgeFalloff = 0.25; // am Rand der Schattenkarte weich ausblenden, außerhalb hell
      sg.getShadowMap().renderList = this.casters;
      this.shadow = sg;
      this.size = P.size;
      this.mapSize = P.map;
      this.every = P.every;
    }
    if (P) {
      // Bildeffekte
      const pl = new DefaultRenderingPipeline('deepFx', true, this.scene, [this.sm.camera]);
      pl.samples = 1;
      pl.fxaaEnabled = true;
      pl.bloomEnabled = P.bloom > 0;
      if (P.bloom > 0) {
        pl.bloomThreshold = 0.92;
        pl.bloomWeight = P.bloom;
        pl.bloomKernel = 48;
        pl.bloomScale = 0.5;
      }
      pl.imageProcessingEnabled = true;
      const ip = pl.imageProcessing;
      ip.contrast = 1.12;
      ip.exposure = 1.04;
      ip.toneMappingEnabled = false;
      ip.vignetteEnabled = true;
      ip.vignetteWeight = 1.2;
      ip.vignetteStretch = 0.4;
      ip.vignetteColor.set(0.02, 0.02, 0.05, 0);
      this.pipeline = pl;
    }
    const shadows = !!P?.map;
    this.sm.sun.shadowEnabled = shadows;
    // Chunks: Schatten empfangen (neue Meshes übernehmen das beim Erzeugen); das eingefrorene
    // Material kurz auftauen, damit es mit bzw. ohne Schatten neu übersetzt wird
    const ch = this.chunks;
    if (ch) {
      ch.receiveShadows = shadows;
      for (const m of ch.solids()) m.receiveShadows = shadows;
      const mat = ch.material;
      mat.unfreeze();
      mat.markDirty(true);
      let n = 3;
      const obs = this.scene.onAfterRenderObservable.add(() => {
        if (--n > 0) return;
        this.scene.onAfterRenderObservable.remove(obs);
        mat.freeze();
      });
    }
  }

  /**
   * Jedes Bild: Schattenkarte um die Kamera ausrichten, Werfer-Liste ab und zu erneuern.
   * @param {Vector3} camPos
   * @param {boolean} surface  Kamera an der Oberfläche (unter Tage: keine Schatten nötig)
   * @param {Iterable<import('@babylonjs/core').Mesh>} meshes  Chunk-Meshes
   */
  update(camPos, surface, meshes) {
    const sg = this.shadow;
    if (!sg) return;
    const map = sg.getShadowMap();
    map.refreshRate = surface ? this.every : 0;
    if (!surface) return;
    if (--this.tick <= 0) {
      this.tick = 15;
      const r = this.size * 0.6;
      const L = this.casters;
      L.length = 0;
      for (const m of meshes) {
        if (!m || m.isDisposed()) continue;
        const c = m.getBoundingInfo().boundingBox.centerWorld;
        if (Math.abs(c.x - camPos.x) < r && Math.abs(c.z - camPos.z) < r && c.y > camPos.y - 60) L.push(m);
      }
    }
    // Lichtposition auf Texel einrasten (sonst „wandern“ die Schattenkanten beim Laufen)
    const sun = this.sm.sun;
    const dir = sun.direction.normalizeToNew();
    const up = Math.abs(dir.y) > 0.99 ? Vector3.Right() : Vector3.Up();
    const view = Matrix.LookAtLH(Vector3.Zero(), dir, up);
    const p = Vector3.TransformCoordinates(camPos, view);
    const texel = this.size / this.mapSize;
    p.x = Math.round(p.x / texel) * texel;
    p.y = Math.round(p.y / texel) * texel;
    const center = Vector3.TransformCoordinates(p, view.invert());
    sun.position.copyFrom(center.subtract(dir.scale(200)));
  }

  dispose() {
    this.shadow?.dispose();
    this.pipeline?.dispose();
    this.shadow = this.pipeline = null;
  }
}
