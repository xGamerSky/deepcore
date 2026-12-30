/**
 * Bewegliches im Abgrund von Vorago: Windmühlenflügel, Fernrohre, die Große Glocke und ihr Läuten, Wasserfälle, die im
 * Hängewald hinaufströmen, und was in der Luft jedes Rings treibt (Pollen, Blätter, Dampf, Schnee, Goldstaub, Funken).
 * Läuten und Riesenvogel richten sich nach der Uhr, damit alle Mitspieler dasselbe zur selben Zeit erleben.
 */
import { Mesh, MeshBuilder, TransformNode, StandardMaterial, DynamicTexture, VertexData, VertexBuffer, Color3, Vector3 } from '../core/babylon.js';
import { tr } from '../core/i18n.js';
import { Faces } from './AbyssFar.js';
import { hash3 } from './Noise.js';

const TAU = Math.PI * 2;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Die Glocke läutet alle vier Minuten, so lange steht alles still (s) */
export const BELL_EVERY = 240,
  BELL_HOLD = 8;
/** Sekunden seit dem letzten Läuten */
export const sinceBell = (now = Date.now()) => (now / 1000) % BELL_EVERY;

/** Schwebteilchen je Ring: Farben, Größe, Bewegung nach oben (m/s), seitliches Treiben, leuchtet */
const MOTES = {
  rim: { n: 60, cols: ['#fff6c8', '#ffe0ea'], size: 0.07, up: 0.15, drift: 0.5 },
  hang: { n: 110, cols: ['#8fbf55', '#c79bef', '#b8d86a'], size: 0.17, up: -0.7, drift: 0.7 },
  mist: { n: 90, cols: ['#dfe6ec', '#c9d2da'], size: 0.12, up: 0.1, drift: 2.6 },
  cup: { n: 110, cols: ['#ffc2dd', '#fff0f6', '#ffd9a8'], size: 0.14, up: 0.55, drift: 0.5 },
  still: { n: 170, cols: ['#ffffff', '#e6f6ff'], size: 0.09, up: -1.5, drift: 0.8 },
  bell: { n: 100, cols: ['#ffd66a', '#ffbe48'], size: 0.06, up: -0.12, drift: 0.3 },
  star: { n: 130, cols: ['#dfe6ff', '#b9a6ff', '#9fd0ff'], size: 0.07, up: 0.35, drift: 0.2 },
  core: { n: 90, cols: ['#8ffff0', '#c9a6ff'], size: 0.08, up: 0.5, drift: 0.2 },
};
const BOX = 26; // so weit um den Spieler treiben sie

export class AbyssProps {
  constructor(game, abyss) {
    this.game = game;
    this.A = abyss;
    this.t = 0;
    this.parts = new Map();
    this.streams = new Map();
    this.wave = 0;
  }

  /** Material für gebaute Teile: Farbe je Fläche */
  get mat() {
    if (this._mat) return this._mat;
    const m = (this._mat = new StandardMaterial('abyssProp', this.game.scene));
    m.specularColor = new Color3(0.06, 0.06, 0.06);
    m.emissiveColor = new Color3(0.1, 0.1, 0.1);
    m.backFaceCulling = false;
    return m;
  }

  /** Netz aus Klötzen: [x, y, z (Mitte unten), Breite, Höhe, Tiefe, Farbe] */
  boxes(name, list, parent) {
    const f = new Faces();
    for (const [x, y, z, w, h, d, col] of list) {
      const c = rgb(col),
        [a, b, e, g] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2],
        t = y + h;
      f.quad([a, t, e], [b, t, e], [b, t, g], [a, t, g], [0, 1, 0], c);
      f.quad([a, y, e], [b, y, e], [b, y, g], [a, y, g], [0, -1, 0], c, 0.8);
      f.quad([a, y, e], [b, y, e], [b, t, e], [a, t, e], [0, 0, -1], c);
      f.quad([a, y, g], [b, y, g], [b, t, g], [a, t, g], [0, 0, 1], c);
      f.quad([a, y, e], [a, y, g], [a, t, g], [a, t, e], [-1, 0, 0], c, 0.93);
      f.quad([b, y, e], [b, y, g], [b, t, g], [b, t, e], [1, 0, 0], c, 0.93);
    }
    const m = f.mesh(name, this.game.scene, this.mat);
    m.doNotSyncBoundingInfo = false;
    m.refreshBoundingInfo();
    if (parent) m.parent = parent;
    return m;
  }

  /** @param ring  Ring, in dem der Spieler gerade ist (oder null am Rand) */
  update(dt, ring, near) {
    this.t += dt;
    const p = this.game.player.pos;
    for (const m of this.A.marks) {
      const s = m.spots,
        d = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z),
        seen = d < 460;
      if (m.plan && seen && d < 300) m.ready();
      if (s.sails) this.sails(s.sails, seen);
      if (s.scope) this.scope('watch', s.scope, d < 120);
      if (s.bell) this.bell(s.bell, seen, d, dt);
    }
    const c = this.A.camp;
    if (c.spots?.scope) this.scope('camp', c.spots.scope, Math.hypot(c.x - p.x, p.y, c.z - p.z) < 120);
    if (c.spots?.scope && this.game.player.pos.y > -40 && near) this.last = 'camp';
    this.up(p);
    this.motes(dt, ring, p);
    if (this.zoom) this.look(dt);
  }

  // ------------------------------------------------------------------ Windmühle

  sails(q, on) {
    let o = this.parts.get('sails');
    if (!o) {
      if (!on) return;
      const root = new TransformNode('abyssSails', this.game.scene),
        list = [[0, -0.7, 0, 1.4, 1.4, 2.4, '#4a3222']];
      root.position.set(q.x, q.y, q.z);
      root.rotation.y = q.yaw;
      const hub = new TransformNode('abyssHub', this.game.scene);
      hub.parent = root;
      this.boxes('abyssSails', list, hub);
      for (let i = 0; i < 4; i++) {
        const l = [[0, 0.5, 0.7, 0.34, 11.5, 0.3, '#5d4029'], [2.2, 2.4, 0.7, 0.16, 9.4, 0.16, '#5d4029']];
        for (let k = 0; k < 8; k++) l.push([1.15, 2.4 + k * 1.32, 0.7, 2.3, 0.13, 0.14, '#5d4029']);
        l.push([1.2, 2.7, 0.62, 1.9, 8.9, 0.05, i & 1 ? '#efe6d2' : '#d9826a']);
        const arm = this.boxes('abyssArm', l, hub);
        arm.rotation.z = (i * Math.PI) / 2;
      }
      this.parts.set('sails', (o = { root, hub }));
    }
    o.root.setEnabled(on);
    if (on) o.hub.rotation.z = -this.t * (0.35 + Math.min(1, (this.game.weather?.wind ?? 3) / 14) * 0.7);
  }

  // ------------------------------------------------------------------ Fernrohr

  scope(key, q, on) {
    let o = this.parts.get(key);
    if (!o) {
      if (!on) return;
      const root = new TransformNode('abyssScope', this.game.scene),
        tube = new TransformNode('abyssTube', this.game.scene);
      root.position.set(q.x, q.y, q.z);
      root.rotation.y = q.yaw;
      tube.parent = root;
      tube.rotation.x = -0.45;
      this.boxes('abyssScope', [[0, -1.2, 0, 0.3, 1.2, 0.3, '#5a4632'], [-0.34, -0.2, 0, 0.1, 0.6, 0.5, '#b98a3a'], [0.34, -0.2, 0, 0.1, 0.6, 0.5, '#b98a3a']], root);
      this.boxes('abyssTube', [[0, -0.05, 0.7, 0.62, 0.62, 1.5, '#2f5a55'], [0, 0.03, -0.5, 0.46, 0.46, 1.1, '#3c6f68'], [0, -0.1, 1.5, 0.76, 0.76, 0.22, '#d9a93a'], [0, 0.02, -0.02, 0.6, 0.5, 0.16, '#d9a93a'], [0, 0.1, -1.2, 0.3, 0.3, 0.4, '#d9a93a'], [0, 0.62, 0.3, 0.12, 0.12, 0.9, '#d9a93a']], tube);
      this.parts.set(key, (o = { root, at: q }));
    }
    o.root.setEnabled(on);
  }

  /** Fernrohr direkt vor dem Spieler */
  spotNear(p) {
    if (this.zoom) return { kind: 'site', label: '<span class="key">E</span>Fernrohr verlassen', act: () => this.leave() };
    for (const k of ['watch', 'camp']) {
      const o = this.parts.get(k);
      if (o && Math.hypot(o.at.x - p.x, o.at.z - p.z) < 2.6 && Math.abs(o.at.y - 1 - p.y) < 3) return { kind: 'site', label: '<span class="key">E</span>Durchs Fernrohr schauen', act: () => this.enter(k) };
    }
    return null;
  }

  enter(k) {
    const g = this.game,
      p = g.player.pos;
    this.zoom = { k, x: p.x, z: p.z, fov: g.sceneManager.camera.fov, v: 0 };
    this.parts.get(k).root.setEnabled(false);
    const el = (this.zoom.el = document.createElement('div'));
    el.className = 'abyss-scope';
    document.getElementById('hud').appendChild(el);
    // unbekannten besonderen Ort in der Tiefe entdecken
    const known = (g.playerState.deepPlaces ||= []),
      m = this.A.marks.find((q) => !known.includes('vorago:' + q.key));
    if (!m) return;
    if (!(g.state.waypoints || []).some((w) => Math.hypot(w.x - m.x, w.z - m.z) < 3 && Math.abs(w.y - m.y) < 9)) g.net.sendToHost({ t: 'waypoint', op: 'add', n: m.name, x: m.x, y: m.y + 1, z: m.z });
    g.ui.toast(`Durchs Fernrohr entdeckt: ${tr(m.name)}, ${(-1 - m.y).toLocaleString('de-DE')} m tief. Wegpunkt gesetzt.`, 'good', 7000);
  }

  look(dt) {
    const g = this.game,
      z = this.zoom,
      p = g.player.pos;
    if (Math.hypot(p.x - z.x, p.z - z.z) > 0.7 || g.ui.panelOpen) return this.leave();
    z.v = Math.min(1, z.v + dt * 3);
    g.sceneManager.camera.fov = z.fov + (0.2 - z.fov) * z.v;
    // Riesenvogel im Blick?
    const b = this.bird;
    if (!b) return;
    const c = g.sceneManager.camera,
      dir = c.getForwardRay(1).direction,
      v = new Vector3(b.x - c.position.x, b.y - c.position.y, b.z - c.position.z).normalize();
    if (Vector3.Dot(dir, v) > 0.992 && (z.see = (z.see || 0) + dt) > 0.7 && !z.done) {
      z.done = true;
      const list = (g.playerState.deepPlaces ||= []),
        first = !list.includes('vorago:skylord');
      if (first) list.push('vorago:skylord');
      g.ui.toast(first ? 'Du hast den Himmelsschreiter gesehen! Kaum jemand kann das von sich sagen.' : 'Da zieht er wieder, der Himmelsschreiter.', 'good', 8000);
      g.achievements?.unlock('abyss_bird');
      [330, 440, 660, 880].forEach((f, i) => setTimeout(() => g.sound.chime(f, 0.5), i * 240));
    }
  }

  leave() {
    const z = this.zoom;
    if (!z) return;
    this.zoom = null;
    z.el.remove();
    this.game.sceneManager.camera.fov = z.fov;
  }

  // ------------------------------------------------------------------ Große Glocke

  bell(q, on, dist, dt) {
    let o = this.parts.get('bell');
    if (!o) {
      if (!on) return;
      const root = new TransformNode('abyssBell', this.game.scene),
        swing = new TransformNode('abyssSwing', this.game.scene);
      root.position.set(q.x, q.y, q.z);
      swing.parent = root;
      // Glocke aus Ringen: Halbmesser je Höhe von oben nach unten
      const R = [2, 3.4, 4.6, 5.3, 5.7, 6, 6.2, 6.5, 6.9, 7.5, 8.3, 9.2],
        f = new Faces(),
        N = 28;
      R.forEach((r, j) => {
        const y = -14 - j * 1.5,
          up = j ? R[j - 1] : 0,
          col = j === 2 || j === 9 ? rgb('#6a5122') : rgb(j % 4 === 3 ? '#f0c65a' : '#d5a13a');
        for (let i = 0; i < N; i++) {
          const [a, b] = [(i / N) * TAU, ((i + 1) / N) * TAU],
            P = (w, e, h) => [Math.cos(w) * e, h, Math.sin(w) * e],
            n = [Math.cos((a + b) / 2), 0.15, Math.sin((a + b) / 2)];
          f.quad(P(a, r, y), P(b, r, y), P(b, r, y - 1.5), P(a, r, y - 1.5), n, col, i & 1 ? 1 : 0.94);
          f.quad(P(a, up, y), P(b, up, y), P(b, r, y), P(a, r, y), [0, 1, 0], col, 0.9);
        }
      });
      const m = f.mesh('abyssBell', this.game.scene, this.mat);
      m.parent = swing;
      m.doNotSyncBoundingInfo = false;
      m.refreshBoundingInfo();
      this.boxes('abyssChain', [...Array.from({ length: 9 }, (_, i) => [0, -1.6 - i * 1.5, 0, i & 1 ? 0.4 : 1, 1.2, i & 1 ? 1 : 0.4, '#5a5148'])], swing);
      const clap = new TransformNode('abyssClap', this.game.scene);
      clap.parent = swing;
      clap.position.y = -15;
      this.boxes('abyssClap', [[0, -14, 0, 0.6, 14, 0.6, '#5a5148'], [0, -18, 0, 2.6, 4, 2.6, '#6a5122']], clap);
      const ring = MeshBuilder.CreateTorus('abyssWave', { diameter: 2, thickness: 0.05, tessellation: 64 }, this.game.scene),
        rm = new StandardMaterial('abyssWave', this.game.scene);
      rm.disableLighting = true;
      rm.emissiveColor = new Color3(1, 0.82, 0.4);
      rm.alpha = 0;
      rm.disableDepthWrite = true;
      ring.material = rm;
      ring.applyFog = false;
      ring.isPickable = false;
      ring.position.set(q.x, q.y - 28, q.z);
      this.parts.set('bell', (o = { root, swing, clap, wave: ring, rm, dispose: () => (ring.dispose(), rm.dispose()) }));
    }
    const s = sinceBell(),
      hold = s < BELL_HOLD,
      k = Math.exp(-s / 9);
    o.root.setEnabled(on);
    // hörbar im ganzen Ring, je weiter weg, desto leiser
    this.still = false;
    if (dist < 1400 && hold && !this.zoom) {
      const near = clamp(1 - dist / 1400, 0, 1);
      this.still = dist < 700;
      if (!this.rung) {
        const snd = this.game.sound;
        for (const [f, w, d] of [[98, 1, 0], [147, 0.55, 40], [233, 0.3, 90], [98, 0.6, 2600], [147, 0.3, 2640], [98, 0.35, 5200]]) setTimeout(() => snd.chime(f, w * near * 1.6), d);
        if (this.still) this.game.ui.toast('Die Große Glocke läutet: Alles hält inne, sogar der Fluch.', 'info', 5000);
      }
      this.rung = true;
    } else if (!hold) this.rung = false;
    if (!on) return;
    o.swing.rotation.x = Math.sin(s * 1.5) * 0.26 * k;
    o.clap.rotation.x = -Math.sin(s * 1.5 - 0.5) * 0.4 * k;
    o.wave.setEnabled(s < 5);
    if (s < 5) {
      o.wave.scaling.set(6 + s * 90, 6 + s * 30, 6 + s * 90);
      o.rm.alpha = 0.55 * (1 - s / 5);
    }
  }

  // ------------------------------------------------------------------ Wasser, das hinaufströmt

  streamMat() {
    if (this._stream) return this._stream;
    const tex = new DynamicTexture('abyssStream', { width: 128, height: 256 }, this.game.scene, true),
      c = tex.getContext();
    c.fillStyle = 'rgba(120,190,215,0.62)';
    c.clearRect(0, 0, 128, 256);
    c.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 130; i++) {
      const x = Math.random() * 128,
        y = Math.random() * 256,
        h = 20 + Math.random() * 70;
      c.fillStyle = `rgba(${Math.random() < 0.5 ? '235,250,255' : '70,140,175'},${0.12 + Math.random() * 0.3})`;
      for (const o of [0, -256]) c.fillRect(Math.round(x / 4) * 4, y + o, 4, h);
    }
    tex.hasAlpha = true;
    tex.update();
    const m = (this._stream = new StandardMaterial('abyssStream', this.game.scene));
    m.diffuseTexture = tex;
    m.useAlphaFromDiffuseTexture = true;
    m.emissiveColor = new Color3(0.32, 0.42, 0.42);
    m.specularColor = Color3.Black();
    m.backFaceCulling = false;
    this.streamTex = tex;
    return m;
  }

  up(p) {
    const depth = -1 - p.y,
      A = this.A,
      on = depth > 1300 && depth < 3000;
    if (on)
      for (let k = Math.floor((depth - 560) / 40); k <= Math.floor((depth + 420) / 40); k++) {
        const f = A.fall(k);
        if (!f?.up || this.streams.has(k)) continue;
        const pos = [],
          uv = [],
          idx = [],
          rows = Math.ceil((f.to - f.from) / 6),
          N = 4;
        for (let i = 0; i <= rows; i++) {
          const d = Math.min(f.to, f.from + i * 6),
            base = A.base(d);
          // engste Stelle der Wand rundum nehmen, damit der Strom nicht im Fels verschwindet
          let R = 1e9;
          for (const e of [-3, 0, 3]) R = Math.min(R, A.wall(A.x + Math.cos(f.a) * base, -1 - d - e, A.z + Math.sin(f.a) * base, base, base));
          for (let j = 0; j <= N; j++) {
            const a = f.a + ((j / N - 0.5) * 2 * f.w * (1 + i / rows / 2)) / R,
              r = R - 1.4 - Math.cos((j / N - 0.5) * Math.PI) * 1.2;
            pos.push(Math.cos(a) * r, -(d - f.from), Math.sin(a) * r);
            uv.push((j / N) * Math.max(1, Math.round(f.w / 3)), -(d - f.from) / 16);
            if (i && j) {
              const q = i * (N + 1) + j;
              idx.push(q, q - 1, q - N - 2, q, q - N - 2, q - N - 1);
            }
          }
        }
        const m = new Mesh('abyssStream', this.game.scene),
          v = new VertexData(),
          n = [];
        VertexData.ComputeNormals(pos, idx, n);
        Object.assign(v, { positions: pos, indices: idx, normals: n, uvs: uv });
        v.applyToMesh(m);
        m.material = this.streamMat();
        m.position.set(A.x, -1 - f.from, A.z);
        m.isPickable = false;
        this.streams.set(k, m);
      }
    for (const [k, m] of this.streams)
      if (!on || Math.abs(k * 40 - depth) > 640) {
        m.dispose();
        this.streams.delete(k);
      }
    if (this.streamTex && this.streams.size) this.streamTex.vOffset = -((this.t * 0.55) % 1);
  }

  // ------------------------------------------------------------------ Schwebteilchen

  motes(dt, ring, p) {
    const q = ring && MOTES[ring.key],
      few = this.game.profile?.settings?.particles === false;
    if (!q || few) return this.dust?.setEnabled(false);
    if (!this.dust) {
      const n = (this.max = Math.max(...Object.values(MOTES).map((m) => m.n))),
        m = (this.dust = new Mesh('abyssDust', this.game.scene)),
        v = new VertexData(),
        idx = [];
      this.pos = new Float32Array(n * 12);
      this.col = new Float32Array(n * 16);
      for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      Object.assign(v, { positions: this.pos, colors: this.col, indices: idx });
      v.applyToMesh(m, true);
      const mat = (this.dustMat = new StandardMaterial('abyssDust', this.game.scene));
      mat.disableLighting = true;
      mat.emissiveColor = Color3.White();
      mat.backFaceCulling = false;
      m.material = mat;
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      this.grains = Array.from({ length: n }, (_, i) => ({ x: Math.random() * BOX * 2, y: Math.random() * BOX * 2, z: Math.random() * BOX * 2, k: i * 1.7 }));
    }
    const m = this.dust,
      yaw = this.game.player.yaw,
      [cx, cz] = [Math.cos(yaw), -Math.sin(yaw)],
      wrap = (v, c) => c + ((((v - c + BOX) % (BOX * 2)) + BOX * 2) % (BOX * 2)) - BOX,
      flip = this.A.flipped(-1 - p.y),
      up = flip ? 2.6 : q.up,
      step = this.still ? 0 : dt;
    if (this.kind !== q) {
      this.kind = q;
      this.grains.forEach((_, i) => {
        const c = rgb(q.cols[i % q.cols.length]);
        for (let j = 0; j < 4; j++) this.col.set([...c, 1], i * 16 + j * 4);
      });
      m.updateVerticesData(VertexBuffer.ColorKind, this.col);
    }
    m.setEnabled(true);
    m.position.set(p.x, p.y, p.z);
    for (let i = 0; i < this.max; i++) {
      const o = this.grains[i],
        s = i < q.n ? q.size * (0.6 + (i % 5) * 0.2) : 0;
      o.x += Math.sin(this.t * 0.6 + o.k) * q.drift * step;
      o.z += Math.cos(this.t * 0.5 + o.k * 1.3) * q.drift * step;
      o.y += up * (0.7 + (i % 4) * 0.2) * step;
      const x = wrap(o.x, p.x) - p.x,
        y = wrap(o.y, p.y) - p.y,
        z = wrap(o.z, p.z) - p.z,
        // hineinwachsen statt aufploppen
        w = s * clamp((BOX - Math.max(Math.abs(x), Math.abs(y), Math.abs(z))) / 4, 0, 1) * clamp((Math.hypot(x, y - 1.6, z) - 1.6) / 4, 0, 1),
        a = this.t + o.k,
        [ux, uy] = [Math.cos(a) * w, Math.sin(a) * w];
      this.pos.set([x - cx * ux, y - uy, z - cz * ux, x + cx * uy, y - ux, z + cz * uy, x + cx * ux, y + uy, z + cz * ux, x - cx * uy, y + ux, z - cz * uy], i * 12);
    }
    m.updateVerticesData(VertexBuffer.PositionKind, this.pos);
  }

  dispose() {
    this.leave();
    for (const o of this.parts.values()) {
      o.dispose?.();
      o.root.dispose();
    }
    this.parts.clear();
    for (const m of this.streams.values()) m.dispose();
    this.streams.clear();
    this._stream?.dispose(true, true);
    this._mat?.dispose();
    this.dust?.dispose();
    this.dustMat?.dispose();
    this._stream = this._mat = this.dust = null;
  }
}
/** Zeitplan des Himmelsschreiters: zeigt sich alle 13 Minuten für gut zwei */
export const BIRD_EVERY = 780;
export const birdShow = (now = Date.now(), seed = 0) => {
  const t = (now / 1000 + (hash3(seed, 1, 2, 3) * BIRD_EVERY) | 0) % BIRD_EVERY;
  return t < 140 ? t : -1;
};
