import { defineConfig } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
import { createSignaling } from './server/signaling.js';

/**
 * Hängt den Lobby-/Signalisierungsserver direkt in den Vite-Dev-Server ein,
 * damit "npm run dev" alles mit einem Befehl und einem Port startet.
 */
function deepcoreSignaling() {
  return {
    name: 'deepcore-signaling',
    configureServer(server) {
      const signaling = createSignaling({ dataDir: path.resolve('server/data') });
      if (server.httpServer) signaling.attach(server.httpServer);
    },
    configurePreviewServer(server) {
      const signaling = createSignaling({ dataDir: path.resolve('server/data') });
      if (server.httpServer) signaling.attach(server.httpServer);
    },
  };
}

export default defineConfig({
  plugins: [deepcoreSignaling()],
  // Versionsnummer kommt aus package.json (gleich für Spiel, Installer und Update-Prüfung)
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(fs.readFileSync('package.json', 'utf8')).version) },
  server: { port: 5173, host: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 8000 },
});
