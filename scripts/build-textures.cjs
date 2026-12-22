/**
 * Baut aus den gemalten Texturblättern (6×6 Kacheln) den fertigen Block-Atlas.
 *   npm run textures     liest  art/textures/blatt-1…15.jpeg (6: tiefe Gesteine, 7: tiefe Erze (alt), 8: tiefe Gesteine der anderen Planeten, 9: Bambus, 10–15: Erze als ganzer Block)
 *                        schreibt public/assets/textures/blocks.webp, blocks-low.webp (halbe Größe)
 *                        und src/world/blockTiles.json (Name -> Lage und Größe)
 *
 * Damit gleiche Blöcke nebeneinander nicht alle gleich aussehen, wird aus jeder Vorlage eine
 * größere Fläche neu zusammengesetzt (Image Quilting: passende Stücke mit unsichtbarer Naht).
 * Ein Block zeigt je nach Position in der Welt einen anderen Ausschnitt, und das Muster läuft
 * über Blockgrenzen hinweg weiter. Läuft in Electron, es ist keine Bildbibliothek nötig.
 */
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'art/textures');

/** Arten: Größe in Blöcken, Zahl der Stücke je Block, Überlappung */
const KIND = {
  fine: { w: 4, h: 4, n: 4, ov: 16 }, // kleinteilig: Gras, Erde, Kies
  slab: { w: 4, h: 4, n: 2.5, ov: 24 }, // große Formen: Risse, Wellen
  wall: { w: 4, h: 4, scale: 4, whole: 1 }, // große gemalte Felsfläche, unverändert übernommen
  leaf: { w: 3, h: 3, n: 3, ov: 20 },
  bark: { w: 2, h: 4, n: 2.5, ov: 24 },
  moss: { w: 2, h: 2, n: 2, ov: 26 },
  ore: { w: 4, h: 4 }, // alt: Brocken aus Blatt 1/2, eingebettet in das Gestein aus HOST (nur noch Rückfall)
  orewall: { w: 2, h: 2, scale: 2, whole: 1 }, // ganzer Block ist Erz: feine Adern in farbiger Grundmasse (Blatt 10–15)
  one: { w: 1, h: 1 },
};
const list = (s, sheet, row, kind, o) => s.split(' ').map((n, col) => n !== '-' && [n, { at: [sheet, row, col], kind, ...o }]).filter(Boolean);
const T = (name, sheet, row, col, kind, o = {}) => [name, { at: [sheet, row, col], kind, ...o }];
const top = (n, tint) => T(n + '_top', 2, 4, 0, 'one', { tint });

const RECIPE = Object.fromEntries([
  // Blatt 4 und 5: große Flächen für Gestein und Böden
  T('stone', 4, 0, 0, 'wall', { flat: 1 }), T('limestone', 4, 0, 1, 'wall', { flat: 1 }), T('deepstone', 4, 0, 2, 'wall', { flat: 1, bright: 1.12 }),
  T('granite', 4, 1, 0, 'wall', { flat: 1, contrast: 0.85 }), T('basalt', 4, 1, 1, 'wall', { flat: 1, bright: 1.1 }), T('cobble', 4, 1, 2, 'wall', { flat: 1 }),
  T('ash', 4, 2, 0, 'wall', { flat: 1 }), T('obsidian', 4, 2, 1, 'wall', { flat: 1 }), T('abyssite', 4, 2, 2, 'wall', { flat: 1 }),
  T('snow', 5, 0, 0, 'wall', { flat: 1 }), T('permafrost', 5, 0, 1, 'wall', { flat: 1 }), T('ice', 5, 0, 2, 'wall', { flat: 1 }),
  T('sand', 5, 1, 0, 'wall', { flat: 1 }), T('clay', 5, 1, 1, 'wall', { flat: 1 }), T('scoria', 5, 1, 2, 'wall', { flat: 1 }),
  T('xenostone', 5, 2, 0, 'wall', { flat: 1 }), T('xenocore', 5, 2, 0, 'wall', { flat: 1, bright: 0.72 }), T('voidstone', 5, 2, 1, 'wall', { flat: 1 }), T('magmarock', 5, 2, 2, 'wall', { flat: 1 }),
  // Blatt 6: tiefe Gesteine von Terra (Tuffstein und Salzgestein für Ignis/Glacius in Reserve)
  T('gneiss', 6, 0, 0, 'wall', { flat: 1 }), T('pegmatite', 6, 0, 1, 'wall', { flat: 1 }), T('granulite', 6, 0, 2, 'wall', { flat: 1 }),
  T('blueground', 6, 1, 0, 'wall', { flat: 1 }), T('peridotite', 6, 1, 1, 'wall', { flat: 1 }), T('eclogite', 6, 1, 2, 'wall', { flat: 1 }),
  T('glowrock', 6, 2, 0, 'wall', { flat: 1 }),
  // Tiefe Gesteine von Ignis und Glacius aus der Reserve von Blatt 6, die übrigen von Blatt 8
  T('tuff', 6, 2, 1, 'wall', { flat: 1 }), T('saltrock', 6, 2, 2, 'wall', { flat: 1 }),
  T('magmatite', 8, 0, 0, 'wall', { flat: 1 }), T('embermantle', 8, 0, 1, 'wall', { flat: 1 }), T('plasmarock', 8, 0, 2, 'wall', { flat: 1 }),
  T('blueice', 8, 1, 0, 'wall', { flat: 1 }), T('cryoslate', 8, 1, 1, 'wall', { flat: 1 }), T('hpice', 8, 1, 2, 'wall', { flat: 1 }),
  T('lumenrock', 8, 2, 0, 'wall', { flat: 1 }), T('mycelrock', 8, 2, 1, 'wall', { flat: 1 }), T('resonite', 8, 2, 2, 'wall', { flat: 1 }),
  // Blatt 7: tiefe Erze (Reihe 3 ab Spalte 2 und Reihe 4: Reserve für Ignis, Glacius, Nexaris)
  ...list('wolfram graphite emerald tantalum nickel molybdenum', 7, 0, 'ore'),
  ...list('diamond chromite peridot garnet rutile iridium', 7, 1, 'ore'),
  T('osmium', 7, 2, 0, 'ore'),
  ...list('- fireopal manganese methane potash borax', 7, 2, 'ore'),
  ...list('aquamarine glowcrystal sporecap resocrystal plasmavein meteoriron', 7, 3, 'ore'),
  // Blatt 1: Gestein und Erze
  ...list('copper iron tin silver platinum titanium', 1, 1, 'ore'),
  T('uranium', 1, 2, 1, 'ore'), T('rareearth', 1, 2, 2, 'ore'), T('xenite', 1, 2, 4, 'ore'), T('corecrystal', 1, 2, 5, 'ore'),
  T('amber', 1, 3, 0, 'ore'), T('quartz', 1, 3, 1, 'ore'), T('fossil', 1, 3, 2, 'ore'), T('gravel', 1, 3, 4, 'fine', { contrast: 0.85, flat: 1, spin: 1 }),
  T('sulfur', 1, 4, 2, 'ore'), T('ruby', 1, 4, 4, 'ore'), T('cobalt', 1, 4, 5, 'ore'),
  T('frostcrystal', 1, 5, 3, 'ore'), T('nexium', 1, 5, 5, 'ore'),
  // Blatt 2: Böden, Bäume
  T('dirt', 2, 0, 0, 'fine', { contrast: 0.8, flat: 1 }), ...list('- - coal gold lithium sapphire', 2, 0, 'ore'),
  T('plasmaore', 2, 1, 0, 'ore'), T('flint', 2, 1, 1, 'ore'), T('xenosoil', 2, 1, 2, 'fine', { flat: 1 }), T('bedrock', 2, 1, 3, 'slab'),
  T('grass', 2, 1, 4, 'fine', { flat: 1, neutral: 1, spin: 1, contrast: 0.8 }),
  ...list('log_side birch_side aspen_side acacia_log_side baobab_log_side cherry_log_side', 2, 2, 'bark', { flat: 1 }),
  ...list('dark_oak_log_side dead_log_side mangrove_log_side palm_side redwood_log_side willow_log_side', 2, 3, 'bark', { flat: 1 }),
  T('log_top', 2, 4, 0, 'one'), T('birch_top', 2, 4, 1, 'one'),
  top('acacia_log', '#b8642c'), top('baobab_log', '#a68c6c'), top('cherry_log', '#ab746b'), top('dark_oak_log', '#6e4c2c'), top('dead_log', '#8a8276'),
  top('mangrove_log', '#94443a'), top('palm', '#b39868'), top('redwood_log', '#a2573a'), top('willow_log', '#8f7e55'),
  T('leaf', 2, 4, 2, 'leaf', { flat: 1, neutral: 1, spin: 1 }), T('needle', 2, 4, 3, 'leaf', { flat: 1, neutral: 1 }), T('blossom', 2, 4, 4, 'leaf', { flat: 1, neutral: 1, spin: 1 }),
  T('leaves_palm', 2, 4, 5, 'leaf', { flat: 1 }), T('cactus_side', 2, 5, 0, 'one', { seam: 1 }), T('cactus_top', 2, 5, 1, 'one'), T('leaves_apple', 2, 5, 2, 'leaf', { flat: 1 }),
  T('leaves_willow', 2, 5, 3, 'leaf', { flat: 1 }), T('pine_snow_side', 2, 5, 4, 'leaf'), T('leaves_maple', 2, 5, 5, 'leaf', { flat: 1, spin: 1 }),
  // Blatt 9: Bambuswald (Reihe 1 = gewählte Variante A, Reihen 2/3 = Varianten B/C)
  T('bamboo_side', 9, 0, 0, 'one', { seam: 1 }), T('bamboo_top', 9, 0, 1, 'one'), T('leaves_bamboo', 9, 0, 2, 'leaf', { flat: 1 }),
  // Blatt 3: Bauen und Technik
  T('planks', 3, 0, 0, 'one'), T('planks_dark', 3, 0, 1, 'one'), T('mossy', 3, 0, 2, 'moss', { flat: 1 }), T('stonebrick', 3, 0, 3, 'one', { seam: 1 }), T('roof_red', 3, 0, 4, 'one', { seam: 1 }), T('roof_blue', 3, 0, 5, 'one', { seam: 1 }),
  ...list('glass metal metal_dark container_orange container_teal container_blue', 3, 1, 'one'),
  ...list('goldblock crate wool_red wool_white lamp screen', 3, 2, 'one'),
  ...list('hay_side hay_top barrel_side barrel_top belt belt_side', 3, 3, 'one'),
  // Blatt 3, Reihe 6: Reserve für neue Biome (Marmor und Schiefer bleiben für tiefe Schichten)
  T('scree', 3, 5, 0, 'fine', { flat: 1, spin: 1 }), T('marble', 3, 5, 2, 'slab', { flat: 1 }), T('sandstone', 3, 5, 1, 'slab', { flat: 1 }), T('mycel', 3, 5, 5, 'fine', { flat: 1, spin: 1 }),
  ...list('sorter treasure chest duck', 3, 4, 'one'), T('water', 3, 4, 4, 'slab', { flat: 1 }), T('lava', 3, 4, 5, 'slab', { flat: 1 }),
]);

/** Erze als ganzer Block (seit 0.10): Blatt 10–15, je 3×3, feine Adern. Fehlt ein Blatt, bleibt das alte Verfahren */
const ORE_SHEETS = [
  'coal copper iron / tin silver gold / platinum titanium uranium',
  'rareearth xenite corecrystal / flint quartz fossil / amber sulfur ruby',
  'cobalt frostcrystal lithium / sapphire nexium plasmaore / wolfram graphite emerald',
  'tantalum nickel molybdenum / diamond chromite peridot / garnet rutile iridium',
  'osmium fireopal manganese / methane potash borax / aquamarine glowcrystal sporecap',
  'resocrystal meteoriron plasmavein / tuff saltrock - / gold copper -', // Reihe 3: kräftigere Fassungen von Gold und Kupfer (ersetzen die von Blatt 10)
];
ORE_SHEETS.forEach((rows, i) => {
  const sheet = 10 + i;
  if (!fs.existsSync(path.join(SRC, `blatt-${sheet}.jpeg`))) return;
  rows.split(' / ').forEach((row, r) =>
    row.split(' ').forEach((name, c) => {
      if (name === '-') return;
      const rock = RECIPE[name]?.kind === 'wall'; // Gesteine mit feinen Adern (Tuffstein, Salzgestein)
      RECIPE[name] = { at: [sheet, r, c], kind: rock ? 'wall' : 'orewall', flat: 1 };
    })
  );
});

/**
 * Truhen: Das Blatt zeigt nur die Vorderseite mit Schloss. Seiten, Rückseite und Deckel entstehen aus denselben Teilen.
 * Rechtecke [x0, y0, x1, y1] bei 800×800: lid = saubere Bretter, above/below = Holz über/unter dem Eisenband,
 * band = vom Schloss verdecktes Band, strap = senkrechter Beschlag, plate = Platte mit Niete (Scharnier)
 */
const CHESTS = {
  chest: { lid: [214, 62, 600, 250], above: [172, 248, 640, 304], below: [170, 428, 640, 688], band: [300, 300, 516, 430], strap: [38, 440, 158, 650], plate: [20, 655, 186, 800] },
  treasure: { lid: [160, 78, 648, 246], above: [136, 244, 674, 279], below: [146, 388, 672, 644], band: [290, 274, 526, 388], strap: [38, 395, 142, 560], plate: [14, 160, 130, 282] },
};

/** Gestein, in dem das Erz steckt (gleiche Schicht wie im Spiel) */
const HOST = {};
for (const [host, ores] of Object.entries({
  stone: 'coal copper', deepstone: 'iron tin', granite: 'silver gold', basalt: 'platinum titanium cobalt sapphire', abyssite: 'uranium rareearth plasmaore', xenostone: 'xenite corecrystal',
  gneiss: 'wolfram graphite', pegmatite: 'emerald tantalum', granulite: 'nickel molybdenum', blueground: 'diamond', peridotite: 'chromite peridot', eclogite: 'garnet rutile', glowrock: 'iridium osmium',
  tuff: 'fireopal', magmatite: 'manganese', blueice: 'methane', saltrock: 'potash borax', cryoslate: 'aquamarine', lumenrock: 'glowcrystal', mycelrock: 'sporecap', resonite: 'resocrystal meteoriron', plasmarock: 'plasmavein',
  dirt: 'flint amber', clay: 'quartz', limestone: 'fossil', scoria: 'sulfur', magmarock: 'ruby', permafrost: 'frostcrystal lithium', voidstone: 'nexium',
}))
  for (const o of ores.split(' ')) HOST[o] = host;

/** Läuft im Browserfenster */
async function build(sheets, recipe, KIND, grassColors, HOST, CHESTS) {
  const PX = 128,
    PAD = 16,
    W = 4096;
  const load = (src) => new Promise((ok, bad) => Object.assign(new Image(), { onload() { ok(this); }, onerror: bad, src }));
  const imgs = {};
  for (const [k, v] of Object.entries(sheets)) imgs[k] = await load(v);
  const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
  let seed = 7;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /** Vorlage aus dem Blatt holen (mit Abstand zur dunklen Fuge) */
  const sample = ([sheet, row, col], w = PX, h = PX) => {
    const img = imgs[sheet],
      big = (sheet >= 4 && sheet <= 6) || sheet >= 8, // Blatt 4–6, 8 und 9: 3×3 große Flächen, sonst 6×6 Kacheln
      cs = img.width / (big ? 3 : 6),
      m = big ? 13 : cs * 0.03;
    const x = mk(w, h).getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, col * cs + m, row * cs + m, cs - 2 * m, cs - 2 * m, 0, 0, w, h);
    return Float32Array.from(x.getImageData(0, 0, w, h).data);
  };
  const means = (d) => {
    const m = [0, 0, 0];
    let a = 0;
    for (let i = 0; i < d.length; i += 4) {
      const f = d[i + 3] / 255;
      for (let k = 0; k < 3; k++) m[k] += d[i + k] * f;
      a += f;
    }
    return m.map((v) => v / a);
  };

  /** Große helle und dunkle Flecken ausgleichen, sonst fällt jede Wiederholung auf */
  const flatten = (d, w, h, amount) => {
    const G = 4,
      sum = new Float32Array(G * G),
      cx = w / G,
      cy = h / G;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        sum[Math.floor(y / cy) * G + Math.floor(x / cx)] += lum(d[i], d[i + 1], d[i + 2]) / (cx * cy);
      }
    const avg = sum.reduce((a, b) => a + b) / (G * G);
    const at = (x, y) => sum[Math.max(0, Math.min(G - 1, y)) * G + Math.max(0, Math.min(G - 1, x))];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const gx = (x + 0.5) / cx - 0.5,
          gy = (y + 0.5) / cy - 0.5,
          x0 = Math.floor(gx),
          y0 = Math.floor(gy),
          fx = gx - x0,
          fy = gy - y0;
        const l = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
        const f = 1 + (Math.max(0.6, Math.min(1.7, avg / l)) - 1) * amount;
        for (let k = 0; k < 3; k++) d[(y * w + x) * 4 + k] *= f;
      }
  };
  /** Farbe ersetzen (30 % des ursprünglichen Farbspiels bleiben) */
  const recolor = (d, t) => {
    const m = means(d),
      ml = lum(...m);
    for (let i = 0; i < d.length; i += 4) {
      const l = lum(d[i], d[i + 1], d[i + 2]) / ml;
      for (let k = 0; k < 3; k++) d[i + k] = t[k] * (l * 0.7 + (d[i + k] / m[k]) * 0.3);
    }
  };

  /**
   * Fläche aus Stücken der Vorlage zusammensetzen, rundum kachelbar.
   * Jedes Stück wird so gewählt, dass es zu den schon gelegten passt; die Naht läuft
   * entlang der kleinsten Farbunterschiede.
   */
  const quilt = (src, sw, sh, W, H, nx, ny, ov, spin) => {
    const pw = Math.ceil(W / nx) + ov,
      ph = ny === 1 ? H : Math.ceil(H / ny) + ov;
    const out = new Float32Array(W * H * 4),
      filled = new Uint8Array(W * H);
    const uses = new Float32Array(64);
    // Vorlage, bei spin auch gespiegelt und gedreht
    const vars = [src];
    const map = (fn) => {
      const o = new Float32Array(src.length);
      for (let y = 0; y < sh; y++)
        for (let x = 0; x < sw; x++) {
          const [a, b] = fn(x, y);
          for (let k = 0; k < 4; k++) o[(y * sw + x) * 4 + k] = src[(b * sw + a) * 4 + k];
        }
      vars.push(o);
    };
    // Nur richtungslose Muster drehen: gespiegelte Schrägen ergäben sonst Zickzack
    if (spin) {
      map((x, y) => [sw - 1 - x, y]);
      map((x, y) => [y, x]);
      map((x, y) => [sw - 1 - y, x]);
    }
    /** Weg der kleinsten Kosten durch einen Streifen: len Schritte, wid breit */
    const cut = (cost, len, wid) => {
      const acc = new Float32Array(len * wid),
        path = new Int16Array(len);
      for (let i = 0; i < len; i++)
        for (let j = 0; j < wid; j++) {
          let b = 0;
          if (i) {
            b = acc[(i - 1) * wid + j];
            if (j) b = Math.min(b, acc[(i - 1) * wid + j - 1]);
            if (j < wid - 1) b = Math.min(b, acc[(i - 1) * wid + j + 1]);
          }
          acc[i * wid + j] = b + cost(i, j);
        }
      let j = 0;
      for (let q = 1; q < wid; q++) if (acc[(len - 1) * wid + q] < acc[(len - 1) * wid + j]) j = q;
      for (let i = len - 1; i >= 0; i--) {
        path[i] = j;
        if (!i) break;
        let bj = j;
        for (const q of [j - 1, j + 1]) if (q >= 0 && q < wid && acc[(i - 1) * wid + q] < acc[(i - 1) * wid + bj]) bj = q;
        j = bj;
      }
      return path;
    };
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const ox = Math.round((i * W) / nx),
          oy = ny === 1 ? 0 : Math.round((j * H) / ny);
        const idx = (x, y) => ((oy + y) % H) * W + ((ox + x) % W);
        // Vergleichspunkte: schon gefüllte Pixel unter dem Stück
        const pts = [];
        for (let y = 0; y < ph; y += 2) for (let x = 0; x < pw; x += 2) if (filled[idx(x, y)]) pts.push(x, y, idx(x, y) * 4);
        let best = Infinity,
          bv = 0,
          bx = 0,
          by = 0;
        for (let t = 0; t < 700; t++) {
          const v = Math.floor(rand() * vars.length),
            x0 = Math.floor(rand() * (sw - pw + 1)),
            y0 = Math.floor(rand() * (sh - ph + 1));
          const zone = Math.floor(((y0 + ph / 2) / sh) * 4) * 4 + Math.floor(((x0 + pw / 2) / sw) * 4) + (v % 4) * 16;
          const pen = 1 + uses[zone] * 0.5;
          let e = pts.length ? 40 * pts.length : rand();
          const d = vars[v];
          for (let q = 0; q < pts.length && e * pen < best; q += 3) {
            const s = ((y0 + pts[q + 1]) * sw + x0 + pts[q]) * 4,
              o = pts[q + 2];
            for (let k = 0; k < 4; k++) {
              const df = d[s + k] - out[o + k];
              e += df * df;
            }
          }
          e *= pen;
          if (e < best) [best, bv, bx, by] = [e, v, x0, y0];
        }
        uses[Math.floor(((by + ph / 2) / sh) * 4) * 4 + Math.floor(((bx + pw / 2) / sw) * 4) + (bv % 4) * 16]++;
        const S = vars[bv];
        const diff = (x, y) => {
          const o = idx(x, y);
          if (!filled[o]) return 0;
          let e = 0;
          for (let k = 0; k < 4; k++) e += (S[((by + y) * sw + bx + x) * 4 + k] - out[o * 4 + k]) ** 2;
          return e;
        };
        const L = i > 0 && cut((y, x) => diff(x, y), ph, ov);
        const Rr = i === nx - 1 && cut((y, x) => diff(pw - 1 - x, y), ph, ov);
        const Tt = ny > 1 && j > 0 && cut((x, y) => diff(x, y), pw, ov);
        const B = ny > 1 && j === ny - 1 && cut((x, y) => diff(x, ph - 1 - y), pw, ov);
        const soft = (d) => Math.max(0, Math.min(1, 0.5 + d / 4));
        for (let y = 0; y < ph; y++)
          for (let x = 0; x < pw; x++) {
            const o = idx(x, y);
            let a = 1;
            if (filled[o]) {
              if (L) a = Math.min(a, soft(x - L[y]));
              if (Rr) a = Math.min(a, soft(pw - 1 - x - Rr[y]));
              if (Tt) a = Math.min(a, soft(y - Tt[x]));
              if (B) a = Math.min(a, soft(ph - 1 - y - B[x]));
            }
            for (let k = 0; k < 4; k++) out[o * 4 + k] = out[o * 4 + k] * (1 - a) + S[((by + y) * sw + bx + x) * 4 + k] * a;
          }
        for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) filled[idx(x, y)] = 1;
      }
    return out;
  };

  /** Vorlage mit verblendeten Rändern, N Pixel groß (Ziegel sowie die großen Felsflächen) */
  const seamless = (at, N) => {
    const OV = Math.round(N * 0.11),
      w = N + OV;
    const d = sample(at, w, w),
      out = new Float32Array(N * N * 4);
    const f = (p) => {
      const t = p < OV ? (p + 0.5) / OV : 1;
      return t * t * (3 - 2 * t);
    };
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++)
        for (let k = 0; k < 4; k++) {
          const g = (a, b) => d[(b * w + a) * 4 + k];
          const fx = f(x),
            fy = f(y);
          const r0 = fx === 1 ? g(x, y) : g(x, y) * fx + g(x + N, y) * (1 - fx);
          const r1 = fy === 1 ? 0 : fx === 1 ? g(x, y + N) : g(x, y + N) * fx + g(x + N, y + N) * (1 - fx);
          out[(y * N + x) * 4 + k] = r0 * fy + r1 * (1 - fy);
        }
    return out;
  };

  const tiles = []; // { name, w, h (Blöcke), data }
  const byName = {};
  const add = (name, w, h, data) => tiles.push((byName[name] = { name, w, h, data }));
  const ores = [];
  for (const [name, r] of Object.entries(recipe)) {
    const K = KIND[r.kind];
    const sc = PX * (K.scale || 1);
    let d = r.seam || K.whole ? seamless(r.at, sc) : sample(r.at, sc, sc);
    if (r.flat) flatten(d, sc, sc, 0.8);
    if (r.tint || r.neutral) recolor(d, r.tint ? hex(r.tint) : [205, 205, 205]);
    if (r.contrast || r.bright) {
      const m = means(d);
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = (m[k] + (d[i + k] - m[k]) * (r.contrast ?? 1)) * (r.bright ?? 1);
    }
    if (r.kind === 'ore') {
      add('icon:' + name, 1, 1, d);
      ores.push(name);
      continue;
    }
    if (K.n) d = quilt(d, sc, sc, K.w * PX, K.h * PX, Math.round(K.n * K.w), Math.round(K.n * K.h), K.ov, r.spin);
    add(name, K.w, K.h, d);
  }

  // Ziegel aus anderem Gestein (Steinmetz): Fugen und Kanten der Steinziegel auf der Fläche des Gesteins
  for (const [name, rock, bright] of [['limebrick', 'limestone', 1.04], ['granitebrick', 'granite', 1]]) {
    const brick = byName.stonebrick.data,
      src = byName[rock].data,
      d = src.slice(),
      W4 = 4 * PX,
      bl = lum(...means(brick)),
      m = means(src);
    for (let y = 0; y < W4; y++)
      for (let x = 0; x < W4; x++) {
        const o = (y * W4 + x) * 4,
          b = ((y % PX) * PX + (x % PX)) * 4;
        const f = (lum(brick[b], brick[b + 1], brick[b + 2]) / bl) * bright;
        // Zeichnung des Gesteins abgeschwächt, damit die Ziegel klar lesbar bleiben
        for (let k = 0; k < 3; k++) d[o + k] = (m[k] + (src[o + k] - m[k]) * 0.6) * f;
      }
    add(name, 4, 4, d);
  }
  // Glas als Block: Rahmen deckend, Scheibe halbdurchsichtig, helle Spiegelstreifen etwas kräftiger
  {
    const src = byName.glass.data,
      d = src.slice(),
      F = Math.round(PX * 0.085);
    let mean = 0;
    for (let i = 0; i < d.length; i += 4) mean += src[i] + src[i + 1] + src[i + 2];
    mean /= (d.length / 4) * 3;
    for (let y = 0; y < PX; y++)
      for (let x = 0; x < PX; x++) {
        const o = (y * PX + x) * 4,
          e = Math.min(x, y, PX - 1 - x, PX - 1 - y);
        if (e < F) continue;
        const lum = (src[o] + src[o + 1] + src[o + 2]) / 3;
        d[o + 3] = Math.max(60, Math.min(190, 75 + (lum - mean) * 1.6));
      }
    add('glass_clear', 1, 1, d);
  }
  // Farbglas: jede Seite durchgehend in einer Farbe (ohne Lichtstreifen), nur ein schmaler dunklerer Rand
  for (const [name, rgb, alpha] of [
    ['glass_red', [216, 67, 58], 150],
    ['glass_yellow', [242, 197, 58], 150],
    ['glass_green', [79, 174, 74], 150],
    ['glass_cyan', [58, 194, 192], 150],
    ['glass_blue', [58, 110, 224], 150],
    ['glass_purple', [154, 79, 208], 150],
    ['glass_white', [238, 242, 245], 205],
    ['glass_smoke', [62, 66, 74], 185],
  ]) {
    const d = new Float32Array(PX * PX * 4),
      F = Math.max(2, Math.round(PX * 0.03));
    for (let y = 0; y < PX; y++)
      for (let x = 0; x < PX; x++) {
        const o = (y * PX + x) * 4,
          edge = Math.min(x, y, PX - 1 - x, PX - 1 - y) < F;
        for (let k = 0; k < 3; k++) d[o + k] = rgb[k] * (edge ? 0.7 : 1);
        d[o + 3] = edge ? Math.min(255, alpha + 60) : alpha;
      }
    add(name, 1, 1, d);
  }

  // Holztür: Bild 128×256, obere und untere Hälfte als eigene Kacheln
  if (imgs.door) {
    for (const [name, sy] of [['door_top', 0], ['door_bottom', PX]]) {
      const x = mk(PX, PX).getContext('2d', { willReadFrequently: true });
      x.drawImage(imgs.door, 0, sy * (imgs.door.height / (2 * PX)), imgs.door.width, imgs.door.height / 2, 0, 0, PX, PX);
      add(name, 1, 1, Float32Array.from(x.getImageData(0, 0, PX, PX).data));
    }
  }

  // Erze: je Block ein Brocken, der weich in das umgebende Gestein übergeht.
  // Das Gestein liegt genau wie beim normalen Block, dadurch läuft es um das Erz herum weiter.
  const UPRIGHT = new Set(['corecrystal', 'quartz', 'fossil', 'uranium', 'amber', 'emerald', 'diamond', 'rutile']);
  const ss = (a, b, v) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (const name of ores) {
    const src = byName['icon:' + name].data,
      d = byName[HOST[name]].data.slice();
    // Grundfarbe der Vorlage (Median): was stark abweicht, ist Erz
    const med = [0, 1, 2].map((k) => src.filter((_, i) => i % 4 === k).sort()[(PX * PX) >> 1]);
    const Q = PX * 2,
      big = sample(recipe[name].at, Q, Q); // feiner abgetastet, weil gedreht wird
    const up = UPRIGHT.has(name);
    for (let cell = 0; cell < 16; cell++) {
      // zufällig gedreht, versetzt und unterschiedlich groß, damit kein Raster entsteht
      const rot = up ? (rand() - 0.5) * 0.7 : rand() * 6.283,
        size = 0.72 + rand() * 0.36,
        mir = rand() < 0.5 ? -1 : 1,
        dx = (rand() - 0.5) * 0.3,
        dy = (rand() - 0.5) * 0.3,
        p1 = rand() * 6.28,
        p2 = rand() * 6.28;
      const c = Math.cos(rot) / size,
        n = Math.sin(rot) / size;
      for (let y = 0; y < PX; y++)
        for (let x = 0; x < PX; x++) {
          const fx = (x + 0.5) / PX - 0.5,
            fy = (y + 0.5) / PX - 0.5;
          const qx = (fx - dx) * c + (fy - dy) * n,
            qy = (fy - dy) * c - (fx - dx) * n;
          if (Math.abs(qx) >= 0.495 || Math.abs(qy) >= 0.495) continue;
          const u = (qx * mir + 0.5) * Q - 0.5,
            v = (qy + 0.5) * Q - 0.5,
            u0 = Math.max(0, Math.min(Q - 2, Math.floor(u))),
            v0 = Math.max(0, Math.min(Q - 2, Math.floor(v))),
            tu = u - u0,
            tv = v - v0;
          const px = [0, 1, 2].map((k) => {
            const g = (i, j) => big[((v0 + j) * Q + u0 + i) * 4 + k];
            return (g(0, 0) * (1 - tu) + g(1, 0) * tu) * (1 - tv) + (g(0, 1) * (1 - tu) + g(1, 1) * tu) * tv;
          });
          const gem = Math.min(1, Math.hypot(px[0] - med[0], px[1] - med[1], px[2] - med[2]) / 90);
          // m: Abstand vom Rand des Brockens (rund, unruhig), e: Abstand vom Blockrand
          const ang = Math.atan2(qy, qx);
          const m = 1 - 2 * (Math.abs(qx) ** 2.6 + Math.abs(qy) ** 2.6) ** (1 / 2.6) + 0.08 * Math.sin(ang * 2 + p1) + 0.05 * Math.sin(ang * 5 + p2);
          const e = Math.min(0.5 - Math.abs(fx), 0.5 - Math.abs(fy));
          const f = ss(0.12, 0.42, m + gem * 0.24) * ss(0, 0.05, e);
          const o = (((cell >> 2) * PX + y) * 4 * PX + (cell & 3) * PX + x) * 4;
          for (let k = 0; k < 3; k++) d[o + k] = d[o + k] * (1 - f) + px[k] * f;
        }
    }
    add(name, 4, 4, d);
  }

  // Truhen: Seite (ohne Schloss), Rückseite (Scharniere) und Deckel
  for (const [name, R] of Object.entries(CHESTS)) {
    const N = 800;
    const front = mk(N, N);
    front.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(sample(recipe[name].at, N, N)), N, N), 0, 0);
    /** Rechteck r aus src nach (x, y, w, h), fx/fy = gespiegelt */
    const put = (ctx, src, r, x, y, w = r[2] - r[0], h = r[3] - r[1], fx = false, fy = false) => {
      ctx.save();
      ctx.imageSmoothingQuality = 'high';
      ctx.translate(x + (fx ? w : 0), y + (fy ? h : 0));
      ctx.scale(fx ? -1 : 1, fy ? -1 : 1);
      ctx.drawImage(src, r[0], r[1], r[2] - r[0], r[3] - r[1], 0, 0, w, h);
      ctx.restore();
    };
    /** Schatten um ein Teil, das gleich darüber gezeichnet wird */
    const shadow = (ctx, x, y, w, h) => {
      ctx.save();
      ctx.shadowColor = 'rgba(18,8,4,0.9)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 6;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    };
    const save = (part, c) => {
      const o = mk(PX, PX).getContext('2d', { willReadFrequently: true });
      o.imageSmoothingQuality = 'high';
      o.drawImage(c, 0, 0, PX, PX);
      add(`${name}_${part}`, 1, 1, Float32Array.from(o.getImageData(0, 0, PX, PX).data));
    };

    const side = mk(N, N),
      s = side.getContext('2d');
    s.drawImage(front, 0, 0);
    const [ax, ay, ax1, ay1] = R.above;
    put(s, front, [ax, 2 * ay - ay1, ax1, ay], ax, ay, ax1 - ax, ay1 - ay, false, true);
    const [bx, by, bx1, by1] = R.below;
    put(s, front, R.lid, bx, by, bx1 - bx, by1 - by, true);
    // unter dem Band und neben den Beschlägen liegt das Holz im Schatten
    s.fillStyle = 'rgba(18,8,4,0.2)';
    s.fillRect(bx, by, bx1 - bx, by1 - by);
    for (const [gx, gy, len] of [[0, 1, 90], [1, 0, 34], [-1, 0, 34], [0, -1, 24]]) {
      const x0 = gx < 0 ? bx1 : bx,
        y0 = gy < 0 ? by1 : by;
      const g = s.createLinearGradient(x0, y0, x0 + gx * len, y0 + gy * len);
      g.addColorStop(0, 'rgba(18,8,4,0.75)');
      g.addColorStop(1, 'rgba(18,8,4,0)');
      s.fillStyle = g;
      s.fillRect(bx, by, bx1 - bx, by1 - by);
    }
    const [cx, cy, cx1, cy1] = R.band,
      mid = (cx + cx1) / 2;
    put(s, front, [2 * cx - mid, cy, cx, cy1], cx, cy, mid - cx, cy1 - cy, true);
    put(s, front, [cx1, cy, 2 * cx1 - mid, cy1], mid, cy, cx1 - mid, cy1 - cy, true);
    save('side', side);

    const w = 112,
      h = (w * (R.plate[3] - R.plate[1])) / (R.plate[2] - R.plate[0]);
    for (const x of [225, 463]) {
      shadow(s, x, cy - h / 2 + 6, w, h);
      put(s, front, R.plate, x, cy - h / 2 + 6, w, h);
    }
    save('back', side);

    const lid = mk(N, N),
      l = lid.getContext('2d');
    put(l, front, R.lid, 0, 0, N, N / 2);
    put(l, front, R.lid, 0, N / 2, N, N / 2, true);
    for (const x of [30, 640]) {
      shadow(l, x, -20, 130, N + 40);
      for (let i = 0; i < 4; i++) put(l, front, R.strap, x, i * 200, 130, 200, x > 400, i % 2 > 0);
    }
    save('top', lid);
  }

  // Grasseite je Biom: durchgehende Erde mit überhängendem Gras in der Biomfarbe
  const FH = 60;
  const fr = sample([2, 1, 5]).slice(0, PX * FH * 4);
  for (let y = 0; y < FH; y++)
    for (let x = 0; x < PX; x++) {
      const i = (y * PX + x) * 4;
      const g = (fr[i + 1] - Math.max(fr[i], fr[i + 2] * 1.35) * 1.04) / 18;
      fr[i + 3] = 255 * Math.max(0, Math.min(1, y < 10 ? 1 : g));
    }
  recolor(fr, [205, 205, 205]);
  const fringe = quilt(fr, PX, FH, 4 * PX, FH, 10, 1, 24, false);
  for (const [key, color] of Object.entries(grassColors)) {
    const c = hex(color).map((v) => v / 205);
    const d = byName.dirt.data.slice(0, 4 * PX * PX * 4);
    for (let i = 0; i < fringe.length; i += 4) {
      const a = fringe[i + 3] / 255;
      for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * (1 - a) + fringe[i + k] * c[k] * 1.12 * a;
    }
    // weicher Schatten unter den Halmen
    for (let x = 0; x < 4 * PX; x++)
      for (let y = 4; y < FH + 10; y++) {
        const i = (y * 4 * PX + x) * 4;
        const a = y < FH ? fringe[i + 3] / 255 : 0;
        const up = fringe[(Math.min(FH - 1, y - 4) * 4 * PX + x) * 4 + 3] / 255;
        const s = (y < FH + 4 ? up : 0) * (1 - a) * 0.4;
        for (let k = 0; k < 3; k++) d[i + k] *= 1 - s;
      }
    add('side:' + key, 4, 1, d);
  }

  // In Reihen gleicher Höhe packen; um jede Kachel liegt ihre eigene Fortsetzung als Rand
  tiles.sort((a, b) => b.h - a.h || b.w - a.w);
  let x = 0,
    y = 0,
    rowH = 0;
  for (const t of tiles) {
    const cw = t.w * PX + 2 * PAD,
      ch = t.h * PX + 2 * PAD;
    if (x + cw > W) [x, y, rowH] = [0, y + rowH, 0];
    [t.x, t.y] = [x + PAD, y + PAD];
    x += cw;
    rowH = Math.max(rowH, ch);
  }
  const H = Math.ceil((y + rowH) / 256) * 256;
  const out = mk(W, H),
    ctx = out.getContext('2d');
  for (const t of tiles) {
    const w = t.w * PX,
      h = t.h * PX,
      c = mk(w, h);
    c.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(t.data), w, h), 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(t.x - PAD, t.y - PAD, w + 2 * PAD, h + 2 * PAD);
    ctx.clip();
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) ctx.drawImage(c, t.x + i * w, t.y + j * h);
    ctx.restore();
  }
  const low = mk(W / 2, H / 2),
    lx = low.getContext('2d');
  lx.imageSmoothingQuality = 'high';
  lx.drawImage(out, 0, 0, W / 2, H / 2);
  return {
    full: out.toDataURL('image/webp', 0.86),
    low: low.toDataURL('image/webp', 0.86),
    json: { width: W, height: H, px: PX, pad: PAD, tiles: Object.fromEntries(tiles.map((t) => [t.name, [t.x, t.y, t.w, t.h]])) },
  };
}

app.whenReady().then(async () => {
  try {
    const { BIOME_GRASS, BLOCK_BY_KEY } = await import(path.join(ROOT, 'src/world/BlockRegistry.js'));
    const grass = { grass: BLOCK_BY_KEY.grass.color };
    for (const [, biome, color] of BIOME_GRASS) grass['grass_' + biome] = color;
    const sheets = {};
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].filter((n) => fs.existsSync(path.join(SRC, `blatt-${n}.jpeg`)))) sheets[n] = `data:image/jpeg;base64,${fs.readFileSync(path.join(SRC, `blatt-${n}.jpeg`)).toString('base64')}`;
    if (fs.existsSync(path.join(SRC, 'door.png'))) sheets.door = `data:image/png;base64,${fs.readFileSync(path.join(SRC, 'door.png')).toString('base64')}`;
    const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
    await win.loadURL('about:blank');
    const t0 = Date.now();
    const res = await win.webContents.executeJavaScript(`(${build})(${JSON.stringify(sheets)}, ${JSON.stringify(RECIPE)}, ${JSON.stringify(KIND)}, ${JSON.stringify(grass)}, ${JSON.stringify(HOST)}, ${JSON.stringify(CHESTS)})`);
    for (const [k, f] of [['full', 'blocks.webp'], ['low', 'blocks-low.webp']]) {
      const b = Buffer.from(res[k].split(',')[1], 'base64');
      fs.writeFileSync(path.join(ROOT, 'public/assets/textures', f), b);
      console.log(f, (b.length / 1048576).toFixed(1) + ' MB');
    }
    fs.writeFileSync(path.join(ROOT, 'src/world/blockTiles.json'), JSON.stringify(res.json) + '\n');
    console.log(`${Object.keys(res.json.tiles).length} Kacheln, ${res.json.width}×${res.json.height}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    app.exit(0);
  } catch (err) {
    console.error(err);
    app.exit(1);
  }
});
