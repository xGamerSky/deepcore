/**
 * Konsole: Befehle im Chat-Eingabefeld, die mit „/“ beginnen (z. B. „/planet ignis“).
 *
 * Neuer Befehl: Eintrag in COMMANDS ergänzen (`en`: Name in der englischen Oberfläche, beide Namen gelten immer). `run(game, arg, chat)` führt ihn aus und meldet sich mit
 * chat.note(...). Mit `args(game)` schlägt die Liste Werte für den Teil hinter dem Leerzeichen vor.
 */
import { language } from '../core/i18n.js';
import { PLANETS } from '../progression/PlanetManager.js';

const norm = (s) => String(s || '').trim().toLowerCase();
const currentPlanet = (game) => game.state.meta.planet || 'terra';

/** Planet nach Name oder eindeutigem Anfang („ig“ → Ignis) */
function findPlanet(arg) {
  const q = norm(arg);
  if (!q) return null;
  const hit = PLANETS.filter((p) => p.key.startsWith(q) || norm(p.name).startsWith(q));
  return hit.length === 1 ? hit[0] : null;
}

function gotoPlanet(game, p, chat) {
  if (!game.net.isHost) return chat.note('Nur der Host kann den Planeten per Befehl wechseln.', 'bad');
  if (p.key === currentPlanet(game)) return chat.note('Ihr seid bereits hier.', 'warn');
  if (game.host.rocketLaunch) return chat.note('Es startet gerade eine Rakete – warte, bis sie weg ist.', 'bad');
  game.travelTo(p.key, { everyone: true });
}

export const COMMANDS = [
  {
    name: 'planet',
    usage: '<Name>',
    desc: 'Zu einem anderen Planeten wechseln (nur Host)',
    args: (game) => PLANETS.map((p) => ({ value: p.key, icon: p.icon, label: p.name, desc: p.key === currentPlanet(game) ? 'Ihr seid hier' : p.desc })),
    run: (game, arg, chat) => {
      const p = findPlanet(arg);
      if (p) gotoPlanet(game, p, chat);
      else chat.note(arg ? 'Diesen Planeten gibt es nicht. Zur Auswahl stehen:' : 'Welcher Planet? Zur Auswahl stehen:', 'warn', PLANETS.map((x) => `/planet ${x.key}`).join(' · '));
    },
  },
  {
    name: 'planeten',
    en: 'planets',
    desc: 'Alle Planeten auflisten',
    run: (game, arg, chat) => {
      for (const p of PLANETS) chat.note(p.key === currentPlanet(game) ? 'Ihr seid hier' : p.desc, 'info', `${p.icon} ${p.name}`, true);
    },
  },
  {
    name: 'lava',
    icon: '🔥',
    desc: 'Lava-Schutz an- oder ausschalten (nur für dich)',
    run: (game, arg, chat) => {
      const q = norm(arg);
      const ps = game.playerState;
      ps.lavaproof = ['an', 'on'].includes(q) || (!['aus', 'off'].includes(q) && !ps.lavaproof);
      game.snapshots?.savePlayer();
      if (ps.lavaproof) chat.note('Lava-Schutz ist an: Lava macht dir nichts mehr aus.', 'good');
      else chat.note('Lava-Schutz ist aus: Lava ist wieder heiß.', 'warn');
    },
  },
  { name: 'home', desc: 'Zurück zum Startpunkt', run: (game) => game.startRecall() },
  { name: 'speichern', en: 'save', desc: 'Spiel speichern', run: (game) => game.manualSave() },
  {
    name: 'hilfe',
    en: 'help',
    desc: 'Alle Befehle anzeigen',
    run: (game, arg, chat) => {
      for (const c of COMMANDS) if (!c.short) chat.note(c.desc, 'info', `/${shown(c)}`, true);
    },
  },
  // Kurzformen: /terra, /ignis, …
  ...PLANETS.map((p) => ({ name: p.key, short: true, icon: p.icon, desc: `Reise nach ${p.name}`, run: (game, arg, chat) => gotoPlanet(game, p, chat) })),
];

const byName = (name) => COMMANDS.find((c) => c.name === name || c.en === name);
const shown = (c) => (language() === 'en' && c.en) || c.name;

export const isCommand = (text) => text.startsWith('/');

/**
 * Vorschläge zum getippten Text: [{ text, label, desc, icon, more }]
 * `more`: der Befehl braucht noch eine Angabe, Enter ergänzt ihn nur.
 */
export function suggest(game, text) {
  const m = /^\/(\S*)(\s+(.*))?$/.exec(text);
  if (!m) return [];
  const name = norm(m[1]);
  if (m[2] !== undefined) {
    const c = byName(name);
    const q = norm(m[3]);
    return (c?.args?.(game) || []).filter((a) => a.value.startsWith(q)).map((a) => ({ text: `/${c.name} ${a.value}`, label: a.label, icon: a.icon, desc: a.desc }));
  }
  return COMMANDS.filter((c) => (c.name.startsWith(name) || c.en?.startsWith(name)) && (!c.short || name)).map((c) => ({
    text: `/${shown(c)}`,
    label: `/${shown(c)}`,
    icon: c.icon,
    usage: c.usage,
    desc: c.desc,
    more: !!c.args,
  }));
}

export function runCommand(game, text, chat) {
  const [name, ...rest] = text.slice(1).trim().split(/\s+/);
  const c = byName(norm(name));
  if (!c) return chat.note('Diesen Befehl gibt es nicht. Alle Befehle zeigt', 'bad', `/${shown(byName('hilfe'))}`);
  c.run(game, rest.join(' '), chat);
}
