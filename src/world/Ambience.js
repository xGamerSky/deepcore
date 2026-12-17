/**
 * Höhlen-Atmosphäre (rein lokal, jeder Spieler berechnet sie selbst):
 *  - Wassertropfen fallen von Höhlendecken und plätschern auf den Boden
 *  - Lavaflächen sprühen Funken und blubbern
 *  - Fledermaus-Schwärme flattern durch größere Höhlen
 *  - Echo und tiefes Grollen werden mit der Tiefe stärker
 */
import { MeshBuilder, StandardMaterial, Color3, Color4, Vector3, TransformNode } from '../core/babylon.js';
import { SOLID, FLUID } from './BlockRegistry.js';

const MAX_P = 160;
const rnd = (a, b) => a + Math.random() * (b - a);

export class Ambience {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.world = game.state.world;
    this.sound = game.sound;

    // Partikel (eigene Schwerkraft je Partikel, leuchtend)
    const base = (this.base = MeshBuilder.CreateBox('ambP', { size: 0.07 }, this.scene));
    const m = new StandardMaterial('ambPMat', this.scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.White();
    base.material = m;
    base.registerInstancedBuffer('color', 4);
    base.instancedBuffers.color = new Color4(1, 1, 1, 1);
    base.isVisible = false;
    base.isPickable = false;
    this.pool = [];
    this.live = [];

    // Fledermaus-Vorlagen
    const batMat = new StandardMaterial('batMat', this.scene);
    batMat.disableLighting = true;
    batMat.emissiveColor = new Color3(0.13, 0.1, 0.12);
    this.batMat = batMat;
    this.bats = [];

    this.drips = [];
    this.lava = [];
    this.scanT = 0;
    this.lavaT = 0;
    this.dripT = 1;
    this.sparkT = 0;
    this.popT = 3;
    this.batT = rnd(12, 25);
    this.open = 0;
    this.openT = 0;
  }

  // ------------------------------------------------------------------ Partikel

  _spawn(x, y, z, vx, vy, vz, g, life, col, size = 1, onLand = null) {
    let p = this.pool.pop();
    if (!p) {
      if (this.live.length >= MAX_P) return;
      const inst = this.base.createInstance('ap');
      inst.isPickable = false;
      p = { inst, vel: new Vector3() };
    }
    p.inst.setEnabled(true);
    p.inst.position.set(x, y, z);
    p.inst.scaling.setAll(size);
    p.size = size;
    p.inst.instancedBuffers.color = col;
    p.vel.set(vx, vy, vz);
    p.g = g;
    p.life = p.max = life;
    p.onLand = onLand;
    this.live.push(p);
  }

  _updateParticles(dt) {
    const w = this.world;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      const pos = p.inst.position;
      p.vel.y -= p.g * dt;
      pos.x += p.vel.x * dt;
      pos.y += p.vel.y * dt;
      pos.z += p.vel.z * dt;
      let dead = p.life <= 0;
      if (!dead && p.onLand && p.vel.y < 0 && SOLID[w.getBlock(Math.floor(pos.x), Math.floor(pos.y), Math.floor(pos.z))]) {
        p.onLand(pos.x, Math.floor(pos.y) + 1.02, pos.z);
        dead = true;
      }
      if (dead) {
        p.inst.setEnabled(false);
        this.live.splice(i, 1);
        this.pool.push(p);
      } else if (!p.onLand) {
        p.inst.scaling.setAll(p.size * Math.max(0.15, p.life / p.max));
      }
    }
  }

  // ------------------------------------------------------------------ Umgebung abtasten

  /** Sucht Tropfstellen: feste Decke über Luft, mit Boden darunter */
  _scanDrips(px, py, pz) {
    const w = this.world;
    const out = [];
    for (let i = 0; i < 40 && out.length < 8; i++) {
      const x = Math.floor(px + rnd(-9, 9));
      const z = Math.floor(pz + rnd(-9, 9));
      let y = Math.floor(py);
      if (SOLID[w.getBlock(x, y, z)]) continue;
      let top = null;
      for (let k = 1; k <= 7; k++) {
        const id = w.getBlock(x, y + k, z);
        if (FLUID[id]) break;
        if (SOLID[id]) {
          top = y + k;
          break;
        }
      }
      if (top === null || top - y < 2) continue;
      out.push({ x: x + rnd(0.2, 0.8), y: top - 0.04, z: z + rnd(0.2, 0.8) });
    }
    this.drips = out;
  }

  /** Lava mit Luft darüber in der Nähe */
  _scanLava(px, py, pz) {
    const w = this.world;
    const out = [];
    const R = 10;
    const x0 = Math.floor(px), y0 = Math.floor(py), z0 = Math.floor(pz);
    for (let y = y0 - 6; y <= y0 + 4; y++)
      for (let x = x0 - R; x <= x0 + R; x += 1)
        for (let z = z0 - R; z <= z0 + R; z += 1) {
          if (FLUID[w.getBlock(x, y, z)] !== 2) continue;
          const up = w.getBlock(x, y + 1, z);
          if (SOLID[up] || FLUID[up]) continue;
          out.push({ x, y, z });
          if (out.length >= 24) {
            this.lava = out;
            return;
          }
        }
    this.lava = out;
  }

  /** Anteil Luft um den Spieler (0 = enger Tunnel, 1 = große Halle) */
  _openness(px, py, pz) {
    const w = this.world;
    let air = 0, n = 0;
    for (let i = 0; i < 48; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rnd(2, 6);
      const x = Math.floor(px + Math.cos(a) * r);
      const z = Math.floor(pz + Math.sin(a) * r);
      const y = Math.floor(py + rnd(-1, 4));
      n++;
      if (!SOLID[w.getBlock(x, y, z)]) air++;
    }
    return air / n;
  }

  // ------------------------------------------------------------------ Fledermäuse

  _spawnBats(px, py, pz) {
    const w = this.world;
    // Startpunkt: freie Stelle 8–14 m entfernt
    let start = null;
    for (let i = 0; i < 20 && !start; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rnd(8, 14);
      const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r, y = py + rnd(1, 3);
      if (!SOLID[w.getBlock(Math.floor(x), Math.floor(y), Math.floor(z))] && !FLUID[w.getBlock(Math.floor(x), Math.floor(y), Math.floor(z))]) start = new Vector3(x, y, z);
    }
    if (!start) return false;
    const n = 2 + Math.floor(Math.random() * 4);
    const dir = new Vector3(px - start.x, 0, pz - start.z).normalize();
    for (let i = 0; i < n; i++) {
      const root = new TransformNode('bat', this.scene);
      const body = MeshBuilder.CreateBox('batB', { width: 0.1, height: 0.09, depth: 0.16 }, this.scene);
      const wl = MeshBuilder.CreateBox('batL', { width: 0.24, height: 0.015, depth: 0.12 }, this.scene);
      const wr = MeshBuilder.CreateBox('batR', { width: 0.24, height: 0.015, depth: 0.12 }, this.scene);
      for (const m of [body, wl, wr]) {
        m.material = this.batMat;
        m.isPickable = false;
        m.parent = root;
      }
      wl.setPivotPoint(new Vector3(0.12, 0, 0));
      wr.setPivotPoint(new Vector3(-0.12, 0, 0));
      wl.position.x = -0.17;
      wr.position.x = 0.17;
      root.position.copyFrom(start).addInPlaceFromFloats(rnd(-0.8, 0.8), rnd(-0.5, 0.5), rnd(-0.8, 0.8));
      const sp = rnd(4.5, 6.5);
      this.bats.push({ root, wl, wr, vel: dir.scale(sp).addInPlaceFromFloats(rnd(-1, 1), rnd(-0.3, 0.3), rnd(-1, 1)), sp, t: Math.random() * 6, life: rnd(5, 7), chirp: rnd(0.2, 1.5) });
    }
    return true;
  }

  _updateBats(dt, cam) {
    const w = this.world;
    for (let i = this.bats.length - 1; i >= 0; i--) {
      const b = this.bats[i];
      b.t += dt;
      b.life -= dt;
      // Flattern
      const flap = Math.sin(b.t * 28) * 0.9;
      b.wl.rotation.z = flap;
      b.wr.rotation.z = -flap;
      // Zickzack-Flug, weicht Wänden aus
      b.vel.x += Math.sin(b.t * 3.1) * 6 * dt;
      b.vel.z += Math.cos(b.t * 2.7) * 6 * dt;
      b.vel.y += Math.sin(b.t * 4.3) * 3 * dt;
      const p = b.root.position;
      const nx = p.x + b.vel.x * 0.25, ny = p.y + b.vel.y * 0.25, nz = p.z + b.vel.z * 0.25;
      if (SOLID[w.getBlock(Math.floor(nx), Math.floor(p.y), Math.floor(p.z))]) b.vel.x *= -1;
      if (SOLID[w.getBlock(Math.floor(p.x), Math.floor(ny), Math.floor(p.z))]) b.vel.y *= -1;
      if (SOLID[w.getBlock(Math.floor(p.x), Math.floor(p.y), Math.floor(nz))]) b.vel.z *= -1;
      const l = b.vel.length() || 1;
      b.vel.scaleInPlace(b.sp / l);
      p.addInPlace(b.vel.scale(dt));
      b.root.rotation.y = Math.atan2(b.vel.x, b.vel.z);
      b.chirp -= dt;
      if (b.chirp <= 0) {
        b.chirp = rnd(0.6, 2.5);
        const d = Vector3.Distance(p, cam);
        if (d < 18) this.sound.playFx('bat', 0.5 * (1 - d / 18));
      }
      if (b.life <= 0) {
        b.root.dispose(false, true);
        this.bats.splice(i, 1);
      } else if (b.life < 0.6) b.root.scaling.setAll(b.life / 0.6);
    }
  }

  // ------------------------------------------------------------------ Hauptschleife

  update(dt) {
    const g = this.game;
    const player = g.player;
    if (!player) return;
    const cam = g.sceneManager.camera.position;
    const depth = player.depth;
    const p = player.pos;
    const under = depth >= 4 && !player.eyeFluid;
    this._updateParticles(dt);
    this._updateBats(dt, cam);

    // Echo / Grollen: Stärke nach Tiefe und Raumgröße
    this.openT -= dt;
    if (this.openT <= 0) {
      this.openT = 0.5;
      this.open = depth >= 3 ? this._openness(p.x, p.y + 1, p.z) : 0;
    }
    const deep = Math.min(1, depth / 40);
    this.sound.setAmbience?.(under ? deep * (0.35 + this.open * 0.65) : 0, under ? Math.min(1, depth / 300) : 0);

    if (!under) return;

    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 2.5;
      this._scanDrips(p.x, p.y + 0.5, p.z);
    }
    this.lavaT -= dt;
    if (this.lavaT <= 0) {
      this.lavaT = 1.5;
      this._scanLava(p.x, p.y, p.z);
    }

    // Wassertropfen
    this.dripT -= dt;
    if (this.dripT <= 0 && this.drips.length) {
      this.dripT = rnd(0.35, 1.4);
      const d = this.drips[Math.floor(Math.random() * this.drips.length)];
      const col = new Color4(0.45, 0.7, 1, 1);
      const snd = this.sound;
      const spawn = this._spawn.bind(this);
      this._spawn(d.x, d.y, d.z, 0, 0, 0, 16, 3, col, 1.1, (x, y, z) => {
        for (let k = 0; k < 4; k++) spawn(x, y, z, rnd(-0.8, 0.8), rnd(0.8, 1.6), rnd(-0.8, 0.8), 12, 0.3, col, 0.6);
        const dist = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
        if (dist < 14) snd.playFx('drip', 0.55 * (1 - dist / 14));
      });
    }

    // Lavafunken und Blubbern
    if (this.lava.length) {
      this.sparkT -= dt;
      while (this.sparkT <= 0) {
        this.sparkT += 0.07;
        const l = this.lava[Math.floor(Math.random() * this.lava.length)];
        const hot = Math.random();
        this._spawn(l.x + Math.random(), l.y + 0.95, l.z + Math.random(), rnd(-0.6, 0.6), rnd(1.5, 3.5), rnd(-0.6, 0.6), 2.5, rnd(0.8, 1.6), new Color4(1, 0.35 + hot * 0.5, 0.05 + hot * 0.15, 1), rnd(0.6, 1.2));
      }
      this.popT -= dt;
      if (this.popT <= 0) {
        this.popT = rnd(1.2, 3.5);
        const l = this.lava[Math.floor(Math.random() * this.lava.length)];
        const dist = Math.hypot(l.x + 0.5 - cam.x, l.y + 1 - cam.y, l.z + 0.5 - cam.z);
        if (dist < 16) {
          this.sound.playFx('lavapop', 0.6 * (1 - dist / 16));
          for (let k = 0; k < 6; k++) this._spawn(l.x + 0.5, l.y + 1, l.z + 0.5, rnd(-1.5, 1.5), rnd(3, 5), rnd(-1.5, 1.5), 12, 0.8, new Color4(1, 0.55, 0.1, 1), 1.3);
        }
      }
    }

    // Fledermäuse in großen Höhlen
    this.batT -= dt;
    if (this.batT <= 0) {
      this.batT = rnd(25, 60);
      if (depth >= 8 && this.open > 0.55 && this.bats.length === 0) {
        if (!this._spawnBats(p.x, p.y, p.z)) this.batT = 5;
      } else this.batT = rnd(6, 12);
    }
  }

  dispose() {
    for (const p of [...this.live, ...this.pool]) p.inst.dispose();
    this.base.dispose();
    for (const b of this.bats) b.root.dispose(false, true);
    this.bats = [];
    this.sound.setAmbience?.(0, 0);
  }
}
