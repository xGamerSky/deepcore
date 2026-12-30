/**
 * Die Tiefe beim Host (seit 0.17): Truhen, Schlüssel, Tore, Rätsel, Schatzkarten, Mineralien, Vitrinen, Tiefenvolk und Herz.
 * Änderungen am gemeinsamen Stand gehen als ['dp', was, Wert] an alle (auch an Spieler auf anderen Planeten).
 */
import { BLOCKS, BLOCK_BY_KEY, resourceName } from '../world/BlockRegistry.js';
import { residentState, RESTOCK_MIN } from './Residents.js';
import { deepState, gateKey, folkKey, siteAt, deepLoot, nearestCache, folkOffers, folkName, stockOf, MAX_FINDS, HEART_CORES } from '../world/deep/DeepRules.js';
import { mineralOf, mineralSeed, mineralWorth } from '../world/deep/Minerals.js';
import { crystalsAt } from '../world/deep/GiantCrystals.js';
import { hash3 } from '../world/Noise.js';

const near = (pl, q, d) => q && Math.hypot(pl.p[0] - q.x, pl.p[1] - q.y, pl.p[2] - q.z) <= d;
const push = (h, what, v) => h.events.push(['dp', what, v]);

function setKeys(h, n) {
  deepState(h.state.meta).keys = n;
  push(h, 'keys', n);
}

/** Ein Mineral in die Sammlung legen; liefert es, oder null, wenn die Sammlung voll ist */
export function addFind(h, pl, x, y, z, tries = 1, base = null) {
  const st = deepState(h.state.meta);
  if (st.finds.length >= MAX_FINDS) {
    if (pl) h.fail(pl.id, 'Die Mineraliensammlung ist voll. Verkauft erst ein paar Stücke.');
    return null;
  }
  const f = { s: mineralSeed(base ?? Math.floor(hash3(x, y, z, h.state.world.gen.seed ^ 0x71e) * 2147483647), tries), d: Math.max(0, -1 - y), p: h.cur };
  st.finds.push(f);
  push(h, 'find', f);
  if (pl) h.reply(pl.id, { t: 'mineral', f });
  const r = mineralOf(f.s).rarity;
  if (r === 3 && pl) h.notice(`${pl.name} hat ein legendäres Mineral gefunden: ${mineralOf(f.s).stem}!`);
  return f;
}

/** Schatzkarte: führt zur nächsten verborgenen Schatzkammer und setzt gleich einen Wegpunkt */
export function addMap(h, pl) {
  const s = nearestCache(h.state, h.cur, Math.floor(pl.p[0]), Math.floor(pl.p[1]), Math.floor(pl.p[2]));
  if (!s) return false;
  const st = deepState(h.state.meta),
    m = { p: h.cur, x: s.x, y: s.y, z: s.z };
  st.maps.push(m);
  push(h, 'maps', st.maps.map((q) => ({ ...q })));
  h.notice(`${pl.name} hat eine Schatzkarte gefunden: Eine Schatzkammer liegt ${Math.round(Math.hypot(s.x - pl.p[0], s.z - pl.p[2]))} m entfernt in ${-s.y} m Tiefe.`);
  h.onWaypoint?.(pl, { op: 'add', n: 'Schatzkarte', x: s.x, y: s.y - s.cavern.down + 1, z: s.z });
  return true;
}

/** Truhe unterhalb von 2.500 m: Beute eintragen, alles Besondere gleich ausgeben. Liefert { items, cores } oder null */
export function openDeepChest(h, pl, x, y, z) {
  const D = h.state.world.gen.deep;
  if (!D || y > -D.from) return null;
  const site = D.near(x, y, z),
    loot = deepLoot(h.state.world.gen, x, y, z);
  if (!pl) return loot;
  const st = deepState(h.state.meta);
  if (loot.key) {
    setKeys(h, st.keys + 1);
    h.notice(`${pl.name} hat einen Tiefenschlüssel gefunden! (${st.keys} am Schlüsselbund)`);
  }
  if (loot.mineral) addFind(h, pl, x, y, z, loot.mineral);
  if (loot.hoard) {
    // die Karte dorthin ist jetzt erledigt
    const left = st.maps.filter((m) => !(m.p === h.cur && m.x === site.x && m.y === site.y && m.z === site.z));
    if (left.length !== st.maps.length) push(h, 'maps', (st.maps = left).map((q) => ({ ...q })));
    h.notice(`${pl.name} hat eine verborgene Schatzkammer geöffnet!`);
  }
  if (loot.map) addMap(h, pl);
  return loot;
}

/** Mineralstufe abgebaut (von Hand, mit Dynamit oder vom Bohrer) */
export const onMineral = (h, pl, x, y, z) => addFind(h, pl, x, y, z);

/** Ein Block ist weg (was: vorher): Riesenkristalle, zu denen er gehört oder die darauf wuchsen, zerspringen ganz */
export function shatter(h, x, y, z, was) {
  const w = h.state.world,
    D = w.gen.deep,
    site = D && y <= -D.from && D.near(x, y, z)?.ready();
  if (!site) return;
  const big = (id) => !!BLOCKS[id]?.key.startsWith('bigcrystal'),
    hit = big(BLOCK_BY_KEY[was]?.id);
  for (const c of crystalsAt(site, x, y, z)) {
    if (h.breaking?.has(c)) continue;
    const left = c.cells.map((q) => [q[0] + site.x, q[1] + site.y, q[2] + site.z]).filter((q) => big(w.getBlock(...q)));
    // Wo er schon zersprungen ist, darf man wieder bauen und graben
    if (!left.length && !hit) continue;
    (h.breaking ||= new Set()).add(c);
    const drop = BLOCKS[left.length ? w.getBlock(...left[0]) : BLOCK_BY_KEY[was].id].drop;
    for (const q of left) h.setBlock(...q, 0);
    h.breaking.delete(c);
    if (left.length > 3) h.spawnDrop(drop, Math.min(24, Math.round(left.length / 4)), x, y, z);
  }
}

function openGate(h, pl, site, i) {
  const st = deepState(h.state.meta),
    key = gateKey(h.cur, site, i);
  st.gates[key] = 1;
  for (const c of site.gates[i].cells) h.setBlock(c.x, c.y, c.z, 0);
  push(h, 'gate', key);
  h.bcast({ t: 'fx', k: 'gate', x: site.gates[i].at.x, y: site.gates[i].at.y, z: site.gates[i].at.z }, { includeLocal: true });
}

/** Alles, was man in der Tiefe bedienen kann: { op, … } */
export function onDeep(h, pl, msg) {
  const st = deepState(h.state.meta),
    gen = h.state.world.gen,
    op = msg.op;
  if (op === 'sell' || op === 'show') return op === 'sell' ? sell(h, pl, msg) : show(h, pl, msg);
  const site = siteAt(gen, msg.x | 0, msg.y | 0, msg.z | 0);
  if (!site) return;
  const i = msg.i | 0;
  if (op === 'gate' || op === 'lever') {
    const g = site.gates?.[i];
    if (!g || st.gates[gateKey(h.cur, site, i)]) return;
    if (op === 'gate') {
      if (g.kind !== 'key') return;
      if (!near(pl, g.at, 7)) return h.fail(pl.id, 'Geh näher heran.');
      if (!(st.keys > 0)) return h.fail(pl.id, 'Dafür braucht ihr einen Tiefenschlüssel. Er liegt in Truhen der Tiefe, das Tiefenvolk macht auch welche.');
      setKeys(h, st.keys - 1);
      openGate(h, pl, site, i);
      return h.notice(`${pl.name} hat ein altes Tor aufgeschlossen!`);
    }
    const l = g.levers?.[msg.n | 0];
    if (!l || !near(pl, l, 7)) return;
    const k = gateKey(h.cur, site, i),
      played = ((h.riddles ||= new Map()).get(k) || []).concat(l.i),
      ok = played.every((c, q) => c === g.order[q]);
    h.bcast({ t: 'fx', k: 'chime', x: l.x, y: l.y, z: l.z, n: l.i, ok }, { includeLocal: true });
    // falscher Kristall: von vorn, er selbst kann aber schon wieder der erste sein
    h.riddles.set(k, ok ? played : l.i === g.order[0] ? [l.i] : []);
    if (!ok || played.length < g.order.length) return;
    h.riddles.delete(k);
    openGate(h, pl, site, i);
    return h.notice(`${pl.name} hat das Rätsel der vier Farben gelöst!`);
  }
  if (op === 'heart') {
    if (!site.heart || st.heart[h.cur] || !near(pl, site.heart, 9)) return;
    st.heart[h.cur] = 1;
    push(h, 'heart', h.cur);
    h.state.economy.energyCores += HEART_CORES;
    h.econDirty = true;
    addFind(h, pl, site.x, site.y, site.z, 400);
    h.bcast({ t: 'fx', k: 'heart', x: site.x + 0.5, y: site.heart.y + 11, z: site.z + 0.5 }, { includeLocal: true });
    h.notice(`${pl.name} hat das Herz des Planeten berührt: ${HEART_CORES} Energiekerne für das Team!`);
    for (const q of h.playersOn(h.cur)) if (near(q, site.heart, 60)) h.reply(q.id, { t: 'deepDone', id: 'heart' });
    return;
  }
  if (op === 'trade') return trade(h, pl, msg, site, i);
}

function trade(h, pl, msg, site, i) {
  const who = site.folk?.[i],
    o = msg.o | 0,
    eco = h.state.economy,
    meta = h.state.meta;
  if (!near(pl, who, 7)) return h.fail(pl.id, 'Geh näher heran.');
  const key = folkKey(h.cur, site, i),
    s = residentState(meta, key),
    f = folkOffers(h.state.world.gen, site, i, s.r)[o];
  if (!f) return;
  if ((msg.r | 0) !== s.r) return h.fail(pl.id, 'Es gibt inzwischen neue Angebote.');
  // Schlüssel, Karten und Mineralien gibt es je Lieferung nur einmal
  if (s.used[o] >= stockOf(f)) return h.fail(pl.id, 'Davon ist nichts mehr da.');
  if ((eco.storage[f.give] || 0) < f.n) return h.fail(pl.id, `Dafür fehlt ${resourceName(f.give)} im gemeinsamen Lager.`);
  if (f.get === 'mineral' && !addFind(h, pl, who.x | 0, site.y, who.z | 0, 2, Math.floor(hash3(site.x + s.r * 5, o + i * 9, site.z, h.state.world.gen.seed) * 2147483647))) return;
  if (f.get === 'map' && !addMap(h, pl)) return h.fail(pl.id, 'Hier in der Gegend gibt es keine unentdeckte Schatzkammer mehr.');
  eco.storage[f.give] -= f.n;
  if (eco.storage[f.give] <= 0) delete eco.storage[f.give];
  if (f.get === 'energyCores') eco.energyCores += f.m;
  else if (f.get === 'key') setKeys(h, deepState(meta).keys + 1);
  else if (f.get !== 'mineral' && f.get !== 'map') eco.storage[f.get] = (eco.storage[f.get] || 0) + f.m;
  const next = { r: s.r, used: s.used.map((u, k) => u + (k === o ? 1 : 0)), t: s.t || Date.now() + RESTOCK_MIN * 60000 };
  (meta.residents ||= {})[key] = next;
  h.events.push(['rb', key, { ...next }]);
  h.econDirty = true;
  h.notice(`${pl.name} hat mit ${folkName(site, i)} vom Tiefenvolk getauscht.`);
}

/** Mineral verkaufen: { i, s } (s: Gegenprobe, falls sich die Liste gerade geändert hat) */
function sell(h, pl, msg) {
  const st = deepState(h.state.meta),
    f = st.finds[msg.i | 0];
  if (!f || f.s !== msg.s) return;
  st.finds.splice(msg.i | 0, 1);
  push(h, 'finds', st.finds.map((q) => ({ ...q })));
  const v = mineralWorth(f);
  h.state.economy.credits += v;
  h.state.economy.totalEarned = (h.state.economy.totalEarned || 0) + v;
  h.econDirty = true;
}

/** Vitrine füllen oder leeren: { k: "x,y,z", i: Stelle in der Sammlung oder -1, s: Gegenprobe } */
function show(h, pl, msg) {
  const st = deepState(h.state.meta),
    k = String(msg.k),
    [x, y, z] = k.split(',').map(Number);
  if (h.state.world.getBlock(x, y, z) !== BLOCK_BY_KEY.showcase.id || !near(pl, { x, y, z }, 9)) return;
  const old = h.state.showcases.get(k),
    i = msg.i | 0,
    f = i >= 0 ? st.finds[i] : null;
  if (i >= 0 && (!f || f.s !== msg.s)) return;
  if (f) st.finds.splice(i, 1);
  if (old) st.finds.push(old);
  if (f) h.state.showcases.set(k, f);
  else h.state.showcases.delete(k);
  push(h, 'finds', st.finds.map((q) => ({ ...q })));
  h.events.push(f ? ['sc', k, { ...f }] : ['sc-', k]);
}

/** Vitrine abgebaut: Das Stück kommt zurück in die Sammlung */
export function dropShowcase(h, k) {
  const f = h.state.showcases.get(k);
  if (!f) return;
  h.state.showcases.delete(k);
  h.events.push(['sc-', k]);
  deepState(h.state.meta).finds.push(f);
  push(h, 'find', f);
}
