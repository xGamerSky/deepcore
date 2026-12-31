/**
 * Verarbeitet alle Nachrichten vom Host – auf Clients UND beim Host selbst (Loopback).
 *
 * Auf Clients spiegelt er den Weltzustand: Event-Pakete werden in Reihenfolge angewendet,
 * die lokale Revision folgt der des Hosts. Clients verändern die Welt nie eigenmächtig.
 */
import { takeStride } from '../world/AbyssShare.js';
import { applyDeep } from '../world/deep/DeepRules.js';
import { openSign } from '../world/Signs.js';
import { COATINGS } from '../progression/Coatings.js';
import { loadBase } from '../world/BaseZone.js';
import { planetByKey } from '../progression/PlanetManager.js';
import { WEATHERS, setWeatherKind } from '../world/WeatherState.js';
import { MACHINES } from '../machines/MachineRegistry.js';
import { resourceName, resourceValue, isPlaceable } from '../world/BlockRegistry.js';
import { setResearch } from '../progression/Research.js';
import { fmt } from '../core/util.js';
import { toolFor } from '../progression/ToolRegistry.js';
import { UPGRADES, GEAR } from '../progression/UpgradeManager.js';
import { takeInHand, parseSlot } from '../player/Hotbar.js';

/** Antworten auf Anfragen, für die etwas aus dem Rucksack unterwegs war (Inventory.claim) */
const ARRIVED = new Set(['sold', 'delivered', 'chestPut', 'slotPut', 'deposited', 'rfueled', 'bought', 'planBuilt', 'placedBlock', 'torchPlaced', 'ladderPlaced', 'dynamiteThrown']);

export class SyncManager {
  constructor(game) {
    this.game = game;
    this.lastRev = game.state.meta.rev;
  }

  get net() {
    return this.game.net;
  }

  /** Der Host hat geantwortet: Was dafür aus dem Rucksack unterwegs war, ist es nicht mehr */
  arrived(msg) {
    const inv = this.game.inventory;
    if (msg.t === 'fail') inv.arrived(); // sagt nicht, worauf: die älteste Sendung
    else if (msg.t === 'placeFail') inv.arrived('placedBlock');
    else if (ARRIVED.has(msg.t) && !msg.storage && (msg.t !== 'bought' || msg.pack)) inv.arrived(msg.t);
  }

  handle(msg) {
    const g = this.game;
    this.arrived(msg);
    if (g.adventure?.handle(msg)) return;
    switch (msg.t) {
      case 'ev':
        if (!this.net.isHost) this.applyEvents(msg);
        break;
      case 'players':
        g.remotePlayers.applyList(msg.l, this.net.localId);
        break;
      case 'succ':
        g.succession = { order: Array.isArray(msg.order) ? msg.order : [], code: msg.code || g.net.code };
        break;
      case 'time':
        if (!this.net.isHost && Number.isFinite(msg.v)) g.state.meta.dayTime = msg.v;
        if (!this.net.isHost && Number.isInteger(msg.d)) g.state.meta.day = msg.d;
        if (!this.net.isHost && WEATHERS[msg.w]) {
          g.state.meta.weather = { k: msg.w, t: 0 };
          setWeatherKind(msg.w);
        }
        break;
      case 'team':
        if (msg.team && typeof msg.team === 'object') g.state.team = msg.team;
        g.teamOnline = Array.isArray(msg.online) ? msg.online : [];
        break;
      case 'pcolor':
        g.remotePlayers.setColor(msg.id, msg.color);
        break;
      case 'plook':
        g.remotePlayers.setLook(msg.id, msg.look);
        break;
      case 'playerJoin': {
        g.remotePlayers.add(msg.player);
        const there = msg.player.planet && msg.player.planet !== g.state.meta.planet ? planetByKey(msg.player.planet) : null;
        g.ui.toast(there ? `${msg.player.name} ist beigetreten (auf ${there.name}).` : `${msg.player.name} ist beigetreten.`, 'info');
        break;
      }
      case 'playerLeave':
        g.remotePlayers.remove(msg.id);
        g.ui.toast(`${msg.name} hat die Welt verlassen.`, 'info');
        break;
      case 'reward': {
        const overflow = g.inventory.add(msg.items);
        if (msg.pickup) {
          g.drops?.onPickedUp(msg);
          g.sound.play('coin', 0.35);
        } else {
          g.achievements?.onReward(msg);
          if (!msg.blast) g.mining.onReward(msg);
          g.playerState.stats.blocksMined += msg.n;
          g.playerState.stats.deepest = Math.max(g.playerState.stats.deepest, msg.depth || 0);
        }
        // Passte doch nicht alles hinein (z. B. gleichzeitige Abbauten) -> als Item ablegen statt verlieren
        if (Object.values(overflow).some((n) => n > 0)) g.net.sendToHost({ t: 'dropItems', items: overflow });
        if (msg.cores) g.ui.toast(`✦ ${msg.cores} Energiekern gefunden!`, 'good');
        g.hud.flashItems(msg.items);
        for (const k of Object.keys(msg.items || {})) if (k.startsWith('relic_')) g.abyssFx.onRelic(k);
        break;
      }
      case 'ladderPlaced':
        g.inventory.remove({ ladder: 1 });
        g.sound.play('ui', 0.5);
        g.achievements?.unlock('ladder');
        // letzte Leiter gesetzt -> wieder das Werkzeug in die Hand (sonst baut Linksklick nichts ab)
        if (!(g.playerState.inventory.ladder > 0) && g.playerState.activeItem === 'ladder') {
          g.playerState.activeItem = null;
          g.ui.toast('Keine Leitern mehr – Werkzeug wieder in der Hand.', 'info');
        }
        break;
      case 'torchPlaced':
        g.inventory.remove({ torch: 1 });
        g.sound.playFx('place', 0.8);
        g.achievements?.onTorch();
        if (!(g.playerState.inventory.torch > 0) && g.playerState.activeItem === 'torch') {
          g.playerState.activeItem = null;
          g.ui.toast('Keine Fackeln mehr – Werkzeug wieder in der Hand.', 'info');
        }
        break;
      case 'bucket':
        g.playerState.bucket = msg.fluid || null;
        g.sound.playFx('bucket', 0.9);
        g.achievements?.onBucket(msg);
        break;
      case 'dynamiteThrown':
        g.inventory.remove({ dynamite: 1 });
        if (!(g.playerState.inventory.dynamite > 0) && g.playerState.activeItem === 'dynamite') g.playerState.activeItem = null;
        break;
      case 'pickupFail':
        g.drops?.onPickupFail(msg);
        break;
      case 'mineFail':
        g.mining.onFail(msg);
        break;
      case 'sold':
        if (!msg.storage) g.inventory.remove(msg.items);
        g.achievements?.onSold(msg.items);
        g.playerState.stats.earned += msg.value;
        g.ui.toast(`Verkauft für +${fmt(msg.value)} ¢`, 'good');
        g.ui.refresh();
        break;
      case 'delivered': {
        g.inventory.remove(msg.items);
        if (msg.bonus) g.inventory.add(msg.bonus);
        g.playerState.stats.earned += msg.reward;
        g.achievements?.onContract(msg.total);
        g.ui.toast(`📋 Auftrag erfüllt: +${fmt(msg.reward)} ¢${msg.bonus ? ' + Bonus' : ''}`, 'good');
        g.sound.play('coin', 0.6);
        g.ui.refresh();
        break;
      }
      case 'animal':
        g.gear.taming.onReply(msg);
        break;
      case 'prod':
        g.state.prod = msg.l;
        break;
      case 'teleported':
        g.player.setPosition({ x: msg.x, y: msg.y + 0.35, z: msg.z });
        g.recallT = -1;
        g.ui.closePanel();
        g.ui.toast(`Angekommen: ${msg.label}`, 'good');
        break;
      case 'placedBlock':
        if (msg.at) setTimeout(() => openSign(g, msg.at), 60);
        g.inventory.remove({ [msg.key]: 1 });
        g.gear?.onPlaced(msg.key);
        break;
      case 'caught': {
        const over = g.inventory.add(msg.items);
        if (Object.values(over).some((n) => n > 0)) g.net.sendToHost({ t: 'dropItems', items: over });
        const [k] = Object.keys(msg.items);
        g.playerState.stats.fish = (g.playerState.stats.fish || 0) + 1;
        g.sound.play('coin', 0.5);
        g.ui.toast(`Gefangen: ${resourceName(k)} (${fmt(resourceValue(k))} ¢)`, 'good');
        g.hud.flashItems(msg.items);
        break;
      }
      case 'planBuilt':
        g.gear.planner.onBuilt(msg);
        break;
      case 'ping':
        g.pings.add(msg);
        break;
      case 'ancient':
        g.abyssFx?.life?.ancients.hear(msg);
        break;
      case 'stride':
        if (g.abyssFx?.life) takeStride(g.abyssFx.life, msg);
        break;
      case 'fishBite':
        g.gear.fishing.onBite();
        break;
      case 'rfueled':
        g.inventory.remove({ rocket_fuel: msg.n });
        g.ui.refresh();
        break;
      case 'placeFail':
        if (msg.why) g.ui.toast(msg.why, 'warn');
        break;
      case 'chestPut':
        g.inventory.remove(msg.items);
        g.ui.refresh();
        break;
      case 'chestShipped':
        if (msg.balloon) g.inventory.remove({ balloon: 1 });
        g.ui.toast(`${msg.balloon ? 'Per Ballon' : 'Per Rohrpost'} ins Lager: ${fmt(msg.n)} Items`, 'good');
        g.ui.refresh();
        break;
      case 'slotPut':
        g.inventory.remove(msg.items);
        g.ui.refresh();
        break;
      case 'slotTook': {
        const over = g.inventory.add(msg.items);
        if (Object.values(over).some((n) => n > 0)) g.net.sendToHost({ t: 'dropItems', items: over });
        g.ui.refresh();
        break;
      }
      case 'chestTook': {
        const over = g.inventory.add(msg.items);
        if (Object.values(over).some((n) => n > 0)) g.net.sendToHost({ t: 'dropItems', items: over });
        g.ui.refresh();
        break;
      }
      case 'deposited':
        g.inventory.remove(msg.items);
        g.ui.toast(msg.balloon ? `Der Ballon trägt deine Funde ins Lager. Noch ${g.playerState.inventory.balloon || 0} übrig.` : `${msg.remote ? 'Per Rohrpost' : 'Ins Lager'} eingelagert.`, 'good');
        g.ui.refresh();
        break;
      case 'withdrew': {
        const over = g.inventory.add(msg.items);
        if (Object.values(over).some((n) => n > 0)) g.net.sendToHost({ t: 'dropItems', items: over });
        g.sound.play('ui');
        g.ui.refresh();
        break;
      }
      case 'bought':
        this.onBought(msg);
        break;
      case 'fail':
        g.ui.toast(msg.msg, 'warn');
        break;
      case 'mineral':
        g.deepFx.onMineral(msg.f);
        break;
      case 'deepDone':
        g.achievements?.unlock('deep_' + msg.id);
        break;
      case 'notice':
        g.ui.toast(msg.text, 'info');
        break;
      case 'stationPacked':
        g.build.start('base:' + msg.k);
        break;
      case 'chat':
        g.chat?.add(msg.from, msg.color, msg.text);
        break;
      case 'fx':
        if (msg.k === 'meteor' || msg.k === 'impact' || msg.k === 'quake' || msg.k === 'vein') g.eventsFx.onFx(msg);
        else if (msg.k === 'teleport') {
          g.effects.burst(msg.x, msg.y + 1, msg.z, '#b18cff', 26, 1.4);
          g.sound.playFx('slotout', 0.7);
        } else if (msg.k === 'gate' || msg.k === 'chime' || msg.k === 'heart') g.deepFx.onFx(msg);
        else if (msg.k === 'balloon') g.abyssFx.onBalloon(msg);
        else if (msg.k === 'dyn') g.worldFx.onDynamite(msg);
        else if (msg.k === 'boom') g.worldFx.onBoom(msg);
        else if (msg.k === 'rlaunch' || msg.k === 'rabort') {
          const m = g.state.machines.get(msg.id);
          if (m) {
            m.launchLocal = msg.k === 'rlaunch' ? Date.now() + (msg.at - msg.now) : 0;
            m.launchFor = msg.at || 0;
            if (msg.k === 'rlaunch') m.launchAt = msg.at;
            else m.launchAt = 0;
          }
        }
        else if (msg.k === 'bucket') {
          g.effects.burst(msg.x + 0.5, msg.y + 0.6, msg.z + 0.5, msg.fluid === 'lava' ? '#ff8a1a' : '#7fb3ff', 10, 0.8);
          if (msg.fluid === 'lava') g.sound.playFx('sizzle', 0.4);
        } else g.effects.handle(msg);
        break;
      case 'snapshot':
        if (!this.net.isHost) g.snapshots.onHostSnapshot(msg);
        break;
      case 'travel':
        if (msg.live) g.onFlight(msg);
        else g.onTravel(msg.planet, msg);
        break;
      case 'moved':
        for (const id of msg.ids || []) g.remotePlayers.move(id, msg.planet);
        break;
      case 'arrival':
        if (!this.net.isHost && msg.arrival) g.state.meta.arrival = { ...msg.arrival, due: Date.now() + (msg.wait || 0) };
        break;
      case 'pdata':
        // Stand eines anderen Planeten (dort spielen gerade andere) – für die eigene Weltkopie
        if (!this.net.isHost && msg.planet && msg.planet !== g.state.meta.planet && msg.data) g.state.planetData[msg.planet] = msg.data;
        break;
      case 'kicked':
        g.net._clientLost('Der Host hat dich aus der Welt entfernt.');
        break;
      case 'sessionEnd':
        if (msg.handover) g.onHandover(msg.handover, msg.reason);
        else g.onSessionEnded(msg.reason || 'Der Host hat die Sitzung beendet.');
        break;
      case 'error':
        g.ui.toast(msg.msg, 'warn');
        break;
    }
  }

  applyEvents(msg) {
    const g = this.game;
    const st = g.state;
    if (msg.rev <= st.meta.rev) return; // bereits angewendet
    for (const e of msg.e) {
      switch (e[0]) {
        case 'b':
          st.world.setBlock(e[1], e[2], e[3], e[4]);
          break;
        case 'pl':
          st.placed.add(e[1]);
          break;
        case 'pl-':
          st.placed.delete(e[1]);
          break;
        case 'pn':
          st.planets = { ...e[1], current: st.planets.current };
          break;
        case 'ch':
          st.chests.set(e[1], { items: e[2] || {}, by: e[3] || '' });
          break;
        case 'wp':
          st.waypoints = Array.isArray(e[1]) ? e[1] : [];
          if (g.navTarget && !st.waypoints.some((w) => w.id === g.navTarget)) g.navTarget = null;
          if (g.ui.isPanel('map')) g.ui.refresh();
          break;
        case 'pause':
          st.paused = !!e[1];
          break;
        case 'base':
          st.base = loadBase(e[1]);
          g.applyBase();
          break;
        case 'rs':
          st.research = e[1] || {};
          setResearch(st.research);
          break;
        case 'so':
          st.sorters.set(e[1], e[2]);
          break;
        case 'sg':
          st.signs.set(e[1], e[2]);
          break;
        case 'dp':
          // beim Host ist der Stand schon derselbe
          if (!this.net.isHost) applyDeep(st.meta, e[1], e[2]);
          g.ui.refresh();
          break;
        case 'sc':
          st.showcases.set(e[1], e[2]);
          g.ui.refresh();
          break;
        case 'sc-':
          st.showcases.delete(e[1]);
          g.ui.refresh();
          break;
        case 'rb':
          (st.meta.residents ||= {})[e[1]] = e[2];
          g.ui.refresh();
          break;
        case 'pw':
          (st.meta.power ||= {})[e[1]] = true;
          g.siteFx.onPower(e[1]);
          g.ui.refresh();
          break;
        case 'ml':
          g.siteFx.onSong(e[1], e[2], e[3]);
          break;
        case 'tr':
          st.meta.trader = e[1];
          g.ui.refresh();
          break;
        case 'rt':
          st.meta.rights = e[1];
          g.ui.refresh();
          break;
        case 'sg-':
          st.signs.delete(e[1]);
          break;
        case 'an':
          st.tame.set(e[1].id, e[1]);
          break;
        case 'an-':
          st.tame.delete(e[1]);
          break;
        case 'so-':
          st.sorters.delete(e[1]);
          break;
        case 'ch-':
          st.chests.delete(e[1]);
          st.placed?.delete(e[1]);
          break;
        case 'fb':
          g.falling?.start(e[1], e[2], e[3], e[4], e[5]);
          break;
        case 'fl':
          g.falling?.land(e[1], e[2]);
          break;
        case 'eco':
          st.economy = e[1];
          break;
        case 'st':
          st.stats = e[1];
          break;
        case 'm+':
          st.machines.set(e[1].id, e[1]);
          break;
        case 'm-':
          st.machines.delete(e[1]);
          break;
        case 'ms': {
          const m = st.machines.get(e[1]);
          if (m) Object.assign(m, e[2]);
          if (m?.bat === null) delete m.bat; // kein Akku – 0 wäre ein leerer
          break;
        }
        case 'd+':
          st.drops.set(e[1].id, e[1]);
          break;
        case 'l+':
          st.ladders.set(`${e[1].x},${e[1].y},${e[1].z}`, e[1]);
          break;
        case 'l-':
          st.ladders.delete(e[1]);
          break;
        case 'tc+':
          st.torches.set(`${e[1].x},${e[1].y},${e[1].z}`, e[1]);
          break;
        case 'tc-':
          st.torches.delete(e[1]);
          break;
        case 'd-':
          st.drops.delete(e[1]);
          break;
        case 'dm': {
          // Item auf einem Förderband (Position + Geschwindigkeit zum Weiterrechnen)
          const d = st.drops.get(e[1]);
          if (d) {
            d.x = e[2];
            d.y = e[3];
            d.z = e[4];
            d.vx = e[5];
            d.vz = e[6];
            d.mv = e[5] || e[6] ? 1 : 0;
          }
          break;
        }
        case 'd~': {
          const d = st.drops.get(e[1]);
          if (d) {
            d.n = e[2];
            d.y = e[3];
          }
          break;
        }
      }
    }
    st.meta.rev = msg.rev;
    g.snapshots.markDirty();
  }

  onBought(msg) {
    const g = this.game;
    g.achievements?.onBought(msg);
    const ps = g.playerState;
    if (msg.pack) g.inventory.remove(msg.pack); // aus dem Rucksack beigesteuerte Materialien
    if (msg.kind === 'tool') {
      ps.tools[msg.toolKind] = msg.level;
      g.build.stop();
      const i = takeInHand(ps, { t: 'tool', k: msg.toolKind });
      g.ui.toast(`Neues Werkzeug: ${toolFor(msg.toolKind, msg.level).name}! ${i >= 0 ? `(Taste ${i + 1})` : '(Schnellleiste voll – im Inventar [I] hineinziehen)'}`, 'good');
    } else if (msg.kind === 'gear') {
      const def = GEAR[msg.key];
      if (def.amount) {
        const item = def.item || 'ladder';
        const overflow = g.inventory.add({ [item]: def.amount });
        if (Object.values(overflow).some((n) => n > 0)) g.net.sendToHost({ t: 'dropItems', items: overflow });
        g.build.stop();
        // gleich in die Hand: vorhandener oder freier Slot der Schnellleiste
        const e = parseSlot(`${isPlaceable(item) ? 'block' : 'item'}:${item}`); // Akkus u. Ä. gehören nicht in die Hand
        const i = e ? takeInHand(ps, e) : 0;
        g.ui.toast(`${def.name} gekauft – ${def.hint}${i < 0 ? ' (Schnellleiste voll – im Inventar [I] hineinziehen)' : ''}`, 'good');
      } else {
        ps.gear = { ...(ps.gear || {}), [msg.key]: 1 };
        g.ui.toast(`${def.name} gekauft – ${def.hint}`, 'good');
      }
    } else if (msg.kind === 'upgrade') {
      ps.upgrades[msg.key] = msg.level;
      g.ui.toast(`${UPGRADES[msg.key].name} → Stufe ${msg.level}`, 'good');
    } else if (msg.kind === 'coat') {
      const c = COATINGS[msg.level - 1];
      g.ui.toast(`Beschichtung „${c.name}“ aufgetragen – ihr schafft jetzt Härte ${c.hard}.`, 'good', 5000);
    } else if (msg.kind === 'machine') {
      g.ui.toast(`${MACHINES[msg.type].name}-Bausatz im Lager. Mit [B] platzieren.`, 'good');
    }
    g.sendLoadout();
    g.snapshots.savePlayer();
    g.ui.refresh();
  }
}
