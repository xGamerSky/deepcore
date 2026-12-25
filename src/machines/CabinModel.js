/**
 * Innenraum der Raketenkabine: ein einziges Modell (ein Zeichenaufruf) mit eigener Beleuchtung.
 *
 * Koordinaten wie in Cabin.js: Mitte 0/0, Boden 0. Acht Wände; 2 = Luke (+z), 6 = Steuerpult (−z), sonst Fenster.
 * Der Shader kennt die Kabine als Achteck: Deckenring und Leuchtleisten geben Licht, Sonnenstrahlen fallen durch die
 * Fenster und wandern über Boden und Wände, glatte Flächen spiegeln Ring und Fenster. Das Licht von draußen kommt aus
 * RocketFlight.light(), die Bildschirme zeigen den echten Flug.
 */
import { Mesh, VertexData, Matrix, Quaternion, Vector3, ShaderMaterial, DynamicTexture, Texture, Effect, Color3, TransformNode } from '../core/babylon.js';
import { CABIN_R, CABIN_H, CABIN_SCALE, SEATS, SEAT_R, seatAngle } from './Rocket.js';
import { LOCALE } from './CabinState.js';
import { tr, language } from '../core/i18n.js';

/** Breite einer Wand und Abstand der Ecken zur Mitte */
const W = 2 * CABIN_R * Math.tan(Math.PI / 8);
const R0 = CABIN_R / Math.cos(Math.PI / 8);
/** Fensteröffnung: Unter- und Oberkante, halbe Breite */
const WIN = [0.96, CABIN_H - 0.72, W / 2 - 0.16];
/** Oberkante der Wand (Lichtfuge) und Halbmesser des Deckenrings */
const TOP = CABIN_H - 0.57,
  RING = 1.75;
/** Was eine Fläche ist (steht im Alphakanal der Eckpunktfarbe): Glanz 0…0,99, darüber Leuchten und Bildschirme */
const LIGHT = 1,
  ACCENT = 2,
  SCREEN = 3,
  WARN = 4,
  LOCK = 5;

/** Farben der Kabine */
const LOOK = { shell: '#3d4650', trim: '#20262c', dark: '#14181c', pad: '#1f8f86', seat: '#262d34', metal: '#7d8892', floor: '#23292f', light: [0.86, 0.95, 1.0], accent: [0.16, 0.95, 0.85] };

// ---------------------------------------------------------------------------
// Modell
// ---------------------------------------------------------------------------
class Builder {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.uv = [];
    this.i = [];
    this.stack = Matrix.Identity();
  }
  /** Eckpunkte anhängen; m = Lage des Teils */
  push(pos, nor, idx, col, kind, m, uv) {
    const M = m.multiply(this.stack),
      o = this.p.length / 3,
      a = new Vector3(),
      b = new Vector3();
    for (let i = 0; i < pos.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(pos[i], pos[i + 1], pos[i + 2], M, a);
      Vector3.TransformNormalFromFloatsToRef(nor[i], nor[i + 1], nor[i + 2], M, b);
      b.normalize();
      this.p.push(a.x, a.y, a.z);
      this.n.push(b.x, b.y, b.z);
      this.c.push(col.r, col.g, col.b, kind);
      this.uv.push(uv ? uv[(i / 3) * 2] : 0, uv ? uv[(i / 3) * 2 + 1] : 0);
    }
    for (const k of idx) this.i.push(o + k);
  }
  at(x, y, z, rx = 0, ry = 0, rz = 0) {
    return Matrix.Compose(Vector3.One(), Quaternion.RotationYawPitchRoll(ry, rx, rz), new Vector3(x, y, z));
  }
  /** Quader mit gebrochenen Kanten; die Normalen laufen über die Kante, das wirkt weich gerundet */
  box(w, h, d, col, kind, m, bevel = 0.02) {
    const H = [w / 2, h / 2, d / 2],
      e = Math.min(bevel, H[0] * 0.9, H[1] * 0.9, H[2] * 0.9);
    const pos = [],
      nor = [],
      idx = [],
      at = {};
    // je Ecke drei Punkte: einer pro angrenzender Fläche
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        for (const sz of [-1, 1])
          for (let f = 0; f < 3; f++) {
            const s = [sx, sy, sz];
            at[[sx, sy, sz, f]] = pos.length / 3;
            for (let k = 0; k < 3; k++) {
              pos.push(s[k] * (H[k] - (k === f ? 0 : e)));
              nor.push(k === f ? s[k] : 0);
            }
          }
    const V = (i) => new Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    // Reihenfolge der Ecken so wählen, dass die Fläche nach außen zeigt
    const tri = (a, b, c) => {
      const A = V(a),
        out = Vector3.Dot(Vector3.Cross(V(b).subtract(A), V(c).subtract(A)), A.add(V(b)).add(V(c)));
      idx.push(a, ...(out > 0 ? [b, c] : [c, b]));
    };
    const quad = (a, b, c, d2) => (tri(a, b, c), tri(a, c, d2));
    for (let f = 0; f < 3; f++) {
      const u = (f + 1) % 3,
        v = (f + 2) % 3;
      for (const s of [-1, 1]) {
        const P = (a, b) => {
          const q = [0, 0, 0];
          q[f] = s;
          q[u] = a;
          q[v] = b;
          return at[[...q, f]];
        };
        quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1));
      }
      // Kanten entlang der Achse f
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const P = (s, g) => {
            const q = [0, 0, 0];
            q[f] = s;
            q[u] = a;
            q[v] = b;
            return at[[...q, g]];
          };
          quad(P(-1, u), P(1, u), P(1, v), P(-1, v));
        }
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) tri(at[[sx, sy, sz, 0]], at[[sx, sy, sz, 1]], at[[sx, sy, sz, 2]]);
    this.push(pos, nor, idx, col, kind, m);
  }
  /** Zylinder entlang y; rt/rb für Kegel */
  cyl(r, h, col, kind, m, { n = 20, rt = r, caps = true } = {}) {
    const pos = [],
      nor = [],
      idx = [];
    const slope = (r - rt) / h;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      pos.push(c * r, -h / 2, s * r, c * rt, h / 2, s * rt);
      nor.push(c, slope, s, c, slope, s);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    }
    if (caps)
      for (const [y, q, sg] of [[h / 2, rt, 1], [-h / 2, r, -1]]) {
        const o = pos.length / 3;
        pos.push(0, y, 0);
        nor.push(0, sg, 0);
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI * 2;
          pos.push(Math.cos(a) * q, y, Math.sin(a) * q);
          nor.push(0, sg, 0);
          if (i < n) idx.push(o, ...(sg > 0 ? [o + i + 2, o + i + 1] : [o + i + 1, o + i + 2]));
        }
      }
    this.push(pos, nor, idx, col, kind, m);
  }
  /** Ring in der x/z-Ebene */
  ring(r, tube, col, kind, m, { n = 48, k = 8, flat = 1 } = {}) {
    const pos = [],
      nor = [],
      idx = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      for (let j = 0; j <= k; j++) {
        const b = (j / k) * Math.PI * 2,
          q = r + Math.cos(b) * tube;
        pos.push(Math.cos(a) * q, Math.sin(b) * tube * flat, Math.sin(a) * q);
        nor.push(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
        if (i < n && j < k) {
          const o = i * (k + 1) + j;
          idx.push(o, o + 1, o + k + 1, o + 1, o + k + 2, o + k + 1);
        }
      }
    }
    this.push(pos, nor, idx, col, kind, m);
  }
  /** Bildschirm (Vorderseite +z) mit Ausschnitt [x, y, w, h] der Anzeigetextur */
  screen(w, h, [x, y, cw, ch], m) {
    const [a, b, c, d] = [x / SCREEN_W, 1 - (y + ch) / SCREEN_H, (x + cw) / SCREEN_W, 1 - y / SCREEN_H];
    this.push([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 1, 2, 0, 2, 3], new Color3(1, 1, 1), SCREEN, m, [c, b, a, b, a, d, c, d]);
  }
  mesh(name, scene) {
    const vd = new VertexData();
    Object.assign(vd, { positions: this.p, normals: this.n, colors: this.c, uvs: this.uv, indices: this.i });
    const m = new Mesh(name, scene);
    vd.applyToMesh(m);
    return m;
  }
}

const SCREEN_W = 1024,
  SCREEN_H = 512;
/** Ausschnitte der Anzeigetextur: großer Schirm, linker und rechter Seitenschirm, Sitzanzeige, Tastenfeld */
const VIEWS = { main: [0, 0, 640, 336], left: [640, 0, 192, 256], right: [832, 0, 192, 256], seat: [640, 256, 384, 128], keys: [0, 336, 640, 176], door: [640, 384, 192, 128] };

function buildModel(look) {
  const B = new Builder(),
    C = Object.fromEntries(['shell', 'trim', 'dark', 'pad', 'seat', 'metal', 'floor'].map((k) => [k, Color3.FromHexString(look[k])]));
  const red = Color3.FromHexString('#b3261e'),
    white = new Color3(1, 1, 1);
  // Boden und Decke
  B.cyl(R0 + 0.02, 0.06, C.floor, 0.85, B.at(0, -0.03, 0), { n: 32 });
  B.cyl(R0 + 0.02, 0.05, C.shell, 0.15, B.at(0, CABIN_H + 0.025, 0), { n: 32 });
  B.ring(1.28, 0.022, C.metal, 0.7, B.at(0, 0.0, 0), { flat: 0.5 });
  // Deckenring: Licht in einer dunklen Fassung, in der Mitte eine Dachluke mit Handrad
  B.ring(RING, 0.15, C.trim, 0.3, B.at(0, CABIN_H, 0), { flat: 0.45, k: 10 });
  B.ring(RING, 0.06, white, LIGHT, B.at(0, CABIN_H - 0.05, 0), { flat: 0.6 });
  B.cyl(0.62, 0.07, C.trim, 0.3, B.at(0, CABIN_H - 0.02, 0), { n: 32 });
  B.cyl(0.5, 0.06, C.shell, 0.3, B.at(0, CABIN_H - 0.05, 0), { n: 32 });
  B.ring(0.2, 0.018, C.metal, 0.8, B.at(0, CABIN_H - 0.14, 0), { n: 24 });
  for (let i = 0; i < 3; i++) B.box(0.4, 0.02, 0.025, C.metal, 0.8, B.at(0, CABIN_H - 0.13, 0, 0, (i * Math.PI) / 3, 0), 0.006);
  for (let i = 0; i < 8; i++) B.cyl(0.018, 0.03, C.metal, 0.7, B.at(Math.cos(i * 0.785 + 0.39) * 0.56, CABIN_H - 0.06, Math.sin(i * 0.785 + 0.39) * 0.56), { n: 6 });
  // Rippen in den acht Ecken, oben als Bogen zur Decke
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2,
      ry = Math.atan2(-Math.cos(a), -Math.sin(a)),
      at = (r, y, rx = 0) => B.at(Math.cos(a) * r, y, Math.sin(a) * r, rx, ry, 0);
    B.box(0.3, TOP + 0.01, 0.16, C.trim, 0.35, at(R0 - 0.03, TOP / 2), 0.045);
    B.box(0.1, WIN[1] - 1, 0.02, C.metal, 0.5, at(R0 - 0.115, WIN[1] / 2 + 0.48), 0.008);
    B.box(0.26, 0.86, 0.13, C.trim, 0.35, at(R0 - 0.21, CABIN_H - 0.3, 0.5), 0.04);
    B.box(0.2, 0.09, R0 - 0.3 - RING, C.trim, 0.3, at((R0 - 0.3 + RING) / 2, CABIN_H - 0.03), 0.03);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    // Wand k: +z zeigt in den Raum, x läuft an der Wand entlang; z = 0 ist die Wandebene
    B.stack = B.at(Math.cos(a) * CABIN_R, 0, Math.sin(a) * CABIN_R, 0, Math.atan2(-Math.cos(a), -Math.sin(a)), 0);
    const win = k !== 2 && k !== 6;
    // Decke zur Wand: schräge Blende, darunter die Lichtfuge
    B.box(W, 0.6, 0.05, C.shell, 0.25, B.at(0, CABIN_H - 0.28, 0.13, 0.42, 0, 0), 0.02);
    B.box(W - 0.24, 0.028, 0.03, white, LIGHT, B.at(0, TOP, 0.068), 0.006);
    // Sockel mit Leuchtleiste
    B.box(W, 0.13, 0.09, C.dark, 0.4, B.at(0, 0.065, 0), 0.015);
    B.box(W - 0.3, 0.016, 0.02, white, ACCENT, B.at(0, 0.148, 0.035), 0.004);
    if (win) {
      B.box(W, 0.8, 0.05, C.shell, 0.25, B.at(0, 0.53, -0.02), 0.01);
      B.box(W, 0.17, 0.12, C.trim, 0.35, B.at(0, WIN[1] + 0.07, 0), 0.03);
      if (k % 2) {
        // vor dem Sitz: schräges Pult mit Anzeige
        B.box(1.16, 0.34, 0.16, C.trim, 0.35, B.at(0, 0.76, 0.06, -0.3, 0, 0), 0.035);
        B.box(1.0, 0.27, 0.02, C.dark, 0.9, B.at(0, 0.775, 0.142, -0.3, 0, 0), 0.008);
        B.screen(0.92, 0.23, VIEWS.seat, B.at(0, 0.7785, 0.1535, -0.3, 0, 0));
        for (const x of [-0.42, 0.42]) B.box(0.3, 0.3, 0.05, C.trim, 0.3, B.at(x * 2.05, 0.42, 0.01), 0.02);
        B.box(0.6, 0.2, 0.03, C.dark, 0.5, B.at(0, 0.36, 0.012), 0.012);
        for (let i = 0; i < 4; i++) B.box(0.52, 0.014, 0.02, C.metal, 0.5, B.at(0, 0.3 + i * 0.04, 0.026), 0.004);
      } else {
        // Aussichtsfenster: Polster und Haltestange
        for (const x of [-1, 0, 1]) B.box(0.68, 0.5, 0.07, C.shell, 0.1, B.at(x * 0.71, 0.52, 0.03), 0.032);
        for (const x of [-0.355, 0.355]) B.box(0.014, 0.42, 0.02, C.pad, 0.3, B.at(x, 0.52, 0.03), 0.004);
        B.cyl(0.021, 1.8, C.metal, 0.9, B.at(0, 1.06, 0.2, 0, 0, Math.PI / 2), { n: 12 });
        for (const x of [-0.86, 0.86]) {
          B.cyl(0.018, 0.14, C.metal, 0.9, B.at(x, 1.03, 0.13, 1.1, 0, 0), { n: 10 });
          B.cyl(0.028, 0.06, C.pad, 0.4, B.at(x * 0.55, 1.06, 0.2, 0, 0, Math.PI / 2), { n: 12 });
        }
      }
      // Fensterbank
      B.box(W + 0.06, 0.07, 0.24, C.trim, 0.55, B.at(0, 0.945, 0.02), 0.028);
      B.box(W - 0.3, 0.012, 0.012, white, ACCENT, B.at(0, 0.925, 0.142), 0.003);
    } else B.box(W, TOP, 0.05, C.shell, 0.25, B.at(0, TOP / 2, -0.02), 0.01);
    if (k === 2) hatch(B, C, white, red);
    if (k === 6) {
      B.stack = Matrix.Scaling(1.15, 1.15, 1.15).multiply(B.stack);
      console6(B, C, white);
    }
  }
  B.stack = Matrix.Identity();
  for (let i = 0; i < SEATS; i++) seat(B, C, white, seatAngle(i));
  return B;
}

/** Luke: runde Tür mit Handrad und Bullauge in einem schweren Rahmen, daneben Schalttafel und Feuerlöscher */
function hatch(B, C, white, red) {
  B.box(1.3, 2.28, 0.1, C.trim, 0.35, B.at(0, 1.14, 0.0), 0.05);
  B.box(1.02, 2.06, 0.06, C.dark, 0.4, B.at(0, 1.06, 0.045), 0.03);
  B.box(0.94, 1.98, 0.06, C.shell, 0.35, B.at(0, 1.05, 0.065), 0.045);
  for (const y of [0.42, 1.0]) B.box(0.74, 0.46, 0.02, C.shell, 0.3, B.at(0, y, 0.1), 0.012);
  B.box(0.74, 0.05, 0.022, C.pad, 0.3, B.at(0, 0.71, 0.1), 0.006);
  // Bullauge
  B.cyl(0.21, 0.05, C.metal, 0.8, B.at(0, 1.62, 0.1, Math.PI / 2, 0, 0), { n: 28 });
  B.cyl(0.165, 0.056, C.dark, 0.97, B.at(0, 1.62, 0.1, Math.PI / 2, 0, 0), { n: 28 });
  for (let i = 0; i < 8; i++) B.cyl(0.012, 0.06, C.dark, 0.6, B.at(Math.cos(i * 0.785) * 0.188, 1.62 + Math.sin(i * 0.785) * 0.188, 0.1, Math.PI / 2, 0, 0), { n: 6 });
  // Handrad
  B.cyl(0.045, 0.09, C.metal, 0.8, B.at(0, 1.02, 0.13, Math.PI / 2, 0, 0), { n: 14 });
  B.ring(0.15, 0.017, C.metal, 0.9, B.at(0, 1.02, 0.165, Math.PI / 2, 0, 0), { n: 28 });
  for (let i = 0; i < 3; i++) B.box(0.29, 0.02, 0.018, C.metal, 0.8, B.at(0, 1.02, 0.16, 0, 0, (i * Math.PI) / 3), 0.005);
  for (const y of [0.5, 1.6]) for (const x of [-0.53, 0.53]) B.cyl(0.035, 0.2, C.metal, 0.8, B.at(x, y, 0.07), { n: 10 });
  // Zustand der Verriegelung: grün am Boden, rot im Flug
  B.box(0.5, 0.05, 0.03, white, LOCK, B.at(0, 2.18, 0.05), 0.01);
  B.box(0.21, 0.32, 0.04, C.trim, 0.4, B.at(-0.92, 1.36, 0.02), 0.015);
  B.screen(0.17, 0.115, VIEWS.door, B.at(-0.92, 1.42, 0.0415));
  for (let i = 0; i < 3; i++) B.cyl(0.018, 0.02, i ? C.metal : C.pad, 0.6, B.at(-0.975 + i * 0.055, 1.27, 0.045, Math.PI / 2, 0, 0), { n: 10 });
  // Feuerlöscher
  B.cyl(0.055, 0.34, red, 0.7, B.at(0.92, 0.62, 0.08), { n: 14 });
  B.cyl(0.055, 0.05, red, 0.7, B.at(0.92, 0.815, 0.08), { n: 14, rt: 0.02 });
  B.cyl(0.018, 0.07, C.dark, 0.5, B.at(0.92, 0.86, 0.08), { n: 8 });
  B.box(0.1, 0.02, 0.03, C.dark, 0.5, B.at(0.93, 0.9, 0.09), 0.006);
  for (const y of [0.52, 0.72]) B.box(0.14, 0.025, 0.12, C.metal, 0.6, B.at(0.92, y, 0.07), 0.008);
}

/** Steuerpult: Pult mit Tastenfeld, großer Schirm mit zwei schrägen Seitenschirmen, Schalterleiste darüber */
function console6(B, C, white) {
  B.box(1.5, 0.7, 0.36, C.shell, 0.3, B.at(0, 0.42, 0.2), 0.05);
  B.box(1.2, 0.42, 0.03, C.trim, 0.4, B.at(0, 0.42, 0.385), 0.014);
  for (let i = 0; i < 5; i++) B.box(1.06, 0.016, 0.02, C.metal, 0.5, B.at(0, 0.3 + i * 0.055, 0.402), 0.005);
  B.box(1.66, 0.09, 0.52, C.trim, 0.5, B.at(0, 0.84, 0.27, 0.16, 0, 0), 0.04);
  B.box(1.5, 0.014, 0.014, white, ACCENT, B.at(0, 0.79, 0.528), 0.004);
  B.screen(1.3, 0.34, VIEWS.keys, B.at(0, 0.895, 0.275, -Math.PI / 2 + 0.16, 0, 0));
  // Schubhebel
  for (const x of [-0.71, 0.71]) {
    B.box(0.09, 0.05, 0.24, C.dark, 0.5, B.at(x, 0.895, 0.3, 0.16, 0, 0), 0.012);
    B.cyl(0.012, 0.13, C.metal, 0.9, B.at(x, 0.96, 0.27, -0.4, 0, 0), { n: 8 });
    B.box(0.075, 0.035, 0.04, C.pad, 0.5, B.at(x, 1.025, 0.245, -0.4, 0, 0), 0.014);
  }
  // Schirme
  B.box(1.16, 0.68, 0.06, C.dark, 0.6, B.at(0, 1.52, 0.09, -0.06, 0, 0), 0.03);
  B.screen(1.08, 0.567, VIEWS.main, B.at(0, 1.525, 0.1225, -0.06, 0, 0));
  for (const s of [-1, 1]) {
    B.box(0.42, 0.6, 0.05, C.dark, 0.6, B.at(s * 0.775, 1.51, 0.2, -0.04, -s * 0.62, 0), 0.025);
    B.screen(0.37, 0.5, s < 0 ? VIEWS.right : VIEWS.left, B.at(s * 0.761, 1.513, 0.2215, -0.04, -s * 0.62, 0));
  }
  // Schalterleiste und Warnleuchten
  B.box(1.3, 0.2, 0.1, C.trim, 0.4, B.at(0, 2.05, 0.1, 0.35, 0, 0), 0.03);
  for (let i = 0; i < 14; i++) B.box(0.035, 0.06, 0.03, i % 5 === 2 ? C.pad : C.metal, 0.6, B.at(-0.52 + i * 0.08, 2.045, 0.155, 0.35 + (i % 3 ? 0.35 : -0.35), 0, 0), 0.008);
  for (const x of [-0.5, 0.5]) B.box(0.18, 0.05, 0.05, white, WARN, B.at(x, 2.22, 0.07), 0.016);
}

/** Sitz am Winkel a, blickt nach außen: Schale, Polster, Kopfstütze, Gurte und Armlehnen */
function seat(B, C, white, a) {
  // etwas zur Mitte versetzt: so sitzt man vorn auf dem Polster, und der Rucksack hat vor der Lehne Platz
  const r = SEAT_R - 0.15;
  B.stack = B.at(Math.cos(a) * r, 0, Math.sin(a) * r, 0, Math.atan2(Math.cos(a), Math.sin(a)), 0);
  B.cyl(0.2, 0.05, C.trim, 0.4, B.at(0, 0.025, -0.02), { n: 24, rt: 0.17 });
  B.cyl(0.06, 0.34, C.metal, 0.8, B.at(0, 0.2, -0.02), { n: 16 });
  B.box(0.54, 0.09, 0.5, C.trim, 0.4, B.at(0, 0.36, 0.0), 0.035);
  B.box(0.4, 0.12, 0.46, C.seat, 0.12, B.at(0, 0.44, 0.02), 0.045);
  for (const s of [-1, 1]) B.box(0.09, 0.15, 0.46, C.pad, 0.15, B.at(s * 0.225, 0.45, 0.02), 0.04);
  // Lehne
  B.box(0.56, 0.86, 0.09, C.trim, 0.4, B.at(0, 0.84, -0.29, -0.1, 0, 0), 0.042);
  B.box(0.36, 0.62, 0.11, C.seat, 0.12, B.at(0, 0.8, -0.225, -0.1, 0, 0), 0.045);
  for (const s of [-1, 1]) {
    B.box(0.1, 0.66, 0.15, C.pad, 0.15, B.at(s * 0.215, 0.79, -0.215, -0.1, 0, 0), 0.045);
    B.box(0.035, 0.56, 0.012, C.dark, 0.2, B.at(s * 0.09, 0.82, -0.162, -0.1, 0, 0), 0.005);
    B.box(0.06, 0.05, 0.3, C.dark, 0.3, B.at(s * 0.285, 0.66, -0.06), 0.02);
    B.box(0.035, 0.24, 0.05, C.trim, 0.4, B.at(s * 0.285, 0.52, -0.1), 0.012);
  }
  B.box(0.09, 0.06, 0.03, C.metal, 0.8, B.at(0, 0.6, -0.15), 0.012);
  B.box(0.3, 0.17, 0.12, C.seat, 0.12, B.at(0, 1.2, -0.27, -0.1, 0, 0), 0.05);
  // Rückseite: Griffleiste und Leuchtlinie
  B.box(0.3, 0.035, 0.03, C.metal, 0.8, B.at(0, 1.12, -0.36, -0.1, 0, 0), 0.012);
  B.box(0.3, 0.016, 0.014, white, ACCENT, B.at(0, 0.72, -0.327, -0.1, 0, 0), 0.004);
}

// ---------------------------------------------------------------------------
// Shader
// ---------------------------------------------------------------------------
const VS = `
precision highp float;
attribute vec3 position, normal;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vL, vN, vV;
varying vec4 vC;
varying vec2 vUV;
void main() {
  vL = position; vN = normal; vC = color; vUV = uv;
  vec4 w = world * vec4(position, 1.0);
  vV = w.xyz;
  gl_Position = viewProjection * w;
}`;

/** Lichtstrahl aus dem Innenraum: Trifft er eine Scheibe? (Rand soft weich) */
const WINDOW = `
const float CR = ${CABIN_R.toFixed(4)};
float throughWindow(vec3 p, vec3 d, float soft) {
  float t = 1e3, lat = 9.0, open = 0.0;
  for (int k = 0; k < 8; k++) {
    float a = float(k) * 0.78539816;
    vec2 n = vec2(cos(a), sin(a));
    float v = dot(d.xz, n);
    if (v < 1e-4) continue;
    float s = (CR - dot(p.xz, n)) / v;
    if (s < t) { t = s; lat = dot(p.xz + d.xz * s, vec2(-n.y, n.x)); open = k == 2 || k == 6 ? 0.0 : 1.0; }
  }
  float y = p.y + d.y * max(t, 0.0), e = 0.01 + soft * min(t, 4.0);
  return open * smoothstep(${WIN[2].toFixed(4)} + e, ${WIN[2].toFixed(4)} - e, abs(lat)) * smoothstep(${WIN[0].toFixed(2)} - e, ${WIN[0].toFixed(2)} + e, y) * smoothstep(${WIN[1].toFixed(2)} + e, ${WIN[1].toFixed(2)} - e, y);
}`;

const FS = `
precision highp float;
varying vec3 vL, vN, vV;
varying vec4 vC;
varying vec2 vUV;
uniform vec3 stripCol, accentCol, warnCol, lockCol, sunDir, sunCol, skyCol, lowCol;
uniform float power, warn;
uniform sampler2D screenTex;
${WINDOW}
const float RING = ${RING.toFixed(3)}, TOPY = ${(CABIN_H - 0.05).toFixed(3)};
// Licht des Deckenrings: nächster Punkt des Rings plus die übrige Rundung
vec3 ringLight(vec3 p, vec3 n) {
  vec2 q = p.xz / max(length(p.xz), 0.02) * RING;
  vec3 l = vec3(q.x, TOPY - 0.02, q.y) - p;
  float d2 = dot(l, l);
  float a = max(dot(n, l) / sqrt(d2) * 0.8 + 0.2, 0.0) / (0.75 + d2 * 0.5);
  vec3 m = vec3(-q.x * 0.4, TOPY - 0.02, -q.y * 0.4) - p;
  float e2 = dot(m, m);
  return stripCol * (a + max(dot(n, m) / sqrt(e2) * 0.75 + 0.25, 0.0) / (0.9 + e2 * 0.42));
}
void main() {
  float kind = vC.a;
  if (kind > 0.995) {
    vec3 e;
    if (kind < 1.5) e = stripCol * (0.35 + 0.95 * power);
    else if (kind < 2.5) e = accentCol * 1.05;
    else if (kind < 3.5) e = texture2D(screenTex, vUV).rgb * 1.02;
    else if (kind < 4.5) e = mix(vec3(0.2, 0.03, 0.02), warnCol, warn);
    else e = lockCol;
    gl_FragColor = vec4(e, 1.0);
    return;
  }
  vec3 N = normalize(vN), V = normalize(vV), P = vL;
  // Abstand zur nächsten Wand: Ecken und Kehlen liegen im Schatten
  vec2 q = abs(P.xz); q = q.x > q.y ? q : q.yx;
  float wall = CR - max(q.x, (q.x + q.y) * 0.70710678);
  float ao = mix(1.0, 0.5 + 0.5 * smoothstep(0.0, 0.5, wall), abs(N.y));
  ao *= mix(1.0, 0.62 + 0.38 * smoothstep(0.0, 0.4, min(P.y, ${CABIN_H.toFixed(2)} - P.y)), 1.0 - abs(N.y));
  // unter Sitzen und Pult: kaum Licht von oben
  ao *= N.y < -0.5 && P.y < 1.0 ? 0.45 : 1.0;
  vec3 base = vC.rgb;
  float gloss = vC.a;
  if (gloss > 0.8 && P.y < 0.02 && N.y > 0.5) {
    // Bodenplatten: Fugen im Achteck, griffige Noppen in der Mitte
    float r = length(P.xz), ang = atan(P.z, P.x) / 0.78539816;
    float seam = min(abs(fract(ang) - 0.5) * r * 0.78, min(abs(r - 1.3) + step(r, 1.2) * 9.0, abs(r - 2.25)));
    seam = max(seam, step(r, 1.3) * 9.0);
    base *= 1.0 - 0.55 * smoothstep(0.012, 0.004, seam);
    vec2 g = fract(P.xz / 0.11) - 0.5;
    float knob = smoothstep(0.3, 0.22, length(g)) * step(r, 1.21);
    base *= 1.0 + 0.35 * knob;
    gloss = mix(gloss, 0.45, step(r, 1.26));
  }
  // feines Korn im Blockraster des Spiels
  vec3 c = floor(P * 24.0 + 0.01 * N);
  base *= 0.975 + 0.05 * fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  vec3 light = ringLight(P, N) * power * 1.35;
  light += skyCol * (0.42 + 0.2 * N.y) + lowCol * (0.5 - 0.5 * N.y) * 0.8;
  light += accentCol * (exp(-P.y * 5.0) * 0.22 * smoothstep(1.2, 0.0, wall) + 0.012);
  light += warnCol * warn * 0.16 * (0.6 + 0.4 * N.y);
  light *= ao;
  float sd = max(dot(N, sunDir), 0.0);
  if (sd > 0.0 && dot(sunCol, vec3(1.0)) > 0.01) light += sunCol * sd * throughWindow(P, sunDir, 0.012) * 1.1;
  vec3 col = base * light;
  // Spiegelung: Deckenring und helle Fenster in glatten Flächen
  vec3 R = reflect(V, N);
  float fres = 0.05 + 0.95 * pow(1.0 - max(dot(N, -V), 0.0), 5.0), blur = 1.02 - gloss;
  vec3 spec = vec3(0.0);
  if (R.y > 0.02) {
    vec2 h = P.xz + R.xz * (TOPY - P.y) / R.y;
    spec += stripCol * power * smoothstep(0.07 + blur * 0.55, 0.0, abs(length(h) - RING)) * (0.25 + gloss);
  }
  spec += (skyCol * 1.1 + sunCol * pow(max(dot(R, sunDir), 0.0), 60.0) * 2.0) * throughWindow(P, R, 0.01 + blur * 0.22);
  col += spec * (fres * gloss * 1.3 + 0.1 * gloss * gloss) * ao;
  // weiche Schulter: helle Wände zeichnen auch in der Mittagssonne
  gl_FragColor = vec4(vec3(1.0) - exp(-col * 1.55), 1.0);
}`;

const GLASS_FS = `
precision highp float;
varying vec3 vL, vN, vV;
varying vec4 vC;
varying vec2 vUV;
uniform vec3 stripCol, frameCol, skyCol;
uniform float power;
void main() {
  // Rahmen mit runden Ecken auf der Scheibe, davor eine schmale Dichtung
  vec2 half_ = vec2(${WIN[2].toFixed(4)}, ${((WIN[1] - WIN[0]) / 2).toFixed(4)});
  vec2 p = vUV, q = abs(p) - half_ + 0.17;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.17;
  float w = max(fwidth(d), 1e-4);
  float frame = smoothstep(-w, w, d + 0.012), rim = smoothstep(-0.05, -0.012, d) * (1.0 - frame);
  // schwache Spiegelung von Ring und Wandlicht, stärker bei flachem Blick
  vec3 N = normalize(vN), V = normalize(vV), R = reflect(V, N);
  float fres = 0.03 + 0.5 * pow(1.0 - max(dot(N, -V), 0.0), 4.0);
  vec3 spec = vec3(0.0);
  if (R.y > 0.02) {
    vec2 h = vL.xz + R.xz * (${(CABIN_H - 0.05).toFixed(3)} - vL.y) / R.y;
    spec += stripCol * power * smoothstep(0.1, 0.0, abs(length(h) - ${RING.toFixed(3)})) * 0.9;
  }
  spec += vec3(0.05, 0.06, 0.07) * smoothstep(0.55, 0.0, abs(p.x * 0.8 + p.y - 0.1)) ;
  vec3 ring = frameCol * (stripCol * power * (0.4 + 0.5 * smoothstep(-0.3, 0.7, p.y)) + skyCol * 0.3);
  float a = max(frame, rim * 0.55 + 0.02);
  gl_FragColor = vec4(mix(spec * fres, ring, frame) * (1.0 - rim * 0.4), a);
}`;

// ---------------------------------------------------------------------------
// Anzeigen
// ---------------------------------------------------------------------------
const PHASES = [
  ['landed', 'Gelandet'],
  ['down', 'Landeanflug'],
  ['entry', 'Eintritt in die Atmosphäre'],
  ['cruise', 'Reiseflug'],
  ['climb', 'Aufstieg'],
  ['count', 'Countdown läuft'],
  ['ready', 'Bereit zum Start'],
  ['fuel', 'Treibstoff fehlt'],
];
const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(Math.min(1, v) * 255)).join(',')},${a})`;

/** Zeichnet alle Schirme in eine Textur */
function drawScreens(c, s, look) {
  const A = css(look.accent),
    dim = css(look.accent, 0.35),
    faint = css(look.accent, 0.14);
  const text = (str, x, y, size, col = '#eaf6ff', align = 'left', weight = 600) => {
    c.font = `${weight} ${size}px system-ui, sans-serif`;
    c.textAlign = align;
    c.fillStyle = col;
    c.fillText(str, x, y);
  };
  c.fillStyle = '#04090e';
  c.fillRect(0, 0, SCREEN_W, SCREEN_H);
  const phase = tr(PHASES.find(([k]) => k === s.phase)[1]);
  // --- großer Schirm: Flugbahn von Planet zu Planet
  c.save();
  c.strokeStyle = faint;
  c.lineWidth = 1;
  c.beginPath();
  for (let x = 20; x < 640; x += 40) c.moveTo(x, 62), c.lineTo(x, 262);
  for (let y = 62; y <= 262; y += 40) c.moveTo(0, y), c.lineTo(640, y);
  c.stroke();
  text(tr(s.to ? `${s.fromName} → ${s.toName}` : s.fromName), 22, 41, 27);
  text(phase, 618, 40, 21, s.alarm ? '#ff9a4d' : A, 'right');
  c.fillStyle = dim;
  c.fillRect(20, 54, 600, 2);
  const disc = (x, y, r, hex) => {
    const g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, hex);
    g.addColorStop(1, '#05080c');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = hex;
    c.globalAlpha = 0.45;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, r + 7, 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 1;
  };
  const from = [104, 206],
    to = [530, 130],
    mid = [300, 40];
  const at = (k) => [0, 1].map((i) => (1 - k) ** 2 * from[i] + 2 * k * (1 - k) * mid[i] + k * k * to[i]);
  if (s.to) {
    c.lineWidth = 4;
    for (const [a, b, col, dash] of [[0.14, 0.88, dim, [8, 9]], [0.14, 0.14 + 0.74 * s.way, A, []]]) {
      c.setLineDash(dash);
      c.strokeStyle = col;
      c.beginPath();
      for (let k = a; k <= b + 1e-6; k += 0.01) c.lineTo(...at(k));
      c.stroke();
    }
    c.setLineDash([]);
  }
  disc(...from, 40, s.fromCol);
  if (s.to) {
    disc(...to, 46, s.toCol);
    const [x, y] = at(0.14 + 0.74 * s.way),
      [x2, y2] = at(0.15 + 0.74 * s.way);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(y2 - y, x2 - x));
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(17, 0);
    c.lineTo(-10, 9);
    c.lineTo(-5, 0);
    c.lineTo(-10, -9);
    c.fill();
    c.restore();
  }
  if (s.count !== null) {
    text(tr('Start in'), 330, 216, 22, '#ffcf9a', 'center');
    text(String(s.count), 330, 262, 50, '#ff9a4d', 'center', 800);
  }
  c.fillStyle = dim;
  c.fillRect(20, 272, 600, 2);
  for (const [i, [name, val]] of [['Höhe', s.alt], ['Tempo', s.speed], ['Ankunft', s.eta]].entries()) {
    text(tr(name), 22 + i * 212, 296, 17, css(look.accent, 0.8));
    text(val, 22 + i * 212, 325, 25);
  }
  c.restore();
  // --- Seitenschirme: Tank und Systeme / Triebwerk
  const [lx] = VIEWS.left,
    [rx] = VIEWS.right;
  text(tr('Tank'), lx + 96, 32, 21, A, 'center');
  c.strokeStyle = dim;
  c.lineWidth = 3;
  c.strokeRect(lx + 62, 48, 68, 150);
  const fh = 142 * s.fuel;
  c.fillStyle = s.fuel < 0.5 ? '#ff9a4d' : A;
  c.fillRect(lx + 66, 194 - fh, 60, fh);
  text(Math.round(s.fuel * 100) + ' %', lx + 96, 234, 26, '#eaf6ff', 'center');
  text(tr('Schub'), rx + 96, 32, 21, A, 'center');
  for (let i = 0; i < 12; i++) {
    c.fillStyle = i / 12 < s.thrust ? (i > 8 ? '#ff9a4d' : A) : faint;
    c.fillRect(rx + 40, 184 - i * 12, 112, 8);
  }
  text(s.g.toLocaleString(LOCALE[language()], { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' g', rx + 96, 234, 26, '#eaf6ff', 'center');
  // --- Sitzanzeige: Kurven und kurzer Zustand
  const [sx, sy, sw, sh] = VIEWS.seat;
  c.strokeStyle = faint;
  c.lineWidth = 1;
  c.strokeRect(sx + 4, sy + 4, sw - 8, sh - 8);
  for (const [k, col, amp] of [[0.05, A, 14], [0.083, '#ff9a4d', 8]]) {
    c.strokeStyle = col;
    c.lineWidth = 3;
    c.beginPath();
    for (let x = 0; x <= 170; x += 5) c.lineTo(sx + 18 + x, sy + 66 + Math.sin(x * k + s.time * 2.2) * amp * (0.35 + s.thrust) + Math.sin(x * 0.31 + s.time * 7) * 4 * s.thrust);
    c.stroke();
  }
  text(phase.length > 16 ? tr('Eintritt') : phase, sx + 204, sy + 42, 20);
  text(s.alt, sx + 204, sy + 74, 22, A);
  text(s.speed, sx + 204, sy + 104, 20, css(look.accent, 0.8));
  // --- Tastenfeld
  const [kx, ky, kw, kh] = VIEWS.keys;
  c.fillStyle = '#0a1016';
  c.fillRect(kx, ky, kw, kh);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 16; x++) {
      if (x === 5 || x === 10) continue;
      const lit = (x * 7 + y * 13 + Math.floor(s.time * 1.5 + x * 0.7)) % 11 === 0;
      c.fillStyle = s.alarm && (x * 3 + y) % 13 === 0 ? '#ff5a3a' : lit ? A : (x + y) % 6 === 0 ? 'rgba(255,170,90,0.75)' : css(look.accent, 0.22);
      c.fillRect(kx + 10 + x * 39, ky + 10 + y * 41, 30, 30);
    }
  // --- Schalttafel an der Luke
  const [dx, dy] = VIEWS.door;
  text(tr('Luke'), dx + 96, dy + 48, 30, '#eaf6ff', 'center');
  text(tr(s.locked ? 'verriegelt' : 'offen'), dx + 96, dy + 94, 28, s.locked ? '#ff6b57' : '#5dffa0', 'center');
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------
export class CabinModel {
  constructor(scene) {
    const S = Effect.ShadersStore;
    S.rocketCabinVertexShader = VS;
    S.rocketCabinFragmentShader = FS;
    S.rocketGlassFragmentShader = GLASS_FS;
    this.scene = scene;
    this.look = LOOK;
    this.root = new TransformNode('cabin', scene);
    this.root.scaling.setAll(CABIN_SCALE);
    this.screens = new DynamicTexture('cabinScreens', { width: SCREEN_W, height: SCREEN_H }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
    this.screens.anisotropicFilteringLevel = 8;
    this.body = buildModel(this.look).mesh('cabinBody', scene);
    const m = (this.body.material = new ShaderMaterial('cabinMat', scene, 'rocketCabin', { attributes: ['position', 'normal', 'uv', 'color'], uniforms: ['world', 'viewProjection', 'stripCol', 'accentCol', 'warnCol', 'lockCol', 'sunDir', 'sunCol', 'skyCol', 'lowCol', 'power', 'warn'], samplers: ['screenTex'] }));
    m.backFaceCulling = false;
    m.setTexture('screenTex', this.screens);
    // Scheiben: von innen gesehen, uv = Meter ab der Fenstermitte
    const G = new Builder();
    const y0 = 0.9,
      y1 = WIN[1] + 0.06,
      cy = (WIN[0] + WIN[1]) / 2;
    for (let k = 0; k < 8; k++) {
      if (k === 2 || k === 6) continue;
      const a = (k / 8) * Math.PI * 2;
      G.push([-W / 2, y0, 0, W / 2, y0, 0, W / 2, y1, 0, -W / 2, y1, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 1, 2, 0, 2, 3], new Color3(1, 1, 1), 0, G.at(Math.cos(a) * CABIN_R, 0, Math.sin(a) * CABIN_R, 0, Math.atan2(-Math.cos(a), -Math.sin(a)), 0), [-W / 2, y0 - cy, W / 2, y0 - cy, W / 2, y1 - cy, -W / 2, y1 - cy]);
    }
    this.glass = G.mesh('cabinGlass', scene);
    const g = (this.glass.material = new ShaderMaterial('cabinGlassMat', scene, { vertex: 'rocketCabin', fragment: 'rocketGlass' }, { attributes: ['position', 'normal', 'uv', 'color'], uniforms: ['world', 'viewProjection', 'stripCol', 'frameCol', 'skyCol', 'power'], needAlphaBlending: true }));
    g.backFaceCulling = false;
    g.alphaMode = 7;
    const t = Color3.FromHexString(this.look.trim);
    g.setVector3('frameCol', new Vector3(t.r, t.g, t.b));
    this.glass.alphaIndex = 2e6; // nach den Wolken vor dem Fenster
    this.glass.hasVertexAlpha = false;
    this.body.hasVertexAlpha = false;
    for (const x of [this.body, this.glass]) {
      x.parent = this.root;
      x.layerMask = 0xffffffff;
      x.isPickable = false;
      x.alwaysSelectAsActiveMesh = true;
      x.material.fogEnabled = false;
    }
    this.t = 0;
    this.nextDraw = 0;
    this.power = 1;
  }

  /** out = RocketFlight.light(); s = Zustand für Anzeigen und Lampen (CabinState.js) */
  update(dt, out, s) {
    this.t += dt;
    // Licht: im Countdown und beim Start gedimmt, bei der Zündung flackert es kurz
    const flick = s.shake > 0.5 && Math.sin(this.t * 31) * Math.sin(this.t * 17.3) > 0.82 ? 0.75 : 1;
    this.power += (s.dim * flick - this.power) * Math.min(1, dt * (flick < 1 ? 30 : 3));
    const warn = s.alarm ? 0.5 + 0.5 * Math.sin(this.t * 6.2) : 0;
    const v3 = (c, k = 1) => new Vector3(c[0] * k, c[1] * k, c[2] * k);
    const vc = (c) => new Vector3(c.r, c.g, c.b);
    for (const m of [this.body.material, this.glass.material]) {
      m.setVector3('stripCol', v3(this.look.light));
      m.setVector3('skyCol', vc(out.sky));
      m.setFloat('power', this.power);
    }
    const m = this.body.material;
    m.setVector3('accentCol', v3(this.look.accent));
    m.setVector3('warnCol', new Vector3(1.15, 0.2, 0.08));
    m.setVector3('lockCol', s.locked ? new Vector3(1.05, 0.16, 0.08) : new Vector3(0.15, 1.0, 0.42));
    m.setVector3('sunDir', out.dir);
    m.setVector3('sunCol', vc(out.sun));
    m.setVector3('lowCol', vc(out.low));
    m.setFloat('warn', warn);
    if (this.t >= this.nextDraw) {
      this.nextDraw = this.t + 0.2;
      drawScreens(this.screens.getContext(), { ...s, time: this.t }, this.look);
      this.screens.update(true);
    }
  }

  /** Shader im Hintergrund übersetzen, unsichtbar bleiben */
  warmUp() {
    this.root.setEnabled(false);
    for (const x of [this.body, this.glass]) x.material.forceCompilation(x);
  }

  setEnabled(on) {
    this.root.setEnabled(on);
  }

  dispose() {
    for (const x of [this.body, this.glass]) {
      x.material.dispose();
      x.dispose();
    }
    this.screens.dispose();
    this.root.dispose();
  }
}
