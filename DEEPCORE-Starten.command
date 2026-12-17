#!/bin/bash
# DEEPCORE starten (macOS): Doppelklick im Finder.
# Beim ersten Mal ggf. Rechtsklick -> "Öffnen", weil die Datei aus dem Internet stammt.
cd "$(dirname "$0")" || exit 1
echo
echo "  ==================================="
echo "           D E E P C O R E"
echo "  ==================================="
echo

if ! command -v node >/dev/null 2>&1; then
  echo "  Node.js wurde nicht gefunden."
  echo "  Bitte einmalig Node.js LTS installieren: https://nodejs.org/de/download"
  open "https://nodejs.org/de/download"
  read -n 1 -s -r -p "  Taste drücken zum Beenden …"
  exit 1
fi

# Updates holen, falls per git geklont
if [ -d .git ] && command -v git >/dev/null 2>&1; then
  echo "  Suche nach Updates …"
  git pull --ff-only
  echo
fi

# Beim ersten Start den Server einrichten
if [ ! -d node_modules/ws ]; then
  echo "  Erster Start: richte den Spielserver ein …"
  npm install --omit=dev --no-audit --no-fund
  echo
fi

if [ ! -f dist/index.html ]; then
  echo "  Die Spieldateien fehlen (Ordner dist). Bitte das Spiel neu herunterladen."
  read -n 1 -s -r -p "  Taste drücken zum Beenden …"
  exit 1
fi

PORT=8080 DEEPCORE_OPEN=1 node server/server.js
