/**
 * Schmale, sichere Brücke zwischen Spiel (Browser-Seite) und Desktop-App.
 * Das Spiel bekommt nur diese wenigen Funktionen – keinen Zugriff auf Node/Dateisystem.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deepcoreDesktop', {
  /** Ordner mit dem Fehlerprotokoll im Explorer öffnen */
  openLogs: () => ipcRenderer.invoke('deepcore:open-logs'),
  /** Pfad der Protokolldatei (zum Anzeigen) */
  logPath: () => ipcRenderer.invoke('deepcore:log-path'),
  /** Eigene Meldung ins Protokoll schreiben */
  log: (text) => ipcRenderer.send('deepcore:log', String(text).slice(0, 2000)),
});
