/**
 * Leben an den Orten (Sites.js): Rauchsäulen, die man von Weitem sieht, Dampfquellen, die ausbrechen, und die
 * Bewohner. Nur Darstellung – handeln und tauschen regelt der Host (multiplayer/Residents.js).
 */
import { MeshBuilder, StandardMaterial, DynamicTexture, Color3, TransformNode, Mesh } from '../core/babylon.js';
import { buildAvatar } from '../player/AvatarModel.js';
import { hash3 } from './Noise.js';
import { isPowered } from '../multiplayer/SitePower.js';
import { residentKey } from '../multiplayer/Residents.js';

const SEE = { large: 860, medium: 260, small: 150 };
/** Rauch: Anzahl Wolken, Höhe, Größe unten/oben, Dichte, Farbe */
const SMOKE = {
  temple: { n: 26, h: 130, a: 7, b: 44, alpha: 0.6, col: [0.17, 0.14, 0.13], life: 26, glow: 26 },
  forge: { n: 8, h: 20, a: 0.9, b: 4.6, alpha: 0.42, col: [0.3, 0.28, 0.28], life: 8 },
  camp: { n: 6, h: 9, a: 0.4, b: 2, alpha: 0.4, col: [0.42, 0.4, 0.39], life: 5, glow: 3.5 },
};
SMOKE.lab = { ...SMOKE.camp };
SMOKE.fisher = { n: 6, h: 10, a: 0.4, b: 2.4, alpha: 0.4, col: [0.62, 0.64, 0.67], life: 6 };
const STEAM = { n: 14, h: 5, a: 0.7, b: 3, alpha: 0.4, col: [0.86, 0.88, 0.9], life: 4 };
const ERUPT_EVERY = 38, // s
  ERUPT_FOR = 6;
const LOOKS = [
  { b: 0, sk: 1, h: 1, hc: 1, bd: 1, ey: 1, hg: 2, gc: 3, gl: 0, of: 1, c2: 2, bp: 1, pt: 0 },
  { b: 1, sk: 3, h: 3, hc: 0, bd: 0, ey: 2, hg: 0, gc: 1, gl: 0, of: 2, c2: 1, bp: 1, pt: 0 },
  { b: 2, sk: 2, h: 2, hc: 3, bd: 2, ey: 0, hg: 3, gc: 2, gl: 0, of: 0, c2: 3, bp: 0, pt: 0 },
];
/** Kleidung der Forscher und Fischer: dicke Jacke, Mütze, Rucksack */
const PARKA = [
  { b: 2, sk: 1, h: 1, hc: 2, bd: 2, ey: 1, hg: 2, gc: 1, gl: 1, of: 1, c2: 4, bp: 1, pt: 0 },
  { b: 2, sk: 4, h: 2, hc: 0, bd: 0, ey: 0, hg: 2, gc: 5, gl: 2, of: 1, c2: 7, bp: 1, pt: 0 },
  { b: 2, sk: 0, h: 3, hc: 5, bd: 0, ey: 2, hg: 2, gc: 3, gl: 1, of: 1, c2: 4, bp: 1, pt: 0 },
];
const PARKAS = ['#e0702a', '#c0282d', '#e2a52c'],
  OILSKIN = ['#d9a520', '#3f6f8a', '#5f7a3a'];
const COATS = ['#b5562e', '#3f7f78', '#7a5a9a', '#8a7a3a'];

export class SiteFx {
  constructor(game) {
    this.game = game;
    this.live = new Map();
    this.mats = {};
    this.t = 0;
    this.look = 0;
  }

  get sites() {
    return this.game.state.world.gen.sites;
  }

  mat(key, hex, glow = 0) {
    if (this.mats[key]) return this.mats[key];
    const m = new StandardMaterial('site_' + key, this.game.scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.08, 0.08, 0.08);
    if (glow) m.emissiveColor = m.diffuseColor.scale(glow);
    return (this.mats[key] = m);
  }

  /** Weicher, unregelmäßiger Wolkenfleck */
  puffTexture() {
    if (this.puff) return this.puff;
    const N = 128,
      t = (this.puff = new DynamicTexture('sitePuff', N, this.game.scene, true)),
      c = t.getContext();
    c.clearRect(0, 0, N, N);
    for (let i = 0; i < 26; i++) {
      const a = hash3(i, 1, 2, 9) * Math.PI * 2,
        d = Math.sqrt(hash3(i, 2, 2, 9)) * 30,
        r = 14 + hash3(i, 3, 2, 9) * 18,
        x = 64 + Math.cos(a) * d,
        y = 64 + Math.sin(a) * d;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.30)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, N, N);
    }
    t.hasAlpha = true;
    t.update();
    return t;
  }

  /** Weicher Lichtschein */
  glowTexture() {
    if (this.halo) return this.halo;
    const t = (this.halo = new DynamicTexture('siteHalo', 128, this.game.scene, true)),
      c = t.getContext(),
      g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [k, a] of [[0, 0.6], [0.2, 0.34], [0.45, 0.12], [0.75, 0.025], [1, 0]]) g.addColorStop(k, `rgba(255,255,255,${a})`);
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    t.hasAlpha = true;
    t.update();
    return t;
  }

  /** Säule aus Wolkenflecken an einem Punkt */
  column(at, s) {
    const g = this.game,
      root = new TransformNode('siteSmoke', g.scene);
    root.position.set(at.x, at.y, at.z);
    const m = new StandardMaterial('siteSmoke', g.scene);
    m.diffuseTexture = this.puffTexture();
    m.useAlphaFromDiffuseTexture = true;
    m.disableLighting = true;
    m.emissiveColor = new Color3(...s.col);
    m.specularColor = Color3.Black();
    m.disableDepthWrite = true;
    m.backFaceCulling = false;
    const puffs = [];
    for (let i = 0; i < s.n; i++) {
      const p = MeshBuilder.CreatePlane('sitePuff', { size: 1 }, g.scene);
      p.material = m;
      p.billboardMode = Mesh.BILLBOARDMODE_ALL;
      p.parent = root;
      p.isPickable = false;
      p.applyFog = false;
      p.alwaysSelectAsActiveMesh = true;
      puffs.push({ p, k: i / s.n, r: hash3(i, 4, 1, 7) });
    }
    let glow = null;
    if (s.glow) {
      glow = MeshBuilder.CreatePlane('siteGlow', { size: s.glow }, g.scene);
      const gm = new StandardMaterial('siteGlow', g.scene);
      gm.diffuseTexture = this.glowTexture();
      gm.useAlphaFromDiffuseTexture = true;
      gm.disableLighting = true;
      gm.emissiveColor = new Color3(1, 0.42, 0.1);
      gm.specularColor = Color3.Black();
      gm.disableDepthWrite = true;
      gm.alphaMode = 1; // additiv
      glow.material = gm;
      glow.billboardMode = Mesh.BILLBOARDMODE_ALL;
      glow.parent = root;
      glow.isPickable = false;
      glow.applyFog = false;
    }
    return {
      s,
      root,
      m,
      puffs,
      glow,
      dispose() {
        m.dispose();
        glow?.material.dispose();
        root.dispose();
      },
    };
  }

  drift(c, dt, dist, force = 1) {
    const { s } = c,
      day = this.game.day?.light ?? 1,
      fog = this.game.scene.fogColor;
    // in der Ferne nimmt der Rauch die Farbe des Dunsts an und blendet zuletzt aus
    const far = Math.min(1, dist / 900),
      light = 0.25 + 0.75 * day;
    const mix = (v, f) => v * light * (1 - far * 0.45) + f * far * 0.45;
    c.m.emissiveColor.set(mix(s.col[0], fog.r), mix(s.col[1], fog.g), mix(s.col[2], fog.b));
    const edge = Math.max(0, Math.min(1, (850 - dist) / 150));
    for (const q of c.puffs) {
      q.k += (dt * force) / s.life;
      if (q.k >= 1) {
        q.k -= 1;
        q.r = Math.random();
      }
      const k = q.k,
        size = s.a + (s.b - s.a) * Math.pow(k, 0.7);
      q.p.position.set((Math.sin(k * 5 + q.r * 6) * 0.25 + (q.r - 0.5) * 0.5) * size + k * k * s.h * 0.35, Math.pow(k, 0.8) * s.h * force, Math.cos(k * 4 + q.r * 9) * size * 0.25 + k * k * s.h * 0.12);
      q.p.scaling.setAll(size);
      q.p.rotation.z = q.r * 6 + k;
      q.p.visibility = s.alpha * Math.min(1, k * 14) * Math.min(1, (1 - k) * 2.2) * edge;
    }
    if (c.glow) c.glow.visibility = (0.12 + 0.6 * (1 - day)) * (0.8 + Math.sin(this.t * 5) * 0.08 + Math.sin(this.t * 13) * 0.05) * edge;
  }

  // ------------------------------------------------------------------ Bewohner

  /** Alter Schmiederoboter: rostiger Rumpf, Kettenfüße, Greifarm, ein glühendes Auge */
  robot(r) {
    const s = this.game.scene,
      root = new TransformNode('robot', s),
      body = new TransformNode('robotBody', s),
      head = new TransformNode('robotHead', s),
      arms = [];
    body.parent = root;
    head.parent = body;
    head.position.y = 1.5;
    const box = (parent, w, h, d, x, y, z, key, hex, glow) => {
      const b = MeshBuilder.CreateBox('robotPart', { width: w, height: h, depth: d }, s);
      b.position.set(x, y, z);
      b.material = this.mat(key, hex, glow);
      b.parent = parent;
      b.isPickable = false;
      return b;
    };
    for (const x of [-0.3, 0.3]) {
      box(root, 0.24, 0.26, 0.78, x, 0.15, 0, 'track', '#26262a');
      for (const z of [-0.26, 0, 0.26]) box(root, 0.26, 0.13, 0.13, x, 0.13, z, 'steel', '#8a8f98');
      box(root, 0.16, 0.34, 0.2, x * 0.8, 0.42, 0, 'steelD', '#4b4f57');
    }
    box(body, 0.78, 0.72, 0.52, 0, 0.94, 0, 'rust', '#9a5630');
    box(body, 0.84, 0.1, 0.58, 0, 1.32, 0, 'steelD', '#4b4f57');
    box(body, 0.84, 0.08, 0.58, 0, 0.6, 0, 'steelD', '#4b4f57');
    box(body, 0.42, 0.34, 0.05, 0, 0.98, 0.27, 'steelD', '#4b4f57');
    for (let i = 0; i < 3; i++) box(body, 0.34, 0.05, 0.03, 0, 0.88 + i * 0.1, 0.3, 'ember', '#ff7a1a', 1);
    for (const x of [-0.33, 0.33]) for (const y of [0.7, 1.22]) box(body, 0.06, 0.06, 0.03, x, y, 0.27, 'steel', '#8a8f98');
    box(body, 0.16, 0.5, 0.16, 0.22, 1.25, -0.32, 'steelD', '#4b4f57'); // Auspuff
    box(body, 0.2, 0.06, 0.2, 0.22, 1.52, -0.32, 'rustD', '#6b3a22');
    box(head, 0.46, 0.34, 0.4, 0, 0.12, 0, 'rustL', '#b57042');
    box(head, 0.5, 0.06, 0.44, 0, 0.3, 0, 'steelD', '#4b4f57');
    box(head, 0.34, 0.14, 0.04, 0, 0.14, 0.2, 'black', '#121216');
    const eye = box(head, 0.12, 0.1, 0.04, 0.06, 0.14, 0.22, 'eye', '#ffc24a', 1);
    box(head, 0.03, 0.26, 0.03, -0.17, 0.44, -0.1, 'steel', '#8a8f98');
    box(head, 0.07, 0.07, 0.07, -0.17, 0.6, -0.1, 'ember', '#ff7a1a', 1);
    for (const x of [-1, 1]) {
      const a = new TransformNode('robotArm', s);
      a.parent = body;
      a.position.set(x * 0.5, 1.2, 0);
      box(a, 0.2, 0.2, 0.24, 0, 0, 0, 'steelD', '#4b4f57');
      box(a, 0.13, 0.46, 0.13, 0, -0.3, 0, 'steel', '#8a8f98');
      box(a, 0.17, 0.3, 0.17, 0, -0.62, 0.02, 'rust', '#9a5630');
      if (x > 0) {
        box(a, 0.08, 0.08, 0.5, 0, -0.78, 0.18, 'wood', '#6b4a2b'); // Hammer
        box(a, 0.2, 0.2, 0.2, 0, -0.78, 0.46, 'steelD', '#4b4f57');
      } else for (const q of [-0.05, 0.05]) box(a, 0.04, 0.16, 0.08, q, -0.84, 0.04, 'steelD', '#4b4f57');
      arms.push(a);
    }
    root.position.set(r.x, r.y, r.z);
    root.rotation.y = r.yaw;
    return {
      root,
      move: (t, near) => {
        head.rotation.y = near ? 0 : Math.sin(t * 0.6) * 0.5;
        body.position.y = Math.sin(t * 2.2) * 0.012;
        arms[1].rotation.x = near ? -0.35 + Math.sin(t * 2.4) * 0.12 : Math.sin(t * 0.9) * 0.06;
        arms[0].rotation.x = near ? -0.9 + Math.sin(t * 3.1) * 0.2 : 0;
        eye.scaling.y = t % 4.3 < 0.14 ? 0.15 : 1;
      },
      dispose: () => root.dispose(),
    };
  }

  researcher(r) {
    return this.settler(r, PARKA, PARKAS);
  }
  fisher(r) {
    return this.settler(r, PARKA, OILSKIN);
  }

  settler(r, looks = LOOKS, coats = COATS) {
    const n = Math.floor(hash3(r.x, 5, r.z, 77) * 1e6),
      av = buildAvatar(this.game.scene, looks[n % looks.length], coats[(n >> 4) % coats.length], 'settler', { tool: false });
    av.root.position.set(r.x, r.y, r.z);
    av.root.rotation.y = r.yaw;
    return {
      root: av.root,
      move: (t, near) => {
        av.armR.rotation.x = near ? -0.5 + Math.sin(t * 3) * 0.14 : Math.sin(t * 1.2) * 0.04;
        av.armL.rotation.x = Math.sin(t * 1.2 + 1) * 0.04;
        if (av.head) av.head.rotation.y = near ? 0 : Math.sin(t * 0.5) * 0.4;
      },
      dispose: () => av.dispose(),
    };
  }

  // ------------------------------------------------------------------ Ablauf

  /** Orte in Sichtweite aufbauen, entfernte abräumen */
  scan() {
    const p = this.game.player.pos,
      want = new Map();
    if (this.sites)
      for (const size of this.sites.sizes)
        for (const { site } of this.sites.around(size, p.x, p.z, SEE[size])) if (site.smoke || site.vent || site.resident || site.beacon || site.lamps) want.set(`${site.kind}:${site.x},${site.z}`, site);
    for (const [k, o] of this.live)
      if (want.get(k) !== o.site) {
        o.smoke?.dispose();
        o.steam?.dispose();
        o.npc?.dispose();
        o.beacon?.dispose();
        this.live.delete(k);
      }
    for (const [k, site] of want) {
      if (this.live.has(k)) continue;
      this.live.set(k, {
        site,
        smoke: site.smoke && SMOKE[site.kind] ? this.column(site.smoke, SMOKE[site.kind]) : null,
        steam: site.vent ? this.column(site.vent, STEAM) : null,
        phase: hash3(site.x, 6, site.z, 5) * ERUPT_EVERY,
      });
    }
  }

  update(dt) {
    const g = this.game,
      p = g.player.pos;
    this.t += dt;
    if ((this.look -= dt) <= 0) {
      this.look = 0.7;
      this.scan();
    }
    for (const o of this.live.values()) {
      const s = o.site,
        d = Math.hypot(s.x - p.x, s.z - p.z);
      if (o.smoke) this.drift(o.smoke, dt, d);
      if (s.beacon) this.blink((o.beacon ||= this.light(s.beacon, s.size === 'large' ? 11 : 4)), s.power && this.powered(s), d);
      if (o.steam) {
        const now = (Date.now() / 1000 + o.phase) % ERUPT_EVERY,
          on = now < ERUPT_FOR,
          want = on ? 3.4 : 0.8;
        o.force = (o.force ?? 0.8) + (want - (o.force ?? 0.8)) * Math.min(1, dt * 2.2);
        this.drift(o.steam, dt, d, o.force);
        if (on && !o.on && d < 60) g.sound.playFx('explosion', 0.22 * (1 - d / 60));
        if (on && d < 70 && Math.random() < dt * 22) g.effects.burst(s.vent.x, s.vent.y + Math.random() * 7, s.vent.z, Math.random() < 0.6 ? '#e6eef2' : '#b9cdd6', 3, 1.2);
        o.on = on;
      }
      const r = s.resident;
      if (!r) continue;
      if (d < 70 && !o.npc) o.npc = this[r.type](r);
      if (d > 90 && o.npc) {
        o.npc.dispose();
        o.npc = null;
      }
      if (!o.npc) continue;
      const near = Math.hypot(p.x - r.x, p.z - r.z) < 8,
        yaw = near ? Math.atan2(p.x - r.x, p.z - r.z) : r.yaw,
        rot = o.npc.root.rotation;
      rot.y += ((((yaw - rot.y + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 4);
      o.npc.move(this.t, near);
    }
  }

  /** Läuft der Strom an diesem Ort? (Orte ohne Generator: immer) */
  powered(site) {
    return !site.power || isPowered(this.game.state.meta, this.game.state.meta.planet, site);
  }

  /** Lichtpunkt, der auch durch den Dunst zu sehen ist */
  light(at, size) {
    const m = new StandardMaterial('siteLight', this.game.scene),
      p = MeshBuilder.CreatePlane('siteLight', { size }, this.game.scene);
    m.diffuseTexture = this.glowTexture();
    m.useAlphaFromDiffuseTexture = true;
    m.disableLighting = true;
    m.specularColor = Color3.Black();
    m.disableDepthWrite = true;
    m.alphaMode = 1; // additiv
    p.material = m;
    p.billboardMode = Mesh.BILLBOARDMODE_ALL;
    p.isPickable = false;
    p.applyFog = false;
    p.position.set(at.x, at.y, at.z);
    return {
      p,
      m,
      dispose() {
        m.dispose();
        p.dispose();
      },
    };
  }

  /** Mastlicht: rot blinkend; läuft der Generator einer Station, leuchtet es ruhig in Grün */
  blink(l, green, dist) {
    const beat = this.t % 2.4,
      k = green ? 0.85 + Math.sin(this.t * 1.5) * 0.1 : Math.max(0, beat < 0.25 ? beat * 4 : 1 - (beat - 0.25) * 1.6);
    green ? l.m.emissiveColor.set(0.3, 1, 0.55) : l.m.emissiveColor.set(1, 0.16, 0.1);
    // in der Ferne größer zeichnen, damit der Punkt nicht verschwindet
    l.p.scaling.setAll(1 + dist / 160);
    l.p.visibility = k * Math.max(0, Math.min(1, (850 - dist) / 150));
  }

  /** Lampen der Orte für den Lichtpool (WorldFx) */
  lampsNear(p) {
    const out = [];
    for (const { site } of this.live.values()) {
      if (!site.lamps || !this.powered(site)) continue;
      for (const l of site.lamps) {
        const d = (l.x - p.x) ** 2 + (l.y - p.y) ** 2 + (l.z - p.z) ** 2;
        if (d < 32 * 32) out.push({ x: l.x, y: l.y, z: l.z, d, lava: false, lamp: l.range || 15, col: l.col });
      }
    }
    return out;
  }

  /** Eine Station wurde eingeschaltet */
  onPower(key) {
    const g = this.game,
      planet = g.state.meta.planet;
    for (const { site } of this.live.values()) {
      if (!site.power || residentKey(planet, site) !== key) continue;
      const d = Math.hypot(site.power.x - g.player.pos.x, site.power.z - g.player.pos.z);
      if (d < 60) g.sound.playFx('explosion', 0.25 * (1 - d / 60));
    }
  }

  /** Schaltpult einer Station direkt vor dem Spieler (für [E]) */
  consoleNear(p) {
    for (const { site } of this.live.values()) {
      const c = site.power;
      if (c && Math.hypot(c.x - p.x, c.z - p.z) < 3 && Math.abs(c.y - p.y) < 3) return site;
    }
    return null;
  }

  /** Bewohner direkt vor dem Spieler (für [E]) */
  residentNear(p) {
    for (const { site } of this.live.values()) {
      const r = site.resident;
      if (r && Math.hypot(r.x - p.x, r.z - p.z) < 3.2 && Math.abs(r.y - p.y) < 3) return site;
    }
    return null;
  }

  dispose() {
    for (const o of this.live.values()) {
      o.smoke?.dispose();
      o.steam?.dispose();
      o.npc?.dispose();
      o.beacon?.dispose();
    }
    this.live.clear();
    this.puff?.dispose();
    this.halo?.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
