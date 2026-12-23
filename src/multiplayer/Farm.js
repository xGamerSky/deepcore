/**
 * Gefütterte und gezähmte Tiere (seit 0.11.2), Host-Seite. Sie gehören zum Spielstand des Planeten
 * (state.tame: id -> { id, k, x, y, z, yaw, fed, tame, sit, pet, pid, by }) und sind für alle Spieler dieselben.
 * x/y/z ist die Stelle, an der das Tier Platz macht bzw. um die es herumläuft; das Laufen selbst zeigt jeder Rechner.
 *   k = Tierart · fed = gefressene Portionen · sit = macht Platz · pet = Haustier aus dem Charaktereditor
 */
import { uid } from '../core/util.js';

/** Höchstzahl je Planet */
export const MAX_TAME = 80;
const r2 = (v) => Math.round(v * 100) / 100;

export function onAnimal(host, pl, msg) {
  const all = host.state.tame;
  /** Neuer Stand als neues Objekt: daran erkennt die Darstellung die Änderung */
  const put = (old, patch) => {
    const e = { ...old, ...patch };
    all.set(e.id, e);
    host.events.push(['an', { ...e }]);
    return e;
  };
  const spot = () => ({ x: r2(msg.x), y: r2(msg.y), z: r2(msg.z), yaw: r2(+msg.yaw || 0) });
  const drop = (e) => {
    all.delete(e.id);
    host.events.push(['an-', e.id]);
  };
  const near = (reach) => Math.hypot(msg.x - pl.p[0], msg.y - pl.p[1], msg.z - pl.p[2]) <= reach; // auch falsch bei NaN
  if (msg.op === 'new') {
    if (!/^[a-z_]{2,20}$/.test(String(msg.k)) || !near(24)) return;
    const pet = msg.pet ? 1 : 0;
    // Haustiere aus dem Editor gibt es je Spieler nur einmal
    if (pet) for (const e of [...all.values()]) if (e.pet && e.pid === pl.profileId) drop(e);
    if (all.size >= MAX_TAME) return host.fail(pl.id, `Hier leben schon ${MAX_TAME} gefütterte Tiere.`);
    const tame = msg.tame || pet ? 1 : 0;
    const e = put({ id: uid(), k: String(msg.k), ...spot(), fed: 1, tame, sit: tame && msg.sit ? 1 : 0, pet, pid: pl.profileId, by: pl.name });
    return host.reply(pl.id, { t: 'animal', op: 'new', ref: msg.ref, id: e.id });
  }
  const e = all.get(String(msg.id));
  if (!e) return;
  if (msg.op === 'feed') {
    if (e.tame) return;
    const fed = e.fed + 1,
      tame = fed >= Math.max(2, Math.min(6, msg.need | 0)) ? 1 : 0;
    put(e, tame ? { fed, tame, pid: pl.profileId, by: pl.name } : { fed });
    return host.reply(pl.id, { t: 'animal', op: 'fed', id: e.id, k: e.k, tame, fed });
  }
  if (msg.op === 'move') {
    // folgt einem Spieler mit Futter: neue Stelle, um die es herumläuft
    if (e.sit || !near(24)) return;
    put(e, spot());
    return;
  }
  // Befehle nur vom Besitzer (oder vom Host, falls der Besitzer nicht mehr mitspielt)
  if (!e.tame) return;
  if (e.pid !== pl.profileId && pl.id !== host.net.localId) return host.fail(pl.id, `Dieses Tier gehört ${e.by}.`);
  if (msg.op === 'take') {
    drop(e);
    return host.reply(pl.id, { t: 'animal', op: 'took', k: e.k, pet: e.pet });
  }
  if (msg.op === 'sit') put(e, { sit: msg.on ? 1 : 0, ...(near(24) ? spot() : {}) });
}
