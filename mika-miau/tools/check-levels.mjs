// Checks with the real game physics that every level can be finished:
// a breadth first search over the places where Mika can stand, trying walks and
// many kinds of jumps from each place. Enemies and items are left out, moving
// platforms are treated as planks along their whole path (an optimistic shortcut).
// The big coins are checked three times: as small Mika, with the level's power-up
// and during the level's wonder (started from every place reached before).
// Usage: node tools/check-levels.mjs [levelId]
import { LEVELS } from '../src/levels.js';
import { World, emptyInput } from '../src/world.js';
import { STEP, T } from '../src/config.js';
import { Player } from '../src/player.js';
import { Goal } from '../src/entities.js';
import { overlaps } from '../src/util.js';

const KEEP = new Set(['spring', 'tunnel', 'goal', 'checkpoint']);
const MODE_NAMES = { plain: 'als kleine Mika', power: 'mit Power-up', wonder: 'im Wunder' };
const only = process.argv[2];

function makeSession(def) {
  return {
    levelId: def.id, lives: 5, coins: 0, coinsStart: 0, lifeCoins: 0, score: 0,
    bigCoins: [false, false, false], savedBig: [false, false, false],
    stoneWonder: false, stoneGoal: false, power: 'small', powerStart: 'small',
    badge: null, bubbleUsed: false, checkpoint: null, cpSnap: null, settings: { shake: false },
  };
}

function prepare(def, arena) {
  const w = new World(def, makeSession(def));
  const put = (x, y) => {
    if (x >= 0 && x < w.w && y >= 0 && y < w.h && w.tiles[y * w.w + x] === T.EMPTY) w.tiles[y * w.w + x] = T.SEMI;
  };
  for (const e of w.entities) {
    if (e.kind !== 'platform') continue;
    const x0 = Math.floor(e.ox);
    const y0 = Math.floor(e.oy);
    if (e.type === 'h') for (let x = x0 - e.range; x < x0 + e.range + 3; x++) put(x, y0);
    else if (e.type === 'v') for (let y = y0 - e.range; y <= y0 + e.range; y++) for (let x = x0; x < x0 + 3; x++) put(x, y);
    else for (let x = x0; x < x0 + 3; x++) put(x, y0);
  }
  w.bigList = w.entities.filter((e) => e.kind === 'bigcoin').map((e) => ({ i: e.index, x: e.x, y: e.y, w: e.w, h: e.h }));
  w.entities = w.entities.filter((e) => KEEP.has(e.kind));
  w.platforms = [];
  w.boss = null;
  const b = def.boss;
  if (b) {
    w.bossFight = true;
    if (arena) {
      for (let y = b.wallTop; y <= b.wallBottom; y++) w.tiles[y * w.w + b.x1 + 1] = T.EMPTY;
      w.zones.push({ x0: b.x0 - 1, y0: b.y0, x1: w.w, y1: b.y1 });
      w.add(new Goal(w, b.goalX, b.goalY));
    }
  }
  return w;
}

function macros() {
  const list = [];
  for (const dir of [-1, 1]) {
    for (const n of [6, 16, 45]) list.push({ frames: n, input: () => ({ dir }) });
    for (const run of [false, true]) {
      for (const R of [0, 14]) {
        for (const J of [6, 40, 999]) {
          for (const A of ['all', 'rel', 'rev']) {
            list.push({
              frames: R + 70,
              input: (f) => {
                const air = f - R;
                let d = dir;
                if (A === 'rel' && air > 12) d = 0;
                if (A === 'rev' && air > 14) d = -dir;
                return { dir: d, run, jump: f >= R && f < R + J, press: f === R };
              },
            });
          }
        }
      }
    }
  }
  list.push({ frames: 50, input: (f) => ({ dir: 0, jump: f < 40, press: f === 0 }) });
  list.push({ frames: 12, input: (f) => ({ dir: 0, down: true, pressDown: f === 0 }) });
  return list;
}
const MACROS = macros();

// cell: the tile Mika stands on; up = she stands under it (flipped gravity)
function simulate(def, cell, macro, arena, mode) {
  const w = prepare(def, arena);
  const flip = mode === 'wonder' && def.wonder === 'flip';
  if (mode === 'wonder' && def.wonder === 'moon') w.gravityScale = 0.38;
  if (flip) w.gravityDir = -1;
  const p = new Player(w, cell.x, cell.y - 1);
  if (cell.up) p.y = cell.y + 1;
  w.players = [p];
  w.lead = 0;
  p.onGround = !flip || !!cell.up;
  if (mode === 'power' && def.power) p.setForm(def.power);
  if (mode === 'wonder' && def.wonder === 'giant') p.setGiant(true);
  w.zone = w.zoneAt(p.cx, p.cy);
  w.snapCamera();
  const found = [];
  const coins = new Set();
  let goal = false;
  for (let f = 0; f < macro.frames + 240; f++) {
    const m = f < macro.frames ? macro.input(f) : { dir: 0 };
    const inp = emptyInput();
    inp.left = m.dir < 0;
    inp.right = m.dir > 0;
    inp.run = !!m.run;
    inp.jump = !!m.jump;
    inp.pressed.jump = !!m.press;
    inp.down = !!m.down;
    inp.pressed.down = !!m.pressDown;
    w.update(STEP, inp);
    w.events.length = 0;
    if (p.state === 'dead') break;
    for (const b of w.bigList) if (overlaps(p, b)) coins.add(b.i);
    if (p.state === 'goal') {
      goal = true;
      break;
    }
    if (p.onGround && p.state === 'normal') {
      const gx = Math.floor(p.cx);
      if (w.gravityDir > 0) {
        const gy = Math.round(p.y + p.h);
        if (Math.abs(p.y + p.h - gy) < 0.03 && w.isStandable(gx, gy)) found.push({ x: gx, y: gy });
      } else {
        const gy = Math.round(p.y) - 1;
        if (Math.abs(p.y - gy - 1) < 0.03 && w.isSolid(gx, gy)) found.push({ x: gx, y: gy, up: true });
      }
    }
    if (f >= macro.frames && p.state === 'normal' && p.onGround && Math.abs(p.vx) < 0.05) break;
  }
  return { found, goal, coins };
}

function search(def, starts, arena, mode = 'plain') {
  const seen = new Set();
  const queue = [];
  const push = (c) => {
    const k = c.x + ',' + c.y + (c.up ? 'u' : '');
    if (seen.has(k)) return;
    seen.add(k);
    queue.push(c);
  };
  starts.forEach(push);
  let goal = false;
  let sims = 0;
  const coins = new Set();
  while (queue.length) {
    const c = queue.shift();
    for (const m of MACROS) {
      const r = simulate(def, c, m, arena, mode);
      sims++;
      r.found.forEach(push);
      r.coins.forEach((i) => coins.add(i));
      if (r.goal) goal = true;
    }
  }
  const cells = [...seen].map((k) => ({ x: Number(k.split(',')[0]), y: parseInt(k.split(',')[1], 10), up: k.endsWith('u') }));
  return { goal, sims, cells, coins };
}

function groundBelow(w, x, y) {
  for (let yy = y + 1; yy < w.h; yy++) if (w.isStandable(x, yy)) return yy;
  return null;
}

// moving platforms must not slide through blocks (falling ones vanish when they land)
function platformProblems(def) {
  const w = new World(def, makeSession(def));
  const out = [];
  const hit = (x, y) => w.tile(x, y) !== T.EMPTY;
  for (const e of w.entities) {
    if (e.kind !== 'platform') continue;
    const x0 = Math.floor(e.ox);
    const y0 = Math.floor(e.oy);
    const bad = [];
    if (e.type === 'h') {
      for (let x = x0 - e.range; x < x0 + e.range + 3; x++) if (hit(x, y0)) bad.push(x + ',' + y0);
    } else if (e.type === 'v') {
      for (let y = y0 - e.range; y <= y0 + e.range; y++) for (let x = x0; x < x0 + 3; x++) if (hit(x, y)) bad.push(x + ',' + y);
    }
    if (bad.length) out.push(`Plattform '${e.type}' bei ${x0},${y0} trifft Kacheln ${bad.slice(0, 4).join(' ')}`);
  }
  return out;
}

// all searches of one mode; the boss level is searched up to the arena, then again with the goal open
function runMode(def, mode, starts) {
  if (!def.boss) return search(def, starts, false, mode);
  const a = search(def, starts, false, mode);
  const inArena = a.cells.filter((c) => c.x > def.boss.trigger && !c.up);
  const b = inArena.length ? search(def, inArena, true, mode) : { goal: false, sims: 0, cells: [], coins: new Set() };
  return { goal: b.goal, arena: inArena.length > 0, sims: a.sims + b.sims, cells: [...a.cells, ...b.cells], coins: new Set([...a.coins, ...b.coins]) };
}

let failed = 0;
for (const def of LEVELS) {
  if (only && def.id !== only) continue;
  for (const msg of platformProblems(def)) {
    failed++;
    console.log(`FEHLER ${def.id}: ${msg}`);
  }
  const t0 = Date.now();
  const w = prepare(def, false);
  const start = { x: w.start.x, y: groundBelow(w, w.start.x, w.start.y) };
  const plain = runMode(def, 'plain', [start]);
  let info;
  if (def.boss) info = `Arena ${plain.arena ? 'erreichbar' : 'NICHT erreichbar'}, Ziel nach dem Boss ${plain.goal ? 'erreichbar' : 'NICHT erreichbar'}`;
  else info = plain.goal ? 'Ziel erreichbar' : `Ziel NICHT erreichbar (weiteste Stelle x=${Math.max(...plain.cells.map((c) => c.x))})`;
  if (!plain.goal) failed++;
  const got = { plain: plain.coins };
  let sims = plain.sims;
  if (w.bigList.some((b) => !got.plain.has(b.i))) {
    const power = runMode(def, 'power', [start]);
    const wonder = def.wonder && def.wonder !== 'disco' ? runMode(def, 'wonder', plain.cells) : { coins: new Set(), sims: 0 };
    got.power = power.coins;
    got.wonder = wonder.coins;
    sims += power.sims + wonder.sims;
  }
  console.log(`${plain.goal ? 'OK  ' : 'FEHLER'} ${def.id} ${def.name}: ${info}, ${plain.cells.length} Standplätze, ${sims} Simulationen (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  for (const b of w.bigList) {
    const how = Object.keys(got).filter((m) => got[m].has(b.i)).map((m) => MODE_NAMES[m]);
    console.log(`     Große Münze ${b.i + 1} (${Math.round(b.x)},${Math.round(b.y)}): ${how.length ? 'erreichbar ' + how.join(', ') : 'NICHT erreichbar'}`);
    if (!how.length) failed++;
  }
}
process.exit(failed ? 1 : 0);
