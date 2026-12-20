/**
 * Liegende Items (wie in Minecraft): kleine, sich drehende Blöcke mit der Textur des Materials.
 *
 * - Der Host verwaltet die Items (state.drops) und verteilt Änderungen als Events.
 * - Dieser Renderer gleicht jeden Frame die Meshes mit state.drops ab.
 * - Aufheben: Wer nah genug dran ist und Platz im Rucksack hat, fragt beim Host an ("pickup").
 */
import { pickupAllowed } from '../player/PickupFilter.js';
import { MeshBuilder, Vector4, StandardMaterial, Color3 } from '../core/babylon.js';
import { BLOCK_BY_KEY } from './BlockRegistry.js';
import { ATLAS_COLS, ATLAS_ROWS } from './TextureAtlas.js';
import { isGearItem } from '../resources/Economy.js';

const SIZE = 0.26;
const PICKUP_RANGE = 1.7;

export class ItemDrops {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.material = game.chunks.material;
    this.tiles = game.chunks.tiles;
    /** Vorlage je Block (unsichtbar), Instanzen je Item */
    this.templates = new Map();
    /** id -> { mesh, y, phase } */
    this.views = new Map();
    this.pending = new Map();
    this.time = 0;
    this.scanT = 0;
  }

  template(key) {
    if (key === 'ladder') {
      if (this.templates.has('ladder')) return this.templates.get('ladder');
      const mesh = MeshBuilder.CreateBox('dropTpl_ladder', { width: SIZE * 1.2, height: SIZE * 1.4, depth: SIZE * 0.3 }, this.scene);
      const m = new StandardMaterial('dropLadderMat', this.scene);
      m.diffuseColor = Color3.FromHexString('#a0703c');
      m.specularColor = Color3.Black();
      mesh.material = m;
      mesh.isPickable = false;
      mesh.isVisible = false;
      this.templates.set('ladder', mesh);
      return mesh;
    }
    const block = BLOCK_BY_KEY[key] || BLOCK_BY_KEY.dirt;
    if (this.templates.has(block.id)) return this.templates.get(block.id);
    const [top, side, bottom] = this.tiles[block.id] || [0, 0, 0];
    const uv = (t) => {
      const c = (t ?? 0) % ATLAS_COLS,
        r = Math.floor((t ?? 0) / ATLAS_COLS);
      return new Vector4(c / ATLAS_COLS, r / ATLAS_ROWS, (c + 1) / ATLAS_COLS, (r + 1) / ATLAS_ROWS);
    };
    const s = uv(side);
    const mesh = MeshBuilder.CreateBox('dropTpl_' + block.key, { size: SIZE, faceUV: [s, s, s, s, uv(top), uv(bottom ?? top)] }, this.scene);
    mesh.material = this.material;
    mesh.isPickable = false;
    mesh.isVisible = false;
    this.templates.set(block.id, mesh);
    return mesh;
  }

  update(dt) {
    const drops = this.game.state.drops;
    this.time += dt;
    // Förderband: zwischen den Host-Meldungen weiterrollen lassen (beim Host bewegt der HostManager selbst)
    if (!this.game.host) for (const d of drops.values()) if (d.mv) {
      d.x += (d.vx || 0) * dt;
      d.z += (d.vz || 0) * dt;
    }
    // neue Items
    for (const d of drops.values()) {
      let v = this.views.get(d.id);
      if (!v) {
        const mesh = this.template(d.k).createInstance('drop_' + d.id);
        mesh.isPickable = false;
        v = { mesh, extra: [], y: d.y + 0.6, vy: 2.5, phase: (d.x * 7.1 + d.z * 3.3) % 6.28 };
        this.views.set(d.id, v);
      }
      // Stapel: wie in Minecraft mehrere kleine Würfel (2 ab 2 Stück, 3 ab 5 Stück)
      const cubes = d.n >= 5 ? 3 : d.n >= 2 ? 2 : 1;
      while (v.extra.length < cubes - 1) {
        const m = this.template(d.k).createInstance('dropX_' + d.id + '_' + v.extra.length);
        m.isPickable = false;
        m.parent = v.mesh;
        const i = v.extra.length;
        m.position.set(i ? -0.12 : 0.1, i ? 0.08 : 0.04, i ? 0.07 : -0.09);
        m.rotation.y = i ? 0.9 : 0.4;
        v.extra.push(m);
      }
      while (v.extra.length > cubes - 1) v.extra.pop().dispose();
      // fallen bis zur Ruheposition, dann leicht schweben & drehen
      const rest = d.y + SIZE / 2 + 0.05;
      if (v.y > rest || v.vy > 0) {
        v.vy -= 18 * dt;
        v.y = Math.max(rest, v.y + v.vy * dt);
        if (v.y === rest) v.vy = 0;
      } else v.y = rest;
      const bob = Math.sin(this.time * 2.2 + v.phase) * 0.06 + 0.06;
      v.mesh.position.set(d.x, v.y + bob, d.z);
      v.mesh.rotation.y = this.time * 1.4 + v.phase;
    }
    // entfernte Items
    for (const [id, v] of this.views) {
      if (drops.has(id)) continue;
      for (const m of v.extra) m.dispose();
      v.mesh.dispose();
      this.views.delete(id);
      this.pending.delete(id);
    }
    // Aufheben (ein paar Mal pro Sekunde prüfen)
    this.scanT -= dt;
    if (this.scanT > 0) return;
    this.scanT = 0.12;
    const g = this.game;
    const free = g.inventory.free;
    const p = g.player.pos;
    const now = performance.now();
    for (const d of drops.values()) {
      if (free <= 0 && !isGearItem(d.k)) continue; // Rucksack voll – Werkzeug-Items passen trotzdem
      if (d.mv) continue; // Items auf laufenden Förderbändern nicht einsammeln
      if (!pickupAllowed(g.playerState.pickupSkip, d.k)) continue; // Aufnahme-Filter
      if (this.suppress && this.suppress.k === d.k && now < this.suppress.until) continue;
      const pend = this.pending.get(d.id);
      if (pend && now - pend < 1500) continue;
      const dy = d.y + 0.2 - (p.y + 0.5);
      if (Math.hypot(d.x - p.x, d.z - p.z) > PICKUP_RANGE || Math.abs(dy) > 1.6) continue;
      this.pending.set(d.id, now);
      g.net.sendToHost({ t: 'pickup', id: d.id, room: free });
      break; // eins nach dem anderen, damit der Platz korrekt gezählt wird
    }
  }

  /** Gerade selbst abgelegte Items nicht sofort wieder aufheben */
  suppressPickup(key, seconds) {
    this.suppress = { k: key, until: performance.now() + seconds * 1000 };
  }

  onPickedUp() {
    this.scanT = 0;
  }

  onPickupFail(msg) {
    this.pending.set(msg.id, performance.now() + 1000);
  }

  /** Anzahl liegender Items in der Nähe (für Hinweise) */
  nearbyCount(radius = 6) {
    const p = this.game.player.pos;
    let n = 0;
    for (const d of this.game.state.drops.values()) if (Math.hypot(d.x - p.x, d.z - p.z) < radius) n += d.n;
    return n;
  }

  dispose() {
    for (const v of this.views.values()) v.mesh.dispose();
    for (const t of this.templates.values()) t.dispose();
    this.views.clear();
    this.templates.clear();
  }
}
