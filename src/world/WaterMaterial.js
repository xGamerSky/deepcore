/**
 * Wasser-Shader: sanfte Wellen auf der Oberfläche, bewegte Wellennormalen, Fresnel-Spiegelung
 * (Himmel bzw. echte Umgebung), Sonnenglanz, Farbe nach Wassertiefe und Schaum am Ufer. Ufer und Tiefe
 * stehen in den Vertexfarben (siehe ChunkMesher), die Wellen kommen aus der Rauschtextur.
 *
 * Die echte Spiegelung (Ufer, Bäume, Tiere, Gebäude, Mitspieler, ferne Hügel, Wolken, Sonne) rendert die
 * Szene ein zweites Mal von unten gespiegelt – nur wenn Wasser wirklich zu sehen ist, nur was darin zu sehen sein kann
 * und mit vereinfachtem Material für die Chunks. In den Einstellungen abschaltbar (ohne eigene Wahl: an auf
 * „Hoch“/„Ultra“). Ohne Spiegelung zeigt das Wasser nur die Himmelsfarben.
 */
import { AbstractMesh, ShaderMaterial, Effect, MirrorTexture, Plane } from '../core/babylon.js';
import { bindOrigin } from '../core/LargeWorld.js';
import { noiseTexture } from './NoiseTexture.js';

/** Wasserspiegel der Flüsse und Seen (Oberkante der Blöcke auf y = -1, abzüglich Füllhöhe) */
export const SEA_SURFACE = -1 + 0.885;

const WATER_VS = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 world;
uniform mat4 viewProjection;
uniform vec3 origin;
uniform float time;
uniform float waveAmp;
varying vec3 vW;
varying vec3 vN;
varying vec2 vUV;
varying vec3 vShade; // Helligkeit der Fläche, Ufernähe, Tiefe
varying vec4 vClip;
void main() {
  vec4 w = world * vec4(position, 1.0);
  if (normal.y > 0.5) {
    vec3 p = w.xyz + origin;
    w.y += (sin(p.x * 0.9 + time * 1.3) * 0.5 + sin(p.z * 1.15 - time * 1.05) * 0.35 + sin((p.x + p.z) * 2.1 + time * 2.2) * 0.15) * waveAmp;
  }
  vW = w.xyz + origin;
  vN = normal;
  vUV = uv;
  vShade = color.rgb;
  gl_Position = viewProjection * w;
  vClip = gl_Position;
}`;

const WATER_FS = `
precision highp float;
varying vec3 vW;
varying vec3 vN;
varying vec2 vUV;
varying vec3 vShade;
varying vec4 vClip;
uniform sampler2D waterTex;
uniform sampler2D mirrorTex;
uniform sampler2D noiseTex;
uniform vec2 texScale, texOff;
uniform vec3 camPos, sunDir, sunCol, skyZen, skyHor, ambient, fogColor, lampCol;
uniform float fogDensity, time, alpha, mirrorOn, mirrorY, lampI, lampRange, sunVis, detail;

void main() {
  vec3 base = texture2D(waterTex, vUV * texScale + texOff).rgb * vShade.r;
  vec3 V = normalize(camPos - vW);
  float d = length(camPos - vW);
  bool top = vN.y > 0.5 && V.y > 0.0;
  float waves = (mirrorOn > 0.5 ? 0.24 : 0.36) * clamp(1.4 - d / 90.0, 0.25, 1.0); // in der Ferne ruhiger
  vec3 N = normalize(vN);
  vec2 slow = vec2(0.0); // nur die großen, ruhigen Wellen – verzerren das Spiegelbild, ohne es zu zerkörnen
  if (top) {
    // zwei Lagen kleiner Wellen, die gegeneinander laufen, dazu eine langsame Dünung (alles aus der Rauschtextur)
    vec2 w1 = texture2D(noiseTex, vW.xz * 0.085 + time * vec2(0.021, 0.012)).ba;
    vec2 w2 = detail > 0.5 ? texture2D(noiseTex, vec2(vW.z, -vW.x) * 0.19 + time * vec2(-0.034, 0.027)).ba : vec2(0.0);
    slow = texture2D(noiseTex, vW.xz * 0.021 + time * vec2(0.0055, 0.0035)).ba * 0.55;
    // im flachen Wasser am Ufer laufen die Wellen aus
    vec2 slope = (w1 * 0.75 + vec2(-w2.y, w2.x) * 0.45 + slow * 0.5) * mix(0.55, 1.0, vShade.b);
    N = normalize(vec3(slope.x * waves, 1.0, slope.y * waves));
  }
  // Licht: Himmel + Sonne + Stirnlampe
  vec3 light = ambient + sunCol * max(dot(normalize(vN), sunDir), 0.0) * 0.6;
  if (lampI > 0.0) {
    float a = clamp(1.0 - d / lampRange, 0.0, 1.0);
    light += lampCol * lampI * a * a;
  }
  // Wasserkörper: flach hell-türkis und durchsichtig, zur Tiefe hin dunkles Blaugrün; die Kachel bleibt als leichte Struktur
  float deep = top ? smoothstep(0.0, 1.0, vShade.b) : 0.6;
  vec3 body = mix(vec3(0.16, 0.5, 0.52), vec3(0.05, 0.2, 0.31), deep) * mix(0.85, 1.2, clamp(base.g * 1.2, 0.0, 1.0));
  vec3 col = mix(body, base * 0.8, 0.12) * light;
  float a = top ? alpha * mix(0.68, 1.12, deep) : alpha;
  if (top) {
    float ndv = max(dot(N, V), 0.0);
    float fres = clamp(0.03 + 0.97 * pow(1.0 - ndv, 4.0), 0.0, 0.85);
    vec3 R = reflect(-V, N);
    vec3 refl = mix(skyHor, skyZen, pow(clamp(R.y, 0.0, 1.0), 0.5));
    float glint = 1.0;
    if (mirrorOn > 0.5 && abs(vW.y - mirrorY) < 0.3) {
      vec2 suv = vClip.xy / vClip.w * 0.5 + 0.5;
      // Wellen verschieben das Spiegelbild nur leicht, vor allem in der Höhe (Schlieren wie auf einem stillen See)
      float near = clamp(9.0 / (d + 6.0), 0.05, 1.0);
      vec2 off = slow * vec2(0.022, 0.05) + N.xz * vec2(0.012, 0.03);
      suv = clamp(suv + off * near, 0.002, 0.998);
      vec3 m = texture2D(mirrorTex, suv).rgb;
      // Spiegelanteil nach dem flachen Blickwinkel (ruhig), die Wellen heben und senken ihn nur wenig
      float flatV = clamp(V.y, 0.0, 1.0);
      fres = 0.32 + 0.6 * pow(1.0 - flatV, 2.0);
      fres = clamp(fres + (ndv - flatV) * -0.35, 0.18, 0.92);
      refl = m * vec3(0.9, 0.96, 0.98);
      glint = 0.55;
    }
    col = mix(col, refl, fres);
    // Sonnenglanz auf den Wellen
    float sd = max(dot(R, sunDir), 0.0);
    col += sunCol * (pow(sd, 420.0) * 5.0 + pow(sd, 48.0) * 0.25) * sunVis * glint;
    a = mix(a, 0.98, fres);
    // Schaumsaum: läuft in ruhigem Takt ans Ufer und franst aus
    if (vShade.g > 0.01 && detail > 0.5) {
      float grain = texture2D(noiseTex, vW.xz * 0.11 + slow * 0.03 + time * vec2(0.006, -0.004)).r;
      float edge = vShade.g + (grain - 0.48) * 0.9 + sin(time * 0.9 + (vW.x + vW.z) * 0.35) * 0.05;
      float foam = smoothstep(0.62, 0.86, edge) * 0.72 + smoothstep(0.3, 0.38, edge) * (1.0 - smoothstep(0.38, 0.5, edge)) * 0.3;
      foam *= clamp(1.3 - d / 70.0, 0.0, 1.0);
      col = mix(col, vec3(0.93, 0.98, 1.0) * min(light, vec3(1.0)), foam);
      a = mix(a, 1.0, foam * 0.8);
    }
  }
  float f = clamp(exp(-pow(d * fogDensity, 2.0)), 0.0, 1.0);
  gl_FragColor = vec4(mix(fogColor, col, f), a);
}`;

/** Vereinfachtes Chunk-Material für die Spiegelung: nur über dem Wasserspiegel, ohne Punktlichter */
const MIRROR_VS = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 world;
uniform mat4 viewProjection;
uniform vec3 origin;
uniform vec3 hemiCol, groundCol, sunCol, sunDir;
varying vec3 vW;
varying vec2 vUV;
varying float vShade;
varying vec3 vLight;
void main() {
  vec4 w = world * vec4(position, 1.0);
  // Licht wie bei den echten Blöcken: Himmel/Boden nach Neigung der Fläche, dazu die Sonne
  // (Unterseiten etwas heller als in echt, sonst wären Baumkronen im Wasser nur dunkle Flecken)
  vLight = max(mix(groundCol, hemiCol, normal.y * 0.5 + 0.5), hemiCol * 0.8) + sunCol * max(dot(normal, sunDir), 0.18);
  vW = w.xyz + origin;
  vUV = uv;
  vShade = color.r;
  gl_Position = viewProjection * w;
}`;

const MIRROR_FS = `
precision highp float;
varying vec3 vW;
varying vec2 vUV;
varying float vShade;
uniform sampler2D atlas;
varying vec3 vLight;
uniform vec3 fogColor, camPos;
uniform float fogDensity, mirrorY;
void main() {
  if (vW.y < mirrorY - 0.02) discard;
  vec3 tex = texture2D(atlas, vUV).rgb;
  tex = max(mix(vec3(dot(tex, vec3(0.333))), tex, 1.2), 0.0); // etwas satter: das Wasser nimmt Farbe weg
  vec3 col = clamp(tex * mix(vShade, 1.0, 0.35) * vLight, 0.0, 1.0);
  float d = length(camPos - vW);
  float f = clamp(exp(-pow(d * fogDensity, 2.0)), 0.0, 1.0);
  col = mix(fogColor, col, f);
  gl_FragColor = vec4(col, 1.0);
}`;

export function createWaterMaterial(scene, waterTex) {
  Effect.ShadersStore.deepWaterVertexShader = WATER_VS;
  Effect.ShadersStore.deepWaterFragmentShader = WATER_FS;
  const m = new ShaderMaterial('waterMat', scene, 'deepWater', {
    attributes: ['position', 'normal', 'uv', 'color'],
    uniforms: ['world', 'viewProjection', 'origin', 'time', 'waveAmp', 'texScale', 'texOff', 'camPos', 'sunDir', 'sunCol', 'skyZen', 'skyHor', 'ambient', 'fogColor', 'lampCol', 'fogDensity', 'alpha', 'mirrorOn', 'mirrorY', 'lampI', 'lampRange', 'sunVis', 'detail'],
    samplers: ['waterTex', 'mirrorTex', 'noiseTex'],
    needAlphaBlending: true,
  });
  m.backFaceCulling = false;
  bindOrigin(m, scene);
  m.setTexture('waterTex', waterTex);
  m.setTexture('noiseTex', noiseTexture(scene));
  m.setTexture('mirrorTex', waterTex); // Platzhalter, bis eine Spiegelung aktiv ist
  m.setFloat('alpha', 0.74);
  m.setFloat('mirrorOn', 0);
  m.setFloat('mirrorY', SEA_SURFACE);
  m.setFloat('waveAmp', 0.035);
  m.setFloat('detail', 1);
  return m;
}

/** Gehört nicht ins Spiegelbild (eigene Liste, Wasser selbst, Anzeigen, Wetterteilchen) */
const SKIP = /^(chunk|water|sky$|stars|sunDisc|moonDisc|cloud|far|outline|crack|rain|ambP|particle|waypoint|p$)/;
/** Reichweite: Chunks und Einzelteile (m) */
const CHUNK_RANGE = 128,
  ITEM_RANGE = 80,
  MAX_ITEMS = 220;

/**
 * Echte Spiegelung der Umgebung auf dem Wasserspiegel (Flüsse/Seen auf Meereshöhe).
 */
/** Bilder, die der Spiegel weiterläuft, nachdem das letzte Wasser verdeckt wurde */
const HOLD = 20;

/** Die Grafikkarte prüft bei jedem Zeichnen, ob die Fläche verdeckt ist. Das Wasser selbst wird trotzdem immer gezeichnet. */
function watch(m) {
  if (m.occlusionType === AbstractMesh.OCCLUSION_TYPE_OPTIMISTIC) return;
  m.forceRenderingWhenOccluded = true;
  m.occlusionQueryAlgorithmType = AbstractMesh.OCCLUSION_ALGORITHM_TYPE_CONSERVATIVE;
  m.occlusionType = AbstractMesh.OCCLUSION_TYPE_OPTIMISTIC;
}

/** Rand um den Ausschnitt: so weit verschieben die Wellen das Spiegelbild höchstens (siehe „off“ im Wasser-Shader) */
const RECT_PAD = 0.09;
const FULL = [0, 0, 1, 1];

/**
 * Bereich des Bilds (0–1, von links unten), in dem Wasserflächen liegen.
 * @param {import('../core/babylon.js').AbstractMesh[]} meshes
 * @param {import('../core/babylon.js').Matrix} view  Kamera und Projektion (Weltkoordinaten; die Verschiebung zum Auge kommt erst beim Zeichnen)
 */
export function waterRect(meshes, view) {
  let x0 = 1,
    y0 = 1,
    x1 = 0,
    y1 = 0;
  const M = view.m;
  for (const m of meshes) {
    if (m.isDisposed()) continue;
    for (const c of m.getBoundingInfo().boundingBox.vectorsWorld) {
      const { x, y, z } = c;
      const w = x * M[3] + y * M[7] + z * M[11] + M[15];
      if (w < 0.1) return FULL; // reicht bis hinter das Auge
      const u = ((x * M[0] + y * M[4] + z * M[8] + M[12]) / w) * 0.5 + 0.5,
        v = ((x * M[1] + y * M[5] + z * M[9] + M[13]) / w) * 0.5 + 0.5;
      x0 = Math.min(x0, u);
      x1 = Math.max(x1, u);
      y0 = Math.min(y0, v);
      y1 = Math.max(y1, v);
    }
  }
  if (x1 < x0) return FULL;
  const at = (n) => Math.max(0, Math.min(1, n));
  return [at(x0 - RECT_PAD), at(y0 - RECT_PAD), at(x1 + RECT_PAD), at(y1 + RECT_PAD)];
}

export class WaterReflection {
  constructor(scene, waterMat, atlas, ratio = 0.4) {
    this.scene = scene;
    this.waterMat = waterMat;
    Effect.ShadersStore.deepMirrorVertexShader = MIRROR_VS;
    Effect.ShadersStore.deepMirrorFragmentShader = MIRROR_FS;
    this.chunkMat = new ShaderMaterial('waterMirrorChunks', scene, 'deepMirror', {
      attributes: ['position', 'normal', 'uv', 'color'],
      uniforms: ['world', 'viewProjection', 'origin', 'hemiCol', 'groundCol', 'sunCol', 'sunDir', 'fogColor', 'camPos', 'fogDensity', 'mirrorY'],
      samplers: ['atlas'],
    });
    this.chunkMat.backFaceCulling = false;
    bindOrigin(this.chunkMat, scene);
    this.chunkMat.setTexture('atlas', atlas);
    this.chunkMat.setFloat('mirrorY', SEA_SURFACE);
    const tex = (this.tex = new MirrorTexture('waterMirror', { ratio }, scene, false));
    tex.mirrorPlane = new Plane(0, -1, 0, SEA_SURFACE);
    tex.refreshRate = 1;
    tex.renderList = [];
    // Eigene Liste statt tex.renderList: die überwacht Babylon und markiert beim Leeren und Füllen jedes Mal
    // alle Objekte der Szene als „Licht geändert“ – das kostete pro Bild über 10 ms.
    this.list = [];
    tex.getCustomRenderList = () => this.list;
    // Gebraucht wird das Spiegelbild nur dort, wo Wasser im Bild ist: der Rest wird gar nicht erst gezeichnet
    const engine = scene.getEngine();
    tex.onBeforeRenderObservable.add(
      () => {
        const r = (this.rect = waterRect(this.visible, scene.getTransformMatrix())),
          { width: w, height: h } = tex.getSize();
        engine.enableScissor(Math.floor(r[0] * w), Math.floor(r[1] * h), Math.ceil((r[2] - r[0]) * w), Math.ceil((r[3] - r[1]) * h));
      },
      undefined,
      true, // vor dem Spiegeln der Kamera
    );
    tex.onAfterRenderObservable.add(() => engine.disableScissor());
    /** Wasserflächen, die gerade zu sehen sind */
    this.visible = [];
    /** Himmel und Ferne (immer dabei), Kandidaten der Umgebung, Wasserflächen in der Nähe */
    this.fixed = [];
    this.near = [];
    this.water = [];
    this.active = false;
    this.marked = new WeakSet();
    waterMat.setTexture('mirrorTex', tex);
  }

  /**
   * Kandidaten erneuern (alle paar Bilder): Himmel und Ferne, nahe Chunks, Tiere, Gebäude, Maschinen, Spieler –
   * aber nur, was sich vom Standpunkt aus wirklich in einer Wasserfläche spiegeln kann. Ohne diese Prüfung
   * zeichnet der Spiegel neben großen Maschinenparks hunderte unsichtbare Teile (60 -> 34 FPS).
   */
  refresh(fixed, chunkMeshes, waterMeshes, cam) {
    for (const m of waterMeshes) watch(m);
    this.water = waterMeshes;
    this.fixed = waterMeshes.length ? fixed.filter((m) => m && !m.isDisposed()) : [];
    const N = this.near;
    N.length = 0;
    if (!waterMeshes.length) return;
    const boxes = waterMeshes.map((m) => {
      const b = m.getBoundingInfo().boundingBox;
      return [b.minimumWorld.x, b.minimumWorld.z, b.maximumWorld.x, b.maximumWorld.z];
    });
    const H = Math.max(0.2, cam.y - SEA_SURFACE);
    /** Das Spiegelbild eines Punkts in Höhe h liegt auf der Strecke Auge–Objekt bei H/(H+h): dort muss Wasser sein */
    const mirrored = (c, r) => {
      const t0 = H / (H + Math.max(0, c.y + r - SEA_SURFACE)),
        dx = c.x - cam.x,
        dz = c.z - cam.z,
        pad = r + 3; // Objektgröße und Bewegung bis zur nächsten Prüfung
      for (const [x0, z0, x1, z1] of boxes) {
        let lo = t0,
          hi = 1;
        for (const [o, d, mn, mx] of [[cam.x, dx, x0 - pad, x1 + pad], [cam.z, dz, z0 - pad, z1 + pad]]) {
          if (Math.abs(d) < 1e-4) {
            if (o < mn || o > mx) hi = -1;
            continue;
          }
          const a = (mn - o) / d,
            b = (mx - o) / d;
          lo = Math.max(lo, Math.min(a, b));
          hi = Math.min(hi, Math.max(a, b));
        }
        if (lo <= hi) return true;
      }
      return false;
    };
    for (const m of chunkMeshes) {
      const s = m.getBoundingInfo().boundingSphere,
        c = s.centerWorld;
      if (Math.abs(c.x - cam.x) > CHUNK_RANGE || Math.abs(c.z - cam.z) > CHUNK_RANGE || c.y < -20 || c.y > 70 || !mirrored(c, s.radiusWorld)) continue;
      if (!this.marked.has(m)) {
        this.tex.setMaterialForRendering(m, this.chunkMat);
        this.marked.add(m);
      }
      N.push(m);
    }
    const own = this.scene.activeCamera;
    const items = [];
    for (const m of this.scene.meshes) {
      const at = m.absolutePosition;
      if (Math.abs(at.x - cam.x) > ITEM_RANGE + 12 || Math.abs(at.z - cam.z) > ITEM_RANGE + 12) continue;
      if (!m.material || SKIP.test(m.name)) continue;
      const b = m.getBoundingInfo().boundingSphere,
        c = b.centerWorld,
        d = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z);
      // zu klein im Spiegelbild (nur wenige Bildpunkte), zu weit weg oder unter Wasser
      const size = b.radiusWorld / Math.max(1, d);
      if (size < 0.012 || d > ITEM_RANGE || c.y < -4 || !mirrored(c, b.radiusWorld) || !m.isEnabled()) continue;
      if (own && m.isDescendantOf(own)) continue; // Werkzeug in der eigenen Hand
      items.push([size, m]);
    }
    if (items.length > MAX_ITEMS) {
      items.sort((a, b) => b[0] - a[0]);
      items.length = MAX_ITEMS;
    }
    for (const [, m] of items) N.push(m);
  }

  /**
   * Jedes Bild: nur rendern, wenn Wasser zu sehen ist, und nur, was sich darin spiegeln kann. Ob eine Fläche hinter
   * Hügeln und Bäumen verschwindet, meldet die Grafikkarte (watch); der Spiegel kostet sonst ein Viertel der Bildzeit.
   */
  update(cam) {
    const planes = this.scene.frustumPlanes;
    if (!planes) return this.setActive(this.water.length > 0);
    // Kugel im Blickfeld? (Rand: das Blickfeld stammt vom vorigen Bild)
    const seen = (x, y, z, r) => {
      for (const p of planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.d < -r) return false;
      return true;
    };
    const V = this.visible;
    V.length = 0;
    for (const m of this.water) {
      if (m.isDisposed() || !m.isEnabled()) continue;
      const { boundingSphere: b, boundingBox: q } = m.getBoundingInfo();
      if (!seen(b.centerWorld.x, b.centerWorld.y, b.centerWorld.z, b.radiusWorld + 4)) {
        m.isOccluded = false; // alte Antwort verwerfen: beim Hinsehen gilt es erst einmal als sichtbar
        continue;
      }
      // dicht davor oder darin liegt das Auge in der geprüften Box, dann stimmt die Antwort nicht
      const lo = q.minimumWorld,
        hi = q.maximumWorld;
      const near = cam && cam.x > lo.x - 2 && cam.x < hi.x + 2 && cam.y > lo.y - 2 && cam.y < hi.y + 2 && cam.z > lo.z - 2 && cam.z < hi.z + 2;
      if (near || !m.isOccluded) V.push(m);
    }
    let wet = V.length > 0;
    // kurz nachlaufen lassen, damit der Spiegel an Kanten nicht flackert
    if (wet) this.hold = HOLD;
    else if (this.hold > 0) {
      this.hold--;
      wet = this.water.length > 0;
    }
    // Flug durchs All (RocketFlight): die Welt samt Wasser ist ausgeblendet
    if (!((this.scene.activeCamera?.layerMask ?? 1) & 1)) wet = false;
    this.setActive(wet);
    if (!wet) return;
    const L = this.list;
    L.length = 0;
    for (const m of this.fixed) L.push(m);
    for (const m of this.near) {
      if (m.isDisposed()) continue;
      const b = m.getBoundingInfo().boundingSphere;
      if (seen(b.centerWorld.x, 2 * SEA_SURFACE - b.centerWorld.y, b.centerWorld.z, b.radiusWorld + 4)) L.push(m);
    }
  }

  setActive(on) {
    if (on === this.active) return;
    this.active = on;
    const targets = this.scene.customRenderTargets;
    const i = targets.indexOf(this.tex);
    if (on && i < 0) targets.push(this.tex);
    if (!on && i >= 0) targets.splice(i, 1);
    this.waterMat.setFloat('mirrorOn', on ? 1 : 0);
  }

  setEnv(sm, camPos) {
    const m = this.chunkMat,
      { hemi, sun } = sm,
      fog = this.scene;
    m.setColor3('hemiCol', hemi.diffuse.scale(hemi.intensity));
    m.setColor3('groundCol', hemi.groundColor.scale(hemi.intensity));
    m.setColor3('sunCol', sun.diffuse.scale(sun.isEnabled() ? sun.intensity : 0));
    m.setVector3('sunDir', sun.direction.normalizeToNew().scaleInPlace(-1));
    m.setColor3('fogColor', fog.fogColor);
    m.setFloat('fogDensity', fog.fogDensity);
    m.setVector3('camPos', camPos);
  }

  dispose() {
    this.setActive(false);
    this.tex.dispose();
    this.chunkMat.dispose();
  }
}
