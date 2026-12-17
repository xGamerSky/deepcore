/**
 * DEEPCORE – eigenständiger Produktionsserver.
 * Liefert den gebauten Client (dist/) aus und stellt die Signalisierung unter /signal bereit.
 *
 *   npm run build && npm start      ->  http://localhost:8080
 *   PORT=3000 npm start             ->  anderer Port
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);

startServer({ root: path.resolve(__dirname, '..', 'dist'), dataDir: path.resolve(__dirname, 'data'), port: PORT })
  .then(() => console.log(`DEEPCORE läuft auf http://localhost:${PORT}  (Signalisierung: ws://<host>:${PORT}/signal)`))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
