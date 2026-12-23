/**
 * Schilder: Text auf der Tafel (nur in der Nähe gezeichnet) und das Fenster zum Beschriften.
 * Der Text liegt im Spielstand (state.signs), der Host verteilt Änderungen.
 */
import { MeshBuilder, StandardMaterial, DynamicTexture, Color3 } from '../core/babylon.js';
import { BLOCKS } from './BlockRegistry.js';
import { escapeHtml } from '../core/util.js';

const RANGE = 36;
const TURN = { n: 0, e: Math.PI / 2, s: Math.PI, w: -Math.PI / 2 };

export class SignRenderer {
  constructor(game) {
    this.game = game;
    /** "x,y,z" -> { mesh, text, id } */
    this.views = new Map();
    this.t = 0;
  }
  update(dt) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.25;
    const { state, player, scene } = this.game;
    for (const [k, v] of this.views) {
      const [x, y, z] = k.split(',').map(Number);
      const far = Math.hypot(x - player.pos.x, y - player.pos.y, z - player.pos.z) > RANGE + 4;
      if (!far && state.signs.get(k) === v.text && state.world.getBlock(x, y, z) === v.id) continue;
      this.drop(v);
      this.views.delete(k);
    }
    for (const [k, text] of state.signs) {
      if (!text || this.views.has(k)) continue;
      const [x, y, z] = k.split(',').map(Number);
      if (Math.hypot(x - player.pos.x, y - player.pos.y, z - player.pos.z) > RANGE) continue;
      const id = state.world.getBlock(x, y, z),
        b = BLOCKS[id];
      if (b?.shape !== 'sign') continue;
      this.views.set(k, { mesh: this.draw(scene, x, y, z, b.dir, text), text, id });
    }
  }
  draw(scene, x, y, z, dir, text) {
    const mesh = MeshBuilder.CreatePlane('sign', { width: 0.86, height: 0.5 }, scene);
    const tex = new DynamicTexture('signTex', { width: 344, height: 200 }, scene, true);
    const g = tex.getContext();
    g.clearRect(0, 0, 344, 200);
    const lines = text.split('\n');
    const size = Math.min(54, 176 / lines.length);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#2a1a0e';
    lines.forEach((l, i) => {
      g.font = `700 ${size}px system-ui, sans-serif`;
      const w = g.measureText(l).width;
      if (w > 324) g.font = `700 ${(size * 324) / w}px system-ui, sans-serif`;
      g.fillText(l, 172, 100 + (i - (lines.length - 1) / 2) * size * 1.06);
    });
    tex.update();
    tex.hasAlpha = true;
    const m = new StandardMaterial('signMat', scene);
    m.diffuseTexture = tex;
    m.useAlphaFromDiffuseTexture = true;
    m.specularColor = Color3.Black();
    m.emissiveColor = new Color3(0.12, 0.12, 0.12);
    m.zOffset = -1;
    mesh.material = m;
    mesh.isPickable = false;
    const a = TURN[dir],
      d = -0.056; // knapp vor der Tafel, zum Spieler hin
    mesh.position.set(x + 0.5 + Math.sin(a) * d, y + 0.675, z + 0.5 + Math.cos(a) * d);
    mesh.rotation.y = a;
    return mesh;
  }
  drop(v) {
    v.mesh.material.diffuseTexture.dispose();
    v.mesh.material.dispose();
    v.mesh.dispose();
  }
  dispose() {
    for (const v of this.views.values()) this.drop(v);
    this.views.clear();
  }
}

/** Schild beschriften (4 Zeilen mit je 18 Zeichen) */
export function openSign(game, key) {
  let done = false;
  const save = () => {
    const el = document.getElementById('sign-text');
    if (!el || done) return;
    done = true;
    if (el.value !== (game.state.signs.get(key) || '')) game.net.sendToHost({ t: 'sign', k: key, s: el.value });
  };
  game.ui.openPanel({
    key: 'sign',
    title: '🪧 Schild',
    narrow: true,
    render: () => `<p class="muted" style="margin-top:0">Bis zu 4 Zeilen mit je 18 Zeichen.</p>
      <textarea id="sign-text" class="sign-text" rows="4" maxlength="75" spellcheck="false">${escapeHtml(game.state.signs.get(key) || '')}</textarea>`,
    footer: () => '<span class="grow"></span><button class="primary" data-act="save">Fertig</button>',
    actions: {
      save: () => {
        save();
        game.ui.closePanel();
      },
    },
    afterRender: (root) => setTimeout(() => root.querySelector('#sign-text')?.focus(), 30),
  });
}
