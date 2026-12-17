/**
 * Bau-Modus [B]: Maschinen-Bausätze aus dem gemeinsamen Lager in der Welt platzieren.
 * Zeigt eine Vorschau (grün = möglich, rot = nicht möglich). Die eigentliche
 * Platzierung entscheidet der Host mit denselben Regeln (Placement.js).
 */
import { MeshBuilder, StandardMaterial, Color3 } from '../core/babylon.js';
import { MACHINES } from './MachineRegistry.js';
import { checkPlacement, footprintOrigin } from './Placement.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';

export class BuildSystem {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.type = null;
    this.ghost = null;
    this.mat = new StandardMaterial('ghostMat', game.scene);
    this.mat.alpha = 0.35;
    this.mat.specularColor = Color3.Black();
    this.mat.disableLighting = true;
    this.placement = null;
  }

  availableKits() {
    const kits = this.game.state.economy.kits || {};
    return Object.keys(kits).filter((k) => kits[k] > 0 && MACHINES[k]);
  }

  toggle() {
    if (this.active) return this.stop();
    const kits = this.availableKits();
    if (!kits.length) {
      this.game.ui.toast('Keine Maschinen-Bausätze im Lager. Kaufe sie im Shop (Reiter "Maschinen").', 'warn');
      return;
    }
    this.active = true;
    this.select(kits.includes(this.type) ? this.type : kits[0]);
  }

  select(type) {
    this.type = type;
    this.ghost?.dispose();
    const s = MACHINES[type].size;
    this.ghost = MeshBuilder.CreateBox('ghost', { width: s, height: 3.9, depth: s }, this.game.scene);
    this.ghost.material = this.mat;
    this.ghost.isPickable = false;
    this.ghost.isVisible = false;
  }

  cycle(dir) {
    const kits = this.availableKits();
    if (!kits.length) return this.stop();
    const i = Math.max(0, kits.indexOf(this.type));
    this.select(kits[(i + dir + kits.length) % kits.length]);
  }

  stop() {
    this.active = false;
    this.ghost?.dispose();
    this.ghost = null;
    this.placement = null;
  }

  update(dt, input) {
    if (!this.active) return;
    const g = this.game;
    if (!this.availableKits().includes(this.type)) {
      const kits = this.availableKits();
      if (!kits.length) return this.stop();
      this.select(kits[0]);
    }
    const eye = g.player.eye,
      f = g.player.forward;
    const hit = raycastVoxel(g.state.world, eye.x, eye.y, eye.z, f.x, f.y, f.z, 12);
    this.placement = null;
    if (!hit) {
      this.ghost.isVisible = false;
      return;
    }
    // Immer auf der Oberkante des getroffenen Blocks platzieren
    let by = hit.y;
    if (hit.ny < 0) {
      this.ghost.isVisible = false;
      return;
    }
    const o = footprintOrigin(this.type, hit.x, hit.z);
    const err = checkPlacement(g.state, this.type, o.x, by, o.z, [g.player.pos.x, g.player.pos.y, g.player.pos.z]);
    const s = MACHINES[this.type].size;
    this.ghost.isVisible = true;
    this.ghost.position.set(o.x + s / 2, by + 1 + 1.95, o.z + s / 2);
    this.mat.diffuseColor = err ? new Color3(1, 0.25, 0.2) : new Color3(0.2, 1, 0.4);
    this.mat.emissiveColor = this.mat.diffuseColor.scale(0.6);
    this.placement = { x: o.x, y: by, z: o.z, err };
    if (input.mouse.leftPressed) {
      if (err) {
        g.ui.toast(err, 'warn');
        g.sound.play('error');
      } else {
        g.net.sendToHost({ t: 'placeMachine', type: this.type, x: o.x, y: by, z: o.z });
        g.sound.play('ui');
      }
    }
  }

  dispose() {
    this.stop();
    this.mat.dispose();
  }
}
