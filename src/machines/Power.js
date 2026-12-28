/**
 * Strom & Slots.
 *
 * Oberirdisch: Maschinen hängen an Stromnetzen. Generatoren, Strommasten, Wallboxen und
 * Verbraucher verbinden sich automatisch per Kabel, wenn sie nah genug beieinander stehen
 * (Mast ↔ Mast 20 m, Mast ↔ Maschine 12 m, Maschine ↔ Maschine 10 m). Jedes zusammenhängende
 * Netz hat seine eigene Versorgung.
 *
 * Unter Tage gibt es keine Kabel: Dort laufen Maschinen mit Akkus, die man an der Wallbox lädt.
 *
 * Slots (wie in Satisfactory): Maschinen ziehen nichts mehr aus dem gemeinsamen Lager.
 *   m.slots – Eingang (Kohle, Erze, leere/geladene Akkus), befüllt von Spielern oder Förderbändern
 *   m.out   – Ausgang (Barren, geladene/leere Akkus), entnehmen Spieler oder ein wegführendes Band
 * Abbaumaschinen legen ihre Ausbeute in Kisten direkt neben der Maschine (oder auf ein Band).
 */
import { MACHINES, machineDemand, GRID_BOOST, batteryCap, batteryKw } from './MachineRegistry.js';
import { ingredientsFor } from './Smelting.js';
import { bonus } from '../progression/Research.js';
import { windFactor, solarFactor } from '../world/WeatherState.js';

/** Akku-Kapazität in kJ (= kW × s) – Forschung erhöht sie (batCap) */
export const BAT_CAP = 6000;
export const batCap = () => BAT_CAP * (1 + bonus('battery'));
/** Wallbox-Ladeleistung (kW) auf Stufe 0 */
export const WALLBOX_KW = 12;
/** Kisten fassen so viele Items (Maschinen-Ausgabe hört dann auf) */
export const CHEST_CAP = 1000;
/** Kabel-Reichweiten (m) */
export const REACH = { pole: 20, poleOther: 12, direct: 10 };


export const kindOf = (m) => MACHINES[m.type]?.kind || 'miner';
/** verbraucht Strom (Abbaumaschinen, Schmelzofen, Wallbox) */
export const isConsumer = (m) => !!MACHINES[m.type]?.demand;
/** nur an der Oberfläche erlaubt */
export const surfaceOnly = (type) => ['generator', 'pole', 'wallbox', 'battery'].includes(MACHINES[type]?.kind);

/**
 * Liegt eine Maschine unter Tage? Ja, wenn über ihr Gestein liegt (Stollen) oder sie
 * tief in einem Schacht steht. Wird beim Aufstellen festgelegt (m.ug).
 */
export function undergroundAt(world, type, x, y, z) {
  const s = MACHINES[type]?.size || 1;
  const cx = x + Math.floor(s / 2),
    cz = z + Math.floor(s / 2);
  const top = world.gen.surfaceTop(cx, cz);
  if (y < top - 12) return true;
  for (let yy = y + 4; yy <= top + 1; yy++) if (world.isSolid(cx, yy, cz)) return true;
  return false;
}

/** Brennstoff eines Generators (Kohle oder Uran) und Platz dafür */
export const FUEL_SLOT = 50;
export const fuelOf = (def) => def.fuel || 'coal';
export const burns = (def) => def.kind === 'generator' && !def.fuelless && !def.lava;

/** Was passt in die Slots einer Maschine? { key: Höchstmenge } bzw. Funktion */
export function slotSpec(m) {
  const def = MACHINES[m.type];
  if (!def) return { accepts: () => 0, out: false };
  const k = def.kind;
  const bat = m.ug && isConsumer(m) && k !== 'wallbox';
  return {
    /** Höchstmenge für einen Schlüssel im Eingang (0 = nicht erlaubt) */
    accepts(key) {
      if (bat && key === 'akku') return 10;
      if (burns(def)) return key === fuelOf(def) ? FUEL_SLOT : 0;
      if (k === 'smelter') return ingredientsFor(m.type).has(key) ? 100 : 0;
      if (k === 'wallbox') return key === 'akku_leer' ? 20 : 0;
      return 0;
    },
    battery: bat,
    /** hat einen Ausgang (Barren, Akkus) */
    out: k === 'smelter' || k === 'wallbox' || bat,
    any: bat || burns(def) || k === 'smelter' || k === 'wallbox',
  };
}

const count = (o) => {
  let c = 0;
  for (const n of Object.values(o || {})) c += n;
  return c;
};
export { count as slotCount };

// ---------------------------------------------------------------------- Netze

const center = (m) => {
  const s = MACHINES[m.type].size;
  return [m.x + s / 2, m.baseY + 1, m.z + s / 2];
};

/** Kabel-Reichweite zwischen zwei Knoten */
function reach(a, b) {
  const pa = kindOf(a) === 'pole',
    pb = kindOf(b) === 'pole';
  return pa && pb ? REACH.pole : pa || pb ? REACH.poleOther : REACH.direct;
}

/** Netze je Maschinenliste: der Host wechselt in jedem Bild zwischen den Planeten seiner Mitspieler */
const _topos = new WeakMap();

/** Topologie (wer hängt an welchem Netz, Kabel) – nur neu berechnen, wenn sich Maschinen ändern */
function topology(machines) {
  let sig = '';
  for (const m of machines.values()) sig += `${m.id}:${m.x}:${m.z}:${m.baseY}:${m.ug ? 1 : 0}|`;
  const old = _topos.get(machines);
  if (old?.sig === sig) return old;
  const nodes = [...machines.values()].filter((m) => MACHINES[m.type] && !m.ug);
  const parent = nodes.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const pairs = [];
  for (let i = 0; i < nodes.length; i++)
    for (let j = i + 1; j < nodes.length; j++) {
      const a = center(nodes[i]),
        b = center(nodes[j]);
      const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (d <= reach(nodes[i], nodes[j])) pairs.push([d, i, j]);
    }
  pairs.sort((p, q) => p[0] - q[0]);
  // Kruskal: nur die kürzesten Kabel, die Netze verbinden (sieht aufgeräumt aus)
  const edges = [];
  for (const [, i, j] of pairs) {
    const ri = find(i),
      rj = find(j);
    if (ri === rj) continue;
    parent[ri] = rj;
    edges.push([nodes[i].id, nodes[j].id]);
  }
  const byRoot = new Map();
  const netOf = new Map();
  nodes.forEach((m, i) => {
    const r = find(i);
    if (!byRoot.has(r)) byRoot.set(r, { ids: [], supply: 0, demand: 0, ratio: 0, speed: 0, generators: 0, consumers: 0 });
    const net = byRoot.get(r);
    net.ids.push(m.id);
    netOf.set(m.id, net);
  });
  const topo = { sig, nets: [...byRoot.values()], netOf, edges };
  _topos.set(machines, topo);
  return topo;
}

/** Leistung eines Generators (kW) gerade jetzt */
export function generatorKw(m) {
  const def = MACHINES[m.type];
  return def.power * Math.pow(1.4, m.level || 0) * (def.sun ? solarFactor() : def.fuelless ? windFactor() : def.lava ? m.flow || 0 : 1);
}
/** Ladeleistung einer Wallbox (kW) bei voller Versorgung */
export const wallboxKw = (m) => WALLBOX_KW * Math.pow(1.4, m.level || 0) * (1 + bonus('charge'));

/**
 * Strom-Vorrang einer Maschine: 1 = hoch, 2 = normal (Standard), 3 = niedrig.
 * Lavapumpen kommen immer zuerst (0): Bekämen sie bei Überlast weniger, lieferten auch die Lava-Kraftwerke
 * weniger, und das Netz bräche ganz zusammen.
 */
export function prioOf(m) {
  if (kindOf(m) === 'pump' && m.fluid === 'lava') return 0;
  return m.prio === 1 || m.prio === 3 ? m.prio : 2;
}

/**
 * Alle Netze mit aktueller Versorgung.
 * @returns {{nets:Array, netOf:Map<string,object>, edges:Array<[string,string]>}}
 */
export function powerNetworks(machines) {
  const t = topology(machines);
  const gb = 1 + bonus('grid');
  for (const net of t.nets) {
    let supply = 0,
      demand = 0,
      gens = 0,
      cons = 0,
      byPrio = [0, 0, 0, 0],
      bats = 0,
      batIn = 0,
      batOut = 0,
      stored = 0,
      capacity = 0;
    for (const id of net.ids) {
      const m = machines.get(id);
      if (!m) continue;
      const k = kindOf(m);
      if (k === 'generator') {
        gens++;
        if (m.status === 'active') supply += generatorKw(m);
      } else if (k === 'battery') {
        bats++;
        if (m.status !== 'active') continue;
        const cap = batteryCap(m),
          kw = batteryKw(m),
          c = m.charge || 0;
        stored += c;
        capacity += cap;
        if (c < cap - 1e-6) batIn += kw;
        if (c > 1e-6) batOut += kw;
      } else if (isConsumer(m)) {
        cons++;
        if (m.status === 'active') {
          const d = machineDemand(m);
          demand += d;
          byPrio[prioOf(m)] += d;
        }
      }
    }
    supply *= gb;
    // Batteriespeicher: Überschuss laden, Fehlbetrag abgeben (batFlow > 0 = laden, < 0 = entladen)
    let flow = 0;
    if (supply >= demand) flow = Math.min(supply - demand, batIn);
    else {
      flow = -Math.min(demand - supply, batOut);
      supply -= flow;
    }
    net.batteries = bats;
    net.batIn = batIn;
    net.batOut = batOut;
    net.batFlow = flow;
    net.stored = stored;
    net.capacity = capacity;
    net.supply = supply;
    net.demand = demand;
    net.generators = gens;
    net.consumers = cons;
    net.ratio = demand ? Math.min(1, supply / demand) : supply ? 1 : 0;
    net.speed = net.ratio * (1 + GRID_BOOST);
    // Vorrang: reicht der Strom nicht, bekommen erst „Hoch“, dann „Normal“, dann „Niedrig“ ihren Bedarf
    let left = supply;
    net.prioRatio = [0, 0, 0, 0];
    for (let p = 0; p <= 3; p++) {
      const d = byPrio[p];
      net.prioRatio[p] = d ? Math.min(1, Math.max(0, left) / d) : left > 0 ? 1 : 0;
      left -= d;
    }
  }
  return t;
}

/**
 * Stromlage einer einzelnen Maschine.
 * @returns {{mode:'grid'|'battery'|'none', speed:number, ratio:number, net?:object, reason:string}}
 */
export function machinePower(machines, m, nets = powerNetworks(machines)) {
  if (!isConsumer(m)) return { mode: 'none', speed: 1, ratio: 1, reason: '' };
  if (m.ug && kindOf(m) !== 'wallbox') {
    const ok = (m.bat || 0) > 0 || (m.slots?.akku || 0) > 0;
    return { mode: 'battery', speed: ok ? 1 + GRID_BOOST : 0, ratio: ok ? 1 : 0, reason: ok ? '' : 'Akku leer – geladenen Akku einlegen' };
  }
  const net = nets.netOf.get(m.id);
  if (!net || (!net.generators && !net.batteries)) return { mode: 'grid', speed: 0, ratio: 0, net, reason: 'Kein Stromanschluss – Generator oder Strommast in Reichweite bauen' };
  if (!net.supply) return { mode: 'grid', speed: 0, ratio: 0, net, reason: 'Kein Strom im Netz – Generator ohne Brennstoff, Windstille oder Nacht?' };
  const ratio = net.prioRatio ? net.prioRatio[prioOf(m)] : net.ratio;
  if (ratio <= 0) return { mode: 'grid', speed: 0, ratio: 0, net, reason: 'Zu wenig Strom – Maschinen mit höherem Vorrang werden zuerst versorgt' };
  return { mode: 'grid', speed: ratio * (1 + GRID_BOOST), ratio, net, reason: '' };
}

/**
 * Zusammenfassung für HUD & Übersichten (alle Netze + Akku-Maschinen).
 */
export function gridSummary(machines) {
  const t = powerNetworks(machines);
  let supply = 0,
    demand = 0,
    generators = 0,
    off = 0,
    batteryLow = 0,
    battery = 0,
    stored = 0,
    capacity = 0,
    flow = 0;
  for (const net of t.nets) {
    supply += net.supply;
    demand += net.demand;
    generators += net.generators;
    stored += net.stored;
    capacity += net.capacity;
    flow += net.batFlow;
  }
  for (const m of machines.values()) {
    if (!isConsumer(m)) continue;
    const p = machinePower(machines, m, t);
    if (p.mode === 'battery') battery++;
    if (p.speed <= 0 && m.status === 'active') p.mode === 'battery' ? batteryLow++ : off++;
  }
  const nets = t.nets.filter((n) => n.generators || n.consumers || n.batteries).length;
  return { supply, demand, ratio: demand ? Math.min(1, supply / demand) : supply ? 1 : 0, generators, off, batteryLow, battery, nets, stored, capacity, flow };
}

/** Kabelverbindungen (für die Darstellung) */
export function cableEdges(machines) {
  return topology(machines).edges;
}

/**
 * Bau-Vorschau: Mit wem würde eine neue Maschine an (x,y,z) per Kabel verbunden?
 * @returns {{ug:boolean, links:Array<{m:object, dist:number}>, powered:boolean}}
 */
export function previewConnection(machines, world, type, x, y, z) {
  const def = MACHINES[type];
  const ug = undergroundAt(world, type, x, y, z);
  if (ug) return { ug, links: [], powered: false };
  const me = { id: '__preview', type, x, z, baseY: y };
  const pc = center(me);
  const links = [];
  for (const m of machines.values()) {
    if (m.ug || !MACHINES[m.type]) continue;
    const q = center(m);
    const dist = Math.hypot(pc[0] - q[0], pc[1] - q[1], pc[2] - q[2]);
    if (dist <= reach(me, m)) links.push({ m, dist });
  }
  links.sort((a, b) => a.dist - b.dist);
  const nets = powerNetworks(machines);
  const powered = def.kind === 'generator' || links.some((l) => nets.netOf.get(l.m.id)?.generators);
  return { ug, links, powered };
}
