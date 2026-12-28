/**
 * Bauplaner, Host-Teil (seit 0.11): stellt einen kopierten Bau aus Blöcken wieder auf.
 * Der Client schickt fertige Weltkoordinaten; hier wird geprüft, bezahlt (erst Rucksack, dann Lager) und gesetzt.
 */
import { BLOCKS, BLOCK_BY_KEY, SOLID, isPlaceable, isChest } from '../world/BlockRegistry.js';
import { baseProtected } from '../world/BaseZone.js';
import { GameConfig } from '../core/GameConfig.js';

/** Größe je Achse, höchste Zahl an Blöcken und Entfernung */
export const PLAN_MAX = 16,
  PLAN_BLOCKS = 1500,
  PLAN_RANGE = 40;

/** Welcher Gegenstand wird für diesen Block gebraucht? null = nicht kopierbar (Erz, Flüssigkeit, Kern …) */
export function planItem(b) {
  if (!b || !b.solid || b.unbreakable || b.type === 'ore' || b.type === 'loot' || b.type === 'special') return null;
  if (b.shape === 'door' && b.top) return null; // kommt mit der unteren Hälfte
  if (b.crop) return null; // Felder werden gesät, nicht gebaut
  if (b.pattern === 'grass') return 'dirt';
  if (isChest(b.id)) return 'chest';
  if (b.pattern === 'belt' || b.shape || b.boxes) return b.drop !== 'none' && isPlaceable(b.drop) ? b.drop : null;
  return isPlaceable(b.key) ? b.key : null;
}

/** Block, der beim Aufbauen gesetzt wird (Zäune und Rohre finden ihre Form selbst, Gras wird Erde, Türen sind zu) */
export const planBlock = (b) => (b.pattern === 'grass' ? BLOCK_BY_KEY.dirt : b.shape === 'door' ? BLOCK_BY_KEY[`door_${b.dir}`] : b.join ? BLOCK_BY_KEY[b.drop] || b : b);

/** Nachricht { pal: [Schlüssel], c: [x,y,z,Palette, …], pack: {Rucksackanteil} } */
export function buildPlan(host, pl, msg) {
  const pal = Array.isArray(msg.pal) ? msg.pal.slice(0, 256).map((k) => (typeof k === 'string' && Object.hasOwn(BLOCK_BY_KEY, k) ? BLOCK_BY_KEY[k] : null)) : [];
  const c = Array.isArray(msg.c) ? msg.c : [];
  if (!pal.length || !c.length || c.length % 4 || c.length > PLAN_BLOCKS * 4 || !c.every(Number.isInteger)) return;
  const st = host.state,
    w = st.world,
    store = st.economy.storage;
  const pack = {};
  for (const [k, n] of Object.entries(msg.pack || {})) if (Number.isInteger(n) && n > 0) pack[k] = n;
  const cells = [];
  for (let i = 0; i < c.length; i += 4) cells.push(c.slice(i, i + 4));
  cells.sort((a, b) => a[1] - b[1]); // von unten nach oben: Türen und Pflanzen brauchen Boden
  const people = host.playersOn(host.cur);
  const used = {},
    missing = {};
  let n = 0,
    blocked = 0;
  for (const [x, y, z, p] of cells) {
    const src = pal[p],
      item = planItem(src);
    if (!item) continue;
    const block = planBlock(src),
      k = `${x},${y},${z}`,
      door = block.shape === 'door';
    const free = (yy) => !SOLID[w.getBlock(x, yy, z)] && !baseProtected(x, yy, z) && !host.isMachineCell(x, yy, z) && !st.torches.has(`${x},${yy},${z}`) && !st.ladders.has(`${x},${yy},${z}`);
    if (!w.gen.inBounds(x, z) || w.gen.isBorder(x, z) || y > GameConfig.world.buildTop || y < -w.gen.coreDepth || Math.hypot(x + 0.5 - pl.p[0], y + 0.5 - pl.p[1], z + 0.5 - pl.p[2]) > PLAN_RANGE) {
      blocked++;
      continue;
    }
    const under = BLOCKS[w.getBlock(x, y - 1, z)];
    const soil = under && (under.key === 'dirt' || under.pattern === 'grass' || (block.shape === 'plant' && under.key === 'sand'));
    if (!free(y) || (door && (!free(y + 1) || !under?.solid || under.shape)) || ((block.shape === 'sapling' || block.shape === 'plant') && !soil)) {
      blocked++;
      continue;
    }
    if (people.some((q) => q.p && Math.abs(q.p[0] - x - 0.5) < 0.8 && Math.abs(q.p[2] - z - 0.5) < 0.8 && q.p[1] < y + (door ? 2 : 1) && q.p[1] + 1.8 > y)) {
      blocked++;
      continue;
    }
    if (pack[item] > 0) {
      pack[item]--;
      used[item] = (used[item] || 0) + 1;
    } else if (store[item] > 0) {
      if (!--store[item]) delete store[item];
      host.econDirty = true;
    } else {
      missing[item] = (missing[item] || 0) + 1;
      continue;
    }
    host.setBlock(x, y, z, block.id);
    host.markPlaced(x, y, z);
    host.afterPlace(k, item, block, pl);
    if (door) {
      host.setBlock(x, y + 1, z, BLOCK_BY_KEY[`door_top_${block.dir}`].id);
      host.markPlaced(x, y + 1, z);
    }
    if (block.gravity) host.fallChecks.push([x, y, z]);
    n++;
  }
  const t = host.teamOf(pl);
  if (t) t.placed += n;
  host.reply(pl.id, { t: 'planBuilt', n, used, missing, blocked });
}
