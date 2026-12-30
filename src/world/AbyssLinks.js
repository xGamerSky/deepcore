/**
 * Stege zwischen benachbarten Terrassen des Abgrunds: Hängebrücken im Kragen, Wurzeln im Hängewald, Felsbögen, Ranken,
 * Eisbögen, gemauerte Brücken und Kristallbalken. Immer begehbar: höchstens eine Stufe je Block.
 */
import { hash3 } from './Noise.js';
import { Builder } from './SiteBuilder.js';
import { shelfEdge } from './Abyss.js';

/** je Ring: Belag (abwechselnd), Rand, halbe Breite, Bogen (+ nach oben, − hängt durch), Dicke, Geländer, Farbe der Fernsicht */
// prettier-ignore
export const LINKS = {
  rim:   { floor: ['planks', 'planks_dark'], w: 1, bow: -0.08, thick: 1, rail: 'fence_planks_dark', post: 'dark_oak_log', far: '#8a5a34' },
  hang:  { floor: ['redwood_log'], w: 1, bow: -0.05, thick: 2, hang: 'glowvine', wind: 1, far: '#7a4630' },
  mist:  { floor: ['mistrock', 'mistrock', 'cobble'], w: 1, bow: 0.06, thick: 2, far: '#7c848c' },
  cup:   { floor: ['cherry_log'], edge: 'cap_pink', w: 1, bow: -0.06, thick: 1, hang: 'glowvine', wind: 0.6, far: '#d987b4' },
  still: { floor: ['ice', 'ice', 'snow'], edge: 'snow', w: 2, bow: 0.1, thick: 2, far: '#bfe6f6' },
  bell:  { floor: ['oldbrick'], w: 2, bow: 0.07, thick: 3, rail: 'oldbrick_dark', post: 'oldbrick_dark', far: '#6c6a62' },
  star:  { floor: ['crystal_blue', 'crystal_violet'], w: 1, bow: 0, thick: 1, far: '#7f8cff', glow: 0.5 },
  core:  { floor: ['crystal_white', 'crystal_teal'], w: 1, bow: 0, thick: 1, far: '#9ff0e6', glow: 0.5 },
};

/** Rand der Terrasse t in Richtung (u, v) */
function rim(A, t, u, v) {
  let d = t.reach * 1.2;
  while (d > 2 && shelfEdge(A, t, u * d, v * d) > (t.ring.key === 'cup' ? 0.95 : 0.9)) d -= 0.5;
  return d;
}

/** Steg von Terrasse a nach b oder null, wenn sie zu weit auseinander liegen oder zu steil */
export function linkOf(A, a, b) {
  const L = Math.hypot(b.x - a.x, b.z - a.z),
    u = (b.x - a.x) / L,
    v = (b.z - a.z) / L,
    ra = rim(A, a, u, v),
    len = L - ra - rim(A, b, -u, -v),
    rise = b.y - a.y;
  if (len < 3 || len > 52 || Math.abs(rise) > len * 0.55) return null;
  const s = LINKS[a.ring.key],
    p = [a.x + u * ra, a.y, a.z + v * ra],
    x = Math.round(p[0] + (u * len) / 2),
    z = Math.round(p[2] + (v * len) / 2),
    n = Math.ceil(len * 1.6),
    /** Verlauf: [x, y, z] in der Welt für t = 0 … 1 */
    at = (t) => {
      const w = (s.wind || 0) * Math.sin(t * 9 + a.x) * Math.sin(t * Math.PI) * 2.5;
      return [p[0] + u * len * t - v * w, a.y + rise * t + s.bow * len * Math.sin(Math.PI * t), p[2] + v * len * t + u * w];
    },
    B = new Builder({ kind: 'link', key: `l${a.key}>${b.key}`, ring: a.ring, size: 3, reach: 3, r: len / 2 + 10, a: 0, ends: [a, b], at, len, lamps: [] });
  B.at(x, a.y, z);
  B.site.plan = () => {
    // Belag je Säule: der höchste Punkt zählt
    const cols = new Map(),
      over = 3 / len; // reicht an beiden Enden ein Stück auf die Terrasse
    for (let i = -Math.ceil(over * n); i <= n * (1 + over); i++) {
      const t = i / n,
        [X, Y, Z] = at(Math.max(0, Math.min(1, t))),
        e = t < 0 ? t * len : t > 1 ? (t - 1) * len : 0;
      for (let k = -s.w - 1; k <= s.w + 1; k += 0.5) {
        const cx = Math.round(X + u * e - v * k) - x,
          cz = Math.round(Z + v * e + u * k) - z,
          c = cols.get(cx * 512 + cz),
          y = Math.round(Y) - a.y,
          q = { cx, cz, y, k: Math.abs(k), t, i };
        if (!c || q.k < c.k) cols.set(cx * 512 + cz, q);
      }
    }
    for (const c of cols.values()) if (c.k <= s.w + 0.5) for (let j = 1; j < 4; j++) B.set(c.cx, c.y + j, c.cz, null);
    for (const c of cols.values()) {
      const out = c.k > s.w,
        on = c.t >= 0 && c.t <= 1;
      if (out && !s.rail && !s.edge) continue;
      if (!on && out) continue;
      const m = Math.abs(c.t * 2 - 1) ** 4,
        deep = s.thick + (s.thick > 1 ? Math.round(m * 3) : 0);
      for (let j = 0; j < deep; j++) B.fill(c.cx, c.y - j, c.cz, out && s.edge ? s.edge : s.floor[Math.floor((c.t * len) / 2 + 99) % s.floor.length]);
      B.set(c.cx, c.y, c.cz, out && s.edge ? s.edge : s.floor[Math.floor(c.t * len + 99) % s.floor.length]);
      if (out && s.rail && c.k > s.w + 0.5) B.set(c.cx, c.y + 1, c.cz, s.rail);
      if (s.hang && hash3(c.cx + x, 3, c.cz + z, A.seed) < 0.16) for (let j = 0; j < 2 + hash3(c.cx + x, 4, c.cz + z, A.seed) * 7; j++) B.fill(c.cx, c.y - deep - j, c.cz, s.hang);
    }
    // Pfosten mit Licht an den vier Ecken
    if (s.post)
      for (const t of [0, 1])
        for (const k of [-s.w - 1, s.w + 1]) {
          const [X, Y, Z] = at(t),
            cx = Math.round(X - v * k) - x,
            cz = Math.round(Z + u * k) - z,
            y = Math.round(Y) - a.y;
          for (let j = 0; j < 3; j++) B.set(cx, y + j, cz, s.post);
          B.set(cx, y + 3, cz, 'crystal_amber');
          if (k > 0) B.site.lamps.push({ ...B.world(cx + 0.5, y + 3.5, cz + 0.5), range: 15, col: [1, 0.8, 0.45] });
        }
    B.done();
  };
  return B.site;
}
