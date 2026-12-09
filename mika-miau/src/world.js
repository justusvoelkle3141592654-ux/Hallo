// The running level: tiles, entities, collisions, wonder effects and camera.
import { T, SOLID } from './config.js';
import { Player } from './player.js';
import {
  Coin, BigCoin, Stone, Item, Spring, Checkpoint, Goal, Bird, Tunnel, Mint, Platform,
  Cucumber, Vacuum, Dog, Crow, Hedgehog, Sprayer, Boss, YarnBall,
} from './entities.js';
import { clamp, damp, overlaps, rng } from './util.js';

const BLOCK_CHARS = {
  '?': 'coin', '!': 'power', Y: 'yarn', D: 'dandelion', R: 'milk', U: 'life', '*': 'mint', $: 'coins10', '+': 'life',
};
const BREAKABLE = new Set([T.BOX, T.PAW, T.USED, T.MULTI, T.HIDDEN]);
const WONDER_DURATION = { giant: 11, moon: 45, flip: 40, disco: 16 };
const EPS = 1e-4;

export class World {
  /**
   * @param def level definition from levels.js
   * @param session persistent run data (coins, score, lives, badge, power...)
   */
  constructor(def, session, opts = {}) {
    this.def = def;
    this.session = session;
    this.demo = !!opts.demo;
    this.theme = def.theme;
    this.badge = session.badge || null;
    this.nextId = 1;
    this.time = 0;
    this.events = [];
    this.entities = [];
    this.platforms = [];
    this.freeze = 0;
    this.gravityDir = 1;
    this.gravityScale = 1;
    this.wonder = { active: false, type: def.wonder || 'giant', t: 0, duration: 0, stoneOut: false };
    this.camera = { x: 0, y: 0, w: 24, h: 13.5, shake: 0, look: 0, groundY: 0 };
    this.state = 'play';
    this.stateT = 0;
    this.input = emptyInput();
    this.bumps = new Map(); // tile index -> time of bump
    this.multiHits = new Map();
    this.boss = null;
    this.bossFight = false;
    this.discoT = 0;
    this.playerCount = Math.max(1, Math.min(4, opts.players || 1));
    this.lead = 0; // index of the player the camera follows
    this.goalT = 0;
    this.parse(def);
    this.zone = this.zoneAt(this.player.cx, this.player.cy);
    this.snapCamera();
  }

  /** The player the camera follows (player 1 unless that one is out of play). */
  get player() {
    return this.players[this.lead] || this.players[0];
  }

  get multi() {
    return this.players.length > 1;
  }

  /** Nearest player who can be chased or aimed at (enemies, birds, magnets). */
  nearestPlayer(x, y) {
    let best = null;
    let bd = Infinity;
    for (const p of this.players) {
      if (!p.inPlay || p.state === 'goal') continue;
      const d = (p.cx - x) ** 2 + (p.cy - y) ** 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best || this.player;
  }

  activePlayers() {
    return this.players.filter((p) => p.inPlay);
  }

  // ------------------------------------------------------------------ parsing
  parse(def) {
    const rows = def.map;
    this.h = rows.length;
    this.w = Math.max(...rows.map((r) => r.length));
    this.tiles = new Uint8Array(this.w * this.h);
    this.contents = new Map();
    this.zones = (def.zones || [{ x0: 0, y0: 0, x1: this.w, y1: this.h }]).map((z) => ({ ...z }));
    let bigIndex = 0;
    let birdIndex = 0;
    const tunnels = {};
    let start = null;
    this.stoneMarker = null;
    for (let y = 0; y < this.h; y++) {
      const row = rows[y];
      for (let x = 0; x < this.w; x++) {
        const ch = row[x] || '.';
        const i = y * this.w + x;
        switch (ch) {
          case '#': this.tiles[i] = T.GROUND; break;
          case '=': this.tiles[i] = T.STONE; break;
          case 'B': this.tiles[i] = T.BOX; break;
          case '-': this.tiles[i] = T.SEMI; break;
          case '^': this.tiles[i] = T.SPIKES; break;
          case '~': this.tiles[i] = T.WATER; break;
          case 'I': this.tiles[i] = T.ICE; break;
          case '+': this.tiles[i] = T.HIDDEN; this.contents.set(i, 'life'); break;
          case '$': this.tiles[i] = T.MULTI; this.contents.set(i, 'coins10'); break;
          case '?': case '!': case 'Y': case 'D': case 'R': case 'U': case '*':
            this.tiles[i] = T.PAW;
            this.contents.set(i, BLOCK_CHARS[ch]);
            break;
          case 'S': start = { x, y }; break;
          case 'G': this.add(new Goal(this, x, y)); break;
          case 'K': this.add(new Checkpoint(this, x, y)); break;
          case 'o': this.add(new Coin(this, x, y)); break;
          case 'w': this.add(new Coin(this, x, y, true)); break;
          case 'C': this.add(new BigCoin(this, x, y, bigIndex++)); break;
          case 'W': this.add(new Mint(this, x, y)); break;
          case 'M': this.stoneMarker = { x, y }; break;
          case 'j': this.add(new Spring(this, x, y)); break;
          case 'g': this.add(new Cucumber(this, x, y)); break;
          case 'v': this.add(new Vacuum(this, x, y)); break;
          case 'd': this.add(new Dog(this, x, y)); break;
          case 'c': this.add(new Crow(this, x, y)); break;
          case 'h': this.add(new Hedgehog(this, x, y)); break;
          case 's': this.add(new Sprayer(this, x, y)); break;
          case 'x': this.boss = this.add(new Boss(this, x, y)); break;
          case 'm': this.add(new Platform(this, x, y, 'h')); break;
          case 'n': this.add(new Platform(this, x, y, 'v')); break;
          case 'f': this.add(new Platform(this, x, y, 'fall')); break;
          case 'b': this.add(new Bird(this, x, y, birdIndex++)); break;
          default:
            if (ch >= '1' && ch <= '9') {
              const tu = this.add(new Tunnel(this, x, y, ch));
              (tunnels[ch] = tunnels[ch] || []).push(tu);
            }
        }
      }
    }
    for (const code in tunnels) {
      const [a, b] = tunnels[code];
      if (a && b) {
        a.partner = b;
        b.partner = a;
      }
    }
    this.bigCoinCount = bigIndex;
    this.platforms = this.entities.filter((e) => e.kind === 'platform');
    if (!start) start = { x: 2, y: this.h - 3 };
    this.start = start;
    const cp = this.session.checkpoint;
    const spawn = cp && cp.level === def.id ? { x: cp.x, y: cp.y } : start;
    // the cats stand side by side on the start tile
    this.players = [];
    const n = this.playerCount;
    for (let i = 0; i < n; i++) {
      const p = new Player(this, spawn.x + (n > 1 ? (i - (n - 1) / 2) * 0.7 : 0), spawn.y, i);
      if (this.boxHitsSolid(p.x, p.y, p.w, p.h)) p.x = spawn.x + (1 - p.w) / 2;
      p.prevX = p.x;
      this.players.push(p);
    }
    if (this.session.power && this.session.power !== 'small') this.players[0].setForm(this.session.power);
  }

  add(e) {
    this.entities.push(e);
    return e;
  }

  emit(type, data = {}) {
    data.type = type;
    this.events.push(data);
  }

  // ------------------------------------------------------------------ tiles
  tile(tx, ty) {
    if (tx < 0 || tx >= this.w) return T.STONE;
    if (ty < 0 || ty >= this.h) return T.EMPTY;
    return this.tiles[ty * this.w + tx];
  }

  setTile(tx, ty, t) {
    if (tx < 0 || tx >= this.w || ty < 0 || ty >= this.h) return;
    this.tiles[ty * this.w + tx] = t;
    this.emit('tileChange', { tx, ty, tile: t });
  }

  isSolid(tx, ty) {
    return SOLID.has(this.tile(tx, ty));
  }

  isStandable(tx, ty) {
    const t = this.tile(tx, ty);
    return SOLID.has(t) || t === T.SEMI;
  }

  boxHitsSolid(x, y, w, h) {
    for (let ty = Math.floor(y + EPS); ty <= Math.floor(y + h - EPS); ty++)
      for (let tx = Math.floor(x + EPS); tx <= Math.floor(x + w - EPS); tx++) if (this.isSolid(tx, ty)) return true;
    return false;
  }

  /** Move an axis aligned body with tile collisions. */
  moveBody(b, dt, opt) {
    const res = { left: false, right: false, up: false, down: false, hitX: null, hitHead: [], groundTile: null, vxBefore: b.vx, vyBefore: b.vy };
    const smash = !!b.smash;
    // ---- X
    let nx = b.x + b.vx * dt;
    if (b.vx !== 0) {
      const tx = b.vx > 0 ? Math.floor(nx + b.w - EPS) : Math.floor(nx + EPS);
      for (let ty = Math.floor(b.y + EPS); ty <= Math.floor(b.y + b.h - EPS); ty++) {
        const t = this.tile(tx, ty);
        if (!SOLID.has(t)) continue;
        if (smash && BREAKABLE.has(t)) {
          this.smashTile(tx, ty);
          continue;
        }
        nx = b.vx > 0 ? tx - b.w : tx + 1;
        if (b.vx > 0) res.right = true;
        else res.left = true;
        res.hitX = { tx, ty };
        break;
      }
    }
    b.x = nx;
    if (res.left || res.right) b.vx = 0;
    // ---- Y
    let ny = b.y + b.vy * dt;
    if (b.vy > 0) {
      const ty = Math.floor(ny + b.h - EPS);
      const prevBottom = b.y + b.h;
      for (let tx = Math.floor(b.x + EPS); tx <= Math.floor(b.x + b.w - EPS); tx++) {
        const t = this.tile(tx, ty);
        const semi = t === T.SEMI && this.gravityDir > 0 && prevBottom <= ty + 0.02 && !b.dropThrough;
        if (SOLID.has(t) || semi) {
          if (smash && BREAKABLE.has(t)) {
            this.smashTile(tx, ty);
            continue;
          }
          if (!semi && opt.player && b.vy > 0 && this.gravityDir < 0 && opt.cornerCorrect && this.tryCorner(b, tx, ty, opt.cornerCorrect, ny)) continue;
          ny = ty - b.h;
          res.down = true;
          res.groundTile = t;
          if (t !== T.SEMI) res.hitHead.push({ tx, ty });
        }
      }
      if (res.down) {
        // pick ground tile under center if possible
        const ctx = Math.floor(b.x + b.w / 2);
        const ct = this.tile(ctx, ty);
        if (SOLID.has(ct) || ct === T.SEMI) res.groundTile = ct;
      }
    } else if (b.vy < 0) {
      const ty = Math.floor(ny + EPS);
      for (let tx = Math.floor(b.x + EPS); tx <= Math.floor(b.x + b.w - EPS); tx++) {
        const t = this.tile(tx, ty);
        const hidden = t === T.HIDDEN && opt.player && this.gravityDir > 0;
        if (SOLID.has(t) || hidden) {
          if (smash && BREAKABLE.has(t)) {
            this.smashTile(tx, ty);
            continue;
          }
          if (opt.player && this.gravityDir > 0 && opt.cornerCorrect && !hidden && this.tryCorner(b, tx, ty, opt.cornerCorrect, ny)) continue;
          ny = ty + 1;
          res.up = true;
          res.hitHead.push({ tx, ty });
          if (this.gravityDir < 0) res.groundTile = t;
        }
      }
    }
    if (res.up || res.down) {
      // corner correction may have moved x; re-validate overlap free
      b.y = ny;
      b.vy = 0;
    } else b.y = ny;
    if (res.hitHead.length === 0 && res.up) res.hitHead = [];
    return res;
  }

  /** Nudge a jumping body sideways around a block corner. */
  tryCorner(b, tx, ty, maxShift, ny) {
    const left = b.x + b.w - tx; // overlap if we push left
    const right = tx + 1 - b.x; // overlap if we push right
    if (left > 0 && left <= maxShift && !this.boxHitsSolid(b.x - left - 0.01, ny, b.w, b.h) && !this.isSolid(tx - 1, ty)) {
      b.x -= left + 0.01;
      return true;
    }
    if (right > 0 && right <= maxShift && !this.boxHitsSolid(b.x + right + 0.01, ny, b.w, b.h) && !this.isSolid(tx + 1, ty)) {
      b.x += right + 0.01;
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------------ blocks
  hitBlock(tx, ty, who, from) {
    const t = this.tile(tx, ty);
    const i = ty * this.w + tx;
    const isPlayer = !!who && who.kind === 'player';
    const big = isPlayer ? who.big || who.giant : true;
    if (t === T.BOX) {
      if (big || from === 'pound' || from === 'side' || (isPlayer && who.giant)) {
        this.breakBox(tx, ty);
      } else {
        this.bump(tx, ty);
        this.emit('bump', { tx, ty });
      }
    } else if (t === T.PAW || t === T.HIDDEN) {
      const content = this.contents.get(i) || 'coin';
      this.setTile(tx, ty, T.USED);
      this.bump(tx, ty);
      this.releaseContent(tx, ty, content, from, who);
    } else if (t === T.MULTI) {
      const hits = (this.multiHits.get(i) || 0) + 1;
      this.multiHits.set(i, hits);
      this.bump(tx, ty);
      this.popCoin(tx, ty, from);
      if (hits >= 10) this.setTile(tx, ty, T.USED);
    } else if (SOLID.has(t)) {
      this.emit('clunk', { tx, ty });
    }
    // knock enemies and coins resting on the block
    const topY = from === 'above' ? ty + 1 : ty;
    for (const e of this.entities) {
      if (e.removed) continue;
      const onTop = from === 'above' ? Math.abs(e.y - topY) < 0.3 : Math.abs(e.y + e.h - topY) < 0.3;
      if (!onTop || e.x + e.w <= tx || e.x >= tx + 1) continue;
      if (e.enemy && !e.dead && !e.boss) e.kill('bump');
      if (e.kind === 'coin') this.collectCoin(e);
      if (e.kind === 'item' && e.state === 'idle' && e.vx) e.vy = -9;
    }
  }

  bump(tx, ty) {
    this.bumps.set(ty * this.w + tx, this.time);
  }

  breakBox(tx, ty) {
    this.setTile(tx, ty, T.EMPTY);
    this.emit('break', { tx, ty });
    this.addScore(50);
  }

  smashTile(tx, ty) {
    const t = this.tile(tx, ty);
    const i = ty * this.w + tx;
    if (t === T.PAW || t === T.HIDDEN || t === T.MULTI) {
      const c = this.contents.get(i);
      if (c && c !== 'coin' && c !== 'coins10') this.releaseContent(tx, ty, c, 'below');
      else this.popCoin(tx, ty, 'below');
    }
    this.setTile(tx, ty, T.EMPTY);
    this.emit('break', { tx, ty, smash: true });
    this.addScore(50);
  }

  smashBox(x, y, w, h) {
    for (let ty = Math.floor(y); ty <= Math.floor(y + h - EPS); ty++)
      for (let tx = Math.floor(x); tx <= Math.floor(x + w - EPS); tx++) if (BREAKABLE.has(this.tile(tx, ty))) this.smashTile(tx, ty);
  }

  releaseContent(tx, ty, content, from, who) {
    // the cat that hit the block decides between fish and the level's power-up
    const p = who && who.kind === 'player' ? who : this.nearestPlayer(tx + 0.5, ty + 0.5);
    const down = from === 'above' || this.gravityDir < 0;
    if (content === 'coin') return this.popCoin(tx, ty, from);
    if (content === 'coins10') return this.popCoin(tx, ty, from);
    let type = content;
    if (content === 'power') type = p.form === 'small' ? 'fish' : this.def.power || 'yarn';
    else if ((content === 'yarn' || content === 'dandelion') && p.form === 'small') type = 'fish';
    const it = new Item(this, tx + 0.09, down ? ty + 0.09 : ty + 0.09, type, true, p.cx < tx + 0.5 ? 1 : -1);
    it.g = down ? -1 : 1;
    it.baseY = ty + 0.09;
    this.add(it);
    this.emit('itemSpawn', { tx, ty, type });
  }

  popCoin(tx, ty, from) {
    this.session.coins++;
    this.addScore(100);
    this.emit('popCoin', { tx, ty, down: from === 'above' });
    this.checkCoinLife();
  }

  // ------------------------------------------------------------------ pickups
  collectCoin(c) {
    if (c.removed) return;
    c.removed = true;
    this.session.coins++;
    this.addScore(c.wonderOnly ? 200 : 100);
    this.emit('coin', { x: c.cx, y: c.cy, wonder: c.wonderOnly });
    this.checkCoinLife();
  }

  checkCoinLife() {
    const s = this.session;
    s.lifeCoins = (s.lifeCoins || 0) + 1;
    if (s.lifeCoins >= 100) {
      s.lifeCoins -= 100;
      this.addLife(this.player.cx, this.player.y);
    }
  }

  collectBigCoin(c) {
    if (c.removed) return;
    c.removed = true;
    this.session.bigCoins[c.index] = true;
    this.addScore(2000, c.cx, c.y);
    this.emit('bigcoin', { x: c.cx, y: c.cy, index: c.index });
  }

  collectStone(s) {
    if (s.removed) return;
    s.removed = true;
    this.session.stoneWonder = true;
    this.addScore(5000, s.cx, s.y);
    this.emit('stone', { x: s.cx, y: s.cy });
    this.endWonder(true);
  }

  collectItem(it, p = this.player) {
    if (it.removed) return;
    it.removed = true;
    switch (it.type) {
      case 'fish':
        if (p.form === 'small') {
          p.setForm('big');
          this.freeze = 0.35;
        }
        this.addScore(1000, it.cx, it.y);
        this.emit('powerup', { power: 'big', x: it.cx, y: it.cy });
        break;
      case 'yarn':
      case 'dandelion':
        p.setForm(it.type);
        this.freeze = 0.35;
        this.addScore(1000, it.cx, it.y);
        this.emit('powerup', { power: it.type, x: it.cx, y: it.cy });
        break;
      case 'milk':
        p.starTimer = 10;
        this.addScore(1000, it.cx, it.y);
        this.emit('star', { x: it.cx, y: it.cy });
        break;
      case 'life':
        this.addLife(it.cx, it.y);
        break;
      case 'mint':
        this.startWonder(it, p);
        break;
    }
  }

  addLife(x, y) {
    this.session.lives = Math.min(99, this.session.lives + 1);
    this.emit('life', { x: x ?? this.player.cx, y: y ?? this.player.y });
  }

  addScore(n, x, y) {
    this.session.score += n;
    if (x !== undefined) this.emit('score', { x, y, n });
  }

  // ------------------------------------------------------------------ level objects
  reachCheckpoint(cp, p) {
    this.session.checkpoint = { level: this.def.id, x: cp.tx, y: cp.ty };
    if (p.form === 'small') p.setForm('big');
    this.emit('checkpoint', { x: cp.cx, y: cp.y });
  }

  reachGoal(goal, p) {
    const k = clamp((goal.baseY - (p.y + p.h)) / (goal.baseY - goal.topY), 0, 1);
    const pts = k > 0.97 ? 5000 : Math.round((100 + k * 4000) / 100) * 100;
    // the first cat at the pole ends the level; the others have a few seconds to follow
    const first = this.state !== 'goal';
    if (first) {
      goal.grabY = clamp(p.y + p.h * 0.3, goal.topY, goal.baseY - 1);
      if (this.wonder.active) this.endWonder(false);
      this.state = 'goal';
      this.goalHeight = k;
      this.goalT = 0;
      this.lead = p.index;
    }
    p.startGoal(goal);
    this.addScore(pts, goal.poleX, p.y);
    if (k > 0.97) this.addLife(goal.poleX, p.y);
    this.emit('goal', { height: k, x: goal.poleX, y: p.y, first, player: p.index });
  }

  /** Called by a cat that has walked into the goal house. */
  goalReached() {
    const done = this.players.every((q) => q.goalDone || q.state === 'out');
    if (done) this.finishLevel();
  }

  /** After the first cat reached the goal: late cats leave the level after a while. */
  updateGoalWindow(dt) {
    this.goalT += dt;
    if (this.goalT < 4.5) return;
    for (const q of this.players) {
      if (q.state === 'goal' || q.goalDone || q.state === 'out') continue;
      q.leave();
    }
    this.goalReached();
  }

  finishLevel() {
    if (this.state === 'clear') return;
    this.state = 'clear';
    this.session.stoneGoal = true;
    this.emit('clear', {});
  }

  spawnYarn(p) {
    const y = p.y + p.h * 0.35;
    const ball = this.add(new YarnBall(this, p.facing > 0 ? p.x + p.w - 0.1 : p.x - 0.3, y, p.facing));
    ball.owner = p;
    this.emit('throw', { x: p.cx, y });
  }

  countKind(kind) {
    let n = 0;
    for (const e of this.entities) if (e.kind === kind && !e.removed) n++;
    return n;
  }

  poundShock(p) {
    // defeat enemies right next to a heavy landing
    for (const e of this.entities) {
      if (!e.enemy || e.dead || e.boss || !e.active) continue;
      if (Math.abs(e.cx - p.cx) < (p.giant ? 3.5 : 1.6) && Math.abs(e.y + e.h - (p.y + p.h)) < 0.6) {
        if (e.kind === 'vacuum' && !p.giant) e.stomp(p);
        else e.kill('pound');
      }
    }
  }

  // ------------------------------------------------------------------ wonder
  startWonder(src) {
    const type = this.def.wonder || 'giant';
    this.wonder = { active: true, type, t: 0, duration: WONDER_DURATION[type], stoneOut: false, coinT: 0, shrunk: false };
    this.freeze = 0.9;
    this.emit('wonderStart', { wonder: type, x: src.cx, y: src.cy });
    // every cat in play grows during a giant wonder
    if (type === 'giant') {
      for (const q of this.players) if (q.inPlay && q.state !== 'goal') q.setGiant(true);
    } else if (type === 'moon') this.gravityScale = 0.38;
    else if (type === 'flip') this.gravityDir = -1;
    else if (type === 'disco') for (const e of this.entities) if (e.enemy && !e.boss) e.dancing = true;
    if ((type === 'moon' || type === 'flip') && this.stoneMarker) this.spawnStone(this.stoneMarker.x, this.stoneMarker.y, false);
  }

  spawnStone(x, y, falling) {
    this.wonder.stoneOut = true;
    this.wonderStone = this.add(new Stone(this, x, y, falling));
    this.emit('stoneAppear', { x: x + 0.5, y: y + 0.5 });
  }

  updateWonder(dt) {
    const wd = this.wonder;
    if (!wd.active) return;
    wd.t += dt;
    const p = this.player;
    if (wd.type === 'giant') {
      if (wd.t > wd.duration && !wd.shrunk) {
        wd.shrunk = true;
        for (const q of this.players) {
          if (!q.giant) continue;
          q.setGiant(false);
          this.emit('shrink', { x: q.cx, y: q.cy });
        }
        // place the stone a little ahead on top of the ground
        const tx = clamp(Math.floor(p.cx + p.facing * 3), 1, this.w - 2);
        let ty = Math.floor(p.y) - 1;
        ty = clamp(ty, 1, this.h - 2);
        this.spawnStone(tx, Math.max(1, ty - 1), true);
      }
      if (wd.stoneOut && wd.t > wd.duration + 14) this.endWonder(false);
    } else if (wd.type === 'disco') {
      wd.coinT += dt;
      if (wd.coinT > 0.28 && wd.t < wd.duration) {
        wd.coinT = 0;
        const c = new Coin(this, Math.floor(this.camera.x + 1 + Math.random() * (this.camera.w - 2)), Math.floor(this.camera.y) - 1);
        c.falling = true;
        c.alwaysActive = true;
        this.add(c);
      }
      if (wd.t > wd.duration && !wd.stoneOut) {
        const tx = clamp(Math.floor(p.cx + p.facing * 2), 1, this.w - 2);
        this.spawnStone(tx, Math.floor(this.camera.y), true);
      }
      if (wd.stoneOut && wd.t > wd.duration + 14) this.endWonder(false);
    } else if (wd.t > wd.duration) this.endWonder(false);
  }

  endWonder(success) {
    const wd = this.wonder;
    if (!wd.active) return;
    wd.active = false;
    for (const q of this.players) if (q.giant) q.setGiant(false);
    this.gravityScale = 1;
    if (this.gravityDir < 0) {
      this.gravityDir = 1;
      for (const q of this.players) q.vy = 0;
    }
    for (const e of this.entities) {
      if (e.enemy) e.dancing = false;
      if (e.kind === 'wcoin') e.removed = true;
      if (e.kind === 'coin' && e.falling) e.removed = true;
    }
    if (this.wonderStone && !this.wonderStone.removed) this.wonderStone.removed = true;
    this.emit('wonderEnd', { success, wonder: wd.type });
  }

  // ------------------------------------------------------------------ boss
  startBossFight(by = this.player) {
    const b = this.def.boss;
    if (!b || this.bossFight) return;
    this.bossFight = true;
    for (let y = b.wallTop; y <= b.wallBottom; y++) this.setTile(b.x0 - 1, y, T.STONE);
    this.zones.push({ x0: b.x0 - 1, y0: b.y0, x1: b.x1 + 1, y1: b.y1, boss: true });
    // cats still outside the arena float in after the one who entered it
    if (this.multi) {
      this.lead = by.index;
      for (const q of this.players) if (q !== by && q.inPlay && q.cx < b.x0) q.startBubble(true);
    }
    if (this.boss) {
      this.boss.state = 'intro';
      this.boss.timer = 0;
    }
    this.emit('bossStart', {});
  }

  onBossDefeated(boss) {
    const b = this.def.boss;
    this.emit('bossGone', { x: boss.cx, y: boss.cy });
    for (let i = 0; i < 16; i++) {
      const c = new Coin(this, Math.floor(boss.cx), Math.floor(boss.cy));
      c.x = boss.cx - 0.3;
      c.y = boss.cy;
      c.vx = (Math.random() - 0.5) * 6;
      c.falling = false;
      c.magnet = true;
      this.add(c);
    }
    for (let y = b.wallTop; y <= b.wallBottom; y++) this.setTile(b.x1 + 1, y, T.EMPTY);
    this.zones = this.zones.filter((z) => !z.boss);
    this.zones.push({ x0: b.x0 - 1, y0: b.y0, x1: this.w, y1: b.y1 });
    this.add(new Goal(this, b.goalX, b.goalY));
  }

  // ------------------------------------------------------------------ death / respawn
  /**
   * A cat died. With other cats still in play it comes back in a bubble (no life lost);
   * when no cat is left the level restarts. Returns true when the whole team is out.
   */
  onPlayerDeath(p) {
    const others = this.players.some((q) => q !== p && q.inPlay);
    if (others && this.state !== 'goal') {
      p.toBubble = true;
      if (this.lead === p.index) this.pickLead();
      return false;
    }
    if (others) return false;
    this.state = 'dead';
    this.stateT = 0;
    if (this.wonder.active) this.endWonder(false);
    return true;
  }

  /** The camera follows another cat when its cat is out of play. */
  pickLead() {
    if (this.players[this.lead] && this.players[this.lead].inPlay) return;
    const next = this.players.findIndex((q) => q.inPlay);
    if (next >= 0) this.lead = next;
  }

  /** A cat came out of a tunnel: the camera follows it and the others float after it. */
  onTunnelExit(p) {
    if (!this.multi) {
      this.snapCamera();
      return;
    }
    const z = this.zoneAt(p.cx, p.cy);
    if (z === this.zone && this.lead !== p.index) return;
    this.lead = p.index;
    this.zone = z;
    this.snapCamera();
    for (const q of this.players) {
      if (q === p || !q.inPlay || q.state === 'tunnel') continue;
      if (this.zoneAt(q.cx, q.cy) !== z || !this.inView(q, 1)) q.startBubble(true);
    }
  }

  inView(q, margin = 0) {
    const cam = this.camera;
    return q.x + q.w > cam.x - margin && q.x < cam.x + cam.w + margin && q.y + q.h > cam.y - margin - 2 && q.y < cam.y + cam.h + margin;
  }

  /**
   * Keeps the team on one screen: the screen edges stop cats that run ahead or fall behind,
   * and a cat that stays out of sight floats back to the others in a bubble.
   */
  keepTogether(dt) {
    const cam = this.camera;
    const lead = this.player;
    for (const q of this.players) {
      if (q === lead) continue;
      if (q.state === 'bubble') {
        // another cat can pop the bubble by touching it
        if (q.bubble.t > 0.5) {
          for (const o of this.players) {
            if (o !== q && o.inPlay && o.state === 'normal' && overlaps(o, q) && !this.boxHitsSolid(q.x, q.y, q.w, q.h)) {
              q.popBubble();
              break;
            }
          }
        }
        continue;
      }
      if (q.state !== 'normal' && q.state !== 'pound') {
        q.offT = 0;
        continue;
      }
      if (this.zoneAt(q.cx, q.cy) === this.zone && lead.state !== 'goal') {
        const minX = cam.x + 0.05;
        const maxX = cam.x + cam.w - q.w - 0.05;
        if (q.x < minX || q.x > maxX) {
          const nx = clamp(q.x, minX, maxX);
          if (Math.abs(nx - q.x) > 0.6 || this.boxHitsSolid(nx, q.y, q.w, q.h)) q.startBubble(true);
          else {
            q.x = nx;
            q.vx = 0;
          }
        }
      }
      if (this.inView(q, 0.5)) q.offT = 0;
      else {
        q.offT += dt;
        if (q.offT > 1) q.startBubble(true);
      }
    }
  }

  // ------------------------------------------------------------------ camera
  zoneAt(x, y) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (x >= z.x0 && x < z.x1 && y >= z.y0 - 2 && y < z.y1 + 2) return z;
    }
    return this.zones[0];
  }

  setViewSize(w, h) {
    this.camera.w = w;
    this.camera.h = h;
  }

  snapCamera() {
    this.updateCamera(0, true);
    this.camera.prevX = this.camera.x;
    this.camera.prevY = this.camera.y;
  }

  shake(amount) {
    if (this.session.settings && this.session.settings.shake === false) return;
    this.camera.shake = Math.max(this.camera.shake, amount);
  }

  updateCamera(dt, snap = false) {
    const p = this.player;
    const cam = this.camera;
    if (p.state !== 'dead' && p.state !== 'bubble') this.zone = this.zoneAt(p.cx, p.cy);
    const z = this.zone;
    const g = this.gravityDir;
    // with several cats the camera frames all of them in the leader's zone, the leader always well inside
    let fx = p.cx;
    let group = 0;
    if (this.multi) {
      let x0 = p.cx;
      let x1 = p.cx;
      for (const q of this.players) {
        if (q === p || !q.inPlay || q.state === 'tunnel' || this.zoneAt(q.cx, q.cy) !== z) continue;
        x0 = Math.min(x0, q.cx);
        x1 = Math.max(x1, q.cx);
        group++;
      }
      if (group) fx = clamp((x0 + x1) / 2, p.cx - cam.w / 2 + 3, p.cx + cam.w / 2 - 3);
    }
    const lookK = group ? 0.4 : 1;
    cam.look = snap ? p.facing * 1.4 * lookK : damp(cam.look, (p.facing * 1.6 + clamp(p.vx * 0.12, -1.1, 1.1)) * lookK, 2.6, dt);
    const tx = fx + cam.look - cam.w / 2;
    const feet = g > 0 ? p.y + p.h : p.y;
    if (p.onGround || p.wallDir || snap || p.state === 'goal' || p.state === 'rescue') cam.groundY = feet;
    let ty = g > 0 ? cam.groundY - cam.h * 0.7 : cam.groundY - cam.h * 0.3;
    if (p.y < cam.y + cam.h * 0.2) ty = Math.min(ty, p.y - cam.h * 0.2);
    if (p.y + p.h > cam.y + cam.h * 0.86) ty = Math.max(ty, p.y + p.h - cam.h * 0.86);
    if (p.state === 'dead' || p.state === 'bubble') ty = cam.y;
    if (snap) {
      cam.x = tx;
      cam.y = ty;
    } else {
      cam.x = damp(cam.x, tx, 6.5, dt);
      cam.y = damp(cam.y, ty, 4.2, dt);
    }
    // clamp to zone
    const zw = z.x1 - z.x0;
    const zh = z.y1 - z.y0;
    cam.x = zw <= cam.w ? z.x0 + (zw - cam.w) / 2 : clamp(cam.x, z.x0, z.x1 - cam.w);
    cam.y = zh <= cam.h ? z.y1 - cam.h : clamp(cam.y, z.y0, z.y1 - cam.h);
    cam.shake = Math.max(0, cam.shake - dt * 1.6);
  }

  // ------------------------------------------------------------------ update
  update(dt, input) {
    // one input per player (a single input object is accepted for player 1)
    const inputs = Array.isArray(input) ? input : [input];
    this.input = inputs[0] || emptyInput();
    this.stateT += dt;
    // remember positions for render interpolation
    for (const q of this.players) {
      q.prevX = q.x;
      q.prevY = q.y;
    }
    for (const e of this.entities) {
      e.prevX = e.x;
      e.prevY = e.y;
    }
    this.camera.prevX = this.camera.x;
    this.camera.prevY = this.camera.y;
    if (this.freeze > 0) {
      this.freeze -= dt;
      for (const q of this.players) q.giantT = damp(q.giantT, q.giant ? 1 : 0, 6, dt);
      return;
    }
    this.time += dt;
    // keep enemies near the view active
    const cam = this.camera;
    const ax0 = cam.x - 3;
    const ax1 = cam.x + cam.w + 3;
    for (const e of this.entities) {
      if (!e.active && (e.alwaysActive || (e.x + e.w > ax0 && e.x < ax1))) e.active = true;
    }
    for (const pl of this.platforms) pl.update(dt);
    if (!this.demo) for (let i = 0; i < this.players.length; i++) this.players[i].update(dt, inputs[i] || EMPTY_INPUT);
    this.updateWonder(dt);
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.removed || !e.active || e.kind === 'platform') continue;
      e.update(dt);
    }
    if (!this.demo) {
      for (const q of this.players) {
        this.interact(q);
        this.hazards(q);
      }
      if (this.multi) this.pickLead();
      if (this.state === 'goal') this.updateGoalWindow(dt);
    }
    // boss trigger
    if (this.def.boss && !this.bossFight) {
      const q = this.players.find((o) => o.inPlay && o.cx > this.def.boss.trigger);
      if (q) this.startBossFight(q);
    }
    if (this.entities.some((e) => e.removed)) this.entities = this.entities.filter((e) => !e.removed);
    if (this.demo) {
      const z = this.zones[0];
      this.zone = z;
      cam.x += dt * 1.5;
      if (cam.x > z.x1 - cam.w - 1) {
        cam.x = z.x0;
        cam.prevX = cam.x;
      }
      cam.y = z.y1 - cam.h;
      cam.prevY = cam.y;
    } else {
      this.updateCamera(dt);
      if (this.multi && this.state !== 'dead') this.keepTogether(dt);
    }
  }

  interact(p) {
    if (!p.inPlay || p.state === 'tunnel') return;
    const inp = p.inp || EMPTY_INPUT;
    const disco = this.wonder.active && this.wonder.type === 'disco';
    for (const e of this.entities) {
      if (e.removed || !e.active || !overlaps(p, e)) continue;
      if (e.enemy) {
        if (e.dead || e.state === 'flee' || p.state === 'goal' || p.state === 'rescue') continue;
        if (disco && e.dancing) continue;
        if (p.starTimer > 0 || p.giant) {
          if (!e.boss) e.kill('star');
          continue;
        }
        if (e.kind === 'vacuum' && e.state === 'off') {
          const fromAbove = p.vy > 0 && p.prevY + p.h <= e.y + 0.3;
          if (fromAbove) {
            e.kick(p);
            p.bounceOff(inp.jump);
          } else {
            e.kick(p);
            p.hurtTimer = Math.max(p.hurtTimer, 0.2);
          }
          continue;
        }
        if (e.kind === 'vacuum' && e.state === 'slide' && e.kickGrace > 0) continue;
        const g = this.gravityDir;
        const fromAbove = g > 0 && p.vy > 0 && p.prevY + p.h <= e.y + Math.min(0.55, e.h * 0.55) + 0.06;
        if (fromAbove && e.stompable && !e.spiky) {
          if (p.state === 'pound' && !e.boss) {
            e.kill('pound');
            continue;
          }
          e.stomp(p);
          p.bounceOff(inp.jump);
          p.combo++;
          if (!e.boss && e.kind !== 'vacuum' && e.kind !== 'dog') this.addScore([200, 400, 800, 1000, 2000][Math.min(p.combo - 1, 4)], e.cx, e.y);
          if (p.combo >= 6) this.addLife(e.cx, e.y);
          continue;
        }
        if (e.boss && fromAbove && !e.stompable) {
          // bounce off the boss' armoured top
          p.bounceOff(false);
          p.hurt();
          continue;
        }
        if (e.harmful) p.hurt();
      } else if (e.interact) {
        e.interact(p);
      }
      if (!p.inPlay) return;
    }
  }

  hazards(p) {
    if (!p.inPlay || p.state === 'goal' || p.state === 'tunnel' || p.state === 'rescue') return;
    // spikes (lower 60% of a spike tile) and water
    const x0 = Math.floor(p.x + 0.08);
    const x1 = Math.floor(p.x + p.w - 0.08);
    const y0 = Math.floor(p.y + 0.05);
    const y1 = Math.floor(p.y + p.h - 0.02);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = this.tile(tx, ty);
        if (t === T.SPIKES && p.y + p.h > ty + 0.4) {
          if (p.giant || p.starTimer > 0) continue;
          const was = p.hurtTimer;
          p.hurt();
          if (p.state !== 'dead' && was === 0) {
            p.vy = -12 * this.gravityDir;
            p.onGround = false;
          }
        }
        if (t === T.WATER && p.y + p.h > ty + 0.35) {
          this.emit('splash', { x: p.cx, y: ty + 0.2 });
          if (this.badge === 'bubble' && !this.session.bubbleUsed) {
            this.session.bubbleUsed = true;
            p.startRescue();
          } else p.die('water');
          return;
        }
      }
    }
    // pits
    const z = this.multi ? this.zoneAt(p.cx, p.cy) : this.zone;
    const fell = this.gravityDir > 0 ? p.y > z.y1 + 1.2 : p.y + p.h < z.y0 - 1.2;
    if (fell) {
      if (this.badge === 'bubble' && !this.session.bubbleUsed) {
        this.session.bubbleUsed = true;
        if (this.gravityDir < 0) this.endWonder(false);
        p.startRescue();
      } else p.die('pit');
    }
  }
}

export function emptyInput() {
  return {
    left: false, right: false, up: false, down: false, jump: false, run: false,
    pressed: { jump: false, run: false, down: false, up: false, pause: false },
  };
}

const EMPTY_INPUT = emptyInput();

export { rng };
