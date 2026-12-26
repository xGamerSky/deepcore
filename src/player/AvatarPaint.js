/**
 * Malarten und Netzbau für die Spielfigur und die Umkleide im Charakter-Editor – derselbe handgemalte
 * Klötzchen-Stil wie bei den Tieren (world/AnimalPaint.js): ebene Flächen, scharfe Kanten, gemalte Falten und Nähte.
 *
 * Teile werden hier mit Blick nach +z beschrieben: [Breite, Höhe, Tiefe, x, y, z, Farbe, Optionen].
 * Zusätzliche Optionen: d = Detail (siehe DETAILS), st = Naht am Rand, k = Schärfe der Vorderseite
 */
import { Mesh, VertexData, StandardMaterial, Color3 } from '../core/babylon.js';
import { EXTRA_KINDS, paintSheet, addBox, shade, stroke } from '../world/AnimalPaint.js';

const PAD = 3;

/** Grundfläche: Verlauf, breite Pinselfelder und helle Kanten wie bei geschnitzten Klötzen */
export function ground(ctx, W, H, face, ppm, R, c, amp = 0.09, edge = 1) {
  const under = face === 'bottom' ? 0.8 : 1;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, shade(c, (face === 'top' ? 1.1 : 1.07) * under));
  g.addColorStop(1, shade(c, (face === 'top' ? 1.04 : 0.93) * under));
  ctx.fillStyle = g;
  ctx.fillRect(-PAD, -PAD, W + PAD * 2, H + PAD * 2);
  const q = ppm * 0.075;
  for (let y = 0; y < H; y += q)
    for (let x = 0; x < W; x += q) {
      ctx.fillStyle = shade(c, (1 - amp + R() * amp * 2) * under, 0.5);
      ctx.fillRect(x, y, q + 0.5, q + 0.5);
    }
  if (!edge) return;
  const e = Math.max(1, ppm * 0.012 * edge);
  ctx.fillStyle = shade(c, 1.28, 0.55);
  ctx.fillRect(-PAD, -PAD, W + PAD * 2, e + PAD);
  ctx.fillRect(-PAD, 0, e + PAD, H);
  ctx.fillStyle = shade(c, 0.7, 0.5);
  ctx.fillRect(-PAD, H - e * 1.4, W + PAD * 2, e * 1.4 + PAD);
  ctx.fillRect(W - e, 0, e + PAD, H);
}

/** gestrichelte Naht als Linienzug; pts in Anteilen der Fläche */
function seam(ctx, W, H, ppm, c, pts, f = 1.35) {
  ctx.save();
  ctx.lineWidth = Math.max(1, ppm * 0.0095);
  ctx.strokeStyle = shade(c, 0.66, 0.6);
  const line = (o) => {
    ctx.beginPath();
    pts.forEach(([u, v], i) => ctx[i ? 'lineTo' : 'moveTo'](u * W, v * H + o));
    ctx.stroke();
  };
  line(ctx.lineWidth * 0.9);
  ctx.setLineDash([ppm * 0.026, ppm * 0.016]);
  ctx.strokeStyle = shade(c, f, 0.95);
  line(0);
  ctx.restore();
}

/** Tasche mit Klappe; Mitte und Größe in Anteilen */
function pocket(ctx, W, H, ppm, c, u, v, w, h, flap = 0.34) {
  const x = (u - w / 2) * W,
    y = (v - h / 2) * H,
    pw = w * W,
    ph = h * H,
    e = Math.max(1, ppm * 0.012);
  ctx.fillStyle = shade(c, 0.62, 0.7);
  ctx.fillRect(x - e, y - e * 0.5, pw + e * 2, ph + e * 2);
  ctx.fillStyle = shade(c, 1.05);
  ctx.fillRect(x, y, pw, ph);
  ctx.fillStyle = shade(c, 0.7, 0.8);
  ctx.fillRect(x, y + ph * flap, pw, e * 1.2);
  ctx.fillStyle = shade(c, 1.2);
  ctx.fillRect(x, y, pw, e);
  const a = e / pw + 0.07,
    b = flap + 0.12;
  const at = (s, t) => [(x + s * pw) / W, (y + t * ph) / H];
  seam(ctx, W, H, ppm, c, [at(a, b), at(a, 0.88), at(1 - a, 0.88), at(1 - a, b)]);
}

/** gemalte Einzelheiten auf der Vorderseite (bzw. Seite) */
const DETAILS = {
  /** offener Hemdkragen */
  collar(ctx, W, H, face, ppm, c, o) {
    if (face !== 'front') return;
    ctx.fillStyle = o.skin;
    ctx.beginPath();
    ctx.moveTo(W * 0.33, -PAD);
    ctx.lineTo(W * 0.67, -PAD);
    ctx.lineTo(W * 0.5, H * 0.27);
    ctx.fill();
    ctx.fillStyle = shade(o.skin, 0.82, 0.6);
    ctx.fillRect(W * 0.33, -PAD, W * 0.34, H * 0.05 + PAD);
    for (const m of [-1, 1]) {
      ctx.fillStyle = shade(c, 1.14);
      ctx.beginPath();
      ctx.moveTo(W * (0.5 + m * 0.24), -PAD);
      ctx.lineTo(W * (0.5 + m * 0.14), -PAD);
      ctx.lineTo(W * 0.5, H * 0.27);
      ctx.lineTo(W * (0.5 + m * 0.14), H * 0.3);
      ctx.fill();
      ctx.strokeStyle = shade(c, 0.66, 0.8);
      ctx.lineWidth = Math.max(1, ppm * 0.008);
      ctx.stroke();
    }
  },
  bib(ctx, W, H, face, ppm, c) {
    if (face !== 'front') return;
    pocket(ctx, W, H, ppm, c, 0.5, 0.56, 0.56, 0.5);
    seam(ctx, W, H, ppm, c, [[0.05, 1], [0.05, 0.08], [0.95, 0.08], [0.95, 1]]);
  },
  hips(ctx, W, H, face, ppm, c) {
    if (face === 'front') {
      for (const u of [0.2, 0.8]) seam(ctx, W, H, ppm, c, [[u - 0.12, 0.1], [u, 0.62], [u + 0.12, 0.1]]);
      ctx.fillStyle = shade(c, 0.62, 0.75);
      ctx.fillRect(W * 0.495, H * 0.1, Math.max(1, W * 0.012), H);
    } else if (face === 'back') {
      for (const u of [0.26, 0.74]) pocket(ctx, W, H, ppm, c, u, 0.6, 0.3, 0.72, 0.2);
    }
  },
  /** Hosenbein mit Flicken am Knie und Seitennaht */
  knee(ctx, W, H, face, ppm, c, o) {
    if (face === 'side') return seam(ctx, W, H, ppm, c, [[0.5, 0], [0.5, 1]]);
    if (face !== 'front') return;
    const pc = o.dc || c,
      e = Math.max(1, ppm * 0.012);
    ctx.fillStyle = shade(c, 0.6, 0.7);
    ctx.fillRect(W * 0.16 - e, H * 0.46 - e, W * 0.68 + e * 2, H * 0.36 + e * 2.4);
    ctx.fillStyle = shade(pc, 1.08);
    ctx.fillRect(W * 0.16, H * 0.46, W * 0.68, H * 0.36);
    ctx.fillStyle = shade(pc, 0.86, 0.6);
    ctx.fillRect(W * 0.16, H * 0.7, W * 0.68, H * 0.12);
    seam(ctx, W, H, ppm, pc, [[0.23, 0.51], [0.77, 0.51], [0.77, 0.77], [0.23, 0.77], [0.23, 0.51]]);
  },
  zip(ctx, W, H, face, ppm, c) {
    if (face !== 'front') return;
    ctx.fillStyle = shade(c, 0.58, 0.9);
    ctx.fillRect(W * 0.47, 0, W * 0.06, H);
    ctx.fillStyle = '#c9d0d8';
    for (let y = 0; y < H; y += ppm * 0.026) ctx.fillRect(W * 0.485, y, W * 0.03, ppm * 0.013);
    ctx.fillRect(W * 0.475, H * 0.16, W * 0.05, H * 0.07);
    pocket(ctx, W, H, ppm, c, 0.75, 0.32, 0.28, 0.27);
    pocket(ctx, W, H, ppm, c, 0.25, 0.32, 0.28, 0.27);
  },
  vest(ctx, W, H, face, ppm, c, o) {
    if (face === 'front') {
      ctx.fillStyle = shade(o.dc, 1.02);
      ctx.beginPath();
      ctx.moveTo(W * 0.3, -PAD);
      ctx.lineTo(W * 0.7, -PAD);
      ctx.lineTo(W * 0.5, H * 0.46);
      ctx.fill();
      ctx.fillStyle = shade(c, 0.6, 0.9);
      ctx.fillRect(W * 0.49, H * 0.44, Math.max(1, W * 0.02), H);
    }
    const band = (x, y, w, h) => {
      ctx.fillStyle = '#e6edf2';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(120,135,150,.5)';
      for (let q = x; q < x + w; q += ppm * 0.022) ctx.fillRect(q, y, 1, h);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.fillRect(x, y, w, Math.max(1, h * 0.25));
    };
    if (face === 'top' || face === 'bottom') return;
    band(-PAD, H * 0.68, W + PAD * 2, H * 0.12);
    if (face !== 'side') for (const u of [0.12, 0.76]) band(W * u, -PAD, W * 0.12, H * 0.68 + PAD);
  },
  /** Reflexstreifen an Ärmel und Hosenbein */
  band(ctx, W, H, face) {
    if (face === 'top' || face === 'bottom') return;
    ctx.fillStyle = '#dfe7ed';
    ctx.fillRect(-PAD, H * 0.56, W + PAD * 2, H * 0.14);
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.fillRect(-PAD, H * 0.56, W + PAD * 2, H * 0.04);
  },
  /** Raumanzug: gesteppte Ringe */
  rings(ctx, W, H, face, ppm, c) {
    if (face === 'top' || face === 'bottom') return;
    for (const v of [0.3, 0.52, 0.74]) {
      ctx.fillStyle = shade(c, 0.68, 0.7);
      ctx.fillRect(-PAD, H * v, W + PAD * 2, Math.max(1, ppm * 0.012));
      ctx.fillStyle = shade(c, 1.25, 0.6);
      ctx.fillRect(-PAD, H * v + Math.max(1, ppm * 0.012), W + PAD * 2, Math.max(1, ppm * 0.01));
    }
  },
  chest(ctx, W, H, face, ppm) {
    if (face !== 'front') return;
    const led = (u, v, w, col) => {
      ctx.fillStyle = '#1b222b';
      ctx.fillRect(W * u, H * v, W * w, H * 0.2);
      ctx.fillStyle = col;
      ctx.fillRect(W * (u + 0.02), H * (v + 0.04), W * (w - 0.04), H * 0.12);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fillRect(W * (u + 0.02), H * (v + 0.04), W * (w - 0.04), H * 0.035);
    };
    led(0.12, 0.2, 0.4, '#4fc3f7');
    led(0.6, 0.2, 0.12, '#81c784');
    led(0.76, 0.2, 0.12, '#ffca45');
    led(0.12, 0.56, 0.2, '#ff7043');
    ctx.fillStyle = '#6a7480';
    for (let i = 0; i < 4; i++) ctx.fillRect(W * 0.42, H * (0.56 + i * 0.07), W * 0.46, Math.max(1, H * 0.03));
  },
  buckle(ctx, W, H, face, ppm) {
    if (face !== 'front') return;
    ctx.fillStyle = '#3a3330';
    ctx.fillRect(W * 0.26, H * 0.26, W * 0.48, H * 0.48);
    ctx.fillStyle = '#eef2f5';
    ctx.fillRect(W * 0.46, H * 0.4, W * 0.4, Math.max(1, H * 0.16));
  },
  flap(ctx, W, H, face, ppm, c) {
    if (face !== 'front' && face !== 'back') return;
    seam(ctx, W, H, ppm, c, [[0.08, 0.1], [0.08, 0.86], [0.92, 0.86], [0.92, 0.1]]);
  },
  laces(ctx, W, H, face, ppm, c) {
    if (face === 'side') return seam(ctx, W, H, ppm, c, [[0.04, 0.35], [0.4, 0.42], [0.52, 0]]);
    if (face !== 'top') return;
    ctx.fillStyle = shade(c, 1.5, 0.9);
    for (const v of [0.42, 0.56, 0.7]) ctx.fillRect(W * 0.3, H * v, W * 0.4, Math.max(1, ppm * 0.014));
  },
};

function detail(ctx, W, H, face, ppm, c, o) {
  if (o.st && face !== 'top' && face !== 'bottom') seam(ctx, W, H, ppm, c, [[0, o.st === 2 ? 0.14 : 0.86], [1, o.st === 2 ? 0.14 : 0.86]]);
  if (o.d) DETAILS[o.d]?.(ctx, W, H, face, ppm, c, o);
}

/** Augen, Brauen, Wangen und Mund – kantig wie im Entwurf */
function paintFaceFront(ctx, W, H, ppm, R, c, o) {
  // Wangen und Schatten unter der Stirn
  ctx.fillStyle = 'rgba(214,84,60,.13)';
  for (const u of [0.05, 0.75]) ctx.fillRect(W * u, H * 0.6, W * 0.2, H * 0.13);
  ctx.fillStyle = shade(c, 0.8, 0.45);
  ctx.fillRect(-PAD, 0, W + PAD * 2, H * 0.2);
  if (o.sb) {
    // Bartstoppeln
    ctx.fillStyle = shade(o.sb, 1, 0.26);
    ctx.fillRect(-PAD, H * 0.66, W + PAD * 2, H);
    for (let i = 0; i < 150; i++) {
      ctx.fillStyle = shade(o.sb, 0.8 + R() * 0.4, 0.5);
      ctx.fillRect(R() * W, H * (0.63 + R() * 0.36), Math.max(1, ppm * 0.008), Math.max(1, ppm * 0.012));
    }
  }
  const ew = W * 0.185,
    eh = H * 0.2,
    ey = H * 0.375;
  for (const m of [-1, 1]) {
    ctx.save();
    ctx.translate(W / 2, 0);
    ctx.scale(m, 1);
    const x = W * 0.12; // innere Kante des Auges
    ctx.fillStyle = shade(c, 0.68, 0.65);
    ctx.fillRect(x - W * 0.012, ey - H * 0.012, ew + W * 0.024, eh + H * 0.036);
    ctx.fillStyle = '#fbf8f1';
    ctx.fillRect(x, ey, ew, eh);
    ctx.fillStyle = shade(o.ey, 1.12);
    ctx.fillRect(x + ew * 0.08, ey + eh * 0.04, ew * 0.6, eh * 0.96);
    ctx.fillStyle = shade(o.ey, 0.5);
    ctx.fillRect(x + ew * 0.08, ey + eh * 0.04, ew * 0.6, eh * 0.3);
    ctx.fillStyle = '#15171f';
    ctx.fillRect(x + ew * 0.2, ey + eh * 0.24, ew * 0.36, eh * 0.52);
    ctx.fillStyle = '#2b1a14';
    ctx.fillRect(x - W * 0.004, ey - H * 0.01, ew + W * 0.008, H * 0.018);
    // Braue
    ctx.fillStyle = shade(o.br, 0.86);
    ctx.fillRect(x + W * 0.005, ey - H * 0.105, ew + W * 0.03, H * 0.05);
    ctx.fillStyle = shade(o.br, 1.18, 0.7);
    ctx.fillRect(x + W * 0.005, ey - H * 0.105, ew + W * 0.03, H * 0.016);
    ctx.restore();
    // Lichtpunkt: bei beiden Augen auf derselben Seite
    ctx.fillStyle = '#fff';
    const hx = m < 0 ? W / 2 - x - ew * 0.62 : W / 2 + x + ew * 0.14;
    ctx.fillRect(hx, ey + eh * 0.14, ew * 0.2, eh * 0.24);
  }
  // Mund: freundliches Lächeln
  const mw = W * 0.3,
    my = H * 0.755;
  ctx.fillStyle = '#6b2a22';
  ctx.beginPath();
  ctx.moveTo(W / 2 - mw / 2, my - H * 0.022);
  ctx.lineTo(W / 2 + mw / 2, my - H * 0.022);
  ctx.lineTo(W / 2 + mw * 0.34, my + H * 0.055);
  ctx.lineTo(W / 2 - mw * 0.34, my + H * 0.055);
  ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(W / 2 - mw * 0.36, my - H * 0.018, mw * 0.72, H * 0.034);
  ctx.fillStyle = shade(c, 0.72, 0.7);
  ctx.fillRect(W / 2 - mw * 0.24, my + H * 0.085, mw * 0.48, H * 0.018);
}

const KINDS = {
  cloth(ctx, W, H, face, ppm, R, p) {
    const c = p[6],
      o = p[7] || {};
    ground(ctx, W, H, face, ppm, R, c);
    // Stofffalten: dunkle Kerbe mit heller Kante daneben
    const n = Math.min(9, Math.round(((W * H) / (ppm * ppm)) * 60) + 1);
    if (face !== 'bottom')
      for (let i = 0; i < n; i++) {
        const l = Math.min(H * 0.6, ppm * (0.08 + R() * 0.13)),
          x = R() * W,
          y = R() * H * 0.8,
          a = Math.PI / 2 + (x < W / 2 ? -1 : 1) * (0.25 + R() * 0.6),
          w = ppm * (0.014 + R() * 0.012),
          b = (R() - 0.5) * w * 3;
        ctx.fillStyle = shade(c, 0.74, 0.5);
        stroke(ctx, x, y, a, l, w, b);
        ctx.fillStyle = shade(c, 1.22, 0.45);
        stroke(ctx, x + w * 0.9, y, a, l * 0.85, w * 0.6, b);
      }
    detail(ctx, W, H, face, ppm, c, o);
  },
  leather(ctx, W, H, face, ppm, R, p) {
    const c = p[6],
      o = p[7] || {};
    ground(ctx, W, H, face, ppm, R, c, 0.12, 1.3);
    const n = Math.min(14, Math.round(((W * H) / (ppm * ppm)) * 160) + 2);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = shade(c, R() < 0.5 ? 0.72 : 1.3, 0.35);
      stroke(ctx, R() * W, R() * H, R() * 0.8 - 0.4, ppm * (0.03 + R() * 0.05), ppm * 0.009, 0);
    }
    detail(ctx, W, H, face, ppm, c, o);
  },
  person(ctx, W, H, face, ppm, R, p) {
    const c = p[6],
      o = p[7] || {};
    ground(ctx, W, H, face, ppm, R, c, 0.035, 0.7);
    if (o.ey && face === 'front') paintFaceFront(ctx, W, H, ppm, R, c, o);
    if (o.ey && o.sb && face === 'side') {
      ctx.fillStyle = shade(o.sb, 1, 0.26);
      ctx.fillRect(-PAD, H * 0.66, W * 0.55, H);
    }
  },
  /** Haarsträhnen; lang und kantig nach unten, oben von der Mitte nach vorne */
  hair(ctx, W, H, face, ppm, R, p) {
    const c = p[6];
    ground(ctx, W, H, face, ppm, R, c, 0.04, 0.8);
    const L = Math.max(ppm * 0.09, Math.min(H * 0.9, ppm * (face === 'top' ? 0.36 : 0.28))),
      bw = ppm * 0.016;
    const n = Math.min(240, Math.ceil((W * H) / (L * bw) * 1.5) + 6);
    for (let i = 0; i < n; i++) {
      const f = i < n * 0.45 ? 0.76 + R() * 0.14 : 0.98 + R() * 0.26;
      ctx.fillStyle = shade(c, f, 0.75);
      stroke(ctx, R() * W, R() * H * 1.2 - L * 0.55, Math.PI / 2 + (R() - 0.5) * 0.24, L * (0.7 + R() * 0.6), bw * (0.7 + R() * 0.7), (R() - 0.5) * bw * 2);
    }
  },
  /** lackierter Helm: Glanz, Schrammen, abgestoßene Kanten */
  plate(ctx, W, H, face, ppm, R, p) {
    const c = p[6],
      o = p[7] || {};
    ground(ctx, W, H, face, ppm, R, c, 0.045, 1.4);
    if (Math.min(W, H) > ppm * 0.05) {
      ctx.fillStyle = shade(c, 1.4, 0.35);
      ctx.beginPath();
      ctx.moveTo(W * 0.1, H * 0.12);
      ctx.lineTo(W * 0.3, H * 0.12);
      ctx.lineTo(W * 0.2, H * 0.55);
      ctx.lineTo(W * 0.1, H * 0.55);
      ctx.fill();
      for (let i = 0; i < Math.min(7, 1 + ((W * H) / (ppm * ppm)) * 40); i++) {
        ctx.fillStyle = shade(c, R() < 0.6 ? 0.68 : 1.4, 0.55);
        stroke(ctx, R() * W, R() * H, R() * 1.2 - 0.6, ppm * (0.02 + R() * 0.05), Math.max(1, ppm * 0.007), 0);
      }
    }
    detail(ctx, W, H, face, ppm, c, o);
  },
  /** Rüstungsplatte: blankes Metall mit abgesetztem Rand (tc) und Nieten */
  armor(ctx, W, H, face, ppm, R, p) {
    const c = p[6],
      t = p[7].tc || c;
    ground(ctx, W, H, face, ppm, R, c, 0.05, 1.2);
    const m = Math.min(W, H);
    if (m < ppm * 0.045) return;
    // Glanzkeil und tiefer Schatten unten
    ctx.fillStyle = shade(c, 1.45, 0.4);
    ctx.beginPath();
    ctx.moveTo(W * 0.12, H * 0.1);
    ctx.lineTo(W * 0.46, H * 0.1);
    ctx.lineTo(W * 0.24, H * 0.9);
    ctx.lineTo(W * 0.12, H * 0.9);
    ctx.fill();
    ctx.fillStyle = shade(c, 0.62, 0.35);
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    for (let i = 0; i < Math.min(6, 1 + ((W * H) / (ppm * ppm)) * 40); i++) {
      ctx.fillStyle = shade(c, R() < 0.6 ? 0.66 : 1.5, 0.5);
      stroke(ctx, R() * W, R() * H, R() * 1.2 - 0.6, ppm * (0.02 + R() * 0.05), Math.max(1, ppm * 0.007), 0);
    }
    const e = Math.max(1.5, Math.min(ppm * 0.022, m * 0.16));
    ctx.strokeStyle = shade(c, 0.5, 0.85);
    ctx.lineWidth = e * 1.9;
    ctx.strokeRect(0, 0, W, H);
    ctx.strokeStyle = shade(t, 1.05);
    ctx.lineWidth = e * 1.3;
    ctx.strokeRect(0, 0, W, H);
    if (m < ppm * 0.12) return;
    const r = Math.max(1, ppm * 0.012);
    for (const x of [e * 1.9, W - e * 1.9])
      for (const y of [e * 1.9, H - e * 1.9]) {
        ctx.fillStyle = shade(t, 0.6);
        ctx.fillRect(x - r, y - r, r * 2.4, r * 2.4);
        ctx.fillStyle = shade(t, 1.35);
        ctx.fillRect(x - r, y - r, r * 1.6, r * 1.6);
      }
  },
  lens(ctx, W, H, face, ppm, R, p) {
    ground(ctx, W, H, face, ppm, R, p[6], 0.02, 1);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath();
    ctx.moveTo(W * 0.15, H * 0.15);
    ctx.lineTo(W * 0.5, H * 0.15);
    ctx.lineTo(W * 0.25, H * 0.7);
    ctx.lineTo(W * 0.15, H * 0.7);
    ctx.fill();
  },
  lamp(ctx, W, H, face, ppm, R, p) {
    ctx.fillStyle = shade(p[6], 0.92);
    ctx.fillRect(-PAD, -PAD, W + PAD * 2, H + PAD * 2);
    ctx.fillStyle = '#fffdf0';
    ctx.fillRect(W * 0.16, H * 0.16, W * 0.68, H * 0.68);
  },
};
for (const [k, f] of Object.entries(KINDS)) EXTRA_KINDS.set(k, f);

/** Teil von „Blick nach +z“ in die Ausrichtung der Malflächen (Blick nach -z) drehen */
function turned([w, h, d, x, y, z, c, o = {}]) {
  const q = { ...o };
  if (o.r) q.r = [-o.r[0], o.r[1], -o.r[2]];
  return [w, h, d, -x, y, -z, c, q];
}

/**
 * Gemalte Gruppen zu je einem Netz bauen.
 * @param {Map<string, any[]>} groups  Gruppe → Teile (Blick nach +z, relativ zum Gelenk)
 * @returns {{ meshes: Map<string, Mesh[]>, mat, glow, tex, light(day:number), dispose() }}
 */
export function buildPainted(scene, name, groups, opts = {}) {
  const local = new Map([...groups].map(([g, list]) => [g, list.map(turned)]));
  const { tex, uv } = paintSheet(scene, name, [...local.values()].flat(), { ppm: 170, low: 120, size: 512, max: 512, stable: true, ...opts });
  const mat = new StandardMaterial(name + '_mat', scene);
  mat.diffuseTexture = tex;
  mat.specularColor = Color3.Black();
  let glow = null;
  const meshes = new Map();
  for (const [g, list] of local) {
    const made = [];
    for (const lit of [false, true]) {
      const parts = list.filter((p) => !!p[7].glow === lit);
      if (!parts.length) continue;
      const out = { pos: [], nor: [], uv: [], ind: [] };
      for (const p of parts) addBox(out, p, uv, [0, 0, 0], false);
      for (const a of [out.pos, out.nor])
        for (let i = 0; i < a.length; i += 3) {
          a[i] = -a[i];
          a[i + 2] = -a[i + 2];
        }
      const vd = new VertexData();
      vd.positions = new Float32Array(out.pos);
      vd.normals = new Float32Array(out.nor);
      vd.uvs = new Float32Array(out.uv);
      vd.indices = new Uint16Array(out.ind);
      const m = new Mesh(name + '_' + g + (lit ? '_licht' : ''), scene);
      vd.applyToMesh(m);
      m.isPickable = false;
      if (lit && !glow) {
        glow = new StandardMaterial(name + '_glow', scene);
        glow.diffuseTexture = tex;
        glow.emissiveColor = Color3.White();
        glow.specularColor = Color3.Black();
        glow.disableLighting = true;
      }
      m.material = lit ? glow : mat;
      made.push(m);
    }
    meshes.set(g, made);
  }
  return {
    meshes,
    mat,
    glow,
    tex,
    /** Grundhelle wie bei den Tieren: am Tag bleiben Schattenseiten farbig */
    light(day) {
      const e = 0.27 * day;
      mat.emissiveColor.set(e, e, e);
    },
    dispose() {
      for (const list of meshes.values()) for (const m of list) m.dispose();
      mat.dispose();
      glow?.dispose();
      tex.dispose();
    },
  };
}
