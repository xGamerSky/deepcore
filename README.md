# DEEPCORE

Kooperatives First-Person-Bergbau-, Idle- und Automatisierungsspiel im Browser.
Ihr grabt euch gemeinsam in den Planeten Terra, verkauft Rohstoffe, kauft bessere Werkzeuge
und stellt Maschinen auf, die auch ohne euch weiterarbeiten.

### ⬇️ [Jetzt herunterladen: DEEPCORE-Setup.exe (Windows)](https://github.com/xGamerSky/deepcore/releases/latest/download/DEEPCORE-Setup.exe)

Download → Doppelklick → spielen. Updates kommen beim Start automatisch.

**Technik:** Babylon.js 9 · JavaScript (ES Modules) · Vite · WebRTC DataChannels · Node.js (Lobby/Signalisierung) · IndexedDB

---

## Spielen (Windows)

1. **[DEEPCORE-Setup.exe herunterladen](https://github.com/xGamerSky/deepcore/releases/latest/download/DEEPCORE-Setup.exe)** (immer die neueste Version; alle Versionen unter [Releases](https://github.com/xGamerSky/deepcore/releases)).
2. Doppelklick, dann installiert sich das Spiel automatisch und startet. Auf dem Desktop erscheint ein **DEEPCORE**-Symbol.
   Meldet Windows *„Der Computer wurde durch Windows geschützt“*, auf **Weitere Informationen → Trotzdem ausführen** klicken. Die Meldung kommt, weil die App (noch) nicht kostenpflichtig signiert ist.

Man braucht nichts weiter zu installieren, der Spielserver steckt in der App.

- **Updates kommen automatisch:** Bei jedem Start sucht DEEPCORE nach einer neuen Version, lädt sie herunter, installiert sie und startet neu. Ohne Internet startet einfach die vorhandene Version.
- **Spielstände** liegen im Benutzerprofil und bleiben bei Updates erhalten.
- Deinstallieren geht wie bei jedem Programm über *Einstellungen → Apps*.

### Neue Version veröffentlichen (Entwickler)

1. Die Versionsnummer in `package.json` erhöhen (z. B. `0.2.0` → `0.3.0`). Spiel und Update-Prüfung lesen sie von dort.
2. Ausführen:
   ```bash
   npm run release:win
   ```
   Zuerst laufen die automatischen Tests (`npm test`); schlägt einer fehl, wird nichts veröffentlicht. Danach baut der Befehl `DEEPCORE-Setup.exe` und legt sie samt `latest.yml` per `gh` als GitHub-Release an (Text aus `RELEASE_NOTES.md`).
3. Alle installierten Spiele holen sich das Update beim nächsten Start.

---

## Installation & Start (Entwicklung)

Voraussetzung: **Node.js 18+** (getestet mit Node 22).

```bash
npm install
npm run dev
```

Dann im Browser **http://localhost:5173** öffnen.
`npm run dev` startet Spiel **und** Lobby-/Signalisierungsserver mit einem einzigen Befehl auf demselben Port.

### Produktionsbetrieb

```bash
npm run build      # erzeugt dist/ (wird mit eingecheckt – vor jedem Push neu bauen!)
npm start          # Node-Server: liefert dist/ aus + Signalisierung unter /signal, Port 8080
PORT=3000 npm start
```

---

## Mit Freunden spielen

1. **Host:** Welt erstellen oder laden → `Esc` → Reiter **Multiplayer** → **Lobby öffnen**. Es erscheint ein 6-stelliger **Einladungscode**.
2. **Mitspieler:** Hauptmenü → **Beitreten** → Code eingeben.
3. Bis zu **6 Spieler** pro Welt.

Das klappt **übers Internet, ohne eigenen Server und kostenlos**:

- **Einladungscode:** Host und Mitspieler finden sich über öffentliche Gratis-MQTT-Server (HiveMQ und EMQX, parallel genutzt, fällt einer aus, übernimmt der andere). Darüber laufen nur die Verbindungsdaten.
- **Spiel:** läuft danach **direkt** zwischen den PCs per WebRTC (DTLS-verschlüsselt), nie über die öffentlichen Server.
- **Sicherheit:** Raum-Kennung und Schlüssel werden per PBKDF2 aus dem Code abgeleitet, und alle Vermittlungsnachrichten sind AES-GCM-verschlüsselt. Wer den Code nicht kennt, sieht auf den öffentlichen Servern nur eine zufällige Kennung und unlesbare Daten. Der Host prüft weiterhin jede Aktion (autoritativ), und die Lobby schließt man im Menü.
- **Grenzen:** Es gibt keine Weiterleitung (Relay) als Notlösung. In sehr strengen Netzen, etwa manchen Firmen- oder Uni-Netzen oder Mobilfunk-Hotspots, kann die direkte Verbindung scheitern. Dann hilft ein anderes Netzwerk oder ein eigener TURN-Server unter *Netzwerk (erweitert)*.
- **Ohne Internet:** Sind die öffentlichen Server nicht erreichbar, nutzt das Spiel den lokalen Lobby-Server. Unter *Netzwerk (erweitert)* kann man außerdem einen eigenen Lobby-Server eintragen, z. B. `ws://<IP-des-Hosts>:47615/signal` im LAN. Dann ist auch das Server-Relay wieder verfügbar.
- **Test auf einem Rechner:** einen zweiten Tab mit `http://localhost:5173/?profile=2` öffnen (eigenes Profil und eigener Speicher).

---

## Steuerung

| Taste | Aktion |
|---|---|
| Klick ins Bild · Taste | Maus wieder einfangen |
| W A S D · Maus | Bewegen · Umsehen |
| Leertaste · Shift | Springen (1 Block hoch, auf Blöcke hinauf) · Sprinten (1-Block-Stufen werden beim Laufen automatisch erstiegen) |
| Linksklick halten | Abbauen · im Bau-Modus: platzieren |
| E | Interagieren (Verkaufsstation, Shop, Lager, Maschine, Kiste) |
| Tab / I | Inventar & gemeinsames Lager |
| J | Aufträge & Erfolge |
| N | Wegkarte: alle Schichten und der nächste Schritt |
| T | Stelle für alle Mitspieler markieren |
| 1 – 9 · Mausrad | Slot der Schnellleiste wählen (unten, 9 frei belegbare Slots; leerer Slot = leere Hand) |
| Inventar: Ziehen auf Slot | Werkzeuge, Leiter, Fackel, Dynamit, Haken, Eimer und Blöcke in die Schnellleiste ziehen · auf einen belegten Slot = tauschen · aus der Leiste herausziehen = leeren · Maus über ein Item + 1–9 = direkt belegen |
| Rechtsklick | Je nach Slot: Block setzen, Leiter/Fackel setzen, Enterhaken, Eimer schöpfen/ausgießen, Kiste öffnen |
| W / Leertaste | An der Leiter hoch (bis zum Leiterende), Shift festhalten |
| F · G | Enterhaken (24 m, zieht über die Kante) · Dynamit werfen (Zündzeit 2,5 s) |
| B · Mausrad | Bau-Modus (Maschinen-Bausätze platzieren) · Bausatz wechseln |
| Shift+E | An einer Maschine: passende Items aus dem Rucksack einfüllen und den Ausgang leeren |
| X | Anvisierte Maschine abbauen (Bausatz zurück ins Lager) |
| H | Zurück zum Startpunkt (auch im Menü [Esc]) |
| P | Tier im Blick: Platz oder Mitkommen, mit Shift frei laufen lassen |
| C | Abbaufläche umschalten (5×5 → 3×3 → einzelner Block), wenn Upgrade gekauft |
| R | Erzscanner (Erze durch Wände sehen, 20 s Abklingzeit) · mit dem Bauplaner: Plan drehen |
| U | Echolot (horcht nach Riesenhöhlen und Orten der Tiefe, 20 s Abklingzeit) |
| L | Fundbuch: Mineralien, Tiefenschlüssel und Schatzkarten |
| M | Karte & Wegpunkte (Klick auf die Karte setzt einen Wegpunkt, 🧭 = Navigation im Kompass) |
| O | Musikplayer (Leertaste: Pause, ← →: 10 Sekunden springen) |
| Leertaste im Wasser | Nach oben schwimmen |
| V | Rohrpost: Rucksack von überall einlagern (Upgrade) |
| Enter | Chat |
| / | Konsole für Befehle (Liste unten) |
| F5 | Speichern |
| Esc | Menü (Spiel, Erfolge, Team, Multiplayer, Planeten, Einstellungen, Steuerung) |

Alle Tasten lassen sich unter Einstellungen → Tastenbelegung frei ändern. Unter Einstellungen → Steuerung lässt sich außerdem das automatische Hochsteigen auf 1 Block hohe Stufen abschalten (dann nur per Sprung).
| F1 | Steuerungshilfe |

**Befehle** (Konsole mit `/` öffnen, Pfeiltasten wählen einen Vorschlag, Tab ergänzt ihn):

| Befehl | Wirkung |
|---|---|
| `/planet <Name>` oder kurz `/terra`, `/ignis`, `/glacius`, `/nexaris`, `/vorago` | Sofort zu einem anderen Planeten wechseln – ohne Rakete, Forschung und Kosten. Nur der Host; alle verbundenen Mitspieler kommen mit |
| `/planeten` (`/planets`) | Alle Planeten auflisten |
| `/tp <Spieler>` | Zu einem Mitspieler auf demselben Planeten teleportieren (für alle, der Anfang des Namens genügt) |
| `/lava` (auch `/lava an`, `/lava aus`) | Lava-Schutz: Lava schickt dich nicht mehr zur Basis zurück. Gilt nur für dich und bleibt gespeichert |
| `/ereignis meteorit`, `erdbeben` oder `haendler` (`/event`) | Ein Weltereignis auslösen (nur Host) |
| `/gib <Material> <Menge>` (`/give`) | Material in den eigenen Rucksack legen, was nicht passt kommt ins gemeinsame Lager. Ohne Menge 100 Stück, höchstens 100.000. Nur der Host, nur im Bergbau |
| `/lager <Material> <Menge>` (`/storage`) | Material direkt ins gemeinsame Lager legen (für Rakete, Maschinen, Forschung und Mitspieler). Nur der Host, nur im Bergbau |
| `/geld <Menge>` (`/money`), `/kerne <Menge>` (`/cores`) | Credits oder Energiekerne in die gemeinsame Kasse, auch `/geld 5 mio`. Zählt nicht als verdient. Nur der Host, nur im Bergbau |
| `/forschung alle` oder `<Name>` (`/research`) | Forschung freischalten, einzelne samt ihren Voraussetzungen. Nur der Host, nur im Bergbau |
| `/werkzeug alle` oder `<Name>` (`/tool`) | Die besten Werkzeuge oder ein bestimmtes, nur für dich. Nur der Host, nur im Bergbau |
| `/beschichtung alle` oder `<Name>` (`/coating`) | Beschichtungen bis zu dieser Stufe für die ganze Welt. Nur der Host, nur im Bergbau |
| `/home` | Zurück zum Startpunkt |
| `/speichern` (`/save`) | Spiel speichern |
| `/hilfe` (`/help`) | Alle Befehle anzeigen |

---

## Spielablauf

- Start mit Holzschaufel, 25 ¢ und 60 Rucksackplätzen in einer **24 × 36 km** großen, abbaubaren Welt rund um die Basis (auch dahinter, ohne unsichtbare Wand), die wie in Minecraft beim Erkunden aus dem Welten-Seed entsteht (gespeichert werden nur Änderungen) – mit Biomen (Wälder, Taiga, Savanne, Wüste, Schnee, Sümpfe, Kirschhaine …) und echten Bäumen aus 12 Holzarten. **Neue Welten (seit 0.9)** haben Relief: Hügel, Gebirge bis rund 100 m mit Fels und Schneegipfeln, Canyons mit Stufenwänden, Flüsse und Seen mit Fischen (auf Ignis Lava mit Glutfischen) sowie weitere Biome – Tundra, Blumenwiese, Hochgebirge, Tafelland mit farbigen Gesteinsbändern, auf Ignis Schwefel- und Obsidianfelder, auf Glacius Gletscher und Frosttundra, auf Nexaris ein Pilzwald mit Riesenpilzen. Bestehende Welten behalten ihr Gelände. Gerendert wird nur die Umgebung des Spielers; die Ferne zeigt biomgefärbte Bodenflächen und vereinfachte Bäume im Nebel.
- **Freie Welt:** Landgrenzen gibt es nicht – überall darf gegraben, gebaut, gesprengt und jede Maschine aufgestellt werden (den früheren Vermessungsturm gibt es seit 0.6.22 nicht mehr, vorhandene werden erstattet). **Basis versetzen (nur der Host):** An Verkauf, Shop oder Lager [X] drücken, alle drei Gebäude zusammen oder nur eines abbauen und im Bau-Modus [B] an einem neuen Platz aufstellen – z. B. im Kirschhain oder in der Savanne. [R] dreht das Gebäude. Der Bauplatz wird dabei eingeebnet (bis 5 Blöcke hoch/tief), Bäume darauf werden gefällt; im Umkreis von 5 Blöcken dürfen keine Maschinen, Kisten oder selbst gesetzten Blöcke stehen. Der Inhalt des Lagers bleibt erhalten, Startpunkt, Rückkehr [H], Kompass und Karte ziehen mit dem Lager um. Die Standorte gelten je Planet. **Schutzzone der Basis:** Rund um Verkauf, Shop und Lager wird 5 Blöcke nach vorn, hinten, links und rechts sowie 5 Blöcke unter dem Boden und über dem Dach nichts gesetzt und nichts abgebaut (im Gebäude sowieso nicht); Tor und Laternen am ursprünglichen Platz sind mit einem kleinen Rand geschützt und verschwinden, wenn dort kein Gebäude mehr steht. Das 320 × 320-m-Gelände von Welten aus der Zeit vor 0.6 bleibt unverändert (ohne Bäume).
- **Holz:** Stämme fällt man am schnellsten mit der **Axt** (Holz, Stein, Eisen, Stahl; ohne Axt geht es mit 40 % Tempo) und ergeben Holz der jeweiligen Baumart – Eiche, Birke, Espe, Akazie, Affenbrotbaum, Kirsche, Dunkeleiche, Totholz, Mangrove, Palme, Mammutbaum, Weide. Holzblöcke lassen sich wie andere Blöcke wieder setzen. Laub zerfällt ohne Ertrag.
- **Tiere:** In der ganzen Welt leben Herden je nach Biom (sie entstehen rund um den Spieler und laufen auf dem echten Gelände) – Rehe, Wildschweine, Füchse, Hasen, Eichhörnchen und Elche in Wäldern, Schneehasen in der Kälte, Zebras, Giraffen, Elefanten und Erdmännchen in der Savanne, Capybaras an Küsten und Sümpfen; auf anderen Planeten eigene Arten. Sie grasen und wandern friedlich umher, auch wenn man ihnen nahe kommt. Am Himmel kreisen Singvögel, Gänse in V-Formation, Papageien und nachts Eulen.
- **Tutorial:** Neue Spieler bekommen 7 kurze Tipps (Laufen, Springen, Graben, Rucksack, Verkaufen, Shop, Aufträge), die sich selbst abhaken. Der Abenteuermodus hat eigene Tipps (Aufträge, Ausrüstung, Kämpfen, Ausweichen, Heilen) und merkt sie sich getrennt. Abschalten oder neu starten in den Einstellungen.
- **Aufträge:** 68 aufeinander aufbauende Aufträge führen vom ersten Spatenstich über Verkauf, Werkzeuge, Höhlen, Bagger, Windrad, Strommast, Dynamit und Eisen weiter zu Schmelzofen, Barren, Kisten, Steinbohrer, Wallbox, Akkubetrieb, voller Kiste, Gold, Platin, Maschinenwerkzeugen und bis zum Planetenkern. Der aktuelle Auftrag steht links oben im HUD. Jeder Auftrag bringt Credits.
- **Lieferaufträge (Verkaufsstation → Tab „Aufträge“):** Jeden Spieltag bestellen Kunden drei Rohstoffe (leicht / mittel / schwer) passend zur bisher erreichten Tiefe und zahlen das 1,6- bis 2,6-Fache des Verkaufspreises, teils mit Bonus (Fackeln, Dynamit). Geliefert wird aus dem Rucksack; fehlt etwas, kann der Rest nach Rückfrage aus dem gemeinsamen Lager kommen. Mit Schmelzofen werden auch Barren bestellt.
- **Schmelzofen (Shop → Maschinen):** Hat Slots wie in Satisfactory: Erz und Kohle füllt ihr von Hand (aus Rucksack oder Lager) oder per Förderband ein, die Barren (Kupfer, Zinn, Eisen, Bronze, Silber, Gold, Platin, Titan) liegen im eigenen Speicher des Ofens (100, ausbaubar) oder laufen aufs Band – rund 40 % mehr wert als die Zutaten. Rezept wählbar oder automatisch das lohnendste. Upgrades machen ihn schneller.
- **Bauen [9]:** Abgebaute Blöcke wieder setzen, z. B. um Löcher zu schließen oder Treppen zu bauen. Selbst gesetzte Blöcke ergeben beim Abbau genau 1 Stück (kein Ertrags-Bonus).
- **Kisten:** Gemeinsame Zwischenlager zum Selbst-Aufstellen (Shop → Ausrüstung, 40 ¢), ideal tief in der Mine. Wird eine Kiste abgebaut oder gesprengt, fällt der Inhalt heraus.
- **Sand & Kies fallen** wie in Minecraft, wenn darunter nichts Festes mehr ist – auch ganze Höhlendecken können einstürzen. Landet ein Block auf einem Spieler, zerfällt er zu einem Item.
- **Steinwerkzeuge** kosten Credits **und Kalkstein** (Schaufel 10, Spitzhacke 20). Kalkstein gibt es ab 10 m Tiefe. Fehlt Material im gemeinsamen Lager, wird es beim Kauf direkt aus dem Rucksack genommen.
- **Höhlensysteme wie in Minecraft:** Jeder Seed erzeugt ein anderes Höhlennetz.
  - Spaghetti-Tunnel, die mit der Tiefe dichter werden.
  - Große Kammern ab 25 m.
  - Seltene Eingänge an der Oberfläche.
  - Regionen mit mehr oder weniger Höhlen.

  Auf Höhlenböden liegen gelegentlich Schatztruhen, im Lehm und Kalk stecken Fossilien.
- **Errungenschaften:** 62 Stück, davon 14 versteckte **Easter Eggs**. Sie erscheinen im Menü nur als „???“ mit einem Rätsel-Hinweis, die Lösung wird hier nicht verraten. Jede Errungenschaft zahlt Credits in die gemeinsame Kasse.
- Abgebaute Blöcke verschwinden wirklich, der Schacht wird sichtbar tiefer, neue Schichten und Erzadern tauchen auf.
- **Aufnahme-Filter (Inventar → Tab „🧲 Aufnahme-Filter“):** Jeder Spieler wählt, welche abgebauten Blöcke in seinen Rucksack kommen – einzeln, pro Gruppe oder per Schnellwahl („Ohne Erde & Gestein“, „Nur Erze & Funde“). Ausgeschlossenes wird beim Abbauen (auch Flächenabbau und Dynamit) weder aufgenommen noch liegen gelassen; Ausrüstung, Kisten und selbst gesetzte Blöcke kommen immer zurück. Abbaumaschinen (Bagger, Erzbohrer, Großbohranlage) haben im Maschinenfenster einen eigenen Aufnahme-Filter: Ausgeschlossenes verwerfen sie, statt es aufs Band oder in ihren Speicher zu legen.
- **Verkaufsstation:** Rucksack → gemeinsame Credits. **Lager:** Rohstoffe gemeinsam einlagern und wieder entnehmen oder im Reiter „Verkaufen“ direkt zu Credits machen (Metalle werden für Werkzeuge und Maschinen gebraucht).
- **Lager-Ansicht (src/ui/StorageView.js):** Raster mit zwei Ansichten, die jeder Spieler für sich einstellt (`playerState.storeView`): *Kategorien* (acht einklappbare Gruppen, sortiert nach Wert, Menge, Name oder von Hand) und *Eigene Ordnung* (feste Fächer, frei per Ziehen belegbar). Dazu Suche, Ziehen zwischen Rucksack und Lager und Shift + Klick für ganze Stapel.
- **Werkzeuge wie in Minecraft:** Schaufel (weiche Böden, 4 Stufen: Holz/Stein/Eisen/Stahl), Spitzhacke (Gestein & Erze, 4 Stufen – das Material bestimmt, welche Erze gehen) Axt (Holz & Kakteen, 4 Stufen) und ab 600 m Maschinenwerkzeuge (Presslufthammer bis Plasmabohrer). Gekaufte Werkzeuge landen in der Schnellleiste (1–9 oder Mausrad).
- **Wegkarte [N] und Schutzausrüstung (seit 0.11):** `ui/PathUI.js` zeigt alle Schichten mit dem nächsten Schritt. Ohne Aschemaske, Thermoanzug oder Sporenfilter baut man auf Ignis, Glacius und Nexaris nur mit halber Kraft ab.
- **Flüssigkeiten (seit 0.11, `machines/FluidNet.js`):** Pumpen (Wasser 40 l/s, Lava 12 l/s), Rohre und Tanks bilden Rohrnetze mit je einer Flüssigkeit. Wassergekühlte Maschinen laufen 25 % schneller, das Lava-Kraftwerk macht aus 4 l/s Lava 120 kW. Der Uranreaktor liefert 500 kW ohne Kühlung.
- **Montagewerk, schnelle Bänder, Verkaufsterminal, Laternen, Flutlicht, Lichtschalter, Teleporter (seit 0.11).** Mit der Forschung „Fernsteuerung“ (Shop → Forschung, Stufe III) lassen sich Maschinen im Inventar von überall be- und entladen. Die Übersicht „Produktion“ steht im Inventar.
- **Bauplaner (seit 0.11, `player/Planner.js`, `multiplayer/BuildPlans.js`):** kopiert Gebautes bis 16³ Blöcke; der Host prüft, bezahlt und setzt.
- **Angeln, Felder, Zähmen (seit 0.11, `resources/Nature.js`):** eigene Fische je Planet, Weizen/Karotten/Kürbisse in vier Wachstumsstufen, Tiere werden mit Futter zahm.
- **Laufen der Tiere (`world/AnimalWalk.js`, `world/Companion.js`):** Wildtiere, gefütterte Tiere und Begleiter teilen sich eine Steuerung: Sie laufen, wohin sie schauen, drehen sich mit begrenztem Tempo und bleiben an Hindernissen bei einer Seite. `Crowd` hält alle Tiere auseinander. Tiere, die nicht in einen Gang passen, warten davor (`isBig`), hohe ziehen unter niedrigen Decken den Kopf ein (`duck`).
- **Tiere führen und halten (seit 0.11.2, `multiplayer/Farm.js`, `world/FarmAnimals.js`):** Schon nach der ersten Portion Futter bleibt ein Tier in der Welt, folgt dem Futter in der Hand und bleibt hinter Zäunen. Zahme Tiere hören auf ihren Besitzer: [P] Platz oder Mitkommen, [Shift+P] frei laufen lassen. Höchstens 80 je Planet, alle Spieler sehen dieselben. Wände, Zäune und geschlossene Türen halten jedes Tier auf (`world/AnimalBody.js`).
- **Besondere Orte (neue Welten, gen 7, `world/Places.js`):** verlassene Minen, Kristallhöhlen und Ruinen mit Schatztruhen.
- **Welt in der Tiefe** (`world/deep/`, ab 2.500 m, alles aus dem Seed): Raster aus Zellen von 192 × 144 × 192 m, in jeder höchstens ein Ort. `Deep.js` verteilt, `Caverns.js` baut je Schicht eine eigene Riesenhöhle und Seen mit Wasserfällen, `DeepSites.js` die besonderen Orte: Forschungsstation, Tresorraum (Tiefenschlüssel), Kammer der vier Farben (Rätsel), Siedlung des Tiefenvolks, verborgene Schatzkammer (nur mit Karte), dazu je Welt einmal die Versunkene Stadt (um 12.000 m) und je Planet die Kernkammer. In älteren Welten nur unterhalb der tiefsten Grabung (`meta.deep`).
  - Regeln in `DeepRules.js`, Host in `multiplayer/DeepHost.js`, gemeinsamer Stand in `meta.deepState` (Schlüssel, offene Tore, Karten, Mineralien, Herzen). Darstellung und Bedienung in `DeepFx.js`, Tiere und Bewohner in `DeepLife.js`.
  - **Mineralien** (`Minerals.js`, `MineralView.js`): Eine Zahl bestimmt Form, Farben, Muster, Leuchten, Seltenheit, Gewicht und Name; gespeichert wird nur diese Zahl mit Tiefe und Planet. Vitrinen (`state.showcases`) zeigen sie als 3D-Netz.
- **Orte an der Oberfläche** (neue Welten; auf Terra erst in Welten ab gen 9). Terra: Burgruinen (der Hebel oben im heilen Turm öffnet die Schatzkammer im Kerker), versunkene Tempel (durch den Gang am Fuß der Pyramide in die trockene Kammer tauchen), Windmühlen, Schiffswracks am Strand, alte Mineneingänge, Brunnen, Lagerfeuer und Wegweiser mit der Entfernung zu den nächsten Orten. Ignis: Vulkantempel (etwa alle 2 bis 3 km, am Rauch von Weitem zu sehen), Schmieden, Brücken und Siedlerlager (etwa alle 600 m), Basaltsäulen und Dampfquellen. Glacius: Stationen unter dem Eis (am blinkenden Mastlicht zu erkennen; wer den Generator mit Kohle oder Uranerz startet, öffnet die Schatzkammer), eingefrorene Schiffe, Forscherlager, Hütten von Eisfischern, Eisbögen und blaue Eishöhlen. Nexaris: schwebende Kristallstädte (eine Lichtsäule trägt einen hinauf, Lichtbrücken entstehen vor den Füßen), singende Steinkreise (Melodie am Altar anhören, Kristalle in derselben Reihenfolge anschlagen, dann öffnet sich die Kammer), Pilzdörfer, Sternwarten (das Fernrohr zeigt den nächsten großen Ort), schwebende Felsen, Springpilze und Leuchtteiche. Müller, Angler, Händler, Siedler, Forscher, Fischer, Außerirdische und alte Roboter tauschen mit [E] Waren aus dem Lager und zeigen den Weg zum nächsten großen Ort; entdeckte Orte stehen auf der Karte.
- **Weltereignisse (seit 0.11, `multiplayer/WorldEvents.js`):** alle 12 bis 22 Minuten Meteorit, Erdbeben oder reisender Händler; Gebautes und die Basis bleiben verschont.
- **Rechte (seit 0.11, `multiplayer/Rights.js`):** Der Host sperrt je Mitspieler Abbauen, Bauen, Kaufen, Verkaufen, Lager oder Rakete.
- **Controller (`core/Pad.js`) und Anzeige (`ui/Display.js`):** Sticks und Tasten werden in normale Eingaben übersetzt, in Fenstern gibt es einen Zeiger. Anzeigegröße 80–150 %, Farben für Farbenblinde, hoher Kontrast.
- **Shop:** Werkzeuge, Ausrüstung, 5 Upgrades (Geschwindigkeit, Ertrag, Rucksack, Abbaufläche 3×3/5×5 – mit [C] umschaltbar bis auf einzelne Blöcke, Anzeige AN/AUS neben der Schnellleiste, Rohrpost), Maschinen-Bausätze und Forschung – links Kategorien, in der Mitte die Artikel (grün = gekauft, gold = kaufbar, grau mit Schloss = gesperrt), rechts Details mit großem Bild, Werten und Kosten. Der Shop wächst mit eurer Welt: **Bergbau-Händler** (Holz & Laternen) zu Beginn, **Handelskontor** (Pixel-Inventar mit großen Slots und Stufenleiste) ab 150 m Tiefe oder 3 Forschungen, **Mining Corporation** (Industrie-Terminal) ab 600 m oder 10 Forschungen. Einmal freigeschaltete Designs bleiben für den Spieler in allen Welten verfügbar; unter **Einstellungen → Shop-Design** wählt jeder selbst „Automatisch“ (immer die neueste Stufe) oder ein festes Design (auch über A/B/C oben im Shop). **Verkaufsstation:** frei wählen, was und wie viel verkauft wird.
- **Voller Rucksack:** Abgebaute Blöcke bleiben als kleine Items liegen (für alle sichtbar) und werden beim Drüberlaufen aufgehoben, sobald Platz ist. Sie verschwinden nach 20 Minuten Spielzeit.
- **Maschinen:** *Automatischer Bagger* (3×3, startet in Erde/Lehm, Upgrades durchbrechen härteres Gestein bis Härte 6 und 1.000 m), *Erzbohrer* (holt nur Erze im Umkreis von 3 m), *Großbohranlage* (5×5 bis zum Kern) und *Schmelzofen*. Abbaumaschinen haben einen **eigenen Speicher** (500 Items, jede Ausbaustufe verdoppelt ihn, bis Stufe 5) und brauchen keine Kisten. Ihre Ausbeute geht auf ein wegführendes Förderband – ein **Band-Filter** im Maschinenfenster legt fest, was darauf darf (z. B. „Nur Erze & Funde“ für den Schmelzofen) – und sonst in den Speicher; ist er voll, stoppen sie. Entnehmen in den Rucksack oder mit dem Rohrpost-Upgrade direkt ins Lager. Sie starten langsam und werden mit jedem Upgrade deutlich stärker (doppelte Kraft je Stufe, +1 Härtestufe alle 2 Stufen). Sie arbeiten sichtbar, aber **nur solange jemand aktiv spielt**: Offline gibt es keine Produktion, und sind alle Spieler 3 Minuten untätig, pausieren die Maschinen, bis wieder jemand spielt. Zu harte Blöcke umgeht der Bagger; blockiert ist er erst, wenn eine ganze Schicht zu hart ist.
- **Strom:** Maschinen brauchen Strom. **An der Oberfläche** verbinden sich *Windrad* (4 kW bei 6 m/s Wind, bei Sturm bis doppelt so viel, bei Windstille nichts), *Solaranlage* (6 kW bei voller Sonne, nur tagsüber, Wolken mindern), *Batteriespeicher* (speichert Überschuss und gibt ihn nachts oder bei Flaute ab), *Kohlegenerator* (15 kW, Kohle-Slot für 50 Stück, 1 Kohle je 2 min) und Verbraucher automatisch per sichtbarem Kabel: Maschine ↔ Maschine bis 10 m, *Strommasten* verlängern (Mast ↔ Maschine 12 m, Mast ↔ Mast 20 m). Jedes Netz versorgt nur, was daran hängt. **Unter Tage** gibt es keine Kabel: Maschinen laufen mit *Akkus* (Shop → Ausrüstung), die sie selbst wechseln; leere Akkus lädt die *Wallbox* an der Oberfläche wieder auf. Ohne Strom stehen Maschinen, bei Teilversorgung laufen sie anteilig langsamer, voll versorgt mit Höchsttempo. Generatoren ziehen nichts mehr aus dem gemeinsamen Lager.
- **Maschinen im Blick:** Im Bau-Modus zeigt eine gelbe Vorschau, woran sich die neue Maschine anschließt (oder dass sie unter Tage mit Akku läuft). Über Maschinen mit Problem schwebt ein Warnsymbol (⚡ kein Strom, 🔋 Akku leer, 📦 Kiste fehlt oder voll, 🪨 Kohle fehlt, 📥 Slots leer). Beim Anvisieren zeigt das HUD Status, Akku oder Brennstoff. Inventar → Tab „Maschinen“ listet alle Maschinen mit Status, Wegpunkt- und Öffnen-Knopf.
- **Kisten:** zeigen ihren Füllstand (max. 1.000). Mit dem Rohrpost-Upgrade schickt ein Knopf alle Rohstoffe der Kiste direkt ins gemeinsame Lager.
- **Förderbänder & Erzsortierer:** Bänder verbinden Gebäude und transportieren Items sichtbar von Maschine zu Maschine (z. B. Bagger → Schmelzofen) oder in Kisten. Sortierer leiten nach Filter (Erze, Metalle, Barren, Kohle oder einzelne Rohstoffe) ab.
- **Forschung (Shop → Forschung):** 16 Teamforschungen in 3 Stufen (Abbau, Rucksack, Handel, Maschinen, Strom, Aufträge, Raumfahrt) gegen Credits und Barren – gelten für alle Mitspieler.
- **Planeten und Raumfahrt (Shop → Maschinen → Raumfahrt):** Nach der Forschung *Raumfahrt* baut ihr eine **Startrampe** und darauf in drei Etappen eine Rakete (Triebwerk, Tank, Kapsel). Die **Treibstoff-Raffinerie** macht aus 4 Kohle 1 Raketentreibstoff; ein voller Tank (20) reicht für Hin- und Rückflug. Bis zu sechs Spieler steigen ein, wählen das Ziel – **Ignis** (Asche, Lava, Rubin, Kobalt), **Glacius** (Schnee, Eis, Lithium, Saphir) oder **Nexaris** (Xeno-Boden, Nexium, Plasmakristall) – und starten nach 10 s Countdown. Die Rakete ist rund 21 m hoch, ihre Kabine ist begehbar (`Cabin`): Mit **E** an der fertigen Rakete steigt man ein (**Shift+E** öffnet das Fenster der Rampe). Die Crew läuft in der Ich-Sicht frei herum, bedient das Steuerpult, setzt sich an ein Fenster, sieht den Flug durchs All und die Landung (`RocketFlight`; Planeten und Sternenhimmel in `world/Planets.js`, Innenraum mit eigener Beleuchtung und Live-Anzeigen in `CabinModel`) und steigt an der Luke mit **E** aus. Am Ziel landet die Rakete auf einem **Landeplatz** (fehlt einer, baut sie ihn neben der Basis). Der Flug kommt ohne Ladebildschirm aus: Während die Rakete durchs All fliegt, tauscht `core/PlanetSwap.js` nur die Teile des Spiels aus, die am Planeten hängen, und die Landung beginnt, sobald das Gelände am Ziel steht. Die erste Reise zu einem Planeten kostet die Freischaltung, danach nur Treibstoff. Nur wer an Bord ist, fliegt mit – die anderen bleiben auf ihrem Planeten. Spieler können so gleichzeitig auf verschiedenen Planeten sein: Der Host führt jeden Planeten, auf dem jemand spielt (`HostManager.withPlanet`), und schickt jedem nur die Ereignisse seines Planeten. Jeder Planet ist eine eigene Welt mit eigenen Schichten bis 25.000 m, Biomen und Himmel; Maschinen und Wegpunkte bleiben pro Planet erhalten.
- **Bauen:** Der **Schmelzofen** macht Glas aus Sand – mit einem Erz als Farbstoff auch farbiges Glas in acht Farben (Rezept im Ofen wählen). Die **Kreissäge** sägt aus Holz Bretter, Holztreppen und Holztüren (Rechtsklick öffnet). Der **Steinmetz** schneidet Gestein, Kalkstein und Granit zu Ziegeln in ihrer Farbe und Steinziegel zu Steintreppen. **Setzlinge** fallen manchmal aus Laub und wachsen auf Erde oder Gras zu einem Baum des Bioms heran. Das **Legierungsofen** stellt mit Strom Wolframkarbid, Nickel-Molybdän, Chromstahl und Superlegierung her.
- **Fensterdesign:** Alle Fenster entstehen über `ui.openPanel()` (src/ui/UI.js) und teilen sich ein Design (`.panel.d` in styles.css, Akzent Türkis, Gold nur für Geld). Das Symbol kommt aus `icon` oder steht am Anfang des Titels. Der Shop nutzt es standardmäßig; seine drei Ausbau-Stile sind unter Einstellungen → Shop-Design wählbar.
- **Natur in neuen Welten (gen 5, seit 0.10):** viermal größere Biome, Bodenpflanzen je Biom (Gras, Farn, Blumen, Lavendel, Sonnenblumen, Pilze, Schilf an Ufern, Trockenbüsche – Teilblöcke ohne Kollision, `PLANTS` in BlockRegistry, Verteilung in `GEN5` in Biomes.js) und vier neue Baumarten (Olive, Magnolie, Tanne, Eukalyptus).
- **Klar getrennte Biome in neuen Welten (gen 6, seit 0.10.9):** Die Welt ist in Gebiete von rund 340 m geteilt, jedes gehört zu genau einem Biom mit scharfer Grenze. Ähnliche Biome stehen in derselben von drei Gruppen (`GROUPS6` in `src/world/Biomes.js`) und grenzen deshalb nicht aneinander; Bäume halten Abstand zur Grenze, und auf Terra teilen Nachbarn keine Baumart. Bestehende Welten behalten ihr Gelände.
- **Tiere:** Je Biom eigene Tiere (u. a. Wolf, Braunbär, Pinguin, Krokodil, Panda im Bambuswald, Schaf, Wisent, Steinbock, Kamel, Flamingo, Schildkröte, Rentier, Igel, Schmetterlinge und Adler), Fische in Flüssen und Seen, Fledermäuse und Leuchtfalter in Höhlen, eigene Tiere auf den anderen Planeten und ein Haustier als Begleiter (Charakter-Editor).
- **Karte [M]:** Gemaltes Relief der Oberfläche oder der eigenen Schicht, verschiebbar (Ziehen) und in sechs Stufen zoombar (Mausrad), mit Legende: Maschinen (Rahmen und Punkt grün = läuft, orange = Problem, Blitz = Akkubetrieb), Stromkabel, Startrampe, Basis, Mitspieler und gemeinsame Wegpunkte mit Navigation im Kompass.
- **Klangkulisse (src/core/SoundScape.js):** räumliche Maschinengeräusche (bis 4 Stimmen, 24 m), Wasserplätschern, Grillen und Frösche bei Nacht; Höhlenhall per Faltung mit erzeugter Raumantwort (Effects.js).
- **Licht/Effekte (src/core/GraphicsFx.js):** Hoch = FXAA + Farbabstimmung in einem Durchgang, Ultra = zusätzlich Schattenkarte 4096 um die Kamera (auf Texel eingerastet) und Leuchten in Viertelauflösung. Niedrig/Mittel ohne Effekte.
- **Wasser:** Eigener Shader (src/world/WaterMaterial.js) mit Wellen, Fresnel-Spiegelung des Himmels, Sonnenglanz, Uferschaum und Farbe nach Wassertiefe (Ufer und Tiefe stehen in den Vertexfarben des ChunkMesher); auf Hoch/Ultra zusätzlich eine echte Spiegelung (MirrorTexture auf Meereshöhe, vereinfachtes Chunk-Material, nur in Wassernähe aktiv).
- **Himmel:** Shader-Himmelskuppel mit Farbverlauf, Morgen-/Abendrot zur Sonne hin, Sonne mit Strahlenkranz und Mond mit Kratern und Phasen (8 Spieltage; beide im Shader, src/world/SkyBodies.js), runde Sterne, Milchstraße und Schleierwolken; ziehende Wolkenschicht mit Licht- und Schattenseite. Wolken, Himmel und Wasser lesen ihr Rauschen aus einer vorberechneten Textur (src/world/NoiseTexture.js).
- **Vorago, der Planet mit dem Abgrund (seit 0.18):** `world/Abyss.js` schneidet einen offenen Schacht (Durchmesser am Rand rund 1000 m, je Ring verschieden; echte Chunks nur um den Spieler, dahinter zeigt `world/AbyssFar.js` dieselbe Wand als grobes Netz) vom Land bis in die Kernkammer: Pfad an der Wand, Terrassen mit Gärten, Felsbrücken, Wasserfälle, Zwischenböden mit Loch an jeder Ringgrenze und das Taucherlager am Rand. Ringe und Härte stehen in `PlanetManager.js`, ihr Aussehen in `LOOK`. `AbyssFx.js` macht Licht, Dunst und Aufwind, `AbyssCurse.js` den Fluch beim Aufsteigen (reine Rechnung in `CurseState`), `AbyssLife.js` und `AbyssAnimals.js` die Wesen. Der Taucherrang ergibt sich aus den betretenen Ringen in `playerState.deepPlaces`. Terrassen bekommen in `Abyss.kin()` Nachbarn, `AbyssLinks.js` baut die Stege dazwischen; ihren Boden berechnet `slab()` je Chunk. `AbyssTown.js` baut die Stadt rund um die Kante (Bauplätze aus dem Seed, acht Viertel), `AbyssFolk.js` ihre Bewohner, `AbyssPlaces.js` die fünf besonderen Orte, `AbyssProps.js` Windmühle, Fernrohre und Große Glocke, `AbyssBeasts.js` die eigenwilligen Wesen. Relikte haben vier Stufen (`RELIC_TIERS` in `BuildParts.js`), die einzigartigen wirken im Rucksack (`RELIC_POWER`). Ab 150 m Tiefe sperrt `tubeBlocked()` die Rohrpost, dort verschicken Postballons (`HostManager.shipWay`)
  Landschaften (`world/AbyssLands.js`): Alle 135 m, außer nahe der Zwischenböden, ragt ein Land mit Hügeln, Seen, Gärten und ringeigenen Riesen aus der Wand; `lands.top()` errechnet den Boden ohne geladene Chunks. Wesen: `world/AbyssBeasts.js` und `world/AbyssMore.js` (Arten mit eigenem Verhalten), `world/AbyssAncients.js` (acht Urwesen, je Ring eines an einem festen Ort; Begegnungen stehen als `vorago:ancient:<Ring>` in `deepPlaces`). Im Mehrspieler führt immer ein Spieler ein Urwesen (Reiter, sonst der Nächste) und schickt seinen Stand über den Host, die anderen folgen (`world/AbyssShare.js`).
  Abstieg: `world/AbyssFall.js` begrenzt den freien Fall in unbekannter Tiefe auf 24 bis 36 m (Rang, Tiefenanzug; immer weniger als eine Windung von 40 m) und setzt einen sonst zurück. Bis zur eigenen tiefsten Stelle (`playerState.abyssFoot`) ist der Fall frei. `world/AbyssSteps.js` baut die Felstreppen von Windung zu Windung und durch die Zwischenböden; auf dem Pfad hält `Abyss.apply` eine Gasse frei.
- **Atmosphäre:** Wetter (Wolken, Regen, Schnee, Gewitter mit verästelten Blitzen, Donner, Regenschleier und Aufspritzern (src/world/Storm.js), Nebel, Sturm – als Sand- oder Schneesturm je nach Biom –, Hitzewelle; Aschesturm auf Ignis, Polarlicht auf Glacius, Xeno-Sturm auf Nexaris), schwankender Wind mit Anzeige im HUD, Höhlen-Ambiente (Tropfen, Lavafunken, Fledermäuse, Echo, Grollen), Maschinen-, Wasser- und Nachtgeräusche (src/core/SoundScape.js).
- **Team-Statistik (Menü → Team):** Gesamtwerte der Welt und eine Rangliste pro Spieler (abgebaut, verdient, tiefster Punkt, Aufträge, Maschinen, gesetzte Blöcke, Spielzeit). Der Host zählt mit und speichert alles in der Welt.
- **Spielerfarben:** In den Einstellungen wählbar (8 Farben) – für Figur, Chat, Karte und Rangliste.
- **Charakter-Editor:** Im Hauptmenü („Charakter“) und im Spiel (Einstellungen) gestaltet jeder seine Figur: Statur, Haut, Augen, Frisur, Haarfarbe, Bart, Kopfbedeckung, Brille, Kleidung, Zweitfarbe und Rücken-Ausrüstung. Der Look wird im Profil gespeichert, beim Beitreten an den Host geschickt und an alle verteilt (`hello.look`, `plook`).
- **Maschinen schalten:** Jede Maschine hat einen Ein/Aus-Schalter (`m.off`, Status `off`); Stromverbraucher haben einen Vorrang Hoch/Normal/Niedrig (`m.prio`), nach dem `powerNetworks` bei Strommangel verteilt (`net.prioRatio`). Käufe, die Material aus dem gemeinsamen Lager nehmen, fragen vorher nach (abschaltbar).
- **Soundtrack (src/core/Music.js, src/core/music/):** „DEEPCORE – Original Soundtrack Collection“ mit 6 EPs × 6 Stücken (zusammen knapp zwei Stunden), live erzeugt: *Echoes Beneath* (Dark Ambient), *Iron & Industry* (Industrial), *Beyond the Mountains* (Epic Orchestral), *Tales of the Frontier* (Medieval Folk), *Deepcore Protocol* (Sci-Fi Synthwave). `Compose.js` schreibt jedes Stück aus einem eigenen Motiv: achttaktige Phrasen mit offenem und geschlossenem Schluss, Gegenthema, Höhepunkt, Gegenstimme und Akkorde mit kurzen Wegen; aus vielen Entwürfen gewinnt der musikalisch beste, der Titel bestimmt den Zufall. `Arrange.js` verteilt es auf die Besetzung des Stücks (`CAST` in `Tracks.js`, dort auch die gemessenen Pegel), `Synth.js` erzeugt den Klang mit eigenem Raum je Genre. Neue Stücke: Zeile in `TRACKS` und `CAST` ergänzen.
- **EP 06 „Fallen Blossoms“:** sechs traurige Stücke mit japanischen Klängen (Shakuhachi, Erhu, Koto, Shamisen, Tempelglocke, Schlaghölzer, Regen, Wind). Fünftonleitern stehen als `penta` am Stück. Läuft nachts und bei Regen in der Wildnis.
- **Durchkomponierte Stücke (`Scores.js`, `Score.js`, `Samples.js`, `Stage.js`):** *The Weight of Silence*, *Rain on Empty Graves* und *Last Stand at Dawn* haben je eine eigene Form (das erste verliert mit jeder Strophe ein Instrument, das zweite bricht früh auf und geht warm weiter, das dritte beginnt und endet mit voller Kraft), gespielt mit Aufnahmen echter Instrumente aus `public/assets/music/` (Quelle: VSCO 2 Community Edition und VCSL von Versilian Studios, CC0). Geladen wird nur, was das laufende Stück braucht; fehlen die Aufnahmen, spielt die erzeugte Fassung.
- **Musikplayer (src/ui/MusicUI.js, Taste O):** Alben mit Cover, Titelliste, Favoriten, Zufall, Wiederholung, Springen im Titel, Lautstärke und Frequenzanzeige. „Passend zum Ort“ lässt das Spiel wählen (Höhle, Maschinenpark, Oberwelt, Basis, große Tiefe und fremde Planeten); wer selbst ein Stück startet, hört die gewählte Liste weiter. Ein kleiner Player zeigt im Bild den Titel an (Einstellungen: bei neuem Titel, immer, aus). Die Reihenfolge steht in `music/Playlist.js`.
- **Einstellungen (src/ui/SettingsUI.js):** Eigenes Fenster mit sieben Bereichen (Grafik, Ton, Steuerung, Anzeige, Spieler, Spiel, Hilfe), Suche über alle Bereiche und Zurücksetzen je Bereich. Jede Einstellung ist ein Eintrag in `items()`; Bereich, Suche, Darstellung und Zurücksetzen ergeben sich daraus. Sprache **Deutsch / Englisch**.
- **Aus Löchern herauskommen:** Leitern (16 Stück für 15 ¢), Enterhaken (150 ¢) oder [H] / Menü „Zurück zum Startpunkt“ (noch einmal [H] bricht ab). Neben dem Startpunkt steht danach ein Portal, das einmal an die alte Stelle zurückführt.
- **Ausrüstung (Shop → Ausrüstung):**
  - Kompass mit Richtung und Entfernung zur Basis.
  - Fackeln, die Höhlen mit echtem, flackerndem Licht erhellen.
  - Grubenlampe.
  - Eimer.
  - Enterhaken.
  - Erzscanner (zeigt Erze und Truhen 12 s lang durch die Wände).
  - Echolot (zeigt Riesenhöhlen und Orte der Tiefe im Umkreis von 170 m, keine Erze).
  - Dynamit (sprengt Krater bis Härtestufe 4, die Ausbeute landet im Rucksack).

  Werkzeug-Items wie Fackeln, Leitern und Dynamit belegen keinen Rucksackplatz.
- **Wasser & Lava wie in Minecraft:**
  - Quellblöcke, fließende Stufen (Wasser 7 Blöcke weit, Lava 3), Herabfallen, Suche nach dem nächsten Gefälle und unendliche Wasserquellen (2 Quellen nebeneinander).
  - Wasser trifft Lava: Aus einer Lavaquelle wird **Obsidian**, aus fließender Lava **Bruchstein**.
  - Teiche an der Oberfläche, unterirdische Wasserseen und ab 290 m Lavaseen.
  - Schwimmen mit Strömung.
  - In Lava wird es heiß: Nach gut 2 s wirst du zur Basis gerettet.
  - Abweichung von Minecraft: **Lava zerstört keine Items.**
- **Inventar [I]:**
  - Minecraft-artiges Slot-Raster mit Block-Icons, Details und Fundort zu jedem Stapel.
  - „1 ablegen“ / „Alle ablegen“.
  - Werkzeug- und Ausrüstungsübersicht.
  - Tabs für das gemeinsame Lager und die Statistik.
- **Eigene Block-Designs:** Jeder Block hat eine eigene, handgemalt wirkende Textur mit 128×128 Pixeln (Grafik „Niedrig“: 64×64):
  - Muster laufen über mehrere Blöcke weiter (meist 4×4), dadurch wirken Wände und Böden wie eine durchgehende Fläche.
  - Erze sind ganze Blöcke mit feinen Adern in ihrer Farbe, z. B. goldgelbes Gold in den Granitschichten oder rostbraunes Eisen im Tiefengestein.
  - Gras und Laub in den Farben der Biome und Baumarten.
  - Animiertes Wasser und animierte Lava.
- **Sounds:** Jeder Block hat einen eigenen, synthetisierten Abbau-Sound (Knirschen, Rieseln, Steinklacken, Metallklingen, Kristallglocken, Geigerzähler …) – kurz bei jedem Schlag, voll beim Zerbrechen. Dazu Schritte und Landungen passend zum Untergrund (Gras, Sand, Schnee, Sumpf, Holzboden, Gestein).

### Abenteuermodus

Beim Erstellen einer Welt gibt es zwei Modi: **Bergbau** (alles oben Beschriebene) und **Abenteuer**. Im Abenteuer gibt es keine Maschinen, keinen Shop und keine Rakete:

- **Start im Dorf:** Jede Welt beginnt in einem Dorf mit Schmied, Händler, Bauer, Jäger und Dorfältester. Weiter draußen liegen weitere Dörfer, ländliche Vorstädte und Burgen in drei Stufen (Wehrburg, Ritterburg, Königsburg – je weiter weg, desto größer). Siedlungen sind sicher und vor Abbau geschützt, die zuletzt besuchte ist euer Zuhause (Rückkehr mit H, Aufstehen nach einer Niederlage).
- **Wege:** Steinstraßen mit Laternen verbinden Vorstädte und Burgen, von jedem Dorf führt ein Feldweg zur nächsten Stadt oder mündet vorher in eine Steinstraße (`src/adventure/world/Roads.js`). Feldwege sind aus Erde, in Wüste, Savanne, Mittelmeer, Tropen, Ödland und an der Palmenküste aus Sand. Über Wasser und Schluchten führen Brücken. Die Karte zeigt alle Wege.
- **Lagerfeuer:** In jeder Siedlung und an verlassenen Lagerfeuern kocht ihr mit E aus Äpfeln, Beeren, Pilzen, Kräutern und Fleisch (von erlegten Tieren) Heiltränke und fünf Gerichte. Ein Gericht stärkt 8 bis 15 Minuten lang; wer mit am Feuer steht, isst mit
- **Edelsteine:** Feuerrubin (Brand), Frostsaphir (Gegner werden langsamer) und Blutstein (Treffer heilen) setzt der Schmied in drei Stufen in eure Waffe. Sie liegen in jeder Dungeontruhe und manchmal bei Anführern, herauslösen geht jederzeit gegen Gold
- **Kutsche:** In jeder Siedlung wartet ein Kutscher. Er fährt euch gegen Gold (nach Strecke und Level) in jede Siedlung, die ihr schon besucht habt, aber nicht mitten im Kampf und nicht in eine Burg, die gerade angegriffen wird.
- **Aufhelfen:** Geht ein Mitspieler zu Boden, habt ihr 20 Sekunden, um ihm mit E aufzuhelfen (2,5 Sekunden in der Nähe bleiben, ein Treffer bricht ab). Er steht mit 40 % Leben wieder auf und verliert kein Gold.
- **Aufträge:** Bewohner mit einem ! haben Arbeit. Gelb: Früchte, Beeren, Pilze und Kräuter sammeln (ansehen zeigt den Namen, E hebt auf, auch die Fliegenpilze im Wald) oder einfache Monster besiegen. Rot: Dungeons. Orange: eine Burg verteidigen. Höchstens fünf gleichzeitig, Ziele stehen im Kompass und auf der Karte.
- **Mehr Auftragsarten:** Jäger lassen Tiere der Umgebung jagen und setzen Kopfgelder auf Banden in Monsterlagern aus, Bauern und Älteste schicken euch mit Lieferungen in Nachbarorte (Lohn beim Empfänger), und Reisende wollen zu Fuß in den nächsten Ort begleitet werden, unterwegs lauern Räuber
- **Geschichte:** 36 Kapitel von Level 1 bis 80, erzählt von Dorfältesten und Späherinnen: erst der Fürst der Glut, danach der Weltenfresser. Besserer Lohn als gewöhnliche Aufträge, im Auftragsfenster (J) nachzulesen. Alle Kapitel stehen in `src/adventure/Story.js`, neue kommen ans Ende
- **Wegweiser:** Ein Zeichen im Bild zeigt das nächste Ziel, in Dungeons führen Pfeile am Boden den Fußweg entlang (`Guide.js` rechnet, `GuideClient.js` zeigt). N wechselt den Auftrag. Oben rechts liegt eine kleine Karte (`MiniMap.js`), im Dungeon mit den schon gesehenen Räumen
- **Fähigkeitenbaum:** Ein Punkt je Level, sechs Bäume (Held und fünf Waffen) mit je sechs Reihen, Taste L. Jede Waffe kann zwei weitere Fähigkeiten lernen (G und V). Umlernen kostet Gold. Bäume und Werte stehen in `Talents.js`, die Wirkung beim Host in `Feats.js`, das Bild in `FeatFx.js`
- **Waffen in der Hand:** 40 Modelle (acht Seltenheiten, fünf Arten), ganz aus Formen gerechnet, mit eigenem Shader für Metall, Leder und Edelsteine (`src/player/WeaponModels.js`)
- **Bergwerke:** In neuen Welten (ab `meta.gen` 11) führen Fördertürme in zwei oder drei Ebenen verzweigter Stollen (`world/Mines.js`), in vier Arten je nach Level. Erzadern darin darf man abbauen, sie wachsen nach
- **Dungeons:** Siebzehn Arten mit eigenen Monstern. Man findet sie auch ohne Auftrag. Jede Art hat einen eigenen Grundriss (`world/Blueprints.js`, `world/DeepBlueprints.js`) aus 8 bis 12 Räumen (`world/Rooms.js`): Vom Hauptweg zweigen Nebenräume und Rundwege ab, darunter Säulenhalle, Kerker, Zisterne, Galerie mit Obergeschoss, Tropfsteinhöhle, Stollen, Zeltlager, Spinnennest, Heiligtum und Schatzkammer. Mindestens drei Truhen liegen abseits des Wegs (je Spieler einmal), dazu meist eine Geheimkammer hinter einer losen Mauer. Am Ende wartet in einer 37×37 Blöcke großen und 16 Blöcke hohen Halle ein Endgegner mit angekündigten Angriffen (rote Flächen am Boden). Seine Truhe gibt jedem Beteiligten Rüstung auf dem eigenen Level und Material für den Schmied. Nach 15 Minuten füllt sich ein Dungeon wieder.
- **Überfälle:** Ab Level 8 greifen Monster in Wellen die Burg an, in der ihr euch aufhaltet, oder der Hauptmann schlägt Alarm. Fällt das Banner, ist die Burg besetzt, bis ihr alle Angreifer vertrieben habt.
- **Kampf:** Linksklick greift an, Rechtsklick löst die Fähigkeit der Waffe aus, ab Level 3 kommt mit F eine zweite dazu, ab Level 6 mit R ein Meisterschlag (lädt 40–50 Sekunden). Anführer und Endgegner haben unter dem Leben eine Leiste für ihre Standfestigkeit: Ist sie leer, taumeln sie, brechen ihren Angriff ab und nehmen 35 % mehr Schaden. Q weicht aus (dabei kurz unverwundbar, kostet 40 Ausdauer, und erst nach 1,4 Sekunden erholt sie sich wieder), C trinkt einen Heiltrank. Wer genau im richtigen Moment ausweicht, landet danach einen kritischen Konter. Jede Waffe hat eine Eigenheit: Schwert (jeder dritte Schlag stärker und unterbricht), Schwere Klinge (unterbricht), Dolch (Gift, doppelt von hinten), Bogen (Kopftreffer), Zauberstab (Feuer). Monster holen sichtbar aus und setzen dabei nach: Eine Rolle im letzten Moment rettet, Rückwärtsgehen nicht, denn rückwärts und beim Zuschlagen ist man langsamer. Gruppen kreisen ein und schlagen abwechselnd zu (höchstens zwei Nahkämpfer gleichzeitig; mehr als drei Gegner je Held gehen draußen gar nicht erst los, die übrigen beobachten, bis sie selbst getroffen werden oder Platz ist), Schützen zielen vor. Der Bogen reicht 20 m weit, der Zauberstab 16 m; beide machen weniger Schaden als der Nahkampf, denn bis der Gegner heran ist, schießt man gefahrlos. Ein getroffenes Monster ruft die übrigen in Sichtweite herbei und stürmt auf Schützen los. Ein normaler Schlag trifft einen Gegner voll und streift höchstens ein oder zwei weitere, Fähigkeiten treffen alle.
- **Tiefe Dungeons:** Ab Level 23 kommen zehn große Arten dazu: Labyrinth des Minotaurus, Hexengarten, Eiskrypta, Schattenfestung und Glutschmiede, ab Level 50 Grab des Sonnenkönigs, Gruft des Erzlichs, Tempel der Tiefe, Sturmfeste und Thron der Leere. Jede hat eine eigene, 43×43 Blöcke große Halle und vier Nebenräume. Im Gang schlagen Fallen Reihe für Reihe zu, der Boden leuchtet vorher. Das Tor zum Endgegner öffnet sich, wenn ihr die vier Runensteine in der Reihenfolge des Bildes über dem Tor berührt; eine falsche Rune löscht alle. Hinter einer losen Mauer liegt eine Geheimkammer (alle 15 Minuten neu gefüllt)
- **Schwerer Modus:** Am Blutstein vor jedem Dungeon einschaltbar, sobald man einen Dungeon bezwungen hat. Gegner sind vier Level stärker und öfter Anführer, die Truhe gibt ein Stück mehr, bessere Seltenheit, drei Edelsteine und mehr Gold
- **Musik im Abenteuer (src/core/music/ScoresAdventure.js):** EP *Hearth & Hollow* mit vier durchkomponierten Stücken, jedes für einen Ort: *Lanterns of the Old Village* (Siedlung), *Where the Road Goes* (unterwegs), *Below the Sealed Gate* (Dungeon) und *Crown of Embers* (Endgegner und Überfälle, setzt sofort ein). Dazwischen laufen passende Stücke der anderen EPs, nachts und bei Regen die ruhigen
- **Ansehen und eigenes Haus:** Jeder Auftrag für eine Siedlung erhöht euer Ansehen dort: vom Fremden über Bekannter, Freund und Held bis zum Ehrenbürger (bis 20 % Nachlass bei Händler und Kutscher). Ab Freund könnt ihr das Haus mit dem Schild kaufen und zweimal ausbauen: Bett (heilt, +10 % Erfahrung, allein bis zum Morgen), Truhe mit 20 bis 60 Plätzen für Ausrüstung und ein Garten mit Früchten und Kräutern
- **Entdeckungen:** Abseits der Wege liegen selten Monsterlager (erst räumen, dann gehört euch die Truhe im großen Zelt), überfallene Händler (wer sie rettet, bekommt ein Dankeschön) und Schreine. Vier Arten von Segen wirken acht Minuten lang zusätzlich zum Essen: Schaden, Leben, Ausdauer oder Erfahrung
- **Wohnorte der Gegner (`src/adventure/world/Lairs.js`):** Goblins hausen in einzelnen Hütten und in Dörfern, Orks weiter draußen in Dörfern und großen Festungen, Oger ab Level 6 allein oder zu wenigen in Höhlen an Berghängen. Wer alle Bewohner besiegt, darf an die Truhe, später ziehen neue ein. Auf der Karte stehen entdeckte Wohnorte in Rot. Sie gehören zum Startwert der Welt und erscheinen auch in bestehenden Welten, aber nicht dort, wo jemand nahe der Oberfläche etwas verändert hat (`meta.used`)
- **Mehr Helden, stärkere Gegner:** Leben und Schaden aller Gegner wachsen mit der Zahl der Helden in der Welt und noch einmal mit denen, die im Umkreis von 30 m zusammenstehen (`might` in `src/adventure/Rules.js`). In den Wohnorten leben dann auch mehr Gegner; sind alle festen Plätze besetzt, stellen sich weitere dazu (`dwellers` in `src/adventure/SpotHost.js`). Allein sind Endgegner etwas schwächer
- **Neue Dungeonarten in alten Welten:** Trägt eine Art in `THEMES` ein `since`, kommt sie in Welten von vor dieser Version nur außerhalb von `meta.known` vor (`knownRadius` in `src/adventure/world/AdventureSites.js`), damit sich kein Ort ändert, an dem schon jemand war. Für spätere Arten braucht es einen eigenen gemerkten Umkreis
- **Regionen:** Die Welt ist in feste Regionen mit eigenem Namen und eigener Levelspanne geteilt (`src/adventure/Regions.js`). Das Startgebiet Birkental hat Level 1–3, nach außen folgen je Ring vier Level mehr (4–7, 8–11 … bis 80). Gegner, Dungeons und Überfälle haben immer das Level ihrer Region: Es steigt weder mit dem Helden noch mit der Zeit. Oben rechts und auf der Karte (zwei Übersichten) stehen Name und Level, rot heißt deutlich zu stark. Aufträge zahlen höchstens nach dem Level ihrer Region.
- **Monster:** 35 Arten mit Anführern, tief unter der Erde die stärksten der Region. 24 davon gehören zu bestimmten Biomen, zur Nacht oder den äußeren Regionen (`src/adventure/MonsterWilds.js`, ab Level 50 `MonsterFar.js`), zum Beispiel Riesenskorpione in der Wüste, Eisriesen im Schnee, Dämonen ab Level 48 und Drachen ab Level 76. Schwache Monster sind klein, starke groß, Anführer und Endgegner noch größer. Bild, Trefferfläche, Abstand und Reichweite kommen gemeinsam aus `mobBody` in `src/adventure/Rules.js`. Endgegner haben acht angekündigte Angriffe (`MOVES`), welche Art welche beherrscht, steht in `BOSS_MOVES`.
- **Tiere:** Herden passend zum Biom, alle angreifbar und mit dem Level der Region (`src/adventure/Beasts.js`). Name und Lebensbalken zeigen das Gemüt. Friedliche (grün) laufen weg und wehren sich erst unter 35 % Leben oder in die Enge getrieben. Ausgeglichene (gelb: Wildschwein, Elch, Elefant, Wisent, Steinbock) greifen an, wenn man sie schlägt, bis zu zwei Artgenossen helfen. Aggressive (rot: Wolf, Braunbär, Krokodil) greifen Spieler in der Nähe von selbst an.
- **Inventar (Tab, I oder K):** Die eigene Figur steht drehbar in der Rüstkammer. Ausrüstung zieht man aus der Tasche auf die Figur (oder Doppelklick/Rechtsklick), zurück in die Tasche legt man sie ab. Rüstung und Waffe sieht man an der Figur, auch bei Mitspielern (`src/player/AvatarArmor.js`). Im Reiter „Rucksack“ belegt man die Tasten 1–9; im Bild gibt es keine Slots, beim Wechseln erscheint kurz der Name.
- **Level:** Der Stufenplan in `src/adventure/Leveling.js` legt fest, wie viele Minuten jedes Level dauert, zusammen rund 20 Stunden bis Level 60 und rund 33 bis Level 80. Die nötige Erfahrung rechnet das Spiel daraus aus. Für neuen Inhalt `MAX_LEVEL` erhöhen und den Plan um eine Zeile verlängern, die Regionen wachsen mit. `tests/adventure-leveling.test.mjs` spielt den ganzen Weg nach und schlägt an, wenn neue Monster, Dungeons oder Waffen ihn verschieben.
- **Held:** Level bis 80, acht Ausrüstungsplätze, acht Seltenheiten, drei Sets. Schaufel, Spitzhacke und Axt werden mit Level 5, 10 und 15 besser.
- **Händler und Schmied:** Der Händler verkauft Heiltränke und Rüstung auf eurem Level und kauft Beute und Gesammeltes. Der Schmied zerlegt Stücke und stellt aus Eisen, Stahl und Titan neue her. Je größer die Siedlung, desto Selteneres gibt es. Natürliche Erze geben beim Abbauen Material.
- **Begleiter:** Zu Beginn keiner. Ab Level 8 verdient ihr euch bei Tierhüterinnen Hund, Katze, Fuchs und Pinguin, jeder mit einem kleinen Bonus.
- **Niederlage:** Aufstehen in der letzten Siedlung kostet 10 % des Goldes, Ausrüstung und Level bleiben.

Alle Werte und Formeln stehen in `src/adventure/Rules.js`. Der Host berechnet Monster, Treffer und Beute.

### Geologie von Terra (konfigurierbar in `src/world/BlockRegistry.js`)

| Tiefe | Schicht | Rohstoffe | Härte |
|---|---|---|---|
| 0–10 m | Oberboden | Erde, Sand, Kies, Feuerstein, Bernstein | 1 |
| 10–50 m | Lehm & Kalkstein | Lehm, Kies, Kalkstein, Quarz, Bernstein | 2 |
| 50–150 m | Kohle & Kupfer | Gestein, Kohle, Kupfer | 3 |
| 150–300 m | Eisen & Zinn | Tiefengestein, Eisen, Zinn (ab 290 m Lavaseen) | 4 |
| 300–600 m | Edelmetalle | Granit, Silber, Gold | 5 |
| 600–1000 m | Basaltmantel | Platin, Titan | 6 |
| 1000–2500 m | Abyssische Kruste | Uran, Seltene Erden (+ Energiekerne) | 7 |
| 2500–4500 m | Gneis & Marmor | Wolfram, Graphit | 8 |
| 4500–7000 m | Pegmatit | Lithium, Smaragd, Tantal | 9 |
| 7000–10000 m | Granulit | Nickel, Molybdän | 10 |
| 10000–13500 m | Diamant | Diamanten im Blaugrund (ab hier Hitze) | 11 |
| 13500–17000 m | Peridotit | Chromit, Peridot | 12 |
| 17000–20500 m | Eklogit | Granat, Rutil | 13 |
| 20500–24000 m | Magmakammern | Iridium, Osmium, Lavataschen | 14 |
| 24000–25000 m | Xeno-Kern | Xenit, Kernkristalle (+ Energiekerne) | 15 |

Welten, die vor 0.10 angelegt wurden, behalten bis 3.000 m die alte Abfolge (Xeno-Kern 2.500–3.000 m); darunter folgen Gneis bis Xeno-Kern wie oben.

**Tiefe Schichten der anderen Planeten** (src/progression/PlanetManager.js):

| Tiefe | Ignis | Glacius | Nexaris |
|---|---|---|---|
| 2500–5500 m | Tuffstein: Feueropal, Schwefel | Blaueis: Methanhydrat, Frostkristall | (ab 1500 m) Leuchtkristall-Höhlen: Leuchtkristall, Nexium |
| 5500–10000 m | Magmatit: Chrom, Mangan | Salzstock: Kalisalz, Borax | (ab 5000 m) Myzelgestein: Sporenkapseln, Plasmakristall |
| 10000–17000 m | Glutmantel: Wolfram, Iridium | Kryo-Schiefer (bis 15000 m): Aquamarin, Saphir; danach unterirdischer Ozean | Resonanzstein: Resonanzkristall, Meteoreisen |
| 17000–24000 m | Schmelzzone: Osmium, Rubin, Lava | Hochdruckeis (ab 19000 m): Diamant | Plasma-Adern: Plasmaader, Osmium |
| 24000–25000 m | Xeno-Kern | Xeno-Kern | Xeno-Kern |

Auch hier behalten ältere Welten alles bis 3.000 m. Ab 10.000 m bremst die Hitze das Abbauen – dagegen helfen Kühlanzug, Kühlanzug II und die Forschung *Wärmetauscher*. Die Großbohranlage erreicht Härte 9–15 mit Bohrköpfen aus den neuen Erzen.

**Härte als roter Faden (seit 0.10.9, gilt in allen Welten):** Jede Schicht ist genau eine Stufe härter als die davor, auch über die Planeten hinweg: Terra 1–15, Ignis 16–25, Glacius 26–36, Nexaris 37–44, Vorago 45–53 (Feld `hard` der Schichten). Entscheidend ist die Schicht, nicht das Material (`TerrainGenerator.hardnessAt`, `hpAt`); gebaute Blöcke und Holz behalten ihre eigene Stufe. Die Werkzeuge reichen bis Härte 14, danach folgen 39 **Beschichtungen** (`src/progression/Coatings.js`, Shop → Werkzeuge). Sie gelten für die ganze Welt, heben den Rutil-Fusionsbohrer und voll ausgebaute Abbaumaschinen um je eine Stufe und kosten die Erze der gerade erreichten Schicht. Hinfliegen kann man schon vorher (seit 0.14.1), abbauen lässt sich das Gestein dort erst mit der passenden Beschichtung.

---

## Multiplayer- & Speicherarchitektur

### Autoritativer Host

- Der Host berechnet die gemeinsame Simulation. **Jeder** Spieler, auch der Host selbst über einen Loopback, schickt Anfragen (`mine`, `sell`, `buy`, `placeMachine` …) an den `HostManager`.
- Der Host prüft Reichweite, Werkzeugstufe, Kosten und Platzierung, wendet das Ergebnis an und verteilt kompakte Event-Pakete mit fortlaufender **Revision** (`rev`): `['b',x,y,z,id]`, `['eco',…]`, `['m+',…]` usw.
- Clients spiegeln den Zustand nur und verändern die Welt nie selbst (`SyncManager`).
- Terrain wird deterministisch aus dem Seed erzeugt. Übertragen und gespeichert werden **nur Änderungen**, nie ganze Chunks.
- Beim Beitritt wird der vollständige Weltstand übertragen (fragmentiert, mit Fortschrittsanzeige).

### Jeder Spieler kann speichern und hosten

- Der Host speichert alle **2 Minuten** sowie kurz nach wichtigen Ereignissen (Kauf, Maschine) einen vollständigen **Snapshot** und sendet `snapshot` an alle.
- Jeder Client speichert daraufhin seine Spiegelung mit **identischer Snapshot-ID und rev** in IndexedDB und bestätigt das (`snapAck`). Das HUD zeigt *„Kopien bei Mitspielern: 2/2 aktuell“* bzw. *„✓ Lokale Weltkopie aktuell“*.
- Verlässt der Host die Welt: finaler Snapshot → `sessionEnd` → alle speichern. Danach kann **jeder** seine Kopie im Hauptmenü mit *Spielen / Hosten* starten, und die anderen treten wieder bei.
- Bricht die Verbindung ab, speichert der Client den letzten bestätigten Stand und bietet *Erneut verbinden* an.

### Speicherbereiche

- **A – gemeinsamer Weltstand** (`WorldState`): Terrain-Änderungen, Maschinen, Lager, Credits, Energiekerne, Forschung, Planeten, Meta (`worldId`, `rev`, `snapshotId`, `savedAt`, `lastHost`).
- **B – persönlicher Spielstand** (`PlayerState`): Rucksack, Werkzeug, Upgrades, Position, Statistiken. Wird separat gespeichert und nie mit dem Weltinventar vermischt.

### Versions- und Konfliktschutz

- Der Lobby-Server führt ein **Register** (nur Metadaten: neueste rev pro World-ID, Host, Zeit; Datei `server/data/world-registry.json`). Will jemand einen älteren Stand hosten, erscheint eine Warnung.
- Tritt ein Spieler mit **neuerer** lokaler Kopie einem Host mit älterem Stand bei, bekommt er eine Warnung. Tritt er trotzdem bei, wird seine neuere Kopie vorher als **Backup** gesichert.
- `SaveManager.saveWorld` sichert einen vorhandenen neueren Stand grundsätzlich als Backup, bevor er durch einen älteren ersetzt würde.
- Rollierende Backups (6 pro Welt), Export/Import als JSON, **Absturz-Wiederherstellung** (Wiederherstellungspunkt alle 30 s und beim Schließen des Tabs; das Hauptmenü bietet ihn an, wenn er neuer ist).

---

## Projektstruktur

```
index.html · vite.config.js (bindet den Lobby-Server in den Dev-Server ein)
server/
  signaling.js        Lobby, Einladungscodes, WebRTC-Signalisierung, Relay, Versions-Register
  server.js           Produktionsserver (dist/ + /signal)
src/
  main.js             App: Hauptmenü, Welt erstellen/hosten/beitreten/importieren
  core/               Game (Sitzung & Spielschleife), GameConfig, SceneManager, InputManager, Effects, Music,
                      KeyBindings (Tastenbelegung), i18n + i18n-en (Englisch), babylon.js (gezielte Importe), util
  world/              World (Voxel + Änderungen), Chunk, ChunkMesher (Face-Culling + AO), ChunkRenderer,
                      TerrainGenerator, Noise (deterministisch), BlockRegistry (Blöcke & Schichten),
                      TextureAtlas (fertiger Texturatlas), AtlasLayout, VoxelRaycast, MiningSystem, Environment, WorldState,
                      meshWorker (Gelände & Meshing im Worker), Weather/WeatherState (Wetter & Wind), Ambience (Höhlen-Atmosphäre), Fish (Fische in Flüssen und Seen)
  player/             Player (FPS-Controller & Kollision), PlayerState/Inventory, RemotePlayers (Avatare), AvatarModel (Spielfigur aus dem Look), PaintedTools (gemalte Werkzeuge in der Hand)
  resources/          Economy (Preise, Kosten, Bezahlen)
  machines/           MachineRegistry, Machine (3D-Ansicht), MachineManager, ProductionManager (zeitbasierte Simulation),
                      BuildSystem (Bau-Modus), Placement (gemeinsame Regeln für Host & Client)
  adventure/          Abenteuermodus: Rules (Werte), Leveling (Stufenplan), AdventureHost (Monster, Kampf, Beute), AdventureClient, AdventureUI (Anzeige, Inventar), MobView, MonsterModels, MonsterWilds, MonsterFar, Regions (Levelgebiete), Beasts (Tiere),
                      Quests (Aufträge, Bewohner, Handel), TownHost/TownClient/TownUI, world/ (Siedlungen, Burgen, Dungeons)
  multiplayer/        MultiplayerManager (Fassade/Loopback), SignalingClient, PeerManager (WebRTC + Relay + Fragmentierung),
                      HostManager (autoritativ), SyncManager, SnapshotManager, WorldVersionManager, Protocol
  progression/        ToolRegistry, UpgradeManager, PlanetManager, Achievements (Erfolge & Aufträge)
  save/               SaveManager, LocalSaveManager (IndexedDB), RecoveryManager
  ui/                 UI (Panels/Toasts/Dialoge), HUD, MainMenu, ShopUI, InventoryUI, MachineUI, MapUI, MultiplayerUI (Pausemenü, Team), CharacterEditor, ChatUI
public/assets/        Texturatlas der Blöcke (textures/blocks.webp, blocks-low.webp), Icons (icons.webp) und Werkzeuge in der Hand (tools.webp); Platz für Modelle und Sounds
art/textures/         Ausgangsbilder der Block-Texturen
art/icons/            Ausgangsbilder der Icons und Werkzeuge (gemalte Blätter auf Magenta)
scripts/              build-textures.cjs: baut den Texturatlas aus art/textures (`npm run textures`); build-icons.cjs: baut Icons und Werkzeuge aus art/icons (`npm run icons`)
```

### Automatische Tests

`npm test` führt alle Dateien `tests/*.test.mjs` aus, ohne Fenster (unter Windows ab Node 21):

- **Gelände:** Alle Generationen auf allen Planeten sehen noch genauso aus (`tests/terrain.json`). Für eine neue Generation ergänzt `npm run test:terrain` die fehlenden Fingerabdrücke.
- **Spielweg:** Von der Holzschaufel bis zur letzten Beschichtung gibt es keine Sackgasse, jede Maschine ist bezahlbar.
- **Mehrspieler:** Sechs Spieler an einem echten `HostManager` (Graben, Rechte, Markierungen, Händler, Weltereignisse).
- **Maschinen, Bauen und Rakete:** Förderbänder, Blöcke, Türen und Flüge. Gäste laufen dabei mit dem echten `SyncManager` mit (`tests/host-suite.mjs`).
- **Abenteuer:** Dörfer, Dungeons, Aufträge, Überfälle und Reisen, allein und zu mehreren.
- **Speichern und Desktop-App:** Backups, Import und Weitergabe der Welt, kaputte Anfragen an den Server, Updates, Neuladen nach einem Absturz.
- **Musik:** Melodien bleiben im Tonumfang, schließen richtig und unterscheiden sich; Reihenfolge, Zufall und Favoriten im Player.
- **Daten und Englisch:** eindeutige Nummern, gültige Rezepte und Kosten, vorhandene Bilder, übersetzte Texte.

### Performance-Grundsätze

- Ein Mesh pro 16³-Chunk, nur sichtbare Flächen, Ambient Occlusion als Vertexfarbe.
- Neuaufbau nur betroffener Chunks (plus Nachbarn an Rändern), über mehrere Frames verteilt (Zeitbudget 6 ms).
- Gerendert werden nur die Oberfläche und ein Tiefenfenster um den Spieler (−3/+2 Chunk-Ebenen).
- Gelände-Erzeugung und Chunk-Meshing laufen in Web Workern (`src/world/meshWorker.js`); nur Blockänderungen beim Graben werden sofort im Hauptthread gebaut.
- Gezielte Babylon-Importe (`src/core/babylon.js`) halten das Spiel-Paket bei rund 2 MB.
- Voxel-Raycast (DDA) statt Mesh-Picking; Partikel als Instanzen; 18 Baumarten, per Welten-Seed über Klimazonen verteilt (src/world/Trees.js).

### Debugging

In der Browserkonsole stehen `window.__deepcore` (laufende Sitzung) und `window.__app` zur Verfügung.

---

## Stand & nächste Schritte

**Umgesetzt:** Babylon-Grundgerüst, stilisierte Welt, First-Person-Steuerung, Lobby mit Einladungscode, WebRTC,
sichtbare Mitspieler, Chunk-Terrain mit Schichten und Höhlen, autoritativer Abbau mit Sync, Wirtschaft, Werkzeuge, Upgrades,
Lieferaufträge, Schmelzofen, Förderbänder, Erzsortierer, Stromnetz, Forschung, mehrere Maschinentypen,
drei weitere Planeten, freie Welt ohne Landgrenzen, Tiere nach Biomen, Karte & Wegpunkte, Wetter, Höhlen-Atmosphäre, Musik, Team-Statistik mit Rangliste, Spielerfarben,
Einstellungen inkl. Tastenbelegung und Englisch, IndexedDB-Speicherung mit Snapshots, Host-Übergabe, Backups, Export/Import
sowie Windows-Installer mit automatischen Updates.

**Mögliche nächste Schritte:** Mac-Version, weitere Maschinen und Planeten-Inhalte, Spielerwünsche aus den Tests.

**Bekannte Einschränkungen:**

- Konflikterkennung vergleicht Revisionsnummern. Zwei getrennt weitergespielte Kopien werden nicht zusammengeführt, es wird nur gewarnt.
- Persönliche Werte wie die Werkzeugstufe meldet der Client selbst (Koop-Vertrauensmodell).

## Desktop-App (Windows)

Das Spiel läuft auch als eigenständiges Windows-Programm (Electron). Die App startet intern
den Spielserver inkl. Lobby; Speicherstände liegen im Benutzerprofil.

| Befehl | Ergebnis |
|---|---|
| `npm run app` | App lokal testen (Mac/Windows) |
| `npm run dist:win` | Installer `release/DEEPCORE-Setup.exe` bauen, ohne ihn zu veröffentlichen |
| `npm run release:win` | Installer bauen und als GitHub-Release veröffentlichen (Auto-Update) |

Der Installer lässt sich auch auf einem Mac mit Apple-Chip bauen (NSIS-Toolset 3.12, `build.toolsets.nsis` in `package.json`).
Die App prüft beim Start über `electron-updater` die GitHub-Releases auf neue Versionen (siehe `electron/main.js`).

**Multiplayer mit der App:** Der Einladungscode funktioniert direkt übers Internet (siehe *Mit Freunden spielen*).

**Hinweis:** Ohne Code-Signatur zeigt Windows beim ersten Start „Der Computer wurde durch Windows geschützt“ →
„Weitere Informationen“ → „Trotzdem ausführen“.
