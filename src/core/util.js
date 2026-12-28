/** Kleine Hilfsfunktionen ohne Abhängigkeiten */

/** UUID-ähnliche ID (crypto.randomUUID braucht einen sicheren Kontext, daher eigene Variante) */
export function uid(prefix = '') {
  const bytes = new Uint8Array(12);
  (globalThis.crypto || {}).getRandomValues ? crypto.getRandomValues(bytes) : bytes.forEach((_, i) => (bytes[i] = (Math.random() * 256) | 0));
  return prefix + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

const UNITS = ['', 'K', 'M', 'Mrd', 'Bio', 'Brd'];
/** Große Zahlen lesbar formatieren: 12345 -> 12,3K */
export function fmt(n) {
  if (!isFinite(n)) return '∞';
  const neg = n < 0;
  n = Math.abs(n);
  if (n < 10000) return (neg ? '-' : '') + Math.floor(n).toLocaleString('de-DE');
  let u = 0;
  while (n >= 1000 && u < UNITS.length - 1) {
    n /= 1000;
    u++;
  }
  return (neg ? '-' : '') + n.toLocaleString('de-DE', { maximumFractionDigits: n < 100 ? 1 : 0 }) + ' ' + UNITS[u];
}

/** Entfernung: bis 10 km in Metern, darüber in Kilometern */
export const fmtDist = (m) => (m < 10000 ? fmt(Math.round(m)) + ' m' : (m / 1000).toLocaleString('de-DE', { maximumFractionDigits: m < 100000 ? 1 : 0 }) + ' km');

/** Werte wie Werkzeugkraft: unter 100 mit einer Nachkommastelle (0,6 statt 0) */
export function fmtDec(n) {
  if (!isFinite(n)) return '∞';
  if (Math.abs(n) >= 100) return fmt(n);
  return n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
}

export function fmtTime(ts) {
  if (!ts) return '–';
  const d = new Date(ts);
  return d.toLocaleDateString('de-DE') + ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

export function fmtAgo(ts) {
  if (!ts) return '–';
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 10) return 'gerade eben';
  if (s < 60) return `vor ${Math.floor(s)} s`;
  if (s < 3600) return `vor ${Math.floor(s / 60)} min`;
  if (s < 86400) return `vor ${Math.floor(s / 3600)} h`;
  return fmtTime(ts);
}

/** Minimaler Event-Emitter */
export class Emitter {
  constructor() {
    this._h = new Map();
  }
  on(type, fn) {
    if (!this._h.has(type)) this._h.set(type, new Set());
    this._h.get(type).add(fn);
    return () => this.off(type, fn);
  }
  off(type, fn) {
    this._h.get(type)?.delete(fn);
  }
  emit(type, ...args) {
    const set = this._h.get(type);
    if (set) for (const fn of [...set]) fn(...args);
  }
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Feld, in das man tippt? Regler, Häkchen und Knöpfe zählen nicht: dort gehören die Tasten weiter dem Spiel */
export const isTextField = (el) => el?.tagName === 'TEXTAREA' || (el?.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button', 'submit', 'color', 'file'].includes(el.type));

/** Objekt tief kopieren (nur JSON-Daten) */
export const clone = (o) => JSON.parse(JSON.stringify(o));
