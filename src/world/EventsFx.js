/**
 * Weltereignisse, Darstellung (seit 0.11): fliegender Meteorit mit Schweif, Einschlag, Erdbeben und der Händler
 * mit seinem Marktkarren. Was passiert, entscheidet der Host (multiplayer/WorldEvents.js).
 */
import { MeshBuilder, StandardMaterial, Color3, TransformNode, Vector3 } from '../core/babylon.js';
import { buildAvatar } from '../player/AvatarModel.js';

const LOOK = { b: 2, sk: 2, h: 2, hc: 3, bd: 2, ey: 0, hg: 3, gc: 4, gl: 0, of: 2, c2: 1, bp: 1, pt: 0 };

export class EventsFx {
  constructor(game) {
    this.game = game;
    this.meteors = [];
    this.quakeT = 0;
    this.npc = null;
    this.npcKey = '';
    this.mats = {};
  }

  mat(key, hex, glow = 0) {
    if (this.mats[key]) return this.mats[key];
    const m = new StandardMaterial('ev_' + key, this.game.scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = Color3.Black();
    if (glow) m.emissiveColor = m.diffuseColor.scale(glow);
    return (this.mats[key] = m);
  }

  onFx(msg) {
    const g = this.game;
    if (msg.k === 'meteor') {
      const root = new TransformNode('meteor', g.scene);
      const rock = new TransformNode('meteorRock', g.scene);
      rock.parent = root;
      for (const [s, k, c, glow] of [[2.6, 'rock', '#3a2a24', 0.35], [2.5, 'hot', '#ff7a1a', 1]]) {
        const b = MeshBuilder.CreateBox('meteorB', { size: s }, g.scene);
        b.material = this.mat(k, c, glow);
        b.rotation.set(0.6 * s, 0.4, s);
        b.parent = rock;
      }
      // Feuerschweif: hinter dem Kopf immer schmaler und dunkler
      root.lookAt(new Vector3(msg.dx * 130, 150, msg.dz * 130));
      [['#ffa32a', 0.9], ['#ff8414', 0.75], ['#ff6a10', 0.6], ['#ff6a1a', 0.4], ['#c8401a', 0.26], ['#7a3020', 0.14]].forEach(([c, al], i) => {
        const w = 3.4 - i * 0.5,
          b = MeshBuilder.CreateBox('meteorTail', { width: w, height: w, depth: 5 }, g.scene);
        b.material = this.mat('tail' + i, c, 1);
        b.material.alpha = al;
        b.material.disableLighting = true;
        b.position.z = 1 + i * 4.6;
        b.parent = root;
      });
      for (const b of root.getChildMeshes()) {
        b.isPickable = false;
        b.applyFog = false;
      }
      this.meteors.push({ ...msg, t: 0, root, rock, trail: 0 });
      g.ui.toast('Am Himmel leuchtet etwas – ein Meteorit!', 'info', 5000);
    } else if (msg.k === 'impact') {
      const d = Vector3.Distance(new Vector3(msg.x, msg.y, msg.z), g.player.eye);
      g.sound.playFx('explosion', Math.max(0.35, 1 - d / 110));
      for (const c of ['#ffcf5a', '#ff7a1a', '#5b5b5b', '#2f2f2f', '#8a6a42']) g.effects.burst(msg.x, msg.y + 3, msg.z, c, 26, 6);
      g.worldFx.shake = Math.max(g.worldFx.shake, Math.max(0.15, 1.1 - d / 90));
      g.pings.add({ x: msg.x, y: msg.y + 2, z: msg.z, n: 'Meteorit', c: '#ff7a1a', ttl: 240 });
    } else if (msg.k === 'quake') {
      this.quakeT = msg.s;
      g.sound.playFx('explosion', 0.35);
    } else if (msg.k === 'vein') {
      g.pings.add({ x: msg.x, y: msg.y, z: msg.z, n: msg.n, c: '#6fe08a', ttl: 150 });
    }
  }

  update(dt) {
    const g = this.game;
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.t += dt;
      const k = Math.min(1, m.t / m.s),
        far = 1 - k;
      const x = m.x + m.dx * far * 130,
        y = m.y + far * 150,
        z = m.z + m.dz * far * 130;
      m.root.position.set(x, y, z);
      m.rock.rotation.x += dt * 4;
      m.rock.rotation.z += dt * 3;
      if ((m.trail -= dt) <= 0) {
        m.trail = 0.03;
        g.effects.burst(x, y, z, Math.random() < 0.5 ? '#ffcf5a' : '#ff7a1a', 4, 1.4);
      }
      if (m.t > m.s + 0.2) {
        m.root.dispose();
        this.meteors.splice(i, 1);
      }
    }
    if (this.quakeT > 0) {
      this.quakeT -= dt;
      g.worldFx.shake = Math.max(g.worldFx.shake, 0.28 * Math.min(1, this.quakeT / 1.5));
      if (Math.random() < dt * 5) {
        const p = g.player.pos,
          a = Math.random() * 6.28,
          r = 1 + Math.random() * 6;
        g.effects.burst(p.x + Math.cos(a) * r, p.y + 2.2, p.z + Math.sin(a) * r, '#8a7a68', 5, 1);
      }
      if (Math.random() < dt * 1.2) g.sound.playFx('explosion', 0.12);
    }
    this.updateTrader(dt);
  }

  updateTrader(dt) {
    const g = this.game,
      tr = g.state.meta.trader;
    const on = tr && tr.planet === g.state.meta.planet;
    const key = on ? `${tr.x},${tr.y},${tr.z}` : '';
    if (key !== this.npcKey) {
      this.npc?.dispose();
      this.npc = on ? this.buildTrader(tr) : null;
      this.npcKey = key;
    }
    if (!this.npc) return;
    // zum nächsten Spieler schauen, ein wenig atmen
    const p = g.player.pos,
      a = this.npc.av;
    this.t = (this.t || 0) + dt;
    const near = Math.hypot(p.x - tr.x, p.z - tr.z) < 9;
    const want = near ? Math.atan2(p.x - tr.x, p.z - tr.z) : tr.yaw;
    const diff = ((want - a.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    a.root.rotation.y += diff * Math.min(1, dt * 4);
    a.armR.rotation.x = near ? -0.5 + Math.sin(this.t * 3) * 0.12 : Math.sin(this.t * 1.2) * 0.04;
    a.armL.rotation.x = Math.sin(this.t * 1.2 + 1) * 0.04;
  }

  /** Figur und daneben ein kleiner Karren mit gestreiftem Dach */
  buildTrader(tr) {
    const s = this.game.scene,
      av = buildAvatar(s, LOOK, '#c0392b', 'trader', { tool: false });
    av.root.position.set(tr.x, tr.y, tr.z);
    av.root.rotation.y = tr.yaw;
    const cart = new TransformNode('traderCart', s);
    cart.position.set(tr.x - Math.sin(tr.yaw) * 1.2, tr.y, tr.z - Math.cos(tr.yaw) * 1.2);
    cart.rotation.y = tr.yaw;
    const box = (w, h, d, x, y, z, key, hex, glow) => {
      const b = MeshBuilder.CreateBox('cart', { width: w, height: h, depth: d }, s);
      b.position.set(x, y, z);
      b.material = this.mat(key, hex, glow);
      b.parent = cart;
      b.isPickable = false;
      return b;
    };
    box(1.7, 0.45, 0.8, 0, 0.62, 0, 'wood', '#8a5a2b');
    box(1.8, 0.07, 0.9, 0, 0.88, 0, 'woodL', '#b07a40');
    for (const x of [-0.78, 0.78]) for (const z of [-0.36, 0.36]) box(0.07, 1.3, 0.07, x, 1.5, z, 'post', '#6b4423');
    for (let i = 0; i < 6; i++) box(0.33, 0.07, 1.15, -0.825 + i * 0.33, 2.16, 0, i % 2 ? 'white' : 'red', i % 2 ? '#f0ece2' : '#c0392b');
    for (const x of [-0.6, 0.6]) {
      const w = MeshBuilder.CreateCylinder('wheel', { diameter: 0.62, height: 0.1, tessellation: 14 }, s);
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.31, 0.45);
      w.material = this.mat('wheel', '#4a3320');
      w.parent = cart;
    }
    box(0.26, 0.24, 0.26, -0.55, 1.03, 0.1, 'crate', '#caa26a');
    box(0.2, 0.14, 0.2, -0.1, 0.99, -0.05, 'gold', '#ffcf3a', 0.35);
    box(0.15, 0.2, 0.15, 0.25, 1.01, 0.12, 'gem', '#4fd0e8', 0.5);
    box(0.24, 0.12, 0.3, 0.6, 0.98, 0, 'cloth', '#7a4fc0');
    box(0.14, 0.18, 0.14, 0.78, 1.92, 0.4, 'lamp', '#ffd98a', 1);
    return {
      av,
      dispose: () => {
        av.dispose();
        cart.dispose();
      },
    };
  }

  dispose() {
    for (const m of this.meteors) m.root.dispose();
    this.npc?.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
