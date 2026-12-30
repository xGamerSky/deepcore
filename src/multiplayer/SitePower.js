/**
 * Orte, an denen sich etwas schalten lässt (meta.power: Ort -> true):
 * Stationen auf Glacius brauchen einmalig Brennstoff aus dem gemeinsamen Lager, Steinkreise auf Nexaris die richtige
 * Melodie, Burgen auf Terra den Hebel im Turm, und zwischen den Inseln der Kristallstadt entstehen Lichtbrücken vor den Füßen der Spieler.
 */
import { BLOCK_BY_KEY, resourceName } from '../world/BlockRegistry.js';
import { residentKey } from './Residents.js';
import { lockedDeep } from '../world/deep/DeepRules.js';

/** Eine dieser Mengen genügt */
export const STARTERS = [{ key: 'coal', n: 120 }, { key: 'uranium', n: 6 }];

export const isPowered = (meta, planet, site) => !!meta.power?.[residentKey(planet, site)];

/** Truhen, die erst ein Generator oder eine Melodie freigibt – auch wenn man sich zu ihnen durchgräbt. Liefert den Grund oder '' */
export function lockedAt(state, planet, x, y, z) {
  if (y < -2400) return lockedDeep(state, planet, x, y, z);
  const sites = state.world.gen.sites;
  if (!sites) return '';
  const big = sites.hoardAt(x, y, z),
    site = sites.near(big ? 'large' : 'medium', x, z);
  if (!site || isPowered(state.meta, planet, site)) return '';
  if (big) return !site.power ? '' : site.power.lever ? 'Verriegelt: Erst muss der Hebel oben im Turm umgelegt werden.' : 'Verriegelt: Erst muss der Generator der Station laufen.';
  if (Math.abs(x - site.x) > site.r || Math.abs(z - site.z) > site.r) return '';
  const c = site.ready().power?.chest;
  return c && c.x === x && c.y === y && c.z === z ? 'Verriegelt: Erst muss die Melodie des Steinkreises erklingen.' : '';
}

/** Alles schalten, was noch so dasteht wie am Anfang – Umbauten der Spieler bleiben */
function switchOn(h, site) {
  const key = residentKey(h.cur, site);
  (h.state.meta.power ||= {})[key] = true;
  for (const [x, y, z, block, was] of site.power.on) if (h.state.world.getBlock(x, y, z) === was) h.setBlock(x, y, z, block ? BLOCK_BY_KEY[block].id : 0);
  h.events.push(['pw', key]);
}

/** Einschalten: { x, z: Ort, i: welcher Brennstoff } */
export function onPower(h, pl, msg) {
  const st = h.state,
    eco = st.economy,
    site = st.world.gen.sites?.near('large', msg.x | 0, msg.z | 0),
    p = site?.ready().power;
  if (!p || Math.hypot(pl.p[0] - p.x, pl.p[1] - p.y, pl.p[2] - p.z) > 7) return h.fail(pl.id, 'Geh näher heran.');
  if (isPowered(st.meta, h.cur, site)) return;
  if (p.lever) {
    switchOn(h, site);
    return h.notice(`${pl.name} hat den alten Hebel umgelegt: Tief unter der Burg öffnet sich ein Tor!`);
  }
  const f = STARTERS[msg.i | 0];
  if (!f) return;
  if ((eco.storage[f.key] || 0) < f.n) return h.fail(pl.id, `Dafür fehlt ${resourceName(f.key)} im gemeinsamen Lager.`);
  eco.storage[f.key] -= f.n;
  if (eco.storage[f.key] <= 0) delete eco.storage[f.key];
  switchOn(h, site);
  h.econDirty = true;
  h.notice(`${pl.name} hat die Station wieder eingeschaltet!`);
}

/** Steinkreis: { x, z: Ort, n: angeschlagener Kristall, -1 = Melodie vorspielen } */
export function onSong(h, pl, msg) {
  const st = h.state,
    site = st.world.gen.sites?.near('medium', msg.x | 0, msg.z | 0),
    song = site?.ready().song;
  if (!song || Math.hypot(pl.p[0] - site.x, pl.p[1] - site.y, pl.p[2] - site.z) > site.r + 4) return;
  const n = msg.n | 0;
  if (n >= song.notes.length) return;
  h.events.push(['ml', site.x, site.z, n < 0 ? -1 : n]);
  const key = residentKey(h.cur, site),
    played = ((h.songs ||= new Map()).get(key) || []).concat(n).slice(-song.seq.length);
  h.songs.set(key, n < 0 ? [] : played);
  if (n < 0 || isPowered(st.meta, h.cur, site) || played.join() !== song.seq.join()) return;
  switchOn(h, site);
  h.notice(`${pl.name} hat die Melodie nachgespielt: Der Steinkreis öffnet sich!`);
}

/** So weit vor den Füßen entsteht eine Lichtbrücke */
export const BRIDGE_REACH = 9;

/** Lichtbrücke: { x, z: Ort } – füllt die fehlenden Blöcke rund um den Spieler */
export function onBridge(h, pl, msg) {
  const w = h.state.world,
    site = w.gen.sites?.near('large', msg.x | 0, msg.z | 0),
    [px, py, pz] = pl.p;
  for (const b of site?.bridges || [])
    for (const [x, y, z] of b.cells) if (Math.hypot(x + 0.5 - px, z + 0.5 - pz) < BRIDGE_REACH && Math.abs(y + 1 - py) < 6 && !w.getBlock(x, y, z)) h.setBlock(x, y, z, BLOCK_BY_KEY.lightbridge.id);
}
