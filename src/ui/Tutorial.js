import { isAdventure } from '../adventure/Rules.js';
/**
 * Kurzes Einsteiger-Tutorial: wenige Schritte, die sich selbst abhaken, sobald der Spieler
 * das Gezeigte tut. Läuft nur für neue Spieler (Profil-Einstellung tutorial !== 'done')
 * und lässt sich in den Einstellungen ausschalten oder neu starten.
 */
const STEPS = [
  {
    id: 'look',
    title: 'Willkommen bei DEEPCORE!',
    text: 'Schau dich mit der <b>Maus</b> um und lauf mit <span class="key">W</span><span class="key">A</span><span class="key">S</span><span class="key">D</span>.',
    done: (t) => t.moved > 5,
  },
  {
    id: 'jump',
    title: 'Springen',
    text: 'Mit <span class="key">Leertaste</span> springst du – praktisch, um aus flachen Löchern zu kommen.',
    done: (t, g) => g.playerState.stats.jumps > t.start.jumps,
  },
  {
    id: 'dig',
    title: 'Graben',
    text: 'Ziele auf den Boden und <b>halte die linke Maustaste</b> gedrückt. Die Schaufel <span class="key">1</span> ist für Erde & Sand.',
    done: (t, g) => g.playerState.stats.blocksMined >= t.start.blocks + 3,
  },
  {
    id: 'bag',
    title: 'Dein Rucksack',
    text: 'Abgebautes landet im Rucksack (unten links). <span class="key">I</span> zeigt Inventar & Ausrüstung.',
    done: (t, g) => t.seen.inventory || t.stepTime > 14,
  },
  {
    id: 'sell',
    title: 'Verkaufen',
    text: 'Geh zur <b>Verkaufsstation</b> 💰 an der Basis und drück dort <span class="key">E</span>. <span class="key">H</span> bringt dich jederzeit zurück zur Basis.',
    done: (t, g) => g.playerState.stats.earned > t.start.earned,
  },
  {
    id: 'shop',
    title: 'Ausrüsten',
    text: 'Im <b>Shop</b> 🛒 (<span class="key">E</span> am Gebäude) gibt es Spitzhacken, Fackeln, Leitern und Upgrades.',
    done: (t) => t.seen.shop || t.stepTime > 25,
  },
  {
    id: 'quests',
    title: 'Los geht’s!',
    text: 'Oben links steht immer dein <b>nächster Auftrag</b>. Tiefer = wertvoller. <span class="key">F1</span> zeigt alle Tasten.',
    done: (t) => t.stepTime > 12,
  },
];

export class Tutorial {
  constructor(game) {
    this.game = game;
    this.el = document.getElementById('tutorial');
    const s = game.profile.settings;
    const ps = game.playerState;
    // Nur für Einsteiger: Profil hat es noch nie beendet und der Spieler hat kaum gegraben
    this.active = !isAdventure(game.state) && s.tutorial !== 'done' && s.tutorial !== 'off' && (s.tutorial === 'restart' || (ps.stats.blocksMined || 0) < 30);
    this.reset();
    this.render();
  }

  reset() {
    const ps = this.game.playerState;
    this.step = 0;
    this.stepTime = 0;
    this.moved = 0;
    this.seen = {};
    this.last = null;
    this.start = { jumps: ps.stats.jumps || 0, blocks: ps.stats.blocksMined || 0, earned: ps.stats.earned || 0 };
    this.t = 0;
  }

  restart() {
    this.game.updateSettings({ tutorial: 'restart' });
    this.active = true;
    this.reset();
    this.render();
  }

  disable() {
    this.active = false;
    this.game.updateSettings({ tutorial: 'off' });
    this.render();
  }

  update(dt) {
    if (!this.active) return;
    const g = this.game;
    const p = g.player.pos;
    if (this.last) this.moved += Math.hypot(p.x - this.last.x, p.z - this.last.z);
    this.last = { x: p.x, z: p.z };
    const key = g.ui.current?.key;
    if (key) this.seen[key] = true;
    if (g.ui.panelOpen) return;
    this.stepTime += dt;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.25;
    const st = STEPS[this.step];
    if (st && st.done(this, g)) {
      this.step++;
      this.stepTime = 0;
      g.sound.play('ui', 0.5);
      if (this.step >= STEPS.length) {
        this.active = false;
        g.updateSettings({ tutorial: 'done' });
      }
      this.render();
    }
  }

  render() {
    if (!this.el) return;
    const st = this.active ? STEPS[this.step] : null;
    this.el.classList.toggle('hidden', !st);
    if (!st) return;
    this.el.innerHTML = `<div class="tut-head"><span class="tut-step">Tutorial ${this.step + 1}/${STEPS.length}</span><b>${st.title}</b></div>
      <div class="tut-text">${st.text}</div>
      <div class="tut-dots">${STEPS.map((_, i) => `<i class="${i < this.step ? 'done' : i === this.step ? 'cur' : ''}"></i>`).join('')}</div>`;
  }

  dispose() {
    this.el?.classList.add('hidden');
  }
}

export const TUTORIAL_STEPS = STEPS.length;
