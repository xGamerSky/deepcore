/**
 * Einstellungen nach Entwurf B (vom Nutzer gewählt): sieben Bereiche als große Reiter, darunter Kacheln in zwei Spalten.
 *
 * Neue Einstellung: Eintrag in items() ergänzen. Bereich, Suche, Zurücksetzen und Darstellung ergeben sich daraus.
 *   cat Bereich · name · desc kurze Erklärung (passt sich gern dem Wert an) · words weitere Suchwörter
 *   keys gespeicherte Werte, die „Zurücksetzen“ löscht · wide über beide Spalten
 *   Bedienelement: seg (Auswahl) | on (Schalter) | range (Regler) | html (frei)
 */
import { GameConfig, QUALITY, VIEW_RANGES, PLAYER_COLORS, DEFAULT_VOLUME, DEFAULT_MUSIC } from '../core/GameConfig.js';
import { ACTIONS, ACTION_BY_ID, RESERVED, keyFor, keyLabel, conflicts } from '../core/KeyBindings.js';
import { LANGUAGES, language, setLanguage, tr } from '../core/i18n.js';
import { escapeHtml } from '../core/util.js';
import { UI_SIZES, UI_COLORS, canZoom, uiZoom } from './Display.js';
import { SHOP_THEMES, unlockedLevel, themeIndex, unifiedShop } from './ShopUI.js';
import { openCharacterEditor, profilePortrait } from './CharacterEditor.js';
import { openMusic, MINI_MODES, miniMode } from './MusicUI.js';

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SEARCH = icon('<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>');

export const SETTING_TABS = [
  { key: 'gfx', label: 'Grafik', icon: icon('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4M6.5 13.5l3.5-4 2.5 2.5 2-2 3 3.5"/>') },
  { key: 'snd', label: 'Ton', icon: icon('<path d="M4 10v4h4l5 4V6l-5 4H4z"/><path d="M16.5 9.2a4 4 0 0 1 0 5.6M19 6.7a7.5 7.5 0 0 1 0 10.6"/>') },
  { key: 'ctl', label: 'Steuerung', icon: icon('<rect x="6.5" y="3" width="11" height="18" rx="5.5"/><path d="M12 3v7M6.5 10h11"/>') },
  { key: 'ui', label: 'Anzeige', icon: icon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6 6.5h.01M8.5 6.5h.01M7 13h6M7 16h9"/>') },
  { key: 'me', label: 'Spieler', icon: icon('<circle cx="12" cy="8" r="4"/><path d="M5 21c0-4 3-7 7-7s7 3 7 7"/>') },
  { key: 'game', label: 'Spiel', icon: icon('<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h7M15 17h5"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="13" cy="17" r="2"/>') },
  { key: 'help', label: 'Hilfe', icon: icon('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 4.7 1.5c-1.3 1.4-2.2 1.7-2.2 3.2M12 17h.01"/>') },
];

/** Werte ohne „nicht gesetzt“: das Zurücksetzen schreibt sie aus */
const FIXED = { sensitivity: 1, fov: 75, invertY: false };
const pct = (v) => Math.round(v * 100) + ' %';

let capturing = null; // Aktion, die gerade eine neue Taste bekommt
let stopCapture = null; // beendet das Warten auf eine Taste

/** Erklärung zur Größe: In kleinen Fenstern wird die Vergrößerung begrenzt (Display.js) */
function sizeText(s) {
  if (!canZoom()) return 'Im Browser: Strg und + oder −.';
  const most = Math.round(uiZoom() * 100);
  return (UI_SIZES.includes(s.uiSize) ? s.uiSize : 100) > most + 1 ? `In dieses Fenster passen höchstens ${most} %.` : 'Vergrößert Schrift, Fenster und Anzeigen.';
}

/** Farben der Mitspieler (vergeben) */
const takenColors = (game) => new Map([...(game.remotePlayers?.info?.values() || [])].filter((p) => p.id !== game.net?.localId).map((p) => [p.color, p.name]));

/** Alle Einstellungen mit ihrem aktuellen Stand */
export function items(game) {
  const s = game.profile.settings;
  const q = QUALITY[s.quality] ? s.quality : 'high';
  const view = VIEW_RANGES[s.view] ? s.view : 'auto';
  const now = game.music?.now;
  const mirror = QUALITY[q].water >= 2; // Standard dieser Grafikqualität
  const taken = takenColors(game);
  const desktop = typeof window !== 'undefined' && !!window.deepcoreDesktop;
  return [
    // ---------------------------------------------------------------- Grafik
    { id: 'quality', cat: 'gfx', name: 'Grafikqualität', keys: ['quality'], words: 'fps leistung schatten licht ruckeln', desc: { low: 'Für schwache Rechner: weniger Details, gröberes Bild.', medium: 'Ausgewogen: normale Auflösung, einfacheres Wasser.', high: 'Volle Auflösung, schönes Wasser und glatte Kanten.', ultra: 'Wie Hoch, dazu Schatten und leuchtende Lichter.' }[q], seg: Object.entries(QUALITY).map(([k, x]) => [k, x.name]), val: q, set: (k) => ({ quality: k }) },
    { id: 'view', cat: 'gfx', name: 'Sichtweite', keys: ['view'], words: 'fps leistung ferne entfernung chunks', desc: { auto: 'Richtet sich nach der Grafikqualität.', short: 'Bringt am meisten Bilder pro Sekunde.', medium: 'Guter Mittelweg für die meisten Rechner.', far: 'Weite Aussicht, braucht einen schnellen Rechner.' }[view], seg: Object.entries(VIEW_RANGES).map(([k, x]) => [k, x.name]), val: view, set: (k) => ({ view: k }) },
    { id: 'fov', cat: 'gfx', name: 'Sichtfeld', keys: ['fov'], words: 'fov kamera blickwinkel', desc: 'Wie breit du siehst. Höher zeigt mehr an den Seiten.', range: [60, 100, 1], val: s.fov, key: 'fov', fmt: (v) => v + '°' },
    { id: 'mirror', cat: 'gfx', name: 'Spiegelungen im Wasser', keys: ['waterMirror'], words: 'reflexion fps see fluss', desc: 'Bäume und Himmel spiegeln sich. Aus: mehr Bilder pro Sekunde am Wasser.', on: !!(s.waterMirror ?? mirror), set: (v) => ({ waterMirror: v === mirror ? undefined : v }) },
    { id: 'autoScale', cat: 'gfx', name: 'Auflösung automatisch', keys: ['autoScale'], words: 'fps leistung ruckeln unscharf', desc: 'Macht das 3D-Bild kurz gröber, wenn es ruckelt. Schrift bleibt scharf.', on: !!s.autoScale, set: (v) => ({ autoScale: v }) },
    { id: 'fps', cat: 'gfx', name: 'Bildrate anzeigen', keys: ['fps'], words: 'fps bilder pro sekunde', desc: 'Zeigt die Bilder pro Sekunde oben rechts.', on: !!s.fps, set: (v) => ({ fps: v }) },
    // ---------------------------------------------------------------- Ton
    { id: 'volume', cat: 'snd', name: 'Geräusche', keys: ['volume'], words: 'lautstärke ton sound effekte', desc: 'Lautstärke von Schritten, Maschinen und Umgebung.', range: [0, 1, 0.05], val: s.volume ?? DEFAULT_VOLUME, key: 'volume', fmt: pct },
    { id: 'music', cat: 'snd', name: 'Musik', keys: ['music'], words: 'lautstärke soundtrack', desc: 'Lautstärke des Soundtracks.', range: [0, 1, 0.05], val: s.music ?? DEFAULT_MUSIC, key: 'music', fmt: pct },
    { id: 'player', cat: 'snd', name: 'Musikplayer', words: 'soundtrack lieder titel favoriten', desc: now ? `♪ ${now.title}` : 'Alle Soundtracks, Favoriten und Reihenfolge.', html: '<button class="primary st-btn" data-act="player">Öffnen</button>' },
    { id: 'mini', cat: 'snd', name: 'Kleiner Player im Bild', keys: ['miniPlayer', 'trackInfo'], words: 'musik titel anzeigen soundtrack', desc: 'Zeigt unten rechts, welches Stück läuft.', seg: Object.entries(MINI_MODES), val: miniMode(s), set: (k) => ({ miniPlayer: k }) },
    // ---------------------------------------------------------------- Steuerung
    { id: 'sens', cat: 'ctl', name: 'Mausempfindlichkeit', keys: ['sensitivity'], words: 'geschwindigkeit umsehen', desc: 'Wie schnell sich der Blick mit der Maus dreht.', range: [0.2, 3, 0.05], val: s.sensitivity, key: 'sensitivity', fmt: (v) => (+v).toFixed(2) },
    { id: 'invert', cat: 'ctl', name: 'Maus-Y umkehren', keys: ['invertY'], words: 'invertieren oben unten', desc: 'Maus nach vorn schaut nach unten.', on: !!s.invertY, set: (v) => ({ invertY: v }) },
    { id: 'autoStep', cat: 'ctl', name: 'Automatisch auf Blöcke steigen', keys: ['autoStep'], words: 'springen stufe laufen', desc: 'Läuft Stufen von einem Block ohne Springen hinauf.', on: s.autoStep !== false, set: (v) => ({ autoStep: v }) },
    { id: 'help', cat: 'ctl', name: 'Alle Tasten im Überblick', words: 'steuerung controller gamepad hilfe', desc: 'Auch für den Controller. Im Spiel jederzeit mit F1.', html: '<button class="st-btn" data-act="controls">Ansehen</button>' },
    { id: 'keys', cat: 'ctl', name: 'Tastenbelegung', keys: ['keys'], wide: true, words: 'tastatur ' + ACTIONS.map((a) => a.label).join(' '), desc: 'Klicke auf eine Taste und drücke die neue. Esc, F1, F5, Tab und 1–9 sind fest belegt.', html: keysHtml(s), big: true },
    // ---------------------------------------------------------------- Anzeige
    { id: 'size', cat: 'ui', name: 'Größe der Anzeige', keys: ['uiSize'], words: 'schrift zoom skalierung lesbar', desc: sizeText(s), ...(canZoom() ? { seg: UI_SIZES.map((v) => [v, `${v} %`]), val: UI_SIZES.includes(s.uiSize) ? s.uiSize : 100, set: (k) => ({ uiSize: +k }) } : {}) },
    { id: 'lang', cat: 'ui', name: 'Sprache / Language', words: 'deutsch english englisch', desc: 'Gilt sofort für das ganze Spiel.', seg: LANGUAGES.map((l) => [l.key, l.name]), val: language(), act: 'lang' },
    { id: 'colors', cat: 'ui', name: 'Farben', keys: ['uiColors'], words: 'farbenblind rot grün blau orange', desc: 'Farbenblind: Blau und Orange statt Grün und Rot.', seg: Object.entries(UI_COLORS).map(([k, c]) => [k, c.name]), val: UI_COLORS[s.uiColors] ? s.uiColors : 'normal', set: (k) => ({ uiColors: k }) },
    { id: 'contrast', cat: 'ui', name: 'Hoher Kontrast', keys: ['uiContrast'], words: 'lesbar schrift ränder', desc: 'Dunklere Flächen, hellere Schrift, deutliche Ränder.', on: !!s.uiContrast, set: (v) => ({ uiContrast: v }) },
    { id: 'minimap', cat: 'ui', name: 'Abenteuer: kleine Karte', keys: ['minimap'], words: 'minimap karte orientierung norden', desc: 'Zeigt oben rechts die Umgebung, im Dungeon den Grundriss.', on: s.minimap !== false, set: (v) => ({ minimap: v }) },
    { id: 'guide', cat: 'ui', name: 'Abenteuer: Wegweiser', keys: ['guide'], words: 'auftrag ziel pfeil marker weg quest', desc: 'Zeigt das Ziel deines Auftrags im Bild und den Weg durch Dungeons.', on: s.guide !== false, set: (v) => ({ guide: v }) },
    { id: 'shop', cat: 'ui', name: 'Shop-Design', keys: ['shopStyle'], wide: true, words: 'aussehen händler thema', desc: 'Weitere Designs schaltest du mit Tiefe und Forschung frei.', html: shopHtml(game), big: true },
    // ---------------------------------------------------------------- Spieler
    { id: 'character', cat: 'me', name: 'Charakter', words: 'aussehen figur skin kleidung haare', desc: 'So sehen dich deine Mitspieler.', html: `<span class="st-face" style="background-image:url(${portrait(game)})"></span><button class="primary st-btn" data-act="character">Gestalten</button>` },
    { id: 'color', cat: 'me', name: 'Spielerfarbe', words: 'name chat karte rangliste', desc: 'Für Chat, Karte und Rangliste. Farben deiner Mitspieler sind gesperrt.', html: `<div class="color-pick">${PLAYER_COLORS.map((c) => `<button class="swatch ${(s.color || '') === c ? 'on' : ''}" style="background:${c}" data-act="pcolor" data-arg="${c}" ${taken.has(c) ? 'disabled' : ''} title="${escapeHtml(taken.get(c) || c)}"></button>`).join('')}</div>`, big: true },
    // ---------------------------------------------------------------- Spiel
    { id: 'confirm', cat: 'game', name: 'Vor Käufen nachfragen', keys: ['confirmStorage'], words: 'lager material bestätigen gemeinsam', desc: 'Fragt nach, bevor ein Kauf Material aus dem gemeinsamen Lager nimmt.', on: s.confirmStorage !== false, set: (v) => ({ confirmStorage: v }) },
    { id: 'tutorial', cat: 'game', name: 'Tutorial-Tipps', words: 'einführung anfänger hilfe', desc: game.adventure ? 'Kurze Einführung: Aufträge, Ausrüstung, Kampf.' : 'Kurze Einführung: Laufen, Graben, Verkaufen, Shop.', on: !!game.tutorial?.active, act: 'tutorial', more: '<button class="st-btn" data-act="tutorialRestart">Neu starten</button>' },
    // ---------------------------------------------------------------- Hilfe
    { id: 'version', cat: 'help', name: 'Version', words: 'update deepcore', desc: 'Updates kommen beim Start automatisch.', html: `<b class="st-val">${GameConfig.version}</b>` },
    { id: 'logs', cat: 'help', name: 'Fehlerprotokoll', words: 'problem absturz log datei', desc: desktop ? 'Bei Problemen mitschicken. Enthält nur technische Meldungen.' : 'Im Browser: Fehler stehen in der Entwicklerkonsole (F12).', html: desktop ? '<button class="st-btn" data-act="openLogs">Öffnen</button>' : '' },
    { id: 'help2', cat: 'help', name: 'Steuerung', words: 'tasten controller', desc: 'Alle Tasten im Überblick, auch für den Controller.', html: '<button class="st-btn" data-act="controls">Ansehen</button>' },
  ];
}

/** Treffer der Suche: jedes Wort muss in Name, Erklärung oder Suchwörtern vorkommen (Deutsch oder Englisch) */
export function findItems(list, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const seen = new Set();
  return list.filter((it) => {
    const text = [it.name, tr(it.name), it.desc, tr(it.desc), it.words, tr(SETTING_TABS.find((t) => t.key === it.cat).label), ...(it.seg || []).map((x) => x[1])].join(' ').toLowerCase();
    const key = it.html?.includes('data-act="controls"') ? 'controls' : it.id; // steht in zwei Bereichen
    return words.every((w) => text.includes(w)) && !seen.has(key) && seen.add(key);
  });
}

/** Änderung, die einen Bereich auf die Standardwerte setzt */
export function defaultsFor(list, cat) {
  const keys = list.filter((i) => i.cat === cat).flatMap((i) => i.keys || []);
  return Object.fromEntries(keys.map((k) => [k, FIXED[k]]));
}

function portrait(game) {
  if (typeof document === 'undefined') return '';
  return profilePortrait(game.profile.look, game.profile.settings.color || undefined, (url) => {
    const el = document.querySelector('.st-face');
    if (el) el.style.backgroundImage = `url(${url})`;
  });
}

function keysHtml(s) {
  const keys = s.keys || {};
  const bad = conflicts(keys);
  return `<div class="keymap st-keys">${ACTIONS.map((a) => `<div class="km-row ${bad.has(a.id) ? 'bad' : ''} ${keys[a.id] ? 'own' : ''}"><span class="grow">${a.label}</span><button class="small key-btn" data-act="bindKey" data-arg="${a.id}">${capturing === a.id ? 'Taste drücken…' : escapeHtml(keyLabel(keyFor(keys, a.id)))}</button></div>`).join('')}</div>
    ${bad.size ? '<div class="warn small-note">Rot markierte Aktionen teilen sich eine Taste – bitte eine davon ändern.</div>' : ''}`;
}

/** Nächste Taste abfangen und der Aktion zuweisen (Esc bricht ab) */
function captureKey(game, id) {
  stopCapture?.();
  capturing = id;
  game.ui.refresh();
  stopCapture = () => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('pointerdown', stopCapture, true);
    capturing = stopCapture = null;
    const el = document.querySelector(`.st-keys [data-arg="${id}"]`);
    if (el) el.textContent = keyLabel(keyFor(game.profile.settings.keys, id));
    game.ui._lastSig = ''; // das Feld wurde ohne Neuzeichnen geändert
  };
  const onKey = (e) => {
    stopCapture();
    if (!game.ui.isPanel('settings')) return; // Fenster ist schon zu: Taste gehört dem Spiel
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.code === 'Escape' || RESERVED.has(e.code)) {
      if (e.code !== 'Escape') game.ui.toast(`${keyLabel(e.code)} ist fest belegt.`, 'warn');
      return game.ui.refresh();
    }
    const keys = { ...(game.profile.settings.keys || {}) };
    if (e.code === ACTION_BY_ID[id].def) delete keys[id];
    else keys[id] = e.code;
    game.updateSettings({ keys });
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerdown', stopCapture, true); // Klick woandershin bricht ab
}

function shopHtml(game) {
  const pick = unifiedShop(game) ? 'd' : game.profile.settings.shopStyle;
  const lvl = unlockedLevel(game);
  const active = themeIndex(game);
  const card = (key, name, sub, locked, on) =>
    `<button class="shop-pick-card ${on ? 'on' : ''}" ${locked ? 'disabled' : ''} data-act="shopTheme" data-arg="${key}">
      <span class="sp-prev sp-${key}"></span><b>${locked ? '🔒 ' : ''}${escapeHtml(name)}</b><small>${escapeHtml(sub)}</small></button>`;
  return `<div class="shop-pick">
      ${card('d', 'Einheitlich', 'wie alle anderen Fenster', false, pick === 'd')}
      ${card('grow', 'Wächst mit', `immer die neueste Stufe (jetzt: ${SHOP_THEMES[lvl].name})`, false, pick === 'grow')}
      ${SHOP_THEMES.map((t, i) => card(t.key, t.name, i > lvl ? `ab ${t.depth} m Tiefe oder ${t.research} Forschungen` : pick !== 'd' && i === active ? 'aktiv' : 'freigeschaltet', i > lvl, pick === t.key)).join('')}
    </div>`;
}

function tileHtml(it, where = '') {
  const toggle = it.on !== undefined;
  const head = `<div class="st-top"><div class="st-text"><b>${escapeHtml(it.name)}${where ? `<em>${where}</em>` : ''}</b><small>${escapeHtml(it.desc)}</small></div>${
    toggle
      ? `${it.more || ''}<button class="ghost st-sw ${it.on ? 'on' : ''}" role="switch" aria-checked="${it.on}" data-act="${it.act || 'flip'}" data-arg="${it.id}" title="${escapeHtml(it.name)}"><span>${it.on ? 'An' : 'Aus'}</span><i class="sw"></i></button>`
      : it.range
        ? `<b class="st-val">${it.fmt(it.val)}</b>`
        : it.html && !it.big
          ? it.html
          : ''
  }</div>`;
  let low = '';
  if (it.seg) low = `<div class="st-seg">${it.seg.map(([k, n]) => `<button class="ghost ${String(it.val) === String(k) ? 'on' : ''}" data-act="${it.act || 'pick'}" data-arg="${it.act ? k : `${it.id}|${k}`}">${escapeHtml(n)}</button>`).join('')}</div>`;
  else if (it.range) {
    const [min, max, step] = it.range;
    low = `<input type="range" min="${min}" max="${max}" step="${step}" value="${it.val}" data-act="slide" data-arg="${it.id}" style="--p:${((it.val - min) / (max - min)) * 100}%" aria-label="${escapeHtml(it.name)}"/>`;
  } else if (it.big) low = it.html;
  return `<div class="setting st-tile ${it.wide ? 'wide' : ''}">${head}${low}</div>`;
}

/** nav: { back() → Pausemenü, controls() → Tastenübersicht } */
export function openSettings(game, nav, tab = 'gfx') {
  const st = { tab, query: '', typing: false, sure: null };
  const byId = (id) => items(game).find((i) => i.id === id);
  const redraw = () => game.ui.isPanel('settings') && game.ui.refresh();
  const label = (key) => SETTING_TABS.find((t) => t.key === key).label;

  game.ui.openPanel({
    key: 'settings',
    cls: 'settings-panel',
    title: 'DEEPCORE <span>/ Einstellungen</span>',
    tab,
    tabs: SETTING_TABS,
    headerExtra: () => {
      const can = !st.query && items(game).some((i) => i.cat === st.tab && i.keys);
      return `<label class="st-find">${SEARCH}<input type="text" class="st-search" placeholder="Einstellung suchen…" value="${escapeHtml(st.query)}" spellcheck="false"/></label>
        <button class="st-btn ${st.sure === st.tab ? 'danger' : ''}" data-act="reset" ${can ? '' : 'disabled'} title="Nur diesen Bereich auf die Standardwerte setzen">${st.sure === st.tab ? 'Wirklich zurücksetzen?' : 'Zurücksetzen'}</button>
        <button class="st-btn" data-act="back">Zum Menü</button>`;
    },
    render: (t) => {
      if (t !== st.tab) Object.assign(st, { tab: t, query: '', sure: null });
      const all = items(game);
      if (st.query.trim()) {
        const hits = findItems(all, st.query);
        return hits.length ? `<div class="st-grid">${hits.map((i) => tileHtml(i, label(i.cat))).join('')}</div>` : '<p class="muted st-none">Nichts gefunden. Versuche es mit einem anderen Wort.</p>';
      }
      return `<div class="st-grid">${all.filter((i) => i.cat === t).map((i) => tileHtml(i)).join('')}</div>`;
    },
    afterRender: (root) => {
      root.querySelector('.panel').classList.toggle('searching', !!st.query.trim());
      // Reiter während der Suche: zurück zum Bereich, auch wenn er schon gewählt war
      root.querySelectorAll('[data-tab]').forEach((b) =>
        b.addEventListener('click', () => {
          if (!st.query) return;
          st.query = '';
          game.ui._render(true);
        }),
      );
      const find = root.querySelector('.st-search');
      if (st.typing) {
        st.typing = false;
        find.focus();
        find.setSelectionRange(find.value.length, find.value.length);
      }
      find.addEventListener('input', () => {
        st.query = find.value;
        st.typing = true;
        game.ui._render(true);
      });
      find.addEventListener('keydown', (e) => {
        if (e.code !== 'Escape' && e.code !== 'Enter') return;
        e.preventDefault();
        e.stopPropagation();
        find.blur();
        if (e.code === 'Escape' && st.query) {
          st.query = '';
          redraw();
        } else if (e.code === 'Escape') game.ui.closePanel();
      });
      // Regler wirken beim Ziehen sofort; gespeichert wird beim Loslassen
      root.querySelectorAll('.st-tile input[type=range]').forEach((el) => {
        const it = byId(el.dataset.arg);
        el.addEventListener('input', () => {
          el.closest('.st-tile').querySelector('.st-val').textContent = it.fmt(+el.value);
          el.style.setProperty('--p', `${((el.value - it.range[0]) / (it.range[1] - it.range[0])) * 100}%`);
          game.profile.settings[it.key] = +el.value;
          game.applySettings();
        });
      });
    },
    actions: {
      back: () => nav.back(),
      controls: () => nav.controls(),
      pick: (arg) => {
        const [id, k] = arg.split('|');
        game.updateSettings(byId(id).set(k));
      },
      flip: (id) => {
        const it = byId(id);
        game.updateSettings(it.set(!it.on));
      },
      slide: (id, el) => {
        el.blur(); // sonst hält das Feld das Neuzeichnen auf
        game.updateSettings({ [byId(id).key]: +el.value });
      },
      reset: () => {
        const cat = st.tab;
        if (st.sure !== cat) {
          st.sure = cat;
          setTimeout(() => {
            if (st.sure !== cat) return;
            st.sure = null;
            redraw();
          }, 4000);
          return redraw();
        }
        st.sure = null;
        game.updateSettings(defaultsFor(items(game), cat));
        game.ui.toast(`${tr(label(cat))}: ${tr('Standardwerte wiederhergestellt.')}`, 'good');
      },
      lang: (k) => {
        setLanguage(k);
        game.updateSettings({ lang: k });
      },
      tutorial: () => {
        if (game.tutorial?.active) game.tutorial.disable();
        else game.tutorial?.restart();
        redraw();
      },
      tutorialRestart: () => {
        game.tutorial?.restart();
        game.ui.toast('Tutorial startet beim Weiterspielen von vorn.', 'info');
        redraw();
      },
      shopTheme: (k) => game.updateSettings({ shopStyle: k }),
      bindKey: (id) => captureKey(game, id),
      player: () => openMusic(game),
      openLogs: () => window.deepcoreDesktop?.openLogs(),
      pcolor: (c) => {
        game.updateSettings({ color: c });
        game.net.sendToHost({ t: 'pcolor', color: c });
      },
      character: () =>
        openCharacterEditor({
          ui: game.ui,
          profile: game.profile,
          onSave: (look, color) => {
            game.profile.look = look;
            if (color !== game.profile.settings.color) {
              game.updateSettings({ color });
              game.net.sendToHost({ t: 'pcolor', color });
            } else game.saveManager.saveProfile(game.profile);
            game.net.sendToHost({ t: 'plook', look });
            game.ui.toast('Charakter gespeichert.', 'good');
          },
          onClose: () => setTimeout(() => game.running && !game.ui.panelOpen && openSettings(game, nav, 'me'), 0),
        }),
    },
  });
}
