/**
 * Der Abgrund beim Spieler (nur auf Vorago): Licht und Dunst der Ringe, Nebelschleier über und unter einem, Aufwind,
 * Lampen der Terrassen und der Fluch beim Aufsteigen (AbyssCurse.js).
 */
import { MeshBuilder, TransformNode, StandardMaterial, DynamicTexture, Color3 } from '../core/babylon.js';
import { tr } from '../core/i18n.js';
import { AbyssCurse } from './AbyssCurse.js';
import { AbyssFall } from './AbyssFall.js';
import { AbyssLife } from './AbyssLife.js';
import { AbyssFar } from './AbyssFar.js';
import { AbyssProps } from './AbyssProps.js';
import { AbyssFolk } from './AbyssFolk.js';
import { BLOCKS, resourceName } from './BlockRegistry.js';
import { RELIC_POWER, RELIC_TIERS, relicTier } from './BuildParts.js';
import { RIM } from './Abyss.js';

/** Rang der Taucher nach dem tiefsten Ring, den man betreten hat */
export const RANKS = ['Randläufer', 'Seilgänger', 'Nebeltaucher', 'Gartentaucher', 'Stillwassertaucher', 'Glockentaucher', 'Sternentaucher', 'Sternentaucher'];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const WHITE = new Color3(1, 1, 1);
/** Übergang der Stimmung an einer Ringgrenze (m, nach beiden Seiten) */
const BLEND = 45;
/** Aufwind: so schnell sinkt man höchstens, mit der Sprinttaste schneller */
const GLIDE = 13,
  DIVE = 30,
  /** im kopfstehenden Hängewald trägt der Wind mit der Leertaste nach oben */
  LIFT = 9,
  /** mit der Feder des Himmelsschreiters geht das überall, nur langsamer */
  FEATHER = 5;
/** Schleier: Abstand zum Spieler nach oben und unten (m), Deckkraft; der letzte schließt die Fernsicht ab */
const VEILS = [[210, 0.1], [285, 0.14], [350, 0.2], [414, 1]];

export class AbyssFx {
  constructor(game) {
    this.game = game;
    this.near = [];
    this.t = 0;
    this.veil = { up: new Color3(), down: new Color3() };
    this.curse = new AbyssCurse(game);
    this.mood = { light: 0.7, col: new Color3(1, 1, 1), fog: new Color3(), density: 0.01, k: 1 };
    this.life = this.abyss ? new AbyssLife(game, this.abyss) : null;
    this.fall = this.abyss ? new AbyssFall(game, this.life.touch) : null;
    this.far = this.abyss ? new AbyssFar(game, this.abyss) : null;
    this.props = this.abyss ? new AbyssProps(game, this.abyss) : null;
    this.folk = this.abyss ? new AbyssFolk(game, this.abyss) : null;
    this.balloons = [];
    this.moods = this.abyss?.rings.map(({ mood: m }) => ({ light: m[0], col: Color3.FromHexString(m[1]), fog: Color3.FromHexString(m[2]), density: m[3] }));
  }

  get abyss() {
    return this.game.state.world.gen.abyss;
  }

  update(dt) {
    const g = this.game,
      A = this.abyss,
      sm = g.sceneManager;
    this.fly(dt);
    if (!A) return;
    const p = g.player.pos,
      depth = Math.max(0, -1 - p.y),
      ring = (this.ring = g.player.seatPos ? null : A.here(p.x, p.y, p.z));
    if ((this.t -= dt) <= 0) {
      this.t = 0.5;
      this.near = A.around(p.x, p.y, p.z, 66);
      // Höhlen der Dunststufen mit ihren Bewohnern
      if (ring?.key === 'mist') this.near.push(...A.dens(p.x, p.y, p.z, 60));
      for (const { site } of this.near) site.ready?.();
      if (Math.hypot(p.x - A.camp.x, p.y, p.z - A.camp.z) < 80) this.near.push({ site: A.camp.ready(), d: 99 });
      this.street = depth < 40 ? A.town.around(p.x, p.z, 46) : [];
      for (const { site } of this.street) site.ready();
      this.parapet = A.town.lamps(p);
      this.steps = A.steps.lamps(p);
      if (this.has('relic_eye')) this.gleam(p);
    }
    this.curse.bonus = this.has('relic_heart') ? 5 : 0;
    // Aufwind trägt jeden, der in den Schacht springt
    g.player.updraft = ring && p.y < -5 ? (g.input.isDown('ShiftLeft') || g.input.isDown('ShiftRight') ? DIVE : GLIDE) : 0;
    g.player.lift = !ring ? 0 : A.flipped(depth) ? LIFT : this.has('relic_feather') ? FEATHER : 0;
    // ein Rückwurf ist kein Aufstieg: Er löst keinen Fluch aus
    if (this.fall.update(dt, ring, this.curse.rank())) this.curse.state.reset();
    this.props.update(dt, ring, depth < 40);
    this.life.update(this.props.still ? 0 : dt, this.near);
    this.props.bird = this.life.at;
    this.folk.update(dt);
    const calm = A.marks.find((m) => m.calm && Math.abs(p.y - m.y) < 60 && Math.hypot(p.x - m.x, p.z - m.z) < m.calm);
    this.curse.update(dt, ring, depth, !!calm || this.props.still || this.life.ancients.calm > 0);
    this.visit(p);
    this.lit = !!ring && !g.deepFx.site;
    if (this.lit) {
      this.blend(ring, depth);
      sm.mood = this.mood;
      this.enter(ring, depth);
    } else if (sm.mood === this.mood) sm.mood = null;
    // Tageslicht fällt weit in den Schacht
    sm.skylight = ring ? 150 : 0;
    // Weitblick: am Rand und im Schacht reicht die Sicht bis zur anderen Seite
    const out = A.dist(p.x, p.z) - RIM,
      near = depth < 24 && !g.player.seatPos ? clamp(1 - (out - 140) / 260, 0, 1) : 0;
    sm.wide = ring ? 1 : near;
    this.far.update(dt, !!ring || near > 0, this.veil);
    this.veils(ring || (near > 0 ? A.rings[0] : null), depth);
  }

  /** Fernrohr und anderes, das man mit E bedient */
  spotNear(p) {
    return this.abyss ? this.life.spotNear(p) || this.props.spotNear(p) || this.folk.spotNear(p) || this.fall.spot(p) : null;
  }

  has(k) {
    return this.game.playerState.inventory[k] > 0;
  }

  /** Auge der Tiefe: Relikte in der Nähe funkeln */
  gleam(p) {
    const g = this.game;
    for (const { site: s } of this.near) {
      const r = s.relic;
      if (!r || !BLOCKS[g.state.world.getBlock(r.x, r.y, r.z)]?.key.startsWith('relic_')) continue;
      const d = Math.hypot(r.x - p.x, r.y - p.y, r.z - p.z);
      if (d > 66) continue;
      g.effects.burst(r.x + 0.5, r.y + 1, r.z + 0.5, Math.random() < 0.5 ? '#ffe9a8' : '#7fe8ff', 5, 0.8);
      if (this.hint === s) continue;
      this.hint = s;
      g.sound.chime(1318, 0.5);
      g.ui.toast(`Das Auge der Tiefe funkelt: Ein Relikt liegt ${Math.round(d)} m entfernt.`, 'info', 4000);
    }
  }

  /** Relikt aufgehoben: beim ersten Mal sagen, wie selten es ist und was es bewirkt */
  onRelic(k) {
    const g = this.game,
      t = relicTier(k),
      list = (g.playerState.deepPlaces ||= []);
    if (t < 0 || list.includes('vorago:' + k)) return;
    list.push('vorago:' + k);
    g.ui.toast(`${tr(resourceName(k))} (${tr(RELIC_TIERS[t].name)})${RELIC_POWER[k] ? '. ' + tr(RELIC_POWER[k]) : ''}`, 'good', RELIC_POWER[k] ? 9000 : 5000);
    [659, 784, 988, 1318].slice(0, t + 1).forEach((f, i) => setTimeout(() => g.sound.chime(f, 0.6), i * 130));
    if (t === 3) g.achievements?.unlock('abyss_unique');
    if (list.filter((x) => x.startsWith('vorago:relic_')).length >= 10) g.achievements?.unlock('abyss_relics');
  }

  /** Postballon steigen lassen */
  onBalloon({ x, y, z }) {
    const g = this.game,
      p = g.player.pos,
      d = Math.hypot(x - p.x, y - p.y, z - p.z);
    if (d > 220) return;
    const s = g.scene,
      root = new TransformNode('balloon', s),
      mats = [],
      paint = (hex) => {
        const m = new StandardMaterial('balloon', s);
        m.diffuseColor = Color3.FromHexString(hex);
        m.emissiveColor = m.diffuseColor.scale(0.35);
        m.specularColor = Color3.Black();
        mats.push(m);
        return m;
      },
      [red, white, wood] = ['#e0503a', '#fff1dc', '#a0703c'].map(paint),
      put = (w, h, dp, px, py, pz, m) => {
        const b = MeshBuilder.CreateBox('balloon', { width: w, height: h, depth: dp }, s);
        b.position.set(px, py, pz);
        b.material = m;
        b.parent = root;
        b.isPickable = false;
      };
    // Hülle aus Blöcken, passend zur Welt
    for (const [q, w, h] of [[1.5, 0.7, 0.3], [1.85, 1.2, 0.4], [2.45, 1.6, 0.8], [3.05, 1.3, 0.4], [3.35, 0.8, 0.2]]) put(w, h, w, 0, q, 0, red), put(w + 0.02, h, w * 0.3, 0, q, 0, white), put(w * 0.3, h, w + 0.02, 0, q, 0, white);
    put(0.6, 0.4, 0.6, 0, 0.3, 0, wood);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(0.04, 0.9, 0.04, a * 0.26, 0.95, b * 0.26, wood);
    root.position.set(x, y, z);
    this.balloons.push({ root, mats, x, z, y, t: 0 });
    g.sound.chime(523, 0.5 * Math.max(0.1, 1 - d / 120));
    setTimeout(() => g.sound.chime(784, 0.4 * Math.max(0.1, 1 - d / 120)), 160);
  }
  fly(dt) {
    for (const b of this.balloons) {
      b.t += dt;
      b.y += dt * Math.min(9, 1 + b.t * 1.6);
      b.root.position.set(b.x + Math.sin(b.t * 0.9) * 0.6, b.y, b.z + Math.cos(b.t * 0.7) * 0.6 - 0.6);
      b.root.rotation.y = b.t * 0.3;
      if (b.t > 20) this.drop(b);
    }
    if (this.balloons.some((b) => b.t > 20)) this.balloons = this.balloons.filter((b) => b.t <= 20);
  }
  drop(b) {
    b.root.dispose();
    for (const m of b.mats) m.dispose();
  }

  /** besonderen Ort betreten: Name anzeigen und merken */
  visit(p) {
    const m = this.near.find(({ site: s }) => s.mark && Math.hypot(p.x - s.x, p.z - s.z) < s.r && p.y > s.y - s.low * 0.3 && p.y < s.y + s.high)?.site;
    if (m === this.at) return;
    this.at = m;
    if (!m) return;
    const g = this.game,
      list = (g.playerState.deepPlaces ||= []),
      k = 'vorago:' + m.key,
      first = !list.includes(k);
    if (first) list.push(k);
    g.ui.toast(m.calm ? `${tr(m.name)}: ${tr('Hier ruht der Fluch.')}` : tr(m.name), first ? 'good' : 'info', 5000);
    if (first && this.abyss.marks.every((q) => list.includes('vorago:' + q.key))) g.achievements?.unlock('abyss_places');
  }

  /** Licht und Dunst zwischen zwei Ringen */
  blend(ring, depth) {
    const M = this.moods,
      a = M[ring.i],
      m = this.mood;
    let b = a,
      t = 0;
    if (ring.i && depth - ring.from < BLEND) (b = M[ring.i - 1]), (t = 0.5 - (depth - ring.from) / BLEND / 2);
    else if (M[ring.i + 1] && ring.to - depth < BLEND) (b = M[ring.i + 1]), (t = 0.5 - (ring.to - depth) / BLEND / 2);
    m.light = lerp(a.light, b.light, t);
    m.density = lerp(a.density, b.density, t);
    Color3.LerpToRef(a.col, b.col, t, m.col);
    Color3.LerpToRef(a.fog, b.fog, t, m.fog);
    // oben zählt die Tageszeit: nachts ist auch der Kragen dunkel
    const night = (1 - this.game.day.light) * clamp(1 - depth / 700, 0, 1);
    m.light *= 1 - night * 0.62;
    m.fog.scaleToRef(1 - night * 0.8, m.fog);
    m.k = clamp((depth - 4) / 60, 0, 1);
  }

  /** Name des Rings groß anzeigen, wenn man ihn das erste Mal betritt */
  enter(ring, depth) {
    if (this.last === ring || depth < 20) return;
    const first = this.last === undefined && depth - ring.from > 60;
    this.last = ring;
    if (first) return;
    const g = this.game,
      list = (g.playerState.deepPlaces ||= []),
      k = 'vorago:ring' + ring.i;
    g.ui.toast(`${tr(ring.i < 7 ? `${ring.i + 1}. Ring` : 'Grund des Abgrunds')}: ${tr(ring.name)}`, list.includes(k) ? 'info' : 'good', 5000);
    if (ring.i === 7) g.achievements?.unlock('abyss_bottom');
    if (list.includes(k)) return;
    list.push(k);
    if (ring.i && ring.i < 7) g.ui.toast(`Neuer Taucherrang: ${tr(RANKS[ring.i])}. Der Fluch lässt dir jetzt mehr Spielraum.`, 'good', 7000);
    [392, 523, 659].forEach((f, i) => setTimeout(() => g.sound.chime(f, 0.6), i * 180));
  }

  // ------------------------------------------------------------------ Nebelschleier

  build() {
    const s = this.game.scene,
      tex = new DynamicTexture('abyssMist', { width: 512, height: 512 }, s, true),
      c = tex.getContext();
    c.clearRect(0, 0, 512, 512);
    // weiche Schwaden, zum Rand hin dichter
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * 6.283,
        d = Math.sqrt(Math.random()) * 250,
        r = 24 + Math.random() * 60,
        x = 256 + Math.cos(a) * d,
        y = 256 + Math.sin(a) * d,
        q = c.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, 'rgba(255,255,255,0.16)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = q;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    tex.update();
    tex.hasAlpha = true;
    this.tex = tex;
    this.discs = [];
    for (const up of [false, true])
      VEILS.forEach(([off, alpha], i) => {
        const m = MeshBuilder.CreateDisc('abyssVeil', { radius: 1, tessellation: 40 }, s),
          mat = new StandardMaterial('abyssVeil', s);
        mat.disableLighting = true;
        mat.backFaceCulling = false;
        mat.fogEnabled = false;
        mat.disableDepthWrite = true;
        mat.alpha = alpha;
        if (alpha < 1) mat.opacityTexture = tex;
        m.material = mat;
        m.rotation.x = Math.PI / 2;
        m.isPickable = false;
        m.applyFog = false;
        m.alwaysSelectAsActiveMesh = true;
        // von fern nach nah zeichnen
        m.alphaIndex = up ? 10 + i : i;
        this.discs.push({ m, mat, up, off, i });
      });
  }

  veils(ring, depth) {
    if (!ring) {
      if (this.discs) for (const d of this.discs) d.m.setEnabled(false);
      return;
    }
    if (!this.discs) this.build();
    const g = this.game,
      A = this.abyss,
      s = g.scene,
      py = g.player.pos.y,
      t = performance.now() / 1000,
      fog = this.lit ? Color3.Lerp(s.fogColor, this.mood.fog, this.mood.k) : s.fogColor;
    // unten versinkt alles im Dunst des Rings und wird dunkler, oben schimmert Licht herein
    fog.scaleToRef(lerp(0.36, 0.7, clamp(depth / 700, 0, 1)), this.veil.down);
    Color3.LerpToRef(fog, WHITE, 0.28 * clamp(1 - depth / 9000, 0.25, 1) * (0.3 + 0.7 * g.day.light), this.veil.up);
    for (const { m, mat, up, off, i } of this.discs) {
      const y = up ? py + off : py - off,
        on = up ? y < -30 : -1 - y < 24900;
      m.setEnabled(on);
      if (!on) continue;
      m.position.set(A.x, y, A.z);
      m.scaling.setAll(A.base(Math.max(0, -1 - y)) + 16);
      m.rotation.y = t * 0.01 * (i & 1 ? 1 : -1.4) + i;
      mat.emissiveColor.copyFrom(up ? this.veil.up : this.veil.down);
    }
  }

  /** Lampen für den Lichtpool (WorldFx) */
  lampsNear(p) {
    const out = [];
    for (const lamps of [this.parapet || [], this.steps || [], ...[...this.near, ...(this.street || [])].map(({ site }) => site.lamps || [])])
      for (const l of lamps) {
        const d = (l.x - p.x) ** 2 + (l.y - p.y) ** 2 + (l.z - p.z) ** 2;
        if (d < 54 * 54) out.push({ x: l.x, y: l.y, z: l.z, d, lava: false, lamp: l.range, col: l.col });
      }
    return out;
  }

  dispose() {
    const g = this.game;
    if (g.sceneManager.mood === this.mood) g.sceneManager.mood = null;
    g.sceneManager.skylight = 0;
    g.player.updraft = 0;
    this.curse.dispose();
    this.fall?.dispose();
    this.life?.dispose();
    this.far?.dispose();
    this.props?.dispose();
    this.folk?.dispose();
    this.balloons.forEach((b) => this.drop(b));
    g.player.lift = 0;
    g.sceneManager.wide = 0;
    for (const { m, mat } of this.discs || []) {
      m.dispose();
      mat.dispose();
    }
    this.tex?.dispose();
    this.discs = null;
  }
}
