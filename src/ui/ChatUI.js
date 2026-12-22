/** Text-Chat für die Koordination im Koop, zugleich Konsole für Befehle mit „/“ (siehe Commands.js). */
import { escapeHtml } from '../core/util.js';
import { isCommand, runCommand, suggest } from './Commands.js';

const LINES = 10;
let history = []; // zuletzt abgeschickte Eingaben (bleiben beim Planetenwechsel erhalten)

export class ChatUI {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('chat');
    this.log = document.getElementById('chat-log');
    this.input = document.getElementById('chat-input');
    this.list = document.getElementById('chat-suggest');
    this.log.innerHTML = '';
    this.open = false;
    this.items = [];
    this.sel = -1;
    this.hist = history.length;
    this._key = (e) => {
      this.onKey(e);
      e.stopPropagation();
    };
    this._input = () => this.refresh();
    this._pick = (e) => {
      // mousedown statt click: das Eingabefeld behält den Fokus
      e.preventDefault();
      const row = e.target.closest('[data-i]');
      if (row) this.submit(this.items[+row.dataset.i]);
    };
    this.input.addEventListener('keydown', this._key);
    this.input.addEventListener('input', this._input);
    this.list.addEventListener('mousedown', this._pick);
  }

  onKey(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.isComposing) this.submit(this.items[this.sel]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const it = this.items[Math.max(0, this.sel)];
      if (it) this.setText(it.text + (it.more ? ' ' : ''));
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const d = e.key === 'ArrowUp' ? -1 : 1;
      if (this.items.length && this.hist === history.length) {
        const n = this.items.length;
        this.sel = this.sel < 0 ? (d > 0 ? 0 : n - 1) : (this.sel + d + n) % n;
        this.draw();
      } else {
        this.hist = Math.max(0, Math.min(history.length, this.hist + d));
        this.setText(history[this.hist] || '', true);
      }
    }
  }

  /** Eingabe abschicken: Vorschlag, Befehl oder normale Nachricht */
  submit(item) {
    const text = (item?.text || this.input.value).trim();
    if (item?.more) return this.setText(text + ' ');
    if (text && text !== '/') {
      history = [...history.filter((h) => h !== text), text].slice(-20);
      this.close();
      if (isCommand(text)) return runCommand(this.game, text, this);
      this.game.net.sendToHost({ t: 'chat', text });
      this.game.achievements?.onChat(text);
    } else this.close();
  }

  setText(text, fromHistory = false) {
    this.input.value = text;
    if (!fromHistory) this.hist = history.length;
    this.refresh(fromHistory);
    this.input.setSelectionRange(text.length, text.length);
  }

  refresh(fromHistory = false) {
    const text = this.input.value;
    if (!fromHistory) this.hist = history.length;
    this.items = this.open ? suggest(this.game, text) : [];
    // Vorauswahl erst, wenn etwas getippt ist: Enter soll keinen Planeten „aus Versehen“ wählen
    this.sel = this.items.length && !/^\/$|\s$/.test(text) ? 0 : -1;
    this.draw();
  }

  draw() {
    this.list.innerHTML = this.items
      .map(
        (it, i) => `<div class="cs-row ${i === this.sel ? 'sel' : ''}" data-i="${i}"><span class="cs-name">${it.icon ? `<i>${it.icon}</i>` : ''}<b>${escapeHtml(it.label)}</b>${it.usage ? `<em>${escapeHtml(it.usage)}</em>` : ''}</span><span class="cs-desc">${escapeHtml(it.desc)}</span></div>`
      )
      .join('');
    this.list.classList.toggle('hidden', !this.items.length);
  }

  add(from, color, text) {
    const d = document.createElement('div');
    d.innerHTML = `<b style="color:${color}">${escapeHtml(from)}:</b> ${escapeHtml(text)}`;
    this.push(d, 9000);
  }

  /** Antwort der Konsole, nur für mich sichtbar. `code`: Befehl/Name, hinter oder (first) vor dem Text */
  note(text, kind = 'info', code = '', first = false) {
    const d = document.createElement('div');
    d.className = `note ${kind}`;
    const c = code ? `<code>${escapeHtml(code)}</code>` : '';
    const s = `<span>${escapeHtml(text)}</span>`;
    d.innerHTML = first ? `${c} ${s}` : `${s} ${c}`;
    this.push(d, 16000);
  }

  push(d, ms) {
    this.log.appendChild(d);
    while (this.log.children.length > LINES) this.log.firstChild.remove();
    setTimeout(() => d.classList.add('old'), ms);
  }

  openInput(text = '') {
    this.open = true;
    this.root.classList.add('open');
    this.game.input.releaseLock();
    this.setText(text);
    setTimeout(() => this.input.focus(), 0);
  }

  close() {
    this.open = false;
    this.root.classList.remove('open');
    this.refresh();
    this.input.blur();
    this.game.input.requestLock();
  }

  dispose() {
    this.input.removeEventListener('keydown', this._key);
    this.input.removeEventListener('input', this._input);
    this.list.removeEventListener('mousedown', this._pick);
    this.log.innerHTML = '';
    this.list.innerHTML = '';
    this.list.classList.add('hidden');
    this.root.classList.remove('open');
  }
}
