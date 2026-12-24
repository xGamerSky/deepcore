/**
 * Welche Chunks kann man von der Kamera aus überhaupt sehen?
 *
 * Jeder Chunk merkt sich, welche seiner sechs Seiten im Inneren durch Luft (oder Durchsichtiges)
 * miteinander verbunden sind. Von der Kamera aus wird durch diese Öffnungen gesucht: Höhlen, Schächte
 * und Stollen hinter massivem Gestein werden so gar nicht erst gezeichnet – egal, wie viel abgebaut wurde.
 *
 * Ein Sichtstrahl läuft auf jeder Achse nur in eine Richtung. Deshalb wird je Raumviertel (8 Oktanten)
 * nur in die drei passenden Richtungen gesucht. Das Ergebnis lässt nie etwas Sichtbares weg.
 */
import { CS, CS2, CS3, chunkKey } from './Chunk.js';
import { OCC } from './BlockRegistry.js';

const P = CS + 2;
const P2 = P * P;
/** Seiten: 0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z. Eintrag je Seite: Bitmaske der erreichbaren Seiten */
export const LINKS_OPEN = new Uint8Array(6).fill(63);
export const LINKS_SHUT = new Uint8Array(6);

const seen = new Uint8Array(CS3);
const stack = new Uint16Array(CS3);

/** Verbundene Seiten eines Chunks aus dem 18³-Puffer (siehe ChunkMesher.fillPad) */
export function chunkLinks(pad) {
  let solid = 0;
  for (let y = 0, i = 0; y < CS; y++)
    for (let z = 0; z < CS; z++) {
      let p = 1 + (z + 1) * P + (y + 1) * P2;
      for (let x = 0; x < CS; x++, i++, p++) solid += seen[i] = OCC[pad[p]] ? 1 : 0;
    }
  if (!solid) return LINKS_OPEN;
  if (solid === CS3) return LINKS_SHUT;
  const out = new Uint8Array(6);
  const E = CS - 1;
  for (let s = 0; s < CS3; s++) {
    if (seen[s]) continue;
    let n = 0,
      faces = 0;
    stack[n++] = s;
    seen[s] = 1;
    while (n) {
      const i = stack[--n];
      const x = i % CS,
        z = ((i / CS) | 0) % CS,
        y = (i / CS2) | 0;
      if (x === E) faces |= 1;
      else if (!seen[i + 1]) (seen[i + 1] = 1), (stack[n++] = i + 1);
      if (x === 0) faces |= 2;
      else if (!seen[i - 1]) (seen[i - 1] = 1), (stack[n++] = i - 1);
      if (y === E) faces |= 4;
      else if (!seen[i + CS2]) (seen[i + CS2] = 1), (stack[n++] = i + CS2);
      if (y === 0) faces |= 8;
      else if (!seen[i - CS2]) (seen[i - CS2] = 1), (stack[n++] = i - CS2);
      if (z === E) faces |= 16;
      else if (!seen[i + CS]) (seen[i + CS] = 1), (stack[n++] = i + CS);
      if (z === 0) faces |= 32;
      else if (!seen[i - CS]) (seen[i - CS] = 1), (stack[n++] = i - CS);
    }
    for (let f = 0; f < 6; f++) if (faces & (1 << f)) out[f] |= faces;
  }
  return out;
}

export const sameLinks = (a, b) => a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3] && a[4] === b[4] && a[5] === b[5]);

export class ChunkVisibility {
  constructor() {
    this.n = 0;
  }

  /**
   * Sichtbare Chunks im Quader um die Kamera bestimmen.
   * @param {number[]} cam  Chunk der Kamera
   * @param {number} R      Radius in Chunks (x/z)
   * @param {number} y0     unterste, y1 oberste Chunk-Ebene
   * @param {Map<number, Uint8Array>} links  unbekannte Chunks gelten als offen
   */
  compute([cx, cy, cz], R, y0, y1, links) {
    y0 = Math.min(y0, cy);
    y1 = Math.max(y1, cy);
    const W = 2 * R + 1,
      H = y1 - y0 + 1,
      N = W * W * H;
    if (this.n < N) {
      this.n = N;
      this.vis = new Uint8Array(N);
      this.mark = new Uint8Array(N);
      this.open = new Uint8Array(N * 6);
      this.queue = new Int32Array(N * 3);
    }
    Object.assign(this, { x0: cx - R, y0, z0: cz - R, W, H });
    const { vis, mark, open, queue } = this;
    vis.fill(0, 0, N);
    this.rim = [-1, -1, -1, -1, -1, -1];
    this.version = (this.version || 0) + 1;
    let i = 0;
    for (let y = y0; y <= y1; y++)
      for (let z = cz - R; z <= cz + R; z++)
        for (let x = cx - R; x <= cx + R; x++, i += 6) {
          const l = links.get(chunkKey(x, y, z));
          if (l) open.set(l, i);
          else open.fill(63, i, i + 6);
        }
    const step = [1, W * W, W]; // Achsen x, y, z
    const size = [W, H, W];
    const start = R + R * W + (cy - y0) * W * W;
    const c = [0, 0, 0];
    for (let o = 0; o < 8; o++) {
      const sg = [o & 1 ? -1 : 1, o & 2 ? -1 : 1, o & 4 ? -1 : 1];
      mark.fill(0, 0, N);
      let head = 0,
        tail = 0;
      queue[tail++] = start * 4 + 3; // 3 = Startchunk (alle Ausgänge)
      while (head < tail) {
        const q = queue[head++];
        const at = q >> 2,
          from = q & 3;
        vis[at] = 1;
        c[0] = at % W;
        c[2] = ((at / W) | 0) % W;
        c[1] = (at / (W * W)) | 0;
        // Eintrittsseite: Gegenseite der Laufrichtung
        const exits = from === 3 ? 63 : open[at * 6 + from * 2 + (sg[from] > 0 ? 1 : 0)];
        if (!exits) continue;
        for (let a = 0; a < 3; a++) {
          if (!(exits & (1 << (a * 2 + (sg[a] > 0 ? 0 : 1))))) continue;
          const v = c[a] + sg[a];
          if (v < 0 || v >= size[a]) continue;
          const to = at + sg[a] * step[a];
          if (mark[to] & (1 << a)) continue;
          mark[to] |= 1 << a;
          queue[tail++] = to * 4 + a;
        }
      }
    }
  }

  /** Kommt der Blick an einer Außenseite des untersuchten Bereichs an? (Seiten wie oben, erst bei Bedarf gerechnet) */
  leaves(f) {
    if (this.rim[f] < 0) {
      const { vis, W, H } = this,
        size = [W, H, W],
        step = [1, W * W, W];
      const a = f >> 1,
        b = (a + 1) % 3,
        c = (a + 2) % 3,
        at = f & 1 ? 0 : (size[a] - 1) * step[a];
      let hit = 0;
      for (let i = 0; i < size[b] && !hit; i++) for (let j = 0; j < size[c] && !hit; j++) hit = vis[at + i * step[b] + j * step[c]];
      this.rim[f] = hit;
    }
    return this.rim[f] === 1;
  }

  /**
   * Kann man von einem Quader (Weltkoordinaten) etwas sehen? Für Maschinen und Tiere: Ihr Gelände wird schon
   * ausgeblendet, sie selbst sollen es dann auch werden. Lässt wie compute() nie etwas Sichtbares weg.
   */
  sees(ax, ay, az, bx, by, bz) {
    if (!this.vis) return true;
    const x0 = Math.floor(ax / CS) - this.x0,
      y0 = Math.floor(ay / CS) - this.y0,
      z0 = Math.floor(az / CS) - this.z0,
      x1 = Math.floor(bx / CS) - this.x0,
      y1 = Math.floor(by / CS) - this.y0,
      z1 = Math.floor(bz / CS) - this.z0,
      { W, H, vis } = this;
    // ragt er über den Bereich hinaus, muss der Blick dort erst einmal hinausgelangen
    if ((x1 >= W && this.leaves(0)) || (x0 < 0 && this.leaves(1)) || (y1 >= H && this.leaves(2)) || (y0 < 0 && this.leaves(3)) || (z1 >= W && this.leaves(4)) || (z0 < 0 && this.leaves(5))) return true;
    for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++)
      for (let z = Math.max(0, z0); z <= Math.min(W - 1, z1); z++)
        for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) if (vis[x + z * W + y * W * W]) return true;
    return false;
  }

  /** Außerhalb des untersuchten Bereichs gilt alles als sichtbar */
  has(x, y, z) {
    const a = x - this.x0,
      b = y - this.y0,
      c = z - this.z0;
    if (a < 0 || b < 0 || c < 0 || a >= this.W || c >= this.W || b >= this.H) return true;
    return this.vis[a + c * this.W + b * this.W * this.W] === 1;
  }
}
