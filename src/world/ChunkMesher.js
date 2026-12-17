/**
 * Erzeugt die Geometrie eines Chunks.
 *
 * - Es werden nur sichtbare Flächen erzeugt (Nachbarblock = Luft).
 * - Pro Chunk entsteht genau EIN Mesh (keine Einzelobjekte pro Block).
 * - Ambient Occlusion pro Ecke (klassisches Voxel-AO) als Vertexfarbe
 *   gibt dem stilisierten Look Tiefe.
 *
 * Zur schnellen Nachbarabfrage wird ein 18³-Puffer (Chunk + 1 Block Rand) aufgebaut.
 */
import { CS, CS2 } from './Chunk.js';
import { ATLAS_COLS, ATLAS_ROWS, TILE } from './AtlasLayout.js';
import { hash3 } from './Noise.js';
import { SOLID, FLUID, FLUID_LEVEL } from './BlockRegistry.js';

const P = CS + 2; // gepolsterte Größe
const P2 = P * P;
const AO_CURVE = [0.48, 0.66, 0.84, 1.0];
export const PAD_SIZE = P * P * P;
/** aktueller Puffer (wird von meshPad gesetzt; Fluid-Helfer lesen ihn) */
let pad = null;

// Flächen: Achse a (0=x,1=y,2=z), Richtung s (+1/-1)
const FACES = [];
for (let a = 0; a < 3; a++)
  for (const s of [1, -1]) {
    const u = (a + 1) % 3,
      v = (a + 2) % 3;
    FACES.push({ a, s, u, v, n: [a === 0 ? s : 0, a === 1 ? s : 0, a === 2 ? s : 0] });
  }

const pIndex = (x, y, z) => x + 1 + (z + 1) * P + (y + 1) * P2;

/**
 * Liest den Chunk samt 1-Block-Rand in einen neuen 18³-Puffer (Hauptthread, braucht die Welt).
 * Liefert null für komplett leere Chunks.
 */
export function fillPad(world, cx, cy, cz) {
  const ox = cx * CS,
    oy = cy * CS,
    oz = cz * CS;
  const data = world.getChunkData(cx, cy, cz);
  let any = false;
  for (let i = 0; i < data.length; i++)
    if (data[i]) {
      any = true;
      break;
    }
  if (!any) return null;
  const out = new Uint8Array(PAD_SIZE);
  // Inneres zeilenweise kopieren
  for (let y = 0; y < CS; y++)
    for (let z = 0; z < CS; z++) out.set(data.subarray(z * CS + y * CS2, z * CS + y * CS2 + CS), pIndex(0, y, z));
  // Rand aus den Nachbarchunks
  for (let y = -1; y <= CS; y++)
    for (let z = -1; z <= CS; z++)
      for (let x = -1; x <= CS; x++) {
        if (x >= 0 && y >= 0 && z >= 0 && x < CS && y < CS && z < CS) continue;
        out[pIndex(x, y, z)] = world.getBlock(ox + x, oy + y, oz + z);
      }
  return out;
}

export function buildChunkGeometry(world, cx, cy, cz, tiles) {
  const p = fillPad(world, cx, cy, cz);
  return p ? meshPad(p, cx * CS, cy * CS, cz * CS, tiles) : null;
}

/** Reine Geometrieberechnung aus dem Puffer – ohne Welt/Babylon, läuft auch im Worker */
export function meshPad(padBuf, ox, oy, oz, tiles) {
  pad = padBuf;
  const positions = [],
    normals = [],
    uvs = [],
    colors = [],
    indices = [];
  const tu = 1 / ATLAS_COLS,
    tv = 1 / ATLAS_ROWS;
  const inU = 0.5 / (TILE * ATLAS_COLS),
    inV = 0.5 / (TILE * ATLAS_ROWS);
  const c = [0, 0, 0];
  const q = [0, 0, 0];
  let hasFluid = false;

  for (let y = 0; y < CS; y++)
    for (let z = 0; z < CS; z++)
      for (let x = 0; x < CS; x++) {
        const id = pad[pIndex(x, y, z)];
        if (!id) continue;
        if (!SOLID[id]) {
          hasFluid = true;
          continue;
        }
        const tileSet = tiles[id];
        // leichte Farbvariation pro Block
        const tint = 0.93 + hash3(ox + x, oy + y, oz + z, 1234) * 0.1;

        for (let f = 0; f < 6; f++) {
          const F = FACES[f];
          const nx = x + F.n[0],
            ny = y + F.n[1],
            nz = z + F.n[2];
          if (SOLID[pad[pIndex(nx, ny, nz)]]) continue; // verdeckt

          const tile = F.a === 1 ? (F.s > 0 ? tileSet[0] : tileSet[2]) : tileSet[1];
          const tcol = tile % ATLAS_COLS,
            trow = Math.floor(tile / ATLAS_COLS);
          const u0 = tcol * tu + inU,
            u1 = (tcol + 1) * tu - inU;
          // Canvas-Koordinaten: Kachel-Oberkante = kleineres v
          const vTop = trow * tv + inV,
            vBot = (trow + 1) * tv - inV;

          const base = positions.length / 3;
          const ao = [0, 0, 0, 0];
          // Ecken in (u,v): (0,0) (1,0) (1,1) (0,1)
          for (let k = 0; k < 4; k++) {
            const cu = k === 1 || k === 2 ? 1 : 0;
            const cv = k >= 2 ? 1 : 0;
            c[F.a] = F.s > 0 ? 1 : 0;
            c[F.u] = cu;
            c[F.v] = cv;
            positions.push(ox + x + c[0], oy + y + c[1], oz + z + c[2]);
            normals.push(F.n[0], F.n[1], F.n[2]);

            // AO: zwei Seiten + Ecke vor der Fläche prüfen
            q[0] = nx;
            q[1] = ny;
            q[2] = nz;
            const du = cu ? 1 : -1,
              dv = cv ? 1 : -1;
            q[F.u] += du;
            const s1 = SOLID[pad[pIndex(q[0], q[1], q[2])]];
            q[F.v] += dv;
            const cr = SOLID[pad[pIndex(q[0], q[1], q[2])]];
            q[F.u] -= du;
            const s2 = SOLID[pad[pIndex(q[0], q[1], q[2])]];
            const aoLevel = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
            ao[k] = aoLevel;
            const b = AO_CURVE[aoLevel] * tint;
            colors.push(b, b, b, 1);

            // UV: Seitenflächen haben "oben" = +y
            let tx, ty;
            if (F.a === 1) {
              tx = c[0];
              ty = c[2];
            } else {
              tx = F.a === 0 ? c[2] : c[0];
              ty = c[1];
            }
            uvs.push(u0 + (u1 - u0) * tx, vBot + (vTop - vBot) * ty);
          }

          // Dreiecksdiagonale nach AO drehen (verhindert Artefakte)
          const flip = ao[0] + ao[2] < ao[1] + ao[3];
          // Babylon (linkshändig) erwartet Dreiecke im Uhrzeigersinn von vorne gesehen.
          if (F.s > 0) {
            if (!flip) indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
            else indices.push(base + 1, base + 3, base + 2, base + 1, base, base + 3);
          } else {
            if (!flip) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
            else indices.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
          }
        }
      }

  const fluids = hasFluid ? buildFluids(ox, oy, oz) : { water: null, lava: null, lavaLights: [] };
  if (!indices.length && !fluids.water && !fluids.lava) return null;
  return {
    solid: indices.length ? packGeo(positions, normals, uvs, colors, indices) : null,
    water: fluids.water,
    lava: fluids.lava,
    lavaLights: fluids.lavaLights,
  };
}

function packGeo(positions, normals, uvs, colors, indices) {
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    colors: new Float32Array(colors),
    indices: positions.length / 3 > 65535 ? new Uint32Array(indices) : new Uint16Array(indices),
  };
}

/** Oberflächenhöhe einer Flüssigkeitszelle (0..1) wie in Minecraft */
function fluidHeight(i) {
  const id = pad[i];
  const t = FLUID[id];
  if (!t) return -1;
  if (FLUID[pad[i + P2]] === t) return 1; // darüber dieselbe Flüssigkeit -> voll
  const l = FLUID_LEVEL[id];
  if (l === 0 || l === 8) return 0.885;
  return 0.885 - l * 0.105;
}

/**
 * Höhe an einer Ecke der Oberseite: Mittel der (bis zu) 4 angrenzenden Zellen.
 * Luft daneben zieht die Ecke nach unten (Gefälle zur Kante hin), feste Blöcke zählen nicht.
 */
function cornerHeight(x, y, z, t) {
  let sum = 0,
    n = 0;
  for (let dz = -1; dz <= 0; dz++)
    for (let dx = -1; dx <= 0; dx++) {
      const i = pIndex(x + dx, y, z + dz);
      const id = pad[i];
      if (FLUID[id] === t) {
        const h = fluidHeight(i);
        if (h >= 1) return 1;
        sum += h * (FLUID_LEVEL[id] === 0 ? 4 : 1); // Quellen ziehen stärker (flache Seen)
        n += FLUID_LEVEL[id] === 0 ? 4 : 1;
      } else if (!SOLID[id]) {
        n += 1;
      }
    }
  return n ? sum / n : 0.885;
}

const FSHADE = [0.8, 0.8, 1.0, 0.55, 0.9, 0.9]; // +x -x +y -y +z -z

function buildFluids(ox, oy, oz) {
  const out = { water: null, lava: null, lavaLights: [] };
  const acc = [null, { p: [], n: [], u: [], c: [], i: [] }, { p: [], n: [], u: [], c: [], i: [] }];
  const ch = [0, 0, 0, 0];
  for (let y = 0; y < CS; y++)
    for (let z = 0; z < CS; z++)
      for (let x = 0; x < CS; x++) {
        const pi = pIndex(x, y, z);
        const id = pad[pi];
        const t = FLUID[id];
        if (!t) continue;
        const A = acc[t];
        const wx = ox + x,
          wy = oy + y,
          wz = oz + z;
        const aboveSame = FLUID[pad[pi + P2]] === t;
        // Eckhöhen: (x,z) (x+1,z) (x+1,z+1) (x,z+1)
        if (aboveSame) ch[0] = ch[1] = ch[2] = ch[3] = 1;
        else {
          ch[0] = cornerHeight(x, y, z, t);
          ch[1] = cornerHeight(x + 1, y, z, t);
          ch[2] = cornerHeight(x + 1, y, z + 1, t);
          ch[3] = cornerHeight(x, y, z + 1, t);
        }
        for (let f = 0; f < 6; f++) {
          const F = FACES[f];
          const ni = pIndex(x + F.n[0], y + F.n[1], z + F.n[2]);
          const nid = pad[ni];
          if (FLUID[nid] === t) continue;
          if (SOLID[nid] && F.a !== 1) continue;
          if (SOLID[nid] && F.n[1] < 0) continue;
          if (F.n[1] > 0 && SOLID[nid] && aboveSame) continue;
          const base = A.p.length / 3;
          const sh = FSHADE[f];
          let quad;
          if (F.a === 1) {
            const yy = F.s > 0 ? null : 0;
            quad =
              F.s > 0
                ? [[0, ch[0], 0], [1, ch[1], 0], [1, ch[2], 1], [0, ch[3], 1]]
                : [[0, yy, 0], [1, yy, 0], [1, yy, 1], [0, yy, 1]];
          } else if (F.a === 0) {
            const xx = F.s > 0 ? 1 : 0;
            const h0 = F.s > 0 ? ch[1] : ch[0],
              h1 = F.s > 0 ? ch[2] : ch[3];
            quad = [[xx, 0, 0], [xx, 0, 1], [xx, h1, 1], [xx, h0, 0]];
          } else {
            const zz = F.s > 0 ? 1 : 0;
            const h0 = F.s > 0 ? ch[3] : ch[0],
              h1 = F.s > 0 ? ch[2] : ch[1];
            quad = [[0, 0, zz], [1, 0, zz], [1, h1, zz], [0, h0, zz]];
          }
          for (const [qx, qy, qz] of quad) {
            A.p.push(wx + qx, wy + qy, wz + qz);
            A.n.push(F.n[0], F.n[1], F.n[2]);
            // Weltkoordinaten als UV -> nahtlos kachelnde, animierte Textur
            if (F.a === 1) A.u.push(wx + qx, wz + qz);
            else A.u.push(F.a === 0 ? wz + qz : wx + qx, wy + qy);
            A.c.push(sh, sh, sh, 1);
          }
          // beidseitig sichtbar (auch von unten / aus dem Wasser heraus) -> Material ohne Backface-Culling
          A.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
        // Lava leuchtet: offene Oberflächen als Lichtanker (ausgedünnt)
        if (t === 2 && !aboveSame && !SOLID[pad[pi + P2]] && ((wx & 3) === 0 && (wz & 3) === 0)) out.lavaLights.push([wx + 0.5, wy + 1, wz + 0.5]);
      }
  for (const t of [1, 2]) {
    const A = acc[t];
    if (!A.i.length) continue;
    const g = packGeo(A.p, A.n, A.u, A.c, A.i);
    if (t === 1) out.water = g;
    else out.lava = g;
  }
  return out;
}
