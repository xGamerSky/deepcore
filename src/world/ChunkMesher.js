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
import { pushUV, faceTile } from './AtlasLayout.js';
import { hash3 } from './Noise.js';
import { SOLID, FLUID, FLUID_LEVEL, SEE, OCC, SHAPE, SHAPE_BOXES } from './BlockRegistry.js';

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

/** Schatztruhen: Vorderseite zu einer freien Seite drehen (zufällig, aber überall gleich) */
function openSide(x, y, z, h) {
  const start = Math.floor(h * 4);
  for (let i = 0; i < 4; i++) {
    const f = [0, 4, 1, 5][(start + i) & 3],
      n = FACES[f].n;
    if (!SOLID[pad[pIndex(x + n[0], y, z + n[2])]]) return f;
  }
  return 5;
}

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
  const out = new Uint16Array(PAD_SIZE);
  // Inneres zeilenweise kopieren
  for (let y = 0; y < CS; y++)
    for (let z = 0; z < CS; z++) out.set(data.subarray(z * CS + y * CS2, z * CS + y * CS2 + CS), pIndex(0, y, z));
  // Rand aus den Nachbarchunks (innere Zellen überspringen)
  for (let y = -1; y <= CS; y++)
    for (let z = -1; z <= CS; z++) {
      const inner = y >= 0 && z >= 0 && y < CS && z < CS;
      for (let x = -1; x <= CS; x += inner ? CS + 1 : 1) out[pIndex(x, y, z)] = world.getBlock(ox + x, oy + y, oz + z);
    }
  return out;
}

/** Reine Geometrieberechnung aus dem Puffer – ohne Welt/Babylon, läuft auch im Worker */
export function meshPad(padBuf, ox, oy, oz, tiles) {
  pad = padBuf;
  const opaque = { positions: [], normals: [], uvs: [], colors: [], indices: [] };
  const clear = { positions: [], normals: [], uvs: [], colors: [], indices: [] };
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
        const see = SEE[id];
        const tileSet = tiles[id];
        if (SHAPE[id]) {
          shapeBlock(opaque, clear, id, tileSet, tiles.rects, x, y, z, ox, oy, oz);
          continue;
        }
        const { positions, normals, uvs, colors, indices } = see ? clear : opaque;
        const front = tileSet[3] ? (tileSet[3].dir ?? openSide(x, y, z, hash3(ox + x, oy + y, oz + z, 77))) : 0;
        // leichte Farbvariation pro Block
        const tint = 0.95 + hash3(ox + x, oy + y, oz + z, 1234) * 0.07;

        for (let f = 0; f < 6; f++) {
          const F = FACES[f];
          const nx = x + F.n[0],
            ny = y + F.n[1],
            nz = z + F.n[2];
          const nid = pad[pIndex(nx, ny, nz)];
          // verdeckt: Glas von allem Festen, alles andere nur von Undurchsichtigem
          if (see ? OCC[nid] || SEE[nid] : OCC[nid]) continue;

          const tile = tiles.rects[faceTile(tileSet, f, front)];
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
            const s1 = OCC[pad[pIndex(q[0], q[1], q[2])]];
            q[F.v] += dv;
            const cr = OCC[pad[pIndex(q[0], q[1], q[2])]];
            q[F.u] -= du;
            const s2 = OCC[pad[pIndex(q[0], q[1], q[2])]];
            const aoLevel = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
            ao[k] = aoLevel;
            const b = AO_CURVE[aoLevel] * tint;
            colors.push(b * tile.r, b * tile.g, b * tile.b, 1);
            pushUV(uvs, tile, F.a, ox + x, oy + y, oz + z, c[0], c[1], c[2]);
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
  const pack = (g) => (g.indices.length ? packGeo(g.positions, g.normals, g.uvs, g.colors, g.indices) : null);
  if (!opaque.indices.length && !clear.indices.length && !fluids.water && !fluids.lava) return null;
  return {
    solid: pack(opaque),
    glass: pack(clear),
    water: fluids.water,
    lava: fluids.lava,
    lavaLights: fluids.lavaLights,
  };
}

/**
 * Teilblock (Treppe, Tür, Setzling): jeder Quader mit eigenen Flächen. Die Textur wird wie bei
 * Minecraft passend zum Quader ausgeschnitten; Flächen auf der Blockgrenze verdeckt ein voller Nachbar.
 */
function shapeBlock(g, glass, id, tileSet, rects, x, y, z, ox, oy, oz) {
  const c = [0, 0, 0];
  const front = tileSet[3]?.dir ?? 0;
  const tint = 0.95 + hash3(ox + x, oy + y, oz + z, 1234) * 0.07;
  for (const box of SHAPE_BOXES[id]) {
    // Teil 2 = Glasscheibe: kommt ins durchsichtige Mesh
    const { positions, normals, uvs, colors, indices } = box[6] === 2 ? glass : g;
    const set = box[6] ? tileSet[3 + box[6]] : tileSet;
    for (let f = 0; f < 6; f++) {
      const F = FACES[f];
      const edge = F.s > 0 ? box[F.a + 3] === 1 : box[F.a] === 0;
      if (edge && OCC[pad[pIndex(x + F.n[0], y + F.n[1], z + F.n[2])]]) continue;
      const tile = rects[faceTile(set, f, box[6] ? 0 : front)];
      // Innenflächen etwas dunkler, damit Stufen und Kanten lesbar bleiben
      const b = (edge ? 1 : 0.86) * tint;
      const base = positions.length / 3;
      for (let k = 0; k < 4; k++) {
        c[F.a] = F.s > 0 ? box[F.a + 3] : box[F.a];
        c[F.u] = k === 1 || k === 2 ? box[F.u + 3] : box[F.u];
        c[F.v] = k >= 2 ? box[F.v + 3] : box[F.v];
        positions.push(ox + x + c[0], oy + y + c[1], oz + z + c[2]);
        normals.push(F.n[0], F.n[1], F.n[2]);
        colors.push(b * tile.r, b * tile.g, b * tile.b, 1);
        pushUV(uvs, tile, F.a, ox + x, oy + y, oz + z, c[0], c[1], c[2]);
      }
      if (F.s > 0) indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
      else indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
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

/** Ab so vielen Blöcken Wasser gilt eine Stelle als tief */
const DEEP = 5;

/** Ecke der Wasseroberfläche: 1 = festes Ufer in einer der vier Zellen ringsum */
function cornerShore(x, y, z) {
  for (let dz = -1; dz <= 0; dz++) for (let dx = -1; dx <= 0; dx++) if (OCC[pad[pIndex(x + dx, y, z + dz)]]) return 1;
  return 0;
}

/** Ecke der Wasseroberfläche: mittlere Wassertiefe der vier Zellen ringsum, 0 = flach … 1 = tief */
function cornerDepth(x, y, z) {
  let sum = 0;
  for (let dz = -1; dz <= 0; dz++)
    for (let dx = -1; dx <= 0; dx++)
      for (let k = 1; k <= DEEP && y - k >= -1; k++) {
        if (FLUID[pad[pIndex(x + dx, y - k, z + dz)]] !== 1) break;
        sum++;
      }
  return sum / (4 * DEEP);
}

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
            // Wasseroberfläche: Grün = Ufer, Blau = Tiefe (für Schaum und Farbe im Wasser-Shader)
            if (t === 1 && f === 2) A.c.push(sh, cornerShore(x + qx, y, z + qz), cornerDepth(x + qx, y, z + qz), 1);
            else A.c.push(sh, sh, sh, 1);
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
