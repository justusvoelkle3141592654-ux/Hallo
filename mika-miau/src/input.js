// Keyboard, gamepad and touch input for up to four players.
// Every player has a device: 'all' (all standard keys, every gamepad and touch; alone only),
// 'keys' (the player's own keys, freely chosen) or 'pad' (one gamepad).

export const ACTIONS = ['left', 'right', 'down', 'jump', 'run'];
export const ACTION_NAMES = {
  left: 'Links',
  right: 'Rechts',
  jump: 'Springen',
  down: 'Ducken · Stampfer',
  run: 'Rennen · Werfen',
};
export const KEY_PRESETS = {
  wasd: { name: 'WASD', keys: { left: 'KeyA', right: 'KeyD', down: 'KeyS', jump: 'KeyW', run: 'ShiftLeft' } },
  arrows: { name: 'Pfeiltasten', keys: { left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', jump: 'ArrowUp', run: 'ShiftRight' } },
  oklo: { name: 'OKLÖ', keys: { left: 'KeyK', right: 'Semicolon', down: 'KeyL', jump: 'KeyO', run: 'Quote' } },
  ijkl: { name: 'IJKL', keys: { left: 'KeyJ', right: 'KeyL', down: 'KeyK', jump: 'KeyI', run: 'Semicolon' } },
  numpad: { name: 'Ziffernblock', keys: { left: 'Numpad4', right: 'Numpad6', down: 'Numpad5', jump: 'Numpad8', run: 'Numpad0' } },
};
// the standard keys of a single player (device 'all')
const STANDARD = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  down: ['ArrowDown', 'KeyS'],
  jump: ['ArrowUp', 'KeyW', 'Space', 'KeyK', 'KeyZ'],
  run: ['ShiftLeft', 'ShiftRight', 'KeyJ', 'KeyX'],
};
const STATE_KEYS = ['left', 'right', 'up', 'down', 'jump', 'run', 'pause'];
// codes that are never game keys (menus, browser and system keys)
const RESERVED = new Set(['Escape', 'Tab', 'Enter', 'NumpadEnter', 'MetaLeft', 'MetaRight', 'ContextMenu', 'F1', 'F5', 'F11', 'F12', 'CapsLock', 'NumLock', 'ScrollLock']);
// key captions on a German keyboard, used until the browser tells the real one
const DE_LABELS = {
  Semicolon: 'Ö', Quote: 'Ä', BracketLeft: 'Ü', BracketRight: '+', Backslash: '#', Minus: 'ß', Equal: '´',
  Slash: '-', Comma: ',', Period: '.', Backquote: '^', IntlBackslash: '<', KeyZ: 'Y', KeyY: 'Z',
};
const NAMED = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Leertaste',
  ShiftLeft: 'Shift links', ShiftRight: 'Shift rechts', ControlLeft: 'Strg links', ControlRight: 'Strg rechts',
  AltLeft: 'Alt', AltRight: 'Alt Gr', Backspace: 'Rücktaste', Delete: 'Entf', Insert: 'Einfg', Home: 'Pos1', End: 'Ende',
  PageUp: 'Bild ↑', PageDown: 'Bild ↓', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *',
  NumpadDivide: 'Num /', NumpadDecimal: 'Num ,',
};

export function presetKeys(id) {
  return { ...KEY_PRESETS[id].keys };
}

/** Default device and keys of the four player slots. No key is used twice. */
export function defaultControls() {
  return [
    { dev: 'all', pad: 0, keys: presetKeys('wasd') },
    { dev: 'keys', pad: 1, keys: presetKeys('arrows') },
    { dev: 'pad', pad: 0, keys: presetKeys('oklo') },
    { dev: 'pad', pad: 1, keys: presetKeys('numpad') },
  ];
}

/** Repairs stored controls (missing slots or actions, unknown devices). */
export function normalizeControls(list) {
  const def = defaultControls();
  const out = def.map((d, i) => {
    const c = Array.isArray(list) && list[i] && typeof list[i] === 'object' ? list[i] : {};
    const dev = ['all', 'keys', 'pad'].includes(c.dev) ? c.dev : d.dev;
    const pad = Number.isInteger(c.pad) && c.pad >= 0 && c.pad < 4 ? c.pad : d.pad;
    const keys = {};
    for (const a of ACTIONS) {
      const k = c.keys && c.keys[a];
      keys[a] = typeof k === 'string' || k === null ? k : d.keys[a];
    }
    return { dev: i === 0 || dev !== 'all' ? dev : 'keys', pad, keys };
  });
  // a key belongs to one slot only
  const seen = new Set();
  for (const c of out) {
    for (const a of ACTIONS) {
      const k = c.keys[a];
      if (!k) continue;
      if (seen.has(k)) c.keys[a] = null;
      else seen.add(k);
    }
  }
  return out;
}

export class Input {
  constructor() {
    this.keys = new Set();
    this.latched = new Set(); // codes pressed since the last poll (short taps are never lost)
    this.touch = {};
    this.touchLatched = new Set();
    this.prevPad = [];
    this.padActive = false;
    this.menuRepeat = {};
    this.labels = {};
    this.capture = null; // callback that receives the next key (key binding menu)
    this.enabled = true;
    this.states = [blank()];
    this.configure(1, defaultControls());
    this.readLayout();
    const down = (e) => {
      if (e.key && e.key.length === 1 && e.key !== ' ') this.labels[e.code] = e.key.toUpperCase();
      if (this.capture) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const cb = this.capture;
        this.capture = null;
        cb(e.code === 'Escape' ? null : e.code, e);
        return;
      }
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.code !== 'Escape') return;
      if (this.enabled && this.gameCodes.has(e.code) && !e.ctrlKey && !e.metaKey) e.preventDefault();
      if (!this.keys.has(e.code)) this.latched.add(e.code);
      this.keys.add(e.code);
    };
    const up = (e) => this.keys.delete(e.code);
    const blur = () => {
      this.keys.clear();
      this.touch = {};
    };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
  }

  /** Real key captions from the browser where it allows it (not in every browser or frame). */
  async readLayout() {
    try {
      if (!navigator.keyboard || !navigator.keyboard.getLayoutMap) return;
      const map = await navigator.keyboard.getLayoutMap();
      map.forEach((key, code) => {
        if (key && key.length === 1 && !this.labels[code]) this.labels[code] = key.toUpperCase();
      });
    } catch {
      /* not allowed here: keep the learned and default captions */
    }
  }

  /** Readable caption of a key code, e.g. 'KeyA' -> 'A', 'Semicolon' -> 'Ö'. */
  keyLabel(code) {
    if (!code) return '—';
    if (NAMED[code]) return NAMED[code];
    if (this.labels[code]) return this.labels[code];
    if (DE_LABELS[code]) return DE_LABELS[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
    return code;
  }

  /** Waits for the next key press (null for Escape). Used to choose a key. */
  captureKey(cb) {
    this.capture = cb;
  }

  cancelCapture() {
    this.capture = null;
  }

  isReserved(code) {
    return RESERVED.has(code);
  }

  /** Sets how many players play and which device each one uses. */
  configure(count, controls) {
    const ctrl = normalizeControls(controls);
    this.count = Math.max(1, Math.min(4, count | 0));
    const solo = this.count === 1;
    const taken = new Set();
    for (let i = 0; i < this.count; i++) if (ctrl[i].dev === 'pad') taken.add(ctrl[i].pad);
    this.binds = [];
    this.gameCodes = new Set();
    for (let i = 0; i < this.count; i++) {
      const c = ctrl[i];
      const b = { keys: {}, pads: [], touch: i === 0 };
      if (c.dev === 'all' && solo) {
        for (const a of ACTIONS) b.keys[a] = STANDARD[a];
        b.pads = [0, 1, 2, 3];
      } else if (c.dev === 'pad') {
        b.pads = [c.pad];
      } else {
        for (const a of ACTIONS) b.keys[a] = c.keys[a] ? [c.keys[a]] : [];
        if (c.dev === 'all') b.pads = [0, 1, 2, 3].filter((p) => !taken.has(p));
      }
      for (const a of ACTIONS) for (const k of b.keys[a] || []) this.gameCodes.add(k);
      this.binds.push(b);
    }
    // P is a pause key unless a player uses it
    this.pauseCodes = this.gameCodes.has('KeyP') ? ['Escape'] : ['Escape', 'KeyP'];
    while (this.states.length < this.count) this.states.push(blank());
    this.states.length = this.count;
    this.prevPad = this.binds.map(() => ({}));
  }

  /** Attach on-screen touch buttons (elements with data-touch="action"). They steer player 1. */
  bindTouch(root) {
    const buttons = root.querySelectorAll('[data-touch]');
    for (const el of buttons) {
      const action = el.dataset.touch;
      const ids = new Set();
      const on = (e) => {
        e.preventDefault();
        ids.add(e.pointerId);
        if (!this.touch[action]) this.touchLatched.add(action);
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

  /** Connected gamepads in a stable order: 'Gamepad 1' is the first one. */
  pads() {
    const list = navigator.getGamepads ? [...navigator.getGamepads()] : [];
    return list.filter((p) => p && p.connected).sort((a, b) => a.index - b.index);
  }

  readOnePad(p, out) {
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
    return out;
  }

  readPad(indices) {
    const out = {};
    const pads = this.pads();
    for (const i of indices || [0, 1, 2, 3]) if (pads[i]) this.readOnePad(pads[i], out);
    return out;
  }

  /** Called once per rendered frame. Returns one state (held keys and new presses) per player. */
  poll() {
    const pads = this.pads();
    for (let i = 0; i < this.count; i++) {
      const b = this.binds[i];
      const pad = {};
      for (const pi of b.pads) if (pads[pi]) this.readOnePad(pads[pi], pad);
      const s = this.states[i];
      const pressed = {};
      for (const a of STATE_KEYS) {
        let held = !!pad[a];
        let edge = !!pad[a] && !this.prevPad[i][a];
        for (const k of b.keys[a] || []) {
          if (this.keys.has(k)) held = true;
          if (this.latched.has(k)) edge = true;
        }
        if (b.touch) {
          if (this.touch[a]) held = true;
          if (this.touchLatched.has(a)) edge = true;
        }
        s[a] = held;
        pressed[a] = edge;
      }
      this.prevPad[i] = pad;
      s.pressed = pressed;
    }
    // pause keys work for everyone
    let pause = false;
    for (const k of this.pauseCodes) if (this.latched.has(k)) pause = true;
    if (this.touchLatched.has('pause')) pause = true;
    if (pause) this.states[0].pressed.pause = true;
    this.latched.clear();
    this.touchLatched.clear();
    return this.states;
  }

  /** Edge triggered menu navigation from any gamepad (keyboard is handled by the DOM). */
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
    this.touchLatched.clear();
  }
}

function blank() {
  return { left: false, right: false, up: false, down: false, jump: false, run: false, pause: false, pressed: {} };
}
