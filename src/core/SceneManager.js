/**
 * Babylon-Szene, Licht, Himmel, Nebel und tiefenabhängige Atmosphäre.
 * An der Oberfläche: helles Tageslicht. Unter Tage wird Umgebungslicht schwächer
 * und die Stirnlampe des Spielers übernimmt.
 */
import { Scene, Color3, Color4, Vector3, HemisphericLight, DirectionalLight, PointLight, MeshBuilder, StandardMaterial, VertexBuffer, FreeCamera, Mesh, VertexData, DynamicTexture, Texture } from './babylon.js';
import { clamp, lerp } from './util.js';
import { dayInfo, DAY_START } from './DayCycle.js';

const SKY = new Color3(0.53, 0.78, 0.95);
const DEEP = new Color3(0.05, 0.035, 0.03);
const NIGHT = new Color3(0.035, 0.05, 0.12);
const DUSK = new Color3(0.98, 0.56, 0.36);
const MOONLIGHT = new Color3(0.55, 0.65, 1);
const SUNSET_LIGHT = new Color3(1, 0.72, 0.5);
const WHITE = new Color3(1, 1, 1);
const SKY_NIGHT = new Color3(0.07, 0.1, 0.22);
const OVERCAST = new Color3(0.52, 0.56, 0.62);

export class SceneManager {
  constructor(engine) {
    this.engine = engine;
    const scene = (this.scene = new Scene(engine));
    scene.clearColor = new Color4(SKY.r, SKY.g, SKY.b, 1);
    scene.ambientColor = new Color3(0.25, 0.25, 0.25);
    scene.skipPointerMovePicking = true;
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
      col = [];
    let seed = 1337;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 700; i++) {
      const u = rnd() * 2 - 1,
        th = rnd() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const d = new Vector3(r * Math.cos(th), Math.abs(u) * 0.95 + 0.05, r * Math.sin(th)).normalize();
      const c = d.scale(740);
      const a = Vector3.Cross(d, Math.abs(d.y) > 0.9 ? Vector3.Right() : Vector3.Up()).normalize();
      const b = Vector3.Cross(d, a).normalize();
      const sz = 1.2 + rnd() * 2.2;
      const base = pos.length / 3;
      for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const v = c.add(a.scale(sa * sz)).add(b.scale(sb * sz));
        pos.push(v.x, v.y, v.z);
        const br = 0.6 + rnd() * 0.4,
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
    vd.applyToMesh(stars);
    const sm = new StandardMaterial('starMat', scene);
    sm.disableLighting = true;
    sm.emissiveColor = Color3.White();
    sm.backFaceCulling = false;
    sm.fogEnabled = false;
    sm.alpha = 0;
    stars.material = sm;
    stars.infiniteDistance = true;
    stars.isPickable = false;
    stars.isVisible = false;
    this.stars = stars;

    const pixelTex = (name, draw) => {
      const t = new DynamicTexture(name, { width: 16, height: 16 }, scene, false, Texture.NEAREST_SAMPLINGMODE);
      const ctx = t.getContext();
      draw((x, y, c) => {
        ctx.fillStyle = c;
        ctx.fillRect(x, y, 1, 1);
      }, ctx);
      t.update(false);
      return t;
    };
    const sunTex = pixelTex('sunTex', (P, ctx) => {
      ctx.fillStyle = '#fff4b0';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(3, 3, 10, 10);
      for (let i = 0; i < 16; i++) {
        P(i, 0, '#ffd75e');
        P(i, 15, '#ffd75e');
        P(0, i, '#ffd75e');
        P(15, i, '#ffd75e');
      }
    });
    const moonTex = pixelTex('moonTex', (P, ctx) => {
      ctx.fillStyle = '#e8ecf6';
      ctx.fillRect(0, 0, 16, 16);
      for (const [x, y, w, h] of [[3, 3, 3, 3], [9, 5, 4, 3], [5, 10, 3, 3], [11, 11, 2, 2], [2, 8, 2, 1]]) {
        ctx.fillStyle = '#b9c0d2';
        ctx.fillRect(x, y, w, h);
      }
      for (let i = 0; i < 16; i++) {
        P(i, 0, '#cfd5e4');
        P(i, 15, '#cfd5e4');
        P(0, i, '#cfd5e4');
        P(15, i, '#cfd5e4');
      }
    });
    const body = (name, tex, size) => {
      const m = MeshBuilder.CreatePlane(name, { size }, scene);
      const mat = new StandardMaterial(name + 'Mat', scene);
      mat.disableLighting = true;
      mat.emissiveTexture = tex;
      mat.diffuseColor = Color3.Black();
      mat.fogEnabled = false;
      mat.backFaceCulling = false;
      m.material = mat;
      m.infiniteDistance = true;
      m.isPickable = false;
      return m;
    };
    this.sunMesh = body('sunDisc', sunTex, 70);
    this.moonMesh = body('moonDisc', moonTex, 46);
  }

  /** Sonne/Mond auf ihre Bahn setzen und zur Kamera drehen */
  placeBody(mesh, dir) {
    mesh.position.copyFrom(dir.scale(700));
    mesh.lookAt(Vector3.Zero().add(mesh.position.scale(2)));
  }

  createSky() {
    const sky = MeshBuilder.CreateSphere('sky', { diameter: 1600, segments: 16, sideOrientation: 1 }, this.scene);
    const pos = sky.getVerticesData(VertexBuffer.PositionKind);
    const cols = [];
    const top = new Color3(0.27, 0.55, 0.92),
      hor = new Color3(0.75, 0.88, 0.98);
    for (let i = 0; i < pos.length; i += 3) {
      const t = clamp(pos[i + 1] / 800, 0, 1);
      const c = Color3.Lerp(hor, top, Math.pow(t, 0.6));
      cols.push(c.r, c.g, c.b, 1);
    }
    sky.setVerticesData(VertexBuffer.ColorKind, cols);
    const m = new StandardMaterial('skyMat', this.scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.White(); // wird mit den Vertexfarben multipliziert
    m.diffuseColor = Color3.Black();
    m.backFaceCulling = false;
    m.fogEnabled = false;
    sky.material = m;
    sky.infiniteDistance = true;
    sky.isPickable = false;
    this.sky = sky;
    // Wolkendecke bei schlechtem Wetter: graue, halbtransparente Kuppel vor dem Himmel
    const oc = MeshBuilder.CreateSphere('overcast', { diameter: 1560, segments: 12, sideOrientation: 1 }, this.scene);
    const om = new StandardMaterial('overcastMat', this.scene);
    om.disableLighting = true;
    om.emissiveColor = new Color3(0.5, 0.53, 0.58);
    om.diffuseColor = Color3.Black();
    om.backFaceCulling = false;
    om.fogEnabled = false;
    om.alpha = 0;
    oc.material = om;
    oc.infiniteDistance = true;
    oc.isPickable = false;
    oc.isVisible = false;
    this.overcast = oc;
  }

  /** Atmosphäre abhängig von Tiefe, Tageszeit und Flüssigkeit vor den Augen */
  updateAtmosphere(depth, camPos, dt, eyeFluid = 0, lamp = 0, day = this.day) {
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
      density = 0.55;
    }
    this.scene.fogColor = fc;
    this.scene.clearColor.set(fc.r, fc.g, fc.b, 1);
    this.scene.fogDensity = density;
    const skyVis = t < 0.99 && !eyeFluid;
    this.sky.isVisible = skyVis;
    let skyCol = Color3.Lerp(SKY_NIGHT, WHITE, L);
    skyCol = Color3.Lerp(skyCol, DUSK, dusk * 0.45 * (1 - wc));
    skyCol = Color3.Lerp(skyCol, OVERCAST.scale(0.3 + 0.7 * L), wc * 0.75);
    if (wx.flash > 0) skyCol = Color3.Lerp(skyCol, wx.flashCol || WHITE, Math.min(1, wx.flash));
    skyCol = skyCol.multiply(this.planetTint);
    // dichter Nebel verschluckt auch den Himmel
    if (wf > 0.001) skyCol = Color3.Lerp(skyCol, fc, Math.min(1, wf * 0.9));
    const ocA = wx.cloud * 0.85;
    this.overcast.isVisible = skyVis && ocA > 0.02;
    this.overcast.material.alpha = ocA;
    this.overcast.material.emissiveColor = Color3.Lerp(OVERCAST.scale(0.12 + 0.8 * L), WHITE, Math.min(1, wx.flash * 0.8));
    this.sky.material.emissiveColor = skyCol;
    // Sterne, Sonne, Mond
    const starA = (1 - L) * (1 - t) * (1 - wc);
    this.stars.material.alpha = starA;
    this.stars.isVisible = skyVis && starA > 0.02;
    this.stars.rotation.y = day.angle * 0.25;
    this.placeBody(this.sunMesh, sunDir);
    this.placeBody(this.moonMesh, sunDir.scale(-1));
    this.sunMesh.isVisible = skyVis && sunDir.y > -0.15 && wc < 0.7 && wf < 0.6;
    this.moonMesh.isVisible = skyVis && sunDir.y < 0.15 && wc < 0.7 && wf < 0.6;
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
