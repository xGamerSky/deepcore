/**
 * Voxel-Raycast nach Amanatides & Woo (DDA).
 * Exakter und deutlich schneller als Mesh-Picking: läuft Block für Block
 * entlang des Strahls und liefert den ersten festen Block samt getroffener Fläche.
 */
import { SOLID, FLUID, FLUID_LEVEL, SOFT } from './BlockRegistry.js';

/**
 * Liefert den ersten festen Block. Flüssigkeiten werden durchquert –
 * mit opts.fluids = true trifft der Strahl auch Flüssigkeitsquellen (Eimer).
 */
export function raycastVoxel(world, ox, oy, oz, dx, dy, dz, maxDist, opts = null) {
  const hitFluid = !!opts?.fluids,
    leafy = !!opts?.pastPlants; // Gras, Blumen und Setzlinge halten den Strahl nicht auf
  let x = Math.floor(ox),
    y = Math.floor(oy),
    z = Math.floor(oz);
  const stepX = dx > 0 ? 1 : -1,
    stepY = dy > 0 ? 1 : -1,
    stepZ = dz > 0 ? 1 : -1;
  const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;
  let tMaxX = dx !== 0 ? (dx > 0 ? x + 1 - ox : ox - x) * tDeltaX : Infinity;
  let tMaxY = dy !== 0 ? (dy > 0 ? y + 1 - oy : oy - y) * tDeltaY : Infinity;
  let tMaxZ = dz !== 0 ? (dz > 0 ? z + 1 - oz : oz - z) * tDeltaZ : Infinity;
  let nx = 0,
    ny = 0,
    nz = 0,
    t = 0;

  for (let i = 0; i < 256 && t <= maxDist; i++) {
    const id = world.getBlock(x, y, z);
    if (id !== 0 && ((SOLID[id] && !(leafy && SOFT[id])) || (hitFluid && FLUID[id] && FLUID_LEVEL[id] === 0))) return { x, y, z, nx, ny, nz, dist: t, id };
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX;
      t = tMaxX;
      tMaxX += tDeltaX;
      nx = -stepX;
      ny = nz = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY;
      t = tMaxY;
      tMaxY += tDeltaY;
      ny = -stepY;
      nx = nz = 0;
    } else {
      z += stepZ;
      t = tMaxZ;
      tMaxZ += tDeltaZ;
      nz = -stepZ;
      nx = ny = 0;
    }
  }
  return null;
}

/** Strahl gegen achsenparallele Box (für Maschinen/Stationen). Liefert Distanz oder -1 */
export function rayAabb(ox, oy, oz, dx, dy, dz, min, max) {
  let tmin = 0,
    tmax = Infinity;
  const o = [ox, oy, oz],
    d = [dx, dy, dz];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) {
      if (o[a] < min[a] || o[a] > max[a]) return -1;
    } else {
      let t1 = (min[a] - o[a]) / d[a],
        t2 = (max[a] - o[a]) / d[a];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return -1;
    }
  }
  return tmin;
}
