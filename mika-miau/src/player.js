// Mika the cat: movement, abilities, power-ups and states.
import { PHYS, SIZES, T, SOLID } from './config.js';
import { approach, clamp, damp, sign } from './util.js';

export class Player {
  constructor(world, tx, ty, index = 0) {
    this.world = world;
    this.kind = 'player';
    this.index = index; // 0 = Mika (player 1), 1-3 = the other cats
    this.form = 'small';
    this.w = SIZES.small.w;
    this.h = SIZES.small.h;
    this.x = tx + (1 - this.w) / 2;
    this.y = ty + 1 - this.h;
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.groundTile = T.EMPTY;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpHeld = false;
    this.springBoost = false; // a spring launch rises at full height without holding jump
    this.airJumps = 1;
    this.puffs = 1;
    this.state = 'normal'; // normal | pound | dead | goal | tunnel | rescue
    this.crouch = false;
    this.wallDir = 0;
    this.inputLock = 0;
    this.lockDir = 0;
    this.hurtTimer = 0;
    this.starTimer = 0;
    this.throwCD = 0;
    this.poundT = 0;
    this.poundPhase = '';
    this.landLock = 0;
    this.gliding = false;
    this.floating = false;
    this.giant = false;
    this.giantT = 0; // 0..1 visual grow factor
    this.riding = null;
    this.pullX = 0; // external pull (boss) in tiles/s
    this.combo = 0;
    this.lastSafe = { x: this.x, y: this.y };
    this.t = 0;
    this.deadT = 0;
    // animation helpers read by the renderers
    this.runPhase = 0;
    this.squash = 0;
    this.squashV = 0;
    this.spin = 0;
    this.blink = 0;
    this.idleT = 0;
    this.throwAnim = 0;
    this.walljumpAnim = 0;
    this.goal = null;
    this.tunnel = null;
    this.rescue = null;
    this.bubble = null; // multiplayer: floating back to the others
    this.toBubble = false;
    this.offT = 0; // time spent outside the shared screen
    this.goalDone = false;
    this.inp = null; // this frame's input
    this.visible = true;
  }

  /** In the level and controllable (not dead, floating in a bubble or gone). */
  get inPlay() {
    return this.state !== 'dead' && this.state !== 'bubble' && this.state !== 'out';
  }

  get cx() {
    return this.x + this.w / 2;
  }
  get cy() {
    return this.y + this.h / 2;
  }
  get big() {
    return this.form !== 'small';
  }

  // ---------- size & form ----------
  sizeFor(form, crouch) {
    if (this.giant) return SIZES.giant;
    if (form === 'small') return crouch ? SIZES.crouchSmall : SIZES.small;
    return crouch ? SIZES.crouchBig : SIZES.big;
  }

  applySize(size) {
    const g = this.world.gravityDir;
    const feetY = g > 0 ? this.y + this.h : this.y;
    const centerX = this.x + this.w / 2;
    this.w = size.w;
    this.h = size.h;
    this.x = centerX - this.w / 2;
    this.y = g > 0 ? feetY - this.h : feetY;
  }

  fits(size) {
    const g = this.world.gravityDir;
    const feetY = g > 0 ? this.y + this.h : this.y;
    const x = this.x + this.w / 2 - size.w / 2;
    const y = g > 0 ? feetY - size.h : feetY;
    return !this.world.boxHitsSolid(x, y, size.w, size.h);
  }

  setForm(form) {
    const was = this.form;
    this.form = form;
    let size = this.sizeFor(form, false);
    if (!this.fits(size)) {
      this.crouch = true;
      size = this.sizeFor(form, true);
    } else this.crouch = false;
    this.applySize(size);
    if (form !== was) this.squash = form === 'small' ? 0.25 : -0.3;
  }

  setCrouch(on) {
    if (on === this.crouch) return;
    const size = this.sizeFor(this.form, on);
    if (!on && !this.fits(size)) return;
    this.crouch = on;
    this.applySize(size);
  }

  setGiant(on) {
    const w = this.world;
    if (on === this.giant) return;
    this.giant = on;
    this.crouch = false;
    if (on) {
      this.applySize(SIZES.giant);
      // smash breakable tiles inside the new box and step up out of solid ground
      w.smashBox(this.x, this.y, this.w, this.h);
      let tries = 0;
      while (w.boxHitsSolid(this.x, this.y, this.w, this.h) && tries < 8) {
        this.y -= 0.5;
        tries++;
      }
    } else {
      let size = this.sizeFor(this.form, false);
      if (!this.fits(size)) {
        this.crouch = true;
        size = this.sizeFor(this.form, true);
      }
      this.applySize(size);
    }
  }

  // ---------- damage ----------
  hurt(force = false) {
    const w = this.world;
    if (this.state === 'dead' || this.state === 'goal') return;
    if (!force && (this.hurtTimer > 0 || this.starTimer > 0 || this.giant)) return;
    if (this.form !== 'small' && !force) {
      this.setForm('small');
      this.hurtTimer = 2.2;
      w.emit('powerdown', { x: this.cx, y: this.cy });
      w.freeze = 0.25;
      return;
    }
    this.die();
  }

  die(reason = 'hit') {
    const w = this.world;
    if (this.state === 'dead') return;
    if (this.giant) this.setGiant(false);
    this.state = 'dead';
    this.deadReason = reason;
    this.deadT = 0;
    this.vx = 0;
    this.vy = reason === 'pit' ? -4 : -13;
    this.crouch = false;
    const wipe = w.onPlayerDeath(this);
    w.emit('die', { x: this.cx, y: this.cy, reason, wipe, player: this.index });
  }

  bounceOff(held) {
    const g = this.world.gravityDir;
    this.vy = -(held ? PHYS.stompBounceHeld : PHYS.stompBounce) * g;
    this.jumpHeld = held;
    this.springBoost = false;
    this.onGround = false;
    this.airJumps = 1;
    this.puffs = 1;
    this.squash = -0.25;
    if (this.state === 'pound') this.state = 'normal';
  }

  // ---------- main update ----------
  update(dt, inp) {
    const w = this.world;
    this.inp = inp;
    if (this.state === 'out') return;
    this.t += dt;
    this.prevX = this.x;
    this.prevY = this.y;
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.starTimer = Math.max(0, this.starTimer - dt);
    this.throwCD = Math.max(0, this.throwCD - dt);
    this.throwAnim = Math.max(0, this.throwAnim - dt);
    this.walljumpAnim = Math.max(0, this.walljumpAnim - dt);
    this.giantT = damp(this.giantT, this.giant ? 1 : 0, 6, dt);
    // squash spring
    this.squashV += (-this.squash * 220 - this.squashV * 14) * dt;
    this.squash += this.squashV * dt;
    this.blink -= dt;
    if (this.blink < -3.2) this.blink = 0.14;

    if (this.state === 'dead') {
      this.deadT += dt;
      if (this.deadT > 0.45) {
        this.vy += 42 * dt;
        this.y += this.vy * dt;
      }
      // multiplayer: come back in a bubble while the others play on
      if (this.toBubble && this.deadT > 1.2 && w.state !== 'dead') {
        this.y = Math.min(this.y, w.camera.y + w.camera.h + 0.5);
        this.startBubble(false);
      }
      return;
    }
    if (this.state === 'bubble') return this.updateBubble(dt);
    if (this.state === 'goal') return this.updateGoal(dt);
    if (this.state === 'tunnel') return this.updateTunnel(dt);
    if (this.state === 'rescue') return this.updateRescue(dt);

    const g = w.gravityDir;
    const gs = w.gravityScale;
    const badge = w.badge;
    const pressed = inp.pressed;

    let dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (this.inputLock > 0) {
      this.inputLock -= dt;
      dir = this.lockDir;
    }
    if (this.landLock > 0) {
      this.landLock -= dt;
      dir = 0;
    }

    if (pressed.jump) this.jumpBuffer = PHYS.buffer;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (!inp.jump) this.jumpHeld = false;

    // ride moving platform
    if (this.riding) {
      const pl = this.riding;
      if (this.onGround && !pl.gone && this.x + this.w > pl.x && this.x < pl.x + pl.w && g > 0) {
        const nx = this.x + pl.dx;
        if (!w.boxHitsSolid(nx, this.y, this.w, this.h)) this.x = nx;
        this.y = pl.y - this.h;
      } else this.riding = null;
    }

    // crouching
    if (this.state === 'normal') {
      if (inp.down && this.onGround && !this.giant) this.setCrouch(true);
      else if (!inp.down && this.crouch) this.setCrouch(false);
    }

    // ----- horizontal -----
    const turbo = badge === 'turbo' ? 1.22 : 1;
    const maxSpeed = (inp.run ? PHYS.run : PHYS.walk) * turbo * (this.giant ? 1.1 : 1);
    const onIce = this.onGround && this.groundTile === T.ICE;
    if (this.state === 'pound') {
      this.vx = 0;
    } else if (this.crouch && this.onGround) {
      this.vx = approach(this.vx, 0, (onIce ? PHYS.iceDec : PHYS.decGround * 0.55) * dt);
    } else if (dir !== 0) {
      if (this.wallDir === 0 || this.onGround) this.facing = dir;
      let acc;
      if (this.onGround) {
        if (onIce) acc = PHYS.iceAcc;
        else if (this.vx !== 0 && sign(this.vx) !== dir) acc = PHYS.turn;
        else acc = Math.abs(this.vx) > PHYS.walk ? PHYS.accRun : PHYS.accGround;
        acc *= turbo;
      } else acc = PHYS.accAir * (this.gliding ? 1.25 : 1);
      if (Math.abs(this.vx) > maxSpeed && sign(this.vx) === dir) this.vx = approach(this.vx, maxSpeed * dir, PHYS.accAir * 0.5 * dt);
      else this.vx = approach(this.vx, maxSpeed * dir, acc * dt);
    } else {
      const dec = this.onGround ? (onIce ? PHYS.iceDec : PHYS.decGround) : PHYS.decAir;
      this.vx = approach(this.vx, 0, dec * dt);
    }

    // ----- wall contact -----
    this.wallDir = 0;
    if (!this.onGround && this.state === 'normal' && !this.giant && dir !== 0 && this.touchingWall(dir)) {
      if (this.vy * g > -1 || badge === 'cling') this.wallDir = dir;
    }

    // ----- jumping -----
    if (this.jumpBuffer > 0 && this.state === 'normal') {
      if (this.onGround || this.coyote > 0) this.doJump(false);
      else if (this.wallDir !== 0) this.wallJump();
      else if (badge === 'doublejump' && this.airJumps > 0) this.airJump();
      else if (this.form === 'dandelion' && this.puffs > 0) this.puff();
    }

    // ----- ground pound -----
    if (pressed.down && !this.onGround && this.state === 'normal' && !this.giant && this.wallDir === 0) {
      this.state = 'pound';
      this.poundPhase = 'spin';
      this.poundT = 0;
      this.vx = 0;
      this.vy = 0;
      w.emit('poundStart', { x: this.cx, y: this.cy });
    }

    // ----- throw yarn -----
    if (pressed.run && this.form === 'yarn' && this.throwCD <= 0 && this.state === 'normal' && w.entities.filter((e) => e.kind === 'yarnball' && e.owner === this && !e.removed).length < 2) {
      this.throwCD = 0.22;
      this.throwAnim = 0.2;
      w.spawnYarn(this);
    }

    // ----- gravity -----
    this.gliding = false;
    this.floating = false;
    if (this.state === 'pound') {
      this.poundT += dt;
      if (this.poundPhase === 'spin') {
        this.vy = 0;
        this.spin = this.poundT / 0.2;
        if (this.poundT >= 0.2) {
          this.poundPhase = 'fall';
          this.vy = PHYS.poundSpeed * g;
        }
      } else this.vy = PHYS.poundSpeed * g;
    } else {
      const rising = this.vy * g < 0;
      let G;
      if (!rising) this.springBoost = false;
      if (rising) G = (inp.jump && this.jumpHeld) || this.springBoost ? PHYS.gHold : PHYS.gRelease;
      else G = PHYS.gFall;
      if (rising && inp.jump && Math.abs(this.vy) < 2.6) G *= 0.55;
      this.vy += G * gs * g * dt;
      let maxFall = PHYS.maxFall * (gs < 1 ? 0.55 : 1);
      if (this.wallDir !== 0) {
        if (badge === 'cling') {
          if (inp.down) maxFall = 2.5;
          else {
            maxFall = 0;
            if (this.vy * g > 0) this.vy = 0;
          }
        } else maxFall = PHYS.wallSlide;
      }
      if (!rising && inp.jump && !this.onGround && this.wallDir === 0) {
        if (this.form === 'dandelion') {
          maxFall = Math.min(maxFall, 2.1);
          this.gliding = true;
        } else if (badge === 'float') {
          maxFall = Math.min(maxFall, 4.2);
          this.floating = true;
        }
      }
      if (this.vy * g > maxFall) this.vy = maxFall * g;
    }

    // external pull (boss vacuum)
    if (this.pullX) {
      const nx = this.x + this.pullX * dt;
      if (!w.boxHitsSolid(nx, this.y, this.w, this.h)) this.x = nx;
      this.pullX = 0;
    }

    // ----- move -----
    const wasGround = this.onGround;
    const fallSpeed = this.vy * g;
    this.smash = this.giant;
    const res = w.moveBody(this, dt, { cornerCorrect: this.giant ? 0 : this.big ? 0.32 : 0.26, player: true });
    let landed = g > 0 ? res.down : res.up;
    const bumped = g > 0 ? res.up : res.down;
    if (landed) this.riding = null;

    // moving / falling platforms (only with normal gravity)
    if (!landed && g > 0 && this.vy >= 0) {
      for (const pl of w.platforms) {
        if (pl.gone) continue;
        if (this.x + this.w > pl.x + 0.04 && this.x < pl.x + pl.w - 0.04) {
          const prevBottom = this.prevY + this.h;
          if (prevBottom <= pl.prevY + 0.08 && this.y + this.h >= pl.y) {
            this.y = pl.y - this.h;
            this.vy = 0;
            landed = true;
            this.riding = pl;
            pl.stoodOn = true;
            break;
          }
        }
      }
    }

    if (landed) {
      if (!wasGround) this.onLand(fallSpeed, res);
      this.onGround = true;
      this.coyote = PHYS.coyote;
      this.airJumps = 1;
      this.puffs = 1;
      this.combo = 0;
      this.groundTile = res.groundTile ?? T.STONE;
      if (!this.riding && this.groundTile !== T.ICE) this.lastSafe = { x: this.x, y: this.y };
    } else {
      if (this.onGround) this.coyote = PHYS.coyote;
      this.onGround = false;
      this.coyote = Math.max(0, this.coyote - dt);
      this.riding = null;
    }

    if (bumped && this.state !== 'pound') {
      // hit the block closest to the head center
      if (res.hitHead.length) {
        let best = res.hitHead[0];
        for (const h of res.hitHead) if (Math.abs(h.tx + 0.5 - this.cx) < Math.abs(best.tx + 0.5 - this.cx)) best = h;
        w.hitBlock(best.tx, best.ty, this, g > 0 ? 'below' : 'above');
      }
      if (this.vy * g < 0) this.vy = 0;
    }

    // animation bookkeeping
    if (this.onGround) {
      this.runPhase += Math.abs(this.vx) * dt * 2.1;
      if (Math.abs(this.vx) < 0.2 && !this.crouch) this.idleT += dt;
      else this.idleT = 0;
    } else this.idleT = 0;
    if (this.state !== 'pound') this.spin = 0;
  }

  onLand(fallSpeed, res) {
    const w = this.world;
    const g = w.gravityDir;
    if (this.state === 'pound') {
      // smash through stacked boxes, otherwise hit blocks below
      const row = g > 0 ? Math.floor(this.y + this.h + 0.05) : Math.floor(this.y - 0.05);
      let broke = false;
      for (let tx = Math.floor(this.x + 0.02); tx <= Math.floor(this.x + this.w - 0.02); tx++) {
        const t = w.tile(tx, row);
        if (t === T.BOX) {
          w.hitBlock(tx, row, this, 'pound');
          broke = true;
        } else if (t === T.PAW || t === T.MULTI) w.hitBlock(tx, row, this, 'pound');
      }
      if (broke && !w.boxHitsSolid(this.x, this.y + 0.1 * g, this.w, this.h)) {
        this.onGround = false;
        this.vy = PHYS.poundSpeed * g;
        return;
      }
      this.state = 'normal';
      this.landLock = 0.12;
      this.squash = 0.45;
      w.emit('pound', { x: this.cx, y: g > 0 ? this.y + this.h : this.y });
      w.shake(0.35);
      w.poundShock(this);
      return;
    }
    if (fallSpeed > 6) {
      this.squash = clamp(fallSpeed / 40, 0.08, 0.38);
      w.emit('land', { x: this.cx, y: g > 0 ? this.y + this.h : this.y, strength: fallSpeed });
    }
    if (this.giant && fallSpeed > 5) {
      w.shake(0.5);
      w.poundShock(this);
    }
  }

  doJump() {
    const w = this.world;
    const g = w.gravityDir;
    let v = PHYS.jump + Math.abs(this.vx) * PHYS.jumpRunBonus;
    if (w.badge === 'superjump') v *= 1.13;
    if (w.gravityScale < 1) v *= 0.9;
    if (this.crouch && this.form !== 'small') v *= 0.92;
    this.vy = -v * g;
    this.onGround = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpHeld = true;
    this.springBoost = false;
    this.riding = null;
    this.squash = -0.28;
    w.emit('jump', { x: this.cx, y: g > 0 ? this.y + this.h : this.y, big: this.big });
  }

  airJump() {
    const g = this.world.gravityDir;
    this.vy = -15 * g * (this.world.gravityScale < 1 ? 0.85 : 1);
    this.airJumps--;
    this.jumpBuffer = 0;
    this.jumpHeld = true;
    this.springBoost = false;
    this.squash = -0.3;
    this.spin = 0;
    this.world.emit('airjump', { x: this.cx, y: this.cy });
  }

  puff() {
    const g = this.world.gravityDir;
    this.vy = -11 * g;
    this.puffs--;
    this.jumpBuffer = 0;
    this.jumpHeld = true;
    this.springBoost = false;
    this.world.emit('puff', { x: this.cx, y: this.cy });
  }

  wallJump() {
    const g = this.world.gravityDir;
    const away = -this.wallDir;
    this.vx = PHYS.wallJumpX * away;
    this.vy = -PHYS.wallJumpY * g;
    this.facing = away;
    this.inputLock = 0.14;
    this.lockDir = away;
    this.jumpBuffer = 0;
    this.jumpHeld = true;
    this.springBoost = false;
    this.wallDir = 0;
    this.walljumpAnim = 0.25;
    this.squash = -0.2;
    this.world.emit('walljump', { x: this.cx, y: this.cy, dir: away });
  }

  touchingWall(dir) {
    const w = this.world;
    const tx = dir > 0 ? Math.floor(this.x + this.w + 0.06) : Math.floor(this.x - 0.06);
    const y0 = Math.floor(this.y + 0.15);
    const y1 = Math.floor(this.y + this.h - 0.15);
    for (let ty = y0; ty <= y1; ty++) if (SOLID.has(w.tile(tx, ty))) return true;
    return false;
  }

  // ---------- special states ----------
  startGoal(goal) {
    this.state = 'goal';
    this.goal = goal;
    this.goalPhase = 'slide';
    this.goalT = 0;
    this.vx = 0;
    this.vy = 0;
    this.crouch = false;
    if (this.giant) this.setGiant(false);
    this.applySize(this.sizeFor(this.form, false));
    this.x = goal.poleX - this.w - 0.02;
    this.facing = 1;
  }

  updateGoal(dt) {
    const w = this.world;
    const goal = this.goal;
    this.goalT += dt;
    if (this.goalPhase === 'slide') {
      this.y = Math.min(this.y + 7 * dt, goal.baseY - this.h);
      if (this.y >= goal.baseY - this.h - 0.001 && this.goalT > 0.6) {
        this.goalPhase = 'hop';
        this.goalT = 0;
        this.vy = -9;
        this.facing = 1;
      }
    } else if (this.goalPhase === 'hop') {
      this.vy += PHYS.gFall * dt;
      this.vx = 3.2;
      const res = w.moveBody(this, dt, {});
      if (res.down && this.goalT > 0.1) {
        this.goalPhase = 'walk';
        this.goalT = 0;
        this.onGround = true;
      }
    } else if (this.goalPhase === 'walk') {
      this.vx = 3.4;
      this.vy += PHYS.gFall * dt;
      w.moveBody(this, dt, {});
      this.runPhase += this.vx * dt * 2.1;
      this.onGround = true;
      if (this.x > goal.houseX - 0.2) {
        this.goalPhase = 'enter';
        this.goalT = 0;
        this.vx = 0;
      }
    } else if (this.goalPhase === 'enter') {
      this.visible = this.goalT < 0.35;
      if (this.goalT > 1.6) {
        this.goalDone = true;
        w.goalReached();
      }
    }
  }

  startTunnel(from, to) {
    this.state = 'tunnel';
    this.tunnel = { from, to, t: 0, phase: 'in' };
    this.vx = 0;
    this.vy = 0;
    this.world.emit('tunnel', { x: this.cx, y: this.cy });
  }

  updateTunnel(dt) {
    const tu = this.tunnel;
    tu.t += dt;
    if (tu.phase === 'in' && tu.t > 0.45) {
      // teleport
      this.x = tu.to.x + 0.5 - this.w / 2;
      this.y = tu.to.y + 1 - this.h;
      this.prevX = this.x;
      this.prevY = this.y;
      tu.phase = 'out';
      tu.t = 0;
      this.world.onTunnelExit(this);
    } else if (tu.phase === 'out' && tu.t > 0.45) {
      this.state = 'normal';
      this.tunnel = null;
      this.onGround = true;
    }
  }

  // ---------- multiplayer ----------
  /** Float back to the leading cat in a bubble (after dying, or when left behind with keepForm). */
  startBubble(keepForm = false) {
    const w = this.world;
    if (this.state === 'bubble' || this.state === 'out') return;
    this.state = 'bubble';
    this.toBubble = false;
    this.bubble = { t: 0, phase: Math.random() * 6 };
    this.vx = 0;
    this.vy = 0;
    this.riding = null;
    this.crouch = false;
    this.wallDir = 0;
    this.gliding = false;
    this.floating = false;
    this.starTimer = 0;
    this.offT = 0;
    this.visible = true;
    if (this.giant) this.setGiant(false);
    if (!keepForm) this.form = 'small';
    const size = this.sizeFor(this.form, false);
    this.w = size.w;
    this.h = size.h;
    w.emit('bubble', { x: this.cx, y: this.cy, player: this.index });
    if (w.lead === this.index) w.pickLead();
  }

  updateBubble(dt) {
    const w = this.world;
    const b = this.bubble;
    b.t += dt;
    const lead = w.player;
    if (!lead || lead === this || !lead.inPlay) return; // nobody to float to: the world restarts the level
    const g = w.gravityDir;
    const tx = lead.cx - this.w / 2 + Math.sin(b.t * 1.6 + b.phase) * 0.35;
    const ty = g > 0 ? lead.y - this.h - 1.1 : lead.y + lead.h + 1.1;
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1e-3) {
      const k = Math.min(1, (Math.max(4.5, dist * 1.8) * dt) / dist);
      this.x += dx * k;
      this.y += dy * k;
    }
    // pop next to the leader once there is room (not while it slides down the goal pole or crawls through a tunnel)
    const busy = lead.state === 'goal' || lead.state === 'tunnel' || lead.state === 'rescue';
    if (b.t > 1 && dist < 0.9 && !busy && !w.boxHitsSolid(this.x, this.y, this.w, this.h)) this.popBubble();
  }

  popBubble() {
    this.state = 'normal';
    this.bubble = null;
    this.vx = 0;
    this.vy = -7 * this.world.gravityDir;
    this.onGround = false;
    this.jumpHeld = false;
    this.hurtTimer = 1.6;
    this.prevX = this.x;
    this.prevY = this.y;
    this.world.emit('bubblePop', { x: this.cx, y: this.cy, player: this.index });
  }

  /** Leaves the level (a late cat when the others finished it). */
  leave() {
    if (this.state === 'out') return;
    this.world.emit('poof', { x: this.cx, y: this.cy });
    this.state = 'out';
    this.visible = false;
    this.bubble = null;
    this.toBubble = false;
  }

  startRescue() {
    this.state = 'rescue';
    this.rescue = { t: 0, fromX: this.x, fromY: this.y };
    this.vx = 0;
    this.vy = 0;
    this.world.emit('bubble', { x: this.cx, y: this.cy });
  }

  updateRescue(dt) {
    const r = this.rescue;
    r.t += dt;
    const k = Math.min(1, r.t / 1.4);
    const e = k * k * (3 - 2 * k);
    this.x = r.fromX + (this.lastSafe.x - r.fromX) * e;
    this.y = r.fromY + (this.lastSafe.y - 1.2 - r.fromY) * e;
    if (k >= 1) {
      this.state = 'normal';
      this.rescue = null;
      this.vy = 0;
      this.hurtTimer = 1;
      this.world.emit('bubblePop', { x: this.cx, y: this.cy });
    }
  }
}
