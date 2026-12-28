/**
 * Controller (seit 0.11). Im Spiel übersetzt er Sticks und Tasten in die normalen Eingaben (InputManager),
 * in Menüs und Fenstern steuert der linke Stick einen eigenen Zeiger. Belegung wie bei Xbox-Controllern
 * („standard mapping“, PlayStation- und Switch-Controller liegen gleich).
 */
const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
/** Taste des Controllers -> Taste der Tastatur (im Spiel) */
const KEYS = { [B.A]: 'Space', [B.X]: 'KeyE', [B.Y]: 'KeyI', [B.B]: 'KeyB', [B.BACK]: 'KeyM', [B.START]: 'Escape', [B.R3]: 'KeyT', [B.UP]: 'KeyR', [B.DOWN]: 'KeyC', [B.LEFT]: 'KeyG', [B.RIGHT]: 'KeyF' };
/** abweichend im Abenteuermodus: Ausweichen, Meisterschlag, zweite Fähigkeit, Heldenfenster */
const ADV_KEYS = { [B.B]: 'KeyQ', [B.LEFT]: 'KeyK' };
/** Beschriftung der Hinweise, solange der Controller benutzt wird */
const LABEL = { E: 'X', P: 'X', B: 'B', T: 'R3', R: '↑', C: '↓', G: '←', F: '→', Esc: '☰', Leertaste: 'A', Rechtsklick: 'LT', Linksklick: 'RT', I: 'Y', M: '⧉', Shift: 'L3' };
const DEAD = 0.18;

export const PAD_CONTROLS = [
  ['Linker Stick', 'Bewegen – hineindrücken: sprinten'],
  ['Rechter Stick', 'Umsehen – hineindrücken: Stelle markieren'],
  ['RT', 'Abbauen / im Bau-Modus platzieren'],
  ['LT', 'Gegenstand in der Hand benutzen'],
  ['A', 'Springen'],
  ['X', 'Interagieren'],
  ['Y', 'Inventar'],
  ['B', 'Bau-Modus, in Fenstern: schließen'],
  ['LB · RB', 'Slot wechseln, in Fenstern: Reiter wechseln'],
  ['↑ ↓ ← →', 'Erzscanner/Drehen · Abbaufläche · Dynamit · Enterhaken'],
  ['Im Abenteuer', 'LT Fähigkeit · [B] ausweichen · → zweite Fähigkeit · ↑ Meisterschlag · ↓ Heiltrank · ← Held'],
  ['Menü · Ansicht', 'Pausenmenü · Karte'],
  ['In Fenstern', 'Linker Stick bewegt den Zeiger, [A] klickt, [X] klickt mit Shift, rechter Stick blättert'],
];

/** Totzone abziehen, danach feiner um die Mitte */
function stick(x, y) {
  const l = Math.hypot(x, y);
  if (l < DEAD) return [0, 0];
  const k = Math.min(1, (l - DEAD) / (1 - DEAD)) / l;
  return [x * k, y * k];
}

export class Pad {
  constructor(app) {
    this.app = app;
    this.active = false; // zuletzt benutzt: Controller (sonst Maus und Tastatur)
    this.was = [];
    this.sprint = false;
    this.x = innerWidth / 2;
    this.y = innerHeight / 2;
    this.last = performance.now();
    this.el = document.createElement('div');
    this.el.id = 'padcursor';
    this.el.className = 'hidden';
    document.body.appendChild(this.el);
    const off = (e) => {
      // nur echte Eingaben, nicht die selbst erzeugten
      if (e.isTrusted && (e.type !== 'mousemove' || Math.abs(e.movementX) + Math.abs(e.movementY) > 2)) this.setActive(false);
    };
    for (const t of ['mousemove', 'mousedown', 'keydown']) window.addEventListener(t, off, true);
    window.addEventListener('gamepadconnected', () => app.ui.toast('Controller erkannt. Die Belegung steht im Menü unter „Steuerung“.', 'good', 5000));
    const loop = () => {
      requestAnimationFrame(loop);
      const now = performance.now(),
        dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      const p = this.read();
      if (p) this.update(p, dt);
    };
    requestAnimationFrame(loop);
  }

  read() {
    const all = navigator.getGamepads?.() || [];
    for (const p of all) if (p?.connected && p.mapping === 'standard') return p;
    return null;
  }

  setActive(on) {
    if (on === this.active) return;
    this.active = on;
    document.documentElement.classList.toggle('pad', on);
    if (on) return;
    this.el.classList.add('hidden');
    const i = this.app.game?.input;
    if (i) this.release(i);
  }

  /** alles loslassen, was der Controller gerade hält */
  release(input) {
    input.move = null;
    if (input.virtual) input.mouse.left = input.mouse.right = false;
    for (const c of [...Object.values(KEYS), ...Object.values(ADV_KEYS), 'ShiftLeft']) input.keys.delete(c);
    this.sprint = false;
  }

  /** Tastenhinweise im Text auf den Controller umschreiben */
  hint(html) {
    if (!this.active || !html) return html;
    // Umschalt-Befehle („Shift+E“): LB halten und die Taste drücken
    const name = (k) => (k.startsWith('Shift+') ? `LB+${name(k.slice(6))}` : LABEL[k] || k);
    // Für [X] der Tastatur (abbauen, versetzen) gibt es keine Taste: weglassen, sonst liest es sich wie X des Controllers
    html = html.split(' · ').filter((x) => !x.includes('<span class="key">X</span>')).join(' · ');
    return html.replace(/(<span class="key">)([^<]+)(<\/span>)/g, (m, a, k, b) => a + name(k) + b);
  }

  update(p, dt) {
    const down = p.buttons.map((b) => b.pressed || b.value > 0.4);
    const hit = (i) => down[i] && !this.was[i],
      up = (i) => !down[i] && this.was[i];
    const L = stick(p.axes[0], p.axes[1]),
      R = stick(p.axes[2], p.axes[3]);
    if (down.some((d, i) => d && !this.was[i]) || L[0] || L[1] || R[0] || R[1]) this.setActive(true);
    if (this.active) {
      const game = this.app.game,
        play = game?.running && !game.ui.panelOpen && !game.chat.open;
      if (play) this.play(game, L, R, down, hit, up, dt);
      else this.point(game, L, R, down, hit, up, dt);
      if (this.playing && !play) this.release(game?.input || { keys: new Set(), mouse: {} });
      this.playing = play;
    }
    this.was = down;
  }

  play(game, L, R, down, hit, up, dt) {
    const input = game.input;
    this.el.classList.add('hidden');
    if (!input.locked) input.lockVirtual();
    input.move = L[0] || L[1] ? { x: L[0], y: -L[1] } : null;
    // Umsehen: quadratische Kurve, damit kleine Bewegungen genau bleiben
    const sp = 900 * dt;
    input.mouse.dx += R[0] * Math.abs(R[0]) * sp;
    input.mouse.dy += R[1] * Math.abs(R[1]) * sp * 0.75;
    for (const [btn, std] of Object.entries(KEYS)) {
      const code = (game.adventure && ADV_KEYS[btn]) || std;
      if (hit(+btn)) {
        input.pressed.add(code);
        input.keys.add(code);
        input.emit('key', code, { preventDefault() {}, shiftKey: down[B.LB], code });
        // die Taste hat ein Fenster geöffnet: hier aufhören
        if (game.ui.panelOpen) return;
      } else if (up(+btn)) input.keys.delete(code);
    }
    if (hit(B.L3)) this.sprint = !this.sprint;
    if (!input.move) this.sprint = false;
    this.sprint ? input.keys.add('ShiftLeft') : input.keys.delete('ShiftLeft');
    if (hit(B.RB)) input.mouse.wheel += 1;
    if (hit(B.LB)) input.mouse.wheel -= 1;
    for (const [btn, side] of [
      [B.RT, 'left'],
      [B.LT, 'right'],
    ]) {
      if (hit(btn)) input.mouse[side] = input.mouse[side + 'Pressed'] = true;
      else if (up(btn)) input.mouse[side] = false;
    }
  }

  /** Zeiger in Menüs und Fenstern */
  point(game, L, R, down, hit, up, dt) {
    this.el.classList.remove('hidden');
    const sp = 900 * dt * (0.35 + Math.hypot(L[0], L[1]));
    this.x = Math.max(2, Math.min(innerWidth - 2, this.x + L[0] * sp));
    this.y = Math.max(2, Math.min(innerHeight - 2, this.y + L[1] * sp));
    this.el.style.transform = `translate(${this.x}px,${this.y}px)`;
    const at = document.elementFromPoint(this.x, this.y);
    if (L[0] || L[1]) this.fire('pointermove', at, {});
    if (at !== this.over) {
      this.fire('mouseout', this.over, { relatedTarget: at });
      this.fire('mouseover', at, { relatedTarget: this.over });
      this.mark(at?.closest?.('button, [data-act], [data-drag], input, select, a, label'));
      this.over = at;
    }
    if (R[1]) {
      let s = at;
      while (s && !(s.scrollHeight > s.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
      if (s) s.scrollTop += R[1] * 1100 * dt;
    }
    for (const btn of [B.A, B.X]) {
      const o = { shiftKey: btn === B.X };
      if (hit(btn)) {
        this.held = at;
        this.fire('pointerdown', at, { ...o, buttons: 1 });
        this.fire('mousedown', at, { ...o, buttons: 1 });
      } else if (up(btn)) {
        this.fire('pointerup', at, o);
        this.fire('mouseup', at, o);
        const c = this.held;
        this.held = null;
        if (c && at && (c === at || c.contains(at) || at.contains(c))) this.click(at, o);
      }
    }
    // Schieberegler: Steuerkreuz links/rechts
    const range = at?.closest?.('input[type=range]') || at?.closest?.('.setting')?.querySelector('input[type=range]');
    if (range && (hit(B.LEFT) || hit(B.RIGHT))) {
      hit(B.LEFT) ? range.stepDown() : range.stepUp();
      range.dispatchEvent(new Event('input', { bubbles: true }));
      range.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (hit(B.LB) || hit(B.RB)) {
      const tabs = [...document.querySelectorAll('#panel-root [data-tab]')],
        i = tabs.findIndex((t) => t.classList.contains('active'));
      if (tabs.length) tabs[(i + (hit(B.LB) ? -1 : 1) + tabs.length) % tabs.length].click();
    }
    if ((hit(B.B) || hit(B.START)) && game?.running) {
      if (game.chat.open) game.chat.close();
      else if (game.ui.current?.dismissable !== false) game.ui.closePanel();
    }
  }

  mark(el) {
    this.marked?.classList.remove('padhover');
    this.marked = el || null;
    el?.classList.add('padhover');
  }

  fire(type, el, o) {
    if (!el) return;
    const Cls = type.startsWith('pointer') ? PointerEvent : MouseEvent;
    el.dispatchEvent(new Cls(type, { bubbles: true, cancelable: true, composed: true, view: window, clientX: this.x, clientY: this.y, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 0, ...o }));
  }

  click(el, o) {
    if (el.matches('input[type=text], input:not([type]), textarea')) el.focus();
    if (el.matches('select')) {
      el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
      return el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (el.matches('input[type=range]')) {
      const r = el.getBoundingClientRect(),
        k = (this.x - r.left) / r.width;
      el.value = +el.min + k * (el.max - el.min);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    this.fire('click', el, o);
  }
}
