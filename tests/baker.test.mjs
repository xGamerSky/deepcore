/** Verschmolzene Maschinenteile: sehen gleich aus, lösen sich bei jeder Änderung sofort auf und hinterlassen nichts */
import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene, FreeCamera, Vector3, TransformNode, MeshBuilder, StandardMaterial } from '../src/core/babylon.js';
import { MeshBaker } from '../src/machines/MeshBaker.js';

function machine() {
  const scene = new Scene(new NullEngine());
  new FreeCamera('c', new Vector3(0, 0, -5), scene);
  const root = new TransformNode('machine', scene),
    body = new TransformNode('body', scene);
  root.position.set(100, 5, -40);
  body.parent = root;
  const a = new StandardMaterial('a', scene),
    b = new StandardMaterial('b', scene);
  const box = (x, mat, parent = body) => {
    const m = MeshBuilder.CreateBox('box' + x, { size: 1 }, scene);
    m.position.x = x;
    m.material = mat;
    m.parent = parent;
    return m;
  };
  const rotor = new TransformNode('rotor', scene);
  rotor.parent = body;
  const parts = [box(0, a), box(2, a), box(4, a), box(6, b), box(8, b)],
    blades = [box(1, a, rotor), box(-1, a, rotor)];
  return { scene, root, body, rotor, parts, blades, a, b, baker: new MeshBaker(scene, root) };
}
const shown = (m) => m.scene.meshes.length;
const run = (m, seconds, each) => {
  for (let t = 0; t < seconds; t += 0.05) {
    each?.(t);
    m.baker.update(0.05, true);
  }
};

test('ruhende Teile werden je Material verschmolzen, an derselben Stelle', () => {
  const m = machine();
  run(m, 2);
  assert.equal(shown(m), 2);
  const [x0, x1] = [Math.min(...m.baker.baked.map((q) => (q.computeWorldMatrix(true), q.getBoundingInfo().boundingBox.minimumWorld.x))), Math.max(...m.baker.baked.map((q) => q.getBoundingInfo().boundingBox.maximumWorld.x))];
  assert.ok(Math.abs(x0 - 98.5) < 1e-4 && Math.abs(x1 - 108.5) < 1e-4, `${x0}…${x1}`);
});

test('drehende Teile bleiben einzeln, der Rest wird trotzdem verschmolzen', () => {
  const m = machine();
  run(m, 3, (t) => (m.rotor.rotation.y = t + 0.01));
  assert.equal(shown(m), 2 + m.blades.length);
  assert.ok(m.blades.every((q) => m.scene.meshes.includes(q)));
});

test('Materialwechsel, Ausblenden und Verschieben zeigen im selben Bild wieder die Einzelteile', () => {
  for (const change of [(m) => (m.parts[0].material = m.b), (m) => m.parts[1].setEnabled(false), (m) => (m.body.scaling.y = 0.5), (m) => m.parts[4].dispose()]) {
    const m = machine();
    run(m, 2);
    assert.equal(shown(m), 2);
    change(m);
    m.baker.update(0.05, true);
    assert.equal(m.baker.baked.length, 0);
    assert.ok(m.parts.every((q) => q.isDisposed() || m.scene.meshes.includes(q)));
    run(m, 2);
    assert.ok(m.baker.baked.length > 0, 'nach kurzer Ruhe wieder verschmolzen');
  }
});

test('bewegt sich die ganze Maschine, bleibt sie verschmolzen', () => {
  const m = machine();
  run(m, 2);
  m.root.position.x += 3;
  m.baker.update(0.05, true);
  assert.equal(shown(m), 2);
});

test('Abbauen hinterlässt nichts', () => {
  const m = machine();
  run(m, 2);
  m.baker.dispose();
  m.root.dispose();
  assert.equal(shown(m), 0);
  assert.equal(m.scene.geometries.length, 0);
});
