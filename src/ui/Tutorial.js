import { isAdventure } from '../adventure/Rules.js';
import { keyFor, keyLabel } from '../core/KeyBindings.js';
import { escapeHtml } from '../core/util.js';
/**
 * Kurzes Einsteiger-Tutorial: wenige Schritte, die sich selbst abhaken, sobald der Spieler
 * das Gezeigte tut. Läuft nur für neue Spieler (Profil-Einstellung tutorial !== 'done')
 * und lässt sich in den Einstellungen ausschalten oder neu starten. Der Abenteuermodus hat eigene Schritte
 * und merkt sie sich getrennt (tutorialAdv).
 */
/** Tasten stehen als {Aktion} im Text und zeigen die eigene Belegung */
const STEPS = [
  {
    id: 'look',
    title: 'Willkommen bei DEEPCORE!',
    text: 'Schau dich mit der <b>Maus</b> um und lauf mit {forward}{left}{back}{right}.',
    done: (t) => t.moved > 5,
  },
  {
    id: 'jump',
    title: 'Springen',
    text: 'Mit {jump} springst du – praktisch, um aus flachen Löchern zu kommen.',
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
    text: 'Abgebautes landet im Rucksack (unten links). {inventory} zeigt Inventar & Ausrüstung.',
    done: (t, g) => t.seen.inventory || t.stepTime > 14,
  },
  {
    id: 'sell',
    title: 'Verkaufen',
    text: 'Geh zur <b>Verkaufsstation</b> 💰 an der Basis und drück dort {interact}. {home} bringt dich jederzeit zurück zur Basis.',
    done: (t, g) => g.playerState.stats.earned > t.start.earned,
  },
  {
    id: 'shop',
    title: 'Ausrüsten',
    text: 'Im <b>Shop</b> 🛒 ({interact} am Gebäude) gibt es Spitzhacken, Fackeln, Leitern und Upgrades.',
    done: (t) => t.seen.shop || t.stepTime > 25,
  },
  {
    id: 'quests',
    title: 'Los geht’s!',
    text: 'Oben links steht immer dein <b>nächster Auftrag</b>. Tiefer = wertvoller. <span class="key">F1</span> zeigt alle Tasten.',
    done: (t) => t.stepTime > 12,
  },
];

/** Abenteuermodus */
export const ADV_STEPS = [
  {
    id: 'look',
    title: 'Willkommen, Held!',
    text: 'In der Siedlung bist du sicher. Schau dich mit der <b>Maus</b> um und lauf mit {forward}{left}{back}{right}.',
    done: (t) => t.moved > 8,
  },
  {
    id: 'talk',
    title: 'Der erste Auftrag',
    text: 'Wer ein <b>!</b> über dem Kopf trägt, braucht Hilfe. Geh hin, drück {interact} und nimm den Auftrag an.',
    done: (t, g) => g.adventure.hero.quests.length > 0 || g.adventure.hero.done > t.start.done,
  },
  {
    id: 'gear',
    title: 'Deine Ausrüstung',
    text: '{hero} öffnet dein Heldenfenster. Was du findest oder kaufst, ziehst du dort auf deine Figur.',
    done: (t) => t.seen.hero || t.stepTime > 25,
  },
  {
    id: 'fight',
    title: 'Kämpfen',
    text: 'Draußen vor der Siedlung warten Monster. Die <b>linke Maustaste</b> greift an, die <b>rechte</b> ist dein Spezialangriff.',
    done: (t, g) => g.adventure.hero.kills > t.start.kills + 1,
  },
  {
    id: 'dodge',
    title: 'Ausweichen',
    text: 'Holt ein Gegner aus, setzt er dir nach. Mit {dodge} rollst du im letzten Moment weg, auch aus roten Flächen am Boden. Das kostet viel Ausdauer.',
    done: (t, g) => t.stepTime > 25 || g.adventure.time - g.adventure.dodgeAt < 1,
  },
  {
    id: 'heal',
    title: 'Gesund bleiben',
    text: '{area} trinkt einen Heiltrank. Früchte, Pilze und Fleisch hebst du mit {interact} auf und kochst sie am Lagerfeuer.',
    done: (t) => t.stepTime > 16,
  },
  {
    id: 'way',
    title: 'Dein Weg',
    text: 'Das Zeichen im Bild führt dich zum nächsten Ziel, {path} wechselt den Auftrag. {achievements} zeigt alle Aufträge und die Geschichte.',
    done: (t) => t.seen.quests || t.stepTime > 18,
  },
  {
    id: 'end',
    title: 'Dein Abenteuer beginnt',
    text: 'Jedes Level bringt einen Punkt für deine Fähigkeiten, {finds} öffnet den Baum. {map} zeigt die Karte, <span class="key">F1</span> alle Tasten.',
    done: (t) => t.stepTime > 14,
  },
];

export class Tutorial {
  constructor(game) {
    this.game = game;
    this.el = document.getElementById('tutorial');
    const s = game.profile.settings;
    const ps = game.playerState;
    this.adv = isAdventure(game.state);
    this.steps = this.adv ? ADV_STEPS : STEPS;
    this.key = this.adv ? 'tutorialAdv' : 'tutorial';
    // Nur für Einsteiger: Profil hat es noch nie beendet und der Spieler hat kaum gegraben oder noch keinen Auftrag erledigt
    const mode = s[this.key],
      want = mode !== 'done' && mode !== 'off';
    this.active = want && !this.adv && (mode === 'restart' || (ps.stats.blocksMined || 0) < 30);
    // der Held steht erst später fest, beim Mitspieler nach der ersten Nachricht des Hosts
    this.wait = want && this.adv ? 3 : 0;
    this.reset();
    this.render();
  }

  reset() {
    const ps = this.game.playerState,
      h = this.game.adventure?.hero;
    this.step = 0;
    this.stepTime = 0;
    this.moved = 0;
    this.seen = {};
    this.last = null;
    this.start = { jumps: ps.stats.jumps || 0, blocks: ps.stats.blocksMined || 0, earned: ps.stats.earned || 0, kills: h?.kills || 0, done: h?.done || 0 };
    this.t = 0;
  }

  restart() {
    this.wait = 0;
    this.game.updateSettings({ [this.key]: 'restart' });
    this.active = true;
    this.reset();
    this.render();
  }

  disable() {
    this.wait = 0;
    this.active = false;
    this.game.updateSettings({ [this.key]: 'off' });
    this.render();
  }

  update(dt) {
    const g = this.game;
    if (this.wait > 0 && (this.wait -= dt) <= 0) {
      const h = g.adventure.hero;
      this.active = g.profile.settings[this.key] === 'restart' || (!h.done && h.level < 3);
      this.reset();
      this.render();
    }
    if (!this.active) return;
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
    const st = this.steps[this.step];
    if (st && st.done(this, g)) {
      this.step++;
      this.stepTime = 0;
      g.sound.play('ui', 0.5);
      if (this.step >= this.steps.length) {
        this.active = false;
        g.updateSettings({ [this.key]: 'done' });
      }
      this.render();
    }
  }

  render() {
    if (!this.el) return;
    const st = this.active ? this.steps[this.step] : null;
    this.el.classList.toggle('hidden', !st);
    if (!st) return;
    this.el.innerHTML = `<div class="tut-head"><span class="tut-step">Tutorial ${this.step + 1}/${this.steps.length}</span><b>${st.title}</b></div>
      <div class="tut-text">${st.text.replace(/\{(\w+)\}/g, (_, id) => `<span class="key">${escapeHtml(keyLabel(keyFor(this.game.profile.settings.keys, id)))}</span>`)}</div>
      <div class="tut-dots">${this.steps.map((_, i) => `<i class="${i < this.step ? 'done' : i === this.step ? 'cur' : ''}"></i>`).join('')}</div>`;
  }

  dispose() {
    this.el?.classList.add('hidden');
  }
}

export const TUTORIAL_STEPS = STEPS.length;
