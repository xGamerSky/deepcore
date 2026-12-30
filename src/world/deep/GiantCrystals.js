/**
 * Riesenkristalle mit glatten Flächen: Säulen mit sechs Seiten und schräger Spitze statt gestapelter Blöcke.
 * planClusters() legt sie beim Bau der Höhle fest (nur Zahlen, läuft auch im Worker), CrystalView zeichnet sie als ein Netz je Höhle.
 * Kristall: { p: Fuß, d: Richtung (Länge 1), len, r, tone: Farbverlauf, s: Zufallszahl,
 * foot: Block, auf dem er wächst, cells: unsichtbare feste Blöcke in seinem Inneren }, alles relativ zur Höhlenmitte.
 * Fällt einer dieser Blöcke weg, zerspringt der ganze Kristall (DeepHost.shatter).
 */
import { hash3 } from '../Noise.js';

const TAU = Math.PI * 2;
/** Farbverläufe [Fuß, Mitte, Spitze] */
export const TONES = {
  amethyst: [[0.2, 0.06, 0.42], [0.5, 0.2, 0.98], [0.9, 0.74, 1.1]],
  rose: [[0.34, 0.08, 0.34], [0.86, 0.3, 0.72], [1.1, 0.8, 0.98]],
};

/** fester Block je Farbe */
export const SOLIDS = { amethyst: 'bigcrystal', rose: 'bigcrystal_rose' };

/** Richtung aus Neigung und Drehung; up = -1 hängt von der Decke */
const aim = (lean, a, up = 1) => [Math.sin(lean) * Math.cos(a), Math.cos(lean) * up, Math.sin(lean) * Math.sin(a)];

/** Kristall eintragen, höchstens so lang, wie Platz ist, und nie über Truhen oder Mineralien. foot: [x, y, z] des Bodens */
function grow(t, foot, p, d, len, r, tone) {
  let n = 0;
  for (let i = 2; i <= len; i++) {
    const v = t.col(Math.round(p[0] + d[0] * i), Math.round(p[2] + d[2] * i)),
      y = p[1] + d[1] * i;
    if (!v || y < v.f - 0.5 || y > v.c + 0.5) break;
    n = i;
  }
  if (n < 2) return;
  len = n < len - 1 ? n - 0.6 : len;
  const cells = [],
    own = (t.solid ||= new Set()),
    q = r * 0.95,
    [lo, hi] = [0, 1, 2].map((i) => [Math.floor(Math.min(p[i], p[i] + d[i] * len) - q), Math.ceil(Math.max(p[i], p[i] + d[i] * len) + q)]).reduce(([a, b], [u, w]) => [[...a, u], [...b, w]], [[], []]);
  for (let x = lo[0]; x <= hi[0]; x++)
    for (let z = lo[2]; z <= hi[2]; z++) {
      const v = t.col(x, z);
      if (!v) continue;
      for (let y = Math.max(lo[1], v.f + 1); y <= Math.min(hi[1], v.c - 1); y++) {
        const [a, b, c] = [x - p[0], y - p[1], z - p[2]],
          h = a * d[0] + b * d[1] + c * d[2];
        if (h < 0 || h > len - r * 0.6 || Math.hypot(a - d[0] * h, b - d[1] * h, c - d[2] * h) > q) continue;
        const k = `${x},${y},${z}`;
        if (own.has(k)) continue;
        if (t.b.get(x, y, z) !== undefined) return;
        // dünne Spitzen halten niemanden auf
        if (r >= 0.6) cells.push([x, y, z]);
      }
    }
  for (const [x, y, z] of cells) (own.add(`${x},${y},${z}`), t.put(x, y, z, SOLIDS[tone]));
  t.crystals.push({ p, d, len, r, tone, s: t.crystals.length + 1, foot, cells });
}

/** Büschel kleiner Kristalle aus einem Punkt */
function tuft(t, s, n, r0, len, tone, up = 1) {
  const y = up > 0 ? s[2] : s[3];
  for (let k = 0; k < n; k++) grow(t, [s[0], y, s[1]], [s[0] + t.r(0.5, -0.5), y, s[1] + t.r(0.5, -0.5)], aim(k ? t.r(0.85, 0.2) : 0.08, t.r(TAU), up), len * (k ? t.r(0.75, 0.35) : 1), r0 * (k ? t.r(0.7, 0.35) : 0.8), tone);
}

/** Amethystdom: große Gruppen, die strahlenförmig aus einem Punkt wachsen, dunkel am Fuß und hell an der Spitze */
export function planClusters(t) {
  for (let i = 0, n = 11 + Math.floor(t.r(4)); i < n; i++) {
    const s = t.spot(0.88, 0.12);
    if (!s) continue;
    const up = i % 4 === 3 ? -1 : 1,
      y = up > 0 ? s[2] - 1 : s[3] + 1,
      foot = [s[0], up > 0 ? s[2] : s[3], s[1]],
      size = i % 3 === 0 ? 1 : t.r(0.7, 0.45),
      tone = i % 5 === 4 ? 'rose' : 'amethyst';
    grow(t, foot, [s[0], y, s[1]], aim(t.r(0.16), t.r(TAU), up), 21 * size, 2.7 * size, tone);
    for (let k = 0, m = 7 + Math.floor(t.r(4)); k < m; k++) {
      const a = (k / m) * TAU + t.r(0.5),
        lean = t.r(0.95, 0.3);
      grow(t, foot, [s[0] + Math.cos(a) * 1.6 * size, y, s[1] + Math.sin(a) * 1.6 * size], aim(lean, a, up), (17 - lean * 7) * size * t.r(1.1, 0.6), size * t.r(1.9, 0.9), tone);
    }
    t.lamp(s[0], y + up * 12 * size, s[1], tone === 'rose' ? [1, 0.62, 0.88] : [0.74, 0.55, 1], 26);
  }
  for (let i = 0; i < 34; i++) {
    const s = t.spot(0.96);
    if (s) tuft(t, s, 5, 0.7, 2.8, i % 6 === 5 ? 'rose' : 'amethyst', t.r() < 0.65 ? 1 : -1);
  }
}

/** Welche Kristalle hängen an einem Block? Verzeichnis "x,y,z" (Weltkoordinaten) -> Kristalle, einmal je Höhle */
export function crystalsAt(site, x, y, z) {
  if (!site.crystals?.length) return [];
  if (!site.crystalMap) {
    site.crystalMap = new Map();
    for (const c of site.crystals)
      for (const q of [c.foot, ...c.cells]) {
        const k = `${q[0] + site.x},${q[1] + site.y},${q[2] + site.z}`;
        if (site.crystalMap.has(k)) site.crystalMap.get(k).push(c);
        else site.crystalMap.set(k, [c]);
      }
  }
  return site.crystalMap.get(`${x},${y},${z}`) || [];
}

/** Netz aller Kristalle einer Höhle: { pos, nor, uv, col, idx } */
export function crystalMesh(list) {
  const o = { pos: [], nor: [], uv: [], col: [], idx: [] };
  const face = (pts, uvs, cols) => {
    const [a, b, c] = pts,
      u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      l = Math.hypot(...q) || 1,
      n = o.pos.length / 3,
      // jede Fläche fängt das Licht anders: klare Kanten auch im weichen Höhlenlicht
      g = 0.86 + 0.34 * ((q[0] * 0.55 + q[1] * 0.6 + q[2] * 0.58) / l);
    pts.forEach((p, i) => (o.pos.push(...p), o.nor.push(q[0] / l, q[1] / l, q[2] / l), o.uv.push(...uvs[i]), o.col.push(...cols[i].map((v) => Math.min(1.25, v * g)), 1)));
    for (let i = 1; i < pts.length - 1; i++) o.idx.push(n, n + i, n + i + 1);
  };
  for (const c of list) {
    const R = (n) => hash3(n, c.s, 17, 0x51a3),
      T = TONES[c.tone],
      d = c.d;
    // zwei Achsen quer zur Richtung
    let e = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
    const l = Math.hypot(...f);
    f = f.map((v) => v / l);
    e = [f[1] * d[2] - f[2] * d[1], f[2] * d[0] - f[0] * d[2], f[0] * d[1] - f[1] * d[0]];
    const turn = R(1) * TAU,
      squash = 0.68 + R(2) * 0.32,
      ang = [0, 1, 2, 3, 4, 5].map((i) => ((i + (R(i + 10) - 0.5) * 0.5) / 6) * TAU);
    const at = (h, q, w) => {
      const x = Math.cos(w) * q,
        y = Math.sin(w) * q * squash,
        [X, Y] = [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
      return [0, 1, 2].map((i) => c.p[i] + d[i] * h + e[i] * X + f[i] * Y);
    };
    const tint = 0.9 + R(3) * 0.16,
      shade = (h) => {
        const v = h * 2,
          [p, q, w] = v < 1 ? [T[0], T[1], v] : [T[1], T[2], v - 1];
        return [0, 1, 2].map((i) => (p[i] + (q[i] - p[i]) * w) * tint);
      };
    const cap = Math.min(c.len * 0.35, c.r * (1.2 + R(4) * 0.9)),
      body = c.len - cap,
      off = [R(5) * TAU, c.r * 0.34 * R(6)];
    const apex = at(c.len, off[1], off[0]);
    // unterschiedlich hohe Kanten an der Spitze: keine sieht aus wie die andere
    const top = ang.map((_, i) => body + (R(i + 30) - 0.35) * c.r * 0.7);
    const v0 = R(7) * 5,
      vs = 1 / (c.r * 1.7);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6,
        rings = Math.max(1, Math.round(body / 6));
      for (let k = 0; k < rings; k++) {
        const h = (m, w) => (m === rings ? top[w] : (body * m) / rings - (m ? 0 : 1)),
          q = (m) => c.r * (0.94 + 0.06 * (m / rings));
        const [a0, a1, b0, b1] = [h(k, i), h(k + 1, i), h(k, j), h(k + 1, j)];
        face([at(a0, q(k), ang[i]), at(b0, q(k), ang[j]), at(b1, q(k + 1), ang[j]), at(a1, q(k + 1), ang[i])], [[0, v0 + a0 * vs], [1, v0 + b0 * vs], [1, v0 + b1 * vs], [0, v0 + a1 * vs]], [k / rings, k / rings, (k + 1) / rings, (k + 1) / rings].map((x) => shade(x * 0.86)));
      }
      face([at(top[i], c.r, ang[i]), at(top[j], c.r, ang[j]), apex], [[0, 0.1], [1, 0.1], [0.5, 0.6]], [shade(0.88), shade(0.88), shade(1)]);
    }
  }
  return o;
}
