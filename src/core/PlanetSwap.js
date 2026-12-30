/**
 * Planet im laufenden Spiel wechseln (Ankunft mit der Rakete, siehe RocketClient): Der Weltstand ist schon umgeschaltet, hier
 * bekommen alle Teile, die am Gelände hängen, den neuen Planeten. Kabine, Figuren, Musik, Eingabe und Verbindung laufen weiter.
 * Das Gelände selbst entsteht danach in den Workern (ChunkRenderer.setWorld), die Maschinen über mehrere Bilder verteilt.
 */
import { Color3 } from './babylon.js';
import { planetByKey } from '../progression/PlanetManager.js';
import { setBaseLayout, setGuard } from '../world/BaseZone.js';
import { setWeatherKind } from '../world/WeatherState.js';
import { Environment } from '../world/Environment.js';
import { ItemDrops } from '../world/ItemDrops.js';
import { FallingBlocks } from '../world/FallingBlocks.js';
import { Animals } from '../world/Animals.js';
import { Fish } from '../world/Fish.js';
import { Weather } from '../world/Weather.js';
import { Ambience } from '../world/Ambience.js';
import { SiteFx } from '../world/SiteFx.js';
import { DeepFx } from '../world/deep/DeepFx.js';
import { AbyssFx } from '../world/AbyssFx.js';
import { EventsFx } from '../world/EventsFx.js';
import { WorldFx } from '../world/WorldFx.js';
import { ReturnPortal } from '../world/ReturnPortal.js';
import { Pings } from '../ui/Pings.js';

/** Fenster, die zu einer Maschine oder zum Gelände des alten Planeten gehören */
const LOCAL_PANELS = new Set(['map', 'machine', 'chest', 'sorter', 'shop', 'sell', 'storage', 'trader', 'resident', 'station', 'folk', 'showcase', 'finds']);
/** Teile, die ihren Planeten beim Anlegen kennenlernen: einfach neu anlegen */
const PARTS = { drops: ItemDrops, falling: FallingBlocks, animals: Animals, fish: Fish, weather: Weather, ambience: Ambience, siteFx: SiteFx, deepFx: DeepFx, abyssFx: AbyssFx, eventsFx: EventsFx, worldFx: WorldFx, portal: ReturnPortal, pings: Pings };

/** Himmel, Gebäude und Farben des Planeten, auf dem state gerade steht (auch beim Spielstart) */
export function setPlanetLook(g) {
  const { state, sceneManager: sm } = g;
  setBaseLayout(state.base);
  setGuard(state.world);
  g.env = new Environment(g.scene, state.meta.seed, state.meta.planet, state.base);
  // Biome wie im Gelände (neue Welten haben mehr Biome als die alte Karte)
  if (state.world?.gen?.biomes) g.env.biomes = state.world.gen.biomes;
  g.planet = planetByKey(state.meta.planet);
  sm.planetTint = new Color3(...g.planet.sky);
  sm.cloudMat = g.env.cloudMesh?.material || null;
  sm.cloudLayer = g.env.cloudLayer || null;
  setWeatherKind(state.meta.weather?.k);
}

export function swapPlanet(g) {
  if (LOCAL_PANELS.has(g.ui.current?.key)) g.ui.closePanel();
  g.build.stop();
  g.env.dispose();
  setPlanetLook(g);
  g.chunks.setWorld(g.state.world);
  g.player.world = g.state.world;
  g.machines.reset();
  const { density } = g.weather;
  for (const [part, Part] of Object.entries(PARTS)) {
    g[part]?.dispose();
    g[part] = new Part(g);
  }
  g.weather.density = density;
  g.mining.target = null;
  g.interaction = null;
  g.heat = 0;
  g.recallT = -1;
  g._musicInfo = null;
  g.remotePlayers.sort(g.state.meta.planet);
}
