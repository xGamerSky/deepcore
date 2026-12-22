/**
 * Spielfigur (Bergarbeiter im Voxel-Stil) aus einem „Look“ – gemeinsam genutzt von den
 * Mitspieler-Avataren und der Vorschau im Charakter-Editor.
 *
 * Der Look ist ein kleines Objekt mit Indizes in die Listen unten. Er wird im Profil
 * gespeichert, beim Beitreten an den Host geschickt und an alle Mitspieler verteilt.
 * Alle Teile eines Körperteils werden mit Vertexfarben zu EINEM Mesh verschmolzen –
 * so kostet eine Figur nur wenige Draw-Calls.
 */
import { MeshBuilder, StandardMaterial, Color3, Color4, TransformNode, Mesh } from '../core/babylon.js';

export const LOOK_OPTIONS = {
  build: ['Normal', 'Schlank', 'Kräftig'],
  skin: ['#ffdcc2', '#f0c8a0', '#e2ad80', '#c68b5e', '#a26a42', '#7b4b2c', '#573420'],
  hair: ['Glatze', 'Kurz', 'Lang', 'Zopf', 'Irokese', 'Locken', 'Dutt'],
  hairColor: ['#1d1a18', '#3b2616', '#6b4425', '#a87a45', '#e3c27a', '#b2482a', '#8c8c8c', '#efefef', '#3f6fd8', '#d85aa0'],
  beard: ['Ohne', 'Schnurrbart', 'Vollbart', 'Kinnbart', 'Stoppeln'],
  eyes: ['#3a2a1e', '#3d77c4', '#3f9a5a', '#8a6a3a', '#6a6f78'],
  head: ['Grubenhelm', 'Schutzhelm', 'Mütze', 'Kappe', 'Ohne'],
  headColor: ['#ffd23f', '#ff8a3d', '#e8e8e8', '#e53935', '#43a047', '#1e88e5', '#5e35b1', '#37474f'],
  glasses: ['Ohne', 'Schutzbrille', 'Brille'],
  outfit: ['Latzhose', 'Arbeitsjacke', 'Warnweste', 'Raumanzug'],
  color2: ['#e9e4d8', '#4a6fa5', '#6d4c41', '#2e7d32', '#37474f', '#b23a48', '#f2b134', '#212121'],
  pack: ['Ohne', 'Rucksack', 'Sauerstoff'],
  /** Begleiter, der dem Spieler folgt (Modelle in Animals.js, PET_SPECIES) */
  pet: ['Ohne', 'Hund', 'Katze', 'Fuchs', 'Pinguin', 'Roboter'],
};

/** Reihenfolge und Kurzschlüssel der Felder im gespeicherten/übertragenen Look */
export const LOOK_KEYS = { build: 'b', skin: 'sk', hair: 'h', hairColor: 'hc', beard: 'bd', eyes: 'ey', head: 'hg', headColor: 'gc', glasses: 'gl', outfit: 'of', color2: 'c2', pack: 'bp', pet: 'pt' };

export const DEFAULT_LOOK = { b: 0, sk: 1, h: 1, hc: 2, bd: 0, ey: 0, hg: 0, gc: 0, gl: 0, of: 0, c2: 0, bp: 0, pt: 0 };

/** Look aus fremden Daten (Netz, Profil) bereinigen: nur bekannte Felder, Indizes im gültigen Bereich */
export function sanitizeLook(raw) {
  const out = { ...DEFAULT_LOOK };
  if (!raw || typeof raw !== 'object') return out;
  for (const [name, k] of Object.entries(LOOK_KEYS)) {
    const v = raw[k];
    if (Number.isInteger(v) && v >= 0 && v < LOOK_OPTIONS[name].length) out[k] = v;
  }
  return out;
}

/** Zufälliger Look (Würfel-Knopf im Editor) */
export function randomLook(rand = Math.random) {
  const out = {};
  for (const [name, k] of Object.entries(LOOK_KEYS)) out[k] = Math.floor(rand() * LOOK_OPTIONS[name].length);
  // Ausgefallene Haarfarben und Glatzen seltener
  if (out.hc >= 8 && rand() < 0.6) out.hc = Math.floor(rand() * 6);
  out.pt = 0; // Haustier sucht man sich selbst aus
  return out;
}

const hex = (h) => Color3.FromHexString(h);
const shade = (c, f) => new Color3(Math.min(1, c.r * f), Math.min(1, c.g * f), Math.min(1, c.b * f));
const mix = (a, b, t) => new Color3(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);

/** Gemeinsames Material (Vertexfarben) je Szene */
function sharedMats(scene) {
  if (scene.__avatarMats && !scene.__avatarMats.body.isDisposed?.()) return scene.__avatarMats;
  const body = new StandardMaterial('avatarBody', scene);
  body.diffuseColor = Color3.White();
  body.specularColor = new Color3(0.06, 0.06, 0.06);
  const glow = new StandardMaterial('avatarGlow', scene);
  glow.diffuseColor = hex('#fff6c8');
  glow.emissiveColor = hex('#fff1b0');
  glow.specularColor = Color3.Black();
  return (scene.__avatarMats = { body, glow });
}

/**
 * Figur bauen. Rückgabe: Knoten für die Animation (root, head, armR, armL, legL, legR),
 * das Werkzeug-Material und dispose().
 * @param {import('@babylonjs/core').Scene} scene
 * @param {object} lookRaw  gespeicherter Look (Kurzschlüssel)
 * @param {string} colorHex Spielerfarbe (Hauptfarbe der Kleidung)
 */
export function buildAvatar(scene, lookRaw, colorHex = '#ffb347', name = 'avatar') {
  const L = sanitizeLook(lookRaw);
  const mats = sharedMats(scene);
  const O = LOOK_OPTIONS;
  const main = hex(colorHex || '#ffb347');
  const c2 = hex(O.color2[L.c2]);
  const skin = hex(O.skin[L.sk]);
  const hairC = hex(O.hairColor[L.hc]);
  const headC = hex(O.headColor[L.gc]);
  const eyeC = hex(O.eyes[L.ey]);
  const dark = hex('#2b2f36');
  const boot = hex('#4a3426');
  const metal = hex('#9aa3ad');
  const reflect = hex('#e6edf2');
  const W = [1, 0.88, 1.14][L.b]; // Breite des Oberkörpers je Statur
  const AW = [1, 0.9, 1.15][L.b];

  // Kleidung je Outfit: Oberteil, Ärmel, Hose, Hände
  const of = L.of;
  const shirt = of === 1 || of === 3 ? main : c2;
  const sleeve = of === 1 || of === 3 ? main : c2;
  const pants = of === 0 ? main : of === 1 ? shade(c2, 0.75) : of === 2 ? hex('#3a4656') : main;
  const hand = of === 3 ? hex('#e8e8e8') : of === 1 ? hex('#7a6248') : skin;
  const bootC = of === 3 ? hex('#d9dde2') : boot;

  const groups = new Map(); // Gruppe -> [Meshes]
  const nodes = {};
  const root = (nodes.root = new TransformNode(name, scene));
  const pivot = (key, x, y, z, parent = root) => {
    const n = new TransformNode(name + '_' + key, scene);
    n.parent = parent;
    n.position.set(x, y, z);
    nodes[key] = n;
    groups.set(key, []);
    return n;
  };
  groups.set('root', []);
  pivot('legL', -0.13 * W, 0.75, 0);
  pivot('legR', 0.13 * W, 0.75, 0);
  pivot('head', 0, 1.45, 0);
  pivot('armR', (0.28 * W + 0.085 * AW), 1.4, 0);
  pivot('armL', -(0.28 * W + 0.085 * AW), 1.4, 0);

  /** Quader in Gruppenkoordinaten; Oberseite heller, Unterseite dunkler (wirkt plastischer) */
  const box = (g, w, h, d, col, x, y, z) => {
    const c = (f) => new Color4(Math.min(1, col.r * f), Math.min(1, col.g * f), Math.min(1, col.b * f), 1);
    const m = MeshBuilder.CreateBox('p', { width: w, height: h, depth: d, faceColors: [c(1), c(0.97), c(0.9), c(0.9), c(1.08), c(0.7)] }, scene);
    m.position.set(x, y, z);
    groups.get(g).push(m);
    return m;
  };

  // ---------------------------------------------------------------- Beine & Stiefel
  for (const side of ['legL', 'legR']) {
    box(side, 0.22 * W, 0.6, 0.24, pants, 0, -0.3, 0);
    box(side, 0.24 * W, 0.16, 0.3, bootC, 0, -0.67, 0.03);
    box(side, 0.245 * W, 0.03, 0.305, shade(bootC, 0.6), 0, -0.735, 0.03);
    if (of === 0) box(side, 0.16 * W, 0.12, 0.02, shade(main, 0.8), 0, -0.36, 0.125); // Knieschoner
    if (of === 2) box(side, 0.225 * W, 0.04, 0.245, reflect, 0, -0.42, 0);
    if (of === 3) box(side, 0.225 * W, 0.05, 0.245, shade(main, 0.7), 0, -0.48, 0);
  }

  // ---------------------------------------------------------------- Oberkörper
  const tw = 0.56 * W;
  box('root', tw, 0.7, 0.3, shirt, 0, 1.1, 0);
  box('root', tw + 0.02, 0.08, 0.32, dark, 0, 0.8, 0); // Gürtel
  box('root', 0.08, 0.06, 0.02, hex('#d4a640'), 0, 0.8, 0.165); // Schnalle
  if (of === 0) {
    // Latzhose: Latz, Träger, Tasche
    box('root', tw * 0.66, 0.34, 0.02, main, 0, 1.0, 0.155);
    box('root', 0.06, 0.28, 0.02, main, -tw * 0.27, 1.3, 0.155);
    box('root', 0.06, 0.28, 0.02, main, tw * 0.27, 1.3, 0.155);
    box('root', 0.06, 0.62, 0.02, main, -tw * 0.27, 1.12, -0.155);
    box('root', 0.06, 0.62, 0.02, main, tw * 0.27, 1.12, -0.155);
    box('root', 0.15, 0.1, 0.01, shade(main, 0.82), 0, 1.04, 0.168);
    box('root', 0.04, 0.04, 0.01, metal, -tw * 0.27, 1.17, 0.168);
    box('root', 0.04, 0.04, 0.01, metal, tw * 0.27, 1.17, 0.168);
  } else if (of === 1) {
    // Arbeitsjacke: Reißverschluss, Reflexstreifen, Kragen, Brusttasche
    box('root', 0.03, 0.62, 0.01, dark, 0, 1.12, 0.155);
    box('root', tw + 0.012, 0.05, 0.31, reflect, 0, 0.98, 0);
    box('root', tw + 0.03, 0.08, 0.33, shade(main, 0.82), 0, 1.43, 0);
    box('root', 0.13, 0.1, 0.01, shade(main, 0.85), tw * 0.24, 1.28, 0.156);
  } else if (of === 2) {
    // Warnweste über Hemd
    const vest = mix(main, hex('#ffffff'), 0.08);
    box('root', tw + 0.016, 0.56, 0.316, vest, 0, 1.06, 0);
    box('root', tw * 0.28, 0.12, 0.318, c2, 0, 1.28, 0); // Ausschnitt
    box('root', tw + 0.02, 0.05, 0.32, reflect, 0, 0.94, 0);
    box('root', tw + 0.02, 0.05, 0.32, reflect, 0, 1.1, 0);
  } else {
    // Raumanzug: Brustplatte mit Anzeigen, Halsring
    box('root', tw * 0.7, 0.3, 0.02, hex('#eceff1'), 0, 1.18, 0.155);
    box('root', 0.06, 0.04, 0.01, hex('#4fc3f7'), -0.06, 1.24, 0.168);
    box('root', 0.06, 0.04, 0.01, hex('#81c784'), 0.04, 1.24, 0.168);
    box('root', 0.12, 0.04, 0.01, hex('#ff7043'), -0.01, 1.14, 0.168);
    box('root', tw * 0.84, 0.06, 0.34, metal, 0, 1.45, 0);
  }

  // ---------------------------------------------------------------- Rucksack / Sauerstoff
  if (L.bp === 1) {
    const bag = hex('#6b5a3e');
    box('root', tw * 0.72, 0.44, 0.16, bag, 0, 1.1, -0.23);
    box('root', tw * 0.74, 0.12, 0.17, shade(bag, 0.8), 0, 1.28, -0.235);
    box('root', tw * 0.5, 0.14, 0.05, shade(bag, 1.1), 0, 0.98, -0.33);
  } else if (L.bp === 2) {
    const tank = hex('#d8dde3');
    box('root', 0.13, 0.5, 0.13, tank, -0.08, 1.12, -0.23);
    box('root', 0.13, 0.5, 0.13, tank, 0.08, 1.12, -0.23);
    box('root', 0.06, 0.06, 0.06, dark, -0.08, 1.4, -0.23);
    box('root', 0.06, 0.06, 0.06, dark, 0.08, 1.4, -0.23);
    box('root', 0.32, 0.05, 0.15, main, 0, 1.05, -0.23);
  }

  // ---------------------------------------------------------------- Arme
  for (const side of ['armL', 'armR']) {
    box(side, 0.17 * AW, 0.48, 0.2, sleeve, 0, -0.22, 0);
    box(side, 0.175 * AW, 0.06, 0.205, of === 1 ? shade(main, 0.82) : shade(sleeve, 0.88), 0, -0.44, 0);
    box(side, 0.15 * AW, 0.13, 0.17, hand, 0, -0.535, 0);
    if (of === 1) box(side, 0.172 * AW, 0.04, 0.202, reflect, 0, -0.3, 0);
  }

  // ---------------------------------------------------------------- Kopf
  const H = 'head';
  box(H, 0.42, 0.42, 0.42, skin, 0, 0.21, 0);
  box(H, 0.05, 0.09, 0.08, shade(skin, 0.9), -0.235, 0.2, 0); // Ohren
  box(H, 0.05, 0.09, 0.08, shade(skin, 0.9), 0.235, 0.2, 0);
  // Gesicht (Vorderseite +z)
  const fz = 0.212;
  for (const sx of [-1, 1]) {
    box(H, 0.085, 0.065, 0.01, hex('#f5f5f0'), sx * 0.09, 0.235, fz);
    box(H, 0.04, 0.065, 0.012, eyeC, sx * 0.09 + sx * -0.02, 0.235, fz + 0.001);
    box(H, 0.02, 0.025, 0.014, hex('#111111'), sx * 0.09 + sx * -0.02, 0.235, fz + 0.002);
    box(H, 0.095, 0.025, 0.012, shade(hairC, 0.9), sx * 0.09, 0.295, fz); // Augenbrauen
  }
  box(H, 0.06, 0.07, 0.04, shade(skin, 0.92), 0, 0.17, fz + 0.01); // Nase
  box(H, 0.11, 0.025, 0.01, hex('#8a3b32'), 0, 0.095, fz);

  // Bart
  const bd = L.bd;
  if (bd === 1) box(H, 0.17, 0.04, 0.02, hairC, 0, 0.13, fz + 0.01);
  else if (bd === 2) {
    box(H, 0.42, 0.12, 0.03, hairC, 0, 0.06, fz + 0.005);
    box(H, 0.03, 0.2, 0.36, hairC, -0.213, 0.1, 0.02);
    box(H, 0.03, 0.2, 0.36, hairC, 0.213, 0.1, 0.02);
    box(H, 0.17, 0.04, 0.02, hairC, 0, 0.13, fz + 0.015);
    box(H, 0.26, 0.06, 0.04, hairC, 0, -0.02, 0.17);
    box(H, 0.11, 0.025, 0.012, hex('#8a3b32'), 0, 0.095, fz + 0.022);
  } else if (bd === 3) {
    box(H, 0.12, 0.12, 0.03, hairC, 0, 0.02, fz + 0.005);
    box(H, 0.17, 0.04, 0.02, hairC, 0, 0.13, fz + 0.01);
  } else if (bd === 4) {
    const st = mix(skin, hairC, 0.35);
    box(H, 0.42, 0.11, 0.012, st, 0, 0.055, fz);
    box(H, 0.11, 0.025, 0.012, hex('#8a3b32'), 0, 0.095, fz + 0.004);
  }

  // Haare (unter der Kopfbedeckung sieht man Seiten und Hinterkopf)
  const hs = L.h;
  const hair = (w, h, d, x, y, z, f = 1) => box(H, w, h, d, f === 1 ? hairC : shade(hairC, f), x, y, z);
  if (hs >= 1) {
    if (hs !== 4) hair(0.44, 0.08, 0.44, 0, 0.45, 0); // Scheitel
    if (hs === 1 || hs === 3 || hs === 6) {
      hair(0.44, 0.24, 0.05, 0, 0.32, -0.205);
      hair(0.03, 0.12, 0.3, -0.213, 0.36, -0.05);
      hair(0.03, 0.12, 0.3, 0.213, 0.36, -0.05);
      hair(0.44, 0.06, 0.03, 0, 0.41, 0.205, 1.05); // Pony
    }
    if (hs === 2) {
      hair(0.44, 0.5, 0.06, 0, 0.18, -0.21);
      hair(0.04, 0.4, 0.34, -0.22, 0.22, -0.04);
      hair(0.04, 0.4, 0.34, 0.22, 0.22, -0.04);
      hair(0.44, 0.07, 0.03, 0, 0.405, 0.205, 1.05);
    }
    if (hs === 3) {
      hair(0.1, 0.08, 0.08, 0, 0.32, -0.26, 0.8); // Haargummi
      hair(0.11, 0.3, 0.1, 0, 0.12, -0.27);
    }
    if (hs === 4) {
      hair(0.1, 0.16, 0.46, 0, 0.5, -0.01);
      hair(0.44, 0.18, 0.04, 0, 0.32, -0.205, 0.85);
    }
    if (hs === 5) {
      hair(0.46, 0.12, 0.46, 0, 0.46, 0);
      hair(0.46, 0.3, 0.06, 0, 0.3, -0.21);
      for (const [x, z] of [[-0.16, 0.12], [0.14, 0.1], [0, -0.15], [-0.18, -0.12], [0.17, -0.14], [0.02, 0.16]]) hair(0.12, 0.08, 0.12, x, 0.53, z, 1.08);
      hair(0.04, 0.2, 0.36, -0.22, 0.32, -0.03);
      hair(0.04, 0.2, 0.36, 0.22, 0.32, -0.03);
    }
    if (hs === 6) hair(0.18, 0.14, 0.14, 0, 0.42, -0.26); // Dutt
  }

  // Brille
  if (L.gl === 1) {
    box(H, 0.44, 0.05, 0.44, dark, 0, 0.24, 0);
    box(H, 0.13, 0.1, 0.03, hex('#ffb74d'), -0.09, 0.24, fz + 0.015);
    box(H, 0.13, 0.1, 0.03, hex('#ffb74d'), 0.09, 0.24, fz + 0.015);
  } else if (L.gl === 2) {
    for (const sx of [-1, 1]) {
      box(H, 0.12, 0.018, 0.012, dark, sx * 0.09, 0.28, fz + 0.012);
      box(H, 0.12, 0.018, 0.012, dark, sx * 0.09, 0.19, fz + 0.012);
      box(H, 0.018, 0.1, 0.012, dark, sx * 0.145, 0.235, fz + 0.012);
      box(H, 0.018, 0.1, 0.012, dark, sx * 0.035, 0.235, fz + 0.012);
      box(H, 0.012, 0.02, 0.22, dark, sx * 0.215, 0.26, 0.1);
    }
  }

  // Kopfbedeckung
  let lamp = null;
  if (L.hg === 0 || L.hg === 1) {
    box(H, 0.47, 0.17, 0.47, headC, 0, 0.5, 0);
    box(H, 0.4, 0.05, 0.4, shade(headC, 1.05), 0, 0.6, 0);
    box(H, 0.08, 0.04, 0.44, shade(headC, 0.92), 0, 0.63, 0); // Grat
    box(H, 0.53, 0.035, 0.53, shade(headC, 0.95), 0, 0.42, 0.02); // Krempe
    box(H, 0.44, 0.035, 0.08, shade(headC, 0.95), 0, 0.42, 0.29);
    if (L.hg === 0) {
      box(H, 0.14, 0.12, 0.06, dark, 0, 0.5, 0.25);
      lamp = MeshBuilder.CreateBox('lamp', { width: 0.1, height: 0.08, depth: 0.02 }, scene);
      lamp.position.set(0, 0.5, 0.285);
      lamp.material = mats.glow;
      lamp.parent = nodes.head;
      lamp.isPickable = false;
      box(H, 0.48, 0.03, 0.48, dark, 0, 0.455, 0); // Lampenband
    }
  } else if (L.hg === 2) {
    box(H, 0.46, 0.17, 0.46, headC, 0, 0.5, 0);
    box(H, 0.47, 0.07, 0.47, shade(headC, 0.8), 0, 0.42, 0);
    box(H, 0.11, 0.1, 0.11, mix(headC, hex('#ffffff'), 0.5), 0, 0.62, 0);
  } else if (L.hg === 3) {
    box(H, 0.45, 0.12, 0.45, headC, 0, 0.47, 0);
    box(H, 0.38, 0.03, 0.18, shade(headC, 0.85), 0, 0.42, 0.29);
    box(H, 0.06, 0.03, 0.06, shade(headC, 0.7), 0, 0.545, 0);
  }

  // ---------------------------------------------------------------- Werkzeug (Spitzhacke in der rechten Hand)
  box('armR', 0.05, 0.05, 0.72, hex('#7a5230'), 0, -0.55, 0.28);
  const toolMat = new StandardMaterial(name + '_tool', scene);
  toolMat.diffuseColor = hex('#888888');
  toolMat.specularColor = new Color3(0.35, 0.35, 0.35);
  // Kopf der Spitzhacke: Mittelstück + zwei zum Griff hin gebogene Spitzen
  const tp = [
    [0.08, 0.1, 0.1, 0, -0.55, 0.62, 0],
    [0.065, 0.22, 0.07, 0, -0.42, 0.6, -0.4],
    [0.065, 0.22, 0.07, 0, -0.68, 0.6, 0.4],
    [0.04, 0.08, 0.05, 0, -0.32, 0.555, -0.75],
    [0.04, 0.08, 0.05, 0, -0.78, 0.555, 0.75],
  ].map(([w, h, d, x, y, z, rx]) => {
    const b = MeshBuilder.CreateBox('th', { width: w, height: h, depth: d }, scene);
    b.position.set(x, y, z);
    b.rotation.x = rx;
    return b;
  });
  const toolHead = Mesh.MergeMeshes(tp, true, true);
  toolHead.name = name + '_toolHead';
  toolHead.material = toolMat;
  toolHead.parent = nodes.armR;
  toolHead.isPickable = false;

  // ---------------------------------------------------------------- verschmelzen
  const meshes = [toolHead];
  if (lamp) meshes.push(lamp);
  for (const [g, list] of groups) {
    if (!list.length) continue;
    const m = Mesh.MergeMeshes(list, true, true);
    m.name = name + '_' + g;
    m.material = mats.body;
    m.hasVertexAlpha = false;
    m.isPickable = false;
    m.parent = nodes[g];
    meshes.push(m);
  }

  return {
    ...nodes,
    meshes,
    toolMat,
    setToolColor(h) {
      toolMat.diffuseColor = hex(h);
    },
    dispose() {
      for (const m of meshes) m.dispose();
      toolMat.dispose();
      for (const k of ['legL', 'legR', 'head', 'armR', 'armL']) nodes[k].dispose();
      root.dispose();
    },
  };
}

/** Lauf-/Abbau-Animation (gemeinsam für Mitspieler und Vorschau) */
export function animateAvatar(av, walk, walkAmt, armSwing, pitch = 0) {
  av.legL.rotation.x = Math.sin(walk) * walkAmt;
  av.legR.rotation.x = -Math.sin(walk) * walkAmt;
  av.armL.rotation.x = -Math.sin(walk) * walkAmt * 0.7;
  av.armR.rotation.x = armSwing;
  av.head.rotation.x = pitch;
}
