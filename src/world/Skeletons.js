/**
 * Riesenskelette (kleine Orte), gezeichnet mit halber Blockgröße: Jeder Block besteht aus acht Teilwürfeln,
 * dazu gibt es für jede Belegung einen eigenen Knochenblock (BuildParts.js: bone_1 … bone_254, voll = bone).
 * Koordinaten in Metern: l = Länge (Kopf bei −l), y = Höhe über dem Boden, q = quer.
 */
const { sin, cos, PI, abs, hypot, floor, ceil } = Math;
const OFF = 256; // Feinkoordinaten positiv halten

class Pen {
  constructor(b, turn) {
    this.b = b;
    this.turn = turn;
    /** belegte Teilwürfel */
    this.on = new Set();
  }
  mark(i, j, k, on = true) {
    const key = ((i + OFF) * 512 + j + OFF) * 512 + k + OFF;
    on ? this.on.add(key) : this.on.delete(key);
  }
  /** Teilwürfel eines Quaders, deren Mitte test(l, y, q) erfüllt */
  shape(l0, y0, q0, l1, y1, q1, test, on = true) {
    for (let i = floor(l0 * 2); i <= ceil(l1 * 2); i++)
      for (let j = floor(y0 * 2); j <= ceil(y1 * 2); j++) for (let k = floor(q0 * 2); k <= ceil(q1 * 2); k++) if (test(i / 2 + 0.25, j / 2 + 0.25, k / 2 + 0.25)) this.mark(i, j, k, on);
  }
  /** Ellipsoid (auch zum Ausschneiden) */
  ball(l, y, q, a, h = a, w = a, on = true) {
    this.shape(l - a, y - h, q - w, l + a, y + h, q + w, (i, j, k) => ((i - l) / a) ** 2 + ((j - y) / h) ** 2 + ((k - q) / w) ** 2 <= 1, on);
  }
  /** Knochen entlang einer Kurve f(t) → [l, y, q], Dicke r oder r(t) */
  bone(f, r = 0.45, steps = 80) {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.ball(...f(t), typeof r === 'function' ? r(t) : r);
    }
  }
  /** gerader Knochen mit verdickten Enden */
  shaft(a, b, r = 0.5, knob = 0.95) {
    this.bone((t) => a.map((v, i) => v + (b[i] - v) * t), (t) => (t < 0.1 || t > 0.9 ? knob : r), 50);
  }
  /** Wirbelsäule: Kette aus Wirbeln mit Dornfortsätzen */
  spine(f, from, to, gap, r, spike = 0) {
    this.bone(f, (t) => r(t) * 0.62, 240);
    let last = null;
    for (let i = 0; i <= 600; i++) {
      const t = from + ((to - from) * i) / 600,
        p = f(t);
      if (last && hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) < gap) continue;
      last = p;
      this.ball(...p, r(t));
      const s = spike * (1 - abs(t * 2 - 0.8) * 0.8);
      if (s > 0.3) for (let h = 0; h <= s; h += 0.25) this.ball(p[0] + h * 0.35, p[1] + r(t) + h, p[2], 0.42 - (h / s) * 0.1);
    }
  }
  /** Rippenpaar: Bogen von der Wirbelsäule nach außen und unten, die Spitzen zeigen nach innen */
  ribs(l, top, R, { lean = 1.4, end = 2.5, wide = 1, tall = 1, cut = [1, 1], r = 0.45 } = {}) {
    for (const s of [-1, 1])
      this.bone((t) => {
        const a = t * end * cut[s < 0 ? 0 : 1];
        return [l + t * t * lean, top - R * tall + cos(a) * R * tall, s * sin(a) * R * wide];
      }, (t) => r * (1 - t * 0.12), ceil(R * 9));
  }
  /** Teilwürfel zu Blöcken zusammenfassen; im Boden bleibt das Gelände, wie es ist */
  done() {
    const cells = new Map();
    for (const key of this.on) {
      const i = floor(key / 262144) - OFF,
        j = (floor(key / 512) % 512) - OFF,
        k = (key % 512) - OFF;
      const [x, z] = [[i, k], [-k - 1, i], [-i - 1, -k - 1], [k, -i - 1]][this.turn];
      const bx = x >> 1,
        by = j >> 1,
        bz = z >> 1,
        id = `${bx},${by},${bz}`,
        c = cells.get(id) || [bx, by, bz, 0];
      c[3] |= 1 << ((x & 1) + (j & 1) * 2 + (z & 1) * 4);
      cells.set(id, c);
    }
    for (const [x, y, z, m] of cells.values()) if (y > this.b.ground(x, z)) this.b.set(x, y, z, m === 255 ? 'bone' : `bone_${m}`);
  }
}

/** Zahnreihe beidseits: von l0 bis l1, Abstand w(t) zur Mitte, Länge h(t); nach unten (dir −1) oder oben */
function teeth(p, l0, l1, n, y, w, h, dir) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1),
      l = l0 + (l1 - l0) * t;
    for (const s of [-1, 1]) for (let k = 0; k <= h(t); k += 0.25) p.ball(l, y(t) + dir * k, s * w(t), 0.36 - (k / h(t)) * 0.08);
  }
}

/** A – Drache: liegt auf dem Bauch, langer Hals, Hörner, ausgebreitete Flügelknochen */
export function dragon(b, turn) {
  const p = new Pen(b, turn);
  const spine = (t) => {
    const l = -12 + t * 33;
    const y = l < -4 ? 6 + sin(((-4 - l) / 8) * PI * 0.6) * 4.2 : l < 6 ? 6 : Math.max(1, 6 * (1 - ((l - 6) / 15) ** 0.8));
    return [l, y, l > 5 ? sin(((l - 5) / 16) * 2.6) * 5.5 : 0];
  };
  p.spine(spine, 0, 1, 1.5, (t) => (t < 0.55 ? 0.85 : 0.85 - (t - 0.55) * 0.9), 1.5);
  [3, 3.9, 4.3, 4.3, 3.9, 3.1].forEach((R, i) => p.ribs(-3.5 + i * 2.1, 6, R, { lean: 1.6, tall: 0.86, cut: [i === 4 ? 0.5 : 1, 1] }));
  // Flügel: Oberarm, Unterarm, vier Finger; auf einer Seite sind zwei abgebrochen
  for (const s of [-1, 1]) {
    const elbow = [1, 11, s * 6.5],
      hand = [-5, 10, s * 11.5];
    p.shaft([-2.5, 6, s * 1.2], elbow, 0.55);
    p.shaft(elbow, hand, 0.5, 0.85);
    p.bone((t) => [-5 - t * 1.6, 10 + t * 1.4, s * 11.5], (t) => 0.5 - t * 0.12, 12); // Kralle
    [[-3, 19], [4, 18.5], [9, 15], [11, 10.5]].forEach(([l, q], i) => {
      const stop = s > 0 && i > 0 && i < 3 ? 0.5 : 1;
      p.bone((t) => {
        const k = t * stop;
        return [hand[0] + (l - hand[0]) * k, hand[1] * (1 - k ** 1.7) + sin(k * PI) * 1.6 + 0.3, s * (11.5 + (q - 11.5) * k)];
      }, (t) => 0.46 - t * 0.08, 90);
    });
  }
  // Becken und Beine
  for (const s of [-1, 1]) {
    p.ball(8, 5, s * 1.4, 1.6, 1, 0.7);
    p.shaft([8, 4.6, s * 1.8], [5, 4.4, s * 5.5], 0.55);
    p.shaft([5, 4.4, s * 5.5], [8.5, 1, s * 6.5], 0.5, 0.85);
    for (const k of [-1, 0, 1]) p.bone((t) => [8 - t * 3, 1 + sin(t * PI) * 0.5, s * 6.5 + k * t * 1.9], 0.42, 20);
  }
  // Schädel: gewölbter Hinterkopf, lange Schnauze, Augenhöhlen, Zähne, Hörner
  const L = -14,
    Y = 10.2;
  p.ball(L, Y, 0, 2.3, 1.7, 1.9);
  p.shape(L - 6.2, Y - 1.2, -2, L, Y + 1.2, 2, (l, y, q) => {
    const t = (L - l) / 6.2; // 0 am Kopf, 1 an der Nasenspitze
    return t >= 0 && t <= 1 && abs(q) < 1.7 - t * 0.75 && y > Y - 0.95 && y < Y + 0.95 - t * 0.75 + (t > 0.82 ? 0.45 : 0);
  });
  for (const s of [-1, 1]) {
    p.ball(L - 1, Y + 0.45, s * 1.75, 0.95, 0.75, 0.95, false);
    p.bone((t) => [L - 2 + t * 2.4, Y + 1.15 + t * 0.55, s * 1.45], 0.42, 14); // Braue
    p.ball(L - 5.5, Y + 0.45, s * 0.9, 0.45, 0.4, 0.45, false);
    p.bone((t) => [L + 0.8 + t * 5, Y + 1.1 + sin(t * 2.3) * 2.2, s * (1.2 + t * 2)], (t) => 0.72 - t * 0.36, 50);
    p.bone((t) => [L + 1 - t * 6.6, Y - 1.2 - sin((1 - t) * 0.5) * 0.6 - t * 1.9, s * (1.6 - t * 0.9)], 0.45, 50); // Unterkiefer
  }
  teeth(p, L - 1.8, L - 5.9, 6, () => Y - 1.1, (t) => 1.45 - t * 0.6, (t) => (t > 0.7 ? 1 : 0.6), -1);
  teeth(p, L - 3, L - 5.4, 4, (t) => Y - 2.7 - t * 0.5, (t) => 1.2 - t * 0.4, () => 0.5, 1);
  p.done();
}

/** B – Riesenschlange: taucht in zwei Bögen aus der Asche auf, aufgerissenes Maul */
export function serpent(b, turn) {
  const p = new Pen(b, turn);
  const at = (t) => [-10 + t * 31, abs(cos(t * PI * 2.15)) * (8 - t * 4.6) + 0.2, sin(t * PI * 1.8) * 6];
  p.spine(at, 0, 1, 1.5, (t) => 0.95 - t * 0.5);
  for (let i = 1; i < 21; i++) {
    const t = i / 22,
      [l, y, q] = at(t),
      [l2, , q2] = at(t + 0.01),
      n = hypot(l2 - l, q2 - q),
      nl = -(q2 - q) / n,
      nq = (l2 - l) / n,
      R = 3.3 - t * 2.1;
    for (const s of [-1, 1]) {
      const stop = b.rnd(i, 0, s, 41) < 0.14 ? 0.45 : 1;
      p.bone((k) => {
        const a = k * 2.45 * stop;
        return [l + nl * s * sin(a) * R, y - R + cos(a) * R, q + nq * s * sin(a) * R];
      }, 0.38, 40);
    }
  }
  // Schädel: breit und flach, Oberkiefer angehoben, Unterkiefer am Boden, vier große Giftzähne
  const L = -12,
    Y = 7.6;
  p.ball(L, Y, 0, 2.8, 1.8, 2.7);
  const up = (l) => Y + ((L - l) / 7) * 1.5;
  p.shape(L - 7, Y - 1.5, -3, L, Y + 4, 3, (l, y, q) => {
    const t = (L - l) / 7;
    return t >= 0 && t <= 1 && abs(q) < 2.6 * Math.sqrt(1.04 - t * t * 0.8) - 0.1 && y > up(l) - 0.6 && y < up(l) + 1.25 - t * 0.75 - (q / 3) ** 2 * 0.8;
  });
  for (const s of [-1, 1]) {
    p.ball(L - 1.2, Y + 0.95, s * 2.3, 1.2, 0.85, 1.05, false);
    p.ball(L - 6, up(L - 6) + 0.7, s * 1, 0.5, 0.5, 0.45, false);
    p.bone((t) => [L + 1.4 - t * 0.6, Y - 0.6 - t * 4.8, s * (2.5 - t * 0.1)], (t) => 0.7 - t * 0.15, 40); // Kiefergelenk
    p.bone((t) => [L + 0.8 - t * 8, 2.1 - sin(t * PI) * 0.7, s * 2.4 * Math.sqrt(1 - t * t * 0.86)], 0.58, 70);
    for (const [l, h, r] of [[L - 5.9, 3, 0.5], [L - 4.4, 1.6, 0.42]]) p.bone((t) => [l + t * t * 0.9, up(l) - 0.5 - t * h, s * 1.7], (t) => r * (1 - t * 0.35), 24);
  }
  teeth(p, L - 0.6, L - 3.4, 4, (t) => up(L - 0.6 - t * 2.8) - 0.6, (t) => 2.35 - t * 0.2, () => 0.7, -1);
  teeth(p, L - 1.4, L - 6.4, 6, () => 2, (t) => 2.35 - t * 0.9, (t) => (t > 0.8 ? 1.5 : 0.75), 1);
  p.done();
}

/** C – Urtier: riesiger Brustkorb als begehbare Halle, Schädel mit Stoßzähnen, Beinknochen im Boden */
export function colossus(b, turn) {
  const p = new Pen(b, turn);
  const top = (l) => (l < 1 ? 10.5 - ((l - 1) / 11) ** 2 * 1.6 : 10.5 - ((l - 1) / 13) ** 2 * 5);
  const spine = (t) => {
    const l = -9 + t * 29;
    return l < 12 ? [l, top(l), 0] : [l, Math.max(0.8, top(12) - ((l - 12) / 8) ** 0.8 * 6), sin((l - 12) / 3.4) * 2.4];
  };
  p.spine(spine, 0, 1, 1.7, (t) => (t < 0.7 ? 1.05 : 1.05 - (t - 0.7) * 2), 2.4);
  [5.4, 6.4, 7, 7.2, 7, 6.4, 5.4].forEach((R, i) => {
    const l = -7 + i * 2.5;
    p.ribs(l, top(l), R, { lean: 1.8, end: 2.42, wide: 0.9, tall: 0.86, r: 0.52, cut: [i === 5 ? 0.5 : 1, i === 2 ? 0.62 : 1] });
  });
  for (const s of [-1, 1]) {
    // Schulterblatt und Beckenschaufel
    p.shape(-11, 3.5, -9, -4, 10, 9, (l, y, q) => q * s > 0 && y > 4 && y < 9 && abs(q * s - (7.6 - (y - 4) * 0.78)) < 0.42 && abs(l + 7.8) < 0.5 + (y - 4) * 0.36);
    p.shape(8, 3, -7, 15, 9, 7, (l, y, q) => q * s > 0 && y > 4 && y < 7.6 && abs(q * s - (5.6 - (y - 4) * 1.15)) < 0.45 && abs(l - 11) < 0.7 + (y - 4) * 0.5);
    p.shaft([-8, 4, s * 7.8], [-9.5, -1, s * 8.6], 0.8, 1.35);
    p.shaft([11, 4, s * 5.8], [13, -1, s * 7.6], 0.8, 1.3);
  }
  // Hals und Schädel: hoher Hinterkopf, kurze breite Schnauze, tiefe Augen, geschwungene Stoßzähne
  const L = -14.2,
    Y = 7.2;
  p.bone((t) => [-9 - t * 3, 8.9 - t * 0.9, 0], 1, 20);
  p.ball(L + 0.6, Y + 1.1, 0, 2.3, 2.4, 2.3);
  p.shape(L - 4.2, Y - 2.6, -2, L, Y + 1.6, 2, (l, y, q) => {
    const t = (L - l) / 4.2;
    return t >= 0 && t <= 1 && abs(q) < 1.75 - t * 0.35 && y < Y + 1.4 - t * 2.2 && y > Y - 1.2 - t * 1.3;
  });
  for (const s of [-1, 1]) {
    p.ball(L - 0.9, Y + 0.7, s * 2, 0.95, 0.85, 1, false);
    p.ball(L - 2.6, Y - 0.2, s * 0.55, 0.6, 0.55, 0.42, false);
    p.bone((t) => [L + 1.4 - t * 4.4, Y - 1.4 - sin(t * PI * 0.6) * 1.9, s * (1.7 - t * 0.9)], 0.55, 40);
    p.bone((t) => [L - 3 - sin(t * 2.5) * 5, Y - 2.2 - sin(t * PI * 0.85) * 2.9 + t * 4.2, s * (1.3 + sin(t * 2.7) * 2.2)], (t) => 0.78 - t * 0.38, 80);
  }
  p.done();
}
