/**
 * Mineralien (seit 0.17): Jedes Fundstück ist ein Einzelstück. Aus seiner Zahl entstehen Form, Farben, Muster, Leuchten,
 * Seltenheit, Gewicht und Name; gespeichert wird nur { s: Zahl, d: Fundtiefe, p: Planet }.
 *
 * Diese Datei rechnet nur (Host und Tests brauchen sie auch); gemalt wird in MineralView.js.
 */
import { hash3 } from '../Noise.js';

export const RARITY = [
  { name: 'Gewöhnlich', color: '#b9c6cf', worth: 1 },
  { name: 'Selten', color: '#4fc3f7', worth: 3 },
  { name: 'Kostbar', color: '#b388ff', worth: 8 },
  { name: 'Legendär', color: '#ffb347', worth: 24 },
];
/** Formen: So wachsen die Kristalle */
export const FORMS = ['prisms', 'cubes', 'geode', 'rose', 'grapes', 'spire', 'octa', 'fan'];
export const FORM_NAMES = { prisms: 'Kristallgruppe', cubes: 'Würfelstufe', geode: 'Druse', rose: 'Kristallrose', grapes: 'Traubenstufe', spire: 'Einzelkristall', octa: 'Doppelpyramiden', fan: 'Kristallfächer' };
/** Muster samt Beiwort für den Namen */
export const PATTERNS = {
  plain: '', bands: 'Gebänderter', zones: 'Verlaufender', spots: 'Gesprenkelter', veins: 'Geäderter', star: 'Gestirnter',
  swirl: 'Marmorierter', moss: 'Bemooster', rings: 'Beringter', frost: 'Bereifter', net: 'Genetzter',
};
const KEYS = Object.keys(PATTERNS);
const HEAD = ['Vel', 'Kor', 'Ast', 'Mir', 'Thal', 'Zyr', 'Ond', 'Lum', 'Fer', 'Gal', 'Nar', 'Pel', 'Rho', 'Sil', 'Tor', 'Ul', 'Xan', 'Bor', 'Cel', 'Dra', 'Eri', 'Hal', 'Ign', 'Jas', 'Kry', 'Mor', 'Opal', 'Quin', 'Sor', 'Vir'];
const MID = ['a', 'o', 'i', 'e', 'ar', 'or', 'en', 'al', 'ir', 'un', 'as', 'el', 'ur', 'am', 'is', 'ova'];
const TAIL = ['nit', 'dit', 'lit', 'rit', 'thit', 'mit', 'vit', 'xit', 'zit', 'phit', 'lith', 'konit'];

/** Farbe aus Farbton (0–1), Sättigung und Helligkeit */
export function hsl(h, s, l) {
  const f = (n) => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return '#' + [f(0), f(8), f(4)].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

const cache = new Map();
/** Alles über ein Fundstück aus seiner Zahl */
export function mineralOf(s) {
  s >>>= 0;
  let m = cache.get(s);
  if (m) return m;
  const r = (n) => hash3(n, 17, 5, s ^ 0x3a7f),
    pick = (l, n) => l[Math.floor(r(n) * l.length)];
  const q = r(1),
    rarity = q > 0.985 ? 3 : q > 0.88 ? 2 : q > 0.58 ? 1 : 0;
  const hue = r(2),
    // zweite Farbe: verwandt, gegenüber oder ein Drittel weiter
    hue2 = (hue + [0.07, 0.5, 0.33, -0.12, 0.18][Math.floor(r(3) * 5)] + 1) % 1,
    sat = rarity ? 0.6 + r(4) * 0.35 : 0.25 + r(4) * 0.5,
    lum = 0.42 + r(5) * 0.24;
  const pattern = rarity === 0 && r(6) < 0.3 ? 'plain' : KEYS[1 + Math.floor(r(7) * (KEYS.length - 1))];
  m = {
    s,
    rarity,
    form: pick(FORMS, 8),
    pattern,
    stem: pick(HEAD, 9) + pick(MID, 10) + pick(TAIL, 11),
    a: hsl(hue, sat, lum),
    b: hsl(hue2, Math.min(1, sat + 0.1), pattern === 'frost' ? 0.88 : r(12) < 0.5 ? 0.78 : 0.3),
    c: hsl((hue + 0.04) % 1, sat * 0.8, Math.min(0.92, lum + 0.3)),
    rock: pick(['#5b5560', '#6d6459', '#474d57', '#7a6f66', '#3b3a44', '#84807a'], 13),
    glow: rarity === 3 ? 0.55 + r(14) * 0.3 : rarity === 2 && r(15) < 0.6 ? 0.25 + r(14) * 0.3 : r(15) < 0.12 ? 0.3 : 0,
    /** wie eng das Muster liegt, und wohin es läuft */
    scale: 0.6 + r(16) * 1.2,
    turn: r(17) * Math.PI,
    count: 5 + Math.floor(r(18) * 7),
    tall: 0.8 + r(19) * 0.5,
    grams: Math.round((120 + r(20) ** 2 * 3800) * (1 + rarity * 0.4)),
  };
  if (cache.size > 600) cache.clear();
  cache.set(s, m);
  return m;
}

/** Zahl eines Fundstücks; bei tries > 1 das seltenste aus mehreren (wertvolle Verstecke) */
export function mineralSeed(base, tries = 1) {
  let best = 0,
    top = -1;
  for (let i = 0; i < tries; i++) {
    const s = Math.floor(hash3(base, i, 77, 0x51ab) * 4294967295) >>> 0,
      v = mineralOf(s).rarity;
    if (v > top) [best, top] = [s, v];
  }
  return best;
}

/** Verkaufswert in Credits: Seltenheit, Gewicht und Fundtiefe */
export function mineralWorth(f) {
  const m = mineralOf(f.s),
    deep = Math.max(0, f.d || 0) / 1000;
  return Math.round((900 + 260 * deep ** 2.2) * RARITY[m.rarity].worth * (0.7 + m.grams / 4000) * ({ ignis: 2, glacius: 3, nexaris: 4, vorago: 5 }[f.p] || 1));
}

// ------------------------------------------------------------------ Körper

/**
 * Netz eines Minerals: { pos, uv, idx, rock: ab diesem Dreieck Muttergestein }. Höhe etwa 1, steht auf y = 0.
 * Jede Fläche hat eigene Ecken, damit die Kanten scharf bleiben.
 */
export function mineralMesh(m) {
  const crystal = { pos: [], uv: [], idx: [] },
    stone = { pos: [], uv: [], idx: [] };
  const r = (n, k = 0) => hash3(n, k, 91, m.s ^ 0x77e1);
  /** Vieleck als Fächer; uvs je Ecke */
  const face = (o, pts, uvs) => {
    const n = o.pos.length / 3;
    pts.forEach((p, i) => (o.pos.push(...p), o.uv.push(...uvs[i])));
    for (let i = 1; i < pts.length - 1; i++) o.idx.push(n, n + i, n + i + 1);
  };
  /** Kristallsäule mit n Seiten von p in Richtung (Neigung lean, Drehung a) mit Spitze */
  const prism = (o, x, y, z, rad, len, lean, a, n, tip, u0 = 0) => {
    const up = [Math.sin(lean) * Math.cos(a), Math.cos(lean), Math.sin(lean) * Math.sin(a)],
      e = [Math.cos(lean) * Math.cos(a), -Math.sin(lean), Math.cos(lean) * Math.sin(a)],
      f = [-Math.sin(a), 0, Math.cos(a)];
    const at = (h, q, w) => [0, 1, 2].map((i) => [x, y, z][i] + up[i] * h + (e[i] * Math.cos(w) + f[i] * Math.sin(w)) * q);
    const body = len * (1 - tip);
    for (let i = 0; i < n; i++) {
      const w0 = (i / n) * Math.PI * 2,
        w1 = ((i + 1) / n) * Math.PI * 2,
        u = u0 + i / n;
      face(o, [at(0, rad * 0.92, w0), at(body, rad, w0), at(body, rad, w1), at(0, rad * 0.92, w1)], [[u, 0], [u, body], [u + 1 / n, body], [u + 1 / n, 0]]);
      face(o, [at(body, rad, w0), at(len, tip ? rad * 0.06 : 0, w0), at(body, rad, w1)], [[u, body], [u + 0.5 / n, len], [u + 1 / n, body]]);
    }
  };
  const box = (o, x, y, z, s, ry, rx) => {
    const [cy, sy, cx, sx] = [Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx)];
    const T = (a, b, c) => {
      const b2 = b * cx - c * sx,
        c2 = b * sx + c * cx;
      return [x + a * cy + c2 * sy, y + b2, z - a * sy + c2 * cy];
    };
    const h = s / 2;
    for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) {
      const c = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([p, q]) => T(...[0, 1, 2].map((i) => (n[i] + u[i] * p + v[i] * q) * h)));
      face(o, c, [[0, 0], [0, s * 1.6], [s * 1.6, s * 1.6], [s * 1.6, 0]]);
    }
  };
  /** Kugel aus wenigen Flächen, eingedellt (from/to: Höhenwinkel) */
  const ball = (o, x, y, z, rad, seed, rough, flat = 1, nu = 9, nv = 6) => {
    const at = (i, j) => {
      const a = (i / nu) * Math.PI * 2,
        b = (j / nv - 0.5) * Math.PI,
        q = rad * (1 - rough * r(seed + (i % nu) * 13, j));
      return [x + Math.cos(b) * Math.cos(a) * q, y + Math.sin(b) * q * flat, z + Math.cos(b) * Math.sin(a) * q];
    };
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) face(o, [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], [[i / nu, j / nv], [i / nu, (j + 1) / nv], [(i + 1) / nu, (j + 1) / nv], [(i + 1) / nu, j / nv]]);
  };
  const n = m.count,
    H = m.tall;
  let foot = 0.36;
  if (m.form === 'prisms')
    for (let i = 0; i < n; i++) {
      const a = r(i, 1) * 6.28,
        lean = i ? 0.18 + r(i, 2) * 0.55 : 0.05;
      prism(crystal, Math.cos(a) * 0.12 * (i ? 1 : 0), 0.08, Math.sin(a) * 0.12 * (i ? 1 : 0), i ? 0.06 + r(i, 3) * 0.06 : 0.13, (i ? 0.35 + r(i, 4) * 0.4 : 0.85) * H, lean, a, 6, 0.24, r(i, 5));
    }
  else if (m.form === 'cubes')
    for (let i = 0; i < n; i++) {
      const a = r(i, 1) * 6.28,
        s = i ? 0.16 + r(i, 2) * 0.2 : 0.42,
        d = i ? 0.12 + r(i, 3) * 0.16 : 0;
      box(crystal, Math.cos(a) * d, 0.14 + s * 0.42 + (i ? r(i, 4) * 0.32 : 0.02), Math.sin(a) * d, s, r(i, 5) * 1.57, i % 3 ? 0 : r(i, 6) * 0.5);
    }
  else if (m.form === 'geode') {
    // halbe Kugel aus Gestein, offen nach vorn; innen wachsen Kristalle
    const R = 0.44,
      cy = 0.44,
      NU = 16,
      NV = 5;
    const shell = (i, j, q) => {
      const a = (i / NU) * Math.PI * 2,
        b = (j / NV) * Math.PI * 0.5,
        k = q * (1 - 0.12 * r((i % NU) * 7, j));
      return [Math.sin(b) * Math.cos(a) * k, cy + Math.sin(b) * Math.sin(a) * k, -Math.cos(b) * k * 0.85 + 0.12];
    };
    for (let i = 0; i < NU; i++) {
      for (let j = 0; j < NV; j++) {
        face(stone, [shell(i, j, R), shell(i, j + 1, R), shell(i + 1, j + 1, R), shell(i + 1, j, R)], [[i / NU, j / NV], [i / NU, (j + 1) / NV], [(i + 1) / NU, (j + 1) / NV], [(i + 1) / NU, j / NV]]);
        face(crystal, [shell(i, j, R * 0.84), shell(i + 1, j, R * 0.84), shell(i + 1, j + 1, R * 0.84), shell(i, j + 1, R * 0.84)], [[i / NU, j / NV], [(i + 1) / NU, j / NV], [(i + 1) / NU, (j + 1) / NV], [i / NU, (j + 1) / NV]]);
      }
      face(crystal, [shell(i, NV, R * 0.84), shell(i + 1, NV, R * 0.84), shell(i + 1, NV, R), shell(i, NV, R)], [[i / NU, 0.9], [(i + 1) / NU, 0.9], [(i + 1) / NU, 1], [i / NU, 1]]);
    }
    for (let i = 0; i < 22; i++) {
      const a = r(i, 1) * 6.28,
        b = Math.sqrt(r(i, 2)) * 0.31,
        p = [Math.cos(a) * b, cy + Math.sin(a) * b, -0.2 + b * 0.5];
      // Säulen nach vorn: als liegende Prismen (Neigung um 90° in Richtung +z)
      prism(crystal, ...p, 0.035 + r(i, 3) * 0.03, 0.14 + r(i, 4) * 0.2, Math.PI / 2 - (r(i, 5) - 0.5) * 0.5, Math.PI / 2 + (r(i, 6) - 0.5) * 0.6, 6, 0.4, r(i, 7));
    }
    foot = 0.2;
  } else if (m.form === 'rose')
    for (let i = 0; i < n * 2 + 4; i++) {
      // Blätter: flache, breite Tafeln, die von der Mitte nach außen stehen
      const a = (i * 2.4) % 6.28,
        lean = 0.15 + (i / (n * 2 + 4)) * 1.05,
        w = 0.17 + r(i, 1) * 0.09,
        l = (0.46 + r(i, 2) * 0.2) * H,
        t = 0.025;
      const up = [Math.sin(lean) * Math.cos(a), Math.cos(lean), Math.sin(lean) * Math.sin(a)],
        s = [-Math.sin(a), 0, Math.cos(a)],
        nrm = [Math.cos(lean) * Math.cos(a), -Math.sin(lean), Math.cos(lean) * Math.sin(a)];
      const P = (h, b, d) => [0, 1, 2].map((k) => [0, 0.2, 0][k] + up[k] * h + s[k] * b + nrm[k] * d);
      const rim = [[0, -w * 0.4], [l * 0.5, -w], [l * 0.88, -w * 0.62], [l, 0], [l * 0.88, w * 0.62], [l * 0.5, w], [0, w * 0.4]];
      face(crystal, rim.map(([h, b]) => P(h, b, t)), rim.map(([h, b]) => [0.5 + b * 1.8, h * 1.5]));
      face(crystal, [...rim].reverse().map(([h, b]) => P(h, b, -t)), [...rim].reverse().map(([h, b]) => [0.5 + b * 1.8, h * 1.5]));
      rim.forEach(([h, b], k) => {
        const [h2, b2] = rim[(k + 1) % rim.length];
        face(crystal, [P(h, b, t), P(h, b, -t), P(h2, b2, -t), P(h2, b2, t)], [[k / 7, 0], [k / 7, 0.06], [(k + 1) / 7, 0.06], [(k + 1) / 7, 0]]);
      });
    }
  else if (m.form === 'grapes')
    for (let i = 0; i < n + 9; i++) {
      const a = i * 2.4,
        d = Math.sqrt(i / (n + 9)) * 0.34;
      ball(crystal, Math.cos(a) * d, 0.22 + (0.34 - d) * 1.1 * H + r(i, 2) * 0.05, Math.sin(a) * d, 0.12 + r(i, 3) * 0.07, i * 31, 0.03, 1, 12, 7);
    }
  else if (m.form === 'spire') {
    prism(crystal, 0, 0.06, 0, 0.19, 0.98 * H, 0.06, r(1) * 6.28, r(2) < 0.5 ? 6 : 4, 0.3);
    for (let i = 0; i < 6; i++) prism(crystal, Math.cos(i * 1.05) * 0.17, 0.06, Math.sin(i * 1.05) * 0.17, 0.04 + r(i, 3) * 0.04, 0.16 + r(i, 4) * 0.22, 0.4, i * 1.05, 6, 0.35, r(i, 5));
  } else if (m.form === 'octa')
    for (let i = 0; i < Math.min(8, n); i++) {
      const a = i * 2.2 + r(9),
        d = i ? 0.14 + r(i, 1) * 0.16 : 0,
        R = i ? 0.1 + r(i, 2) * 0.1 : 0.24,
        h = R * 1.35,
        y = 0.12 + h * 0.8 + (i ? r(i, 3) * 0.12 : 0.08),
        w = r(i, 4) * 1.57;
      const c = [0, 1, 2, 3].map((k) => [Math.cos(a) * d + Math.cos(w + k * 1.5708) * R, y, Math.sin(a) * d + Math.sin(w + k * 1.5708) * R]);
      for (let k = 0; k < 4; k++) {
        const [p, q] = [c[k], c[(k + 1) % 4]];
        face(crystal, [p, [Math.cos(a) * d, y + h, Math.sin(a) * d], q], [[k / 4, 0.5], [k / 4 + 0.125, 0.5 + h], [k / 4 + 0.25, 0.5]]);
        face(crystal, [q, [Math.cos(a) * d, y - h, Math.sin(a) * d], p], [[k / 4 + 0.25, 0.5], [k / 4 + 0.125, 0.5 - h], [k / 4, 0.5]]);
      }
    }
  else {
    // Fächer: dünne Nadeln in einer Ebene, nach außen kürzer
    const k = n * 2 + 7;
    for (let i = 0; i < k; i++) {
      const w = (i / (k - 1) - 0.5) * 2.3;
      prism(crystal, w * 0.06, 0.12, (r(i, 1) - 0.5) * 0.14, 0.03 + r(i, 2) * 0.022, (0.86 - Math.abs(w) * 0.24 + r(i, 3) * 0.1) * H, Math.abs(w) * 0.95, w > 0 ? 0 : Math.PI, 5, 0.2, r(i, 4));
    }
  }
  if (m.form === 'geode') ball(stone, 0, 0.05, -0.06, foot, 500, 0.25, 0.42, 10, 5);
  else ball(stone, 0, 0.1, 0, foot, 500, 0.3, 0.5, 11, 5);
  return { crystal, stone };
}
