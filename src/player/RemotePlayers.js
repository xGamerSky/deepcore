/**
 * Darstellung der Mitspieler: Figur nach ihrem Look (siehe AvatarModel.js) mit Werkzeug
 * und Namensschild. Positionen werden weich interpoliert.
 */
import { MeshBuilder, StandardMaterial, Color3, TransformNode, DynamicTexture, Mesh } from '../core/babylon.js';
import { buildAvatar, animateAvatar } from './AvatarModel.js';
import { toolByCode } from '../progression/ToolRegistry.js';

class Avatar {
  constructor(scene, info) {
    this.scene = scene;
    this.id = info.id;
    this.name = info.name;
    const root = (this.root = new TransformNode('avatar_' + info.id, scene));
    const parts = [];
    this.look = info.look;
    this.color = info.color;
    this.build();
    // Namensschild
    const tag = MeshBuilder.CreatePlane('nametag', { width: 1.6, height: 0.4, sideOrientation: Mesh.DOUBLESIDE }, scene);
    const tex = new DynamicTexture('nameTex', { width: 256, height: 64 }, scene, true);
    tex.hasAlpha = true;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 8, 256, 48);
    ctx.fillStyle = info.color || '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(info.name, 128, 33);
    tex.update();
    const tm = new StandardMaterial('nameMat', scene);
    tm.diffuseTexture = tex;
    tm.emissiveColor = Color3.White();
    tm.disableLighting = true;
    tm.useAlphaFromDiffuseTexture = true;
    tm.backFaceCulling = false;
    tag.material = tm;
    tag.parent = root;
    tag.position.y = 2.3;
    tag.billboardMode = Mesh.BILLBOARDMODE_ALL;
    tag.isPickable = false;
    parts.push(tag);
    this.tagTex = tex;
    this.parts = parts;

    this.target = { x: info.p?.[0] || 0, y: info.p?.[1] || 0, z: info.p?.[2] || 0, yaw: info.yaw || 0, pitch: info.pitch || 0 };
    root.position.set(this.target.x, this.target.y, this.target.z);
    this.walk = 0;
    this.swing = 0;
    this.mining = false;
    this.setTool(info.tool || 1);
  }

  /** Figur (neu) aufbauen – beim Start und wenn sich Look oder Farbe ändern */
  build() {
    this.av?.dispose();
    this.av = buildAvatar(this.scene, this.look, this.color, 'avatar_' + this.id + '_m');
    this.av.root.parent = this.root;
    this.head = this.av.head;
    this.armR = this.av.armR;
    if (this.toolTier) this.av.setToolColor(toolByCode(this.toolTier).color);
  }

  setLook(look, color) {
    if (look) this.look = look;
    if (color) this.color = color;
    this.build();
  }

  setTool(tier) {
    if (this.toolTier === tier) return;
    this.toolTier = tier;
    this.av.setToolColor(toolByCode(tier).color);
  }

  setTarget(x, y, z, yaw, pitch, mining) {
    this.target = { x, y, z, yaw, pitch };
    this.mining = !!mining;
  }

  update(dt) {
    const r = this.root.position,
      t = this.target;
    const k = Math.min(1, dt * 12);
    const dx = t.x - r.x,
      dz = t.z - r.z;
    if (Math.abs(dx) > 8 || Math.abs(t.y - r.y) > 8 || Math.abs(dz) > 8) r.set(t.x, t.y, t.z);
    else {
      r.x += dx * k;
      r.y += (t.y - r.y) * k;
      r.z += dz * k;
    }
    // Drehung (kürzester Weg)
    let dy = t.yaw - this.root.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.root.rotation.y += dy * k;
    // Lauf- und Abbau-Animation
    const speed = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    this.walk += dt * Math.min(speed, 8) * 1.6;
    const sw = Math.min(speed / 5, 1) * 0.6;
    if (this.mining) this.swing += dt * 14;
    else this.swing *= 0.85;
    animateAvatar(this.av, this.walk, sw, -0.6 + (this.mining ? Math.sin(this.swing) * 0.7 : 0) + t.pitch * 0.5, t.pitch * 0.8);
  }

  dispose() {
    for (const p of this.parts) p.dispose();
    this.av.dispose();
    this.tagTex.dispose();
    this.root.dispose();
  }
}

export class RemotePlayers {
  constructor(scene) {
    this.scene = scene;
    /** @type {Map<string, Avatar>} */
    this.avatars = new Map();
    this.info = new Map();
    this.localId = null;
  }

  setLocalId(id) {
    this.localId = id;
  }

  add(info) {
    if (info.id === this.localId) {
      this.info.set(info.id, info);
      return;
    }
    this.remove(info.id);
    this.info.set(info.id, info);
    // Mitspieler auf einem anderen Planeten: nur in Listen, keine Figur
    if (info.planet && this.planet && info.planet !== this.planet) return;
    this.avatars.set(info.id, new Avatar(this.scene, info));
  }

  remove(id) {
    this.avatars.get(id)?.dispose();
    this.avatars.delete(id);
    this.info.delete(id);
  }

  /** Positionsliste vom Host: [[id,x,y,z,yaw,pitch,mining], ...] */
  applyList(list, localId) {
    for (const [id, x, y, z, yaw, pitch, m, tool] of list) {
      if (id === localId) continue;
      const a = this.avatars.get(id);
      if (a) {
        a.setTarget(x, y, z, yaw, pitch, m);
        if (tool) a.setTool(tool);
      }
      const inf = this.info.get(id);
      if (inf) inf.p = [x, y, z];
    }
  }

  setTool(id, tier) {
    this.avatars.get(id)?.setTool(tier);
  }

  /** Spielerfarbe geändert (Avatar-Kleidung, Karte, Chat) */
  setColor(id, color) {
    const inf = this.info.get(id);
    if (inf) inf.color = color;
    this.avatars.get(id)?.setLook(null, color);
  }

  /** Aussehen geändert (Charakter-Editor) */
  setLook(id, look) {
    const inf = this.info.get(id);
    if (inf) inf.look = look;
    this.avatars.get(id)?.setLook(look);
  }

  /** day: 0 (Nacht) bis 1 (Tag) – Grundhelle der Figuren an der Oberfläche, wie bei den Tieren */
  update(dt, day = 1) {
    for (const a of this.avatars.values()) {
      a.update(dt);
      a.av.light(a.root.position.y > -3 ? day : 0);
    }
  }

  list() {
    return [...this.info.values()];
  }

  dispose() {
    for (const a of this.avatars.values()) a.dispose();
    this.avatars.clear();
    this.info.clear();
  }
}
