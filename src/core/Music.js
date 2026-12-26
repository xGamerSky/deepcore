/**
 * Spielmusik: "DEEPCORE – Original Soundtrack Collection" – 6 EPs × 6 Stücke und eine für den Abenteuermodus (music/Tracks.js).
 *
 * Alles wird live erzeugt: music/Compose.js schreibt das Stück (immer gleich für denselben Titel),
 * music/Arrange.js verteilt es auf die Instrumente, music/Synth.js macht den Klang. Durchkomponierte Stücke
 * (music/Scores.js) spielen stattdessen eine fertige Tonliste mit Aufnahmen echter Instrumente; bei ihnen zählt
 * `bar` Sekunden statt Takte. Diese Klasse ist
 * der Player: abspielen, anhalten, springen, nächstes/vorheriges Stück, Wiederholung und Zufall
 * (music/Playlist.js). Im Automatik-Betrieb richtet sich die EP nach dem Ort (Höhle, Tiefe, Basis,
 * Maschinenpark, Oberwelt, fremder Planet), mit einer Atempause zwischen zwei Stücken.
 */
import { Synth } from './music/Synth.js';
import { TRACKS, EPS } from './music/Tracks.js';
import { compose, GENRE } from './music/Compose.js';
import { setupMix, tick, finale } from './music/Arrange.js';
import { Playlist } from './music/Playlist.js';
import { scoreOf } from './music/Scores.js';
import { loadSamples } from './music/Samples.js';
import { setupStage, fire } from './music/Stage.js';

const rnd = (a, b) => a + Math.random() * (b - a);
/** Nachklang des Schlussakkords in Sekunden */
const TAIL = 4.5;

export class Music {
  constructor(sound, saved = null) {
    this.sound = sound;
    this.volume = 0.2; // wird von Game.applySettings überschrieben
    this.list = new Playlist(saved);
    this.playing = false; // Töne werden geplant
    this.paused = false; // vom Spieler angehalten
    this.rest = 8; // Pause bis zum nächsten Stück (s)
    this.plan = null;
    this.synth = null;
    this.analyser = null;
    this.bar = 0;
    this.st = 0;
    this.nextT = 0;
    this.prev = null;
    this.mismatch = 0;
    this.onTrack = null; // (track, ep) => void
    this.onChange = null; // Einstellungen des Players geändert → speichern
  }

  // ------------------------------------------------------------------ Zustand

  get now() {
    if (!this.plan || (!this.playing && !this.paused)) return null;
    const tr = this.plan.tr;
    return { title: tr.t, ep: EPS[tr.ep].name, epIndex: tr.ep };
  }

  /** Spielposition in Sekunden */
  get pos() {
    const p = this.plan;
    if (!p) return 0;
    if (p.score) return Math.max(0, Math.min(p.seconds, this.playing && this.sound.ctx ? this.sound.ctx.currentTime - this.t0 : this.bar));
    const at = (this.bar * p.spb + this.st) * p.sd;
    const ahead = this.playing && this.sound.ctx ? this.nextT - this.sound.ctx.currentTime : 0;
    return Math.max(0, Math.min(p.seconds, at - ahead));
  }

  get duration() {
    return this.plan?.seconds ?? 0;
  }

  /** Pegel der Frequenzbänder 0…1 für die Anzeige (out wird gefüllt) */
  levels(out) {
    if (!this.playing || !this.analyser) return out.fill(0);
    const d = (this._bins ??= new Uint8Array(this.analyser.frequencyBinCount));
    this.analyser.getByteFrequencyData(d);
    // Bänder nach Oktaven verteilt, hohe Töne angehoben
    const top = Math.min(d.length - 1, Math.floor((9000 / (this.sound.ctx.sampleRate / 2)) * d.length));
    for (let k = 0, a = 2; k < out.length; k++) {
      const b = Math.max(a + 1, Math.round(2 * Math.pow(top / 2, (k + 1) / out.length)));
      let m = 0;
      for (let i = a; i < b; i++) m = Math.max(m, d[i]);
      out[k] = Math.min(1, Math.pow(m / 255, 2.3) * (0.85 + (0.7 * k) / out.length));
      a = Math.min(b, top - 1);
    }
    return out;
  }

  _level() {
    return this.volume * 1.1;
  }

  setVolume(v) {
    this.volume = v;
    if (this.synth && this.playing) this.synth.master.gain.setTargetAtTime(this._level(), this.sound.ctx.currentTime, 0.1);
  }

  // ------------------------------------------------------------------ Bedienung

  _changed() {
    this.onChange?.(this.list.save());
  }

  toggle() {
    if (this.paused || !this.playing) this.resume();
    else this.pause();
  }

  pause() {
    this.paused = true;
    if (this.playing) this._halt(0.25);
  }

  resume() {
    this.paused = false;
    if (this.playing || this.loading) return;
    if (this.plan && !this.ended) this._run(this.plan, this.bar, 0.3);
    else this.next();
  }

  /** bestimmtes Stück spielen; list = Liste, in der es danach weitergeht */
  playTrack(title, list = this.list.list) {
    const tr = TRACKS.find((t) => t.t === title);
    if (!tr) return;
    this.list.auto = false;
    this.list.setList(list);
    this.list.newRound();
    this.paused = false;
    this._start(tr, 0.3);
    this._changed();
  }

  /** eine ganze Liste abspielen */
  playList(list) {
    this.list.setList(list);
    this.list.newRound();
    const L = this.list.tracks();
    if (L.length) this.playTrack((this.list.shuffle ? L[Math.floor(Math.random() * L.length)] : L[0]).t, list);
  }

  next() {
    this.paused = false;
    const cur = this.plan?.tr ?? null;
    const tr = this.list.auto ? this._pick(this.wantEps ?? [2]) : this.list.next(cur, true);
    if (tr) this._start(tr, 0.3);
  }

  /** Anfang des Stücks, kurz nach dem Start das vorherige */
  back() {
    this.paused = false;
    if (this.plan && this.pos > 4) return this.seek(0);
    const tr = this.list.prev(this.plan?.tr ?? null);
    if (tr) this._start(tr, 0.3);
  }

  /** springt an den Anfang des Takts bei sec Sekunden */
  seek(sec) {
    const p = this.plan;
    if (!p) return;
    const bar = p.score ? Math.max(0, Math.min(p.seconds - 1, sec)) : Math.max(0, Math.min(p.bars - 1, Math.round(sec / (p.spb * p.sd))));
    if (this.paused || this.loading) {
      this.bar = bar;
      this.st = 0;
      this.ended = false;
    } else this._run(p, bar, 0.12);
  }

  /** Musik richtet sich nach dem Ort */
  setAuto(on) {
    this.list.auto = !!on;
    this.mismatch = 0;
    this._changed();
  }

  setShuffle(on) {
    this.list.shuffle = !!on;
    this.list.newRound();
    this._changed();
  }

  setRepeat(r) {
    this.list.repeat = r;
    this._changed();
  }

  toggleFav(title) {
    const on = this.list.toggleFav(title);
    this._changed();
    return on;
  }

  /** zum Testen: Stück idx der EP ep sofort starten */
  play(ep, idx = 0) {
    const tr = TRACKS.filter((t) => t.ep === ep)[idx];
    if (tr) this._start(tr, 0.3);
  }

  // ------------------------------------------------------------------ Auswahl nach Ort

  /** EPs, die an diesem Ort passen (erste = bevorzugt) */
  static epsFor(info) {
    const under = info.cover >= 6;
    if (info.machines >= 3) return [1];
    if (under) return info.depth >= 1500 ? [4, 0] : info.machines >= 1 ? [0, 1] : [0];
    if (info.planet && info.planet !== 'terra') return [4, 2];
    if (info.nearHome) return info.rain ? [3, 5] : info.night ? [3] : [3, 2];
    if (info.rain) return [5, 2];
    return info.night ? [5, 3] : [2, 3];
  }

  /**
   * Abenteuermodus: Stücke für einen Ort. Endgegner und Überfälle haben ein eigenes Stück, das sofort einsetzt;
   * kleine Kämpfe unterwegs ändern die Musik nicht, sonst käme sie nie zur Ruhe.
   */
  static tracksFor(info) {
    if (!info.adv) return null;
    const own = TRACKS.filter((t) => t.at === info.adv);
    if (info.adv === 'boss') return own;
    const eps = info.adv === 'dungeon' ? [0] : info.adv === 'town' ? [3] : info.night || info.rain ? [5] : [2];
    // nachts und bei Regen klingt draußen nur die stille EP
    return [...(info.adv === 'wild' && eps[0] === 5 ? [] : own), ...TRACKS.filter((t) => eps.includes(t.ep) && t.t !== 'Last Stand at Dawn')];
  }

  /** passt das laufende Stück noch zum Ort? */
  _fits() {
    return this.wantTracks ? this.wantTracks.includes(this.plan.tr) : this.wantEps.includes(this.plan.tr.ep);
  }

  /** ein Stück der passenden EPs, das zuletzt nicht lief */
  _pick(eps) {
    if (this.wantTracks) {
      const L = this.wantTracks,
        heard = this.list.past.slice(-Math.min(6, L.length - 1) || this.list.past.length);
      // das Stück, das für diesen Ort geschrieben ist, zuerst
      const own = L.find((t) => t.at);
      if (own && !heard.includes(own)) return own;
      const fresh = L.filter((t) => !heard.includes(t));
      const from = fresh.length ? fresh : L;
      return from[Math.floor(Math.random() * from.length)];
    }
    const ep = eps.length > 1 && Math.random() < 0.35 ? eps[1 + Math.floor(Math.random() * (eps.length - 1))] : eps[0];
    const L = TRACKS.filter((t) => t.ep === ep && t !== this.plan?.tr);
    const heard = this.list.past.slice(-12);
    const fresh = L.filter((t) => !heard.includes(t));
    const from = fresh.length ? fresh : L;
    return from[Math.floor(Math.random() * from.length)];
  }

  // ------------------------------------------------------------------ Ablauf

  _start(tr, fadeIn = 2.5) {
    if (!this.sound.ctx) return;
    this.list.played(tr);
    const same = this.plan?.tr === tr;
    const score = same ? null : scoreOf(tr.t);
    this.loading = null;
    if (score) this._load(tr, score, fadeIn);
    else this._run(same ? this.plan : compose(tr), 0, fadeIn);
    this.onTrack?.(tr, EPS[tr.ep]);
  }

  /** Aufnahmen holen, dann spielen; ohne Aufnahmen läuft die erzeugte Fassung */
  async _load(tr, score, fadeIn) {
    this._halt(0.25);
    const plan = { tr, score, seconds: score.seconds, bars: 0 };
    this.plan = plan;
    this.bar = 0;
    this.ended = false;
    const job = (this.loading = {});
    let next = plan;
    try {
      plan.got = await loadSamples(score.events);
    } catch (err) {
      console.warn('Musik: Aufnahmen fehlen', err);
      next = compose(tr);
    }
    if (this.loading !== job) return; // inzwischen wurde etwas anderes gewählt
    this.loading = null;
    this.plan = next;
    if (!this.paused) this._run(next, next === plan ? this.bar : 0, fadeIn);
  }

  /** ab einem Takt spielen; jeder Start bekommt einen frischen Klangerzeuger, der alte klingt aus */
  _run(plan, bar, fadeIn) {
    const ctx = this.sound.ctx;
    if (!ctx) return;
    this._drop(0.25);
    this.plan = plan;
    const s = (this.synth = new Synth(ctx, plan.score ? 'stage' : GENRE[plan.tr.ep], this.out ?? ctx.destination));
    s.trim.gain.value = Math.pow(10, ((plan.score ? plan.score.trim : plan.tr.trim) || 0) / 20);
    if (!this.analyser || this.analyser.context !== ctx) {
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.72;
    }
    s.bus.connect(this.analyser);
    if (plan.score) this.stage = setupStage(s, plan.got, plan.score.channels);
    else setupMix(s, plan);
    this.bar = bar;
    this.st = 0;
    this.fresh = true;
    this.ended = false;
    this.prev = null;
    this.playing = true;
    this.nextT = ctx.currentTime + 0.12;
    if (plan.score) this._cue(bar);
    s.master.gain.setValueAtTime(0.0001, ctx.currentTime);
    s.master.gain.setTargetAtTime(this._level(), ctx.currentTime, Math.max(0.02, fadeIn / 3));
  }

  /** Klangerzeuger ausblenden und loslassen */
  _drop(fade) {
    const s = this.synth;
    if (!s) return;
    this.synth = null;
    s.dispose(fade);
  }

  /** Partitur ab sec Sekunden bereitlegen: was dort gerade liegt, setzt mitten im Ton ein */
  _cue(sec) {
    const E = this.plan.score.events;
    this.t0 = this.nextT - sec;
    this.k = E.findIndex((e) => e.t >= sec - 0.001);
    if (this.k < 0) this.k = E.length;
    for (let k = 0; k < this.k; k++) if (E[k].t + E[k].d > sec + 0.4) fire(this.stage, E[k], this.nextT, sec - E[k].t);
  }

  _schedulePart() {
    const now = this.sound.ctx.currentTime;
    const { events: E, seconds } = this.plan.score;
    for (; this.k < E.length && this.t0 + E[this.k].t < now + 0.45; this.k++) {
      const e = E[this.k],
        late = now - (this.t0 + e.t);
      // nach einem Ruckler: kurze Töne auslassen, lange mitten im Ton beginnen
      if (late < 0.03) fire(this.stage, e, Math.max(now, this.t0 + e.t));
      else if (e.d - late > 0.4) fire(this.stage, e, now + 0.02, late);
    }
    if (now < this.t0 + seconds) return;
    this.playing = false;
    this.ended = true;
    this.bar = seconds;
    this.rest = TAIL + (this.list.auto ? rnd(14, 32) : 0.6);
  }

  /** anhalten, Position (Taktanfang) bleibt */
  _halt(fade) {
    if (this.playing && this.plan?.score) this.bar = this.pos;
    this.playing = false;
    this.st = 0;
    this._drop(fade);
  }

  _schedule() {
    if (this.plan.score) return this._schedulePart();
    const ctx = this.sound.ctx;
    const p = this.plan;
    // nach einem Ruckler (Tab im Hintergrund) nicht alles nachholen
    if (this.nextT < ctx.currentTime - 0.2) {
      const miss = Math.ceil((ctx.currentTime - this.nextT) / p.sd);
      for (let k = 0; k < miss && this.playing; k++) this._advance();
      this.nextT = ctx.currentTime + 0.05;
    }
    while (this.playing && this.nextT < ctx.currentTime + 0.3) {
      this._tick(this.nextT);
      this.nextT += p.sd;
      this._advance();
    }
  }

  _advance() {
    const p = this.plan;
    if (++this.st < p.spb) return;
    this.st = 0;
    if (++this.bar < p.bars) return;
    // Schlussakkord klingt aus, danach Pause
    finale(this, this.nextT);
    this.playing = false;
    this.ended = true;
    this.rest = TAIL + (this.list.auto ? rnd(14, 32) : 0.6);
  }

  _tick(t) {
    const p = this.plan;
    let k = p.secs.length - 1;
    while (p.secs[k].start > this.bar) k--;
    const sec = p.secs[k];
    const bar = this.bar - sec.start;
    const next = p.secs[k + 1];
    const lastBar = bar === sec.bars - 1;
    // nach einem Sprung mitten in einen gehaltenen Akkord: Rest des Akkords sofort anspielen
    let hold = this.st === 0 ? sec.hold[bar] : 0;
    if (this.fresh && !hold) {
      let b = bar;
      while (b > 0 && !sec.hold[b]) b--;
      hold = b + sec.hold[b] - bar;
    }
    this.fresh = false;
    tick(this, {
      t,
      st: this.st,
      sec,
      lv: sec.lv,
      ch: sec.chords[bar],
      hold,
      bar,
      gbar: this.bar,
      lastBar,
      rise: lastBar && !!next && next.lv > sec.lv,
      arc: 0.92 + 0.13 * Math.sin((Math.PI * (bar + 0.5)) / sec.bars),
    });
  }

  /** jeden Frame. info: {cover, depth, night, planet, machines, nearHome} */
  update(dt, info) {
    const ctx = this.sound.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.wantEps = Music.epsFor(info);
    this.wantTracks = Music.tracksFor(info);
    const boss = info.adv === 'boss';
    if (this.paused || this.loading) return;
    if (this.volume <= 0.001) {
      if (this.playing) this._halt(0.5);
      return;
    }
    if (this.playing) {
      // deutlicher Ortswechsel: wenn die laufende EP einige Sekunden nicht mehr passt, sanft wechseln
      if (this.list.auto && !this._fits()) {
        this.mismatch += dt;
        if (this.mismatch > (boss ? 0.3 : 6)) {
          this._halt(boss ? 1.2 : 4);
          this.ended = true;
          this.rest = boss ? 0.2 : rnd(5, 9);
          this.mismatch = 0;
          return;
        }
      } else this.mismatch = 0;
      this._schedule();
      return;
    }
    // stumm geschaltet und wieder laut: an derselben Stelle weiter
    if (this.plan && !this.ended) return this._run(this.plan, this.bar, 0.6);
    this.rest -= dt;
    if (boss && this.list.auto) this.rest = Math.min(this.rest, 0.2);
    if (this.rest > 0) return;
    const cur = this.plan?.tr ?? null;
    const tr = this.list.auto ? this._pick(this.wantEps) : this.list.next(cur);
    if (tr) this._start(tr, this.list.auto && !boss ? 2.5 : 0.5);
    else this.paused = true; // Liste zu Ende
  }

  dispose() {
    this.loading = null;
    this.playing = false;
    this._drop(0.6);
    this.plan = null;
  }
}

export { TRACKS, EPS };
