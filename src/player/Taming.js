/**
 * Tiere füttern, zähmen und führen (seit 0.11, in der Welt gespeichert seit 0.11.2).
 *
 * Füttern: Futter in die Hand, Rechtsklick. Schon nach der ersten Portion gehört das Tier zur Welt (state.tame):
 * Es verschwindet nicht mehr, folgt dem Futter und bleibt, wo man es hinführt – zum Beispiel hinter einem Zaun.
 * Nach einigen Portionen ist es zahm und hört auf seinen Besitzer:
 *   [P]        Begleiter macht Platz · ein Tier, das Platz macht, kommt mit
 *   [Shift+P]  frei herumlaufen oder wieder Platz machen
 * ps.tamed zählt die zahmen Tiere, die der Spieler bei sich hat (wählbar im Inventar).
 */
import { SPECIES, PET_SPECIES, bodyRadius } from '../world/Animals.js';
import { foodFor, feedsNeeded } from '../resources/Nature.js';
import { raycastVoxel } from '../world/VoxelRaycast.js';
import { keyFor, keyLabel } from '../core/KeyBindings.js';
import { resourceName } from '../world/BlockRegistry.js';

const RANGE = 5;

export class Taming {
  constructor(game) {
    this.game = game;
    /** Tier im Blick: { kind: 'wild'|'farm'|'mate', id, a, dist, h?, e? } */
    this.target = null;
    this.cd = 0;
    this.ref = 0;
    this.pending = new Map();
  }

  get active() {
    return this.game.playerState.activeItem === 'feed';
  }

  mine(e) {
    return e.pid === this.game.profile.profileId || this.game.net.isHost;
  }

  /** Hinweis mit Futter in der Hand */
  hint() {
    const t = this.target;
    if (!t || t.kind === 'mate' || t.e?.tame) return this.label() || '<span class="key">Rechtsklick</span>auf ein Tier: füttern';
    return `<span class="key">Rechtsklick</span>${SPECIES[t.id].name} füttern (${t.e?.fed || 0}/${feedsNeeded(bodyRadius(SPECIES[t.id]))})`;
  }

  /** Befehle für das Tier im Blick ('' = keine) */
  label() {
    const t = this.target;
    // Hinweise nennen immer die Standard-Taste, die eigene Belegung setzt die Anzeige ein (KeyBindings, ownKeys)
    if (t?.kind === 'mate') return '<span class="key">P</span>Platz';
    if (!t?.e?.tame) return '';
    if (!this.mine(t.e)) return '';
    return `<span class="key">P</span>Mitkommen · <span class="key">Shift+P</span>${t.e.sit ? 'Frei laufen' : 'Platz'}`;
  }

  update(input, locked) {
    this.target = null;
    // Abenteuer: Begleiter verdient man sich, Tiere füttern gibt es dort nicht
    if (!locked || this.game.adventure) return;
    const g = this.game,
      e = g.player.eye,
      f = g.player.forward;
    const t = g.animals?.aimAny(e, f, RANGE, this.active);
    if (t) {
      const wall = raycastVoxel(g.state.world, e.x, e.y, e.z, f.x, f.y, f.z, RANGE);
      if (!wall || wall.dist > t.dist) this.target = t;
    }
    if (this.active && input.mouse.rightPressed && this.cd < performance.now()) this.feed();
  }

  send(msg) {
    this.game.net.sendToHost({ t: 'animal', ...msg });
  }

  /** Tier in die Welt setzen; done läuft erst, wenn der Host zugestimmt hat (sonst geht nichts verloren) */
  put(id, a, extra, done) {
    const ref = ++this.ref;
    this.pending.set(ref, done);
    this.send({ op: 'new', ref, k: id, x: a.x, y: a.base ?? a.y, z: a.z, yaw: a.yaw, ...extra });
  }

  hearts(a, big = false) {
    const g = this.game;
    g.effects.burst(a.x, (a.y || 0) + 0.9, a.z, big ? '#ffd23f' : '#ff7a9a', big ? 24 : 8, big ? 1 : 0.5);
    g.sound.playFx('place', 0.6);
  }

  feed() {
    const g = this.game,
      t = this.target;
    this.cd = performance.now() + 450;
    if (!t || t.kind === 'mate' || t.e?.tame) return;
    const name = SPECIES[t.id].name;
    const food = foodFor(t.id, g.playerState.inventory);
    if (!food) return g.ui.toast(`${name}: Das mag dieses Tier nicht. Tierfutter aus dem Shop mögen alle.`, 'warn');
    const need = feedsNeeded(bodyRadius(SPECIES[t.id]));
    this.food = food;
    if (t.kind === 'farm') return this.send({ op: 'feed', id: t.e.id, need });
    const { h, a } = t;
    if (a.asked) return;
    a.asked = true;
    this.put(t.id, a, {}, () => {
      g.animals.takeAway(h, a);
      g.inventory.remove({ [food]: 1 });
      this.hearts(a);
      g.ui.toast(`${name} frisst: ${resourceName(food)} (1/${need})`, 'info', 1800);
      if (!g.playerState.fedHint) {
        g.playerState.fedHint = 1;
        g.ui.toast('Mit Futter in der Hand folgt es dir. Hinter einem Zaun bleibt es, wo es ist.', 'info', 7000);
      }
    });
  }

  /** Antworten des Hosts */
  onReply(msg) {
    const g = this.game,
      ps = g.playerState;
    if (msg.op === 'new') {
      this.pending.get(msg.ref)?.(msg.id);
      this.pending.delete(msg.ref);
    } else if (msg.op === 'fed') {
      const name = SPECIES[msg.k]?.name || '';
      if (ps.inventory[this.food] > 0) g.inventory.remove({ [this.food]: 1 });
      const a = g.animals.farm.recs.get(msg.id)?.a;
      if (a) this.hearts(a, !!msg.tame);
      if (!msg.tame) return g.ui.toast(`${name} frisst: ${resourceName(this.food)} (${msg.fed}/${feedsNeeded(bodyRadius(SPECIES[msg.k]))})`, 'info', 1800);
      g.sound.play('coin', 0.6);
      g.ui.toast(`${name} ist jetzt zahm! Schau es an: [${this.key()}] nimmt es mit, [Shift+${this.key()}] lässt es Platz machen.`, 'good', 7000);
    } else if (msg.op === 'took') {
      if (msg.pet) this.setLook({ pt: Math.max(0, PET_SPECIES.indexOf(msg.k)) });
      else {
        (ps.tamed ||= {})[msg.k] = (ps.tamed[msg.k] || 0) + 1;
        this.choose(msg.k);
      }
      g.sound.play('ui');
    }
    g.snapshots.savePlayer();
  }

  /** Beschriftung der eingestellten Taste (Standard P) */
  key() {
    return keyLabel(keyFor(this.game.profile.settings?.keys, 'pet'));
  }

  /** [P] bzw. [Shift+P] auf das Tier im Blick */
  command(shift = false) {
    const g = this.game,
      t = this.target;
    if (!t || this.cd > performance.now()) return;
    if (t.kind === 'mate') {
      this.cd = performance.now() + 600;
      const look = g.profile.look || {},
        tamed = !!look.tp;
      this.put(t.id, t.a, { tame: 1, sit: 1, pet: tamed ? 0 : 1 }, () => {
        const own = g.playerState.tamed;
        if (tamed && own?.[t.id] && --own[t.id] <= 0) delete own[t.id];
        this.choose(null);
        g.sound.play('ui');
      });
    } else if (t.e?.tame) {
      this.cd = performance.now() + 600;
      if (!this.mine(t.e)) return g.ui.toast(`Dieses Tier gehört ${t.e.by}.`, 'warn');
      if (shift) this.send({ op: 'sit', id: t.e.id, on: t.e.sit ? 0 : 1, x: t.a.x, y: t.a.base ?? t.a.y, z: t.a.z, yaw: t.a.yaw });
      else this.send({ op: 'take', id: t.e.id });
    }
  }

  /** Begleiter wählen (Art oder null) – gilt wie Kleidung für den Spieler, Mitspieler sehen ihn */
  choose(id) {
    this.setLook(id && SPECIES[id] ? { tp: id } : { pt: 0 });
  }

  setLook(patch) {
    const g = this.game,
      look = { ...(g.profile.look || {}) };
    if (!patch.tp) delete look.tp;
    Object.assign(look, patch);
    g.profile.look = look;
    g.net.sendToHost({ t: 'plook', look });
    g.saveManager.saveProfile(g.profile);
  }
}
