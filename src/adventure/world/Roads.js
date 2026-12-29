/**
 * Wege der Abenteuerwelt, aus dem Seed: Steinstraßen verbinden Vorstädte und Burgen, Feldwege aus Erde oder Sand führen von jedem
 * Dorf zur nächsten Stadt (oder münden vorher in eine Steinstraße).
 *
 * Netz: Zwei Städte sind verbunden, wenn keine dritte beiden näher liegt (relativer Nachbarschaftsgraph) – das lässt sich an jeder
 * Stelle aus der Umgebung entscheiden und hält trotzdem alles zusammen. Strecke: Wegsuche auf einem groben Raster um Berge, Wasser
 * und Orte herum. Höhe: geglättet, höchstens eine Stufe auf zwei Blöcke; über Wasser und Schluchten eine Brücke.
 * Alles entsteht erst, wenn ein Chunk in der Nähe gebraucht wird.
 */
import { BLOCKS, BLOCK_BY_KEY, FLUID, joinedId } from '../../world/BlockRegistry.js';
import { hash3, noise2 } from '../../world/Noise.js';

const CS = 16,
  GRID = 12, // Raster der Wegsuche
  TILE = 256,
  REACH = 2600, // so weit liegen verbundene Städte höchstens auseinander
  LANE = 2000, // so weit sucht ein Dorf seine Stadt
  SIDE = 8, // so breit darf eine Böschung werden
  GRADE = 0.5; // Steigung
const { abs, max, min, hypot, floor, round, ceil, sin } = Math;
const id = (k) => BLOCK_BY_KEY[k].id;
const DIRT = id('dirt'),
  LANTERN = id('lantern'),
  FENCE = id('fence_planks_dark');
const SANDY = new Set(['desert', 'savanna', 'mediterranean', 'palm_coast', 'tropical', 'badlands']);
const mix = (v, ...l) => {
  for (let i = 0; i < l.length; i += 2) if ((v -= l[i + 1]) < 0) return id(l[i]);
  return id(l[0]);
};
/** Rang einer Spalte: Fahrbahn vor Laterne vor Geländer vor Böschung */
const RANK = { road: 0, lamp: 2, rail: 3, side: 4 };
const colKey = (cx, cz) => (cx + 32768) * 65536 + cz + 32768;
/** Schlüssel einer Spalte in der ganzen Welt */
const cellKey = (x, z) => (x + 1048576) * 2097152 + z + 1048576;

/** Merkt sich Ergebnisse und wirft das älteste weg */
class Memo extends Map {
  constructor(limit) {
    super();
    this.limit = limit;
  }
  of(key, make) {
    let v = this.get(key);
    if (v === undefined) {
      v = make();
      if (this.size >= this.limit) this.delete(this.keys().next().value);
      this.set(key, v);
    }
    return v;
  }
}

/** Radius der eingeebneten Fläche einer Siedlung; dort beginnt ihr eigenes Pflaster */
const core = (s) => (s.square ? s.safe : s.safe - 2);
/** Ausgänge: dort enden die Straßen im Ort (siehe Towns.js) */
function exits(s) {
  const R = core(s);
  if (s.square) return [[0, -R, 0, -1]];
  const a = s.kind === 'suburb' ? 1 : 0;
  return [[a * 3 * sin(-R / 11), -R, 0, -1], [R, a * 5 * sin(R / 13), 1, 0], [-R, a * 5 * sin(-R / 13), -1, 0]];
}
const exitTo = (s, x, z) => exits(s).reduce((a, b) => (hypot(s.x + b[0] - x, s.z + b[1] - z) < hypot(s.x + a[0] - x, s.z + a[1] - z) ? b : a));
const key = (s) => s.x + ',' + s.z;

export class Roads {
  constructor(sites) {
    this.sites = sites;
    this.gen = sites.gen;
    this.linked = new Memo(400);
    this.tiles = new Memo(900);
    this.built = new Memo(160);
    this.job = this.atlas = null;
    this.stone = new Memo(6000);
    this.all = new Memo(6000);
  }

  // ------------------------------------------------------------------ Netz

  towns(x, z, dist, tier = 2) {
    const out = [],
      first = this.sites.cell('start', 0, 0),
      fd = hypot(first.x - x, first.z - z);
    if (tier === 1 && fd <= dist) out.push({ d: fd, site: first });
    for (const size of ['large', 'medium']) for (const e of this.sites.around(size, x, z, dist)) if (tier === 1 ? e.site.tier === 1 : e.site.tier >= tier) out.push(e);
    return out.sort((a, b) => a.d - b.d);
  }

  /** Verbindungen einer Siedlung: [{ key, stone, a, b }] */
  links(s) {
    return this.linked.of(key(s), () => {
      // über den früheren Weltrand hinweg führt kein Weg: Sonst liefen die Straßen bestehender Welten plötzlich anders
      const side = this.gen.beyond(s.x, s.z),
        near = this.towns(s.x, s.z, s.tier === 1 ? LANE : REACH).filter((e) => (e.site.x !== s.x || e.site.z !== s.z) && this.gen.beyond(e.site.x, e.site.z) === side);
      if (s.tier === 1) return near.length ? [{ key: `${key(s)}>${key(near[0].site)}`, stone: false, a: s, b: near[0].site }] : [];
      return near
        .filter(({ d, site }) => !near.some((c) => c.d < d && hypot(c.site.x - site.x, c.site.z - site.z) < d))
        .map(({ site }) => {
          const [a, b] = s.x < site.x || (s.x === site.x && s.z < site.z) ? [s, site] : [site, s];
          return { key: `${key(a)}-${key(b)}`, stone: true, a, b };
        });
    });
  }

  /** Verbindungen, deren Weg durch diese Gegend führen könnte */
  tile(tx, tz) {
    return this.tiles.of(tx * 65536 + tz, () => {
      const x = (tx + 0.5) * TILE,
        z = (tz + 0.5) * TILE,
        out = new Map();
      for (const tier of [1, 2])
        for (const { site } of this.towns(x, z, around(tier), tier))
          for (const l of this.links(site)) if (off(l, x, z) < width(l) + TILE * 0.72 + 12) out.set(l.key, l);
      return [...out.values()];
    });
  }

  // ------------------------------------------------------------------ Strecke

  /** Bodenhöhe samt der Anpassung rund um Siedlungen (wie plateau() in Houses.js) */
  land(x, z) {
    const gy = this.gen.surfaceTop(x, z),
      s = this.sites.town(x, z, 12);
    if (!s) return gy;
    const R = core(s),
      f = ((s.square ? max(abs(x - s.x), abs(z - s.z)) : hypot(x - s.x, z - s.z)) - R) / (s.r - R);
    return f <= 0 ? s.y : f >= 1 ? gy : s.y + round((gy - s.y) * f * f * (3 - 2 * f));
  }

  /** Fertiger Weg einer Verbindung: { stone, pts: [x, z, …] je Meter, y, bridge, cols } */
  road(link) {
    return this.built.of(link.key, () => {
      const job = this.plan(link);
      for (;;) {
        const { done, value } = job.next();
        if (done) return value;
      }
    });
  }

  *plan(link) {
    // ein Feldweg sucht die Steinstraßen seiner Umgebung: sie zuerst, ebenfalls in kleinen Schritten
    if (!link.stone) {
      const { a, b } = link,
        W = width(link) + 60;
      for (let tx = floor((min(a.x, b.x) - W) / TILE); tx <= floor((max(a.x, b.x) + W) / TILE); tx++)
        for (let tz = floor((min(a.z, b.z) - W) / TILE); tz <= floor((max(a.z, b.z) + W) / TILE); tz++) {
          if (off(link, (tx + 0.5) * TILE, (tz + 0.5) * TILE) > W + TILE * 0.72) continue;
          for (const l of yield* this.survey(tx, tz)) {
            if (!l.stone || this.built.has(l.key)) continue;
            const v = yield* this.plan(l);
            this.built.of(l.key, () => v);
          }
        }
    }
    return yield* this.shape(link, yield* this.trace(link));
  }

  /** wie tile(), aber in kleinen Schritten: Die Orte der Gegend festzulegen ist der teuerste Teil */
  *survey(tx, tz) {
    if (this.tiles.has(tx * 65536 + tz)) return this.tile(tx, tz);
    const x = (tx + 0.5) * TILE,
      z = (tz + 0.5) * TILE;
    yield* this.scout(x, z, around(1));
    for (const tier of [1, 2])
      for (const { site } of this.towns(x, z, around(tier), tier)) {
        if (this.linked.has(key(site))) continue;
        yield* this.scout(site.x, site.z, tier === 1 ? LANE : REACH);
        this.links(site);
        yield;
      }
    return this.tile(tx, tz);
  }

  *scout(x, z, dist) {
    for (const size of ['large', 'medium']) while (this.sites.scout(size, x, z, dist)) yield;
  }

  /** Generator: alle Wege im Umkreis in kleinen Schritten berechnen */
  planAround(x, z, dist) {
    return this.region(floor(x / TILE), floor(z / TILE), ceil(dist / TILE));
  }

  /** Wege der Umgebung im Voraus berechnen, höchstens etwa ms Millisekunden je Aufruf – so ruckelt es beim Laufen nicht */
  prepare(x, z, ms = 2, dist = 560) {
    const now = performance.now(),
      tx = floor(x / TILE),
      tz = floor(z / TILE);
    if (!this.job) {
      if (this.ready === tx * 65536 + tz) return;
      this.job = this.region(tx, tz, ceil(dist / TILE));
      this.next = tx * 65536 + tz;
    }
    do {
      if (!this.job.next().done) continue;
      this.job = null;
      this.ready = this.next;
      return;
    } while (performance.now() - now < ms);
  }

  *region(tx, tz, n) {
    for (const stone of [true, false])
      for (let ring = 0; ring <= n; ring++)
        for (let i = -ring; i <= ring; i++)
          for (let k = -ring; k <= ring; k += abs(i) === ring ? 1 : 2 * ring || 1) {
            for (const l of yield* this.survey(tx + i, tz + k)) {
              if (l.stone !== stone || this.built.has(l.key)) continue;
              const v = yield* this.plan(l);
              this.built.of(l.key, () => v);
            }
            yield;
          }
  }

  *trace({ a, b, stone }) {
    const g = this.gen,
      sites = this.sites,
      ea = exitTo(a, b.x, b.z),
      eb = exitTo(b, a.x, a.z),
      out = 18,
      A = [a.x + ea[0], a.z + ea[1]],
      B = [b.x + eb[0], b.z + eb[1]],
      A1 = [A[0] + ea[2] * out, A[1] + ea[3] * out],
      B1 = [B[0] + eb[2] * out, B[1] + eb[3] * out],
      W = width({ a, b }) + 30,
      gx0 = floor((min(a.x, b.x) - W) / GRID),
      gz0 = floor((min(a.z, b.z) - W) / GRID),
      nx = ceil((max(a.x, b.x) + W) / GRID) - gx0 + 1,
      nz = ceil((max(a.z, b.z) + W) / GRID) - gz0 + 1,
      N = nx * nz,
      cost = new Float32Array(N).fill(1e9),
      from = new Int32Array(N).fill(-1),
      done = new Uint8Array(N),
      hs = new Float32Array(N),
      extra = new Float32Array(N).fill(-1),
      cell = ([x, z]) => round(x / GRID) - gx0 + (round(z / GRID) - gz0) * nx,
      start = cell(A1),
      goal = cell(B1),
      gi = goal % nx,
      gj = floor(goal / nx);
    /** Aufschlag einer Rasterzelle; −2: gesperrt */
    const look = (i) => {
      if (extra[i] !== -1) return extra[i];
      const x = (gx0 + (i % nx)) * GRID,
        z = (gz0 + floor(i / nx)) * GRID;
      if (i !== start && i !== goal) {
        if (off({ a, b }, x, z) > W || sites.town(x, z, 13) || g.rim(x, z) < 40) return (extra[i] = -2);
        const d = sites.near('medium', x, z),
          e = sites.near('start', x, z);
        for (const s of [d, e]) if (s?.kind === 'dungeon' && hypot(s.x - x, s.z - z) < 38) return (extra[i] = -2);
      }
      const h = g.surfaceTop(x, z);
      hs[i] = max(-1, h);
      return (extra[i] = (h < -1 ? (g.wetAt(x, z) ? 5 : 4) : g.pondDepth(x, z) ? 4 : 0) + max(0, h - 24) * 0.06 + noise2(x / 70, z / 70, g.seed + 77) * 0.9);
    };
    const heap = new Heap();
    cost[start] = 0;
    look(start);
    heap.push(start, 0);
    let end = -1;
    let turn = 0;
    while (heap.size) {
      if (!(++turn & 31)) yield;
      const i = heap.pop();
      if (done[i]) continue;
      done[i] = 1;
      const ix = i % nx,
        iz = floor(i / nx);
      if (i === goal || (!stone && i !== start && this.meets((gx0 + ix) * GRID, (gz0 + iz) * GRID))) {
        end = i;
        break;
      }
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const jx = ix + dx,
            jz = iz + dz,
            j = jx + jz * nx;
          if ((!dx && !dz) || jx < 0 || jz < 0 || jx >= nx || jz >= nz || done[j]) continue;
          const e = look(j);
          if (e < 0) continue;
          const d = GRID * (dx && dz ? 1.4142 : 1),
            s = abs(hs[j] - hs[i]) / d,
            c = cost[i] + d * (1 + e + 3 * s + 30 * max(0, s - 0.35));
          if (c < cost[j]) {
            cost[j] = c;
            from[j] = i;
            heap.push(j, c + GRID * hypot(jx - gi, jz - gj));
          }
        }
    }
    const mid = [];
    for (let i = end; i >= 0; i = from[i]) mid.push([(gx0 + (i % nx)) * GRID, (gz0 + floor(i / nx)) * GRID]);
    mid.reverse();
    let line = [A, A1, ...mid.slice(1)];
    const joins = end >= 0 && end !== goal;
    if (joins) line.push(this.meets(...line[line.length - 1]));
    else line = [...(end < 0 ? line : line.slice(0, -1)), B1, B];
    // Ecken abrunden
    for (let k = 0; k < 3; k++) {
      const o = [line[0]];
      for (let i = 0; i < line.length - 1; i++) {
        const [p, q] = [line[i], line[i + 1]];
        o.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]);
      }
      o.push(line[line.length - 1]);
      line = o;
    }
    return { line, joins };
  }

  /** Steinstraße gleich hier? Liefert ihre nächste Stelle, damit ein Feldweg dort einmündet */
  meets(x, z) {
    let best = null,
      bd = GRID;
    for (const dx of [-GRID, 0, GRID])
      for (const dz of [-GRID, 0, GRID])
        for (const e of this.columns(floor((x + dx) / CS), floor((z + dz) / CS), true)?.list || []) {
          const d = e.t === 'road' ? hypot(e.x - x, e.z - z) : 99;
          if (d < bd) [best, bd] = [[e.x, e.z], d];
        }
    return best;
  }

  /** Aus dem Streckenzug: Punkte je Meter, Höhen, Brücken und die Spalten je Chunk */
  *shape({ stone, a, b }, { line, joins }) {
    const g = this.gen,
      pts = [];
    let rest = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const [x0, z0] = line[i],
        [x1, z1] = line[i + 1],
        l = hypot(x1 - x0, z1 - z0);
      for (; rest < l; rest++) pts.push([x0 + ((x1 - x0) * rest) / l, z0 + ((z1 - z0) * rest) / l]);
      rest -= l;
    }
    pts.push(line[line.length - 1]);
    const n = pts.length,
      ground = pts.map(([x, z]) => this.land(round(x), round(z))),
      wet = pts.map(([x, z], i) => ground[i] < -1 && g.wetAt(round(x), round(z))),
      want = ground.map((h, i) => max(h, wet[i] ? 1 : -1));
    // Wo er in die Steinstraße mündet, übernimmt der Feldweg deren Höhe
    let last = b.y;
    if (joins) {
      const [x, z] = line[line.length - 1];
      last = this.columns(floor(x / CS), floor(z / CS), true).list.find((e) => e.x === x && e.z === z).y;
    }
    const soft = want.map((_, i) => {
      let s = 0,
        c = 0;
      for (let k = max(0, i - 5); k <= min(n - 1, i + 5); k++, c++) s += want[k];
      return s / c;
    });
    // höchstens GRADE steil: Mitte aus dem höchsten Weg unter und dem tiefsten über dem Gelände
    const slope = (v, up) => {
      const o = v.slice(),
        f = up ? max : min,
        k = up ? -GRADE : GRADE;
      for (let i = 1; i < n; i++) o[i] = f(o[i], o[i - 1] + k);
      for (let i = n - 2; i >= 0; i--) o[i] = f(o[i], o[i + 1] + k);
      return o;
    };
    const hi = slope(soft, true),
      lo = slope(soft, false);
    let y = hi.map((v, i) => (v + lo[i]) / 2);
    const floorY = slope(want.map((h, i) => (wet[i] ? 1 : -1)), true);
    y = y.map((v, i) => round(min(max(v, floorY[i], a.y - i * GRADE, last - (n - 1 - i) * GRADE), a.y + i * GRADE, last + (n - 1 - i) * GRADE)));
    const bridge = y.map((v, i) => wet[i] || v - ground[i] > 4);
    // kurze Lücken schließen und Brücken ans Ufer ziehen
    const wide = bridge.map((_, i) => bridge.slice(max(0, i - 2), i + 3).some(Boolean));

    const half = stone ? 2.5 : 1.5,
      cells = new Map(),
      put = (x, z, e) => {
        const k = cellKey(x, z),
          o = cells.get(k);
        if (!o || RANK[e.t] < RANK[o.t] || (e.t === o.t && e.d < o.d)) cells.set(k, { x, z, ...e });
      };
    for (let i = 0; i < n; i++) {
      if (!(i & 31)) yield;
      const [px, pz] = pts[i],
        side = wide[i] ? 1 : 1 + min(SIDE, abs(y[i] - ground[i]) + 2),
        R = half + side;
      for (let x = ceil(px - R); x <= px + R; x++)
        for (let z = ceil(pz - R); z <= pz + R; z++) {
          const d = hypot(x - px, z - pz);
          if (d > R) continue;
          if (d <= half) put(x, z, { t: 'road', y: y[i], d, i, bridge: wide[i] });
          else if (wide[i]) put(x, z, { t: 'rail', y: y[i], d, i, bridge: true, pillar: i % 9 === 0 });
          else put(x, z, { t: 'side', y: y[i], d, i, far: d - half });
        }
      // Laternen an der Steinstraße, abwechselnd links und rechts
      if (stone && i % 44 === 30 && i < n - 24 && !wide[i]) {
        const q = pts[min(n - 1, i + 2)],
          l = hypot(q[0] - px, q[1] - pz) || 1,
          s = (half + 1.2) * (i % 88 === 30 ? 1 : -1);
        put(round(px - ((q[1] - pz) / l) * s), round(pz + ((q[0] - px) / l) * s), { t: 'lamp', y: y[i], d: 0, i });
      }
    }
    const cols = new Map(),
      R = { stone, pts, y, bridge: wide, joins, cols, a, b };
    let turn = 0;
    for (const e of cells.values()) {
      if (!(++turn & 1023)) yield;
      const s = this.sites.town(e.x, e.z);
      if (s && (s.square ? max(abs(e.x - s.x), abs(e.z - s.z)) : hypot(e.x - s.x, e.z - s.z)) <= core(s)) continue;
      const k = colKey(floor(e.x / CS), floor(e.z / CS));
      let l = cols.get(k);
      if (!l) cols.set(k, (l = []));
      l.push(e);
      e.stone = stone;
      if (e.t === 'rail' && !stone) {
        const here = {
          getBlock: (x, y2, z) => {
            const o = cells.get(cellKey(x, z));
            return o?.t === 'rail' && o.y + 1 === y2 ? FENCE : 0;
          },
        };
        e.fence = joinedId(here, e.x, e.y + 1, e.z, FENCE);
      }
    }
    return R;
  }

  // ------------------------------------------------------------------ Gelände

  /** Spalten eines Chunks: { list, clear: hier wächst nichts } oder null; onlyStone: ohne Feldwege */
  columns(cx, cz, onlyStone = false) {
    const k = colKey(cx, cz);
    return (onlyStone ? this.stone : this.all).of(k, () => {
      const best = new Array(CS * CS);
      let some = false;
      for (const l of this.tile(floor((cx * CS) / TILE), floor((cz * CS) / TILE))) {
        if (onlyStone && !l.stone) continue;
        for (const e of this.road(l).cols.get(k) || []) {
          const i = e.x - cx * CS + (e.z - cz * CS) * CS,
            o = best[i],
            rank = (q) => RANK[q.t] + (q.t === 'road' && !q.stone ? 1 : 0);
          if (o && (rank(o) < rank(e) || (rank(o) === rank(e) && o.d <= e.d))) continue;
          best[i] = e;
          some = true;
        }
      }
      if (!some) return null;
      const list = [],
        clear = new Uint8Array(CS * CS);
      best.forEach((e, i) => {
        const g = this.land(e.x, e.z);
        let to = e.y;
        if (e.t === 'side') {
          const d = ceil(e.far - 0.2);
          to = min(max(g, e.y - d), e.y + d);
          if (to === g || (to > g && this.gen.wetAt(e.x, e.z) && g < -1)) {
            if (e.far < 1.6) clear[i] = 1;
            return;
          }
        }
        clear[i] = 1;
        list.push({ ...e, i, g, to });
      });
      return { list, clear };
    });
  }

  clears(x, z) {
    const cx = floor(x / CS),
      cz = floor(z / CS);
    if (this.lx !== cx || this.lz !== cz) {
      this.lc = this.columns(cx, cz);
      this.lx = cx;
      this.lz = cz;
    }
    return !!this.lc?.clear[x - cx * CS + (z - cz * CS) * CS];
  }

  /** Führt ein Weg näher als r vorbei? */
  within(x, z, r) {
    for (let cx = floor((x - r) / CS); cx <= floor((x + r) / CS); cx++)
      for (let cz = floor((z - r) / CS); cz <= floor((z + r) / CS); cz++) if (this.columns(cx, cz)?.list.some((e) => hypot(e.x - x, e.z - z) < r)) return true;
    return false;
  }

  /** Belag an dieser Stelle */
  paving(e) {
    const v = hash3(e.x, 5, e.z, 0x3c17);
    if (e.stone) return e.bridge ? mix(v, 'stonebrick', 0.85, 'cobble', 0.15) : mix(v, 'cobble', 0.44, 'stonebrick', 0.3, 'stone', 0.14, 'gravel', 0.12);
    if (e.bridge) return id('planks_dark');
    if (!SANDY.has(this.gen.biomes.at(e.x, e.z).id)) return mix(v, 'dirt', 0.9, 'gravel', 0.1);
    // auf Sandboden wäre loser Sand nicht zu sehen: dort ist der Weg festgetreten
    return this.natural(e) === id('sand') ? mix(v, 'sandstone', 0.78, 'sand', 0.22) : mix(v, 'sand', 0.92, 'sandstone', 0.08);
  }

  /** Oberster Block des Geländes an dieser Stelle */
  natural(e) {
    return this.gen.blockAt(e.x, this.gen.surfaceTop(e.x, e.z), e.z) || DIRT;
  }

  apply(data, ox, oy, oz) {
    const c = this.columns(ox / CS, oz / CS);
    if (!c) return;
    for (const e of c.list) {
      const set = (y, b) => {
          if (y >= oy && y < oy + CS) data[e.i + (y - oy) * CS * CS] = b;
        },
        fill = (y, b) => {
          if (y < oy || y >= oy + CS) return;
          const k = e.i + (y - oy) * CS * CS,
            o = data[k];
          if (!o || FLUID[o] || !BLOCKS[o].solid) data[k] = b;
        },
        { to, g } = e;
      if (max(to + 5, g + 3) < oy || min(to, g) - 4 > oy + CS) continue;
      for (let y = to + 1; y <= max(e.t === 'side' ? g + 2 : to + 4, g < to ? 0 : g + 2); y++) set(y, 0);
      if (e.t === 'side') {
        set(to, this.natural(e));
        for (let y = to - 1; y >= g; y--) fill(y, DIRT);
        if (to > g) set(g, DIRT);
        continue;
      }
      if (e.bridge) {
        set(to, this.paving(e));
        if (e.t !== 'rail') continue;
        set(to + 1, e.stone ? id('stonebrick') : e.fence);
        if (e.pillar) for (let y = to - 1; y > g; y--) fill(y, e.stone ? id('stonebrick') : id('planks_dark'));
        continue;
      }
      // unregelmäßiger Rand; auf aufgeschüttetem Boden geschlossen
      const half = e.stone ? 2.5 : 1.5,
        worn = e.t === 'road' && to === g && e.d > half - 0.7 && hash3(e.x, 9, e.z, 0x3c17) < 0.3;
      set(to, e.t === 'lamp' ? id('cobble') : worn ? this.natural(e) : this.paving(e));
      for (let y = to - 1; y >= min(to, g) - 2; y--) fill(y, DIRT);
      if (e.t !== 'lamp') continue;
      set(to + 1, FENCE);
      set(to + 2, FENCE);
      set(to + 3, LANTERN);
    }
  }

  /** Wege im Umkreis für die Karte, neue nur für etwa ms Millisekunden je Aufruf. Rückgabe: { list, left: noch offen } */
  around(x, z, dist, ms = 8) {
    const now = performance.now(),
      at = [floor(x / TILE), floor(z / TILE), ceil(dist / TILE)],
      area = at.join();
    if (this.area !== area) {
      this.area = area;
      this.atlas = this.region(...at);
    }
    while (this.atlas && performance.now() - now < ms) if (this.atlas.next().done) this.atlas = null;
    const list = new Set();
    for (let tx = at[0] - at[2]; tx <= at[0] + at[2]; tx++)
      for (let tz = at[1] - at[2]; tz <= at[1] + at[2]; tz++) {
        if (!this.tiles.has(tx * 65536 + tz)) continue;
        for (const l of this.tile(tx, tz)) if (this.built.has(l.key)) list.add(this.road(l));
      }
    return { list: [...list], left: this.atlas ? 1 : 0 };
  }
}

/** In diesem Umkreis liegt mindestens ein Ende jedes Wegs, der hier vorbeikommt (bei Dörfern: das Dorf selbst) */
const around = (tier) => (tier === 1 ? LANE + 640 : REACH / 2 + 700);

/** Abstand eines Punkts zur Luftlinie einer Verbindung */
function off({ a, b }, x, z) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    t = max(0, min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return hypot(a.x + dx * t - x, a.z + dz * t - z);
}
/** So weit darf ein Weg von der Luftlinie abweichen */
const width = ({ a, b }) => min(420, 90 + 0.22 * hypot(a.x - b.x, a.z - b.z));

/** Kleinster zuerst */
class Heap {
  constructor() {
    this.k = [];
    this.v = [];
  }
  get size() {
    return this.k.length;
  }
  push(k, v) {
    const { k: K, v: V } = this;
    let i = K.length;
    while (i) {
      const p = (i - 1) >> 1;
      if (V[p] <= v) break;
      K[i] = K[p];
      V[i] = V[p];
      i = p;
    }
    K[i] = k;
    V[i] = v;
  }
  pop() {
    const { k: K, v: V } = this,
      top = K[0],
      k = K.pop(),
      v = V.pop(),
      n = K.length;
    if (!n) return top;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && V[c + 1] < V[c]) c++;
      if (V[c] >= v) break;
      K[i] = K[c];
      V[i] = V[c];
      i = c;
    }
    K[i] = k;
    V[i] = v;
    return top;
  }
}
