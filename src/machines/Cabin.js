/**
 * Bewegung in der Raketenkabine, in Koordinaten der Kabine (Mitte = 0/0, Boden = 0): laufen, springen,
 * an Wänden und Sitzen anstoßen, hinsetzen. Die Rakete selbst (Höhe, Flug) spielt hier keine Rolle.
 */
import { CABIN_R, CABIN_H, SEATS, SEAT_R, seatAngle } from './Rocket.js';

const SPEED = 3.4;
const JUMP = 5.2;
const GRAVITY = 17;
/** Kopfhöhe: höher als bis zur Decke geht kein Sprung */
const MAX_Y = CABIN_H - 1.9;
/** halbe Breite des Spielers plus Tiefe dessen, was an der Wand steht */
const BODY = 0.3;
const wallDepth = (k) => (k === 6 ? 0.58 : k === 2 ? 0.12 : 0.24);
const SEAT_BLOCK = 0.5;

/** Plätze gleich hinter der Luke, je Crewmitglied einer */
const ENTRY = [[0, 1.45], [-0.55, 1.1], [0.55, 1.1], [0, 0.5]];

export const seatSpot = (i) => [Math.cos(seatAngle(i)) * SEAT_R, Math.sin(seatAngle(i)) * SEAT_R];
/** Gierwinkel, der aus Sitz i durch dessen Fenster schaut */
export const seatYaw = (i) => Math.PI / 2 - seatAngle(i);

/** neuer Platz in der Kabine für Crewmitglied i */
export const enterCabin = (i) => ({ x: ENTRY[i % ENTRY.length][0], y: 0, z: ENTRY[i % ENTRY.length][1], vx: 0, vy: 0, vz: 0, sit: -1 });

export function sitDown(c, i) {
  [c.x, c.z] = seatSpot(i);
  c.y = c.vx = c.vy = c.vz = 0;
  c.sit = i;
}
/** Aufstehen: einen Schritt zur Kabinenmitte */
export function standUp(c) {
  if (c.sit < 0) return;
  c.x *= 0.6;
  c.z *= 0.6;
  c.sit = -1;
}

/** ein Schritt; input = null: keine Eingabe (Menü offen) */
export function moveInCabin(c, input, yaw, dt) {
  let fx = 0,
    fz = 0;
  if (input) {
    fz = (input.isDown('KeyW') ? 1 : 0) - (input.isDown('KeyS') ? 1 : 0);
    fx = (input.isDown('KeyD') ? 1 : 0) - (input.isDown('KeyA') ? 1 : 0);
  }
  const jump = !!input?.isDown('Space');
  if (c.sit >= 0) {
    if (!fx && !fz && !jump) return;
    standUp(c);
    return;
  }
  const len = Math.hypot(fx, fz) || 1,
    sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  c.vx = ((fz * sin + fx * cos) / len) * SPEED;
  c.vz = ((fz * cos - fx * sin) / len) * SPEED;
  if (jump && c.y <= 0) c.vy = JUMP;
  c.vy -= GRAVITY * dt;
  c.y += c.vy * dt;
  if (c.y > MAX_Y) {
    c.y = MAX_Y;
    c.vy = Math.min(0, c.vy);
  }
  if (c.y <= 0) c.y = c.vy = 0;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  // zweimal, damit die Ecke zwischen Sitz und Wand sauber aufgelöst wird; die Wand hat das letzte Wort
  for (let n = 0; n < 2; n++) {
    for (let i = 0; i < SEATS; i++) {
      const [sx, sz] = seatSpot(i);
      const dx = c.x - sx,
        dz = c.z - sz,
        d = Math.hypot(dx, dz);
      if (d >= SEAT_BLOCK) continue;
      const k = d > 1e-4 ? SEAT_BLOCK / d : 0;
      c.x = k ? sx + dx * k : sx * 0.6;
      c.z = k ? sz + dz * k : sz * 0.6;
    }
    // zwischen Sitz und Fenster ist nur Platz für die Beine: seitlich hinausschieben
    for (let i = 0; i < SEATS; i++) {
      const nx = Math.cos(seatAngle(i)),
        nz = Math.sin(seatAngle(i));
      const side = c.z * nx - c.x * nz,
        push = SEAT_BLOCK - Math.abs(side);
      if (push <= 0 || c.x * nx + c.z * nz < SEAT_R) continue;
      const k = side < 0 ? -push : push;
      c.x -= nz * k;
      c.z += nx * k;
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2,
        nx = Math.cos(a),
        nz = Math.sin(a);
      const over = c.x * nx + c.z * nz - (CABIN_R - BODY - wallDepth(k));
      if (over > 0) {
        c.x -= nx * over;
        c.z -= nz * over;
      }
    }
  }
}
