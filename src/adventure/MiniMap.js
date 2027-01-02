/**
 * Kleine Karte oben rechts, Norden ist oben: draußen das Gelände der großen Karte, im Dungeon der Grundriss, soweit man ihn schon
 * gesehen hat. Dazu die Ziele der Aufträge (außerhalb am Rand), Mitspieler, Bewohner mit Aufträgen und Gegner in der Nähe.
 */
import { MapRelief } from '../ui/MapRelief.js';

const SIZE = 172, // Kantenlänge (CSS-Punkte)
  ZOOM = 1.45, // Punkte je Meter draußen …
  CAVE = 3.2, // … und im Dungeon
  VIEW = 18, // so viele Schritte weit deckt man einen Dungeon auf
  N = Math.ceil(SIZE / CAVE) + 2;
const { abs, atan2, cos, floor, hypot, max, min, round, sin } = Math;

export class MiniMap {
  constructor(town) {
    this.w = town;
    this.g = town.g;
    this.t = 0;
    this.seen = new Map(); // Dungeon -> aufgedeckte Felder
    this.el = document.createElement('div');
    this.el.id = 'minimap';
    this.el.innerHTML = '<canvas></canvas><b>N</b>';
    document.getElementById('hud').append(this.el);
    this.cv = this.el.firstChild;
    this.ctx = this.cv.getContext('2d');
    this.cave = document.createElement('canvas');
    this.cave.width = this.cave.height = N;
  }
  get on() {
    return this.g.profile.settings?.minimap !== false;
  }

  update(dt) {
    if (this.on !== this.was) {
      this.was = this.on;
      this.el.style.display = this.on ? '' : 'none';
      document.getElementById('hud').classList.toggle('mini', this.on);
    }
    if (!this.on || (this.t -= dt) > 0 || this.g.ui.panelOpen) return;
    this.t = 0.08;
    const k = min(2, window.devicePixelRatio || 1),
      c = this.ctx,
      S = SIZE;
    if (this.cv.width !== round(S * k)) this.cv.width = this.cv.height = round(S * k);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const p = this.g.player.pos,
      s = this.w.guide.here,
      deep = s && p.y < s.y - 4,
      z = deep ? CAVE : ZOOM;
    c.fillStyle = deep ? '#0a0d14' : '#121a22';
    c.fillRect(0, 0, S * k, S * k);
    if (deep) this.drawCave(s, p, k);
    else {
      this.relief ??= new MapRelief(this.g, 190);
      this.relief.draw(c, S * k, S * k, p.x, p.z, z * k, 'surface', 0, 3);
    }
    c.setTransform(k, 0, 0, k, 0, 0);
    this.drawMarks(p, z, deep);
    // man selbst
    const a = this.g.player.yaw;
    c.translate(S / 2, S / 2);
    c.rotate(atan2(cos(a), sin(a)) + Math.PI / 2);
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(5.6, 6);
    c.lineTo(0, 3);
    c.lineTo(-5.6, 6);
    c.closePath();
    c.fillStyle = '#fff';
    c.strokeStyle = '#04211f';
    c.lineWidth = 2;
    c.stroke();
    c.fill();
  }

  /** Grundriss aus den begehbaren Feldern (Route), aufgedeckt wird, wohin man ein paar Schritte weit laufen könnte */
  drawCave(s, p, k) {
    const r = this.w.guide.route(s);
    let seen = this.seen.get(s.key);
    if (!seen) {
      this.seen.set(s.key, (seen = new Uint8Array(r.grid.length)));
      if (this.seen.size > 3) this.seen.delete(this.seen.keys().next().value);
    }
    const here = r.snap(p);
    if (here >= 0 && here !== this.last) {
      this.last = here;
      r.spread(here, VIEW, (f) => (seen[f] = 1));
    }
    const img = new ImageData(N, N),
      x0 = floor(p.x) - (N >> 1),
      z0 = floor(p.z) - (N >> 1),
      y = round(p.y),
      high = (x, z) => {
        // das aufgedeckte Feld, das der eigenen Höhe am nächsten liegt: Abstand + 10, 0 = keines
        for (let d = 0; d < 7; d++)
          for (const b of d ? [d, -d] : [0]) {
            const f = r.at(x, y + b, z);
            if (f >= 0 && seen[f]) return [b, r.grid[f] === 2 || r.grid[f - r.L] === 2];
          }
        return null;
      },
      row = Array.from({ length: N * N }, (_, i) => high(x0 + (i % N), z0 + floor(i / N)));
    for (let i = 0; i < N * N; i++) {
      const o = row[i],
        q = i * 4;
      let col = null;
      if (o) {
        const f = 1 + max(-0.45, min(0.35, o[0] * 0.07)) - ((x0 + (i % N) + z0 + floor(i / N)) & 1) * 0.018;
        col = (o[1] ? [44, 112, 160] : [118, 128, 146]).map((v) => v * f);
      } else if ([i - 1, i + 1, i - N, i + N].some((n) => row[n])) col = [214, 222, 236];
      if (!col) continue;
      [img.data[q], img.data[q + 1], img.data[q + 2]] = col;
      img.data[q + 3] = 255;
    }
    this.cave.getContext('2d').putImageData(img, 0, 0);
    const c = this.ctx,
      Z = CAVE * k,
      m = (SIZE * k) / 2;
    c.imageSmoothingEnabled = false;
    c.drawImage(this.cave, m + (x0 - p.x) * Z, m + (z0 - p.z) * Z, N * Z, N * Z);
  }

  drawMarks(p, z, deep) {
    const c = this.ctx,
      m = SIZE / 2,
      { g, w } = this,
      at = (o) => [m + (o.x - p.x) * z, m + (o.z - p.z) * z],
      dot = (o, col, r = 3) => {
        const [x, y] = at(o);
        if (x < 4 || y < 4 || x > SIZE - 4 || y > SIZE - 4) return;
        c.beginPath();
        c.arc(x, y, r, 0, 6.3);
        c.fillStyle = col;
        c.strokeStyle = 'rgba(0,0,0,0.75)';
        c.lineWidth = 1.5;
        c.stroke();
        c.fill();
      };
    // Weg zum Ziel
    const way = w.guide.on && w.guide.way;
    if (way) {
      c.fillStyle = w.guide.now.c;
      way.line.forEach((q, i) => {
        if (i < 2 || i & 1) return;
        const [x, y] = at(q);
        c.fillRect(x - 1, y - 1, 2, 2);
      });
    }
    const seen = deep && this.seen.get(w.guide.here.key),
      r = deep && w.guide.route(w.guide.here),
      known = (o) => !deep || [0, 1, -1].some((b) => seen[r.at(o.x, o.y + 0.1 + b, o.z)]);
    for (const o of w.c.mobs.values()) if (!o.dead && hypot(o.x - p.x, o.z - p.z) < 42 && abs(o.y - p.y) < (deep ? 7 : 20) && known(o)) dot(o, o.def?.temper ? { calm: '#7fe05f', neutral: '#ffd23f' }[o.def.temper] || '#ff5545' : '#ff5545', o.e === 2 ? 5 : o.e ? 4 : 2.6);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const o of w.people.values()) {
      if (!o.mark || o.mark.t === '…') continue;
      const [x, y] = at(o);
      if (x < 6 || y < 6 || x > SIZE - 6 || y > SIZE - 6) continue;
      c.font = '900 15px system-ui';
      c.lineWidth = 3.5;
      c.strokeStyle = '#000';
      c.strokeText(o.mark.t, x, y);
      c.fillStyle = o.mark.c;
      c.fillText(o.mark.t, x, y);
    }
    for (const o of g.remotePlayers.avatars.values()) if (o.root) dot({ x: o.root.position.x, z: o.root.position.z }, o.color || '#6fc8ff', 4.5);
    for (const o of w.marks()) {
      const [x, y] = at(o);
      // Gegend, in der man suchen soll
      if (o.r) {
        c.beginPath();
        c.arc(x, y, o.r * z, 0, 6.3);
        c.fillStyle = o.c + '26';
        c.fill();
        c.strokeStyle = o.c + 'b0';
        c.lineWidth = 1.5;
        c.setLineDash([4, 3]);
        c.stroke();
        c.setLineDash([]);
        if (hypot(o.x - p.x, o.z - p.z) < o.r) continue;
      }
      const R = o.on ? 8 : 6,
        e = m - R - 3,
        f = max(1, abs(x - m) / e, abs(y - m) / e),
        X = m + (x - m) / f,
        Y = m + (y - m) / f;
      c.globalAlpha = o.on ? 1 : 0.8;
      if (f > 1) {
        // liegt außerhalb: kleine Spitze in die Richtung
        const a = atan2(y - m, x - m);
        c.beginPath();
        for (const [d, t] of [[R + 5.5, 0], [R - 0.5, 0.75], [R - 0.5, -0.75]]) c.lineTo(X + cos(a + t) * d, Y + sin(a + t) * d);
        c.closePath();
        c.fillStyle = o.c;
        c.fill();
      }
      c.beginPath();
      c.arc(X, Y, R, 0, 6.3);
      c.fillStyle = o.on ? o.c : '#10161f';
      c.fill();
      c.strokeStyle = o.on ? '#10161f' : o.c;
      c.lineWidth = 1.8;
      c.stroke();
      c.font = `800 ${o.on ? 11 : 9}px system-ui`;
      c.fillStyle = o.on ? '#10161f' : o.c;
      c.fillText(o.icon, X, Y + 0.5);
      c.globalAlpha = 1;
    }
  }

  dispose() {
    this.relief?.dispose();
    this.el.remove();
    document.getElementById('hud').classList.remove('mini');
  }
}
