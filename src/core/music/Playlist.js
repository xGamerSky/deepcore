/**
 * Reihenfolge der Wiedergabe im Musikplayer (ohne Tonausgabe, dadurch testbar).
 *
 * auto     das Spiel wählt passend zum Ort (Höhle, Basis, Maschinenpark …)
 * list     'all' | 'fav' | 0–6 (eine EP) – gilt, sobald man selbst ein Stück wählt
 * shuffle  Zufall ohne Wiederholung, bis alle einmal dran waren
 * repeat   'off' | 'all' | 'one'
 */
import { TRACKS, EPS } from './Tracks.js';

export const REPEATS = ['off', 'all', 'one'];

/** gespeicherte Einstellungen; übernimmt die frühere Auswahl einer festen EP */
export function playerSettings(settings) {
  if (settings.player) return settings.player;
  const ep = settings.soundtrack;
  return ep == null || ep === 'auto' ? null : { auto: false, list: +ep, shuffle: true, repeat: 'all' };
}

export class Playlist {
  constructor(saved) {
    this.past = [];
    this.bag = [];
    this.dealt = false; // Zufall: Runde schon verteilt?
    this.load(saved);
  }

  load(s) {
    const o = s && typeof s === 'object' ? s : {};
    this.auto = o.auto !== false;
    this.list = o.list === 'fav' || (Number.isInteger(o.list) && o.list >= 0 && o.list < EPS.length) ? o.list : 'all';
    this.shuffle = !!o.shuffle;
    this.repeat = REPEATS.includes(o.repeat) ? o.repeat : 'all';
    this.fav = new Set(Array.isArray(o.fav) ? o.fav.filter((t) => TRACKS.some((x) => x.t === t)) : []);
  }

  save() {
    return { auto: this.auto, list: this.list, shuffle: this.shuffle, repeat: this.repeat, fav: [...this.fav] };
  }

  /** Stücke einer Liste in fester Reihenfolge */
  tracks(list = this.list) {
    if (list === 'fav') return TRACKS.filter((t) => this.fav.has(t.t));
    return list === 'all' ? TRACKS : TRACKS.filter((t) => t.ep === list);
  }

  setList(list) {
    if (this.list === list) return;
    this.list = list;
    this.newRound();
  }

  newRound() {
    this.bag = [];
    this.dealt = false;
  }

  /** merkt sich, was lief (für "zurück" und den Zufall) */
  played(tr) {
    if (this.past.at(-1) !== tr) this.past.push(tr);
    if (this.past.length > 40) this.past.shift();
    this.bag = this.bag.filter((x) => x !== tr);
  }

  /**
   * nächstes Stück. byHand: Weiter-Taste – überspringt "Titel wiederholen" und fängt am Ende immer vorn an.
   * null = Liste zu Ende.
   */
  next(cur, byHand = false) {
    if (this.repeat === 'one' && !byHand && cur) return cur;
    const L = this.tracks();
    if (!L.length) return null;
    if (this.shuffle) {
      this.bag = this.bag.filter((x) => L.includes(x) && x !== cur);
      if (!this.bag.length) {
        if (this.dealt && this.repeat === 'off' && !byHand) return null;
        this.dealt = true;
        const rest = L.filter((x) => x !== cur);
        this.bag = (rest.length ? rest : L).map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      }
      return this.bag[0];
    }
    const k = L.indexOf(cur);
    if (k === L.length - 1 && this.repeat === 'off' && !byHand) return null;
    return L[(k + 1) % L.length];
  }

  /** vorheriges Stück: erst was wirklich lief, sonst der Vorgänger in der Liste */
  prev(cur) {
    if (this.past.at(-1) === cur) this.past.pop();
    const p = this.past.pop();
    if (p) return p;
    const L = this.tracks();
    if (!L.length) return cur;
    return L[(Math.max(0, L.indexOf(cur)) - 1 + L.length) % L.length];
  }

  toggleFav(title) {
    if (!this.fav.delete(title)) this.fav.add(title);
    return this.fav.has(title);
  }
}
