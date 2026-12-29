/**
 * Abenteuermodus auf der Seite des Spielers, Teil 2: Bewohner, Fundstellen, Bodenwarnungen der Endgegner, Überfälle und
 * die Ziele der Aufträge für Kompass und Karte. Die Fenster dazu stehen in TownUI.js.
 */
import { MeshBuilder, Mesh, StandardMaterial, Color3 } from '../core/babylon.js';
import { buildAvatar, animateAvatar } from '../player/AvatarModel.js';
import { hash3 } from '../world/Noise.js';
import { BLOCKS } from '../world/BlockRegistry.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { escapeHtml } from '../core/util.js';
import { FORAGE, FORAGE_CELL, FORAGE_REACH, FORAGE_PLANTS, forageAt, npcInfo, npcKey, npcMark, questColor, questDone } from './Quests.js';
import { itemName, RESCUE } from './Rules.js';
import { TownUI } from './TownUI.js';
import { Coach } from './Coach.js';
import { MEALS } from './Extras.js';
import { Fire } from './Fire.js';
import { HomeClient } from './HomeClient.js';
import { EscortClient } from './EscortClient.js';
import { SpotClient } from './SpotClient.js';
import { DeepClient } from './DeepClient.js';

const SEE = 52, // so weit sieht man Bewohner (m)
  FIGURES = 16, // höchstens so viele gleichzeitig
  FORAGE_SEE = 58,
  NAME_SEE = 9, // so weit weg zeigt das Fadenkreuz den Namen (m)
  PLAIN = new Set(['tallgrass', 'fern', 'deadbush', 'reed']); // steht überall, kein Name nötig
/** Aussehen je Beruf: Merkmale (siehe AvatarModel.js) und Farben der Kleidung */
const LOOKS = {
  smith: [{ b: 2, sk: 3, h: 0, bd: 2, hc: 1, hg: 4, of: 0, c2: 2 }, ['#5a3a28']],
  merchant: [{ b: 0, sk: 1, h: 1, bd: 1, hc: 3, hg: 3, gc: 3, of: 1, c2: 6, bp: 1 }, ['#7a2f6a', '#2f5a7a']],
  elder: [{ b: 1, sk: 1, h: 6, hc: 7, hg: 4, gl: 2, of: 1, c2: 0 }, ['#4a3a7a']],
  scout: [{ b: 1, sk: 2, h: 3, hc: 5, hg: 4, of: 1, c2: 3, bp: 1 }, ['#3f6a3a']],
  farmer: [{ b: 0, sk: 2, h: 1, hc: 4, bd: 4, hg: 3, gc: 0, of: 0, c2: 1 }, ['#e0d6b8', '#c9a86a']],
  hunter: [{ b: 0, sk: 3, h: 2, hc: 2, bd: 3, hg: 4, of: 1, c2: 2, bp: 1 }, ['#4f5f33']],
  keeper: [{ b: 1, sk: 1, h: 3, hc: 3, hg: 4, of: 0, c2: 3 }, ['#d88a5a']],
  captain: [{ b: 2, sk: 1, h: 1, hc: 6, bd: 1, hg: 1, gc: 0, of: 1, c2: 4 }, ['#a82a2a']],
  trader: [{ b: 0, sk: 1, h: 2, bd: 2, hc: 2, hg: 3, gc: 1, of: 1, c2: 3, bp: 1 }, ['#8a5a2f', '#2f6a5a']],
  coachman: [{ b: 0, sk: 2, h: 2, hc: 6, bd: 2, hg: 3, gc: 1, of: 1, c2: 0 }, ['#2f3f5a', '#4a3626']],
  guard: [{ b: 0, sk: 2, h: 1, hc: 1, hg: 1, gc: 7, of: 1, c2: 4 }, ['#8a2f2f']],
  folk: [{ b: 0, sk: 1, h: 2, hc: 2, hg: 4, of: 0, c2: 2 }, ['#8aa0b8', '#b8925a', '#9a6a7a', '#6a8a6a']],
};
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class TownClient {
  constructor(client) {
    this.c = client;
    this.g = client.g;
    this.ui = new TownUI(this);
    this.people = new Map(); // Schlüssel -> { site, i, npc, av, tag, mark }
    this.finds = new Map(); // "gx,gz" -> { f, mesh }
    this.gone = new Map(); // abgeerntet: "gx,gz" -> wieder da ab
    this.marksOn = []; // Bodenwarnungen
    this.coaches = new Map(); // Siedlung -> Gespann
    this.deep = new DeepClient(this);
    this.spots = new SpotClient(this);
    this.escorts = new EscortClient(this);
    this.homes = new HomeClient(this);
    this.raid = null;
    this.t = 0;
    this.time = 0;
    this.mats = {};
    this.shapes = {};
  }
  get sites() {
    return this.g.state.world.gen.sites;
  }
  get hero() {
    return this.c.hero;
  }

  // ------------------------------------------------------------------ Bewohner

  look(npc, i, site) {
    const [base, colors] = LOOKS[npc.role] || LOOKS.folk,
      r = (n) => hash3(site.x + i * 7, n, site.z, 0x2ac);
    const L = { b: 0, sk: 1, h: 1, hc: 2, bd: 0, ey: Math.floor(r(1) * 4), hg: 4, gc: 0, gl: 0, of: 0, c2: 0, bp: 0, pt: 0, ...base };
    // Wachen und einfache Bewohner sollen nicht alle gleich aussehen
    if (npc.role === 'folk' || npc.role === 'guard') Object.assign(L, { sk: Math.floor(r(2) * 6), hc: Math.floor(r(3) * 6), h: 1 + Math.floor(r(4) * 6), b: Math.floor(r(5) * 3) });
    if (npc.role === 'folk') Object.assign(L, { c2: Math.floor(r(6) * 8), of: r(7) < 0.6 ? 0 : 1, hg: r(8) < 0.25 ? 3 : 4, gc: 2 });
    return [L, colors[Math.floor(r(9) * colors.length)]];
  }
  tool(av, role) {
    const parts = { guard: [[0.06, 2.3, 0.06, 0, -0.1, 0.2, '#6b4a2b'], [0.13, 0.34, 0.05, 0, 1.2, 0.2, '#c8ced6']], captain: [[0.08, 0.95, 0.04, 0, -0.9, 0.5, '#d6dbe2'], [0.3, 0.06, 0.08, 0, -0.5, 0.2, '#c8a040']], smith: [[0.07, 0.6, 0.07, 0, -0.6, 0.25, '#6b4a2b'], [0.2, 0.18, 0.32, 0, -0.3, 0.25, '#5a6068']] }[role];
    if (!parts || !av.armR) return [];
    return parts.map(([w, h, d, x, y, z, hex]) => {
      const b = MeshBuilder.CreateBox('npcTool', { width: w, height: h, depth: d }, this.g.scene);
      b.position.set(x, y, z);
      b.material = this.mat(hex);
      b.parent = av.armR;
      b.isPickable = false;
      return b;
    });
  }
  mat(hex, alpha = 1, glow = false) {
    const k = hex + alpha + glow;
    if (this.mats[k]) return this.mats[k];
    const m = (this.mats[k] = new StandardMaterial('town_' + k, this.g.scene));
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = Color3.Black();
    if (glow) {
      m.emissiveColor = m.diffuseColor;
      m.disableLighting = true;
      m.backFaceCulling = false;
    }
    m.alpha = alpha;
    return m;
  }

  /** wer ist in Sichtweite? Höchstens eine neue Figur je Durchgang, damit nichts ruckelt */
  scan() {
    const p = this.g.player.pos,
      want = [];
    for (const size of this.sites.sizes) {
      for (const { site } of this.sites.around(size, p.x, p.z, size === 'small' ? SEE + 10 : 170)) {
        if (!site.safe && site.kind !== 'wagon') continue;
        (site.ready().npcs || []).forEach((n, i) => {
          const d = Math.hypot(n.x - p.x, n.z - p.z);
          if (d < SEE) want.push([d - (ROLE_FIRST[n.role] || 0), site, i]);
        });
      }
    }
    const town = !this.g.net.isHost && this.sites.town(p.x, p.z);
    if (town) this.sites.campsNear(town, 4);
    want.sort((a, b) => a[0] - b[0]);
    want.length = Math.min(want.length, FIGURES);
    const keep = new Set(want.map(([, s, i]) => npcKey(s, i)));
    for (const [k, o] of this.people) if (!keep.has(k)) this.drop(k, o);
    for (const [, site, i] of want) {
      const key = npcKey(site, i);
      if (this.people.has(key)) continue;
      const npc = npcInfo(site, i),
        [look, color] = this.look(npc, i, site),
        av = buildAvatar(this.g.scene, look, color, 'npc', { tool: false });
      av.root.position.set(npc.x, npc.y, npc.z);
      av.root.rotation.y = npc.yaw;
      const tag = document.createElement('div');
      tag.className = 'adv-tag';
      tag.innerHTML = `<b></b><span>${escapeHtml(npc.name === npc.title ? npc.title : `${npc.name} · ${npc.title}`)}</span>`;
      this.c.layer.append(tag);
      this.people.set(key, { key, site, i, npc, av, parts: this.tool(av, npc.role), tag, icon: tag.firstChild, phase: hash3(i, 3, site.x, 5) * 9, mark: null, x: npc.x, y: npc.y, z: npc.z, yaw: npc.yaw });
      break;
    }
    for (const o of this.people.values()) o.mark = o.npc.quest ? npcMark(this.sites, o.key, this.hero) : null;
  }
  drop(k, o) {
    for (const m of o.parts) m.dispose();
    o.av.dispose();
    o.tag.remove();
    this.people.delete(k);
  }

  /** Lagerfeuer in der Nähe: brennt und wirft Funken */
  burn(scan) {
    const p = this.g.player.pos;
    if (scan) {
      const s = this.sites.town(p.x, p.z, 40) || this.sites.spotAt(p.x, p.z, 60) || this.sites.near('small', p.x, p.z),
        f = s && Math.hypot(s.x - p.x, s.z - p.z) < s.r + 70 && s.ready().cook,
        d = f ? Math.hypot(f.x - p.x, f.z - p.z) : 99;
      if (this.fire && (d > 80 || this.fire.at !== f)) {
        this.fire.dispose();
        this.fire = null;
      }
      if (d < 70 && !this.fire) this.fire = Object.assign(new Fire(this.g.scene, f, this.painted()), { at: f });
      if (d < 24) this.g.effects.burst(f.x + (Math.random() - 0.5) * 0.5, f.y + (f.pot ? 0.6 : 1.4), f.z + (Math.random() - 0.5) * 0.5, Math.random() < 0.5 ? '#ff8a2e' : '#ffd060', 1, 0.3);
    }
    this.fire?.update(this.time);
  }

  /** Gespanne der Kutscher in Sichtweite; durch sie läuft man nicht hindurch */
  moveCoaches(scan) {
    const pl = this.g.player,
      p = pl.pos;
    if (scan) {
      const want = new Map();
      for (const size of this.sites.sizes) if (size !== 'small') for (const { site } of this.sites.around(size, p.x, p.z, 200)) if (site.safe && site.ready().coach && Math.hypot(site.coach.x - p.x, site.coach.z - p.z) < 90) want.set(site.key, site.coach);
      for (const [k, o] of this.coaches)
        if (!want.has(k)) {
          o.dispose();
          this.coaches.delete(k);
        }
      for (const [k, at] of want) if (!this.coaches.has(k)) this.coaches.set(k, new Coach(this.g.scene, at, this.painted()));
    }
    for (const o of this.coaches.values()) {
      o.update(this.time);
      const n = !pl.seatPos && o.push(p.x, p.y, p.z);
      if (!n) continue;
      if (!pl.collides(n[0], p.y, p.z)) p.x = n[0];
      if (!pl.collides(p.x, p.y, n[1])) p.z = n[1];
    }
  }
  /** Material für Netze mit Eckfarben */
  painted() {
    return (this.mats.forage ||= Object.assign(new StandardMaterial('forage', this.g.scene), { specularColor: Color3.Black() }));
  }

  movePeople(dt, at) {
    const p = this.g.player.pos,
      raid = this.raid;
    for (const o of this.people.values()) {
      const n = o.npc,
        near = Math.hypot(p.x - o.x, p.z - o.z),
        fight = raid && raid.k === o.site.key,
        post = fight && n.role === 'guard' && raid.g.find((g) => g[0] === o.i);
      // bei einem Überfall kämpfen die Wachen, alle anderen bringen sich in Sicherheit
      const hide = fight && (n.role === 'guard' ? !post : raid.st !== 'warn' && raid.st !== 'pause');
      o.av.root.setEnabled(!hide);
      let walk = 0,
        arm = Math.sin(this.time * 1.2 + o.phase) * 0.05;
      if (post) {
        const ox = o.x,
          oz = o.z;
        o.x += (post[1] - o.x) * Math.min(1, dt * 9);
        o.y += (post[2] - o.y) * Math.min(1, dt * 9);
        o.z += (post[3] - o.z) * Math.min(1, dt * 9);
        o.yaw = turn(o.yaw, post[4], Math.min(1, dt * 9));
        walk = Math.hypot(o.x - ox, o.z - oz) / Math.max(dt, 0.001) > 0.5 ? 0.7 : 0;
        if (post[6] === 'hit') o.hit = 0.35;
      } else if (n.to) {
        // Spaziergang: hin, kurz stehen, zurück (für alle Mitspieler gleich)
        const len = Math.hypot(n.to.x - n.x, n.to.z - n.z),
          leg = len / 1.3 + 4,
          s = (Date.now() / 1000 + o.phase * 7) % (leg * 2),
          back = s > leg,
          f = Math.min(1, (back ? s - leg : s) / (leg - 4)),
          k = back ? 1 - f : f;
        o.x = n.x + (n.to.x - n.x) * k;
        o.z = n.z + (n.to.z - n.z) * k;
        if (f < 1) {
          walk = 0.55;
          o.yaw = turn(o.yaw, Math.atan2((n.to.x - n.x) * (back ? -1 : 1), (n.to.z - n.z) * (back ? -1 : 1)), Math.min(1, dt * 6));
        }
      } else {
        [o.x, o.y, o.z] = [n.x, n.y, n.z];
        o.yaw = turn(o.yaw, near < 7 ? Math.atan2(p.x - o.x, p.z - o.z) : n.yaw, Math.min(1, dt * 4));
        // der Schmied schlägt auf den Amboss, solange niemand mit ihm redet
        if (n.role === 'smith' && near > 5) arm = -0.7 - Math.abs(Math.sin(this.time * 2.6)) * 0.9;
        else if (near < 5) arm = -0.35 + Math.sin(this.time * 3 + o.phase) * 0.14;
      }
      if (o.hit > 0) {
        o.hit -= dt;
        arm = -1.7 + (0.35 - o.hit) * 5;
      }
      o.av.root.position.set(o.x, o.y, o.z);
      o.av.root.rotation.y = o.yaw;
      animateAvatar(o.av, this.time * 7 + o.phase, walk, arm);
      const s = !hide && near < (o.mark ? 40 : 14) && at(o.x, o.y + 2.25, o.z);
      o.tag.style.display = s ? '' : 'none';
      if (!s) continue;
      const m = o.mark;
      if (o.shown !== (m ? m.t + m.c : '')) {
        o.shown = m ? m.t + m.c : '';
        o.icon.textContent = m ? m.t : '';
        o.icon.style.color = m ? m.c : '';
      }
      o.tag.classList.toggle('far', near > 11);
      o.tag.style.transform = `translate(-50%,-100%) translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`;
    }
  }

  // ------------------------------------------------------------------ Fundstellen

  /** Vorlage je Art: kleine Pflanze aus Quadern, alle Fundstellen teilen sie sich */
  shape(k) {
    if (this.shapes[k]) return this.shapes[k];
    const box = (w, h, d, x, y, z, hex) => {
      const b = MeshBuilder.CreateBox('forage', { width: w, height: h, depth: d }, this.g.scene),
        c = Color3.FromHexString(hex),
        n = b.getTotalVertices();
      b.setVerticesData('color', Array.from({ length: n * 4 }, (_, i) => [c.r, c.g, c.b, 1][i % 4]));
      b.position.set(x, y, z);
      return b;
    };
    const l = [];
    if (k === 'apple') {
      l.push(box(0.7, 0.32, 0.7, 0, 0.16, 0, '#8a5a30'), box(0.6, 0.06, 0.6, 0, 0.32, 0, '#5a3a1e'));
      for (const [x, z, y] of [[-0.15, -0.12, 0.4], [0.16, -0.14, 0.4], [0.02, 0.15, 0.4], [-0.02, 0, 0.56]]) l.push(box(0.21, 0.2, 0.21, x, y, z, x > 0.1 ? '#e25a3a' : '#c8281e'), box(0.03, 0.08, 0.03, x, y + 0.12, z, '#4a3218'));
    } else if (k === 'berry') {
      l.push(box(0.8, 0.5, 0.8, 0, 0.27, 0, '#2f6b2c'), box(0.56, 0.24, 0.56, 0.03, 0.6, 0, '#3d8236'));
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4;
        l.push(box(0.11, 0.11, 0.11, Math.sin(a) * 0.41, 0.2 + (i % 4) * 0.12, Math.cos(a) * 0.41, i % 3 ? '#4456d8' : '#6a7cf0'));
      }
    } else if (k === 'shroom') {
      for (const [x, z, s, c] of [[0, 0, 1, '#c8412e'], [0.3, 0.16, 0.65, '#d8603a'], [-0.26, 0.2, 0.55, '#c8412e'], [0.08, -0.3, 0.6, '#b8482e']]) l.push(box(0.13 * s, 0.36 * s, 0.13 * s, x, 0.18 * s, z, '#eee4cc'), box(0.44 * s, 0.16 * s, 0.44 * s, x, 0.42 * s, z, c), box(0.28 * s, 0.09 * s, 0.28 * s, x, 0.53 * s, z, c), box(0.09 * s, 0.03, 0.09 * s, x + 0.1 * s, 0.51 * s, z + 0.12 * s, '#fff4e0'));
    } else {
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9,
          h = 0.42 + (i % 3) * 0.13;
        l.push(box(0.05, h, 0.05, Math.sin(a) * 0.2, h / 2, Math.cos(a) * 0.2, '#3f8a3a'), box(0.2, 0.05, 0.12, Math.sin(a) * 0.26, h * 0.6, Math.cos(a) * 0.26, '#64c052'), box(0.13, 0.11, 0.13, Math.sin(a) * 0.2, h, Math.cos(a) * 0.2, i % 2 ? '#e8f6d0' : '#a8f07a'));
      }
    }
    const m = Mesh.MergeMeshes(l, true, true);
    m.material = this.painted();
    m.isPickable = false;
    m.setEnabled(false);
    return (this.shapes[k] = m);
  }

  findAround() {
    const p = this.g.player.pos,
      R = Math.ceil(FORAGE_SEE / FORAGE_CELL),
      gx = Math.floor(p.x / FORAGE_CELL),
      gz = Math.floor(p.z / FORAGE_CELL),
      want = new Set();
    for (let i = -R; i <= R; i++)
      for (let j = -R; j <= R; j++) {
        const id = `${gx + i},${gz + j}`;
        if ((this.gone.get(id) || 0) > this.time) continue;
        want.add(id);
        if (this.finds.has(id)) continue;
        const f = forageAt(this.g.state.world.gen, gx + i, gz + j);
        let mesh = null;
        if (f && !this.g.state.world.isSolid(Math.floor(f.x), Math.floor(f.y), Math.floor(f.z))) {
          mesh = this.shape(f.k).createInstance('forage');
          mesh.position.set(f.x, f.y, f.z);
          mesh.rotation.y = hash3(gx + i, 9, gz + j, 3) * 6.28;
          mesh.isPickable = false;
        }
        this.finds.set(id, { f, mesh });
      }
    for (const [id, o] of this.finds)
      if (!want.has(id)) {
        o.mesh?.dispose();
        this.finds.delete(id);
      }
  }

  // ------------------------------------------------------------------ Bodenwarnungen

  /** by: Monster, das angreift (taumelt es, verschwindet die Warnung); color: eigene Fähigkeiten in Blau oder Orange */
  warn(x, y, z, r, time, by = 0, color = '#ff3a24') {
    const mk = (d, a, h) => {
      const m = MeshBuilder.CreateDisc('warn', { radius: d, tessellation: 40 }, this.g.scene);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y + h, z);
      m.material = this.mat(color, a, true);
      m.isPickable = false;
      return m;
    };
    this.marksOn.push({ all: [mk(r, 0.28, 0.06), mk(r, 0.42, 0.08)], t: 0, time, grow: 1, by });
  }
  /** Angriff abgebrochen */
  unwarn(by) {
    for (const m of this.marksOn) if (m.by === by) m.t = m.time;
  }
  lane(x, y, z, yaw, len, r, time, by = 0) {
    const mk = (a, h) => {
      const m = MeshBuilder.CreateGround('lane', { width: r * 2, height: len }, this.g.scene);
      m.position.set(x + (Math.sin(yaw) * len) / 2, y + h, z + (Math.cos(yaw) * len) / 2);
      m.rotation.y = yaw;
      m.material = this.mat('#ff3a24', a, true);
      m.isPickable = false;
      return m;
    };
    this.marksOn.push({ all: [mk(0.28, 0.06)], t: 0, time: time + 0.7, by });
  }

  // ------------------------------------------------------------------ Bedienung

  /** Was liegt im Fadenkreuz? Fundstelle oder Pflanze: { name, near, msg } oder null; msg: so meldet man das Aufheben, null: nur zum Ansehen */
  inView(p) {
    const e = this.g.player.eye,
      f = this.g.player.forward,
      ray = (o) => raycastVoxel(this.g.state.world, e.x, e.y, e.z, f.x, f.y, f.z, NAME_SEE, o),
      hit = ray(),
      // Gras davor verdeckt keine Fundstelle
      wall = ray({ pastPlants: true }),
      far = wall ? Math.hypot(wall.x + 0.5 - e.x, wall.y + 0.5 - e.y, wall.z + 0.5 - e.z) + 0.7 : NAME_SEE;
    let find = null,
      best = far;
    for (const [id, { f: q, mesh }] of this.finds) {
      if (!mesh) continue;
      const dx = q.x - e.x,
        dy = q.y + 0.3 - e.y,
        dz = q.z - e.z,
        t = dx * f.x + dy * f.y + dz * f.z;
      if (t > 0 && t < best && Math.hypot(dx - f.x * t, dy - f.y * t, dz - f.z * t) < 0.55) [find, best] = [{ id, q }, t];
    }
    if (find) return { name: FORAGE[find.q.k].name, near: Math.hypot(find.q.x - p.x, find.q.z - p.z) <= FORAGE_REACH && Math.abs(find.q.y - p.y) <= 2.2, msg: { id: find.id } };
    const b = hit && BLOCKS[hit.id];
    if (b?.shape !== 'plant' || PLAIN.has(b.key)) return null;
    const k = FORAGE_PLANTS[b.key];
    return { name: b.name, near: !!k && Math.hypot(hit.x + 0.5 - p.x, hit.z + 0.5 - p.z) <= FORAGE_REACH && Math.abs(hit.y - p.y) <= 2.2, msg: k ? { at: [hit.x, hit.y, hit.z] } : null };
  }
  pickLabel(name, msg) {
    return { kind: 'site', label: `<span class="key">E</span>${name} aufheben`, act: () => this.g.net.sendToHost({ t: 'hForage', ...msg }) };
  }

  /** Bewohner, Fundstelle oder Truhe vor dem Spieler (für [E]); was im Fadenkreuz liegt, geht vor */
  interaction(p) {
    // ein Mitspieler am Boden geht vor allem anderen
    for (const a of this.g.remotePlayers.avatars.values()) {
      const s = this.c.party.get(a.id),
        r = a.root.position;
      if (s?.hp > 0 || !s?.down || Math.hypot(r.x - p.x, r.z - p.z) > RESCUE.range || Math.abs(r.y - p.y) > 2.5) continue;
      if (this.helping > this.time) return { kind: 'info', label: `${escapeHtml(a.name)} aufhelfen … bleib in der Nähe` };
      return { kind: 'site', label: `<span class="key">E</span>${escapeHtml(a.name)} aufhelfen`, act: () => this.g.net.sendToHost({ t: 'hRescue', id: a.id }) };
    }
    const view = this.inView(p);
    if (view?.near) return this.pickLabel(view.name, view.msg);
    let best = null,
      bs = 99;
    const yaw = this.g.player.yaw;
    for (const o of this.people.values()) {
      if (o.npc.to || o.npc.role === 'trader' || !o.av.root.isEnabled()) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d > 3.6 || Math.abs(o.y - p.y) > 2.5) continue;
      // wen man ansieht, geht vor; Wachen und Bewohner ohne Aufgabe kommen zuletzt
      const s = d - Math.cos(Math.atan2(o.x - p.x, o.z - p.z) - yaw) * 2 + (ROLE_FIRST[o.npc.role] ? 0 : 1.5);
      if (s < bs) [best, bs] = [o, s];
    }
    if (best) return { kind: 'site', label: `<span class="key">E</span>${escapeHtml(best.npc.name)} ansprechen`, act: () => this.ui.talk(best) };
    const deep = this.deep.interaction(p) || this.spots.interaction(p) || this.homes.interaction(p);
    if (deep) return deep;
    const fire = this.sites.fireAt(p.x, p.y, p.z);
    if (fire && Math.cos(Math.atan2(fire.x - p.x, fire.z - p.z) - yaw) > 0.3) return { kind: 'site', label: '<span class="key">E</span>Kochen am Lagerfeuer', act: () => this.ui.cook() };
    // Früchte, Pilze und Kräuter: aufheben, was vor einem liegt
    let find = null,
      fs = 99;
    for (const [id, { f, mesh }] of this.finds) {
      if (!mesh) continue;
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      if (d > FORAGE_REACH || Math.abs(f.y - p.y) > 2.2) continue;
      const front = Math.cos(Math.atan2(f.x - p.x, f.z - p.z) - yaw);
      if (d > 0.9 && front < 0.35) continue;
      if (d - front < fs) [find, fs] = [{ id, f }, d - front];
    }
    if (find) return this.pickLabel(FORAGE[find.f.k].name, { id: find.id });
    // weiter weg oder nur zum Ansehen: wenigstens der Name
    if (view) return { kind: 'info', label: view.msg ? `${view.name} · geh näher heran` : view.name };
    const s = this.sites.dungeonAt(p.x, p.y, p.z),
      d = s?.dungeon;
    if (d && Math.hypot(d.chest.x - p.x, d.chest.z - p.z) < 3.6 && Math.abs(d.chest.y - p.y) < 3) {
      const c = this.g.state.meta.dungeons?.[s.key],
        mine = c?.by.includes(this.c.pid);
      if (mine) return { kind: 'site', label: '<span class="key">E</span>Truhe öffnen', act: () => this.g.net.sendToHost({ t: 'hChest' }) };
      if (c) return { kind: 'site', label: '<span class="key">E</span>Zurück an die Oberfläche', act: () => this.leave(d) };
      return { kind: 'info', label: 'Versiegelt: Besiege zuerst den Endgegner' };
    }
    return null;
  }
  leave(d) {
    this.g.player.setPosition({ x: d.entry.x, y: d.entry.y + 0.05, z: d.entry.z, yaw: Math.PI, pitch: 0 });
    this.c.sfx('magic');
  }
  /** steht ein Bewohner dieses Berufs in Reichweite? */
  near(role) {
    const p = this.g.player.pos;
    for (const o of this.people.values()) if (o.npc.role === role && Math.hypot(o.x - p.x, o.z - p.z) < 5.5) return o;
    return null;
  }

  /** Ziele der Aufträge für Kompass und Karte: [{ x, z, c, icon, n }] */
  marks() {
    const h = this.hero,
      p = this.g.player.pos,
      crypt = h.quests.length && this.sites.dungeonAt(p.x, p.y, p.z),
      out = [];
    for (const q of h.quests) {
      const done = questDone(q, h),
        [x, z] = done || !q.place ? q.npc.split(':')[0].split(',').map(Number) : crypt && crypt.key === q.what ? [crypt.dungeon.boss.x, crypt.dungeon.boss.z] : [q.place.x, q.place.z];
      if (!done && !q.place) continue;
      out.push({ x, z, c: questColor(q), icon: done ? '?' : q.type === 'dungeon' ? '☠' : q.type === 'courier' ? '✉' : q.type === 'escort' ? '⚑' : '⚔', n: done ? `${q.by} (${q.from})` : q.place.n, id: q.id });
    }
    return out;
  }

  // ------------------------------------------------------------------ Nachrichten

  handle(msg) {
    const g = this.g,
      ui = this.c.ui;
    switch (msg.t) {
      case 'arrive':
        ui.banner(msg.n, msg.first ? 'Dein Zuhause' : 'Hier stehst du nach einer Niederlage wieder auf', '');
        return true;
      case 'quest':
        this.ui.quest(msg);
        return true;
      case 'picked': {
        if (msg.at) g.effects.burst(msg.at[0] + 0.5, msg.at[1] + 0.3, msg.at[2] + 0.5, FORAGE[msg.k].color, 9, 0.6);
        else this.gone.set(msg.id, this.time + msg.left);
        const o = !msg.at && this.finds.get(msg.id);
        if (o) {
          if (o.f) g.effects.burst(o.f.x, o.f.y + 0.4, o.f.z, FORAGE[msg.k].color, 9, 0.6);
          o.mesh?.dispose();
          this.finds.delete(msg.id);
        }
        if (msg.by === g.net.localId) {
          ui.feed(`<em>${FORAGE[msg.k].icon}</em><div><b>+${msg.n} ${FORAGE[msg.k].name}</b><small>Im Beutel: ${this.hero.food[msg.k]}</small></div>`);
          g.sound.playFx?.('place', 0.5);
        }
        return true;
      }
      case 'cooked': {
        const m = MEALS[msg.k];
        if (m.potion) ui.feed(`<em>${m.icon}</em><div><b>+${m.potion} ${m.name}</b><small>Im Beutel: ${this.hero.potions}</small></div>`);
        else g.ui.toast(msg.by ? `${m.icon} ${msg.by} teilt mit dir: ${m.name}` : `${m.icon} ${m.name}: ${m.text}`, 'good');
        this.c.sfx(m.potion ? 'magic' : 'cook');
        return true;
      }
      case 'travel':
        this.ui.ride(msg);
        return true;
      case 'bought':
        g.ui.toast(`Gekauft: ${itemName(msg.item)}`, 'good');
        this.c.sfx('coin');
        return true;
      case 'crypt':
        if (msg.op === 'state') {
          if (!g.net.isHost) g.state.meta.dungeons = msg.l;
          this.deep.handle(msg);
        } else if (msg.op === 'won') {
          ui.banner('Dungeon bezwungen', `${msg.n}: Öffne jetzt die Truhe`, 'good');
          g.sound.play('fanfare');
        } else if (msg.op === 'chest') this.ui.reward('Truhe des Endgegners', msg);
        else this.deep.handle(msg);
        return true;
      case 'home':
        this.homes.handle(msg);
        return true;
      case 'escort':
        ui.banner('Überfall!', `Beschütze ${msg.n}`, 'bad');
        this.c.sfx('horn');
        return true;
      case 'spot':
        this.spots.handle(msg);
        return true;
      case 'raidEnd':
        this.ui.reward(msg.won ? 'Burg verteidigt' : 'Burg befreit', msg);
        g.sound.play('fanfare');
        return true;
    }
    return false;
  }
  /** @returns {boolean} true, wenn der Effekt hierher gehört */
  onFx(e) {
    const g = this.g;
    if (e[0] === 'warn') this.warn(...e.slice(1));
    else if (e[0] === 'lane') this.lane(...e.slice(1));
    else if (e[0] === 'rescue') {
      const [, id, by, wait] = e,
        s = this.c.spotOf(id);
      if (by === g.net.localId) {
        this.helping = wait ? this.time + wait : 0;
        if (!wait) this.c.ui.float('Aufhelfen abgebrochen', 'warn');
      }
      if (wait && s) this.warn(s.x, s.y, s.z, 1.3, wait, 0, '#7ee08a');
      if (wait && id === g.net.localId) this.c.ui.float('Dir wird aufgeholfen', 'heal');
    }
    else if (e[0] === 'boom') {
      const [, x, y, z, r] = e;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.283;
        g.effects.burst(x + Math.sin(a) * r * 0.7, y + 0.3, z + Math.cos(a) * r * 0.7, i & 1 ? '#c9a878' : '#ff8a4a', 2, 0.5);
      }
      const near = this.c.near(x, z);
      this.c.sfx('slam', near);
      this.c.kick = Math.max(this.c.kick || 0, near * 0.05);
    } else return this.deep.onFx(e);
    return true;
  }

  onRaid(r) {
    const was = this.raid;
    this.raid = r;
    if (r && r.st === 'fight' && (!was || was.w !== r.w)) {
      this.c.ui.banner(`Welle ${r.w} von ${r.ws}`, r.w === r.ws ? 'Der Heerführer greift an!' : 'Haltet das Tor!', 'bad');
      this.c.sfx('horn');
    }
  }

  // ------------------------------------------------------------------ Bild

  update(dt, at) {
    this.time += dt;
    if ((this.t -= dt) <= 0) {
      this.t = 0.12;
      this.scan();
      this.moveCoaches(true);
      if ((this.slow = (this.slow || 0) + 1) % 5 === 0) this.findAround();
      this.ui.hud();
      this.burn(true);
    }
    this.moveCoaches(false);
    this.burn(false);
    this.deep.update(dt);
    this.spots.update(dt);
    this.escorts.update(dt, at);
    this.movePeople(dt, at);
    this.marksOn = this.marksOn.filter((m) => {
      m.t += dt;
      if (m.t >= m.time) {
        for (const x of m.all) x.dispose();
        return false;
      }
      if (m.grow) m.all[1].scaling.setAll(Math.max(0.02, m.t / m.time));
      return true;
    });
  }

  dispose() {
    for (const [k, o] of [...this.people]) this.drop(k, o);
    for (const o of this.coaches.values()) o.dispose();
    this.fire?.dispose();
    this.deep.dispose();
    this.spots.dispose();
    this.escorts.dispose();
    document.getElementById('adv-ride')?.remove();
    for (const o of this.finds.values()) o.mesh?.dispose();
    for (const m of this.marksOn) for (const x of m.all) x.dispose();
    for (const m of Object.values(this.shapes)) m.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
/** wichtige Bewohner zuerst zeigen, wenn viele da sind */
const ROLE_FIRST = { coachman: 13, smith: 14, merchant: 14, elder: 14, farmer: 12, hunter: 12, scout: 12, keeper: 12, captain: 12 };
