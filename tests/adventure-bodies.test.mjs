/** Größe der Monster: Bild, Trefferfläche, Abstand und Reichweite müssen für jede Art und jeden Rang zusammenpassen */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import * as R from '../src/adventure/Rules.js';
import { MONSTER_MODELS } from '../src/adventure/MonsterModels.js';
import { WILD_MODELS } from '../src/adventure/MonsterWilds.js';
import { FAR_MODELS } from '../src/adventure/MonsterFar.js';

const MODELS = { ...MONSTER_MODELS, ...WILD_MODELS, ...FAR_MODELS };
const KINDS = R.MONSTERS,
  RANKS = [0, 1, 2],
  all = (f) => KINDS.forEach((k) => RANKS.forEach((e) => f(k, e, R.mobBody(k, e, R.MOBS[k].from), `${k} Rang ${e}`)));

class Net extends Emitter {
  constructor() {
    super();
    Object.assign(this, { localId: 'host', isHost: true, peers: new Map() });
  }
  sendTo() {}
  deliverLocal() {}
  broadcast() {}
}
const state = WorldState.create({ name: 'Test', seed: '99', hostName: 'Host', mode: 'adventure' });
const w = state.world,
  X = 200,
  Z = 200,
  Y = w.gen.surfaceTop(X, Z) + 1,
  STONE = w.getBlock(X, Y - 1, Z);
/** Halle mit ebenem Boden, 15 Blöcke hoch frei */
function setup() {
  const host = new HostManager({ state, net: new Net(), profile: { name: 'Host', profileId: 'p0' }, remotePlayers: { applyList() {} } });
  host.addPlayer('host', { profileId: 'p0', name: 'Host', loadout: {} });
  const pl = host.players.get('host'),
    adv = host.adventure;
  adv.populate = () => {};
  adv.towns.update = () => {};
  for (let x = -17; x <= 17; x++)
    for (let z = -17; z <= 17; z++) {
      w.setBlock(X + x, Y - 1, Z + z, STONE);
      for (let h = 0; h < 15; h++) w.setBlock(X + x, Y + h, Z + z, 0);
    }
  pl.p = [X + 0.5, Y, Z + 0.5];
  adv.hero(pl);
  pl.adv.safeTo = 0;
  const run = (s, f, dt = 0.05) => {
    for (let i = 0; i < s; i += dt) {
      adv.update(dt);
      f?.();
    }
  };
  return { pl, adv, run, h: adv.hero(pl) };
}
const wall = (x, z, y0, y1) => {
  for (let y = y0; y < y1; y++) w.setBlock(X + x, Y + y, Z + z, STONE);
};
/** Abstand der Körperoberfläche zum Spieler */
const air = (s, m) => {
  const b = R.bodyOf(m);
  return R.toBody(m, b, s.pl.p[0], s.pl.p[2]).d - b.r;
};

test('Trefferfläche passt zur gezeichneten Figur', () => {
  for (const k of KINDS)
    for (const e of [0, 1]) {
      const m = MODELS[k].model[e],
        d = R.MOBS[k];
      let top = 0,
        side = 0;
      for (const p of [...m.body, ...m.head.parts, ...m.tail.parts]) top = Math.max(top, p[4] + p[1] / 2);
      // Schultern bzw. Rumpf, ohne Waffen und Flügel
      for (const l of m.legs) if (l.arm) for (const [x] of l.at) for (const p of [l.up[0], l.low[0]]) side = Math.max(side, Math.abs(x + p[3]) + p[0] / 2);
      if (!side) {
        for (const p of m.body) side = Math.max(side, Math.abs(p[3]) + p[0] / 2);
        // Spinnenbeine bis zum Knie
        for (const l of m.legs) if (l.fan !== undefined) side = Math.max(side, Math.abs(l.at[0][0] + l.up[0][3]) + 0.1);
      }
      const r = (e && d.wide) || d.r;
      assert.ok(d.h <= top + 0.25 && d.h > top * 0.7, `${k} ${e}: Höhe ${d.h}, Figur ${top.toFixed(2)}`);
      assert.ok(r > side * 0.78 && r < side * 1.45, `${k} ${e}: halbe Breite ${r}, Figur ${side.toFixed(2)}`);
    }
});

test('Schwache Monster sind klein, starke groß, Anführer und Endgegner überragen sie', () => {
  const top = (k, e = 0, l = R.MOBS[k].from) => R.mobBody(k, e, l).top;
  for (const k of ['slime', 'goblin', 'wolf', 'spider', 'archer', 'shaman', 'kobold', 'toad']) assert.ok(top(k) < 1.6, k);
  for (const k of KINDS.filter((q) => R.MOBS[q].from >= 26)) assert.ok(top(k) > 2.9, k);
  assert.ok(KINDS.every((k) => k === 'dragon' || top(k) < top('dragon')));
  for (const k of KINDS) {
    assert.ok(top(k, 1) > top(k) * 1.15, k);
    assert.ok(top(k, 2) > top(k, 1) * 1.15 && R.mobBody(k, 2, 1).h >= 2.8, k);
    assert.ok(top(k, 0, R.MAX_LEVEL) >= top(k), 'mit dem Level wächst es');
    assert.ok(R.mobBody(k, 2, R.MAX_LEVEL).h <= 6.91 && R.mobBody(k, 0, R.MAX_LEVEL).h <= 4.41);
  }
  // Gänge der Dungeons sind vier Blöcke hoch
  for (const k of ['slime', 'goblin', 'spider', 'archer', 'shaman', 'troll', 'wolf', 'orc', 'golem', 'phantom']) for (const e of [0, 1]) assert.ok(R.mobBody(k, e, R.MAX_LEVEL).h <= 4.15, `${k} ${e} ${R.mobBody(k, e, 60).h}`);
});

test('Jede Art hält Abstand, trifft von dort und ist mit dem Schwert zu erreichen', () => {
  all((k, e, b, name) => {
    const s = setup(),
      m = s.adv.spawn(k, X + 0.5, Y, Z + 10.5, R.MOBS[k].from, e);
    // hier zählen die normalen Angriffe, nicht das Zögern davor
    m.nextMove = 1e9;
    m.target = s.pl.id;
    let low = 99,
      hurt = 0;
    s.adv.hurt = () => hurt++;
    s.run(11, () => (low = Math.min(low, air(s, m))));
    assert.ok(hurt > 0, `${name} trifft nie`);
    if (R.MOBS[k].shot) return;
    assert.ok(low > 0.3, `${name} steht im Spieler: ${low.toFixed(2)}`);
    assert.ok(low < 1.6, `${name} bleibt zu weit weg: ${low.toFixed(2)}`);
    let hit = 0;
    s.adv.strike = () => hit++;
    s.adv.melee(s.pl, 0, R.WEAPONS.dagger.range, 0.6, 1, {});
    assert.equal(hit, 1, `${name} ist nicht zu treffen`);
  });
});

test('Steht der Spieler im Monster, macht es Platz und schlägt trotzdem', () => {
  for (const [k, e] of [['golem', 2], ['demon', 0], ['wolf', 0], ['goblin', 0], ['dragon', 0], ['crab', 0]]) {
    const s = setup(),
      m = s.adv.spawn(k, X + 0.6, Y, Z + 0.7, R.MOBS[k].from, e);
    m.nextMove = 1e9;
    let hurt = 0;
    s.adv.hurt = () => hurt++;
    s.run(7);
    assert.ok(hurt > 0 && air(s, m) > 0.05, `${k} ${air(s, m).toFixed(2)}`);
  }
});

test('Durch Wände schlägt niemand, und breite Monster passen nicht durch eine Tür', () => {
  for (const [k, e] of [['goblin', 0], ['troll', 1], ['golem', 2], ['treant', 0], ['minotaur', 0]]) {
    const s = setup();
    for (let x = -17; x <= 17; x++) wall(x, 1, 0, 12);
    const m = s.adv.spawn(k, X + 0.5, Y, Z + 5.5, R.MOBS[k].from, e);
    Object.assign(m, { target: 'host', nextMove: 1e9 });
    let hurt = 0;
    s.adv.hurt = () => hurt++;
    s.run(8);
    assert.equal(hurt, 0, `${k} schlägt durch die Wand`);
    assert.ok(m.z > Z + 1.9, `${k} ist durch die Wand gelaufen`);
    // Türöffnung: 1 breit, 3 hoch
    for (let y = 0; y < 3; y++) w.setBlock(X, Y + y, Z + 1, 0);
    s.pl.p[2] = Z - 5.5;
    Object.assign(m, { target: 'host', home: false, stuck: 0, x: X + 0.5, z: Z + 5.5 });
    s.run(6);
    assert.equal(m.z < Z + 1, k === 'goblin', `${k} an der Tür: ${(m.z - Z).toFixed(1)}`);
  }
});

test('Der Ansturm eines Endgegners endet auch bei wenig Bildern an der Wand', () => {
  for (const dt of [0.05, 0.25]) {
    const s = setup();
    for (let x = -17; x <= 17; x++) wall(x, 4, 0, 12);
    const m = s.adv.spawn('orc', X + 0.5, Y, Z + 10.5, 20, 2);
    m.cast = { k: 'charge', t: 0, yaw: Math.PI, left: 13, r: 2.3, hit: new Set() };
    m.target = 'host';
    s.run(2, null, dt);
    assert.ok(m.z > Z + 5, `dt ${dt}: ${(m.z - Z).toFixed(2)}`);
  }
});

test('Auf einem Sockel ist man vor großen Monstern nicht sicher, vor kleinen schon', () => {
  for (const [k, e, safe] of [['troll', 2, false], ['icegiant', 0, false], ['goblin', 0, true]]) {
    const s = setup();
    wall(0, 0, 0, 3);
    s.pl.p[1] = Y + 3;
    const m = s.adv.spawn(k, X + 0.5, Y, Z + 7.5, R.MOBS[k].from, e);
    Object.assign(m, { target: 'host', nextMove: 1e9 });
    let hurt = 0;
    s.adv.hurt = () => hurt++;
    s.run(9);
    assert.equal(hurt === 0, safe, `${k}: ${hurt}`);
  }
});

test('Ein Rudel steht nicht ineinander, auch nicht um einen Endgegner', () => {
  const s = setup();
  s.adv.hurt = () => {};
  s.adv.spawn('troll', X + 0.5, Y, Z + 9.5, 12, 2).nextMove = 1e9;
  for (let i = 0; i < 6; i++) s.adv.spawn(i % 2 ? 'goblin' : 'orc', X - 7 + i * 2.6, Y, Z + 5.5, 12, 0);
  s.run(10);
  const l = [...s.adv.mobs.values()];
  for (const a of l)
    for (const b of l) {
      const need = (R.bodyOf(a).r + R.bodyOf(b).r) * 0.75;
      if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > need, `${a.k} in ${b.k}: ${Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)} < ${need.toFixed(2)}`);
    }
});

test('Pfeile treffen Beine, Rumpf und Kopf großer Gegner und gehen knapp daneben vorbei', () => {
  all((k, e, b, name) => {
    for (const [side, y, want] of [[0, 0.3, 1], [0, 0.92, 1], [b.r * 0.9, 0.5, 1], [b.r + 0.6, 0.5, 0], [0, 1.4, 0]]) {
      const s = setup(),
        m = s.adv.spawn(k, X + 0.5, Y, Z + 8.5, R.MOBS[k].from, e);
      m.stun = 99;
      m.yaw = Math.PI;
      let hit = 0;
      s.adv.strike = () => hit++;
      const at = Y + Math.max(0.2, b.h * y) + (y > 1 ? 0.3 : 0);
      s.adv.shoot({ x: X + 0.5 + side, y: at, z: Z + 0.5 }, { x: X + 0.5 + side, y: at, z: Z + 9 }, 40, { pl: s.pl, dmg: 1, range: 14 });
      s.run(0.6);
      assert.equal(hit, want, `${name}, seitlich ${side.toFixed(2)}, Höhe ${y}`);
    }
  });
});

test('Neue Monster leben nur in ihrem Biom und ab ihrem Level', () => {
  const ids = new Set(w.gen.biomes.list.map((b) => b.id));
  for (const k of KINDS) for (const id of R.MOBS[k].biomes || []) assert.ok(ids.has(id), `${k}: ${id}`);
  for (const id of ['desert', 'swamp', 'snowy_plains', 'tropical', 'savanna', 'dark_forest', 'plains']) assert.ok(KINDS.some((k) => R.MOBS[k].biomes?.includes(id)), id);
});
