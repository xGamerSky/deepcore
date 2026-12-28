/** Gemeinsame Hilfen der Tests: echter Host und Mitspieler mit dem echten SyncManager, ohne Bild und Netzwerk */
import assert from 'node:assert/strict';
globalThis.window ??= globalThis;
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { getElementById: () => null, addEventListener() {}, removeEventListener() {}, documentElement: { dataset: {}, style: {} }, body: null, createElement: () => ({ style: {}, getContext: () => null }) };
const { HostManager } = await import('../src/multiplayer/HostManager.js');
const { PROTOCOL_VERSION } = await import('../src/multiplayer/Protocol.js');
const { SyncManager } = await import('../src/multiplayer/SyncManager.js');
const { WorldState } = await import('../src/world/WorldState.js');
const { Inventory, createPlayerState } = await import('../src/player/PlayerState.js');
const { BLOCKS, BLOCK_BY_KEY, RESOURCES, BELT_ID } = await import('../src/world/BlockRegistry.js');
const { RESEARCH, setResearch } = await import('../src/progression/Research.js');
const { Emitter } = await import('../src/core/util.js');

export const copy = (o) => JSON.parse(JSON.stringify(o));
export const id = (key) => BLOCK_BY_KEY[key].id;

export class Net extends Emitter {
  constructor() {
    super();
    Object.assign(this, { localId: 'host', isHost: true, peers: new Map(), local: [] });
  }
  sendTo(to, msg) {
    if (to === this.localId) this.local.push(copy(msg));
    else this.peers.get(to)?.push(copy(msg)); // wie im echten Netz: nur Daten, keine gemeinsamen Objekte
  }
  deliverLocal(msg) {
    this.local.push(msg);
  }
  broadcast(msg, { includeLocal = false, except = null } = {}) {
    if (includeLocal && except !== this.localId) this.deliverLocal(msg);
    for (const to of this.peers.keys()) if (to !== except) this.sendTo(to, msg);
  }
  kick(who) {
    this.peers.delete(who);
  }
}

/** Oberfläche, Ton, Bild: nimmt alles an und tut nichts */
export const nothing = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : nothing), apply: () => nothing });

export const fresh = (seed = '99', mode = null) => WorldState.create({ name: 'Test', seed, hostName: 'Host', mode });

/**
 * Welt hosten. data = gespeicherter Stand (sonst eine neue Welt), profile = wer hostet.
 * Der Host selbst spielt mit (Spieler „host“).
 */
export function hostWorld(data = null, profile = { profileId: 'p0', name: 'Host' }) {
  const state = data instanceof WorldState ? data : data ? new WorldState(copy(data)) : fresh();
  setResearch(state.research);
  const net = new Net(),
    game = { state, net, profile: { ...profile, settings: {} }, remotePlayers: { applyList() {} }, applyBase() {} },
    host = new HostManager(game);
  game.host = host;
  const pl = host.addPlayer('host', { ...profile, loadout: {} }) || host.players.get('host');
  host.worldEvents.next = { terra: 1e9, ignis: 1e9 }; // keine Meteoriten mitten im Test
  const s = { state, net, game, host, pl };
  s.step = (dt = 0.05) => {
    for (const p of host.players.values()) p.lastActive = performance.now();
    host.update(dt);
  };
  /** t Sekunden spielen, in Schritten von dt */
  s.run = (t, dt = 0.05) => {
    for (let i = 0; i < t - 1e-9; i += dt) s.step(dt);
    host.flush();
  };
  s.send = (msg, who = 'host') => net.emit('peerMessage', who, copy(msg));
  s.at = (x, y, z, who = 'host') => (host.players.get(who).p = [x, y, z]);
  s.fails = () => net.local.filter((m) => m.t === 'fail').map((m) => m.msg);
  /** Mitspieler n tritt bei und führt seine eigene Weltkopie wie im Spiel */
  s.join = (n, who = 'g' + n) => {
    const box = [];
    net.peers.set(who, box);
    net.emit('peerMessage', who, { t: 'hello', protocol: PROTOCOL_VERSION, profileId: 'p' + n, name: 'Gast' + n, loadout: {} });
    const i = box.findIndex((m) => m.t === 'welcome');
    if (i < 0) return { id: who, error: box.find((m) => m.t === 'error') };
    const { world } = box.splice(0, i + 1).pop(),
      gs = new WorldState(world),
      playerState = createPlayerState(gs.meta.worldId, { profileId: 'p' + n, name: 'Gast' + n }),
      g = new Proxy({ state: gs, playerState, profile: { profileId: 'p' + n, name: 'Gast' + n, settings: {} }, inventory: new Inventory(playerState), adventure: null, net: { isHost: false, localId: who } }, { get: (t, k) => (k in t ? t[k] : nothing) }),
      sync = new SyncManager(g),
      seen = [];
    return {
      id: who,
      box,
      game: g,
      state: gs,
      inventory: g.inventory,
      seen,
      send: (msg) => s.send(msg, who),
      /** alles, was der Host geschickt hat, wie im Spiel übernehmen */
      pull: () => {
        for (const m of box.splice(0)) {
          seen.push(m);
          sync.handle(m);
        }
        return seen;
      },
    };
  };
  return s;
}

/** Wiese weit weg von der Basis: [x, y, z] des Grasblocks */
export function meadow(state, x0 = 60, z = 120) {
  const w = state.world;
  for (let x = x0; x < x0 + 200; x++) {
    const y = w.gen.surfaceTop(x, z);
    if (BLOCKS[w.getBlock(x, y, z)]?.key === 'grass' && !w.getBlock(x, y + 1, z) && !w.getBlock(x, y + 2, z)) return [x, y, z];
  }
  throw new Error('keine Wiese gefunden');
}
/** ebene Steinplatte (Höhe y) mit freiem Raum darüber */
export function pad(s, x0, y, z0, n = 16, h = 7) {
  for (let x = x0; x < x0 + n; x++) for (let z = z0; z < z0 + n; z++) for (let i = -1; i <= h; i++) s.state.world.setBlock(x, y + i, z, i > 0 ? 0 : id('stone'));
}
/** volle Kasse, volles Lager, alles erforscht */
export function rich(s) {
  s.state.economy.credits = 1e9;
  for (const k of Object.keys(RESOURCES)) s.state.economy.storage[k] = 9999;
  for (const r of RESEARCH) s.state.research[r.id] = 1;
  setResearch(s.state.research);
}
/** Maschine über den Bauweg aufstellen, wie im Spiel */
export function build(s, type, x, y, z) {
  const have = new Set(s.state.machines.keys());
  s.at(x + 2, y + 1, z - 2);
  s.state.economy.kits[type] = (s.state.economy.kits[type] || 0) + 1;
  s.send({ t: 'placeMachine', type, x, y, z });
  const m = [...s.state.machines.values()].find((o) => !have.has(o.id));
  assert.ok(m, `${type}: ${s.fails().at(-1)}`);
  return m;
}
/** Förderbänder legen: [[x, z, Richtung], …] auf Höhe y */
export function belts(s, y, list) {
  for (const [x, z, d] of list) s.state.world.setBlock(x, y, z, BELT_ID[d]);
}
/** Stück eines Rohstoffs, die in der Welt liegen oder auf Bändern fahren (ohne key: alle) */
export const lying = (s, key = null) => [...s.state.drops.values()].reduce((n, d) => n + (!key || d.k === key ? d.n : 0), 0);
export const total = (items) => Object.values(items || {}).reduce((a, n) => a + n, 0);
