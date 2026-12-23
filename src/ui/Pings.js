/**
 * Markierungen (seit 0.11): [T] markiert die angezielte Stelle für alle. Auch Meteoriten und freigelegte Adern
 * erscheinen so. Kleine Schilder über dem Bild, am Rand mit Pfeil; dazu ein Zeichen im Kompass.
 */
import { Vector3, Matrix } from '../core/babylon.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { BLOCKS } from '../world/BlockRegistry.js';
import { MACHINES } from '../machines/MachineRegistry.js';
import { escapeHtml, fmt } from '../core/util.js';

export const PING_S = 15;
const RANGE = 90;

export class Pings {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.root = document.createElement('div');
    this.root.id = 'pings';
    document.body.appendChild(this.root);
  }

  /** [T]: Stelle im Blick markieren */
  send() {
    const g = this.game;
    if ((this.cd || 0) > performance.now()) return;
    this.cd = performance.now() + 700;
    const e = g.player.eye,
      f = g.player.forward;
    const t = raycastVoxel(g.state.world, e.x, e.y, e.z, f.x, f.y, f.z, RANGE, { fluids: true });
    const m = g.machines.pick(e, f, RANGE);
    const mach = m && (!t || m.dist < t.dist) ? m : null;
    const animal = g.animals?.aim(e, f, 40);
    const beast = animal && animal.dist < Math.min(t?.dist ?? 1e9, mach?.dist ?? 1e9) ? animal : null;
    const d = beast ? beast.dist : mach ? mach.dist : t ? t.dist : RANGE;
    const b = t && BLOCKS[t.id];
    const n = beast ? beast.h.sp.name : mach ? MACHINES[mach.machine.type].name : b && (b.type === 'ore' || b.type === 'loot' || b.fluid) ? b.name.replace(/ \(.*\)$/, '') : '';
    g.net.sendToHost({ t: 'ping', x: +(e.x + f.x * d).toFixed(1), y: +(e.y + f.y * d).toFixed(1), z: +(e.z + f.z * d).toFixed(1), n });
  }

  add({ x, y, z, n = '', from = '', c = '#ffd23f', ttl = PING_S }) {
    // je Spieler nur die neueste Markierung
    if (from) this.list = this.list.filter((p) => (p.from === from ? (p.el.remove(), false) : true));
    const el = document.createElement('div');
    el.className = 'ping';
    el.style.setProperty('--c', /^#[0-9a-f]{6}$/i.test(c) ? c : '#ffd23f');
    el.innerHTML = `<i></i><b>${escapeHtml([from, n].filter(Boolean).join(': ') || 'Markierung')}</b><span></span>`;
    this.root.appendChild(el);
    this.list.push({ x, y, z, from, c, ttl, el });
    this.game.sound.playFx('scan', 0.4);
  }

  update(dt) {
    if (!this.list.length) return;
    const g = this.game,
      cam = g.sceneManager.camera,
      eng = g.engine;
    const w = eng.getRenderWidth(),
      h = eng.getRenderHeight(),
      cw = innerWidth,
      ch = innerHeight;
    const view = cam.getViewMatrix(),
      vp = { x: 0, y: 0, width: w, height: h, toGlobal: (a, b) => ({ x: 0, y: 0, width: a, height: b }) };
    const mat = g.scene.getTransformMatrix();
    this.list = this.list.filter((p) => {
      if ((p.ttl -= dt) <= 0) {
        p.el.remove();
        return false;
      }
      const pos = new Vector3(p.x, p.y + 0.4, p.z);
      const local = Vector3.TransformCoordinates(pos, view);
      const s = Vector3.Project(pos, Matrix.IdentityReadOnly, mat, vp);
      let x = (s.x / w) * cw,
        y = (s.y / h) * ch,
        edge = false;
      if (local.z <= 0.1) {
        x = local.x > 0 ? cw : 0;
        y = ch / 2;
        edge = true;
      }
      const mx = 70,
        my = 60;
      if (x < mx || x > cw - mx || y < my || y > ch - 130) edge = true;
      x = Math.max(mx, Math.min(cw - mx, x));
      y = Math.max(my, Math.min(ch - 130, y));
      p.el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
      p.el.classList.toggle('edge', edge);
      p.el.style.opacity = Math.min(1, p.ttl / 1.5);
      const d = fmt(Math.round(Vector3.Distance(pos, cam.position))) + ' m';
      if (p.d !== d) p.el.lastChild.textContent = p.d = d;
      return true;
    });
  }

  clear() {
    for (const p of this.list) p.el.remove();
    this.list = [];
  }
  dispose() {
    this.root.remove();
  }
}
