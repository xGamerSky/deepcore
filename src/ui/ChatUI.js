/** Einfacher Text-Chat für die Koordination im Koop. */
import { escapeHtml } from '../core/util.js';

export class ChatUI {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('chat');
    this.log = document.getElementById('chat-log');
    this.input = document.getElementById('chat-input');
    this.log.innerHTML = '';
    this.open = false;
    this._key = (e) => {
      if (e.key === 'Enter') {
        const text = this.input.value.trim();
        if (text) {
          game.net.sendToHost({ t: 'chat', text });
          game.achievements?.onChat(text);
        }
        this.close();
        e.preventDefault();
      } else if (e.key === 'Escape') {
        this.close();
        e.preventDefault();
      }
      e.stopPropagation();
    };
    this.input.addEventListener('keydown', this._key);
  }

  add(from, color, text) {
    const d = document.createElement('div');
    d.innerHTML = `<b style="color:${color}">${escapeHtml(from)}:</b> ${escapeHtml(text)}`;
    this.log.appendChild(d);
    while (this.log.children.length > 8) this.log.firstChild.remove();
    setTimeout(() => d.classList.add('old'), 9000);
  }

  openInput() {
    this.open = true;
    this.root.classList.add('open');
    this.input.value = '';
    this.game.input.releaseLock();
    setTimeout(() => this.input.focus(), 0);
  }

  close() {
    this.open = false;
    this.root.classList.remove('open');
    this.input.blur();
    this.game.input.requestLock();
  }

  dispose() {
    this.input.removeEventListener('keydown', this._key);
    this.log.innerHTML = '';
    this.root.classList.remove('open');
  }
}
