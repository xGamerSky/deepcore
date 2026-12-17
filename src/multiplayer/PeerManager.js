/**
 * Eine Verbindung zu einem Mitspieler.
 *
 * Primär: WebRTC mit zwei DataChannels
 *   - "game": zuverlässig & geordnet (Weltänderungen, Anfragen, Snapshots)
 *   - "pos":  unzuverlässig & ungeordnet (Spielerbewegungen; Verluste egal)
 * Fallback: Relay über den Signalisierungsserver, falls nach `relayFallbackMs`
 * kein DataChannel offen ist (z. B. symmetrisches NAT ohne TURN).
 * Der Host (Initiator) entscheidet über den Relay-Modus und teilt ihn dem Client mit,
 * damit beide Seiten konsistent denselben Weg nutzen (keine Umsortierung von Nachrichten).
 *
 * Große Nachrichten (z. B. kompletter Weltstand beim Beitritt) werden fragmentiert.
 */
import { Emitter } from '../core/util.js';
import { GameConfig } from '../core/GameConfig.js';

const RELAY_SWITCH = '__relay__';
let fragCounter = 0;

export function getIceServers() {
  const servers = [...GameConfig.net.iceServers];
  try {
    const turn = JSON.parse(localStorage.getItem('deepcore.turn') || 'null');
    if (turn && turn.urls) servers.push(turn);
  } catch {}
  return servers;
}

export class PeerConnection extends Emitter {
  constructor({ peerId, signaling, initiator }) {
    super();
    this.peerId = peerId;
    this.signaling = signaling;
    this.initiator = initiator;
    this.mode = 'connecting'; // connecting | direct | relay | closed
    this.pc = null;
    this.game = null;
    this.pos = null;
    this.frags = new Map();
    this.queue = [];
    this.pendingCandidates = [];
    this.stats = { sent: 0, recv: 0 };
  }

  start() {
    const pc = (this.pc = new RTCPeerConnection({ iceServers: getIceServers() }));
    pc.onicecandidate = (e) => {
      if (e.candidate) this.signaling.send({ t: 'signal', to: this.peerId, data: { candidate: e.candidate.toJSON() } });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        if (this.mode === 'direct') this._closed('WebRTC-Verbindung verloren');
      }
    };
    if (this.initiator) {
      this._setupChannel((this.game = pc.createDataChannel('game', { ordered: true })));
      this._setupChannel((this.pos = pc.createDataChannel('pos', { ordered: false, maxRetransmits: 0 })));
      pc.createOffer()
        .then((o) => pc.setLocalDescription(o))
        .then(() => this.signaling.send({ t: 'signal', to: this.peerId, data: { sdp: pc.localDescription.toJSON() } }))
        .catch((e) => console.warn('[peer] Offer fehlgeschlagen', e));
      // Relay-Fallback, falls keine direkte Verbindung zustande kommt
      // (nur mit eigenem Lobby-Server – über öffentliche Server wird nie Spielverkehr geleitet)
      this._relayTimer = setTimeout(() => {
        if (this.mode !== 'connecting') return;
        if (this.signaling.supportsRelay === false) {
          this._relayTimer = setTimeout(() => {
            if (this.mode === 'connecting') this._closed('Keine direkte Verbindung möglich');
          }, 25000);
          return;
        }
        console.info('[peer] Keine direkte Verbindung – nutze Server-Relay für', this.peerId);
        this.signaling.send({ t: 'relay', to: this.peerId, data: RELAY_SWITCH });
        this._open('relay');
      }, GameConfig.net.relayFallbackMs);
    } else {
      pc.ondatachannel = (e) => {
        if (e.channel.label === 'game') this.game = e.channel;
        else this.pos = e.channel;
        this._setupChannel(e.channel);
      };
    }
  }

  async handleSignal(data) {
    const pc = this.pc;
    if (!pc) return;
    try {
      if (data.sdp) {
        await pc.setRemoteDescription(data.sdp);
        for (const c of this.pendingCandidates) await pc.addIceCandidate(c).catch(() => {});
        this.pendingCandidates = [];
        if (data.sdp.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          this.signaling.send({ t: 'signal', to: this.peerId, data: { sdp: pc.localDescription.toJSON() } });
        }
      } else if (data.candidate) {
        if (!pc.remoteDescription) this.pendingCandidates.push(data.candidate);
        else await pc.addIceCandidate(data.candidate).catch(() => {});
      }
    } catch (e) {
      console.warn('[peer] Signal-Fehler', e);
    }
  }

  /** Nachricht vom Server-Relay */
  handleRelay(data) {
    if (data === RELAY_SWITCH) {
      if (this.mode === 'connecting') this._open('relay');
      else if (this.mode === 'direct' && !this.initiator) this.mode = 'relay'; // Host hat entschieden
      return;
    }
    if (this.mode !== 'closed') this._receive(data);
  }

  _setupChannel(ch) {
    ch.binaryType = 'arraybuffer';
    ch.bufferedAmountLowThreshold = 512 * 1024;
    ch.onopen = () => {
      if (ch.label === 'game' && this.mode === 'connecting') this._open('direct');
    };
    ch.onclose = () => {
      if (ch.label === 'game' && this.mode === 'direct') this._closed('Datenkanal geschlossen');
    };
    ch.onmessage = (e) => this._receive(e.data);
    ch.onbufferedamountlow = () => this._flushQueue();
  }

  _open(mode) {
    clearTimeout(this._relayTimer);
    this.mode = mode;
    this.emit('open', mode);
  }

  _closed(reason) {
    if (this.mode === 'closed') return;
    this.mode = 'closed';
    clearTimeout(this._relayTimer);
    this.emit('close', reason);
  }

  _receive(raw) {
    this.stats.recv++;
    if (typeof raw !== 'string') return;
    if (raw.startsWith('F|')) {
      // Fragment: F|id|index|count|payload
      const p1 = raw.indexOf('|', 2),
        p2 = raw.indexOf('|', p1 + 1),
        p3 = raw.indexOf('|', p2 + 1);
      const id = raw.slice(2, p1),
        i = +raw.slice(p1 + 1, p2),
        n = +raw.slice(p2 + 1, p3);
      let f = this.frags.get(id);
      if (!f) this.frags.set(id, (f = { parts: new Array(n), got: 0 }));
      if (f.parts[i] === undefined) f.got++;
      f.parts[i] = raw.slice(p3 + 1);
      this.emit('progress', f.got / n);
      if (f.got === n) {
        this.frags.delete(id);
        this._deliver(f.parts.join(''));
      }
      return;
    }
    this._deliver(raw);
  }

  _deliver(str) {
    let msg;
    try {
      msg = JSON.parse(str);
    } catch {
      return;
    }
    this.emit('message', msg);
  }

  /** Sendet eine Nachricht. unreliable=true nutzt den "pos"-Kanal (falls direkt verbunden). */
  send(msg, unreliable = false) {
    if (this.mode !== 'direct' && this.mode !== 'relay') return false;
    const str = JSON.stringify(msg);
    this.stats.sent++;
    if (this.mode === 'relay') {
      this.signaling.send({ t: 'relay', to: this.peerId, data: str });
      return true;
    }
    if (unreliable && this.pos && this.pos.readyState === 'open') {
      if (this.pos.bufferedAmount < 64 * 1024) this.pos.send(str);
      return true;
    }
    const max = GameConfig.net.fragmentSize;
    if (str.length <= max) this._sendReliable(str);
    else {
      const id = (++fragCounter).toString(36);
      const n = Math.ceil(str.length / max);
      for (let i = 0; i < n; i++) this._sendReliable(`F|${id}|${i}|${n}|${str.slice(i * max, (i + 1) * max)}`);
    }
    return true;
  }

  _sendReliable(str) {
    const ch = this.game;
    if (!ch || ch.readyState !== 'open') return;
    if (this.queue.length || ch.bufferedAmount > 4 * 1024 * 1024) this.queue.push(str);
    else ch.send(str);
  }

  _flushQueue() {
    const ch = this.game;
    while (this.queue.length && ch && ch.readyState === 'open' && ch.bufferedAmount < 2 * 1024 * 1024) ch.send(this.queue.shift());
  }

  close() {
    clearTimeout(this._relayTimer);
    try {
      this.game?.close();
      this.pos?.close();
      this.pc?.close();
    } catch {}
    this._closed('geschlossen');
  }
}
