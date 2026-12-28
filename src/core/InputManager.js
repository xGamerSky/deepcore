/**
 * Tastatur, Maus & Pointer-Lock.
 * Spiel-Eingaben sind nur aktiv, wenn der Mauszeiger gesperrt ist (kein Menü offen).
 */
import { Emitter, isTextField } from './util.js';

/**
 * Hat der Spieler die Maus selbst mit Esc befreit, lehnt der Browser das Einfangen gut eine Sekunde lang ab.
 * So lange (ms) wird es nach einem Klick weiter versucht, sonst wäre dieser Klick wirkungslos.
 */
const LOCK_FOR = 2500;
const LOCK_EVERY = 150;

export class InputManager extends Emitter {
  constructor(canvas) {
    super();
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // nur in diesem Frame gedrückt
    this.mouse = { left: false, right: false, dx: 0, dy: 0, wheel: 0, leftPressed: false, rightPressed: false };
    this.locked = false;
    /** Soll die Maus gefangen sein? Das Einfangen dauert einen Moment: Ist inzwischen ein Fenster offen, gilt es nicht mehr */
    this.wantLock = false;
    this._leaving = false; // Freigabe läuft, die Bestätigung des Browsers steht noch aus
    /** Controller: Spiel ist aktiv, ohne dass der Mauszeiger gefangen ist */
    this.virtual = false;
    /** Analoger Stick { x: rechts, y: vorwärts }, sonst null */
    this.move = null;
    this.enabled = true;
    /** Tastenbelegung: physische Taste -> Standard-Taste ('' = ohne Funktion), siehe KeyBindings.js */
    this.remap = {};

    this._onKeyDown = (e) => {
      if (isTextField(e.target) && (e.code !== 'Escape' || e.isComposing)) return; // Esc schließt das Fenster auch aus einem Textfeld
      if (e.code === 'Tab' || (this.locked && (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'F5'))) e.preventDefault();
      const code = this.map(e.code);
      if (!code) return;
      if (this.locked && code === 'Space') e.preventDefault();
      if (!this.keys.has(code)) this.pressed.add(code);
      this.keys.add(code);
      this.emit('key', code, e);
    };
    this._onKeyUp = (e) => this.keys.delete(this.map(e.code));
    this._onMouseMove = (e) => {
      if (!this.locked || this.virtual) return;
      this.mouse.dx += e.movementX || 0;
      this.mouse.dy += e.movementY || 0;
    };
    this._onMouseDown = (e) => {
      if (!this.locked) return;
      if (e.button === 0) {
        this.mouse.left = true;
        this.mouse.leftPressed = true;
      }
      if (e.button === 2) {
        this.mouse.right = true;
        this.mouse.rightPressed = true;
      }
    };
    this._onMouseUp = (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    };
    this._onWheel = (e) => {
      if (this.locked) this.mouse.wheel += Math.sign(e.deltaY);
    };
    this._onLockChange = () => {
      const was = this.locked,
        real = document.pointerLockElement === canvas;
      // Zu spät gefangen: Inzwischen ist ein Fenster offen (z. B. Rückfrage → Shop). Ohne Freigabe wäre der Zeiger weg
      if (real && !this.wantLock) return this._unlock();
      if (!real) {
        const own = this._leaving;
        this._leaving = false;
        if (own && this.wantLock) return this._tryLock(); // Fenster während der Freigabe schon wieder zu
        if (!own && was) this._giveUp(); // Esc oder Fensterwechsel: nicht von selbst wieder einfangen
      }
      if (real) this.virtual = false;
      this.locked = real || this.virtual;
      if (!this.locked) {
        this.keys.clear();
        this.mouse.left = this.mouse.right = false;
      }
      if (was !== this.locked) this.emit('lock', this.locked);
    };
    this._onBlur = () => {
      this.keys.clear();
      this.mouse.left = this.mouse.right = false;
    };
    this._ctx = (e) => e.preventDefault();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('wheel', this._onWheel, { passive: true });
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('pointerlockchange', this._onLockChange);
    canvas.addEventListener('contextmenu', this._ctx);
  }

  /** Physische Taste in die Standard-Taste übersetzen (eigene Tastenbelegung) */
  map(code) {
    return code in this.remap ? this.remap[code] : code;
  }

  setRemap(remap) {
    this.remap = remap || {};
    this.keys.clear();
  }

  /** Eingaben annehmen, ohne die Maus zu fangen (Controller) */
  lockVirtual() {
    this.virtual = this.locked = true;
    this.emit('lock', true);
  }

  /** Bewegungswunsch aus Tasten oder Stick: [rechts, vorwärts], höchstens Länge 1 */
  moveAxes() {
    const down = (c) => (this.isDown(c) ? 1 : 0);
    let x = down('KeyD') - down('KeyA'),
      y = down('KeyW') - down('KeyS');
    if (!x && !y && this.move && this.enabled && this.locked) ({ x, y } = this.move);
    const l = Math.max(1, Math.hypot(x, y));
    return [x / l, y / l];
  }

  requestLock() {
    if (this.locked && !this.virtual) return;
    this.wantLock = true;
    this._until = performance.now() + LOCK_FOR;
    if (this._leaving && document.pointerLockElement) return; // erst die Freigabe abwarten (_onLockChange)
    // Muss synchron in einer Nutzergeste (Klick/Taste) aufgerufen werden
    this._tryLock();
  }

  _tryLock() {
    clearTimeout(this._retry);
    const failed = (e) => {
      if (!this.wantLock || document.pointerLockElement) return;
      clearTimeout(this._retry);
      if (performance.now() < this._until) {
        this._retry = setTimeout(() => this.wantLock && !this.virtual && this._tryLock(), LOCK_EVERY);
        return;
      }
      this._giveUp();
      console.info('[input] Pointer-Lock abgelehnt:', e?.message);
    };
    try {
      this.canvas.requestPointerLock()?.catch?.(failed);
    } catch (e) {
      failed(e);
    }
  }

  _giveUp() {
    this.wantLock = false;
    clearTimeout(this._retry);
  }

  _unlock() {
    this._leaving = true;
    document.exitPointerLock();
  }

  releaseLock() {
    this._giveUp();
    // sofort keine Spiel-Eingaben mehr, auch wenn der Browser die Maus erst gleich freigibt
    this.virtual = this.locked = false;
    this.move = null;
    this.keys.clear();
    this.mouse.left = this.mouse.right = false;
    if (document.pointerLockElement) this._unlock();
  }

  isDown(code) {
    return this.enabled && this.locked && this.keys.has(code);
  }

  /** Taste wurde seit dem letzten Frame gedrückt (auch wenn sie schon wieder losgelassen ist) */
  wasPressed(code) {
    return this.enabled && this.locked && this.pressed.has(code);
  }

  /** Mausbewegung seit letztem Frame abholen */
  consumeMouse() {
    const r = { dx: this.mouse.dx, dy: this.mouse.dy, wheel: this.mouse.wheel };
    this.mouse.dx = this.mouse.dy = this.mouse.wheel = 0;
    return r;
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.leftPressed = this.mouse.rightPressed = false;
  }

  dispose() {
    this._giveUp();
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('pointerlockchange', this._onLockChange);
    this.canvas.removeEventListener('contextmenu', this._ctx);
    this._h.clear();
  }
}
