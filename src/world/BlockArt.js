/**
 * Eigene Pixel-Designs für jeden Block (32×32 Pixel, gezeichnet auf einem 16×16-Raster
 * aus 2×2-Pixeln – wie Minecraft-Texturen, nur prozedural) sowie Inventar-Icons.
 *
 * ART[key](d) zeichnet eine Kachel. d enthält Zeichen-Helfer (siehe makeDraw).
 */
import { BARS } from './BlockRegistry.js';
import { TOOL_ICON_ART } from './ToolIconArt.js';
const BAR_COLORS = Object.fromEntries(BARS.map((b) => [b.key, b.color]));

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
export const shade = ([r, g, b], f) => `rgb(${clamp255(r * f)},${clamp255(g * f)},${clamp255(b * f)})`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Zeichen-Helfer für eine Kachel an (ox, oy) */
export function makeDraw(ctx, ox, oy, seed) {
  const R = rng(seed * 7919 + 13);
  const d = {
    R,
    ctx,
    /** logisches Pixel (2×2) auf dem 16er-Raster */
    P(x, y, c) {
      if (x < 0 || y < 0 || x > 15 || y > 15) return;
      ctx.fillStyle = c;
      ctx.fillRect(ox + x * 2, oy + y * 2, 2, 2);
    },
    /** echtes Pixel (32er-Raster) */
    p(x, y, c) {
      if (x < 0 || y < 0 || x > 31 || y > 31) return;
      ctx.fillStyle = c;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    },
    rect(x, y, w, h, c) {
      ctx.fillStyle = c;
      ctx.fillRect(ox + x, oy + y, w, h);
    },
    /** Grundfläche mit Rauschen (amount = Helligkeitsstreuung) */
    base(rgb, amount = 0.12, fine = false) {
      const s = fine ? 1 : 2;
      for (let y = 0; y < 32; y += s)
        for (let x = 0; x < 32; x += s) {
          ctx.fillStyle = shade(rgb, 1 - amount + R() * amount * 2);
          ctx.fillRect(ox + x, oy + y, s, s);
        }
    },
    /** gefüllter Fleck (logisch), fn(dx,dy,dist,r) -> Farbe oder null */
    blob(cx, cy, r, fn) {
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
        for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
          const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (dist <= r) {
            const c = fn(x + 0.5 - cx, y + 0.5 - cy, dist, r);
            if (c) d.P(x, y, c);
          }
        }
    },
    /** Erz-Nugget mit Rand, Licht oben links und Glanzpunkt */
    nugget(cx, cy, r, rgb, edge, gloss = '#ffffff') {
      d.blob(cx, cy, r + 0.6, (dx, dy, dist) => (dist > r ? edge : null));
      d.blob(cx, cy, r, (dx, dy) => shade(rgb, dx + dy < -0.6 ? 1.25 : dx + dy > 0.8 ? 0.78 : 1));
      if (gloss && r >= 1.2) d.P(Math.floor(cx - r * 0.4), Math.floor(cy - r * 0.4), gloss);
    },
    /** Linie im 16er-Raster */
    line(x0, y0, x1, y1, c) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
      for (let i = 0; i <= n; i++) d.P(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
    },
    /** feine Linie im 32er-Raster */
    line1(x0, y0, x1, y1, c) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
      for (let i = 0; i <= n; i++) d.p(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
    },
    /** Zufallsweg (Risse, Adern) */
    walk(x, y, steps, c, wide = false) {
      for (let s = 0; s < steps; s++) {
        wide ? d.P(x | 0, y | 0, c) : d.p(x | 0, y | 0, c);
        x += R() * 2.4 - 1.2;
        y += R() * 2.4 - 0.9;
      }
    },
    /** Voronoi-Zellen: liefert für jedes logische Pixel {i, edge} */
    cells(n, jitter = 1) {
      const pts = [];
      for (let i = 0; i < n; i++) pts.push([R() * 16, R() * 16, R()]);
      const out = [];
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          let b1 = 1e9,
            b2 = 1e9,
            bi = 0;
          for (let i = 0; i < n; i++)
            for (const [ox2, oy2] of [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16]]) {
              const dd = Math.hypot(x + 0.5 - pts[i][0] - ox2, (y + 0.5 - pts[i][1] - oy2) * jitter);
              if (dd < b1) {
                b2 = b1;
                b1 = dd;
                bi = i;
              } else if (dd < b2) b2 = dd;
            }
          out.push({ x, y, i: bi, v: pts[bi][2], edge: b2 - b1 < 0.9, d: b1 });
        }
      return out;
    },
  };
  return d;
}

const C = (h) => hexToRgb(h);

/** Gesteinsgrund für Erze */
function stoneBase(d) {
  d.base(C('#8b8d92'), 0.1);
  for (let i = 0; i < 4; i++) d.walk(d.R() * 32, d.R() * 32, 8, shade(C('#8b8d92'), 0.72));
}
function slateBase(d) {
  const b = C('#5f6470');
  d.base(b, 0.07);
  for (let y = 0; y < 16; y += 3 + ((d.R() * 2) | 0)) for (let x = 0; x < 16; x++) if (d.R() > 0.2) d.P(x, y + (x > 8 ? 1 : 0), shade(b, 0.8));
  for (let i = 0; i < 10; i++) d.P((d.R() * 16) | 0, (d.R() * 16) | 0, shade(b, 1.18));
}
function graniteBase(d) {
  const b = C('#9a7f7a');
  d.base(b, 0.08, true);
  for (let i = 0; i < 46; i++) {
    const r = d.R();
    d.P((d.R() * 16) | 0, (d.R() * 16) | 0, r < 0.35 ? '#3b302e' : r < 0.65 ? '#e9ddd6' : r < 0.85 ? '#c48a7e' : '#6f5753');
  }
}
function basaltBase(d) {
  const b = C('#3b3d45');
  d.base(b, 0.06);
  // Säulen-Querschnitte (Sechsecke)
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const row = Math.floor(y / 5);
      const xx = (x + (row % 2) * 3) % 6;
      if (y % 5 === 0 || xx === 0) d.P(x, y, shade(b, 0.7));
      else if (y % 5 === 1 && xx < 3) d.P(x, y, shade(b, 1.15));
    }
}
function abyssBase(d) {
  const b = C('#2b2238');
  d.base(b, 0.08);
  for (let k = 0; k < 3; k++) {
    const cx = d.R() * 16,
      cy = d.R() * 16,
      r = 3 + d.R() * 3;
    for (let a = 0; a < 5.5; a += 0.35) d.P(Math.round(cx + Math.cos(a) * r * (1 - a / 9)), Math.round(cy + Math.sin(a) * r * (1 - a / 9)), shade(C('#5a3f7a'), 0.9 + d.R() * 0.3));
  }
}
function xenoBase(d) {
  const b = C('#16323a');
  d.base(b, 0.08);
  const g = '#2ee6d6';
  // Schaltkreis-Linien
  for (let i = 0; i < 4; i++) {
    let x = (d.R() * 16) | 0,
      y = (d.R() * 16) | 0;
    for (let s = 0; s < 9; s++) {
      d.P(x, y, s % 4 === 0 ? g : shade(C(g), 0.55));
      if (d.R() < 0.5) x += d.R() < 0.5 ? 1 : -1;
      else y += d.R() < 0.5 ? 1 : -1;
    }
    d.P(x, y, '#c8fffa');
  }
}
function dirtBase(d) {
  const b = C('#8a5a36');
  d.base(b, 0.13);
  for (let i = 0; i < 9; i++) d.P((d.R() * 16) | 0, (d.R() * 16) | 0, shade(b, 0.7));
  for (let i = 0; i < 5; i++) d.P((d.R() * 16) | 0, (d.R() * 16) | 0, shade(b, 1.25));
}
function clayBase(d) {
  const tones = [C('#b5683f'), C('#a85f3a'), C('#c27a4e'), C('#b06646'), C('#bb7048')];
  for (let y = 0; y < 16; y++) {
    const t = tones[(Math.floor((y + Math.sin(y * 0.9) * 1.2) / 3) + 7) % tones.length];
    for (let x = 0; x < 16; x++) d.P(x, y, shade(t, 0.95 + d.R() * 0.1));
  }
}
function crystalPrism(d, cx, cy, h, rgb, tilt = 0) {
  for (let y = 0; y < h; y++) {
    const w = y < 2 ? y : 2;
    for (let x = -w; x <= w; x++) {
      const px = Math.round(cx + x + y * tilt),
        py = cy - h + y + 1;
      d.P(px, py, x < 0 ? shade(rgb, 1.25) : x === 0 ? shade(rgb, 1.05) : shade(rgb, 0.78));
    }
  }
}

/** Vier-Strahlen-Funkeln (logisches Raster) */
function sparkle(d, x, y, core, ray) {
  d.P(x, y, core);
  d.p(x * 2 - 1, y * 2, ray);
  d.p(x * 2 + 2, y * 2 + 1, ray);
  d.p(x * 2, y * 2 - 1, ray);
  d.p(x * 2 + 1, y * 2 + 2, ray);
}
/** Edelstein im Sechseck-Schliff, pal = [Glanz, hell, mittel, dunkel, Rand] */
function gem(d, x, y, pal) {
  const rows = ['.oooo.', 'oabbco', 'abbbcc', 'bbbccd', 'obccdo', '.oddo.'];
  const map = { o: pal[4], a: pal[0], b: pal[1], c: pal[2], d: pal[3] };
  rows.forEach((row, yy) => [...row].forEach((ch, xx) => ch !== '.' && d.P(x + xx, y + yy, map[ch])));
}
function scoriaBase(d) {
  const b = C('#5b3a32');
  d.base(b, 0.1);
  for (let i = 0; i < 9; i++) {
    const x = (d.R() * 16) | 0,
      y = (d.R() * 16) | 0;
    d.P(x, y, '#1e110d');
    d.P(x, y + 1, shade(b, 1.3));
  }
}
function magmaBase(d) {
  const b = C('#3e1a12');
  d.base(b, 0.1);
  for (let i = 0; i < 4; i++) d.walk(d.R() * 32, d.R() * 32, 12, d.R() < 0.5 ? '#ff7a1a' : '#c23a0e');
  for (let i = 0; i < 4; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, '#ffd36a');
}
function permafrostBase(d) {
  const b = C('#6d8597');
  d.base(b, 0.08);
  for (let i = 0; i < 8; i++) d.P((d.R() * 16) | 0, (d.R() * 16) | 0, '#4f5f6c');
  for (let k = 0; k < 3; k++) d.walk(d.R() * 32, d.R() * 32, 9, '#dbe9f5');
}
function voidBase(d) {
  const b = C('#1d1430');
  d.base(b, 0.1);
  for (let k = 0; k < 2; k++) {
    const cx = d.R() * 16,
      cy = d.R() * 16;
    for (let a = 0; a < 6; a += 0.4) d.P(Math.round(cx + Math.cos(a) * a * 0.6), Math.round(cy + Math.sin(a) * a * 0.6), '#3b2470');
  }
  for (let i = 0; i < 6; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, '#7b4dff');
}

/** Förderband-Oberseite: Gummiband mit gelben Pfeilen; Richtung 'n' zeigt im Bild nach oben */
function beltTop(dir) {
  const rot = {
    n: (x, y) => [x, y],
    e: (x, y) => [15 - y, x],
    s: (x, y) => [15 - x, 15 - y],
    w: (x, y) => [y, 15 - x],
  }[dir];
  return (d) => {
    const P = (x, y, c) => d.P(...rot(x, y), c);
    const rubber = C('#2b2d33');
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const rail = x < 2 || x > 13;
        P(x, y, rail ? shade(C('#8b9099'), x === 0 || x === 15 ? 0.7 : 1.05) : shade(rubber, y % 4 === 0 ? 0.75 : 0.95 + d.R() * 0.1));
      }
    // Pfeile (Laufrichtung)
    for (const r of [2, 8, 14])
      for (let i = 0; i < 4; i++) {
        P(7 - i, r + i - 1, '#ffc531');
        P(8 + i, r + i - 1, '#ffc531');
      }
    // Schrauben an den Schienen
    for (const y of [3, 11]) {
      P(0, y, '#c9ced6');
      P(15, y, '#c9ced6');
    }
  };
}

export const ART = {
  sorter(d) {
    const m = C('#5a6172');
    d.base(m, 0.06);
    // Rahmen
    for (let i = 0; i < 16; i++) {
      for (const j of [0, 15]) {
        d.P(i, j, shade(m, 0.6));
        d.P(j, i, shade(m, 0.6));
      }
      d.P(i, 1, shade(m, 1.3));
      d.P(1, i, shade(m, 1.3));
    }
    // Trichter mit Weiche: ein Pfeil geradeaus, einer zur Seite
    for (let y = 4; y < 12; y++) d.P(7, y, '#e3e7ee');
    for (let i = 0; i < 3; i++) {
      d.P(6 - i, 5 + i, '#e3e7ee');
      d.P(8 + i, 5 + i, '#e3e7ee');
    }
    for (let x = 8; x < 13; x++) d.P(x, 11, '#ffc531');
    d.P(12, 10, '#ffc531');
    d.P(12, 12, '#ffc531');
    d.P(11, 9, '#ffc531');
    d.P(11, 13, '#ffc531');
    // Lämpchen
    d.P(3, 13, '#3dff6e');
    d.P(4, 13, '#ff6a5a');
  },
  belt_n: beltTop('n'),
  belt_e: beltTop('e'),
  belt_s: beltTop('s'),
  belt_w: beltTop('w'),
  belt_side(d) {
    const m = C('#6b7079');
    d.base(m, 0.06);
    for (let x = 0; x < 16; x++) {
      d.P(x, 0, '#2b2d33');
      d.P(x, 1, '#2b2d33');
      d.P(x, 2, shade(m, 1.25));
      d.P(x, 15, shade(m, 0.6));
    }
    for (const x of [1, 7, 14]) for (let y = 3; y < 15; y++) d.P(x, y, shade(m, 0.75));
    for (const x of [2, 8, 15]) d.P(x, 5, '#c9ced6');
  },
  // ------------------------------------------------------------------ Böden
  grass(d, color) {
    const g = C(color && color.startsWith('#') ? color : '#6db644');
    d.base(g, 0.12);
    for (let i = 0; i < 40; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, shade(g, d.R() < 0.5 ? 0.78 : 1.22));
    for (let i = 0; i < 7; i++) {
      const x = (d.R() * 16) | 0,
        y = (d.R() * 16) | 0;
      d.P(x, y, shade(g, 1.2));
      d.P(x, y + 1, shade(g, 0.85));
    }
  },
  grassSide(d, color) {
    dirtBase(d);
    const g = C(color && color.startsWith('#') ? color : '#6db644');
    for (let x = 0; x < 16; x++) {
      const h = 2 + ((d.R() * 2.4) | 0) + (d.R() < 0.18 ? 2 : 0);
      for (let y = 0; y < h; y++) d.P(x, y, shade(g, y === h - 1 ? 0.78 : 0.92 + d.R() * 0.22));
    }
  },
  dirt: dirtBase,
  sand(d) {
    const b = C('#e3c88a');
    d.base(b, 0.06, true);
    for (let y = 2; y < 16; y += 5) for (let x = 0; x < 16; x++) d.P(x, y + Math.round(Math.sin((x + y) * 0.7)), shade(b, 1.07));
    for (let i = 0; i < 18; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, shade(b, d.R() < 0.5 ? 0.82 : 1.15));
  },
  gravel(d) {
    const tones = [C('#8e8a85'), C('#6f6b67'), C('#a9a49c'), C('#7b746c'), C('#9a948d')];
    for (const c of d.cells(11)) {
      const t = tones[Math.floor(c.v * tones.length)];
      d.P(c.x, c.y, c.edge ? '#4a4643' : shade(t, c.d < 0.9 ? 1.15 : 1 - c.d * 0.04));
    }
  },
  clay(d) {
    clayBase(d);
    for (let i = 0; i < 4; i++) d.P((d.R() * 16) | 0, (d.R() * 16) | 0, '#d48f63');
  },
  // ------------------------------------------------------------------ Gestein
  limestone(d) {
    const b = C('#d9d2bd');
    d.base(b, 0.06);
    for (let y = 3; y < 16; y += 5) for (let x = 0; x < 16; x++) if (d.R() > 0.25) d.P(x, y, shade(b, 0.88));
    // kleine Muschelschalen
    for (let k = 0; k < 3; k++) {
      const cx = 2 + d.R() * 11,
        cy = 2 + d.R() * 11;
      for (let a = 0; a < 4.4; a += 0.7) d.P(Math.round(cx + Math.cos(a) * (0.6 + a * 0.35)), Math.round(cy + Math.sin(a) * (0.6 + a * 0.35)), shade(b, 0.7));
    }
    for (let i = 0; i < 10; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, shade(b, 0.75));
  },
  stone: stoneBase,
  cobble(d) {
    const b = C('#7d7f85');
    for (const c of d.cells(7, 1.3)) {
      const f = 0.82 + c.v * 0.3;
      d.P(c.x, c.y, c.edge ? shade(b, 0.52) : shade(b, f * (c.d < 1 ? 1.12 : 1) + (d.R() - 0.5) * 0.08));
    }
  },
  deepstone: slateBase,
  granite: graniteBase,
  basalt: basaltBase,
  abyssite: abyssBase,
  xenostone: xenoBase,
  obsidian(d) {
    const b = C('#1b1528');
    d.base(b, 0.1);
    for (let i = 0; i < 5; i++) d.walk(d.R() * 32, d.R() * 32, 10, '#3d2a63');
    for (let i = 0; i < 6; i++) d.P((d.R() * 16) | 0, (d.R() * 16) | 0, shade(C('#5b3d8f'), 0.9 + d.R() * 0.4));
    for (let i = 0; i < 4; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, '#e6dcff');
  },
  bedrock(d) {
    const b = C('#1a0f0a');
    d.base(b, 0.2);
    for (let i = 0; i < 5; i++) d.walk(d.R() * 32, d.R() * 32, 14, d.R() < 0.5 ? '#ff6a1a' : '#c2310e');
    for (let i = 0; i < 6; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, '#ffd36a');
  },
  border(d) {
    const b = C('#5a5f6a');
    d.base(b, 0.06);
    for (let row = 0; row < 4; row++) {
      const y = row * 4;
      const off = row % 2 ? 4 : 0;
      for (let x = 0; x < 16; x++) d.P(x, y, shade(b, 0.55));
      for (let x = off; x < 16; x += 8) for (let k = 0; k < 4; k++) d.P(x, y + k, shade(b, 0.55));
      for (let x = 0; x < 16; x++) if ((x - off + 16) % 8 !== 0) d.P(x, y + 1, shade(b, 1.18));
    }
  },
  // ------------------------------------------------------------------ Erze & Funde
  // Jedes Erz hat eine eigene Form + Farbe, damit man es auch aus der Ferne erkennt.
  coal(d) {
    // große, kantige Kohlebrocken mit Anthrazit-Glanz
    stoneBase(d);
    for (let i = 0; i < 5; i++) {
      const cx = 2.5 + d.R() * 11,
        cy = 2.5 + d.R() * 11,
        r = 2 + d.R() * 0.9;
      d.blob(cx, cy, r + 0.7, (dx, dy, dist) => (dist > r ? '#55565c' : null));
      d.blob(cx, cy, r, (dx, dy) => (Math.abs(dx) + Math.abs(dy) > r * 1.25 ? null : dx + dy < -0.9 ? '#4a4b57' : dx - dy > 1 ? '#0a0a0d' : '#18181e'));
      d.P(Math.round(cx - 1), Math.round(cy - 1), '#8d93a6');
    }
    for (let i = 0; i < 6; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, '#c3c8d6');
  },
  copper(d) {
    // gediegenes Kupfer als verästelte Dendriten + grüne Malachit-Patina
    stoneBase(d);
    for (let k = 0; k < 2; k++) {
      const cx = 3 + d.R() * 10,
        cy = 3 + d.R() * 10;
      d.blob(cx, cy, 2.2, (dx, dy, dist) => (dist > 1.6 ? '#2b7a58' : (Math.round(dist * 2) % 2 ? '#3fae7d' : '#6fd6a3')));
    }
    const branch = (x, y, ang, len, depth) => {
      for (let i = 0; i < len; i++) {
        d.P(Math.round(x), Math.round(y), i === 0 ? '#ffc08a' : '#e8843c');
        d.P(Math.round(x) + 1, Math.round(y) + 1, '#8a3f16');
        x += Math.cos(ang);
        y += Math.sin(ang);
        if (depth < 2 && i === 2) branch(x, y, ang + (d.R() < 0.5 ? 0.9 : -0.9), len - 2, depth + 1);
      }
    };
    for (let k = 0; k < 3; k++) branch(2 + d.R() * 12, 2 + d.R() * 12, d.R() * 6.28, 6, 0);
  },
  iron(d) {
    // Bändererz: rostrote Streifen mit Hämatit-Glanz
    slateBase(d);
    for (let band = 0; band < 3; band++) {
      const off = band * 6 + ((d.R() * 3) | 0);
      for (let x = 0; x < 16; x++) {
        const y0 = off + Math.round(Math.sin(x * 0.5 + band) * 1.3) - Math.floor(x / 4);
        for (let k = 0; k < 2; k++) {
          const y = (((y0 + k) % 16) + 16) % 16;
          d.P(x, y, k === 0 ? (d.R() < 0.25 ? '#e0714a' : '#c0502a') : '#7a2a14');
        }
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = (d.R() * 16) | 0,
        y = (d.R() * 16) | 0;
      d.P(x, y, '#a9aebb');
      d.p(x * 2, y * 2, '#ffffff');
    }
  },
  tin(d) {
    // Zinnstein: silberweiße Würfel mit Kanten
    slateBase(d);
    for (let i = 0; i < 6; i++) {
      const x = 1 + ((d.R() * 12) | 0),
        y = 1 + ((d.R() * 12) | 0),
        s = 2 + ((d.R() * 2) | 0);
      for (let yy = 0; yy < s; yy++)
        for (let xx = 0; xx < s; xx++) d.P(x + xx, y + yy, yy === 0 || xx === 0 ? '#ffffff' : yy === s - 1 || xx === s - 1 ? '#7d8796' : '#cfd6e2');
      d.P(x + s, y + 1, '#3a3f49');
      d.P(x + 1, y + s, '#3a3f49');
      d.P(x + s, y + s, '#3a3f49');
    }
  },
  silver(d) {
    // Drahtsilber: geschwungene, glänzende Fäden mit dunklem Rand
    graniteBase(d);
    for (let k = 0; k < 4; k++) {
      let x = 1 + d.R() * 14,
        y = 1 + d.R() * 14,
        a = d.R() * 6.28;
      for (let s = 0; s < 13; s++) {
        d.P(Math.round(x) + 1, Math.round(y) + 1, '#3c3a46');
        d.P(Math.round(x), Math.round(y) + 1, '#a9b4c8');
        d.P(Math.round(x), Math.round(y), s % 3 === 0 ? '#ffffff' : '#e3ebfa');
        a += (d.R() - 0.5) * 1.6;
        x += Math.cos(a);
        y += Math.sin(a);
      }
    }
    for (let i = 0; i < 3; i++) sparkle(d, 1 + ((d.R() * 14) | 0), 1 + ((d.R() * 14) | 0), '#ffffff', '#c9d6ff');
  },
  gold(d) {
    // dicke Goldnuggets mit Funkeln
    graniteBase(d);
    for (let i = 0; i < 3; i++) d.nugget(3 + d.R() * 10, 3 + d.R() * 10, 1.8 + d.R() * 0.6, C('#ffcc1a'), '#8a4d05', '#fffbe0');
    for (let i = 0; i < 4; i++) d.P((d.R() * 16) | 0, (d.R() * 16) | 0, '#ffe066');
    for (let i = 0; i < 3; i++) sparkle(d, 1 + ((d.R() * 14) | 0), 1 + ((d.R() * 14) | 0), '#ffffff', '#ffe98a');
  },
  platinum(d) {
    // flache, kantige Platin-Schuppen (silbrig-türkis, harte Glanzkante)
    basaltBase(d);
    for (let i = 0; i < 4; i++) {
      const x = 1 + ((d.R() * 11) | 0),
        y = 2 + ((d.R() * 11) | 0);
      const rows = [[1, 3], [0, 4], [0, 5], [1, 4]];
      rows.forEach(([a, b], yy) => {
        for (let xx = a; xx < b; xx++) d.P(x + xx, y + yy, yy === 0 ? '#ffffff' : xx === a ? '#e3fffd' : xx === b - 1 ? '#6fa6a3' : '#b8e3e0');
      });
      d.P(x + 2, y + 4, '#24262c');
      d.P(x + 3, y + 4, '#24262c');
    }
    sparkle(d, 3 + ((d.R() * 10) | 0), 3 + ((d.R() * 10) | 0), '#ffffff', '#c8f0ee');
  },
  titanium(d) {
    // Rutil-Nadeln: blaue Kristallspieße strahlen aus einem Punkt
    basaltBase(d);
    for (let k = 0; k < 2; k++) {
      const cx = 4 + d.R() * 8,
        cy = 4 + d.R() * 8;
      for (let n = 0; n < 5; n++) {
        const a = d.R() * 6.28,
          len = 4 + d.R() * 4;
        for (let i = 0; i < len; i++) {
          const x = Math.round(cx + Math.cos(a) * i),
            y = Math.round(cy + Math.sin(a) * i);
          d.P(x, y, i > len - 2 ? '#e6efff' : i % 2 ? '#5d8fff' : '#7fa8ff');
          d.p(x * 2 + 1, y * 2 + 1, '#2d4fa8');
        }
      }
      d.P(Math.round(cx), Math.round(cy), '#bcd2ff');
    }
  },
  uranium(d) {
    // leuchtend grüne Brocken mit Strahlenkranz
    abyssBase(d);
    for (let i = 0; i < 3; i++) {
      const cx = 3 + d.R() * 10,
        cy = 3 + d.R() * 10;
      d.blob(cx, cy, 3, (dx, dy, dist) => (dist > 2.4 && (Math.round(Math.atan2(dy, dx) * 2) % 2 === 0) ? '#4fdc2c' : dist > 1.9 ? '#1f4a18' : null));
      d.nugget(cx, cy, 1.6, C('#8dff5a'), '#3fbf2a', '#f4ffe8');
    }
  },
  rareearth(d) {
    // bunte Mini-Prismen in Regenbogenfarben
    abyssBase(d);
    const cols = [C('#ff6ad5'), C('#c04bff'), C('#53e0ff'), C('#ffe14d'), C('#6dff9c')];
    for (let i = 0; i < 6; i++) crystalPrism(d, 2 + d.R() * 12, 5 + d.R() * 10, 3 + ((d.R() * 2) | 0), cols[i % cols.length], d.R() < 0.5 ? 0.3 : -0.3);
  },
  xenite(d) {
    xenoBase(d);
    for (let i = 0; i < 3; i++) {
      const cx = 3 + ((d.R() * 10) | 0),
        cy = 3 + ((d.R() * 10) | 0);
      for (let y = -3; y <= 3; y++)
        for (let x = -3 + Math.abs(y); x <= 3 - Math.abs(y); x++)
          d.P(cx + x, cy + y, Math.abs(x) + Math.abs(y) === 3 ? '#2a1060' : x < 0 ? (y < 0 ? '#efe3ff' : '#b388ff') : y < 0 ? '#9a66ff' : '#5d2fb8');
    }
  },
  corecrystal(d) {
    xenoBase(d);
    crystalPrism(d, 5, 15, 9, C('#5ef2ff'), 0.15);
    crystalPrism(d, 11, 14, 7, C('#5ef2ff'), -0.2);
    crystalPrism(d, 8, 12, 4, C('#bffbff'), 0);
    sparkle(d, 4, 4, '#ffffff', '#bffbff');
  },
  // ------------------------------------------------------------------ Planeten-Erze
  sulfur(d) {
    // gelbe Schwefelkrusten mit Zacken auf poröser Schlacke
    scoriaBase(d);
    for (let i = 0; i < 4; i++) {
      const cx = 2.5 + d.R() * 11,
        cy = 2.5 + d.R() * 11;
      d.blob(cx, cy, 2, (dx, dy, dist) => (dist > 1.4 ? (d.R() < 0.5 ? '#b8a21a' : null) : dy < -0.3 ? '#fff36a' : '#e8d22a'));
      d.P(Math.round(cx), Math.round(cy - 2.5), '#fff9b0');
      d.P(Math.round(cx - 2), Math.round(cy - 1), '#e8d22a');
      d.P(Math.round(cx + 2), Math.round(cy - 1), '#e8d22a');
    }
  },
  ruby(d) {
    // facettierte Rubine (Sechseck-Schliff) auf Glutgestein
    magmaBase(d);
    for (let i = 0; i < 2; i++) gem(d, 3 + ((d.R() * 8) | 0), 3 + ((d.R() * 8) | 0), ['#ffd0dc', '#ff4d6d', '#d0102e', '#7a0418', '#2a0008']);
    sparkle(d, 2 + ((d.R() * 12) | 0), 2 + ((d.R() * 12) | 0), '#ffffff', '#ffb3c1');
  },
  cobalt(d) {
    // traubige, blaue Kobaltkugeln + pinke Kobaltblüte
    basaltBase(d);
    for (let k = 0; k < 3; k++) {
      const cx = 3 + d.R() * 10,
        cy = 3 + d.R() * 10;
      for (let i = 0; i < 4; i++) {
        const x = cx + (d.R() - 0.5) * 4,
          y = cy + (d.R() - 0.5) * 4;
        d.blob(x, y, 1.8, (dx, dy, dist) => (dist > 1.1 ? '#1a2a7a' : dx + dy < -0.4 ? '#9db6ff' : '#3d6bff'));
      }
    }
    for (let i = 0; i < 6; i++) d.P((d.R() * 16) | 0, (d.R() * 16) | 0, '#e05fb0');
  },
  frostcrystal(d) {
    // Eissterne (sechsarmig) auf Permafrost
    permafrostBase(d);
    for (let k = 0; k < 2; k++) {
      const cx = 4 + ((d.R() * 8) | 0),
        cy = 4 + ((d.R() * 8) | 0);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]])
        for (let i = 1; i <= 3; i++) d.P(cx + dx * i, cy + dy * i, i === 3 ? '#ffffff' : '#8ff3ff');
      d.P(cx, cy, '#ffffff');
    }
    for (let i = 0; i < 5; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, '#ffffff');
  },
  lithium(d) {
    // Lepidolith: gestapelte rosa-violette Glimmerplättchen
    permafrostBase(d);
    for (let i = 0; i < 6; i++) {
      const x = ((d.R() * 12) | 0),
        y = 1 + ((d.R() * 13) | 0),
        w = 4 + ((d.R() * 3) | 0);
      for (let yy = 0; yy < 3; yy++) for (let xx = yy === 1 ? 0 : 1; xx < (yy === 1 ? w : w - 1); xx++) d.P(x + xx, y + yy, yy === 0 ? '#ffd6ff' : yy === 1 ? '#f5a3ff' : '#a052b8');
      d.p(x * 2 + 3, y * 2 + 1, '#ffffff');
    }
  },
  sapphire(d) {
    // großer, längs geschliffener Saphir
    basaltBase(d);
    const x = 4 + ((d.R() * 6) | 0),
      y = 2 + ((d.R() * 5) | 0);
    const rows = ['..ooo..', '.oLLLo.', 'oLlmmdo', 'oLlmmdo', 'oLlmmdo', 'oLlmmdo', 'oLlmmdo', '.oddDo.', '..ooo..'];
    const pal = { o: '#0a1440', L: '#bcd0ff', l: '#5b8cff', m: '#2f5fe8', d: '#1a3aa8', D: '#0e2370' };
    rows.forEach((row, yy) => [...row].forEach((ch, xx) => ch !== '.' && d.P(x + xx - 3, y + yy, pal[ch])));
    gem(d, (x + 7) % 13, (y + 8) % 12, ['#dfe8ff', '#6f97ff', '#2f5fe8', '#162f8a', '#070d30']);
    sparkle(d, x - 2, y + 1, '#ffffff', '#bcd0ff');
  },
  nexium(d) {
    // leuchtend mintgrüne Ringe auf Leerenstein
    voidBase(d);
    for (let i = 0; i < 4; i++) {
      const cx = 3 + d.R() * 10,
        cy = 3 + d.R() * 10;
      d.blob(cx, cy, 2.6, (dx, dy, dist) => (dist > 2 ? '#0f6b4c' : dist > 1.1 ? (dx + dy < 0 ? '#b6ffe5' : '#39ffb0') : '#0a2a20'));
      d.P(Math.round(cx), Math.round(cy), '#39ffb0');
    }
  },
  plasmaore(d) {
    // magentafarbene Blitze mit weißem Kern
    abyssBase(d);
    for (let k = 0; k < 3; k++) {
      let x = 1 + ((d.R() * 14) | 0),
        y = 0;
      while (y < 16) {
        d.P(x + 1, y, '#8a1a7a');
        d.P(x, y, y % 3 ? '#ff4df0' : '#ffffff');
        y++;
        x += d.R() < 0.5 ? 1 : -1;
      }
    }
    for (let i = 0; i < 2; i++) d.nugget(3 + d.R() * 10, 3 + d.R() * 10, 1.4, C('#ff4df0'), '#5a0a50', '#ffe0fb');
  },
  // ------------------------------------------------------------------ Planeten-Gestein
  ash(d) {
    const b = C('#4a4644');
    d.base(b, 0.08, true);
    for (let i = 0; i < 26; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, d.R() < 0.7 ? '#8a8480' : '#2a2725');
    for (let i = 0; i < 3; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, '#ff8a3a');
  },
  scoria: scoriaBase,
  magmarock: magmaBase,
  snow(d) {
    const b = C('#eef3f8');
    d.base(b, 0.035, true);
    for (let y = 3; y < 16; y += 5) for (let x = 0; x < 16; x++) if (d.R() > 0.3) d.P(x, y + Math.round(Math.sin(x * 0.6 + y)), '#dfe8f2');
    for (let i = 0; i < 8; i++) d.p((d.R() * 32) | 0, (d.R() * 32) | 0, d.R() < 0.5 ? '#ffffff' : '#bfe6ff');
  },
  ice(d) {
    const b = C('#a8d4f0');
    d.base(b, 0.05);
    for (let k = 0; k < 3; k++) {
      let x = d.R() * 32,
        y = d.R() * 32;
      const dx = d.R() * 2 - 1,
        dy = d.R() * 2 - 1;
      for (let s = 0; s < 12; s++) d.p((x += dx + (d.R() - 0.5) * 0.6) | 0, (y += dy + (d.R() - 0.5) * 0.6) | 0, '#f4fbff');
    }
    for (let i = 0; i < 6; i++) {
      const x = (d.R() * 15) | 0,
        y = (d.R() * 15) | 0;
      d.p(x * 2, y * 2, '#e6f6ff');
      d.p(x * 2 + 1, y * 2 + 1, '#7fb4da');
    }
  },
  permafrost: permafrostBase,
  xenosoil(d) {
    const b = C('#5d3f7a');
    d.base(b, 0.12);
    for (let i = 0; i < 8; i++) d.P((d.R() * 16) | 0, (d.R() * 16) | 0, shade(b, 0.7));
    for (let i = 0; i < 6; i++) {
      const x = (d.R() * 30) | 0,
        y = (d.R() * 30) | 0;
      d.p(x, y, '#7dfff0');
      d.p(x + 1, y + 1, '#2ea89c');
    }
  },
  voidstone: voidBase,
  flint(d) {
    dirtBase(d);
    for (let i = 0; i < 4; i++) {
      const cx = 2.5 + d.R() * 11,
        cy = 2.5 + d.R() * 11;
      d.blob(cx, cy, 1.8, (dx, dy, dist) => (dist > 1.3 ? '#d9d6d0' : dx + dy < 0 ? '#5a5e66' : '#3e4148'));
    }
  },
  quartz(d) {
    clayBase(d);
    for (let i = 0; i < 4; i++) crystalPrism(d, 2 + d.R() * 12, 7 + d.R() * 8, 4 + ((d.R() * 3) | 0), C('#f4f1ff'), (d.R() - 0.5) * 0.5);
  },
  amber(d) {
    dirtBase(d);
    for (let i = 0; i < 3; i++) {
      const cx = 3 + d.R() * 10,
        cy = 3 + d.R() * 10,
        r = 1.6 + d.R() * 0.8;
      d.blob(cx, cy, r + 0.6, (dx, dy, dist) => (dist > r ? '#7a3c08' : null));
      d.blob(cx, cy, r, (dx, dy) => (dx + dy < -0.8 ? '#ffd27a' : dx + dy > 0.8 ? '#d9730b' : '#ffa21f'));
      d.P(Math.floor(cx - r * 0.5), Math.floor(cy - r * 0.5), '#fff3d6');
      if (i === 0) d.p(Math.round(cx * 2 + 1), Math.round(cy * 2 + 1), '#3a1d05'); // eingeschlossenes Insekt
    }
  },
  // ------------------------------------------------------------------ Flüssigkeiten
  water(d) {
    const b = C('#2f6fd6');
    d.base(b, 0.06);
    for (let y = 1; y < 16; y += 4)
      for (let x = 0; x < 16; x++) {
        const yy = y + Math.round(Math.sin((x / 16) * Math.PI * 2 + y) * 1.2);
        d.P(x, yy, shade(b, 1.28));
        if (d.R() < 0.4) d.P(x, yy + 1, shade(b, 1.12));
      }
  },
  lava(d) {
    const hot = C('#ff8a1a');
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const v = Math.sin(x * 0.8 + Math.sin(y * 0.6) * 2) + Math.cos(y * 0.7 + Math.sin(x * 0.5) * 1.5);
        d.P(x, y, v > 1.35 ? '#ffd45a' : v > 0.15 ? shade(hot, 1.02) : v > -0.95 ? '#ea620e' : '#b8360a');
      }
    for (let i = 0; i < 4; i++) d.P((d.R() * 16) | 0, (d.R() * 16) | 0, '#fff2a8');
  },
};

// ====================================================================== Inventar-Icons

const iconCache = new Map();

/** Kachel einzeln auf eine Canvas zeichnen */
function tileCanvas(key, drawFn) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  drawFn(c.getContext('2d'), key);
  return c;
}

/**
 * Isometrischer Block (wie im Minecraft-Inventar) als Data-URL.
 * drawTileFn(ctx, ox, oy, pattern) zeichnet die Kachel (aus dem TextureAtlas).
 */
export function isoBlockIcon(key, drawTop, drawSide = drawTop) {
  const ck = 'b:' + key;
  if (iconCache.has(ck)) return iconCache.get(ck);
  const top = tileCanvas(key, drawTop),
    side = tileCanvas(key, drawSide);
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  const face = (img, a, b, cc, dd, e, f, dark) => {
    x.setTransform(a, b, cc, dd, e, f);
    x.drawImage(img, 0, 0);
    if (dark) {
      x.fillStyle = `rgba(0,0,0,${dark})`;
      x.fillRect(0, 0, 32, 32);
    }
  };
  face(side, 22 / 32, 11 / 32, 0, 24 / 32, 2, 12.5, 0.22);
  face(side, 22 / 32, -11 / 32, 0, 24 / 32, 24, 23.5, 0.4);
  face(top, 22 / 32, 11 / 32, -22 / 32, 11 / 32, 24, 1.5, 0);
  x.setTransform(1, 0, 0, 1, 0, 0);
  const url = c.toDataURL();
  iconCache.set(ck, url);
  return url;
}

/**
 * Pixel-Icons für Gegenstände und Werkzeuge (16×16, Zeichen -> Farbe).
 * '.' = transparent
 */
const PIX = {
  ladder: {
    pal: { a: '#6b4423', b: '#a0703c', c: '#c89058' },
    art: ['..ab........ab..', '..ab........ab..', '..accccccccccb..', '..abbbbbbbbbbb..', '..ab........ab..', '..ab........ab..', '..accccccccccb..', '..abbbbbbbbbbb..', '..ab........ab..', '..ab........ab..', '..accccccccccb..', '..abbbbbbbbbbb..', '..ab........ab..', '..ab........ab..', '..ab........ab..', '..ab........ab..'],
  },
  torch: {
    pal: { y: '#fff3a0', o: '#ffb347', r: '#ff6a1a', w: '#8a5a2b', d: '#5e3b1b' },
    art: ['................', '.......yy.......', '......yooy......', '......oyyo......', '......orro......', '.......rr.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......wd.......', '.......dd.......', '................'],
  },
  dynamite: {
    pal: { r: '#e53935', d: '#a32020', l: '#ff8a80', b: '#3b2b20', s: '#ffd36a', g: '#cfcfcf' },
    art: ['............s...', '...........sgs..', '..........g.s...', '.........g......', '....rrrrrr......', '...rlrrrrrd.....', '...rlbbbbrd.....', '...rlrrrrrd.....', '...rlbbbbrd.....', '...rlrrrrrd.....', '...rlrrrrrd.....', '...rlbbbbrd.....', '...rlrrrrrd.....', '...rlrrrrrd.....', '....dddddd......', '................'],
  },
  compass: {
    pal: { o: '#4a4f5a', g: '#c9ced8', w: '#f2f4f8', r: '#e53935', b: '#2b2f38', y: '#ffd23f' },
    art: ['................', '.....oooooo.....', '...oogggggggo...', '..ogwwwwwwwwgo..', '..ogwwwrwwwwgo..', '.ogwwwwrrwwwwgo.', '.ogwwwwrrwwwwgo.', '.ogwwwwwyywwwgo.', '.ogwwwwwyywwwgo.', '.ogwwwwbbwwwwgo.', '.ogwwwwbbwwwwgo.', '..ogwwwwbwwwgo..', '..ogwwwwwwwwgo..', '...oogggggggo...', '.....oooooo.....', '................'],
  },
  scanner: {
    pal: { c: '#2b2f38', g: '#5a6172', s: '#53e0ff', l: '#bff6ff', y: '#ffd23f', r: '#e53935' },
    art: ['.........s......', '........s.s.....', '.......s...s....', '........s.s.....', '...cccccccccc...', '...cggggggggc...', '...cgsssssssgc..', '...cgslsssssgc..', '...cgssslsssgc..', '...cgsssssssgc..', '...cggggggggc...', '...cgyggrgggc...', '...cggggggggc...', '...cccccccccc...', '.....cc..cc.....', '................'],
  },
  bucket: {
    pal: { a: '#5a5f6a', b: '#9aa3ad', c: '#d6dbe3', d: '#3b3f47' },
    art: ['................', '....dddddddd....', '...d........d...', '..d..........d..', '..abbbbbbbbbba..', '..accccccccccа..'.replace('а', 'a'), '..abbbbbbbbbba..', '...abbbbbbbba...', '...abbbbbbbba...', '...abbbbbbbba...', '...abbbbbbbba...', '....abbbbbba....', '....abbbbbba....', '....aaaaaaaa....', '................', '................'],
  },
  chest: {
    pal: { d: '#5e3b1b', w: '#a0703c', l: '#c89058', m: '#e3e7ee', k: '#3a3f47' },
    art: ['................', '................', '..kkkkkkkkkkkk..', '..kllllllllllk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kkkkkmmkkkkk..', '..kwwwwmmwwwwk..', '..kwwwwwwwwwwk..', '..kddddddddddk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kddddddddddk..', '..kkkkkkkkkkkk..', '................', '................'],
  },
  sorter: {
    pal: { k: '#3a3f47', m: '#5a6172', l: '#8b9099', w: '#e3e7ee', y: '#ffc531' },
    art: ['................', '..kkkkkkkkkkkk..', '..kllllllllllk..', '..klmmmmmmmmmk..', '..klmmmwmmmmmk..', '..klmmwwwmmmmk..', '..klmwmwmwmmmk..', '..klmmmwmmmmmk..', '..klmmmwmmmymk..', '..klmmmwyyyyyk..', '..klmmmmmmmymk..', '..klmmmmmmmmmk..', '..kkkkkkkkkkkk..', '...k........k...', '................', '................'],
  },
  belt: {
    pal: { k: '#2b2d33', r: '#8b9099', y: '#ffc531', g: '#4a4e57' },
    art: ['................', '................', '..rkkkkkkkkkkr..', '..rkkkkyykkkkr..', '..rkkkyyyykkkr..', '..rkkyykkyykkr..', '..rkyykkkkyykr..', '..rkkkkyykkkkr..', '..rkkkyyyykkkr..', '..rkkyykkyykkr..', '..rkyykkkkyykr..', '..rkkkkkkkkkkr..', '..gggggggggggg..', '...g..g..g..g...', '................', '................'],
  },
  bucket_water: null,
  bucket_lava: null,
  lamp: {
    pal: { k: '#2b2f38', g: '#5a6172', y: '#fff3a0', o: '#ffd23f', s: '#8a5a2b' },
    art: ['................', '......kkkk......', '.....kyyyyk.....', '....kyooooyk....', '....kyooooyk....', '.....kyyyyk.....', '......kggk......', '......kggk......', '.....sssssss....', '....s.......s...', '...s.........s..', '...s.........s..', '...s.........s..', '....s.......s...', '.....sssssss....', '................'],
  },
  akku: {
    pal: { k: '#22262e', g: '#5a6172', l: '#3dd66b', d: '#1f8a45', w: '#e3e7ee', y: '#ffd23f' },
    art: ['................', '......gggg......', '......gwwg......', '...kkkkkkkkkk...', '...kggggggggk...', '...kglllllllk...', '...kgllyyllgk...', '...kglllyyllk...', '...kgllyylllk...', '...kgllllyylk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kggggggggk...', '...kkkkkkkkkk...', '................'],
  },
  akku_leer: {
    pal: { k: '#22262e', g: '#5a6172', l: '#3dd66b', d: '#3a3f47', w: '#e3e7ee', r: '#e53935' },
    art: ['................', '......gggg......', '......gwwg......', '...kkkkkkkkkk...', '...kggggggggk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kgdddddddk...', '...kgrrrrrrrk...', '...kggggggggk...', '...kkkkkkkkkk...', '................'],
  },
  hook: {
    pal: { g: '#9aa3ad', d: '#5a5f6a', r: '#8a5a2b', l: '#c9a068' },
    art: ['.......g........', '......gdg.......', '.....g.d.g......', '....g..d..g.....', '...g...d...g....', '.......d........', '.......d........', '.......r........', '.......l........', '.......r........', '.......l........', '........r.......', '........l.......', '.........r......', '..........l.....', '................'],
  },
};

/** Barren-Icon in der Farbe des Metalls */
const INGOT_ART = ['................', '................', '................', '................', '....llllllll....', '...lmmmmmmmmd...', '..lmmmmmmmmmmd..', '.lmmmmmmmmmmmmd.', '.lllllllllllllld', '.lmmmmmmmmmmmmdd', '.lmmmmmmmmmmmmdd', '.lmmmmmmmmmmmmd.', '.ddddddddddddd..', '................', '................', '................'];
function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
export function ingotDef(color) {
  return { pal: { l: shadeHex(color, 1.45), m: color, d: shadeHex(color, 0.6) }, art: INGOT_ART };
}

function pixIcon(key, pal, art) {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const x = c.getContext('2d');
  art.forEach((row, y) => {
    for (let i = 0; i < 16; i++) {
      const ch = row[i];
      if (!ch || ch === '.' || !pal[ch]) continue;
      x.fillStyle = pal[ch];
      x.fillRect(i, y, 1, 1);
    }
  });
  return c.toDataURL();
}

/** Icon eines Gegenstands (Leiter, Fackel, Dynamit, Ausrüstung) – oder null */
export function itemIcon(key) {
  if (iconCache.has('i:' + key)) return iconCache.get('i:' + key);
  let def = PIX[key];
  if (key === 'bucket_water' || key === 'bucket_lava') {
    const b = PIX.bucket;
    def = { pal: { ...b.pal, c: key === 'bucket_water' ? '#3f86ff' : '#ff8a1a' }, art: b.art };
  }
  if (!def && /_bar$/.test(key)) def = ingotDef(BAR_COLORS[key] || '#c9ccd2');
  if (!def) return null;
  const url = pixIcon(key, def.pal, def.art);
  iconCache.set('i:' + key, url);
  return url;
}

/** Werkzeug-Icon (Schaufel / Spitzhacke / Maschinenwerkzeug) in der Materialfarbe */
export function toolIcon(kind, color, key = null) {
  // eigenes Design je Werkzeug (ChatGPT-Entwurf), sonst generisches Icon in der Materialfarbe
  const own = key && TOOL_ICON_ART[key];
  const ck = own ? `t:${key}` : `t:${kind}:${color}`;
  if (iconCache.has(ck)) return iconCache.get(ck);
  if (own) {
    const url = pixIcon(ck, own.pal, own.art);
    iconCache.set(ck, url);
    return url;
  }
  const m = hexToRgb(color);
  const pal = { h: shade(m, 1.3), m: shade(m, 1), d: shade(m, 0.66), o: '#1f1a16', w: '#a06a34', x: '#6b4423', k: '#2b2f38', l: '#5a3a24', g: '#5a6172', f: '#8d939c', y: '#ffd23f' };
  const art = {
    shovel: ['.........ooooo..', '........ohhhmmo.', '.......ohhmmmmdo', '.......ohmmmmddo', '.......ohmmmdddo', '........ommddoo.', '.......offooo...', '......owxo......', '.....owxo.......', '....owxo........', '...owxo.........', '..owxo..........', '.owxo...........', 'ollo............', 'l..l............', 'ollo............'],
    pickaxe: ['......oooo......', '....oohhmmoo....', '...ohmmmmmddo...', '..ohmdoooomddo..', '.ohmo..owxomddo.', '.ohdo.owxo..odo.', '.odo.owxo....odo', '.oo.owxo......oo', '...owxo.........', '..owxo..........', '.owxo...........', 'ollo............', 'olo.............', '.o..............', '................', '................'],
    axe: ['....ohhdo.......', '...ohhmmdo......', '..ohhmmmdo.oo...', '..ohhmmmmdowxo..', '...oohhmmdwxo...', '.....oohhdxo....', '.......owxddo...', '......owxodo....', '.....owxo.o.....', '....owxo........', '...owxo.........', '..owxo..........', '.olxo...........', 'ollo............', 'olo.............', '.o..............'],
    power: ['................', '...gggggg.......', '..gkkkkkkgmm....', '..gkyykkkgmmmhh.', '..gkkkkkkgmmmhhd', '..gkkkkkkgmm....', '...gggggg.......', '....gk..........', '....gk..........', '...ggk..........', '...gkk..........', '...gkk..........', '...ggg..........', '................', '................', '................'],
  }[kind];
  const url = art ? pixIcon(ck, pal, art) : null;
  iconCache.set(ck, url);
  return url;
}
