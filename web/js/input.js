// Keyboard (remappable) and gamepad input, turned into abstract actions.
// Listeners receive (action, event) — see store.ACTIONS.
import { ACTIONS } from './store.js';

export class Input {
  constructor(getKeys) {
    this.getKeys = getKeys;
    this.handlers = new Set();
    this.capture = null;    // (code) => void while remapping a key
    this.enabled = true;
    this.lastInput = performance.now();
    this.pads = {};
    this.repeat = {};
    window.addEventListener('keydown', (e) => this._key(e), true);
    for (const ev of ['pointerdown', 'pointermove', 'wheel', 'touchstart']) window.addEventListener(ev, () => { this.lastInput = performance.now(); }, { passive: true });
  }
  on(f) { this.handlers.add(f); return () => this.handlers.delete(f); }
  emit(action, e) { this.lastInput = performance.now(); for (const f of [...this.handlers]) if (f(action, e) === true) break; }

  /** Action bound to a KeyboardEvent.code, or null. */
  actionFor(code) {
    const keys = this.getKeys();
    for (const a of ACTIONS) if ((keys[a] || []).includes(code)) return a;
    return null;
  }

  _key(e) {
    this.lastInput = performance.now();
    if (this.capture) {
      e.preventDefault(); e.stopPropagation();
      const f = this.capture; this.capture = null; f(e.code);
      return;
    }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') { if (e.code !== 'Escape') return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const a = this.actionFor(e.code);
    if (!a || !this.enabled) { this.emit('any', e); return; }
    // let Tab move focus inside dialogs
    if (a === 'mark' && e.code === 'Tab' && document.querySelector('#ui .dialog')) return;
    if (a === 'place' && tag === 'BUTTON' && e.code !== 'Space') return; // Enter on a focused button clicks it
    if (a === 'place' && tag === 'BUTTON') return;
    e.preventDefault();
    this.emit(a, e);
  }

  /** Poll gamepads (call every frame). Standard mapping. */
  poll(now) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || p.mapping !== 'standard') continue;
      const prev = this.pads[p.index] || {};
      const cur = {};
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      const dz = 0.5;
      const map = {
        up: p.buttons[12]?.pressed || ay < -dz, down: p.buttons[13]?.pressed || ay > dz,
        left: p.buttons[14]?.pressed || ax < -dz, right: p.buttons[15]?.pressed || ax > dz,
        place: p.buttons[0]?.pressed, undo: p.buttons[1]?.pressed, hint: p.buttons[2]?.pressed, view: p.buttons[3]?.pressed,
        layerDown: p.buttons[4]?.pressed, layerUp: p.buttons[5]?.pressed, mark: p.buttons[6]?.pressed || p.buttons[7]?.pressed,
        pause: p.buttons[9]?.pressed, back: p.buttons[8]?.pressed,
      };
      for (const [a, down] of Object.entries(map)) {
        cur[a] = !!down;
        if (down && !prev[a]) { this.repeat[p.index + a] = now + 380; this.emit(a === 'back' ? 'pause' : a, { gamepad: true }); }
        else if (down && ['up', 'down', 'left', 'right'].includes(a) && now > (this.repeat[p.index + a] || 0)) {
          this.repeat[p.index + a] = now + 110; this.emit(a, { gamepad: true, repeat: true });
        }
      }
      this.pads[p.index] = cur;
    }
  }
}

/** Human readable key label. */
export function keyLabel(code) {
  if (!code) return '—';
  const m = { Space: '␣ Space', Enter: '⏎ Enter', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: '⌫', Tab: '⇥ Tab', PageUp: 'PgUp', PageDown: 'PgDn' };
  if (m[code]) return m[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}
