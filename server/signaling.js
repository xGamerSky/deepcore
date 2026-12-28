/**
 * DEEPCORE – Lobby- & Signalisierungsserver
 *
 * Aufgaben:
 *  - Räume (Lobbys) mit Einladungscode verwalten (max. 6 Spieler pro Raum).
 *  - WebRTC-Signalisierung (Offer/Answer/ICE) zwischen Host und Clients weiterleiten.
 *  - Relay-Fallback: Falls keine direkte WebRTC-Verbindung zustande kommt,
 *    werden Spielnachrichten über diesen Server weitergeleitet.
 *  - Weltversions-Register: merkt sich pro World-ID den neuesten bekannten
 *    Stand (Revision, Snapshot-ID, Host). Es werden KEINE Weltdaten gespeichert,
 *    nur Metadaten – damit ein Host gewarnt werden kann, wenn er einen älteren
 *    Stand hosten will.
 *
 * Der Server ist bewusst klein gehalten und kann sowohl in den Vite-Dev-Server
 * eingehängt (vite.config.js) als auch eigenständig (server/server.js) laufen.
 */
import { WebSocketServer } from 'ws';
import fs from 'node:fs';
import path from 'node:path';

/** wie GameConfig.net.maxPlayers im Spiel (die Desktop-App enthält src/ nicht, daher hier noch einmal) */
export const MAX_PLAYERS = 6;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne 0/O/1/I

export function createSignaling({ dataDir } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 * 1024 });
  /** @type {Map<string, {code:string, host:any, peers:Map<string,any>, worldId:string, worldName:string}>} */
  const rooms = new Map();
  /** @type {Map<string, any>} */
  const sockets = new Map();
  let nextId = 1;

  // ---------- Weltversions-Register (nur Metadaten) ----------
  const registryFile = dataDir ? path.join(dataDir, 'world-registry.json') : null;
  let registry = {};
  if (registryFile) {
    try {
      registry = JSON.parse(fs.readFileSync(registryFile, 'utf8'));
    } catch {
      registry = {};
    }
  }
  let registryTimer = null;
  function persistRegistry() {
    if (!registryFile) return;
    clearTimeout(registryTimer);
    registryTimer = setTimeout(() => {
      try {
        fs.mkdirSync(path.dirname(registryFile), { recursive: true });
        fs.writeFileSync(registryFile, JSON.stringify(registry, null, 2));
      } catch (e) {
        console.warn('[signaling] Register konnte nicht gespeichert werden:', e.message);
      }
    }, 500);
  }
  function reportRev(worldId, info) {
    if (!worldId || typeof info.rev !== 'number') return;
    const cur = registry[worldId];
    if (!cur || info.rev >= cur.rev) {
      registry[worldId] = {
        rev: info.rev,
        snapshotId: String(info.snapshotId || ''),
        by: String(info.by || '').slice(0, 32),
        at: Date.now(),
      };
      persistRegistry();
    }
  }

  function makeCode() {
    for (let tries = 0; tries < 1000; tries++) {
      let c = '';
      for (let i = 0; i < 6; i++) c += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      if (!rooms.has(c)) return c;
    }
    throw new Error('Kein freier Code');
  }

  function send(ws, msg) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
  }

  function leaveRoom(ws) {
    const room = ws.room ? rooms.get(ws.room) : null;
    ws.room = null;
    if (!room) return;
    if (room.host === ws) {
      // Host weg -> Raum schließen, alle Clients informieren.
      for (const p of room.peers.values()) {
        send(p, { t: 'hostLeft' });
        p.room = null;
      }
      rooms.delete(room.code);
    } else {
      room.peers.delete(ws.id);
      send(room.host, { t: 'peerLeft', peerId: ws.id });
    }
  }

  wss.on('connection', (ws) => {
    ws.id = 'p' + (nextId++).toString(36) + Math.random().toString(36).slice(2, 6);
    ws.room = null;
    ws.isAlive = true;
    sockets.set(ws.id, ws);
    send(ws, { t: 'welcome', id: ws.id });

    ws.on('pong', () => (ws.isAlive = true));

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return; // „null“ ist gültiges JSON, aber keine Nachricht
      switch (msg.t) {
        case 'checkWorld': {
          send(ws, { t: 'worldInfo', reqId: msg.reqId, worldId: msg.worldId, info: registry[msg.worldId] || null });
          break;
        }
        case 'host': {
          leaveRoom(ws);
          // Wiederverwendung eines Codes (z. B. nach kurzer Signalisierungs-Trennung)
          let code = typeof msg.code === 'string' && /^[A-Z0-9]{6}$/.test(msg.code) && !rooms.has(msg.code) ? msg.code : makeCode();
          const room = { code, host: ws, peers: new Map(), worldId: String(msg.worldId || ''), worldName: String(msg.worldName || '').slice(0, 40) };
          rooms.set(code, room);
          ws.room = code;
          ws.name = String(msg.name || 'Host').slice(0, 24);
          reportRev(room.worldId, { rev: msg.rev, snapshotId: msg.snapshotId, by: ws.name });
          send(ws, { t: 'hosted', reqId: msg.reqId, code });
          break;
        }
        case 'join': {
          const code = String(msg.code || '').toUpperCase().trim();
          const room = rooms.get(code);
          if (!room) return send(ws, { t: 'joinError', reqId: msg.reqId, error: 'Kein Spiel mit diesem Einladungscode gefunden.' });
          if (room.peers.size + 1 >= MAX_PLAYERS) return send(ws, { t: 'joinError', reqId: msg.reqId, error: `Die Welt ist voll (max. ${MAX_PLAYERS} Spieler).` });
          leaveRoom(ws);
          room.peers.set(ws.id, ws);
          ws.room = code;
          ws.name = String(msg.name || 'Spieler').slice(0, 24);
          send(ws, { t: 'joined', reqId: msg.reqId, code, hostId: room.host.id, worldId: room.worldId, worldName: room.worldName });
          send(room.host, { t: 'peerJoin', peerId: ws.id, name: ws.name });
          break;
        }
        case 'leave':
          leaveRoom(ws);
          break;
        case 'signal':
        case 'relay': {
          // Weiterleitung nur innerhalb desselben Raums
          const target = sockets.get(msg.to);
          if (!target || !ws.room || target.room !== ws.room) return;
          send(target, { t: msg.t, from: ws.id, data: msg.data });
          break;
        }
        case 'reportRev':
          reportRev(String(msg.worldId || ''), { rev: msg.rev, snapshotId: msg.snapshotId, by: msg.by });
          break;
        case 'ping':
          send(ws, { t: 'pong', ts: msg.ts });
          break;
      }
    });

    // Ohne diesen Empfänger beendet eine kaputte oder zu große Nachricht den ganzen Server ('close' folgt danach)
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      leaveRoom(ws);
      sockets.delete(ws.id);
    });
  });

  // Tote Verbindungen erkennen
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {}
    }
  }, 15000);
  wss.on('close', () => clearInterval(heartbeat));

  /** HTTP-Server anhängen (Upgrade auf Pfad /signal) */
  function attach(httpServer) {
    httpServer.once('close', () => wss.close());
    httpServer.on('upgrade', (req, socket, head) => {
      const url = req.url || '';
      if (!url.startsWith('/signal')) return; // andere Upgrades (z. B. Vite-HMR) ignorieren
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
    });
  }

  return { attach, wss, rooms, registry };
}
