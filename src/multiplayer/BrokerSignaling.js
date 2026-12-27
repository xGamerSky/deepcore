/**
 * Lobby/Signalisierung OHNE eigenen Server – über öffentliche, kostenlose MQTT-Server.
 *
 * Gleiche Schnittstelle wie SignalingClient (connect/request/send/close, Events 'message'/'close'),
 * damit MultiplayerManager und PeerConnection unverändert bleiben.
 *
 * Ablauf:
 *  - Host:   erzeugt den Einladungscode und lauscht auf  deepcore/v1/<raum>/h
 *  - Client: lauscht auf deepcore/v1/<raum>/c/<eigeneId> und meldet sich beim Host an
 *  - Danach werden nur noch WebRTC-Verbindungsdaten (Offer/Answer/ICE) ausgetauscht.
 *    Das eigentliche Spiel läuft direkt zwischen den PCs (DTLS-verschlüsselt), nie über MQTT.
 *
 * Sicherheit:
 *  - <raum> und der Schlüssel werden per PBKDF2 aus dem Einladungscode abgeleitet; der Code selbst
 *    taucht nirgends auf. Alle Nachrichten sind mit AES-GCM verschlüsselt. Wer den Code nicht kennt,
 *    kann sie weder lesen noch gültige Nachrichten einschleusen (werden verworfen).
 *  - Es werden mehrere unabhängige Anbieter parallel genutzt; Duplikate werden herausgefiltert.
 *  - Kein Server-Relay: Klappt keine direkte Verbindung, schlägt der Beitritt mit einer klaren Meldung fehl.
 */
import mqtt from 'mqtt';
import { Emitter } from '../core/util.js';
import { GameConfig } from '../core/GameConfig.js';

export const PUBLIC_BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const PREFIX = 'deepcore/v1/';
const MAX_PLAYERS = GameConfig.net.maxPlayers;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne 0/O/1/I
const enc = new TextEncoder(),
  dec = new TextDecoder();

function randomId(len = 10) {
  const a = new Uint8Array(len);
  crypto.getRandomValues(a);
  return [...a].map((b) => CODE_ALPHABET[b % 32]).join('').toLowerCase();
}

export function makeInviteCode() {
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return [...a].map((b) => CODE_ALPHABET[b % 32]).join('');
}

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Raum-Kennung + Schlüssel aus dem Einladungscode (bewusst langsam, gegen Durchprobieren) */
async function deriveRoom(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code.toUpperCase()), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
  const roomBits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('deepcore-room-v1'), iterations: 150000 }, base, 128);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('deepcore-key-v1'), iterations: 150000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { room: hex(roomBits), key };
}

export class BrokerSignaling extends Emitter {
  constructor(urls = PUBLIC_BROKERS) {
    super();
    this.urls = urls;
    this.supportsRelay = false;
    this.id = null;
    this.clients = [];
    this.role = null;
    this.room = null;
    this.key = null;
    this.code = null;
    this.hostId = null;
    this.info = null;
    /** Host: angemeldete Clients id -> name */
    this.members = new Map();
    this.seen = new Set();
    this.closedByUser = false;
    this._pendingJoin = null;
  }

  /** Verbindet mit allen erreichbaren öffentlichen Servern; fertig, sobald einer steht */
  connect(timeoutMs = 9000) {
    this.id = 'm' + randomId(10);
    return new Promise((resolve, reject) => {
      let done = false,
        failed = 0;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        reject(new Error('Keiner der öffentlichen Lobby-Server ist erreichbar. Besteht eine Internetverbindung?'));
      }, timeoutMs);
      for (const url of this.urls) {
        const c = mqtt.connect(url, { clientId: 'dc_' + randomId(12), connectTimeout: 8000, reconnectPeriod: 3000, keepalive: 30, clean: true });
        c.on('connect', () => {
          if (this._topics) for (const t of this._topics) c.subscribe(t);
          if (!done) {
            done = true;
            clearTimeout(timer);
            resolve(this.id);
          }
        });
        c.on('message', (topic, payload) => this._onRaw(payload));
        c.on('error', () => {
          if (++failed >= this.urls.length && !done) {
            done = true;
            clearTimeout(timer);
            reject(new Error('Die öffentlichen Lobby-Server sind gerade nicht erreichbar.'));
          }
        });
        this.clients.push(c);
      }
    });
  }

  get connected() {
    return this.clients.some((c) => c.connected);
  }

  _subscribe(topic) {
    this._topics = this._topics || new Set();
    this._topics.add(topic);
    for (const c of this.clients) if (c.connected) c.subscribe(topic);
  }

  async _publish(topic, msg) {
    if (!this.key) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const body = enc.encode(JSON.stringify({ ...msg, mid: randomId(8), f: this.id, ts: Date.now() }));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, body);
    const packet = b64(iv) + '.' + b64(ct);
    for (const c of this.clients) if (c.connected) c.publish(topic, packet, { qos: 0 });
  }

  async _onRaw(payload) {
    if (!this.key) return;
    let msg;
    try {
      const [ivs, cts] = payload.toString().split('.');
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(ivs) }, this.key, unb64(cts));
      msg = JSON.parse(dec.decode(pt));
    } catch {
      return; // fremde oder manipulierte Nachricht
    }
    if (!msg || msg.f === this.id || this.seen.has(msg.mid)) return;
    if (Math.abs(Date.now() - (msg.ts || 0)) > 5 * 60 * 1000) return; // uralte Wiederholung
    this.seen.add(msg.mid);
    if (this.seen.size > 2000) this.seen = new Set([...this.seen].slice(-1000));
    this._handle(msg);
  }

  _inbox(id) {
    return id === this.hostId ? `${PREFIX}${this.room}/h` : `${PREFIX}${this.room}/c/${id}`;
  }

  _handle(msg) {
    if (this.role === 'host') {
      switch (msg.t) {
        case 'join': {
          if (!this.open) return;
          if (!this.members.has(msg.f) && this.members.size + 1 >= MAX_PLAYERS) {
            this._publish(this._inboxOfClient(msg.f), { t: 'joinError', error: `Die Welt ist voll (max. ${MAX_PLAYERS} Spieler).` });
            return;
          }
          const fresh = !this.members.has(msg.f);
          this.members.set(msg.f, String(msg.name || 'Spieler').slice(0, 24));
          this._publish(this._inboxOfClient(msg.f), { t: 'joined', code: this.code, hostId: this.id, worldId: this.info?.worldId || '', worldName: String(this.info?.worldName || '').slice(0, 40) });
          if (fresh) this.emit('message', { t: 'peerJoin', peerId: msg.f, name: this.members.get(msg.f) });
          break;
        }
        case 'leave':
          if (this.members.delete(msg.f)) this.emit('message', { t: 'peerLeft', peerId: msg.f });
          break;
        case 'signal':
          if (this.members.has(msg.f)) this.emit('message', { t: 'signal', from: msg.f, data: msg.data });
          break;
      }
    } else if (this.role === 'client') {
      switch (msg.t) {
        case 'joined':
          this.hostId = msg.hostId;
          this._pendingJoin?.resolve({ t: 'joined', code: msg.code, hostId: msg.hostId, worldId: msg.worldId, worldName: msg.worldName });
          this._pendingJoin = null;
          break;
        case 'joinError':
          this._pendingJoin?.reject(new Error(msg.error || 'Beitritt abgelehnt.'));
          this._pendingJoin = null;
          break;
        case 'signal':
          if (msg.f === this.hostId) this.emit('message', { t: 'signal', from: msg.f, data: msg.data });
          break;
        case 'hostLeft':
          if (msg.f === this.hostId) this.emit('message', { t: 'hostLeft' });
          break;
      }
    }
  }

  _inboxOfClient(id) {
    return `${PREFIX}${this.room}/c/${id}`;
  }

  /** Anfragen wie beim Lobby-Server: host | join | checkWorld */
  async request(msg, timeoutMs = 12000) {
    if (msg.t === 'checkWorld') return { t: 'worldInfo', info: null }; // kein zentrales Versionsregister
    if (msg.t === 'host') {
      const code = typeof msg.code === 'string' && /^[A-Z0-9]{6}$/.test(msg.code) ? msg.code : makeInviteCode();
      if (code !== this.code) {
        Object.assign(this, await deriveRoom(code));
        this.code = code;
      }
      this.role = 'host';
      this.hostId = this.id;
      this.info = msg;
      this.open = true;
      this._subscribe(`${PREFIX}${this.room}/h`);
      return { t: 'hosted', code };
    }
    if (msg.t === 'join') {
      const code = String(msg.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 6) throw new Error('Der Einladungscode hat 6 Zeichen.');
      Object.assign(this, await deriveRoom(code));
      this.code = code;
      this.role = 'client';
      this._subscribe(this._inboxOfClient(this.id));
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          this._pendingJoin = null;
          clearInterval(retry);
          reject(new Error('Kein offenes Spiel mit diesem Einladungscode gefunden. Hat der Host die Lobby geöffnet?'));
        }, timeoutMs);
        const ask = () => this._publish(`${PREFIX}${this.room}/h`, { t: 'join', name: msg.name });
        // Anmeldung ein paar Mal wiederholen (QoS 0 kann einzelne Nachrichten verlieren)
        const retry = setInterval(ask, 2500);
        this._pendingJoin = {
          resolve: (r) => {
            clearTimeout(timer);
            clearInterval(retry);
            resolve(r);
          },
          reject: (e) => {
            clearTimeout(timer);
            clearInterval(retry);
            reject(e);
          },
        };
        // kurz warten, bis das Abo steht
        setTimeout(ask, 300);
      });
    }
    return { t: 'ok' };
  }

  send(msg) {
    switch (msg.t) {
      case 'signal':
        this._publish(this._inbox(msg.to), { t: 'signal', data: msg.data });
        break;
      case 'leave':
        if (this.role === 'client' && this.hostId) this._publish(this._inbox(this.hostId), { t: 'leave' });
        if (this.role === 'host') {
          this.open = false;
          for (const id of this.members.keys()) this._publish(this._inboxOfClient(id), { t: 'hostLeft' });
          this.members.clear();
        }
        break;
      // relay / reportRev / ping: ohne eigenen Server nicht verfügbar bzw. nicht nötig
    }
  }

  /** Host: Spieler freigeben, dessen Verbindung beendet ist (Platz wird wieder frei) */
  forget(id) {
    this.members.delete(id);
  }

  close() {
    this.closedByUser = true;
    // ausstehende Abmeldungen noch kurz rausschicken
    setTimeout(() => {
      for (const c of this.clients) {
        try {
          c.end(true);
        } catch {}
      }
      this.clients = [];
      this.emit('close', true);
    }, 400);
  }
}
