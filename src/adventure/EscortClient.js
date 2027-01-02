/** Reisende, die ein Spieler begleitet: Figur mit Name und Lebensbalken */
import { buildAvatar, animateAvatar } from '../player/AvatarModel.js';
import { escapeHtml } from '../core/util.js';

export class EscortClient {
  constructor(town) {
    this.w = town;
    this.g = town.g;
    this.all = new Map(); // id -> Figur
  }
  /** Stand vom Host: [[id, Name, x, y, z, yaw, Leben in %, Zustand]] */
  set(list) {
    const seen = new Set();
    for (const [id, name, x, y, z, yaw, hp, s] of list || []) {
      seen.add(id);
      let o = this.all.get(id);
      if (!o) {
        let n = 0;
        for (const c of name) n = n * 31 + c.charCodeAt(0);
        const [look, color] = this.w.look({ role: 'folk' }, n % 97, { x: n % 1009, z: n % 613 }),
          av = buildAvatar(this.g.scene, { ...look, bp: 1 }, color, 'npc', { tool: false }),
          tag = document.createElement('div');
        tag.className = 'adv-tag';
        tag.innerHTML = `<span>${escapeHtml(name)}</span><u class="esc-hp"><i></i></u>`;
        this.w.c.layer.append(tag);
        this.all.set(id, (o = { name, av, tag, bar: tag.querySelector('i'), x, y, z, yaw, walk: 0 }));
      }
      o.to = [x, y, z, yaw];
      o.run = s === 'walk';
      o.bar.style.width = `${hp}%`;
    }
    for (const [id, o] of this.all) if (!seen.has(id)) this.drop(id, o);
  }
  update(dt, at) {
    const k = Math.min(1, dt * 9);
    for (const o of this.all.values()) {
      const [x, y, z, yaw] = o.to;
      if (Math.hypot(x - o.x, z - o.z) > 8) [o.x, o.y, o.z] = [x, y, z];
      o.x += (x - o.x) * k;
      o.y += (y - o.y) * k;
      o.z += (z - o.z) * k;
      o.yaw += Math.atan2(Math.sin(yaw - o.yaw), Math.cos(yaw - o.yaw)) * k;
      o.walk += ((o.run ? 0.8 : 0) - o.walk) * k;
      o.av.root.position.set(o.x, o.y, o.z);
      o.av.root.rotation.y = o.yaw;
      animateAvatar(o.av, this.w.time * 8, o.walk, 0.05);
      const s = at(o.x, o.y + 2.25, o.z);
      o.tag.style.display = s ? '' : 'none';
      if (s) o.tag.style.transform = `translate(-50%,-100%) translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`;
    }
  }
  drop(id, o) {
    o.av.dispose();
    o.tag.remove();
    this.all.delete(id);
  }
  dispose() {
    for (const [id, o] of [...this.all]) this.drop(id, o);
  }
}
