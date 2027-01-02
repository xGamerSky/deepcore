/**
 * Neue Grundrisse der Dungeons (seit 0.19.0) in bestehenden Welten: Geöffnete Tore und Mauern der alten Räume stehen noch im
 * Spielstand und würden Löcher in die neuen reißen. Einmal je Welt werden sie entfernt; gebaut werden konnte dort nie.
 */
import { CS, CS2 } from '../../world/Chunk.js';

export const PLANS = 2;

/** Gespeicherte Änderungen { "cx,cy,cz": [Index, Block, …] } überall dort entfernen, wo jetzt ein Dungeon steht; gibt die Anzahl zurück */
export function renew(sites, terrain) {
  let gone = 0;
  for (const [key, list] of Object.entries(terrain || {})) {
    const [cx, cy, cz] = key.split(',').map((n) => n * CS),
      // der erste Dungeon ragt über seine Rasterzelle hinaus, deshalb einzeln
      near = [sites.first, sites.near('medium', cx + 8, cz + 8)].filter((s) => s?.kind === 'dungeon' && cy < s.y - 3 && Math.max(Math.abs(s.x - cx - 8), Math.abs(s.z - cz - 8)) < s.r + 8);
    if (!near.length) continue;
    const keep = [];
    for (let i = 0; i < list.length; i += 2) {
      const n = list[i],
        x = cx + (n % CS),
        y = cy + Math.floor(n / CS2),
        z = cz + (Math.floor(n / CS) % CS);
      if (near.some((s) => y < s.y - 3 && s.ready().blockAt(x, y, z) !== undefined)) gone++;
      else keep.push(n, list[i + 1]);
    }
    if (keep.length) terrain[key] = keep;
    else delete terrain[key];
  }
  return gone;
}

/** Steht jemand nach dem Laden im Gestein oder in der verschlossenen Geheimkammer eines Dungeons? Dann dessen Eingang, sonst null */
export function freeSpot(world, p) {
  const sites = world.gen.sites,
    s = p && sites?.dungeonAt?.(p.x, p.y, p.z);
  if (!s) return null;
  const { entry, deep } = s.dungeon,
    [x, y, z] = [p.x, p.y + 0.1, p.z].map(Math.floor),
    walled = deep.hoard && Math.hypot(deep.hoard.x - p.x, deep.hoard.z - p.z) < 6 && Math.abs(deep.hoard.y - p.y) < 4 && world.isSolid(...deep.loose[0]);
  return walled || world.isSolid(x, y, z) || world.isSolid(x, y + 1, z) ? { x: entry.x, y: entry.y + 0.05, z: entry.z, yaw: Math.PI, pitch: 0 } : null;
}
