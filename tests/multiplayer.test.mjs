/** Vier Spieler an einem echten Host (ohne Bild und Netzwerk): beitreten, graben, bauen, Rechte, Markierungen, Handel, voll */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { PROTOCOL_VERSION } from '../src/multiplayer/Protocol.js';
import { WorldState } from '../src/world/WorldState.js';
import { BLOCKS, SOLID, BLOCK_BY_KEY, RESOURCES } from '../src/world/BlockRegistry.js';
import { RESEARCH } from '../src/progression/Research.js';
import { Emitter } from '../src/core/util.js';

class Net extends Emitter {
  constructor() {
    super();
    this.localId = 'host';
    this.isHost = true;
    this.peers = new Map();
    this.local = [];
  }
  sendTo(id, msg) {
    // wie im echten Netz: nur Daten, keine gemeinsamen Objekte
    this.peers.get(id)?.push(JSON.parse(JSON.stringify(msg)));
  }
  deliverLocal(msg) {
    this.local.push(msg);
  }
  broadcast(msg, { includeLocal = false, except = null } = {}) {
    if (includeLocal && except !== this.localId) this.deliverLocal(msg);
    for (const id of this.peers.keys()) if (id !== except) this.sendTo(id, msg);
  }
  kick(id) {
    this.peers.delete(id);
  }
}

function setup() {
  const state = WorldState.create({ name: 'Test', seed: '99', hostName: 'Host' });
  const net = new Net();
  const game = { state, net, profile: { name: 'Host', profileId: 'p0' }, remotePlayers: { applyList() {} } };
  const host = new HostManager(game);
  game.host = host;
  host.addPlayer('host', { profileId: 'p0', name: 'Host', loadout: {} });
  const run = (s) => {
    for (let t = 0; t < s; t += 0.05) {
      for (const p of host.players.values()) p.lastActive = performance.now();
      host.update(0.05);
    }
    host.flush();
  };
  const join = (n, extra = {}) => {
    const id = 'g' + n,
      box = [];
    net.peers.set(id, box);
    net.emit('peerMessage', id, { t: 'hello', protocol: PROTOCOL_VERSION, profileId: 'p' + n, name: 'Gast' + n, loadout: {}, ...extra });
    const welcome = box.find((m) => m.t === 'welcome');
    const g = { id, box, welcome, error: box.find((m) => m.t === 'error'), send: (msg) => net.emit('peerMessage', id, msg) };
    if (welcome) g.world = new WorldState(welcome.world);
    /** Blockänderungen wie im Spiel übernehmen */
    g.sync = () => {
      for (const m of box.splice(0)) {
        (g.seen ||= []).push(m);
        if (m.t === 'ev') for (const e of m.e) if (e[0] === 'b') g.world.world.setBlock(e[1], e[2], e[3], e[4]);
      }
    };
    return g;
  };
  return { state, net, host, run, join };
}

/** freie Stelle auf der Wiese, weit weg von der Basis */
function field(state, x0) {
  const w = state.world;
  for (let x = x0; x < x0 + 60; x++) {
    const z = 120,
      y = w.gen.surfaceTop(x, z);
    if (BLOCKS[w.getBlock(x, y, z)]?.key === 'grass' && !w.getBlock(x, y + 1, z) && !w.getBlock(x, y + 2, z)) return [x, y, z];
  }
  throw new Error('keine Wiese gefunden');
}

test('Vier Spieler spielen zusammen, ein fünfter kommt nicht hinein', () => {
  const s = setup();
  const guests = [1, 2, 3].map((n) => s.join(n));
  for (const g of guests) assert.ok(g.welcome, 'Beitritt');
  assert.equal(s.host.players.size, 4);
  assert.equal(new Set([...s.host.players.values()].map((p) => p.color)).size, 4, 'jeder hat eine eigene Farbe');
  assert.match(s.join(4).error?.msg || '', /voll/);
  s.net.peers.delete('g4');

  // jeder Gast gräbt an seiner Stelle
  const spots = guests.map((g, i) => field(s.state, 60 + i * 70));
  guests.forEach((g, i) => {
    const [x, y, z] = spots[i];
    g.send({ t: 'pos', p: [x + 0.5, y + 1, z + 0.5], yaw: 0, pitch: 1, m: 1 });
    g.send({ t: 'mine', x, y, z, nx: 0, ny: 1, nz: 0 });
  });
  s.run(1);
  for (const g of guests) g.sync();
  for (const [x, y, z] of spots) {
    assert.ok(!SOLID[s.state.world.getBlock(x, y, z)], 'Host: Block abgebaut');
    for (const g of guests) assert.equal(g.world.world.getBlock(x, y, z), s.state.world.getBlock(x, y, z), 'Gast sieht dasselbe');
  }

  // Markierung erreicht alle
  const [x, y, z] = spots[0];
  guests[0].send({ t: 'ping', x, y, z, n: 'Erz' });
  s.run(0.1);
  for (const g of guests) g.sync();
  for (const g of guests) assert.ok(g.seen.some((m) => m.t === 'ping' && m.n === 'Erz' && m.from === 'Gast1'));
  assert.ok(s.net.local.some((m) => m.t === 'ping'));
});

test('Rechte: Verbot wirkt sofort, nur der Host darf es ändern', () => {
  const s = setup();
  const g = s.join(1);
  const [x, y, z] = field(s.state, 60);
  g.send({ t: 'pos', p: [x + 0.5, y + 1, z + 0.5], yaw: 0, pitch: 1, m: 1 });
  g.send({ t: 'rights', pid: 'p0', right: 'mine', on: false });
  assert.ok(!s.state.meta.rights?.p0, 'Gäste ändern keine Rechte');
  s.net.emit('peerMessage', 'host', { t: 'rights', pid: 'p1', right: 'mine', on: false });
  g.send({ t: 'mine', x, y, z, nx: 0, ny: 1, nz: 0 });
  assert.ok(SOLID[s.state.world.getBlock(x, y, z)], 'Block steht noch');
  g.sync();
  assert.ok(g.seen.some((m) => m.t === 'mineFail' && /nicht erlaubt/.test(m.why)));
  s.net.emit('peerMessage', 'host', { t: 'rights', pid: 'p1', right: 'mine', on: true });
  g.send({ t: 'mine', x, y, z, nx: 0, ny: 1, nz: 0 });
  assert.ok(!SOLID[s.state.world.getBlock(x, y, z)], 'nach der Freigabe abgebaut');
});

test('Händler: bezahlt aus der Kasse, Ware ins Lager, nie dasselbe kaufen und verkaufen', () => {
  for (let k = 0; k < 25; k++) {
    const s = setup();
    const ev = s.host.worldEvents,
      eco = s.state.economy;
    assert.ok(ev.start('trader'));
    const tr = s.state.meta.trader;
    assert.ok(!tr || !tr.buy.some((b) => tr.sell.some((v) => v.k === b.k)), 'kein endloses Geld');
    if (!tr || k) continue;
    const g = s.join(1);
    eco.credits = 100000;
    g.send({ t: 'pos', p: [tr.x + 30, tr.y, tr.z], yaw: 0, pitch: 0 });
    g.send({ t: 'trade', op: 'buy', i: 0 });
    assert.equal(eco.credits, 100000, 'zu weit weg');
    g.send({ t: 'pos', p: [tr.x + 1, tr.y, tr.z], yaw: 0, pitch: 0 });
    const cost = tr.sell[0].cost;
    g.send({ t: 'trade', op: 'buy', i: 0 });
    assert.equal(eco.credits, 100000 - cost);
    eco.storage[tr.buy[0].k] = 3;
    g.send({ t: 'trade', op: 'sell', i: 0, n: 99 });
    assert.equal(eco.credits, 100000 - cost + 3 * tr.buy[0].price);
    assert.ok(!eco.storage[tr.buy[0].k]);
  }
});

test('Meteorit und Erdbeben verschonen Gebautes', () => {
  const s = setup();
  const p = s.host.players.get('host');
  const [x, y, z] = field(s.state, 90);
  p.p = [x + 0.5, y + 1, z + 0.5];
  for (let dx = -20; dx <= 20; dx += 4) for (let dz = -20; dz <= 20; dz += 4) {
    const h = s.state.world.gen.surfaceTop(x + dx, z + dz) + 1;
    s.host.setBlock(x + dx, h, z + dz, BLOCK_BY_KEY.planks.id);
    s.state.placed.add(`${x + dx},${h},${z + dz}`);
  }
  const mine = [...s.state.placed];
  for (let i = 0; i < 6; i++) {
    s.host.worldEvents.start(i % 2 ? 'quake' : 'meteor');
    s.run(6);
  }
  for (const k of mine) assert.ok(s.state.world.getBlock(...k.split(',').map(Number)), `Block ${k} steht noch`);
});

/** ebene Fläche mit freiem Raum darüber (Boden auf Höhe y) */
function pad(s, x0, y, z0, n = 16, h = 7) {
  const stone = BLOCK_BY_KEY.stone.id;
  for (let x = x0; x < x0 + n; x++) for (let z = z0; z < z0 + n; z++) for (let i = 0; i <= h; i++) s.state.world.setBlock(x, y + i, z, i ? 0 : stone);
}
/** Maschine über Shop und Bauweg aufstellen, wie im Spiel */
function build(s, g, type, x, y, z) {
  const have = new Set(s.state.machines.keys());
  g.send({ t: 'pos', p: [x + 2, y + 1, z - 2], yaw: 0, pitch: 0, m: 1 });
  g.send({ t: 'buy', kind: 'machine', type });
  g.send({ t: 'placeMachine', type, x, y, z });
  const m = [...s.state.machines.values()].find((o) => !have.has(o.id));
  g.sync();
  assert.ok(m, `${type}: ${JSON.stringify(g.seen.filter((e) => e.t === 'fail').at(-1))}`);
  return m;
}
/** Kasse und Lager füllen */
function rich(s) {
  s.state.economy.credits = 1e9;
  for (const k of Object.keys(RESOURCES)) s.state.economy.storage[k] = 9999;
  for (const r of RESEARCH) (s.state.research ||= {})[r.id] = 1;
}

test('Uranreaktor versorgt das Montagewerk, beide verbrauchen ihr Material', () => {
  const s = setup(),
    g = s.join(1);
  rich(s);
  pad(s, 100, 30, 100);
  const reactor = build(s, g, 'reactor', 102, 30, 104),
    plant = build(s, g, 'assembler', 109, 30, 104);
  s.run(3);
  assert.notEqual(reactor.status, 'active', 'ohne Uran kein Strom');
  g.send({ t: 'mslot', id: reactor.id, op: 'put', key: 'uranium', n: 5, src: 'storage' });
  g.send({ t: 'mslot', id: plant.id, op: 'put', key: 'iron_bar', n: 20, src: 'storage' });
  assert.equal(reactor.slots.uranium, 5);
  s.run(60);
  assert.equal(reactor.status, 'active');
  assert.equal(reactor.slots.uranium, 4, 'ein Stück reicht 3 Minuten');
  assert.ok(Object.values(plant.out).reduce((a, n) => a + n, 0) > 0, 'Montagewerk hat etwas gebaut');
  assert.ok(plant.slots.iron_bar < 20);
});

test('Teleporter unter Tage laufen nur mit Akku', () => {
  const s = setup(),
    g = s.join(1);
  rich(s);
  pad(s, 100, -60, 100);
  const a = build(s, g, 'teleporter', 102, -60, 104),
    b = build(s, g, 'teleporter', 108, -60, 104);
  assert.ok(a.ug && b.ug, 'unter Tage erkannt');
  g.send({ t: 'pos', p: [a.x + 1, a.baseY + 1, a.z - 1], yaw: 0, pitch: 0 });
  g.send({ t: 'mport', id: a.id, to: b.id });
  g.sync();
  assert.ok(!g.seen.some((m) => m.t === 'teleported'), 'ohne Akku kein Sprung');
  for (const m of [a, b]) g.send({ t: 'mslot', id: m.id, op: 'put', key: 'akku', n: 1, src: 'storage' });
  s.run(1);
  g.send({ t: 'mport', id: a.id, to: b.id });
  g.sync();
  const hop = g.seen.find((m) => m.t === 'teleported');
  assert.ok(hop, JSON.stringify(g.seen.filter((m) => m.t === 'fail').at(-1)));
  assert.equal(hop.x, b.x + 1);
});
