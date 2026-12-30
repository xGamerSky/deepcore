/**
 * Darstellung der Mitspieler: Figur nach ihrem Look (siehe AvatarModel.js) mit Werkzeug
 * und Namensschild. Positionen werden weich interpoliert.
 */
import { MeshBuilder, StandardMaterial, Color3, TransformNode, DynamicTexture, Mesh } from '../core/babylon.js';
import { buildAvatar, animateAvatar } from './AvatarModel.js';
import { toolByCode } from '../progression/ToolRegistry.js';
import { CABIN_SCALE } from '../machines/Rocket.js';

class Avatar {
  constructor(scene, info) {
    this.scene = scene;
    this.id = info.id;
    this.name = info.name;
    const root = (this.root = new TransformNode('avatar_' + info.id, scene));
    const parts = [];
    this.look = info.look;
    this.color = info.color;
    this.worn = info.worn;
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
    this.av = buildAvatar(this.scene, this.look, this.color, 'avatar_' + this.id + '_m', { worn: this.worn });
    this.av.root.parent = this.root;
    this.head = this.av.head;
    this.armR = this.av.armR;
    this.space = false;
    if (this.toolTier) this.av.setToolColor(toolByCode(this.toolTier).color);
  }

  setLook(look, color) {
    if (look) this.look = look;
    if (color) this.color = color;
    this.build();
  }

  /** andere Rüstung oder Waffe (Abenteuermodus) */
  setWorn(worn) {
    if (JSON.stringify(worn) === JSON.stringify(this.worn)) return;
    this.worn = worn;
    this.build();
  }

  /** Schlag mit der Waffe (Abenteuermodus) */
  strike() {
    this.hitT = 1;
  }

  setTool(tier) {
    if (this.toolTier === tier) return;
    this.toolTier = tier;
    this.av.setToolColor(toolByCode(tier).color);
  }

  /** im Weltall sieht die Kamera nur die Raketenkabine: Figuren der eigenen Crew auf allen Ebenen zeigen */
  setSpace(on) {
    if (this.space === on) return;
    this.space = on;
    for (const m of this.root.getChildMeshes()) m.layerMask = on ? 0xffffffff : 0x0fffffff;
  }

  /** cabin: [Rampe, x, y, z, Sitz + 1] – Platz in einer Raketenkabine, sonst undefined */
  setTarget(x, y, z, yaw, pitch, mining, cabin) {
    this.target = { x, y, z, yaw, pitch, cabin };
    this.mining = !!mining;
  }

  update(dt, rocket) {
    const r = this.root.position,
      t = this.target;
    const k = Math.min(1, dt * 12);
    let dx = t.x - r.x,
      dz = t.z - r.z;
    // In der Rakete gilt der Platz in der Kabine: die Figur fährt mit dem Modell mit, statt der gemeldeten
    // Weltposition hinterherzulaufen (beim Steigflug fiele sie sonst durch den Boden)
    const c = t.cabin,
      floor = c && rocket?.cabinFloor(c[0]);
    this.setSpace(!!floor && rocket.shares(c[0]));
    // in einer Rakete, die von hier aus nicht zu sehen ist (unterwegs): keine Figur in der Luft
    if (this.root.isEnabled(false) === (!!c && !floor)) this.root.setEnabled(!c || !!floor);
    if (floor) {
      const l = this.local?.id === c[0] ? this.local : (this.local = { id: c[0], x: c[1], y: c[2], z: c[3] });
      dx = c[1] - l.x;
      dz = c[3] - l.z;
      l.x += dx * k;
      l.y += (c[2] - l.y) * k;
      l.z += dz * k;
      r.set(floor[0] + l.x * CABIN_SCALE, floor[1] + l.y * CABIN_SCALE, floor[2] + l.z * CABIN_SCALE);
    } else this.local = null;
    this.root.scaling.setAll(floor ? CABIN_SCALE : 1);
    if (!floor && (Math.abs(dx) > 8 || Math.abs(t.y - r.y) > 8 || Math.abs(dz) > 8)) r.set(t.x, t.y, t.z);
    else if (!floor) {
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
    // Waffe in der Hand; zum Abbauen kommt kurz das Werkzeug
    this.dig = this.mining ? 1.2 : (this.dig || 0) - dt;
    if (this.worn) this.av.setArmed(this.dig <= 0);
    this.hitT = Math.max(0, (this.hitT || 0) - dt * 3.6);
    // ausholen und durchziehen; mit Waffe hängt der Arm sonst lockerer
    const hit = this.hitT ? -Math.sin(this.hitT * Math.PI) * 1.5 : 0,
      rest = this.worn && this.dig <= 0 ? -0.3 : -0.6;
    animateAvatar(this.av, this.walk, sw, rest + hit + (this.mining ? Math.sin(this.swing) * 0.7 : 0) + t.pitch * 0.5, t.pitch * 0.8);
    // besiegt: liegt auf dem Rücken, bis jemand aufhilft
    this.lie = (this.lie || 0) + ((this.down ? 1 : 0) - (this.lie || 0)) * Math.min(1, dt * 7);
    this.av.root.rotation.x = -this.lie * 1.5;
    this.av.root.position.y = this.lie * 0.22;
    if (floor && c[4]) this.av.legL.rotation.x = this.av.legR.rotation.x = -1.5; // sitzt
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
    for (const [id, x, y, z, yaw, pitch, m, tool, cabin] of list) {
      if (id === localId) continue;
      const a = this.avatars.get(id);
      if (a) {
        a.setTarget(x, y, z, yaw, pitch, m, cabin || undefined);
        if (tool) a.setTool(tool);
      }
      const inf = this.info.get(id);
      if (inf) inf.p = [x, y, z];
    }
  }

  /** Mitspieler ist auf einen anderen Planeten umgezogen */
  move(id, planet) {
    const inf = this.info.get(id);
    if (!inf || id === this.localId) return;
    inf.planet = planet;
    this.sort();
  }

  /** Planet gewechselt bzw. jemand umgezogen: Figuren nur für die Mitspieler, die hier sind */
  sort(planet = this.planet) {
    this.planet = planet;
    for (const [id, inf] of this.info) {
      if (id === this.localId) continue;
      const here = !inf.planet || !planet || inf.planet === planet,
        a = this.avatars.get(id);
      if (a && !here) {
        a.dispose();
        this.avatars.delete(id);
      } else if (!a && here) this.avatars.set(id, new Avatar(this.scene, inf));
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

  setWorn(id, worn) {
    const inf = this.info.get(id);
    if (inf) inf.worn = worn;
    this.avatars.get(id)?.setWorn(worn);
  }

  /** day: 0 (Nacht) bis 1 (Tag) – Grundhelle der Figuren an der Oberfläche, wie bei den Tieren */
  update(dt, day = 1, rocket = null) {
    for (const a of this.avatars.values()) {
      a.update(dt, rocket);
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
