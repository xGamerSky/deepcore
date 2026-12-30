/**
 * Rechte der Mitspieler (seit 0.11): Der Host legt fest, wer was darf. Gespeichert werden nur Verbote
 * in meta.rights = { profileId: { buy: 0, … } } – ohne Eintrag ist alles erlaubt.
 */
export const RIGHTS = {
  mine: { name: 'Abbauen', desc: 'Blöcke abbauen, Dynamit werfen' },
  build: { name: 'Bauen', desc: 'Blöcke, Maschinen und Baupläne setzen oder abbauen' },
  buy: { name: 'Kaufen', desc: 'Shop, Forschung, Ausbau und Händler (gemeinsame Kasse)' },
  sell: { name: 'Verkaufen', desc: 'Verkaufen und Aufträge abgeben' },
  take: { name: 'Lager', desc: 'Aus Lager, Kisten und Maschinen nehmen' },
  launch: { name: 'Rakete', desc: 'Rakete steuern und den Planeten wechseln' },
};
const OF = {
  mine: 'mine', dynamite: 'mine',
  placeBlock: 'build', planBuild: 'build', placeMachine: 'build', removeMachine: 'build', placeLadder: 'build', removeLadder: 'build', placeTorch: 'build', removeTorch: 'build', bucket: 'build', rstage: 'build',
  buy: 'buy', research: 'buy', coat: 'buy', upgradeMachine: 'buy', retireUpgrade: 'buy', mhead: 'buy', trade: 'buy',
  sell: 'sell', sellStorage: 'sell', deliver: 'sell',
  withdraw: 'take', chestTake: 'take', chestShip: 'take',
  rfuel: 'launch', rdest: 'launch', rlaunch: 'launch', travel: 'launch',
};
/** Maschinen: Entnehmen und Einfüllen aus dem Lager, Rohrpost und Wegwerfen, Speicherausbau */
const slotRight = (m) => (m.op === 'take' || m.src === 'storage' ? 'take' : null);
const storeRight = (m) => ({ upgrade: 'buy', ship: 'take', purge: 'take' })[m.op] || null;
/** Welches Recht braucht diese Nachricht? */
/** In der Tiefe: Mineralien verkaufen, mit dem Tiefenvolk tauschen (aus dem Lager), Vitrinen füllen */
const DEEP_OPS = { sell: 'sell', trade: 'take', show: 'take' };
export const rightFor = (msg) => (msg.t === 'deep' ? DEEP_OPS[msg.op] || null : msg.t === 'mslot' ? slotRight(msg) : msg.t === 'mstore' ? storeRight(msg) : Object.hasOwn(OF, msg.t) ? OF[msg.t] : null);
export const allowed = (meta, profileId, right) => !right || meta.rights?.[profileId]?.[right] !== 0;
