/**
 * Fische in Flüssen, Seen und Teichen (reine Deko wie die anderen Tiere).
 *
 * Rund um den Spieler werden Wasserflächen in einem 16-m-Raster gesucht (Fundort hängt am Seed,
 * ist also überall gleich). Jeder Fund bekommt einen kleinen Schwarm, der durch das Wasser zieht,
 * an Ufern umkehrt und vor Spielern davonschwimmt. Auf Ignis schwimmen Glutfische in der Lava.
 */
import { MeshBuilder, TransformNode, StandardMaterial, Color3 } from '../core/babylon.js';
import { hash3, seedFrom } from './Noise.js';
import { FLUID } from './BlockRegistry.js';

const CELL = 16,
  SPAWN_R = 64,
  DROP_R = 90;

/** Arten: Körper [Länge, Höhe, Breite], Farben, Leuchten, Planeten */
export const FISH = {
  trout: { name: 'Forelle', size: [0.42, 0.13, 0.08], body: '#6f7f4f', belly: '#d9c7a4', stripe: '#d77a78', fin: '#5c6a40', planets: ['terra'] },
  carp: { name: 'Karpfen', size: [0.5, 0.2, 0.11], body: '#b8873a', belly: '#e7c98a', stripe: '#9c6a28', fin: '#a2652c', planets: ['terra'] },
  perch: { name: 'Barsch', size: [0.32, 0.14, 0.07], body: '#8ea24a', belly: '#e4dca0', stripe: '#3f4a22', fin: '#d36a32', planets: ['terra'] },
  pike: { name: 'Hecht', size: [0.7, 0.12, 0.08], body: '#5f7a3e', belly: '#d8d6a8', stripe: '#c9c98a', fin: '#6b5a30', planets: ['terra'] },
  icefish: { name: 'Eisfisch', size: [0.38, 0.12, 0.07], body: '#bcd6ea', belly: '#f2f8fc', stripe: '#8fb4d4', fin: '#9cc4e0', planets: ['glacius'] },
  glowfish: { name: 'Glutfisch', size: [0.4, 0.15, 0.09], body: '#ff7a1a', belly: '#ffd36a', stripe: '#c43c0a', fin: '#ffb03a', glow: true, planets: ['ignis'] },
  lumifish: { name: 'Leuchtfisch', size: [0.36, 0.14, 0.08], body: '#7b4fd6', belly: '#c8a8ff', stripe: '#3fe0d0', fin: '#5fe8ff', glow: true, planets: ['nexaris'] },
};

export class Fish {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.seed = seedFrom('fish:' + (game.env?.seed ?? ''));
    /** Rasterzelle -> Schwarm { cx, cz, fish } (ohne Fische = kein Wasser dort) */
    this.schools = new Map();
    this.mats = new Map();
    this.src = new Map();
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

  mat(hex, glow) {
    const k = hex + (glow ? 'g' : '');
    let m = this.mats.get(k);
    if (!m) {
      m = new StandardMaterial('fish_' + k, this.scene);
      const c = Color3.FromHexString(hex);
      m.diffuseColor = c;
      m.specularColor = new Color3(0.25, 0.25, 0.25);
      m.emissiveColor = glow ? c.scale(0.7) : c.scale(0.15);
      this.mats.set(k, m);
    }
    return m;
  }

  /** gemeinsame Ausgangs-Boxen einer Art (Instanzen kosten kaum Leistung) */
  parts(id) {
    let p = this.src.get(id);
    if (p) return p;
    const sp = FISH[id];
    const [L, H, W] = sp.size;
    const box = (name, w, h, d, hex) => {
      const m = MeshBuilder.CreateBox(`fish_${id}_${name}`, { width: w, height: h, depth: d }, this.scene);
      m.material = this.mat(hex, sp.glow);
      m.isPickable = false;
      m.isVisible = false;
      return m;
    };
    p = {
      body: box('body', W, H, L * 0.72, sp.body),
      belly: box('belly', W * 0.92, H * 0.35, L * 0.6, sp.belly),
      stripe: box('stripe', W * 1.04, H * 0.18, L * 0.5, sp.stripe),
      head: box('head', W * 0.9, H * 0.8, L * 0.2, sp.body),
      eye: box('eye', W * 1.08, H * 0.18, H * 0.18, '#151515'),
      fin: box('fin', W * 0.3, H * 0.45, L * 0.3, sp.fin),
      tail: box('tail', W * 0.3, H * 1.1, L * 0.22, sp.fin),
    };
    this.src.set(id, p);
    return p;
  }

  /** Modell eines Fischs (Kopf zeigt nach +z) */
  build(id) {
    const sp = FISH[id];
    const [L, H] = sp.size;
    const p = this.parts(id);
    const root = new TransformNode('fish', this.scene);
    const put = (src, x, y, z, parent = root) => {
      const m = src.createInstance('fishPart');
      m.parent = parent;
      m.position.set(x, y, z);
      m.isPickable = false;
      return m;
    };
    put(p.body, 0, 0, 0);
    put(p.belly, 0, -H * 0.36, 0.02);
    put(p.stripe, 0, H * 0.05, 0);
    put(p.head, 0, -H * 0.02, L * 0.44);
    put(p.eye, 0, H * 0.12, L * 0.47);
    put(p.fin, 0, H * 0.6, -L * 0.02);
    const tail = new TransformNode('fishTail', this.scene);
    tail.parent = root;
    tail.position.z = -L * 0.36;
    put(p.tail, 0, 0, -L * 0.11, tail);
    return { root, tail };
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

  /** Schwärme in der Nähe anlegen, ferne entfernen */
  scan(cam) {
    for (const [k, s] of this.schools)
      if (Math.hypot(s.cx - cam.x, s.cz - cam.z) > DROP_R) {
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
    // nur an der Oberfläche (unter Tage gibt es keine Fische zu sehen)
    const deep = (this.game.player?.cover || 0) > 20;
    if (this.scanT <= 0) {
      this.scanT = 1;
      if (!deep) this.scan(cam);
    }
    const px = cam.x,
      pz = cam.z;
    for (const s of this.schools.values()) {
      for (const f of s.fish) {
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
    for (const p of this.src.values()) for (const m of Object.values(p)) m.dispose();
    for (const m of this.mats.values()) m.dispose();
  }
}
