/**
 * Wasser-Shader: sanfte Wellen auf der Oberfläche, bewegte Wellennormalen, Fresnel-Spiegelung
 * (Himmel bzw. echte Umgebung) und Sonnenglanz.
 *
 * Die echte Spiegelung (Ufer, Bäume, Wolken, Sonne) rendert die Szene ein zweites Mal von unten
 * gespiegelt – nur auf „Hoch“/„Ultra“, nur in Wassernähe an der Oberfläche und mit vereinfachtem
 * Material für die Chunks. Sonst spiegelt das Wasser die Himmelsfarben.
 */
import { ShaderMaterial, Effect, MirrorTexture, Plane } from '../core/babylon.js';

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
uniform float time;
uniform float waveAmp;
varying vec3 vW;
varying vec3 vN;
varying vec2 vUV;
varying float vShade;
varying vec4 vClip;
void main() {
  vec4 w = world * vec4(position, 1.0);
  if (normal.y > 0.5) {
    w.y += (sin(w.x * 0.9 + time * 1.3) * 0.5 + sin(w.z * 1.15 - time * 1.05) * 0.35 + sin((w.x + w.z) * 2.1 + time * 2.2) * 0.15) * waveAmp;
  }
  vW = w.xyz;
  vN = normal;
  vUV = uv;
  vShade = color.r;
  gl_Position = viewProjection * w;
  vClip = gl_Position;
}`;

const WATER_FS = `
precision highp float;
varying vec3 vW;
varying vec3 vN;
varying vec2 vUV;
varying float vShade;
varying vec4 vClip;
uniform sampler2D waterTex;
uniform sampler2D mirrorTex;
uniform vec2 texScale, texOff;
uniform vec3 camPos, sunDir, sunCol, skyZen, skyHor, ambient, fogColor, lampCol;
uniform float fogDensity, time, alpha, mirrorOn, mirrorY, lampI, lampRange, sunVis, detail, linOut;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float height(vec2 p) {
  float h = noise(p * 0.9 + time * vec2(0.32, 0.18)) * 0.55;
  h += noise(p * 2.3 - time * vec2(0.22, 0.41)) * 0.3;
  if (detail > 0.5) h += noise(p * 5.7 + time * vec2(0.5, -0.3)) * 0.15;
  return h;
}

void main() {
  vec3 base = texture2D(waterTex, vUV * texScale + texOff).rgb * vShade;
  vec3 V = normalize(camPos - vW);
  float d = length(camPos - vW);
  bool top = vN.y > 0.5 && V.y > 0.0;
  vec3 N = normalize(vN);
  vec2 slow = vec2(0.0); // nur die großen, ruhigen Wellen – verzerren das Spiegelbild, ohne es zu zerkörnen
  if (top) {
    float e = 0.12;
    float h0 = height(vW.xz);
    float s = 0.32 * clamp(1.4 - d / 70.0, 0.15, 1.0); // in der Ferne ruhiger (kein Flimmern)
    N = normalize(vec3((h0 - height(vW.xz + vec2(e, 0.0))) / e * s, 1.0, (h0 - height(vW.xz + vec2(0.0, e))) / e * s));
    vec2 q = vW.xz * 0.45 + time * vec2(0.16, 0.09);
    float l0 = noise(q);
    slow = vec2(l0 - noise(q + vec2(0.35, 0.0)), l0 - noise(q + vec2(0.0, 0.35)));
  }
  // Licht: Himmel + Sonne + Stirnlampe
  vec3 light = ambient + sunCol * max(dot(normalize(vN), sunDir), 0.0) * 0.6;
  if (lampI > 0.0) {
    float a = clamp(1.0 - d / lampRange, 0.0, 1.0);
    light += lampCol * lampI * a * a;
  }
  // Wasserkörper: tiefes Blaugrün statt der hellen Kachel, die Kachel bleibt als leichte Struktur
  vec3 body = mix(vec3(0.07, 0.24, 0.33), vec3(0.12, 0.42, 0.5), clamp(base.g * 1.2, 0.0, 1.0));
  vec3 col = mix(body, base * 0.8, 0.12) * light;
  float a = alpha;
  if (top) {
    float ndv = max(dot(N, V), 0.0);
    float fres = 0.03 + 0.97 * pow(1.0 - ndv, 4.0);
    fres = clamp(fres, 0.0, 0.85);
    vec3 R = reflect(-V, N);
    vec3 refl = mix(skyHor, skyZen, pow(clamp(R.y, 0.0, 1.0), 0.5));
    if (mirrorOn > 0.5 && abs(vW.y - mirrorY) < 0.3) {
      vec2 suv = vClip.xy / vClip.w * 0.5 + 0.5;
      // nur sanft verzerren (Wellen), sonst zerfällt das Spiegelbild in Körner; zur Ferne hin noch weniger
      suv += slow * 0.03 * clamp(1.2 - d / 60.0, 0.2, 1.0);
      vec3 m = texture2D(mirrorTex, suv).rgb;
      refl = mix(refl, m, 0.88);
    }
    col = mix(col, refl, fres);
    // Sonnenglanz auf den Wellen
    float sd = max(dot(R, sunDir), 0.0);
    col += sunCol * (pow(sd, 420.0) * 5.0 + pow(sd, 48.0) * 0.25) * sunVis;
    a = mix(alpha, 0.97, fres);
  }
  float f = clamp(exp(-pow(d * fogDensity, 2.0)), 0.0, 1.0);
  col = mix(fogColor, col, f);
  // Mit Bildeffekten (Hoch/Ultra) erwartet die Nachbearbeitung lineare Farben wie von den Babylon-Materialien
  if (linOut > 0.5) col = pow(max(col, vec3(0.0)), vec3(2.2));
  gl_FragColor = vec4(col, a);
}`;

/** Vereinfachtes Chunk-Material für die Spiegelung: nur über dem Wasserspiegel, ohne Punktlichter */
const MIRROR_VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vW;
varying vec2 vUV;
varying float vShade;
void main() {
  vec4 w = world * vec4(position, 1.0);
  vW = w.xyz;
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
uniform vec3 ambient, fogColor, camPos;
uniform float fogDensity, mirrorY;
void main() {
  if (vW.y < mirrorY - 0.02) discard;
  vec3 col = texture2D(atlas, vUV).rgb * vShade * ambient;
  float d = length(camPos - vW);
  float f = clamp(exp(-pow(d * fogDensity, 2.0)), 0.0, 1.0);
  gl_FragColor = vec4(mix(fogColor, col, f), 1.0);
}`;

export function createWaterMaterial(scene, waterTex) {
  Effect.ShadersStore.deepWaterVertexShader = WATER_VS;
  Effect.ShadersStore.deepWaterFragmentShader = WATER_FS;
  const m = new ShaderMaterial('waterMat', scene, 'deepWater', {
    attributes: ['position', 'normal', 'uv', 'color'],
    uniforms: ['world', 'viewProjection', 'time', 'waveAmp', 'texScale', 'texOff', 'camPos', 'sunDir', 'sunCol', 'skyZen', 'skyHor', 'ambient', 'fogColor', 'lampCol', 'fogDensity', 'alpha', 'mirrorOn', 'mirrorY', 'lampI', 'lampRange', 'sunVis', 'detail', 'linOut'],
    samplers: ['waterTex', 'mirrorTex'],
    needAlphaBlending: true,
  });
  m.backFaceCulling = false;
  m.setTexture('waterTex', waterTex);
  m.setTexture('mirrorTex', waterTex); // Platzhalter, bis eine Spiegelung aktiv ist
  m.setFloat('alpha', 0.74);
  m.setFloat('mirrorOn', 0);
  m.setFloat('mirrorY', SEA_SURFACE);
  m.setFloat('waveAmp', 0.035);
  m.setFloat('detail', 1);
  m.setFloat('linOut', 0);
  return m;
}

/**
 * Echte Spiegelung der Umgebung auf dem Wasserspiegel (Flüsse/Seen auf Meereshöhe).
 */
export class WaterReflection {
  constructor(scene, waterMat, atlas, ratio = 0.4) {
    this.scene = scene;
    this.waterMat = waterMat;
    Effect.ShadersStore.deepMirrorVertexShader = MIRROR_VS;
    Effect.ShadersStore.deepMirrorFragmentShader = MIRROR_FS;
    this.chunkMat = new ShaderMaterial('waterMirrorChunks', scene, 'deepMirror', {
      attributes: ['position', 'uv', 'color'],
      uniforms: ['world', 'viewProjection', 'ambient', 'fogColor', 'camPos', 'fogDensity', 'mirrorY'],
      samplers: ['atlas'],
    });
    this.chunkMat.backFaceCulling = false;
    this.chunkMat.setTexture('atlas', atlas);
    this.chunkMat.setFloat('mirrorY', SEA_SURFACE);
    const tex = (this.tex = new MirrorTexture('waterMirror', { ratio }, scene, false));
    tex.mirrorPlane = new Plane(0, -1, 0, SEA_SURFACE);
    tex.refreshRate = 1;
    tex.renderList = [];
    this.list = tex.renderList;
    this.active = false;
    this.marked = new WeakSet();
    waterMat.setTexture('mirrorTex', tex);
  }

  /** Liste der gespiegelten Meshes erneuern (Himmel, Sonne, Mond, Wolken, nahe Chunks) */
  refresh(fixed, chunkMeshes, cam) {
    const L = this.list;
    L.length = 0;
    for (const m of fixed) if (m && !m.isDisposed()) L.push(m);
    for (const m of chunkMeshes) {
      if (!m || m.isDisposed()) continue;
      const c = m.getBoundingInfo().boundingBox.centerWorld;
      if (Math.abs(c.x - cam.x) > 128 || Math.abs(c.z - cam.z) > 128 || c.y < -20 || c.y > 70) continue;
      if (!this.marked.has(m)) {
        this.tex.setMaterialForRendering(m, this.chunkMat);
        this.marked.add(m);
      }
      L.push(m);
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

  setEnv(ambient, fogColor, fogDensity, camPos) {
    const m = this.chunkMat;
    m.setColor3('ambient', ambient);
    m.setColor3('fogColor', fogColor);
    m.setFloat('fogDensity', fogDensity);
    m.setVector3('camPos', camPos);
  }

  dispose() {
    this.setActive(false);
    this.tex.dispose();
    this.chunkMat.dispose();
  }
}
