/**
 * Allgemeine UI-Bausteine: Toasts, modale Panels mit Reitern, Dialoge.
 *
 * Panels werden als HTML-String gerendert; Buttons mit data-act="name" (+ data-arg)
 * rufen die passende Aktion auf. refresh() rendert das offene Panel neu
 * (z. B. wenn sich Credits ändern), Scrollposition und Reiter bleiben erhalten.
 */
import { escapeHtml } from '../core/util.js';

export class UI {
  constructor() {
    this.toastsEl = document.getElementById('toasts');
    this.root = document.getElementById('panel-root');
    this.current = null;
    this.onOpenChange = null;
    this.root.addEventListener('mousedown', (e) => {
      if (e.target === this.root && this.current?.dismissable !== false) this.closePanel();
    });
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
   * @param {{title:string, tabs?:{key:string,label:string}[], tab?:string, render:(tab:string)=>string,
   *          actions?:Record<string,Function>, footer?:(tab)=>string, narrow?:boolean, live?:boolean,
   *          dismissable?:boolean, onClose?:Function, key?:string}} opts
   */
  openPanel(opts) {
    if (this.current) this._close(false);
    this.current = { ...opts, tab: opts.tab || opts.tabs?.[0]?.key };
    this.root.classList.add('open');
    this._render();
    this.onOpenChange?.(true);
  }

  _render() {
    const c = this.current;
    if (!c) return;
    const prevBody = this.root.querySelector('.panel .body');
    const scroll = prevBody ? prevBody.scrollTop : 0;
    const tabBtns = c.tabs
      ? c.tabs.map((t) => `<button data-tab="${t.key}" class="${t.key === c.tab ? 'active' : ''}">${t.icon ? `<i class="ti">${t.icon}</i>` : ''}<span>${escapeHtml(t.label)}</span></button>`).join('')
      : '';
    const footer = c.footer ? c.footer(c.tab) : '';
    const close = c.dismissable === false ? '' : '<button class="small icon-btn" data-close title="Schließen [Esc]">✕</button>';
    const title = typeof c.title === 'function' ? c.title(c.tab) : c.title;
    const header = `<header><h2>${title}</h2>${c.headerExtra ? c.headerExtra() : ''}${close}</header>`;
    this.root.innerHTML = c.side
      ? `<div class="panel side ${c.cls || ''}">
          <nav class="sidenav">${c.brand || ''}${tabBtns}${c.navFooter ? `<div class="nav-foot">${c.navFooter()}</div>` : ''}</nav>
          <div class="side-main">${header}<div class="body">${c.render(c.tab)}</div>${footer ? `<footer>${footer}</footer>` : ''}</div>
        </div>`
      : `<div class="panel ${c.narrow ? 'narrow' : ''} ${c.cls || ''}">
          ${header}
          ${c.tabs ? `<div class="tabs">${tabBtns}</div>` : ''}
          <div class="body">${c.render(c.tab)}</div>
          ${footer ? `<footer>${footer}</footer>` : ''}
        </div>`;
    const body = this.root.querySelector('.panel .body');
    if (body) body.scrollTop = scroll;
    this.root.querySelectorAll('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        c.tab = b.dataset.tab;
        this.root.querySelector('.panel .body').scrollTop = 0;
        this._render();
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
    if (document.activeElement && this.root.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    this._render();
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

  /** Bestätigungsdialog -> Promise<boolean> */
  confirm({ title, html, ok = 'OK', cancel = 'Abbrechen', danger = false }) {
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
        footer: () => `${cancel ? `<button data-act="no">${cancel}</button>` : ''}<button class="${danger ? 'danger' : 'primary'}" data-act="yes">${ok}</button>`,
        actions: {
          yes: () => {
            finish(true);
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
