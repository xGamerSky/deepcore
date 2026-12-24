/**
 * Automatische Auflösung: Schafft der Rechner die Bildrate nicht, wird nur das 3D-Bild etwas gröber gezeichnet
 * (Schrift und Fenster bleiben scharf). Ist wieder Luft, geht es schrittweise zurück.
 *
 * Ob Luft ist, lässt sich nicht messen, weil die Bildrate am Monitor endet. Deshalb wird es ab und zu probiert;
 * geht es schief, dauert es bis zum nächsten Versuch jedes Mal länger, sonst würde das Bild ständig wechseln.
 */
/** Vergröberung je Stufe: 1 = volle Auflösung */
export const STEPS = [1, 1.15, 1.32, 1.52, 1.75];
/** Bildzeit in ms, ab der es zu langsam (unter 50 FPS) bzw. flüssig (über 56 FPS) ist */
const SLOW = 20;
const SMOOTH = 17.8;
const FIRST_TRY = 8;
const LAST_TRY = 120;

export class AutoScale {
  constructor() {
    this.reset();
  }

  reset() {
    this.step = 0;
    this.slow = 0;
    this.calm = 0;
    this.wait = FIRST_TRY;
    this.tried = false;
    this.ms = 16.7;
  }

  get factor() {
    return STEPS[this.step];
  }

  /**
   * @param {number} ms  Zeit seit dem letzten Bild
   * @returns {boolean} true = die Auflösung hat sich geändert
   */
  update(ms) {
    if (!(ms > 0) || ms > 250) return false; // Ladepause oder Fenster war verdeckt
    this.ms += (ms - this.ms) * 0.08;
    const s = ms / 1000;
    this.slow = this.ms > SLOW ? this.slow + s : 0;
    this.calm = this.ms < SMOOTH ? this.calm + s : 0;
    if (this.slow > 1.2 && this.step < STEPS.length - 1) {
      if (this.tried) this.wait = Math.min(LAST_TRY, this.wait * 2); // der letzte Versuch war zu viel
      return this.go(1);
    }
    if (this.calm > this.wait && this.step > 0) return this.go(-1);
    // ein Versuch gilt als geglückt, wenn es danach eine Weile flüssig bleibt
    if (this.tried && this.calm > 5) this.tried = false;
    return false;
  }

  go(d) {
    this.step += d;
    this.tried = d < 0;
    this.slow = this.calm = 0;
    this.ms = 16.7;
    return true;
  }
}
