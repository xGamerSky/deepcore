/**
 * Aufträge, Bewohner, Händlerware und Fundstellen des Abenteuermodus. Reine Rechnung aus Seed, Ort und Held:
 * Host und Anzeige kommen unabhängig voneinander zum selben Ergebnis, nur der Host schreibt es fest.
 */
import { hash3 } from '../world/Noise.js';
import { BEASTS } from './Beasts.js';
import { SPECIES } from '../world/Animals.js';
import { STORY, STORY_PAY, isTeller } from './Story.js';
import { LAIRS } from './world/Lairs.js';
import { MOBS, MONSTERS, MAX_LEVEL, RARITIES, SLOT_KEYS, WEAPON_KEYS, makeItem, xpPay } from './Rules.js';

/** Sammelbares in der Natur; gold: Wert je Stück beim Händler (wächst leicht mit dem Level) */
export const FORAGE = {
  apple: { name: 'Äpfel', one: 'Apfel', icon: '🍎', color: '#d8402e', gold: 2 },
  berry: { name: 'Waldbeeren', one: 'Waldbeere', icon: '🫐', color: '#4a5fd0', gold: 2 },
  shroom: { name: 'Pilze', one: 'Pilz', icon: '🍄', color: '#c9543a', gold: 3 },
  herb: { name: 'Heilkräuter', one: 'Heilkraut', icon: '🌿', color: '#6fd05a', gold: 3 },
};
export const FORAGE_KEYS = Object.keys(FORAGE);
/** alles, was im Beutel landet: Gesammeltes und Fleisch von erlegten Tieren */
export const FOOD = { ...FORAGE, meat: { name: 'Fleisch', one: 'Fleisch', icon: '🥩', color: '#d8604a', gold: 4 } };
export const FOOD_KEYS = Object.keys(FOOD);
export const FORAGE_CELL = 24;
/** so nah muss man stehen, um etwas mit E aufzuheben (m) */
export const FORAGE_REACH = 3.4;
/** Pflanzen aus dem Gelände, die man ebenfalls aufheben kann: Block -> Sorte */
export const FORAGE_PLANTS = { mushroom_red: 'shroom' };
export const forageGold = (k, level) => FOOD[k].gold + Math.floor(level / 6);

/** Fundstelle einer Zelle { k, x, y, z, n } oder null; in Siedlungen, Wasser und Dungeons wächst nichts */
export function forageAt(gen, gx, gz) {
  const h = (n) => hash3(gx, n, gz, gen.seed ^ 0x0f0d);
  if (h(1) > 0.55) return null;
  const x = gx * FORAGE_CELL + 2 + Math.floor(h(2) * (FORAGE_CELL - 4)),
    z = gz * FORAGE_CELL + 2 + Math.floor(h(3) * (FORAGE_CELL - 4)),
    y = gen.surfaceTop(x, z);
  if (y < -1 || y > 40 || gen.wetAt(x, z) || gen.pondDepth(x, z) || gen.sites.clears(x, z)) return null;
  return { k: FORAGE_KEYS[Math.floor(h(4) * FORAGE_KEYS.length) % FORAGE_KEYS.length], x: x + 0.5, y: y + 1, z: z + 0.5, n: 2 + Math.floor(h(5) * 2.5) };
}

// ------------------------------------------------------------------ Bewohner

/** Berufe: talk: Begrüßungen, quest: Art der Aufträge */
export const ROLES = {
  smith: { title: 'Schmied', icon: '🔨', names: ['Borin', 'Harkon', 'Wieland'], talk: ['Gutes Eisen lügt nicht. Was soll es werden?', 'Bring mir Eisen, Stahl und Titan. Den Rest macht mein Hammer.'] },
  merchant: { title: 'Händler', icon: '🪙', names: ['Marek', 'Osric', 'Tilo'], talk: ['Frische Ware, ehrliche Preise! Meistens jedenfalls.', 'Ein Abenteurer ohne Rüstung ist nur ein mutiger Spaziergänger.'] },
  elder: { title: 'Dorfälteste', icon: '📜', names: ['Edda', 'Wilrun', 'Hildegard'], quest: 'dungeon', talk: ['Unter der Erde regt sich etwas. Wir brauchen jemanden mit Mut.'] },
  scout: { title: 'Späherin', icon: '🧭', names: ['Runa', 'Isolde'], quest: 'dungeon', talk: ['Ich habe einen Eingang gefunden. Allein gehe ich da nicht hinein.'] },
  farmer: { title: 'Bauer', icon: '🌾', names: ['Olm', 'Jasper', 'Henning'], quest: 'gather', talk: ['Die Vorräte gehen zur Neige. Könntest du etwas sammeln?', 'Draußen wächst genug, aber seit den Monstern traut sich keiner hin.'] },
  hunter: { title: 'Jäger', icon: '🏹', names: ['Arvid', 'Falk', 'Jorin'], quest: 'kill', talk: ['Sie kommen jede Nacht näher. Dünne ihre Reihen aus.'] },
  keeper: { title: 'Tierhüterin', icon: '🐾', names: ['Mira', 'Fenja'], quest: 'pet', talk: ['Tiere spüren, wem sie vertrauen können. Zeig ihnen, dass du dazugehörst.'] },
  captain: { title: 'Hauptmann', icon: '🛡️', names: ['Roderich', 'Gerwin'], quest: 'raid', talk: ['Diese Mauern halten nur, wenn jemand auf ihnen steht.'] },
  coachman: { title: 'Kutscher', icon: '🐴', names: ['Tammo', 'Bertram', 'Ludger'], talk: ['Steig ein! Wo du schon warst, dorthin finden meine Pferde allein.'] },
  trader: { title: 'Fahrender Händler', icon: '🛞', names: ['Quirin', 'Hanno', 'Lutz'], talk: ['Danke! Sobald das Rad hält, fahre ich weiter.'] },
  guard: { title: 'Wache', icon: '🛡️', names: ['Wache'], talk: ['Halte die Augen offen.'] },
  folk: { title: 'Dorfbewohner', icon: '👤', names: ['Bewohner'], talk: ['Schönen Tag!'] },
};
const pick = (l, v) => l[Math.floor(v * l.length) % l.length];
export const npcKey = (site, i) => `${site.key}:${i}`;
const roll = (site, i, n, m = 0) => hash3(site.x + i * 31, n, site.z + m * 17, 0x71e5);
export function npcInfo(site, i) {
  const n = site.npcs?.[i];
  if (!n) return null;
  const r = ROLES[n.role];
  return { ...n, name: pick(r.names, roll(site, i, 1)), title: r.title, icon: r.icon, talk: pick(r.talk, roll(site, i, 2)), quest: r.quest || null };
}
/** Bewohner aus einem Schlüssel */
export function findNpc(sites, key) {
  const m = /^(-?\d+),(-?\d+):(\d+)$/.exec(String(key));
  if (!m) return null;
  const site = sites.town(+m[1], +m[2]);
  if (!site || site.key !== `${m[1]},${m[2]}` || !site.ready().npcs?.[m[3]]) return null;
  return { site, i: +m[3], npc: npcInfo(site, +m[3]) };
}

// ------------------------------------------------------------------ Aufträge

export const MAX_QUESTS = 5;
export const PET_LEVEL = 8;
export const RAID_LEVEL = 8;
/** ab diesem Level hilft man bei der Verteidigung einer Burg: Angreifer haben das Level ihrer Region */
export const raidFrom = (site) => Math.max(RAID_LEVEL, site.level - 4);
/** so viele muss man besiegen: von zähen Gegnern weniger */
const needOf = (k) => (MOBS[k].hp > 2.5 ? 2 : MOBS[k].hp > 1.4 ? 3 : MOBS[k].shot ? 4 : 5);
/** Lebensräume rund um eine Siedlung */
const lands = (sites, site) => (site.lands ??= [[0, 0], [220, 0], [-220, 0], [0, 220], [0, -220], [420, 420], [-420, 420], [420, -420], [-420, -420]].map(([x, z]) => sites.gen.biomes.at(site.x + x, site.z + z).id));
/** Gegner für einen Jagdauftrag: was hier am Tag wirklich herumläuft, die stärksten Arten, die zum Helden passen */
function prey(sites, site, zone, l) {
  const at = lands(sites, site),
    top = Math.min(l + 1, zone.hi);
  return MONSTERS.filter((k) => {
    const m = MOBS[k];
    return m.from <= top && !m.night && !m.mine && !(m.deep >= 4) && (!(m.biomes || m.home) || at.some((id) => (m.biomes || m.home).includes(id)));
  })
    .sort((a, b) => MOBS[a].from - MOBS[b].from)
    .slice(-6);
}
/** Wo trifft man diese Art? Nächste passende Stelle außerhalb der Siedlungen: { x, y, z, n: Region, r: Umkreis } oder null */
function groundOf(sites, site, kind) {
  const all = (site.grounds ??= {});
  if (all[kind] !== undefined) return all[kind];
  const m = MOBS[kind],
    homes = m.temper ? SPECIES[m.sp].biomes : m.biomes,
    g = sites.gen;
  for (let d = 130; d < 1100; d += 90)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283 + d,
        x = Math.round(site.x + Math.sin(a) * d),
        z = Math.round(site.z + Math.cos(a) * d);
      if (homes && !homes.includes(g.biomes.at(x, z).id)) continue;
      const zone = sites.regions.at(x, z);
      if (zone.hi < m.from || sites.town(x, z, 30) || g.wetAt(x, z)) continue;
      return (all[kind] = { x, y: g.surfaceTop(x, z) + 1, z, n: zone.name, r: 70 });
    }
  return (all[kind] = null);
}

/** Reihenfolge der Auftragsarten je Beruf (quest in ROLES); findet sich für eine gerade kein Ziel, kommt die erste dran */
const TURNS = {
  gather: ['gather', 'gather', 'courier'],
  kill: ['kill', 'hunt', 'bounty'],
  dungeon: ['dungeon', 'escort', 'dungeon', 'courier'],
  raid: ['raid', 'bounty'],
};
/** ab diesem Level: Geleit, Kopfgeld */
export const ESCORT_LEVEL = 3;
const BOUNTY_LEVEL = 3;
const OUTLAWS = ['Grimzahn', 'Blutauge', 'Narbenfaust', 'Eisenkiefer', 'Rabenklaue', 'Schwarzbart'];
const TRAVELLERS = ['Elin', 'Matthis', 'Greta', 'Jonte', 'Swantje', 'Oskar'];
export const PARCELS = { letter: 'einen Brief', seeds: 'einen Beutel Saatgut', medicine: 'eine Kiste Medizin', tools: 'neues Werkzeug' };
/** Wer eine Lieferung annimmt */
const MAIL_ROLES = ['elder', 'scout', 'farmer', 'hunter'];

/** Tiere, die rund um eine Siedlung leben und in dieser Region vorkommen */
function game(sites, site, zone) {
  return (site.game ??= (() => {
    const at = [[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150]].map(([x, z]) => sites.gen.biomes.at(site.x + x, site.z + z).id);
    return Object.entries(BEASTS)
      .filter(([, b]) => zone.hi >= b.from && !SPECIES[b.sp].planetOnly && at.filter((id) => SPECIES[b.sp].biomes.includes(id)).length > 1)
      .map(([k]) => k);
  })());
}
const spot = (s, n = s.name) => ({ x: s.x, y: s.y, z: s.z, n });

/** Empfänger einer Lieferung in der Nachbarschaft: { site, key, npc } oder null */
function mailTo(sites, site, n) {
  const near = sites.townsNear(site);
  for (let i = 0; i < near.length; i++) {
    const s = near[(n + i) % Math.min(3, near.length)]?.site.ready(),
      j = s ? s.npcs.findIndex((q) => MAIL_ROLES.includes(q.role)) : -1;
    if (j >= 0) return { site: s, key: npcKey(s, j), npc: npcInfo(s, j) };
  }
  return null;
}

/**
 * Das nächste Angebot eines Bewohners an diesen Helden oder { wait: Grund }.
 * type: gather | kill | hunt (Tiere) | bounty (Monsterlager) | courier | escort | dungeon (rot) | raid | pet; story: Kapitel der Geschichte
 */
export function offerOf(sites, key, hero) {
  const f = findNpc(sites, key);
  if (!f?.npc.quest) return null;
  const { site, i, npc } = f,
    round = hero.rounds?.[key] || 0,
    zone = sites.regions.at(site.x, site.z),
    // wer der Region entwachsen ist, bekommt hier nicht mehr Lohn als andere
    l = Math.min(hero.level, zone.hi + 2),
    r = (n) => roll(site, i, 10 + n, round),
    base = { id: `${key}#${round}`, npc: key, by: npc.name, from: site.name, type: npc.quest, lvl: l, have: 0 };
  const plan = TURNS[npc.quest] || [npc.quest],
    next = isTeller(npc) ? nextChapter(hero) : null;
  if (next?.open) {
    const c = next.c,
      q = tale(sites, site, hero, c);
    if (q?.wait) return q;
    if (q) {
      const at = Math.min(hero.level, c.level + 6);
      return {
        ...base, lvl: c.level, ...q, id: `story-${c.id}`, need: c.need || 1, story: next.i,
        gold: Math.round((90 + at * 34) * STORY_PAY), xp: Math.round(xpPay(at) * 0.8 * STORY_PAY),
        item: c.item ?? (c.level >= 50 ? 5 : hero.level >= 20 ? 4 : hero.level >= 8 ? 3 : 2), potion: 2, gems: c.gems || 1,
      };
    }
  }
  const pay = (gold, xp, at = l) => ({ gold: Math.round(gold * (0.9 + r(9) * 0.2)), xp: Math.round(xpPay(at) * xp) });
  switch (plan[round % plan.length]) {
    case 'hunt': {
      const pool = game(sites, site, zone);
      if (!pool.length) break;
      const what = pick(pool, r(1));
      return { ...base, type: 'hunt', what, need: 3 + Math.floor(r(2) * 2), place: groundOf(sites, site, what), ...pay(36 + l * 12, 0.4), potion: r(3) < 0.4 ? 1 : 0 };
    }
    case 'bounty': {
      const s = hero.level >= BOUNTY_LEVEL && outlaw(sites, site, hero, round);
      if (s === undefined) return { wait: ASKING };
      if (!s) break;
      // ein ganzes Dorf ist mehr Arbeit als ein Lager
      const big = 0.6 + 0.4 * (LAIRS[s.kind]?.loot ?? 1);
      return { ...base, type: 'bounty', what: s.key, need: 1, lvl: s.level, place: spot(s), boss: pick(OUTLAWS, r(1)), ...pay((70 + l * 24) * big, 0.6 * big), item: big > 1.4 ? 2 : 1, potion: 1 };
    }
    case 'courier': {
      const t = mailTo(sites, site, Math.floor(r(1) * 3));
      if (!t) break;
      const far = Math.hypot(t.site.x - site.x, t.site.z - site.z) / 1000;
      return { ...base, type: 'courier', what: pick(Object.keys(PARCELS), r(2)), need: 1, to: t.key, who: t.npc.name, place: spot(t.site), ...pay((20 + l * 7) * (0.7 + far * 0.6), 0.22 + far * 0.08) };
    }
    case 'escort': {
      const t = hero.level >= ESCORT_LEVEL && sites.townsNear(site).find((q) => q.d < 1500)?.site;
      if (!t) break;
      const far = Math.hypot(t.x - site.x, t.z - site.z) / 1000;
      return { ...base, type: 'escort', what: t.key, need: 1, who: pick(TRAVELLERS, r(1)), place: spot(t), ...pay((60 + l * 20) * (0.7 + far * 0.6), 0.55), item: 2, potion: 1 };
    }
  }
  switch (npc.quest) {
    case 'gather': {
      const what = pick(FORAGE_KEYS, r(1));
      return { ...base, what, need: 6 + Math.floor(r(2) * 5), ...pay(26 + l * 9, 0.3), potion: r(3) < 0.4 ? 1 : 0 };
    }
    case 'kill': {
      const pool = prey(sites, site, zone, l),
        what = pick(pool.length ? pool : ['slime'], r(1));
      return { ...base, what, need: needOf(what) + Math.floor(r(2) * 3), place: groundOf(sites, site, what), ...pay(34 + l * 13, 0.42), potion: r(3) < 0.5 ? 1 : 0 };
    }
    case 'dungeon': {
      const list = delves(sites, site, hero);
      if (!list.length) return { wait: 'In dieser Gegend fordert dich kein Dungeon mehr heraus. Zieh weiter hinaus, dort sind die Gegner stärker.' };
      const s = list[round % Math.min(3, list.length)].ready();
      return { ...base, type: s.mine ? 'mine' : 'dungeon', what: s.key, need: 1, lvl: s.level, place: { x: s.x, y: s.y, z: s.z, n: s.name }, boss: s.dungeon.boss.name, ...pay(90 + s.level * 34, 0.8, Math.min(hero.level, s.level + 3)), item: 2, potion: 2 };
    }
    case 'raid':
      if (hero.level < raidFrom(site)) return { wait: `Komm wieder, wenn du Level ${raidFrom(site)} erreicht hast. Hier oben überlebst du sonst keine Nacht.` };
      return { ...base, what: site.key, need: 1, place: { x: site.x, y: site.y, z: site.z, n: site.name }, ...pay(140 + l * 45 + site.stage * 60, 0.9), item: site.stage > 1 ? 3 : 2, potion: 2 };
    case 'pet': {
      const left = PETS.filter((p) => !hero.pets.includes(p.key));
      if (!left.length) return { wait: 'Alle Tiere, die ich kenne, laufen schon mit dir.' };
      if (hero.level < PET_LEVEL + hero.pets.length * 6) return { wait: `Die Tiere trauen dir noch nicht. Komm mit Level ${PET_LEVEL + hero.pets.length * 6} wieder.` };
      return { ...base, what: hero.pets.length & 1 ? 'apple' : 'berry', need: 12, ...pay(10 + l * 4, 0.4), pet: 1 };
    }
  }
  return null;
}

/** Mitte des Startdorfs (AdventureSites.START), von dort aus liegen die Ziele der Geschichte */
const START = { x: 0, z: 53 };
const ASKING = 'Ich höre mich gerade noch um. Frag mich gleich noch einmal.';
/** passendes Monsterlager oder Goblin- und Orkdorf für ein Kopfgeld, null: keines, undefined: die Suche läuft noch; easy: auch ein viel zu leichtes */
function outlaw(sites, site, hero, n, easy = false) {
  const all = sites.campsNear(site);
  if (!all) return undefined;
  const l = all.filter((s) => s.level <= hero.level + 3 && (easy || s.level >= hero.level - 8)).slice(0, 3);
  return l[n % l.length] || null;
}

/** Dungeons und Minen in der Umgebung, die zum Helden passen: die zuletzt besiegten kommen hinten dran, damit man nicht zweimal dasselbe macht */
function delves(sites, site, hero) {
  const lately = hero.lately || [];
  for (const far of [1700, 3000]) {
    const l = ['start', 'medium', 'mine']
      .flatMap((size) => sites.around(size, site.x, site.z, far))
      .filter(({ site: s }) => s.kind === 'dungeon' && s.level <= hero.level + 3 && s.level >= hero.level - 7)
      .sort((a, b) => lately.indexOf(a.site.key) - lately.indexOf(b.site.key) || a.d - b.d)
      .map((q) => q.site);
    if (l.length > 1 || (l.length && far > 1700)) return l.slice(0, Math.max(1, l.filter((s) => !lately.includes(s.key)).length));
  }
  return [];
}

/** Ziel eines Kapitels oder null, wenn es gerade keines gibt */
function tale(sites, site, hero, c) {
  const at = (s) => ({ what: s.key, lvl: s.level, place: spot(s) });
  switch (c.type) {
    case 'dungeon': {
      const s = c.id === 'first' ? sites.first : (c.theme && sites.themed(c.theme)) || sites.suited('medium', c.level, (q) => q.kind === 'dungeon');
      return s && { type: 'dungeon', ...at(s), place: spot(s, s.ready().name), boss: s.dungeon.boss.name, ...(c.theme && { theme: c.theme }), ...(c.hard && { hard: true }) };
    }
    case 'mine': {
      const s = sites.suited('mine', c.level);
      return s ? { type: 'mine', ...at(s), place: spot(s, s.ready().name), boss: s.dungeon.boss.name } : tale(sites, site, hero, { ...c, type: 'dungeon' });
    }
    case 'courier': {
      const t = c.to ? captainNear(sites, site, c.level) : mailTo(sites, site, 0);
      return t && { type: 'courier', what: 'letter', to: t.key, who: t.npc.name, place: spot(t.site) };
    }
    case 'escort': {
      const t = sites.townsNear(site)[0]?.site;
      return t && { type: 'escort', what: t.key, who: 'Korvin', place: spot(t) };
    }
    case 'bounty': {
      // die Geschichte geht auch für den weiter, der dem Umland längst entwachsen ist
      const s = (c.level > 20 && sites.suited('lair', c.level)) || outlaw(sites, site, hero, 0, true);
      if (s === undefined) return { wait: ASKING };
      return s && { type: 'bounty', ...at(s), boss: c.boss };
    }
    case 'gather':
      return { type: 'gather', what: c.what };
    case 'elite': {
      const z = sites.regions.suited(site.x, site.z, c.level);
      return { type: 'elite', what: 'elite', min: Math.max(1, c.level - 9), place: { x: Math.round(z.x), y: 0, z: Math.round(z.z), n: z.name, r: 200 } };
    }
  }
  const s = sites.around('large', START.x, START.z, c.near ? 9500 : 4500).map((q) => q.site).find((q) => q.stage && raidFrom(q) <= hero.level && (!c.near || q.level >= c.level - c.near));
  return s && { type: 'raid', what: s.key, place: spot(s) };
}
/** Hauptmann der nächsten Burg, für erfahrene Helden einer Burg dort draußen, wo die Gegner zu ihnen passen */
function captainNear(sites, site, level = 1) {
  const far = level > 30 ? sites.suited('large', level, (s) => s.stage) : null;
  for (const s of [...(far ? [far] : []), ...sites.around('large', site.x, site.z, 4500).map((q) => q.site)]) {
    const j = s.stage ? s.ready().npcs.findIndex((n) => n.role === 'captain') : -1;
    if (j >= 0) return { site: s, key: npcKey(s, j), npc: npcInfo(s, j) };
  }
  return null;
}

/** Wie geht die Geschichte weiter? { i, c, open: jetzt annehmbar, q: gerade offen, need: fehlende Level } oder null, wenn sie zu Ende ist */
export function nextChapter(hero) {
  const c = STORY[hero.story],
    q = hero.quests.find((o) => o.story !== undefined);
  if (!c) return null;
  return { i: hero.story, c, q, open: !q && hero.level >= c.level, need: Math.max(0, c.level - hero.level) };
}
/** Zählt dieses Monster für den Auftrag? */
export const countsFor = (q, m) => (q.type === 'elite' ? m.e === 1 && m.l >= q.min : (q.type === 'kill' || q.type === 'hunt') && q.what === m.k);
/** Zählt dieser geräumte Dungeon? In der Geschichte jeder derselben Art */
export const clears = (q, site, hard) => (q.type === 'dungeon' || q.type === 'mine') && (q.what === site.key || (q.story !== undefined && q.theme && q.theme === site.theme)) && (!q.hard || !!hard);

export function questTitle(q) {
  if (q.story !== undefined) return `Kapitel ${q.story + 1}: ${STORY[q.story].title}`;
  if (q.type === 'hunt') return `${MOBS[q.what].name} jagen`;
  if (q.type === 'bounty') return `Kopfgeld: ${q.boss}`;
  if (q.type === 'courier') return `Botengang zu ${q.who}`;
  if (q.type === 'escort') return `Geleit für ${q.who}`;
  if (q.type === 'gather' || q.type === 'pet') return `${FORAGE[q.what].name} sammeln`;
  if (q.type === 'kill') return `${MOBS[q.what].name} besiegen`;
  if (q.type === 'dungeon' || q.type === 'mine') return `${q.boss} besiegen`;
  return 'Verteidige die Burg';
}
export function questText(q) {
  if (q.story !== undefined) return STORY[q.story].text;
  if (q.type === 'hunt') return 'Diese Tiere leben draußen in der Umgebung. Friedliche laufen weg, andere wehren sich.';
  if (q.type === 'bounty') return `Haust mit seiner Bande hier: ${q.place.n}. Besiege dort alle Gegner.`;
  if (q.type === 'courier') return `Bringe ${PARCELS[q.what]} nach ${q.place.n}. Den Lohn bekommst du dort.`;
  if (q.type === 'escort') return `Muss sicher nach ${q.place.n}. Ihr geht zu Fuß, und unterwegs lauern Räuber.`;
  if (q.type === 'gather') return 'Zu finden in der Natur zwischen den Orten. Gehe hin und hebe sie mit E auf.';
  if (q.type === 'pet') return 'Futter für die Tiere. Danach darf eines mit dir kommen.';
  if (q.type === 'kill') return 'Zu finden außerhalb der Siedlungen, einzeln oder in kleinen Gruppen.';
  if (q.type === 'dungeon') return `Er haust in: ${q.place.n}. Nimm Heiltränke mit.`;
  if (q.type === 'mine') return `Haust ganz unten in: ${q.place.n}. Folge den Schienen und den Laternen.`;
  return `Hilf den Wachen, das Banner zu schützen: ${q.place.n}.`;
}
/** Fortschritt; Gesammeltes zählt aus dem Beutel, alles andere im Auftrag */
export const questHave = (q, hero) => Math.min(q.need, q.type === 'gather' || q.type === 'pet' ? hero.food[q.what] || 0 : q.have);
export const questDone = (q, hero) => questHave(q, hero) >= q.need;
/** Rot sind Dungeons, orange Burgen und Kopfgelder, blau alles unterwegs, violett die Geschichte */
export const QUEST_COLOR = { gather: '#ffd23f', kill: '#ffd23f', hunt: '#ffd23f', pet: '#7ee08a', dungeon: '#ff4d4d', mine: '#ff4d4d', elite: '#ffd23f', raid: '#ff9a3d', bounty: '#ff9a3d', courier: '#6fc8ff', escort: '#6fc8ff' };
export const questColor = (q) => (q.story !== undefined ? '#c69bff' : QUEST_COLOR[q.type]);
/** Auftrag, der mit diesem Bewohner zu tun hat: eine Lieferung an ihn, ein fertiges Kapitel (nimmt jede Erzählerin an) oder sein eigener */
export const questWith = (hero, key, npc = null) =>
  hero.quests.find((q) => q.to === key) || (isTeller(npc) && hero.quests.find((q) => q.story !== undefined && !q.to && questDone(q, hero))) || hero.quests.find((q) => q.npc === key);

/** Zeichen über einem Bewohner: { t: '!' oder '?', c: Farbe } oder null */
export function npcMark(sites, key, hero) {
  const npc = findNpc(sites, key)?.npc,
    mine = questWith(hero, key, npc);
  if (mine) return mine.to === key || questDone(mine, hero) ? { t: '?', c: questColor(mine) } : { t: '…', c: '#b8c0cc' };
  const o = offerOf(sites, key, hero);
  return o && !o.wait ? { t: '!', c: questColor(o) } : null;
}

// ------------------------------------------------------------------ Begleiter

/** Verdient man sich bei einer Tierhüterin; add: kleiner Bonus für den Helden */
export const PETS = [
  { key: 'dog', name: 'Hund', icon: '🐕', add: { dmg: 6 }, text: '+6 % Schaden' },
  { key: 'cat', name: 'Katze', icon: '🐈', add: { crit: 4 }, text: '+4 % kritische Treffer' },
  { key: 'fox', name: 'Fuchs', icon: '🦊', add: { gold: 12 }, text: '+12 % Gold von Gegnern' },
  { key: 'penguin', name: 'Pinguin', icon: '🐧', add: { hp: 8 }, text: '+8 % Leben' },
];
export const petOf = (key) => PETS.find((p) => p.key === key) || null;

// ------------------------------------------------------------------ Händler und Schmied

/** Zufall mit festem Anfang */
export function seeded(seed) {
  let n = 0;
  return () => hash3(seed, ++n, 7, 0x3a11);
}
/** neue Ware nach so vielen Siegen */
export const STOCK_KILLS = 20;
/** höchste Seltenheit je Rang der Siedlung (Dorf, Vorstadt, Burg 1–3): beim Händler und beim Schmied */
export const SHOP_MAX = [0, 1, 2, 2, 3, 4];
export const SMITH_MAX = [0, 2, 3, 4, 5, 7];
export const shopPrice = (it) => Math.round((9 + it.l * 6.5) * RARITIES[it.r].mult ** 1.35 * (it.s === 'weapon' ? 1.3 : it.s === 'chest' ? 1.15 : 1));

/** Ware dieses Händlers für diesen Helden: { key, items: [Stück oder null (gekauft)] } */
export function stockOf(site, hero) {
  const turn = Math.floor(hero.kills / STOCK_KILLS),
    key = `${site.key}:${turn}:${hero.level}`,
    rnd = seeded((site.x * 73856093) ^ (site.z * 19349663) ^ (turn * 83492791) ^ (hero.level * 2654435)),
    top = SHOP_MAX[site.tier] ?? 1,
    n = 6 + site.tier;
  const items = [];
  // zuerst die Rüstungsteile, die am Anfang fehlen, dann Gemischtes und zwei Waffen
  for (let i = 0; i < n; i++) {
    const weapon = i >= n - 2,
      slot = weapon ? 'weapon' : i < 5 ? ['chest', 'helmet', 'legs', 'boots', 'gloves'][i] : SLOT_KEYS[6 + (i & 1)],
      luck = rnd();
    const rarity = Math.min(top, luck < 0.55 ? 0 : luck < 0.85 ? 1 : luck < 0.96 ? 2 : 3);
    const it = makeItem(rnd, Math.min(MAX_LEVEL, hero.level), { slot, weapon: weapon ? WEAPON_KEYS[Math.floor(rnd() * WEAPON_KEYS.length)] : null, rarity });
    items.push({ ...it, id: `s${i}` });
  }
  const sold = hero.shop?.key === key ? hero.shop.sold : [];
  return { key, items: items.map((it, i) => (sold.includes(i) ? null : it)) };
}
