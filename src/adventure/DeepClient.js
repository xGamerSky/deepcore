/** Dungeons auf der Seite des Spielers, Teil 2: Runensteine, lose Mauer, Truhen der Nebenräume, Blutstein und das Bild der Fallen. */
import { MeshBuilder, Color3 } from '../core/babylon.js';
import { RUNES } from './world/DeepDungeons.js';
import { BACK } from './Extras.js';

const REACH = 3.2;
/** Fallen: Farbe der Zacken bzw. Flammen, Funken, Anzahl */
const TRAPS = {
  spike: { color: '#b9b2a4', spark: '#e8dcc0', n: 9, high: 1.5 },
  thorn: { color: '#5f8a34', spark: '#c8ff7a', n: 11, high: 1.7 },
  ice: { color: '#8fdcff', spark: '#d8f4ff', n: 9, high: 1.7, glow: true },
  dark: { color: '#5a2f9a', spark: '#b98aff', n: 9, high: 1.6, glow: true },
  fire: { color: '#ff7a2a', spark: '#ffd060', n: 11, high: 2.3, glow: true },
  sun: { color: '#ffc23a', spark: '#fff0a8', n: 9, high: 1.9, glow: true },
  soul: { color: '#37e0a8', spark: '#b8ffe4', n: 10, high: 2.1, glow: true },
  tide: { color: '#3aa8ff', spark: '#c8f0ff', n: 10, high: 1.8, glow: true },
  bolt: { color: '#bfe6ff', spark: '#fff08a', n: 7, high: 3, glow: true },
  void: { color: '#a03aff', spark: '#ff9af0', n: 10, high: 2, glow: true },
};
/** Stimmung je Dungeon: Grundlicht, dessen Farbe, Dunst */
const mood = (light, col, fog, density) => ({ light, col: Color3.FromHexString(col), fog: Color3.FromHexString(fog), density });
const MOODS = {
  maze: mood(0.42, '#ffdfae', '#2a1c0e', 0.024),
  garden: mood(0.46, '#d2f0b4', '#122212', 0.022),
  frost: mood(0.5, '#c4e6ff', '#0f2c48', 0.02),
  shadow: mood(0.4, '#cdb6ff', '#170d2a', 0.022),
  ember: mood(0.56, '#ffb98a', '#2c0f06', 0.02),
  tomb: mood(0.46, '#ffe3a6', '#2c2008', 0.02),
  crypt: mood(0.42, '#bff0dc', '#08221c', 0.023),
  abyss: mood(0.48, '#b4e0ff', '#06263a', 0.024),
  storm: mood(0.46, '#d6e6ff', '#141c2c', 0.02),
  void: mood(0.44, '#dcc0ff', '#16062a', 0.02),
  spider: mood(0.36, '#e6ecd2', '#12160f', 0.024),
  fungus: mood(0.42, '#cdeee0', '#12222a', 0.022),
  goblin: mood(0.36, '#ffd9a0', '#1a120a', 0.022),
  orc: mood(0.38, '#ffc49a', '#20100a', 0.022),
  rune: mood(0.42, '#cfd6ff', '#10142c', 0.02),
  mine_shaft: mood(0.34, '#ffdcb0', '#18120c', 0.024),
  mine_crystal: mood(0.4, '#c8dcff', '#0c1626', 0.022),
  mine_ember: mood(0.42, '#ffb98a', '#260e06', 0.022),
  mine_hollow: mood(0.36, '#b8f4dc', '#06201a', 0.024),
};
const PLAIN = mood(0.36, '#ffe2bd', '#14110f', 0.022);
const E = '<span class="key">E</span>';

export class DeepClient {
  constructor(town) {
    this.w = town;
    this.c = town.c;
    this.g = town.g;
    this.hard = new Set();
    this.empty = new Map(); // Geheimkammern, die man geleert hat: key -> bis wann (ms)
    this.spikes = [];
  }
  send(t, o) {
    return () => this.g.net.sendToHost({ t, ...o });
  }

  interaction(p) {
    const s = this.w.sites.dungeonAt(p.x, p.y, p.z),
      d = s?.dungeon;
    if (!d) return null;
    const yaw = this.g.player.yaw,
      near = (q, r = REACH, front = 0.35) => {
        const D = Math.hypot(q.x - p.x, q.z - p.z);
        return D < r && Math.abs(q.y - p.y) < 2.6 && (D < 0.8 || Math.cos(Math.atan2(q.x - p.x, q.z - p.z) - yaw) > front);
      };
    if (near(d.altar)) {
      if (this.g.state.meta.dungeons?.[s.key]) return { kind: 'info', label: 'Blutstein · der Dungeon ist gerade leer' };
      return { kind: 'site', label: `${E}Schweren Modus ${this.hard.has(s.key) ? 'ausschalten' : 'einschalten'} 💀`, act: this.send('hHard') };
    }
    const q = d.deep,
      full = (k) => !(this.empty.get(k) > Date.now()),
      i = d.finds.findIndex((o) => near(o));
    if (i >= 0 && full(`${s.key}#${i}`)) return { kind: 'site', label: `${E}Truhe öffnen`, act: this.send('hFind', { i }) };
    const get = (x, y, z) => this.g.state.world.getBlock(x, y, z);
    if (q.gate.length && get(...q.gate[0])) {
      const i = q.runes.findIndex((o) => near(o));
      if (i >= 0) return { kind: 'site', label: `${E}Runenstein berühren (${RUNES[q.runes[i].c].name})`, act: this.send('hRune', { i }) };
      if (near(q.gateAt, 4.2)) return { kind: 'info', label: 'Verschlossen: Berühre die Runensteine in der Reihenfolge über dem Tor' };
    }
    if (!q.hoard) return null;
    if (near(q.looseAt, 2.6, 0.7) && get(...q.loose[0])) return { kind: 'site', label: `${E}Lose Mauer eindrücken`, act: this.send('hHoard') };
    if (near(q.hoard) && full(s.key)) return { kind: 'site', label: `${E}Versteckte Truhe öffnen`, act: this.send('hHoard') };
    return null;
  }

  /** Nachrichten { t: 'crypt', op } */
  handle(msg) {
    const g = this.g;
    if (msg.op === 'state') this.hard = new Set(msg.hard || []);
    else if (msg.op === 'gate') {
      this.c.ui.banner('Das Tor ist offen', 'Dahinter wartet der Endgegner', 'good');
      g.sound.play('fanfare');
    } else if (msg.op === 'rune') this.c.ui.float('Falsche Rune! Alle erlöschen', 'warn');
    else if (msg.op === 'hoard' || msg.op === 'find') {
      const p = g.player.pos,
        k = this.w.sites.dungeonAt(p.x, p.y, p.z)?.key,
        find = msg.op === 'find';
      this.empty.set(find ? `${k}#${msg.i}` : k, Date.now() + BACK);
      this.w.ui.reward(find ? 'Truhe gefunden' : 'Geheimkammer', msg);
    }
  }

  onFx([k, x, y, z, a, b]) {
    const fx = this.g.effects,
      near = this.c.near(x, z);
    if (k === 'trap') this.snap(x, y, z, a, TRAPS[b] || TRAPS.spike, near);
    else if (k === 'rune') {
      fx.burst(x, y + 1.4, z, a, b ? 22 : 10, 0.9);
      this.c.sfx(b ? 'magic' : 'clang', near);
    } else if (k === 'gate') {
      for (let i = 0; i < 6; i++) fx.burst(x, y + i * 0.6, z + (i % 3) - 1, i & 1 ? '#a89a86' : '#6b6258', 5, 0.8);
      this.c.sfx('slam', near);
      this.c.kick = Math.max(this.c.kick || 0, near * 0.04);
    } else return false;
    return true;
  }

  /** Zacken schießen aus dem Boden und verschwinden wieder */
  snap(x, y, z, r, T, near) {
    if (near < 0.05) return;
    const m = this.w.mat(T.color, 1, !!T.glow);
    for (let i = 0; i < T.n; i++) {
      const a = (i / (T.n - 1)) * 6.283,
        d = i ? r * (i & 1 ? 0.8 : 0.45) : 0,
        h = T.high * (i ? 0.65 + ((i * 7) % 5) * 0.09 : 1),
        s = MeshBuilder.CreateCylinder('trap', { diameterTop: 0, diameterBottom: T === TRAPS.fire ? 0.5 : 0.3, height: h, tessellation: 4 }, this.g.scene);
      s.material = m;
      s.isPickable = false;
      s.position.set(x + Math.sin(a) * d, y - h, z + Math.cos(a) * d);
      s.rotation.set(Math.cos(a) * d * 0.12, a, -Math.sin(a) * d * 0.12);
      this.spikes.push({ s, y, h, t: 0 });
    }
    for (let i = 0; i < 6; i++) this.g.effects.burst(x + Math.sin(i) * r * 0.6, y + 0.4, z + Math.cos(i) * r * 0.6, T.spark, 2, 0.5);
    this.c.sfx(T === TRAPS.fire ? 'dash' : 'clang', near * 0.5);
  }
  update(dt) {
    const p = this.g.player.pos,
      s = this.w.sites.dungeonAt(p.x, p.y, p.z);
    this.g.sceneManager.mood = s && p.y < s.y - 6 ? MOODS[s.dungeon.theme] || PLAIN : null;
    this.spikes = this.spikes.filter((o) => {
      o.t += dt;
      if (o.t > 0.75) {
        o.s.dispose();
        return false;
      }
      const up = Math.min(1, o.t / 0.07) * (1 - Math.max(0, (o.t - 0.4) / 0.35));
      o.s.position.y = o.y - o.h / 2 + o.h * up;
      return true;
    });
  }
  dispose() {
    this.g.sceneManager.mood = null;
    for (const o of this.spikes) o.s.dispose();
  }
}
