/**
 * Nachrichtenübersicht (JSON über DataChannel bzw. Relay). Feld "t" = Typ.
 *
 * Client -> Host (Anfragen; der Host prüft und entscheidet):
 *   hello        { profileId, name, color, look, worldId, localRev, loadout, force, protocol }
 *   pcolor       { color }     plook { look }   (Spielerfarbe / Aussehen aus dem Charakter-Editor)
 *   pos          { p:[x,y,z], yaw, pitch, m }            (unzuverlässiger Kanal)
 *   loadout      { toolTier, upgrades }
 *   mine         { x, y, z, nx, ny, nz, shaft?:[mitteX, mitteZ, ersteLage] }
 *   sell         { items }
 *   sellStorage  { items }   (direkt aus dem gemeinsamen Lager verkaufen)
 *   deposit      { items, remote }
 *   withdraw     { items, room }   (aus dem gemeinsamen Lager nehmen)
 *   buy          { kind:'tool'|'upgrade'|'machine', tier?, key?, level?, type? }
 *   placeMachine { type, x, y, z }
 *   removeMachine{ id }
 *   upgradeMachine{ id }
 *   chat         { text }
 *   snapAck      { snapshotId, rev }
 *   bye          {}
 *
 * Host -> Client:
 *   welcome         { you, color, world, players, hostName }
 *   versionConflict { hostRev, yourRev, hostName, worldName }
 *   ev              { rev, e:[ ['b',x,y,z,id] | ['eco',economy] | ['m+',machine] | ['m-',id] | ['ms',id,patch] | ['st',stats] ] }
 *   players         { l:[[id,x,y,z,yaw,pitch,mining], ...] }   (unzuverlässig)
 *   playerJoin      { player }   playerLeave { id, name }   pcolor { id, color }   plook { id, look }
 *   reward          { items, n }   mineFail { x,y,z }
 *   sold / deposited{ items, value, storage? }
 *   bought          { kind, tier?, key?, level?, type? }
 *   fail            { msg }
 *   fx              { k, ... }    notice { text }    chat { from, color, text }
 *   snapshot        { snapshotId, rev, savedAt, lastHost }
 *   sessionEnd      { reason }
 *   travel          { live, planet, data, pad, seats, arrival, wait, rev, weather, players }   (Crew im All: neuer Planet, ohne Neuladen)
 *   moved           { ids, planet }   arrival { arrival, wait }   (Rakete: wer umgezogen ist, wann sie landet)
 *   error           { msg }
 */
/** 2 seit 0.6.22: keine Landgrenzen mehr; 3 seit 0.7.0: Basis-Gebäude versetzbar; 4 seit 0.8.1: Kisten mit Blickrichtung; 5 seit 0.9.0: Gelände mit Bergen und Canyons (meta.gen 3);
 *  6 seit 0.10.0: neue Blöcke und tiefe Schichten (meta.gen 4), große Biome (meta.gen 5), mehrere Planeten gleichzeitig;
 *  7 seit 0.10.9: klar getrennte Biome (meta.gen 6); 8 seit 0.11.0;
 *  9 seit 0.11.2: gefütterte und zahme Tiere im Spielstand; 10 seit 0.12.0: Orte an der Oberfläche (meta.gen 8), Bewohner;
 *  11: Abenteuermodus (meta.mode);
 *  12 seit 0.13.2: Gelände um den ersten Dungeon im Abenteuer (meta.gen 10, in älteren Welten dort, wo ihm ein anderer Ort in die Quere kam);
 *  14 seit 0.14.0: Erfahrung, Lohn und Schmiedekosten im Abenteuer, die Host und Mitspieler getrennt ausrechnen, dazu neue
 *  Monster, Dungeons und Kapitel bis Level 80 (13 war ein unveröffentlichter Zwischenstand) */
export const PROTOCOL_VERSION = 20; // 20 seit 0.19.0: Fähigkeitenbaum (hLearn, hFeat), neue Dungeons, Bergwerke und Monster; 19 seit 0.18.0: Vorago (neuer Planet, neue Blöcke und Beschichtungen); 18 seit 0.17.0: die Welt in der Tiefe (neues Gelände, neue Blöcke, Fundbuch); 17: Raketenflug ohne Neuladen (travel mit live, moved, arrival); 16 seit 0.16.0: Pilzgrotte, Hexengarten und drei neue Monster; 15 seit 0.15.0: Behausungen der Goblins, Orks und Oger im Gelände, teureres Ausweichen
