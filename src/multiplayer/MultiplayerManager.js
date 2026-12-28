/**
 * Netzwerk-Fassade für das Spiel.
 *
 * Topologie: Stern – jeder Client ist nur mit dem Host verbunden.
 * Der Host ist autoritativ; auch der lokale Spieler des Hosts schickt seine
 * Anfragen über dieselbe Schnittstelle (Loopback), damit es genau einen Codepfad gibt:
 *
 *   Client/Host-Spieler --sendToHost()--> HostManager --sendTo()/broadcast()--> SyncManager
 *
 * Events:
 *   host-seitig:   'peerOpen'(peerId)  'peerMessage'(peerId, msg)  'peerClose'(peerId, reason)  'lobby'(info)
 *   empfangsseitig:'hostMessage'(msg)  'disconnected'(reason)  'progress'(0..1)
 */
import { Emitter } from '../core/util.js';
import { SignalingClient, defaultSignalingUrl } from './SignalingClient.js';
import { BrokerSignaling } from './BrokerSignaling.js';

/**
 * Verbindet mit der Lobby:
 *  - eigener Server, falls unter „Netzwerk (erweitert)“ eingetragen
 *  - sonst öffentliche Gratis-MQTT-Server (funktioniert übers Internet, ohne eigenen Server)
 *  - sind die nicht erreichbar: lokaler Lobby-Server (nur dieser PC / eingetragenes Netzwerk)
 */
async function connectSignaling() {
  if (localStorage.getItem('deepcore.signalingUrl')) {
    const s = new SignalingClient();
    await s.connect();
    return s;
  }
  const b = new BrokerSignaling();
  try {
    await b.connect();
    return b;
  } catch (e) {
    b.close();
    try {
      const s = new SignalingClient(defaultSignalingUrl());
      await s.connect(3000);
      return s;
    } catch {
      throw e;
    }
  }
}
import { PeerConnection } from './PeerManager.js';

export const LOCAL_HOST_ID = 'host';

export class MultiplayerManager extends Emitter {
  constructor() {
    super();
    this.role = null; // 'host' | 'client'
    this.localId = LOCAL_HOST_ID;
    this.signaling = null;
    /** @type {Map<string, PeerConnection>} */
    this.peers = new Map();
    this.hostPeer = null;
    this.code = null;
    this.lobbyOpen = false;
    this.lobbyInfo = null;
    this._disconnected = false;
  }

  get isHost() {
    return this.role === 'host';
  }

  // =========================================================== HOST

  startHost() {
    this.role = 'host';
    this.localId = LOCAL_HOST_ID;
  }

  /** Fragt beim Lobby-Server den neuesten bekannten Stand einer Welt ab */
  async checkWorld(worldId) {
    const sig = this.signaling?.connected ? this.signaling : await connectSignaling();
    try {
      const res = await sig.request({ t: 'checkWorld', worldId });
      return res.info;
    } finally {
      if (sig !== this.signaling) sig.close();
    }
  }

  /** Öffnet die Welt für Mitspieler und liefert den Einladungscode */
  async openLobby(info) {
    if (!this.isHost) throw new Error('Nur der Host kann eine Lobby öffnen.');
    this.lobbyInfo = info;
    if (!this.signaling || !this.signaling.connected) {
      this.signaling = await connectSignaling();
      this.signaling.on('message', (m) => this._onHostSignal(m));
      this.signaling.on('close', (byUser) => this._onHostSignalingClosed(byUser));
    }
    const res = await this.signaling.request({ t: 'host', code: this.code, ...info });
    this.code = res.code;
    this.lobbyOpen = true;
    this.emit('lobby', { open: true, code: this.code });
    return this.code;
  }

  _onHostSignalingClosed(byUser) {
    if (byUser || !this.lobbyOpen) return;
    // Lobby-Server getrennt: bestehende direkte Verbindungen laufen weiter,
    // Beitritte sind erst nach erneuter Registrierung (gleicher Code) wieder möglich.
    this.emit('lobby', { open: true, code: this.code, signalingLost: true });
    this.signaling = null;
    clearTimeout(this._reconnectTimer);
    this._reconnectTimer = setTimeout(() => {
      if (this.lobbyOpen) this.openLobby(this.lobbyInfo).catch(() => this._onHostSignalingClosed(false));
    }, 4000);
  }

  _onHostSignal(m) {
    switch (m.t) {
      case 'peerJoin': {
        const peer = new PeerConnection({ peerId: m.peerId, signaling: this.signaling, initiator: true });
        peer.remoteName = m.name;
        this.peers.set(m.peerId, peer);
        peer.on('open', () => this.emit('peerOpen', m.peerId));
        peer.on('message', (msg) => this.emit('peerMessage', m.peerId, msg));
        peer.on('close', (reason) => {
          if (this.peers.get(m.peerId) === peer) this.peers.delete(m.peerId);
          this.signaling?.forget?.(m.peerId);
          this.emit('peerClose', m.peerId, reason);
        });
        peer.start();
        break;
      }
      case 'peerLeft': {
        const p = this.peers.get(m.peerId);
        if (p) p.close();
        break;
      }
      case 'signal':
        this.peers.get(m.from)?.handleSignal(m.data);
        break;
      case 'relay':
        this.peers.get(m.from)?.handleRelay(m.data);
        break;
    }
  }

  closeLobby() {
    this.lobbyOpen = false;
    clearTimeout(this._reconnectTimer);
    for (const p of this.peers.values()) p.close();
    this.peers.clear();
    this.signaling?.send({ t: 'leave' });
    this.signaling?.close();
    this.signaling = null;
    this.emit('lobby', { open: false });
  }

  kick(peerId) {
    this.peers.get(peerId)?.close();
  }

  /** Nachricht an einen Spieler (Host-Seite). Der lokale Spieler wird per Loopback bedient. */
  sendTo(peerId, msg, unreliable = false) {
    if (peerId === this.localId) {
      queueMicrotask(() => this.emit('hostMessage', msg));
      return;
    }
    this.peers.get(peerId)?.send(msg, unreliable);
  }

  /** Nachricht an alle verbundenen Clients (optional inkl. lokalem Spieler) */
  /** Host: Nachricht nur an das eigene Spiel zustellen (wie includeLocal) */
  deliverLocal(msg) {
    queueMicrotask(() => this.emit('hostMessage', msg));
  }

  broadcast(msg, { includeLocal = false, except = null, unreliable = false } = {}) {
    if (includeLocal && except !== this.localId) queueMicrotask(() => this.emit('hostMessage', msg));
    if (!this.peers.size) return;
    // Nur einmal serialisieren wäre effizienter; PeerConnection.send ist hier einfach gehalten.
    for (const [id, p] of this.peers) if (id !== except && p.mode !== 'connecting') p.send(msg, unreliable);
  }

  reportRev(worldId, rev, snapshotId, by) {
    this.signaling?.send({ t: 'reportRev', worldId, rev, snapshotId, by });
  }

  // =========================================================== CLIENT

  /** Tritt einer Welt per Einladungscode bei. Löst auf, sobald der Datenkanal offen ist. */
  async join(code, name) {
    this.role = 'client';
    this._disconnected = false;
    try {
      this.signaling = await connectSignaling();
    } catch (e) {
      throw Object.assign(e, { offline: true }); // schon der Lobby-Server fehlt: Über den Host sagt das nichts
    }
    this.localId = this.signaling.id;
    const res = await this.signaling.request({ t: 'join', code, name });
    this.code = res.code;
    this.joinInfo = res;
    const peer = (this.hostPeer = new PeerConnection({ peerId: res.hostId, signaling: this.signaling, initiator: false }));
    this.signaling.on('message', (m) => {
      if (m.t === 'signal' && m.from === res.hostId) peer.handleSignal(m.data);
      else if (m.t === 'relay' && m.from === res.hostId) peer.handleRelay(m.data);
      else if (m.t === 'hostLeft') this._hostLeft(peer);
    });
    this.signaling.on('close', (byUser) => {
      if (!byUser && peer.mode === 'relay') this._clientLost('Verbindung zum Relay-Server verloren.');
    });
    peer.on('message', (msg) => {
      this._heard = performance.now();
      this.emit('hostMessage', msg);
    });
    peer.on('progress', (p) => {
      this._heard = performance.now();
      this.emit('progress', p);
    });
    peer.on('close', (reason) => this._clientLost('Verbindung zum Host verloren (' + reason + ').'));
    peer.start();

    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () =>
          reject(
            new Error(
              this.signaling?.supportsRelay === false
                ? 'Keine direkte Verbindung zum Host möglich – eines der Netzwerke blockiert sie (z. B. Firmen-/Uni-Netz oder Mobilfunk-Hotspot). Anderes Netzwerk probieren oder unter „Netzwerk (erweitert)“ einen TURN-Server eintragen.'
                : 'Verbindung zum Host konnte nicht aufgebaut werden.',
            ),
          ),
        30000,
      );
      // Host während des Beitritts weg (z. B. gerade abgereist): nicht erst die 30 s abwarten
      const off = this.on('disconnected', (reason) => {
        clearTimeout(timer);
        off();
        reject(new Error(reason));
      });
      peer.on('open', () => {
        clearTimeout(timer);
        off();
        resolve();
      });
    });
    return res;
  }

  /**
   * Der Lobby-Server meldet den Host ab. Riss nur dessen Draht zum Server, läuft das Spiel direkt weiter: Dann zählt, ob er sich
   * noch meldet (Positionen schickt er ständig). Ist er wirklich weg, schließt meist schon der Datenkanal.
   */
  _hostLeft(peer) {
    const reason = 'Der Host hat die Sitzung verlassen.';
    if (peer.mode !== 'direct') return this._clientLost(reason);
    setTimeout(() => {
      if (!(performance.now() - this._heard < 4000)) this._clientLost(reason);
    }, 6000);
  }

  _clientLost(reason) {
    if (this._disconnected) return;
    this._disconnected = true;
    this.emit('disconnected', reason);
  }

  get connectionMode() {
    return this.hostPeer?.mode || null;
  }

  sendToHost(msg, unreliable = false) {
    if (this.isHost) {
      queueMicrotask(() => this.emit('peerMessage', this.localId, msg));
      return;
    }
    this.hostPeer?.send(msg, unreliable);
  }

  // =========================================================== ALLGEMEIN

  shutdown() {
    this._disconnected = true;
    clearTimeout(this._reconnectTimer);
    this.lobbyOpen = false;
    for (const p of this.peers.values()) p.close();
    this.peers.clear();
    this.hostPeer?.close();
    this.hostPeer = null;
    this.signaling?.send({ t: 'leave' });
    this.signaling?.close();
    this.signaling = null;
    this._h.clear();
  }
}
