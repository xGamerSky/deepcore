/**
 * Bauplaner (seit 0.11): Gebautes kopieren und woanders wieder aufstellen.
 *
 *  Linksklick  Ecke markieren (zwei Ecken = Bereich bis 16 × 16 × 16), mit Plan in der Hand: neu markieren
 *  Rechtsklick Plan bauen, ohne Plan: Liste der gespeicherten Pläne
 *  [R]         Plan um 90° drehen
 *
 * Pläne liegen im persönlichen Spielstand (ps.plans): { name, size: [b,h,t], pal: [Schlüssel], c: [x,y,z,Palette …] }.
 */
import { MeshBuilder, StandardMaterial, Color3, Matrix, Quaternion, Vector3 } from '../core/babylon.js';
import { BLOCKS, BLOCK_BY_KEY, SOLID, resourceName } from '../world/BlockRegistry.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { PLAN_MAX, PLAN_BLOCKS, planItem } from '../multiplayer/BuildPlans.js';
import { resIcon } from '../ui/InventoryUI.js';
import { escapeHtml, fmt } from '../core/util.js';

const RANGE = 24;
export const PLAN_SLOTS = 12;
const TURN = { n: 'e', e: 's', s: 'w', w: 'n' };

/** Blockschlüssel um 90° gedreht (Treppen, Türen, Bänder, Fenster, Stühle …) */
export function turnKey(key) {
  const b = BLOCK_BY_KEY[key];
  if (b?.shape === 'window') return key.endsWith('_n') ? key.slice(0, -1) + 'e' : key.endsWith('_e') ? key.slice(0, -1) + 'n' : key;
  const m = /^(.*_)([nesw])(_open)?$/.exec(key);
  const to = m && m[1] + TURN[m[2]] + (m[3] || '');
  if (to && BLOCK_BY_KEY[to]) return to;
  // Kisten heißen nach der Seite mit dem Schloss (die Südkiste einfach „chest“)
  const chest = { chest: 'w', chest_n: 'e', chest_e: 's', chest_w: 'n' }[key];
  return chest ? (chest === 's' ? 'chest' : 'chest_' + chest) : key;
}

/** Plan um 90° drehen: x' = z, z' = Breite − 1 − x (n → e) */
export function turnPlan(plan) {
  const [w, h, d] = plan.size,
    c = [];
  for (let i = 0; i < plan.c.length; i += 4) c.push(plan.c[i + 2], plan.c[i + 1], w - 1 - plan.c[i], plan.c[i + 3]);
  return { ...plan, size: [d, h, w], pal: plan.pal.map(turnKey), c };
}

/** Gebrauchtes Material: { Gegenstand: Anzahl } */
export function planCost(plan) {
  const items = plan.pal.map((k) => planItem(BLOCK_BY_KEY[k])),
    out = {};
  for (let i = 3; i < plan.c.length; i += 4) if (items[plan.c[i]]) out[items[plan.c[i]]] = (out[items[plan.c[i]]] || 0) + 1;
  return out;
}

/** Bereich der Welt kopieren. a, b = zwei Ecken */
export function copyPlan(world, a, b) {
  const lo = a.map((v, i) => Math.min(v, b[i])),
    hi = a.map((v, i) => Math.max(v, b[i]));
  const pal = [],
    c = [];
  for (let y = lo[1]; y <= hi[1]; y++)
    for (let z = lo[2]; z <= hi[2]; z++)
      for (let x = lo[0]; x <= hi[0]; x++) {
        const bl = BLOCKS[world.getBlock(x, y, z)];
        if (!planItem(bl)) continue;
        let p = pal.indexOf(bl.key);
        if (p < 0) p = pal.push(bl.key) - 1;
        c.push(x - lo[0], y - lo[1], z - lo[2], p);
      }
  return { size: hi.map((v, i) => v - lo[i] + 1), pal, c };
}

export class Planner {
  constructor(game) {
    this.game = game;
    this.corner = null;
    this.plan = null;
    this.key = '';
    const mat = new StandardMaterial('planMat', game.scene);
    mat.diffuseColor = Color3.White();
    mat.emissiveColor = new Color3(0.35, 0.4, 0.45);
    mat.specularColor = Color3.Black();
    mat.alpha = 0.55;
    this.ghost = MeshBuilder.CreateBox('planGhost', { size: 0.94 }, game.scene);
    this.ghost.material = mat;
    this.ghost.isPickable = false;
    this.ghost.alwaysSelectAsActiveMesh = true;
    this.ghost.setEnabled(false);
    const fm = new StandardMaterial('planFrame', game.scene);
    fm.diffuseColor = fm.emissiveColor = Color3.FromHexString('#4fb6ea');
    fm.disableLighting = true;
    fm.alpha = 0.22;
    fm.backFaceCulling = false;
    this.frame = MeshBuilder.CreateBox('planFrame', { size: 1 }, game.scene);
    this.frame.material = fm;
    this.frame.isPickable = false;
    this.frame.setEnabled(false);
  }

  get active() {
    return this.game.playerState.activeItem === 'planner';
  }
  get plans() {
    return (this.game.playerState.plans ||= []);
  }

  aim() {
    const e = this.game.player.eye,
      f = this.game.player.forward;
    return raycastVoxel(this.game.state.world, e.x, e.y, e.z, f.x, f.y, f.z, RANGE);
  }

  /** Kleinste Ecke des Plans am Ziel: mittig auf der angezielten Fläche */
  origin(t) {
    const [w, h, d] = this.plan.size;
    const x = t.x + t.nx,
      z = t.z + t.nz;
    const side = (n, size) => (n > 0 ? 0 : n < 0 ? 1 - size : -Math.floor((size - 1) / 2));
    return [x + side(t.nx, w), t.y + t.ny + (t.ny < 0 ? 1 - h : 0), z + side(t.nz, d)];
  }

  update(input, locked) {
    if (!this.active) {
      if (this.on) this.hide();
      return;
    }
    this.on = true;
    const t = this.aim();
    this.at = t;
    if (locked) {
      if (input.mouse.leftPressed) this.mark(t);
      else if (input.mouse.rightPressed) this.plan ? this.build(t) : openPlans(this.game);
    }
    this.show(t);
  }

  hide() {
    this.on = false;
    this.key = '';
    this.ghost.setEnabled(false);
    this.frame.setEnabled(false);
  }

  hint() {
    if (this.plan) return '<span class="key">Rechtsklick</span>bauen · <span class="key">R</span>drehen · <span class="key">Linksklick</span>neu markieren';
    if (this.corner) return '<span class="key">Linksklick</span>zweite Ecke markieren';
    return '<span class="key">Linksklick</span>erste Ecke markieren · <span class="key">Rechtsklick</span>gespeicherte Pläne';
  }

  mark(t) {
    const g = this.game;
    if (this.plan) {
      this.plan = null;
      this.corner = null;
      this.key = '';
      return;
    }
    if (!t) return;
    const p = [t.x, t.y, t.z];
    g.sound.play('ui', 0.6);
    if (!this.corner) {
      this.corner = p;
      return;
    }
    const a = this.corner;
    this.corner = null;
    if (p.some((v, i) => Math.abs(v - a[i]) >= PLAN_MAX)) return g.ui.toast(`Zu groß – ein Plan ist höchstens ${PLAN_MAX} × ${PLAN_MAX} × ${PLAN_MAX} Blöcke groß.`, 'warn');
    const plan = copyPlan(g.state.world, a, p);
    const n = plan.c.length / 4;
    if (!n) return g.ui.toast('Hier ist nichts, was sich kopieren lässt.', 'warn');
    if (n > PLAN_BLOCKS) return g.ui.toast(`Zu viele Blöcke (${fmt(n)}) – höchstens ${fmt(PLAN_BLOCKS)}.`, 'warn');
    // Alle Plätze belegt: nur in die Hand nehmen und keinen alten Plan verwerfen
    if (this.plans.length >= PLAN_SLOTS) {
      this.use(plan);
      return g.ui.toast(`Alle ${PLAN_SLOTS} Plätze für Pläne sind belegt. Diesen hier kannst du bauen, gespeichert ist er aber nicht. Lösche dafür erst einen alten.`, 'warn', 8000);
    }
    let nr = 1;
    while (this.plans.some((q) => q.name === `Plan ${nr}`)) nr++;
    plan.name = `Plan ${nr}`;
    this.plans.push(plan);
    this.use(plan);
    g.ui.toast(`${plan.name} gespeichert: ${fmt(n)} Blöcke. Rechtsklick baut ihn auf.`, 'good');
  }

  use(plan) {
    this.plan = { ...plan };
    this.corner = null;
    this.key = '';
  }

  /** @returns {boolean} true, wenn gedreht wurde ([R] gehört dann nicht dem Scanner) */
  rotate() {
    if (!this.active || !this.plan) return false;
    this.plan = turnPlan(this.plan);
    this.key = '';
    return true;
  }

  build(t) {
    const g = this.game;
    if (!t) return g.ui.toast('Zu weit weg – ziele auf einen Block in der Nähe.', 'warn');
    if ((this.cd || 0) > performance.now()) return;
    this.cd = performance.now() + 800;
    const [ox, oy, oz] = this.origin(t);
    const pack = g.inventory.claim(planCost(this.plan), 'planBuilt');
    const c = this.plan.c.map((v, i) => v + [ox, oy, oz, 0][i % 4]);
    g.net.sendToHost({ t: 'planBuild', pal: this.plan.pal, c, pack });
  }

  onBuilt(msg) {
    const g = this.game;
    g.inventory.remove(msg.used || {});
    this.key = '';
    const miss = Object.entries(msg.missing || {});
    if (msg.n) g.sound.playFx('place', 1);
    if (miss.length) g.ui.toast(`Es fehlt Material: ${miss.slice(0, 4).map(([k, n]) => `${fmt(n)}× ${resourceName(k)}`).join(', ')}`, 'warn', 6000);
    else if (!msg.n) g.ui.toast('Hier ist kein Platz für den Plan.', 'warn');
    if (msg.n) g.ui.toast(`${fmt(msg.n)} Blöcke gebaut.`, 'good');
  }

  show(t) {
    const w = this.game.state.world;
    if (!this.plan) {
      this.ghost.setEnabled(false);
      const a = this.corner,
        b = t && [t.x, t.y, t.z];
      const on = !!(b || a);
      this.frame.setEnabled(on);
      if (on) {
        const p = a || b,
          q = a && b ? b : p;
        const big = p.some((v, i) => Math.abs(v - q[i]) >= PLAN_MAX);
        this.frame.material.diffuseColor = this.frame.material.emissiveColor = Color3.FromHexString(big ? '#e84d3d' : '#4fb6ea');
        this.frame.scaling.set(...p.map((v, i) => Math.abs(v - q[i]) + 1.04));
        this.frame.position.set(...p.map((v, i) => (v + q[i]) / 2 + 0.5));
      }
      return;
    }
    if (!t) {
      this.ghost.setEnabled(false);
      this.frame.setEnabled(false);
      return;
    }
    const o = this.origin(t);
    const [sw, sh, sd] = this.plan.size;
    this.frame.setEnabled(true);
    this.frame.material.diffuseColor = this.frame.material.emissiveColor = Color3.FromHexString('#4fb6ea');
    this.frame.scaling.set(sw + 0.04, sh + 0.04, sd + 0.04);
    this.frame.position.set(o[0] + sw / 2, o[1] + sh / 2, o[2] + sd / 2);
    const key = o.join() + '|' + (performance.now() / 500 | 0); // zweimal je Sekunde neu prüfen (Welt ändert sich)
    if (key === this.key) return;
    this.key = key;
    const { c, pal } = this.plan,
      n = c.length / 4;
    const mats = new Float32Array(n * 16),
      cols = new Float32Array(n * 4);
    const rgb = pal.map((k) => Color3.FromHexString(BLOCK_BY_KEY[k].spot || BLOCK_BY_KEY[k].color));
    const m = Matrix.Compose(new Vector3(1, 1, 1), Quaternion.Identity(), Vector3.Zero());
    for (let i = 0; i < n; i++) {
      const x = o[0] + c[i * 4],
        y = o[1] + c[i * 4 + 1],
        z = o[2] + c[i * 4 + 2];
      m.setTranslationFromFloats(x + 0.5, y + 0.5, z + 0.5);
      m.copyToArray(mats, i * 16);
      const col = SOLID[w.getBlock(x, y, z)] ? { r: 0.95, g: 0.2, b: 0.15 } : rgb[c[i * 4 + 3]];
      cols.set([col.r, col.g, col.b, 1], i * 4);
    }
    this.ghost.thinInstanceSetBuffer('matrix', mats, 16, false);
    this.ghost.thinInstanceSetBuffer('color', cols, 4, false);
    this.ghost.setEnabled(true);
  }

  dispose() {
    this.ghost.dispose(false, true);
    this.frame.dispose(false, true);
  }
}

/** Fenster: gespeicherte Pläne wählen, umbenennen, löschen */
export function openPlans(game) {
  const list = game.gear.planner.plans;
  game.ui.openPanel({
    key: 'plans',
    title: () => 'Baupläne',
    render: () => {
      if (!list.length) return '<p class="muted">Noch keine Pläne. Markiere mit Linksklick zwei gegenüberliegende Ecken eines Gebäudes – Maschinen werden nicht mitkopiert.</p>';
      const have = (k) => (game.playerState.inventory[k] || 0) + (game.state.economy.storage[k] || 0);
      return `<div class="stack" style="gap:10px">${list
        .map((p, i) => {
          const cost = Object.entries(planCost(p)).sort((a, b) => b[1] - a[1]);
          return `<div class="card plan-card">
            <div class="row" style="gap:10px"><input type="text" maxlength="24" value="${escapeHtml(p.name)}" data-plan="${i}" class="grow">
              <span class="muted">${p.size.join(' × ')} · ${fmt(p.c.length / 4)} Blöcke</span>
              <button class="primary" data-act="use" data-arg="${i}">In die Hand</button><button data-act="del" data-arg="${i}">Löschen</button></div>
            <div class="chips" style="margin-top:8px">${cost.map(([k, n]) => `<span class="chip ${have(k) < n ? 'bad' : ''}">${resIcon(k) ? `<img src="${resIcon(k)}" alt="" style="width:18px;height:18px;vertical-align:middle"> ` : ''}${fmt(n)}× ${escapeHtml(resourceName(k))}</span>`).join('')}</div>
          </div>`;
        })
        .join('')}</div>`;
    },
    afterRender: (root) =>
      root.querySelectorAll('[data-plan]').forEach((el) => el.addEventListener('change', () => (list[+el.dataset.plan].name = el.value.trim().slice(0, 24) || `Plan ${+el.dataset.plan + 1}`))),
    actions: {
      use: (i) => {
        game.gear.planner.use(list[+i]);
        game.resume();
      },
      del: (i) => {
        list.splice(+i, 1);
        game.ui.refresh();
      },
    },
  });
}
