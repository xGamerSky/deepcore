/**
 * Tiere füttern und zähmen (seit 0.11): Futter in die Hand, Rechtsklick auf ein Tier. Nach einigen Portionen
 * wird es zahm und begleitet dich. Zahme Arten bleiben im Spielstand (ps.tamed) und sind im Inventar wählbar.
 * Tiere gibt es nur auf dem eigenen Rechner; Mitspieler sehen den Begleiter über das Aussehen (look.tp).
 */
import { SPECIES, bodyRadius } from '../world/Animals.js';
import { foodFor, feedsNeeded } from '../resources/Nature.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { resourceName } from '../world/BlockRegistry.js';

const RANGE = 5;

export class Taming {
  constructor(game) {
    this.game = game;
    this.target = null;
  }

  get active() {
    return this.game.playerState.activeItem === 'feed';
  }

  hint() {
    const t = this.target;
    if (!t) return '<span class="key">Rechtsklick</span>auf ein Tier: füttern';
    const need = feedsNeeded(bodyRadius(t.h.sp));
    return `<span class="key">Rechtsklick</span>${t.h.sp.name} füttern (${t.a.fed || 0}/${need})`;
  }

  update(input, locked) {
    this.target = null;
    if (!this.active) return;
    const g = this.game,
      e = g.player.eye,
      f = g.player.forward;
    const t = g.animals?.aim(e, f, RANGE);
    if (t) {
      const wall = raycastVoxel(g.state.world, e.x, e.y, e.z, f.x, f.y, f.z, RANGE);
      if (!wall || wall.dist > t.dist) this.target = t;
    }
    if (locked && input.mouse.rightPressed && (this.cd || 0) < performance.now()) this.feed();
  }

  feed() {
    const g = this.game,
      t = this.target;
    this.cd = performance.now() + 450;
    if (!t) return;
    const ps = g.playerState,
      { a, h } = t,
      name = h.sp.name;
    const food = foodFor(h.id, ps.inventory);
    if (!food) return g.ui.toast(`${name}: Das mag dieses Tier nicht. Tierfutter aus dem Shop mögen alle.`, 'warn');
    g.inventory.remove({ [food]: 1 });
    a.fed = (a.fed || 0) + 1;
    a.state = 'idle';
    a.timer = 4;
    g.sound.playFx('place', 0.6);
    g.effects.burst(a.x, (a.y || 0) + 0.9, a.z, '#ff7a9a', 8, 0.5);
    const need = feedsNeeded(bodyRadius(h.sp));
    if (a.fed < need) return g.ui.toast(`${name} frisst: ${resourceName(food)} (${a.fed}/${need})`, 'info', 1800);
    g.animals.takeAway(h, a);
    (ps.tamed ||= {})[h.id] = (ps.tamed[h.id] || 0) + 1;
    g.effects.burst(a.x, (a.y || 0) + 1.1, a.z, '#ffd23f', 24, 1);
    g.sound.play('coin', 0.6);
    this.choose(h.id);
    g.ui.toast(`${name} ist jetzt zahm und begleitet dich! Begleiter wechselst du im Inventar.`, 'good', 6000);
    g.snapshots.savePlayer();
  }

  /** Begleiter wählen (Art oder null) – gilt wie Kleidung für den Spieler, Mitspieler sehen ihn */
  choose(id) {
    const g = this.game,
      look = { ...(g.profile.look || {}) };
    if (id && SPECIES[id]) look.tp = id;
    else {
      delete look.tp;
      look.pt = 0;
    }
    g.profile.look = look;
    g.net.sendToHost({ t: 'plook', look });
    g.saveManager.saveProfile(g.profile);
  }
}
