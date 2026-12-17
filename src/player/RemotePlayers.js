/**
 * Darstellung der Mitspieler: stilisierter Bergarbeiter mit Helm, Stirnlampe,
 * Werkzeug und Namensschild. Positionen werden weich interpoliert.
 */
import { MeshBuilder, StandardMaterial, Color3, TransformNode, DynamicTexture, Mesh } from '../core/babylon.js';
import { toolByCode } from '../progression/ToolRegistry.js';

class Avatar {
  constructor(scene, info) {
    this.scene = scene;
    this.id = info.id;
    this.name = info.name;
    const color = Color3.FromHexString(info.color || '#ffb347');
    const root = (this.root = new TransformNode('avatar_' + info.id, scene));
    const mk = (name, hex, em = 0) => {
      const m = new StandardMaterial(name, scene);
      m.diffuseColor = typeof hex === 'string' ? Color3.FromHexString(hex) : hex;
      m.specularColor = new Color3(0.1, 0.1, 0.1);
      if (em) m.emissiveColor = m.diffuseColor.scale(em);
      return m;
    };
    this.mats = [mk('avBody', color), mk('avSkin', '#f0c8a0'), mk('avDark', '#2d3139'), mk('avHelmet', '#ffd23f'), mk('avLamp', '#fff6c8', 1), mk('avTool', '#888')];
    const [body, skin, dark, helmet, lamp, tool] = this.mats;
    const parts = [];
    const box = (n, w, h, d, m, x, y, z, parent = root) => {
      const b = MeshBuilder.CreateBox(n, { width: w, height: h, depth: d }, scene);
      b.material = m;
      b.position.set(x, y, z);
      b.parent = parent;
      b.isPickable = false;
      parts.push(b);
      return b;
    };
    this.legL = box('legL', 0.22, 0.75, 0.24, dark, -0.13, 0.375, 0);
    this.legR = box('legR', 0.22, 0.75, 0.24, dark, 0.13, 0.375, 0);
    box('torso', 0.56, 0.7, 0.3, body, 0, 1.1, 0);
    box('belt', 0.58, 0.08, 0.32, dark, 0, 0.8, 0);
    this.head = new TransformNode('headPivot', scene);
    this.head.parent = root;
    this.head.position.y = 1.5;
    box('head', 0.4, 0.4, 0.4, skin, 0, 0.18, 0, this.head);
    box('helmet', 0.46, 0.16, 0.46, helmet, 0, 0.42, 0, this.head);
    box('brim', 0.5, 0.04, 0.12, helmet, 0, 0.36, 0.26, this.head);
    box('lamp', 0.12, 0.1, 0.05, lamp, 0, 0.44, 0.245, this.head);
    box('eyes', 0.26, 0.05, 0.02, dark, 0, 0.22, 0.205, this.head);
    this.armR = new TransformNode('armR', scene);
    this.armR.parent = root;
    this.armR.position.set(0.36, 1.4, 0);
    box('armRm', 0.17, 0.62, 0.2, body, 0, -0.28, 0, this.armR);
    this.toolMesh = box('tool', 0.08, 0.08, 0.7, tool, 0, -0.55, 0.3, this.armR);
    box('armL', 0.17, 0.62, 0.2, body, -0.36, 1.12, 0);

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

  setTool(tier) {
    if (this.toolTier === tier) return;
    this.toolTier = tier;
    this.mats[5].diffuseColor = Color3.FromHexString(toolByCode(tier).color);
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
    this.head.rotation.x = t.pitch * 0.8;
    // Laufanimation
    const speed = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    this.walk += dt * Math.min(speed, 8) * 1.6;
    const sw = Math.min(speed / 5, 1) * 0.6;
    this.legL.rotation.x = Math.sin(this.walk) * sw;
    this.legR.rotation.x = -Math.sin(this.walk) * sw;
    // Abbau-Animation
    if (this.mining) this.swing += dt * 14;
    else this.swing *= 0.85;
    this.armR.rotation.x = -0.6 + (this.mining ? Math.sin(this.swing) * 0.7 : 0) + t.pitch * 0.5;
  }

  dispose() {
    for (const p of this.parts) p.dispose();
    for (const m of this.mats) m.dispose();
    this.tagTex.dispose();
    this.head.dispose();
    this.armR.dispose();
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
    const a = this.avatars.get(id);
    if (a) a.mats[0].diffuseColor = Color3.FromHexString(color);
  }

  update(dt) {
    for (const a of this.avatars.values()) a.update(dt);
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
