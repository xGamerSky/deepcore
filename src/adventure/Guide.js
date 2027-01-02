/**
 * Wegweiser der Aufträge. Reine Rechnung ohne Bild: Wo genau geht es für diesen Auftrag gerade weiter, und wie kommt man
 * in einem Dungeon zu Fuß dorthin? Anzeige: GuideClient.js, MiniMap.js, Kompass und Karte.
 */
import { CS, CS2 } from '../world/Chunk.js';
import { BLOCK_BY_KEY, SOLID, FLUID } from '../world/BlockRegistry.js';
import { RUNES, RUNE_BASE } from './world/Runes.js';
import { STORY, isTeller } from './Story.js';
import { MOBS } from './Rules.js';
import { FORAGE, PARCELS, clears, countsFor, findNpc, nextChapter, npcInfo, npcKey, questColor, questDone } from './Quests.js';

const { abs, floor, hypot, max, round } = Math;

// ------------------------------------------------------------------ Weg durch einen Dungeon

const HALF = 97, // Felder von der Mitte bis zum Rand
  W = 2 * HALF + 1,
  SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Begehbare Felder eines Dungeons und der kürzeste Fußweg von jedem davon zu einem Ziel */
export class Route {
  constructor(site) {
    const d = site.ready().dungeon;
    this.site = site;
    this.y0 = d.floor - 14;
    this.H = site.y + 12 - this.y0;
    // 1: im Weg, 0: frei, 2: Wasser. Was der Bauplan nicht kennt, ist Fels, über der Erde Luft
    this.grid = new Uint8Array(W * W * this.H).fill(1);
    this.grid.fill(0, W * W * (site.y + 1 - this.y0));
    for (const [key, l] of site.chunks) {
      const [cx, cy, cz] = key.split(',').map((n) => n * CS);
      for (let i = 0; i < l.length; i += 3) {
        const n = l[i],
          k = this.at(cx + (n % CS), cy + floor(n / CS2), cz + (floor(n / CS) % CS));
        if (k >= 0) this.grid[k] = FLUID[l[i + 1]] ? 2 : SOLID[l[i + 1]] ? 1 : 0;
      }
    }
    // Tore und lose Mauern öffnen sich unterwegs
    for (const q of d.deep.gate) this.grid[this.at(...q)] = 0;
  }
  at(x, y, z) {
    const a = floor(x) - this.site.x + HALF,
      b = floor(y) - this.y0,
      c = floor(z) - this.site.z + HALF;
    return a < 0 || a >= W || c < 0 || c >= W || b < 0 || b >= this.H ? -1 : (b * W + c) * W + a;
  }
  get L() {
    return W * W;
  }
  place(k) {
    return { x: (k % W) - HALF + this.site.x + 0.5, y: floor(k / (W * W)) + this.y0, z: (floor(k / W) % W) - HALF + this.site.z + 0.5 };
  }
  /** Füße auf diesem Feld: darunter fest oder Wasser, zwei hoch frei */
  stand(k) {
    const g = this.grid,
      L = W * W;
    return k >= L && k + L < g.length && g[k] !== 1 && g[k + L] !== 1 && (g[k - L] !== 0 || g[k] === 2);
  }
  /** nächstes begehbares Feld zu einem Punkt oder −1; down: so weit darf es darunter liegen */
  snap(p, down = 7, ok = (k) => this.stand(k)) {
    for (const r of [0, 1, 2, 3])
      for (let b = 1; b >= -down; b--)
        for (let a = -r; a <= r; a++)
          for (let c = -r; c <= r; c++) {
            if (max(abs(a), abs(c)) !== r) continue;
            const k = this.at(p.x + a, p.y + 0.1 + b, p.z + c);
            if (k >= 0 && ok(k)) return k;
          }
    return -1;
  }
  /** Entfernung jedes Feldes zum Ziel ausrechnen: eine Stufe hinauf, drei hinab */
  aim(to) {
    const key = [to.x, to.y, to.z].map(round).join();
    if (this.goal === key) return this;
    this.goal = key;
    this.dist = new Uint16Array(this.grid.length);
    const from = this.snap(to),
      L = W * W,
      g = this.grid;
    if (from < 0) return this;
    this.dist[from] = 1;
    let now = [from];
    while (now.length) {
      const next = [];
      for (const k of now)
        for (const [a, c] of SIDES) {
          const x = (k % W) + a,
            z = (floor(k / W) % W) + c;
          if (x < 0 || x >= W || z < 0 || z >= W) continue;
          const s = k + a + c * W;
          // von dort kommt man hierher: das Feld liegt bis zu drei höher oder eines tiefer
          for (let b = -1; b <= 3; b++) {
            const n = s + b * L;
            if (n < L || n + L >= g.length || this.dist[n] || !this.stand(n)) continue;
            // Kopf frei beim Hinauf- und Hinabsteigen
            if (b < 0 ? g[n + 2 * L] === 1 : this.blocked(k, b)) continue;
            this.dist[n] = this.dist[k] + 1;
            next.push(n);
          }
        }
      now = next;
    }
    return this;
  }
  /** Wer b Blöcke hinab auf Feld k steigt, braucht darüber freien Raum */
  blocked(k, b) {
    for (let i = 2; i <= b + 1; i++) if (this.grid[k + i * W * W] === 1) return true;
    return false;
  }
  /** alle Felder, die man von k aus in n Schritten erreicht */
  spread(k, n, fn) {
    const seen = new Set([k]);
    let now = [k];
    fn(k);
    for (let i = 0; i < n && now.length; i++) {
      const next = [];
      for (const q of now)
        for (const [a, c] of SIDES)
          for (let b = 1; b >= -3; b--) {
            const f = q + a + c * W + b * W * W;
            if (seen.has(f) || !this.stand(f)) continue;
            seen.add(f);
            fn(f);
            next.push(f);
          }
      now = next;
    }
  }
  /** Fußweg von p zum Ziel: { left: Schritte, line: [{ x, y, z }] (höchstens most Felder) } oder null */
  path(p, most = 40) {
    if (!this.dist) return null;
    const L = W * W;
    let k = this.snap(p, 7, (n) => this.dist[n] > 0);
    if (k < 0) return null;
    const left = this.dist[k] - 1,
      line = [this.place(k)];
    let way = null;
    while (this.dist[k] > 1 && line.length < most) {
      let best = -1,
        turn = null;
      for (const s of way ? [way, ...SIDES] : SIDES)
        for (let b = 1; b >= -3; b--) {
          const n = k + s[0] + s[1] * W + b * L;
          if (best >= 0 || n < L || n + 2 * L >= this.dist.length || this.dist[n] !== this.dist[k] - 1) continue;
          if (b > 0 ? this.grid[k + 2 * L] !== 1 : !this.blocked(n, -b)) [best, turn] = [n, s];
        }
      if (best < 0) break;
      k = best;
      way = turn;
      line.push(this.place(k));
    }
    return { left, line };
  }
}

// ------------------------------------------------------------------ Ziele

const DUNGEON_ICON = '☠';
/** Dieser Auftrag wird gerade verfolgt: der gewählte, sonst die Geschichte, sonst der älteste */
export const tracked = (hero, pick) => (pick === 'none' ? null : hero.quests.find((q) => q.id === pick) || hero.quests.find((q) => q.story !== undefined) || hero.quests[0] || null);

/** nächste Siedlung, in der jemand die Geschichte erzählt: { key, npc, site } */
export function tellerNear(sites, x, z) {
  for (const far of [700, 1600, 4000])
    for (const { site } of ['start', 'medium', 'large'].flatMap((size) => sites.around(size, x, z, far)).filter((o) => o.site.safe).sort((a, b) => a.d - b.d)) {
      const i = site.ready().npcs.findIndex((n) => isTeller(n));
      if (i >= 0) return { site, key: npcKey(site, i), npc: npcInfo(site, i) };
    }
  return null;
}
const person = (f, c, icon, step, n) => f && { x: f.npc.x, y: f.npc.y, z: f.npc.z, c, icon, step, n: n || `${f.npc.name} · ${f.site.name}` };
const nearest = (l, p, far) => {
  let best = null,
    bd = far;
  for (const o of l) {
    const d = hypot(o.x - p.x, o.z - p.z) + abs(o.y - p.y) * 2;
    if (d < bd) [best, bd] = [o, d];
  }
  return best;
};

/**
 * Wo geht es weiter? { x, y, z, c: Farbe, icon, n: Name des Ziels, step: was zu tun ist, r: Umkreis einer Gegend } oder nur { c, step }.
 * w: { sites, world, hero, p: Ort des Spielers, mobs, finds: Fundstellen, escorts, raid, cleared: geräumte Dungeons, hard: Dungeons im
 *      schweren Modus, back: so lange (ms) bleibt ein Dungeon leer }
 */
export function goalOf(q, w) {
  const { sites, hero, p } = w,
    c = questColor(q),
    spot = (o, step, icon = '◆', r) => ({ x: o.x, y: o.y, z: o.z, c, icon, step, n: o.n, ...(r && { r }) });
  if (questDone(q, hero)) {
    const own = findNpc(sites, q.npc),
      any = q.story !== undefined ? tellerNear(sites, p.x, p.z) : null,
      f = any && (!own || hypot(any.npc.x - p.x, any.npc.z - p.z) < hypot(own.npc.x - p.x, own.npc.z - p.z)) ? any : own;
    return person(f, c, '?', `Erledigt! Sprich mit ${f?.npc.name || q.by}`);
  }
  switch (q.type) {
    case 'dungeon':
    case 'mine': {
      const here = sites.dungeonAt(p.x, p.y, p.z);
      if (here && (here.key === q.what || clears(q, here, true))) return inside(q, here, w, spot);
      // den genauen Eingang kennt erst der Bauplan, von weitem genügt die Mitte
      const near = hypot(q.place.x - p.x, q.place.z - p.z) < 240 && [sites.first, sites.near('medium', q.place.x, q.place.z), sites.near('mine', q.place.x, q.place.z)].find((o) => o?.key === q.what),
        e = near ? near.ready().dungeon.entry : q.place;
      return spot({ ...e, n: q.place.n }, `${q.type === 'mine' ? 'Steig in die Mine' : 'Geh in den Dungeon'}: ${q.place.n}`, DUNGEON_ICON);
    }
    case 'courier':
      return person(findNpc(sites, q.to), c, '✉', `Übergib ${PARCELS[q.what]} an ${q.who}`) || spot(q.place, `Bring ${PARCELS[q.what]} nach ${q.place.n}`, '✉');
    case 'escort': {
      const e = [...(w.escorts || [])].find((o) => o.name === q.who);
      if (e && hypot(e.x - p.x, e.z - p.z) > 26) return { x: e.x, y: e.y, z: e.z, c, icon: '⚑', n: q.who, step: `Warte auf ${q.who}` };
      return spot(q.place, `Bring ${q.who} sicher nach ${q.place.n}`, '⚑');
    }
    case 'raid': {
      const s = sites.town(q.place.x, q.place.z),
        i = s?.ready().npcs.findIndex((n) => n.role === 'captain') ?? -1;
      if (w.raid?.k === q.what && s?.heart) return spot({ ...s.heart, n: s.name }, 'Beschütze das Banner', '⚔');
      return (i >= 0 && person({ site: s, npc: npcInfo(s, i) }, c, '⚔', 'Sprich mit dem Hauptmann')) || spot(q.place, `Reise zur Burg: ${q.place.n}`, '⚔');
    }
    case 'bounty': {
      const m = hypot(q.place.x - p.x, q.place.z - p.z) < 70 && nearest([...w.mobs].filter((o) => !o.dead && !MOBS[o.k]?.temper && hypot(o.x - q.place.x, o.z - q.place.z) < 60), p, 80);
      return m ? spot({ ...at(m), n: MOBS[m.k].name }, 'Besiege alle Gegner im Lager', '⚔') : spot(q.place, `Räume das Lager: ${q.place.n}`, '⚔', 30);
    }
    case 'gather':
    case 'pet': {
      const f = nearest([...w.finds].filter((o) => o.k === q.what), p, 90),
        name = FORAGE[q.what].name;
      return f ? { x: f.x, y: f.y, z: f.z, c: FORAGE[q.what].color, icon: FORAGE[q.what].icon, n: FORAGE[q.what].one, step: `Sammle ${name}: Hebe sie mit E auf` } : { c, step: `Sammle ${name}: Du findest sie auf Wiesen und im Wald, nicht in Siedlungen` };
    }
  }
  // Jagd: was man sieht, sonst die Gegend, in der diese Art lebt
  const m = nearest([...w.mobs].filter((o) => !o.dead && countsFor(q, o)), p, 90),
    name = q.type === 'elite' ? 'Anführer' : MOBS[q.what].name;
  if (m) return spot({ ...at(m), n: MOBS[m.k].name }, q.type === 'elite' ? 'Besiege den Anführer mit dem goldenen Namen' : `Besiege: ${name}`, '⚔');
  if (!q.place) return { c, step: `${name}: Zu finden außerhalb der Siedlungen` };
  const r = q.place.r || 70,
    y = q.place.y || sites.gen.surfaceTop(q.place.x, q.place.z) + 1;
  return hypot(q.place.x - p.x, q.place.z - p.z) < r ? { ...spot({ ...q.place, y }, `${name}: Such hier in der Gegend`, '⚔', r), in: true } : spot({ ...q.place, y }, `${name}: Geh in die Gegend ${q.place.n}`, '⚔', r);
}
const at = (m) => ({ x: m.x, y: m.y, z: m.z });

/** Ziel in dem Dungeon, in dem man gerade steht */
function inside(q, s, w, spot) {
  const { dungeon: d } = s,
    gone = w.cleared?.[s.key];
  if (gone) {
    const t = max(1, Math.ceil((gone.at + (w.back || 0) - Date.now()) / 60000));
    return spot({ ...d.entry, n: 'Zum Ausgang' }, `Hier ist gerade niemand. In etwa ${t} ${t === 1 ? 'Minute' : 'Minuten'} kehrt der Endgegner zurück`, '⬆');
  }
  if (q.hard && !w.hard?.has(s.key)) return spot({ ...d.altar, n: 'Blutstein' }, 'Berühre den Blutstein am Eingang: schwerer Modus', '♦');
  const k = nextRune(d.deep, w.world);
  if (k) return spot({ ...k.at, n: `Rune ${k.n}: ${RUNES[k.c].name}` }, `Öffne das Tor: Runenstein ${k.n} von ${d.deep.order.length}`, '✦');
  return spot({ ...d.boss, n: d.boss.name }, `${q.type === 'mine' ? 'Steig ganz hinab und besiege' : 'Besiege'}: ${d.boss.name}`, DUNGEON_ICON);
}
/** nächster Runenstein, solange das Tor zu ist: { at, c: Zeichen, n: der wievielte } oder null */
export function nextRune(deep, world) {
  if (!deep.order?.length || !deep.gate.length || !world.getBlock(...deep.gate[0])) return null;
  const on = BLOCK_BY_KEY[RUNE_BASE[1]].id;
  for (let n = 0; n < deep.order.length; n++) {
    const at = deep.runes.find((r) => r.c === deep.order[n]);
    if (at && world.getBlock(floor(at.x), at.y, floor(at.z)) !== on) return { at, c: deep.order[n], n: n + 1 };
  }
  return null;
}

/** Ohne offenes Kapitel: wo beginnt das nächste? { …Ziel, title } · { need, title }: noch zu schwach · null: zu Ende oder gerade eines offen */
export function storyGoal(sites, hero, p) {
  const n = nextChapter(hero);
  if (!n || n.q) return null;
  const title = `Kapitel ${n.i + 1}: ${STORY[n.i].title}`;
  if (!n.open) return { title, need: n.need, level: n.c.level };
  const f = tellerNear(sites, p.x, p.z);
  return f && { ...person(f, '#c69bff', '!', `Sprich mit ${f.npc.name}`), title };
}
