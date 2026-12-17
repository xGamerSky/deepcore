/**
 * Platzierungsregeln für Maschinen – gemeinsam genutzt von Host (Prüfung)
 * und Client (Vorschau im Bau-Modus), damit beide exakt gleich entscheiden.
 */
import { MACHINES } from './MachineRegistry.js';

export function checkPlacement(state, type, x, y, z, playerPos = null) {
  const def = MACHINES[type];
  if (!def) return 'Unbekannte Maschine.';
  const world = state.world;
  const s = def.size;
  if (playerPos) {
    const d = Math.hypot(x + s / 2 - playerPos[0], z + s / 2 - playerPos[2]);
    if (d > 12) return 'Zu weit entfernt.';
  }
  for (let dz = 0; dz < s; dz++)
    for (let dx = 0; dx < s; dx++) {
      const cx = x + dx,
        cz = z + dz;
      if (!world.gen.inBounds(cx, cz) || world.gen.isBorder(cx, cz)) return 'Maschinen müssen auf dem Grundstück stehen.';
      if (!world.isSolid(cx, y, cz)) return 'Kein fester Boden unter der Maschine.';
      for (let h = 1; h <= 3; h++) if (world.isSolid(cx, y + h, cz)) return 'Nicht genug Platz über dem Boden.';
    }
  for (const m of state.machines.values()) {
    const ms = MACHINES[m.type].size;
    // 1 Block Abstand zwischen Maschinen (Stützen)
    if (x < m.x + ms + 1 && x + s + 1 > m.x && z < m.z + ms + 1 && z + s + 1 > m.z) return 'Zu nah an einer anderen Maschine.';
  }
  return null;
}

/** Maschinen-Ursprung (min. Ecke), wenn auf Block (bx,bz) gezielt wird */
export function footprintOrigin(type, bx, bz) {
  const s = MACHINES[type].size;
  const off = Math.floor((s - 1) / 2);
  return { x: bx - off, z: bz - off };
}
