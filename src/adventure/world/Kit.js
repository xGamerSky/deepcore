/**
 * Baukasten für ganze Dungeons: Ein Bauplan (Blueprints.js) meldet Räume und Gänge an, der Baukasten hebt sie aus, richtet sie
 * ein und setzt Gegner, Truhen, Fallen, Geheimkammer, Runen, Tor und die Halle des Endgegners. Alle Angaben ab der Mitte des
 * Dungeons, x bei m = −1 gespiegelt; e: Höhe eines Raums über dem tiefsten Boden.
 */
import { Rooms, HALL_H, BOSS_H, BOSS_HALF } from './Rooms.js';
import { RUNES, RUNE_BASE } from './Runes.js';
import { WARM } from './Houses.js';
import { mobBody } from '../Rules.js';

const { abs, max, min, floor, ceil, round, hypot, sign, sin } = Math;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Kit {
  constructor(b, r, { F, t, level }) {
    Object.assign(this, { b, r, F, t, level, s: b.site, rooms: [], ways: [], spawns: [], finds: [], traps: [], later: [], runes: [], gate: null, n: 0 });
    this.o = new Rooms(b, { F, t, m: r(3) < 0.5 ? 1 : -1, light: t.light || WARM });
    this.small = level <= 3;
  }
  /** nächste Zufallszahl des Bauplans */
  v() {
    return this.r(3000 + this.n++);
  }
  pick(l) {
    return l[floor(this.v() * l.length) % l.length];
  }
  /** Liste in zufälliger Reihenfolge */
  mix(l) {
    const a = [...l];
    for (let i = a.length - 1; i > 0; i--) {
      const k = floor(this.v() * (i + 1)) % (i + 1);
      [a[i], a[k]] = [a[k], a[i]];
    }
    return a;
  }

  // ------------------------------------------------------------------ Bauplan

  /**
   * Raum anmelden. opt: cave | round | oct: Form · e: Höhe · n: Zahl der Gegner · calm: keine Gegner · at: feste Plätze [[x, z]] ·
   * dug: schon ausgehoben · deco(o, q): eigene Einrichtung nach der des Raums · hidden: zählt nicht als Raum
   */
  room(x, z, hx, hz, h, kind = 'plain', opt = {}) {
    const q = { x, z, hx, hz, h, kind, e: 0, doors: [], ...opt };
    this.rooms.push(q);
    return q;
  }
  boss(x, z, opt = {}) {
    return (this.B = this.room(x, z, BOSS_HALF, BOSS_HALF, BOSS_H, 'boss', { boss: true, ...opt }));
  }
  /**
   * Gang von a nach b. via: Knickpunkte [[x, z]] · turn: 'x' oder 'z' biegt einmal ab und beginnt in dieser Richtung, sonst in der
   * Mitte · from, to: Anschlusspunkte statt der Raummitten · worm: gewundener Höhlengang, Zahl = Ausschlag · w, h: halbe Breite und Höhe · gate: Runentor · trap: Fallen erlaubt
   */
  way(a, b, opt = {}) {
    const q = { a, b, w: 2, h: HALL_H, trap: true, ...opt };
    this.ways.push(q);
    return q;
  }

  // ------------------------------------------------------------------ Ausheben

  dig() {
    this.before?.(this.o);
    for (const q of this.rooms) if (!q.dug) this.o.on(q.e).dig(q);
    for (const w of this.ways) w.worm === undefined ? this.hall(w) : this.worm(w);
    this.carveLate?.(this.o);
  }
  /** rechtwinkliger Gang, bei verschieden hohen Räumen mit Treppe im längsten Stück */
  hall(W) {
    const { a, b, w, h } = W,
      [ax, az] = W.from || [a.x, a.z],
      [bx, bz] = W.to || [b.x, b.z],
      p = [[ax, az], ...(W.via || []), [bx, bz]];
    if (!W.via && ax !== bx && az !== bz) {
      const along = W.turn ? W.turn === 'x' : abs(a.x - b.x) - a.hx - b.hx > abs(a.z - b.z) - a.hz - b.hz;
      if (W.turn) p.splice(1, 0, along ? [bx, az] : [ax, bz]);
      else {
        // Knick in der Mitte zwischen den beiden Wänden
        const mid = along ? round((a.x + sign(b.x - a.x) * a.hx + b.x - sign(b.x - a.x) * b.hx) / 2) : round((a.z + sign(b.z - a.z) * a.hz + b.z - sign(b.z - a.z) * b.hz) / 2);
        p.splice(1, 0, ...(along ? [[mid, az], [mid, bz]] : [[ax, mid], [bx, mid]]));
      }
    }
    // einzelne Schritte; out: zwischen den Räumen
    const inside = (q, x, z) => abs(x - q.x) <= q.hx && abs(z - q.z) <= q.hz,
      steps = [];
    for (let i = 1; i < p.length; i++) {
      const [x0, z0] = p[i - 1],
        [x1, z1] = p[i],
        ux = sign(x1 - x0),
        uz = sign(z1 - z0);
      for (let k = i > 1 ? 1 : 0; k <= abs(x1 - x0) + abs(z1 - z0); k++) steps.push({ x: x0 + ux * k, z: z0 + uz * k, ux, uz, i });
    }
    let s0 = 0,
      s1 = steps.length - 1;
    while (s0 < s1 && inside(a, steps[s0].x, steps[s0].z)) s0++;
    while (s1 > s0 && inside(b, steps[s1].x, steps[s1].z)) s1--;
    W.out = steps.slice(s0, s1 + 1);
    const d = b.e - a.e,
      n = abs(d);
    let from = s1 + 1;
    if (n) {
      // das längste gerade Stück zwischen den Räumen
      let best = 0;
      for (let i = s0; i <= s1; ) {
        let k = i;
        while (k <= s1 && steps[k].i === steps[i].i) k++;
        if (k - i > best) [best, from] = [k - i, i];
        i = k;
      }
      if (best < n) throw new Error(`Treppe zu kurz: ${best} < ${n} (${this.t.key})`);
      from += floor((best - n) / 2);
    }
    const e = (k) => a.e + sign(d) * max(0, min(n, k - from + 1));
    // gerade Stücke am Stück, Stufen einzeln
    for (let i = 0; i < steps.length; ) {
      let k = i;
      const q = steps[i],
        flat = (c) => !n || c < from || c >= from + n;
      if (!flat(i)) {
        this.step(W, q, e(i), sign(d));
        i++;
        continue;
      }
      while (k + 1 < steps.length && steps[k + 1].i === q.i && flat(k + 1) && e(k + 1) === e(i)) k++;
      const g = steps[k],
        o = this.o.on(e(i)),
        // an einer Treppe endet das Stück genau, sonst ragt es für die Ecken um die halbe Breite hinaus
        A = n && i === from + n ? 0 : w,
        E = n && k === from - 1 ? 0 : w,
        xs = q.ux ? [q.x - q.ux * A, g.x + q.ux * E] : [q.x - w, q.x + w],
        zs = q.uz ? [q.z - q.uz * A, g.z + q.uz * E] : [q.z - w, q.z + w];
      o.carve(min(...xs), min(...zs), max(...xs), max(...zs), h);
      i = k + 1;
    }
    // Türen und freie Bahn: in Höhlen bis zur Mitte, sonst fünf Felder weit
    a.doors.push([steps[s0].x, steps[s0].z]);
    b.doors.push([steps[s1].x, steps[s1].z]);
    steps.forEach((c, k) => {
      const near = k < s0 ? s0 - k : k > s1 ? k - s1 : 0;
      if (near > 5 && !(k < s0 ? a : b).cave) return;
      const v = near ? w : w + 1;
      this.o.keep(c.x - v, c.z - v, c.x + v, c.z + v);
    });
    W.len = steps[s1].i === steps[s0].i ? s1 - s0 : 0;
  }
  /** eine Stufe eines Gangs */
  step(W, { x, z, ux, uz }, e, up) {
    const o = this.o.on(up > 0 ? e : e + 1),
      { w, h } = W;
    for (let v = -w - 1; v <= w + 1; v++) {
      const X = x + (uz ? v : 0),
        Z = z + (ux ? v : 0),
        edge = abs(v) === w + 1;
      for (let y = -2; y <= h + 2; y++) {
        const solid = edge || y < 0 || y > h;
        if (solid && o.get(X, y, Z) === 0) continue;
        if (!solid && !y) o.stair(X, 0, Z, this.t.step || 'stonebrick', up * ux, up * uz);
        else o.set(X, y, Z, !solid ? null : y < 0 ? o.mix(this.t.floor, X, y, Z) : o.wall(X, y, Z));
      }
    }
  }
  /** gewundener Höhlengang zwischen zwei gleich hohen Räumen */
  worm(W) {
    const { a, b, h } = W,
      o = this.o.on(a.e),
      dx = b.x - a.x,
      dz = b.z - a.z,
      len = hypot(dx, dz),
      n = ceil(len / 2),
      f = this.v() * 6,
      pts = Array.from({ length: n + 1 }, (_, i) => {
        const u = i / n,
          q = sin(u * Math.PI) * sin(u * 5 + f) * W.worm;
        return [a.x + dx * u - (dz / len) * q, a.z + dz * u + (dx / len) * q];
      }),
      near = (x, z) => {
        let d = 99;
        for (const [X, Z] of pts) d = min(d, hypot(X - x, Z - z));
        return d;
      },
      w = W.w + 0.5,
      xs = pts.map((p) => p[0]),
      zs = pts.map((p) => p[1]);
    o.hollow(floor(min(...xs) - w - 1), floor(min(...zs) - w - 1), ceil(max(...xs) + w + 1), ceil(max(...zs) + w + 1), (x, z) => {
      const d = near(x, z) + (o.rnd(x, 2, z) - 0.5) * 0.5;
      return d > w ? 0 : max(HALL_H, round(h * (1 - 0.3 * (d / w) ** 3)));
    });
    for (const [X, Z] of pts) o.keep(floor(X - 1.5), floor(Z - 1.5), ceil(X + 1.5), ceil(Z + 1.5));
    const out = (q, [x, z]) => hypot((x - q.x) / q.hx, (z - q.z) / q.hz) > 0.9;
    a.doors.push((pts.find((p) => out(a, p)) || pts[0]).map(round));
    b.doors.push(([...pts].reverse().find((p) => out(b, p)) || pts[n]).map(round));
    W.pts = pts;
  }
  /** Steg oder Brücke von Plattform zu Plattform; Höhen ae, be werden mit halben Stufen überbrückt */
  deck(ax, az, ae, bx, bz, be, w, key, slab, under) {
    const o = this.o,
      len = hypot(bx - ax, bz - az);
    for (let x = floor(min(ax, bx) - w - 1); x <= max(ax, bx) + w + 1; x++)
      for (let z = floor(min(az, bz) - w - 1); z <= max(az, bz) + w + 1; z++) {
        const u = max(0, min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (len * len)));
        if (hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u) > w) continue;
        o.keep(x, z, x, z);
        const y = round((ae + (be - ae) * max(0, min(1, (u * len - 3) / (len - 6)))) * 2) / 2,
          Y = floor(y);
        if (o.get(x, Y, z) && o.get(x, Y, z) !== undefined && !this.wet(x, Y, z)) continue;
        if (y === Y) o.set(x, Y, z, key);
        else {
          o.set(x, Y, z, key);
          o.set(x, Y + 1, z, slab);
        }
        under?.(x, Y - 1, z);
      }
  }
  wet(x, y, z) {
    return this.o.get(x, y, z) === this.water;
  }

  // ------------------------------------------------------------------ Einrichtung

  /** Gegner an einen festen Platz; ist er verbaut, rückt er an den nächsten freien */
  put(x, z, e = 0, lift = 0, kind = null) {
    const t = this.t,
      k = kind || t.mobs[floor(this.r(170 + this.spawns.length * 3) * t.mobs.length) % t.mobs.length],
      B = mobBody(k, 1, this.level + 5),
      rad = B.r + B.len > 0.9 ? 2 : 1,
      o = this.o.on(e),
      H = min(HALL_H, ceil(B.top) + 1);
    for (let d = 0; d < 6; d++)
      for (const [i, n] of d ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] : [[0, 0]]) {
        const X = round(x + i * d),
          Z = round(z + n * d);
        if (!o.clear(X, Z, rad, H, false)) continue;
        const p = o.at(X, 1, Z);
        if (this.o.taken.some((c) => hypot(c.x - p.x, c.z - p.z) < 2.4)) continue;
        this.o.taken.push(p);
        this.spawns.push({ ...p, k, e: lift });
        return true;
      }
    return false;
  }
  /** Truhe zum Finden an einen festen Platz */
  find(x, z, e = 0, y = 1, base = null) {
    this.finds.push(this.o.on(e).chest(x, z, y, base));
  }
  trap(x, z, r, at, every = 4.4, e = 0) {
    this.traps.push({ ...this.o.on(e).at(x, 1, z), r, at, every });
  }
  /** Runenstein; der Platz davor bleibt frei */
  rune(x, z, e = 0) {
    const o = this.o.on(e),
      i = this.runes.length;
    o.keep(x - 2, z - 2, x + 2, z + 2);
    for (const [X, Z] of [[x, z]]) {
      o.set(X, 1, Z, RUNE_BASE[0]);
      o.set(X, 2, Z, RUNES[i].key);
      for (let y = 3; y <= 4; y++) o.set(X, y, Z, null);
    }
    o.lamp(x, 3, z, 11, [1, 3, 5].map((k) => parseInt(RUNES[i].color.slice(k, k + 2), 16) / 255));
    this.runes.push({ ...o.at(x, 1, z), c: i });
  }
  /** Tor am Anfang eines Gangs, darüber die Reihenfolge der Runen von links nach rechts */
  shut(W) {
    const { s, o, r, t } = this,
      q = W.out[0],
      { x, z, ux, uz } = q,
      side = (v) => [x + (uz ? v : 0), z + (ux ? v : 0)],
      order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const k = floor(r(60 + i) * (i + 1)) % (i + 1);
      [order[i], order[k]] = [order[k], order[i]];
    }
    for (let v = -7; v <= 7; v++) for (let y = W.h + 1; y <= W.h + 5; y++) o.set(side(v)[0], y, side(v)[1], y > W.h + 1 && y < W.h + 5 && abs(v) < 7 ? 'obsidian' : t.wall[0]);
    // rechts von einem, der aufs Tor zugeht
    const right = o.m * (ux ? -ux : uz);
    order.forEach((c, i) => {
      const v = right * (i * 3 - 4.5);
      for (const k of [floor(v), floor(v) + 1]) o.set(side(k)[0], W.h + 3, side(k)[1], RUNES[c].key);
    });
    o.lamp(x - ux * 3, W.h + 3, z - uz * 3, 17, [1, 1, 1]);
    const gate = [];
    for (let y = 1; y <= W.h; y++)
      for (let v = -W.w; v <= W.w; v++) {
        const [X, Z] = side(v);
        o.set(X, y, Z, t.gate);
        gate.push([s.x + o.m * X, s.y + this.F + y, s.z + Z]);
      }
    this.gate = { order, gate, gateBlock: t.gate, gateAt: o.at(x, 1, z) };
  }

  /** Geheimkammer hinter einer losen Mauer: neben einem Raum, wo noch Fels ist */
  secret() {
    const { s, o: O, t } = this,
      all = this.mix(this.rooms.filter((q) => !q.boss && !q.dug && !q.hidden && !q.calm && q.hx < 16 && q.hz < 16));
    for (const q of all)
      for (const [dx, dz] of this.mix(SIDES)) {
        const o = O.on(q.e),
          edge = dx ? q.hx : q.hz,
          P = (d, w) => [q.x + dx * (edge + d) + (dz ? w : 0), q.z + dz * (edge + d) + (dx ? w : 0)];
        let ok = !o.isKept(...P(-2, 0)) && !o.isKept(...P(-1, 2)) && !o.isKept(...P(-1, -2)) && [0, 1, 2, 3].every((d) => q.cave || o.open(...P(-d, 0), 3));
        for (let d = 2; d <= 10 && ok; d++) for (let w = -4; w <= 4; w++) for (const y of [0, 3, 6]) if (o.get(P(d, w)[0], y, P(d, w)[1]) !== undefined || hypot(...P(d, w)) > 126 || max(...P(d, w).map(abs)) > 91) ok = false;
        if (!ok) continue;
        const box = (d0, d1, w, fn) => {
          const [x0, z0] = P(d0, -w),
            [x1, z1] = P(d1, w);
          fn(min(x0, x1), min(z0, z1), max(x0, x1), max(z0, z1));
        };
        // Höhlen haben einen unregelmäßigen Rand: der Gang beginnt schon weiter innen
        box(q.cave || q.round || q.oct ? -3 : 1, 3, 0, (...l) => o.carve(...l, 2));
        box(4, 8, 2, (...l) => o.carve(...l, 4));
        box(-4, 0, 1, (...l) => o.keep(...l));
        const loose = [];
        for (let d = 2; d <= 3; d++) for (let y = 1; y <= 2; y++) {
          const [x, z] = P(d, 0);
          o.set(x, y, z, t.secret);
          loose.push([s.x + o.m * x, s.y + o.F + y, s.z + z]);
        }
        const hoard = o.chest(...P(8, 0)),
          c = t.crystal || 'crystal_amber';
        for (const w of [-2, 2]) o.set(P(8, w)[0], 1, P(8, w)[1], c);
        o.lamp(P(6, 0)[0], 2.5, P(6, 0)[1], 10, t.glow || this.o.light);
        return { loose, looseBlock: t.secret, looseAt: { ...o.at(...[P(1, 0)[0], 1, P(1, 0)[1]]), dx: o.m * dx, dz }, hoard };
      }
    return { loose: [], looseBlock: t.secret, looseAt: null, hoard: null };
  }

  /** before, carveLate: eigene Formen eines Bauplans vor und nach Räumen und Gängen · face: Blick zum Endgegner, wenn kein Gang dorthin angemeldet ist
   *  alles einrichten; erst nach der Treppe aufrufen, sie schneidet durch den Fels */
  furnish(stage) {
    const { o, t, r, level, small, B } = this,
      real = this.rooms.filter((q) => !q.hidden);
    // der Gang zur Treppe bleibt frei
    for (const [x0, z0, x1, z1] of this.lanes || []) o.keep(x0, z0, x1, z1);
    const G = this.ways.find((w) => w.gate),
      hide = this.secret();
    if (G) this.shut(G);
    for (const fn of this.later) fn(o);
    real.forEach((q, i) => {
      if (q.boss) return;
      const v = o.on(q.e),
        got = (q.kind ? v.furnish(q) : null) || {};
      q.deco?.(v, q);
      const leaf = this.ways.filter((w) => w.a === q || w.b === q).length < 2,
        find = got.find || (leaf && !q.calm && !q.dug && v.nook(q));
      if (find) this.finds.push(find);
      q.full = !!find;
      if (q.calm) return;
      if (q.at) return q.at.forEach(([x, z, e], j) => this.put(x, z, e ?? q.e, q.guard && !j ? 1 : 0));
      const n = q.n ?? (got.guard ? 2 : 2 + (q.hx * q.hz > 90) + (!small && r(80 + i) < 0.5));
      for (let j = 0; j < n; j++) {
        const kind = t.mobs[floor(r(170 + i * 7 + j) * t.mobs.length) % t.mobs.length],
          M = mobBody(kind, 1, level + 5),
          at = v.spot(q, M.r + M.len > 0.9 ? 2 : 1, min(HALL_H, ceil(M.top) + 1), 70 + j);
        if (at) this.spawns.push({ ...at, k: kind, e: (got.guard || (leaf && q.n === undefined)) && !j && !small ? 1 : 0 });
      }
    });
    // mindestens vier Truhen, damit sich das Umsehen lohnt
    for (const q of [...real].reverse()) {
      if (this.finds.length >= (small ? 3 : 4)) break;
      if (q.boss || q.full || q.dug || q.calm) continue;
      const at = o.on(q.e).nook(q);
      if (at) this.finds.push(at);
    }
    // Fallen in langen Gängen, sobald man sich zu helfen weiß
    if (level >= 6)
      this.ways.filter((w) => w.trap && w.len >= 7 && w.b !== B && w.a.e === w.b.e).slice(0, 4).forEach((w, j) => {
        for (let u = 2, n = 0; u <= w.out.length - 3; u += 4, n++) {
          const q = w.out[u];
          for (const v of [-1, 1]) {
            const [x, z] = [q.x + (q.uz ? v : 0), q.z + (q.ux ? v : 0)],
              p = o.on(w.a.e);
            p.set(x, 0, z, 'steel_dark');
            this.trap(x, z, 1.3, j + n * 1.1, 4.6, w.a.e);
          }
        }
      });
    this.torches();
    const end = this.throne(stage);
    this.free();
    if (t.deep) this.b.seal(t.wall[0]);
    return {
      ...end,
      spawns: this.spawns,
      finds: this.finds,
      deep: { trap: t.trap || 'spike', traps: this.traps, runes: this.runes, ...(this.gate || { order: [], gate: [] }), ...hide },
      rooms: real.map((q) => ({ ...o.at(q.x, q.e + 1, q.z), hx: q.hx, hz: q.hz, h: q.h, kind: q.kind || 'hall' })),
      floor: this.s.y + this.F + 1 + (this.low || 0),
      tall: max(...real.map((q) => q.e + q.h)) + 2 - (this.low || 0),
    };
  }
  /** Zum Schluss: Steht jemand eingezwängt, weil nach ihm noch etwas aufgestellt wurde, sucht er sich einen Platz daneben */
  free() {
    const all = this.spawns,
      { s, o } = this;
    this.spawns = [];
    for (const p of all) {
      const B = mobBody(p.k, 1, this.level + 5),
        w = min(B.r * 0.7, 1.1),
        [x, y, z] = [p.x - s.x, p.y - s.y, p.z - s.z];
      let ok = true;
      for (let X = floor(x - w); X <= floor(x + w); X++)
        for (let Z = floor(z - w); Z <= floor(z + w); Z++) for (let k = X === floor(x) && Z === floor(z) ? 0 : 1; k < ceil(B.top); k++) ok &&= this.b.get(X, y + k, Z) === 0;
      if (ok) {
        this.spawns.push(p);
        continue;
      }
      o.taken = o.taken.filter((c) => c.x !== p.x || c.z !== p.z);
      this.put(o.m * floor(x), floor(z), y - this.F - 1, p.e, p.k);
    }
  }
  /** Licht in den Gängen */
  torches() {
    const o = this.o;
    for (const w of this.ways) {
      const red = w.b === this.B || w.a === this.B,
        col = red ? [1, 0.35, 0.2] : o.light;
      if (w.pts) {
        // in Höhlengängen hängen sie an der Decke
        for (let i = 4; i < w.pts.length - 3; i += 6) {
          const [x, z] = w.pts[i].map(round),
            p = o.on(w.a.e);
          if (p.get(x, 6, z) !== 0 || p.get(x, 1, z) !== 0) continue;
          let y = 6;
          while (y < 20 && p.get(x, y + 1, z) === 0) y++;
          p.set(x, y, z, this.t.torch || 'lantern');
          p.lamp(x, y - 0.6, z, 14, col);
        }
        continue;
      }
      if (!w.out || w.a.e !== w.b.e || w.lit === false) continue;
      for (let i = w.out.length > 16 ? 4 : w.out.length >> 1; i < w.out.length; i += 11) {
        const q = w.out[i],
          p = o.on(w.a.e),
          [x, z] = [q.x + (q.uz ? w.w : 0), q.z + (q.ux ? w.w : 0)];
        if (p.get(x, 4, z) !== 0 || p.get(x + (q.uz ? 1 : 0), 4, z + (q.ux ? 1 : 0)) === 0) continue;
        p.set(x, 4, z, this.t.torch || 'lantern');
        p.lamp(x - (q.uz ? 0.8 : 0), 4, z - (q.ux ? 0.8 : 0), 13, col);
      }
    }
  }
  /** Halle des Endgegners: gegenüber der Tür steht die Truhe, dort wartet er */
  throne(stage) {
    const { o, t, B } = this,
      W = this.ways.find((w) => w.b === B),
      last = W?.out?.at(-1),
      a = W?.pts && W.pts[floor(W.pts.length * 0.6)],
      [dx, dz] = this.face || (last ? [last.ux, last.uz] : abs(B.x - a[0]) > abs(B.z - a[1]) ? [sign(B.x - a[0]), 0] : [0, sign(B.z - a[1])]),
      chest = stage(this, B, { dx, dz, cx: B.x + dx * (B.hx - 4), cz: B.z + dz * (B.hz - 4) });
    B.deco?.(o, B);
    return {
      boss: { ...o.at(B.x + dx * 2, 1, B.z + dz * 2), k: t.boss, name: t.bossName, den: { ...o.at(B.x, 1, B.z), h: min(B.hx, B.hz) } },
      chest,
    };
  }
}
