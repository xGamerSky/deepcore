/**
 * Raumfahrt auf jedem Rechner: Sitzplatz in der Kapsel, Countdown-Anzeige, Aussteigen (Leertaste).
 * Die Entscheidungen (Start, Reise) trifft der Host (HostManager.onRocket).
 */
import { MACHINES } from './MachineRegistry.js';
import { seatOffset, rocketLift, countdownLeft } from './Rocket.js';

export class RocketClient {
  constructor(game) {
    this.game = game;
    this.el = null;
    this.lastBeep = null;
  }

  /** Rampe, auf der ich sitze (oder null) */
  mySeat() {
    const me = this.game.net.localId;
    for (const m of this.game.state.machines.values()) if (MACHINES[m.type]?.kind === 'rocket' && m.seats?.includes(me)) return m;
    return null;
  }

  update(dt, input) {
    const g = this.game;
    const m = this.mySeat();
    const p = g.player;
    if (m) {
      const size = MACHINES[m.type].size || 5;
      const i = Math.max(0, m.seats.indexOf(g.net.localId));
      const [ox, oy, oz] = seatOffset(i);
      p.seatPos = [m.x + size / 2 + ox, m.baseY + 1 + oy + rocketLift(m), m.z + size / 2 + oz];
      p.seatFocus = [m.x + size / 2, m.baseY + 1 + 3.5 + rocketLift(m), m.z + size / 2];
      // Aussteigen mit der Leertaste (nicht mehr nach dem Start)
      if (input?.wasPressed?.('Space') && !(countdownLeft(m) < 0)) g.net.sendToHost({ t: 'rseat', id: m.id, on: false });
    } else if (p.seatPos) {
      // ausgestiegen: neben die Rampe stellen
      const last = p.seatPos;
      p.seatPos = null;
      p.seatFocus = null;
      p.setPosition({ x: last[0] - 3.2, y: Math.max(last[1] - 6, p.pos.y), z: last[2], yaw: p.yaw, pitch: 0 });
    }
    g.mining?.vm?.setEnabled(!p.seatPos);
    this.overlay(m);
  }

  /** große Countdown-Zahl in der Bildmitte (für alle in der Nähe, nicht nur die Crew) */
  overlay(mine) {
    const g = this.game;
    let m = mine;
    if (!m) {
      const pos = g.player.pos;
      for (const o of g.state.machines.values()) if (o.launchAt && Math.hypot(o.x - pos.x, o.z - pos.z) < 60) m = o;
    }
    const left = countdownLeft(m);
    const show = left !== null && left > -2;
    if (!show) {
      if (this.el) this.el.style.display = 'none';
      this.lastBeep = null;
      return;
    }
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);font:900 72px system-ui,sans-serif;color:#ffd23f;text-shadow:0 4px 0 #000,0 0 24px #ff8a2a;pointer-events:none;z-index:30';
      document.body.appendChild(this.el);
    }
    this.el.style.display = '';
    const n = Math.ceil(left);
    this.el.textContent = left > 0 ? String(n) : '🚀 START!';
    if (this.lastBeep !== n && n >= 0) {
      this.lastBeep = n;
      g.sound?.playFx?.(n > 0 ? 'click' : 'coin', n > 0 ? 0.8 : 1);
    }
  }

  dispose() {
    this.el?.remove();
    this.el = null;
  }
}
