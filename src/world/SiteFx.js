/**
 * Leben an den Orten (Sites.js): Rauchsäulen, die man von Weitem sieht, Dampfquellen, die ausbrechen, Lichtsäulen,
 * Springpilze, Klangkristalle und die Bewohner. Nur Darstellung und Bewegung des eigenen Spielers – handeln und tauschen regelt der Host (multiplayer/Residents.js).
 */
import { MeshBuilder, StandardMaterial, DynamicTexture, Color3, TransformNode, Mesh } from '../core/babylon.js';
import { buildAvatar } from '../player/AvatarModel.js';
import { hash3 } from './Noise.js';
import { isPowered, BRIDGE_REACH } from '../multiplayer/SitePower.js';
import { lookAround } from '../ui/ResidentUI.js';
import { tr } from '../core/i18n.js';
import { residentKey } from '../multiplayer/Residents.js';

const SEE = { start: 260, large: 860, medium: 260, small: 150, lair: 190 };
/** Rauch: Anzahl Wolken, Höhe, Größe unten/oben, Dichte, Farbe */
const SMOKE = {
  temple: { n: 26, h: 130, a: 7, b: 44, alpha: 0.6, col: [0.17, 0.14, 0.13], life: 26, glow: 26 },
  forge: { n: 8, h: 20, a: 0.9, b: 4.6, alpha: 0.42, col: [0.3, 0.28, 0.28], life: 8 },
  camp: { n: 6, h: 9, a: 0.4, b: 2, alpha: 0.4, col: [0.42, 0.4, 0.39], life: 5, glow: 3.5 },
};
SMOKE.lab = { ...SMOKE.camp };
for (const k of ['village', 'suburb', 'castle1', 'castle2', 'castle3']) SMOKE[k] = { ...SMOKE.forge, n: 6, h: 12 };
SMOKE.campfire = SMOKE.wreck = { ...SMOKE.camp };
for (const k of ['goblin_hut', 'goblin_village', 'orc_village', 'orc_fort', 'ogre_cave']) SMOKE[k] = { ...SMOKE.camp };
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
const VILLAGE = [
    { b: 0, sk: 1, h: 2, hc: 2, bd: 2, ey: 1, hg: 3, gc: 2, gl: 0, of: 0, c2: 2, bp: 0, pt: 0 },
    { b: 1, sk: 2, h: 3, hc: 1, bd: 0, ey: 2, hg: 3, gc: 1, gl: 0, of: 0, c2: 1, bp: 0, pt: 0 },
    { b: 0, sk: 3, h: 1, hc: 4, bd: 1, ey: 0, hg: 0, gc: 3, gl: 0, of: 1, c2: 3, bp: 1, pt: 0 },
  ],
  LINEN = ['#e8dfc8', '#c9b48a', '#a8b7c4'],
  VELVET = ['#7a2f4a', '#2f5a4a', '#4a3a7a'];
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

  miller(r) {
    return this.settler(r, VILLAGE, LINEN);
  }
  angler(r) {
    return this.settler(r, VILLAGE, OILSKIN);
  }
  merchant(r) {
    return this.settler(r, VILLAGE, VELVET);
  }
  researcher(r) {
    return this.settler(r, PARKA, PARKAS);
  }
  fisher(r) {
    return this.settler(r, PARKA, OILSKIN);
  }

  /** Bewohner von Nexaris: schmal, großer Kopf mit dunklen Augen, leuchtende Fühler, Umhang */
  xeno(r) {
    const s = this.game.scene,
      n = Math.floor(hash3(r.x, 5, r.z, 77) * 1e6),
      [skin, dark, robe, trim] = [['#7fd6c4', '#5aa898', '#4a3a7a', '#ff86e2'], ['#a99be6', '#8274c0', '#235a63', '#5ef2e2'], ['#e0a3cf', '#b77ba8', '#2f3f73', '#ffd27a']][n % 3],
      k = 'xeno' + (n % 3),
      root = new TransformNode('xeno', s),
      body = new TransformNode('xenoBody', s),
      head = new TransformNode('xenoHead', s),
      arms = [];
    const box = (parent, w, h, d, x, y, z, key, hex, glow) => {
      const b = MeshBuilder.CreateBox('xenoPart', { width: w, height: h, depth: d }, s);
      b.position.set(x, y, z);
      b.material = this.mat(k + key, hex, glow);
      b.parent = parent;
      b.isPickable = false;
      return b;
    };
    body.parent = root;
    head.parent = body;
    head.position.y = 1.32;
    for (const x of [-0.11, 0.11]) {
      box(root, 0.11, 0.42, 0.12, x, 0.24, 0, 'dark', dark);
      box(root, 0.15, 0.08, 0.26, x, 0.04, 0.05, 'skin', skin, 0.3);
    }
    // Umhang: nach unten weiter, mit leuchtendem Saum
    box(body, 0.34, 0.34, 0.24, 0, 1.06, 0, 'robe', robe);
    box(body, 0.4, 0.3, 0.3, 0, 0.78, 0, 'robe', robe);
    box(body, 0.48, 0.26, 0.38, 0, 0.52, 0, 'robe', robe);
    box(body, 0.5, 0.04, 0.4, 0, 0.4, 0, 'trim', trim, 0.8);
    box(body, 0.06, 0.62, 0.02, 0, 0.84, 0.17, 'trim', trim, 0.8);
    box(body, 0.42, 0.08, 0.32, 0, 1.24, 0, 'robeL', trim, 0.25);
    box(body, 0.1, 0.12, 0.1, 0, 1.31, 0, 'dark', dark);
    // Kopf: oben breit, unten schmal
    box(head, 0.3, 0.12, 0.3, 0, 0.1, 0.01, 'skin', skin, 0.3);
    box(head, 0.44, 0.24, 0.42, 0, 0.27, 0, 'skin', skin);
    box(head, 0.36, 0.1, 0.36, 0, 0.43, -0.01, 'skin', skin);
    const eyes = [];
    for (const x of [-1, 1]) {
      const e = box(head, 0.13, 0.15, 0.03, x * 0.115, 0.26, 0.21, 'eye', '#0e1020');
      box(e, 0.04, 0.045, 0.012, -0.025, 0.035, 0.016, 'shine', '#ffffff', 1);
      eyes.push(e);
      for (let i = 0; i < 3; i++) box(head, 0.035, 0.1, 0.035, x * (0.11 + i * 0.03), 0.52 + i * 0.09, -0.06 - i * 0.025, 'dark', dark);
      box(head, 0.09, 0.09, 0.09, x * 0.19, 0.81, -0.12, 'trim', trim, 0.8);
      const a = new TransformNode('xenoArm', s);
      a.parent = body;
      a.position.set(x * 0.23, 1.2, 0);
      box(a, 0.12, 0.26, 0.15, 0, -0.1, 0, 'robe', robe);
      box(a, 0.075, 0.4, 0.075, 0, -0.42, 0, 'skin', skin);
      for (const q of [-0.03, 0.03]) box(a, 0.03, 0.13, 0.05, q, -0.67, 0, 'skin', skin);
      arms.push(a);
    }
    box(head, 0.1, 0.015, 0.02, 0, 0.11, 0.165, 'dark', dark);
    root.position.set(r.x, r.y, r.z);
    root.rotation.y = r.yaw;
    return {
      root,
      move: (t, near) => {
        body.position.y = Math.sin(t * 1.6) * 0.015;
        head.rotation.z = Math.sin(t * 0.7) * 0.06 + (near ? 0.08 : 0);
        head.rotation.y = near ? 0 : Math.sin(t * 0.4) * 0.6;
        arms[0].rotation.x = Math.sin(t * 1.1) * 0.06;
        arms[1].rotation.x = near ? -2.4 : -Math.sin(t * 1.1) * 0.06;
        arms[1].rotation.z = near ? 0.25 + Math.sin(t * 5) * 0.25 : 0;
        for (const e of eyes) e.scaling.y = t % 3.7 < 0.12 ? 0.1 : 1;
      },
      dispose: () => root.dispose(),
    };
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
        for (const { site } of this.sites.around(size, p.x, p.z, SEE[size])) if (site.smoke || site.vent || site.resident || site.beacon || site.lamps || site.bounce || site.blades || site.post) want.set(`${site.kind}:${site.x},${site.z}`, site);
    for (const [k, o] of this.live)
      if (want.get(k) !== o.site) {
        o.smoke?.dispose();
        o.steam?.dispose();
        o.npc?.dispose();
        o.beacon?.dispose();
        for (const x of [...(o.extra || []), ...(o.halos || [])]) x.dispose();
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
    this.carry(dt);
    if ((this.look -= dt) <= 0) {
      this.look = 0.7;
      this.scan();
    }
    for (const o of this.live.values()) {
      const s = o.site,
        d = Math.hypot(s.x - p.x, s.z - p.z);
      if (o.smoke) this.drift(o.smoke, dt, d);
      if (s.beacon) this.blink((o.beacon ||= this.light(s.beacon, s.size === 'large' ? 11 : 4)), s.power && this.powered(s), d);
      if (s.lifts) this.shine(o, d);
      if (s.song) this.sing(o, d);
      if (s.halos) this.glimmer(o, d);
      if (s.blades) this.turn(o, d);
      if (s.post) this.arrows(o, d);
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
      if (!site.lamps || (site.power && !site.power.lever && !site.song && !this.powered(site))) continue;
      for (const l of site.lamps) {
        const d = (l.x - p.x) ** 2 + (l.y - p.y) ** 2 + (l.z - p.z) ** 2;
        if (d < 32 * 32) out.push({ x: l.x, y: l.y, z: l.z, d, lava: false, lamp: l.range || 15, col: l.col });
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ Nexaris

  /** Lichtsäulen, Springpilze und Lichtbrücken wirken auf den eigenen Spieler */
  carry(dt) {
    const g = this.game,
      pl = g.player,
      p = pl.pos;
    this.beam = null;
    if (pl.seatPos || pl.grapple) return;
    this.askT = (this.askT || 0) - dt;
    for (const { site } of this.live.values()) {
      for (const l of site.lifts || []) {
        if (Math.hypot(p.x - l.x, p.z - l.z) > l.r || p.y < l.y - 1 || p.y > l.top + 1.5) continue;
        const down = g.input.isDown('ShiftLeft') || g.input.isDown('ShiftRight');
        this.beam = l;
        pl.vel.y = down ? -9 : Math.max(-3, Math.min(10, (l.top + 0.12 - p.y) * 6)) + 0.4;
        if (!this.wasBeam) g.sound.chime(330, 0.5);
      }
      for (const b of site.bounce || []) {
        if (!pl.onGround || p.y < b.y - 0.2 || p.y > b.y + 0.4 || Math.hypot(p.x - b.x, p.z - b.z) > b.r) continue;
        pl.vel.y = 17;
        pl.onGround = false;
        g.sound._ensure() && g.sound._tone(g.sound.ctx.currentTime, 0.32, 'sine', 190, 520, g.sound.volume * 0.22);
        g.effects.burst(p.x, p.y, p.z, '#ffd0ea', 10, 1.4);
      }
      if (site.bridges && this.askT <= 0) this.askBridge(site, p);
    }
    this.wasBeam = !!this.beam;
  }

  /** Fehlt vor den Füßen ein Stück Lichtbrücke? Dann den Host darum bitten */
  askBridge(site, p) {
    const g = this.game,
      w = g.state.world;
    let lack = 0;
    for (const b of site.bridges)
      for (const [x, y, z] of b.cells) {
        if (Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) > BRIDGE_REACH - 1.5 || Math.abs(y + 1 - p.y) > 5 || w.getBlock(x, y, z)) continue;
        if (lack++ < 6) g.effects.burst(x + 0.5, y + 1, z + 0.5, '#9ff6ee', 3, 0.7);
      }
    if (!lack) return;
    this.askT = 0.2;
    g.net.sendToHost({ t: 'siteBridge', x: site.x, z: site.z });
    if (this.t - (this.rang || 0) > 0.35) g.sound.chime([523, 587, 698, 784, 880][Math.floor(this.t * 3) % 5], 0.35);
    this.rang = this.t;
  }

  /** Lichtsäule, unten hell und nach oben verblassend */
  shine(o, dist) {
    const g = this.game;
    o.extra ||= o.site.lifts.flatMap((l) =>
      [[2.9, 0.38], [1.3, 0.42]].map(([d, a]) => {
        const m = new StandardMaterial('siteRay', g.scene),
          c = MeshBuilder.CreateCylinder('siteRay', { height: l.ray, diameter: d, tessellation: 20, cap: Mesh.NO_CAP }, g.scene);
        if (!this.rayTex) {
          const t = (this.rayTex = new DynamicTexture('siteRay', { width: 4, height: 256 }, g.scene, true)),
            x = t.getContext(),
            v = x.createLinearGradient(0, 0, 0, 256);
          for (const [k, q] of [[0, 0], [0.5, 0.35], [1, 0.8]]) v.addColorStop(k, `rgba(255,255,255,${q})`);
          x.clearRect(0, 0, 4, 256);
          x.fillStyle = v;
          x.fillRect(0, 0, 4, 256);
          t.hasAlpha = true;
          t.update();
        }
        m.diffuseTexture = this.rayTex;
        m.useAlphaFromDiffuseTexture = true;
        m.disableLighting = true;
        m.emissiveColor = new Color3(0.4, 1, 0.95);
        m.specularColor = Color3.Black();
        m.disableDepthWrite = true;
        m.backFaceCulling = false;
        m.alphaMode = 1; // additiv
        c.material = m;
        c.isPickable = false;
        c.applyFog = false;
        c.position.set(l.x, l.y + l.ray / 2, l.z);
        return {
          c,
          a,
          dispose() {
            m.dispose();
            c.dispose();
          },
        };
      }),
    );
    const day = g.day?.light ?? 1,
      edge = Math.max(0, Math.min(1, (850 - dist) / 150)),
      wide = 1 + dist / 220;
    for (const r of o.extra) {
      r.c.scaling.set(wide, 1, wide);
      r.c.visibility = r.a * (this.beam ? 0.35 : 1) * (0.5 + 0.35 * (1 - day)) * (0.92 + Math.sin(this.t * 2.1) * 0.08) * edge;
    }
    const l = o.site.lifts[0];
    if (dist < 60 && Math.random() < 0.25) g.effects.burst(l.x + (Math.random() - 0.5) * 2.4, l.y + Math.random() * (l.top - l.y), l.z + (Math.random() - 0.5) * 2.4, '#b8fff6', 1, 0.5);
  }

  /** Lichter, die nachts glimmen (Kristallspitzen, Leuchtstein des versunkenen Tempels) */
  glimmer(o, dist) {
    const day = this.game.day?.light ?? 1,
      edge = Math.max(0, Math.min(1, (850 - dist) / 150));
    o.halos ||= o.site.halos.map((q) => {
      const h = this.light(q, q.size);
      h.m.emissiveColor.set(...q.col);
      return h;
    });
    for (const [i, h] of o.halos.entries()) h.p.visibility = Math.max(0, 0.8 - day) * (0.85 + Math.sin(this.t * 0.9 + i * 2) * 0.15) * edge;
  }

  // ------------------------------------------------------------------ Terra

  /** Windmühlenflügel: vier Arme mit Gitter und Segeltuch, drehen sich im Wind */
  turn(o, dist) {
    const g = this.game,
      { blades: q } = o.site;
    if (!o.extra) {
      const root = new TransformNode('mill', g.scene);
      root.position.set(q.x, q.y, q.z);
      const box = (parent, w, h, d, x, y, z, key, hex) => {
        const b = MeshBuilder.CreateBox('millPart', { width: w, height: h, depth: d }, g.scene);
        b.position.set(x, y, z);
        b.material = this.mat(key, hex);
        b.parent = parent;
        b.isPickable = false;
        return b;
      };
      box(root, 0.7, 0.7, 1.4, 0, 0, 0.3, 'millHub', '#4a3222');
      for (let i = 0; i < 4; i++) {
        const arm = new TransformNode('millArm', g.scene);
        arm.parent = root;
        arm.rotation.z = (i * Math.PI) / 2;
        box(arm, 0.24, q.r, 0.2, 0, q.r / 2, -0.3, 'millBeam', '#5d4029');
        box(arm, 0.1, q.r - 2, 0.1, 1.5, q.r / 2 + 0.9, -0.3, 'millBeam', '#5d4029');
        for (let k = 0; k <= 5; k++) box(arm, 1.6, 0.09, 0.1, 0.75, 1.9 + (k * (q.r - 2)) / 5, -0.3, 'millBeam', '#5d4029');
        box(arm, 1.34, q.r - 2.3, 0.04, 0.8, q.r / 2 + 0.9, -0.24, 'millCloth', '#efe6d2');
      }
      o.root = root;
      o.angle = hash3(o.site.x, 1, o.site.z, 3) * 6;
      o.extra = [{ dispose: () => root.dispose() }];
    }
    o.root.setEnabled(dist < 240);
    o.angle += (g.engine.getDeltaTime() / 1000) * (0.35 + Math.min(1, (g.weather?.wind ?? 3) / 14) * 0.9);
    o.root.rotation.z = -o.angle;
  }

  /** Wegweiser: Pfeile mit Name und Entfernung zum nächsten mittleren und großen Ort */
  arrows(o, dist) {
    if (!o.extra) {
      if (dist > 70) return;
      const s = o.site,
        q = s.post;
      const goals = ['large', 'medium'].map((size) => this.sites.around(size, s.x, s.z, size === 'large' ? 6500 : 2500)[0]).filter(Boolean);
      o.extra = goals.map(({ site: t, d }, i) => {
        const root = new TransformNode('arrow', this.game.scene),
          text = `${tr(t.name)}  ${d >= 1000 ? (d / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' km' : Math.round(d / 10) * 10 + ' m'}`,
          drop = [];
        root.position.set(q.x, q.y + 0.55 - i * 0.62, q.z);
        root.rotation.y = Math.atan2(-(t.z - s.z), t.x - s.x);
        for (const back of [false, true]) {
          const tex = new DynamicTexture('arrow', { width: 512, height: 112 }, this.game.scene, true),
            c = tex.getContext(),
            m = new StandardMaterial('arrow', this.game.scene),
            p = MeshBuilder.CreatePlane('arrow', { width: 2.4, height: 0.525 }, this.game.scene);
          c.clearRect(0, 0, 512, 112);
          c.save();
          if (back) {
            c.translate(512, 0);
            c.scale(-1, 1);
          }
          c.beginPath();
          for (const [x, y] of [[6, 10], [440, 10], [506, 56], [440, 102], [6, 102], [30, 56]]) c.lineTo(x, y);
          c.closePath();
          c.fillStyle = '#a5743f';
          c.fill();
          c.lineWidth = 7;
          c.strokeStyle = '#5a3a1e';
          c.stroke();
          c.restore();
          c.fillStyle = '#2b190b';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          let size = 40;
          do c.font = `bold ${size}px sans-serif`;
          while (c.measureText(text).width > 385 && (size -= 2) > 16);
          c.fillText(text, back ? 266 : 246, 58);
          tex.hasAlpha = true;
          tex.update();
          m.diffuseTexture = tex;
          m.specularColor = Color3.Black();
          m.emissiveColor = new Color3(0.12, 0.1, 0.08);
          m.useAlphaFromDiffuseTexture = true;
          p.material = m;
          p.parent = root;
          p.isPickable = false;
          p.position.set(0.75, 0, back ? 0.19 : -0.19);
          if (back) p.rotation.y = Math.PI;
          drop.push(tex, m);
        }
        return {
          root,
          dispose() {
            for (const x of drop) x.dispose();
            root.dispose();
          },
        };
      });
    }
    for (const x of o.extra) x.root.setEnabled(dist < 80);
  }

  /** Ein Kristall wurde angeschlagen (n) oder der Altar spielt die Melodie vor (-1) */
  onSong(x, z, n) {
    for (const o of this.live.values()) {
      const s = o.site;
      if (!s.song || s.x !== x || s.z !== z) continue;
      o.tune = n < 0 ? s.song.seq.map((k, i) => ({ k, t: this.t + 0.3 + i * 0.75 })) : [...(o.tune || []).filter((q) => q.t <= this.t), { k: n, t: this.t }];
    }
  }

  /** Klangkristalle: leuchten beim Klingen auf */
  sing(o, dist) {
    const { notes } = o.site.song,
      g = this.game;
    if (dist > 90 && !o.extra) return;
    o.extra ||= notes.map((q) => {
      const l = this.light({ x: q.x, y: q.y + 1, z: q.z }, 7);
      l.m.emissiveColor.set(...q.col);
      l.v = 0;
      return l;
    });
    for (const q of o.tune || [])
      if (!q.done && q.t <= this.t) {
        q.done = true;
        const c = notes[q.k];
        o.extra[q.k].v = 1;
        g.sound.chime(c.f, Math.max(0, 1 - dist / 60));
        g.effects.burst(c.x, c.y + 1, c.z, Color3.FromArray(c.col).toHexString(), 14, 1.6);
      }
    if (o.tune) o.tune = o.tune.filter((q) => !q.done);
    const night = 1 - (g.day?.light ?? 1);
    for (const l of o.extra) {
      l.v = Math.max(0, l.v - g.engine.getDeltaTime() / 1100);
      l.p.visibility = Math.min(1, l.v * 1.2 + 0.1 + night * 0.2) * Math.max(0, Math.min(1, (90 - dist) / 30));
    }
  }

  /** Klangkristall, Altar, Fernrohr oder Lichtsäule direkt vor dem Spieler */
  spotNear(p) {
    if (this.beam) return { kind: 'info', label: 'Lichtsäule · <span class="key">Shift</span>nach unten' };
    const g = this.game,
      by = (q, r) => q && Math.hypot(q.x - p.x, q.z - p.z) < r && Math.abs(q.y - p.y) < 3;
    for (const { site: s } of this.live.values()) {
      if (s.power?.lever && by(s.power, 2.8) && !this.powered(s)) return { kind: 'site', label: '<span class="key">E</span>Alten Hebel umlegen', act: () => g.net.sendToHost({ t: 'sitePower', x: s.x, z: s.z }) };
      if (by(s.scope, 2.8)) return { kind: 'site', label: '<span class="key">E</span>Durchs Fernrohr schauen', act: () => lookAround(g, s) };
      if (!s.song) continue;
      const strike = (n) => () => g.net.sendToHost({ t: 'siteSong', x: s.x, z: s.z, n });
      // Altar und Kristalle stehen dicht beieinander: das Nächste zählt
      const far = (q) => Math.hypot(q.x - p.x, q.z - p.z),
        n = [s.power, ...s.song.notes].reduce((m, q, i, l) => (by(q, 2.4) && (m < 0 || far(q) < far(l[m])) ? i : m), -1) - 1;
      if (n === -1) return { kind: 'site', label: '<span class="key">E</span>Melodie anhören', act: strike(-1) };
      if (n >= 0) return { kind: 'site', label: '<span class="key">E</span>Kristall anschlagen', act: strike(n) };
    }
    return null;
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
      const c = !site.song && !site.power?.lever && site.power;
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
      for (const x of [...(o.extra || []), ...(o.halos || [])]) x.dispose();
    }
    this.live.clear();
    this.rayTex?.dispose();
    this.puff?.dispose();
    this.halo?.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
