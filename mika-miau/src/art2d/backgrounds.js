// Parallax backgrounds for every theme in both styles. Drawn in screen pixels.
import { makeCanvas, circle, ell, lg, rg, rgba, mix, shade, hash2, makeNoise, starPath, hsl } from './common.js';

const N = makeNoise(4242);
function fbm(x, seed) {
  let v = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < 4; i++) {
    v += N(x * f + seed * 17.3, seed * 3.1) * a;
    a *= 0.5;
    f *= 2.03;
  }
  return v / 0.9375;
}

/** Per renderer cache for background sprites. */
export class BgCache {
  constructor() {
    this.map = new Map();
  }
  get(key, build) {
    let v = this.map.get(key);
    if (!v) {
      v = build();
      this.map.set(key, v);
    }
    return v;
  }
  clear() {
    this.map.clear();
  }
}

// ------------------------------------------------------------------ building blocks
function skyGradient(ctx, B, cols) {
  const g = ctx.createLinearGradient(0, 0, 0, B.H);
  g.addColorStop(0, cols[0]);
  g.addColorStop(0.55, cols[1]);
  g.addColorStop(1, cols[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, B.W, B.H);
}

function sun(ctx, B, x, y, color) {
  const r = B.ts * 1.1;
  if (B.real) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rg(ctx, x, y, 0, x, y, r * 6, [[0, rgba(color, 0.55)], [0.15, rgba(color, 0.25)], [1, rgba(color, 0)]]);
    ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
    ctx.restore();
    ctx.fillStyle = rg(ctx, x, y, 0, x, y, r * 0.75, [[0, '#ffffff'], [0.7, '#fffbe8'], [1, rgba(color, 0.0)]]);
    circle(ctx, x, y, r * 0.75);
    ctx.fill();
    // soft light rays
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const a = 1.9 + i * 0.22 + Math.sin(B.t * 0.15 + i) * 0.04;
      const len = B.H * 1.4;
      ctx.fillStyle = rgba(color, 0.018);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a - 0.05) * len, y + Math.sin(a - 0.05) * len);
      ctx.lineTo(x + Math.cos(a + 0.05) * len, y + Math.sin(a + 0.05) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(B.t * 0.15);
  ctx.fillStyle = rgba('#fff3a0', 0.45);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(-r * 0.18, r * 0.95);
    ctx.lineTo(r * 0.18, r * 0.95);
    ctx.lineTo(0, r * 1.55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = rgba('#fff7c2', 0.35);
  circle(ctx, x, y, r * 1.0);
  ctx.fill();
  ctx.fillStyle = '#ffe36b';
  circle(ctx, x, y, r * 0.82);
  ctx.fill();
  ctx.fillStyle = '#fff3a8';
  circle(ctx, x - r * 0.2, y - r * 0.2, r * 0.42);
  ctx.fill();
}

function moon(ctx, B, x, y, big = 1) {
  const r = B.ts * 0.9 * big;
  ctx.save();
  ctx.fillStyle = rg(ctx, x, y, r * 0.5, x, y, r * 4, [[0, 'rgba(255,248,220,0.35)'], [1, 'rgba(255,248,220,0)']]);
  ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  ctx.fillStyle = B.real ? rg(ctx, x - r * 0.3, y - r * 0.3, 0, x, y, r, [[0, '#fffdf0'], [1, '#e9dfc0']]) : '#fff4cf';
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.fillStyle = B.real ? 'rgba(170,160,130,0.35)' : 'rgba(230,210,160,0.7)';
  for (const [dx, dy, s] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [0.05, 0.45, 0.12], [-0.35, 0.35, 0.1]]) {
    circle(ctx, x + dx * r, y + dy * r, s * r);
    ctx.fill();
  }
  ctx.restore();
}

function stars(ctx, B, count, alpha = 1) {
  for (let i = 0; i < count; i++) {
    const x = hash2(i, 1, 99) * B.W;
    const y = hash2(i, 2, 99) * B.H * 0.75;
    const tw = 0.55 + 0.45 * Math.sin(B.t * (1 + hash2(i, 3, 99) * 2) + i);
    const s = (0.6 + hash2(i, 4, 99) * 1.6) * (B.ts / 60);
    ctx.fillStyle = `rgba(255,255,240,${tw * alpha})`;
    if (!B.real && i % 7 === 0) {
      starPath(ctx, x, y, s * 3, s * 1.2);
      ctx.fill();
    } else {
      circle(ctx, x, y, s);
      ctx.fill();
    }
  }
}

function cloudSprite(B, i, tint) {
  const ts = B.ts;
  return B.cache.get(`cloud${B.real ? 'r' : 'p'}${i}${tint}${ts}`, () => {
    const w = ts * (4 + hash2(i, 1, 5) * 3);
    const h = ts * 2;
    const c = makeCanvas(w + ts, h + ts);
    const ctx = c.getContext('2d');
    ctx.translate(ts / 2, ts / 2);
    const n = 6 + Math.floor(hash2(i, 2, 5) * 4);
    if (B.real) {
      for (let k = 0; k < n * 3; k++) {
        const x = w * (0.12 + hash2(i, k, 7) * 0.76);
        const y = h * (0.35 + hash2(i, k, 8) * 0.35) - Math.sin((x / w) * Math.PI) * h * 0.2;
        const r = ts * (0.45 + hash2(i, k, 9) * 0.55);
        ctx.fillStyle = rg(ctx, x - r * 0.2, y - r * 0.35, 0, x, y, r, [[0, rgba('#ffffff', 0.9)], [0.6, rgba(mix('#ffffff', tint, 0.15), 0.55)], [1, rgba(tint, 0)]]);
        circle(ctx, x, y, r);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = mix('#ffffff', tint, 0.25);
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const x = w * (0.15 + (k / (n - 1)) * 0.7);
        const r = ts * (0.45 + hash2(i, k, 9) * 0.45) * (1 - Math.abs(k / (n - 1) - 0.5) * 0.7);
        ctx.moveTo(x + r, h * 0.62);
        ctx.arc(x, h * 0.62 - r * 0.4, r, 0, Math.PI * 2);
      }
      ctx.rect(w * 0.12, h * 0.5, w * 0.76, h * 0.16);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const x = w * (0.15 + (k / (n - 1)) * 0.7);
        const r = ts * (0.45 + hash2(i, k, 9) * 0.45) * (1 - Math.abs(k / (n - 1) - 0.5) * 0.7);
        ctx.moveTo(x + r * 0.85, h * 0.62 - r * 0.5);
        ctx.arc(x, h * 0.62 - r * 0.5, r * 0.85, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    return c;
  });
}

function clouds(ctx, B, f, y0, y1, count, tint = '#9fb8d8', drift = 0.15, alpha = 1) {
  const span = B.W + B.ts * 10;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    const spr = cloudSprite(B, i % 5, tint);
    const base = hash2(i, 11, 3) * span;
    let x = (base - B.camX * B.ts * f - B.t * B.ts * drift * (0.5 + hash2(i, 12, 3))) % span;
    if (x < 0) x += span;
    x -= B.ts * 5;
    const y = B.H * (y0 + hash2(i, 13, 3) * (y1 - y0)) + B.lift * f;
    const s = 0.7 + hash2(i, 14, 3) * 0.6;
    ctx.drawImage(spr, x, y, spr.width * s, spr.height * s);
  }
  ctx.restore();
}

/** Mountain / hill ridge as one polygon. */
function ridge(ctx, B, f, base, amp, freq, fill, seed, opts = {}) {
  const ts = B.ts;
  const y0 = B.H * base + B.lift * f;
  const step = Math.max(6, B.W / 70);
  const off = B.camX * ts * f;
  ctx.beginPath();
  ctx.moveTo(0, B.H + 2);
  const pts = [];
  for (let sx = -step; sx <= B.W + step; sx += step) {
    const u = (sx + off) / (ts * 10);
    let n = fbm(u * freq, seed);
    if (opts.sharp) n = 1 - Math.abs(n * 2 - 1);
    const y = y0 - n * amp * B.H;
    pts.push([sx, y]);
    ctx.lineTo(sx, y);
  }
  ctx.lineTo(B.W + step, B.H + 2);
  ctx.closePath();
  ctx.fillStyle = typeof fill === 'function' ? fill(y0 - amp * B.H, y0) : fill;
  ctx.fill();
  if (opts.snow) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = B.real ? 'rgba(255,255,255,0.85)' : '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      const yy = y + amp * B.H * 0.18 * (0.6 + fbm(x * 0.01 + seed, seed + 9) * 0.8);
      if (i === 0) ctx.moveTo(x, y - 2);
      ctx.lineTo(x, Math.min(yy, y0 - amp * B.H * 0.45 + amp * B.H * 0.1));
    }
    for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1] - 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (opts.rim && !B.real) {
    ctx.strokeStyle = opts.rim;
    ctx.lineWidth = Math.max(2, ts * 0.05);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  return pts;
}

/** Row of round hills (playful) or soft mounds (realistic). */
function roundHills(ctx, B, f, base, spacing, color, seed, deco) {
  const ts = B.ts;
  const y0 = B.H * base + B.lift * f;
  const off = B.camX * ts * f;
  const sp = spacing * ts;
  const first = Math.floor((off - sp * 2) / sp);
  const last = Math.ceil((off + B.W + sp * 2) / sp);
  for (let i = first; i <= last; i++) {
    const r = ts * (2.2 + hash2(i, 1, seed) * 2.6);
    const x = i * sp + hash2(i, 2, seed) * sp * 0.6 - off;
    const y = y0 + r * (0.35 + hash2(i, 3, seed) * 0.25);
    const col = mix(color, i % 2 ? shade(color, 0.08) : shade(color, -0.06), 0.5);
    ctx.fillStyle = B.real ? lg(ctx, x, y - r, x, y + r * 0.2, [[0, shade(col, 0.1)], [1, shade(col, -0.2)]]) : col;
    circle(ctx, x, y, r);
    ctx.fill();
    if (!B.real) {
      ctx.fillStyle = rgba('#ffffff', 0.18);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.86, Math.PI * 1.15, Math.PI * 1.55);
      ctx.arc(x, y, r * 0.7, Math.PI * 1.55, Math.PI * 1.15, true);
      ctx.fill();
      if (deco === 'dots') {
        ctx.fillStyle = rgba(shade(col, -0.25), 0.6);
        for (let k = 0; k < 4; k++) {
          const a = Math.PI * (1.2 + hash2(i, k, seed + 1) * 0.6);
          const d = r * (0.3 + hash2(i, k, seed + 2) * 0.45);
          circle(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, ts * 0.12);
          ctx.fill();
        }
      }
    }
  }
  ctx.fillStyle = color;
  ctx.fillRect(0, y0 + ts * 0.5, B.W, B.H);
}

function treeSprite(B, kind, color, i) {
  const ts = B.ts;
  return B.cache.get(`tree${kind}${color}${i}${B.real ? 'r' : 'p'}${ts}`, () => {
    const w = ts * 3;
    const h = ts * 4.4;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const trunk = B.real ? '#5a4030' : '#8a5a3a';
    const cx = w / 2;
    if (kind === 'pine' || kind === 'snowpine') {
      ctx.fillStyle = trunk;
      ctx.fillRect(cx - ts * 0.12, h - ts * 0.8, ts * 0.24, ts * 0.8);
      const layers = 4;
      for (let l = 0; l < layers; l++) {
        const yb = h - ts * 0.6 - l * ts * 0.85;
        const half = ts * (1.25 - l * 0.24);
        ctx.beginPath();
        ctx.moveTo(cx - half, yb);
        ctx.lineTo(cx, yb - ts * 1.3);
        ctx.lineTo(cx + half, yb);
        ctx.closePath();
        ctx.fillStyle = B.real ? lg(ctx, cx - half, 0, cx + half, 0, [[0, shade(color, 0.1)], [1, shade(color, -0.35)]]) : shade(color, l * 0.05);
        ctx.fill();
        if (kind === 'snowpine') {
          ctx.fillStyle = B.real ? 'rgba(255,255,255,0.9)' : '#ffffff';
          ctx.beginPath();
          ctx.moveTo(cx - half * 0.55, yb - ts * 0.55);
          ctx.lineTo(cx, yb - ts * 1.3);
          ctx.lineTo(cx + half * 0.5, yb - ts * 0.6);
          ctx.quadraticCurveTo(cx, yb - ts * 0.45, cx - half * 0.55, yb - ts * 0.55);
          ctx.fill();
        }
      }
    } else {
      ctx.fillStyle = trunk;
      ctx.beginPath();
      ctx.moveTo(cx - ts * 0.16, h);
      ctx.lineTo(cx - ts * 0.1, h - ts * 1.9);
      ctx.lineTo(cx + ts * 0.1, h - ts * 1.9);
      ctx.lineTo(cx + ts * 0.16, h);
      ctx.fill();
      const cy = h - ts * 2.5;
      if (B.real) {
        for (let k = 0; k < 26; k++) {
          const a = hash2(i, k, 3) * Math.PI * 2;
          const d = Math.sqrt(hash2(i, k, 4)) * ts * 0.95;
          const x = cx + Math.cos(a) * d * 1.1;
          const y = cy + Math.sin(a) * d * 0.85;
          const r = ts * (0.35 + hash2(i, k, 5) * 0.3);
          const light = 0.5 - (y - (cy - ts)) / (ts * 2);
          ctx.fillStyle = rg(ctx, x - r * 0.3, y - r * 0.3, 0, x, y, r, [[0, shade(color, 0.12 + light * 0.2)], [1, shade(color, -0.3)]]);
          circle(ctx, x, y, r);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = color;
        circle(ctx, cx, cy, ts * 1.15);
        ctx.fill();
        ctx.fillStyle = shade(color, 0.15);
        circle(ctx, cx - ts * 0.35, cy - ts * 0.35, ts * 0.55);
        ctx.fill();
        ctx.fillStyle = rgba(shade(color, -0.3), 0.6);
        for (let k = 0; k < 4; k++) {
          circle(ctx, cx + (hash2(i, k, 6) - 0.5) * ts * 1.4, cy + (hash2(i, k, 7) - 0.3) * ts, ts * 0.1);
          ctx.fill();
        }
      }
    }
    return c;
  });
}

function trees(ctx, B, f, base, spacing, kind, color, seed, scale = 1, chance = 0.7) {
  const ts = B.ts;
  const y0 = B.H * base + B.lift * f;
  const off = B.camX * ts * f;
  const sp = spacing * ts;
  const first = Math.floor((off - ts * 4) / sp);
  const last = Math.ceil((off + B.W + ts * 4) / sp);
  for (let i = first; i <= last; i++) {
    if (hash2(i, 1, seed) > chance) continue;
    const spr = treeSprite(B, kind, color, ((i % 4) + 4) % 4);
    const s = scale * (0.75 + hash2(i, 2, seed) * 0.5);
    const x = i * sp + hash2(i, 3, seed) * sp * 0.5 - off;
    ctx.drawImage(spr, x - (spr.width * s) / 2, y0 - spr.height * s, spr.width * s, spr.height * s);
  }
}

function haze(ctx, B, y, h, color, a) {
  ctx.fillStyle = lg(ctx, 0, y - h, 0, y + h * 0.3, [[0, rgba(color, 0)], [1, rgba(color, a)]]);
  ctx.fillRect(0, y - h, B.W, h * 1.3);
}

function skyline(ctx, B, f, base, color, seed, lit) {
  const ts = B.ts;
  const y0 = B.H * base + B.lift * f;
  const off = B.camX * ts * f;
  const unit = ts * 1.3;
  const first = Math.floor(off / unit) - 2;
  const last = Math.ceil((off + B.W) / unit) + 2;
  ctx.fillStyle = color;
  ctx.fillRect(0, y0, B.W, B.H - y0 + 2);
  for (let i = first; i <= last; i++) {
    const x = i * unit - off;
    const h = ts * (1.5 + hash2(i, 1, seed) * 4.5);
    const w = unit * (0.85 + hash2(i, 2, seed) * 0.4);
    ctx.fillStyle = color;
    ctx.fillRect(x, y0 - h, w, h + 2);
    if (hash2(i, 3, seed) > 0.6) {
      ctx.fillRect(x + w * 0.4, y0 - h - ts * 0.6, ts * 0.08, ts * 0.6);
    }
    if (lit) {
      for (let wy = 0; wy < h / (ts * 0.5) - 1; wy++) {
        for (let wx = 0; wx < 3; wx++) {
          const on = hash2(i * 7 + wx, wy, seed + 5) > 0.62;
          if (!on) continue;
          ctx.fillStyle = B.real ? 'rgba(255,214,130,0.75)' : '#ffd970';
          ctx.fillRect(x + w * (0.15 + wx * 0.28), y0 - h + ts * 0.35 + wy * ts * 0.5, w * 0.14, ts * 0.22);
        }
      }
    }
  }
}

function factory(ctx, B, f, base, color, seed) {
  const ts = B.ts;
  const y0 = B.H * base + B.lift * f;
  const off = B.camX * ts * f;
  const unit = ts * 6;
  const first = Math.floor(off / unit) - 1;
  const last = Math.ceil((off + B.W) / unit) + 1;
  ctx.fillStyle = color;
  ctx.fillRect(0, y0, B.W, B.H - y0 + 2);
  for (let i = first; i <= last; i++) {
    const x = i * unit - off;
    const h = ts * (2 + hash2(i, 1, seed) * 2);
    ctx.fillStyle = color;
    // saw-tooth roof hall
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y0 - h);
    for (let k = 0; k < 3; k++) {
      ctx.lineTo(x + ts * (k * 1.4 + 1.4), y0 - h - ts * 0.9);
      ctx.lineTo(x + ts * (k * 1.4 + 1.4), y0 - h);
    }
    ctx.lineTo(x + ts * 4.4, y0);
    ctx.fill();
    // chimney
    const cx = x + ts * (4.6 + hash2(i, 2, seed));
    const ch = ts * (4 + hash2(i, 3, seed) * 2.5);
    ctx.fillRect(cx, y0 - ch, ts * 0.6, ch);
    ctx.fillStyle = rgba('#ffffff', 0.12);
    ctx.fillRect(cx, y0 - ch + ts * 0.4, ts * 0.6, ts * 0.15);
    // smoke
    for (let k = 0; k < 5; k++) {
      const p = (B.t * 0.18 + k / 5 + hash2(i, 4, seed)) % 1;
      ctx.fillStyle = `rgba(${B.real ? '90,80,90' : '255,230,220'},${(1 - p) * 0.35})`;
      circle(ctx, cx + ts * 0.3 + p * ts * 2, y0 - ch - p * ts * 3, ts * (0.35 + p * 0.8));
      ctx.fill();
    }
    // lit windows
    ctx.fillStyle = B.real ? 'rgba(255,190,90,0.6)' : '#ffc95a';
    for (let k = 0; k < 4; k++) ctx.fillRect(x + ts * (0.4 + k), y0 - h * 0.55, ts * 0.45, ts * 0.35);
  }
}

function caveLayers(ctx, B) {
  const ts = B.ts;
  const th = B.theme;
  // back wall glow
  ctx.fillStyle = rg(ctx, B.W * 0.5, B.H * 0.6, 0, B.W * 0.5, B.H * 0.6, B.W * 0.7, [[0, rgba(th.mid, 0.6)], [1, rgba(th.sky[0], 0)]]);
  ctx.fillRect(0, 0, B.W, B.H);
  // far crystal pillars
  for (const [f, col, seed, sc] of [[0.15, th.far, 3, 1], [0.35, th.mid, 7, 1.4]]) {
    const off = B.camX * ts * f;
    const unit = ts * 4 * sc;
    const first = Math.floor(off / unit) - 1;
    const last = Math.ceil((off + B.W) / unit) + 1;
    for (let i = first; i <= last; i++) {
      const x = i * unit - off + hash2(i, 1, seed) * unit * 0.5;
      // stalactite from top
      const hTop = ts * (1.5 + hash2(i, 2, seed) * 3) * sc;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x - ts * 0.8 * sc, -2);
      ctx.lineTo(x + ts * 0.8 * sc, -2);
      ctx.lineTo(x + ts * 0.1, hTop + B.lift * f);
      ctx.closePath();
      ctx.fill();
      // stalagmite from bottom
      const hB = ts * (2 + hash2(i, 3, seed) * 3) * sc;
      const yb = B.H * 0.92 + B.lift * f;
      ctx.beginPath();
      ctx.moveTo(x + unit * 0.5 - ts * 0.9 * sc, yb + 2);
      ctx.lineTo(x + unit * 0.5 + ts * 0.9 * sc, yb + 2);
      ctx.lineTo(x + unit * 0.5, yb - hB);
      ctx.closePath();
      ctx.fill();
      // glowing crystal
      if (hash2(i, 4, seed) > 0.4) {
        const cx = x + unit * 0.25;
        const cy = yb - ts * 0.3;
        const glowCol = hash2(i, 5, seed) > 0.5 ? '#7ff0e0' : '#c79bff';
        const pulse = 0.5 + 0.3 * Math.sin(B.t * 1.5 + i);
        ctx.fillStyle = rg(ctx, cx, cy - ts * 0.5, 0, cx, cy - ts * 0.5, ts * 2 * sc, [[0, rgba(glowCol, 0.35 * pulse)], [1, rgba(glowCol, 0)]]);
        circle(ctx, cx, cy - ts * 0.5, ts * 2 * sc);
        ctx.fill();
        ctx.fillStyle = rgba(glowCol, 0.85);
        ctx.beginPath();
        ctx.moveTo(cx - ts * 0.25 * sc, cy);
        ctx.lineTo(cx, cy - ts * 1.1 * sc);
        ctx.lineTo(cx + ts * 0.25 * sc, cy);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = col;
    ctx.fillRect(0, B.H * 0.92 + B.lift * f, B.W, B.H);
  }
}

function underground(ctx, B) {
  const ts = B.ts;
  const th = B.theme;
  const base = mix(th.dirtDark, '#000000', 0.45);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, B.W, B.H);
  const off = B.camX * ts * 0.5;
  const offY = B.camY * ts * 0.5;
  const unit = ts * 1.5;
  ctx.fillStyle = rgba(mix(th.dirtDark, '#000000', 0.25), 0.8);
  for (let y = -1; y < B.H / (unit * 0.5) + 1; y++) {
    for (let x = -1; x < B.W / unit + 2; x++) {
      const ox = (y % 2) * unit * 0.5 - (off % unit);
      const oy = -(offY % (unit * 0.5));
      ctx.fillRect(x * unit + ox + 2, y * unit * 0.5 + oy + 2, unit - 4, unit * 0.5 - 4);
    }
  }
  // warm lanterns
  for (let i = 0; i < 3; i++) {
    const x = ((i * B.W) / 3 + B.W / 6 - (off % (B.W / 3)) + B.W) % B.W;
    const y = B.H * 0.3;
    ctx.fillStyle = rg(ctx, x, y, 0, x, y, ts * 3, [[0, 'rgba(255,200,110,0.35)'], [1, 'rgba(255,200,110,0)']]);
    circle(ctx, x, y, ts * 3);
    ctx.fill();
    ctx.fillStyle = '#ffcf7a';
    circle(ctx, x, y, ts * 0.18);
    ctx.fill();
  }
}

// ------------------------------------------------------------------ themes
const THEME_BG = {
  meadow(ctx, B) {
    const th = B.theme;
    sun(ctx, B, B.W * 0.8, B.H * 0.18, th.sun);
    clouds(ctx, B, 0.05, 0.05, 0.35, 7);
    ridge(ctx, B, 0.12, 0.62, 0.22, 0.6, B.real ? (a, b) => lg(ctx, 0, a, 0, b, [[0, mix(th.far, th.fog, 0.2)], [1, mix(th.far, th.fog, 0.6)]]) : th.far, 1, { sharp: true });
    if (B.real) haze(ctx, B, B.H * 0.62 + B.lift * 0.12, B.H * 0.2, th.fog, 0.6);
    trees(ctx, B, 0.3, 0.74, 2.6, 'round', B.real ? mix(th.mid, th.fog, 0.35) : shade(th.mid, -0.05), 5, 0.6, 0.55);
    roundHills(ctx, B, 0.32, 0.76, 7, B.real ? mix(th.mid, th.fog, 0.25) : th.mid, 11, 'dots');
    if (B.real) haze(ctx, B, B.H * 0.8 + B.lift * 0.32, B.H * 0.12, th.fog, 0.35);
    trees(ctx, B, 0.55, 0.88, 4.5, 'round', B.real ? '#4f8f3e' : th.near, 9, 0.9, 0.5);
    roundHills(ctx, B, 0.58, 0.9, 9, B.real ? mix(th.near, '#2f5a26', 0.2) : th.near, 17);
  },
  sky(ctx, B) {
    const th = B.theme;
    sun(ctx, B, B.W * 0.22, B.H * 0.16, th.sun);
    clouds(ctx, B, 0.04, 0.02, 0.3, 6, '#b9a8d8');
    // distant cloud towers
    ridge(ctx, B, 0.1, 0.72, 0.3, 0.9, B.real ? (a, b) => lg(ctx, 0, a, 0, b, [[0, '#ffffff'], [1, '#d9e3f5']]) : th.far, 21, {});
    clouds(ctx, B, 0.18, 0.45, 0.7, 6, '#a8b8e0', 0.08);
    // floating islands
    const ts = B.ts;
    const off = B.camX * ts * 0.35;
    const unit = ts * 9;
    for (let i = Math.floor(off / unit) - 1; i <= Math.ceil((off + B.W) / unit) + 1; i++) {
      if (hash2(i, 1, 31) < 0.4) continue;
      const x = i * unit - off + hash2(i, 2, 31) * unit * 0.4;
      const y = B.H * (0.38 + hash2(i, 3, 31) * 0.2) + B.lift * 0.35 + Math.sin(B.t * 0.5 + i) * ts * 0.15;
      const w = ts * (2.5 + hash2(i, 4, 31) * 2);
      ctx.fillStyle = B.real ? mix(th.dirt, th.fog, 0.4) : mix(th.dirt, '#ffffff', 0.25);
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x + w / 2, y);
      ctx.lineTo(x + w * 0.1, y + w * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = B.real ? mix(th.grass, th.fog, 0.35) : mix(th.grass, '#ffffff', 0.2);
      ctx.beginPath();
      ctx.ellipse(x, y, w / 2 + ts * 0.1, ts * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      if (hash2(i, 5, 31) > 0.5) {
        const spr = treeSprite(B, 'round', B.real ? mix('#5aa04a', th.fog, 0.35) : '#8ee07a', i & 3);
        ctx.drawImage(spr, x - spr.width * 0.2, y - spr.height * 0.4, spr.width * 0.4, spr.height * 0.4);
      }
    }
    // hot air balloon
    const bx = ((B.t * ts * 0.4 - B.camX * ts * 0.25) % (B.W + ts * 6)) + ts * 3;
    const by = B.H * 0.3 + Math.sin(B.t * 0.6) * ts * 0.3;
    ctx.fillStyle = B.real ? '#d96a4a' : '#ff7a6b';
    ctx.beginPath();
    ctx.arc(B.W - bx, by, ts * 0.8, Math.PI, 0);
    ctx.quadraticCurveTo(B.W - bx + ts * 0.8, by + ts * 0.5, B.W - bx, by + ts * 1.1);
    ctx.quadraticCurveTo(B.W - bx - ts * 0.8, by + ts * 0.5, B.W - bx - ts * 0.8, by);
    ctx.fill();
    ctx.fillStyle = B.real ? '#f2c14e' : '#ffe066';
    ctx.fillRect(B.W - bx - ts * 0.12, by - ts * 0.8, ts * 0.24, ts * 1.85);
    ctx.fillStyle = '#8a5a3a';
    ctx.fillRect(B.W - bx - ts * 0.18, by + ts * 1.35, ts * 0.36, ts * 0.28);
    clouds(ctx, B, 0.45, 0.78, 0.95, 7, '#9fb0d8', 0.05);
  },
  cave(ctx, B) {
    caveLayers(ctx, B);
  },
  night(ctx, B) {
    const th = B.theme;
    stars(ctx, B, 90);
    moon(ctx, B, B.W * 0.78, B.H * 0.2);
    clouds(ctx, B, 0.04, 0.1, 0.35, 4, '#4a4a8a', 0.1, 0.35);
    skyline(ctx, B, 0.15, 0.7, B.real ? '#1f2350' : th.far, 3, true);
    if (B.real) haze(ctx, B, B.H * 0.72, B.H * 0.15, th.fog, 0.5);
    skyline(ctx, B, 0.35, 0.82, B.real ? '#181b3e' : th.mid, 9, true);
  },
  snow(ctx, B) {
    const th = B.theme;
    sun(ctx, B, B.W * 0.75, B.H * 0.15, th.sun);
    clouds(ctx, B, 0.05, 0.05, 0.3, 5, '#a8c0d8');
    ridge(ctx, B, 0.1, 0.6, 0.3, 0.7, B.real ? (a, b) => lg(ctx, 0, a, 0, b, [[0, mix('#8fa8c8', th.fog, 0.3)], [1, mix('#8fa8c8', th.fog, 0.7)]]) : '#a9c3e6', 3, { sharp: true, snow: true });
    if (B.real) haze(ctx, B, B.H * 0.62, B.H * 0.2, th.fog, 0.6);
    ridge(ctx, B, 0.25, 0.75, 0.16, 0.9, B.real ? mix(th.mid, th.fog, 0.2) : th.mid, 8, { snow: false });
    trees(ctx, B, 0.3, 0.8, 1.8, 'snowpine', B.real ? mix('#3d6650', th.fog, 0.4) : '#6aa08a', 13, 0.55, 0.75);
    trees(ctx, B, 0.55, 0.92, 3.2, 'snowpine', B.real ? '#2f5a46' : '#4f8a72', 19, 0.9, 0.6);
    roundHills(ctx, B, 0.58, 0.94, 8, B.real ? '#e4eef7' : '#ffffff', 23);
  },
  factory(ctx, B) {
    const th = B.theme;
    sun(ctx, B, B.W * 0.3, B.H * 0.55, th.sun);
    clouds(ctx, B, 0.04, 0.05, 0.3, 5, '#8a4a5a', 0.1, 0.6);
    factory(ctx, B, 0.15, 0.72, B.real ? '#3a1d30' : th.far, 5);
    if (B.real) haze(ctx, B, B.H * 0.72, B.H * 0.18, th.fog, 0.5);
    factory(ctx, B, 0.35, 0.86, B.real ? '#2a1424' : th.mid, 11);
  },
};

/**
 * B: { W, H, ts, camX, camY, lift, t, theme, themeKey, real, cache, under, wk, wonderType }
 */
export function drawBackground(ctx, B) {
  const th = B.theme;
  if (B.under) {
    underground(ctx, B);
    return;
  }
  skyGradient(ctx, B, B.real ? th.skyReal : th.sky);
  const wk = B.wk || 0;
  if (wk > 0.01) {
    // wonder sky: deep violet with a pink horizon
    ctx.save();
    ctx.globalAlpha = wk * 0.85;
    skyGradient(ctx, B, B.wonderType === 'disco' ? ['#14062e', '#3b0f5e', '#8a1f6e'] : ['#1d1050', '#5b2a9a', '#f29ad8']);
    ctx.restore();
    if (B.wonderType === 'moon' || B.wonderType === 'disco') stars(ctx, B, 60, wk);
    if (B.wonderType === 'moon') moon(ctx, B, B.W * 0.25, B.H * 0.22, 1.8 * wk + 0.01);
  }
  (THEME_BG[B.themeKey] || THEME_BG.meadow)(ctx, B);
}
