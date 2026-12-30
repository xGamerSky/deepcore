/**
 * Planeten, wie man sie aus dem All sieht: Kugel mit gebackener Oberfläche (Farbe, Relief, Wolken, Glut),
 * Tag- und Nachtseite, Lufthülle und – bei Nexaris – ein Ring. Dazu der Sternenhimmel mit Milchstraße und Sonne.
 *
 * Die Oberflächen rechnet die Grafikkarte einmal aus (zwei Texturen je Planet), gezeichnet wird danach nur noch
 * mit wenigen Texturzugriffen. „world“ kommt relativ zum Auge im Shader an (LargeWorld.js): vP ist der Blickstrahl.
 */
import { MeshBuilder, Mesh, ShaderMaterial, ProceduralTexture, Effect, Texture, Vector3, VertexData } from '../core/babylon.js';
import { noiseTexture } from './NoiseTexture.js';

/** Aussehen je Planet: Nummer im Shader, Farbe der Lufthülle, Dichte der Wolken, Reliefstärke, Achsneigung */
const LOOKS = {
  terra: { kind: 0, air: [0.36, 0.62, 1.0], haze: 1, clouds: 1, cloudCol: [1, 1, 1], relief: 0.9, tilt: 0.4, start: 1.2 },
  ignis: { kind: 1, air: [1.0, 0.42, 0.2], haze: 0.8, clouds: 0.55, cloudCol: [0.42, 0.34, 0.31], relief: 1.3, tilt: 0.15, start: 0.4 },
  glacius: { kind: 2, air: [0.5, 0.82, 1.0], haze: 0.9, clouds: 0.5, cloudCol: [0.96, 0.98, 1], relief: 1.0, tilt: 0.5, start: 2.2 },
  nexaris: { kind: 3, air: [0.72, 0.42, 1.0], haze: 1, clouds: 0.45, cloudCol: [0.85, 0.7, 1], relief: 1.1, tilt: 0.3, start: 0.9, ring: true },
  vorago: { kind: 4, air: [0.42, 0.9, 0.82], haze: 1, clouds: 0.75, cloudCol: [0.96, 1, 0.98], relief: 1.1, tilt: 0.12, start: 0 },
};
export const planetLook = (key) => LOOKS[key] || LOOKS.terra;

const NOISE3 = `
float h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 7; i++) { s += a * n3(p); p = p * 2.03 + vec3(17.1, 9.2, 5.7); a *= 0.5; }
  return s;
}
float fbm4(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * n3(p); p = p * 2.03 + vec3(17.1, 9.2, 5.7); a *= 0.5; }
  return s;
}
// schmale, sich verzweigende Linien (Lavaspalten, Eisrisse, Kristalladern): 1 auf der Linie
float veins(vec3 p, float w) {
  float s = 0.0, a = 1.0;
  p += (vec3(fbm4(p * 1.7), fbm4(p * 1.7 + 31.0), fbm4(p * 1.7 + 57.0)) - 0.47) * 0.9;
  for (int i = 0; i < 3; i++) { s = max(s, a * (1.0 - smoothstep(0.0, w, abs(n3(p) - 0.5)))); p = p * 2.3 + 11.0; w *= 1.25; a *= 0.72; }
  return s;
}`;

const BAKE_FS = `
precision highp float;
varying vec2 vUV;
uniform float kind, part;
${NOISE3}
vec3 dirAt(vec2 uv) {
  float lo = uv.x * 6.2831853, la = (uv.y - 0.5) * 3.14159265;
  return vec3(cos(la) * cos(lo), sin(la), cos(la) * sin(lo));
}
vec3 warp(vec3 p, float f, float a) { return p + (vec3(fbm4(p * f), fbm4(p * f + 19.0), fbm4(p * f + 43.0)) - 0.47) * a; }
// Vorago: Winkel zur Mitte des Abgrunds, am Rand leicht ausgefranst
float pit(vec3 d) { return acos(clamp(dot(d, normalize(vec3(-0.35, 0.3, -0.89))), -1.0, 1.0)) + (fbm4(d * 9.0) - 0.47) * 0.05; }
// Höhe der Landschaft (Meer bzw. Tiefland liegt unter 0)
float height(vec3 d) {
  if (kind < 0.5) return fbm(warp(d, 1.6, 0.9) * 1.75 + 3.4) - 0.5;
  if (kind < 1.5) { float r = fbm(warp(d, 2.0, 0.7) * 2.6 + 8.0) - 0.47; return r + 0.12 * (0.5 - abs(fbm4(d * 6.0) - 0.47) * 3.0); }
  if (kind < 2.5) return (fbm(warp(d, 2.2, 0.5) * 2.4 + 21.0) - 0.47) * 0.8;
  if (kind < 3.5) return fbm(warp(d, 1.4, 1.3) * 2.2 + 33.0) - 0.47;
  // Vorago: um den Abgrund herum steigt das Land an, darin fällt es ins Bodenlose
  float a = pit(d);
  return mix(fbm(warp(d, 1.7, 0.8) * 2.0 + 51.0) - 0.49, 0.16, smoothstep(0.62, 0.3, a)) - 0.9 * smoothstep(0.235, 0.17, a);
}
float lines(vec3 d) {
  if (kind < 0.5) return 0.0;
  if (kind < 1.5) return veins(d * 3.1 + 5.0, 0.035);
  if (kind < 2.5) return veins(d * 2.3 + 2.0, 0.022);
  if (kind > 3.5) return 0.0;
  return veins(d * 2.7 + 9.0, 0.026);
}
void main() {
  vec3 d = dirAt(vUV);
  float h = height(d), lat = abs(d.y);
  float line = lines(d);
  if (part < 0.5) {
    float fine = fbm(d * 9.0 + 4.0) - 0.48, wide = fbm4(d * 2.1 + 61.0) - 0.47;
    vec3 col; float gloss = 0.0;
    if (kind < 0.5) {
      // Terra: Meere mit hellen Küsten, Wälder, Steppen, Wüsten um die Wendekreise, Gebirge und Polkappen
      float coast = smoothstep(-0.09, 0.0, h);
      vec3 sea = mix(vec3(0.012, 0.06, 0.17), vec3(0.03, 0.24, 0.36), coast * coast);
      float dry = clamp(1.0 - abs(lat - 0.36) * 4.2 + wide * 2.6, 0.0, 1.0);
      vec3 land = mix(vec3(0.07, 0.2, 0.05), vec3(0.24, 0.33, 0.1), clamp(0.5 + fine * 3.0, 0.0, 1.0));
      land = mix(land, vec3(0.62, 0.5, 0.29), dry * 0.9);
      land = mix(land, vec3(0.3, 0.26, 0.21) * (1.0 + fine), smoothstep(0.1, 0.19, h + fine * 0.12));
      float ice = smoothstep(0.8, 0.88, lat + fine * 0.35 + max(h, 0.0) * 0.35);
      ice = max(ice, smoothstep(0.2, 0.25, h + fine * 0.1));
      float shore = smoothstep(-0.004, 0.006, h);
      col = mix(sea, land * (0.92 + fine * 0.7), shore);
      col = mix(col, vec3(0.88, 0.93, 0.97), ice);
      gloss = (1.0 - shore) * (1.0 - ice);
    } else if (kind < 1.5) {
      // Ignis: schwarzer Basalt, rostrote Hochländer, Lavaspalten und Lavaseen (Glut in der zweiten Textur)
      col = mix(vec3(0.055, 0.042, 0.042), vec3(0.3, 0.13, 0.075), smoothstep(-0.05, 0.16, h + wide * 0.3));
      col = mix(col, vec3(0.42, 0.25, 0.16), smoothstep(0.12, 0.28, h + fine * 0.2));
      col *= 0.95 + fine * 1.6;
      col = mix(col, vec3(0.03, 0.02, 0.02), line * 0.7);
    } else if (kind < 2.5) {
      // Glacius: Schneefelder, blankes blaues Eis und dunkle Risse
      col = mix(vec3(0.36, 0.58, 0.76), vec3(0.88, 0.94, 0.98), smoothstep(-0.13, 0.05, h + fine * 0.25));
      col = mix(col, vec3(0.62, 0.76, 0.88), smoothstep(0.08, 0.2, wide + fine * 0.4) * 0.6);
      col = mix(col, vec3(0.12, 0.3, 0.46), line * 0.75);
      gloss = 0.45 * (1.0 - smoothstep(-0.13, 0.03, h));
    } else if (kind > 3.5) {
      // Vorago: türkises Meer, grüne Hochländer, Terrassenringe hinab ins Schwarze
      float a = pit(d), shore = smoothstep(-0.004, 0.006, h);
      vec3 sea = mix(vec3(0.01, 0.12, 0.17), vec3(0.06, 0.46, 0.44), pow(smoothstep(-0.12, 0.0, h), 2.0));
      vec3 land = mix(vec3(0.14, 0.31, 0.12), vec3(0.5, 0.55, 0.26), clamp(0.5 + fine * 3.0, 0.0, 1.0));
      land = mix(land, vec3(0.66, 0.56, 0.4), smoothstep(0.06, 0.17, wide + fine * 0.6));
      col = mix(sea, land * (0.95 + fine), max(shore, smoothstep(0.4, 0.3, a)));
      col = mix(col, vec3(0.74, 0.64, 0.48) * (0.9 + fine), smoothstep(0.32, 0.25, a));
      float deep = smoothstep(0.24, 0.0, a), steps = floor(deep * 7.0) / 7.0;
      vec3 hole = mix(vec3(0.34, 0.42, 0.24), vec3(0.42, 0.24, 0.36), smoothstep(0.1, 0.4, steps));
      hole = mix(hole, vec3(0.05, 0.22, 0.28), smoothstep(0.4, 0.62, steps)) * (1.0 - steps) * (0.75 + fine);
      hole = mix(hole, vec3(0.004, 0.006, 0.016), smoothstep(0.55, 0.85, deep));
      col = mix(col, hole, smoothstep(0.235, 0.215, a));
      gloss = (1.0 - shore) * step(0.3, a);
    } else {
      // Nexaris: violette Ebenen in Schlieren, dunkle Becken, helle Kristallfelder
      float band = fbm(warp(d * vec3(1.0, 2.6, 1.0), 1.5, 1.6) * 1.8 + 12.0) - 0.47;
      col = mix(vec3(0.075, 0.035, 0.16), vec3(0.36, 0.17, 0.6), smoothstep(-0.16, 0.14, h + band * 0.5));
      col = mix(col, vec3(0.72, 0.46, 0.86), smoothstep(0.06, 0.24, band + fine * 0.35) * 0.75);
      col = mix(col, vec3(0.1, 0.3, 0.42), smoothstep(0.08, 0.2, -h + fine * 0.2) * 0.6);
      col *= 0.95 + fine * 1.3;
    }
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), gloss);
  } else {
    // Neigung nach Osten und Norden
    vec3 e = normalize(vec3(-d.z, 0.0, d.x) + vec3(1e-5, 0.0, 0.0)), n = cross(d, e);
    float s = 0.005;
    float flat0 = kind < 0.5 ? smoothstep(-0.004, 0.02, h) : 1.0;
    vec2 slope = vec2(height(normalize(d + e * s)) - h, height(normalize(d + n * s)) - h) / s * 0.16 * flat0;
    // Wolken: Wirbel, die sich entlang der Breitenkreise ziehen
    vec3 q = warp(d * vec3(1.0, 1.7, 1.0), 1.5, 1.5);
    float cl = fbm(q * 2.4 + 71.0) + (fbm4(d * 1.3 + 90.0) - 0.47) * 0.7;
    cl = smoothstep(0.47, 0.75, cl);
    if (kind > 3.5) {
      // Wolken drehen sich in Spiralarmen um den Abgrund und stürzen am Rand hinein
      float a = pit(d); vec3 c0 = normalize(vec3(-0.35, 0.3, -0.89)), u = normalize(cross(c0, vec3(0.0, 1.0, 0.0))), v = cross(c0, u);
      float arm = sin(atan(dot(d, v), dot(d, u)) * 3.0 + a * 22.0 + fbm4(d * 6.0) * 3.0) * 0.5 + 0.5;
      cl = mix(cl, arm * smoothstep(0.17, 0.3, a) * (0.55 + 0.6 * fbm(d * 16.0)), smoothstep(0.62, 0.36, a));
    }
    float glow = 0.0;
    if (kind > 0.5 && kind < 1.5) glow = max(line * line * smoothstep(0.2, -0.06, h), smoothstep(-0.1, -0.19, h + (fbm(d * 12.0) - 0.48) * 0.2));
    else if (kind > 3.5) { float a = pit(d); glow = smoothstep(0.24, 0.05, a) * smoothstep(0.62, 0.8, fbm(d * 60.0) + 0.12) + 0.5 * smoothstep(0.06, 0.0, a); }
    else if (kind > 2.5) glow = line * line * smoothstep(-0.02, 0.14, fbm4(d * 2.0 + 5.0) - 0.42);
    else if (kind > 1.5) glow = smoothstep(0.1, 0.0, abs(lat - 0.86 + (fbm4(d * 3.0) - 0.47) * 0.22)) * fbm(d * vec3(9.0, 2.0, 9.0));
    gl_FragColor = vec4(clamp(slope * 0.5 + 0.5, 0.0, 1.0), cl, clamp(glow, 0.0, 1.0));
  }
}`;

const SKY_BAKE_FS = `
precision highp float;
varying vec2 vUV;
uniform float kind, part;
${NOISE3}
void main() {
  float lo = vUV.x * 6.2831853, la = (vUV.y - 0.5) * 3.14159265;
  vec3 d = vec3(cos(la) * cos(lo), sin(la), cos(la) * sin(lo));
  // Milchstraße: helles Band mit Staubwolken, dazu zwei schwache farbige Nebel
  vec3 pole = normalize(vec3(0.42, 0.72, 0.55));
  float b = dot(d, pole);
  float cloud = fbm(d * 3.2 + 7.0), dust = fbm(d * 5.5 + 40.0);
  float band = exp(-b * b * 14.0) * smoothstep(0.25, 0.72, cloud);
  vec3 col = mix(vec3(0.24, 0.31, 0.5), vec3(0.62, 0.52, 0.47), exp(-b * b * 60.0)) * band * 0.62;
  col *= 1.0 - 0.8 * smoothstep(0.46, 0.62, dust) * exp(-b * b * 40.0);
  float f = fbm(d * 1.5 + 22.0);
  col += vec3(0.05, 0.12, 0.3) * smoothstep(0.48, 0.75, f) * 0.6 + vec3(0.24, 0.07, 0.26) * smoothstep(0.52, 0.8, fbm(d * 1.7 + 55.0)) * 0.6;
  gl_FragColor = vec4(col + vec3(0.006, 0.009, 0.02), band);
}`;

const BODY_VS = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vN, vP;
void main() {
  vN = position;
  vec4 w = world * vec4(position, 1.0);
  vP = w.xyz;
  gl_Position = viewProjection * w;
}`;

/** Längen- und Breitengrad einer Richtung ohne sichtbare Naht bei 180° */
const EQUIRECT = `
vec2 mapUV(vec3 d) {
  float a = atan(d.z, d.x) / 6.2831853, b = fract(a);
  float u = fwidth(a) < fwidth(b) - 1e-5 ? a : b;
  return vec2(u, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5);
}`;

const PLANET_FS = `
precision highp float;
varying vec3 vN, vP;
uniform vec3 sunDir, airCol, cloudCol;
uniform float kind, spin, drift, tilt, haze, clouds, relief, time, near;
uniform sampler2D surfTex, formTex, noiseTex;
${EQUIRECT}
vec3 turn(vec3 v, float s, float t) {
  v = vec3(v.x * cos(t) + v.y * sin(t), v.y * cos(t) - v.x * sin(t), v.z);
  return vec3(v.x * cos(s) + v.z * sin(s), v.y, v.z * cos(s) - v.x * sin(s));
}
void main() {
  vec3 N = normalize(vN), V = normalize(vP);
  vec3 d = turn(N, spin, tilt), L = turn(sunDir, spin, tilt);
  vec2 uv = mapUV(d);
  vec4 surf = texture2D(surfTex, uv), form = texture2D(formTex, uv);
  vec3 e = normalize(vec3(-d.z, 0.0, d.x) + vec3(1e-5, 0.0, 0.0)), n0 = cross(d, e);
  // feine Zeichnung aus der Nähe, damit die Oberfläche nicht verwaschen wirkt
  vec4 fine = texture2D(noiseTex, uv * vec2(22.0, 11.0)), fine2 = texture2D(noiseTex, uv * vec2(90.0, 45.0));
  vec2 slope = (form.rg - 0.5) * 2.0 * relief + (fine.ba * 0.05 + fine2.ba * 0.07 * near) * (1.0 - surf.a);
  vec3 n = normalize(d - e * slope.x - n0 * slope.y);
  float sun = dot(d, L), day = smoothstep(-0.1, 0.22, sun);
  float lit = max(dot(n, L), 0.0) * day;
  // an der Schattengrenze steht die Sonne tief: rötliches Licht
  vec3 light = mix(vec3(1.0, 0.45, 0.22), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.32, sun)) * 1.5;
  vec3 col = surf.rgb * (0.82 + 0.36 * fine.r + 0.3 * (fine2.g - 0.48) * near);
  // Wolken ziehen langsam, werfen Schatten auf den Boden
  vec2 cuv = uv + vec2(drift, 0.0);
  float cloudN = texture2D(formTex, cuv).b;
  float puff = (texture2D(noiseTex, cuv * vec2(48.0, 24.0)).r - 0.48) * 1.5 + (texture2D(noiseTex, cuv * vec2(170.0, 85.0)).g - 0.48) * 0.7;
  float cl = clamp(cloudN * (0.75 + 0.55 * fine.g) + puff * near * smoothstep(0.02, 0.4, cloudN), 0.0, 1.0) * clouds;
  float shade = texture2D(formTex, cuv + vec2(dot(L, e), dot(L, n0)) * 0.006).b * clouds;
  col *= lit * light * (1.0 - 0.6 * shade * (1.0 - cl));
  // Glanz auf Wasser und Eis
  vec3 Vd = turn(V, spin, tilt), H = normalize(L - Vd);
  float sp = max(dot(normalize(d + vec3(fine.b, 0.0, fine.a) * 0.03), H), 0.0);
  col += surf.a * day * (pow(sp, 220.0) * 1.3 + pow(sp, 28.0) * 0.22) * light * (1.0 - cl);
  col = mix(col, cloudCol * light * (0.1 + 0.9 * max(sun, 0.0)) * day * (0.8 + 0.3 * cloudN), cl);
  // Eigenlicht: Lava, Kristalladern, Polarlicht
  float g = form.a;
  if (kind > 0.5 && kind < 1.5) {
    float pulse = 0.85 + 0.3 * texture2D(noiseTex, uv * vec2(6.0, 3.0) + time * 0.004).r;
    col += (vec3(1.0, 0.16, 0.02) * g + vec3(0.9, 0.55, 0.12) * g * g * g) * 1.15 * pulse * (1.0 - cl * 0.75);
  } else if (kind > 3.5) col += vec3(0.35, 1.0, 0.85) * g * (0.3 + 0.5 * (1.0 - day)) * (1.0 - cl);
  else if (kind > 2.5) col += mix(vec3(0.75, 0.25, 1.0), vec3(0.25, 0.85, 1.0), fine.r) * g * (0.35 + 0.75 * (1.0 - day)) * (1.0 - cl * 0.5);
  else if (kind > 1.5) col += vec3(0.15, 0.95, 0.65) * g * (1.0 - day) * (0.5 + texture2D(noiseTex, vec2(uv.x * 14.0 + time * 0.01, uv.y)).r) * 0.8;
  // Lufthülle: am Rand wird der Weg durch die Luft länger
  float rim = 1.0 - max(dot(N, -V), 0.0);
  float air = (pow(rim, 3.2) * 0.85 + pow(rim, 1.2) * 0.13) * haze;
  col = mix(col, airCol * (0.95 * day + 0.012), clamp(air, 0.0, 0.94) * (0.25 + 0.75 * day));
  gl_FragColor = vec4(min(col, vec3(1.15)), 1.0);
}`;

const HALO_FS = `
precision highp float;
varying vec3 vN, vP;
uniform vec3 sunDir, airCol, centre;
uniform float radius, haze;
void main() {
  vec3 V = normalize(vP), C = centre / radius;
  // nächster Punkt des Blickstrahls zur Oberfläche: so dicht ist die Luft, durch die man schaut
  float t = max(dot(C, V), 0.0);
  vec3 q = V * t - C;
  float h = max(length(q) - 1.0, 0.0);
  float lit = smoothstep(-0.35, 0.45, dot(normalize(q), sunDir));
  float edge = 1.0 - smoothstep(0.13, 0.2, h);
  float g = (exp(-h * 75.0) * 0.95 + exp(-h * 17.0) * 0.3) * edge * lit * haze;
  vec3 col = mix(airCol, vec3(1.0), exp(-h * 160.0) * 0.45) * g;
  gl_FragColor = vec4(col, g * 0.35);
}`;

const RING_VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vP;
varying vec2 vUV;
void main() { vUV = uv; vec4 w = world * vec4(position, 1.0); vP = w.xyz; gl_Position = viewProjection * w; }`;

const RING_FS = `
precision highp float;
varying vec3 vP;
varying vec2 vUV;
uniform vec3 sunDir, centre;
uniform float radius;
uniform sampler2D noiseTex;
void main() {
  float r = vUV.x;
  float a = texture2D(noiseTex, vec2(r * 0.55, 0.31)).r, b = texture2D(noiseTex, vec2(r * 1.9, 0.77)).g, c = texture2D(noiseTex, vec2(r * 6.0, 0.13)).r;
  float dens = smoothstep(0.3, 0.62, a * 0.6 + b * 0.4) * (0.55 + 0.75 * c);
  dens *= smoothstep(0.0, 0.06, r) * (1.0 - smoothstep(0.86, 1.0, r)) * (1.0 - 0.9 * smoothstep(0.03, 0.0, abs(r - 0.62)));
  // Schatten des Planeten auf dem Ring
  vec3 p = (vP - centre) / radius;
  float along = dot(p, sunDir);
  float sh = along < 0.0 ? smoothstep(0.96, 1.04, length(p - sunDir * along)) : 1.0;
  // Eisstaub leuchtet gegen die Sonne auf
  float fwd = pow(max(dot(normalize(vP), sunDir), 0.0), 4.0);
  vec3 col = mix(vec3(0.42, 0.3, 0.66), vec3(0.95, 0.84, 1.0), b) * (0.62 + 0.8 * fwd) * (0.05 + 0.95 * sh);
  float al = clamp(dens, 0.0, 1.0) * 0.86;
  gl_FragColor = vec4(col * al, al);
}`;

const SKY_FS = `
precision highp float;
varying vec3 vN, vP;
uniform vec3 sunDir, airHor, airZen;
uniform float air, stars;
uniform sampler2D skyTex, noiseTex;
${EQUIRECT}
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
// Sterne auf einem Würfelgitter: je Zelle höchstens einer, ohne Verzerrung an den Polen
vec3 starLayer(vec3 d, float n, float keep) {
  vec3 a = abs(d);
  float face = a.x > a.y && a.x > a.z ? (d.x > 0.0 ? 1.0 : 2.0) : a.y > a.z ? (d.y > 0.0 ? 3.0 : 4.0) : (d.z > 0.0 ? 5.0 : 6.0);
  vec2 p = (face < 2.5 ? d.yz / a.x : face < 4.5 ? d.xz / a.y : d.xy / a.z) * n;
  vec2 c = floor(p);
  vec3 id = vec3(c + 200.0, face * 37.0 + n);
  float r = hash(id);
  if (r > keep) return vec3(0.0);
  vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) * 0.7 + 0.15;
  float m = hash(id + 13.3), dist = length(p - c - o) / n;
  float w = max(length(fwidth(d)), 1e-4);
  float size = w * (0.6 + 0.9 * m * m * m * m);
  float s = exp(-dist * dist / (size * size)) * (0.16 + 1.0 * m * m * m) + exp(-dist / (size * 2.6)) * step(0.95, m) * 0.3;
  vec3 tint = mix(vec3(1.0, 0.82, 0.62), vec3(0.68, 0.82, 1.0), hash(id + 21.0));
  return mix(tint, vec3(1.0), 0.45) * s;
}
void main() {
  vec3 d = normalize(vP);
  vec4 neb = texture2D(skyTex, mapUV(d));
  vec3 col = neb.rgb + starLayer(d, 26.0, 0.34) + starLayer(d, 74.0, 0.1 + neb.a * 0.5) * 0.6;
  col *= stars;
  // Sonne: gleißende Scheibe mit Strahlenkranz
  float c = clamp(dot(d, sunDir), -1.0, 1.0), o = acos(c);
  vec3 side = normalize(cross(sunDir, vec3(0.0, 1.0, 0.0))), up = cross(side, sunDir);
  vec2 q = normalize(vec2(dot(d, side), dot(d, up)) + 1e-5);
  float ray = texture2DLodEXT(noiseTex, q * 0.05, 0.0).r * texture2DLodEXT(noiseTex, q * 0.13, 0.0).g;
  col += vec3(1.0, 0.86, 0.66) * (exp(-o * 34.0) * 0.8 + exp(-o * 8.0) * 0.28 + smoothstep(0.1, 0.42, ray) * exp(-o * 7.0) * 0.55);
  col = mix(col, vec3(1.35, 1.3, 1.2), 1.0 - smoothstep(0.034, 0.038, o));
  // Resthimmel, solange die Rakete noch in der Lufthülle steckt
  float el = clamp(d.y, -1.0, 1.0);
  vec3 sky = mix(airHor, airZen, smoothstep(-0.05, 0.55, el));
  col = mix(col, sky, air * mix(1.0, 0.72, smoothstep(0.0, 0.7, el)));
  gl_FragColor = vec4(col, 1.0);
}`;

let registered = false;
function register() {
  if (registered) return;
  registered = true;
  const S = Effect.ShadersStore;
  S.planetBakePixelShader = S.planetBakeFragmentShader = BAKE_FS;
  S.spaceBakePixelShader = S.spaceBakeFragmentShader = SKY_BAKE_FS;
  S.spaceBodyVertexShader = BODY_VS;
  S.planetFragmentShader = PLANET_FS;
  S.planetHaloFragmentShader = HALO_FS;
  S.planetRingVertexShader = RING_VS;
  S.planetRingFragmentShader = RING_FS;
  S.spaceSkyFragmentShader = SKY_FS;
}

function bake(scene, name, shader, width, height, kind, part) {
  const t = new ProceduralTexture(name, { width, height }, shader, scene, null, true);
  t.setFloat('kind', kind);
  t.setFloat('part', part);
  t.refreshRate = 0; // nur einmal rechnen
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.CLAMP_ADDRESSMODE;
  t.anisotropicFilteringLevel = 8;
  return t;
}

function material(scene, name, vertex, fragment, uniforms, samplers, blend) {
  const m = new ShaderMaterial(name, scene, { vertex, fragment }, { attributes: vertex === 'planetRing' ? ['position', 'uv'] : ['position'], uniforms: ['world', 'viewProjection', ...uniforms], samplers, needAlphaBlending: blend });
  m.fogEnabled = false;
  if (blend) m.alphaMode = 7; // vormultiplizierte Deckkraft
  return m;
}

/** Flacher Ring um den Planeten; uv.x läuft von innen (0) nach außen (1) */
function ringMesh(scene, inner, outer, n = 96) {
  const positions = [],
    uvs = [],
    indices = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    for (const [r, u] of [[inner, 0], [outer, 1]]) {
      positions.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      uvs.push(u, i / n);
    }
    if (i < n) indices.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  }
  const vd = new VertexData();
  Object.assign(vd, { positions, uvs, indices });
  const mesh = new Mesh('planetRing', scene);
  vd.applyToMesh(mesh);
  return mesh;
}

/** Ein Planet: place() setzt Ort und Größe (relativ zur Kabine), draw() die Uniforms des Bildes */
export class Planet {
  constructor(scene, key, parent, layerMask) {
    register();
    const L = (this.look = planetLook(key));
    this.key = key;
    this.t = 0;
    const surf = bake(scene, 'planetSurf_' + key, 'planetBake', 2048, 1024, L.kind, 0),
      form = bake(scene, 'planetForm_' + key, 'planetBake', 2048, 1024, L.kind, 1);
    this.textures = [surf, form];
    this.mesh = MeshBuilder.CreateSphere('spacePlanet_' + key, { diameter: 2, segments: 48 }, scene);
    const m = (this.mesh.material = material(scene, 'planetMat_' + key, 'spaceBody', 'planet', ['sunDir', 'airCol', 'cloudCol', 'kind', 'spin', 'drift', 'tilt', 'haze', 'clouds', 'relief', 'time', 'near'], ['surfTex', 'formTex', 'noiseTex'], false));
    m.setTexture('surfTex', surf);
    m.setTexture('formTex', form);
    m.setTexture('noiseTex', noiseTexture(scene));
    m.setVector3('airCol', new Vector3(...L.air));
    m.setVector3('cloudCol', new Vector3(...L.cloudCol));
    for (const k of ['kind', 'tilt', 'haze', 'clouds', 'relief']) m.setFloat(k, L[k]);
    this.halo = MeshBuilder.CreateSphere('spaceHalo_' + key, { diameter: 2.5, segments: 32, sideOrientation: Mesh.BACKSIDE }, scene);
    const h = (this.halo.material = material(scene, 'haloMat_' + key, 'spaceBody', 'planetHalo', ['sunDir', 'airCol', 'centre', 'radius', 'haze'], [], true));
    h.setVector3('airCol', new Vector3(...L.air));
    h.setFloat('haze', L.haze);
    this.halo.alphaIndex = 1;
    this.parts = [this.mesh, this.halo];
    if (L.ring) {
      this.ring = ringMesh(scene, 1.42, 2.35);
      const r = (this.ring.material = material(scene, 'ringMat_' + key, 'planetRing', 'planetRing', ['sunDir', 'centre', 'radius'], ['noiseTex'], true));
      r.backFaceCulling = false;
      r.setTexture('noiseTex', noiseTexture(scene));
      this.ring.rotation.set(0.32, 0, 0.36);
      this.ring.alphaIndex = 2;
      this.parts.push(this.ring);
    }
    for (const p of this.parts) {
      p.parent = parent;
      p.layerMask = layerMask;
      p.isPickable = false;
      p.alwaysSelectAsActiveMesh = true;
    }
    this.setEnabled(false);
  }

  get ready() {
    return this.textures.every((t) => t.isReady()) && this.parts.every((p) => p.material.isReady(p));
  }

  setEnabled(on) {
    for (const p of this.parts) p.setEnabled(on);
  }

  /** eye = Kabinenmitte, cam = Auge (Welt), x/y/z relativ zur Kabinenmitte, r = Radius; near 0…1: wie nah man über der Oberfläche ist;
   *  tilt: Achsneigung – über dem Pol liefen alle Muster strahlenförmig zusammen */
  draw(dt, eye, cam, sunDir, [x, y, z], r, near = 0, tilt = this.look.tilt) {
    this.setEnabled(true);
    this.t += dt;
    const centre = new Vector3(eye[0] + x - cam.x, eye[1] + y - cam.y, eye[2] + z - cam.z);
    for (const p of this.parts) {
      p.position.set(x, y, z);
      p.scaling.setAll(r);
      const m = p.material;
      m.setVector3('sunDir', sunDir);
      if (p !== this.mesh) {
        m.setVector3('centre', centre);
        m.setFloat('radius', r);
      }
    }
    const m = this.mesh.material;
    m.setFloat('spin', this.look.start + this.t * 0.006);
    m.setFloat('drift', this.t * 0.0007);
    m.setFloat('time', this.t);
    m.setFloat('near', near);
    m.setFloat('tilt', tilt);
  }

  dispose() {
    for (const p of this.parts) {
      p.material.dispose();
      p.dispose();
    }
    for (const t of this.textures) t.dispose();
  }
}

/** Sternenhimmel mit Milchstraße und Sonne; air 0…1 blendet den Resthimmel der Lufthülle ein */
export class SpaceSky {
  constructor(scene, parent, layerMask) {
    register();
    this.tex = bake(scene, 'spaceNebula', 'spaceBake', 1024, 512, 0, 0);
    this.mesh = MeshBuilder.CreateSphere('spaceSky', { diameter: 1600, segments: 16, sideOrientation: Mesh.BACKSIDE }, scene);
    const m = (this.mesh.material = material(scene, 'spaceSkyMat', 'spaceBody', 'spaceSky', ['sunDir', 'airHor', 'airZen', 'air', 'stars'], ['skyTex', 'noiseTex'], false));
    m.setTexture('skyTex', this.tex);
    m.setTexture('noiseTex', noiseTexture(scene));
    Object.assign(this.mesh, { parent, layerMask, isPickable: false, alwaysSelectAsActiveMesh: true });
  }

  get ready() {
    return this.tex.isReady() && this.mesh.material.isReady(this.mesh);
  }

  draw(sunDir, air, hor, zen) {
    const m = this.mesh.material;
    m.setVector3('sunDir', sunDir);
    m.setVector3('airHor', hor);
    m.setVector3('airZen', zen);
    m.setFloat('air', air);
    m.setFloat('stars', (1 - air) ** 2);
  }

  dispose() {
    this.mesh.material.dispose();
    this.mesh.dispose();
    this.tex.dispose();
  }
}
