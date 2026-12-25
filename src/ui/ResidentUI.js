/** Gespräch mit einem Bewohner: Hinweis auf den nächsten großen Ort und Tauschangebote */
import { resourceName } from '../world/BlockRegistry.js';
import { escapeHtml } from '../core/util.js';
import { tr } from '../core/i18n.js';
import { resIcon } from './InventoryUI.js';
import { iconUrl } from './Icons.js';
import { offersOf, residentKey, residentName, residentState, PER_ROUND } from '../multiplayer/Residents.js';

const nameOf = (k) => (k === 'energyCores' ? 'Energiekern' : resourceName(k));
const iconOf = (k) => `<img src="${(k === 'energyCores' ? iconUrl('energyCores') : resIcon(k)) || ''}" alt="">`;
const DIRS = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
const HELLO = {
  settler: 'Besuch! Hier draußen kommt selten jemand vorbei. Setz dich ans Feuer.',
  robot: 'Einheit läuft. Letzter Auftrag: Schmiede bewachen. Besucher seit 214 Jahren: 1.',
  researcher: 'Tür zu, es zieht! Wir bohren hier nach altem Eis. Kaffee ist leider aus.',
  xeno: 'Du leuchtest ja gar nicht! Bist du krank? Setz dich an den Kristall, der wärmt.',
  miller: 'Riechst du das? Frisch gemahlen! Bei gutem Wind läuft sie die ganze Nacht.',
  angler: 'Das Schiff? Lag schon hier, als mein Großvater geangelt hat. Setz dich, sie beißen heute.',
  merchant: 'Was die Leute damals alles liegen gelassen haben! Schau dich um, alles echte Fundstücke.',
  fisher: 'Pst, nicht so laut. Unter dem Eis sind heute richtig viele unterwegs.',
};

/** Woran man den großen Ort von Weitem erkennt */
const SIGN = {
  terra: (s) => (s.kind === 'castle' ? 'stehen die Türme einer alten Burg.' : 'ragt eine Säule mitten aus einem See.'),
  ignis: 'steigt Rauch über einem alten Tempel auf.',
  glacius: 'blinkt das rote Licht einer verlassenen Station.',
  nexaris: 'ragt eine Lichtsäule in den Himmel.',
};

/** Nächster großer Ort, den der Spieler noch nicht kennt */
function nextBig(game, site) {
  const seen = game.playerState.places || [],
    planet = game.state.meta.planet;
  return game.state.world.gen.sites.around('large', site.x, site.z, 6500).find(({ site: s }) => !seen.includes(`${planet}:${s.kind}:${s.x},${s.z}`));
}

const dirTo = (big, site) => DIRS[Math.round((((Math.atan2(big.site.x - site.x, -(big.site.z - site.z)) / (Math.PI * 2)) * 8 + 8) % 8)) % 8];
const kmTo = (big) => (big.d / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 });
function markPlace(game, s) {
  if (!(game.state.waypoints || []).some((w) => Math.hypot(w.x - s.x, w.z - s.z) < 3)) game.net.sendToHost({ t: 'waypoint', op: 'add', n: s.name, x: s.x, y: s.y + 1, z: s.z });
}

/** Blick durch das Fernrohr einer Sternwarte: zeigt den nächsten unbekannten großen Ort */
export function lookAround(game, site) {
  const big = nextBig(game, site);
  if (!big) return game.ui.toast('Alle großen Orte in der Gegend kennst du schon.', 'info');
  markPlace(game, big.site);
  game.ui.toast(`Durchs Fernrohr entdeckt: ${tr(big.site.name)}, etwa ${kmTo(big)} km im ${dirTo(big, site)}. Wegpunkt gesetzt.`, 'good', 7000);
}

export function openResident(game, site) {
  const planet = game.state.meta.planet,
    key = residentKey(planet, site),
    big = nextBig(game, site);
  game.ui.openPanel({
    key: 'resident',
    title: residentName(site),
    live: true,
    render: () => {
      const s = residentState(game.state.meta, key),
        eco = game.state.economy;
      const row = (o, i) => {
        const left = PER_ROUND - s.used[i],
          have = eco.storage[o.give] || 0,
          ok = left > 0 && have >= o.n;
        return `<div class="trade-row">${iconOf(o.give)}<div class="grow"><b>${o.n}× ${escapeHtml(nameOf(o.give))}</b><div class="muted">Im Lager: ${have}</div></div><span class="muted">→</span>${iconOf(o.get)}<div class="grow"><b>${o.m}× ${escapeHtml(nameOf(o.get))}</b><div class="muted">${left > 0 ? `Noch ${left}×` : 'Aufgebraucht'}</div></div><button class="primary" ${ok ? '' : 'disabled'} data-act="swap" data-arg="${i}:${s.r}">Tauschen</button></div>`;
      };
      const wait = s.t ? Math.max(1, Math.ceil((s.t - Date.now()) / 60000)) : 0;
      const hint = big
        ? `<div class="row"><div class="grow">Halte dich nach ${dirTo(big, site)}: Nach etwa ${kmTo(big)} km ${typeof SIGN[planet] === 'function' ? SIGN[planet](big.site) : SIGN[planet]}</div><button data-act="mark">📍 Wegpunkt</button></div>`
        : '<div>Alle großen Orte in der Gegend kennst du schon.</div>';
      return `<p class="muted">${HELLO[site.resident.type]}</p>
        <div class="section-title">Hinweis</div>${hint}
        <div class="section-title" style="margin-top:14px">Tauschhandel</div>
        ${offersOf(planet, site, s.r).map(row).join('')}
        <p class="muted" style="font-size:13px">Getauscht wird aus dem gemeinsamen Lager.${wait ? ` Neue Angebote in ${wait} Minuten.` : ''}</p>`;
    },
    actions: {
      swap: (a) => {
        const [i, r] = a.split(':').map(Number);
        game.net.sendToHost({ t: 'resident', x: site.x, z: site.z, i, r });
        game.sound.play('coin', 0.5);
      },
      mark: () => {
        markPlace(game, big.site);
        game.ui.toast('Wegpunkt gesetzt – der Kompass zeigt den Weg.', 'good');
      },
    },
  });
}
