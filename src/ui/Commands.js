/**
 * Konsole: Befehle im Chat-Eingabefeld, die mit „/“ beginnen (z. B. „/planet ignis“).
 *
 * Neuer Befehl: Eintrag in COMMANDS ergänzen (`en`: Name in der englischen Oberfläche, `alias`: weitere Namen; alle gelten immer). `run(game, arg, chat)` führt ihn aus und meldet sich mit
 * chat.note(...). Mit `args(game)` schlägt die Liste Werte für den Teil hinter dem Leerzeichen vor.
 * `find(game, q)` statt `args`: sucht selbst und liefert fertige Vorschläge, `value` ist dann der ganze Teil hinter dem Leerzeichen.
 * `mining`: gibt es nur im Bergbau-Modus (im Abenteuer weder vorgeschlagen noch ausgeführt).
 */
import { language, tr } from '../core/i18n.js';
import { PLANETS, planetByKey } from '../progression/PlanetManager.js';
import { RESOURCES } from '../world/BlockRegistry.js';

const norm = (s) => String(s || '').trim().toLowerCase();
const currentPlanet = (game) => game.state.meta.planet || 'terra';
/** Gibt es den Befehl in dieser Welt? */
const allowed = (game, c) => !c.mining || !game.adventure;

/** Planet nach Name oder eindeutigem Anfang („ig“ → Ignis) */
function findPlanet(arg) {
  const q = norm(arg);
  if (!q) return null;
  const hit = PLANETS.filter((p) => p.key.startsWith(q) || norm(p.name).startsWith(q));
  return hit.length === 1 ? hit[0] : null;
}

/** Alle anderen Spieler: [{ label, info, pos }], gleiche Namen werden durchnummeriert; pos fehlt auf anderen Planeten */
function otherPlayers(game) {
  const rp = game.remotePlayers;
  const seen = {};
  return rp
    .list()
    .filter((i) => i.id !== game.net.localId)
    .map((info) => {
      const name = String(info.name || '?').replace(/\s+/g, ' ').trim();
      const n = (seen[norm(name)] = (seen[norm(name)] || 0) + 1);
      return { label: n > 1 ? `${name} (${n})` : name, info, pos: rp.avatars.get(info.id)?.target };
    });
}

function teleport(game, arg, chat) {
  const list = otherPlayers(game);
  if (!list.length) return chat.note('Außer dir ist gerade niemand in der Welt.', 'warn');
  const names = list.map((p) => `/tp ${p.label}`).join(' · ');
  const q = norm(arg);
  if (!q) return chat.note('Zu welchem Spieler? Zur Auswahl stehen:', 'warn', names);
  const hit = list.filter((p) => norm(p.label) === q);
  if (!hit.length) hit.push(...list.filter((p) => norm(p.label).startsWith(q)));
  if (hit.length !== 1) return chat.note(hit.length ? 'Der Name ist nicht eindeutig. Zur Auswahl stehen:' : 'Diesen Spieler gibt es hier nicht. Zur Auswahl stehen:', 'warn', names);
  const { label, info, pos } = hit[0];
  if (!pos) return chat.note('Dieser Spieler ist auf einem anderen Planeten:', 'bad', `${planetByKey(info.planet).icon} ${planetByKey(info.planet).name}`);
  if (game.rocket?.mySeat()) return chat.note('Steig erst aus der Rakete aus.', 'bad');
  game.teleportBeside(pos);
  chat.note('Teleportiert zu', 'good', label);
}

function gotoPlanet(game, p, chat) {
  if (!game.net.isHost) return chat.note('Nur der Host kann den Planeten per Befehl wechseln.', 'bad');
  if (p.key === currentPlanet(game)) return chat.note('Ihr seid bereits hier.', 'warn');
  if (game.host.rocketLaunch) return chat.note('Es startet gerade eine Rakete – warte, bis sie weg ist.', 'bad');
  game.travelTo(p.key, { everyone: true });
}

/** Material-Befehle: so viel ohne Mengenangabe, höchstens so viel auf einmal, so viele Vorschläge */
const GIVE_N = 100,
  GIVE_MAX = 100000,
  GIVE_LIST = 8;

/** „eisen 1.000“ oder „1000 eisen“ → { q: 'eisen', n: 1000 }, ohne Menge n: null */
function parseGive(arg) {
  const s = norm(arg),
    m = /^(?<q>.*\S)\s+(?<n>\d[\d.]*)$/.exec(s) || /^(?<n>\d[\d.]*)\s+(?<q>.+)$/.exec(s);
  return m ? { q: m.groups.q, n: Math.max(1, Math.min(GIVE_MAX, +m.groups.n.replaceAll('.', '') || 1)) } : { q: s, n: null };
}

/** Passende Materialien (Name auf Deutsch oder Englisch, Schlüssel): genaue Treffer zuerst, dann Anfänge, dann der Rest */
function findStuff(q, store) {
  if (!q) return [];
  const rank = (r) => {
    const names = [norm(r.name), norm(tr(r.name)), r.key];
    return names.includes(q) ? 0 : names.some((x) => x.startsWith(q)) ? 1 : names.some((x) => x.includes(q)) ? 2 : 9;
  };
  return Object.values(RESOURCES)
    .filter((r) => !store || !r.item) // Ausrüstung (Fackeln, Leitern …) gehört nicht ins gemeinsame Lager
    .map((r) => [rank(r), r])
    .filter(([k]) => k < 9)
    .sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length)
    .map(([, r]) => r);
}

const giveArgs = (store) => (game, arg) => {
  const { q, n } = parseGive(arg);
  return findStuff(q, store)
    .slice(0, GIVE_LIST)
    .map((r) => ({ value: `${tr(r.name)}${n ? ' ' + n : ''}`, label: r.name, desc: `${n || GIVE_N} Stück` }));
};

/** /gib: in den eigenen Rucksack, was nicht passt ins Lager. /lager: gleich ins gemeinsame Lager */
const give = (store) => (game, arg, chat) => {
  if (!game.net.isHost) return chat.note('Nur der Host kann sich Material geben.', 'bad');
  const { q, n } = parseGive(arg);
  if (!q) return chat.note('Welches Material und wie viel? Zum Beispiel:', 'warn', store ? '/lager Eisenbarren 50' : '/gib Steinziegel 200');
  const hit = findStuff(q, store);
  if (!hit.length) return chat.note(store && findStuff(q).length ? 'Ausrüstung passt nicht ins Lager, nimm dafür' : 'Dieses Material gibt es nicht:', 'bad', store && findStuff(q).length ? `/gib ${arg}` : arg);
  const r = hit[0],
    all = n || GIVE_N;
  const rest = store ? all : game.inventory.add({ [r.key]: all })[r.key] || 0;
  if (all > rest) {
    chat.note('In deinem Rucksack:', 'good', `${all - rest}× ${tr(r.name)}`);
    game.hud?.flashItems({ [r.key]: all - rest });
    game.snapshots?.savePlayer();
  }
  if (rest) {
    game.host.toStorage({ [r.key]: rest });
    chat.note(store ? 'Im gemeinsamen Lager:' : 'Der Rucksack ist voll, im gemeinsamen Lager:', 'good', `${rest}× ${tr(r.name)}`);
  }
  game.ui?.refresh();
};

/** [Name, Beschreibung, Art] */
const EVENTS = [
  ['meteorit', 'Ein Meteorit schlägt in der Nähe ein', 'meteor'],
  ['erdbeben', 'Die Erde bebt, unter Tage kommt Erz zum Vorschein', 'quake'],
  ['haendler', 'Ein Händler kommt zur Basis', 'trader'],
];

export const COMMANDS = [
  {
    name: 'planet',
    mining: true,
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
    mining: true,
    en: 'planets',
    desc: 'Alle Planeten auflisten',
    run: (game, arg, chat) => {
      for (const p of PLANETS) chat.note(p.key === currentPlanet(game) ? 'Ihr seid hier' : p.desc, 'info', `${p.icon} ${p.name}`, true);
    },
  },
  {
    name: 'tp',
    alias: ['teleport'],
    usage: '<Spieler>',
    desc: 'Zu einem Mitspieler teleportieren',
    args: (game) =>
      otherPlayers(game).map(({ label, info, pos }) => {
        const p = game.player.pos;
        return { value: label, label, desc: pos ? `${Math.round(Math.hypot(pos.x - p.x, pos.y - p.y, pos.z - p.z))} m entfernt` : `${planetByKey(info.planet).icon} ${planetByKey(info.planet).name}` };
      }),
    run: teleport,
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
  {
    name: 'ereignis',
    mining: true,
    en: 'event',
    icon: '☄',
    usage: '<Name>',
    desc: 'Ein Weltereignis auslösen (nur Host)',
    args: () => EVENTS.map(([value, label]) => ({ value, label })),
    run: (game, arg, chat) => {
      if (!game.net.isHost) return chat.note('Nur der Host kann Ereignisse auslösen.', 'bad');
      const q = norm(arg);
      const e = q && EVENTS.find((x) => x[0].startsWith(q));
      if (!e) return chat.note('Welches Ereignis? Zur Auswahl stehen:', 'warn', EVENTS.map((x) => `/ereignis ${x[0]}`).join(' · '));
      const kind = e[2];
      if (!game.host.withPlanet(game.state.meta.planet, () => game.host.worldEvents.start(kind))) chat.note('Das geht hier gerade nicht.', 'warn');
    },
  },
  { name: 'gib', en: 'give', mining: true, icon: '🎁', usage: '<Material> <Menge>', desc: 'Material in deinen Rucksack legen (nur Host)', find: giveArgs(false), run: give(false) },
  { name: 'lager', en: 'storage', mining: true, icon: '📦', usage: '<Material> <Menge>', desc: 'Material ins gemeinsame Lager legen, etwa für Rakete und Maschinen (nur Host)', find: giveArgs(true), run: give(true) },
  { name: 'home', desc: 'Zurück zum Startpunkt', run: (game) => game.startRecall() },
  { name: 'speichern', en: 'save', desc: 'Spiel speichern', run: (game) => game.manualSave() },
  {
    name: 'hilfe',
    en: 'help',
    desc: 'Alle Befehle anzeigen',
    run: (game, arg, chat) => {
      for (const c of COMMANDS) if (!c.short && allowed(game, c)) chat.note(c.desc, 'info', `/${shown(c)}`, true);
    },
  },
  // Kurzformen: /terra, /ignis, …
  ...PLANETS.map((p) => ({ name: p.key, short: true, mining: true, icon: p.icon, desc: `Reise nach ${p.name}`, run: (game, arg, chat) => gotoPlanet(game, p, chat) })),
];

const byName = (name) => COMMANDS.find((c) => c.name === name || c.en === name || c.alias?.includes(name));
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
    if (!c || !allowed(game, c)) return [];
    const q = norm(m[3]);
    if (c.find) return c.find(game, q).map((a) => ({ text: `/${shown(c)} ${a.value}`, label: a.label, desc: a.desc }));
    return (c.args?.(game) || []).filter((a) => norm(a.value).startsWith(q)).map((a) => ({ text: `/${c.name} ${a.value}`, label: a.label, icon: a.icon, desc: a.desc }));
  }
  return COMMANDS.filter((c) => allowed(game, c) && (c.name.startsWith(name) || c.en?.startsWith(name)) && (!c.short || name)).map((c) => ({
    text: `/${shown(c)}`,
    label: `/${shown(c)}`,
    icon: c.icon,
    usage: c.usage,
    desc: c.desc,
    more: !!(c.args || c.find),
  }));
}

export function runCommand(game, text, chat) {
  const [name, ...rest] = text.slice(1).trim().split(/\s+/);
  const c = byName(norm(name));
  if (!c) return chat.note('Diesen Befehl gibt es nicht. Alle Befehle zeigt', 'bad', `/${shown(byName('hilfe'))}`);
  if (!allowed(game, c)) return chat.note('Diesen Befehl gibt es nur im Bergbau-Modus.', 'bad', `/${shown(c)}`);
  c.run(game, rest.join(' '), chat);
}
