/** Kamera der Spielfigur: Nach Ruck oder Neigung steht die Welt immer wieder gerade */
import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '../src/core/babylon.js';
import { playerCamera } from '../src/core/SceneManager.js';

/** Schräglage: Höhenanteil der Rechts-Achse des Bildes (0 = waagerecht) */
const roll = (cam) => {
  const m = cam.getViewMatrix(true).m;
  return m[4];
};

test('Nach einem Ruck beim Blick nach unten steht der Horizont beim Umdrehen gerade', () => {
  const cam = playerCamera(new Scene(new NullEngine()));
  for (const pitch of [-1.2, -0.4, 0, 0.6, 1.3]) {
    cam.rotation.set(pitch, 0, 0.04);
    assert.ok(Math.abs(roll(cam)) > 0.005, 'der Ruck selbst ist zu sehen');
    cam.rotation.set(pitch, 0, 0);
    roll(cam);
    for (let yaw = 0; yaw < 6.3; yaw += 0.4)
      for (const p of [-1.5, -0.5, 0, 0.7, 1.5]) {
        cam.rotation.set(p, yaw, 0);
        assert.ok(Math.abs(roll(cam)) < 1e-4, `Ruck bei ${pitch}, Blick ${yaw.toFixed(1)}/${p}: ${roll(cam)}`);
      }
  }
});
