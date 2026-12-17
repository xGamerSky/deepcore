/**
 * Detailansicht einer Maschine: Status, Tiefe, Ausbeute, Upgrade und Abbau.
 */
import { machineStats } from '../machines/MachineRegistry.js';
import { fmt, escapeHtml } from '../core/util.js';

export function openMachine(game, machineId) {
  game.ui.openPanel({
    key: 'machine',
    title: '⚙️ Maschine',
    narrow: true,
    live: true,
    render: () => {
      const m = game.state.machines.get(machineId);
      if (!m) return '<p class="muted">Diese Maschine existiert nicht mehr.</p>';
      const st = machineStats(m);
      const statusTxt = m.status === 'active' ? '<span class="good">● arbeitet</span>' : m.status === 'blocked' ? `<span class="warn">● blockiert</span> – ${escapeHtml(m.reason)}` : `<span class="muted">● fertig</span> – ${escapeHtml(m.reason)}`;
      return `<h3 style="margin:0 0 6px">${escapeHtml(st.def.name)} <span class="muted" style="font-weight:400">Stufe ${m.level || 0}</span></h3>
        <div class="muted" style="font-size:13px;margin-bottom:10px">${escapeHtml(st.def.desc)}</div>
        <table class="list">
          <tr><td>Status</td><td class="num">${statusTxt}</td></tr>
          <tr><td>Arbeitstiefe</td><td class="num">${m.baseY - m.headY} m (max. ${st.def.maxDepth} m)</td></tr>
          <tr><td>Abgebaute Blöcke</td><td class="num">${fmt(m.mined || 0)}</td></tr>
          <tr><td>Abbaukraft</td><td class="num">${st.power.toFixed(1)} HP/s</td></tr>
          <tr><td>Härtestufe</td><td class="num">${st.tier}${st.tier >= st.def.maxTier ? ' (max.)' : ''}</td></tr>
          <tr><td>Aufgestellt von</td><td class="num">${escapeHtml(m.placedBy || '–')}</td></tr>
        </table>
        <p class="muted" style="font-size:13px">Ausbeute geht direkt ins gemeinsame Lager. Upgrades: +60 % Kraft, +1 Härtestufe je 2 Stufen.</p>`;
    },
    footer: () => {
      const m = game.state.machines.get(machineId);
      if (!m) return '';
      const st = machineStats(m);
      const can = game.state.economy.credits >= st.upgradeCost && (m.level || 0) < 10;
      return `<button class="danger" data-act="remove">Abbauen (Bausatz zurück)</button>
        <button class="primary" data-act="upgrade" ${can ? '' : 'disabled'}>Upgrade · ${fmt(st.upgradeCost)} ¢</button>`;
    },
    actions: {
      upgrade: () => {
        game.net.sendToHost({ t: 'upgradeMachine', id: machineId });
        game.sound.play('ui');
      },
      remove: () => {
        game.net.sendToHost({ t: 'removeMachine', id: machineId });
        game.ui.closePanel();
      },
    },
  });
}
