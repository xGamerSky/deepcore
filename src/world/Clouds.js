/**
 * Wolkenschicht (seit 0.10): eine große Ebene über der Welt mit einem Wolken-Shader statt Klötzchen.
 * Die Wolken ziehen mit dem Wind, sind zur Sonne hin hell und auf der Schattenseite bläulich-grau,
 * werden bei Bewölkung dichter und dunkler und blenden zum Horizont hin aus.
 *
 * Drei Stile (style, Standard 0 – vom Nutzer gewählt): 0 = weich, 1 = gemalt (wenige Tonstufen, dunkle Kontur wie die Icons),
 * 2 = Voxel (blockige Umrisse aus Zellen, weich schattiert).
 */
import { MeshBuilder, ShaderMaterial, Effect, Vector2, Vector3, Color3 } from '../core/babylon.js';
import { bindOrigin } from '../core/LargeWorld.js';
import { noiseTexture } from './NoiseTexture.js';

const VS = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
uniform vec3 origin;
varying vec3 vPos;
void main() {
  vec4 p = world * vec4(position, 1.0);
  vPos = p.xyz + origin;
  gl_Position = viewProjection * p;
}`;

const FS = `
precision highp float;
varying vec3 vPos;
uniform vec3 camPos;
uniform vec3 sunDir;
uniform vec3 litCol;
uniform vec3 shadeCol;
uniform vec3 rimCol;
uniform vec2 wind; // Muster unter der Kamera (in Mustereinheiten)
uniform float drift;
uniform float cover;
uniform float fade;
uniform float style;
uniform float scale;
uniform float storm;
uniform vec3 bolt; // Ort (x, z) und Stärke des letzten Blitzes
uniform sampler2D noiseTex;

const float TILE = 1.0 / 32.0;
// große Wolkenfelder (Maske) mal Ballen; beides liegt fertig gerechnet in der Rauschtextur
float density(vec2 p) {
  return texture2D(noiseTex, p * TILE).r * 0.65 + texture2D(noiseTex, p * (0.35 * TILE) + 0.37).g * 0.55;
}

void main() {
  vec2 p = (vPos.xz - camPos.xz) / scale + wind;
  if (style > 1.5) p = floor(p * scale / 12.0) * 12.0 / scale; // Voxel: 12-m-Zellen
  float thr = mix(0.66, 0.46, cover) - storm * 0.34; // Gewitter: geschlossene Decke
  float d = density(p);
  float soft = step(style, 0.5);
  // feine Ausfransung, die etwas schneller zieht als die Wolke: lebendige Ränder
  d += (texture2D(noiseTex, p * (4.6 * TILE) + drift).g - 0.485) * 0.13 * soft;
  if (d < thr - 0.03) discard; // blauer Himmel: fertig
  // Licht: Dichte ein Stück und ein größeres Stück weiter zur Sonne hin – dichter dort = Schatten auf dieser Seite
  vec2 sd = normalize(sunDir.xz + vec2(0.0001));
  float near = density(p + sd * 0.16), far = density(p + sd * 0.42);
  float light = clamp(0.55 + (d - near) * 2.3 + (d - far) * 1.2 + (d - thr) * 0.45, 0.0, 1.0);
  light *= mix(1.0, 0.84, soft); // knapp unter der Schwelle des Leuchtens bleiben, sonst entstehen harte weiße Flecken
  // Gewitter: aufgewühlte Unterseite aus großen Wülsten, darauf kleinere Ballen; Wülste hängen dunkel herab,
  // dazwischen schimmert es heller durch
  float glowIn = 0.0;
  if (storm > 0.01) {
    vec2 q = p * TILE + (texture2D(noiseTex, p * (0.6 * TILE)).rg - 0.48) * 0.02;
    vec2 e = sd * 0.011;
    vec4 big0 = texture2D(noiseTex, q * 1.25), big1 = texture2D(noiseTex, q * 1.25 + e);
    vec4 fine0 = texture2D(noiseTex, q * 4.1 + 0.3), fine1 = texture2D(noiseTex, q * 4.1 + e * 1.6 + 0.3);
    float h0 = big0.r + fine0.g * 0.3, h1 = big1.r + fine1.g * 0.3;
    float tone = clamp(0.44 + (0.625 - h0) * 1.15 + (h1 - h0) * 1.5 + (big0.g - 0.48) * 0.5, 0.0, 1.0);
    tone = tone * tone * (3.0 - 2.0 * tone);
    light = mix(light, tone, storm);
    glowIn = bolt.z * exp(-dot(vPos.xz - bolt.xy, vPos.xz - bolt.xy) / 26000.0) * (0.35 + tone * 1.1);
  }
  float a;
  vec3 col;
  if (style > 0.5 && style < 1.5) {
    // gemalt: harte Kante mit dunkler Kontur, drei Tonstufen
    a = smoothstep(thr, thr + 0.012, d);
    float tone = light > 0.66 ? 1.0 : (light > 0.36 ? 0.62 : 0.3);
    col = mix(shadeCol, litCol, tone);
    float rim = 1.0 - smoothstep(thr + 0.012, thr + 0.03, d);
    col = mix(col, rimCol, rim * 0.75);
    a *= 0.96;
  } else if (style > 1.5) {
    a = smoothstep(thr, thr + 0.02, d) * 0.93;
    col = mix(shadeCol, litCol, floor(light * 4.0 + 0.5) / 4.0);
  } else {
    a = smoothstep(thr - 0.03, thr + 0.09, d) * 0.95;
    col = mix(shadeCol, litCol, light);
    // Silberrand zur Sonne
    col += litCol * 0.25 * (1.0 - smoothstep(thr, thr + 0.08, d)) * max(0.0, sunDir.y);
  }
  // dünne Stellen vor Sonne und Mond leuchten durch
  vec3 view = normalize(vPos - camPos);
  float behind = max(dot(view, sunDir), 0.0);
  float thin = 1.0 - smoothstep(thr, thr + 0.22, d);
  col += litCol * (pow(behind, 90.0) * 0.5 + pow(behind, 14.0) * 0.16) * (0.25 + thin) * (1.0 - storm);
  col = min(col, vec3(0.93, 0.925, 0.91)); // unter der Schwelle des Leuchtens: nur die Sonne selbst strahlt, nicht die ganze Wolke
  a *= 1.0 - pow(behind, 420.0) * 0.5 * (1.0 - storm);
  col += vec3(0.62, 0.7, 1.0) * glowIn;
  float dist = length(vPos.xz - camPos.xz);
  a *= 1.0 - smoothstep(mix(650.0, 260.0, storm), 1350.0, dist);
  a *= fade;
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}`;

export const CLOUD_STYLES = ['weich', 'gemalt', 'voxel'];

/** Alle Teilmuster wiederholen sich nach so vielen Einheiten: Weiter muss die Verschiebung nie wachsen */
const AROUND = 640;
/**
 * Wolken weiterschieben. s: { x, z: Musterstelle über der Kamera, drift, at: letzter Ort der Kamera }, scale: Meter je Mustereinheit.
 * Gerechnet wird ab der Kamera: Wächst das Muster beim Wetterwechsel, bleibt es über einem stehen. Früher hing die Verschiebung
 * an der Spielzeit und am Weg vom Startpunkt, dann raste bei jedem Wetterwechsel der ganze Himmel vorbei.
 */
export function driftSky(s, dt, cam, scale, windSpeed) {
  const v = 0.45 + Math.min(20, windSpeed) * 0.07, // m/s: Die Wolken sollen ziehen, nicht rennen
    wrap = (n) => ((n % AROUND) + AROUND) % AROUND;
  s.x = wrap(s.x + (v * dt + (s.at ? cam.x - s.at.x : cam.x)) / scale);
  s.z = wrap(s.z + (v * 0.25 * dt + (s.at ? cam.z - s.at.z : cam.z)) / scale);
  s.drift = (s.drift + dt * 0.0006) % 1;
  s.at = { x: cam.x, z: cam.z };
  return s;
}

export class CloudLayer {
  constructor(scene, style = 0) {
    this.scene = scene;
    this.style = style;
    Effect.ShadersStore.cloudLayerVertexShader = VS;
    Effect.ShadersStore.cloudLayerFragmentShader = FS;
    const plane = MeshBuilder.CreateGround('cloudLayer', { width: 2800, height: 2800, subdivisions: 1 }, scene);
    const m = new ShaderMaterial('cloudLayerMat', scene, 'cloudLayer', {
      attributes: ['position'],
      uniforms: ['world', 'viewProjection', 'origin', 'camPos', 'sunDir', 'litCol', 'shadeCol', 'rimCol', 'wind', 'drift', 'cover', 'fade', 'style', 'scale', 'storm', 'bolt'],
      samplers: ['noiseTex'],
      needAlphaBlending: true,
    });
    m.backFaceCulling = false;
    m.fogEnabled = false;
    bindOrigin(m, scene);
    m.setTexture('noiseTex', noiseTexture(scene));
    plane.material = m;
    plane.isPickable = false;
    plane.position.y = 120;
    plane.alphaIndex = 1; // nach Sonne, Mond und Sternen (0), vor Blitz und Regen
    this.mesh = plane;
    this.mat = m;
    this.sky = { x: 0, z: 0, drift: 0, at: null };
  }

  /**
   * Ein Bild: Ebene folgt der Kamera, Wind schiebt das Muster. L = Tageslicht 0…1, dusk = Abendrot,
   * cloud = Bewölkung 0…1, fog = Wetternebel 0…1, tint = Planetenfarbe, windSpeed in m/s.
   */
  update(dt, cam, sunDir, { L, dusk, cloud, rain = 0, storm = 0, flash = 0, bolt = null, tint, cloudTint = [1, 1, 1], fog, windSpeed = 4, depthFade = 0 }) {
    const m = this.mat;
    const scale = 105 + cloud * 75 + storm * 110;
    driftSky(this.sky, dt, cam, scale, windSpeed);
    this.mesh.position.x = Math.round(cam.x / 40) * 40;
    this.mesh.position.z = Math.round(cam.z / 40) * 40;
    // Schönwetter: kleine helle Haufenwolken · Regen: große graue Decke · Gewitter: riesige, sehr dunkle Türme
    const dark = Math.min(1, rain * 0.55 + storm * 0.45);
    const wt = new Color3(cloudTint[0], cloudTint[1], cloudTint[2]);
    let lit = Color3.Lerp(new Color3(0.16, 0.18, 0.27), new Color3(1, 0.99, 0.97), L)
      .add(new Color3(0.55, 0.28, 0.12).scale(dusk * 0.6 * (1 - dark)))
      .scale(1 - 0.35 * cloud - 0.35 * dark)
      .multiply(tint)
      .multiply(wt)
      .add(new Color3(0.85, 0.88, 1).scale(flash * 0.22));
    let shade = Color3.Lerp(new Color3(0.08, 0.09, 0.15), new Color3(0.66, 0.72, 0.82), L)
      .add(new Color3(0.3, 0.12, 0.18).scale(dusk * 0.35 * (1 - dark)))
      .scale(1 - 0.3 * cloud - 0.55 * dark)
      .multiply(tint)
      .multiply(wt)
      .add(new Color3(0.6, 0.62, 0.75).scale(flash * 0.18));
    if (storm > 0) {
      // kaltes Blaugrau statt Einheitsgrau
      const k = 0.13 + 0.87 * L,
        st = tint.multiply(wt);
      lit = Color3.Lerp(lit, new Color3(0.5, 0.56, 0.61).scale(k).multiply(st), storm);
      shade = Color3.Lerp(shade, new Color3(0.085, 0.105, 0.14).scale(k).multiply(st), storm);
    }
    m.setVector3('bolt', new Vector3(bolt?.x || 0, bolt?.z || 0, bolt?.power || 0));
    m.setVector3('camPos', cam);
    m.setVector3('sunDir', sunDir);
    m.setColor3('litCol', lit);
    m.setColor3('shadeCol', shade);
    m.setColor3('rimCol', shade.scale(0.62));
    m.setVector2('wind', new Vector2(this.sky.x, this.sky.z));
    m.setFloat('drift', this.sky.drift);
    m.setFloat('cover', Math.min(1, 0.25 + cloud * 0.85));
    m.setFloat('scale', scale);
    m.setFloat('storm', storm);
    m.setFloat('fade', (1 - Math.min(0.95, fog * 1.1)) * (1 - depthFade));
    m.setFloat('style', this.style);
    this.mesh.isVisible = depthFade < 0.99;
  }

  dispose() {
    this.mesh.dispose();
    this.mat.dispose();
  }
}
