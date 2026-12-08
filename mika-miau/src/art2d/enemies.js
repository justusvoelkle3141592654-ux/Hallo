// Enemies and projectiles. Units are tiles, origin at the bottom centre of the hitbox.
import { ell, circle, rr, lg, rg, twoPass, rgba, shade, mix, starPath } from './common.js';

const INK = '#2a2433';

function eyes(ctx, P, list, opts = {}) {
  // list of [x, y, r]; opts: { angry, look, closed, scared, color }
  for (const [x, y, r] of list) {
    if (opts.closed) {
      ctx.strokeStyle = P.real ? '#1a1a1a' : INK;
      ctx.lineWidth = r * 0.45;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = P.real ? '#f4f1ea' : '#ffffff';
    circle(ctx, x, y, r);
    ctx.fill();
    if (P.outline) {
      ctx.lineWidth = P.lw * 0.7;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.fillStyle = opts.color || '#1d1a22';
    circle(ctx, x + (opts.look || 0) * r * 0.35, y + (opts.scared ? -r * 0.1 : r * 0.12), r * (opts.scared ? 0.35 : 0.55));
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, x + (opts.look || 0) * r * 0.35 - r * 0.18, y - r * 0.1, r * 0.18);
    ctx.fill();
  }
  if (opts.angry) {
    ctx.strokeStyle = P.real ? '#1a1a1a' : INK;
    ctx.lineWidth = list[0][2] * 0.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    list.forEach(([x, y, r], i) => {
      const d = i === 0 ? 1 : -1;
      ctx.moveTo(x - r * 1.1 * d, y - r * 1.5);
      ctx.lineTo(x + r * 0.9 * d, y - r * 0.95);
    });
    ctx.stroke();
  }
}

// ------------------------------------------------------------------ cucumber
export function drawCucumber(ctx, P, e, t) {
  const real = P.real;
  const step = Math.sin(t * 9);
  const green = real ? '#3f8f3a' : '#57b84a';
  const dark = real ? '#1f4f22' : '#2f7d32';
  ctx.save();
  ctx.scale(e.facing, 1);
  const shapes = [
    { path: (c) => ell(c, -0.13, -0.07 - Math.max(0, step) * 0.05, 0.09, 0.06), fill: dark },
    { path: (c) => ell(c, 0.13, -0.07 - Math.max(0, -step) * 0.05, 0.09, 0.06), fill: dark },
    {
      path: (c) => {
        c.save();
        c.translate(0, -0.5);
        c.rotate(0.06 + step * 0.03);
        rr(c, -0.26, -0.43, 0.52, 0.86, 0.26);
        c.restore();
      },
      fill: real ? (c) => lg(c, -0.26, 0, 0.26, 0, [[0, shade(green, 0.25)], [0.45, green], [1, dark]]) : green,
      after: (c) => {
        c.save();
        c.translate(0, -0.5);
        c.rotate(0.06 + step * 0.03);
        // stripes and bumps
        c.strokeStyle = rgba(real ? '#c8e6a0' : '#a5dc7a', real ? 0.35 : 0.6);
        c.lineWidth = 0.025;
        c.beginPath();
        for (const x of [-0.12, 0.0, 0.12]) {
          c.moveTo(x, -0.36);
          c.quadraticCurveTo(x * 1.4, 0, x, 0.36);
        }
        c.stroke();
        c.fillStyle = real ? 'rgba(20,50,20,0.5)' : dark;
        for (const [x, y] of [[-0.15, -0.2], [0.1, 0.05], [-0.06, 0.24], [0.16, -0.28], [-0.17, 0.12]]) {
          circle(c, x, y, 0.02);
          c.fill();
        }
        // stem
        c.fillStyle = real ? '#6d5a2c' : '#8a6a32';
        rr(c, -0.04, -0.5, 0.08, 0.1, 0.03);
        c.fill();
        c.restore();
      },
    },
  ];
  twoPass(ctx, P, shapes);
  if (!e.dead || e.squashed) {
    eyes(ctx, P, [[0.02, -0.66, 0.085], [0.17, -0.65, 0.075]], { angry: true, look: 0.6, closed: e.squashed });
    if (!e.squashed) {
      ctx.strokeStyle = real ? '#1a1a1a' : INK;
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.arc(0.11, -0.44, 0.06, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ vacuum robot
export function drawVacuum(ctx, P, e, t) {
  const real = P.real;
  const body = real ? '#3b3f48' : '#a99cff';
  const top = real ? '#5c626e' : '#d9d2ff';
  const off = e.state === 'off';
  const slide = e.state === 'slide';
  ctx.save();
  ctx.scale(e.facing, 1);
  if (off) ctx.rotate(-0.05);
  const shapes = [
    { path: (c) => ell(c, -0.26, -0.06, 0.08, 0.06), fill: '#26232b' },
    { path: (c) => ell(c, 0.26, -0.06, 0.08, 0.06), fill: '#26232b' },
    {
      path: (c) => rr(c, -0.46, -0.48, 0.92, 0.42, 0.19),
      fill: real ? (c) => lg(c, 0, -0.48, 0, -0.06, [[0, shade(body, 0.25)], [0.5, body], [1, shade(body, -0.35)]]) : body,
      after: (c) => {
        c.fillStyle = real ? rgba(top, 0.9) : top;
        ell(c, 0, -0.43, 0.38, 0.07);
        c.fill();
        // bumper
        c.fillStyle = real ? '#1e2026' : shade(body, -0.3);
        rr(c, 0.3, -0.36, 0.16, 0.24, 0.08);
        c.fill();
        // visor
        c.fillStyle = real ? '#121318' : '#3a3150';
        rr(c, -0.05, -0.37, 0.36, 0.15, 0.07);
        c.fill();
        const glow = off ? '#4a4452' : slide ? '#ffb347' : '#ff4d5e';
        c.fillStyle = glow;
        if (real && !off) {
          c.shadowColor = glow;
          c.shadowBlur = (P.ts || 60) * 0.12;
        }
        if (off) {
          c.fillRect(0.02, -0.3, 0.08, 0.02);
          c.fillRect(0.17, -0.3, 0.08, 0.02);
        } else {
          rr(c, 0.03, -0.33, 0.07, 0.06, 0.02);
          c.fill();
          rr(c, 0.18, -0.33, 0.07, 0.06, 0.02);
          c.fill();
        }
        c.shadowBlur = 0;
        // sensor dome
        c.fillStyle = real ? '#8a909c' : '#ffffff';
        ell(c, -0.12, -0.49, 0.1, 0.05);
        c.fill();
      },
    },
  ];
  twoPass(ctx, P, shapes);
  // side brush
  ctx.save();
  ctx.translate(0.38, -0.05);
  ctx.rotate(off ? 0 : t * (slide ? 30 : 14));
  ctx.strokeStyle = real ? '#9aa0aa' : INK;
  ctx.lineWidth = 0.025;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 0.12, Math.sin(a) * 0.05);
  }
  ctx.stroke();
  ctx.restore();
  if (slide) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const y = -0.15 - i * 0.12;
      ctx.moveTo(-0.55, y);
      ctx.lineTo(-0.85 - i * 0.05, y);
    }
    ctx.stroke();
  }
  if (off) {
    ctx.fillStyle = real ? 'rgba(220,220,240,0.8)' : INK;
    ctx.font = 'bold 0.22px sans-serif';
    ctx.save();
    ctx.scale(e.facing, 1);
    ctx.fillText('z', 0.1 + Math.sin(t * 2) * 0.03, -0.62 - (t % 1) * 0.15);
    ctx.restore();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ dog
export function drawDog(ctx, P, e, t) {
  const real = P.real;
  const fur = real ? '#b98552' : '#e3a865';
  const dark = real ? '#6b4426' : '#9b6230';
  const white = real ? '#efe6da' : '#fff7ec';
  const fast = e.state === 'charge' || e.state === 'flee';
  const moving = e.state === 'walk' || fast || e.state === 'dizzy';
  const ph = t * (fast ? 20 : 10);
  const amp = moving ? (fast ? 0.8 : 0.5) : 0;
  const A = [Math.sin(ph) * amp, Math.sin(ph + Math.PI) * amp, Math.sin(ph + Math.PI) * amp, Math.sin(ph) * amp];
  const bodyY = -0.42;
  const barking = e.state === 'bark';
  ctx.save();
  ctx.scale(e.facing, 1);
  if (fast) ctx.rotate(Math.sin(ph) * 0.04);
  const shapes = [];
  const leg = (x, a, far) => {
    const len = 0.32;
    const fx = x + Math.sin(a) * len;
    const fy = bodyY + 0.1 + Math.cos(a) * len;
    shapes.push({
      path: (c) => {
        c.beginPath();
        c.moveTo(x, bodyY + 0.1);
        c.lineTo(fx, fy - 0.03);
      },
      stroke: 0.1,
      fill: far ? shade(fur, -0.2) : fur,
    });
    shapes.push({ path: (c) => ell(c, fx + 0.03, fy - 0.03, 0.07, 0.045), fill: far ? shade(white, -0.15) : white });
  };
  leg(0.22, A[1], true);
  leg(-0.22, A[3], true);
  // tail
  const wag = Math.sin(t * (e.state === 'flee' ? 4 : 14)) * 0.35;
  shapes.push({
    path: (c) => {
      c.beginPath();
      c.moveTo(-0.34, bodyY - 0.06);
      c.quadraticCurveTo(-0.5, bodyY - 0.2 + wag * 0.2, -0.46 + wag * 0.2, e.state === 'flee' ? bodyY + 0.1 : bodyY - 0.36);
    },
    stroke: 0.08,
    fill: fur,
  });
  shapes.push({
    path: (c) => ell(c, 0, bodyY, 0.38, 0.2),
    fill: real ? (c) => lg(c, 0, bodyY - 0.2, 0, bodyY + 0.2, [[0, shade(fur, 0.15)], [1, shade(fur, -0.25)]]) : fur,
    after: (c) => {
      c.fillStyle = real ? 'rgba(40,25,15,0.55)' : dark;
      ell(c, -0.05, bodyY - 0.1, 0.22, 0.1);
      c.fill();
      c.fillStyle = white;
      ell(c, 0.18, bodyY + 0.08, 0.16, 0.1);
      c.fill();
    },
  });
  leg(-0.2, A[2], false);
  leg(0.24, A[0], false);
  // head
  const hx = barking ? 0.44 : 0.38;
  const hy = -0.66;
  shapes.push({
    path: (c) => {
      c.beginPath();
      c.ellipse(hx, hy, 0.19, 0.17, 0, 0, Math.PI * 2);
      c.moveTo(hx + 0.32, hy + 0.06);
      c.ellipse(hx + 0.2, hy + 0.06, 0.13, barking ? 0.11 : 0.09, 0, 0, Math.PI * 2);
    },
    fill: real ? (c) => rg(c, hx - 0.05, hy - 0.08, 0.02, hx, hy, 0.3, [[0, shade(fur, 0.2)], [1, shade(fur, -0.15)]]) : fur,
    after: (c) => {
      c.fillStyle = white;
      ell(c, hx + 0.2, hy + 0.09, 0.11, 0.06);
      c.fill();
      c.fillStyle = '#1d1a1a';
      ell(c, hx + 0.32, hy + 0.02, 0.045, 0.035);
      c.fill();
      if (barking || e.state === 'rest') {
        c.fillStyle = '#5a1f24';
        ell(c, hx + 0.22, hy + 0.13, 0.07, 0.05);
        c.fill();
        c.fillStyle = '#f07a8a';
        ell(c, hx + 0.22, hy + 0.17, 0.045, 0.06);
        c.fill();
      }
      // collar
      c.fillStyle = '#e04848';
      rr(c, hx - 0.12, hy + 0.12, 0.2, 0.06, 0.03);
      c.fill();
      c.fillStyle = '#ffd34d';
      circle(c, hx - 0.02, hy + 0.2, 0.03);
      c.fill();
    },
  });
  // ear
  const earSwing = e.state === 'flee' ? -0.6 : Math.sin(ph) * 0.15;
  shapes.push({
    path: (c) => {
      c.save();
      c.translate(hx - 0.06, hy - 0.12);
      c.rotate(0.3 + earSwing);
      c.beginPath();
      c.ellipse(-0.02, 0.1, 0.07, 0.14, 0, 0, Math.PI * 2);
      c.restore();
    },
    fill: dark,
  });
  twoPass(ctx, P, shapes);
  const dizzy = e.state === 'dizzy';
  eyes(ctx, P, [[hx + 0.08, hy - 0.04, 0.05]], { angry: e.state === 'charge' || barking, scared: e.state === 'flee', closed: dizzy, look: 0.5 });
  if (dizzy) {
    for (let i = 0; i < 3; i++) {
      const a = t * 4 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#ffd84a';
      starPath(ctx, hx + Math.cos(a) * 0.22, hy - 0.28 + Math.sin(a) * 0.06, 0.06, 0.025);
      ctx.fill();
    }
  }
  if (barking) {
    ctx.strokeStyle = P.real ? 'rgba(255,255,255,0.8)' : INK;
    ctx.lineWidth = 0.025;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = -0.5 + i * 0.5;
      ctx.moveTo(hx + 0.42 + Math.cos(a) * 0.08, hy + 0.06 + Math.sin(a) * 0.08);
      ctx.lineTo(hx + 0.42 + Math.cos(a) * 0.22, hy + 0.06 + Math.sin(a) * 0.22);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ crow
export function drawCrow(ctx, P, e, t) {
  const real = P.real;
  const black = real ? '#1f2128' : '#3a3550';
  const flap = Math.sin(t * 13);
  ctx.save();
  ctx.scale(e.facing, 1);
  ctx.translate(0, -0.3);
  const shapes = [
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(-0.22, 0.02);
        c.lineTo(-0.48, -0.06);
        c.lineTo(-0.46, 0.08);
        c.closePath();
      },
      fill: shade(black, -0.1),
    },
    {
      path: (c) => {
        c.save();
        c.translate(-0.02, -0.05);
        c.rotate(flap * 0.7 - 0.2);
        c.beginPath();
        c.ellipse(-0.12, -0.12, 0.22, 0.09, -0.6, 0, Math.PI * 2);
        c.restore();
      },
      fill: shade(black, -0.15),
    },
    {
      path: (c) => {
        c.beginPath();
        c.ellipse(0, 0, 0.27, 0.17, 0, 0, Math.PI * 2);
        c.moveTo(0.38, -0.12);
        c.arc(0.24, -0.12, 0.14, 0, Math.PI * 2);
      },
      fill: real ? (c) => lg(c, 0, -0.25, 0, 0.17, [[0, '#3c4152'], [1, '#121318']]) : black,
    },
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(0.34, -0.15);
        c.lineTo(0.52, -0.1);
        c.lineTo(0.34, -0.05);
        c.closePath();
      },
      fill: '#f6b23c',
    },
    {
      path: (c) => {
        c.save();
        c.translate(0.02, -0.06);
        c.rotate(-flap * 0.8 + 0.1);
        c.beginPath();
        c.ellipse(-0.1, -0.14, 0.24, 0.09, -0.8, 0, Math.PI * 2);
        c.restore();
      },
      fill: real ? '#2c303b' : shade(black, 0.15),
    },
  ];
  twoPass(ctx, P, shapes);
  eyes(ctx, P, [[0.27, -0.16, 0.045]], { angry: true, look: 0.6 });
  ctx.restore();
}

// ------------------------------------------------------------------ hedgehog
export function drawHedgehog(ctx, P, e, t) {
  const real = P.real;
  const spike = real ? '#4a3527' : '#7a5236';
  const face = real ? '#d4ab7a' : '#f0c592';
  const step = Math.sin(t * 10);
  ctx.save();
  ctx.scale(e.facing, 1);
  const shapes = [
    { path: (c) => ell(c, -0.14, -0.05 - Math.max(0, step) * 0.04, 0.07, 0.05), fill: '#5a3d2a' },
    { path: (c) => ell(c, 0.16, -0.05 - Math.max(0, -step) * 0.04, 0.07, 0.05), fill: '#5a3d2a' },
    {
      path: (c) => {
        c.beginPath();
        const n = 11;
        for (let i = 0; i <= n; i++) {
          const a = Math.PI + (i / n) * Math.PI * 0.95;
          const r1 = 0.36;
          const r2 = 0.5;
          const x = Math.cos(a) * r1 - 0.04;
          const y = -0.12 + Math.sin(a) * r1 * 0.95;
          const a2 = a + (Math.PI / n) * 0.5;
          if (i === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
          if (i < n) c.lineTo(Math.cos(a2) * r2 - 0.04, -0.12 + Math.sin(a2) * r2 * 0.95);
        }
        c.lineTo(0.3, -0.06);
        c.lineTo(-0.38, -0.06);
        c.closePath();
      },
      fill: real ? (c) => rg(c, -0.1, -0.4, 0.05, -0.05, -0.15, 0.55, [[0, '#8a6a4f'], [1, spike]]) : spike,
    },
    {
      path: (c) => {
        c.beginPath();
        c.ellipse(0.18, -0.2, 0.2, 0.15, 0.15, 0, Math.PI * 2);
        c.moveTo(0.48, -0.16);
        c.ellipse(0.36, -0.16, 0.12, 0.07, 0.2, 0, Math.PI * 2);
      },
      fill: face,
    },
  ];
  twoPass(ctx, P, shapes);
  ctx.fillStyle = '#1d1a1a';
  circle(ctx, 0.47, -0.17, 0.035);
  ctx.fill();
  eyes(ctx, P, [[0.22, -0.26, 0.045]], { look: 0.6 });
  if (!real) {
    ctx.strokeStyle = shade(spike, 0.35);
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 1.1 + i * 0.35;
      ctx.moveTo(Math.cos(a) * 0.18 - 0.04, -0.12 + Math.sin(a) * 0.18);
      ctx.lineTo(Math.cos(a) * 0.3 - 0.04, -0.12 + Math.sin(a) * 0.3);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ spray bottle
export function drawSprayer(ctx, P, e, t) {
  const real = P.real;
  const squeeze = e.shootAnim > 0 ? 1 : 0;
  const step = Math.sin(t * 6);
  ctx.save();
  ctx.scale(e.facing, 1);
  const shapes = [
    { path: (c) => ell(c, -0.1, -0.05 - Math.max(0, step) * 0.03, 0.08, 0.05), fill: '#2b6aa8' },
    { path: (c) => ell(c, 0.12, -0.05 - Math.max(0, -step) * 0.03, 0.08, 0.05), fill: '#2b6aa8' },
    {
      path: (c) => rr(c, -0.24, -0.64, 0.48, 0.58, 0.12),
      fill: real ? 'rgba(160,215,245,0.75)' : '#a9dcf7',
      after: (c) => {
        c.save();
        rr(c, -0.24, -0.64, 0.48, 0.58, 0.12);
        c.clip();
        c.fillStyle = real ? 'rgba(40,130,210,0.75)' : '#58aee8';
        const wave = Math.sin(t * 3) * 0.02;
        c.beginPath();
        c.moveTo(-0.3, -0.36 + wave);
        c.quadraticCurveTo(0, -0.4 - wave, 0.3, -0.36 + wave);
        c.lineTo(0.3, 0);
        c.lineTo(-0.3, 0);
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.5)';
        rr(c, -0.19, -0.58, 0.06, 0.44, 0.03);
        c.fill();
        c.restore();
      },
    },
    { path: (c) => rr(c, -0.1, -0.74, 0.2, 0.12, 0.03), fill: real ? '#e6e9ee' : '#ffffff' },
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(-0.16, -0.72);
        c.lineTo(0.2, -0.72);
        c.lineTo(0.36, -0.86);
        c.lineTo(0.36, -0.92);
        c.quadraticCurveTo(0, -1.0, -0.16, -0.9);
        c.closePath();
      },
      fill: real ? (c) => lg(c, 0, -1, 0, -0.72, [[0, '#ffffff'], [1, '#c2c8d2']]) : '#ffffff',
    },
    {
      path: (c) => {
        c.save();
        c.translate(0.18, -0.74);
        c.rotate(squeeze * -0.35);
        rr(c, -0.03, 0, 0.07, 0.2, 0.03);
        c.restore();
      },
      fill: '#ff6b6b',
    },
  ];
  twoPass(ctx, P, shapes);
  eyes(ctx, P, [[-0.05, -0.47, 0.07], [0.1, -0.46, 0.065]], { angry: true, look: 0.6 });
  if (squeeze) {
    ctx.fillStyle = 'rgba(200,235,255,0.8)';
    for (let i = 0; i < 6; i++) {
      circle(ctx, 0.42 + i * 0.06, -0.9 + Math.sin(i * 2 + t * 30) * 0.04, 0.025 + i * 0.006);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ boss
export function drawBoss(ctx, P, e, t) {
  const real = P.real;
  const body = real ? '#4a4e5a' : '#8d7cf0';
  const trim = real ? '#9aa1ad' : '#ffd25a';
  const state = e.state;
  const angry = 3 - e.hp;
  const shake = state === 'suck' || state === 'overheat' ? Math.sin(t * 50) * 0.02 : 0;
  ctx.save();
  ctx.scale(e.facing, 1);
  ctx.translate(shake, state === 'defeated' ? Math.min(e.timer, 2.6) * 0.05 : 0);
  if (state === 'defeated') ctx.rotate(Math.sin(t * 20) * 0.03);
  const shapes = [
    { path: (c) => circle(c, -0.85, -0.28, 0.28), fill: '#24212b' },
    { path: (c) => circle(c, 0.85, -0.28, 0.28), fill: '#24212b' },
    {
      path: (c) => rr(c, -1.45, -2.05, 2.9, 1.85, 0.7),
      fill: real ? (c) => lg(c, 0, -2.05, 0, -0.2, [[0, shade(body, 0.3)], [0.5, body], [1, shade(body, -0.4)]]) : body,
      after: (c) => {
        // trim band
        c.fillStyle = trim;
        rr(c, -1.45, -0.75, 2.9, 0.16, 0.06);
        c.fill();
        // visor
        c.fillStyle = real ? '#101116' : '#2d2448';
        rr(c, -0.2, -1.55, 1.45, 0.55, 0.26);
        c.fill();
        const eyeCol = state === 'overheat' ? '#ffd23f' : state === 'hurt' || state === 'defeated' ? '#7fd7ff' : '#ff3b4e';
        c.fillStyle = eyeCol;
        if (real) {
          c.shadowColor = eyeCol;
          c.shadowBlur = (P.ts || 60) * 0.2;
        }
        if (state === 'hurt' || state === 'defeated') {
          c.strokeStyle = eyeCol;
          c.lineWidth = 0.07;
          c.lineCap = 'round';
          c.beginPath();
          for (const x of [0.25, 0.85]) {
            c.moveTo(x - 0.12, -1.38);
            c.lineTo(x + 0.12, -1.16);
            c.moveTo(x + 0.12, -1.38);
            c.lineTo(x - 0.12, -1.16);
          }
          c.stroke();
        } else {
          for (const x of [0.25, 0.85]) {
            c.beginPath();
            c.moveTo(x - 0.16, -1.36 + (x > 0.5 ? 0.04 : 0) * angry);
            c.lineTo(x + 0.16, -1.36 + (x > 0.5 ? 0 : 0.04) * angry);
            c.lineTo(x + 0.13, -1.16);
            c.lineTo(x - 0.13, -1.16);
            c.closePath();
            c.fill();
          }
        }
        c.shadowBlur = 0;
        // nozzle mouth
        c.fillStyle = real ? '#2b2e36' : shade(body, -0.35);
        rr(c, 1.2, -0.98, 0.42, 0.42, 0.16);
        c.fill();
        c.fillStyle = state === 'suck' ? '#0b0b10' : '#3a3445';
        ell(c, 1.55, -0.77, 0.09, 0.16);
        c.fill();
        // dust bag stripes
        c.strokeStyle = real ? 'rgba(255,255,255,0.12)' : shade(body, 0.2);
        c.lineWidth = 0.06;
        c.beginPath();
        for (let i = 0; i < 4; i++) {
          c.moveTo(-1.2 + i * 0.22, -1.8);
          c.lineTo(-1.2 + i * 0.22, -0.9);
        }
        c.stroke();
        if (e.flash > 0 && Math.floor(t * 20) % 2 === 0) {
          c.fillStyle = 'rgba(255,255,255,0.7)';
          rr(c, -1.45, -2.05, 2.9, 1.85, 0.7);
          c.fill();
        }
      },
    },
  ];
  twoPass(ctx, P, shapes);
  // lid with red button (the weak spot)
  const lid = e.lid || 0;
  ctx.save();
  ctx.translate(-0.55, -2.02);
  const btn = [
    {
      path: (c) => {
        c.beginPath();
        c.ellipse(0.35, 0, 0.32, 0.14 + lid * 0.08, 0, Math.PI, Math.PI * 2);
        c.closePath();
      },
      fill: real ? (c) => rg(c, 0.3, -0.1, 0, 0.35, 0, 0.35, [[0, '#ff8a8a'], [1, '#b0101f']]) : '#ff4a5a',
    },
  ];
  if (lid > 0.05) twoPass(ctx, P, btn);
  ctx.save();
  ctx.translate(0.72, 0);
  ctx.rotate(-lid * 1.6);
  twoPass(ctx, P, [{ path: (c) => rr(c, -0.8, -0.12, 0.8, 0.14, 0.06), fill: trim }]);
  ctx.restore();
  ctx.restore();
  // crown
  ctx.save();
  ctx.translate(0.55, -2.05);
  ctx.rotate(-0.12 + Math.sin(t * 2) * 0.03);
  twoPass(ctx, P, [
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(-0.32, 0);
        c.lineTo(-0.36, -0.36);
        c.lineTo(-0.18, -0.18);
        c.lineTo(0, -0.42);
        c.lineTo(0.18, -0.18);
        c.lineTo(0.36, -0.36);
        c.lineTo(0.32, 0);
        c.closePath();
      },
      fill: real ? (c) => lg(c, 0, -0.42, 0, 0, [[0, '#fff1a8'], [0.5, '#f4c430'], [1, '#a8740c']]) : '#ffd34d',
      after: (c) => {
        c.fillStyle = '#ff5a7a';
        circle(c, 0, -0.1, 0.055);
        c.fill();
        c.fillStyle = '#5ad1ff';
        circle(c, -0.2, -0.08, 0.04);
        c.fill();
        circle(c, 0.2, -0.08, 0.04);
        c.fill();
      },
    },
  ]);
  ctx.restore();
  if (state === 'overheat' || state === 'defeated') {
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.8 + i * 0.25) % 1;
      ctx.fillStyle = `rgba(240,240,250,${(1 - k) * 0.6})`;
      circle(ctx, -0.2 + Math.sin(i * 2.3) * 0.3, -2.2 - k * 1.2, 0.15 + k * 0.3);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ projectiles
export function drawYarnBall(ctx, P, e, t) {
  const real = P.real;
  ctx.save();
  ctx.translate(0, -0.21);
  // trailing thread
  ctx.strokeStyle = real ? '#b8323a' : '#e2483d';
  ctx.lineWidth = 0.025;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-e.facing * 0.3, -0.1 + Math.sin(t * 20) * 0.05, -e.facing * 0.55, 0.05);
  ctx.stroke();
  ctx.rotate(t * 14 * e.facing);
  twoPass(ctx, P, [
    {
      path: (c) => circle(c, 0, 0, 0.2),
      fill: real ? (c) => rg(c, -0.06, -0.07, 0.01, 0, 0, 0.22, [[0, '#ff8a80'], [0.6, '#d93a35'], [1, '#7a1418']]) : '#e2483d',
      after: (c) => {
        c.strokeStyle = real ? 'rgba(90,10,15,0.5)' : '#a92a24';
        c.lineWidth = 0.022;
        c.beginPath();
        c.ellipse(0, 0, 0.18, 0.07, 0.5, 0, Math.PI * 2);
        c.moveTo(0.14, -0.1);
        c.ellipse(0, 0, 0.18, 0.07, -0.7, 0, Math.PI * 2);
        c.moveTo(0.08, 0.15);
        c.ellipse(0, 0, 0.07, 0.18, 0.2, 0, Math.PI * 2);
        c.stroke();
      },
    },
  ]);
  ctx.restore();
}

export function drawDrop(ctx, P, e) {
  ctx.save();
  ctx.translate(0, -0.16);
  ctx.rotate(Math.atan2(e.vy, e.vx) + Math.PI / 2);
  twoPass(ctx, P, [
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(0, 0.2);
        c.quadraticCurveTo(0.14, -0.02, 0, -0.14);
        c.quadraticCurveTo(-0.14, -0.02, 0, 0.2);
        c.closePath();
      },
      fill: P.real ? (c) => rg(c, -0.03, -0.05, 0, 0, 0, 0.18, [[0, '#e6f7ff'], [1, '#3d9be0']]) : '#6cc3ff',
    },
  ]);
  ctx.restore();
}

export function drawDust(ctx, P, e, t) {
  ctx.save();
  ctx.translate(0, -0.3);
  ctx.save();
  ctx.rotate(t * 6 * Math.sign(e.vx || 1));
  twoPass(ctx, P, [
    {
      path: (c) => {
        c.beginPath();
        const n = 14;
        for (let i = 0; i <= n * 2; i++) {
          const a = (i / (n * 2)) * Math.PI * 2;
          const r = i % 2 ? 0.24 : 0.3;
          if (i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          else c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath();
      },
      fill: P.real ? (c) => rg(c, -0.05, -0.08, 0, 0, 0, 0.3, [[0, '#c7c2cc'], [1, '#6f6876']]) : '#b0a9b8',
    },
  ]);
  ctx.restore();
  eyes(ctx, P, [[-0.07, -0.03, 0.06], [0.08, -0.03, 0.06]], { angry: true, look: Math.sign(e.vx || 1) });
  ctx.restore();
}
