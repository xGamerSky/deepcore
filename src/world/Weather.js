/**
 * Wetter-Darstellung (lokal): Regen- bzw. Schneefall um die Kamera, dunklere Wolken,
 * Nebel, Blitze mit Donner und Regenrauschen. Die Wetterart kommt vom Host (WeatherState).
 * Unter Tage und unter einem Dach fällt nichts; das Rauschen klingt dann gedämpft.
 */
import { MeshBuilder, StandardMaterial, Color3, Matrix } from '../core/babylon.js';
import { SOLID } from './BlockRegistry.js';
import { weatherDef } from './WeatherState.js';

const N = 900;
const R = 13; // halbe Kantenlänge des Niederschlags-Würfels
const H = 20;
const rnd = (a, b) => a + Math.random() * (b - a);
const approach = (v, t, rate) => v + (t - v) * Math.min(1, rate);

export class Weather {
  constructor(game) {
    this.game = game;
    const scene = game.scene;
    // Regen: dünne Striche · Schnee: kleine Flocken (gleiche Instanzen, anders skaliert)
    const mat = new StandardMaterial('rainMat', scene);
    mat.disableLighting = true;
    mat.emissiveColor = new Color3(0.62, 0.72, 0.86);
    mat.alpha = 0.6;
    mat.fogEnabled = true;
    this.mat = mat;
    this.mesh = MeshBuilder.CreateBox('rain', { width: 0.035, height: 0.6, depth: 0.035 }, scene);
    this.mesh.material = mat;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.buf = new Float32Array(N * 16);
    this.px = new Float32Array(N);
    this.py = new Float32Array(N);
    this.pz = new Float32Array(N);
    this.ph = new Float32Array(N);
    const m = Matrix.Identity();
    for (let i = 0; i < N; i++) {
      m.copyToArray(this.buf, i * 16);
      this.px[i] = rnd(-R, R);
      this.py[i] = rnd(-H / 2, H / 2);
      this.pz[i] = rnd(-R, R);
      this.ph[i] = Math.random() * 6.28;
    }
    this.mesh.thinInstanceSetBuffer('matrix', this.buf, 16, false);
    this.mesh.thinInstanceCount = 0;
    this.mesh.doNotSyncBoundingInfo = true;
    this.seeded = false;
    this.snow = false;

    this.cloud = 0;
    this.rain = 0;
    this.cover = 0; // 1 = unter Dach / unter Tage
    this.coverT = 0;
    this.thunderT = rnd(8, 18);
    this.flash = 0;
    this.biomeT = 0;
    this.precip = 'rain';
    /** Anteil der Regentropfen (Grafikqualität) */
    this.density = 1;
  }

  /** Hat die Kamera freien Himmel über sich? */
  _covered(x, y, z) {
    const w = this.game.state.world;
    const env = this.game.env;
    const bx = Math.floor(x), bz = Math.floor(z);
    for (let yy = Math.floor(y) + 1; yy < Math.floor(y) + 40; yy++) {
      if (SOLID[w.getBlock(bx, yy, bz)] || env.isSolid(bx, yy, bz)) return true;
    }
    return false;
  }

  update(dt) {
    const g = this.game;
    const cam = g.sceneManager.camera.position;
    const def = weatherDef();
    const depth = g.player.depth;

    // Niederschlagsart nach Biom: Schnee in kalten Biomen, keiner in der Wüste
    this.biomeT -= dt;
    if (this.biomeT <= 0) {
      this.biomeT = 1;
      const b = g.env.biomeAt(cam.x, cam.z);
      const pw = g.planet?.weather || 'rain';
      this.precip = pw !== 'rain' ? pw : b?.snow ? 'snow' : b?.id === 'desert' || b?.id === 'savanna' ? 'none' : 'rain';
      this.coverT = this._covered(cam.x, cam.y, cam.z) || depth > 1 ? 1 : 0;
    }
    this.cover = approach(this.cover, this.coverT, dt * 3);
    this.cloud = approach(this.cloud, def.cloud, dt / 12);
    const rainTarget = this.precip === 'none' ? 0 : def.rain;
    this.rain = approach(this.rain, rainTarget, dt / 8);

    // Wolken / Licht im SceneManager
    this.flash = Math.max(0, this.flash - dt * 4);
    g.sceneManager.weather = { cloud: this.cloud, rain: this.rain, flash: this.flash };

    // Niederschlag
    // Schnee und Asche fallen langsam als Flocken
    const snow = this.precip === 'snow' || this.precip === 'ash';
    if (this.precip !== this.look) {
      this.look = this.precip;
      this.snow = snow;
      this.mesh.scaling.set(snow ? 3.2 : 1, snow ? 0.15 : 1, snow ? 3.2 : 1);
      this.mat.emissiveColor = this.precip === 'ash' ? new Color3(0.32, 0.3, 0.29) : snow ? new Color3(0.95, 0.97, 1) : new Color3(0.62, 0.72, 0.86);
      this.mat.alpha = snow ? 0.85 : 0.6;
    }
    const show = this.rain * (1 - this.cover) * (depth <= 1 ? 1 : 0);
    const count = Math.floor(N * Math.min(1, show) * this.density);
    if (count > 0) {
      const speed = snow ? 2.2 : 17;
      const b = this.buf;
      for (let i = 0; i < count; i++) {
        let y = this.py[i] - speed * dt;
        if (y < -H / 2) {
          y += H;
          this.px[i] = rnd(-R, R);
          this.pz[i] = rnd(-R, R);
        }
        this.py[i] = y;
        let x = this.px[i], z = this.pz[i];
        if (snow) {
          this.ph[i] += dt * 1.5;
          x += Math.sin(this.ph[i]) * 0.4;
          z += Math.cos(this.ph[i] * 0.8) * 0.4;
        }
        const o = i * 16;
        b[o + 12] = cam.x + x;
        b[o + 13] = cam.y + y;
        b[o + 14] = cam.z + z;
      }
      this.mesh.thinInstanceBufferUpdated('matrix');
    }
    this.mesh.thinInstanceCount = count;
    this.mesh.isVisible = count > 0;

    // Regenrauschen (gedämpft unter Dach, verschwindet tief unter Tage)
    const under = Math.min(1, depth / 12);
    const rainSnd = snow ? 0 : this.rain * (1 - under);
    g.sound.setRain?.(rainSnd, this.cover > 0.5 ? 1 : 0);

    // Gewitter: Blitz + Donner (verzögert je nach Entfernung)
    if (def.thunder && this.rain > 0.5) {
      this.thunderT -= dt;
      if (this.thunderT <= 0) {
        this.thunderT = rnd(7, 22);
        const near = Math.random();
        if (depth <= 2) this.flash = 0.6 + near * 0.6;
        setTimeout(() => g.sound.playFx('thunder', (0.4 + near * 0.6) * (1 - under * 0.8)), (0.3 + (1 - near) * 2.5) * 1000);
      }
    }
  }

  dispose() {
    this.mesh.dispose();
    this.mat.dispose();
    this.game.sound.setRain?.(0, 0);
  }
}
