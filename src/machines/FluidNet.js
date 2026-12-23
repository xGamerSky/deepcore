/**
 * Rohrnetze: verteilen Wasser und Lava zwischen Pumpen, Tanks und Verbrauchern (nur beim Host).
 *
 * Gerechnet wird in Litern pro Zeitschritt statt mit einzelnen Tropfen im Rohr – dadurch stimmt
 * es auch bei großen Schritten (Offline-Produktion). Jedes zusammenhängende Netz führt eine Flüssigkeit.
 *
 * Felder an der Maschine: fluid ('water'|'lava'), vol (Tankinhalt in l), flow (Versorgung 0–1), cooled (1 = gekühlt)
 */
import { BLOCKS, FLUID, FLUID_LEVEL } from '../world/BlockRegistry.js';
import { SIDES } from '../world/BuildParts.js';
import { keyToChunk, CS } from '../world/Chunk.js';
import { MACHINES, tankCap } from './MachineRegistry.js';
import { machinePower } from './Power.js';

/** Fördermenge einer Pumpe (l/s) auf Stufe 0 */
export const PUMP_LPS = { water: 40, lava: 12 };
/** So schnell läuft eine Lavapumpe ohne Strom, wenn ihr Kraftwerk am selben Kabel hängt (es wirft sie selbst an) */
const SELF_START = 0.35;
/** Wasserkühlung: Verbrauch (l/s) und Tempo */
export const COOL_LPS = 3;
export const COOL_BOOST = 1.25;
export const FLUID_NAMES = { water: 'Wasser', lava: 'Lava' };

const kind = (m) => MACHINES[m.type]?.kind;
/** kann per Rohr mit Wasser gekühlt werden (Abbau- und Verarbeitungsmaschinen) */
export const coolable = (type) => {
  const d = MACHINES[type];
  return !!d?.demand && (!d.kind || d.kind === 'smelter');
};
export const takesFluid = (type) => {
  const d = MACHINES[type];
  return !!d && (d.kind === 'pump' || d.kind === 'tank' || !!d.lava || coolable(type));
};
export const pumpRate = (m) => (PUMP_LPS[m.fluid] || PUMP_LPS.water) * Math.pow(1.4, m.level || 0);

/** Maschine mit Rohranschluss an dieser Stelle (untere zwei Blöcke der Seitenwände) */
export function fluidMachineAt(machines, x, y, z) {
  for (const m of machines.values()) {
    const s = MACHINES[m.type]?.size;
    if (s && x >= m.x && x < m.x + s && z >= m.z && z < m.z + s && y > m.baseY && y <= m.baseY + 2 && takesFluid(m.type)) return m;
  }
  return null;
}

/** Ruhige Quelle in Reichweite der Pumpe: 'water' | 'lava' | null */
export function pumpSource(world, m) {
  let best = null,
    bd = 99;
  for (let dy = 1; dy >= -5; dy--)
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const id = world.getBlock(m.x + dx, m.baseY + dy, m.z + dz);
        if (!FLUID[id] || FLUID_LEVEL[id] !== 0) continue;
        const d = Math.hypot(dx, dy, dz);
        if (d < bd) (bd = d), (best = FLUID[id] === 2 ? 'lava' : 'water');
      }
  return best;
}

export class FluidNet {
  constructor(state, hooks) {
    this.state = state;
    this.hooks = hooks;
    /** alle Rohrblöcke "x,y,z" (aus den Weltänderungen, damit kein Gelände erzeugt werden muss) */
    this.cells = new Set();
    this.rev = 1;
    this.last = new Map();
    for (const [ck, mods] of state.world.mods) {
      const [cx, cy, cz] = keyToChunk(ck);
      for (const [i, id] of mods) if (BLOCKS[id]?.join === 'pipe') this.cells.add(`${cx * CS + (i % CS)},${cy * CS + Math.floor(i / (CS * CS))},${cz * CS + (Math.floor(i / CS) % CS)}`);
    }
  }

  onBlock(x, y, z, id) {
    const k = `${x},${y},${z}`;
    if (BLOCKS[id]?.join === 'pipe') this.cells.add(k);
    else if (!this.cells.delete(k)) return;
    this.rev++;
  }

  /** zusammenhängende Rohrnetze mit ihren Maschinen */
  nets() {
    let sig = this.rev + '|';
    for (const m of this.state.machines.values()) if (takesFluid(m.type)) sig += `${m.id}:${m.x}:${m.baseY}:${m.z}|`;
    if (sig === this.sig) return this.comps;
    this.sig = sig;
    const seen = new Set();
    this.comps = [];
    for (const start of this.cells) {
      if (seen.has(start)) continue;
      const ids = new Set(),
        stack = [start];
      let n = 0;
      seen.add(start);
      while (stack.length) {
        const [x, y, z] = stack.pop().split(',').map(Number);
        n++;
        for (const [dx, dy, dz] of SIDES) {
          const k = `${x + dx},${y + dy},${z + dz}`;
          if (this.cells.has(k)) {
            if (!seen.has(k)) {
              seen.add(k);
              stack.push(k);
            }
          } else if (!dy) {
            const m = fluidMachineAt(this.state.machines, x + dx, y, z + dz);
            if (m) ids.add(m.id);
          }
        }
      }
      if (ids.size) this.comps.push({ ids: [...ids], pipes: n });
    }
    return this.comps;
  }

  /** prod: ProductionManager (Akku-Pumpen unter Tage) */
  step(dt, powerNets, recheck, prod) {
    const machines = this.state.machines;
    const comps = this.nets();
    const avail = new Map(), // Pumpe -> Liter in diesem Schritt
      want = new Map(), // Verbraucher -> offene Liter
      asked = new Map(),
      drawn = new Map(), // Pumpe -> abgenommene Liter
      mixed = new Set(),
      linked = new Set();
    for (const c of comps) for (const id of c.ids) linked.add(id);
    // Lavapumpen, die ein Kraftwerk im selben Rohr- und Stromnetz anwerfen kann
    const starts = new Set();
    for (const c of comps) {
      const nets = new Set(c.ids.map((id) => machines.get(id)).filter((m) => m && MACHINES[m.type].lava && !m.off).map((m) => powerNets.netOf.get(m.id)));
      if (nets.size) for (const id of c.ids) if (nets.has(powerNets.netOf.get(id))) starts.add(id);
    }
    const touched = [];
    for (const m of machines.values()) {
      const def = MACHINES[m.type];
      if (!def || !takesFluid(m.type)) continue;
      touched.push(m);
      if (def.kind === 'pump') {
        if (recheck || m.fluid === undefined) m.fluid = pumpSource(this.state.world, m);
        if (m.off || !m.fluid) continue;
        const p = machinePower(machines, m, powerNets);
        if (p.mode === 'battery' && !prod.battery(m)) continue;
        const speed = p.mode === 'battery' ? 1 : Math.max(m.fluid === 'lava' && !m.ug && starts.has(m.id) ? SELF_START : 0, Math.min(1, p.ratio || 0));
        if (speed > 0) avail.set(m.id, pumpRate(m) * speed * dt);
      } else if (def.lava) {
        if (!m.off) want.set(m.id, ['lava', def.lava * dt]);
      } else if (def.kind !== 'tank' && linked.has(m.id) && m.status === 'active' && !m.off) want.set(m.id, ['water', COOL_LPS * dt]);
    }
    for (const [id, [, l]] of want) asked.set(id, l);
    for (const c of comps) {
      const list = c.ids.map((id) => machines.get(id)).filter(Boolean);
      const pumps = list.filter((m) => kind(m) === 'pump' && m.fluid);
      const tanks = list.filter((m) => kind(m) === 'tank' && !m.off);
      const fluids = new Set([...pumps.map((m) => m.fluid), ...tanks.filter((m) => m.vol > 0).map((m) => m.fluid)]);
      if (fluids.size > 1) {
        for (const m of pumps) mixed.add(m.id);
        continue;
      }
      const f = [...fluids][0];
      if (!f) continue;
      const src = pumps.filter((m) => avail.get(m.id) > 0);
      const full = tanks.filter((m) => m.vol > 0);
      const pumped = src.reduce((s, m) => s + avail.get(m.id), 0),
        stored = full.reduce((s, m) => s + m.vol, 0);
      const users = list.filter((m) => want.get(m.id)?.[0] === f && want.get(m.id)[1] > 0);
      const need = users.reduce((s, m) => s + want.get(m.id)[1], 0);
      const give = Math.min(need, pumped + stored);
      if (need > 0) for (const m of users) want.get(m.id)[1] *= 1 - give / need;
      const fromTank = Math.max(0, give - pumped);
      if (fromTank > 0) for (const m of full) m.vol = Math.max(0, m.vol - (fromTank * m.vol) / stored);
      // Überschuss der Pumpen in die Tanks
      let rest = Math.max(0, pumped - give);
      for (const m of tanks) {
        if (rest <= 0) break;
        const t = Math.min(rest, tankCap(m) - (m.vol || 0));
        if (t <= 0) continue;
        m.vol = (m.vol || 0) + t;
        m.fluid = f;
        rest -= t;
      }
      const used = pumped - rest;
      if (pumped > 0)
        for (const m of src) {
          const part = (used * avail.get(m.id)) / pumped;
          drawn.set(m.id, (drawn.get(m.id) || 0) + part);
          avail.set(m.id, avail.get(m.id) - part);
        }
    }
    for (const m of touched) {
      const def = MACHINES[m.type];
      if (def.kind === 'pump') {
        if (!m.off) {
          const l = drawn.get(m.id) || 0;
          const why = !m.fluid ? 'Kein Wasser und keine Lava in Reichweite – näher an einen See stellen' : !linked.has(m.id) ? 'Kein Rohr angeschlossen' : mixed.has(m.id) ? 'Wasser und Lava im selben Rohrnetz – Rohre trennen' : '';
          // ohne Strom bleibt die Pumpe „aktiv“, die Anzeige nennt dann den Stromgrund
          const dry = !why && !l && avail.has(m.id);
          m.status = why || dry ? 'blocked' : 'active';
          m.reason = why || (dry ? 'Kein Abnehmer – Tank voll oder niemand braucht etwas' : '');
          m.flow = l > 0 ? Math.round((l / (pumpRate(m) * dt)) * 100) / 100 : 0;
          if (l > 0) {
            m.mined = (m.mined || 0) + l;
            if (m.ug) prod.drain(m, dt);
          }
        }
      } else if (def.kind === 'tank') {
        if (m.vol < 0.5) {
          m.vol = 0;
          m.fluid = null;
        }
      } else {
        const a = asked.get(m.id) || 0;
        const got = a ? 1 - want.get(m.id)[1] / a : 0;
        if (def.lava) m.flow = Math.round(got * 100) / 100;
        else if (got > 0.5) m.cooled = 1;
        else delete m.cooled;
      }
      const fp = `${m.status}|${m.reason}|${m.fluid}|${def.kind === 'tank' ? Math.round((m.vol / tankCap(m)) * 100) : 0}|${m.flow || 0}|${m.cooled || 0}`;
      if (this.last.get(m.id) !== fp) {
        this.last.set(m.id, fp);
        this.hooks.machineChanged(m);
      }
    }
  }
}
