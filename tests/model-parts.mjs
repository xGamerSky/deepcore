/** Sucht in Tiermodellen nach Teilen, die nirgends anliegen (Abstand zwischen den Klötzen, Teile: siehe AnimalPaint.js) */
import { addBox } from '../src/world/AnimalPaint.js';

const anyUv = { get: () => [0, 0, 1, 1] };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Eckpunkte eines Teils im Modell */
function points(p, mirror, dx = 0, dz = 0) {
  const out = { pos: [], nor: [], uv: [], ind: [] };
  addBox(out, p, anyUv, [0, 0, 0], mirror);
  const seen = new Map();
  for (let i = 0; i < out.pos.length; i += 3) {
    const q = [out.pos[i] + dx, out.pos[i + 1], out.pos[i + 2] + dz];
    seen.set(q.map((v) => v.toFixed(4)).join(), q);
  }
  return [...seen.values()];
}

/** Abstand zweier konvexer Punktmengen (Frank-Wolfe mit Rückschritten); 0 = sie berühren sich */
export function gap(A, B) {
  const far = (P, d) => P.reduce((a, p) => (dot(p, d) < dot(a, d) ? p : a));
  let v = [0, 1, 2].map((i) => A[0][i] - B[0][i]);
  const W = [{ s: v, w: 1 }];
  for (let n = 0; n < 400; n++) {
    const l = Math.hypot(...v);
    if (l < 0.004) return 0;
    const a = far(A, v),
      b = far(B, v.map((q) => -q)),
      s = [0, 1, 2].map((i) => a[i] - b[i]);
    if (dot(v, v) - dot(v, s) < 1e-6) return l;
    const away = W.reduce((x, y) => (dot(y.s, v) > dot(x.s, v) ? y : x));
    const D = [0, 1, 2].map((i) => s[i] - away.s[i]); // Gewicht vom schlechtesten auf den besten Punkt schieben
    const t = Math.min(away.w, Math.max(0, -dot(v, D) / (dot(D, D) || 1)));
    if (t <= 0) return l;
    v = v.map((q, i) => q + D[i] * t);
    away.w -= t;
    if (away.w < 1e-9) W.splice(W.indexOf(away), 1);
    const same = W.find((q) => Math.hypot(q.s[0] - s[0], q.s[1] - s[1], q.s[2] - s[2]) < 1e-7);
    if (same) same.w += t;
    else W.push({ s, w: t });
  }
  return Math.hypot(...v);
}

/** Alle Teile eines Modells an ihrem Platz: [Name, Punkte] */
function placed(m) {
  const L = [];
  const add = (name, parts, mirror, dx, dz) => (parts || []).forEach((p, i) => L.push([name + ' ' + i + ' ' + p[6], points(p, mirror, dx, dz)]));
  add('Körper', m.body);
  // der Kopf wird im Spiel um seinen Drehpunkt vergrößert
  const n = L.length,
    k = m.headScale || 1;
  add('Kopf', m.head?.parts);
  add('Horn', m.horns);
  for (const e of L.slice(n)) e[1] = e[1].map((q) => q.map((v, i) => m.head.at[i] + (v - m.head.at[i]) * k));
  add('Schwanz', m.tail?.parts);
  for (const side of m.wing ? [false, true] : []) {
    add('Flügel', m.wing.parts, side);
    add('Flügelspitze', m.wing.tip?.parts, side);
  }
  (m.legs || []).forEach((l, k) => l.at.forEach(([x, z]) => add('Bein ' + k, [...l.up, ...(l.low || [])], false, x, z)));
  return L;
}

/** Teile, die nicht (auch nicht über andere) am größten Körperteil hängen: [Name, Lücke] */
export function looseParts(m, max = 0.012) {
  const L = placed(m),
    on = new Set([0]),
    todo = [0];
  const best = L.map(() => Infinity);
  while (todo.length) {
    const i = todo.pop();
    L.forEach(([, P], j) => {
      if (on.has(j)) return;
      const g = gap(L[i][1], P);
      best[j] = Math.min(best[j], g);
      if (g <= max) on.add(j), todo.push(j);
    });
  }
  return L.map(([n], j) => [n, +best[j].toFixed(3)]).filter((_, j) => !on.has(j));
}
