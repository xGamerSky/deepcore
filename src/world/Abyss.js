/**
 * Der Abgrund von Vorago (seit 0.18): ein offener runder Schacht vom Land bis zum Kern, alles aus dem Seed.
 *
 * An der Wand windet sich ein Pfad hinab. Alle gut hundert Meter ragt ein ganzes Land mit Hügeln, Seen und Riesen in den
 * Schacht (AbyssLands.js), dazwischen hängen Terrassen mit Gärten. An jeder Ringgrenze liegt
 * ein Zwischenboden mit einem Loch, jedes Mal an anderer Stelle. Die Ringe selbst (Gestein, Erze, Härte) stehen als
 * Schichten in PlanetManager.js, hier steht, wie sie aussehen. Koordinaten: y = -1 - Tiefe.
 */
import { hash3, noise2, noise3 } from './Noise.js';
import { chunkKey } from './Chunk.js';
import { BLOCK_BY_KEY, FLUID } from './BlockRegistry.js';
import { Builder } from './SiteBuilder.js';
import { camp, pick, plant } from './AbyssGardens.js';
import { marksOf } from './AbyssPlaces.js';
import { linkOf } from './AbyssLinks.js';
import { AbyssLands } from './AbyssLands.js';
import { AbyssSteps } from './AbyssSteps.js';
import { AbyssTown, TOWN } from './AbyssTown.js';

const CS = 16;
const ID = (k) => BLOCK_BY_KEY[k].id;
const TAU = Math.PI * 2;
/** Ab dieser Tiefe wirkt der Fluch; er hält auch die Rohrpost auf */
export const CURSE_FROM = 150;
export const tubeBlocked = (planet, y) => planet === 'vorago' && y < -1 - CURSE_FROM;
/** Höhe einer Umrundung des Pfads */
export const PITCH = 40;
/** Terrassen: Höhe eines Bands */
const BAND = 44;
/** so weit weicht die Wand höchstens vom Halbmesser des Rings ab */
export const WOB = 31;
/** so weit ragt der Pfad höchstens über die Wand hinaus */
export const INNER = WOB + 14;
/** weiter als das reicht der Schacht nirgends (Stilles Wasser), am Rand oben nur bis RIM */
export const REACH = 640 + WOB;
export const RIM = 485 + WOB;
/** Dicke der Zwischenböden */
export const PLATE = 8;
/** Höhenabstand der Brücken und der Wasserfälle */
const BRIDGE = 90,
  FALL = 40;
/** Gärten auf einem Zwischenboden */
const GARDENS = 60;
/** Höhlen in der Wand der Dunststufen: Höhe eines Bands, Länge in die Wand hinein */
const MOUTH = 38,
  BURROW = 62;
/** In den Dunststufen läuft der Pfad als Gang so weit hinter der glatten Wandlinie */
const HALL = 10;
/** Unter dieser Tiefe wächst der Hängewald kopfüber und die Luft strömt hinauf */
export const FLIP = 1760;
/** Der Schacht mündet in die Kernkammer */
const OPEN_TO = 24958,
  LAST = 24936;

/**
 * Aussehen der Ringe (nach Grenze `to` in PlanetManager): r Halbmesser, moss Boden der Terrassen, plants, falls Wasserfälle
 * je 100 m, stars Anteil leuchtender Steine in der Wand, shelf [Terrassen, freie Inseln je Band, kleinste Größe, Spielraum],
 * path Belag des Wegs, bridge Art und Häufigkeit der Bögen, mood [Grundlicht, Farbe, Dunst, Dichte].
 */
// prettier-ignore
const LOOK = [
  { to: 900,   key: 'rim',   r: 485, hole: 120, moss: 'rimmoss',   plants: [['tallgrass', 6], ['lanternbloom', 2], ['fern', 3]], grow: 0.3, falls: 0.7, shelf: [7, 0, 22, 30], path: null, bridge: ['stone', 0.95], mood: [0.72, '#f2f6e4', '#9cc4cc', 0.0011] },
  { to: 2600,  key: 'hang',  r: 500, hole: 110, moss: 'rimmoss',   plants: [['fern', 6], ['lanternbloom', 2]], grow: 0.34, falls: 0.8, shelf: [6, 1, 22, 28], path: 'rootrock', bridge: ['root', 1], mood: [0.62, '#dcf5c2', '#4f7a5a', 0.0019] },
  { to: 5000,  key: 'mist',  r: 390, hole: 130, moss: 'mistrock',  plants: [['lanternbloom', 1], ['fern', 1]], grow: 0.03, falls: 0.35, shelf: [4, 0, 11, 14], path: null, bridge: ['rock', 0.35], mood: [0.72, '#e8ecf0', '#aab4bc', 0.0025] },
  { to: 9000,  key: 'cup',   r: 505, hole: 120, moss: 'cupmoss',   plants: [['skychalice', 5], ['fern', 1]], grow: 0.3, falls: 0.9, shelf: [6, 1, 17, 21], path: 'cupmoss', bridge: ['vine', 0.5], mood: [0.76, '#ffe2ee', '#c08aa4', 0.0016] },
  { to: 14000, key: 'still', r: 640, hole: 110, moss: 'snow',      plants: [['starlichen', 1]], grow: 0.02, falls: 0.5, shelf: [6, 2, 22, 36], path: 'snow', bridge: ['ice', 0.5], mood: [0.78, '#e4f3ff', '#86b2cc', 0.0016] },
  { to: 19500, key: 'bell',  r: 540, hole: 120, moss: 'bellmoss',  plants: [['lanternbloom', 4], ['tallgrass', 1]], grow: 0.12, falls: 0.2, shelf: [6, 0, 24, 26], path: 'oldbrick', bridge: ['stone', 1], mood: [0.72, '#ffe0a4', '#7d5526', 0.0017] },
  { to: 24000, key: 'star',  r: 470, hole: 70, moss: 'starmoss',   plants: [['starlichen', 5], ['glowcap', 1]], grow: 0.24, falls: 0.1, stars: 0.022, shelf: [6, 3, 19, 26], path: null, bridge: ['crystal', 1], mood: [0.62, '#c8ccff', '#191a4a', 0.0016] },
  { to: 25001, key: 'core',  r: 150, hole: 15, moss: 'glowmoss',   plants: [['glowcap', 1], ['starlichen', 1]], grow: 0.16, falls: 0, stars: 0.03, shelf: [3, 1, 9, 8], path: null, bridge: ['rock', 0], mood: [0.7, '#c0fff0', '#0a3a34', 0.004] },
];
const STARS = ['crystal_white', 'crystal_blue', 'crystal_violet', 'crystal_white'];

const mod = (a, n) => ((a % n) + n) % n;
const smooth = (t) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t));
export class Abyss {
  constructor(gen) {
    this.gen = gen;
    const s = (this.seed = gen.seed ^ 0xab55);
    this.x = Math.round((hash3(1, 5, 9, s) - 0.5) * 50);
    // Die Kante liegt gut 60 m vor der Basis, egal wie sie dort gerade verläuft
    this.z = gen.baseZ - 64 - Math.round(LOOK[0].r + this.sway(0, 1, 0));
    let from = 0;
    this.rings = LOOK.map((l, i) => {
      const a = (hash3(i, 7, 3, s) + i * 0.42) * TAU,
        // das Loch liegt weit genug von beiden Wänden weg
        off = l.key === 'star' ? 40 : Math.min(230, Math.min(l.r, LOOK[i + 1]?.r ?? 999) - l.hole - 60),
        r = {
          ...l, i, from, name: gen.layers.find((q) => q.to >= Math.min(l.to, 25000)).name, rock: gen.layers.find((q) => q.to >= Math.min(l.to, 25000)).baseId, mossId: ID(l.moss),
          plantIds: l.plants.map(([k, w]) => [ID(k), w]),
          // Loch im Zwischenboden am Ende des Rings; das letzte liegt mitten über der Kernkammer
          holeAt: a, hx: this.x + Math.cos(a) * off, hz: this.z + Math.sin(a) * off,
          pathId: ID(l.path || 'air'),
        };
      from = l.to;
      return r;
    });
    Object.assign(this.rings.at(-1), { hx: this.x, hz: this.z, to: LAST });
    this.starIds = STARS.map(ID);
    this.ids = Object.fromEntries(['oldbrick', 'oldbrick_dark', 'crystal_amber', 'redwood_log', 'cherry_log', 'ice', 'blueice', 'snow', 'crystal_violet', 'crystal_blue', 'crystal_white', 'rimmoss', 'rimearth', 'rimstone', 'rootrock', 'cupmoss', 'cap_pink', 'mistrock', 'limebrick', 'glowvine', 'water', 'stem', 'bellmoss'].map((k) => [k, ID(k)]));
    this.water = [ID('water'), ID('water_8')];
    this.shelves = new Map();
    this.burrows = new Map();
    this.camp = camp(this, LOOK[0].r);
    /** einmalige Orte: Windmühle, Beobachtungslager, Stille Wiese, Forschungsstation, Glockenturm */
    this.marks = marksOf(this);
    this.lands = new AbyssLands(this);
    this.steps = new AbyssSteps(this);
    /** Stadt rund um die Kante */
    this.town = new AbyssTown(this);
  }

  /** Abstand zur Mitte des Schachts */
  dist(x, z) {
    return Math.hypot(x - this.x, z - this.z);
  }
  ringAt(depth) {
    const R = this.rings;
    for (let i = 0; i < R.length; i++) if (depth < R[i].to) return R[i];
    return R[R.length - 1];
  }
  /** Halbmesser einer Tiefe ohne Unebenheiten, an den Grenzen gleitend */
  base(depth) {
    const q = this.ringAt(depth),
      p = this.rings[q.i - 1],
      n = this.rings[q.i + 1];
    if (p && depth - q.from < 24) return p.r + (q.r - p.r) * smooth(0.5 + (depth - q.from) / 48);
    if (n && q.to - depth < 24) return q.r + (n.r - q.r) * smooth(0.5 - (q.to - depth) / 48);
    return q.r;
  }
  /** Halbmesser an einer Stelle der Wand */
  wall(x, y, z, d, base) {
    let u = d > 1 ? (x - this.x) / d : 1,
      v = d > 1 ? (z - this.z) / d : 0;
    const s = this.seed,
      key = this.ringAt(Math.max(0, -1 - y)).key;
    if (key === 'mist') {
      // Basaltsäulen: kantige Pfeiler, jeder ein eigenes Stück vor oder zurück
      const c = Math.floor(((Math.atan2(v, u) + Math.PI) / TAU) * 260),
        h = hash3(c, 1, 9, s);
      return base + this.sway(u, v, y * 0.4) + Math.round((hash3(c, Math.floor((y + h * 90) / 46), 3, s) - 0.5) * 9) * 1.8 + (noise2(x / 5, z / 5, s + 1) - 0.5) * 2;
    }
    if (key === 'bell') {
      // Häuserfronten: gerade Flächen, von Haus zu Haus versetzt
      const c = Math.floor(((Math.atan2(v, u) + Math.PI) / TAU) * 180),
        a = ((c + 0.5) / 180) * TAU - Math.PI,
        story = Math.floor((y + hash3(c, 2, 9, s) * 40) / 30);
      (u = Math.cos(a)), (v = Math.sin(a));
      return base + this.sway(u, v, story * 30) + Math.round((hash3(c, story, 5, s) - 0.5) * 20);
    }
    const big = (noise3(x / 38, y / 30, z / 38, s + 2) - 0.5) * 16;
    // Kelchgärten: Wülste übereinander; Stilles Wasser: glatt geschliffen
    if (key === 'cup') return base + this.sway(u, v, y) * 0.7 + big + 7 - Math.abs(Math.sin(y / 12 + big * 0.2)) * 12;
    if (key === 'still') return base + this.sway(u, v, y) + big + Math.sin(y / 15) * 2;
    // Kragen: Gesteinsbänke, jede ragt oben etwas vor
    if (key === 'rim') return base + this.sway(u, v, y) + big * 0.6 + (mod(-y + big, 13) / 13) * 5 - 2;
    return base + this.sway(u, v, y) + big + (noise3(x / 9, y / 7, z / 9, s + 1) - 0.5) * 6;
  }
  /** glatte Wandlinie ohne einzelne Pfeiler und Häuser */
  line(x, y, z, d, base) {
    const u = (x - this.x) / d,
      v = (z - this.z) / d;
    return base + this.sway(u, v, this.ringAt(Math.max(0, -1 - y)).key === 'mist' ? y * 0.4 : y);
  }
  /** Belag der Wand an einer Stelle: Blockname oder null (nacktes Gestein). Auch die Fernsicht richtet sich danach */
  coat(ring, x, y, z) {
    const key = ring.key;
    if (key === 'mist' || key === 'star' || key === 'core') return null;
    const n = noise3(x / 13, y / 8, z / 13, this.seed + 11);
    if (key === 'rim') return n > 0.6 ? 'rimmoss' : mod(-y + n * 6, 17) < 4 ? 'rimearth' : null;
    if (key === 'hang') return n > 0.46 ? 'rimmoss' : n < 0.3 ? 'rimearth' : null;
    if (key === 'cup') return n > 0.52 ? 'cupmoss' : n < 0.27 ? 'cap_pink' : null;
    if (key === 'still') return n > 0.6 ? 'blueice' : n > 0.44 ? 'ice' : n < 0.28 ? 'snow' : null;
    return n > 0.26 ? 'oldbrick' : null;
  }
  /** Hausfront des Glockengrunds: Block an einer Stelle der Wand, `into` Blöcke tief (undefined = unverändert, 0 = Luft) */
  front(x, y, z, ang, into) {
    const I = this.ids,
      a = ang * 86,
      c = Math.floor(a),
      l = mod(ang * 540, 6.28),
      f = Math.floor(y / 6),
      h = mod(y, 6);
    if (h === 0) return into < 1 ? I.oldbrick_dark : I.oldbrick;
    if (l > 1.9 && l < 4.2 && h > 1 && h < 5 && hash3(c, f, 21, this.seed) < 0.66) return into < 1 ? 0 : hash3(c, f, 22, this.seed) < 0.3 ? I.crystal_amber : I.oldbrick_dark;
    return I.oldbrick;
  }
  /** Höhlen in der Wand der Dunststufen: [{ y, a, r, x, z, len }] */
  mouths(k) {
    let l = this.burrows.get(k);
    if (l) return l;
    l = [];
    const depth0 = k * MOUTH;
    for (let j = 0; j < 7; j++) {
      const r = (n) => hash3(k, n + j * 10, 91, this.seed),
        depth = depth0 + Math.round(r(1) * (MOUTH - 6)),
        ring = this.ringAt(depth);
      if (ring.key !== 'mist' || depth - ring.from < 30 || ring.to - depth < 40 || r(2) > 0.72) continue;
      const a = ((j + r(3) * 0.8) / 7) * TAU,
        rad = 4 + r(4) ** 2 * 8;
      l.push({ y: -1 - depth, a, u: Math.cos(a), v: Math.sin(a), r: rad, len: 26 + r(5) * (BURROW - 28), hall: rad + 3 + r(6) * 6, k, j });
    }
    this.burrows.set(k, l);
    return l;
  }
  /** Liegt die Stelle in einer Wandhöhle? past = Blöcke hinter der Wandfläche */
  burrow(list, x, y, z, past) {
    for (const m of list) {
      const dx = x - this.x,
        dz = z - this.z,
        side = Math.abs(-dx * m.v + dz * m.u);
      if (side > m.hall + 2 || past > m.len + m.hall || dx * m.u + dz * m.v < 0) continue;
      const w = (noise3(x / 7, y / 7, z / 7, this.seed + 12) - 0.5) * 3,
        // vorn das Tor, hinten öffnet sich eine Halle
        t = past - m.len,
        q = past < m.len ? m.r * (1 - 0.35 * Math.sin((past / m.len) * Math.PI)) : 0;
      if ((q && Math.hypot(side, (y - m.y - m.r * 0.5) * 1.15) < q + w) || Math.hypot(side, (y - m.y - m.hall * 0.45) * 1.5, t) < m.hall + w) return y >= m.y - 1;
    }
    return false;
  }
  /** Höhlen in der Nähe als bewohnbare Orte: Mitte der Halle am Ende des Gangs */
  dens(x, y, z, dist) {
    const out = [];
    for (let k = Math.floor((-1 - y - dist) / MOUTH); k <= Math.floor((-1 - y + dist) / MOUTH); k++)
      for (const m of this.mouths(k)) {
        if (!m.site) {
          const b = this.base(-1 - m.y),
            R = this.wall(this.x + m.u * b, m.y, this.z + m.v * b, b, b) + m.len;
          m.site = { kind: 'burrow', key: `b${m.k},${m.j}`, x: Math.round(this.x + m.u * R), y: m.y - 1, z: Math.round(this.z + m.v * R), size: m.hall, ring: this.rings[2] };
          m.site.lamps = [{ x: m.site.x, y: m.y + 2, z: m.site.z, range: 20, col: [0.86, 0.93, 1] }, { x: this.x + m.u * (R - m.len + 6), y: m.y + 2, z: this.z + m.v * (R - m.len + 6), range: 14, col: [0.86, 0.93, 1] }];
        }
        const d = Math.hypot(m.site.x - x, m.site.y - y, m.site.z - z);
        if (d < dist) out.push({ d, site: m.site });
      }
    return out;
  }
  burrowsAt(y) {
    const out = [];
    for (let k = Math.floor((-1 - y - 24) / MOUTH); k <= Math.floor((-1 - y + 24) / MOUTH); k++) out.push(...this.mouths(k));
    return out;
  }
  /** Steht der Hängewald in dieser Tiefe kopf? */
  flipped(depth) {
    return depth > FLIP && depth < 2600;
  }
  /** große Buchten und Vorsprünge der Wand in Richtung (u, v) */
  sway(u, v, y) {
    return (noise3(u * 2.2, y / 90, v * 2.2, this.seed) - 0.5) * 40;
  }
  /** Loch in der Oberfläche? */
  over(x, z) {
    const d = this.dist(x, z);
    return d < RIM && d < this.wall(x, -2, z, d, LOOK[0].r);
  }

  /** 0 am Schacht … 1 weit weg: dort flachen Berge und Flüsse ab */
  calm(x, z) {
    return smooth((this.dist(x, z) - RIM - TOWN - 20) / 110);
  }
  /** Liegt die Spalte im Schacht oder dicht am Rand (kein Baum, kein Teich, kein Ort)? */
  clears(x, z, margin = 5) {
    return this.dist(x, z) < LOOK[0].r + TOWN + 4 + margin || (Math.abs(x - this.camp?.x) < 17 && z > this.z && z < this.camp?.z + 20);
  }
  /** Ist hier Luft des Schachts? Liefert den Ring oder null */
  here(x, y, z) {
    const depth = -1 - y;
    if (depth > OPEN_TO || depth < -6) return null;
    const d = this.dist(x, z);
    const ring = this.ringAt(Math.max(0, depth)),
      base = this.base(depth);
    if (d > base + WOB + (ring.key === 'mist' ? BURROW + 20 : 26)) return null;
    if (d < base - WOB) return ring;
    const R = this.wall(x, y, z, d, base);
    if (d < R + 3) return ring;
    // im Gang hinter der Wand und in den Höhlen der Dunststufen
    if (ring.key === 'mist' && (d < R + 28 || this.burrow(this.burrowsAt(y), Math.floor(x), Math.floor(y) + 1, Math.floor(z), d - R))) return ring;
    // in der Nische über einer Terrasse
    const k = Math.floor((depth - 26) / BAND);
    for (let i = k - 1; i <= k + 1; i++) for (const t of this.band(i)) if (y >= t.y - 1 && y < t.y + niche(t.size) + 2 && Math.hypot(x - t.x, z - t.z) < t.reach * 1.1) return ring;
    return null;
  }
  /** Liegt ein ganzer Chunk im Freien? Dann braucht er kein Gestein */
  hollow(ox, oy, oz) {
    if (oy > -17 || -1 - oy > OPEN_TO - 20) return false;
    const far = Math.max(this.dist(ox, oz), this.dist(ox + 15, oz), this.dist(ox, oz + 15), this.dist(ox + 15, oz + 15));
    return far < Math.min(this.base(-1 - oy), this.base(-17 - oy)) - WOB - 1;
  }

  // ------------------------------------------------------------------ Bauteile

  /** Bögen quer über die Buchten der Wand, je Ring anders: Stein, Wurzel, Ranke, Eis, Kristall */
  bridge(k) {
    const c = (this.bridges ||= new Map());
    let b = c.get(k);
    if (b !== undefined) return b;
    const r = (n) => hash3(k, n, 77, this.seed),
      depth = Math.round(120 + k * BRIDGE + r(1) * (BRIDGE - 20)),
      ring = this.ringAt(Math.max(0, depth)),
      a = r(2) * TAU,
      [kind, often] = ring.bridge,
      // Ganz hinüber reicht hier keine Brücke; Mauerwerk spannt weiter als Fels
      off = ring.r - 18 - (kind === 'stone' || kind === 'root' ? 30 + r(4) * 70 : r(4) * 34);
    b = null;
    if (k >= 0 && r(3) < often && ring.to - depth > 40 && depth - ring.from > 60 && depth < 23900) {
      const ground = kind === 'stone' ? this.ids[ring.key === 'bell' ? 'oldbrick' : 'limebrick'] : kind === 'root' ? this.ids.redwood_log : kind === 'vine' ? this.ids.cherry_log : kind === 'ice' ? this.ids.ice : kind === 'crystal' ? [this.ids.crystal_violet, this.ids.crystal_blue, this.ids.crystal_white][k % 3] : ring.rock;
      b = { k, kind, y: -1 - depth, cos: Math.cos(a), sin: Math.sin(a), off, half: Math.sqrt(ring.r ** 2 - off ** 2) + 6, w: kind === 'stone' ? 3 : kind === 'root' ? 2.6 + r(5) * 1.6 : 2.4 + r(5) * 2.6, rise: kind === 'root' || kind === 'vine' ? -10 - r(6) * 12 : kind === 'crystal' ? (r(6) - 0.5) * 36 : 6 + r(6) * 10, ring, id: ground };
      // nicht durch einen besonderen Ort
      const mx = this.x - b.sin * off,
        mz = this.z + b.cos * off;
      if (this.marks?.some((m) => Math.abs(m.y - b.y) < 90 && Math.hypot(m.x - mx, m.z - mz) < m.r + b.half * 0.8)) b = null;
      // und nicht durch ein Land oder einen Riesen
      else for (let e = -1; b && e <= 1; e += 0.125) if (this.lands.blocks(mx + b.cos * b.half * e, this.span(b, e), mz + b.sin * b.half * e, 6)) b = null;
    }
    if (c.size > 400) c.clear();
    c.set(k, b);
    return b;
  }
  /** Mitte und Dicke eines Bogens an der Stelle along (−1 … 1): [Höhe, Dicke] */
  span(b, along) {
    return b.kind === 'crystal' ? b.y + b.rise * along : b.y + b.rise * (1 - along * along);
  }

  /** Wasserfälle: je Stufe höchstens einer. ice = gefroren, up = strömt im Hängewald hinauf (als Netz in AbyssProps) */
  fall(k) {
    const c = (this.falls ||= new Map());
    let f = c.get(k);
    if (f !== undefined) return f;
    const r = (n) => hash3(k, n, 78, this.seed),
      from = k * FALL + Math.round(r(1) * 30),
      ring = this.ringAt(Math.max(0, from + 20));
    // Zwillingsfall: zwei breite Fälle nebeneinander vom Rand bis zum ersten Zwischenboden
    if (k === 0 || k === 1) f = { from: 0, to: LOOK[0].to - 1, a: 1.02 + k * 0.045, w: 7 };
    else {
      f = k > 0 && from < 24000 && r(2) < ring.falls * 0.9 ? { from, to: Math.min(from + 90 + Math.round(r(3) * 100), ring.to - 1), a: r(4) * TAU, w: 2 + r(5) ** 2 * 6 } : null;
      if (f && ring.key === 'still') f.ice = true;
      if (f && this.flipped(from)) f.up = true;
      if (f && ring.key === 'hang' && !f.up) f.to = Math.min(f.to, FLIP);
      // endet auf dem Land, das darunter liegt
      if (f)
        for (const L of this.lands.between(f.from - 84, f.to)) {
          const R = this.base(L.depth) - 8;
          if (!this.lands.raw(L, this.x + Math.cos(f.a) * R, this.z + Math.sin(f.a) * R)) continue;
          if (f.up || L.depth < f.from + 20) f = null;
          else f.to = L.depth;
          break;
        }
    }
    if (c.size > 400) c.clear();
    c.set(k, f);
    return f;
  }

  /** Terrassen eines Bands: [Site, …] */
  band(k) {
    let l = this.shelves.get(k);
    if (l) return l;
    l = [];
    const r = (n) => hash3(k, n, 79, this.seed),
      links = [];
    if (k >= 0) {
      const look = this.ringAt(26 + k * BAND).shelf,
        // von Band zu Band um einen halben Abstand versetzt: So bleibt über den großen Terrassen Luft
        turn = (k * Math.PI) / look[0] + noise2(k / 14, 3, this.seed) * 9;
      for (let j = 0; j < look[0] + look[1]; j++) {
        const isle = j >= look[0],
          depth = 26 + k * BAND + Math.round(r(10 + j) * (BAND - 8)),
          ring = this.ringAt(depth);
        if (depth - ring.from < 14 || ring.to - depth < 30 || depth > 24850) continue;
        // im Kragen ist die Luft klar: Dort bleibt die Mitte frei, Inseln schweben erst im Dunst darunter
        if (isle && (ring.key === 'rim' || ring.key === 'mist')) continue;
        const a = isle ? r(20 + j) * TAU : turn + (j * TAU) / look[0] + (r(20 + j) - 0.5) * 0.34,
          size = Math.round(look[2] + r(40 + j) ** 1.7 * look[3]),
          // Kelche stehen frei vor der Wand, Terrassen stecken darin
          out = ring.key === 'cup' ? size * 1.25 + 4 : size * 0.22,
          R = isle ? Math.sqrt(r(60 + j)) * (this.base(depth) - INNER - size * 1.4) : this.base(depth) + this.sway(Math.cos(a), Math.sin(a), -1 - depth) - out,
          x = Math.round(this.x + Math.cos(a) * R),
          z = Math.round(this.z + Math.sin(a) * R);
        if (this.taken(x, -1 - depth, z, size)) continue;
        const main = this.shelf(ring, x, -1 - depth, z, size, a, isle ? 'isle' : 'wall');
        l.push(main);
        this.kin(main, j, r, l, links);
      }
      // Gärten auf dem Zwischenboden, in dessen Höhe dieses Band liegt
      const q = this.ringAt(26 + k * BAND),
        floor = q.to - PLATE - 1;
      if (q.key !== 'core' && Math.floor((floor - 26) / BAND) === k)
        for (let j = 0; j < GARDENS * (q.key === 'bell' ? 1.6 : q.key === 'mist' ? 0.4 : 0.8); j++) {
          const a = r(100 + j) * TAU,
            size = Math.round(12 + r(200 + j) ** 1.7 * 24),
            R = Math.sqrt(hash3(k, j, 80, this.seed)) * (Math.min(q.r, this.rings[q.i + 1].r + 300) - INNER - size),
            x = Math.round(this.x + Math.cos(a) * R),
            z = Math.round(this.z + Math.sin(a) * R);
          if (Math.hypot(x - q.hx, z - q.hz) > q.hole + size + 6 && !this.taken(x, -1 - floor, z, size)) l.push(this.shelf(q, x, -1 - floor, z, size, a, 'floor'));
        }
    }
    if (this.shelves.size > 300) for (const key of [...this.shelves.keys()].slice(0, 150)) this.shelves.delete(key);
    // Stege zuletzt: Sie räumen an ihren Enden Bäume aus dem Weg
    l.push(...links);
    this.shelves.set(k, l);
    return l;
  }

  /** Nachbarn einer Terrasse: kleinere Plattformen daneben oder davor, durch einen Steg mit ihr verbunden */
  kin(t, j, r, l, links) {
    const { ring } = t,
      n = [1, 1, 2, 2, 3, 0][Math.floor(r(300 + j) * 6)],
      // Frei schweben nur Eisschollen und die Inseln des Sternengrunds, sonst hängt jede Plattform an der Wand
      firm = ring.key !== 'still' && ring.key !== 'star';
    let from = t;
    for (let i = 0; i < n; i++) {
      const q = (m) => r(320 + j * 24 + i * 6 + m),
        size = Math.max(ring.key === 'mist' || ring.key === 'core' ? 7 : 11, Math.round(t.size * (0.42 + q(0) * 0.36))),
        gap = 9 + q(1) * 15,
        y = from.y + Math.round((q(2) - 0.5) * Math.min(14, gap * 0.8)),
        depth = -1 - y;
      if (depth - ring.from < 14 || ring.to - depth < 30) continue;
      let x,
        z,
        a = t.a,
        at = 'isle';
      if (t.at === 'wall' && (firm || i !== 1)) {
        // an der Wand entlang, abwechselnd zu beiden Seiten
        const side = i % 2 ? -1 : 1,
          R0 = this.base(depth);
        a = t.a + (side * (t.reach + gap + size * 1.1)) / R0;
        const R = R0 + this.sway(Math.cos(a), Math.sin(a), y) - (ring.key === 'cup' ? size * 1.25 + 4 : size * 0.22);
        x = Math.round(this.x + Math.cos(a) * R);
        z = Math.round(this.z + Math.sin(a) * R);
        at = 'wall';
        from = t;
      } else {
        // hinaus in den Schacht, auch von Insel zu Insel weiter
        const w = (t.at === 'wall' ? t.a + Math.PI : r(310 + j) * TAU) + (q(3) - 0.5) * 1.5,
          D = from.reach + gap + size;
        x = Math.round(from.x + Math.cos(w) * D);
        z = Math.round(from.z + Math.sin(w) * D);
        if (this.dist(x, z) + size > this.base(depth) - INNER) continue;
      }
      if (this.taken(x, y, z, size)) continue;
      const s = this.shelf(ring, x, y, z, size, a, at);
      if (l.some((o) => o !== from && Math.abs(o.y - y) < 18 && Math.hypot(o.x - x, o.z - z) < o.reach + s.reach + 2)) continue;
      const link = linkOf(this, from, s);
      if (!link) continue;
      l.push(s);
      links.push(link);
      if (at === 'isle') from = s;
    }
  }

  /** Ist der Platz von einem besonderen Ort oder einem Land belegt? */
  taken(x, y, z, size) {
    return !!this.marks?.some((m) => y - 40 < m.y + m.high && y + 30 > m.y - m.low && Math.hypot(x - m.x, z - m.z) < m.r + size * 1.3 + 4) || this.lands.blocks(x, y, z, size * 1.4);
  }

  /** @param {'wall'|'isle'|'floor'} at  steckt in der Wand, schwebt frei oder liegt auf dem Zwischenboden */
  shelf(ring, x, y, z, size, a, at) {
    const cup = ring.key === 'cup' && at === 'wall',
      // Terrassen an der Wand sind entlang der Wand gestreckt
      long = ring.key === 'cup' || at === 'floor' ? 1 : 1 + hash3(x, 4, z, this.seed) * (at === 'wall' ? 0.45 : 0.25),
      reach = size * long,
      b = new Builder({ kind: 'shelf', ring, size, long, reach, cu: Math.cos(a), su: Math.sin(a), r: cup ? size * 2.6 + 12 : Math.max(reach, at === 'wall' ? size * INTO : 0) + (ring.key === 'hang' ? 16 : 10), a, at, flip: ring.key === 'hang' && this.flipped(-1 - y), key: `a${x},${y},${z}` });
    b.at(x, y, z);
    b.site.plan = () => {
      b.site.body = slab(this, b.site);
      plant(this, b, ring, size);
      b.done();
    };
    return b.site;
  }

  // ------------------------------------------------------------------ in einen Chunk schneiden

  apply(data, ox, oy, oz) {
    const top = -1 - oy,
      low = top - 15; // Tiefen im Chunk: low … top
    this.town.apply(data, ox, oy, oz);
    if (top < 0 && low < -24) return;
    if (low > OPEN_TO || Math.hypot(ox + 8 - this.x, oz + 8 - this.z) > REACH + 30) return;
    const s = this.seed,
      bridges = [],
      falls = [];
    for (let k = Math.floor((low - 120 - BRIDGE - 30) / BRIDGE); k <= Math.floor((top - 120 + 30) / BRIDGE); k++) {
      const b = this.bridge(k);
      if (b && Math.abs(oy + 8 - b.y) < 36) bridges.push(b);
    }
    for (let k = Math.floor((low - 230) / FALL); k <= Math.floor(top / FALL); k++) {
      const f = this.fall(k);
      if (f && f.from <= top && f.to >= low) falls.push(f);
    }
    const bases = [];
    for (let ly = 0; ly < CS; ly++) bases.push(this.base(Math.max(0, -1 - oy - ly)));
    const lane = [];
    const holes = low < 5000 && top > 2600 ? this.burrowsAt(oy + 8) : [];
    for (let lz = 0; lz < CS; lz++)
      for (let lx = 0; lx < CS; lx++) {
        const x = ox + lx,
          z = oz + lz,
          d = this.dist(x, z);
        if (d > REACH) continue;
        const ang = mod(Math.atan2(z - this.z, x - this.x), TAU),
          turn = Math.floor((ang / TAU) * PITCH),
          wide = 7 + noise2(x / 13, z / 13, s + 4) * 5;
        let above = -1; // Block über der Zelle (−1 = unbekannt)
        for (let ly = CS - 1; ly >= 0; ly--) {
          const y = oy + ly,
            depth = -1 - y;
          if (depth < -8 || depth > OPEN_TO) continue;
          const at = lx + lz * CS + ly * CS * CS,
            base = bases[ly];
          const ring = this.ringAt(Math.max(0, depth)),
            mist = ring.key === 'mist';
          if (d > base + WOB + (mist ? BURROW + 20 : 3)) continue;
          const R = d < base - INNER ? 1e4 : this.wall(x, y, z, d, base);
          // Hügel am Kragen enden an der Kante
          if (depth < 0) {
            if (d < R) data[at] = 0;
            continue;
          }
          if (d >= R) {
            // Wand: nichts darf herauslaufen; darauf Moos, Eis, Hausfronten oder funkelnde Steine
            const into = d - R;
            if (into < 3 && FLUID[data[at]]) data[at] = this.gen.layerFor(x, y, z, depth).baseId;
            if (mist && ring.to - depth > PLATE + 6 && depth - ring.from > 4) {
              // statt am Rand läuft der Pfad hier als Gang durch die Wand, mit Öffnungen zum Schacht
              // Der Gang folgt der glatten Wandlinie, nicht den einzelnen Pfeilern: So reißt er nirgends ab
              const under = mod(depth - turn, PITCH),
                past = into < 32 ? d - this.line(x, y, z, d, base) : 99;
              if (past < 19) {
                if (past > HALL && past < HALL + 6 && under >= PITCH - 5) data[at] = 0;
                else if (past <= HALL && under >= PITCH - 5 && under < PITCH - 1 && mod(Math.floor((ang * base) / 5) + Math.floor(depth / PITCH), 4) < 2) data[at] = 0;
                else if (under < 3 && !data[at]) data[at] = ring.rock;
              }
              if (holes.length && !(past < 19 && under < 2) && this.burrow(holes, x, y, z, into)) data[at] = 0;
            } else if (into < 2.2 && data[at] && ring.to - depth > PLATE) {
              if (ring.stars) {
                if (into < 1.2 && hash3(x, y, z, s ^ 0x57a) < ring.stars) data[at] = this.starIds[Math.floor(hash3(z, y, x, s) * 4)];
              } else if (into < 1.4 || ring.key === 'bell') {
                const k = this.coat(ring, x, y, z);
                if (k === 'oldbrick') data[at] = this.front(x, y, z, ang, into);
                else if (k && into < 1.4) data[at] = this.ids[k];
              }
            }
            above = data[at];
            continue;
          }
          const under = mod(depth - turn, PITCH);
          let id = this.solid(x, y, z, d, R, depth, ring, under, wide, bridges);
          // Auf dem Pfad bleibt eine Gasse frei, auch wo Terrassen und Gärten darüber liegen
          if (!mist && depth > 48 && (under < 1 || under >= PITCH - 4) && d > (ring.key === 'bell' ? Math.min(R, this.line(x, y, z, d, base) - 11) : R) - 5.5) lane.push(at, under < 1 ? ring.pathId || ring.rock : 0);
          if (id) {
            // Moos und Pflanzen, wo der Himmel frei ist
            if (above === -1) above = this.open(x, y + 1, z, d, turn, wide, bridges) ? 0 : 1;
            if (!above && depth > 0) {
              if (id === ring.rock && (noise2(x / 7, z / 7, s + depth) < 0.74 || ring.pathId)) id = ring.pathId && mod(depth - turn, PITCH) < 3 && d > R - wide - 2 ? ring.pathId : ring.mossId;
              if (ly < CS - 1 && hash3(x, y, z, s ^ 0x9a7) < ring.grow * 0.5) data[at + CS * CS] ||= pick(ring.plantIds, hash3(z, y, x, s ^ 0x9a8));
            }
          } else
            for (const f of falls) {
              if (depth < f.from || depth > f.to || d < R - 2.3) continue;
              const off = Math.abs(mod(ang - f.a + Math.PI, TAU) - Math.PI) * d;
              if (off >= f.w || f.up) continue;
              id = f.ice ? this.ids[hash3(x, y, z, s) < 0.4 ? 'blueice' : 'ice'] : this.water[(depth - f.from) % 14 ? 1 : 0];
            }
          data[at] = id;
          above = id && !FLUID[id] ? id : 0;
        }
      }
    this.lands.apply(data, ox, oy, oz);
    for (let k = Math.floor((low - 90) / BAND); k <= Math.floor((top + 60) / BAND); k++) for (const t of this.band(k)) if (oy < t.y + 40 && oy + CS > t.y - 58) t.apply(data, ox, oy, oz);
    if (oy < 24 && oy > -48) this.camp.apply(data, ox, oy, oz);
    for (let i = 0; i < lane.length; i += 2) if (lane[i + 1] ? !data[lane[i]] || FLUID[data[lane[i]]] : data[lane[i]]) data[lane[i]] = lane[i + 1];
    for (const m of this.marks) if (oy < m.y + m.high && oy + CS > m.y - m.low) m.apply(data, ox, oy, oz);
    this.steps.apply(data, ox, oy, oz);
  }

  /** Gefrorenes Meer: klares Eis mit Schneewehen und dunklen Rissen */
  seaIce(x, z, t) {
    const I = this.ids,
      crack = Math.abs(noise2(x / 34, z / 34, this.seed + 31) - 0.5) < 0.012 || Math.abs(noise2(x / 21, z / 21, this.seed + 32) - 0.5) < 0.007;
    if (t < PLATE - 1) return t > 3 ? I.ice : I.blueice;
    return crack ? I.blueice : noise2(x / 19, z / 19, this.seed + 33) > 0.52 ? I.snow : I.ice;
  }

  open(x, y, z, d, turn, wide, bridges) {
    const depth = -1 - y;
    if (depth < 0) return true;
    const base = this.base(depth),
      R = d < base - INNER ? 1e4 : this.wall(x, y, z, d, base);
    return d < R && !this.solid(x, y, z, d, R, depth, this.ringAt(depth), mod(depth - turn, PITCH), wide, bridges);
  }

  /** Pfad, Zwischenboden oder Brücke innerhalb des Schachts */
  solid(x, y, z, d, R, depth, ring, under, wide, bridges) {
    // Pfad: oben breit, nach unten hin schmaler
    if (under < 3 && depth > 1 && ring.key !== 'mist' && d > R - wide - 22 && d > (ring.key === 'bell' ? Math.min(R, this.line(x, y, z, d, this.base(depth)) - 11) : R) - wide + under * under * 0.7) return ring.rock;
    if (ring.to - depth <= PLATE + 3) {
      const sea = ring.key === 'still',
        bump = sea ? 0 : noise2(x / 12, z / 12, this.seed + 5) * 5 - 2, // das gefrorene Meer ist eben
        t = ring.to - depth; // Abstand zur Ringgrenze
      if (t <= PLATE + bump && t > (noise2(x / 6, z / 6, this.seed + 6) - 0.4) * 4 && Math.hypot(x - ring.hx, z - ring.hz) > ring.hole - t * 0.3 + (noise2(x / 5, z / 5, this.seed + 7) - 0.5) * 5) return sea ? this.seaIce(x, z, t) : ring.rock;
    }
    for (const b of bridges) {
      const dx = x - this.x,
        dz = z - this.z,
        across = Math.abs(-dx * b.sin + dz * b.cos - b.off),
        along = (dx * b.cos + dz * b.sin) / b.half,
        w = b.w + (noise2(x / 8, z / 8, this.seed + 8) - 0.5) * 2.4;
      if (Math.abs(along) > 1.2) continue;
      const yc = this.span(b, along),
        yt = Math.round(yc);
      if (b.kind === 'stone') {
        // gemauert: ebene Fahrbahn, Brüstung, darunter Bögen mit Laternen auf jedem Pfeiler
        const u = Math.abs(-dx * b.sin + dz * b.cos - b.off),
          m = along * b.half,
          t = Math.abs(mod(m, 20) - 10) / 10;
        if (u > b.w + 0.5) continue;
        if (y <= yt && y > yt - 3 - 11 * t ** 5) return y === yt && u < b.w - 0.6 ? b.id : y === yt - 2 ? this.ids.oldbrick_dark : b.id;
        if (u > b.w - 0.6 && y === yt + 1) return this.ids.oldbrick_dark;
        if (u > b.w - 0.6 && t > 0.94 && (y === yt + 2 || y === yt + 3)) return y === yt + 3 ? this.ids.crystal_amber : this.ids.oldbrick_dark;
        continue;
      }
      if (b.kind === 'root' || b.kind === 'vine') {
        const u = -dx * b.sin + dz * b.cos - b.off + Math.sin(along * 9 + b.k) * 5,
          q = b.w * (0.75 + along * along * 0.8);
        if (u * u + (y - yc) ** 2 < q * q) return b.id;
        // Blätter und Ranken hängen herab
        if (Math.abs(u) < 0.7 && y < yc && y > yc - 3 - hash3(x, b.k, z, this.seed) * 9 && hash3(x, 5, z, this.seed) < 0.35) return this.ids.glowvine;
        continue;
      }
      if (across > w) continue;
      if (b.kind === 'crystal') {
        if (across + Math.abs(y - yc) < b.w + 0.6) return b.id;
        continue;
      }
      const thick = 2.4 + 6 * along * along * along * along - (across / w) ** 2 * 1.6;
      if (y <= yt && y > yt - thick) return b.id;
    }
    return 0;
  }

  // ------------------------------------------------------------------ Sicht

  /** Gibt es in diesem Chunk mitten im Schacht überhaupt etwas zu zeichnen? */
  blank(ox, oy, oz) {
    if (!this.hollow(ox, oy, oz)) return false;
    const top = -1 - oy,
      low = top - 15,
      x = ox + 8,
      z = oz + 8,
      d = this.dist(x, z);
    if (d > this.base(top) - INNER - 12) return false; // Pfad
    const q = this.ringAt(top);
    if (q.to - top < PLATE + 6 || low - q.from < 1) return false;
    for (let k = Math.floor((low - 120 - BRIDGE - 30) / BRIDGE); k <= Math.floor((top - 120 + 30) / BRIDGE); k++) {
      const b = this.bridge(k);
      if (b && Math.abs(oy + 8 - b.y) < 40 && Math.abs(-(x - this.x) * b.sin + (z - this.z) * b.cos - b.off) < b.w + 19) return false;
    }
    for (let k = Math.floor((low - 90) / BAND); k <= Math.floor((top + 60) / BAND); k++)
      for (const t of this.band(k)) if (Math.abs(x - t.x) < t.r + 8 && Math.abs(z - t.z) < t.r + 8 && oy < t.y + 40 && oy + CS > t.y - 58) return false;
    for (const m of this.marks) if (Math.abs(x - m.x) < m.r + 10 && Math.abs(z - m.z) < m.r + 10 && oy < m.y + m.high && oy + CS > m.y - m.low) return false;
    return !this.lands.fills(ox, oy, oz);
  }

  /**
   * Chunks des Schachts um den Spieler: Er sieht hier viel weiter als sonst unter Tage. Was dahinter liegt, zeigt AbyssFar.
   * Null, wenn er gar nicht im Schacht ist.
   * @param {number} n  Sichtweite in Chunks nach unten (nach oben eine weniger)
   * @param {number} R  Sichtweite in Chunks zur Seite
   * @param {{has: Function}} mods  bebaute Chunks: Die zählen auch dann, wenn sonst nur Luft darin wäre
   */
  innerChunks(x, y, z, n, R, mods) {
    // (das Lager steht oben am Rand und lädt mit dem Land)
    const depth = -1 - y;
    if (this.dist(x, z) > (depth < 24 ? RIM + 60 : REACH + 4) || depth > OPEN_TO || (depth > 24 && !this.here(x, y, z))) return null;
    const [px, cy, pz] = [x, y, z].map((v) => Math.floor(v / CS)),
      out = [];
    for (let cx = px - R; cx <= px + R; cx++)
      for (let cz = pz - R; cz <= pz + R; cz++) {
        const d = this.dist(cx * CS + 8, cz * CS + 8);
        if ((cx - px) ** 2 + (cz - pz) ** 2 > R * R || d > REACH + 12) continue;
        for (let k = cy - n; k <= Math.min(cy + n - 1, 0); k++) {
          const key = chunkKey(cx, k, cz);
          if (mods?.has(key) || (d < this.base(Math.max(0, -9 - k * CS)) + WOB + (this.ringAt(Math.max(0, -9 - k * CS)).key === 'mist' ? BURROW + 24 : 12) && !this.blank(cx * CS, k * CS, cz * CS))) out.push(key);
        }
      }
    return out;
  }

  /** Terrassen in der Nähe (Lampen, Tiere) */
  around(x, y, z, dist) {
    const depth = -1 - y,
      out = [];
    if (this.dist(x, z) > REACH + dist) return out;
    for (let k = Math.floor((depth - dist - 70) / BAND); k <= Math.floor((depth + dist) / BAND); k++)
      for (const site of this.band(k)) {
        const d = Math.hypot(Math.max(0, Math.hypot(site.x - x, site.z - z) - site.reach * 0.7), site.y - y);
        if (d < dist) out.push({ d, site });
      }
    for (const L of this.lands.between(depth - dist - 80, depth + dist + 20))
      if (this.lands.out(L, x, z) < dist)
        for (const site of this.lands.plan(L).gardens) {
          const d = Math.hypot(Math.max(0, Math.hypot(site.x - x, site.z - z) - site.reach * 0.7), site.y - y);
          if (d < dist) out.push({ d, site });
        }
    for (const site of this.marks) {
      const d = Math.max(0, Math.hypot(site.x - x, site.z - z) - site.r) + Math.max(0, y - site.y - site.high, site.y - site.low - y);
      if (d < dist) out.push({ d, site });
    }
    return out;
  }
}

/** so weit (Anteil der Größe) reicht der Boden einer Wandterrasse in Richtung Fels, damit kein Spalt bleibt */
const INTO = 1.55;
/** Höhe der Nische über einer Terrasse */
const niche = (size) => Math.min(20, size * 0.62);
/** Umriss einer Terrasse: 0 Mitte … 1 Rand (x, z von ihrer Mitte aus) */
export const shelfEdge = (A, t, x, z) => {
  const key = t.ring.key,
    f = Math.max(6, t.size * 0.3);
  let v;
  if (key === 'cup') v = Math.hypot(x, z) / t.size;
  else {
    const u = x * t.cu + z * t.su,
      w = (z * t.cu - x * t.su) / t.long;
    v = Math.hypot(t.at === 'wall' && u > 0 ? u / INTO : u, w) / t.size;
  }
  return v + (noise2((t.x + x) / f, (t.z + z) / f, A.seed + t.y) - 0.5) * (key === 'cup' ? 0.06 : key === 'bell' ? 0.12 : 0.34);
};
/** Dicke einer Terrasse an einer Stelle mit Umriss v; große werden nicht beliebig dick */
export const shelfDeep = (A, t, x, z, v) => {
  const key = t.ring.key,
    S = Math.min(t.size, 30),
    n = noise2((t.x + x) / 4, (t.z + z) / 4, A.seed + 9) - 0.5;
  if (key === 'cup') return Math.max(2, Math.ceil(t.at === 'isle' ? 2 + 2 * (1 - v) : 3 + S * 0.55 * Math.sqrt(Math.max(0, 1 - v * v))));
  if (key === 'still' && t.at !== 'floor') return Math.max(1, Math.ceil(3 + 3 * (1 - v) + n * 3)); // Schollen sind flach
  return Math.max(1, Math.ceil(S * (t.flip ? 0.38 : 0.55) * (1 - v ** 1.7) + n * 4));
};
/** Anteil der Terrasse, der unter Wasser steht: Kelche fast ganz, manche Terrassen des Kragens haben einen Teich */
export const shelfPond = (A, t) => (t.ring.key === 'cup' && t.at === 'wall' ? 0.84 : t.ring.key === 'rim' && hash3(t.x, 1, t.z, A.seed ^ t.y) < 0.35 ? 0.45 : 0);

/** Boden einer Terrasse, chunkweise berechnet: Bei großen wären es sonst über hunderttausend Einzelblöcke auf einmal */
function slab(A, t) {
  const { ring, flip, at, size } = t,
    key = ring.key,
    rock = A.gen.layerFor(t.x, t.y, t.z, -1 - t.y).baseId,
    I = A.ids,
    cup = key === 'cup' && at === 'wall',
    pond = shelfPond(A, t),
    rnd = (x, y, z) => hash3(t.x + x, y * 16, t.z + z, 0x3c17),
    kind = (x, y, z, v, h) => {
      if (cup) {
        const water = Math.max(1, Math.min(5, Math.floor(h * 0.4)));
        if (v < pond) return !y ? 0 : y > -water || y === -1 ? I.water : y > -h + 2 ? I.stem : I.cap_pink;
        return y > -2 ? I.cap_pink : I.stem;
      }
      if (key === 'cup' && at === 'isle') return y || v > 0.88 ? I.cap_pink : I.cupmoss; // treibendes Blütenblatt
      const wet = v < pond;
      if (wet && y > -3) return I.water;
      if (flip) return !y ? I.rootrock : y < -h + 3 ? I.rimmoss : rock;
      if (key === 'still') return y ? I.ice : rnd(x >> 1, 0, z >> 1) < 0.3 ? I.ice : I.snow;
      if (key === 'bell' && at !== 'isle') return y ? (y > -3 ? I.oldbrick : rock) : (x + z) & 3 ? I.oldbrick : rnd(x, 0, z) < 0.5 ? I.bellmoss : I.oldbrick_dark;
      return !y ? ring.mossId : y > -3 ? (ring.moss === 'rimmoss' ? I.rimearth : ring.mossId) : rock;
    };
  return (data, ox, oy, oz) => {
    const y0 = oy - t.y;
    if (y0 > niche(size) || y0 + CS < -40) return;
    for (let lz = 0; lz < CS; lz++)
      for (let lx = 0; lx < CS; lx++) {
        const x = ox + lx - t.x,
          z = oz + lz - t.z;
        if (Math.abs(x) > t.r || Math.abs(z) > t.r) continue;
        const v = shelfEdge(A, t, x, z);
        if (v >= 1) continue;
        const u = x * t.cu + z * t.su,
          // hinten im Fels: nur Lücken schließen, nichts aushöhlen
          back = at === 'wall' && !cup && u > size * 0.5,
          h = shelfDeep(A, t, x, z, v),
          low = -h - (v < pond && !cup ? 3 : 0),
          roof = cup || back ? 0 : Math.floor(niche(size) * Math.sqrt(1 - v * v));
        for (let ly = 0; ly < CS; ly++) {
          const y = y0 + ly;
          if (y <= low || y > roof) continue;
          const i = lx + lz * CS + ly * CS * CS;
          if (y > 0) {
            // Nische: über der Terrasse weicht die Wand zurück
            if (!data[i]) continue;
            const d = A.dist(ox + lx, oz + lz);
            if (d >= A.wall(ox + lx, oy + ly, oz + lz, d, A.base(Math.max(0, -1 - oy - ly))) - 0.5) data[i] = 0;
          } else if (!back || !data[i] || FLUID[data[i]]) data[i] = kind(x, y, z, v, h);
        }
      }
  };
}
