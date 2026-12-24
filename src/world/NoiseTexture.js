/**
 * Vorberechnetes, nahtlos kachelndes Rauschen für Wolken, Himmel und Wasser.
 *
 * Früher rechneten die Shader ihr Rauschen für jeden Bildpunkt in jedem Bild neu aus (Wolken: 20 Rauschwerte,
 * Wasser: 12). Ein Zugriff auf diese Textur ersetzt eine ganze Summe aus fünf Stufen; die Verkleinerungsstufen
 * der Textur beruhigen zusätzlich alles in der Ferne (kein Flimmern).
 *
 *  R, G  zwei unabhängige Wolkenmuster (fünf Stufen, 0…0,97)
 *  B, A  Neigung kleiner Wellen in x- und z-Richtung (etwa -1…1)
 */
import { RawTexture, Texture, ToHalfFloat } from '../core/babylon.js';

/** Kantenlänge in Bildpunkten */
const SIZE = 512;
/** So viele Einheiten der gröbsten Wolkenstufe passen in eine Kachel */
export const NOISE_TILE = 32;
/** Zellen der gröbsten Wellenstufe in einer Kachel */
const RIPPLE_CELLS = 10;

/** Zufallsgitter, das sich nach „period“ Zellen wiederholt */
function lattice(period, seed) {
  const a = new Float32Array(period * period);
  let s = (seed * 2654435761) >>> 0;
  for (let i = 0; i < a.length; i++) {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    a[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return a;
}

/** Addiert eine Rauschstufe mit „period“ Zellen je Kachel auf out; shape formt den Wert um */
function addOctave(out, period, amp, seed, shape = (v) => v) {
  const L = lattice(period, seed),
    step = period / SIZE;
  const cell = new Int32Array(SIZE),
    next = new Int32Array(SIZE),
    ease = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    const p = i * step,
      c = Math.floor(p),
      f = p - c;
    cell[i] = c;
    next[i] = (c + 1) % period;
    ease[i] = f * f * (3 - 2 * f);
  }
  for (let y = 0, k = 0; y < SIZE; y++) {
    const a = cell[y] * period,
      b = next[y] * period,
      v = ease[y];
    for (let x = 0; x < SIZE; x++, k++) {
      const u = ease[x],
        i = cell[x],
        j = next[x];
      const top = L[a + i] + (L[a + j] - L[a + i]) * u,
        low = L[b + i] + (L[b + j] - L[b + i]) * u;
      out[k] += amp * shape(top + (low - top) * v);
    }
  }
}

function fbm(seed) {
  const out = new Float32Array(SIZE * SIZE);
  for (let o = 0, amp = 0.5; o < 5; o++, amp *= 0.5) addOctave(out, NOISE_TILE << o, amp, seed + o * 17);
  return out;
}

/** Wellenhöhe: weiche Buckel mit schmaleren Kämmen, dazu feines Gekräusel */
function ripples() {
  const out = new Float32Array(SIZE * SIZE);
  const crest = (v) => 1 - Math.sqrt((2 * v - 1) ** 2 + 0.02);
  addOctave(out, RIPPLE_CELLS, 0.6, 401);
  addOctave(out, RIPPLE_CELLS * 2, 0.3, 433, crest);
  addOctave(out, RIPPLE_CELLS * 4, 0.12, 467, crest);
  addOctave(out, RIPPLE_CELLS * 8, 0.04, 499);
  return out;
}

let cached = null;

/** Rohdaten (RGBA, je Kanal eine Gleitkommazahl); einmal berechnet, für jede Welt gleich */
export function noiseData() {
  if (cached) return cached;
  const a = fbm(11),
    b = fbm(211),
    h = ripples();
  const data = new Float32Array(SIZE * SIZE * 4),
    M = SIZE - 1;
  let sum = 0;
  for (let y = 0, k = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++, k++) {
      const sx = h[y * SIZE + ((x + M) & M)] - h[y * SIZE + ((x + 1) & M)],
        sz = h[((y + M) & M) * SIZE + x] - h[((y + 1) & M) * SIZE + x];
      data[k * 4] = a[k];
      data[k * 4 + 1] = b[k];
      data[k * 4 + 2] = sx;
      data[k * 4 + 3] = sz;
      sum += sx * sx + sz * sz;
    }
  // mittlere Neigung auf 0,5 bringen, damit die Wellenstärke allein im Shader steht
  const f = 0.5 / Math.sqrt(sum / (SIZE * SIZE));
  for (let i = 0; i < data.length; i += 4) {
    data[i + 2] *= f;
    data[i + 3] *= f;
  }
  return (cached = { size: SIZE, data });
}

let half = null;
const perScene = new WeakMap();

/** Rauschtextur der Szene (alle Shader teilen sich eine; sie wird mit der Szene entsorgt) */
export function noiseTexture(scene) {
  let t = perScene.get(scene);
  if (t) return t;
  if (!half) {
    const { data } = noiseData();
    half = Uint16Array.from(data, ToHalfFloat);
  }
  t = new RawTexture(half, SIZE, SIZE, 5 /* RGBA */, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE, 2 /* halbe Genauigkeit */);
  t.name = 'noise';
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  t.anisotropicFilteringLevel = 4;
  perScene.set(scene, t);
  return t;
}
