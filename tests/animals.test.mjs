/** Tiere: bleiben hinter Zäunen und Wänden, auch bei schwacher Bildrate und schnellem Lauf */
import test from 'node:test';
import assert from 'node:assert/strict';
import { AnimalBody } from '../src/world/AnimalBody.js';
import { BLOCK_BY_KEY } from '../src/world/BlockRegistry.js';
import { MODELS } from '../src/world/AnimalModels.js';
import { looseParts } from './model-parts.mjs';

const id = (k) => BLOCK_BY_KEY[k].id;
const FENCE = Object.keys(BLOCK_BY_KEY).find((k) => BLOCK_BY_KEY[k].join === 'fence' && BLOCK_BY_KEY[k].drop === k);

/** Ebene Welt (Boden bei y = 0) mit gesetzten Blöcken */
function flat() {
  const m = new Map(),
    k = (x, y, z) => `${x},${y},${z}`;
  const world = {
    gen: { inBounds: () => true },
    hasChunkAt: () => true,
    fluidAt: () => 0,
    getBlock: (x, y, z) => m.get(k(x, y, z)) ?? (y <= 0 ? id('stone') : 0),
  };
  const body = new AnimalBody({ chunks: { world }, env: null, machines: null });
  body.begin();
  return { body, set: (x, y, z, key) => m.set(k(x, y, z), key ? id(key) : 0) };
}
/** Kasten von (0,0) bis (n,n) */
const ring = (w, n, key, h = 1) => {
  for (let i = 0; i <= n; i++) for (const [x, z] of [[i, 0], [i, n], [0, i], [n, i]]) for (let y = 1; y <= h; y++) w.set(x, y, z, key);
};
const SIZES = { klein: { r: 0.35, h: 1, foot: 0.31, wide: 0.41 }, mittel: { r: 0.75, h: 2, foot: 0.52, wide: 0.88 }, gross: { r: 1.4, h: 3, foot: 0.98, wide: 1.65 } };

/** läuft wild in alle Richtungen; liefert die äußerste Stelle */
function rush(w, s, { x = 6, z = 6, steps = 6000, seed = 7 } = {}) {
  const a = { x, y: 1, z, base: 1, vy: 0 };
  let q = seed,
    dir = 0;
  const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const out = { lo: Infinity, hi: -Infinity, way: 0 };
  for (let i = 0; i < steps; i++) {
    if (i % 25 === 0) dir = rnd() * 6.283;
    const dt = [0.016, 0.033, 0.1][i % 3],
      v = [1.2, 4, 28][(i >> 5) % 3];
    if (!a.vy)
      for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
        const nx = a.x + Math.sin(dir + turn) * v * dt,
          nz = a.z + Math.cos(dir + turn) * v * dt,
          to = w.body.step(a, nx, nz, s);
        if (to === null) continue;
        out.way += Math.hypot(nx - a.x, nz - a.z);
        w.body.move(a, nx, nz, to, dt);
        break;
      }
    w.body.settle(a, s, dt);
    out.lo = Math.min(out.lo, a.x, a.z);
    out.hi = Math.max(out.hi, a.x, a.z);
  }
  return out;
}

for (const [name, s] of Object.entries(SIZES)) {
  test(`Zaun hält ein Tier auf (${name}), auch neben einer Erhöhung`, () => {
    const w = flat();
    ring(w, 12, FENCE);
    for (const [x, z] of [[1, 5], [1, 6], [2, 5], [11, 8], [6, 11]]) w.set(x, 1, z, 'stone');
    const r = rush(w, s);
    assert.ok(r.lo > 1 && r.hi < 12, `${r.lo.toFixed(2)} … ${r.hi.toFixed(2)}`);
    assert.ok(r.way > 50, 'es bewegt sich im Gehege');
  });
  test(`Keine Wand wird durchquert (${name})`, () => {
    const w = flat();
    ring(w, 12, 'stone', 3);
    const r = rush(w, s, { seed: 11 });
    assert.ok(r.lo > 1 && r.hi < 12, `${r.lo.toFixed(2)} … ${r.hi.toFixed(2)}`);
    assert.ok(r.way > 50);
  });
}

test('Eingebautes Tier weicht nicht durch die Wand aus', () => {
  const w = flat();
  ring(w, 4, FENCE);
  const a = { x: 1.5, y: 1, z: 1.5, base: 1 };
  w.set(1, 1, 1, 'stone');
  w.body.settle(a, SIZES.klein, 0.05);
  assert.ok(a.x > 1 && a.x < 4 && a.z > 1 && a.z < 4 && !(a.x < 2 && a.z < 2 && a.y < 2), JSON.stringify(a));
});

test('Geschlossene Türen halten auf, offene nicht', () => {
  const w = flat();
  const doors = Object.values(BLOCK_BY_KEY).filter((b) => b.shape === 'door');
  const shut = doors.find((b) => !b.open),
    open = doors.find((b) => b.open);
  w.set(3, 1, 3, shut.key);
  assert.equal(w.body.cell(3, 1, 3), 1);
  w.set(3, 1, 3, open.key);
  assert.equal(w.body.cell(3, 1, 3), 0);
});

test('Schräg vor einer Tür stellt sich ein Tier mittig und kommt durch', () => {
  const w = flat(),
    s = { r: 0.35, h: 1, foot: 0.3 };
  for (let x = 0; x < 12; x++) for (const y of [1, 2]) w.set(x, y, 5, 'stone');
  for (const y of [1, 2]) w.set(6, y, 5, null);
  for (const start of [6.02, 6.5, 6.97]) {
    const a = { x: start, y: 1, z: 3.5, base: 1, vy: 0 };
    for (let i = 0; i < 120; i++) {
      const next = w.body.step(a, a.x, a.z + 0.06, s) !== null ? [a.x, a.z + 0.06] : w.body.center(a, 0, 1, 0.06);
      const to = next && w.body.step(a, next[0], next[1], s);
      if (to != null) w.body.move(a, next[0], next[1], to, 0.016);
    }
    assert.ok(a.z > 7, `Start ${start}: z = ${a.z.toFixed(2)}`);
  }
  assert.equal(w.body.center({ x: 3.2, y: 1, z: 4.4, base: 1 }, 0, 1, 0.1), null, 'vor einer Wand kein Seitenschritt');
});

test('Schnauze und Schwanz ragen nicht in Stämme', () => {
  const R = { front: { len: 1.2, w: 0.2, lo: 0.6, hi: 1.5 }, back: { len: 0.7, w: 0.05, lo: 0.6, hi: 1 } };
  const settle = (w, a) => {
    for (let i = 0; i < 200; i++) w.body.tuck(a, R, false, 0.03);
    return w.body.inside(a, a.yaw, a.tuck, R);
  };
  const w = flat();
  for (const y of [1, 2, 3]) w.set(5, y, 5, 'oak_log');
  // yaw 0 = Blick nach -z: der Stamm steht 0,8 m vor der Mitte, die Schnauze reicht 1,2 m weit
  const a = { x: 5.5, y: 1, z: 6.8, yaw: 0 };
  assert.ok(w.body.inside(a, 0, 0, R) > 0);
  assert.equal(settle(w, a), 0);
  assert.ok(a.tuck > 0.3 && a.tuck < 0.7, `rückt zurück: ${a.tuck}`);
  // freies Feld: nichts verschiebt sich
  const b = { x: 20, y: 1, z: 20, yaw: 1 };
  assert.equal(settle(w, b), 0);
  assert.equal(b.tuck, 0);
  // quer im schmalen Gang: dreht sich in Gangrichtung
  const g = flat();
  for (let z = 0; z < 14; z++) for (const x of [4, 6]) for (const y of [1, 2]) g.set(x, y, z, 'stone');
  const c = { x: 5.5, y: 1, z: 7, yaw: 1.2 };
  assert.equal(settle(g, c), 0);
});

// ---- Laufen (AnimalWalk, Companion): ganze Tierwelt ohne Grafik ----
const { Animals, SPECIES, bodyRadius } = await import('../src/world/Animals.js');
const { Crowd } = await import('../src/world/AnimalWalk.js');
const vec = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } });
const joint = () => ({ position: vec(), rotation: vec() });

function zoo(w, pet) {
  const g = { chunks: { world: w.body.world }, env: null, machines: null, player: { pos: vec(), yaw: 0 }, profile: { look: { tp: pet } }, remotePlayers: { avatars: new Map() } };
  const A = Object.create(Animals.prototype);
  Object.assign(A, { game: g, pets: new Map(), herds: [], voxHerds: new Map(), farm: null, crowd: new Crowd(), ground: new AnimalBody(g), cam: null });
  Object.defineProperty(A, 'world', { get: () => w.body.world });
  A.buildAnimal = () => ({ root: joint(), body: joint(), head: joint(), tail: joint(), legs: [], reach: { front: { len: 1.2, w: 0.2, lo: 0.3, hi: 0.9 }, back: { len: 1.2, w: 0.1, lo: 0.3, hi: 0.8 } } });
  A.disposeView = () => {};
  A.inRange = A.canStand = () => true;
  A.voxGround = () => 0;
  return A;
}
/** Zählt ruckartige Richtungswechsel des sichtbaren Modells (Ort, Drehung, Höhe) */
function shakes(A, path, seconds = 15, dt = 1 / 40) {
  let last = null,
    n = 0;
  for (let t = 0; t < seconds; t += dt) {
    A.game.player.pos.set(...path(t));
    A.ground.begin();
    A.gather();
    A.updatePets(dt);
    const r = A.pets.get('me').a.view.root;
    const p = [r.position.x, r.position.y, r.position.z, r.rotation.y];
    if (last && t > 1) {
      const v = p.map((q, i) => q - last.p[i]);
      v[3] = Math.atan2(Math.sin(v[3]), Math.cos(v[3]));
      if (last.v) {
        const u = last.v,
          a = Math.hypot(v[0], v[2]),
          b = Math.hypot(u[0], u[2]);
        if (a > 0.012 && b > 0.012 && a < 1.2 && v[0] * u[0] + v[2] * u[2] < -0.2 * a * b) n++;
        if (Math.abs(v[3]) > 0.012 && Math.abs(u[3]) > 0.012 && v[3] * u[3] < 0) n++;
      }
      last = { p, v };
    } else last = { p };
  }
  return n;
}

for (const pet of ['rabbit', 'fox', 'bear'])
  test(`Begleiter schüttelt sich nicht: Kreis, Wald, Treppe (${pet})`, () => {
    assert.ok(shakes(zoo(flat(), pet), (t) => [4 * Math.cos(t), 1, 4 * Math.sin(t)]) < 10, 'Kreis');
    const wood = flat();
    for (let x = -4; x < 60; x += 4) for (const z of [-5, 5, 9, -9]) for (let y = 1; y < 6; y++) wood.set(x + (Math.abs(z) % 3), y, z, 'stone');
    assert.ok(shakes(zoo(wood, pet), (t) => [t * 3.5, 1, Math.sin(t * 0.8) * 3]) < 10, 'Wald');
    const stairs = flat();
    for (let x = 4; x < 40; x++) for (let y = 1; y <= Math.min(12, x - 3); y++) for (let z = -1; z <= 2; z++) stairs.set(x, y, z, 'stone');
    const A = zoo(stairs, pet);
    assert.ok(shakes(A, (t) => { const x = Math.min(20, t * 2); return [x, 1 + Math.max(0, Math.min(12, Math.floor(x) - 3)), 0.5]; }) < 15, 'Treppe');
    assert.ok(A.pets.get('me').a.y > 11, 'kommt oben an');
  });

test('Tiere laufen nicht durcheinander hindurch', () => {
  const A = zoo(flat(), 'fox');
  const h = A.makeHerd('sheep', 5, 5, 0.37, true);
  h.active = true;
  for (const a of h.animals) a.view = A.buildAnimal();
  A.herds.push(h);
  const dt = 1 / 30;
  let way = 0;
  for (let t = 0; t < 40; t += dt) {
    A.game.player.pos.set(5 + 9 * Math.sin(t * 0.35), 1, 5 + 7 * Math.sin(t * 0.23));
    A.ground.begin();
    A.gather();
    const [x, z] = [h.animals[0].x, h.animals[0].z];
    A.updateHerd(h, dt, { x: 0, y: 0, z: 0 });
    A.updatePets(dt);
    way += Math.hypot(h.animals[0].x - x, h.animals[0].z - z);
    if (t < 3) continue;
    const all = [...h.animals.map((a) => [a, bodyRadius(h.sp)]), [A.pets.get('me').a, bodyRadius(SPECIES.fox)]];
    all.forEach(([a, r], i) => all.slice(0, i).forEach(([b, q]) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > (r + q) * 0.8, `Abstand bei ${t.toFixed(1)} s`)));
  }
  assert.ok(way > 3, 'die Herde bewegt sich');
});

test('Streift ein großes Tier eine Kante, springt es nicht, sondern rückt langsam weg', () => {
  const w = flat();
  for (let y = 1; y < 5; y++) w.set(0, y, 0, 'stone');
  const s = { r: 0.95, h: 1, foot: 0.86, wide: 1.1 };
  const a = { x: 1.45, y: 1, z: 0.5, base: 1, vy: 0 };
  let far = 0;
  for (let t = 0; t < 4; t += 0.025) {
    const x = a.x,
      z = a.z;
    w.body.ease(a, s, 0.025);
    w.body.settle(a, s, 0.025);
    far = Math.max(far, Math.hypot(a.x - x, a.z - z));
  }
  assert.ok(far < 0.05, `größter Schritt ${far.toFixed(2)} m`);
  assert.ok(w.body.fits(a.x, a.z, a.y, s), 'steht danach frei');
});

test('Volles Gehege: Tiere rücken auseinander', async () => {
  const { spread } = await import('../src/world/AnimalWalk.js');
  const w = flat();
  ring(w, 8, FENCE);
  const s = SIZES.mittel,
    C = new Crowd(),
    herd = Array.from({ length: 12 }, (_, i) => ({ x: 4.2 + (i % 3) * 0.3, y: 1, z: 4.2 + (i >> 2) * 0.2, base: 1, vy: 0, phase: i }));
  for (let t = 0; t < 25; t += 0.03) {
    C.begin();
    for (const a of herd) C.add(a, 0.7, 2);
    for (const a of herd) spread(a, C, 0.03, (x, z) => w.body.step(a, x, z, s), (x, z, to) => w.body.move(a, x, z, to, 0.03));
  }
  for (const a of herd) for (const b of herd) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1, 'Abstand');
  for (const a of herd) assert.ok(a.x > 1 && a.x < 8 && a.z > 1 && a.z < 8, 'bleibt im Gehege');
});

test('Breite Tiere warten vor einem zu schmalen Gang und kommen durch einen breiten mit', () => {
  for (const [wide, high, passes] of [[1, 3, false], [2, 2, false], [2, 3, true]]) {
    const w = flat();
    for (let x = 0; x <= 30; x++) for (let z = -6; z <= 8; z++) for (let y = 1; y <= 6; y++) if (!(z >= 0 && z < wide && y <= high)) w.set(x, y, z, 'stone');
    const A = zoo(w, 'elephant');
    let far = -99;
    for (let t = 0; t < 24; t += 1 / 30) {
      const x = t < 3 ? -6 : t < 13 ? Math.min(24, -6 + (t - 3) * 3) : Math.max(-6, 24 - (t - 13) * 3);
      A.game.player.pos.set(x, 1, wide / 2);
      A.ground.begin();
      A.gather();
      A.updatePets(1 / 30);
      const a = A.pets.get('me').a;
      far = Math.max(far, a.x);
      if (t > 23.9) assert.ok(Math.hypot(a.x - x, a.z - wide / 2) < 6, 'ist danach wieder beim Spieler');
    }
    assert.equal(far > 15, passes, `Gang ${wide}x${high}: kam bis ${far.toFixed(1)}`);
  }
});

test('Hohe Tiere ziehen unter einer niedrigen Decke den Kopf ein, die Giraffe wartet davor', async () => {
  const { stature, petSize, isBig } = await import('../src/world/Animals.js');
  for (const k of ['deer', 'zebra', 'camel', 'reindeer']) {
    assert.ok(stature(SPECIES[k]).top > 2 && stature(SPECIES[k]).low <= 2, k);
    assert.ok(!isBig(SPECIES[k]), `${k} kommt durch einen Gang von 1x2`);
  }
  assert.ok(isBig(SPECIES.giraffe) && petSize(SPECIES.giraffe).h === 4);
  const w = flat();
  for (let x = 0; x <= 30; x++) for (let z = -4; z <= 4; z++) for (let y = 1; y <= 5; y++) if (!(z === 0 && y <= 2)) w.set(x, y, z, 'stone');
  const A = zoo(w, 'deer');
  for (let t = 0; t < 10; t += 1 / 30) {
    A.game.player.pos.set(Math.min(18, -4 + t * 3), 1, 0.5);
    A.ground.begin();
    A.gather();
    A.updatePets(1 / 30);
  }
  const a = A.pets.get('me').a;
  assert.ok(a.x > 10, 'ist mit im Gang');
  assert.equal(a.room, 2);
  assert.ok(a.view.head.rotation.x < -0.3, 'Kopf ist gesenkt');
});

test('Kein Tier hat lose Teile: Kopf, Beine und Schwanz sitzen am Körper', () => {
  for (const [id, m] of Object.entries(MODELS)) assert.deepEqual(looseParts(m), [], id);
});
