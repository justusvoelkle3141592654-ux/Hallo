// Keyboard, gamepad and touch input merged into one state.

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyK: 'jump', KeyZ: 'jump',
  ShiftLeft: 'run', ShiftRight: 'run', KeyJ: 'run', KeyX: 'run',
  Escape: 'pause', KeyP: 'pause',
};
const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'run', 'pause'];

export class Input {
  constructor() {
    this.keys = new Set();
    this.latched = new Set(); // presses since last poll (so short taps are never lost)
    this.touch = {};
    this.prevPad = {};
    this.padActive = false;
    this.lastPadMenu = {};
    this.menuRepeat = {};
    this.listeners = [];
    this.state = blank();
    this.enabled = true;
    const down = (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && a !== 'pause') return;
      if (this.enabled && a !== 'pause' && (e.code.startsWith('Arrow') || e.code === 'Space')) e.preventDefault();
      if (!this.keys.has(e.code)) this.latched.add(a);
      this.keys.add(e.code);
    };
    const up = (e) => this.keys.delete(e.code);
    const blur = () => {
      this.keys.clear();
      this.touch = {};
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    this.listeners.push(['keydown', down], ['keyup', up], ['blur', blur]);
  }

  /** Attach on-screen touch buttons (elements with data-touch="action"). */
  bindTouch(root) {
    const buttons = root.querySelectorAll('[data-touch]');
    for (const el of buttons) {
      const action = el.dataset.touch;
      const ids = new Set();
      const on = (e) => {
        e.preventDefault();
        ids.add(e.pointerId);
        if (!this.touch[action]) this.latched.add(action);
        this.touch[action] = true;
        el.classList.add('on');
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      };
      const off = (e) => {
        ids.delete(e.pointerId);
        if (ids.size === 0) {
          this.touch[action] = false;
          el.classList.remove('on');
        }
      };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('lostpointercapture', off);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  readPad() {
    const out = {};
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
      const ax = p.axes[0] || 0;
      const ay = p.axes[1] || 0;
      out.left = out.left || b(14) || ax < -0.4;
      out.right = out.right || b(15) || ax > 0.4;
      out.up = out.up || b(12) || ay < -0.6;
      out.down = out.down || b(13) || ay > 0.6;
      out.jump = out.jump || b(0) || b(1);
      out.run = out.run || b(2) || b(3) || b(6) || b(7);
      out.pause = out.pause || b(9);
      out.back = out.back || b(1);
      out.confirm = out.confirm || b(0);
      if (p.buttons.some((x) => x.pressed) || Math.abs(ax) > 0.4 || Math.abs(ay) > 0.4) this.padActive = true;
    }
    return out;
  }

  /** Called once per rendered frame. Returns held states and edge presses. */
  poll() {
    const pad = this.readPad();
    const held = {};
    for (const a of ACTIONS) held[a] = false;
    for (const code of this.keys) {
      const a = KEYMAP[code];
      if (a) held[a] = true;
    }
    for (const a of ACTIONS) {
      if (this.touch[a]) held[a] = true;
      if (pad[a]) held[a] = true;
    }
    const pressed = {};
    for (const a of ACTIONS) {
      const padEdge = pad[a] && !this.prevPad[a];
      pressed[a] = this.latched.has(a) || padEdge;
    }
    this.prevPad = pad;
    this.latched.clear();
    const s = this.state;
    for (const a of ACTIONS) s[a] = held[a];
    s.pressed = pressed;
    return s;
  }

  /** Edge triggered menu navigation from the gamepad (keyboard is handled by the DOM). */
  menuPad() {
    const pad = this.readPad();
    const now = performance.now();
    const res = [];
    for (const a of ['up', 'down', 'left', 'right', 'confirm', 'back', 'pause']) {
      if (pad[a]) {
        const last = this.menuRepeat[a];
        if (last === undefined) {
          res.push(a);
          this.menuRepeat[a] = now + 350;
        } else if (now > last && ['up', 'down', 'left', 'right'].includes(a)) {
          res.push(a);
          this.menuRepeat[a] = now + 120;
        }
      } else delete this.menuRepeat[a];
    }
    return res;
  }

  clear() {
    this.keys.clear();
    this.latched.clear();
    this.touch = {};
  }
}

function blank() {
  return { left: false, right: false, up: false, down: false, jump: false, run: false, pause: false, pressed: {} };
}
