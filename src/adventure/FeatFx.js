/** Bild und Ton der erlernten Fähigkeiten (Talents.js). c: AdventureClient */
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';

const ROCKS = ['#3b3630', '#48423a', '#2f2b27', '#534c43'];

/** Was ein Spieler sieht und hört, sobald die Fähigkeit beginnt; p: seine Stelle */
export function featFx(c, p, key) {
  const near = c.near(p.x, p.z),
    dust = (color, n, r) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283;
        c.g.effects.burst(p.x + Math.sin(a) * r, p.y + 0.2, p.z + Math.cos(a) * r, color, 2, 0.5);
      }
    };
  switch (key) {
    case 'dash':
      c.sweep(p, 2.6, '#dff1ff', 0.3);
      dust('#cfe8ff', 8, 1.2);
      return c.sfx('dash', near);
    case 'guard':
      for (let i = 0; i < 3; i++) c.sweep(p, 2.1, i & 1 ? '#8fc8ff' : '#e6f5ff', 0.55, i * 2.094);
      c.ring(p.x, p.y, p.z, 2.4, '#bfe6ff', 0.5);
      return c.sfx('clang', near);
    case 'leap':
      dust('#c9a878', 10, 0.9);
      return c.sfx('swish', near);
    case 'rift':
      c.sfx('slam', near);
      if (near) c.kick = Math.max(c.kick || 0, near * 0.04);
      return;
    case 'vault':
      dust('#bfeaff', 8, 0.8);
      return c.sfx('dash', near);
    case 'pierce':
      c.flare(p.x, p.y + 1.3, p.z, '#ffe9a0', 2.2, 0.25, 0.8);
      return c.sfx('crit', near);
    case 'nova':
      return c.sfx('magic', near);
    case 'chain':
      return c.sfx('break', near * 0.8);
    case 'mark':
    case 'smoke':
      return c.sfx('swish', near);
  }
}

/** gezackter Blitz von a nach b; small: Funken */
export function bolt(c, a, b, small) {
  // der eigene Blitz kommt aus der Hand, nicht aus den Augen
  const me = c.g.player,
    own = Math.hypot(a[0] - me.pos.x, a[2] - me.pos.z) < 0.8;
  if (own) a = [me.pos.x + Math.sin(me.yaw) * 1.1 + Math.cos(me.yaw) * 0.4, me.pos.y + 1.25, me.pos.z + Math.cos(me.yaw) * 1.1 - Math.sin(me.yaw) * 0.4];
  const A = new Vector3(...a),
    d = new Vector3(...b).subtract(A),
    n = Math.max(3, Math.round(d.length() / 0.9)),
    wild = small ? 0.16 : 0.34;
  for (let k = 0; k < (small ? 1 : 2); k++) {
    const path = Array.from({ length: n + 1 }, (_, i) => {
      const j = i && i < n ? wild : 0;
      return A.add(d.scale(i / n)).addInPlaceFromFloats((Math.random() - 0.5) * 2 * j, (Math.random() - 0.5) * 2 * j, (Math.random() - 0.5) * 2 * j);
    });
    c.fly(MeshBuilder.CreateTube('advZap', { path, radiusFunction: (i) => (small ? 0.022 : k ? 0.026 : 0.045) * (own ? Math.min(1, 0.15 + i * 0.28) : 1), tessellation: 5 }, c.g.scene), k ? '#8fc4ff' : '#f2f8ff', small ? 0.16 : 0.24, (m, f) => (m.visibility = 1 - f * f));
  }
  c.flare(...b, '#7ab8ff', small ? 1 : 2.4, 0.26, 0.5);
  c.sfx('crit', c.near(b[0], b[2]) * (small ? 0.35 : 0.6));
}

/** dunkler, weicher Rauch: deckt ab, statt zu leuchten */
function puff(c, x, y, z, color, size, life, up) {
  const m = c.glow(color, size);
  const key = 'puff' + color;
  if (!c.mats[key]) {
    c.mats[key] = m.material.clone('adv_' + key);
    c.mats[key].alphaMode = 2;
    c.mats[key].opacityTexture = c.soft; // die Kopie hätte ein leeres Bild
  }
  m.material = c.mats[key];
  const turn = Math.random() * 6.283;
  c.fly(m, null, life, (q, f) => {
    q.position.set(x + Math.sin(turn) * f * 0.6, y + up * f, z + Math.cos(turn) * f * 0.6);
    q.scaling.setAll(0.6 + Math.min(1, f * 5) * 0.5 + f * 0.3);
    q.visibility = 0.85 * Math.min(1, f * 9) * (1 - f) ** 0.7;
  });
}
export function smoke(c, x, y, z, time) {
  const own = Math.hypot(x - c.g.player.pos.x, z - c.g.player.pos.z) < 3;
  for (let i = 0; i < 26; i++) {
    // um einen selbst herum bleibt die Mitte frei, sonst sähe man nichts mehr
    const a = Math.random() * 6.283,
      r = (own ? 1.9 : 0.3) + Math.random() * 2;
    puff(c, x + Math.sin(a) * r, y + 0.3 + Math.random() * 1.2, z + Math.cos(a) * r, i & 1 ? '#6b7080' : '#8b90a0', 1.6 + Math.random() * 1.4, time * (0.35 + Math.random() * 0.45), 0.7);
  }
  c.sfx('dash', c.near(x, z));
}

/** Todesmal: ein Zeichen, das über dem Gegner schwebt, bis es sich entlädt */
export function markOn(c, id, time) {
  const a = MeshBuilder.CreateTorus('advMark', { diameter: 0.7, thickness: 0.07, tessellation: 24 }, c.g.scene),
    b = MeshBuilder.CreatePolyhedron('advMark', { type: 1, size: 0.14 }, c.g.scene),
    g = c.glow('#b04aff', 1.7);
  for (const m of [b, g]) m.parent = a;
  b.material = c.mat('#f0d8ff', true);
  c.fly(a, '#c86aff', time, (m, f) => {
    const v = c.mobs.get(id);
    m.setEnabled(!!v && !v.dead);
    if (!v) return;
    m.position.set(v.x, v.y + v.height + 0.75, v.z);
    m.rotation.set(Math.PI / 2, f * time * 2.4, 0);
    m.scaling.setAll(1 + Math.sin(f * time * 6) * 0.08);
  });
  const v = c.mobs.get(id);
  if (v) c.sfx('magic', c.near(v.x, v.z));
}

/** Einschläge der neuen Fähigkeiten; true: hier erledigt */
export function featBlast(c, x, y, z, r, kind) {
  const near = c.near(x, z),
    fx = c.g.effects,
    /** Zacken aus Eis (ice) oder Felsbrocken, die aus dem Boden schießen und wieder versinken */
    spikes = (n, high, wide, life, ice) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + Math.random() * 0.5,
          q = r * (ice ? 0.62 + Math.random() * 0.36 : 0.25 + Math.random() * 0.6),
          h = high * (0.6 + Math.random() * 0.7),
          lean = 0.2 + Math.random() * 0.3,
          size = wide * (0.7 + Math.random() * 0.6),
          turn = Math.random() * 3;
        const m = ice ? MeshBuilder.CreateCylinder('advSpike', { height: h, diameterTop: 0, diameterBottom: size, tessellation: 4 }, c.g.scene) : MeshBuilder.CreateBox('advRock', { width: size, height: h, depth: size * 0.8 }, c.g.scene);
        m.material = ice ? c.mat(i % 3 ? '#8fd4ff' : '#d9f3ff', true) : c.mat(ROCKS[i % ROCKS.length], false);
        c.fly(m, null, life * (0.8 + Math.random() * 0.4), (o, f) => {
          const k = Math.min(1, f * 7) * (f > 0.7 ? 1 - (f - 0.7) / 0.3 : 1);
          o.position.set(x + Math.sin(a) * q, y - 0.35 + h * (k - 0.5), z + Math.cos(a) * q);
          o.rotation.set(Math.cos(a) * lean, ice ? 0 : turn, -Math.sin(a) * lean);
          if (ice) o.visibility = 0.82;
        });
      }
    };
  if (kind === 'ice') {
    c.ring(x, y - 0.3, z, r, '#dff6ff', 0.5);
    c.ring(x, y - 0.3, z, r * 0.7, '#7fd0ff', 0.4);
    spikes(20, 1.3, 0.34, 1.1, true);
    for (let i = 0; i < 12; i++) {
      // kalter Hauch am Rand, nicht vor den Augen
      const a = (i / 12) * 6.283;
      c.flare(x + Math.sin(a) * r * 0.85, y, z + Math.cos(a) * r * 0.85, '#3f9fe0', 1.7, 0.5, 0.5);
    }
    c.sfx('break', near * 0.9);
  } else if (kind === 'quake') {
    c.ring(x, y - 0.2, z, r, '#ffcf8a', 0.45);
    c.ring(x, y - 0.2, z, r * 0.6, '#fff0c8', 0.35);
    spikes(11, 0.75, 0.55, 0.8, false);
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * 6.283,
        q = Math.sqrt(Math.random()) * r;
      fx.burst(x + Math.sin(a) * q, y + 0.2, z + Math.cos(a) * q, i & 1 ? '#c9a878' : '#8a7a68', 2, 0.6);
    }
    c.sfx('boom', near);
    c.kick = Math.max(c.kick || 0, near * 0.07);
  } else if (kind === 'rift') {
    // direkt vor den Füßen bleiben die Brocken flach, sonst sieht man nichts mehr
    const me = c.g.player.pos,
      low = Math.min(1, 0.22 + Math.max(0, Math.hypot(x - me.x, z - me.z) - 1.5) * 0.16);
    spikes(low < 0.6 ? 5 : 8, 1.15 * low, 0.5 * Math.sqrt(low), 0.9, false);
    c.flare(x, y - 0.2, z, '#ff7a2a', r * 1.1, 0.35, 0.3);
    fx.burst(x, y + 0.3, z, '#c9a878', 7, 0.9);
    c.sfx('slam', near * 0.7);
    c.kick = Math.max(c.kick || 0, near * 0.03);
  } else if (kind === 'mark') {
    c.ring(x, y, z, r, '#d48aff', 0.45);
    c.flare(x, y, z, '#a03aff', r * 2.2, 0.4, 0.5);
    c.flare(x, y, z, '#f4e0ff', r * 1.1, 0.25, 0.4);
    fx.burst(x, y, z, '#d48aff', 16, 1.4);
    c.sfx('boom', near * 0.8);
  } else return false;
  return true;
}
