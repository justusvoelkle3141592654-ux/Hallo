// Tile sprites (terrain, blocks, platforms, spikes) for one theme, style and tile size.
import { T } from '../config.js';
import {
  makeCanvas, rr, ell, circle, rgba, lg, rg, noiseTexture, hexToArr, mix, shade, hash2, pawPath, clamp,
} from './common.js';

const INK = '#2a2433';

export class TileArt {
  constructor(themeKey, theme, style, ts) {
    this.key = themeKey;
    this.th = theme;
    this.real = style === 'realistic';
    this.ts = ts;
    this.m = Math.ceil(ts * 0.34);
    this.lw = 0.055;
    this.cache = new Map();
    this.pattern = this.makePattern();
  }

  /** Sprite canvas with margin m on all sides; draw it at (tileX - m, tileY - m). */
  sprite(key, build) {
    let c = this.cache.get(key);
    if (!c) {
      const S = this.ts + this.m * 2;
      c = makeCanvas(S, S);
      const ctx = c.getContext('2d');
      ctx.translate(this.m, this.m);
      build(ctx, this.ts);
      this.cache.set(key, c);
    }
    return c;
  }

  // ------------------------------------------------------------------ terrain pattern
  makePattern() {
    const ts = this.ts;
    const P = ts * 4;
    const th = this.th;
    const k = this.key;
    let c;
    if (k === 'night') c = this.brickPattern(P);
    else if (k === 'factory') c = this.metalPattern(P);
    else if (this.real) {
      const dirt = hexToArr(th.dirt);
      const dark = hexToArr(th.dirtDark);
      const isRock = k === 'cave' || k === 'snow';
      c = noiseTexture(P, isRock ? 6 : 10, k.length * 13 + 5, 5, (n, u, v, px, n2) => {
        let t = clamp((n - 0.25) * 1.6, 0, 1);
        if (isRock) t = clamp(t + (n2 > 0.72 ? 0.25 : 0), 0, 1);
        const spk = n2 > 0.8 ? 0.12 : n2 < 0.15 ? -0.1 : 0;
        px[0] = clamp(dark[0] + (dirt[0] - dark[0]) * t + spk * 120, 0, 255);
        px[1] = clamp(dark[1] + (dirt[1] - dark[1]) * t + spk * 100, 0, 255);
        px[2] = clamp(dark[2] + (dirt[2] - dark[2]) * t + spk * 90, 0, 255);
        px[3] = 255;
      });
      const ctx = c.getContext('2d');
      // embedded stones / crystals
      this.scatter(ctx, P, isRock ? 22 : 34, 3, (x, y, r, i) => {
        if (k === 'cave' && i % 3 === 0) {
          this.crystal(ctx, x, y, r * 1.6, i);
          return;
        }
        const base = k === 'snow' ? '#c9d9ea' : mix(th.stone, th.dirtDark, 0.35);
        ctx.fillStyle = rg(ctx, x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r * 1.1, [
          [0, shade(base, 0.35)], [0.6, base], [1, shade(base, -0.35)],
        ]);
        ell(ctx, x, y, r * 1.25, r * 0.85, (i * 0.7) % 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = Math.max(1, r * 0.12);
        ctx.stroke();
      });
    } else {
      c = makeCanvas(P, P);
      const ctx = c.getContext('2d');
      ctx.fillStyle = th.dirt;
      ctx.fillRect(0, 0, P, P);
      if (k === 'cave') {
        this.scatter(ctx, P, 26, 7, (x, y, r, i) => {
          if (i % 2) this.crystal(ctx, x, y, r * 1.5, i, true);
          else {
            ctx.fillStyle = th.dirtDark;
            ell(ctx, x, y, r * 1.2, r * 0.8, i);
            ctx.fill();
          }
        });
      } else {
        // pebbles and specks
        this.scatter(ctx, P, 30, 11, (x, y, r, i) => {
          ctx.fillStyle = i % 4 === 0 ? shade(th.dirt, 0.16) : th.dirtDark;
          ell(ctx, x, y, r * 1.15, r * 0.8, (i * 0.9) % 3);
          ctx.fill();
          if (i % 4 !== 0) {
            ctx.fillStyle = rgba('#ffffff', 0.18);
            ell(ctx, x - r * 0.35, y - r * 0.3, r * 0.35, r * 0.22, 0);
            ctx.fill();
          }
        });
        this.scatter(ctx, P, 60, 19, (x, y, r) => {
          ctx.fillStyle = rgba(th.dirtDark, 0.55);
          circle(ctx, x, y, r * 0.35);
          ctx.fill();
        });
      }
    }
    return c;
  }

  /** Call fn for n random spots, wrapping around the pattern edges. */
  scatter(ctx, P, n, seed, fn) {
    const ts = this.ts;
    for (let i = 0; i < n; i++) {
      const x = hash2(i, 1, seed) * P;
      const y = hash2(i, 2, seed) * P;
      const r = (0.045 + hash2(i, 3, seed) * 0.07) * ts;
      for (const dx of [-P, 0, P]) {
        for (const dy of [-P, 0, P]) {
          if (x + dx < -r * 3 || x + dx > P + r * 3 || y + dy < -r * 3 || y + dy > P + r * 3) continue;
          fn(x + dx, y + dy, r, i);
        }
      }
    }
  }

  crystal(ctx, x, y, r, i, flat) {
    const cols = ['#9be7ff', '#c79bff', '#7ff0d2'];
    const col = cols[i % 3];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((i * 1.3) % 2) - 1);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.45, -r * 0.1);
    ctx.lineTo(0, r * 0.7);
    ctx.lineTo(-r * 0.45, -r * 0.1);
    ctx.closePath();
    ctx.fillStyle = flat ? col : lg(ctx, -r, -r, r, r, [[0, '#ffffff'], [0.4, col], [1, shade(col, -0.4)]]);
    ctx.fill();
    if (flat) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, this.ts * 0.03);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.18, -r * 0.1);
    ctx.lineTo(0, r * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  brickPattern(P) {
    const th = this.th;
    const ts = this.ts;
    let c;
    if (this.real) {
      const a = hexToArr(th.dirt);
      c = noiseTexture(P, 12, 31, 4, (n, u, v, px) => {
        const t = 0.75 + n * 0.5;
        px[0] = a[0] * t;
        px[1] = a[1] * t;
        px[2] = a[2] * t;
        px[3] = 255;
      });
    } else {
      c = makeCanvas(P, P);
      const g = c.getContext('2d');
      g.fillStyle = th.dirtDark;
      g.fillRect(0, 0, P, P);
    }
    const ctx = c.getContext('2d');
    const bh = ts / 4;
    const bw = ts / 2;
    const mortar = Math.max(1, ts * 0.035);
    for (let row = 0; row < 16; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let col = -1; col < 9; col++) {
        const x = col * bw + off;
        const y = row * bh;
        const h = hash2(col, row, 5);
        const color = mix(th.dirt, h > 0.5 ? shade(th.dirt, 0.12) : th.dirtDark, h * 0.6);
        if (this.real) {
          ctx.fillStyle = rgba(shade(color, -0.1), 0.55);
          ctx.fillRect(x + mortar / 2, y + mortar / 2, bw - mortar, bh - mortar);
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(x + mortar / 2, y + mortar / 2, bw - mortar, mortar);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(x + mortar / 2, y + bh - mortar * 1.5, bw - mortar, mortar);
        } else {
          ctx.fillStyle = color;
          rr(ctx, x + mortar / 2, y + mortar / 2, bw - mortar, bh - mortar, ts * 0.04);
          ctx.fill();
          ctx.fillStyle = rgba('#ffffff', 0.12);
          ctx.fillRect(x + mortar, y + mortar, bw - mortar * 2, mortar * 0.9);
        }
      }
    }
    return c;
  }

  metalPattern(P) {
    const th = this.th;
    const ts = this.ts;
    let c;
    if (this.real) {
      const a = hexToArr(th.dirt);
      c = noiseTexture(P, 8, 47, 3, (n, u, v, px, n2) => {
        const streak = Math.sin(v * 140 + n * 6) * 0.04;
        const t = 0.82 + n * 0.3 + streak + (n2 > 0.85 ? 0.08 : 0);
        px[0] = a[0] * t;
        px[1] = a[1] * t;
        px[2] = a[2] * t * 1.04;
        px[3] = 255;
      });
    } else {
      c = makeCanvas(P, P);
      const g = c.getContext('2d');
      g.fillStyle = th.dirt;
      g.fillRect(0, 0, P, P);
    }
    const ctx = c.getContext('2d');
    for (let ty = 0; ty < 4; ty++) {
      for (let tx = 0; tx < 4; tx++) {
        const x = tx * ts;
        const y = ty * ts;
        ctx.strokeStyle = this.real ? 'rgba(0,0,0,0.45)' : th.dirtDark;
        ctx.lineWidth = Math.max(1, ts * 0.035);
        ctx.strokeRect(x + ts * 0.03, y + ts * 0.03, ts * 0.94, ts * 0.94);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = Math.max(1, ts * 0.02);
        ctx.beginPath();
        ctx.moveTo(x + ts * 0.06, y + ts * 0.94);
        ctx.lineTo(x + ts * 0.06, y + ts * 0.06);
        ctx.lineTo(x + ts * 0.94, y + ts * 0.06);
        ctx.stroke();
        for (const [rx, ry] of [[0.13, 0.13], [0.87, 0.13], [0.13, 0.87], [0.87, 0.87]]) {
          const px = x + rx * ts;
          const py = y + ry * ts;
          ctx.fillStyle = this.real
            ? rg(ctx, px - ts * 0.015, py - ts * 0.015, 0, px, py, ts * 0.04, [[0, '#d8d4dc'], [1, '#4a424e']])
            : th.dirtDark;
          circle(ctx, px, py, ts * 0.035);
          ctx.fill();
        }
        if (hash2(tx, ty, 9) > 0.7) {
          // hazard stripe panel
          ctx.save();
          ctx.beginPath();
          ctx.rect(x + ts * 0.2, y + ts * 0.42, ts * 0.6, ts * 0.16);
          ctx.clip();
          ctx.fillStyle = '#e8b938';
          ctx.fillRect(x, y, ts, ts);
          ctx.fillStyle = '#2b2430';
          for (let i = -2; i < 8; i++) {
            ctx.beginPath();
            ctx.moveTo(x + ts * (0.2 + i * 0.12), y + ts * 0.58);
            ctx.lineTo(x + ts * (0.26 + i * 0.12), y + ts * 0.42);
            ctx.lineTo(x + ts * (0.32 + i * 0.12), y + ts * 0.42);
            ctx.lineTo(x + ts * (0.26 + i * 0.12), y + ts * 0.58);
            ctx.fill();
          }
          ctx.restore();
        }
      }
    }
    return c;
  }

  // ------------------------------------------------------------------ terrain tiles
  /** Ground tile; mask bits: 1 = ground above, 2 = right, 4 = below, 8 = left. */
  ground(mask, tx, ty) {
    const ox = ((tx % 4) + 4) % 4;
    const oy = ((ty % 4) + 4) % 4;
    return this.sprite('g' + mask + '_' + ox + '_' + oy, (ctx, ts) => {
      const n = !(mask & 1);
      const e = !(mask & 2);
      const s = !(mask & 4);
      const w = !(mask & 8);
      const R = (this.real ? 0.1 : 0.2) * ts;
      const r = [n && w ? R : 0, n && e ? R : 0, s && e ? R : 0, s && w ? R : 0];
      ctx.save();
      rr(ctx, 0, 0, ts, ts, r);
      ctx.clip();
      ctx.drawImage(this.pattern, ox * ts, oy * ts, ts, ts, 0, 0, ts, ts);
      this.edgeShade(ctx, ts, n, e, s, w);
      ctx.restore();
      if (!this.real) this.edgeOutline(ctx, ts, n, e, s, w, r);
      if (n) {
        ctx.save();
        ctx.scale(ts, ts);
        this.cap(ctx, e, w, ox);
        ctx.restore();
      } else if (s && this.key === 'cave' && hash2(tx, ty, 3) > 0.5) {
        // small stalactite under ceilings
        ctx.save();
        ctx.scale(ts, ts);
        const x = 0.3 + hash2(tx, ty, 4) * 0.4;
        ctx.beginPath();
        ctx.moveTo(x - 0.12, 0.98);
        ctx.lineTo(x + 0.12, 0.98);
        ctx.lineTo(x, 1.3);
        ctx.closePath();
        ctx.fillStyle = this.real ? lg(ctx, 0, 0.98, 0, 1.3, [[0, this.th.dirt], [1, this.th.dirtDark]]) : this.th.dirt;
        ctx.fill();
        if (!this.real) {
          ctx.lineWidth = this.lw;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
        ctx.restore();
      }
    });
  }

  edgeShade(ctx, ts, n, e, s, w) {
    const b = ts * (this.real ? 0.22 : 0.16);
    const dark = this.real ? 'rgba(0,0,0,0.38)' : rgba(this.th.dirtDark, 0.9);
    const none = this.real ? 'rgba(0,0,0,0)' : rgba(this.th.dirtDark, 0);
    if (e) {
      ctx.fillStyle = lg(ctx, ts, 0, ts - b, 0, [[0, dark], [1, none]]);
      ctx.fillRect(ts - b, 0, b, ts);
    }
    if (s) {
      ctx.fillStyle = lg(ctx, 0, ts, 0, ts - b, [[0, dark], [1, none]]);
      ctx.fillRect(0, ts - b, ts, b);
    }
    if (w) {
      ctx.fillStyle = lg(ctx, 0, 0, b, 0, [[0, this.real ? 'rgba(0,0,0,0.22)' : rgba(this.th.dirtDark, 0.5)], [1, none]]);
      ctx.fillRect(0, 0, b, ts);
    }
    if (n && this.real) {
      // contact shadow under the grass/snow cap
      ctx.fillStyle = lg(ctx, 0, ts * 0.12, 0, ts * 0.5, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]);
      ctx.fillRect(0, 0, ts, ts * 0.5);
    }
  }

  edgeOutline(ctx, ts, n, e, s, w, r) {
    const [tl, tr, br, bl] = r;
    ctx.save();
    ctx.lineWidth = this.lw * ts;
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (n) {
      ctx.moveTo(tl, 0);
      ctx.lineTo(ts - tr, 0);
    }
    if (e) {
      ctx.moveTo(ts, tr);
      if (tr) ctx.arcTo(ts, 0, ts - tr, 0, tr);
      ctx.moveTo(ts, tr);
      ctx.lineTo(ts, ts - br);
      if (br) ctx.arcTo(ts, ts, ts - br, ts, br);
    }
    if (s) {
      ctx.moveTo(ts - br, ts);
      ctx.lineTo(bl, ts);
      if (bl) ctx.arcTo(0, ts, 0, ts - bl, bl);
    }
    if (w) {
      ctx.moveTo(0, ts - bl);
      ctx.lineTo(0, tl);
      if (tl) ctx.arcTo(0, 0, tl, 0, tl);
    }
    ctx.stroke();
    ctx.restore();
  }

  /** Top layer of exposed ground: grass, snow, roof tiles or metal. Tile units. */
  cap(ctx, e, w, variant) {
    const k = this.key;
    if (k === 'snow') return this.snowCap(ctx, e, w, variant);
    if (k === 'night') return this.roofCap(ctx, e, w, variant);
    if (k === 'factory') return this.metalCap(ctx, e, w, variant);
    return this.grassCap(ctx, e, w, variant);
  }

  /** Builds the outer outline of a cap band with a wavy lower edge. */
  capPath(ctx, e, w, top, bot, waves, amp, overhang) {
    const x0 = w ? -overhang : -0.003;
    const x1 = e ? 1 + overhang : 1.003;
    const rad = 0.2;
    ctx.beginPath();
    ctx.moveTo(w ? x0 + rad : x0, top);
    ctx.lineTo(e ? x1 - rad : x1, top);
    if (e) {
      ctx.arcTo(x1, top, x1, top + rad, rad);
      ctx.quadraticCurveTo(x1, bot + amp * 1.6, 1 - 0.06, bot + amp);
    } else ctx.lineTo(x1, bot);
    for (let k = waves; k >= 1; k--) {
      const xa = k / waves;
      const xb = (k - 1) / waves;
      if (e && k === waves) ctx.quadraticCurveTo((xa + xb) / 2 + 0.03, bot + amp * 1.6, xb, bot);
      else ctx.quadraticCurveTo((xa + xb) / 2, bot + amp * 2, xb, bot);
    }
    if (w) {
      ctx.quadraticCurveTo(x0, bot + amp * 1.6, x0, top + rad);
      ctx.arcTo(x0, top, x0 + rad, top, rad);
    } else ctx.lineTo(x0, top);
    ctx.closePath();
  }

  /** Outline only the outer edges of a cap (not the seams between tiles). */
  capStroke(ctx, e, w, top, bot, waves, amp, overhang) {
    const x0 = w ? -overhang : 0;
    const x1 = e ? 1 + overhang : 1;
    const rad = 0.2;
    ctx.beginPath();
    // lower wavy edge, left to right
    if (w) {
      ctx.moveTo(x0 + rad, top);
      ctx.arcTo(x0, top, x0, top + rad, rad);
      ctx.quadraticCurveTo(x0, bot + amp * 1.6, 0, bot);
    } else ctx.moveTo(0, bot);
    for (let k = 1; k <= waves; k++) {
      const xa = (k - 1) / waves;
      const xb = k / waves;
      ctx.quadraticCurveTo((xa + xb) / 2, bot + amp * 2, xb, bot);
    }
    if (e) {
      ctx.quadraticCurveTo(x1, bot + amp * 1.6, x1, top + rad);
      ctx.arcTo(x1, top, x1 - rad, top, rad);
    }
    // top edge
    ctx.moveTo(w ? x0 + rad : 0, top);
    ctx.lineTo(e ? x1 - rad : 1, top);
    ctx.lineWidth = this.lw;
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  grassCap(ctx, e, w, variant) {
    const th = this.th;
    const cave = this.key === 'cave';
    if (!this.real) {
      const top = -0.06;
      const bot = 0.24;
      this.capPath(ctx, e, w, top, bot, 3, 0.05, 0.05);
      ctx.fillStyle = th.grass;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = th.grassDark;
      this.capPath(ctx, e, w, bot - 0.08, bot, 3, 0.05, 0.05);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', cave ? 0.35 : 0.28);
      ctx.fillRect(-0.2, top + 0.035, 1.4, 0.05);
      ctx.restore();
      this.capStroke(ctx, e, w, top, bot, 3, 0.05, 0.05);
      // tufts
      const tufts = [0.22, 0.68];
      tufts.forEach((tx, i) => {
        if (hash2(variant, i, 7) < 0.45) return;
        const x = tx + (hash2(variant, i, 8) - 0.5) * 0.15;
        ctx.beginPath();
        ctx.moveTo(x - 0.08, top + 0.01);
        ctx.quadraticCurveTo(x - 0.07, top - 0.08, x - 0.1, top - 0.12);
        ctx.quadraticCurveTo(x - 0.02, top - 0.07, x, top - 0.15);
        ctx.quadraticCurveTo(x + 0.03, top - 0.07, x + 0.1, top - 0.11);
        ctx.quadraticCurveTo(x + 0.07, top - 0.05, x + 0.08, top + 0.01);
        ctx.closePath();
        ctx.fillStyle = th.grass;
        ctx.fill();
        ctx.lineWidth = this.lw * 0.8;
        ctx.strokeStyle = INK;
        ctx.stroke();
      });
      if (cave) {
        for (let i = 0; i < 2; i++) {
          if (hash2(variant, i, 21) < 0.5) continue;
          ctx.save();
          ctx.scale(1 / this.ts, 1 / this.ts);
          this.crystal(ctx, (0.25 + i * 0.5) * this.ts, (top - 0.06) * this.ts, this.ts * 0.12, i + variant, true);
          ctx.restore();
        }
      }
      return;
    }
    // realistic grass: base band plus many blades
    const top = -0.02;
    const bot = 0.2;
    ctx.save();
    if (cave) {
      ctx.shadowColor = rgba(th.grass, 0.6);
      ctx.shadowBlur = this.ts * 0.12;
    }
    this.capPath(ctx, e, w, top, bot, 5, 0.03, 0.04);
    ctx.fillStyle = lg(ctx, 0, top, 0, bot + 0.06, [[0, shade(th.grass, 0.05)], [0.55, th.grassDark], [1, shade(th.grassDark, -0.3)]]);
    ctx.fill();
    ctx.restore();
    const blades = 34;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < blades; i++) {
        const hx = hash2(i, variant, 31 + pass);
        let x = (w ? -0.04 : 0) + hx * ((e ? 1.04 : 1) - (w ? -0.04 : 0));
        if (!w && x < 0.01) x = 0.01;
        const h = (0.07 + hash2(i, variant, 41 + pass) * 0.13) * (pass ? 0.8 : 1);
        const lean = (hash2(i, variant, 51) - 0.5) * 0.1 + (w && x < 0.15 ? -0.05 : 0) + (e && x > 0.85 ? 0.05 : 0);
        const base = 0.04 + hash2(i, variant, 61) * 0.06;
        const col = pass ? mix(th.grass, '#ffffff', hash2(i, variant, 71) * 0.18) : mix(th.grassDark, th.grass, hash2(i, variant, 71) * 0.6);
        ctx.beginPath();
        ctx.moveTo(x - 0.018, base);
        ctx.quadraticCurveTo(x + lean * 0.3, base - h * 0.6, x + lean, base - h);
        ctx.quadraticCurveTo(x + lean * 0.3 + 0.01, base - h * 0.5, x + 0.018, base);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
      }
    }
    if (cave) {
      for (let i = 0; i < 2; i++) {
        if (hash2(variant, i, 21) < 0.5) continue;
        ctx.save();
        ctx.scale(1 / this.ts, 1 / this.ts);
        ctx.shadowColor = '#9be7ff';
        ctx.shadowBlur = this.ts * 0.15;
        this.crystal(ctx, (0.25 + i * 0.5) * this.ts, -0.08 * this.ts, this.ts * 0.12, i + variant, false);
        ctx.restore();
      }
    }
  }

  snowCap(ctx, e, w, variant) {
    const top = -0.08;
    const bot = 0.22;
    if (!this.real) {
      this.capPath(ctx, e, w, top, bot, 2, 0.08, 0.06);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#cfe2f5';
      this.capPath(ctx, e, w, bot - 0.06, bot, 2, 0.08, 0.06);
      ctx.fill();
      ctx.restore();
      this.capStroke(ctx, e, w, top, bot, 2, 0.08, 0.06);
      if (hash2(variant, 1, 5) > 0.5) {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.9;
        circle(ctx, 0.3 + hash2(variant, 2, 5) * 0.4, top + 0.08, 0.025);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      return;
    }
    ctx.save();
    ctx.shadowColor = 'rgba(40,70,110,0.35)';
    ctx.shadowBlur = this.ts * 0.08;
    ctx.shadowOffsetY = this.ts * 0.04;
    this.capPath(ctx, e, w, top, bot, 3, 0.06, 0.06);
    ctx.fillStyle = lg(ctx, 0, top, 0, bot + 0.1, [[0, '#ffffff'], [0.6, '#eef5fc'], [1, '#bcd2e8']]);
    ctx.fill();
    ctx.restore();
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.5 + hash2(i, variant, 3) * 0.5})`;
      circle(ctx, hash2(i, variant, 1), top + 0.03 + hash2(i, variant, 2) * 0.12, 0.006 + hash2(i, variant, 4) * 0.008);
      ctx.fill();
    }
  }

  roofCap(ctx, e, w, variant) {
    const th = this.th;
    const top = -0.05;
    const rows = [[top + 0.02, 0.16], [top + 0.13, 0.3]];
    const x0 = w ? -0.06 : 0;
    const x1 = e ? 1.06 : 1;
    rows.forEach(([y0, y1], ri) => {
      const n = 4;
      for (let i = 0; i < n; i++) {
        const a = x0 + ((x1 - x0) * i) / n + (ri ? (x1 - x0) / n / 2 : 0);
        const b = a + (x1 - x0) / n;
        if (a > x1 - 0.02) continue;
        const bb = Math.min(b, x1);
        ctx.beginPath();
        ctx.moveTo(a, y0);
        ctx.lineTo(bb, y0);
        ctx.lineTo(bb, y1 - 0.06);
        ctx.quadraticCurveTo((a + bb) / 2, y1 + 0.04, a, y1 - 0.06);
        ctx.closePath();
        const c = mix(th.grass, ri ? th.grassDark : shade(th.grass, 0.1), hash2(i, variant + ri * 7, 3) * 0.5);
        if (this.real) {
          ctx.fillStyle = lg(ctx, 0, y0, 0, y1, [[0, shade(c, 0.12)], [1, shade(c, -0.35)]]);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 0.012;
          ctx.stroke();
        } else {
          ctx.fillStyle = c;
          ctx.fill();
          ctx.lineWidth = this.lw * 0.7;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
      }
    });
    // ridge
    rr(ctx, x0, top - 0.04, x1 - x0, 0.08, 0.04);
    ctx.fillStyle = this.real ? lg(ctx, 0, top - 0.04, 0, top + 0.04, [[0, shade(th.grass, 0.25)], [1, th.grassDark]]) : shade(th.grass, 0.2);
    ctx.fill();
    if (!this.real) {
      ctx.lineWidth = this.lw * 0.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  metalCap(ctx, e, w, variant) {
    const th = this.th;
    const x0 = w ? -0.04 : -0.003;
    const x1 = e ? 1.04 : 1.003;
    const top = -0.04;
    const h = 0.2;
    rr(ctx, x0, top, x1 - x0, h, [w ? 0.06 : 0, e ? 0.06 : 0, e ? 0.06 : 0, w ? 0.06 : 0]);
    ctx.fillStyle = this.real ? lg(ctx, 0, top, 0, top + h, [[0, '#e7e7ef'], [0.35, th.grass], [1, th.grassDark]]) : th.grass;
    ctx.fill();
    if (!this.real) {
      ctx.fillStyle = rgba('#ffffff', 0.35);
      ctx.fillRect(x0 + 0.02, top + 0.03, x1 - x0 - 0.04, 0.035);
      ctx.beginPath();
      ctx.moveTo(w ? x0 : 0, top);
      ctx.lineTo(e ? x1 : 1, top);
      ctx.moveTo(w ? x0 : 0, top + h);
      ctx.lineTo(e ? x1 : 1, top + h);
      if (w) {
        ctx.moveTo(x0, top);
        ctx.lineTo(x0, top + h);
      }
      if (e) {
        ctx.moveTo(x1, top);
        ctx.lineTo(x1, top + h);
      }
      ctx.lineWidth = this.lw;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    for (const rx of [0.17, 0.5, 0.83]) {
      ctx.fillStyle = this.real ? rg(ctx, rx - 0.01, top + 0.09, 0, rx, top + 0.1, 0.03, [[0, '#ffffff'], [1, '#56505c']]) : th.grassDark;
      circle(ctx, rx, top + 0.1, 0.025);
      ctx.fill();
    }
  }

  // ------------------------------------------------------------------ blocks
  block(type, frame = 0) {
    return this.sprite('b' + type + '_' + frame, (ctx, ts) => {
      ctx.scale(ts, ts);
      switch (type) {
        case T.STONE: return this.stoneBlock(ctx);
        case T.BOX: return this.boxBlock(ctx, false);
        case T.MULTI: return this.boxBlock(ctx, true);
        case T.PAW: return this.pawBlock(ctx, frame);
        case T.USED: return this.usedBlock(ctx);
        case T.ICE: return this.iceBlock(ctx);
      }
    });
  }

  bevelBlock(ctx, color, r, opts = {}) {
    const real = this.real;
    rr(ctx, 0.02, 0.02, 0.96, 0.96, r);
    if (real) {
      ctx.fillStyle = lg(ctx, 0, 0, 1, 1, [[0, shade(color, 0.22)], [0.5, color], [1, shade(color, -0.32)]]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = rgba('#ffffff', 0.25);
      ctx.fillRect(0, 0, 1, 0.07);
      ctx.fillStyle = rgba('#000000', 0.28);
      ctx.fillRect(0, 0.92, 1, 0.08);
      ctx.fillRect(0.92, 0, 0.08, 1);
      ctx.restore();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = shade(color, -0.22);
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(1, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(0.12, 0.88);
      ctx.lineTo(0.88, 0.88);
      ctx.lineTo(0.88, 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shade(color, 0.3);
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(0, 0);
      ctx.lineTo(1, 0);
      ctx.lineTo(0.88, 0.12);
      ctx.lineTo(0.12, 0.12);
      ctx.lineTo(0.12, 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (!opts.noOutline) {
        rr(ctx, 0.02, 0.02, 0.96, 0.96, r);
        ctx.lineWidth = this.lw;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }
  }

  stoneBlock(ctx) {
    const th = this.th;
    const k = this.key;
    if (k === 'factory') {
      this.bevelBlock(ctx, '#8d8796', 0.08);
      for (const [x, y] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
        ctx.fillStyle = this.real ? rg(ctx, x - 0.015, y - 0.015, 0, x, y, 0.05, [[0, '#f0eef3'], [1, '#4c4652']]) : '#5f5866';
        circle(ctx, x, y, 0.045);
        ctx.fill();
      }
      ctx.strokeStyle = this.real ? 'rgba(0,0,0,0.35)' : INK;
      ctx.lineWidth = this.lw * 0.6;
      ctx.beginPath();
      ctx.moveTo(0.2, 0.5);
      ctx.lineTo(0.8, 0.5);
      ctx.stroke();
      return;
    }
    if (k === 'night') {
      this.bevelBlock(ctx, '#8f5a4f', 0.08);
      ctx.strokeStyle = this.real ? 'rgba(0,0,0,0.3)' : shade('#8f5a4f', -0.35);
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      for (const y of [0.35, 0.65]) {
        ctx.moveTo(0.12, y);
        ctx.lineTo(0.88, y);
      }
      ctx.moveTo(0.5, 0.12);
      ctx.lineTo(0.5, 0.35);
      ctx.moveTo(0.3, 0.35);
      ctx.lineTo(0.3, 0.65);
      ctx.moveTo(0.7, 0.35);
      ctx.lineTo(0.7, 0.65);
      ctx.moveTo(0.5, 0.65);
      ctx.lineTo(0.5, 0.88);
      ctx.stroke();
      return;
    }
    const col = th.stone;
    this.bevelBlock(ctx, col, 0.1);
    if (this.real) {
      // cracks and grain
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 0.018;
      ctx.beginPath();
      ctx.moveTo(0.25, 0.15);
      ctx.lineTo(0.38, 0.4);
      ctx.lineTo(0.3, 0.62);
      ctx.moveTo(0.38, 0.4);
      ctx.lineTo(0.6, 0.48);
      ctx.stroke();
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = `rgba(${hash2(i, 1, 2) > 0.5 ? '255,255,255' : '0,0,0'},0.12)`;
        circle(ctx, 0.12 + hash2(i, 3, 2) * 0.76, 0.12 + hash2(i, 4, 2) * 0.76, 0.015 + hash2(i, 5, 2) * 0.02);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = shade(col, -0.18);
      for (const [x, y] of [[0.3, 0.32], [0.66, 0.6], [0.4, 0.7]]) {
        ell(ctx, x, y, 0.07, 0.05, 0.3);
        ctx.fill();
      }
    }
  }

  boxBlock(ctx, multi) {
    const col = '#c99258';
    this.bevelBlock(ctx, col, 0.06);
    // tape strip
    ctx.fillStyle = this.real ? rgba('#e9d6a8', 0.92) : '#eedbb0';
    ctx.fillRect(0.4, 0.04, 0.2, 0.92);
    if (this.real) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let i = 0; i < 9; i++) ctx.fillRect(0.06 + i * 0.1, 0.06, 0.012, 0.88);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(0.4, 0.04, 0.2, 0.03);
    } else {
      ctx.strokeStyle = INK;
      ctx.lineWidth = this.lw * 0.6;
      ctx.beginPath();
      ctx.moveTo(0.4, 0.06);
      ctx.lineTo(0.4, 0.94);
      ctx.moveTo(0.6, 0.06);
      ctx.lineTo(0.6, 0.94);
      ctx.stroke();
    }
    // arrows "this side up"
    ctx.fillStyle = this.real ? 'rgba(70,40,20,0.45)' : shade(col, -0.35);
    for (const x of [0.2, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(x, 0.62);
      ctx.lineTo(x - 0.07, 0.72);
      ctx.lineTo(x - 0.025, 0.72);
      ctx.lineTo(x - 0.025, 0.82);
      ctx.lineTo(x + 0.025, 0.82);
      ctx.lineTo(x + 0.025, 0.72);
      ctx.lineTo(x + 0.07, 0.72);
      ctx.closePath();
      ctx.fill();
    }
    if (multi) {
      ctx.fillStyle = this.real ? rgba('#f5c542', 0.8) : '#f5c542';
      circle(ctx, 0.5, 0.33, 0.1);
      ctx.fill();
      ctx.strokeStyle = this.real ? 'rgba(90,60,10,0.6)' : INK;
      ctx.lineWidth = this.lw * 0.6;
      ctx.stroke();
    }
  }

  pawBlock(ctx, frame) {
    const col = '#ffc23d';
    if (this.real) {
      rr(ctx, 0.02, 0.02, 0.96, 0.96, 0.08);
      ctx.fillStyle = lg(ctx, 0, 0, 0.9, 1, [[0, '#ffe48a'], [0.45, '#f6b12e'], [1, '#b8661a']]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, 0, 1, 0.06);
      ctx.fillStyle = 'rgba(80,30,0,0.35)';
      ctx.fillRect(0, 0.93, 1, 0.07);
      ctx.fillRect(0.93, 0, 0.07, 1);
      ctx.restore();
      // engraved paw
      ctx.save();
      ctx.translate(0.5, 0.52);
      pawPath(ctx, 0.012, 0.015, 0.5);
      ctx.fillStyle = 'rgba(255,240,200,0.55)';
      ctx.fill();
      pawPath(ctx, 0, 0, 0.5);
      ctx.fillStyle = 'rgba(120,55,5,0.75)';
      ctx.fill();
      ctx.restore();
    } else {
      this.bevelBlock(ctx, col, 0.12);
      ctx.save();
      ctx.translate(0.5, 0.53);
      pawPath(ctx, 0, 0.02, 0.48);
      ctx.fillStyle = shade(col, -0.35);
      ctx.fill();
      pawPath(ctx, 0, 0, 0.48);
      ctx.fillStyle = '#fff6dc';
      ctx.fill();
      ctx.lineWidth = this.lw * 0.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
      for (const [x, y] of [[0.14, 0.14], [0.86, 0.14], [0.14, 0.86], [0.86, 0.86]]) {
        ctx.fillStyle = shade(col, -0.3);
        circle(ctx, x, y, 0.035);
        ctx.fill();
      }
    }
    if (frame > 0) {
      // diagonal shine sweep
      const p = -0.5 + frame * 0.4;
      ctx.save();
      rr(ctx, 0.02, 0.02, 0.96, 0.96, 0.1);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p + 0.22, 0);
      ctx.lineTo(p - 0.18, 1);
      ctx.lineTo(p - 0.4, 1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  usedBlock(ctx) {
    const col = '#9a7350';
    this.bevelBlock(ctx, col, 0.1);
    ctx.save();
    ctx.translate(0.5, 0.53);
    pawPath(ctx, 0, 0, 0.42);
    ctx.fillStyle = this.real ? 'rgba(40,20,5,0.3)' : shade(col, -0.2);
    ctx.fill();
    ctx.restore();
  }

  iceBlock(ctx) {
    rr(ctx, 0.02, 0.02, 0.96, 0.96, this.real ? 0.05 : 0.12);
    ctx.fillStyle = this.real
      ? lg(ctx, 0, 0, 1, 1, [[0, 'rgba(235,250,255,0.95)'], [0.5, 'rgba(150,210,240,0.9)'], [1, 'rgba(80,150,200,0.95)']])
      : '#aee6fb';
    ctx.fill();
    if (!this.real) {
      ctx.lineWidth = this.lw;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 0.05;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0.2, 0.3);
    ctx.lineTo(0.38, 0.14);
    ctx.moveTo(0.22, 0.5);
    ctx.lineTo(0.56, 0.18);
    ctx.stroke();
    if (this.real) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.moveTo(0.6, 0.55);
      ctx.lineTo(0.8, 0.75);
      ctx.lineTo(0.72, 0.9);
      ctx.moveTo(0.8, 0.75);
      ctx.lineTo(0.92, 0.7);
      ctx.stroke();
    }
  }

  // ------------------------------------------------------------------ one way platforms & spikes
  /** mask bits: 2 = semi to the right, 8 = semi to the left. */
  semi(mask) {
    return this.sprite('s' + mask, (ctx, ts) => {
      ctx.scale(ts, ts);
      const e = !(mask & 2);
      const w = !(mask & 8);
      const k = this.key;
      const col = this.th.semi;
      if (k === 'sky') {
        // fluffy cloud
        const x0 = w ? 0.08 : -0.02;
        const x1 = e ? 0.92 : 1.02;
        ctx.save();
        if (this.real) {
          ctx.shadowColor = 'rgba(80,110,160,0.35)';
          ctx.shadowBlur = ts * 0.12;
          ctx.shadowOffsetY = ts * 0.05;
        }
        ctx.beginPath();
        ctx.rect(x0, 0.08, x1 - x0, 0.3);
        for (const [cx, r] of [[0.25, 0.2], [0.55, 0.24], [0.82, 0.18]]) {
          ctx.moveTo(cx + r, 0.12);
          ctx.arc(cx, 0.12, r, 0, Math.PI * 2);
        }
        if (w) {
          ctx.moveTo(0.3, 0.25);
          ctx.arc(0.1, 0.25, 0.17, 0, Math.PI * 2);
        }
        if (e) {
          ctx.moveTo(1.07, 0.25);
          ctx.arc(0.9, 0.25, 0.17, 0, Math.PI * 2);
        }
        ctx.fillStyle = this.real ? lg(ctx, 0, -0.1, 0, 0.45, [[0, '#ffffff'], [0.65, '#f1f5fb'], [1, '#c3d0e4']]) : '#ffffff';
        ctx.fill();
        ctx.restore();
        if (!this.real) {
          ctx.fillStyle = '#dbe6f6';
          ctx.fillRect(x0, 0.3, x1 - x0, 0.08);
          ctx.strokeStyle = INK;
          ctx.lineWidth = this.lw;
          ctx.beginPath();
          ctx.moveTo(x0, 0.4);
          ctx.lineTo(x1, 0.4);
          ctx.stroke();
          ctx.beginPath();
          for (const [cx, r] of [[0.25, 0.2], [0.55, 0.24], [0.82, 0.18]]) {
            ctx.moveTo(cx - r * 0.9, 0.12 - r * 0.42);
            ctx.arc(cx, 0.12, r, Math.PI * 1.15, Math.PI * 1.85);
          }
          ctx.stroke();
        }
        return;
      }
      const thick = 0.3;
      const x0 = w ? 0.02 : -0.01;
      const x1 = e ? 0.98 : 1.01;
      if (k === 'factory') {
        rr(ctx, x0, 0, x1 - x0, 0.24, [w ? 0.05 : 0, e ? 0.05 : 0, e ? 0.05 : 0, w ? 0.05 : 0]);
        ctx.fillStyle = this.real ? lg(ctx, 0, 0, 0, 0.24, [[0, '#f3d27a'], [1, '#9a7420']]) : col;
        ctx.fill();
        if (!this.real) {
          ctx.lineWidth = this.lw;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(40,30,30,0.55)';
        for (let i = 0; i < 5; i++) {
          rr(ctx, 0.07 + i * 0.19, 0.07, 0.1, 0.1, 0.03);
          ctx.fill();
        }
        return;
      }
      rr(ctx, x0, 0, x1 - x0, thick, [w ? 0.08 : 0, e ? 0.08 : 0, e ? 0.08 : 0, w ? 0.08 : 0]);
      ctx.fillStyle = this.real ? lg(ctx, 0, 0, 0, thick, [[0, shade(col, 0.2)], [0.5, col], [1, shade(col, -0.35)]]) : col;
      ctx.fill();
      if (this.real) {
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = 'rgba(60,30,10,0.25)';
        ctx.lineWidth = 0.012;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          const y = 0.06 + i * 0.065;
          ctx.moveTo(-0.1, y);
          ctx.bezierCurveTo(0.3, y + 0.02, 0.6, y - 0.02, 1.1, y + 0.01);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        ctx.fillStyle = rgba('#ffffff', 0.25);
        ctx.fillRect(x0 + 0.03, 0.04, x1 - x0 - 0.06, 0.05);
        rr(ctx, x0, 0, x1 - x0, thick, [w ? 0.08 : 0, e ? 0.08 : 0, e ? 0.08 : 0, w ? 0.08 : 0]);
        ctx.lineWidth = this.lw;
        ctx.strokeStyle = INK;
        ctx.save();
        ctx.beginPath();
        ctx.rect(w ? -0.2 : 0, -0.2, (e ? 1.4 : 1) - (w ? -0.2 : 0), 0.7);
        ctx.clip();
        rr(ctx, x0, 0, x1 - x0, thick, [w ? 0.08 : 0, e ? 0.08 : 0, e ? 0.08 : 0, w ? 0.08 : 0]);
        ctx.stroke();
        ctx.restore();
      }
      // nails
      ctx.fillStyle = this.real ? '#5b4636' : INK;
      for (const x of [0.15, 0.85]) {
        circle(ctx, x, 0.15, 0.022);
        ctx.fill();
      }
      if (k === 'snow') {
        rr(ctx, x0 - 0.01, -0.07, x1 - x0 + 0.02, 0.1, 0.05);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        if (!this.real) {
          ctx.lineWidth = this.lw * 0.7;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
      }
    });
  }

  spikes(variant) {
    return this.sprite('k' + variant, (ctx, ts) => {
      ctx.scale(ts, ts);
      const k = this.key;
      let col = '#c9ced8';
      let dark = '#7d8494';
      if (k === 'cave') {
        col = '#b58cff';
        dark = '#6c45c0';
      } else if (k === 'snow') {
        col = '#d6f1ff';
        dark = '#7fb6dc';
      }
      const n = 3;
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) / n;
        const hgt = 0.55 + (hash2(i, variant, 3) - 0.5) * 0.1;
        ctx.beginPath();
        ctx.moveTo(x - 0.16, 1);
        ctx.lineTo(x, 1 - hgt);
        ctx.lineTo(x + 0.16, 1);
        ctx.closePath();
        if (this.real) {
          ctx.fillStyle = lg(ctx, x - 0.16, 0, x + 0.16, 0, [[0, shade(col, 0.3)], [0.5, col], [0.51, dark], [1, shade(dark, -0.3)]]);
          ctx.fill();
        } else {
          ctx.fillStyle = col;
          ctx.fill();
          ctx.lineWidth = this.lw;
          ctx.strokeStyle = INK;
          ctx.lineJoin = 'round';
          ctx.stroke();
          ctx.fillStyle = dark;
          ctx.beginPath();
          ctx.moveTo(x, 1 - hgt + 0.06);
          ctx.lineTo(x + 0.12, 0.98);
          ctx.lineTo(x, 0.98);
          ctx.closePath();
          ctx.fill();
        }
      }
    });
  }
}
