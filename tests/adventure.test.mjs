/** Abenteuermodus an einem echten Host: Helden, Kampf, Beute, Schmied, Niederlage, Speichern; Bergbau bleibt unberührt */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { HostManager } from '../src/multiplayer/HostManager.js';
import { PROTOCOL_VERSION } from '../src/multiplayer/Protocol.js';
import { WorldState } from '../src/world/WorldState.js';
import { Emitter } from '../src/core/util.js';
import { setLanguage, tr } from '../src/core/i18n.js';
import * as R from '../src/adventure/Rules.js';

class Net extends Emitter {
  constructor() {
    super();
    Object.assign(this, { localId: 'host', isHost: true, peers: new Map(), local: [] });
  }
  sendTo(id, msg) {
    if (id === this.localId) this.local.push(msg);
    else this.peers.get(id)?.push(JSON.parse(JSON.stringify(msg)));
  }
  deliverLocal(msg) {
    this.local.push(msg);
  }
  broadcast(msg, { includeLocal = false, except = null } = {}) {
    if (includeLocal && except !== this.localId) this.local.push(msg);
    for (const id of this.peers.keys()) if (id !== except) this.sendTo(id, msg);
  }
}

function setup(mode = 'adventure', saved = null) {
  const state = saved ? new WorldState(saved) : WorldState.create({ name: 'Test', seed: '99', hostName: 'Host', mode });
  const net = new Net();
  const host = new HostManager({ state, net, profile: { name: 'Host', profileId: 'p0' }, remotePlayers: { applyList() {} } });
  host.addPlayer('host', { profileId: 'p0', name: 'Host', loadout: {} });
  const pl = host.players.get('host'),
    adv = host.adventure;
  const run = (s) => {
    for (let i = 0; i < s; i += 0.05) {
      for (const p of host.players.values()) p.lastActive = performance.now();
      host.update(0.05);
    }
  };
  return { state, net, host, pl, adv, run };
}
/** freie, ebene Stelle ohne neue Monster */
function arena(s) {
  s.adv.populate = () => {};
  const w = s.state.world,
    X = 200,
    Z = 200,
    y = w.gen.surfaceTop(X, Z) + 1;
  for (let x = -12; x <= 12; x++)
    for (let z = -12; z <= 12; z++) {
      w.setBlock(X + x, y - 1, Z + z, w.getBlock(X, y - 1, Z));
      for (let h = 0; h < 5; h++) w.setBlock(X + x, y + h, Z + z, 0);
    }
  s.pl.p = [X + 0.5, y, Z + 0.5];
  s.run(0.1);
  return { x: X + 0.5, y, z: Z + 0.5 };
}

/** Spieler neben den Bewohner mit diesem Beruf stellen. @returns {string} Schlüssel des Bewohners */
function goTo(s, role, site = s.state.world.gen.sites.town(0, 53)) {
  const i = site.ready().npcs.findIndex((n) => n.role === role);
  assert.ok(i >= 0, role);
  const n = site.npcs[i];
  s.pl.p = [n.x, n.y, n.z + 1];
  return `${site.key}:${i}`;
}

test('Nur der Abenteuermodus hat Helden und Monster, der Bergbau bleibt wie er war', () => {
  const a = setup(),
    b = setup(null);
  assert.ok(a.adv && !b.adv);
  assert.equal(b.state.serialize().heroes, undefined);
  assert.ok(Object.values(a.state.base).filter((v) => v?.x !== undefined).length < Object.values(b.state.base).filter((v) => v?.x !== undefined).length, 'keine Verkaufsstationen im Abenteuer');
});

test('Angreifen, besiegen, Erfahrung und Beute', () => {
  const s = setup(),
    at = arena(s),
    h = s.adv.hero(s.pl);
  const m = s.adv.spawn('goblin', at.x, at.y, at.z + 2, 1);
  m.stun = 99;
  for (let i = 0; i < 12 && s.adv.mobs.has(m.id); i++) {
    m.z = at.z + 2; // der Rückstoß schiebt es sonst aus der Reichweite
    s.adv.handle(s.pl, { t: 'hAttack', yaw: 0, pitch: 0 });
    s.run(0.5);
  }
  assert.ok(!s.adv.mobs.has(m.id));
  assert.equal(h.kills, 1);
  assert.ok(h.xp > 0 && h.gold > 0);
  assert.ok(s.net.local.some((x) => x.t === 'loot'));
});

test('Schläge zählen nur nach vorn, in Reichweite und im Takt', () => {
  const s = setup(),
    at = arena(s);
  const m = s.adv.spawn('troll', at.x, at.y, at.z + 2.2, 5);
  m.stun = 99;
  const hit = (yaw) => {
    const was = m.hp;
    s.adv.handle(s.pl, { t: 'hAttack', yaw, pitch: 0 });
    return was - m.hp;
  };
  assert.equal(hit(Math.PI), 0, 'mit dem Rücken zum Gegner');
  s.run(0.5);
  assert.ok(hit(0) > 0);
  assert.equal(hit(0), 0, 'zu schnell hintereinander');
  s.run(0.5);
  m.z = at.z + 9;
  assert.equal(hit(0), 0, 'zu weit weg');
  assert.equal(hit(NaN), 0);
});

test('Gras und Blumen halten weder Blick noch Schlag auf, eine Wand schon', async () => {
  const { BLOCKS, SOFT, SOLID } = await import('../src/world/BlockRegistry.js');
  const s = setup(),
    at = arena(s),
    w = s.state.world,
    plant = BLOCKS.find((b) => b && SOFT[b.id] && SOLID[b.id]).id,
    m = s.adv.spawn('a_boar', at.x, at.y, at.z + 2.5, 1);
  m.hp = m.max = 1e6;
  m.stun = 1e6;
  const row = (id) => {
    for (let x = -2; x <= 2; x++) for (let h = 0; h < 3; h++) w.setBlock(Math.floor(at.x) + x, at.y + h, Math.floor(at.z) + 1, id);
    Object.assign(m, { x: at.x, z: at.z + 2.5, vx: 0, vz: 0, hp: 1e6 });
    s.run(1);
    s.adv.handle(s.pl, { t: 'hAttack', yaw: 0, pitch: 0 });
    return m.hp < 1e6;
  };
  assert.equal(row(plant), true);
  assert.equal(row(w.getBlock(200, at.y - 1, 200)), false);
});

test('Ausweichen schützt, sonst trifft das Monster; Niederlage kostet nur Gold', () => {
  const s = setup(),
    at = arena(s),
    h = s.adv.hero(s.pl);
  s.run(3.2);
  s.adv.handle(s.pl, { t: 'hDodge' });
  const full = h.hp;
  s.adv.hurt(s.pl, 30, 1, { x: at.x, z: at.z + 1 });
  assert.equal(h.hp, full);
  s.run(1);
  s.adv.hurt(s.pl, 30, 1, { x: at.x, z: at.z + 1 });
  assert.ok(h.hp < full);
  h.gold = 100;
  const gear = JSON.stringify(h.gear);
  s.adv.hurt(s.pl, 1e6, 1, { x: at.x, z: at.z, name: 'Test' });
  assert.equal(h.hp, 0);
  assert.equal(h.gold, 100, 'das Gold kostet erst das Aufstehen');
  assert.equal(JSON.stringify(h.gear), gear);
  s.adv.handle(s.pl, { t: 'hPotion' });
  assert.equal(h.hp, 0, 'besiegt hilft kein Trank');
  s.adv.handle(s.pl, { t: 'hRespawn' });
  assert.ok(h.hp > 0);
  assert.equal(h.gold, 90);
});

test('Ein Monster läuft zum Spieler und greift an, bleibt aber hinter einer Mauer', () => {
  const s = setup(),
    at = arena(s),
    h = s.adv.hero(s.pl);
  s.adv.spawn('goblin', at.x, at.y, at.z + 7, 1);
  s.run(8);
  assert.ok(h.hp < R.heroStats(h).maxHp, 'der Goblin hat getroffen');
  const s2 = setup(),
    a2 = arena(s2),
    w = s2.state.world,
    stone = w.getBlock(200, a2.y - 1, 200);
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (Math.max(Math.abs(x), Math.abs(z)) === 2) for (let y = 0; y < 3; y++) w.setBlock(200 + x, a2.y + y, 200 + z, stone);
  s2.adv.spawn('goblin', a2.x, a2.y, a2.z + 6, 1);
  s2.run(8);
  const h2 = s2.adv.hero(s2.pl);
  assert.equal(h2.hp, R.heroStats(h2).maxHp);
});

test('Anlegen, zerlegen, herstellen: nur was man hat und bezahlen kann', () => {
  const s = setup(),
    h = s.adv.hero(s.pl),
    send = (m) => s.adv.handle(s.pl, m);
  const good = R.makeItem(Math.random, 1, { slot: 'helmet', rarity: 2 }),
    high = R.makeItem(Math.random, 9, { slot: 'ring', rarity: 2 });
  h.bag.push(good, high);
  send({ t: 'hEquip', id: good.id });
  assert.equal(h.gear.helmet, good);
  send({ t: 'hEquip', id: high.id });
  assert.equal(h.gear.ring, undefined, 'Level zu niedrig');
  send({ t: 'hEquip', id: 'gibtsnicht' });
  send({ t: 'hScrap', id: high.id });
  assert.equal(h.bag.length, 1, 'weit weg vom Schmied geht nichts');
  goTo(s, 'smith');
  send({ t: 'hCraft', slot: 'ring', r: 3 });
  assert.equal(h.bag.length, 1, 'ohne Material kein Stück');
  send({ t: 'hScrap', id: high.id });
  assert.equal(h.bag.length, 0);
  assert.ok(h.mat.e > 0);
  h.mat = { e: 90, s: 90, t: 0 };
  send({ t: 'hCraft', slot: 'ring', r: 3, set: 'v' });
  assert.equal(h.bag.length, 0, 'ein Dorfschmied kann nichts Episches');
  send({ t: 'hCraft', slot: 'ring', r: 2, set: 'v' });
  assert.deepEqual([h.bag[0].s, h.bag[0].r, h.bag[0].c], ['ring', 2, undefined]);
  for (const bad of [{ slot: '__proto__', r: 0 }, { slot: 'ring', r: 99 }, { slot: 'weapon', r: 0, w: 'toString' }, { slot: 'ring', r: 7 }]) send({ t: 'hCraft', ...bad });
  assert.equal(h.bag.length, 1);
});

test('Held übersteht Speichern und Laden, kaputte Stände werden repariert', () => {
  const s = setup(),
    h = s.adv.hero(s.pl);
  Object.assign(h, { level: 12, gold: 777 });
  h.bag.push(R.makeItem(Math.random, 12, { rarity: 5 }));
  const again = setup(null, JSON.parse(JSON.stringify(s.state.serialize())));
  const l = again.adv.hero(again.pl);
  assert.deepEqual([l.level, l.gold, l.bag.length], [12, 777, 1]);
  const bad = R.loadHero({ level: 'x', gold: -5, gear: { weapon: { s: 'weapon' } }, bag: [null, 7, { s: 'constructor' }] });
  assert.equal(bad.level, 1);
  assert.equal(bad.bag.length, 0);
  assert.ok(R.heroStats(bad).maxHp > 0);
});

test('Ein Mitspieler bekommt Helden und Monster geschickt', () => {
  const s = setup();
  arena(s);
  const box = [];
  s.net.peers.set('g1', box);
  s.net.emit('peerMessage', 'g1', { t: 'hello', protocol: PROTOCOL_VERSION, profileId: 'p1', name: 'Gast', loadout: {} });
  s.run(0.5);
  assert.deepEqual(new Set(box.filter((m) => m.t === 'hero').map((m) => m.pid)), new Set(['p0', 'p1']));
  assert.equal(box.findLast((m) => m.t === 'mobs').party.length, 2);
});

test('Stufen: stärkere Seltenheit ist besser, Erze geben Material, Werkzeuge wachsen mit', () => {
  for (const slot of R.SLOT_KEYS) {
    const p = R.RARITIES.map((_, r) => R.itemPower(R.makeItem(() => 0, 20, { slot, weapon: 'sword', rarity: r })));
    assert.deepEqual(p, [...p].sort((a, b) => a - b), slot);
  }
  assert.deepEqual(R.oreMats({ iron: 2, dirt: 9 }), { e: 6, s: 0, t: 0 });
  assert.equal(R.oreMats({ dirt: 3 }), null);
  assert.deepEqual([1, 5, 10, 15, 60].map(R.toolLevel), [1, 2, 3, 4, 4]);
});

/** Held mit einer Waffe, davor ein Anführer, der sich nicht rührt */
function duel(weapon, level = 10, rank = 1) {
  const s = setup(),
    at = arena(s),
    h = s.adv.hero(s.pl);
  h.level = level;
  h.gear.weapon = R.makeItem(() => 0, level, { slot: 'weapon', weapon, rarity: 0 });
  s.pl.adv.safeTo = 1e9;
  const m = s.adv.spawn('orc', at.x, at.y, at.z + 3, level, rank);
  m.stun = 99;
  const fx = (k) => s.net.local.filter((x) => x.t === 'advFx').flatMap((x) => x.l).filter((e) => e[0] === k);
  return { ...s, at, h, m, fx, send: (t, o = {}) => s.adv.handle(s.pl, { t, yaw: 0, pitch: 0.1, ...o }) };
}

test('Zweite Fähigkeit und Meisterschlag wirken bei jeder Waffe', () => {
  for (const w of R.WEAPON_KEYS) {
    const s = duel(w);
    s.m.hp = s.m.max = 1e6;
    s.send('hSkill');
    s.run(3);
    if (w === 'heavy') {
      assert.equal(s.m.target, 'host', 'Kriegsschrei zieht Gegner an');
      assert.ok(s.pl.adv.cry > s.adv.time);
    } else assert.ok(s.m.hp < 1e6, `${w}: zweite Fähigkeit trifft`);
    s.pl.adv.stamina = 100;
    const at = s.pl.adv.skillAt;
    s.send('hSkill');
    assert.equal(s.pl.adv.skillAt, at, 'lädt noch');
    const hp = s.m.hp;
    s.send('hUlt');
    s.send('hUlt');
    s.send('hAttack');
    s.run(3.5);
    assert.ok(s.m.hp < hp, `${w}: Meisterschlag trifft`);
    s.send('hUlt');
    s.run(0.2);
    assert.equal(s.fx('ult').length, 1, 'der Meisterschlag lädt noch');
    assert.equal(s.adv.tasks.length, 0);
    assert.equal(s.adv.shots.length, 0);
  }
});

test('Fähigkeiten brauchen ihr Level, der Meisterschlag lädt nach', () => {
  const s = duel('sword', 2);
  s.send('hSkill');
  s.send('hUlt');
  s.run(0.2);
  assert.equal(s.fx('skill').length + s.fx('ult').length, 0);
  const b = duel('sword', 10);
  b.m.hp = b.m.max = 1e6;
  b.send('hUlt');
  b.run(R.WEAPONS.sword.ult.cd - 5);
  b.send('hUlt');
  b.run(0.2);
  assert.equal(b.fx('ult').length, 1);
  b.run(5);
  b.send('hUlt');
  b.run(0.2);
  assert.equal(b.fx('ult').length, 2);
  for (const bad of [{ yaw: NaN }, { yaw: 'x' }, { pitch: Infinity }]) b.send('hSkill', bad);
  assert.equal(b.fx('skill').length, 0);
});

test('Standfestigkeit: Ein Endgegner taumelt, bricht seinen Angriff ab und nimmt mehr Schaden', () => {
  const s = duel('heavy', 10, 2),
    m = s.m;
  m.hp = m.max = 1e6;
  m.stun = 0;
  m.nextMove = 0;
  m.moves = 0;
  m.target = 'host';
  s.run(0.1);
  assert.ok(m.cast, 'bereitet einen Angriff vor');
  s.adv.warn({ x: m.x, y: m.y, z: m.z, r: 3, t: 1, dmg: 1, l: 1, name: '', by: m });
  s.adv.shake(m, 1e3);
  assert.equal(m.cast, null);
  assert.equal(s.adv.zones.length, 0);
  assert.ok(m.stun > 3 && m.broken > s.adv.time);
  const old = s.adv.rnd;
  s.adv.rnd = () => 0.5;
  const hit = () => {
    const was = m.hp;
    s.adv.strike(s.pl, m, 1);
    return was - m.hp;
  };
  const open = hit();
  m.broken = -99;
  const shut = hit();
  s.adv.rnd = old;
  assert.ok(open > shut * 1.2, `${open} / ${shut}`);
  const small = s.adv.spawn('goblin', s.at.x + 2, s.at.y, s.at.z, 1);
  s.adv.strike(s.pl, small, 0.01);
  assert.notEqual(small.s, 'stun', 'gewöhnliche Monster haben keine Standfestigkeit');
});

test('Kriegsschrei mindert Schaden, Schattentanz trifft kritisch und heilt', () => {
  const s = duel('dagger');
  s.m.hp = s.m.max = 1e6;
  s.h.hp = 20;
  s.send('hUlt');
  s.adv.strike(s.pl, s.m, 1);
  assert.ok(s.h.hp > 20);
  s.run(0.2);
  assert.equal(s.fx('hit').at(-1)[3], 1);
  const lose = (cry) => {
    const t = duel('heavy');
    t.pl.adv.safeTo = -1;
    t.pl.adv.cry = cry ? 1e9 : -1;
    t.adv.rnd = () => 0.5;
    const was = t.h.hp;
    t.adv.hurt(t.pl, 60, 10, { x: 0, z: 0 });
    return was - t.h.hp;
  };
  assert.ok(lose(true) < lose(false) * 0.7);
});

test('Jedes Stück hat ein Bild und jeder Name gibt es auf Englisch', () => {
  globalThis.document ??= { documentElement: {}, body: null };
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  const missing = new Set();
  const file = (p) => existsSync(new URL('../public/assets/adventure/' + p, import.meta.url)) || missing.add(p);
  const word = (x) => (tr(x) === x && /[äöüßÄÖÜ]|\b(der|des|die)\b/.test(x) ? missing.add(x) : 0);
  R.RARITIES.forEach((q, r) => {
    word(q.name);
    for (const slot of R.SLOT_KEYS)
      for (const weapon of slot === 'weapon' ? R.WEAPON_KEYS : [null])
        for (const set of Object.keys(R.SETS)) {
          const it = R.makeItem(Math.random, 5, { slot, weapon, rarity: r, set });
          file(`items/${R.itemArt(it)}.webp`);
          if (weapon) file(`hand/${R.itemArt(it)}.webp`);
          for (let n = 0; n < 12; n++) word(R.itemName({ ...it, n }));
        }
  });
  for (const k of Object.keys(R.MOBS))
    for (const e of [0, 1, 2]) {
      if (!R.MOBS[k].temper) file(`mobs/${R.mobPic(k, e)}.webp`);
      word(R.mobName(k, e));
    }
  assert.deepEqual([...missing], []);
});

test('Ablegen: Stück kommt in die Tasche, die Waffe bleibt, volle Tasche hält auf', () => {
  const s = setup(),
    h = s.adv.hero(s.pl),
    send = (m) => s.adv.handle(s.pl, m);
  const helm = R.makeItem(Math.random, 1, { slot: 'helmet', rarity: 1 });
  h.bag.push(helm);
  send({ t: 'hEquip', id: helm.id });
  const n = h.bag.length;
  send({ t: 'hUnequip', slot: 'helmet' });
  assert.equal(h.gear.helmet, undefined);
  assert.ok(h.bag.includes(helm) && h.bag.length === n + 1);
  assert.ok(h.hp <= R.heroStats(h).maxHp, 'Leben nicht über dem neuen Höchstwert');
  send({ t: 'hUnequip', slot: 'weapon' });
  assert.ok(h.gear.weapon, 'nie ohne Waffe');
  for (const slot of ['ring', '__proto__', 'constructor', undefined]) send({ t: 'hUnequip', slot });
  assert.equal(h.bag.length, n + 1);
  send({ t: 'hEquip', id: helm.id });
  while (h.bag.length < R.BAG_SIZE) h.bag.push(R.makeItem(Math.random, 1));
  send({ t: 'hUnequip', slot: 'helmet' });
  assert.equal(h.gear.helmet, helm, 'Tasche voll');
  assert.equal(h.bag.length, R.BAG_SIZE);
});

test('Rüstung an der Figur: jedes Stück ergibt Klötze, Fremdes wird verworfen', async () => {
  const { armorParts, sanitizeWorn, coveredLook, WORN } = await import('../src/player/AvatarArmor.js');
  const groups = new Set(['root', 'head', 'armL', 'armR', 'legL', 'legR']);
  for (const slot of WORN.slice(1))
    for (let r = 0; r < R.RARITIES.length; r++)
      for (const set of r >= R.EPIC ? Object.keys(R.SETS) : ['']) {
        const art = R.itemArt({ s: slot, r, c: set || undefined }),
          worn = sanitizeWorn({ [slot]: art });
        assert.deepEqual(worn, { [slot]: art }, art);
        let n = 0;
        armorParts((g, w, h, d, col, x, y, z, o) => {
          n++;
          assert.ok(groups.has(g) && [w, h, d, x, y, z].every(Number.isFinite) && Math.min(w, h, d) > 0 && /^#[0-9a-f]{6}$/.test(col) && o.kind, art);
        }, worn, { tw: 0.56, lw: 0.262, A: 1, pack: false });
        assert.ok(n >= 4, art + ' ist zu sehen');
      }
  assert.equal(sanitizeWorn({ helmet: '../x', chest: 'zz_chest', boots: 'n_helmet', weapon: 5 }), null);
  assert.equal(sanitizeWorn('x'), null);
  const L = { h: 5, bd: 2, hg: 0, gl: 1 };
  assert.equal(coveredLook(L, null), L);
  assert.equal(coveredLook(L, { helmet: 'es_helmet' }).h, 0, 'Haare unter der Kapuze');
  const h = R.newHero();
  assert.deepEqual(Object.keys(R.wornOf(h.gear)).filter((k) => !WORN.includes(k)), []);
});
