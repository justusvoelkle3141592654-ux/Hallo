// Game controller: owns save data, audio, input, UI, the running world and the renderer.
import { STEP, THEMES, SHOP, BADGES } from './config.js';
import { LEVELS, levelById } from './levels.js';
import { World, emptyInput } from './world.js';
import { Renderer2D } from './render2d.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { SaveStore } from './save.js';
import { UI } from './ui.js';

const PRESS_KEYS = ['jump', 'run', 'down', 'up', 'pause'];
const START_ITEMS = { 'start-fish': 'big', 'start-yarn': 'yarn', 'start-dandelion': 'dandelion' };
const blankPressed = () => ({ jump: false, run: false, down: false, up: false, pause: false });

class Game {
  constructor() {
    this.save = new SaveStore();
    this.settings = this.save.data.settings;
    this.audio = new AudioEngine();
    this.audio.setVolume(this.settings.music, this.settings.sfx);
    this.input = new Input();
    this.input.enabled = false;
    this.input.configure(this.playerCount(), this.settings.controls);
    this.input.bindTouch(document.getElementById('touch'));
    this.view = document.getElementById('view');
    this.mode = 'boot'; // boot | title | map | play | results | gameover
    this.paused = false;
    this.world = null;
    this.session = null;
    this.levelDef = null;
    this.renderer = null;
    this.rendererToken = 0;
    this.acc = 0;
    this.last = performance.now();
    this.pending = [blankPressed()];
    this.demoInput = emptyInput();
    this.clearTimer = -1;
    this.busy = false;
    this.ui = new UI(this);
    this.frame = this.frame.bind(this);
    window.addEventListener('resize', () => this.onResize());
    document.addEventListener('visibilitychange', () => (document.hidden ? this.onHidden() : this.onVisible()));
  }

  async boot() {
    await this.ensureRenderer();
    this.openTitle();
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  // ---------------------------------------------------------------- renderer
  async ensureRenderer() {
    const want = this.settings.mode === '3d' ? '3d' : '2d';
    const opts = { style: this.settings.style, quality: this.settings.quality };
    if (this.renderer && this.renderer.kind === want) {
      this.renderer.setStyle(opts.style);
      this.renderer.setQuality(opts.quality);
      return;
    }
    const token = ++this.rendererToken;
    let r = null;
    if (want === '3d') {
      this.ui.loading(true, '3D-Welt wird geladen …');
      try {
        const mod = await import('./render3d.js');
        r = new mod.Renderer3D(this.view, opts);
        if (r.init) await r.init((k) => this.ui.loading(true, `3D-Welt wird geladen … ${Math.round(k * 100)} %`));
        // realistic look of the world on screen (or the title world)
        const theme = this.world ? this.world.theme : LEVELS[0].theme;
        if (r.prepare) await r.prepare(theme, (k) => this.ui.loading(true, `Landschaft wird geladen … ${Math.round(k * 100)} %`));
      } catch (err) {
        console.warn('3D-Ansicht nicht verfügbar:', err);
        if (r) {
          try {
            r.destroy();
          } catch {
            /* ignore */
          }
        }
        r = null;
        this.settings.mode = '2d';
        this.save.save();
        this.ui.syncSettings();
        this.ui.toast('3D ist auf diesem Gerät nicht verfügbar – es geht in 2D weiter.', 3600);
      }
      this.ui.loading(false);
      if (token !== this.rendererToken) {
        if (r) r.destroy();
        return;
      }
      if (!r && this.renderer && this.renderer.kind === '2d') return;
    }
    if (!r) r = new Renderer2D(this.view, opts);
    if (this.renderer) this.renderer.destroy();
    this.renderer = r;
    if (this.world) this.attachWorld();
  }

  attachWorld() {
    const r = this.renderer;
    const w = this.world;
    if (!r || !w) return;
    r.resize();
    const vs = r.viewSize();
    w.setViewSize(vs.w, vs.h);
    w.snapCamera();
    r.attach(w);
  }

  onResize() {
    if (!this.renderer) return;
    this.renderer.resize();
    if (this.world) {
      const vs = this.renderer.viewSize();
      this.world.setViewSize(vs.w, vs.h);
    }
  }

  // ---------------------------------------------------------------- screens
  openTitle() {
    this.mode = 'title';
    this.paused = false;
    this.input.enabled = false;
    this.session = null;
    this.levelDef = null;
    this.clearTimer = -1;
    const def = LEVELS[0];
    this.world = new World(def, this.newSession(def, true), { demo: true });
    for (const p of this.world.players) p.visible = false;
    this.attachWorld();
    this.ui.showBase('title');
    this.audio.setPaused(false);
    this.audio.playMusic('title');
  }

  openMap() {
    this.mode = 'map';
    this.paused = false;
    this.input.enabled = false;
    this.world = null;
    this.session = null;
    this.levelDef = null;
    this.clearTimer = -1;
    this.audio.setPaused(false);
    this.ui.showBase('map');
    this.audio.playMusic('title');
  }

  async goMap(walkTo = null) {
    if (this.busy) return;
    this.busy = true;
    await this.ui.fade(true);
    this.openMap();
    await this.ui.fade(false);
    this.busy = false;
    if (walkTo) {
      const i = LEVELS.findIndex((l) => l.id === walkTo);
      if (i >= 0) setTimeout(() => this.ui.selectLevel(i), 300);
    }
  }

  // ---------------------------------------------------------------- level flow
  newSession(def, demo = false) {
    const d = this.save.data;
    const lvl = this.save.level(def.id);
    const power = demo ? 'small' : d.power || 'small';
    return {
      levelId: def.id,
      lives: d.lives,
      coins: d.coins,
      coinsStart: d.coins,
      lifeCoins: d.lifeCoins || 0,
      score: 0,
      bigCoins: [false, false, false],
      savedBig: [...lvl.bigCoins],
      stoneWonder: false,
      stoneGoal: false,
      power,
      powerStart: power,
      badge: demo ? null : d.badge,
      bubbleUsed: false,
      checkpoint: null,
      cpSnap: null,
      settings: this.settings,
    };
  }

  async startLevel(id) {
    const def = levelById(id);
    if (!def || this.busy) return;
    this.busy = true;
    this.audio.unlock();
    this.audio.sfx('select');
    await this.ui.fade(true);
    const d = this.save.data;
    d.lastLevel = id;
    const s = this.newSession(def);
    if (d.startItem) {
      s.power = d.startItem;
      s.powerStart = d.startItem;
      d.startItem = null;
    }
    this.save.save();
    this.session = s;
    this.levelDef = def;
    await this.prepareTheme(def.theme);
    this.buildLevel();
    this.mode = 'play';
    this.paused = false;
    this.ui.showBase('play');
    this.ui.resetHud();
    this.activateInput();
    await this.ui.fade(false);
    this.busy = false;
    this.ui.banner(def.name, 'Level ' + def.id);
    this.audio.jingle('start', THEMES[def.theme].music);
  }

  /** Loads the realistic textures, plants and sky of a world theme (3D only) before its level starts. */
  async prepareTheme(theme) {
    const r = this.renderer;
    if (!r || !r.prepare || (r.prepared && r.prepared(theme))) return;
    this.ui.loading(true, 'Landschaft wird geladen …');
    await r.prepare(theme, (k) => this.ui.loading(true, `Landschaft wird geladen … ${Math.round(k * 100)} %`));
    this.ui.loading(false);
  }

  /** Number of cats in the next level (1 = alone, up to 4 on one screen). */
  playerCount() {
    const n = this.settings.players | 0;
    return n >= 1 && n <= 4 ? n : 1;
  }

  buildLevel() {
    this.world = new World(this.levelDef, this.session, { players: this.playerCount() });
    this.attachWorld();
    this.ui.clearLabels();
    this.starPrev = 0;
    this.deathHandled = false;
    this.clearTimer = -1;
    this.musicOverride = null;
    this.acc = 0;
  }

  activateInput() {
    const n = this.world ? this.world.players.length : this.playerCount();
    this.input.configure(n, this.settings.controls);
    this.input.enabled = true;
    this.input.clear();
    this.input.poll();
    this.pending = Array.from({ length: n }, blankPressed);
    this.acc = 0;
  }

  playLevelMusic() {
    const w = this.world;
    if (!w || this.mode !== 'play') return;
    if (w.players.some((p) => p.starTimer > 0)) return this.audio.playMusic('star');
    if (w.wonder.active) return this.audio.playMusic(w.wonder.type === 'disco' ? 'disco' : 'wonder');
    this.audio.playMusic(this.musicOverride || THEMES[w.theme].music);
  }

  onEvent(ev) {
    const s = this.session;
    switch (ev.type) {
      case 'checkpoint':
        s.cpSnap = { bigCoins: [...s.bigCoins], stoneWonder: s.stoneWonder, score: s.score };
        break;
      case 'wonderEnd':
        if (this.world.state === 'play') this.playLevelMusic();
        break;
      case 'bossDefeated':
        this.audio.stopMusic();
        break;
      case 'bossGone':
        this.musicOverride = 'title';
        this.playLevelMusic();
        break;
      case 'clear':
        this.onClear();
        break;
    }
  }

  afterStep() {
    const w = this.world;
    let star = 0;
    for (const p of w.players) star = Math.max(star, p.starTimer);
    if (this.starPrev > 0 && star <= 0 && w.state === 'play') this.playLevelMusic();
    this.starPrev = star;
    if (w.state === 'dead' && !this.deathHandled && w.stateT > 2.6) {
      this.deathHandled = true;
      this.onDeath();
    }
    if (this.clearTimer >= 0) {
      this.clearTimer -= STEP;
      if (this.clearTimer < 0) this.showResults();
    }
  }

  onClear() {
    const s = this.session;
    const def = this.levelDef;
    const d = this.save.data;
    const prev = this.save.level(def.id);
    const idx = LEVELS.indexOf(def);
    const next = LEVELS[idx + 1];
    const nextWasOpen = next ? this.save.isUnlocked(next.id) : true;
    d.coins = s.coins;
    d.lifeCoins = s.lifeCoins;
    d.lives = s.lives;
    d.power = this.world.players[0].form;
    this.save.commitClear(def.id, s);
    const allNow = LEVELS.every((l) => this.save.level(l.id).cleared);
    this.results = {
      id: def.id,
      name: def.name,
      wonder: !!def.wonder,
      coins: s.coins - s.coinsStart,
      big: [...s.bigCoins],
      savedBig: [...s.savedBig],
      stoneWonder: !!s.stoneWonder,
      stoneWonderBefore: !!prev.stoneWonder,
      stoneGoal: true,
      score: s.score,
      newBest: prev.cleared && s.score > (prev.best || 0),
      unlocked: next && !nextWasOpen ? next.id : null,
      allDone: allNow && !prev.cleared,
    };
    this.clearTimer = 1.2;
  }

  showResults() {
    this.mode = 'results';
    this.input.enabled = false;
    this.ui.showResults(this.results);
  }

  afterResults() {
    if (this.mode !== 'results') return;
    this.goMap(this.results.unlocked);
  }

  onDeath() {
    const s = this.session;
    const d = this.save.data;
    s.lives -= 1;
    d.stats.deaths++;
    d.coins = s.coins;
    d.lifeCoins = s.lifeCoins;
    d.power = 'small';
    if (s.lives <= 0) {
      d.lives = 5;
      this.save.save();
      this.mode = 'gameover';
      this.input.enabled = false;
      this.audio.jingle('gameover');
      this.ui.open('gameover');
      return;
    }
    d.lives = s.lives;
    this.save.save();
    this.respawn();
  }

  async respawn() {
    this.busy = true;
    await this.ui.fade(true);
    const s = this.session;
    const snap = s.cpSnap;
    s.bigCoins = snap ? [...snap.bigCoins] : [false, false, false];
    s.stoneWonder = snap ? snap.stoneWonder : false;
    s.score = snap ? snap.score : 0;
    s.power = 'small';
    s.bubbleUsed = false;
    this.buildLevel();
    this.ui.resetHud();
    this.activateInput();
    await this.ui.fade(false);
    this.busy = false;
    this.playLevelMusic();
  }

  afterGameOver() {
    if (this.mode !== 'gameover') return;
    this.goMap(null);
  }

  // ---------------------------------------------------------------- pause menu
  pause() {
    if (this.mode !== 'play' || this.paused || this.busy) return;
    const w = this.world;
    if (!w || w.state === 'dead' || w.state === 'clear') return;
    this.paused = true;
    this.input.enabled = false;
    this.input.clear();
    this.audio.setPaused(true);
    this.audio.sfx('pause');
    this.ui.open('pause');
  }

  resume() {
    if (!this.paused) return;
    this.ui.closeAll();
    this.paused = false;
    this.audio.setPaused(false);
    this.activateInput();
    this.ui.updateTouch();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  async restartFromMenu() {
    if (this.busy || !this.levelDef) return;
    this.busy = true;
    const old = this.session;
    const d = this.save.data;
    d.coins = old.coins;
    d.lifeCoins = old.lifeCoins;
    d.lives = old.lives;
    this.save.save();
    this.ui.closeAll();
    await this.ui.fade(true);
    this.paused = false;
    this.audio.setPaused(false);
    const s = this.newSession(this.levelDef);
    s.power = old.powerStart;
    s.powerStart = old.powerStart;
    this.session = s;
    this.buildLevel();
    this.ui.resetHud();
    this.ui.updateTouch();
    this.activateInput();
    await this.ui.fade(false);
    this.busy = false;
    this.audio.playMusic(THEMES[this.levelDef.theme].music, { restart: true });
  }

  quitToMap() {
    const s = this.session;
    if (s) {
      const d = this.save.data;
      d.coins = s.coins;
      d.lifeCoins = s.lifeCoins;
      d.lives = s.lives;
      this.save.save();
    }
    this.paused = false;
    this.audio.setPaused(false);
    this.goMap(null);
  }

  // ---------------------------------------------------------------- settings & shop
  setSetting(key, value) {
    const s = this.settings;
    if (key === 'players') value = Math.max(1, Math.min(4, Math.round(+value) || 1));
    if (s[key] === value) {
      this.ui.syncSettings();
      return;
    }
    s[key] = value;
    this.save.save();
    this.ui.syncSettings();
    switch (key) {
      case 'mode':
        this.ensureRenderer();
        break;
      case 'style':
        if (this.renderer) this.renderer.setStyle(value);
        this.ui.titleCat.style = value;
        break;
      case 'quality':
        if (this.renderer) this.renderer.setQuality(value);
        this.onResize();
        break;
      case 'music':
      case 'sfx':
        this.audio.setVolume(s.music, s.sfx);
        if (key === 'sfx') {
          const now = performance.now();
          if (!this.lastSfxTest || now - this.lastSfxTest > 180) {
            this.lastSfxTest = now;
            this.audio.sfx('coin');
          }
        }
        break;
      case 'touch':
        this.ui.updateTouch();
        break;
      case 'players':
        if (this.ui.top() === 'controls') this.ui.renderControls();
        if (this.mode === 'play') this.ui.toast('Die neue Spielerzahl gilt ab dem nächsten Levelstart.', 2600);
        break;
    }
  }

  buy(kind, id) {
    const d = this.save.data;
    let msg = '';
    if (kind === 'item') {
      const it = SHOP.find((x) => x.id === id);
      if (!it || d.coins < it.price) return;
      if (id === 'life') {
        if (d.lives >= 99) return;
        d.lives++;
        msg = 'Ein Leben mehr!';
      } else {
        if (d.startItem || !START_ITEMS[id]) return;
        d.startItem = START_ITEMS[id];
        msg = `${it.name} liegt fürs nächste Level bereit.`;
      }
      d.coins -= it.price;
    } else if (kind === 'badge') {
      const b = BADGES.find((x) => x.id === id);
      if (!b || d.badgesOwned.includes(id) || d.coins < b.price) return;
      d.coins -= b.price;
      d.badgesOwned.push(id);
      d.badge = id;
      msg = `Abzeichen „${b.name}“ gekauft und angelegt.`;
    }
    this.save.save();
    this.audio.sfx('coin');
    this.ui.renderShop();
    this.ui.toast(msg);
  }

  equipBadge(id) {
    this.save.data.badge = id;
    this.save.save();
  }

  resetSave() {
    this.save.reset();
    this.settings = this.save.data.settings;
    if (this.mode === 'map') this.ui.updateMap(true);
  }

  // ---------------------------------------------------------------- page visibility
  onHidden() {
    if (this.mode === 'play' && !this.paused) this.pause();
    this.audio.suspend();
  }

  onVisible() {
    this.audio.resume();
    this.last = performance.now();
  }

  // ---------------------------------------------------------------- main loop
  flushEvents(play) {
    const evs = this.world.events;
    if (!evs.length) return;
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      if (this.renderer) this.renderer.handleEvent(ev);
      if (play) {
        this.audio.handle(ev);
        this.ui.onEvent(ev);
        this.onEvent(ev);
      }
    }
    evs.length = 0;
  }

  frame(now) {
    requestAnimationFrame(this.frame);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    const w = this.world;
    let alpha = 1;
    if (this.mode === 'play' && w && !this.paused) {
      const states = this.input.poll();
      const pend = this.pending;
      let pause = false;
      for (let i = 0; i < states.length; i++) {
        if (!pend[i]) pend[i] = blankPressed();
        for (const k of PRESS_KEYS) if (states[i].pressed[k]) pend[i][k] = true;
        if (pend[i].pause) {
          pend[i].pause = false;
          pause = true;
        }
      }
      if (pause) this.pause();
      if (!this.paused) {
        this.acc += dt;
        let n = 0;
        while (this.acc >= STEP && n < 6) {
          const si = states.map((inp, i) => ({ left: inp.left, right: inp.right, up: inp.up, down: inp.down, jump: inp.jump, run: inp.run, pressed: pend[i] }));
          w.update(STEP, si);
          for (let i = 0; i < pend.length; i++) pend[i] = blankPressed();
          this.flushEvents(true);
          this.acc -= STEP;
          n++;
          this.afterStep();
          if (this.world !== w || this.mode !== 'play' || this.paused) break;
        }
        if (n >= 6) this.acc = 0;
        alpha = Math.min(1, this.acc / STEP);
        this.save.data.stats.playTime += dt;
      }
    } else if (this.mode === 'title' && w) {
      this.acc += dt;
      let n = 0;
      while (this.acc >= STEP && n < 4) {
        w.update(STEP, this.demoInput);
        this.flushEvents(false);
        this.acc -= STEP;
        n++;
      }
      if (n >= 4) this.acc = 0;
      alpha = Math.min(1, this.acc / STEP);
    }
    if (this.mode !== 'play' || this.paused) this.ui.pad(this.input.menuPad());
    if (this.renderer && this.world && this.mode !== 'map') {
      const frozen = this.paused || this.mode === 'results' || this.mode === 'gameover';
      this.renderer.render(alpha, frozen ? 0 : dt);
    }
    this.ui.frame(dt);
  }
}

function fatal(err) {
  console.error(err);
  const box = document.getElementById('loading');
  if (!box) return;
  box.classList.remove('hidden');
  const p = document.getElementById('loading-text');
  if (p) p.textContent = 'Das Spiel konnte nicht starten. Bitte lade die Seite neu oder versuche einen anderen Browser.';
  const sp = box.querySelector('.spinner');
  if (sp) sp.remove();
}

try {
  const game = new Game();
  window.mikaGame = game;
  game.boot().catch(fatal);
} catch (err) {
  fatal(err);
}
