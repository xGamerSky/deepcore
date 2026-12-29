/** Kleine Entdeckungen auf der Seite des Spielers: Hinweise an Truhe, Händler und Schrein, Meldungen und das Leuchten des Schreins. */
import { MeshBuilder } from '../core/babylon.js';
import { BLESSINGS, SHRINE_REST, SPOT_BACK } from './Extras.js';
import { LAIRS } from './world/Lairs.js';

const REACH = 3.4,
  E = '<span class="key">E</span>';

export class SpotClient {
  constructor(town) {
    this.w = town;
    this.c = town.c;
    this.g = town.g;
    this.t = 0;
  }
  get done() {
    return this.g.state.meta.spots || {};
  }
  /** geräumt? */
  cleared(s) {
    const d = this.done[s.key];
    return !!d?.by && Date.now() - d.at < SPOT_BACK;
  }

  interaction(p) {
    const s = this.w.sites.spotAt(p.x, p.z);
    if (!s || Math.abs(p.y - s.y) > 6) return null;
    const at = s.ready().chest || s.stone || s.npcs?.[0],
      D = Math.hypot(at.x - p.x, at.z - p.z);
    if (D > REACH || (D > 0.8 && Math.cos(Math.atan2(at.x - p.x, at.z - p.z) - this.g.player.yaw) < 0.3)) return null;
    const act = () => this.g.net.sendToHost({ t: 'hSpot' }),
      d = this.done[s.key],
      pid = this.c.pid;
    if (s.kind === 'shrine') {
      const left = SHRINE_REST - (Date.now() - (d?.rest?.[pid] || 0));
      if (left > 0) return { kind: 'info', label: `${s.name} · schöpft neue Kraft (${Math.ceil(left / 60000)} min)` };
      return { kind: 'site', label: `${E}Segen empfangen: ${BLESSINGS[s.bless].text}`, act };
    }
    const mine = this.cleared(s) && d.by.includes(pid);
    if (s.kind !== 'wagon') {
      if (mine) return { kind: 'site', label: `${E}Beute des Lagers nehmen`, act };
      return { kind: 'info', label: this.cleared(s) ? 'Die Truhe ist leer' : 'Besiege zuerst alle Gegner im Lager' };
    }
    if (mine) return { kind: 'site', label: `${E}Mit dem Händler sprechen`, act };
    return { kind: 'info', label: this.cleared(s) ? '„Danke noch mal! Sobald das Rad hält, fahre ich weiter.“' : '„Hilfe! Halt mir diese Räuber vom Leib!“' };
  }

  handle(msg) {
    const ui = this.c.ui;
    if (msg.op === 'state') {
      if (!this.g.net.isHost) this.g.state.meta.spots = msg.l;
    } else if (msg.op === 'won') {
      if (msg.kind === 'camp') ui.banner('Lager geräumt', 'Die Truhe steht im großen Zelt', 'good');
      else if (LAIRS[msg.kind]) ui.banner(`${LAIRS[msg.kind].name} geräumt`, 'Hol dir die Beute aus der Truhe', 'good');
      else ui.banner('Händler gerettet', 'Er möchte sich bei dir bedanken', 'good');
      this.g.sound.play('fanfare');
    } else if (msg.op === 'loot') {
      this.w.ui.reward(msg.kind !== 'wagon' ? 'Beute des Lagers' : '„Ohne dich wäre ich verloren gewesen!“', msg);
      this.c.sfx('coin');
    } else if (msg.op === 'bless') {
      const q = BLESSINGS[msg.k];
      ui.banner(q.name, q.text, 'good');
      this.c.sfx('magic');
    }
  }

  /** der Kristall über einem Schrein dreht sich und glitzert, solange er einen Segen für mich hat */
  update(dt) {
    const c = this.stone;
    if (c) {
      c.t += dt;
      c.core.rotation.y = c.t * (c.on ? 0.8 : 0.15);
      c.rim.rotation.y = -c.core.rotation.y * 1.3;
      c.core.position.y = c.rim.position.y = c.at.y + 2.95 + Math.sin(c.t * 1.4) * (c.on ? 0.12 : 0.03);
    }
    if ((this.t -= dt) > 0) return;
    this.t = 0.25;
    const p = this.g.player.pos,
      s = this.w.sites.near('small', p.x, p.z);
    const see = s?.kind === 'shrine' && Math.hypot(s.x - p.x, s.z - p.z) < 90 ? s : null,
      on = !!see && Date.now() - (this.done[s.key]?.rest?.[this.c.pid] || 0) >= SHRINE_REST;
    if (this.stone && (this.stone.s !== see || this.stone.on !== on)) this.clear();
    if (see && !this.stone) this.stone = this.crystal(s, on);
    if (!on || Math.hypot(s.x - p.x, s.z - p.z) > 40) return;
    const a = Math.random() * 6.283;
    this.g.effects.burst(s.stone.x + Math.sin(a) * 0.7, s.stone.y + 1.6 + Math.random() * 1.4, s.stone.z + Math.cos(a) * 0.7, BLESSINGS[s.bless].color, 1, 0.4);
  }
  crystal(s, on) {
    const at = s.ready().stone,
      color = BLESSINGS[s.bless].color,
      mk = (size, alpha, glow) => {
        const m = MeshBuilder.CreatePolyhedron('shrine', { type: 1, size }, this.g.scene);
        m.position.set(at.x, at.y + 2.95, at.z);
        m.scaling.y = 1.55;
        m.material = this.w.mat(color, alpha, glow);
        m.isPickable = false;
        return m;
      };
    return { s, on, at, t: 0, core: mk(0.36, 1, on), rim: mk(0.52, on ? 0.3 : 0.12, on) };
  }
  clear() {
    this.stone?.core.dispose();
    this.stone?.rim.dispose();
    this.stone = null;
  }
  dispose() {
    this.clear();
  }
}
