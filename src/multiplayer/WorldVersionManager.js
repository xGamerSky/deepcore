/**
 * Versionsprüfung vor dem Hosten bzw. Beitreten.
 *
 * Quellen für "neuere Stände":
 *  1. Lobby-Server-Register (neueste gemeldete rev pro World-ID, inkl. Host-Name)
 *  2. Lokale Backups / Wiederherstellungspunkte mit höherer rev
 * Automatisches Zusammenführen gibt es (noch) nicht – es wird gewarnt und der Spieler entscheidet.
 */
import { fmtTime } from '../core/util.js';

export async function checkBeforeHosting({ meta, saveManager, net }) {
  const warnings = [];
  let registry = null;
  let registryError = null;
  try {
    registry = await net.checkWorld(meta.worldId);
  } catch (e) {
    registryError = e.message;
  }
  if (registry && registry.rev > meta.rev) {
    warnings.push(
      `Laut Lobby-Server existiert ein NEUERER Stand dieser Welt: rev ${registry.rev} (zuletzt gehostet von ${registry.by || 'unbekannt'} am ${fmtTime(registry.at)}). ` +
        `Dein Stand ist rev ${meta.rev}. Wenn du jetzt hostest, fehlen die neueren Änderungen. Besser: Der Spieler mit dem neuesten Stand hostet.`,
    );
  }
  const backups = await saveManager.listBackups(meta.worldId);
  const newerBackup = backups.find((b) => b.rev > meta.rev);
  if (newerBackup) warnings.push(`Es gibt ein lokales Backup mit neuerem Stand (rev ${newerBackup.rev}, ${fmtTime(newerBackup.at)}). Du kannst es im Hauptmenü wiederherstellen.`);
  const rec = await saveManager.getRecovery(meta.worldId);
  if (rec && rec.world.meta.rev > meta.rev) warnings.push(`Es gibt einen Wiederherstellungspunkt mit neuerem Stand (rev ${rec.world.meta.rev}).`);
  return { warnings, registry, registryError };
}
