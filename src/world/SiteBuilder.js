/** Sammelt die Blöcke eines Ortes (Koordinaten relativ zur Mitte: x/z ±255, y −128 bis 383, y = 0 ist der Boden) und legt sie in Chunks. */
import { BLOCKS, BLOCK_BY_KEY, FLUID, joinedId } from './BlockRegistry.js';
import { hash3 } from './Noise.js';

const CS = 16;
const ids = new Map();
const idOf = (k) => {
  if (k === null) return 0;
  let id = ids.get(k);
  if (id === undefined) {
    if (!BLOCK_BY_KEY[k]) throw new Error('Unbekannter Block: ' + k);
    ids.set(k, (id = BLOCK_BY_KEY[k].id));
  }
  return id;
};

/** Oberster Block der Umgebung (Gras des Bioms, Sand, Schnee …) */
export const turf = (g, x, z) => {
  const k = BLOCKS[g.blockAt(x, g.surfaceTop(x, z), z)]?.key || '';
  return /^(grass|sand$|snow$|scree$)/.test(k) ? k : 'grass';
};

export class Site {
  constructor(p) {
    Object.assign(this, p);
    this.chunks = new Map();
  }
  /** Blöcke berechnen, falls noch nicht geschehen */
  ready() {
    const plan = this.plan;
    this.plan = null;
    plan?.();
    return this;
  }
  apply(data, ox, oy, oz) {
    // außerhalb der Reichweite muss nichts berechnet werden
    if (this.plan && (Math.abs(ox + 8 - this.x) > this.r + 16 || Math.abs(oz + 8 - this.z) > this.r + 16)) return;
    this.ready();
    // Boden, der je Chunk berechnet wird (Terrassen des Abgrunds)
    this.body?.(data, ox, oy, oz);
    const l = this.chunks.get(`${ox / CS},${oy / CS},${oz / CS}`);
    if (!l) return;
    // Eintrag: [Index, Block, nur in Luft oder Flüssigkeit?]
    for (let i = 0; i < l.length; i += 3) if (!l[i + 2] || !data[l[i]] || FLUID[data[l[i]]]) data[l[i]] = l[i + 1];
  }
  /** Block, den dieser Ort an eine Stelle setzt (0 = Luft), oder undefined */
  blockAt(x, y, z) {
    const [bx, by, bz] = [x, y, z].map(Math.floor),
      [cx, cy, cz] = [bx, by, bz].map((v) => Math.floor(v / CS)),
      l = this.chunks.get(`${cx},${cy},${cz}`),
      at = bx - cx * CS + (bz - cz * CS) * CS + (by - cy * CS) * CS * CS;
    if (l) for (let i = 0; i < l.length; i += 3) if (l[i] === at) return l[i + 1];
    return undefined;
  }
}

export class Builder {
  constructor(p) {
    this.site = new Site(p);
    this.cells = new Map();
  }
  at(x, y, z) {
    Object.assign(this.site, { x, y, z });
  }
  /** Zufall je Block, 0–1 */
  rnd(x, y, z, n = 0) {
    return hash3(this.site.x + x, y * 16 + n, this.site.z + z, 0x3c17);
  }
  /** Block setzen (null = Luft) */
  set(x, y, z, key) {
    this.cells.set(((x + 256) * 512 + z + 256) * 512 + y + 128, [x, y, z, idOf(key), 0]);
  }
  get(x, y, z) {
    return this.cells.get(((x + 256) * 512 + z + 256) * 512 + y + 128)?.[3];
  }
  /** nur, wo sonst Luft oder Flüssigkeit wäre */
  fill(x, y, z, key) {
    const k = ((x + 256) * 512 + z + 256) * 512 + y + 128;
    if (!this.cells.has(k)) this.cells.set(k, [x, y, z, idOf(key), 1]);
  }
  /** Quader; key: Name, null oder Funktion (x, y, z) => Name | null | undefined (nichts tun) */
  box(x0, y0, z0, x1, y1, z1, key) {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const k = typeof key === 'function' ? key(x, y, z) : key;
          if (k !== undefined) this.set(x, y, z, k);
        }
  }
  /**
   * Sockel: Grundfläche nach unten auffüllen, damit nichts schwebt. Rundherum gleichen vier Stufen das Gelände an,
   * nach unten wie nach oben – so kommt man von jeder Seite heran.
   */
  base(inside, R, key, depth = 8) {
    const kind = typeof key === 'function' ? key : () => key,
      W = R + 5,
      N = 2 * W + 1,
      ring = new Int8Array(N * N).fill(-1);
    const at = (x, z) => (x + W) * N + z + W;
    for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) if (inside(x, z)) ring[at(x, z)] = 0;
    for (let k = 1; k <= 4; k++)
      for (let z = -W + 1; z < W; z++)
        for (let x = -W + 1; x < W; x++) if (ring[at(x, z)] < 0 && [at(x + 1, z), at(x - 1, z), at(x, z + 1), at(x, z - 1)].some((i) => ring[i] === k - 1)) ring[at(x, z)] = k;
    for (let z = -W; z <= W; z++)
      for (let x = -W; x <= W; x++) {
        const k = ring[at(x, z)];
        if (k < 0) continue;
        for (let y = -k; y >= -depth; y--) this.fill(x, y, z, kind(x, y, z));
        if (k) for (let y = this.ground(x, z); y > k; y--) this.set(x, y, z, null);
      }
  }
  /** Lava seitlich und unten abdichten; nur über tiefer liegender Lava darf sie offen sein (Kaskade) */
  seal(key) {
    const lava = idOf('lava');
    for (const [x, y, z, block] of [...this.cells.values()]) {
      if (block !== lava) continue;
      for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) {
        const n = this.get(x + i, y + j, z + k);
        if ((n === 0 || n === undefined) && (j || this.get(x + i, y - 1, z + k) !== lava)) this.set(x + i, y + j, z + k, key);
      }
    }
  }
  /** Weltkoordinaten eines Punkts */
  world(x, y, z) {
    const s = this.site;
    return { x: s.x + x, y: s.y + y, z: s.z + z };
  }
  done() {
    const s = this.site;
    // Zäune schließen an ihre Nachbarn an
    const here = { getBlock: (x, y, z) => this.get(x, y, z) || 0 };
    for (const c of this.cells.values()) if (BLOCKS[c[3]]?.join === 'fence') c[3] = joinedId(here, c[0], c[1], c[2], c[3]);
    for (const [x, y, z, block, soft] of this.cells.values()) {
      const wx = s.x + x,
        wy = s.y + y,
        wz = s.z + z,
        cx = Math.floor(wx / CS),
        cy = Math.floor(wy / CS),
        cz = Math.floor(wz / CS),
        k = `${cx},${cy},${cz}`;
      let l = s.chunks.get(k);
      if (!l) s.chunks.set(k, (l = []));
      l.push(wx - cx * CS + (wz - cz * CS) * CS + (wy - cy * CS) * CS * CS, block, soft);
    }
    this.cells = null;
    return s;
  }
}
