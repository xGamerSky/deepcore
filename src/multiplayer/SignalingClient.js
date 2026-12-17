/**
 * WebSocket-Verbindung zum Lobby-/Signalisierungsserver.
 * Unterstützt Anfrage/Antwort (reqId) und reicht alle übrigen Nachrichten als Events weiter.
 */
import { Emitter } from '../core/util.js';

export function defaultSignalingUrl() {
  const custom = localStorage.getItem('deepcore.signalingUrl');
  if (custom) return custom;
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/signal`;
}

export class SignalingClient extends Emitter {
  constructor(url = defaultSignalingUrl()) {
    super();
    this.url = url;
    this.ws = null;
    this.id = null;
    this._req = 0;
    this._pending = new Map();
    this.closedByUser = false;
  }

  connect(timeoutMs = 6000) {
    return new Promise((resolve, reject) => {
      let done = false;
      const fail = (err) => {
        if (done) return;
        done = true;
        reject(err);
      };
      try {
        this.ws = new WebSocket(this.url);
      } catch (e) {
        return fail(new Error('Signalisierungsserver nicht erreichbar: ' + e.message));
      }
      const timer = setTimeout(() => fail(new Error('Zeitüberschreitung beim Verbinden mit dem Lobby-Server.')), timeoutMs);
      this.ws.onerror = () => fail(new Error(`Lobby-Server (${this.url}) nicht erreichbar.`));
      this.ws.onclose = () => {
        clearTimeout(timer);
        fail(new Error('Verbindung zum Lobby-Server geschlossen.'));
        for (const p of this._pending.values()) p.reject(new Error('Lobby-Verbindung getrennt.'));
        this._pending.clear();
        this.emit('close', this.closedByUser);
      };
      this.ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (msg.t === 'welcome') {
          this.id = msg.id;
          clearTimeout(timer);
          if (!done) {
            done = true;
            resolve(this.id);
          }
          return;
        }
        if (msg.reqId && this._pending.has(msg.reqId)) {
          const p = this._pending.get(msg.reqId);
          this._pending.delete(msg.reqId);
          if (msg.t === 'joinError' || msg.t === 'error') p.reject(new Error(msg.error || 'Fehler'));
          else p.resolve(msg);
          return;
        }
        this.emit('message', msg);
      };
    });
  }

  get connected() {
    return this.ws && this.ws.readyState === 1;
  }

  send(msg) {
    if (this.connected) this.ws.send(JSON.stringify(msg));
  }

  request(msg, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      if (!this.connected) return reject(new Error('Keine Verbindung zum Lobby-Server.'));
      const reqId = ++this._req;
      const timer = setTimeout(() => {
        this._pending.delete(reqId);
        reject(new Error('Lobby-Server antwortet nicht.'));
      }, timeoutMs);
      this._pending.set(reqId, {
        resolve: (m) => {
          clearTimeout(timer);
          resolve(m);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      this.send({ ...msg, reqId });
    });
  }

  close() {
    this.closedByUser = true;
    try {
      this.ws?.close();
    } catch {}
  }
}
