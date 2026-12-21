/**
 * Lage der Block-Kacheln im Atlas (ohne Babylon, auch im Mesh-Worker nutzbar).
 *
 * Eine Kachel beschreibt { u, v, du, dv, w, h, turn, r, g, b }:
 *  - u, v = linke obere Ecke, du, dv = Größe EINES Blocks
 *  - w, h = Größe der Fläche in Blöcken. Der Ausschnitt richtet sich nach der Weltposition,
 *    dadurch läuft das Muster über Blockgrenzen weiter und wiederholt sich erst nach w×h Blöcken
 *  - turn = Drehung (Bits: 1 = u spiegeln, 2 = v spiegeln, 4 = u/v tauschen), für Förderbänder
 *  - r, g, b = Färbung über die Vertexfarbe (Gras und Laub je Biom)
 */
const mod = (a, n) => ((a % n) + n) % n;

/**
 * Texturkoordinaten einer Flächenecke an out anhängen.
 * axis: 0 = x-Seite, 1 = oben/unten, 2 = z-Seite · x, y, z = Block (Welt) · cx, cy, cz = Ecke (0/1)
 */
export function pushUV(out, t, axis, x, y, z, cx, cy, cz) {
  // Seitenflächen haben "oben" = +y, Deckflächen "oben" = +z
  let tx = axis === 0 ? cz : cx,
    ty = axis === 1 ? cz : cy;
  if (t.turn) {
    if (t.turn & 1) tx = 1 - tx;
    if (t.turn & 2) ty = 1 - ty;
    if (t.turn & 4) [tx, ty] = [ty, tx];
  }
  const col = t.w === 1 ? 0 : mod(axis === 0 ? z : x, t.w),
    row = t.h === 1 ? 0 : t.h - 1 - mod(axis === 1 ? z : y, t.h);
  out.push(t.u + (col + tx) * t.du, t.v + (row + 1 - ty) * t.dv);
}

/**
 * Kachel einer Blockfläche. set = [oben, Seite, unten, Ausrichtung?]
 * Flächen f: 0 = +x, 1 = −x, 2 = oben, 3 = unten, 4 = +z, 5 = −z · front = Fläche, die nach vorne zeigt (Kisten)
 */
export function faceTile(set, f, front) {
  const o = set[3];
  if (!o) return set[f === 2 ? 0 : f === 3 ? 2 : 1];
  if (f === 2 || f === 3) return front < 2 ? o.topX : set[0];
  return f === front ? o.front : f === (front ^ 1) ? o.back : set[1];
}

/** Bereich eines einzelnen Blocks: [u0, v0, u1, v1] (Items, fallende Blöcke, Block in der Hand) */
export const tileUV = (t) => [t.u, t.v, t.u + t.du, t.v + t.dv];
