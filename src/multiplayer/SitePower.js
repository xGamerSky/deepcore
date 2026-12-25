/**
 * Stillgelegte Stationen (Glacius) wieder einschalten: Der Generator braucht einmalig Brennstoff aus dem gemeinsamen
 * Lager. Danach gehen die Lampen an, das Eis taut und die Schatzkammer öffnet sich (meta.power: Ort -> true).
 */
import { BLOCK_BY_KEY, resourceName } from '../world/BlockRegistry.js';
import { residentKey } from './Residents.js';

/** Eine dieser Mengen genügt */
export const STARTERS = [{ key: 'coal', n: 120 }, { key: 'uranium', n: 6 }];

export const isPowered = (meta, planet, site) => !!meta.power?.[residentKey(planet, site)];

/** Haupttruhe einer Station ohne Strom: Sie bleibt verriegelt, auch wenn man sich zu ihr durchgräbt */
export function lockedAt(state, planet, x, y, z) {
  const sites = state.world.gen.sites;
  if (!sites?.hoardAt(x, y, z)) return false;
  const site = sites.near('large', x, z);
  return !!site.power && !isPowered(state.meta, planet, site);
}

/** Einschalten: { x, z: Ort, i: welcher Brennstoff } */
export function onPower(h, pl, msg) {
  const st = h.state,
    eco = st.economy,
    site = st.world.gen.sites?.near('large', msg.x | 0, msg.z | 0),
    p = site?.ready().power;
  if (!p || Math.hypot(pl.p[0] - p.x, pl.p[1] - p.y, pl.p[2] - p.z) > 7) return h.fail(pl.id, 'Geh näher heran.');
  if (isPowered(st.meta, h.cur, site)) return;
  const f = STARTERS[msg.i | 0];
  if (!f) return;
  if ((eco.storage[f.key] || 0) < f.n) return h.fail(pl.id, `Dafür fehlt ${resourceName(f.key)} im gemeinsamen Lager.`);
  eco.storage[f.key] -= f.n;
  if (eco.storage[f.key] <= 0) delete eco.storage[f.key];
  const key = residentKey(h.cur, site);
  (st.meta.power ||= {})[key] = true;
  for (const [x, y, z, block, was] of p.on) {
    // nur, was noch so dasteht wie am Anfang – Umbauten der Spieler bleiben
    if (st.world.getBlock(x, y, z) === was) h.setBlock(x, y, z, block ? BLOCK_BY_KEY[block].id : 0);
  }
  h.events.push(['pw', key]);
  h.econDirty = true;
  h.notice(`${pl.name} hat die Station wieder eingeschaltet!`);
}
