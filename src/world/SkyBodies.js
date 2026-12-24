/**
 * Sonne und Mond: zwei Ebenen weit draußen am Himmel, vollständig im Shader gezeichnet.
 * Ausgabe mit vormultiplizierter Deckkraft: Der Körper deckt, der Lichthof addiert sich auf den Himmel.
 */
import { MeshBuilder, ShaderMaterial, RawTexture, Texture, Effect } from '../core/babylon.js';
import { noiseTexture, noiseData } from './NoiseTexture.js';

const VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vP;
void main() {
  vP = uv * 2.0 - 1.0;
  gl_Position = viewProjection * world * vec4(position, 1.0);
}`;

const SUN_FS = `
precision highp float;
varying vec2 vP;
uniform sampler2D noiseTex;
uniform vec3 tint;
uniform float vis, time, low;
const float R = 0.17;
void main() {
  float r = length(vP);
  vec3 col = vec3(0.0);
  float a = 0.0;
  float rim = 1.0 - smoothstep(0.7, 1.0, r);
  vec2 dir = vP / max(r, 1e-4);
  // natürlich: gleißende Scheibe, warmer Rand, weicher Kranz mit langsam wandernden Strahlen
  float disc = 1.0 - smoothstep(R - 0.006, R + 0.006, r);
  float limb = sqrt(max(0.0, 1.0 - r * r / (R * R)));
  float o = max(r - R, 0.0);
  float ray = texture2DLodEXT(noiseTex, dir * 0.045 + time * 0.0007, 0.0).r * texture2DLodEXT(noiseTex, dir * 0.11 - time * 0.0011, 0.0).g;
  vec3 warm = mix(vec3(1.0, 0.86, 0.58), vec3(1.0, 0.55, 0.25), low);
  col = warm * (exp(-o * 26.0) * 0.75 + exp(-o * 7.0) * 0.3 + smoothstep(0.12, 0.42, ray) * exp(-o * 5.0) * 0.38) * (1.0 - disc);
  // tief am Horizont glüht die Scheibe goldgelb und bleibt trotzdem das Hellste am Himmel
  vec3 noon = mix(vec3(1.0, 0.88, 0.55), vec3(1.25, 1.22, 1.12), pow(limb, 0.6));
  vec3 eve = mix(vec3(1.25, 0.9, 0.5), vec3(1.35, 1.2, 0.86), pow(limb, 0.6));
  col = col * tint + disc * mix(noon, eve, low);
  a = disc;
  gl_FragColor = vec4(col * rim * vis, a * vis);
}`;

const MOON_FS = `
precision highp float;
varying vec2 vP;
uniform sampler2D moonTex;
uniform vec3 light;
uniform float vis, night, style, bright;
void main() {
  float R = style > 1.5 ? 0.62 : 0.5;
  float r0 = length(vP);
  vec2 p = vP / R;
  float r = length(p);
  float edge = 1.0 - smoothstep(0.988, 1.008, r);
  vec3 n = vec3(p, sqrt(1.0 - min(r * r, 0.985)));
  // Kugel: zum Rand hin drängt sich die Oberfläche zusammen
  vec2 uv = p * (0.43 + 0.06 * (1.0 - n.z)) + 0.5;
  vec4 t = texture2D(moonTex, uv);
  vec2 slope = (t.rg - 0.5) * 2.0;
  float lit = dot(n, light);
  // Krater und Berge: volle Schatten an der Schattengrenze; bei Vollmond hält ein schräges Restlicht die Tiefe
  float bump = dot(normalize(n + vec3(slope * 1.35, 0.0)), light);
  float s = smoothstep(-0.05, 0.3, lit) * smoothstep(-0.08, 0.62, bump);
  float relief = 1.0 + dot(slope, vec2(0.5, -0.62)) * 0.75 * smoothstep(0.2, 0.9, lit);
  float limb = 0.7 + 0.3 * smoothstep(0.0, 0.75, n.z);
  vec3 dark = vec3(0.27, 0.285, 0.32), pale = vec3(0.96, 0.945, 0.9), rim = vec3(0.6, 0.72, 1.0);
  if (style > 0.5) { dark = vec3(0.36, 0.27, 0.2); pale = vec3(1.0, 0.91, 0.72); rim = vec3(1.0, 0.8, 0.52); }
  if (style > 1.5) { dark = vec3(0.2, 0.27, 0.4); pale = vec3(0.86, 0.94, 1.0); rim = vec3(0.45, 0.66, 1.0); }
  vec3 col = mix(dark, pale, t.b) * s * relief * limb;
  // Erdschein: die Nachtseite bleibt schwach erkennbar
  col += mix(dark, pale, t.b) * rim * 0.055 * (0.45 + 0.55 * n.z);
  float a = edge * mix(clamp(s * 1.2, 0.0, 1.0), 1.0, night);
  // Lichthof, heller bei vollem Mond; er folgt der beleuchteten Seite
  float o = max(r0 - R, 0.0);
  float toward = 0.45 + 0.55 * clamp(dot(vP / max(r0, 1e-4), light.xy) + bright, 0.0, 1.0);
  float halo = exp(-o * 17.0) * 0.26 + exp(-o * 5.0) * (style > 1.5 ? 0.24 : 0.15);
  vec3 glow = rim * halo * bright * toward * night * (1.0 - smoothstep(0.78, 1.0, r0)) * (1.0 - edge);
  gl_FragColor = vec4((col * a + glow) * vis, a * vis);
}`;

/** Mondoberfläche: Neigung (Rot, Grün) und Helligkeit (Blau); fester Zufall, damit der Mond überall gleich aussieht */
function moonSurface() {
  const { data: noise, size } = noiseData(),
    M = size - 1;
  let seed = 4711;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  /** Wolkenmuster der Rauschtextur, um den Faktor k verkleinert (-0,5…0,5) */
  const fbm = (x, y, k, c) => noise[(((y * k) & M) * size + ((x * k) & M)) * 4 + c] - 0.485;
  const H = new Float32Array(size * size),
    A = new Float32Array(size * size);
  // Meere: weite dunkle Ebenen mit ausgefransten Küsten, dazwischen helles, zerfurchtes Hochland
  const SEAS = [[0.33, 0.67, 0.15], [0.22, 0.5, 0.13], [0.36, 0.38, 0.09], [0.55, 0.69, 0.1], [0.65, 0.59, 0.1], [0.75, 0.52, 0.07], [0.7, 0.44, 0.05], [0.8, 0.68, 0.055], [0.47, 0.83, 0.05]];
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++, i++) {
      const wx = x / size + fbm(x, y, 1, 0) * 0.1,
        wy = y / size + fbm(x, y, 1, 1) * 0.1;
      let sea = 0;
      for (const [cx, cy, r] of SEAS) sea = Math.max(sea, 1 - Math.hypot(wx - cx, wy - cy) / r);
      sea = Math.max(0, Math.min(1, sea * 2.1 + fbm(x, y, 2, 0) * 0.75));
      sea = sea * sea * (3 - 2 * sea);
      const rough = fbm(x, y, 4, 1);
      A[i] = 0.82 - sea * 0.55 + fbm(x, y, 1, 1) * 0.42 + fbm(x, y, 2, 1) * 0.2 + rough * 0.12;
      H[i] = (rough * 0.0045 + fbm(x, y, 2, 0) * 0.011) * (1 - sea * 0.8);
    }
  const around = (x, y, r, fn) => {
    const X = x * size,
      Y = y * size,
      Q = r * size;
    for (let j = Math.max(0, Math.floor(Y - Q)); j < Math.min(size, Y + Q); j++)
      for (let i = Math.max(0, Math.floor(X - Q)); i < Math.min(size, X + Q); i++) {
        const d = Math.hypot(i - X, j - Y) / Q;
        if (d < 1) fn(j * size + i, d, Math.atan2(j - Y, i - X));
      }
  };
  /** Krater: flacher Boden, steile Wand, weich auslaufender Wall; age 0 = frisch und hell … 1 = verwittert */
  const crater = (x, y, r, age) => {
    const w = rnd() * 6.28,
      amp = r * (0.62 - age * 0.4);
    around(x, y, r * 1.8, (i, d, a) => {
      const q = d * 1.8 * (1 + 0.05 * Math.sin(a * 3 + w) + 0.03 * Math.sin(a * 7 + w * 2));
      const wall = q < 1 ? Math.min(1, Math.max(0, (q - 0.5) / 0.5)) : Math.exp(-(q - 1) * 4.2);
      H[i] += amp * (q < 1 ? -0.62 + 1.0 * wall * wall : 0.38 * wall);
      A[i] += (1 - age) * (q < 1 ? 0.03 : 0.12 * Math.exp(-(q - 1) * 5)) - (q < 0.6 ? age * 0.05 : 0);
    });
  };
  // viele kleine, wenige große – im Hochland dichter als in den Meeren
  for (let n = 0; n < 520; n++) {
    const x = rnd(),
      y = rnd(),
      r = 0.0035 + rnd() ** 5 * 0.036;
    if (Math.hypot(x - 0.5, y - 0.5) > 0.5 || (A[Math.floor(y * size) * size + Math.floor(x * size)] < 0.5 && rnd() < 0.75)) continue;
    crater(x, y, r, 0.35 + rnd() * 0.65);
  }
  // junge Krater mit hellen Strahlen
  for (const [x, y, r, len] of [[0.46, 0.17, 0.03, 0.42], [0.36, 0.53, 0.021, 0.16], [0.21, 0.6, 0.014, 0.11], [0.7, 0.33, 0.017, 0.12]]) {
    const w = rnd() * 6.28;
    around(x, y, len, (i, d, a) => {
      const ray = Math.max(0, Math.sin(a * 5 + w) * 0.5 + Math.sin(a * 11 + w * 3) * 0.35 + Math.sin(a * 23 + w) * 0.3);
      A[i] += ((1 - d) ** 2 * ray * 0.3 + Math.exp(-d * (len / r) * 0.9) * 0.22) * (0.75 + 0.5 * Math.sin(i * 0.37));
    });
    crater(x, y, r, 0);
  }
  const out = new Uint8Array(size * size * 4),
    b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      out[i * 4] = b(0.5 + (H[y * size + Math.max(0, x - 1)] - H[y * size + Math.min(M, x + 1)]) * size * 0.16);
      out[i * 4 + 1] = b(0.5 + (H[Math.max(0, y - 1) * size + x] - H[Math.min(M, y + 1) * size + x]) * size * 0.16);
      out[i * 4 + 2] = b(A[i]);
      out[i * 4 + 3] = 255;
    }
  return { data: out, size };
}

let surface = null;

function plane(scene, name, size, fragment, uniforms, samplers) {
  const mesh = MeshBuilder.CreatePlane(name, { size }, scene);
  const m = new ShaderMaterial(name + 'Mat', scene, { vertex: 'skyBody', fragment }, { attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', ...uniforms], samplers, needAlphaBlending: true });
  m.backFaceCulling = false;
  m.fogEnabled = false;
  m.alphaMode = 7; // vormultiplizierte Deckkraft
  mesh.material = m;
  mesh.infiniteDistance = true;
  mesh.isPickable = false;
  mesh.alphaIndex = 0.5; // vor den Sternen (0), hinter den Wolken (1)
  return mesh;
}

export function createSun(scene) {
  Effect.ShadersStore.skyBodyVertexShader = VS;
  Effect.ShadersStore.sunFragmentShader = SUN_FS;
  const mesh = plane(scene, 'sunDisc', 330, 'sun', ['tint', 'vis', 'time', 'low'], ['noiseTex']);
  mesh.material.setTexture('noiseTex', noiseTexture(scene));
  return mesh;
}

export function createMoon(scene) {
  Effect.ShadersStore.skyBodyVertexShader = VS;
  Effect.ShadersStore.moonFragmentShader = MOON_FS;
  const mesh = plane(scene, 'moonDisc', 180, 'moon', ['light', 'vis', 'night', 'style', 'bright'], ['moonTex']);
  surface ??= moonSurface();
  const tex = new RawTexture(surface.data, surface.size, surface.size, 5 /* RGBA */, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  mesh.material.setTexture('moonTex', tex);
  return mesh;
}
