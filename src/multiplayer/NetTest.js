/**
 * Verbindungstest für den Online-Multiplayer – hilft bei der Fehlersuche zwischen zwei Haushalten.
 *
 * 1. Lobby: Sind die öffentlichen Vermittlungs-Server erreichbar? (Senden + Empfangen, mit Laufzeit)
 * 2. Direktverbindung: Findet WebRTC eine öffentliche Adresse (STUN)? Bekommt der PC bei zwei
 *    verschiedenen STUN-Servern denselben öffentlichen Port, ist das NAT „gutmütig“ und direkte
 *    Verbindungen klappen fast immer. Wechselnde Ports = „symmetrisches“ NAT, dann scheitert es eher.
 *
 * Es werden keine IP-Adressen angezeigt oder verschickt.
 */
import mqtt from 'mqtt';
import { PUBLIC_BROKERS } from './BrokerSignaling.js';

function probeBroker(url) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const topic = 'deepcore/probe/' + Math.random().toString(36).slice(2);
    let done = false;
    const c = mqtt.connect(url, { connectTimeout: 6000, reconnectPeriod: 0 });
    const finish = (ok, err) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        c.end(true);
      } catch {}
      resolve({ url, ok, ms: Math.round(performance.now() - t0), err });
    };
    const timer = setTimeout(() => finish(false, 'Zeitüberschreitung'), 8000);
    c.on('connect', () => c.subscribe(topic, () => c.publish(topic, 'ping')));
    c.on('message', () => finish(true));
    c.on('error', (e) => finish(false, e?.message || 'Fehler'));
  });
}

/**
 * Eine Verbindung, zwei STUN-Server: Liefert derselbe lokale Port bei beiden Servern dieselbe
 * öffentliche Abbildung, entsteht nur ein Kandidat – sonst zwei mit unterschiedlichen Ports.
 */
function stunMappings() {
  return new Promise((resolve) => {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] });
    const found = { byBase: new Map(), v4: 0, v6: false };
    const finish = () => {
      clearTimeout(timer);
      try {
        pc.close();
      } catch {}
      resolve(found);
    };
    const timer = setTimeout(finish, 5000);
    pc.createDataChannel('probe');
    pc.onicecandidate = (e) => {
      if (!e.candidate) return finish();
      const c = e.candidate;
      if (c.type !== 'srflx') return;
      if ((c.address || '').includes(':')) {
        found.v6 = true;
        return;
      }
      found.v4++;
      const key = c.relatedPort ?? 'x';
      if (!found.byBase.has(key)) found.byBase.set(key, new Set());
      found.byBase.get(key).add(c.port);
    };
    pc.createOffer().then((o) => pc.setLocalDescription(o));
  });
}

/**
 * @returns {Promise<{level:'good'|'warn'|'bad', title:string, lines:string[]}>}
 */
export async function runNetTest() {
  const [brokers, st] = await Promise.all([Promise.all(PUBLIC_BROKERS.map(probeBroker)), stunMappings()]);
  const lines = [];
  const okBrokers = brokers.filter((r) => r.ok);
  for (const r of brokers) {
    const name = new URL(r.url).hostname;
    lines.push(r.ok ? `✓ Lobby-Server ${name}: erreichbar (${r.ms} ms)` : `✗ Lobby-Server ${name}: nicht erreichbar (${r.err})`);
  }
  let nat;
  if (!st.v4 && !st.v6) nat = 'blocked';
  else if (!st.v4) nat = 'easy'; // nur IPv6 – kein NAT
  else nat = [...st.byBase.values()].some((ports) => ports.size > 1) ? 'symmetric' : 'easy';
  if (nat === 'easy') lines.push('✓ Direktverbindungen: Netzwerk ist gut geeignet (öffentliche Adresse gefunden, gleichbleibender Port).');
  else if (nat === 'symmetric') lines.push('⚠ Direktverbindungen: Der Router wechselt die Ports (symmetrisches NAT). Mit vielen Mitspielern klappt es trotzdem, mit manchen nicht.');
  else lines.push('✗ Direktverbindungen: Keine öffentliche Adresse ermittelbar – das Netzwerk blockiert vermutlich WebRTC/UDP (Firmen-/Uni-Netz, VPN?).');
  if (st.v6) lines.push('✓ IPv6 verfügbar.');

  let level = 'good',
    title = 'Online-Multiplayer sollte funktionieren.';
  if (!okBrokers.length) {
    level = 'bad';
    title = 'Die Lobby-Server sind nicht erreichbar – Einladungscodes funktionieren gerade nicht.';
  } else if (nat === 'blocked') {
    level = 'bad';
    title = 'Dieses Netzwerk blockiert direkte Verbindungen – Mitspielen übers Internet wird hier scheitern.';
  } else if (nat === 'symmetric' || okBrokers.length < brokers.length) {
    level = 'warn';
    title = 'Online-Multiplayer funktioniert wahrscheinlich, aber eingeschränkt.';
  }
  return { level, title, lines };
}

export function netTestHtml(result) {
  if (!result) return '';
  if (result === 'running') return '<div class="nettest muted">⏳ Teste Verbindung … (bis zu 8 s)</div>';
  return `<div class="nettest notice ${result.level === 'good' ? 'info' : result.level}"><b>${result.title}</b><ul>${result.lines.map((l) => `<li>${l}</li>`).join('')}</ul></div>`;
}
