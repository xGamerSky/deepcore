/**
 * Flug mit der Rakete, wie ihn die Crew durch die Kabinenfenster erlebt (nur auf dem eigenen Rechner).
 *
 * Zündung → Steigflug durch die Wolkendecke → der Himmel wird schwarz, der Heimatplanet krümmt sich und fällt zurück →
 * Reiseflug → Zielplanet → Eintritt in die Lufthülle → Landung. Im All rendert die Kamera nur die Ebene SPACE_LAYER;
 * die Kabine und die Hülle aus Wolken, Rauch und Glut vor den Fenstern liegen auf allen Ebenen. Umgeschaltet wird,
 * während die Wolken alles verdecken.
 *
 * light() liefert dazu das Licht, das von draußen in die Kabine fällt (CabinModel.js).
 */
import { MeshBuilder, ShaderMaterial, Effect, Mesh, VertexData, TransformNode, Vector3, Color3 } from '../core/babylon.js';
import { planetByKey } from '../progression/PlanetManager.js';
import { Planet, SpaceSky, planetLook } from '../world/Planets.js';
import { noiseTexture } from '../world/NoiseTexture.js';
import { planetsInView } from './Rocket.js';

export const SPACE_LAYER = 0x10000000;
const NORMAL_LAYER = 0x0fffffff;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const k = clamp01((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** Sonne im All: seitlich hinter dem Zielplaneten vorbei, ihr Licht fällt schräg durch die Fenster */
const SPACE_SUN = new Vector3(-0.42, 0.42, -0.8).normalize();
/** so lange dauert der Eintritt in die Lufthülle bei der Landung (danach Landeanflug in der Welt) */
const ENTRY = 1.4;
const HOME_R = 380;
/** so gedreht liegen mittlere Breiten unter der Rakete, nicht der Pol */
const TILT = 1.2;

const SHELL_VS = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vL;
void main() { vL = position; gl_Position = viewProjection * world * vec4(position, 1.0); }`;

// Hülle vor den Fenstern: vorbeiziehende Wolken, Rauch beim Zünden, Glut beim Eintritt
const SHELL_FS = `
precision highp float;
varying vec3 vL;
uniform sampler2D noiseTex;
uniform vec3 lit, shade, flame;
uniform float cloud, smoke, fire, run, burn;
void main() {
  vec3 d = normalize(vL);
  float a = atan(d.z, d.x) / 6.2831853, h = vL.y / 3.1;
  // ganze Zahlen vor a: das Muster schließt sich hinten ohne Naht
  float n1 = texture2DLodEXT(noiseTex, vec2(a * 2.0, h * 0.2 + run * 0.16), 0.0).r;
  float n2 = texture2DLodEXT(noiseTex, vec2(a * 5.0 + 0.3, h * 0.34 + run * 0.31), 1.0).g;
  float n = n1 * 0.62 + n2 * 0.38;
  float thick = max(cloud, 0.0);
  float al = smoothstep(1.02 - thick * 1.15, 1.32 - thick * 1.15, n + 0.28) * smoothstep(0.0, 0.05, thick);
  vec3 col = mix(shade, lit, smoothstep(0.3, 0.66, n2 * 0.6 + n1 * 0.4 + h * 0.12));
  // Rauch steigt von unten auf, unten vom Triebwerk angestrahlt
  float up = smoothstep(0.75, -0.9, h - (n - 0.48) * 1.6 - smoke * 1.1 + 0.55);
  float s = up * smoke * 0.85;
  vec3 fog = mix(shade, lit, 0.35 + 0.8 * (n2 - 0.3)) * 0.72 + flame * smoothstep(0.2, -1.0, h) * (0.45 + 0.7 * n2);
  col = mix(col, fog, s * (1.0 - al));
  al = max(al, s);
  // Glut: gestreckte Schlieren, die nach oben wegziehen
  float f1 = texture2DLodEXT(noiseTex, vec2(a * 6.0, h * 0.045 - burn * 0.5), 0.0).r;
  float f2 = texture2DLodEXT(noiseTex, vec2(a * 17.0, h * 0.09 - burn * 1.1), 0.0).g;
  float f = clamp((f1 * 0.6 + f2 * 0.4 - 0.62 + fire * 0.42) * 2.6, 0.0, 1.0) * fire;
  f = max(f, fire * smoothstep(0.5, -1.0, h) * 0.75);
  vec3 hot = mix(vec3(0.85, 0.1, 0.02), vec3(1.0, 0.5, 0.12), smoothstep(0.1, 0.6, f)) ;
  hot = mix(hot, vec3(1.15, 0.92, 0.62), smoothstep(0.55, 1.0, f));
  gl_FragColor = vec4(min(col, vec3(0.93)) * al * (1.0 - f * 0.7) + hot * f * 0.95, max(al, f * 0.72));
}`;

const STREAK_VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
uniform float run, stretch;
varying vec2 vUV;
varying float vFar;
void main() {
  // Schlieren laufen in einer Säule von 120 m im Kreis
  float y = mod(position.y - run, 120.0) - 60.0;
  vec4 c = world * vec4(position.x, y, position.z, 1.0);
  vec3 side = normalize(vec3(c.z, 0.0, -c.x));
  float dist = length(c.xyz);
  c.xyz += side * uv.x * (0.012 + dist * 0.0011) + vec3(0.0, uv.y * stretch, 0.0);
  vUV = uv;
  vFar = smoothstep(62.0, 25.0, abs(y)) * smoothstep(4.0, 9.0, dist);
  gl_Position = viewProjection * c;
}`;
const STREAK_FS = `
precision highp float;
varying vec2 vUV;
varying float vFar;
uniform float power;
void main() {
  float g = exp(-vUV.x * vUV.x * 5.0) * pow(1.0 - abs(vUV.y), 1.5) * vFar * power;
  gl_FragColor = vec4(vec3(0.72, 0.86, 1.0) * g, 0.0);
}`;

function streakMesh(scene, n = 170) {
  let s = 11;
  const R = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const positions = [],
    uvs = [],
    indices = [];
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2,
      r = 7 + R() ** 0.7 * 55,
      y = R() * 120;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uvs.push(u, v);
    }
    const o = i * 4;
    indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const vd = new VertexData();
  Object.assign(vd, { positions, uvs, indices });
  const m = new Mesh('spaceStreaks', scene);
  vd.applyToMesh(m);
  return m;
}

export class RocketFlight {
  constructor(game) {
    this.game = game;
    this.root = null;
    this.active = false;
    this.planets = {};
    this.run = 0;
    this.burn = 0;
    this.warp = 0;
    /** Stärke von Wolken, Rauch und Glut vor den Fenstern, Resthimmel (air) und Dröhnen (rumble) im aktuellen Bild */
    this.now = { cloud: 0, smoke: 0, fire: 0, air: 0, rumble: 0, space: false };
  }

  build() {
    const scene = this.game.scene;
    const S = Effect.ShadersStore;
    S.rocketShellVertexShader = SHELL_VS;
    S.rocketShellFragmentShader = SHELL_FS;
    S.spaceStreakVertexShader = STREAK_VS;
    S.spaceStreakFragmentShader = STREAK_FS;
    this.root = new TransformNode('spaceRoot', scene);
    this.sky = new SpaceSky(scene, this.root, SPACE_LAYER);
    this.streaks = streakMesh(scene);
    const sm = (this.streaks.material = new ShaderMaterial('spaceStreakMat', scene, 'spaceStreak', { attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', 'run', 'stretch', 'power'], needAlphaBlending: true }));
    this.streaks.layerMask = SPACE_LAYER;
    // Zylinder um die Kabine, vor dem Rumpf und hinter dem Fensterglas
    this.shell = MeshBuilder.CreateCylinder('rocketShell', { diameter: 6.2, height: 7.4, tessellation: 48, sideOrientation: Mesh.BACKSIDE }, scene);
    const m = (this.shell.material = new ShaderMaterial('rocketShellMat', scene, 'rocketShell', { attributes: ['position'], uniforms: ['world', 'viewProjection', 'lit', 'shade', 'flame', 'cloud', 'smoke', 'fire', 'run', 'burn'], samplers: ['noiseTex'], needAlphaBlending: true }));
    m.setTexture('noiseTex', noiseTexture(scene));
    m.setVector3('flame', new Vector3(0.25, 0.5, 0.78));
    this.shell.layerMask = 0xffffffff;
    this.shell.alphaIndex = 1e6; // über Regen, Wolken und Lufthülle
    this.streaks.alphaIndex = 3;
    for (const x of [this.streaks, this.shell]) {
      x.parent = this.root;
      x.isPickable = false;
      x.alwaysSelectAsActiveMesh = true;
      x.material.fogEnabled = false;
      x.material.alphaMode = 7; // vormultiplizierte Deckkraft
    }
    sm.backFaceCulling = false;
    this.shell.setEnabled(false);
    this.show(false);
  }

  show(space) {
    this.sky.mesh.setEnabled(space);
    this.streaks.setEnabled(space);
    if (!space) for (const p of Object.values(this.planets)) p.setEnabled(false);
  }

  planet(key) {
    return (this.planets[key] ??= new Planet(this.game.scene, key, this.root, SPACE_LAYER));
  }

  /** schon im Countdown aufbauen: Texturen backen und Shader übersetzen, damit der Flug nicht ruckelt */
  prepare(...keys) {
    if (!this.root) this.build();
    for (const k of keys) if (k) this.planet(k);
  }

  /** Weltall ein/aus: die Kamera sieht dann nur noch Weltall und Kabine */
  setSpace(on) {
    if (this.active === on) return;
    this.active = on;
    this.show(on);
    const cam = this.game.scene?.activeCamera;
    if (cam) cam.layerMask = on ? SPACE_LAYER : NORMAL_LAYER;
  }

  /**
   * Ein Bild des Flugs. mode 'up': t = Sekunden seit dem Abheben (negativ im Countdown, from → to), dauert bis total.
   * mode 'down': t = Sekunden seit Beginn der Landung auf 'to'. look: Richtung des Zielplaneten (Gierwinkel), eye: Mitte der Kabine.
   * dt = 0: nur neu ausrichten (zweiter Aufruf im selben Bild).
   */
  update(mode, t, dt, { from, to, total, spaceAt, look, eye }) {
    this.prepare(mode === 'up' ? from : null, to);
    const cam = this.game.player.camera.position;
    const n = this.now;
    this.lastMode = mode;
    this.lastTo = to;
    this.lastFrom = from;
    if (mode === 'up') {
      n.space = t >= spaceAt;
      n.cloud = smooth(spaceAt - 2.1, spaceAt - 0.35, t) * (1 - smooth(spaceAt + 0.15, spaceAt + 1.7, t)) + smooth(total - 1.1, total - 0.25, t);
      n.smoke = smooth(-2.6, -0.4, t) * (1 - smooth(1.0, 2.6, t));
      n.fire = smooth(total - 3.2, total - 1.2, t) * (1 - 0.55 * smooth(total - 0.9, total, t));
      n.air = 1 - smooth(spaceAt + 0.2, spaceAt + 3, t);
      n.rumble = Math.max(smooth(-3, 0.4, t) * (1 - 0.8 * smooth(spaceAt, spaceAt + 2.5, t)), n.fire * 0.9);
    } else {
      n.space = t < ENTRY;
      n.cloud = smooth(ENTRY - 0.75, ENTRY - 0.1, t) * (1 - smooth(ENTRY + 0.2, ENTRY + 1.5, t)) + (1 - smooth(0.1, 0.55, t));
      n.fire = 0.85 * (1 - smooth(ENTRY - 0.3, ENTRY + 0.7, t));
      n.smoke = 0.8 * smooth(3.1, 4, t) * (1 - smooth(4.2, 5, t)); // bis zum Aufsetzen verzogen
      n.air = 1;
      n.rumble = t < 5 ? 0.75 : 0.75 * (1 - smooth(5, 5.6, t));
    }
    n.cloud = clamp01(n.cloud);
    this.setSpace(n.space);
    this.root.position.set(eye[0], eye[1], eye[2]);
    this.drawShell(dt, mode, t, n);
    if (!n.space) return;
    for (const k in this.planets) if (k !== from && k !== to) this.planets[k].setEnabled(false);
    const L = this.dayLight(),
      tint = planetByKey(mode === 'up' ? from : to).sky || [1, 1, 1];
    // aus der Nacht steigt man ins Sonnenlicht
    const bright = mode === 'up' ? L + (1 - L) * smooth(spaceAt + 0.5, spaceAt + 3, t) : 0.6 + 0.4 * L;
    const col = (r, g, b) => new Vector3(r * tint[0], g * tint[1], b * tint[2]).scaleInPlace(0.08 + 0.92 * bright);
    this.sky.draw(SPACE_SUN, n.air, col(0.62, 0.78, 0.92), col(0.1, 0.24, 0.52));
    // Schlieren: im Reiseflug schnell und lang, sonst kaum zu sehen
    const cruise = mode === 'up' ? smooth(spaceAt + 1.6, spaceAt + 4, t) * (1 - smooth(total - 4.6, total - 2.6, t)) : 0;
    this.warp = (this.warp + dt * (12 + 150 * cruise)) % 120;
    const m = this.streaks.material;
    m.setFloat('run', this.warp);
    m.setFloat('stretch', 0.15 + 5.5 * cruise * cruise);
    m.setFloat('power', 0.12 + 0.6 * cruise);
    if (mode === 'up') {
      const k = t - spaceAt;
      // Heimatplanet: erst nur ein gewölbter Horizont; die Rakete neigt sich, und er fällt als Kugel schräg hinter ihr zurück, bis er verschwindet
      const view = planetsInView(k, total - spaceAt);
      const alt = 4 + 3 * k * k + 6.2 * k * k * k,
        far = Math.min(HOME_R + alt, 1e5),
        scale = Math.min(1, 600 / far), // innerhalb der Sichtweite bleiben
        down = -Math.PI / 2 + 1.31 * smooth(0.6, 4.4, k),
        side = look + 0.62;
      const home = this.planet(from);
      if (view.home <= 0) home.setEnabled(false);
      else home.draw(dt, eye, cam, SPACE_SUN, [Math.sin(side) * Math.cos(down) * far * scale, Math.sin(down) * far * scale, Math.cos(side) * Math.cos(down) * far * scale], HOME_R * scale * view.home, 1 - smooth(20, 200, alt), TILT);
      // Zielplanet: taucht danach als Punkt im Seitenfenster auf und wächst
      const dest = this.planet(to);
      const q = view.dest,
        e = q * q * (3 - 2 * q);
      const el = 0.2 - 0.22 * e,
        size = 0.05 * smooth(0, 0.12, q) + 0.42 * e ** 1.6 + 0.5 * smooth(0.72, 1, q) ** 1.5; // Sinus des halben Sehwinkels
      const d = 520;
      if (q > 0 && to !== from) dest.draw(dt, eye, cam, SPACE_SUN, [Math.sin(look) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(look) * Math.cos(el) * d], d * Math.min(0.94, size), smooth(0.7, 1, q) * 0.6);
      else if (to !== from) dest.setEnabled(false);
    } else {
      // Eintritt: der Zielplanet füllt den Blick nach unten
      const alt = 26 - 15 * t;
      this.planet(to).draw(dt, eye, cam, SPACE_SUN, [0, -(HOME_R + alt), 0], HOME_R, 1, TILT);
    }
  }

  /** Helligkeit des Tages dort, wo die Rakete steht (0 = Nacht) */
  dayLight() {
    return clamp01(((this.game.sceneManager?.hemi.intensity ?? 0.75) - 0.24) / 0.45);
  }

  drawShell(dt, mode, t, n) {
    const on = n.cloud > 0.002 || n.smoke > 0.002 || n.fire > 0.002;
    this.shell.setEnabled(on);
    if (!on) return;
    // Wolken ziehen beim Steigen nach unten, beim Landen nach oben weg; Rauch quillt langsam auf
    const speed = mode === 'up' ? (t < 0 ? -0.5 : Math.min(7, 0.6 + t * 1.3)) : -Math.max(0.6, 5 - t);
    this.run = (this.run + dt * speed) % 100;
    this.burn = (this.burn + dt * 3.2) % 100;
    const L = mode === 'up' && t > 10 ? 0.9 : this.dayLight(),
      // mitten im Flug wechselt das Spiel schon zum Zielplaneten, draußen zählt noch der Start
      tint = planetByKey((mode === 'up' && this.lastFrom) || this.game.state.meta.planet || 'terra').sky || [1, 1, 1];
    const far = mode === 'up' && t > 10 ? planetLook(this.lastTo).air : null;
    const col = (r, g, b) => (far ? new Vector3(r * (0.7 + 0.3 * far[0]), g * (0.7 + 0.3 * far[1]), b * (0.7 + 0.3 * far[2])) : new Vector3(r * tint[0], g * tint[1], b * tint[2])).scaleInPlace(0.07 + 0.93 * L);
    const m = this.shell.material;
    m.setVector3('lit', col(0.93, 0.95, 0.97));
    m.setVector3('shade', col(0.56, 0.65, 0.76));
    for (const k of ['cloud', 'smoke', 'fire']) m.setFloat(k, n[k]);
    m.setFloat('run', this.run);
    m.setFloat('burn', this.burn);
  }

  /** Licht von draußen für die Kabine: Richtung und Farbe der Sonne, Himmelslicht, Schein von unten */
  light() {
    const sm = this.game.sceneManager,
      n = this.now;
    const flying = this.root && this.lastMode;
    const L = this.dayLight();
    let dir = sm.sunDirV || SPACE_SUN,
      sun = sm.sun.diffuse.scale(sm.sun.intensity * 1.35),
      sky = Color3.Lerp(new Color3(0.05, 0.07, 0.13), new Color3(0.62, 0.72, 0.82), L),
      low = Color3.Lerp(new Color3(0.02, 0.03, 0.04), new Color3(0.22, 0.22, 0.17), L);
    // fremde Himmel färben das Licht mit
    if (sm.planetTint && !n.space) {
      sky = Color3.Lerp(sky, sky.multiply(sm.planetTint), 0.6);
      low = low.multiply(sm.planetTint);
    }
    if (flying) {
      if (n.space) {
        dir = SPACE_SUN;
        const k = 1 - n.air * 0.75;
        sun = new Color3(1.35 * k, 1.3 * k, 1.2 * k);
        sky = new Color3(0.07, 0.1, 0.18).scale(1 - n.air).add(new Color3(0.4, 0.52, 0.66).scale(n.air));
        const a = planetLook(this.lastTo).air;
        low = new Color3(a[0], a[1], a[2]).scale(0.16);
      }
      const c = n.cloud;
      sun = sun.scale(1 - c);
      sky = Color3.Lerp(sky, new Color3(0.72, 0.78, 0.84).scale(n.space ? 0.9 : 0.1 + 0.9 * L), c);
      if (n.fire > 0) {
        const f = n.fire * (0.82 + 0.18 * Math.sin(this.burn * 21) * Math.sin(this.burn * 13.7));
        sky = Color3.Lerp(sky, new Color3(1.05, 0.42, 0.13), f * 0.8);
        low = Color3.Lerp(low, new Color3(1.1, 0.36, 0.08), f * 0.9);
      }
      if (n.smoke > 0) low = low.add(new Color3(0.2, 0.45, 0.8).scale(n.smoke * (0.75 + 0.25 * Math.sin(performance.now() * 0.05))));
    }
    return { dir, sun, sky, low };
  }

  stop() {
    this.lastMode = null;
    Object.assign(this.now, { cloud: 0, smoke: 0, fire: 0, air: 0, rumble: 0, space: false });
    if (!this.root) return;
    this.shell.setEnabled(false);
    this.setSpace(false);
  }

  dispose() {
    this.stop();
    if (!this.root) return;
    for (const p of Object.values(this.planets)) p.dispose();
    this.planets = {};
    this.sky.dispose();
    for (const x of [this.streaks, this.shell]) {
      x.material.dispose();
      x.dispose();
    }
    this.root.dispose();
    this.root = null;
  }
}
