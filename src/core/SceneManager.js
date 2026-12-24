/**
 * Babylon-Szene, Licht, Himmel, Nebel und tiefenabhängige Atmosphäre.
 * An der Oberfläche: helles Tageslicht. Unter Tage wird Umgebungslicht schwächer
 * und die Stirnlampe des Spielers übernimmt.
 */
import { Scene, Color3, Color4, Vector3, HemisphericLight, DirectionalLight, PointLight, MeshBuilder, StandardMaterial, FreeCamera, Mesh, VertexData, VertexBuffer, DynamicTexture, ShaderMaterial, Effect } from './babylon.js';
import { clamp, lerp } from './util.js';
import { dayInfo, DAY_START } from './DayCycle.js';

const SKY = new Color3(0.53, 0.78, 0.95);
const DEEP = new Color3(0.05, 0.035, 0.03);
const NIGHT = new Color3(0.035, 0.05, 0.12);
const DUSK = new Color3(0.98, 0.56, 0.36);
const MOONLIGHT = new Color3(0.55, 0.65, 1);
const SUNSET_LIGHT = new Color3(1, 0.72, 0.5);
const WHITE = new Color3(1, 1, 1);
const OVERCAST = new Color3(0.52, 0.56, 0.62);
const ZENITH_DAY = new Color3(0.2, 0.45, 0.88);
const ZENITH_NIGHT = new Color3(0.008, 0.014, 0.05);
const DUSK_SKY = new Color3(1, 0.5, 0.25);
const SUN_LOW = new Color3(1, 0.62, 0.35);
/** Texturfilter ohne Mipmaps (sonst bleibt die Textur in WebGL schwarz) */
const BILINEAR = 2;

export class SceneManager {
  constructor(engine) {
    this.engine = engine;
    const scene = (this.scene = new Scene(engine));
    scene.clearColor = new Color4(SKY.r, SKY.g, SKY.b, 1);
    scene.ambientColor = new Color3(0.25, 0.25, 0.25);
    scene.skipPointerMovePicking = true;
    // Ausgeblendetes gar nicht erst prüfen: Babylon fragt sonst bei jedem Objekt zuerst, ob das Material bereit ist
    const list = { data: [], length: 0 };
    scene.getActiveMeshCandidates = () => {
      let n = 0;
      for (const m of scene.meshes) if (m.isEnabled()) list.data[n++] = m;
      list.data.length = list.length = n;
      return list;
    };
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = 0.006;
    scene.fogColor = SKY.clone();

    this.camera = new FreeCamera('cam', new Vector3(0, 2, 0), scene);
    this.camera.inputs.clear();
    this.camera.minZ = 0.05;
    this.camera.maxZ = 900;
    this.camera.fov = (75 * Math.PI) / 180;

    this.hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, 0.1), scene);
    this.hemi.intensity = 0.75;
    this.hemi.groundColor = new Color3(0.32, 0.27, 0.24);
    this.sun = new DirectionalLight('sun', new Vector3(-0.45, -1, -0.3), scene);
    this.sun.intensity = 0.75;
    this.headlamp = new PointLight('headlamp', new Vector3(0, 0, 0), scene);
    this.headlamp.diffuse = new Color3(1, 0.92, 0.78);
    this.headlamp.specular = Color3.Black();
    this.headlamp.range = 22;
    this.headlamp.intensity = 0;
    // Lichtpool für Fackeln & Lava (WorldFx verteilt sie auf die nächstgelegenen Quellen)
    this.poolLights = [];
    for (let i = 0; i < 4; i++) {
      const l = new PointLight('poolLight' + i, new Vector3(0, -9999, 0), scene);
      l.diffuse = new Color3(1, 0.72, 0.38);
      l.specular = Color3.Black();
      l.range = 11;
      l.intensity = 0;
      this.poolLights.push(l);
    }

    this.createSky();
    this.createCelestial();
    /** Wolkenmaterial (gehört der Umgebung, wird nachts abgedunkelt) */
    this.cloudMat = null;
    /** Wetter (von Weather.js): Bewölkung, Regen, Blitz – je 0..1 */
    this.weather = { cloud: 0, rain: 0, flash: 0 };
    /** Farbton des Planeten für Himmel und Nebel */
    this.planetTint = new Color3(1, 1, 1);
    this.day = dayInfo(DAY_START);
  }

  /** Sterne, Sonne und Mond (blockig wie in Minecraft) */
  createCelestial() {
    const scene = this.scene;
    // Sterne: kleine Quads auf einer Kugel, die zur Mitte zeigen
    const pos = [],
      idx = [],
      col = [],
      uv = [];
    let seed = 1337;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1600; i++) {
      const u = rnd() * 2 - 1,
        th = rnd() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const d = new Vector3(r * Math.cos(th), Math.abs(u) * 0.95 + 0.05, r * Math.sin(th)).normalize();
      const c = d.scale(740);
      const a = Vector3.Cross(d, Math.abs(d.y) > 0.9 ? Vector3.Right() : Vector3.Up()).normalize();
      const b = Vector3.Cross(d, a).normalize();
      const sz = 0.9 + Math.pow(rnd(), 3) * 2.6;
      const base = pos.length / 3;
      for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const v = c.add(a.scale(sa * sz)).add(b.scale(sb * sz));
        pos.push(v.x, v.y, v.z);
        uv.push((sa + 1) / 2, (sb + 1) / 2);
        const br = 0.35 + Math.pow(rnd(), 2) * 0.65,
          tint = rnd();
        col.push(br * (tint > 0.85 ? 0.8 : 1), br * 0.95, br * (tint < 0.15 ? 0.8 : 1), 1);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const stars = new Mesh('stars', scene);
    const vd = new VertexData();
    vd.positions = pos;
    vd.indices = idx;
    vd.colors = col;
    vd.uvs = uv;
    vd.applyToMesh(stars);
    const sm = new StandardMaterial('starMat', scene);
    sm.disableLighting = true;
    sm.emissiveColor = Color3.White();
    sm.backFaceCulling = false;
    // runde, weiche Sternpunkte statt Quadrate
    const dot = new DynamicTexture('starDot', { width: 32, height: 32 }, scene, false, BILINEAR);
    {
      const ctx = dot.getContext();
      const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.3, 'rgba(255,255,255,0.8)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 32, 32);
      dot.update(false);
    }
    dot.hasAlpha = true;
    sm.opacityTexture = dot;
    sm.fogEnabled = false;
    sm.alpha = 0;
    stars.material = sm;
    stars.infiniteDistance = true;
    stars.isPickable = false;
    stars.isVisible = false;
    this.stars = stars;

    // Sonne: helle Scheibe mit weichem Strahlenkranz (additiv, tönt sich bei Auf-/Untergang)
    const sunTex = new DynamicTexture('sunTex', { width: 256, height: 256 }, scene, false, BILINEAR);
    {
      const ctx = sunTex.getContext();
      // additiv: Schwarz = unsichtbar, Helligkeit fällt nach außen ab
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 256, 256);
      const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, 'rgb(255,255,250)');
      g.addColorStop(0.1, 'rgb(255,253,240)');
      g.addColorStop(0.125, 'rgb(190,170,120)');
      g.addColorStop(0.2, 'rgb(85,70,45)');
      g.addColorStop(0.4, 'rgb(28,22,14)');
      g.addColorStop(0.7, 'rgb(8,6,4)');
      g.addColorStop(1, 'rgb(0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      sunTex.update(false);
    }
    const sunMat = new StandardMaterial('sunDiscMat', scene);
    sunMat.disableLighting = true;
    sunMat.emissiveTexture = sunTex;
    sunMat.diffuseColor = Color3.Black();
    sunMat.emissiveColor = Color3.Black();
    sunMat.fogEnabled = false;
    sunMat.backFaceCulling = false;
    sunMat.alphaMode = 1; // additiv
    sunMat.alpha = 0.999;
    this.sunMesh = MeshBuilder.CreatePlane('sunDisc', { size: 260 }, scene);
    this.sunMesh.material = sunMat;
    // Tönung (Auf-/Untergang, Wolken) über Vertexfarben – Leuchttexturen lassen sich sonst nicht einfärben
    this.sunMesh.setVerticesData(VertexBuffer.ColorKind, new Array(16).fill(1), true);
    this.sunTint = new Color3(1, 1, 1);
    // Mond: Scheibe mit Kratern; die Phase wird in die Textur gezeichnet
    this.moonTex = new DynamicTexture('moonTex', { width: 128, height: 128 }, scene, false, BILINEAR);
    this.moonTex.hasAlpha = true;
    const moonMat = new StandardMaterial('moonDiscMat', scene);
    moonMat.disableLighting = true;
    moonMat.emissiveTexture = this.moonTex;
    moonMat.opacityTexture = this.moonTex;
    moonMat.diffuseColor = Color3.Black();
    moonMat.emissiveColor = Color3.Black();
    moonMat.fogEnabled = false;
    moonMat.backFaceCulling = false;
    this.moonMesh = MeshBuilder.CreatePlane('moonDisc', { size: 80 }, scene);
    this.moonMesh.material = moonMat;
    this.moonPhase = -1;
    this.drawMoon(0.5);
    for (const m of [this.sunMesh, this.moonMesh]) {
      m.infiniteDistance = true;
      m.isPickable = false;
    }

  }

  /** Mond mit Phase zeichnen (0 = Neumond, 0.5 = Vollmond) */
  drawMoon(phase) {
    const q = Math.round(phase * 16) / 16;
    if (q === this.moonPhase) return;
    this.moonPhase = q;
    const ctx = this.moonTex.getContext();
    const S = 128,
      R = 52,
      C = 64;
    ctx.clearRect(0, 0, S, S);
    // Lichthof
    const halo = ctx.createRadialGradient(C, C, R * 0.9, C, C, 64);
    halo.addColorStop(0, 'rgba(190,210,255,0.22)');
    halo.addColorStop(1, 'rgba(190,210,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, S, S);
    // beleuchtete Fläche mit Kratern
    ctx.save();
    ctx.beginPath();
    ctx.arc(C, C, R, 0, Math.PI * 2);
    ctx.clip();
    const body = ctx.createRadialGradient(C - 14, C - 14, 4, C, C, R);
    body.addColorStop(0, '#f6f7fb');
    body.addColorStop(1, '#c9cfdd');
    ctx.fillStyle = body;
    ctx.fillRect(0, 0, S, S);
    for (const [x, y, r, a] of [[48, 46, 13, 0.3], [80, 58, 9, 0.28], [58, 82, 11, 0.24], [86, 86, 6, 0.3], [40, 70, 5, 0.25], [70, 36, 6, 0.22], [95, 70, 4, 0.25], [62, 62, 4, 0.18]]) {
      ctx.fillStyle = `rgba(120,128,150,${a})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${a * 0.5})`;
      ctx.beginPath();
      ctx.arc(x + r * 0.25, y + r * 0.25, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Schatten der Phase: Terminator als Ellipse
    const k = Math.cos(q * Math.PI * 2); // 1 Neumond … -1 Vollmond
    if (k > -0.98) {
      ctx.fillStyle = 'rgba(14,20,40,0.93)';
      ctx.beginPath();
      const waxing = q < 0.5;
      // dunkle Hälfte
      ctx.arc(C, C, R + 1, waxing ? Math.PI / 2 : -Math.PI / 2, waxing ? (Math.PI * 3) / 2 : Math.PI / 2);
      // Terminator
      ctx.ellipse(C, C, Math.abs(k) * (R + 1), R + 1, 0, waxing ? (Math.PI * 3) / 2 : Math.PI / 2, waxing ? Math.PI / 2 : (Math.PI * 3) / 2, k < 0);
      ctx.fill();
    }
    ctx.restore();
    this.moonTex.update(false);
  }

  /** Sonne/Mond auf ihre Bahn setzen und zur Kamera drehen */
  placeBody(mesh, dir) {
    mesh.position.copyFrom(dir.scale(700));
    mesh.lookAt(Vector3.Zero().add(mesh.position.scale(2)));
  }

  /** Himmelskuppel als Shader: Farbverlauf, Sonnenhalo, Morgen-/Abendrot zur Sonne hin, Schleierwolken, Milchstraße */
  createSky() {
    Effect.ShadersStore.skyVertexShader = SKY_VS;
    Effect.ShadersStore.skyFragmentShader = SKY_FS;
    const sky = MeshBuilder.CreateSphere('sky', { diameter: 1600, segments: 24, sideOrientation: 1 }, this.scene);
    const m = new ShaderMaterial('skyMat', this.scene, 'sky', {
      attributes: ['position'],
      uniforms: ['world', 'viewProjection', 'sunDir', 'zenith', 'horizon', 'duskCol', 'dusk', 'night', 'haze', 'overcastCol', 'overcast', 'fogCol', 'fogMix', 'time', 'cirrus', 'milky', 'sunGlow', 'moonGlow'],
    });
    m.backFaceCulling = false;
    m.fogEnabled = false;
    sky.material = m;
    sky.infiniteDistance = true;
    sky.isPickable = false;
    this.sky = sky;
    this.skyTime = 0;
  }

  /** Atmosphäre abhängig von Tiefe, Tageszeit und Flüssigkeit vor den Augen */
  updateAtmosphere(depth, camPos, dt, eyeFluid = 0, lamp = 0, day = this.day, lavaproof = false) {
    this.day = day;
    const t = clamp((depth - 3) / 25, 0, 1);
    const L = day.light,
      dusk = day.dusk * (1 - t);
    // Himmels-/Nebelfarbe an der Oberfläche
    const wx = this.weather;
    const wc = wx.cloud * (1 - t);
    let surf = Color3.Lerp(NIGHT, SKY, L);
    surf = Color3.Lerp(surf, DUSK, dusk * 0.5 * (1 - wc * 0.7));
    surf = Color3.Lerp(surf, OVERCAST.scale(0.25 + 0.75 * L), wc * 0.7).multiply(this.planetTint);
    // Sonne bzw. Mond als Richtungslicht
    const sunDir = new Vector3(Math.cos(day.angle), Math.sin(day.angle), 0.32).normalize();
    const up = sunDir.y > -0.05;
    const lightDir = up ? sunDir : sunDir.scale(-1);
    this.sun.direction.set(-lightDir.x, -Math.max(0.3, lightDir.y), -lightDir.z);
    this.sun.diffuse = up ? Color3.Lerp(WHITE, SUNSET_LIGHT, dusk) : MOONLIGHT;
    const sunI = up ? 0.75 * smoothUp(sunDir.y) : 0.16 * smoothUp(-sunDir.y);
    this.sun.intensity = lerp(sunI * (1 - wc * 0.7), 0.0, t);
    this.hemi.intensity = lerp(lerp(0.24, 0.75, L) * (1 - wc * 0.25), 0.06, t) + wx.flash * 1.4 * (1 - t);
    this.hemi.diffuse = Color3.Lerp(MOONLIGHT, WHITE, L);
    // Stirnlampe: unter Tage immer, an der Oberfläche nachts
    const under = clamp((depth - 1) / 8, 0, 1);
    this.headlamp.intensity = Math.max(lerp(0, lamp ? 1.7 : 1.25, under), (1 - L) * (lamp ? 1.1 : 0.8));
    this.headlamp.range = lamp ? 34 : 22;
    this.headlamp.position.copyFrom(camPos);
    let fc = Color3.Lerp(surf, DEEP, t);
    let density = lerp(lerp(0.012, 0.006, L) + wc * 0.004 + wx.rain * 0.009, 0.045, t);
    // Wetter-Nebel (Nebel, Sand-/Schneesturm, Asche, Hitze): nur an der Oberfläche
    const wf = (wx.fog || 0) * (1 - t);
    if (wf > 0.001) {
      fc = Color3.Lerp(fc, wx.fogCol.scale(0.2 + 0.8 * L).multiply(this.planetTint), Math.min(1, wf * 0.85));
      density += wf * 0.05;
    }
    if (eyeFluid === 1) {
      fc = Color3.Lerp(new Color3(0.1, 0.3, 0.62).scale(0.35 + 0.65 * L), new Color3(0.02, 0.06, 0.16), t);
      density = 0.11;
    } else if (eyeFluid === 2) {
      fc = new Color3(0.95, 0.35, 0.05);
      density = lavaproof ? 0.14 : 0.55; // mit Lava-Schutz sieht man weiter
    }
    this.scene.fogColor = fc;
    this.scene.clearColor.set(fc.r, fc.g, fc.b, 1);
    this.scene.fogDensity = density;
    const skyVis = t < 0.99 && !eyeFluid;
    this.sky.isVisible = skyVis;
    // Himmel: Horizont = Nebelfarbe (ferne Landschaft geht nahtlos über), Zenit tiefer
    let zen = Color3.Lerp(ZENITH_NIGHT, ZENITH_DAY, L);
    zen = Color3.Lerp(zen, OVERCAST.scale(0.25 + 0.65 * L), wc * 0.75);
    let hor = surf.clone();
    if (wx.flash > 0) {
      const fl = wx.flashCol || WHITE;
      zen = Color3.Lerp(zen, fl, Math.min(1, wx.flash));
      hor = Color3.Lerp(hor, fl, Math.min(1, wx.flash));
    }
    zen = zen.multiply(this.planetTint);
    this.skyTime += dt;
    // für den Wasser-Shader
    this.sunDirV = up ? sunDir : sunDir.scale(-1);
    this.skyZen = skyVis ? zen : fc;
    this.skyHor = skyVis ? Color3.Lerp(hor, fc, Math.min(1, wf * 0.9)) : fc;
    if (skyVis) {
      const m = this.sky.material;
      m.setVector3('sunDir', sunDir);
      m.setColor3('zenith', zen);
      m.setColor3('horizon', hor);
      m.setColor3('duskCol', DUSK_SKY.multiply(this.planetTint));
      m.setFloat('dusk', day.dusk * (1 - wc * 0.8));
      m.setFloat('night', 1 - L);
      m.setFloat('haze', 1 - wc);
      m.setColor3('overcastCol', OVERCAST.scale(0.12 + 0.8 * L).multiply(this.planetTint));
      m.setFloat('overcast', wx.cloud * 0.85);
      m.setColor3('fogCol', fc);
      m.setFloat('fogMix', Math.min(1, wf * 0.9));
      m.setFloat('time', this.skyTime);
      m.setFloat('cirrus', (1 - wx.cloud) * (this.skyDetail ?? 1));
      m.setFloat('milky', (1 - L) * (1 - wc) * (this.skyDetail ?? 1));
      m.setFloat('sunGlow', smoothUp(sunDir.y + 0.12) * (1 - wc * 0.85) * (1 - Math.min(1, wf)));
      m.setFloat('moonGlow', smoothUp(-sunDir.y + 0.12) * (1 - wc) * (1 - Math.min(1, wf)) * 0.6);
    }
    // Sterne, Sonne, Mond
    const starA = (1 - L) * (1 - t) * (1 - wc);
    this.stars.material.alpha = starA;
    this.stars.isVisible = skyVis && starA > 0.02;
    this.stars.rotation.y = day.angle * 0.25;
    this.placeBody(this.sunMesh, sunDir);
    const moonDir = new Vector3(-sunDir.x, -sunDir.y, sunDir.z * 0.6 + 0.15).normalize();
    this.placeBody(this.moonMesh, moonDir);
    this.drawMoon(this.moonCycle ?? 0.5);
    const bodyVis = (1 - Math.min(1, wc * 1.3)) * (1 - Math.min(1, wf * 1.6));
    this.sunVis = bodyVis * (1 - t) * (up ? 1 : 0.25);
    this.sunMesh.isVisible = skyVis && sunDir.y > -0.15 && bodyVis > 0.02;
    const tint = Color3.Lerp(WHITE, SUN_LOW, Math.min(1, day.dusk * 1.2)).scale(bodyVis);
    if (!tint.equalsWithEpsilon(this.sunTint, 0.004)) {
      this.sunTint = tint;
      const c = [];
      for (let i = 0; i < 4; i++) c.push(tint.r, tint.g, tint.b, 1);
      this.sunMesh.updateVerticesData(VertexBuffer.ColorKind, c);
    }
    this.moonMesh.isVisible = skyVis && moonDir.y > -0.15 && bodyVis > 0.02;
    this.moonMesh.material.alpha = bodyVis * clamp(1 - L * 0.55, 0, 1);
    this.cloudLayer?.update(dt, camPos, up ? sunDir : sunDir.scale(-1), { L, dusk: day.dusk, cloud: wx.cloud, rain: wx.rain || 0, storm: wx.storm || 0, flash: wx.flash || 0, cloudTint: wx.cloudTint, fog: wf, tint: this.planetTint, windSpeed: wx.wind ?? 4, depthFade: t });
    if (this.cloudMat) {
      const cc = Color3.Lerp(new Color3(0.12, 0.14, 0.22), new Color3(0.85, 0.87, 0.9), L).add(DUSK.scale(dusk * 0.25));
      this.cloudMat.emissiveColor = Color3.Lerp(cc, cc.scale(0.45), wx.cloud);
      this.cloudMat.diffuseColor = WHITE.scale(1 - 0.65 * wx.cloud);
      // im dichten Nebel verschwinden die Wolken
      this.cloudMat.alpha = (0.88 + wx.cloud * 0.1) * (1 - Math.min(0.92, wf * 1.1));
    }
  }
}

function smoothUp(y) {
  const x = clamp(y / 0.25, 0, 1);
  return x * x * (3 - 2 * x);
}

// ---------------------------------------------------------------- Himmels-Shader
const SKY_VS = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = viewProjection * world * vec4(position, 1.0);
}`;

const SKY_FS = `
precision highp float;
varying vec3 vDir;
uniform vec3 sunDir, zenith, horizon, duskCol, overcastCol, fogCol;
uniform float dusk, night, haze, overcast, fogMix, time, cirrus, milky, sunGlow, moonGlow;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.0, 9.0); a *= 0.5; }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float up = max(h, 0.0);
  vec3 col = mix(horizon, zenith, pow(up, 0.5));
  if (h < 0.0) col = mix(horizon, horizon * 0.6, clamp(-h * 3.0, 0.0, 1.0));

  // Morgen-/Abendrot: Band am Horizont, am stärksten in Richtung Sonne
  vec2 hd = normalize(d.xz + 1e-5), hs = normalize(sunDir.xz + 1e-5);
  float toward = dot(hd, hs) * 0.5 + 0.5;
  float band = exp(-abs(h - 0.02) * 7.0);
  col = mix(col, duskCol, clamp(dusk * band * (0.25 + 0.75 * toward * toward), 0.0, 1.0) * 0.85);
  // zarter Violett-Ton über dem Rot
  col = mix(col, vec3(0.45, 0.32, 0.6) * (0.4 + 0.6 * (1.0 - night)), dusk * exp(-abs(h - 0.22) * 6.0) * 0.25 * haze);

  // Sonnen- und Mondhof
  float sd = max(dot(d, sunDir), 0.0);
  col += vec3(1.0, 0.85, 0.6) * (pow(sd, 6.0) * 0.18 + pow(sd, 48.0) * 0.35) * sunGlow * (0.6 + 0.4 * dusk) * haze;
  float md = max(dot(d, -sunDir), 0.0);
  col += vec3(0.55, 0.65, 0.95) * pow(md, 24.0) * 0.12 * moonGlow;

  // Milchstraße (nachts): helles, fleckiges Band quer über den Himmel
  if (milky > 0.01 && h > -0.05) {
    vec3 n = normalize(vec3(0.35, 0.25, 0.9));
    float off = dot(d, n);
    float m = exp(-off * off * 18.0);
    float dust = fbm(vec2(atan(d.z, d.x) * 3.0, d.y * 6.0) * 2.0);
    float dark = smoothstep(0.45, 0.7, fbm(vec2(atan(d.z, d.x) * 5.0 + 3.0, d.y * 9.0)));
    col += vec3(0.55, 0.6, 0.85) * m * (0.35 + 0.65 * dust) * (1.0 - 0.6 * dark * m) * 0.16 * milky * smoothstep(-0.05, 0.25, h);
  }

  // Schleierwolken weit oben (ziehen langsam)
  if (cirrus > 0.01 && h > 0.02) {
    vec2 uv = d.xz / (h + 0.12) * 1.6 + vec2(time * 0.004, time * 0.0015);
    float c = fbm(uv * vec2(1.0, 3.0));
    c = smoothstep(0.52, 0.85, c) * smoothstep(0.02, 0.25, h) * cirrus;
    vec3 cc = mix(vec3(0.95, 0.96, 1.0), duskCol * 1.1, dusk * 0.8) * (0.18 + 0.82 * (1.0 - night));
    col = mix(col, cc, c * 0.45);
  }

  col = mix(col, overcastCol, overcast);
  col = mix(col, fogCol, fogMix);
  // gegen Farbstufen im Verlauf
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;
