/**
 * Charakter-Editor: Aussehen der eigenen Spielfigur gestalten (Startbildschirm und Pausenmenü).
 * Links eine drehbare 3D-Vorschau (eigene kleine Babylon-Engine), rechts die Auswahl.
 * Gespeichert wird im Profil (look + settings.color); im Spiel gehen Änderungen an alle Mitspieler.
 */
import { Engine, Scene, FreeCamera, HemisphericLight, DirectionalLight, Vector3, Color3, Color4, MeshBuilder, StandardMaterial } from '../core/babylon.js';
import { LOOK_OPTIONS, LOOK_KEYS, sanitizeLook, randomLook, buildAvatar, animateAvatar } from '../player/AvatarModel.js';
import { PLAYER_COLORS } from '../core/GameConfig.js';

const GROUPS = [
  ['Körper', [['build', 'Statur'], ['skin', 'Hautfarbe'], ['eyes', 'Augenfarbe']]],
  ['Haare', [['hair', 'Frisur'], ['hairColor', 'Haarfarbe'], ['beard', 'Bart']]],
  ['Kopf', [['head', 'Kopfbedeckung'], ['headColor', 'Farbe der Kopfbedeckung'], ['glasses', 'Brille']]],
  ['Kleidung', [['outfit', 'Kleidung'], ['color', 'Spielerfarbe (Hauptfarbe)'], ['color2', 'Zweitfarbe'], ['pack', 'Rücken']]],
  ['Begleiter', [['pet', 'Haustier']]],
];
const isColor = (name) => name === 'color' || /^#/.test(LOOK_OPTIONS[name]?.[0] || '');

/** Kleines Pixel-Porträt (Kopf von vorn) als Bild-URL – für das Profil-Feld im Hauptmenü */
export function portraitUrl(lookRaw, colorHex = '#ffb347', size = 96) {
  const L = sanitizeLook(lookRaw);
  const O = LOOK_OPTIONS;
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  const px = (col, x, y, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  const skin = O.skin[L.sk],
    hair = O.hairColor[L.hc],
    hat = O.headColor[L.gc];
  px(colorHex, 2, 14, 12, 2); // Schultern
  if (L.of === 0) px('#00000022', 5, 14, 6, 2);
  px(skin, 3, 4, 10, 10);
  if (L.h === 2) px(hair, 2, 5, 1, 8), px(hair, 13, 5, 1, 8);
  if (L.h >= 1 && L.h !== 4) px(hair, 3, 4, 10, 2);
  if (L.h === 5) px(hair, 2, 3, 12, 3);
  // Augen, Brauen, Mund
  px('#f5f5f0', 5, 8, 2, 2), px('#f5f5f0', 9, 8, 2, 2);
  px(O.eyes[L.ey], 6, 8, 1, 2), px(O.eyes[L.ey], 9, 8, 1, 2);
  px(hair, 5, 7, 2, 1), px(hair, 9, 7, 2, 1);
  px('#8a3b32', 7, 12, 2, 1);
  if (L.bd === 1) px(hair, 6, 11, 4, 1);
  if (L.bd === 2) px(hair, 3, 11, 10, 3), px('#8a3b32', 7, 12, 2, 1);
  if (L.bd === 3) px(hair, 7, 12, 2, 2), px(hair, 6, 11, 4, 1);
  if (L.gl === 1) px('#2b2f36', 3, 8, 10, 1), px('#ffb74d', 5, 7, 2, 2), px('#ffb74d', 9, 7, 2, 2);
  if (L.gl === 2) g.strokeStyle = '#2b2f36', g.lineWidth = 0.5, g.strokeRect(4.75, 7.75, 2.5, 2.5), g.strokeRect(8.75, 7.75, 2.5, 2.5);
  if (L.hg <= 1) {
    px(hat, 2, 1, 12, 4);
    px(hat, 1, 4, 14, 1);
    if (L.hg === 0) px('#2b2f36', 6, 2, 4, 2), px('#fff1b0', 7, 2, 2, 2);
  } else if (L.hg === 2) px(hat, 3, 1, 10, 4), px('#00000033', 3, 4, 10, 1);
  else if (L.hg === 3) px(hat, 3, 2, 10, 3), px(hat, 4, 5, 8, 1);
  else if (L.h === 4) px(hair, 7, 1, 2, 4);
  const out = document.createElement('canvas');
  out.width = out.height = size;
  const o = out.getContext('2d');
  o.imageSmoothingEnabled = false;
  o.drawImage(c, 0, 0, size, size);
  return out.toDataURL();
}

/**
 * Editor öffnen.
 * @param {{ ui:any, profile:any, onSave:(look:object, color:string)=>any, onClose?:Function }} opts
 */
export function openCharacterEditor({ ui, profile, onSave, onClose }) {
  let look = sanitizeLook(profile.look);
  let color = PLAYER_COLORS.includes(profile.settings?.color) ? profile.settings.color : PLAYER_COLORS[0];
  let engine = null,
    scene = null,
    av = null,
    yaw = 0.5,
    dragging = false,
    spin = true,
    lastX = 0,
    t = 0,
    swing = 0;

  const valueOf = (name) => (name === 'color' ? PLAYER_COLORS.indexOf(color) : look[LOOK_KEYS[name]]);
  const optionsOf = (name) => (name === 'color' ? PLAYER_COLORS : LOOK_OPTIONS[name]);
  const rowHtml = ([name, label]) => {
    const opts = optionsOf(name);
    const cur = valueOf(name);
    const btns = isColor(name)
      ? `<div class="color-pick">${opts.map((c, i) => `<button class="swatch ${i === cur ? 'on' : ''}" style="background:${c}" data-act="set" data-arg="${name}:${i}" title="${c}"></button>`).join('')}</div>`
      : `<div class="ce-opts">${opts.map((o, i) => `<button class="small ${i === cur ? 'primary' : ''}" data-act="set" data-arg="${name}:${i}">${o}</button>`).join('')}</div>`;
    return `<div class="ce-row" data-row="${name}"><div class="ce-label">${label}</div>${btns}</div>`;
  };

  const rebuild = () => {
    if (!scene) return;
    av?.dispose();
    av = buildAvatar(scene, look, color, 'preview');
    av.setToolColor('#cfd8e3');
  };

  const startPreview = (root) => {
    const canvas = root.querySelector('#ceCanvas');
    if (!canvas || canvas === curCanvas) return;
    stopPreview(); // Panel wurde neu gezeichnet -> neue Leinwand
    curCanvas = canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    engine = new Engine(canvas, true, { preserveDrawingBuffer: false, alpha: true }, false);
    scene = new Scene(engine);
    scene.clearColor = new Color4(0, 0, 0, 0);
    const cam = new FreeCamera('ceCam', new Vector3(0, 1.25, 3.4), scene);
    cam.setTarget(new Vector3(0, 1.0, 0));
    cam.fov = 0.7;
    const hemi = new HemisphericLight('ceHemi', new Vector3(0.2, 1, 0.3), scene);
    hemi.intensity = 0.75;
    hemi.groundColor = new Color3(0.25, 0.22, 0.28);
    const sun = new DirectionalLight('ceSun', new Vector3(-0.5, -0.8, -0.6), scene);
    sun.intensity = 0.75;
    // Sockel: Grasblock
    const base = MeshBuilder.CreateCylinder('ceBase', { diameter: 1.5, height: 0.14, tessellation: 40 }, scene);
    base.position.y = -0.07;
    const bm = new StandardMaterial('ceBaseMat', scene);
    bm.diffuseColor = Color3.FromHexString('#4f8a3c');
    bm.specularColor = Color3.Black();
    base.material = bm;
    rebuild();
    engine.runRenderLoop(() => {
      const dt = Math.min(0.05, engine.getDeltaTime() / 1000);
      t += dt;
      if (spin && !dragging) yaw += dt * 0.5;
      if (av) {
        av.root.rotation.y = yaw;
        swing = Math.max(0, swing - dt);
        const arm = swing > 0 ? -0.6 + Math.sin((1 - swing) * 14) * 0.7 : -0.25 + Math.sin(t * 1.6) * 0.04;
        animateAvatar(av, 0, 0, arm, Math.sin(t * 0.7) * 0.06);
        av.root.position.y = Math.sin(t * 2) * 0.006;
      }
      scene.render();
    });
    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      spin = false;
      lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    });
    canvas.addEventListener('pointerup', () => (dragging = false));
    canvas.addEventListener('dblclick', () => (swing = 1));
  };

  const stopPreview = () => {
    if (!engine) return;
    engine.stopRenderLoop();
    av?.dispose();
    scene.dispose();
    engine.dispose();
    engine = scene = av = null;
    curCanvas = null;
  };

  /** Nur die betroffene Zeile neu zeichnen – die Vorschau-Leinwand bleibt bestehen */
  const refreshRows = (root, names) => {
    for (const name of names) {
      const row = root.querySelector(`[data-row="${name}"]`);
      if (!row) continue;
      const label = GROUPS.flatMap((g) => g[1]).find((r) => r[0] === name);
      row.outerHTML = rowHtml(label);
      root.querySelector(`[data-row="${name}"]`).querySelectorAll('[data-act="set"]').forEach((b) => b.addEventListener('click', () => set(b.dataset.arg)));
    }
  };

  let rootEl = null,
    curCanvas = null;
  const set = (arg) => {
    const [name, i] = String(arg).split(':');
    const v = +i;
    if (name === 'color') color = PLAYER_COLORS[v] || color;
    else if (LOOK_KEYS[name] && Number.isInteger(v)) look = { ...look, [LOOK_KEYS[name]]: v };
    rebuild();
    if (rootEl) refreshRows(rootEl, [name]);
  };

  ui.openPanel({
    key: 'character',
    title: '🧑‍🚀 Charakter gestalten',
    cls: 'char-editor',
    render: () => `<div class="ce-wrap">
        <div class="ce-preview">
          <canvas id="ceCanvas"></canvas>
          <div class="ce-hint muted small-note">Ziehen zum Drehen · Doppelklick: Schwung</div>
          <div class="row" style="gap:6px;justify-content:center"><button class="small" data-act="random">🎲 Zufällig</button><button class="small" data-act="swing">⛏ Schwingen</button></div>
        </div>
        <div class="ce-options">${GROUPS.map(([title, rows]) => `<div class="section-title">${title}</div>${rows.map(rowHtml).join('')}`).join('')}
          <div class="muted small-note" style="margin-top:10px">Mitspieler sehen deine Figur so. Ist die Spielerfarbe in einer Welt schon vergeben, bekommst du dort eine freie.</div>
        </div>
      </div>`,
    footer: () => '<button data-act="cancel">Abbrechen</button><button class="primary" data-act="save">✔ Speichern</button>',
    afterRender: (root) => {
      rootEl = root;
      startPreview(root);
    },
    actions: {
      set,
      random: () => {
        look = randomLook();
        rebuild();
        if (rootEl) refreshRows(rootEl, GROUPS.flatMap((g) => g[1].map((r) => r[0])).filter((n) => n !== 'color'));
      },
      swing: () => (swing = 1),
      cancel: () => ui.closePanel(),
      save: async () => {
        await onSave(look, color);
        ui.closePanel();
      },
    },
    onClose: () => {
      stopPreview();
      onClose?.();
    },
  });
}
