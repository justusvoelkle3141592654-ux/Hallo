// Mika the cat, drawn procedurally. Units are tiles, origin is between the feet,
// the cat faces right (+x) and y points down (so the body is at negative y).
import { CAT_COLORS } from '../config.js';
import { ell, circle, lg, rg, twoPass, rgba, mix, shade, hsl } from './common.js';

const KITTEN = { L: 0.5, T: 0.27, leg: 0.15, legW: 0.1, hr: 0.255, hx: 0.16, hy: -0.56, tail: 0.38, tailW: 0.085, ear: 0.16 };
const ADULT = { L: 0.7, T: 0.34, leg: 0.33, legW: 0.112, hr: 0.27, hx: 0.24, hy: -1.07, tail: 0.55, tailW: 0.1, ear: 0.18 };

export function catPalette(starHue) {
  if (starHue === undefined || starHue === null) return CAT_COLORS;
  const h = starHue % 360;
  return {
    ...CAT_COLORS,
    fur: hsl(h, 75, 62),
    furDark: hsl(h, 70, 48),
    furLight: hsl(h, 85, 78),
    stripe: hsl((h + 40) % 360, 70, 45),
    white: hsl((h + 180) % 360, 90, 92),
  };
}

/**
 * o: { form, pose, phase, t, blink, glide, throwAnim, face, pal, real-time flags }
 * pose: idle | walk | run | jump | fall | crouch | wall | pound | spin | dead | pole | sit | glide | float
 */
const REAL_CACHE = new Map();
function realRig(R) {
  let r = REAL_CACHE.get(R);
  if (!r) {
    r = { ...R, hr: R.hr * 0.84, ear: R.ear * 1.12, tail: R.tail * 1.12, tailW: R.tailW * 0.82, legW: R.legW * 0.86, L: R.L * 1.06, base: R };
    REAL_CACHE.set(R, r);
  }
  return r;
}

export function drawCat(ctx, P, o) {
  const R0 = o.form === 'small' ? KITTEN : ADULT;
  const R = P.real ? realRig(R0) : R0;
  const pal = o.pal || CAT_COLORS;
  const t = o.t;
  const pose = o.pose;
  const real = P.real;
  const { L, T, hr } = R;
  let torsoY = -(R.leg + T / 2);
  let hx = R.hx;
  let hy = R.hy;
  let headTilt = 0;
  let rot = 0; // whole body rotation around the torso centre
  let legScale = 1;
  let backLegScale = 1;
  let bob = 0;
  // leg angles: front near, front far, back near, back far (positive = forward)
  let A = [0, 0, 0, 0];
  let lift = [0, 0, 0, 0];
  const sway = Math.sin(t * 2.3) * 0.08;
  let tail = { dx: -0.12 + sway * 1.5, dy: -R.tail * 0.95, c1x: -0.2, c1y: -0.04, c2x: -0.3 + sway, c2y: -R.tail * 0.45 };
  let face = o.face || 'normal';
  let earBack = 0;
  let sit = false;

  if (pose === 'walk' || pose === 'run') {
    const ph = o.phase;
    const amp = pose === 'run' ? 0.85 : 0.6;
    A = [Math.sin(ph) * amp, Math.sin(ph + Math.PI) * amp, Math.sin(ph + Math.PI) * amp, Math.sin(ph) * amp];
    lift = [Math.max(0, Math.cos(ph)), Math.max(0, -Math.cos(ph)), Math.max(0, -Math.cos(ph)), Math.max(0, Math.cos(ph))].map((v) => v * 0.07);
    bob = -Math.abs(Math.sin(ph)) * 0.025;
    if (pose === 'run') {
      rot = Math.sin(ph) * 0.05;
      tail = { dx: -R.tail * 0.95, dy: -0.18 + Math.sin(ph * 2) * 0.05, c1x: -0.25, c1y: -0.08, c2x: -R.tail * 0.6, c2y: -0.2 };
      headTilt = 0.08;
    } else tail = { dx: -0.32 + sway, dy: -R.tail * 0.78, c1x: -0.22, c1y: -0.06, c2x: -0.36, c2y: -R.tail * 0.4 };
  } else if (pose === 'jump') {
    A = [0.95, 0.75, -0.95, -0.75];
    rot = -0.2;
    tail = { dx: -R.tail * 0.75, dy: -R.tail * 0.62, c1x: -0.22, c1y: -0.02, c2x: -R.tail * 0.6, c2y: -0.25 };
    headTilt = -0.1;
  } else if (pose === 'fall' || pose === 'float') {
    A = [0.4, 0.28, 0.32, 0.2];
    rot = 0.1;
    tail = { dx: -R.tail * 0.8, dy: -R.tail * 0.5, c1x: -0.2, c1y: -0.12, c2x: -R.tail * 0.6, c2y: -0.32 };
    if (pose === 'float') tail = { dx: -0.05, dy: -R.tail * 1.05, c1x: -0.12, c1y: -0.1, c2x: -0.12, c2y: -R.tail * 0.6 };
    headTilt = 0.06;
  } else if (pose === 'glide') {
    A = [1.05, 0.9, -1.05, -0.9];
    rot = 0.04;
    tail = { dx: -R.tail * 0.95, dy: -0.08, c1x: -0.22, c1y: -0.04, c2x: -R.tail * 0.6, c2y: -0.08 };
    face = o.face || 'happy';
  } else if (pose === 'crouch') {
    legScale = 0.32;
    backLegScale = 0.32;
    torsoY = -(R.leg * 0.32 + T / 2) + 0.02;
    hy = torsoY - T * 0.1 - hr * 0.35;
    hx = R.hx + L * 0.12;
    earBack = 1;
    A = [0.25, 0.15, -0.25, -0.15];
    tail = { dx: -R.tail, dy: 0.05, c1x: -0.25, c1y: 0, c2x: -R.tail * 0.7, c2y: 0.05 };
  } else if (pose === 'wall') {
    rot = -1.15;
    A = [0.9, 0.7, 0.4, 0.3];
    tail = { dx: -R.tail * 0.6, dy: R.tail * 0.6, c1x: -0.25, c1y: 0.05, c2x: -R.tail * 0.6, c2y: 0.25 };
    face = o.face || 'focus';
  } else if (pose === 'pound') {
    legScale = 0.55;
    backLegScale = 0.55;
    A = [0.1, 0.05, -0.1, -0.05];
    tail = { dx: -0.1, dy: -R.tail * 0.9, c1x: -0.15, c1y: -0.1, c2x: -0.2, c2y: -R.tail * 0.6 };
    face = 'squint';
    earBack = 1;
  } else if (pose === 'spin') {
    legScale = 0.5;
    backLegScale = 0.5;
    A = [-0.6, -0.5, 0.6, 0.5];
    face = 'squint';
  } else if (pose === 'dead') {
    A = [0.9, -0.6, -0.9, 0.6];
    face = 'dead';
    earBack = 1;
  } else if (pose === 'pole') {
    rot = -1.45;
    A = [1.25, 1.1, 1.0, 0.9];
    tail = { dx: -R.tail * 0.5, dy: R.tail * 0.7, c1x: -0.2, c1y: 0.1, c2x: -R.tail * 0.5, c2y: 0.35 };
    face = 'happy';
  } else if (pose === 'sit') {
    // legs, head and tail are solved in world space further down
    sit = true;
    rot = -0.62;
    face = o.blink ? 'blink' : o.face || 'normal';
  } else {
    // idle: gentle breathing
    bob = Math.sin(t * 2.2) * 0.008;
  }
  if (o.throwAnim > 0) {
    A[0] = 1.2;
    headTilt -= 0.05;
  }
  if (o.blink && (face === 'normal' || face === 'focus')) face = 'blink';
  const fur = pal.fur;
  const furDark = pal.furDark;
  const white = pal.white;

  const x0 = -L / 2;
  const x1 = L / 2;
  // pivot for whole body rotation (sitting: the haunch rests on the ground)
  let pivX = 0;
  let pivY = torsoY;
  let drop = 0;
  if (sit) {
    pivX = x0 + 0.16;
    pivY = torsoY + 0.03 + T * 0.48;
    drop = -pivY;
  }
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const toWorld = (x, y) => ({ x: pivX + (x - pivX) * cr - (y - pivY) * sr, y: pivY + drop + (x - pivX) * sr + (y - pivY) * cr });
  const toLocal = (wx, wy) => {
    const vx = wx - pivX;
    const vy = wy - pivY - drop;
    return { x: pivX + vx * cr + vy * sr, y: pivY - vx * sr + vy * cr };
  };

  ctx.save();
  ctx.translate(0, bob + drop);
  if (rot) {
    ctx.translate(pivX, pivY);
    ctx.rotate(rot);
    ctx.translate(-pivX, -pivY);
  }
  if (pose === 'spin') {
    ctx.translate(0, torsoY);
    ctx.rotate((o.spin || 0) * Math.PI * 2);
    ctx.translate(0, -torsoY);
  }

  const frontHip = { x: x1 - 0.13, y: torsoY + T * 0.12 };
  const backHip = { x: x0 + 0.14, y: torsoY + T * 0.08 };
  const tb = { x: x0 + 0.05, y: torsoY - T * 0.18 };
  let legLen = -(torsoY + T * 0.12) * legScale;
  let backLen = -(torsoY + T * 0.08) * backLegScale;
  if (sit) {
    // front legs straight down to the ground, hind paws folded forward
    const fh = toWorld(frontHip.x, frontHip.y);
    legLen = Math.max(0.05, -fh.y);
    A[0] = rot;
    A[1] = rot;
    const bh = toWorld(backHip.x, backHip.y);
    backLen = -(torsoY + T * 0.08) * 0.62;
    const a = Math.acos(Math.min(1, Math.max(0, -bh.y / backLen)));
    A[2] = a + rot;
    A[3] = a + rot - 0.08;
    // head upright above the chest
    const hl = toLocal(fh.x + hr * 0.3, fh.y + (R.hy - frontHip.y) * 0.9);
    hx = hl.x;
    hy = hl.y;
    headTilt = -rot * 0.88 + Math.sin(t * 0.9) * 0.04;
    // tail curled on the ground around the paws
    const tw = toWorld(tb.x, tb.y);
    const tl = (wx, wy) => {
      const q = toLocal(wx, wy);
      return { x: q.x - tb.x, y: q.y - tb.y };
    };
    const c1 = tl(tw.x - 0.2, -0.02);
    const c2 = tl(tw.x + 0.02, 0.03);
    const end = tl(tw.x + R.tail * (0.9 + Math.sin(t * 1.7) * 0.06), -0.06 - Math.max(0, Math.sin(t * 1.7)) * 0.04);
    tail = { dx: end.x, dy: end.y, c1x: c1.x, c1y: c1.y, c2x: c2.x, c2y: c2.y };
  }
  const legLenN = pose === 'crouch' ? -(torsoY + T * 0.12) : legLen;
  const backLenN = pose === 'crouch' ? -(torsoY + T * 0.08) : backLen;

  const shapes = [];
  const legShape = (hip, ang, len, up, far) => {
    const fx = hip.x + Math.sin(ang) * len + (far ? 0.05 : 0);
    const fy = hip.y + Math.cos(ang) * len - up;
    const color = far ? furDark : fur;
    shapes.push({
      path: (c) => {
        c.beginPath();
        c.moveTo(hip.x + (far ? 0.05 : 0), hip.y);
        c.lineTo(fx, fy - R.legW * 0.3);
      },
      stroke: R.legW,
      fill: real ? (c) => lg(c, 0, hip.y, 0, fy, [[0, color], [1, shade(color, -0.12)]]) : color,
    });
    shapes.push({
      path: (c) => ell(c, fx + 0.025, fy - R.legW * 0.28, R.legW * 0.68, R.legW * 0.45),
      fill: far ? shade(white, -0.15) : white,
    });
  };
  // far legs
  legShape(frontHip, A[1], legLenN, lift[1], true);
  legShape(backHip, A[3], backLenN, lift[3], true);
  // tail
  const tailPath = (c) => {
    c.beginPath();
    c.moveTo(tb.x, tb.y);
    c.bezierCurveTo(tb.x + tail.c1x, tb.y + tail.c1y, tb.x + tail.c2x, tb.y + tail.c2y, tb.x + tail.dx, tb.y + tail.dy);
  };
  shapes.push({
    path: tailPath,
    stroke: R.tailW,
    fill: fur,
    after: (c) => {
      // darker tip and rings
      c.save();
      tailPath(c);
      c.lineWidth = R.tailW * 0.98;
      c.strokeStyle = pal.stripe;
      c.setLineDash([0.001, R.tail * 0.62, R.tail * 0.12, R.tail * 0.08, R.tail * 0.1, 10]);
      c.stroke();
      c.restore();
    },
  });
  if (pose === 'float') {
    shapes.push({
      noOutline: true,
      path: (c) => ell(c, tb.x + tail.dx, tb.y + tail.dy - 0.04, R.tail * 0.75, 0.07),
      fill: rgba(pal.furLight, 0.35 + Math.sin(t * 40) * 0.1),
    });
  }
  // haunch + torso + chest
  const torsoPath = (c) => {
    c.beginPath();
    c.ellipse(0, torsoY, L / 2 + 0.02, T / 2, 0, 0, Math.PI * 2);
    c.moveTo(x1 - 0.1 + T * 0.52, torsoY - 0.02);
    c.arc(x1 - 0.1, torsoY - 0.02, T * 0.52, 0, Math.PI * 2);
    c.moveTo(x0 + 0.16 + 0.17, torsoY + 0.03);
    c.ellipse(x0 + 0.16, torsoY + 0.03, 0.17, T * 0.48, 0, 0, Math.PI * 2);
  };
  shapes.push({
    path: torsoPath,
    fill: real ? (c) => lg(c, 0, torsoY - T / 2, 0, torsoY + T / 2, [[0, pal.furLight], [0.45, fur], [1, furDark]]) : fur,
    after: (c) => {
      c.save();
      torsoPath(c);
      c.clip();
      // tabby stripes
      c.strokeStyle = real ? rgba('#3f424c', 0.45) : pal.stripe;
      c.lineWidth = real ? 0.03 : 0.04;
      c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const sx = x0 + 0.16 + i * (L * 0.22);
        c.beginPath();
        c.moveTo(sx - 0.02, torsoY - T * 0.55);
        c.quadraticCurveTo(sx + 0.03, torsoY - T * 0.15, sx - 0.01, torsoY + T * 0.05);
        c.stroke();
      }
      // white chest and belly
      c.fillStyle = white;
      ell(c, x1 - 0.05, torsoY + T * 0.12, 0.11, T * 0.42);
      c.fill();
      c.fillStyle = rgba(white, 0.9);
      ell(c, 0, torsoY + T * 0.45, L * 0.32, T * 0.16);
      c.fill();
      if (real) {
        // fine fur strokes
        c.strokeStyle = rgba('#ffffff', 0.18);
        c.lineWidth = 0.008;
        for (let i = 0; i < 14; i++) {
          const fx = x0 + 0.08 + (i / 13) * (L - 0.1);
          c.beginPath();
          c.moveTo(fx, torsoY - T * 0.42);
          c.lineTo(fx - 0.03, torsoY - T * 0.3);
          c.stroke();
        }
      }
      c.restore();
    },
  });
  // neck (adult cats hold the head higher)
  if (o.form !== 'small' && pose !== 'crouch') {
    const neckPath = (c) => {
      c.beginPath();
      c.moveTo(x1 - 0.3, torsoY - T * 0.25);
      c.quadraticCurveTo(hx - hr * 0.6, hy + hr * 0.3, hx - hr * 0.55, hy + hr * 0.2);
      c.lineTo(hx + hr * 0.6, hy + hr * 0.45);
      c.quadraticCurveTo(x1 + 0.06, torsoY - T * 0.35, x1 + 0.02, torsoY);
      c.closePath();
    };
    shapes.push({
      path: neckPath,
      fill: real ? (c) => lg(c, x1 - 0.3, 0, x1, 0, [[0, furDark], [0.5, fur], [1, pal.furLight]]) : fur,
      after: (c) => {
        c.fillStyle = white;
        if (sit) {
          // white throat between chin and chest, aligned with the neck
          const ax = x1 - 0.04;
          const ay = torsoY - T * 0.1;
          const bx = hx + hr * 0.3;
          const by = hy + hr * 0.55;
          const len = Math.hypot(bx - ax, by - ay);
          ell(c, (ax + bx) / 2, (ay + by) / 2, hr * 0.34, len * 0.5, Math.atan2(by - ay, bx - ax) - Math.PI / 2);
        } else ell(c, hx + hr * 0.35, (hy + torsoY) / 2 + 0.04, hr * 0.42, Math.abs(hy - torsoY) * 0.42, -0.25);
        c.fill();
      },
    });
  }
  // near legs
  legShape(backHip, A[2], backLenN, lift[2], false);
  legShape(frontHip, A[0], legLenN, lift[0], false);

  // head
  shapes.push(...headShapes(R, pal, hx, hy, headTilt, earBack, face, o, real, t));
  twoPass(ctx, P, shapes);

  // accessories on top
  if (o.form === 'yarn') drawBeanie(ctx, P, R, hx, hy, headTilt, t, real, torsoY, x1);
  if (o.form === 'dandelion') drawFluff(ctx, P, R, hx, hy, headTilt, t, real, o.glide);
  ctx.restore();
}

function headShapes(R, pal, hx, hy, tilt, earBack, face, o, real, t) {
  const hr = R.hr;
  const shapes = [];
  const fur = pal.fur;
  const tr = (c) => {
    c.translate(hx, hy);
    c.rotate(tilt);
    c.translate(-hx, -hy);
  };
  const earTwitch = Math.max(0, Math.sin(t * 0.7) * 6 - 5) * 0.25;
  const earA = earBack ? 0.45 : 0;
  const ear = (near) => (c) => {
    c.save();
    tr(c);
    const bx = near ? hx + hr * 0.38 : hx - hr * 0.42;
    const by = hy - hr * 0.62;
    c.translate(bx, by);
    c.rotate((near ? 0.28 : -0.22) + earA * (near ? 1 : 0.6) + (near ? earTwitch : 0));
    const w = hr * (near ? 0.5 : 0.46);
    const h = R.ear * (near ? 1.05 : 0.95);
    c.beginPath();
    c.moveTo(-w, hr * 0.15);
    c.quadraticCurveTo(-w * 0.55, -h * 0.6, -w * 0.05, -h);
    c.quadraticCurveTo(w * 0.35, -h * 0.75, w, hr * 0.12);
    c.closePath();
    c.restore();
  };
  const earInner = (c) => {
    c.save();
    tr(c);
    c.translate(hx + hr * 0.38, hy - hr * 0.62);
    c.rotate(0.28 + earA + earTwitch);
    const w = hr * 0.3;
    const h = R.ear * 0.7;
    c.beginPath();
    c.moveTo(-w, hr * 0.08);
    c.quadraticCurveTo(-w * 0.5, -h * 0.6, -w * 0.05, -h);
    c.quadraticCurveTo(w * 0.35, -h * 0.7, w, hr * 0.08);
    c.closePath();
    c.restore();
  };
  shapes.push({ path: ear(false), fill: pal.furDark });
  const headPath = (c) => {
    c.save();
    tr(c);
    c.beginPath();
    c.ellipse(hx, hy, hr * 1.04, hr * 0.94, 0, 0, Math.PI * 2);
    c.moveTo(hx + hr * 1.12, hy + hr * 0.25);
    c.ellipse(hx + hr * 0.05, hy + hr * 0.25, hr * 1.07, hr * 0.66, 0, 0, Math.PI * 2);
    c.restore();
  };
  shapes.push({
    path: headPath,
    fill: real ? (c) => rg(c, hx - hr * 0.2, hy - hr * 0.5, hr * 0.1, hx, hy, hr * 1.3, [[0, pal.furLight], [0.6, fur], [1, pal.furDark]]) : fur,
    after: (c) => {
      c.save();
      tr(c);
      drawFace(c, R, pal, hx, hy, face, real, o);
      c.restore();
    },
  });
  shapes.push({
    path: ear(true),
    fill: fur,
    after: (c) => {
      earInner(c);
      c.fillStyle = real ? rgba(pal.pink, 0.75) : pal.pink;
      c.fill();
    },
  });
  return shapes;
}

function drawFace(c, R, pal, hx, hy, face, real, o) {
  const hr = R.hr;
  const fx = hx + hr * 0.3;
  const fy = hy + hr * 0.08;
  const kitten = R === KITTEN || R.base === KITTEN;
  // forehead stripes
  c.strokeStyle = real ? rgba('#3f424c', 0.5) : pal.stripe;
  c.lineWidth = hr * 0.09;
  c.lineCap = 'round';
  c.beginPath();
  for (const dx of [-0.32, -0.08, 0.16]) {
    c.moveTo(hx + dx * hr, hy - hr * 0.9);
    c.lineTo(hx + dx * hr + hr * 0.04, hy - hr * 0.62);
  }
  c.stroke();
  // muzzle
  c.fillStyle = pal.white;
  c.beginPath();
  c.ellipse(fx + hr * 0.14, fy + hr * 0.36, hr * 0.44, hr * 0.3, 0, 0, Math.PI * 2);
  c.fill();
  // eyes
  const eyeR = hr * (kitten ? 0.24 : 0.2) * (real ? 0.8 : 1);
  const eyes = [
    { x: fx + hr * 0.36, y: fy - hr * 0.16, s: 1 },
    { x: fx - hr * 0.32, y: fy - hr * 0.2, s: 0.82 },
  ];
  const look = o.look || 0;
  for (const e of eyes) {
    const ex = e.x;
    const ey = e.y;
    const rx = eyeR * 0.82 * e.s;
    const ry = eyeR * 1.05;
    if (face === 'blink' || face === 'happy') {
      c.strokeStyle = real ? '#2b2620' : pal.ink;
      c.lineWidth = hr * 0.09;
      c.beginPath();
      if (face === 'happy') c.arc(ex, ey + ry * 0.35, rx * 0.9, Math.PI * 1.15, Math.PI * 1.85);
      else c.arc(ex, ey - ry * 0.25, rx * 0.9, Math.PI * 0.2, Math.PI * 0.8);
      c.stroke();
      continue;
    }
    if (face === 'squint') {
      c.strokeStyle = real ? '#2b2620' : pal.ink;
      c.lineWidth = hr * 0.09;
      c.beginPath();
      const d = e.s === 1 ? 1 : -1;
      c.moveTo(ex - rx * d, ey - ry * 0.5);
      c.lineTo(ex + rx * 0.6 * d, ey);
      c.lineTo(ex - rx * d, ey + ry * 0.5);
      c.stroke();
      continue;
    }
    if (face === 'dead') {
      c.strokeStyle = real ? '#2b2620' : pal.ink;
      c.lineWidth = hr * 0.08;
      c.beginPath();
      c.moveTo(ex - rx * 0.8, ey - rx * 0.8);
      c.lineTo(ex + rx * 0.8, ey + rx * 0.8);
      c.moveTo(ex + rx * 0.8, ey - rx * 0.8);
      c.lineTo(ex - rx * 0.8, ey + rx * 0.8);
      c.stroke();
      continue;
    }
    if (real) {
      // almond eye with slit pupil
      c.save();
      c.beginPath();
      c.moveTo(ex - rx * 1.1, ey);
      c.quadraticCurveTo(ex, ey - ry * 1.15, ex + rx * 1.1, ey - ry * 0.1);
      c.quadraticCurveTo(ex, ey + ry * 1.0, ex - rx * 1.1, ey);
      c.closePath();
      c.fillStyle = rg(c, ex, ey, 0, ex, ey, rx * 1.1, [[0, '#ffd36a'], [0.6, pal.eye], [1, '#9a5a12']]);
      c.fill();
      c.lineWidth = hr * 0.05;
      c.strokeStyle = '#2b2620';
      c.stroke();
      c.clip();
      c.fillStyle = '#16120f';
      c.beginPath();
      c.ellipse(ex + look * rx * 0.2, ey - ry * 0.05, rx * (face === 'focus' ? 0.18 : 0.26), ry * 0.78, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.85)';
      circle(c, ex - rx * 0.3, ey - ry * 0.35, rx * 0.18);
      c.fill();
      c.restore();
    } else {
      c.fillStyle = pal.ink;
      c.beginPath();
      c.ellipse(ex, ey, rx * 1.18, ry * 1.12, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = pal.eye;
      c.beginPath();
      c.ellipse(ex, ey, rx, ry * 0.95, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = pal.pupil;
      c.beginPath();
      c.ellipse(ex + rx * 0.12 + look * rx * 0.2, ey + ry * 0.05, rx * (face === 'focus' ? 0.32 : 0.5), ry * 0.78, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      circle(c, ex - rx * 0.2, ey - ry * 0.38, rx * 0.36);
      c.fill();
      circle(c, ex + rx * 0.35, ey + ry * 0.38, rx * 0.16);
      c.fill();
    }
  }
  if (!real && face !== 'dead') {
    c.fillStyle = rgba(pal.pink, 0.55);
    c.beginPath();
    c.ellipse(fx + hr * 0.52, fy + hr * 0.22, hr * 0.13, hr * 0.08, 0, 0, Math.PI * 2);
    c.fill();
  }
  // nose and mouth
  const nx = fx + hr * 0.22;
  const ny = fy + hr * 0.2;
  c.fillStyle = pal.nose;
  c.beginPath();
  c.moveTo(nx - hr * 0.1, ny - hr * 0.04);
  c.lineTo(nx + hr * 0.1, ny - hr * 0.04);
  c.lineTo(nx, ny + hr * 0.07);
  c.closePath();
  c.fill();
  c.strokeStyle = real ? 'rgba(40,30,30,0.8)' : pal.ink;
  c.lineWidth = hr * 0.06;
  c.beginPath();
  c.moveTo(nx, ny + hr * 0.07);
  c.lineTo(nx, ny + hr * 0.15);
  if (face === 'dead' || o.mouthOpen) {
    c.moveTo(nx - hr * 0.1, ny + hr * 0.22);
    c.ellipse(nx, ny + hr * 0.24, hr * 0.08, hr * 0.07, 0, Math.PI, Math.PI * 3);
  } else {
    c.quadraticCurveTo(nx - hr * 0.06, ny + hr * 0.24, nx - hr * 0.14, ny + hr * 0.17);
    c.moveTo(nx, ny + hr * 0.15);
    c.quadraticCurveTo(nx + hr * 0.07, ny + hr * 0.24, nx + hr * 0.15, ny + hr * 0.17);
  }
  c.stroke();
  // whiskers
  c.strokeStyle = real ? 'rgba(255,255,255,0.85)' : pal.ink;
  c.lineWidth = real ? hr * 0.025 : hr * 0.035;
  c.beginPath();
  for (let i = -1; i <= 1; i++) {
    c.moveTo(fx + hr * 0.5, fy + hr * (0.3 + i * 0.06));
    c.lineTo(fx + hr * 1.05, fy + hr * (0.24 + i * 0.13));
    c.moveTo(fx - hr * 0.15, fy + hr * (0.32 + i * 0.06));
    c.lineTo(fx - hr * 0.55, fy + hr * (0.28 + i * 0.12));
  }
  c.stroke();
}

function drawBeanie(ctx, P, R, hx, hy, tilt, t, real, torsoY, x1) {
  const hr = R.hr;
  const red = '#e2483d';
  ctx.save();
  // scarf
  const kit = R === KITTEN || R.base === KITTEN;
  const sx = kit ? x1 - 0.06 : hx - hr * 0.1;
  const sy = kit ? torsoY - R.T * 0.42 : hy + hr * 0.95;
  const flap = Math.sin(t * 9) * 0.05;
  const shapes = [
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(sx - hr * 0.35, sy);
        c.quadraticCurveTo(sx - hr * 1.2, sy + 0.05 + flap, sx - hr * 1.45, sy + 0.16 + flap);
        c.lineTo(sx - hr * 1.2, sy + 0.2 + flap);
        c.quadraticCurveTo(sx - hr * 0.9, sy + 0.12, sx - hr * 0.2, sy + 0.08);
        c.closePath();
      },
      fill: shade(red, -0.12),
    },
    {
      path: (c) => {
        c.beginPath();
        c.ellipse(sx, sy, hr * 0.68, hr * 0.2, -0.2, 0, Math.PI * 2);
      },
      fill: real ? (c) => lg(c, 0, sy - hr * 0.2, 0, sy + hr * 0.2, [[0, shade(red, 0.2)], [1, shade(red, -0.3)]]) : red,
    },
  ];
  twoPass(ctx, P, shapes);
  // hat
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  const hat = [
    {
      path: (c) => {
        c.beginPath();
        c.moveTo(-hr * 0.98, -hr * 0.3);
        c.bezierCurveTo(-hr * 0.95, -hr * 1.25, hr * 0.85, -hr * 1.3, hr * 0.95, -hr * 0.32);
        c.closePath();
      },
      fill: real ? (c) => lg(c, 0, -hr * 1.2, 0, -hr * 0.3, [[0, shade(red, 0.15)], [1, shade(red, -0.25)]]) : red,
      after: (c) => {
        c.strokeStyle = rgba('#000000', 0.18);
        c.lineWidth = hr * 0.06;
        c.beginPath();
        for (let i = -3; i <= 3; i++) {
          c.moveTo(i * hr * 0.25, -hr * 0.36);
          c.quadraticCurveTo(i * hr * 0.2, -hr * 0.8, i * hr * 0.1, -hr * 1.05);
        }
        c.stroke();
      },
    },
    {
      path: (c) => {
        c.beginPath();
        c.ellipse(0, -hr * 0.32, hr * 1.02, hr * 0.17, 0, 0, Math.PI * 2);
      },
      fill: '#f4ede4',
    },
    {
      path: (c) => circle(c, -hr * 0.25 + Math.sin(t * 5) * 0.02, -hr * 1.22, hr * 0.24),
      fill: real ? (c) => rg(c, -hr * 0.3, -hr * 1.3, 0, -hr * 0.25, -hr * 1.22, hr * 0.26, [[0, '#ffffff'], [1, '#d9cfc4']]) : '#f4ede4',
    },
  ];
  twoPass(ctx, P, hat);
  ctx.restore();
}

function drawFluff(ctx, P, R, hx, hy, tilt, t, real, glide) {
  const hr = R.hr;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  // collar ruff
  ctx.save();
  ctx.translate(-hr * 0.1, hr * 0.95);
  ctx.fillStyle = real ? 'rgba(255,255,255,0.92)' : '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 0.15 + (i / 8) * Math.PI * 0.7;
    ctx.moveTo(Math.cos(a) * hr * 0.5 + hr * 0.18, Math.sin(a) * hr * 0.18);
    ctx.arc(Math.cos(a) * hr * 0.5, Math.sin(a) * hr * 0.18, hr * 0.18, 0, Math.PI * 2);
  }
  if (P.outline) {
    ctx.lineWidth = P.lw * 1.4;
    ctx.strokeStyle = P.ink;
    ctx.stroke();
  }
  ctx.fill();
  ctx.restore();
  // head puff
  const cx = -hr * 0.15;
  const cy = -hr * 1.05;
  const r = hr * 0.55;
  ctx.strokeStyle = real ? 'rgba(255,255,255,0.8)' : '#ffffff';
  ctx.lineWidth = real ? 0.008 : 0.014;
  ctx.beginPath();
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + Math.sin(t * 2) * 0.05;
    ctx.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.fillStyle = real ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.55)';
  circle(ctx, cx, cy, r * 0.95);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    circle(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.016);
    ctx.fill();
  }
  ctx.fillStyle = '#c9b38a';
  circle(ctx, cx, cy, r * 0.18);
  ctx.fill();
  if (glide) {
    // the puff opens into a parachute
    const py = cy - hr * 1.4;
    const pr = hr * 1.7;
    ctx.strokeStyle = real ? 'rgba(255,255,255,0.75)' : '#ffffff';
    ctx.lineWidth = 0.012;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.2);
    ctx.lineTo(cx, py);
    for (let i = 0; i < 26; i++) {
      const a = Math.PI + (i / 25) * Math.PI;
      ctx.moveTo(cx, py);
      ctx.lineTo(cx + Math.cos(a) * pr, py + Math.sin(a) * pr * 0.55);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(cx, py, pr, pr * 0.55, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Size of the drawn cat relative to its form (used for giant scaling). */
export const CAT_RIG = { KITTEN, ADULT };
