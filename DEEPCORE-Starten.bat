@echo off
setlocal
title DEEPCORE
cd /d "%~dp0"
echo.
echo   ===================================
echo            D E E P C O R E
echo   ===================================
echo.

rem --- Node.js wird fuer den kleinen Spielserver gebraucht (einmalig installieren)
where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js wurde nicht gefunden.
  echo   Bitte einmalig "Node.js LTS" installieren: https://nodejs.org/de/download
  echo   Danach diese Datei erneut starten.
  start "" "https://nodejs.org/de/download"
  echo.
  pause
  exit /b 1
)

rem --- Updates holen, falls das Spiel per git geklont wurde
if exist ".git" (
  where git >nul 2>nul
  if not errorlevel 1 (
    echo   Suche nach Updates ...
    git pull --ff-only
    echo.
  )
)

rem --- Beim ersten Start den Server einrichten (laedt nur ein kleines Paket)
if not exist "node_modules\ws" (
  echo   Erster Start: richte den Spielserver ein ...
  call npm install --omit=dev --no-audit --no-fund
  echo.
)

if not exist "dist\index.html" (
  echo   Die Spieldateien fehlen ^(Ordner dist^). Bitte das Spiel neu herunterladen.
  pause
  exit /b 1
)

set PORT=8080
set DEEPCORE_OPEN=1
node server\server.js
echo.
pause
