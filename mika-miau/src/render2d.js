// Canvas 2D renderer: draws a World in the playful or realistic style.
import { T, VIEW_TILES_H, THEMES, PLAYER_LOOKS } from './config.js';
import { TileArt } from './art2d/tiles.js';
import { drawCat, catPalette } from './art2d/cat.js';
import * as EN from './art2d/enemies.js';
import * as IT from './art2d/items.js';
import { drawBackground, BgCache } from './art2d/backgrounds.js';
import { propSet, propSprite } from './art2d/props.js';
import { circle, ell, rgba, starPath, hsl, rr } from './art2d/common.js';
import { lerp, damp, clamp, hash2 } from './util.js';

const GIANT_SCALE = 2.7 / 1.42;
const MAX_PARTICLES = 450;

export class Renderer2D {
  constructor(container, opts = {}) {
    this.kind = '2d';
    this.container = container;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'game-canvas';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.style = opts.style || 'playful';
    this.quality = opts.quality || 'high';
    this.bgCache = new BgCache();
    this.propCache = new BgCache();
    this.particles = [];
    this.ambient = [];
    this.time = 0;
    this.flipK = 0;
    this.wk = 0;
    this.flash = 0;
    this.flashColor = '#ffffff';
    this.world = null;
    this.goalState = new WeakMap();
    this.view = { camX: 0, camY: 0, sy: 1, shx: 0, shy: 0 };
    this.resize();
  }

  get real() {
    return this.style === 'realistic';
  }

  setStyle(style) {
    if (style === this.style) return;
    this.style = style;
    this.rebuild();
  }

  setQuality(q) {
    if (q === this.quality) return;
    this.quality = q;
    this.resize();
  }

  attach(world) {
    this.world = world;
    this.particles = [];
    this.flipK = world.gravityDir < 0 ? 1 : 0;
    this.wk = world.wonder.active ? 1 : 0;
    this.goalState = new WeakMap();
    this.computeMasks();
    this.placeProps();
    this.rebuild();
    this.initAmbient();
  }

  rebuild() {
    this.bgCache.clear();
    this.propCache.clear();
    this.tileArt = null;
    if (this.world) this.tileArt = new TileArt(this.world.theme, THEMES[this.world.theme], this.style, this.ts);
  }

  resize() {
    const r = this.container.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, { low: 1, medium: 1.5, high: 2, ultra: 2.5 }[this.quality] || 2);
    const W = Math.max(64, Math.round(r.width * dpr));
    const H = Math.max(64, Math.round(r.height * dpr));
    this.canvas.width = W;
    this.canvas.height = H;
    let ts = Math.floor(H / VIEW_TILES_H);
    if (W / ts < 16) ts = Math.floor(W / 16);
    ts = Math.max(10, ts);
    const changed = ts !== this.ts;
    this.ts = ts;
    this.W = W;
    this.H = H;
    this.dpr = dpr;
    this.viewW = W / ts;
    this.viewH = H / ts;
    if (changed || !this.tileArt) this.rebuild();
  }

  viewSize() {
    return { w: this.viewW, h: this.viewH };
  }

  destroy() {
    this.canvas.remove();
    this.world = null;
  }

  // ------------------------------------------------------------------ level analysis
  computeMasks() {
    const w = this.world;
    const W = w.w;
    const H = w.h;
    this.gmask = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) this.updateMask(x, y);
  }

  updateMask(x, y) {
    const w = this.world;
    if (x < 0 || y < 0 || x >= w.w || y >= w.h) return;
    const t = w.tile(x, y);
    const i = y * w.w + x;
    if (t === T.GROUND) {
      const g = (tx, ty) => tx < 0 || tx >= w.w || ty < 0 || ty >= w.h || w.tile(tx, ty) === T.GROUND;
      this.gmask[i] = (g(x, y - 1) ? 1 : 0) | (g(x + 1, y) ? 2 : 0) | (g(x, y + 1) ? 4 : 0) | (g(x - 1, y) ? 8 : 0);
    } else if (t === T.SEMI) {
      const s = (tx) => w.tile(tx, y) === T.SEMI;
      this.gmask[i] = (s(x + 1) ? 2 : 0) | (s(x - 1) ? 8 : 0);
    } else this.gmask[i] = 0;
  }

  placeProps() {
    const w = this.world;
    const set = propSet(w.theme);
    const blocked = new Set();
    for (const e of w.entities) {
      if (e.kind === 'tunnel' || e.kind === 'checkpoint' || e.kind === 'spring') blocked.add(Math.floor(e.cx) + ',' + Math.floor(e.y + e.h - 0.01));
      if (e.kind === 'goal') for (let x = Math.floor(e.poleX) - 1; x <= Math.ceil(e.houseX + 2); x++) blocked.add(x + ',*');
    }
    blocked.add(w.start.x + ',' + w.start.y);
    this.props = [];
    for (let y = 1; y < w.h; y++) {
      for (let x = 0; x < w.w; x++) {
        if (w.tile(x, y) !== T.GROUND || w.tile(x, y - 1) !== T.EMPTY) continue;
        if (y >= 2 && w.tile(x, y - 2) !== T.EMPTY) continue;
        if (blocked.has(x + ',' + (y - 1)) || blocked.has(x + ',*')) continue;
        const h = hash2(x, y, 1234);
        if (h < 0.11) this.props.push({ x: x + 0.5, y, back: true, type: set.back[Math.floor(hash2(x, y, 7) * set.back.length)], v: Math.floor(hash2(x, y, 8) * 4) });
        else if (h < 0.34) this.props.push({ x: x + 0.3 + hash2(x, y, 9) * 0.4, y, back: false, type: set.front[Math.floor(hash2(x, y, 10) * set.front.length)], v: Math.floor(hash2(x, y, 11) * 4) });
      }
    }
  }

  // ------------------------------------------------------------------ events -> particles
  spawn(p) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    p.t = 0;
    p.vx = p.vx || 0;
    p.vy = p.vy || 0;
    p.g = p.g || 0;
    p.rot = p.rot || 0;
    p.vr = p.vr || 0;
    this.particles.push(p);
  }

  burst(type, x, y, n, speed, opts = {}) {
    for (let i = 0; i < n; i++) {
      const a = opts.angle !== undefined ? opts.angle + (Math.random() - 0.5) * (opts.spread || 1) : Math.random() * Math.PI * 2;
      const s = speed * (0.5 + Math.random() * 0.7);
      this.spawn({
        type,
        x: x + (Math.random() - 0.5) * (opts.jitter || 0),
        y: y + (Math.random() - 0.5) * (opts.jitter || 0),
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        g: opts.g || 0,
        life: (opts.life || 0.6) * (0.7 + Math.random() * 0.6),
        size: (opts.size || 0.12) * (0.7 + Math.random() * 0.6),
        color: Array.isArray(opts.color) ? opts.color[i % opts.color.length] : opts.color,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 12,
      });
    }
  }

  handleEvent(ev) {
    const g = this.world ? this.world.gravityDir : 1;
    switch (ev.type) {
      case 'jump':
        this.burst('dust', ev.x, ev.y, 4, 2, { angle: g > 0 ? -Math.PI / 2 : Math.PI / 2, spread: 2.4, life: 0.35, size: 0.13, color: '#ffffff' });
        break;
      case 'land':
        if (ev.strength > 9) {
          this.burst('dust', ev.x - 0.2, ev.y, 3, 2.5, { angle: Math.PI, spread: 0.6, life: 0.35, size: 0.14, color: '#ffffff' });
          this.burst('dust', ev.x + 0.2, ev.y, 3, 2.5, { angle: 0, spread: 0.6, life: 0.35, size: 0.14, color: '#ffffff' });
        }
        break;
      case 'airjump':
        this.spawn({ type: 'ring', x: ev.x, y: ev.y + 0.3, life: 0.35, size: 0.6, color: '#ffffff' });
        this.burst('spark', ev.x, ev.y + 0.3, 6, 3, { life: 0.4, size: 0.1, color: '#fff6b0' });
        break;
      case 'puff':
        this.burst('seed', ev.x, ev.y, 8, 3, { angle: Math.PI / 2, spread: 2, life: 1.2, size: 0.12, g: -1, color: '#ffffff' });
        break;
      case 'walljump':
        this.burst('dust', ev.x - ev.dir * 0.4, ev.y, 4, 2, { angle: ev.dir > 0 ? Math.PI : 0, spread: 1.2, life: 0.3, size: 0.12, color: '#ffffff' });
        break;
      case 'coin':
        this.burst('spark', ev.x, ev.y, 6, 3.5, { life: 0.35, size: 0.11, color: ev.wonder ? '#e2b8ff' : '#fff2a0' });
        this.spawn({ type: 'ring', x: ev.x, y: ev.y, life: 0.3, size: 0.5, color: ev.wonder ? '#e2b8ff' : '#fff2a0' });
        break;
      case 'popCoin':
        this.spawn({ type: 'coin', x: ev.tx + 0.5, y: ev.down ? ev.ty + 1.4 : ev.ty - 0.4, vy: ev.down ? 6 : -13, g: ev.down ? 0 : 42, life: 0.55, size: 1 });
        break;
      case 'bigcoin':
      case 'stone':
        this.burst('spark', ev.x, ev.y, 18, 6, { life: 0.8, size: 0.16, color: ['#fff2a0', '#ffc0e8', '#ffffff'] });
        this.spawn({ type: 'ring', x: ev.x, y: ev.y, life: 0.5, size: 1.6, color: '#ffffff' });
        if (ev.type === 'stone') this.flashScreen('#fff6d0', 0.6);
        break;
      case 'stoneAppear':
        this.burst('spark', ev.x, ev.y, 12, 4, { life: 0.7, size: 0.14, color: '#fff6b0' });
        break;
      case 'stomp':
        this.burst('spark', ev.x, ev.y, 5, 3, { life: 0.3, size: 0.12, color: '#ffffff' });
        this.burst('dust', ev.x, ev.y + 0.2, 4, 2, { life: 0.4, size: 0.15, color: '#ffffff' });
        break;
      case 'enemyDie':
      case 'kick':
        this.spawn({ type: 'impact', x: ev.x, y: ev.y, life: 0.25, size: 0.7, color: '#ffe680' });
        break;
      case 'break': {
        const col = ['#c99258', '#a8743e', '#eedbb0'];
        for (let i = 0; i < 6; i++) {
          this.spawn({
            type: 'debris', x: ev.tx + 0.25 + (i % 2) * 0.5, y: ev.ty + 0.3 + Math.floor(i / 2) * 0.25,
            vx: (i % 2 ? 1 : -1) * (2 + Math.random() * 3), vy: -8 - Math.random() * 5, g: 40,
            life: 1.2, size: 0.28, color: col[i % 3], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16,
          });
        }
        this.burst('dust', ev.tx + 0.5, ev.ty + 0.5, 5, 2, { life: 0.4, size: 0.2, color: '#e9d6b5' });
        break;
      }
      case 'itemSpawn':
        this.burst('spark', ev.tx + 0.5, ev.ty, 6, 2.5, { life: 0.5, size: 0.1, color: '#ffffff' });
        break;
      case 'powerup':
        this.spawn({ type: 'ring', x: ev.x, y: ev.y, life: 0.45, size: 1.8, color: '#fff2a0' });
        this.burst('spark', ev.x, ev.y, 14, 5, { life: 0.6, size: 0.14, color: ['#fff2a0', '#ffffff', '#ffb3d9'] });
        break;
      case 'star':
        this.burst('spark', ev.x, ev.y, 18, 6, { life: 0.7, size: 0.15, color: ['#ff6b6b', '#ffd23a', '#5ad16a', '#5ab4ff', '#b78cff'] });
        break;
      case 'powerdown':
      case 'poof':
      case 'shrink':
        this.burst('smoke', ev.x, ev.y, 6, 1.5, { life: 0.6, size: 0.3, color: '#ffffff', jitter: 0.4 });
        break;
      case 'spring':
        this.spawn({ type: 'ring', x: ev.x, y: ev.y, life: 0.3, size: 1.1, color: '#ffffff' });
        break;
      case 'yarnPop':
        this.burst('spark', ev.x, ev.y, 6, 3, { life: 0.3, size: 0.1, color: '#ff7a6b' });
        break;
      case 'pound':
        this.burst('dust', ev.x - 0.3, ev.y, 5, 4, { angle: Math.PI, spread: 0.8, life: 0.45, size: 0.2, color: '#ffffff' });
        this.burst('dust', ev.x + 0.3, ev.y, 5, 4, { angle: 0, spread: 0.8, life: 0.45, size: 0.2, color: '#ffffff' });
        this.spawn({ type: 'ring', x: ev.x, y: ev.y, life: 0.3, size: 1.5, color: '#ffffff', flat: true });
        break;
      case 'checkpoint':
      case 'goal':
        this.burst('confetti', ev.x, ev.y - 1, 26, 6, { angle: -Math.PI / 2, spread: 2.2, life: 1.6, size: 0.14, g: 9, color: ['#ff6b8a', '#ffd23a', '#5ad16a', '#5ab4ff', '#b78cff'] });
        break;
      case 'life':
        this.burst('heart', ev.x, ev.y, 4, 2, { angle: -Math.PI / 2, spread: 1.4, life: 0.9, size: 0.18, g: -2, color: '#ff5a7a' });
        break;
      case 'wonderStart':
        this.flashScreen('#ffffff', 0.9);
        this.spawn({ type: 'ring', x: ev.x, y: ev.y, life: 0.9, size: 9, color: '#ffb3f5' });
        this.burst('spark', ev.x, ev.y, 30, 9, { life: 1.1, size: 0.2, color: ['#ffb3f5', '#b3e5ff', '#fff2a0', '#c9b3ff'] });
        break;
      case 'wonderEnd':
        this.flashScreen('#ffffff', 0.5);
        break;
      case 'splash':
        this.burst('drop', ev.x, ev.y, 14, 6, { angle: -Math.PI / 2, spread: 1.6, life: 0.8, size: 0.12, g: 30, color: '#9fdcff' });
        break;
      case 'splashSmall':
        this.burst('drop', ev.x, ev.y, 5, 3, { angle: -Math.PI / 2, spread: 2, life: 0.5, size: 0.08, g: 30, color: '#9fdcff' });
        break;
      case 'bossHit':
        this.flashScreen('#ffffff', 0.4);
        this.burst('spark', ev.x, ev.y, 14, 6, { life: 0.6, size: 0.2, color: '#ffe680' });
        break;
      case 'bossDefeated':
      case 'bossGone':
        this.burst('smoke', ev.x, ev.y, 18, 4, { life: 1.2, size: 0.6, color: '#d8d0e0', jitter: 1.5 });
        this.burst('spark', ev.x, ev.y, 24, 8, { life: 1, size: 0.2, color: ['#ffe680', '#ffffff', '#ff9a5a'] });
        break;
      case 'steam':
        this.burst('smoke', ev.x, ev.y, 8, 2, { angle: -Math.PI / 2, spread: 1, life: 1, size: 0.35, g: -3, color: '#f2f2f8' });
        break;
      case 'bubble':
      case 'bubblePop':
        this.burst('bubble', ev.x, ev.y, 10, 3, { life: 0.7, size: 0.15, color: '#bfe9ff' });
        break;
      case 'chirp':
        this.spawn({ type: 'note', x: ev.x + 0.2, y: ev.y - 0.5, vy: -1.2, vx: 0.5, life: 1, size: 0.35, color: '#ffffff' });
        break;
      case 'clear':
        this.burst('confetti', ev.x || this.world.player.cx, (ev.y || this.world.player.y) - 2, 40, 8, { angle: -Math.PI / 2, spread: 2.6, life: 2, size: 0.15, g: 8, color: ['#ff6b8a', '#ffd23a', '#5ad16a', '#5ab4ff', '#b78cff'] });
        break;
      case 'tileChange':
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.updateMask(ev.tx + dx, ev.ty + dy);
        break;
      case 'tunnel':
        this.burst('dust', ev.x, ev.y + 0.3, 5, 2, { life: 0.4, size: 0.14, color: '#ffffff' });
        break;
    }
  }

  flashScreen(color, a) {
    this.flashColor = color;
    this.flash = Math.max(this.flash, a);
  }

  // ------------------------------------------------------------------ ambient particles (screen space)
  initAmbient() {
    const n = { low: 30, medium: 50, high: 70, ultra: 90 }[this.quality] || 70;
    this.ambient = [];
    for (let i = 0; i < n; i++) this.ambient.push({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.9, ph: Math.random() * 10 });
    this.lastCamX = null;
    this.lastCamY = null;
  }

  drawAmbient(ctx, dt, camX, camY) {
    const w = this.world;
    const kind = THEMES[w.theme].ambient;
    const W = this.W;
    const H = this.H;
    const ts = this.ts;
    const dx = this.lastCamX === null ? 0 : camX - this.lastCamX;
    const dy = this.lastCamY === null ? 0 : camY - this.lastCamY;
    this.lastCamX = camX;
    this.lastCamY = camY;
    const t = this.time;
    for (const a of this.ambient) {
      a.x -= (dx * ts * a.z) / W;
      a.y -= (dy * ts * a.z) / H;
      if (kind === 'snow') {
        a.y += (dt * (0.04 + a.z * 0.06) * ts) / 60;
        a.x += (Math.sin(t + a.ph) * dt * 0.02 * ts) / 60;
      } else if (kind === 'sparks') {
        a.y -= (dt * 0.06 * a.z * ts) / 60;
        a.x += (Math.sin(t * 2 + a.ph) * dt * 0.02 * ts) / 60;
      } else if (kind === 'feathers' || kind === 'pollen') {
        a.x += (dt * 0.012 * a.z * ts) / 60;
        a.y += (Math.sin(t * 0.8 + a.ph) * dt * 0.01 * ts) / 60;
      } else {
        a.x += (Math.sin(t * 0.6 + a.ph) * dt * 0.01 * ts) / 60;
        a.y += (Math.cos(t * 0.5 + a.ph * 1.3) * dt * 0.01 * ts) / 60;
      }
      a.x = ((a.x % 1) + 1) % 1;
      a.y = ((a.y % 1) + 1) % 1;
      const x = a.x * W;
      const y = a.y * H;
      const s = (ts / 60) * a.z;
      if (kind === 'snow') {
        ctx.fillStyle = `rgba(255,255,255,${0.5 + a.z * 0.4})`;
        circle(ctx, x, y, s * 2.4);
        ctx.fill();
      } else if (kind === 'sparks') {
        ctx.fillStyle = `rgba(255,${150 + Math.floor(a.z * 80)},80,${0.4 + 0.4 * Math.sin(t * 6 + a.ph)})`;
        circle(ctx, x, y, s * 1.6);
        ctx.fill();
      } else if (kind === 'fireflies' || kind === 'stars') {
        const glow = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.7 + a.ph));
        const col = kind === 'fireflies' ? '170,255,230' : '255,240,170';
        ctx.fillStyle = `rgba(${col},${glow * 0.25})`;
        circle(ctx, x, y, s * 7);
        ctx.fill();
        ctx.fillStyle = `rgba(${col},${glow})`;
        circle(ctx, x, y, s * 1.8);
        ctx.fill();
      } else if (kind === 'feathers') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(t + a.ph) * 0.8);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ell(ctx, 0, 0, s * 5, s * 1.6);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(255,250,200,${0.35 + 0.3 * Math.sin(t * 2 + a.ph)})`;
        circle(ctx, x, y, s * 1.8);
        ctx.fill();
      }
    }
  }

  // ------------------------------------------------------------------ coordinate helpers
  worldToScreen(x, y) {
    const v = this.view;
    const px = (x - v.camX) * this.ts + v.shx;
    let py = (y - v.camY) * this.ts + v.shy;
    py = this.H / 2 + (py - this.H / 2) * v.sy;
    return { x: px / this.dpr, y: py / this.dpr };
  }

  // ------------------------------------------------------------------ main render
  render(alpha, dt) {
    const w = this.world;
    if (!w) return;
    const ctx = this.ctx;
    const ts = this.ts;
    const art = this.tileArt;
    this.time += dt;
    const t = this.time;
    const cam = w.camera;
    const camX = lerp(cam.prevX ?? cam.x, cam.x, alpha);
    const camY = lerp(cam.prevY ?? cam.y, cam.y, alpha);
    const sh = cam.shake > 0 ? cam.shake * ts * 0.35 : 0;
    const shx = sh ? (Math.random() - 0.5) * sh : 0;
    const shy = sh ? (Math.random() - 0.5) * sh : 0;
    this.wk = damp(this.wk, w.wonder.active ? 1 : 0, 2.5, dt);
    this.flipK = damp(this.flipK, w.gravityDir < 0 ? 1 : 0, 5, dt);
    let sy = Math.cos(this.flipK * Math.PI);
    if (Math.abs(sy) < 0.03) sy = sy < 0 ? -0.03 : 0.03;
    this.view = { camX, camY, sy, shx, shy };
    const P = { outline: !this.real, real: this.real, lw: 0.045, ink: '#2a2433', ts };

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.translate(0, this.H / 2);
    ctx.scale(1, sy);
    ctx.translate(0, -this.H / 2);

    // ---- background
    const zone = w.zone;
    drawBackground(ctx, {
      W: this.W, H: this.H, ts, camX, camY, t, cache: this.bgCache,
      theme: THEMES[w.theme], themeKey: w.theme, real: this.real,
      lift: Math.max(0, (zone.y1 - this.viewH - camY) * ts),
      under: zone.y0 > 0 && !zone.boss,
      wk: this.wk, wonderType: w.wonder.type,
    });

    // ---- world space
    ctx.save();
    const ox = Math.round(-camX * ts + shx);
    const oy = Math.round(-camY * ts + shy);
    ctx.translate(ox, oy);
    const x0 = Math.floor(camX) - 1;
    const x1 = Math.ceil(camX + this.viewW) + 1;
    const y0 = Math.floor(camY) - 1;
    const y1 = Math.ceil(camY + this.viewH) + 1;

    this.drawProps(ctx, true, x0, x1, y0, y1);
    this.drawGoals(ctx, P, alpha, x0, x1);
    this.drawEntities(ctx, P, alpha, x0, x1, 'back');
    this.drawTiles(ctx, art, x0, x1, y0, y1);
    this.drawProps(ctx, false, x0, x1, y0, y1);
    this.drawEntities(ctx, P, alpha, x0, x1, 'mid');
    this.drawPlayer(ctx, P, alpha);
    this.drawEntities(ctx, P, alpha, x0, x1, 'front');
    this.drawWater(ctx, x0, x1, y0, y1);
    this.updateParticles(dt);
    this.drawParticles(ctx, P);
    ctx.restore();

    // ---- overlays in screen space
    this.drawAmbient(ctx, dt, camX, camY);
    this.drawWonderOverlay(ctx, dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.real) this.drawVignette(ctx);
    if (this.flash > 0.01) {
      ctx.fillStyle = rgba(this.flashColor, Math.min(1, this.flash));
      ctx.fillRect(0, 0, this.W, this.H);
      this.flash = Math.max(0, this.flash - dt * 2.2);
    }
  }

  // ------------------------------------------------------------------ tiles
  drawTiles(ctx, art, x0, x1, y0, y1) {
    const w = this.world;
    const ts = this.ts;
    const m = art.m;
    const now = w.time;
    for (let ty = Math.max(0, y0); ty <= Math.min(w.h - 1, y1); ty++) {
      for (let tx = Math.max(0, x0); tx <= Math.min(w.w - 1, x1); tx++) {
        const i = ty * w.w + tx;
        const t = w.tiles[i];
        if (t === T.EMPTY || t === T.WATER || t === T.HIDDEN) continue;
        let spr;
        let oy = 0;
        switch (t) {
          case T.GROUND:
            spr = art.ground(this.gmask[i], tx, ty);
            break;
          case T.SEMI:
            spr = art.semi(this.gmask[i]);
            break;
          case T.SPIKES:
            spr = art.spikes(Math.floor(hash2(tx, ty, 3) * 3));
            break;
          case T.PAW: {
            const ph = (this.time + hash2(tx, ty, 5) * 2.6) % 2.6;
            spr = art.block(T.PAW, ph < 0.32 ? 1 + Math.floor((ph / 0.32) * 4) : 0);
            break;
          }
          default:
            spr = art.block(t, 0);
        }
        const bt = w.bumps.get(i);
        if (bt !== undefined) {
          const k = (now - bt) / 0.22;
          if (k >= 0 && k < 1) oy = -Math.sin(k * Math.PI) * 0.32 * ts * w.gravityDir;
        }
        ctx.drawImage(spr, tx * ts - m, ty * ts - m + oy);
      }
    }
  }

  drawWater(ctx, x0, x1, y0, y1) {
    const w = this.world;
    const ts = this.ts;
    const t = this.time;
    for (let ty = Math.max(0, y0); ty <= Math.min(w.h - 1, y1); ty++) {
      for (let tx = Math.max(0, x0); tx <= Math.min(w.w - 1, x1); tx++) {
        if (w.tile(tx, ty) !== T.WATER) continue;
        const surface = w.tile(tx, ty - 1) !== T.WATER;
        const x = tx * ts;
        const y = ty * ts;
        if (surface) {
          ctx.beginPath();
          ctx.moveTo(x, y + ts);
          const steps = 6;
          for (let k = 0; k <= steps; k++) {
            const wx = x + (k / steps) * ts;
            const wy = y + ts * 0.18 + Math.sin(wx / ts * 2.2 + t * 2.6) * ts * 0.06;
            ctx.lineTo(wx, wy);
          }
          ctx.lineTo(x + ts, y + ts);
          ctx.closePath();
          ctx.fillStyle = this.real ? 'rgba(40,120,190,0.62)' : 'rgba(80,170,240,0.7)';
          ctx.fill();
          ctx.strokeStyle = this.real ? 'rgba(220,245,255,0.7)' : '#d9f3ff';
          ctx.lineWidth = Math.max(2, ts * 0.05);
          ctx.beginPath();
          for (let k = 0; k <= steps; k++) {
            const wx = x + (k / steps) * ts;
            const wy = y + ts * 0.18 + Math.sin(wx / ts * 2.2 + t * 2.6) * ts * 0.06;
            if (k) ctx.lineTo(wx, wy);
            else ctx.moveTo(wx, wy);
          }
          ctx.stroke();
        } else {
          ctx.fillStyle = this.real ? 'rgba(30,95,160,0.68)' : 'rgba(70,150,225,0.75)';
          ctx.fillRect(x, y, ts, ts + 1);
        }
      }
    }
  }

  drawProps(ctx, back, x0, x1, y0, y1) {
    const ts = this.ts;
    const th = THEMES[this.world.theme];
    for (const p of this.props) {
      if (p.back !== back || p.x < x0 - 2 || p.x > x1 + 2 || p.y < y0 - 1 || p.y > y1 + 3) continue;
      const s = propSprite(this.propCache, p.type, p.v, this.real, ts, th);
      ctx.drawImage(s.canvas, p.x * ts - s.ox, p.y * ts - s.oy + (back ? ts * 0.12 : ts * 0.04));
    }
  }

  // ------------------------------------------------------------------ entities
  pos(e, alpha) {
    return {
      x: e.prevX !== undefined ? lerp(e.prevX, e.x, alpha) : e.x,
      y: e.prevY !== undefined ? lerp(e.prevY, e.y, alpha) : e.y,
    };
  }

  drawGoals(ctx, P, alpha, x0, x1) {
    const w = this.world;
    const ts = this.ts;
    for (const e of w.entities) {
      if (e.kind !== 'goal' || e.removed) continue;
      if (e.houseX + 2 < x0 || e.poleX - 2 > x1) continue;
      let st = this.goalState.get(e);
      if (!st) {
        st = { flag: -(e.baseY - e.topY) + 0.35 };
        this.goalState.set(e, st);
      }
      if (e.reached) st.flag = Math.min(-1.2, st.flag + 0.12);
      ctx.save();
      ctx.translate(e.houseX * ts, e.baseY * ts);
      ctx.scale(ts, ts);
      IT.drawHouse(ctx, P, this.time);
      ctx.restore();
      ctx.save();
      ctx.translate(e.poleX * ts, e.baseY * ts);
      ctx.scale(ts, ts);
      IT.drawGoalPole(ctx, P, e.baseY - e.topY, st.flag, this.time);
      ctx.restore();
    }
  }

  drawEntities(ctx, P, alpha, x0, x1, layer) {
    const w = this.world;
    const ts = this.ts;
    const t = this.time;
    for (const e of w.entities) {
      if (e.removed || e.kind === 'goal') continue;
      if (e.x + e.w < x0 - 1 || e.x > x1 + 1) continue;
      const k = e.kind;
      const lay = k === 'tunnel' ? (layer === 'back' ? 'back' : layer === 'front' ? 'front' : null)
        : k === 'checkpoint' || k === 'bird' ? 'back'
          : k === 'yarnball' || k === 'drop' || k === 'dust' ? 'front' : 'mid';
      if (lay !== layer && !(k === 'tunnel' && (layer === 'back' || layer === 'front'))) continue;
      const { x, y } = this.pos(e, alpha);
      const cx = (x + e.w / 2) * ts;
      const by = (y + e.h) * ts;
      ctx.save();
      switch (k) {
        case 'coin':
        case 'wcoin': {
          if (e.hidden) break;
          ctx.translate(cx, (y + e.h / 2) * ts);
          ctx.scale(ts, ts);
          IT.drawCoin(ctx, P, t + e.id * 0.37, e.wonderOnly ? 'wonder' : 'coin');
          break;
        }
        case 'bigcoin':
          ctx.translate(cx, (y + e.h / 2) * ts);
          ctx.scale(ts, ts);
          IT.drawCoin(ctx, P, t + e.index, 'big', e.collected);
          break;
        case 'stone':
          ctx.translate(cx, (y + e.h / 2) * ts);
          ctx.scale(ts, ts);
          IT.drawStone(ctx, P, t, e.appear);
          break;
        case 'item': {
          if (e.state === 'emerge') {
            ctx.beginPath();
            const top = Math.floor(e.baseY + 0.5) * ts;
            if (e.g > 0) ctx.rect(cx - ts * 2, top - ts * 3, ts * 4, ts * 3);
            else ctx.rect(cx - ts * 2, top + ts, ts * 4, ts * 3);
            ctx.clip();
          }
          ctx.translate(cx, by);
          ctx.scale(ts, ts);
          if (e.g < 0 && e.state === 'emerge') ctx.scale(1, 1);
          IT.drawItem(ctx, P, e.type, t + e.id);
          break;
        }
        case 'spring':
          ctx.translate(cx, by);
          ctx.scale(ts, ts);
          IT.drawSpring(ctx, P, e.compress);
          break;
        case 'checkpoint':
          ctx.translate((e.tx + 0.5) * ts, (e.ty + 1) * ts);
          ctx.scale(ts, ts);
          IT.drawCheckpoint(ctx, P, e.reached, t);
          break;
        case 'bird':
          ctx.translate(cx, by);
          ctx.scale(ts, ts);
          IT.drawBird(ctx, P, e, t + e.id);
          break;
        case 'tunnel':
          ctx.translate((e.tx + 0.5) * ts, (e.ty + 1) * ts);
          ctx.scale(ts, ts);
          IT.drawTunnel(ctx, P, e.glow, t, layer === 'back');
          break;
        case 'platform':
          if (e.gone) break;
          ctx.translate(x * ts, y * ts);
          ctx.scale(ts, ts);
          IT.drawPlatform(ctx, P, e, w.theme, t);
          break;
        case 'yarnball':
          ctx.translate(cx, by);
          ctx.scale(ts, ts);
          EN.drawYarnBall(ctx, P, e, t);
          break;
        case 'drop':
          ctx.translate(cx, by);
          ctx.scale(ts, ts);
          EN.drawDrop(ctx, P, e, t);
          break;
        case 'dust':
          ctx.translate(cx, by);
          ctx.scale(ts, ts);
          EN.drawDust(ctx, P, e, t);
          break;
        default:
          if (e.enemy) this.drawEnemy(ctx, P, e, cx, by, t);
      }
      ctx.restore();
    }
  }

  drawEnemy(ctx, P, e, cx, by, t) {
    const ts = this.ts;
    ctx.translate(cx, by);
    ctx.scale(ts, ts);
    if (e.dead && !e.squashed) {
      ctx.translate(0, -e.h / 2);
      ctx.scale(1, -1);
      ctx.translate(0, -e.h / 2);
    } else if (e.squashed) {
      ctx.scale(1.25, 0.35);
    }
    if (e.dancing && !e.dead) {
      const b = this.world.wonder.t * Math.PI * 4.07;
      ctx.translate(0, -Math.abs(Math.sin(b)) * 0.25);
      ctx.rotate(Math.sin(b) * 0.18);
    }
    const tt = t + e.id * 0.7;
    switch (e.kind) {
      case 'cucumber': EN.drawCucumber(ctx, P, e, tt); break;
      case 'vacuum': EN.drawVacuum(ctx, P, e, tt); break;
      case 'dog': EN.drawDog(ctx, P, e, tt); break;
      case 'crow': EN.drawCrow(ctx, P, e, tt); break;
      case 'hedgehog': EN.drawHedgehog(ctx, P, e, tt); break;
      case 'sprayer': EN.drawSprayer(ctx, P, e, tt); break;
      case 'boss': EN.drawBoss(ctx, P, e, tt); break;
    }
  }

  // ------------------------------------------------------------------ player
  drawPlayer(ctx, P, alpha) {
    const w = this.world;
    // player 1 is drawn last, on top of the others
    for (let i = w.players.length - 1; i >= 0; i--) this.drawOnePlayer(ctx, P, alpha, w.players[i]);
    if (w.multi) for (const p of w.players) this.drawTag(ctx, alpha, p);
  }

  /** Coloured number above each cat in multiplayer. */
  drawTag(ctx, alpha, p) {
    if (!p.visible || p.state === 'out' || p.state === 'dead') return;
    const ts = this.ts;
    const g = this.world.gravityDir;
    const look = PLAYER_LOOKS[p.index] || PLAYER_LOOKS[0];
    const x = (lerp(p.prevX, p.x, alpha) + p.w / 2) * ts;
    const top = g > 0 ? lerp(p.prevY, p.y, alpha) : lerp(p.prevY, p.y, alpha) + p.h;
    const extra = p.state === 'bubble' ? p.h * 0.5 + 0.35 : 0.3;
    const y = (top - extra * g) * ts;
    const r = Math.max(7, ts * 0.2);
    ctx.save();
    ctx.translate(x, y - g * r * 1.2);
    ctx.fillStyle = look.tag;
    ctx.strokeStyle = 'rgba(20,16,30,0.75)';
    ctx.lineWidth = Math.max(1.5, ts * 0.035);
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, g * r * 0.7);
    ctx.lineTo(0, g * r * 1.35);
    ctx.lineTo(r * 0.45, g * r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    circle(ctx, 0, 0, r);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(r * 1.25)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.index + 1), 0, r * 0.06);
    ctx.restore();
  }

  drawOnePlayer(ctx, P, alpha, p) {
    const w = this.world;
    if (!p.visible || p.state === 'out') return;
    const ts = this.ts;
    const t = this.time;
    if (p.hurtTimer > 0 && Math.floor(t * 18) % 2 === 0) return;
    const g = w.gravityDir;
    const x = lerp(p.prevX, p.x, alpha);
    const y = lerp(p.prevY, p.y, alpha);
    const cx = (x + p.w / 2) * ts;
    let feet = (g > 0 ? y + p.h : y) * ts;

    // pose
    let pose = 'idle';
    let spin = 0;
    let glide = false;
    let face;
    if (p.state === 'dead') pose = 'dead';
    else if (p.state === 'goal') {
      const ph = p.goalPhase;
      pose = ph === 'slide' ? 'pole' : ph === 'hop' ? 'jump' : 'walk';
      if (ph === 'enter') face = 'happy';
    } else if (p.state === 'tunnel') pose = 'crouch';
    else if (p.state === 'rescue' || p.state === 'bubble') pose = 'fall';
    else if (p.state === 'pound') {
      if (p.poundPhase === 'spin') {
        pose = 'spin';
        spin = p.spin;
      } else pose = 'pound';
    } else if (p.crouch) pose = 'crouch';
    else if (p.wallDir) pose = 'wall';
    else if (!p.onGround) {
      if (p.gliding) {
        pose = 'glide';
        glide = true;
      } else if (p.floating) pose = 'float';
      else pose = p.vy * g < 0 ? 'jump' : 'fall';
    } else if (Math.abs(p.vx) > 6.8) pose = 'run';
    else if (Math.abs(p.vx) > 0.3) pose = 'walk';
    else if (p.idleT > 5) pose = 'sit';

    const giantK = p.giantT;
    let form = p.form;
    let scale = 1;
    if (giantK > 0.02) {
      if (form === 'small') form = 'big';
      scale = 1 + (GIANT_SCALE - 1) * giantK;
    }
    const star = p.starTimer > 0;
    const look = PLAYER_LOOKS[p.index] || PLAYER_LOOKS[0];
    const pal = star ? catPalette((t * 400) % 360) : look.pal;

    ctx.save();
    // tunnel: sink into / rise out of the ground with clipping
    if (p.state === 'tunnel' && p.tunnel) {
      const tu = p.tunnel;
      const k = clamp(tu.t / 0.45, 0, 1);
      const ref = tu.phase === 'in' ? tu.from : tu.to;
      const ground = (ref.ty + 1) * ts;
      ctx.beginPath();
      ctx.rect(cx - ts * 3, ground - ts * 4, ts * 6, ts * 4);
      ctx.clip();
      feet = ground + (tu.phase === 'in' ? k : 1 - k) * p.h * ts * 1.1;
    }
    // shadow on the ground below
    if (p.state !== 'dead' && p.state !== 'tunnel' && p.state !== 'bubble') this.drawShadow(ctx, p, x, y, g);
    if (star) {
      ctx.fillStyle = `hsla(${(t * 400) % 360},90%,70%,0.35)`;
      circle(ctx, cx, feet - p.h * 0.5 * ts * g, p.h * 0.9 * ts);
      ctx.fill();
      if (Math.random() < 0.4) this.burst('spark', p.cx + (Math.random() - 0.5) * p.w, p.cy + (Math.random() - 0.5) * p.h, 1, 1, { life: 0.4, size: 0.1, color: hsl((t * 400) % 360, 90, 75) });
    }
    ctx.translate(cx, feet);
    ctx.scale(ts, ts);
    if (g < 0) ctx.scale(1, -1);
    if (p.state === 'dead') {
      ctx.translate(0, -0.4);
      ctx.rotate(Math.min(p.deadT, 1.5) * 0.4);
      ctx.translate(0, 0.4);
    }
    const sq = clamp(p.squash, -0.4, 0.45);
    ctx.scale(p.facing * (1 + sq * 0.5) * scale, (1 - sq * 0.5) * scale);
    drawCat(ctx, P, {
      form, pose, phase: p.runPhase, t: p.t, blink: p.blink > 0, glide, face,
      throwAnim: p.throwAnim, spin, pal, look: 0.4,
    });
    ctx.restore();
    if (p.state === 'rescue' || p.state === 'bubble') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(2, ts * 0.05);
      ctx.fillStyle = 'rgba(180,230,255,0.25)';
      circle(ctx, cx, (y + p.h / 2) * ts, p.h * 0.85 * ts);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ell(ctx, cx - p.h * 0.35 * ts, (y + p.h * 0.2) * ts, p.h * 0.15 * ts, p.h * 0.08 * ts, -0.6);
      ctx.fill();
      ctx.restore();
    }
  }

  drawShadow(ctx, p, x, y, g) {
    const w = this.world;
    const ts = this.ts;
    if (g < 0) return;
    const tx0 = Math.floor(x + 0.1);
    const tx1 = Math.floor(x + p.w - 0.1);
    let gy = null;
    const startY = Math.floor(y + p.h - 0.01);
    for (let ty = startY; ty < Math.min(w.h, startY + 7); ty++) {
      let hit = false;
      for (let tx = tx0; tx <= tx1; tx++) if (w.isStandable(tx, ty) && ty + 0.001 >= y + p.h - 0.05) hit = true;
      if (hit) {
        gy = ty;
        break;
      }
    }
    if (gy === null) return;
    const dist = gy - (y + p.h);
    const a = clamp(0.32 - dist * 0.06, 0, 0.32);
    if (a <= 0.01) return;
    const r = (p.w * 0.62 * (1 - Math.min(dist, 4) * 0.08)) * ts;
    ctx.fillStyle = `rgba(20,15,30,${this.real ? a * 1.1 : a * 0.8})`;
    ell(ctx, (x + p.w / 2) * ts, gy * ts + ts * 0.02, r, r * 0.22);
    ctx.fill();
  }

  // ------------------------------------------------------------------ particles
  updateParticles(dt) {
    const arr = this.particles;
    let j = 0;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      p.t += dt;
      if (p.t >= p.life) continue;
      p.vy += p.g * dt;
      if (p.type === 'dust' || p.type === 'smoke') {
        p.vx *= 1 - dt * 3;
        p.vy *= 1 - dt * 3;
      }
      if (p.type === 'confetti' || p.type === 'seed') {
        p.vx *= 1 - dt * 1.5;
        p.vy = Math.min(p.vy, 3);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      arr[j++] = p;
    }
    arr.length = j;
  }

  drawParticles(ctx, P) {
    const ts = this.ts;
    for (const p of this.particles) {
      const k = p.t / p.life;
      const x = p.x * ts;
      const y = p.y * ts;
      const s = p.size * ts;
      switch (p.type) {
        case 'dust':
        case 'smoke':
          ctx.fillStyle = rgba(p.color || '#ffffff', (1 - k) * (p.type === 'smoke' ? 0.55 : 0.75));
          circle(ctx, x, y, s * (0.6 + k * 1.2));
          ctx.fill();
          break;
        case 'spark':
          ctx.fillStyle = rgba(p.color || '#ffffff', 1 - k * k);
          starPath(ctx, x, y, s * (1 - k * 0.5), s * 0.4 * (1 - k * 0.5), 4, p.rot);
          ctx.fill();
          break;
        case 'ring':
          ctx.strokeStyle = rgba(p.color || '#ffffff', (1 - k) * 0.9);
          ctx.lineWidth = Math.max(1.5, ts * 0.08 * (1 - k));
          if (p.flat) ell(ctx, x, y, s * (0.3 + k), s * (0.3 + k) * 0.25);
          else circle(ctx, x, y, s * (0.2 + k * 0.8));
          ctx.stroke();
          break;
        case 'impact':
          ctx.fillStyle = rgba(p.color, 1 - k);
          starPath(ctx, x, y, s * (0.6 + k * 0.6), s * 0.3, 7, p.rot);
          ctx.fill();
          break;
        case 'debris':
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.min(1, (1 - k) * 3);
          ctx.fillRect(-s / 2, -s / 2, s, s * 0.8);
          if (!this.real) {
            ctx.strokeStyle = '#2a2433';
            ctx.lineWidth = Math.max(1, ts * 0.03);
            ctx.strokeRect(-s / 2, -s / 2, s, s * 0.8);
          }
          ctx.restore();
          break;
        case 'confetti':
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(p.rot);
          ctx.scale(Math.cos(p.rot * 2), 1);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.min(1, (1 - k) * 4);
          ctx.fillRect(-s / 2, -s / 4, s, s / 2);
          ctx.restore();
          break;
        case 'coin':
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(ts, ts);
          IT.drawCoin(ctx, P, p.t * 3, 'coin');
          ctx.restore();
          if (k > 0.92 && !p.done) {
            p.done = true;
            this.burst('spark', p.x, p.y, 5, 3, { life: 0.3, size: 0.1, color: '#fff2a0' });
          }
          break;
        case 'drop':
        case 'bubble':
          ctx.fillStyle = rgba(p.color, (1 - k) * 0.85);
          circle(ctx, x, y, s * (p.type === 'bubble' ? 0.6 + k : 1));
          ctx.fill();
          if (p.type === 'bubble') {
            ctx.strokeStyle = rgba('#ffffff', 1 - k);
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          break;
        case 'seed':
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.sin(p.t * 3 + p.rot) * 0.5);
          ctx.strokeStyle = rgba('#ffffff', 1 - k);
          ctx.lineWidth = Math.max(1, ts * 0.015);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, s * 1.5);
          for (let i = -2; i <= 2; i++) {
            ctx.moveTo(0, 0);
            ctx.lineTo(i * s * 0.35, -s * 0.6);
          }
          ctx.stroke();
          ctx.restore();
          break;
        case 'heart':
          ctx.save();
          ctx.translate(x, y);
          ctx.globalAlpha = 1 - k;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, s * 0.8);
          ctx.bezierCurveTo(-s * 1.4, -s * 0.1, -s * 0.8, -s * 1.1, 0, -s * 0.4);
          ctx.bezierCurveTo(s * 0.8, -s * 1.1, s * 1.4, -s * 0.1, 0, s * 0.8);
          ctx.fill();
          ctx.restore();
          break;
        case 'note':
          ctx.save();
          ctx.globalAlpha = 1 - k;
          ctx.fillStyle = this.real ? '#ffffff' : '#2a2433';
          ctx.font = `bold ${Math.round(s)}px sans-serif`;
          ctx.fillText('♪', x, y);
          ctx.restore();
          break;
      }
    }
  }

  // ------------------------------------------------------------------ overlays
  drawWonderOverlay(ctx) {
    const w = this.world;
    const wk = this.wk;
    if (wk < 0.01) return;
    const W = this.W;
    const H = this.H;
    const t = this.time;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (w.wonder.type === 'disco') {
      ctx.globalCompositeOperation = 'lighter';
      const cols = ['255,80,160', '80,200,255', '255,220,80', '140,255,120'];
      for (let i = 0; i < 4; i++) {
        const a = Math.sin(t * (0.9 + i * 0.2) + i * 1.7) * 0.6 + Math.PI / 2;
        const x = W * (0.2 + i * 0.2);
        ctx.fillStyle = `rgba(${cols[i]},${0.16 * wk})`;
        ctx.beginPath();
        ctx.moveTo(x, -10);
        ctx.lineTo(x + Math.cos(a - 0.12) * H * 1.4, Math.sin(a - 0.12) * H * 1.4);
        ctx.lineTo(x + Math.cos(a + 0.12) * H * 1.4, Math.sin(a + 0.12) * H * 1.4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      // disco ball
      const bx = W / 2;
      const by = H * 0.08;
      const r = this.ts * 0.7;
      ctx.strokeStyle = 'rgba(200,200,220,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx, by - r);
      ctx.stroke();
      ctx.fillStyle = '#c9c9d9';
      circle(ctx, bx, by, r);
      ctx.fill();
      for (let i = 0; i < 18; i++) {
        const a = i * 2.4 + t * 2;
        const d = (i % 3) * 0.3 * r;
        ctx.fillStyle = `hsla(${(i * 40 + t * 120) % 360},90%,80%,0.9)`;
        ctx.fillRect(bx + Math.cos(a) * d - 3, by + Math.sin(a) * d - 3, 6, 6);
      }
      const beat = Math.max(0, Math.sin(t * Math.PI * 4.07));
      ctx.fillStyle = `rgba(255,60,200,${beat * 0.06 * wk})`;
      ctx.fillRect(0, 0, W, H);
    }
    // soft magical vignette and sparkles at the edges
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(180,90,255,0)');
    g.addColorStop(1, `rgba(150,60,220,${0.35 * wk})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) {
      const side = i % 4;
      const k = (t * 0.25 + i * 0.137) % 1;
      const x = side === 0 ? k * W : side === 1 ? W - 8 - hash2(i, 1, 2) * 30 : side === 2 ? (1 - k) * W : 8 + hash2(i, 2, 2) * 30;
      const y = side === 0 ? 8 + hash2(i, 3, 2) * 30 : side === 1 ? k * H : side === 2 ? H - 8 - hash2(i, 4, 2) * 30 : (1 - k) * H;
      ctx.fillStyle = `rgba(255,240,255,${0.7 * wk * Math.abs(Math.sin(t * 3 + i))})`;
      starPath(ctx, x, y, this.ts * 0.14, this.ts * 0.05, 4);
      ctx.fill();
    }
    ctx.restore();
  }

  drawVignette(ctx) {
    if (!this.vignette || this.vignette.W !== this.W || this.vignette.H !== this.H) {
      const g = ctx.createRadialGradient(this.W / 2, this.H * 0.45, Math.min(this.W, this.H) * 0.45, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.8);
      g.addColorStop(0, 'rgba(10,8,20,0)');
      g.addColorStop(1, 'rgba(10,8,20,0.42)');
      this.vignette = { W: this.W, H: this.H, g };
    }
    ctx.fillStyle = this.vignette.g;
    ctx.fillRect(0, 0, this.W, this.H);
  }
}

export { rr };
