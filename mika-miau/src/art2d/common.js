// Canvas helpers shared by all 2D art modules.
import { lerp, hexToRgb, hash2, mix, shade, clamp } from '../util.js';

export { mix, shade, clamp, lerp, hash2 };

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Rounded rectangle path. r may be a number or [tl, tr, br, bl]. */
export function rr(ctx, x, y, w, h, r) {
  const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r];
  const m = Math.min(w, h) / 2;
  const tl = Math.min(a, m), tr = Math.min(b, m), br = Math.min(c, m), bl = Math.min(d, m);
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr) ctx.arcTo(x + w, y, x + w, y + tr, tr);
  ctx.lineTo(x + w, y + h - br);
  if (br) ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
  ctx.lineTo(x + bl, y + h);
  if (bl) ctx.arcTo(x, y + h, x, y + h - bl, bl);
  ctx.lineTo(x, y + tl);
  if (tl) ctx.arcTo(x, y, x + tl, y, tl);
  ctx.closePath();
}

export function ell(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.0001, Math.abs(rx)), Math.max(0.0001, Math.abs(ry)), rot, 0, Math.PI * 2);
}

export function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.0001, r), 0, Math.PI * 2);
}

export function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export function lg(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [t, c] of stops) g.addColorStop(t, c);
  return g;
}

export function rg(ctx, x0, y0, r0, x1, y1, r1, stops) {
  const g = ctx.createRadialGradient(x0, y0, Math.max(0, r0), x1, y1, Math.max(0.0001, r1));
  for (const [t, c] of stops) g.addColorStop(t, c);
  return g;
}

/**
 * Draw shapes in two passes: an ink silhouette (playful style only) and then
 * the fills. Each shape: { path(ctx), fill, after?(ctx) }.
 */
export function twoPass(ctx, P, shapes) {
  if (P.outline) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = P.ink;
    ctx.fillStyle = P.ink;
    ctx.lineWidth = P.lw * 2;
    for (const s of shapes) {
      if (s.noOutline) continue;
      s.path(ctx);
      if (s.stroke) {
        ctx.lineWidth = s.stroke + P.lw * 2;
        ctx.stroke();
        ctx.lineWidth = P.lw * 2;
      } else {
        ctx.stroke();
        ctx.fill();
      }
    }
  }
  for (const s of shapes) {
    s.path(ctx);
    const f = typeof s.fill === 'function' ? s.fill(ctx) : s.fill;
    if (s.stroke) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = s.stroke;
      ctx.strokeStyle = f;
      ctx.stroke();
    } else if (f) {
      ctx.fillStyle = f;
      ctx.fill();
    }
    if (s.after) s.after(ctx);
  }
}

/** Fill the current path and, in the playful style, outline it. */
export function paint(ctx, P, fill, lwScale = 1) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (P.outline) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = P.lw * lwScale;
    ctx.strokeStyle = P.ink;
    ctx.stroke();
  }
}

/** Periodic 2D value noise (period in lattice cells). */
export function makeNoise(seed) {
  return function noise(x, y, period) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const p = period | 0;
    const w = (v) => (p ? ((v % p) + p) % p : v);
    const a = hash2(w(xi), w(yi), seed);
    const b = hash2(w(xi + 1), w(yi), seed);
    const c = hash2(w(xi), w(yi + 1), seed);
    const d = hash2(w(xi + 1), w(yi + 1), seed);
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  };
}

/**
 * Seamless square noise texture. fn(n, u, v, px) writes rgba into px (array of 4).
 * n is fractal noise 0..1, u/v are 0..1 texture coordinates.
 */
export function noiseTexture(size, cells, seed, octaves, fn) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const S = c.width;
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const N = makeNoise(seed);
  const N2 = makeNoise(seed + 77);
  const px = [0, 0, 0, 255];
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      let n = 0;
      let amp = 0.5;
      let tot = 0;
      let f = 1;
      for (let o = 0; o < octaves; o++) {
        n += N(u * cells * f, v * cells * f, cells * f) * amp;
        tot += amp;
        amp *= 0.5;
        f *= 2;
      }
      n /= tot;
      const n2 = N2(u * cells * 4, v * cells * 4, cells * 4);
      fn(n, u, v, px, n2);
      const i = (y * S + x) * 4;
      d[i] = px[0];
      d[i + 1] = px[1];
      d[i + 2] = px[2];
      d[i + 3] = px[3];
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function hexToArr(hex) {
  return hexToRgb(hex);
}

/** Five pointed star path. */
export function starPath(ctx, x, y, r1, r2, n = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = rot + (i * Math.PI) / n;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

/** Paw print (main pad + four toes) centred at x,y with size s. */
export function pawPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.18, s * 0.34, s * 0.27, 0, 0, Math.PI * 2);
  const toes = [[-0.38, -0.2, 0.13], [-0.13, -0.42, 0.14], [0.13, -0.42, 0.14], [0.38, -0.2, 0.13]];
  for (const [dx, dy, r] of toes) {
    ctx.moveTo(x + dx * s + r * s, y + dy * s);
    ctx.ellipse(x + dx * s, y + dy * s, r * s, r * s * 1.2, 0, 0, Math.PI * 2);
  }
}

export function hsl(h, s, l, a = 1) {
  return `hsla(${h},${s}%,${l}%,${a})`;
}
