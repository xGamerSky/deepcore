/**
 * Aus einem gemalten Bild einen plastischen Körper schneiden (Gegenstände in der Hand).
 *
 * Der Umriss wird als Linie zwischen den Pixeln verfolgt (Marching Squares) und ist echte Geometrie: glatte Kanten
 * statt einzeln aus- oder eingeschalteter Pixel. Rundum entsteht eine Seitenfläche, zur Mitte wölbt sich der Körper.
 * Reine Rechnung ohne Browser, damit es sich testen lässt.
 */

/**
 * Maske eines Bildes vorbereiten.
 * peel: so viele Pixel schwarze Comic-Kontur höchstens vom Rand abschälen (0 = keine)
 * @returns {{field:Float32Array, dist:Float32Array, rgb:Uint8ClampedArray, P:number, top:number, bottom:number}}
 */
export function prepare(data, P, { peel = 0 } = {}) {
  const n = P * P,
    solid = new Uint8Array(n);
  for (let i = 0; i < n; i++) solid[i] = data[i * 4 + 3] > 110 ? 1 : 0;
  const near = (a, i, v) => {
    const x = i % P,
      y = (i / P) | 0;
    return (x > 0 ? a[i - 1] : 0) === v || (x < P - 1 ? a[i + 1] : 0) === v || (y > 0 ? a[i - P] : 0) === v || (y < P - 1 ? a[i + P] : 0) === v;
  };
  for (let k = 0; k < peel; k++) {
    const off = [];
    for (let i = 0; i < n; i++) if (solid[i] && Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) < 62 && near(solid, i, 0)) off.push(i);
    if (!off.length) break;
    for (const i of off) solid[i] = 0;
  }
  // Verlauf über den Rand: weiche Deckkraft des Bildes, leicht geglättet; der Umriss liegt bei 0,5
  let field = new Float32Array(n);
  for (let i = 0; i < n; i++) field[i] = solid[i] ? Math.max(0.6, data[i * 4 + 3] / 255) : peel ? 0 : Math.min(0.45, data[i * 4 + 3] / 255);
  for (let k = 0; k < (peel ? 3 : 1); k++) field = blur(field, P);

  // Abstand zum Umriss nach innen (Chamfer), danach geglättet: sonst entstehen Rillen in der Wölbung
  let dist = new Float32Array(n);
  for (let i = 0; i < n; i++) dist[i] = field[i] > 0.5 ? 1e6 : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= P || y >= P ? 0 : dist[y * P + x]);
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) if (at(x, y)) dist[y * P + x] = Math.min(at(x, y), at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4);
  for (let y = P - 1; y >= 0; y--) for (let x = P - 1; x >= 0; x--) if (at(x, y)) dist[y * P + x] = Math.min(at(x, y), at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);

  // Farbe: vom sicheren Inneren aus nach außen fortsetzen, damit am Rand kein Saum entsteht
  const rgb = new Uint8ClampedArray(n * 4),
    known = new Uint8Array(n);
  let front = [];
  for (let i = 0; i < n; i++) {
    // dünne Teile (Bogensehne) haben kein Inneres: dort zählt die volle Deckkraft
    if (dist[i] >= 2 || (dist[i] > 0 && data[i * 4 + 3] > 245 && !peel)) known[i] = 1;
    rgb[i * 4 + 3] = 255;
  }
  for (let i = 0; i < n; i++)
    if (known[i]) {
      for (let c = 0; c < 3; c++) rgb[i * 4 + c] = data[i * 4 + c];
      if (near(known, i, 0)) front.push(i);
    }
  while (front.length) {
    const next = new Map();
    for (const i of front) {
      const x = i % P,
        y = (i / P) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const a = x + dx,
          b = y + dy,
          j = b * P + a;
        if (a < 0 || b < 0 || a >= P || b >= P || known[j]) continue;
        const s = next.get(j) || [0, 0, 0, 0];
        for (let c = 0; c < 3; c++) s[c] += rgb[i * 4 + c];
        s[3]++;
        next.set(j, s);
      }
    }
    front = [...next.keys()];
    for (const [j, s] of next) {
      known[j] = 1;
      for (let c = 0; c < 3; c++) rgb[j * 4 + c] = s[c] / s[3];
    }
  }
  for (let k = 0; k < 2; k++) dist = blur(dist, P);
  let top = P,
    bottom = 0;
  for (let i = 0; i < n; i++)
    if (field[i] > 0.5) {
      top = Math.min(top, (i / P) | 0);
      bottom = Math.max(bottom, ((i / P) | 0) + 1);
    }
  return { field, dist, rgb, P, top, bottom };
}

/** kleine Weichzeichnung (1-2-1 in beide Richtungen) */
function blur(a, P) {
  const t = new Float32Array(a.length),
    o = new Float32Array(a.length);
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) t[y * P + x] = (a[y * P + Math.max(0, x - 1)] + 2 * a[y * P + x] + a[y * P + Math.min(P - 1, x + 1)]) / 4;
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) o[y * P + x] = (t[Math.max(0, y - 1) * P + x] + 2 * t[y * P + x] + t[Math.min(P - 1, y + 1) * P + x]) / 4;
  return o;
}

/**
 * Körper schneiden. height/thick in Metern (thick = halbe Dicke in der Mitte), round = Pixel bis zur vollen Dicke,
 * step = Pixel je Gitterfeld (1 für sehr dünne Motive), edge = Dicke am Umriss als Anteil (klein = scharfe Klinge).
 */
export function carve(s, { height, thick, round, step = 2, edge = 0.42 }) {
  const { P, field, dist } = s,
    k = height / (s.bottom - s.top),
    rim = thick * edge, // halbe Dicke am Umriss: ergibt die Seitenfläche
    pos = [],
    uv = [],
    idx = [],
    ids = new Map();
  const f = (x, y) => (x < 0 || y < 0 || x >= P || y >= P ? 0 : field[y * P + x]);
  // Seitenfläche: Farbe etwas außerhalb des Umrisses holen, dort ist sie gemittelt (sonst entstehen Streifen)
  const outward = (x, y) => {
    const a = Math.round(x),
      b = Math.round(y),
      gx = f(a + 2, b) - f(a - 2, b),
      gy = f(a, b + 2) - f(a, b - 2),
      l = Math.hypot(gx, gy) || 1;
    return [x - (gx / l) * 5, y - (gy / l) * 5];
  };
  const vert = (key, x, y, side, z) => {
    key += side;
    let v = ids.get(key);
    if (v !== undefined) return v;
    v = pos.length / 3;
    pos.push((x + 0.5 - P / 2) * k, (s.bottom - y - 0.5) * k, side[0] === '+' ? z : -z);
    const [tx, ty] = side.length > 1 ? outward(x, y) : [x, y];
    uv.push((tx + 0.5) / P, 1 - (ty + 0.5) / P);
    ids.set(key, v);
    return v;
  };
  const deep = (x, y) => {
    const t = Math.min(1, (dist[y * P + x] || 0) / round);
    return rim + (thick - rim) * Math.sqrt(1 - (1 - t) * (1 - t));
  };
  for (let y = -step; y < P; y += step)
    for (let x = -step; x < P; x += step) {
      const c = [[x, y], [x + step, y], [x + step, y + step], [x, y + step]],
        v = c.map(([a, b]) => f(a, b));
      if (!v.some((q) => q > 0.5)) continue;
      const poly = [],
        cuts = [];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4,
          [ax, ay] = c[i],
          [bx, by] = c[j];
        if (v[i] > 0.5) poly.push([`${ax},${ay}`, ax, ay, deep(ax, ay)]);
        if (v[i] > 0.5 !== v[j] > 0.5) {
          const t = (0.5 - v[i]) / (v[j] - v[i]);
          const p = [i === 0 || i === 1 ? `${ax},${ay}:${i}` : `${bx},${by}:${i - 2}`, ax + (bx - ax) * t, ay + (by - ay) * t, rim];
          poly.push(p);
          cuts.push([p, v[i] > 0.5]);
        }
      }
      for (const side of ['+', '-']) {
        const q = poly.map((p) => vert(p[0], p[1], p[2], side, p[3]));
        for (let i = 1; i < q.length - 1; i++) side === '+' ? idx.push(q[0], q[i], q[i + 1]) : idx.push(q[0], q[i + 1], q[i]);
      }
      // Seitenfläche zwischen Austritt und Wiedereintritt des Umrisses
      cuts.forEach(([p, leaves], i) => {
        if (!leaves) return;
        const q = cuts[(i + 1) % cuts.length][0];
        const [pf, pb, qf, qb] = [[p, '+w'], [p, '-w'], [q, '+w'], [q, '-w']].map(([a, side]) => vert(a[0], a[1], a[2], side, a[3]));
        idx.push(qf, pf, pb, qf, pb, qb);
      });
    }
  return { pos, uv, idx };
}
