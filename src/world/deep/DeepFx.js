/**
 * Die Tiefe beim Spieler: Licht und Dunst der Riesenhöhlen, Lampen, Gischt, Leben, Vitrinen, Echolot und alles, was man
 * dort mit [E] bedienen kann (Tore, Klangkristalle, Tiefenvolk, Herz des Planeten).
 */
import { Color3 } from '../../core/babylon.js';
import { tr } from '../../core/i18n.js';
import { deepState, gateKey } from './DeepRules.js';
import { mineralOf, RARITY } from './Minerals.js';
import { DeepLife } from './DeepLife.js';
import { CrystalView } from './CrystalView.js';
import { ShowcaseRenderer } from './Showcases.js';
import { openFolk } from '../../ui/FolkUI.js';
import { mineralName } from '../../ui/FindsUI.js';

const SEE = 150;
/** Töne der vier Kristallfarben (Rot, Grün, Blau, Gold) */
const TONES = [392, 494, 587, 740];
const COLORS = ['#ff6a5a', '#8dff70', '#7fb0ff', '#ffc24a'];
const NAMES = ['Roten', 'Grünen', 'Blauen', 'Goldenen'];
/** Was das Echolot meldet: Art -> [Bezeichnung, Farbe]; verborgene Schatzkammern verrät es nicht */
const ECHO = {
  city: ['Riesiger Hohlraum mit Mauern', '#ffb347'], heart: ['Etwas schlägt …', '#ff7ad9'], station: ['Metall und Hohlraum', '#ffd27a'],
  vault: ['Altes Gemäuer', '#ffb347'], riddle: ['Altes Gemäuer', '#ffb347'], village: ['Stimmen', '#9dffd8'], lake: ['Unterirdischer See', '#6fc8ff'],
};
export const ECHO_RANGE = 170;
export const ECHO_COOLDOWN = 20;

const moods = new Map();
const moodOf = (m) => {
  let v = moods.get(m);
  if (!v) moods.set(m, (v = { light: m[0], col: Color3.FromHexString(m[1]), fog: Color3.FromHexString(m[2]), density: m[3] }));
  return v;
};

export class DeepFx {
  constructor(game) {
    this.game = game;
    this.near = [];
    this.site = null;
    this.t = 0;
    this.life = new DeepLife(game);
    this.cases = new ShowcaseRenderer(game);
    this.crystals = new CrystalView(game);
  }

  get deep() {
    return this.game.state.world.gen.deep;
  }
  get state() {
    return deepState(this.game.state.meta);
  }

  update(dt) {
    const g = this.game,
      D = this.deep;
    this.cases.update(dt);
    if (!D) return;
    const p = g.player.pos;
    if ((this.t -= dt) <= 0) {
      this.t = 0.5;
      this.near = p.y < -D.from + SEE ? D.around(p.x, p.y, p.z, SEE) : [];
      // die Ausstattung der nahen Höhlen wird für Lampen und Wasserfälle gebraucht
      for (const { site, d } of this.near) if (d < SEE * 0.8 || d < site.r + 40) site.ready();
      this.crystals.update(this.near);
      this.discover();
    }
    this.crystals.frame();
    this.site = p.y < -D.from ? D.here(p.x, p.y, p.z) : null;
    const m = this.site?.mood || this.site?.cavern?.C.mood;
    if (m) g.sceneManager.mood = moodOf(m);
    else if (this.lit) g.sceneManager.mood = null;
    this.lit = !!m;
    this.life.update(dt, this.near);
    for (const { site } of this.near)
      for (const f of site.falls || []) {
        const d = Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z);
        if (d < 55 && Math.random() < dt * 9) g.effects.burst(f.x + (Math.random() - 0.5) * 3, f.y + 0.2, f.z + (Math.random() - 0.5) * 3, f.hot ? '#ff9a3a' : '#d8f0ff', 3, 1.1);
      }
    // das Herz pocht leise, solange es noch niemand berührt hat
    const h = this.site?.heart;
    if (h && (this.beat = (this.beat || 0) - dt) <= 0) {
      this.beat = 1.6;
      if (!this.state.heart[g.state.meta.planet]) g.sound.chime(98, 0.55);
      g.effects.burst(this.site.x + 0.5, h.y + 11, this.site.z + 0.5, '#8ffff0', 6, 7);
    }
  }

  /** „Entdeckt“ beim ersten Betreten eines Ortes */
  discover() {
    const g = this.game,
      s = this.site;
    if (!s) return;
    const list = (g.playerState.deepPlaces ||= []),
      k = `${g.state.meta.planet}:${s.key}`;
    if (list.includes(k)) return;
    list.push(k);
    if (list.length > 400) list.shift();
    g.sound.play('coin', 0.7);
    g.ui.toast(`Entdeckt: ${tr(s.name)}!`, 'good', 6000);
    g.achievements?.unlock('deep_cave');
    if (s.kind === 'city') g.achievements?.unlock('deep_city');
    if (s.kind === 'village') g.achievements?.unlock('deep_folk');
  }

  /** Lampen für den Lichtpool (WorldFx) */
  lampsNear(p) {
    const out = [];
    for (const { site } of this.near)
      for (const l of site.lamps || []) {
        const d = (l.x - p.x) ** 2 + (l.y - p.y) ** 2 + (l.z - p.z) ** 2;
        if (d < 46 * 46) out.push({ x: l.x, y: l.y, z: l.z, d, lava: false, lamp: l.range, col: l.col });
      }
    return out;
  }

  /** Was direkt vor dem Spieler steht (für [E]) */
  interaction(p) {
    const s = this.site;
    if (!s) return null;
    const g = this.game,
      planet = g.state.meta.planet,
      by = (q, d) => Math.hypot(q.x - p.x, q.z - p.z) < d && Math.abs(q.y - p.y) < 4,
      send = (m) => () => g.net.sendToHost({ t: 'deep', x: s.x, y: s.y, z: s.z, ...m });
    const who = this.life.folkNear(p);
    if (who) return { kind: 'site', label: '<span class="key">E</span>Ansprechen', act: () => openFolk(g, who.site, who.i) };
    for (const [i, q] of (s.gates || []).entries()) {
      if (this.state.gates[gateKey(planet, s, i)]) continue;
      if (q.kind === 'riddle')
        for (const [n, l] of q.levers.entries()) if (by(l, 2.9)) return { kind: 'site', label: `<span class="key">E</span><span>${NAMES[l.i]} Kristall anschlagen</span>`, act: send({ op: 'lever', i, n }) };
      if (!by(q.at, 3.4)) continue;
      if (q.kind === 'key') return { kind: 'site', label: `<span class="key">E</span><span>Altes Tor aufschließen</span> · <span>Schlüssel: ${this.state.keys}</span>`, act: send({ op: 'gate', i }) };
      return { kind: 'info', label: 'Das Tor öffnet sich, wenn die vier Kristalle in der richtigen Reihenfolge erklingen. Seht euch das Wandbild an.' };
    }
    if (s.heart && by(s.heart, 5) && !this.state.heart[planet]) return { kind: 'site', label: '<span class="key">E</span>Das Herz des Planeten berühren', act: send({ op: 'heart' }) };
    return null;
  }

  /** Eigener Fund: groß anzeigen */
  onMineral(f) {
    const g = this.game,
      m = mineralOf(f.s);
    g.ui.toast(`Mineral gefunden: ${mineralName(f)} (${tr(RARITY[m.rarity].name)}) · Fundbuch mit [L]`, m.rarity > 1 ? 'good' : 'info', 6000);
    g.sound.chime(520 + m.rarity * 160, 0.9);
    if (m.rarity > 1) g.effects.burst(g.player.eye.x + g.player.forward.x * 2, g.player.eye.y, g.player.eye.z + g.player.forward.z * 2, m.a, 26, 1.6);
    g.achievements?.unlock('mineral');
    if (m.rarity === 3) g.achievements?.unlock('mineral_legend');
    if (this.state.finds.length >= 50) g.achievements?.unlock('mineral_50');
  }

  onFx(msg) {
    const g = this.game,
      gain = Math.max(0, 1 - Math.hypot(msg.x - g.player.pos.x, msg.y - g.player.pos.y, msg.z - g.player.pos.z) / 60);
    if (msg.k === 'chime') {
      g.effects.burst(msg.x, msg.y + 0.6, msg.z, COLORS[msg.n], 16, 1.2);
      g.sound.chime(TONES[msg.n], gain);
      if (!msg.ok) setTimeout(() => g.sound.chime(130, gain * 0.8), 260);
    } else if (msg.k === 'gate') {
      for (let i = 0; i < 4; i++) g.effects.burst(msg.x, msg.y + i, msg.z, i % 2 ? '#e2b84a' : '#5f7280', 14, 2.4);
      g.sound.playFx('explosion', gain * 0.35);
      [523, 659, 784].forEach((f, i) => setTimeout(() => g.sound.chime(f, gain * 0.8), 200 + i * 160));
    } else if (msg.k === 'heart') {
      for (let i = 0; i < 12; i++) setTimeout(() => g.effects.burst(msg.x, msg.y, msg.z, i % 2 ? '#8ffff0' : '#c9a4ff', 24, 9), i * 110);
      [196, 294, 392, 494, 587, 784].forEach((f, i) => setTimeout(() => g.sound.chime(f, gain), i * 210));
    }
  }

  /** Echolot: Hohlräume und Orte im Umkreis; Stadt und Kernkammer hört man von weiter weg */
  echo(p) {
    const D = this.deep;
    if (!D) return [];
    return D.around(p.x, p.y, p.z, 560)
      .filter(({ site, d }) => site.kind !== 'cache' && site !== this.site && d < (D.big.includes(site) ? 560 : ECHO_RANGE))
      .slice(0, 7)
      .map(({ site, d }) => {
        const [n, c] = ECHO[site.kind] || ['Großer Hohlraum', '#7ff0e0'];
        return { x: site.x, y: site.y, z: site.z, d, n: tr(n), c };
      });
  }

  dispose() {
    if (this.lit) this.game.sceneManager.mood = null;
    this.life.dispose();
    this.cases.dispose();
    this.crystals.dispose();
  }
}
