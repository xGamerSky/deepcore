/**
 * Waffen des Abenteuermodus als echte 3D-Modelle: geschliffene Klingen mit Hohlkehle und Gravuren, gewickelte Griffe,
 * gefasste Edelsteine. Alles wird aus Formen gerechnet, nicht aus Bildern: So bleibt jede Kante auch ganz nah scharf.
 *
 * Koordinaten in Metern: Griffende bei y = 0, Spitze oben, Klingenfläche in der XY-Ebene, Mitte bei x = 0.
 * weaponMesh(scene, 'l_sword'): Seltenheit (n u r e l k m g) und Waffenart.
 */
import { Color3, Effect, Mesh, ShaderMaterial, Vector3, VertexData } from '../core/babylon.js';

const TAU = Math.PI * 2,
  lerp = (a, b, t) => a + (b - a) * t,
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
/** Werte an Stützstellen [[t, a, b…], …], dazwischen gerade */
function along(list, t) {
  let i = 1;
  while (i < list.length - 1 && list[i][0] < t) i++;
  const a = list[i - 1],
    b = list[i],
    f = clamp((t - a[0]) / (b[0] - a[0] || 1));
  return a.slice(1).map((v, k) => lerp(v, b[k + 1], f));
}
/** weiche Kurve durch Punkte */
function curve(pts, n) {
  const out = [],
    at = (i) => pts[clamp(i, 0, pts.length - 1)];
  for (let s = 0; s <= n; s++) {
    const u = (s / n) * (pts.length - 1),
      i = Math.min(pts.length - 2, Math.floor(u)),
      t = u - i;
    out.push([0, 1, 2].map((k) => {
      const [a, b, c, d] = [at(i - 1)[k] || 0, at(i)[k] || 0, at(i + 1)[k] || 0, at(i + 2)[k] || 0];
      return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
    }));
  }
  return out;
}

// ------------------------------------------------------------------ Schmiede

/** Oberflächen: m 0 Leder/Holz, 1 Metall, 2 Edelstein, 3 schwebender Edelstein; r Rauheit, g Leuchten */
const metal = (c, r = 0.25, g = 0) => ({ c, m: 1, r, g }),
  cloth = (c, r = 0.8) => ({ c, m: 0, r, g: 0 }),
  stone = (c, g = 0.35, m = 2) => ({ c, m, r: 0.05, g }),
  light = (c, g = 1) => ({ c, m: 0, r: 1, g });

class Forge {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.uv = [];
    this.idx = [];
    this.warp = null;
  }

  /**
   * Haut über Ringe aus gleich vielen Punkten. hard: Facetten rund herum, crisp: auch längs; cap: Enden schließen.
   * look.c darf eine Funktion (Ring, Punkt, [x, y, z]) sein
   */
  loft(rings, look, { closed = true, hard = false, crisp = false, cap = false } = {}) {
    if (crisp) {
      for (let i = 0; i + 1 < rings.length; i++) this.loft([rings[i], rings[i + 1]], { ...look, c: typeof look.c === 'function' ? (k, j, p) => look.c(i + k, j, p) : look.c, r: look.r }, { closed, hard });
      if (cap) this.caps(rings, look);
      return;
    }
    const R = rings.length,
      n = rings[0].length,
      S = closed ? n : n - 1,
      P = rings.map((r) => r.map((p) => (this.warp ? this.warp(p) : p))),
      mid = P.map((r) => r.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n, a[2] + p[2] / n], [0, 0, 0]));
    // Flächennormalen; entartete Flächen (Spitzen) zählen nicht
    const face = (i, j) => {
      const a = P[i][j],
        b = P[i][(j + 1) % n],
        c = P[i + 1][j],
        d = P[i + 1][(j + 1) % n],
        u = [0, 1, 2].map((k) => c[k] + d[k] - a[k] - b[k]),
        v = [0, 1, 2].map((k) => b[k] + d[k] - a[k] - c[k]);
      return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    };
    const F = [];
    let sign = 0;
    for (let i = 0; i + 1 < R; i++) {
      F.push([]);
      for (let j = 0; j < S; j++) {
        const f = face(i, j),
          q = P[i][j],
          o = P[i + 1][(j + 1) % n];
        F[i].push(f);
        for (let k = 0; k < 3; k++) sign += f[k] * ((q[k] + o[k]) / 2 - (mid[i][k] + mid[i + 1][k]) / 2);
      }
    }
    const s = sign < 0 ? -1 : 1,
      unit = (list) => {
        const a = [0, 0, 0];
        for (const f of list) if (f) for (let k = 0; k < 3; k++) a[k] += f[k] * s;
        const l = Math.hypot(...a) || 1;
        return a.map((v) => v / l);
      };
    const put = (i, j, nrm) => {
      const p = P[i][j % n],
        c = typeof look.c === 'function' ? look.c(i, j % n, rings[i][j % n]) : look.c,
        g = typeof look.g === 'function' ? look.g(i, j % n) : look.g;
      this.pos.push(...p);
      this.nor.push(...nrm);
      this.col.push(c[0], c[1], c[2], typeof look.r === 'function' ? look.r(i, j % n) : look.r);
      this.uv.push(look.m, g || 0);
      return this.pos.length / 3 - 1;
    };
    if (hard)
      for (let j = 0; j < S; j++) {
        let last = null;
        for (let i = 0; i < R; i++) {
          const nrm = unit([F[i - 1]?.[j], F[i]?.[j]]),
            now = [put(i, j, nrm), put(i, j + 1, nrm)];
          if (last) this.idx.push(last[0], last[1], now[0], last[1], now[1], now[0]);
          last = now;
        }
      }
    else {
      const V = P.map((r, i) =>
        Array.from({ length: S + 1 }, (_, j) => {
          const w = closed ? (k) => (k + S) % S : (k) => k;
          return put(i, j, unit([F[i - 1]?.[w(j)], F[i - 1]?.[w(j - 1)], F[i]?.[w(j)], F[i]?.[w(j - 1)]]));
        }),
      );
      for (let i = 0; i + 1 < R; i++) for (let j = 0; j < S; j++) this.idx.push(V[i][j], V[i][j + 1], V[i + 1][j], V[i][j + 1], V[i + 1][j + 1], V[i + 1][j]);
    }
    if (cap) this.caps(rings, look);
  }
  caps(rings, look) {
    for (const [end, next] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
      const r = rings[end].map((p) => (this.warp ? this.warp(p) : p)),
        q = rings[next].map((p) => (this.warp ? this.warp(p) : p)),
        mid = (l) => [0, 1, 2].map((k) => l.reduce((a, p) => a + p[k], 0) / l.length),
        c = mid(r),
        d = mid(q);
      let nrm = [0, 1, 2].map((k) => c[k] - d[k]);
      const l = Math.hypot(...nrm) || 1;
      nrm = nrm.map((v) => v / l);
      const col = typeof look.c === 'function' ? look.c(end, 0, rings[end][0]) : look.c,
        rough = typeof look.r === 'function' ? look.r(end, 0) : look.r,
        base = this.pos.length / 3;
      for (const p of [c, ...r]) {
        this.pos.push(...p);
        this.nor.push(...nrm);
        this.col.push(...col, rough);
        this.uv.push(look.m, typeof look.g === 'function' ? 0 : look.g || 0);
      }
      for (let i = 0; i < r.length; i++) this.idx.push(base, base + 1 + i, base + 1 + ((i + 1) % r.length));
    }
  }

  /** Drehkörper um die Hochachse: profile [[y, r], …]; x, z verschieben, flat: Tiefe zu Breite */
  lathe(profile, look, { segs = 20, x = 0, z = 0, flat = 1, hard = false, crisp = false, cap = true } = {}) {
    this.loft(
      profile.map(([y, r]) => Array.from({ length: segs }, (_, j) => [x + Math.sin((j / segs) * TAU) * r, y, z + Math.cos((j / segs) * TAU) * r * flat])),
      look,
      { hard, crisp, cap },
    );
  }
  /** wulstiger Ring um den Griff */
  band(y, r, w, look, flat = 1) {
    this.lathe([[y - w, r * 0.82], [y - w * 0.8, r], [y - w * 0.3, r * 1.1], [y + w * 0.3, r * 1.1], [y + w * 0.8, r], [y + w, r * 0.82]], look, { segs: 24, flat });
  }

  /**
   * Horn, Parierstange, Bogenarm: gebogener Stab durch Punkte. size(t): [halbe Breite in der Ebene, halbe Dicke];
   * sides 4 mit hard gibt scharfe Grate
   */
  horn(pts, size, look, { n = 18, sides = 10, hard = false, cap = true } = {}) {
    const path = curve(pts, n);
    const rings = path.map((p, i) => {
      const a = path[Math.max(0, i - 1)],
        b = path[Math.min(n, i + 1)],
        t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        l = Math.hypot(...t) || 1,
        // quer zur Richtung in der Ebene; die Dicke zeigt immer nach vorn
        q = [-t[1] / l, t[0] / l],
        [w, d] = size(i / n);
      return Array.from({ length: sides }, (_, j) => {
        const u = (j / sides) * TAU,
          c = Math.cos(u) * w;
        return [p[0] + q[0] * c, p[1] + q[1] * c, p[2] + Math.sin(u) * d];
      });
    });
    this.loft(rings, look, { hard, cap });
  }

  /** geschliffener Edelstein; axis 'z': sitzt in einer Fassung, 'y': steht oder schwebt */
  gem(x, y, z, r, h, look, { sides = 8, axis = 'z', wide = 1 } = {}) {
    const prof = axis === 'z' ? [[-1, 0.3], [-0.25, 1], [0.15, 1], [0.7, 0.62], [0.95, 0.5], [0.96, 0]] : [[-1, 0], [-0.3, 0.72], [0, 1], [0.34, 0.86], [1, 0]];
    const turn = Math.PI / sides;
    this.loft(
      prof.map(([t, k]) =>
        Array.from({ length: sides }, (_, j) => {
          const a = (j / sides) * TAU + turn,
            u = Math.sin(a) * r * k,
            v = Math.cos(a) * r * k;
          return axis === 'z' ? [x + u * wide, y + v, z + t * h] : [x + u * wide, y + t * h, z + v];
        }),
      ),
      look,
      { hard: true, crisp: true },
    );
  }
  /** Edelstein mit Fassung vorn und hinten */
  setting(y, r, frame, look, { x = 0, z = 0.016, wide = 0.8, tall = 1.2 } = {}) {
    for (const s of [1, -1]) {
      const ring = (k, d) => Array.from({ length: 16 }, (_, j) => [x + Math.sin((j / 16) * TAU) * r * wide * k, y + Math.cos((j / 16) * TAU) * r * tall * k, s * (z + d)]);
      this.loft([ring(1.5, -0.008), ring(1.45, 0.001), ring(1.22, 0.0045), ring(1, 0.001)], frame, { crisp: false });
      const g = look,
        w = this.warp;
      // der Stein ist höher als breit
      this.warp = (p) => {
        const q = [x + (p[0] - x) * wide, y + (p[1] - y) * tall, p[2]];
        return w ? w(q) : q;
      };
      this.gem(x, y, s * z, r, s * 0.0095, g);
      this.warp = w;
    }
  }

  /** gewickelter Griff; cross: über Kreuz gewickelt */
  grip(y0, y1, r, look, { turns = 9, cross = false, flat = 0.82, waist = 0.12 } = {}) {
    const n = 72,
      segs = 24,
      bump = (v) => {
        const f = v - Math.floor(v);
        return smooth(0, 0.16, f) * smooth(1, 0.84, f);
      };
    const k = (i, j) => {
      const t = i / n,
        u = j / segs;
      return cross ? Math.min(bump(t * turns + u * 2), bump(t * turns - u * 2)) : bump(t * turns + u);
    };
    this.loft(
      Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n,
          w = r * (1 - waist * Math.sin(t * Math.PI));
        return Array.from({ length: segs }, (_, j) => {
          const a = (j / segs) * TAU,
            q = w * (0.9 + 0.13 * k(i, j));
          return [Math.sin(a) * q, lerp(y0, y1, t), Math.cos(a) * q * flat];
        });
      }),
      { ...look, c: (i, j) => look.c.map((v) => v * (0.38 + 0.72 * k(i, j)) * (0.93 + 0.14 * hash(i * 31 + j))) },
    );
  }

  /**
   * Klinge: prof [[t, links, rechts], …] halbe Breiten, thick halbe Dicke, groove halbe Breite der Hohlkehle (Anteil).
   * steel Farbe der Fläche, edge Farbe der Schneide, inlay Farbe der Kehle mit Leuchten glow, worn Rost, folded gefalteter Stahl
   */
  blade(y0, y1, prof, { thick = 0.008, groove = 0.2, grooveTo = 0.72, steel, edge, inlay = null, glow = 0, rough = 0.28, worn = 0, folded = false, n = 90, mid = 0 } = {}) {
    const wide = Math.max(...prof.map((p) => p[1] + p[2])) / 2,
      rings = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        [a, b] = along(prof, t),
        y = lerp(y0, y1, t),
        d = thick * (1 - 0.55 * t * t) * Math.min(1, ((a + b) / 2 / wide) ** 0.55 + 0.02),
        g = groove * (1 - smooth(grooveTo - 0.08, grooveTo, t)),
        // zur Spitze hin liegt der Grat in der Mitte, auch wenn eine Seite breiter ist
        c = lerp(mid * Math.min(a, b), (b - a) / 2, smooth(grooveTo - 0.1, 0.96, t)),
        half = Math.min(c + a, b - c),
        bev = 0.64,
        front = [[-a, 0], [c - (c + a) * bev, d * 0.78], [c - half * Math.max(g, 0.02), d], [c, d * (g > 0.02 ? 0.42 : 1)], [c + half * Math.max(g, 0.02), d], [c + (b - c) * bev, d * 0.78], [b, 0]];
      rings.push([...front.map(([x, z]) => [x, y, z]), ...front.slice(1, -1).reverse().map(([x, z]) => [x, y, -z])]);
    }
    const bevel = new Set([0, 5, 6, 11]),
      deep = new Set([2, 3, 8, 9]);
    const strip = (j) => (bevel.has(j) ? 'edge' : deep.has(j) ? 'deep' : 'flat');
    // jeder Streifen ist eine eigene Facette mit eigener Farbe
    for (let j = 0; j < 12; j++) {
      const kind = strip(j),
        base = kind === 'edge' ? edge : kind === 'deep' && inlay ? inlay : steel;
      this.loft(
        rings.map((r) => [r[j], r[(j + 1) % 12]]),
        {
          m: kind === 'flat' && folded ? 1.25 : 1,
          r: kind === 'edge' ? rough * 0.45 : rough + (kind === 'deep' ? 0.12 : 0),
          g: worn ? -worn : kind === 'deep' && inlay ? (i) => glow * smooth(0, 0.06, i / n) * (1 - smooth(grooveTo - 0.1, grooveTo, i / n)) : 0,
          c: (i) => (kind === 'deep' && inlay ? mix(base, steel, smooth(grooveTo - 0.1, grooveTo, i / n)) : base),
        },
        { closed: false, hard: true },
      );
    }
    this.last = { y0, y1, prof, thick, groove, grooveTo, mid };
  }
  /** Gravur in der Hohlkehle der letzten Klinge: kleine leuchtende Zeichen auf beiden Seiten */
  runes(color, { count = 7, from = 0.08, to = 0.64, size = 1, glow = 1, seed = 3 } = {}) {
    const { y0, y1, prof, thick, groove, mid } = this.last,
      len = (y1 - y0) * (to - from),
      high = (len / count) * 0.33 * size;
    for (let k = 0; k < count; k++) {
      const t = lerp(from, to, (k + 0.5) / count),
        [a, b] = along(prof, t),
        half = Math.min(a, b),
        w = Math.min(high * 0.75, half * groove * 0.68),
        y = lerp(y0, y1, t),
        z = thick * (1 - 0.55 * t * t) * 0.62,
        sign = SIGNS[Math.floor(hash(seed * 17 + k * 5) * SIGNS.length)];
      for (const s of [1, -1]) for (const [x1, v1, x2, v2] of sign) this.stroke([mid * half + x1 * w * s, y + v1 * high, s * z], [mid * half + x2 * w * s, y + v2 * high, s * z], high * 0.13, light(color, glow));
    }
  }
  /** leuchtender Strich: flacher Balken, in beide Richtungen sichtbar */
  stroke(a, b, w, look) {
    const d = [b[0] - a[0], b[1] - a[1]],
      l = Math.hypot(...d) || 1,
      q = [(-d[1] / l) * w, (d[0] / l) * w],
      e = [(d[0] / l) * w, (d[1] / l) * w];
    this.loft([[[a[0] + q[0] - e[0], a[1] + q[1] - e[1], a[2]], [a[0] - q[0] - e[0], a[1] - q[1] - e[1], a[2]]], [[b[0] + q[0] + e[0], b[1] + q[1] + e[1], b[2]], [b[0] - q[0] + e[0], b[1] - q[1] + e[1], b[2]]]], look, { closed: false });
  }

  /** flaches Blatt (Axt, Flügel) aus einem Umriss rund um (cx, cy) mit geschliffenem Rand */
  plate(outline, cx, cy, thick, { steel, edge, rough = 0.3, bevel = 0.24 }) {
    const at = (k, z) => outline.map(([x, y]) => [lerp(x, cx, k), lerp(y, cy, k), z]);
    for (const s of [1, -1]) {
      this.loft([at(1, s * thick), at(bevel, s * thick * 0.86)], metal(steel, rough), { hard: true });
      this.loft([at(bevel, s * thick * 0.86), at(bevel * 0.82, s * thick * 0.7)], metal(steel.map((v) => v * 0.45), 0.5), { hard: true });
      this.loft([at(bevel * 0.82, s * thick * 0.7), at(0, 0)], metal(edge, rough * 0.5), { hard: true });
    }
  }

  data() {
    const d = new VertexData();
    Object.assign(d, { positions: this.pos, normals: this.nor, colors: this.col, uvs: this.uv, indices: this.idx });
    return d;
  }
}
/** Zeichen aus Strichen im Feld −1…1 */
const SIGNS = [
  [[-1, -1, -1, 1], [-1, 1, 1, 0.2], [1, 0.2, -1, -0.4]],
  [[0, -1, 0, 1], [0, 0.9, 1, 0.1], [0, 0.9, -1, 0.1]],
  [[-1, -1, 1, 1], [-1, 1, 1, -1], [0, -1, 0, 1]],
  [[-1, -1, -1, 1], [1, -1, 1, 1], [-1, 0.5, 1, -0.5]],
  [[0, -1, 1, 0], [1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1]],
  [[-1, 1, 1, 0.3], [1, 0.3, -1, -0.3], [-1, -0.3, 1, -1]],
  [[0, -1, 0, 1], [-1, 0.5, 1, 1], [-1, -0.2, 1, 0.3]],
];

// ------------------------------------------------------------------ Farben je Seltenheit

/** steel Klinge, edge Schneide, trim Beschlag, dark dunkler Beschlag, grip Wicklung, gem Stein und Gravur */
const LOOKS = {
  n: { steel: '#8f8b86', edge: '#c4c1bb', trim: '#6d6862', dark: '#45403b', grip: '#6a4226', gem: '#8a8278', rough: 0.5, worn: 0.75 },
  u: { steel: '#b9bfc8', edge: '#f0f3f7', trim: '#c08748', dark: '#6e4a26', grip: '#2c5b3c', gem: '#22d868', rough: 0.3, worn: 0 },
  r: { steel: '#9fb2d2', edge: '#eef5ff', trim: '#b6c2d8', dark: '#33476e', grip: '#22376e', gem: '#2f86ff', rough: 0.22, worn: 0 },
  e: { steel: '#8d7fa8', edge: '#efe4ff', trim: '#a79ac0', dark: '#3b2c57', grip: '#40245e', gem: '#b44dff', rough: 0.22, worn: 0 },
  l: { steel: '#c9b08a', edge: '#fff3da', trim: '#f0a838', dark: '#8a4a14', grip: '#7c2018', gem: '#ff8418', rough: 0.18, worn: 0 },
  k: { steel: '#3c3336', edge: '#e8a8a0', trim: '#6e5a5c', dark: '#241c1f', grip: '#3a0f12', gem: '#ff2424', rough: 0.24, worn: 0 },
  m: { steel: '#efe6cf', edge: '#fffdf2', trim: '#ffcf45', dark: '#b8821c', grip: '#e6dfd2', gem: '#ffdc3a', rough: 0.14, worn: 0 },
  g: { steel: '#f2dff0', edge: '#ffffff', trim: '#f2b9a6', dark: '#c77f86', grip: '#f4ebf2', gem: '#ff6ed0', rough: 0.12, worn: 0 },
};
const look = (q) => Object.fromEntries(Object.entries(LOOKS[q]).map(([k, v]) => [k, typeof v === 'string' ? rgb(v) : v]));
/** Stufe 0–7 */
const RANK = 'nurelkmg';

// ------------------------------------------------------------------ Waffen

/** Knauf: je edler, desto reicher */
function pommel(F, L, lv, y, r) {
  if (lv < 1) return F.lathe([[y - 0.022, r * 0.5], [y - 0.017, r * 1.15], [y - 0.004, r * 1.2], [y + 0.004, r * 0.9]], metal(L.trim, 0.5), { segs: 12, hard: true });
  F.lathe([[y - 0.03, r * 0.3], [y - 0.026, r * 0.95], [y - 0.014, r * 1.42], [y - 0.004, r * 1.1], [y + 0.004, r * 0.95]], metal(L.trim, 0.22), { segs: lv > 2 ? 8 : 20, hard: lv > 2, flat: 0.86 });
  if (lv > 1) F.gem(0, y - 0.034, 0, r * 0.72, 0.017, stone(L.gem, 0.3), { axis: 'y', sides: 6 });
  else F.setting(y - 0.014, r * 0.55, metal(L.trim, 0.2), stone(L.gem, 0.2), { z: r * 1.16, wide: 1, tall: 1 });
  F.band(y + 0.008, r * 1.02, 0.005, metal(L.dark, 0.35), 0.86);
}
/** Parierstange: beide Seiten gleich */
function guard(F, L, lv, y, w, { small = false } = {}) {
  const two = (pts, size, lk, o) => {
    for (const s of [1, -1]) F.horn(pts.map(([x, v, z = 0]) => [x * s, v, z]), size, lk, o);
  };
  const T = metal(L.trim, 0.2),
    D = metal(L.dark, 0.3);
  // Mittelstück
  F.lathe([[y - 0.016, 0.014], [y - 0.012, 0.02], [y, 0.024], [y + 0.012, 0.021], [y + 0.02, 0.012]], lv ? T : metal(L.trim, 0.5), { segs: 8, hard: true, flat: 0.72 });
  if (lv === 0) return two([[0, y], [w * 0.6, y], [w, y + 0.002]], (t) => [0.0115 - t * 0.002, 0.0105], metal(L.trim, 0.5), { sides: 6, hard: true });
  if (lv === 1) {
    two([[0, y], [w * 0.6, y + 0.002], [w * 0.95, y - 0.012]], (t) => [0.0105 + 0.004 * smooth(0.7, 1, t), 0.0095], T, { sides: 8 });
    for (const s of [1, -1]) F.lathe([[y - 0.024, 0.004], [y - 0.02, 0.01], [y - 0.01, 0.0115], [y, 0.006]], T, { x: s * w * 0.97, segs: 12 });
  } else if (lv < 4) {
    // geschwungene Flügel mit Spitze
    two([[0, y - 0.004], [w * 0.45, y - 0.008], [w * 0.85, y + 0.012], [w * 1.12, y + 0.06]], (t) => [0.0145 * (1 - t) ** 0.7 + 0.0008, 0.0105 * (1 - t) ** 0.6 + 0.0008], T, { sides: 4, hard: true, n: 22 });
    two([[w * 0.35, y - 0.006], [w * 0.62, y - 0.03], [w * 0.95, y - 0.036]], (t) => [0.0085 * (1 - t) ** 0.8 + 0.0006, 0.007 * (1 - t) + 0.0006], D, { sides: 4, hard: true });
    if (lv === 3) two([[w * 0.1, y + 0.006], [w * 0.34, y + 0.03], [w * 0.36, y + 0.072]], (t) => [0.0085 * (1 - t) ** 0.8 + 0.0006, 0.007 * (1 - t) + 0.0006], T, { sides: 4, hard: true });
  } else if (lv === 4 || lv === 6) {
    // Sonne: Strahlen nach allen Seiten
    const rays = lv === 6 ? 5 : 4;
    for (let i = 0; i < rays; i++) {
      const a = lerp(-0.42, 0.95, i / (rays - 1)),
        len = w * (i === 1 ? 1.22 : 0.82) * (1 - 0.1 * Math.abs(i - 1));
      two([[0.01, y], [Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.45], [Math.cos(a * 1.25) * len, y + Math.sin(a * 1.25) * len]], (t) => [0.0125 * (1 - t) ** 0.75 + 0.0006, 0.0095 * (1 - t) ** 0.7 + 0.0006], i & 1 ? T : lv === 6 ? T : D, { sides: 4, hard: true });
    }
    F.lathe([[y - 0.03, 0.008], [y - 0.024, 0.016], [y - 0.014, 0.018], [y - 0.01, 0.012]], T, { flat: 0.8 });
  } else if (lv === 5) {
    // Dornen: dunkel, asymmetrisch gezackt
    two([[0, y], [w * 0.5, y - 0.014], [w * 0.9, y + 0.004], [w * 1.2, y + 0.052]], (t) => [0.016 * (1 - t) ** 0.7 + 0.0006, 0.011 * (1 - t) ** 0.6 + 0.0006], D, { sides: 4, hard: true, n: 24 });
    for (const [a, b, c, d] of [[0.3, 0.002, 0.34, 0.046], [0.58, -0.004, 0.68, 0.04], [0.45, -0.018, 0.56, -0.052], [0.78, 0, 0.98, -0.03]]) two([[w * a, y + b], [w * lerp(a, c, 0.6), y + lerp(b, d, 0.5)], [w * c, y + d]], (t) => [0.0085 * (1 - t) + 0.0005, 0.007 * (1 - t) + 0.0005], T, { sides: 4, hard: true });
  } else {
    // Schwingen: Federn, von unten nach oben länger
    for (let i = 0; i < 6; i++) {
      const a = lerp(-0.5, 0.92, i / 5),
        len = w * lerp(0.62, 1.34, Math.sin((i / 5) * Math.PI * 0.72));
      two([[0.008, y - 0.006 + i * 0.002, 0.004 - i * 0.0016], [Math.cos(a) * len * 0.55, y + Math.sin(a) * len * 0.34, 0.006 - i * 0.002], [Math.cos(a * 1.3) * len, y + Math.sin(a * 1.3) * len, 0]], (t) => [0.0135 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.14)) + 0.0006, 0.0032], i % 2 ? metal(L.edge, 0.16) : T, { sides: 8, n: 16 });
    }
  }
  if (lv > 0) F.setting(y + 0.001, small ? 0.0095 : 0.0125, metal(L.trim, 0.14), stone(L.gem, 0.45), { z: 0.0165 });
}

const SWORD = {
  n: [[0, 0.021, 0.021], [0.3, 0.0205, 0.02], [0.33, 0.0165, 0.02], [0.36, 0.02, 0.02], [0.62, 0.019, 0.0185], [0.64, 0.019, 0.0145], [0.68, 0.0185, 0.018], [0.88, 0.0165, 0.016], [1, 0.001, 0.001]],
  u: [[0, 0.022, 0.022], [0.8, 0.0185, 0.0185], [0.9, 0.015, 0.015], [1, 0.0008, 0.0008]],
  r: [[0, 0.019, 0.019], [0.05, 0.03, 0.03], [0.09, 0.0205, 0.0205], [0.45, 0.021, 0.021], [0.72, 0.0235, 0.0235], [0.88, 0.016, 0.016], [1, 0.0006, 0.0006]],
  e: [[0, 0.018, 0.018], [0.07, 0.036, 0.036], [0.1, 0.022, 0.022], [0.17, 0.031, 0.031], [0.2, 0.021, 0.021], [0.5, 0.0195, 0.0195], [0.74, 0.0255, 0.0255], [0.9, 0.0155, 0.0155], [1, 0.0005, 0.0005]],
  l: [[0, 0.022, 0.022], [0.04, 0.0335, 0.0335], [0.16, 0.026, 0.026], [0.5, 0.0235, 0.0235], [0.66, 0.0345, 0.0345], [0.69, 0.0275, 0.0275], [0.86, 0.0195, 0.0195], [1, 0.0005, 0.0005]],
  k: [[0, 0.021, 0.021], [0.1, 0.026, 0.026], [0.13, 0.038, 0.038], [0.15, 0.025, 0.025], [0.29, 0.027, 0.027], [0.32, 0.037, 0.037], [0.34, 0.0245, 0.0245], [0.48, 0.0265, 0.0265], [0.51, 0.0355, 0.0355], [0.53, 0.0235, 0.0235], [0.74, 0.0265, 0.0265], [0.88, 0.0185, 0.0185], [1, 0.0005, 0.0005]],
  m: [[0, 0.023, 0.023], [0.06, 0.034, 0.034], [0.24, 0.0225, 0.0225], [0.52, 0.024, 0.024], [0.7, 0.032, 0.032], [0.84, 0.0235, 0.0235], [1, 0.0004, 0.0004]],
  g: [[0, 0.02, 0.02], [0.1, 0.0365, 0.0365], [0.3, 0.0275, 0.0275], [0.62, 0.031, 0.031], [0.8, 0.0275, 0.0275], [0.92, 0.016, 0.016], [1, 0.0003, 0.0003]],
};
function sword(F, L, q) {
  const lv = RANK.indexOf(q),
    y = 0.158;
  pommel(F, L, lv, 0.03, 0.0125);
  F.grip(0.034, y - 0.012, 0.0135, cloth(L.grip), { turns: lv > 3 ? 7 : 9, cross: lv > 3 });
  if (lv > 1) F.band(0.092, 0.0138, 0.004, metal(L.trim, 0.2), 0.82);
  guard(F, L, lv, y, 0.082 + lv * 0.0035);
  F.blade(y + 0.006, 0.66 + lv * 0.008, SWORD[q], { thick: 0.0075, folded: lv > 2, groove: lv > 1 ? 0.34 : lv ? 0.24 : 0.16, grooveTo: lv > 1 ? 0.74 : 0.6, steel: L.steel, edge: L.edge, inlay: lv > 1 ? mix(L.gem, [0, 0, 0], 0.62) : lv ? L.steel.map((v) => v * 0.72) : null, glow: lv > 2 ? 0.14 : 0, rough: L.rough, worn: L.worn });
  if (lv > 1) F.runes(L.gem, { count: lv > 3 ? 12 : 10, seed: lv, glow: 0.7 + lv * 0.04 });
  if (lv > 1) chappe(F, L, y + 0.008, 0.028, lv);
}
/** Beschlag am Klingenansatz, in der Mitte spitz nach oben */
function chappe(F, L, y, w, lv) {
  for (const s of [1, -1]) F.loft([[[-w * 0.62, y, 0], [0, y, s * 0.0118], [w * 0.62, y, 0]], [[-w * 0.5, y + 0.022, 0], [0, y + 0.034, s * 0.0108], [w * 0.5, y + 0.022, 0]], [[-w * 0.12, y + 0.05, s * 0.002], [0, y + 0.066 + lv * 0.003, s * 0.0076], [w * 0.12, y + 0.05, s * 0.002]]], metal(L.trim, 0.2), { closed: false, hard: true });
}

/** Rücken mit Zacken: count Stück von Anteil a bis b, w halbe Breite, bite Tiefe */
function saw(count, a, b, w, bite) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const d = (b - a) / count,
      t = a + d * i;
    out.push([t, w], [t + d * 0.72, w + bite], [t + d * 0.8, w + bite * 0.9], [t + d * 0.86, w]);
  }
  return out;
}
/** Flammenklinge: beide Seiten in gleichen Wellen */
const wave = (s) => Array.from({ length: 29 }, (_, i) => [0.12 + i * 0.025, 0.047 - i * 0.0004 + s * 0.0085 * Math.sin(i * 1.12)]);
/** schwere Klingen: links der Rücken, rechts die Schneide */
const CLEAVE = {
  r: [[[0, 0.026], [0.06, 0.036], ...saw(3, 0.1, 0.74, 0.043, 0.014), [0.78, 0.048], [0.9, 0.046], [1, 0.012]], [[0, 0.03], [0.05, 0.046], [0.3, 0.042], [0.62, 0.052], [0.8, 0.05], [0.92, 0.026], [1, -0.0095]]],
  e: [[[0, 0.026], [0.07, 0.042], [0.4, 0.034], [0.58, 0.04], [0.68, 0.06], [0.745, 0.088], [0.755, 0.082], [0.765, 0.05], [0.88, 0.038], [1, 0.001]], [[0, 0.03], [0.05, 0.05], [0.09, 0.056], [0.1, 0.04], [0.38, 0.038], [0.66, 0.056], [0.8, 0.058], [0.93, 0.03], [1, 0.001]]],
  l: [[[0, 0.028], [0.04, 0.058], [0.07, 0.06], [0.09, 0.046], ...wave(1), [0.9, 0.03], [1, 0.0006]], [[0, 0.028], [0.04, 0.058], [0.07, 0.06], [0.09, 0.046], ...wave(-1), [0.9, 0.03], [1, 0.0006]]],
  k: [[[0, 0.026], [0.06, 0.036], ...saw(6, 0.09, 0.8, 0.038, 0.027), [0.9, 0.036], [1, 0.006]], [[0, 0.03], [0.05, 0.05], [0.1, 0.066], [0.12, 0.044], [0.4, 0.04], [0.66, 0.056], [0.8, 0.052], [0.92, 0.026], [1, -0.004]]],
  m: [[[0, 0.03], [0.05, 0.05], [0.09, 0.05], [0.12, 0.036], [0.5, 0.04], [0.76, 0.064], [0.84, 0.066], [1, 0.0006]], [[0, 0.03], [0.05, 0.05], [0.09, 0.05], [0.12, 0.036], [0.5, 0.04], [0.76, 0.064], [0.84, 0.066], [1, 0.0006]]],
  g: [[[0, 0.026], [0.1, 0.054], [0.2, 0.046], [0.32, 0.066], [0.34, 0.046], [0.5, 0.062], [0.52, 0.045], [0.66, 0.06], [0.69, 0.047], [0.86, 0.036], [1, 0.0006]], [[0, 0.03], [0.12, 0.052], [0.4, 0.045], [0.7, 0.058], [0.88, 0.036], [1, 0.0006]]],
};
function heavy(F, L, q) {
  const lv = RANK.indexOf(q);
  if (q === 'n') return club(F, L);
  if (q === 'u') return axe(F, L);
  const y = 0.19;
  pommel(F, L, lv, 0.03, 0.0155);
  F.grip(0.034, y - 0.014, 0.0165, cloth(L.grip), { turns: 10, cross: lv > 3 });
  for (const v of [0.08, 0.135]) F.band(v, 0.0162, 0.0045, metal(L.trim, 0.2), 0.82);
  guard(F, L, lv, y, 0.1 + lv * 0.004);
  const [back, cut] = CLEAVE[q],
    ts = [...new Set([...back, ...cut].map((p) => p[0]))].sort((a, b) => a - b);
  F.blade(y + 0.006, 0.76 + lv * 0.006, ts.map((t) => [t, along(back, t)[0], along(cut, t)[0]]), { thick: 0.0125, groove: 0.27, grooveTo: 0.72, folded: lv > 2, steel: L.steel, edge: L.edge, inlay: mix(L.gem, [0, 0, 0], 0.62), glow: lv > 2 ? 0.14 : 0, rough: L.rough + 0.04, n: 130 });
  F.runes(L.gem, { count: 9, seed: lv + 9, glow: 0.7 + lv * 0.04 });
  chappe(F, L, y + 0.008, 0.045, lv);
}
function club(F, L) {
  const wood = rgb('#8a5a30'),
    dark = rgb('#4a2d17');
  F.grip(0.01, 0.17, 0.0155, cloth(L.grip), { turns: 11, flat: 1, waist: 0.04 });
  F.lathe([[-0.012, 0.012], [-0.006, 0.019], [0.008, 0.0185], [0.014, 0.015]], metal(L.trim, 0.55), { segs: 10, hard: true });
  const n = 46,
    segs = 16;
  F.loft(
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n,
        r = lerp(0.0165, 0.054, smooth(0, 0.85, t)) * (1 - 0.25 * smooth(0.93, 1, t));
      return Array.from({ length: segs }, (_, j) => {
        const a = (j / segs) * TAU,
          k = r * (1 + 0.075 * Math.sin(a * 5 + t * 3) + 0.05 * (hash(j * 3 + Math.floor(i / 5)) - 0.5));
        return [Math.sin(a) * k, 0.165 + t * 0.55, Math.cos(a) * k];
      });
    }),
    { m: 0, r: 0.85, g: 0, c: (i, j) => mix(dark, wood, 0.35 + 0.65 * hash(j * 11 + Math.floor(i / 9) * 0.1) * (0.75 + 0.25 * Math.sin(i * 0.9 + j))) },
    { cap: true },
  );
  for (const [y, r] of [[0.4, 0.0395], [0.52, 0.052], [0.665, 0.0565]]) {
    F.lathe([[y - 0.016, r], [y - 0.014, r + 0.004], [y + 0.014, r + 0.005], [y + 0.016, r]], metal(L.trim, 0.45), { segs: 24, crisp: true });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + y * 9,
        ring = (k, d) => Array.from({ length: 6 }, (_, j) => {
          const u = (j / 6) * TAU,
            s = Math.sin(u) * k,
            v = Math.cos(u) * k;
          return [Math.sin(a) * (r + d) + Math.cos(a) * s, y + v, Math.cos(a) * (r + d) - Math.sin(a) * s];
        });
      F.loft([ring(0.0085, 0.003), ring(0.0078, 0.008), ring(0.0006, 0.026)], metal(L.edge, 0.35), { hard: true });
    }
  }
}
function axe(F, L) {
  pommel(F, L, 1, 0.03, 0.0145);
  F.grip(0.034, 0.25, 0.015, cloth(L.grip), { turns: 15, flat: 0.9 });
  for (const y of [0.25, 0.34]) F.band(y, 0.0152, 0.007, metal(L.trim, 0.2), 0.9);
  F.lathe([[0.25, 0.0135], [0.5, 0.0135], [0.74, 0.0135]], cloth(rgb('#5a3a20'), 0.6), { flat: 0.9 });
  F.lathe([[0.735, 0.014], [0.745, 0.019], [0.757, 0.017], [0.79, 0.001]], metal(L.trim, 0.2), { segs: 8, hard: true });
  // Kopf: achteckiger Block, zwei Blätter
  F.lathe([[0.535, 0.018], [0.545, 0.026], [0.665, 0.026], [0.675, 0.018]], metal(L.trim, 0.22), { segs: 8, hard: true, crisp: true, flat: 0.9 });
  for (const s of [1, -1]) {
    const out = [[0.022, 0.03], [0.05, 0.034], [0.082, 0.062], [0.112, 0.118]];
    for (let i = 1; i < 12; i++) {
      const a = lerp(0.98, -0.98, i / 12);
      out.push([0.022 + Math.cos(a) * 0.123, Math.sin(a) * 0.142]);
    }
    out.push([0.112, -0.118], [0.082, -0.062], [0.05, -0.034], [0.022, -0.03]);
    F.plate(out.map(([x, y]) => [s * x, 0.605 + y]), s * 0.05, 0.605, 0.0105, { steel: L.steel, edge: L.edge, rough: 0.28, bevel: 0.3 });
  }
  F.setting(0.605, 0.0145, metal(L.trim, 0.16), stone(L.gem, 0.4), { z: 0.0255 });
}

/** Dolche: gebogen ab Selten */
const BEND = { n: 0.01, u: 0.03, r: 0.17, e: 0.13, l: 0.15, k: 0.19, m: 0.12, g: 0.15 };
function dagger(F, L, q) {
  const lv = RANK.indexOf(q),
    y = 0.136,
    top = 0.45 + lv * 0.006;
  pommel(F, L, lv, 0.028, 0.0118);
  F.grip(0.032, y - 0.01, 0.0128, cloth(L.grip), { turns: lv > 3 ? 6 : 8, cross: lv > 3 });
  guard(F, L, lv, y, 0.046 + lv * 0.003, { small: true });
  const b = BEND[q];
  F.warp = ([x, v, z]) => {
    const t = Math.max(0, v - y) / (top - y);
    return [x + b * t * t * 0.9 - b * 0.35 * Math.sin(t * Math.PI), v - b * t * t * t * 0.22, z];
  };
  // Rücken links, Schneide rechts
  const P = {
    n: [[0, 0.016, 0.018], [0.3, 0.016, 0.02], [0.36, 0.016, 0.0165], [0.4, 0.016, 0.0205], [0.7, 0.014, 0.023], [0.88, 0.006, 0.0165], [1, 0.0006, 0.0006]],
    u: [[0, 0.0155, 0.018], [0.14, 0.0155, 0.0145], [0.5, 0.0145, 0.0235], [0.76, 0.012, 0.0235], [0.9, 0.0045, 0.0145], [1, 0.0005, 0.0005]],
    r: [[0, 0.0135, 0.0145], [0.1, 0.013, 0.02], [0.55, 0.0115, 0.0195], [0.85, 0.006, 0.011], [1, 0.0004, 0.0004]],
    e: [[0, 0.0135, 0.0145], [0.1, 0.0225, 0.0215], [0.13, 0.0125, 0.0215], [0.55, 0.0115, 0.0205], [0.85, 0.006, 0.0115], [1, 0.0004, 0.0004]],
    l: [[0, 0.014, 0.015], [0.1, 0.014, 0.024], [0.36, 0.0125, 0.0215], [0.4, 0.0225, 0.021], [0.43, 0.012, 0.021], [0.7, 0.0095, 0.0205], [0.88, 0.005, 0.011], [1, 0.0004, 0.0004]],
    k: [[0, 0.014, 0.015], [0.14, 0.013, 0.0235], [0.2, 0.0235, 0.022], [0.23, 0.0125, 0.0215], [0.4, 0.023, 0.021], [0.43, 0.0118, 0.021], [0.6, 0.021, 0.0205], [0.63, 0.0105, 0.02], [0.88, 0.005, 0.0105], [1, 0.0004, 0.0004]],
    m: [[0, 0.015, 0.016], [0.08, 0.021, 0.0245], [0.2, 0.0125, 0.0205], [0.6, 0.0125, 0.0225], [0.86, 0.0065, 0.0125], [1, 0.0003, 0.0003]],
    g: [[0, 0.0145, 0.015], [0.12, 0.0205, 0.0255], [0.3, 0.0135, 0.0205], [0.66, 0.0135, 0.0235], [0.88, 0.0065, 0.0125], [1, 0.0003, 0.0003]],
  }[q];
  F.blade(y + 0.005, top, P, { thick: 0.0068, groove: lv > 1 ? 0.36 : 0.24, grooveTo: lv > 1 ? 0.72 : 0.5, folded: lv > 2, steel: L.steel, edge: L.edge, inlay: lv > 1 ? mix(L.gem, [0, 0, 0], 0.62) : lv ? L.steel.map((v) => v * 0.72) : null, glow: lv > 2 ? 0.14 : 0, rough: L.rough, worn: L.worn, n: 80 });
  if (lv > 1) F.runes(L.gem, { count: 7, seed: lv + 21, glow: 0.7 + lv * 0.04 });
  if (lv > 1) chappe(F, L, y + 0.006, 0.022, lv);
  F.warp = null;
}

function bow(F, L, q) {
  const lv = RANK.indexOf(q),
    H = 0.36, // halbe Höhe
    M = 0.36,
    wood = lv < 2 ? rgb(lv ? '#8a5f34' : '#7a5230') : L.steel,
    dark = lv < 2 ? rgb('#452a15') : L.dark,
    body = (i, j) => mix(dark, wood, 0.45 + 0.55 * Math.abs(Math.sin(j * 0.63)) * (0.8 + 0.2 * hash(Math.floor(i / 3) * 5 + j))),
    face = { m: lv < 2 ? 0 : 1, r: lv < 2 ? 0.5 : L.rough + 0.06, g: 0, c: body };
  const tipX = -0.118 + (lv > 1 ? 0.012 : 0);
  for (const s of [1, -1]) {
    // Wurfarm: ab Ungewöhnlich mit zurückgebogenen Enden
    const pts = lv ? [[0.012, 0.05], [0.026, 0.13], [-0.004, 0.24], [-0.072, 0.315], [tipX, 0.335], [tipX - 0.01, H]] : [[0.01, 0.05], [0.012, 0.13], [-0.022, 0.235], [-0.078, 0.315], [tipX, H]];
    F.horn(pts.map(([x, y]) => [x, M + s * y]), (t) => [lerp(0.0115, 0.0042, t ** 1.3), lerp(0.0155, 0.0062, t)], face, { n: 46, sides: 10 });
    // Beschläge
    for (const [x, y, r, a] of lv ? [[0.018, 0.062, 0.016, 0.1], [0.021, 0.172, 0.0135, 0.25]] : [[0.0105, 0.062, 0.0145, 0], [0.0035, 0.172, 0.0125, 0.2]]) {
      const c = Math.cos(a * s),
        d = Math.sin(a * s);
      F.warp = ([px, py, pz]) => [x + px * c - py * d, M + s * y + py * c + px * d, pz];
      F.band(0, r, lv ? 0.0075 : 0.006, metal(lv ? L.trim : L.dark, lv ? 0.2 : 0.55), 1.15);
      F.warp = null;
    }
    F.lathe([[M + s * (H - 0.016), 0.0062], [M + s * (H - 0.006), 0.0088], [M + s * (H + 0.006), 0.0062], [M + s * (H + 0.014), 0.001]], metal(lv ? L.trim : L.edge, 0.3), { x: tipX - (lv ? 0.01 : 0), segs: 8, hard: true });
    const spike = (a, b, c, r, lk = metal(L.trim, 0.2)) => F.horn([a, b, c].map(([x, y]) => [x, M + s * y]), (t) => [r * (1 - t) ** 0.8 + 0.0005, r * 0.72 * (1 - t) ** 0.8 + 0.0005], lk, { sides: 4, hard: true, n: 12 });
    if (lv > 1) spike([0.022, 0.16], [0.046, 0.2], [0.05, 0.252], 0.009);
    if (lv > 2) spike([-0.03, 0.27], [-0.016, 0.312], [-0.024, 0.358], 0.0075);
    if (lv > 3) spike([0.02, 0.085], [0.05, 0.105], [0.066, 0.142], 0.0085, metal(L.dark, 0.25));
    if (lv === 5) spike([0.004, 0.226], [0.032, 0.258], [0.034, 0.3], 0.0075, metal(L.dark, 0.25));
    if (lv === 7)
      for (let i = 0; i < 4; i++) {
        const y = 0.075 + i * 0.028;
        F.horn([[0.022, M + s * y], [0.055 + i * 0.003, M + s * (y + 0.018)], [0.082 - i * 0.006, M + s * (y + 0.062)]], (t) => [0.0095 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.16)) + 0.0005, 0.0026], metal(i & 1 ? L.edge : L.trim, 0.16), { sides: 8, n: 12 });
      }
    if (lv) F.setting(M + s * 0.112, 0.0068, metal(L.trim, 0.16), stone(L.gem, 0.45), { x: 0.0225, z: 0.0145, wide: 0.85, tall: 1.4 });
  }
  // Griff
  F.warp = ([x, y, z]) => [x + 0.0115, y, z];
  F.grip(M - 0.052, M + 0.052, 0.0165, cloth(L.grip), { turns: 7, flat: 1.05, waist: 0.1, cross: lv > 3 });
  F.warp = null;
  if (lv > 1) F.setting(M, 0.0095, metal(L.trim, 0.16), stone(L.gem, 0.5), { x: 0.0115, z: 0.0178 });
  // Sehne
  const sx = tipX - (lv ? 0.01 : 0) - 0.002,
    glow = lv > 2;
  F.lathe([[M - H + 0.006, 0.0011], [M, 0.0011], [M + H - 0.006, 0.0011]], glow ? light(mix(L.gem, [1, 1, 1], 0.35), 0.5) : cloth(rgb('#d8cfba'), 0.9), { x: sx, segs: 5 });
  F.lathe([[M - 0.026, 0.0011], [M - 0.022, 0.0026], [M + 0.022, 0.0026], [M + 0.026, 0.0011]], cloth(L.grip), { x: sx, segs: 8 });
}

function staff(F, L, q) {
  const lv = RANK.indexOf(q),
    top = 0.68,
    wood = lv < 2 ? rgb(lv ? '#7e5a36' : '#6f4c2c') : mix(L.dark, L.steel, 0.25),
    dark = lv < 2 ? rgb('#3d2513') : L.dark.map((v) => v * 0.6);
  // Schaft: unten schmal, mit leichtem Drall
  const n = 70,
    segs = 14;
  F.loft(
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n,
        r = lerp(0.0085, 0.0125, t) * (1 + (lv < 2 ? 0.1 * Math.sin(t * 21) * hash(Math.floor(t * 9)) : 0));
      return Array.from({ length: segs }, (_, j) => {
        const a = (j / segs) * TAU,
          k = r * (1 + (lv < 2 ? 0.1 : 0.13) * Math.sin(a * (lv < 2 ? 3 : 4) + t * 26));
        return [Math.sin(a) * k + (lv ? 0 : 0.006 * Math.sin(t * 7)), t * top, Math.cos(a) * k];
      });
    }),
    { m: lv < 2 ? 0 : 1, r: lv < 2 ? 0.75 : 0.32, g: 0, c: (i, j) => mix(dark, wood, 0.3 + 0.7 * Math.abs(Math.sin(j * 0.8 + i * 0.35)) * (0.8 + 0.2 * hash(i + j * 7))) },
    { cap: true },
  );
  F.lathe([[-0.03, 0.001], [-0.012, 0.0075], [0.012, 0.0125], [0.026, 0.0118]], metal(L.trim, lv ? 0.22 : 0.5), { segs: 8, hard: true });
  F.warp = ([x, y, z]) => [x + (lv ? 0 : 0.006 * Math.sin((y / top) * 7)), y, z];
  F.grip(0.27, 0.41, 0.0158, cloth(L.grip), { turns: 9, flat: 1, waist: 0.05, cross: lv > 3 });
  if (lv) for (const y of [0.262, 0.418]) F.band(y, 0.0155, 0.007, metal(L.trim, 0.2));
  F.warp = null;
  if (!lv) {
    // Wanderstab: knorriger Haken
    F.horn([[0.004, top - 0.03], [-0.006, top + 0.05], [-0.03, top + 0.12], [0.014, top + 0.172], [0.058, top + 0.132], [0.043, top + 0.082], [0.016, top + 0.094]], (t) => [lerp(0.0135, 0.0055, t), lerp(0.0135, 0.0055, t)], { m: 0, r: 0.78, g: 0, c: (i, j) => mix(dark, wood, 0.35 + 0.6 * Math.abs(Math.sin(j * 0.9 + i * 0.5))) }, { n: 50, sides: 12 });
    for (const y of [0.52, 0.56]) F.band(y, 0.0135, 0.004, cloth(L.grip));
    return;
  }
  // Krone mit schwebendem Stein
  const c = top + 0.098,
    T = metal(L.trim, 0.18),
    D = metal(L.dark, 0.28);
  F.lathe([[top - 0.03, 0.0125], [top - 0.022, 0.0185], [top - 0.006, 0.0165], [top + 0.006, 0.024], [top + 0.018, 0.0205], [top + 0.026, 0.01]], T, { segs: 12, hard: lv > 2 });
  const arms = lv === 1 ? 3 : lv < 5 ? 4 : 5;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * TAU + Math.PI / 2,
      w = 0.05 + lv * 0.0028,
      // Hörner stehen rund herum: in der Ebene rechnen, dann drehen
      u = Math.cos(a),
      v = Math.sin(a);
    F.warp = ([x, y, z]) => [x * u - z * v, y, x * v + z * u];
    F.horn([[0.012, top + 0.012], [w * 0.92, top + 0.04], [w * 1.02, top + 0.1], [w * 0.55, top + 0.158 + lv * 0.003]], (t) => [0.0098 * (1 - t) ** 0.6 + 0.0006, 0.0085 * (1 - t) ** 0.6 + 0.0006], T, { sides: lv > 2 ? 4 : 8, hard: lv > 2, n: 22 });
    if (lv > 2) F.horn([[w * 0.97, top + 0.062], [w * 1.34, top + 0.082], [w * 1.52, top + 0.132]], (t) => [0.0072 * (1 - t) ** 0.8 + 0.0005, 0.006 * (1 - t) ** 0.8 + 0.0005], lv === 6 ? T : D, { sides: 4, hard: true, n: 12 });
    if (lv === 7) for (let k = 0; k < 3; k++) F.horn([[w * 0.98, top + 0.05 + k * 0.02], [w * (1.45 + k * 0.12), top + 0.075 + k * 0.028], [w * (1.72 + k * 0.1), top + 0.13 + k * 0.03]], (t) => [0.0085 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.16)) + 0.0005, 0.0022], metal(L.edge, 0.15), { sides: 8, n: 12 });
  }
  F.warp = null;
  const r = 0.0235 + lv * 0.0012;
  F.gem(0, c, 0, r, r * 1.75, stone(L.gem, 0.5 + lv * 0.03, 3), { axis: 'y', sides: lv > 3 ? 8 : 6 });
  // edle Stäbe: ein Ring um den Stein
  if (lv > 3) {
    const ring = (k, h) => Array.from({ length: 40 }, (_, j) => [Math.sin((j / 40) * TAU) * r * 1.55 * k, c + h + Math.sin((j / 40) * TAU) * 0.008, Math.cos((j / 40) * TAU) * r * 1.55 * k]);
    F.loft([ring(1, -0.0022), ring(1.06, 0), ring(1, 0.0022), ring(0.94, 0), ring(1, -0.0022)], metal(L.edge, 0.12));
  }
}

const MAKE = { sword, heavy, dagger, bow, staff };
/** halbe Höhe des Bogens: dort liegt sein Griff */
export const BOW_GRIP = 0.36;

const shapes = new Map();
/** Gitter einer Waffe, je Aussehen nur einmal gerechnet */
export function weaponData(art) {
  let d = shapes.get(art);
  if (!d) {
    const [q, kind] = art.split('_'),
      F = new Forge();
    (MAKE[kind] || sword)(F, look(LOOKS[q] ? q : 'n'), LOOKS[q] ? q : 'n');
    shapes.set(art, (d = F.data()));
  }
  return d;
}

// ------------------------------------------------------------------ Material

const VS = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 world;
uniform mat4 viewProjection;
uniform float time;
varying vec3 vW;
varying vec3 vN;
varying vec3 vL;
varying vec2 vU;
varying vec4 vC;
void main() {
  vec3 p = position;
  if (uv.x > 2.5) p.y += sin(time * 1.7) * 0.004; // der Stein im Stab schwebt
  vec4 w = world * vec4(p, 1.0);
  vW = w.xyz;
  vN = mat3(world) * normal;
  vL = position;
  vU = uv;
  vC = color;
  gl_Position = viewProjection * w;
}`;
const FS = `
precision highp float;
varying vec3 vW;
varying vec3 vN;
varying vec3 vL;
varying vec2 vU;
varying vec4 vC;
uniform vec3 eye, sky, ground, sunCol, sunDir, fogColor;
uniform float time, fogDensity;
float hash(float n) { return fract(sin(n * 91.345) * 47453.547); }
float hash3(vec3 p) { p = fract(p * 0.3183 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// gedachter Raum, der sich im Metall spiegelt: heller Himmel, Horizont, Fensterstreifen und dunkler Boden
vec3 room(vec3 d, float r) {
  float y = d.y;
  vec3 c = mix(vec3(0.07, 0.065, 0.06), vec3(0.50, 0.56, 0.66), smoothstep(-0.25 - r, 0.6 + r, y));
  c += vec3(0.55, 0.52, 0.47) * exp(-y * y / (0.01 + 0.3 * r)) * (1.0 - 0.6 * r);
  float a = atan(d.z, d.x);
  c += (1.0 - r) * 0.75 * smoothstep(0.72, 0.985, sin(a * 3.0 + 0.7)) * smoothstep(-0.15, 0.25, y) * smoothstep(0.98, 0.55, y);
  return c;
}
void main() {
  vec3 N = normalize(vN), V = normalize(eye - vW);
  if (dot(N, V) < 0.0) N = -N;
  float nv = clamp(dot(N, V), 0.0, 1.0), rough = clamp(vC.a, 0.04, 1.0);
  vec3 alb = vC.rgb * vC.rgb * 0.55 + vC.rgb * 0.45;
  vec3 amb = mix(ground, sky, N.y * 0.5 + 0.5);
  float sun = max(dot(N, sunDir), 0.0);
  vec3 all = (sky * 0.75 + ground * 0.25) + sunCol * 0.35;
  vec3 col;
  float fine = fwidth(vL.y); // wie viele Meter ein Bildpunkt deckt: zu feine Muster blenden aus
  float edge = pow(1.0 - nv, 4.0);
  if (vU.x < 0.5) {
    // Leder, Holz: matt mit weichem Schimmer am Rand
    vec3 H = normalize(V + sunDir);
    float grain = noise(vL * vec3(420.0, 300.0, 420.0)) * 0.6 + noise(vL * vec3(900.0, 120.0, 900.0)) * 0.4;
    alb *= mix(1.0, 0.72 + 0.56 * grain, clamp(1.4 - fine * 500.0, 0.0, 1.0) * step(vU.y, 0.01));
    col = alb * (amb + sunCol * sun * 0.9) + all * (edge * 0.10 + pow(max(dot(N, H), 0.0), mix(60.0, 9.0, rough)) * 0.10);
  } else if (vU.x < 1.5) {
    // gebürstetes Metall: feine Querriefen verwackeln die Spiegelung
    float near = clamp(1.6 - fine * 2000.0, 0.0, 1.0);
    float line = (hash(floor(vL.y * 2000.0)) - 0.5) * near, wide = noise(vec3(vL.y * 260.0, vL.x * 9.0, vL.z * 9.0)) - 0.5;
    // leicht gewölbt, damit auch ebene Flächen einen Verlauf zeigen
    vec3 R = reflect(-V, normalize(N + vec3(0.0, 0.10 * sin(vL.y * 11.0 + vL.x * 20.0), 0.0)));
    R = normalize(R + vec3(0.0, (line * 0.12 + wide * 0.10) * (0.25 + rough), 0.0));
    if (vU.x > 1.2) {
      // gefalteter Stahl: feine Wellenlinien
      float w = sin(vL.y * 620.0 + 13.0 * noise(vL * vec3(85.0, 40.0, 85.0)) + 5.0 * noise(vL * 190.0) + vL.x * 160.0);
      alb *= 1.0 + 0.10 * w * clamp(1.5 - fine * 700.0, 0.0, 1.0);
    }
    float rust = 0.0;
    if (vU.y < 0.0) {
      float q = noise(vL * 55.0) * 0.5 + noise(vL * 150.0) * 0.32 + noise(vL * 420.0) * 0.18;
      rust = smoothstep(0.62, 0.40, q + 0.34 * (1.0 + vU.y)) * 0.92;
      alb = mix(alb, mix(vec3(0.16, 0.07, 0.035), vec3(0.42, 0.20, 0.08), noise(vL * 300.0)), rust);
      rough = mix(rough, 0.95, rust);
    }
    float glint = pow(max(dot(R, sunDir), 0.0), mix(240.0, 7.0, sqrt(rough))) * mix(2.6, 0.3, sqrt(rough)) * (1.0 - rust);
    col = alb * room(R, rough) * all * mix(1.6, 0.5, rust) + alb * (amb + sunCol * sun) * mix(0.26, 0.75, rust);
    col += (alb * 0.55 + 0.45) * (sunCol + all * 0.25) * glint * 0.7 + all * edge * 0.3 * (1.0 - rough);
  } else {
    // Edelstein: innen leuchtet die Farbe, außen blitzen die Facetten
    vec3 R = reflect(-V, N), T = refract(-V, N, 0.62);
    float cut = 0.5 + 0.5 * sin(dot(N, vec3(5.1, 7.3, 4.2))); // jede Facette fängt anderes Licht
    vec3 inner = alb * (0.12 + 0.75 * cut + 1.1 * pow(max(dot(T, -sunDir), 0.0), 2.0) + 0.5 * room(T.yxz, 0.1));
    col = inner * (all * 0.75 + 0.18) + room(R, 0.02) * all * (0.16 + 0.75 * edge);
    col += all * pow(max(dot(R, sunDir), 0.0), 90.0) * 1.6;
  }
  // Gravuren und Steine glühen ruhig auf und ab
  float pulse = 0.86 + 0.14 * sin(time * 1.9 - vL.y * 11.0);
  col += (vC.rgb + vC.rgb * vC.rgb * 0.45) * max(vU.y, 0.0) * pulse * (vU.x > 1.5 ? 0.35 + 0.9 * sin(dot(N, vec3(5.1, 7.3, 4.2)) * 1.3) * 0.5 + 0.3 : 1.0);
  // helle Stellen laufen weich aus und behalten ihre Farbe
  float top = max(col.r, max(col.g, col.b));
  if (top > 0.72) col = mix(col * (0.72 + 0.28 * (1.0 - exp((0.72 - top) / 0.4))) / top, vec3(1.0), 0.35 * smoothstep(1.1, 2.6, top));
  float d = length(eye - vW) * fogDensity;
  gl_FragColor = vec4(mix(fogColor, col, clamp(exp(-d * d), 0.0, 1.0)), 1.0);
}`;

/** Licht der Szene an einer Stelle zusammenfassen: Himmel, Boden und die Sonne */
function gather(scene, at, out) {
  out.sky.set(0.07, 0.07, 0.08);
  out.ground.set(0.05, 0.05, 0.05);
  out.sunCol.set(0, 0, 0);
  for (const l of scene.lights) {
    if (!l.isEnabled() || !(l.intensity > 0)) continue;
    const k = l.intensity,
      c = l.diffuse;
    if (l.groundColor) {
      out.sky.addInPlaceFromFloats(c.r * k, c.g * k, c.b * k);
      out.ground.addInPlaceFromFloats(l.groundColor.r * k, l.groundColor.g * k, l.groundColor.b * k);
    } else if (l.range < 1e6 || !l.direction) {
      const p = l.parent ? l.getAbsolutePosition() : l.position,
        d = Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) / Math.max(0.1, Math.min(60, l.range)),
        f = d < 1 ? (1 - d * d) ** 2 * k * 0.55 : 0;
      if (f < 0.004) continue;
      out.sky.addInPlaceFromFloats(c.r * f, c.g * f, c.b * f);
      out.ground.addInPlaceFromFloats(c.r * f * 0.6, c.g * f * 0.6, c.b * f * 0.6);
    } else {
      out.sunCol.set(c.r * k, c.g * k, c.b * k);
      out.sunDir.copyFrom(l.direction).scaleInPlace(-1 / (l.direction.length() || 1));
    }
  }
  // mehrere Lampen auf einmal sollen das Metall nicht ausbleichen
  const top = Math.max(out.sky.x, out.sky.y, out.sky.z);
  if (top > 1.05) out.sky.scaleInPlace(1.05 / top);
  const low = Math.max(out.ground.x, out.ground.y, out.ground.z);
  if (low > 0.7) out.ground.scaleInPlace(0.7 / low);
  // Fackeln färben alles orange: Die Farben der Waffe sollen trotzdem zu erkennen sein
  for (const v of [out.sky, out.ground]) {
    const l = v.x * 0.35 + v.y * 0.5 + v.z * 0.15;
    v.set(lerp(v.x, l, 0.6), lerp(v.y, l, 0.6), lerp(v.z, l, 0.6)).scaleInPlace(1.12);
  }
  return out;
}

const mats = new Map();
function materialOf(scene) {
  let m = mats.get(scene);
  if (m) return m;
  Effect.ShadersStore.heroWeaponVertexShader ??= VS;
  Effect.ShadersStore.heroWeaponFragmentShader ??= FS;
  m = new ShaderMaterial('heroWeapon', scene, 'heroWeapon', {
    attributes: ['position', 'normal', 'uv', 'color'],
    uniforms: ['world', 'viewProjection', 'eye', 'sky', 'ground', 'sunCol', 'sunDir', 'fogColor', 'time', 'fogDensity'],
  });
  m.backFaceCulling = false;
  const L = { sky: new Vector3(), ground: new Vector3(), sunCol: new Vector3(), sunDir: new Vector3(0.3, 0.9, 0.3) },
    eye = new Vector3(),
    fog = new Color3(),
    zero = new Vector3();
  m.onBindObservable.add((mesh) => {
    const fx = m.getEffect(),
      cam = scene.activeCamera;
    if (!fx || !cam) return;
    gather(scene, mesh.getAbsolutePosition(), L);
    for (const k of ['sky', 'ground', 'sunCol', 'sunDir']) fx.setVector3(k, L[k]);
    // die Welt liegt im Shader relativ zum Ursprung der Szene (LargeWorld.js)
    fx.setVector3('eye', eye.copyFrom(cam.globalPosition).subtractInPlace(scene.floatingOriginOffset || zero));
    fx.setFloat('time', (performance.now() / 1000) % 1000);
    fx.setFloat('fogDensity', scene.fogMode ? scene.fogDensity : 0);
    fx.setColor3('fogColor', scene.fogColor || fog);
  });
  mats.set(scene, m);
  scene.onDisposeObservable.addOnce(() => mats.delete(scene));
  return m;
}

/** Waffe als ein einziges Gitter */
export function weaponMesh(scene, art) {
  const m = new Mesh('heroWeapon', scene);
  weaponData(art).applyToMesh(m);
  m.hasVertexAlpha = false; // die vierte Farbe ist die Rauheit
  m.material = materialOf(scene);
  m.isPickable = false;
  return m;
}
export const WEAPON_ARTS = [...RANK].flatMap((q) => Object.keys(MAKE).map((k) => `${q}_${k}`));
