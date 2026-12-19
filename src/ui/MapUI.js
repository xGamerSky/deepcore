/**
 * Karte [M]: Draufsicht auf die Umgebung – wahlweise die Oberfläche oder die Schicht,
 * in der man gerade steht (Tunnel & Höhlen). Erze werden nicht verraten (nur Gestein).
 * Wegpunkte gehören der ganzen Welt (alle Mitspieler sehen sie) und erscheinen im Kompass.
 */
import { BLOCKS, FLUID, SOLID } from '../world/BlockRegistry.js';
import { MACHINES } from '../machines/MachineRegistry.js';
import { cableEdges, powerNetworks, machinePower } from '../machines/Power.js';
import { GameConfig } from '../core/GameConfig.js';
import { escapeHtml, fmt } from '../core/util.js';
import { inSectorGrid, sectorRect, sectorKey, sectorOf, surveyRange, landCost, claimPole, POLES, SECTOR, ownsLand } from '../world/Land.js';

export const WP_COLORS = ['#ffd23f', '#4fc3f7', '#f06292', '#9ccc65', '#ff7043', '#ba68c8'];
const ZOOMS = [24, 48, 96];
const SIZE = 480;

const view = { mode: 'surface', zoom: 1, cache: null, navName: '' };

const hexRgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const COLS = BLOCKS.map((b) => (b ? hexRgb(b.color || '#000000') : [0, 0, 0]));

/** Aktiver Wegpunkt des lokalen Spielers (Kompass zeigt Richtung & Entfernung) */
export function activeWaypoint(game) {
  const id = game.navTarget;
  return id ? (game.state.waypoints || []).find((w) => w.id === id) || null : null;
}

function terrain(game, cx, cz, cy, R, mode) {
  const world = game.state.world;
  const gen = world.gen;
  const env = game.env;
  const n = R * 2 + 1;
  const img = new ImageData(n, n);
  const d = img.data;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = cx - R + i,
        z = cz - R + j;
      let c;
      if (mode === 'layer') {
        if (!gen.inBounds(x, z)) c = [40, 44, 52];
        else {
          const id = world.getBlock(x, cy, z);
          const up = world.getBlock(x, cy + 1, z);
          if (FLUID[id] === 2 || FLUID[up] === 2) c = [255, 110, 20];
          else if (FLUID[id] === 1 || FLUID[up] === 1) c = [60, 120, 220];
          else if (!SOLID[id] && !SOLID[up]) c = [214, 196, 160];
          else {
            const k = SOLID[id] ? id : up;
            const b = COLS[k];
            c = [b[0] * 0.55, b[1] * 0.55, b[2] * 0.55];
          }
        }
      } else if (!gen.inBounds(x, z)) {
        // Umland: Biomfarbe, Gebäude/Bäume dunkler
        const b = env.biomeAt(x + 0.5, z + 0.5);
        c = hexRgb(b?.ground || '#6db644');
        if (env.isSolid(x, 1, z) || env.isSolid(x, 3, z)) c = c.map((v) => v * 0.6);
      } else {
        let found = null;
        let y = 24; // Baumkronen sichtbar
        for (; y >= -40; y--) {
          const id = world.getBlock(x, y, z);
          if (id) {
            found = id;
            break;
          }
        }
        if (found === null) c = [20, 18, 16];
        else {
          const b = FLUID[found] === 1 ? [60, 120, 220] : FLUID[found] === 2 ? [255, 110, 20] : COLS[found];
          // Höhe schattieren: Gruben dunkler
          const f = Math.max(0.35, Math.min(1.15, 1 + (y + 1) * 0.035));
          c = [b[0] * f, b[1] * f, b[2] * f];
        }
      }
      const o = (j * n + i) * 4;
      d[o] = c[0];
      d[o + 1] = c[1];
      d[o + 2] = c[2];
      d[o + 3] = 255;
    }
  return img;
}

function draw(game, canvas) {
  const ctx = canvas.getContext('2d');
  const R = ZOOMS[view.zoom];
  const p = game.player.pos;
  const cx = Math.floor(p.x),
    cz = Math.floor(p.z),
    cy = Math.floor(p.y + 0.05);
  // Gelände nur neu berechnen, wenn man sich deutlich bewegt hat
  const c = view.cache;
  if (!c || c.mode !== view.mode || c.R !== R || Math.abs(c.cx - cx) > R / 4 || Math.abs(c.cz - cz) > R / 4 || (view.mode === 'layer' && c.cy !== cy) || game.state.meta.rev - c.rev > 40) {
    const img = terrain(game, cx, cz, cy, R, view.mode);
    const off = document.createElement('canvas');
    off.width = off.height = img.width;
    off.getContext('2d').putImageData(img, 0, 0);
    view.cache = { mode: view.mode, R, cx, cz, cy, off, rev: game.state.meta.rev };
  }
  const k = view.cache;
  const s = SIZE / (R * 2 + 1); // Pixel pro Block
  // Karte so verschieben, dass der Spieler in der Mitte ist; Norden (-z) oben
  const toScreen = (x, z) => [SIZE / 2 + (x - p.x) * s, SIZE / 2 + (z - p.z) * s];
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#15171c';
  ctx.fillRect(0, 0, SIZE, SIZE);
  const [ox, oy] = toScreen(k.cx - k.R, k.cz - k.R);
  ctx.drawImage(k.off, ox, oy, k.off.width * s, k.off.height * s);

  // Weltgrenze (Ende der abbaubaren Welt)
  const W = GameConfig.world;
  const [bx0, bz0] = toScreen(W.minX, W.minZ);
  const [bx1, bz1] = toScreen(W.maxX + 1, W.maxZ + 1);
  ctx.strokeStyle = 'rgba(255,210,63,0.6)';
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx0, bz0, bx1 - bx0, bz1 - bz0);
  ctx.setLineDash([]);

  // Grundbesitz: fremde Sektoren abdunkeln, eure Grenze rot
  const land = game.state.land;
  const claims = game.state.claims;
  if (land) {
    const owned = (sx, sz) => !inSectorGrid(sx, sz) || land.has(sectorKey(sx, sz));
    ctx.fillStyle = 'rgba(8,10,14,0.55)';
    ctx.beginPath();
    const edges = [];
    // nur die sichtbaren Sektoren (die Welt ist riesig)
    const [vx0, vz0] = sectorOf(p.x - SIZE / s / 2 - 32, p.z - SIZE / s / 2 - 32);
    const [vx1, vz1] = sectorOf(p.x + SIZE / s / 2 + 32, p.z + SIZE / s / 2 + 32);
    for (let sx = vx0; sx <= vx1; sx++)
      for (let sz = vz0; sz <= vz1; sz++) {
        if (!inSectorGrid(sx, sz)) continue;
        const r = sectorRect(sx, sz);
        const [a0, b0] = toScreen(r.x0, r.z0);
        const [a1, b1] = toScreen(r.x1 + 1, r.z1 + 1);
        if (a1 < 0 || b1 < 0 || a0 > SIZE || b0 > SIZE) continue;
        const c = claims?.get(sectorKey(sx, sz));
        if (c) {
          // laufende Vermessung: nur der Teil hinter der Pfahl-Linie ist noch fremd
          const front = [];
          for (let i = 0; i < POLES; i++) front.push(toScreen(...claimPole(c.side, sx, sz, i, c.reach[i])));
          const far = [toScreen(...claimPole(c.side, sx, sz, POLES - 1, SECTOR)), toScreen(...claimPole(c.side, sx, sz, 0, SECTOR))];
          const poly = [...front, ...far];
          ctx.moveTo(poly[0][0], poly[0][1]);
          for (const [x, y] of poly.slice(1)) ctx.lineTo(x, y);
          ctx.closePath();
          for (let i = 1; i < front.length; i++) edges.push([front[i - 1][0], front[i - 1][1], front[i][0], front[i][1]]);
          const along = c.side === 'w' || c.side === 'e';
          for (const end of [0, POLES - 1]) {
            if (owned(sx + (along ? 0 : end ? 1 : -1), sz + (along ? (end ? 1 : -1) : 0))) continue;
            const [ea, eb] = toScreen(...claimPole(c.side, sx, sz, end, 0));
            edges.push([ea, eb, front[end][0], front[end][1]]);
          }
          continue;
        }
        if (!land.has(sectorKey(sx, sz))) {
          ctx.rect(a0, b0, a1 - a0, b1 - b0);
          continue;
        }
        // Kanten zu einem Sektor mit laufender Vermessung nur dort zeichnen, wo dahinter noch fremdes Land liegt
        const side = (nx, nz, x0, z0, dx, dz, ox, oz) => {
          if (owned(nx, nz)) return;
          if (!claims?.has(sectorKey(nx, nz))) {
            const [p0, q0] = toScreen(x0, z0),
              [p1, q1] = toScreen(x0 + dx * SECTOR, z0 + dz * SECTOR);
            edges.push([p0, q0, p1, q1]);
            return;
          }
          let start = null;
          for (let i = 0; i <= SECTOR; i++) {
            const free = i < SECTOR && !ownsLand(game.state, x0 + dx * i + ox, z0 + dz * i + oz);
            if (free && start === null) start = i;
            if (!free && start !== null) {
              const [p0, q0] = toScreen(x0 + dx * start, z0 + dz * start),
                [p1, q1] = toScreen(x0 + dx * i, z0 + dz * i);
              edges.push([p0, q0, p1, q1]);
              start = null;
            }
          }
        };
        side(sx - 1, sz, r.x0, r.z0, 0, 1, -1, 0);
        side(sx + 1, sz, r.x1 + 1, r.z0, 0, 1, 0, 0);
        side(sx, sz - 1, r.x0, r.z0, 1, 0, 0, -1);
        side(sx, sz + 1, r.x0, r.z1 + 1, 1, 0, 0, 0);
      }
    ctx.fill();
    ctx.strokeStyle = '#e84d3d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of edges) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
  }

  const label = (x, y, text, col = '#fff') => {
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = col;
    ctx.fillText(text, x, y);
  };

  // Stromkabel
  const machines = game.state.machines;
  ctx.strokeStyle = 'rgba(255,214,90,0.85)';
  ctx.lineWidth = 1.5;
  for (const [ia, ib] of cableEdges(machines)) {
    const a = machines.get(ia),
      b = machines.get(ib);
    if (!a || !b) continue;
    const sa = MACHINES[a.type].size / 2,
      sb = MACHINES[b.type].size / 2;
    const [x0, y0] = toScreen(a.x + sa, a.z + sa);
    const [x1, y1] = toScreen(b.x + sb, b.z + sb);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  // Maschinen (Rahmenfarbe = Status: grün läuft, orange Problem, grau fertig)
  const nets = powerNetworks(machines);
  for (const m of machines.values()) {
    const def = MACHINES[m.type];
    if (!def) continue;
    const [x, y] = toScreen(m.x, m.z);
    const w = Math.max(def.kind === 'pole' ? 3 : 4, (def.size || 1) * s);
    const pw = machinePower(machines, m, nets);
    const bad = m.status === 'blocked' || (m.status === 'active' && pw.speed <= 0);
    ctx.fillStyle = def.color || '#aaa';
    ctx.strokeStyle = def.kind === 'pole' ? '#000' : bad ? '#ff8a2a' : m.status === 'active' ? '#3dff6e' : '#9aa0a8';
    ctx.lineWidth = def.kind === 'pole' ? 1 : 2;
    ctx.fillRect(x, y, w, w);
    ctx.strokeRect(x, y, w, w);
    if (m.ug && def.kind !== 'pole') label(x + w / 2, y - 3, '🔋');
    if (def.kind === 'survey' && land) {
      // Reichweite des Vermessungsturms
      const [mx, my] = toScreen(m.x + 1, m.z + 1);
      ctx.strokeStyle = 'rgba(232,77,61,0.75)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx, my, surveyRange(m) * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      label(mx, my - w, '🚩');
    }
  }

  // Basis
  const sp = W.spawn;
  const [hx, hy] = toScreen(sp.x, sp.z);
  ctx.font = '18px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('🏠', hx, hy + 6);

  // Wegpunkte
  const act = game.navTarget;
  for (const w of game.state.waypoints || []) {
    const [x, y] = toScreen(w.x + 0.5, w.z + 0.5);
    const cx2 = Math.max(10, Math.min(SIZE - 10, x)),
      cy2 = Math.max(14, Math.min(SIZE - 4, y));
    ctx.fillStyle = w.c;
    ctx.strokeStyle = w.id === act ? '#fff' : '#000';
    ctx.lineWidth = w.id === act ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx2, cy2);
    ctx.arc(cx2, cy2 - 10, 6, Math.PI * 0.8, Math.PI * 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    label(cx2, cy2 - 20, w.n + (w.y < -1 ? ` (${-w.y} m)` : ''), w.c);
  }

  // Mitspieler
  for (const info of game.remotePlayers.info.values()) {
    const av = game.remotePlayers.avatars.get(info.id);
    const t = av?.target;
    if (!t) continue;
    const [x, y] = toScreen(t.x, t.z);
    ctx.fillStyle = info.color || '#fff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    label(x, y - 9, info.name || 'Spieler', info.color);
  }

  // Spieler (Pfeil in Blickrichtung)
  const yaw = game.player.yaw;
  ctx.save();
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.rotate(-yaw + Math.PI);
  ctx.fillStyle = game.remotePlayers.info.get(game.net.localId)?.color || '#ffb347';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Nordpfeil
  label(SIZE - 16, 20, 'N ▲', '#ffd23f');
}

export function openMap(game) {
  let timer = null;
  const wps = () => game.state.waypoints || [];
  const send = (msg) => game.net.sendToHost({ t: 'waypoint', ...msg });
  game.ui.openPanel({
    key: 'map',
    title: '🗺 Karte',
    cls: 'map-panel',
    render: () => {
      const p = game.player.pos;
      const list = wps();
      const act = game.navTarget;
      const rows = list
        .map((w) => {
          const dist = Math.round(Math.hypot(w.x + 0.5 - p.x, w.z + 0.5 - p.z));
          const dy = Math.round(w.y - p.y);
          return `<div class="wp-row ${w.id === act ? 'active' : ''}">
            <i class="wp-dot" style="background:${w.c}"></i>
            <span class="grow"><b>${escapeHtml(w.n)}</b><br><span class="muted small-note">${dist} m entfernt${dy ? ` · ${dy > 0 ? '+' : ''}${dy} m Höhe` : ''}${w.by ? ` · von ${escapeHtml(w.by)}` : ''}</span></span>
            <button class="small ${w.id === act ? 'primary' : ''}" data-act="nav" data-arg="${w.id}" title="Im Kompass anzeigen">🧭</button>
            <button class="small" data-act="del" data-arg="${w.id}" title="Löschen">✕</button>
          </div>`;
        })
        .join('');
      return `<div class="map-wrap">
        <div class="map-side">
          <div class="seg">
            <button class="small ${view.mode === 'surface' ? 'primary' : ''}" data-act="mode" data-arg="surface">Oberfläche</button>
            <button class="small ${view.mode === 'layer' ? 'primary' : ''}" data-act="mode" data-arg="layer">Meine Schicht</button>
          </div>
          <div class="seg">
            ${ZOOMS.map((z, i) => `<button class="small ${view.zoom === i ? 'primary' : ''}" data-act="zoom" data-arg="${i}">${z * 2} m</button>`).join('')}
          </div>
          <div class="section-title">Wegpunkte</div>
          <div class="wp-add"><input type="text" maxlength="24" placeholder="Name (z. B. Goldader)" data-wpname value="${escapeHtml(view.navName)}"/><button class="small primary" data-act="addHere">📍 Hier setzen</button></div>
          ${landNote(game)}
          <div class="muted small-note">Maschinen: grüner Rahmen läuft, oranger hat ein Problem. Gelbe Linien sind Stromkabel, 🔋 = Akkubetrieb unter Tage.</div>
          <div class="muted small-note">Tipp: Klick auf die Karte setzt dort einen Wegpunkt. Wegpunkte sehen alle Mitspieler; 🧭 zeigt ihn im Kompass${game.playerState.gear?.compass ? '' : ' (Kompass im Shop kaufen)'}.</div>
          <div class="wp-list">${rows || '<div class="muted small-note">Noch keine Wegpunkte.</div>'}</div>
        </div>
        <canvas class="map-canvas" width="${SIZE}" height="${SIZE}"></canvas>
      </div>`;
    },
    actions: {
      mode: (m) => {
        view.mode = m;
        game.ui.refresh();
      },
      zoom: (i) => {
        view.zoom = +i;
        game.ui.refresh();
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
      canvas.addEventListener('click', (e) => {
        const r = canvas.getBoundingClientRect();
        const R = ZOOMS[view.zoom];
        const s = (SIZE / (R * 2 + 1)) * (r.width / SIZE);
        const p = game.player.pos;
        const x = Math.floor(p.x + (e.clientX - r.left - r.width / 2) / s);
        const z = Math.floor(p.z + (e.clientY - r.top - r.height / 2) / s);
        const y = view.mode === 'layer' ? Math.floor(p.y + 0.05) : surfaceY(game, x, z);
        send({ op: 'add', n: view.navName || `Punkt ${wps().length + 1}`, x, y, z });
        view.navName = '';
      });
      draw(game, canvas);
      clearInterval(timer);
      timer = setInterval(() => {
        if (!canvas.isConnected) return clearInterval(timer);
        draw(game, canvas);
      }, 200);
    },
    onClose: () => clearInterval(timer),
  });
}

/** Grundbesitz-Zeile in der Kartenleiste */
function landNote(game) {
  const land = game.state.land;
  if (!land) return '';
  return `<div class="small-note land-note">🚩 <b>Land: ${land.size} Sektoren</b><br><span class="muted">Dunkle Flächen gehören euch noch nicht (rote Linie = eure Grenze). Ein Vermessungsturm erschließt sie – nächster Sektor: ${fmt(landCost(land.size))} ¢.</span></div>`;
}

function surfaceY(game, x, z) {
  const w = game.state.world;
  if (!w.gen.inBounds(x, z)) return 0;
  for (let y = 6; y >= -40; y--) if (SOLID[w.getBlock(x, y, z)]) return y + 1;
  return -40;
}
