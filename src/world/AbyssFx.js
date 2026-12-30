/**
 * Der Abgrund beim Spieler (nur auf Vorago): Licht und Dunst der Ringe, Nebelschleier über und unter einem, Aufwind,
 * Lampen der Terrassen und der Fluch beim Aufsteigen (AbyssCurse.js).
 */
import { MeshBuilder, StandardMaterial, DynamicTexture, Color3 } from '../core/babylon.js';
import { tr } from '../core/i18n.js';
import { AbyssCurse } from './AbyssCurse.js';
import { AbyssLife } from './AbyssLife.js';
import { AbyssFar } from './AbyssFar.js';
import { AbyssProps } from './AbyssProps.js';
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
  LIFT = 9;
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
    this.far = this.abyss ? new AbyssFar(game, this.abyss) : null;
    this.props = this.abyss ? new AbyssProps(game, this.abyss) : null;
    this.moods = this.abyss?.rings.map(({ mood: m }) => ({ light: m[0], col: Color3.FromHexString(m[1]), fog: Color3.FromHexString(m[2]), density: m[3] }));
  }

  get abyss() {
    return this.game.state.world.gen.abyss;
  }

  update(dt) {
    const g = this.game,
      A = this.abyss,
      sm = g.sceneManager;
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
    }
    // Aufwind trägt jeden, der in den Schacht springt
    g.player.updraft = ring && p.y < -5 ? (g.input.isDown('ShiftLeft') || g.input.isDown('ShiftRight') ? DIVE : GLIDE) : 0;
    g.player.lift = ring && A.flipped(depth) ? LIFT : 0;
    this.props.update(dt, ring, depth < 40);
    this.life.update(this.props.still ? 0 : dt, this.near);
    this.props.bird = this.life.at;
    const calm = A.marks.find((m) => m.calm && Math.abs(p.y - m.y) < 60 && Math.hypot(p.x - m.x, p.z - m.z) < m.calm);
    this.curse.update(dt, ring, depth, !!calm || this.props.still);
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
    return this.abyss ? this.life.spotNear(p) || this.props.spotNear(p) : null;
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
    for (const { site } of this.near)
      for (const l of site.lamps || []) {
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
    this.life?.dispose();
    this.far?.dispose();
    this.props?.dispose();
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
