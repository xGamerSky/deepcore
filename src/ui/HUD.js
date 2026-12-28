/**
 * Spieloberfläche (HUD), nach Vorgabe aufgeteilt:
 *  oben links  – Credits & Vermögen      oben rechts – Tiefe & Gesteinsschicht
 *  Mitte       – Fadenkreuz & Blockinfo   unten links – Rucksack/Ressourcen
 *  unten Mitte – Werkzeug & Schnellzugriff unten rechts – Maschinen, Energie, Speicherstatus, Spieler
 * Aktualisiert DOM-Inhalte nur ~8× pro Sekunde (Performance).
 */
import { activeWaypoint } from './MapUI.js';
import { regionMood } from '../adventure/Regions.js';
import { weatherDef, windSpeed, WIND_CUT_IN } from '../world/WeatherState.js';
import { fmt, fmtDec, fmtAgo, escapeHtml } from '../core/util.js';
import { layerAtDepth, resourceName, resourceColor, resourceValue } from '../world/BlockRegistry.js';
import { netWorth, itemsValue, tradeable } from '../resources/Economy.js';
import { playerStats, GEAR } from '../progression/UpgradeManager.js';
import { rockTemp, heatFactor, climateFactor, CLIMATE } from '../progression/Heat.js';
import { MACHINES } from '../machines/MachineRegistry.js';
import { gridSummary, slotSpec } from '../machines/Power.js';
import { machineBrief } from './MachineUI.js';

/** Stromnetz-Zeile fürs HUD */
/** Bau-Vorschau: Stromanschluss der neuen Maschine */
function powerHint(type, pw) {
  const def = MACHINES[type];
  if (!pw) return '';
  const kabel = (s) => `<br><span class="muted">${s}</span>`;
  if (pw.ug) return def.demand ? kabel('🔋 Unter Tage: keine Kabel – läuft mit Akkus') : '';
  if (!pw.links.length) return def.kind === 'generator' || def.kind === 'pole' || def.demand ? `<br><span class="warn">⚡ Kein Kabel in Reichweite (Maschine 10 m, Mast 12 m)</span>` : '';
  const names = pw.links.slice(0, 3).map((l) => `${MACHINES[l.m.type].name} ${Math.round(l.dist)} m`);
  const tail = pw.powered || def.kind === 'generator' ? '' : ' · <span class="warn">noch kein Generator im Netz</span>';
  return `<br><span class="good">⚡ Kabel zu: ${escapeHtml(names.join(', '))}${pw.links.length > 3 ? ' …' : ''}</span>${tail}`;
}

function gridLine(gr) {
  const warn = [];
  if (gr.off) warn.push(`<span class="bad">⚡ ${gr.off} ${gr.off === 1 ? 'Maschine' : 'Maschinen'} ohne Strom – Generator/Strommast in Reichweite?</span>`);
  if (gr.batteryLow) warn.push(`<span class="bad">🔋 ${gr.batteryLow} ${gr.batteryLow === 1 ? 'Akku' : 'Akkus'} leer – geladene Akkus einlegen</span>`);
  let line = '';
  if (gr.demand) {
    const pct = Math.round(gr.ratio * 100);
    line = `⚡ <span class="${gr.ratio >= 1 ? 'good' : 'warn'}">${fmtDec(gr.supply)} / ${fmtDec(gr.demand)} kW</span> <span class="muted">· Versorgung ${pct} %${gr.nets > 1 ? ` · ${gr.nets} Netze` : ''}</span>`;
  } else if (gr.generators) line = `⚡ <span class="good">${fmtDec(gr.supply)} kW</span> <span class="muted">· kein Verbraucher</span>`;
  // Batteriespeicher: Füllstand und ob gerade geladen oder entladen wird
  if (gr.capacity > 0) {
    const pct = Math.round((gr.stored / gr.capacity) * 100);
    const dir = gr.flow > 0.05 ? ' ▲ lädt' : gr.flow < -0.05 ? ' ▼ gibt ab' : '';
    line += `${line ? '<br>' : ''}🔋 <span class="${pct > 15 ? 'good' : 'warn'}">Speicher ${pct} %</span><span class="muted">${dir}</span>`;
  }
  return [line, ...warn].filter(Boolean).join('<br>');
}
import { planetByKey } from '../progression/PlanetManager.js';
import { questsFor } from '../progression/Achievements.js';
import { slotHas, slotCount, hotbarKeys } from '../player/Hotbar.js';
import { keyFor, keyLabel, ownKeys } from '../core/KeyBindings.js';
import { hotSlotVisual, hotSlotLabel } from './HotbarView.js';

const $ = (id) => document.getElementById(id);

/** Gesteinstemperatur ab 6.000 m, Warnung wenn die Hitze das Abbauen bremst */
function heatLine(g, depth) {
  if (depth < 6000 || !(g.player.cover > 0)) return '';
  const f = heatFactor(depth, g.playerState.gear);
  const t = `🌡 ${rockTemp(depth)} °C`;
  if (f >= 1) return `<div class="muted" style="font-size:12px">${t}</div>`;
  return `<div style="font-size:12px;color:#ff8a5c;font-weight:600">${t} · Hitze: Abbau −${Math.round((1 - f) * 100)} %</div><div class="muted" style="font-size:11px">${g.playerState.gear?.coolsuit ? 'Kühlanzug II nötig' : 'Kühlanzug nötig (Shop → Ausrüstung)'}</div>`;
}

/** Klima des Planeten bremst ohne passende Ausrüstung */
function climateLine(g) {
  const c = CLIMATE[g.state.meta.planet];
  const f = climateFactor(g.state.meta.planet, g.playerState.gear);
  if (f >= 1) return '';
  return `<div style="font-size:12px;color:#ffb45c;font-weight:600">${c.icon} ${c.label}: Abbau −${Math.round((1 - f) * 100)} %</div><div class="muted" style="font-size:11px">${GEAR[c.gear].name} nötig (Shop → Ausrüstung)</div>`;
}

/** Schicht mit ihrer Härte: „Granulit · Härte 10“ */
const layerLabel = (l) => (l.hard ? `${l.name} · Härte ${l.hard}` : l.name);

export class HUD {
  constructor(game) {
    this.game = game;
    this.el = $('hud');
    this.t = 0;
    this.flashKeys = new Set();
    this.cache = {};
  }

  show(v) {
    this.el.classList.toggle('hidden', !v);
  }

  set(id, html) {
    if (this.cache[id] === html) return;
    this.cache[id] = html;
    $(id).innerHTML = html;
  }

  flashItems(items) {
    for (const k of Object.keys(items)) this.flashKeys.add(k);
    this.t = 0;
  }

  update(dt) {
    this.t -= dt;
    this.updateTarget();
    if (this.t > 0) return;
    this.t = 0.12;
    const g = this.game;
    const eco = g.state.economy;
    const ps = g.playerState;
    const stats = playerStats(ps);

    // Oben links: Credits & Vermögen (Abenteuermodus: Held)
    const adv = g.adventure;
    this.set(
      'hud-tl',
      adv ? adv.ui.matesHtml() : `<div class="label">Credits (gemeinsam)</div>
       <div class="big credits">${fmt(eco.credits)} ¢</div>
       <div class="muted" style="font-size:12.5px;margin-top:4px">Vermögen ${fmt(netWorth(eco))} ¢ · ✦ ${eco.energyCores || 0} Energiekerne</div>`,
    );

    // Darunter: aktueller Auftrag (Early-Game-Leitfaden)
    this.set('hud-quest', adv ? adv.town.ui.trackHtml() : this.questHtml());

    // Oben rechts: Tiefe & Schicht
    const depth = g.player.depth;
    const px = g.player.pos.x,
      pz = g.player.pos.z;
    const town = adv && g.state.world.gen.sites.here(px, g.player.pos.y, pz);
    const atBase = !adv && g.env.nearBase(px, pz);
    // im Canyon oder am Berg zählt das Biom, unter der Erde die Gesteinsschicht
    const layer = town && (town.safe || town.dungeon) ? town.name : depth > 0 && g.player.cover > 0 ? layerLabel(layerAtDepth(depth, g.state.world?.gen?.layers || g.planet?.layers)) : atBase ? 'Basis' : 'Biom: ' + g.env.biomeAt(px, pz).name;
    const alt = g.player.altitude;
    this.set(
      'hud-tr',
      adv ? `${g.day ? `${g.day.icon}${wxIcon(g)} <b>${g.day.clock}</b> · ` : ''}${this.zoneHtml(adv, town, layer)}${g.showFps ? ` · ${Math.round(g.engine.getFps())} FPS` : ''}` : `${alt > 2 ? `<div class="label">Höhe</div><div class="depth">+${alt} m</div>` : `<div class="label">Tiefe</div><div class="depth">${depth} m</div>`}
       <div>${escapeHtml(layer)}</div>${heatLine(g, depth)}${climateLine(g)}
       <div class="muted" style="font-size:12px;margin-top:4px">${g.day ? `${g.day.icon}${wxIcon(g)} ${g.day.clock} · ` : ''}${escapeHtml(planetByKey(g.state.meta.planet).name)} · ${escapeHtml(g.state.meta.name)}</div>
       <div class="muted" style="font-size:12px">${escapeHtml(wxLine(g))}</div>${g.showFps ? `<div class="muted" style="font-size:12px">${Math.round(g.engine.getFps())} FPS</div>` : ''}`,
    );

    // Unten links: Rucksack
    const inv = g.inventory;
    const inHot = hotbarKeys(g.playerState);
    const entries = Object.entries(tradeable(inv.items)).filter(([k]) => !inHot.has(k)).sort((a, b) => resourceValue(b[0]) * b[1] - resourceValue(a[0]) * a[1]);
    const full = inv.count >= inv.capacity;
    const rows = entries
      .slice(0, 7)
      .map(([k, n]) => `<span class="${this.flashKeys.has(k) ? 'flash' : ''}"><i class="dot" style="background:${resourceColor(k)}"></i>${escapeHtml(resourceName(k))}</span><span>${fmt(n)}</span>`)
      .join('');
    this.flashKeys.clear();
    // im Abenteuer nur, wenn es etwas zu melden gibt
    if (adv) {
      $('hud-bl').classList.toggle('quiet', !full);
      $('hud-br').classList.toggle('quiet', !g.snapshots.status.error);
    }
    this.set(
      'hud-bl',
      `<div class="row"><div class="label grow">Rucksack</div><div class="${full ? 'bad' : ''}">${inv.count} / ${inv.capacity}</div></div>
       <div class="bar ${full ? 'full' : ''}" style="margin-top:6px"><div style="width:${Math.min(100, (inv.count / inv.capacity) * 100)}%"></div></div>
       <div class="items">${rows || (inv.count ? '<span class="muted">alles in der Schnellleiste</span><span></span>' : '<span class="muted">leer – fang an zu graben!</span><span></span>')}</div>
       ${entries.length && !adv ? `<div class="muted" style="font-size:12px;margin-top:6px">Wert: ${fmt(itemsValue(tradeable(inv.items)))} ¢${entries.length > 7 ? ` · +${entries.length - 7} weitere` : ''}</div>` : ''}`,
    );

    // Unten Mitte: Hotbar (Minecraft-Stil: Symbole, Name des aktiven Slots darüber)
    this.set('hotbar', adv ? this.handHtml() : this.hotbarHtml(stats));
    this.set('compass', this.compassHtml());

    // Unten rechts: Maschinen, Energie, Speichern, Netzwerk
    const mc = g.machines.counts();
    const snap = g.snapshots.status;
    let saveLine;
    if (snap.error) saveLine = `<span class="bad">Speicherfehler: ${escapeHtml(snap.error)}</span>`;
    else if (!snap.lastSavedAt) saveLine = '<span class="muted">Noch nicht gespeichert</span>';
    else if (g.net.isHost) {
      const ack = g.snapshots.ackStatus();
      saveLine = `<span class="good">✓ Gespeichert</span> <span class="muted">${fmtAgo(snap.lastSavedAt)} · rev ${snap.rev}</span>${ack.total ? `<br><span class="${ack.current === ack.total ? 'good' : 'warn'}">Kopien bei Mitspielern: ${ack.current}/${ack.total} aktuell</span>` : ''}`;
    } else saveLine = `<span class="good">✓ Lokale Weltkopie aktuell</span> <span class="muted">${fmtAgo(snap.lastSavedAt)} · rev ${snap.rev}</span>`;

    const players = g.remotePlayers.list();
    const net = g.net;
    let netLine;
    if (net.isHost) netLine = net.lobbyOpen ? `Host · Code <b class="mono" style="color:var(--accent)">${net.code}</b>` : 'Einzelspieler (Lobby geschlossen)';
    else netLine = `Verbunden mit Host${net.connectionMode === 'relay' ? ' <span class="warn">(Relay)</span>' : ''}`;
    this.set(
      'hud-br',
      `${adv ? '<div>' : `<div class="label">Maschinen & Energie</div>
       <div>${mc.total ? `${mc.active || 0} aktiv${mc.blocked ? ` · <span class="warn">${mc.blocked} blockiert</span>` : ''}${mc.done ? ` · ${mc.done} fertig` : ''}` : '<span class="muted">keine Maschinen</span>'}</div>
       <div style="font-size:12px">${gridLine(gridSummary(g.state.machines))}</div>
       <div style="margin-top:8px;font-size:12.5px">`}${saveLine}</div>
       <div style="margin-top:8px;font-size:12.5px">${netLine}</div>
       <div style="font-size:12.5px">${players.map((p) => `<span style="color:${p.color}">●</span> ${escapeHtml(p.name)}${p.id === net.localId ? ' (du)' : ''}`).join('<br>')}</div>`,
    );

    // Interaktionshinweis
    const prompt = g.interaction?.label || (g.input.locked && !g.ui.panelOpen && !g.build.active && !g.rocket.seat ? g.gear.hint() : '');
    this.set('prompt', g.app.pad?.active ? g.app.pad.hint(prompt) : ownKeys(prompt, g.profile.settings?.keys));
  }

  /** Abenteuer: keine Slots, nur beim Wechseln kurz Bild und Name dessen, was man in die Hand nimmt */
  handHtml() {
    const ps = this.game.playerState,
      e = ps.hotbar?.[ps.hotSel],
      have = slotHas(ps, e),
      v = hotSlotVisual(ps, e),
      n = slotCount(ps, e),
      key = `${ps.hotSel}|${v.name}|${n}|${have}`;
    if (this.handKey !== key) {
      this.handAt = this.handKey === undefined ? -1e9 : performance.now();
      this.handKey = key;
    }
    if (performance.now() - this.handAt > 1800) return '';
    // eigener Schlüssel je Wechsel, damit die Einblendung neu beginnt
    return `<div class="hb-hand" data-k="${escapeHtml(key)}"><kbd>${ps.hotSel + 1}</kbd>${have ? `<img src="${v.icon}" alt=""><b>${escapeHtml(v.name)}</b>${n !== null ? `<span>× ${fmt(n)}</span>` : ''}` : '<span>Leere Hand</span>'}</div>`;
  }

  hotbarHtml(stats) {
    const g = this.game;
    const ps = g.playerState;
    const build = g.build;
    const kits = build.kitCount();
    let label = '';
    const slots = (ps.hotbar || []).map((e, i) => {
      const act = !build.active && ps.hotSel === i;
      const have = slotHas(ps, e);
      const vis = hotSlotVisual(ps, e);
      if (act) label = hotSlotLabel(ps, e, stats);
      if (!e) return `<div class="slot empty ${act ? 'active' : ''}" title="Leerer Slot – im Inventar [I] belegen"><span class="n">${i + 1}</span></div>`;
      const cnt = slotCount(ps, e);
      return `<div class="slot ${act ? 'active' : ''} ${have ? '' : 'gone'}" title="${escapeHtml(vis.name)}"><span class="n">${i + 1}</span><img src="${vis.icon}" alt="">${cnt !== null ? `<span class="c">${fmt(cnt)}</span>` : ''}</div>`;
    });
    if (build.active) label = `<b>Bau-Modus</b> <span class="muted">· ${escapeHtml(build.typeName())} (Mausrad wechselt)</span>`;
    slots.push(`<div class="slot build ${build.active ? 'active' : ''}" title="Bau-Modus"><span class="n">B</span><span class="bi">⚙</span>${kits ? `<span class="c">${kits}</span>` : ''}</div>`);
    return `<div class="hb-label">${label}</div><div class="hb-row"><div class="hb-slots">${slots.join('')}</div>${this.areaHtml(stats)}</div>`;
  }

  /** Abbaufläche-Schalter neben der Schnellleiste: Mini-Raster + AN/AUS + Taste */
  areaHtml(stats) {
    const g = this.game;
    const ps = g.playerState;
    // ohne Flächenabbau: nur der Hinweis auf einen aktiven Aufnahme-Filter
    if (!stats.maxArea) return ps.pickupSkip?.length ? `<div class="hb-area"><div class="ha-txt"><span class="ha-filter">🧲 Filter: ${ps.pickupSkip.length} ausgeschlossen</span></div></div>` : '';
    const on = stats.area > 0;
    const size = stats.area * 2 + 1;
    const usable = !g.build.active && !ps.activeItem;
    const key = keyLabel(keyFor(g.profile.settings?.keys, 'area'));
    const n = stats.maxArea * 2 + 1;
    let cells = '';
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const d = Math.max(Math.abs(i - stats.maxArea), Math.abs(j - stats.maxArea));
        cells += `<i class="${d === 0 ? 'mid' : d <= stats.area ? 'on' : ''}"></i>`;
      }
    return `<div class="hb-area ${on ? 'is-on' : 'is-off'} ${usable ? '' : 'idle'}" title="Abbaufläche umschalten mit [${escapeHtml(key)}]">
      <div class="ha-grid" style="grid-template-columns:repeat(${n},1fr)">${cells}</div>
      <div class="ha-txt"><span class="ha-name">Abbaufläche</span><b class="ha-state">${on ? `AN · ${size}×${size}` : 'AUS · 1 Block'}</b><span class="ha-key"><kbd>${escapeHtml(key)}</kbd> umschalten</span>${ps.pickupSkip?.length ? `<span class="ha-filter">🧲 Filter: ${ps.pickupSkip.length} ausgeschlossen</span>` : ''}</div>
    </div>`;
  }

  /** Kompass (Ausrüstung): Himmelsrichtungen + Richtung & Entfernung zur Basis */
  compassHtml() {
    const g = this.game;
    if (!g.playerState.gear?.compass) return '';
    const pl = g.player;
    const face = Math.PI - pl.yaw; // 0 = Norden (-z), 90° = Osten (+x)
    const deg = (r) => ((((r * 180) / Math.PI) % 360) + 360) % 360;
    const f = deg(face);
    const marks = [];
    const put = (b, html, cls = '') => {
      let rel = b - f;
      rel = ((rel + 540) % 360) - 180;
      if (Math.abs(rel) > 80) return;
      marks.push(`<span class="cm ${cls}" style="left:${50 + (rel / 80) * 50}%">${html}</span>`);
    };
    const names = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
    for (let a = 0; a < 360; a += 15) put(a, a % 45 === 0 ? names[a / 45] : '', a % 90 === 0 ? 'major' : a % 45 === 0 ? 'minor' : 'tick');
    const sp = g.homeSpot();
    const dx = sp.x - pl.pos.x,
      dz = sp.z - pl.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 3) put(deg(Math.atan2(dx, -dz)), '🏠', 'home');
    // Wegpunkte (der aktive groß, mit Entfernung)
    const act = activeWaypoint(g);
    for (const w of g.state.waypoints || []) {
      const wx = w.x + 0.5 - pl.pos.x,
        wz = w.z + 0.5 - pl.pos.z;
      if (Math.hypot(wx, wz) < 2) continue;
      put(deg(Math.atan2(wx, -wz)), `<b style="color:${w.c}">${w === act ? '📍' : '•'}</b>`, w === act ? 'wp active' : 'wp');
    }
    for (const m of g.adventure?.town.marks() || []) put(deg(Math.atan2(m.x - pl.pos.x, -(m.z - pl.pos.z))), `<b style="color:${m.c}">${m.icon}</b>`, 'wp active');
    // Markierungen der Spieler, Meteoriten
    for (const p of g.pings.list) put(deg(Math.atan2(p.x - pl.pos.x, -(p.z - pl.pos.z))), `<b style="color:${escapeHtml(p.c)}">◆</b>`, 'wp');
    let target = `${g.adventure ? escapeHtml(g.adventure.hero.home?.n || 'Startdorf') : 'Basis'} ${dist > 3 ? fmt(Math.round(dist)) + ' m' : 'hier'}`;
    if (act) {
      const dd = Math.round(Math.hypot(act.x + 0.5 - pl.pos.x, act.z + 0.5 - pl.pos.z));
      const dy = Math.round(act.y - pl.pos.y);
      target = `<span style="color:${act.c}">📍 ${escapeHtml(act.n)} ${dd > 1 ? fmt(dd) + ' m' : 'hier'}${Math.abs(dy) > 1 ? ` (${dy > 0 ? '↑' : '↓'}${Math.abs(dy)} m)` : ''}</span>`;
    }
    return `<div class="cstrip">${marks.join('')}<i class="cneedle"></i></div>
      <div class="cinfo">${names[Math.round(f / 45) % 8]} ${Math.round(f)}° · ${target}${pl.depth > 0 ? ` · ${pl.depth} m tief` : ''}</div>`;
  }

  /** Abenteuer: Ort oder Region mit dem Level ihrer Gegner */
  zoneHtml(adv, town, layer) {
    if (town) return escapeHtml(layer);
    const p = this.game.player.pos,
      r = this.game.state.world.gen.sites.regions.at(p.x, p.z);
    return `${escapeHtml(r.name)} · <span class="zone ${regionMood(r, adv.hero.level)}">Level ${r.lo}–${r.hi}</span>`;
  }

  questHtml() {
    const g = this.game;
    const ps = g.playerState;
    const ach = g.achievements;
    const q = ach?.currentQuest();
    const { done, total } = ach ? ach.counts() : { done: 0, total: 0 };
    const foot = `<div class="q-foot"><span>🏆 ${done}/${total}</span><span><span class="key">${escapeHtml(keyLabel(keyFor(g.profile.settings?.keys, 'achievements')))}</span>Erfolge</span></div>`;
    if (!q) return `<div class="label">Aufträge</div><div class="q-title good">Alle Aufträge erledigt!</div><div class="q-text">Jetzt bist du auf dich gestellt – tiefer, reicher, automatischer.</div>${foot}`;
    const [cur, goal] = q.progress(ps, g);
    const pct = Math.max(0, Math.min(100, (cur / goal) * 100));
    return `<div class="row"><div class="label grow">Auftrag ${ach.questIndex() + 1}/${questsFor(g).length}</div><div class="q-reward">+${fmt(q.reward)} ¢</div></div>
      <div class="q-title">${escapeHtml(q.title)}</div>
      <div class="q-text">${escapeHtml(q.text)}</div>
      ${goal > 1 ? `<div class="q-prog"><div class="bar grow"><div style="width:${pct}%"></div></div><span>${fmt(Math.floor(cur))}/${fmt(goal)}</span></div>` : ''}
      ${foot}`;
  }

  updateTarget() {
    const g = this.game;
    const m = g.mining;
    let html = '';
    if (g.player.seatPos) html = '';
    else if (g.build.active) {
      const p = g.build.placement;
      html = p ? (p.err ? `<span class="bad">${escapeHtml(p.err)}</span>` : `<span class="good">[Linksklick] platzieren</span>${g.build.station ? '' : powerHint(g.build.type, p.power)}`) : '';
      if (g.build.station) html += `${html ? '<br>' : ''}<span class="muted">[R] drehen · [B] später aufstellen</span>`;
    } else if (m.machineTarget) {
      const mt = m.machineTarget;
      const live = g.state.machines.get(mt.id) || mt;
      const brief = machineBrief(g, live);
      html = `<b>${escapeHtml(MACHINES[mt.type].name)}</b> · Stufe ${mt.level || 0}${brief ? `<br>${brief}` : ''}<br><span class="muted">${g.rocket?.canBoard(live) ? '[E] Einsteigen · [Shift+E] Details' : '[E] Details'}${slotSpec(live).any ? ' · [Shift+E] Rucksack einfüllen' : ''}</span>`;
    } else if (m.info) {
      const b = m.info.block;
      html = `<b>${escapeHtml(b.name)}</b>${b.value ? ` <span class="muted">· ${b.value} ¢</span>` : ''}<br>
        ${m.info.tooHard ? `<span class="bad">${escapeHtml(m.info.need)}</span>` : `<span class="muted">Härte ${m.info.hard}${m.info.slow ? ' · langsam – Schaufel [1] ist schneller' : ''}</span>`}
        ${m.info.progress > 0 ? `<div class="bar"><div style="width:${(m.info.progress * 100).toFixed(0)}%"></div></div>` : ''}`;
    }
    if (this.cache.target !== html) {
      this.cache.target = html;
      $('target-info').innerHTML = html;
    }
  }
}

/** Wetter und Wind in Worten, z. B. "Schneesturm · Wind 18 m/s" (Windstille unter der Anlaufgeschwindigkeit der Windräder) */
function wxLine(g) {
  const d = weatherDef();
  const pr = g.weather?.precip;
  let name = d.name;
  if (d.gale && pr === 'sand') name = 'Sandsturm';
  else if ((d.gale || d.key === 'storm') && pr === 'snow') name = 'Schneesturm';
  else if (d.key === 'rain' && pr === 'snow') name = 'Schneefall';
  else if (d.key === 'rain' && pr === 'ash') name = 'Ascheregen';
  const v = windSpeed();
  return `${name} · ${v < WIND_CUT_IN ? 'Windstille' : `Wind ${Math.round(v)} m/s`}`;
}

/** Wetter-Symbol neben der Uhrzeit (Schnee statt Regen in kalten Biomen) */
function wxIcon(g) {
  const d = weatherDef();
  if (!d.icon) return '';
  const pr = g.weather?.precip;
  if (pr === 'ash' && d.rain) return ' 🌫';
  return ' ' + (pr === 'snow' && d.snowIcon ? d.snowIcon : d.icon);
}
