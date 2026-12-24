/**
 * Körper der Bodentiere und Begleiter: Boden unter den Füßen, Schwerkraft, Stufen und Wände.
 *
 * Alles wird von der jetzigen Höhe des Tiers aus geprüft (nicht von der ursprünglichen Geländehöhe).
 * So stimmen auch gegrabene Löcher, Stollen, Brücken und Dächer. Ist das Gelände noch nicht geladen,
 * bleibt das Tier stehen – es wird nie etwas im Hauptthread erzeugt.
 *
 * Felder am Tier: x, y, z · base (Höhe, auf der es zuletzt stand) · vy (Fallgeschwindigkeit)
 */
import { BLOCKS, SOLID, SOFT, FENCE } from './BlockRegistry.js';

/** Prüfpunkte rund um den Körper (Richtungen, mit dem Radius skaliert) */
export const RING = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
];
const POINTS = [[0, 0], ...RING];
/** Große Tiere: dazwischen noch ein innerer Ring, damit kein einzelner Block durchrutscht */
const WIDE = [...POINTS, ...RING.map(([x, z]) => [x * 0.5, z * 0.5])];
const STRIDE = 0.35; // längere Schritte werden in Stücken geprüft
const GRAVITY = 22;
const CLIMB = 5; // m/s beim Hochsteigen einer Stufe
const DROP_SCAN = 48; // so weit wird nach unten nach Boden gesucht
const EPS = 0.01;
const TUCK_POINTS = 6; // Prüfpunkte je Körperende
const TUCK_MAX = 0.72; // so weit rückt das Modell höchstens (m)

export class AnimalBody {
  constructor(game) {
    this.game = game;
    this.boxes = [];
  }

  /** Einmal je Bild: Maschinen als Hindernisse */
  begin() {
    this.world = this.game.chunks?.world || null;
    this.env = this.game.env;
    this.boxes = this.game.machines?.colliders() || [];
  }

  /** 1 fest · 0 frei · -1 noch nicht geladen */
  cell(x, y, z) {
    const w = this.world;
    if (!w.gen.inBounds(x, z)) return 1;
    if (!w.hasChunkAt(x, y, z)) return -1;
    const id = w.getBlock(x, y, z);
    // Zäune zählen zwei Blöcke hoch, damit kein Tier darüber steigt
    if (FENCE[w.getBlock(x, y - 1, z)]) return 1;
    if (BLOCKS[id]?.open) return 0; // offene Tür
    return (SOLID[id] === 1 && !SOFT[id]) || this.env?.isSolid(x, y, z) ? 1 : 0;
  }

  /** Höchster Boden an (x, z), der nicht über y liegt (undefined: Gelände lädt noch) */
  floor(x, z, y) {
    const bx = Math.floor(x),
      bz = Math.floor(z);
    const from = Math.ceil(y - EPS) - 1;
    for (let by = from; by > from - DROP_SCAN; by--) {
      const c = this.cell(bx, by, bz);
      if (c < 0) return undefined;
      if (c) return by + 1;
      if (this.world.fluidAt(bx, by, bz)) return by + 0.35; // schwimmt
    }
    return from - DROP_SCAN;
  }

  /** Freie Höhe über y bis zur Decke, soweit sie unter top liegt (sonst Infinity). Steht dort schon eine Wand: Infinity */
  ceiling(x, y, z, top) {
    const bx = Math.floor(x),
      bz = Math.floor(z),
      from = Math.floor(y + EPS);
    if (this.cell(bx, from, bz) !== 0) return Infinity;
    for (let by = from + 1; by < y + top; by++) if (this.cell(bx, by, bz) === 1) return by - y;
    return Infinity;
  }

  /** Boden unter der ganzen Standfläche: der höchste Punkt trägt */
  support(x, z, y, r) {
    let best = -Infinity;
    for (const [ox, oz] of POINTS) {
      const f = this.floor(x + ox * r, z + oz * r, y);
      if (f === undefined) return undefined;
      if (f > best) best = f;
    }
    return best;
  }

  /** Ist der Raum von y bis y + h im Umkreis r frei (Blöcke, Gebäude, Maschinen)? */
  clear(x, z, y, r, h) {
    const y0 = Math.floor(y + EPS),
      y1 = Math.floor(y + h - EPS);
    for (const [ox, oz] of r > 0.8 ? WIDE : POINTS) for (let by = y0; by <= y1; by++) if (this.cell(Math.floor(x + ox * r), by, Math.floor(z + oz * r)) !== 0) return false;
    for (const b of this.boxes) if (x + r > b.min[0] && x - r < b.max[0] && z + r > b.min[2] && z - r < b.max[2] && y + h > b.min[1] && y + EPS < b.max[1]) return false;
    return true;
  }

  /** Körper passt hierhin: Füße frei, Rumpf darüber frei (an einer Stufe darf die Nase über die Kante ragen) */
  fits(x, z, y, s) {
    return this.clear(x, z, y, s.foot, s.h) && (s.h < 2 || this.clear(x, z, y + 1, s.r, s.h - 1));
  }

  wet(x, z, y) {
    const bx = Math.floor(x),
      by = Math.floor(y + EPS),
      bz = Math.floor(z);
    return this.world.hasChunkAt(bx, by, bz) && !!this.world.fluidAt(bx, by, bz);
  }

  /**
   * Schritt nach (x, z): höchstens eine Stufe hinauf, eine hinunter, nicht ins Wasser.
   * Liefert die neue Standhöhe oder null (Weg versperrt).
   */
  step(a, x, z, s) {
    const n = Math.ceil(Math.hypot(x - a.x, z - a.z) / STRIDE);
    for (let i = 1; i < n; i++) if (this.land(a, a.x + ((x - a.x) * i) / n, a.z + ((z - a.z) * i) / n, s) === null) return null;
    return this.land(a, x, z, s);
  }
  land(a, x, z, s) {
    const y = a.base ?? a.y;
    const mid = this.floor(x, z, y + 1);
    if (mid === undefined || mid < y - 1 - EPS) return null;
    if (this.wet(x, z, mid) && !this.wet(a.x, a.z, a.y)) return null;
    const to = this.support(x, z, y + 1, s.foot);
    if (to === undefined || !this.fits(x, z, to, s) || this.onFence(x, z, to, s.foot)) return null;
    // Kopf und Schwanz ragen über die Standfläche hinaus: nicht in eine Wand hinein (wer schon zu nah steht, darf weg)
    if (s.wide && !this.clear(x, z, to + 1, s.wide, Math.max(1, s.h - 1)) && this.clear(a.x, a.z, y + 1, s.wide, Math.max(1, s.h - 1))) return null;
    return to;
  }

  /** Steht hier ein Zaun darunter? Auch von einem Hügel aus steigt kein Tier darüber */
  onFence(x, z, y, r) {
    const by = Math.floor(y + EPS);
    for (const [ox, oz] of POINTS) for (const d of [1, 2]) if (FENCE[this.world.getBlock(Math.floor(x + ox * r), by - d, Math.floor(z + oz * r))]) return true;
    return false;
  }

  /** Wie viele Prüfpunkte von Kopf und Schwanz stecken in Blöcken, wenn das Modell um shift nach hinten rückt? */
  inside(a, yaw, shift, R, moving = false) {
    const sx = Math.sin(yaw),
      sz = Math.cos(yaw),
      y = a.y || 0;
    let n = 0;
    for (const [dir, e] of [[-1, R.front], [1, R.back]]) {
      const y0 = Math.floor(y + e.lo + 0.12),
        y1 = Math.floor(y + Math.min(e.hi, a.room ?? 99) - 0.08); // unter einer Decke zieht es den Kopf ein
      for (let k = 0; k <= TUCK_POINTS; k++) {
        const d = dir * (0.3 + ((e.len - 0.3) * k) / TUCK_POINTS) + shift;
        for (const w of [0, e.w, -e.w]) {
          const bx = Math.floor(a.x + sx * d + sz * w),
            bz = Math.floor(a.z + sz * d - sx * w);
          for (let by = y0; by <= y1; by++) {
            if (this.cell(bx, by, bz) !== 1) continue;
            // im Laufen zählt eine einzelne Stufe nicht: darüber steigt es gleich hinweg
            if (moving && by < y + 0.99 && this.cell(bx, by + 1, bz) === 0) continue;
            n++;
          }
        }
      }
    }
    return n;
  }

  /**
   * Schnauze, Geweih und Schwanz ragen über den Rumpf hinaus. Statt in einen Stamm oder eine Wand zu ragen, rückt das
   * Modell ein Stück vor oder zurück (a.tuck in m, nur Darstellung); ein stehendes Tier dreht sich, wenn das nicht reicht.
   */
  tuck(a, R, moving, dt) {
    const T = (a.tk ??= { t: 0, x: NaN, z: 0, y: 0, yaw: 0, to: 0, goal: null });
    T.t -= dt;
    if (!this.world) return;
    if (moving) T.goal = null;
    if (T.goal !== null) {
      // dreht sich gerade in eine freie Richtung
      const d = T.goal - a.yaw;
      a.yaw += Math.sign(d) * Math.min(Math.abs(d), dt * 2);
      if (Math.abs(d) < 0.01) T.goal = null;
    } else if (!(Math.abs(a.x - T.x) + Math.abs(a.z - T.z) + Math.abs((a.y || 0) - T.y) + Math.abs(a.yaw - T.yaw) < 0.04) || T.t <= 0) {
      Object.assign(T, { t: 0.4 + Math.random() * 0.2, x: a.x, z: a.z, y: a.y || 0, yaw: a.yaw });
      const best = (yaw) => {
        let n = this.inside(a, yaw, 0, R, moving),
          to = 0;
        for (let d = 0.12; n && d <= TUCK_MAX; d += 0.12)
          for (const q of [d, -d]) {
            const k = this.inside(a, yaw, q, R, moving);
            if (k < n) [n, to] = [k, q];
          }
        return [n, to];
      };
      let [n, to] = best(a.yaw);
      // im Laufen nur umentscheiden, wenn es wirklich hilft, und nie direkt von vorn nach hinten springen
      if (moving && to !== T.to) {
        if (T.to && this.inside(a, a.yaw, T.to, R, moving) <= n + 1 && this.inside(a, a.yaw, 0, R, moving)) to = T.to;
        else if (to * T.to < 0 || to * (a.tuck || 0) < -0.01) to = 0;
      }
      T.to = to;
      if (n && !moving)
        for (let d = 0.3; n && d < 3.2; d += 0.3)
          for (const q of [d, -d]) {
            const [k, t] = best(a.yaw + q);
            if (k < n) [n, T.goal, T.to] = [k, a.yaw + q, t];
          }
      // steht vor der Schnauze etwas, bleibt der Kopf oben und schaut geradeaus
      T.shy = this.inside(a, T.goal ?? a.yaw, T.to - 0.15, { ...R, front: { ...R.front, w: R.front.w + 0.2, lo: 0 } }, moving) > 0;
    }
    // weich und langsamer als der Schritt, damit das Tier dabei nie rückwärts ruckt
    const off = T.to - (a.tuck || 0),
      way = Math.hypot(a.x - (T.px ?? a.x), a.z - (T.pz ?? a.z)),
      max = moving ? Math.min(dt * 1.1, way * 0.5) : dt * 1.1;
    T.px = a.x;
    T.pz = a.z;
    a.tuck = (a.tuck || 0) + Math.sign(off) * Math.min(Math.abs(off), max, Math.max(0.002, Math.abs(off) * dt * 6));
  }

  /** Freie Linie zwischen zwei Stellen (keine Wand, kein Zaun, keine geschlossene Tür)? */
  sight(x0, y0, z0, x1, y1, z1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 0.3));
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      if (this.cell(Math.floor(x0 + (x1 - x0) * k), Math.floor(y0 + (y1 - y0) * k), Math.floor(z0 + (z1 - z0) * k)) !== 0) return false;
    }
    return true;
  }

  /** Vom Platz (x, z) nach (nx, nz) ausweichen, ohne durch eine Wand oder über einen Zaun zu geraten? */
  slip(x, z, nx, nz, y) {
    const cx = Math.floor(x),
      cz = Math.floor(z),
      n = Math.ceil(Math.hypot(nx - x, nz - z) / 0.25);
    for (let i = 1; i < n; i++) {
      const bx = Math.floor(x + ((nx - x) * i) / n),
        bz = Math.floor(z + ((nz - z) * i) / n);
      if ((bx !== cx || bz !== cz) && this.cell(bx, y, bz) && this.cell(bx, y + 1, bz)) return false;
    }
    return true;
  }

  /**
   * Schräg vor einem schmalen Durchgang (Tür, Zauntor, Stollen): Seitenschritt zur Mitte der eigenen Blockreihe.
   * Liefert [x, z] nach einem Schritt der Länge len oder null, wenn geradeaus gar kein Durchgang ist.
   */
  center(a, dx, dz, len) {
    const y = Math.floor((a.base ?? a.y) + EPS),
      bx = Math.floor(a.x),
      bz = Math.floor(a.z),
      alongX = Math.abs(dx) > Math.abs(dz);
    const [cx, cz] = alongX ? [Math.floor(a.x + Math.sign(dx) * 0.9), bz] : [bx, Math.floor(a.z + Math.sign(dz) * 0.9)];
    if (this.cell(cx, y, cz) !== 0 || this.cell(cx, y + 1, cz) !== 0) return null;
    const off = alongX ? bz + 0.5 - a.z : bx + 0.5 - a.x;
    if (Math.abs(off) < 0.03) return null;
    const go = Math.sign(off) * Math.min(Math.abs(off), len);
    return alongX ? [a.x, a.z + go] : [a.x + go, a.z];
  }

  /** Mitte des Gangs an (x, z), je Achse; undefined, wo nicht auf beiden Seiten eine Wand nah ist (höchstens 3 breit) */
  lane(x, y, z) {
    const by = Math.floor(y + EPS),
      bx = Math.floor(x),
      bz = Math.floor(z);
    const wall = (dx, dz) => {
      for (let d = 1; d <= 3; d++) if (this.cell(bx + dx * d, by, bz + dz * d) || this.cell(bx + dx * d, by + 1, bz + dz * d)) return d;
      return 9;
    };
    const mid = (b, lo, hi) => (lo + hi <= 4 ? b + 0.5 + (hi - lo) / 2 : undefined);
    return [mid(bx, wall(-1, 0), wall(1, 0)), mid(bz, wall(0, -1), wall(0, 1))];
  }

  /** Im schmalen Durchgang (der ganze Körper passt nicht) beim Laufen zur Mitte rücken, damit nichts am Rand streift */
  middle(a, full, slim, dt) {
    if (a.climb || a.vy || this.fits(a.x, a.z, a.y, full)) return;
    const [mx, mz] = this.lane(a.x, a.y, a.z),
      len = Math.min(dt * 1.2, (a.v || 0) * dt * 0.6),
      alongX = Math.abs(Math.sin(a.yaw)) > Math.abs(Math.cos(a.yaw));
    let off = alongX ? mz - a.z : mx - a.x;
    if (Number.isNaN(off)) {
      // noch davor (Tür, Zauntor): auf die Öffnung ausrichten
      const c = this.center(a, -Math.sin(a.yaw), -Math.cos(a.yaw), 1);
      off = c ? (alongX ? c[1] - a.z : c[0] - a.x) : 0;
    }
    if (!(Math.abs(off) > 0.02)) return;
    const d = Math.sign(off) * Math.min(Math.abs(off), len),
      x = alongX ? a.x : a.x + d,
      z = alongX ? a.z + d : a.z;
    if (this.step(a, x, z, slim) === (a.base ?? a.y)) [a.x, a.z] = [x, z];
  }

  /** Einen Schritt ausführen. Vor einer Stufe steigt das Tier zuerst hoch, damit es nicht durch die Kante läuft */
  move(a, x, z, to, dt) {
    a.climb = to > a.y + EPS;
    if (a.climb) {
      a.y = Math.min(to, a.y + CLIMB * dt);
      a.vy = 0;
      if (a.y < to - EPS) return;
      a.base = to;
      a.climb = false;
    }
    a.x = x;
    a.z = z;
  }

  /** Schwerkraft und Boden (jedes Bild, nach der Bewegung). hold: tiefer fällt das Tier nicht (Begleiter am Schacht) */
  settle(a, s, dt, hold = -Infinity) {
    if (a.climb) {
      a.climb = false;
      return;
    }
    // Stehende Tiere nur ein paar Mal je Sekunde prüfen
    a.restT = (a.restT ?? 0) - dt;
    if (a.restT > 0 && a.lastX === a.x && a.lastZ === a.z && !a.vy) return;
    a.restT = 0.15;
    a.lastX = a.x;
    a.lastZ = a.z;
    if (!this.freeUp(a, s)) return;
    let sup = this.support(a.x, a.z, a.y, s.foot);
    if (sup === undefined) return;
    sup = Math.max(sup, Math.min(hold, a.y));
    if (a.y > sup + EPS) {
      a.vy = Math.max(-30, (a.vy || 0) - GRAVITY * dt);
      a.y = Math.max(sup, a.y + a.vy * dt);
    }
    if (a.y <= sup + EPS) {
      a.y = sup;
      a.vy = 0;
      a.base = sup;
    } else a.base = a.y;
  }

  /** Steckt das Tier in einem Block (zugebaut, Sand nachgerutscht)? Dann an den nächsten freien Platz */
  freeUp(a, s) {
    // nur der Kern zählt: ragt bloß der Rand in eine Kante, rückt das Tier langsam weg (ease) statt zu springen
    const core = Math.min(0.2, s.foot * 0.6);
    let inside = false;
    const by = Math.floor(a.y + EPS + 0.05);
    for (const [ox, oz] of POINTS) {
      const c = this.cell(Math.floor(a.x + ox * core), by, Math.floor(a.z + oz * core));
      if (c < 0) return false;
      if (c) inside = true;
    }
    if (!inside) return true;
    const spot = this.nearest(a.x, a.y, a.z, s);
    if (!spot) return false;
    [a.x, a.y, a.z] = spot;
    a.base = a.y;
    a.vy = 0;
    return true;
  }

  /**
   * Ragt der Rumpf eines stehenden Tiers in einen Block (dicht daneben gebaut, Baum gewachsen, aus einem Durchgang
   * gekommen), rückt es langsam auf den nächsten Platz, an den es ganz hinpasst. Liefert true, solange es rückt.
   * ok(x, z): zusätzliche Bedingung an den Platz.
   */
  ease(a, s, dt, reach = 2, ok = null) {
    if (a.vy || a.climb || !this.world) return false;
    if (!a.easeTo) {
      if ((a.easeT = (a.easeT ?? Math.random() * 0.4) - dt) > 0) return false;
      a.easeT = 0.4;
      // im Stehen strenger als im Laufen: auch der Bauch soll nicht in die nächste Stufe ragen
      const free = (x, z) => this.fits(x, z, a.y, s) && this.clear(x, z, a.y, s.r * 0.85, 1);
      if (free(a.x, a.z)) return false;
      search: for (let d = 0.15; d <= reach; d += 0.15)
        for (let i = 0; i < 12; i++) {
          const x = a.x + Math.sin(i * 0.5236) * d,
            z = a.z + Math.cos(i * 0.5236) * d;
          if (!free(x, z) || Math.abs((this.support(x, z, a.y, s.foot) ?? -99) - a.y) > EPS || this.wet(x, z, a.y) || this.onFence(x, z, a.y, s.foot)) continue;
          if (!this.slip(a.x, a.z, x, z, Math.floor(a.y + EPS)) || (ok && !ok(x, z))) continue;
          a.easeTo = [x, z];
          break search;
        }
      if (!a.easeTo) {
        a.easeT = 3 + Math.random(); // zu eng: später noch einmal versuchen
        return false;
      }
    }
    const [x, z] = a.easeTo,
      l = Math.hypot(x - a.x, z - a.z),
      d = Math.min(l, dt * 1.2);
    if (l > 1e-4) {
      a.x += ((x - a.x) / l) * d;
      a.z += ((z - a.z) / l) * d;
    }
    if (l - d < 1e-3) a.easeTo = null;
    return true;
  }

  /** Nächster freier Platz mit Boden im Umkreis (Meter), sonst null */
  nearest(x, y, z, s, reach = 7) {
    const by = Math.floor(y + EPS);
    for (let d = 0; d <= reach; d += 0.5)
      for (const dy of [0, 1, -1, 2, -2, 3])
        for (const [ox, oz] of d ? RING : [[0, 0]]) {
          const nx = x + ox * d,
            nz = z + oz * d,
            ny = by + dy;
          if (this.cell(Math.floor(nx), ny - 1, Math.floor(nz)) === 1 && !this.wet(nx, nz, ny) && this.fits(nx, nz, ny, s) && !this.onFence(nx, nz, ny, s.foot) && this.slip(x, z, nx, nz, ny)) return [nx, ny, nz];
        }
    return null;
  }
}
