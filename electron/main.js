/**
 * DEEPCORE – Desktop-App (Electron).
 *
 * Startet intern den Spielserver (Client + Lobby/Signalisierung) und öffnet ihn in einem
 * eigenen Fenster. Fester Port, damit die Speicherstände (IndexedDB, an die Adresse gebunden)
 * bei jedem Start wiedergefunden werden.
 *
 * Im LAN können Mitspieler die Lobby dieses PCs nutzen:
 * Menü -> Netzwerk (erweitert) -> ws://<IP-dieses-PCs>:47615/signal
 */
import { app, BrowserWindow, dialog, shell } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server/app.js';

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

async function createWindow() {
  try {
    await startServer({
      root: path.join(__dirname, '..', 'dist'),
      dataDir: path.join(app.getPath('userData'), 'server-data'),
      port: PORT,
      host: '0.0.0.0',
    });
  } catch (e) {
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
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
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

  // Externe Links im Standardbrowser öffnen
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Spiel speichert beim Schließen selbst (beforeunload)
  win.on('closed', () => (win = null));
  await win.loadURL(`http://127.0.0.1:${PORT}/`);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
