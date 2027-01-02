/**
 * Orte der Abenteuerwelt, aus dem Seed: Startdorf am Startpunkt mit dem ersten Dungeon in der Nähe, dazu Dörfer, Vorstädte und
 * weitere Dungeons (mittel), Burgen in drei Stufen (groß, je weiter weg desto mächtiger), die kleinen Orte von Terra und die
 * Behausungen der Goblins, Orks und Oger (lair).
 */
import { Sites } from '../../world/Sites.js';
import { Builder } from '../../world/SiteBuilder.js';
import { TERRA_SITES } from '../../world/SitesTerra.js';
import { hash3 } from '../../world/Noise.js';
import { chunkKey } from '../../world/Chunk.js';
import { Regions, regionLevel, ringOf } from '../Regions.js';
import { village, suburb, castle, castleR, CASTLE_NAMES, VILLAGE_R, SUBURB_R } from './Towns.js';
import { dungeon, themeFor, DUNGEON_R, THEMES } from './Dungeons.js';
import { mine, mineFor, MINE_R } from './Mines.js';
import { Roads } from './Roads.js';
import { SPOTS } from './Spots.js';
import { LAIRS, OGRE_FROM, lairFor, cragAt } from './Lairs.js';
import { FIRE_REACH } from '../Extras.js';

/** Mitte des Startdorfs: liegt im flachen Gelände, das jede Welt am Startpunkt hat */
export const START = { x: 0, z: 53 };
const SIZES = {
  start: { cell: 320, off: 160 },
  large: { cell: 1504, edge: 270, base: 640, chance: 1, tries: 46 },
  medium: { cell: 608, edge: 130, base: 330, chance: 0.95, tries: 26 },
  small: { cell: 208, edge: 34, base: 70, chance: 0.7, tries: 5 },
  lair: { cell: 448, edge: 52, base: 110, chance: 0.95, tries: 30 },
  mine: { cell: 704, edge: 104, base: 170, chance: 0.9, tries: 30 },
};
/** Feld von 32 m, auf dem schon gebaut oder gegraben wurde */
const USED = 32,
  usedKey = (x, z) => `${Math.floor(x / USED)},${Math.floor(z / USED)}`;
/** Felder mit Änderungen nahe der Oberfläche; deep: bis zu welcher Chunk-Ebene hinab; terrain: gespeicherte Änderungen { "cx,cy,cz": … } */
export const usedTiles = (terrain, deep = -1) => [
  ...new Set(
    Object.keys(terrain || {})
      .map((k) => k.split(',').map(Number))
      .filter(([, cy]) => cy >= deep)
      .map(([cx, , cz]) => usedKey(cx * 16, cz * 16)),
  ),
];
/**
 * So weit von der Mitte (m) kann in einer Welt von vor 0.16.0 schon jemand gewesen sein: gebaute oder gegrabene Stellen, besuchte
 * Siedlungen, Ziele von Aufträgen und geräumte Orte, dazu ein guter Tagesmarsch. Bis dorthin behalten die Dungeons ihre Art.
 */
export const knownRadius = ({ terrain, heroes, meta }) => {
  let far = 0;
  const at = (x, z) => Number.isFinite(x + z) && (far = Math.max(far, Math.hypot(x, z))),
    key = (k) => at(...String(k).split(',').map(Number));
  for (const k of Object.keys(terrain || {})) {
    const [cx, , cz] = k.split(',').map(Number);
    at(cx * 16, cz * 16);
  }
  for (const h of Object.values(heroes || {})) {
    for (const k of Array.isArray(h?.seen) ? h.seen : []) key(k);
    for (const q of Array.isArray(h?.quests) ? h.quests : []) if (q?.place) at(q.place.x, q.place.z);
  }
  for (const k of [...Object.keys(meta?.dungeons || {}), ...Object.keys(meta?.spots || {})]) key(k);
  return Math.ceil(far) + 900;
};
const A = ['Birken', 'Eichen', 'Sonnen', 'Mühl', 'Stein', 'Wolfs', 'Raben', 'Silber', 'Honig', 'Nebel', 'Falken', 'Linden'],
  V = ['dorf', 'hain', 'bach', 'feld', 'furt', 'tal'],
  C = ['fels', 'stein', 'wacht', 'burg', 'trutz'];
const pick = (l, v) => l[Math.floor(v * l.length) % l.length];
const mod = (a, n) => ((a % n) + n) % n;

const DEFS = {
  village: { kind: 'village', r: VILLAGE_R + 10, slope: 5, high: 18, safe: VILLAGE_R + 2, tier: 1, build: village },
  suburb: { kind: 'suburb', r: SUBURB_R + 11, slope: 6, high: 24, safe: SUBURB_R + 2, tier: 2, build: suburb },
  dungeon: { kind: 'dungeon', r: DUNGEON_R, flat: 16, slope: 5, high: 10, clear: 22, build: (b, r, g) => dungeon(b, r, g, b.site.level) },
  mine: { kind: 'dungeon', r: MINE_R, flat: 14, slope: 5, high: 20, clear: 23, build: (b, r, g) => mine(b, r, g, b.site.level) },
};
for (const s of [1, 2, 3]) DEFS['castle' + s] = { kind: 'castle' + s, r: castleR(s) + 11, slope: [0, 6, 8, 10][s], high: [0, 34, 48, 76][s], safe: castleR(s), tier: 2 + s, square: true, stage: s, build: (b, r, g) => castle(b, r, g, s) };
/** kleine Orte der Reihe nach: Was man entdecken kann, liegt zwischen Brunnen, Feuerstellen und Wegweisern */
const [WELL, CAMPFIRE, SIGNPOST] = TERRA_SITES.small,
  SMALL = [WELL, SPOTS.camp, SIGNPOST, SPOTS.shrine, CAMPFIRE, SPOTS.wagon];
for (const [k, d] of Object.entries(LAIRS)) DEFS[k] = d;
const CAMP_SEEK = 1000;
const ROUND = ['village', 'dungeon', 'suburb', 'dungeon'];

export class AdventureSites extends Sites {
  /** used: Felder, auf denen schon gebaut wurde (usedTiles); dort entsteht keine Behausung, dug: dasselbe bis tief hinab, dort kein Bergwerk. known: knownRadius */
  constructor(gen, used = [], known = 0, dug = []) {
    super(gen, SIZES, { start: [1], large: [1], medium: [1], small: SMALL, lair: [1], mine: [1] });
    this.used = new Set(used);
    this.dug = new Set(dug);
    this.known = known;
    this.regions = new Regions(gen.seed);
    this.roads = new Roads(this);
  }

  /** Startpunkt im Startdorf */
  home() {
    const h = this.cell('start', 0, 0).ready().home;
    return { ...h, y: h.y + 0.05 };
  }

  distHome(x, z) {
    return Math.hypot(x - START.x, z - START.z);
  }

  make(size, gx, gz) {
    if (size === 'small') {
      const s = super.make(size, gx, gz);
      if (s) Object.assign(s, { key: `${s.x},${s.z}`, level: regionLevel(this.regions.at(s.x, s.z), hash3(gx, 7, gz, this.gen.seed)) });
      return s;
    }
    const g = this.gen,
      S = SIZES[size],
      seed = g.seed ^ (0x6ad1 + S.cell),
      r = (n) => hash3(gx, n, gz, seed);
    if (size === 'start') {
      if (gx === 0 && gz === 0) return this.place('village', size, START.x, START.z, { top: -1 }, r, 1);
      if (gx !== 0 || gz !== -1) return null;
      // erster Dungeon nördlich des Startdorfs; notfalls auch auf unebenem Boden, die Aufgabe dafür gibt es immer
      // und möglichst nicht oben auf einem Berg
      let best = null;
      for (let i = 0; i < 160 && !(best?.[2].top < 9); i++) {
        const x = Math.floor((r(i * 2 + 10) - 0.5) * 190),
          z = -230 - Math.floor(r(i * 2 + 11) * 170),
          spot = this.flat(x, z, { r: 16, slope: 4 + (i >> 4) });
        if (spot && (!best || spot.top < best[2].top)) best = [x, z, spot];
      }
      // überall steil: die tiefste trockene Stelle, der Bau ebnet sie ein
      if (!best || best[2].top > 24)
        for (let i = 0; i < 160; i++) {
          const x = Math.floor((r(i * 2 + 510) - 0.5) * 190),
            z = -230 - Math.floor(r(i * 2 + 511) * 170),
            top = g.surfaceTop(x, z);
          if (top >= 0 && !g.wetAt(x, z) && !g.pondDepth(x, z) && (!best || top < best[2].top)) best = [x, z, { top }];
        }
      const [x, z, spot] = best || [0, -230, { top: Math.max(0, g.surfaceTop(0, -230)) }];
      return this.place('dungeon', size, x, z, spot, r, 2);
    }
    if (r(0) > S.chance) return null;
    const room = S.cell - 2 * S.edge;
    if (size === 'lair') return this.lair(gx, gz, S, room, r);
    if (size === 'mine') return this.shaft(gx, gz, S, room, r);
    let key = ROUND[mod(gx + 2 * gz, 4)];
    for (let i = 0; i < S.tries; i++) {
      const x = gx * S.cell + S.edge + Math.floor(r(10 + i * 2) * room),
        z = gz * S.cell + S.edge + Math.floor(r(11 + i * 2) * room);
      if (g.rim(x, z) < 160 || g.strays(x, z, gx * S.cell, gz * S.cell, S.cell) || g.baseEdge(x, z) < S.base) continue;
      if (size === 'large') {
        const d = this.distHome(x, z);
        // findet eine große Burg keinen Platz, wird es eine kleinere
        key = 'castle' + Math.max(1, (d < 2300 ? 1 : d < 4600 ? 2 : 3) - Math.floor(i / 23));
      } else if (i > 16 && key === 'suburb') key = 'village';
      const def = DEFS[key],
        spot = this.flat(x, z, { r: def.flat || def.r, slope: def.slope });
      if (!spot || this.taken(size, x, z, def.r)) continue;
      return this.place(key, size, x, z, spot, r, regionLevel(this.regions.at(x, z), r(7)));
    }
    return null;
  }

  /** Behausung einer Zelle: im Gebirge eher Oger, sonst je nach Level der Region; ohne Platz wird es etwas Kleineres */
  lair(gx, gz, S, room, r) {
    const g = this.gen;
    for (let i = 0; i < S.tries; i++) {
      const x = gx * S.cell + S.edge + Math.floor(r(10 + i * 2) * room),
        z = gz * S.cell + S.edge + Math.floor(r(11 + i * 2) * room);
      if (g.rim(x, z) < 160 || g.strays(x, z, gx * S.cell, gz * S.cell, S.cell) || g.baseEdge(x, z) < S.base) continue;
      const level = regionLevel(this.regions.at(x, z), r(7)),
        crag = level >= OGRE_FROM && r(4) < 0.6 ? cragAt(g, x, z) : null,
        key = crag ? 'ogre_cave' : lairFor(level, r(3), Math.floor(i / 10)),
        def = DEFS[key],
        spot = crag || this.flat(x, z, def);
      if (!spot || this.taken('lair', x, z, def.r)) continue;
      return this.place(key, 'lair', x, z, spot, r, level);
    }
    return null;
  }

  /** Bergwerk einer Zelle: der Förderturm braucht wenig Platz, aber über den Stollen darf das Gelände nicht abfallen */
  shaft(gx, gz, S, room, r) {
    const g = this.gen;
    for (let i = 0; i < S.tries; i++) {
      const x = gx * S.cell + S.edge + Math.floor(r(10 + i * 2) * room),
        z = gz * S.cell + S.edge + Math.floor(r(11 + i * 2) * room);
      if (g.rim(x, z) < 180 || g.strays(x, z, gx * S.cell, gz * S.cell, S.cell) || g.baseEdge(x, z) < S.base) continue;
      const spot = this.flat(x, z, { r: DEFS.mine.flat, slope: 5 });
      if (!spot) continue;
      let low = 99;
      for (let k = 0; k < 20; k++) low = Math.min(low, g.surfaceTop(Math.round(x + Math.cos(k * 0.628) * (k & 1 ? 80 : 44)), Math.round(z + Math.sin(k * 0.628) * (k & 1 ? 80 : 44))));
      if (low < spot.top - 9 || this.taken('mine', x, z, MINE_R)) continue;
      return this.place('mine', 'mine', x, z, spot, r, regionLevel(this.regions.at(x, z), r(7)));
    }
    return null;
  }

  place(key, size, x, z, spot, r, level) {
    const def = DEFS[key],
      g = this.gen,
      name = LAIRS[key]?.name || (key === 'mine' ? mineFor(level).name : key === 'dungeon' ? 'Dungeon' : size === 'start' ? 'Birkenhain' : def.stage ? `${CASTLE_NAMES[def.stage]} ${pick(A, r(5))}${pick(C, r(6))}` : pick(A, r(5)) + pick(V, r(6)));
    const b = new Builder({ kind: def.kind, key: `${x},${z}`, name, size, r: def.r, clear: def.clear ?? def.r + 1, high: def.high, safe: def.safe || 0, tier: def.tier || 0, stage: def.stage || 0, square: !!def.square, level, resident: null, smoke: null, vent: null });
    b.at(x, spot.top, z);
    // dieselbe Zufallszahl wie beim Bau: So ist die Art bekannt, bevor er gebaut ist
    if (key === 'dungeon') b.site.theme = themeFor(level, r(101), Math.hypot(x, z) < this.known).key;
    if (key === 'mine') Object.assign(b.site, { theme: mineFor(level).key, mine: true });
    b.ground = (dx, dz) => g.surfaceTop(x + dx, z + dz) - spot.top;
    b.site.plan = () => {
      def.build(b, (n) => r(100 + n), g, spot);
      b.done();
    };
    return b.site;
  }

  /** Der erste Dungeon. Seine Räume ragen über die Rasterzelle hinaus, near() findet ihn dort nicht mehr */
  get first() {
    return this.cell('start', 0, -1);
  }

  /** Kleine Orte stehen nicht auf einem Weg, die anderen halten (ab meta.gen 10) auch vom ersten Dungeon Abstand */
  taken(size, x, z, r) {
    if (size === 'mine') {
      // zuletzt dazugekommen: weicht unter der Erde den Dungeons aus, oben allem, was dort steht
      for (let i = Math.floor((x - r) / USED); i <= Math.floor((x + r) / USED); i++) for (let k = Math.floor((z - r) / USED); k <= Math.floor((z + r) / USED); k++) if (this.dug.has(`${i},${k}`)) return true;
      if (Math.hypot(this.first.x - x, this.first.z - z) < this.first.r + r + 12) return true;
      for (const [s, gap] of [['start', 70], ['large', 60], ['medium', 34], ['small', 24], ['lair', 24]]) if (this.around(s, x, z, 320).some(({ d, site }) => d < (site.kind === 'dungeon' ? site.r + r + 8 : site.r + gap))) return true;
      return this.roads.within(x, z, 20);
    }
    if (size === 'lair') {
      // Behausungen kamen zuletzt dazu: Sie weichen allem aus, auch über den Zellenrand hinweg, und die Wege sind der teure Teil
      for (let i = Math.floor((x - r - 4) / USED); i <= Math.floor((x + r + 4) / USED); i++) for (let k = Math.floor((z - r - 4) / USED); k <= Math.floor((z + r + 4) / USED); k++) if (this.used.has(`${i},${k}`)) return true;
      if (Math.hypot(this.first.x - x, this.first.z - z) < this.first.r + r + 30) return true;
      for (const [s, gap] of [['start', 40], ['large', 60], ['medium', 30], ['small', 6]]) if (this.around(s, x, z, r + gap + 130).some(({ d, site }) => d < r + gap + site.r)) return true;
      return this.roads.within(x, z, r + 4);
    }
    if (size !== 'small' && this.gen.genVersion >= 10 && Math.hypot(this.first.x - x, this.first.z - z) < this.first.r + r + 30) return true;
    return super.taken(size, x, z, r) || (size === 'small' && this.roads.within(x, z, r + 3));
  }

  /** Wege kommen zuletzt: Sie schließen an die angepassten Ränder der Siedlungen an */
  apply(data, ox, oy, oz) {
    super.apply(data, ox, oy, oz);
    // der erste Dungeon ganz, auch wo ihm ein anderer in die Quere kommt: Mit ihm beginnt die Geschichte
    this.first.apply(data, ox, oy, oz);
    this.roads.apply(data, ox, oy, oz);
  }

  clears(x, z) {
    return super.clears(x, z) || this.roads.clears(x, z);
  }

  /** Siedlung an dieser Stelle (pad: Rand dazu) oder null; schnell genug für jeden Schritt eines Monsters */
  town(x, z, pad = 0) {
    for (const size of ['start', 'medium', 'large']) {
      const s = this.near(size, x, z);
      if (!s?.safe) continue;
      const dx = Math.abs(s.x - x),
        dz = Math.abs(s.z - z);
      if ((s.square ? Math.max(dx, dz) : Math.hypot(dx, dz)) < s.safe + pad) return s;
    }
    return null;
  }

  /** Lagerfeuer in Reichweite { x, y, z } oder null */
  fireAt(x, y, z) {
    const s = this.town(x, z) || this.spotAt(x, z, 4) || this.near('small', x, z),
      f = s && Math.hypot(s.x - x, s.z - z) < s.r + 4 && s.ready().cook;
    return f && Math.hypot(f.x - x, f.z - z) < FIRE_REACH && Math.abs(f.y - y) < 2.5 ? f : null;
  }

  /** Monsterlager, Behausung, überfallener Händler oder Schrein an dieser Stelle oder null */
  spotAt(x, z, pad = 0) {
    const s = this.near('small', x, z);
    if (s && SPOTS[s.kind] && Math.hypot(s.x - x, s.z - z) < s.r + pad) return s;
    const l = this.near('lair', x, z);
    return l && Math.hypot(l.x - x, l.z - z) < l.r + pad ? l : null;
  }

  /** Dungeon unter bzw. an dieser Stelle oder null */
  dungeonAt(x, y, z) {
    let hit = null;
    for (const s of [this.first, this.near('medium', x, z), this.near('mine', x, z)]) {
      if (s?.kind !== 'dungeon' || Math.max(Math.abs(s.x - x), Math.abs(s.z - z)) > s.r) continue;
      const d = s.ready().dungeon;
      const stairs = Math.abs(s.x - x) < 8 && z - s.z > -8 && z - s.z < d.neck;
      if (!(stairs || Math.hypot(s.x - x, s.z - z) < 14 ? y < s.y + 9 && y > d.floor - 4 : y < d.floor + d.tall && y > d.floor - 4)) continue;
      // in älteren Welten kann ein zweiter in den ersten hineinragen: Es zählt, in wessen Räumen man steht
      if (hit) return hit.blockAt(x, y, z) === undefined && s.blockAt(x, y, z) !== undefined ? s : hit;
      hit = s;
    }
    return hit;
  }

  /** Nicht graben und nicht bauen: Siedlungen (nicht tief darunter) und Dungeons */
  guarded(x, y, z) {
    const t = this.town(x, z, 2);
    if (t && y > t.y - 9 && y < t.y + t.high + 8) return true;
    const s = this.spotAt(x, z, 1);
    if (s && y > s.y - 5 && y < s.y + s.high + 4) return true;
    const d = this.dungeonAt(x, y, z);
    return !!d && !(d.mine && this.ore(d, x, y, z));
  }
  /** Erzadern der Bergwerke darf man abbauen, sie wachsen nach (DeepHost.js) */
  ore(s, x, y, z) {
    s.ores ??= new Set(s.ready().dungeon.deep.ores.map((o) => `${o[0]},${o[1]},${o[2]}`));
    return s.ores.has(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`);
  }

  here(x, y, z) {
    const t = this.town(x, z, 3);
    if (t && y > t.y - 14 && y < t.y + t.high + 6) return t.ready();
    const d = this.dungeonAt(x, y, z);
    return d || super.here(x, y, z);
  }

  /** Chunks der Siedlungen, die über die Sichtweite hinaus gezeigt werden (nur, was über den Boden ragt) */
  farChunks(x, z) {
    const out = [];
    for (const [size, dist] of [['start', 170], ['medium', 170], ['large', 250]])
      for (const { site } of this.around(size, x, z, dist)) {
        if (!site.safe) continue;
        const low = Math.floor((site.y + 1) / 16);
        site.far ??= [...site.ready().chunks.keys()].map((k) => k.split(',').map(Number)).filter(([, cy]) => cy >= low).map((c) => chunkKey(...c));
        out.push(...site.far);
      }
    return out;
  }

  /** alle Chunks des Dungeons, in dem man gerade ist */
  innerChunks(x, y, z) {
    const s = this.dungeonAt(x, y, z);
    if (!s || y > s.y - 6) return [];
    return (s.inner ??= [...s.chunks.keys()].map((k) => chunkKey(...k.split(',').map(Number))));
  }

  /** Legt eine noch unbekannte Zelle im Umkreis fest; Rückgabe: gab es eine? */
  scout(size, x, z, dist) {
    const { cell, off = 0 } = SIZES[size],
      f = (v) => Math.floor((v + off) / cell);
    for (let gx = f(x - dist); gx <= f(x + dist); gx++)
      for (let gz = f(z - dist); gz <= f(z + dist); gz++) {
        if (this.cache[size].has(gx * 65536 + gz)) continue;
        this.cell(size, gx, gz);
        return true;
      }
    return false;
  }

  /**
   * Monsterlager und Behausungen in der Umgebung einer Siedlung, nächste zuerst. Weil kleine Orte den Wegen ausweichen, dauert die erste Suche
   * lange: Sie läuft in Häppchen von ms Millisekunden. @returns {Array|null} null: noch nicht fertig
   */
  campsNear(site, ms = 0) {
    if (site.camps) return site.camps;
    const end = performance.now() + ms;
    // zuerst die Wege, sie sind der teure Teil
    site.survey ??= this.roads.planAround(site.x, site.z, CAMP_SEEK + 120);
    while (performance.now() < end) if (site.survey.next().done && !this.scout('small', site.x, site.z, CAMP_SEEK) && !this.scout('lair', site.x, site.z, CAMP_SEEK)) return (site.camps = ['small', 'lair'].flatMap((size) => this.around(size, site.x, site.z, CAMP_SEEK)).filter(({ site: s }) => s.kind === 'camp' || LAIRS[s.kind]).sort((a, b) => a.d - b.d).map((q) => q.site));
    return null;
  }
  /** Nachbarn einer Siedlung, nächster zuerst: [{ d, site }] */
  townsNear(site) {
    return (site.towns ??= ['start', 'medium', 'large'].flatMap((size) => this.around(size, site.x, site.z, 2400)).filter(({ site: s }) => s.safe && s !== site && s.key !== site.key).sort((a, b) => a.d - b.d).slice(0, 5));
  }
  /** nächster Dungeon einer Art vom Startdorf aus */
  themed(theme) {
    this.byTheme ??= {};
    // auch merken, wenn es keinen gibt: Die Anzeige fragt immer wieder
    return (this.byTheme[theme] ??= { site: this.seek('medium', THEMES.find((t) => t.key === theme)?.from || 1, 24, (s) => s.theme === theme) }).site;
  }
  /** nächster Ort vom Startdorf aus, dessen Gegner höchstens zwei Level unter und drei über diesem Level liegen */
  suited(size, level, ok = () => true) {
    this.bySize ??= {};
    return (this.bySize[size + level] ??= { site: this.seek(size, level - 2, 5, (s) => s.level >= level - 2 && s.level <= level + 3 && ok(s)) || this.seek(size, level - 6, 12, (s) => s.level >= level - 6 && s.level <= level + 4 && ok(s)) }).site;
  }
  /** Nur die Ringe durchsuchen, in denen Regionen dieser Level liegen: von innen nach außen, bis einer passt */
  seek(size, level, span, ok) {
    const { cell, off = 0 } = SIZES[size],
      from = Math.max(0, ringOf(Math.max(1, level))[0] - 500),
      to = ringOf(level + span)[1] + 500,
      list = [],
      n = Math.ceil((to + cell) / cell);
    for (let gx = -n; gx <= n; gx++)
      for (let gz = -n; gz <= n; gz++) {
        const d = this.distHome((gx + 0.5) * cell - off, (gz + 0.5) * cell - off);
        if (d > from && d < to) list.push([d, gx, gz]);
      }
    for (const [, gx, gz] of list.sort((a, b) => a[0] - b[0])) {
      const s = this.cell(size, gx, gz);
      if (s && ok(s)) return s;
    }
    return null;
  }
  /** nächste Siedlung von hier aus; ready: ihre Bewohner stehen fest */
  settlement(x, z) {
    for (const far of [700, 1600, 4000]) {
      const l = ['start', 'medium', 'large'].flatMap((size) => this.around(size, x, z, far)).filter(({ site: s }) => s.safe);
      if (l.length) return l.sort((a, b) => a.d - b.d)[0].site.ready();
    }
    return this.cell('start', 0, 0).ready();
  }

  /** nächster Ort einer Art: filter(site) */
  nearest(x, z, dist, filter) {
    let best = null,
      bd = dist;
    for (const size of ['start', 'medium', 'large'])
      for (const { d, site } of this.around(size, x, z, dist)) if (d < bd && filter(site)) [best, bd] = [site.ready(), d];
    return best;
  }
}
