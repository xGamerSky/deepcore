/**
 * Zeitbasierte Maschinensimulation – läuft ausschließlich beim Host.
 *
 * Statt jede Maschine permanent aufwendig zu berechnen, sammelt jede Maschine
 * "Abbauarbeit" (power × Zeit). Sobald genug Arbeit für den nächsten Block
 * vorhanden ist, wird er entfernt. Dadurch lässt sich beliebig viel Zeit in einem
 * Schritt simulieren (z. B. Offline-Produktion beim Laden einer Welt).
 */
import { BLOCKS, FLUID, B, blockYield } from '../world/BlockRegistry.js';
import { MACHINES, machineStats, machineDemand, storeCap, storeUsed, canReach, hardReason } from './MachineRegistry.js';
import { bonus } from '../progression/Research.js';
import { pickRecipe, RECIPE_BY_KEY, recipesFor, takeFrom } from './Smelting.js';
import { powerNetworks, machinePower, kindOf, undergroundAt, batCap, wallboxKw, fuelOf } from './Power.js';
import { FluidNet, COOL_BOOST } from './FluidNet.js';
import { ProdStats } from './ProdStats.js';
import { batteryCap, batteryKw } from './MachineRegistry.js';
import { windFactor, solarFactor } from '../world/WeatherState.js';
import { addItems } from '../resources/Economy.js';
import { baseProtected } from '../world/BaseZone.js';

/** ohne eigene Arbeit und ohne Strom */
const PASSIVE = new Set(['pole', 'rocket', 'switch', 'tank']);
/** laufen allein mit Strom (Wirkung an anderer Stelle) */
const POWER_ONLY = new Set(['lamp', 'terminal', 'teleporter']);
const NO_WORK = new Set([...PASSIVE, 'generator', 'battery', 'pump']);

export class ProductionManager {
  /**
   * @param {import('../world/WorldState.js').WorldState} state
   * @param {{ setBlock:Function, addOutput:Function, addProduct:Function, outputBlocked:Function, machineChanged:Function }} hooks
   */
  constructor(state, hooks) {
    this.state = state;
    this.hooks = hooks;
    this._recheck = 0;
    /** Rohre: verteilt Wasser und Lava zwischen Pumpen, Tanks und Maschinen */
    this.pipes = new FluidNet(state, hooks);
    /** Waren pro Minute (Produktionsübersicht) */
    this.stats = new ProdStats();
  }

  /** Alte Spielstände: Band-Eingang -> Slots, Untertage-Flag nachtragen */
  migrate(m) {
    // aus dem Spiel genommene Maschine (Steinbohrer, Vermessungsturm): abbauen und erstatten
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
    // Kreissäge bis 0.10.6: schnitt auch Stein – das macht jetzt der Steinmetz, eingelegte Steine gehen ins Lager
    if (m.type === 'sawmill') {
      if (m.recipe === 'stonebrick' || m.recipe === 'stairs_stonebrick') {
        m.recipe = 'auto';
        this.hooks.machineChanged(m);
      }
      if (m.slots?.stone || m.slots?.stonebrick) {
        const back = {};
        for (const k of ['stone', 'stonebrick']) {
          if (m.slots[k] > 0) back[k] = m.slots[k];
          delete m.slots[k];
        }
        this.hooks.stonesBack?.(back);
        this.hooks.machineChanged(m);
      }
    }
    if (m.ug === undefined) {
      m.ug = undergroundAt(this.state.world, m.type, m.x, m.baseY, m.z);
      this.hooks.machineChanged(m);
    }
  }

  tick(dt, opt = {}) {
    if (!opt.offline) this.stats.tick(dt);
    this._recheck -= dt;
    const recheck = opt.offline || this._recheck <= 0;
    if (recheck && !opt.offline) this._recheck = 2;
    const maxBlocks = opt.maxBlocks || 64;
    const machines = this.state.machines;
    for (const m of machines.values()) {
      this.migrate(m);
      // ausgeschaltet: steht still, erzeugt und verbraucht keinen Strom
      if (m.off && m.status !== 'off') {
        m.status = 'off';
        m.reason = 'Ausgeschaltet';
        this.hooks.machineChanged(m);
      } else if (!m.off && m.status === 'off') {
        m.status = 'active';
        m.reason = '';
        this.hooks.machineChanged(m);
      }
    }
    // Generatoren zuerst (ihr Status bestimmt die Netzversorgung)
    for (const m of machines.values()) {
      const k = kindOf(m);
      if (m.off) continue;
      if (PASSIVE.has(k)) {
        if (m.status !== 'active') {
          m.status = 'active';
          m.reason = '';
          this.hooks.machineChanged(m);
        }
      } else if (k === 'generator' && (m.status === 'active' || recheck || MACHINES[m.type]?.fuelless)) this.generate(m, dt);
      else if (k === 'battery') {
        const prev = m.status + m.reason;
        m.status = m.ug ? 'blocked' : 'active';
        m.reason = m.ug ? 'Nur an der Oberfläche' : '';
        if (prev !== m.status + m.reason) this.hooks.machineChanged(m);
      }
    }
    const nets = powerNetworks(machines);
    // Batteriespeicher laden bzw. entladen (Anteil nach Leistung)
    for (const m of machines.values()) if (kindOf(m) === 'battery' && m.status === 'active') this.store(m, dt, nets.netOf.get(m.id));
    this.pipes.step(dt, nets, recheck, this);
    const mb = 1 + bonus('machines');
    const sb = 1 + bonus('smelt');
    for (const m of machines.values()) {
      const k = kindOf(m);
      if (NO_WORK.has(k) || m.off) continue;
      // Blockierte Maschinen gelegentlich neu prüfen (z. B. nach Upgrade oder wenn ein Spieler nachgeholfen hat)
      if (m.status !== 'active' && !recheck) continue;
      const p = machinePower(machines, m, nets);
      if (k === 'wallbox') {
        this.charge(m, dt, p);
        continue;
      }
      if (POWER_ONLY.has(k)) {
        // Lampe, Terminal, Teleporter: laufen, solange Strom da ist
        if (m.status !== 'active') {
          m.status = 'active';
          m.reason = '';
          this.hooks.machineChanged(m);
        }
        if (p.mode === 'battery' && this.battery(m)) this.drain(m, dt);
        continue;
      }
      const cool = m.cooled ? COOL_BOOST : 1;
      if (p.mode === 'battery') {
        if (!this.battery(m)) continue;
        this.simulate(m, dt * p.speed * mb * cool * (k === 'smelter' ? sb : 1), maxBlocks);
        if (m.status === 'active') this.drain(m, dt);
      } else if (p.speed > 0) this.simulate(m, dt * p.speed * mb * cool * (k === 'smelter' ? sb : 1), maxBlocks);
    }
  }

  /** Akku-Maschine: leeren Akku gegen einen geladenen aus dem Slot tauschen. false = kein Strom */
  battery(m) {
    if (m.bat > 0) return true;
    const sl = (m.slots = m.slots || {});
    if (!(sl.akku > 0)) return false;
    sl.akku--;
    if (sl.akku <= 0) delete sl.akku;
    if (Number.isFinite(m.bat)) {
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

  /** Batteriespeicher: nimmt seinen Anteil am Überschuss auf bzw. gibt seinen Anteil am Fehlbetrag ab */
  store(m, dt, net) {
    if (!net || !net.batFlow) return;
    const cap = batteryCap(m),
      kw = batteryKw(m),
      c = m.charge || 0;
    const before = Math.floor((c / cap) * 50);
    if (net.batFlow > 0 && c < cap && net.batIn) m.charge = Math.min(cap, c + net.batFlow * (kw / net.batIn) * dt);
    else if (net.batFlow < 0 && c > 0 && net.batOut) m.charge = Math.max(0, c + net.batFlow * (kw / net.batOut) * dt);
    if (Math.floor(((m.charge || 0) / cap) * 50) !== before) this.hooks.machineChanged(m);
  }

  /** Generator: verbrennt Kohle aus seinem Slot; Windrad braucht nichts */
  generate(m, dt) {
    const def = machineStats(m).def;
    const prev = m.status + m.reason;
    if (def.fuelless) {
      const surface = !m.ug;
      // Windrad braucht Wind, Solaranlage Tageslicht
      const f = def.sun ? solarFactor() : windFactor();
      m.status = surface && f > 0.01 ? 'active' : 'blocked';
      m.reason = !surface ? 'Nur an der Oberfläche' : f > 0.01 ? '' : def.sun ? 'Nacht – keine Sonne' : 'Windstille – das Windrad steht';
    } else if (def.lava) {
      const on = !m.ug && (m.flow || 0) > 0.02;
      m.status = on ? 'active' : 'blocked';
      m.reason = on ? '' : m.ug ? 'Nur an der Oberfläche' : 'Keine Lava – Pumpe am Lavasee per Rohr anschließen';
    } else {
      const sl = (m.slots = m.slots || {});
      const f = fuelOf(def);
      m.fuel = (m.fuel || 0) - dt;
      while (m.fuel <= 0 && sl[f] > 0) {
        sl[f]--;
        this.stats.add(f, 0, 1);
        if (sl[f] <= 0) delete sl[f];
        m.fuel += def.burn;
        m.burned = (m.burned || 0) + 1;
        this.hooks.machineChanged(m); // neuer Brennstoff-Stand an alle (Timer bei Mitspielern)
      }
      if (m.fuel <= 0) m.fuel = 0;
      m.status = m.fuel > 0 ? 'active' : 'blocked';
      m.reason = m.fuel > 0 ? '' : f === 'coal' ? 'Kohle-Slot leer – Kohle einfüllen' : 'Uran-Slot leer – Uran einfüllen';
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
    let mined = 0,
      need = 0; // HP des Blocks, an dem gerade gearbeitet wird
    m.progress = (m.progress || 0) + st.power * dt;

    while (mined < maxBlocks) {
      const target = this._nextBlock(m, def, st.tier);
      if (!target) break;
      if (target.blocked) {
        // die ganze Schicht besteht aus zu hartem Material
        const b = target.blocked;
        m.status = 'blocked';
        m.reason = b.unbreakable
          ? 'Unzerstörbares Gestein'
          : hardReason(m, def, b, target.tier);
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
      const hp = world.gen.hpAt(target.x, target.y, target.z, target.id);
      need = hp;
      if (m.progress < hp) break;
      m.progress -= hp;
      this.hooks.setBlock(target.x, target.y, target.z, 0);
      const out = blockYield(block);
      this.hooks.addOutput(out, block, m);
      for (const [k, n] of Object.entries(out)) this.stats.add(k, n);
      m.mined = (m.mined || 0) + 1;
      mined++;
    }
    if (m.status !== 'active') m.progress = 0;
    // Fortschritt nicht unbegrenzt ansparen
    m.progress = Math.min(m.progress, Math.max(1000, need));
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
        const { recipe, reason } = pickRecipe(m.recipe || 'auto', sl, recipesFor(m.type));
        // Speicher voll: weiter geht es nur, wenn das Erzeugnis auf ein freies Band kann
        if (storeUsed(m) >= storeCap(m) && this.hooks.outputBlocked?.(m, recipe?.key) !== null) {
          m.status = 'blocked';
          m.reason = `Speicher voll (${storeCap(m)} Stück) – entnehmen, per Band ableiten oder Speicher ausbauen`;
          m.progress = 0;
          break;
        }
        if (!recipe) {
          m.status = 'blocked';
          m.reason = reason;
          m.progress = 0;
          break;
        }
        for (const [k, n] of Object.entries(recipe.in)) {
          this.stats.add(k, 0, n);
          takeFrom(sl, k, n);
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
        this.stats.add(r.key, r.out);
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
      let hard = null,
        hardTier = 0;
      // Erzbohrer: sucht im Umkreis nur Erze, alles andere bleibt stehen
      if (def.oresOnly) {
        const r = def.scan || 0;
        for (let dz = -r; dz < def.size + r; dz++)
          for (let dx = -r; dx < def.size + r; dx++) {
            const x = m.x + dx,
              z = m.z + dz;
            if (!world.gen.inBounds(x, z) || baseProtected(x, m.headY, z)) continue;
            const id = world.getBlock(x, m.headY, z);
            const b = id && BLOCKS[id];
            if (!b || b.type !== 'ore') continue;
            const h = world.gen.hardnessAt(x, m.headY, z, id);
            if (h > tier) {
              // zu hart: warten, wenn ein Upgrade hilft – sonst (über der Höchststufe) stehen lassen
              if (canReach(def, h) && h > hardTier) (hard = b), (hardTier = h);
              continue;
            }
            return { x, y: m.headY, z, id };
          }
        if (hard) return { blocked: hard, tier: hardTier };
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
          const h = b.unbreakable ? 99 : world.gen.hardnessAt(x, m.headY, z, id);
          if (h > tier) {
            if (h > hardTier) (hard = b), (hardTier = h);
            continue;
          }
          return { x, y: m.headY, z, id };
        }
      if (hard) return { blocked: hard, tier: hardTier };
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
