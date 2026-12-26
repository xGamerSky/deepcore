/**
 * Angelegte Rüstung an der Spielfigur (Abenteuermodus): Helm, Brust, Handschuhe, Beine und Stiefel als
 * zusätzliche Klötze, passend zu den gemalten Gegenständen. Die Farben kommen von der Seltenheit, die Form vom Set:
 * glatte Platten (Wächter und alles bis Selten), Stacheln und Visier (Vollstrecker, v), Kapuze und Leder (Schatten, s).
 */

/** Seltenheit → Platte, Rand, Stein, Stoff, Leder */
const COLORS = {
  n: ['#857b69', '#a8946e', null, '#6d5236', '#5f4229'],
  u: ['#a39a82', '#b98a3c', '#49c06a', '#2f5a35', '#63452c'],
  r: ['#34508c', '#aebccf', '#5fb4ff', '#27417e', '#4a3b33'],
  e: ['#3d2d5c', '#9a86bd', '#cf6bff', '#5b2590', '#33263b'],
  l: ['#c06a1e', '#f0b23a', '#ff8f2e', '#8a2a14', '#5d3219'],
  m: ['#e2cd92', '#f0b428', '#ffd94a', '#efe4c6', '#a8783a'],
  k: ['#8a1f21', '#33262b', '#ff4a36', '#5a0f12', '#2f2226'],
  g: ['#f2dcc6', '#dfa550', '#ff93d6', '#fbf0e4', '#c09064'],
};
export const WORN = ['weapon', 'helmet', 'chest', 'gloves', 'legs', 'boots'];

/** Nur bekannte Stücke übernehmen (kommt auch übers Netz): { helmet: 'ev_helmet', weapon: 'n_sword', … } oder null */
export function sanitizeWorn(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  for (const s of WORN) {
    const v = raw[s];
    if (typeof v === 'string' && (s === 'weapon' ? /^[nurelmkg]_[a-z]{2,10}$/ : new RegExp(`^[nurelmkg][vs]?_${s}$`)).test(v)) out[s] = v;
  }
  return Object.keys(out).length ? out : null;
}

const style = (art) => {
  const [plate, trim, gem, cloth, leather] = COLORS[art[0]];
  return { plate, trim, gem, cloth, leather, set: art[1] === '_' ? '' : art[1], fine: 'elmkg'.includes(art[0]), god: art[0] === 'g', plain: art[0] === 'n' };
};

/** Was die Rüstung am Aussehen verdeckt: Hut und Bart unter dem Helm, Frisur unter der Kapuze */
export function coveredLook(L, worn) {
  if (!worn?.helmet) return L;
  const s = style(worn.helmet);
  const out = { ...L, hg: -1 };
  if (s.set === 's') Object.assign(out, { h: 0, bd: 0, gl: 0 });
  else if (L.h === 5 || L.h === 6) out.h = 1;
  if (s.set === 'v') Object.assign(out, { bd: 0, gl: 0 });
  return out;
}

/**
 * Klötze der Rüstung anfügen. box(gruppe, b, h, t, farbe, x, y, z, optionen) wie in AvatarModel;
 * tw/lw: Breite von Rumpf und Bein, A: Armbreite, pack: trägt einen Rucksack
 */
export function armorParts(box, worn, { tw, lw, A, pack }) {
  const plate = (s, o = {}) => ({ kind: 'armor', tc: s.trim, b: 0.014, ...o });
  const gem = (g, s, size, x, y, z, r) => {
    if (!s.gem) return;
    box(g, size * 1.5, size * 1.5, 0.03, s.trim, x, y, z, { kind: 'plate', r: [0, 0, Math.PI / 4] });
    box(g, size, size, 0.045, s.gem, x, y, z + 0.008, { kind: 'lamp', glow: true, r: r || [0, 0, Math.PI / 4] });
  };
  const spike = (g, s, x, y, z, rx, rz, h = 0.13) => {
    box(g, 0.06, h * 0.6, 0.06, s.trim, x, y, z, { kind: 'plate', r: [rx, 0, rz] });
    // Spitze sitzt in Richtung des gedrehten Stachels
    const up = [-Math.sin(rz) * Math.cos(rx), Math.cos(rz) * Math.cos(rx), Math.sin(rx)];
    box(g, 0.032, h * 0.6, 0.032, s.trim, x + up[0] * h * 0.5, y + up[1] * h * 0.5, z + up[2] * h * 0.5, { kind: 'plate', r: [rx, 0, rz] });
  };

  // ---------------------------------------------------------------- Helm
  if (worn.helmet) {
    const s = style(worn.helmet),
      H = 'head';
    if (s.set === 's') {
      const c = { kind: 'cloth', b: 0.02 };
      box(H, 0.64, 0.14, 0.64, s.cloth, 0, 0.545, -0.01, c);
      box(H, 0.5, 0.07, 0.5, s.cloth, 0, 0.645, -0.05, c);
      box(H, 0.64, 0.56, 0.08, s.cloth, 0, 0.24, -0.3, c);
      box(H, 0.36, 0.3, 0.07, s.cloth, 0, 0.44, -0.355, c);
      for (const x of [-1, 1]) {
        box(H, 0.07, 0.54, 0.6, s.cloth, x * 0.31, 0.24, -0.01, c);
        box(H, 0.085, 0.5, 0.05, s.trim, x * 0.29, 0.25, 0.305, { kind: 'leather' });
      }
      box(H, 0.62, 0.05, 0.06, s.trim, 0, 0.495, 0.31, { kind: 'leather' });
      box(H, 0.53, 0.19, 0.06, s.cloth, 0, 0.105, 0.285, { kind: 'cloth', d: 'rings' }); // Mundtuch
      box(H, 0.68, 0.11, 0.62, s.cloth, 0, -0.01, 0, { ...c, d: 'rings' });
      gem(H, s, 0.06, 0, 0.545, 0.32);
    } else {
      box(H, 0.64, 0.17, 0.64, s.plate, 0, 0.56, 0, plate(s));
      box(H, 0.5, 0.075, 0.5, s.plate, 0, 0.68, 0, plate(s));
      box(H, 0.675, 0.055, 0.675, s.trim, 0, 0.475, 0, { kind: 'plate', b: 0.012 });
      box(H, 0.64, 0.42, 0.07, s.plate, 0, 0.26, -0.305, plate(s));
      for (const x of [-1, 1]) box(H, 0.06, 0.4, 0.4, s.plate, x * 0.315, 0.26, -0.09, plate(s));
      if (s.plain) {
        for (const x of [-1, 1]) box(H, 0.062, 0.2, 0.12, s.leather, x * 0.315, 0.17, 0.16, { kind: 'leather', b: 0.01 });
        box(H, 0.07, 0.19, 0.05, s.trim, 0, 0.4, 0.315, { kind: 'plate' });
      } else {
        // Wangenschutz und Stirnkamm
        for (const x of [-1, 1]) {
          box(H, 0.065, 0.36, 0.2, s.plate, x * 0.317, 0.22, 0.2, plate(s));
          box(H, 0.11, 0.24, 0.05, s.plate, x * 0.255, 0.14, 0.3, plate(s));
        }
        box(H, 0.075, 0.09, 0.66, s.trim, 0, 0.715, -0.01, { kind: 'plate', b: 0.015 });
        box(H, 0.055, 0.15, 0.04, s.trim, 0, 0.4, 0.325, { kind: 'plate' });
        gem(H, s, 0.075, 0, 0.56, 0.33);
      }
      if (s.set === 'v') {
        // geschlossenes Visier mit Sehschlitz und Stachelkranz
        box(H, 0.56, 0.2, 0.07, s.plate, 0, 0.105, 0.3, plate(s));
        box(H, 0.56, 0.09, 0.07, s.plate, 0, 0.4, 0.3, plate(s));
        box(H, 0.52, 0.16, 0.03, '#17131c', 0, 0.28, 0.285, { kind: 'plate' });
        for (const x of [-1, 1]) box(H, 0.13, 0.035, 0.02, s.gem, x * 0.125, 0.285, 0.302, { kind: 'lamp', glow: true });
        box(H, 0.05, 0.34, 0.05, s.trim, 0, 0.23, 0.335, { kind: 'plate' });
        for (const [x, z, rx, rz] of [[-0.27, 0.2, 0.3, 0.45], [0.27, 0.2, 0.3, -0.45], [-0.3, -0.12, -0.2, 0.6], [0.3, -0.12, -0.2, -0.6], [0, 0.28, 0.45, 0]]) spike(H, s, x, 0.69, z, rx, rz, 0.15);
      } else if (s.god) {
        // Flügel und Heiligenschein
        for (const x of [-1, 1]) for (const [k, h] of [[0, 0.3], [1, 0.38], [2, 0.44]]) box(H, 0.035, h, 0.085, k === 2 ? s.trim : s.plate, x * (0.37 + k * 0.035), 0.5 + k * 0.07, 0.02 - k * 0.1, { kind: 'plate', r: [-0.35, 0, -x * 0.28] });
        const n = 12;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          box(H, 0.135, 0.032, 0.032, '#ffe9a6', Math.sin(a) * 0.24, 0.86 + Math.cos(a) * 0.05, -0.12 + Math.cos(a) * 0.23, { kind: 'lamp', glow: true, r: [0, a, 0] });
        }
      } else if (s.fine) {
        // aufgestellte Seitenkämme
        for (const x of [-1, 1]) {
          box(H, 0.04, 0.27, 0.16, s.trim, x * 0.355, 0.56, -0.02, { kind: 'plate', r: [-0.4, 0, -x * 0.16], b: 0.012 });
          box(H, 0.036, 0.19, 0.11, s.plate, x * 0.375, 0.44, 0.07, { kind: 'plate', r: [-0.4, 0, -x * 0.16] });
        }
      }
    }
  }

  // ---------------------------------------------------------------- Brust und Schultern
  if (worn.chest) {
    const s = style(worn.chest),
      R = 'root',
      soft = s.plain || s.set === 's';
    const main = soft ? s.leather : s.plate;
    const mk = soft ? { kind: 'leather', b: 0.016 } : plate(s);
    box(R, tw + 0.07, 0.3, 0.4, main, 0, 0.985, 0, mk);
    box(R, tw + 0.045, 0.1, 0.375, soft ? s.cloth : s.leather, 0, 0.8, 0, { kind: 'leather', d: 'flap' });
    box(R, tw + 0.075, 0.07, 0.4, s.leather, 0, 0.745, 0, { kind: 'leather' });
    box(R, 0.13, 0.1, 0.03, s.trim, 0, 0.745, 0.205, { kind: 'plate', d: 'buckle' });
    box(R, tw * 0.72, 0.075, 0.4, s.cloth, 0, 1.15, 0.005, { kind: 'cloth', b: 0.02 }); // Halstuch
    if (soft) {
      // gekreuzte Riemen, Schnallen und Taschen
      box(R, 0.075, 0.42, 0.03, s.trim, 0, 0.985, 0.205, { kind: 'leather', r: [0, 0, 0.78], st: 1 });
      if (!s.plain) box(R, 0.075, 0.42, 0.03, s.trim, 0, 0.985, 0.212, { kind: 'leather', r: [0, 0, -0.78], st: 1 });
      box(R, 0.09, 0.09, 0.035, '#c9b27a', 0, 0.985, 0.222, { kind: 'plate', d: 'buckle' });
      for (const x of [-1, 1]) box(R, 0.12, 0.14, 0.08, s.leather, x * tw * 0.36, 0.68, 0.2, { kind: 'leather', d: 'flap' });
    } else {
      for (const x of [-1, 1]) box(R, tw * 0.45, 0.19, 0.05, s.plate, x * tw * 0.245, 1.015, 0.205, plate(s, { r: [0, 0, x * 0.07] }));
      gem(R, s, 0.085, 0, 1.0, 0.238);
      box(R, tw * 0.5, 0.07, 0.03, s.trim, 0, 0.885, 0.205, { kind: 'plate' });
    }
    // Schurz: Platten oder Lederstreifen rund um die Hüfte
    for (const z of [0.195, -0.195]) for (const x of [-1, 0, 1]) box(R, tw * 0.31, x ? 0.16 : 0.2, 0.035, x ? main : s.cloth, x * tw * 0.34, x ? 0.64 : 0.62, z, x ? mk : { kind: 'cloth', st: 1 });
    for (const x of [-1, 1]) box(R, 0.035, 0.16, 0.24, main, x * (tw / 2 + 0.02), 0.64, 0, mk);
    if (s.set === 'v') for (const x of [-1, 1]) spike(R, s, x * tw * 0.3, 1.11, 0.22, 0.95, 0, 0.12);
    // Umhang ab Legendär
    if (s.fine && !soft && !pack && !'e'.includes(worn.chest[0])) {
      box(R, tw * 1.02, 0.34, 0.03, s.cloth, 0, 0.98, -0.225, { kind: 'cloth' });
      box(R, tw * 1.1, 0.36, 0.03, s.cloth, 0, 0.64, -0.25, { kind: 'cloth', r: [0.07, 0, 0] });
      box(R, tw * 1.12, 0.045, 0.036, s.trim, 0, 0.47, -0.262, { kind: 'cloth', r: [0.07, 0, 0] });
      for (const x of [-1, 1]) box(R, 0.09, 0.09, 0.03, s.trim, x * tw * 0.42, 1.12, -0.235, { kind: 'plate' });
    }
    for (const g of ['armL', 'armR']) {
      const o = g === 'armR' ? 1 : -1; // nach außen
      box(g, 0.214 * A, 0.3, 0.262, s.cloth, 0, -0.13, 0, { kind: 'cloth' });
      if (soft) {
        box(g, 0.262 * A, 0.1, 0.31, s.leather, o * 0.012, 0.03, 0, { kind: 'leather', d: 'flap', b: 0.016 });
        box(g, 0.245 * A, 0.075, 0.29, s.trim, o * 0.01, -0.055, 0, { kind: 'leather', st: 1 });
      } else {
        box(g, 0.29 * A, 0.13, 0.35, s.plate, o * 0.024, 0.045, 0, plate(s, { b: 0.024, r: [0, 0, -o * 0.12] }));
        box(g, 0.262 * A, 0.09, 0.32, s.plate, o * 0.016, -0.05, 0, plate(s));
        box(g, 0.24 * A, 0.05, 0.295, s.trim, o * 0.01, -0.12, 0, { kind: 'plate' });
        if (s.set === 'v') for (const z of [0.09, -0.09]) spike(g, s, o * 0.085, 0.13, z, z * 2, -o * 0.55, 0.17);
        else if (s.fine) box(g, 0.05, 0.15, 0.27, s.trim, o * 0.13, 0.12, -0.01, { kind: 'plate', r: [0, 0, -o * 0.3], b: 0.012 });
      }
    }
  }

  // ---------------------------------------------------------------- Handschuhe
  if (worn.gloves) {
    const s = style(worn.gloves),
      soft = s.plain || s.set === 's';
    for (const g of ['armL', 'armR']) {
      const o = g === 'armR' ? 1 : -1;
      box(g, 0.226 * A, 0.16, 0.262, soft ? s.leather : s.plate, 0, -0.32, 0, soft ? { kind: 'leather', d: 'laces', b: 0.014 } : plate(s));
      box(g, 0.244 * A, 0.045, 0.282, s.trim, 0, -0.245, 0, { kind: soft ? 'leather' : 'plate', b: 0.01 });
      box(g, 0.21 * A, 0.155, 0.242, s.leather, 0, -0.475, 0.004, { kind: 'leather', b: 0.02 });
      box(g, 0.222 * A, 0.075, 0.256, soft ? s.trim : s.plate, 0, -0.45, 0.004, soft ? { kind: 'leather', st: 1 } : plate(s));
      box(g, 0.075, 0.09, 0.055, s.leather, -o * 0.06, -0.45, 0.14, { kind: 'leather' });
      if (s.gem) box(g, 0.03, 0.065, 0.065, s.gem, o * 0.118 * A, -0.32, 0, { kind: 'lamp', glow: true, r: [Math.PI / 4, 0, 0] });
      if (s.set === 'v') for (const z of [0.06, -0.06]) spike(g, s, o * 0.13, -0.27, z, 0, -o * 1.0, 0.12);
    }
  }

  // ---------------------------------------------------------------- Beine
  if (worn.legs) {
    const s = style(worn.legs),
      soft = s.set === 's';
    for (const g of ['legL', 'legR']) {
      const o = g === 'legR' ? 1 : -1;
      box(g, lw + 0.012, 0.36, 0.29, soft ? s.leather : s.cloth, 0, -0.2, 0, { kind: soft ? 'leather' : 'cloth', b: 0.01 });
      if (soft) {
        for (const y of [-0.13, -0.33]) box(g, lw + 0.028, 0.045, 0.306, s.trim, 0, y, 0, { kind: 'leather', st: 1 });
        box(g, 0.06, 0.15, 0.13, s.leather, o * (lw / 2 + 0.03), -0.13, 0, { kind: 'leather', d: 'flap' });
      } else {
        box(g, lw - 0.01, 0.15, 0.05, s.plate, 0, -0.11, 0.155, plate(s));
        box(g, lw + 0.04, 0.14, 0.325, s.plate, 0, -0.345, 0, plate(s));
      }
      box(g, lw * 0.76, 0.12, 0.07, soft ? s.trim : s.plate, 0, -0.232, 0.172, soft ? { kind: 'leather', st: 1, b: 0.016 } : plate(s, { b: 0.02 }));
      gem(g, s, 0.05, 0, -0.232, 0.205);
      if (s.set === 'v') spike(g, s, o * (lw / 2 + 0.04), -0.29, 0, 0, -o * 1.0, 0.12);
    }
  }

  // ---------------------------------------------------------------- Stiefel
  if (worn.boots) {
    const s = style(worn.boots),
      soft = s.plain || s.set === 's';
    for (const g of ['legL', 'legR']) {
      const o = g === 'legR' ? 1 : -1;
      box(g, lw + 0.03, 0.12, 0.33, s.leather, 0, -0.45, 0, { kind: 'leather', d: 'laces', b: 0.012 });
      box(g, lw + 0.062, 0.05, 0.352, s.trim, 0, -0.4, 0, { kind: soft ? 'leather' : 'plate', b: 0.012 });
      box(g, lw + 0.026, 0.125, 0.385, s.leather, 0, -0.545, 0.03, { kind: 'leather', b: 0.018 });
      if (!soft) {
        box(g, lw + 0.04, 0.085, 0.17, s.plate, 0, -0.553, 0.155, plate(s, { b: 0.022 }));
        box(g, lw * 0.6, 0.13, 0.04, s.plate, 0, -0.455, 0.175, plate(s));
        gem(g, s, 0.045, 0, -0.45, 0.197);
      } else box(g, lw + 0.036, 0.04, 0.2, s.trim, 0, -0.51, 0.09, { kind: 'leather', st: 1 });
      box(g, lw + 0.045, 0.035, 0.41, '#2a2428', 0, -0.6225, 0.034, { kind: 'leather' });
      if (s.god) for (const k of [0, 1]) box(g, 0.025, 0.17 - k * 0.04, 0.07, s.trim, o * (lw / 2 + 0.045), -0.41, -0.06 - k * 0.075, { kind: 'plate', r: [-0.6, 0, 0] });
      if (s.set === 'v') spike(g, s, 0, -0.5, 0.25, 0.9, 0, 0.1);
    }
  }
}
