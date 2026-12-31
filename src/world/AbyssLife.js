/**
 * Die Wesen des Abgrunds beim Spieler: Bewohner der Terrassen und Höhlen und alles, was frei durch den Schacht zieht.
 * Einige sind bedrohlich (AbyssBeasts.js), verletzen kann einen keines.
 * Reine Darstellung wie die Tiere der Tiefe; wo wer lebt, hängt am Seed.
 */
import { hash3 } from './Noise.js';
import { tr } from '../core/i18n.js';
import { SOLID } from './BlockRegistry.js';
import { DeepLife } from './deep/DeepLife.js';
import { ABYSS_MODELS, SHELF_LIFE, SHAFT_LIFE, BURROW_LIFE } from './AbyssAnimals.js';
import { BEAST_SIZE, BEHAVE, HOVER, Touch } from './AbyssBeasts.js';
import { MORE_SIZE, MORE_AIR, MORE_BEHAVE, MORE_HOVER } from './AbyssMore.js';
import { AbyssAncients } from './AbyssAncients.js';
import { birdShow } from './AbyssProps.js';
import { MeshBuilder, StandardMaterial, Color3 } from '../core/babylon.js';
import { INNER, REACH } from './Abyss.js';

const SHOW = 64;
/** Zellen des Schachts, in denen je eine Gruppe ziehen kann: Höhe und Breite (m) */
const SPAN = 90,
  AREA = 130;
const SIZE = { mossling: 1, petal: 0.85, jelly: 0.8, stilt: 1.25, ...BEAST_SIZE, ...MORE_SIZE };
const ACT = { ...BEHAVE, ...MORE_BEHAVE },
  FLOAT = { ...HOVER, ...MORE_HOVER };
const AIR = { petal: 1, jelly: 1, inkveil: 1, dazzler: 1, ...MORE_AIR };
const TALL = { stilt: 6, pillar: 7, strider: 5 };
const turnTo = (a, b, k) => a + (((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI) * Math.min(1, k);

export class AbyssLife extends DeepLife {
  constructor(game, abyss) {
    super(game);
    this.abyss = abyss;
    this.groups = new Map();
    this.touch = new Touch(game);
    this.ancients = new AbyssAncients(this, abyss);
    this.touch.whisper = (who, text) => this.whisper(who, text);
  }

  /** @param near  Terrassen in der Nähe: [{ site, d }] */
  update(dt, near) {
    this.t += dt;
    let made = 0;
    const p = this.game.player.pos;
    for (const { site, d } of near) {
      const kinds = site.kind === 'burrow' ? BURROW_LIFE : site.kind === 'shelf' && SHELF_LIFE[site.ring?.key];
      if (!kinds || d > SHOW || this.live.has(site.key)) continue;
      const todo = kinds.flatMap(([id, n, share = 1, only], j) =>
        (only && only !== site.at) || (id === 'stilt' && site.size < 14) || hash3(site.x, j, site.z, site.y) > share ? [] : Array.from({ length: n === 1 ? 1 : Math.max(1, Math.min(n * 2, Math.round((n * site.size) / 22))) }, (_, i) => ({ id, i })),
      );
      this.live.set(site.key, { site, todo, beasts: [], folk: [] });
    }
    for (const [k, o] of this.live) {
      if (Math.hypot(o.site.x - p.x, o.site.y - p.y, o.site.z - p.z) > SHOW + 34) {
        if (o.beasts.includes(this.ride)) this.off();
        this.drop(o);
        this.live.delete(k);
        continue;
      }
      if (o.todo.length && !made && this.settle(o)) made++;
      for (const b of o.beasts) AIR[b.id] ? this.hover(b, dt, p) : ACT[b.id] ? this.act(b, dt, p) : this.walk(b, dt, p);
    }
    this.shaft(dt, p, made);
    this.fly(dt, p);
    this.ancients.update(dt, p);
    if (this.nut) this.toss(dt, p);
  }

  clear(b) {
    for (const v of b.v ? [b.v] : [b.head, ...b.parts]) v.root.dispose(false, false);
  }

  /** ein Tier auf seine Terrasse setzen */
  settle(o) {
    const s = o.site,
      { id, i } = o.todo[o.todo.length - 1],
      r = (n) => hash3(s.x + i * 17, n + id.length * 31, s.z, s.y);
    if (!this.game.state.world.hasChunkAt(s.x, s.y, s.z)) return false;
    o.todo.pop();
    for (let n = 0; n < 8; n++) {
      const a = r(n * 2) * 6.283,
        d = Math.sqrt(r(n * 2 + 1)) * s.size * 0.75,
        x = s.x + Math.cos(a) * d,
        z = s.z + Math.sin(a) * d,
        air = AIR[id],
        y = air ? s.y + 2.2 + r(30) * 5 : this.ground(x, s.y + 1, z, 1, 1);
      if (y === null || (air && SOLID[this.game.state.world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z))])) continue;
      if (TALL[id] && !this.tall(x, y, z, TALL[id])) continue;
      o.beasts.push({ id, x, y, z, home: [x, y, z], yaw: a, want: a, wait: r(31) * 4, go: 0, k: r(32) * 10, walk: 0, v: this.build(id, ABYSS_MODELS[id], SIZE[id] * (0.85 + r(33) * 0.35)) });
      return true;
    }
    return false;
  }

  /** genug Platz für die langen Beine der Glockenstelze? */
  tall(x, y, z, n = 6) {
    const w = this.game.state.world;
    for (let j = 1; j < n; j++) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (SOLID[w.getBlock(Math.floor(x + a), y + j, Math.floor(z + b))]) return false;
    return true;
  }

  hover(b, dt, p) {
    const v = b.v,
      d = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z),
      see = d < SHOW && d > 1.2;
    if (see !== v.on) v.root.setEnabled((v.on = see));
    if (!see) return;
    FLOAT[b.id]?.(this, b, dt, p, d, this.touch);
    // erschreckt: ein Stück nach oben weg
    b.away = Math.max(0, (b.away || 0) - dt);
    b.high = (b.high || 0) + ((b.away > 0 ? 5 : 0) - (b.high || 0)) * Math.min(1, dt * 1.6);
    const jelly = b.id === 'jelly' || b.id === 'inkveil',
      t = this.t * (jelly ? 0.4 : 1) + b.k,
      q = t * 0.35,
      x = b.home[0] + Math.sin(q) * 2.4 + Math.sin(q * 2.7),
      z = b.home[2] + Math.cos(q * 0.9) * 2.4 + Math.sin(q * 1.9);
    if (!SOLID[this.game.state.world.getBlock(Math.floor(x), Math.floor(b.home[1]), Math.floor(z))]) {
      b.yaw = turnTo(b.yaw, Math.atan2(x - b.x, z - b.z), dt * 4);
      b.x = x;
      b.z = z;
    }
    v.root.position.set(b.x, b.home[1] + b.high + Math.sin(t * 1.7) * (jelly ? 1.1 : 0.4), b.z);
    v.root.rotation.y = b.yaw;
    this.flex(b.id, v, this.t + b.k);
  }

  /** Schwingen schlagen, Tentakel treiben, Schwanz wiegen */
  flex(id, v, t) {
    if (id === 'inkveil') {
      v.legs.forEach((n, i) => ((n.rotation.x = Math.sin(t * 1.2 + i * 1.05) * 0.3), (n.rotation.z = Math.cos(t * 0.9 + i * 1.3) * 0.3)));
      return;
    }
    if (id === 'jelly') {
      const s = Math.sin(t * 2.2);
      v.body.scaling.y = v.body.scaling.x * (1 + s * 0.09);
      v.legs.forEach((n, i) => (n.rotation.x = Math.sin(t * 1.3 + i * 1.1) * 0.22) && (n.rotation.z = Math.cos(t * 1.1 + i * 1.7) * 0.22));
      return;
    }
    const [speed, amp] = { petal: [13, 0.85], dazzler: [17, 0.7], whale: [0.9, 0.22], clash: [6, 0.5], frostfish: [3.4, 0.3], skylord: [0.8, 0.3] }[id] || [2.1, 0.34];
    v.wings.forEach((n, i) => (n.rotation.z = (i ? 1 : -1) * (Math.sin(t * speed) * amp + 0.06)));
    if (v.tail) id === 'whale' ? (v.tail.rotation.x = Math.sin(t * 0.9 + 1) * 0.16) : (v.tail.rotation.y = Math.sin(t * 1.4) * 0.22);
  }

  /** eigenwillige Arten: Sichtbarkeit und Lage hier, Verhalten in AbyssBeasts.js */
  act(b, dt, p) {
    const v = b.v,
      d = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z),
      see = d < SHOW + 20;
    if (see !== v.on) v.root.setEnabled((v.on = see));
    if (!see) return;
    if (dt > 0) ACT[b.id](this, b, dt, p, d, this.touch);
    v.root.position.set(b.x, b.y, b.z);
    v.root.rotation.y = b.yaw;
  }

  /** Säulenwandler vor dem Spieler: aufsteigen oder absteigen */
  spotNear(p) {
    const P = this.game.player;
    if (P.mount) return { kind: 'site', label: '<span class="key">E</span>Absteigen', act: () => this.off() };
    for (const o of this.live.values())
      for (const b of o.beasts)
        if (b.id === 'pillar' && !b.led && Math.hypot(b.x - p.x, b.z - p.z) < 3 && Math.abs(b.y - p.y) < 2.5)
          return { kind: 'site', label: '<span class="key">E</span>Auf den Säulenwandler klettern', act: () => { this.ride = b; P.mount = [b.x, b.y + 5, b.z]; this.touch.tell('pillar', 'Du reitest auf einem Säulenwandler! Vorwärts läuft er, wohin du schaust. Mit E steigst du ab.'); } };
    return this.ancients.spot(p);
  }

  off() {
    const P = this.game.player;
    this.ride = null;
    if (!P.mount) return;
    P.mount = null;
    P.vel.set(Math.sin(P.yaw) * 5, 5, Math.cos(P.yaw) * 5);
  }

  /** Stimme aus dem Nebel: Untertitel ohne Absender */
  whisper(who, text) {
    const hud = document.getElementById('hud');
    if (!hud || hud.querySelector('.abyss-voice')) return;
    const e = document.createElement('div');
    e.className = 'abyss-voice';
    e.textContent = `${who}: „${tr(text)}“`;
    hud.appendChild(e);
    setTimeout(() => e.remove(), 4200);
  }

  /** geworfene Nuss */
  toss(dt, p) {
    const n = this.nut,
      g = this.game;
    if (!n.m) {
      n.m = MeshBuilder.CreateSphere('nut', { diameter: 0.34, segments: 5 }, g.scene);
      this.nutMat ||= Object.assign(new StandardMaterial('nut', g.scene), { diffuseColor: new Color3(0.52, 0.34, 0.16), specularColor: new Color3(0.1, 0.1, 0.1) });
      n.m.material = this.nutMat;
      n.m.isPickable = false;
    }
    n.t += dt;
    n.vy -= 9.8 * dt;
    (n.x += n.vx * dt), (n.y += n.vy * dt), (n.z += n.vz * dt);
    n.m.position.set(n.x, n.y, n.z);
    n.m.rotation.x = n.t * 12;
    const hit = Math.hypot(n.x - p.x, n.z - p.z) < 0.75 && n.y > p.y - 0.2 && n.y < p.y + 2;
    if (hit) this.touch.shove(n.x - n.vx, n.z - n.vz, 6, 2.5), this.touch.tone(0, 300, 140, 0.12, 0.5, 'square');
    if (hit || n.t > 4 || (n.t > 0.2 && SOLID[g.state.world.getBlock(Math.floor(n.x), Math.floor(n.y), Math.floor(n.z))])) {
      g.effects.burst(n.x, n.y, n.z, '#8a5a2a', 6, 0.6);
      n.m.dispose();
      this.nut = null;
    }
  }

  /** Himmelsschreiter: kreist selten hoch über dem Loch oder tief im Hängewald */
  fly(dt, p) {
    const A = this.abyss,
      depth = -1 - p.y,
      high = depth < 700,
      t = birdShow(Date.now(), A.seed),
      on = t >= 0 && (high || (depth > 900 && depth < 2600)) && A.dist(p.x, p.z) < 1100;
    if (!on) {
      this.bird?.root.setEnabled(false);
      this.at = null;
      return;
    }
    if (!this.bird) {
      this.bird = this.build('skylord', ABYSS_MODELS.skylord, 9);
      for (const m of this.bird.root.getChildMeshes()) (m.applyFog = false), (m.alwaysSelectAsActiveMesh = true);
    }
    const v = this.bird,
      a = t * 0.075 + A.seed,
      R = high ? 270 : 210,
      // kommt aus der Ferne herein und verschwindet wieder
      far = R + Math.max(0, 22 - t) * 24 + Math.max(0, t - 118) * 24;
    v.root.setEnabled(true);
    this.at = { x: A.x + Math.cos(a) * far, y: (high ? 170 : -1500) + Math.sin(t * 0.12) * 14, z: A.z + Math.sin(a) * far };
    v.root.position.set(this.at.x, this.at.y, this.at.z);
    v.root.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    v.root.rotation.z = 0.22;
    this.flex('skylord', v, this.t);
    const call = Math.floor(t / 23);
    if (call !== this.call) (this.call = call), [0, 700].forEach((ms, i) => setTimeout(() => this.touch.tone(120, 880 - i * 90, 520, 1.1, 0.35, 'sine', 400), ms));
  }

  /** Moosling (weicht aus) und Glockenstelze (lässt sich nicht stören) */
  walk(b, dt, p) {
    const v = b.v,
      d = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z),
      see = d < SHOW;
    if (see !== v.on) v.root.setEnabled((v.on = see));
    if (!see) return;
    const big = b.id === 'stilt',
      shy = !big && d < 3.2,
      pace = big ? 0.5 : shy ? 2.6 : 0.6;
    if (shy) {
      b.want = Math.atan2(b.x - p.x, b.z - p.z) + Math.sin(b.k) * 0.5;
      b.go = Math.max(b.go, 0.6);
    } else if (b.go <= 0 && (b.wait -= dt) <= 0) {
      b.go = 2 + Math.random() * 4;
      b.wait = 3 + Math.random() * 7;
      const hx = b.home[0] - b.x,
        hz = b.home[2] - b.z;
      b.want = Math.hypot(hx, hz) > (big ? 4 : 7) ? Math.atan2(hx, hz) : Math.random() * 6.28;
    }
    let moving = false;
    if (b.go > 0) {
      b.go -= dt;
      b.yaw = turnTo(b.yaw, b.want, dt * (big ? 1.2 : 3.5));
      const sx = Math.sin(b.yaw),
        sz = Math.cos(b.yaw),
        ahead = big ? 1.6 : 0.6,
        y = this.ground(b.x + sx * ahead, b.y, b.z + sz * ahead);
      if (y !== null && (!big || this.tall(b.x + sx * ahead, y, b.z + sz * ahead))) {
        b.x += sx * pace * dt;
        b.z += sz * pace * dt;
        b.top = this.ground(b.x, b.y, b.z) ?? b.top;
        moving = true;
      } else {
        b.want = b.yaw + 2 + Math.random() * 2;
        b.go = Math.min(b.go, 1.2);
      }
    }
    b.y += ((b.top ?? b.y) - b.y) * Math.min(1, dt * 7);
    v.root.position.set(b.x, b.y, b.z);
    v.root.rotation.y = b.yaw;
    if (moving) b.walk += dt * pace * (big ? 3.2 : 9);
    v.legs.forEach((n, i) => (n.rotation.x = Math.sin(b.walk + (i % 2 ? Math.PI : 0) + (i >> 1) * Math.PI) * (moving ? (big ? 0.22 : 0.45) : 0)));
    const t = this.t + b.k;
    // in Ruhe senkt sich der Kopf zum Fressen
    if (v.head) v.head.rotation.x += ((moving ? 0 : big ? -0.5 - Math.sin(t * 0.7) * 0.4 : -0.35 + Math.sin(t * 5) * 0.06) - v.head.rotation.x) * Math.min(1, dt * 2);
    if (v.tail) v.tail.rotation.y = Math.sin(t * 1.6) * 0.3;
  }

  /**
   * Freier Halbmesser um einen Punkt im Schacht: So weit ist weder die Wand noch eine Terrasse oder Insel im Weg
   * (Bäume und Unterseite mitgerechnet). Null oder weniger: kein Platz.
   */
  room(x, y, z) {
    const A = this.abyss,
      depth = -1 - y,
      ring = A.ringAt(depth);
    if (depth < 40 || depth - ring.from < 24 || ring.to - depth < 34) return 0;
    let free = A.base(depth) - INNER - A.dist(x, z);
    for (let k = Math.floor((depth - 90) / 44); k <= Math.floor((depth + 60) / 44); k++)
      for (const t of A.band(k)) if (t.y + 18 > y && t.y - Math.min(t.size, 30) * 0.55 - (t.flip ? 34 : 12) < y) free = Math.min(free, Math.hypot(t.x - x, t.z - z) - t.reach * (t.ring.key === 'cup' ? 1.5 : 1.15));
    for (let i = Math.floor((depth - 180) / 90); i <= Math.floor((depth - 80) / 90) + 1; i++) {
      const b = A.bridge(i);
      if (b && Math.abs(b.y - y) < 34) free = Math.min(free, Math.abs(-(x - A.x) * b.sin + (z - A.z) * b.cos - b.off) - b.w - 7);
    }
    for (const m of A.marks) if (y < m.y + m.high + 8 && y > m.y - m.low - 8) free = Math.min(free, Math.hypot(m.x - x, m.z - z) - m.r - 3);
    return A.lands.room(x, y, z, free);
  }

  /** Rochen, Quallen und der Dunstwal: Der Schacht ist in Zellen geteilt, in mancher kreist eine Gruppe */
  shaft(dt, p, made) {
    const A = this.abyss,
      seed = A.seed,
      on = A.dist(p.x, p.z) < REACH + 40 && p.y > -24950,
      [cx, cy, cz] = [p.x - A.x, -1 - p.y, p.z - A.z].map((v, i) => Math.floor(v / (i === 1 ? SPAN : AREA)));
    if (on)
      for (let k = cy - 1; k <= cy + 1; k++)
        for (let i = cx - 1; i <= cx + 1; i++)
          for (let j = cz - 1; j <= cz + 1; j++) {
            const key = `${k},${i},${j}`;
            if (k < 0 || this.groups.has(key)) continue;
            const r = (n) => hash3(i * 31 + n, k, j * 17, seed ^ 0x51f),
              x = A.x + (i + 0.25 + r(1) * 0.5) * AREA,
              z = A.z + (j + 0.25 + r(2) * 0.5) * AREA,
              y = -1 - (k + 0.2 + r(3) * 0.6) * SPAN,
              list = SHAFT_LIFE[A.ringAt(-1 - y).key];
            // Anteil der Abschnitte je Art, der Rest bleibt leer
            let roll = r(4);
            const life = list?.find((l) => (roll -= l[3]) < 0),
              id = life?.[0],
              ok = life && this.room(x, y, z) > (id === 'whale' ? 24 : id === 'serpent' ? 18 : 14);
            this.groups.set(key, { k, i, j, x, y, z, life, beasts: [], n: ok ? life[1] : 0 });
          }
    for (const [key, o] of this.groups) {
      if (!on || Math.abs(o.k - cy) > 1 || Math.abs(o.i - cx) > 1 || Math.abs(o.j - cz) > 1) {
        for (const b of o.beasts) this.clear(b);
        this.groups.delete(key);
        continue;
      }
      if (o.beasts.length < o.n && !made && o.life[0] === 'serpent') {
        const n = 11;
        o.beasts.push({ id: 'serpent', head: this.build('serpent', ABYSS_MODELS.serpent, o.life[2]), parts: [], n, k: hash3(o.k, o.i, o.j, seed) * 10, trail: [], r: Math.min(20, this.room(o.x, o.y, o.z) - 6) });
        made = 1;
        continue;
      }
      if (o.beasts.length < o.n && !made) {
        const i = o.beasts.length,
          r = (n) => hash3(o.k * 7 + i, o.i * 13 + n + 40, o.j, seed),
          id = o.life[0],
          whale = id === 'whale',
          size = o.life[2] * (0.8 + r(7) * 0.4),
          y = o.y + (whale ? 0 : (r(2) - 0.5) * 26),
          // Flossen und Schwingen reichen gut anderthalb Längen weit: Die Bahn bleibt so weit von allem weg
          far = Math.max(3, this.room(o.x, y, o.z) - size * (id === 'jelly' || id === 'inkveil' ? 0.7 : 1.55) - 1),
          w = (whale ? 0.05 : id === 'jelly' ? 0.03 : 0.16 + r(4) * 0.1) * (r(5) < 0.5 ? -1 : 1);
        o.beasts.push({ id, r: Math.min(far, whale ? 34 : 8 + r(1) * 24), y, a: r(3) * 6.283, w, k: r(6) * 10, v: this.build(id, ABYSS_MODELS[id], size) });
        made = 1;
      }
      for (const b of o.beasts) {
        if (b.id === 'serpent') {
          this.snake(o, b, dt, p);
          continue;
        }
        if (b.id === 'clash') {
          this.duel(o, b, p);
          continue;
        }
        const t = this.t + b.k,
          a = b.a + this.t * b.w,
          jelly = b.id === 'jelly' || b.id === 'inkveil';
        b.v.root.position.set(o.x + Math.cos(a) * b.r, b.y + Math.sin(t * (b.id === 'whale' ? 0.16 : 0.4)) * (jelly ? 4 : 2.4), o.z + Math.sin(a) * b.r);
        // Blick entlang der Bahn, Rochen legen sich in die Kurve
        b.v.root.rotation.y = Math.atan2(-Math.sin(a) * b.w, Math.cos(a) * b.w);
        b.v.root.rotation.z = jelly ? 0 : Math.sign(b.w) * (b.id === 'whale' ? 0.1 : 0.28);
        this.flex(b.id, b.v, t);
      }
    }
  }

  /** Zwei Funkenschnäbel fliegen aufeinander zu und schlagen die Schnäbel zusammen */
  duel(o, b, p) {
    const i = o.beasts.indexOf(b),
      t = (this.t * 0.16 + o.i * 0.37) % 1,
      s = i ? 1 : -1,
      a = o.i * 1.3 + o.j,
      // weit auseinander, dann Schnabel an Schnabel
      gap = 1.6 * o.life[2] * 0.62 + Math.abs(Math.cos(t * Math.PI)) ** 0.7 * 13,
      [x, z] = [o.x + Math.cos(a) * gap * s, o.z + Math.sin(a) * gap * s];
    b.v.root.position.set(x, o.y + Math.sin(t * 6.28) * 2, z);
    b.v.root.rotation.y = Math.atan2(-Math.cos(a) * s, -Math.sin(a) * s) + (t > 0.52 ? Math.min(1, (t - 0.52) * 9) * Math.PI : 0);
    this.flex('clash', b.v, this.t * 1.4 + i);
    const cycle = Math.floor(this.t * 0.16 + o.i * 0.37 + 0.5);
    if (!i && cycle !== o.hit) {
      if (o.hit !== undefined) {
        this.game.effects.burst(o.x, o.y + 1, o.z, '#ffd98a', 14, 2.4);
        const d = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z);
        this.touch.tone(d, 1900, 700, 0.16, 0.4, 'square', 110);
        this.touch.tone(d, 900, 860, 0.7, 0.14, 'sine', 110);
      }
      o.hit = cycle;
    }
  }

  /** Windschlange: schraubt sich im Aufwind hinauf und stürzt wieder hinab; wer nahe segelt, wird gejagt */
  snake(o, b, dt, p) {
    const T = this.touch,
      P = this.game.player,
      t = this.t * 0.5 + b.k,
      c = (this.t * 0.05 + b.k) % 1,
      rise = c < 0.72 ? c / 0.72 : 1 - (c - 0.72) / 0.28;
    let goal = [o.x + Math.cos(t) * b.r, o.y - 24 + rise * 48, o.z + Math.sin(t) * b.r];
    const h = (b.at ||= [...goal]),
      d = Math.hypot(h[0] - p.x, h[1] - p.y - 1, h[2] - p.z);
    b.cool = (b.cool || 0) - dt;
    if (d < 34 && b.cool <= 0 && !P.onGround && !P.seatPos) {
      if (!b.hunt) (b.hunt = true), T.hiss(d, 900, 2600, 1.2, 0.5, 60), T.tell('serpent', 'Eine Windschlange jagt dich! Auf festem Boden verliert sie das Interesse.');
      goal = [p.x + P.vel.x * 0.3, p.y + 0.6 + P.vel.y * 0.3, p.z + P.vel.z * 0.3];
      if (d < 3.2) T.shove(h[0], h[2], 12, 7), (b.cool = 14), (b.hunt = false);
    } else b.hunt = false;
    const [dx, dy, dz] = goal.map((v, i) => v - h[i]),
      l = Math.hypot(dx, dy, dz) || 1,
      pace = Math.min(l * 2, b.hunt ? 17 : 13);
    if (dt > 0) for (let i = 0; i < 3; i++) h[i] += ([dx, dy, dz][i] / l) * pace * dt;
    // Glieder folgen der Spur des Kopfes
    const L = b.trail,
      q = L[0];
    if (!q || Math.hypot(q[0] - h[0], q[1] - h[1], q[2] - h[2]) > 0.5) {
      L.unshift([...h]);
      if (L.length > 60) L.pop();
    }
    if (b.parts.length < b.n) b.parts.push(this.build('serpentTail', { body: ABYSS_MODELS.serpent.body }, o.life[2] * (1 - b.parts.length * 0.06)));
    [b.head, ...b.parts].forEach((v, i) => {
      const a = L[Math.min(L.length - 1, i * 4)] || h,
        f = i ? L[Math.min(L.length - 1, i * 4 - 3)] || h : goal,
        s = i ? a : h,
        [x, y, z] = [f[0] - s[0], f[1] - s[1], f[2] - s[2]];
      v.root.position.set(s[0], s[1], s[2]);
      if (Math.hypot(x, z) > 0.05) v.root.rotation.y = Math.atan2(x, z);
      v.root.rotation.x = -Math.atan2(y, Math.hypot(x, z) || 1) * 0.8;
      v.root.rotation.z = Math.sin(this.t * 3 - i * 0.5) * 0.25;
    });
  }

  dispose() {
    this.off();
    this.nut?.m?.dispose();
    this.nutMat?.dispose();
    this.bird?.root.dispose(false, false);
    this.ancients.clear();
    for (const o of this.groups.values()) for (const b of o.beasts) this.clear(b);
    this.groups.clear();
    super.dispose();
  }
}
