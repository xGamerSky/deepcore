/**
 * Zeitbasierte Maschinensimulation – läuft ausschließlich beim Host.
 *
 * Statt jede Maschine permanent aufwendig zu berechnen, sammelt jede Maschine
 * "Abbauarbeit" (power × Zeit). Sobald genug Arbeit für den nächsten Block
 * vorhanden ist, wird er entfernt. Dadurch lässt sich beliebig viel Zeit in einem
 * Schritt simulieren (z. B. Offline-Produktion beim Laden einer Welt).
 */
import { BLOCKS, FLUID, B, blockYield } from '../world/BlockRegistry.js';
import { MACHINES, machineStats, machineDemand, storeCap, storeUsed } from './MachineRegistry.js';
import { bonus } from '../progression/Research.js';
import { pickRecipe, RECIPE_BY_KEY } from './Smelting.js';
import { powerNetworks, machinePower, kindOf, undergroundAt, batCap, wallboxKw } from './Power.js';
import { addItems } from '../resources/Economy.js';
import { baseProtected } from '../world/BaseZone.js';
import { ownsLand, surveyTargets, landCost, claimSide, POLES, POLE_TIME, SECTOR } from '../world/Land.js';

export class ProductionManager {
  /**
   * @param {import('../world/WorldState.js').WorldState} state
   * @param {{ setBlock:Function, addOutput:Function, addProduct:Function, outputBlocked:Function, machineChanged:Function }} hooks
   */
  constructor(state, hooks) {
    this.state = state;
    this.hooks = hooks;
    this._recheck = 0;
  }

  /** Alte Spielstände: Band-Eingang -> Slots, Untertage-Flag nachtragen */
  migrate(m) {
    // aus dem Spiel genommene Maschine (Steinbohrer): abbauen und erstatten
    if (MACHINES[m.type]?.retired) return this.hooks.retireMachine?.(m);
    // Erzbohrer bis 0.6.15: übersprang zu harte Erze und meldete „fertig“ – Schacht noch einmal absuchen
    if (MACHINES[m.type]?.oresOnly && m.status === 'done' && !m.rescanned) {
      m.rescanned = 1;
      m.headY = m.baseY;
      m.status = 'active';
      m.reason = '';
      this.hooks.machineChanged(m);
    }
    if (m.input) {
      m.slots = m.slots || {};
      addItems(m.slots, m.input);
      delete m.input;
      this.hooks.machineChanged(m);
    }
    if (m.ug === undefined) {
      m.ug = undergroundAt(this.state.world, m.type, m.x, m.baseY, m.z);
      this.hooks.machineChanged(m);
    }
  }

  tick(dt, opt = {}) {
    this._recheck -= dt;
    const recheck = opt.offline || this._recheck <= 0;
    if (recheck && !opt.offline) this._recheck = 2;
    const maxBlocks = opt.maxBlocks || 64;
    const machines = this.state.machines;
    for (const m of machines.values()) this.migrate(m);
    // Generatoren zuerst (ihr Status bestimmt die Netzversorgung)
    for (const m of machines.values()) {
      const k = kindOf(m);
      if (k === 'pole') {
        if (m.status !== 'active') {
          m.status = 'active';
          m.reason = '';
          this.hooks.machineChanged(m);
        }
      } else if (k === 'generator' && (m.status === 'active' || recheck)) this.generate(m, dt);
    }
    const nets = powerNetworks(machines);
    const mb = 1 + bonus('machines');
    const sb = 1 + bonus('smelt');
    for (const m of machines.values()) {
      const k = kindOf(m);
      if (k === 'pole' || k === 'generator') continue;
      // Blockierte Maschinen gelegentlich neu prüfen (z. B. nach Upgrade oder wenn ein Spieler nachgeholfen hat)
      if (m.status !== 'active' && !recheck) continue;
      const p = machinePower(machines, m, nets);
      if (k === 'wallbox') {
        this.charge(m, dt, p);
        continue;
      }
      if (k === 'survey') {
        this.survey(m, dt, p);
        continue;
      }
      if (p.mode === 'battery') {
        if (!this.battery(m)) continue;
        this.simulate(m, dt * p.speed * mb * (k === 'smelter' ? sb : 1), maxBlocks);
        if (m.status === 'active') this.drain(m, dt);
      } else if (p.speed > 0) this.simulate(m, dt * p.speed * mb * (k === 'smelter' ? sb : 1), maxBlocks);
    }
  }

  /** Akku-Maschine: leeren Akku gegen einen geladenen aus dem Slot tauschen. false = kein Strom */
  battery(m) {
    if (m.bat > 0) return true;
    const sl = (m.slots = m.slots || {});
    if (!(sl.akku > 0)) return false;
    sl.akku--;
    if (sl.akku <= 0) delete sl.akku;
    if (m.bat !== undefined) {
      m.out = m.out || {};
      m.out.akku_leer = (m.out.akku_leer || 0) + 1; // der alte, leere Akku
    }
    m.bat = batCap();
    this.hooks.machineChanged(m);
    return true;
  }

  /** Akku entladen (kW × s) */
  drain(m, dt) {
    const before = Math.ceil((m.bat / batCap()) * 50);
    m.bat = Math.max(0, m.bat - machineDemand(m) * dt);
    if (m.bat <= 0) {
      m.bat = 0;
      this.battery(m);
    }
    if (Math.ceil((m.bat / batCap()) * 50) !== before) this.hooks.machineChanged(m);
  }

  /** Wallbox: lädt leere Akkus aus dem Netz */
  charge(m, dt, p) {
    const sl = (m.slots = m.slots || {});
    const out = (m.out = m.out || {});
    const prev = m.status + m.reason;
    if (!(sl.akku_leer > 0)) {
      m.status = 'blocked';
      m.reason = 'Keine leeren Akkus eingelegt';
    } else if ((out.akku || 0) >= 20) {
      m.status = 'blocked';
      m.reason = 'Ausgabe voll – geladene Akkus entnehmen';
    } else {
      m.status = 'active';
      m.reason = '';
      if (p.speed > 0) {
        const step = Math.floor(((m.charge || 0) / batCap()) * 20);
        m.charge = (m.charge || 0) + wallboxKw(m) * p.ratio * dt * (1 + bonus('grid'));
        while (m.charge >= batCap() && sl.akku_leer > 0 && (out.akku || 0) < 20) {
          m.charge -= batCap();
          sl.akku_leer--;
          if (sl.akku_leer <= 0) delete sl.akku_leer;
          out.akku = (out.akku || 0) + 1;
          m.mined = (m.mined || 0) + 1;
          this.hooks.machineChanged(m);
        }
        if (!(sl.akku_leer > 0)) m.charge = 0;
        if (Math.floor((m.charge / batCap()) * 20) !== step) this.hooks.machineChanged(m);
      }
    }
    if (prev !== m.status + m.reason) this.hooks.machineChanged(m);
  }

  /**
   * Vermessungsturm (Grenzturm wie in Die Siedler): bezahlt den nächsten fremden Sektor am Rand
   * eures Landes und schiebt dann die Grenzpfähle einzeln Block für Block hinein – alle POLE_TIME
   * Sekunden (mit Strom) rückt der Pfahl vor, der am weitesten zurückliegt. Was hinter der
   * Pfahl-Linie liegt, gehört euch sofort; stehen alle Pfähle am Ende, gehört der ganze Sektor euch.
   */
  survey(m, dt, p) {
    const st = this.state;
    if (!st.claims) st.claims = new Map();
    const prev = m.status + m.reason + (m.target || '');
    const targets = surveyTargets(st, m);
    // Ziel nicht mehr erreichbar (z. B. inzwischen erschlossen) -> loslassen; Bezahltes bleibt beim Teilstück
    if (m.target && !targets.some((t) => t.k === m.target)) {
      if (m.paid && !st.claims.has(m.target) && !st.land.has(m.target)) {
        st.economy.credits += m.paid;
        this.hooks.econChanged?.();
      }
      m.target = null;
      m.paid = 0;
      m.progress = 0;
    }
    if (!m.target) {
      m.progress = 0;
      const next = targets[0];
      if (!next) {
        m.status = 'done';
        m.reason = st.land ? 'Kein neues Land in Reichweite – Turm näher an die Grundstücksgrenze stellen oder per Upgrade die Reichweite erhöhen' : 'Das ganze Grundstück gehört euch';
      } else if (p.speed <= 0) {
        m.status = 'blocked';
        m.reason = p.reason;
      } else if (st.claims.has(next.k)) {
        // angefangene Vermessung übernehmen (schon bezahlt)
        m.target = next.k;
        m.paid = 0;
        st.claims.get(next.k).by = m.id;
      } else {
        const cost = landCost(st.land.size);
        if ((st.economy.credits || 0) < cost) {
          m.status = 'blocked';
          m.reason = `Zu wenig Credits für den nächsten Sektor (${cost.toLocaleString('de-DE')} ¢)`;
        } else {
          st.economy.credits -= cost;
          this.hooks.econChanged?.();
          m.target = next.k;
          m.paid = cost;
          const side = claimSide(st.land, next.sx, next.sz, m.x + 0.5, m.z + 0.5) || 'w';
          st.claims.set(next.k, { side, reach: new Array(POLES).fill(0), by: m.id });
          this.hooks.claimsChanged?.();
        }
      }
    }
    if (m.target) {
      const c = st.claims.get(m.target);
      if (!c) {
        // Altstand (vor 0.6.5 bezahlt, noch ohne Pfähle): Vermessung neu anlegen
        const [sx, sz] = m.target.split(',').map(Number);
        st.claims.set(m.target, { side: claimSide(st.land, sx, sz, m.x + 0.5, m.z + 0.5) || 'w', reach: new Array(POLES).fill(0), by: m.id });
        this.hooks.claimsChanged?.();
      } else c.by = m.id;
      if (p.speed <= 0) {
        m.status = 'blocked';
        m.reason = p.reason;
      } else {
        m.status = 'active';
        m.reason = '';
        m.progress = (m.progress || 0) + dt * p.speed * (1 + bonus('machines'));
        while (m.progress >= POLE_TIME && m.target) {
          m.progress -= POLE_TIME;
          this.advancePole(m);
        }
      }
    }
    if (prev !== m.status + m.reason + (m.target || '')) this.hooks.machineChanged(m);
  }

  /** Den am weitesten zurückliegenden Grenzpfahl einen Block vorrücken (reihum, wie eine Welle) */
  advancePole(m) {
    const st = this.state;
    const c = st.claims.get(m.target);
    let best = -1;
    for (let n = 1; n <= POLES; n++) {
      const i = ((m.pole ?? -1) + n) % POLES;
      if (c.reach[i] >= SECTOR) continue;
      if (best < 0 || c.reach[i] < c.reach[best]) best = i;
    }
    if (best >= 0) {
      c.reach[best]++;
      m.pole = best;
    }
    this.hooks.claimsChanged?.();
    if (c.reach.every((r) => r >= SECTOR)) {
      const k = m.target;
      st.claims.delete(k);
      st.land.add(k);
      m.mined = (m.mined || 0) + 1;
      m.target = null;
      m.paid = 0;
      m.progress = 0;
      this.hooks.landClaimed?.(m, k);
      this.hooks.machineChanged(m);
    }
  }

  /** Generator: verbrennt Kohle aus seinem Slot; Windrad braucht nichts */
  generate(m, dt) {
    const def = machineStats(m).def;
    const prev = m.status + m.reason;
    if (def.fuelless) {
      const surface = !m.ug;
      m.status = surface ? 'active' : 'blocked';
      m.reason = surface ? '' : 'Nur an der Oberfläche';
    } else {
      const sl = (m.slots = m.slots || {});
      m.fuel = (m.fuel || 0) - dt;
      while (m.fuel <= 0 && sl.coal > 0) {
        sl.coal--;
        if (sl.coal <= 0) delete sl.coal;
        m.fuel += def.burn;
        m.burned = (m.burned || 0) + 1;
        this.hooks.machineChanged(m); // neuer Brennstoff-Stand an alle (Timer bei Mitspielern)
      }
      if (m.fuel <= 0) m.fuel = 0;
      m.status = m.fuel > 0 ? 'active' : 'blocked';
      m.reason = m.fuel > 0 ? '' : 'Kohle-Slot leer – Kohle einfüllen';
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
        m.reason = b.unbreakable ? 'Unzerstörbares Gestein' : b.tier > def.maxTier ? `${b.name} zu hart (Stufe ${b.tier}) – für diese Maschine zu hart` : `${b.name} zu hart (Stufe ${b.tier}) – Upgrade auf Stufe ${(b.tier - def.tier) * 2} nötig`;
        m.progress = 0;
        break;
      }
      const block = BLOCKS[target.id];
      // Ausbeute muss irgendwohin: wegführendes Band oder eigener Speicher
      const why = this.hooks.outputBlocked?.(m);
      if (why) {
        m.status = 'blocked';
        m.reason = why;
        m.progress = 0;
        break;
      }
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
   * Schmelzofen: nimmt die Zutaten aus seinen Slots, sobald ein Durchgang beginnt,
   * und gibt nach st.cycle Sekunden die Barren aus (Band oder eigener Speicher).
   */
  smelt(m, st, dt, maxBars) {
    const sl = (m.slots = m.slots || {});
    const out = (m.out = m.out || {});
    const prev = m.status + m.reason + (m.cur || '');
    let made = 0;
    m.progress = (m.progress || 0) + dt;
    while (made < maxBars) {
      if (!m.cur) {
        if (storeUsed(m) >= storeCap(m)) {
          m.status = 'blocked';
          m.reason = `Speicher voll (${storeCap(m)} Barren) – entnehmen, per Band ableiten oder Speicher ausbauen`;
          m.progress = 0;
          break;
        }
        const { recipe, reason } = pickRecipe(m.recipe || 'auto', sl);
        if (!recipe) {
          m.status = 'blocked';
          m.reason = reason;
          m.progress = 0;
          break;
        }
        for (const [k, n] of Object.entries(recipe.in)) {
          sl[k] -= n;
          if (sl[k] <= 0) delete sl[k];
        }
        m.cur = recipe.key;
      }
      m.status = 'active';
      m.reason = '';
      if (m.progress < st.cycle) break;
      m.progress -= st.cycle;
      const r = RECIPE_BY_KEY[m.cur];
      m.cur = null;
      if (r) {
        const items = { [r.key]: r.out };
        if (!this.hooks.addProduct(items, m)) addItems(out, items);
        m.mined = (m.mined || 0) + r.out;
      }
      made++;
    }
    if (made || prev !== m.status + m.reason + (m.cur || '')) this.hooks.machineChanged(m);
    return made;
  }

  /**
   * Nächster abzubauender Block unter der Maschine (Schicht für Schicht).
   * Eine Schicht wird komplett abgebaut, bevor es tiefer geht – nichts bleibt stehen,
   * alles landet in der Kiste. Liegt ein zu harter Block in der Schicht, wartet die
   * Maschine auf ein Upgrade (Erzbohrer ausgenommen: der holt nur Erze).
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
      let hard = null;
      // Erzbohrer: sucht im Umkreis nur Erze, alles andere bleibt stehen
      if (def.oresOnly) {
        const r = def.scan || 0;
        for (let dz = -r; dz < def.size + r; dz++)
          for (let dx = -r; dx < def.size + r; dx++) {
            const x = m.x + dx,
              z = m.z + dz;
            if (!world.gen.inBounds(x, z) || !ownsLand(this.state, x, z) || baseProtected(x, m.headY, z)) continue;
            const id = world.getBlock(x, m.headY, z);
            const b = id && BLOCKS[id];
            if (!b || b.type !== 'ore') continue;
            if (b.tier > tier) {
              // zu hart: warten, wenn ein Upgrade hilft – sonst (über der Höchststufe) stehen lassen
              if (b.tier <= def.maxTier) hard = hard || b;
              continue;
            }
            return { x, y: m.headY, z, id };
          }
        if (hard) return { blocked: hard };
        m.headY--;
        continue;
      }
      // Schacht verrohren: Wasser/Lava an der Schachtwand dieser Schicht wird zu Bruchstein
      if (m.sealedY !== m.headY) {
        this._sealRing(m, def, m.headY);
        m.sealedY = m.headY;
      }
      // Flüssigkeit im Schacht (z. B. aus einem See zugelaufen): ganzen Schacht verrohren und abpumpen,
      // bevor weitergebohrt wird – sonst entsteht aus Wasser + Lava endlos Bruchstein
      let wet = false;
      for (let dz = 0; dz < def.size && !wet; dz++) for (let dx = 0; dx < def.size && !wet; dx++) wet = !!FLUID[world.getBlock(m.x + dx, m.headY, m.z + dz)];
      if (wet) this._pumpShaft(m, def);
      for (let dz = 0; dz < def.size; dz++)
        for (let dx = 0; dx < def.size; dx++) {
          const x = m.x + dx,
            z = m.z + dz;
          const id = world.getBlock(x, m.headY, z);
          if (!id || FLUID[id]) continue;
          const b = BLOCKS[id];
          if (b.unbreakable || b.tier > tier) {
            hard = hard || b;
            continue;
          }
          return { x, y: m.headY, z, id };
        }
      if (hard) return { blocked: hard };
      m.headY--; // Schicht fertig -> eine tiefer
    }
    return null;
  }

  /** Wasser/Lava rund um den Schacht (eine Schicht) zu Bruchstein machen – die „Verrohrung“ */
  _sealRing(m, def, y) {
    const world = this.state.world;
    const s = def.size;
    for (let i = -1; i <= s; i++)
      for (const [x, z] of [
        [m.x + i, m.z - 1],
        [m.x + i, m.z + s],
        [m.x - 1, m.z + i],
        [m.x + s, m.z + i],
      ])
        if (FLUID[world.getBlock(x, y, z)]) this.hooks.setBlock(x, y, z, B.COBBLE);
  }

  /** Ganzen Schacht (Kopf bis Maschine) verrohren und Flüssigkeit darin entfernen */
  _pumpShaft(m, def) {
    const world = this.state.world;
    for (let y = m.headY; y <= m.baseY; y++) {
      this._sealRing(m, def, y);
      for (let dz = 0; dz < def.size; dz++)
        for (let dx = 0; dx < def.size; dx++) if (FLUID[world.getBlock(m.x + dx, y, m.z + dz)]) this.hooks.setBlock(m.x + dx, y, m.z + dz, 0);
    }
    m.sealedY = m.headY;
  }

  /** Offline-Produktion nachholen (ms seit dem letzten Speichern): in Etappen simulieren */
  catchUp(ms) {
    const seconds = ms / 1000;
    if (seconds < 5) return 0;
    const minedOf = () => {
      let n = 0;
      for (const m of this.state.machines.values()) if (kindOf(m) === 'miner') n += m.mined || 0;
      return n;
    };
    const before = minedOf();
    const step = Math.max(30, seconds / 480);
    for (let t = 0; t < seconds; t += step) this.tick(Math.min(step, seconds - t), { offline: true, maxBlocks: 5000 });
    return minedOf() - before;
  }
}
