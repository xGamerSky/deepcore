/**
 * Höhlenportal (seit 0.11.1): Wer mit [H] zur Basis zurückkehrt, findet neben dem Startpunkt ein Portal, das genau
 * an die alte Stelle zurückführt. Es gehört nur dem eigenen Spieler, gilt für eine Reise und steht in
 * playerState.cave = { x, y, z, yaw, pitch, planet } – bleibt also auch nach dem Beenden erhalten.
 */
import { MeshBuilder, ShaderMaterial, Effect, TransformNode, Vector4 } from '../core/babylon.js';
import { blockMat, glowMat } from '../machines/Machine.js';

/** Ab dieser Entfernung zum Startpunkt lohnt sich ein Portal */
const MIN_DIST = 25;
const REACH = 2.2;

const VS = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vUV;
void main() { vUV = uv; gl_Position = viewProjection * world * vec4(position, 1.0); }`;
// Wirbel in groben Bildpunkten, passend zu den Blöcken
const FS = `
precision highp float;
varying vec2 vUV;
uniform float time;
void main() {
  vec2 g = (floor(vUV * vec2(20.0, 32.0)) + 0.5) / vec2(20.0, 32.0) - 0.5;
  g.y *= 1.5;
  float r = length(g);
  float a = atan(g.y, g.x);
  float s = sin(a * 3.0 + r * 16.0 - time * 2.2) * 0.5 + 0.5;
  float n = sin(g.x * 31.0 + time * 1.3) * sin(g.y * 27.0 - time * 1.7) * 0.5 + 0.5;
  float v = floor((s * 0.65 + n * 0.35) * 5.0) / 4.0;
  vec3 c = mix(vec3(0.16, 0.05, 0.36), vec3(0.72, 0.5, 1.0), v);
  c = mix(vec3(0.93, 0.86, 1.0), c, smoothstep(0.02, 0.16, r));
  gl_FragColor = vec4(c, 0.86);
}`;

export class ReturnPortal {
  constructor(game) {
    this.game = game;
    this.root = null;
    this.key = '';
    this.t = 0;
    /** letzte Stelle mit festem Boden (falls man im Sprung oder in der Lava zurückkehrt) */
    this.ground = null;
    this.groundT = 0;
  }

  /** Vor der Rückkehr: Stelle merken. Nahe am Startpunkt bleibt ein altes Portal unverändert. */
  remember() {
    const g = this.game,
      pl = g.player,
      h = g.state.base.home;
    const s = pl.onGround && !pl.inFluid ? pl.pos : this.ground || pl.pos;
    if (Math.hypot(s.x - h.x, s.y - h.y, s.z - h.z) < MIN_DIST) return;
    g.playerState.cave = { x: s.x, y: s.y, z: s.z, yaw: pl.yaw, pitch: pl.pitch, planet: g.state.meta.planet };
    this.ground = null;
  }

  get cave() {
    const c = this.game.playerState.cave;
    return c && c.planet === this.game.state.meta.planet && Number.isFinite(c.x + c.y + c.z) ? c : null;
  }

  /** Freier Platz vor dem Startpunkt, am liebsten im Blickfeld */
  findSpot() {
    const g = this.game,
      h = g.state.base.home,
      pl = g.player;
    const free = (x, y, z) =>
      [-0.9, 0, 0.9].every((dx) => [-0.9, 0, 0.9].every((dz) => !pl.collides(x + dx, y + 0.02, z + dz) && !pl.collides(x + dx, y + 1.1, z + dz))) && pl.collides(x, y - 0.3, z);
    for (const d of [4.5, 6, 3.5, 7.5, 9])
      for (const a of [0.5, -0.5, 0.9, -0.9, 0.2, 1.4, -1.4, 2.2, -2.2, Math.PI])
        for (const dy of [0, 1, -1, 2]) {
          const x = Math.floor(h.x + Math.sin(h.yaw + a) * d) + 0.5,
            z = Math.floor(h.z + Math.cos(h.yaw + a) * d) + 0.5,
            y = Math.floor(h.y) + dy;
          if (free(x, y, z)) return { x, y, z };
        }
    return { x: h.x + Math.sin(h.yaw) * 2.5, y: Math.floor(h.y), z: h.z + Math.cos(h.yaw) * 2.5 };
  }

  build() {
    const s = this.game.scene,
      h = this.game.state.base.home,
      p = this.findSpot();
    this.pos = p;
    const root = (this.root = new TransformNode('returnPortal', s));
    root.position.set(p.x, p.y, p.z);
    root.rotation.y = Math.atan2(h.x - p.x, h.z - p.z);
    const stone = blockMat(s, 'obsidian'),
      glow = glowMat(s, '#a47bff');
    const box = (w, hh, d, x, y, z, mat) => {
      const b = stone.diffuseTexture.blocks || 1,
        uv = (a, c) => new Vector4(0, 0, a / b, c / b);
      const m = MeshBuilder.CreateBox('portal', { width: w, height: hh, depth: d, wrap: true, faceUV: [uv(w, hh), uv(w, hh), uv(d, hh), uv(d, hh), uv(w, d), uv(w, d)] }, s);
      m.position.set(x, y, z);
      m.material = mat;
      m.parent = root;
      m.isPickable = false;
    };
    box(2.5, 0.2, 1, 0, 0.1, 0, stone);
    for (const x of [-0.95, 0.95]) {
      box(0.4, 2.5, 0.5, x, 1.45, 0, stone);
      for (const y of [0.75, 1.45, 2.15]) box(0.12, 0.3, 0.54, x, y, 0, glow);
      box(0.24, 0.24, 0.24, x, 3.18, 0, glow);
    }
    box(2.3, 0.36, 0.5, 0, 2.88, 0, stone);
    box(0.5, 0.12, 0.54, 0, 2.88, 0, glow);
    Effect.ShadersStore.returnPortalVertexShader = VS;
    Effect.ShadersStore.returnPortalFragmentShader = FS;
    const m = (this.swirl = new ShaderMaterial('returnPortalMat', s, 'returnPortal', { attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', 'time'], needAlphaBlending: true }));
    m.backFaceCulling = false;
    const plane = MeshBuilder.CreatePlane('portalSwirl', { width: 1.5, height: 2.5 }, s);
    plane.position.y = 1.45;
    plane.material = m;
    plane.parent = root;
    plane.isPickable = false;
  }

  clear() {
    this.root?.dispose(false, false);
    this.swirl?.dispose();
    this.root = this.swirl = null;
    this.key = '';
  }

  near(p) {
    return !!this.root && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < REACH && Math.abs(p.y - this.pos.y) < 2.5;
  }

  /** Beschriftung: wohin es geht */
  get label() {
    const y = Math.round(this.cave?.y ?? 0);
    return y < -8 ? `Zurück in die Tiefe (${(-y).toLocaleString('de-DE')} m)` : 'Zurück zur letzten Stelle';
  }

  enter() {
    const g = this.game,
      c = this.cave,
      pl = g.player;
    if (!c) return;
    // wurde die Stelle zugebaut: knapp darüber suchen, sonst genau dorthin
    let y = c.y + 0.02;
    for (let i = 0; i < 6 && pl.collides(c.x, y, c.z); i++) y = Math.floor(y) + 1.02;
    if (pl.collides(c.x, y, c.z)) y = c.y + 0.02;
    g.recallT = -1;
    g.heat = 0;
    pl.setPosition({ x: c.x, y, z: c.z, yaw: c.yaw, pitch: c.pitch });
    g.playerState.cave = null;
    g.sound.play('ui');
    this.clear();
  }

  update(dt) {
    const g = this.game,
      pl = g.player,
      c = this.cave;
    if ((this.groundT -= dt) <= 0) {
      this.groundT = 0.5;
      if (pl.onGround && !pl.inFluid && !g.rocket?.seat) this.ground = { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z };
    }
    const h = g.state.base.home;
    const key = c ? `${h.x},${h.y},${h.z}` : '';
    // erst in der Nähe aufstellen: dann ist das Gelände geladen und der Platz lässt sich prüfen
    if (key !== this.key && (!key || Math.hypot(pl.pos.x - h.x, pl.pos.y - h.y, pl.pos.z - h.z) < 40)) {
      this.clear();
      if (key) this.build();
      this.key = key;
    }
    if (this.swirl) this.swirl.setFloat('time', (this.t = (this.t + dt) % 1000));
  }

  dispose() {
    this.clear();
  }
}
