/** Förderbänder, Öfen und Maschinenspeicher: Es geht nichts verloren, und nichts bleibt für immer stehen */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostWorld, pad, rich, build, belts, lying, total } from './host-suite.mjs';
import { RESOURCES } from '../src/world/BlockRegistry.js';
import { storeCap, storeUsed, upgradeHelps, machineStats } from '../src/machines/MachineRegistry.js';
import { slotSpec } from '../src/machines/Power.js';

const [X, Y, Z] = [200, 12, 200];
function yard() {
  const s = hostWorld();
  rich(s);
  pad(s, X - 8, Y, Z - 8, 40);
  const reactor = build(s, 'reactor', X - 6, Y, Z);
  reactor.slots.uranium = 50;
  return s;
}
const chest = (s, x, z, items = {}) => {
  s.state.world.setBlock(x, Y + 1, z, 0);
  s.state.chests.set(`${x},${Y + 1},${z}`, { items, by: 'Host' });
  return s.state.chests.get(`${x},${Y + 1},${z}`).items;
};
const row = (x, z, n, d = 'e') => Array.from({ length: n }, (_, i) => [x + i, z, d]);

test('Stau: Was nicht aufs Band passt, bleibt in der Maschine, und liegende Sachen verschwinden nicht', () => {
  const s = yard(),
    m = build(s, 'excavator', X, Y, Z);
  belts(s, Y + 1, row(X + 3, Z + 1, 5)); // Band endet an einer Wand
  for (let y = 1; y < 4; y++) s.state.world.setBlock(X + 8, Y + y, Z + 1, s.state.world.getBlock(X, Y, Z - 4));
  m.off = 1; // was er abbaut, gibt der Test vor
  s.host.spawnDrop('diamond', 37, X + 14, Y + 1, Z + 14);
  let given = 0;
  const kinds = ['dirt', 'stone', 'iron', 'coal', 'copper', 'gravel', 'sand', 'tin'];
  for (let i = 0; i < 6000; i++) {
    s.host.addMachineOutput({ [kinds[i % kinds.length]]: 1 }, { key: 'dirt' }, m);
    given++;
    if (i % 2) s.step(0.05);
  }
  assert.equal(lying(s, 'diamond'), 37, 'die Diamanten am Boden liegen noch da');
  assert.equal(lying(s) - 37 + storeUsed(m), given, 'alles ist auf dem Band oder im Speicher');
  assert.ok(storeUsed(m) > 0, 'der Stau ist im Speicher angekommen');
  assert.ok(s.state.drops.size < 1700, `${s.state.drops.size} Stapel`);
});

test('Lange Schritte (Fenster des Hosts verdeckt): Items folgen Kurven und landen in der Kiste', () => {
  const s = yard();
  belts(s, Y + 1, [...row(X, Z, 6), [X + 6, Z, 'n'], [X + 6, Z + 1, 'n'], [X + 6, Z + 2, 'n'], [X + 6, Z + 3, 'w'], [X + 5, Z + 3, 'w']]);
  const box = chest(s, X + 4, Z + 3);
  for (let i = 0; i < 5; i++) s.host.spawnDrop('iron', 2, X + i, Y + 2, Z);
  s.run(25, 5);
  assert.deepEqual(box, { iron: 10 });
  assert.equal(lying(s), 0);
});

test('Ein Stapel, der größer ist als der Platz, wird Stück für Stück angenommen', () => {
  const s = yard(),
    g = build(s, 'generator', X + 5, Y, Z),
    cap = slotSpec(g).accepts('coal');
  belts(s, Y + 1, row(X + 2, Z, 3));
  s.host.spawnDrop('coal', cap + 30, X + 2, Y + 2, Z);
  s.run(3);
  assert.ok(g.slots.coal >= cap - 1, `im Generator: ${g.slots.coal} von ${cap}`);
  assert.equal(g.status, 'active');
  const left = lying(s, 'coal');
  assert.ok(left > 0 && left <= 30, `${left} warten noch`);
  g.slots.coal -= 20;
  s.run(1);
  assert.equal(lying(s, 'coal'), left - 20, 'sobald Platz ist, geht es weiter');

  // Kiste: nimmt, was noch hineinpasst
  const box = chest(s, X + 5, Z + 8, { stone: 1 });
  belts(s, Y + 1, row(X + 2, Z + 8, 3));
  s.host.spawnDrop('iron', 1e6, X + 2, Y + 2, Z + 8);
  s.run(3);
  assert.ok(box.iron > 0 && box.iron < 1e6);
  assert.equal(box.iron + lying(s, 'iron'), 1e6);
});

test('Sortierer: Eine verstopfte Abzweigung für Kohle hält das Eisen nicht auf', () => {
  const s = yard(),
    m = build(s, 'excavator', X, Y, Z),
    by = Y + 1;
  belts(s, by, row(X + 3, Z + 1, 2));
  s.state.world.setBlock(X + 5, by, Z + 1, 0);
  s.state.sorters.set(`${X + 5},${by},${Z + 1}`, 'fuel');
  belts(s, by, [...row(X + 6, Z + 1, 3), [X + 5, Z + 2, 'n'], [X + 5, Z + 3, 'n']]); // Kohle nach Norden gegen eine Wand
  for (let y = 0; y < 3; y++) s.state.world.setBlock(X + 5, by + y, Z + 4, s.state.world.getBlock(X, Y, Z - 4));
  const box = chest(s, X + 9, Z + 1);
  for (let i = 0; i < 700; i++) {
    s.host.addMachineOutput({ coal: 1, iron: 1 }, { key: 'dirt' }, m);
    s.step(0.1);
  }
  s.run(8, 0.1);
  assert.equal(box.iron, 700, 'alles Eisen ist in der Kiste');
  assert.ok(m.out.coal > 0 && !m.out.iron, JSON.stringify(m.out));
  assert.equal(lying(s, 'coal') + m.out.coal, 700);
});

test('Voller Ofen arbeitet weiter, sobald ein freies Band da ist', () => {
  const s = yard(),
    m = build(s, 'smelter', X, Y, Z);
  m.level = 6;
  m.recipe = 'copper_bar';
  const fill = () => Object.assign(m.slots, { copper: 100, coal: 100 });
  m.out = { copper_bar: storeCap(m) };
  fill();
  s.run(20);
  assert.equal(m.status, 'blocked');
  assert.match(m.reason, /^Speicher voll/);
  belts(s, Y + 1, row(X + 2, Z, 3));
  const box = chest(s, X + 5, Z),
    made = m.mined || 0;
  s.run(8);
  assert.equal(m.status, 'active', m.reason);
  assert.ok(m.mined > made && box.copper_bar > 0, `in der Kiste ${JSON.stringify(box)}`);
  assert.equal(m.out.copper_bar, storeCap(m), 'was im Speicher lag, bleibt für den Spieler');
});

test('Kreissäge mitten im Sägen abgebaut: Das Holz kommt als echte Holzsorte zurück, und nur Barren zählen als Barren', () => {
  const s = yard(),
    m = build(s, 'sawmill', X, Y, Z);
  s.state.economy.storage = {};
  m.slots = { oak_log: 10 };
  s.run(3);
  assert.ok(m.cur, 'sie sägt gerade');
  const left = total(m.slots);
  s.send({ t: 'removeMachine', id: m.id });
  const back = s.state.economy.storage;
  for (const k of Object.keys(back)) assert.ok(RESOURCES[k], `„${k}“ ist ein Rohstoff`);
  assert.ok(total(back) > left, 'auch das Holz in der Säge ist zurück');

  const mason = build(s, 'stonemason', X, Y, Z);
  mason.slots = { stone: 100 };
  s.run(40);
  assert.ok(mason.mined > 0);
  assert.equal(s.state.stats.bars || 0, 0);
});

test('Beschichtete Maschinen: Ein Upgrade, das nichts mehr bringt, wird nicht verkauft', () => {
  const s = yard();
  s.state.research.coating = 2;
  s.run(0.1);
  const m = build(s, 'oredrill', X, Y, Z);
  let bought = 0;
  for (let i = 0; i < 12; i++) {
    const was = machineStats(m),
      credits = s.state.economy.credits,
      level = m.level || 0;
    s.at(X + 1, Y + 1, Z - 2);
    s.send({ t: 'upgradeMachine', id: m.id });
    if (s.state.economy.credits === credits) {
      assert.equal(m.level || 0, level);
      continue;
    }
    bought++;
    const top = machineStats({ ...m, level: 10 });
    assert.ok(top.power > was.power || top.tier > was.tier, `Stufe ${m.level} kostet Geld und bringt nichts`);
  }
  assert.ok(!upgradeHelps(m) || m.level === 10);
  assert.ok(bought <= 10);
});

test('Zwei Lichtschalter für dieselben Lampen zeigen immer dasselbe an', () => {
  const s = yard(),
    lamps = [0, 3, 6].map((dx) => build(s, 'lamppost', X + dx, Y, Z)),
    [a, b] = [X, X + 8].map((x) => build(s, 'switch', x, Y, Z + 5));
  const press = (sw) => s.send({ t: 'mpower', id: sw.id, off: true }),
    look = () => [lamps.filter((m) => m.off).length, !!a.dark, !!b.dark];
  press(a);
  assert.deepEqual(look(), [3, true, true]);
  press(b);
  assert.deepEqual(look(), [0, false, false], 'der zweite Schalter macht wieder an');
  s.at(X + 1, Y + 1, Z - 2);
  s.send({ t: 'mpower', id: lamps[0].id, off: true });
  press(b);
  assert.deepEqual(look(), [3, true, true], 'brennt noch eine, gehen alle aus');
});
