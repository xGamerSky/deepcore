/**
 * Schmale, sichere Brücke zwischen Spiel (Browser-Seite) und Desktop-App.
 * Das Spiel bekommt nur diese wenigen Funktionen – keinen Zugriff auf Node/Dateisystem.
 */
const { contextBridge, ipcRenderer, webFrame } = require('electron');

contextBridge.exposeInMainWorld('deepcoreDesktop', {
  /** Ordner mit dem Fehlerprotokoll im Explorer öffnen */
  openLogs: () => ipcRenderer.invoke('deepcore:open-logs'),
  /** Pfad der Protokolldatei (zum Anzeigen) */
  logPath: () => ipcRenderer.invoke('deepcore:log-path'),
  /** Größe der Oberfläche (1 = 100 %) */
  zoom: (f) => webFrame.setZoomFactor(Math.min(2, Math.max(0.5, Number(f) || 1))),
  /** Eigene Meldung ins Protokoll schreiben */
  log: (text) => ipcRenderer.send('deepcore:log', String(text).slice(0, 2000)),
});
