// Enemies, items, collectibles, platforms and projectiles.
import { T, SOLID, PHYS } from './config.js';
import { clamp, damp, overlaps, sign } from './util.js';

export class Entity {
  constructor(world, x, y, w = 1, h = 1) {
    this.world = world;
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.prevX = x;
    this.prevY = y;
    this.vx = 0;
    this.vy = 0;
    this.t = 0;
    this.facing = -1;
    this.active = false;
    this.removed = false;
    this.alwaysActive = false;
    this.id = world.nextId++;
  }
  get cx() {
    return this.x + this.w / 2;
  }
  get cy() {
    return this.y + this.h / 2;
  }
  update(dt) {
    this.t += dt;
  }
}

// ---------------------------------------------------------------- collectibles

export class Coin extends Entity {
  constructor(world, tx, ty, wonderOnly = false) {
    super(world, tx + 0.2, ty + 0.15, 0.6, 0.7);
    this.kind = wonderOnly ? 'wcoin' : 'coin';
    this.wonderOnly = wonderOnly;
    this.alwaysActive = true;
    this.magnet = false;
    this.falling = false;
  }
  update(dt) {
    this.t += dt;
    const w = this.world;
    const p = w.nearestPlayer(this.cx, this.cy);
    if (this.falling) {
      this.vy = Math.min(this.vy + 18 * dt, 9);
      this.y += this.vy * dt;
      if (this.y > w.camera.y + w.camera.h + 2) this.removed = true;
    }
    if (w.badge === 'magnet' && p.state === 'normal' && !this.hidden) {
      const dx = p.cx - this.cx;
      const dy = p.cy - this.cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < 3.4 * 3.4) this.magnet = true;
      if (this.magnet) {
        const d = Math.sqrt(d2) || 1;
        const sp = 9 + this.t;
        this.x += (dx / d) * sp * dt;
        this.y += (dy / d) * sp * dt;
      }
    }
  }
  get hidden() {
    return this.wonderOnly && !this.world.wonder.active;
  }
  interact() {
    if (this.hidden) return;
    this.world.collectCoin(this);
  }
}

export class BigCoin extends Entity {
  constructor(world, tx, ty, index) {
    super(world, tx - 0.1, ty - 0.1, 1.2, 1.2);
    this.kind = 'bigcoin';
    this.index = index;
    this.alwaysActive = true;
    this.collected = !!(world.session.bigCoins[index] || (world.session.savedBig && world.session.savedBig[index]));
  }
  interact() {
    this.world.collectBigCoin(this);
  }
}

export class Stone extends Entity {
  // the Mondstein (moonstone) that ends a wonder effect
  constructor(world, x, y, falling = false) {
    super(world, x, y, 1, 1);
    this.kind = 'stone';
    this.alwaysActive = true;
    this.falling = falling;
    this.baseY = y;
    this.appear = 0;
  }
  update(dt) {
    this.t += dt;
    this.appear = Math.min(1, this.appear + dt * 1.5);
    if (this.falling) {
      this.vy = Math.min(this.vy + 14 * dt, 6);
      const res = this.world.moveBody(this, dt, {});
      if (res.down) {
        this.falling = false;
        this.baseY = this.y - 0.4;
      }
    } else this.y = this.baseY + Math.sin(this.t * 2.4) * 0.12;
  }
  interact() {
    if (this.appear < 0.4) return;
    this.world.collectStone(this);
  }
}

const MOVING_ITEMS = new Set(['fish', 'life']);

export class Item extends Entity {
  constructor(world, x, y, type, fromBlock = true, dir = 1) {
    super(world, x, y, 0.82, 0.82);
    this.kind = 'item';
    this.type = type; // fish | yarn | dandelion | milk | life | mint
    this.state = fromBlock ? 'emerge' : 'idle';
    this.baseY = y;
    this.dir = dir;
    this.alwaysActive = true;
    this.g = world.gravityDir;
    if (!fromBlock) this.startMoving();
  }
  startMoving() {
    if (MOVING_ITEMS.has(this.type)) this.vx = 3.1 * this.dir;
    if (this.type === 'milk') {
      this.vx = 4 * this.dir;
      this.vy = -8;
    }
  }
  update(dt) {
    this.t += dt;
    const w = this.world;
    if (this.state === 'emerge') {
      const k = Math.min(1, this.t / 0.7);
      this.y = this.baseY - k * 1.0 * this.g;
      if (k >= 1) {
        this.state = 'idle';
        this.startMoving();
      }
      return;
    }
    if (this.type === 'mint' || this.type === 'yarn' || this.type === 'dandelion') return;
    this.vy += 40 * dt;
    if (this.vy > 16) this.vy = 16;
    const res = w.moveBody(this, dt, {});
    if (res.left) this.vx = Math.abs(res.vxBefore);
    if (res.right) this.vx = -Math.abs(res.vxBefore);
    if (this.type === 'milk' && res.down) this.vy = -11;
    if (this.y > w.h + 2) this.removed = true;
  }
  interact(p) {
    if (this.state === 'emerge' && this.t < 0.35) return;
    this.world.collectItem(this, p);
  }
}

// ---------------------------------------------------------------- level objects

export class Spring extends Entity {
  constructor(world, tx, ty) {
    super(world, tx + 0.08, ty + 0.25, 0.84, 0.75);
    this.kind = 'spring';
    this.alwaysActive = true;
    this.compress = 0;
  }
  update(dt) {
    this.t += dt;
    this.compress = damp(this.compress, 0, 9, dt);
  }
  interact(p) {
    const g = this.world.gravityDir;
    if (g < 0 || p.vy <= 0) return;
    const prevBottom = p.prevY + p.h;
    if (prevBottom <= this.y + 0.45) {
      p.y = this.y - p.h;
      if (p.state === 'pound') p.state = 'normal';
      const held = !!(p.inp && p.inp.jump);
      p.vy = -(held ? PHYS.springHeld : PHYS.spring);
      p.onGround = false;
      p.airJumps = 1;
      p.puffs = 1;
      p.jumpHeld = held;
      p.springBoost = true;
      p.squash = -0.35;
      this.compress = 1;
      this.world.emit('spring', { x: this.cx, y: this.y });
    }
  }
}

export class Checkpoint extends Entity {
  constructor(world, tx, ty) {
    super(world, tx - 0.1, ty - 0.2, 1.2, 1.2);
    this.kind = 'checkpoint';
    this.tx = tx;
    this.ty = ty;
    this.alwaysActive = true;
    this.reached = world.session.checkpoint && world.session.checkpoint.x === tx && world.session.checkpoint.y === ty;
  }
  interact(p) {
    if (this.reached) return;
    this.reached = true;
    this.world.reachCheckpoint(this, p);
  }
}

export class Goal extends Entity {
  constructor(world, tx, ty) {
    // pole spans 9 tiles above the base tile
    super(world, tx + 0.15, ty - 8, 0.7, 9);
    this.kind = 'goal';
    this.tx = tx;
    this.poleX = tx + 0.5;
    this.baseY = ty + 1;
    this.topY = ty - 8;
    this.houseX = tx + 4.5;
    this.alwaysActive = true;
    this.reached = false;
    this.grabY = 0;
  }
  interact(p) {
    if (p.state !== 'normal' && p.state !== 'pound') return;
    if (this.reached && !this.world.multi) return;
    this.reached = true;
    this.world.reachGoal(this, p);
  }
}

export class Bird extends Entity {
  constructor(world, tx, ty, index) {
    super(world, tx + 0.25, ty + 0.35, 0.5, 0.65);
    this.kind = 'bird';
    this.index = index;
    this.alwaysActive = true;
    this.talk = 0;
    this.text = (world.def.birds && world.def.birds[index]) || 'Miau? Piep!';
  }
  update(dt) {
    this.t += dt;
    const p = this.world.nearestPlayer(this.cx, this.cy);
    const near = Math.abs(p.cx - this.cx) < 3.4 && Math.abs(p.cy - this.cy) < 4;
    if (near && this.talk === 0) this.world.emit('chirp', { x: this.cx, y: this.cy });
    this.talk = near ? Math.min(1, this.talk + dt * 4) : Math.max(0, this.talk - dt * 3);
    this.facing = p.cx < this.cx ? -1 : 1;
  }
}

export class Tunnel extends Entity {
  constructor(world, tx, ty, code) {
    super(world, tx, ty, 1, 1);
    this.kind = 'tunnel';
    this.code = code;
    this.tx = tx;
    this.ty = ty;
    this.alwaysActive = true;
    this.partner = null;
    this.glow = 0;
  }
  update(dt) {
    this.t += dt;
    const near = this.world.players.some((p) => p.inPlay && overlaps(p, this));
    this.glow = damp(this.glow, near ? 1 : 0, 8, dt);
  }
  interact(p) {
    if (!this.partner || p.state !== 'normal' || !p.onGround) return;
    if (p.inp && p.inp.pressed.down) p.startTunnel(this, this.partner);
  }
}

export class Mint extends Entity {
  // free standing Zauberminze (wonder plant)
  constructor(world, tx, ty) {
    super(world, tx + 0.1, ty + 0.05, 0.8, 0.95);
    this.kind = 'item';
    this.type = 'mint';
    this.state = 'idle';
    this.alwaysActive = true;
  }
  interact(p) {
    this.world.collectItem(this, p);
  }
}

export class Platform extends Entity {
  constructor(world, tx, ty, type) {
    super(world, tx, ty, 3, 0.5);
    this.kind = 'platform';
    this.type = type; // h | v | fall
    this.ox = tx;
    this.oy = ty;
    this.alwaysActive = true;
    this.dx = 0;
    this.dy = 0;
    this.stoodOn = false;
    this.fallT = 0;
    this.gone = false;
    this.respawnT = 0;
    this.shakeX = 0;
    this.range = 3;
  }
  update(dt) {
    this.t += dt;
    const w = this.world;
    this.prevX = this.x;
    this.prevY = this.y;
    const time = w.time;
    if (this.type === 'h') this.x = this.ox + Math.sin(time * 0.85 + this.ox * 0.3) * this.range;
    else if (this.type === 'v') this.y = this.oy + Math.sin(time * 0.85 + this.ox * 0.3) * this.range;
    else if (this.type === 'fall') {
      if (this.gone) {
        this.respawnT -= dt;
        if (this.respawnT <= 0) {
          this.gone = false;
          this.x = this.ox;
          this.y = this.oy;
          this.prevY = this.y;
          this.vy = 0;
          this.fallT = 0;
          this.stoodOn = false;
        }
      } else if (this.stoodOn) {
        this.fallT += dt;
        this.shakeX = Math.sin(this.fallT * 60) * 0.04;
        if (this.fallT > 0.5) {
          this.vy = Math.min(this.vy + 32 * dt, 14);
          this.y += this.vy * dt;
          // vanish in a pit, on the ground or in water instead of sinking through them
          const under = w.tile(Math.floor(this.x + this.w / 2), Math.floor(this.y + this.h * 0.5));
          const landed = w.boxHitsSolid(this.x + 0.1, this.y, this.w - 0.2, this.h);
          if (this.y > w.h + 3 || landed || under === T.WATER) {
            if (landed) w.emit('poof', { x: this.x + this.w / 2, y: this.y });
            else if (under === T.WATER) w.emit('splash', { x: this.x + this.w / 2, y: this.y });
            this.gone = true;
            this.respawnT = 3;
          }
        }
      }
    }
    if (w.wonder.active && w.wonder.type === 'disco' && this.type !== 'fall') {
      this.y += Math.sin(w.wonder.t * Math.PI * 4.1) * 0.6 * dt;
    }
    this.dx = this.x - this.prevX;
    this.dy = this.y - this.prevY;
  }
}

// ---------------------------------------------------------------- enemies

export class Enemy extends Entity {
  constructor(world, x, y, w, h) {
    super(world, x, y, w, h);
    this.enemy = true;
    this.stompable = true;
    this.harmful = true;
    this.spiky = false;
    this.dead = false;
    this.squashed = false;
    this.deathT = 0;
    this.score = 200;
    this.onGround = false;
    this.dancing = false;
  }
  update(dt) {
    this.t += dt;
    this.prevX = this.x;
    this.prevY = this.y;
    if (this.dead) {
      this.deathT += dt;
      if (this.squashed) {
        if (this.deathT > 0.6) this.removed = true;
        return true;
      }
      this.vy += 40 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.deathT > 2.5) this.removed = true;
      return true;
    }
    if (this.dancing) return true;
    if (this.y > this.world.h + 3) this.removed = true;
    return false;
  }
  walk(dt, speed, turnAtLedge) {
    const w = this.world;
    this.vy = Math.min(this.vy + 45 * dt, 18);
    this.vx = this.facing * speed;
    const res = w.moveBody(this, dt, {});
    if (res.left) this.facing = 1;
    if (res.right) this.facing = -1;
    this.onGround = res.down;
    if (turnAtLedge && res.down) {
      const aheadX = this.facing > 0 ? this.x + this.w + 0.05 : this.x - 0.05;
      if (!w.isStandable(Math.floor(aheadX), Math.floor(this.y + this.h + 0.1))) this.facing *= -1;
    }
    return res;
  }
  stomp() {
    this.squash();
  }
  squash() {
    this.dead = true;
    this.squashed = true;
    this.deathT = 0;
    this.world.emit('stomp', { x: this.cx, y: this.y, kind: this.kind });
  }
  kill(how = 'hit', dir = 0) {
    if (this.dead) return;
    this.dead = true;
    this.squashed = false;
    this.deathT = 0;
    this.vy = -10;
    this.vx = (dir || sign(this.cx - this.world.nearestPlayer(this.cx, this.cy).cx) || 1) * 2.5;
    this.world.emit('enemyDie', { x: this.cx, y: this.cy, kind: this.kind, how });
    this.world.addScore(this.score, this.cx, this.y);
  }
}

export class Cucumber extends Enemy {
  constructor(world, tx, ty) {
    super(world, tx + 0.15, ty + 0.05, 0.7, 0.95);
    this.kind = 'cucumber';
  }
  update(dt) {
    if (super.update(dt)) return;
    this.walk(dt, 1.4, false);
  }
}

export class Vacuum extends Enemy {
  constructor(world, tx, ty) {
    super(world, tx + 0.05, ty + 0.45, 0.9, 0.55);
    this.kind = 'vacuum';
    this.state = 'drive'; // drive | off | slide
    this.offT = 0;
    this.kickGrace = 0;
  }
  update(dt) {
    if (super.update(dt)) return;
    const w = this.world;
    this.kickGrace = Math.max(0, this.kickGrace - dt);
    if (this.state === 'drive') this.walk(dt, 2.3, true);
    else if (this.state === 'off') {
      this.offT += dt;
      this.vy = Math.min(this.vy + 45 * dt, 18);
      this.vx = 0;
      w.moveBody(this, dt, {});
      if (this.offT > 7) {
        this.state = 'drive';
        this.harmful = true;
      }
    } else if (this.state === 'slide') {
      this.vy = Math.min(this.vy + 45 * dt, 18);
      this.vx = this.facing * 11;
      const res = w.moveBody(this, dt, {});
      if (res.left || res.right) {
        if (res.hitX) w.hitBlock(res.hitX.tx, res.hitX.ty, this, 'side');
        this.facing *= -1;
        w.emit('clunk', { x: this.cx, y: this.cy });
      }
      // knock out other enemies
      for (const e of w.entities) {
        if (e !== this && e.enemy && !e.dead && !e.boss && e.active && overlaps(this, e)) e.kill('shell', this.facing);
      }
    }
  }
  stomp(p) {
    const w = this.world;
    if (this.state === 'drive' || this.state === 'slide') {
      this.state = 'off';
      this.offT = 0;
      this.harmful = false;
      w.emit('stomp', { x: this.cx, y: this.y, kind: 'vacuum' });
      w.addScore(this.score, this.cx, this.y);
    } else this.kick(p);
  }
  kick(p) {
    this.state = 'slide';
    this.facing = p.cx < this.cx ? 1 : -1;
    this.kickGrace = 0.25;
    this.harmful = true;
    this.world.emit('kick', { x: this.cx, y: this.cy });
  }
}

export class Dog extends Enemy {
  constructor(world, tx, ty) {
    super(world, tx + 0.05, ty + 0.2, 0.95, 0.8);
    this.kind = 'dog';
    this.state = 'walk'; // walk | bark | charge | rest | dizzy | flee
    this.timer = 0;
    this.hits = 0;
    this.score = 400;
  }
  update(dt) {
    if (super.update(dt)) return;
    const w = this.world;
    const p = w.nearestPlayer(this.cx, this.cy);
    this.timer += dt;
    if (this.state === 'flee') {
      this.harmful = false;
      this.vy = Math.min(this.vy + 45 * dt, 18);
      this.vx = this.facing * 8;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.timer > 3) this.removed = true;
      return;
    }
    if (this.state === 'walk') {
      this.walk(dt, 1.8, true);
      const dx = p.cx - this.cx;
      if (Math.abs(dx) < 7 && Math.abs(p.cy - this.cy) < 1.6 && p.state === 'normal' && this.timer > 1.2) {
        this.facing = sign(dx) || 1;
        this.state = 'bark';
        this.timer = 0;
        w.emit('bark', { x: this.cx, y: this.cy });
      }
    } else if (this.state === 'bark') {
      this.walk(dt, 0, false);
      if (this.timer > 0.45) {
        this.state = 'charge';
        this.timer = 0;
      }
    } else if (this.state === 'charge') {
      const res = this.walk(dt, 6.5, true);
      if (this.timer > 1.6 || res.left || res.right) {
        this.state = 'rest';
        this.timer = 0;
      }
    } else if (this.state === 'rest') {
      this.walk(dt, 0, false);
      if (this.timer > 0.8) {
        this.state = 'walk';
        this.timer = 0;
      }
    } else if (this.state === 'dizzy') {
      this.walk(dt, 0.7, true);
      if (this.timer > 3.5) {
        this.state = 'walk';
        this.timer = 0;
      }
    }
  }
  stomp() {
    const w = this.world;
    this.hits++;
    w.emit('stomp', { x: this.cx, y: this.y, kind: 'dog' });
    if (this.hits >= 2) {
      this.state = 'flee';
      this.timer = 0;
      this.facing = sign(this.cx - w.nearestPlayer(this.cx, this.cy).cx) || 1;
      this.dead = false;
      this.harmful = false;
      this.stompable = false;
      w.addScore(this.score, this.cx, this.y);
      w.emit('whine', { x: this.cx, y: this.cy });
    } else {
      this.state = 'dizzy';
      this.timer = 0;
      w.addScore(100, this.cx, this.y);
    }
  }
}

export class Crow extends Enemy {
  constructor(world, tx, ty) {
    super(world, tx + 0.1, ty + 0.2, 0.8, 0.6);
    this.kind = 'crow';
    this.ox = tx;
    this.oy = ty + 0.2;
    this.range = 3.5;
    this.phase = (tx * 0.37) % 6.28;
    this.alwaysActive = false;
  }
  update(dt) {
    if (super.update(dt)) return;
    const k = this.t * 0.75 + this.phase;
    const nx = this.ox + Math.sin(k) * this.range;
    this.facing = nx > this.x ? 1 : -1;
    this.x = nx;
    this.y = this.oy + Math.sin(this.t * 2.6 + this.phase) * 0.7;
  }
  stomp() {
    this.kill('stomp');
  }
}

export class Hedgehog extends Enemy {
  constructor(world, tx, ty) {
    super(world, tx + 0.1, ty + 0.3, 0.8, 0.7);
    this.kind = 'hedgehog';
    this.spiky = true;
    this.score = 300;
  }
  update(dt) {
    if (super.update(dt)) return;
    this.walk(dt, 1.1, true);
  }
}

export class Sprayer extends Enemy {
  constructor(world, tx, ty) {
    super(world, tx + 0.15, ty + 0.05, 0.7, 0.95);
    this.kind = 'sprayer';
    this.timer = 1 + (tx % 3) * 0.4;
    this.shootAnim = 0;
    this.score = 300;
  }
  update(dt) {
    if (super.update(dt)) return;
    const w = this.world;
    const p = w.nearestPlayer(this.cx, this.cy);
    this.vy = Math.min(this.vy + 45 * dt, 18);
    this.vx = 0;
    w.moveBody(this, dt, {});
    this.facing = p.cx < this.cx ? -1 : 1;
    this.shootAnim = Math.max(0, this.shootAnim - dt);
    const dx = p.cx - this.cx;
    if (Math.abs(dx) < 10 && p.state === 'normal') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 2.3;
        this.shootAnim = 0.3;
        // aim a lob towards the player
        const t = clamp(Math.abs(dx) / 6, 0.5, 1.2);
        const vx = dx / t;
        const vy = (p.cy - this.y - 0.5 * 30 * t * t) / t;
        w.add(new WaterDrop(w, this.cx - 0.15 + this.facing * 0.3, this.y + 0.1, clamp(vx, -9, 9), clamp(vy, -16, 4)));
        w.emit('spray', { x: this.cx, y: this.y });
      }
    }
  }
}

export class Boss extends Enemy {
  constructor(world, tx, ty) {
    super(world, tx - 1, ty - 1.2, 3, 2.2);
    this.kind = 'boss';
    this.boss = true;
    this.hp = 3;
    this.state = 'wait';
    this.timer = 0;
    this.stompable = false;
    this.score = 5000;
    this.alwaysActive = true;
    this.flash = 0;
    this.lid = 0;
    this.shots = 0;
    this.facing = -1;
  }
  update(dt) {
    this.t += dt;
    this.prevX = this.x;
    this.prevY = this.y;
    const w = this.world;
    const p = w.nearestPlayer(this.cx, this.cy);
    this.flash = Math.max(0, this.flash - dt);
    if (this.state === 'wait') return;
    this.timer += dt;
    const angry = 3 - this.hp;
    if (this.state === 'defeated') {
      this.vx = 0;
      if (this.timer > 2.6 && !this.removed) {
        this.removed = true;
        w.onBossDefeated(this);
      }
      return;
    }
    this.vy = Math.min(this.vy + 45 * dt, 18);
    this.lid = damp(this.lid, this.state === 'overheat' ? 1 : 0, 10, dt);
    if (this.state === 'intro') {
      w.moveBody(this, dt, {});
      if (this.timer > 1.8) this.setState('drive');
    } else if (this.state === 'drive') {
      this.vx = this.facing * (3.2 + angry * 1.3);
      const res = w.moveBody(this, dt, {});
      if (res.left) this.facing = 1;
      if (res.right) this.facing = -1;
      if (this.timer > 4.2 - angry * 0.4) this.setState('suck');
    } else if (this.state === 'suck') {
      this.vx = 0;
      w.moveBody(this, dt, {});
      this.facing = p.cx < this.cx ? -1 : 1;
      // the vacuum pulls every cat in reach
      for (const q of w.players) {
        if (q.state !== 'normal') continue;
        const toward = sign(this.cx - q.cx);
        const dist = Math.abs(this.cx - q.cx);
        if (dist < 14) q.pullX = toward * (4.6 + angry * 0.5);
      }
      if (this.timer > 2.7) this.setState('overheat');
    } else if (this.state === 'overheat') {
      this.vx = 0;
      w.moveBody(this, dt, {});
      this.stompable = true;
      if (this.timer > 2.6 - angry * 0.3) {
        this.stompable = false;
        this.setState('shoot');
      }
    } else if (this.state === 'shoot') {
      this.vx = 0;
      w.moveBody(this, dt, {});
      this.facing = p.cx < this.cx ? -1 : 1;
      const interval = 0.55;
      if (this.timer > (this.shots + 1) * interval && this.shots < 3 + angry) {
        this.shots++;
        w.add(new DustBall(w, this.cx + this.facing * 1.5 - 0.3, this.y + 1.2, this.facing * (5 + angry)));
        w.emit('shoot', { x: this.cx, y: this.cy });
      }
      if (this.timer > (4 + angry) * interval + 0.4) this.setState('drive');
    } else if (this.state === 'hurt') {
      this.vx = -this.facing * 2;
      w.moveBody(this, dt, {});
      if (this.timer > 1.3) this.setState('drive');
    }
  }
  setState(s) {
    this.state = s;
    this.timer = 0;
    this.shots = 0;
    this.stompable = s === 'overheat';
    this.harmful = s !== 'hurt' && s !== 'defeated';
    if (s === 'overheat') this.world.emit('steam', { x: this.cx, y: this.y });
  }
  stomp() {
    const w = this.world;
    if (this.state !== 'overheat') return;
    this.hp--;
    this.flash = 1;
    w.emit('bossHit', { x: this.cx, y: this.y, hp: this.hp });
    w.shake(0.6);
    if (this.hp <= 0) {
      this.setState('defeated');
      this.harmful = false;
      w.emit('bossDefeated', { x: this.cx, y: this.cy });
      w.addScore(this.score, this.cx, this.y);
    } else {
      this.setState('hurt');
      // call two helpers
      for (const off of [-3, 3]) {
        const v = new Vacuum(w, Math.round(this.cx + off), Math.floor(this.y - 2));
        v.active = true;
        v.facing = sign(off);
        w.add(v);
      }
    }
  }
  kill() {}
}

// ---------------------------------------------------------------- projectiles

export class YarnBall extends Entity {
  constructor(world, x, y, dir) {
    super(world, x, y, 0.42, 0.42);
    this.kind = 'yarnball';
    this.vx = 11 * dir;
    this.vy = 1.5 * world.gravityDir;
    this.facing = dir;
    this.alwaysActive = true;
  }
  update(dt) {
    this.t += dt;
    const w = this.world;
    const g = w.gravityDir;
    this.vy += 50 * g * dt;
    const res = w.moveBody(this, dt, {});
    if ((g > 0 && res.down) || (g < 0 && res.up)) this.vy = -7.5 * g;
    if (res.left || res.right || this.t > 2.6) return this.pop();
    for (const e of w.entities) {
      if (e.enemy && !e.dead && !e.boss && e.active && overlaps(this, e) && e.state !== 'flee') {
        e.kill('yarn', this.facing);
        return this.pop();
      }
    }
    if (this.x < w.camera.x - 2 || this.x > w.camera.x + w.camera.w + 2) this.removed = true;
  }
  pop() {
    this.removed = true;
    this.world.emit('yarnPop', { x: this.cx, y: this.cy });
  }
}

export class WaterDrop extends Entity {
  constructor(world, x, y, vx, vy) {
    super(world, x, y, 0.32, 0.32);
    this.kind = 'drop';
    this.vx = vx;
    this.vy = vy;
    this.alwaysActive = true;
    this.hazard = true;
  }
  update(dt) {
    this.t += dt;
    const w = this.world;
    this.vy += 30 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (SOLID.has(w.tile(Math.floor(this.cx), Math.floor(this.cy))) || this.t > 4) {
      this.removed = true;
      w.emit('splashSmall', { x: this.cx, y: this.cy });
    }
  }
  interact(p) {
    p.hurt();
    this.removed = true;
    this.world.emit('splashSmall', { x: this.cx, y: this.cy });
  }
}

export class DustBall extends Entity {
  constructor(world, x, y, vx) {
    super(world, x, y, 0.6, 0.6);
    this.kind = 'dust';
    this.vx = vx;
    this.alwaysActive = true;
    this.hazard = true;
  }
  update(dt) {
    this.t += dt;
    const w = this.world;
    this.vy = Math.min(this.vy + 40 * dt, 16);
    const res = w.moveBody(this, dt, {});
    if (res.down) this.vy = -6;
    if (res.left || res.right || this.t > 5) {
      this.removed = true;
      w.emit('poof', { x: this.cx, y: this.cy });
    }
  }
  interact(p) {
    p.hurt();
    this.removed = true;
    this.world.emit('poof', { x: this.cx, y: this.cy });
  }
}

export { T };
