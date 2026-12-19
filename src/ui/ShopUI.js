/**
 * Shop: Werkzeuge, Upgrades und Maschinen-Bausätze.
 * Gekauft wird mit gemeinsamen Credits (+ Materialien aus dem gemeinsamen Lager).
 * Werkzeuge und Upgrades gehören danach dem kaufenden Spieler.
 */
import { TOOL_KINDS, KIND_ORDER, toolsOfKind } from '../progression/ToolRegistry.js';
import { UPGRADES, upgradeCost, GEAR } from '../progression/UpgradeManager.js';
import { MACHINES } from '../machines/MachineRegistry.js';
import { RESEARCH, researchBlocker } from '../progression/Research.js';
import { canAfford, costLabel, missingFor } from '../resources/Economy.js';
import { fmt, fmtDec, escapeHtml } from '../core/util.js';
import { itemIcon, toolIcon } from '../world/BlockArt.js';

/** Was eine Härtestufe umfasst (für die Beschreibung) */
const HARDNESS_LABEL = {
  2: 'Gestein, Kalkstein, Kohle, Kupfer, Quarz',
  3: '+ Tiefengestein, Eisen, Zinn',
  4: '+ Granit, Silber, Gold',
  5: 'alles bis Basalt & Platin',
  6: '+ Titan, Abyssit, Uran, Seltene Erden',
  7: '+ Xenogestein, Xenit',
  8: '+ Kernkristall (alles)',
};

/**
 * Materialien aus dem Rucksack, die die Lücke im gemeinsamen Lager schließen.
 * {} = Lager reicht, null = auch mit Rucksack nicht genug.
 */
function packFor(game, cost) {
  const inv = game.playerState.inventory || {};
  const pack = {};
  for (const m of missingFor(game.state.economy, cost)) {
    if (m.key === 'credits' || m.key === 'energyCores') return null;
    const need = m.need - m.have;
    if ((inv[m.key] || 0) < need) return null;
    pack[m.key] = need;
  }
  return pack;
}
const packHint = (pack) => (pack && Object.keys(pack).length ? `<div class="muted" style="font-size:12px">🎒 ${escapeHtml(costLabel(pack))} kommt aus deinem Rucksack</div>` : '');

export function openShop(game, tab = 'tools') {
  const send = (msg) => {
    game.net.sendToHost(msg);
    game.sound.play('ui');
  };
  game.ui.openPanel({
    key: 'shop',
    title: '🛒 Shop',
    live: true,
    tab,
    tabs: [
      { key: 'tools', label: 'Werkzeuge' },
      { key: 'gear', label: 'Ausrüstung' },
      { key: 'upgrades', label: 'Upgrades' },
      { key: 'machines', label: 'Maschinen' },
      { key: 'research', label: 'Forschung' },
    ],
    headerExtra: () => `<div class="credits" style="font-weight:800">${fmt(game.state.economy.credits)} ¢</div>`,
    render: (t) => {
      const eco = game.state.economy;
      const ps = game.playerState;
      if (t === 'tools') {
        const hard = (h) => HARDNESS_LABEL[h] || `Härte ${h}`;
        return `<p class="muted" style="margin-top:0">Wie in Minecraft: <b>Schaufel</b> für weiche Böden, <b>Spitzhacke</b> für Gestein & Erze, <b>Axt</b> für Bäume. Maschinenwerkzeuge braucht ihr erst in den fremdartigen Tiefen ab 600 m. Gekaufte Werkzeuge landen in der Schnellleiste (Tasten <span class="key">1</span>–<span class="key">9</span> oder Mausrad).</p>
        ${KIND_ORDER.map((kind) => {
          const have = ps.tools[kind] || 0;
          return `<div class="section-title" style="margin-top:14px">${escapeHtml(TOOL_KINDS[kind].name)}</div>
          <div class="muted" style="font-size:13px;margin-bottom:8px">${escapeHtml(TOOL_KINDS[kind].desc)}</div>
          <div class="cards">${toolsOfKind(kind)
            .map((tool) => {
              const owned = tool.level <= have;
              const next = tool.level === have + 1;
              const pack = packFor(game, tool.cost);
              const afford = !!pack;
              return `<div class="card ${owned ? 'owned' : next ? '' : 'locked'}">
                <h3><img class="tool-ico" src="${toolIcon(kind, tool.color, tool.key)}" alt="">${escapeHtml(tool.name)}</h3>
                <div class="stats">Kraft ${fmtDec(tool.power)} · Reichweite ${fmtDec(tool.reach)} m${tool.area ? ` · Fläche ${tool.area * 2 + 1}×${tool.area * 2 + 1}` : ''}${tool.energy ? ` · ${tool.energy} kW` : ''}</div>
                <div class="desc">${kind === 'shovel' ? 'Weiche Böden' : kind === 'axe' ? 'Holz & Kakteen' : 'Baut ab: ' + escapeHtml(hard(tool.hardness))}</div>
                ${owned ? '<div class="good">✓ Im Besitz</div>' : `<div class="cost ${afford ? '' : 'bad'}">${costLabel(tool.cost)}</div>${next ? packHint(pack) : ''}
                <button class="${next && afford ? 'primary' : ''}" ${next && afford ? '' : 'disabled'} data-act="tool" data-arg="${kind}:${tool.level}">${!next ? 'Vorherige Stufe nötig' : afford ? 'Kaufen' : 'Noch nicht genug'}</button>`}
              </div>`;
            })
            .join('')}</div>`;
        }).join('')}`;
      }
      if (t === 'gear') {
        return `<p class="muted" style="margin-top:0">Nützliche Ausrüstung für unter Tage: Licht, Orientierung, Klettern, Wasser &amp; Lava und Sprengstoff. Festgesteckt? <span class="key">H</span> bringt dich jederzeit zum Startpunkt.</p>
        <div class="cards">${Object.entries(GEAR)
          .map(([key, d]) => {
            const owned = d.once && ps.gear?.[key];
            const pack = packFor(game, d.cost);
            const afford = !!pack;
            return `<div class="card ${owned ? 'owned' : ''}">
              <h3 class="gear-h">${d.icon ? `<img class="gear-ic" src="${itemIcon(d.icon)}" alt="">` : ''}${escapeHtml(d.name)}</h3>
              <div class="desc">${escapeHtml(d.desc)}</div>
              ${d.item ? `<div class="stats">Im Rucksack: ${ps.inventory[d.item] || 0}</div>` : ''}
              ${owned ? '<div class="good">✓ Im Besitz</div>' : `<div class="cost ${afford ? '' : 'bad'}">${costLabel(d.cost)}</div>${packHint(pack)}
              <button class="${afford ? 'primary' : ''}" ${afford ? '' : 'disabled'} data-act="gear" data-arg="${key}">Kaufen</button>`}
            </div>`;
          })
          .join('')}</div>`;
      }
      if (t === 'upgrades') {
        return `<p class="muted" style="margin-top:0">Upgrades sind persönliche Ausrüstung, bezahlt aus der gemeinsamen Kasse.</p>
        <div class="cards">${Object.entries(UPGRADES)
          .map(([key, u]) => {
            const lvl = ps.upgrades[key] || 0;
            const maxed = lvl >= u.max;
            const cost = upgradeCost(key, lvl);
            const afford = eco.credits >= cost;
            return `<div class="card">
              <h3>${escapeHtml(u.name)} <span class="muted" style="font-weight:400">${lvl}/${u.max}</span></h3>
              <div class="desc">${escapeHtml(u.desc)}</div>
              ${maxed ? '<div class="good">Maximal</div>' : `<div class="cost ${afford ? '' : 'bad'}">${fmt(cost)} ¢</div>
              <button class="${afford ? 'primary' : ''}" ${afford ? '' : 'disabled'} data-act="upgrade" data-arg="${key}">Stufe ${lvl + 1} kaufen</button>`}
            </div>`;
          })
          .join('')}</div>`;
      }
      if (t === 'research') {
        const done = game.state.research || {};
        const n = RESEARCH.filter((r) => done[r.id]).length;
        return `<p class="muted" style="margin-top:0">Forschung gilt für die <b>ganze Welt</b> und alle Mitspieler – für immer. Bezahlt wird mit Credits und <b>Barren</b> aus dem gemeinsamen Lager (Schmelzofen!). Erforscht: <b>${n}/${RESEARCH.length}</b></p>
        ${[1, 2, 3]
          .map(
            (tier) => `<div class="section-title" style="margin-top:12px">Stufe ${tier}</div><div class="cards">${RESEARCH.filter((r) => r.tier === tier)
              .map((r) => {
                const owned = !!done[r.id];
                const blocker = owned ? null : researchBlocker(r, done);
                const afford = canAfford(eco, r.cost);
                return `<div class="card ${owned ? 'owned' : blocker ? 'locked' : ''}">
                  <h3>${r.icon} ${escapeHtml(r.name)}</h3>
                  <div class="desc">${escapeHtml(r.desc)}</div>
                  ${owned ? '<div class="good">✓ Erforscht</div>' : `<div class="cost ${afford ? '' : 'bad'}">${costLabel(r.cost)}</div>
                  ${blocker ? `<button disabled>${escapeHtml(blocker)}</button>` : `<button class="${afford ? 'primary' : ''}" ${afford ? '' : 'disabled'} data-act="research" data-arg="${r.id}">${afford ? 'Erforschen' : 'Noch nicht genug'}</button>`}`}
                </div>`;
              })
              .join('')}</div>`,
          )
          .join('')}`;
      }
      // Maschinen
      return `<p class="muted" style="margin-top:0">Gekaufte Bausätze liegen im gemeinsamen Lager. Platzieren mit <span class="key">B</span>. Maschinen brauchen Strom: An der Oberfläche per Kabel von einem Windrad oder Kohlegenerator (Strommasten verlängern die Reichweite), unter Tage mit Akkus aus der Wallbox. Abbaumaschinen füllen eine Kiste direkt daneben. Kisten, Förderbänder und Akkus gibt es unter „Ausrüstung“.</p>
      <div class="cards">${Object.values(MACHINES)
        .filter((d) => !d.retired)
        .map((d) => {
          const pack = packFor(game, d.cost);
          const afford = !!pack;
          const kits = eco.kits?.[d.key] || 0;
          const miss = missingFor(eco, d.cost);
          return `<div class="card ${d.available ? '' : 'locked'}">
            <h3>${escapeHtml(d.name)}</h3>
            <div class="desc">${escapeHtml(d.desc)}</div>
            ${d.available ? `<div class="stats">${d.kind === 'pole' ? 'Kabel: Mast ↔ Mast 20 m · Mast ↔ Maschine 12 m · nur oberirdisch' : d.kind === 'wallbox' ? `Lädt Akkus mit ${d.demand} kW · nur oberirdisch` : d.kind === 'survey' ? `Fläche ${d.size}×${d.size} · Reichweite 24 m (+10 m je Upgrade) · ${d.demand} kW · nur oberirdisch` : d.kind === 'generator' ? `Fläche ${d.size}×${d.size} · ${d.power} kW${d.fuelless ? ' · ohne Brennstoff' : ` · 1 Kohle je ${d.burn >= 60 ? d.burn / 60 + ' min' : d.burn + ' s'}`}` : d.kind === 'smelter' ? `Fläche ${d.size}×${d.size} · ${d.cycle} s pro Barren · ${d.demand} kW` : `Fläche ${d.size}×${d.size} · Kraft ${fmtDec(d.power)} · Härtestufe ${d.tier}–${d.maxTier} · bis ${d.maxDepth} m${d.scan ? ` · Umkreis ${d.scan} m` : ''} · ${d.demand} kW`}</div>` : ''}
            <div class="cost ${afford ? '' : 'bad'}">${costLabel(d.cost)}</div>${d.available ? packHint(pack) : ''}
            ${kits ? `<div class="good">${kits}× im Lager</div>` : ''}
            ${d.available ? `<button class="${afford ? 'primary' : ''}" ${afford ? '' : 'disabled'} data-act="machine" data-arg="${d.key}" title="${miss.length ? 'Fehlt: ' + escapeHtml(costLabel(Object.fromEntries(miss.map((m) => [m.key, m.need - m.have])))) : ''}">Bausatz kaufen</button>` : '<button disabled>Kommt in einer späteren Phase</button>'}
          </div>`;
        })
        .join('')}</div>`;
    },
    actions: {
      tool: (arg) => {
        const [toolKind, level] = String(arg).split(':');
        const tool = toolsOfKind(toolKind).find((t) => t.level === +level);
        send({ t: 'buy', kind: 'tool', toolKind, level: +level, pack: tool ? packFor(game, tool.cost) : null });
      },
      upgrade: (key) => send({ t: 'buy', kind: 'upgrade', key }),
      gear: (key) => send({ t: 'buy', kind: 'gear', key, pack: GEAR[key] ? packFor(game, GEAR[key].cost) : null }),
      machine: (type) => send({ t: 'buy', kind: 'machine', type, pack: MACHINES[type] ? packFor(game, MACHINES[type].cost) : null }),
      research: (id) => send({ t: 'research', id }),
    },
  });
}
