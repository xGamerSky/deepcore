/**
 * Errungenschaften (inkl. versteckter Easter Eggs) und Aufträge fürs Early Game.
 *
 * Beides gehört zum persönlichen Spielstand (playerState.achievements / playerState.quest).
 * Belohnungen (Credits) schreibt der Host der gemeinsamen Kasse gut (Koop-Vertrauensmodell).
 */
import { RESEARCH, researchCount } from './Research.js';
import { GameConfig } from '../core/GameConfig.js';
import { BLOCKS } from '../world/BlockRegistry.js';
import { itemsCount } from '../resources/Economy.js';

/**
 * hidden: erscheint bis zur Freischaltung als „???“ mit einem kleinen Rätsel-Hinweis (hint)
 */
// prettier-ignore
export const ACHIEVEMENTS = [
  // --- Abbau ---------------------------------------------------------------
  { id: 'first_block', icon: '⛏', name: 'Erster Spatenstich', desc: 'Baue deinen ersten Block ab.', reward: 5 },
  { id: 'blocks_100', icon: '⛏', name: 'Fleißiger Gräber', desc: 'Baue 100 Blöcke ab.', reward: 20 },
  { id: 'blocks_1000', icon: '⛏', name: 'Maulwurf', desc: 'Baue 1.000 Blöcke ab.', reward: 100 },
  { id: 'blocks_10000', icon: '⛏', name: 'Tunnelbohrer', desc: 'Baue 10.000 Blöcke ab.', reward: 1000 },
  // --- Tiefe ---------------------------------------------------------------
  { id: 'depth_10', icon: '⬇', name: 'Unter der Grasnarbe', desc: 'Erreiche 10 m Tiefe.', reward: 10 },
  { id: 'depth_50', icon: '⬇', name: 'Felsenfest', desc: 'Erreiche 50 m Tiefe (Gestein).', reward: 50 },
  { id: 'depth_150', icon: '⬇', name: 'Eisenzeit', desc: 'Erreiche 150 m Tiefe.', reward: 200 },
  { id: 'depth_300', icon: '⬇', name: 'Edelmetallsucher', desc: 'Erreiche 300 m Tiefe.', reward: 500 },
  { id: 'depth_600', icon: '⬇', name: 'Mantelbohrer', desc: 'Erreiche 600 m Tiefe.', reward: 2000 },
  { id: 'depth_1000', icon: '⬇', name: 'Abyssal', desc: 'Erreiche 1.000 m Tiefe.', reward: 5000 },
  { id: 'depth_2500', icon: '⬇', name: 'Xeno-Kern', desc: 'Erreiche 2.500 m Tiefe.', reward: 20000 },
  { id: 'depth_5000', icon: '⬇', name: 'Kristallkammer', desc: 'Erreiche 5.000 m Tiefe (Pegmatit).', reward: 100000 },
  { id: 'depth_10000', icon: '💎', name: 'Diamantenfieber', desc: 'Erreiche 10.000 m Tiefe (Diamant).', reward: 500000 },
  { id: 'depth_15000', icon: '⬇', name: 'Erdmantel', desc: 'Erreiche 15.000 m Tiefe (Peridotit).', reward: 1500000 },
  { id: 'depth_20000', icon: '🌋', name: 'Glutnah', desc: 'Erreiche 20.000 m Tiefe.', reward: 4000000 },
  // --- Erkunden ------------------------------------------------------------
  { id: 'cave', icon: '🕳', name: 'Höhlenforscher', desc: 'Entdecke eine Höhle.', reward: 25 },
  { id: 'fall', icon: '💨', name: 'Freier Fall', desc: 'Überstehe einen Sturz aus 25 m Höhe.', reward: 15 },
  { id: 'ladder', icon: '🪜', name: 'Kletterkünstler', desc: 'Setze eine Leiter an eine Wand.', reward: 5 },
  { id: 'hook', icon: '🪝', name: 'Seilschaft', desc: 'Zieh dich mit dem Enterhaken hoch.', reward: 10 },
  { id: 'recall', icon: '🏠', name: 'Heimweh', desc: 'Kehre mit [H] zum Startpunkt zurück.', reward: 5 },
  { id: 'backpack_full', icon: '🎒', name: 'Vollgepackt', desc: 'Fülle deinen Rucksack komplett.', reward: 10 },
  // --- Wirtschaft ----------------------------------------------------------
  { id: 'smelt', icon: '🔥', name: 'Feuer frei', desc: 'Euer Schmelzofen hat den ersten Barren gegossen.', reward: 25 },
  { id: 'bars_100', icon: '🔥', name: 'Gießerei', desc: 'Stellt gemeinsam 100 Barren her.', reward: 250 },
  { id: 'research', icon: '🔬', name: 'Wissenschaft!', desc: 'Euer Team hat die erste Forschung abgeschlossen.', reward: 50 },
  { id: 'research_all', icon: '🔬', name: 'Universalgelehrte', desc: 'Erforscht den kompletten Forschungsbaum.', reward: 5000 },
  { id: 'planet_ignis', icon: '🌋', name: 'Vulkanlandung', desc: 'Landet mit der Rakete auf dem Vulkanplaneten Ignis.', reward: 1000 },
  { id: 'planet_glacius', icon: '❄', name: 'Eiszeit', desc: 'Landet auf dem Eisplaneten Glacius.', reward: 3000 },
  { id: 'planet_nexaris', icon: '🪐', name: 'Erstkontakt', desc: 'Landet auf der fremden Welt Nexaris.', reward: 10000 },
  { id: 'planet_vorago', icon: '🕳', name: 'Am Rand des Abgrunds', desc: 'Landet auf Vorago, dem Planeten mit dem Abgrund.', reward: 30000 },
  { id: 'abyss_bottom', icon: '🌠', name: 'Bis zum Grund', desc: 'Erreiche auf Vorago den Grund des Abgrunds.', reward: 60000 },
  { id: 'abyss_places', icon: '🗺️', name: 'Kartograf des Abgrunds', desc: 'Besuche alle fünf besonderen Orte im Abgrund von Vorago.', reward: 40000 },
  { id: 'abyss_beasts', icon: '🐾', name: 'Unheimliche Nachbarn', desc: 'Mach auf Vorago Bekanntschaft mit acht eigenwilligen Wesen.', reward: 30000 },
  { id: 'abyss_ancients', icon: '🐉', name: 'Freund der Urwesen', desc: 'Begegne auf Vorago allen acht Urwesen, in jedem Ring einem.', reward: 100000 },
  { id: 'abyss_relics', icon: '🏺', name: 'Sammler der Tiefe', desc: 'Finde auf Vorago zehn verschiedene Relikte.', reward: 80000 },
  { id: 'abyss_unique', icon: '💠', name: 'Unschätzbar', desc: 'Finde auf Vorago ein einzigartiges Relikt.', reward: 60000 },
  { id: 'abyss_bird', icon: '🔭', name: 'Himmelsschreiter', desc: 'Entdecke auf Vorago den Riesenvogel durchs Fernrohr.', reward: 50000 },
  { id: 'contract', icon: '📋', name: 'Lieferant', desc: 'Erfülle einen Lieferauftrag.', reward: 15 },
  { id: 'contracts_10', icon: '📋', name: 'Zuverlässiger Partner', desc: 'Erfüllt als Team 10 Lieferaufträge.', reward: 150 },
  { id: 'first_sale', icon: '💰', name: 'Erstes Geschäft', desc: 'Verkaufe Rohstoffe an der Verkaufsstation.', reward: 5 },
  { id: 'earned_1k', icon: '💰', name: 'Kleinunternehmer', desc: 'Verdiene insgesamt 1.000 ¢.', reward: 50 },
  { id: 'earned_100k', icon: '💰', name: 'Bergbaumagnat', desc: 'Verdiene insgesamt 100.000 ¢.', reward: 2000 },
  { id: 'tool_pick', icon: '🛠', name: 'Werkzeugmacher', desc: 'Kaufe eine Spitzhacke.', reward: 10 },
  { id: 'tool_stone', icon: '🛠', name: 'Steinzeit', desc: 'Kaufe ein Steinwerkzeug.', reward: 20 },
  { id: 'tool_iron', icon: '🛠', name: 'Eisenhart', desc: 'Kaufe ein Eisenwerkzeug.', reward: 100 },
  { id: 'tool_power', icon: '⚙', name: 'Maschinenzeitalter', desc: 'Kaufe ein Maschinenwerkzeug.', reward: 1000 },
  { id: 'machine', icon: '⚙', name: 'Automatisierung', desc: 'Stelle eine Maschine auf.', reward: 50 },
  // --- Ausrüstung & Elemente ------------------------------------------------
  { id: 'torch', icon: '🔥', name: 'Licht ins Dunkel', desc: 'Setze deine erste Fackel.', reward: 5 },
  { id: 'torches_50', icon: '🔥', name: 'Lichterkette', desc: 'Setze 50 Fackeln.', reward: 40 },
  { id: 'bucket', icon: '🪣', name: 'Wasserträger', desc: 'Schöpfe Wasser oder Lava mit dem Eimer.', reward: 10 },
  { id: 'scanner', icon: '📡', name: 'Röntgenblick', desc: 'Benutze den Erzscanner.', reward: 10 },
  { id: 'blast', icon: '🧨', name: 'Kaboom!', desc: 'Zünde eine Stange Dynamit.', reward: 15 },
  { id: 'blast_100', icon: '🧨', name: 'Sprengmeister', desc: 'Sprenge insgesamt 100 Blöcke.', reward: 60 },
  { id: 'amber', icon: '🟠', name: 'Bernsteinzimmer', desc: 'Sammle 10 Bernstein.', reward: 40 },
  { id: 'obsidian', icon: '🟣', name: 'Obsidianschmied', desc: 'Baue Obsidian ab (Wasser + Lavaquelle).', reward: 100 },
  { id: 'deep_cave', icon: '🕳', name: 'Höhlenforscher', desc: 'Entdecke eine Riesenhöhle unter 2.500 m.', reward: 2000 },
  { id: 'deep_folk', icon: '🏮', name: 'Licht im Dunkeln', desc: 'Besuche eine Siedlung des Tiefenvolks.', reward: 5000 },
  { id: 'deep_city', icon: '🏛', name: 'Versunken, nicht vergessen', desc: 'Finde die Versunkene Stadt.', reward: 25000 },
  { id: 'deep_heart', icon: '💠', name: 'Im Herzen des Planeten', desc: 'Berühre das Herz in der Kernkammer.', reward: 100000 },
  { id: 'mineral', icon: '💎', name: 'Einzelstück', desc: 'Finde dein erstes Mineral.', reward: 1000 },
  { id: 'mineral_50', icon: '💎', name: 'Kurator', desc: 'Tragt 50 Mineralien in eurer Sammlung zusammen.', reward: 50000 },
  { id: 'mineral_legend', icon: '💎', name: 'Jahrhundertfund', desc: 'Finde ein legendäres Mineral.', reward: 50000 },
  { id: 'swim', icon: '🏊', name: 'Seepferdchen', desc: 'Schwimme insgesamt 100 m.', reward: 20 },
  { id: 'lava_seen', icon: '🌋', name: 'Feuerprobe', desc: 'Entdecke einen Lavasee in der Tiefe.', reward: 150 },
  // --- Easter Eggs (versteckt) ----------------------------------------------
  { id: 'duck', icon: '🦆', name: 'Quack!', desc: 'Du hast das Quietscheentchen gefunden – es gibt nur eins pro Welt.', reward: 500, hidden: true, hint: 'Irgendwo zwischen 20 und 50 m quakt es leise …' },
  { id: 'treasure', icon: '🧰', name: 'Schatzsucher', desc: 'Öffne eine Schatztruhe.', reward: 100, hidden: true, hint: 'Höhlenböden lohnen einen zweiten Blick.' },
  { id: 'fossil', icon: '🦴', name: 'Paläontologe', desc: 'Grabe ein Fossil aus.', reward: 50, hidden: true, hint: 'Lehm und Kalk bewahren uralte Geheimnisse.' },
  { id: 'konami', icon: '🎮', name: 'Alte Schule', desc: '↑ ↑ ↓ ↓ ← → ← → B A', reward: 99, hidden: true, hint: 'Ein Code aus alten Konsolen-Zeiten.' },
  { id: 'answer', icon: '🌌', name: 'Die Antwort', desc: '42 – die Antwort auf die Frage nach dem Leben, dem Universum und dem ganzen Rest.', reward: 42, hidden: true, hint: 'Was ist die Antwort auf alles? Sag es im Chat.' },
  { id: 'world_end', icon: '🌍', name: 'Weit gereist', desc: 'Du hast dich 12 km vom Startpunkt entfernt.', reward: 25, hidden: true, hint: 'Wie weit kann man eigentlich laufen?' },
  { id: 'roof', icon: '🏠', name: 'Dachdecker', desc: 'Du standest auf dem Dach des Shops.', reward: 30, hidden: true, hint: 'Von oben sieht der Shop ganz anders aus.' },
  { id: 'treetop', icon: '🌳', name: 'Baumkrone', desc: 'Du standest oben auf einem Baum.', reward: 30, hidden: true, hint: 'Klettern geht nicht nur in Schächten.' },
  { id: 'bedrock', icon: '🔥', name: 'Ganz unten', desc: 'Du hast den Planetenkern berührt.', reward: 10000, hidden: true, hint: 'Tiefer geht es wirklich nicht.' },
  { id: 'night_owl', icon: '🦉', name: 'Nachteule', desc: 'Du hast zwischen 0 und 4 Uhr gegraben.', reward: 20, hidden: true, hint: 'Manche graben, wenn andere schlafen.' },
  { id: 'bunny', icon: '🐇', name: 'Häschen', desc: 'Du bist 500 Mal gesprungen.', reward: 25, hidden: true, hint: 'Hüpf, hüpf, hüpf …' },
  { id: 'penny', icon: '🪙', name: 'Kleinvieh macht auch Mist', desc: 'Du hast genau einen Block Erde verkauft.', reward: 1, hidden: true, hint: 'Jeder Cent zählt.' },
  { id: 'hot_feet', icon: '🥵', name: 'Heiße Sohlen', desc: 'Du bist in Lava gefallen – und wurdest gerettet.', reward: 50, hidden: true, hint: 'Manche Bäder sind viel zu heiß.' },
  { id: 'mosquito', icon: '🦟', name: 'Urzeit-Mücke', desc: 'In einem Bernstein steckte eine uralte Mücke.', reward: 77, hidden: true, hint: 'Bernstein bewahrt manchmal mehr als nur Harz.' },
];
export const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/**
 * Aufträge: führen neue Spieler Schritt für Schritt durch das Early Game.
 * progress(ps, game) -> [aktuell, Ziel]
 */
const has = (ps, id) => !!ps.achievements?.[id];
const coat = (g) => g.state.research?.coating | 0;
const visited = (g, planet) => (g.state.planets?.unlocked?.includes(planet) ? 1 : 0);
const machinesOf = (g, type) => [...g.state.machines.values()].filter((m) => m.type === type);
// prettier-ignore
export const QUESTS = [
  { id: 'dig', title: 'Grab dich ein', text: 'Baue 15 Blöcke mit der Schaufel ab.', reward: 10, progress: (ps) => [ps.stats.blocksMined, 15] },
  { id: 'sell', title: 'Erster Verkauf', text: 'Verkaufe Rohstoffe an der Verkaufsstation [E].', reward: 10, progress: (ps) => [ps.stats.earned > 0 ? 1 : 0, 1] },
  { id: 'compass', title: 'Orientierung', text: 'Kaufe im Shop (Ausrüstung) den Kompass – er zeigt dir immer den Weg zur Basis.', reward: 15, progress: (ps) => [ps.gear?.compass ? 1 : 0, 1] },
  { id: 'pick', title: 'Bessere Ausrüstung', text: 'Kaufe im Shop die Holzspitzhacke.', reward: 15, progress: (ps) => [ps.tools.pickaxe > 0 ? 1 : 0, 1] },
  { id: 'depth10', title: 'Ab in die Tiefe', text: 'Erreiche 10 m Tiefe – dort beginnt Lehm & Kalkstein.', reward: 15, progress: (ps) => [Math.min(10, ps.stats.deepest), 10] },
  { id: 'torch', title: 'Licht ins Dunkel', text: 'Kaufe Fackeln und setze eine mit Rechtsklick (Fackel in der Schnellleiste wählen).', reward: 15, progress: (ps) => [has(ps, 'torch') ? 1 : 0, 1] },
  { id: 'limestone', title: 'Kalk für Werkzeuge', text: 'Lagere 10 Kalkstein im gemeinsamen Lager ein.', reward: 20, progress: (ps, g) => [ps.tools.shovel > 1 || ps.tools.pickaxe > 1 ? 10 : Math.min(10, g.state.economy.storage.limestone || 0), 10] },
  { id: 'stonetool', title: 'Steinzeit', text: 'Kaufe die Steinschaufel oder Steinspitzhacke.', reward: 30, progress: (ps) => [ps.tools.shovel > 1 || ps.tools.pickaxe > 1 ? 1 : 0, 1] },
  { id: 'ladder', title: 'Sicher zurück', text: 'Kaufe Leitern (Shop → Ausrüstung) und setze eine an eine Wand.', reward: 10, progress: (ps) => [has(ps, 'ladder') ? 1 : 0, 1] },
  { id: 'build', title: 'Baumeister', text: 'Setze einen Block aus dem Rucksack: in die Schnellleiste ziehen ([I]), wählen und Rechtsklick (z. B. um ein Loch zu schließen).', reward: 10, progress: (ps) => [Math.min(1, ps.stats.placed || 0), 1] },
  { id: 'amber', title: 'Bernsteinjäger', text: 'Finde 3 Bernstein – orange Klumpen in Erde und Lehm.', reward: 30, progress: (ps) => [Math.min(3, ps.stats.mined?.amber || 0), 3] },
  { id: 'backpack', title: 'Mehr Platz', text: 'Kaufe ein Rucksack-Upgrade.', reward: 30, progress: (ps) => [ps.upgrades.backpack > 0 ? 1 : 0, 1] },
  { id: 'contract', title: 'Lieferant', text: 'Erfülle einen Lieferauftrag – Verkaufsstation [E] → Tab „Aufträge“.', reward: 40, progress: (ps) => [has(ps, 'contract') ? 1 : 0, 1] },
  { id: 'bucket', title: 'Wasserträger', text: 'Kaufe einen Eimer und schöpfe Wasser aus einem Teich [7].', reward: 25, progress: (ps) => [has(ps, 'bucket') ? 1 : 0, 1] },
  { id: 'cave', title: 'Höhlenforscher', text: 'Finde eine Höhle – sie liegen überall im Untergrund.', reward: 40, progress: (ps) => [has(ps, 'cave') ? 1 : 0, 1] },
  { id: 'scanner', title: 'Erzsucher', text: 'Kaufe den Erzscanner (180 ¢ + 5 Quarz) und scanne mit [R].', reward: 60, progress: (ps) => [has(ps, 'scanner') ? 1 : 0, 1] },
  { id: 'machine', title: 'Automatisierung', text: 'Kaufe einen Automatischen Bagger und stelle ihn mit [B] auf – seine Ausbeute sammelt er im eigenen Speicher ([E] öffnet ihn).', reward: 80, progress: (ps) => [has(ps, 'machine') ? 1 : 0, 1] },
  { id: 'windmill', title: 'Strom fürs Team', text: 'Maschinen brauchen Strom: Stellt ein Windrad höchstens 10 m neben den Bagger (Shop → Maschinen, 700 ¢ + 10 Kalkstein) – 4 kW reichen. Weiter weg verbinden Strommasten.', reward: 60, progress: (ps, g) => [machinesOf(g, 'windmill').length || machinesOf(g, 'generator').length ? 1 : 0, 1] },
  { id: 'pole', title: 'Netzwerker', text: 'Stellt einen Strommast auf (Shop → Maschinen, 120 ¢) – er verbindet Maschinen und Windräder bis 20 m weit.', reward: 50, progress: (ps, g) => [machinesOf(g, 'pole').length ? 1 : 0, 1] },
  { id: 'dynamite', title: 'Sprengmeister', text: 'Kaufe Dynamit und wirf eine Stange mit [G].', reward: 50, progress: (ps) => [has(ps, 'blast') ? 1 : 0, 1] },
  { id: 'depth50', title: 'Felsenfest', text: 'Erreiche 50 m Tiefe – das Gestein.', reward: 80, progress: (ps) => [Math.min(50, ps.stats.deepest), 50] },
  { id: 'orevein', title: 'Erzader', text: 'Baue Kohle oder Kupfer ab.', reward: 100, progress: (ps) => [(ps.stats.mined?.coal || 0) + (ps.stats.mined?.copper || 0) > 0 ? 1 : 0, 1] },
  { id: 'iron', title: 'Eisenzeit', text: 'Finde Eisenerz (ab 150 m).', reward: 250, progress: (ps) => [ps.stats.mined?.iron ? 1 : 0, 1] },
  // --- Mittleres Spiel ------------------------------------------------------
  { id: 'smelter', title: 'Feuer und Flamme', text: 'Kauft einen Schmelzofen (Shop → Maschinen) und stellt ihn mit [B] auf.', reward: 120, progress: (ps, g) => [machinesOf(g, 'smelter').length ? 1 : 0, 1] },
  { id: 'bars', title: 'Gießerei', text: 'Stellt 10 Barren her – füllt Erz und Kohle in die Slots des Ofens ([E] am Ofen).', reward: 150, progress: (ps, g) => [Math.min(10, g.state.stats.bars || 0), 10] },
  { id: 'chest', title: 'Zwischenlager', text: 'Stelle tiefer als 30 m eine Kiste auf (Shop → Ausrüstung, in der Schnellleiste wählen).', reward: 60, progress: (ps, g) => [[...g.state.chests.keys()].some((k) => +k.split(',')[1] < -30) ? 1 : 0, 1] },
  { id: 'irontool', title: 'Eisenhart', text: 'Kaufe ein Eisenwerkzeug.', reward: 200, progress: (ps) => [has(ps, 'tool_iron') ? 1 : 0, 1] },
  { id: 'rockbreaker', title: 'Felsbrecher', text: 'Verbessert einen Automatischen Bagger auf Stufe 2 – dann bricht er auch Gestein, Kohle und Kupfer.', reward: 200, progress: (ps, g) => [Math.min(2, Math.max(0, ...machinesOf(g, 'excavator').map((m) => m.level || 0))), 2] },
  { id: 'wallbox', title: 'Ladestation', text: 'Unter Tage gibt es keine Stromleitungen: Stellt an der Oberfläche eine Wallbox auf, um Akkus zu laden.', reward: 250, progress: (ps, g) => [machinesOf(g, 'wallbox').length ? 1 : 0, 1] },
  { id: 'akkubetrieb', title: 'Akkubetrieb', text: 'Stellt eine Maschine unter Tage auf und legt einen geladenen Akku in ihren Slot ([E] an der Maschine).', reward: 300, progress: (ps, g) => [[...g.state.machines.values()].some((m) => m.ug && (m.bat || 0) > 0) ? 1 : 0, 1] },
  { id: 'contracts5', title: 'Stammkunde', text: 'Erfüllt als Team 5 Lieferaufträge.', reward: 300, progress: (ps, g) => [Math.min(5, g.state.economy.contracts?.done || 0), 5] },
  { id: 'fullchest', title: 'Bis zum Rand', text: 'Füllt eine Kiste mit 1.000 Gegenständen – z. B. per Förderband von einer Abbaumaschine.', reward: 400, progress: (ps, g) => [Math.min(1000, Math.max(0, ...[...g.state.chests.values()].map((c) => Object.values(c.items || {}).reduce((a, n) => a + n, 0)))), 1000] },
  { id: 'depth300', title: 'Edelmetallsucher', text: 'Erreiche 300 m Tiefe – dort liegen Silber und Gold.', reward: 400, progress: (ps) => [Math.min(300, ps.stats.deepest), 300] },
  { id: 'gold', title: 'Goldrausch', text: 'Baue 5 Golderz ab.', reward: 500, progress: (ps) => [Math.min(5, ps.stats.mined?.gold || 0), 5] },
  { id: 'research', title: 'Forschergeist', text: 'Erforscht etwas im Shop → Tab „Forschung“ (kostet Barren).', reward: 300, progress: (ps, g) => [researchCount(g.state.research) ? 1 : 0, 1] },
  { id: 'smelter3', title: 'Hochofen', text: 'Verbessert einen Schmelzofen auf Stufe 3.', reward: 600, progress: (ps, g) => [Math.min(3, Math.max(0, ...machinesOf(g, 'smelter').map((m) => m.level || 0))), 3] },
  { id: 'goldbar', title: 'Goldreserve', text: 'Habt 5 Goldbarren gleichzeitig im gemeinsamen Lager.', reward: 800, progress: (ps, g) => [Math.min(5, g.state.economy.storage.gold_bar || 0), 5] },
  // --- Spätes Spiel ---------------------------------------------------------
  { id: 'depth600', title: 'Mantelbohrer', text: 'Erreiche 600 m Tiefe – den Basaltmantel.', reward: 1500, progress: (ps) => [Math.min(600, ps.stats.deepest), 600] },
  { id: 'platinum', title: 'Platin', text: 'Baue Platinerz ab.', reward: 2000, progress: (ps) => [ps.stats.mined?.platinum ? 1 : 0, 1] },
  { id: 'power', title: 'Maschinenzeitalter', text: 'Kaufe ein Maschinenwerkzeug.', reward: 3000, progress: (ps) => [has(ps, 'tool_power') ? 1 : 0, 1] },
  { id: 'earned100k', title: 'Großunternehmer', text: 'Verdiene insgesamt 100.000 ¢.', reward: 5000, progress: (ps) => [Math.min(100000, ps.stats.earned || 0), 100000] },
  { id: 'depth1000', title: 'Abyssal', text: 'Erreiche 1.000 m Tiefe.', reward: 8000, progress: (ps) => [Math.min(1000, ps.stats.deepest), 1000] },
  { id: 'uranium', title: 'Strahlend', text: 'Baue Uranerz ab – es leuchtet grün in der Abyssischen Kruste.', reward: 10000, progress: (ps) => [ps.stats.mined?.uranium ? 1 : 0, 1] },
  { id: 'depth2500', title: 'Xeno-Kern', text: 'Erreiche 2.500 m Tiefe.', reward: 20000, progress: (ps) => [Math.min(2500, ps.stats.deepest), 2500] },
  // --- Tiefe Schichten (nur auf Planeten mit tiefem Kern, z. B. Terra bis 25.000 m) ---
  { id: 'wolfram', minCore: 5000, title: 'Hartmetall', text: 'Baue Wolframerz ab – im Gneis ab 2.500 m.', reward: 100000, progress: (ps) => [ps.stats.mined?.wolfram ? 1 : 0, 1] },
  { id: 'alloyworks', minCore: 5000, title: 'Legierungen', text: 'Kauft einen Legierungsofen (Shop → Maschinen) und stellt ihn auf – Wolfram + Graphit ergeben Wolframkarbid.', reward: 150000, progress: (ps, g) => [machinesOf(g, 'alloyworks').length ? 1 : 0, 1] },
  { id: 'depth5000', minCore: 5000, title: 'Kristallkammer', text: 'Erreiche 5.000 m Tiefe – den Pegmatit mit Smaragden und Tantal.', reward: 250000, progress: (ps) => [Math.min(5000, ps.stats.deepest), 5000] },
  { id: 'emerald', minCore: 5000, title: 'Grünes Feuer', text: 'Baue 5 Smaragde ab.', reward: 400000, progress: (ps) => [Math.min(5, ps.stats.mined?.emerald || 0), 5] },
  { id: 'coolsuit', minCore: 10000, title: 'Kühlen Kopf bewahren', text: 'Kaufe den Kühlanzug (Shop → Ausrüstung) – ab 10.000 m wird es heiß.', reward: 500000, progress: (ps) => [ps.gear?.coolsuit || ps.gear?.coolsuit2 ? 1 : 0, 1] },
  { id: 'depth10000', minCore: 10000, title: 'Diamantenfieber', text: 'Erreiche 10.000 m Tiefe – den Blaugrund.', reward: 1000000, progress: (ps) => [Math.min(10000, ps.stats.deepest), 10000] },
  { id: 'diamond', minCore: 10000, title: 'Ein Diamant', text: 'Baue einen Diamanten ab.', reward: 1500000, progress: (ps) => [ps.stats.mined?.diamond ? 1 : 0, 1] },
  { id: 'depth17000', minCore: 17000, title: 'Eklogit', text: 'Erreiche 17.000 m Tiefe – Granat und Rutil.', reward: 3000000, progress: (ps) => [Math.min(17000, ps.stats.deepest), 17000] },
  { id: 'depth20500', minCore: 20500, title: 'Magmakammern', text: 'Erreiche 20.500 m Tiefe – ohne Kühlanzug II wird es hier zäh.', reward: 5000000, progress: (ps) => [Math.min(20500, ps.stats.deepest), 20500] },
  { id: 'osmium', minCore: 20500, title: 'Schwerstes Metall', text: 'Baue Osmiumerz ab.', reward: 8000000, progress: (ps) => [ps.stats.mined?.osmium ? 1 : 0, 1] },
  { id: 'core', title: 'Reise zum Mittelpunkt', text: 'Berühre den Planetenkern ganz unten.', reward: 50000, progress: (ps) => [has(ps, 'bedrock') ? 1 : 0, 1] },
  // --- Beschichtungen und die anderen Planeten --------------------------------
  { id: 'coat1', minCore: 20500, title: 'Härter als hart', text: 'Tragt die erste Beschichtung auf den Rutil-Fusionsbohrer auf (Shop → Werkzeuge → Beschichtungen).', reward: 10e6, progress: (ps, g) => [Math.min(1, coat(g)), 1] },
  { id: 'corecrystal', minCore: 20500, title: 'Herz des Planeten', text: 'Baue 10 Kernkristalle im Xeno-Kern ab.', reward: 12e6, progress: (ps) => [Math.min(10, ps.stats.mined?.corecrystal || 0), 10] },
  { id: 'launchpad', minCore: 20500, title: 'Startklar', text: 'Erforscht „Raumfahrt“ und stellt eine Startrampe auf (Shop → Maschinen → Raumfahrt).', reward: 12e6, progress: (ps, g) => [g.state.planets.unlocked.length > 1 || machinesOf(g, 'launchpad').length ? 1 : 0, 1] },
  { id: 'coat2', minCore: 20500, title: 'Bereit für Ignis', text: 'Tragt die Beschichtung „Kernkristall“ auf – ohne Härte 16 startet keine Rakete nach Ignis.', reward: 15e6, progress: (ps, g) => [Math.min(2, coat(g)), 2] },
  { id: 'ignis', minCore: 20500, title: 'Flug zum Vulkan', text: 'Fliegt mit der Rakete nach Ignis.', reward: 20e6, progress: (ps, g) => [visited(g, 'ignis'), 1] },
  { id: 'ruby', minCore: 20500, title: 'Rubinrot', text: 'Baue 30 Rubine ab – im Glutgestein auf Ignis ab 120 m.', reward: 25e6, progress: (ps) => [Math.min(30, ps.stats.mined?.ruby || 0), 30] },
  { id: 'coat8', minCore: 20500, title: 'Feuerfest', text: 'Bringt die Beschichtung auf Stufe 8.', reward: 35e6, progress: (ps, g) => [Math.min(8, coat(g)), 8] },
  { id: 'glacius', minCore: 20500, title: 'Ab ins Eis', text: 'Fliegt nach Glacius – dafür braucht ihr Härte 26.', reward: 50e6, progress: (ps, g) => [visited(g, 'glacius'), 1] },
  { id: 'sapphire', minCore: 20500, title: 'Blaues Eis', text: 'Baue 40 Saphire ab – auf Glacius ab 350 m.', reward: 60e6, progress: (ps) => [Math.min(40, ps.stats.mined?.sapphire || 0), 40] },
  { id: 'coat18', minCore: 20500, title: 'Kälter geht nicht', text: 'Bringt die Beschichtung auf Stufe 18.', reward: 70e6, progress: (ps, g) => [Math.min(18, coat(g)), 18] },
  { id: 'nexaris', minCore: 20500, title: 'Erstkontakt', text: 'Fliegt nach Nexaris – dafür braucht ihr Härte 37.', reward: 100e6, progress: (ps, g) => [visited(g, 'nexaris'), 1] },
  { id: 'resocrystal', minCore: 20500, title: 'Singender Stein', text: 'Baue 20 Resonanzkristalle ab – auf Nexaris ab 10.000 m.', reward: 120e6, progress: (ps) => [Math.min(20, ps.stats.mined?.resocrystal || 0), 20] },
  { id: 'coat30', minCore: 20500, title: 'Dreißig Schichten', text: 'Bringt die Beschichtung auf Stufe 30.', reward: 250e6, progress: (ps, g) => [Math.min(30, coat(g)), 30] },
  { id: 'vorago', minCore: 20500, title: 'Der Abgrund ruft', text: 'Fliegt nach Vorago – dort ist das Gestein ab Härte 45.', reward: 300e6, progress: (ps, g) => [visited(g, 'vorago'), 1] },
  { id: 'mistpearl', minCore: 20500, title: 'Perlen im Dunst', text: 'Baue 20 Nebelperlen ab – auf Vorago ab 2.600 m.', reward: 350e6, progress: (ps) => [Math.min(20, ps.stats.mined?.mistpearl || 0), 20] },
  { id: 'larimar', minCore: 20500, title: 'Stilles Wasser', text: 'Baue 30 Larimare ab – auf Vorago ab 9.000 m.', reward: 420e6, progress: (ps) => [Math.min(30, ps.stats.mined?.larimar || 0), 30] },
  { id: 'coat39', minCore: 20500, title: 'Sternenstaub', text: 'Tragt alle 39 Beschichtungen auf.', reward: 600e6, progress: (ps, g) => [Math.min(39, coat(g)), 39] },
];
export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
/** Gibt es den Auftrag in dieser Welt? (tiefe Aufträge nur bei tiefem Kern) */
export function questAvailable(q, g) {
  return !q.minCore || (g?.state?.world?.gen?.coreDepth || GameConfig.world.coreDepth) >= q.minCore;
}
/** Aufträge dieser Welt in Reihenfolge */
export function questsFor(g) {
  return QUESTS.filter((q) => questAvailable(q, g));
}
/** Reihenfolge der alten, nummerierten Aufträge (Spielstände vor der Umstellung auf IDs) */
const OLD_QUEST_ORDER = ['dig', 'sell', 'pick', 'depth10', 'limestone', 'stonetool', 'ladder', 'backpack', 'cave', 'machine', 'depth50', 'orevein', 'iron'];

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];

/** Verfolgt Fortschritt des lokalen Spielers und schaltet frei */
export class AchievementTracker {
  constructor(game) {
    this.game = game;
    const ps = game.playerState;
    ps.achievements = ps.achievements || {};
    // Aufträge: erledigte IDs (alte Spielstände hatten nur einen Zähler)
    if (!ps.questsDone) {
      ps.questsDone = {};
      for (const id of OLD_QUEST_ORDER.slice(0, ps.quest || 0)) ps.questsDone[id] = 1;
    }
    ps.stats.torches = ps.stats.torches || 0;
    ps.stats.blasted = ps.stats.blasted || 0;
    ps.stats.swum = ps.stats.swum || 0;
    ps.stats.mined = ps.stats.mined || {};
    ps.stats.jumps = ps.stats.jumps || 0;
    this.t = 0;
    this.keys = [];
    this.fallTop = null;
    this.wasGround = true;
    this._off = game.input.on('key', (code) => this.onKey(code));
  }

  get ps() {
    return this.game.playerState;
  }

  unlock(id) {
    const a = ACH_BY_ID[id];
    const g = this.game;
    // Errungenschaften bringen Credits für den Bergbau – im Abenteuermodus gibt es sie nicht
    if (!a || this.ps.achievements[id] || g.adventure) return;
    this.ps.achievements[id] = Date.now();
    g.ui.toast(`${a.icon} Errungenschaft: ${a.name}${a.reward ? ` (+${a.reward} ¢)` : ''}`, 'achievement', 5000);
    g.sound.play('fanfare');
    g.net.sendToHost({ t: 'achievement', id });
    g.snapshots?.savePlayer();
  }

  // ------------------------------------------------------------------ Ereignisse aus dem Spiel

  onKey(code) {
    this.keys.push(code);
    if (this.keys.length > KONAMI.length) this.keys.shift();
    if (this.keys.length === KONAMI.length && this.keys.every((k, i) => k === KONAMI[i])) {
      this.unlock('konami');
      this.game.effects?.confetti?.(this.game.player.eye);
    }
  }

  onReward(msg) {
    const st = this.ps.stats;
    if (msg.blast !== undefined) {
      // Sprengung: Ausbeute zählt nach Ressourcen
      st.blasted += msg.blast || 0;
      for (const [k, v] of Object.entries(msg.items || {})) st.mined[k] = (st.mined[k] || 0) + v;
      this.unlock('blast');
      if (st.blasted >= 100) this.unlock('blast_100');
    } else for (const [k, v] of Object.entries(msg.mined || (msg.block && msg.n ? { [msg.block]: msg.n } : {}))) st.mined[k] = (st.mined[k] || 0) + v;
    for (const k of msg.found || []) this.unlock(k);
    if ((st.mined.amber || 0) >= 10) this.unlock('amber');
    if (st.mined.obsidian) this.unlock('obsidian');
  }

  onTorch() {
    const st = this.ps.stats;
    st.torches++;
    this.unlock('torch');
    if (st.torches >= 50) this.unlock('torches_50');
  }

  onBucket(msg) {
    if (msg.fluid) this.unlock('bucket');
  }

  onScan() {
    this.unlock('scanner');
  }

  onContract(total) {
    this.unlock('contract');
    if (total >= 10) this.unlock('contracts_10');
  }

  onSold(items) {
    this.unlock('first_sale');
    const keys = Object.keys(items);
    if (keys.length === 1 && keys[0] === 'dirt' && items.dirt === 1) this.unlock('penny');
  }

  onBought(msg) {
    if (msg.kind !== 'tool') return;
    if (msg.toolKind === 'pickaxe') this.unlock('tool_pick');
    if (msg.toolKind === 'power') this.unlock('tool_power');
    if (msg.toolKind !== 'power' && msg.level === 2) this.unlock('tool_stone');
    if (msg.toolKind !== 'power' && msg.level === 3) this.unlock('tool_iron');
  }

  onChat(text) {
    if (/(^|\D)42(\D|$)/.test(text)) this.unlock('answer');
  }

  // ------------------------------------------------------------------ laufende Prüfungen

  update(dt) {
    const g = this.game;
    const pl = g.player;
    // Sturzhöhe messen
    if (pl.onGround || pl.onLadder || pl.grapple) {
      if (!this.wasGround && this.fallTop !== null && this.fallTop - pl.pos.y >= 25) this.unlock('fall');
      this.fallTop = null;
    } else if (this.fallTop === null || pl.pos.y > this.fallTop) this.fallTop = pl.pos.y;
    this.wasGround = pl.onGround || pl.onLadder;

    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.5;
    const ps = this.ps;
    const st = ps.stats;
    const u = (cond, id) => cond && this.unlock(id);
    u(st.blocksMined >= 1, 'first_block');
    u(st.blocksMined >= 100, 'blocks_100');
    u(st.blocksMined >= 1000, 'blocks_1000');
    u(st.blocksMined >= 10000, 'blocks_10000');
    for (const d of [10, 50, 150, 300, 600, 1000, 2500, 5000, 10000, 15000, 20000]) u(st.deepest >= d, 'depth_' + d);
    u(st.earned >= 1000, 'earned_1k');
    u(st.earned >= 100000, 'earned_100k');
    u(pl.depth >= (g.state.world?.gen?.coreDepth || GameConfig.world.coreDepth) - 1, 'bedrock');
    u(st.jumps >= 500, 'bunny');
    u(g.inventory.count >= g.inventory.capacity && itemsCount(ps.inventory) > 0, 'backpack_full');
    const hour = new Date().getHours();
    u(hour < 4 && st.blocksMined > 0, 'night_owl');
    // Höhle: Spieler steht in einer natürlich entstandenen Höhle
    const x = Math.floor(pl.pos.x),
      y = Math.floor(pl.pos.y + 0.5),
      z = Math.floor(pl.pos.z);
    const gen = g.state.world.gen;
    if (pl.depth >= 3 && gen.inBounds(x, z) && gen.caveAt(x, y, z) && gen.caveAt(x, y + 1, z)) this.unlock('cave');
    // Forschung (Teamleistung)
    const nRes = researchCount(g.state.research);
    u(nRes >= 1, 'research');
    const deepWorld = (g.state.world?.gen?.coreDepth || GameConfig.world.coreDepth) > 3000;
    u(RESEARCH.every((r) => g.state.research?.[r.id] || (r.tier >= 4 && !deepWorld)), 'research_all');
    // Planeten (Teamleistung)
    // erst nach der Landung: Freigeschaltet ist der Planet schon mitten im Flug
    if (!g.rocket?.flying) for (const p of ['ignis', 'glacius', 'nexaris', 'vorago']) u(g.state.planets?.unlocked?.includes(p), 'planet_' + p);
    // Schmelzofen (Teamleistung)
    u((g.state.stats.bars || 0) >= 1, 'smelt');
    u((g.state.stats.bars || 0) >= 100, 'bars_100');
    // Maschine aufgestellt
    for (const m of g.state.machines.values()) if (m.placedBy === g.profile.name) this.unlock('machine');
    // Orte
    u(Math.hypot(pl.pos.x, pl.pos.z) >= 11998, 'world_end'); // dort war bis 0.13.1 der Rand der Welt
    const shop = g.env.stationRects.shop;
    u(shop && pl.onGround && pl.pos.y >= shop.y0 + 5 && pl.pos.x >= shop.x0 && pl.pos.x <= shop.x1 && pl.pos.z >= shop.z0 && pl.pos.z <= shop.z1, 'roof');
    // Baumkrone: auf Laub eines Baums der Voxel-Welt stehen (Deko-Bäume hinter der Basis gibt es seit 0.6.13 nicht mehr)
    const under = pl.onGround && pl.pos.y >= 5 ? BLOCKS[g.state.world.getBlock(x, Math.floor(pl.pos.y - 0.1), z)] : null;
    u(!!under && under.type === 'leaves' && !g.state.placed.has(`${x},${Math.floor(pl.pos.y - 0.1)},${z}`), 'treetop');

    // Schwimmen & Lava
    if (pl.inFluid === 1) st.swum += Math.hypot(pl.vel.x, pl.vel.z) * 0.5;
    u(st.swum >= 100, 'swim');
    if (pl.depth > 280 && this.lavaNear()) this.unlock('lava_seen');

    this.updateQuest();
  }

  /** Lavafläche in Sichtweite? (Lichtanker der Chunks) */
  lavaNear() {
    return this.game.chunks.lavaLightsNear(this.game.player.pos, 18).length > 0;
  }

  /** Index des aktuellen Auftrags (erster nicht erledigter) */
  questIndex() {
    const done = this.ps.questsDone;
    const list = questsFor(this.game);
    const i = list.findIndex((q) => !done[q.id]);
    return i < 0 ? list.length : i;
  }

  /** Aktueller Auftrag (oder null, wenn alle erledigt) */
  currentQuest() {
    return questsFor(this.game)[this.questIndex()] || null;
  }

  updateQuest() {
    const q = this.currentQuest();
    if (!q) return;
    const [cur, goal] = q.progress(this.ps, this.game);
    if (cur < goal) return;
    const g = this.game;
    g.net.sendToHost({ t: 'questDone', id: q.id });
    g.ui.toast(`✔ Auftrag erledigt: ${q.title} (+${q.reward} ¢)`, 'good', 4500);
    g.sound.play('coin');
    this.ps.questsDone[q.id] = Date.now();
    this.ps.quest = this.questIndex();
    g.snapshots?.savePlayer();
  }

  counts() {
    const done = ACHIEVEMENTS.filter((a) => this.ps.achievements[a.id]).length;
    return { done, total: ACHIEVEMENTS.length };
  }

  dispose() {
    this._off?.();
  }
}
