/** Die Welt in der Tiefe: Höhlen, Orte, Tore, Rätsel, Beute, Mineralien, Vitrinen und Tiefenvolk am echten Host */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostWorld, fresh, copy, id } from './host-suite.mjs';
import { WorldState } from '../src/world/WorldState.js';
import { BLOCKS, BLOCK_BY_KEY, SOLID, FLUID, RESOURCES } from '../src/world/BlockRegistry.js';
import { deepState, gateKey, folkOffers, siteAt, deepLoot, FOLK, stockOf } from '../src/world/deep/DeepRules.js';
import { mineralOf, mineralSeed, mineralMesh, mineralWorth, FORMS } from '../src/world/deep/Minerals.js';
import { CELL, BAND } from '../src/world/deep/Deep.js';
import { HEARTS } from '../src/world/deep/DeepSites.js';
import { World } from '../src/world/World.js';
import { crystalsAt } from '../src/world/deep/GiantCrystals.js';
import { SOFT, SHAPE_HIT } from '../src/world/BlockRegistry.js';

/** nächster Ort einer Art */
function find(gen, kind) {
  const big = gen.deep.big.find((b) => b.kind === kind);
  if (big) return big.ready();
  for (let r = 0; r < 5; r++)
    for (let gx = -r; gx <= r; gx++)
      for (let gz = -r; gz <= r; gz++) {
        if (Math.max(Math.abs(gx), Math.abs(gz)) !== r) continue;
        for (let gy = -Math.floor(gen.coreDepth / BAND); gy < -17; gy++) {
          const s = gen.deep.cell(gx, gy, gz);
          if (s?.kind === kind) return s.ready();
        }
      }
  throw new Error('kein Ort: ' + kind);
}
const s = hostWorld(fresh('tiefe-1')),
  gen = s.state.world.gen;
s.pl.loadout.tools = { shovel: 1, pickaxe: 1, axe: 1, power: 99 };
/** Block von Hand abbauen, ohne auf die Härte zu achten */
const mine = (q, who = 'host') => {
  s.at(q.x + 0.5, q.y, q.z + 0.5, who);
  s.host.players.get(who).loadout.tools = { shovel: 5, pickaxe: 5, axe: 5, power: 10 };
  s.state.research.coating = 99;
  s.send({ t: 'mine', x: q.x, y: q.y, z: q.z, nx: 0, ny: 1, nz: 0 }, who);
};

test('Gelände der Tiefe hängt nur am Seed und beginnt erst unter 2.500 m', () => {
  const a = fresh('tiefe-1').world.gen,
    b = fresh('tiefe-1').world.gen,
    c = find(a, 'vault');
  const list = [[0, -1, 0], [3, -2, 1], [0, -2, 0]].map(([x, y, z]) => [Math.floor(c.x / 16) + x, Math.floor(c.y / 16) + y, Math.floor(c.z / 16) + z]);
  const one = list.map((q) => a.generateChunk(...q)),
    two = [...list].reverse().map((q) => b.generateChunk(...q)).reverse();
  one.forEach((d, i) => assert.deepEqual(d, two[i]));
  assert.ok(a.deep.near(10, -2400, 10) === null);
});

test('Ältere Welten: nichts oberhalb der tiefsten Grabung', () => {
  const old = fresh('tiefe-2').serialize();
  delete old.meta.deep;
  old.terrain = { '0,-300,0': [[5, 0]] };
  const st = new WorldState(copy(old));
  assert.equal(st.meta.deep.terra, 4848);
  assert.ok(st.world.gen.deep.big.every((b) => b.y < -4848));
  for (let gy = -34; gy < -17; gy++) for (let gx = -2; gx < 2; gx++) assert.equal(st.world.gen.deep.cell(gx, gy, 0), null);
});

test('Jede Art von Ort kommt vor, passt in ihre Zelle und hat, was sie braucht', () => {
  for (const kind of ['station', 'vault', 'riddle', 'village', 'cache', 'lake', 'heart', 'city']) {
    const q = find(gen, kind);
    if (kind !== 'heart' && kind !== 'city') assert.ok(q.r + 6 < CELL / 2, kind);
    if (kind === 'vault' || kind === 'riddle') {
      const g = q.gates[0];
      for (const c of g.cells) assert.equal(BLOCKS[s.state.world.getBlock(c.x, c.y, c.z)].key, 'oldgate_n');
      for (const c of g.chests) assert.equal(s.state.world.getBlock(c.x, c.y, c.z), id('treasure'));
    }
    for (const f of q.folk || []) {
      const [x, y, z] = [Math.floor(f.x), f.y, Math.floor(f.z)];
      assert.ok(!SOLID[s.state.world.getBlock(x, y, z)] && !SOLID[s.state.world.getBlock(x, y + 1, z)] && SOLID[s.state.world.getBlock(x, y - 1, z)], 'Bewohner steht frei');
    }
    assert.equal(siteAt(gen, q.x, q.y, q.z), q);
  }
});

test('Tresorraum: ohne Schlüssel bleibt alles zu, danach ist das Tor offen und bleibt es', () => {
  const v = find(gen, 'vault'),
    g = v.gates[0],
    st = deepState(s.state.meta),
    msg = { t: 'deep', op: 'gate', x: v.x, y: v.y, z: v.z, i: 0 };
  mine(g.chests[0]);
  assert.equal(s.state.world.getBlock(g.chests[0].x, g.chests[0].y, g.chests[0].z), id('treasure'));
  s.at(g.at.x, g.at.y, g.at.z);
  s.send(msg);
  assert.match(s.fails().at(-1), /Tiefenschlüssel/);
  st.keys = 1;
  s.at(g.at.x + 40, g.at.y, g.at.z);
  s.send(msg);
  assert.equal(st.keys, 1, 'aus der Ferne geht es nicht');
  s.at(g.at.x, g.at.y, g.at.z);
  s.send(msg);
  s.send(msg);
  assert.equal(st.keys, 0);
  assert.ok(g.cells.every((c) => !s.state.world.getBlock(c.x, c.y, c.z)));
  assert.ok(st.gates[gateKey('terra', v, 0)]);
  const before = s.net.local.length;
  mine(g.chests[0]);
  assert.equal(s.state.world.getBlock(g.chests[0].x, g.chests[0].y, g.chests[0].z), 0);
  const got = s.net.local.slice(before).find((m) => m.t === 'reward');
  assert.ok(Object.values(got.items).reduce((a, n) => a + n, 0) > 10);
  assert.ok(got.cores > 0);
});

test('Rätselkammer: nur die Reihenfolge vom Wandbild öffnet das Tor', () => {
  const v = find(gen, 'riddle'),
    g = v.gates[0];
  const hit = (color) => {
    const n = g.levers.findIndex((l) => l.i === color),
      l = g.levers[n];
    s.at(l.x, l.y - 1, l.z);
    s.send({ t: 'deep', op: 'lever', x: v.x, y: v.y, z: v.z, i: 0, n });
  };
  assert.deepEqual([...g.order].sort(), [0, 1, 2, 3]);
  const open = () => !!deepState(s.state.meta).gates[gateKey('terra', v, 0)];
  for (const c of [...g.order].reverse()) hit(c);
  assert.ok(!open());
  // letzter Fehlversuch endete mit dem ersten Kristall: Es geht gleich mit dem zweiten weiter
  hit(g.order[1]);
  hit(g.order[0]);
  assert.ok(!open());
  for (const c of g.order) hit(c);
  assert.ok(open());
});

test('Mineralien: jedes anders, gültige Netze, seltenere sind mehr wert', () => {
  const seen = new Set(),
    forms = new Set(),
    rare = [0, 0, 0, 0];
  for (let i = 0; i < 3000; i++) {
    const m = mineralOf(mineralSeed(i * 31 + 7));
    seen.add(JSON.stringify({ ...m, s: 0 }));
    forms.add(m.form);
    rare[m.rarity]++;
    if (i > 250) continue;
    const { crystal, stone } = mineralMesh(m);
    for (const o of [crystal, stone]) {
      assert.ok(o.pos.every(Number.isFinite) && o.uv.length / 2 === o.pos.length / 3);
      assert.ok(o.idx.every((k) => k < o.pos.length / 3));
    }
    assert.ok(Math.max(...crystal.pos) < 1.45);
  }
  assert.equal(seen.size, 3000);
  assert.equal(forms.size, FORMS.length);
  assert.ok(rare[0] > rare[1] && rare[1] > rare[2] && rare[2] > rare[3] && rare[3] > 10, rare.join());
  const of = (q) => { let i = 0; while (mineralOf(i).rarity !== q) i++; return i; };
  assert.ok(mineralWorth({ s: of(3), d: 9000, p: 'terra' }) > mineralWorth({ s: of(0), d: 9000, p: 'terra' }) * 8);
});

test('Mineral abbauen, ausstellen, wieder herausnehmen, verkaufen – auch beim Mitspieler', () => {
  const g = s.join(1),
    st = deepState(s.state.meta);
  s.host.flush();
  g.pull();
  const [x, y, z] = [40, -3000, 40],
    w = s.state.world;
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) w.setBlock(x + i, y - 1, z + k, id('stone')), w.setBlock(x + i, y, z + k, 0), w.setBlock(x + i, y + 1, z + k, 0);
  w.setBlock(x, y, z, id('mineral'));
  w.setBlock(x + 2, y, z, id('mineral'));
  const n = st.finds.length;
  mine({ x, y, z });
  mine({ x: x + 2, y, z }, g.id);
  assert.equal(st.finds.length, n + 2);
  assert.notEqual(st.finds.at(-1).s, st.finds.at(-2).s);
  assert.equal(st.finds.at(-1).d, 2999);
  s.host.flush();
  g.pull();
  assert.deepEqual(copy(deepState(g.state.meta).finds), copy(st.finds));
  assert.ok(g.seen.some((m) => m.t === 'mineral'));
  // Vitrine
  w.setBlock(x + 1, y, z + 1, id('showcase'));
  const k = `${x + 1},${y},${z + 1}`,
    f = copy(st.finds.at(-1));
  s.at(x, y, z);
  s.send({ t: 'deep', op: 'show', k, i: st.finds.length - 1, s: f.s + 1 });
  assert.equal(s.state.showcases.size, 0, 'falsche Gegenprobe');
  s.send({ t: 'deep', op: 'show', k, i: st.finds.length - 1, s: f.s });
  assert.deepEqual(copy(s.state.showcases.get(k)), f);
  assert.equal(st.finds.length, n + 1);
  s.host.flush();
  g.pull();
  assert.equal(g.state.showcases.get(k).s, f.s);
  const saved = new WorldState(copy(s.state.serialize()));
  assert.equal(saved.showcases.get(k).s, f.s);
  assert.equal(deepState(saved.meta).finds.length, n + 1);
  // abgebaute Vitrine gibt das Stück zurück
  mine({ x: x + 1, y, z: z + 1 });
  assert.equal(s.state.showcases.size, 0);
  assert.equal(st.finds.length, n + 2);
  const cash = s.state.economy.credits,
    i = st.finds.length - 1;
  s.send({ t: 'deep', op: 'sell', i, s: st.finds[i].s });
  assert.equal(st.finds.length, n + 1);
  assert.ok(s.state.economy.credits > cash);
  s.host.flush();
  g.pull();
  assert.deepEqual(copy(deepState(g.state.meta).finds), copy(st.finds));
});

test('Schatzkarte führt zu einer vollen Schatzkammer und verschwindet, wenn sie geleert ist', async () => {
  const { addMap } = await import('../src/multiplayer/DeepHost.js'),
    st = deepState(s.state.meta);
  st.maps = []; // Truhen aus den Tests davor können schon eine Karte enthalten haben
  s.at(0, -5000, 0);
  assert.ok(addMap(s.host, s.pl));
  assert.ok(addMap(s.host, s.pl));
  assert.equal(st.maps.length, 2);
  assert.notDeepEqual(st.maps[0], st.maps[1]);
  const m = st.maps[0],
    q = siteAt(gen, m.x, m.y, m.z);
  assert.equal(q.kind, 'cache');
  assert.ok(s.state.waypoints.some((w) => w.n === 'Schatzkarte' && w.x === m.x && w.z === m.z));
  mine(q.hoards[0]);
  assert.ok(!st.maps.some((o) => o.x === m.x && o.y === m.y && o.z === m.z));
});

test('Tiefenvolk: Angebote sind gültig, Schlüssel gibt es je Lieferung einmal', () => {
  const v = find(gen, 'village');
  assert.ok(v.folk.length >= 2);
  for (let i = 0; i < FOLK.length; i++)
    for (let r = 0; r < 12; r++)
      for (const o of folkOffers(gen, v, i, r)) {
        assert.ok(RESOURCES[o.give] && o.n > 0 && o.m > 0, JSON.stringify(o));
        assert.ok(['key', 'map', 'mineral', 'energyCores'].includes(o.get) || BLOCK_BY_KEY[o.get] || RESOURCES[o.get], o.get);
      }
  const who = v.folk.find((f) => f.i === 1),
    o = folkOffers(gen, v, 1, 0)[0],
    st = deepState(s.state.meta),
    keys = st.keys,
    msg = { t: 'deep', op: 'trade', x: v.x, y: v.y, z: v.z, i: 1, o: 0, r: 0 };
  s.at(who.x + 1, who.y, who.z);
  s.state.economy.storage[o.give] = o.n - 1;
  s.send(msg);
  assert.equal(st.keys, keys);
  s.state.economy.storage[o.give] = o.n * 3;
  s.send(msg);
  s.send(msg);
  assert.equal(st.keys, keys + stockOf(o));
  assert.equal(s.state.economy.storage[o.give], o.n * 2);
});

test('Herz des Planeten: einmal je Planet', () => {
  const h = find(gen, 'heart'),
    cores = s.state.economy.energyCores;
  s.at(h.heart.x, h.heart.y, h.heart.z);
  for (let i = 0; i < 2; i++) s.send({ t: 'deep', op: 'heart', x: h.x, y: h.y, z: h.z });
  assert.equal(s.state.economy.energyCores, cores + 25);
  assert.equal(mineralOf(deepState(s.state.meta).finds.at(-1).s).rarity, 3);
});

test('Truhen in der Tiefe: Erze der Schicht, unten wertvoller als oben', () => {
  const sum = (y) => {
    let v = 0;
    for (let i = 0; i < 300; i++) for (const [k, n] of Object.entries(deepLoot(gen, 5, y, 5).items)) v += (RESOURCES[k]?.value || 0) * n;
    return v;
  };
  assert.ok(sum(-2600) > 0);
  assert.ok(sum(-20000) > sum(-2600) * 2);
});

test('Höhlen laufen nicht aus: kein Wasser an offener Luft', () => {
  const l = find(gen, 'lake'),
    w = s.state.world;
  let bad = 0;
  for (let x = l.x - 46; x <= l.x + 46; x += 1)
    for (let z = l.z - 46; z <= l.z + 46; z += 1)
      for (let y = l.y - 24; y < l.y + 10; y++) {
        if (FLUID[w.getBlock(x, y, z)] !== 1 || l.falls.some((f) => Math.hypot(f.x - x, f.z - z) < 6)) continue; // Wasserfälle sind gewollt
        for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) if (!w.getBlock(x + a, y + b, z + c)) bad++;
      }
  assert.ok(bad < 40, `${bad} offene Stellen`);
});

test('Jeder Planet hat ein eigenes Herz, dessen Graben dicht ist', () => {
  for (const [planet, H] of Object.entries(HEARTS)) {
    for (const k of [H.moat, H.bank, H.floe, ...H.gem, ...H.pair]) if (k) assert.ok(BLOCK_BY_KEY[k], `${planet}: ${k}`);
    const w = new World('tiefe-1', planet, { gen: s.state.meta.gen, deep: 0 }),
      h = find(w.gen, 'heart'),
      gem = BLOCKS[w.getBlock(h.x + 2, h.y + 3, h.z)]?.key;
    assert.deepEqual(h.mood, H.mood);
    assert.ok(H.gem.includes(gem), `${planet}: ${gem}`);
    let wet = 0,
      open = 0;
    for (let x = h.x - 28; x <= h.x + 28; x++)
      for (let z = h.z - 28; z <= h.z + 28; z++)
        for (let y = h.y - 18; y < h.y - 10; y++) {
          if (!FLUID[w.getBlock(x, y, z)]) continue;
          wet++;
          for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) if (!w.getBlock(x + a, y + b, z + c)) open++;
        }
    assert.ok(wet > 1000, `${planet}: Graben leer`);
    assert.equal(open, 0, `${planet}: offene Stellen`);
  }
});

test('Riesenkristalle: beide Arten kommen vor, sind fest, Truhen bleiben frei, und sie zerspringen ganz', () => {
  const w = s.state.world,
    big = id('bigcrystal'),
    rose = id('bigcrystal_rose'),
    kinds = { smooth: [], blocks: 0 };
  assert.equal(SOFT[big], 0);
  assert.equal(SHAPE_HIT[big].length, 1);
  for (let gx = -2; gx < 3; gx++)
    for (let gz = -2; gz < 3; gz++)
      for (let gy = -50; gy < -18; gy++) {
        const q = gen.deep.cell(gx, gy, gz);
        if (q?.kind !== 'giants') continue;
        q.ready();
        if (q.crystals.length) kinds.smooth.push(q);
        else kinds.blocks++;
      }
  assert.ok(kinds.smooth.length > 3 && kinds.blocks > 3, `${kinds.smooth.length} / ${kinds.blocks}`);
  const solid = (b) => b === big || b === rose;
  for (const q of kinds.smooth.slice(0, 3)) for (const c of q.crystals) for (const [x, y, z] of c.cells) assert.ok(solid(w.getBlock(q.x + x, q.y + y, q.z + z)));
  const site = kinds.smooth[0],
    at = (c) => c.cells.map(([x, y, z]) => [site.x + x, site.y + y, site.z + z]),
    whole = (c) => at(c).every((q) => solid(w.getBlock(...q)));
  const [a, b] = site.crystals.filter((c) => c.cells.length > 20),
    [x, y, z] = at(a)[10],
    others = site.crystals.filter((c) => c !== a);
  // von Hand
  mine({ x, y, z });
  assert.ok(at(a).every((q) => !w.getBlock(...q)), 'zerspringt ganz');
  assert.ok(others.every(whole), 'die anderen bleiben stehen');
  // Boden darunter weg
  const n = s.state.drops.size;
  s.host.setBlock(b.foot[0] + site.x, b.foot[1] + site.y, b.foot[2] + site.z, 0);
  assert.ok(at(b).every((q) => !w.getBlock(...q)), 'ohne Boden kein Kristall');
  assert.ok(crystalsAt(site, b.foot[0] + site.x, b.foot[1] + site.y, b.foot[2] + site.z).includes(b));
  // dort darf man danach bauen und wieder abbauen, ohne noch einmal Kristalle zu bekommen
  const drops = s.state.drops.size;
  s.host.setBlock(x, y, z, id('stone'));
  s.host.setBlock(x, y, z, 0);
  assert.equal(s.state.drops.size, drops);
  assert.ok(drops >= n);
});
