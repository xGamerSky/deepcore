/**
 * Dynamit: gemeinsame Flugbahn-Berechnung (Host und Clients rechnen identisch).
 */
export const DYNAMITE = {
  fuse: 2.5, // Sekunden bis zur Explosion
  radius: 2.6,
  maxTier: 3, // sprengt bis Härtestufe 3 (Gestein, Tiefengestein, Eisen …)
  speed: 11,
};

/**
 * Simuliert einen Wurf: liefert { pts: [[x,y,z,t], …], land: [x,y,z] }.
 * Die Stange bleibt beim ersten Kontakt mit einem festen Block liegen.
 */
export function simulateThrow(world, p, v, maxT = DYNAMITE.fuse) {
  let x = p[0],
    y = p[1],
    z = p[2];
  let vx = v[0],
    vy = v[1],
    vz = v[2];
  const pts = [[x, y, z, 0]];
  const dt = 0.02;
  let landed = false;
  for (let t = dt; t <= maxT + 1e-6; t += dt) {
    if (!landed) {
      vy -= 14 * dt;
      const nx = x + vx * dt,
        ny = y + vy * dt,
        nz = z + vz * dt;
      if (world.isSolid(Math.floor(nx), Math.floor(ny), Math.floor(nz))) {
        // auf dem Boden landen, an Wänden abprallen (gedämpft)
        if (!world.isSolid(Math.floor(x), Math.floor(ny), Math.floor(z))) {
          vx *= -0.3;
          vz *= -0.3;
        } else if (vy < 0) {
          y = Math.floor(y) + 0.12;
          landed = true;
        } else vy = 0;
        if (landed) vx = vy = vz = 0;
      } else {
        x = nx;
        y = ny;
        z = nz;
      }
    }
    if (Math.round(t / dt) % 3 === 0) pts.push([x, y, z, t]);
  }
  pts.push([x, y, z, maxT]);
  return { pts, land: [x, y, z] };
}

/** Position auf der Flugbahn zur Zeit t (linear zwischen den Stützpunkten) */
export function throwPosAt(pts, t) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i];
    if (t <= b[3]) {
      const f = b[3] > a[3] ? (t - a[3]) / (b[3] - a[3]) : 1;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    }
  }
  const l = pts[pts.length - 1];
  return [l[0], l[1], l[2]];
}
