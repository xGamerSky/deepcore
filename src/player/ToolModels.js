/**
 * Detaillierte 3D-Modelle für Schaufel und Spitzhacke in der Hand (First Person).
 *
 * - Geometrie: Stiel, Griff, Hülse/Keil und Kopf aus eigenen Meshes
 *   (Schaufelblatt als Prisma, gebogener Spitzhackenkopf als Sweep mit Vierkant-Querschnitt).
 * - Texturen: prozedural im Pixel-Look (32×32, Nearest) – Holzmaserung, Lederwicklung und
 *   je nach Werkzeugmaterial Holz, Stein, Eisen oder Stahl mit hellen Schneiden.
 *
 * Modell-Koordinaten: Stiel entlang +Y (Hand bei y≈0, Kopf vorne bei +Y).
 */
import { Mesh, VertexData, StandardMaterial, DynamicTexture, Texture, Color3, Vector3, MeshBuilder, TransformNode } from '../core/babylon.js';
import { TIER_PARTS, POWER_PARTS, FULL_MODELS } from './ToolDesigns.js';

const TEX = 32;
/** Schaufelstiel gegenüber dem Ursprungsmodell kürzer (m) – Griff rückt um diesen Wert nach oben */
export const SHOVEL_CUT = 0.3;
const texCache = new Map();

/* ------------------------------------------------------------------ Texturen */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hexRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgb = ([r, g, b], f = 1) => `rgb(${Math.max(0, Math.min(255, r * f)) | 0},${Math.max(0, Math.min(255, g * f)) | 0},${Math.max(0, Math.min(255, b * f)) | 0})`;

function makeTex(scene, key, draw) {
  const ck = key + '@' + scene.uid;
  const hit = texCache.get(ck);
  if (hit && !hit.isDisposed?.()) return hit;
  const t = new DynamicTexture('toolTex_' + key, { width: TEX, height: TEX }, scene, false, Texture.NEAREST_SAMPLINGMODE);
  const ctx = t.getContext();
  draw(ctx, rng(key.split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)));
  t.update(false);
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  texCache.set(ck, t);
  return t;
}

/** Holzmaserung: Längsstreifen (entlang v), leichte Astlöcher */
function drawWood(ctx, R, base) {
  const c = hexRgb(base);
  for (let x = 0; x < TEX; x++) {
    const stripe = 0.86 + R() * 0.22 + (x % 7 === 0 ? -0.12 : 0);
    for (let y = 0; y < TEX; y++) {
      const f = stripe + (R() - 0.5) * 0.06 + Math.sin((y + x * 3) * 0.35) * 0.03;
      ctx.fillStyle = rgb(c, f);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  for (let i = 0; i < 2; i++) {
    const kx = (R() * TEX) | 0,
      ky = (R() * TEX) | 0;
    ctx.fillStyle = rgb(c, 0.6);
    ctx.fillRect(kx, ky, 2, 3);
    ctx.fillStyle = rgb(c, 0.75);
    ctx.fillRect(kx - 1, ky + 1, 1, 1);
  }
}

/** Lederwicklung: diagonale Bänder mit Nähten */
function drawLeather(ctx, R) {
  const c = hexRgb('#4a3222');
  for (let y = 0; y < TEX; y++)
    for (let x = 0; x < TEX; x++) {
      const band = (x + y) % 8;
      let f = band < 1 ? 0.55 : band < 2 ? 1.25 : 1;
      f *= 0.92 + R() * 0.14;
      ctx.fillStyle = rgb(c, f);
      ctx.fillRect(x, y, 1, 1);
    }
}

/**
 * Werkzeugkopf je Material. Ränder (links/rechts = Spitzen der Spitzhacke, oben = Schneide der Schaufel)
 * werden heller gezeichnet – wirkt wie geschliffene Kanten.
 */
function drawHead(ctx, R, mat, base) {
  const c = hexRgb(base);
  if (mat === 'wood') return drawWood(ctx, R, base);
  for (let y = 0; y < TEX; y++) {
    const streak = mat === 'stone' ? 0 : (R() - 0.5) * 0.1; // gebürstetes Metall: Querstreifen
    for (let x = 0; x < TEX; x++) {
      let f;
      if (mat === 'stone') {
        // grobe Körnung in 2×2-Flecken
        const gx = x >> 1,
          gy = y >> 1;
        const h = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
        const n = h - Math.floor(h);
        f = n < 0.15 ? 0.72 : n > 0.85 ? 1.18 : 0.9 + n * 0.15;
      } else {
        f = 0.78 + streak + (R() - 0.5) * 0.05;
        if (R() < 0.012) f = 0.7; // kleine Narben
      }
      // geschliffene Kanten
      const edge = Math.min(x, TEX - 1 - x);
      if (mat !== 'stone') {
        if (edge < 2) f += 0.3;
        else if (edge < 4) f += 0.12;
        if (y < 3) f += 0.24;
        if (y > TEX - 3) f -= 0.12; // untere Kante dunkler (Plastizität)
      } else if (edge < 2 || y < 2) f += 0.12;
      ctx.fillStyle = rgb(c, f);
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

const matCache = new Map();
function material(scene, key, tex, { spec = 0, power = 24, emissive = 0.16 } = {}) {
  const ck = key + '@' + scene.uid;
  const hit = matCache.get(ck);
  if (hit && hit.getScene() === scene && !hit._wasDisposed) return hit;
  const m = new StandardMaterial('toolMat_' + key, scene);
  matCache.set(ck, m);
  m.diffuseTexture = tex;
  m.specularColor = new Color3(spec, spec, spec);
  m.specularPower = power;
  m.emissiveColor = new Color3(emissive, emissive, emissive);
  m.backFaceCulling = false; // eigene Meshes: Wicklung egal, Normalen zeigen explizit nach außen
  return m;
}

/* ------------------------------------------------------------------ Geometrie */

/** Konvexes 2D-Polygon (XY, gegen den Uhrzeigersinn) mit Dicke entlang Z extrudieren */
function prism(name, pts, thick, scene) {
  const P = [],
    N = [],
    U = [],
    I = [];
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const w = maxX - minX || 1,
    h = maxY - minY || 1;
  const face = (z, nz) => {
    const b = P.length / 3;
    for (const [x, y] of pts) {
      P.push(x, y, z);
      N.push(0, 0, nz);
      U.push((x - minX) / w, (y - minY) / h);
    }
    for (let i = 1; i < pts.length - 1; i++) nz > 0 ? I.push(b, b + i, b + i + 1) : I.push(b, b + i + 1, b + i);
  };
  face(thick / 2, 1);
  face(-thick / 2, -1);
  // Seitenflächen
  let per = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i],
      [x1, y1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const nx = (y1 - y0) / len,
      ny = -(x1 - x0) / len;
    const b = P.length / 3;
    P.push(x0, y0, thick / 2, x1, y1, thick / 2, x1, y1, -thick / 2, x0, y0, -thick / 2);
    for (let k = 0; k < 4; k++) N.push(nx, ny, 0);
    U.push(per, 0.05, per + len, 0.05, per + len, 0, per, 0);
    per += len;
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const m = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = P;
  vd.normals = N;
  vd.uvs = U;
  vd.indices = I;
  vd.applyToMesh(m);
  return m;
}

/**
 * Vierkant-Sweep entlang eines Pfads (für gebogene Köpfe/Griffe).
 * path: Vector3[], size(t) -> [breite, höhe] (t = 0..1), side: Achse senkrecht zur Pfadebene.
 */
function sweep(name, path, size, side, scene) {
  const P = [],
    U = [],
    I = [],
    N = [];
  const n = path.length;
  const ring = [];
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)],
      b = path[Math.min(n - 1, i + 1)];
    const T = b.subtract(a).normalize();
    const S = side.normalize();
    const Nn = Vector3.Cross(T, S).normalize();
    const [w, h] = size(i / (n - 1));
    const c = path[i];
    const corners = [
      c.add(S.scale(w / 2)).add(Nn.scale(h / 2)),
      c.subtract(S.scale(w / 2)).add(Nn.scale(h / 2)),
      c.subtract(S.scale(w / 2)).subtract(Nn.scale(h / 2)),
      c.add(S.scale(w / 2)).subtract(Nn.scale(h / 2)),
    ];
    ring.push(corners);
  }
  // je Seite eigene Vertices (harte Kanten)
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < n - 1; i++) {
      const b = P.length / 3;
      const a0 = ring[i][s],
        a1 = ring[i][(s + 1) % 4],
        b0 = ring[i + 1][s],
        b1 = ring[i + 1][(s + 1) % 4];
      for (const v of [a0, a1, b1, b0]) P.push(v.x, v.y, v.z);
      // Normale explizit nach außen (Flächenmitte minus Pfadmitte)
      const mid = a0.add(a1).add(b0).add(b1).scale(0.25);
      const ctr = path[i].add(path[i + 1]).scale(0.5);
      const nv = mid.subtract(ctr).normalize();
      for (let k = 0; k < 4; k++) N.push(nv.x, nv.y, nv.z);
      const u0 = i / (n - 1),
        u1 = (i + 1) / (n - 1);
      U.push(u0, s / 4, u0, (s + 1) / 4, u1, (s + 1) / 4, u1, s / 4);
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  // Endkappen
  for (const [idx, flip] of [
    [0, true],
    [n - 1, false],
  ]) {
    const b = P.length / 3;
    for (const v of ring[idx]) P.push(v.x, v.y, v.z);
    const T = path[idx].subtract(path[idx ? idx - 1 : 1]).normalize();
    for (let k = 0; k < 4; k++) N.push(T.x, T.y, T.z);
    U.push(idx ? 1 : 0, 0, idx ? 1 : 0, 0.3, idx ? 1 : 0, 0.6, idx ? 1 : 0, 0.9);
    flip ? I.push(b, b + 2, b + 1, b, b + 3, b + 2) : I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const m = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = P;
  vd.normals = N;
  vd.uvs = U;
  vd.indices = I;
  vd.applyToMesh(m);
  return m;
}

/* ------------------------------------------------------------------ Modelle */

/**
 * Baut das Werkzeug unter `parent`. Liefert { root, parts, mats }.
 * tool: Eintrag aus ToolRegistry (kind, color, mat)
 */
export function buildToolModel(scene, tool, parent, setup) {
  if (FULL_MODELS[tool.key]) {
    // vom Spieler ausgewählter ChatGPT-Entwurf als komplettes Modell
    const m = buildPartsModel(scene, FULL_MODELS[tool.key], parent, setup);
    return { root: m.root, parts: m.parts, mats: [] };
  }
  const parts = [],
    mats = [];
  const root = new TransformNode('vmTool', scene);
  root.parent = parent;
  const add = (m, mat) => {
    m.parent = root;
    m.material = mat;
    setup?.(m);
    parts.push(m);
    return m;
  };
  const matKey = tool.mat || 'iron';
  const metal = matKey === 'iron' || matKey === 'steel';
  const tier = TIER_PARTS[tool.key];
  const handleHex = tier?.[1] || '#7a5230';
  // Stahl-Werkzeuge: anthrazitfarbener Stiel statt Holz (ChatGPT-Entwurf)
  const wood = material(scene, 'handle' + handleHex, makeTex(scene, 'handle' + handleHex, (c, R) => drawWood(c, R, handleHex === '#805A38' ? '#7a5230' : handleHex)));
  const head = material(scene, 'head_' + tool.key, makeTex(scene, 'head_' + tool.key, (c, R) => drawHead(c, R, matKey, tool.color)), {
    spec: metal ? 0.6 : 0.05,
    power: metal ? 56 : 16,
    emissive: metal ? 0.08 : 0.16,
  });
  // Hülse/Beschläge: bei Holz/Stein einfaches Eisen, bei Metall-Werkzeugen dunkler als der Kopf
  const fitting = material(scene, 'fitting', makeTex(scene, 'fitting', (c, R) => drawHead(c, R, 'iron', '#7b8089')), { spec: 0.4, power: 40 });
  mats.push(wood, head, fitting);

  if (tool.kind === 'shovel') {
    // Stiel
    const shaft = add(MeshBuilder.CreateCylinder('vmShaft', { diameterTop: 0.04, diameterBottom: 0.044, height: 0.58 - SHOVEL_CUT, tessellation: 8 }, scene), wood);
    shaft.position.y = 0.45 - (0.58 - SHOVEL_CUT) / 2; // oben bei 0.45, unten bündig auf dem Griffsteg
    // D-Griff am Ende
    const dPath = [];
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (i / 10);
      dPath.push(new Vector3(Math.cos(a) * 0.055, -0.13 + SHOVEL_CUT - Math.sin(a) * 0.085, 0));
    }
    add(sweep('vmDGrip', dPath, () => [0.024, 0.024], new Vector3(0, 0, 1), scene), wood);
    const bar = add(MeshBuilder.CreateCylinder('vmDBar', { diameter: 0.03, height: 0.13, tessellation: 8 }, scene), wood);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = -0.13 + SHOVEL_CUT; // Steg oben am D-Griff, verbindet Bogen und Stiel
    // Hülse (Übergang Stiel -> Blatt)
    const sock = add(MeshBuilder.CreateCylinder('vmSock', { diameterTop: 0.07, diameterBottom: 0.048, height: 0.1, tessellation: 8 }, scene), fitting);
    sock.position.y = 0.48;
    for (const y of [0.45, 0.5]) {
      const rivet = add(MeshBuilder.CreateBox('vmRivet', { size: 0.012 }, scene), fitting);
      rivet.position.set(0, y, 0.026);
    }
    // Blatt: spitz zulaufend, leicht gewölbt (zwei Hälften mit kleinem Knick)
    const blade = new TransformNode('vmBlade', scene);
    blade.parent = root;
    blade.position.y = 0.52;
    blade.rotation.x = -0.18;
    const half = (sgn) => {
      const pts =
        sgn > 0
          ? [
              [0, 0],
              [0.1, 0.01],
              [0.104, 0.2],
              [0.06, 0.28],
              [0, 0.31],
            ]
          : [
              [0, 0],
              [0, 0.31],
              [-0.06, 0.28],
              [-0.104, 0.2],
              [-0.1, 0.01],
            ];
      const m = add(prism('vmBladeHalf', sgn > 0 ? pts : pts, 0.012, scene), head);
      m.parent = blade;
      m.rotation.y = sgn * 0.16; // Wölbung
      return m;
    };
    half(1);
    half(-1);
    // Mittelrippe und umgebogene Trittkante
    const rib = add(MeshBuilder.CreateBox('vmRib', { width: 0.022, height: 0.2, depth: 0.018 }, scene), head);
    rib.parent = blade;
    rib.position.set(0, 0.1, 0.006);
    const tread = add(MeshBuilder.CreateBox('vmTread', { width: 0.2, height: 0.018, depth: 0.03 }, scene), head);
    tread.parent = blade;
    tread.position.set(0, 0.008, 0.008);
    if (tier) addTierParts(scene, tier[2], 'shovel', root, blade, add);
  } else {
    // Spitzhacke: Stiel mit Ledergriff
    const shaft = add(MeshBuilder.CreateCylinder('vmShaft', { diameterTop: 0.046, diameterBottom: 0.04, height: 0.62, tessellation: 8 }, scene), wood);
    shaft.position.y = 0.17;
    const leather = material(scene, 'leather', makeTex(scene, 'leather', drawLeather));
    mats.push(leather);
    const grip = add(MeshBuilder.CreateCylinder('vmGrip', { diameter: 0.05, height: 0.2, tessellation: 8 }, scene), leather);
    grip.position.y = -0.04;
    const knob = add(MeshBuilder.CreateCylinder('vmKnob', { diameterTop: 0.05, diameterBottom: 0.058, height: 0.03, tessellation: 8 }, scene), wood);
    knob.position.y = -0.155;
    // Kopf: gebogen, eine Seite Spitze, andere Seite Meißel
    const HY = 0.46;
    const path = [];
    const SEG = 16;
    for (let i = 0; i <= SEG; i++) {
      const s = (i / SEG) * 2 - 1; // -1..1
      path.push(new Vector3(0, HY + 0.015 - 0.11 * s * s, s * 0.27));
    }
    add(
      sweep(
        'vmPickHead',
        path,
        (t) => {
          const s = Math.abs(t * 2 - 1); // 0 Mitte, 1 Ende
          const k = Math.pow(1 - s, 0.75);
          if (t < 0.5) return [0.016 + 0.034 * k, 0.012 + 0.05 * k]; // Spitze
          return [0.05 - 0.004 * s, 0.008 + 0.052 * k]; // Meißel: flach, aber breit
        },
        new Vector3(1, 0, 0),
        scene
      ),
      head
    );
    // Auge (Sitz des Kopfes) + Keil
    const eye = add(MeshBuilder.CreateBox('vmEye', { width: 0.068, height: 0.085, depth: 0.09 }, scene), head);
    eye.position.y = HY;
    const wedge = add(MeshBuilder.CreateBox('vmWedge', { width: 0.03, height: 0.014, depth: 0.05 }, scene), fitting);
    wedge.position.y = HY + 0.048;
    if (tier) addTierParts(scene, tier[2], 'pickaxe', root, null, add);
  }
  return { root, parts, mats };
}

/* ------------------------------------------------------------ ChatGPT-Entwürfe */

/** einfarbiges Material für Entwurfsteile (leuchtende Teile ohne Beleuchtung) */
function flatMat(scene, hex, glow) {
  const key = 'flat_' + hex + (glow ? '_g' : '');
  const ck = key + '@' + scene.uid;
  const hit = matCache.get(ck);
  if (hit && !hit._wasDisposed) return hit;
  const m = new StandardMaterial('toolMat_' + key, scene);
  const c = Color3.FromHexString('#' + hex);
  m.diffuseColor = c;
  m.specularColor = new Color3(0.25, 0.25, 0.25);
  m.specularPower = 32;
  m.emissiveColor = glow ? c.scale(0.8) : c.scale(0.12);
  m.backFaceCulling = false;
  matCache.set(ck, m);
  return m;
}

/** Ein Entwurfsteil als Mesh (Box / Zylinder / Torus) */
function partMesh(scene, [shape, d]) {
  if (shape === 'p') {
    // Umlaufsinn erzwingen (gegen den Uhrzeigersinn), damit die Seitennormalen nach außen zeigen
    let a = 0;
    d[1].forEach(([x0, y0], i) => {
      const [x1, y1] = d[1][(i + 1) % d[1].length];
      a += x0 * y1 - x1 * y0;
    });
    return prism('vmPart', a < 0 ? [...d[1]].reverse() : d[1], d[0], scene);
  }
  if (shape === 'b') return MeshBuilder.CreateBox('vmPart', { width: d[0], height: d[1], depth: d[2] }, scene);
  if (shape === 'c') return MeshBuilder.CreateCylinder('vmPart', { diameterTop: d[0] * 2, diameterBottom: d[1] * 2, height: d[2], tessellation: 12 }, scene);
  return MeshBuilder.CreateTorus('vmPart', { diameter: d[0] * 2, thickness: d[1] * 2, tessellation: 18 }, scene);
}

/**
 * Stufen-Details (Seilwicklung, Nieten, Schneiden, Ringe, Gummigriff) auf die vorhandene
 * Geometrie setzen. Der Entwurf geht von einem Kopf quer über X aus; bei der Spitzhacke
 * liegt der Kopf entlang Z und ist gebogen – die Teile werden darauf umgerechnet.
 */
function addTierParts(scene, list, kind, root, blade, add) {
  const HY = 0.46;
  for (const part of list) {
    const [shape, d, p, r, hex] = part;
    const m = add(partMesh(scene, part), flatMat(scene, hex, false));
    const rot = r || [0, 0, 0];
    if (kind === 'shovel') {
      if (p[1] >= 0.46 && blade) {
        // am Blatt: Höhe auf das Blatt (0..0.31) strecken, direkt auf die Oberfläche legen
        m.parent = blade;
        const k = 0.31 / 0.12;
        // sichtbare Seite des Blatts (zur Kamera) ist -Z
        m.position.set(p[0] * 1.2, Math.min(0.3, (p[1] - 0.46) * k), -0.011);
        if (shape === 'b' && d[1] > 0.05) m.scaling.set(1, k * 0.9, 0.5);
        m.rotation.set(rot[0], rot[1], rot[2]);
      } else {
        // Griffteile (Gummigriff unten am Stiel) sitzen auf dem gekürzten Stiel direkt über dem D-Griff
        m.position.set(p[0], p[1] < 0.3 ? p[1] + SHOVEL_CUT * 0.45 : p[1], p[2]);
        m.rotation.set(rot[0], rot[1], rot[2]);
      }
      continue;
    }
    // Spitzhacke
    if (p[1] < 0.3) {
      // Griff: als runde Manschette um den Stiel
      m.dispose();
      const g = add(MeshBuilder.CreateCylinder('vmGripPart', { diameter: Math.min(0.064, Math.min(d[0], d[2]) * 0.8), height: d[1], tessellation: 10 }, scene), flatMat(scene, hex, false));
      g.position.set(0, p[1] - 0.09, 0);
      continue;
    }
    if (Math.abs(p[0]) < 0.08) {
      // Auge / Ring in der Kopfmitte
      m.position.set(0, HY + (p[1] - 0.49), 0);
      m.rotation.set(rot[0], rot[1], rot[2]);
      continue;
    }
    // am gebogenen Kopf: X des Entwurfs -> Z entlang des Kopfs
    const zq = Math.max(-0.26, Math.min(0.26, p[0] * 1.08));
    const s = zq / 0.27;
    const y = HY + 0.015 - 0.11 * s * s;
    const k = Math.pow(1 - Math.abs(s), 0.75);
    const half = (s < 0 ? 0.016 + 0.034 * k : 0.05 - 0.004 * Math.abs(s)) / 2;
    if (shape === 'c') {
      // Niete auf der Seitenfläche
      m.position.set(half + 0.004, y, zq);
      m.rotation.set(0, 0, Math.PI / 2);
    } else {
      // Spitzen-/Schneidenkappe: Längsachse (Y) entlang der Kopfrichtung nach außen
      const dydz = (-0.22 * s) / 0.27;
      const out = s >= 0 ? [dydz, 1] : [-dydz, -1];
      m.position.set(0, y, zq);
      m.rotation.set(Math.atan2(out[1], out[0]), 0, 0);
      m.scaling.x = Math.min(1, (half * 2 + 0.012) / d[0]);
    }
  }
}

/**
 * Komplettes Werkzeug aus einer Teileliste (ChatGPT-Entwurf, gleiches Koordinatensystem wie
 * buildToolModel: Stiel entlang +Y, Hand bei y≈0, sichtbare Seite -Z). Liefert { root, parts }.
 */
export function buildPartsModel(scene, list, parent, setup) {
  const root = new TransformNode('vmParts', scene);
  root.parent = parent;
  const parts = [];
  for (const part of list) {
    const [, , p, r, hex, flags] = part;
    const m = partMesh(scene, part);
    m.material = flatMat(scene, hex, flags & 1);
    m.parent = root;
    m.position.set(p[0], p[1], p[2]);
    if (r) m.rotation.set(r[0], r[1], r[2]);
    setup?.(m);
    parts.push(m);
  }
  return { root, parts };
}

/**
 * Maschinenwerkzeug (Presslufthammer … Plasmabohrer) aus dem ChatGPT-Entwurf.
 * Liefert { root, parts, mats, spin, glow } – spin dreht sich beim Arbeiten, glow pulsiert.
 */
export function buildPowerModel(scene, tool, parent, setup) {
  const list = POWER_PARTS[tool.key];
  if (!list) return null;
  const root = new TransformNode('vmPower', scene);
  root.parent = parent;
  // Entwurf zeigt entlang +Y mit Griff hinten (-Z): nach vorne kippen, Griff nach unten
  const inner = new TransformNode('vmPowerInner', scene);
  inner.parent = root;
  inner.rotation.y = Math.PI;
  const parts = [],
    spin = [],
    glow = [];
  for (const part of list) {
    const [, , p, r, hex, flags] = part;
    const m = partMesh(scene, part);
    m.material = flatMat(scene, hex, flags & 1);
    m.parent = inner;
    m.position.set(p[0], p[1] - 0.22, p[2]);
    if (r) m.rotation.set(r[0], r[1], r[2]);
    setup?.(m);
    parts.push(m);
    if (flags & 2) spin.push(m);
    if (flags & 1) glow.push(m);
  }
  root.rotation.x = Math.PI / 2;
  parts.push(inner);
  return { root, parts, spin, glow };
}
