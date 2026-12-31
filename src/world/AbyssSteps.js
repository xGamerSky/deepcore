/**
 * Felstreppen: Wendeltreppen der alten Erbauer, in die Wand des Abgrunds gehauen. Sie führen von einer Windung des Pfads zur
 * nächsten und durch die Böden zwischen den Ringen. Weil der Aufwind niemanden in unbekannte Tiefe trägt (AbyssFall.js), sind
 * sie der sichere Weg nach unten; Terrassen und Länder sind die Abkürzungen.
 *
 * Treppe: 3 × 3 Säule mit Mittelpfeiler, je Block Tiefe eine Stufe weiter im Kreis. Ein Gang führt oben und unten zum Pfad.
 */
import { hash3 } from './Noise.js';
import { BLOCK_BY_KEY, FLUID } from './BlockRegistry.js';
import { PITCH, PLATE, REACH } from './Abyss.js';

const CS = 16,
  TAU = Math.PI * 2;
/** Abstand der Treppen entlang des Pfads (m) */
const APART = 420;
const TURN = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const mod = (a, n) => ((a % n) + n) % n;

export class AbyssSteps {
  constructor(A) {
    this.A = A;
    this.rows = new Map();
    this.brick = BLOCK_BY_KEY.oldbrick.id;
    this.dark = BLOCK_BY_KEY.oldbrick_dark.id;
    this.lamp = BLOCK_BY_KEY.crystal_amber.id;
  }

  /** Treppen, die auf Windung n beginnen */
  row(n) {
    let l = this.rows.get(n);
    if (l) return l;
    if (this.rows.size > 160) this.rows.clear();
    this.rows.set(n, (l = []));
    const A = this.A,
      r = (i) => hash3(n, i, 97, A.seed),
      count = Math.max(3, Math.round((TAU * A.base(n * PITCH + 20)) / APART));
    if (n < 0) return l;
    for (let i = 0; i < count; i++) {
      // von Windung zu Windung versetzt: Dazwischen liegt immer ein Stück Weg an der Wand entlang
      const a = mod(((i + n * 0.38 + (r(i) - 0.5) * 0.24) / count) * TAU, TAU),
        d0 = Math.floor((a / TAU) * PITCH) + n * PITCH,
        q = A.ringAt(d0);
      if (d0 < 12 || d0 + PITCH > 24870) continue;
      if (d0 + PITCH > q.to - 14) continue; // Ringgrenze: siehe unten
      this.add(l, a, d0, d0 + PITCH, q);
    }
    // durch den Zwischenboden
    for (const q of A.rings.slice(0, -1)) {
      const next = A.rings[q.i + 1],
        narrow = next.r < q.r;
      for (let i = 0; i < 4; i++) {
        const h = hash3(q.i, i, 98, A.seed);
        // wird der Schacht enger, beginnt die Treppe mitten auf dem Boden, sonst oben auf dem Pfad
        const d1 = narrow ? q.to + 8 + Math.floor(((i + h) / 4) * 32) : 0,
          d0 = narrow ? q.to - PLATE - 4 : q.to - 32 + Math.floor(((i + h) / 4) * 17),
          a = ((mod(narrow ? d1 : d0, PITCH) + 0.5) / PITCH) * TAU;
        if (Math.floor(d0 / PITCH) === n) this.add(l, a, d0, narrow ? d1 : d0 + PITCH, q, narrow);
      }
    }
    return l;
  }

  add(l, a, d0, d1, ring, open = false) {
    const A = this.A,
      [u, v] = [Math.cos(a), Math.sin(a)],
      wall = (d) => {
        const b = A.base(d);
        return A.wall(A.x + u * b, -1 - d, A.z + v * b, b, b);
      },
      from = open ? ring.to + 2 : d0 - 5;
    let far = 0;
    for (let d = from; d <= d1 + 3; d += 2) far = Math.max(far, A.ringAt(d).key === 'mist' ? A.line(A.x + u * 400, -1 - d, A.z + v * 400, 400, A.base(d)) + 20 : wall(d) + 6);
    const inner = (d) => Math.min(wall(d - 1), wall(d - 2), wall(d - 3)) - 4.5,
      s = {
        a, u, v, d0, d1, h: d1 - d0, open, ring, r: far, x: Math.round(A.x + u * far), z: Math.round(A.z + v * far),
        // bis hierhin reichen die Gänge nach innen
        in0: open ? far : inner(d0), in1: inner(d1),
        // Stufe, auf der man den unteren Gang betritt
        e: mod(Math.round(Math.atan2(-v, -u) / (TAU / 8)), 8),
      };
    if (far > REACH + 24) return;
    if (A.marks.some((m) => -1 - d1 < m.y + m.high + 6 && -1 - d0 > m.y - m.low - 6 && Math.hypot(m.x - s.x, m.z - s.z) < m.r + 12)) return;
    l.push(s);
  }

  /** Treppen, die einen Tiefenbereich berühren */
  between(low, top) {
    const out = [];
    for (let n = Math.floor((low - 70) / PITCH); n <= Math.floor((top + 8) / PITCH); n++) for (const s of this.row(n)) if (s.d1 + 2 >= low && s.d0 - 8 <= top) out.push(s);
    return out;
  }

  /** Licht an den Eingängen und im Treppenschacht, für den Lichtpool */
  lamps(p) {
    const out = [],
      d = -1 - p.y;
    if (d < 0 || d > 24960) return out;
    for (const s of this.between(d - 30, d + 30)) {
      const along = (p.x - this.A.x) * s.u + (p.z - this.A.z) * s.v,
        across = Math.abs((p.z - this.A.z) * s.u - (p.x - this.A.x) * s.v);
      if (across > 50 || along < s.in1 - 60) continue;
      const put = (r, depth, range) => out.push({ x: this.A.x + s.u * r, y: 2.4 - depth, z: this.A.z + s.v * r, range, col: [1, 0.8, 0.5] });
      if (!s.open) put(s.in0 + 2, s.d0, 17);
      put(s.in1 + 2, s.d1, 17);
      for (let t = 3; t < s.h; t += 8) put(s.r + 1.2, s.d0 + t, 9);
    }
    return out;
  }

  apply(data, ox, oy, oz) {
    const A = this.A,
      top = -1 - oy,
      cx = ox + 8,
      cz = oz + 8;
    for (const s of this.between(top - CS + 1, top)) {
      const along = (cx - A.x) * s.u + (cz - A.z) * s.v,
        across = Math.abs((cz - A.z) * s.u - (cx - A.x) * s.v);
      if (across > 22 || along < Math.min(s.in0, s.in1) - 14 || along > s.r + 22) continue;
      for (let ly = 0; ly < CS; ly++) {
        const t = -1 - oy - ly - s.d0;
        if (t < -7 || t > s.h + 1) continue;
        for (let lz = 0; lz < CS; lz++)
          for (let lx = 0; lx < CS; lx++) {
            const i = lx + lz * CS + ly * CS * CS,
              id = this.cell(s, ox + lx, oz + lz, t, data[i]);
            if (id !== undefined) data[i] = id;
          }
      }
    }
  }

  /** Block einer Treppe; t = Tiefe unter ihrem oberen Boden, old = was dort schon ist. undefined = bleibt */
  cell(s, x, z, t, old) {
    const dx = x - s.x,
      dz = z - s.z,
      m = Math.max(Math.abs(dx), Math.abs(dz)),
      empty = !old || FLUID[old];
    if (m <= 1) {
      if (t < -4) return undefined;
      if (t === -4) return s.open || !empty ? undefined : this.dark;
      if (t < 0) return 0;
      if (t > s.h) return this.dark;
      if (!m) return t % 8 === 3 ? this.lamp : this.dark;
      if (t === s.h) return this.brick;
      const i = TURN.findIndex(([a, b]) => a === dx && b === dz);
      return mod(s.h - t + mod(i - s.e, 8), 8) ? 0 : this.brick;
    }
    // Gänge nach innen zum Pfad
    const A = this.A,
      along = (x - A.x) * s.u + (z - A.z) * s.v,
      across = Math.abs((z - A.z) * s.u - (x - A.x) * s.v);
    for (const [at, inner] of s.open ? [[s.h, s.in1]] : [[0, s.in0], [s.h, s.in1]]) {
      const up = at - t;
      // Torbogen vor der Wand, weithin zu sehen: zwei Pfeiler mit Laternen, darüber ein Sturz
      if (across <= 3.5 && along >= inner + 2.6 && along < inner + 4 && up > 0 && up < 7) {
        if (across > 1.45 && across <= 2.5) return up === 3 || up === 6 ? this.lamp : up < 6 ? this.brick : undefined;
        if (across <= 1.45 && up > 3) return up === 4 ? this.dark : up === 5 ? this.lamp : undefined;
      }
      if (along < inner || along > s.r || up < 0 || up > 4) continue;
      if (across <= 1.45) {
        if (!up) return along > inner + 4 || empty ? this.brick : undefined;
        return up < 4 ? 0 : empty && along > inner + 6 ? this.dark : undefined;
      }
      // leuchtender Rahmen am Eingang, im langen Gang alle paar Meter ein Licht; nur im Fels, damit der Pfad frei bleibt
      const q = along - inner;
      if (across <= 2.5 && q > 3 && up && !empty) {
        if (q < 7) return up === 3 ? this.lamp : this.brick;
        if (m > 2) return up === 2 && Math.floor(along) % 14 === 0 ? this.lamp : undefined;
      }
    }
    if (m === 2) {
      if (s.open && t < 0) return Math.abs(dx) === 2 && Math.abs(dz) === 2 && t > -4 ? (t === -3 ? this.lamp : this.brick) : t > -4 ? 0 : undefined;
      if (t < -4 || !empty) return s.open && !t ? this.brick : undefined;
      return this.dark;
    }
    // Hügel um den Eingang mitten auf dem Zwischenboden
    if (s.open && m < 9 && empty && t >= m - 2 && t < 9) return s.ring.mossId;
    return undefined;
  }
}
