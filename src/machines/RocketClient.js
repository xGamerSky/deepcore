/**
 * Raumfahrt auf jedem Rechner: Aufenthalt in der begehbaren Kabine (Ich-Sicht, Bewegung in Cabin.js),
 * Countdown-Anzeige, Aussteigen an der Luke, Flug durchs All und Landung aus der Kabine (RocketFlight).
 * Die Entscheidungen (Start, Reise) trifft der Host (HostManager.onRocket).
 */
import { MACHINES } from './MachineRegistry.js';
import { CABIN_FLOOR, CABIN_R, CABIN_SCALE, SEATS, countdownLeft, ASCENT, SPACE_AT, TRAVEL_AT, HOLD_AT, LAND_FROM, rocketBase, rocketReady } from './Rocket.js';
import { enterCabin, moveInCabin, sitDown, standUp, seatSpot, seatYaw } from './Cabin.js';
import { RocketFlight } from './RocketFlight.js';
import { CabinModel } from './CabinModel.js';
import { cabinState } from './CabinState.js';
import { openMachine } from '../ui/MachineUI.js';
import { planetByKey } from '../progression/PlanetManager.js';

const EYE = 1.62;
const EYE_SIT = 1.45;
/** in dieser Richtung taucht der Zielplanet auf (Seitenfenster +x), für die ganze Crew gleich */
const PLANET_YAW = Math.PI / 2;
/** so lange wartet die Kabine auf die Antwort des Hosts (nach der Landung bzw. am Ende des Steigflugs) */
const HOLD_LANDED = 25;
/** gleich nach der Ankunft ist die Leitung oft noch mit dem Weltstand belegt: so oft fragt die Kabine nach dem Platz */
const ASK_AGAIN = 2;
const HOLD_GONE = 30;
/** länger wartet niemand im All auf die Landschaft: dann entsteht der Rest eben während der Landung */
const HOLD_BUILD = 25;

/** Platz in der Kabine über die Reise hinweg, falls das Spiel auf dem neuen Planeten doch neu starten muss */
let carry = null;

export class RocketClient {
  constructor(game) {
    this.game = game;
    this.el = null;
    this.lastBeep = null;
    this.flight = new RocketFlight(game);
    this.model = null; // Innenraum (erst beim ersten Einsteigen gebaut)
    this.shakeT = 0;
    /** an Bord: { id, view, data, mode, t, hold }; mode: up (Rampe/Start), gone (Flug vorbei, Reise läuft), down (Landung), landed */
    this.seat = null;
    this.cab = null; // Platz in der Kabine, siehe Cabin.js
    /** Rampen, unter denen die Mitspieler meine Kabine kennen: die vom Start und die am Ziel (sie ziehen nicht im selben Moment um) */
    this.ramps = new Set();
    game.machines.mayLand = (arr) => this.mayLand(arr);
    game.machines.isCrew = (arr) => (arr.profiles || []).includes(game.profile?.profileId);
  }

  /** Beginnt die Landung? Wer mitfliegt, wartet auf seine Landschaft, alle anderen sehen sie zur geplanten Zeit */
  mayLand(arr) {
    const s = this.seat;
    if (s?.arrived && s.id === arr.id) return s.ready && s.t >= ASCENT;
    return Date.now() >= (arr.due || 0);
  }

  /** Fliegt meine Kabine gerade? */
  get flying() {
    const s = this.seat;
    return !!s && (s.mode === 'gone' || s.mode === 'down' || (s.mode === 'up' && s.t > 0));
  }

  /** Ist das die Kabine, in der ich selbst bin? */
  shares(id) {
    return !!this.seat && (this.seat.id === id || this.ramps.has(id));
  }

  /** Mitten im Flug: Das Spiel zeigt jetzt den Zielplaneten. Die Kabine gehört ab hier zum Landeplatz und bleibt darüber im All */
  arrive(id) {
    const s = this.seat,
      d = this.game.state.machines.get(id);
    if (!s || !d) return false;
    this.ramps.add(s.id).add(id);
    s.t ??= TRAVEL_AT;
    Object.assign(s, { id, data: d, view: null, mode: 'gone', hold: 0, arrived: true, ready: false });
    const half = (MACHINES[d.type]?.size || 5) / 2;
    this.floor = [d.x + half, d.baseY + 1 + CABIN_FLOOR + rocketBase(MACHINES[d.type]?.pad) + LAND_FROM, d.z + half];
    this.place();
    this.game.player.pos.set(...this.game.player.seatPos);
    return true;
  }

  /** Rampe, in deren Rakete ich bin (oder null) */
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
    if (m || land) this.board(m || land.v.data, m ? 'up' : 'down', m ? g.machines?.views.get(m.id) : land.v, m ? m.seats.indexOf(g.net.localId) : land.i);
    else if (this.seat) this.wait(dt);
    if (this.seat) {
      moveInCabin(this.cab, input, p.yaw, dt);
      this.place(dt);
      this.drawCabin(dt);
    } else {
      this.clearPads();
      this.warmUp(dt);
    }
    g.mining?.vm?.setEnabled(!p.seatPos);
    this.overlay(m);
  }

  /** an Bord sein (jedes Bild); beim ersten Mal hinter die Luke stellen bzw. an den Platz vom Abflug */
  board(data, mode, view, i) {
    const p = this.game.player;
    if (this.seat?.id !== data.id) {
      this.leave();
      const c = mode === 'down' && carry && Date.now() - carry.at < 300000 ? carry : null;
      this.cab = c ? { ...c.cab, vx: 0, vy: 0, vz: 0 } : enterCabin(Math.max(0, i));
      p.yaw = c ? c.yaw : Math.PI;
      p.pitch = c ? c.pitch : 0;
      carry = null;
      if (this.game.build?.active) this.game.build.stop();
    }
    const left = mode === 'up' ? countdownLeft(data) : null;
    // t: Sekunden seit dem Abheben (negativ im Countdown), null ohne Start
    this.seat = { id: data.id, view, data, mode, t: left === null ? null : -left, hold: 0, from: mode === 'up' ? this.seat?.from : null };
    view?.setInside?.(true);
  }

  /** Der Host führt mich nicht (mehr) an Bord: Flug vorbei, gelandet oder ausgestiegen */
  wait(dt) {
    const s = this.seat,
      g = this.game;
    if (s.mode === 'up' && s.t > 0) {
      // Die Rampe ist leer: Der Host zieht uns gerade auf den Zielplaneten um
      s.mode = 'gone';
    } else if (s.mode === 'down') {
      // Gelandet: an Bord bleiben, bis man selbst durch die Luke geht
      s.mode = 'landed';
      s.ask = 0;
      const p = planetByKey(g.state.meta.planet);
      if (this.ramps.size) g.ui?.toast(`${p.icon} Willkommen auf ${p.name}!`, 'good', 6000);
    }
    if (s.mode === 'landed' && (s.ask -= dt) <= 0) {
      s.ask = ASK_AGAIN;
      g.net.sendToHost({ t: 'rseat', id: s.id, on: true });
    }
    s.hold += dt;
    if (s.mode === 'gone') {
      // Steht die Landschaft am Ziel? Bis dahin geht der Reiseflug einfach weiter
      s.ready ||= !!s.arrived && ((g.chunks.settled && !g.machines.filling) || s.hold > HOLD_BUILD);
      s.t = s.ready ? s.t + dt : Math.min(s.t + dt, Math.max(s.t, HOLD_AT));
    }
    if (s.mode === 'gone' ? (s.ready ? s.t < ASCENT + 4 : s.hold < HOLD_GONE) : s.mode === 'landed' && s.hold < HOLD_LANDED && rocketReady(g.state.machines.get(s.id))) return;
    const spot = this.exitSpot();
    this.leave();
    g.player.setPosition(spot);
  }

  /** freier Platz neben der Rampe: vor der Luke, sonst an einer anderen Seite */
  exitSpot(d = this.seat?.data) {
    if (!d) return null;
    const g = this.game,
      size = MACHINES[d.type]?.size || 5,
      y = (d.baseY ?? 0) + 1;
    const mid = size / 2,
      out = 1.2;
    const spots = [[mid, size + out, 0], [-out, mid, -Math.PI / 2], [size + out, mid, Math.PI / 2], [mid, -out, Math.PI]];
    const free = ([x, z]) => {
      const at = (h) => g.env.isSolid(Math.floor(d.x + x), Math.floor(y + h), Math.floor(d.z + z)) || g.state.world.isSolid(Math.floor(d.x + x), Math.floor(y + h), Math.floor(d.z + z));
      return !at(0) && !at(1) && (at(-1) || at(-2));
    };
    const [x, z, yaw] = spots.find(free) || spots[1];
    return { x: d.x + x, y: y + 0.05, z: d.z + z, yaw, pitch: 0 };
  }

  /** Rakete frisch gebaut oder gelandet, wo ich gerade stehe: neben die Rampe stellen */
  clearPads() {
    const g = this.game,
      p = g.player.pos;
    for (const v of g.machines?.views.values() || []) {
      if (!v.solidGrew) continue;
      v.solidGrew = false;
      const { min, max } = v.collider,
        r = 0.3;
      if (p.x > min[0] - r && p.x < max[0] + r && p.z > min[2] - r && p.z < max[2] + r && p.y + 1.8 > min[1] && p.y < max[1] - 0.05) g.player.setPosition(this.exitSpot(v.data));
    }
  }

  /** Mitte des Kabinenbodens der Rakete auf Rampe id (Welt) – aus der Ansicht, damit alles darin genau mitfährt */
  cabinFloor(id) {
    if (this.floor && this.seat?.mode === 'gone' && this.shares(id)) return this.floor;
    const v = this.game.machines?.views.get(id);
    if (!v?.rocket || v.away || !(v.data.stage >= 3)) return null;
    const d = v.data,
      half = (MACHINES[d.type]?.size || 5) / 2;
    return [d.x + half, d.baseY + 1 + CABIN_FLOOR + v.rocket.position.y, d.z + half];
  }

  /** mein Platz in der Kabine für die Mitspieler: [Rampe, x, y, z, Sitz + 1] */
  cabinPos() {
    const c = this.cab;
    return this.seat && c ? [this.seat.id, +c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2), c.sit + 1] : undefined;
  }

  /** Spieler und Kamera an die aktuelle Höhe der Rakete setzen (nach dem Bewegen der Maschinen erneut aufgerufen) */
  place(dt = 0) {
    const s = this.seat,
      c = this.cab;
    if (!s) return;
    const g = this.game,
      p = g.player,
      d = s.data;
    // am Ende des Steigflugs ist die Rakete auf der Rampe schon weg: an der letzten Stelle bleiben
    const floor = (s.mode !== 'gone' && this.cabinFloor(s.id)) || this.floor || [d.x + 2.5, d.baseY + 1 + CABIN_FLOOR + rocketBase(MACHINES[d.type]?.pad), d.z + 2.5];
    this.floor = floor;
    p.seatPos = [floor[0] + c.x * CABIN_SCALE, floor[1] + c.y * CABIN_SCALE, floor[2] + c.z * CABIN_SCALE];
    p.seatVel = [c.vx, c.vy, c.vz];
    p.seatAir = c.y > 0;
    // Rütteln folgt dem Schub: Zündung, Wolken, Eintritt in die Lufthülle, Landung
    const t = this.flightTime();
    this.shakeT += dt;
    const shake = this.flight.now.rumble * (c.sit >= 0 ? 0.6 : 1),
      wave = (a, b, i) => (Math.sin(this.shakeT * a + i) + Math.sin(this.shakeT * b + i * 2.3) * 0.7) * shake;
    p.seatEye = [p.seatPos[0] + wave(61, 97, 0) * 0.006, p.seatPos[1] + (c.sit >= 0 ? EYE_SIT : EYE) * CABIN_SCALE + wave(73, 113, 1) * 0.009, p.seatPos[2] + wave(67, 89, 2) * 0.006];
    const cam = p.camera;
    cam.position.set(...p.seatEye);
    // keine seitliche Neigung: die Kamera würde sie über die Bilder hinweg aufsummieren
    cam.rotation.set(p.pitch + wave(41, 57, 3) * 0.0016, p.yaw + wave(37, 53, 4) * 0.0012, 0);
    this.model?.root.position.set(...floor);
    // Flug durchs All (nur für die Crew)
    const eye = [floor[0], floor[1] + EYE * CABIN_SCALE, floor[2]],
      here = g.state.meta.planet || 'terra';
    if ((s.mode === 'up' || s.mode === 'gone') && t !== null) {
      s.dest ??= d.dest || this.dest || 'terra';
      this.dest = s.dest;
      s.from ??= here;
      if (t > ASCENT - 2) carry = { cab: { ...c }, yaw: p.yaw, pitch: p.pitch, at: Date.now() };
      this.flight.update('up', t, dt, { from: s.from, to: s.dest, total: ASCENT, spaceAt: SPACE_AT, look: PLANET_YAW, eye });
    } else if (s.mode === 'down' && t !== null) this.flight.update('down', t, dt, { from: null, to: here, look: PLANET_YAW, eye });
    else this.flight.stop();
  }

  /** Sekunden seit dem Abheben (negativ im Countdown) bzw. seit Beginn der Landung, null am Boden */
  flightTime() {
    const s = this.seat;
    return s.mode === 'down' ? s.view?.landing?.t ?? null : s.mode === 'landed' ? null : s.t;
  }

  /** In der Nähe einer startklaren Rakete den Innenraum schon bauen, damit er beim Einsteigen sofort da ist */
  warmUp(dt) {
    if (this.model || (this.warmT = (this.warmT || 0) - dt) > 0) return;
    this.warmT = 1;
    const p = this.game.player.pos;
    for (const m of this.game.state.machines.values()) {
      if (MACHINES[m.type]?.kind !== 'rocket' || !rocketReady(m) || Math.hypot(m.x + 2.5 - p.x, m.z + 2.5 - p.z) > 25) continue;
      this.model = new CabinModel(this.game.scene);
      return this.model.warmUp();
    }
  }

  /** Innenraum: Licht von draußen, Lampen, Anzeigen und das Dröhnen des Triebwerks */
  drawCabin(dt) {
    const g = this.game,
      s = this.seat;
    if (!s || !this.floor) return;
    this.model ??= new CabinModel(g.scene);
    this.model.setEnabled(true);
    this.model.update(dt, this.flight.light(), cabinState(s.mode, this.flightTime(), s.data, { here: s.from || g.state.meta.planet || 'terra', dest: s.dest || s.data.dest, total: ASCENT, spaceAt: SPACE_AT }));
    g.sound?.setRocket?.(this.flight.now.rumble, this.flight.now.fire);
  }

  /** Kann man in die Rakete auf dieser Rampe gerade einsteigen? */
  canBoard(m) {
    const d = m && this.game.state.machines.get(m.id);
    if (!d || MACHINES[d.type]?.kind !== 'rocket' || !rocketReady(d)) return false;
    const left = countdownLeft(d);
    return (d.seats || []).length < SEATS && !(left !== null && left <= 0) && !this.game.machines?.views.get(d.id)?.landing;
  }

  enter(id) {
    this.game.net.sendToHost({ t: 'rseat', id, on: true });
  }

  /** [E] in der Kabine: Steuerpult, Luke oder Sitz, je nachdem, wohin man schaut */
  interaction() {
    const s = this.seat,
      c = this.cab,
      key = '<span class="key">E</span>';
    if (!s || (s.mode !== 'up' && s.mode !== 'down')) return null;
    if (c.sit >= 0) return { kind: 'cabin', act: 'stand', label: key + 'Aufstehen' };
    const yaw = this.game.player.yaw,
      fx = Math.sin(yaw),
      fz = Math.cos(yaw);
    const flying = s.mode === 'down' || s.t > 0;
    const list = [
      { x: 0, z: -CABIN_R, kind: flying ? 'info' : 'cabin', act: 'console', label: flying ? 'Autopilot fliegt' : key + 'Steuerpult: Ziel, Tank und Start' },
      { x: 0, z: CABIN_R, kind: flying ? 'info' : 'cabin', act: 'exit', label: flying ? 'Luke während des Flugs verriegelt' : key + 'Aussteigen' },
    ];
    const taken = new Set();
    for (const a of this.game.remotePlayers.avatars.values()) if (a.target.cabin?.[0] === s.id && a.target.cabin[4]) taken.add(a.target.cabin[4] - 1);
    for (let i = 0; i < SEATS; i++) {
      const [x, z] = seatSpot(i);
      if (!taken.has(i)) list.push({ x, z, kind: 'cabin', act: 'sit' + i, label: key + 'Hinsetzen' });
    }
    let best = null,
      score = 0.75;
    for (const o of list) {
      const dx = o.x - c.x,
        dz = o.z - c.z,
        dist = Math.hypot(dx, dz) || 1e-3;
      const dot = (dx * fx + dz * fz) / dist;
      if (dist < 2.1 && dot > score) {
        best = o;
        score = dot;
      }
    }
    return best;
  }

  interact(act) {
    const g = this.game;
    if (act === 'stand') standUp(this.cab);
    else if (act === 'console') openMachine(g, this.seat.id);
    else if (act === 'exit') g.net.sendToHost({ t: 'rseat', id: this.seat.id, on: false });
    else if (act.startsWith('sit')) {
      const i = +act.slice(3);
      sitDown(this.cab, i);
      g.player.yaw = seatYaw(i);
      g.player.pitch = 0;
    }
  }

  leave() {
    const p = this.game.player;
    this.seat?.view?.setInside?.(false);
    this.seat = null;
    this.cab = null;
    this.floor = null;
    this.dest = null;
    this.ramps.clear();
    p.seatPos = null;
    p.seatEye = null;
    this.flight.stop();
    this.model?.setEnabled(false);
    this.game.sound?.setRocket?.(0, 0);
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
    this.model?.dispose();
    this.model = null;
    this.el?.remove();
    this.el = null;
  }
}
