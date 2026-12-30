/**
 * Pausemenü mit Multiplayer-Lobby, Planetenübersicht und Steuerung. Die Einstellungen stehen in SettingsUI.js.
 */
import { PAD_CONTROLS } from '../core/Pad.js';
import { RIGHTS, allowed } from '../multiplayer/Rights.js';
import { fmt, fmtAgo, fmtTime, escapeHtml } from '../core/util.js';
import { ACHIEVEMENTS, QUESTS, questsFor } from '../progression/Achievements.js';
import { researchCount } from '../progression/Research.js';
import { PLANETS, travelBlocker, planetByKey } from '../progression/PlanetManager.js';
import { GameConfig } from '../core/GameConfig.js';
import { ACTIONS, keyFor, keyLabel } from '../core/KeyBindings.js';
import { pathHtml } from './PathUI.js';
import { sourcesHtml } from './SourcesUI.js';
import { openShop } from './ShopUI.js';
import { missingFor, costLabel } from '../resources/Economy.js';
import { resourceName } from '../world/BlockRegistry.js';
import { runNetTest, netTestHtml } from '../multiplayer/NetTest.js';
import { openSettings } from './SettingsUI.js';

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
  ['O', 'Musikplayer: alle Soundtracks, Favoriten und Lautstärke'],
  ['B', 'Bau-Modus (Maschinen platzieren), Mausrad wechselt'],
  ['X', 'Anvisierte Maschine abbauen'],
  ['C', 'Abbaufläche umschalten (5×5 → 3×3 → einzelner Block), wenn Upgrade gekauft'],
  ['H', 'Zurück zum Startpunkt (auch im Menü [Esc])'],
  ['Rechtsklick', 'Gegenstand in der Hand benutzen: Block, Leiter oder Fackel setzen (Linksklick nimmt Leiter/Fackel ab), Eimer schöpfen bzw. ausgießen, Enterhaken schießen'],
  ['W / Leertaste', 'An einer Leiter: hoch bis zum Leiterende, [Shift] festhalten'],
  ['F', 'Enterhaken schießen (bis 24 m), [Leertaste] lässt los'],
  ['G', 'Dynamit werfen (Zündzeit 2,5 s)'],
  ['R', 'Erzscanner (Erze durch Wände sehen), mit dem Bauplaner: Plan drehen'],
  ['U', 'Echolot: horcht nach Riesenhöhlen und Orten der Tiefe'],
  ['L', 'Fundbuch: Mineralien, Tiefenschlüssel und Schatzkarten'],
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

/** Zusätzliche Tasten im Abenteuermodus; die der Maschinen entfallen dort */
const ADV_CONTROLS = [
  ['Linksklick (halten)', 'Mit der Waffe angreifen, mit einem Werkzeug abbauen'],
  ['Rechtsklick', 'Besondere Fähigkeit der Waffe (kostet Ausdauer), sonst Block oder Fackel setzen'],
  ['F', 'Zweite Fähigkeit der Waffe (ab Level 3)'],
  ['R', 'Meisterschlag der Waffe, lädt etwa 45 Sekunden (ab Level 6)'],
  ['Q', 'Ausweichen in Laufrichtung: dabei trifft dich nichts, kostet aber viel Ausdauer'],
  ['C', 'Heiltrank trinken'],
  ['Tab / I / K', 'Held: Ausrüstung anlegen, Rucksack und Aufträge'],
  ['1–9 / Mausrad', 'Waffe, Werkzeug oder Block in die Hand nehmen'],
];
const NOT_IN_ADV = ['1 – 9 · Mausrad', 'E', 'J', 'N', 'B', 'X', 'C', 'V', 'F', 'G', 'R', 'Linksklick (halten)', 'Rechtsklick', 'Tab / I'];

export function controlsHtml(game = null) {
  // Eigene Tastenbelegung in der Übersicht anzeigen (Standard-Beschriftung -> neue Taste)
  const custom = game?.profile?.settings?.keys || {};
  const swap = {};
  for (const a of ACTIONS) if (custom[a.id] && custom[a.id] !== a.def) swap[keyLabel(a.def)] = keyLabel(custom[a.id]);
  const relabel = (x) => x.split(' ').map((t) => swap[t] || t).join(' ');
  const keys = (k, own = relabel) => k.split(/ (·|\/) /).filter((x) => x !== '·' && x !== '/').map((x) => `<span class="key">${own(x)}</span>`).join('');
  const grid = (list, own) => `<div class="kbd-grid">${list.map(([k, d]) => `<div class="kk">${keys(k, own)}</div><div>${d}</div>`).join('')}</div>`;
  const list = game?.adventure ? [...CONTROLS.slice(0, 4), ...ADV_CONTROLS, ...CONTROLS.slice(4).filter(([k]) => !NOT_IN_ADV.includes(k))] : CONTROLS;
  return `${grid(list)}<div class="section-title" style="margin-top:18px">Controller</div>${grid(PAD_CONTROLS, (x) => x)}`;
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

/** Fenster „Einstellungen“ mit Rückweg ins Pausemenü */
const showSettings = (game, tab) => openSettings(game, { back: () => openPauseMenu(game), controls: () => openHelp(game) }, tab);

export function openPauseMenu(game, tab = 'game') {
  if (!game.running) return; // Spiel ist vorbei: Eine Rückfrage war noch offen, als der Host beendet hat
  if (tab === 'settings') return showSettings(game);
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
    tabs: PAUSE_TABS.filter((t) => !game.adventure || !['ach', 'path', 'team', 'planets'].includes(t.key)).map((t) => (t.key === 'settings' ? { ...t, open: () => showSettings(game) } : t)),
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
            ${game.adventure ? tile('Level', fmt(game.adventure.hero.level), `${fmt(game.adventure.hero.gold)} Gold`, 'gold') : tile('Credits', `${fmt(eco.credits)} ¢`, 'gemeinsame Kasse', 'gold')}
            ${tile('Tiefe', `${game.player.depth} m`, `tiefster Punkt ${fmt(ps.stats.deepest)} m`)}
            ${tile('Abgebaut', fmt(ps.stats.blocksMined), 'Blöcke')}
            ${tile(game.adventure ? 'Besiegt' : 'Erfolge', game.adventure ? fmt(game.adventure.hero.kills) : `${done}/${total}`, `Spielzeit ${mins >= 60 ? Math.floor(mins / 60) + ' h ' : ''}${mins % 60} min`)}
          </div>
          <div class="menu-actions">
            <button class="primary big" data-act="resume"><i>▶</i>Weiterspielen</button>
            <button class="big" data-act="recall"><i>🏠</i>Zurück zum Startpunkt <span class="key">${escapeHtml(keyLabel(keyFor(game.profile.settings?.keys, 'home')))}</span></button>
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
      right: (arg, el) => {
        const [pid, right] = arg.split('|');
        game.net.sendToHost({ t: 'rights', pid, right, on: el.checked });
      },
      teamSort: (k) => {
        teamSort = k;
        game.ui.refresh();
      },
    },
  });
}

export function openHelp(game) {
  game.ui.openPanel({ key: 'help', title: '⌨️ Steuerung', narrow: true, render: () => controlsHtml(game) + '<p class="muted" style="font-size:13px">Tipp: Grabe dich nach unten, verkaufe an der Verkaufsstation, kaufe bessere Werkzeuge und stelle Maschinen auf.</p>' });
}
