/**
 * Lokaler Spieler: First-Person-Kamera, Bewegung, Schwerkraft und Kollision.
 *
 * Kollision: Spieler-AABB gegen Voxel (achsenweise aufgelöst) + zusätzliche
 * Box-Kollider (Stationen, Maschinen). Automatisches Hochsteigen um 1 Block,
 * damit man in selbst gegrabenen Treppen nicht ständig springen muss.
 */
import { Vector3 } from '../core/babylon.js';
import { GameConfig } from '../core/GameConfig.js';
import { clamp } from '../core/util.js';
import { FLUID, FLUID_LEVEL, SOLID, BELT_DIR, BELT_SPEED, SHAPE, SHAPE_HIT } from '../world/BlockRegistry.js';

const EPS = 0.001;
/** Richtungen, in die sich ein eingeklemmter Spieler zuerst befreit */
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Player {
  constructor(camera, world, getColliders, extraSolid = null) {
    this.camera = camera;
    this.world = world;
    this.getColliders = getColliders;
    /** Zusätzliche Block-Kollision (Gebäude, Bäume) */
    this.extraSolid = extraSolid;
    const sp = GameConfig.world.spawn;
    this.pos = new Vector3(sp.x, sp.y, sp.z);
    this.vel = new Vector3(0, 0, 0);
    this.yaw = sp.yaw;
    this.pitch = 0;
    this.onGround = false;
    this.eyeOffset = 0; // für weiches Hochsteigen
    this.bob = 0;
    this.cfg = GameConfig.player;
    this.sensitivity = 1;
    this.invertY = false;
    this.autoStep = true; // Einstellung: am Boden automatisch 1 Block hochsteigen
    this.climbLock = 0; // kurz nach dem Hochziehen im Sprung: kein neuer Sprung, kein Hochsteigen
    this.flyHack = false;
    /** (x,y,z) -> Leiter-Objekt {nx,nz} oder null (wird von Gear gesetzt) */
    this.ladderAt = null;
    this.onLadder = false;
    /** Sprung: kurz gepufferter Tastendruck + kleine Gnadenzeit nach dem Verlassen einer Kante */
    this.jumpBuffer = 0;
    this.coyote = 0;
    /** Enterhaken: { target: Vector3, speed, t, lastPos } */
    this.grapple = null;
    /** Flüssigkeit am Körper / an den Augen: 0 keine, 1 Wasser, 2 Lava */
    this.inFluid = 0;
    this.eyeFluid = 0;
    this.onFluidEnter = null;
  }

  /** Enterhaken: zum Ziel ziehen lassen */
  startGrapple(target, speed) {
    this.grapple = { target, speed, t: 0, stuckT: 0, last: this.pos.clone() };
    this.onGround = false;
  }

  /**
   * Leiter in Reichweite der Spieler-Box (Füße bis Hüfte)?
   * Liefert { l, top } – top = Höhe (Fußposition), an der die Leitersäule oben endet.
   */
  findLadder() {
    const at = this.ladderAt;
    if (!at) return null;
    const r = this.cfg.radius + 0.05;
    const y0 = Math.floor(this.pos.y - 0.05),
      y1 = Math.floor(this.pos.y + 0.95);
    for (let y = y1; y >= y0; y--)
      for (const [dx, dz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
        const cx = Math.floor(this.pos.x + dx),
          cz = Math.floor(this.pos.z + dz);
        const l = at(cx, y, cz);
        if (!l) continue;
        let top = y;
        while (top < y + 256 && at(cx, top + 1, cz)) top++;
        return { l, top: top + 1 };
      }
    return null;
  }

  setPosition(p) {
    // Schutz vor kaputten Spielständen / ungültigen Koordinaten
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return;
    this.pos.set(p.x, p.y, p.z);
    if (typeof p.yaw === 'number') this.yaw = p.yaw;
    if (typeof p.pitch === 'number') this.pitch = p.pitch;
    this.vel.setAll(0);
    // Teleport (z. B. Rückkehr zum Startpunkt) bricht einen laufenden Enterhaken-Zug ab
    this.grapple = null;
    // auch vom Reittier: Sonst säße man im nächsten Bild wieder darauf
    this.mount = null;
  }

  get eye() {
    return new Vector3(this.pos.x, this.pos.y + this.cfg.eye, this.pos.z);
  }

  /** Blickrichtung (Einheitsvektor) */
  get forward() {
    const cp = Math.cos(this.pitch);
    return new Vector3(Math.sin(this.yaw) * cp, -Math.sin(this.pitch), Math.cos(this.yaw) * cp);
  }

  /** Tiefe in Metern unter der Grundoberfläche */
  get depth() {
    return Math.max(0, -Math.floor(this.pos.y + 0.01));
  }

  /**
   * Meter unter der Oberfläche an dieser Stelle (für Licht, Musik, Wetter, Geräusche).
   * Im Canyon oder auf einem Berg ist man an der Oberfläche, auch wenn "depth" etwas anderes sagt.
   */
  get cover() {
    const top = this.world.gen.surfaceTop(Math.floor(this.pos.x), Math.floor(this.pos.z));
    return Math.max(0, top + 1 - Math.floor(this.pos.y + 0.01));
  }

  /** Höhe über der Grundoberfläche (Berge) */
  get altitude() {
    return Math.max(0, Math.floor(this.pos.y + 0.01));
  }

  look(dx, dy) {
    const s = this.cfg.mouseSensitivity * this.sensitivity;
    this.yaw += dx * s;
    this.pitch = clamp(this.pitch + dy * s * (this.invertY ? -1 : 1), -1.55, 1.55);
  }

  /** Prüft, ob die Spieler-Box an Position (x,y,z) mit etwas kollidiert */
  collides(x, y, z) {
    const r = this.cfg.radius,
      h = this.cfg.height;
    const x0 = Math.floor(x - r + EPS),
      x1 = Math.floor(x + r - EPS);
    const y0 = Math.floor(y + EPS),
      y1 = Math.floor(y + h - EPS);
    const z0 = Math.floor(z - r + EPS),
      z1 = Math.floor(z + r - EPS);
    for (let by = y0; by <= y1; by++)
      for (let bz = z0; bz <= z1; bz++)
        for (let bx = x0; bx <= x1; bx++) {
          const id = this.world.getBlock(bx, by, bz);
          if (SHAPE[id]) {
            // Teilblock (Treppe, Tür): nur seine Quader zählen
            for (const q of SHAPE_HIT[id])
              if (x + r > bx + q[0] && x - r < bx + q[3] && y + h > by + q[1] && y < by + q[4] && z + r > bz + q[2] && z - r < bz + q[5]) return true;
            continue;
          }
          if (SOLID[id] || (this.extraSolid && this.extraSolid(bx, by, bz))) return true;
        }
    for (const c of this.getColliders()) {
      if (x + r > c.min[0] && x - r < c.max[0] && y + h > c.min[1] && y < c.max[1] && z + r > c.min[2] && z - r < c.max[2]) return true;
    }
    return false;
  }

  /** Steckt der Spieler in Blöcken fest (Tür geht zu, alter Spielstand, Teleport)? -> ein Stück zur Seite, sonst nach oben befreien */
  unstuck() {
    const { x, y, z } = this.pos;
    if (!this.collides(x, y, z)) return false;
    // zur Seite reicht z. B. im Türrahmen: Nach oben ginge es dort gleich aufs Dach
    for (let d = 0.05; d < 0.66; d += 0.05)
      for (const [sx, sz] of SIDES)
        if (!this.collides(x + sx * d, y, z + sz * d)) {
          this.pos.x += sx * d;
          this.pos.z += sz * d;
          this.vel.x = this.vel.z = 0;
          return true;
        }
    const y0 = Math.floor(y);
    for (let k = 1; k <= 96; k++) {
      if (!this.collides(this.pos.x, y0 + k, this.pos.z)) {
        this.pos.y = y0 + k;
        this.vel.setAll(0);
        this.grapple = null;
        return true;
      }
    }
    return false;
  }

  /** Flüssigkeit an Füßen/Körper/Augen bestimmen */
  senseFluids() {
    const w = this.world;
    const x = Math.floor(this.pos.x),
      z = Math.floor(this.pos.z);
    const feet = w.fluidAt(x, Math.floor(this.pos.y + 0.15), z);
    const body = w.fluidAt(x, Math.floor(this.pos.y + 0.95), z);
    const prev = this.inFluid;
    this.inFluid = feet === 2 || body === 2 ? 2 : feet || body;
    this.bodyFluid = body;
    this.eyeFluid = w.fluidAt(x, Math.floor(this.pos.y + this.cfg.eye), z);
    if (this.inFluid && !prev) this.onFluidEnter?.(this.inFluid, this.vel.y);
  }

  /** Strömung fließenden Wassers (wie in Minecraft: Richtung niedrigerer Pegel) */
  flowPush() {
    const w = this.world;
    const x = Math.floor(this.pos.x),
      y = Math.floor(this.pos.y + 0.15),
      z = Math.floor(this.pos.z);
    const id = w.getBlock(x, y, z);
    if (FLUID[id] !== 1) return null;
    const lv = (i) => (FLUID_LEVEL[i] === 8 ? 0 : FLUID_LEVEL[i]);
    const my = lv(id);
    let px = 0,
      pz = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = w.getBlock(x + dx, y, z + dz);
      if (FLUID[n] === 1) {
        const d = lv(n) - my;
        px += dx * d;
        pz += dz * d;
      } else if (!SOLID[n] && my > 0) {
        // Kante: Wasser stürzt dort hinunter
        if (!SOLID[w.getBlock(x + dx, y - 1, z + dz)]) {
          px += dx * 3;
          pz += dz * 3;
        }
      }
    }
    const l = Math.hypot(px, pz);
    return l > 0.01 ? [px / l, pz / l] : null;
  }

  update(dt, input) {
    const cfg = this.cfg;
    if (this.seatPos) {
      // in der Raketenkabine: bewegt wird in der Kabine selbst (Cabin.js), RocketClient.place setzt Ort und Kamera
      this.pos.set(...this.seatPos);
      this.vel.set(...this.seatVel);
      this.onGround = !this.seatAir;
      if (this.seatEye) this.camera.position.set(...this.seatEye);
      this.camera.rotation.set(this.pitch, this.yaw, 0);
      return;
    }
    if (this.mount) {
      // auf dem Rücken eines Säulenwandlers (Vorago): getragen statt gelaufen
      this.pos.set(...this.mount);
      this.vel.set(0, 0, 0);
      this.onGround = true;
      this.camera.position.set(this.pos.x, this.pos.y + 1.62, this.pos.z);
      this.camera.rotation.set(this.pitch, this.yaw, 0);
      return;
    }
    this.unstuck();
    this.senseFluids();
    // Eingabe -> gewünschte Bewegung
    const [fx, fz] = input.moveAxes();
    const sprint = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    // slow: von außen gebremst (Kälte im Abenteuermodus)
    const fluidSlow = (this.inFluid === 2 ? 0.4 : this.inFluid === 1 ? 0.6 : 1) * (this.slow || 1) * (this.curse || 1);
    // back, steady: im Kampf rückwärts langsamer und beim Zuschlagen kein Sprint (Abenteuermodus)
    const speed = (sprint && !this.steady ? cfg.sprintSpeed : cfg.walkSpeed) * fluidSlow * (1 + ((this.back || 1) - 1) * Math.max(0, -fz));
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    let wx = (fz * sin + fx * cos) * speed;
    let wz = (fz * cos - fx * sin) * speed;
    // Auf einem Förderband wird man mitgenommen
    if (this.onGround) {
      const under = this.world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y - 0.1), Math.floor(this.pos.z));
      const belt = BELT_DIR[under];
      if (belt) {
        wx += belt[0] * BELT_SPEED[under];
        wz += belt[1] * BELT_SPEED[under];
      }
    }

    // Beschleunigung (am Boden direkt, in der Luft etwas träger)
    const accel = this.inFluid ? 6 : this.onGround ? 14 : 4;
    this.vel.x += (wx - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (wz - this.vel.z) * Math.min(1, accel * dt);
    // Ausweichen und Sprungangriff (Abenteuermodus): kurzer Schub { x, z, t }
    if (this.dash) {
      this.vel.x = this.dash.x;
      this.vel.z = this.dash.z;
      if ((this.dash.t -= dt) <= 0) this.dash = null;
    }

    // Sprung-Eingabe puffern (ein kurzer Tipp auf die Leertaste geht so nie verloren)
    if (input.wasPressed?.('Space')) this.jumpBuffer = 0.15;
    else this.jumpBuffer -= dt;
    this.coyote = this.onGround ? 0.1 : this.coyote - dt;
    if (this.climbLock > 0) this.climbLock -= dt;

    let ladder = this.grapple ? null : this.findLadder();
    // oben auf festem Boden neben der Leiter stehen = nicht mehr an der Leiter
    if (ladder && this.onGround && this.pos.y >= ladder.top - 0.01) ladder = null;
    this.onLadder = !!ladder;
    if (this.grapple) {
      // Enterhaken: direkt zum Ziel ziehen, keine Schwerkraft
      const gr = this.grapple;
      gr.t += dt;
      const to = gr.target.subtract(new Vector3(this.pos.x, this.pos.y + 0.9, this.pos.z));
      const dist = to.length();
      if (dist < 1.3 || gr.t > 3 || input.isDown('Space') || gr.stuckT > 0.35) {
        const feetY = gr.target.y - 0.9;
        if (dist < 1.3 && !this.collides(gr.target.x, feetY, gr.target.z)) {
          // Angekommen: sauber oben auf der Kante absetzen
          this.pos.set(gr.target.x, feetY, gr.target.z);
          this.vel.set(0, 0, 0);
        } else {
          // losgelassen / blockiert: kleiner Schwung nach oben
          const dir = to.normalize();
          this.vel.set(dir.x * 4, Math.max(5.5, dir.y * 6), dir.z * 4);
        }
        this.grapple = null;
      } else {
        const dir = to.scale(1 / dist);
        this.vel.set(dir.x * gr.speed, dir.y * gr.speed, dir.z * gr.speed);
        // festhängen erkennen (Wand im Weg)
        if (Vector3.Distance(this.pos, gr.last) < gr.speed * dt * 0.15) gr.stuckT += dt;
        else gr.stuckT = 0;
        gr.last.copyFrom(this.pos);
      }
    } else if (ladder) {
      // Leiter: [W]/[Leertaste] = hoch, [Shift] = festhalten, sonst langsam herunterrutschen.
      // Nach oben geht es höchstens bis zum Ende der Leitersäule – nie darüber hinaus.
      const up = fz > 0.3 || input.isDown('Space');
      const hold = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
      const room = ladder.top - this.pos.y; // Abstand bis zum oberen Leiterende
      if (up) this.vel.y = room > 0 ? Math.min(3.6, room / dt) : 0;
      else this.vel.y = hold ? 0 : Math.max(Math.min(this.vel.y, 0) - cfg.gravity * dt, -2.2);
      this.vel.x *= 0.6;
      this.vel.z *= 0.6;
      if (up && room < 0.6) {
        // oben angekommen: zur Wand hin auf die Kante steigen (klappt nur, wenn dort Boden ist)
        this.vel.x = -ladder.l.nx * 2.2 + (ladder.l.nx ? 0 : this.vel.x);
        this.vel.z = -ladder.l.nz * 2.2 + (ladder.l.nz ? 0 : this.vel.z);
      }
      this.jumpBuffer = 0;
    } else if (this.inFluid) {
      // Schwimmen: langsam sinken, [Leertaste] steigt auf; an einer Kante kann man herausklettern
      const water = this.inFluid === 1;
      const swimUp = input.isDown('Space');
      this.vel.y -= cfg.gravity * dt * (water ? 0.2 : 0.3);
      if (swimUp) this.vel.y = Math.min(this.vel.y + (water ? 20 : 12) * dt, water ? 3.2 : 1.9);
      const minVy = water ? -2.8 : -1.6;
      if (this.vel.y < minVy) this.vel.y += (minVy - this.vel.y) * Math.min(1, 8 * dt); // Wasser bremst den Fall
      if (swimUp && (fx || fz) && !this.bodyFluid) {
        // an der Wasseroberfläche gegen eine Wand: hinausspringen
        const ax = this.pos.x + Math.sin(this.yaw) * 0.45,
          az = this.pos.z + Math.cos(this.yaw) * 0.45;
        if (this.collides(ax, this.pos.y + 0.1, az) && !this.collides(ax, this.pos.y + 1.1, az)) this.vel.y = Math.max(this.vel.y, 5.4);
      }
      if (water) {
        const f = this.flowPush();
        if (f) {
          this.vel.x += f[0] * 9 * dt;
          this.vel.z += f[1] * 9 * dt;
        }
      }
      this.jumpBuffer = 0;
    } else {
      // Springen: gepufferter Tipp oder gehaltene Leertaste, kurz nach einer Kante noch erlaubt
      // Nach dem Hochziehen auf eine Kante erst kurz stehen – sonst ginge es in einem Zug 2 Blöcke hoch
      if ((this.jumpBuffer > 0 || input.isDown('Space')) && this.coyote > 0 && !(this.climbLock > 0)) {
        this.vel.y = cfg.jumpSpeed;
        this.onJump?.();
        this.onGround = false;
        this.coyote = 0;
        this.jumpBuffer = 0;
      }
      this.vel.y -= cfg.gravity * dt;
      if (this.vel.y < -55) this.vel.y = -55;
      // Aufwind im Abgrund von Vorago: Man segelt hinab, statt zu stürzen
      // kopfstehender Hängewald: Mit gehaltener Leertaste trägt der Wind nach oben
      if (this.lift && input.isDown('Space') && this.vel.y < this.lift) this.vel.y += (this.lift - this.vel.y) * Math.min(1, dt * 2.5) + cfg.gravity * dt;
      else if (this.updraft && this.vel.y < -this.updraft) this.vel.y += (-this.updraft - this.vel.y) * Math.min(1, dt * 5);
    }

    // In Teilschritten bewegen (verhindert Tunneln bei hohen Geschwindigkeiten)
    const steps = Math.max(1, Math.ceil((this.vel.length() * dt) / 0.4));
    const sdt = dt / steps;
    let wasGround = this.onGround || this.onLadder;
    this.onGround = false;
    for (let i = 0; i < steps; i++) this.moveStep(sdt, wasGround);

    // Bewegungsgrenze = Weltrand
    const R = GameConfig.world.roam;
    this.pos.x = clamp(this.pos.x, R.minX, R.maxX);
    this.pos.z = clamp(this.pos.z, R.minZ, R.maxZ);

    // Kamera
    this.eyeOffset *= Math.max(0, 1 - dt * 12);
    const moving = this.onGround && Math.hypot(this.vel.x, this.vel.z) > 0.5;
    this.bob += moving ? dt * (sprint ? 13 : 9) : 0;
    const bobY = moving ? Math.sin(this.bob) * 0.045 : 0;
    this.camera.position.set(this.pos.x, this.pos.y + cfg.eye - this.eyeOffset + bobY, this.pos.z);
    // sway: Schwindel durch den Fluch des Abgrunds, sonst 0
    this.camera.rotation.set(this.pitch, this.yaw + (this.swayYaw || 0), this.sway || 0);
  }

  moveStep(dt, wasGround) {
    const p = this.pos;
    // Y
    const ny = p.y + this.vel.y * dt;
    if (!this.collides(p.x, ny, p.z)) p.y = ny;
    else {
      // Kontaktpunkt per Bisektion finden (funktioniert für Blöcke und beliebige Boxen)
      let lo = 0,
        hi = 1;
      const y0 = p.y,
        dy = ny - p.y;
      for (let k = 0; k < 10; k++) {
        const mid = (lo + hi) / 2;
        if (this.collides(p.x, y0 + dy * mid, p.z)) hi = mid;
        else lo = mid;
      }
      p.y = y0 + dy * lo;
      if (this.vel.y < 0) this.onGround = true;
      this.vel.y = 0;
    }
    // X / Z mit automatischem Hochsteigen
    for (const axis of ['x', 'z']) {
      const v = this.vel[axis] * dt;
      if (!v) continue;
      const tx = axis === 'x' ? p.x + v : p.x,
        tz = axis === 'z' ? p.z + v : p.z;
      if (!this.collides(tx, p.y, tz)) {
        p.x = tx;
        p.z = tz;
      } else {
        // Am Boden: Stufe (1 Block) automatisch hochsteigen.
        // Im Sprung: auf den Block hinaufziehen, sobald die Füße fast auf Kantenhöhe sind.
        const grounded = wasGround || this.onGround;
        // Halbe Stufen (Treppen) immer ohne Sprung hinauf
        if (grounded && !this.collides(p.x, p.y + 0.55, p.z) && !this.collides(tx, p.y + 0.55, tz)) {
          let lo = 0,
            hi = 0.55;
          for (let k = 0; k < 8; k++) {
            const mid = (lo + hi) / 2;
            if (this.collides(tx, p.y + mid, tz)) lo = mid;
            else hi = mid;
          }
          p.y += hi;
          p.x = tx;
          p.z = tz;
          this.eyeOffset += hi;
          continue;
        }
        const stepTop = Math.floor(p.y + (grounded ? 1.01 : 0.45));
        const dy = stepTop - p.y;
        // Ohne „Automatisch hochsteigen“ (Einstellungen) geht es nur per Sprung hinauf
        if ((!grounded || (this.autoStep && !(this.climbLock > 0))) && dy > 0 && dy <= 1.01 && !this.collides(p.x, stepTop, p.z) && !this.collides(tx, stepTop, tz)) {
          p.y = stepTop;
          p.x = tx;
          p.z = tz;
          if (!grounded) {
            this.vel.y = Math.min(this.vel.y, 0);
            this.onGround = true;
            this.climbLock = 0.3;
          }
          this.eyeOffset += dy;
        } else if (grounded) this.vel[axis] = 0;
      }
    }
  }
}
