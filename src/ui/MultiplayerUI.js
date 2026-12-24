/**
 * Pausemenü mit Multiplayer-Lobby, Planetenübersicht, Einstellungen und Steuerung.
 */
import { UI_SIZES, UI_COLORS, canZoom } from './Display.js';
import { PAD_CONTROLS } from '../core/Pad.js';
import { RIGHTS, allowed } from '../multiplayer/Rights.js';
import { LANGUAGES, language, setLanguage } from '../core/i18n.js';
import { fmt, fmtAgo, fmtTime, escapeHtml } from '../core/util.js';
import { ACHIEVEMENTS, QUESTS, questsFor } from '../progression/Achievements.js';
import { researchCount } from '../progression/Research.js';
import { PLANETS, travelBlocker, planetByKey } from '../progression/PlanetManager.js';
import { GameConfig, QUALITY, VIEW_RANGES, PLAYER_COLORS, DEFAULT_VOLUME, DEFAULT_MUSIC } from '../core/GameConfig.js';
import { ACTIONS, ACTION_BY_ID, RESERVED, keyFor, keyLabel, conflicts } from '../core/KeyBindings.js';
import { pathHtml } from './PathUI.js';
import { sourcesHtml } from './SourcesUI.js';
import { openShop } from './ShopUI.js';
import { missingFor, costLabel } from '../resources/Economy.js';
import { resourceName } from '../world/BlockRegistry.js';
import { runNetTest, netTestHtml } from '../multiplayer/NetTest.js';
import { SHOP_THEMES, unlockedLevel, themeIndex, unifiedShop } from './ShopUI.js';
import { openCharacterEditor } from './CharacterEditor.js';
import { EPS } from '../core/music/Tracks.js';

/** Soundtrack-Auswahl: automatisch nach Ort oder eine feste EP, dazu der laufende Titel */
function soundtrackHtml(game) {
  const cur = game.profile.settings.soundtrack ?? 'auto';
  const now = game.music?.now;
  const opts = [['auto', 'Automatisch', 'passend zum Ort'], ...EPS.map((e, i) => [i, e.name, `${e.genre} – ${e.use}`])];
  return `<div class="setting"><div class="row"><span class="grow">Soundtrack<span class="muted small-note" style="display:block">${now ? `♪ ${escapeHtml(now.title)} · ${escapeHtml(now.ep)}` : 'Gerade Pause zwischen zwei Stücken'}</span></span><button class="small" data-act="trackSkip" title="Aktuelles Stück ausblenden und das nächste starten">⏭ Nächster Titel</button></div>
    <div class="seg" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">${opts.map(([k, n, tip]) => `<button class="small ${String(cur) === String(k) ? 'primary' : ''}" data-act="soundtrack" data-arg="${k}" title="${escapeHtml(tip)}">${escapeHtml(n)}</button>`).join('')}</div>
    <div class="muted small-note" style="margin-top:6px">Automatisch: Höhlen → Echoes Beneath · viele Maschinen → Iron &amp; Industry · Oberwelt → Beyond the Mountains · Basis und Nacht → Tales of the Frontier · große Tiefe und fremde Planeten → Deepcore Protocol.</div></div>`;
}

/** Ergebnis des letzten Verbindungstests (bleibt beim Neuzeichnen erhalten) */
let netTestResult = null;

/** Hinweis, wenn ein Spieler gerade auf einem anderen Planeten ist */
const elsewhereOf = (game) => (p) => (p.planet && p.planet !== game.state.meta.planet ? ` <span class="muted">· ${planetByKey(p.planet).icon} ${escapeHtml(planetByKey(p.planet).name)}</span>` : '');

export const CONTROLS = [
  ['W A S D', 'Bewegen'],
  ['Maus', 'Umsehen'],
  ['Leertaste', 'Springen (1 Block hoch / auf Blöcke hinauf)'],
  ['Shift', 'Sprinten'],
  ['Linksklick (halten)', 'Abbauen / im Bau-Modus platzieren'],
  ['1 – 9 · Mausrad', 'Slot der Schnellleiste wählen – belegen im Inventar [I]: Werkzeuge, Gegenstände und Blöcke in die Slots ziehen'],
  ['E', 'Interagieren (Verkauf, Shop, Lager, Maschinen)'],
  ['Tab / I', 'Inventar & gemeinsames Lager'],
  ['J', 'Aufträge & Erfolge'],
  ['N', 'Wegkarte: alle Schichten und der nächste Schritt'],
  ['M', 'Karte & Wegpunkte'],
  ['B', 'Bau-Modus (Maschinen platzieren), Mausrad wechselt'],
  ['X', 'Anvisierte Maschine abbauen'],
  ['C', 'Abbaufläche umschalten (5×5 → 3×3 → einzelner Block), wenn Upgrade gekauft'],
  ['H', 'Zurück zum Startpunkt (auch im Menü [Esc])'],
  ['Rechtsklick', 'Gegenstand in der Hand benutzen: Block, Leiter oder Fackel setzen (Linksklick nimmt Leiter/Fackel ab), Eimer schöpfen bzw. ausgießen, Enterhaken schießen'],
  ['W / Leertaste', 'An einer Leiter: hoch bis zum Leiterende, [Shift] festhalten'],
  ['F', 'Enterhaken schießen (bis 24 m), [Leertaste] lässt los'],
  ['G', 'Dynamit werfen (Zündzeit 2,5 s)'],
  ['R', 'Erzscanner (Erze durch Wände sehen), mit dem Bauplaner: Plan drehen'],
  ['T', 'Stelle für alle markieren'],
  ['P', 'Tier im Blick: Platz oder Mitkommen – mit Shift frei laufen lassen'],
  ['Leertaste im Wasser', 'Nach oben schwimmen'],
  ['V', 'Rohrpost: Rucksack von überall einlagern (Upgrade)'],
  ['Enter', 'Chat'],
  ['/', 'Konsole: Befehle wie /planet ignis, Liste mit /hilfe'],
  ['F5', 'Speichern'],
  ['Esc', 'Menü'],
  ['F1', 'Diese Hilfe'],
];

let keysOpen = false;
let capturing = null;

function keysHtml(s) {
  const keys = s.keys || {};
  const bad = conflicts(keys);
  return `<div class="keymap">${ACTIONS.map((a) => `<div class="km-row ${bad.has(a.id) ? 'bad' : ''}"><span class="grow">${a.label}</span><button class="small key-btn" data-act="bindKey" data-arg="${a.id}">${capturing === a.id ? 'Taste drücken…' : escapeHtml(keyLabel(keyFor(keys, a.id)))}</button></div>`).join('')}</div>
    ${bad.size ? '<div class="warn small-note">Rot markierte Aktionen teilen sich eine Taste – bitte eine davon ändern.</div>' : ''}
    <div class="row" style="margin-top:8px"><span class="grow muted small-note">Esc, F1, F5, Tab und 1–9 sind fest belegt.</span><button class="small" data-act="keysReset">Standard</button></div>`;
}

/** Nächste Taste abfangen und der Aktion zuweisen (Esc bricht ab) */
function captureKey(game, id) {
  capturing = id;
  game.ui.refresh();
  const onKey = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    window.removeEventListener('keydown', onKey, true);
    capturing = null;
    if (e.code === 'Escape' || RESERVED.has(e.code)) {
      if (e.code !== 'Escape') game.ui.toast(`${keyLabel(e.code)} ist fest belegt.`, 'warn');
      return game.ui.refresh();
    }
    const keys = { ...(game.profile.settings.keys || {}) };
    if (e.code === ACTION_BY_ID[id].def) delete keys[id];
    else keys[id] = e.code;
    game.updateSettings({ keys });
  };
  window.addEventListener('keydown', onKey, true);
}

export function controlsHtml(game = null) {
  // Eigene Tastenbelegung in der Übersicht anzeigen (Standard-Beschriftung -> neue Taste)
  const custom = game?.profile?.settings?.keys || {};
  const swap = {};
  for (const a of ACTIONS) if (custom[a.id] && custom[a.id] !== a.def) swap[keyLabel(a.def)] = keyLabel(custom[a.id]);
  const relabel = (x) => x.split(' ').map((t) => swap[t] || t).join(' ');
  const keys = (k, own = relabel) => k.split(/ (·|\/) /).filter((x) => x !== '·' && x !== '/').map((x) => `<span class="key">${own(x)}</span>`).join('');
  const grid = (list, own) => `<div class="kbd-grid">${list.map(([k, d]) => `<div class="kk">${keys(k, own)}</div><div>${d}</div>`).join('')}</div>`;
  return `${grid(CONTROLS)}<div class="section-title" style="margin-top:18px">Controller</div>${grid(PAD_CONTROLS, (x) => x)}`;
}

const PAUSE_TABS = [
  { key: 'game', label: 'Spiel', icon: '▶' },
  { key: 'ach', label: 'Erfolge', icon: '🏆' },
  { key: 'path', label: 'Weg', icon: '⛏' },
  { key: 'team', label: 'Team', icon: '📊' },
  { key: 'mp', label: 'Multiplayer', icon: '👥' },
  { key: 'planets', label: 'Planeten', icon: '🪐' },
  { key: 'settings', label: 'Einstellungen', icon: '⚙' },
  { key: 'help', label: 'Steuerung', icon: '⌨' },
];

/* ------------------------------------------------------------ Team-Statistik */

const TEAM_CATS = [
  { key: 'mined', label: 'Abgebaut', fmt: (v) => fmt(v) + (v === 1 ? ' Block' : ' Blöcke') },
  { key: 'earned', label: 'Verdient', fmt: (v) => fmt(v) + ' ¢' },
  { key: 'deepest', label: 'Tiefster Punkt', fmt: (v) => fmt(v) + ' m' },
  { key: 'contracts', label: 'Aufträge', fmt: (v) => fmt(v) },
  { key: 'machines', label: 'Maschinen gebaut', fmt: (v) => fmt(v) },
  { key: 'placed', label: 'Blöcke gesetzt', fmt: (v) => fmt(v) },
  { key: 'playS', label: 'Spielzeit', fmt: (v) => fmtDur(v) },
];
let teamSort = 'mined';

function fmtDur(s) {
  const m = Math.floor((s || 0) / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
}

export function teamHtml(game) {
  const st = game.state;
  const eco = st.economy;
  const team = Object.entries(st.team || {}).map(([pid, t]) => ({ pid, ...t }));
  const online = new Set(game.teamOnline || []);
  const cat = TEAM_CATS.find((c) => c.key === teamSort) || TEAM_CATS[0];
  team.sort((a, b) => (b[cat.key] || 0) - (a[cat.key] || 0));
  const top = Math.max(1, ...team.map((t) => t[cat.key] || 0));
  const totalPlay = team.reduce((s, t) => s + (t.playS || 0), 0);
  const medal = ['🥇', '🥈', '🥉'];
  const rows = team
    .map((t, i) => {
      const v = t[cat.key] || 0;
      const me = t.pid === game.profile.profileId;
      return `<div class="lb-row ${me ? 'me' : ''}">
        <span class="lb-rank">${v && i < 3 ? medal[i] : i + 1}</span>
        <span class="lb-dot" style="background:${escapeHtml(t.color || '#888')}"></span>
        <span class="lb-name">${escapeHtml(t.name || 'Spieler')}${me ? ' <span class="muted">(du)</span>' : ''}${online.has(t.pid) ? ' <span class="good" title="online">●</span>' : ''}</span>
        <span class="lb-bar"><i style="width:${Math.round((v / top) * 100)}%;background:${escapeHtml(t.color || '#888')}"></i></span>
        <b class="lb-val">${cat.fmt(v)}</b>
      </div>`;
    })
    .join('');
  return `<div class="tiles">
      ${tile('Abgebaut', fmt(st.stats.blocksMined || 0), 'Blöcke von Hand & Dynamit')}
      ${tile('Verdient', `${fmt(eco.totalEarned || 0)} ¢`, 'insgesamt', 'gold')}
      ${tile('Tiefster Punkt', `${fmt(st.stats.deepest || 0)} m`, 'des Teams')}
      ${tile('Aufträge', fmt(eco.contracts?.done || 0), 'erfüllt')}
      ${tile('Maschinen', fmt(st.stats.machineBlocks || 0), 'Blöcke automatisch abgebaut')}
      ${tile('Barren', fmt(st.stats.bars || 0), 'geschmolzen')}
      ${tile('Forschung', `${researchCount(st.research)}`, 'abgeschlossen')}
      ${tile('Spielzeit', fmtDur(totalPlay), 'aller Spieler zusammen')}
    </div>
    <div class="section-title" style="margin-top:14px">Rangliste</div>
    <div class="lb-cats">${TEAM_CATS.map((c) => `<button class="small ${c.key === cat.key ? 'primary' : ''}" data-act="teamSort" data-arg="${c.key}">${c.label}</button>`).join('')}</div>
    <div class="lb">${rows || '<p class="muted">Noch keine Daten – einfach losgraben!</p>'}</div>
    <p class="muted small-note">Gezählt wird pro Spieler, seit es die Statistik gibt (ab Version 0.4.4). Die Werte speichert der Host in der Welt.</p>`;
}

function tile(label, value, sub = '', cls = '') {
  return `<div class="tile ${cls}"><div class="label">${label}</div><div class="tv">${value}</div>${sub ? `<div class="ts">${sub}</div>` : ''}</div>`;
}

/** Reiter „Erfolge“: Aufträge (Early Game), Errungenschaften und versteckte Easter Eggs */
export function achievementsHtml(game) {
  const ps = game.playerState;
  const got = ps.achievements || {};
  const normal = ACHIEVEMENTS.filter((a) => !a.hidden);
  const eggs = ACHIEVEMENTS.filter((a) => a.hidden);
  const done = ACHIEVEMENTS.filter((a) => got[a.id]).length;
  const eggsDone = eggs.filter((a) => got[a.id]).length;
  const earned = ACHIEVEMENTS.reduce((s, a) => s + (got[a.id] ? a.reward : 0), 0) + QUESTS.reduce((s, q) => s + (ps.questsDone?.[q.id] ? q.reward : 0), 0);
  const pct = Math.round((done / ACHIEVEMENTS.length) * 100);
  const qi = game.achievements.questIndex();
  const QL = questsFor(game);

  const quests = QL.map((q, i) => {
    const state = ps.questsDone?.[q.id] ? 'done' : i === qi ? 'current' : 'locked';
    let prog = '';
    if (state === 'current') {
      const [cur, goal] = q.progress(ps, game);
      prog = `<div class="q-prog"><div class="bar grow"><div style="width:${Math.min(100, (cur / goal) * 100)}%"></div></div><span>${fmt(Math.floor(cur))}/${fmt(goal)}</span></div>`;
    }
    return `<div class="quest ${state}">
      <div class="qi">${state === 'done' ? '✓' : state === 'current' ? i + 1 : '🔒'}</div>
      <div class="grow"><b>${escapeHtml(q.title)}</b><div class="qd">${state === 'locked' ? 'Wird nach dem vorherigen Auftrag freigeschaltet.' : escapeHtml(q.text)}</div>${prog}</div>
      <div class="qr">+${fmt(q.reward)} ¢</div>
    </div>`;
  }).join('');

  const card = (a) => {
    const on = !!got[a.id];
    const secret = a.hidden && !on;
    return `<div class="ach ${on ? 'on' : ''} ${secret ? 'secret' : ''}">
      <div class="ai">${secret ? '?' : a.icon}</div>
      <div class="grow">
        <b>${secret ? '???' : escapeHtml(a.name)}</b>
        <div class="ad">${secret ? `<i>${escapeHtml(a.hint)}</i>` : escapeHtml(a.desc)}</div>
        <div class="am">${on ? `<span class="good">✓ ${fmtTime(got[a.id])}</span>` : '<span class="muted">nicht freigeschaltet</span>'}<span class="ar">+${fmt(a.reward)} ¢</span></div>
      </div>
    </div>`;
  };

  return `<div class="ach-head">
      <div class="ring" style="--p:${pct}"><div><b>${pct}%</b><span>${done}/${ACHIEVEMENTS.length}</span></div></div>
      <div class="tiles grow">
        ${tile('Aufträge', `${QL.filter((q) => ps.questsDone?.[q.id]).length}/${QL.length}`, qi >= QL.length ? 'alle erledigt' : 'aktuell: ' + escapeHtml(QL[qi].title))}
        ${tile('Easter Eggs', `${eggsDone}/${eggs.length}`, eggsDone ? 'gut versteckt …' : 'die Welt hat Geheimnisse')}
        ${tile('Belohnungen', `${fmt(earned)} ¢`, 'bisher verdient', 'gold')}
      </div>
    </div>
    <div class="section-title">Aufträge · Early Game</div>
    <div class="quests">${quests}</div>
    <div class="section-title">Errungenschaften</div>
    <div class="ach-grid">${normal.map(card).join('')}</div>
    <div class="section-title">Easter Eggs · ${eggsDone}/${eggs.length} gefunden</div>
    <div class="ach-grid">${eggs.map(card).join('')}</div>`;
}

/** Rechte der Mitspieler: Tabelle zum An- und Ausschalten (nur beim Host) */
function rightsHtml(game) {
  const meta = game.state.meta,
    me = game.profile.profileId;
  const known = new Map([...game.host.players.values()].filter((p) => p.profileId !== me).map((p) => [p.profileId, p.name]));
  for (const pid of Object.keys(meta.rights || {})) if (!known.has(pid)) known.set(pid, game.state.team?.[pid]?.name || 'Spieler');
  if (!known.size) return '';
  const keys = Object.keys(RIGHTS);
  return `<div class="section-title" style="margin-top:16px">Rechte der Mitspieler</div>
    <table class="list rights"><tr><th>Name</th>${keys.map((k) => `<th title="${escapeHtml(RIGHTS[k].desc)}">${escapeHtml(RIGHTS[k].name)}</th>`).join('')}</tr>
    ${[...known]
      .map(([pid, name]) => `<tr><td>${escapeHtml(name)}</td>${keys.map((k) => `<td><input type="checkbox" ${allowed(meta, pid, k) ? 'checked' : ''} data-act="right" data-arg="${escapeHtml(pid)}|${k}"></td>`).join('')}</tr>`)
      .join('')}</table>
    <p class="muted small-note">Gilt sofort und bleibt in der Welt gespeichert.</p>`;
}

export function openPauseMenu(game, tab = 'game') {
  const net = game.net;
  const elsewhere = elsewhereOf(game);
  game.ui.openPanel({
    key: 'pause',
    side: true,
    cls: 'pause',
    title: (t) => PAUSE_TABS.find((x) => x.key === t)?.label || 'Menü',
    brand: `<div class="brand">DEEPCORE<small>Pause</small></div>`,
    navFooter: () => `<button class="danger block" data-act="exit">${net.isHost ? '⏻ Sitzung beenden' : '⏻ Welt verlassen'}</button>`,
    live: true,
    tab,
    tabs: PAUSE_TABS,
    render: (t) => {
      const meta = game.state.meta;
      const snap = game.snapshots.status;
      if (t === 'ach') return achievementsHtml(game);
      if (t === 'path') return pathHtml(game);
      if (t === 'team') return teamHtml(game);
      if (t === 'game') {
        const ps = game.playerState;
        const eco = game.state.economy;
        const { done, total } = game.achievements.counts();
        const mins = Math.floor((ps.stats.playTimeS || 0) / 60);
        return `<div class="world-banner">
            <div class="grow">
              <div class="label">Welt</div>
              <h3>${escapeHtml(meta.name)}</h3>
              <div class="muted">Seed <span class="mono">${escapeHtml(meta.seed)}</span> · ${net.isHost ? (net.lobbyOpen ? `Lobby offen · Code <b class="mono" style="color:var(--accent)">${net.code}</b>` : 'Einzelspieler') : 'Mitspieler'}</div>
            </div>
            <div class="save-state">${snap.lastSavedAt ? `<span class="good">● gespeichert</span><br><span class="muted">${fmtAgo(snap.lastSavedAt)}</span>` : '<span class="warn">● noch nicht gespeichert</span>'}</div>
          </div>
          <div class="tiles">
            ${tile('Credits', `${fmt(eco.credits)} ¢`, 'gemeinsame Kasse', 'gold')}
            ${tile('Tiefe', `${game.player.depth} m`, `tiefster Punkt ${fmt(ps.stats.deepest)} m`)}
            ${tile('Abgebaut', fmt(ps.stats.blocksMined), 'Blöcke')}
            ${tile('Erfolge', `${done}/${total}`, `Spielzeit ${mins >= 60 ? Math.floor(mins / 60) + ' h ' : ''}${mins % 60} min`)}
          </div>
          <div class="menu-actions">
            <button class="primary big" data-act="resume"><i>▶</i>Weiterspielen</button>
            <button class="big" data-act="recall"><i>🏠</i>Zurück zum Startpunkt <span class="key">H</span></button>
            <button class="big" data-act="save"><i>💾</i>${net.isHost ? 'Jetzt speichern' : 'Weltkopie speichern'} <span class="key">F5</span></button>
            <button class="big" data-act="export"><i>📤</i>Welt exportieren</button>
          </div>
          <div class="notice info">${net.isHost
            ? 'Du bist <b>Host</b>: Deine Simulation ist maßgeblich. Alle 2 Minuten und nach wichtigen Ereignissen wird ein Snapshot gespeichert und an alle Mitspieler verteilt.'
            : 'Du bist <b>Mitspieler</b>: Du speicherst automatisch eine vollständige Kopie der Welt. Nach Ende der Sitzung kannst du sie im Hauptmenü selbst hosten.'}</div>
          <div class="tech">Revision ${meta.rev} · Snapshot ${snap.lastSavedAt ? fmtTime(snap.lastSavedAt) : '–'} ${meta.snapshotId ? `(<span class="mono">${meta.snapshotId}</span>)` : ''} · World-ID <span class="mono">${meta.worldId}</span></div>`;
      }
      if (t === 'mp') {
        if (net.isHost) {
          const players = [...game.host.players.values()];
          const acks = game.snapshots.acks;
          return `${net.lobbyOpen
            ? `<div class="section-title">Einladungscode</div>
               <div class="row"><div class="code">${net.code}</div><button data-act="copy">Kopieren</button></div>
               <p class="muted">Mitspieler wählen im Hauptmenü „Beitreten“ und geben diesen Code ein. Max. ${GameConfig.net.maxPlayers} Spieler.</p>`
            : `<p>Die Welt läuft gerade nur lokal. Öffne eine Lobby, damit bis zu ${GameConfig.net.maxPlayers - 1} Freunde beitreten können.</p>
               <button class="primary" data-act="openLobby">Lobby öffnen</button>`}
            <div class="section-title" style="margin-top:16px">Spieler</div>
            <table class="list"><tr><th>Name</th><th>Verbindung</th><th class="num">Weltkopie</th><th></th></tr>
            ${players
              .map((p) => {
                const local = p.id === net.localId;
                const peer = net.peers.get(p.id);
                const ack = acks.get(p.id);
                const cur = ack && ack.snapshotId === game.snapshots.status.snapshotId;
                return `<tr><td><span style="color:${p.color}">●</span> ${escapeHtml(p.name)}${local ? ' (Host, du)' : ''}${elsewhere(p)}</td>
                  <td>${local ? '–' : peer ? (peer.mode === 'relay' ? '<span class="warn">Relay</span>' : 'direkt (WebRTC)') : '?'}</td>
                  <td class="num">${local ? `rev ${game.state.meta.rev}` : ack ? `<span class="${cur ? 'good' : 'warn'}">${cur ? '✓ aktuell' : 'älter'}</span> <span class="muted">rev ${ack.rev}</span>` : '<span class="muted">noch keine</span>'}</td>
                  <td class="num">${local ? '' : `<button class="small danger" data-act="kick" data-arg="${escapeHtml(p.id)}" title="Aus dieser Sitzung entfernen">Entfernen</button>`}</td></tr>`;
              })
              .join('')}</table>
            ${rightsHtml(game)}
            <div class="row" style="margin-top:12px">${net.lobbyOpen ? '<button data-act="closeLobby">Lobby schließen</button>' : ''}<button data-act="netTest">🔌 Verbindung testen</button></div>
            ${netTestHtml(netTestResult)}`;
        }
        return `<div class="stack">
          <div>Verbunden mit Welt <b>${escapeHtml(meta.name)}</b>, Code <span class="mono">${net.code}</span></div>
          <div>Verbindung: ${net.connectionMode === 'relay' ? '<span class="warn">über Relay-Server</span>' : '<span class="good">direkt (WebRTC)</span>'}</div>
          <div>Deine lokale Weltkopie: rev ${snap.rev} · ${snap.lastSavedAt ? fmtTime(snap.lastSavedAt) : 'noch nicht gespeichert'}</div>
          <div class="section-title" style="margin-top:8px">Spieler</div>
          ${game.remotePlayers
            .list()
            .map((p) => `<div><span style="color:${p.color}">●</span> ${escapeHtml(p.name)}${p.id === net.localId ? ' (du)' : ''}${elsewhere(p)}</div>`)
            .join('')}
        </div>`;
      }
      if (t === 'planets') {
        const st = game.state;
        const isHost = game.net.isHost;
        return `<p class="muted" style="margin-top:0;font-size:13px">Jeder Planet ist eine eigene Welt mit eigenen Schichten und Erzen. <b>Credits, Lager und Forschung reisen mit</b>; Maschinen, Kisten und Wegpunkte bleiben auf ihrem Planeten. Gereist wird mit der <b>Rakete</b>: Startrampe bauen (Shop → Maschinen → Raumfahrt), die Rakete in drei Etappen fertigstellen, mit Treibstoff aus der Raffinerie volltanken und einsteigen. Eine Tankfüllung reicht für Hin- und Rückflug; der erste Flug zu einem Planeten kostet zusätzlich die Erstflug-Ausrüstung.</p>
        <div class="cards">${PLANETS.map((p) => {
          const unlocked = st.planets.unlocked.includes(p.key);
          const here = st.meta.planet === p.key;
          const why = travelBlocker(p, st);
          const cost = !unlocked && p.unlock ? p.unlock : null;
          const afford = !cost || !missingFor(st.economy, cost).length;
          const ores = [...new Set(p.layers.flatMap((l) => l.ores.map((o) => o[0])))].slice(0, 6).map((k) => resourceName(k)).join(', ');
          let action = '';
          if (here) action = '<span class="good">● Ihr seid hier</span>';
          else if (why) action = `<span class="muted">🔒 ${escapeHtml(why)}</span>`;
          else action = `<span class="${afford ? 'good' : 'muted'}">🚀 Erreichbar mit der Rakete</span>`;
          return `<div class="card ${unlocked ? 'owned' : 'locked'}">
            <h3><span style="font-size:20px">${p.icon}</span> ${p.name}</h3>
            <div class="desc">${p.desc}</div>
            <div class="stats small-note">Härte ${p.layers[0].hard}–${p.layers.at(-1).hard}</div>
            <div class="stats muted small-note">Erze: ${escapeHtml(ores)}</div>
            ${cost ? `<div class="stats">Erstflug: <b>${escapeHtml(costLabel(cost))}</b></div>${sourcesHtml(game, cost)}` : ''}
            <div class="stats">${action}</div>
          </div>`;
        }).join('')}</div>`;
      }
      if (t === 'settings') {
        const s = game.profile.settings;
        const slider = (label, val, act, min, max, step, cur) => `<div class="setting"><div class="row"><span class="grow">${label}</span><b class="sv">${val}</b></div><input type="range" min="${min}" max="${max}" step="${step}" value="${cur}" data-act="${act}"/></div>`;
        return `<div class="settings">
          <div class="section-title">Steuerung</div>
          ${slider('Mausempfindlichkeit', s.sensitivity.toFixed(2), 'sens', 0.2, 3, 0.05, s.sensitivity)}
          <label class="setting toggle"><span class="grow">Maus-Y invertieren</span><input type="checkbox" data-act="invert" ${s.invertY ? 'checked' : ''}/><i class="sw"></i></label>
          <label class="setting toggle"><span class="grow">Automatisch auf Blöcke steigen<span class="muted small-note" style="display:block">Beim Laufen gegen eine 1 Block hohe Stufe automatisch hinauf. Aus: nur per Sprung.</span></span><input type="checkbox" data-act="autoStep" ${s.autoStep !== false ? 'checked' : ''}/><i class="sw"></i></label>
          <div class="setting"><div class="row"><span class="grow">Tastenbelegung</span><button class="small" data-act="keysOpen">⌨ ${keysOpen ? 'Schließen' : 'Ändern'}</button></div>${keysOpen ? keysHtml(s) : ''}</div>
          <div class="section-title">Anzeige</div>
          <div class="setting"><div class="row"><span class="grow">Größe der Anzeige</span></div>
            ${
              canZoom()
                ? `<div class="seg" style="display:flex;gap:6px;margin-top:6px">${UI_SIZES.map((v) => `<button class="small ${(s.uiSize || 100) === v ? 'primary' : ''}" style="flex:1" data-act="uiSize" data-arg="${v}">${v} %</button>`).join('')}</div>
            <div class="muted small-note" style="margin-top:6px">Vergrößert Schrift, Fenster und Anzeigen. Auf kleinen Bildschirmen wird sie begrenzt, damit alles hineinpasst.</div>`
                : '<div class="muted small-note">Im Browser: Strg und + oder −.</div>'
            }</div>
          <div class="setting"><div class="row"><span class="grow">Farben<span class="muted small-note" style="display:block">Farbenblind: Blau und Orange statt Grün und Rot, auch in der Bauvorschau.</span></span>${Object.entries(UI_COLORS)
            .map(([k, c]) => `<button class="small ${(s.uiColors || 'normal') === k ? 'primary' : ''}" data-act="uiColors" data-arg="${k}">${c.name}</button>`)
            .join(' ')}</div></div>
          <label class="setting toggle"><span class="grow">Hoher Kontrast<span class="muted small-note" style="display:block">Dunklere Flächen, hellere Schrift und deutliche Ränder.</span></span><input type="checkbox" data-act="uiContrast" ${s.uiContrast ? 'checked' : ''}/><i class="sw"></i></label>
          <div class="section-title">Grafik & Ton</div>
          <div class="setting"><div class="row"><span class="grow">Grafikqualität</span></div>
            <div class="seg" style="display:flex;gap:6px;margin-top:6px">${Object.entries(QUALITY).map(([k, q]) => `<button class="small ${(s.quality || 'high') === k ? 'primary' : ''}" style="flex:1" data-act="quality" data-arg="${k}">${q.name}</button>`).join('')}</div>
            <div class="muted small-note" style="margin-top:6px">Niedrig/Mittel: geringere Sichtweite und Auflösung – hilft auf schwachen Laptops. Hoch: Spiegelungen im Wasser (unten einzeln schaltbar) und Kantenglättung. Ultra: zusätzlich Schatten von Sonne und Mond und leuchtende Lichter.</div></div>
          <div class="setting"><div class="row"><span class="grow">Sichtweite</span></div>
            <div class="seg" style="display:flex;gap:6px;margin-top:6px">${Object.entries(VIEW_RANGES).map(([k, v]) => `<button class="small ${(s.view || 'auto') === k ? 'primary' : ''}" style="flex:1" data-act="view" data-arg="${k}">${v.name}</button>`).join('')}</div>
            <div class="muted small-note" style="margin-top:6px">So weit werden einzelne Blöcke gezeigt, dahinter folgt eine einfache Fernsicht. Kurz bringt am meisten FPS. Automatisch richtet sich nach der Grafikqualität.</div></div>
          <label class="setting toggle"><span class="grow">Spiegelungen im Wasser<span class="muted small-note" style="display:block">Bäume, Tiere, Gebäude und Himmel spiegeln sich in Flüssen und Seen. Aus: mehr FPS in Wassernähe.</span></span><input type="checkbox" data-act="waterMirror" ${(s.waterMirror ?? (QUALITY[s.quality] || QUALITY.high).water >= 2) ? 'checked' : ''}/><i class="sw"></i></label>
          <label class="setting toggle"><span class="grow">Auflösung automatisch anpassen<span class="muted small-note" style="display:block">Läuft das Spiel zu langsam, wird das 3D-Bild etwas gröber und später wieder scharf. Schrift und Fenster bleiben immer scharf.</span></span><input type="checkbox" data-act="autoScale" ${s.autoScale ? 'checked' : ''}/><i class="sw"></i></label>
          <label class="setting toggle"><span class="grow">Bildrate (FPS) anzeigen</span><input type="checkbox" data-act="fps" ${s.fps ? 'checked' : ''}/><i class="sw"></i></label>
          ${slider('Sichtfeld (FOV)', s.fov + '°', 'fov', 60, 100, 1, s.fov)}
          ${slider('Lautstärke', Math.round((s.volume ?? DEFAULT_VOLUME) * 100) + ' %', 'vol', 0, 1, 0.05, s.volume ?? DEFAULT_VOLUME)}
          ${slider('Musik', Math.round((s.music ?? DEFAULT_MUSIC) * 100) + ' %', 'mus', 0, 1, 0.05, s.music ?? DEFAULT_MUSIC)}
          ${soundtrackHtml(game)}
          <label class="setting toggle"><span class="grow">Vor Käufen mit Lagermaterial nachfragen<span class="muted small-note" style="display:block">Das Lager gehört allen Spielern der Welt.</span></span><input type="checkbox" data-act="confirmStorage" ${s.confirmStorage !== false ? 'checked' : ''}/><i class="sw"></i></label>
          <label class="setting toggle"><span class="grow">Titel beim Start eines Musikstücks anzeigen</span><input type="checkbox" data-act="trackInfo" ${s.trackInfo !== false ? 'checked' : ''}/><i class="sw"></i></label>
          <div class="setting"><div class="row"><span class="grow">Spielfigur<span class="muted small-note" style="display:block">Aussehen deiner Figur, wie Mitspieler sie sehen.</span></span><button class="small" data-act="character">🧑‍🚀 Charakter gestalten</button></div></div>
          <div class="setting"><div class="row"><span class="grow">Spielerfarbe</span></div>
            <div class="color-pick">${PLAYER_COLORS.map((c) => `<button class="swatch ${(s.color || '') === c ? 'on' : ''}" style="background:${c}" data-act="pcolor" data-arg="${c}" title="${c}"></button>`).join('')}</div>
            <div class="muted small-note" style="margin-top:6px">Für deine Figur, den Chat, die Karte und die Rangliste. Ist die Farbe schon vergeben, bekommst du eine freie.</div></div>
          <div class="setting"><div class="row"><span class="grow">Sprache / Language</span>${LANGUAGES.map((l) => `<button class="small ${language() === l.key ? 'primary' : ''}" data-act="lang" data-arg="${l.key}">${l.name}</button>`).join(' ')}</div></div>
          <div class="section-title">Shop-Design</div>
          ${shopThemeHtml(game)}
          <div class="section-title">Einsteiger</div>
          <label class="setting toggle"><span class="grow">Tutorial-Tipps anzeigen</span><input type="checkbox" data-act="tutorial" ${game.tutorial?.active ? 'checked' : ''}/><i class="sw"></i></label>
          <div class="setting"><div class="row"><span class="grow muted small-note">Kurze Einführung: Laufen, Graben, Verkaufen, Shop.</span><button class="small" data-act="tutorialRestart">Neu starten</button></div></div>
          <div class="section-title">Hilfe bei Problemen</div>
          <div class="setting"><div class="row"><span class="grow">DEEPCORE Version <b>${GameConfig.version}</b></span>
            ${window.deepcoreDesktop ? '<button class="small" data-act="openLogs">📄 Fehlerprotokoll öffnen</button>' : ''}</div>
            <div class="muted small-note" style="margin-top:6px">${window.deepcoreDesktop ? 'Bei Problemen diese Datei (deepcore.log) mitschicken – sie enthält nur technische Meldungen, keine Spielstände.' : 'Im Browser: Fehler stehen in der Entwicklerkonsole (F12).'}</div>
          </div>
        </div>`;
      }
      return controlsHtml(game);
    },
    actions: {
      pathShop: () => openShop(game, 'tools'),
      resume: () => game.resume(),
      recall: () => {
        game.resume();
        game.startRecall();
      },
      save: () => game.manualSave(),
      export: () => game.exportWorld(),
      exit: () => game.requestExit(),
      openLobby: () => game.openLobby(),
      closeLobby: () => game.closeLobby(),
      openLogs: () => window.deepcoreDesktop?.openLogs(),
      travel: async (key) => {
        const p = PLANETS.find((x) => x.key === key);
        if (!p) return;
        const first = !game.state.planets.unlocked.includes(key);
        const ok = await game.ui.confirm({
          title: `🚀 Reise nach ${p.name}`,
          html: `<p>${first ? `Rakete für <b>${escapeHtml(costLabel(p.unlock))}</b> bauen und` : 'Jetzt'} nach <b>${p.name}</b> fliegen?</p><p class="muted">Die Welt wird gespeichert und auf dem neuen Planeten neu geladen. Mitspieler fliegen automatisch mit.</p>`,
          ok: 'Start!',
        });
        if (ok) game.net.sendToHost({ t: 'travel', planet: key });
        else openPauseMenu(game, 'planets');
      },
      kick: async (pid) => {
        const p = game.host?.players.get(pid);
        if (!p) return;
        const ok = await game.ui.confirm({ title: 'Spieler entfernen', html: `<p><b>${escapeHtml(p.name)}</b> aus dieser Sitzung entfernen? Er kann bis zum Neustart der Lobby nicht wieder beitreten.</p>`, ok: 'Entfernen', danger: true });
        if (ok) game.host.kickPlayer(pid);
        openPauseMenu(game, 'mp');
      },
      netTest: async () => {
        netTestResult = 'running';
        game.ui.refresh();
        netTestResult = await runNetTest();
        game.ui.refresh();
      },
      copy: () => {
        navigator.clipboard?.writeText(net.code).then(
          () => game.ui.toast('Code kopiert.', 'good'),
          () => game.ui.toast('Kopieren nicht möglich – bitte abschreiben.', 'warn'),
        );
      },
      sens: (_, el) => game.updateSettings({ sensitivity: +el.value }),
      fov: (_, el) => game.updateSettings({ fov: +el.value }),
      vol: (_, el) => game.updateSettings({ volume: +el.value }),
      mus: (_, el) => game.updateSettings({ music: +el.value }),
      soundtrack: (k) => game.updateSettings({ soundtrack: k === 'auto' ? 'auto' : +k }),
      trackInfo: (_, el) => game.updateSettings({ trackInfo: el.checked }),
      confirmStorage: (_, el) => game.updateSettings({ confirmStorage: el.checked }),
      trackSkip: () => {
        game.music?.skip();
        setTimeout(() => game.ui.refresh(), 2200);
      },
      right: (arg, el) => {
        const [pid, right] = arg.split('|');
        game.net.sendToHost({ t: 'rights', pid, right, on: el.checked });
      },
      uiSize: (v) => game.updateSettings({ uiSize: +v }),
      uiColors: (k) => game.updateSettings({ uiColors: k }),
      uiContrast: (_, el) => game.updateSettings({ uiContrast: el.checked }),
      invert: (_, el) => game.updateSettings({ invertY: el.checked }),
      autoStep: (_, el) => game.updateSettings({ autoStep: el.checked }),
      quality: (k) => game.updateSettings({ quality: k }),
      shopTheme: (k) => game.updateSettings({ shopStyle: k }),
      character: () =>
        openCharacterEditor({
          ui: game.ui,
          profile: game.profile,
          onSave: (look, color) => {
            game.profile.look = look;
            if (color !== game.profile.settings.color) {
              game.updateSettings({ color });
              game.net.sendToHost({ t: 'pcolor', color });
            } else game.saveManager.saveProfile(game.profile);
            game.net.sendToHost({ t: 'plook', look });
            game.ui.toast('Charakter gespeichert.', 'good');
          },
          onClose: () => setTimeout(() => game.running && !game.ui.panelOpen && openPauseMenu(game, 'settings'), 0),
        }),
      pcolor: (c) => {
        game.updateSettings({ color: c });
        game.net.sendToHost({ t: 'pcolor', color: c });
      },
      teamSort: (k) => {
        teamSort = k;
        game.ui.refresh();
      },
      lang: (k) => {
        setLanguage(k);
        game.updateSettings({ lang: k });
      },
      fps: (_, el) => game.updateSettings({ fps: el.checked }),
      view: (k) => game.updateSettings({ view: k }),
      autoScale: (_, el) => game.updateSettings({ autoScale: el.checked }),
      waterMirror: (_, el) => game.updateSettings({ waterMirror: el.checked }),
      keysOpen: () => {
        keysOpen = !keysOpen;
        game.ui.refresh();
      },
      keysReset: () => game.updateSettings({ keys: {} }),
      bindKey: (id) => captureKey(game, id),
      tutorial: (_, el) => (el.checked ? game.tutorial?.restart() : game.tutorial?.disable()),
      tutorialRestart: () => {
        game.tutorial?.restart();
        game.ui.toast('Tutorial startet beim Weiterspielen von vorn.', 'info');
      },
    },
    // Schieberegler wirken sofort beim Ziehen (Anzeige + Wirkung); gespeichert wird beim Loslassen
    afterRender: (root) => {
      const FMT = { sens: (v) => (+v).toFixed(2), fov: (v) => v + '°', vol: (v) => Math.round(v * 100) + ' %', mus: (v) => Math.round(v * 100) + ' %' };
      const KEY = { sens: 'sensitivity', fov: 'fov', vol: 'volume', mus: 'music' };
      root.querySelectorAll('.setting input[type=range]').forEach((el) =>
        el.addEventListener('input', () => {
          const a = el.dataset.act;
          el.closest('.setting').querySelector('.sv').textContent = FMT[a](el.value);
          game.profile.settings[KEY[a]] = +el.value;
          game.applySettings();
        }),
      );
    },
  });
}

/** Einstellungen → Shop-Design: Automatisch oder ein freigeschaltetes Design fest wählen */
function shopThemeHtml(game) {
  const pick = unifiedShop(game) ? 'd' : game.profile.settings.shopStyle;
  const lvl = unlockedLevel(game);
  const active = themeIndex(game);
  const card = (key, name, sub, locked, on) =>
    `<button class="shop-pick-card ${on ? 'on' : ''}" ${locked ? 'disabled' : ''} data-act="shopTheme" data-arg="${key}">
      <span class="sp-prev sp-${key}"></span><b>${locked ? '🔒 ' : ''}${escapeHtml(name)}</b><small>${escapeHtml(sub)}</small></button>`;
  return `<div class="setting"><div class="shop-pick">
      ${card('d', 'Einheitlich', 'wie alle anderen Fenster', false, pick === 'd')}
      ${card('grow', 'Wächst mit', `immer die neueste Stufe (jetzt: ${SHOP_THEMES[lvl].name})`, false, pick === 'grow')}
      ${SHOP_THEMES.map((t, i) => card(t.key, t.name, i > lvl ? `ab ${t.depth} m Tiefe oder ${t.research} Forschungen` : pick !== 'd' && i === active ? 'aktiv' : 'freigeschaltet', i > lvl, pick === t.key)).join('')}
    </div>
    <div class="muted small-note" style="margin-top:6px">Neue Designs schaltet ihr mit dem Spielfortschritt frei: Handelskontor ab 150 m Tiefe oder 3 Forschungen, Mining Corporation ab 600 m Tiefe oder 10 Forschungen. Einmal freigeschaltet, bleiben sie für dich in allen Welten verfügbar.</div></div>`;
}

export function openHelp(game) {
  game.ui.openPanel({ key: 'help', title: '⌨️ Steuerung', narrow: true, render: () => controlsHtml(game) + '<p class="muted" style="font-size:13px">Tipp: Grabe dich nach unten, verkaufe an der Verkaufsstation, kaufe bessere Werkzeuge und stelle Maschinen auf.</p>' });
}
