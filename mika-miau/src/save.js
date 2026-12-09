// Persistent progress in localStorage (silently in-memory if storage is blocked).
import { LEVELS } from './levels.js';
import { defaultControls, normalizeControls } from './input.js';

const KEY = 'mikamiau.save.v1';

export function defaultSettings() {
  return {
    mode: '2d', // 2d | 3d
    style: 'realistic', // playful | realistic
    quality: 'high', // low | medium | high | ultra
    music: 0.6,
    sfx: 0.8,
    shake: true,
    touch: 'auto', // auto | on | off
    players: 1, // cats on one screen (1-4)
    controls: defaultControls(), // device and keys of each player
  };
}

export function defaultSave() {
  return {
    version: 1,
    lives: 5,
    coins: 0, // wallet for the shop
    lifeCoins: 0,
    power: 'small', // form carried between levels
    badge: 'doublejump',
    badgesOwned: ['doublejump', 'float'],
    startItem: null,
    levels: {}, // id -> { cleared, bigCoins: [bool,bool,bool], stoneWonder, stoneGoal, best }
    lastLevel: '1-1',
    settings: defaultSettings(),
    stats: { clears: 0, deaths: 0, playTime: 0 },
  };
}

function storage() {
  try {
    const s = window.localStorage;
    const probe = '__mm_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export class SaveStore {
  constructor() {
    this.store = storage();
    this.data = this.load();
  }

  load() {
    const base = defaultSave();
    if (!this.store) return base;
    try {
      const raw = this.store.getItem(KEY);
      if (!raw) return base;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return base;
      const merged = { ...base, ...d };
      merged.settings = { ...base.settings, ...(d.settings || {}) };
      if (!['low', 'medium', 'high', 'ultra'].includes(merged.settings.quality)) merged.settings.quality = 'high';
      const n = merged.settings.players | 0;
      merged.settings.players = n >= 1 && n <= 4 ? n : 1;
      merged.settings.controls = normalizeControls(merged.settings.controls);
      merged.stats = { ...base.stats, ...(d.stats || {}) };
      merged.levels = d.levels && typeof d.levels === 'object' ? d.levels : {};
      if (!Array.isArray(merged.badgesOwned)) merged.badgesOwned = base.badgesOwned;
      if (!Number.isFinite(merged.lives) || merged.lives < 1) merged.lives = 5;
      return merged;
    } catch {
      return base;
    }
  }

  save() {
    if (!this.store) return false;
    try {
      this.store.setItem(KEY, JSON.stringify(this.data));
      return true;
    } catch {
      return false;
    }
  }

  reset() {
    const settings = this.data.settings;
    this.data = defaultSave();
    this.data.settings = settings;
    this.save();
  }

  get persistent() {
    return !!this.store;
  }

  level(id) {
    return this.data.levels[id] || { cleared: false, bigCoins: [false, false, false], stoneWonder: false, stoneGoal: false, best: 0 };
  }

  isUnlocked(id) {
    const i = LEVELS.findIndex((l) => l.id === id);
    if (i <= 0) return true;
    return !!this.level(LEVELS[i - 1].id).cleared;
  }

  /** Merge the results of a cleared level into the save. */
  commitClear(id, session) {
    const prev = this.level(id);
    const big = [0, 1, 2].map((i) => !!(prev.bigCoins[i] || session.bigCoins[i]));
    this.data.levels[id] = {
      cleared: true,
      bigCoins: big,
      stoneWonder: prev.stoneWonder || !!session.stoneWonder,
      stoneGoal: true,
      best: Math.max(prev.best || 0, session.score),
    };
    this.data.stats.clears++;
    this.data.lastLevel = id;
    this.save();
  }

  totals() {
    let stones = 0;
    let big = 0;
    let cleared = 0;
    for (const l of LEVELS) {
      const s = this.level(l.id);
      if (s.cleared) cleared++;
      if (s.stoneGoal) stones++;
      if (s.stoneWonder) stones++;
      big += s.bigCoins.filter(Boolean).length;
    }
    // the boss level has no wonder effect, so it holds one stone less
    const maxStones = LEVELS.reduce((n, l) => n + (l.wonder ? 2 : 1), 0);
    return { stones, maxStones, big, maxBig: LEVELS.length * 3, cleared };
  }
}
