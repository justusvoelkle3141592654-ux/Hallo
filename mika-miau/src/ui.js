// DOM user interface: screens, HUD, world-anchored labels, world map, shop and results.
import { LEVELS } from './levels.js';
import { BADGES, SHOP, WONDER_NAMES, CAT_COLORS, PLAYER_LOOKS } from './config.js';
import { ACTIONS, ACTION_NAMES, KEY_PRESETS, presetKeys, defaultControls } from './input.js';
import { drawCat } from './art2d/cat.js';
import { drawCoin, drawStone, drawItem } from './art2d/items.js';
import { MODEL_CREDITS } from './credits.js';

const $ = (id) => document.getElementById(id);
const INK = '#2a2433';
const MODALS = ['pause', 'options', 'controls', 'help', 'credits', 'shop', 'results', 'gameover'];
const KEY_ORDER = ['left', 'right', 'jump', 'down', 'run'];
const BASES = ['title', 'map'];

/** Position on the world map and a short description per level. */
export const LEVEL_INFO = {
  '1-1': { x: 150, y: 468, desc: 'Eine sonnige Wiese mit Katzentunneln und vielen frechen Gurken. Die Zauberminze macht Mika riesengroß.' },
  '1-2': { x: 300, y: 292, desc: 'Hoch über den Wolken: wackelige Plattformen, Krähen und Sprungfedern. Das Wunder bringt Mondschwerkraft.' },
  '1-3': { x: 468, y: 432, desc: 'Funkelnde Kristalle, stachelige Igel und unterirdische Seen. Hier steht die Welt plötzlich kopf.' },
  '1-4': { x: 612, y: 262, desc: 'Über die Dächer der Stadt, vorbei an Saugrobotern, Wachhunden und Wassersprühern. Heute Nacht steigt eine Party.' },
  '1-5': { x: 770, y: 420, desc: 'Rutschiges Eis, Igel, Krähen und Hunde im Schnee. Auch hier oben wirkt die Mondschwerkraft.' },
  '1-6': { x: 872, y: 196, desc: 'Die Fabrik von König Saugomat. Weiche den Stacheln aus und besiege ihn. Zauberminze gibt es hier keine.' },
};

const START_ITEMS = { 'start-fish': 'big', 'start-yarn': 'yarn', 'start-dandelion': 'dandelion' };
const SHOP_ICON = { life: 'life', 'start-fish': 'fish', 'start-yarn': 'yarn', 'start-dandelion': 'dandelion' };

// ------------------------------------------------------------------ icons
function symbol(d) {
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function badgeSvg(color, inner) {
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17.5" fill="${color}" stroke="${INK}" stroke-width="3"/>${inner}</svg>`;
}
const BADGE_SVG = {
  doublejump: badgeSvg('#7c5cff', symbol('M12 21 L20 13 L28 21 M12 29 L20 21 L28 29')),
  float: badgeSvg('#5fb8ff', symbol('M10 21 Q20 5 30 21 M10 21 L20 31 L30 21 M20 21 L20 31')),
  cling: badgeSvg('#ff7fb8', symbol('M13 11 L16 29 M20 10 L22 30 M27 11 L28 28')),
  magnet: badgeSvg('#ff5a5a', symbol('M13 10 L13 20 A7 7 0 0 0 27 20 L27 10')),
  turbo: badgeSvg('#ffad1f', `<path d="M22 7 L12 22 L19 22 L16 33 L28 16 L21 16 Z" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`),
  bubble: badgeSvg('#4fd6b5', symbol('M20 11.5 A9 9 0 1 1 19.9 11.5 M15.5 18.5 A5 5 0 0 1 19 15')),
  superjump: badgeSvg('#ffcf3a', symbol('M12 32 L28 32 M14 28 L26 25 L14 22 L26 19 M20 19 L20 8 M15 12 L20 7 L25 12')),
  none: badgeSvg('#c9c1d6', symbol('M13 27 L27 13')),
};

function canvasIcon(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  return c.toDataURL('image/png');
}

function makeIcons() {
  const P = { outline: true, real: false, lw: 0.05, ink: INK, ts: 64 };
  const icons = {};
  icons.coin = canvasIcon(64, (ctx, s) => {
    ctx.translate(s / 2, s / 2);
    ctx.scale(s * 1.5, s * 1.5);
    drawCoin(ctx, P, 0, 'coin');
  });
  icons.stone = canvasIcon(64, (ctx, s) => {
    ctx.translate(s / 2, s / 2);
    ctx.scale(s * 0.62, s * 0.62);
    drawStone(ctx, P, 0, 1);
  });
  icons.cat = canvasIcon(64, (ctx) => {
    const C = CAT_COLORS;
    ctx.translate(32, 35);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    const ear = (sx) => {
      ctx.beginPath();
      ctx.moveTo(sx * 21, -2);
      ctx.lineTo(sx * 19, -26);
      ctx.lineTo(sx * 4, -15);
      ctx.closePath();
      ctx.fillStyle = C.fur;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx * 17, -7);
      ctx.lineTo(sx * 17, -19);
      ctx.lineTo(sx * 9, -13);
      ctx.closePath();
      ctx.fillStyle = C.pink;
      ctx.fill();
    };
    ear(-1);
    ear(1);
    ctx.beginPath();
    ctx.ellipse(0, 3, 23, 19, 0, 0, Math.PI * 2);
    ctx.fillStyle = C.fur;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.stripe;
    for (const x of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.ellipse(x, -12, 1.8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, 11, 11, 7.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = C.white;
    ctx.fill();
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sx * 9, 1, 4.6, 5.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = C.eye;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(sx * 9, 1, 1.8, 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = C.pupil;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-3, 7);
    ctx.lineTo(3, 7);
    ctx.lineTo(0, 10.5);
    ctx.closePath();
    ctx.fillStyle = C.nose;
    ctx.fill();
  });
  for (const [id, type] of Object.entries(SHOP_ICON)) {
    icons['shop-' + id] = canvasIcon(72, (ctx, s) => {
      ctx.translate(s / 2, s * 0.9);
      ctx.scale(s * 0.9, s * 0.9);
      drawItem(ctx, P, type, 0.3);
    });
  }
  return icons;
}

function injectIconCss(icons) {
  const st = document.createElement('style');
  st.textContent =
    `.ico-cat{background-image:url(${icons.cat})}` +
    `.ico-coin{background-image:url(${icons.coin})}` +
    `.ico-stone{background-image:url(${icons.stone})}`;
  document.head.appendChild(st);
}

const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ------------------------------------------------------------------ title cat
class TitleCat {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
    this.blink = 0;
    this.nextBlink = 1.5;
    this.style = 'playful';
  }

  frame(dt) {
    this.t += dt;
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.blink = 0.15;
      this.nextBlink = 2 + Math.random() * 3;
    }
    this.blink -= dt;
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const real = this.style === 'realistic';
    const P = { outline: !real, real, lw: 0.045, ink: INK, ts: 170 };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const s = 170;
    ctx.translate(W * 0.47, H * 0.93);
    ctx.fillStyle = 'rgba(20,10,40,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.72, s * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(s, s);
    drawCat(ctx, P, { form: 'big', pose: 'sit', phase: 0, t: this.t, blink: this.blink > 0, look: Math.sin(this.t * 0.7) * 0.5 });
  }
}

// ------------------------------------------------------------------ map
const MAP_STYLE = `
  .route-ink{fill:none;stroke:${INK};stroke-width:19;stroke-linecap:round}
  .route-sand{fill:none;stroke:#f4dca6;stroke-width:12;stroke-linecap:round}
  .route{fill:none;stroke:#fff;stroke-width:5;stroke-linecap:round;stroke-dasharray:1 13}
  .route.locked{stroke:#b9a98a}
  .ink{stroke:${INK};stroke-width:3;stroke-linejoin:round;stroke-linecap:round}
  .nlabel{font:900 15px ui-rounded,'Nunito','Segoe UI',system-ui,sans-serif;fill:${INK}}
  .map-node .core{fill:#ffcf3a}
  .map-node.locked .core{fill:#bdb4c8}
  .map-node.cleared .core{fill:#6ad04b}
  .map-node.complete .core{fill:#ff8fc8}
  .map-node .flag,.map-node .lock,.map-node .star{display:none}
  .map-node.cleared .flag{display:inline}
  .map-node.complete .star{display:inline}
  .map-node.complete .flag{display:none}
  .map-node.locked .lock{display:inline}
  .map-node.sel .ring{animation:nodepulse 1.1s ease-in-out infinite}
  @keyframes nodepulse{0%,100%{transform:scale(1)}50%{transform:scale(1.14)}}
  .smoke{animation:smoke 3s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
  .smoke.b{animation-delay:-1.5s}
  @keyframes smoke{0%{transform:translate(0,0) scale(.6);opacity:0}20%{opacity:.9}100%{transform:translate(18px,-46px) scale(1.4);opacity:0}}
  .bob{animation:avbob 1.4s ease-in-out infinite}
  @keyframes avbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
  .cloud-drift{animation:drift 9s ease-in-out infinite alternate}
  @keyframes drift{from{transform:translateX(-10px)}to{transform:translateX(12px)}}
  .wave{animation:wave 4s ease-in-out infinite alternate}
  @keyframes wave{from{transform:translateX(-8px)}to{transform:translateX(8px)}}
`;

function tree(x, y, s = 1, color = '#4fbf45') {
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect class="ink" x="-5" y="-14" width="10" height="20" rx="3" fill="#a86b3c"/>` +
    `<circle class="ink" cx="0" cy="-28" r="19" fill="${color}"/><circle cx="-6" cy="-34" r="6" fill="#ffffff" opacity=".25"/></g>`;
}
function pine(x, y, s = 1, snow = false) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect class="ink" x="-4" y="-8" width="8" height="12" fill="#8a5a34"/>` +
    `<path class="ink" d="M0 -46 L18 -6 L-18 -6 Z" fill="${snow ? '#e8f3ff' : '#2f9a5a'}"/>` +
    (snow ? '' : '<path d="M0 -46 L6 -33 L-6 -33 Z" fill="#ffffff" opacity=".2"/>') + '</g>';
}
function cloud(x, y, s = 1) {
  return `<g class="cloud-drift"><g transform="translate(${x} ${y}) scale(${s})"><path class="ink" fill="#fff" d="M-34 8 Q-40 -8 -22 -10 Q-18 -28 2 -24 Q14 -36 28 -20 Q44 -18 38 0 Q40 12 24 12 L-26 12 Q-36 12 -34 8 Z"/></g></g>`;
}
function house(x, y, roof, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect class="ink" x="-18" y="-26" width="36" height="28" fill="#f2e6d0"/>` +
    `<path class="ink" d="M-24 -24 L0 -46 L24 -24 Z" fill="${roof}"/><rect class="ink" x="-6" y="-14" width="12" height="16" fill="#8a5a34"/>` +
    `<rect x="-14" y="-22" width="7" height="7" fill="#ffd86b" stroke="${INK}" stroke-width="2"/><rect x="7" y="-22" width="7" height="7" fill="#ffd86b" stroke="${INK}" stroke-width="2"/></g>`;
}

function buildMapSvg() {
  const nodes = LEVELS.map((l) => LEVEL_INFO[l.id]);
  let segs = '';
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const bend = (i % 2 ? -1 : 1) * 0.22 * len;
    const cx = (a.x + b.x) / 2 - (dy / len) * bend;
    const cy = (a.y + b.y) / 2 + (dx / len) * bend;
    const d = `M${a.x} ${a.y} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}`;
    segs += `<path class="route-ink" d="${d}"/><path class="route-sand" d="${d}"/><path class="route" id="seg-${i}" d="${d}"/>`;
  }
  let nodeSvg = '';
  LEVELS.forEach((l, i) => {
    const n = nodes[i];
    nodeSvg += `<g class="map-node" data-i="${i}" transform="translate(${n.x} ${n.y})" role="button" aria-label="Level ${l.id} ${l.name}">
      <ellipse cx="0" cy="12" rx="30" ry="9" fill="rgba(20,30,60,.25)"/>
      <g class="ring"><circle class="ink" r="24" fill="#fff" stroke-width="4"/><circle class="core ink" r="15"/></g>
      <g class="lock"><rect class="ink" x="-7" y="-4" width="14" height="11" rx="2" fill="#fff"/><path d="M-4 -4 V-8 A4 4 0 0 1 4 -8 V-4" fill="none" stroke="${INK}" stroke-width="3"/></g>
      <g class="flag"><path d="M2 -40 V-14" stroke="${INK}" stroke-width="3"/><path class="ink" d="M3 -40 L20 -34 L3 -28 Z" fill="#ff5a5a"/></g>
      <g class="star"><path class="ink" d="M0 -46 L5 -36 L16 -35 L8 -28 L10 -17 L0 -23 L-10 -17 L-8 -28 L-16 -35 L-5 -36 Z" fill="#ffcf3a"/></g>
      <g transform="translate(0 40)"><rect class="ink" x="-23" y="-12" width="46" height="23" rx="11.5" fill="#fff"/><text class="nlabel" y="5" text-anchor="middle">${l.id}</text></g>
    </g>`;
  });
  const flowers = [[130, 515], [205, 432], [118, 470], [245, 505], [185, 545], [160, 420]]
    .map(([x, y], i) => `<circle class="ink" cx="${x}" cy="${y}" r="5" fill="${['#ff7fb8', '#ffcf3a', '#ffffff'][i % 3]}" stroke-width="2"/>`).join('');
  const waves = [[80, 110], [420, 70], [700, 60], [960, 420], [40, 300], [560, 600], [880, 590], [250, 600]]
    .map(([x, y]) => `<path class="wave" d="M${x - 16} ${y} q8 -7 16 0 t16 0" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`).join('');
  return `<svg viewBox="0 0 1000 620" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" aria-label="Weltkarte der Katzeninsel">
  <style>${MAP_STYLE}</style>
  <defs>
    <linearGradient id="mg-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#58b6ff"/><stop offset="1" stop-color="#2f8fe0"/></linearGradient>
    <linearGradient id="mg-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fe06a"/><stop offset="1" stop-color="#5cbf4a"/></linearGradient>
    <linearGradient id="mg-snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe3f7"/></linearGradient>
  </defs>
  <rect x="-1500" y="-1500" width="4000" height="3600" fill="url(#mg-sea)"/>
  ${waves}
  <path d="M90 470 C60 380 120 300 200 250 C260 150 400 128 520 170 C620 110 760 96 860 128 C960 160 985 262 942 332 C992 420 932 522 820 542 C700 582 560 562 450 562 C330 592 180 582 120 542 C92 522 96 500 90 470 Z" fill="none" stroke="${INK}" stroke-width="44" stroke-linejoin="round"/>
  <path d="M90 470 C60 380 120 300 200 250 C260 150 400 128 520 170 C620 110 760 96 860 128 C960 160 985 262 942 332 C992 420 932 522 820 542 C700 582 560 562 450 562 C330 592 180 582 120 542 C92 522 96 500 90 470 Z" fill="none" stroke="#f4dca6" stroke-width="36" stroke-linejoin="round"/>
  <path class="ink" d="M90 470 C60 380 120 300 200 250 C260 150 400 128 520 170 C620 110 760 96 860 128 C960 160 985 262 942 332 C992 420 932 522 820 542 C700 582 560 562 450 562 C330 592 180 582 120 542 C92 522 96 500 90 470 Z" fill="url(#mg-grass)"/>
  <path d="M700 380 L770 300 L812 340 L846 296 L920 392 Z" class="ink" fill="#a9c3dc"/>
  <path d="M752 320 L770 300 L790 320 L780 326 L770 318 L760 328 Z M834 312 L846 296 L860 314 L852 318 L846 312 L840 320 Z" fill="url(#mg-snow)" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
  ${pine(700, 470, 0.9, true)}${pine(842, 470, 0.8, true)}${pine(890, 446, 0.7, true)}
  <path class="ink" d="M400 470 Q410 380 470 372 Q540 372 548 470 Z" fill="#7a6aa8"/>
  <path class="ink" d="M446 470 Q448 420 470 418 Q494 420 494 470 Z" fill="#2a2140"/>
  <path class="ink" d="M412 470 L420 446 L428 470 Z M520 470 L528 438 L538 470 Z" fill="#c9a8ff"/>
  ${house(560, 300, '#5a6ad0', 0.9)}${house(660, 216, '#c45b4b', 0.85)}${house(690, 300, '#3f4fa8', 0.75)}
  <path class="ink" d="M820 230 L820 168 L846 150 L846 168 L872 150 L872 168 L898 150 L898 168 L924 150 L924 230 Z" fill="#8a7f8c"/>
  <rect class="ink" x="900" y="96" width="16" height="58" fill="#6a6070"/>
  <circle class="smoke" cx="908" cy="90" r="9" fill="#d8d0dc" stroke="${INK}" stroke-width="2"/>
  <circle class="smoke b" cx="908" cy="90" r="9" fill="#d8d0dc" stroke="${INK}" stroke-width="2"/>
  <rect x="836" y="196" width="12" height="12" fill="#ffd27a" stroke="${INK}" stroke-width="2"/><rect x="862" y="196" width="12" height="12" fill="#ffd27a" stroke="${INK}" stroke-width="2"/>
  ${tree(96, 412, 1)}${tree(232, 536, 0.9, '#43a83a')}${tree(372, 520, 0.85)}${tree(560, 520, 0.9, '#43a83a')}${tree(250, 380, 0.8)}
  ${flowers}
  ${cloud(240, 196, 0.9)}${cloud(372, 214, 0.75)}${cloud(150, 150, 0.6)}
  <g transform="translate(940 560)"><path class="ink" d="M-26 0 L26 0 L18 12 L-18 12 Z" fill="#c45b4b"/><path d="M0 0 V-34" stroke="${INK}" stroke-width="3"/><path class="ink" d="M2 -32 L22 -6 L2 -6 Z" fill="#fff"/></g>
  ${segs}
  ${nodeSvg}
  <g id="map-avatar"><g class="bob"><image id="map-avatar-img" x="-40" y="-74" width="80" height="70"/></g></g>
</svg>`;
}

// ------------------------------------------------------------------ UI class
export class UI {
  constructor(game) {
    this.game = game;
    this.base = null;
    this.stack = [];
    this.focusMemo = new Map();
    this.hud = {};
    this.bubbles = new Map();
    this.pops = [];
    this.touchSeen = false;
    this.labelsEl = $('labels');
    this.mapSel = 0;
    this.avatar = { index: 0, walk: null, facing: 1, frameT: 0 };
    this.avatarFrames = {};
    this.resetArmed = 0;
    this.icons = makeIcons();
    injectIconCss(this.icons);
    this.titleCat = new TitleCat($('title-cat'));
    this.buildCredits();
    this.buildMap();
    this.bind();
  }

  // ---------------------------------------------------------------- events
  bind() {
    document.addEventListener('click', (e) => {
      const buy = e.target.closest('[data-buy]');
      if (buy && !buy.disabled) {
        const [kind, id] = buy.dataset.buy.split(':');
        this.game.buy(kind, id);
        return;
      }
      const equip = e.target.closest('[data-equip]');
      if (equip) {
        this.game.equipBadge(equip.dataset.equip);
        this.renderShop();
        return;
      }
      const key = e.target.closest('[data-ctl-key]');
      if (key) {
        const [i, a] = key.dataset.ctlKey.split(':');
        this.startKeyCapture(+i, a);
        return;
      }
      const pre = e.target.closest('[data-ctl-preset]');
      if (pre) {
        const [i, id] = pre.dataset.ctlPreset.split(':');
        this.applyPreset(+i, id);
        return;
      }
      const b = e.target.closest('[data-action]');
      if (b && !b.disabled) {
        this.game.audio.unlock();
        this.action(b.dataset.action, b);
        return;
      }
      const s = e.target.closest('[data-set]');
      if (s) {
        let v = s.dataset.value;
        if (v === 'true') v = true;
        else if (v === 'false') v = false;
        this.game.setSetting(s.dataset.set, v);
      }
    });
    $('ctl-grid').addEventListener('change', (e) => {
      const sel = e.target.closest('[data-ctl-dev]');
      if (sel) this.setDevice(+sel.dataset.ctlDev, sel.value);
    });
    window.addEventListener('gamepadconnected', () => this.onPadsChanged());
    window.addEventListener('gamepaddisconnected', () => this.onPadsChanged());
    $('opt-music').addEventListener('input', (e) => this.game.setSetting('music', +e.target.value));
    $('opt-sfx').addEventListener('input', (e) => this.game.setSetting('sfx', +e.target.value));
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('pointerdown', (e) => {
      this.game.audio.unlock();
      if (e.pointerType === 'touch' && !this.touchSeen) {
        this.touchSeen = true;
        this.updateTouch();
      }
    }, { passive: true });
    $('map-canvas').addEventListener('click', (e) => {
      const n = e.target.closest('.map-node');
      if (!n) return;
      const i = +n.dataset.i;
      if (i === this.mapSel && this.game.save.isUnlocked(LEVELS[i].id)) this.action('start-level');
      else this.selectLevel(i);
    });
  }

  action(name) {
    const g = this.game;
    switch (name) {
      case 'play': g.openMap(); break;
      case 'title': g.openTitle(); break;
      case 'options': this.open('options'); break;
      case 'controls': this.open('controls'); break;
      case 'ctl-reset': this.resetControls(); break;
      case 'help': this.open('help'); break;
      case 'credits': this.open('credits'); break;
      case 'shop': this.open('shop'); break;
      case 'badge-prev': this.cycleBadge(-1); break;
      case 'badge-next': this.cycleBadge(1); break;
      case 'start-level': {
        const l = LEVELS[this.mapSel];
        if (g.save.isUnlocked(l.id)) g.startLevel(l.id);
        break;
      }
      case 'pause': g.pause(); break;
      case 'resume': g.resume(); break;
      case 'restart': g.restartFromMenu(); break;
      case 'quit': g.quitToMap(); break;
      case 'back': this.back(); break;
      case 'results-ok': g.afterResults(); break;
      case 'gameover-ok': g.afterGameOver(); break;
      case 'reset-save': this.resetSave(); break;
    }
  }

  onKey(e) {
    const g = this.game;
    if (g.mode === 'play' && !this.stack.length) {
      const a = document.activeElement;
      if (a && a !== document.body && a.blur) a.blur();
      return;
    }
    if (g.mode === 'loading') return;
    const k = e.code;
    if (k === 'Escape' || (k === 'KeyP' && this.top() === 'pause')) {
      e.preventDefault();
      this.back();
      return;
    }
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[k];
    if (!dir) {
      if ((k === 'Enter' || k === 'Space') && !this.stack.length && this.base === 'map') {
        const a = document.activeElement;
        if (!a || a === document.body || !a.closest('#screen-map')) {
          e.preventDefault();
          this.action('start-level');
        }
      }
      return;
    }
    const a = document.activeElement;
    if (a && a.type === 'range' && (dir === 'left' || dir === 'right')) return;
    if (a && a.tagName === 'SELECT' && (dir === 'up' || dir === 'down')) return;
    e.preventDefault();
    this.navigate(dir);
  }

  /** Gamepad menu edges from Input.menuPad(). */
  pad(edges) {
    for (const ed of edges) {
      if (ed === 'confirm') {
        const a = document.activeElement;
        if (a && a !== document.body && a.click) a.click();
        else if (this.base === 'map' && !this.stack.length) this.action('start-level');
        else this.focusFirst();
      } else if (ed === 'back') this.back();
      else if (ed === 'pause') {
        if (this.top() === 'pause') this.back();
      } else this.navigate(ed);
    }
  }

  navigate(dir) {
    if (!this.stack.length && this.base === 'map' && (dir === 'left' || dir === 'right')) {
      this.selectLevel(this.mapSel + (dir === 'right' ? 1 : -1), true);
      return;
    }
    const scr = this.topEl();
    if (!scr) return;
    const items = [...scr.querySelectorAll('button:not([disabled]), input, select')].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const a = document.activeElement;
    if (a && a.tagName === 'SELECT' && (dir === 'left' || dir === 'right')) {
      const i = a.selectedIndex + (dir === 'left' ? -1 : 1);
      if (i >= 0 && i < a.options.length) {
        a.selectedIndex = i;
        a.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return;
    }
    if (a && a.matches('.seg button') && (dir === 'left' || dir === 'right')) {
      const sib = dir === 'left' ? a.previousElementSibling : a.nextElementSibling;
      if (sib) {
        sib.focus();
        sib.click();
      }
      return;
    }
    let i = items.indexOf(a);
    if (i < 0) {
      this.focusFirst();
      return;
    }
    const step = dir === 'up' || dir === 'left' ? -1 : 1;
    i = (i + step + items.length) % items.length;
    items[i].focus();
  }

  // ---------------------------------------------------------------- screens
  top() {
    return this.stack.length ? this.stack[this.stack.length - 1] : this.base;
  }

  topEl() {
    const t = this.top();
    return t && t !== 'play' ? $('screen-' + t) : null;
  }

  focusFirst() {
    const scr = this.topEl();
    if (!scr) return;
    const remembered = this.focusMemo.get(this.top());
    if (remembered && remembered.offsetParent !== null && !remembered.disabled) {
      remembered.focus({ preventScroll: true });
      return;
    }
    const el = scr.querySelector('.btn-primary:not([disabled])') || scr.querySelector('button:not([disabled])');
    if (el) el.focus({ preventScroll: true });
  }

  rememberFocus() {
    const a = document.activeElement;
    const t = this.top();
    if (t && a && a !== document.body) this.focusMemo.set(t, a);
  }

  /** Base screens: title | map | play */
  showBase(name) {
    this.closeAll();
    this.base = name;
    for (const b of BASES) $('screen-' + b).classList.toggle('hidden', b !== name);
    $('hud').classList.toggle('hidden', name !== 'play');
    if (name !== 'play') {
      $('banner').classList.add('hidden');
      this.clearLabels();
    }
    if (name === 'map') this.updateMap(true);
    if (name === 'title') this.updateTitle();
    this.updateTouch();
    this.game.input.menuPad();
    if (name !== 'play') requestAnimationFrame(() => this.focusFirst());
    else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  open(name) {
    this.rememberFocus();
    if (this.stack.includes(name)) this.stack = this.stack.filter((s) => s !== name);
    this.stack.push(name);
    if (name === 'options') this.syncSettings();
    if (name === 'controls') {
      this.syncSettings();
      this.renderControls();
    }
    if (name === 'shop') this.renderShop();
    for (const m of MODALS) $('screen-' + m).classList.toggle('hidden', !this.stack.includes(m));
    // only the top modal is visible, the others wait underneath
    for (const m of this.stack) $('screen-' + m).classList.toggle('hidden', m !== name);
    this.updateTouch();
    this.game.input.menuPad();
    requestAnimationFrame(() => this.focusFirst());
  }

  close() {
    if (this.top() === 'controls') this.game.input.cancelCapture();
    const name = this.stack.pop();
    if (!name) return;
    $('screen-' + name).classList.add('hidden');
    const t = this.top();
    if (this.stack.length) $('screen-' + t).classList.remove('hidden');
    if (name === 'shop' && this.base === 'map') this.updateMap(false);
    this.updateTouch();
    requestAnimationFrame(() => this.focusFirst());
  }

  closeAll() {
    for (const m of MODALS) $('screen-' + m).classList.add('hidden');
    this.stack = [];
  }

  back() {
    const t = this.top();
    if (t === 'results') return this.action('results-ok');
    if (t === 'gameover') return this.action('gameover-ok');
    if (this.stack.length) {
      this.close();
      if (!this.stack.length && this.base === 'play') this.game.resume();
      return;
    }
    if (this.base === 'map') this.game.openTitle();
  }

  // ---------------------------------------------------------------- settings
  syncSettings() {
    const s = this.game.settings;
    for (const b of document.querySelectorAll('[data-set]')) {
      const v = b.dataset.value;
      const cur = String(s[b.dataset.set]);
      b.setAttribute('aria-checked', v === cur ? 'true' : 'false');
    }
    $('opt-music').value = s.music;
    $('opt-sfx').value = s.sfx;
    $('mp-players').textContent = this.controlsSummary();
  }

  // ---------------------------------------------------------------- players & keys
  /** Short text such as "1: WASD · 2: Pfeiltasten". */
  controlsSummary() {
    const s = this.game.settings;
    if (s.players === 1) return 'Allein · ' + this.deviceName(0);
    const parts = [];
    for (let i = 0; i < s.players; i++) parts.push(`${i + 1}: ${this.deviceName(i)}`);
    return parts.join(' · ');
  }

  deviceName(i) {
    const s = this.game.settings;
    const c = s.controls[i];
    if (c.dev === 'pad') return `Gamepad ${c.pad + 1}`;
    if (c.dev === 'all' && s.players === 1) return 'alle Tasten';
    const id = Object.keys(KEY_PRESETS).find((k) => ACTIONS.every((a) => KEY_PRESETS[k].keys[a] === c.keys[a]));
    return id ? KEY_PRESETS[id].name : 'eigene Tasten';
  }

  renderControls() {
    const g = this.game;
    const s = g.settings;
    const inp = g.input;
    const n = s.players;
    const solo = n === 1;
    const padCount = inp.pads().length;
    $('ctl-note').textContent = solo
      ? 'Allein spielst du mit den Standardtasten – oder du wählst eigene.'
      : 'Jede Katze braucht eigene Tasten oder ein eigenes Gamepad. Klicke auf eine Taste und drücke dann die neue.';
    $('ctl-pads').textContent = padCount
      ? `Verbunden: ${padCount} Gamepad${padCount > 1 ? 's' : ''}.`
      : 'Kein Gamepad erkannt. Ein angeschlossenes Gamepad erscheint, sobald du eine Taste darauf drückst.';
    const html = [];
    for (let i = 0; i < n; i++) {
      const c = s.controls[i];
      const look = PLAYER_LOOKS[i];
      const opts = [];
      if (i === 0) opts.push(['all', solo ? 'Standard (alle Tasten, Gamepad, Touch)' : 'Tastatur + freie Gamepads']);
      opts.push(['keys', 'Tastatur']);
      for (let k = 0; k < 4; k++) opts.push(['pad' + k, `Gamepad ${k + 1}`]);
      const cur = c.dev === 'pad' ? 'pad' + c.pad : c.dev;
      let body = '';
      if (c.dev === 'pad') {
        body = '<p class="ctl-hint">Steuerkreuz oder Stick: laufen · A: springen · X oder B: rennen · Start: Pause</p>';
        if (c.pad >= padCount) body += `<p class="ctl-warn">Gamepad ${c.pad + 1} ist gerade nicht verbunden.</p>`;
      } else if (c.dev === 'all' && solo) {
        body = '<p class="ctl-hint">Pfeiltasten oder WASD: laufen · Leertaste, ↑ oder W: springen · Shift: rennen · Esc: Pause. Gamepad und Touch gehen auch.</p>';
      } else {
        const rows = KEY_ORDER.map((a) => {
          const k = c.keys[a];
          return `<span>${ACTION_NAMES[a]}</span><button class="key-btn${k ? '' : ' empty'}" data-ctl-key="${i}:${a}" aria-label="${ACTION_NAMES[a]}: ${k ? esc(inp.keyLabel(k)) : 'keine Taste'} – ändern">${k ? esc(inp.keyLabel(k)) : 'frei'}</button>`;
        }).join('');
        const presets = Object.entries(KEY_PRESETS).map(([id, p]) => `<button class="btn btn-tiny" data-ctl-preset="${i}:${id}">${p.name}</button>`).join('');
        body = `<div class="ctl-keys">${rows}</div><div class="ctl-presets"><small>Vorlage:</small>${presets}</div>`;
        const missing = KEY_ORDER.filter((a) => !c.keys[a]).map((a) => ACTION_NAMES[a]);
        if (missing.length) body += `<p class="ctl-warn">Noch ohne Taste: ${missing.join(', ')}</p>`;
      }
      html.push(`<div class="ctl-card" style="--tag:${look.tag}">
        <div class="ctl-head"><span class="ctl-dot">${i + 1}</span><b>Spieler ${i + 1}</b><span>${look.name}, ${look.color}</span></div>
        <label class="ctl-dev">Steuerung <select data-ctl-dev="${i}">${opts.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        ${body}
      </div>`);
    }
    $('ctl-grid').innerHTML = html.join('');
    $('mp-players').textContent = this.controlsSummary();
  }

  controlsChanged(focusSel) {
    const g = this.game;
    g.save.save();
    if (g.world && g.mode === 'play') g.input.configure(g.world.players.length, g.settings.controls);
    if (this.top() === 'controls') {
      this.renderControls();
      if (focusSel) {
        const el = $('ctl-grid').querySelector(focusSel);
        if (el) el.focus({ preventScroll: true });
      }
    }
    $('mp-players').textContent = this.controlsSummary();
  }

  onPadsChanged() {
    if (this.top() === 'controls' && !this.game.input.capture) this.renderControls();
  }

  setDevice(i, val) {
    const s = this.game.settings;
    const c = s.controls[i];
    const prev = { dev: c.dev, pad: c.pad };
    if (val.startsWith('pad')) {
      const pad = +val.slice(3);
      // a gamepad belongs to one player: whoever had it takes this player's old device
      for (let j = 0; j < s.players; j++) {
        const o = s.controls[j];
        if (j === i || o.dev !== 'pad' || o.pad !== pad) continue;
        o.dev = prev.dev === 'all' && j !== 0 ? 'keys' : prev.dev;
        o.pad = prev.pad;
      }
      c.dev = 'pad';
      c.pad = pad;
    } else c.dev = val === 'all' && i !== 0 ? 'keys' : val;
    this.controlsChanged(`[data-ctl-dev="${i}"]`);
  }

  startKeyCapture(i, action) {
    const g = this.game;
    const btn = $('ctl-grid').querySelector(`[data-ctl-key="${i}:${action}"]`);
    if (!btn) return;
    btn.classList.add('wait');
    btn.textContent = 'Taste …';
    g.input.captureKey((code) => {
      if (code && g.input.isReserved(code)) {
        this.toast(`${g.input.keyLabel(code)} ist für das Menü reserviert – bitte eine andere Taste wählen.`, 3000);
      } else if (code) this.assignKey(i, action, code);
      this.controlsChanged(`[data-ctl-key="${i}:${action}"]`);
    });
  }

  assignKey(i, action, code) {
    const g = this.game;
    const s = g.settings;
    const mine = s.controls[i];
    const old = mine.keys[action];
    const freed = new Set();
    s.controls.forEach((c, j) => {
      for (const a of ACTIONS) {
        if (c.keys[a] !== code || (j === i && a === action)) continue;
        if (j === i) c.keys[a] = old; // swap within one player
        else {
          c.keys[a] = null;
          freed.add(j + 1);
        }
      }
    });
    mine.keys[action] = code;
    if (freed.size) this.toast(`${g.input.keyLabel(code)} war bei Spieler ${[...freed].join(', ')} belegt und ist dort jetzt frei.`, 3200);
  }

  applyPreset(i, id) {
    const g = this.game;
    const s = g.settings;
    const keys = presetKeys(id);
    const codes = new Set(Object.values(keys));
    const freed = new Set();
    s.controls.forEach((c, j) => {
      if (j === i) return;
      for (const a of ACTIONS) {
        if (!codes.has(c.keys[a])) continue;
        c.keys[a] = null;
        freed.add(j + 1);
      }
    });
    s.controls[i].keys = keys;
    if (freed.size) this.toast(`Einige Tasten von ${KEY_PRESETS[id].name} waren bei Spieler ${[...freed].join(', ')} belegt und sind dort jetzt frei.`, 3400);
    this.controlsChanged(`[data-ctl-preset="${i}:${id}"]`);
  }

  resetControls() {
    this.game.settings.controls = defaultControls();
    this.toast('Standardsteuerung wiederhergestellt.');
    this.controlsChanged();
  }

  touchWanted() {
    const t = this.game.settings.touch;
    if (t === 'on') return true;
    if (t === 'off') return false;
    return this.touchSeen || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  }

  updateTouch() {
    const show = this.base === 'play' && !this.stack.length && this.touchWanted();
    $('touch').classList.toggle('hidden', !show);
  }

  updateTitle() {
    const note = this.game.save.persistent ? 'Spielstand wird im Browser gespeichert.' : 'Speichern ist hier nicht möglich – der Fortschritt gilt nur bis zum Neuladen.';
    $('save-note').textContent = note;
    this.titleCat.style = this.game.settings.style;
    this.syncSettings();
  }

  resetSave() {
    const btn = document.querySelector('[data-action="reset-save"]');
    const now = performance.now();
    if (now - this.resetArmed < 4000) {
      this.resetArmed = 0;
      btn.textContent = 'Spielstand löschen';
      this.game.resetSave();
      this.toast('Spielstand gelöscht.');
      return;
    }
    this.resetArmed = now;
    btn.textContent = 'Wirklich löschen?';
    setTimeout(() => {
      if (performance.now() - this.resetArmed >= 3900) btn.textContent = 'Spielstand löschen';
    }, 4000);
  }

  // ---------------------------------------------------------------- feedback
  toast(text, ms = 2200) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  banner(text, sub = '', cls = '') {
    const b = $('banner');
    b.className = cls;
    $('banner-text').textContent = text;
    const s = $('banner-sub');
    s.textContent = sub;
    s.classList.toggle('hidden', !sub);
    b.style.animation = 'none';
    void b.offsetWidth;
    b.style.animation = '';
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.add('hidden'), 2400);
  }

  loading(on, text = 'Lädt …') {
    $('loading').classList.toggle('hidden', !on);
    $('loading-text').textContent = text;
  }

  fade(on) {
    $('fade').classList.toggle('on', on);
    return new Promise((r) => setTimeout(r, 360));
  }

  // ---------------------------------------------------------------- in-game
  onEvent(ev) {
    switch (ev.type) {
      case 'score':
        this.addPop(ev.x, ev.y - 0.2, fmt(ev.n));
        break;
      case 'life':
        this.addPop(ev.x, ev.y - 0.5, '1-UP', 'big');
        break;
      case 'wonderStart':
        this.banner(WONDER_NAMES[ev.wonder] || 'Wunder!', 'Wunder!', 'wonder');
        break;
      case 'bossStart':
        this.banner('König Saugomat', 'Boss');
        break;
      case 'checkpoint':
        this.toast('Kontrollpunkt erreicht!', 1400);
        break;
    }
  }

  addPop(x, y, text, cls = '') {
    const el = document.createElement('div');
    el.className = 'pop ' + cls;
    el.textContent = text;
    this.labelsEl.appendChild(el);
    this.pops.push({ el, x, y, t: 0 });
  }

  clearLabels() {
    for (const el of this.bubbles.values()) el.remove();
    this.bubbles.clear();
    for (const p of this.pops) p.el.remove();
    this.pops = [];
  }

  updateLabels(dt) {
    const g = this.game;
    const w = g.world;
    const r = g.renderer;
    if (!w || !r) return;
    const vw = window.innerWidth;
    const seen = new Set();
    for (const e of w.entities) {
      if (e.kind !== 'bird') continue;
      seen.add(e);
      let el = this.bubbles.get(e);
      if (e.talk <= 0.01) {
        if (el) el.style.opacity = '0';
        continue;
      }
      if (!el) {
        el = document.createElement('div');
        el.className = 'bubble';
        el.textContent = e.text;
        this.labelsEl.appendChild(el);
        el._w = el.offsetWidth;
        this.bubbles.set(e, el);
      }
      const p = r.worldToScreen(e.x + e.w / 2, e.y - 0.25);
      const half = (el._w || 200) / 2 + 8;
      const x = Math.max(half, Math.min(vw - half, p.x));
      el.style.opacity = e.talk.toFixed(2);
      el.style.left = x.toFixed(1) + 'px';
      el.style.top = p.y.toFixed(1) + 'px';
    }
    for (const [e, el] of this.bubbles) {
      if (!seen.has(e)) {
        el.remove();
        this.bubbles.delete(e);
      }
    }
    const keep = [];
    for (const p of this.pops) {
      p.t += dt;
      p.y -= dt * 1.2;
      if (p.t > 0.95) {
        p.el.remove();
        continue;
      }
      const s = r.worldToScreen(p.x, p.y);
      p.el.style.left = s.x.toFixed(1) + 'px';
      p.el.style.top = s.y.toFixed(1) + 'px';
      p.el.style.opacity = p.t > 0.65 ? (1 - (p.t - 0.65) / 0.3).toFixed(2) : '1';
      keep.push(p);
    }
    this.pops = keep;
  }

  setHud(key, value, fn) {
    if (this.hud[key] === value) return;
    this.hud[key] = value;
    fn(value);
  }

  updateHud() {
    const g = this.game;
    const s = g.session;
    const w = g.world;
    if (!s || !w) return;
    this.setHud('lives', s.lives, (v) => ($('hud-lives').textContent = v));
    this.setHud('coins', s.coins, (v) => ($('hud-coins').textContent = v));
    this.setHud('score', s.score, (v) => ($('hud-score').textContent = String(v).padStart(7, '0')));
    this.setHud('level', w.def.id, (v) => ($('hud-level').textContent = v));
    const bigKey = s.bigCoins.map((b, i) => (b ? 2 : s.savedBig && s.savedBig[i] ? 1 : 0)).join('');
    this.setHud('big', bigKey, (v) => {
      const spans = $('hud-big').children;
      for (let i = 0; i < 3; i++) {
        spans[i].classList.toggle('got', v[i] === '2');
        spans[i].classList.toggle('had', v[i] === '1');
      }
    });
    const wd = w.wonder;
    this.setHud('wonderOn', wd.active, (v) => $('hud-wonder').classList.toggle('hidden', !v));
    if (wd.active) {
      let k;
      let name;
      if (wd.t < wd.duration) {
        k = 1 - wd.t / wd.duration;
        name = WONDER_NAMES[wd.type] || 'Wunder!';
      } else {
        k = Math.max(0, 1 - (wd.t - wd.duration) / 14);
        name = 'Schnapp dir den Mondstein!';
      }
      $('hud-wonder-bar').style.transform = `scaleX(${k.toFixed(3)})`;
      this.setHud('wonderName', name, (v) => ($('hud-wonder-name').textContent = v));
    }
  }

  resetHud() {
    this.hud = {};
  }

  /** Called once per rendered frame. */
  frame(dt) {
    if (this.base === 'title' && !this.stack.length) this.titleCat.frame(dt);
    else if (this.base === 'map') this.updateAvatar(dt);
    else if (this.base === 'play') {
      this.updateHud();
      this.updateLabels(dt);
    }
  }

  // ---------------------------------------------------------------- credits
  buildCredits() {
    const ul = $('credits-list');
    ul.textContent = '';
    for (const c of MODEL_CREDITS) {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = c.title;
      li.appendChild(b);
      li.appendChild(document.createTextNode(` von ${c.author} – ${c.license} – `));
      const a = document.createElement('a');
      a.href = c.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = c.url.replace(/^https?:\/\//, '');
      li.appendChild(a);
      if (c.note) li.appendChild(document.createTextNode(` (${c.note})`));
      ul.appendChild(li);
    }
  }

  // ---------------------------------------------------------------- map
  buildMap() {
    const host = $('map-canvas');
    host.innerHTML = buildMapSvg();
    this.mapSvg = host.querySelector('svg');
    this.segEls = LEVELS.slice(0, -1).map((_, i) => this.mapSvg.querySelector('#seg-' + i));
    this.nodeEls = [...this.mapSvg.querySelectorAll('.map-node')];
    this.avatarEl = this.mapSvg.querySelector('#map-avatar');
    this.avatarImg = this.mapSvg.querySelector('#map-avatar-img');
  }

  catFrames(form) {
    if (this.avatarFrames[form]) return this.avatarFrames[form];
    const P = { outline: true, real: false, lw: 0.05, ink: INK, ts: 100 };
    const make = (pose, phase) => canvasIcon(160, (ctx) => {
      ctx.translate(80, 150);
      const s = form === 'small' ? 120 : 92;
      ctx.scale(s, s);
      drawCat(ctx, P, { form, pose, phase, t: 0.4, blink: false, look: 0 });
    });
    const frames = { idle: make('idle', 0), walk: [0, 1, 2, 3].map((i) => make('walk', (i * Math.PI) / 2)) };
    this.avatarFrames[form] = frames;
    return frames;
  }

  updateMap(placeAvatar) {
    const save = this.game.save;
    const d = save.data;
    LEVELS.forEach((l, i) => {
      const st = save.level(l.id);
      const unlocked = save.isUnlocked(l.id);
      const stones = (st.stoneGoal ? 1 : 0) + (st.stoneWonder ? 1 : 0);
      const complete = st.cleared && st.bigCoins.every(Boolean) && stones === (l.wonder ? 2 : 1);
      const n = this.nodeEls[i];
      n.classList.toggle('locked', !unlocked);
      n.classList.toggle('cleared', st.cleared && !complete);
      n.classList.toggle('complete', complete);
      if (i < this.segEls.length) this.segEls[i].classList.toggle('locked', !save.isUnlocked(LEVELS[i + 1].id));
    });
    const tot = save.totals();
    $('map-lives').textContent = d.lives;
    $('map-coins').textContent = d.coins;
    $('map-stones').textContent = `${tot.stones}/${tot.maxStones}`;
    if (placeAvatar) {
      let idx = LEVELS.findIndex((l) => l.id === d.lastLevel);
      if (idx < 0 || !save.isUnlocked(LEVELS[idx].id)) idx = 0;
      this.mapSel = idx;
      this.avatar.index = idx;
      this.avatar.walk = null;
      this.placeAvatar(LEVEL_INFO[LEVELS[idx].id]);
    }
    this.frames = this.catFrames(d.power || 'small');
    this.avatarImg.setAttribute('href', this.frames.idle);
    this.renderPanel();
  }

  placeAvatar(pt) {
    const f = this.avatar.facing;
    this.avatarEl.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${(pt.y - 10).toFixed(1)}) scale(${f} 1)`);
  }

  selectLevel(i, fromKey = false) {
    if (i < 0 || i >= LEVELS.length) return;
    const l = LEVELS[i];
    if (!this.game.save.isUnlocked(l.id)) {
      if (!fromKey || i === this.mapSel + 1) this.toast(`Schaffe zuerst Level ${LEVELS[i - 1].id}!`);
      return;
    }
    if (i === this.mapSel && !this.avatar.walk) return;
    this.mapSel = i;
    // remember where Mika stands on the map, also across reloads
    this.game.save.data.lastLevel = l.id;
    this.game.save.save();
    this.walkTo(i);
    this.renderPanel();
    this.game.audio.sfx('select');
  }

  walkTo(target) {
    const from = this.avatar.walk ? this.avatar.walk.to : this.avatar.index;
    const startIdx = this.avatar.walk ? this.avatar.index : from;
    if (startIdx === target) {
      this.avatar.walk = null;
      this.avatar.index = target;
      this.placeAvatar(LEVEL_INFO[LEVELS[target].id]);
      return;
    }
    const dir = target > startIdx ? 1 : -1;
    const parts = [];
    for (let i = startIdx; i !== target; i += dir) {
      const seg = this.segEls[Math.min(i, i + dir)];
      parts.push({ seg, len: seg.getTotalLength(), reverse: dir < 0 });
    }
    const total = parts.reduce((n, p) => n + p.len, 0);
    this.avatar.walk = { parts, total, d: 0, speed: Math.max(260, total / 1.4), to: target };
  }

  updateAvatar(dt) {
    const av = this.avatar;
    if (!av.walk || !this.frames) return;
    const w = av.walk;
    w.d = Math.min(w.total, w.d + w.speed * dt);
    let d = w.d;
    let pt = null;
    for (const p of w.parts) {
      if (d <= p.len) {
        pt = p.seg.getPointAtLength(p.reverse ? p.len - d : d);
        break;
      }
      d -= p.len;
    }
    if (!pt) {
      const last = w.parts[w.parts.length - 1];
      pt = last.seg.getPointAtLength(last.reverse ? 0 : last.len);
    }
    if (av.last) {
      const dx = pt.x - av.last.x;
      if (Math.abs(dx) > 0.2) av.facing = dx > 0 ? 1 : -1;
    }
    av.last = { x: pt.x, y: pt.y };
    this.placeAvatar(pt);
    av.frameT += dt;
    this.avatarImg.setAttribute('href', this.frames.walk[Math.floor(av.frameT * 10) % 4]);
    if (w.d >= w.total) {
      av.index = w.to;
      av.walk = null;
      av.last = null;
      this.avatarImg.setAttribute('href', this.frames.idle);
    }
  }

  renderPanel() {
    const save = this.game.save;
    const l = LEVELS[this.mapSel];
    const st = save.level(l.id);
    for (let i = 0; i < this.nodeEls.length; i++) this.nodeEls[i].classList.toggle('sel', i === this.mapSel);
    $('mp-id').textContent = 'Level ' + l.id;
    $('mp-name').textContent = l.name;
    $('mp-desc').textContent = LEVEL_INFO[l.id].desc;
    $('mp-big').innerHTML = st.bigCoins.map((b) => `<i class="${b ? 'got' : ''}"></i>`).join('');
    const stones = l.wonder ? [st.stoneWonder, st.stoneGoal] : [st.stoneGoal];
    $('mp-stones').innerHTML = stones.map((b) => `<i class="stone ${b ? 'got' : ''}"></i>`).join('');
    $('mp-best').textContent = st.cleared ? `Bestleistung: ${fmt(st.best)} Punkte` : 'Noch nicht geschafft';
    $('btn-start').textContent = st.cleared ? 'Nochmal!' : 'Los!';
    this.renderBadge();
  }

  badgeOptions() {
    const owned = this.game.save.data.badgesOwned;
    return [...BADGES.filter((b) => owned.includes(b.id)).map((b) => b.id), null];
  }

  cycleBadge(dir) {
    const opts = this.badgeOptions();
    let i = opts.indexOf(this.game.save.data.badge ?? null);
    if (i < 0) i = 0;
    i = (i + dir + opts.length) % opts.length;
    this.game.equipBadge(opts[i]);
    this.renderBadge();
    this.game.audio.sfx('select');
  }

  renderBadge() {
    const id = this.game.save.data.badge;
    const b = BADGES.find((x) => x.id === id);
    const el = $('mp-badge');
    el.querySelector('.badge-ico').innerHTML = BADGE_SVG[b ? b.id : 'none'];
    el.querySelector('b').textContent = b ? b.name : 'Ohne Abzeichen';
    el.querySelector('em').textContent = b ? b.desc : 'Für Profis: ganz ohne Hilfe spielen.';
  }

  // ---------------------------------------------------------------- shop
  renderShop() {
    const d = this.game.save.data;
    $('shop-coins').textContent = d.coins;
    const items = $('shop-items');
    items.innerHTML = '';
    for (const it of SHOP) {
      const start = START_ITEMS[it.id];
      const active = start && d.startItem === start;
      const blocked = start && d.startItem && !active;
      const maxed = it.id === 'life' && d.lives >= 99;
      const card = document.createElement('div');
      card.className = 'shop-item' + (active ? ' owned' : '');
      let label = `Kaufen · ${it.price}`;
      if (active) label = 'Bereit ✓';
      else if (blocked) label = 'Erst das andere nutzen';
      else if (maxed) label = 'Maximum erreicht';
      card.innerHTML = `<div class="top"><span class="badge-ico"><img src="${this.icons['shop-' + it.id]}" alt="" width="36" height="36"></span><b></b></div><p></p>` +
        `<button class="btn" data-buy="item:${it.id}" ${active || blocked || maxed || d.coins < it.price ? 'disabled' : ''}>${label}</button>`;
      card.querySelector('b').textContent = it.name;
      card.querySelector('p').textContent = it.desc;
      items.appendChild(card);
    }
    const badges = $('shop-badges');
    badges.innerHTML = '';
    for (const b of BADGES) {
      const owned = d.badgesOwned.includes(b.id);
      const worn = d.badge === b.id;
      const card = document.createElement('div');
      card.className = 'shop-item' + (owned ? ' owned' : '');
      let btn;
      if (!owned) btn = `<button class="btn" data-buy="badge:${b.id}" ${d.coins < b.price ? 'disabled' : ''}>Kaufen · ${b.price}</button>`;
      else if (worn) btn = '<button class="btn" disabled>Angelegt ✓</button>';
      else btn = `<button class="btn" data-equip="${b.id}">Anlegen</button>`;
      card.innerHTML = `<div class="top"><span class="badge-ico">${BADGE_SVG[b.id]}</span><b></b></div><p></p>${btn}`;
      card.querySelector('b').textContent = b.name;
      card.querySelector('p').textContent = b.desc;
      badges.appendChild(card);
    }
  }

  // ---------------------------------------------------------------- results
  showResults(r) {
    $('res-level').textContent = `${r.id} · ${r.name}`;
    $('res-coins').textContent = '+' + r.coins;
    $('res-big').innerHTML = r.big.map((b, i) => `<i class="${b ? 'got' : r.savedBig[i] ? 'had' : ''}"></i>`).join('');
    const st = (got, had) => `<i class="stone ${got ? 'got' : had ? 'had' : ''}"></i>`;
    $('res-stones').innerHTML = (r.wonder ? [st(r.stoneWonder, r.stoneWonderBefore), st(true)] : [st(true)]).join('');
    const lines = [];
    if (r.newBest) lines.push('Neue Bestleistung!');
    if (r.unlocked) lines.push(`Level ${r.unlocked} ist jetzt offen!`);
    if (r.allDone) lines.push('Alle Level geschafft – du bist eine echte Wunderkatze!');
    $('res-new').textContent = lines.join(' ');
    const el = $('res-score');
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / 900);
      el.textContent = fmt(r.score * (1 - Math.pow(1 - k, 3)));
      if (k < 1 && this.top() === 'results') requestAnimationFrame(step);
      else el.textContent = fmt(r.score);
    };
    this.open('results');
    requestAnimationFrame(step);
  }
}
