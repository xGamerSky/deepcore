/**
 * Sprache: Deutsch (Original) oder Englisch.
 *
 * Das Spiel ist auf Deutsch geschrieben. Für Englisch übersetzt ein MutationObserver
 * sichtbare Texte im DOM (Menüs, HUD, Panels, Toasts) anhand eines Wörterbuchs
 * und einiger Muster für Texte mit Zahlen. Die Originaltexte werden gemerkt, damit
 * das Zurückschalten auf Deutsch ohne Neustart funktioniert.
 */
import { EN, EN_PATTERNS } from './i18n-en.js';

let lang = 'de';
let observer = null;
const originals = new WeakMap(); // Textknoten -> deutscher Originaltext
const attrOriginals = new WeakMap(); // Element -> { attr: Original }
const ATTRS = ['placeholder', 'title'];

export const LANGUAGES = [
  { key: 'de', name: 'Deutsch' },
  { key: 'en', name: 'English' },
];

export const language = () => lang;

/** Einen deutschen Text übersetzen (unbekannte Texte bleiben unverändert) */
export function tr(text) {
  if (lang !== 'en' || !text) return text;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  const core = m[2];
  if (!core) return text;
  let out = EN[core];
  if (out === undefined) {
    // Textstücke hinter einer Auszeichnung beginnen oft mit einem Trennzeichen: „– Speicher voll …“, „· 5× möglich“,
    // „: Setzt Gegner in Brand“
    const lead = /^([–·→:] |🔒 )([\s\S]+)$/.exec(core);
    const rest = lead && tr(lead[2]);
    if (lead && rest !== lead[2]) return m[1] + lead[1] + rest + m[3];
    if (core.endsWith(' ·')) {
      const head = core.slice(0, -2),
        en = tr(head);
      if (en !== head) return m[1] + en + ' ·' + m[3];
    }
  }
  if (out === undefined) {
    for (const [re, rep] of EN_PATTERNS) {
      if (re.test(core)) {
        out = core.replace(re, typeof rep === 'function' ? (...a) => rep(...a.slice(1, -2)) : rep);
        if (out !== core) break; // Muster passte nur der Form nach: weitersuchen
      }
    }
  }
  return out === undefined ? text : m[1] + out + m[3];
}

function translateText(node) {
  const cur = node.data;
  const orig = originals.get(node);
  // Wurde der Text inzwischen vom Spiel geändert, gilt der neue als Original
  const src = orig !== undefined && cur === orig.en ? orig.de : cur;
  const en = tr(src);
  if (en !== src) {
    originals.set(node, { de: src, en });
    if (cur !== en) node.data = en;
  }
}

function translateAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute?.(a);
    if (!v) continue;
    const store = attrOriginals.get(el) || {};
    const src = store[a] && v === store[a].en ? store[a].de : v;
    const en = tr(src);
    if (en !== src) {
      store[a] = { de: src, en };
      attrOriginals.set(el, store);
      if (v !== en) el.setAttribute(a, en);
    }
  }
}

function walk(root) {
  if (root.nodeType === 3) return translateText(root);
  if (root.nodeType !== 1) return;
  if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE' || root.tagName === 'CANVAS') return;
  translateAttrs(root);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = it.nextNode())) {
    if (n.nodeType === 3) translateText(n);
    else translateAttrs(n);
  }
}

function restore(root) {
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = it.nextNode())) {
    if (n.nodeType === 3) {
      const o = originals.get(n);
      if (o && n.data === o.en) n.data = o.de;
    } else {
      const store = attrOriginals.get(n);
      if (store) for (const [a, o] of Object.entries(store)) if (n.getAttribute(a) === o.en) n.setAttribute(a, o.de);
    }
  }
}

/** Sprache umschalten ('de' | 'en') */
export function setLanguage(next) {
  next = next === 'en' ? 'en' : 'de';
  if (next === lang) return;
  lang = next;
  document.documentElement.lang = lang;
  if (lang === 'en') {
    walk(document.body);
    observer = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'characterData') translateText(m.target);
        else if (m.type === 'attributes') translateAttrs(m.target);
        else for (const n of m.addedNodes) walk(n);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  } else {
    observer?.disconnect();
    observer = null;
    restore(document.body);
  }
}
