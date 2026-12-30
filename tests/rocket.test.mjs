/** Rakete: Der Erstflug ist teuer. Er darf nicht verloren gehen, und danach wissen alle, welcher Planet frei ist und wer wo steht */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostWorld, pad, rich, build, copy } from './host-suite.mjs';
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

/** Flug bis zum Umzug vorspulen; wait = Millisekunden bis zur Landung */
const toSpace = (s, wait = 9000) => {
  s.host.rocketLaunch.at = 0;
  s.host.rocketLaunch.land = Date.now() + wait;
  s.run(0.2);
};

test('Der Host fliegt allein: Sein Spiel zieht um, ohne neu zu laden, der Mitspieler bleibt ungestört und spielt weiter', () => {
  const { s, m, g } = launchSite([1]),
    calls = [];
  s.game.onFlight = (msg, move) => (move(), calls.push(msg));
  s.game.travelTo = () => assert.fail('lädt neu');
  s.go();
  toSpace(s);
  assert.equal(calls.length, 1);
  assert.deepEqual([s.host.home, s.host.cur, s.state.meta.planet, s.state.planets.current], ['ignis', 'ignis', 'ignis', 'ignis']);
  const pad = s.state.machines.get(calls[0].arrival.id);
  assert.deepEqual([pad.stage, pad.fuel], [3, 10], 'die Rakete steht am Ziel bereit, halb voll');
  // der Mitspieler ist noch auf Terra: keine Reise, die Rampe ist leer, abbauen geht weiter
  const got = g[0].pull();
  assert.ok(!got.some((q) => q.t === 'travel'));
  assert.ok(got.some((q) => q.t === 'moved' && q.planet === 'ignis' && q.ids.includes('host')));
  assert.equal(g[0].state.meta.planet, 'terra');
  assert.deepEqual([g[0].state.machines.get(m.id).stage, g[0].state.machines.get(m.id).seats], [0, []]);
  assert.deepEqual(s.host.otherPlanets(), ['terra']);
  s.host.withPlanet('terra', () => s.host.setBlock(X, Y + 5, Z, 1));
  s.run(0.2);
  g[0].pull();
  assert.equal(g[0].state.world.getBlock(X, Y + 5, Z), 1);
  // gespeichert steht jede Rakete nur einmal da
  const saved = s.state.serialize();
  assert.equal(saved.planetData.terra.machines.filter((q) => q.stage).length + saved.machines.filter((q) => q.stage).length, 1);
});

test('Die Crew bekommt den ganzen Zielplaneten mit auf den Weg, und danach stimmen alle Kopien überein', () => {
  const { s, g } = launchSite([1, 2]);
  s.host.withPlanet('ignis', () => s.host.setBlock(3, 40, 3, 1)); // dort war schon jemand
  s.go('g1');
  toSpace(s);
  const msg = g[0].pull().find((q) => q.t === 'travel');
  assert.ok(msg?.live && msg.data, 'ohne Neuladen');
  assert.ok(msg.wait > 8000 && msg.wait <= 9000);
  assert.ok(msg.data.machines.some((q) => q.id === msg.arrival.id && q.stage === 3));
  assert.deepEqual(Object.fromEntries(msg.players.map((p) => [p.id, p.planet])), { host: 'terra', g1: 'ignis', g2: 'terra' });
  // so schaltet das Spiel des Mitspielers um (Game.onFlight)
  const st = g[0].state;
  st.planetData.ignis = msg.data;
  st.switchPlanet('ignis');
  st.meta.rev = msg.rev;
  assert.equal(st.world.getBlock(3, 40, 3), 1);
  // Änderungen kommen ab jetzt vom neuen Planeten an, die vom alten nicht mehr
  s.host.withPlanet('ignis', () => s.host.setBlock(4, 40, 3, 1));
  s.host.setBlock(5, 40, 3, 1);
  s.run(0.2);
  g[0].pull();
  assert.equal(st.world.getBlock(4, 40, 3), 1);
  assert.notEqual(st.world.getBlock(5, 40, 3), 1);
  assert.deepEqual(copy([...st.machines.keys()]), msg.data.machines.map((q) => q.id));
});

test('Fliegt die ganze Gruppe, wird der alte Planet eingepackt und beim Rückflug unverändert wieder ausgepackt', () => {
  const { s, m, g } = launchSite([1]);
  s.game.onFlight = (msg, move) => move();
  s.host.setBlock(X, Y + 6, Z, 1);
  s.send({ t: 'rseat', id: m.id, on: true }, 'g1');
  s.go();
  toSpace(s);
  assert.deepEqual([Object.keys(s.state.live), Object.keys(s.host.pctx), s.host.otherPlanets()], [[], [], []]);
  assert.ok(s.state.planetData.terra.machines.some((q) => q.id === m.id));
  // Rückflug vom Landeplatz
  const pad = [...s.state.machines.values()].find((q) => q.stage === 3);
  for (const who of ['host', 'g1']) {
    s.at(pad.x + 2, pad.baseY + 1, pad.z + 2, who);
    s.send({ t: 'rseat', id: pad.id, on: true }, who);
  }
  s.send({ t: 'rdest', id: pad.id, planet: 'terra' });
  s.send({ t: 'rlaunch', id: pad.id });
  assert.ok(pad.launchAt, s.fails().at(-1));
  toSpace(s);
  assert.equal(s.state.meta.planet, 'terra');
  assert.equal(s.state.world.getBlock(X, Y + 6, Z), 1);
  assert.equal(s.state.machines.get(m.id).stage, 3, 'zurück auf der eigenen Rampe');
  assert.equal(g[0].pull().filter((q) => q.t === 'travel').length, 2);
});
