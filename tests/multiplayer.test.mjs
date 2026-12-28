/** Sechs Spieler an einem echten Host (ohne Bild und Netzwerk): beitreten, graben, bauen, Rechte, Markierungen, Handel, voll */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { PROTOCOL_VERSION } from '../src/multiplayer/Protocol.js';
import { WorldState } from '../src/world/WorldState.js';
import { BLOCKS, SOLID, BLOCK_BY_KEY, RESOURCES } from '../src/world/BlockRegistry.js';
import { RESEARCH, setResearch } from '../src/progression/Research.js';
import { powerNetworks } from '../src/machines/Power.js';
import { Emitter } from '../src/core/util.js';
import { GameConfig } from '../src/core/GameConfig.js';
import { SEATS } from '../src/machines/Rocket.js';
import { MAX_PLAYERS } from '../server/signaling.js';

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

test('Spielerlimit ist überall gleich: Spiel, Lobby-Server und Plätze in der Rakete', () => {
  assert.equal(GameConfig.net.maxPlayers, 6);
  assert.equal(MAX_PLAYERS, GameConfig.net.maxPlayers);
  assert.equal(SEATS, GameConfig.net.maxPlayers);
});

test('Andere Netzwerkversion: Der Beitritt scheitert mit einer klaren Meldung', () => {
  const s = setup();
  for (const protocol of [PROTOCOL_VERSION - 1, PROTOCOL_VERSION + 1, undefined]) {
    const g = s.join(1, { protocol });
    assert.match(g.error?.msg || '', /beide Spieler aktualisieren/);
    assert.ok(!g.welcome);
  }
  assert.equal(s.host.players.size, 1);
  assert.ok(s.join(1).welcome);
});

test('Sechs Spieler spielen zusammen, ein siebter kommt nicht hinein', () => {
  const s = setup();
  const guests = [1, 2, 3, 4, 5].map((n) => s.join(n));
  for (const g of guests) assert.ok(g.welcome, 'Beitritt');
  assert.equal(s.host.players.size, 6);
  assert.equal(new Set([...s.host.players.values()].map((p) => p.color)).size, 6, 'jeder hat eine eigene Farbe');
  assert.match(s.join(6).error?.msg || '', /voll/);
  s.net.peers.delete('g6');

  // jeder Gast gräbt an seiner Stelle
  const spots = guests.map((g, i) => field(s.state, 60 + i * 40));
  assert.equal(new Set(spots.map(([x]) => x)).size, guests.length, 'jeder hat seine eigene Stelle');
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

test('Rakete: sechs steigen ein, und jeder Sitz kommt bei den anderen an', () => {
  const s = setup();
  const ids = ['host', ...[1, 2, 3, 4, 5].map((n) => s.join(n).id)];
  const pad = { id: 'pad', type: 'launchpad', x: 100, y: 30, z: 100, baseY: 30, stage: 3, fuel: 20, seats: [] };
  s.state.machines.set(pad.id, pad);
  for (const [i, id] of ids.entries()) {
    s.host.players.get(id).p = [102, 31, 102];
    s.net.emit('peerMessage', id, { t: 'rseat', id: pad.id, on: true });
    s.net.emit('peerMessage', id, { t: 'pos', p: [102, 43, 102], yaw: 0, pitch: 0, c: [pad.id, 1, 0, 1, i + 1] });
    assert.deepEqual(s.host.players.get(id).c, [pad.id, 1, 0, 1, i + 1], `Sitz ${i + 1}`);
  }
  assert.deepEqual(pad.seats, ids);
  for (const bad of [7, -1, 1.5, null]) {
    s.net.emit('peerMessage', 'host', { t: 'pos', p: [102, 43, 102], yaw: 0, pitch: 0, c: [pad.id, 1, 0, 1, bad] });
    assert.equal(s.host.players.get('host').c, undefined, `Sitz ${bad} gibt es nicht`);
  }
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

test('Rechte: „Lager“ gilt auch für Maschinen und Rohrpost, „Kaufen“ für den Speicherausbau', () => {
  const s = setup(),
    g = s.join(1);
  rich(s);
  pad(s, 100, 30, 100);
  const m = build(s, g, 'assembler', 102, 30, 104);
  m.out = { cog: 5 };
  const deny = (right, on) => s.net.emit('peerMessage', 'host', { t: 'rights', pid: 'p1', right, on });
  deny('take', false);
  deny('buy', false);
  const iron = s.state.economy.storage.iron_bar,
    credits = s.state.economy.credits;
  g.send({ t: 'mslot', id: m.id, op: 'take', key: 'cog', n: 5, room: 50 });
  assert.equal(m.out.cog, 5, 'nichts aus der Maschine genommen');
  g.send({ t: 'mslot', id: m.id, op: 'put', key: 'iron_bar', n: 5, src: 'storage' });
  assert.equal(s.state.economy.storage.iron_bar, iron, 'nichts aus dem Lager genommen');
  g.send({ t: 'mstore', id: m.id, op: 'purge' });
  g.send({ t: 'mstore', id: m.id, op: 'upgrade' });
  assert.equal(s.state.economy.credits, credits, 'kein Ausbau auf Kosten der Kasse');
  g.send({ t: 'mslot', id: m.id, op: 'put', key: 'iron_bar', n: 5 });
  assert.equal(m.slots.iron_bar, 5, 'aus dem eigenen Rucksack einfüllen bleibt erlaubt');
  deny('take', true);
  g.send({ t: 'mslot', id: m.id, op: 'take', key: 'cog', n: 5, room: 50 });
  assert.ok(!m.out.cog, 'nach der Freigabe entnommen');
});

test('Angeln: Mitspieler auf einem anderen Planeten ändern die Zeit nicht', () => {
  const s = setup(),
    g = s.join(1),
    h = s.join(2);
  s.host.players.get(h.id).planet = 'ignis';
  const pl = s.host.players.get(g.id);
  pl.fish = { wait: 5, bite: 0 };
  s.run(4);
  assert.ok(pl.fish && !pl.fish.bite, 'nach 4 von 5 Sekunden beißt noch nichts');
  s.run(1.5);
  assert.ok(pl.fish?.bite > 0, 'nach 5 Sekunden beißt der Fisch');
});

test('Händler wartet nicht ewig auf einem verlassenen Planeten', () => {
  const s = setup();
  s.state.meta.trader = { planet: 'ignis', t: 20, x: 0, y: 0, z: 0, buy: [], sell: [] };
  s.run(25);
  assert.equal(s.state.meta.trader, null);
});

test('Lava-Kraftwerk erholt sich nach Überlast', () => {
  const s = setup(),
    g = s.join(1);
  rich(s);
  pad(s, 100, 30, 100, 24);
  s.state.world.setBlock(104, 30, 103, BLOCK_BY_KEY.lava.id);
  const pump = build(s, g, 'pump', 104, 30, 104),
    plants = [
      [106, 30, 104],
      [101, 30, 106],
      [105, 30, 108],
    ].map((p) => build(s, g, 'lavaplant', ...p));
  const start = build(s, g, 'reactor', 112, 30, 104);
  start.slots = { uranium: 1 };
  for (const [x, z] of [[105, 104], [104, 105], [104, 106], [104, 107], [105, 107]]) s.host.setBlock(x, 31, z, BLOCK_BY_KEY.pipe.id);
  s.run(10);
  assert.ok(plants.every((m) => m.flow > 0.95), `Anlauf: ${plants.map((m) => m.flow)} ${pump.reason}`);
  // der Starthelfer geht aus, dafür hängen mehr Verbraucher am Netz, als die Kraftwerke schaffen
  start.off = 1;
  const load = [];
  for (let i = 0; i < 5; i++) load.push(build(s, g, 'terminal', 112 + (i % 3) * 4, 30, 110 + Math.floor(i / 3) * 4));
  for (const m of load) m.level = 250; // Terminals laufen immer: 5 × 127 kW Dauerlast
  s.run(60);
  const net = powerNetworks(s.state.machines).nets[0];
  assert.ok(net.demand > 600, `überlastet: ${net.demand} kW`);
  assert.ok(plants.every((m) => m.flow > 0.95), `unter Last: ${plants.map((m) => m.flow)}`);
  // alles aus und wieder an: ohne andere Stromquelle wirft das Kraftwerk seine Pumpe selbst an
  for (const m of plants) m.off = 1;
  s.run(5);
  assert.equal(pump.flow, 0);
  for (const m of plants) delete m.off;
  s.run(20);
  assert.ok(plants.every((m) => m.flow > 0.95), `Neustart: ${plants.map((m) => m.flow)}`);
});

test('Fernsteuerung: be- und entladen von überall erst nach der Forschung', () => {
  const s = setup(),
    g = s.join(1);
  rich(s);
  delete s.state.research.remote;
  setResearch(s.state.research);
  pad(s, 100, 30, 100);
  const m = build(s, g, 'assembler', 102, 30, 104);
  g.send({ t: 'pos', p: [102, -900, 104], yaw: 0, pitch: 0 });
  g.send({ t: 'mslot', id: m.id, op: 'put', key: 'iron_bar', n: 5, src: 'storage' });
  assert.ok(!m.slots?.iron_bar, 'zu weit weg');
  g.send({ t: 'research', id: 'remote' });
  assert.ok(s.state.research.remote, 'erforscht');
  g.send({ t: 'mslot', id: m.id, op: 'put', key: 'iron_bar', n: 5, src: 'storage' });
  assert.equal(m.slots.iron_bar, 5);
  setResearch({});
});

test('Gefütterte Tiere: füttern, zähmen, Platz, mitnehmen – für alle gleich und im Spielstand', () => {
  const s = setup(),
    a = s.join(1),
    b = s.join(2);
  const send = (g, m) => g.send({ t: 'animal', ...m });
  for (const g of [a, b]) g.send({ t: 'pos', p: [50, 20, 50], yaw: 0, pitch: 0 });
  const tame = s.state.tame;
  send(a, { op: 'new', ref: 5, k: 'sheep', x: 51, y: 20, z: 50, yaw: 1 });
  a.sync();
  assert.ok(a.seen.some((m) => m.t === 'animal' && m.op === 'new' && m.ref === 5));
  const id = [...tame.keys()][0];
  send(b, { op: 'take', id });
  assert.ok(tame.has(id), 'noch nicht zahm');
  send(a, { op: 'feed', id, need: 3 });
  send(a, { op: 'feed', id, need: 3 });
  assert.equal(tame.get(id).tame, 1);
  send(a, { op: 'sit', id, on: 1, x: 52, y: 20, z: 51, yaw: 0 });
  assert.deepEqual([tame.get(id).sit, tame.get(id).x], [1, 52]);
  send(a, { op: 'move', id, x: 55, y: 20, z: 50 });
  assert.equal(tame.get(id).x, 52, 'macht Platz und bleibt');
  send(b, { op: 'take', id });
  b.sync();
  assert.ok(tame.has(id) && b.seen.some((m) => m.t === 'fail' && /gehört Gast1/.test(m.msg)), 'gehört dem anderen');
  // Spielstand
  const copy = JSON.parse(JSON.stringify(s.state.serialize()));
  assert.deepEqual(copy.tame.map((e) => [e.k, e.sit, e.tame]), [['sheep', 1, 1]]);
  // unsinnige Angaben
  send(b, { op: 'new', ref: 1, k: 'sheep', x: NaN, y: 0, z: 0 });
  send(b, { op: 'new', ref: 1, k: 'sheep', x: 900, y: 20, z: 50 });
  send(b, { op: 'new', ref: 1, k: '<b>', x: 50, y: 20, z: 50 });
  assert.equal(tame.size, 1);
  // Haustier aus dem Editor nur einmal je Spieler
  for (const x of [50, 53]) send(b, { op: 'new', ref: 2, k: 'dog', x, y: 20, z: 50, tame: 1, sit: 1, pet: 1 });
  assert.deepEqual([...tame.values()].filter((e) => e.k === 'dog').map((e) => e.x), [53]);
  send(a, { op: 'take', id });
  a.sync();
  assert.ok(!tame.has(id) && a.seen.some((m) => m.op === 'took' && m.k === 'sheep'));
});
