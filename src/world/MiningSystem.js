/**
 * Manuelles Abbauen (Client-Seite).
 *
 * Ablauf: Zielblock per Voxel-Raycast bestimmen -> bei gedrückter Maustaste
 * Abbaufortschritt aufbauen (lokales Feedback) -> bei 100 % Abbauanfrage an den Host.
 * Erst wenn der Host bestätigt, verschwindet der Block (bei allen Spielern gleichzeitig).
 */
import { MeshBuilder, StandardMaterial, Color3, Vector3, TransformNode, Mesh } from '../core/babylon.js';
import { BLOCKS, BLOCK_BY_KEY } from './BlockRegistry.js';
import { blockBoxFaces } from './TextureAtlas.js';
import { raycastVoxel } from './VoxelRaycast.js';
import { buildToolModel, buildPowerModel } from '../player/ToolModels.js';
import { POWER_PARTS } from '../player/ToolDesigns.js';
import { paintedMesh, hasPainted } from '../player/PaintedTools.js';

/** Gemalte Gegenstände in der Hand: Höhe (m), Dicke, Rundung (Pixel), Neigung */
const HELD_ITEMS = {
  hook: 1,
  torch: [0.36, 0.022, 10, -0.25],
  ladder: [0.4, 0.02, 6, -0.1],
  bucket: [0.22, 0.018, 14, 0],
  bucket_water: [0.22, 0.018, 14, 0],
  bucket_lava: [0.22, 0.018, 14, 0],
  dynamite: [0.2, 0.02, 12, -0.2],
};
import { baseProtected, BASE_MSG } from './BaseZone.js';
import { playerStats } from '../progression/UpgradeManager.js';
import { heatFactor, climateFactor } from '../progression/Heat.js';
import { mineCheck, weakestToolFor, toolFor, heroTools, TOOL_KINDS, KIND_ORDER } from '../progression/ToolRegistry.js';

/** Form der Waffen in der Hand: Klingen dünn und scharf, Stab und Bogen rund */
const SHAPE = {
  sword: { height: 0.66, thick: 0.013, round: 12, edge: 0.15 },
  heavy: { height: 0.74, thick: 0.02, round: 16, edge: 0.2 },
  dagger: { height: 0.46, thick: 0.011, round: 10, edge: 0.18 },
  bow: { height: 0.72, thick: 0.014, round: 6, step: 1 },
  staff: { height: 0.86, thick: 0.016, round: 6 },
};

export class MiningSystem {
  constructor(game) {
    this.game = game;
    const scene = game.scene;
    this.target = null;
    this.progress = 0;
    this.targetKey = '';
    this.pending = new Map();
    this.hitSoundT = 0;
    this.warnT = 0;
    this.swing = 0;
    this.active = false;

    // Auswahlrahmen
    const s = 0.502;
    const c = [
      [-s, -s, -s],
      [s, -s, -s],
      [s, s, -s],
      [-s, s, -s],
      [-s, -s, s],
      [s, -s, s],
      [s, s, s],
      [-s, s, s],
    ].map((v) => new Vector3(...v));
    const lines = [
      [c[0], c[1], c[2], c[3], c[0]],
      [c[4], c[5], c[6], c[7], c[4]],
      [c[0], c[4]],
      [c[1], c[5]],
      [c[2], c[6]],
      [c[3], c[7]],
    ];
    this.outline = MeshBuilder.CreateLineSystem('outline', { lines }, scene);
    this.outline.color = new Color3(0.05, 0.05, 0.05);
    this.outline.isPickable = false;
    this.outline.isVisible = false;

    // Riss-Overlay (dunkler werdende Box)
    this.crack = MeshBuilder.CreateBox('crack', { size: 1.012 }, scene);
    const cm = new StandardMaterial('crackMat', scene);
    cm.diffuseColor = Color3.Black();
    cm.specularColor = Color3.Black();
    cm.alpha = 0;
    cm.disableLighting = true;
    this.crack.material = cm;
    this.crack.isPickable = false;
    this.crack.isVisible = false;

    this.buildViewModel(scene);
  }

  /** Werkzeug in der Hand (an der Kamera befestigt) */
  buildViewModel(scene) {
    const root = (this.vm = new TransformNode('viewmodel', scene));
    root.parent = this.game.sceneManager.camera;
    root.position.set(0.38, -0.36, 0.62);
    this.vmMats = {
      handle: new StandardMaterial('vmHandle', scene),
      head: new StandardMaterial('vmHead', scene),
    };
    this.vmMats.handle.diffuseColor = Color3.FromHexString('#7a5230');
    this.vmMats.handle.specularColor = Color3.Black();
    this.vmMats.head.specularColor = new Color3(0.3, 0.3, 0.3);
    this.vmParts = [];
    this.vmTier = '';
  }

  /** Material-Cache für die Viewmodels der Ausrüstung */
  vmMat(key, hex, glow = false) {
    this.vmExtra = this.vmExtra || {};
    if (this.vmExtra[key]) return this.vmExtra[key];
    const m = new StandardMaterial('vm_' + key, this.game.scene);
    if (glow) {
      m.emissiveColor = Color3.FromHexString(hex);
      m.disableLighting = true;
    } else {
      m.diffuseColor = Color3.FromHexString(hex);
      m.emissiveColor = Color3.FromHexString(hex).scale(0.25);
    }
    m.specularColor = Color3.Black();
    return (this.vmExtra[key] = m);
  }

  updateViewModelTool(tool, item = null) {
    const vmKey = item || tool.key;
    if (vmKey === this.vmTier) return;
    this.vmTier = vmKey;
    for (const p of this.vmParts) p.dispose();
    this.vmParts = [];
    this.vmBit = null;
    this.vmSpin = [];
    this.vmGlow = [];
    this.vmGlowTex = [];
    const scene = this.game.scene;
    this.vmMats.head.diffuseColor = Color3.FromHexString(tool.color);
    const add = (m) => {
      m.parent = this.vm;
      m.isPickable = false;
      m.renderingGroupId = 1;
      this.vmParts.push(m);
      return m;
    };
    const held = item && (item.startsWith('bucket') ? 'bucket' + (item.split(':')[1] ? '_' + item.split(':')[1] : '') : item);
    if (item?.startsWith('weapon')) this.weaponModel(item.slice(7), add);
    else if (!item && hasPainted(tool.art || tool.key)) {
      this.paintedTool(tool.art || tool.key, tool, add);
    } else if (HELD_ITEMS[held] && hasPainted(held)) {
      this.paintedItem(held, add);
    } else if (item === 'ladder') {
      // Leiter in der Hand
      for (const x of [-0.06, 0.06]) {
        const r = add(MeshBuilder.CreateBox('vmRail', { width: 0.025, height: 0.34, depth: 0.025 }, scene));
        r.material = this.vmMats.handle;
        r.position.set(x + 0.04, 0.02, 0.32);
        r.rotation.z = -0.25;
      }
      for (const y of [-0.1, -0.02, 0.06, 0.14]) {
        const r = add(MeshBuilder.CreateBox('vmRung', { width: 0.12, height: 0.018, depth: 0.018 }, scene));
        r.material = this.vmMats.handle;
        r.position.set(0.04 + y * 0.25, y, 0.32);
        r.rotation.z = -0.25;
      }
    } else if (item === 'torch') {
      const h = add(MeshBuilder.CreateBox('vmT', { width: 0.05, height: 0.32, depth: 0.05 }, scene));
      h.material = this.vmMats.handle;
      h.position.set(0, 0.02, 0.3);
      h.rotation.x = -0.35;
      const fl = add(MeshBuilder.CreateBox('vmF', { size: 0.07 }, scene));
      fl.material = this.vmMat('flame', '#ffd06a', true);
      fl.parent = h; // Flamme sitzt immer oben auf dem Stiel
      fl.position.set(0, 0.19, 0);
      const glow = add(MeshBuilder.CreateBox('vmF2', { size: 0.04 }, scene));
      glow.material = this.vmMat('flameCore', '#fff4c4', true);
      glow.parent = h;
      glow.position.set(0, 0.2, -0.02);
    } else if (item && item.startsWith('bucket')) {
      const fluid = item.split(':')[1];
      const b = add(MeshBuilder.CreateCylinder('vmBk', { diameterTop: 0.2, diameterBottom: 0.15, height: 0.18, tessellation: 10 }, scene));
      b.material = this.vmMat('bucket', '#9aa3ad');
      b.position.set(0, -0.02, 0.32);
      if (fluid) {
        const d = add(MeshBuilder.CreateCylinder('vmBf', { diameter: 0.17, height: 0.01, tessellation: 10 }, scene));
        d.material = this.vmMat(fluid, fluid === 'lava' ? '#ff7a1a' : '#3f86ff', fluid === 'lava');
        d.position.set(0, 0.06, 0.32);
      }
      const hd = add(MeshBuilder.CreateTorus('vmBh', { diameter: 0.2, thickness: 0.012, tessellation: 12 }, scene));
      hd.material = this.vmMat('bucketH', '#5a5f6a');
      hd.position.set(0, 0.07, 0.32);
      hd.rotation.z = Math.PI / 2;
    } else if (item && item.startsWith('block:')) {
      // Block in der Hand (kleiner Würfel mit der Blocktextur)
      const bk = item.slice(6);
      const id = (BLOCK_BY_KEY[bk] || BLOCK_BY_KEY[bk + '_n'])?.id ?? 2;
      const b = add(MeshBuilder.CreateBox('vmBlock', { size: 0.17, ...blockBoxFaces(this.game.chunks.tiles, id) }, scene));
      b.material = this.game.chunks.material;
      b.position.set(0.02, 0, 0.32);
      b.rotation.set(0.2, 0.6, 0);
    } else if (item === 'rod') {
      // Angel: Griff, Rute, Rolle
      const box = (w, h, d, mat, x, y, z, p) => {
        const m = add(MeshBuilder.CreateBox('vmRod', { width: w, height: h, depth: d }, scene));
        m.material = mat;
        m.position.set(x, y, z);
        if (p) m.parent = p;
        return m;
      };
      const grip = box(0.035, 0.2, 0.035, this.vmMat('rodGrip', '#2f2a26'), 0, -0.04, 0.3);
      grip.rotation.set(0.85, 0, 0.12);
      box(0.018, 0.62, 0.018, this.vmMats.handle, 0, 0.4, 0, grip);
      box(0.06, 0.05, 0.05, this.vmMat('rodReel', '#aeb7c0'), 0.03, 0.11, 0, grip);
      box(0.012, 0.03, 0.012, this.vmMat('rodTip', '#e84d3d'), 0, 0.7, 0, grip);
    } else if (item === 'planner' || item === 'feed') {
      // Bauplan bzw. Futterbeutel
      const plan = item === 'planner';
      const b = add(MeshBuilder.CreateBox('vmPl', plan ? { width: 0.26, height: 0.19, depth: 0.01 } : { width: 0.14, height: 0.17, depth: 0.09 }, scene));
      b.material = this.vmMat(plan ? 'planBlue' : 'feedBag', plan ? '#2d6fc4' : '#b88d5a');
      b.position.set(0, 0.02, 0.32);
      b.rotation.set(plan ? 0.7 : 0.15, plan ? 0.15 : 0.5, 0);
      const deco = plan
        ? [[0.16, 0.006, 0, 0.05], [0.16, 0.006, 0, -0.05], [0.006, 0.1, -0.08, 0], [0.006, 0.1, 0.08, 0]].map((q) => [...q, '#ffffff', -0.007])
        : [[0.09, 0.09, 0, -0.01, '#f0e2c4', -0.047], [0.04, 0.03, 0, -0.03, '#8a4f2a', -0.05], [0.018, 0.02, -0.025, 0.005, '#8a4f2a', -0.05], [0.018, 0.02, 0, 0.014, '#8a4f2a', -0.05], [0.018, 0.02, 0.025, 0.005, '#8a4f2a', -0.05]];
      for (const [w, h, x, y, c, z] of deco) {
        const m = add(MeshBuilder.CreateBox('vmPd', { width: w, height: h, depth: 0.004 }, scene));
        m.material = this.vmMat('pd' + c, c);
        m.parent = b;
        m.position.set(x, y, z);
      }
    } else if (item === 'dynamite') {
      const d = add(MeshBuilder.CreateCylinder('vmD', { diameter: 0.06, height: 0.24, tessellation: 8 }, scene));
      d.material = this.vmMat('dyn', '#d32f2f');
      d.position.set(0, 0.02, 0.32);
      d.rotation.x = -0.3;
      const f = add(MeshBuilder.CreateBox('vmDf', { width: 0.01, height: 0.07, depth: 0.01 }, scene));
      f.material = this.vmMat('fuse', '#e0e0e0');
      f.parent = d;
      f.position.set(0, 0.155, 0);
      const spark = add(MeshBuilder.CreateBox('vmDs', { size: 0.025 }, scene));
      spark.material = this.vmMat('spark', '#ffcf4a', true);
      spark.parent = d;
      spark.position.set(0, 0.195, 0);
      const band = add(MeshBuilder.CreateCylinder('vmDb', { diameter: 0.064, height: 0.03, tessellation: 8 }, scene));
      band.material = this.vmMat('dynBand', '#3b2a1e');
      band.parent = d;
    } else if (item === 'hook') {
      // Enterhaken: Griff + drei Haken
      this.vmMats.head.diffuseColor = Color3.FromHexString('#9aa3ad');
      const h = add(MeshBuilder.CreateCylinder('vmH', { diameter: 0.05, height: 0.3, tessellation: 6 }, scene));
      h.material = this.vmMats.handle;
      h.rotation.x = Math.PI / 2.2;
      const shaft = add(MeshBuilder.CreateCylinder('vmS', { diameter: 0.03, height: 0.22, tessellation: 6 }, scene));
      shaft.material = this.vmMats.head;
      shaft.rotation.x = Math.PI / 2.2;
      shaft.position.set(0, 0.06, 0.24);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const prong = add(MeshBuilder.CreateBox('vmP', { width: 0.025, height: 0.025, depth: 0.12 }, scene));
        prong.material = this.vmMats.head;
        prong.position.set(Math.cos(a) * 0.05, 0.1 + Math.sin(a) * 0.05, 0.33);
        prong.rotation.set(-Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0);
      }
    } else if (item === 'empty') {
      // leerer Slot: nichts in der Hand
    } else if (tool.kind === 'shovel' || tool.kind === 'pickaxe' || tool.kind === 'axe') {
      // Detailmodelle mit Texturen (ToolModels.js)
      const model = buildToolModel(scene, tool, this.vm, (m) => {
        m.isPickable = false;
        m.renderingGroupId = 1;
      });
      this.vmParts.push(...model.parts, model.root);
      const r = model.root;
      // Schaufel, Spitzhacke und Axt: gleiche Lage und gleicher Winkel in der Hand.
      // Modell entlang des Stiels zur Hand ziehen – bei der Schaufel so weit, dass das Blatt
      // dort sitzt, wo bei der Spitzhacke der Kopf ist
      r.scaling.setAll(0.82);
      r.position.set(0.06, -0.08, -0.06);
      r.rotation.set(Math.PI / 2.5, -0.5, 0.2);
      const pull = tool.kind === 'shovel' ? 0.25 : 0.12;
      for (const c of r.getChildren()) c.position.y -= pull;
    } else if (POWER_PARTS[tool.key]) {
      // Maschinenwerkzeug nach ChatGPT-Entwurf: Bohrer/Meißel dreht sich, Leuchtteile pulsieren
      const model = buildPowerModel(scene, tool, this.vm, (m) => {
        m.isPickable = false;
        m.renderingGroupId = 1;
      });
      this.vmParts.push(...model.parts, model.root);
      this.vmSpin = model.spin;
      this.vmGlow = model.glow;
      model.root.scaling.setAll(0.55);
      model.root.position.set(0.02, -0.02, 0);
    } else {
      // Bohrer / Hammer
      const body = add(MeshBuilder.CreateBox('vmBody', { width: 0.16, height: 0.18, depth: 0.42 }, scene));
      body.material = this.vmMats.head;
      const bit = add(MeshBuilder.CreateCylinder('vmBit', { diameterTop: 0.0, diameterBottom: 0.1, height: 0.3, tessellation: 8 }, scene));
      bit.material = this.vmMats.handle;
      bit.rotation.x = Math.PI / 2;
      bit.position.z = 0.36;
      this.vmBit = bit;
      const grip = add(MeshBuilder.CreateBox('vmGrip', { width: 0.07, height: 0.2, depth: 0.08 }, scene));
      grip.material = this.vmMats.handle;
      grip.position.set(0, -0.15, -0.08);
    }
  }

  /** Gemalter Gegenstand (Fackel, Leiter, Eimer, Dynamit, Enterhaken) in der Hand */
  paintedItem(name, add) {
    if (name === 'hook') return this.paintedTool('hook', { kind: 'pickaxe' }, add);
    const [height, thick, round, tilt] = HELD_ITEMS[name];
    const m = add(paintedMesh(this.game.scene, name, { height, thick, round }));
    m.position.set(0.02, -0.12, 0.3);
    m.rotation.set(tilt, -0.35, 0);
  }

  /** Waffe des Abenteuermodus; das Schwingen übernimmt AdventureClient.moveHand */
  weaponModel(art, add) {
    const name = 'w_' + art,
      kind = art.split('_')[1];
    if (!hasPainted(name)) return; // Bild lädt noch, danach wird neu gebaut
    // ab Selten leuchten die kräftigen Farben
    const glow = 'nu'.includes(art[0]) ? null : (r, g, b, sat, hi) => sat > 0.5 && hi > 170;
    const m = paintedMesh(this.game.scene, name, { ...SHAPE[kind], glow });
    const holder = add(new TransformNode('vmWeapon', this.game.scene));
    m.parent = holder;
    m.isPickable = false;
    m.renderingGroupId = 1;
    this.vmParts.push(m);
    if (glow) this.vmGlowTex.push(m.material);
    if (kind === 'bow') {
      m.position.y = -SHAPE.bow.height / 2;
      holder.position.set(-0.06, 0.1, 0.06);
      holder.rotation.set(0.1, 0.55, -0.18);
    } else {
      m.position.y = kind === 'staff' ? -0.34 : -0.1;
      m.rotation.y = 0.35;
      holder.position.set(0.05, -0.04, 0);
      holder.rotation.set(0.62, -0.15, 0.3);
    }
  }

  /** Gemaltes Werkzeug (PaintedTools.js) in die Hand legen */
  paintedTool(name, tool, add) {
    const scene = this.game.scene;
    const power = tool.kind === 'power';
    const glow = name === 'laserdrill' || name === 'plasmadrill' ? (r, g, b, sat, hi) => sat > 0.45 && hi > 200 : null;
    const m = paintedMesh(scene, name, power ? { height: 0.36, thick: 0.035, round: 30, glow } : { height: 0.52, thick: 0.02, round: 9 });
    const holder = add(new TransformNode('vmPaintHold', scene));
    m.parent = holder;
    m.isPickable = false;
    m.renderingGroupId = 1;
    this.vmParts.push(m);
    if (glow) this.vmGlowTex.push(m.material);
    if (power) {
      // Bildseite zur Kamera, Spitze schräg nach vorne oben zur Bildmitte
      m.position.y = -0.14;
      holder.position.set(0.0, 0.05, 0.02);
      holder.rotation.set(0.55, -0.45, 0.5);
    } else {
      // Griff in der Hand, Kopf schräg nach vorne oben (gleiche Lage wie bisher)
      m.position.y = -0.14;
      m.rotation.y = tool.kind === 'shovel' ? 0 : -Math.PI / 2;
      holder.position.set(0.1, -0.08, -0.04);
      holder.rotation.set(Math.PI / 2.5, -0.5, 0.2);
    }
  }

  get key() {
    return this.target ? `${this.target.x},${this.target.y},${this.target.z}` : '';
  }

  /**
   * Abbaufläche beim Graben nach unten/oben: die Mitte des Schachts festhalten. Ohne das wandert sie mit dem
   * Blickwinkel, sobald ein schneller Bohrer mehrere Lagen voraus gräbt, und am Rand bleiben Blöcke stehen.
   * Liefert { x, z, y0 } (Mitte, erste noch offene Lage), 'wait' (Schachtwand, während man noch fällt) oder null.
   */
  shaftFor(t, area, dirY, held) {
    const s = this.shaft;
    if (!s) return null;
    const d = dirY < 0 ? -1 : 1;
    if (!area || s.r !== area || s.d !== d || Math.abs(dirY) < 0.7) return (this.shaft = null);
    if (!held) s.held = false;
    const p = this.game.player;
    const inside = Math.abs(Math.floor(p.pos.x) - s.x) <= area && Math.abs(Math.floor(p.pos.z) - s.z) <= area;
    if (!s.held && !inside) return null;
    const ahead = (t.y - s.y) * d;
    if (Math.abs(t.x - s.x) <= area && Math.abs(t.z - s.z) <= area && ahead >= -8 && ahead <= 16) return { x: s.x, z: s.z, y0: ahead > 1 ? s.y + d : t.y };
    return inside && d < 0 && !p.onGround ? 'wait' : null;
  }

  /** allowUse: Maschinen anvisieren ([E]/[X]) – auch mit Leiter, Fackel oder Eimer in der Hand, wenn man nicht graben kann */
  update(dt, input, allowMining, allowUse = allowMining) {
    const g = this.game;
    const ps = g.playerState;
    const stats = playerStats(ps);
    this.updateViewModelTool(stats.tool, ps.activeItem === 'bucket' ? 'bucket:' + (ps.bucket || '') : ps.activeItem === 'block' ? 'block:' + (ps.placeBlock || '') : ps.activeItem === 'weapon' ? 'weapon:' + (ps.weapon?.art || '') : ps.activeItem);

    const eye = g.player.eye;
    const f = g.player.forward;
    const hit = allowUse ? raycastVoxel(g.state.world, eye.x, eye.y, eye.z, f.x, f.y, f.z, stats.reach) : null;
    // Maschinen verdecken Blöcke dahinter
    const mHit = allowUse ? g.machines.pick(eye, f, stats.reach) : null;
    this.target = allowMining && hit && (!mHit || mHit.dist > hit.dist) ? hit : null;
    this.machineTarget = mHit && (!hit || mHit.dist <= hit.dist) ? mHit.machine : null;

    // Ziel gewechselt -> Fortschritt zurücksetzen
    const key = this.key;
    if (key !== this.targetKey) {
      this.targetKey = key;
      this.progress = 0;
    }

    let mining = false;
    this.info = null;
    if (this.target) {
      const b = BLOCKS[this.target.id];
      this.outline.isVisible = true;
      this.outline.position.set(this.target.x + 0.5, this.target.y + 0.5, this.target.z + 0.5);
      const gen = g.state.world.gen;
      const hard = gen.hardnessAt(this.target.x, this.target.y, this.target.z, this.target.id);
      const hp = gen.hpAt(this.target.x, this.target.y, this.target.z, this.target.id);
      const check = mineCheck(stats.tool, b, hard);
      const guarded = baseProtected(this.target.x, this.target.y, this.target.z);
      const tooHard = !check.ok || guarded;
      this.info = { block: b, hard, tooHard, need: guarded ? (heroTools.on ? 'Geschützt – hier wird nicht abgebaut' : 'Schutzzone der Basis – hier wird nicht abgebaut') : tooHard ? (b.unbreakable ? 'unzerstörbar' : this.needLabel(b, hard)) : '', slow: check.ok && check.factor < 1, progress: b.hp ? this.progress / b.hp : 0 };
      const pend = this.pending.get(key);
      if (pend && performance.now() - pend > 1500) this.pending.delete(key);

      const shaft = this.shaftFor(this.target, stats.area, f.y, input.mouse.left);
      if (input.mouse.left && !tooHard && shaft !== 'wait') {
        if (g.inventory.full && this.fullWarnT <= 0) {
          g.ui.toast('Rucksack voll – abgebaute Items bleiben liegen. Verkaufen oder einlagern!', 'warn');
          this.fullWarnT = 8;
        }
        if (!this.pending.has(key)) {
          mining = true;
          const power = stats.power * check.factor * heatFactor(g.player.depth, ps.gear) * climateFactor(g.state.meta.planet, ps.gear);
          this.progress += power * dt;
          this.hitSoundT -= dt;
          if (this.hitSoundT <= 0) {
            g.sound.playBlock(b, 'hit', 0.6);
            this.hitSoundT = 0.22;
            g.effects.burst(this.target.x + 0.5 + this.target.nx * 0.52, this.target.y + 0.5 + this.target.ny * 0.52, this.target.z + 0.5 + this.target.nz * 0.52, b.color, 2, 0.4);
          }
          if (this.progress >= hp) {
            this.pending.set(key, performance.now());
            const t = this.target;
            // room: freie Rucksackplätze – was nicht passt, bleibt als Item liegen
            // shaft: Mitte des Schachts und erste Lage (siehe shaftFor)
            if (shaft) Object.assign(this.shaft, { y: t.y, held: true });
            else {
              // steil nach unten/oben gezielt: auch an der Seite einer Stufe (Hang) eine waagerechte Lage abbauen
              const start = stats.area && Math.abs(f.y) >= (t.ny ? 0.7 : 0.8);
              this.shaft = start ? { x: t.x, z: t.z, y: t.y, r: stats.area, d: f.y < 0 ? -1 : 1, held: true } : null;
            }
            const sh = shaft || (this.shaft && { x: t.x, z: t.z, y0: t.y });
            g.net.sendToHost({ t: 'mine', x: t.x, y: t.y, z: t.z, nx: t.nx, ny: t.ny, nz: t.nz, ...(sh ? { shaft: [sh.x, sh.z, sh.y0] } : {}), room: Math.max(0, g.inventory.free - (this.pending.size - 1) * (1 + Math.ceil(stats.yieldChance))) });
            this.progress = 0;
          }
        }
      } else if (!input.mouse.left) this.progress = Math.max(0, this.progress - dt * hp);
      if (input.mouse.left && tooHard) {
        // Werkzeug prallt ab: gedämpfter Schlag statt Stille
        this.hitSoundT -= dt;
        if (this.hitSoundT <= 0) {
          g.sound.playBlock(b, 'hit', 0.25);
          this.hitSoundT = 0.45;
        }
        if (this.warnT <= 0) {
          g.ui.toast(guarded ? BASE_MSG : this.hint(b, check, hard), 'warn');
          this.warnT = 2.5;
        }
      }
      const frac = hp ? Math.min(1, this.progress / hp) : 0;
      this.crack.isVisible = frac > 0.02;
      this.crack.position.copyFrom(this.outline.position);
      this.crack.material.alpha = frac * 0.55;
      this.info.progress = frac;
    } else {
      this.outline.isVisible = false;
      this.crack.isVisible = false;
      this.progress = 0;
    }
    this.warnT -= dt;
    this.fullWarnT = (this.fullWarnT || 0) - dt;
    this.active = mining;

    // Werkzeug-Animation
    const powered = stats.tool.kind === 'power';
    this.swing = mining ? this.swing + dt * (powered ? 40 : 13) : this.swing * 0.8;
    if (powered) {
      this.vm.position.set(0.38 + (mining ? Math.sin(this.swing) * 0.008 : 0), -0.36 + (mining ? Math.cos(this.swing * 1.3) * 0.008 : 0), 0.62);
      this.vm.rotation.x = 0;
      if (this.vmBit) this.vmBit.rotation.y += mining ? dt * 40 : 0;
      for (const m of this.vmSpin || []) m.rotation.y += mining ? dt * 40 : 0;
      if (this.vmGlow?.length) {
        const k = mining ? 0.75 + Math.sin(this.swing * 0.5) * 0.25 : 0.55;
        for (const m of this.vmGlow) m.material.emissiveColor.copyFrom(m.material.diffuseColor.scale(k));
      }
      for (const mat of this.vmGlowTex || []) mat.emissiveTexture.level = mining ? 0.7 + Math.sin(this.swing * 0.5) * 0.3 : 0.5;
    } else {
      this.vm.rotation.x = mining ? Math.abs(Math.sin(this.swing)) * 0.9 : 0;
    }
  }

  /** Kurztext, welches Werkzeug ein Block braucht */
  needLabel(b, hard) {
    const w = weakestToolFor(b, hard);
    return w ? `benötigt ${w.name}` : '';
  }

  /** Hinweis beim Versuch, mit dem falschen Werkzeug abzubauen (inkl. Tastentipp) */
  hint(b, check, hard) {
    if (b.unbreakable) return check.why;
    const ps = this.game.playerState;
    for (const k of KIND_ORDER) {
      const lvl = ps.tools[k] || 0;
      if (!lvl || (k === ps.activeTool && !ps.activeItem)) continue;
      const tool = toolFor(k, lvl);
      if (!mineCheck(tool, b, hard).ok) continue;
      const i = (ps.hotbar || []).findIndex((e) => e?.t === 'tool' && e.k === k);
      return i >= 0 ? `${check.why} Drücke [${i + 1}] (${tool.name}).` : `${check.why} Zieh die ${tool.name} im Inventar [I] in die Schnellleiste.`;
    }
    return heroTools.on ? check.why : `${check.why} Gibt's im Shop [E].`;
  }

  onReward(msg) {
    this.pending.clear();
    // Teile der Fläche sind zu hart für das Werkzeug: gelegentlich erklären, warum sie stehen bleiben
    if (msg.hard && BLOCKS[msg.hard] && performance.now() > (this.hardHintT || 0)) {
      this.hardHintT = performance.now() + 45000;
      this.game.ui.toast(`Fläche nicht ganz abgebaut: ${BLOCKS[msg.hard].name} ist zu hart für dieses Werkzeug.`, 'info', 5000);
    }
  }

  onFail(msg) {
    this.pending.delete(`${msg.x},${msg.y},${msg.z}`);
    if (msg.why) this.game.ui.toast(msg.why, 'warn');
  }

  dispose() {
    this.outline.dispose();
    this.crack.dispose();
    for (const p of this.vmParts) p.dispose();
    this.vm.dispose();
  }
}
