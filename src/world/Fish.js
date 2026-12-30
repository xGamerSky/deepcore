/**
 * Fische in Flüssen, Seen und Teichen (reine Deko wie die anderen Tiere).
 *
 * Rund um den Spieler werden Wasserflächen in einem 16-m-Raster gesucht (Fundort hängt am Seed,
 * ist also überall gleich). Jeder Fund bekommt einen kleinen Schwarm, der durch das Wasser zieht,
 * an Ufern umkehrt und vor Spielern davonschwimmt. Auf Ignis schwimmen Glutfische in der Lava.
 */
import { TransformNode } from '../core/babylon.js';
import { hash3, seedFrom } from './Noise.js';
import { FLUID } from './BlockRegistry.js';
import { MODELS } from './AnimalModels.js';
import { PaintedAnimal } from './AnimalPaint.js';

const CELL = 16,
  SPAWN_R = 64,
  DROP_R = 90;

/** Arten: gemaltes Modell (AnimalModels.js), Größe, Eigenhelligkeit unter Wasser, Planeten */
export const FISH = {
  trout: { name: 'Forelle', model: 'trout', size: 0.8, planets: ['terra'] },
  carp: { name: 'Karpfen', model: 'carp', size: 0.85, planets: ['terra'] },
  perch: { name: 'Barsch', model: 'perch', size: 0.75, planets: ['terra'] },
  pike: { name: 'Hecht', model: 'pike', size: 0.9, planets: ['terra'] },
  icefish: { name: 'Eisfisch', model: 'icefish', size: 0.7, planets: ['glacius'] },
  glowfish: { name: 'Glutfisch', model: 'magmafish', size: 0.75, planets: ['ignis'] },
  lumifish: { name: 'Leuchtfisch', model: 'glowfish', size: 0.8, planets: ['nexaris'] },
  // nur in den Seen der Tiefe
  cavefish: { name: 'Blinder Höhlenfisch', model: 'cavefish', size: 0.8, planets: [], deep: true },
  lanternfish: { name: 'Laternenfisch', model: 'lanternfish', size: 0.9, planets: [], deep: true },
  crystalfish: { name: 'Kristallfisch', model: 'crystalfish', size: 0.85, planets: [], deep: true },
};

export class Fish {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.seed = seedFrom('fish:' + (game.env?.seed ?? ''));
    /** Rasterzelle -> Schwarm { cx, cz, fish } (ohne Fische = kein Wasser dort) */
    this.schools = new Map();
    /** gemalte Modelle je Art */
    this.models = new Map();
    this.t = 0;
    this.scanT = 0;
  }

  get world() {
    return this.game.chunks?.world || null;
  }

  /** Flüssigkeit, in der auf diesem Planeten Fische leben (1 Wasser, 2 Lava) */
  get fluid() {
    return FLUID[this.world?.gen.surf.lake] || 1;
  }

  /** Modell eines Fischs (Kopf zeigt nach +z, die gemalten Modelle blicken nach -z) */
  build(id) {
    const { model, size } = FISH[id];
    const m = MODELS[model];
    let p = this.models.get(id);
    if (!p) this.models.set(id, (p = new PaintedAnimal(this.scene, 'see_' + id, m, 0.45)));
    const node = (parent, x, y, z) => {
      const n = new TransformNode('fish', this.scene);
      n.parent = parent;
      n.position.set(x, y, z);
      return n;
    };
    const root = node(null, 0, 0, 0);
    const turn = node(root, 0, 0, 0);
    turn.rotation.y = Math.PI;
    turn.scaling.setAll(size);
    p.attach('body', m.body, [0, 0, 0], turn);
    const tail = node(turn, ...m.tail.at);
    p.attach('tail', m.tail.parts, m.tail.at, tail);
    const fins = [-1, 1].map((side) => {
      const [x, y, z] = m.wing.at;
      const f = node(turn, side * x, y, z);
      p.attach('wing', m.wing.parts, m.wing.at, f, side < 0);
      return f;
    });
    return { root, tail, fins };
  }

  /** Wassersäule an (x,z): [unterste, oberste Flüssigkeits-Y] oder null */
  column(x, z) {
    const w = this.world;
    const bx = Math.floor(x),
      bz = Math.floor(z);
    if (!w.gen.inBounds(bx, bz)) return null;
    const top = w.gen.surfaceTop(bx, bz);
    let hi = null,
      lo = null;
    for (let y = Math.max(top + 1, 1); y >= top - 8; y--) {
      if (!w.hasChunkAt(bx, y, bz)) return undefined;
      if (w.fluidAt(bx, y, bz) === this.fluid) {
        if (hi === null) hi = y;
        lo = y;
      } else if (hi !== null) break;
    }
    return hi === null ? null : [lo, hi];
  }

  /** See der Tiefe, an dem der Spieler gerade ist */
  lakes(cam) {
    const s = this.game.deepFx?.site;
    return s && cam.y < -2000 && this.fluid === 1 && s.falls ? s : null;
  }

  /** Schwärme in einem See der Tiefe: überall, wo das Wasser tief genug ist */
  scanLake(s) {
    const w = this.world,
      top = s.cavern.level;
    if (!Number.isFinite(top)) return;
    for (const [k, q] of this.schools)
      if (q.lake !== s.key) {
        for (const f of q.fish) f.view.root.dispose(false, false);
        this.schools.delete(k);
      }
    const ids = Object.keys(FISH).filter((id) => FISH[id].deep);
    for (let i = 0; i < 14; i++) {
      const k = `${s.key}#${i}`;
      if (this.schools.has(k)) continue;
      const r = (n) => hash3(s.x + i * 13, n, s.z, this.seed),
        a = r(1) * Math.PI * 2,
        d = Math.sqrt(r(2)) * s.r * 0.85,
        x = s.x + Math.cos(a) * d,
        z = s.z + Math.sin(a) * d,
        [bx, bz] = [Math.floor(x), Math.floor(z)];
      if (!w.hasChunkAt(bx, top, bz)) continue;
      let lo = top + 1;
      while (lo > top - 14 && w.fluidAt(bx, lo - 1, bz) === 1) lo--;
      const fish = [],
        roll = r(3),
        id = ids[roll < 0.55 ? 0 : roll < 0.86 ? 1 : 2];
      if (top - lo >= 1)
        for (let n = 0; n < 2 + Math.floor(r(4) * 4); n++)
          fish.push({ x: x + (r(10 + n) - 0.5) * 1.5, y: (lo + top) / 2 + 0.5, z: z + (r(20 + n) - 0.5) * 1.5, yaw: r(n) * 6.28, speed: 0.6, phase: r(n) * 10, turnT: r(n) * 3, view: this.build(id) });
      this.schools.set(k, { id, cx: x, cz: z, fish, lake: s.key });
      if (fish.length) return; // je Durchlauf ein Schwarm
    }
  }

  /** Schwärme in der Nähe anlegen, ferne entfernen */
  scan(cam) {
    for (const [k, s] of this.schools)
      if (s.lake || Math.hypot(s.cx - cam.x, s.cz - cam.z) > DROP_R) {
        for (const f of s.fish) f.view.root.dispose(false, false);
        this.schools.delete(k);
      }
    const planet = this.game.env?.planet || 'terra';
    const ids = Object.keys(FISH).filter((id) => FISH[id].planets.includes(planet));
    if (!ids.length) return;
    for (let gx = Math.floor((cam.x - SPAWN_R) / CELL); gx <= Math.floor((cam.x + SPAWN_R) / CELL); gx++)
      for (let gz = Math.floor((cam.z - SPAWN_R) / CELL); gz <= Math.floor((cam.z + SPAWN_R) / CELL); gz++) {
        const k = gx * 100003 + gz;
        if (this.schools.has(k)) continue;
        const x = gx * CELL + 2 + hash3(gx, 1, gz, this.seed) * (CELL - 4),
          z = gz * CELL + 2 + hash3(gx, 2, gz, this.seed) * (CELL - 4);
        if (Math.hypot(x - cam.x, z - cam.z) > SPAWN_R) continue;
        const col = this.column(x, z);
        if (col === undefined) continue; // Gelände lädt noch
        if (!col || col[1] - col[0] < 1 || hash3(gx, 3, gz, this.seed) > 0.7) {
          this.schools.set(k, { cx: x, cz: z, fish: [] }); // kein Wasser: Zelle merken
          continue;
        }
        const id = ids[Math.floor(hash3(gx, 4, gz, this.seed) * ids.length)];
        const n = 2 + Math.floor(hash3(gx, 5, gz, this.seed) * 5);
        const fish = [];
        for (let i = 0; i < n; i++) {
          const r = hash3(gx, 10 + i, gz, this.seed);
          fish.push({
            x: x + (r - 0.5) * 1.5,
            y: (col[0] + col[1]) / 2 + 0.5,
            z: z + (hash3(gx, 30 + i, gz, this.seed) - 0.5) * 1.5,
            yaw: r * Math.PI * 2,
            speed: 0.6,
            phase: r * 10,
            turnT: r * 3,
            view: this.build(id),
          });
        }
        this.schools.set(k, { id, cx: x, cz: z, fish });
      }
  }

  /** Liegt (x,y,z) in Flüssigkeit mit Abstand zum Grund/zur Oberfläche? */
  swimmable(x, y, z) {
    const w = this.world;
    const bx = Math.floor(x),
      bz = Math.floor(z);
    return w.fluidAt(bx, Math.floor(y), bz) === this.fluid && w.fluidAt(bx, Math.floor(y + 0.25), bz) === this.fluid;
  }

  update(dt, cam) {
    const w = this.world;
    if (!w) return;
    this.t += dt;
    this.scanT -= dt;
    // an der Oberfläche oder in den Seen der Tiefe (sonst gibt es unter Tage keine Fische zu sehen)
    const lake = this.lakes(cam);
    const deep = !lake && (this.game.player?.cover || 0) > 20;
    if (this.scanT <= 0) {
      this.scanT = 1;
      if (lake) this.scanLake(lake);
      else if (!deep) this.scan(cam);
    }
    if (deep) return;
    const px = cam.x,
      pz = cam.z;
    for (const s of this.schools.values()) {
      for (const f of s.fish) {
        if (!w.hasChunkAt(Math.floor(f.x), Math.floor(f.y), Math.floor(f.z))) continue; // Gelände (noch) nicht da
        // vor Spielern flüchten
        const dx = f.x - px,
          dz = f.z - pz,
          d = Math.hypot(dx, dz);
        const scared = d < 3.5;
        f.turnT -= dt;
        if (scared) {
          f.yaw = Math.atan2(dx, dz) + Math.sin(this.t * 3 + f.phase) * 0.4;
          f.speed = 2.6;
        } else if (f.turnT <= 0) {
          f.turnT = 1.5 + Math.random() * 3;
          // zum Schwarm zurück, sonst ein wenig abdrehen
          const sx = s.cx - f.x,
            sz = s.cz - f.z;
          f.yaw = Math.hypot(sx, sz) > 5 ? Math.atan2(sx, sz) : f.yaw + (Math.random() - 0.5) * 1.6;
          f.speed = 0.35 + Math.random() * 0.6;
        } else if (f.speed > 1) f.speed = Math.max(0.6, f.speed - dt * 1.5);
        const step = f.speed * dt;
        const nx = f.x + Math.sin(f.yaw) * step,
          nz = f.z + Math.cos(f.yaw) * step;
        const ny = f.y + Math.sin(this.t * 0.7 + f.phase) * dt * 0.15;
        if (this.swimmable(nx + Math.sin(f.yaw) * 0.3, ny, nz + Math.cos(f.yaw) * 0.3)) {
          f.x = nx;
          f.z = nz;
          f.y = ny;
        } else if (this.swimmable(nx, f.y, nz)) {
          f.x = nx;
          f.z = nz;
        } else {
          f.yaw += Math.PI * (0.6 + Math.random() * 0.8); // Ufer: umkehren
          f.turnT = 1;
        }
        const v = f.view;
        v.root.position.set(f.x, f.y, f.z);
        const wig = Math.sin(this.t * (4 + f.speed * 6) + f.phase);
        v.root.rotation.y = f.yaw + wig * 0.08;
        v.tail.rotation.y = wig * 0.6;
        v.fins.forEach((n, i) => (n.rotation.z = (i ? 1 : -1) * (Math.sin(this.t * 5 + f.phase) * 0.35 - 0.2)));
      }
    }
  }

  stats() {
    let n = 0;
    for (const s of this.schools.values()) n += s.fish.length;
    return { schools: [...this.schools.values()].filter((s) => s.fish.length).length, fish: n };
  }

  dispose() {
    for (const s of this.schools.values()) for (const f of s.fish) f.view.root.dispose(false, false);
    this.schools.clear();
    for (const p of this.models.values()) p.dispose();
    this.models.clear();
  }
}
