// Game wide constants: tiles, physics, badges, items and visual themes.

export const STEP = 1 / 60; // fixed simulation step in seconds
export const VIEW_TILES_H = 13.5; // visible tiles vertically (both renderers)

/** Tile codes stored in World.tiles */
export const T = {
  EMPTY: 0,
  GROUND: 1,
  STONE: 2,
  BOX: 3, // breakable cardboard box
  PAW: 4, // paw block with contents
  USED: 5, // emptied paw block
  SEMI: 6, // one way platform
  SPIKES: 7,
  WATER: 8,
  ICE: 9,
  HIDDEN: 10, // invisible paw block (solid only when hit from below)
  MULTI: 11, // box that gives several coins
};

export const SOLID = new Set([T.GROUND, T.STONE, T.BOX, T.PAW, T.USED, T.ICE, T.MULTI]);

/** Player movement tuning, units are tiles and seconds. */
export const PHYS = {
  walk: 5.6,
  run: 9.2,
  accGround: 40,
  accRun: 32,
  decGround: 34,
  turn: 78,
  accAir: 26,
  decAir: 5,
  iceAcc: 9,
  iceDec: 3.2,
  jump: 17.2,
  jumpRunBonus: 0.22,
  gHold: 40,
  gFall: 76,
  gRelease: 118,
  maxFall: 20,
  coyote: 0.1,
  buffer: 0.13,
  wallSlide: 3.6,
  wallJumpX: 8.6,
  wallJumpY: 16.2,
  poundSpeed: 24,
  stompBounce: 13,
  stompBounceHeld: 17.5,
  spring: 24,
  springHeld: 28.5,
};

export const SIZES = {
  small: { w: 0.7, h: 0.82 },
  big: { w: 0.78, h: 1.42 },
  crouchSmall: { w: 0.7, h: 0.6 },
  crouchBig: { w: 0.78, h: 0.92 },
  giant: { w: 1.7, h: 2.7 },
};

/** Badges (Abzeichen): one can be equipped per level. */
export const BADGES = [
  {
    id: 'doublejump',
    name: 'Doppelsprung',
    desc: 'Springe in der Luft ein zweites Mal.',
    price: 0,
  },
  {
    id: 'float',
    name: 'Schwebeschwanz',
    desc: 'Halte Springen, um langsam zu Boden zu schweben.',
    price: 0,
  },
  {
    id: 'cling',
    name: 'Krallengriff',
    desc: 'Halte dich an Wänden fest, ohne abzurutschen. Mit „Runter“ rutschst du langsam hinab.',
    price: 60,
  },
  {
    id: 'magnet',
    name: 'Münzmagnet',
    desc: 'Münzen in deiner Nähe fliegen von selbst zu dir.',
    price: 80,
  },
  {
    id: 'turbo',
    name: 'Turbopfoten',
    desc: 'Du rennst schneller und beschleunigst kräftiger.',
    price: 100,
  },
  {
    id: 'bubble',
    name: 'Rettungsblase',
    desc: 'Fällst du in einen Abgrund, rettet dich einmal pro Leben eine Blase.',
    price: 120,
  },
  {
    id: 'superjump',
    name: 'Supersprung',
    desc: 'Deine Sprünge sind deutlich höher.',
    price: 150,
  },
];

/** Shop offers on the world map (paid with coins). */
export const SHOP = [
  { id: 'life', name: 'Extra-Leben', desc: 'Ein zusätzliches Leben.', price: 50 },
  { id: 'start-fish', name: 'Start-Fisch', desc: 'Starte das nächste Level als große Mika.', price: 20 },
  { id: 'start-yarn', name: 'Start-Wollknäuel', desc: 'Starte das nächste Level mit Wollknäuel-Kraft.', price: 40 },
  { id: 'start-dandelion', name: 'Start-Pusteblume', desc: 'Starte das nächste Level mit Pusteblumen-Kraft.', price: 40 },
];

export const POWER_NAMES = {
  small: 'Klein',
  big: 'Groß',
  yarn: 'Wollknäuel',
  dandelion: 'Pusteblume',
};

export const WONDER_NAMES = {
  giant: 'Riesen-Mika!',
  moon: 'Mondschwerkraft!',
  flip: 'Kopfstand-Welt!',
  disco: 'Disco-Fieber!',
};

/**
 * Visual themes. Colors are used by the 2D renderer directly and by the 3D
 * renderer as material base colors.
 */
export const THEMES = {
  meadow: {
    name: 'Wiese',
    sky: ['#5fb8ff', '#a9dcff', '#e9f7ff'],
    skyReal: ['#4f8fd6', '#9cc8ec', '#e6f0f2'],
    sun: '#fff3b0',
    far: '#9cc3e6',
    mid: '#7fcf6a',
    near: '#57b24f',
    grass: '#6ad04b',
    grassDark: '#3f9a35',
    dirt: '#c9814a',
    dirtDark: '#9a5a30',
    stone: '#b9b2a6',
    semi: '#c58b52',
    ambient: 'pollen',
    music: 'meadow',
    fog: '#cfe6f5',
  },
  sky: {
    name: 'Wolken',
    sky: ['#4aa3ff', '#8fd0ff', '#fde9ff'],
    skyReal: ['#3b78c6', '#88b9e6', '#f2e2ea'],
    sun: '#fff8d0',
    far: '#ffffff',
    mid: '#e8f4ff',
    near: '#cfe7ff',
    grass: '#7ee070',
    grassDark: '#47a83e',
    dirt: '#d79a5e',
    dirtDark: '#a46a3a',
    stone: '#e8e2f5',
    semi: '#ffffff',
    ambient: 'feathers',
    music: 'sky',
    fog: '#e6f1fb',
  },
  cave: {
    name: 'Höhle',
    sky: ['#120f24', '#1f1940', '#30245a'],
    skyReal: ['#0b0a14', '#17142a', '#241d3b'],
    sun: null,
    far: '#2a2350',
    mid: '#3a2f66',
    near: '#4a3b7a',
    grass: '#5ad6c8',
    grassDark: '#2f8f8a',
    dirt: '#5b4c80',
    dirtDark: '#3b305a',
    stone: '#6f64a0',
    semi: '#8a6fd0',
    ambient: 'fireflies',
    music: 'cave',
    fog: '#1d1838',
  },
  night: {
    name: 'Nacht',
    sky: ['#0f1640', '#27306e', '#5a4a8c'],
    skyReal: ['#070b22', '#1a2150', '#3b3566'],
    sun: '#fff6d8',
    far: '#2b2f66',
    mid: '#363b7a',
    near: '#272a5a',
    grass: '#c45b4b',
    grassDark: '#8a3a32',
    dirt: '#6d5a7d',
    dirtDark: '#4a3b58',
    stone: '#8d86a8',
    semi: '#b07a52',
    ambient: 'stars',
    music: 'night',
    fog: '#1f2350',
  },
  snow: {
    name: 'Schnee',
    sky: ['#8ec5f0', '#cfe7fb', '#f7fbff'],
    skyReal: ['#6f9cc6', '#b8d3ea', '#eef3f7'],
    sun: '#ffffff',
    far: '#c9dcef',
    mid: '#e3eef9',
    near: '#b8cfe6',
    grass: '#f6fbff',
    grassDark: '#c8dcef',
    dirt: '#8c9bb3',
    dirtDark: '#64728a',
    stone: '#a9c3dc',
    semi: '#b98a5a',
    ambient: 'snow',
    music: 'snow',
    fog: '#e2ecf5',
  },
  factory: {
    name: 'Fabrik',
    sky: ['#3a1c3a', '#8a3b3b', '#f0a050'],
    skyReal: ['#2a1426', '#6e2e2e', '#d98a48'],
    sun: '#ffd27a',
    far: '#5a2a40',
    mid: '#4a2238',
    near: '#381a2c',
    grass: '#a8a8b8',
    grassDark: '#6a6a7a',
    dirt: '#5a4e5e',
    dirtDark: '#3e3442',
    stone: '#8a7f8c',
    semi: '#c9a24a',
    ambient: 'sparks',
    music: 'boss',
    fog: '#4a2a3a',
  },
};

export const CAT_COLORS = {
  fur: '#8f939f',
  furDark: '#6d717d',
  furLight: '#b3b7c2',
  stripe: '#5f6370',
  white: '#f7f4ee',
  pink: '#f3a3b5',
  eye: '#f6a531',
  pupil: '#231f28',
  nose: '#e8798f',
  ink: '#2a2433',
};

// Local multiplayer: up to four cats share one screen. Player 1 is Mika.
export const MAX_PLAYERS = 4;
export const PLAYER_LOOKS = [
  { name: 'Mika', color: 'grau', tag: '#3d9bff', pal: CAT_COLORS, toy: null, real: { Grey: '#8f939f', White: '#f4f1ec', Pink: '#f0a3b6' } },
  {
    name: 'Rudi', color: 'rot getigert', tag: '#ff5a48',
    pal: { ...CAT_COLORS, fur: '#e39a4f', furDark: '#c3742f', furLight: '#f4c184', stripe: '#b8632a', white: '#fbf2e4', eye: '#86c55a' },
    toy: '#ffb36b', real: { Grey: '#d98a3d', White: '#f8eee0', Pink: '#f0a3b6' },
  },
  {
    name: 'Luna', color: 'schwarz', tag: '#3cc85a',
    pal: { ...CAT_COLORS, fur: '#3e3c44', furDark: '#2a282f', furLight: '#5c5965', stripe: '#2f2d34', white: '#f4f1ec', eye: '#f2c94c' },
    toy: '#5a5866', real: { Grey: '#34323a', White: '#f2efe9', Pink: '#e892a8' },
  },
  {
    name: 'Flocke', color: 'cremeweiß', tag: '#ffc21e',
    pal: { ...CAT_COLORS, fur: '#efe3cb', furDark: '#d8c6a4', furLight: '#fbf5e8', stripe: '#dcc39c', white: '#ffffff', eye: '#5aa8e6' },
    toy: '#fff3dc', real: { Grey: '#eadcc0', White: '#ffffff', Pink: '#f3a6b8' },
  },
];
