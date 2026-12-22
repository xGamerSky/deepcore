/**
 * Raumfahrt auf jedem Rechner: Sitzplatz in der Kabine (Ich-Sicht nach draußen), Countdown-Anzeige,
 * Aussteigen (Leertaste), Flug durchs All und Landung aus der Kabine (RocketFlight).
 * Die Entscheidungen (Start, Reise) trifft der Host (HostManager.onRocket).
 */
import { MACHINES } from './MachineRegistry.js';
import { seatOffset, seatYaw, rocketLift, countdownLeft, ASCENT, SPACE_AT, rocketBase } from './Rocket.js';
import { RocketFlight } from './RocketFlight.js';

/** Augenhöhe im Sitz über dem Kabinenboden */
const EYE = 1.15;

export class RocketClient {
  constructor(game) {
    this.game = game;
    this.el = null;
    this.lastBeep = null;
    this.flight = new RocketFlight(game);
    this.seat = null; // { id, view, i, data, mode }
  }

  /** Rampe, auf der ich sitze (oder null) */
  mySeat() {
    const me = this.game.net.localId;
    for (const m of this.game.state.machines.values()) if (MACHINES[m.type]?.kind === 'rocket' && m.seats?.includes(me)) return m;
    return null;
  }

  /** gerade gelandete Rakete, in der ich als Crew mitgeflogen bin (Landung aus der Kabine) */
  myLanding() {
    const g = this.game;
    const arr = g.state.meta?.arrival;
    const me = g.profile?.profileId;
    if (!arr || !me || !(arr.profiles || []).includes(me)) return null;
    const v = g.machines?.views.get(arr.id);
    return v?.landing ? { v, i: arr.profiles.indexOf(me) } : null;
  }

  update(dt, input) {
    const g = this.game;
    const p = g.player;
    const m = this.mySeat();
    const land = m ? null : this.myLanding();
    if (m || land) {
      const v = m ? g.machines?.views.get(m.id) : land.v;
      const data = m || land.v.data;
      const i = m ? Math.max(0, m.seats.indexOf(g.net.localId)) : land.i;
      if (!this.seat || this.seat.id !== data.id) {
        this.leave();
        p.yaw = seatYaw(i);
        p.pitch = 0;
      }
      this.seat = { id: data.id, view: v, i, data, mode: m ? 'up' : 'down' };
      v?.setInside?.(true);
      this.place();
      // Aussteigen mit der Leertaste (nicht mehr nach dem Start)
      if (m && input?.wasPressed?.('Space') && !(countdownLeft(m) < 0)) g.net.sendToHost({ t: 'rseat', id: m.id, on: false });
    } else if (this.seat) {
      // ausgestiegen oder gelandet: links neben die Rampe stellen
      const d = this.seat.data,
        size = MACHINES[d.type]?.size || 5;
      this.leave();
      p.setPosition({ x: d.x - 1.2, y: (d.baseY ?? 0) + 1.05, z: d.z + size / 2, yaw: p.yaw, pitch: 0 });
    }
    g.mining?.vm?.setEnabled(!p.seatPos);
    this.overlay(m);
  }

  /** Sitzplatz und Kamera aus der aktuellen Höhe der Rakete (nach dem Bewegen der Maschinen erneut aufgerufen) */
  place() {
    const s = this.seat;
    if (!s) return;
    const g = this.game,
      p = g.player,
      d = s.data,
      def = MACHINES[d.type],
      size = def?.size || 5;
    const [ox, oy, oz] = seatOffset(s.i, def?.pad);
    // Höhe der Rakete: beim Start aus der Startzeit, bei der Landung aus der Ansicht
    let lift = 0;
    if (s.mode === 'up') lift = rocketLift(d);
    else if (s.view?.rocket) lift = s.view.rocket.position.y - rocketBase(def?.pad);
    const fx = d.x + size / 2 + ox,
      fy = d.baseY + 1 + oy + lift,
      fz = d.z + size / 2 + oz;
    p.seatPos = [fx, fy, fz];
    // leichtes Rütteln kurz vor und nach dem Abheben
    const left = s.mode === 'up' ? countdownLeft(d) : null;
    const t = left === null ? (s.mode === 'down' ? s.view?.landing?.t ?? 9 : null) : -left;
    const shake = t !== null && ((s.mode === 'up' && t > -2.5 && t < SPACE_AT) || (s.mode === 'down' && t > 1.2 && t < 5)) ? 0.035 : 0;
    // Augen etwas zur Kabinenmitte versetzt (an die Lehne gelehnt), damit Fenster und Armaturen ins Bild passen
    const ex = fx - ox * 0.3,
      ez = fz - oz * 0.3;
    p.seatEye = [ex + (Math.random() - 0.5) * shake, fy + EYE + (Math.random() - 0.5) * shake, ez + (Math.random() - 0.5) * shake];
    const cam = p.camera;
    cam.position.set(...p.seatEye);
    cam.rotation.set(p.pitch, p.yaw, 0);
    // Flug durchs All (nur für die Crew)
    if (s.mode === 'up' && t !== null && t > 0) this.flight.update('up', t, { from: g.state.meta.planet || 'terra', to: d.dest || 'terra', total: ASCENT, spaceAt: SPACE_AT, look: seatYaw(s.i), eye: p.seatEye });
    else if (s.mode === 'down' && t !== null) this.flight.update('down', t, { from: null, to: g.state.meta.planet || 'terra', look: seatYaw(s.i), eye: p.seatEye });
    else this.flight.stop();
  }

  leave() {
    const p = this.game.player;
    this.seat?.view?.setInside?.(false);
    this.seat = null;
    p.seatPos = null;
    p.seatEye = null;
    this.flight.stop();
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
      this.el.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);font:900 72px system-ui,sans-serif;color:#7fdcff;text-shadow:0 4px 0 #000,0 0 24px #2aa8ff;pointer-events:none;z-index:30';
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
    this.leave();
    this.flight.dispose();
    this.el?.remove();
    this.el = null;
  }
}
