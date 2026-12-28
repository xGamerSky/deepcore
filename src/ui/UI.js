/**
 * Allgemeine UI-Bausteine: Toasts, modale Panels mit Reitern, Dialoge.
 *
 * Panels werden als HTML-String gerendert; Buttons mit data-act="name" (+ data-arg)
 * rufen die passende Aktion auf. refresh() rendert das offene Panel neu
 * (z. B. wenn sich Credits ändern), Scrollposition und Reiter bleiben erhalten.
 *
 * Alle Fenster haben dasselbe Design (Entwurf D, Klasse .panel.d in styles.css). Neue Fenster immer über
 * openPanel() bauen; das Symbol kommt aus opts.icon oder steht am Anfang des Titels.
 */
import { escapeHtml, isTextField } from '../core/util.js';

/** Symbol am Anfang eines Titels (gemaltes Icon oder Emoji) abtrennen: es sitzt in der Kuppel über dem Fensterrand */
function splitIcon(title) {
  const m = /^\s*(<img[^>]*>|\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u.exec(title);
  return m ? [m[1][0] === '<' ? m[1] : `<span>${m[1]}</span>`, title.slice(m[0].length)] : ['', title];
}

export class UI {
  constructor() {
    this.toastsEl = document.getElementById('toasts');
    this.root = document.getElementById('panel-root');
    this.current = null;
    this.onOpenChange = null;
    this.root.addEventListener('mousedown', (e) => {
      if (e.target === this.root && this.current?.dismissable !== false) this.closePanel();
    });
    // Während die Maus gedrückt ist, nicht live neu zeichnen (sonst reißt z. B. ein Schieberegler ab)
    this.pointerDown = false;
    this.root.addEventListener('pointerdown', () => (this.pointerDown = true));
    window.addEventListener('pointerup', () => {
      this.pointerDown = false;
      // Regler nach dem Loslassen freigeben: Er hielte sonst das Neuzeichnen auf, auch wenn sich nichts geändert hat
      setTimeout(() => {
        const el = document.activeElement;
        if (el?.type === 'range' && !this.pointerDown && this.root.contains(el)) el.blur();
      }, 0);
    });
    for (const t of ['pointercancel', 'blur']) window.addEventListener(t, () => (this.pointerDown = false));
  }

  toast(text, kind = 'info', ms = 3600) {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = text;
    this.toastsEl.appendChild(el);
    while (this.toastsEl.children.length > 5) this.toastsEl.firstChild.remove();
    setTimeout(() => el.classList.add('out'), ms);
    setTimeout(() => el.remove(), ms + 450);
  }

  get panelOpen() {
    return !!this.current;
  }

  /**
   * @param {{title:string, tabs?:{key:string,label:string,icon?:string,open?:Function}[], tab?:string, render:(tab:string)=>string,
   *          actions?:Record<string,Function>, footer?:(tab)=>string, narrow?:boolean, live?:boolean,
   *          icon?:string|((tab:string)=>string), dismissable?:boolean, onClose?:Function, key?:string}} opts
   */
  openPanel(opts) {
    if (this.current) this._close(false);
    this.current = { ...opts, tab: opts.tab || opts.tabs?.[0]?.key };
    this.root.classList.add('open');
    try {
      this._render();
    } catch (e) {
      return this._broken(e);
    }
    this.onOpenChange?.(true);
  }

  /** Fenster lässt sich nicht zeichnen: schließen, statt unsichtbar über dem Spiel zu liegen und alles zu blockieren */
  _broken(e) {
    console.error('[ui] Fenster geschlossen:', this.current?.key || '', e);
    this.closePanel();
    this.toast('Dieses Fenster konnte nicht angezeigt werden.', 'bad');
  }

  _render(isRefresh = false, animate = !isRefresh) {
    const c = this.current;
    if (!c) return;
    // Beim Live-Aktualisieren nur neu zeichnen, wenn sich wirklich etwas geändert hat
    const bodyHtml = c.render(c.tab);
    const footer = c.footer ? c.footer(c.tab) : '';
    const title = typeof c.title === 'function' ? c.title(c.tab) : c.title;
    const [autoIcon, text] = c.side ? ['', title] : splitIcon(title);
    const ico = (typeof c.icon === 'function' ? c.icon(c.tab) : c.icon) || autoIcon;
    const extra = c.headerExtra ? c.headerExtra() : '';
    const navFoot = c.navFooter ? c.navFooter() : '';
    const sig = `${c.key}|${c.tab}|${title}|${bodyHtml}|${footer}|${extra}|${navFoot}`;
    if (isRefresh && sig === this._lastSig) return;
    this._lastSig = sig;
    const prevBody = this.root.querySelector('.panel .body');
    const scroll = prevBody ? prevBody.scrollTop : 0;
    const tabBtns = c.tabs
      ? c.tabs.map((t) => `<button data-tab="${t.key}" class="${t.key === c.tab ? 'active' : ''}">${t.icon ? `<i class="ti">${t.icon}</i>` : ''}<span>${escapeHtml(t.label)}</span></button>`).join('')
      : '';
    const close = c.dismissable === false ? '' : '<button class="small icon-btn" data-close title="Schließen [Esc]">✕</button>';
    const header = `<header>${ico ? `<div class="d-ico">${ico}</div>` : ''}<h2>${text}</h2>${extra}${close}</header>`;
    this.root.innerHTML = c.side
      ? `<div class="panel d side ${c.cls || ''}">
          <nav class="sidenav">${c.brand || ''}${tabBtns}${c.navFooter ? `<div class="nav-foot">${navFoot}</div>` : ''}</nav>
          <div class="side-main">${header}<div class="body">${bodyHtml}</div>${footer ? `<footer>${footer}</footer>` : ''}</div>
        </div>`
      : `<div class="panel d ${ico ? 'has-ico' : ''} ${c.narrow ? 'narrow' : ''} ${c.cls || ''}">
          ${header}
          ${c.tabs ? `<div class="tabs">${tabBtns}</div>` : ''}
          <div class="body">${bodyHtml}</div>
          ${footer ? `<footer>${footer}</footer>` : ''}
        </div>`;
    const body = this.root.querySelector('.panel .body');
    if (body) body.scrollTop = scroll;
    // Einblend-Animation nur beim Öffnen – nicht beim Reiterwechsel oder Live-Aktualisieren (sonst „wackelt“ das Fenster)
    if (!animate) this.root.querySelector('.panel')?.classList.add('still');
    this.root.querySelectorAll('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        const own = c.tabs.find((t) => t.key === b.dataset.tab)?.open;
        if (own) return own(); // Reiter mit eigenem Fenster
        c.tab = b.dataset.tab;
        this.root.querySelector('.panel .body').scrollTop = 0;
        try {
          this._render(false, false);
        } catch (e) {
          this._broken(e);
        }
      }),
    );
    this.root.querySelector('[data-close]')?.addEventListener('click', () => this.closePanel());
    this.root.querySelectorAll('[data-act]').forEach((b) =>
      b.addEventListener(b.tagName === 'INPUT' && b.type !== 'button' ? 'change' : 'click', (e) => {
        const fn = c.actions?.[b.dataset.act];
        if (fn) fn(b.dataset.arg, b, e);
      }),
    );
    c.afterRender?.(this.root);
  }

  /** Offenes Panel neu zeichnen (optional nur, wenn es "live" ist) */
  refresh(onlyLive = false) {
    if (!this.current) return;
    if (onlyLive && !this.current.live) return;
    // Nicht neu rendern, während der Nutzer in einem Eingabefeld tippt
    const el = document.activeElement;
    if (el && this.root.contains(el) && (isTextField(el) || el.tagName === 'SELECT' || el.type === 'range')) return;
    // …und nicht, während die Maus gedrückt ist (Schieberegler ziehen, Klick auf Schalter)
    if (this.pointerDown) return;
    try {
      this._render(true);
    } catch (e) {
      this._broken(e);
    }
  }

  _close(notify = true) {
    const c = this.current;
    this.current = null;
    this.root.classList.remove('open');
    this.root.innerHTML = '';
    c?.onClose?.();
    if (notify) this.onOpenChange?.(false);
  }

  closePanel() {
    if (this.current) this._close(true);
  }

  isPanel(key) {
    return this.current?.key === key;
  }

  /** Bestätigungsdialog -> Promise<boolean>. Mit `alt` gibt es eine dritte Wahl, das Ergebnis ist dann 'alt'. */
  confirm({ title, html, ok = 'OK', cancel = 'Abbrechen', alt = null, danger = false }) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        resolve(v);
      };
      this.openPanel({
        title,
        narrow: true,
        dismissable: false,
        render: () => html,
        footer: () => `${cancel ? `<button data-act="no">${cancel}</button>` : ''}${alt ? `<button data-act="alt">${alt}</button>` : ''}<button class="${danger ? 'danger' : 'primary'}" data-act="yes">${ok}</button>`,
        actions: {
          yes: () => {
            finish(true);
            this.closePanel();
          },
          alt: () => {
            finish('alt');
            this.closePanel();
          },
          no: () => {
            finish(false);
            this.closePanel();
          },
        },
        onClose: () => finish(false),
      });
    });
  }

  alert({ title, html, ok = 'OK' }) {
    return this.confirm({ title, html, ok, cancel: null });
  }
}

export function setLoading(text) {
  const el = document.getElementById('loading');
  if (text === null || text === false) el.classList.add('hidden');
  else {
    el.classList.remove('hidden');
    document.getElementById('loading-text').textContent = text;
  }
}
