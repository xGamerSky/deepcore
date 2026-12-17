/**
 * DEEPCORE – eigenständiger Server.
 * Liefert den gebauten Client (dist/) aus und stellt die Signalisierung unter /signal bereit.
 *
 *   npm run build && npm start      ->  http://localhost:8080
 *   PORT=3000 npm start             ->  anderer Port
 *   DEEPCORE_OPEN=1 npm start       ->  öffnet das Spiel danach automatisch im Browser (so starten es die Start-Dateien)
 */
import path from 'node:path';
import os from 'node:os';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const OPEN = !!process.env.DEEPCORE_OPEN;
const URL = `http://localhost:${PORT}`;

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => {});
}

/** Adressen, unter denen Freunde im selben Netzwerk den Server erreichen */
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces()))
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(`http://${a.address}:${PORT}`);
  return out;
}

startServer({ root: path.resolve(__dirname, '..', 'dist'), dataDir: path.resolve(__dirname, 'data'), port: PORT })
  .then(() => {
    console.log(`\n  DEEPCORE läuft auf ${URL}`);
    const lan = lanAddresses();
    if (lan.length) console.log(`  Freunde im selben Netzwerk: ${lan.join('  ·  ')}`);
    console.log('  Dieses Fenster offen lassen, solange gespielt wird. Beenden mit Strg+C oder Fenster schließen.\n');
    if (OPEN) openBrowser(URL);
  })
  .catch((e) => {
    if (e.code === 'EADDRINUSE' && OPEN) {
      // Läuft schon (z. B. zweimal gestartet) -> einfach das Spiel öffnen
      console.log(`  DEEPCORE läuft bereits auf ${URL} – öffne den Browser.`);
      openBrowser(URL);
      setTimeout(() => process.exit(0), 500);
      return;
    }
    console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} ist schon belegt.` : e.message);
    process.exit(1);
  });
