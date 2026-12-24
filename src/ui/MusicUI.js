/**
 * Musikplayer (Taste [O]) nach Entwurf C: großes Cover, Titelliste, Leiste mit allen Bedienelementen.
 * Dazu der kleine Player im HUD, der bei einem neuen Titel kurz erscheint (Einstellungen → Grafik & Ton).
 */
import { EPS, TRACKS, trackSeconds } from '../core/music/Tracks.js';
import { REPEATS } from '../core/music/Playlist.js';
import { DEFAULT_MUSIC } from '../core/GameConfig.js';
import { escapeHtml } from '../core/util.js';
import { COVERS, COVER_ALL, COVER_FAV, EP_TEXT } from './MusicCovers.js';

export const MINI_MODES = { new: 'Bei neuem Titel', on: 'Immer', off: 'Aus' };
export const miniMode = (s) => (MINI_MODES[s.miniPlayer] ? s.miniPlayer : s.trackInfo === false ? 'off' : 'new');

const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const svg = (d, box = 24) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${d}</svg>`;
const I = {
  play: svg('<path d="M7 4.5v15l13-7.5z"/>'),
  pause: svg('<path d="M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z"/>'),
  next: svg('<path d="M5 5v14l10-7zM16.5 5H19v14h-2.5z"/>'),
  back: svg('<path d="M19 5v14L9 12zM5 5h2.5v14H5z"/>'),
  shuffle: svg('<path d="M3 6.8h3.6c1.7 0 3 .8 4 2.2l3.2 4.6c.6.9 1.3 1.3 2.4 1.3H17v-2.7l4.5 3.9-4.5 3.9v-2.7h-1c-1.9 0-3.3-.8-4.3-2.3l-3.2-4.6c-.5-.8-1.1-1.2-2-1.2H3zM3 15h3.5c.8 0 1.4-.3 1.9-1l1.5 2.1c-.9.9-2 1.3-3.3 1.3H3zM12.2 7.9c1-.8 2.2-1.3 3.8-1.3h1V4l4.5 3.9L17 11.8V9.1h-1c-1 0-1.7.3-2.3 1z"/>'),
  repeat: svg('<path d="M7 6h9V3.2L20.5 7 16 10.8V8.3H7.5c-1 0-1.7.7-1.7 1.7v1.5H3.5V10C3.5 7.7 5 6 7 6zM17 18H8v2.8L3.5 17 8 13.2v2.5h8.5c1 0 1.7-.7 1.7-1.7v-1.5h2.3V14c0 2.3-1.5 4-3.5 4z"/>'),
  heart: svg('<path d="M12 20.5S3.5 15.2 3.5 9.3C3.5 6.4 5.6 4.5 8 4.5c1.7 0 3.1.9 4 2.3.9-1.4 2.3-2.3 4-2.3 2.4 0 4.5 1.9 4.5 4.8 0 5.9-8.5 11.2-8.5 11.2z"/>'),
  vol: svg('<path d="M3.5 9.3v5.4h3.7l5 4.3V5l-5 4.3zM15 8.6c1 .8 1.6 2 1.6 3.4s-.6 2.6-1.6 3.4l1.2 1.5c1.5-1.2 2.4-2.9 2.4-4.9s-.9-3.7-2.4-4.9z"/>'),
  mute: svg('<path d="M3.5 9.3v5.4h3.7l5 4.3V5l-5 4.3zM15 9.4l1.3-1.3 2.2 2.3 2.2-2.3L22 9.4 19.8 11.7 22 14l-1.3 1.3-2.2-2.3-2.2 2.3L15 14l2.2-2.3z"/>'),
};

const listOf = (key) => (key === 'all' || key === 'fav' ? key : +key);
const coverOf = (list) => (list === 'all' ? COVER_ALL : list === 'fav' ? COVER_FAV : COVERS[list]);
const minutes = (L) => Math.round(L.reduce((a, t) => a + trackSeconds(t), 0) / 60);

/** Schieberegler, der beim Ziehen sofort wirkt; set(0…1, fertig) */
function slider(el, get, set) {
  if (!el) return;
  const at = (e) => {
    const r = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* Gamepad-Zeiger lässt sich nicht einfangen */
    }
    el.classList.add('drag');
    set(at(e), false);
    const move = (ev) => set(at(ev), false);
    const up = (ev) => {
      el.classList.remove('drag');
      el.removeEventListener('pointermove', move);
      set(ev.type === 'pointercancel' ? get() : at(ev), true);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up, { once: true });
    el.addEventListener('pointercancel', up, { once: true });
  });
}

export function openMusic(game) {
  const m = game.music;
  const list = m.list;
  const view = { tab: 'now', list: null }; // list: vom Spieler angesehene Liste, null = folgt dem laufenden Titel
  const shown = () => view.list ?? (m.plan ? (list.auto || typeof list.list === 'number' ? m.plan.tr.ep : list.list) : 0);
  const bars = new Float32Array(24);
  let drag = null; // Position beim Ziehen
  let raf = 0;
  let last = '';

  const heart = (t, cls = '') => `<button class="ghost mu-heart ${list.fav.has(t.t) ? 'on' : ''} ${cls}" data-act="fav" data-arg="${escapeHtml(t.t)}" title="${list.fav.has(t.t) ? 'Aus den Favoriten nehmen' : 'Zu den Favoriten'}">${I.heart}</button>`;

  const sideHtml = () => {
    const cur = view.tab === 'now' ? shown() : null;
    return `<aside class="mu-side"><div class="mu-label">Soundtracks</div>
      ${EPS.map((e, i) => `<button class="ghost mu-ep ${cur === i ? 'on' : ''}" data-act="open" data-arg="${i}"><img src="${COVERS[i]}" alt=""><span><b>${escapeHtml(e.name)}</b><small>${e.genre}</small></span>${m.playing && m.plan.tr.ep === i ? '<i class="mu-eq"><i></i><i></i><i></i></i>' : ''}</button>`).join('')}
      <button class="ghost mu-ep ${cur === 'all' ? 'on' : ''}" data-act="open" data-arg="all"><img src="${COVER_ALL}" alt=""><span><b>Alle Titel</b><small>${TRACKS.length} Titel</small></span></button>
      <div class="grow"></div>
      <button class="ghost mu-auto ${list.auto ? 'on' : ''}" data-act="auto" title="Höhlen, Basis, Maschinenpark, Oberwelt, große Tiefe und fremde Planeten haben je ihren eigenen Soundtrack"><span><b>Passend zum Ort</b><small>${list.auto ? 'Das Spiel wählt die Musik' : 'Du wählst die Musik'}</small></span><i class="sw"></i></button></aside>`;
  };

  const rowsHtml = (L, from) =>
    `<div class="mu-head"><span>#</span><span>Titel</span><span>Länge</span><span></span></div>${L.map((t, k) => {
      const cur = m.plan?.tr === t;
      return `<div class="mu-row ${cur ? 'cur' : ''}"><button class="ghost mu-play" data-act="${cur ? 'toggle' : 'play'}" data-arg="${escapeHtml(t.t)}|${from}"><span class="n">${cur ? (m.playing ? I.pause : I.play) : `<em>${String(k + 1).padStart(2, '0')}</em>${I.play}`}</span><span class="s">${escapeHtml(t.t)}${typeof from === 'number' ? '' : `<small>${escapeHtml(EPS[t.ep].name)}</small>`}</span><span class="d">${time(trackSeconds(t))}</span></button>${heart(t)}</div>`;
    }).join('')}`;

  const heroHtml = (key) => {
    const L = list.tracks(key);
    const ep = EPS[key];
    const name = key === 'all' ? 'Alle Titel' : key === 'fav' ? 'Deine Favoriten' : ep.name;
    const text = key === 'all' ? 'Die ganze Reise von der ersten Hütte bis zum Kern: alle fünf Soundtracks am Stück.' : key === 'fav' ? 'Deine Lieblingsstücke aus allen Soundtracks an einem Ort.' : EP_TEXT[key];
    return `<div class="mu-hero"><img class="mu-cover" src="${coverOf(key)}" alt="">
      <div class="mu-det"><div class="mu-kick">DEEPCORE Original Soundtrack${ep ? ` · EP 0${key + 1}` : ''}</div><h3>${escapeHtml(name)}</h3><p>${escapeHtml(text)}</p>
        <div class="mu-meta">${ep ? `<span>${ep.genre}</span> · ` : ''}<span>${L.length} Titel</span> · <span>${minutes(L)} Minuten</span></div>
        <div class="mu-vis">${'<i></i>'.repeat(24)}</div>
        <div class="row"><button class="primary" data-act="playlist" data-arg="${key}" ${L.length ? '' : 'disabled'}>Abspielen</button></div></div></div>`;
  };

  const mainHtml = () => {
    if (view.tab === 'albums')
      return `<main class="mu-main mu-albums">${[0, 1, 2, 3, 4, 'all'].map((k) => {
        const L = list.tracks(k);
        return `<div class="mu-album"><button class="ghost" data-act="open" data-arg="${k}"><img src="${coverOf(k)}" alt=""></button><button class="ghost mu-go" data-act="playlist" data-arg="${k}" title="Abspielen">${I.play}</button><b>${k === 'all' ? 'Alle Titel' : escapeHtml(EPS[k].name)}</b><small>${k === 'all' ? `${L.length} Titel` : EPS[k].genre}</small></div>`;
      }).join('')}</main>`;
    const key = view.tab === 'fav' ? 'fav' : shown();
    const L = list.tracks(key);
    return `<main class="mu-main">${heroHtml(key)}<div class="mu-list">${L.length ? rowsHtml(L, key) : '<p class="muted">Noch leer. Tippe bei einem Titel auf das Herz, dann erscheint er hier.</p>'}</div></main>`;
  };

  const barHtml = () => {
    const t = m.plan?.tr;
    const v = game.profile.settings.music ?? DEFAULT_MUSIC;
    const rep = { off: 'Wiederholen: aus', all: 'Wiederholen: ganze Liste', one: 'Wiederholen: ein Titel' }[list.repeat];
    return `<div class="mu-bar"><img src="${t ? COVERS[t.ep] : COVER_ALL}" alt=""><div class="mu-info"><b>${t ? escapeHtml(t.t) : 'Noch kein Titel'}</b><small>${t ? escapeHtml(EPS[t.ep].name) : 'Wähle ein Stück aus'}</small></div>${t ? heart(t, 'big') : ''}
      <div class="mu-mid"><div class="mu-ctl"><button class="ghost ${list.shuffle ? 'on' : ''}" data-act="shuffle" title="Zufällige Reihenfolge" ${list.auto ? 'disabled' : ''}>${I.shuffle}</button><button class="ghost" data-act="back" title="Zurück">${I.back}</button><button class="ghost mu-big" data-act="toggle" title="${m.playing ? 'Pause' : 'Abspielen'} [Leertaste]">${m.playing ? I.pause : I.play}</button><button class="ghost" data-act="next" title="Nächster Titel">${I.next}</button><button class="ghost ${list.repeat !== 'off' ? 'on' : ''}" data-act="repeat" title="${rep}" ${list.auto ? 'disabled' : ''}>${I.repeat}${list.repeat === 'one' ? '<em>1</em>' : ''}</button></div>
        <div class="mu-prog"><span class="mu-t0">0:00</span><div class="mu-line mu-seek" role="slider" aria-label="Position"><i></i></div><span>${time(m.duration)}</span></div></div>
      <div class="mu-vol"><button class="ghost" data-act="mute" title="${v > 0 ? 'Stumm' : 'Ton an'}">${v > 0 ? I.vol : I.mute}</button><div class="mu-line mu-volume" role="slider" aria-label="Lautstärke"><i style="transform:scaleX(${v})"></i></div><span class="mu-pct">${Math.round(v * 100)} %</span></div></div>`;
  };

  const redraw = () => game.ui.isPanel('music') && game.ui.refresh();
  const act = (fn) => (arg, el) => {
    fn(arg, el);
    redraw();
  };
  const tab = (key) => `<button class="ghost ${view.tab === key ? 'on' : ''}" data-act="view" data-arg="${key}">${{ now: 'Läuft gerade', albums: 'Alben', fav: 'Favoriten' }[key]}</button>`;
  const setVolume = (v, done) => {
    v = Math.round(v * 50) / 50;
    game.profile.settings.music = v;
    m.setVolume(v);
    const root = game.ui.root;
    root.querySelector('.mu-volume i').style.transform = `scaleX(${v})`;
    root.querySelector('.mu-pct').textContent = `${Math.round(v * 100)} %`;
    if (done) game.updateSettings({ music: v });
  };

  // Laufende Anzeige: Balken, Zeit, Position. Neu gezeichnet wird nur, wenn sich der Titel oder Zustand ändert
  const frame = () => {
    if (!game.ui.isPanel('music')) return;
    raf = requestAnimationFrame(frame);
    const sig = `${m.plan?.tr.t}|${m.playing}|${m.paused}`;
    if (sig !== last && !game.ui.pointerDown) {
      last = sig;
      redraw();
    }
    const root = game.ui.root;
    m.levels(bars);
    root.querySelectorAll('.mu-vis i').forEach((el, k) => (el.style.transform = `scaleY(${(0.05 + 0.95 * bars[k]).toFixed(3)})`));
    const pos = drag ?? m.pos;
    const line = root.querySelector('.mu-seek i');
    if (line) line.style.transform = `scaleX(${m.duration ? pos / m.duration : 0})`;
    const t0 = root.querySelector('.mu-t0');
    const txt = time(pos);
    if (t0 && t0.textContent !== txt) t0.textContent = txt;
  };

  game.ui.openPanel({
    key: 'music',
    cls: 'music-panel',
    title: 'DEEPCORE <span>/ Soundtrack</span>',
    headerExtra: () => `<nav class="mu-nav">${tab('now')}${tab('albums')}${tab('fav')}</nav>`,
    render: () => `<div class="mu">${sideHtml()}${mainHtml()}${barHtml()}</div>`,
    afterRender: (root) => {
      slider(root.querySelector('.mu-seek'), () => (m.duration ? m.pos / m.duration : 0), (x, done) => {
        if (!m.plan) return;
        drag = done ? null : x * m.duration;
        if (done) m.seek(x * m.duration);
      });
      slider(root.querySelector('.mu-volume'), () => game.profile.settings.music ?? DEFAULT_MUSIC, setVolume);
    },
    onKey: (code) => {
      if (code === 'KeyO') game.ui.closePanel();
      else if (code === 'Space' && document.activeElement?.tagName !== 'BUTTON') m.toggle();
      else if (code === 'ArrowLeft') m.seek(m.pos - 10);
      else if (code === 'ArrowRight') m.seek(m.pos + 10);
      else return;
      redraw();
    },
    actions: {
      view: act((k) => {
        view.tab = k;
        if (k === 'now') view.list = null;
      }),
      open: act((k) => {
        view.tab = 'now';
        view.list = listOf(k);
      }),
      auto: act(() => m.setAuto(!list.auto)),
      play: act((arg) => {
        const [title, from] = arg.split('|');
        m.playTrack(title, listOf(from));
      }),
      playlist: act((k) => {
        m.playList(listOf(k));
        if (k !== 'fav') {
          view.tab = 'now';
          view.list = listOf(k);
        }
      }),
      toggle: act(() => m.toggle()),
      next: act(() => m.next()),
      back: act(() => m.back()),
      shuffle: act(() => m.setShuffle(!list.shuffle)),
      repeat: act(() => m.setRepeat(REPEATS[(REPEATS.indexOf(list.repeat) + 1) % 3])),
      fav: act((t) => m.toggleFav(t)),
      mute: act(() => {
        const v = game.profile.settings.music ?? DEFAULT_MUSIC;
        if (v > 0) view.loud = v;
        game.updateSettings({ music: v > 0 ? 0 : view.loud || DEFAULT_MUSIC });
      }),
    },
    onClose: () => cancelAnimationFrame(raf),
  });
  raf = requestAnimationFrame(frame);
}

/** kleiner Player im HUD */
export class MiniPlayer {
  constructor(game) {
    this.game = game;
    this.el = document.getElementById('mini-music');
    this.until = 0;
    this.t = 0;
    this.sig = '';
    this.el.classList.remove('show');
  }

  /** neuer Titel: einige Sekunden zeigen */
  announce() {
    this.until = performance.now() + 9000;
    this.t = 0;
  }

  update(dt) {
    if ((this.t -= dt) > 0) return;
    this.t = 0.25;
    const g = this.game;
    const m = g.music;
    const mode = miniMode(g.profile.settings);
    const on = !!m.plan && !g.ui.isPanel('music') && (mode === 'on' ? m.playing || m.paused : mode === 'new' && performance.now() < this.until);
    this.el.classList.toggle('show', on);
    if (!on) return;
    const t = m.plan.tr;
    const sig = `${t.t}|${m.playing}`;
    if (sig !== this.sig) {
      this.sig = sig;
      this.el.innerHTML = `<img src="${COVERS[t.ep]}" alt=""><div class="mm-i"><b>${escapeHtml(t.t)}</b><small><span>${escapeHtml(EPS[t.ep].name)}</span><em></em></small><div class="mm-l"><i></i></div></div><div class="mm-p">${m.playing ? I.play : I.pause}</div>`;
    }
    const pos = m.pos;
    this.el.querySelector('em').textContent = `${time(pos)} / ${time(m.duration)}`;
    this.el.querySelector('.mm-l i').style.transform = `scaleX(${pos / m.duration})`;
  }
}

/** Abschnitt in den Einstellungen */
export function musicSettingsHtml(game) {
  const s = game.profile.settings;
  const now = game.music?.now;
  const mode = miniMode(s);
  return `<div class="setting"><div class="row"><span class="grow">Musikplayer<span class="muted small-note" style="display:block">${now ? `♪ ${escapeHtml(now.title)} · ${escapeHtml(now.ep)}` : 'Gerade Pause zwischen zwei Stücken'}</span></span><button class="small primary" data-act="music">Öffnen</button></div></div>
    <div class="setting"><div class="row"><span class="grow">Kleiner Player im Bild</span></div>
      <div class="seg" style="display:flex;gap:6px;margin-top:6px">${Object.entries(MINI_MODES).map(([k, n]) => `<button class="small ${mode === k ? 'primary' : ''}" style="flex:1" data-act="mini" data-arg="${k}">${n}</button>`).join('')}</div></div>`;
}
