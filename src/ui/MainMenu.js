/**
 * Hauptmenü: Profil, Weltenliste (Hosten, Exportieren, Backups, Löschen),
 * neue Welt, Beitreten per Einladungscode, Import, Wiederherstellung.
 */
import { LANGUAGES, language, setLanguage } from '../core/i18n.js';
import { fmt, fmtAgo, fmtTime, escapeHtml } from '../core/util.js';
import { GameConfig } from '../core/GameConfig.js';
import { controlsHtml } from './MultiplayerUI.js';
import { openCharacterEditor, profilePortrait } from './CharacterEditor.js';
import { runNetTest, netTestHtml } from '../multiplayer/NetTest.js';

const TIPS = [
  'Die Schaufel ist auf Erde viel schneller als die Spitzhacke – wechsle mit [1] und [2].',
  'Ab 10 m Tiefe findest du Kalkstein – daraus werden Steinwerkzeuge.',
  'Jeder Seed erzeugt eigene Höhlensysteme. Höhlen sparen viel Grabarbeit!',
  'Leitern aus der Schnellleiste bringen dich sicher zurück nach oben, [H] teleportiert dich zum Startpunkt.',
  'Manche Errungenschaften sind versteckt. Augen (und Ohren) offen halten …',
  'Ein voller Rucksack ist kein Problem: Blöcke fallen als Items auf den Boden.',
  'Maschinen arbeiten nur, solange jemand aktiv spielt – wer 3 Minuten nichts tut, pausiert sie.',
  'Auf Höhlenböden liegt manchmal etwas Wertvolles.',
];

const PICK_SVG = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#6b4a2b" d="M7 7h2v2H7zM6 9h2v2H6zM5 10h2v2H5zM4 11h2v2H4zM3 12h2v2H3z"/><path fill="#8b5e34" d="M8 8h1v1H8zM7 9h1v1H7zM6 10h1v1H6zM5 11h1v1H5zM4 12h1v1H4z"/><path fill="#cfd8e3" d="M3 2h6v1h2v1h1v1h1v2h1v4h-2V8h-1V6h-1V5h-1V4H7V3H3z"/><path fill="#7b8794" d="M9 3h2v1h1v1h1v2h-1V6h-1V5h-1V4H9zM12 8h1v3h-1z"/></svg>`;

/** Hintergrund: Querschnitt durch die Erde – Himmel, Gras, Erde, Gestein, Kern, mit glimmenden Erzen */
function menuBackdrop() {
  const ores = ['#ffd23f', '#4fc3f7', '#ff7043', '#b388ff', '#69f0ae', '#e0e0e0'];
  let dots = '';
  for (let i = 0; i < 46; i++) {
    const top = 42 + Math.random() * 56;
    const col = ores[Math.floor(Math.random() * (top > 75 ? ores.length : 3))];
    dots += `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${top.toFixed(1)}%;background:${col};color:${col};animation-delay:${(Math.random() * 4).toFixed(2)}s;animation-duration:${(2.5 + Math.random() * 3).toFixed(2)}s"></i>`;
  }
  let stars = '';
  for (let i = 0; i < 40; i++) stars += `<b style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 34).toFixed(1)}%;animation-delay:${(Math.random() * 5).toFixed(2)}s"></b>`;
  return `<div class="menu-bg"><div class="sky">${stars}</div><div class="ground"><div class="grass"></div><div class="ores">${dots}</div></div><div class="vignette"></div></div>`;
}

export class MainMenu {
  constructor(app) {
    this.app = app;
    this.el = document.getElementById('menu');
  }

  hide() {
    this.el.classList.add('hidden');
  }

  async show() {
    this.el.classList.remove('hidden');
    await this.render();
  }

  async render() {
    const app = this.app;
    const worlds = await app.saveManager.listWorlds();
    const p = app.profile;
    const tip = TIPS[Math.floor(Math.random() * TIPS.length)];
    this.el.innerHTML = `${menuBackdrop()}
    <div class="menu-wrap">
      <header class="menu-hero">
        <div class="logo-wrap">
          <div class="logo-icon">${PICK_SVG}</div>
          <div>
            <h1 class="logo">DEEP<span>CORE</span></h1>
            <div class="tagline">Kooperatives Bergbau-, Idle- & Automatisierungsspiel</div>
          </div>
        </div>
        <div class="profile-chip">
          <button class="avatar portrait" data-act="character" title="Charakter gestalten" style="background-image:url(${profilePortrait(p.look, p.settings?.color || undefined, (url) => { const el = document.querySelector('.avatar.portrait'); if (el) el.style.backgroundImage = `url(${url})`; })})"><i class="edit">✎</i></button>
          <div class="field"><label>Spielername</label><input id="nameInput" maxlength="20" value="${escapeHtml(p.name)}" spellcheck="false"/></div>
          <button class="small" data-act="character">🧑‍🚀 Charakter</button>
          <div class="lang-switch">${LANGUAGES.map((l) => `<button class="small ${language() === l.key ? 'primary' : ''}" data-act="lang" data-arg="${l.key}">${l.key.toUpperCase()}</button>`).join('')}</div>
        </div>
      </header>

      <div class="menu-grid">
        <section class="menu-card worlds-card">
          <div class="card-head"><h2>Deine Welten</h2><span class="badge">${worlds.length}</span>
            <div class="push row" style="gap:6px">${worlds.length ? '<button class="small ghost" data-act="exportAll" title="Alle Welten samt Fortschritt in eine Datei – z. B. zum Umziehen vom Browser in die App">⤒ Alle exportieren</button>' : ''}<label><button class="small ghost" data-act="import" title="Welt- oder Sammel-Datei laden">⤓ Importieren</button><input type="file" id="importFile" accept=".json,application/json" class="hidden"/></label></div></div>
          ${worlds.length
            ? `<div class="world-list">${worlds.map((w) => this.worldRow(w)).join('')}</div>`
            : `<div class="empty-state"><div class="es-icon">⛏</div><b>Noch keine Welten</b><p class="muted">Erstelle rechts eine neue Welt oder tritt einem Freund bei – du erhältst dann automatisch eine eigene Kopie seiner Welt.</p></div>`}
        </section>

        <aside class="stack">
          <section class="menu-card accent">
            <div class="card-head"><h2>Neue Welt</h2></div>
            <div class="stack">
              <div class="mode-pick" id="modePick">
                <button data-act="mode" data-arg="" class="on"><i>⛏</i><b>Bergbau</b><span>Graben, Maschinen, Rakete</span></button>
                <button data-act="mode" data-arg="adventure"><i>⚔️</i><b>Abenteuer</b><span>Monster, Level, Ausrüstung</span></button>
              </div>
              <div class="field"><label>Name</label><input id="newName" maxlength="40" placeholder="Terra-Abbau ${worlds.length + 1}"/></div>
              <div class="field"><label>Seed <span class="muted">– bestimmt Höhlen, Biome & Erzadern</span></label>
                <div class="row"><input id="newSeed" class="grow mono" maxlength="30" placeholder="zufällig"/><button class="small ghost" data-act="dice" title="Zufälliger Seed">🎲</button></div></div>
              <button class="primary big" data-act="create">Welt erstellen & starten</button>
            </div>
          </section>
          <section class="menu-card">
            <div class="card-head"><h2>Beitreten</h2><span class="muted small-note">bis ${GameConfig.net.maxPlayers} Spieler</span></div>
            <div class="row"><input id="joinCode" class="grow mono code-input" maxlength="6" placeholder="CODE" spellcheck="false"/><button class="primary" data-act="join">Beitreten</button></div>
            <div class="muted small-note" style="margin-top:8px">Den Einladungscode zeigt der Host im Menü unter „Multiplayer“.</div>
          </section>
          <section class="menu-card">
            <details><summary>⌨ Steuerung</summary><div style="margin-top:12px">${controlsHtml()}</div></details>
            <details><summary>🌐 Netzwerk (erweitert)</summary>
              <div class="stack" style="margin-top:12px">
                <div class="muted small-note">Standard: Einladungscodes laufen verschlüsselt über öffentliche Gratis-Server – das Spiel selbst direkt zwischen den PCs. Nur für einen eigenen Lobby-Server etwas eintragen.</div>
                <div class="field"><label>Eigener Lobby-Server (optional)</label><input id="sigUrl" value="${escapeHtml(localStorage.getItem('deepcore.signalingUrl') || '')}" placeholder="leer = öffentliche Gratis-Server (z. B. ws://192.168.0.10:47615/signal)"/></div>
                <div class="field"><label>TURN-Server (JSON, optional)</label><input id="turnCfg" value="${escapeHtml(localStorage.getItem('deepcore.turn') || '')}" placeholder='{"urls":"turn:host:3478","username":"u","credential":"p"}'/></div>
                <div class="row"><button data-act="saveNet">Netzwerk speichern</button><button data-act="netTest">🔌 Verbindung testen</button></div>
                <div id="netTestOut"></div>
              </div>
            </details>
          </section>
        </aside>
      </div>
      <footer class="menu-foot"><span>💡 ${escapeHtml(tip)}</span><span class="muted">v${GameConfig.version}${app.saveManager.slot ? ` · Profil-Slot ${escapeHtml(app.saveManager.slot)}` : ''}</span></footer>
    </div>`;

    const $ = (id) => this.el.querySelector('#' + id);
    $('nameInput').addEventListener('change', (e) => {
      const name = e.target.value.trim().slice(0, 20) || 'Spieler';
      app.profile.name = name;
      app.saveManager.saveProfile(app.profile);
      app.ui.toast('Name gespeichert.', 'good');
    });
    $('joinCode').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.el.querySelector('[data-act="join"]').click();
    });
    $('importFile').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (f) app.importWorld(f).then(() => this.render());
      e.target.value = '';
    });

    let mode = '';
    // Ein zweiter Klick oder Enter, während schon geladen wird, startete sonst ein zweites Spiel daneben
    const once = (start) => async (...a) => {
      if (this.busy) return;
      this.busy = true;
      try {
        await start(...a);
      } finally {
        this.busy = false;
      }
    };
    const actions = {
      character: () =>
        openCharacterEditor({
          ui: app.ui,
          profile: app.profile,
          onSave: async (look, color) => {
            app.profile.look = look;
            app.profile.settings.color = color;
            await app.saveManager.saveProfile(app.profile);
            app.ui.toast('Charakter gespeichert.', 'good');
            this.render();
          },
        }),
      lang: (k) => {
        app.profile.settings.lang = k;
        app.saveManager.saveProfile(app.profile);
        setLanguage(k);
        this.render();
      },
      create: once(() => app.createWorld({ name: $('newName').value.trim() || $('newName').placeholder, seed: $('newSeed').value.trim(), mode: mode || null })),
      mode: (k) => {
        mode = k;
        for (const b of $('modePick').children) b.classList.toggle('on', b.dataset.arg === k);
        $('newName').placeholder = `${k ? 'Abenteuer' : 'Terra-Abbau'} ${worlds.length + 1}`;
      },
      join: once(() => {
        const code = $('joinCode').value.trim().toUpperCase();
        if (!/^[A-Z0-9]{6}$/.test(code)) return app.ui.toast('Bitte einen 6-stelligen Einladungscode eingeben.', 'warn');
        return app.joinGame(code);
      }),
      play: once((id) => app.hostWorld(id)),
      export: (id) => app.saveManager.exportWorld(id, app.profile.profileId),
      del: async (id) => {
        const w = worlds.find((x) => x.worldId === id);
        const ok = await app.ui.confirm({ title: 'Welt löschen?', html: `„${escapeHtml(w.name)}“ wird inklusive Backups von diesem Gerät gelöscht. Kopien deiner Mitspieler bleiben erhalten.`, ok: 'Löschen', danger: true });
        if (ok) {
          await app.saveManager.deleteWorld(id);
          this.render();
        }
      },
      backups: (id) => this.showBackups(id),
      recover: async (id) => {
        await app.restoreRecovery(id);
        this.render();
      },
      import: () => $('importFile').click(),
      exportAll: () => app.exportAll(),
      dice: () => {
        $('newSeed').value = Math.random().toString(36).slice(2, 10);
      },
      netTest: async () => {
        $('netTestOut').innerHTML = netTestHtml('running');
        $('netTestOut').innerHTML = netTestHtml(await runNetTest());
      },
      saveNet: () => {
        const url = $('sigUrl').value.trim();
        const turn = $('turnCfg').value.trim();
        if (turn) {
          try {
            JSON.parse(turn);
          } catch {
            return app.ui.toast('TURN-Konfiguration ist kein gültiges JSON.', 'warn');
          }
        }
        url ? localStorage.setItem('deepcore.signalingUrl', url) : localStorage.removeItem('deepcore.signalingUrl');
        turn ? localStorage.setItem('deepcore.turn', turn) : localStorage.removeItem('deepcore.turn');
        app.ui.toast('Netzwerkeinstellungen gespeichert.', 'good');
      },
    };
    this.el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => actions[b.dataset.act]?.(b.dataset.arg)));
  }

  worldRow(w) {
    const d = Math.max(0, w.deepest || 0);
    // Tiefenmesser: Markierung auf einer logarithmischen Skala bis 2.500 m
    const pos = Math.min(100, (Math.log10(1 + d) / Math.log10(2501)) * 100);
    return `<div class="world">
      <div class="strata" title="Tiefster Punkt ${d} m"><i style="top:${pos}%"></i></div>
      <div class="grow">
        <h3>${escapeHtml(w.name)}</h3>
        <div class="chips">
          ${w.mode === 'adventure' ? `<span class="chip adv">⚔️ Abenteuer</span><span class="chip gold">Level ${w.heroLevel}</span>` : `<span class="chip gold">${fmt(w.credits)} ¢</span>`}
          <span class="chip">⬇ ${fmt(d)} m</span>
          ${w.mode === 'adventure' ? '' : `<span class="chip">⚙ ${w.machines} Maschinen</span>`}
        </div>
        <div class="meta">gespeichert ${fmtAgo(w.savedAt)} · zuletzt gehostet von ${escapeHtml(w.lastHost || '–')} · rev ${w.rev}</div>
        ${w.recovery ? `<div class="meta warn">⚠ Wiederherstellungspunkt mit neuerem Stand (rev ${w.recovery.rev}, ${fmtAgo(w.recovery.at)}) – evtl. nach Absturz. <button class="small" data-act="recover" data-arg="${w.worldId}">Wiederherstellen</button></div>` : ''}
      </div>
      <div class="world-actions">
        <button class="primary play" data-act="play" data-arg="${w.worldId}">▶ Spielen / Hosten</button>
        <div class="row" style="gap:4px">
          <button class="small ghost" data-act="export" data-arg="${w.worldId}" title="Als Datei exportieren">Export</button>
          <button class="small ghost" data-act="backups" data-arg="${w.worldId}">Backups</button>
          <button class="small ghost danger" data-act="del" data-arg="${w.worldId}" title="Löschen">✕</button>
        </div>
      </div>
    </div>`;
  }

  async showBackups(worldId) {
    const app = this.app;
    const list = await app.saveManager.listBackups(worldId);
    app.ui.openPanel({
      title: 'Backups',
      narrow: true,
      render: () =>
        list.length
          ? `<table class="list"><tr><th>Zeit</th><th>rev</th><th>Grund</th><th></th></tr>${list
              .map((b) => `<tr><td>${fmtTime(b.at)}</td><td>${b.rev}</td><td class="muted">${escapeHtml(b.reason || '')}</td><td class="num"><button class="small" data-act="restore" data-arg="${b.id}">Zurückspielen</button></td></tr>`)
              .join('')}</table>`
          : '<p class="muted">Keine Backups vorhanden.</p>',
      actions: {
        restore: async (id) => {
          const meta = await app.saveManager.restoreBackup(+id);
          app.ui.closePanel();
          app.ui.toast(`Backup (rev ${meta.rev}) wiederhergestellt. Der vorherige Stand wurde gesichert.`, 'good');
          this.render();
        },
      },
    });
  }
}
