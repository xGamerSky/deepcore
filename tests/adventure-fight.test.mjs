/** Abenteuermodus, Nahkampf: Gegner setzen nach, wechseln sich ab und zielen vor; ein Schlag trifft vor allem einen */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, hostWorld } from './host-suite.mjs';
import { Player } from '../src/player/Player.js';
import * as R from '../src/adventure/Rules.js';

const X = 200,
  Z = 200,
  DT = 0.05;
/** ebenes Feld, der Held in der Mitte mit Blick nach Norden */
function field() {
  const s = hostWorld(fresh('99', 'adventure')),
    adv = s.host.adventure,
    w = s.state.world,
    Y = w.gen.surfaceTop(X, Z) + 1,
    stone = w.getBlock(X, Y - 1, Z);
  adv.populate = adv.towns.update = () => {};
  for (let x = -26; x <= 26; x++)
    for (let z = -26; z <= 26; z++) {
      w.setBlock(X + x, Y - 1, Z + z, stone);
      for (let h = 0; h < 6; h++) w.setBlock(X + x, Y + h, Z + z, 0);
    }
  const pl = s.pl;
  pl.p = [X + 0.5, Y, Z + 0.5];
  adv.hero(pl).hp = 1e9;
  pl.adv.safeTo = -9;
  const foe = (kind, x, z, level = R.MOBS[kind].from) => Object.assign(adv.spawn(kind, X + 0.5 + x, Y, Z + 0.5 + z, level), { target: pl.id });
  /** move(t): Bewegung des Helden in m/s; stop(): vorzeitig aufhören */
  const run = (secs, move = () => [0, 0], stop = () => false) => {
    for (let t = 0; t < secs && !stop(); t += DT) {
      const [vx, vz] = move(t);
      pl.p = [pl.p[0] + vx * DT, Y, pl.p[2] + vz * DT];
      s.run(DT);
    }
  };
  return { s, adv, pl, foe, run, Y };
}
const WALK = 5.2;

test('Rückwärtsgehen rettet nicht mehr, eine Rolle schon', () => {
  for (const k of ['goblin', 'orc', 'troll', 'skeleton', 'dragon']) {
    const count = (move, roll) => {
      const { s, adv, pl, foe, run } = field(),
        m = foe(k, 0, 7);
      let hits = 0,
        winds = 0,
        was = '';
      adv.hurt = () => adv.time >= pl.adv.safeTo && hits++;
      for (let i = 0; i < 9 / DT; i++) {
        if (roll && m.s === 'wind' && m.wait < 0.2) {
          pl.adv.stamina = 100;
          s.send({ t: 'hDodge' });
        }
        run(DT, move);
        if (m.s === 'wind' && was !== 'wind') winds++;
        was = m.s;
      }
      return [hits, winds];
    };
    // im Kampf geht es rückwärts nur langsam
    const [hits, winds] = count(() => [0, -WALK * R.FOOTWORK.back * R.FOOTWORK.swing]);
    assert.ok(winds >= 3 && hits >= winds * 0.7, `${k}: ${hits} Treffer bei ${winds} Angriffen`);
    const [rolled, tries] = count(() => [0, 0], true);
    assert.ok(tries >= 3 && rolled <= 1, `${k}: trotz Rolle ${rolled} Treffer bei ${tries} Angriffen`);
  }
});

test('Im Kampf ist der Held rückwärts und beim Zuschlagen langsamer, vorwärts nicht', () => {
  const { s, Y } = field(),
    cam = { position: { set() {} }, rotation: { set() {} } },
    pace = (axes, set, shift = false) => {
      const p = new Player(cam, s.state.world, () => []);
      p.setPosition({ x: X + 0.5, y: Y, z: Z + 0.5 });
      Object.assign(p, set);
      const input = { moveAxes: () => axes, isDown: (k) => shift && k === 'ShiftLeft', wasPressed: () => false };
      for (let i = 0; i < 60; i++) p.update(1 / 60, input);
      return Math.hypot(p.vel.x, p.vel.z);
    },
    near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.15, `${m}: ${a.toFixed(2)} statt ${b.toFixed(2)}`);
  near(pace([0, 1], {}), WALK, 'vorwärts');
  near(pace([0, -1], {}), WALK, 'rückwärts außerhalb des Kampfes und im Bergbau');
  near(pace([0, 1], { back: R.FOOTWORK.back }), WALK, 'vorwärts im Kampf');
  near(pace([1, 0], { back: R.FOOTWORK.back }), WALK, 'seitwärts im Kampf');
  near(pace([0, -1], { back: R.FOOTWORK.back }), WALK * R.FOOTWORK.back, 'rückwärts im Kampf');
  near(pace([0, 1], {}, true), 8.4, 'Sprint');
  near(pace([0, 1], { steady: true, slow: R.FOOTWORK.swing }, true), WALK * R.FOOTWORK.swing, 'beim Zuschlagen kein Sprint');
});

test('Langsamen Riesen kann man zur Seite ausweichen, solange man selbst nicht zuschlägt', () => {
  const { adv, foe, run } = field(),
    m = foe('golem', 0, 5);
  let hits = 0;
  adv.hurt = () => hits++;
  run(6, () => [0, 0], () => m.s === 'wind');
  assert.equal(m.s, 'wind');
  run(3, () => (m.wait < 0.6 ? [WALK, 0] : [0, 0]), () => m.s === 'hit');
  assert.equal(hits, 0);
});

test('Gruppen schlagen abwechselnd zu: höchstens zwei gleichzeitig, nie im selben Augenblick, und von mehreren Seiten', () => {
  const { adv, pl, foe, run } = field(),
    l = [-3, -1.5, 0, 1.5, 3].map((x) => foe('goblin', x, 9)),
    was = new Map(),
    starts = [];
  adv.hurt = () => {};
  let most = 0,
    wide = 0;
  for (let i = 0; i < 14 / DT; i++) {
    run(DT);
    most = Math.max(most, l.filter((m) => m.s === 'wind').length);
    for (const m of l) {
      if (m.s === 'wind' && was.get(m) !== 'wind') starts.push(adv.time);
      was.set(m, m.s);
    }
    const at = l.map((m) => Math.atan2(m.x - pl.p[0], m.z - pl.p[2])).sort((a, b) => a - b),
      gaps = at.map((a, j) => (j ? a - at[j - 1] : a + 6.283 - at.at(-1)));
    wide = Math.max(wide, 6.283 - Math.max(...gaps));
  }
  assert.ok(most <= R.ASSAULT.team && most >= 1, `${most} gleichzeitig`);
  assert.ok(starts.length > 10, `${starts.length} Angriffe in 14 Sekunden`);
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] > R.ASSAULT.gap - 0.06, `Abstand ${(starts[i] - starts[i - 1]).toFixed(2)}`);
  assert.ok(wide > 1.6, `sie stehen nur auf ${wide.toFixed(1)} rad verteilt`);
});

test('Wer nur davongeht, wird eingeholt (außer von Langsamen wie dem Schleim); ein Spurt hilft weiterhin', () => {
  for (const k of ['goblin', 'wolf', 'orc', 'skeleton', 'knight']) {
    const { adv, foe, run } = field(),
      m = foe(k, 0, 5);
    let hits = 0;
    adv.hurt = () => hits++;
    // im Kreis gehen, damit das Feld reicht
    run(12, (t) => [Math.cos(t * 0.5) * WALK * 0.8, -Math.sin(t * 0.5) * WALK * 0.8]);
    assert.ok(hits > 0 && m.target, `${k} holt niemanden ein`);
  }
  const { adv, pl, foe, run } = field(),
    m = foe('goblin', 0, 6);
  adv.hurt = () => assert.fail('beim Sprinten eingeholt');
  run(2.6, () => [0, -8.4]);
  assert.ok(Math.hypot(m.x - pl.p[0], m.z - pl.p[2]) > 8);
});

test('Schützen zielen vor: Geradeaus laufen reicht nicht, Haken schlagen schon', () => {
  const hits = (move) => {
    const { adv, foe, run } = field();
    let n = 0;
    adv.hurt = () => n++;
    for (const x of [-2, 2]) foe('archer', x, 13);
    for (let i = 0; i < 4; i++) run(3, (t) => move(t + i * 3));
    return n;
  };
  const line = hits((t) => [t % 6 < 3 ? WALK : -WALK, 0]),
    zigzag = hits((t) => [t % 0.9 < 0.45 ? 8.4 : -8.4, 0]);
  assert.ok(line >= 4, `geradeaus nur ${line} Treffer`);
  assert.ok(zigzag < line, `Haken ${zigzag}, geradeaus ${line}`);
});

test('Ein normaler Schlag trifft einen Gegner voll und streift andere nur, Fähigkeiten treffen alle', () => {
  const { s, adv, pl, foe, run } = field();
  adv.think = () => {};
  for (const [weapon, parts] of [['sword', [1, 0.3, 0]], ['heavy', [1, 0.5, 0.5]], ['dagger', [1, 0, 0]]]) {
    adv.mobs.clear();
    adv.hero(pl).gear.weapon = R.makeItem(() => 0.5, 1, { slot: 'weapon', weapon, rarity: 0 });
    const l = [0, -0.9, 0.95].map((x) => foe('goblin', x, 2)),
      got = new Map();
    adv.strike = (p, m, f, o) => got.set(m, { f, o });
    pl.adv.atkAt = -9;
    pl.adv.combo = 0;
    s.send({ t: 'hAttack', yaw: 0, pitch: 0 });
    const W = R.WEAPONS[weapon];
    assert.deepEqual(l.map((m) => +((got.get(m)?.f || 0) / W.dmg).toFixed(2)).sort((a, b) => b - a), parts, weapon);
    assert.equal(+(got.get(l[0]).f / W.dmg).toFixed(2), 1, 'der Gegner in der Mitte bekommt den vollen Schlag');
    for (const m of l.slice(1)) if (got.has(m)) assert.ok(!got.get(m).o.push && !got.get(m).o.dot && !got.get(m).o.breaks, 'gestreift: kein Stoß');
  }
  // Wirbel: alle drei, einer voll, die anderen zum Teil
  adv.hero(pl).gear.weapon = R.makeItem(() => 0.5, 1, { slot: 'weapon', weapon: 'sword', rarity: 0 });
  const f = [];
  adv.strike = (p, m, k) => f.push(+(k / R.WEAPONS.sword.special.dmg).toFixed(2));
  pl.adv.stamina = 100;
  s.send({ t: 'hSpecial', yaw: 0, pitch: 0 });
  assert.deepEqual(f, [1, R.CLEAVE, R.CLEAVE]);
  run(DT);
});

test('Wer ausholt, lässt sich nicht wegstoßen; die Schwere Klinge unterbricht nur ab und zu', () => {
  const { adv, pl, foe } = field(),
    m = foe('orc', 0, 2, 40);
  Object.assign(m, { s: 'wind', wait: 0.5 });
  adv.strike(pl, m, 0.01, { push: 3, dir: [0, 1] });
  assert.equal(m.vz, 0);
  assert.equal(m.s, 'wind');
  adv.strike(pl, m, 0.01, { push: 7, dir: [0, 1], breaks: true });
  assert.notEqual(m.s, 'wind', 'unterbrochen');
  Object.assign(m, { s: 'wind', wait: 0.5 });
  adv.strike(pl, m, 0.01, { push: 7, dir: [0, 1], breaks: true });
  assert.equal(m.s, 'wind', 'gleich danach ist er darauf gefasst');
  adv.time += 5;
  adv.strike(pl, m, 0.01, { push: 7, dir: [0, 1], breaks: true });
  assert.notEqual(m.s, 'wind');
});

/** Held mit dieser Waffe am Rand des Feldes, die Monster stehen still */
function range(weapon, still = true) {
  const f = field(),
    h = f.adv.hero(f.pl);
  if (still) f.adv.think = () => {};
  h.level = 10;
  h.gear.weapon = R.makeItem(() => 0.5, 10, { slot: 'weapon', weapon, rarity: 0 });
  f.pl.p[2] -= 20;
  const at = (kind, z, x = 0) => Object.assign(f.foe(kind, x, z - 20), { target: null });
  return { ...f, at };
}

test('Waffen und ihre Fähigkeiten treffen nur bis zu ihrer Reichweite', () => {
  for (const weapon of R.WEAPON_KEYS) {
    const W = R.WEAPONS[weapon],
      kinds = W.shot ? ['hAttack', 'hSkill', 'hUlt'] : ['hAttack', 'hSpecial'];
    for (const t of kinds)
      for (const near of [true, false]) {
        const { s, adv, pl, at, run } = range(weapon),
          reach = t === 'hSpecial' ? W.special.range : W.range,
          // hinter der Reichweite noch der Umkreis von Meteor und Feuerkugel
          d = near ? reach - 0.5 : reach + (W.shot ? 7 : 1),
          m = at('goblin', d),
          aim = { yaw: 0, pitch: Math.atan2(1.5 - R.bodyOf(m).h * 0.5, d) };
        let hits = 0;
        adv.strike = () => hits++;
        Object.assign(pl, aim);
        Object.assign(pl.adv, { stamina: 100, skillAt: -99, ultAt: -99, specAt: -99, atkAt: -99 });
        s.send({ t, ...aim });
        run(3);
        assert.equal(hits > 0, near, `${weapon} ${t} auf ${d.toFixed(1)} m: ${hits} Treffer`);
      }
  }
});

test('Ein Treffer aus der Ferne ruft die ganze Gruppe herbei, aber niemanden hinter einer Mauer', () => {
  const { s, adv, pl, at, Y } = range('bow'),
    hit = at('goblin', 18),
    mates = [at('goblin', 20, -4), at('archer', 21, 4)],
    away = at('goblin', 18, 16),
    calm = at(R.MONSTERS.find((k) => R.MOBS[k].temper === 'calm') || 'goblin', 18, 20),
    hidden = at('goblin', 26);
  for (let x = -26; x <= 26; x++) for (let h = 0; h < 5; h++) s.state.world.setBlock(X + x, Y + h, Z + 4, s.state.world.getBlock(X, Y - 1, Z));
  adv.strike(pl, hit, 0.01, { dir: [0, 1] });
  for (const m of [hit, ...mates]) assert.equal(m.target, pl.id, m.k);
  for (const m of [away, calm, hidden]) assert.equal(m.target, null, 'zu weit weg oder hinter der Mauer');
});

test('Wer aus der Ferne getroffen wird, stürmt los und ist schneller da; Endgegner auch', () => {
  for (const e of [0, 2]) {
    const time = (shot) => {
      const { adv, pl, run } = range('bow', false),
        m = Object.assign(adv.spawn('orc', pl.p[0], pl.p[1], pl.p[2] + 18, 10, e), { target: pl.id });
      if (e) adv.bossMove = () => false;
      adv.hurt = () => {};
      if (shot) adv.strike(pl, m, 0.0001, { dir: [0, 1] });
      let t = 0;
      while (m.s !== 'wind' && t < 12) run(DT, undefined, () => ((t += DT), false));
      return t;
    };
    const calm = time(false),
      fast = time(true);
    assert.ok(fast < calm - 0.3, `Rang ${e}: ${fast.toFixed(1)} s statt ${calm.toFixed(1)} s`);
  }
});

test('Der dritte Schwertschlag in Folge unterbricht Gegner beim Ausholen', () => {
  const { s, adv, pl, at, run } = range('sword'),
    m = at('orc', 2);
  m.max = m.hp = 1e9;
  const every = R.heroStats(adv.hero(pl)).every;
  for (let i = 1; i <= 3; i++) {
    Object.assign(m, { s: 'wind', wait: 0.5, x: pl.p[0], z: pl.p[2] + 2, vx: 0, vz: 0 });
    s.send({ t: 'hAttack', yaw: 0, pitch: 0 });
    assert.equal(m.s === 'wind', i < 3, `Schlag ${i}`);
    run(every);
  }
});