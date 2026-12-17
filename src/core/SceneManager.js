/**
 * Babylon-Szene, Licht, Himmel, Nebel und tiefenabhängige Atmosphäre.
 * An der Oberfläche: helles Tageslicht. Unter Tage wird Umgebungslicht schwächer
 * und die Stirnlampe des Spielers übernimmt.
 */
import { Scene, Color3, Color4, Vector3, HemisphericLight, DirectionalLight, PointLight, MeshBuilder, StandardMaterial, VertexBuffer, FreeCamera } from '@babylonjs/core';
import { clamp, lerp } from './util.js';

const SKY = new Color3(0.53, 0.78, 0.95);
const DEEP = new Color3(0.05, 0.035, 0.03);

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
  }

  /** Atmosphäre abhängig von der Tiefe des Spielers */
  updateAtmosphere(depth, camPos, dt, eyeFluid = 0, lamp = 0) {
    const t = clamp((depth - 3) / 25, 0, 1);
    this.hemi.intensity = lerp(0.75, 0.06, t);
    this.sun.intensity = lerp(0.75, 0.0, t);
    // Grubenlampe (Ausrüstung): heller und weiter
    this.headlamp.intensity = lerp(0, lamp ? 1.7 : 1.25, clamp((depth - 1) / 8, 0, 1));
    this.headlamp.range = lamp ? 34 : 22;
    this.headlamp.position.copyFrom(camPos);
    let fc = Color3.Lerp(SKY, DEEP, t);
    let density = lerp(0.006, 0.045, t);
    if (eyeFluid === 1) {
      fc = Color3.Lerp(new Color3(0.1, 0.3, 0.62), new Color3(0.02, 0.06, 0.16), t);
      density = 0.11;
    } else if (eyeFluid === 2) {
      fc = new Color3(0.95, 0.35, 0.05);
      density = 0.55;
    }
    this.scene.fogColor = fc;
    this.scene.clearColor.set(fc.r, fc.g, fc.b, 1);
    this.scene.fogDensity = density;
    this.sky.isVisible = t < 0.99 && !eyeFluid;
  }
}
