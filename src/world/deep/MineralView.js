/** Mineralien sichtbar machen: gemaltes Muster, Netz für die Vitrine und Bild für die Sammlung. Zahlen kommen aus Minerals.js. */
import { Mesh, VertexData, StandardMaterial, DynamicTexture, Texture, Color3 } from '../../core/babylon.js';
import { hash3 } from '../Noise.js';
import { mineralOf, mineralMesh } from './Minerals.js';

const N = 128;

/** Muster eines Minerals auf eine Fläche malen (128 × 128, in beide Richtungen fortsetzbar genug für kleine Flächen) */
export function paintMineral(ctx, m) {
  const r = (n) => hash3(n, 3, 7, m.s ^ 0x9d1),
    T = Math.PI * 2;
  const g = ctx.createLinearGradient(0, N, 0, 0);
  const zones = m.pattern === 'zones';
  g.addColorStop(0, zones ? m.b : m.a);
  g.addColorStop(zones ? 0.45 + r(1) * 0.2 : 0.7, m.a);
  g.addColorStop(1, m.c);
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, N, N);
  // Schlieren im Stein
  for (let i = 0; i < 26; i++) {
    ctx.globalAlpha = 0.05 + r(i + 20) * 0.09;
    ctx.fillStyle = i % 2 ? '#ffffff' : '#10101c';
    ctx.beginPath();
    ctx.ellipse(r(i + 50) * N, r(i + 80) * N, 4 + r(i + 110) * 26, 2 + r(i + 140) * 9, r(i + 170) * T, 0, T);
    ctx.fill();
  }
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = ctx.strokeStyle = m.b;
  ctx.lineCap = 'round';
  const s = m.scale;
  switch (m.pattern) {
    case 'bands':
      for (let y = -20; y < N + 20; y += 9 + 14 * s) {
        ctx.lineWidth = 2 + r(y + 300) * 7;
        ctx.globalAlpha = 0.55 + r(y + 301) * 0.4;
        ctx.beginPath();
        for (let x = -4; x <= N + 4; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.05 * (1 + s) + r(2) * 9) * 7 * s);
        ctx.stroke();
      }
      break;
    case 'spots':
      for (let i = 0; i < 40 / s; i++) {
        ctx.beginPath();
        ctx.ellipse(r(i + 200) * N, r(i + 260) * N, (1.5 + r(i + 320) * 6) * s, (1.5 + r(i + 380) * 5) * s, r(i) * T, 0, T);
        ctx.fill();
      }
      break;
    case 'veins':
    case 'net':
      for (let i = 0; i < (m.pattern === 'net' ? 15 : 8); i++) {
        let x = r(i + 200) * N,
          y = r(i + 230) * N,
          a = r(i + 260) * T;
        ctx.lineWidth = (m.pattern === 'net' ? 1.2 : 1.6) + r(i + 290) * 2.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 14; k++) {
          a += (r(i * 20 + k + 400) - 0.5) * (m.pattern === 'net' ? 2.2 : 1.1);
          x += Math.cos(a) * 9;
          y += Math.sin(a) * 9;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    case 'star':
      for (let q = 0; q < 3; q++) {
        const cx = r(q + 200) * N,
          cy = r(q + 210) * N,
          n = 8 + Math.floor(r(q + 220) * 10);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * T + r(q),
            l = (16 + r(q * 40 + i + 230) * 26) * s;
          ctx.lineWidth = 1.5 + r(i) * 1.6;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l);
          ctx.stroke();
        }
      }
      break;
    case 'swirl':
      for (let i = 0; i < 9; i++) {
        ctx.lineWidth = 2 + r(i + 200) * 6;
        ctx.globalAlpha = 0.35 + r(i + 210) * 0.5;
        ctx.beginPath();
        const y = (i / 9) * N * 1.3 - 16,
          k = 12 + r(i + 220) * 22;
        ctx.moveTo(-6, y);
        ctx.bezierCurveTo(N * 0.3, y - k * 2, N * 0.6, y + k * 2.4, N + 6, y + k * 0.4);
        ctx.stroke();
      }
      break;
    case 'moss':
      for (let i = 0; i < 15; i++) {
        // kleine Farne, die im Stein verästeln
        const x = r(i + 200) * N,
          y = r(i + 230) * N,
          a = r(i + 260) * T;
        for (let k = 0; k < 7; k++) {
          const l = (10 - k) * s,
            px = x + Math.cos(a) * k * 4 * s,
            py = y + Math.sin(a) * k * 4 * s;
          for (const w of [-0.9, 0, 0.9]) {
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + Math.cos(a + w) * l * 0.8, py + Math.sin(a + w) * l * 0.8);
            ctx.stroke();
          }
        }
      }
      break;
    case 'rings':
      for (let q = 0; q < 3; q++)
        for (let k = 1; k < 7; k++) {
          ctx.lineWidth = 1.5 + r(k + q * 9 + 200) * 3;
          ctx.globalAlpha = 0.85 - k * 0.07;
          ctx.beginPath();
          ctx.ellipse(r(q + 240) * N, r(q + 250) * N, k * 6.5 * s, k * 5 * s, r(q) * 3, 0, T);
          ctx.stroke();
        }
      break;
    case 'frost':
      for (let i = 0; i < 260; i++) {
        const y = r(i + 700) ** 1.6 * N;
        ctx.globalAlpha = 0.35 + r(i + 1000) * 0.6;
        ctx.fillRect(r(i + 1300) * N, y, 1 + r(i) * 3.4, 1 + r(i + 5) * 3.4);
      }
      break;
  }
  // Glanzpunkte
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 18; i++) {
    ctx.globalAlpha = 0.25 + r(i + 900) * 0.5;
    ctx.fillRect(r(i + 930) * N, r(i + 960) * N, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
}

const sheets = new Map();
function sheet(m) {
  let c = sheets.get(m.s);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = N;
    paintMineral(c.getContext('2d'), m);
    if (sheets.size > 60) sheets.clear();
    sheets.set(m.s, c);
  }
  return c;
}

/** Mineral als Netz; liefert { root, dispose } */
export function mineralNode(scene, seed) {
  const m = mineralOf(seed),
    { crystal, stone } = mineralMesh(m);
  const make = (name, o, tex, glow) => {
    const mesh = new Mesh(name, scene),
      d = new VertexData();
    d.positions = o.pos;
    d.indices = o.idx;
    d.uvs = o.uv;
    d.normals = [];
    VertexData.ComputeNormals(o.pos, o.idx, d.normals);
    d.applyToMesh(mesh);
    const mat = new StandardMaterial(name, scene);
    if (tex) {
      const t = new DynamicTexture(name, N, scene, true);
      t.getContext().drawImage(sheet(m), 0, 0);
      t.update();
      t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
      mat.diffuseTexture = t;
      mat.emissiveTexture = t;
      // etwas Eigenlicht, damit man das Muster auch im dunklen Zimmer erkennt
      mat.emissiveColor = Color3.White().scale(0.16 + glow);
      mat.specularColor = new Color3(0.75, 0.75, 0.8);
      mat.specularPower = 48;
    } else {
      mat.diffuseColor = Color3.FromHexString(m.rock);
      mat.emissiveColor = mat.diffuseColor.scale(0.1);
      mat.specularColor = Color3.Black();
    }
    mat.backFaceCulling = false;
    mat.twoSidedLighting = true;
    mesh.material = mat;
    mesh.isPickable = false;
    return mesh;
  };
  const a = make('mineral', crystal, true, m.glow * 0.8),
    b = make('mineralFels', stone, false, 0);
  b.parent = a;
  return {
    root: a,
    dispose() {
      for (const x of [b, a]) {
        x.material.diffuseTexture?.dispose();
        x.material.dispose();
        x.dispose();
      }
    },
  };
}

const icons = new Map();
export const hasMineralIcon = (seed) => icons.has(seed);
/** Bild eines Minerals (Data-URL, 132 Pixel): dasselbe Netz, von Hand gezeichnet */
export function mineralIcon(seed) {
  let url = icons.get(seed);
  if (url) return url;
  const m = mineralOf(seed),
    { crystal, stone } = mineralMesh(m),
    S = 132,
    c = document.createElement('canvas'),
    ctx = c.getContext('2d');
  c.width = c.height = S;
  const yaw = m.form === 'geode' ? Math.PI + 0.35 : 0.5,
    pitch = 0.36,
    [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const turn = (p, i) => {
    const x = p[i] * cy + p[i + 2] * sy,
      z = -p[i] * sy + p[i + 2] * cy,
      y = p[i + 1];
    return [x, y * cp + z * sp, z * cp - y * sp];
  };
  const tris = [];
  let [x0, x1, y0, y1] = [9, -9, 9, -9];
  for (const [o, gem] of [[crystal, true], [stone, false]]) {
    const pts = [];
    for (let i = 0; i < o.pos.length; i += 3) {
      const q = turn(o.pos, i);
      pts.push(q);
      x0 = Math.min(x0, q[0]);
      x1 = Math.max(x1, q[0]);
      y0 = Math.min(y0, q[1]);
      y1 = Math.max(y1, q[1]);
    }
    for (let i = 0; i < o.idx.length; i += 3) {
      const id = [o.idx[i], o.idx[i + 1], o.idx[i + 2]],
        [a, b, d] = id.map((k) => pts[k]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...n);
      if (l < 1e-9) continue;
      if (n[2] > 0) n = n.map((k) => -k);
      tris.push({ z: a[2] + b[2] + d[2], p: [a, b, d], uv: id.map((k) => [o.uv[k * 2], o.uv[k * 2 + 1]]), gem, li: (n[0] * -0.45 + n[1] * 0.75 + n[2] * -0.5) / l });
    }
  }
  const k = (S - 14) / Math.max(x1 - x0, y1 - y0),
    ox = S / 2 - ((x0 + x1) / 2) * k,
    oy = S / 2 + ((y0 + y1) / 2) * k;
  if (m.glow) {
    const g = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
    g.addColorStop(0, m.c + 'aa');
    g.addColorStop(1, m.a + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }
  const tex = ctx.createPattern(sheet(m), 'repeat');
  tris.sort((a, b) => b.z - a.z);
  for (const t of tris) {
    const [a, b, d] = t.p.map((q) => [ox + q[0] * k, oy - q[1] * k]);
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...d);
    ctx.closePath();
    if (t.gem) {
      // Musterfläche auf das Dreieck legen
      const [p, q, r] = t.uv.map(([u, v]) => [u * N, (1 - v) * N]),
        det = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
      if (Math.abs(det) > 1e-3) {
        const A = ((b[0] - a[0]) * (r[1] - p[1]) - (d[0] - a[0]) * (q[1] - p[1])) / det,
          C = ((d[0] - a[0]) * (q[0] - p[0]) - (b[0] - a[0]) * (r[0] - p[0])) / det,
          B = ((b[1] - a[1]) * (r[1] - p[1]) - (d[1] - a[1]) * (q[1] - p[1])) / det,
          D = ((d[1] - a[1]) * (q[0] - p[0]) - (b[1] - a[1]) * (r[0] - p[0])) / det;
        tex.setTransform(new DOMMatrix([A, B, C, D, a[0] - A * p[0] - C * p[1], a[1] - B * p[0] - D * p[1]]));
        ctx.fillStyle = tex;
      } else ctx.fillStyle = m.a;
    } else ctx.fillStyle = m.rock;
    ctx.fill();
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.stroke();
    const s = t.li;
    ctx.fillStyle = s > 0.35 ? `rgba(255,255,255,${((s - 0.35) * 0.75).toFixed(3)})` : `rgba(12,10,32,${((0.35 - s) * 0.62).toFixed(3)})`;
    ctx.fill();
  }
  url = c.toDataURL();
  if (icons.size > 700) icons.clear();
  icons.set(seed, url);
  return url;
}
