// Small decorations placed on top of the terrain. Units are tiles, origin bottom centre.
import { makeCanvas, circle, ell, rr, lg, rg, rgba, shade, mix, hash2 } from './common.js';

const INK = '#2a2433';

const SETS = {
  meadow: { back: ['bush', 'bush', 'fence', 'sunflower'], front: ['flowers', 'flowers', 'tuft', 'tuft', 'mushroom', 'pebble'] },
  sky: { back: ['cloudbush', 'cloudbush'], front: ['flowers', 'tuft', 'tuft'] },
  cave: { back: ['crystals', 'glowshroom'], front: ['smallcrystal', 'pebble', 'glowshroom'] },
  night: { back: ['chimney', 'antenna', 'chimney'], front: ['vent', 'pot'] },
  snow: { back: ['snowpine', 'snowman', 'snowpine'], front: ['snowtuft', 'icerock', 'snowtuft'] },
  factory: { back: ['pipe', 'barrel'], front: ['valve', 'bolt'] },
};

export function propSet(themeKey) {
  return SETS[themeKey] || SETS.meadow;
}

/** Cached prop sprite: returns { canvas, ox, oy } with origin offset in px. */
export function propSprite(cache, type, variant, real, ts, theme) {
  const key = `prop${type}${variant}${real ? 'r' : 'p'}${ts}`;
  return cache.get(key, () => {
    const W = 3.2;
    const H = 3.4;
    const c = makeCanvas(W * ts, H * ts);
    const ctx = c.getContext('2d');
    ctx.translate((W / 2) * ts, (H - 0.2) * ts);
    ctx.scale(ts, ts);
    drawProp(ctx, type, variant, real, theme);
    return { canvas: c, ox: (W / 2) * ts, oy: (H - 0.2) * ts };
  });
}

function outline(ctx, real, lw = 0.045) {
  if (real) return;
  ctx.lineWidth = lw;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawProp(ctx, type, v, real, th) {
  const r = (i) => hash2(v, i, 77);
  switch (type) {
    case 'bush':
    case 'cloudbush': {
      const col = type === 'cloudbush' ? '#f4f8ff' : real ? '#3f7d35' : th.grassDark;
      const n = 3 + Math.floor(r(1) * 2);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 0.42;
        const rad = 0.36 + r(i + 2) * 0.18 - Math.abs(x) * 0.15;
        ctx.moveTo(x + rad, -rad * 0.9);
        ctx.arc(x, -rad * 0.9, rad, 0, Math.PI * 2);
      }
      ctx.fillStyle = real ? lg(ctx, 0, -0.9, 0, 0, [[0, shade(col, 0.2)], [1, shade(col, -0.35)]]) : col;
      ctx.fill();
      outline(ctx, real);
      ctx.fill();
      if (!real) {
        ctx.fillStyle = rgba('#ffffff', 0.25);
        ell(ctx, -0.2, -0.75, 0.14, 0.08, -0.4);
        ctx.fill();
      } else {
        for (let i = 0; i < 18; i++) {
          ctx.fillStyle = rgba(i % 2 ? '#8fd070' : '#1f4a1c', 0.25);
          circle(ctx, (r(i + 10) - 0.5) * n * 0.4, -0.2 - r(i + 30) * 0.7, 0.05 + r(i + 50) * 0.05);
          ctx.fill();
        }
      }
      if (type === 'bush' && r(9) > 0.5) {
        ctx.fillStyle = '#ff6b6b';
        for (let i = 0; i < 4; i++) {
          circle(ctx, (r(i + 60) - 0.5) * n * 0.35, -0.3 - r(i + 70) * 0.5, 0.05);
          ctx.fill();
        }
      }
      break;
    }
    case 'fence': {
      const wood = real ? '#a8835a' : '#e8c28a';
      for (const x of [-0.55, 0, 0.55]) {
        ctx.beginPath();
        ctx.moveTo(x - 0.08, 0);
        ctx.lineTo(x - 0.08, -0.62);
        ctx.lineTo(x, -0.72);
        ctx.lineTo(x + 0.08, -0.62);
        ctx.lineTo(x + 0.08, 0);
        ctx.closePath();
        ctx.fillStyle = real ? lg(ctx, x - 0.08, 0, x + 0.08, 0, [[0, shade(wood, 0.15)], [1, shade(wood, -0.25)]]) : wood;
        ctx.fill();
        outline(ctx, real, 0.035);
      }
      for (const y of [-0.5, -0.25]) {
        rr(ctx, -0.7, y, 1.4, 0.09, 0.03);
        ctx.fillStyle = wood;
        ctx.fill();
        outline(ctx, real, 0.035);
      }
      break;
    }
    case 'sunflower': {
      ctx.strokeStyle = real ? '#4c7a30' : '#5aa848';
      ctx.lineWidth = 0.06;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(0.06, -0.6, 0, -1.2);
      ctx.stroke();
      ctx.fillStyle = real ? '#4c7a30' : '#5aa848';
      ell(ctx, 0.14, -0.45, 0.15, 0.06, -0.5);
      ctx.fill();
      ctx.save();
      ctx.translate(0, -1.25);
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ell(ctx, 0, -0.2, 0.07, 0.13);
        ctx.fillStyle = real ? '#f2b82e' : '#ffd23a';
        ctx.fill();
        outline(ctx, real, 0.025);
      }
      circle(ctx, 0, 0, 0.13);
      ctx.fillStyle = real ? '#5a3a1a' : '#8a5a2a';
      ctx.fill();
      outline(ctx, real, 0.03);
      ctx.restore();
      break;
    }
    case 'flowers': {
      const cols = ['#ff6b8a', '#ffd23a', '#ffffff', '#b78cff', '#ff9a3c'];
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 0.28 + (r(i) - 0.5) * 0.1;
        const h = 0.22 + r(i + 5) * 0.18;
        ctx.strokeStyle = real ? '#4c7a30' : '#3f9a35';
        ctx.lineWidth = 0.03;
        ctx.beginPath();
        ctx.moveTo(x, 0.02);
        ctx.lineTo(x, -h);
        ctx.stroke();
        const col = cols[Math.floor(r(i + 9) * cols.length)];
        ctx.fillStyle = col;
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          ctx.moveTo(x + Math.cos(a) * 0.07 + 0.045, -h + Math.sin(a) * 0.07);
          ctx.arc(x + Math.cos(a) * 0.07, -h + Math.sin(a) * 0.07, 0.045, 0, Math.PI * 2);
        }
        ctx.fill();
        if (!real) {
          ctx.lineWidth = 0.02;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
        ctx.fillStyle = '#ffe680';
        circle(ctx, x, -h, 0.035);
        ctx.fill();
      }
      break;
    }
    case 'tuft':
    case 'snowtuft': {
      const col = type === 'snowtuft' ? '#ffffff' : real ? '#4f9a3a' : th.grass;
      if (!real) ctx.scale(1.5, 1.5);
      ctx.beginPath();
      ctx.moveTo(-0.22, 0.02);
      for (let i = 0; i < 5; i++) {
        const x = -0.18 + i * 0.09;
        ctx.quadraticCurveTo(x - 0.02, -0.15, x + (i - 2) * 0.04, -0.22 - r(i) * 0.12);
        ctx.quadraticCurveTo(x + 0.03, -0.1, x + 0.05, 0.02);
      }
      ctx.closePath();
      ctx.fillStyle = real ? lg(ctx, 0, -0.3, 0, 0, [[0, shade(col, 0.15)], [1, shade(col, -0.25)]]) : col;
      ctx.fill();
      outline(ctx, real, 0.018);
      break;
    }
    case 'mushroom':
    case 'glowshroom': {
      const glow = type === 'glowshroom';
      const cap = glow ? '#7ff0e0' : '#ff5a4f';
      if (glow) {
        ctx.fillStyle = rg(ctx, 0, -0.35, 0, 0, -0.35, 0.7, [[0, 'rgba(127,240,224,0.45)'], [1, 'rgba(127,240,224,0)']]);
        circle(ctx, 0, -0.35, 0.7);
        ctx.fill();
      }
      rr(ctx, -0.07, -0.3, 0.14, 0.3, 0.05);
      ctx.fillStyle = '#f4ede4';
      ctx.fill();
      outline(ctx, real, 0.03);
      ctx.beginPath();
      ctx.moveTo(-0.24, -0.26);
      ctx.quadraticCurveTo(-0.22, -0.52, 0, -0.52);
      ctx.quadraticCurveTo(0.22, -0.52, 0.24, -0.26);
      ctx.closePath();
      ctx.fillStyle = real ? lg(ctx, 0, -0.52, 0, -0.26, [[0, shade(cap, 0.2)], [1, shade(cap, -0.3)]]) : cap;
      ctx.fill();
      outline(ctx, real, 0.03);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [x, y] of [[-0.1, -0.4], [0.08, -0.44], [0.14, -0.33]]) {
        circle(ctx, x, y, 0.03);
        ctx.fill();
      }
      break;
    }
    case 'pebble':
    case 'icerock': {
      const col = type === 'icerock' ? '#bfe3f7' : real ? '#8d8a80' : th.stone;
      ell(ctx, 0, -0.08, 0.2, 0.1);
      ctx.fillStyle = real ? rg(ctx, -0.05, -0.14, 0, 0, -0.08, 0.22, [[0, shade(col, 0.3)], [1, shade(col, -0.3)]]) : col;
      ctx.fill();
      outline(ctx, real, 0.03);
      ell(ctx, 0.22, -0.05, 0.1, 0.06);
      ctx.fill();
      outline(ctx, real, 0.03);
      break;
    }
    case 'crystals':
    case 'smallcrystal': {
      const big = type === 'crystals';
      const cols = ['#9be7ff', '#c79bff', '#7ff0d2'];
      const n = big ? 3 : 2;
      ctx.fillStyle = rg(ctx, 0, -0.4, 0, 0, -0.4, big ? 1.1 : 0.6, [[0, 'rgba(180,140,255,0.4)'], [1, 'rgba(180,140,255,0)']]);
      circle(ctx, 0, -0.4, big ? 1.1 : 0.6);
      ctx.fill();
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (big ? 0.28 : 0.18);
        const h = (big ? 0.9 : 0.4) * (0.6 + r(i) * 0.5);
        const w = big ? 0.14 : 0.08;
        const col = cols[(v + i) % 3];
        ctx.save();
        ctx.translate(x, 0);
        ctx.rotate((i - (n - 1) / 2) * 0.25);
        ctx.beginPath();
        ctx.moveTo(-w, 0);
        ctx.lineTo(-w, -h * 0.75);
        ctx.lineTo(0, -h);
        ctx.lineTo(w, -h * 0.75);
        ctx.lineTo(w, 0);
        ctx.closePath();
        ctx.fillStyle = real ? lg(ctx, -w, 0, w, 0, [[0, '#ffffff'], [0.4, col], [1, shade(col, -0.45)]]) : col;
        ctx.fill();
        outline(ctx, real, 0.03);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(-w * 0.6, -h * 0.7, w * 0.35, h * 0.6);
        ctx.restore();
      }
      break;
    }
    case 'chimney': {
      const brick = real ? '#7a4a40' : '#b86a58';
      rr(ctx, -0.3, -1.1, 0.6, 1.1, 0.04);
      ctx.fillStyle = real ? lg(ctx, -0.3, 0, 0.3, 0, [[0, shade(brick, 0.1)], [1, shade(brick, -0.35)]]) : brick;
      ctx.fill();
      outline(ctx, real);
      ctx.strokeStyle = real ? 'rgba(0,0,0,0.3)' : shade(brick, -0.3);
      ctx.lineWidth = 0.025;
      ctx.beginPath();
      for (let y = -0.85; y < 0; y += 0.25) {
        ctx.moveTo(-0.3, y);
        ctx.lineTo(0.3, y);
      }
      ctx.stroke();
      rr(ctx, -0.36, -1.22, 0.72, 0.16, 0.04);
      ctx.fillStyle = shade(brick, -0.15);
      ctx.fill();
      outline(ctx, real);
      break;
    }
    case 'antenna': {
      ctx.strokeStyle = real ? '#9aa0aa' : INK;
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -1.6);
      for (const [y, w] of [[-1.5, 0.5], [-1.25, 0.4], [-1.0, 0.3]]) {
        ctx.moveTo(-w, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#ff4a5a';
      circle(ctx, 0, -1.65, 0.05);
      ctx.fill();
      break;
    }
    case 'vent':
    case 'valve':
    case 'bolt': {
      const col = real ? '#7e8590' : '#9aa3b5';
      if (type === 'valve') {
        rr(ctx, -0.06, -0.3, 0.12, 0.3, 0.03);
        ctx.fillStyle = col;
        ctx.fill();
        outline(ctx, real, 0.03);
        circle(ctx, 0, -0.34, 0.14);
        ctx.fillStyle = '#e04848';
        ctx.fill();
        outline(ctx, real, 0.03);
      } else {
        rr(ctx, -0.22, type === 'bolt' ? -0.14 : -0.36, 0.44, type === 'bolt' ? 0.14 : 0.36, 0.06);
        ctx.fillStyle = real ? lg(ctx, 0, -0.36, 0, 0, [[0, shade(col, 0.25)], [1, shade(col, -0.3)]]) : col;
        ctx.fill();
        outline(ctx, real, 0.03);
        if (type === 'vent') {
          ctx.strokeStyle = 'rgba(0,0,0,0.4)';
          ctx.lineWidth = 0.03;
          ctx.beginPath();
          for (let y = -0.28; y < -0.05; y += 0.08) {
            ctx.moveTo(-0.15, y);
            ctx.lineTo(0.15, y);
          }
          ctx.stroke();
        }
      }
      break;
    }
    case 'pot': {
      ctx.beginPath();
      ctx.moveTo(-0.2, -0.3);
      ctx.lineTo(0.2, -0.3);
      ctx.lineTo(0.15, 0);
      ctx.lineTo(-0.15, 0);
      ctx.closePath();
      ctx.fillStyle = real ? '#a0522d' : '#e07a4a';
      ctx.fill();
      outline(ctx, real, 0.03);
      ctx.fillStyle = real ? '#3f7d35' : '#5ac85a';
      for (const [x, y, a] of [[-0.1, -0.45, -0.5], [0.1, -0.45, 0.5], [0, -0.55, 0]]) {
        ell(ctx, x, y, 0.06, 0.16, a);
        ctx.fill();
        outline(ctx, real, 0.025);
      }
      break;
    }
    case 'snowpine': {
      ctx.fillStyle = real ? '#5a4030' : '#8a5a3a';
      ctx.fillRect(-0.07, -0.3, 0.14, 0.3);
      for (let l = 0; l < 3; l++) {
        const yb = -0.25 - l * 0.4;
        const half = 0.55 - l * 0.13;
        ctx.beginPath();
        ctx.moveTo(-half, yb);
        ctx.lineTo(0, yb - 0.6);
        ctx.lineTo(half, yb);
        ctx.closePath();
        ctx.fillStyle = real ? lg(ctx, -half, 0, half, 0, [[0, '#4f8a6a'], [1, '#1f4a36']]) : '#4f9a78';
        ctx.fill();
        outline(ctx, real, 0.035);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-half * 0.5, yb - 0.28);
        ctx.lineTo(0, yb - 0.6);
        ctx.lineTo(half * 0.5, yb - 0.3);
        ctx.quadraticCurveTo(0, yb - 0.2, -half * 0.5, yb - 0.28);
        ctx.fill();
      }
      break;
    }
    case 'snowman': {
      for (const [y, rad] of [[-0.3, 0.3], [-0.78, 0.22], [-1.12, 0.16]]) {
        circle(ctx, 0, y, rad);
        ctx.fillStyle = real ? rg(ctx, -rad * 0.3, y - rad * 0.4, 0, 0, y, rad, [[0, '#ffffff'], [1, '#c9d9ea']]) : '#ffffff';
        ctx.fill();
        outline(ctx, real, 0.035);
      }
      ctx.fillStyle = '#ff8a3c';
      ctx.beginPath();
      ctx.moveTo(0.05, -1.12);
      ctx.lineTo(0.28, -1.09);
      ctx.lineTo(0.05, -1.06);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = INK;
      circle(ctx, -0.05, -1.17, 0.025);
      ctx.fill();
      circle(ctx, 0.07, -1.17, 0.025);
      ctx.fill();
      rr(ctx, -0.18, -1.36, 0.36, 0.08, 0.02);
      ctx.fillStyle = '#e2483d';
      ctx.fill();
      break;
    }
    case 'pipe': {
      const col = real ? '#6f7480' : '#9aa3b5';
      rr(ctx, -0.18, -1.3, 0.36, 1.3, 0.05);
      ctx.fillStyle = real ? lg(ctx, -0.18, 0, 0.18, 0, [[0, shade(col, -0.2)], [0.4, shade(col, 0.3)], [1, shade(col, -0.4)]]) : col;
      ctx.fill();
      outline(ctx, real);
      rr(ctx, -0.6, -1.3, 0.6, 0.3, 0.05);
      ctx.fill();
      outline(ctx, real);
      rr(ctx, -0.24, -0.5, 0.48, 0.12, 0.04);
      ctx.fillStyle = shade(col, -0.2);
      ctx.fill();
      outline(ctx, real, 0.03);
      break;
    }
    case 'barrel': {
      rr(ctx, -0.32, -0.8, 0.64, 0.8, 0.12);
      ctx.fillStyle = real ? lg(ctx, -0.32, 0, 0.32, 0, [[0, '#3a6a8a'], [0.4, '#5aa0c8'], [1, '#24485e']]) : '#5ab4e8';
      ctx.fill();
      outline(ctx, real);
      ctx.fillStyle = '#ffd23a';
      ctx.fillRect(-0.32, -0.55, 0.64, 0.08);
      ctx.fillRect(-0.32, -0.28, 0.64, 0.08);
      break;
    }
  }
}
