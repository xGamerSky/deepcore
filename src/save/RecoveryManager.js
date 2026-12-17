/**
 * Absturz-Wiederherstellung.
 * Während des Spiels wird alle 30 s (und beim Schließen/Verstecken des Tabs) ein
 * Wiederherstellungspunkt geschrieben (SnapshotManager.saveRecovery). Ist dieser
 * beim nächsten Start neuer als der gespeicherte Weltstand, bietet das Hauptmenü
 * die Wiederherstellung an.
 */
export class RecoveryManager {
  constructor(saveManager) {
    this.save = saveManager;
  }

  async restore(worldId, profileId) {
    const rec = await this.save.getRecovery(worldId);
    if (!rec) return null;
    await this.save.saveWorld(rec.world, { backup: true, reason: 'vor Wiederherstellung' });
    if (rec.player) await this.save.savePlayer({ ...rec.player, profileId, worldId });
    await this.save.clearRecovery(worldId);
    return rec.world.meta;
  }
}
