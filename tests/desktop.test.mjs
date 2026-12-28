/** Server und Desktop-App: Kaputte Anfragen beenden den Server nicht, ein Update nie das laufende Spiel, und nach einem Absturz lädt es neu */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { WebSocket } from 'ws';
import { startServer } from '../server/app.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const folder = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deepcore-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('Server: Kaputte Adressen und Nachrichten scheitern nur für sich, alle anderen spielen weiter', async (t) => {
  const dir = folder(t),
    root = path.join(dir, 'dist');
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, 'index.html'), 'Spiel');
  fs.writeFileSync(path.join(root, 'locked.js'), 'x');
  fs.mkdirSync(path.join(dir, 'dist-geheim'));
  fs.writeFileSync(path.join(dir, 'dist-geheim', 'a.txt'), 'geheim');
  const server = await startServer({ root, dataDir: path.join(dir, 'data'), port: 0, host: '127.0.0.1' }),
    { port } = server.address();
  t.after(() => server.close());
  const get = (p) =>
    new Promise((ok) => {
      const q = http.get({ host: '127.0.0.1', port, path: p, agent: false }, (a) => {
        let text = '';
        a.on('data', (d) => (text += d));
        a.on('end', () => ok([a.statusCode, text]));
      });
      q.on('error', (e) => ok([e.code]));
    });
  assert.deepEqual(await get('/'), [200, 'Spiel']);
  assert.equal((await get('/%'))[0], 400);
  assert.equal((await get('/a%00b'))[0], 400);
  assert.equal((await get('/..%2fdist-geheim/a.txt'))[0], 403, 'der Nachbarordner ist tabu');
  // Datei lässt sich nicht lesen (gesperrt, gerade ersetzt)
  const real = fs.createReadStream;
  fs.createReadStream = (f, ...a) => (String(f).endsWith('locked.js') ? real(path.join(dir, 'gibt-es-nicht'), ...a) : real(f, ...a));
  assert.equal((await get('/locked.js'))[0], 500);
  fs.createReadStream = real;

  const talk = async (say) => {
    const w = new WebSocket(`ws://127.0.0.1:${port}/signal`);
    w.on('error', () => {});
    await new Promise((ok) => w.once('open', ok));
    say(w);
    await wait(60);
    w.terminate();
  };
  await talk((w) => ['null', '5', '"x"', '[]', '{'].forEach((m) => w.send(m)));
  await talk((w) => w._socket.write(Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff]))); // kein gültiges Paket
  assert.deepEqual(await get('/'), [200, 'Spiel']);
});

/** electron/main.js mit nachgebildetem Electron starten. Die Zeit läuft dabei fast = 200-mal so schnell. */
const real = globalThis.setTimeout;
let runs = 0;
async function desktop(t, updater = { checkForUpdates: async () => {} }) {
  const dir = folder(t),
    log = [],
    windows = [];
  class Win extends EventEmitter {
    constructor(o) {
      super();
      this.splash = o.frame === false;
      this.urls = [];
      this.webContents = Object.assign(new EventEmitter(), { executeJavaScript: async () => {}, setWindowOpenHandler() {} });
      windows.push(this);
    }
    async loadURL(u) {
      this.urls.push(u);
      real(() => this.emit('ready-to-show'), 1);
    }
    show() {
      log.push(this.splash ? 'Startfenster' : 'Spiel');
    }
    close() {
      this.gone = true;
      this.emit('closed');
    }
    isDestroyed() {
      return !!this.gone;
    }
    removeMenu() {}
  }
  const up = Object.assign(new EventEmitter(), { quitAndInstall: () => log.push('Installation') }, updater);
  globalThis.__electron = {
    app: Object.assign(new EventEmitter(), { isPackaged: true, getPath: () => dir, getVersion: () => '0.0.0', requestSingleInstanceLock: () => true, quit: () => log.push('Ende'), whenReady: async () => {} }),
    BrowserWindow: Win,
    dialog: { showErrorBox: () => log.push('Fehler'), showMessageBoxSync: () => (log.push('Frage'), 1) },
    shell: {},
    ipcMain: { handle() {}, on() {} },
    updater: up,
  };
  const src = {
    electron: 'export const { app, BrowserWindow, dialog, shell, ipcMain } = globalThis.__electron;',
    'electron-updater': 'export default { autoUpdater: globalThis.__electron.updater };',
    '../server/app.js': 'export const startServer = async () => {};',
  };
  const hooks = mod.registerHooks({
    resolve: (s, c, next) => (s in src && c.parentURL?.includes('/electron/main.js') ? { url: `stub:${s}?${runs}`, shortCircuit: true } : next(s, c)),
    load: (u, c, next) => (u.startsWith('stub:') ? { format: 'module', source: src[u.slice(5).split('?')[0]], shortCircuit: true } : next(u, c)),
  });
  const before = ['uncaughtException', 'unhandledRejection'].map((e) => [e, process.listeners(e)]);
  globalThis.setTimeout = (f, ms = 0, ...a) => real(f, ms / 200, ...a);
  t.after(() => {
    globalThis.setTimeout = real;
    hooks.deregister();
    for (const [e, l] of before) for (const f of process.listeners(e)) if (!l.includes(f)) process.off(e, f);
  });
  await import(`../electron/main.js?${runs++}`);
  for (let i = 0; i < 200 && !log.includes('Spiel') && !log.includes('Installation'); i++) await new Promise((r) => real(r, 5));
  return { log, windows, up, game: windows.find((w) => !w.splash), text: () => fs.readFileSync(path.join(dir, 'logs', 'deepcore.log'), 'utf8') };
}
const hooked = { skip: !mod.registerHooks && 'braucht Node 22.15 oder neuer' };

test('Update: Vor dem Start wird es installiert, im laufenden Spiel erst beim Beenden', { skip: hooked.skip || (process.platform !== 'win32' && 'nur in der Windows-App') }, async (t) => {
  await t.test('Download schnell fertig', async (u) => {
    const d = await desktop(u, {
      async checkForUpdates() {
        this.emit('update-available', { version: '9.9.9' });
        this.emit('update-downloaded', { version: '9.9.9' });
      },
    });
    assert.ok(d.log.includes('Installation') && !d.log.includes('Spiel'));
  });
  await t.test('Antwort kommt erst, als das Spiel schon läuft', async (u) => {
    const d = await desktop(u);
    assert.ok(d.log.includes('Spiel'), 'nach kurzer Wartezeit geht es ohne Update los');
    d.up.emit('update-available', { version: '9.9.9' });
    d.up.emit('update-downloaded', { version: '9.9.9' });
    await new Promise((r) => real(r, 30));
    assert.ok(!d.log.includes('Installation'), 'das Spiel läuft weiter');
    assert.equal(d.up.autoInstallOnAppQuit, true);
    assert.match(d.text(), /9\.9\.9 geladen – wird beim Beenden installiert/);
  });
});

test('Absturz des Spielprozesses: einmal lädt es von selbst neu, beim zweiten Mal kurz danach fragt es', hooked, async (t) => {
  const d = await desktop(t),
    crash = async () => {
      d.game.webContents.emit('render-process-gone', {}, { reason: 'crashed', exitCode: 5 });
      await new Promise((r) => real(r, 30));
    };
  assert.equal(d.game.urls.length, 1);
  await crash();
  assert.match(d.game.urls[1] || '', /\/#absturz$/);
  assert.ok(!d.log.includes('Frage'));
  await crash();
  assert.deepEqual(d.log.slice(-2), ['Frage', 'Ende']);
  assert.equal(d.game.urls.length, 2);
  assert.match(d.text(), /Spielprozess beendet: crashed/);
});
