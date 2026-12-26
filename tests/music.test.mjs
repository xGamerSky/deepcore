/** Musik: Komposition, Aufbau der Stücke und Reihenfolge im Player */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, EPS, SCALES, trackSeconds } from '../src/core/music/Tracks.js';
import { compose, RANGE, CYC, mod } from '../src/core/music/Compose.js';
import { Playlist, playerSettings } from '../src/core/music/Playlist.js';
import { Music } from '../src/core/Music.js';
import { existsSync } from 'node:fs';
import { SCORES, scoreOf } from '../src/core/music/Scores.js';
import { FILES, pick } from '../src/core/music/Samples.js';

const plans = TRACKS.map(compose);
const line = (m, p = 'p2') => m[p].flat();

test('6 EPs mit je 6 Stücken und eine mit 4 für das Abenteuer, 2 bis 5 Minuten lang, vollständig besetzt', () => {
  EPS.forEach((_, ep) => assert.equal(TRACKS.filter((t) => t.ep === ep).length, EPS[ep].key === 'adventure' ? 4 : 6));
  for (const t of TRACKS) {
    const s = trackSeconds(t);
    assert.ok(s >= 115 && s <= 300, `${t.t}: ${s}`);
    assert.ok(SCALES[t.mode] && RANGE[t.lead] && RANGE[t.cnt] && t.pad && t.comp, t.t);
    assert.ok(Math.abs(t.trim) <= 12 && Math.abs(t.leadDb) <= 7, t.t);
  }
});

test('Dasselbe Stück klingt immer gleich', () => {
  for (const [k, t] of TRACKS.entries()) assert.deepEqual(compose(t).mel, plans[k].mel, t.t);
});

test('Melodien sind singbar: Umfang, Schritte, keine wilden Sprünge', () => {
  for (const p of plans) {
    const [lo, hi] = RANGE[p.lead];
    for (const [s, m] of Object.entries(p.mel)) {
      const where = `${p.tr.t} ${s}`;
      assert.equal(m.p1.length, CYC, where);
      const L = line(m);
      let steps = 0;
      L.forEach((n, k) => {
        assert.ok(n.n >= lo - 1 && n.n <= hi + 1, `${where}: Ton ${n.n}`);
        if (!k) return;
        const d = Math.abs(n.i - L[k - 1].i);
        steps += d === 1;
        assert.ok(d <= 7, `${where}: Sprung ${d}`);
      });
      assert.ok(steps / (L.length - 1) >= 0.2, `${where}: Schritte ${steps}/${L.length}`);
      assert.ok(Math.max(...L.map((n) => n.i)) - Math.min(...L.map((n) => n.i)) >= 3, where);
    }
  }
});

test('Schwere Taktzeiten liegen auf Akkordtönen', () => {
  let heavy = 0,
    ok = 0;
  for (const p of plans)
    for (const m of Object.values(p.mel))
      m.p2.forEach((bar, b) =>
        bar.forEach((n) => {
          if (n.st % (p.spb / 2)) return;
          heavy++;
          ok += m.c2[b].pcs.includes(mod(n.n, 12)) ? 1 : 0;
        }),
      );
  assert.ok(ok / heavy > 0.95, `${ok}/${heavy}`);
});

test('Ruhige, orchestrale und Folk-Stücke schließen auf dem Grundton', () => {
  for (const p of plans) if (['ambient', 'orchestral', 'folk', 'elegy'].includes(p.genre)) for (const [s, m] of Object.entries(p.mel)) assert.equal(mod(line(m).at(-1).n - p.tr.key, 12), 0, `${p.tr.t} ${s}`);
});

test('Die sechs Stücke einer EP haben eigene Rhythmen und Melodien', () => {
  EPS.forEach((ep, e) => {
    const P = plans.filter((p) => p.tr.ep === e);
    const rhythm = new Set(P.map((p) => p.mel.A.p1.slice(0, 2).map((b) => b.map((n) => `${n.st}:${n.len}`).join()).join('|')));
    const shape = new Set(P.map((p) => line(p.mel.A, 'p1').map((n, k, a) => (k ? n.i - a[k - 1].i : 0)).join()));
    assert.ok(rhythm.size >= P.length - 1, `${ep.name}: ${rhythm.size} Rhythmen`);
    assert.equal(shape.size, P.length, ep.name);
  });
});

test('Jeder Takt hat Akkord, Melodieplatz und lückenlose Haltedauern', () => {
  for (const p of plans)
    for (const s of p.secs) {
      assert.equal(s.chords.length, s.bars);
      assert.equal(s.mel.length, s.bars);
      assert.ok(s.chords.every((c) => c.notes?.length >= 3), p.tr.t);
      let b = 0;
      while (b < s.bars) {
        assert.ok(s.hold[b] > 0, `${p.tr.t} ${s.s} Takt ${b}`);
        for (let k = 1; k < s.hold[b]; k++) assert.equal(s.hold[b + k], 0);
        b += s.hold[b];
      }
      assert.equal(b, s.bars, p.tr.t);
    }
});

test('Reihenfolge: Liste, Wiederholung und Ende', () => {
  const l = new Playlist({ auto: false, list: 2, repeat: 'off' });
  const L = l.tracks();
  assert.equal(L.length, 6);
  assert.equal(l.next(L[0]), L[1]);
  assert.equal(l.next(L[5]), null);
  assert.equal(l.next(L[5], true), L[0]);
  l.repeat = 'all';
  assert.equal(l.next(L[5]), L[0]);
  l.repeat = 'one';
  assert.equal(l.next(L[3]), L[3]);
  assert.equal(l.next(L[3], true), L[4]);
});

test('Zufall spielt jedes Stück einmal, bevor sich eines wiederholt', () => {
  const l = new Playlist({ auto: false, list: 'all', shuffle: true, repeat: 'off' });
  let cur = TRACKS[7];
  l.played(cur);
  const heard = [cur];
  for (;;) {
    const n = l.next(cur);
    if (!n) break;
    l.played(n);
    heard.push((cur = n));
    assert.ok(heard.length <= TRACKS.length);
  }
  assert.equal(new Set(heard).size, TRACKS.length);
});

test('Zurück geht den gehörten Weg, Favoriten und Einstellungen bleiben erhalten', () => {
  const l = new Playlist(null);
  assert.ok(l.auto);
  for (const k of [4, 9, 2]) l.played(TRACKS[k]);
  assert.equal(l.prev(TRACKS[2]), TRACKS[9]);
  l.toggleFav(TRACKS[1].t);
  l.toggleFav(TRACKS[8].t);
  l.setList('fav');
  const again = new Playlist(JSON.parse(JSON.stringify(l.save())));
  assert.deepEqual(again.tracks(), [TRACKS[1], TRACKS[8]]);
  assert.deepEqual(new Playlist({ list: 99, repeat: 'x', fav: ['gibt es nicht'] }).save(), { auto: true, list: 'all', shuffle: false, repeat: 'all', fav: [] });
  // frühere Auswahl einer festen EP
  assert.deepEqual(playerSettings({ soundtrack: 3 }), { auto: false, list: 3, shuffle: true, repeat: 'all' });
  assert.equal(playerSettings({ soundtrack: 'auto' }), null);
});

test('Automatik wählt die Musik nach dem Ort', () => {
  const at = (o) => Music.epsFor({ cover: 0, depth: 0, night: false, planet: 'terra', machines: 0, nearHome: false, ...o })[0];
  assert.equal(at({}), 2);
  assert.equal(at({ nearHome: true }), 3);
  assert.equal(at({ cover: 20, depth: 60 }), 0);
  assert.equal(at({ cover: 20, depth: 4000 }), 4);
  assert.equal(at({ machines: 5 }), 1);
  assert.equal(at({ planet: 'ignis' }), 4);
  assert.equal(at({ night: true }), 5);
  assert.equal(at({ rain: true }), 5);
  assert.equal(at({ rain: true, nearHome: true }), 3);
});

test('Abenteuer: jeder Ort hat sein eigenes Stück, der Endgegner nur dieses', () => {
  const at = (adv, o = {}) => Music.tracksFor({ adv, night: false, rain: false, ...o });
  assert.equal(at(null), null);
  for (const p of ['town', 'wild', 'dungeon']) {
    assert.equal(at(p)[0].at, p);
    assert.ok(at(p).length >= 7 && at(p).every((t) => !t.at || t.at === p));
  }
  assert.deepEqual(at('boss').map((t) => t.t), ['Crown of Embers']);
  const night = at('wild', { night: true });
  assert.ok(night.length >= 4 && night.every((t) => t.ep === 5) && !night.some((t) => t.t === 'Last Stand at Dawn'));
  // das eigene Stück zuerst, danach Abwechslung, ohne sich gleich zu wiederholen
  const m = new Music({});
  m.wantTracks = at('town');
  const heard = [];
  for (let k = 0; k < 14; k++) {
    const t = m._pick([3]);
    m.list.played(t);
    heard.push(t);
  }
  assert.equal(heard[0].at, 'town');
  assert.equal(new Set(heard).size, 7);
  heard.forEach((t, k) => k && assert.notEqual(t, heard[k - 1]));
});

test('Japanische Stücke bleiben in ihrer Fünftonleiter', () => {
  const P = plans.filter((p) => p.tr.penta);
  assert.equal(P.length, 5);
  for (const p of P) {
    const L = Object.values(p.mel).flatMap((m) => [...m.p1.flat(), ...m.p2.flat()]);
    const out = L.filter((n) => !p.tr.penta.includes(mod(n.i, 7))).length;
    assert.ok(out / L.length < 0.15, `${p.tr.t}: ${out}/${L.length}`);
  }
});

test('Durchkomponierte Stücke: gültige Töne, passende Länge, immer gleich', () => {
  for (const [title, write] of Object.entries(SCORES)) {
    const tr = TRACKS.find((t) => t.t === title);
    const sc = scoreOf(title);
    assert.ok(Math.abs(tr.secs - sc.seconds) <= 1, `${title}: ${sc.seconds}`);
    assert.deepEqual(write().events, sc.events, title);
    let last = 0;
    for (const e of sc.events) {
      assert.ok(e.t >= last && e.d > 0 && e.v > 0 && e.v <= 1, `${title}: ${JSON.stringify(e)}`);
      last = e.t;
      if (typeof e.n === 'number') assert.ok(Number.isFinite(e.n) && e.n >= 0 && e.n < 110, `${title}: ${JSON.stringify(e)}`);
      if (!FILES[e.i]) continue;
      const p = pick(e.i, e.n, e.v);
      assert.ok(p, `${title}: ${e.i} ${e.n}`);
      // nicht weiter als eine große Terz von der Aufnahme weg, sonst klingt sie künstlich
      if (!['timp', 'timpr'].includes(e.i)) assert.ok(p.rate > 0.78 && p.rate < 1.28, `${title}: ${e.i} ${e.n} → ${p.id} × ${p.rate.toFixed(2)}`);
      assert.ok(existsSync(new URL(`../public/assets/music/${p.id}.m4a`, import.meta.url)), p.id);
    }
  }
});

test('Durchkomponierte Stücke entwickeln sich: Tempo, Besetzung und Lautstärke wechseln', () => {
  for (const title of Object.keys(SCORES)) {
    const { events, marks, seconds } = scoreOf(title);
    assert.ok(marks.length >= 6, title);
    const parts = marks.map((m, k) => {
      const end = marks[k + 1]?.t ?? seconds;
      const E = events.filter((e) => e.t >= m.t && e.t < end);
      return { cast: [...new Set(E.map((e) => e.i))].sort().join(), force: E.reduce((a, e) => a + e.v * e.v * Math.min(e.d, 4), 0) / (end - m.t) };
    });
    assert.ok(new Set(parts.map((p) => p.cast)).size >= 5, `${title}: Besetzung`);
    const F = parts.map((p) => p.force);
    assert.ok(Math.max(...F) > 6 * Math.min(...F), `${title}: ${F.map((f) => f.toFixed(1))}`);
  }
});

test('Durchkomponierte Stücke haben verschiedene Spannungsbögen', () => {
  const N = 16;
  const curves = Object.keys(SCORES).map((title) => {
    const { events, seconds } = scoreOf(title);
    // Klangmasse in 16 gleich langen Abschnitten, geglättet
    const raw = Array.from({ length: N }, (_, k) => {
      const a = (k * seconds) / N,
        b = ((k + 1) * seconds) / N;
      return Math.log(1 + events.reduce((x, e) => x + e.v * e.v * Math.max(0, Math.min(b, e.t + e.d) - Math.max(a, e.t)), 0));
    });
    const c = raw.map((x, k) => (x + (raw[k - 1] ?? x) + (raw[k + 1] ?? x)) / 3);
    const mean = c.reduce((x, y) => x + y) / N;
    const z = c.map((x) => x - mean);
    const len = Math.hypot(...z);
    return { title, z: z.map((x) => x / len) };
  });
  curves.forEach((a, i) =>
    curves.slice(i + 1).forEach((b) => {
      const same = a.z.reduce((x, y, k) => x + y * b.z[k], 0);
      assert.ok(same < 0.5, `${a.title} / ${b.title}: Verlauf zu ähnlich (${same.toFixed(2)})`);
    }),
  );
});
