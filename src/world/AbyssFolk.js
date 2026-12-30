/**
 * Bewohner der Stadt am Abgrund: Spaziergänger auf der Promenade und in den Gassen, Händler an den Marktplätzen.
 * Ihre Wege folgen aus Seed und Uhrzeit, damit alle Mitspieler dieselben Leute an derselben Stelle sehen.
 */
import { hash3 } from './Noise.js';
import { tr } from '../core/i18n.js';
import { buildAvatar, animateAvatar } from '../player/AvatarModel.js';
import { openShop } from '../ui/ShopUI.js';
import { BELL_EVERY, sinceBell, birdShow, BIRD_EVERY } from './AbyssProps.js';
import { PLOTS } from './AbyssTown.js';

const TAU = Math.PI * 2;
/** Sichtweite und höchste Zahl der Figuren */
const SEE = 62,
  FIGURES = 9;
const SPEED = 1.15;
// prettier-ignore
const LOOKS = [
  { b: 0, sk: 1, h: 2, hc: 2, bd: 2, ey: 1, hg: 3, gc: 2, gl: 0, of: 0, c2: 2, bp: 0, pt: 0 },
  { b: 1, sk: 2, h: 3, hc: 1, bd: 0, ey: 2, hg: 0, gc: 1, gl: 0, of: 0, c2: 1, bp: 0, pt: 0 },
  { b: 0, sk: 3, h: 1, hc: 4, bd: 1, ey: 0, hg: 2, gc: 3, gl: 0, of: 1, c2: 3, bp: 1, pt: 0 },
  { b: 1, sk: 0, h: 3, hc: 3, bd: 0, ey: 1, hg: 1, gc: 2, gl: 0, of: 2, c2: 2, bp: 1, pt: 0 },
  { b: 2, sk: 2, h: 2, hc: 0, bd: 1, ey: 2, hg: 0, gc: 3, gl: 0, of: 1, c2: 1, bp: 0, pt: 0 },
];
const COATS = ['#7a2f4a', '#2f5a4a', '#4a3a7a', '#b5562e', '#3f7f78', '#c9b48a', '#8a7a3a', '#54687c'];
const NAMES = ['Mira', 'Tolan', 'Edda', 'Joris', 'Selma', 'Brann', 'Isa', 'Keno', 'Runa', 'Oskar', 'Tilda', 'Varo', 'Nele', 'Hagen', 'Lioba', 'Fenn'];
/** Was die Leute erzählen: Hinweise auf den Abgrund */
export const TALK = [
  'Hinunter kommt jeder. Hinauf geht man langsam, sonst holt einen der Fluch.',
  'Rohrpost? Ab 150 Metern kommt nichts mehr an, der Fluch hält sie auf. Nimm Ballons mit!',
  'Auf dem Markt gibt es Ballons. Ohne die schleppst du alles selbst nach oben.',
  'Weiter unten wächst der Wald verkehrt herum. Dort trägt dich der Wind sogar hinauf.',
  'In den Dunststufen führen Höhlen durch die Wand. Wer dort wohnt, sieht nicht gut, hört aber alles.',
  'Hörst du unten jemanden deinen Namen rufen? Dann geh nicht hin.',
  'Das warme Wasser in den großen Kelchen tut gut. Der Fluch lässt darin schneller nach.',
  'Es soll eine Wiese geben, auf der der Fluch ruht. Mein Bruder ist einfach dort geblieben.',
  'Auf dem Eis im Stillen Wasser steht eine Station. Die Leute sind weg, aber das Licht brennt noch.',
  'Vier Arten von Relikten gibt es. Die einzigartigen helfen dir, solange du sie bei dir trägst.',
  'Vor dem Säulenwandler musst du keine Angst haben. Manche reiten sogar auf ihm.',
  'Der Stachelwart weiß, was du tust, bevor du es tust. Halt lieber Abstand.',
  'Schau durchs Fernrohr am Lager. Mit etwas Glück siehst du, was da unten alles steht.',
  'Ich war einmal bis zum zweiten Ring. Einmal reicht.',
];
const minutes = (s) => Math.max(1, Math.round(s / 60));
/** Hinweise, die zur Uhrzeit passen */
const NEWS = [
  () => `Die Große Glocke läutet in etwa ${minutes(BELL_EVERY - sinceBell())} Minuten wieder. Dann hält unten alles still.`,
  (seed) => {
    if (birdShow(Date.now(), seed) >= 0) return 'Schnell, ans Fernrohr! Der Riesenvogel kreist gerade über dem Abgrund!';
    let s = 0;
    while (s < BIRD_EVERY && birdShow(Date.now() + s * 1000, seed) < 0) s += 10;
    return `Der Riesenvogel? Der kommt wohl erst in etwa ${minutes(s)} Minuten wieder vorbei.`;
  },
];

export class AbyssFolk {
  constructor(game, A) {
    this.game = game;
    this.A = A;
    this.town = A.town;
    this.live = new Map();
    this.t = 0;
    this.time = 0;
  }

  /** wer wohnt am Bauplatz i? Spaziergänger: [Abstand zur Kante, Winkel, Weg (m)] */
  walker(i) {
    i = ((i % PLOTS) + PLOTS) % PLOTS;
    const h = (n) => hash3(i, n, 11, this.town.seed);
    if (h(1) > 0.42) return null;
    const lane = h(2) > 0.66,
      a = ((i + 0.5) / PLOTS) * TAU;
    return { key: 'w' + i, i, rho: lane ? 26.4 + h(3) : 2.6 + h(3) * 2.4, a, way: 7 + h(4) * 14, wait: 4 + h(5) * 9, ph: h(6) * 500 };
  }

  /** Ort eines Spaziergängers zur Zeit t (s): hin, stehen bleiben, zurück */
  place(w, t) {
    const go = w.way / SPEED,
      T = 2 * (go + w.wait),
      u = (t + w.ph) % T,
      back = u > T / 2,
      v = back ? u - T / 2 : u,
      s = Math.min(1, v / go),
      along = (back ? 1 - s : s) - 0.5,
      a = w.a + (along * w.way) / 495,
      R = this.town.edge(a) + w.rho,
      x = this.A.x + Math.cos(a) * R,
      z = this.A.z + Math.sin(a) * R,
      dir = back ? -1 : 1;
    // stehend schaut er in den Abgrund
    return { x, z, walking: s < 1, yaw: s < 1 ? Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir) : Math.atan2(-Math.cos(a), -Math.sin(a)), step: along * w.way };
  }

  scan(p) {
    const A = this.A,
      want = [];
    if (Math.abs(A.dist(p.x, p.z) - 510) < 130 && p.y > -30) {
      const now = Date.now() / 1000,
        mid = Math.floor(((Math.atan2(p.z - A.z, p.x - A.x) / TAU + 1) % 1) * PLOTS);
      for (let i = mid - 6; i <= mid + 6; i++) {
        const w = this.walker(i);
        if (!w) continue;
        const at = this.place(w, now),
          d = Math.hypot(at.x - p.x, at.z - p.z);
        if (d < SEE && !this.town.blocked(at.x, at.z)) want.push([d, w]);
      }
      for (const { site } of this.town.around(p.x, p.z, SEE)) {
        if (site.what !== 'square') continue;
        site.ready();
        (site.keepers || []).forEach((k, j) => want.push([Math.hypot(k.x - p.x, k.z - p.z) - 12, { key: site.key + 'k' + j, i: site.i + j * 7 + 1, keeper: k }]));
      }
    }
    want.sort((a, b) => a[0] - b[0]);
    want.length = Math.min(want.length, FIGURES);
    const keep = new Set(want.map(([, w]) => w.key));
    for (const [k, o] of this.live)
      if (!keep.has(k)) {
        o.av.dispose();
        this.live.delete(k);
      }
    // höchstens eine neue Figur je Durchgang, damit nichts ruckelt
    for (const [, w] of want) {
      if (this.live.has(w.key)) continue;
      const n = Math.floor(hash3(w.i, 5, w.keeper ? 3 : 2, this.town.seed) * 1e6),
        av = buildAvatar(this.game.scene, { ...LOOKS[n % LOOKS.length], sk: (n >> 3) % 4, hc: (n >> 5) % 5 }, COATS[(n >> 7) % COATS.length], 'townsfolk', { tool: false });
      this.live.set(w.key, { w, av, n, name: NAMES[(n >> 9) % NAMES.length], line: n % TALK.length, y: null, yaw: null, x: 0, z: 0 });
      break;
    }
  }

  update(dt) {
    const g = this.game,
      p = g.player.pos;
    this.time += dt;
    if ((this.t -= dt) <= 0) {
      this.t = 0.3;
      this.scan(p);
    }
    const now = Date.now() / 1000;
    for (const o of this.live.values()) {
      const k = o.w.keeper,
        at = k || this.place(o.w, now),
        near = Math.hypot(at.x - p.x, at.z - p.z) < (k ? 7 : 2.8) && Math.abs(p.y - (o.y ?? p.y)) < 4,
        y = k ? k.y : this.A.gen.surfaceTop(Math.floor(at.x), Math.floor(at.z)) + 1;
      // wer angesprochen wird, bleibt stehen; danach holt er zügig auf
      if (o.y === null) Object.assign(o, { x: at.x, y, z: at.z, yaw: at.yaw });
      const q = near && !k ? 0 : Math.min(1, dt * 3),
        ox = o.x,
        oz = o.z;
      o.x += (at.x - o.x) * q;
      o.z += (at.z - o.z) * q;
      o.y += (y - o.y) * Math.min(1, dt * 10);
      const v = Math.hypot(o.x - ox, o.z - oz) / Math.max(dt, 0.001),
        yaw = near ? Math.atan2(p.x - o.x, p.z - o.z) : at.yaw;
      o.yaw += ((((yaw - o.yaw + Math.PI) % TAU) + TAU) % TAU - Math.PI) * Math.min(1, dt * 5);
      o.step = (o.step || 0) + v * dt * 3.4;
      o.av.root.position.set(o.x, o.y, o.z);
      o.av.root.rotation.y = o.yaw;
      animateAvatar(o.av, o.step, Math.min(0.55, v * 0.45), near ? -0.45 + Math.sin(this.time * 3) * 0.12 : Math.sin(this.time * 1.2 + o.n) * 0.05 + Math.sin(o.step) * Math.min(0.4, v * 0.3));
    }
  }

  spotNear(p) {
    let best = null,
      D = 3;
    for (const o of this.live.values()) {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < D + (o.w.keeper ? 1.2 : 0) && Math.abs(o.y - p.y) < 2.5) (best = o), (D = d);
    }
    if (!best) return null;
    if (best.w.keeper) return { kind: 'site', label: '<span class="key">E</span>Marktstand ansehen', act: () => openShop(this.game, 'gear', { gear: { cat: 'logistics', item: 'balloon' } }) };
    return { kind: 'site', label: `<span class="key">E</span>${best.name} ansprechen`, act: () => this.talk(best) };
  }

  talk(o) {
    const n = (o.said = (o.said ?? -1) + 1),
      // jeder dritte Satz ist eine Neuigkeit
      text = n % 3 === 1 ? NEWS[(o.n + n) % NEWS.length](this.A.seed) : TALK[(o.line + n * 5) % TALK.length],
      hud = document.getElementById('hud');
    hud.querySelector('.abyss-talk')?.remove();
    const e = document.createElement('div'),
      b = document.createElement('b');
    e.className = 'abyss-talk';
    b.textContent = o.name;
    e.append(b, tr(text));
    hud.appendChild(e);
    setTimeout(() => e.remove(), 6500);
  }

  dispose() {
    for (const o of this.live.values()) o.av.dispose();
    this.live.clear();
  }
}
