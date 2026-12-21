/**
 * Dünn besetzte Voxel-Sammlung für Deko (Gebäude, Bäume) mit eigenem Mesher.
 *
 * - Gleiche Technik wie das Terrain: nur sichtbare Flächen, Ambient Occlusion.
 * - Blöcke werden in Zellen (Standard 32×32 m) gruppiert -> wenige Meshes, gutes Culling.
 * - Leuchtende Blöcke (Laternen, Bildschirme) landen in einem separaten Mesh mit Emissive-Material.
 * - isSolid() liefert die Kollision für den Spieler.
 */
import { Mesh, VertexData } from '../core/babylon.js';
import { TILE } from './TextureAtlas.js';
import { DECOR, DECOR_COLS, DECOR_ROWS } from './DecorBlocks.js';
import { hash3 } from './Noise.js';

const AO_CURVE = [0.5, 0.68, 0.85, 1.0];
// ±32768 waagerecht (ganze Welt), -128…383 senkrecht
const key = (x, y, z) => ((x + 32768) * 65536 + (z + 32768)) * 512 + (y + 128);
const unkey = (k) => {
  const y = (k % 512) - 128;
  const r = Math.floor(k / 512);
  return [Math.floor(r / 65536) - 32768, y, (r % 65536) - 32768];
};

const FACES = [];
for (let a = 0; a < 3; a++)
  for (const s of [1, -1]) FACES.push({ a, s, u: (a + 1) % 3, v: (a + 2) % 3, n: [a === 0 ? s : 0, a === 1 ? s : 0, a === 2 ? s : 0] });

export class VoxelBatch {
  /**
   * @param {number} floor  Höhe des Bodens (alles darunter zählt für Culling & AO als fest)
   * @param {number[]} origin  Ursprung [x, z] der Meshes (hält die Zahlen weit draußen genau)
   */
  constructor(floor = 0, origin = [0, 0]) {
    /** @type {Map<number, number>} */
    this.map = new Map();
    this.floor = floor;
    this.origin = origin;
  }

  set(x, y, z, id) {
    if (id) this.map.set(key(x, y, z), id);
    else this.map.delete(key(x, y, z));
  }

  /** Nur setzen, wenn noch frei (z. B. Blätter überschreiben keinen Stamm) */
  setIfEmpty(x, y, z, id) {
    const k = key(x, y, z);
    if (!this.map.has(k)) this.map.set(k, id);
  }

  get(x, y, z) {
    return this.map.get(key(x, y, z)) || 0;
  }

  isSolid(x, y, z) {
    const id = this.map.get(key(x, y, z));
    return !!id && DECOR[id].solid;
  }

  /** Alle Blöcke durchlaufen: fn(x, y, z, id) */
  forEach(fn) {
    for (const [k, id] of this.map) fn(...unkey(k), id);
  }

  /** Für Flächen-Culling & AO: alles unter dem Boden zählt als fest */
  _occ(x, y, z) {
    return y < this.floor || this.map.has(key(x, y, z));
  }

  /**
   * Baut Meshes. @returns {Mesh[]}
   */
  build(scene, tiles, material, glowMaterial, cell = 32) {
    const groups = new Map();
    for (const k of this.map.keys()) {
      const [x, , z] = unkey(k);
      const g = Math.floor(x / cell) + ':' + Math.floor(z / cell);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(k);
    }
    const meshes = [];
    for (const [g, keys] of groups) {
      const normal = this._geometry(keys, tiles, false);
      const glow = this._geometry(keys, tiles, true);
      if (normal) meshes.push(this._mesh(scene, 'decor_' + g, normal, material));
      if (glow) meshes.push(this._mesh(scene, 'decorGlow_' + g, glow, glowMaterial));
    }
    return meshes;
  }

  _mesh(scene, name, geo, material) {
    const mesh = new Mesh(name, scene);
    const vd = new VertexData();
    Object.assign(vd, geo);
    vd.applyToMesh(mesh, false);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.position.set(this.origin[0], 0, this.origin[1]);
    mesh.freezeWorldMatrix();
    return mesh;
  }

  _geometry(keys, tiles, glowPass) {
    const positions = [],
      normals = [],
      uvs = [],
      colors = [],
      indices = [];
    const tu = 1 / DECOR_COLS,
      tv = 1 / DECOR_ROWS;
    const inU = 0.5 / (TILE * DECOR_COLS),
      inV = 0.5 / (TILE * DECOR_ROWS);
    const c = [0, 0, 0],
      q = [0, 0, 0];
    for (const k of keys) {
      const id = this.map.get(k);
      const def = DECOR[id];
      if (def.glow !== glowPass) continue;
      const [x, y, z] = unkey(k);
      const t = tiles[id];
      const tint = 0.94 + hash3(x, y, z, 99) * 0.08;
      for (const F of FACES) {
        const nx = x + F.n[0],
          ny = y + F.n[1],
          nz = z + F.n[2];
        if (this._occ(nx, ny, nz)) continue;
        const tile = F.a === 1 ? (F.s > 0 ? t[0] : t[2]) : t[1];
        const tcol = tile % DECOR_COLS,
          trow = Math.floor(tile / DECOR_COLS);
        const u0 = tcol * tu + inU,
          u1 = (tcol + 1) * tu - inU;
        const vTop = trow * tv + inV,
          vBot = (trow + 1) * tv - inV;
        const base = positions.length / 3;
        const ao = [0, 0, 0, 0];
        for (let i = 0; i < 4; i++) {
          const cu = i === 1 || i === 2 ? 1 : 0,
            cv = i >= 2 ? 1 : 0;
          c[F.a] = F.s > 0 ? 1 : 0;
          c[F.u] = cu;
          c[F.v] = cv;
          positions.push(x + c[0] - this.origin[0], y + c[1], z + c[2] - this.origin[1]);
          normals.push(F.n[0], F.n[1], F.n[2]);
          let lvl = 3;
          if (!glowPass) {
            q[0] = nx;
            q[1] = ny;
            q[2] = nz;
            const du = cu ? 1 : -1,
              dv = cv ? 1 : -1;
            q[F.u] += du;
            const s1 = this._occ(q[0], q[1], q[2]) ? 1 : 0;
            q[F.v] += dv;
            const cr = this._occ(q[0], q[1], q[2]) ? 1 : 0;
            q[F.u] -= du;
            const s2 = this._occ(q[0], q[1], q[2]) ? 1 : 0;
            lvl = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
          }
          ao[i] = lvl;
          const b = AO_CURVE[lvl] * (glowPass ? 1 : tint);
          colors.push(b, b, b, 1);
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
        const flip = ao[0] + ao[2] < ao[1] + ao[3];
        if (F.s > 0) {
          if (!flip) indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
          else indices.push(base + 1, base + 3, base + 2, base + 1, base, base + 3);
        } else {
          if (!flip) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
          else indices.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
        }
      }
    }
    if (!indices.length) return null;
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      colors: new Float32Array(colors),
      indices: positions.length / 3 > 65535 ? new Uint32Array(indices) : new Uint16Array(indices),
    };
  }
}
