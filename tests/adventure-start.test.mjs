/** Abenteuermodus: Einstieg und Balance über alle Level */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document ??= { getElementById: () => null, documentElement: {}, body: null };
const { Tutorial, ADV_STEPS } = await import('../src/ui/Tutorial.js');
const { treeMax } = await import('../src/adventure/Talents.js');
const R = await import('../src/adventure/Rules.js');
const { ACTION_BY_ID } = await import('../src/core/KeyBindings.js');
const { tr, setLanguage } = await import('../src/core/i18n.js');

const setup = (settings = {}, hero = {}) => {
  const h = { ...R.newHero(), ...hero };
  const g = {
    state: { meta: { mode: 'adventure' } },
    profile: { settings },
    playerState: { stats: {} },
    player: { pos: { x: 0, z: 0 } },
    ui: {},
    sound: { play() {} },
    updateSettings: (o) => Object.assign(settings, o),
  };
  // wie im Spiel: Den Helden gibt es erst nach dem Tutorial
  const t = new Tutorial(g);
  g.adventure = { hero: h, time: 0, dodgeAt: -9 };
  const run = (s) => {
    for (let k = 0; k < s * 10; k++) {
      g.adventure.time += 0.1;
      t.update(0.1);
    }
  };
  return { g, t, h, run, settings };
};

test('Einführung startet für neue Helden, hakt sich selbst ab und kommt nicht wieder', () => {
  const s = setup();
  s.run(4);
  assert.ok(s.t.active);
  s.g.player.pos = { x: 9, z: 9 };
  s.run(1);
  assert.equal(s.t.step, 1);
  s.h.quests.push({});
  s.run(1);
  s.g.ui.current = { key: 'hero' };
  s.run(1);
  s.g.ui.current = null;
  s.h.kills = 2;
  s.run(1);
  assert.equal(ADV_STEPS[s.t.step].id, 'dodge');
  s.g.adventure.dodgeAt = s.g.adventure.time;
  s.run(1);
  s.run(60);
  assert.ok(!s.t.active);
  assert.equal(s.settings.tutorialAdv, 'done');
  assert.equal(s.settings.tutorial, undefined, 'die Einführung im Bergbau bleibt unberührt');
  const again = setup(s.settings);
  again.run(5);
  assert.ok(!again.t.active);
});

test('Erfahrene Helden sehen keine Einführung, von Hand gestartet schon', () => {
  const s = setup({}, { level: 7, done: 12 });
  s.run(5);
  assert.ok(!s.t.active);
  s.t.restart();
  assert.ok(s.t.active);
  s.t.disable();
  s.run(5);
  assert.ok(!s.t.active);
});

test('Tipps: Tasten gibt es wirklich, alle Texte sind übersetzt', () => {
  try {
    setLanguage('en');
  } catch {
    /* ohne Seite gibt es nichts zu beobachten */
  }
  for (const st of ADV_STEPS) {
    for (const [, id] of st.text.matchAll(/\{(\w+)\}/g)) assert.ok(ACTION_BY_ID[id], id);
    for (const x of [st.title, ...st.text.split(/<[^>]+>|\{\w+\}/)].map((q) => q.trim()).filter((q) => /[a-zäöü]{2}/i.test(q) && q !== 'F1')) assert.notEqual(tr(x), x, x);
  }
});

test('Normale Monster bleiben auf jedem Level ein Gegner: weder ein Schlag noch eine Ewigkeit', () => {
  const rarity = (l) => (l < 3 ? 0 : l < 10 ? 1 : l < 25 ? 2 : l < 42 ? 3 : 4);
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const l of [1, 3, 6, 10, 15, 20, 28, 36, 45, 55, 60, 65, 70, 76, 80]) {
    let hp = 0,
      dmg = 0,
      st;
    for (let i = 0; i < 60; i++) {
      const h = R.newHero();
      h.level = l;
      if (l > 1) for (const s of R.SLOT_KEYS) h.gear[s] = R.makeItem(rnd, l, { slot: s, weapon: 'sword', rarity: rarity(l) });
      st = R.heroStats(h);
      hp += st.maxHp / 60;
      dmg += (st.min + st.max) / 120;
    }
    for (const k of R.MONSTERS) {
      if (R.MOBS[k].from > l || R.MOBS[k].from < l / 2 - 5) continue;
      // mit den Talenten, die man auf diesem Level haben kann (siehe adventure-leveling.test.mjs)
      const need = R.mobHp(k, l) / (dmg * (1 + 0.55 * Math.min(1, (l - 1) / treeMax('sword')))),
        part = (R.mobDmg(k, l) * R.soak(st, l)) / hp;
      assert.ok(need > 1.8 && need < 18, `${k} ${l}: ${need.toFixed(1)} Schläge`);
      // große, langsame Gegner holen lange sichtbar aus und dürfen härter treffen
      assert.ok(part > 0.045 && part < (R.MOBS[k].big ? 0.28 : 0.2), `${k} ${l}: ein Treffer kostet ${(part * 100).toFixed(0)} %`);
    }
  }
});
