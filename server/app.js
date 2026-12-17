/**
 * Startet den DEEPCORE-Server (Client aus dist/ + Signalisierung unter /signal).
 * Wird vom Produktionsserver (server.js) und von der Desktop-App (electron/main.js) genutzt.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createSignaling } from './signaling.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

/**
 * @param {{ root: string, dataDir: string, port?: number, host?: string }} opts
 * @returns {Promise<http.Server>}
 */
export function startServer({ root, dataDir, port = 8080, host = '0.0.0.0' }) {
  if (!fs.existsSync(path.join(root, 'index.html'))) throw new Error(`Client fehlt in ${root} – bitte zuerst "npm run build" ausführen.`);
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.normalize(path.join(root, urlPath));
    if (!file.startsWith(root)) {
      res.writeHead(403);
      return res.end();
    }
    if (urlPath === '/' || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  createSignaling({ dataDir }).attach(server);
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}
