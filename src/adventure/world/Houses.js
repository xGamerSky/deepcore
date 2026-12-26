/** Bausteine für Siedlungen im Abenteuermodus: Platz ebnen, drehbare Grundstücke, Häuser, Schmiede, Marktstand, Felder. */
import { turf } from '../../world/SiteBuilder.js';

const { abs, max, min, round, hypot, floor } = Math;
export const WARM = [1, 0.72, 0.4];

/**
 * Gelände ebnen: innen auf Höhe 0, außen über apron Meter sanft ans Gelände angeglichen.
 * square: quadratischer statt runder Platz · paint(x, z) => Block des Bodens oder undefined
 */
export function plateau(b, g, R, apron, paint, square = false) {
  const top = turf(g, b.site.x, b.site.z),
    W = R + apron;
  for (let x = -W; x <= W; x++)
    for (let z = -W; z <= W; z++) {
      const d = square ? max(abs(x), abs(z)) : hypot(x, z);
      if (d > W) continue;
      const gy = b.ground(x, z),
        f = d <= R ? 0 : (d - R) / apron,
        t = round(gy * f * f * (3 - 2 * f));
      for (let y = min(gy, t) - (d <= R ? 3 : 0); y < t; y++) b.fill(x, y, z, 'dirt');
      if (d <= R || t !== gy) b.set(x, t, z, (d <= R && paint?.(x, z)) || top);
      for (let y = t + 1; y <= gy; y++) b.set(x, y, z, null);
    }
  return top;
}

const DIR = { '1,0': 'e', '0,1': 'n', '-1,0': 'w', '0,-1': 's' };
/** Grundstück mit eigener Mitte und Drehung: Die Vorderseite zeigt nach −z (0), +x (1), +z (2) oder −x (3) */
export class Plot {
  constructor(b, cx, cz, k = 0) {
    Object.assign(this, { b, cx, cz, k });
  }
  at(x, z) {
    const [a, c] = [[x, z], [-z, x], [-x, -z], [z, -x]][this.k];
    return [this.cx + a, this.cz + c];
  }
  set(x, y, z, key) {
    const [a, c] = this.at(x, z);
    this.b.set(a, y, c, key);
  }
  box(x0, y0, z0, x1, y1, z1, key) {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const k = typeof key === 'function' ? key(x, y, z) : key;
          if (k !== undefined) this.set(x, y, z, k);
        }
  }
  /** Treppe, die in Richtung (dx, dz) ansteigt; mat: planks, planks_dark, stonebrick */
  stair(x, y, z, mat, dx, dz) {
    const [a, c] = this.at(dx, dz);
    this.set(x, y, z, `stairs_${mat}_${DIR[`${a - this.cx},${c - this.cz}`]}`);
  }
  /** Stuhl oder Regal, das nach (dx, dz) schaut */
  face(x, y, z, kind, dx, dz) {
    const [a, c] = this.at(dx, dz);
    this.set(x, y, z, `${kind}_${{ '1,0': 'e', '0,1': 's', '-1,0': 'w', '0,-1': 'n' }[`${a - this.cx},${c - this.cz}`]}`);
  }
  /** Weltpunkt; Blickrichtung nach vorn (yaw) */
  spot(x, y, z) {
    const [a, c] = this.at(x, z),
      [fx, fz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][this.k];
    return { ...this.b.world(a + 0.5, y, c + 0.5), yaw: Math.atan2(fx, fz) };
  }
  lamp(x, y, z, range = 11) {
    this.set(x, y, z, 'lantern');
    const p = this.spot(x, y, z);
    (this.b.site.lamps ||= []).push({ x: p.x, y: p.y, z: p.z, range, col: WARM });
  }
}

/** Satteldach über x0..x1 / ±hd; First längs der Vorderseite. Die Giebel werden mit wall geschlossen */
function gable(p, hw, hd, y0, mat, wall) {
  for (let i = 0; i <= hd + 1; i++) {
    const z = hd + 1 - i,
      y = y0 + i;
    for (let x = -hw - 1; x <= hw + 1; x++) {
      if (z === 0) p.set(x, y, 0, mat === 'stonebrick' ? 'slab_stonebrick' : `slab_${mat}`);
      else {
        p.stair(x, y, -z, mat, 0, 1);
        p.stair(x, y, z, mat, 0, -1);
      }
      if (abs(x) === hw && i > 0) for (let q = -z + 1; q < z; q++) p.set(x, y, q, q === 0 && i === 2 && hd > 3 ? 'glass_yellow' : wall);
    }
  }
  return y0 + hd + 1;
}

/**
 * Fachwerkhaus. w/d: ungerade Außenmaße, floors: Stockwerke, stone: gemauertes Erdgeschoss,
 * use: Einrichtung ('home', 'inn', 'hall', 'barn', 'own': zu kaufen), roof: Dachmaterial
 */
export function house(b, cx, cz, k, { w = 7, d = 7, floors = 1, stone = false, roof = 'planks_dark', use = 'home', chimney = true } = {}) {
  const p = new Plot(b, cx, cz, k),
    hw = (w - 1) / 2,
    hd = (d - 1) / 2,
    barn = use === 'barn',
    H = 4 * floors;
  p.box(-hw, 0, -hd, hw, 0, hd, barn ? 'dirt' : 'planks');
  p.box(-hw, 1, -hd, hw, H, hd, (x, y, z) => {
    const ex = abs(x) === hw,
      ez = abs(z) === hd;
    if (!ex && !ez) return y % 4 === 0 && y < H ? 'planks' : null;
    const f = (y - 1) % 4,
      along = ex ? z : x,
      corner = ex && ez;
    if (corner || f === 3) return 'dark_oak_log';
    if (barn) return along % 3 === 0 ? 'dark_oak_log' : 'planks_dark';
    if (f === 1 && abs(along) % 3 === (hw > 4 ? 0 : 2) && !(ez && abs(along) < 2 && z < 0 && y < 4)) return 'glass_yellow';
    if (y <= (stone ? 4 : 1)) return b.rnd(x + cx, y, z + cz) < 0.3 ? 'cobble' : 'stonebrick';
    return along % 4 === 0 && abs(along) > 1 ? 'dark_oak_log' : 'plaster';
  });
  // Eingang
  const dw = barn ? 1 : 0;
  p.box(-dw, 1, -hd, dw, barn ? 3 : 2, -hd, null);
  if (!barn) p.set(0, 0, -hd - 1, 'slab_stone');
  p.set(0, 0, -hd - 1, 'cobble');
  p.lamp(dw + 1, barn ? 4 : 3, -hd - 1);
  const ridge = gable(p, hw, hd, H, roof, barn ? 'planks_dark' : 'plaster');
  if (chimney && !barn) {
    p.box(hw - 1, 1, hd - 1, hw - 1, ridge + 1, hd - 1, 'cobble');
    p.set(hw - 1, 1, hd - 1, 'magmarock');
  }
  // Einrichtung
  if (use === 'home') {
    p.set(-hw + 1, 1, hd - 1, 'cloth_red');
    p.set(-hw + 1, 1, hd - 2, 'cloth_white');
    p.set(hw - 1, 1, -hd + 2, 'table');
    p.face(hw - 2, 1, -hd + 2, 'chair', 1, 0);
    p.set(-hw + 1, 1, -hd + 1, 'barrel');
    p.face(0, 1, hd - 1, 'shelf', 0, -1);
  } else if (use === 'inn') {
    for (const x of [-hw + 2, hw - 2]) for (let z = -hd + 2; z <= hd - 2; z += 3) {
      p.set(x, 1, z, 'table');
      p.face(x - 1, 1, z, 'chair', 1, 0);
      p.face(x + 1, 1, z, 'chair', -1, 0);
    }
    p.box(-1, 1, hd - 3, 1, 1, hd - 3, 'crate');
    for (let x = -1; x <= 1; x++) p.set(x, 1, hd - 1, 'barrel');
  } else if (barn) {
    for (const [x, y, z] of [[-1, 1, 1], [-2, 1, 1], [-1, 1, 2], [-2, 2, 1], [2, 1, 2]]) if (abs(x) < hw && z < hd) p.set(x, y, z, 'hay');
  }
  if (!barn) p.lamp(0, 4 * 1 - 1, 0, 9);
  if (use === 'own') {
    // das Haus, das man kaufen kann (HomeHost.js): Bett, Truhe, Teppich, davor Schild und Beet
    for (let z = -hd + 2; z <= hd - 2; z++) p.set(0, 0, z, 'cloth_red');
    p.set(-hw + 1, 1, hd - 1, 'cloth_white');
    p.set(-hw + 1, 1, hd - 2, 'cloth_red');
    p.set(-hw + 1, 1, hd - 3, 'cloth_red');
    p.set(0, 1, hd - 1, 'chest');
    p.set(hw - 1, 1, -hd + 2, 'table');
    p.face(hw - 1, 1, -hd + 1, 'chair', 0, 1);
    p.face(-hw + 1, 1, -hd + 1, 'shelf', 0, 1);
    p.set(-2, 1, -hd - 1, 'fence_planks_dark');
    p.face(-2, 2, -hd - 1, 'sign', 0, -1);
    for (let x = 2; x <= hw; x++) {
      p.set(x, 0, -hd - 2, 'dirt');
      p.set(x, 1, -hd - 2, x & 1 ? 'pumpkin_3' : 'carrot_3');
    }
    b.site.house = { sign: p.spot(-2, 1, -hd - 2), chest: p.spot(0, 1, hd - 2), bed: p.spot(-hw + 2, 1, hd - 2), garden: p.spot(2, 1, -hd - 3) };
  }
  return p;
}

/** Schmiede: offene Halle mit Esse, Amboss und Werkbank. Der Schmied steht vorn */
export function smithy(b, cx, cz, k) {
  const p = new Plot(b, cx, cz, k);
  p.box(-4, 0, -3, 4, 0, 3, (x, y, z) => ((x + z) & 1 ? 'cobble' : 'stone'));
  p.box(-4, 1, 3, 4, 4, 3, (x, y) => (b.rnd(x + cx, y, cz) < 0.3 ? 'cobble' : 'stonebrick'));
  for (const x of [-4, 4]) p.box(x, 1, 1, x, 4, 3, 'stonebrick');
  for (const x of [-4, 4]) p.box(x, 1, -3, x, 4, -3, 'dark_oak_log');
  p.box(-4, 4, -3, 4, 4, -3, 'dark_oak_log');
  for (const x of [-4, 4]) p.box(x, 4, -2, x, 4, 0, 'dark_oak_log');
  const ridge = gable(p, 4, 3, 4, 'stonebrick', 'planks_dark');
  // Esse mit Schornstein
  p.box(-1, 1, 2, 1, 1, 2, 'cobble');
  p.set(0, 1, 2, 'magmarock');
  p.box(-1, 3, 2, 1, 4, 2, 'cobble');
  for (const x of [-1, 1]) p.set(x, 2, 2, 'cobble');
  p.box(0, 5, 2, 0, ridge + 2, 2, 'cobble');
  p.set(2, 1, 0, 'dark_oak_log');
  p.set(2, 2, 0, 'steel_dark');
  p.set(-3, 1, 1, 'barrel');
  p.set(-3, 1, 0, 'crate');
  p.set(3, 1, 2, 'crate');
  p.set(-3, 1, 2, 'steel');
  p.lamp(-4, 3, -4);
  const glow = p.spot(0, 1.6, 1.4);
  (b.site.halos ||= []).push({ x: glow.x, y: glow.y, z: glow.z, col: [1, 0.45, 0.12], size: 3.5 });
  if (!b.site.smoke) b.site.smoke = p.spot(0, ridge + 3, 2);
  return p;
}

/** Marktstand mit gestreiftem Dach; der Händler steht hinter der Theke */
export function stall(b, cx, cz, k, cloth = 'cloth_red') {
  const p = new Plot(b, cx, cz, k);
  p.box(-3, 0, -2, 3, 0, 2, 'planks');
  for (const x of [-3, 3]) for (const z of [-2, 2]) p.box(x, 1, z, x, 3, z, 'fence_planks_dark');
  for (let x = -4; x <= 4; x++) {
    const c = x & 1 ? cloth : 'cloth_white';
    p.box(x, 4, -3, x, 4, -2, c);
    p.box(x, 5, -1, x, 5, 1, c);
    p.box(x, 4, 2, x, 4, 3, c);
  }
  p.box(-2, 1, -2, 0, 1, -2, 'crate');
  p.set(2, 1, -2, 'barrel');
  p.set(-2, 1, 2, 'crate');
  p.set(-2, 2, 2, 'crate');
  p.set(-1, 1, 2, 'barrel');
  p.set(2, 1, 2, 'hay');
  p.lamp(3, 3, -3);
  return p;
}

/** Feld mit Zaun; crop: wheat, carrot oder pumpkin */
export function field(b, cx, cz, k, w, d, crop) {
  const p = new Plot(b, cx, cz, k);
  p.box(-w, 0, -d, w, 0, d, (x, y, z) => (abs(x) === w || abs(z) === d ? undefined : 'dirt'));
  p.box(-w, 1, -d, w, 1, d, (x, y, z) => {
    if (abs(x) === w || abs(z) === d) return z === -d && abs(x) < 2 ? null : 'fence_planks';
    return z % 4 === 0 ? null : `${crop}_${b.rnd(x + cx, 1, z + cz) < 0.75 ? 3 : 2}`;
  });
  return p;
}

/** Weide mit Heu */
export function pen(b, cx, cz, w, d) {
  const p = new Plot(b, cx, cz, 0);
  p.box(-w, 1, -d, w, 1, d, (x, y, z) => (abs(x) === w || abs(z) === d ? (z === -d && x === 0 ? null : 'fence_planks_dark') : undefined));
  p.set(w - 2, 1, d - 2, 'hay');
  p.set(w - 3, 1, d - 2, 'hay');
  p.set(-w + 2, 1, d - 1, 'barrel');
  return p;
}

/** Baum für Gärten und Alleen */
export function tree(b, x, z, leaves = 'leaves_apple', h = 4) {
  for (let y = 1; y <= h; y++) b.set(x, y, z, 'oak_log');
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let y = h - 1; y <= h + 2; y++) if (hypot(i, j, (y - h - 0.3) * 1.2) < 2.4 && (i || j || y > h)) b.set(x + i, y, z + j, leaves);
}

/** Ziehbrunnen */
export function fountain(b, cx, cz) {
  const p = new Plot(b, cx, cz, 0);
  p.box(-2, 0, -2, 2, 1, 2, (x, y, z) => (max(abs(x), abs(z)) === 2 ? 'stonebrick' : y ? 'water' : 'stone'));
  p.box(0, 1, 0, 0, 2, 0, 'stonebrick');
  p.set(0, 3, 0, 'lantern');
  const s = p.spot(0, 3.6, 0);
  (b.site.lamps ||= []).push({ x: s.x, y: s.y, z: s.z, range: 14, col: WARM });
}

/** Anschlagtafel für Aufträge */
export function board(b, cx, cz, k) {
  const p = new Plot(b, cx, cz, k);
  for (const x of [-2, 2]) p.box(x, 1, 0, x, 3, 0, 'dark_oak_log');
  p.box(-1, 2, 0, 1, 3, 0, 'planks');
  p.box(-2, 4, 0, 2, 4, 0, 'slab_planks_dark');
}

/** Straßenlaterne */
export function post(b, x, z) {
  b.set(x, 1, z, 'fence_planks_dark');
  b.set(x, 2, z, 'fence_planks_dark');
  b.set(x, 3, z, 'lantern');
  (b.site.lamps ||= []).push({ ...b.world(x + 0.5, 3.4, z + 0.5), range: 13, col: WARM });
}

/** Feuerstelle: Steinkranz mit zwei Bänken; Scheite, Flammen und Kessel zeichnet Fire.js. Hier wird gekocht (AdventureSites.fireAt) */
export function hearth(b, x, z) {
  for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) b.set(x + i, 1, z + k, (i && k) || (!i && !k) ? null : 'slab_stone');
  for (const i of [-3, 3]) b.set(x + i, 1, z, 'slab_planks_dark');
  b.site.cook = { ...b.world(x + 0.5, 1, z + 0.5), pot: true };
  (b.site.halos ||= []).push({ ...b.world(x + 0.5, 1.7, z + 0.5), col: [1, 0.5, 0.15], size: 4.5 });
  (b.site.lamps ||= []).push({ ...b.world(x + 0.5, 2.3, z + 0.5), range: 13, col: [1, 0.6, 0.28] });
}

/** Windmühle: steinerner Turm, die Flügel drehen sich (SiteFx) */
export function windmill(b, cx, cz) {
  for (let y = 0; y <= 13; y++) {
    const R = 4.4 - y * 0.1;
    for (let x = -5; x <= 5; x++)
      for (let z = -5; z <= 5; z++) {
        const d = hypot(x, z);
        if (d > R) continue;
        const wall = d > R - 1.05;
        b.set(cx + x, y, cz + z, y % 5 === 0 ? 'planks' : wall ? ((y === 6 || y === 11) && (!x || !z) ? 'glass_yellow' : y <= 3 ? 'stonebrick' : 'plaster') : null);
      }
  }
  for (let q = 0; q <= 4; q++) for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) if (hypot(x, z) <= 4.3 - q * 0.95) b.set(cx + x, 14 + q, cz + z, 'planks_dark');
  b.box(cx, 1, cz - 5, cx, 2, cz - 3, null);
  b.site.blades = { ...b.world(cx + 0.5, 11.5, cz - 4.4), r: 7 };
}

/** gemischtes Pflaster */
export const paving = (b, x, z) => {
  const v = b.rnd(x, 0, z, 3);
  return v < 0.5 ? 'cobble' : v < 0.8 ? 'gravel' : 'stone';
};
export const pickOf = (r, list) => list[floor(r * list.length) % list.length];
