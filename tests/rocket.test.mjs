/** Rakete: Der Erstflug ist teuer. Er darf nicht verloren gehen, und danach wissen alle, welcher Planet frei ist und wer wo steht */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostWorld, pad, rich, build } from './host-suite.mjs';
import { PLANETS, PLANET_BY_KEY, travelBlocker } from '../src/progression/PlanetManager.js';

const [X, Y, Z] = [200, 12, 200];
/** Welt mit fertiger, vollgetankter Rakete */
function launchSite(guests = []) {
  const s = hostWorld();
  rich(s);
  pad(s, X - 8, Y, Z - 8, 40);
  const m = build(s, 'launchpad', X, Y, Z);
  s.at(X + 2, Y + 1, Z + 2);
  for (let i = 0; i < 3; i++) s.send({ t: 'rstage', id: m.id });
  s.send({ t: 'rfuel', id: m.id });
  const g = guests.map((n) => s.join(n));
  for (const q of g) s.at(X + 2, Y + 1, Z + 2, q.id);
  s.go = (who = 'host', r = m) => {
    s.send({ t: 'rseat', id: r.id, on: true }, who);
    s.send({ t: 'rdest', id: r.id, planet: 'ignis' }, who);
    s.send({ t: 'rlaunch', id: r.id }, who);
  };
  return { s, m, g };
}
const purse = (s) => ({ credits: s.state.economy.credits, cores: s.state.economy.energyCores, ...s.state.economy.storage });

test('Erstflug abgebrochen: Geld und Material kommen zurück, auch wenn die Welt im Countdown gespeichert wurde', () => {
  const { s, m } = launchSite(),
    before = purse(s);
  assert.ok(PLANET_BY_KEY.ignis.unlock, 'der Erstflug kostet etwas');
  s.go();
  s.run(0.5);
  assert.ok(m.launchAt, s.fails().at(-1));
  assert.notDeepEqual(purse(s), before, 'bezahlt');
  const saved = s.state.serialize();
  s.send({ t: 'rseat', id: m.id, on: false });
  s.run(0.5);
  assert.equal(m.launchAt, 0);
  assert.deepEqual(purse(s), before);
  // zweimal abbrechen gibt nicht zweimal Geld
  s.send({ t: 'rseat', id: m.id, on: false });
  assert.deepEqual(purse(s), before);
  // im Countdown gespeichert und neu geladen
  assert.deepEqual(purse(hostWorld(saved)), before);
});

test('Fliegen geht ohne Beschichtung: Es zählen Forschung, Reihenfolge und Kosten, nicht die Härte', () => {
  const { s, m } = launchSite();
  assert.equal(s.state.research.coating | 0, 0);
  s.go();
  assert.ok(m.launchAt, s.fails().at(-1));
  const free = (unlocked, research = { rocketry: 1 }) => PLANETS.filter((p) => !travelBlocker(p, { meta: { planet: 'terra' }, planets: { unlocked }, research })).map((p) => p.key);
  assert.deepEqual(free(['terra'], {}), [], 'ohne Raumfahrt');
  assert.deepEqual(free(['terra']), ['ignis']);
  assert.deepEqual(free(['terra', 'ignis']), ['ignis', 'glacius']);
  assert.deepEqual(free(['terra', 'ignis', 'glacius']), ['ignis', 'glacius', 'nexaris']);
});

test('Wer in eine andere Rakete umsteigt, lässt die leere nicht allein starten', () => {
  const { s, m } = launchSite(),
    m2 = build(s, 'launchpad', X + 12, Y, Z);
  s.at(X + 8, Y + 1, Z + 2);
  for (let i = 0; i < 3; i++) s.send({ t: 'rstage', id: m2.id });
  s.send({ t: 'rfuel', id: m2.id });
  assert.equal(m2.stage, 3, s.fails().at(-1));
  s.go();
  assert.ok(m.launchAt);
  s.send({ t: 'rseat', id: m2.id, on: true });
  assert.deepEqual([m.seats.length, m.launchAt, m2.seats.length], [0, 0, 1]);
});

test('Eine Rampe mit Rakete lässt sich nicht aus Versehen abbauen, eine leere schon', () => {
  const { s, m } = launchSite(),
    before = purse(s);
  s.send({ t: 'removeMachine', id: m.id });
  assert.ok(s.state.machines.has(m.id));
  assert.match(s.fails().at(-1), /Rakete/);
  assert.deepEqual(purse(s), before);
  const empty = build(s, 'launchpad', X + 12, Y, Z);
  s.send({ t: 'removeMachine', id: empty.id });
  assert.ok(!s.state.machines.has(empty.id));
});

test('Landung: Eine halb gebaute Rakete bleibt stehen', () => {
  const s = hostWorld();
  rich(s);
  pad(s, X - 8, Y, Z - 8, 40);
  const m = build(s, 'launchpad', X, Y, Z);
  s.at(X + 2, Y + 1, Z + 2);
  s.send({ t: 'rstage', id: m.id });
  s.send({ t: 'rstage', id: m.id });
  const p = s.host.landRocket({ fuel: 10, seats: [], from: 'ignis' });
  assert.notEqual(p.id, m.id);
  assert.deepEqual([m.stage, p.stage], [2, 3]);
});

test('Ein Mitspieler fliegt allein: Alle Kopien kennen den Planeten, und nach dem Host-Wechsel steht jeder, wo er war', () => {
  const { s, m, g } = launchSite([1, 2]);
  s.go('g2');
  assert.ok(m.launchAt, JSON.stringify(g[1].pull().filter((q) => q.t === 'fail')));
  s.host.rocketLaunch.at = 0; // Countdown und Steigflug überspringen
  s.run(0.2);
  assert.ok(g[1].pull().some((q) => q.t === 'travel'), 'der Pilot reist ab');
  s.net.peers.delete('g2');
  s.host.removePlayer('g2', 'weg');
  s.run(0.2);
  s.host.syncPlanets();
  g[0].pull();
  assert.ok(s.state.planets.unlocked.includes('ignis'));
  assert.deepEqual(g[0].state.planets, s.state.planets);
  // der Host geht, Gast 1 übernimmt mit seiner Kopie
  const h = hostWorld(g[0].state.serialize(), { profileId: 'p1', name: 'Gast1' });
  assert.equal(h.join(2).state.meta.planet, 'ignis', 'der Pilot ist noch auf Ignis');
  assert.equal(h.join(0).state.meta.planet, 'terra', 'der alte Host war auf Terra');
});
