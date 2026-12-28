/** Speicherstände: Ein zurückgeholtes Backup und ein Import gelten wirklich, und der eigene Fortschritt geht dabei nicht verloren */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, copy } from './host-suite.mjs';
import { createPlayerState } from '../src/player/PlayerState.js';
import { SaveManager } from '../src/save/SaveManager.js';

/** Ersatz für IndexedDB: gleiche Methoden wie LocalSaveManager */
class MemoryDb {
  s = { worlds: new Map(), players: new Map(), backups: new Map(), recovery: new Map(), kv: new Map() };
  n = 1;
  async put(store, v) {
    v = structuredClone(v);
    if (store === 'backups') v.id ??= this.n++;
    this.s[store].set({ worlds: v.meta?.worldId, players: v.key, backups: v.id, recovery: v.worldId, kv: v.key }[store], v);
  }
  async get(store, k) {
    return structuredClone(this.s[store].get(k));
  }
  getRaw = this.get;
  async delete(store, k) {
    this.s[store].delete(k);
  }
  async getAll(store) {
    return structuredClone([...this.s[store].values()]);
  }
  async getAllByIndex(store, index, v) {
    return (await this.getAll(store)).filter((x) => x[index] === v);
  }
  async getKeysByIndex(store, index, v) {
    return [...this.s[store]].filter(([, x]) => x[index] === v).map(([k]) => k);
  }
}
const ME = { profileId: 'ich', name: 'Ich' };

/** Welt mit gutem Backup (500.000 ¢), danach ging etwas schief (12 ¢), Fenster über X geschlossen */
async function setup() {
  const save = new SaveManager();
  save.db = new MemoryDb();
  const st = fresh(),
    world = st.meta.worldId,
    at = (rev, credits) => {
      st.meta.rev = rev;
      st.economy.credits = credits;
      return copy(st.serialize());
    };
  await save.saveWorld(at(100, 500000));
  await save.saveWorld(at(200, 12), { backup: true, reason: 'Manuell' });
  await save.saveRecovery(at(231, 13), { ...createPlayerState(world, ME), inventory: { gold: 5 } });
  save.db.s.recovery.get(world).at -= 5000; // vor ein paar Sekunden
  /** welcher Stand kommt mit „Spielen“? (main.js, hostWorld) */
  const play = async () => {
    const w = await save.getWorld(world),
      rec = await save.getRecovery(world);
    return (rec?.world?.meta.rev > w.meta.rev ? rec.world : w).economy.credits;
  };
  return { save, world, at, play };
}

test('Backup zurückgeholt: Genau dieser Stand wird gespielt, der letzte bleibt als Backup', async () => {
  const { save, world, play } = await setup();
  assert.equal(await play(), 13);
  const good = (await save.listBackups(world)).find((b) => b.rev === 100);
  await save.restoreBackup(good.id);
  assert.equal(await play(), 500000);
  assert.ok((await save.listBackups(world)).some((b) => b.data.economy.credits === 13), 'auch der Wiederherstellungspunkt ist gesichert');
  assert.deepEqual((await save.getPlayer(world, 'ich')).inventory, { gold: 5 }, 'der Rucksack daraus auch');
});

test('Ältere Datei importiert: Sie gilt, obwohl der eigene Stand neuer war', async () => {
  const { save, at, play } = await setup();
  await save.applyImport({ world: at(120, 777), player: null }, 'ich');
  assert.equal(await play(), 777);
});

test('Datei eines Freundes: Das Spiel erkennt, dass es den eigenen Fortschritt überschreiben würde', async () => {
  const { save, world, at } = await setup(),
    his = { ...createPlayerState(world, { profileId: 'freund', name: 'Freund' }), inventory: { dirt: 3 } },
    file = { world: at(900, 1), player: his };
  assert.equal(await save.foreignPlayer(file, 'ich'), false, 'noch kein eigener Stand in dieser Welt');
  await save.savePlayer({ ...createPlayerState(world, ME), inventory: { gold: 40 } });
  assert.equal(await save.foreignPlayer(file, 'ich'), true);
  assert.equal(await save.foreignPlayer({ ...file, player: null }, 'ich'), false);
  assert.equal(await save.foreignPlayer({ ...file, player: { ...his, profileId: 'ich' } }, 'ich'), false, 'die eigene Datei fragt nicht nach');
  // „Meinen Spielstand behalten“ (main.js): die Welt kommt ohne den Spieler
  await save.applyImport({ ...file, player: null }, 'ich');
  assert.deepEqual((await save.getPlayer(world, 'ich')).inventory, { gold: 40 });
});
