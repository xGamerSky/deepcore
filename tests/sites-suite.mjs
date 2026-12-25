/**
 * Orte an der Oberfläche: selten genug, dicht, erreichbar – und Tauschhandel ohne Schlupfloch.
 * Auf zwei Testdateien verteilt, damit die Planeten gleichzeitig geprüft werden.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TerrainGenerator } from '../src/world/TerrainGenerator.js';
import { BLOCKS, FLUID, SOLID, RESOURCES, resourceValue } from '../src/world/BlockRegistry.js';
import { SIZES } from '../src/world/Sites.js';
import { offersOf, onResident, residentState, residentKey, PER_ROUND } from '../src/multiplayer/Residents.js';
import { onPower, onSong, onBridge, lockedAt, STARTERS } from '../src/multiplayer/SitePower.js';

/** Blöcke der Umgebung eines Orts, Chunks werden nur einmal erzeugt */
function reader(g) {
  const chunks = new Map();
  return (x, y, z) => {
    const c = [x, y, z].map((v) => Math.floor(v / 16)),
      k = c.join();
    let d = chunks.get(k);
    if (!d) chunks.set(k, (d = g.generateChunk(...c)));
    return d[(x & 15) + (z & 15) * 16 + (y & 15) * 256];
  };
}
const oneEach = (g) => {
  const out = [];
  for (const [size, dist] of [['large', 6000], ['medium', 2500], ['small', 900]]) {
    const seen = new Map();
    for (const { site } of g.sites.around(size, 0, 0, dist)) {
      const k = site.kind + (size === 'large' ? Math.abs((Math.floor(site.x / SIZES.large.cell) + 2 * Math.floor(site.z / SIZES.large.cell)) % 3) : '');
      if (!seen.has(k)) seen.set(k, site);
    }
    out.push(...[...seen.values()].map((s) => s.ready()));
  }
  return out;
};

export function siteTests(planets) {
  const gens = planets.flatMap((planet) => ['99', 'abc'].map((seed) => new TerrainGenerator(seed, planet, { gen: planet === 'terra' ? 9 : 8 })));

  test('Orte stehen nicht an jeder Ecke und nie nebeneinander', () => {
    for (const g of gens)
      for (const [size, dist, least, typical] of [['large', 9000, 1100, 2000], ['medium', 4000, 270, 550], ['small', 1500, 60, 150]]) {
        const l = g.sites.around(size, 0, 0, dist).map((q) => q.site);
        const near = l.map((a) => Math.min(...l.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.z - b.z)))).sort((a, b) => a - b);
        assert.ok(l.length > 15, `${size}: nur ${l.length}`);
        assert.ok(near[0] >= least, `${size}: zwei Orte nur ${Math.round(near[0])} m auseinander`);
        assert.ok(near[near.length >> 1] >= typical, `${size}: meist nur ${Math.round(near[near.length >> 1])} m`);
        for (const s of l) assert.ok(g.baseEdge(s.x, s.z) >= SIZES[size].base - 100, `${s.name} zu nah an der Basis`);
      }
  });

  test('Aus keinem Ort läuft Lava aus, und jeder größere hat eine Truhe', () => {
    for (const g of gens)
      for (const s of oneEach(g)) {
        const at = reader(g),
          r = s.r + 5;
        let chests = 0;
        for (let x = s.x - r; x <= s.x + r; x++)
          for (let z = s.z - r; z <= s.z + r; z++)
            for (let y = s.y - (s.kind === 'sunken' ? 19 : 13); y <= s.y + s.high + 3; y++) {
              const id = at(x, y, z);
              if (BLOCKS[id].key === 'treasure') chests++;
              if (!FLUID[id]) continue;
              for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]])
                assert.ok(at(x + i, y + j, z + k) || (!j && FLUID[at(x + i, y - 1, z + k)]), `${s.name}: ${BLOCKS[id].name} läuft bei ${x - s.x},${y - s.y},${z - s.z} aus`);
            }
        if (s.size !== 'small') assert.ok(chests > 0, `${s.name} ohne Truhe`);
        if (s.hoard) assert.equal(BLOCKS[at(s.hoard.x, s.hoard.y, s.hoard.z)].key, 'treasure');
        const w = s.resident;
        if (w) assert.ok(SOLID[at(Math.floor(w.x), w.y - 1, Math.floor(w.z))] && !at(Math.floor(w.x), w.y, Math.floor(w.z)) && !at(Math.floor(w.x), w.y + 1, Math.floor(w.z)), `${s.name}: Bewohner steckt fest`);
      }
  });

  /** Kommt man von außen zu Fuß bis kurz vor den Punkt? */
  function walkTo(g, s, at, goal, from) {
        const free = (x, y, z) => !SOLID[at(x, y, z)] && !FLUID[at(x, y, z)];
        const R = s.r + 8,
          key = (x, y, z) => `${x},${y},${z}`,
          start = from ? [from] : [];
        if (!from) for (let i = -R; i <= R; i += 6) for (const [x, z] of [[s.x + i, s.z - R], [s.x + i, s.z + R], [s.x - R, s.z + i], [s.x + R, s.z + i]]) start.push([x, g.surfaceTop(x, z) + 1, z]);
        const seen = new Set(start.map((p) => key(...p))),
          q = start.filter((p) => free(...p));
        let ok = false;
        while (q.length && !ok) {
          const [x, y, z] = q.pop();
          ok = Math.hypot(x - goal.x, y - goal.y, z - goal.z) < 3.2;
          for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
            for (const j of [1, 0, -1, -2, -3]) {
              const [a, b, c] = [x + i, y + j, z + k];
              if (Math.abs(a - s.x) > R + 1 || Math.abs(c - s.z) > R + 1 || seen.has(key(a, b, c))) continue;
              if (!free(a, b, c) || !free(a, b + 1, c) || !SOLID[at(a, b - 1, c)]) continue;
              if (j > 0 && !free(x, y + 2, z)) continue;
              // beim Hinunterspringen muss auch der Weg dorthin frei sein
              if (j < 0 && !Array.from({ length: -j }, (_, n) => free(a, b + 2 + n, c)).every(Boolean)) continue;
              seen.add(key(a, b, c));
              q.push([a, b, c]);
            }
        }
    return ok;
  }

  if (planets.includes('glacius')) test('Schaltpult, Lampen und Mastlicht sind bekannt, bevor die Station berechnet ist', () => {
    const g = new TerrainGenerator('99', 'glacius', { gen: 8 }),
      s = g.sites.around('large', 0, 0, 6000)[0].site;
    assert.ok(s.plan && s.power && s.lamps.length > 10 && s.beacon);
  });

  test('Jede Haupttruhe ist zu Fuß erreichbar, in Stationen erst mit Strom', () => {
    for (const g of gens)
      for (const s of oneEach(g).filter((q) => q.hoard && !q.lifts && q.kind !== 'sunken')) {
        const raw = reader(g),
          where = `${s.name} bei ${s.x},${s.z}`;
        if (!s.power) {
          assert.ok(walkTo(g, s, raw, s.hoard), `${where}: Truhe nicht erreichbar`);
          continue;
        }
        assert.ok(walkTo(g, s, raw, s.power), `${where}: Schaltpult nicht erreichbar`);
        assert.ok(!walkTo(g, s, raw, s.hoard), `${where}: Schatzkammer steht offen`);
        const now = new Map();
        const at = (x, y, z) => now.get(`${x},${y},${z}`) ?? raw(x, y, z);
        const fails = [];
        const h = {
          cur: g.planet.key,
          state: { world: { gen: g, getBlock: at }, meta: {}, economy: { storage: { [STARTERS[0].key]: STARTERS[0].n } } },
          events: [],
          fail: (id, text) => fails.push(text),
          notice() {},
          setBlock: (x, y, z, id) => now.set(`${x},${y},${z}`, id),
        };
        const locked = () => lockedAt(h.state, h.cur, s.hoard.x, s.hoard.y, s.hoard.z),
          pl = { id: 'a', name: 'A', p: [s.power.x, s.power.y, s.power.z] };
        assert.ok(locked(), `${where}: Truhe nicht verriegelt`);
        // Burgen haben einen Hebel, der nichts kostet
        if (s.power.lever) fails.push('');
        else onPower(h, pl, { x: s.x, z: s.z, i: 1 });
        assert.ok(fails.length === 1 && locked(), 'ohne Brennstoff bleibt alles aus');
        onPower(h, { ...pl, p: [s.x + 40, s.y, s.z] }, { x: s.x, z: s.z, i: 0 });
        assert.ok(fails.length === 2 && locked(), 'aus der Ferne geht es nicht');
        onPower(h, pl, { x: s.x, z: s.z, i: 0 });
        onPower(h, pl, { x: s.x, z: s.z, i: 0 });
        assert.deepEqual([h.events, h.state.economy.storage], [[['pw', residentKey(h.cur, s)]], s.power.lever ? { [STARTERS[0].key]: STARTERS[0].n } : {}]);
        assert.ok(!locked() && now.size === s.power.on.length, `${where}: ${now.size} von ${s.power.on.length} Blöcken geschaltet`);
        assert.ok(walkTo(g, s, at, s.hoard), `${where}: Truhe trotz Strom nicht erreichbar`);
      }
  });

  /** Gerade so viel Host, wie die Orte brauchen */
  function fakeHost(g) {
    const raw = reader(g),
      now = new Map(),
      at = (x, y, z) => now.get(`${x},${y},${z}`) ?? raw(x, y, z);
    return { at, now, h: { cur: g.planet.key, state: { world: { gen: g, getBlock: at }, meta: {}, economy: { storage: {} } }, events: [], fail() {}, notice() {}, setBlock: (x, y, z, id) => now.set(`${x},${y},${z}`, id) } };
  }

  if (planets.includes('nexaris')) test('Kristallstadt: Lichtsäule frei, jede Insel erst über Lichtbrücken erreichbar', () => {
    for (const g of gens.filter((q) => q.planet.key === 'nexaris')) {
      const plan = new TerrainGenerator('neu', 'nexaris', { gen: 8 }).sites.around('large', 0, 0, 6000)[0].site;
      assert.ok(plan.plan && plan.lifts && plan.bridges.length === 3, 'Säule und Brücken sind vor dem Bauen bekannt');
      const s = oneEach(g).find((q) => q.lifts),
        { at, now, h } = fakeHost(g),
        [l] = s.lifts,
        X = Math.floor(l.x),
        Z = Math.floor(l.z);
      for (let y = l.y; y < l.top + 3; y++) for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) assert.ok(!SOLID[at(X + i, y, Z + k)], `Lichtsäule bei ${y - s.y} verbaut`);
      assert.ok(SOLID[at(X, l.y - 1, Z)] && SOLID[at(X, l.top - 1, Z + 2)]);
      const edge = [X, l.top, Z + 2];
      assert.ok(!walkTo(g, s, at, s.hoard, edge), 'ohne Brücke kommt man nicht hinüber');
      onBridge(h, { p: [s.x + 200, s.y, s.z] }, { x: s.x, z: s.z });
      assert.equal(now.size, 0, 'aus der Ferne entsteht keine Brücke');
      for (const b of s.bridges) for (const [x, y, z] of b.cells) onBridge(h, { p: [x, y + 1, z] }, { x: s.x, z: s.z });
      assert.ok(walkTo(g, s, at, s.hoard, edge), 'Schatz nicht erreichbar');
      for (const b of s.bridges) assert.ok(walkTo(g, s, at, b.b, edge), 'Insel nicht erreichbar');
    }
  });

  if (planets.includes('nexaris')) test('Steinkreis: Erst die richtige Melodie öffnet die Kammer', () => {
    for (const g of gens.filter((q) => q.planet.key === 'nexaris'))
      for (const { site } of g.sites.around('medium', 0, 0, 3500).filter((q) => q.site.kind === 'circle').slice(0, 4)) {
        const s = site.ready(),
          { at, h } = fakeHost(g),
          { seq, notes } = s.song,
          c = s.power.chest,
          pl = { id: 'a', name: 'A', p: [s.x, s.y + 1, s.z] },
          play = (n) => onSong(h, pl, { x: s.x, z: s.z, n }),
          locked = () => !!lockedAt(h.state, h.cur, c.x, c.y, c.z);
        assert.equal(BLOCKS[at(c.x, c.y, c.z)].key, 'treasure');
        assert.ok(seq.every((n, i) => notes[n] && n !== seq[i - 1]));
        assert.ok(walkTo(g, s, at, s.power) && !walkTo(g, s, at, c) && locked());
        seq.slice(1).forEach(play);
        play(99);
        onSong(h, { ...pl, p: [s.x + 60, s.y, s.z] }, { x: s.x, z: s.z, n: seq[0] });
        assert.ok(locked());
        seq.slice(0, 3).forEach(play);
        play(-1); // Vorspielen setzt zurück
        seq.slice(3).forEach(play);
        assert.ok(locked());
        seq.forEach(play);
        assert.ok(!locked() && walkTo(g, s, at, c), 'Kammer nicht erreichbar');
      }
  });

  test('Orte sind keine Goldgrube: Gebäude bestehen nicht aus wertvollem Erz', () => {
    for (const g of gens)
      for (const s of oneEach(g)) {
        let sum = 0;
        for (const l of s.chunks.values()) for (let i = 1; i < l.length; i += 3) if (BLOCKS[l[i]]?.type === 'ore') sum += resourceValue(BLOCKS[l[i]].drop);
        assert.ok(sum < 1.5e6, `${s.name}: Erz für ${Math.round(sum)} ¢`);
      }
  });

  test('Tauschhandel: echte Waren, begrenzte Menge, neue Runde nach der Wartezeit', () => {
    for (const g of gens) {
      const l = g.sites.around('medium', 0, 0, 4000).map((q) => q.site).filter((s) => s.resident);
      assert.ok(l.length > 10);
      for (const s of l) {
        assert.equal(offersOf(g.planet.key, s, 0).length, 3);
        for (const o of offersOf(g.planet.key, s, 0)) assert.ok(RESOURCES[o.give] && (RESOURCES[o.get] || o.get === 'energyCores') && o.n >= 1 && o.n <= 80 && o.m >= 1);
      }
    }
  });

  if (planets.includes('ignis')) test('Tauschhandel mit einem Bewohner', () => {
    const g = gens[0],
      homes = g.sites.around('medium', 0, 0, 4000).map((q) => q.site).filter((s) => s.resident);
    const site = homes[0],
      [o] = offersOf('ignis', site, 0),
      fails = [];
    const h = {
      cur: 'ignis',
      state: { world: { gen: g }, meta: {}, economy: { storage: { [o.give]: o.n * 10 }, energyCores: 0 } },
      events: [],
      fail: (id, text) => fails.push(text),
      notice() {},
    };
    const w = site.resident,
      msg = { x: site.x, z: site.z, i: 0, r: 0 };
    onResident(h, { id: 'a', name: 'A', p: [w.x + 30, w.y, w.z] }, msg);
    assert.equal(fails.length, 1, 'aus der Ferne geht es nicht');
    for (let i = 0; i < PER_ROUND + 2; i++) onResident(h, { id: 'a', name: 'A', p: [w.x, w.y, w.z] }, msg);
    const got = o.get === 'energyCores' ? h.state.economy.energyCores : h.state.economy.storage[o.get];
    assert.equal(got, o.m * PER_ROUND);
    assert.equal(h.state.economy.storage[o.give], o.n * (10 - PER_ROUND));
    assert.equal(h.events.length, PER_ROUND);
    const key = Object.keys(h.state.meta.residents)[0];
    assert.equal(residentState(h.state.meta, key, Date.now() + 26 * 60000).r, 1);
  });

  if (planets.includes('terra')) test('Terra: Orte gibt es nur in neuen Welten', () => {
    assert.equal(new TerrainGenerator('99', 'terra', { gen: 8 }).sites ?? null, null);
    assert.ok(new TerrainGenerator('99', 'terra', { gen: 9 }).sites);
  });

  if (planets.includes('terra')) test('Versunkener Tempel: Nur tauchend kommt man in die trockene Kammer', () => {
    for (const g of gens.filter((q) => q.planet.key === 'terra'))
      for (const s of oneEach(g).filter((q) => q.kind === 'sunken')) {
        const at = reader(g),
          wet = (x, y, z) => BLOCKS[at(x, y, z)].key === 'water',
          air = (x, y, z) => !SOLID[at(x, y, z)] && !FLUID[at(x, y, z)],
          surface = [];
        for (let x = s.x - 20; x <= s.x + 20; x++) for (let z = s.z - 20; z <= s.z + 20; z++) if (wet(x, s.y, z) && air(x, s.y + 1, z)) surface.push([x, s.y, z]);
        assert.ok(surface.length > 400, `See hat nur ${surface.length} Felder`);
        const seen = new Set(surface.map(String)),
          q = [...surface],
          pool = [];
        while (q.length) {
          const [x, y, z] = q.pop();
          if (y < s.y - 5 && air(x, y + 1, z) && air(x, y + 2, z)) pool.push([x, y + 1, z]);
          for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            const n = [x + i, y + j, z + k];
            if (!wet(...n) || seen.has(String(n))) continue;
            seen.add(String(n));
            q.push(n);
          }
        }
        assert.ok(pool.length, `${s.x},${s.z}: Becken nicht zu ertauchen`);
        assert.ok(pool.some((p) => walkTo(g, s, at, s.hoard, p)), `${s.x},${s.z}: Schatz vom Becken aus nicht erreichbar`);
        assert.ok(!walkTo(g, s, at, s.hoard), `${s.x},${s.z}: Kammer ist auch trocken zu erreichen`);
      }
  });
}
