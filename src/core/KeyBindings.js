/**
 * Frei belegbare Tasten.
 * Das Spiel arbeitet intern immer mit den Standard-Tasten; der InputManager übersetzt
 * die gedrückte Taste vorher (remap). Wird z. B. Springen auf Q gelegt, meldet Q „Space“
 * und die Leertaste selbst ist frei (bzw. löst die Aktion aus, die jetzt dort liegt).
 */

export const ACTIONS = [
  { id: 'forward', label: 'Vorwärts', def: 'KeyW' },
  { id: 'back', label: 'Rückwärts', def: 'KeyS' },
  { id: 'left', label: 'Links', def: 'KeyA' },
  { id: 'right', label: 'Rechts', def: 'KeyD' },
  { id: 'jump', label: 'Springen / Schwimmen', def: 'Space' },
  { id: 'sprint', label: 'Sprinten / Festhalten', def: 'ShiftLeft' },
  { id: 'interact', label: 'Interagieren', def: 'KeyE' },
  { id: 'inventory', label: 'Inventar', def: 'KeyI' },
  { id: 'achievements', label: 'Aufträge & Erfolge · Abenteuer: Aufträge', def: 'KeyJ' },
  { id: 'path', label: 'Wegkarte · Abenteuer: nächstes Ziel zeigen', def: 'KeyN' },
  { id: 'map', label: 'Karte', def: 'KeyM' },
  { id: 'music', label: 'Musikplayer', def: 'KeyO' },
  { id: 'build', label: 'Bau-Modus', def: 'KeyB' },
  { id: 'remove', label: 'Maschine abbauen / Basis versetzen', def: 'KeyX' },
  { id: 'home', label: 'Zum Startpunkt', def: 'KeyH' },
  { id: 'area', label: 'Abbaufläche umschalten · Abenteuer: Heiltrank', def: 'KeyC' },
  { id: 'hook', label: 'Enterhaken · Abenteuer: zweite Fähigkeit', def: 'KeyF' },
  { id: 'dynamite', label: 'Dynamit werfen · Abenteuer: dritte Fähigkeit', def: 'KeyG' },
  { id: 'scan', label: 'Erzscanner · Abenteuer: Meisterschlag', def: 'KeyR' },
  { id: 'echo', label: 'Echolot', def: 'KeyU' },
  { id: 'finds', label: 'Fundbuch · Abenteuer: Fähigkeitenbaum', def: 'KeyL' },
  { id: 'ping', label: 'Stelle markieren', def: 'KeyT' },
  { id: 'pet', label: 'Tier: Platz / Mitkommen', def: 'KeyP' },
  { id: 'pneumatic', label: 'Rohrpost · Abenteuer: vierte Fähigkeit', def: 'KeyV' },
  { id: 'chat', label: 'Chat', def: 'Enter' },
  { id: 'hero', label: 'Abenteuer: Held & Ausrüstung', def: 'KeyK' },
  { id: 'dodge', label: 'Abenteuer: Ausweichen', def: 'KeyQ' },
];
export const ACTION_BY_ID = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

/** Diese Tasten bleiben fest (Menü, Hilfe, Speichern, Werkzeug-Slots) */
export const RESERVED = new Set(['Escape', 'F1', 'F5', 'Tab', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9']);

/** Aktuelle Taste einer Aktion */
export const keyFor = (keys, id) => keys?.[id] || ACTION_BY_ID[id].def;

/**
 * Übersetzungstabelle physische Taste -> Standard-Taste ('' = Taste ohne Funktion).
 * @param {Record<string,string>} keys  eigene Belegung { actionId: code }
 */
export function buildRemap(keys = {}) {
  const remap = {};
  for (const a of ACTIONS) {
    const c = keyFor(keys, a.id);
    if (c !== a.def) remap[c] = a.def;
  }
  // Standard-Tasten, deren Aktion woanders liegt, sind jetzt frei
  for (const a of ACTIONS) {
    const c = keyFor(keys, a.id);
    if (c !== a.def && !(a.def in remap)) remap[a.def] = '';
  }
  // Rechte Shift-Taste folgt der linken (außer sie ist selbst belegt)
  if ('ShiftLeft' in remap && !('ShiftRight' in remap)) remap.ShiftRight = remap.ShiftLeft;
  return remap;
}

/** Hinweise nennen die Standard-Tasten (<span class="key">E</span>): hier kommt die eigene Belegung hinein */
export function ownKeys(html, keys) {
  if (!html || !keys) return html;
  const swap = {};
  for (const a of ACTIONS) if (keys[a.id] && keys[a.id] !== a.def) swap[keyLabel(a.def)] = keyLabel(keys[a.id]).replace('<', '&lt;');
  return html.replace(/(<span class="key">)([^<]+)(<\/span>)/g, (m, a, k, b) => a + k.split('+').map((x) => swap[x] || x).join('+') + b);
}

/** Aktionen, die sich eine Taste teilen */
export function conflicts(keys = {}) {
  const seen = {};
  const out = new Set();
  for (const a of ACTIONS) {
    const c = keyFor(keys, a.id);
    if (seen[c]) {
      out.add(a.id);
      out.add(seen[c]);
    } else seen[c] = a.id;
  }
  return out;
}

const NAMES = {
  Space: 'Leertaste',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift rechts',
  ControlLeft: 'Strg',
  ControlRight: 'Strg rechts',
  AltLeft: 'Alt',
  AltRight: 'Alt Gr',
  Enter: 'Enter',
  Backspace: '⌫',
  CapsLock: 'Feststell',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Backquote: '^',
  Minus: 'ß',
  Equal: '´',
  BracketLeft: 'Ü',
  BracketRight: '+',
  Semicolon: 'Ö',
  Quote: 'Ä',
  Backslash: '#',
  Comma: ',',
  Period: '.',
  Slash: '-',
  IntlBackslash: '<',
};

/** Lesbarer Name einer Taste (deutsches Layout) */
export function keyLabel(code) {
  if (!code) return '–';
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}
