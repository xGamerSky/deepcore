/**
 * Bühne und Fotostudio des Charakter-Editors:
 *  - Stage   die drehbare Figur in der Umkleide (Spind, Werkbank, Warnstreifen-Podest, Deckenlampe)
 *  - Studio  rendert kleine Vorschaubilder der eigenen Figur (Kacheln, Porträt im Hauptmenü)
 */
import { Engine, Scene, FreeCamera, HemisphericLight, DirectionalLight, PointLight, Vector3, Color3, Color4, MeshBuilder, StandardMaterial, DynamicTexture, Texture, TransformNode, Vector4 } from '../core/babylon.js';
import { closePreview } from '../core/LargeWorld.js';
import { buildAvatar, animateAvatar, sanitizeLook } from '../player/AvatarModel.js';
import { buildPainted, ground } from '../player/AvatarPaint.js';
import { EXTRA_KINDS, PaintedAnimal, shade } from '../world/AnimalPaint.js';
import { MODELS } from '../world/AnimalModels.js';
import { PET_SPECIES } from '../world/Animals.js';

// ------------------------------------------------------------------ Umkleide
const line = (ctx, col, x, y, w, h) => {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
};
const rivets = (ctx, W, H, ppm, c, m = 0.07) => {
  const r = Math.max(1.5, ppm * 0.018);
  for (const u of [m, 1 - m])
    for (const v of [m, 1 - m]) {
      line(ctx, shade(c, 0.55), u * W - r, v * H - r, r * 2.2, r * 2.4);
      line(ctx, shade(c, 1.35), u * W - r, v * H - r, r * 1.6, r * 1.6);
    }
};
EXTRA_KINDS.set('wall', (ctx, W, H, face, ppm, R, p) => {
  const c = p[6];
  ground(ctx, W, H, face, ppm, R, c, 0.07, 1.6);
  const e = ppm * 0.05;
  ctx.strokeStyle = shade(c, 0.66, 0.8);
  ctx.lineWidth = Math.max(1, ppm * 0.014);
  ctx.strokeRect(e * 1.9, e * 1.9, W - e * 3.8, H - e * 3.8);
  rivets(ctx, W, H, ppm, c);
});
EXTRA_KINDS.set('wood', (ctx, W, H, face, ppm, R, p) => {
  const c = p[6];
  ground(ctx, W, H, face, ppm, R, c, 0.1, 1.3);
  const flat = W > H;
  for (let i = 0; i < 14; i++) {
    const q = R() * (flat ? H : W),
      a = R() * (flat ? W : H) * 0.7,
      l = (flat ? W : H) * (0.15 + R() * 0.35);
    ctx.fillStyle = shade(c, R() < 0.6 ? 0.72 : 1.25, 0.5);
    if (flat) ctx.fillRect(a, q, l, Math.max(1, ppm * 0.009));
    else ctx.fillRect(q, a, Math.max(1, ppm * 0.009), l);
  }
  if (p[7].d === 'crate' && face !== 'top' && face !== 'bottom') {
    // Kiste: Rahmen und Schrägbrett
    const b = W * 0.14;
    ctx.strokeStyle = shade(c, 0.55, 0.9);
    ctx.lineWidth = b * 1.25;
    ctx.beginPath();
    ctx.moveTo(b, H - b);
    ctx.lineTo(W - b, b);
    ctx.stroke();
    ctx.strokeStyle = shade(c, 1.16);
    ctx.lineWidth = b * 0.95;
    ctx.stroke();
    for (const [x, y, w, h] of [[0, 0, W, b], [0, H - b, W, b], [0, 0, b, H], [W - b, 0, b, H]]) {
      line(ctx, shade(c, 0.55), x, y, w, h);
      line(ctx, shade(c, 1.12), x + 1.5, y + 1.5, w - 3, h - 3);
    }
    rivets(ctx, W, H, ppm, '#8b929c', 0.07);
  }
});
EXTRA_KINDS.set('locker', (ctx, W, H, face, ppm, R, p) => {
  const c = p[6];
  ground(ctx, W, H, face, ppm, R, c, 0.06, 1.6);
  if (face !== 'front') return;
  ctx.strokeStyle = shade(c, 0.55, 0.9);
  ctx.lineWidth = Math.max(1, ppm * 0.02);
  ctx.strokeRect(W * 0.08, H * 0.03, W * 0.84, H * 0.94);
  for (const v of [0.1, 0.82]) for (let i = 0; i < 4; i++) {
    line(ctx, shade(c, 0.42), W * 0.26, H * (v + i * 0.026), W * 0.48, H * 0.012);
    line(ctx, shade(c, 1.3), W * 0.26, H * (v + i * 0.026 + 0.012), W * 0.48, H * 0.004);
  }
  line(ctx, shade(c, 0.4), W * 0.74, H * 0.46, W * 0.1, H * 0.11);
  line(ctx, '#d3dae1', W * 0.765, H * 0.475, W * 0.05, H * 0.08);
  line(ctx, '#e8b23c', W * 0.2, H * 0.27, W * 0.22, H * 0.055);
});

/** Mauerwerk der Rüstkammer: versetzte Steine mit dunklen Fugen */
EXTRA_KINDS.set('stones', (ctx, W, H, face, ppm, R, p) => {
  const c = p[6],
    h = ppm * 0.215,
    f = Math.max(1.5, ppm * 0.014);
  ctx.fillStyle = shade(c, 0.45);
  ctx.fillRect(-3, -3, W + 6, H + 6);
  for (let j = 0; j * h < H; j++)
    for (let x = -(j % 2) * h * 0.9 - R() * h * 0.2; x < W; ) {
      const w = h * (1.5 + R() * 0.7),
        t = 0.86 + R() * 0.26;
      line(ctx, shade(c, t), x + f, j * h + f, w - f * 2, h - f * 2);
      line(ctx, shade(c, t * 1.2, 0.7), x + f, j * h + f, w - f * 2, f * 1.3);
      line(ctx, shade(c, t * 0.72, 0.6), x + f, (j + 1) * h - f * 2.6, w - f * 2, f * 1.6);
      for (let i = 0; i < 4; i++) line(ctx, shade(c, R() < 0.5 ? 0.75 : 1.2, 0.35), x + f + R() * (w - f * 4), j * h + f + R() * (h - f * 4), ppm * 0.03, ppm * 0.012);
      x += w;
    }
});

/** Rüstkammer des Abenteuermodus: Steinwand, Banner in der Spielerfarbe, Fackeln, Truhe und Fass */
function buildHall(scene, color) {
  const parts = [];
  const box = (w, h, d, x, y, z, c, o) => parts.push([w, h, d, -x, y, z, c, o.r ? { ...o, r: [o.r[0], o.r[1], -o.r[2]] } : o]);
  const STONE = '#5b606b',
    PILLAR = '#6c717c',
    WOOD = '#6f4a2b',
    IRON = '#4a5059',
    GOLD = '#d6a441';
  for (let i = -1; i <= 1; i++) for (let k = 0; k < 2; k++) box(1.5, 1.72, 0.1, i * 1.5, 0.68 + k * 1.72, -1.7, STONE, { kind: 'stones', v: i + k * 3 });
  for (let i = -1; i <= 1; i++) for (let j = 0; j < 2; j++) box(1.5, 0.08, 1.5, i * 1.5, -0.2, -0.95 + j * 1.5, '#4c4f58', { kind: 'stones', v: 9 + i + j * 3 });
  for (const s of [-1, 1]) {
    box(0.3, 3.3, 0.24, s * 1.02, 1.45, -1.55, PILLAR, { kind: 'stones', v: 20 });
    box(0.4, 0.16, 0.34, s * 1.02, -0.09, -1.52, PILLAR, { kind: 'wall' });
    box(0.4, 0.14, 0.34, s * 1.02, 2.36, -1.52, PILLAR, { kind: 'wall' });
    // Banner
    box(0.5, 1.22, 0.03, s * 0.56, 1.42, -1.6, color, { kind: 'cloth' });
    box(0.5, 0.07, 0.036, s * 0.56, 0.83, -1.6, GOLD, { kind: 'cloth' });
    box(0.17, 0.17, 0.02, s * 0.56, 1.5, -1.58, GOLD, { kind: 'plate', r: [0, 0, Math.PI / 4] });
    box(0.62, 0.05, 0.06, s * 0.56, 2.06, -1.58, WOOD, { kind: 'wood' });
    // Fackel am Pfeiler
    box(0.07, 0.3, 0.07, s * 1.02, 1.5, -1.33, WOOD, { kind: 'wood', r: [0.3, 0, 0] });
    box(0.13, 0.06, 0.13, s * 1.02, 1.63, -1.29, IRON, { kind: 'plate', r: [0.3, 0, 0] });
    box(0.11, 0.15, 0.11, s * 1.02, 1.73, -1.27, '#ffb43c', { kind: 'lamp', glow: true });
    box(0.06, 0.1, 0.06, s * 1.02, 1.84, -1.27, '#ffe08a', { kind: 'lamp', glow: true });
    // Truhe und Fass am Rand
    if (s < 0) {
      box(0.5, 0.26, 0.36, -1.12, -0.02, -1.1, WOOD, { kind: 'wood', d: 'crate' });
      box(0.52, 0.12, 0.38, -1.12, 0.17, -1.1, WOOD, { kind: 'wood' });
      box(0.1, 0.12, 0.03, -1.12, 0.1, -0.91, GOLD, { kind: 'plate' });
    } else {
      box(0.38, 0.54, 0.38, 1.14, 0.1, -1.1, WOOD, { kind: 'wood', b: 0.05 });
      for (const y of [-0.06, 0.26]) box(0.41, 0.05, 0.41, 1.14, y, -1.1, IRON, { kind: 'plate', b: 0.05 });
    }
  }
  const room = buildPainted(scene, 'ruestkammer', new Map([['room', parts]]), { ppm: 150, low: 100, size: 1024, max: 2048 });
  for (const m of room.meshes.get('room')) m.freezeWorldMatrix();
  const mat = new StandardMaterial('sockel', scene);
  mat.diffuseColor = Color3.FromHexString('#7d828d');
  mat.specularColor = Color3.Black();
  const rim = new StandardMaterial('sockelrand', scene);
  rim.diffuseColor = Color3.FromHexString(GOLD);
  rim.specularColor = Color3.Black();
  for (const [d, h, y, m] of [[1.9, 0.09, -0.115, mat], [1.62, 0.05, -0.05, rim], [1.56, 0.06, -0.03, mat]]) {
    const c = MeshBuilder.CreateCylinder('sockel', { diameter: d, height: h, tessellation: 8 }, scene);
    c.position.y = y;
    c.rotation.y = Math.PI / 8;
    c.convertToFlatShadedMesh();
    c.material = m;
  }
  room.light(0.3);
  return room;
}

function buildRoom(scene) {
  const parts = [];
  // von der Kamera aus gesehen: +x rechts (sie blickt nach -z, deshalb gespiegelt)
  const box = (w, h, d, x, y, z, c, o) => parts.push([w, h, d, -x, y, z, c, o.r ? { ...o, r: [o.r[0], o.r[1], -o.r[2]] } : o]);
  const WALL = '#454c58',
    DARK = '#333944',
    WOOD = '#8f6136',
    STEEL = '#7d8794';
  for (let i = -3; i <= 3; i++) for (let k = 0; k < 4; k++) box(0.86, 0.86, 0.08, i * 0.86, 0.25 + k * 0.86, -1.9, WALL, { kind: 'wall' });
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) box(0.08, 0.86, 0.86, s * 2.15, 0.25 + k * 0.86, -1.43 + j * 0.86, WALL, { kind: 'wall' });
  for (let i = -3; i <= 3; i++) for (let j = 0; j < 5; j++) box(0.86, 0.08, 0.86, i * 0.86, -0.2, -1.43 + j * 0.86, '#4b4a4d', { kind: 'wall' });
  for (const s of [-1, 1]) {
    box(0.15, 3.4, 0.16, s * 0.72, 1.5, -1.8, DARK, { kind: 'plate' }); // Pfeiler
    box(0.13, 0.75, 0.13, s * 0.98, 2.3, -1.72, DARK, { kind: 'plate', r: [0, 0, s * 0.75] }); // Schrägstreben
  }
  box(4.4, 0.16, 0.2, 0, 2.62, -1.78, DARK, { kind: 'plate' });
  // Deckenlampe
  box(1.36, 0.1, 0.42, 0, 2.42, -1.25, DARK, { kind: 'plate', b: 0.03 });
  box(1.16, 0.06, 0.3, 0, 2.355, -1.25, '#ffcf73', { kind: 'lamp', glow: true });
  // links: Bord, Kleiderstange mit Jacke, Bank mit Stiefeln
  box(0.98, 0.06, 0.42, -1.33, 1.9, -1.62, WOOD, { kind: 'wood' });
  box(0.34, 0.2, 0.28, -1.56, 2.03, -1.62, '#6d4a2c', { kind: 'wood', d: 'crate' });
  box(0.28, 0.14, 0.26, -1.12, 2.0, -1.62, '#4d6a86', { kind: 'cloth', st: 1 });
  box(0.98, 0.04, 0.04, -1.33, 1.7, -1.55, STEEL, { kind: 'plate' });
  box(0.03, 0.12, 0.03, -1.3, 1.65, -1.55, STEEL, { kind: 'plate' });
  box(0.46, 0.62, 0.2, -1.3, 1.27, -1.55, '#e0782a', { kind: 'cloth', d: 'zip' });
  box(0.24, 0.07, 0.22, -1.3, 1.6, -1.55, '#b85c1c', { kind: 'cloth' });
  for (const s of [-1, 1]) box(0.15, 0.56, 0.18, -1.3 + s * 0.3, 1.28, -1.55, '#d36e24', { kind: 'cloth', d: 'band', r: [0, 0, s * 0.12] });
  box(1.0, 0.07, 0.46, -1.33, 0.28, -1.58, WOOD, { kind: 'wood' });
  for (const s of [-1, 1]) box(0.08, 0.42, 0.4, -1.33 + s * 0.42, 0.04, -1.58, '#6d4a2c', { kind: 'wood' });
  for (const s of [-1, 1]) {
    box(0.15, 0.2, 0.17, -1.4 + s * 0.11, 0.41, -1.6, '#5b3b28', { kind: 'leather', d: 'flap' });
    box(0.155, 0.1, 0.28, -1.4 + s * 0.11, 0.36, -1.54, '#5b3b28', { kind: 'leather' });
  }
  // rechts: Spind, Kiste, Flasche
  box(0.72, 1.86, 0.5, 1.32, 0.77, -1.6, STEEL, { kind: 'locker', b: 0.02 });
  box(0.34, 0.18, 0.28, 1.2, 1.79, -1.6, '#3f8078', { kind: 'plate' });
  box(0.24, 0.12, 0.24, 1.5, 1.76, -1.58, '#6d4a2c', { kind: 'wood' });
  box(0.62, 0.62, 0.58, 1.36, 0.15, -0.92, WOOD, { kind: 'wood', d: 'crate' });
  box(0.13, 0.26, 0.13, 1.25, 0.59, -0.9, '#e8862c', { kind: 'plate', b: 0.03 });
  box(0.07, 0.06, 0.07, 1.25, 0.745, -0.9, DARK, { kind: 'plate' });
  const room = buildPainted(scene, 'umkleide', new Map([['room', parts]]), { ppm: 150, low: 100, size: 1024, max: 2048 });
  for (const m of room.meshes.get('room')) m.freezeWorldMatrix();

  // Achteckiges Podest mit Warnstreifen
  const S = 512;
  const t = new DynamicTexture('podest', { width: S, height: S }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  t.anisotropicFilteringLevel = 4;
  const c = t.getContext();
  c.translate(S / 2, S / 2);
  const ring = (r) => {
    c.beginPath();
    for (let i = 0; i < 8; i++) c.lineTo(Math.cos((i / 8) * Math.PI * 2) * r, Math.sin((i / 8) * Math.PI * 2) * r);
    c.closePath();
  };
  c.fillStyle = '#5a616c';
  c.fillRect(-S / 2, -S / 2, S, S);
  c.save();
  ring(S * 0.485);
  c.clip();
  c.fillStyle = '#e9ab25';
  c.fillRect(-S / 2, -S / 2, S, S);
  c.fillStyle = '#2c2f36';
  for (let i = 0; i < 32; i += 2) {
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, S, (i / 32) * Math.PI * 2, ((i + 1) / 32) * Math.PI * 2);
    c.fill();
  }
  c.restore();
  ring(S * 0.4);
  c.fillStyle = '#3a4049';
  c.fill();
  ring(S * 0.385);
  c.fillStyle = '#6c7581';
  c.fill();
  c.strokeStyle = 'rgba(30,34,42,.5)';
  c.lineWidth = 3;
  for (const r of [0.27, 0.14]) ring(S * r), c.stroke();
  // weicher Standschatten
  const g = c.createRadialGradient(0, 0, S * 0.05, 0, 0, S * 0.27);
  g.addColorStop(0, 'rgba(12,14,22,.6)');
  g.addColorStop(1, 'rgba(12,14,22,0)');
  c.fillStyle = g;
  c.fillRect(-S / 2, -S / 2, S, S);
  t.update();
  const base = MeshBuilder.CreateCylinder('podest', { diameter: 1.95, height: 0.15, tessellation: 8, faceUV: [new Vector4(0, 0, 1, 1), new Vector4(0.45, 0.02, 0.55, 0.06), new Vector4(0, 0, 1, 1)] }, scene);
  base.position.y = -0.075;
  base.rotation.y = Math.PI / 8;
  const bm = new StandardMaterial('podest', scene);
  bm.diffuseTexture = t;
  bm.specularColor = Color3.Black();
  base.material = bm;
  room.light(0.35);
  return room;
}

// ------------------------------------------------------------------ Begleiter
function buildPet(scene, id) {
  const m = MODELS[id],
    p = new PaintedAnimal(scene, id, m, id === 'robot' ? 0.4 : 0);
  p.light(0.8);
  const root = new TransformNode('begleiter', scene);
  const joint = (parent, x, y, z) => {
    const n = new TransformNode('gelenk', scene);
    n.parent = parent;
    n.position.set(x, y, z);
    return n;
  };
  const head = joint(root, ...m.head.at),
    tail = joint(root, ...m.tail.at);
  head.scaling.setAll(m.headScale || 1);
  p.attach('body', m.body, [0, 0, 0], root);
  p.attach('head', m.head.parts, m.head.at, head);
  if (m.horns) p.attach('horns', m.horns, m.head.at, head);
  p.attach('tail', m.tail.parts, m.tail.at, tail);
  m.legs.forEach((l, i) =>
    l.at.forEach(([x, z]) => {
      const hip = joint(root, x, l.y, z);
      p.attach('leg' + i, l.up, [0, l.y, 0], hip, x > 0);
      if (l.low) p.attach('shin' + i, l.low, [0, l.knee, 0], joint(hip, 0, l.knee - l.y, 0), x > 0);
    }),
  );
  return {
    root,
    head,
    tail,
    dispose() {
      root.dispose(false, false);
      p.dispose();
    },
  };
}

function newScene(canvas, opts) {
  const engine = new Engine(canvas, true, { alpha: true, useHighPrecisionMatrix: true, ...opts }, false);
  engine.getCaps().parallelShaderCompile = undefined; // Bilder sollen beim ersten Rendern fertig sein
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0, 0, 0, 0);
  const hemi = new HemisphericLight('hemi', new Vector3(0.1, 1, 0.5), scene);
  hemi.groundColor = new Color3(0.34, 0.31, 0.36);
  const sun = new DirectionalLight('sun', new Vector3(-0.45, -0.75, -0.75), scene);
  const cam = new FreeCamera('cam', new Vector3(0, 1.2, 4.3), scene);
  return { engine, scene, hemi, sun, cam };
}

// ------------------------------------------------------------------ Bühne
export class Stage {
  /** hall: Spielerfarbe – dann steht die Figur in der Rüstkammer des Abenteuermodus statt in der Umkleide */
  constructor(canvas, { hall = null } = {}) {
    this.canvas = canvas;
    this.hall = hall;
    this.fit();
    Object.assign(this, newScene(canvas));
    this.hemi.intensity = 0.62;
    this.sun.intensity = 0.62;
    this.sun.diffuse = new Color3(1, 0.95, 0.86);
    const warm = new PointLight('lampe', new Vector3(0, 2.2, -0.9), this.scene);
    warm.diffuse = new Color3(1, 0.75, 0.42);
    warm.intensity = 0.75;
    warm.range = 4.5;
    this.cam.fov = 0.6;
    this.cam.position.set(0, 1.2, 4.35);
    this.cam.setTarget(new Vector3(0, 0.88, 0));
    if (hall) {
      this.cam.position.set(0, 1.25, 4.7);
      this.cam.setTarget(new Vector3(0, 0.86, 0));
    }
    this.room = hall ? buildHall(this.scene, hall) : buildRoom(this.scene);
    this.yaw = 0.35;
    this.t = 0;
    this.swing = 0;
    this.drag = false;
    this.listen();
    this.engine.runRenderLoop(() => this.frame());
  }
  fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(this.canvas.clientWidth * dpr),
      h = Math.round(this.canvas.clientHeight * dpr);
    if (w && h && (this.canvas.width !== w || this.canvas.height !== h)) this.engine ? this.engine.setSize(w, h) : Object.assign(this.canvas, { width: w, height: h });
  }
  listen() {
    const c = this.canvas;
    let lastX = 0;
    c.addEventListener('pointerdown', (e) => {
      this.drag = true;
      lastX = e.clientX;
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      this.yaw -= (e.clientX - lastX) * 0.012;
      this.goal = null;
      lastX = e.clientX;
    });
    for (const ev of ['pointerup', 'pointercancel']) c.addEventListener(ev, () => (this.drag = false));
    c.addEventListener('dblclick', () => this.hit());
    this.onResize = () => this.fit();
    window.addEventListener('resize', this.onResize);
  }
  /** Mit der Spitzhacke schwingen (nur dann hält die Figur sie in der Hand) */
  hit() {
    this.swing = 1.4;
    this.apply();
  }
  /** Figur zu einer Blickrichtung drehen (z. B. Rücken bei Rucksäcken) */
  turn(yaw) {
    this.goal = yaw;
  }
  /** worn: angelegte Rüstung und Waffe (siehe AvatarArmor.js) */
  show(look, color, worn = null) {
    this.look = look;
    this.color = color;
    if (this.worn && worn && JSON.stringify(this.worn) !== JSON.stringify(worn)) this.pop = 1;
    this.worn = worn;
    this.apply();
  }
  apply() {
    const swing = this.swing > 0 && !this.worn;
    const key = JSON.stringify([this.look, this.worn]) + this.color + swing;
    if (key === this.key) return;
    this.key = key;
    this.av?.dispose();
    this.av = buildAvatar(this.scene, this.look, this.color, 'preview', { tool: swing, worn: this.worn, sheet: { ppm: 300, low: 200, size: 1024, max: this.worn ? 2048 : 1024 } });
    this.av.light(0.5);
    this.av.setToolColor('#cfd8e3');
    const pet = PET_SPECIES[sanitizeLook(this.look).pt];
    if (pet !== this.petId) {
      this.pet?.dispose();
      this.petId = pet;
      this.pet = pet ? buildPet(this.scene, pet) : null;
      this.pet?.root.position.set(-0.68, 0, 0.2);
      this.pet?.root.scaling.setAll(0.82);
    }
  }
  frame() {
    if (!this.canvas.isConnected) return; // anderer Reiter offen
    const dt = Math.min(0.05, this.engine.getDeltaTime() / 1000);
    this.t += dt;
    if (this.goal != null && !this.drag) {
      const d = Math.atan2(Math.sin(this.goal - this.yaw), Math.cos(this.goal - this.yaw));
      this.yaw += d * Math.min(1, dt * 7);
      if (Math.abs(d) < 0.01) this.goal = null;
    }
    if (this.swing > 0) {
      this.swing -= dt;
      if (this.swing <= 0) this.apply();
    }
    if (this.av) {
      const t = this.t,
        a = this.av;
      a.root.rotation.y = this.yaw;
      a.root.position.x += ((this.pet ? 0.2 : 0) - a.root.position.x) * Math.min(1, dt * 6);
      animateAvatar(a, 0, 0, this.swing > 0 ? -0.7 + Math.sin(this.swing * 13) * 0.75 : Math.sin(t * 1.5) * 0.035, Math.sin(t * 0.7) * 0.04);
      a.armL.rotation.x = -Math.sin(t * 1.5) * 0.035;
      a.armR.rotation.z = 0.05 + Math.sin(t * 1.5) * 0.012;
      a.armL.rotation.z = -a.armR.rotation.z;
      a.head.rotation.y = Math.sin(t * 0.45) * 0.09;
      if (this.pop > 0) {
        // neues Stück angelegt: kurzer Hüpfer mit Aufleuchten
        this.pop = Math.max(0, this.pop - dt * 2.6);
        const k = Math.sin(this.pop * Math.PI);
        a.root.position.y = k * 0.06;
        a.root.scaling.set(1 + k * 0.03, 1 + k * 0.05, 1 + k * 0.03);
        a.light(0.5 + this.pop * 1.6);
      }
    }
    if (this.pet) {
      this.pet.root.rotation.y = Math.PI + 0.4;
      this.pet.head.rotation.y = Math.sin(this.t * 0.8) * 0.25;
      this.pet.tail.rotation.y = Math.sin(this.t * 5) * 0.25;
    }
    this.scene.render();
  }
  dispose() {
    window.removeEventListener('resize', this.onResize);
    this.engine.stopRenderLoop();
    this.av?.dispose();
    this.pet?.dispose();
    closePreview(this.scene, this.engine);
  }
}

// ------------------------------------------------------------------ Vorschaubilder
/** Bildausschnitte: Blickpunkt-Höhe, Abstand, Drehung der Figur, ausgeblendete Teile */
const VIEWS = {
  face: { y: 1.46, d: 2.15, yaw: 0.42, only: ['head'] },
  hair: { y: 1.44, d: 2.3, yaw: 0.55, only: ['head'] },
  hat: { y: 1.52, d: 2.35, yaw: 0.45, only: ['head'] },
  suit: { y: 0.55, d: 3.35, yaw: 0.4, hide: ['head'] },
  back: { y: 0.72, d: 3.2, yaw: Math.PI - 0.55, hide: ['head'] },
  body: { y: 0.86, d: 5.1, yaw: 0.35 },
  portrait: { y: 1.4, d: 2.55, yaw: 0.32 },
};
const PET_VIEW = { dog: [0.46, 3.3], cat: [0.36, 2.9], fox: [0.52, 3.8], penguin: [0.56, 3.6], robot: [0.42, 2.8] };

export class Studio {
  constructor(size = 176) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = size;
    Object.assign(this, newScene(this.canvas, { preserveDrawingBuffer: true }));
    this.hemi.intensity = 0.75;
    this.sun.intensity = 0.7;
    this.cam.fov = 0.42;
  }
  /** Babylon lädt seine Shader beim ersten Bild nach – vorher bliebe es leer. Einmal abwarten, danach geht shoot() sofort */
  ready() {
    return (this.warm ||= (async () => {
      const probe = buildAvatar(this.scene, null, undefined, 'probe', { tool: false, sheet: { ppm: 40, low: 10, size: 256, max: 512 } });
      await this.scene.whenReadyAsync();
      probe.dispose();
    })());
  }
  /** Ein Bild rendern; das Ergebnis steht danach in this.canvas */
  shoot(view, look, color) {
    let y, d, thing;
    if (view === 'pet') {
      const id = PET_SPECIES[look.pt];
      if (!id) return false;
      [y, d] = PET_VIEW[id];
      thing = buildPet(this.scene, id);
      thing.root.rotation.y = Math.PI + 0.6;
    } else {
      const v = VIEWS[view];
      ({ y, d } = v);
      thing = buildAvatar(this.scene, look, color, 'bild', { tool: false, sheet: { ppm: view === 'portrait' ? 220 : 170, low: 120, size: 512, max: 1024 } });
      thing.light(0.6);
      thing.root.rotation.y = v.yaw;
      thing.armR.rotation.z = 0.06;
      thing.armL.rotation.z = -0.06;
      for (const m of thing.meshes) {
        const at = ['head', 'armR', 'armL', 'legL', 'legR'].find((k) => m.parent === thing[k]) || 'root';
        if ((v.only && !v.only.includes(at)) || v.hide?.includes(at)) m.setEnabled(false);
      }
    }
    this.cam.position.set(0, y + d * 0.09, d);
    this.cam.setTarget(new Vector3(0, y, 0));
    this.scene.render();
    thing.dispose();
    return true;
  }
  dispose() {
    closePreview(this.scene, this.engine);
  }
}

let last = null; // zuletzt gerendertes Porträt
/** Porträt der Figur für das Hauptmenü als Bild-URL */
export async function renderPortrait(look, color) {
  const key = JSON.stringify(sanitizeLook(look)) + color;
  if (last?.key === key) return last.url;
  const s = new Studio(160);
  try {
    await s.ready();
    s.shoot('portrait', look, color);
    last = { key, url: s.canvas.toDataURL() };
  } finally {
    s.dispose();
  }
  return last.url;
}
export const cachedPortrait = (look, color) => (last?.key === JSON.stringify(sanitizeLook(look)) + color ? last.url : null);
