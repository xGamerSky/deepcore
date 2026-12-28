/**
 * DEEPCORE – Desktop-App (Electron).
 *
 * Startet intern den Spielserver (Client + Lobby/Signalisierung) und öffnet ihn in einem
 * eigenen Fenster. Fester Port, damit die Speicherstände (IndexedDB, an die Adresse gebunden)
 * bei jedem Start wiedergefunden werden.
 *
 * Im LAN können Mitspieler die Lobby dieses PCs nutzen:
 * Menü -> Netzwerk (erweitert) -> ws://<IP-dieses-PCs>:47615/signal
 *
 * Updates: Beim Start prüft die App (installierte Windows-Version) auf GitHub-Releases, ob es eine
 * neue Version gibt, lädt sie herunter, installiert sie und startet neu – bevor das Spiel öffnet.
 * Ohne Internet oder bei Fehlern geht es nach kurzer Wartezeit einfach mit der aktuellen Version weiter.
 * Kommt das Update erst danach an, wird es beim Beenden installiert.
 */
import { app, BrowserWindow, dialog, shell, ipcMain } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import updaterPkg from 'electron-updater';
import { startServer } from '../server/app.js';

const { autoUpdater } = updaterPkg;

// ---------------------------------------------------------------- Fehlerprotokoll
// %APPDATA%/DEEPCORE/logs/deepcore.log – Warnungen/Fehler aus App und Spiel, max. ~1 MB (dann rotiert)

const LOG_DIR = path.join(app.getPath('userData'), 'logs');
const LOG_FILE = path.join(LOG_DIR, 'deepcore.log');
function log(level, text) {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 1024 * 1024) fs.renameSync(LOG_FILE, LOG_FILE + '.1');
    fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] [${level}] ${String(text).replace(/\s+$/, '')}\n`);
  } catch {}
}
log('info', `DEEPCORE ${app.getVersion()} startet (${process.platform} ${process.arch}, Electron ${process.versions.electron})`);
process.on('uncaughtException', (e) => log('error', 'Hauptprozess: ' + (e?.stack || e)));
process.on('unhandledRejection', (e) => log('error', 'Hauptprozess (Promise): ' + (e?.stack || e)));
ipcMain.handle('deepcore:open-logs', () => {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  if (!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE, '');
  shell.showItemInFolder(LOG_FILE);
});
ipcMain.handle('deepcore:log-path', () => LOG_FILE);
ipcMain.on('deepcore:log', (_e, text) => log('game', text));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 47615;

let win = null;

// Nur eine Instanz (zwei Instanzen würden sich den Port und die Speicherstände teilen)
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

// ---------------------------------------------------------------- Start-/Update-Fenster

const SPLASH_HTML = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;height:100%;background:#0d1117;color:#e6edf3;font:14px system-ui,Segoe UI,sans-serif;-webkit-user-select:none;user-select:none}
  body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;-webkit-app-region:drag}
  h1{margin:0;font-size:30px;letter-spacing:8px;color:#ffb347;text-shadow:0 2px 0 #7a3d00}
  #s{color:#9aa7b4;min-height:18px}
  .bar{width:300px;height:8px;border-radius:4px;background:#1f2733;overflow:hidden}
  #b{height:100%;width:0;background:linear-gradient(90deg,#ff9f1a,#ffd36a);transition:width .2s}
  .bar.idle #b{width:35%;animation:m 1.1s ease-in-out infinite alternate}
  @keyframes m{from{margin-left:0}to{margin-left:65%}}
  small{color:#5b6673}
</style></head><body><h1>DEEPCORE</h1><div id="s">Starte …</div><div class="bar idle" id="bar"><div id="b"></div></div><small>Version ${app.getVersion()}</small></body></html>`;

let splash = null;
function showSplash() {
  splash = new BrowserWindow({ width: 420, height: 240, frame: false, resizable: false, backgroundColor: '#0d1117', show: false, icon: path.join(__dirname, '..', 'build', 'icon.png') });
  splash.once('ready-to-show', () => splash?.show());
  splash.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(SPLASH_HTML));
}
function splashStatus(text, pct = null) {
  if (!splash || splash.isDestroyed()) return;
  const js = `document.getElementById('s').textContent=${JSON.stringify(text)};` + (pct === null ? '' : `document.getElementById('bar').classList.remove('idle');document.getElementById('b').style.width='${Math.round(pct)}%';`);
  splash.webContents.executeJavaScript(js).catch(() => {});
}
function closeSplash() {
  if (splash && !splash.isDestroyed()) splash.close();
  splash = null;
}

/**
 * Sucht nach einem Update und installiert es gegebenenfalls.
 * @returns {Promise<boolean>} true, wenn die App für die Installation neu startet
 */
function checkForUpdates() {
  // Nur die installierte Windows-Version kann sich selbst aktualisieren
  if (!app.isPackaged || process.platform !== 'win32' || process.env.PORTABLE_EXECUTABLE_DIR) return Promise.resolve(false);
  return new Promise((resolve) => {
    let finished = false;
    const done = (restart) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve(restart);
    };
    // Kein Netz / GitHub langsam: nicht ewig warten
    let timer = setTimeout(() => done(false), 8000);
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('checking-for-update', () => splashStatus('Suche nach Updates …'));
    autoUpdater.on('update-not-available', () => {
      log('info', 'Update-Prüfung: aktuell');
      done(false);
    });
    autoUpdater.on('error', (e) => {
      log('warn', 'Update-Prüfung fehlgeschlagen: ' + (e?.message || e));
      done(false);
    });
    autoUpdater.on('update-available', (info) => {
      clearTimeout(timer);
      timer = setTimeout(() => done(false), 10 * 60 * 1000);
      splashStatus(`Update ${info.version} wird geladen …`, 0);
    });
    autoUpdater.on('download-progress', (p) => splashStatus(`Update wird geladen … ${Math.round(p.percent)} %`, p.percent));
    autoUpdater.on('update-downloaded', (info) => {
      // Die Wartezeit war um, das Spiel läuft schon: nicht mittendrin beenden (autoInstallOnAppQuit installiert beim Schließen)
      if (finished) return log('info', `Update ${info.version} geladen – wird beim Beenden installiert`);
      log('info', `Update ${info.version} geladen – installiere`);
      splashStatus(`Installiere Version ${info.version} …`, 100);
      done(true);
      setTimeout(() => autoUpdater.quitAndInstall(true, true), 600);
    });
    autoUpdater.checkForUpdates().catch(() => done(false));
  });
}

async function createWindow() {
  showSplash();
  if (await checkForUpdates()) return; // App startet nach der Installation neu
  splashStatus('Lade Welt …');
  try {
    await startServer({
      root: path.join(__dirname, '..', 'dist'),
      dataDir: path.join(app.getPath('userData'), 'server-data'),
      port: PORT,
      host: '0.0.0.0',
    });
  } catch (e) {
    closeSplash();
    dialog.showErrorBox(
      'DEEPCORE konnte nicht starten',
      e.code === 'EADDRINUSE' ? `Port ${PORT} wird bereits von einem anderen Programm benutzt.` : String(e.message || e),
    );
    app.quit();
    return;
  }

  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    title: 'DEEPCORE',
    backgroundColor: '#0d1117',
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
      backgroundThrottling: false, // Host-Simulation läuft auch im Hintergrund weiter
    },
  });
  win.removeMenu();

  // F11 = Vollbild, Strg+Shift+I = Entwicklerwerkzeuge (Fehlersuche)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    } else if (input.key.toLowerCase() === 'i' && input.control && input.shift) {
      win.webContents.toggleDevTools();
      e.preventDefault();
    }
  });

  // Warnungen und Fehler des Spiels mitschreiben
  win.webContents.on('console-message', (e) => {
    const lvl = e.level ?? e.message?.level;
    const text = e.message ?? '';
    if (lvl === 'warning' || lvl === 'error' || lvl >= 2) log(lvl === 'warning' || lvl === 2 ? 'warn' : 'error', `${text} (${e.sourceId || ''}:${e.lineNumber || ''})`);
  });
  // Stürzt der Spielprozess ab (z. B. Arbeitsspeicher voll), bliebe das Fenster leer: neu laden, das Spiel meldet es dann.
  // Beim zweiten Mal kurz hintereinander fragen, damit daraus keine Endlosschleife wird
  let lastCrash = -Infinity;
  win.webContents.on('render-process-gone', (_e, d) => {
    log('error', `Spielprozess beendet: ${d.reason} (Code ${d.exitCode})`);
    if (d.reason === 'clean-exit' || !win) return;
    const again = performance.now() - lastCrash < 60000;
    lastCrash = performance.now();
    if (again && dialog.showMessageBoxSync(win, { type: 'error', title: 'DEEPCORE', message: 'Das Spiel ist erneut abgestürzt.', detail: `Dein letzter Speicherstand ist noch da. Was passiert ist, steht in\n${LOG_FILE}`, buttons: ['Neu starten', 'Beenden'], cancelId: 1 }) === 1) return app.quit();
    setTimeout(() => win?.loadURL(`http://127.0.0.1:${PORT}/#absturz`).catch((e) => log('error', 'Neu laden: ' + e.message)), 500);
  });
  win.webContents.on('unresponsive', () => log('warn', 'Spiel reagiert nicht'));

  // Externe Links im Standardbrowser öffnen
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Spiel speichert beim Schließen selbst (beforeunload)
  win.on('closed', () => (win = null));
  win.once('ready-to-show', () => {
    closeSplash();
    win.show();
  });
  await win.loadURL(`http://127.0.0.1:${PORT}/`);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
