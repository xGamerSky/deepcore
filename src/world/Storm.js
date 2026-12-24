/**
 * Zubehör für Regen und Gewitter: Blitze mit Verästelungen, Regenschleier in der Ferne und Aufspritzer am Boden.
 * Rein zur Darstellung – jeder Rechner würfelt seine Blitze selbst, sie richten keinen Schaden an.
 */
import { Mesh, MeshBuilder, VertexData, VertexBuffer, ShaderMaterial, StandardMaterial, DynamicTexture, Texture, Effect, Color3, Vector3 } from '../core/babylon.js';
import { SOLID, FLUID } from './BlockRegistry.js';

const rnd = (a, b) => a + Math.random() * (b - a);

const BOLT_VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vUV;
void main() { vUV = uv; gl_Position = viewProjection * world * vec4(position, 1.0); }`;

// u: quer zum Blitz (-1…1), v: Helligkeit des Astes
const BOLT_FS = `
precision highp float;
varying vec2 vUV;
uniform float power;
uniform vec3 tone;
void main() {
  float u = abs(vUV.x);
  float core = 1.0 - smoothstep(0.05, 0.12, u);
  float glow = exp(-u * u * 9.0) * 0.42 * (1.0 - smoothstep(0.75, 1.0, u));
  gl_FragColor = vec4((vec3(1.0, 1.0, 1.08) * core * 1.5 + tone * glow) * power * vUV.y, 0.0);
}`;

/** Unterkante der Wolken */
const CLOUD_Y = 122;

export class Lightning {
  constructor(scene) {
    this.scene = scene;
    this.age = 9;
    /** Ort und Stärke für das Aufleuchten in den Wolken */
    this.pos = { x: 0, z: 0 };
    this.power = 0;
  }

  /** Neuer Einschlag bei (x, z); ground = Bodenhöhe dort */
  strike(cam, x, z, ground, tone = [0.55, 0.68, 1]) {
    if (!this.mesh) this.build();
    this.pos = { x, z };
    this.age = 0;
    // zwei bis drei kurze Nachblitze
    this.pulses = [0, rnd(0.09, 0.14), rnd(0.2, 0.3)];
    const pos = [],
      uv = [],
      idx = [];
    // quer zur Blickrichtung aufspannen, dann ist das Band von hier aus immer von vorn zu sehen
    const side = new Vector3(z - cam.z, 0, -(x - cam.x)).normalize();
    const dist = Math.hypot(x - cam.x, z - cam.z);
    const wide = 2 + dist * 0.024;
    const path = (sx, sy, tx, ty, n, jitter) => {
      const P = [];
      let off = 0;
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        off = i === 0 || i === n ? 0 : off * 0.55 + rnd(-1, 1) * jitter;
        P.push([sx + (tx - sx) * k + off, sy + (ty - sy) * k + (i && i < n ? rnd(-0.3, 0.3) * ((ty - sy) / n) : 0)]);
      }
      return P;
    };
    const band = (P, w0, w1, b0, b1) => {
      for (let i = 0; i < P.length; i++) {
        const k = i / (P.length - 1),
          w = w0 + (w1 - w0) * k,
          b = b0 + (b1 - b0) * k;
        // senkrecht zum Verlauf verbreitern (in der Bildebene)
        const a = P[Math.max(0, i - 1)],
          c = P[Math.min(P.length - 1, i + 1)];
        const dx = c[0] - a[0],
          dy = c[1] - a[1],
          l = Math.hypot(dx, dy) || 1;
        for (const s of [-1, 1]) {
          const h = P[i][0] + ((-dy / l) * w * s),
            v = P[i][1] + (dx / l) * w * s;
          pos.push(side.x * h, v, side.z * h);
          uv.push(s, b);
        }
        if (i) {
          const q = pos.length / 3 - 4;
          idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
        }
      }
    };
    const lean = rnd(-26, 26);
    const main = path(lean, CLOUD_Y, 0, ground, 20, 7);
    band(main, wide, wide * 0.8, 0.9, 1);
    for (let b = 0; b < 5; b++) {
      const from = main[3 + Math.floor(Math.random() * 12)],
        dir = Math.random() < 0.5 ? -1 : 1,
        len = rnd(18, 48);
      const arm = path(from[0], from[1], from[0] + dir * len, from[1] - len * rnd(0.5, 1.1), 7, 3.5);
      band(arm, wide * 0.55, wide * 0.2, 0.7, 0);
      if (b < 2) {
        const f2 = arm[3];
        band(path(f2[0], f2[1], f2[0] + dir * len * 0.3, f2[1] - len * 0.6, 5, 2), wide * 0.35, wide * 0.1, 0.5, 0);
      }
    }
    const vd = new VertexData();
    vd.positions = pos;
    vd.uvs = uv;
    vd.indices = idx;
    vd.applyToMesh(this.mesh, true);
    this.mesh.position.set(x, 0, z);
    this.mesh.refreshBoundingInfo();
    this.mat.setColor3('tone', new Color3(...tone));
  }

  build() {
    Effect.ShadersStore.boltVertexShader = BOLT_VS;
    Effect.ShadersStore.boltFragmentShader = BOLT_FS;
    const m = (this.mat = new ShaderMaterial('boltMat', this.scene, 'bolt', { attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', 'power', 'tone'], needAlphaBlending: true }));
    m.backFaceCulling = false;
    m.fogEnabled = false;
    m.alphaMode = 7;
    this.mesh = new Mesh('bolt', this.scene);
    this.mesh.material = m;
    this.mesh.isPickable = false;
    this.mesh.isVisible = false;
  }

  update(dt) {
    this.age += dt;
    let p = 0;
    if (this.age < 0.7) for (const [i, t] of this.pulses.entries()) if (this.age >= t) p = Math.max(p, (i ? 0.75 : 1) * Math.exp(-(this.age - t) * (i === 2 ? 7 : 13)));
    this.power = p > 0.02 ? p : 0;
    if (!this.mesh) return;
    this.mesh.isVisible = this.power > 0;
    if (this.power) this.mat.setFloat('power', this.power);
  }

  dispose() {
    this.mesh?.dispose();
    this.mat?.dispose();
  }
}

/** Zwei Zylinder um die Kamera mit fallenden Streifen: Regen in der Tiefe, ohne tausende Tropfen */
export class RainVeil {
  constructor(scene) {
    const S = 512,
      tex = new DynamicTexture('rainVeilTex', { width: S, height: S }, scene, true);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * S,
        y = Math.random() * S,
        l = rnd(40, 150),
        a = rnd(0.12, 0.6);
      for (const oy of [0, -S]) {
        const g = ctx.createLinearGradient(0, y + oy, 0, y + oy + l);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.75, `rgba(255,255,255,${a})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y + oy, rnd(0.8, 1.8), l);
      }
    }
    tex.update();
    tex.hasAlpha = true;
    this.layers = [
      [11, 7, 1.5, 30, 0.55],
      [24, 9, 1.4, 34, 0.5],
    ].map(([radius, uScale, vScale, speed, alpha], i) => {
      const t = i ? tex.clone() : tex;
      t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
      t.uScale = uScale;
      t.vScale = vScale;
      const height = radius * 4.4;
      const mesh = MeshBuilder.CreateCylinder('rainVeil', { height, diameter: radius * 2, tessellation: 32, subdivisions: 6, cap: Mesh.NO_CAP, sideOrientation: Mesh.BACKSIDE }, scene);
      // oben und unten weich auslaufen
      const P = mesh.getVerticesData(VertexBuffer.PositionKind),
        c = [];
      for (let k = 1; k < P.length; k += 3) c.push(1, 1, 1, Math.min(1, (1 - Math.abs(P[k]) / (height / 2)) * 2.2));
      mesh.setVerticesData(VertexBuffer.ColorKind, c);
      mesh.hasVertexAlpha = true;
      const m = new StandardMaterial('rainVeilMat', scene);
      m.disableLighting = true;
      m.opacityTexture = t;
      m.emissiveColor = new Color3(0.72, 0.8, 0.9);
      m.fogEnabled = false;
      m.disableDepthWrite = true;
      m.alpha = 0;
      mesh.material = m;
      mesh.alphaIndex = 1e6 - i;
      mesh.isPickable = false;
      mesh.isVisible = false;
      return { mesh, m, t, alpha, rate: (speed / height) * vScale };
    });
  }

  /** amount 0…1, bright = Tageslicht, tilt = seitliche Neigung durch Wind */
  update(dt, cam, amount, bright, tiltX, tiltZ) {
    for (const l of this.layers) {
      l.mesh.isVisible = amount > 0.02;
      if (!l.mesh.isVisible) continue;
      l.t.vOffset = (l.t.vOffset + dt * l.rate) % 1;
      l.m.alpha = l.alpha * amount;
      l.m.emissiveColor.set(0.72, 0.8, 0.9).scaleInPlace(0.25 + 0.75 * bright);
      l.mesh.position.copyFrom(cam);
      l.mesh.rotation.set(Math.atan(tiltZ), 0, -Math.atan(tiltX));
    }
  }

  dispose() {
    for (const { mesh, m, t } of this.layers) {
      mesh.dispose();
      m.dispose();
      t.dispose();
    }
  }
}

const SPLASHES = 90;

/** Kleine Ringe, wo Tropfen auf Boden oder Wasser treffen */
export class Splashes {
  constructor(scene, world) {
    this.world = world;
    const tex = (this.tex = new DynamicTexture('splashTex', { width: 64, height: 64 }, scene, true));
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(32, 32, 25, 0, Math.PI * 2);
    ctx.stroke();
    tex.update();
    tex.hasAlpha = true;
    const m = (this.mat = new StandardMaterial('splashMat', scene));
    m.disableLighting = true;
    m.opacityTexture = tex;
    m.emissiveColor = new Color3(0.8, 0.88, 0.96);
    m.alpha = 0.5;
    m.disableDepthWrite = true;
    m.zOffset = -2;
    const mesh = (this.mesh = MeshBuilder.CreateGround('rainSplash', { width: 1, height: 1 }, scene));
    mesh.material = m;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    this.buf = new Float32Array(SPLASHES * 16);
    this.life = new Float32Array(SPLASHES);
    this.size = new Float32Array(SPLASHES);
    for (let i = 0; i < SPLASHES; i++) this.buf[i * 16 + 15] = 1;
    mesh.thinInstanceSetBuffer('matrix', this.buf, 16, false);
    mesh.thinInstanceCount = 0;
    mesh.isVisible = false;
  }

  /** Oberkante unter freiem Himmel in der Nähe der Kamera (oder null) */
  top(x, y, z) {
    const w = this.world,
      bx = Math.floor(x),
      bz = Math.floor(z);
    let open = 0;
    for (let yy = Math.floor(y) + 9; yy > y - 14; yy--) {
      const id = w.getBlock(bx, yy, bz);
      if (!id) {
        open++;
        continue;
      }
      if (!open) return null; // unter einem Dach
      return FLUID[id] ? (FLUID[id] === 1 ? { y: yy + 0.9, wet: true } : null) : SOLID[id] ? { y: yy + 1.015, wet: false } : null;
    }
    return null;
  }

  update(dt, cam, amount, bright) {
    const n = Math.floor(SPLASHES * amount),
      b = this.buf;
    this.mesh.isVisible = n > 0;
    this.mesh.thinInstanceCount = n;
    if (!n) return;
    this.mat.emissiveColor.set(0.8, 0.88, 0.96).scaleInPlace(0.25 + 0.75 * bright);
    for (let i = 0; i < n; i++) {
      const o = i * 16;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        const a = Math.random() * Math.PI * 2,
          r = 1 + Math.random() ** 0.7 * 12,
          x = cam.x + Math.cos(a) * r,
          z = cam.z + Math.sin(a) * r,
          t = this.top(x, cam.y, z);
        this.life[i] = rnd(0.16, 0.3);
        this.size[i] = t ? (t.wet ? rnd(0.3, 0.55) : rnd(0.1, 0.2)) : 0;
        b[o + 12] = x;
        b[o + 13] = t ? t.y : cam.y - 50;
        b[o + 14] = z;
      }
      const s = this.size[i] * (1.15 - this.life[i] * 3.2);
      b[o] = b[o + 5] = b[o + 10] = Math.max(0.001, s);
    }
    this.mesh.thinInstanceBufferUpdated('matrix');
  }

  dispose() {
    this.mesh.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}
