/**
 * Fernsicht im Abgrund von Vorago: Der Schacht ist rund 1000 Blöcke weit, echte Chunks reichen nur gut 100 m um den Spieler.
 * Dahinter steht dieselbe Wand als grobes Netz (Zellen von 8 × 8 m) mit Pfad, Terrassen, Zwischenböden und Wasserfällen,
 * in Scheiben von 64 m Höhe, je Bild höchstens eine neue. Oben schließt das Land rund um das Loch an.
 * Wo echte Chunks geladen sind, blendet der Shader das Fernbild aus.
 */
import { Mesh, VertexData, ShaderMaterial, Effect, Color3, Vector3 } from '../core/babylon.js';
import { bindOrigin } from '../core/LargeWorld.js';
import { hash3 } from './Noise.js';
import { BLOCKS, BLOCK_BY_KEY } from './BlockRegistry.js';
import { PITCH, PLATE, WOB, shelfEdge, shelfDeep } from './Abyss.js';

const TAU = Math.PI * 2;
/** Höhe einer Scheibe, Zellen: Höhe und Anzahl rundherum */
const SLAB = 64,
  CELL = 8,
  ROWS = SLAB / CELL,
  AROUND = 384;
/** so weit nach oben und unten reicht das Fernbild (m) */
export const VIEW = 440;
/** Land rund um das Loch: Strahlen, Ringe, Halbmesser außen */
const RAYS = 180,
  LAND = 1900;

const VS = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 color;
uniform mat4 world;
uniform mat4 viewProjection;
uniform vec3 origin;
varying vec3 vW;
varying vec3 vN;
varying vec4 vC;
void main() {
  vec4 w = world * vec4(position, 1.0);
  vW = w.xyz + origin;
  vN = normal;
  vC = color;
  gl_Position = viewProjection * w;
}`;
const FS = `
precision highp float;
varying vec3 vW;
varying vec3 vN;
varying vec4 vC;
uniform vec3 camPos, me, veilUp, veilDown, hemiCol, groundCol, sunCol, sunDir, fogColor;
uniform vec4 clip; // Halbmesser und Höhenbereich der geladenen Chunks, w: Halbmesser am Land
uniform float fogDensity, land, upK;
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void main() {
  float h = length(vW.xz - me.xz);
  if (land > 0.5 ? h < clip.w : (h < clip.x && vW.y > clip.y && vW.y < clip.z)) discard;
  float d = length(camPos - vW);
  vec3 q = mod(vW - vN * 0.5, 4096.0);
  // Blockraster: nah sieht man einzelne Blöcke, fern nur noch Flecken
  float grain = (hash(floor(q)) - 0.5) * 0.3 * clamp(1.3 - d / 420.0, 0.0, 1.0) + (hash(floor(q / 4.0)) - 0.5) * 0.16;
  vec3 light = mix(groundCol, hemiCol, 0.5 + 0.5 * vN.y) + sunCol * max(dot(vN, sunDir), 0.0);
  vec3 col = vC.rgb * (1.0 + grain) * mix(light, vec3(1.15), vC.a);
  float f = clamp(exp(-pow(d * fogDensity, 2.0)), 0.0, 1.0);
  col = mix(fogColor, col, f);
  // nach oben und unten verliert sich alles weich im Dunst, bevor das Fernbild endet
  float dy = vW.y - me.y;
  col = mix(col, veilDown, smoothstep(150.0, 405.0, -dy));
  col = mix(col, veilUp, smoothstep(170.0, 405.0, dy) * upK);
  gl_FragColor = vec4(col, 1.0);
}`;

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const POND = [0.3, 0.6, 0.72];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const colOf = (k) => rgb((typeof k === 'number' ? BLOCKS[k] : BLOCK_BY_KEY[k]).color);
/** Kronen der Bäume je Ring: Farben und Stamm */
const CROWNS = {
  rim: [['#efc3d6', '#8fae4c'], '#4a2b2e'],
  hang: [['#7fae4a', '#6f9a44'], '#6a3a26'],
  mist: [['#aab8c4'], '#8d99a4'],
  cup: [['#e98fb8', '#f2a9cb'], '#5a2f3a'],
  still: [['#7fae4a'], '#5c5238'],
  bell: [['#6f7680'], '#6f7680'],
  star: [['#8a7cf0', '#7fb4ff', '#dfe6ff'], '#8a7cf0'],
  core: [['#ff8ad0', '#9a7cff'], '#9a7cff'],
};

/** sammelt Flächen eines Netzes */
class Faces {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
  }
  /** Viereck a b c d (reihum), Normale, Farbe, Leuchten */
  quad(a, b, c, d, n, col, f = 1, glow = 0) {
    const o = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) this.n.push(n[0], n[1], n[2]), this.c.push(col[0] * f, col[1] * f, col[2] * f, glow);
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  tri(a, b, c, n, col, f = 1, glow = 0) {
    const o = this.p.length / 3;
    this.p.push(...a, ...b, ...c);
    for (let k = 0; k < 3; k++) this.n.push(n[0], n[1], n[2]), this.c.push(col[0] * f, col[1] * f, col[2] * f, glow);
    this.i.push(o, o + 1, o + 2);
  }
  box(x, y, z, w, h, col, glow = 0) {
    const a = x - w / 2,
      b = x + w / 2,
      c = z - w / 2,
      e = z + w / 2,
      t = y + h;
    this.quad([a, t, c], [b, t, c], [b, t, e], [a, t, e], [0, 1, 0], col, 1.05, glow);
    this.quad([a, y, c], [b, y, c], [b, y, e], [a, y, e], [0, -1, 0], col, 0.8, glow);
    this.quad([a, y, c], [b, y, c], [b, t, c], [a, t, c], [0, 0, -1], col, 1, glow);
    this.quad([a, y, e], [b, y, e], [b, t, e], [a, t, e], [0, 0, 1], col, 1, glow);
    this.quad([a, y, c], [a, y, e], [a, t, e], [a, t, c], [-1, 0, 0], col, 0.95, glow);
    this.quad([b, y, c], [b, y, e], [b, t, e], [b, t, c], [1, 0, 0], col, 0.95, glow);
  }
  mesh(name, scene, mat) {
    const m = new Mesh(name, scene),
      v = new VertexData();
    v.positions = new Float32Array(this.p);
    v.normals = new Float32Array(this.n);
    v.colors = new Float32Array(this.c);
    v.indices = new Uint32Array(this.i);
    v.applyToMesh(m);
    m.material = mat;
    m.isPickable = false;
    m.doNotSyncBoundingInfo = true;
    return m;
  }
}

export class AbyssFar {
  constructor(game, abyss) {
    this.game = game;
    this.A = abyss;
    this.slabs = new Map();
    this.clipR = 56;
    this.t = 0;
    this.colors = abyss.rings.map((r) => ({ rock: colOf(r.rock), moss: colOf(r.mossId).map((v) => v * 0.8), stars: r.stars || 0 }));
    this.earth = colOf('rimearth');
    this.lilac = rgb('#8a63c4');
    this.dirs = Array.from({ length: AROUND + 1 }, (_, i) => [Math.cos((i / AROUND) * TAU), Math.sin((i / AROUND) * TAU)]);
  }

  material(name, land) {
    Effect.ShadersStore.abyssFarVertexShader ||= VS;
    Effect.ShadersStore.abyssFarFragmentShader ||= FS;
    const m = new ShaderMaterial(name, this.game.scene, 'abyssFar', {
      attributes: ['position', 'normal', 'color'],
      uniforms: ['world', 'viewProjection', 'origin', 'camPos', 'me', 'hemiCol', 'groundCol', 'sunCol', 'sunDir', 'fogColor', 'clip', 'fogDensity', 'land', 'veilUp', 'veilDown', 'upK'],
    });
    m.backFaceCulling = false;
    m.setFloat('land', land ? 1 : 0);
    bindOrigin(m, this.game.scene);
    return m;
  }

  /**
   * @param on    Kann man den Schacht von hier aus sehen?
   * @param veil  Farben des Dunsts über und unter einem: { up, down }
   */
  update(dt, on, veil) {
    const g = this.game,
      p = g.player.pos,
      depth = -1 - p.y;
    if (!on) {
      for (const m of this.slabs.values()) m.setEnabled(false);
      this.landMesh?.setEnabled(false);
      return;
    }
    this.mat ||= this.material('abyssFar', false);
    this.landMat ||= this.material('abyssLand', true);
    // Scheiben: die nächste fehlende bauen, weit entfernte abräumen
    const lo = Math.max(0, Math.floor((depth - VIEW) / SLAB)),
      hi = Math.min(Math.floor(24935 / SLAB), Math.floor((depth + VIEW) / SLAB));
    let next = -1,
      best = 1e9;
    for (let k = lo; k <= hi; k++) {
      const m = this.slabs.get(k),
        d = Math.abs((k + 0.5) * SLAB - depth - 60);
      if (m) m.setEnabled(true);
      else if (d < best) (best = d), (next = k);
    }
    if (next >= 0) this.slabs.set(next, this.build(next));
    for (const [k, m] of this.slabs)
      if (k < lo - 2 || k > hi + 2) {
        m.dispose();
        this.slabs.delete(k);
      } else if (k < lo || k > hi) m.setEnabled(false);
    if (depth < VIEW) this.land();
    this.landMesh?.setEnabled(depth < VIEW);
    // Ausgeblendet wird nur, was wirklich geladen ist: nach einem Sprung wächst der Kreis erst wieder.
    // Ganz nah steht die grobe Wand nie, sie schnitte sonst durch die Nischen der Terrassen
    const c = g.chunks,
      s = c.shaft,
      goal = s ? s[1] * 16 - 26 : 0;
    if (!this.was || Math.hypot(p.x - this.was.x, p.y - this.was.y, p.z - this.was.z) > 40) this.wait = true;
    this.was = { x: p.x, y: p.y, z: p.z };
    if (this.wait) (this.clipR = 56), (this.wait = !s || c.dirty.size > 90);
    this.clipR = Math.min(goal, this.clipR + dt * 160);
    const cy = Math.floor(p.y / 16) * 16,
      n = s ? s[0] * 16 : 0,
      sm = g.sceneManager,
      scene = g.scene;
    for (const m of [this.mat, this.landMat]) {
      m.setVector3('camPos', sm.camera.position);
      m.setVector3('me', new Vector3(p.x, p.y, p.z));
      m.setVector4('clip', { x: this.clipR, y: cy - n + 40, z: cy + n - 36, w: c.farHidden ? 0 : 400 });
      m.setColor3('hemiCol', sm.hemi.diffuse.scale(sm.hemi.intensity));
      m.setColor3('groundCol', sm.hemi.groundColor.scale(sm.hemi.intensity));
      m.setColor3('sunCol', sm.sun.diffuse.scale(sm.sun.intensity));
      m.setVector3('sunDir', sm.sun.direction.scale(-1).normalize());
      m.setColor3('fogColor', scene.fogColor || Color3.Black());
      m.setFloat('fogDensity', scene.fogDensity);
      m.setColor3('veilUp', veil.up);
      m.setColor3('veilDown', veil.down);
      m.setFloat('upK', Math.max(0, Math.min(1, (depth - 220) / 260)));
    }
  }

  // ------------------------------------------------------------------ eine Scheibe

  /** Halbmesser der Wand in Richtung j und Tiefe d (ganze Blöcke, ein Stück im echten Gestein) */
  radius(j, depth) {
    const A = this.A,
      a = (j / AROUND) * TAU,
      u = Math.cos(a),
      v = Math.sin(a),
      b = A.base(Math.max(0, depth));
    return Math.round(A.wall(A.x + u * b, -1 - depth, A.z + v * b, b, b)) + 1.5;
  }

  build(k) {
    const A = this.A,
      top = k * SLAB,
      f = new Faces(),
      D = this.dirs,
      at = (j, R, d) => [D[j][0] * R, -(d - top), D[j][1] * R],
      s = A.seed;
    // Halbmesser aller Zellen, dazu die Reihe darüber
    const rows = [];
    for (let i = -1; i < ROWS; i++) rows.push(Array.from({ length: AROUND }, (_, j) => this.radius(j + 0.5, top + (i + 0.5) * CELL)));
    for (let i = 0; i < ROWS; i++) {
      const d0 = top + i * CELL,
        d1 = d0 + CELL,
        ring = A.ringAt(d0 + 4),
        { rock, stars } = this.colors[ring.i],
        now = rows[i + 1],
        up = rows[i];
      for (let j = 0; j < AROUND; j++) {
        const R = now[j],
          h = hash3(j, k * ROWS + i, 5, s),
          q = 0.86 + h * 0.26,
          n = [-D[j][0], 0, -D[j][1]];
        f.quad(at(j, R, d0), at(j + 1, R, d0), at(j + 1, R, d1), at(j, R, d1), n, rock, q);
        // Absatz zur Zelle darüber und Kante zur Zelle daneben
        if (k || i) {
          const U = up[j];
          if (Math.abs(U - R) > 0.6) f.quad(at(j, R, d0), at(j + 1, R, d0), at(j + 1, U, d0), at(j, U, d0), [0, U > R ? 1 : -1, 0], rock, q * (U > R ? 0.82 : 0.75));
        }
        const N = now[(j + 1) % AROUND];
        if (Math.abs(N - R) > 0.6) {
          const e = N > R ? 1 : -1;
          f.quad(at(j + 1, R, d0), at(j + 1, N, d0), at(j + 1, N, d1), at(j + 1, R, d1), [-D[j + 1][1] * e, 0, D[j + 1][0] * e], rock, q * 0.94);
        }
        // leuchtende Steine
        if (stars && h > 0.72) {
          const w = 1.5 / R,
            a = (j + 0.2 + hash3(j, i, k, s) * 0.6) * (TAU / AROUND),
            y = -(d0 - top) - 1 - h * 4,
            P = (b, dy) => [Math.cos(b) * (R - 0.6), y + dy, Math.sin(b) * (R - 0.6)];
          f.quad(P(a, 0), P(a + w, 0), P(a + w, 1.6), P(a, 1.6), n, h > 0.86 ? [0.8, 0.86, 1] : [0.55, 0.5, 1], 1, 1);
        }
      }
    }
    this.path(f, k, rows, at);
    for (let b = Math.floor((top - 70) / 44); b <= Math.floor((top + SLAB) / 44); b++)
      for (const t of A.band(b)) if (-1 - t.y >= top && -1 - t.y < top + SLAB) this.shelf(f, t, top);
    this.falls(f, top);
    for (const r of A.rings.slice(0, -1)) if (r.to - PLATE >= top && r.to - PLATE < top + SLAB) this.plate(f, r, top);
    const m = f.mesh('abyssFar' + k, this.game.scene, this.mat);
    m.position.set(A.x, -top, A.z);
    return m;
  }

  /** Pfad: schmales grünes Band, das sich um die Wand windet */
  path(f, k, rows, at) {
    const top = k * SLAB,
      A = this.A;
    for (let j = 0; j < AROUND; j++) {
      const turn = (j / AROUND) * PITCH;
      for (let w = Math.ceil((top - turn) / PITCH); w * PITCH + turn < top + SLAB; w++) {
        const d = w * PITCH + turn,
          e = d + PITCH / AROUND;
        if (d < 2) continue;
        const ring = A.ringAt(d);
        if (ring.to - d < PLATE) continue;
        const R = rows[1 + Math.min(ROWS - 1, Math.floor((d - top) / CELL))][j],
          I = R - 9.5,
          c = this.colors[ring.i];
        f.quad(at(j, I, d + 0.4), at(j + 1, I, e + 0.4), at(j + 1, R + 6, e + 0.4), at(j, R + 6, d + 0.4), [0, 1, 0], c.moss, 1);
        f.quad(at(j, I, d + 0.4), at(j + 1, I, e + 0.4), at(j + 1, I + 2.5, e + 3), at(j, I + 2.5, d + 3), [-this.dirs[j][0], 0, -this.dirs[j][1]], c.rock, 0.85);
      }
    }
  }

  /** Terrasse, Insel oder Garten: dieselbe Form wie in echt, in Stufen von einigen Metern, darauf ein paar Bäume */
  shelf(f, t, top) {
    const A = this.A,
      ox = t.x - A.x,
      oz = t.z - A.z,
      y = t.y + 0.6 + top,
      c = this.colors[t.ring.i],
      key = t.ring.key,
      earth = key === 'rim' || key === 'hang' ? this.earth : c.moss,
      C = t.size > 20 ? 4 : 3,
      n = Math.ceil(t.size / C) + 1,
      W = 2 * n + 1,
      r = (i) => hash3(t.x, i, t.z, A.seed ^ t.y),
      wet = key === 'still' ? 0.7 : key === 'cup' ? 0.6 : key === 'rim' && hash3(t.x, 1, t.z, A.seed ^ t.y) < 0.35 ? 0.45 : 0,
      deep = new Float32Array(W * W),
      edge = new Float32Array(W * W);
    for (let k = -n, i = 0; k <= n; k++)
      for (let l = -n; l <= n; l++, i++) {
        const v = (edge[i] = shelfEdge(A, t, l * C, k * C));
        deep[i] = v < 1 ? Math.max(1.5, Math.round(shelfDeep(A, t, l * C, k * C, Math.max(0, v)) / 2) * 2) : 0;
      }
    for (let k = -n, i = 0; k <= n; k++)
      for (let l = -n; l <= n; l++, i++) {
        const h = deep[i];
        if (!h) continue;
        const a = ox + (l - 0.5) * C,
          b = a + C,
          d = oz + (k - 0.5) * C,
          e = d + C,
          m = 0.93 + hash3(t.x + l, t.y, t.z + k, 7) * 0.14,
          pond = edge[i] < wet,
          Y = pond ? y - 0.2 : y;
        f.quad([a, Y, d], [b, Y, d], [b, Y, e], [a, Y, e], [0, 1, 0], pond ? POND : c.moss, m, pond ? 0.2 : 0);
        f.quad([a, y - h, d], [b, y - h, d], [b, y - h, e], [a, y - h, e], [0, -1, 0], c.rock, m);
        // Seiten nur dort, wo der Nachbar fehlt oder dünner ist: oben Erde, darunter Fels
        for (const [dl, dk] of SIDES) {
          const w = Math.abs(l + dl) > n || Math.abs(k + dk) > n ? 0 : deep[i + dl + dk * W];
          if (w >= h) continue;
          const p = dl ? [dl > 0 ? b : a, d] : [a, dk > 0 ? e : d],
            q = dl ? [p[0], e] : [b, p[1]],
            wall = (from, to, col) => f.quad([p[0], y - from, p[1]], [q[0], y - from, q[1]], [q[0], y - to, q[1]], [p[0], y - to, p[1]], [dl, 0, dk], col, m * 0.95);
          if (w < 2.5) wall(w, Math.min(h, 2.5), earth);
          if (h > 2.5) wall(Math.max(w, 2.5), h, c.rock);
        }
      }
    const [crowns, trunk] = CROWNS[key],
      wood = rgb(trunk);
    for (let i = 0, e = 1 + Math.round((t.size * t.size) / 90); i < e; i++) {
      const a = r(20 + i) * TAU,
        q = t.size * (wet ? wet + 0.1 + r(40 + i) * 0.1 : Math.sqrt(r(40 + i)) * 0.7),
        x = ox + Math.round(Math.cos(a) * q),
        z = oz + Math.round(Math.sin(a) * q),
        v = r(60 + i),
        h = 4 + Math.round(v * 4),
        col = rgb(crowns[i % crowns.length]);
      if (key === 'mist') f.box(x, y, z, 3.4, h * 0.6, col), f.box(x, y, z, 1.7, h * 1.7, col);
      else if (key === 'bell') f.box(x, y, z, 1.2, h, col), f.box(x, y + h, z, 2.6, 1, col);
      else if (key === 'star' || key === 'core') f.box(x, y, z, 2.6, h * 0.6, col, 0.6), f.box(x, y, z, 1.2, h * 1.5, col, 0.6);
      else if (key === 'cup') f.box(x, y, z, 1, h + 4, wood), f.box(x, y + h + 3, z, 4, 1.5, col), f.box(x, y + h + 4.5, z, 7, 2, col);
      else {
        this.tree(f, x, y, z, h, 5 + Math.round(v * 2), col, wood, 1);
        if (key === 'hang') this.tree(f, x + 2, y - t.size * 0.3, z - 3, 9 + v * 9, 7, i % 3 ? col : this.lilac, wood, -1);
      }
    }
  }

  /** Baum aus Stamm und gestufter Krone, dir −1: hängt kopfüber */
  tree(f, x, y, z, h, w, col, wood, dir) {
    const at = (a, b, q, k) => f.box(x, y + (dir > 0 ? a : -b), z, q, b - a, k);
    at(0, h, 1, wood);
    at(h - 1.5, h, w - 2, col);
    at(h, h + 2, w, col);
    at(h + 2, h + 3.5, w - 2, col);
  }

  falls(f, top) {
    const A = this.A;
    for (let k = Math.floor((top - 230) / 40); k <= Math.floor((top + SLAB) / 40); k++) {
      const w = A.fall(k);
      if (!w || w.to < top || w.from > top + SLAB) continue;
      const j = Math.floor((w.a / TAU) * AROUND),
        n = [-Math.cos(w.a), 0, -Math.sin(w.a)];
      for (let d = Math.max(top, w.from); d < Math.min(top + SLAB, w.to); d += CELL) {
        const e = Math.min(d + CELL, top + SLAB, w.to),
          R = this.radius(j + 0.5, Math.floor(d / CELL) * CELL + 4) - 2.6,
          q = w.w / R,
          P = (a, y) => [Math.cos(a) * R, -(y - top), Math.sin(a) * R];
        f.quad(P(w.a - q, d), P(w.a + q, d), P(w.a + q, e), P(w.a - q, e), n, [0.62, 0.82, 0.92], 1, 0.35);
      }
    }
  }

  /** Zwischenboden mit Loch: Strahlen vom Rand des Lochs bis in die Wand */
  plate(f, r, top) {
    const A = this.A,
      hx = r.hx - A.x,
      hz = r.hz - A.z,
      B = A.base(r.to - PLATE) + WOB + 4,
      y = -(r.to - PLATE - top) - 0.6,
      low = -(r.to - top),
      c = this.colors[r.i],
      N = 96,
      M = 9;
    const ray = (i) => {
      const a = (i / N) * TAU,
        u = Math.cos(a),
        v = Math.sin(a),
        b = hx * u + hz * v,
        far = -b + Math.sqrt(Math.max(0, b * b - hx * hx - hz * hz + B * B)),
        q = r.hole + (hash3(i % N, r.i, 3, A.seed) - 0.5) * 5;
      return { u, v, q, at: (m, h) => [hx + u * (q + (far - q) * (m / M) ** 1.4), h, hz + v * (q + (far - q) * (m / M) ** 1.4)] };
    };
    for (let i = 0; i < N; i++) {
      const a = ray(i),
        b = ray(i + 1);
      f.quad(a.at(0, y), b.at(0, y), b.at(0, low), a.at(0, low), [-a.u, 0, -a.v], c.rock, 0.9);
      for (let m = 0; m < M; m++) {
        const q = 0.9 + hash3(i, m, r.i, A.seed) * 0.2;
        f.quad(a.at(m, y), b.at(m, y), b.at(m + 1, y), a.at(m + 1, y), [0, 1, 0], hash3(m, i, r.i, A.seed) < 0.74 ? c.moss : c.rock, q);
        f.quad(a.at(m, low), b.at(m, low), b.at(m + 1, low), a.at(m + 1, low), [0, -1, 0], c.rock, q * 0.85);
      }
    }
  }

  // ------------------------------------------------------------------ Land rund um das Loch

  /** Höhen des Umlands über viele Bilder verteilt bestimmen, dann einmal als Netz bauen */
  land() {
    if (this.landMesh) return;
    const A = this.A,
      g = A.gen;
    if (!this.plan) {
      const steps = [];
      for (let R = 0, w = 7; A.rings[0].r + R < LAND; R += w, w *= 1.11) steps.push(R);
      this.plan = { steps, h: [], i: 0 };
    }
    const { steps, h } = this.plan,
      t0 = performance.now();
    while (this.plan.i < RAYS && performance.now() - t0 < 2) {
      const a = (this.plan.i++ / RAYS) * TAU,
        u = Math.cos(a),
        v = Math.sin(a),
        // die innerste Reihe folgt der echten Kante
        edge = A.wall(A.x + u * 485, -2, A.z + v * 485, 485, A.rings[0].r) + 1;
      h.push(
        steps.map((R) => {
          const q = edge + R * (1 - (edge - A.rings[0].r) / LAND),
            x = Math.round(A.x + u * q),
            z = Math.round(A.z + v * q),
            t = R < 1 ? 0 : g.surfaceTop(x, z),
            wet = t < -1 && g.wetAt(x, z);
          return { p: [u * q, (wet ? 0 : t + 1) - 0.9, v * q], c: wet ? [0.27, 0.47, 0.78] : rgb(g.biomes.at(x, z).ground || '#6db644'), wood: !wet && g.biomes.at(x, z).id === 'rim_forest', x, z };
        }),
      );
    }
    if (this.plan.i < RAYS) return;
    const f = new Faces(),
      s = A.seed;
    for (let i = 0; i < RAYS; i++) {
      const a = h[i],
        b = h[(i + 1) % RAYS];
      for (let m = 0; m < steps.length - 1; m++) {
        const [p, q, r, o] = [a[m].p, b[m].p, b[m + 1].p, a[m + 1].p],
          e = [o[0] - p[0], o[1] - p[1], o[2] - p[2]],
          d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        let n = [e[1] * d[2] - e[2] * d[1], e[2] * d[0] - e[0] * d[2], e[0] * d[1] - e[1] * d[0]];
        const l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1) || 1;
        n = n.map((w) => w / l);
        f.quad(p, q, r, o, n, a[m].c, 0.94 + hash3(i, m, 9, s) * 0.12);
        // Bäume als Klötze
        const many = !m ? 0 : a[m].wood ? 2 : hash3(i, m, 11, s) < 0.16 ? 1 : 0;
        for (let t = 0; t < many; t++) {
          const w = hash3(i, m, 20 + t, s),
            x = p[0] + (r[0] - p[0]) * w,
            z = p[2] + (r[2] - p[2]) * hash3(i, m, 30 + t, s),
            y = Math.min(p[1], r[1], q[1], o[1]),
            big = 5 + w * 3 + m * 0.12;
          f.box(x, y, z, 1.2, 6, [0.36, 0.26, 0.2]);
          f.box(x, y + 4, z, big, big * 0.8, rgb(w < 0.5 ? '#e6b4cc' : '#7f9f4c'));
        }
      }
    }
    this.plan = null;
    this.landMesh = f.mesh('abyssLand', this.game.scene, this.landMat);
    this.landMesh.position.set(A.x, 0, A.z);
  }

  dispose() {
    for (const m of this.slabs.values()) m.dispose();
    this.slabs.clear();
    this.landMesh?.dispose();
    this.mat?.dispose();
    this.landMat?.dispose();
    this.landMesh = this.mat = this.landMat = null;
  }
}
