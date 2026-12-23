/**
 * Baut aus den gemalten Blättern in art/icons:
 * - den Icon-Atlas (public/assets/textures/icons.webp + src/ui/iconSheet.json)
 * - die Werkzeuge in der Hand (public/assets/textures/tools.webp + src/player/toolSheet.json)
 * Aufruf: npm run icons
 *
 * Jedes Blatt ist ein Raster aus Motiven auf Magenta. Das Magenta wird entfernt, jedes Motiv auf seine
 * sichtbare Fläche zugeschnitten und mittig in ein Feld (Icons 128×128, Hand 256×256) gesetzt.
 */
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'art/icons');

const SHEETS = {
  'icons-1': {
    cols: 5,
    names: [
      'wood_shovel stone_shovel iron_shovel steel_shovel jackhammer',
      'wood_pickaxe stone_pickaxe iron_pickaxe steel_pickaxe motordrill',
      'wood_axe stone_axe iron_axe steel_axe industrialdrill',
      'laserdrill plasmadrill copper_bar tin_bar iron_bar',
      'bronze_bar silver_bar gold_bar platinum_bar titanium_bar',
    ],
  },
  'icons-2': {
    cols: 5,
    names: [
      'compass torch ladder lamp hook',
      'bucket bucket_water bucket_lava scanner dynamite',
      'akku akku_leer up_speed up_yield up_backpack',
      'up_area up_pneumatic m_excavator m_oredrill m_bigdrill',
      'm_smelter m_generator m_windmill m_pole m_wallbox',
    ],
  },
  'icons-3': {
    cols: 5,
    names: [
      'r_mining1 r_backpack1 r_trade1 r_machines1 r_mining2',
      'r_yield1 r_contracts r_smelt1 r_grid1 r_battery1',
      'r_charge1 r_battery2 r_trade2 r_mining3 r_backpack2',
      'r_machines2 r_rocketry energyCores credits filter',
      'cat_tools cat_gear cat_upgrades cat_machines cat_research',
    ],
  },
  // Seit 0.9: Solaranlage (Variante A) und Batteriespeicher (Variante B) aus dem Entwurfsblatt mit drei Varianten
  'icons-4': {
    cols: 2,
    names: ['m_solar -', '- m_gridbattery', '- -'],
  },
  // Seit 0.10: neue Bohrer (Variante A), Kühlanzüge, Legierungswerk (Variante B), Legierungsbarren, Wärmetauscher
  'icons-5': {
    cols: 7,
    names: [
      'wolframdrill tantaldrill molydrill diamonddrill thermodrill fusiondrill coolsuit',
      'coolsuit2 m_alloyworks carbide_bar nimo_bar chromsteel_bar superalloy_bar r_heat1',
    ],
  },
  // Seit 0.10: Sägewerk, Holztür, Setzling, Treppen
  'icons-6': {
    cols: 3,
    names: ['m_sawmill door sapling', 'stairs_planks stairs_planks_dark stairs_stonebrick'],
  },
  // Raumfahrt (Variante C, weiß-grau mit blauem Leuchten): Rakete, Startrampe, Raffinerie, Landeplatz; Raketenteile
  'icons-7': {
    cols: 4,
    names: ['rocket m_launchpad m_refinery m_landingpad'],
  },
  'icons-8': {
    cols: 4,
    names: ['rocket_fuel rocket_engine rocket_tank rocket_capsule'],
  },
  // Karten-Icons (Variante B, Miniaturen mit heller Kontur)
  'icons-9': {
    cols: 8,
    names: ['map_home map_shop map_sell map_machine map_power map_rocket map_player map_you'],
  },
  // Steinmetz: aus dem 3D-Modell des Spiels fotografiert
  'icons-10': { cols: 1, names: ['m_stonemason'] },
  // Seit 0.11: Versorgungs-Gebäude, Schutzausrüstung, Bauteile, Bauplaner, Angel, Fische, Feldfrüchte (eigene Modelle)
  'icons-11': {
    cols: 5,
    names: ['m_assembler m_terminal m_pump m_tank m_lavaplant', 'm_reactor m_lamppost m_floodlight m_switch m_teleporter'],
  },
  'icons-12': {
    cols: 6,
    names: [
      'cog cable circuit ashmask thermosuit sporefilter',
      'planner rod trout carp tropicalfish magmafish',
      'icefish glowfish goldfish wheat carrot pumpkin',
      'seed_wheat seed_carrot seed_pumpkin feed - -',
    ],
  },
  'tools-hand-2': {
    cols: 6,
    hand: true,
    turn: 'wolframdrill tantaldrill molydrill diamonddrill thermodrill fusiondrill',
    names: ['wolframdrill tantaldrill molydrill diamonddrill thermodrill fusiondrill'],
  },
  'tools-hand': {
    cols: 6,
    hand: true,
    // im Blatt verkehrt herum gemalt (Blatt bzw. Bohrer unten): um 180° drehen, damit der Griff unten liegt
    turn: 'wood_shovel stone_shovel iron_shovel steel_shovel jackhammer motordrill industrialdrill laserdrill plasmadrill',
    names: [
      'wood_shovel stone_shovel iron_shovel steel_shovel wood_pickaxe stone_pickaxe',
      'iron_pickaxe steel_pickaxe wood_axe stone_axe iron_axe steel_axe',
      'jackhammer motordrill industrialdrill laserdrill plasmadrill hook',
    ],
  },
};
/** Icons, die auch in der Hand gebraucht werden */
const HAND_FROM_ICONS = ['torch', 'ladder', 'bucket', 'bucket_water', 'bucket_lava', 'dynamite'];

/** Läuft im Browserfenster */
async function build(sheets, images, handFromIcons) {
  const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const icons = [],
    hand = [];
  for (const [file, { cols, names, hand: isHand, turn = '' }] of Object.entries(sheets)) {
    if (!images[file]) continue;
    const img = new Image();
    img.src = images[file];
    await img.decode();
    const W = img.width,
      H = img.height,
      c = mk(W, H),
      x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const im = x.getImageData(0, 0, W, H),
      d = im.data;
    // Magenta entfernen: Deckkraft aus dem Magenta-Überschuss, Farbsaum am Rand herausrechnen
    for (let i = 0; i < d.length; i += 4) {
      const m = Math.min(d[i], d[i + 2]) - d[i + 1];
      const like = Math.min(d[i], d[i + 2]) / Math.max(1, Math.max(d[i], d[i + 2]));
      if (m <= 40 || like < 0.72) continue;
      const a = Math.max(0, Math.min(1, 1 - (m - 40) / 130));
      const s = m * (1 - a) * 0.98;
      d[i] = Math.max(0, d[i] - m * 0.9);
      d[i + 2] = Math.max(0, d[i + 2] - m * 0.9);
      d[i + 3] = s > 150 ? 0 : a * 255;
      if (d[i + 3] < 20) d[i + 3] = 0;
    }
    x.putImageData(im, 0, 0);
    // zusammenhängende Flächen suchen und dem Feld zuordnen, in dem ihr Schwerpunkt liegt
    const rows = names.length,
      cw = W / cols,
      ch = H / rows;
    const box = Array.from({ length: cols * rows }, () => ({ x0: 1e9, y0: 1e9, x1: -1, y1: -1, parts: [] }));
    const label = new Int32Array(W * H);
    let n = 0;
    const stack = [];
    for (let p = 0; p < W * H; p++) {
      if (label[p] || d[p * 4 + 3] < 40) continue;
      n++;
      let cnt = 0,
        sx = 0,
        sy = 0,
        x0 = 1e9,
        y0 = 1e9,
        x1 = -1,
        y1 = -1;
      stack.push(p);
      label[p] = n;
      while (stack.length) {
        const q = stack.pop(),
          qx = q % W,
          qy = (q / W) | 0;
        cnt++;
        sx += qx;
        sy += qy;
        x0 = Math.min(x0, qx);
        x1 = Math.max(x1, qx);
        y0 = Math.min(y0, qy);
        y1 = Math.max(y1, qy);
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = qx + ax,
            ny = qy + ay,
            r = ny * W + nx;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || label[r] || d[r * 4 + 3] < 40) continue;
          label[r] = n;
          stack.push(r);
        }
      }
      if (cnt < 60) continue; // Krümel
      const b = box[Math.min(rows - 1, Math.floor(sy / cnt / ch)) * cols + Math.min(cols - 1, Math.floor(sx / cnt / cw))];
      b.parts.push(n);
      b.x0 = Math.min(b.x0, x0);
      b.y0 = Math.min(b.y0, y0);
      b.x1 = Math.max(b.x1, x1);
      b.y1 = Math.max(b.y1, y1);
    }
    names.forEach((row, r) =>
      row.split(' ').forEach((name, col) => {
        const b = box[r * cols + col];
        if (name === '-') return;
        if (b.x1 < 0) throw new Error(`${file}: Feld ${r + 1}/${col + 1} (${name}) ist leer`);
        const w = b.x1 - b.x0 + 1,
          h = b.y1 - b.y0 + 1,
          own = new Set(b.parts);
        const cut = mk(w, h),
          cx = cut.getContext('2d'),
          o = cx.createImageData(w, h);
        for (let yy = 0; yy < h; yy++)
          for (let xx = 0; xx < w; xx++) {
            const s = (b.y0 + yy) * W + b.x0 + xx,
              t = (yy * w + xx) * 4;
            // schwache Randpixel (ohne Nummer) mitnehmen, fremde Nachbarmotive nicht
            if (label[s] && !own.has(label[s])) continue;
            for (let k = 0; k < 4; k++) o.data[t + k] = d[s * 4 + k];
          }
        cx.putImageData(o, 0, 0);
        let out = cut;
        if (turn.split(' ').includes(name)) {
          out = mk(w, h);
          const t = out.getContext('2d');
          t.translate(w, h);
          t.rotate(Math.PI);
          t.drawImage(cut, 0, 0);
        }
        if (!isHand) icons.push([name, out]);
        if (isHand || handFromIcons.includes(name)) hand.push([name, out]);
      })
    );
  }
  const pack = (list, px, pad, cols) => {
    const atlas = mk(cols * px, Math.ceil(list.length / cols) * px),
      ax = atlas.getContext('2d'),
      pos = {};
    ax.imageSmoothingQuality = 'high';
    list.forEach(([name, c], i) => {
      const [x, y] = (pos[name] = [(i % cols) * px, Math.floor(i / cols) * px]);
      const f = (px - 2 * pad) / Math.max(c.width, c.height),
        w = c.width * f,
        h = c.height * f;
      ax.drawImage(c, x + (px - w) / 2, y + (px - h) / 2, w, h);
    });
    return { url: atlas.toDataURL('image/webp', 0.9), json: { px, w: atlas.width, h: atlas.height, icons: pos } };
  };
  return { icons: pack(icons, 128, 3, 10), hand: hand.length ? pack(hand, 256, 6, 6) : null };
}

app.whenReady().then(async () => {
  try {
    const images = {};
    for (const f of Object.keys(SHEETS)) {
      const ext = ['jpeg', 'png', 'webp'].find((e) => fs.existsSync(path.join(SRC, `${f}.${e}`)));
      if (ext) images[f] = `data:image/${ext};base64,${fs.readFileSync(path.join(SRC, `${f}.${ext}`)).toString('base64')}`;
      else console.warn(`${f} fehlt`);
    }
    const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
    await win.loadURL('about:blank');
    const res = await win.webContents.executeJavaScript(`(${build})(${JSON.stringify(SHEETS)}, ${JSON.stringify(images)}, ${JSON.stringify(HAND_FROM_ICONS)})`);
    const save = ({ url, json }, webp, table) => {
      const b = Buffer.from(url.split(',')[1], 'base64');
      fs.writeFileSync(path.join(ROOT, 'public/assets/textures', webp), b);
      fs.writeFileSync(path.join(ROOT, table), JSON.stringify(json) + '\n');
      console.log(`${webp}: ${Object.keys(json.icons).length} Bilder, ${(b.length / 1024).toFixed(0)} KB`);
    };
    save(res.icons, 'icons.webp', 'src/ui/iconSheet.json');
    if (res.hand) save(res.hand, 'tools.webp', 'src/player/toolSheet.json');
    app.exit(0);
  } catch (err) {
    console.error(err);
    app.exit(1);
  }
});
