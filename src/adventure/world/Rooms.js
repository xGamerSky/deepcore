/**
 * Baukasten für Dungeonräume: Hallen und Höhlen aushöhlen, Gänge ziehen, einrichten und beleuchten.
 * Koordinaten: x/z ab der Mitte des Dungeons (bei m = −1 gespiegelt), y über dem Boden (1 = darauf stehen).
 * Türbereiche („lanes“) hält die Einrichtung frei, um einzelne Hindernisse bleibt immer Platz für breite Körper.
 */
import { Plot } from './Houses.js';
import { BLOCK_BY_KEY } from '../../world/BlockRegistry.js';

const { abs, max, min, floor, round, hypot, sin, atan2 } = Math;

/** Gänge: halbe Breite und Höhe. Auch die größten Anführer (MOBS, HIGH) passen aufrecht hindurch */
export const HALL_W = 2;
export const HALL_H = 7;
/** lichte Höhe jedes Raums und der Halle des Endgegners */
export const ROOM_H = 8;
export const BOSS_H = 16;
/** halbe Breite der Halle des Endgegners */
export const BOSS_HALF = 18;

export class Rooms {
  /** m: −1 spiegelt den ganzen Bauplan; turn, dx, dz: Ansicht, gedreht um Vierteldrehungen und verschoben (view) */
  constructor(b, { F, t, m = 1, light }) {
    Object.assign(this, { b, F, t, m, light, turn: 0, dx: 0, dz: 0, s: b.site, plot: new Plot(b, 0, 0, 0), kept: new Set(), taken: [] });
    this.s.lamps ||= [];
  }
  /** derselbe Baukasten mit anderem Nullpunkt: e höher, um (x, z) verschoben und gedreht. Freigehaltene Felder gelten überall */
  view({ x = 0, z = 0, turn = 0, e = 0 }) {
    return Object.assign(Object.create(Rooms.prototype), this, { F: this.F + e, turn, dx: x, dz: z });
  }
  on(e) {
    return e ? this.view({ e }) : this;
  }
  /** Feld im Bauwerk */
  T(x, z) {
    const k = this.turn,
      a = k === 0 ? x : k === 1 ? -z : k === 2 ? -x : z,
      c = k === 0 ? z : k === 1 ? x : k === 2 ? -z : -x;
    return [this.m * (a + this.dx), c + this.dz];
  }
  mix(list, x, y, z) {
    return this.rnd(x, y, z, 5) < 0.25 ? list[1] : list[0];
  }
  wall(x, y, z) {
    return this.mix(this.t.wall, x, y, z);
  }
  rnd(x, y, z, n) {
    const [a, c] = this.T(x, z);
    return this.b.rnd(a, this.F + y + 40, c, n);
  }
  set(x, y, z, k) {
    const [a, c] = this.T(x, z);
    this.b.set(a, this.F + y, c, k);
  }
  get(x, y, z) {
    const [a, c] = this.T(x, z);
    return this.b.get(a, this.F + y, c);
  }
  box(x0, y0, z0, x1, y1, z1, k) {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const v = typeof k === 'function' ? k(x, y, z) : k;
          if (v !== undefined) this.set(x, y, z, v);
        }
  }
  /** Richtung einer Ansicht im Bauwerk */
  dir(dx, dz) {
    const [a, c] = this.T(dx, dz),
      [x, z] = this.T(0, 0);
    return [a - x, c - z];
  }
  stair(x, y, z, mat, dx, dz) {
    const [a, c] = this.T(x, z);
    this.plot.stair(a, this.F + y, c, mat, ...this.dir(dx, dz));
  }
  /** Stuhl oder Regal, das nach (dx, dz) schaut */
  face(x, y, z, kind, dx, dz) {
    const [a, c] = this.T(x, z);
    this.plot.face(a, this.F + y, c, kind, ...this.dir(dx, dz));
  }
  at(x, y, z) {
    const [a, c] = this.T(x, z);
    return this.b.world(a + 0.5, this.F + y, c + 0.5);
  }
  lamp(x, y, z, range = 17, col = this.light) {
    this.s.lamps.push({ ...this.at(x, y, z), range, col });
  }

  // ------------------------------------------------------------------ Aushöhlen

  /** rechteckiger Raum oder Gang; schon ausgehöhlte Stellen anderer Räume bleiben frei */
  carve(x0, z0, x1, z1, h) {
    this.box(x0 - 1, -1, z0 - 1, x1 + 1, h + 1, z1 + 1, (x, y, z) => {
      if (y > 0 && y <= h && x >= x0 && x <= x1 && z >= z0 && z <= z1) return null;
      if (this.get(x, y, z) === 0) return undefined;
      return y <= 0 ? this.mix(this.t.floor, x, y, z) : this.wall(x, y, z);
    });
  }
  /** freie Form aushöhlen: high(x, z) gibt die lichte Höhe an dieser Stelle, 0 heißt Fels */
  hollow(x0, z0, x1, z1, high) {
    const w = x1 - x0 + 5,
      H = new Uint8Array(w * (z1 - z0 + 5)),
      i = (x, z) => x - x0 + 2 + (z - z0 + 2) * w;
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) H[i(x, z)] = high(x, z);
    for (let x = x0 - 1; x <= x1 + 1; x++)
      for (let z = z0 - 1; z <= z1 + 1; z++) {
        const h = H[i(x, z)];
        let top = h;
        for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) top = max(top, H[i(x + a, z + c)]);
        if (!top) continue;
        for (let y = -1; y <= top + 1; y++) {
          if (y > 0 && y <= h) this.set(x, y, z, null);
          else if (this.get(x, y, z) !== 0) this.set(x, y, z, y <= 0 ? this.mix(this.t.floor, x, y, z) : this.wall(x, y, z));
        }
      }
  }
  /** Höhle mit unregelmäßigem Rand und gewölbter Decke */
  cave(q) {
    const { x: X, z: Z, hx, hz, h } = q,
      a1 = this.rnd(X, 1, Z, 1) * 6.28,
      a2 = this.rnd(X, 1, Z, 2) * 6.28;
    this.hollow(X - hx, Z - hz, X + hx, Z + hz, (x, z) => {
      const dx = (x - X) / hx,
        dz = (z - Z) / hz,
        a = atan2(dz, dx),
        d = (abs(dx) ** 2.8 + abs(dz) ** 2.8) ** (1 / 2.8) + 0.07 * sin(3 * a + a1) + 0.05 * sin(7 * a + a2);
      return d >= 1 ? 0 : max(HALL_H, round(h * (1 - 0.42 * d ** 3) + this.rnd(x, 3, z) - 0.5));
    });
  }
  /** runder Saal mit Kuppel (oct: achteckig, flache Decke) */
  dome(q, oct) {
    const { x: X, z: Z, hx, hz, h } = q;
    this.hollow(X - hx, Z - hz, X + hx, Z + hz, (x, z) => {
      const dx = abs(x - X) / (hx + 0.4),
        dz = abs(z - Z) / (hz + 0.4),
        d = oct ? max(dx, dz, (dx + dz) * 0.72) : hypot(dx, dz);
      return d > 1 ? 0 : oct ? h : h - round(d ** 4 * 3);
    });
  }
  dig(q) {
    if (q.cave) this.cave(q);
    else if (q.round || q.oct) this.dome(q, q.oct);
    else this.carve(q.x - q.hx, q.z - q.hz, q.x + q.hx, q.z + q.hz, q.h);
  }
  // ------------------------------------------------------------------ Platz

  keep(x0, z0, x1, z1) {
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) this.kept.add(this.key(x, z));
  }
  isKept(x, z) {
    return this.kept.has(this.key(x, z));
  }
  key(x, z) {
    const [a, c] = this.T(x, z);
    return a * 1024 + c;
  }
  /** Luft über festem Boden, h hoch */
  open(x, z, h = 1) {
    const f = this.get(x, 0, z);
    if (!f || f === BLOCK_BY_KEY.water.id || f === BLOCK_BY_KEY.lava.id) return false;
    for (let y = 1; y <= h; y++) if (this.get(x, y, z) !== 0) return false;
    return true;
  }
  /** Ist das Quadrat um (x, z) frei? lanes: auch keine Türbereiche */
  clear(x, z, rad, h = 1, lanes = true) {
    for (let i = -rad; i <= rad; i++) for (let k = -rad; k <= rad; k++) if (!this.open(x + i, z + k, h) || (lanes && this.isKept(x + i, z + k))) return false;
    return true;
  }
  /** Felder direkt an der Wand, außer in Türbereichen */
  edge(q) {
    const out = [];
    for (let x = q.x - q.hx; x <= q.x + q.hx; x++)
      for (let z = q.z - q.hz; z <= q.z + q.hz; z++) {
        if (!this.clear(x, z, 0)) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, k]) => this.get(x + i, 1, z + k) !== 0 && this.get(x + i, 3, z + k) !== 0)) out.push([x, z]);
      }
    return out;
  }
  /**
   * Freie Stelle für einen Gegner: rad Felder rundherum und h Blöcke Höhe, Abstand zu den anderen.
   * n: Startwert des Zufalls. @returns {object|null} Weltpunkt
   */
  spot(q, rad, h, n, apart = 3.2) {
    for (let i = 0; i < 60; i++) {
      const x = q.x + round((this.rnd(q.x + i, 11, q.z, n) - 0.5) * 2 * (q.hx - 1 - rad)),
        z = q.z + round((this.rnd(q.x, 12, q.z + i, n) - 0.5) * 2 * (q.hz - 1 - rad));
      if (!this.clear(x, z, rad, h, false)) continue;
      const p = this.at(x, 1, z);
      if (this.taken.some((o) => hypot(o.x - p.x, o.z - p.z) < apart)) continue;
      this.taken.push(p);
      return p;
    }
    return null;
  }

  // ------------------------------------------------------------------ Einrichtung

  /** Laterne an einer Kette von der Decke */
  hang(x, z, y, range) {
    let top = y;
    while (top < 24 && this.get(x, top, z) === 0) top++;
    if (this.get(x, y, z) !== 0) return;
    for (let k = y + 1; k < top; k++) this.set(x, k, z, 'fence_metal');
    this.set(x, y, z, 'lantern');
    this.lamp(x, y - 0.6, z, range);
  }
  lights(q) {
    const y = min(q.h - 1, 7),
      far = max(q.hx, q.hz) > 8;
    if (!far) return this.hang(q.x, q.z, y, 18);
    for (const i of [-1, 1]) this.hang(q.x + i * round(q.hx * 0.5), q.z + i * round(q.hz * 0.45), y, 20);
    if (min(q.hx, q.hz) > 10) for (const i of [-1, 1]) this.hang(q.x + i * round(q.hx * 0.5), q.z - i * round(q.hz * 0.45), y, 20);
  }
  /** Wandpfeiler und Deckenbalken gemauerter Räume */
  ribs(q) {
    const k = this.t.wall[1],
      { x: X, z: Z, hx, hz, h } = q;
    for (let i = -hx; i <= hx; i++) {
      if ((i + 100) % 5 !== 0) continue;
      const x = X + i;
      this.box(x, h, Z - hz, x, h, Z + hz, (a, y, c) => (this.get(a, y, c) === 0 ? k : undefined));
      for (const z of [Z - hz, Z + hz]) if (this.clear(x, z, 0)) this.box(x, 1, z, x, h, z, k);
    }
    for (let i = -hz; i <= hz; i++) if ((i + 100) % 5 === 0) for (const x of [X - hx, X + hx]) if (this.clear(x, Z + i, 0)) this.box(x, 1, Z + i, x, h, Z + i, k);
  }
  /** Schutt, Kristalle, Pilze … an den Wänden, einzeln oder gestapelt */
  props(q, share, high = 1) {
    const P = this.t.props;
    for (const [x, z] of this.edge(q)) {
      const v = this.rnd(x, 21, z);
      if (v >= share) continue;
      const n = 1 + floor((v / share) * high);
      for (let y = 1; y <= n; y++) this.set(x, y, z, P[floor(this.rnd(x, 22 + y, z) * P.length)]);
    }
  }
  /** Truhe auf einem Sockel; Rückgabe: Weltpunkt */
  chest(x, z, y = 1, base = 'marble') {
    if (base) this.set(x, y++, z, base);
    this.set(x, y, z, 'chest');
    this.lamp(x, y + 1.6, z, 9, [1, 0.8, 0.4]);
    return this.at(x, y, z);
  }
  /** Truhe an der Wand, möglichst weit weg von den Türen */
  nook(q) {
    let best = null,
      bd = -1;
    for (const [x, z] of this.edge(q)) {
      let d = 99;
      for (const o of q.doors || []) d = min(d, hypot(o[0] - x, o[1] - z));
      // davor muss man stehen können
      if (d > bd && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, k]) => this.clear(x + 2 * i, z + 2 * k, 1, 3, false))) [best, bd] = [[x, z], d];
    }
    return best && this.chest(...best, 1, null);
  }
  /** Säule mit Fuß und Kopf, r: halbe Breite */
  column(x, z, h, r = 1) {
    this.box(x - r, 1, z - r, x + r, h, z + r, (X, y, Z) => {
      const corner = r && abs(X - x) === r && abs(Z - z) === r;
      return y === 1 || y === h ? this.t.wall[0] : corner ? undefined : this.wall(X, y, Z);
    });
  }

  furnish(q) {
    if (!q.cave && !q.round && !q.oct) this.ribs(q);
    const extra = KINDS[q.kind](this, q) || {};
    this.lights(q);
    return extra;
  }
}

/** Zelt mit First längs z, vorn (−z) offen */
const tent = (o, x, z, cloth) => o.box(x - 2, 1, z - 2, x + 2, 3, z + 2, (X, y, Z) => (abs(X - x) + y === 3 || (y === 3 && X === x) ? cloth : Z === z + 2 && abs(X - x) + y < 3 ? cloth : abs(X - x) < 2 && y === 1 && Z === z + 1 ? 'hay' : undefined));

/** Pilz: Stiel bis h, darüber der Hut. Große Hüte hängen so hoch, dass jeder darunter hindurchpasst */
export const toadstool = (o, x, z, h) => {
  const big = h > HALL_H,
    r = big ? 3 : 1,
    teal = o.rnd(x, 76, z) < 0.5,
    cap = (X, y, Z) => (o.get(X, y, Z) === 0 && hypot(X - x, Z - z) <= (y > h + 1 ? r - 1 : r) + 0.3 ? (teal ? 'cap_teal' : 'cap_pink') : undefined);
  o.box(x, 1, z, x, h, z, 'stem');
  o.box(x - r, h + 1, z - r, x + r, h + (big ? 2 : 1), z + r, cap);
  if (big) o.lamp(x + 1.5, h - 2, z + 1.5, 13, teal ? [0.35, 0.95, 0.85] : [1, 0.5, 0.75]);
};

/** Einrichtungen. Jede bekommt den Baukasten und den Raum; Rückgabe: { find: Weltpunkt einer Truhe } */
export const KINDS = {
  /** Säulenhalle mit Tüchern */
  pillars(o, q) {
    const wide = q.hx >= q.hz;
    for (let i = -(wide ? q.hx : q.hz) + 5; i <= (wide ? q.hx : q.hz) - 5; i += 6)
      for (const k of [-1, 1]) {
        const v = k * ((wide ? q.hz : q.hx) - 4),
          [x, z] = wide ? [q.x + i, q.z + v] : [q.x + v, q.z + i];
        if (!o.clear(x, z, 1)) continue;
        o.column(x, z, q.h);
        const [tx, tz] = wide ? [x, z - k * 2] : [x - k * 2, z];
        for (let y = 4; y < q.h; y++) if (o.get(tx, y, tz) === 0) o.set(tx, y, tz, 'cloth_red');
      }
    o.props(q, 0.14, 2);
  },

  /** Bücherei: Regalreihen, dazwischen Lesetische */
  study(o, q) {
    for (let x = q.x - q.hx + 4; x <= q.x + q.hx - 4; x += 5)
      for (const k of [-1, 1]) {
        const z = q.z + k * 4;
        if (!o.clear(x, z, 2)) continue;
        for (let i = -1; i <= 1; i++) for (let y = 1; y <= 3; y++) o.face(x + i, y, z, 'shelf', 0, -k);
      }
    for (const i of [-4, 0, 4]) {
      if (!o.clear(q.x + i, q.z, 1)) continue;
      o.set(q.x + i, 1, q.z, 'table');
      o.face(q.x + i, 1, q.z + 1, 'chair', 0, -1);
    }
    for (const [x, z] of o.edge(q)) if (o.rnd(x, 81, z) < 0.3 && o.get(x, 1, z - 1) && !o.get(x, 1, z + 1)) for (let y = 1; y <= 3; y++) o.face(x, y, z, 'shelf', 0, 1);
  },

  /** Küche: gemauerter Herd mit Glut, lange Tafel, Kräuter unter der Decke */
  kitchen(o, q) {
    const z = q.z - q.hz;
    for (const x of [q.x - 4, q.x + 4, q.x]) {
      if (!o.clear(x, z + 1, 1)) continue;
      o.box(x - 1, 1, z, x + 1, q.h, z, 'cobble');
      o.box(x - 1, 1, z + 1, x + 1, 1, z + 1, (X) => (X === x ? 'magmarock' : 'cobble'));
      o.box(x - 1, 4, z + 1, x + 1, 4, z + 1, 'slab_stonebrick');
      o.lamp(x, 2.4, z + 2, 14, [1, 0.55, 0.2]);
      break;
    }
    for (let x = q.x - q.hx + 4; x <= q.x + q.hx - 4; x++) {
      if (!o.clear(x, q.z + 2, 1)) continue;
      o.set(x, 1, q.z + 2, 'table');
      if ((x - q.x) % 2 === 0) o.face(x, 1, q.z + 3, 'chair', 0, -1);
    }
    for (let x = q.x - q.hx + 2; x < q.x + q.hx; x += 3) for (let y = q.h; y > q.h - 2; y--) if (o.get(x, y, q.z - 2) === 0) o.set(x, y, q.z - 2, y === q.h ? 'fence_planks_dark' : 'leaves');
    o.props(q, 0.06);
  },

  /** Schlafsaal: Lager aus Stroh und Decken in zwei Reihen */
  sleep(o, q) {
    for (let x = q.x - q.hx + 1; x <= q.x + q.hx - 1; x += 3)
      for (const k of [-1, 1]) {
        const z = q.z + k * q.hz;
        if (!o.clear(x, z, 0) || !o.clear(x, z - k, 0) || !o.clear(x, z - k * 2, 0)) continue;
        o.set(x, 1, z, 'hay');
        o.set(x, 1, z - k, 'slab_planks_dark');
        if (o.rnd(x, 82, z) < 0.5) o.set(x, 2, z, 'cloth_white');
      }
    if (o.clear(q.x, q.z, 1)) {
      o.set(q.x, 1, q.z, 'table');
      for (const d of [-1, 1]) o.face(q.x + d, 1, q.z, 'chair', -d, 0);
    }
  },

  /** Waffenkammer: Ständer an den Wänden, Übungspuppen in der Mitte */
  armory(o, q) {
    for (const k of [-1, 1])
      for (let x = q.x - q.hx + 2; x <= q.x + q.hx - 2; x += 4) {
        const z = q.z + k * q.hz;
        if (!o.clear(x, z, 0) || !o.clear(x + 1, z, 0) || !o.clear(x - 1, z, 0)) continue;
        for (const d of [-1, 1]) o.box(x + d, 1, z, x + d, 3, z, 'fence_planks_dark');
        o.box(x - 1, 4, z, x + 1, 4, z, 'dark_oak_log');
        o.box(x, 1, z, x, 3, z, 'fence_metal');
      }
    for (const [i, k] of [[-4, 0], [4, 0], [0, 4], [0, -4]]) {
      const x = q.x + i,
        z = q.z + k;
      if (!o.clear(x, z, 2)) continue;
      o.set(x, 1, z, 'fence_planks_dark');
      o.set(x, 2, z, 'hay');
      o.set(x, 3, z, 'pumpkin_3');
      for (const d of [-1, 1]) o.set(x + d, 2, z, 'fence_planks_dark');
    }
  },

  /** Schmiede: Esse unter einem Rauchfang, Amboss, Wasserbecken */
  forge(o, q) {
    const z = q.z - q.hz;
    for (const x of [q.x, q.x - 4, q.x + 4]) {
      if (!o.clear(x, z + 1, 1) || !o.clear(x - 2, z, 0) || !o.clear(x + 2, z, 0)) continue;
      o.box(x - 2, 1, z, x + 2, q.h, z + 1, (X, y, Z) => (y === 1 ? (abs(X - x) < 2 ? 'magmarock' : 'stonebrick') : Z === z || abs(X - x) === 2 ? (y < 6 || abs(X - x) < 2 ? 'stonebrick' : undefined) : y > 4 && abs(X - x) < 2 ? 'stonebrick' : undefined));
      o.lamp(x, 3, z + 2.4, 18, [1, 0.45, 0.15]);
      break;
    }
    for (const i of [-4, 4]) if (o.clear(q.x + i, q.z + 2, 1)) {
      o.set(q.x + i, 1, q.z + 2, 'dark_oak_log');
      o.set(q.x + i, 2, q.z + 2, 'steel_dark');
    }
    if (o.clear(q.x, q.z + 3, 1)) o.box(q.x - 1, 0, q.z + 3, q.x + 1, 0, q.z + 4, 'water');
    o.props(q, 0.06);
  },

  /** eingestürzter Raum: Schutthaufen und gebrochene Säulen */
  ruin(o, q) {
    for (let i = 0; i < 16; i++) {
      const x = q.x + round((o.rnd(q.x + i, 83, q.z) - 0.5) * 2 * (q.hx - 1)),
        z = q.z + round((o.rnd(q.x, 84, q.z + i) - 0.5) * 2 * (q.hz - 1));
      if (!o.clear(x, z, 3)) continue;
      if (i & 1) o.column(x, z, 2 + floor(o.rnd(x, 85, z) * 4), 0);
      else o.box(x - 1, 1, z - 1, x + 1, 2, z + 1, (X, y, Z) => (abs(X - x) + abs(Z - z) + y * 1.4 < 3.4 - o.rnd(X, y, Z) ? (y === 1 && o.rnd(X, 86, Z) < 0.4 ? 'gravel' : o.t.wall[1]) : undefined));
    }
    for (const [x, z] of o.edge(q)) if (o.rnd(x, 87, z) < 0.2) o.set(x, 1, z, o.rnd(x, 88, z) < 0.5 ? 'slab_stone' : o.t.wall[1]);
  },

  /** Brunnenhof: gemauerter Brunnen, Bänke */
  well(o, q) {
    if (o.clear(q.x, q.z, 2)) {
      o.box(q.x - 2, 1, q.z - 2, q.x + 2, 1, q.z + 2, (x, y, z) => (max(abs(x - q.x), abs(z - q.z)) === 2 ? (abs(x - q.x) + abs(z - q.z) < 4 ? o.t.wall[0] : undefined) : 'water'));
      for (const d of [-2, 2]) o.box(q.x + d, 2, q.z, q.x + d, 4, q.z, 'dark_oak_log');
      o.box(q.x - 2, 5, q.z - 1, q.x + 2, 5, q.z + 1, (x, y, z) => (z === q.z ? 'planks_dark' : 'slab_planks_dark'));
    }
    for (const [i, k] of [[-5, 4], [5, -4]]) for (let d = -1; d <= 1; d++) if (o.clear(q.x + i + d, q.z + k, 1)) o.set(q.x + i + d, 1, q.z + k, 'slab_planks_dark');
    o.props(q, 0.08);
  },

  /** Kerker: vergitterte Zellen an zwei Wänden, die Türen stehen offen */
  cells(o, q) {
    let find = null;
    for (const k of [-1, 1]) {
      const back = q.z + k * q.hz;
      for (let x0 = q.x - q.hx; x0 + 5 <= q.x + q.hx; x0 += 5) {
        let ok = true;
        for (let x = x0; x <= x0 + 5; x++) for (let i = 0; i < 6; i++) if (o.isKept(x, back - k * i) || o.get(x, 0, back - k * i) === undefined) ok = false;
        if (!ok) continue;
        for (let i = 0; i <= 4; i++)
          for (let x = x0; x <= x0 + 5; x++)
            for (let y = 1; y <= 5; y++) {
              const side = x === x0 || x === x0 + 5,
                z = back - k * i;
              o.set(x, y, z, y === 5 || side ? o.t.wall[0] : i < 4 ? null : x === x0 + 2 || x === x0 + 3 ? (y > 3 ? 'fence_metal' : null) : 'fence_metal');
            }
        o.set(x0 + 1, 1, back, 'hay');
        o.set(x0 + 1, 1, back - k, 'hay');
        if (!find) {
          find = o.chest(x0 + 4, back, 1, null);
        } else if (o.rnd(x0, 4, back) < 0.6) o.set(x0 + 4, 1, back, 'slab_planks_dark');
      }
    }
    o.props(q, 0.08);
    return { find };
  },

  /** Zisterne: tiefes Becken, darüber ein Steg */
  pool(o, q) {
    const rx = q.hx - 5,
      rz = q.hz - 5,
      wide = q.hx >= q.hz;
    o.box(q.x - rx - 1, -3, q.z - rz - 1, q.x + rx + 1, 0, q.z + rz + 1, (x, y, z) => {
      const dx = abs(x - q.x),
        dz = abs(z - q.z),
        d = q.cave ? hypot(dx / (rx + 0.5), dz / (rz + 0.5)) : max(dx / (rx + 0.5), dz / (rz + 0.5));
      if (d > 1) return y ? o.wall(x, y, z) : q.cave ? undefined : o.t.wall[1];
      if (y === -3) return o.wall(x, y, z);
      if (y === 0 && abs(wide ? z - q.z : x - q.x) <= 1) return 'planks_dark';
      return 'water';
    });
    o.props(q, 0.16, 2);
  },

  /** Umlaufende Galerie mit Treppe; oben steht eine Truhe */
  gallery(o, q) {
    const Y = 7,
      W = 4,
      ix = q.hx - W,
      iz = q.hz - W;
    // Treppe an einer Innenseite, wo sie keine Tür verstellt
    let stair = null;
    for (const [k, d] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      let ok = true;
      for (let i = -1; i <= Y; i++) for (let w = 0; w < 3; w++) if (o.isKept(q.x + d * (i - 3), q.z + k * (iz - w))) ok = false;
      if (ok) {
        stair = [k, d];
        break;
      }
    }
    if (!stair || q.h < 13) return KINDS.pillars(o, q);
    o.box(q.x - q.hx, Y, q.z - q.hz, q.x + q.hx, Y + 1, q.z + q.hz, (x, y, z) => {
      const dx = abs(x - q.x),
        dz = abs(z - q.z);
      if (dx <= ix && dz <= iz) return undefined;
      if (y === Y) return 'planks_dark';
      return dx <= ix + 1 && dz <= iz + 1 ? 'fence_planks_dark' : undefined;
    });
    for (const i of [-1, 1]) for (const k of [-1, 1]) {
      const x = q.x + i * (ix + 1),
        z = q.z + k * (iz + 1);
      if (!o.isKept(x, z)) o.box(x, 1, z, x, q.h, z, o.t.wall[1]);
    }
    const [k, d] = stair;
    for (let i = 0; i < Y; i++)
      for (let w = 0; w < 3; w++) {
        const x = q.x + d * (i - 3),
          z = q.z + k * (iz - w);
        for (let y = 1; y <= i; y++) o.set(x, y, z, o.t.wall[0]);
        o.stair(x, i + 1, z, 'stonebrick', d, 0);
      }
    // oben an der Treppe fehlt das Geländer
    for (const i of [2, 3]) o.set(q.x + d * i, Y + 1, q.z + k * (iz + 1), null);
    o.props(q, 0.12, 2);
    for (const i of [-1, 1]) o.lamp(q.x + i * ix, Y + 3, q.z - k * iz, 14);
    return { find: o.chest(q.x - d * (q.hx - 1), q.z - k * (q.hz - 1), Y + 1, null) };
  },

  /** Heiligtum: Stufenpodest mit Kristall, Becken aus Obsidian */
  shrine(o, q) {
    const c = o.t.crystal || 'crystal_teal';
    if (o.clear(q.x, q.z, 2)) {
      o.box(q.x - 2, 1, q.z - 2, q.x + 2, 1, q.z + 2, (x, y, z) => (max(abs(x - q.x), abs(z - q.z)) === 2 ? 'slab_stonebrick' : 'marble'));
      o.box(q.x, 2, q.z, q.x, 2, q.z, 'obsidian');
      o.box(q.x - 1, 4, q.z - 1, q.x + 1, 6, q.z + 1, (x, y, z) => (abs(x - q.x) + abs(z - q.z) + abs(y - 5) < 2 ? c : undefined));
      o.lamp(q.x, 5, q.z, 16, o.t.glow || [0.4, 0.9, 1]);
    }
    for (const i of [-1, 1]) for (const k of [-1, 1]) {
      const x = q.x + i * (q.hx - 3),
        z = q.z + k * (q.hz - 3);
      if (!o.clear(x, z, 1)) continue;
      o.box(x, 1, z, x, 4, z, o.t.wall[0]);
      o.set(x, 5, z, c);
    }
    o.props(q, 0.05);
  },

  /** Tropfsteinhöhle */
  grotto(o, q) {
    for (let i = 0; i < 40; i++) {
      const x = q.x + round((o.rnd(q.x + i, 31, q.z) - 0.5) * 2 * q.hx),
        z = q.z + round((o.rnd(q.x, 32, q.z + i) - 0.5) * 2 * q.hz),
        big = o.rnd(x, 33, z) < 0.5 ? 1 : 0;
      // an den Wänden kommt noch Kram dazu: vier Felder Abstand, dann passen auch breite Gegner vorbei
      if (!o.clear(x, z, big + 4)) continue;
      const n = 2 + big * 2 + floor(o.rnd(x, 34, z) * 3);
      o.box(x - big, 1, z - big, x + big, n, z + big, (X, y, Z) => ((abs(X - x) + abs(Z - z)) * (n / 2) + y <= n ? o.wall(X, y, Z) : undefined));
    }
    // Zapfen an der Decke, hoch genug für jeden Kopf
    for (let x = q.x - q.hx; x <= q.x + q.hx; x++)
      for (let z = q.z - q.hz; z <= q.z + q.hz; z++) {
        const v = o.rnd(x, 35, z);
        if (v > 0.07 || o.get(x, 8, z) !== 0) continue;
        let top = 8;
        while (top < 20 && o.get(x, top, z) === 0) top++;
        for (let y = top - 1; y >= max(8, top - 1 - v * 40); y--) o.set(x, y, z, o.wall(x, y, z));
      }
    for (const [x, z] of o.edge(q)) if (o.rnd(x, 36, z) < 0.05) o.set(x, 1, z, o.t.crystal || 'crystal_amber');
    o.props(q, 0.05);
  },

  /** Pilzwald: hohe Pilze mit leuchtendem Hut über den Köpfen, dazwischen kleine */
  fungi(o, q) {
    for (let i = 0; i < 44; i++) {
      const x = q.x + round((o.rnd(q.x + i, 71, q.z) - 0.5) * 2 * q.hx),
        z = q.z + round((o.rnd(q.x, 72, q.z + i) - 0.5) * 2 * q.hz);
      // unter den hohen steht nur der Stiel im Weg
      const tall = o.get(x, HALL_H + 2, z) === 0 && o.rnd(x, 73, z) < 0.7;
      if (o.clear(x, z, tall ? 3 : 4)) toadstool(o, x, z, tall ? HALL_H + 1 : 2 + floor(o.rnd(x, 74, z) * 2));
    }
    for (const [x, z] of o.edge(q)) if (o.rnd(x, 75, z) < 0.16) o.set(x, 1, z, 'mushroom_red');
    o.props(q, 0.06);
  },

  /** Lager der Bewohner: Zelte um eine Glut */
  camp(o, q) {
    if (o.clear(q.x, q.z, 2)) {
      o.box(q.x - 1, 1, q.z - 1, q.x + 1, 1, q.z + 1, (x, y, z) => (x === q.x && z === q.z ? 'magmarock' : 'slab_stone'));
      o.lamp(q.x, 2.4, q.z, 17, [1, 0.55, 0.2]);
    }
    let n = 0;
    for (const [i, k] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const x = q.x + i * (q.hx - 5),
        z = q.z + k * (q.hz - 5);
      if (o.clear(x, z, 3)) tent(o, x, z, n++ & 1 ? 'cloth_white' : 'cloth_red');
    }
    o.props(q, 0.2, 2);
  },

  /** Spinnennest: Netze unter der Decke und in den Winkeln, Eier auf dem Boden */
  nest(o, q, big) {
    // in der Halle der Königin bleibt der Boden frei
    const eggs = big ? 0 : 26;
    for (let i = 0; i < eggs; i++) {
      const x = q.x + round((o.rnd(q.x + i, 41, q.z) - 0.5) * 2 * q.hx),
        z = q.z + round((o.rnd(q.x, 42, q.z + i) - 0.5) * 2 * q.hz);
      if (!o.clear(x, z, 5)) continue;
      const r = o.rnd(x, 43, z) < 0.4 ? 1.5 : 1;
      o.box(x - 1, 1, z - 1, x + 1, 2, z + 1, (X, y, Z) => (hypot(X - x, (y - 1) * 0.9, Z - z) <= r ? 'cloth_white' : undefined));
    }
    for (let x = q.x - q.hx; x <= q.x + q.hx; x++)
      for (let z = q.z - q.hz; z <= q.z + q.hz; z++) {
        // Fäden: zwei Scharen von Linien, die sich kreuzen
        if (((x + z) % 7 !== 0 && (x - z) % 9 !== 0) || o.rnd(x, 44, z) < 0.25) continue;
        let top = HALL_H + 1;
        if (o.get(x, top, z) !== 0) continue;
        while (top < 20 && o.get(x, top, z) === 0) top++;
        o.set(x, top - 1, z, 'cloth_white');
      }
    for (const [x, z] of o.edge(q)) {
      const v = o.rnd(x, 45, z);
      if (v < 0.22) for (let y = 1 + floor(v * 14); y <= 6; y++) if (o.get(x, y, z) === 0) o.set(x, y, z, 'cloth_white');
    }
    o.props(q, 0.05);
  },

  /** Stollen: Holzstützen, Erzadern in den Wänden, abgestellte Lore */
  mine(o, q) {
    const wide = q.hx >= q.hz;
    for (const i of [-1, 0, 1])
      for (const k of [-1, 1]) {
        const u = i * round((wide ? q.hx : q.hz) * 0.55),
          v = k * ((wide ? q.hz : q.hx) - 4),
          [x, z] = wide ? [q.x + u, q.z + v] : [q.x + v, q.z + u];
        if (!o.clear(x, z, 1)) continue;
        for (let y = 1; y < 20 && o.get(x, y, z) === 0; y++) o.set(x, y, z, 'dark_oak_log');
      }
    const ore = o.t.ore || ['coal', 'iron'];
    for (let x = q.x - q.hx - 1; x <= q.x + q.hx + 1; x++)
      for (let z = q.z - q.hz - 1; z <= q.z + q.hz + 1; z++)
        for (let y = 1; y <= 6; y++) if (o.get(x, y, z) && o.rnd(x >> 1, (y >> 1) + 50, z >> 1) < 0.16 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => o.get(x + a, y, z + c) === 0) && o.get(x, 0, z)) o.set(x, y, z, ore[floor(o.rnd(x >> 2, 51, z >> 2) * ore.length)]);
    if (o.clear(q.x, q.z, 2)) {
      o.box(q.x - 1, 1, q.z - 1, q.x + 1, 1, q.z + 1, 'cobble');
      o.box(q.x, 2, q.z, q.x, 2, q.z, ore[0]);
      o.set(q.x + 1, 2, q.z, ore[1]);
    }
    o.props(q, 0.15, 2);
  },

  /** Grabkammer: Sarkophage in zwei Reihen */
  graves(o, q) {
    const wide = q.hx >= q.hz,
      [hu, hv] = wide ? [q.hx, q.hz] : [q.hz, q.hx];
    for (let u = -hu + 3; u <= hu - 3; u += 4)
      for (const k of [-1, 1]) {
        const v = k * (hv - 3),
          [x, z] = wide ? [q.x + u, q.z + v] : [q.x + v, q.z + u];
        if (!o.clear(x, z, 1)) continue;
        for (let i = -1; i <= 1; i++) for (const y of [1, 2]) o.set(wide ? x : x + i, y, wide ? z + i : z, y === 1 ? 'marble' : 'slab_stonebrick');
      }
    o.props(q, 0.08);
  },

  /** Schatzkammer: Goldhaufen in den Ecken, in der Mitte die Truhe */
  vault(o, q) {
    const gem = o.t.crystal || 'crystal_amber';
    for (const i of [-1, 1]) for (const k of [-1, 1]) {
      const X = q.x + i * (q.hx - 1),
        Z = q.z + k * (q.hz - 1);
      o.box(X - 2, 1, Z - 2, X + 2, 3, Z + 2, (x, y, z) => (o.clear(x, z, 0) || (y > 1 && o.get(x, y, z) === 0 && o.get(x, y - 1, z)) ? (hypot(x - X, z - Z) + y * 0.9 < 2.9 - o.rnd(x, y, z) * 0.8 ? (o.rnd(x, 62, z) < 0.14 && y > 1 ? gem : 'oldgold') : undefined) : undefined));
      o.lamp(X - i * 2, 2.5, Z - k * 2, 8, [1, 0.8, 0.35]);
    }
    const ok = o.clear(q.x, q.z, 2);
    if (ok) o.box(q.x - 1, 1, q.z - 1, q.x + 1, 1, q.z + 1, 'marble');
    return { find: ok ? o.chest(q.x, q.z, 2, null) : null, guard: true };
  },

  /** leer bis auf Kram an den Wänden */
  plain(o, q) {
    o.props(q, 0.12);
  },
};
