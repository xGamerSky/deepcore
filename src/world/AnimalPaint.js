/**
 * Tiermodelle im handgemalten Stil (Entwurf C): Jede Tierart bekommt ein kleines gemaltes Texturblatt
 * (Pinselstriche, Fell, Wolle, Federn, Schuppen, Gesicht) und je bewegliches Körperteil genau ein Netz
 * aus abgeschrägten, verjüngten Klötzen. Weniger Einzelteile als früher, deshalb auch schneller.
 *
 * Teil: [Breite, Höhe, Tiefe, x, y, z, Farbe, Optionen]   (Kopf zeigt nach -z, y = Mitte)
 * Optionen:
 *   top/bot: [sx, sz]  Verjüngung oben/unten     front/back: [sx, sy]  Verjüngung vorne/hinten
 *   sec, la            Form aus geraden Stücken entlang einer Achse (siehe addBox)
 *   r: [rx, ry, rz]    Drehung um die Mitte      b: Kantenradius
 *   c2, at, ax         zweite Farbe ab Anteil `at` (ax 'y' nach unten, 'z' nach hinten), Übergang ausgefranst
 *   kind               fur | wool | feather | scale | skin | horn | flat | rock | crystal | metal
 *   pat, pc            Muster: dots | stripes | patches | rings und seine Farbe
 *   inner              helle Ohr-Innenseite      eyes, iris, sclera, brow   gemalte Augen
 *   mouth, toes, split Maul, Zehen, Huf-Spalt    glow  leuchtet
 */
import { Mesh, VertexData, StandardMaterial, DynamicTexture, Texture, Color3 } from '../core/babylon.js';
import { treeRng } from './Trees.js';
import { seedFrom } from './Noise.js';

// --- Farben ------------------------------------------------------------------
const rgbCache = new Map();
function rgb(hex) {
  let c = rgbCache.get(hex);
  if (!c) {
    const h = hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex;
    c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    rgbCache.set(hex, c);
  }
  return c;
}
/** f > 1 heller (warm), f < 1 dunkler (warmes Dunkelbraun) – wie mit gemischter Farbe gemalt */
export function shade(hex, f, a = 1) {
  const c = rgb(hex);
  const to = f > 1 ? [255, 236, 190] : c[2] > c[0] ? [20, 24, 60] : [64, 18, 8];
  const k = Math.min(1, Math.abs(f - 1));
  const m = c.map((v, i) => Math.round(v + (to[i] - v) * k));
  return `rgba(${m[0]},${m[1]},${m[2]},${a})`;
}

// --- Malen -------------------------------------------------------------------
/** Pinselstrich: spitz zulaufendes Blatt von (x, y) in Richtung ang */
export function stroke(ctx, x, y, ang, len, w, bend) {
  const dx = Math.cos(ang),
    dy = Math.sin(ang);
  const mx = x + dx * len * 0.45 - dy * bend,
    my = y + dy * len * 0.45 + dx * bend;
  ctx.beginPath();
  ctx.moveTo(x - dy * w * 0.35, y + dx * w * 0.35);
  ctx.quadraticCurveTo(mx - dy * w * 0.75, my + dx * w * 0.75, x + dx * len, y + dy * len);
  ctx.quadraticCurveTo(mx + dy * w * 0.75, my - dx * w * 0.75, x + dy * w * 0.35, y - dx * w * 0.35);
  ctx.closePath();
  ctx.fill();
}

/** Farbe an einer Stelle der Fläche (u, v von 0 bis 1) – berücksichtigt die zweite Farbe */
function colorAt(o, c, face, u, v) {
  if (!o.c2) return c;
  const at = o.at ?? 0.6;
  if (o.ax === 'z') {
    const t = face === 'front' ? 0 : face === 'back' ? 1 : face === 'side' ? u : v;
    return t > at ? o.c2 : c;
  }
  const t = face === 'top' ? 0 : face === 'bottom' ? 1 : v;
  return t > at ? o.c2 : c;
}

/** Dachziegel-Muster für Wolle, Federn und Schuppen */
function shingles(ctx, W, H, size, col, R, kind) {
  const sx = size,
    sy = size * (kind === 'wool' ? 0.72 : kind === 'feather' ? 0.85 : 0.7);
  const rows = Math.ceil(H / sy) + 1,
    cols = Math.ceil(W / sx) + 2;
  for (let r = rows; r >= -1; r--)
    for (let i = -1; i < cols; i++) {
      const j = kind === 'wool' ? 0.3 : 0.08;
      const x = (i + (r & 1 ? 0.5 : 0) + (R() - 0.5) * j) * sx,
        y = (r + (R() - 0.5) * j) * sy;
      const c = col(Math.min(1, Math.max(0, x / W)), Math.min(1, Math.max(0, y / H)));
      const rx = sx * (kind === 'wool' ? 0.68 : 0.56),
        ry = size * (kind === 'feather' ? 1.05 : 0.8);
      const path = (g) => {
        ctx.beginPath();
        ctx.moveTo(x - rx * g, y - ry * 0.4);
        if (kind === 'feather') {
          ctx.quadraticCurveTo(x - rx * g, y + ry * 0.55 * g, x, y + ry * g);
          ctx.quadraticCurveTo(x + rx * g, y + ry * 0.55 * g, x + rx * g, y - ry * 0.4);
        } else ctx.bezierCurveTo(x - rx * g, y + ry * 1.05 * g, x + rx * g, y + ry * 1.05 * g, x + rx * g, y - ry * 0.4);
        ctx.closePath();
      };
      ctx.fillStyle = shade(c, kind === 'wool' ? 0.86 : 0.74);
      path(1.07);
      ctx.fill();
      ctx.fillStyle = shade(c, 0.95 + R() * 0.13);
      path(0.94);
      ctx.fill();
      ctx.fillStyle = shade(c, 1.2, 0.55);
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.15, y + ry * 0.05, rx * 0.5, ry * 0.22, 0, 0, 7);
      ctx.fill();
    }
}

function pattern(ctx, W, H, o, face, ppm, R, tall) {
  const pc = o.pc || '#2a2420';
  if (o.pat === 'dots') {
    if (face === 'bottom' || face === 'front') return;
    const n = Math.max(2, Math.round(((W * H) / (ppm * ppm)) * 26));
    ctx.fillStyle = shade(pc, 1);
    for (let i = 0; i < n; i++) {
      const s = ppm * (0.035 + R() * 0.03);
      const x = R() * (W - s),
        y = R() * (face === 'side' ? H * 0.55 : H - s);
      ctx.beginPath();
      ctx.roundRect(x, y, s * 1.2, s, s * 0.3);
      ctx.fill();
    }
  } else if (o.pat === 'stripes') {
    // Streifen quer zur Längsachse, unten spitz auslaufend; an Beinen und Hals liegend
    const step = ppm * (o.ps || 0.15);
    const flat = tall || face === 'front' || face === 'back' || face === 'top';
    const L = flat ? H : W,
      B = flat ? W : H;
    ctx.save();
    if (flat) ctx.transform(0, 1, 1, 0, 0, 0);
    for (let p = step * 0.3; p < L; p += step * (0.85 + R() * 0.3)) {
      const w = step * (0.4 + R() * 0.16),
        end = flat ? B * 1.05 : B * (0.8 + R() * 0.2),
        b = step * (R() - 0.5) * 0.9;
      ctx.fillStyle = shade(pc, 0.95 + R() * 0.12);
      ctx.beginPath();
      ctx.moveTo(p - w * 0.5, -2);
      ctx.quadraticCurveTo(p - w * 0.55 + b, end * 0.5, p + b * 0.4, end);
      ctx.quadraticCurveTo(p + w * 0.65 + b, end * 0.5, p + w * 0.5, -2);
      ctx.fill();
    }
    ctx.restore();
  } else if (o.pat === 'patches') {
    // Giraffe: unregelmäßige Vielecke mit hellen Fugen
    const s = ppm * (o.ps || 0.26);
    for (let y = -s * 0.2, r = 0; y < H + s; y += s, r++)
      for (let x = (r & 1 ? -0.5 : 0) * s; x < W + s; x += s) {
        const cx = x + (R() - 0.5) * s * 0.15,
          cy = y + (R() - 0.5) * s * 0.15,
          n = 5 + ((R() * 3) | 0),
          a0 = R() * 6;
        ctx.fillStyle = shade(pc, 0.9 + R() * 0.2);
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * Math.PI * 2,
            rr = s * (0.4 + R() * 0.1);
          ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
      }
  } else if (o.pat === 'rings') {
    const step = Math.max(3, ppm * (o.ps || 0.06));
    for (let y = step * 0.5; y < H; y += step) {
      ctx.fillStyle = shade(pc, 0.9, 0.75);
      ctx.fillRect(-2, y, W + 4, step * 0.35);
    }
  }
}

function paintEyes(ctx, W, H, o, face, ppm) {
  const s = Math.max(4, (o.es || 0.075) * 1.25 * ppm);
  const ey = H * (o.ey ?? 0.36);
  const dark = o.iris || '#17100e';
  const white = o.sclera || '#f7f3ea';
  const lid = o.brow || '#1c1312';
  if (o.eyes === 'side2') {
    // seitliches Auge (Fische, Gans, Papagei, Krokodil)
    if (face !== 'side') return;
    const x = W * (o.eu ?? 0.45);
    ctx.fillStyle = shade(lid, 1, 0.45);
    ctx.fillRect(x - s * 0.7, ey - s * 0.7, s * 1.4, s * 1.4);
    ctx.fillStyle = white;
    ctx.fillRect(x - s * 0.55, ey - s * 0.55, s * 1.1, s * 1.1);
    ctx.fillStyle = dark;
    ctx.fillRect(x - s * 0.4, ey - s * 0.4, s * 0.8, s * 0.85);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - s * 0.3, ey - s * 0.34, s * 0.3, s * 0.3);
    return;
  }
  if (face === 'side') {
    // Auge läuft um die Kopfkante herum: von der Seite sieht man den schmalen äußeren Teil
    ctx.fillStyle = white;
    ctx.fillRect(-3, ey - s * 0.5, s * 0.22 + 3, s);
    ctx.fillStyle = dark;
    ctx.fillRect(s * 0.2, ey - s * 0.5, s * 0.34, s);
    ctx.fillStyle = lid;
    ctx.fillRect(-3, ey - s * 0.6, s * 0.56 + 3, s * 0.12);
    return;
  }
  for (const m of [-1, 1]) {
    ctx.save();
    ctx.translate(W / 2, 0);
    ctx.scale(m, 1);
    // lokal: +x = nach außen; von innen nach außen: dunkles Auge mit Lichtpunkt, dann Augenweiß
    const xo = W * (o.ex ?? 0.49);
    ctx.fillStyle = white;
    ctx.fillRect(xo - s * 1.15, ey - s * 0.5, s * 1.15 + 3, s);
    ctx.fillStyle = dark;
    ctx.fillRect(xo - s * 1.0, ey - s * 0.5, s * 0.7, s);
    ctx.fillStyle = '#fff';
    ctx.fillRect(xo - s * 0.66, ey - s * 0.4, s * 0.28, s * 0.3);
    ctx.fillStyle = lid;
    ctx.fillRect(xo - s * 1.15, ey - s * 0.6, s * 1.15 + 3, s * 0.12);
    ctx.restore();
  }
}

/** Weitere Malarten (Stoff, Leder, Helm … aus player/AvatarPaint.js): Name → (ctx, W, H, Fläche, ppm, Zufall, Teil) */
export const EXTRA_KINDS = new Map();

/** Eine Fläche bemalen; Ursprung ist die linke obere Ecke, W × H in Pixeln */
function paintFace(ctx, W, H, p, face, ppm, R) {
  const [w, h, d, , , , c, o = {}] = p;
  const kind = o.kind || 'fur';
  const extra = EXTRA_KINDS.get(kind);
  if (extra) return extra(ctx, W, H, face, ppm, R, p);
  const tall = h > Math.max(w, d) * 1.5;
  const PAD = 3;
  const col = (u, v) => colorAt(o, c, face, u, v);
  // Grund: oben heller, unten dunkler
  const under = face === 'bottom' ? 0.84 : 1;
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const v0 = i / steps;
    const f = (face === 'top' ? 1.08 : 1.07 - v0 * 0.1) * under;
    if (o.c2 && o.ax === 'z' && face !== 'front' && face !== 'back') {
      for (let k = 0; k < steps; k++) {
        ctx.fillStyle = shade(col((k + 0.5) / steps, v0 + 0.5 / steps), f);
        ctx.fillRect((k / steps) * W - (k ? 0 : PAD), v0 * H - (i ? 0 : PAD), W / steps + PAD + 1, H / steps + PAD + 1);
      }
    } else {
      ctx.fillStyle = shade(col(0.5, v0 + 0.5 / steps), f);
      ctx.fillRect(-PAD, v0 * H - (i ? 0 : PAD), W + PAD * 2, H / steps + PAD + 1);
    }
  }
  const area = (W * H) / (ppm * ppm);
  if (kind === 'fur' || kind === 'flat' || kind === 'skin') {
    // Farbfelder wie mit breitem Pinsel gesetzt
    const g = ppm * 0.085;
    for (let y = 0; y < H; y += g)
      for (let x = 0; x < W; x += g) {
        ctx.fillStyle = shade(col(Math.min(1, (x + g / 2) / W), Math.min(1, (y + g / 2) / H)), (0.93 + R() * 0.17) * under, 0.75);
        ctx.fillRect(x, y, g + 0.5, g + 0.5);
      }
  }
  if (kind === 'fur') {
    const L = ppm * (o.sl || Math.min(0.17, 0.055 + Math.cbrt(w * h * d) * 0.11)),
      bw = L * 0.24;
    const n = Math.min(260, Math.ceil(((W * H) / (L * bw)) * 0.8));
    const back = face === 'side' && !tall && d > h * 0.9;
    const base = face === 'top' ? Math.PI / 2 : back ? 0.42 : Math.PI / 2 + (face === 'side' ? -0.18 : 0);
    for (let i = 0; i < n; i++) {
      const u = R(),
        v = R();
      const x = u * W * 1.1 - W * 0.08,
        y = v * H * 1.1 - H * 0.1;
      const k = i / n;
      const f = k < 0.45 ? 0.74 + R() * 0.14 : 1.0 + R() * 0.24;
      ctx.fillStyle = shade(col(Math.max(0, Math.min(1, x / W)), Math.max(0, Math.min(1, y / H))), f * under, 0.55 + R() * 0.35);
      stroke(ctx, x, y, base + (R() - 0.5) * 0.5, L * (0.7 + R() * 0.6), bw * (0.6 + R() * 0.6), (R() - 0.5) * bw);
    }
    if (o.c2 && face !== 'top' && face !== 'bottom') {
      // ausgefranste Kante zwischen den beiden Farben
      const at = o.at ?? 0.6;
      const z = o.ax === 'z';
      if (!z || face === 'side') {
        const len = z ? H : W;
        for (let q = -bw; q < len + bw; q += bw * 0.55) {
          const f = 0.88 + R() * 0.24;
          ctx.fillStyle = shade(c, f);
          const e = L * (0.5 + R() * 0.7);
          if (z) stroke(ctx, at * W - e * 0.4, q, 0.1 + (R() - 0.5) * 0.3, e, bw, 0);
          else stroke(ctx, q, at * H - e * 0.4, Math.PI / 2 + (R() - 0.5) * 0.3, e, bw, 0);
        }
      }
    }
  } else if (kind === 'wool' || kind === 'feather' || kind === 'scale') {
    shingles(ctx, W, H, ppm * (o.sl || { wool: 0.15, feather: 0.1, scale: 0.09 }[kind]), col, R, kind);
  } else if (kind === 'skin') {
    for (let i = 0; i < Math.min(60, area * 40 + 5); i++) {
      ctx.fillStyle = shade(col(0.5, R()), 0.86 + R() * 0.26, 0.28);
      ctx.beginPath();
      ctx.ellipse(R() * W, R() * H, ppm * (0.04 + R() * 0.1), ppm * (0.03 + R() * 0.05), R() * 0.6 - 0.3, 0, 7);
      ctx.fill();
    }
    ctx.lineWidth = Math.max(1, ppm * 0.012);
    for (let i = 0; i < Math.min(26, area * (o.wr ?? 9)); i++) {
      const x = R() * W,
        y = R() * H,
        l = ppm * (0.1 + R() * 0.22);
      ctx.strokeStyle = shade(c, 0.72, 0.45);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + l * 0.5, y + l * 0.18, x + l, y);
      ctx.stroke();
    }
  } else if (kind === 'rock') {
    for (let i = 0; i < Math.min(70, area * 60 + 4); i++) {
      const s = ppm * (0.05 + R() * 0.09),
        x = R() * W,
        y = R() * H;
      ctx.fillStyle = shade(c, 0.78 + R() * 0.42, 0.7);
      ctx.beginPath();
      for (let k = 0; k < 5; k++) ctx.lineTo(x + Math.cos(k * 1.26) * s * (0.6 + R() * 0.6), y + Math.sin(k * 1.26) * s * (0.5 + R() * 0.5));
      ctx.fill();
    }
    if (o.c2) {
      // glühende Risse
      ctx.strokeStyle = shade(o.c2, 1.05);
      ctx.lineWidth = Math.max(1, ppm * 0.014);
      for (let i = 0; i < Math.min(5, 1 + area * 5); i++) {
        let x = R() * W,
          y = R() * H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 4; k++) ctx.lineTo((x += (R() - 0.3) * ppm * 0.12), (y += (R() - 0.4) * ppm * 0.1));
        ctx.stroke();
      }
    }
  } else if (kind === 'crystal') {
    for (let i = 0; i < 7; i++) {
      const x = R() * W;
      ctx.fillStyle = shade(c, R() < 0.5 ? 0.82 : 1.3, 0.5);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + W * 0.3, 0);
      ctx.lineTo(x + W * (R() - 0.3), H);
      ctx.fill();
    }
  } else if (kind === 'metal') {
    ctx.strokeStyle = shade(c, 0.7, 0.8);
    ctx.lineWidth = Math.max(1, ppm * 0.012);
    ctx.strokeRect(W * 0.08, H * 0.08, W * 0.84, H * 0.84);
    ctx.fillStyle = shade(c, 1.35, 0.4);
    ctx.fillRect(W * 0.12, H * 0.12, W * 0.3, H * 0.1);
  } else {
    for (let i = 0; i < Math.min(12, area * 120 + 3); i++) {
      ctx.fillStyle = shade(c, 0.86 + R() * 0.3, 0.35);
      stroke(ctx, R() * W, R() * H * 0.8, Math.PI / 2, H * 0.4, Math.max(1.5, W * 0.12), 0);
    }
  }
  if (o.pat) pattern(ctx, W, H, o, face, ppm, R, tall);

  // gemaltes Licht: helle Oberkante, dunkler Fuß
  const edge = Math.min(H * 0.22, ppm * 0.05);
  if (face !== 'top' && face !== 'bottom') {
    let g = ctx.createLinearGradient(0, 0, 0, edge);
    g.addColorStop(0, 'rgba(255,246,225,.3)');
    g.addColorStop(1, 'rgba(255,246,225,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-PAD, -PAD, W + PAD * 2, edge + PAD);
    g = ctx.createLinearGradient(0, H - edge * 2.2, 0, H);
    g.addColorStop(0, 'rgba(30,14,40,0)');
    g.addColorStop(1, 'rgba(60,24,40,.17)');
    ctx.fillStyle = g;
    ctx.fillRect(-PAD, H - edge * 2.2, W + PAD * 2, edge * 2.2 + PAD);
  }
  if (o.inner && face === 'front') {
    ctx.fillStyle = shade(o.inner, 0.85);
    ctx.beginPath();
    ctx.moveTo(W * 0.2, H * 0.98);
    ctx.lineTo(W * 0.24, H * 0.32);
    ctx.lineTo(W * 0.5, H * 0.14);
    ctx.lineTo(W * 0.76, H * 0.32);
    ctx.lineTo(W * 0.8, H * 0.98);
    ctx.fill();
    ctx.fillStyle = shade(o.inner, 1.12);
    for (let i = 0; i < 5; i++) stroke(ctx, W * (0.3 + i * 0.1), H, -Math.PI / 2 + (i - 2) * 0.08, H * (0.45 + R() * 0.25), W * 0.14, 0);
  }
  if (o.mouth && face === 'front') {
    ctx.fillStyle = shade(o.mouth === true ? '#3a2420' : o.mouth, 1, 0.9);
    const t = Math.max(1, ppm * 0.012);
    ctx.fillRect(W * 0.5 - t / 2, H * 0.42, t, H * 0.26);
    ctx.fillRect(W * 0.24, H * 0.68, W * 0.52, t);
  }
  if (o.mouth && face === 'side') {
    ctx.fillStyle = shade(o.mouth === true ? '#3a2420' : o.mouth, 1, 0.75);
    ctx.fillRect(-PAD, H * 0.68, W * 0.55, Math.max(1, ppm * 0.012));
  }
  if ((o.toes || o.split) && face === 'front') {
    const n = o.toes || 2;
    ctx.fillStyle = shade(c, 0.55);
    for (let i = 1; i < n; i++) ctx.fillRect((W * i) / n - 0.75, H * 0.25, 1.5, H);
  }
  if (o.eyes && (face === 'front' || face === 'side')) paintEyes(ctx, W, H, o, face, ppm);
}

// --- Texturblatt -------------------------------------------------------------
const FACES = ['front', 'back', 'side', 'top', 'bottom'];
const faceSize = (p, f) => (f === 'front' || f === 'back' ? [p[0], p[1]] : f === 'side' ? [p[2], p[1]] : [p[0], p[2]]);
const sig = (p) => p.slice(0, 3).join() + p[6] + JSON.stringify({ ...(p[7] || {}), r: 0 });

/** Rechtecke in Regalreihen packen; null, wenn sie nicht passen */
function pack(items, size, ppm) {
  const G = 6;
  const rects = items.map((it) => ({ ...it, W: Math.max(4, Math.round(it.a * ppm * it.k)), H: Math.max(4, Math.round(it.b * ppm * it.k)) }));
  rects.sort((a, b) => b.H - a.H);
  let x = 3,
    y = 3,
    row = 0;
  for (const r of rects) {
    if (r.W + G > size) return null;
    if (x + r.W + 3 > size) {
      x = 3;
      y += row + G;
      row = 0;
    }
    if (y + r.H + 3 > size) return null;
    [r.X, r.Y] = [x, y];
    x += r.W + G;
    row = Math.max(row, r.H);
  }
  return rects;
}

/**
 * Texturblatt für alle Teile malen. opts: ppm (Pixel je Meter), low (darunter wird das Blatt verdoppelt), size/max (Kantenlänge),
 * stable (Zufall je Fläche statt je Blatt: ändert sich ein Teil, bleiben die übrigen gleich gemalt)
 */
export function paintSheet(scene, id, parts, { ppm: want = 150, low = 105, size: first = 256, max = 512, stable = false } = {}) {
  const uniq = new Map();
  for (const p of parts) if (!uniq.has(sig(p))) uniq.set(sig(p), p);
  const items = [];
  for (const [key, p] of uniq)
    for (const f of FACES) {
      const [a, b] = faceSize(p, f);
      const eye = p[7]?.eyes && (f === 'front' || f === 'side');
      items.push({ key, p, f, a, b, k: eye ? 1.7 : f === 'bottom' ? 0.5 : (f === 'front' && p[7]?.k) || 1 });
    }
  let size = first,
    ppm = want,
    rects = null;
  while (!(rects = pack(items, size, ppm))) {
    ppm *= 0.93;
    if (size < max && ppm < low) {
      size *= 2;
      ppm = want;
    }
  }
  const t = new DynamicTexture('animalTex_' + id, { width: size, height: size }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  t.anisotropicFilteringLevel = 4;
  t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
  const ctx = t.getContext();
  let R = treeRng(seedFrom('paint:' + id));
  const uv = new Map();
  for (const r of rects) {
    if (stable) R = treeRng(seedFrom(r.key + r.f));
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.X - 3, r.Y - 3, r.W + 6, r.H + 6);
    ctx.clip();
    ctx.translate(r.X, r.Y);
    paintFace(ctx, r.W, r.H, r.p, r.f, ppm * r.k, R);
    ctx.restore();
    uv.set(r.key + r.f, [(r.X + 0.5) / size, (r.Y + 0.5) / size, (r.W - 1) / size, (r.H - 1) / size]);
  }
  t.update(true);
  // Bild liegt auf der Grafikkarte; die Zeichenfläche wird nicht mehr gebraucht
  return { tex: t, uv };
}

// --- Netz --------------------------------------------------------------------
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mix = (a, b, t) => a + (b - a) * t;

/** Flächen: Achse, Vorzeichen, Name im Texturblatt */
const SIDES = [
  [0, 1, 'side'],
  [0, -1, 'side'],
  [1, 1, 'top'],
  [1, -1, 'bottom'],
  [2, 1, 'back'],
  [2, -1, 'front'],
];

/** gerade Verbindung zwischen Stützwerten, t von 0 bis 1 */
function curve(sec, k, t, def) {
  const n = sec.length - 1,
    f = Math.min(1, Math.max(0, t)) * n,
    i = Math.min(n - 1, Math.floor(f));
  return mix(sec[i][k] ?? def, sec[i + 1][k] ?? def, f - i);
}

/**
 * Klotz mit abgeschrägten Kanten. Flächen bleiben eben, Kanten scharf. Mit `sec` besteht er entlang einer Achse aus mehreren geraden Stücken:
 * la 'z' (Standard, von vorne nach hinten): [Breite ×, Höhe ×, Versatz y], la 'y' (von unten nach oben): [Breite ×, Tiefe ×, Versatz z]
 */
export function addBox(out, p, uv, origin, mirror) {
  const [w, h, d, x, y, z, , o = {}] = p;
  const H = [w / 2, h / 2, d / 2];
  const min = Math.min(w, h, d);
  const b = min < 0.035 ? 0 : Math.min(o.b ?? 0.011, min * 0.2, 0.03);
  const key = sig(p);
  const [rx, ry, rz] = o.r || [0, 0, 0];
  const top = o.top || [1, 1],
    bot = o.bot || [1, 1],
    fr = o.front || [1, 1],
    bk = o.back || [1, 1];
  const sec = o.sec,
    la = o.la === 'y' ? 1 : 2,
    seg = sec ? sec.length - 1 : 1;
  const place = (q) => {
    const ty = q[1] / h + 0.5,
      tz = q[2] / d + 0.5;
    let X = q[0] * mix(bot[0], top[0], ty) * mix(fr[0], bk[0], tz),
      Y = q[1] * mix(fr[1], bk[1], tz),
      Z = q[2] * mix(bot[1], top[1], ty);
    if (sec) {
      const t = la === 1 ? ty : tz;
      X *= curve(sec, 0, t, 1);
      if (la === 1) Z = Z * curve(sec, 1, t, 1) + curve(sec, 2, t, 0);
      else Y = Y * curve(sec, 1, t, 1) + curve(sec, 2, t, 0);
    }
    if (rx) [Y, Z] = [Y * Math.cos(rx) - Z * Math.sin(rx), Y * Math.sin(rx) + Z * Math.cos(rx)];
    if (rz) [X, Y] = [X * Math.cos(rz) - Y * Math.sin(rz), X * Math.sin(rz) + Y * Math.cos(rz)];
    if (ry) [X, Z] = [X * Math.cos(ry) + Z * Math.sin(ry), -X * Math.sin(ry) + Z * Math.cos(ry)];
    X += x - origin[0];
    return [mirror ? -X : X, Y + y - origin[1], Z + z - origin[2]];
  };
  /** Punkt der Fläche `ax` an der Stelle s (je Achse -1 bis 1) */
  const corner = (s, ax) => place([0, 1, 2].map((i) => s[i] * (i === ax ? H[i] : H[i] - b)));
  /** Ebene Normale der Fläche `ax` im Formstück k */
  const flat = new Map();
  const normal = (s, ax, k = 0) => {
    const id = ax * 100 + (s[ax] > 0 ? 50 : 0) + (ax === la ? 0 : k);
    let n = flat.get(id);
    if (!n) {
      let [i, j] = [0, 1, 2].filter((q) => q !== ax);
      if (i === la) [i, j] = [j, i];
      const n0 = sec && ax !== la ? seg : 1;
      const c0 = (k / n0) * 2 - 1,
        c1 = ((k + 1) / n0) * 2 - 1;
      const g = ([a, c]) => {
        const q = [0, 0, 0];
        q[ax] = s[ax];
        q[i] = a;
        q[j] = c;
        return corner(q, ax);
      };
      const lo = ax === la ? -1 : c0,
        hi = ax === la ? 1 : c1;
      const q = [[-1, lo], [1, lo], [1, hi], [-1, hi]].map(g);
      n = norm(cross(sub(q[2], q[0]), sub(q[3], q[1])));
      const inn = [0, 0, 0];
      inn[j] = (lo + hi) / 2;
      const mid = [0, 1, 2].map((e) => (q[0][e] + q[2][e]) / 2);
      if (dot(n, sub(mid, corner(inn, ax))) < 0) n = n.map((v) => -v);
      flat.set(id, n);
    }
    return n;
  };
  const uvAt = (s, face) => {
    const [u0, v0, du, dv] = uv.get(key + face);
    const u = face === 'side' ? s[2] : s[0],
      v = face === 'top' || face === 'bottom' ? s[2] : -s[1];
    return [u0 + ((u + 1) / 2) * du, 1 - (v0 + ((v + 1) / 2) * dv)];
  };
  /** Vieleck einfügen; Umlaufsinn nach den Normalen ausrichten */
  const poly = (vs) => {
    const base = out.pos.length / 3;
    for (const [q, n, t] of vs) {
      out.pos.push(...q);
      out.nor.push(...n);
      out.uv.push(...t);
    }
    const n = [0, 1, 2].map((i) => vs.reduce((a, v) => a + v[1][i], 0));
    const l = vs.length - 1;
    const g = cross(sub(vs[0][0], vs[1][0]), sub(vs[l][0], vs[1][0]));
    const ok = dot(g, n) > 0;
    for (let i = 2; i < vs.length; i++) out.ind.push(...(ok ? [base, base + i - 1, base + i] : [base, base + i, base + i - 1]));
  };
  const at = (ax, sg, i, a, j, c) => {
    const s = [0, 0, 0];
    s[ax] = sg;
    s[i] = a;
    s[j] = c;
    return s;
  };
  for (const [ax, sg, face] of SIDES) {
    let [i, j] = [0, 1, 2].filter((k) => k !== ax);
    if (i === la) [i, j] = [j, i]; // j = Formachse
    const n = sec && ax !== la ? seg : 1;
    for (let k = 0; k < n; k++) {
      const c0 = (k / n) * 2 - 1,
        c1 = ((k + 1) / n) * 2 - 1;
      poly([[-1, c0], [1, c0], [1, c1], [-1, c1]].map(([a, c]) => {
        const s = at(ax, sg, i, a, j, c);
        return [corner(s, ax), normal(s, ax, k), uvAt(s, face)];
      }));
    }
  }
  if (!b) return;
  // Kanten: weiche Übergänge, Farbe von der höher liegenden Fläche
  const faceOf = (ax, sg) => SIDES.find((f) => f[0] === ax && f[1] === sg)[2];
  for (const [ax, bx, free] of [[0, 1, 2], [1, 2, 0], [0, 2, 1]])
    for (const sa of [-1, 1])
      for (const sb of [-1, 1]) {
        const fa = faceOf(ax, sa),
          fb = faceOf(bx, sb);
        const f = fa === 'bottom' ? fb : fb === 'bottom' ? fa : fa === 'top' ? fa : fb === 'top' ? fb : 'side';
        const n = sec && free === la ? seg : 1;
        for (let k = 0; k < n; k++) {
          const s0 = at(ax, sa, bx, sb, free, (k / n) * 2 - 1),
            s1 = at(ax, sa, bx, sb, free, ((k + 1) / n) * 2 - 1);
          poly([[s0, ax], [s1, ax], [s1, bx], [s0, bx]].map(([s, a]) => [corner(s, a), normal(s, a, k), uvAt(s, f)]));
        }
      }
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        const s = [sx, sy, sz];
        poly([0, 1, 2].map((ax) => [corner(s, ax), normal(s, ax, ax === la || !sec || s[la] < 0 ? 0 : seg - 1), uvAt(s, sy > 0 ? 'top' : 'side')]));
      }
}

/** Alle Teile eines Modells (für Texturblatt und Körpermaße) */
export function allParts(m) {
  const out = [...(m.body || []), ...(m.head?.parts || []), ...(m.horns || []), ...(m.tail?.parts || [])];
  for (const l of m.legs || []) out.push(...l.up, ...(l.low || []));
  if (m.wing) out.push(...m.wing.parts, ...(m.wing.tip?.parts || []));
  return out;
}

/** Halbe Länge bzw. Breite des Rumpfes */
export function modelRadius(m) {
  let r = 0.3;
  for (const g of [m.body, m.head?.parts, m.tail?.parts]) for (const p of g || []) r = Math.max(r, Math.abs(p[3]) + p[0] / 2, Math.abs(p[5]) + p[2] / 2);
  return Math.min(1.4, r * 0.85);
}

/** Höhe des Modells ohne Geweih (m) – so viel Platz braucht das Tier nach oben */
export function modelHeight(m) {
  let h = 0.4;
  for (const g of [m.body, m.head?.parts]) for (const p of g || []) h = Math.max(h, p[4] + p[1] / 2);
  return h;
}

/** Fertige Netze einer Tierart: gemaltes Blatt, Materialien und je Körpergruppe ein Quell-Netz */
export class PaintedAnimal {
  constructor(scene, id, model, emis = 0) {
    this.scene = scene;
    this.id = id;
    this.model = model;
    this.meshes = new Map();
    const { tex, uv } = paintSheet(scene, id, allParts(model));
    this.tex = tex;
    this.uv = uv;
    this.mat = new StandardMaterial('animalMat_' + id, scene);
    this.mat.diffuseTexture = tex;
    this.mat.specularColor = Color3.Black();
    this.emis = emis;
    this.light(1);
    this.glow = null;
  }
  /** Grundhelle: am Tag bleiben auch Schattenseiten farbig, nachts fällt sie weg */
  light(day) {
    const e = this.emis || 0.27 * day;
    this.mat.emissiveColor.set(e, e, e);
  }
  glowMat() {
    if (!this.glow) {
      this.glow = new StandardMaterial('animalGlow_' + this.id, this.scene);
      this.glow.diffuseTexture = this.tex;
      this.glow.emissiveColor = Color3.White();
      this.glow.specularColor = Color3.Black();
      this.glow.disableLighting = true;
    }
    return this.glow;
  }
  source(key, parts, origin, mirror, glow) {
    const k = key + (mirror ? 'm' : '') + (glow ? 'g' : '');
    let m = this.meshes.get(k);
    if (m === undefined) {
      const list = parts.filter((p) => !!p[7]?.glow === glow);
      m = null;
      if (list.length) {
        const out = { pos: [], nor: [], uv: [], ind: [] };
        for (const p of list) addBox(out, p, this.uv, origin, mirror);
        const vd = new VertexData();
        vd.positions = new Float32Array(out.pos);
        vd.normals = new Float32Array(out.nor);
        vd.uvs = new Float32Array(out.uv);
        vd.indices = new Uint16Array(out.ind);
        m = new Mesh('animalSrc_' + this.id + '_' + k, this.scene);
        vd.applyToMesh(m);
        m.material = glow ? this.glowMat() : this.mat;
        m.isPickable = false;
        m.position.set(0, -5000, 0);
      }
      this.meshes.set(k, m);
    }
    return m;
  }
  /** Wie weit Kopf (mit Geweih) und Schwanz vom Mittelpunkt wegragen: Länge, halbe Breite, Höhe von/bis (m) */
  reach() {
    if (this._reach) return this._reach;
    const m = this.model,
      end = (sign, groups) => {
        const e = { len: 0.3, w: 0.05, lo: Infinity, hi: 0.4 };
        for (const [key, at, k] of groups)
          for (const suffix of ['', 'g']) {
            const b = this.meshes.get(key + suffix)?.getBoundingInfo().boundingBox;
            if (!b) continue;
            e.len = Math.max(e.len, sign * (at[2] + (sign < 0 ? b.minimum.z : b.maximum.z) * k));
            e.w = Math.max(e.w, Math.min(0.95, b.maximum.x * k * 0.95));
            e.lo = Math.min(e.lo, at[1] + b.minimum.y * k);
            e.hi = Math.max(e.hi, at[1] + b.maximum.y * k);
          }
        e.lo = Math.max(0, Math.min(e.lo, e.hi - 0.2));
        return e;
      };
    const k = m.headScale || 1;
    return (this._reach = { front: end(-1, [['head', m.head.at, k], ['horns', m.head.at, k]]), back: end(1, [['tail', m.tail.at, 1]]) });
  }
  /** Körpergruppe als Instanz(en) an einen Knoten hängen */
  attach(key, parts, origin, parent, mirror = false) {
    for (const glow of [false, true]) {
      const s = this.source(key, parts, origin, mirror, glow);
      if (!s) continue;
      const i = s.createInstance('animal');
      i.parent = parent;
      i.position.set(0, 0, 0); // die Quelle steht weit unter der Welt, Instanzen übernehmen das sonst
      i.isPickable = false;
    }
  }
  dispose() {
    for (const m of this.meshes.values()) m?.dispose();
    this.mat.dispose();
    this.glow?.dispose();
    this.tex.dispose();
  }
}
