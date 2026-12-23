/**
 * Bau-Modus [B]: Maschinen-Bausätze aus dem gemeinsamen Lager und abgebaute Basis-Gebäude
 * (Verkauf, Shop, Lager) in der Welt platzieren.
 * Zeigt eine Vorschau (grün = möglich, rot = nicht möglich). Die eigentliche
 * Platzierung entscheidet der Host mit denselben Regeln (Placement.js).
 */
import { okColor, badColor } from '../ui/Display.js';
import { Mesh, MeshBuilder, StandardMaterial, Color3, Color4, Vector3 } from '../core/babylon.js';
import { previewConnection } from './Power.js';
import { MACHINES } from './MachineRegistry.js';
import { checkPlacement, footprintOrigin } from './Placement.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { STATIONS, STATION_KEYS, FRONT_DIR, pickBlueprint, stationRect } from '../world/BaseZone.js';
import { placeBlueprint } from '../world/Blueprints.js';
import { VoxelBatch } from '../world/VoxelModel.js';
import { BLOCKS } from '../world/BlockRegistry.js';
import { checkStation, stationOrigin, facingRotation } from './StationPlacement.js';

/** Bausatz-Typ eines abgebauten Basis-Gebäudes: "base:shop" -> "shop" */
const stationOf = (type) => (type?.startsWith('base:') ? type.slice(5) : null);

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
    /** Drehung der Basis-Gebäude (siehe BaseZone.js) */
    this.rot = 0;
  }

  availableKits() {
    const kits = this.game.state.economy.kits || {};
    const base = this.game.state.base;
    // Basis-Gebäude stellt nur der Host auf
    return [...STATION_KEYS.filter((k) => !base[k] && this.game.net.isHost).map((k) => 'base:' + k), ...Object.keys(kits).filter((k) => kits[k] > 0 && MACHINES[k])];
  }

  /** Anzahl aller Bausätze (Schnellleiste) */
  kitCount() {
    const kits = this.game.state.economy.kits || {};
    return this.availableKits().reduce((a, k) => a + (stationOf(k) ? 1 : kits[k]), 0);
  }

  /** gewähltes Basis-Gebäude ('sell' | 'shop' | 'storage') oder null */
  get station() {
    return stationOf(this.type);
  }

  typeName() {
    return this.station ? STATIONS[this.station].name : MACHINES[this.type]?.name || '';
  }

  /** Bau-Modus mit einem bestimmten Bausatz starten */
  start(type) {
    if (!this.availableKits().includes(type)) return;
    this.active = true;
    this.select(type);
  }

  /** [R]: Gebäude um 90° drehen (false = hier gibt es nichts zu drehen) */
  rotate() {
    if (!this.station) return false;
    this.rot = (this.rot + 1) & 3;
    this.rotManual = true;
    this.makeStationGhost();
    this.game.sound.play('ui');
    return true;
  }

  /** Vorschau des Gebäudes: echtes Modell, durchscheinend, mit farbiger Hülle und Pfeil vor dem Eingang */
  makeStationGhost() {
    const g = this.game,
      s = g.scene;
    this.clearGhost();
    const r = stationRect(this.station, { x: 0, y: 0, z: 0, r: this.rot });
    this.ghost = new Mesh('stationGhost', s);
    const batch = new VoxelBatch();
    placeBlueprint(batch, pickBlueprint(STATIONS[this.station].blueprint), 0, 0, 0, this.rot);
    this.modelMats ||= g.env.materials.slice(0, 2).map((m, i) => {
      const c = m.clone('stationGhostMat' + i);
      c.unfreeze();
      // clone() kopiert die gezeichnete Textur ohne Inhalt -> dieselbe Textur benutzen
      c.diffuseTexture?.dispose();
      c.diffuseTexture = m.diffuseTexture;
      c.alpha = 0.75;
      return c;
    });
    for (const m of batch.build(s, g.env.decorTiles, ...this.modelMats, 64)) {
      m.unfreezeWorldMatrix();
      m.parent = this.ghost;
    }
    const hull = MeshBuilder.CreateBox('ghostHull', { width: r.x1 + 0.1, height: r.h + 0.1, depth: r.z1 + 0.1 }, s);
    hull.position.set(r.x1 / 2, r.h / 2, r.z1 / 2);
    hull.material = this.mat;
    const [fx, fz] = FRONT_DIR[this.rot];
    const arrow = MeshBuilder.CreateCylinder('ghostArrow', { diameter: 1.6, height: 0.12, tessellation: 3 }, s);
    arrow.material = this.mat;
    arrow.position.set(r.x1 / 2 + fx * (r.x1 / 2 + 1.4), 0.12, r.z1 / 2 + fz * (r.z1 / 2 + 1.4));
    arrow.rotation.y = Math.atan2(-fz, fx);
    for (const m of [hull, arrow]) {
      m.parent = this.ghost;
      m.isPickable = false;
    }
    this.ghost.setEnabled(false);
    this._pk = null;
  }

  clearGhost() {
    this.ghost?.dispose(false, false);
    this.ghost = null;
  }

  updateStation(input) {
    const g = this.game;
    const eye = g.player.eye,
      f = g.player.forward;
    const key = this.station;
    // Bis zum ersten [R] zeigt der Eingang immer zum Spieler (nicht genau auf der Diagonalen umspringen)
    const ax = Math.abs(f.x),
      az = Math.abs(f.z);
    if (!this.rotManual && Math.max(ax, az) > 1.25 * Math.min(ax, az) && facingRotation(f.x, f.z) !== this.rot) {
      this.rot = facingRotation(f.x, f.z);
      this.makeStationGhost();
    }
    const hit = raycastVoxel(g.state.world, eye.x, eye.y, eye.z, f.x, f.y, f.z, 18);
    this.placement = null;
    if (!hit || hit.ny < 0) return this.ghost.setEnabled(false);
    // auf Bäume gezielt: der Boden darunter zählt
    let by = hit.y;
    while (by > -8 && ['wood', 'leaves', 'plant'].includes(BLOCKS[g.state.world.getBlock(hit.x, by, hit.z)]?.type || 'plant')) by--;
    const p = stationOrigin(key, hit.x, by, hit.z, this.rot, f.x, f.z);
    const me = [g.player.pos.x, g.player.pos.y, g.player.pos.z];
    // Die Geländeprüfung ist aufwendiger -> nur bei neuer Position oder alle 0,4 s
    const pk = `${key}:${p.x}:${p.y}:${p.z}:${p.r}`;
    const now = performance.now();
    if (pk !== this._pk || now - this._checkT > 400) {
      this._pk = pk;
      this._checkT = now;
      this._err = checkStation(g.state, key, p, [me], me);
    }
    const err = this._err;
    this.ghost.setEnabled(true);
    this.ghost.position.set(p.x, p.y + 0.02, p.z);
    this.mat.diffuseColor = new Color3(...(err ? badColor() : okColor()));
    this.mat.emissiveColor = this.mat.diffuseColor.scale(0.6);
    this.placement = { ...p, err };
    if (!input.mouse.leftPressed) return;
    if (err) {
      g.ui.toast(err, 'warn');
      g.sound.play('error');
    } else {
      g.net.sendToHost({ t: 'placeStation', k: key, ...p });
      g.sound.play('ui');
    }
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
    this.links?.dispose();
    this.links = null;
    this.clearGhost();
    if (stationOf(type)) {
      const f = this.game.player.forward;
      this.rot = facingRotation(f.x, f.z);
      this.rotManual = false;
      this.mat.alpha = 0.18;
      return this.makeStationGhost();
    }
    this.mat.alpha = 0.35;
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

  /** gestrichelte Vorschau-Kabel zu den Maschinen in Reichweite */
  drawLinks(x, y, z, links) {
    this.links?.dispose();
    this.links = null;
    if (!links.length) return;
    const lines = links.map(({ m }) => {
      const s = MACHINES[m.type].size;
      return [new Vector3(x, y, z), new Vector3(m.x + s / 2, m.baseY + 1 + 2.6, m.z + s / 2)];
    });
    this.links = MeshBuilder.CreateLineSystem('ghostLinks', { lines, colors: lines.map((l) => l.map(() => new Color4(1, 0.85, 0.2, 1))) }, this.game.scene);
    this.links.isPickable = false;
  }

  stop() {
    this.links?.dispose();
    this.links = null;
    this._pk = null;
    this.active = false;
    this.clearGhost();
    this.placement = null;
  }

  update(dt, input) {
    if (!this.active) return;
    const g = this.game;
    if (!this.availableKits().includes(this.type)) {
      const kits = this.availableKits();
      // nach dem letzten Basis-Gebäude ist Schluss (nicht ungefragt mit Maschinen weitermachen)
      if (!kits.length || (this.station && !stationOf(kits[0]))) return this.stop();
      this.select(kits[0]);
    }
    if (this.station) return this.updateStation(input);
    const eye = g.player.eye,
      f = g.player.forward;
    const hit = raycastVoxel(g.state.world, eye.x, eye.y, eye.z, f.x, f.y, f.z, 12);
    this.placement = null;
    if (!hit) {
      this.ghost.isVisible = false;
      this.links?.setEnabled(false);
      return;
    }
    this.links?.setEnabled(true);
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
    this.mat.diffuseColor = new Color3(...(err ? badColor() : okColor()));
    this.mat.emissiveColor = this.mat.diffuseColor.scale(0.6);
    // Stromanschluss-Vorschau (nur neu berechnen, wenn sich die Position ändert)
    const pk = `${this.type}:${o.x}:${by}:${o.z}:${g.state.machines.size}`;
    if (pk !== this._pk) {
      this._pk = pk;
      this._power = err ? null : previewConnection(g.state.machines, g.state.world, this.type, o.x, by, o.z);
      this.drawLinks(o.x + s / 2, by + 1 + 3.2, o.z + s / 2, this._power?.links || []);
    }
    this.placement = { x: o.x, y: by, z: o.z, err, power: this._power };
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
    for (const m of this.modelMats || []) {
      m.diffuseTexture = null;
      m.dispose();
    }
  }
}
