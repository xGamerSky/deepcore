/** Vorago: der offene Schacht, seine Ringe, der Fluch und die Beschichtungen */
import { looseParts } from './model-parts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { TerrainGenerator } from '../src/world/TerrainGenerator.js';
import { BLOCKS, BLOCK_BY_KEY, SOLID, FLUID } from '../src/world/BlockRegistry.js';
import { PLANETS, planetByKey } from '../src/progression/PlanetManager.js';
import { COATINGS, MAX_HARD } from '../src/progression/Coatings.js';
import { CurseState, CURSE_RINGS } from '../src/world/AbyssCurse.js';
import { RELICS, RELIC_TIERS, RELIC_POWER, relicTier } from '../src/world/BuildParts.js';
import { hostWorld } from './host-suite.mjs';
import { relicFor } from '../src/world/AbyssGardens.js';
import { PITCH, tubeBlocked } from '../src/world/Abyss.js';
import { AbyssFall, FallState, fallLimit, firm, firmNear, pathNear } from '../src/world/AbyssFall.js';
import { ancientHomes } from '../src/world/AbyssAncients.js';
import { ABYSS_MODELS, ABYSS_NAMES, SHELF_LIFE, SHAFT_LIFE, BURROW_LIFE } from '../src/world/AbyssAnimals.js';

const gen = (seed = 'v1') => new TerrainGenerator(seed, 'vorago', { gen: 12, deep: 0 });
/** Blöcke lesen wie im Spiel: aus fertigen Chunks */
const reader = (g) => {
  const c = new Map();
  return (x, y, z) => {
    const [cx, cy, cz] = [x, y, z].map((v) => Math.floor(v / 16)),
      k = `${cx},${cy},${cz}`;
    if (!c.has(k)) c.set(k, g.generateChunk(cx, cy, cz));
    return c.get(k)[x - cx * 16 + (z - cz * 16) * 16 + (y - cy * 16) * 256];
  };
};

test('Härte und Beschichtungen gehen lückenlos weiter', () => {
  const all = PLANETS.flatMap((p) => p.layers.map((l) => l.hard));
  const v = planetByKey('vorago').layers;
  assert.equal(v[0].hard, planetByKey('nexaris').layers.at(-1).hard + 1);
  v.forEach((l, i) => assert.equal(l.hard, v[0].hard + i));
  v.slice(1).forEach((l, i) => assert.equal(l.from, v[i].to));
  assert.equal(Math.max(...all), MAX_HARD);
  // jede Beschichtung ist mit dem bezahlbar, was man vorher schon abbauen kann
  for (const c of COATINGS.slice(-9))
    for (const k of Object.keys(c.cost).filter((k) => k !== 'credits')) {
      const first = Math.min(...PLANETS.flatMap((p) => p.layers.filter((l) => l.base === k || [...l.ores, ...l.alt].some((o) => o[0] === k)).map((l) => l.hard)));
      assert.ok(first < c.hard, `${c.name}: ${k} erst ab Härte ${first}`);
    }
});

test('Der Schacht ist offen, sein Pfad führt durchgehend hinab', () => {
  const g = gen(),
    A = g.abyss,
    at = reader(g);
  assert.equal(new TerrainGenerator('v1', 'nexaris', { gen: 12, deep: 0 }).abyss, null);
  // Mitte frei (außer an Brücken und Zwischenböden), Umland fest
  let free = 0;
  for (let y = -40; y > -240; y -= 5) if (!SOLID[at(A.x, y, A.z)]) free++;
  assert.ok(free > 34, 'frei: ' + free);
  // eine Umrundung: überall steht ein begehbarer Rand
  let steps = 0;
  for (let i = 0; i < 90; i++) {
    const a = ((i + 0.5) / 90) * Math.PI * 2,
      y = -1 - PITCH * 4 - Math.floor((a / (Math.PI * 2)) * PITCH);
    let ok = false;
    for (let d = 440; d < 520 && !ok; d++) {
      const x = Math.round(A.x + Math.cos(a) * d),
        z = Math.round(A.z + Math.sin(a) * d);
      for (const j of [-1, 0, 1]) if (SOLID[at(x, y + j, z)] && !SOLID[at(x, y + j + 1, z)] && !SOLID[at(x, y + j + 2, z)]) ok = true;
    }
    if (ok) steps++;
  }
  assert.ok(steps > 84, 'Pfad: ' + steps);
});

test('Nichts schwebt über dem Loch, der Rand ist eben erreichbar', () => {
  const g = gen('v2'),
    A = g.abyss,
    at = reader(g);
  for (let a = 0; a < 6.28; a += 0.3)
    for (const d of [10, 200, 330, 440]) {
      const x = Math.round(A.x + Math.cos(a) * d),
        z = Math.round(A.z + Math.sin(a) * d);
      if (Math.abs(x - A.camp.x) < 6 && z > A.z) continue; // Steg und Kran
      for (let y = 0; y < 4; y++) assert.equal(at(x, y, z), 0, `${x},${y},${z}`);
    }
  assert.ok(A.camp.z - g.baseZ < 0 && g.baseZ - A.camp.z < 80, 'Lager liegt nahe der Basis');
});

test('Jede Ringgrenze hat einen Boden mit Loch, unten wartet die Kernkammer', () => {
  const g = gen(),
    A = g.abyss,
    at = reader(g);
  for (const r of A.rings.slice(0, -1)) {
    const column = (x, z) => {
      let n = 0;
      for (let y = -1 - r.to; y <= -r.to + 12; y++) if (SOLID[at(x, y, z)]) n++;
      return n;
    };
    assert.equal(column(Math.round(r.hx), Math.round(r.hz)), 0, r.key + ': Loch');
    assert.ok(column(Math.round(2 * A.x - r.hx), Math.round(2 * A.z - r.hz)) >= 3, r.key + ': Boden');
  }
  const heart = g.deep.big.find((b) => b.kind === 'heart');
  assert.deepEqual([heart.x, heart.z], [A.x, A.z]);
  for (let y = -24910; y > -24960; y--) assert.ok(!SOLID[at(A.x, y, A.z)], 'offen bis zum Herz: ' + y);
  // keine anderen Höhlen im Schacht
  for (let gy = -170; gy < -20; gy += 7) for (const { site } of g.deep.around(A.x, gy * 144, A.z, 120)) assert.ok(A.dist(site.x, site.z) > 560 || site === heart);
});

test('Gleicher Seed, gleicher Abgrund; Wasser läuft nirgends aus der Wand', () => {
  const [a, b] = [gen('v3'), gen('v3')];
  for (const [x, y, z] of [[3, -20, -3], [2, -200, -8], [-2, -420, -5]]) assert.deepEqual(a.generateChunk(x, y, z), b.generateChunk(x, y, z));
  const A = a.abyss,
    at = reader(a),
    lava = new Set(BLOCKS.filter((q) => q && FLUID[q.id] === FLUID[BLOCK_BY_KEY.lava.id]).map((q) => q.id));
  let firm = 0;
  for (let y = -3000; y > -3080; y -= 2)
    for (let i = 0; i < 40; i++) {
      // vom Schacht aus bis in die Wand: die ersten Blöcke dahinter sind fest
      const u = Math.cos(i * 0.157),
        v = Math.sin(i * 0.157);
      let d = 330,
        deep = 0;
      for (; d < 440 && deep < 2; d++) {
        const id = at(Math.round(A.x + u * d), y, Math.round(A.z + v * d));
        assert.ok(!lava.has(id), `Lava an der Wand: ${d} m, y ${y}`);
        if (SOLID[id]) deep++;
      }
      if (deep === 2) firm++;
    }
  // der Rest sind Höhleneingänge und der Weg, der hier in der Wand verläuft
  assert.ok(firm > 1360, 'feste Wand: ' + firm);
});

test('Jeder Ring hat seine eigene Weite, am Rand rund 1000 Blöcke, leere Chunks werden nicht angemeldet', () => {
  const g = gen(),
    A = g.abyss;
  for (const [D, want] of [[100, 1000], [1500, 1000], [4000, 780], [7000, 1010], [12000, 1280], [17000, 1080], [22000, 940]]) {
    let sum = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      let d = 300;
      while (d < 720 && A.dist(A.x + Math.cos(a) * d, 0) >= 0 && d < A.wall(A.x + Math.cos(a) * d, -1 - D, A.z + Math.sin(a) * d, d, A.base(D))) d++;
      sum += d;
    }
    assert.ok(Math.abs((sum / 24) * 2 - want) < 80, `Durchmesser in ${D} m: ${(sum / 12).toFixed(0)}`);
  }
  let blank = 0;
  for (let i = 0; i < 260; i++) {
    const [x, y, z] = [A.x + ((i * 97) % 900) - 450, -60 - i * 91, A.z + ((i * 53) % 900) - 450].map((v) => Math.floor(v / 16));
    if (!A.blank(x * 16, y * 16, z * 16)) continue;
    blank++;
    assert.ok(g.generateChunk(x, y, z).every((v) => !v), `leer: ${x},${y},${z}`);
  }
  assert.ok(blank > 60, 'leere Chunks: ' + blank);
});

test('Terrassen tragen Gärten, Relikte sind selten, aber vorhanden', () => {
  const A = gen().abyss;
  let shelves = 0;
  const found = {};
  for (let k = 0; k < 560; k += 1)
    for (const s of A.band(k)) {
      shelves++;
      if (k % 24) continue;
      s.ready();
      for (const l of s.chunks.values()) for (let i = 1; i < l.length; i += 3) if (BLOCKS[l[i]]?.key.startsWith('relic_')) found[BLOCKS[l[i]].key] = (found[BLOCKS[l[i]].key] || 0) + 1;
    }
  const n = Object.values(found).reduce((a, b) => a + b, 0);
  assert.ok(shelves > 5000, 'Terrassen: ' + shelves);
  assert.ok(n >= 6 && n < shelves / 24 / 6, 'Relikte: ' + n);
  for (const k of RELICS) assert.ok(BLOCK_BY_KEY[k].value > 1e5);
});

test('Fluch: Pfad und Pausen sind frei, schnelles Klettern nicht, Sprünge zählen nie', () => {
  const run = (v, s, ring = 4, suit = false, rank = 0, c = new CurseState(), y0 = -10000) => {
    let y = y0,
      top = 0;
    for (let t = 0; t < s; t += 0.05) top = Math.max(top, c.step(0.05, (y += v * 0.05), ring, suit, rank));
    return { top, c, y };
  };
  assert.equal(run(-30, 20).top, 0, 'Abstieg');
  assert.equal(run(0.7, 120).top, 0, 'den Pfad hinauf');
  const fast = run(5, 20);
  assert.ok(fast.top > 0.7 && fast.top <= CURSE_RINGS[4][1]);
  assert.ok(run(5, 20, 4, true).top < fast.top * 0.7, 'Anzug');
  assert.ok(run(3, 11, 4, false, 7).top < run(3, 11).top, 'Rang');
  assert.ok(run(5, 20, 0).top < fast.top, 'oben schwächer');
  // ausruhen heilt vollständig
  const rest = run(0, 14, 4, false, 0, fast.c, fast.y);
  assert.ok(rest.c.level < 0.01, 'nach der Pause: ' + rest.c.level);
  // Portal und Rückkehr
  const c = new CurseState();
  c.step(0.05, -12000, 4);
  for (let i = 0; i < 40; i++) c.step(0.05, -500, 4);
  assert.equal(c.level, 0);
});

test('Die Stadt umschließt den Abgrund, ohne dass sich Häuser überschneiden oder die Basis zubauen', () => {
  const g = gen('v4'),
    A = g.abyss,
    all = A.town.all(),
    half = (s) => (s.what === 'square' ? 11 : s.what === 'garden' ? 6 : Math.max(s.w, s.dp));
  assert.ok(all.length > 300, 'Bauplätze: ' + all.length);
  // rundherum: in jedem Zwölftel des Kreises stehen Häuser, auf der Seite der Basis weniger
  const part = Array(12).fill(0);
  for (const s of all) part[Math.floor(((Math.atan2(s.z - A.z, s.x - A.x) / (Math.PI * 2) + 1) % 1) * 12)]++;
  assert.ok(part.filter((n) => n > 15).length >= 10, part.join(' '));
  for (const s of all) assert.ok(!A.town.blocked(s.x, s.z), s.key);
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const [a, b] = [all[i], all[j]];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= half(a) + half(b) || Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)) > half(a) + half(b), `${a.key} ${b.key}`);
    }
  assert.ok(all.filter((s) => s.what === 'square').every((s) => (s.ready(), s.keepers.length === 2)), 'Händler auf jedem Platz');
});

test('Fünf besondere Orte, drei davon hüten ein einzigartiges Relikt', () => {
  const g = gen(),
    A = g.abyss,
    at = reader(g);
  assert.equal(A.marks.length, 5);
  const found = [];
  for (const m of A.marks) {
    m.ready();
    assert.equal(A.ringAt(-1 - m.y), m.ring);
    if (!m.relic) continue;
    const { x, y, z } = m.relic;
    found.push(BLOCKS[at(x, y, z)].key);
    assert.ok(SOLID[at(x, y - 1, z)], m.name + ': steht auf festem Grund');
  }
  assert.deepEqual(found.sort(), Object.keys(RELIC_POWER).sort());
});

test('Relikte in vier Stufen: je seltener, desto wertvoller, Einzigartiges erst in der Tiefe', () => {
  const A = gen().abyss,
    count = [0, 0, 0, 0],
    N = 200;
  const worth = RELIC_TIERS.map((t) => t.keys.map((k) => BLOCK_BY_KEY[k].value));
  assert.ok(Math.max(...worth[0]) < Math.min(...worth[1]) && Math.max(...worth[1]) < Math.min(...worth[2]) && Math.max(...worth[2]) < Math.min(...worth[3]));
  for (const ring of A.rings)
    for (let i = 0; i < N; i++) {
      const k = relicFor(ring, 0.01, (i + 0.5) / N),
        t = relicTier(k);
      count[t]++;
      assert.ok(BLOCK_BY_KEY[k] && (t < 3 || ring.i > 2), `${ring.key}: ${k}`);
    }
  assert.ok(count[1] > count[2] && count[0] > count[2] && count[2] > count[3] && count[3] > 0, count.join(' '));
  assert.equal(relicFor(A.rings[3], 0.5, 0.5), null);
});

test('Jeder Ring hat eigene Bewohner, alle tragen einen Namen', () => {
  const kinds = [...Object.values(SHELF_LIFE), ...Object.values(SHAFT_LIFE), BURROW_LIFE].flat().map(([id]) => id);
  for (const id of kinds) assert.ok(ABYSS_NAMES[id], id);
  assert.ok(new Set(kinds).size >= 34, 'Arten: ' + new Set(kinds).size);
  const life = Object.values(SHELF_LIFE).map((l) => l.map(([id]) => id).join());
  assert.equal(new Set(life).size, life.length);
});

test('Die Rohrpost endet auf Vorago bei 150 m, überall sonst nicht', () => {
  assert.equal(tubeBlocked('vorago', -100), false);
  assert.equal(tubeBlocked('vorago', -152), true);
  assert.equal(tubeBlocked('terra', -9000), false);
});

test('Postballon: bringt Rucksack und Kiste aus der Tiefe ins Lager und wird dabei verbraucht', () => {
  const s = hostWorld();
  s.state.meta.planet = 'vorago';
  const g = s.join(1),
    inv = g.game.playerState.inventory,
    store = s.state.economy.storage;
  Object.assign(inv, { stone: 12, balloon: 2 });
  s.host.players.get(g.id).loadout.upgrades = { pneumatic: 1 };
  s.at(4, -400, 4, g.id);
  // die Rohrpost kommt hier nicht durch
  g.send({ t: 'deposit', items: { stone: 5 }, remote: true });
  assert.ok(g.pull().some((m) => m.t === 'fail' && m.msg.includes('Postballon')));
  assert.equal(store.stone || 0, 0);
  g.send({ t: 'deposit', items: { stone: 12, balloon: 1 }, remote: true, balloon: true });
  assert.ok(g.pull().some((m) => m.t === 'fx' && m.k === 'balloon'));
  assert.deepEqual([inv.stone || 0, inv.balloon, store.stone, store.balloon], [0, 1, 12, undefined]);
  // Kiste
  s.state.chests.set('5,-401,4', { items: { stone: 7 }, by: 'x' });
  g.send({ t: 'chestShip', k: '5,-401,4' });
  assert.equal(store.stone, 12);
  g.send({ t: 'chestShip', k: '5,-401,4', balloon: true });
  g.pull();
  assert.deepEqual([inv.balloon || 0, store.stone], [0, 19]);
  // oben gilt wieder die Rohrpost, ein mitgeschickter Ballon wird nicht verbraucht
  Object.assign(inv, { stone: 3, balloon: 1 });
  s.at(4, 2, 4, g.id);
  g.send({ t: 'deposit', items: { stone: 3 }, remote: true, balloon: true });
  g.pull();
  assert.deepEqual([inv.balloon, store.stone], [1, 22]);
});

test('Große Plattformen, viele davon verbunden, und jeder Steg ist begehbar', () => {
  const g = gen('v5'),
    A = g.abyss,
    at = reader(g);
  let n = 0,
    wide = 0,
    links = 0,
    good = 0,
    tried = 0;
  for (let k = 0; k < 560; k += 7)
    for (const s of A.band(k)) {
      if (s.kind === 'link') {
        links++;
        if (links % 6) continue;
        tried++;
        // von Rand zu Rand laufen: überall Boden, Kopffreiheit und höchstens eine Stufe
        let y = null,
          ok = true;
        for (let i = 0; i <= s.len * 2 && ok; i++) {
          const [X, Y, Z] = s.at(i / 2 / s.len),
            [x, z] = [Math.round(X), Math.round(Z)];
          let top = Math.round(Y) + 2;
          while (top > Y - 3 && !SOLID[at(x, top, z)]) top--;
          ok = top > Y - 3 && !SOLID[at(x, top + 1, z)] && !SOLID[at(x, top + 2, z)] && (y === null || Math.abs(top - y) <= 1);
          y = top;
        }
        if (ok) good++;
      } else if (s.at !== 'floor') n++, (wide += 2 * s.reach);
    }
  assert.ok(wide / n > 48, 'Breite im Mittel: ' + wide / n);
  assert.ok(links > n * 0.4, `Stege: ${links} bei ${n} Plattformen`);
  // wo der freigehaltene Pfad eine Terrasse kreuzt, darf ein Steg an einer Stufe enden
  assert.ok(good >= tried * 0.97, `begehbar: ${good} von ${tried}`);
});

test('Kein Wesen hat lose Teile: Hals, Flügel und Hörner sitzen am Körper', () => {
  for (const [id, m] of Object.entries(ABYSS_MODELS)) if (!m.free) assert.deepEqual(looseParts(m), [], id);
});

test('Landschaften: jeder Ring hat eigene Länder mit begehbarem Boden, Riesen und Gärten', () => {
  const g = gen(),
    A = g.abyss,
    at = reader(g),
    seen = {};
  let ground = 0,
    tried = 0;
  for (let k = 1; k < 190; k++) {
    const L = A.lands.get(k);
    if (!L) continue;
    A.lands.plan(L);
    const o = (seen[L.ring.key] ||= { n: 0, giants: 0, gardens: 0 });
    o.n++;
    o.giants += L.giants.length;
    o.gardens += L.gardens.length;
    if (L.flip || k % 6) continue;
    // Stichprobe: Der errechnete Boden stimmt mit den Blöcken überein (abseits von Riesen und Gärten)
    for (let i = 0; i < 6; i++) {
      const R = L.R - L.deep * (0.3 + i * 0.06),
        a = L.a + (i / 6 - 0.5) * L.half,
        [x, z] = [Math.round(A.x + Math.cos(a) * R), Math.round(A.z + Math.sin(a) * R)],
        c = A.lands.top(L, x, z);
      if (!c || c.wet || L.plots.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 3)) continue;
      tried++;
      if (SOLID[at(x, c.y, z)] && !SOLID[at(x, c.y + 2, z)]) ground++;
    }
  }
  for (const r of A.rings) assert.ok(seen[r.key]?.n && seen[r.key].giants && seen[r.key].gardens, r.key + ' ' + JSON.stringify(seen[r.key]));
  assert.ok(tried > 20 && ground >= tried * 0.95, `Boden: ${ground} von ${tried}`);
});

test('Urwesen: in jedem Ring genau eines, bei allen Spielern am selben Ort und mit Platz ringsum', () => {
  for (const seed of ['abgrund-1', 'abgrund-2', 'abgrund-3']) {
    const make = () => ancientHomes(new TerrainGenerator(seed, 'vorago', { gen: 12, deep: 0 }).abyss),
      a = make(),
      b = make();
    assert.equal(a.length, 8, seed);
    assert.equal(new Set(a.map((q) => q.id)).size, 8);
    for (const [i, q] of a.entries()) {
      assert.deepEqual([q.x, q.y, q.z], [b[i].x, b[i].y, b[i].z]);
      assert.ok(q.free > q.size * 1.5, `${q.id} hat nur ${q.free} m Platz`);
      assert.ok(ABYSS_NAMES[q.id] && ABYSS_MODELS[q.id], q.id);
    }
  }
});

test('Unbekannte Tiefe: kurze Sprünge gehen, wer weiter fällt, wird zurückgeworfen; bekannte Tiefe ist frei', () => {
  const s = new FallState(),
    fall = (from, to, known, limit) => {
      s.reset();
      s.step(from, true, known, limit);
      for (let y = from; y >= to; y -= 0.5) if (s.step(y, false, known, limit)) return y;
      return null;
    };
  const n = fallLimit(0);
  assert.equal(fall(-100, -100 - n, 99, n), null);
  assert.ok(fall(-100, -400, 99, n) >= -100 - n - 1);
  // bis zur eigenen tiefsten Stelle trägt der Aufwind, darunter beginnt der Zähler
  assert.equal(fall(0, -600, 600, n), null);
  assert.ok(fall(0, -900, 600, n) < -600);
  // jede Landung zählt neu
  s.reset();
  for (let y = 0; y > -200; y -= 20) (assert.equal(s.step(y, false, -y, n), false), s.step(y, true, -y, n));
  // nie weit genug, um eine ganze Windung des Pfads zu überspringen
  for (let r = 0; r < 12; r++) assert.ok(fallLimit(r, true) < PITCH - 3);
  // der letzte Sprung in die Kernkammer ist frei
  assert.equal(fall(-24880, -24950, 24870, n), null);
});

test('Felstreppen: von jeder Windung führt eine hinab, auch durch die Zwischenböden, und man kann sie gehen', () => {
  const g = gen(),
    A = g.abyss;
  for (let n = 1; n < 620; n++) {
    const next = A.ringAt(n * PITCH + 95);
    if (next === A.ringAt(n * PITCH) && n * PITCH < 24740) assert.ok(A.steps.row(n).filter((s) => !s.open).length >= 2, 'Windung ' + n);
  }
  for (const r of A.rings.slice(0, -1)) assert.ok(A.steps.between(r.to - 5, r.to - 4).filter((s) => s.d1 > r.to).length >= 3, r.key);
  // Stichprobe: von unten nach oben durchlaufen
  const at = reader(g),
    TURN = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]],
    free = (x, y, z) => SOLID[at(x, y - 1, z)] && !SOLID[at(x, y, z)] && !SOLID[at(x, y + 1, z)];
  const some = [5, 40, 100, 180, 300, 430, 560].map((n) => A.steps.row(n)[1]).concat(A.rings.slice(0, -1).map((r) => A.steps.between(r.to - 5, r.to - 4).find((s) => s.d1 > r.to)));
  for (const s of some) {
    let i = s.e,
      y = -s.d1,
      n = 0;
    for (; y < -s.d0 && n < 99; n++) {
      const up = [(i + 7) % 8, (i + 1) % 8].find((j) => free(s.x + TURN[j][0], y + 1, s.z + TURN[j][1]));
      assert.notEqual(up, undefined, `${s.ring.key} ${s.d0}: Stufe ${n} fehlt`);
      i = up;
      y++;
    }
    assert.equal(y, -s.d0);
  }
});

test('Urwesen zu zweit: einer führt, der andere folgt, wer aufsteigt oder näher kommt, übernimmt', async () => {
  const { AncientShare, cleanShare, cleanStride } = await import('../src/world/AbyssShare.js');
  const pair = ['a', 'b'].map((id) => ({ id, a: { id: 'isleback', ring: { i: 2 }, v: {}, px: 0, py: 0, pz: 0, yaw: 0, walk: 0, since: 5 }, d: 40, ride: false, out: 0 }));
  for (const s of pair) {
    const other = pair.find((q) => q !== s);
    s.share = new AncientShare({
      net: { localId: s.id, sendToHost: (m) => (s.out++, other.share.take({ ...m, from: s.id }, [other.a])) },
      remotePlayers: { avatars: new Map([['x', { root: { position: { x: 0, y: 0, z: 0 } } }]]) },
    });
  }
  const [A, B] = pair;
  const run = (sec) => {
    for (let t = 0; t < sec; t += 0.05)
      for (const s of pair) {
        s.share.follow(s.a, 0.05, s.d, s.ride);
        if (s.a.led) s.share.pull(s.a, 0.05);
        else s.a.px += (s === A ? 1 : -1) * 0.05; // jeder würde es woandershin führen
      }
  };
  run(4);
  assert.deepEqual([A.a.led, B.a.led], [false, true], 'gleich nah: genau einer führt');
  assert.ok(Math.abs(A.a.px - B.a.px) < 0.6, 'beide sehen es an derselben Stelle');
  B.d = 20;
  run(2);
  assert.deepEqual([A.a.led, B.a.led], [true, false], 'der Nähere übernimmt');
  A.ride = true;
  run(2);
  assert.deepEqual([A.a.led, B.a.led], [false, true], 'der Reiter übernimmt');
  B.ride = true;
  B.d = 5;
  run(2);
  assert.deepEqual([A.a.led, B.a.led], [false, true], 'wer zuerst aufsteigt, lenkt weiter');
  // der Führende geht: nach kurzer Zeit übernimmt der andere
  A.share.g.net.sendToHost = () => {};
  B.ride = false;
  run(3);
  assert.equal(B.a.led, false);
  // allein wird nichts verschickt
  B.share.g.remotePlayers.avatars.clear();
  const before = B.out;
  run(2);
  assert.equal(B.out, before);
  for (const bad of [null, {}, { k: 2, d: 1, s: [1, 2, 3] }, { k: 99, d: 1, s: [0, 0, 0, 0, 0, 0, 0] }, { k: 2, d: 1, s: [0, NaN, 0, 0, 0, 0, 0] }]) assert.equal(cleanShare(bad), null);
  assert.equal(cleanStride({ h: [1, 2, 3], s: [1, 2, 'x', 0, 0, 0] }), null);
  assert.ok(cleanStride({ h: [1, 2, 3], s: [1, 2, 3, 0, 0, 0] }));
});

test('Tiefe Orte halten Abstand zum Schacht und verschütten keine Felstreppe', async () => {
  const { readFileSync } = await import('node:fs');
  const [, far] = readFileSync(new URL('../src/world/deep/Deep.js', import.meta.url), 'utf8').match(/abyss\?\.dist\(x, z\) < (\d+)/) || [];
  const { REACH } = await import('../src/world/Abyss.js');
  if (REACH) assert.ok(+far > REACH + 60, `Abstand ${far} m, Schacht bis ${REACH} m`);
  else assert.ok(+far >= 770);
});

test('Rückwurf: nie in die Luft, und von einer einsamen Plattform trägt der Wind auf den Pfad', () => {
  const g = gen(),
    A = g.abyss,
    at = reader(g),
    real = (x, y, z) => SOLID[at(x, y, z)] === 1;
  // einsame Plattform 5 × 5 mitten im Schacht, Boden bei y = -901
  const [X, Z] = [Math.floor(A.x), Math.floor(A.z)],
    w = { gen: g, isSolid: (x, y, z) => (Math.hypot(x - X, z - Z) < 60 ? y === -901 && Math.abs(x - X) < 3 && Math.abs(z - Z) < 3 : real(x, y, z)) };
  assert.ok(firm(w, X + 0.5, -900, Z + 0.5));
  // knapp neben der Kante: zählt nicht als Halt, der Rückwurf sucht den Boden daneben
  assert.ok(!firm(w, X + 3.2, -900, Z + 0.5));
  assert.deepEqual(firmNear(w, [X + 3.2, -900, Z + 0.5]), [X + 2.5, -900, Z + 0.5]);
  assert.equal(firmNear(w, [X + 40, -900, Z]), null);

  const P = { pos: { x: X + 2.5, y: -900, z: Z + 0.5 }, vel: { set() {} }, setPosition: (q) => ((P.pos = { x: q.x, y: q.y, z: q.z }), (P.yaw = q.yaw)), onGround: true },
    quiet = { flash() {}, hiss() {} },
    game = { player: P, playerState: {}, state: { world: w }, ui: { toast() {} } },
    F = new AbyssFall(game, quiet);
  F.show = () => {};
  const jump = () => {
    P.onGround = true;
    F.update(0.05, A.rings[1], 0);
    // über die Kante gerannt: noch einmal „Boden“, obwohl schon nichts mehr darunter ist
    P.pos.x = X + 3.2;
    F.update(0.05, A.rings[1], 0);
    P.onGround = false;
    for (let i = 0; i < 200; i++) {
      P.pos.y -= 0.5;
      if (F.update(0.05, A.rings[1], 0)) return true;
    }
    return false;
  };
  assert.ok(jump());
  assert.ok(firm(w, P.pos.x, P.pos.y - 0.1, P.pos.z), 'steht wieder auf der Plattform');
  assert.ok(F.spot(P.pos), 'E bietet den Pfad an');
  assert.equal(F.spot({ x: X + 90, y: -900, z: Z }), null, 'nur in der Nähe');
  assert.ok(jump() && Math.abs(P.pos.y + 900) < 1);
  assert.ok(jump(), 'beim dritten Mal');
  assert.ok(A.dist(P.pos.x, P.pos.z) > 200 && firm(w, P.pos.x, P.pos.y - 0.1, P.pos.z), 'steht auf dem Pfad');
  // ohne jede gemerkte Stelle geht es ebenfalls auf den Pfad statt endlos weiter
  const G = new AbyssFall({ ...game, playerState: {} }, quiet);
  G.show = () => {};
  P.pos = { x: X + 30, y: -1500, z: Z };
  P.onGround = false;
  let n = 0;
  while (!G.update(0.05, A.rings[1], 0) && n++ < 200) P.pos.y -= 0.5;
  assert.ok(n < 200 && firm(w, P.pos.x, P.pos.y - 0.1, P.pos.z));
  // aus jeder Tiefe gibt es einen Pfad mit Treppe, nie tiefer als man schon war
  for (let d = 30; d < 24900; d += 311) {
    const q = pathNear(w, A, [A.x + 200, -d, A.z]);
    assert.ok(q && -q.at[1] <= d + 3, 'Tiefe ' + d);
  }
});

test('Reiten: Heimreise und Teleport holen einen vom Tier herunter', async () => {
  const { Player } = await import('../src/player/Player.js');
  const world = { getBlock: () => 0, isSolid: () => false, fluidAt: () => 0 },
    part = () => ({ set() {} }),
    p = new Player({ position: part(), rotation: part() }, world, () => []);
  p.mount = [10, -700, 10];
  p.setPosition({ x: 1, y: 2, z: 3 });
  assert.equal(p.mount, null);
  assert.deepEqual([p.pos.x, p.pos.y, p.pos.z], [1, 2, 3]);
});
