/** Waffen in der Hand (src/player/WeaponModels.js): jedes Modell ist vollständig, sauber und nicht zu schwer */
import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPON_ARTS, weaponData, BOW_GRIP } from '../src/player/WeaponModels.js';
import { RARITIES, WEAPON_KEYS, itemArt, makeItem } from '../src/adventure/Rules.js';

const box = (d, k) => {
  let lo = Infinity,
    hi = -Infinity;
  for (let i = k; i < d.positions.length; i += 3) {
    lo = Math.min(lo, d.positions[i]);
    hi = Math.max(hi, d.positions[i]);
  }
  return [lo, hi];
};

test('Jede Seltenheit und jede Waffenart hat ein eigenes Modell', () => {
  assert.equal(WEAPON_ARTS.length, RARITIES.length * WEAPON_KEYS.length);
  for (const r of RARITIES) for (const k of WEAPON_KEYS) assert.ok(WEAPON_ARTS.includes(`${r.q}_${k}`), `${r.q}_${k}`);
});

test('Was der Held trägt, findet sein Modell', () => {
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const weapon of WEAPON_KEYS) for (let rarity = 0; rarity < RARITIES.length; rarity++) assert.ok(WEAPON_ARTS.includes(itemArt(makeItem(rnd, 10, { slot: 'weapon', weapon, rarity }))));
});

test('Gitter sind vollständig: keine Lücken in den Zahlen, Normalen mit Länge 1, gültige Dreiecke', () => {
  for (const a of WEAPON_ARTS) {
    const d = weaponData(a),
      n = d.positions.length / 3;
    assert.equal(d.normals.length, n * 3, a);
    assert.equal(d.colors.length, n * 4, a);
    assert.equal(d.uvs.length, n * 2, a);
    for (const k of ['positions', 'normals', 'colors', 'uvs']) assert.ok(d[k].every(Number.isFinite), `${a} ${k}`);
    assert.ok(d.indices.length % 3 === 0 && d.indices.every((i) => i >= 0 && i < n), a);
    let bad = 0;
    for (let i = 0; i < n; i++) if (Math.abs(Math.hypot(d.normals[i * 3], d.normals[i * 3 + 1], d.normals[i * 3 + 2]) - 1) > 0.01) bad++;
    assert.ok(bad < n * 0.02, `${a}: ${bad} von ${n} Normalen`);
    assert.ok(d.indices.length / 3 < 20000, `${a}: ${d.indices.length / 3} Dreiecke`);
  }
});

test('Größe und Griff passen zur Hand', () => {
  const tall = { sword: [0.6, 0.8], heavy: [0.7, 0.9], dagger: [0.4, 0.56], bow: [0.7, 0.8], staff: [0.82, 0.95] };
  for (const a of WEAPON_ARTS) {
    const d = weaponData(a),
      kind = a.slice(2),
      [lo, hi] = box(d, 1),
      [x0, x1] = box(d, 0);
    assert.ok(hi - lo > tall[kind][0] && hi - lo < tall[kind][1], `${a}: ${(hi - lo).toFixed(2)} m hoch`);
    assert.ok(lo > -0.06 && x1 - x0 < 0.34, `${a}: ${(x1 - x0).toFixed(2)} m breit`);
    if (kind === 'bow') assert.ok(Math.abs((lo + hi) / 2 - BOW_GRIP) < 0.01, `${a}: Griff in der Mitte`);
  }
});
