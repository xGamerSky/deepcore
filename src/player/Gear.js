/**
 * Hilfsausrüstung, um aus Löchern wieder herauszukommen:
 *
 *  - LEITER (Hotbar 4): wie in Minecraft an eine Wand setzen (Rechtsklick), hochklettern mit [W]/[Leertaste],
 *    langsam herunterrutschen ohne Taste. Abnehmen: Leiter gewählt + Linksklick auf die Wand dahinter.
 *    Wird die Wand dahinter abgebaut, fällt die Leiter als Item herunter.
 *  - ENTERHAKEN (Hotbar 5 oder jederzeit [F]): an einen Block bis 24 m entfernt schießen und hinziehen lassen.
 *
 * Leitern gehören zur gemeinsamen Welt (Host verwaltet state.ladders, verteilt Events 'l+' / 'l-').
 */
import { MeshBuilder, StandardMaterial, DynamicTexture, Texture, Color3, Vector3 } from '../core/babylon.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { BLOCKS, SOLID, FLUID, BLOCK_BY_KEY, isChest } from '../world/BlockRegistry.js';
import { openChest } from '../ui/ChestUI.js';
import { openSorter } from '../ui/SorterUI.js';
import { openSign, SignRenderer } from '../world/Signs.js';
import { ECHO_COOLDOWN } from '../world/deep/DeepFx.js';
import { DYNAMITE } from './Dynamite.js';
import { fmt } from '../core/util.js';
import { Fishing } from './Fishing.js';
import { Taming } from './Taming.js';
import { Planner } from './Planner.js';

export const ladderKey = (x, y, z) => `${x},${y},${z}`;
export const HOOK_RANGE = 24;
const HOOK_SPEED = 17;

/** Darstellung aller Leitern (eine Vorlage, Instanzen je Leiter) */
export class LadderRenderer {
  constructor(scene) {
    this.scene = scene;
    const tex = new DynamicTexture('ladderTex', { width: 32, height: 32 }, scene, false, Texture.NEAREST_SAMPLINGMODE);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 32, 32);
    const wood = ['#8a5a2b', '#a0703c', '#6b4423'];
    for (const x of [4, 24]) {
      ctx.fillStyle = wood[0];
      ctx.fillRect(x, 0, 4, 32);
      ctx.fillStyle = wood[1];
      ctx.fillRect(x, 0, 2, 32);
    }
    for (const y of [3, 11, 19, 27]) {
      ctx.fillStyle = wood[1];
      ctx.fillRect(8, y, 16, 3);
      ctx.fillStyle = wood[2];
      ctx.fillRect(8, y + 2, 16, 1);
    }
    tex.hasAlpha = true;
    tex.update(true);
    const mat = new StandardMaterial('ladderMat', scene);
    mat.diffuseTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.backFaceCulling = false;
    mat.specularColor = Color3.Black();
    this.template = MeshBuilder.CreatePlane('ladderTpl', { size: 1 }, scene);
    this.template.material = mat;
    this.template.isVisible = false;
    this.template.isPickable = false;
    this.views = new Map();
  }

  sync(ladders) {
    for (const [k, l] of ladders) {
      if (this.views.has(k)) continue;
      const m = this.template.createInstance('ladder_' + k);
      m.isPickable = false;
      // an die Wand (gegenüber der Normale) setzen
      m.position.set(l.x + 0.5 - l.nx * 0.46, l.y + 0.5, l.z + 0.5 - l.nz * 0.46);
      m.rotation.y = l.nx ? Math.PI / 2 : 0;
      this.views.set(k, m);
    }
    for (const [k, m] of this.views) {
      if (ladders.has(k)) continue;
      m.dispose();
      this.views.delete(k);
    }
  }

  dispose() {
    for (const m of this.views.values()) m.dispose();
    this.views.clear();
    this.template.dispose();
  }
}

/** Steuerung von Leiter & Enterhaken für den lokalen Spieler */
export class Gear {
  constructor(game) {
    this.game = game;
    this.renderer = new LadderRenderer(game.scene);
    this.signs = new SignRenderer(game);
    this.fishing = new Fishing(game);
    this.taming = new Taming(game);
    this.planner = new Planner(game);
    this.rope = null;
    this.cooldown = 0;
    // Klettern: Spieler fragt, ob an einer Stelle eine Leiter hängt
    game.player.ladderAt = (x, y, z) => game.state.ladders.get(ladderKey(x, y, z)) || null;
  }

  get ladders() {
    return this.game.playerState.inventory.ladder || 0;
  }
  get hasHook() {
    return !!this.game.playerState.gear?.hook;
  }

  update(dt, input, locked) {
    const g = this.game;
    this.renderer.sync(g.state.ladders);
    this.signs.update(dt);
    this.cooldown -= dt;
    const item = g.playerState.activeItem;
    // Rechtsklick auf eine Tür öffnet / schließt sie, egal was man in der Hand hält. Ausnahmen: die Waffe (Spezialangriff),
    // Enterhaken und Bauplaner (zielen weiter) und eine ausgeworfene Angel
    if (locked && input.mouse.rightPressed && !['weapon', 'hook', 'planner'].includes(item) && !this.fishing.state) {
      const t = this.aim(6);
      if (t && BLOCKS[t.id]?.shape === 'door') {
        this.useDoor(t);
        input.mouse.rightPressed = false; // derselbe Klick soll nicht noch etwas setzen
      }
    }
    if (locked && item === 'ladder') {
      if (input.mouse.rightPressed) this.placeLadder();
      if (input.mouse.leftPressed) this.removeLadder();
    }
    if (locked && item === 'hook' && input.mouse.rightPressed) this.fireHook();
    if (locked && item === 'torch') {
      if (input.mouse.rightPressed) this.placeTorch();
      if (input.mouse.leftPressed) this.removeTorch();
    }
    if (locked && item === 'bucket' && input.mouse.rightPressed) this.useBucket();
    if (locked && item === 'block' && input.mouse.rightPressed) this.placeBlock();
    if (locked && item === 'dynamite' && (input.mouse.rightPressed || input.mouse.leftPressed)) this.throwDynamite();
    this.fishing.update(dt, input, locked);
    this.taming.update(input, locked);
    this.planner.update(input, locked);
    this.scanCooldown = (this.scanCooldown || 0) - dt;
    this.dynCooldown = (this.dynCooldown || 0) - dt;
    this.updateRope();
  }

  /** Tür im Blick öffnen oder schließen ([E] oder Rechtsklick) */
  useDoor(t) {
    if ((this.placeCd || 0) > performance.now()) return;
    this.placeCd = performance.now() + 250;
    this.game.net.sendToHost({ t: 'door', x: t.x, y: t.y, z: t.z });
  }

  // ------------------------------------------------------------------ Fackeln

  placeTorch() {
    const g = this.game;
    if (!(g.inventory.spare('torch') > 0)) {
      g.ui.toast('Keine Fackeln mehr – im Shop [E] unter „Ausrüstung“ kaufen.', 'warn');
      return;
    }
    const t = this.aim();
    if (!t || t.ny < 0) {
      g.ui.toast('Fackeln an eine Wand oder auf den Boden setzen.', 'warn');
      return;
    }
    g.inventory.claim({ torch: 1 }, 'torchPlaced');
    g.net.sendToHost({ t: 'placeTorch', x: t.x + t.nx, y: t.y + t.ny, z: t.z + t.nz, nx: t.nx, ny: t.ny, nz: t.nz });
  }

  removeTorch() {
    const t = this.aim();
    if (!t) return;
    const k = ladderKey(t.x + t.nx, t.y + t.ny, t.z + t.nz);
    if (this.game.state.torches.has(k)) this.game.net.sendToHost({ t: 'removeTorch', key: k, room: this.game.inventory.free });
  }

  // ------------------------------------------------------------------ Blöcke setzen

  placeBlock() {
    const g = this.game;
    const ps = g.playerState;
    const t = this.aim(6);
    if (!t) return;
    // Rechtsklick auf eine Kiste öffnet sie (wie in Minecraft)
    if (isChest(t.id)) return openChest(g, `${t.x},${t.y},${t.z}`);
    if (t.id === BLOCK_BY_KEY.sorter.id) return openSorter(g, `${t.x},${t.y},${t.z}`);
    if (BLOCKS[t.id]?.shape === 'sign') return openSign(g, `${t.x},${t.y},${t.z}`);
    const key = ps.placeBlock;
    if (!key || !(g.inventory.spare(key) > 0)) return;
    if ((this.placeCd || 0) > performance.now()) return;
    this.placeCd = performance.now() + 120;
    let x = t.x + t.nx,
      y = t.y + t.ny,
      z = t.z + t.nz;
    // Halbstufen: obere Hälfte, wenn man von unten oder an die obere Hälfte einer Seite baut
    const slab = BLOCK_BY_KEY[key]?.shape === 'slab';
    const up = slab && (t.ny < 0 || (!t.ny && g.player.eye.y + g.player.forward.y * t.dist - t.y > 0.5));
    // … und auf die gleiche Stufe gesetzt, entsteht ein voller Block
    const on = BLOCKS[t.id];
    if (slab && on?.shape === 'slab' && on.drop === key && (on.top ? t.ny < 0 : t.ny > 0)) (x = t.x), (y = t.y), (z = t.z);
    // nicht in sich selbst bauen
    const p = g.player.pos;
    if (key !== 'sapling' && BLOCK_BY_KEY[key]?.shape !== 'plant' && Math.abs(p.x - (x + 0.5)) < 0.8 && Math.abs(p.z - (z + 0.5)) < 0.8 && p.y < y + (key === 'door' ? 2 : 1) && p.y + 1.8 > y) return;
    // Förderbänder laufen in Blickrichtung (vom Spieler weg), Kisten zeigen mit dem Schloss zum Spieler
    const f = g.player.forward;
    const dir = Math.abs(f.x) > Math.abs(f.z) ? (f.x > 0 ? 'e' : 'w') : f.z > 0 ? 'n' : 's';
    g.inventory.claim({ [key]: 1 }, 'placedBlock');
    g.net.sendToHost({ t: 'placeBlock', x, y, z, key, dir, up });
    g.sound.playBlock(BLOCK_BY_KEY[key] || BLOCK_BY_KEY[key + '_n'] || BLOCK_BY_KEY[key + '_e'] || BLOCK_BY_KEY.belt_n, 'hit', 0.5);
  }

  /** Antwort des Hosts: Block wurde gesetzt (Rucksack bereits abgezogen) */
  onPlaced() {
    const ps = this.game.playerState;
    ps.stats.placed = (ps.stats.placed || 0) + 1;
    // aufgebraucht: der Slot bleibt belegt (leere Hand), bis wieder Blöcke dieser Sorte im Rucksack sind
  }

  // ------------------------------------------------------------------ Eimer

  useBucket() {
    const g = this.game;
    if (!g.playerState.gear?.bucket) {
      g.ui.toast('Kein Eimer – im Shop [E] unter „Ausrüstung“ kaufen.', 'warn');
      return;
    }
    const full = g.playerState.bucket;
    const e = g.player.eye,
      f = g.player.forward;
    if (!full) {
      const t = raycastVoxel(g.state.world, e.x, e.y, e.z, f.x, f.y, f.z, 5, { fluids: true });
      if (!t || !FLUID[t.id]) {
        g.ui.toast('Ziele auf eine Wasser- oder Lavaquelle (ruhige Oberfläche).', 'warn');
        return;
      }
      g.net.sendToHost({ t: 'bucket', mode: 'fill', x: t.x, y: t.y, z: t.z });
    } else {
      const t = this.aim();
      if (!t) return;
      const x = t.x + t.nx,
        y = t.y + t.ny,
        z = t.z + t.nz;
      if (SOLID[g.state.world.getBlock(x, y, z)]) return;
      g.net.sendToHost({ t: 'bucket', mode: 'pour', x, y, z, fluid: full });
    }
  }

  // ------------------------------------------------------------------ Dynamit

  throwDynamite() {
    const g = this.game;
    if (!(g.inventory.spare('dynamite') > 0)) {
      g.ui.toast('Kein Dynamit – im Shop [E] unter „Ausrüstung“ kaufen.', 'warn');
      return;
    }
    if (this.dynCooldown > 0) return;
    this.dynCooldown = 0.8;
    const e = g.player.eye,
      f = g.player.forward;
    const p = [e.x + f.x * 0.4, e.y + f.y * 0.4 - 0.1, e.z + f.z * 0.4];
    const v = [f.x * DYNAMITE.speed, f.y * DYNAMITE.speed + 2.5, f.z * DYNAMITE.speed];
    const sp = Math.hypot(...v);
    if (sp > DYNAMITE.speed) for (let i = 0; i < 3; i++) v[i] *= DYNAMITE.speed / sp;
    g.inventory.claim({ dynamite: 1 }, 'dynamiteThrown');
    g.net.sendToHost({ t: 'dynamite', p, v, room: g.inventory.free });
    g.sound.playFx('click', 1);
  }

  // ------------------------------------------------------------------ Erzscanner

  scan() {
    const g = this.game;
    if (!g.playerState.gear?.scanner) {
      g.ui.toast('Kein Erzscanner – im Shop [E] unter „Ausrüstung“ (180 ¢ + 5 Quarz).', 'warn');
      return;
    }
    if (this.scanCooldown > 0) {
      g.ui.toast(`Scanner lädt noch (${Math.ceil(this.scanCooldown)} s).`, 'info');
      return;
    }
    this.scanCooldown = 20;
    const found = g.worldFx.scan(g.player.eye, 14);
    g.sound.playFx('scan', 1);
    g.achievements?.onScan(found);
    if (!found.length) {
      g.ui.toast('📡 Scanner: keine Erze im Umkreis von 14 m.', 'info');
      return;
    }
    const counts = {};
    for (const f of found) counts[f.b.name] = (counts[f.b.name] || 0) + 1;
    const top = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([n, c]) => `${c}× ${n}`)
      .join(', ');
    g.ui.toast(`📡 Scanner: ${top} · nächstes ${fmt(Math.round(found[0].d))} m (${found[0].b.name})`, 'good', 6000);
  }

  /** Echolot [U]: Hohlräume und Orte der Tiefe */
  echo() {
    const g = this.game;
    if (!g.playerState.gear?.echo) return g.ui.toast('Kein Echolot – im Shop [E] unter „Ausrüstung“.', 'warn');
    const left = (this.echoAt || 0) - performance.now();
    if (left > 0) return g.ui.toast(`Echolot lädt noch (${Math.ceil(left / 1000)} s).`, 'info');
    this.echoAt = performance.now() + ECHO_COOLDOWN * 1000;
    const found = g.deepFx.echo(g.player.pos);
    g.sound.chime(1180, 0.7);
    setTimeout(() => g.sound.chime(1180, 0.3), 480);
    if (!found.length) return g.ui.toast(g.player.pos.y > -2400 ? 'Echolot: Hier oben ist alles massiv. Große Hohlräume gibt es ab 2.500 m Tiefe.' : 'Echolot: ringsum nur Gestein. Geh ein Stück weiter und versuche es noch einmal.', 'info', 5000);
    found.forEach((f, i) => setTimeout(() => (g.pings.add({ ...f, ttl: 16 }), g.sound.chime(700 - i * 60, 0.35)), 350 + i * 180));
  }

  /** Angezielte Blockfläche */
  aim(range = 5) {
    const g = this.game;
    const e = g.player.eye,
      f = g.player.forward;
    return raycastVoxel(g.state.world, e.x, e.y, e.z, f.x, f.y, f.z, range);
  }

  placeLadder() {
    const g = this.game;
    if (!(g.inventory.spare('ladder') > 0)) {
      g.ui.toast('Keine Leitern mehr – im Shop [E] kaufen.', 'warn');
      return;
    }
    const t = this.aim();
    if (!t || t.ny) {
      g.ui.toast('Leitern nur an Wände setzen (seitlich auf einen Block zielen).', 'warn');
      return;
    }
    const x = t.x + t.nx,
      y = t.y,
      z = t.z + t.nz;
    g.inventory.claim({ ladder: 1 }, 'ladderPlaced');
    g.net.sendToHost({ t: 'placeLadder', x, y, z, nx: t.nx, nz: t.nz });
  }

  removeLadder() {
    const t = this.aim();
    if (!t) return;
    const k = ladderKey(t.x + t.nx, t.y + t.ny, t.z + t.nz);
    if (this.game.state.ladders.has(k)) this.game.net.sendToHost({ t: 'removeLadder', key: k, room: this.game.inventory.free });
  }

  fireHook() {
    const g = this.game;
    if (!this.hasHook) {
      g.ui.toast('Kein Enterhaken – im Shop [E] unter „Ausrüstung“ kaufen.', 'warn');
      return;
    }
    if (this.cooldown > 0) return;
    const t = this.aim(HOOK_RANGE);
    if (!t) {
      g.ui.toast('Zu weit – der Enterhaken reicht 24 m.', 'warn');
      g.sound.play('error');
      return;
    }
    this.cooldown = 0.6;
    // Zielpunkt (Körpermitte des Spielers):
    //  - Oberseite getroffen, oder Wand direkt unter einer Kante -> oben auf den Block ziehen (über die Kante)
    //  - sonst vor die getroffene Fläche
    const w = g.state.world;
    const free = (x, y, z) => !w.isSolid(x, y, z) && !g.env.isSolid(x, y, z);
    let target = null;
    if (t.ny > 0) target = new Vector3(t.x + 0.5, t.y + 1.95, t.z + 0.5);
    else if (t.ny === 0) {
      // Wand getroffen: an der Wand hoch bis zur nächsten Kante (oben 2 Blöcke frei) -> dort hinaufziehen
      for (let k = 0; k <= 14; k++) {
        const y = t.y + k;
        if (!w.isSolid(t.x, y, t.z)) break; // Wand hört auf (Überhang) -> keine Kante
        if (free(t.x, y + 1, t.z) && free(t.x, y + 2, t.z)) {
          target = new Vector3(t.x + 0.5, y + 1.95, t.z + 0.5);
          break;
        }
      }
    }
    // sonst (Decke, keine Kante in Reichweite): vor die getroffene Fläche
    if (!target) target = new Vector3(t.x + 0.5 + t.nx * 0.9, t.y + 0.5 + t.ny * 1.2, t.z + 0.5 + t.nz * 0.9);
    g.player.startGrapple(target, HOOK_SPEED);
    g.achievements?.unlock('hook');
    g.sound.play('hit', 0.9);
  }

  updateRope() {
    const p = this.game.player;
    const gr = p.grapple;
    if (!gr) {
      if (this.rope) {
        this.rope.dispose();
        this.rope = null;
      }
      return;
    }
    const hand = new Vector3(p.pos.x + Math.cos(p.yaw) * 0.25, p.pos.y + 1.2, p.pos.z - Math.sin(p.yaw) * 0.25);
    const pts = [hand, gr.target];
    this.rope = MeshBuilder.CreateLines('hookRope', { points: pts, updatable: true, instance: this.rope || undefined }, this.game.scene);
    this.rope.color = new Color3(0.55, 0.4, 0.25);
    this.rope.isPickable = false;
  }

  /** Hinweis zur Benutzung dessen, was man in der Hand hält */
  hint() {
    const t = [this.fishing, this.taming, this.planner].find((x) => x.active);
    return t ? t.hint() : '';
  }

  dispose() {
    this.renderer.dispose();
    this.signs.dispose();
    this.fishing.dispose();
    this.planner.dispose();
    this.rope?.dispose();
  }
}
