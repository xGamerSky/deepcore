/**
 * Bewohner abgelegener Orte: Siedler, Forscher, alte Roboter und Außerirdische tauschen Waren aus dem gemeinsamen Lager gegen Seltenes.
 * Was sie anbieten, folgt aus Ort und Runde; der Host merkt sich nur, wie oft getauscht wurde
 * (meta.residents: Ort -> { r: Runde, used: [n, n, n], t: Zeitpunkt der nächsten Lieferung }).
 */
import { resourceValue, resourceName } from '../world/BlockRegistry.js';
import { hash3 } from '../world/Noise.js';

export const PER_ROUND = 3;
export const RESTOCK_MIN = 25;
/** Tauschkurs: So viel mehr Wert bekommt man zurück */
const GOOD_DEAL = 1.3;
/** Mehr als so viele Stücke (bis zum Doppelten) will niemand haben, auch nicht für teure Kristalle */
const MOST = 40;

const WANTS = {
  settler: ['wheat', 'carrot', 'pumpkin', 'carp', 'trout'],
  robot: ['copper_bar', 'iron_bar', 'silver_bar', 'tin_bar'],
  researcher: ['circuit', 'pumpkin', 'copper_bar', 'wheat'],
  fisher: ['carrot', 'wheat', 'planks', 'coal'],
  miller: ['wheat', 'carrot', 'pumpkin', 'planks'],
  angler: ['carrot', 'planks', 'coal', 'wheat'],
  merchant: ['coal', 'copper', 'tin', 'quartz'],
  xeno: ['iron_bar', 'pumpkin', 'planks', 'gold_bar', 'circuit'],
};
const GIVES = {
  terra: { miller: ['gold', 'quartz', 'silver'], angler: ['tropicalfish', 'amber', 'duck'], merchant: ['circuit', 'platinum', 'titanium'] },
  ignis: { settler: ['sulfur', 'ruby', 'cobalt'], robot: ['circuit', 'cobalt', 'energyCores'] },
  glacius: { researcher: ['sapphire', 'lithium', 'energyCores'], fisher: ['icefish', 'frostcrystal', 'aquamarine'] },
  nexaris: { xeno: ['nexium', 'resocrystal', 'energyCores'] },
};
const NAMES = {
  settler: ['Aldo', 'Mira', 'Brann', 'Tessa', 'Ivo', 'Runa', 'Kjell', 'Ylva'],
  robot: ['K-7', 'BR-12', 'Otto-3', 'M-04', 'Rost-9'],
  researcher: ['Dr. Falk', 'Dr. Lind', 'Dr. Nyberg', 'Dr. Okoye', 'Dr. Haas', 'Dr. Sato'],
  xeno: ['Oruu', 'Quiri', 'Vexa', 'Lumo', 'Ishka', 'Zeli', 'Nuuma'],
  miller: ['Müller Anton', 'Müllerin Greta', 'Müller Jost', 'Müllerin Alma'],
  angler: ['Fiete', 'Nele', 'Ole', 'Wiebke', 'Knut'],
  merchant: ['Balthasar', 'Rosalie', 'Emil', 'Zora', 'Silvan'],
  fisher: ['Piet', 'Solveig', 'Hauke', 'Inga', 'Tjark', 'Maren'],
};
const CORE_VALUE = 4000;
const valueOf = (k) => (k === 'energyCores' ? CORE_VALUE : resourceValue(k));

export const residentKey = (planet, site) => `${planet}:${site.x},${site.z}`;
export const residentName = (site) => {
  const l = NAMES[site.resident.type];
  return l[Math.floor(hash3(site.x, 8, site.z, 31) * l.length)];
};

/** Drei Tauschangebote einer Runde: [{ give, n, get, m }] */
export function offersOf(planet, site, round) {
  const type = site.resident.type,
    wants = WANTS[type],
    r = (n) => hash3(site.x + round * 7, n, site.z, 0x2e5);
  const start = Math.floor(r(1) * wants.length);
  return (GIVES[planet]?.[type] || []).map((get, i) => {
    const give = wants[(start + i) % wants.length],
      vGive = Math.max(1, valueOf(give)),
      vGet = Math.max(1, valueOf(get));
    // Warenwert je Tausch: 700 bis 1.500 ¢, bei teuren Stücken so viel, dass es für eins reicht
    let n = Math.round((700 + r(2 + i) * 800) / vGive),
      m = Math.floor((n * vGive * GOOD_DEAL) / vGet);
    if (m < 1) {
      m = 1;
      n = Math.ceil(vGet / (vGive * GOOD_DEAL));
    }
    return { give, n: Math.max(1, Math.min(n, Math.round(MOST * (1 + r(5 + i))))), get, m: Math.min(m, 40) };
  });
}

/** Stand eines Bewohners; nach Ablauf der Wartezeit beginnt eine neue Runde */
export function residentState(meta, key, now = Date.now()) {
  const s = meta.residents?.[key];
  if (!s) return { r: 0, used: [0, 0, 0], t: 0 };
  return s.t && now >= s.t ? { r: s.r + 1, used: [0, 0, 0], t: 0 } : s;
}

/** Tausch: { x, z: Ort, i: Angebot, r: Runde } */
export function onResident(h, pl, msg) {
  const st = h.state,
    eco = st.economy,
    site = st.world.gen.sites?.near('medium', msg.x | 0, msg.z | 0),
    who = site?.resident;
  if (!who || Math.hypot(pl.p[0] - who.x, pl.p[1] - who.y, pl.p[2] - who.z) > 7) return h.fail(pl.id, 'Geh näher heran.');
  const key = residentKey(h.cur, site),
    s = residentState(st.meta, key),
    i = msg.i | 0,
    o = offersOf(h.cur, site, s.r)[i];
  if (!o) return;
  if ((msg.r | 0) !== s.r) return h.fail(pl.id, 'Es gibt inzwischen neue Angebote.');
  if (s.used[i] >= PER_ROUND) return h.fail(pl.id, 'Davon ist nichts mehr da.');
  if ((eco.storage[o.give] || 0) < o.n) return h.fail(pl.id, `Dafür fehlt ${resourceName(o.give)} im gemeinsamen Lager.`);
  eco.storage[o.give] -= o.n;
  if (eco.storage[o.give] <= 0) delete eco.storage[o.give];
  if (o.get === 'energyCores') eco.energyCores += o.m;
  else eco.storage[o.get] = (eco.storage[o.get] || 0) + o.m;
  const next = { r: s.r, used: s.used.map((u, k) => u + (k === i ? 1 : 0)), t: s.t || Date.now() + RESTOCK_MIN * 60000 };
  (st.meta.residents ||= {})[key] = next;
  h.events.push(['rb', key, { ...next }]);
  h.econDirty = true;
  h.notice(`${pl.name} tauscht ${o.n}× ${resourceName(o.give)} gegen ${o.m}× ${o.get === 'energyCores' ? 'Energiekern' : resourceName(o.get)}.`);
}
