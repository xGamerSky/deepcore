/**
 * Sichtbare Welt-Effekte der Ausrüstung:
 *  - Fackeln (Instanzen) + Lichtpool: die nächstgelegenen Fackeln / Lavaflächen werfen echtes Licht
 *  - Erzscanner: leuchtende Umrisse durch die Wände (eigene Render-Gruppe = immer sichtbar)
 *  - Dynamit: fliegende Stange mit Funken, Explosion mit Druckwelle
 */
import { MeshBuilder, StandardMaterial, Color3, Matrix, Vector3, Quaternion } from '../core/babylon.js';
import { BLOCKS } from './BlockRegistry.js';
import { MACHINES } from '../machines/MachineRegistry.js';
import { simulateThrow, throwPosAt, DYNAMITE } from '../player/Dynamite.js';

const LIGHTS = 4;

export class WorldFx {
  constructor(game) {
    this.game = game;
    const scene = (this.scene = game.scene);

    // ---------------------------------------------------------------- Fackeln
    const stickMat = new StandardMaterial('torchStick', scene);
    stickMat.diffuseColor = new Color3(0.45, 0.3, 0.16);
    stickMat.specularColor = Color3.Black();
    this.stick = MeshBuilder.CreateBox('torchStickTpl', { width: 0.12, height: 0.62, depth: 0.12 }, scene);
    this.stick.material = stickMat;
    const flameMat = new StandardMaterial('torchFlame', scene);
    flameMat.emissiveColor = new Color3(1, 0.78, 0.3);
    flameMat.diffuseColor = Color3.Black();
    flameMat.disableLighting = true;
    this.flame = MeshBuilder.CreateBox('torchFlameTpl', { size: 0.17 }, scene);
    this.flame.material = flameMat;
    const coreMat = new StandardMaterial('torchCore', scene);
    coreMat.emissiveColor = new Color3(1, 1, 0.75);
    coreMat.disableLighting = true;
    this.core = MeshBuilder.CreateBox('torchCoreTpl', { size: 0.09 }, scene);
    this.core.material = coreMat;
    for (const m of [this.stick, this.flame, this.core]) {
      m.isPickable = false;
      m.isVisible = false;
      m.thinInstanceEnablePicking = false;
    }
    this.torchKey = '';
    this.torchList = [];

    // Lichtpool: wird im SceneManager vor allen Materialien angelegt (damit die Shader die Lichter einplanen)
    this.lights = game.sceneManager.poolLights;
    this.t = 0;
    this.lightT = 0;

    // ---------------------------------------------------------------- Scanner
    const scanMat = new StandardMaterial('scanMat', scene);
    scanMat.disableLighting = true;
    scanMat.emissiveColor = Color3.White();
    scanMat.alpha = 0.55;
    scanMat.wireframe = false;
    this.scanBox = MeshBuilder.CreateBox('scanTpl', { size: 0.46 }, scene);
    this.scanBox.material = scanMat;
    this.scanBox.renderingGroupId = 1;
    this.scanBox.isPickable = false;
    this.scanBox.isVisible = false;
    this.scanMat = scanMat;
    this.scanT = 0;

    // ---------------------------------------------------------------- Dynamit
    const dynMat = new StandardMaterial('dynMat', scene);
    dynMat.diffuseColor = new Color3(0.85, 0.15, 0.13);
    dynMat.specularColor = Color3.Black();
    this.dynTpl = MeshBuilder.CreateCylinder('dynTpl', { height: 0.5, diameter: 0.14, tessellation: 8 }, scene);
    this.dynTpl.material = dynMat;
    this.dynTpl.isVisible = false;
    this.dynTpl.isPickable = false;
    this.dyns = new Map();
    this.shake = 0;
  }

  // ------------------------------------------------------------------ Fackeln & Licht

  syncTorches() {
    const torches = this.game.state.torches;
    const key = torches.size + ':' + [...torches.keys()].slice(-3).join('|');
    if (key === this.torchKey) return;
    this.torchKey = key;
    this.torchList = [...torches.values()];
    const n = this.torchList.length;
    const ms = new Float32Array(n * 16),
      mf = new Float32Array(n * 16),
      mc = new Float32Array(n * 16);
    const q = new Quaternion();
    this.torchList.forEach((t, i) => {
      // Wandfackel: von der Wand weg geneigt; Bodenfackel: gerade
      let x = t.x + 0.5,
        y = t.y + 0.31,
        z = t.z + 0.5;
      if (!t.ny) {
        x -= t.nx * 0.36;
        z -= t.nz * 0.36;
        y += 0.12;
        Quaternion.FromEulerAnglesToRef(t.nz * 0.42, 0, -t.nx * 0.42, q);
      } else q.set(0, 0, 0, 1);
      const m = Matrix.Compose(new Vector3(1, 1, 1), q, new Vector3(x, y, z));
      m.copyToArray(ms, i * 16);
      // Flamme an der Spitze (Neigung berücksichtigen)
      const tip = Vector3.TransformCoordinates(new Vector3(0, 0.36, 0), m);
      t.light = tip;
      Matrix.Translation(tip.x, tip.y, tip.z).copyToArray(mf, i * 16);
      Matrix.Translation(tip.x, tip.y - 0.02, tip.z).copyToArray(mc, i * 16);
    });
    this.stick.thinInstanceSetBuffer('matrix', ms, 16, true);
    this.flame.thinInstanceSetBuffer('matrix', mf, 16, true);
    this.core.thinInstanceSetBuffer('matrix', mc, 16, true);
    for (const m of [this.stick, this.flame, this.core]) m.isVisible = n > 0;
  }

  updateLights(dt) {
    this.lightT -= dt;
    const pos = this.game.player.pos;
    if (this.lightT <= 0) {
      this.lightT = 0.25;
      const cand = [];
      for (const t of this.torchList) {
        if (!t.light) continue;
        const d = (t.light.x - pos.x) ** 2 + (t.light.y - pos.y) ** 2 + (t.light.z - pos.z) ** 2;
        if (d < 30 * 30) cand.push({ x: t.light.x, y: t.light.y, z: t.light.z, d, lava: false });
      }
      for (const m of this.game.state.machines.values()) {
        const range = MACHINES[m.type]?.light;
        if (!range || !this.game.machines.isLit(m)) continue;
        const y = m.baseY + 1 + (m.type === 'floodlight' ? 4.6 : 2.4);
        const d = (m.x + 0.5 - pos.x) ** 2 + (y - pos.y) ** 2 + (m.z + 0.5 - pos.z) ** 2;
        // Lampen haben Vorrang vor Fackeln in ähnlicher Entfernung
        if (d < 60 * 60) cand.push({ x: m.x + 0.5, y, z: m.z + 0.5, d: d * 0.6, lava: false, lamp: range });
      }
      for (const l of this.game.siteFx.lampsNear(pos)) cand.push(l);
      for (const l of this.game.deepFx.lampsNear(pos)) cand.push(l);
      for (const l of this.game.abyssFx.lampsNear(pos)) cand.push(l);
      for (const l of this.game.chunks.lavaLightsNear(pos, 26)) cand.push(l);
      cand.sort((a, b) => a.d - b.d);
      this.active = cand.slice(0, LIGHTS);
    }
    const act = this.active || [];
    for (let i = 0; i < LIGHTS; i++) {
      const l = this.lights[i];
      const c = act[i];
      if (!c) {
        l.intensity = 0;
        continue;
      }
      l.position.set(c.x, c.y, c.z);
      const flick = 0.9 + Math.sin(this.t * (9 + i * 1.7)) * 0.06 + Math.sin(this.t * (23 + i * 3.1)) * 0.04;
      if (c.lamp) {
        c.col ? l.diffuse.set(...c.col) : l.diffuse.set(1, 0.9, 0.72);
        l.range = c.lamp;
        l.intensity = c.lamp > 30 ? 1.7 : 1.25;
      } else if (c.lava) {
        l.diffuse.set(1, 0.42, 0.12);
        l.range = 12;
        l.intensity = 1.1 * flick;
      } else {
        l.diffuse.set(1, 0.72, 0.38);
        l.range = 11;
        l.intensity = 1.0 * flick;
      }
    }
    // Flammen flackern (Farbe statt Skalierung – Skalieren würde alle Instanzen verschieben)
    const f = 0.85 + Math.sin(this.t * 14) * 0.1 + Math.sin(this.t * 31) * 0.05;
    this.flame.material.emissiveColor.set(1, 0.62 + f * 0.18, 0.22 + f * 0.1);
  }

  // ------------------------------------------------------------------ Erzscanner

  /** Markiert wertvolle Blöcke im Umkreis; liefert Zusammenfassung */
  scan(center, radius = 14) {
    const w = this.game.state.world;
    const cx = Math.floor(center.x),
      cy = Math.floor(center.y),
      cz = Math.floor(center.z);
    const found = [];
    for (let y = cy - radius; y <= cy + radius; y++)
      for (let z = cz - radius; z <= cz + radius; z++)
        for (let x = cx - radius; x <= cx + radius; x++) {
          const dd = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2;
          if (dd > radius * radius) continue;
          const b = BLOCKS[w.getBlock(x, y, z)];
          if (!b || !b.solid) continue;
          if (b.type !== 'ore' && b.key !== 'treasure') continue;
          found.push({ x, y, z, b, d: Math.sqrt(dd) });
        }
    found.sort((a, b) => a.d - b.d);
    // Pro Erzart höchstens 30 Markierungen, wertvolle zuerst – sonst überdecken häufige Erze (Quarz, Feuerstein) alles
    const perKind = new Map();
    const list = [];
    for (const f of [...found].sort((a, b) => (b.b.value || 0) - (a.b.value || 0) || a.d - b.d)) {
      const k = perKind.get(f.b.key) || 0;
      if (k >= 30 || f.d < 1.2) continue;
      perKind.set(f.b.key, k + 1);
      list.push(f);
      if (list.length >= 160) break;
    }
    const n = list.length;
    const mats = new Float32Array(n * 16),
      cols = new Float32Array(n * 4);
    list.forEach((f, i) => {
      // wertvollere Funde leicht größer
      const sc = 0.8 + Math.min(0.7, (f.b.value || 0) / 120);
      Matrix.Scaling(sc, sc, sc).multiply(Matrix.Translation(f.x + 0.5, f.y + 0.5, f.z + 0.5)).copyToArray(mats, i * 16);
      const c = Color3.FromHexString(f.b.key === 'treasure' ? '#ffd23f' : f.b.spot || f.b.color);
      cols.set([c.r, c.g, c.b, 1], i * 4);
    });
    this.scanBox.thinInstanceSetBuffer('matrix', mats, 16, true);
    this.scanBox.thinInstanceSetBuffer('color', cols, 4, true);
    this.scanBox.isVisible = n > 0;
    this.scanT = 12;
    return found;
  }

  updateScan(dt) {
    if (this.scanT <= 0) return;
    this.scanT -= dt;
    // sanft pulsieren und am Ende ausblenden
    this.scanMat.alpha = Math.min(1, this.scanT / 2) * (0.5 + Math.sin(this.t * 5) * 0.15);
    if (this.scanT <= 0) this.scanBox.isVisible = false;
  }

  // ------------------------------------------------------------------ Dynamit

  onDynamite(msg) {
    const g = this.game;
    const { pts } = simulateThrow(g.state.world, msg.p, msg.v);
    const mesh = this.dynTpl.clone('dyn_' + msg.id);
    mesh.isVisible = true;
    this.dyns.set(msg.id, { mesh, pts, t: 0, fuseT: 0 });
    g.sound.playFx('fuse', 0.8);
  }

  onBoom(msg) {
    const g = this.game;
    const d = this.dyns.get(msg.id);
    if (d) {
      d.mesh.dispose();
      this.dyns.delete(msg.id);
    }
    const p = new Vector3(msg.x, msg.y, msg.z);
    const dist = Vector3.Distance(p, g.player.eye);
    g.sound.playFx('explosion', Math.max(0.15, 1 - dist / 45));
    for (const c of ['#ffcf5a', '#ff7a1a', '#5b5b5b', '#2f2f2f', '#ffe9a8']) g.effects.burst(msg.x, msg.y + 0.3, msg.z, c, 16, 3.2);
    // Druckwelle + Wackeln
    if (dist < 7) {
      const dir = g.player.pos.subtract(p).normalize();
      const f = (7 - dist) * 1.6;
      g.player.vel.addInPlace(new Vector3(dir.x * f, Math.max(2, dir.y * f + 3), dir.z * f));
      g.player.onGround = false;
    }
    this.shake = Math.max(this.shake, Math.max(0, 0.5 - dist / 40));
  }

  updateDyns(dt) {
    for (const d of this.dyns.values()) {
      d.t += dt;
      const [x, y, z] = throwPosAt(d.pts, Math.min(d.t, DYNAMITE.fuse));
      d.mesh.position.set(x, y + 0.07, z);
      d.mesh.rotation.z = d.t < 1 ? d.t * 9 : Math.PI / 2;
      d.fuseT -= dt;
      if (d.fuseT <= 0) {
        d.fuseT = 0.07;
        this.game.effects.burst(x, y + 0.32, z, Math.random() < 0.5 ? '#ffd36a' : '#ff8a1a', 2, 0.15);
      }
    }
    for (const [id, d] of this.dyns)
      if (d.t > DYNAMITE.fuse + 2) {
        d.mesh.dispose();
        this.dyns.delete(id);
      }
    // Kamera-Wackeln
    if (this.shake > 0) {
      const cam = this.game.sceneManager.camera;
      cam.position.x += (Math.random() - 0.5) * this.shake * 0.5;
      cam.position.y += (Math.random() - 0.5) * this.shake * 0.5;
      this.shake = Math.max(0, this.shake - dt * 1.2);
    }
  }

  update(dt) {
    this.t += dt;
    this.syncTorches();
    this.updateLights(dt);
    this.updateScan(dt);
    this.updateDyns(dt);
  }

  dispose() {
    for (const m of [this.stick, this.flame, this.core, this.scanBox, this.dynTpl]) m.dispose();
    for (const d of this.dyns.values()) d.mesh.dispose();
  }
}
