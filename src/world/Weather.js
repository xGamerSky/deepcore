/**
 * Wetter-Darstellung (lokal): Regen- bzw. Schneefall um die Kamera, dunklere Wolken,
 * Nebel, Blitze mit Donner und Regenrauschen. Die Wetterart kommt vom Host (WeatherState).
 * Unter Tage und unter einem Dach fällt nichts; das Rauschen klingt dann gedämpft.
 *
 * Seit 0.9: Der Wind treibt Regen, Schnee und Sand schräg; Sturm wird je nach Biom zum
 * Sand- oder Schneesturm, dazu Nebel, Hitzeflimmern, Aschesturm, Xeno-Funken und Polarlicht.
 */
import { MeshBuilder, StandardMaterial, Color3, Matrix, DynamicTexture, Texture, Mesh } from '../core/babylon.js';
import { SOLID } from './BlockRegistry.js';
import { weatherDef, updateWind, windSpeed, windDir, setDaylight, windFactor } from './WeatherState.js';
import { DAY_LEN } from '../core/DayCycle.js';

/** Farbstich der Wolken je Niederschlagsart (multipliziert mit Licht und Planetenfarbe) */
const CLOUD_TINT = { rain: [1, 1, 1], snow: [1.04, 1.06, 1.1], none: [1, 1, 1], ash: [0.78, 0.68, 0.6], sand: [1.05, 0.92, 0.72], xeno: [0.85, 0.68, 1.05] };

/** Biome mit Sand statt Regen bei Sturm */
const SANDY = new Set(['desert', 'savanna', 'badlands', 'palm_coast']);
/** Aussehen des Niederschlags: Farbe, Deckkraft, Fallgeschwindigkeit, Flocke?, wie stark der Wind treibt */
const LOOK = {
  rain: { col: [0.62, 0.72, 0.86], a: 0.6, speed: 17, flake: false, drift: 0.35 },
  snow: { col: [0.95, 0.97, 1], a: 0.85, speed: 2.2, flake: true, drift: 0.55 },
  ash: { col: [0.32, 0.3, 0.29], a: 0.85, speed: 2.2, flake: true, drift: 0.6 },
  sand: { col: [0.86, 0.7, 0.45], a: 0.7, speed: 1.2, flake: true, drift: 1.1 },
  xeno: { col: [0.85, 0.4, 1], a: 0.9, speed: 1.6, flake: true, drift: 0.5 },
};
/** Nebelfarben der Wetterarten (an der Oberfläche) */
const FOG = {
  fog: new Color3(0.78, 0.8, 0.83),
  sand: new Color3(0.8, 0.62, 0.4),
  snow: new Color3(0.88, 0.92, 0.97),
  ash: new Color3(0.3, 0.25, 0.23),
  heat: new Color3(0.98, 0.82, 0.6),
  xeno: new Color3(0.55, 0.3, 0.75),
};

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
    this.fog = 0;
    this.aurora = 0;
    this.biomeId = '';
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
    const depth = g.player.cover;

    // Wind (gleich auf allen Rechnern: hängt nur von Wetterart und Spielzeit ab)
    const meta = g.state.meta;
    updateWind(dt, (meta.day || 0) * DAY_LEN + (meta.dayTime || 0));
    setDaylight(g.day ? g.day.light : 1);
    const ws = windSpeed();

    // Niederschlagsart nach Biom: Schnee in kalten Biomen, keiner in der Wüste; Sturm wird zum Sand-/Schneesturm
    this.biomeT -= dt;
    if (this.biomeT <= 0) {
      this.biomeT = 1;
      const b = g.env.biomeAt(cam.x, cam.z);
      this.biomeId = b?.id || '';
      const pw = g.planet?.weather || 'rain';
      const sandy = SANDY.has(this.biomeId);
      if (def.xeno) this.precip = 'xeno';
      else if (def.gale && pw === 'rain' && sandy) this.precip = 'sand';
      else this.precip = pw !== 'rain' ? pw : b?.snow ? 'snow' : sandy ? 'none' : 'rain';
      this.coverT = this._covered(cam.x, cam.y, cam.z) || depth > 1 ? 1 : 0;
    }
    this.cover = approach(this.cover, this.coverT, dt * 3);
    this.cloud = approach(this.cloud, def.cloud, dt / 12);
    // Sand- und Schneesturm: dichter Niederschlag, auch wenn die Wetterart wenig Regen hat
    const blizzard = def.gale && (this.precip === 'snow' || this.precip === 'sand');
    const rainTarget = this.precip === 'none' ? 0 : blizzard ? 1 : def.rain;
    this.rain = approach(this.rain, rainTarget, dt / 8);
    // Nebel: Nebelwetter, Stürme (Sand/Schnee/Asche), Hitzeflimmern, Xeno-Dunst
    let fogT = def.fog || 0,
      fogKey = 'fog';
    if (blizzard) (fogT = 0.85), (fogKey = this.precip);
    else if (def.gale && this.precip === 'ash') fogKey = 'ash';
    else if (def.heat) (fogT = 0.35), (fogKey = 'heat');
    else if (def.xeno) (fogT = 0.4), (fogKey = 'xeno');
    this.fog = approach(this.fog, fogT, dt / 10);
    if (fogT > 0) this.fogCol = FOG[fogKey];
    this.aurora = approach(this.aurora, def.aurora ? 1 : 0, dt / 15);

    // Wolken / Licht im SceneManager
    this.flash = Math.max(0, this.flash - dt * 4);
    // Wolken passen sich dem Wetter an: Gewitter dunkel und hoch aufgetürmt, Asche bräunlich, Xeno violett, Sand gelblich
    this.storm = approach(this.storm || 0, def.thunder ? 1 : def.gale ? 0.45 : 0, dt / 12);
    const ct = CLOUD_TINT[def.xeno ? 'xeno' : this.precip] || CLOUD_TINT.rain;
    this.cloudTint = (this.cloudTint || ct.slice()).map((v, i) => approach(v, ct[i], dt / 10));
    g.sceneManager.weather = { cloud: this.cloud, rain: this.rain, flash: this.flash, fog: this.fog, fogCol: this.fogCol || FOG.fog, flashCol: def.xeno ? FOG.xeno : null, storm: this.storm, cloudTint: this.cloudTint, wind: ws };
    this._updateAurora(dt, cam, depth);

    // Niederschlag
    // Schnee, Asche, Sand und Xeno-Funken fallen langsam als Flocken
    const look = LOOK[this.precip] || LOOK.rain;
    const snow = look.flake;
    if (this.precip !== this.look) {
      this.look = this.precip;
      this.snow = snow;
      this.mesh.scaling.set(snow ? 3.2 : 1, snow ? 0.15 : 1, snow ? 3.2 : 1);
      this.mat.emissiveColor = new Color3(...look.col);
      this.mat.alpha = look.a;
    }
    const show = this.rain * (1 - this.cover) * (depth <= 1 ? 1 : 0);
    const count = Math.floor(N * Math.min(1, show) * this.density);
    if (count > 0) {
      const speed = look.speed;
      // Wind treibt den Niederschlag seitlich (die Teilchen bleiben im Würfel um die Kamera)
      const wd = windDir(),
        drift = ws * look.drift * dt;
      const dxw = Math.cos(wd) * drift,
        dzw = Math.sin(wd) * drift;
      const b = this.buf;
      for (let i = 0; i < count; i++) {
        let y = this.py[i] - speed * dt;
        if (y < -H / 2) {
          y += H;
          this.px[i] = rnd(-R, R);
          this.pz[i] = rnd(-R, R);
        }
        this.py[i] = y;
        let px = this.px[i] + dxw,
          pz = this.pz[i] + dzw;
        if (px > R) px -= 2 * R;
        else if (px < -R) px += 2 * R;
        if (pz > R) pz -= 2 * R;
        else if (pz < -R) pz += 2 * R;
        this.px[i] = px;
        this.pz[i] = pz;
        let x = px, z = pz;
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
    // Windheulen ab kräftigem Wind
    g.sound.setWind?.(Math.max(0, Math.min(1, (ws - 7) / 12)) * (1 - under), this.cover > 0.5 ? 1 : 0);

    // Gewitter: Blitz + Donner (verzögert je nach Entfernung)
    if (def.thunder && this.rain > 0.5) {
      this.thunderT -= dt;
      if (this.thunderT <= 0) {
        this.thunderT = rnd(7, 22);
        const near = Math.random();
        if (depth <= 2) this.flash = (0.6 + near * 0.6) * (1 - this.cover * 0.5);
        setTimeout(() => g.sound.playFx('thunder', (0.4 + near * 0.6) * (1 - under * 0.8)), (0.3 + (1 - near) * 2.5) * 1000);
      }
    }
  }

  /** Polarlicht: wehende grüne Bänder hoch am Nachthimmel (nur bei Wetter 'aurora') */
  _updateAurora(dt, cam, depth) {
    const day = this.game.sceneManager.day;
    const night = day ? 1 - day.light : 0;
    const a = this.aurora * night * (depth <= 3 ? 1 : 0);
    if (a < 0.01) {
      if (this.auroraMesh) this.auroraMesh.isVisible = false;
      return;
    }
    if (!this.auroraMesh) this._buildAurora();
    const m = this.auroraMesh;
    m.isVisible = true;
    m.material.alpha = Math.min(1, a * 1.1);
    this.auroraT = (this.auroraT || 0) + dt;
    this.auroraTex.uOffset = (this.auroraT * 0.004) % 1;
    m.rotation.y = this.auroraT * 0.006;
  }

  _buildAurora() {
    const scene = this.game.scene;
    // Textur: senkrechte Vorhänge (unten hell, nach oben auslaufend), seitlich wellig
    const W = 512,
      Hh = 128;
    const tex = new DynamicTexture('auroraTex', { width: W, height: Hh }, scene, true);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, W, Hh);
    for (let x = 0; x < W; x++) {
      const k = x / W;
      const wide = 0.5 + 0.5 * Math.sin(k * Math.PI * 6 + Math.sin(k * Math.PI * 4) * 2);
      const fine = Math.pow(0.5 + 0.5 * Math.sin(k * Math.PI * 46 + Math.sin(k * 57) * 2), 2);
      const band = Math.min(1, Math.pow(wide, 0.9) * (0.55 + 0.45 * fine) * 1.25);
      const off = Math.sin(k * Math.PI * 6) * 10;
      for (let y = 0; y < Hh; y++) {
        const v = (Hh - y + off) / Hh; // 1 unten … 0 oben
        const fall = Math.max(0, Math.min(1, v * 1.4)) * Math.pow(Math.max(0, 1 - Math.abs(v - 0.3) * 1.3), 1.4);
        const al = band * fall;
        if (al < 0.02) continue;
        const r = Math.round(60 + 120 * Math.max(0, 0.65 - v));
        const gC = Math.round(230 - 40 * Math.max(0, 0.6 - v));
        const bC = Math.round(150 + 60 * Math.max(0, v - 0.5));
        ctx.fillStyle = `rgba(${r},${gC},${bC},${al.toFixed(3)})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    tex.update();
    tex.hasAlpha = true;
    tex.wrapU = Texture.WRAP_ADDRESSMODE;
    tex.wrapV = Texture.CLAMP_ADDRESSMODE;
    tex.uScale = 3;
    const mat = new StandardMaterial('auroraMat', scene);
    mat.disableLighting = true;
    mat.emissiveTexture = tex;
    mat.opacityTexture = tex;
    mat.backFaceCulling = false;
    mat.fogEnabled = false;
    mat.alphaMode = 1; // additiv
    const mesh = MeshBuilder.CreateCylinder('aurora', { height: 330, diameter: 1300, tessellation: 64, cap: Mesh.NO_CAP, sideOrientation: Mesh.DOUBLESIDE }, scene);
    mesh.position.y = 230;
    mesh.material = mat;
    mesh.infiniteDistance = true;
    mesh.isPickable = false;
    this.auroraMesh = mesh;
    this.auroraTex = tex;
  }

  dispose() {
    this.mesh.dispose();
    this.mat.dispose();
    this.auroraMesh?.material?.dispose();
    this.auroraTex?.dispose();
    this.auroraMesh?.dispose();
    this.game.sound.setRain?.(0, 0);
    this.game.sound.setWind?.(0, 0);
  }
}
