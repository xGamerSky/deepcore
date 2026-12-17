/**
 * Zeitbasierte Maschinensimulation – läuft ausschließlich beim Host.
 *
 * Statt jede Maschine permanent aufwendig zu berechnen, sammelt jede Maschine
 * "Abbauarbeit" (power × Zeit). Sobald genug Arbeit für den nächsten Block
 * vorhanden ist, wird er entfernt. Dadurch lässt sich beliebig viel Zeit in einem
 * Schritt simulieren (z. B. Offline-Produktion beim Laden einer Welt).
 */
import { BLOCKS, FLUID, blockYield } from '../world/BlockRegistry.js';
import { machineStats, gridInfo, machineDemand, GRID_BOOST } from './MachineRegistry.js';
import { bonus } from '../progression/Research.js';
import { pickRecipe, RECIPE_BY_KEY } from './Smelting.js';

export class ProductionManager {
  /**
   * @param {import('../world/WorldState.js').WorldState} state
   * @param {{ setBlock:Function, addOutput:Function, machineChanged:Function }} hooks
   */
  constructor(state, hooks) {
    this.state = state;
    this.hooks = hooks;
    this._recheck = 0;
  }

  tick(dt) {
    this._recheck -= dt;
    const recheck = this._recheck <= 0;
    if (recheck) this._recheck = 2;
    // Stromnetz: ohne Strom stehen Maschinen, teilweise versorgt laufen sie anteilig langsamer
    const boost = gridInfo(this.state.machines).speed * (1 + bonus('machines'));
    const smeltBoost = 1 + bonus('smelt');
    for (const m of this.state.machines.values()) {
      // Blockierte Maschinen gelegentlich neu prüfen (z. B. nach Upgrade oder wenn ein Spieler nachgeholfen hat)
      if (m.status !== 'active' && !recheck) continue;
      if (machineStats(m).def.kind === 'generator') this.generate(m, dt);
      else if (boost > 0) this.simulate(m, dt * boost * (machineStats(m).def.kind === 'smelter' ? smeltBoost : 1));
    }
  }

  /** Generator: verbrennt Kohle (Band-Anlieferung zuerst, dann Lager); Windrad braucht nichts */
  generate(m, dt) {
    const def = machineStats(m).def;
    const prev = m.status + m.reason;
    if (def.fuelless) {
      const surface = m.baseY >= -2;
      m.status = surface ? 'active' : 'blocked';
      m.reason = surface ? '' : 'Nur an der Oberfläche';
    } else {
      m.fuel = (m.fuel || 0) - dt;
      if (m.fuel <= 0) {
        const src = m.input?.coal > 0 ? m.input : this.state.economy.storage.coal > 0 ? this.state.economy.storage : null;
        if (src) {
          src.coal--;
          if (src.coal <= 0) delete src.coal;
          m.fuel += def.burn;
          m.burned = (m.burned || 0) + 1;
          this.hooks.machineChanged(m); // neuer Brennstoff-Stand an alle (Timer bei Mitspielern)
          if (src !== m.input) this.hooks.econChanged?.();
        } else m.fuel = 0;
      }
      m.status = m.fuel > 0 ? 'active' : 'blocked';
      m.reason = m.fuel > 0 ? '' : 'Keine Kohle im Lager';
    }
    if (prev !== m.status + m.reason) this.hooks.machineChanged(m);
  }

  /** Simuliert eine Maschine über dt Sekunden. maxBlocks begrenzt die Arbeit pro Aufruf. */
  simulate(m, dt, maxBlocks = 64) {
    const st = machineStats(m);
    const def = st.def;
    if (def.kind === 'smelter') return this.smelt(m, st, dt, maxBlocks);
    const world = this.state.world;
    const prev = m.status + m.headY + m.reason;
    let mined = 0;
    m.progress = (m.progress || 0) + st.power * dt;

    while (mined < maxBlocks) {
      const target = this._nextBlock(m, def, st.tier);
      if (!target) break;
      if (target.blocked) {
        // die ganze Schicht besteht aus zu hartem Material
        const b = target.blocked;
        m.status = 'blocked';
        m.reason = b.unbreakable ? 'Unzerstörbares Gestein' : `${b.name} zu hart (Stufe ${b.tier})`;
        m.progress = 0;
        break;
      }
      const block = BLOCKS[target.id];
      m.status = 'active';
      m.reason = '';
      if (m.progress < block.hp) break;
      m.progress -= block.hp;
      this.hooks.setBlock(target.x, target.y, target.z, 0);
      const out = blockYield(block);
      this.hooks.addOutput(out, block, m);
      m.mined = (m.mined || 0) + 1;
      mined++;
    }
    if (m.status !== 'active') m.progress = 0;
    // Fortschritt nicht unbegrenzt ansparen
    m.progress = Math.min(m.progress, 1000);
    if (mined || prev !== m.status + m.headY + m.reason) this.hooks.machineChanged(m);
    return mined;
  }

  /**
   * Schmelzofen: nimmt Zutaten aus dem gemeinsamen Lager, sobald ein Durchgang beginnt,
   * und legt nach st.cycle Sekunden die Barren ins Lager.
   */
  smelt(m, st, dt, maxBars) {
    const storage = this.state.economy.storage;
    const prev = m.status + m.reason + (m.cur || '');
    let made = 0;
    m.progress = (m.progress || 0) + dt;
    while (made < maxBars) {
      if (!m.cur) {
        // Zuerst, was per Förderband angeliefert wurde, sonst aus dem gemeinsamen Lager
        let src = m.input && Object.keys(m.input).length ? m.input : storage;
        let { recipe, reason } = pickRecipe(m.recipe || 'auto', src);
        if (!recipe && src !== storage) ({ recipe, reason } = pickRecipe(m.recipe || 'auto', (src = storage)));
        if (!recipe) {
          m.status = 'blocked';
          m.reason = reason;
          m.progress = 0;
          break;
        }
        for (const [k, n] of Object.entries(recipe.in)) {
          src[k] -= n;
          if (src[k] <= 0) delete src[k];
        }
        m.cur = recipe.key;
        this.hooks.econChanged?.();
      }
      m.status = 'active';
      m.reason = '';
      if (m.progress < st.cycle) break;
      m.progress -= st.cycle;
      const r = RECIPE_BY_KEY[m.cur];
      m.cur = null;
      if (r) {
        this.hooks.addProduct({ [r.key]: r.out }, m);
        m.mined = (m.mined || 0) + r.out;
      }
      made++;
    }
    if (made || prev !== m.status + m.reason + (m.cur || '')) this.hooks.machineChanged(m);
    return made;
  }

  /**
   * Nächster abzubauender Block unter der Maschine (Schicht für Schicht).
   * Zu harte Blöcke werden umgangen; blockiert ist die Maschine erst, wenn eine
   * ganze Schicht nur aus zu hartem Material besteht.
   * @returns {{x,y,z,id}|{blocked:object}|null}
   */
  _nextBlock(m, def, tier) {
    const world = this.state.world;
    for (let guard = 0; guard < 128; guard++) {
      if (m.baseY - m.headY >= def.maxDepth) {
        m.status = 'done';
        m.reason = `Maximale Tiefe (${def.maxDepth} m) erreicht`;
        return null;
      }
      let hard = null,
        open = 0;
      // Erzbohrer: sucht im Umkreis nur Erze, alles andere bleibt stehen
      if (def.oresOnly) {
        const r = def.scan || 0;
        for (let dz = -r; dz < def.size + r; dz++)
          for (let dx = -r; dx < def.size + r; dx++) {
            const x = m.x + dx,
              z = m.z + dz;
            if (!world.gen.inBounds(x, z)) continue;
            const id = world.getBlock(x, m.headY, z);
            const b = id && BLOCKS[id];
            if (!b || b.type !== 'ore' || b.tier > tier) continue;
            return { x, y: m.headY, z, id };
          }
        m.headY--;
        continue;
      }
      for (let dz = 0; dz < def.size; dz++)
        for (let dx = 0; dx < def.size; dx++) {
          const x = m.x + dx,
            z = m.z + dz;
          const id = world.getBlock(x, m.headY, z);
          if (!id || FLUID[id]) {
            open++;
            continue;
          }
          const b = BLOCKS[id];
          if (b.unbreakable || b.tier > tier) {
            hard = hard || b;
            continue;
          }
          return { x, y: m.headY, z, id };
        }
      if (hard && !open) return { blocked: hard };
      m.headY--; // Schicht fertig (harte Reste bleiben stehen) -> eine tiefer
    }
    return null;
  }

  /** Offline-Produktion nachholen (ms seit dem letzten Speichern) */
  catchUp(ms) {
    const seconds = ms / 1000;
    let total = 0;
    if (seconds < 5) return 0;
    // Stromversorgung im Mittel über die Offline-Zeit: Windräder laufen durch,
    // Kohlegeneratoren so lange, wie die Kohle im Lager reicht (und verbrauchen sie).
    const eco = this.state.economy;
    let supply = 0,
      demand = 0;
    for (const m of this.state.machines.values()) {
      const st = machineStats(m);
      if (st.def.kind === 'generator') {
        if (st.def.fuelless) {
          if (m.baseY >= -2) supply += st.kw;
          continue;
        }
        const need = Math.ceil(seconds / st.def.burn);
        const have = Math.min(need, eco.storage.coal || 0);
        if (have > 0) {
          eco.storage.coal -= have;
          if (eco.storage.coal <= 0) delete eco.storage.coal;
          m.burned = (m.burned || 0) + have;
        }
        supply += st.kw * (have / need);
      } else demand += machineDemand(m);
    }
    supply *= 1 + bonus('grid');
    const ratio = demand ? Math.min(1, supply / demand) : 0;
    const speed = ratio * (1 + GRID_BOOST) * (1 + bonus('machines'));
    if (speed <= 0) return 0;
    for (const m of this.state.machines.values()) {
      if (machineStats(m).def.kind === 'generator') continue;
      m.status = 'active';
      // in Etappen simulieren, damit Blockaden korrekt erkannt werden
      let left = seconds;
      const step = 60;
      while (left > 0) {
        const n = this.simulate(m, Math.min(step, left) * speed, 5000);
        total += n;
        left -= step;
        if (m.status !== 'active') break;
      }
    }
    return total;
  }
}
