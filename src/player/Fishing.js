/**
 * Angeln (seit 0.11): Rechtsklick auf Wasser (auf Ignis: Lava) wirft den Schwimmer aus, taucht er ab,
 * holt ein zweiter Rechtsklick den Fisch ein. Was beißt, würfelt der Host (Nature.js).
 */
import { MeshBuilder, StandardMaterial, Color3, Vector3, TransformNode } from '../core/babylon.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { FLUID } from '../world/BlockRegistry.js';
import { ROD_RANGE, BITE_S } from '../resources/Nature.js';

export class Fishing {
  constructor(game) {
    this.game = game;
    this.float = null;
    this.line = null;
    /** 'wait' = Schwimmer liegt, 'bite' = zappelt */
    this.state = null;
    this.t = 0;
  }

  get active() {
    return this.game.playerState.activeItem === 'rod';
  }

  hint() {
    if (this.state === 'bite') return '<span class="key">Rechtsklick</span>Jetzt einholen!';
    if (this.state) return 'Warte, bis der Schwimmer abtaucht … · <span class="key">Rechtsklick</span>einholen';
    return '<span class="key">Rechtsklick</span>auf Wasser: Angel auswerfen';
  }

  update(dt, input, locked) {
    if (this.state && (!this.active || Vector3.Distance(this.game.player.eye, this.at) > ROD_RANGE + 6)) this.reel(true);
    if (this.active && locked && input.mouse.rightPressed) this.state ? this.reel() : this.cast();
    if (!this.state) return;
    this.t += dt;
    if (this.state === 'bite' && this.t > BITE_S) {
      this.game.ui.toast('Zu langsam – der Fisch ist weg.', 'info');
      return this.reel(true);
    }
    const p = this.at;
    const fly = Math.min(1, this.fly + dt * 2.2);
    if (this.fly < 1 && fly >= 1) {
      this.game.effects.burst(p.x, p.y, p.z, this.lava ? '#ff8a1a' : '#9fd0ff', 8, 0.5);
      this.game.sound.playFx(this.lava ? 'sizzle' : 'bucket', 0.4);
    }
    this.fly = fly;
    const e = this.hand();
    const dip = this.state === 'bite' ? -0.22 + Math.sin(this.t * 22) * 0.08 : Math.sin(performance.now() / 420) * 0.03;
    this.float.position.set(e.x + (p.x - e.x) * fly, e.y + (p.y - e.y) * fly + Math.sin(fly * Math.PI) * 1.6 + (fly >= 1 ? dip : 0), e.z + (p.z - e.z) * fly);
    this.drawLine(e);
  }

  /** Spitze der Angel vor dem Spieler */
  hand() {
    const p = this.game.player,
      f = p.forward;
    return new Vector3(p.eye.x + f.x * 0.9 + Math.cos(p.yaw) * 0.32, p.eye.y + f.y * 0.9 + 0.22, p.eye.z + f.z * 0.9 - Math.sin(p.yaw) * 0.32);
  }

  drawLine(e) {
    const q = this.float.position,
      pts = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      pts.push(new Vector3(e.x + (q.x - e.x) * k, e.y + (q.y + 0.08 - e.y) * k - Math.sin(k * Math.PI) * 0.35, e.z + (q.z - e.z) * k));
    }
    this.line = MeshBuilder.CreateLines('fishLine', { points: pts, updatable: true, instance: this.line || undefined }, this.game.scene);
    this.line.color = new Color3(0.92, 0.94, 0.97);
    this.line.isPickable = false;
  }

  cast() {
    const g = this.game,
      e = g.player.eye,
      f = g.player.forward;
    const t = raycastVoxel(g.state.world, e.x, e.y, e.z, f.x, f.y, f.z, ROD_RANGE, { fluids: true });
    if (!t || !FLUID[t.id]) return g.ui.toast('Ziele auf Wasser – auf Ignis auf Lava.', 'warn');
    if ((this.cd || 0) > performance.now()) return;
    this.cd = performance.now() + 600;
    this.lava = FLUID[t.id] === 2;
    this.at = new Vector3(e.x + f.x * t.dist, t.y + 0.9, e.z + f.z * t.dist);
    this.at.x = Math.min(t.x + 0.9, Math.max(t.x + 0.1, this.at.x));
    this.at.z = Math.min(t.z + 0.9, Math.max(t.z + 0.1, this.at.z));
    this.state = 'wait';
    this.fly = 0;
    this.t = 0;
    this.float ??= this.buildFloat();
    this.float.setEnabled(true);
    g.net.sendToHost({ t: 'fishCast', x: t.x, y: t.y, z: t.z });
  }

  buildFloat() {
    const scene = this.game.scene,
      n = new TransformNode('float', scene);
    this.mats = ['#e84d3d', '#ffffff', '#3a424b'].map((c, i) => {
      const m = new StandardMaterial('floatM' + i, scene);
      m.diffuseColor = Color3.FromHexString(c);
      m.emissiveColor = m.diffuseColor.scale(0.3);
      m.specularColor = Color3.Black();
      return m;
    });
    [[0.16, 0.1, 0.05, 0], [0.16, 0.08, -0.04, 1], [0.03, 0.14, 0.16, 2]].forEach(([d, h, y, m]) => {
      const b = MeshBuilder.CreateBox('floatB', { width: d, depth: d, height: h }, scene);
      b.position.y = y;
      b.material = this.mats[m];
      b.isPickable = false;
      b.parent = n;
    });
    return n;
  }

  onBite() {
    if (!this.state) return;
    this.state = 'bite';
    this.t = 0;
    this.game.sound.playFx('bucket', 0.9);
    this.game.effects.burst(this.at.x, this.at.y + 0.1, this.at.z, this.lava ? '#ff8a1a' : '#cfe6ff', 12, 0.7);
  }

  /** Einholen. lost = Fisch weg oder zu weit gelaufen (der Host bricht ab) */
  reel(lost = false) {
    this.game.net.sendToHost({ t: 'fishPull', lost: lost || this.state !== 'bite' });
    this.state = null;
    this.float?.setEnabled(false);
    this.line?.dispose();
    this.line = null;
    this.cd = performance.now() + 500;
  }

  dispose() {
    this.line?.dispose();
    this.float?.dispose();
    this.mats?.forEach((m) => m.dispose());
  }
}
