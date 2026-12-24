/**
 * Licht und Bildeffekte je Grafikqualität:
 *  - Hoch: Kantenglättung (FXAA) und Farbabstimmung – kostet kaum etwas.
 *  - Ultra: dazu Sonnen- bzw. Mondschatten (Schattenkarte um den Spieler, auf Texel ausgerichtet,
 *    damit nichts flimmert) und dezentes Leuchten (Bloom).
 *  MSAA im Effekt-Puffer wäre auf hochauflösenden Bildschirmen zu teuer – FXAA kostet fast nichts.
 *  - Niedrig/Mittel: nichts davon – so bleibt es auf schwachen Rechnern flüssig.
 *
 *  Das Leuchten entsteht in einem Viertel der Auflösung und wird erst im letzten Durchgang dazugerechnet – kein
 *  eigener Durchgang in voller Auflösung mehr (früher Babylons Pipeline: drei- bis viermal so teuer, gleiches Bild).
 *
 *  Kantenglättung und Farbabstimmung laufen in EINEM Durchgang mit 8-Bit-Puffer (früher zwei Durchgänge
 *  über HDR-Puffer): gleiches Bild, auf Retina-Bildschirmen rund 15 % mehr FPS und ~45 MB weniger Grafikspeicher.
 */
import { ShadowGenerator, PostProcess, Effect, Texture, Vector3, Matrix, fxaaPixelShader } from './babylon.js';

/**
 * Farbabstimmung: Belichtung, Vignette, Kontrast. Alle Materialien und Shader liefern auf jeder Stufe dieselben
 * sichtbaren Farben (kein applyByPostProcess): Früher erwartete dieser Durchgang lineare Farben – Himmel, Wolken und
 * nicht neu übersetzte Materialien lieferten sie nicht, und Hoch/Ultra sahen heller und flauer aus als Niedrig.
 * Belichtung und Vignette sind lineare Faktoren, daher der Exponent 1/2.2.
 */
const GRADE = { exposure: 1.04, contrast: 1.12, vigWeight: 1.2, vigStretch: 0.4, vigFov: 0.5, vigColor: [0.02, 0.02, 0.05] };

/** Helle Stellen herauslösen (vier weiche Abtastungen decken die 4×4 Bildpunkte eines Zielpunkts ab: kein Flimmern) */
const GLOW_CUT = `
varying vec2 vUV;uniform sampler2D textureSampler;uniform vec2 texel;uniform float threshold;
vec3 cut(vec2 o){vec3 c=min(texture2D(textureSampler,vUV+o*texel).rgb,vec3(4.0));float l=dot(c,vec3(0.2126,0.7152,0.0722));return step(threshold,l)*c;}
void main(){gl_FragColor=vec4((cut(vec2(-1.0,-1.0))+cut(vec2(1.0,-1.0))+cut(vec2(-1.0,1.0))+cut(vec2(1.0,1.0)))*0.25,1.0);}`;

/** Gauß-Unschärfe in eine Richtung: 21 Punkte mit 11 Zugriffen (je zwei Nachbarn teilen sich einen) */
function blurShader(sigma = 4) {
  const w = (i) => Math.exp((-i * i) / (2 * sigma * sigma));
  let sum = w(0);
  for (let i = 1; i <= 10; i++) sum += 2 * w(i);
  let f = `
varying vec2 vUV;uniform sampler2D textureSampler;uniform vec2 dir;
void main(){vec3 c=texture2D(textureSampler,vUV).rgb*${(w(0) / sum).toFixed(5)};
`;
  for (let i = 1; i < 10; i += 2) {
    const both = w(i) + w(i + 1),
      at = (i + w(i + 1) / both).toFixed(4);
    f += `c+=(texture2D(textureSampler,vUV+dir*${at}).rgb+texture2D(textureSampler,vUV-dir*${at}).rgb)*${(both / sum).toFixed(5)};
`;
  }
  return f + 'gl_FragColor=vec4(c,1.0);}';
}

/** Farbpuffer mit Reserve über Weiß bei 4 Byte je Bildpunkt (halb so viel wie der frühere 16-Bit-Puffer) */
const FLOAT11 = { type: 13, format: 4 };
const GLOW_SCALE = 0.25;
const GLOW_THRESHOLD = 0.96; // in sichtbaren Farben (entspricht 0,92 linear)

/** FXAA aus Babylon als Funktion, danach die Farbabstimmung */
function registerShader() {
  if (Effect.ShadersStore.deepPostFragmentShader) return;
  let f = fxaaPixelShader.shader;
  f = f.replace(/#ifdef MALI[\s\S]*?#endif\n?/g, (m) => (m.includes('#else') ? m.replace(/#ifdef MALI[\s\S]*?#else\n/, '').replace(/#endif\n?$/, '') : ''));
  f = f.replace(/#ifndef MALI\n([\s\S]*?)#endif\n?/g, '$1');
  f = f.replace('void main(){', 'vec4 fxaaColor(){');
  f = f.replace('{gl_FragColor=rgbyM;return;}', '{return rgbyM;}');
  f = f.replace(/gl_FragColor=(TEXTUREFUNC\(textureSampler,posM,0\.0\));/, 'return $1;');
  f += `
#ifdef GLOW
uniform sampler2D glowTex;uniform float glow;
#endif
uniform vec2 invScreen;uniform vec4 vig1;uniform vec4 vig2;uniform float exposure;uniform float contrast;
void main(){vec4 c=fxaaColor();vec3 col=max(c.rgb,vec3(0.));
#ifdef GLOW
col+=texture2D(glowTex,gl_FragCoord.xy*invScreen).rgb*glow;
#endif
vec2 xy=gl_FragCoord.xy*invScreen*2.0-1.0;vec3 v1=vec3(xy*vig1.xy+vig1.zw,1.0);float vg=pow(dot(v1,v1),vig2.w);col=clamp(col*pow(mix(vig2.rgb,vec3(1.0),vg)*exposure,vec3(1.0/2.2)),0.0,1.0);
vec3 hi=col*col*(3.0-2.0*col);col=max(mix(col,hi,contrast-1.0),0.0);
gl_FragColor=vec4(col,c.a);}`;
  if (f.includes('gl_FragColor=TEXTUREFUNC') || !f.includes('vec4 fxaaColor()')) return false;
  Effect.ShadersStore.deepPostFragmentShader = f;
  Effect.ShadersStore.deepGlowCutFragmentShader = GLOW_CUT;
  Effect.ShadersStore.deepGlowBlurFragmentShader = blurShader();
  return true;
}

const PRESETS = {
  0: null,
  1: null,
  2: { map: 0, bloom: 0 },
  3: { map: 4096, size: 120, bloom: 0.22 },
};

export class GraphicsFx {
  /** @param {import('./SceneManager.js').SceneManager} sm */
  constructor(sm) {
    this.sm = sm;
    this.scene = sm.scene;
    this.level = -1;
    this.shadow = null;
    /** Durchgänge des Leuchtens (Ultra) */
    this.glow = [];
    this.casters = [];
    /** Standort, Lichtrichtung, Geländestand und Zeit der letzten Schattenkarte */
    this.at = null;
    this.dir = null;
    this.geo = -1;
    this.shotAt = 0;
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
      // volle Stärke: Himmelslicht und Sonne zusammen übersteuern leicht, schwächere Schatten sieht man kaum (0,35 = nur 7 % dunkler)
      sg.setDarkness(0);
      sg.frustumEdgeFalloff = 0.25; // am Rand der Schattenkarte weich ausblenden, außerhalb hell
      sg.getShadowMap().renderList = this.casters;
      this.shadow = sg;
      this.size = P.size;
      this.mapSize = P.map;
      this.at = null;
    }
    this.dropPost();
    if (P) {
      // Bildeffekte: Leuchten (nur Ultra), danach ein gemeinsamer Durchgang für FXAA + Farbe
      if (registerShader() !== false) this.post = this.makePost(P.bloom);
    }
    // Gebraucht werden immer die sichtbaren Farben (siehe GRADE)
    this.scene.imageProcessingConfiguration.applyByPostProcess = false;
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

  dropPost() {
    for (const p of [...this.glow, this.post]) p?.dispose(this.sm.camera);
    this.glow = [];
    this.post = null;
  }

  /** Leuchten: helle Stellen in Viertelauflösung herauslösen und in zwei Durchgängen weichzeichnen */
  makeGlow() {
    const cam = this.sm.camera,
      engine = this.scene.getEngine(),
      { type, format } = FLOAT11;
    const pass = (name, shader, uniforms, size) => {
      const p = new PostProcess(name, shader, uniforms, null, size, cam, Texture.BILINEAR_SAMPLINGMODE, engine, false, null, type, undefined, undefined, false, format);
      p.autoClear = size === 1; // nur der erste Durchgang nimmt die Szene auf
      return p;
    };
    const cut = pass('glowCut', 'deepGlowCut', ['texel', 'threshold'], 1);
    cut.onApply = (fx) => {
      fx.setFloat2('texel', 1 / cut.width, 1 / cut.height);
      fx.setFloat('threshold', GLOW_THRESHOLD);
    };
    const x = pass('glowX', 'deepGlowBlur', ['dir'], GLOW_SCALE);
    x.onApply = (fx) => fx.setFloat2('dir', 1 / x.width, 0);
    const y = pass('glowY', 'deepGlowBlur', ['dir'], GLOW_SCALE);
    y.onApply = (fx) => fx.setFloat2('dir', 0, 1 / y.height);
    return (this.glow = [cut, x, y]);
  }

  /** Gemeinsamer Durchgang: FXAA + Leuchten, Belichtung, Vignette, Kontrast */
  makePost(bloom = 0) {
    const cam = this.sm.camera,
      engine = this.scene.getEngine();
    const [cut] = bloom ? this.makeGlow() : [];
    const pp = new PostProcess('deepPost', 'deepPost', ['texelSize', 'invScreen', 'vig1', 'vig2', 'exposure', 'contrast', 'glow'], ['textureSampler', 'glowTex'], cut ? GLOW_SCALE : 1, cam, Texture.BILINEAR_SAMPLINGMODE, engine, false, cut ? '#define GLOW' : null, cut ? FLOAT11.type : 0, 'fxaa', undefined, false, cut ? FLOAT11.format : 5);
    // Mit Leuchten ist der eigene Eingang das kleine Leuchtbild; die Szene kommt aus dem ersten Durchgang
    if (cut) pp.externalTextureSamplerBinding = true;
    pp.onApply = (fx) => {
      const full = cut || pp;
      if (cut) {
        fx.setTextureFromPostProcess('textureSampler', cut);
        fx.setTextureFromPostProcess('glowTex', pp);
        fx.setFloat('glow', bloom);
      }
      const w = full.width || engine.getRenderWidth(),
        h = full.height || engine.getRenderHeight();
      fx.setFloat2('texelSize', 1 / w, 1 / h);
      const ow = engine.getRenderWidth(),
        oh = engine.getRenderHeight();
      fx.setFloat2('invScreen', 1 / ow, 1 / oh);
      // wie ImageProcessingConfiguration.bind (Vignette, Mischmodus Multiplizieren)
      let sy = Math.tan(GRADE.vigFov * 0.5),
        sx = sy * (ow / oh);
      const gm = Math.sqrt(sx * sy);
      sx += (gm - sx) * GRADE.vigStretch;
      sy += (gm - sy) * GRADE.vigStretch;
      fx.setFloat4('vig1', sx, sy, 0, 0);
      fx.setFloat4('vig2', ...GRADE.vigColor, -2 * GRADE.vigWeight);
      fx.setFloat('exposure', GRADE.exposure);
      fx.setFloat('contrast', GRADE.contrast);
    };
    return pp;
  }

  /**
   * Jedes Bild. Die Werfer sind nur Gelände, deshalb wird die Schattenkarte nicht laufend neu gezeichnet, sondern erst,
   * wenn man weitergeht, sich Blöcke ändern oder die Sonne merklich weiterzieht (auf Ultra spart das rund ein Drittel
   * der Bildzeit). Dazwischen bleiben Lichtposition und -richtung stehen, sonst passten Karte und Schatten nicht zusammen.
   * @param {Vector3} camPos
   * @param {boolean} surface  Kamera an der Oberfläche (unter Tage: keine Schatten nötig)
   * @param {import('../world/ChunkRenderer.js').ChunkRenderer} chunks
   */
  update(camPos, surface, chunks) {
    const sg = this.shadow;
    if (!sg || !surface) return;
    const map = sg.getShadowMap(),
      sun = this.sm.sun,
      now = performance.now();
    const dir = sun.direction.normalizeToNew();
    const at = this.at;
    const moved = !at || Math.abs(at.x - camPos.x) + Math.abs(at.y - camPos.y) + Math.abs(at.z - camPos.z) > 3;
    const turned = !at || Vector3.Dot(this.dir, dir) < 0.999998; // gut 0,1 Grad
    const changed = chunks.geoVersion !== this.geo && now - this.shotAt > 90;
    if (!moved && !turned && !changed) {
      sun.direction.copyFrom(this.dir);
      return;
    }
    this.at = camPos.clone();
    this.dir = dir;
    this.geo = chunks.geoVersion;
    this.shotAt = now;
    const r = this.size * 0.6,
      L = this.casters;
    L.length = 0;
    // Lichtposition auf Texel einrasten (sonst „wandern“ die Schattenkanten beim Laufen)
    const up = Math.abs(dir.y) > 0.99 ? Vector3.Right() : Vector3.Up();
    const view = Matrix.LookAtLH(Vector3.Zero(), dir, up);
    const p = Vector3.TransformCoordinates(camPos, view);
    const texel = this.size / this.mapSize;
    p.x = Math.round(p.x / texel) * texel;
    p.y = Math.round(p.y / texel) * texel;
    // nur Gelände, das in die Schattenkarte fällt (vom Licht aus gesehen) und nicht tief unter der Oberfläche liegt
    const edge = this.size / 2 + 2,
      q = new Vector3();
    for (const m of chunks.casters()) {
      if (!m || m.isDisposed()) continue;
      const b = m.getBoundingInfo().boundingSphere,
        c = b.centerWorld;
      if (Math.abs(c.x - camPos.x) >= r || Math.abs(c.z - camPos.z) >= r || c.y <= camPos.y - 60) continue;
      Vector3.TransformCoordinatesToRef(c, view, q);
      if (Math.abs(q.x - p.x) < edge + b.radiusWorld && Math.abs(q.y - p.y) < edge + b.radiusWorld) L.push(m);
    }
    const center = Vector3.TransformCoordinates(p, view.clone().invert());
    sun.direction.copyFrom(dir);
    sun.position.copyFrom(center.subtract(dir.scale(200)));
    map.refreshRate = 0; // genau einmal zeichnen (das Setzen löst es aus)
  }

  dispose() {
    this.shadow?.dispose();
    this.dropPost();
    this.shadow = null;
  }
}
