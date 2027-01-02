/**
 * Bauwerke und Spuren an der Oberfläche (seit 0.12, nur neue Welten ab meta.gen 8, Terra ab 9), aus dem Seed.
 *
 * Drei Größen mit je einem eigenen Raster: klein (~200 m), mittel (~800 m), groß (~3 km). Jeder Ort bleibt mit
 * Abstand zum Rand in seiner Zelle – so stehen große Orte immer weit auseinander –, und Nachbarzellen
 * bekommen verschiedene Arten. Größere Orte gehen vor: Kleinere halten Abstand zu ihnen.
 */
import { hash3 } from './Noise.js';
import { Builder } from './SiteBuilder.js';
import { IGNIS_SITES } from './SitesIgnis.js';
import { GLACIUS_SITES } from './SitesGlacius.js';
import { NEXARIS_SITES } from './SitesNexaris.js';
import { TERRA_SITES } from './SitesTerra.js';

/** cell: Raster (Vielfaches von 16), edge: Abstand zum Zellenrand, base: Abstand zur Basis, chance je Zelle */
export const SIZES = {
  large: { cell: 3008, edge: 560, base: 450, chance: 1, tries: 40 },
  medium: { cell: 800, edge: 140, base: 140, chance: 0.85, tries: 16 },
  small: { cell: 208, edge: 34, base: 60, chance: 0.75, tries: 5 },
};
/** Der Reihe nach vergeben: Wer weiter hinten steht, weicht allen davor aus ('lair' und 'mine': nur im Abenteuer) */
const ORDER = ['start', 'large', 'medium', 'small', 'lair', 'mine'];
/** Planet -> Größe -> [{ kind, name, r, slope, build, on: passende Biome, low: auf den tiefsten Punkt setzen, info: vorab bekannte Punkte }] */
const SITES = { ignis: IGNIS_SITES, glacius: GLACIUS_SITES, nexaris: NEXARIS_SITES, terra: TERRA_SITES };
const mod = (a, n) => ((a % n) + n) % n;

/** Terra bekam seine Orte eine Version später als die anderen Planeten */
export const hasSites = (planet, gen) => gen >= (SITES[planet]?.since ?? (SITES[planet] ? 8 : 1e9));

export class Sites {
  /** sizes/defs: eigene Raster und Arten (Abenteuermodus, siehe adventure/world/AdventureSites.js) */
  constructor(gen, sizes = SIZES, defs = SITES[gen.planet.key] || {}) {
    this.gen = gen;
    this.S = sizes;
    this.defs = defs;
    this.sizes = ORDER.filter((s) => this.defs[s]?.length);
    this.cache = Object.fromEntries(ORDER.map((s) => [s, new Map()]));
    this.old = {};
    this.last = {};
  }

  /** Ort einer Rasterzelle oder null */
  cell(size, gx, gz) {
    const l = this.last[size];
    if (l && l.gx === gx && l.gz === gz) return l.site;
    const key = gx * 65536 + gz,
      c = this.cache[size];
    let site = c.get(key);
    if (site === undefined) {
      // Voll? Dann wird nur vergessen, was seit dem letzten Mal niemand gebraucht hat
      if (c.size > 400) {
        this.old[size] = new Map(c);
        c.clear();
      }
      site = this.old[size]?.get(key);
      c.set(key, site === undefined ? (site = this.make(size, gx, gz)) : site);
    }
    this.last[size] = { gx, gz, site };
    return site;
  }

  /** Ort der Zelle, in der (x, z) liegt */
  near(size, x, z) {
    const { cell, off = 0 } = this.S[size];
    return this.cell(size, Math.floor((x + off) / cell), Math.floor((z + off) / cell));
  }

  make(size, gx, gz) {
    const S = this.S[size],
      g = this.gen,
      defs = this.defs[size];
    if (!defs?.length) return null;
    const seed = g.seed ^ (0x517e + S.cell);
    const r = (n) => hash3(gx, n, gz, seed);
    if (r(0) > S.chance) return null;
    const def = defs[mod(gx + (defs.length > 2 ? 2 : 1) * gz, defs.length)];
    const room = S.cell - 2 * S.edge;
    for (let i = 0; i < S.tries; i++) {
      const x = gx * S.cell + S.edge + Math.floor(r(10 + i * 2) * room),
        z = gz * S.cell + S.edge + Math.floor(r(11 + i * 2) * room);
      if (g.rim(x, z) < 80 || g.strays(x, z, gx * S.cell, gz * S.cell, S.cell) || g.baseEdge(x, z) < S.base) continue;
      if (def.on && !def.on(g.biomes.at(x, z))) continue;
      const spot = def.spot ? def.spot(g, x, z) : this.flat(x, z, def);
      if (!spot || this.taken(size, spot.x ?? x, spot.z ?? z, def.r)) continue;
      const b = new Builder({ kind: def.kind, name: def.name, size, r: def.r, clear: def.clear ?? def.r + 2, high: def.high ?? 12, resident: null, smoke: null, vent: null });
      b.at(spot.x ?? x, spot.top, spot.z ?? z);
      b.ground = (dx, dz) => g.surfaceTop(b.site.x + dx, b.site.z + dz) - b.site.y;
      def.info?.(b, (n) => r(100 + n));
      if (def.smoke) b.site.smoke = b.world(...def.smoke);
      // Große Orte kosten Rechenzeit: Ihre Blöcke entstehen erst, wenn dort ein Chunk gebraucht wird
      b.site.plan = () => {
        def.build(b, (n) => r(100 + n), g, spot);
        b.done();
      };
      return size === 'large' ? b.site : b.site.ready();
    }
    return null;
  }

  /** Steht dort schon ein größerer Ort? */
  taken(size, x, z, r) {
    for (const s of this.sizes) {
      if (s === size) return false;
      const o = this.near(s, x, z);
      if (o && Math.hypot(o.x - x, o.z - z) < o.r + r + (s === 'large' ? 90 : 30)) return true;
    }
    return false;
  }

  /** Trockener, ziemlich ebener Platz? { top } = mittlere Bodenhöhe */
  flat(x, z, def) {
    const g = this.gen,
      t0 = g.surfaceTop(x, z),
      R = def.r;
    if (t0 < 0 || t0 > 34) return null;
    let sum = t0,
      low = t0,
      n = 1;
    for (const k of [0.5, 1])
      for (let i = 0; i < 8; i++) {
        const px = Math.round(x + Math.cos((i / 8) * Math.PI * 2) * R * k),
          pz = Math.round(z + Math.sin((i / 8) * Math.PI * 2) * R * k),
          t = g.surfaceTop(px, pz);
        if (Math.abs(t - t0) > def.slope || g.wetAt(px, pz) || g.pondDepth(px, pz)) return null;
        sum += t;
        low = Math.min(low, t);
        n++;
      }
    return { top: def.low ? low : Math.round(sum / n) };
  }

  /** Blöcke der Orte über das fertige Gelände eines Chunks legen */
  apply(data, ox, oy, oz) {
    for (const size of this.sizes) this.near(size, ox, oz)?.apply(data, ox, oy, oz);
  }

  /** Bis in welche Höhe reicht ein großer Ort in dieser Chunk-Spalte? */
  roof(cx, cz) {
    const x = cx * 16 + 8,
      z = cz * 16 + 8;
    let top = -1e9;
    for (const size of this.sizes) {
      if (size === 'small' || (size === 'medium' && !this.sizes.includes('start'))) continue;
      const p = this.near(size, x, z);
      if (p && Math.abs(p.x - x) <= p.r + 8 && Math.abs(p.z - z) <= p.r + 8) top = Math.max(top, p.y + p.high);
    }
    return top;
  }

  /** Hier wachsen weder Bäume noch Büsche */
  clears(x, z) {
    for (const size of this.sizes) {
      const p = this.near(size, x, z);
      if (p && Math.abs(p.x - x) <= p.clear && Math.abs(p.z - z) <= p.clear) return true;
    }
    return false;
  }

  /** Ort, in dem man gerade steht, oder null */
  here(x, y, z) {
    for (const size of this.sizes) {
      const p = this.near(size, x, z);
      if (p && Math.hypot(p.x - x, p.z - z) < p.r + 3 && y > p.y - 14 && y < p.y + p.high + 6) return p;
    }
    return null;
  }

  /** Haupttruhe eines großen Orts? Darin liegt mehr als in anderen Truhen */
  hoardAt(x, y, z) {
    const h = this.sizes.includes('large') && this.near('large', x, z)?.ready().hoard;
    return !!h && h.x === x && h.y === y && h.z === z;
  }

  /** Alle Orte einer Größe im Umkreis: [{ d, site }], nächster zuerst */
  around(size, x, z, dist) {
    const { cell, off = 0 } = this.S[size],
      out = [];
    if (!this.sizes.includes(size)) return out;
    for (let gx = Math.floor((x + off - dist) / cell); gx <= Math.floor((x + off + dist) / cell); gx++)
      for (let gz = Math.floor((z + off - dist) / cell); gz <= Math.floor((z + off + dist) / cell); gz++) {
        const site = this.cell(size, gx, gz),
          d = site ? Math.hypot(site.x - x, site.z - z) : 1e9;
        if (d <= dist) out.push({ d, site });
      }
    return out.sort((a, b) => a.d - b.d);
  }
}
