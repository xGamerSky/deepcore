/**
 * Tastatur, Maus & Pointer-Lock.
 * Spiel-Eingaben sind nur aktiv, wenn der Mauszeiger gesperrt ist (kein Menü offen).
 */
import { Emitter } from './util.js';

export class InputManager extends Emitter {
  constructor(canvas) {
    super();
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // nur in diesem Frame gedrückt
    this.mouse = { left: false, right: false, dx: 0, dy: 0, wheel: 0, leftPressed: false, rightPressed: false };
    this.locked = false;
    /** Controller: Spiel ist aktiv, ohne dass der Mauszeiger gefangen ist */
    this.virtual = false;
    /** Analoger Stick { x: rechts, y: vorwärts }, sonst null */
    this.move = null;
    this.enabled = true;
    /** Tastenbelegung: physische Taste -> Standard-Taste ('' = ohne Funktion), siehe KeyBindings.js */
    this.remap = {};

    this._onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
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
    try {
      // Muss synchron in einer Nutzergeste (Klick/Taste) aufgerufen werden
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch((e) => console.info('[input] Pointer-Lock abgelehnt:', e?.message));
    } catch {}
  }

  releaseLock() {
    if (this.virtual) {
      this.virtual = this.locked = false;
      this.move = null;
      this.keys.clear();
      this.mouse.left = this.mouse.right = false;
    }
    if (document.pointerLockElement) document.exitPointerLock();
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
