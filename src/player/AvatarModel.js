/**
 * Spielfigur (Bergarbeiter im Voxel-Stil) aus einem „Look“ – gemeinsam genutzt von den
 * Mitspieler-Avataren und der Vorschau im Charakter-Editor.
 *
 * Der Look ist ein kleines Objekt mit Indizes in die Listen unten. Er wird im Profil
 * gespeichert, beim Beitreten an den Host geschickt und an alle Mitspieler verteilt.
 * Handgemalter Klötzchen-Stil wie bei den Tieren: ein Texturblatt je Figur und je Körperteil EIN Netz –
 * so kostet eine Figur nur wenige Draw-Calls.
 */
import { MeshBuilder, StandardMaterial, Color3, TransformNode, Mesh } from '../core/babylon.js';
import { buildPainted } from './AvatarPaint.js';
import { armorParts, coveredLook, sanitizeWorn } from './AvatarArmor.js';
import { hasPainted, paintedMesh, registerPainted } from './PaintedTools.js';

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
  // gezähmter Begleiter (Art aus Animals.js), geht dem Haustier vor
  if (typeof raw.tp === 'string' && /^[a-z]{2,20}$/.test(raw.tp)) out.tp = raw.tp;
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

const toRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** Farbe heller/dunkler bzw. zwei Farben mischen */
const tone = (h, f) => toHex(toRgb(h).map((v) => v * f));
const blend = (a, b, t) => toHex(toRgb(a).map((v, i) => v + (toRgb(b)[i] - v) * t));

/** Gelenke der Figur: Hüfte, Schultern und Hals (m über dem Boden) */
const JOINT = { leg: 0.64, arm: 1.1, head: 1.14 };

/**
 * Alle Klötze der Figur, je bewegliches Körperteil eine Gruppe (Koordinaten relativ zum Gelenk, Blick nach +z).
 * Kurze, kräftige Beine und ein großer Kopf – Charakter-Entwurf B.
 */
function avatarParts(look, main, worn) {
  const L = coveredLook(look, worn);
  const O = LOOK_OPTIONS;
  const c2 = O.color2[L.c2],
    skin = O.skin[L.sk],
    hairC = O.hairColor[L.hc],
    headC = O.headColor[L.gc],
    eyeC = O.eyes[L.ey];
  const of = L.of;
  const leather = '#5a3a28',
    dark = '#2f333b',
    metal = '#c3cad2',
    reflect = '#dfe7ed';
  const W = [1, 0.88, 1.14][L.b]; // Statur: Breite von Rumpf und Beinen
  const A = [1, 0.9, 1.14][L.b];

  // Kleidung je Outfit: Hemd, Hose, Stiefel, Handschuhe
  const shirt = of === 1 || of === 3 ? main : c2;
  const pants = of === 0 || of === 3 ? main : of === 1 ? tone(c2, 0.75) : '#3d4a5c';
  const boot = of === 3 ? '#d9dde2' : '#5b3b28';
  const glove = of === 3 ? '#e8eaed' : of === 2 ? '#c9803a' : leather;

  const groups = new Map(['root', 'legL', 'legR', 'head', 'armR', 'armL', 'stick'].map((k) => [k, []]));
  const box = (g, w, h, d, col, x, y, z, o) => groups.get(g).push([w, h, d, x, y, z, col, o]);

  // ---------------------------------------------------------------- Beine & Stiefel
  for (const g of ['legL', 'legR']) {
    const lw = 0.262 * W;
    box(g, lw, 0.42, 0.28, pants, 0, -0.21, 0, of === 0 ? { kind: 'cloth', d: 'knee', dc: tone(main, 1.18) } : { kind: 'cloth', d: of === 3 ? 'rings' : of === 2 ? 'band' : 'knee' });
    box(g, lw + 0.03, 0.09, 0.32, tone(boot, 1.32), 0, -0.44, 0, { kind: 'leather', d: 'flap', b: 0.016 });
    box(g, lw + 0.012, 0.13, 0.37, boot, 0, -0.545, 0.03, { kind: 'leather', d: 'laces', b: 0.018 });
    box(g, lw + 0.03, 0.035, 0.395, tone(boot, 0.52), 0, -0.6225, 0.032, { kind: 'leather' });
  }

  // ---------------------------------------------------------------- Rumpf
  const tw = 0.56 * W,
    fz = 0.16;
  const R = 'root';
  box(R, tw, 0.42, 0.32, shirt, 0, 0.93, 0, { kind: 'cloth', d: of === 1 ? 'zip' : of === 3 ? 'rings' : 'collar', skin });
  box(R, tw + 0.012, 0.13, 0.33, pants, 0, 0.675, 0, { kind: 'cloth', d: 'hips' });
  box(R, tw + 0.03, 0.075, 0.35, of === 3 ? '#aab3bd' : leather, 0, 0.755, 0, { kind: 'leather' });
  box(R, 0.13, 0.1, 0.03, metal, 0, 0.755, 0.18, { kind: 'plate', d: 'buckle' });
  if (worn?.chest) {
    // die Rüstung ersetzt, was über dem Hemd getragen wird
  } else if (of === 0) {
    // Latzhose: Latz mit Tasche, Träger über die Schultern, Metallschnallen
    box(R, tw * 0.68, 0.24, 0.035, main, 0, 0.905, fz + 0.012, { kind: 'cloth', d: 'bib' });
    box(R, tw * 0.6, 0.2, 0.03, main, 0, 0.88, -fz - 0.01, { kind: 'cloth' });
    for (const s of [-1, 1]) {
      const x = s * tw * 0.28;
      box(R, 0.078, 0.17, 0.03, tone(main, 0.9), x, 1.07, fz + 0.008, { kind: 'cloth' });
      box(R, 0.078, 0.025, 0.35, tone(main, 0.95), x, 1.148, 0, { kind: 'cloth' });
      box(R, 0.078, 0.2, 0.03, tone(main, 0.9), x, 1.055, -fz - 0.008, { kind: 'cloth' });
      box(R, 0.09, 0.075, 0.03, '#d8b04a', x, 1.005, fz + 0.03, { kind: 'plate', d: 'buckle' });
    }
  } else if (of === 1) {
    // Arbeitsjacke: Kragen, Saum, Reflexstreifen
    box(R, tw + 0.03, 0.06, 0.36, reflect, 0, 0.845, 0, { kind: 'plate' });
    box(R, tw * 0.62, 0.075, 0.34, tone(main, 0.82), 0, 1.15, 0.01, { kind: 'cloth', st: 1 });
  } else if (of === 2) {
    // Warnweste über dem Hemd
    box(R, tw + 0.03, 0.35, 0.355, main, 0, 0.965, 0, { kind: 'cloth', d: 'vest', dc: c2 });
  } else {
    // Raumanzug: Brustgerät, Schläuche, Halsring
    box(R, tw * 0.72, 0.22, 0.05, '#eceff1', 0, 0.965, fz + 0.02, { kind: 'plate', d: 'chest', k: 1.4 });
    box(R, tw * 0.86, 0.07, 0.4, metal, 0, 1.145, 0, { kind: 'plate' });
    for (const s of [-1, 1]) box(R, 0.045, 0.2, 0.045, dark, s * tw * 0.42, 0.97, fz + 0.015, { kind: 'cloth', d: 'rings' });
  }
  // Werkzeugtasche am Gürtel
  if (of !== 3 && !worn?.chest) {
    box(R, 0.13, 0.17, 0.08, tone(leather, 1.18), -tw * 0.34, 0.665, 0.195, { kind: 'leather', d: 'flap' });
    box(R, 0.14, 0.055, 0.09, tone(leather, 0.92), -tw * 0.34, 0.735, 0.197, { kind: 'leather' });
  }

  // ---------------------------------------------------------------- Rücken
  if (L.bp === 1) {
    const bag = '#8a6236';
    box(R, tw * 0.8, 0.4, 0.18, bag, 0, 0.93, -0.27, { kind: 'leather', d: 'flap', b: 0.02 });
    box(R, tw * 0.84, 0.13, 0.2, tone(bag, 0.8), 0, 1.09, -0.275, { kind: 'leather', d: 'flap', b: 0.02 });
    box(R, tw * 0.52, 0.17, 0.07, tone(bag, 1.15), 0, 0.85, -0.385, { kind: 'leather', d: 'flap' });
    for (const s of [-1, 1]) box(R, 0.045, 0.16, 0.025, '#d8b04a', s * tw * 0.22, 1.03, -0.375, { kind: 'plate' });
    box(R, tw * 0.94, 0.12, 0.13, '#4f6f8f', 0, 1.215, -0.265, { kind: 'cloth', st: 1, b: 0.03 }); // Schlafrolle
  } else if (L.bp === 2) {
    for (const s of [-1, 1]) {
      box(R, 0.17, 0.44, 0.17, '#dfe4e9', s * 0.1, 0.94, -0.265, { kind: 'plate', b: 0.03 });
      box(R, 0.1, 0.06, 0.1, dark, s * 0.1, 1.19, -0.265, { kind: 'plate' });
    }
    box(R, 0.4, 0.055, 0.19, main, 0, 1.03, -0.265, { kind: 'plate' });
    box(R, 0.4, 0.055, 0.19, main, 0, 0.83, -0.265, { kind: 'plate' });
    box(R, 0.26, 0.04, 0.04, '#d8453c', 0, 1.225, -0.265, { kind: 'plate' });
  }
  if (L.bp && of !== 0 && of !== 3 && !worn?.chest) for (const s of [-1, 1]) box(R, 0.07, 0.34, 0.025, tone(leather, 0.95), s * tw * 0.36, 0.98, fz + 0.022, { kind: 'leather', d: 'flap' });

  // ---------------------------------------------------------------- Arme
  for (const g of ['armL', 'armR']) {
    if (of === 1 || of === 3) {
      box(g, 0.2 * A, 0.37, 0.25, shirt, 0, -0.165, 0, { kind: 'cloth', d: of === 3 ? 'rings' : 'band' });
    } else {
      // kurze Ärmel mit Umschlag, freier Unterarm
      box(g, 0.2 * A, 0.2, 0.25, shirt, 0, -0.08, 0, { kind: 'cloth' });
      box(g, 0.216 * A, 0.055, 0.268, tone(shirt, 1.12), 0, -0.185, 0, { kind: 'cloth', st: 2 });
      box(g, 0.17 * A, 0.16, 0.2, skin, 0, -0.275, 0, { kind: 'person' });
    }
    box(g, 0.212 * A, 0.07, 0.248, tone(glove, 1.2), 0, -0.375, 0, { kind: 'leather', d: 'flap' });
    box(g, 0.196 * A, 0.15, 0.226, glove, 0, -0.475, 0.004, { kind: 'leather', b: 0.02 });
    box(g, 0.07, 0.09, 0.05, tone(glove, 1.08), g === 'armL' ? 0.06 : -0.06, -0.45, 0.13, { kind: 'leather' }); // Daumen
  }

  // ---------------------------------------------------------------- Kopf
  const H = 'head',
    hw = 0.54,
    hh = 0.5,
    hf = hw / 2;
  const hat = L.hg !== 4; // auch unter einem Helm der Rüstung (-1)
  const stub = L.bd === 4 ? { sb: hairC } : {};
  box(H, hw, hh, hw, skin, 0, 0.25, 0, { kind: 'person', ey: eyeC, br: L.h === 0 && L.hc > 7 ? '#5a4030' : hairC, k: 1.9, b: 0.014, ...stub });
  box(H, 0.105, 0.08, 0.06, tone(skin, 0.95), 0, 0.187, hf + 0.024, { kind: 'person', b: 0.014 }); // Nase
  for (const s of [-1, 1]) box(H, 0.06, 0.13, 0.11, tone(skin, 0.93), s * (hf + 0.02), 0.225, -0.01, { kind: 'person' });

  const hr = { kind: 'hair' };
  const hair = (w, h, d, x, y, z, f = 1, o = hr) => box(H, w, h, d, f === 1 ? hairC : tone(hairC, f), x, y, z, o);

  // Bart (der Mund bleibt frei)
  if (L.bd === 1 || L.bd === 2 || L.bd === 3) {
    hair(0.24, 0.05, 0.035, 0, 0.152, hf + 0.014, 0.95);
    for (const s of [-1, 1]) hair(0.055, 0.075, 0.03, s * 0.125, 0.125, hf + 0.012, 0.95);
  }
  if (L.bd === 2) {
    hair(hw + 0.04, 0.075, 0.07, 0, 0.025, hf - 0.012);
    hair(0.36, 0.06, 0.09, 0, -0.035, hf - 0.02, 0.9);
    for (const s of [-1, 1]) {
      hair(0.115, 0.17, 0.04, s * 0.215, 0.085, hf + 0.002);
      hair(0.045, 0.3, 0.26, s * (hf + 0.005), 0.13, 0.13);
    }
  } else if (L.bd === 3) {
    hair(0.18, 0.08, 0.05, 0, 0.022, hf + 0.004);
    hair(0.12, 0.07, 0.06, 0, -0.04, hf - 0.01, 0.92);
  }

  // Frisur: Seiten und Hinterkopf sieht man auch unter dem Helm, die Oberseite nur ohne
  const hs = L.h;
  if (hs >= 1) {
    const top = (h = 0.1) => {
      if (!hat) hair(hw + 0.05, h, hw + 0.05, 0, hh + h / 2 - 0.02, -0.005);
    };
    const back = (h) => hair(hw + 0.045, h, 0.07, 0, hh - h / 2, -hf - 0.008);
    const sides = (h, d, z) => {
      for (const s of [-1, 1]) hair(0.05, h, d, s * (hf + 0.006), hh - h / 2, z);
    };
    const fringe = (list) => {
      for (const [x, w, h] of list) hair(w, h, 0.05, x, hh - h / 2 + 0.01, hf + 0.01, 1.05);
    };
    if (hs === 1) {
      top();
      back(0.34);
      sides(0.2, 0.42, -0.08);
      sides(0.27, 0.07, 0.1);
      fringe([[-0.18, 0.19, 0.1], [0.01, 0.2, 0.075], [0.19, 0.18, 0.115]]);
      if (!hat) for (const [x, z, w, r] of [[-0.12, 0.13, 0.2, 0.1], [0.12, 0.05, 0.22, -0.12], [-0.06, -0.13, 0.24, 0.06]]) hair(w, 0.07, 0.22, x, hh + 0.09, z, 1.06, { kind: 'hair', r: [0, 0, r] });
    } else if (hs === 2) {
      top();
      back(0.62);
      sides(0.58, 0.36, -0.1);
      sides(0.44, 0.08, 0.12);
      fringe([[-0.17, 0.2, 0.09], [0.13, 0.28, 0.07]]);
    } else if (hs === 3) {
      top(0.085);
      back(0.36);
      sides(0.2, 0.4, -0.08);
      fringe([[-0.14, 0.26, 0.07], [0.14, 0.26, 0.095]]);
      box(H, 0.13, 0.07, 0.08, '#d8453c', 0, 0.36, -hf - 0.075, { kind: 'cloth' });
      hair(0.14, 0.2, 0.12, 0, 0.27, -hf - 0.1);
      hair(0.1, 0.18, 0.09, 0, 0.1, -hf - 0.1, 0.92);
    } else if (hs === 4) {
      for (const [h, d, z] of hat ? [] : [[0.2, 0.17, 0.2], [0.27, 0.19, 0.03], [0.24, 0.19, -0.15]]) hair(0.12, h, d, 0, hh + h / 2 - 0.03, z, 1.06);
      hair(0.13, 0.26, 0.07, 0, 0.38, -hf - 0.012);
      for (const s of [-1, 1]) box(H, 0.02, 0.17, 0.42, blend(skin, hairC, 0.42), s * (hf + 0.002), 0.41, -0.05, { kind: 'hair' }); // rasierte Seiten
    } else if (hs === 5) {
      top(0.12);
      back(0.42);
      sides(0.34, 0.46, -0.05);
      const curl = (x, y, z, f) => hair(0.17, 0.13, 0.17, x, y, z, f, { kind: 'hair', b: 0.03 });
      if (!hat) for (const [x, z, f] of [[-0.2, 0.19, 1.1], [0, 0.21, 1], [0.2, 0.18, 1.12], [-0.21, 0, 1], [0.02, 0.02, 1.12], [0.21, 0, 0.96], [-0.18, -0.19, 1.1], [0.02, -0.2, 0.98], [0.2, -0.19, 1.08]]) curl(x, hh + 0.12, z, f);
      for (const s of [-1, 1]) for (const [y, z, f] of [[0.37, 0.12, 1.08], [0.24, 0, 1], [0.36, -0.14, 1.1], [0.2, -0.19, 0.95]]) curl(s * (hf + 0.02), y, z, f);
    } else if (hs === 6) {
      top(0.085);
      back(0.34);
      sides(0.18, 0.42, -0.07);
      fringe([[-0.13, 0.28, 0.065], [0.15, 0.24, 0.065]]);
      hair(0.24, 0.2, 0.2, 0, hat ? 0.32 : 0.5, -hf - 0.08, 1.05, { kind: 'hair', b: 0.03 });
      box(H, 0.17, 0.05, 0.05, '#e0b04a', 0, hat ? 0.32 : 0.5, -hf + 0.005, { kind: 'cloth' });
    }
  }

  // Brille
  if (L.gl === 1) {
    box(H, hw + 0.05, 0.05, hw + 0.05, dark, 0, 0.27, 0, { kind: 'leather' });
    for (const s of [-1, 1]) {
      box(H, 0.2, 0.16, 0.05, '#4a4f58', s * 0.115, 0.27, hf + 0.03, { kind: 'plate' });
      box(H, 0.145, 0.105, 0.03, '#ffb33c', s * 0.115, 0.27, hf + 0.052, { kind: 'lens' });
    }
  } else if (L.gl === 2) {
    for (const s of [-1, 1]) {
      for (const y of [0.205, 0.335]) box(H, 0.17, 0.02, 0.025, dark, s * 0.115, y, hf + 0.024, { kind: 'plate' });
      for (const x of [0.04, 0.19]) box(H, 0.02, 0.15, 0.025, dark, s * x, 0.27, hf + 0.024, { kind: 'plate' });
      box(H, 0.018, 0.025, 0.24, dark, s * (hf + 0.012), 0.31, 0.16, { kind: 'plate' });
    }
    box(H, 0.06, 0.02, 0.025, dark, 0, 0.29, hf + 0.024, { kind: 'plate' });
  }

  // Kopfbedeckung
  const pl = { kind: 'plate', b: 0.018 };
  if (L.hg === 0 || L.hg === 1) {
    box(H, 0.66, 0.05, 0.68, tone(headC, 0.94), 0, 0.465, 0.02, pl); // Krempe
    box(H, 0.5, 0.035, 0.1, tone(headC, 0.9), 0, 0.455, 0.39, pl);
    box(H, 0.605, 0.15, 0.605, headC, 0, 0.56, 0, pl);
    box(H, 0.48, 0.07, 0.48, tone(headC, 1.04), 0, 0.665, 0, pl);
    box(H, 0.13, 0.055, 0.6, tone(headC, 0.9), 0, 0.7, 0, pl); // Grat
    if (L.hg === 0) {
      box(H, 0.62, 0.05, 0.62, '#4b3a2c', 0, 0.525, 0, { kind: 'leather' }); // Lampenband
      box(H, 0.23, 0.2, 0.09, '#4a4f58', 0, 0.585, 0.335, { kind: 'plate', b: 0.02 });
      box(H, 0.15, 0.13, 0.03, '#ffe9a0', 0, 0.585, 0.385, { kind: 'lamp', glow: true });
    } else {
      for (const s of [-1, 1]) box(H, 0.06, 0.06, 0.46, tone(headC, 0.9), s * 0.17, 0.655, 0, pl);
      box(H, 0.12, 0.09, 0.02, '#f4f6f8', 0, 0.57, 0.308, { kind: 'plate' });
    }
  } else if (L.hg === 2) {
    // Strickmütze mit Umschlag und Bommel
    box(H, 0.6, 0.16, 0.6, headC, 0, 0.56, 0, { kind: 'cloth', d: 'rings', b: 0.03 });
    box(H, 0.5, 0.07, 0.5, tone(headC, 0.95), 0, 0.665, 0, { kind: 'cloth', b: 0.02 });
    box(H, 0.62, 0.11, 0.62, tone(headC, 0.78), 0, 0.455, 0, { kind: 'cloth', st: 2, b: 0.02 });
    box(H, 0.17, 0.15, 0.17, blend(headC, '#ffffff', 0.55), 0, 0.765, 0, { kind: 'wool', b: 0.03, sl: 0.06 });
  } else if (L.hg === 3) {
    box(H, 0.6, 0.13, 0.6, headC, 0, 0.52, 0, { kind: 'cloth', st: 1, b: 0.02 });
    box(H, 0.5, 0.07, 0.5, tone(headC, 1.04), 0, 0.615, -0.01, { kind: 'cloth', b: 0.02 });
    box(H, 0.5, 0.035, 0.26, tone(headC, 0.8), 0, 0.465, 0.4, { kind: 'cloth' });
    box(H, 0.07, 0.03, 0.07, tone(headC, 0.7), 0, 0.66, -0.01, { kind: 'cloth' });
    box(H, 0.16, 0.09, 0.02, blend(headC, '#ffffff', 0.75), 0, 0.535, 0.306, { kind: 'cloth', st: 1 });
  }

  // Werkzeugstiel in der rechten Hand
  box('stick', 0.055, 0.055, 0.78, '#8a5a32', 0, -0.48, 0.27, { kind: 'leather', stiel: 1 });
  if (worn) armorParts(box, worn, { tw, lw: 0.262 * W, A, pack: L.bp > 0 });
  return groups;
}

/**
 * Figur bauen. Rückgabe: Knoten für die Animation (root, head, armR, armL, legL, legR),
 * das Werkzeug-Material und dispose().
 * @param {import('@babylonjs/core').Scene} scene
 * @param {object} lookRaw  gespeicherter Look (Kurzschlüssel)
 * @param {string} colorHex Spielerfarbe (Hauptfarbe der Kleidung)
 * @param {{ tool?:boolean, sheet?:object, worn?:object }} opts  tool: mit Spitzhacke · sheet: Auflösung des Texturblatts (siehe paintSheet) ·
 *   worn: angelegte Rüstung und Waffe (siehe AvatarArmor.js)
 */
export function buildAvatar(scene, lookRaw, colorHex = '#ffb347', name = 'avatar', { tool = true, sheet = {}, worn: wornRaw = null } = {}) {
  const L = sanitizeLook(lookRaw),
    worn = sanitizeWorn(wornRaw);
  const W = [1, 0.88, 1.14][L.b],
    A = [1, 0.9, 1.14][L.b];
  const groups = avatarParts(L, /^#[0-9a-f]{6}$/i.test(colorHex) ? colorHex : '#ffb347', worn);
  if (!tool) groups.delete('stick');
  const painted = buildPainted(scene, name, groups, worn ? { max: 1024, ...sheet } : sheet);

  const nodes = {};
  const root = (nodes.root = new TransformNode(name, scene));
  const ax = 0.28 * W + 0.1 * A + 0.004;
  for (const [key, x, y] of [['legL', -0.138 * W, JOINT.leg], ['legR', 0.138 * W, JOINT.leg], ['head', 0, JOINT.head], ['armR', ax, JOINT.arm], ['armL', -ax, JOINT.arm]]) {
    const n = new TransformNode(name + '_' + key + 'J', scene);
    n.parent = root;
    n.position.set(x, y, 0);
    nodes[key] = n;
  }
  const meshes = [];
  for (const [g, list] of painted.meshes)
    for (const m of list) {
      m.parent = nodes[g] || nodes.armR;
      meshes.push(m);
    }

  // Kopf der Spitzhacke: Mittelstück + zwei zum Griff hin gebogene Spitzen, eingefärbt nach Werkzeugstufe
  const toolParts = [];
  const toolMat = new StandardMaterial(name + '_tool', scene);
  toolMat.diffuseColor = Color3.FromHexString('#888888');
  toolMat.specularColor = new Color3(0.35, 0.35, 0.35);
  if (tool) {
    const tp = [
      [0.09, 0.11, 0.11, 0, -0.48, 0.64, 0],
      [0.07, 0.24, 0.08, 0, -0.34, 0.615, -0.4],
      [0.07, 0.24, 0.08, 0, -0.62, 0.615, 0.4],
      [0.045, 0.09, 0.055, 0, -0.23, 0.565, -0.75],
      [0.045, 0.09, 0.055, 0, -0.73, 0.565, 0.75],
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
    meshes.push(toolHead);
    toolParts.push(toolHead, ...painted.meshes.get('stick'));
  }

  // Waffe des Abenteuermodus: Das Bild lädt nach, bis dahin ist die Hand leer
  let weapon = null,
    gone = false,
    armed = true;
  const show = () => {
    weapon?.setEnabled(armed);
    for (const m of toolParts) m.setEnabled(!weapon || !armed);
  };
  if (worn?.weapon) {
    const art = 'w_' + worn.weapon,
      make = () => {
        if (gone) return;
        weapon = holdWeapon(scene, art, worn.weapon.split('_')[1]);
        weapon.parent = nodes.armR;
        meshes.push(...weapon.getChildMeshes());
        show();
      };
    if (hasPainted(art)) make();
    else registerPainted(art, `${import.meta.env?.BASE_URL ?? '/'}assets/adventure/hand/${worn.weapon}.webp`).then(make, () => {});
  }

  return {
    ...nodes,
    meshes,
    toolMat,
    light: painted.light,
    setToolColor(h) {
      toolMat.diffuseColor = Color3.FromHexString(h);
    },
    /** Waffe (true) oder Werkzeug (false) in der Hand */
    setArmed(on) {
      if (on === armed) return;
      armed = on;
      show();
    },
    dispose() {
      gone = true;
      for (const m of meshes) m.dispose();
      weapon?.dispose();
      painted.dispose();
      toolMat.dispose();
      for (const k of ['legL', 'legR', 'head', 'armR', 'armL']) nodes[k].dispose();
      root.dispose();
    },
  };
}

/** Haltung der Waffen: Größe, Griffhöhe (Anteil) und Neigung nach vorn */
const HOLD = {
  sword: { height: 0.98, thick: 0.02, round: 12, edge: 0.15, at: 0.13, tilt: 1.05 },
  heavy: { height: 1.14, thick: 0.034, round: 16, edge: 0.2, at: 0.2, tilt: 0.95 },
  dagger: { height: 0.62, thick: 0.016, round: 10, edge: 0.18, at: 0.18, tilt: 1.15 },
  bow: { height: 1.1, thick: 0.022, round: 6, step: 1, at: 0.5, tilt: 0.12 },
  staff: { height: 1.42, thick: 0.026, round: 6, at: 0.42, tilt: 0.1 },
};
function holdWeapon(scene, art, kind) {
  const { at, tilt, ...shape } = HOLD[kind] || HOLD.sword,
    holder = new TransformNode('waffe', scene),
    m = paintedMesh(scene, art, shape);
  m.parent = holder;
  m.isPickable = false;
  m.position.y = -shape.height * at;
  m.rotation.y = Math.PI / 2; // Schneide nach vorn
  holder.position.set(0, -0.475, 0.02);
  holder.rotation.x = tilt;
  return holder;
}

/** Lauf-/Abbau-Animation (gemeinsam für Mitspieler und Vorschau) */
export function animateAvatar(av, walk, walkAmt, armSwing, pitch = 0) {
  av.legL.rotation.x = Math.sin(walk) * walkAmt;
  av.legR.rotation.x = -Math.sin(walk) * walkAmt;
  av.armL.rotation.x = -Math.sin(walk) * walkAmt * 0.7;
  av.armR.rotation.x = armSwing;
  av.head.rotation.x = pitch;
}
