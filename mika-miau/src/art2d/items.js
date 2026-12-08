// Collectibles, power-ups and level objects. Units are tiles.
import { ell, circle, rr, lg, rg, twoPass, rgba, shade, mix, starPath, pawPath, hsl } from './common.js';

const INK = '#2a2433';

// ------------------------------------------------------------------ coins
/** Coin centred at the origin. kind: coin | wonder | big */
export function drawCoin(ctx, P, t, kind = 'coin', ghost = false) {
  const real = P.real;
  const big = kind === 'big';
  const r = big ? 0.56 : 0.3;
  const spin = Math.cos(t * (big ? 2.2 : 4.2));
  const sx = Math.max(0.12, Math.abs(spin));
  let face = '#ffd23a';
  let edge = '#d89a12';
  let light = '#fff4b0';
  if (kind === 'wonder') {
    face = '#c98bff';
    edge = '#7d3fd0';
    light = '#f2dcff';
  } else if (big) {
    face = '#ff8fc8';
    edge = '#c2407f';
    light = '#ffe0f0';
  }
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.35;
  // edge thickness when turned
  if (sx < 0.95) {
    ctx.fillStyle = edge;
    ell(ctx, (spin > 0 ? -1 : 1) * r * 0.12 * (1 - sx), 0, r * sx + r * 0.1 * (1 - sx), r);
    ctx.fill();
  }
  ctx.scale(sx, 1);
  twoPass(ctx, P, [
    {
      path: (c) => circle(c, 0, 0, r),
      fill: real ? (c) => rg(c, -r * 0.35, -r * 0.4, r * 0.05, 0, 0, r, [[0, light], [0.5, face], [1, edge]]) : face,
      after: (c) => {
        c.strokeStyle = real ? rgba(edge, 0.8) : edge;
        c.lineWidth = r * 0.12;
        circle(c, 0, 0, r * 0.76);
        c.stroke();
        if (kind === 'wonder') {
          starPath(c, 0, 0, r * 0.45, r * 0.2);
          c.fillStyle = light;
          c.fill();
        } else {
          pawPath(c, 0, r * 0.06, r * (big ? 0.8 : 0.72));
          c.fillStyle = real ? rgba(edge, 0.85) : edge;
          c.fill();
        }
        if (!real) {
          c.fillStyle = 'rgba(255,255,255,0.65)';
          ell(c, -r * 0.42, -r * 0.42, r * 0.16, r * 0.1, -0.7);
          c.fill();
        }
      },
    },
  ]);
  ctx.restore();
}

// ------------------------------------------------------------------ moonstone (Mondstein)
export function drawStone(ctx, P, t, appear = 1) {
  const s = 0.4 + appear * 0.6;
  ctx.save();
  ctx.scale(s, s);
  // glow rays
  ctx.save();
  ctx.rotate(t * 0.6);
  const rays = 10;
  for (let i = 0; i < rays; i++) {
    ctx.rotate((Math.PI * 2) / rays);
    ctx.fillStyle = `rgba(255,240,180,${0.18 + 0.1 * Math.sin(t * 3 + i)})`;
    ctx.beginPath();
    ctx.moveTo(-0.06, 0);
    ctx.lineTo(0.06, 0);
    ctx.lineTo(0.02, -1.0);
    ctx.lineTo(-0.02, -1.0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = rg(ctx, 0, 0, 0, 0, 0, 0.75, [[0, 'rgba(255,248,210,0.7)'], [1, 'rgba(255,248,210,0)']]);
  circle(ctx, 0, 0, 0.75);
  ctx.fill();
  twoPass(ctx, P, [
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(0, -0.46);
        c.lineTo(0.34, -0.12);
        c.lineTo(0.22, 0.38);
        c.lineTo(-0.22, 0.38);
        c.lineTo(-0.34, -0.12);
        c.closePath();
      },
      fill: (c) => lg(c, -0.3, -0.4, 0.3, 0.4, [[0, '#fffbe0'], [0.35, hsl((t * 60) % 360, 90, 80)], [0.7, '#9ad8ff'], [1, '#7b6cff']]),
      after: (c) => {
        c.fillStyle = 'rgba(255,255,255,0.6)';
        c.beginPath();
        c.moveTo(0, -0.46);
        c.lineTo(0.12, -0.12);
        c.lineTo(0, 0.38);
        c.lineTo(-0.12, -0.12);
        c.closePath();
        c.fill();
        // crescent
        c.fillStyle = '#fff3b0';
        c.beginPath();
        c.arc(0, 0.02, 0.13, 0, Math.PI * 2);
        c.arc(0.06, -0.02, 0.11, 0, Math.PI * 2, true);
        c.fill();
      },
    },
  ]);
  ctx.restore();
}

// ------------------------------------------------------------------ power-ups
/** Item with its bottom centre at the origin. */
export function drawItem(ctx, P, type, t) {
  const real = P.real;
  ctx.save();
  switch (type) {
    case 'fish': {
      const wig = Math.sin(t * 8) * 0.12;
      ctx.translate(0, -0.38);
      twoPass(ctx, P, [
        {
          path: (c) => {
            c.save();
            c.translate(-0.26, 0);
            c.rotate(wig);
            c.beginPath();
            c.moveTo(0.04, 0);
            c.lineTo(-0.2, -0.17);
            c.quadraticCurveTo(-0.12, 0, -0.2, 0.17);
            c.closePath();
            c.restore();
          },
          fill: real ? '#4f7fae' : '#6fa8dc',
        },
        {
          path: (c) => ell(c, 0.03, 0, 0.32, 0.2),
          fill: real ? (c) => lg(c, 0, -0.2, 0, 0.2, [[0, '#cfe6f7'], [0.5, '#7ea9cf'], [1, '#3e6a99']]) : '#8fc6f2',
          after: (c) => {
            c.fillStyle = real ? 'rgba(255,255,255,0.35)' : '#d9f0ff';
            ell(c, 0.06, 0.07, 0.22, 0.08);
            c.fill();
            c.strokeStyle = real ? 'rgba(30,60,100,0.35)' : '#4f86bd';
            c.lineWidth = 0.02;
            c.beginPath();
            for (let i = 0; i < 3; i++) c.arc(-0.06 + i * 0.09, -0.02, 0.06, -1, 1);
            c.stroke();
          },
        },
      ]);
      ctx.fillStyle = '#ffffff';
      circle(ctx, 0.2, -0.05, 0.055);
      ctx.fill();
      ctx.fillStyle = '#1d1a22';
      circle(ctx, 0.215, -0.05, 0.03);
      ctx.fill();
      break;
    }
    case 'yarn': {
      ctx.translate(0, -0.36 + Math.abs(Math.sin(t * 3)) * -0.04);
      twoPass(ctx, P, [
        {
          path: (c) => circle(c, 0, 0, 0.34),
          fill: real ? (c) => rg(c, -0.1, -0.12, 0.02, 0, 0, 0.36, [[0, '#ff9a90'], [0.6, '#d8393a'], [1, '#7a1418']]) : '#e2483d',
          after: (c) => {
            c.strokeStyle = real ? 'rgba(90,10,15,0.45)' : '#a92a24';
            c.lineWidth = 0.03;
            c.beginPath();
            for (const [rx, ry, a] of [[0.3, 0.1, 0.4], [0.3, 0.12, -0.9], [0.12, 0.3, 0.3], [0.26, 0.2, 1.2]]) {
              c.moveTo(Math.cos(a) * rx, Math.sin(a) * rx * 0.3);
              c.ellipse(0, 0, rx, ry, a, 0, Math.PI * 2);
            }
            c.stroke();
          },
        },
      ]);
      ctx.strokeStyle = real ? '#c73a36' : '#e2483d';
      ctx.lineWidth = 0.035;
      ctx.beginPath();
      ctx.moveTo(0.22, 0.25);
      ctx.quadraticCurveTo(0.42, 0.38, 0.36, 0.34 + Math.sin(t * 4) * 0.04);
      ctx.stroke();
      break;
    }
    case 'dandelion': {
      ctx.strokeStyle = real ? '#5c8f3c' : '#5aa848';
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(0.05, -0.25, 0, -0.45);
      ctx.stroke();
      ctx.fillStyle = real ? '#5c8f3c' : '#5aa848';
      ell(ctx, -0.1, -0.12, 0.1, 0.04, -0.6);
      ctx.fill();
      ctx.translate(0, -0.55);
      ctx.rotate(Math.sin(t * 2) * 0.1);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 0.014;
      ctx.beginPath();
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * 0.05, Math.sin(a) * 0.05);
        ctx.lineTo(Math.cos(a) * 0.3, Math.sin(a) * 0.3);
      }
      ctx.stroke();
      ctx.fillStyle = real ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.6)';
      circle(ctx, 0, 0, 0.3);
      ctx.fill();
      if (P.outline) {
        ctx.strokeStyle = rgba(INK, 0.5);
        ctx.lineWidth = P.lw * 0.6;
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        circle(ctx, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.022);
        ctx.fill();
      }
      ctx.fillStyle = '#c7a75a';
      circle(ctx, 0, 0, 0.06);
      ctx.fill();
      break;
    }
    case 'milk': {
      ctx.translate(0, Math.sin(t * 6) * -0.03);
      twoPass(ctx, P, [
        {
          path: (c) => {
            c.beginPath();
            c.moveTo(-0.08, -0.72);
            c.lineTo(0.08, -0.72);
            c.lineTo(0.08, -0.58);
            c.quadraticCurveTo(0.24, -0.5, 0.24, -0.36);
            c.lineTo(0.24, -0.06);
            c.quadraticCurveTo(0.24, 0, 0.18, 0);
            c.lineTo(-0.18, 0);
            c.quadraticCurveTo(-0.24, 0, -0.24, -0.06);
            c.lineTo(-0.24, -0.36);
            c.quadraticCurveTo(-0.24, -0.5, -0.08, -0.58);
            c.closePath();
          },
          fill: real ? 'rgba(250,250,255,0.95)' : '#ffffff',
          after: (c) => {
            const cols = ['#ff5a5a', '#ffb13d', '#ffe55a', '#5ad16a', '#5ab4ff', '#a874ff'];
            cols.forEach((col, i) => {
              c.fillStyle = col;
              c.fillRect(-0.24, -0.4 + i * 0.05, 0.48, 0.05);
            });
            c.fillStyle = '#ffffff';
            starPath(c, 0, -0.26, 0.09, 0.04);
            c.fill();
            c.fillStyle = '#ff6b8a';
            rr(c, -0.1, -0.8, 0.2, 0.1, 0.04);
            c.fill();
          },
        },
      ]);
      for (let i = 0; i < 3; i++) {
        const a = t * 3 + i * 2.1;
        ctx.fillStyle = hsl((t * 200 + i * 120) % 360, 90, 70);
        starPath(ctx, Math.cos(a) * 0.38, -0.4 + Math.sin(a) * 0.3, 0.06, 0.025);
        ctx.fill();
      }
      break;
    }
    case 'life': {
      const beat = 1 + Math.max(0, Math.sin(t * 6)) * 0.08;
      ctx.translate(0, -0.38);
      ctx.scale(beat, beat);
      twoPass(ctx, P, [
        {
          path: (c) => {
            c.beginPath();
            c.moveTo(-0.27, -0.16);
            c.lineTo(-0.25, -0.42);
            c.lineTo(-0.1, -0.27);
            c.closePath();
            c.moveTo(0.27, -0.16);
            c.lineTo(0.25, -0.42);
            c.lineTo(0.1, -0.27);
            c.closePath();
          },
          fill: '#e64a6a',
        },
        {
          path: (c) => {
            c.beginPath();
            c.moveTo(0, 0.3);
            c.bezierCurveTo(-0.5, -0.02, -0.32, -0.42, 0, -0.18);
            c.bezierCurveTo(0.32, -0.42, 0.5, -0.02, 0, 0.3);
            c.closePath();
          },
          fill: real ? (c) => rg(c, -0.1, -0.15, 0.02, 0, 0, 0.4, [[0, '#ff9db0'], [0.6, '#e2365a'], [1, '#8e1430']]) : '#ff5a7a',
          after: (c) => {
            c.fillStyle = '#ffffff';
            c.font = 'bold 0.2px sans-serif';
            c.textAlign = 'center';
            c.fillText('+1', 0, 0.08);
          },
        },
      ]);
      break;
    }
    case 'mint': {
      // Zauberminze: a glowing magic mint sprig
      const sw = Math.sin(t * 2.5) * 0.08;
      const glow = 0.5 + Math.sin(t * 4) * 0.2;
      ctx.fillStyle = rg(ctx, 0, -0.45, 0, 0, -0.45, 0.7, [[0, `rgba(190,255,230,${glow})`], [1, 'rgba(190,255,230,0)']]);
      circle(ctx, 0, -0.45, 0.7);
      ctx.fill();
      ctx.save();
      ctx.rotate(sw);
      ctx.strokeStyle = real ? '#3f7d4a' : '#3f9a4f';
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -0.78);
      ctx.stroke();
      const leaves = [[-1, -0.2, 0.26], [1, -0.32, 0.26], [-1, -0.48, 0.22], [1, -0.6, 0.2], [0, -0.8, 0.17]];
      leaves.forEach(([side, y, s], i) => {
        ctx.save();
        ctx.translate(0, y);
        ctx.rotate(side === 0 ? 0 : side * (0.9 + Math.sin(t * 3 + i) * 0.1));
        twoPass(ctx, P, [
          {
            path: (c) => {
              c.beginPath();
              c.moveTo(0, 0);
              c.quadraticCurveTo(s * 0.55, -s * 0.5, 0, -s * 1.15);
              c.quadraticCurveTo(-s * 0.55, -s * 0.5, 0, 0);
              c.closePath();
            },
            fill: (c) => lg(c, 0, 0, 0, -s, [[0, '#3fbf6a'], [0.6, hsl((t * 90 + i * 50) % 360, 85, 72)], [1, '#e8fff4']]),
            after: (c) => {
              c.strokeStyle = 'rgba(255,255,255,0.6)';
              c.lineWidth = 0.015;
              c.beginPath();
              c.moveTo(0, -0.02);
              c.lineTo(0, -s * 0.9);
              c.stroke();
            },
          },
        ]);
        ctx.restore();
      });
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.7 + i / 4) % 1;
        ctx.fillStyle = `rgba(255,255,255,${1 - k})`;
        starPath(ctx, Math.sin(i * 2.4 + t) * 0.35, -0.2 - k * 0.8, 0.05 * (1 - k * 0.5), 0.02);
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ spring
export function drawSpring(ctx, P, compress) {
  const real = P.real;
  const h = 0.62 - compress * 0.3;
  twoPass(ctx, P, [
    { path: (c) => rr(c, -0.4, -0.12, 0.8, 0.12, 0.05), fill: real ? '#4d4f58' : '#5b5f72' },
    {
      path: (c) => {
        c.beginPath();
        const n = 4;
        c.moveTo(-0.22, -0.12);
        for (let i = 0; i < n; i++) {
          const y0 = -0.12 - (h - 0.2) * (i / n);
          const y1 = -0.12 - (h - 0.2) * ((i + 0.5) / n);
          c.lineTo(0.22, y1);
          c.lineTo(-0.22, y1 - (h - 0.2) * (0.5 / n));
          if (y0 === 0) break;
        }
      },
      stroke: 0.06,
      fill: real ? '#b9bec9' : '#d0d6e2',
    },
    {
      path: (c) => rr(c, -0.42, -h - 0.04, 0.84, 0.16, 0.08),
      fill: real ? (c) => lg(c, 0, -h - 0.04, 0, -h + 0.12, [[0, '#ff8a7a'], [1, '#b8302a']]) : '#ff5a4f',
      after: (c) => {
        c.fillStyle = 'rgba(255,255,255,0.4)';
        rr(c, -0.34, -h - 0.01, 0.4, 0.04, 0.02);
        c.fill();
      },
    },
  ]);
}

// ------------------------------------------------------------------ checkpoint flag
export function drawCheckpoint(ctx, P, reached, t) {
  const real = P.real;
  const wave = Math.sin(t * 4) * 0.05;
  twoPass(ctx, P, [
    { path: (c) => rr(c, -0.2, -0.1, 0.4, 0.1, 0.04), fill: real ? '#6b5a4e' : '#8a6a52' },
    { path: (c) => rr(c, -0.035, -1.45, 0.07, 1.38, 0.03), fill: real ? '#c9ccd4' : '#e3e6ee' },
    { path: (c) => circle(c, 0, -1.48, 0.07), fill: reached ? '#ffd23a' : '#c9ccd4' },
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(0.04, -1.42);
        c.quadraticCurveTo(0.35, -1.42 + wave, 0.62, -1.36 + wave * 1.5);
        c.lineTo(0.62, -0.98 + wave * 1.5);
        c.quadraticCurveTo(0.35, -1.04 + wave, 0.04, -1.04);
        c.closePath();
      },
      fill: reached ? (real ? (c) => lg(c, 0, -1.4, 0.6, -1, [[0, '#ffe680'], [1, '#e0a010']]) : '#ffcf3a') : real ? '#6d84a8' : '#7d9bd6',
      after: (c) => {
        pawPath(c, 0.33, -1.2 + wave, 0.2);
        c.fillStyle = reached ? '#ffffff' : 'rgba(255,255,255,0.75)';
        c.fill();
      },
    },
  ]);
}

// ------------------------------------------------------------------ goal: scratching post + cat house
export function drawGoalPole(ctx, P, height, flagY, t) {
  // origin: base of the pole on the ground; height in tiles; flagY relative (negative up)
  const real = P.real;
  twoPass(ctx, P, [
    {
      path: (c) => rr(c, -0.12, -height, 0.24, height, 0.06),
      fill: real ? (c) => lg(c, -0.12, 0, 0.12, 0, [[0, '#a88a5c'], [0.45, '#e2c995'], [1, '#8a6c40']]) : '#e8cf98',
      after: (c) => {
        c.strokeStyle = real ? 'rgba(90,60,25,0.45)' : '#b8955c';
        c.lineWidth = 0.025;
        c.beginPath();
        for (let y = -height + 0.1; y < 0; y += 0.12) {
          c.moveTo(-0.12, y);
          c.lineTo(0.12, y - 0.06);
        }
        c.stroke();
      },
    },
    { path: (c) => rr(c, -0.7, -0.3, 1.4, 0.3, 0.1), fill: real ? '#7b5b8a' : '#9b72c9' },
    { path: (c) => rr(c, -0.55, -height - 0.18, 1.1, 0.2, 0.08), fill: real ? '#7b5b8a' : '#9b72c9' },
  ]);
  // dangling toy
  const sw = Math.sin(t * 2) * 0.15;
  ctx.save();
  ctx.translate(0.4, -height);
  ctx.rotate(sw);
  ctx.strokeStyle = real ? '#ddd' : INK;
  ctx.lineWidth = 0.02;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 0.55);
  ctx.stroke();
  twoPass(ctx, P, [{ path: (c) => circle(c, 0, 0.62, 0.1), fill: real ? '#e2483d' : '#ff6b5e' }]);
  ctx.restore();
  // banner sliding down
  ctx.save();
  ctx.translate(0, flagY);
  const wave = Math.sin(t * 5) * 0.05;
  twoPass(ctx, P, [
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(-0.12, -0.05);
        c.quadraticCurveTo(-0.5, -0.05 + wave, -0.85, wave * 1.5);
        c.lineTo(-0.7, 0.25 + wave);
        c.lineTo(-0.85, 0.5 + wave * 1.5);
        c.quadraticCurveTo(-0.5, 0.45 + wave, -0.12, 0.45);
        c.closePath();
      },
      fill: real ? (c) => lg(c, -0.85, 0, 0, 0.4, [[0, '#ff7fb8'], [1, '#c23d7d']]) : '#ff7fb8',
      after: (c) => {
        pawPath(c, -0.42, 0.22 + wave, 0.22);
        c.fillStyle = '#ffffff';
        c.fill();
      },
    },
  ]);
  ctx.restore();
}

export function drawHouse(ctx, P, t) {
  // origin: bottom centre; about 2.6 wide, 2.6 tall
  const real = P.real;
  const wall = real ? '#c98f5a' : '#f2b46c';
  const roof = real ? '#8a3b35' : '#e0574f';
  twoPass(ctx, P, [
    {
      path: (c) => rr(c, -1.1, -1.75, 2.2, 1.75, 0.08),
      fill: real ? (c) => lg(c, 0, -1.75, 0, 0, [[0, shade(wall, 0.12)], [1, shade(wall, -0.25)]]) : wall,
      after: (c) => {
        c.strokeStyle = real ? 'rgba(80,40,10,0.3)' : shade(wall, -0.25);
        c.lineWidth = 0.03;
        c.beginPath();
        for (let y = -1.55; y < 0; y += 0.25) {
          c.moveTo(-1.1, y);
          c.lineTo(1.1, y);
        }
        c.stroke();
        // round door
        c.fillStyle = real ? '#2a1a14' : '#3a2530';
        c.beginPath();
        c.moveTo(-0.42, 0);
        c.lineTo(-0.42, -0.6);
        c.arc(0, -0.6, 0.42, Math.PI, 0);
        c.lineTo(0.42, 0);
        c.closePath();
        c.fill();
        // window
        c.fillStyle = real ? '#ffd98a' : '#ffe9a3';
        circle(c, 0.68, -1.15, 0.2);
        c.fill();
        c.strokeStyle = real ? '#5a3a22' : INK;
        c.lineWidth = 0.04;
        c.beginPath();
        c.moveTo(0.48, -1.15);
        c.lineTo(0.88, -1.15);
        c.moveTo(0.68, -1.35);
        c.lineTo(0.68, -0.95);
        c.stroke();
        // sign
        c.fillStyle = real ? '#e9d8b8' : '#fff3d6';
        rr(c, -0.95, -1.42, 0.62, 0.3, 0.06);
        c.fill();
        c.fillStyle = real ? '#5a3a22' : INK;
        c.font = 'bold 0.17px sans-serif';
        c.textAlign = 'center';
        c.fillText('MIKA', -0.64, -1.22);
      },
    },
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(-1.35, -1.6);
        c.lineTo(0, -2.65);
        c.lineTo(1.35, -1.6);
        c.closePath();
      },
      fill: real ? (c) => lg(c, 0, -2.65, 0, -1.6, [[0, shade(roof, 0.15)], [1, shade(roof, -0.3)]]) : roof,
    },
  ]);
}

// ------------------------------------------------------------------ chatty bird
export function drawBird(ctx, P, e, t) {
  const real = P.real;
  const hop = Math.max(0, Math.sin(t * 3)) * 0.06;
  const talk = e.talk > 0.3 && Math.sin(t * 18) > 0;
  ctx.save();
  ctx.translate(0, -hop);
  ctx.scale(e.facing, 1);
  twoPass(ctx, P, [
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(-0.18, -0.3);
        c.lineTo(-0.38, -0.36);
        c.lineTo(-0.34, -0.24);
        c.closePath();
      },
      fill: real ? '#3b5f8a' : '#4f86d6',
    },
    {
      path: (c) => ell(c, 0, -0.3, 0.24, 0.22),
      fill: real ? (c) => lg(c, 0, -0.52, 0, -0.08, [[0, '#5f8fcf'], [0.5, '#f3d35a'], [1, '#e2b43a']]) : '#ffd84a',
      after: (c) => {
        c.fillStyle = real ? '#3b5f8a' : '#4f86d6';
        c.beginPath();
        c.ellipse(0, -0.46, 0.2, 0.08, 0, Math.PI, Math.PI * 2);
        c.fill();
        c.fillStyle = real ? 'rgba(40,70,120,0.85)' : '#3f74c4';
        ell(c, -0.06, -0.28, 0.13, 0.08, 0.4);
        c.fill();
      },
    },
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(0.2, -0.36);
        c.lineTo(0.34, talk ? -0.38 : -0.33);
        c.lineTo(0.2, -0.3);
        c.closePath();
        if (talk) {
          c.moveTo(0.2, -0.3);
          c.lineTo(0.3, -0.26);
          c.lineTo(0.2, -0.27);
          c.closePath();
        }
      },
      fill: '#f39a2b',
    },
  ]);
  ctx.fillStyle = '#1d1a22';
  circle(ctx, 0.12, -0.36, 0.035);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  circle(ctx, 0.125, -0.37, 0.012);
  ctx.fill();
  ctx.strokeStyle = '#d07a22';
  ctx.lineWidth = 0.025;
  ctx.beginPath();
  ctx.moveTo(-0.04, -0.09);
  ctx.lineTo(-0.05, 0);
  ctx.moveTo(0.05, -0.09);
  ctx.lineTo(0.06, 0);
  ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ cat tunnel opening in the ground
export function drawTunnel(ctx, P, glow, t, back) {
  // origin: centre of the ground line under the tunnel tile
  const real = P.real;
  const stripes = ['#ff7f6b', '#ffd25a', '#6fc4ff'];
  if (back) {
    ctx.fillStyle = real ? '#120c10' : '#2a1d2c';
    ell(ctx, 0, 0, 0.5, 0.16);
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.lineWidth = 0.13;
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = stripes[i];
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.56, 0.2, 0, Math.PI * (0.02 + i * 0.32), Math.PI * (0.34 + i * 0.32));
    ctx.stroke();
  }
  ctx.strokeStyle = real ? 'rgba(0,0,0,0.25)' : INK;
  ctx.lineWidth = P.outline ? P.lw : 0.02;
  ell(ctx, 0, 0, 0.62, 0.26);
  ctx.stroke();
  ell(ctx, 0, 0, 0.5, 0.15);
  ctx.stroke();
  ctx.restore();
  if (glow > 0.05) {
    const y = -0.85 - Math.abs(Math.sin(t * 4)) * 0.15;
    ctx.save();
    ctx.globalAlpha = Math.min(1, glow * 1.5);
    twoPass(ctx, P, [
      {
        path: (c) => {
          c.beginPath();
          c.moveTo(-0.16, y - 0.18);
          c.lineTo(0.16, y - 0.18);
          c.lineTo(0.16, y);
          c.lineTo(0.28, y);
          c.lineTo(0, y + 0.25);
          c.lineTo(-0.28, y);
          c.lineTo(-0.16, y);
          c.closePath();
        },
        fill: '#ffffff',
      },
    ]);
    ctx.restore();
  }
}

// ------------------------------------------------------------------ moving platforms
export function drawPlatform(ctx, P, e, themeKey, t) {
  // origin: top left of the platform, size e.w x e.h
  const real = P.real;
  const w = e.w;
  const fall = e.type === 'fall';
  ctx.save();
  if (fall) ctx.translate(e.shakeX || 0, 0);
  if (themeKey === 'sky') {
    twoPass(ctx, P, [
      {
        path: (c) => {
          c.beginPath();
          for (let i = 0; i < 5; i++) {
            const x = 0.3 + (i / 4) * (w - 0.6);
            const r = i % 2 ? 0.3 : 0.24;
            c.moveTo(x + r, 0.12);
            c.arc(x, 0.12, r, 0, Math.PI * 2);
          }
          c.rect(0.1, 0.1, w - 0.2, 0.3);
        },
        fill: real ? (c) => lg(c, 0, -0.2, 0, 0.45, [[0, '#ffffff'], [1, fall ? '#d7c4d8' : '#c8d6ea']]) : fall ? '#f6e8f6' : '#ffffff',
      },
    ]);
  } else {
    const col = themeKey === 'factory' ? '#9aa0ad' : themeKey === 'cave' ? '#8a6fd0' : themeKey === 'snow' ? '#b9e6ff' : '#c58b52';
    twoPass(ctx, P, [
      {
        path: (c) => rr(c, 0, 0, w, 0.42, 0.12),
        fill: real ? (c) => lg(c, 0, 0, 0, 0.42, [[0, shade(col, 0.25)], [1, shade(col, -0.35)]]) : col,
        after: (c) => {
          c.strokeStyle = real ? 'rgba(0,0,0,0.25)' : shade(col, -0.3);
          c.lineWidth = 0.03;
          c.beginPath();
          for (let x = 1; x < w; x += 1) {
            c.moveTo(x, 0.04);
            c.lineTo(x, 0.38);
          }
          c.stroke();
          c.fillStyle = 'rgba(255,255,255,0.3)';
          rr(c, 0.08, 0.05, w - 0.16, 0.06, 0.03);
          c.fill();
          if (fall) {
            c.strokeStyle = real ? 'rgba(0,0,0,0.4)' : INK;
            c.lineWidth = 0.025;
            c.beginPath();
            c.moveTo(w * 0.45, 0.02);
            c.lineTo(w * 0.52, 0.2);
            c.lineTo(w * 0.47, 0.4);
            c.stroke();
          }
        },
      },
    ]);
    if (e.type === 'v' || e.type === 'h') {
      // little propeller / rails hint
      ctx.fillStyle = real ? '#59606c' : '#5b5f72';
      for (const x of [0.4, w - 0.4]) {
        circle(ctx, x, 0.21, 0.05);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
