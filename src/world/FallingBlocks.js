/**
 * Darstellung fallender Blöcke (Sand, Kies) bei allen Spielern.
 *
 * Der Host entscheidet, wann ein Block fällt und wo er landet ('fb' / 'fl' Ereignisse).
 * Hier wird nur die Bewegung mit derselben Physik nachgespielt, damit der Fall flüssig
 * aussieht; trifft der Block lokal schon auf Grund, wartet er dort auf die Landung.
 */
import { MeshBuilder, Vector4 } from '../core/babylon.js';
import { SOLID, BLOCKS } from './BlockRegistry.js';
import { ATLAS_COLS, ATLAS_ROWS } from './TextureAtlas.js';

export class FallingBlocks {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    /** Vorlage je Block-ID */
    this.templates = new Map();
    /** fid -> { mesh, x, z, y, vy, landed, t } */
    this.items = new Map();
  }

  template(id) {
    if (this.templates.has(id)) return this.templates.get(id);
    const [top, side, bottom] = this.game.chunks.tiles[id] || [0, 0, 0];
    const uv = (t) => {
      const c = (t ?? 0) % ATLAS_COLS,
        r = Math.floor((t ?? 0) / ATLAS_COLS);
      return new Vector4(c / ATLAS_COLS, r / ATLAS_ROWS, (c + 1) / ATLAS_COLS, (r + 1) / ATLAS_ROWS);
    };
    const s = uv(side);
    const mesh = MeshBuilder.CreateBox('fallTpl_' + id, { size: 0.999, faceUV: [s, s, s, s, uv(top), uv(bottom ?? top)] }, this.scene);
    mesh.material = this.game.chunks.material;
    mesh.isPickable = false;
    mesh.isVisible = false;
    this.templates.set(id, mesh);
    return mesh;
  }

  start(fid, x, y, z, id) {
    if (this.items.has(fid)) return;
    const mesh = this.template(id).createInstance('fall_' + fid);
    mesh.isPickable = false;
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.items.set(fid, { mesh, id, x, z, y, vy: 0, landed: false, t: 0 });
  }

  land(fid, y) {
    const it = this.items.get(fid);
    if (!it || it.removeAt) return;
    // kurz stehen lassen, bis der Chunk mit dem gelandeten Block neu gezeichnet ist (kein Flackern)
    if (Number.isFinite(y)) it.y = y;
    it.landed = true;
    it.mesh.position.y = it.y + 0.5;
    it.removeAt = it.t + 0.15;
    // Aufprall-Geräusch (gedrosselt, damit Einstürze nicht dröhnen)
    const now = performance.now();
    if (now - (this.lastSound || 0) < 70) return;
    this.lastSound = now;
    const cam = this.scene.activeCamera?.position;
    const d = cam ? Math.hypot(cam.x - it.x - 0.5, cam.y - it.y, cam.z - it.z - 0.5) : 0;
    this.game.sound?.playBlock(BLOCKS[it.id], 'hit', Math.max(0, 0.7 - d / 30));
  }

  update(dt) {
    if (!this.items.size) return;
    const w = this.game.state.world;
    for (const [fid, it] of this.items) {
      it.t += dt;
      // Sicherheitsnetz, falls ein 'fl' verloren ging
      if (it.t > 12 || (it.removeAt && it.t >= it.removeAt)) {
        it.mesh.dispose();
        this.items.delete(fid);
        continue;
      }
      if (it.landed) continue;
      it.vy = Math.min(30, it.vy + 25 * dt);
      const ny = it.y - it.vy * dt;
      for (let c = Math.ceil(it.y) - 1; c >= Math.floor(ny); c--) {
        if (SOLID[w.getBlock(it.x, c, it.z)]) {
          it.y = c + 1;
          it.landed = true;
          break;
        }
      }
      if (!it.landed) it.y = ny;
      it.mesh.position.y = it.y + 0.5;
    }
  }

  dispose() {
    for (const it of this.items.values()) it.mesh.dispose();
    this.items.clear();
    for (const t of this.templates.values()) t.dispose();
    this.templates.clear();
  }
}
