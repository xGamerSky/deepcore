/**
 * Besondere Orte (seit 0.11, nur neue Welten ab meta.gen 7): verlassene Minen, Kristallhöhlen und die Ruinen
 * auf Nexaris. Alles folgt aus dem Seed – jeder Rechner baut denselben Ort, gespeichert wird nichts.
 *
 * Ein Ort wird einmal als Liste von Blöcken je Chunk berechnet und nach dem Gelände darübergelegt.
 *   SET   immer setzen (0 = Luft)
 *   FLOOR nur, wo sonst Luft oder Flüssigkeit wäre (Boden, damit niemand durchfällt)
 *   WALL  nur, wo Flüssigkeit wäre (damit nichts in den Gang läuft)
 */
import { BLOCK_BY_KEY, FLUID } from './BlockRegistry.js';
import { hash3 } from './Noise.js';

const CS = 16;
const SET = 0,
  FLOOR = 1,
  WALL = 2;
const id = (k) => BLOCK_BY_KEY[k].id;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export const PLACES = {
  mine: { name: 'Verlassene Mine', planets: ['terra', 'ignis', 'glacius'], cell: 128, chance: 0.6 },
  crystal: { name: 'Kristallhöhle', planets: ['terra', 'ignis', 'glacius', 'nexaris'], cell: 88, chance: 0.55 },
  ruin: { name: 'Ruine', planets: ['nexaris'], cell: 112, chance: 0.7 },
};

export class Places {
  constructor(gen, adventure = false) {
    this.gen = gen;
    this.kinds = Object.entries(PLACES).filter(([k, p]) => p.planets.includes(gen.planet.key) && !(k === 'mine' && adventure && gen.genVersion >= 11)); // im Abenteuer gibt es dafür ganze Bergwerke
    this.cache = new Map();
  }

  /** Ort einer Rasterzelle (oder null) – zwischengespeichert */
  at(kind, gx, gz) {
    const k = `${kind}:${gx},${gz}`;
    let p = this.cache.get(k);
    if (p === undefined) {
      if (this.cache.size > 600) this.cache.clear();
      this.cache.set(k, (p = this.make(kind, gx, gz)));
    }
    return p;
  }

  make(kind, gx, gz) {
    const { cell, chance } = PLACES[kind],
      g = this.gen;
    const s = g.seed ^ (kind === 'mine' ? 0x31e5 : kind === 'crystal' ? 0x4c1 : 0x7a19);
    const r = (n) => hash3(gx, n, gz, s);
    if (r(0) > chance) return null;
    const x = gx * cell + 30 + Math.floor(r(1) * (cell - 60)),
      z = gz * cell + 30 + Math.floor(r(2) * (cell - 60));
    // Abstand zur Basis und zum Weltrand
    if (g.rim(x, z) < 70 || g.baseEdge(x, z) < 45) return null;
    const b = new Builder(kind, x, z);
    return this[kind](b, x, z, r) ? b.done() : null;
  }

  dry(x, z) {
    return !this.gen.wetAt(x, z) && !this.gen.pondDepth(x, z);
  }

  /** Schräger Stollen von der Oberfläche in einen Gang mit Seitenarmen, Holzstützen und Truhen */
  mine(b, x, z, r) {
    const g = this.gen,
      top = g.surfaceTop(x, z);
    const [dx, dz] = DIRS[Math.floor(r(3) * 4)],
      L = 16 + Math.floor(r(4) * 8),
      main = 22 + Math.floor(r(5) * 10);
    if (top < 0) return false;
    for (let i = -3; i <= L + 4; i += 2) for (const w of [-3, 0, 3]) if (!this.dry(x + dx * i + dz * w, z + dz * i + dx * w)) return false;
    // der Eingang liegt am Boden, nicht in einem Hang, der den Stollen anschneidet
    for (const i of [-2, 2, 5]) if (Math.abs(g.surfaceTop(x + dx * i, z + dz * i) - top) > 2) return false;
    for (let i = 8; i <= L + main; i += 4) if (g.surfaceTop(x + dx * i, z + dz * i) < top - Math.min(i, L) + 6) return false;
    const plank = id('planks_dark'),
      post = id('oak_log'),
      stone = id('cobble');
    let seed = 0;
    const rnd = () => hash3(x, ++seed, z, g.seed ^ 0x9d);
    /** Querschnitt an (cx, cz), Boden y, quer (qx, qz) */
    const slice = (cx, y, cz, qx, qz, frame) => {
      for (let w = -1; w <= 1; w++) {
        const px = cx + qx * w,
          pz = cz + qz * w;
        b.put(px, y, pz, rnd() < 0.3 ? plank : stone, rnd() < 0.3 ? SET : FLOOR);
        for (let h = 1; h <= 3; h++) b.put(px, y + h, pz, 0, SET);
        b.put(px, y + 4, pz, frame ? post : stone, frame ? SET : WALL);
      }
      for (const w of [-2, 2])
        for (let h = 0; h <= 4; h++) b.put(cx + qx * w, y + h, cz + qz * w, frame && h ? post : stone, frame && h ? SET : WALL);
    };
    for (let i = 0; i < L; i++) slice(x + dx * i, top - i, z + dz * i, dz, dx, i > 3 && i % 5 === 0);
    // Rahmen am Eingang
    for (const w of [-2, 2]) for (let h = 0; h <= 4; h++) b.put(x + dz * w, top + h, z + dx * w, post, SET);
    for (let w = -2; w <= 2; w++) b.put(x + dz * w, top + 5, z + dx * w, plank, SET);
    for (let w = -1; w <= 1; w++) b.put(x + dz * w, top + 4, z + dx * w, 0, SET);
    const y = top - L;
    const loot = (px, pz) => {
      b.put(px, y + 1, pz, id('treasure'), SET);
    };
    for (let i = L; i < L + main; i++) slice(x + dx * i, y, z + dz * i, dz, dx, i % 5 === 0);
    const end = L + main;
    for (let w = -2; w <= 2; w++) for (let h = 0; h <= 4; h++) b.put(x + dx * end + dz * w, y + h, z + dz * end + dx * w, stone, WALL);
    loot(x + dx * (end - 1), z + dz * (end - 1));
    // Seitenarme abwechselnd links und rechts
    const arms = 2 + Math.floor(r(6) * 3);
    for (let a = 0; a < arms; a++) {
      const i = L + 3 + Math.floor(((a + 0.3) / arms) * (main - 6)),
        side = a % 2 ? 1 : -1,
        len = 8 + Math.floor(rnd() * 8);
      const ax = x + dx * i,
        az = z + dz * i;
      for (let k = 2; k < 2 + len; k++) slice(ax + dz * side * k, y, az + dx * side * k, dx, dz, k % 5 === 4);
      for (let w = -2; w <= 2; w++) for (let h = 0; h <= 4; h++) b.put(ax + dz * side * (len + 2) + dx * w, y + h, az + dx * side * (len + 2) + dz * w, stone, WALL);
      const ex = ax + dz * side * (len + 1),
        ez = az + dx * side * (len + 1);
      if (rnd() < 0.65) loot(ex, ez);
      else b.put(ex, y + 1, ez, id(rnd() < 0.5 ? 'barrel' : 'crate'), SET);
      b.put(ex + dx, y + 1, ez + dz, id(rnd() < 0.5 ? 'barrel' : 'crate'), SET);
    }
    b.p.y = y + 2;
    b.p.r = 14;
    b.p.mid = [x + dx * (L + main / 2), z + dz * (L + main / 2)];
    b.p.door = [x, z];
    return true;
  }

  /** Große Blase im Gestein mit farbigen Kristallsäulen und den Erzen der Schicht */
  crystal(b, x, z, r) {
    const g = this.gen;
    const depth = Math.floor(45 + r(3) * r(3) * 700),
      y = -1 - depth;
    const R = 8 + Math.floor(r(4) * 5),
      H = 5 + Math.floor(r(5) * 3);
    if (g.surfaceTop(x, z) - (y + H) < 14) return false;
    const [c1, c2] = [['glass_purple', 'glass_white'], ['glass_cyan', 'glass_white'], ['glass_blue', 'glass_cyan'], ['glass_green', 'glass_yellow']][Math.floor(r(6) * 4)].map(id);
    const layer = g.layerFor(x, y, z, depth);
    const gem = layer.oreIds.at(-1)?.id || id('quartz'),
      quartz = id('quartz'),
      wall = layer.baseId;
    const h3 = (px, py, pz, n) => hash3(px, py * 8 + n, pz, g.seed ^ 0x2b7);
    const q = (px, py, pz) => ((px - x) / R) ** 2 + ((py - y) / H) ** 2 + ((pz - z) / R) ** 2 + (h3(px >> 1, py >> 1, pz >> 1, 5) - 0.5) * 0.22;
    for (let py = y - H - 2; py <= y + H + 2; py++)
      for (let pz = z - R - 2; pz <= z + R + 2; pz++)
        for (let px = x - R - 2; px <= x + R + 2; px++) {
          const v = q(px, py, pz);
          if (v < 1) b.put(px, py, pz, 0, SET);
          else if (v < 1.55) {
            const n = h3(px, py, pz, 1);
            b.put(px, py, pz, n < 0.16 ? quartz : n < 0.2 ? gem : n < 0.27 ? c1 : wall, SET);
          }
        }
    // Säulen: vom Boden hoch und von der Decke herab
    const n = 9 + Math.floor(r(7) * 8);
    for (let i = 0; i < n; i++) {
      const a = h3(i, 3, 0, 2) * Math.PI * 2,
        d = Math.sqrt(h3(i, 3, 1, 2)) * (R - 2);
      const px = Math.round(x + Math.cos(a) * d),
        pz = Math.round(z + Math.sin(a) * d),
        up = i % 3 !== 0;
      let py = y;
      while (Math.abs(py - y) < H + 2 && q(px, py, pz) < 1) py += up ? -1 : 1;
      const len = 2 + Math.floor(h3(i, 3, 2, 2) * 4);
      for (let k = 0; k < len; k++) {
        const cy = py + (up ? k : -k);
        b.put(px, cy, pz, k === len - 1 ? c2 : c1, SET);
        if (!k) for (const [ox, oz] of DIRS) if (h3(px + ox, cy, pz + oz, 3) < 0.5) b.put(px + ox, cy + (up ? 1 : -1), pz + oz, c1, SET);
      }
    }
    if (r(8) < 0.5) {
      let py = y;
      while (py > y - H - 2 && q(x, py, z) < 1) py--;
      b.put(x, py, z, wall, SET);
      b.put(x, py + 1, z, id('treasure'), SET);
    }
    b.p.y = y;
    b.p.r = R + 2;
    return true;
  }

  /** Ruine: gebrochene Säulen im Kreis, Plattform mit Truhe, darunter eine Kammer */
  ruin(b, x, z, r) {
    const g = this.gen,
      top = g.surfaceTop(x, z);
    for (const [dx, dz] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9], [6, 6], [-6, -6], [6, -6], [-6, 6]])
      if (!this.dry(x + dx, z + dz) || Math.abs(g.surfaceTop(x + dx, z + dz) - top) > 3) return false;
    if (top < 0) return false;
    const stone = id('voidstone'),
      glow = id('lumenrock'),
      brick = id('stonebrick');
    const h = (px, pz, n) => hash3(px, n, pz, g.seed ^ 0x55e);
    for (let dz = -9; dz <= 9; dz++)
      for (let dx = -9; dx <= 9; dx++) {
        const d = Math.hypot(dx, dz);
        if (d > 9.3) continue;
        const px = x + dx,
          pz = z + dz;
        for (let k = 1; k <= 8; k++) b.put(px, top + k, pz, 0, SET);
        if (d > 7.6 && h(px, pz, 1) < 0.45) continue; // Rand ausgebrochen
        b.put(px, top, pz, h(px, pz, 2) < 0.7 ? stone : brick, SET);
        for (let k = 1; k <= 3; k++) b.put(px, top - k, pz, stone, FLOOR);
      }
    // Säulen
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2,
        px = Math.round(x + Math.cos(a) * 7),
        pz = Math.round(z + Math.sin(a) * 7);
      const tall = 1 + Math.floor(h(i, 0, 3) * 6);
      for (let k = 1; k <= tall; k++) b.put(px, top + k, pz, k === tall && tall > 4 ? glow : stone, SET);
      // umgestürztes Stück daneben
      if (tall < 4) b.put(px + (px > x ? 1 : -1), top + 1, pz, brick, SET);
    }
    // Bogen über zwei stehenden Säulen
    for (const sx of [-3, 3]) for (let k = 1; k <= 5; k++) b.put(x + sx, top + k, z + 4, stone, SET);
    for (let dx = -3; dx <= 3; dx++) if (dx !== 1) b.put(x + dx, top + 6, z + 4, dx ? brick : glow, SET);
    // Sockel mit Truhe
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) b.put(x + dx, top + 1, z + dz, dx || dz ? brick : stone, SET);
    b.put(x, top + 2, z, id('treasure'), SET);
    // Kammer darunter, erreichbar durch einen Schacht neben dem Sockel
    const f = top - 8;
    for (let dy = 0; dy <= 5; dy++)
      for (let dz = -4; dz <= 4; dz++)
        for (let dx = -4; dx <= 4; dx++) {
          const edge = Math.max(Math.abs(dx), Math.abs(dz)) === 4 || dy === 0 || dy === 5;
          b.put(x + dx, f + dy, z + dz, edge ? (h(x + dx, z + dz, 10 + dy) < 0.08 ? glow : brick) : 0, SET);
        }
    for (let k = f + 5; k <= top; k++) b.put(x + 3, k, z, 0, SET);
    for (const [dx, dz] of [[-3, -3], [-3, 3], [2, -3]]) b.put(x + dx, f + 1, z + dz, id('treasure'), SET);
    // Stufen im Schacht: Kisten zum Hochklettern
    b.put(x + 3, f + 1, z, brick, SET);
    b.p.y = top + 1;
    b.p.r = 11;
    b.p.door = [x, z];
    return true;
  }

  /** Orte über das fertige Gelände eines Chunks legen */
  apply(data, ox, oy, oz) {
    const key = `${ox / CS},${oy / CS},${oz / CS}`;
    for (const [kind, { cell }] of this.kinds)
      // Ein Ort ragt höchstens in die Nachbarzelle
      for (let gx = Math.floor((ox - 60) / cell); gx <= Math.floor((ox + CS + 60) / cell); gx++)
        for (let gz = Math.floor((oz - 60) / cell); gz <= Math.floor((oz + CS + 60) / cell); gz++) {
          const list = this.at(kind, gx, gz)?.chunks.get(key);
          if (!list) continue;
          for (let i = 0; i < list.length; i += 3) {
            const at = list[i],
              mode = list[i + 2];
            if (mode === SET || FLUID[data[at]] || (mode === FLOOR && !data[at])) data[at] = list[i + 1];
          }
        }
  }

  /** Eingang oder Ruine im Umkreis? Dort wachsen keine Bäume */
  clears(x, z) {
    for (const [kind, { cell }] of this.kinds) {
      if (kind === 'crystal') continue;
      for (let gx = Math.floor((x - 12) / cell); gx <= Math.floor((x + 12) / cell); gx++)
        for (let gz = Math.floor((z - 12) / cell); gz <= Math.floor((z + 12) / cell); gz++) {
          const p = this.at(kind, gx, gz);
          if (p && Math.hypot(p.door[0] - x, p.door[1] - z) < 13) return true;
        }
    }
    return false;
  }

  /** Ort, in dem man gerade steht (für „Entdeckt!“), oder null */
  here(x, y, z) {
    for (const [kind, { cell }] of this.kinds)
      for (let gx = Math.floor((x - 40) / cell); gx <= Math.floor((x + 40) / cell); gx++)
        for (let gz = Math.floor((z - 40) / cell); gz <= Math.floor((z + 40) / cell); gz++) {
          const p = this.at(kind, gx, gz);
          if (p && Math.abs(y - p.y) < 9 && Math.hypot(p.mid[0] - x, p.mid[1] - z) < p.r) return p;
        }
    return null;
  }
}

/** Sammelt die Blöcke eines Ortes, zum Schluss nach Chunks sortiert: [Index, Block, Regel, …] */
class Builder {
  constructor(kind, x, z) {
    this.p = { kind, name: PLACES[kind].name, x, z, y: 0, r: 10, mid: [x, z], door: [x, z], chunks: new Map() };
    this.cells = new Map();
  }
  put(x, y, z, block, mode) {
    const k = `${x},${y},${z}`,
      old = this.cells.get(k);
    if (old && old[4] === SET && mode !== SET) return; // Gang geht vor Wand
    this.cells.set(k, [x, y, z, block, mode]);
  }
  done() {
    for (const [x, y, z, block, mode] of this.cells.values()) {
      const c = [x, y, z].map((v) => Math.floor(v / CS)),
        k = c.join();
      let l = this.p.chunks.get(k);
      if (!l) this.p.chunks.set(k, (l = []));
      l.push(x - c[0] * CS + (z - c[2] * CS) * CS + (y - c[1] * CS) * CS * CS, block, mode);
    }
    this.cells = null;
    return this.p;
  }
}
