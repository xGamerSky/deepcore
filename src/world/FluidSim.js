/**
 * Flüssigkeits-Simulation wie in Minecraft (läuft nur beim Host, Änderungen gehen als Block-Events raus).
 *
 *  - Quellen (Level 0) bleiben, fließendes Wasser hat Level 1–7, fallendes Level 8.
 *  - Wasser fließt 7 Blöcke weit (alle 0,25 s), Lava 3 Blöcke (Schritt 2, alle 1,5 s).
 *  - Fluss nach unten hat Vorrang; seitlich nur, wenn darunter Boden ist.
 *  - Seitlich bevorzugt Richtung nächstes Loch (Suche bis 4 bzw. 2 Blöcke) – wie in Minecraft.
 *  - Zwei Wasserquellen nebeneinander über festem Boden erzeugen eine neue Quelle (unendliche Quelle).
 *  - Lava + Wasser: Lavaquelle -> Obsidian, fließende Lava -> Bruchstein.
 *  - Liegende Items werden NICHT zerstört (auch nicht von Lava).
 * Ausgelöst wird nur über Block-Updates (Abbau, Platzieren, Eimer, Sprengung) – wie in Minecraft.
 */
import { SOLID, FLUID, FLUID_LEVEL, FLUID_TYPES, fluidId, B } from './BlockRegistry.js';
import { baseProtected } from './BaseZone.js';

const TYPES = [null, FLUID_TYPES.water, FLUID_TYPES.lava];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BUDGET = 600; // Zellen pro Frame

export class FluidSim {
  /** host: HostManager (setBlock, isMachineCell, onFluidEnter) */
  constructor(host) {
    this.host = host;
    // steht im Spielstand: sonst bliebe Wasser, das beim Speichern noch floss, nach dem Laden mitten im Lauf stehen
    this.queue = host.state.flow || new Map();
    this.time = 0;
    this.slopeCache = new Map();
  }

  get world() {
    return this.host.state.world;
  }

  schedule(x, y, z, delay) {
    const k = `${x},${y},${z}`;
    const due = this.time + delay;
    const q = this.queue.get(k);
    if (!q || q.due > due) this.queue.set(k, { x, y, z, due });
  }

  /** Nach jeder Blockänderung: die Zelle und ihre Nachbarn prüfen */
  onChange(x, y, z) {
    const w = this.world;
    const cells = [[x, y, z], [x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]];
    for (const [cx, cy, cz] of cells) {
      const id = w.getBlock(cx, cy, cz);
      if (SOLID[id]) continue;
      const t = FLUID[id];
      if (t) {
        this.schedule(cx, cy, cz, TYPES[t].tick);
        continue;
      }
      // Luft: nur relevant, wenn eine Flüssigkeit daneben / darüber ist
      let tick = 0;
      for (const [dx, dy, dz] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
        const ft = FLUID[w.getBlock(cx + dx, cy + dy, cz + dz)];
        if (ft) tick = tick ? Math.min(tick, TYPES[ft].tick) : TYPES[ft].tick;
      }
      if (tick) this.schedule(cx, cy, cz, tick);
    }
  }

  update(dt) {
    this.time += dt;
    if (!this.queue.size) return;
    this.slopeCache.clear();
    let n = 0;
    const due = [];
    for (const [k, q] of this.queue) {
      if (q.due > this.time) continue;
      due.push(k);
      if (due.length >= BUDGET) break;
    }
    for (const k of due) {
      const q = this.queue.get(k);
      this.queue.delete(k);
      this.step(q.x, q.y, q.z);
      n++;
    }
    return n;
  }

  // ------------------------------------------------------------------ Regeln

  /** Kann Flüssigkeit t diese Zelle betreten / überschreiben? */
  passable(id, t) {
    if (SOLID[id]) return false;
    const f = FLUID[id];
    return !f || (f === t && FLUID_LEVEL[id] !== 0);
  }

  /** Breitet sich die Flüssigkeit in (x,y,z) seitlich aus? (nur mit Boden darunter) */
  spreadsSideways(x, y, z, t) {
    const below = this.world.getBlock(x, y - 1, z);
    if (SOLID[below]) return true;
    const f = FLUID[below];
    if (f && f !== t) return true;
    return f === t && FLUID_LEVEL[below] === 0;
  }

  /**
   * Bevorzugte Fließrichtungen einer Zelle: zum nächstgelegenen Loch (Gefälle) innerhalb
   * von 4 (Wasser) bzw. 2 (Lava) Blöcken. Ohne Loch: alle Richtungen.
   */
  slopeDirs(x, y, z, t) {
    const key = `${x},${y},${z}`;
    let res = this.slopeCache.get(key);
    if (res) return res;
    const w = this.world;
    const maxD = t === 1 ? 4 : 2;
    let best = 99;
    const dist = [99, 99, 99, 99];
    for (let i = 0; i < 4; i++) {
      // Breitensuche ab dem Nachbarn in Richtung i
      const [dx, dz] = DIRS[i];
      const sx = x + dx,
        sz = z + dz;
      if (!this.passable(w.getBlock(sx, y, sz), t)) continue;
      const seen = new Set([`${x},${z}`]);
      let frontier = [[sx, sz]];
      seen.add(`${sx},${sz}`);
      for (let d = 1; d <= maxD && frontier.length; d++) {
        let found = false;
        const next = [];
        for (const [fx, fz] of frontier) {
          if (this.passable(w.getBlock(fx, y - 1, fz), t)) {
            found = true;
            break;
          }
          for (const [ex, ez] of DIRS) {
            const nx = fx + ex,
              nz = fz + ez,
              k = `${nx},${nz}`;
            if (seen.has(k)) continue;
            seen.add(k);
            if (this.passable(w.getBlock(nx, y, nz), t)) next.push([nx, nz]);
          }
        }
        if (found) {
          dist[i] = d;
          break;
        }
        frontier = next;
      }
      best = Math.min(best, dist[i]);
    }
    res = dist.map((d) => best === 99 || d === best);
    this.slopeCache.set(key, res);
    return res;
  }

  /** Zielzustand einer Nicht-Quell-Zelle: { t, level } oder null (trocken) */
  desired(x, y, z) {
    const w = this.world;
    const above = w.getBlock(x, y + 1, z);
    const ta = FLUID[above];
    const cand = [];
    if (ta) cand.push({ t: ta, level: 8 });
    for (const t of [1, 2]) {
      if (ta === t) continue;
      let minL = 99,
        sources = 0;
      for (let i = 0; i < 4; i++) {
        const [dx, dz] = DIRS[i];
        const nx = x + dx,
          nz = z + dz;
        const nid = w.getBlock(nx, y, nz);
        if (FLUID[nid] !== t) continue;
        const nl = FLUID_LEVEL[nid];
        if (nl === 0) sources++;
        if (!this.spreadsSideways(nx, y, nz, t)) continue;
        // fließt der Nachbar überhaupt in unsere Richtung? (Richtung von n zu uns = -d)
        const back = i ^ 1; // DIRS: 0<->1, 2<->3
        if (!this.slopeDirs(nx, y, nz, t)[back]) continue;
        minL = Math.min(minL, (nl === 8 ? 0 : nl) + TYPES[t].step);
      }
      if (t === 1 && sources >= 2) {
        const below = w.getBlock(x, y - 1, z);
        if (SOLID[below] || (FLUID[below] === 1 && FLUID_LEVEL[below] === 0)) {
          cand.push({ t: 1, level: 0 });
          continue;
        }
      }
      if (minL <= 7) cand.push({ t, level: minL });
    }
    if (!cand.length) return null;
    // Wasser und Lava treffen aufeinander -> Bruchstein
    if (cand.some((c) => c.t === 1) && cand.some((c) => c.t === 2)) return { stone: B.COBBLE };
    cand.sort((a, b) => (a.level === 8 ? -1 : b.level === 8 ? 1 : a.level - b.level));
    return cand[0];
  }

  /** Lava, die Wasser berührt, erstarrt (Quelle -> Obsidian, sonst Bruchstein) */
  lavaHardens(x, y, z, isSource) {
    const w = this.world;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) {
      if (FLUID[w.getBlock(x + dx, y + dy, z + dz)] === 1) return isSource ? B.OBSIDIAN : B.COBBLE;
    }
    return 0;
  }

  step(x, y, z) {
    const w = this.world;
    if (!w.gen.inBounds(x, z) || baseProtected(x, y, z)) return;
    const id = w.getBlock(x, y, z);
    if (SOLID[id]) return;
    if (this.host.isMachineCell(x, y, z)) return;
    const cur = FLUID[id];
    // Quellen bleiben – nur Lava kann erstarren
    if (cur && FLUID_LEVEL[id] === 0) {
      if (cur === 2) {
        const hard = this.lavaHardens(x, y, z, true);
        if (hard) this.host.setBlock(x, y, z, hard, 'fluid');
      }
      return;
    }
    const want = this.desired(x, y, z);
    let newId = 0;
    if (want?.stone) newId = want.stone;
    else if (want) {
      newId = fluidId(want.t === 1 ? 'water' : 'lava', want.level);
      if (want.t === 2) newId = this.lavaHardens(x, y, z, false) || newId;
    }
    if (newId === id) return;
    if (newId && FLUID[newId] && !cur) this.host.onFluidEnter?.(x, y, z, FLUID[newId]);
    this.host.setBlock(x, y, z, newId, 'fluid');
  }
}
