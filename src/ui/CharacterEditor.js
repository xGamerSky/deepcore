/**
 * Charakter-Editor: Aussehen der eigenen Spielfigur gestalten (Startbildschirm und Pausenmenü).
 * Links die drehbare Figur in der Umkleide, daneben Symbol-Reiter, rechts Kacheln mit Vorschaubildern
 * der eigenen Figur und darunter die Farben. Bühne und Vorschaubilder: CharacterStudio.js
 * Gespeichert wird im Profil (look + settings.color); im Spiel gehen Änderungen an alle Mitspieler.
 */
import { LOOK_OPTIONS, LOOK_KEYS, sanitizeLook, randomLook } from '../player/AvatarModel.js';
import { PLAYER_COLORS } from '../core/GameConfig.js';
import { Stage, Studio, renderPortrait, cachedPortrait } from './CharacterStudio.js';

const svg = (inner) => `<svg viewBox="0 0 32 32" aria-hidden="true">${inner}</svg>`;
const ICONS = {
  body: svg('<path fill="#8f9aa8" d="M2 31V20l5-3h18l5 3v11z"/><path fill="#e6ecf3" d="M2 29v-9l5-3h18l5 3v9z"/><path fill="#a9b4c1" d="M8 23h2v6H8zM22 23h2v6h-2zM12 16h8l-4 5z"/><path fill="#a9b4c1" d="M9 3h14v13H9z"/><path fill="#f6f9fc" d="M9 1h14v13H9z"/>'),
  hair: svg('<path fill="#a86f22" d="M4 24V12l4-6h16l4 6v12h-5v-8l-4-2-3 3-3-3-4 2v8z"/><path fill="#f0bd58" d="M4 21V12l4-6h16l4 6v9h-5v-6l-4-2-3 3-3-3-4 2v6z"/><path fill="#ffe0a0" d="M9 8h9v2H9zM7 12h4v2H7z"/>'),
  head: svg('<path fill="#a06a10" d="M2 20h28v5H2z"/><path fill="#f2b521" d="M6 19v-6l5-6h10l5 6v6zM2 19h28v3H2z"/><path fill="#ffdc6b" d="M8 13l4-5h3l-2 10H8z"/><path fill="#c98a12" d="M14 6h4v13h-4z"/>'),
  outfit: svg('<path fill="#8f9aa8" d="M2 11l8-5h12l8 5-4 7-3-2v12H9V16l-3 2z"/><path fill="#e6ecf3" d="M2 10l8-5h12l8 5-4 6-3-2v12H9V14l-3 2z"/><path fill="#a9b4c1" d="M12 5h8l-4 5z"/>'),
  pack: svg('<path fill="#7c4a16" d="M6 10h20v19H6z"/><path fill="#d98a32" d="M6 9l3-3h14l3 3v18H6z"/><path fill="#b56a1f" d="M9 17h14v8H9zM6 12h20v2H6z"/><path fill="#ffd27a" d="M14 16h4v4h-4z"/><path fill="#7c4a16" d="M12 2h8v4h-2V4h-4v2h-2z"/>'),
  pet: svg('<path fill="#a9b4c1" d="M9 28l-1-5 4-6h8l4 6-1 5z"/><path fill="#f3f6fa" d="M9 26l-1-4 4-5h8l4 5-1 4zM3 12h5v6H3zM9 5h5v7H9zM18 5h5v7h-5zM24 12h5v6h-5z"/>'),
};

/** Reiter: Kacheln (mit Bildausschnitt aus CharacterStudio) und Farben; turn = Blickrichtung der Figur */
const CATS = [
  { key: 'body', label: 'Körper', rows: [['build', 'Statur', 'body'], ['skin', 'Hautfarbe'], ['eyes', 'Augenfarbe']], turn: 0.35 },
  { key: 'hair', label: 'Haare', rows: [['hair', 'Frisur', 'hair'], ['beard', 'Bart', 'face'], ['hairColor', 'Haarfarbe']], turn: 0.5, bare: true },
  { key: 'head', label: 'Kopf', rows: [['head', 'Kopfbedeckung', 'hat'], ['headColor', 'Farbe der Kopfbedeckung'], ['glasses', 'Brille', 'face']], turn: 0.4 },
  { key: 'outfit', label: 'Kleidung', rows: [['outfit', 'Kleidung', 'suit'], ['color', 'Spielerfarbe (Hauptfarbe)'], ['color2', 'Zweitfarbe']], turn: 0.35 },
  { key: 'pack', label: 'Rücken', rows: [['pack', 'Rücken', 'back']], turn: Math.PI - 0.6 },
  { key: 'pet', label: 'Begleiter', rows: [['pet', 'Haustier', 'pet']], turn: 0.3 },
];
const NO_HAT = 4;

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

/** Durchgestrichener Kreis für „kein Begleiter“ */
function drawNone(g) {
  g.strokeStyle = 'rgba(200,210,224,.55)';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(88, 84, 38, 0, 7);
  g.moveTo(61, 111);
  g.lineTo(115, 57);
  g.stroke();
}

/** Bild fürs Profil-Feld: gerendertes Porträt, falls schon vorhanden – sonst erst das Pixelbild, das Porträt folgt über onReady */
export function profilePortrait(look, color, onReady) {
  const url = cachedPortrait(look, color);
  if (url) return url;
  setTimeout(() => {
    renderPortrait(look, color)
      .then(onReady)
      .catch((e) => console.warn('[charakter] Porträt nicht möglich', e));
  }, 60);
  return portraitUrl(look, color);
}

/**
 * Editor öffnen.
 * @param {{ ui:any, profile:any, onSave:(look:object, color:string)=>any, onClose?:Function }} opts
 */
export function openCharacterEditor({ ui, profile, onSave, onClose }) {
  let look = sanitizeLook(profile.look);
  let color = PLAYER_COLORS.includes(profile.settings?.color) ? profile.settings.color : PLAYER_COLORS[0];
  let cat = CATS[0];
  let root = null,
    stage = null,
    studio = null,
    queue = [],
    timer = 0;
  const shots = new Map(); // fertige Vorschaubilder: Ausschnitt + Aussehen → Leinwand

  const optionsOf = (name) => (name === 'color' ? PLAYER_COLORS : LOOK_OPTIONS[name]);
  const valueOf = (name) => (name === 'color' ? PLAYER_COLORS.indexOf(color) : look[LOOK_KEYS[name]]);

  /** Aussehen für die Kachel „Option i“ – ohne Teile, die das Gezeigte verdecken */
  const tileLook = (name, i, view) => {
    const l = { ...look, [LOOK_KEYS[name]]: i };
    if (view !== 'pet') l.pt = 0;
    if (view === 'hair' || view === 'face') l.hg = NO_HAT;
    if (view === 'hair') l.gl = 0;
    if (view === 'suit') l.bp = 0;
    return l;
  };

  const rowHtml = ([name, label, view]) => {
    const cur = valueOf(name);
    const items = optionsOf(name).map((o, i) => {
      const on = i === cur;
      return view
        ? `<button class="ce-tile ${on ? 'on' : ''}" data-set="${name}:${i}" aria-pressed="${on}"><canvas width="176" height="176" data-shot="${name}:${i}:${view}"></canvas><span>${o}</span></button>`
        : `<button class="ce-color ${on ? 'on' : ''}" style="--c:${o}" data-set="${name}:${i}" aria-pressed="${on}" aria-label="${label} ${i + 1}"></button>`;
    });
    return `<section class="ce-sec"><h3>${label}</h3><div class="${view ? 'ce-grid' : 'ce-colors'}">${items.join('')}</div></section>`;
  };

  /** Vorschaubilder nacheinander rendern, damit das Fenster flüssig bleibt */
  const work = async () => {
    studio ||= new Studio();
    const mine = studio;
    await mine.ready();
    if (studio !== mine) return; // Fenster inzwischen geschlossen
    timer = 0;
    const job = queue.shift();
    if (!job || !root) return;
    if (job.canvas.isConnected) {
      let img = shots.get(job.key);
      if (!img) {
        img = document.createElement('canvas');
        img.width = img.height = 176;
        if (studio.shoot(job.view, job.look, color)) img.getContext('2d').drawImage(studio.canvas, 0, 0);
        else drawNone(img.getContext('2d'));
        if (shots.size > 160) shots.clear();
        shots.set(job.key, img);
      }
      const g = job.canvas.getContext('2d');
      g.clearRect(0, 0, 176, 176);
      g.drawImage(img, 0, 0);
    }
    if (queue.length) timer = setTimeout(work, 0);
  };
  const refreshShots = () => {
    queue = [...root.querySelectorAll('[data-shot]')].map((canvas) => {
      const [name, i, view] = canvas.dataset.shot.split(':');
      const l = tileLook(name, +i, view);
      return { canvas, view, look: l, key: view === 'pet' ? 'pet' + i : view + JSON.stringify(l) + color };
    });
    if (!timer) timer = setTimeout(work, 0);
  };

  const showFigure = () => stage?.show(cat.bare ? { ...look, hg: NO_HAT } : look, color);

  const drawOptions = () => {
    const el = root.querySelector('.ce-options');
    el.innerHTML = cat.rows.map(rowHtml).join('') + (cat.bare && look.hg !== NO_HAT ? '<p class="ce-note">Zum Aussuchen ist die Kopfbedeckung kurz abgenommen.</p>' : '') + (cat.key === 'outfit' ? '<p class="ce-note">Ist die Spielerfarbe in einer Welt schon vergeben, bekommst du dort eine freie.</p>' : '');
    refreshShots();
  };
  const openCat = (key) => {
    cat = CATS.find((c) => c.key === key) || cat;
    for (const b of root.querySelectorAll('[data-cat]')) {
      b.classList.toggle('on', b.dataset.cat === cat.key);
      b.setAttribute('aria-pressed', b.dataset.cat === cat.key);
    }
    root.querySelector('.ce-options').scrollTop = 0;
    drawOptions();
    showFigure();
    stage?.turn(cat.turn);
  };
  const set = (arg) => {
    const [name, i] = arg.split(':');
    if (+i === valueOf(name)) return;
    if (name === 'color') color = PLAYER_COLORS[+i] || color;
    else {
      look = { ...look, [LOOK_KEYS[name]]: +i };
      if (name === 'pet') delete look.tp; // statt des gezähmten Tiers wieder ein Haustier
    }
    for (const b of root.querySelectorAll(`[data-set^="${name}:"]`)) {
      b.classList.toggle('on', b.dataset.set === arg);
      b.setAttribute('aria-pressed', b.dataset.set === arg);
    }
    showFigure();
    refreshShots();
  };

  const stop = () => {
    clearTimeout(timer);
    queue = [];
    timer = 0;
    stage?.dispose();
    studio?.dispose();
    stage = studio = root = null;
  };

  ui.openPanel({
    key: 'character',
    title: 'Charakter gestalten',
    icon: ICONS.body,
    cls: 'char-editor',
    render: () => `<div class="ce-wrap">
        <div class="ce-stage">
          <canvas id="ceCanvas" title="Ziehen zum Drehen"></canvas>
          <div class="ce-tools"><button class="small" data-act="turn" data-arg="-1" title="Nach links drehen">↺</button><button class="small" data-act="random">🎲 Zufällig</button><button class="small" data-act="swing">⛏ Schwingen</button><button class="small" data-act="turn" data-arg="1" title="Nach rechts drehen">↻</button></div>
        </div>
        <nav class="ce-tabs">${CATS.map((c) => `<button class="ce-tab" data-cat="${c.key}" title="${c.label}" aria-label="${c.label}">${ICONS[c.key]}</button>`).join('')}</nav>
        <div class="ce-options"></div>
      </div>`,
    footer: () => '<button data-act="cancel">Abbrechen</button><button class="primary" data-act="save">✔ Speichern</button>',
    afterRender: (el) => {
      stop(); // Fenster wurde neu gezeichnet -> neue Leinwand
      root = el.querySelector('.char-editor');
      root.querySelector('.ce-wrap').addEventListener('click', (e) => {
        const b = e.target.closest('[data-set],[data-cat]');
        if (b?.dataset.set) set(b.dataset.set);
        else if (b) openCat(b.dataset.cat);
      });
      stage = new Stage(root.querySelector('#ceCanvas'));
      openCat(cat.key);
    },
    actions: {
      random: () => {
        look = { ...randomLook(), pt: look.pt, ...(look.tp ? { tp: look.tp } : {}) };
        drawOptions();
        showFigure();
      },
      swing: () => stage?.hit(),
      turn: (d) => stage?.turn((stage.goal ?? stage.yaw) - d * (Math.PI / 4)),
      cancel: () => ui.closePanel(),
      save: async () => {
        await onSave(look, color);
        ui.closePanel();
      },
    },
    onClose: () => {
      stop();
      onClose?.();
    },
  });
}
