/**
 * Sonne und Mond: zwei Ebenen weit draußen am Himmel, vollständig im Shader gezeichnet.
 * Ausgabe mit vormultiplizierter Deckkraft: Der Körper deckt, der Lichthof addiert sich auf den Himmel.
 *
 * Stil: 0 = natürlich, 1 = gemalt, 2 = Blöcke.
 */
import { MeshBuilder, ShaderMaterial, RawTexture, Texture, Effect } from '../core/babylon.js';
import { noiseTexture } from './NoiseTexture.js';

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
uniform float vis, time, style, low;
const float R = 0.17;
void main() {
  float r = length(vP);
  vec3 col = vec3(0.0);
  float a = 0.0;
  float rim = 1.0 - smoothstep(0.7, 1.0, r);
  vec2 dir = vP / max(r, 1e-4);
  if (style < 0.5) {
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
  } else if (style < 1.5) {
    // gemalt: goldene Scheibe mit Pinselstrichen, dunklerer Kontur und züngelndem Flammenkranz
    float ang = atan(vP.y, vP.x);
    float wob = texture2DLodEXT(noiseTex, dir * 0.09 + time * 0.0016, 0.0).r - 0.48;
    float saw = abs(fract(ang * 14.0 / 6.28318 + wob * 0.5) * 2.0 - 1.0);
    float lng = 0.65 + 0.35 * cos(ang * 7.0 + 0.4);
    float flame = R * (1.16 + saw * saw * 0.62 * lng);
    float f = 1.0 - smoothstep(flame - 0.008, flame + 0.004, r);
    float f2 = 1.0 - smoothstep(R * 1.1 + (flame - R * 1.16) * 0.5, R * 1.13 + (flame - R * 1.16) * 0.5, r);
    float disc = 1.0 - smoothstep(R - 0.004, R + 0.004, r);
    float stroke = texture2DLodEXT(noiseTex, vec2(ang * 0.05 + r * 0.9, r * 1.4), 0.0).g + texture2DLodEXT(noiseTex, vP * vec2(0.5, 0.9), 0.0).r * 0.6;
    float tone = floor(clamp((stroke - 0.45) * 2.2 + 0.35 - r / R * 0.35, 0.0, 1.0) * 4.0 + 0.5) / 4.0;
    vec3 body = mix(vec3(1.0, 0.76, 0.24), vec3(1.0, 0.97, 0.74), tone);
    body = mix(body, vec3(0.93, 0.5, 0.12), smoothstep(R * 0.9, R * 0.96, r));
    vec3 fire = mix(vec3(0.97, 0.52, 0.14), vec3(1.0, 0.76, 0.26), f2);
    vec3 paint = mix(fire, body, disc);
    a = f;
    col = paint * f + vec3(1.0, 0.75, 0.4) * exp(-max(r - R, 0.0) * 6.0) * 0.34 * (1.0 - f);
  } else {
    // Blöcke: quadratische Sonne aus Bildpunkten, gestufter Lichthof
    float n = 34.0;
    vec2 c = (floor(vP * n) + 0.5) / n;
    float m = max(abs(c.x), abs(c.y)), S = 0.177;
    float grain = texture2DLodEXT(noiseTex, floor(vP * n) * 0.37, 0.0).r;
    float inside = step(m, S);
    vec3 body = mix(vec3(1.0, 0.86, 0.42), vec3(1.0, 0.99, 0.86), step(m, S - 0.06));
    body = mix(body, vec3(1.0, 0.94, 0.66), step(S - 0.09, m) * step(m, S - 0.06)) * (0.95 + grain * 0.1);
    float ring = floor(exp(-max(m - S, 0.0) * 6.5) * 6.0) / 6.0;
    a = inside;
    col = body * inside + vec3(1.0, 0.82, 0.5) * ring * 0.34 * (1.0 - inside);
    rim = 1.0 - step(0.8, m);
  }
  if (style > 0.5) col *= tint;
  gl_FragColor = vec4(col * rim * vis, a * vis);
}`;

const MOON_FS = `
precision highp float;
varying vec2 vP;
uniform sampler2D moonTex;
uniform vec3 light;
uniform float vis, night, style, bright;
const float R = 0.5;
void main() {
  float r0 = length(vP);
  vec2 p = vP / R;
  float edge, shape;
  if (style > 1.5) {
    p = (floor(p * 8.0) + 0.5) / 8.0; // 16 × 16 Bildpunkte
    float m = max(abs(vP.x), abs(vP.y)) / R;
    edge = 1.0 - step(1.0, m);
    shape = m;
    p *= 0.9;
  } else {
    edge = 1.0 - smoothstep(0.985, 1.01, length(p));
    shape = length(p);
  }
  float rr = min(dot(p, p), 0.999);
  vec3 n = vec3(p, sqrt(1.0 - min(rr, 0.98)));
  vec3 t = style > 1.5 ? texture2DLodEXT(moonTex, p * 0.5 + 0.5, 3.0).rgb : texture2D(moonTex, p * 0.5 + 0.5).rgb;
  vec2 slope = (t.rg - 0.5) * 2.0;
  if (style > 1.5) n = vec3(p.x, 0.0, sqrt(1.0 - min(p.x * p.x, 0.98))); // gerade Schattenkante
  float lit = dot(n, light);
  vec3 col;
  if (style < 0.5) {
    // natürlich: Krater werfen zur Schattengrenze hin Schatten, dunkle Meere, Erdschein auf der Nachtseite
    float bump = dot(normalize(n + vec3(slope * 0.9, 0.0)), light);
    float s = smoothstep(-0.02, 0.32, lit) * clamp(bump * 1.15 + 0.12, 0.0, 1.25);
    float relief = 1.0 + (slope.x * 0.45 - slope.y * 0.45);
    col = mix(vec3(0.26, 0.29, 0.37), vec3(0.95, 0.93, 0.87), smoothstep(0.35, 1.0, t.b)) * s * relief * 0.98;
    col += vec3(0.05, 0.065, 0.11) * (0.5 + t.b * 0.5);
    lit = s;
  } else if (style < 1.5) {
    // gemalt: klare Tonstufen, kräftige Kraterränder, dunkle Kontur wie bei den Icons
    float s = smoothstep(0.02, 0.1, lit);
    float tone = t.b * 0.75 + (slope.x - slope.y) * 0.55 + 0.12;
    tone = floor(clamp(tone, 0.0, 1.0) * 5.0 + 0.5) / 5.0;
    col = mix(vec3(0.42, 0.46, 0.66), vec3(1.0, 0.96, 0.82), tone) * mix(0.13, 1.06, s);
    col = mix(col, vec3(0.2, 0.22, 0.38) * mix(0.4, 1.0, s), smoothstep(0.9, 0.95, shape));
    lit = s;
  } else {
    float s = step(0.08, lit);
    float tone = floor(t.b * 4.0 + 0.5) / 4.0;
    col = mix(vec3(0.5, 0.54, 0.64), vec3(0.98, 0.98, 0.94), tone) * mix(0.1, 1.05, s);
    lit = s;
  }
  float a = edge * mix(clamp(lit, 0.0, 1.0), 1.0, night);
  // Lichthof, heller bei vollem Mond
  float o = max((style > 1.5 ? max(abs(vP.x), abs(vP.y)) : r0) - R, 0.0);
  float halo = exp(-o * 14.0) * 0.3 + exp(-o * 4.5) * 0.14;
  if (style > 1.5) halo = floor(halo * 14.0) / 14.0;
  vec3 glow = vec3(0.62, 0.74, 1.0) * halo * bright * night * (1.0 - smoothstep(0.75, 1.0, r0)) * (1.0 - edge);
  gl_FragColor = vec4((col * a + glow) * vis, a * vis);
}`;

/** Mondoberfläche: Neigung (Rot, Grün) und Helligkeit (Blau); fester Zufall, damit der Mond überall gleich aussieht */
function moonSurface(size = 256) {
  let s = 4711;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const H = new Float32Array(size * size),
    A = new Float32Array(size * size).fill(0.86);
  const spot = (x, y, r, fn) => {
    const X = x * size,
      Y = y * size,
      Q = r * size;
    for (let j = Math.max(0, Math.floor(Y - Q)); j < Math.min(size, Y + Q); j++)
      for (let i = Math.max(0, Math.floor(X - Q)); i < Math.min(size, X + Q); i++) {
        const d = Math.hypot(i - X, j - Y) / Q;
        if (d < 1) fn(j * size + i, d);
      }
  };
  // Meere: große dunkle Flecken aus überlappenden Kreisen
  for (const [x, y, r, k] of [[0.36, 0.64, 0.19, 0.42], [0.3, 0.47, 0.17, 0.36], [0.55, 0.68, 0.13, 0.38], [0.65, 0.57, 0.11, 0.34], [0.44, 0.35, 0.1, 0.24], [0.72, 0.7, 0.07, 0.3]])
    for (let n = 0; n < 9; n++)
      spot(x + (rnd() - 0.5) * r * 1.3, y + (rnd() - 0.5) * r * 1.3, r * (0.45 + rnd() * 0.45), (i, d) => (A[i] -= k * 0.34 * Math.min(1, (1 - d) * 3.5)));
  // Krater: Mulde mit aufgeworfenem Rand, die großen mit hellem Auswurf
  const crater = (x, y, r) => {
    spot(x, y, r * 1.5, (i, d) => {
      const q = d * 1.5;
      H[i] += r * (q < 0.85 ? -0.55 + 0.25 * q : 0.9 * Math.exp(-(((q - 1) / 0.16) ** 2)));
      A[i] += q < 0.85 ? -0.07 : 0.1 * Math.exp(-(((q - 1) / 0.2) ** 2));
    });
  };
  for (const [x, y, r] of [[0.52, 0.17, 0.062], [0.34, 0.26, 0.05], [0.68, 0.34, 0.055], [0.22, 0.6, 0.04], [0.49, 0.5, 0.034], [0.8, 0.5, 0.045], [0.6, 0.83, 0.036]]) crater(x, y, r);
  for (let n = 0; n < 70; n++) crater(0.06 + rnd() * 0.88, 0.06 + rnd() * 0.88, 0.006 + rnd() ** 3 * 0.026);
  const out = new Uint8Array(size * size * 4),
    b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        l = y * size + Math.max(0, x - 1),
        r = y * size + Math.min(size - 1, x + 1),
        u = Math.max(0, y - 1) * size + x,
        d = Math.min(size - 1, y + 1) * size + x;
      out[i * 4] = b(0.5 + (H[l] - H[r]) * size * 0.32);
      out[i * 4 + 1] = b(0.5 + (H[u] - H[d]) * size * 0.32);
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
  mesh.alphaIndex = 0;
  return mesh;
}

export function createSun(scene) {
  Effect.ShadersStore.skyBodyVertexShader = VS;
  Effect.ShadersStore.sunFragmentShader = SUN_FS;
  const mesh = plane(scene, 'sunDisc', 330, 'sun', ['tint', 'vis', 'time', 'style', 'low'], ['noiseTex']);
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
