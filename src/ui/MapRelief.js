/**
 * Reliefbild der Karte: Das Gelände wird aus den echten Blöcken gemalt – mit Klippen, Schatten,
 * Baumkronen und Wassertiefe, Licht von oben links.
 *
 * Die Karte besteht aus Kacheln von 16 × 16 Blöcken, die nach und nach entstehen (Zeitbudget je Bild)
 * und gemerkt werden. Ändert sich ein Block, wird nur seine Kachel neu gemalt.
 */
import { BLOCKS, FLUID } from '../world/BlockRegistry.js';
import { blockSwatch } from '../world/TextureAtlas.js';

const T = 16; // Blöcke je Kachel
const PX = 8; // Bildpunkte je Block
const M = 2; // Rand für Schatten der Nachbarn
const N = T + 2 * M;
const MAX_TILES = 700;

const rgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const COLOR = BLOCKS.map((b) => (b ? rgb(b.color || '#000000') : [0, 0, 0]));
const LEAF = BLOCKS.map((b) => b?.type === 'leaves');
const SHOW = BLOCKS.map((b) => !!b && (!!b.fluid || (!!b.solid && b.shape !== 'plant' && b.shape !== 'sapling')));
/** fester Zufallswert 0–1 je Stelle */
const rnd = (x, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** weiches Farbrauschen (−1 bis 1) über mehrere Blöcke */
const drift = (x, z, k) => {
  const a = Math.floor(x / k),
    b = Math.floor(z / k);
  let u = x / k - a,
    v = z / k - b;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return ((rnd(a, b) * (1 - u) + rnd(a + 1, b) * u) * (1 - v) + (rnd(a, b + 1) * (1 - u) + rnd(a + 1, b + 1) * u) * v) * 2 - 1;
};
const mod = (a, n) => ((a % n) + n) % n;

export class MapRelief {
  constructor(game, most = MAX_TILES) {
    this.game = game;
    this.most = most;
    this.world = game.state.world;
    this.tiles = new Map();
    // Arbeitsfelder einer Kachel: Block, Höhe, Flüssigkeitstiefe, Farbe des Umlands
    this.id = new Int16Array(N * N);
    this.h = new Int16Array(N * N);
    this.deep = new Uint8Array(N * N);
    this.tint = new Array(N * N);
    this.off = this.world.on('change', (x, y, z) => {
      for (const dx of [-M, M]) for (const dz of [-M, M]) {
        const k = `${Math.floor((x + dx) / T)},${Math.floor((z + dz) / T)}`;
        const s = this.tiles.get('s' + k);
        if (s) s.dirty = true;
        // Schichtansicht: zeigt je Höhe den Boden darunter und die zwei Blöcke darüber
        for (const cy of [y - 1, y, y + 1]) {
          const l = this.tiles.get(`l${cy},` + k);
          if (l) l.dirty = true;
        }
      }
    });
  }

  dispose() {
    this.off?.();
    this.tiles.clear();
  }

  /** Oberste sichtbare Schicht einer Spalte; Rückgabe: false, wenn das Gelände noch nicht geladen ist */
  surface(x, z, i) {
    const w = this.world,
      g = w.gen;
    this.deep[i] = 0;
    this.tint[i] = null;
    if (!g.inBounds(x, z)) {
      this.outside(x, z, i);
      return true;
    }
    // Der Abgrund von Vorago: ein dunkles Loch in der Karte
    if (g.abyss?.over(x, z)) {
      this.id[i] = 0;
      this.h[i] = -70;
      return true;
    }
    const top = g.surfaceTop(x, z);
    const wet = top < -1 && g.wetAt(x, z);
    if (!w.hasChunkAt(x, top, z) || (wet && !w.hasChunkAt(x, -1, z))) {
      let y = wet ? -1 : top,
        id = wet ? g.surf.lake : g.blockAt(x, y, z, top);
      // Teiche liegen in einer Mulde unter der Geländehöhe
      while (!id && y > top - 8) id = g.blockAt(x, --y, z, top);
      this.id[i] = id;
      this.h[i] = y;
      this.deep[i] = !FLUID[id] ? 0 : wet ? Math.min(20, -1 - top) : g.pondDepth(x, z) || 1;
      return false;
    }
    for (let y = top + 28; y > top - 70; y--) {
      if (y > top && !w.hasChunkAt(x, y, z)) {
        y -= mod(y, T); // ganzer Chunk noch leer
        continue;
      }
      const id = w.getBlock(x, y, z);
      if (!id || !SHOW[id]) continue;
      this.id[i] = id;
      this.h[i] = y;
      if (FLUID[id]) {
        let d = 1;
        while (d < 20 && FLUID[w.getBlock(x, y - d, z)]) d++;
        this.deep[i] = d;
      }
      return true;
    }
    this.id[i] = 0;
    this.h[i] = top - 70;
    return true;
  }

  outside(x, z, i) {
    const env = this.game.env;
    const built = env.columnBuilt(x, z);
    this.id[i] = -1;
    this.h[i] = built ? 3 : -1;
    this.deep[i] = 0;
    this.tint[i] = rgb(env.biomeAt(x + 0.5, z + 0.5)?.ground || '#6db644');
    if (built) this.tint[i] = [122, 116, 108];
  }

  /**
   * Übersicht aus großer Höhe: Biomfarben, Höhen und Wasser direkt aus dem Seed, ohne Gelände zu laden.
   * Kacheln von 64 × 64 Punkten zu je 8 m, höchstens zwei neue je Bild. Rückgabe: Zahl der noch fehlenden Kacheln
   */
  overview(ctx, w, h, cx, cz, s) {
    const N = 64,
      M8 = 8,
      size = N * M8,
      g = this.world.gen;
    this.wide ??= new Map();
    let left = 0,
      made = 0;
    ctx.imageSmoothingEnabled = true;
    for (let tx = Math.floor((cx - w / 2 / s) / size); tx <= Math.floor((cx + w / 2 / s) / size); tx++)
      for (let tz = Math.floor((cz - h / 2 / s) / size); tz <= Math.floor((cz + h / 2 / s) / size); tz++) {
        const k = tx + ',' + tz;
        let c = this.wide.get(k);
        if (!c) {
          if (made >= 2) {
            left++;
            continue;
          }
          made++;
          c = document.createElement('canvas');
          c.width = c.height = N;
          const img = new ImageData(N, N);
          let before = null;
          for (let j = 0; j < N; j++) {
            const row = [];
            for (let i = 0; i < N; i++) {
              const x = tx * size + i * M8 + 4,
                z = tz * size + j * M8 + 4,
                top = g.surfaceTop(x, z),
                wet = top < -1 && g.wetAt(x, z),
                col = g.abyss?.over(x, z) ? [18, 26, 32] : wet ? [38, 104, 176] : rgb(g.biomes.at(x, z).ground || '#6db644'),
                f = wet ? 1 + Math.max(-0.35, top * 0.02) : 1 + Math.max(-0.3, Math.min(0.3, (top - (before?.[i] ?? top)) * 0.07 + (top - (row[i - 1] ?? top)) * 0.05)) + (rnd(x, z) - 0.5) * 0.06;
              row.push(top);
              const p = (j * N + i) * 4;
              for (let q = 0; q < 3; q++) img.data[p + q] = col[q] * f * 0.92;
              img.data[p + 3] = 255;
            }
            before = row;
          }
          c.getContext('2d').putImageData(img, 0, 0);
          if (this.wide.size > 160) this.wide.delete(this.wide.keys().next().value);
          this.wide.set(k, c);
        }
        const x0 = Math.floor(w / 2 + (tx * size - cx) * s),
          z0 = Math.floor(h / 2 + (tz * size - cz) * s),
          x1 = Math.floor(w / 2 + ((tx + 1) * size - cx) * s),
          z1 = Math.floor(h / 2 + ((tz + 1) * size - cz) * s);
        ctx.drawImage(c, x0, z0, x1 - x0, z1 - z0);
      }
    return left;
  }

  /** Schnitt durch die Schicht cy: begehbare Flächen hell, Gestein dunkel */
  layer(x, z, i, cy) {
    const w = this.world;
    this.deep[i] = 0;
    this.tint[i] = null;
    if (!w.gen.inBounds(x, z)) {
      this.id[i] = 0;
      this.h[i] = 1;
      return;
    }
    const a = w.getBlock(x, cy, z),
      b = w.getBlock(x, cy + 1, z);
    if (FLUID[a] || FLUID[b]) {
      this.id[i] = FLUID[a] ? a : b;
      this.h[i] = 0;
      this.deep[i] = 3;
    } else if (!SHOW[a] || !SHOW[b]) {
      this.id[i] = SHOW[a] ? a : w.getBlock(x, cy - 1, z) || a;
      this.h[i] = 0;
    } else {
      this.id[i] = a;
      this.h[i] = 2;
    }
  }

  paint(tx, tz, mode, cy) {
    const { id, h, deep, tint } = this;
    const x0 = tx * T - M,
      z0 = tz * T - M;
    let rough = false;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        if (mode === 'layer') this.layer(x0 + i, z0 + j, j * N + i, cy);
        else if (!this.surface(x0 + i, z0 + j, j * N + i)) rough = true;
      }
    const S = T * PX;
    const img = new ImageData(S, S),
      d = img.data;
    for (let j = 0; j < T; j++)
      for (let i = 0; i < T; i++) {
        const c = (j + M) * N + i + M;
        const x = tx * T + i,
          z = tz * T + j;
        const b = id[c],
          hh = h[c],
          fl = b > 0 ? FLUID[b] : 0;
        const nN = c - N,
          nW = c - 1;
        const dn = h[nN] - hh, // Nachbar im Norden höher: seine Klippe ist zu sehen
          dw = h[nW] - hh, // Nachbar im Westen höher: Schatten
          ds = hh - h[c + N];
        const tall = Math.max(h[c - 2] - hh, h[c - 2 * N] - hh, h[nN - 1] - hh) > 2;
        const leaf = b > 0 && LEAF[b];
        const top = b > 0 ? blockSwatch(b, PX) : null;
        const flat = tint[c] || COLOR[Math.max(0, b)];
        const face = dn > 0 && id[nN] > 0 && !FLUID[id[nN]] ? blockSwatch(id[nN], PX, true) : null;
        const faceCol = tint[nN] || COLOR[Math.max(0, id[nN])];
        const cliff = dn > 0 ? Math.min(PX - 1, Math.round(1.6 + dn * 1.6)) : 0;
        const shade = dw > 0 ? Math.min(PX, Math.round(1.5 + dw * 1.2)) : 0;
        const wall = mode === 'layer' && hh === 2;
        // Hang zum Licht (oben links) heller, abgewandt dunkler
        const slope = leaf || fl ? 0 : Math.max(-0.26, Math.min(0.2, (h[c + 2 * N + 2] - h[c - 2 * N - 2]) * -0.05));
        const base = (1 + (rnd(x, z) - 0.5) * 0.07 + drift(x, z, 9) * 0.07 + drift(x + 400, z, 27) * 0.06 - slope) * (leaf ? 1.04 : 1 + Math.max(-0.35, Math.min(0.22, (hh + 1) * 0.008))) * (wall ? 0.42 : 1);
        for (let q = 0; q < PX; q++)
          for (let p = 0; p < PX; p++) {
            let r, g, bl;
            let f = base;
            const s = (q * PX + p) * 4;
            if (fl === 1) {
              const k = Math.min(1, deep[c] / 7);
              const wave = rnd(x * 4 + (p >> 1) + ((z * PX + q) >> 2) * 3, (z * PX + q) >> 1) > 0.86 ? 16 : 0;
              r = 52 - 34 * k + wave;
              g = 142 - 78 * k + wave;
              bl = 200 - 58 * k + wave;
              f = 1;
              // helle Uferlinie
              if ((p === 0 && !FLUID[id[nW]]) || (p === PX - 1 && !FLUID[id[c + 1]]) || (q === 0 && !FLUID[id[nN]]) || (q === PX - 1 && !FLUID[id[c + N]])) [r, g, bl] = [168, 222, 232];
            } else if (fl === 2) {
              const k = rnd(x * PX + p, z * PX + q);
              [r, g, bl] = k > 0.75 ? [255, 214, 90] : k > 0.35 ? [255, 132, 28] : [222, 78, 14];
              f = 1;
            } else if (top) {
              // Textur mit etwas mehr Kontrast, damit sie auch klein lebendig wirkt
              const m = COLOR[b];
              // (am Blockrand schwächer, sonst entsteht ein Raster)
              const e = p === 0 || q === 0 || p === PX - 1 || q === PX - 1 ? -0.35 : 0.3;
              r = top[s] + (top[s] - m[0]) * e;
              g = top[s + 1] + (top[s + 1] - m[1]) * e;
              bl = top[s + 2] + (top[s + 2] - m[2]) * e;
              if (leaf) f *= 0.86 + rnd(x * 3 + (p >> 1), z * 3 + (q >> 1) + 7) * 0.34;
            } else {
              [r, g, bl] = flat;
              f *= 0.94 + rnd(x * PX + p, z * PX + q) * 0.12;
            }
            if (q < cliff) {
              // Klippe des nördlichen Nachbarn: Seitenfläche im Schatten, oben eine helle Kante
              if (face) [r, g, bl] = [face[s], face[s + 1], face[s + 2]];
              else if (id[nN] !== 0) [r, g, bl] = faceCol;
              f = (LEAF[Math.max(0, id[nN])] ? 0.5 : dn === 1 ? 0.74 : 0.6) * (wall ? 0.6 : 1) * (1 - q * 0.02);
            } else {
              if (q === cliff && dn > 1) f *= 0.74;
              if (p < shade) f *= 0.7;
              else if (tall) f *= 0.84;
              if (ds > 0 && q === PX - 1) f *= 1.22; // Kante zum Abhang
              else if (dn < 0 && q === 0) f *= 1.16;
              if (dw < 0 && p === 0) f *= 1.13;
            }
            const o = ((j * PX + q) * S + i * PX + p) * 4;
            // etwas satter und kontrastreicher als im Spiel
            const l = (r + g + bl) / 3;
            d[o] = (l + (r - l) * 1.18) * f - 6;
            d[o + 1] = (l + (g - l) * 1.18) * f - 6;
            d[o + 2] = (l + (bl - l) * 1.18) * f - 6;
            d[o + 3] = 255;
          }
      }
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    cv.getContext('2d').putImageData(img, 0, 0);
    return { cv, rough, dirty: false, t: performance.now() };
  }

  /**
   * Sichtbaren Ausschnitt malen. (cx, cz) = Mitte in Blöcken, s = Bildpunkte je Block.
   * Fehlende Kacheln entstehen von der Mitte aus, höchstens `budget` ms je Aufruf.
   */
  draw(ctx, W, H, cx, cz, s, mode, cy, budget = 9) {
    const x0 = Math.floor((cx - W / 2 / s) / T),
      x1 = Math.floor((cx + W / 2 / s) / T),
      z0 = Math.floor((cz - H / 2 / s) / T),
      z1 = Math.floor((cz + H / 2 / s) / T);
    const now = performance.now();
    const todo = [];
    const pre = mode === 'layer' ? `l${cy},` : 's';
    ctx.imageSmoothingEnabled = s < PX;
    ctx.imageSmoothingQuality = 'high';
    for (let tz = z0; tz <= z1; tz++)
      for (let tx = x0; tx <= x1; tx++) {
        const k = `${pre}${tx},${tz}`;
        const t = this.tiles.get(k);
        const dist = Math.hypot((tx + 0.5) * T - cx, (tz + 0.5) * T - cz);
        if (!t) todo.push([dist, k, tx, tz]);
        else {
          if (t.dirty) todo.push([dist + 40, k, tx, tz]);
          else if (t.rough && now - t.t > 2500) {
            const mx = tx * T + 8,
              mz = tz * T + 8;
            t.t = now;
            if (this.world.gen.inBounds(mx, mz) && this.world.hasChunkAt(mx, this.world.gen.surfaceTop(mx, mz), mz)) t.dirty = true;
          }
          const X = Math.round(W / 2 + (tx * T - cx) * s),
            Y = Math.round(H / 2 + (tz * T - cz) * s);
          const X1 = Math.round(W / 2 + ((tx + 1) * T - cx) * s),
            Y1 = Math.round(H / 2 + ((tz + 1) * T - cz) * s);
          ctx.drawImage(t.cv, X, Y, X1 - X, Y1 - Y);
        }
      }
    todo.sort((a, b) => a[0] - b[0]);
    for (const [, k, tx, tz] of todo) {
      this.tiles.delete(k);
      this.tiles.set(k, this.paint(tx, tz, mode, cy));
      if (performance.now() - now > budget) break;
    }
    // älteste Kacheln verwerfen
    if (this.tiles.size > this.most) for (const k of this.tiles.keys()) {
      this.tiles.delete(k);
      if (this.tiles.size <= this.most * 0.8) break;
    }
    return todo.length;
  }
}
