/**
 * Flug im Weltall, wie ihn die Crew durch die Kabinenfenster sieht (nur auf dem eigenen Rechner).
 *
 * Während des Flugs rendert die Kamera nur die Ebene SPACE_LAYER: Sternenhimmel, der kleiner werdende
 * Heimatplanet unten, vorbeiziehende Sterne, die Sonne und der näherkommende Zielplanet. Die Kabine selbst
 * liegt auf allen Ebenen und bleibt sichtbar. Ein heller Schleier deckt die Übergänge (Wolkendecke) ab.
 */
import { MeshBuilder, StandardMaterial, Color3, DynamicTexture, Mesh, TransformNode, Vector3 } from '../core/babylon.js';
import { planetByKey } from '../progression/PlanetManager.js';

export const SPACE_LAYER = 0x10000000;
const NORMAL_LAYER = 0x0fffffff;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Zufallszahlen mit festem Startwert (gleicher Himmel bei jedem Flug) */
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function unlitMat(scene, name, hex) {
  const m = new StandardMaterial(name, scene);
  m.disableLighting = true;
  m.diffuseColor = Color3.Black();
  m.specularColor = Color3.Black();
  if (hex) m.emissiveColor = Color3.FromHexString(hex);
  m.fogEnabled = false;
  return m;
}

/** Sternenhimmel mit Nebelschleiern */
function starTexture(scene) {
  const W = 2048,
    H = 1024;
  const t = new DynamicTexture('spaceStars', { width: W, height: H }, scene, true);
  const c = t.getContext();
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#03050d');
  g.addColorStop(0.5, '#070d1f');
  g.addColorStop(1, '#03050d');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const R = rng(7);
  for (const [hue, n] of [['rgba(120,90,255,', 7], ['rgba(40,160,255,', 6], ['rgba(255,90,170,', 3]])
    for (let i = 0; i < n; i++) {
      const x = R() * W,
        y = H * (0.25 + R() * 0.5),
        r = 120 + R() * 260;
      const ng = c.createRadialGradient(x, y, 0, x, y, r);
      ng.addColorStop(0, hue + '0.16)');
      ng.addColorStop(1, hue + '0)');
      c.fillStyle = ng;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  for (let i = 0; i < 2600; i++) {
    const x = R() * W,
      y = R() * H,
      b = R();
    const s = b > 0.985 ? 3 : b > 0.9 ? 2 : 1;
    const tint = R();
    c.fillStyle = tint < 0.15 ? '#ffd9a8' : tint < 0.3 ? '#a8d8ff' : '#ffffff';
    c.globalAlpha = 0.35 + b * 0.65;
    c.fillRect(x, y, s, s);
  }
  c.globalAlpha = 1;
  t.update();
  return t;
}

/** Planetenoberfläche: Grundfarbe mit Flecken, Wolkenbändern und etwas Glanz */
function planetTexture(scene, key) {
  const p = planetByKey(key);
  const W = 512,
    H = 256;
  const t = new DynamicTexture('planet_' + key, { width: W, height: H }, scene, true);
  const c = t.getContext();
  const base = Color3.FromHexString(p.color || '#5fa84a');
  const col = (k, a = 1) => `rgba(${(base.r * 255 * k) | 0},${(base.g * 255 * k) | 0},${(base.b * 255 * k) | 0},${a})`;
  c.fillStyle = col(0.75);
  c.fillRect(0, 0, W, H);
  const R = rng(key.length * 31 + 3);
  for (let i = 0; i < 140; i++) {
    const x = R() * W,
      y = R() * H,
      r = 8 + R() * 40;
    c.fillStyle = col(0.45 + R() * 0.8, 0.5);
    c.beginPath();
    c.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2);
    c.fill();
  }
  if (key === 'terra') {
    // Ozeane
    for (let i = 0; i < 18; i++) {
      c.fillStyle = 'rgba(40,110,190,0.85)';
      c.beginPath();
      c.ellipse(R() * W, R() * H, 30 + R() * 60, 18 + R() * 30, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 40; i++) c.fillRect(R() * W, R() * H, 30 + R() * 90, 3 + R() * 5);
  t.update();
  return t;
}

export class RocketFlight {
  constructor(game) {
    this.game = game;
    this.root = null;
    this.veil = null;
    this.active = false;
    this.planets = {};
  }

  build() {
    const scene = this.game.scene;
    this.root = new TransformNode('spaceRoot', scene);
    const sky = MeshBuilder.CreateSphere('spaceSky', { diameter: 1400, segments: 20, sideOrientation: Mesh.BACKSIDE }, scene);
    const sm = unlitMat(scene, 'spaceSkyMat');
    sm.emissiveTexture = starTexture(scene);
    sm.backFaceCulling = false;
    sky.material = sm;
    sky.parent = this.root;
    this.sun = MeshBuilder.CreateSphere('spaceSun', { diameter: 46, segments: 12 }, scene);
    this.sun.material = unlitMat(scene, 'spaceSunMat', '#fff1c2');
    this.sun.parent = this.root;
    this.sun.position.set(380, 220, -420);
    const halo = MeshBuilder.CreateSphere('spaceSunHalo', { diameter: 90, segments: 12 }, scene);
    halo.material = unlitMat(scene, 'spaceHaloMat', '#ffb85a');
    halo.material.alpha = 0.18;
    halo.parent = this.sun;
    // vorbeiziehende Sterne (Lichtstreifen)
    const sm2 = unlitMat(scene, 'spaceStreakMat', '#cfeaff');
    const base = MeshBuilder.CreateBox('spaceStreak', { width: 0.05, height: 1, depth: 0.05 }, scene);
    base.material = sm2;
    base.parent = this.root;
    const R = rng(11);
    this.streaks = [base];
    for (let i = 1; i < 140; i++) {
      const s = base.createInstance('spaceStreak' + i);
      s.parent = this.root;
      this.streaks.push(s);
    }
    for (const s of this.streaks) {
      const a = R() * Math.PI * 2,
        r = 4.5 + R() * 45;
      s.position.set(Math.cos(a) * r, -60 + R() * 120, Math.sin(a) * r);
    }
    for (const m of this.root.getChildMeshes(false)) {
      m.layerMask = SPACE_LAYER;
      m.isPickable = false;
    }
    this.root.setEnabled(false);
  }

  /** Planet (mit Atmosphärenschimmer) für einen Planetenschlüssel, einmal gebaut */
  planet(key) {
    if (this.planets[key]) return this.planets[key];
    const scene = this.game.scene;
    const p = MeshBuilder.CreateSphere('spacePlanet_' + key, { diameter: 2, segments: 32 }, scene);
    const m = unlitMat(scene, 'spacePlanetMat_' + key);
    m.emissiveTexture = planetTexture(scene, key);
    p.material = m;
    const atm = MeshBuilder.CreateSphere('spaceAtm_' + key, { diameter: 2.08, segments: 24 }, scene);
    const sky = planetByKey(key).sky || [1, 1, 1];
    atm.material = unlitMat(scene, 'spaceAtmMat_' + key);
    atm.material.emissiveColor = new Color3(0.45 * sky[0], 0.7 * sky[1], 1.0 * sky[2]);
    atm.material.alpha = 0.22;
    atm.parent = p;
    p.parent = this.root;
    for (const x of [p, atm]) {
      x.layerMask = SPACE_LAYER;
      x.isPickable = false;
    }
    p.setEnabled(false);
    return (this.planets[key] = p);
  }

  /** heller Schleier über dem ganzen Bild (Wolkendecke, Übergänge) */
  setVeil(a) {
    if (!this.veil) {
      this.veil = document.createElement('div');
      this.veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:29;background:radial-gradient(circle at 50% 45%,#ffffff 0%,#d8f1ff 55%,#9fd4f5 100%);opacity:0';
      document.body.appendChild(this.veil);
    }
    this.veil.style.opacity = a.toFixed(3);
  }

  /** Weltall ein/aus: die Kamera sieht dann nur noch Weltall und Kabine */
  setSpace(on) {
    if (on && !this.root) this.build();
    if (this.active === on) return;
    this.active = on;
    this.root?.setEnabled(on);
    const cam = this.game.scene?.activeCamera;
    if (cam) cam.layerMask = on ? SPACE_LAYER : NORMAL_LAYER;
    if (!on) for (const p of Object.values(this.planets)) p.setEnabled(false);
  }

  /**
   * Ein Bild des Flugs. mode 'up': t = Sekunden seit dem Abheben (from → to), dauert bis total.
   * mode 'down': t = Sekunden seit Beginn der Landung auf 'to'. look: Richtung des Zielplaneten (Gierwinkel), eye: Mitte der Kabine.
   */
  update(mode, t, { from, to, total, spaceAt, look, eye }) {
    let veil = 0,
      space = false;
    if (mode === 'up') {
      veil = clamp01((t - (spaceAt - 1.6)) / 1.4) * (1 - clamp01((t - spaceAt) / 1.2));
      if (t >= spaceAt) space = true;
      veil = Math.max(veil, clamp01((t - (total - 0.9)) / 0.8));
    } else {
      space = t < 1.4;
      veil = t < 1.4 ? Math.max(clamp01(1 - t / 0.6), clamp01((t - 0.9) / 0.5)) : clamp01(1 - (t - 1.4) / 0.9);
    }
    this.setVeil(veil);
    this.setSpace(space);
    if (!space) return;
    this.root.position.set(eye[0], eye[1], eye[2]);
    const fx = Math.sin(look),
      fz = Math.cos(look);
    // Sterne ziehen vorbei: beim Abflug nach unten, bei der Landung nach oben
    const k = mode === 'up' ? t - spaceAt : 1.4 - t;
    const speed = (mode === 'up' ? 1 : -1) * (45 + 30 * Math.max(0, k));
    const dt = Math.min(0.05, this.game.engine.getDeltaTime() / 1000);
    for (const s of this.streaks) {
      s.position.y -= speed * dt;
      if (s.position.y < -60) s.position.y += 120;
      if (s.position.y > 60) s.position.y -= 120;
      s.scaling.y = 1 + Math.abs(speed) * 0.05;
    }
    if (mode === 'up') {
      // Heimatplanet unten wird kleiner, der Zielplanet vor dem Seitenfenster wächst
      const home = this.planet(from);
      home.setEnabled(true);
      home.scaling.setAll(380);
      home.position.set(0, -420 - 40 * (t - spaceAt), 0);
      home.rotation.y = t * 0.02;
      const dest = this.planet(to);
      const q = clamp01((t - spaceAt - 2.5) / Math.max(1, total - spaceAt - 3.2));
      dest.setEnabled(q > 0);
      const d = 640 - 390 * q,
        r = 25 + 175 * q * q;
      dest.scaling.setAll(r);
      dest.position.set(fx * d, 40 - 30 * q, fz * d);
      dest.rotation.y = -t * 0.03;
    } else {
      // kurz vor dem Eintritt: der Zielplanet füllt die untere Hälfte des Blicks
      const dest = this.planet(to);
      dest.setEnabled(true);
      dest.scaling.setAll(380);
      dest.position.set(0, -395 + 25 * t, 0);
      if (this.planets[from] && from !== to) this.planets[from].setEnabled(false);
    }
  }

  stop() {
    this.setVeil(0);
    this.setSpace(false);
  }

  dispose() {
    this.stop();
    this.veil?.remove();
    this.veil = null;
    this.root?.dispose(false, true);
    for (const p of Object.values(this.planets)) p.dispose(false, true);
    this.planets = {};
    this.root = null;
  }
}
