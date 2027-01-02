/**
 * Karte [M]: gemaltes Relief der Umgebung (MapRelief.js) – wahlweise die Oberfläche oder die Schicht,
 * in der man gerade steht (Tunnel & Höhlen). Ziehen verschiebt, Mausrad zoomt, Klick setzt einen Wegpunkt.
 * Wegpunkte gehören der ganzen Welt (alle Mitspieler sehen sie) und erscheinen im Kompass.
 */
import { regionMood } from '../adventure/Regions.js';
import { STATION_KEYS } from '../world/BaseZone.js';
import { SOLID } from '../world/BlockRegistry.js';
import { MACHINES } from '../machines/MachineRegistry.js';
import { cableEdges, powerNetworks, machinePower } from '../machines/Power.js';
import { GameConfig } from '../core/GameConfig.js';
import { blockIconUrl } from '../world/TextureAtlas.js';
import { drawIcon, iconImg } from './Icons.js';
import { MapRelief } from './MapRelief.js';
import { language } from '../core/i18n.js';
import { escapeHtml, fmt } from '../core/util.js';

export const WP_COLORS = ['#ffd23f', '#4fc3f7', '#f06292', '#9ccc65', '#ff7043', '#ba68c8'];
/** Bildpunkte je Block */
const ZOOMS = [0.4, 0.9, 2, 3, 5, 8, 12, 18];
/** Die beiden Übersichten gibt es nur im Abenteuer: Dort zählen die Regionen */
const minZoom = (game) => (game.adventure ? 0 : 2);
const STATION_ICON = { shop: 'map_shop', sell: 'map_sell' };
const OK = '#3dff6e',
  BAD = '#ff8a2a',
  IDLE = '#9aa0a8';

/** x/z = Kartenmitte, wenn die Karte verschoben wurde (sonst null = folgt dem Spieler) */
const view = { mode: 'surface', zoom: 4, x: null, z: null, navName: '', relief: null, drop: 0 };

/** Aktiver Wegpunkt des lokalen Spielers (Kompass zeigt Richtung & Entfernung) */
export function activeWaypoint(game) {
  const id = game.navTarget;
  return id ? (game.state.waypoints || []).find((w) => w.id === id) || null : null;
}

let chest = null;
/** Lager: die gemalte Kiste aus dem Inventar */
function chestImage() {
  if (!chest) {
    const src = blockIconUrl('chest');
    if (!src) return null;
    chest = new Image();
    chest.src = src;
  }
  return chest.complete && chest.naturalWidth ? chest : null;
}

const center = (game) => (view.x === null ? [game.player.pos.x, game.player.pos.z] : [view.x, view.z]);

function text(ctx, x, y, str, col = '#fff', size = 12, align = 'center') {
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(8,12,18,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = col;
  ctx.fillText(str, x, y);
}

const MARK = '#2fdccf';
/** Wohnorte von Gegnern */
const FOE_MARK = '#ff7f5c';
/** Umrisse der Ortszeichen in einem Feld von −10 bis 10 */
const MARKS = {
  temple: [[-9, 8, 9, 8, 9, 5, -9, 5], [-7, 5, -4, 5, -4, -2, -7, -2], [-1.5, 5, 1.5, 5, 1.5, -2, -1.5, -2], [4, 5, 7, 5, 7, -2, 4, -2], [-9, -2, 9, -2, 0, -9]],
  forge: [[-8, 8, 8, 8, 8, -1, 3, -1, 3, -8, -1, -8, -1, -1, -8, -1]],
  camp: [[-9, 8, 0, -8, 9, 8, 3, 8, 0, 2, -3, 8]],
  bridge: [[-9, 6, -6, 6, -6, 1, -2, 1, -2, -3, -9, -3], [9, 6, 6, 6, 6, 1, 2, 1, 2, -3, 9, -3]],
  mine: [[-8, 8, -8, -3, 0, -8, 8, -3, 8, 8, 5, 8, 5, -1, -5, -1, -5, 8]],
  crystal: [[0, -9, 5, -2, 0, 9, -5, -2]],
  village: [[-7, 8, -7, -1, 7, -1, 7, 8, 2, 8, 2, 3, -2, 3, -2, 8], [-10, -1, 0, -9, 10, -1]],
  dungeon: [[-8, 8, -8, -4, -4, -8, 4, -8, 8, -4, 8, 8, 4, 8, 4, -2, -4, -2, -4, 8]],
  castle1: [[-9, 8, -9, -8, -5, -8, -5, -5, -2, -5, -2, -8, 2, -8, 2, -5, 5, -5, 5, -8, 9, -8, 9, 8, 3, 8, 3, 2, -3, 2, -3, 8]],
  ruin: [[-8, 8, -4, 8, -4, -7, -8, -7], [4, 8, 8, 8, 8, -2, 4, 1], [-2, 8, 2, 8, 2, 5, -2, 5]],
};
MARKS.suburb = MARKS.village;
MARKS.castle2 = MARKS.castle3 = MARKS.castle1;
const FOES = { goblin_hut: [[-9, 8, 0, -8, 9, 8, 3, 8, 0, 2, -3, 8]], goblin_village: MARKS.village, orc_village: MARKS.village, orc_fort: MARKS.castle1, ogre_cave: [[-10, 8, -5, -5, 0, -9, 6, -4, 10, 8, 4, 8, 3, 1, 0, -1, -3, 1, -4, 8]] };
/** Entdeckter Ort: große mit eigenem Zeichen, kleine als Raute */
function placeMark(ctx, x, y, kind) {
  const shapes = FOES[kind] || MARKS[kind],
    s = shapes ? 1 : 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  for (const pass of [0, 1]) {
    ctx.beginPath();
    for (const p of shapes || [[0, -9, 9, 0, 0, 9, -9, 0]]) {
      for (let i = 0; i < p.length; i += 2) i ? ctx.lineTo(p[i], p[i + 1]) : ctx.moveTo(p[i], p[i + 1]);
      ctx.closePath();
    }
    if (pass) {
      ctx.fillStyle = FOES[kind] ? FOE_MARK : MARK;
      ctx.fill();
    } else {
      ctx.strokeStyle = '#0b1218';
      ctx.lineWidth = 6;
      ctx.stroke();
    }
  }
  ctx.restore();
}
const placeSvg = `<svg viewBox="-12 -12 24 24" width="22" height="22"><path d="${MARKS.temple.map((p) => 'M' + p.reduce((o, v, i) => o + (i ? (i % 2 ? ' ' : 'L') : '') + v, '') + 'Z').join('')}" fill="${MARK}" stroke="#0b1218" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/></svg>`;

/** Stecknadel; die Spitze zeigt auf (x, y) */
function pin(ctx, x, y, col, active) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x - 3, y - 7, x - 9, y - 10, x - 9, y - 17);
  ctx.arc(x, y - 17, 9, Math.PI, 0);
  ctx.bezierCurveTo(x + 9, y - 10, x + 3, y - 7, x, y);
  ctx.closePath();
  ctx.lineWidth = active ? 5 : 3.5;
  ctx.strokeStyle = active ? '#fff' : '#10141c';
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 17, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = '#10141c';
  ctx.fill();
}

/** Windrose oben links */
function rose(ctx, x, y) {
  for (let k = 0; k < 8; k++) {
    const main = k % 2 === 0;
    const a = (k * Math.PI) / 4,
      r = main ? 21 : 11;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r);
      ctx.lineTo(x + Math.sin(a + (side * Math.PI) / 4) * 6, y - Math.cos(a + (side * Math.PI) / 4) * 6);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? '#fff0c4' : '#c08a3c';
      ctx.strokeStyle = '#1a1510';
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();
    }
  }
  text(ctx, x, y - 26, 'N', '#ffe9b0', 13);
  text(ctx, x, y + 36, 'S', '#fff', 12);
  text(ctx, x - 30, y + 4, 'W', '#fff', 12);
  text(ctx, x + 30, y + 4, language() === 'en' ? 'E' : 'O', '#fff', 12);
}

/** Maßstab unten links */
function scaleBar(ctx, x, y, s) {
  const m = [5, 10, 20, 25, 50, 100, 200, 400].filter((v) => v * s <= 170).pop() || 5;
  const w = m * s;
  ctx.fillStyle = 'rgba(8,12,18,0.85)';
  ctx.fillRect(x - 2, y - 7, w + 4, 11);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y - 1, w, 3);
  for (const f of [0, 0.5, 1]) ctx.fillRect(x + Math.min(w - 2, w * f), y - 5, 2, 7);
  text(ctx, x, y - 12, '0', '#fff', 11, 'left');
  text(ctx, x + w, y - 12, `${m} m`, '#fff', 11);
}

const MOOD = { easy: '#aab3c0', fair: '#ffffff', hard: '#ff7a68' };
/** Abenteuer: Grenzen der Regionen mit Name und Gegnerlevel; Nachbarn außerhalb des Ausschnitts stehen am Rand */
function drawRegions(ctx, game, W, H, cx, cz, s) {
  const R = game.state.world.gen.sites.regions,
    level = game.adventure.hero.level,
    step = Math.max(4, Math.ceil(7 / s)), // Raster in Metern, an der Welt ausgerichtet
    x0 = Math.floor((cx - W / 2 / s) / step),
    z0 = Math.floor((cz - H / 2 / s) / step),
    nx = Math.ceil(W / s / step) + 2,
    nz = Math.ceil(H / s / step) + 2,
    key = [x0, z0, nx, nz, step].join();
  let c = view.zones;
  if (c?.key !== key || c.of !== R) {
    const grid = [],
      seen = new Map();
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const r = R.at((x0 + i) * step, (z0 + j) * step);
        grid.push(r);
        const q = seen.get(r) || [0, 0, 0];
        seen.set(r, [q[0] + 1, q[1] + (x0 + i) * step, q[2] + (z0 + j) * step]);
      }
    const lines = [];
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const r = grid[j * nx + i],
          x = (x0 + i) * step,
          z = (z0 + j) * step,
          h = step / 2;
        if (i + 1 < nx && grid[j * nx + i + 1] !== r) lines.push([x + h, z - h, x + h, z + h]);
        if (j + 1 < nz && grid[(j + 1) * nx + i] !== r) lines.push([x - h, z + h, x + h, z + h]);
      }
    c = view.zones = { key, of: R, lines, seen: [...seen].map(([r, [n, x, z]]) => [r, n / grid.length, x / n, z / n]), next: R.around(cx, cz, 1300) };
  }
  const at = (x, z) => [W / 2 + (x - cx) * s, H / 2 + (z - cz) * s];
  ctx.beginPath();
  for (const [a, b, d, e] of c.lines) {
    ctx.moveTo(...at(a, b));
    ctx.lineTo(...at(d, e));
  }
  ctx.lineCap = 'round';
  for (const [col, w] of [['rgba(8,12,18,0.7)', 5], ['rgba(255,240,205,0.9)', 2]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  const label = (r, x, y, k, more = '') => {
    text(ctx, x, y, r.name + more, MOOD[regionMood(r, level)], 15 * k);
    text(ctx, x, y + 16 * k, `Level ${r.lo}–${r.hi}`, MOOD[regionMood(r, level)], 12.5 * k);
  };
  const shown = new Set(),
    used = [];
  for (const [r, part, x, z] of c.seen) {
    if (part < 0.02) continue;
    shown.add(r);
    // füllt eine Region fast das ganze Bild, steht ihr Name unten statt unter dem Spieler
    const [X, Y] = part > 0.6 ? [W / 2, H - 40] : at(x, z);
    label(r, Math.max(80, Math.min(W - 80, X)), Math.max(60, Math.min(H - 40, Y)), part < 0.1 ? 0.86 : 1);
    if (part > 0.6) used.push([X, Y]);
  }
  // die nächsten Nachbarn am Rand, in ihrer Richtung und mit Entfernung
  if (s >= 2) for (const r of c.next) {
    if (used.length > 5) break;
    if (shown.has(r)) continue;
    const [X, Y] = at(r.x, r.z),
      y = Math.max(24, Math.min(H - 34, Y)),
      // rechts oben und unten liegen Knöpfe
      x = Math.max(84, Math.min(W - (y < 70 ? 330 : y > H - 190 ? 160 : 90), X));
    // Ecken gehören Windrose und Maßstab
    if ((x < 130 && (y < 110 || y > H - 60)) || used.some(([a, b]) => Math.abs(a - x) < 150 && Math.abs(b - y) < 44)) continue;
    used.push([x, y]);
    const p = game.player.pos;
    label(r, x, y, 0.86, ` · ${Math.round(Math.hypot(r.x - p.x, r.z - p.z) / 10) * 10} m`);
  }
}

const ROAD_COLOR = { stone: '#aeb8c6', dirt: '#e0913f' };
/** Abenteuer: Steinstraßen und Feldwege als Linien; Rückgabe: Zahl der noch nicht berechneten Wege */
function drawRoads(ctx, game, W, H, cx, cz, s) {
  const { list, left } = game.state.world.gen.sites.roads.around(cx, cz, Math.min(2600, Math.hypot(W, H) / 2 / s)),
    step = Math.max(1, Math.round(5 / s));
  ctx.lineCap = ctx.lineJoin = 'round';
  // Feldwege zuerst, Steinstraßen darüber; je erst der dunkle Rand
  for (const stone of [false, true]) {
    const path = new Path2D();
    for (const r of list) {
      if (r.stone !== stone) continue;
      r.pts.forEach(([x, z], i) => {
        if (i % step && i < r.pts.length - 1) return;
        path[i ? 'lineTo' : 'moveTo'](W / 2 + (x + 0.5 - cx) * s, H / 2 + (z + 0.5 - cz) * s);
      });
    }
    const w = Math.max(stone ? 3.6 : 2.4, (stone ? 3.4 : 2) * s * 0.6);
    for (const [col, k] of [['rgba(20,16,12,0.75)', w + 2.2], [ROAD_COLOR[stone ? 'stone' : 'dirt'], w]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = k;
      ctx.stroke(path);
    }
  }
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  return left;
}

/** Karte malen; Rückgabe: Zahl der noch fehlenden Kacheln */
function draw(game, canvas) {
  const W = canvas.clientWidth,
    H = canvas.clientHeight;
  if (!W || !H) return 0;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  const ctx = canvas.getContext('2d');
  const s = ZOOMS[view.zoom];
  const p = game.player.pos;
  const [cx, cz] = center(game);
  // Norden (-z) oben
  const at = (x, z) => [W / 2 + (x - cx) * s, H / 2 + (z - cz) * s];
  const inside = (x, y, m = 30) => x > -m && y > -m && x < W + m && y < H + m;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#12161e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const left = s < 2 ? view.relief.overview(ctx, canvas.width, canvas.height, cx, cz, s * dpr) : view.relief.draw(ctx, canvas.width, canvas.height, cx, cz, s * dpr, view.mode, Math.floor(p.y + 0.05));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Weltgrenze (Ende der abbaubaren Welt); nur der sichtbare Teil, denn sie ist viele hundert Kilometer lang
  const B = GameConfig.world,
    clip = (v, m) => Math.max(-40, Math.min(m + 40, v));
  const [bx0, bz0] = at(B.minX, B.minZ).map((v, i) => clip(v, i ? H : W));
  const [bx1, bz1] = at(B.maxX + 1, B.maxZ + 1).map((v, i) => clip(v, i ? H : W));
  if (bx0 > -40 || bz0 > -40 || bx1 < W + 40 || bz1 < H + 40) {
    ctx.strokeStyle = 'rgba(255,210,63,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 5]);
    ctx.strokeRect(bx0, bz0, bx1 - bx0, bz1 - bz0);
    ctx.setLineDash([]);
  }

  // Stromkabel
  const machines = game.state.machines;
  const mid = (m) => at(m.x + (MACHINES[m.type]?.size || 1) / 2, m.z + (MACHINES[m.type]?.size || 1) / 2);
  const cables = new Path2D();
  for (const [ia, ib] of cableEdges(machines)) {
    const a = machines.get(ia),
      b = machines.get(ib);
    if (!a || !b) continue;
    cables.moveTo(...mid(a));
    cables.lineTo(...mid(b));
  }
  ctx.strokeStyle = 'rgba(10,12,16,0.7)';
  ctx.lineWidth = 3.5;
  ctx.stroke(cables);
  ctx.strokeStyle = '#ffd65a';
  ctx.lineWidth = 1.6;
  ctx.stroke(cables);

  // Maschinen: Grundfläche mit Rahmen in Statusfarbe, darüber ein Zahnrad (dicht stehende zusammengefasst)
  const nets = powerNetworks(machines);
  const groups = [],
    rockets = [];
  for (const m of machines.values()) {
    const def = MACHINES[m.type];
    if (!def) continue;
    const [x, y] = at(m.x, m.z);
    const w = Math.max(def.kind === 'pole' ? 3 : 5, (def.size || 1) * s);
    if (!inside(x + w / 2, y + w / 2, w)) continue;
    const pole = def.kind === 'pole';
    const bad = !pole && (m.status === 'blocked' || (m.status === 'active' && machinePower(machines, m, nets).speed <= 0));
    const col = bad ? BAD : m.status === 'active' ? OK : IDLE;
    ctx.fillStyle = def.color || '#aaa';
    ctx.fillRect(x, y, w, w);
    ctx.strokeStyle = '#10141c';
    ctx.lineWidth = pole ? 1 : 4;
    ctx.strokeRect(x, y, w, w);
    if (pole) continue;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, w);
    const mx = x + w / 2,
      my = y + w / 2;
    if (m.type === 'launchpad') {
      rockets.push([mx, my]);
      continue;
    }
    const g = groups.find((o) => Math.abs(o.x - mx) < 30 && Math.abs(o.y - my) < 30);
    if (g) {
      g.n++;
      g.bad ||= bad;
      g.on ||= m.status === 'active' && !bad;
      g.ug ||= !!m.ug;
    } else groups.push({ x: mx, y: my, n: 1, bad, on: m.status === 'active' && !bad, ug: !!m.ug });
  }
  for (const g of groups) {
    drawIcon(ctx, 'map_machine', g.x, g.y, 30);
    if (g.ug) drawIcon(ctx, 'map_power', g.x - 12, g.y - 11, 18);
    ctx.beginPath();
    ctx.arc(g.x + 11, g.y - 11, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = g.bad ? BAD : g.on ? OK : IDLE;
    ctx.fill();
    ctx.strokeStyle = '#10141c';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (g.n > 1) text(ctx, g.x + 13, g.y + 15, `×${g.n}`, '#fff', 11);
  }
  for (const [x, y] of rockets) drawIcon(ctx, 'map_rocket', x, y, 44);

  // Basis: Startpunkt und Gebäude (was sich überdecken würde, fällt weg)
  const placed = [];
  const place = (x, z, size, paint) => {
    const [X, Y] = at(x, z);
    if (!inside(X, Y) || placed.some(([a, b]) => Math.hypot(a - X, b - Y) < 26)) return;
    placed.push([X, Y]);
    paint(X, Y, size);
  };
  const home = game.homeSpot();
  place(home.x, home.z, 38, (x, y, k) => drawIcon(ctx, 'map_home', x, y, k));
  for (const k of STATION_KEYS) {
    const r = game.env.stationRects[k];
    if (!r) continue;
    place((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 36, (x, y, size) => {
      if (STATION_ICON[k]) return drawIcon(ctx, STATION_ICON[k], x, y, size);
      const img = chestImage();
      if (img) ctx.drawImage(img, x - 15, y - 15, 30, 30);
    });
  }

  let missing = 0;
  if (game.adventure) {
    // nah heran sind die Wege selbst im Gelände zu sehen
    if (s < 5) missing = drawRoads(ctx, game, W, H, cx, cz, s);
    drawRegions(ctx, game, W, H, cx, cz, s);
  }

  // Entdeckte Orte des Planeten
  for (const k of game.playerState.places || []) {
    const [planet, kind, pos] = k.split(':');
    if (planet !== game.state.meta.planet) continue;
    const [wx, wz] = pos.split(',').map(Number),
      [x, y] = at(wx + 0.5, wz + 0.5);
    if (inside(x, y, 20)) placeMark(ctx, x, y, kind);
  }

  // Abenteuer: Ziele der Aufträge, außerhalb des Ausschnitts am Rand
  for (const m of game.adventure?.town.marks() || []) {
    const [x, y] = at(m.x, m.z),
      X = Math.max(14, Math.min(W - 14, x)),
      Y = Math.max(46, Math.min(H - 8, y));
    if (m.r) {
      // Gegend, in der man suchen soll
      ctx.beginPath();
      ctx.arc(x, y, m.r * s, 0, 7);
      ctx.fillStyle = m.c + '24';
      ctx.fill();
      ctx.strokeStyle = m.c;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    pin(ctx, X, Y, m.c, m.on);
    text(ctx, Math.max(70, Math.min(W - 70, X)), Y - 32, m.n);
  }

  // Wegpunkte (außerhalb des Ausschnitts am Rand)
  for (const w of game.state.waypoints || []) {
    const [x, y] = at(w.x + 0.5, w.z + 0.5);
    const X = Math.max(14, Math.min(W - 14, x)),
      Y = Math.max(46, Math.min(H - 8, y));
    ctx.globalAlpha = X === x && Y === y ? 1 : 0.75;
    pin(ctx, X, Y, w.c, w.id === game.navTarget);
    text(ctx, X, Y - 32, w.n + (w.y < -1 ? ` (${-w.y} m)` : ''));
    ctx.globalAlpha = 1;
  }

  // Mitspieler
  for (const info of game.remotePlayers.info.values()) {
    const t = game.remotePlayers.avatars.get(info.id)?.target;
    if (!t) continue;
    const [x, y] = at(t.x, t.z);
    if (!inside(x, y)) continue;
    drawIcon(ctx, 'map_player', x, y, 30);
    text(ctx, x, y - 18, info.name || 'Spieler', info.color || '#fff');
  }

  // Du: Sichtkegel und Pfeil in Blickrichtung
  const [px, py] = at(p.x, p.z);
  if (inside(px, py, 70)) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-game.player.yaw + Math.PI);
    const cone = ctx.createRadialGradient(0, 0, 6, 0, 0, 66);
    cone.addColorStop(0, 'rgba(63,230,218,0.75)');
    cone.addColorStop(1, 'rgba(63,230,218,0.12)');
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 66, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
    ctx.closePath();
    ctx.fillStyle = cone;
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,255,248,0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(11, 11);
    ctx.lineTo(0, 5);
    ctx.lineTo(-11, 11);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0b1218';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#26d9ce';
    ctx.fill();
    ctx.restore();
  }

  rose(ctx, 48, 50);
  scaleBar(ctx, 18, H - 16, s);
  return left + missing;
}

const LEGEND = [
  ['map_you', 'Du (Blickrichtung)'],
  ['map_player', 'Mitspieler'],
  ['map_home', 'Zuhause'],
  ['map_shop', 'Shop'],
  ['map_sell', 'Verkauf'],
  ['chest', 'Lager'],
  ['map_rocket', 'Startrampe'],
  ['map_power', 'Akkubetrieb'],
  ['place', 'Entdeckter Ort'],
  ['map_machine', 'Maschine läuft', OK],
  ['map_machine', 'Maschine: Problem', BAD],
];
/** Abenteuer: ohne Maschinen, Shop und Rakete */
const ADV_LEGEND = [...LEGEND.filter(([k]) => ['map_you', 'map_player', 'map_home', 'place'].includes(k)), ['road', 'Steinstraße', null, ROAD_COLOR.stone], ['road', 'Feldweg', null, ROAD_COLOR.dirt]];
const legendRow = ([icon, name, dot, line]) =>
  `<div class="lg-row"><span class="lg-ico">${icon === 'chest' ? `<img class="sm" src="${blockIconUrl('chest') || ''}" alt="">` : icon === 'place' ? placeSvg : line ? `<svg viewBox="0 0 24 24"><path d="M2 17C8 17 9 8 22 7" fill="none" stroke="#14100c" stroke-width="6.5"/><path d="M2 17C8 17 9 8 22 7" fill="none" stroke="${line}" stroke-width="4"/></svg>` : iconImg(icon)}${dot ? `<i style="background:${dot}"></i>` : ''}</span><span>${name}</span></div>`;

const pinSvg = (c) =>
  `<svg class="wp-pin" viewBox="0 0 22 30"><path d="M11 28C8 20 2 17 2 11a9 9 0 0 1 18 0c0 6-6 9-9 17z" fill="${c}" stroke="#10141c" stroke-width="2"/><circle cx="11" cy="11" r="3.6" fill="#10141c"/></svg>`;

export function openMap(game) {
  let raf = 0;
  const wps = () => game.state.waypoints || [];
  const send = (msg) => game.net.sendToHost({ t: 'waypoint', ...msg });
  const zoomBy = (d) => (view.zoom = Math.max(minZoom(game), Math.min(ZOOMS.length - 1, view.zoom + d)));
  clearTimeout(view.drop);
  if (view.relief?.world !== game.state.world) {
    view.relief?.dispose();
    view.relief = new MapRelief(game);
  }
  // jede Art von Welt beginnt mit einem passenden Ausschnitt, danach bleibt die gewählte Vergrößerung
  if (view.adv !== !!game.adventure) {
    view.adv = !!game.adventure;
    view.zoom = view.adv ? 0 : 4;
  }
  view.x = view.z = null;
  game.ui.openPanel({
    key: 'map',
    title: '🗺 Karte',
    cls: 'map-panel',
    live: true, // neue Wegpunkte erscheinen sofort in der Liste (auch beim Host)
    render: () => {
      const act = game.navTarget;
      const rows = wps()
        .map(
          (w) => `<div class="wp-row ${w.id === act ? 'active' : ''}"${w.by ? ` title="von ${escapeHtml(w.by)}"` : ''}>
            ${pinSvg(w.c)}
            <button class="wp-name" data-act="show" data-arg="${w.id}" title="Auf der Karte zeigen">${escapeHtml(w.n)}</button>
            <span class="wp-dist" data-dist="${w.id}"></span>
            <button class="small ${w.id === act ? 'primary' : ''}" data-act="nav" data-arg="${w.id}" title="Im Kompass anzeigen">🧭</button>
            <button class="small" data-act="del" data-arg="${w.id}" title="Löschen">✕</button>
          </div>`
        )
        .join('');
      return `<div class="map-wrap">
        <div class="map-stage">
          <canvas class="map-canvas"></canvas>
          <div class="map-modes">
            <button class="small ${view.mode === 'surface' ? 'primary' : ''}" data-act="mode" data-arg="surface">Oberfläche</button>
            <button class="small ${view.mode === 'layer' ? 'primary' : ''}" data-act="mode" data-arg="layer">Meine Schicht</button>
          </div>
          <div class="map-zoom">
            <button data-act="center" title="Zu mir">◎</button>
            <button data-act="zoom" data-arg="1" title="Näher heran">+</button>
            <button data-act="zoom" data-arg="-1" title="Weiter weg">−</button>
          </div>
        </div>
        <div class="map-side">
          <div class="map-card">
            <h3>Wegpunkte</h3>
            <div class="wp-list">${rows || '<div class="muted small-note">Noch keine Wegpunkte.</div>'}</div>
            <div class="wp-add"><input type="text" maxlength="24" placeholder="Name (z. B. Goldader)" data-wpname value="${escapeHtml(view.navName)}"/><button class="small primary" data-act="addHere">Hier setzen</button></div>
          </div>
          <div class="map-card">
            <h3>Legende</h3>
            <div class="lg">${(game.adventure ? ADV_LEGEND : LEGEND).map(legendRow).join('')}</div>
          </div>
          <div class="muted small-note">Klick auf die Karte setzt einen Wegpunkt für alle. Ziehen verschiebt, Mausrad zoomt.</div>
        </div>
      </div>`;
    },
    actions: {
      mode: (m) => {
        view.mode = m;
        game.ui.refresh();
      },
      zoom: (d) => zoomBy(+d),
      center: () => (view.x = view.z = null),
      show: (id) => {
        const w = wps().find((o) => o.id === id);
        if (w) [view.x, view.z] = [w.x + 0.5, w.z + 0.5];
      },
      addHere: () => {
        const p = game.player.pos;
        send({ op: 'add', n: view.navName || `Punkt ${wps().length + 1}`, x: Math.floor(p.x), y: Math.floor(p.y + 0.05), z: Math.floor(p.z) });
        view.navName = '';
      },
      nav: (id) => {
        game.navTarget = game.navTarget === id ? null : id;
        game.ui.refresh();
      },
      del: (id) => {
        if (game.navTarget === id) game.navTarget = null;
        send({ op: 'del', id });
      },
    },
    afterRender: (root) => {
      const canvas = root.querySelector('.map-canvas');
      const input = root.querySelector('[data-wpname]');
      input?.addEventListener('input', () => (view.navName = input.value));
      // Tasten im Eingabefeld nicht ans Spiel weitergeben (außer Esc)
      input?.addEventListener('keydown', (e) => e.key !== 'Escape' && e.stopPropagation());
      if (!canvas) return;
      /** Weltkoordinate unter dem Mauszeiger */
      const under = (e) => {
        const r = canvas.getBoundingClientRect();
        // Fenster kann über die UI-Größe skaliert sein
        const k = canvas.clientWidth / r.width;
        const [cx, cz] = center(game);
        const s = ZOOMS[view.zoom];
        const dx = ((e.clientX - r.left - r.width / 2) * k) / s,
          dz = ((e.clientY - r.top - r.height / 2) * k) / s;
        return { x: cx + dx, z: cz + dz, dx, dz, k: k / s };
      };
      let drag = null;
      canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const [x, z] = center(game);
        drag = { px: e.clientX, py: e.clientY, x, z, moved: false };
        canvas.setPointerCapture?.(e.pointerId);
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.px,
          dy = e.clientY - drag.py;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        drag.moved = true;
        const { k } = under(e);
        view.x = drag.x - dx * k;
        view.z = drag.z - dy * k;
      });
      canvas.addEventListener('pointercancel', () => (drag = null));
      canvas.addEventListener('pointerup', (e) => {
        const click = drag && !drag.moved;
        drag = null;
        if (!click) return;
        const u = under(e);
        const x = Math.floor(u.x),
          z = Math.floor(u.z);
        const y = view.mode === 'layer' ? Math.floor(game.player.pos.y + 0.05) : surfaceY(game, x, z);
        send({ op: 'add', n: view.navName || `Punkt ${wps().length + 1}`, x, y, z });
        view.navName = '';
      });
      let wheel = 0;
      canvas.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          // Touchpads schicken viele kleine Schritte
          wheel += e.deltaY;
          if (Math.abs(wheel) < 40) return;
          const u = under(e);
          const old = view.zoom;
          zoomBy(wheel > 0 ? -1 : 1);
          wheel = 0;
          if (view.zoom === old) return;
          // Die Stelle unter dem Mauszeiger bleibt stehen
          const f = ZOOMS[old] / ZOOMS[view.zoom];
          view.x = u.x - u.dx * f;
          view.z = u.z - u.dz * f;
        },
        { passive: false }
      );
      let last = 0,
        left = 1,
        key = '';
      const tick = (now) => {
        if (!canvas.isConnected) return;
        raf = requestAnimationFrame(tick);
        // Flüssig beim Ziehen und solange Kacheln fehlen, sonst zehnmal je Sekunde
        const k = `${view.x},${view.z},${view.zoom},${view.mode}`;
        if (!left && k === key && now - last < 100) return;
        if (now - last >= 100 || !last) {
          const p = game.player.pos;
          for (const el of root.querySelectorAll('[data-dist]')) {
            const w = wps().find((o) => o.id === el.dataset.dist);
            const str = w ? `${fmt(Math.round(Math.hypot(w.x + 0.5 - p.x, w.y - p.y, w.z + 0.5 - p.z)))} m` : '';
            if (el.textContent !== str) el.textContent = str;
          }
        }
        key = k;
        last = now;
        left = draw(game, canvas);
      };
      cancelAnimationFrame(raf);
      tick(performance.now());
    },
    onClose: () => {
      cancelAnimationFrame(raf);
      // Kacheln noch kurz behalten (schnelles Wiederöffnen), dann Speicher freigeben
      clearTimeout(view.drop);
      view.drop = setTimeout(() => {
        view.relief?.dispose();
        view.relief = null;
      }, 30000);
    },
  });
}

function surfaceY(game, x, z) {
  const g = game.state.world.gen;
  if (!g.inBounds(x, z)) return 0;
  const w = game.state.world;
  const top = g.surfaceTop(x, z);
  if (!w.hasChunkAt(x, top, z)) return Math.max(top + 1, 0);
  for (let y = top + 6; y >= top - 40; y--) if (SOLID[w.getBlock(x, y, z)]) return y + 1;
  return top - 40;
}
