// three.js renderer: draws the same World as a 2.5D diorama with real 3D models.
// Playful style: cel-shaded Kenney models. Realistic style: PBR lighting, shadows,
// bloom and the Quaternius / Polyfork models. Same API as Renderer2D.
import * as THREE from '../vendor/three.bundle.min.js';
import { T, THEMES, VIEW_TILES_H, SOLID, PLAYER_LOOKS } from './config.js';
import { TileArt } from './art2d/tiles.js';
import { lerp, damp, clamp, hash2, shade } from './util.js';
import { RealScenery } from './real/scenery.js';

const MODEL_DIR = new URL('../assets/models/', import.meta.url).href;
// A hosting page may serve the models from other addresses: window.MIKA_MODEL_URLS maps
// 'folder/file.glb' to a url. Without it the models load from assets/models/.
function modelUrl(file) {
  const map = globalThis.MIKA_MODEL_URLS;
  return (map && map[file]) || MODEL_DIR + file;
}
const FILES = {
  catToy: 'kenney-cube-pets/animal-cat.glb',
  dogToy: 'kenney-cube-pets/animal-dog.glb',
  fishToy: 'kenney-cube-pets/animal-fish.glb',
  parrotToy: 'kenney-cube-pets/animal-parrot.glb',
  chickToy: 'kenney-cube-pets/animal-chick.glb',
  catReal: 'quaternius/cat.glb',
  dogReal: 'quaternius/dog.glb',
  coinToy: 'kenney-platformer/coin-gold.glb',
  coinReal: 'polyfork/gold-coin-29afc1.glb',
  heart: 'kenney-platformer/heart.glb',
  jewel: 'kenney-platformer/jewel.glb',
  star: 'kenney-platformer/star.glb',
  flag: 'kenney-platformer/flag.glb',
  spring: 'kenney-platformer/spring.glb',
  crate: 'kenney-platformer/crate.glb',
  cardboard: 'polyfork/cardboard-delivery-box-59cc68.glb',
  sign: 'kenney-platformer/sign.glb',
  chest: 'kenney-platformer/chest.glb',
  saw: 'kenney-platformer/saw.glb',
  spikeBlock: 'kenney-platformer/spike-block.glb',
  dandelion: 'polyfork/dandelion-ff19ee.glb',
  milk: 'polyfork/milk-churn-895735.glb',
  house: 'polyfork/backyard-doghouse-50a492.glb',
  tree: 'kenney-platformer/tree.glb',
  treePine: 'kenney-platformer/tree-pine.glb',
  treeSnow: 'kenney-platformer/tree-snow.glb',
  treePineSnow: 'kenney-platformer/tree-pine-snow.glb',
  flowers: 'kenney-platformer/flowers.glb',
  flowersTall: 'kenney-platformer/flowers-tall.glb',
  grass: 'kenney-platformer/grass.glb',
  hedge: 'kenney-platformer/hedge.glb',
  mushrooms: 'kenney-platformer/mushrooms.glb',
  rocks: 'kenney-platformer/rocks.glb',
  stones: 'kenney-platformer/stones.glb',
  fence: 'kenney-platformer/fence-straight.glb',
  appleTree: 'polyfork/apple-tree-ef0ba0.glb',
  plumTree: 'polyfork/plum-tree-565179.glb',
  cherryTree: 'polyfork/cherry-blossom-tree-3f7ab7.glb',
  mapleTree: 'polyfork/maple-tree-65fa12.glb',
  pineReal: 'polyfork/pine-tree-3ea075.glb',
  roundBush: 'polyfork/round-bush-cd2ac0.glb',
  berryBush: 'polyfork/berry-bush-ee4812.glb',
  sunflower: 'polyfork/sunflower-80ce15.glb',
  wildflower: 'polyfork/wildflower-68d3a1.glb',
  stump: 'polyfork/tree-stump-00f3bf.glb',
  fenceReal: 'polyfork/wooden-fence-section-d72055.glb',
  birdhouse: 'polyfork/birdhouse-post-66d6c1.glb',
  glowShroom: 'polyfork/glowing-bonnet-mushroom-13f518.glb',
  mushroomRed: 'polyfork/mushroom-679e55.glb',
  mushroomCluster: 'polyfork/mushroom-cluster-18dc1d.glb',
  streetLamp: 'polyfork/street-lamp-136745.glb',
  lantern: 'polyfork/cemetery-lantern-post-fed352.glb',
  pumpkin: 'polyfork/pumpkin-5f977e.glb',
  jackolantern: 'polyfork/jack-o-lantern-0b1ddb.glb',
  balloon: 'polyfork/hot-air-balloon-a2a511.glb',
  basket: 'polyfork/woven-storage-basket-983d80.glb',
  cushion: 'polyfork/cushion-121479.glb',
  trampoline: 'polyfork/backyard-trampoline-2779ec.glb',
  // Poly Haven (CC0), reduced with gltf-transform: used by the realistic look
  phBarrel: 'polyhaven/Barrel_01.glb',
  phBarrel3: 'polyhaven/barrel_03.glb',
  phCrate: 'polyhaven/wooden_crate_01.glb',
  phLamp: 'polyhaven/street_lamp_01.glb',
  phTrash: 'polyhaven/metal_trash_can.glb',
  phRocks1: 'polyhaven/rock_moss_set_01.glb',
  phRocks2: 'polyhaven/rock_moss_set_02.glb',
  phBoulder: 'polyhaven/namaqualand_boulder_02.glb',
};

// Graphics presets: pixel ratio limit, shadow map size (0 = off), bloom, plant density,
// texture filtering and landscape grid step.
const QUALITY = {
  low: { dpr: 1, shadow: 0, bloom: false, plants: 0.4, aniso: 2, land: 3 },
  medium: { dpr: 1.25, shadow: 1024, bloom: false, plants: 0.7, aniso: 4, land: 2 },
  high: { dpr: 1.75, shadow: 2048, bloom: true, plants: 1, aniso: 8, land: 1.5 },
  ultra: { dpr: 2.5, shadow: 4096, bloom: true, plants: 1.4, aniso: 16, land: 1 },
};
const realScenes = new Map();

const ZF = 0.55; // front face of the terrain (the play plane is z = 0)
const ZB = -2.6; // back face of the terrain
const CHUNK = 16;
const FOV = 32;
const ELEV = 2.4;
const GIANT_SCALE = 2.7 / 1.42;
const DYNAMIC = new Set([T.BOX, T.PAW, T.USED, T.MULTI]);
const STATIC_SOLID = new Set([T.GROUND, T.STONE, T.ICE]);
const TERRAIN = new Set([T.GROUND, T.STONE, T.ICE, T.SEMI, T.SPIKES, T.WATER]);
const MAX_PARTICLES = 500;

// Per theme lighting: hemisphere sky/ground/intensity, sun color/intensity, sun direction.
const ENV = {
  meadow: { hemi: ['#d8ecff', '#6b8f4e', 1.05], sun: ['#fff1d6', 2.6], dir: [-0.6, 1, 0.4], real: 0.8 },
  sky: { hemi: ['#e8f2ff', '#a6bcdc', 1.15], sun: ['#fff6e6', 2.4], dir: [-0.5, 1, 0.4], real: 0.65 },
  cave: { hemi: ['#7a68c8', '#1c1430', 0.8], sun: ['#b0a0ff', 0.8], dir: [0.3, 1, 0.45], real: 1 },
  night: { hemi: ['#6070c0', '#1c1838', 0.75], sun: ['#c0ccff', 1.1], dir: [0.5, 1, 0.45], real: 1 },
  snow: { hemi: ['#eef6ff', '#90a8c0', 1.2], sun: ['#ffffff', 2.2], dir: [-0.6, 1, 0.4], real: 0.55 },
  factory: { hemi: ['#ffb27a', '#3a1c28', 0.9], sun: ['#ffb066', 2.1], dir: [0.6, 0.85, 0.4], real: 1 },
};

// ------------------------------------------------------------------ asset loading
const ASSETS = {};
let assetPromise = null;
function loadAssets(onProgress) {
  if (assetPromise) return assetPromise;
  const loader = new THREE.GLTFLoader();
  // Decode embedded textures through <img> elements (as three.js does on Safari) instead of
  // fetch(blob:), which pages with a strict content security policy may refuse.
  loader.register((parser) => {
    parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
    return { name: 'mika_image_textures' };
  });
  const keys = Object.keys(FILES);
  let done = 0;
  assetPromise = Promise.all(
    keys.map((k) =>
      loader
        .loadAsync(modelUrl(FILES[k]))
        .then((g) => {
          ASSETS[k] = g;
        })
        .catch((err) => console.warn('3D-Modell konnte nicht geladen werden:', FILES[k], err && err.message))
        .finally(() => {
          done++;
          if (onProgress) onProgress(done / keys.length);
        }),
    ),
  );
  return assetPromise;
}

// ------------------------------------------------------------------ small helpers
/** Well mixed integer hash to [0,1) for decoration placement. */
function hrand(x, y, s = 0) {
  let h = Math.imul((x | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(((y | 0) + 0x632be5ab) | 0, 0xc2b2ae35) ^ Math.imul((s | 0) + 1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function canvasTexture(canvas, repeat = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function cropSprite(src, m, size) {
  const c = makeCanvas(size, size);
  c.getContext('2d').drawImage(src, m, m, size, size, 0, 0, size, size);
  return c;
}

function gradientCanvas(stops) {
  const c = makeCanvas(4, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  return c;
}

function glowCanvas(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.55)'));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

function stripeCanvas(a, b, n = 8, vertical = false) {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = b;
  for (let i = 0; i < n; i += 2) {
    if (vertical) ctx.fillRect((i * 64) / n, 0, 64 / n, 64);
    else ctx.fillRect(0, (i * 64) / n, 64, 64 / n);
  }
  return c;
}

function speckleCanvas(base, dark, light, seed, size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const x = hrand(i, seed) * size;
    const y = hrand(i, seed + 7) * size;
    const r = 0.6 + hrand(i, seed + 3) * 1.8;
    ctx.fillStyle = hrand(i, seed + 5) > 0.35 ? dark : light;
    ctx.globalAlpha = 0.25 + hrand(i, seed + 9) * 0.35;
    ctx.fillRect(x, y, r, r * 2.2);
  }
  ctx.globalAlpha = 1;
  return c;
}

/** Square wood texture: one plank per tile, grain along x. */
function woodCanvas(base, seed) {
  const S = 64;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 22; i++) {
    const y = hrand(i, seed) * S;
    ctx.strokeStyle = hrand(i, seed + 1) > 0.5 ? 'rgba(60,30,10,0.22)' : 'rgba(255,230,190,0.18)';
    ctx.lineWidth = 0.6 + hrand(i, seed + 2) * 1.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= S; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.15 + i) * 1.2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(50,25,10,0.45)';
  ctx.fillRect(0, 0, 2, S);
  ctx.fillStyle = 'rgba(40,40,40,0.55)';
  for (const y of [S * 0.25, S * 0.75]) {
    ctx.beginPath();
    ctx.arc(6, y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function hazardCanvas() {
  const S = 64;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2c230';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#2a2433';
  for (let i = -S; i < S * 2; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 8, 0);
    ctx.lineTo(i + 8 - S, S);
    ctx.lineTo(i - S, S);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

/** Face of the big paw coin: pink disc with a white paw print. */
function pawCoinCanvas() {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S * 0.4, S * 0.35, S * 0.05, S / 2, S / 2, S / 2);
  g.addColorStop(0, '#ffd1ea');
  g.addColorStop(0.55, '#ff7fbf');
  g.addColorStop(1, '#c93f86');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = S * 0.04;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  const pad = (x, y, rx, ry, rot = 0) => {
    ctx.beginPath();
    ctx.ellipse(S * x, S * y, S * rx, S * ry, rot, 0, Math.PI * 2);
    ctx.fill();
  };
  pad(0.5, 0.6, 0.15, 0.12);
  pad(0.33, 0.43, 0.055, 0.075, -0.3);
  pad(0.43, 0.35, 0.055, 0.075, -0.1);
  pad(0.57, 0.35, 0.055, 0.075, 0.1);
  pad(0.67, 0.43, 0.055, 0.075, 0.3);
  return c;
}

function vignetteCanvas() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 70, 128, 128, 182);
  g.addColorStop(0, 'rgba(180,90,255,0)');
  g.addColorStop(1, 'rgba(150,60,220,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return c;
}

function blobCanvas() {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

function windowsCanvas(seed) {
  const c = makeCanvas(64, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a2d5a';
  ctx.fillRect(0, 0, 64, 128);
  for (let y = 6; y < 124; y += 14) {
    for (let x = 6; x < 60; x += 14) {
      const lit = hrand(x + seed, y) > 0.55;
      ctx.fillStyle = lit ? '#ffd86b' : '#1c1f44';
      ctx.fillRect(x, y, 8, 9);
    }
  }
  return c;
}

function boneKey(sk) {
  return sk.bones.map((b) => b.uuid).join(',') + '|' + sk.boneInverses.map((m) => m.elements.map((v) => v.toFixed(3)).join(',')).join(';');
}

/**
 * Some models consist of dozens of skinned parts. Merge parts that share material,
 * bind matrix and bones into one mesh each (fewer draw calls, one bone texture).
 * Returns the merged geometries so their owner can dispose them later.
 */
function mergeSkinned(root) {
  const groups = new Map();
  root.traverse((n) => {
    if (!n.isSkinnedMesh || Array.isArray(n.material)) return;
    const key = n.material.uuid + '|' + n.bindMatrix.elements.map((v) => v.toFixed(4)).join(',') + '|' + boneKey(n.skeleton);
    let list = groups.get(key);
    if (!list) groups.set(key, (list = []));
    list.push(n);
  });
  const made = [];
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    let merged = null;
    try {
      merged = THREE.mergeGeometries(list.map((m) => m.geometry), false);
    } catch {
      merged = null;
    }
    if (!merged) continue;
    const first = list[0];
    const mesh = new THREE.SkinnedMesh(merged, first.material);
    mesh.name = first.name;
    mesh.position.copy(first.position);
    mesh.quaternion.copy(first.quaternion);
    mesh.scale.copy(first.scale);
    first.parent.add(mesh);
    mesh.bind(first.skeleton, first.bindMatrix.clone());
    for (const m of list) m.parent.remove(m);
    made.push(merged);
  }
  return made;
}

/** After cloning, let all skinned parts with identical bones use one skeleton (one bone texture). */
function shareSkeleton(root) {
  const seen = new Map();
  root.traverse((n) => {
    if (!n.isSkinnedMesh) return;
    const key = boneKey(n.skeleton);
    const shared = seen.get(key);
    if (!shared) seen.set(key, n.skeleton);
    else if (shared !== n.skeleton) n.bind(shared, n.bindMatrix.clone());
  });
}

/** Free GPU memory held by an object that is leaving the scene. */
function disposeObject(obj) {
  obj.traverse((n) => {
    if (n.isSkinnedMesh && n.skeleton) n.skeleton.dispose();
    if ((n.isMesh || n.isPoints) && n.geometry && n.geometry.userData.own) n.geometry.dispose();
  });
}

/** Collects quads into one BufferGeometry (world space UVs or per face UVs). */
class GeoBuilder {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.i = [];
    this.c = 0;
  }
  quad(a, b, c, d, nx, ny, nz, uv) {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let k = 0; k < 4; k++) this.n.push(nx, ny, nz);
    this.u.push(...uv);
    const o = this.c;
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    this.c += 4;
  }
  /** Box from (x0,y0,z0) to (x1,y1,z1). f = {front,back,top,bottom,left,right}. s = world UV scale, 0 = per face 0..1. */
  box(x0, y0, z0, x1, y1, z1, f, s = 0) {
    const U = (u, v) => (s ? [u / s, v / s] : null);
    if (f.front) {
      const uv = s ? [...U(x0, y0), ...U(x1, y0), ...U(x1, y1), ...U(x0, y1)] : [0, 0, 1, 0, 1, 1, 0, 1];
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, uv);
    }
    if (f.back) {
      const uv = s ? [...U(-x1, y0), ...U(-x0, y0), ...U(-x0, y1), ...U(-x1, y1)] : [0, 0, 1, 0, 1, 1, 0, 1];
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, uv);
    }
    if (f.top) {
      const uv = s ? [...U(x0, z1), ...U(x1, z1), ...U(x1, z0), ...U(x0, z0)] : [0, 0, 1, 0, 1, 1, 0, 1];
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, uv);
    }
    if (f.bottom) {
      const uv = s ? [...U(x0, z0), ...U(x1, z0), ...U(x1, z1), ...U(x0, z1)] : [0, 0, 1, 0, 1, 1, 0, 1];
      this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, uv);
    }
    if (f.right) {
      const uv = s ? [...U(z1, y0), ...U(z0, y0), ...U(z0, y1), ...U(z1, y1)] : [0, 0, 1, 0, 1, 1, 0, 1];
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, uv);
    }
    if (f.left) {
      const uv = s ? [...U(z0, y0), ...U(z1, y0), ...U(z1, y1), ...U(z0, y1)] : [0, 0, 1, 0, 1, 1, 0, 1];
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, uv);
    }
  }
  build() {
    if (!this.c) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// ------------------------------------------------------------------ renderer
export class Renderer3D {
  constructor(container, opts = {}) {
    this.kind = '3d';
    this.container = container;
    this.style = opts.style || 'playful';
    this.quality = QUALITY[opts.quality] ? opts.quality : 'high';
    this.qual = QUALITY[this.quality];
    this.dprScale = 1; // automatic resolution: lowered when frames take too long
    this.perf = { ema: 1 / 60, slow: 0, fast: 0 };
    this.msaa = true;
    this.envMaps = new Map();
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
    r.domElement.className = 'game-canvas';
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(r.domElement);
    this.renderer = r;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 600);
    this.scene.add(this.camera);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.world = null;
    this.time = 0;
    this.vw = VIEW_TILES_H * 16 / 9;
    this.vh = VIEW_TILES_H;
    this.cssW = 1;
    this.cssH = 1;
    this.flipK = 0;
    this.wk = 0;
    this.flash = 0;
    this.flashColor = new THREE.Color('#ffffff');
    this.views = new Map();
    this.blocks = new Map();
    this.chunks = [];
    this.fx = [];
    this.disposables = [];
    this.levelTrash = [];
    this.matCache = new Map();
    this.texCache = new Map();
    this.prefabs = new Map();
    this.toonRamp = this.makeRamp();
    this.glowTex = this.track(canvasTexture(glowCanvas()));
    this.blobTex = this.track(canvasTexture(blobCanvas()));
    this._v = new THREE.Vector3();
    this._c = new THREE.Color();
    this.initFlash();
    this.initWonderFx();
    this.initParticles();
    this.applyQuality();
    this.resize();
  }

  get real() {
    return this.style === 'realistic';
  }

  async init(onProgress) {
    await loadAssets(onProgress);
  }

  get aniso() {
    return Math.min(this.qual.aniso, this.renderer.capabilities.getMaxAnisotropy());
  }

  /** Loads the realistic look of a world theme before its level is shown (no-op for the playful style). */
  async prepare(theme, onProgress) {
    if (!this.real || !theme) return;
    let rs = realScenes.get(theme);
    if (!rs) {
      rs = new RealScenery(theme);
      realScenes.set(theme, rs);
    }
    try {
      await rs.load(this.aniso, onProgress);
    } catch (err) {
      console.warn('Realistische Welt konnte nicht geladen werden:', theme, err && err.message);
    }
  }

  /** True when a level of this theme can be shown with its full look right away. */
  prepared(theme) {
    const rs = realScenes.get(theme);
    return !this.real || !!(rs && rs.ready);
  }

  /** Lighting from the sky panorama, prefiltered once per theme. */
  envMap(rs) {
    if (!rs.sky || !rs.sky.env) return null;
    let t = this.envMaps.get(rs.theme);
    if (!t) {
      const pm = new THREE.PMREMGenerator(this.renderer);
      t = this.track(pm.fromEquirectangular(rs.sky.env).texture);
      pm.dispose();
      this.envMaps.set(rs.theme, t);
    }
    return t;
  }

  track(o) {
    this.disposables.push(o);
    return o;
  }

  /** Resources that belong to the current level only (freed in clearLevel). */
  trackLevel(o) {
    this.levelTrash.push(o);
    return o;
  }

  makeRamp() {
    const data = new Uint8Array([80, 150, 215, 255]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return this.track(tex);
  }

  // ---------------------------------------------------------------- settings
  setStyle(style) {
    if (style === this.style) return;
    this.style = style;
    this.clearMaterialCaches();
    if (this.world) this.build();
    this.applyQuality();
  }

  setQuality(q) {
    if (!QUALITY[q] || q === this.quality) return;
    this.quality = q;
    this.qual = QUALITY[q];
    this.dprScale = 1;
    this.applyQuality();
    this.resize();
    if (this.world) this.build();
  }

  applyQuality() {
    const r = this.renderer;
    const q = this.qual;
    r.shadowMap.enabled = q.shadow > 0;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = this.real ? THREE.NeutralToneMapping : THREE.NoToneMapping;
    r.toneMappingExposure = 1;
    if (this.composer && this.composer.dispose) this.composer.dispose();
    this.composer = null;
    this.msaa = true;
    if (q.bloom && this.real) {
      try {
        // multisampled target keeps anti-aliasing (and soft plant edges) with post processing
        const size = r.getDrawingBufferSize(new THREE.Vector2());
        const target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: THREE.HalfFloatType, samples: 4 });
        const c = new THREE.EffectComposer(r, target);
        c.addPass(new THREE.RenderPass(this.scene, this.camera));
        this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.25, 1.15);
        c.addPass(this.bloom);
        c.addPass(new THREE.OutputPass());
        this.composer = c;
      } catch (err) {
        console.warn('Bloom nicht verfügbar', err);
        this.composer = null;
      }
    }
  }

  clearMaterialCaches() {
    for (const m of this.matCache.values()) m.dispose();
    this.matCache.clear();
    for (const p of this.prefabs.values()) for (const g of p.userData.geos || []) g.dispose();
    this.prefabs.clear();
  }

  // ---------------------------------------------------------------- layout
  resize() {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(64, Math.round(rect.width));
    const h = Math.max(64, Math.round(rect.height));
    const dpr = Math.max(0.5, Math.min(window.devicePixelRatio || 1, this.qual.dpr) * this.dprScale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    if (this.composer) this.composer.setSize(w, h);
    this.cssW = w;
    this.cssH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.vh = VIEW_TILES_H;
    this.vw = VIEW_TILES_H * (w / h);
    this.dist = this.vh / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    this.layoutFlash();
  }

  viewSize() {
    return { w: this.vw, h: this.vh };
  }

  worldToScreen(x, y) {
    const v = this._v.set(x, -y, 0).applyMatrix4(this.root.matrixWorld).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.cssW, y: ((1 - v.y) / 2) * this.cssH };
  }

  // ---------------------------------------------------------------- materials
  /** Style dependent material, cached. o: { rough, metal, emissive, ei, map, transparent, opacity, side, flat } */
  mat(color, o = {}) {
    const key = color + JSON.stringify({ ...o, map: o.map ? o.map.uuid : 0 });
    let m = this.matCache.get(key);
    if (m) return m;
    const common = {
      color: new THREE.Color(color),
      map: o.map || null,
      transparent: !!o.transparent,
      opacity: o.opacity ?? 1,
      side: o.side ?? THREE.FrontSide,
    };
    if (o.basic) m = new THREE.MeshBasicMaterial({ ...common, toneMapped: false });
    else if (this.real) {
      m = new THREE.MeshStandardMaterial({
        ...common,
        roughness: o.rough ?? 0.82,
        metalness: o.metal ?? 0,
        flatShading: !!o.flat,
        emissive: new THREE.Color(o.emissive || '#000000'),
        emissiveIntensity: o.ei ?? 1,
      });
    } else {
      m = new THREE.MeshToonMaterial({
        ...common,
        gradientMap: this.toonRamp,
        emissive: new THREE.Color(o.emissive || '#000000'),
        emissiveIntensity: o.ei ?? 1,
      });
    }
    if (o.transparent) m.depthWrite = o.depthWrite ?? false;
    this.matCache.set(key, m);
    return m;
  }

  /** Convert a loaded model material to the current style (cached per source material). */
  styleMaterial(src, colorOverride) {
    const key = 'gltf:' + src.uuid + ':' + (colorOverride || '');
    let m = this.matCache.get(key);
    if (m) return m;
    const color = colorOverride ? new THREE.Color(colorOverride) : src.color ? src.color.clone() : new THREE.Color('#ffffff');
    if (this.real && src.transmission > 0) {
      // glass: a light, slightly glowing transparent material instead of the costly transmission pass
      m = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffc878', emissiveIntensity: 0.9, roughness: 0.08, transparent: true, opacity: 0.55, depthWrite: false });
    } else if (this.real) {
      m = src.clone();
      if (colorOverride) m.color = color;
      if (m.roughness !== undefined) m.roughness = Math.max(0.45, m.roughness);
      m.envMapIntensity = 0.9;
    } else {
      m = new THREE.MeshToonMaterial({
        color,
        map: src.map || null,
        gradientMap: this.toonRamp,
        transparent: src.transparent,
        opacity: src.opacity,
        side: src.side,
        vertexColors: src.vertexColors,
      });
      if (src.emissive) {
        m.emissive = src.emissive.clone();
        m.emissiveMap = src.emissiveMap || null;
      }
    }
    this.matCache.set(key, m);
    return m;
  }

  // ---------------------------------------------------------------- prefabs (normalised model templates)
  /**
   * Template of a loaded model. o: { h | w | l (target height, max width, x length), center, colors{name:color}, tint, shadow }
   * The template's origin is the bottom centre (or the centre with o.center).
   */
  prefab(key, o = {}) {
    const id = key + '|' + JSON.stringify(o) + '|' + this.style;
    const cached = this.prefabs.get(id);
    if (cached) return cached;
    const g = ASSETS[key];
    let inner;
    let geos = [];
    if (g) {
      const skinned = !!g.scene.getObjectByProperty('isSkinnedMesh', true);
      inner = skinned ? THREE.cloneSkinned(g.scene) : g.scene.clone(true);
      if (skinned) geos = mergeSkinned(inner);
      // model sets: keep only the named top level parts (o.nodes)
      if (o.nodes) for (const c of [...inner.children]) if (!o.nodes.includes(c.name)) inner.remove(c);
    } else {
      inner = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), this.mat('#ff66cc'));
    }
    inner.traverse((n) => {
      if (!n.isMesh) return;
      const conv = (m) => {
        const named = o.colors && m.name && o.colors[m.name];
        return this.styleMaterial(m, named || o.tint);
      };
      n.material = Array.isArray(n.material) ? n.material.map(conv) : conv(n.material);
      n.castShadow = o.shadow !== false;
      n.receiveShadow = true;
      if (n.isSkinnedMesh) n.frustumCulled = false;
    });
    inner.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    let s = 1;
    if (o.h) s = o.h / Math.max(size.y, 1e-4);
    else if (o.w) s = o.w / Math.max(size.x, size.z, 1e-4);
    else if (o.l) s = o.l / Math.max(size.x, size.z, 1e-4);
    inner.position.set(-c.x, o.center ? -c.y : -box.min.y, -c.z);
    const scaler = new THREE.Group();
    scaler.scale.setScalar(s);
    if (o.sx) scaler.scale.x *= o.sx;
    if (o.sy) scaler.scale.y *= o.sy;
    if (o.sz) scaler.scale.z *= o.sz;
    scaler.add(inner);
    const wrap = new THREE.Group();
    wrap.add(scaler);
    wrap.userData.size = size.clone().multiplyScalar(s);
    wrap.userData.anims = g ? g.animations : [];
    wrap.userData.geos = geos;
    this.prefabs.set(id, wrap);
    return wrap;
  }

  instance(key, o = {}) {
    const tpl = this.prefab(key, o);
    const skinned = !!tpl.getObjectByProperty('isSkinnedMesh', true);
    const inst = skinned ? THREE.cloneSkinned(tpl) : tpl.clone(true);
    if (skinned) shareSkeleton(inst);
    inst.userData.size = tpl.userData.size;
    inst.userData.anims = tpl.userData.anims;
    return inst;
  }

  /** Give an instance its own materials (for tints, emissive effects or fading). */
  ownMaterials(obj) {
    const list = [];
    obj.traverse((n) => {
      if (!n.isMesh) return;
      if (Array.isArray(n.material)) n.material = n.material.map((m) => m.clone());
      else n.material = n.material.clone();
      (Array.isArray(n.material) ? n.material : [n.material]).forEach((m) => {
        list.push(m);
        this.trackLevel(m);
      });
    });
    return list;
  }

  // ---------------------------------------------------------------- world setup
  attach(world) {
    this.world = world;
    this.flipK = world.gravityDir < 0 ? 1 : 0;
    this.wk = world.wonder.active ? 1 : 0;
    this.build();
  }

  clearLevel() {
    const old = this.root;
    old.remove(this.particles);
    this.scene.remove(old);
    disposeObject(old);
    for (const o of this.levelTrash) o.dispose();
    this.levelTrash = [];
    this.views.clear();
    this.blocks.clear();
    this.chunks = [];
    this.fx = [];
    this.pvs = [];
    if (this.sun) this.sun.dispose();
    if (this.playerLight) this.playerLight.dispose();
    this.sun = null;
    this.playerLight = null;
    this.sunSprite = null;
    this.moon = null;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.root.add(this.particles);
    if (this.pList) this.pList.length = 0;
  }

  build() {
    const w = this.world;
    if (!w) return;
    this.clearLevel();
    const th = THEMES[w.theme];
    this.theme = th;
    this.themeKey = w.theme;
    // realistic look: Poly Haven textures, plants and sky, once they are loaded for this theme
    this.rs = null;
    if (this.real) {
      const rs = realScenes.get(w.theme);
      if (rs && rs.ready) this.rs = rs;
      else {
        // shown without them for a moment, rebuilt when they arrive
        this.prepare(w.theme).then(() => {
          const now = realScenes.get(w.theme);
          if (this.world === w && this.real && !this.rs && now && now.ready) this.build();
        });
      }
    }
    this.uvs = this.rs ? { dirt: 4, cap: 3, stone: 2, semi: 2.4 } : { dirt: 4, cap: 2, stone: 0, semi: 1 };
    this.art = new TileArt(w.theme, th, this.style, 64);
    this.tileCopy = w.tiles.slice();
    this.makeTileMaterials();
    this.buildEnvironment();
    const n = Math.ceil(w.w / CHUNK);
    for (let i = 0; i < n; i++) this.chunks.push(this.buildChunk(i));
    for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) this.syncBlock(x, y);
    this.buildBackWalls();
    if (this.rs) {
      this.rs.build(this);
      this.buildAmbient();
    } else {
      this.buildProps();
      this.buildBackdrop();
    }
  }

  /** Soft round shadow under a cat, so jumps are easy to judge. */
  makeBlob() {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.userData.own = true;
    const mat = this.trackLevel(new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false }));
    const blob = new THREE.Mesh(geo, mat);
    blob.renderOrder = 2;
    blob.visible = false;
    this.root.add(blob);
    return blob;
  }

  /** Coloured number shown above each cat in multiplayer. */
  tagTexture(i) {
    if (!this.tagTex) this.tagTex = [];
    if (!this.tagTex[i]) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 80;
      const x = c.getContext('2d');
      x.fillStyle = (PLAYER_LOOKS[i] || PLAYER_LOOKS[0]).tag;
      x.strokeStyle = 'rgba(20,16,30,0.8)';
      x.lineWidth = 4;
      x.beginPath();
      x.moveTo(20, 52);
      x.lineTo(32, 76);
      x.lineTo(44, 52);
      x.closePath();
      x.fill();
      x.stroke();
      x.beginPath();
      x.arc(32, 32, 27, 0, Math.PI * 2);
      x.fill();
      x.stroke();
      x.fillStyle = '#ffffff';
      x.font = '800 36px system-ui, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(String(i + 1), 32, 34);
      this.tagTex[i] = this.track(canvasTexture(c));
    }
    return this.tagTex[i];
  }

  tex(key, make, repeat) {
    const k = key + '|' + this.style + '|' + this.themeKey;
    let t = this.texCache.get(k);
    if (!t) {
      t = this.track(canvasTexture(make(), repeat));
      this.texCache.set(k, t);
    }
    return t;
  }

  makeTileMaterials() {
    const th = this.theme;
    const art = this.art;
    const k = this.themeKey;
    const real = this.real;
    const ts = art.ts;
    const m = art.m;
    const dirtTex = this.tex('dirt', () => art.pattern, true);
    const capColor = th.grass;
    const grass = real && k !== 'snow' ? shade(th.grass, -0.16) : th.grass;
    const capTex = this.tex('cap', () => speckleCanvas(grass, th.grassDark, shade(grass, 0.3), 11), true);
    const block = (type, frame = 0) => this.tex('blk' + type + '_' + frame, () => cropSprite(art.block(type, frame), m, ts));
    this.M = {
      dirt: this.mat('#ffffff', { map: dirtTex, rough: 0.95 }),
      dirtSide: this.mat('#d8d0c8', { map: dirtTex, rough: 0.95 }),
      cap: this.mat(k === 'snow' ? '#ffffff' : '#ffffff', { map: capTex, rough: k === 'factory' ? 0.5 : 0.9, metal: k === 'factory' ? 0.4 : 0 }),
      capColor,
      stone: this.mat('#ffffff', { map: block(T.STONE), rough: 0.8 }),
      ice: this.mat('#e8f6ff', { map: block(T.ICE), rough: 0.15, transparent: true, opacity: 0.9, depthWrite: true }),
      water: this.mat(real ? '#3b8fd8' : '#5ab8ff', { transparent: true, opacity: 0.55, rough: 0.1, metal: 0.1 }),
      waterTop: this.mat(real ? '#7cc4ff' : '#a8e0ff', { transparent: true, opacity: 0.7, rough: 0.05 }),
      spike: this.mat(k === 'cave' ? '#b58cff' : k === 'snow' ? '#d8ecff' : '#c9ced8', { rough: 0.35, metal: 0.6 }),
      paw: [0, 1, 2, 3, 4].map((f) => this.mat('#ffffff', { map: block(T.PAW, f), rough: 0.5 })),
      used: this.mat('#ffffff', { map: block(T.USED), rough: 0.8 }),
      multi: this.mat('#ffffff', { map: block(T.MULTI), rough: 0.8 }),
      box: this.mat('#ffffff', { map: block(T.BOX), rough: 0.9 }),
      backWall: this.mat('#5a4a40', { map: dirtTex, rough: 1 }),
    };
    this.M.backWall.color.set(k === 'cave' ? '#4a3f6a' : '#6a5a50');
    Object.assign(this.M, this.semiMaterials());
    if (this.rs) Object.assign(this.M, this.rs.materials(this));
  }

  /** Look of one way platforms: wooden planks, crystal slabs, metal or clouds. */
  semiMaterials() {
    const k = this.themeKey;
    const th = this.theme;
    if (k === 'sky') {
      const cloud = this.mat('#ffffff', { rough: 1, emissive: '#ffffff', ei: this.real ? 0.06 : 0.3 });
      return { semiKind: 'cloud', semi: cloud, semiTop: cloud };
    }
    if (k === 'cave') {
      return {
        semiKind: 'box',
        semi: this.mat(th.semi, { rough: 0.25, metal: 0.1, emissive: th.semi, ei: 0.25 }),
        semiTop: this.mat(shade(th.semi, 0.3), { rough: 0.2, emissive: th.semi, ei: 0.3 }),
      };
    }
    if (k === 'factory') {
      const haz = this.tex('hazard', hazardCanvas, true);
      return {
        semiKind: 'box',
        semi: this.mat('#ffffff', { map: haz, rough: 0.5, metal: 0.3 }),
        semiTop: this.mat('#8a8f9c', { rough: 0.35, metal: 0.8 }),
      };
    }
    const wood = this.tex('wood', () => woodCanvas(th.semi, 3), true);
    return {
      semiKind: 'box',
      semi: this.mat('#ffffff', { map: wood, rough: 0.8 }),
      semiTop: k === 'snow' ? this.mat('#f6fbff', { rough: 0.9 }) : this.mat('#ffe2c4', { map: wood, rough: 0.75 }),
    };
  }

  /** Cloud puffs for one way platforms in the sky: list of [x, yTop, n] runs. */
  addCloudPuffs(g, tiles) {
    const geo = new THREE.SphereGeometry(1, 14, 10);
    const mesh = new THREE.InstancedMesh(geo, this.M.semi, tiles.length * 3);
    mesh.geometry.userData.own = true;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let i = 0;
    for (const [x, top] of tiles) {
      const puffs = [
        [0.25, -0.2, 0.15, 0.32],
        [0.72, -0.17, -0.35, 0.36],
        [0.48, -0.26, -0.9, 0.38],
      ];
      for (const [dx, dy, z, r] of puffs) {
        const j = hrand(x, i, 4) * 0.08;
        m4.compose(new THREE.Vector3(x + dx, top + dy + j, z), q, new THREE.Vector3(r * 1.25, r * 0.85, r));
        mesh.setMatrixAt(i++, m4);
      }
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }

  // ---------------------------------------------------------------- terrain
  buildChunk(ci) {
    const w = this.world;
    const g = new THREE.Group();
    g.userData.x0 = ci * CHUNK;
    g.userData.x1 = Math.min(w.w, (ci + 1) * CHUNK);
    this.fillChunk(g);
    this.root.add(g);
    return g;
  }

  fillChunk(g) {
    const w = this.world;
    // faces are only hidden by static terrain; boxes and paw blocks are separate, smaller meshes
    const solid = (x, y) => STATIC_SOLID.has(w.tile(x, y));
    const dirt = new GeoBuilder();
    const cap = new GeoBuilder();
    const stone = new GeoBuilder();
    const ice = new GeoBuilder();
    const semi = new GeoBuilder();
    const semiTop = new GeoBuilder();
    const water = new GeoBuilder();
    const waterTop = new GeoBuilder();
    const spikes = [];
    const clouds = [];
    const capped = (x, y) => w.tile(x, y) === T.GROUND && !solid(x, y - 1);
    const uvs = this.uvs;
    for (let x = g.userData.x0; x < g.userData.x1; x++) {
      for (let y = 0; y < w.h; y++) {
        const t = w.tile(x, y);
        if (t === T.EMPTY) continue;
        const X0 = x;
        const X1 = x + 1;
        const Y0 = -(y + 1);
        const Y1 = -y;
        if (t === T.GROUND) {
          const open = !solid(x, y - 1);
          dirt.box(X0, Y0, ZB, X1, Y1, ZF, {
            front: true, top: false, bottom: !solid(x, y + 1), left: !solid(x - 1, y), right: !solid(x + 1, y),
          }, uvs.dirt);
          if (open) {
            const l = capped(x - 1, y);
            const r = capped(x + 1, y);
            const ovL = l ? 0 : 0.07;
            const ovR = r ? 0 : 0.07;
            cap.box(X0 - ovL, Y1 - 0.17, ZB - 0.05, X1 + ovR, Y1 + 0.07, ZF + 0.07, {
              front: true, top: true, bottom: true, left: !l, right: !r,
            }, uvs.cap);
          }
        } else if (t === T.STONE || t === T.ICE) {
          (t === T.STONE ? stone : ice).box(X0, Y0, ZB, X1, Y1, ZF, {
            front: true, top: !solid(x, y - 1), bottom: !solid(x, y + 1), left: !solid(x - 1, y), right: !solid(x + 1, y),
          }, t === T.STONE ? uvs.stone : 0);
        } else if (t === T.SEMI) {
          if (this.M.semiKind === 'cloud') {
            clouds.push([x, Y1]);
          } else {
            const l = w.tile(x - 1, y) === T.SEMI;
            const r = w.tile(x + 1, y) === T.SEMI;
            semi.box(X0, Y1 - 0.3, -1.5, X1, Y1, 0.45, { front: true, bottom: true, left: !l, right: !r }, uvs.semi);
            semiTop.box(X0, Y1 - 0.3, -1.5, X1, Y1, 0.45, { top: true }, uvs.semi);
          }
        } else if (t === T.WATER) {
          const surface = w.tile(x, y - 1) !== T.WATER;
          const top = surface ? Y1 - 0.2 : Y1;
          const sideOpen = (xx) => w.tile(xx, y) !== T.WATER && !solid(xx, y);
          water.box(X0, Y0, ZB, X1, top, ZF + 0.02, { front: true, left: sideOpen(x - 1), right: sideOpen(x + 1) });
          if (surface) waterTop.box(X0, Y0, ZB, X1, top, ZF + 0.02, { top: true });
        } else if (t === T.SPIKES) {
          const down = solid(x, y - 1) && !solid(x, y + 1);
          spikes.push({ x, y, down });
        }
      }
    }
    const add = (b, mat, shadow = true) => {
      const geo = b.build();
      if (!geo) return;
      geo.userData.own = true;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      mesh.castShadow = shadow;
      mesh.matrixAutoUpdate = false;
      g.add(mesh);
    };
    add(dirt, this.M.dirt);
    add(cap, this.M.cap);
    add(stone, this.M.stone);
    add(ice, this.M.ice, false);
    add(semi, this.M.semi);
    add(semiTop, this.M.semiTop);
    add(water, this.M.water, false);
    add(waterTop, this.M.waterTop, false);
    if (spikes.length) this.addSpikes(g, spikes);
    if (clouds.length) this.addCloudPuffs(g, clouds);
  }

  addSpikes(g, list) {
    const cone = new THREE.ConeGeometry(0.15, 0.62, 6);
    cone.translate(0, 0.31, 0);
    const n = list.length * 6;
    const mesh = new THREE.InstancedMesh(cone, this.M.spike, n);
    mesh.geometry.userData.own = true;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
    let i = 0;
    for (const s of list) {
      for (let k = 0; k < 6; k++) {
        const px = s.x + 0.18 + (k % 3) * 0.32;
        const pz = k < 3 ? 0.1 : -0.6;
        const py = s.down ? -s.y : -(s.y + 1);
        m4.compose(new THREE.Vector3(px, py, pz), s.down ? flip : q, new THREE.Vector3(1, k < 3 ? 1 : 0.85, 1));
        mesh.setMatrixAt(i++, m4);
      }
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }

  rebuildChunkAt(x) {
    const ci = Math.floor(x / CHUNK);
    const g = this.chunks[ci];
    if (!g) return;
    for (let i = g.children.length - 1; i >= 0; i--) {
      const c = g.children[i];
      if (c.userData.prop) continue;
      g.remove(c);
      if (c.geometry && c.geometry.userData.own) c.geometry.dispose();
    }
    this.fillChunk(g);
  }

  /** Breakable / content blocks are separate meshes so they can bump and change. */
  syncBlock(x, y) {
    const w = this.world;
    const idx = y * w.w + x;
    const t = w.tile(x, y);
    const old = this.blocks.get(idx);
    if (old && old.type === t) return;
    if (old) {
      this.root.remove(old.obj);
      this.blocks.delete(idx);
    }
    if (!DYNAMIC.has(t)) return;
    let obj;
    if (t === T.BOX) {
      obj = this.instance(this.real ? 'cardboard' : 'crate', { w: 1, center: true, sy: this.real ? 1.35 : 1 });
      if (!ASSETS[this.real ? 'cardboard' : 'crate']) obj = new THREE.Mesh(this.unitBox(), this.M.box);
    } else {
      const mat = t === T.PAW ? this.M.paw[0] : t === T.USED ? this.M.used : this.M.multi;
      obj = new THREE.Mesh(this.unitBox(), mat);
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
    obj.position.set(x + 0.5, -(y + 0.5), 0);
    this.root.add(obj);
    this.blocks.set(idx, { obj, type: t, x, y });
  }

  unitBox() {
    if (!this.boxGeo) this.boxGeo = this.track(new THREE.BoxGeometry(0.98, 0.98, 0.98));
    return this.boxGeo;
  }

  buildBackWalls() {
    const w = this.world;
    for (const z of w.zones) {
      if (!(z.y0 > 0) || z.boss) continue;
      const geo = new THREE.PlaneGeometry(z.x1 - z.x0, z.y1 - z.y0);
      geo.userData.own = true;
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (z.x1 - z.x0)) / 4, (uv.getY(i) * (z.y1 - z.y0)) / 4);
      const mesh = new THREE.Mesh(geo, this.M.backWall);
      mesh.position.set((z.x0 + z.x1) / 2, -(z.y0 + z.y1) / 2, ZB - 0.02);
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }
  }

  // ---------------------------------------------------------------- decoration
  propList() {
    const r = this.real;
    switch (this.themeKey) {
      case 'meadow':
        return r
          ? { big: ['appleTree', 'plumTree', 'cherryTree', 'roundBush', 'berryBush'], small: ['sunflower', 'wildflower', 'mushroomRed', 'stump', 'fenceReal', 'birdhouse'], front: ['wildflower'] }
          : { big: ['tree', 'treePine', 'hedge'], small: ['flowers', 'flowersTall', 'grass', 'mushrooms', 'rocks', 'fence'], front: ['grass', 'flowers'] };
      case 'sky':
        return r
          ? { big: ['cherryTree', 'roundBush'], small: ['wildflower', 'sunflower', 'cushion'], front: ['wildflower'] }
          : { big: ['tree', 'hedge'], small: ['flowers', 'flowersTall', 'grass'], front: ['grass'] };
      case 'cave':
        return r
          ? { big: ['glowShroom'], small: ['mushroomCluster', 'glowShroom', 'jewelProp'], front: ['mushroomCluster'] }
          : { big: ['glowShroom'], small: ['mushrooms', 'rocks', 'jewelProp', 'stones'], front: ['stones'] };
      case 'night':
        return r
          ? { big: ['streetLamp', 'lantern'], small: ['pumpkin', 'jackolantern', 'basket', 'chimney'], front: [] }
          : { big: ['lantern', 'streetLamp'], small: ['jackolantern', 'chest', 'chimney'], front: [] };
      case 'snow':
        return r
          ? { big: ['pineReal', 'treePineSnow'], small: ['rocks', 'stump', 'snowman'], front: [] }
          : { big: ['treePineSnow', 'treeSnow'], small: ['rocks', 'snowman', 'stones'], front: [] };
      case 'factory':
        return { big: ['pipe', 'saw'], small: ['crate', 'barrel', 'spikeBlock'], front: [] };
      default:
        return { big: [], small: [], front: [] };
    }
  }

  propObject(type, seed) {
    const r = this.real;
    switch (type) {
      case 'appleTree': return this.instance('appleTree', { h: 4.2 + seed * 1.2 });
      case 'plumTree': return this.instance('plumTree', { h: 3.6 + seed });
      case 'cherryTree': return this.instance('cherryTree', { h: 4.2 + seed });
      case 'roundBush': return this.instance('roundBush', { w: 1.8 });
      case 'berryBush': return this.instance('berryBush', { h: 1.2 });
      case 'sunflower': return this.instance('sunflower', { h: 1.7 + seed * 0.4 });
      case 'wildflower': return this.instance('wildflower', { h: 0.6 + seed * 0.3 });
      case 'mushroomRed': return this.instance('mushroomRed', { h: 0.5 });
      case 'stump': return this.instance('stump', { h: 0.6 });
      case 'fenceReal': return this.instance('fenceReal', { w: 2.2 });
      case 'birdhouse': return this.instance('birdhouse', { h: 2 });
      case 'cushion': return this.instance('cushion', { h: 0.5 });
      case 'tree': return this.instance('tree', { h: 3.2 + seed });
      case 'treePine': return this.instance('treePine', { h: 3.4 + seed });
      case 'treeSnow': return this.instance('treeSnow', { h: 3.2 + seed });
      case 'treePineSnow': return this.instance('treePineSnow', { h: 3.4 + seed });
      case 'pineReal': return this.instance('pineReal', { h: 3.6 + seed });
      case 'hedge': return this.instance('hedge', { w: 2 });
      case 'flowers': return this.instance('flowers', { w: 1.1 });
      case 'flowersTall': return this.instance('flowersTall', { w: 1 });
      case 'grass': return this.instance('grass', { w: 0.9 });
      case 'mushrooms': return this.instance('mushrooms', { w: 0.9 });
      case 'rocks': return this.instance('rocks', { w: 1.1 });
      case 'stones': return this.instance('stones', { w: 1.2 });
      case 'fence': return this.instance('fence', { w: 2 });
      case 'glowShroom': {
        const o = this.instance('glowShroom', { h: 1.4 + seed * 2 });
        const glow = this.glowSprite('#8ffcff', 1.6 + seed);
        glow.position.y = o.userData.size.y * 0.92;
        o.add(glow);
        return o;
      }
      case 'mushroomCluster': return this.instance('mushroomCluster', { h: 0.8 });
      case 'jewelProp': {
        const o = this.instance('jewel', { h: 0.6 + seed * 0.5, tint: seed > 0.5 ? '#c9a8ff' : '#7fe8ff' });
        return o;
      }
      case 'streetLamp': {
        const o = this.instance('streetLamp', { h: 4.4 });
        const glow = this.glowSprite('#ffd27a', 2.4);
        glow.position.set(0.55, 4.2, 0);
        o.add(glow);
        return o;
      }
      case 'lantern': {
        const o = this.instance('lantern', { h: 3 });
        const glow = this.glowSprite('#ffd27a', 1.8);
        glow.position.set(0, 2.55, 0);
        o.add(glow);
        return o;
      }
      case 'pumpkin': return this.instance('pumpkin', { h: 0.55 });
      case 'jackolantern': return this.instance('jackolantern', { h: 0.65 });
      case 'basket': return this.instance('basket', { h: 0.6 });
      case 'chest': return this.instance('chest', { w: 0.9 });
      case 'crate': return this.instance('crate', { w: 0.9 });
      case 'saw': {
        const o = this.instance('saw', { h: 1.6 });
        o.userData.spin = 2 + seed * 2;
        return o;
      }
      case 'spikeBlock': return this.instance('spikeBlock', { h: 0.8 });
      case 'chimney': {
        const g = new THREE.Group();
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4, 0.7), this.mat('#a85a4a', { rough: 0.9 }));
        m.geometry.userData.own = true;
        m.position.y = 0.7;
        m.castShadow = true;
        g.add(m);
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 0.85), this.mat('#6a3a32', { rough: 0.9 }));
        top.geometry.userData.own = true;
        top.position.y = 1.45;
        g.add(top);
        return g;
      }
      case 'snowman': {
        const g = new THREE.Group();
        const white = this.mat('#f4f8ff', { rough: 0.9 });
        const sph = (r, y) => {
          const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), white);
          m.geometry.userData.own = true;
          m.position.y = y;
          m.castShadow = true;
          g.add(m);
        };
        sph(0.42, 0.4);
        sph(0.3, 0.98);
        sph(0.22, 1.42);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 8), this.mat('#ff8a2a'));
        nose.geometry.userData.own = true;
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 1.42, 0.3);
        g.add(nose);
        return g;
      }
      case 'pipe': {
        const g = new THREE.Group();
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 4, 16), this.mat('#8a7f8c', { rough: 0.4, metal: 0.7 }));
        m.geometry.userData.own = true;
        m.position.y = 2;
        m.castShadow = true;
        g.add(m);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.07, 8, 20), this.mat('#c9a24a', { rough: 0.35, metal: 0.8 }));
        ring.geometry.userData.own = true;
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.3;
        g.add(ring);
        return g;
      }
      case 'barrel': {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.8, 14), this.mat(r ? '#5a6a7a' : '#5aa0d0', { rough: 0.5, metal: 0.5 }));
        m.geometry.userData.own = true;
        m.position.y = 0.4;
        m.castShadow = true;
        const g = new THREE.Group();
        g.add(m);
        return g;
      }
      default:
        return null;
    }
  }

  glowSprite(color, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: new THREE.Color(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8, toneMapped: false }));
    this.trackLevel(s.material);
    s.scale.setScalar(size);
    return s;
  }

  buildProps() {
    const w = this.world;
    const list = this.propList();
    const avoid = [];
    for (const e of w.entities) {
      if (e.kind === 'tunnel' || e.kind === 'checkpoint' || e.kind === 'spring' || e.kind === 'goal') avoid.push([e.x - 1.5, e.x + e.w + (e.kind === 'goal' ? 7 : 1.5)]);
    }
    avoid.push([w.start.x - 1, w.start.x + 2]);
    const blocked = (x) => avoid.some(([a, b]) => x >= a && x <= b);
    for (let x = 1; x < w.w - 1; x++) {
      // first surface from the top in the main zone
      let sy = -1;
      for (let y = 1; y < w.h; y++) {
        const t = w.tile(x, y);
        if ((t === T.GROUND || t === T.STONE) && w.tile(x, y - 1) === T.EMPTY && w.tile(x, y - 2) === T.EMPTY) {
          sy = y;
          break;
        }
      }
      if (sy < 0) continue;
      const g = this.chunks[Math.floor(x / CHUNK)];
      const h1 = hrand(x, sy, 3);
      const h2 = hrand(x, sy, 9);
      const groundY = -sy;
      if (x % 5 === 0 && h1 < 0.62 && list.big.length) {
        const type = list.big[Math.floor(h2 * list.big.length)];
        const o = this.propObject(type, hrand(x, 1, 5));
        if (o) {
          o.position.set(x + 0.5 + (h2 - 0.5), groundY, -1.6 - h1 * 0.7);
          o.rotation.y = (h1 - 0.5) * 0.8;
          o.userData.prop = true;
          g.add(o);
          if (o.userData.spin) this.fx.push({ obj: o, spin: o.userData.spin, keep: true });
        }
      } else if (h1 > 0.55 && list.small.length) {
        const type = list.small[Math.floor(h2 * list.small.length)];
        const o = this.propObject(type, hrand(x, 2, 7));
        if (o) {
          o.position.set(x + 0.5, groundY, -0.9 - h2 * 1.2);
          o.rotation.y = (h2 - 0.5) * 1.2;
          o.userData.prop = true;
          g.add(o);
        }
      } else if (h1 < 0.12 && list.front.length && !blocked(x)) {
        const type = list.front[Math.floor(h2 * list.front.length)];
        const o = this.propObject(type, h2);
        if (o) {
          o.scale.multiplyScalar(0.8);
          o.position.set(x + 0.5, groundY, ZF - 0.05);
          o.traverse((n) => {
            n.castShadow = false;
          });
          o.userData.prop = true;
          g.add(o);
        }
      }
    }
    // a sign at the start
    if (ASSETS.sign) {
      const s = this.instance('sign', { h: 1.1 });
      s.position.set(w.start.x - 0.6, -(w.start.y + 1), -0.9);
      s.rotation.y = 0.3;
      s.userData.prop = true;
      this.chunks[Math.floor(Math.max(0, w.start.x) / CHUNK)].add(s);
    }
  }

  // ---------------------------------------------------------------- sky, lights, background
  buildEnvironment() {
    const th = this.theme;
    const k = this.themeKey;
    const env = ENV[k] || ENV.meadow;
    const real = this.real;
    const rc = this.rs ? this.rs.cfg : null;
    // sky background
    const sky = real ? th.skyReal : th.sky;
    this.skyTex = this.tex('skygrad', () => gradientCanvas(sky));
    this.scene.background = this.skyTex;
    this.scene.fog = new THREE.Fog(new THREE.Color(th.fog), this.dist + (real ? 26 : 14), this.dist + (real ? 170 : 120));
    if (this.rs) this.rs.applySky(this);
    // environment map for PBR reflections: the theme's sky panorama, or a neutral room
    if (real) {
      const pano = this.rs ? this.envMap(this.rs) : null;
      if (pano) {
        this.scene.environment = pano;
        this.scene.environmentIntensity = rc.env;
      } else {
        if (!this.envTex) {
          const pm = new THREE.PMREMGenerator(this.renderer);
          this.envTex = this.track(pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture);
          pm.dispose();
        }
        this.scene.environment = this.envTex;
        this.scene.environmentIntensity = k === 'cave' || k === 'night' ? 0.25 : 0.45;
      }
    } else this.scene.environment = null;
    // lights live inside the mirrored root so the flip wonder stays consistent
    const hemi = rc ? rc.hemi : [env.hemi[0], env.hemi[1], env.hemi[2] * (real ? env.real : 1.25)];
    this.hemi = new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]);
    this.hemiBase = { sky: new THREE.Color(hemi[0]), ground: new THREE.Color(hemi[1]), i: this.hemi.intensity };
    this.root.add(this.hemi);
    const sunCfg = rc ? rc.sun : [env.sun[0], env.sun[1] * (real ? 1 : 0.85), env.dir];
    this.sun = new THREE.DirectionalLight(sunCfg[0], sunCfg[1]);
    this.sunBase = this.sun.intensity;
    this.sunDir = new THREE.Vector3(...sunCfg[2]).normalize();
    this.sun.castShadow = this.qual.shadow > 0;
    const sc = this.sun.shadow.camera;
    sc.left = -20;
    sc.right = 20;
    sc.top = 13;
    sc.bottom = -13;
    sc.near = 1;
    sc.far = 90;
    this.sun.shadow.mapSize.set(this.qual.shadow || 512, this.qual.shadow || 512);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = real ? 3 : 2;
    this.root.add(this.sun);
    this.root.add(this.sun.target);
    // a soft light near the player in dark themes
    this.playerLight = null;
    if (k === 'cave' || k === 'night') {
      this.playerLight = new THREE.PointLight(k === 'cave' ? '#b8a8ff' : '#ffd8a8', real ? 9 : 6, 9, 1.6);
      this.root.add(this.playerLight);
    }
  }

  buildBackdrop() {
    const w = this.world;
    const k = this.themeKey;
    const th = this.theme;
    const real = this.real;
    const g = new THREE.Group();
    const z0 = w.zones[0];
    const ground = -(z0.y1 - 1.5);
    const x0 = -30;
    const x1 = w.w + 30;
    const own = (geo) => {
      geo.userData.own = true;
      return geo;
    };
    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(own(geo), mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      g.add(m);
      return m;
    };
    const sphere = own(new THREE.SphereGeometry(1, 20, 14));
    const cloudMat = this.mat('#ffffff', { rough: 1, emissive: '#ffffff', ei: real ? 0.04 : 0.35 });
    const cloud = (x, y, z, s) => {
      const parts = 4 + Math.floor(hrand(x, z) * 3);
      for (let i = 0; i < parts; i++) {
        const r = s * (0.6 + hrand(i, x) * 0.6);
        add(sphere, cloudMat, x + (i - parts / 2) * s * 0.75, y + hrand(i, z) * s * 0.4, z, r * 1.3, r, r);
      }
    };
    // sun or moon
    if (th.sun) {
      const sunMat = new THREE.SpriteMaterial({ map: this.glowTex, color: new THREE.Color(k === 'night' ? '#fff6d8' : th.sun), transparent: true, depthWrite: false, fog: false, toneMapped: false });
      this.trackLevel(sunMat);
      const sun = new THREE.Sprite(sunMat);
      sun.scale.setScalar(k === 'night' ? 26 : 40);
      sun.userData.follow = { dx: -40, dy: 30, z: -160 };
      g.add(sun);
      this.sunSprite = sun;
      if (k === 'night') {
        const moon = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: '#fff4d6', fog: false, toneMapped: false }));
        this.trackLevel(moon.material);
        moon.scale.setScalar(5);
        moon.userData.follow = { dx: -40, dy: 30, z: -158 };
        g.add(moon);
        this.moon = moon;
      }
    }
    if (k === 'meadow' || k === 'snow' || k === 'factory' || k === 'night') {
      // rolling hills / mountains / skyline in three depth layers
      const colors = k === 'meadow' ? [th.mid, th.near, '#4aa04a'] : k === 'snow' ? ['#e8f2ff', '#cfe0f2', '#b8cfe6'] : k === 'factory' ? [th.far, th.mid, th.near] : [th.far, th.mid, th.near];
      for (let layer = 0; layer < 3; layer++) {
        const z = -60 + layer * 18;
        const mat = this.mat(colors[layer], { rough: 1, flat: k === 'snow' });
        const step = 14 - layer * 3;
        for (let x = x0; x < x1; x += step) {
          const h = hrand(x, layer, 21);
          if (k === 'snow') {
            const hgt = 14 + h * 16 - layer * 3;
            const m = add(own(new THREE.ConeGeometry(1, 1, 6 + layer)), mat, x + h * 6, ground - 2 + hgt / 2, z, 7 + h * 6, hgt, 6);
            m.rotation.y = h;
            m.updateMatrix();
            const cap = add(own(new THREE.ConeGeometry(1, 1, 6 + layer)), this.mat('#ffffff', { rough: 0.8, flat: true }), x + h * 6, ground - 2 + hgt * 0.85, z + 0.5, (7 + h * 6) * 0.32, hgt * 0.3, 6 * 0.32);
            cap.rotation.y = h;
            cap.updateMatrix();
          } else if (k === 'night') {
            const bw = 4 + h * 5;
            const bh = 8 + h * 16 - layer * 2;
            const winTex = this.tex('win' + layer, () => windowsCanvas(layer * 13), true);
            const bm = this.mat(layer === 2 ? '#262a52' : '#2e3366', { map: winTex, rough: 0.9, emissive: '#ffd86b', ei: 0.0 });
            const m = add(own(new THREE.BoxGeometry(1, 1, 1)), bm, x + h * 4, ground - 2 + bh / 2, z, bw, bh, 4);
            const uv = m.geometry.attributes.uv;
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * bw / 4, uv.getY(i) * bh / 8);
          } else if (k === 'factory') {
            const bw = 6 + h * 6;
            const bh = 6 + h * 10;
            add(own(new THREE.BoxGeometry(1, 1, 1)), mat, x + h * 4, ground - 2 + bh / 2, z, bw, bh, 5);
            if (h > 0.45) add(own(new THREE.CylinderGeometry(0.8, 1, 1, 10)), this.mat('#5a3a48', { rough: 0.9 }), x + h * 4 + bw * 0.25, ground - 2 + bh + 4, z, 1, 8, 1);
          } else {
            const r = 10 + h * 12 - layer * 2;
            add(sphere, mat, x + h * 5, ground - r * 0.55, z, r * 1.6, r, r * 0.8);
          }
        }
      }
      if (k === 'meadow' || k === 'snow') {
        // trees on the nearest hills
        const keys = k === 'snow' ? ['treePineSnow', 'treeSnow'] : real ? ['appleTree', 'pineReal', 'plumTree'] : ['tree', 'treePine'];
        for (let x = x0; x < x1; x += 6) {
          const h = hrand(x, 77);
          if (h < 0.35) continue;
          const o = this.instance(keys[Math.floor(h * keys.length) % keys.length], { h: 4 + h * 3, shadow: false });
          o.position.set(x + h * 4, ground - 0.5, -24 - h * 6);
          o.matrixAutoUpdate = false;
          o.updateMatrix();
          g.add(o);
        }
      }
    }
    if (k === 'sky') {
      // sea of clouds below, distant islands and balloons
      for (let x = x0; x < x1; x += 7) {
        const h = hrand(x, 5);
        cloud(x, ground - 8 - h * 3, -14 - h * 20, 3 + h * 3);
        if (h > 0.6) cloud(x + 3, ground + 10 + h * 8, -40 - h * 20, 3 + h * 2);
      }
      for (let x = x0; x < x1; x += 28) {
        const h = hrand(x, 9);
        if (ASSETS.balloon) {
          const b = this.instance('balloon', { h: 5 + h * 3, shadow: false });
          b.position.set(x + h * 10, ground + 6 + h * 10, -30 - h * 20);
          b.userData.float = { base: b.position.y, ph: h * 6 };
          g.add(b);
          this.fx.push({ obj: b, float: b.userData.float, keep: true });
        }
      }
    }
    if (k === 'meadow' || k === 'snow') {
      for (let x = x0; x < x1; x += 22) {
        const h = hrand(x, 13);
        cloud(x + h * 10, ground + 16 + h * 8, -55 - h * 20, 2.5 + h * 2);
      }
    }
    if (k === 'cave') {
      // dark rock wall with stalactites and glowing crystals
      const rock = this.mat(real ? '#2a2440' : '#3a2f66', { rough: 1 });
      const wall = new THREE.PlaneGeometry(x1 - x0, 60);
      add(wall, rock, (x0 + x1) / 2, ground + 10, -14);
      for (let x = x0; x < x1; x += 3) {
        const h = hrand(x, 31);
        const len = 2 + h * 5;
        const m = add(own(new THREE.ConeGeometry(0.6 + h * 0.6, len, 6)), rock, x + h * 2, -(0.5) - len / 2 + 1, -6 - h * 6);
        m.rotation.x = Math.PI;
        m.updateMatrix();
        if (h > 0.7) {
          const c = this.instance('jewel', { h: 1 + h, tint: h > 0.85 ? '#7fe8ff' : '#c9a8ff', shadow: false });
          c.position.set(x + 1, ground + 1 + h * 3, -12);
          c.matrixAutoUpdate = false;
          c.updateMatrix();
          g.add(c);
          const glow = this.glowSprite(h > 0.85 ? '#7fe8ff' : '#c9a8ff', 4);
          glow.position.set(x + 1, ground + 1.6 + h * 3, -11.5);
          g.add(glow);
        }
      }
    }
    if (k === 'night') {
      const n = 500;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = x0 + hrand(i, 1) * (x1 - x0);
        pos[i * 3 + 1] = ground + 4 + hrand(i, 2) * 40;
        pos[i * 3 + 2] = -80 - hrand(i, 3) * 30;
      }
      const geo = own(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pm = new THREE.PointsMaterial({ size: 0.5, map: this.glowTex, color: '#ffffff', transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, toneMapped: false });
      this.trackLevel(pm);
      g.add(new THREE.Points(geo, pm));
    }
    this.backdrop = g;
    this.root.add(g);
    this.buildAmbient();
  }

  buildAmbient() {
    const k = this.themeKey;
    const n = 140;
    const geo = new THREE.BufferGeometry();
    geo.userData.own = true;
    const pos = new Float32Array(n * 3);
    this.ambVel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (hrand(i, 1) - 0.5) * 40;
      pos[i * 3 + 1] = (hrand(i, 2) - 0.5) * 22;
      pos[i * 3 + 2] = -5 + hrand(i, 3) * 8;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const color = { meadow: '#fff6a8', sky: '#ffffff', cave: '#9ffcff', night: '#fff3c0', snow: '#ffffff', factory: '#ffb050' }[k] || '#ffffff';
    const size = { meadow: 0.12, sky: 0.16, cave: 0.18, night: 0.1, snow: 0.2, factory: 0.12 }[k] || 0.12;
    const pm = new THREE.PointsMaterial({ size, map: this.glowTex, color, transparent: true, depthWrite: false, blending: k === 'snow' || k === 'sky' ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false });
    this.trackLevel(pm);
    this.ambient = new THREE.Points(geo, pm);
    this.ambient.frustumCulled = false;
    this.ambKind = k;
    this.root.add(this.ambient);
  }

  updateAmbient(dt, cx, cy) {
    const a = this.ambient;
    if (!a) return;
    const pos = a.geometry.attributes.position;
    const arr = pos.array;
    const t = this.time;
    const k = this.ambKind;
    for (let i = 0; i < arr.length / 3; i++) {
      const j = i * 3;
      let vx = 0;
      let vy = 0;
      if (k === 'snow') {
        vx = Math.sin(t * 0.7 + i) * 0.4 - 0.3;
        vy = -1.2 - (i % 5) * 0.12;
      } else if (k === 'cave' || k === 'meadow') {
        vx = Math.sin(t * 0.5 + i * 1.7) * 0.35;
        vy = Math.cos(t * 0.6 + i) * 0.3;
      } else if (k === 'sky') {
        vx = -0.6 - (i % 4) * 0.1;
        vy = Math.sin(t + i) * 0.2;
      } else if (k === 'factory') {
        vx = Math.sin(i) * 0.4;
        vy = 0.8 + (i % 3) * 0.3;
      } else vy = -0.15;
      arr[j] += vx * dt;
      arr[j + 1] += vy * dt;
      // wrap around the camera
      const dx = arr[j] - cx;
      const dy = arr[j + 1] - cy;
      if (dx < -20) arr[j] += 40;
      else if (dx > 20) arr[j] -= 40;
      if (dy < -11) arr[j + 1] += 22;
      else if (dy > 11) arr[j + 1] -= 22;
    }
    pos.needsUpdate = true;
  }

  // ---------------------------------------------------------------- particles
  initParticles() {
    const geo = new THREE.IcosahedronGeometry(0.5, 0);
    this.track(geo);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, transparent: true, depthWrite: false });
    this.track(mat);
    this.particles = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.particles.frustumCulled = false;
    this.particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particles.count = 0;
    this.pList = [];
    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this.particles.setColorAt(0, new THREE.Color('#ffffff'));
    this.root.add(this.particles);
  }

  spawn(x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      if (this.pList.length >= MAX_PARTICLES) this.pList.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = (o.speed ?? 3) * (0.4 + Math.random() * 0.8);
      this.pList.push({
        x: x + (Math.random() - 0.5) * (o.spread ?? 0.3),
        y: y + (Math.random() - 0.5) * (o.spread ?? 0.3),
        z: (o.z ?? 0.3) + (Math.random() - 0.5) * (o.zs ?? 0.6),
        vx: Math.cos(a) * sp + (o.vx ?? 0),
        vy: Math.sin(a) * sp * (o.flat ? 0.3 : 1) + (o.vy ?? 0),
        vz: (Math.random() - 0.5) * sp * 0.6,
        g: o.g ?? 6,
        life: (o.life ?? 0.6) * (0.7 + Math.random() * 0.6),
        t: 0,
        size: (o.size ?? 0.14) * (0.6 + Math.random() * 0.8),
        color: new THREE.Color(Array.isArray(o.color) ? o.color[Math.floor(Math.random() * o.color.length)] : o.color || '#ffffff'),
        spin: (Math.random() - 0.5) * 12,
        shrink: o.shrink !== false,
      });
    }
  }

  updateParticles(dt) {
    const list = this.pList;
    const m4 = this._m4;
    let j = 0;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.t += dt;
      if (p.t >= p.life) continue;
      p.vy -= p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      list[j++] = p;
      const k = 1 - p.t / p.life;
      const s = p.shrink ? p.size * (0.3 + 0.7 * k) : p.size;
      this._e.set(p.t * p.spin, p.t * p.spin * 0.7, 0);
      this._q.setFromEuler(this._e);
      m4.compose(this._p.set(p.x, -p.y, p.z), this._q, this._s.set(s, s, s));
      this.particles.setMatrixAt(n, m4);
      this.particles.setColorAt(n, p.color);
      n++;
    }
    list.length = j;
    this.particles.count = n;
    this.particles.instanceMatrix.needsUpdate = true;
    if (this.particles.instanceColor) this.particles.instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------- screen flash
  initFlash() {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
    this.track(mat);
    this.flashMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    this.track(this.flashMesh.geometry);
    this.flashMesh.renderOrder = 999;
    this.flashMesh.position.z = -1;
    this.flashMesh.visible = false;
    this.camera.add(this.flashMesh);
  }

  layoutFlash() {
    if (!this.flashMesh) return;
    const h = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * 1.05;
    this.flashMesh.scale.set(h * this.camera.aspect, h, 1);
    if (this.vignette) this.vignette.scale.set(h * this.camera.aspect, h, 1);
    if (this.wStars) this.wStars.scale.set(h * 60 * this.camera.aspect, h * 60, 1);
    if (this.disco) this.disco.position.set(0, (h / 2) * 20 * 0.68, -20);
  }

  /** Camera attached extras for the wonder effects: purple vignette, moon stars, disco ball. */
  initWonderFx() {
    const vm = new THREE.MeshBasicMaterial({ map: this.track(canvasTexture(vignetteCanvas())), transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
    this.track(vm);
    this.vignette = new THREE.Mesh(this.flashMesh.geometry, vm);
    this.vignette.renderOrder = 998;
    this.vignette.position.z = -1;
    this.vignette.visible = false;
    this.camera.add(this.vignette);
    // stars far behind the level, only seen where there is sky
    const n = 260;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = hrand(i, 11) - 0.5;
      pos[i * 3 + 1] = hrand(i, 12) - 0.5;
      pos[i * 3 + 2] = 0;
    }
    const sg = this.track(new THREE.BufferGeometry());
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sm = this.track(new THREE.PointsMaterial({ size: 0.9, map: this.glowTex, color: '#fff6d0', transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    this.wStars = new THREE.Points(sg, sm);
    this.wStars.position.z = -60;
    this.wStars.frustumCulled = false;
    this.wStars.visible = false;
    this.camera.add(this.wStars);
    // disco ball with coloured light beams
    const disco = new THREE.Group();
    const ballMat = this.track(new THREE.MeshStandardMaterial({ color: '#d8d8e8', roughness: 0.15, metalness: 0.9, flatShading: true, emissive: new THREE.Color('#ff60c0'), emissiveIntensity: 0.6 }));
    const ball = new THREE.Mesh(this.track(new THREE.IcosahedronGeometry(0.9, 2)), ballMat);
    disco.add(ball);
    const cord = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.03, 0.03, 6, 6)), this.track(new THREE.MeshBasicMaterial({ color: '#c8c8d8' })));
    cord.position.y = 3.8;
    disco.add(cord);
    const beamGeo = this.track(new THREE.ConeGeometry(1.1, 26, 18, 1, true));
    beamGeo.translate(0, -13, 0);
    const beams = [];
    ['#ff50a0', '#50c8ff', '#ffdc50', '#8cff78'].forEach((c, i) => {
      const m = this.track(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
      const b = new THREE.Mesh(beamGeo, m);
      b.userData.i = i;
      disco.add(b);
      beams.push(b);
    });
    disco.visible = false;
    this.camera.add(disco);
    this.disco = disco;
    this.discoBall = ball;
    this.discoBeams = beams;
    this.layoutFlash();
  }

  updateWonderFx(dt) {
    const w = this.world;
    const wk = this.wk;
    const type = w.wonder.type;
    const t = this.time;
    this.vignette.visible = wk > 0.01;
    this.vignette.material.opacity = 0.35 * wk;
    const moon = type === 'moon' ? wk : 0;
    this.wStars.visible = moon > 0.01;
    this.wStars.material.opacity = moon;
    const disco = type === 'disco' ? wk : 0;
    this.disco.visible = disco > 0.01;
    if (this.disco.visible) {
      this.discoBall.rotation.y += dt * 1.6;
      this.discoBall.material.emissive.setHSL((t * 0.5) % 1, 0.9, 0.5);
      for (const b of this.discoBeams) {
        const i = b.userData.i;
        b.rotation.z = Math.sin(t * (0.9 + i * 0.2) + i * 1.7) * 0.7;
        b.rotation.x = Math.cos(t * (0.7 + i * 0.15) + i) * 0.35;
        b.material.opacity = 0.12 * disco;
      }
    }
  }

  flashScreen(color, a) {
    this.flashColor.set(color);
    this.flash = Math.max(this.flash, a);
  }

  // ---------------------------------------------------------------- entity views
  makeView(e) {
    switch (e.kind) {
      case 'coin':
      case 'wcoin':
        return this.coinView(e, false);
      case 'bigcoin':
        return this.coinView(e, true);
      case 'stone':
        return this.stoneView();
      case 'item':
        return this.itemView(e);
      case 'spring':
        return this.springView();
      case 'checkpoint':
        return this.checkpointView();
      case 'goal':
        return this.goalView(e);
      case 'bird':
        return this.birdView();
      case 'tunnel':
        return this.tunnelView();
      case 'platform':
        return this.platformView(e);
      case 'yarnball':
        return this.ballView('#e8504a', 0.24, true);
      case 'drop':
        return this.ballView('#5ab8ff', 0.17, false, 0.75);
      case 'dust':
        return this.ballView('#9a9098', 0.3, false);
      default:
        if (e.enemy) return this.enemyView(e);
        return null;
    }
  }

  coinView(e, big) {
    let obj;
    if (big) {
      // big paw coin: pink disc with a paw on both faces, see-through once collected
      obj = new THREE.Group();
      const ghost = !!e.collected;
      const face = this.mat('#ffffff', { map: this.tex('pawcoin', pawCoinCanvas), rough: 0.35, metal: 0.3, emissive: '#ff4fa0', ei: 0.12, transparent: ghost, opacity: ghost ? 0.35 : 1 });
      const rim = this.mat('#e0559a', { rough: 0.3, metal: 0.6, transparent: ghost, opacity: ghost ? 0.35 : 1 });
      const geo = new THREE.CylinderGeometry(0.56, 0.56, 0.14, 40);
      geo.rotateX(Math.PI / 2);
      geo.rotateZ(Math.PI / 2);
      geo.userData.own = true;
      const coin = new THREE.Mesh(geo, [rim, face, face]);
      coin.castShadow = !ghost;
      obj.add(coin);
      const glow = this.glowSprite('#ff9fd0', 2.2);
      glow.material.opacity = ghost ? 0.15 : 0.45;
      obj.add(glow);
    } else {
      const o = { w: 0.62, center: true };
      if (e.wonderOnly) o.tint = '#c98bff';
      obj = this.instance(this.real ? 'coinReal' : 'coinToy', o);
    }
    const ph = e.id * 0.37;
    return {
      obj,
      update: (en, x, y) => {
        obj.visible = !en.hidden;
        obj.position.set(x + en.w / 2, -(y + en.h / 2), 0);
        obj.rotation.y = this.time * (big ? 2 : 3.2) + ph;
      },
    };
  }

  stoneView() {
    const obj = new THREE.Group();
    const gem = this.instance('jewel', { h: 0.85, center: true, tint: '#c4b0ff' });
    const mats = this.ownMaterials(gem);
    for (const m of mats) {
      if (m.emissive) {
        m.emissive.set('#8a6cff');
        m.emissiveIntensity = 0.6;
      }
    }
    obj.add(gem);
    const glow = this.glowSprite('#fff0b0', 3);
    obj.add(glow);
    return {
      obj,
      update: (en, x, y) => {
        obj.position.set(x + en.w / 2, -(y + en.h / 2) + Math.sin(this.time * 2.5) * 0.06, 0.1);
        const s = 0.4 + (en.appear ?? 1) * 0.6;
        obj.scale.setScalar(s);
        gem.rotation.y = this.time * 1.8;
        glow.material.opacity = 0.5 + Math.sin(this.time * 4) * 0.2;
      },
    };
  }

  itemView(e) {
    const real = this.real;
    let obj;
    switch (e.type) {
      case 'fish': {
        obj = new THREE.Group();
        const f = this.instance('fishToy', { h: 0.7, tint: real ? '#ffb070' : undefined });
        f.rotation.y = Math.PI / 2 - 0.4;
        obj.add(f);
        break;
      }
      case 'yarn':
        obj = this.yarnBall(0.36);
        obj.position.y = 0.36;
        obj = this.wrapGroup(obj);
        break;
      case 'dandelion':
        obj = this.dandelionPuff(true);
        break;
      case 'milk':
        obj = this.instance('milk', { h: 0.8 });
        break;
      case 'life':
        obj = this.instance('heart', { h: 0.66 });
        break;
      case 'mint':
      default:
        obj = this.mintPlant();
        break;
    }
    const holder = new THREE.Group();
    holder.add(obj);
    if (e.type === 'mint' || e.type === 'milk' || e.type === 'dandelion') {
      const glow = this.glowSprite(e.type === 'mint' ? '#9fffc8' : '#ffffff', e.type === 'dandelion' ? 1.4 : 1.8);
      glow.position.y = e.type === 'dandelion' ? 0.8 : 0.45;
      glow.material.opacity = 0.5;
      holder.add(glow);
    }
    const ph = e.id;
    return {
      obj: holder,
      update: (en, x, y) => {
        holder.position.set(x + en.w / 2, -(y + en.h), 0);
        const spin = en.type === 'life' || en.type === 'mint' || en.type === 'milk';
        obj.rotation.y = spin ? Math.sin(this.time * 2 + ph) * 0.6 : en.vx ? (en.vx > 0 ? 0 : Math.PI) : 0;
        if (en.type === 'dandelion') obj.rotation.z = Math.sin(this.time * 3 + ph) * 0.12;
        if (en.type === 'fish') obj.rotation.z = Math.sin(this.time * 8 + ph) * 0.12;
      },
    };
  }

  /** Dandelion seed head on a stem: a fluffy white ball made of a soft core and many seeds. */
  dandelionPuff(withLeaves) {
    const g = new THREE.Group();
    const green = this.mat('#4f9a3a', { rough: 0.8 });
    const stemH = 0.62;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, stemH, 6), green);
    stem.geometry.userData.own = true;
    stem.position.y = stemH / 2;
    stem.castShadow = true;
    g.add(stem);
    const head = new THREE.Group();
    const R = 0.27;
    head.position.y = stemH + R * 0.75;
    const core = new THREE.Mesh(new THREE.SphereGeometry(R * 0.32, 10, 8), this.mat('#c9b37a', { rough: 0.9 }));
    core.geometry.userData.own = true;
    head.add(core);
    const fluff = new THREE.Mesh(new THREE.SphereGeometry(R, 20, 14), this.mat('#ffffff', { rough: 1, emissive: '#ffffff', ei: 0.25, transparent: true, opacity: this.real ? 0.5 : 0.75 }));
    fluff.geometry.userData.own = true;
    head.add(fluff);
    const seedGeo = new THREE.SphereGeometry(0.032, 6, 4);
    seedGeo.userData.own = true;
    const n = 48;
    const seeds = new THREE.InstancedMesh(seedGeo, this.mat('#ffffff', { rough: 1, emissive: '#ffffff', ei: 0.35 }), n);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      // even spread on a sphere (golden angle)
      const yv = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - yv * yv);
      const a = i * 2.39996;
      m4.makeTranslation(Math.cos(a) * r * R * 1.08, yv * R * 1.08, Math.sin(a) * r * R * 1.08);
      seeds.setMatrixAt(i, m4);
    }
    head.add(seeds);
    g.add(head);
    if (withLeaves) {
      const leafGeo = new THREE.SphereGeometry(0.16, 10, 6);
      leafGeo.userData.own = true;
      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(leafGeo, green);
        leaf.scale.set(1.2, 0.18, 0.45);
        leaf.position.set(side * 0.14, 0.05, 0);
        leaf.rotation.z = side * 0.35;
        g.add(leaf);
      }
    }
    g.userData.head = head;
    return g;
  }

  wrapGroup(o) {
    const g = new THREE.Group();
    g.add(o);
    return g;
  }

  yarnBall(r) {
    const g = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), this.mat('#e8504a', { rough: 0.95 }));
    ball.geometry.userData.own = true;
    ball.castShadow = true;
    g.add(ball);
    const thread = this.mat('#b8302a', { rough: 1 });
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, r * 0.06, 6, 28), thread);
      t.geometry.userData.own = true;
      t.rotation.set(i * 0.8, i * 1.3, i * 0.4);
      g.add(t);
    }
    return g;
  }

  mintPlant() {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.55, 6), this.mat('#3f9a55'));
    stem.geometry.userData.own = true;
    stem.position.y = 0.27;
    g.add(stem);
    const leaf = this.mat('#5ff0a8', { rough: 0.5, emissive: '#2fd08a', ei: 0.35 });
    const geo = new THREE.SphereGeometry(0.2, 12, 8);
    geo.userData.own = true;
    const pairs = [[0.22, 0.5, 0.9], [0.42, 0.42, 0.75], [0.6, 0.32, 0.6]];
    pairs.forEach(([y, s, sc], i) => {
      for (const side of [-1, 1]) {
        const l = new THREE.Mesh(geo, leaf);
        l.scale.set(sc, 0.32, 0.55);
        l.position.set(side * 0.16 * sc, y + 0.05, 0);
        l.rotation.z = side * (0.5 + i * 0.1);
        l.rotation.y = i * 0.9;
        l.castShadow = true;
        g.add(l);
      }
    });
    const top = new THREE.Mesh(geo, leaf);
    top.scale.set(0.45, 0.6, 0.45);
    top.position.y = 0.72;
    g.add(top);
    return g;
  }

  springView() {
    const obj = this.instance('spring', { w: 0.95 });
    const holder = this.wrapGroup(obj);
    return {
      obj: holder,
      update: (en, x, y) => {
        holder.position.set(x + en.w / 2, -(y + en.h), 0);
        obj.scale.y = 1 - (en.compress || 0) * 0.55;
      },
    };
  }

  checkpointView() {
    const obj = this.instance('flag', { h: 1.7 });
    const mats = this.ownMaterials(obj);
    let reached = null;
    return {
      obj,
      update: (en) => {
        obj.position.set(en.tx + 0.5, -(en.ty + 1), -0.35);
        if (reached !== en.reached) {
          reached = en.reached;
          for (const m of mats) m.color.set(reached ? '#ffffff' : '#8a8a96');
        }
        obj.rotation.y = reached ? Math.sin(this.time * 3) * 0.25 : 0;
      },
    };
  }

  goalView(e) {
    const obj = new THREE.Group();
    const height = e.baseY - e.topY;
    // scratching post
    const sisalTex = this.tex('sisal', () => stripeCanvas('#d9b77a', '#b8925a', 12), true);
    sisalTex.repeat.set(1, height * 3);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, height, 14), this.mat('#ffffff', { map: sisalTex, rough: 1 }));
    pole.geometry.userData.own = true;
    pole.position.set(e.poleX, -e.baseY + height / 2, 0);
    pole.castShadow = true;
    obj.add(pole);
    const carpet = this.mat('#8a6cd8', { rough: 1 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.75, 0.22, 20), carpet);
    base.geometry.userData.own = true;
    base.position.set(e.poleX, -e.baseY + 0.11, 0);
    base.castShadow = true;
    obj.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 20), carpet);
    top.geometry.userData.own = true;
    top.position.set(e.poleX, -e.topY + 0.08, 0);
    obj.add(top);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), this.mat('#ff7fb8', { rough: 0.7 }));
    ball.geometry.userData.own = true;
    ball.position.set(e.poleX, -e.topY + 0.4, 0);
    obj.add(ball);
    // pennant
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(1.1, -0.3);
    shape.lineTo(0, -0.62);
    shape.closePath();
    const flagGeo = new THREE.ShapeGeometry(shape);
    flagGeo.userData.own = true;
    const flag = new THREE.Mesh(flagGeo, this.mat('#ff5a8a', { side: THREE.DoubleSide, rough: 0.9 }));
    flag.castShadow = true;
    obj.add(flag);
    // cat house
    if (ASSETS.house) {
      const house = this.instance('house', { h: 2.9 });
      house.position.set(e.houseX, -e.baseY, -0.9);
      obj.add(house);
      const sc = makeCanvas(256, 96);
      const ctx = sc.getContext('2d');
      ctx.fillStyle = '#fff4e0';
      ctx.fillRect(0, 0, 256, 96);
      ctx.strokeStyle = '#2a2433';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 246, 86);
      ctx.fillStyle = '#2a2433';
      ctx.font = 'bold 64px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MIKA', 128, 52);
      const signTex = this.trackLevel(canvasTexture(sc));
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.45), this.mat('#ffffff', { map: signTex }));
      sign.geometry.userData.own = true;
      sign.position.set(e.houseX, -e.baseY + 3.15, -0.2);
      obj.add(sign);
    }
    let flagY = -height + 0.35;
    return {
      obj,
      always: true,
      update: (en, x, y, dt) => {
        if (en.reached) flagY = Math.min(-1.2, flagY + 12 * dt);
        flag.position.set(en.poleX + 0.12, -(en.baseY + flagY), 0.02);
        flag.rotation.y = Math.sin(this.time * 4) * 0.25;
      },
    };
  }

  birdView() {
    const obj = this.instance('chickToy', { h: 0.62 });
    const holder = this.wrapGroup(obj);
    return {
      obj: holder,
      update: (en, x, y) => {
        holder.position.set(x + en.w / 2, -(y + en.h) + Math.abs(Math.sin(this.time * 6)) * 0.08 * (en.talk || 0), -0.2);
        obj.rotation.y = en.facing > 0 ? Math.PI / 2 - 0.5 : -Math.PI / 2 + 0.5;
      },
    };
  }

  tunnelView() {
    const obj = new THREE.Group();
    const tex = this.tex('tunnel', () => stripeCanvas('#ff8a3d', '#ffd24a', 10, true), true);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.17, 10, 22, Math.PI), this.mat('#ffffff', { map: tex, rough: 0.6 }));
    arch.geometry.userData.own = true;
    arch.castShadow = true;
    obj.add(arch);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.6, 22, 0, Math.PI), this.mat('#1a1426', { basic: true }));
    hole.geometry.userData.own = true;
    hole.position.z = -0.08;
    obj.add(hole);
    const mats = this.ownMaterials(arch);
    return {
      obj,
      update: (en) => {
        obj.position.set(en.tx + 0.5, -(en.ty + 1), -0.1);
        for (const m of mats) if (m.emissive) m.emissive.setRGB(en.glow * 0.5, en.glow * 0.35, en.glow * 0.1);
      },
    };
  }

  platformView(e) {
    const g = new THREE.Group();
    if (this.M.semiKind === 'cloud') {
      const tiles = [];
      for (let i = 0; i < Math.round(e.w); i++) tiles.push([i, 0]);
      this.addCloudPuffs(g, tiles);
      g.children[0].position.z = 0.3;
    } else {
      const b = new GeoBuilder();
      b.box(0, -e.h, -0.9, e.w, 0, 0.45, { front: true, back: true, bottom: true, left: true, right: true }, 1);
      const t = new GeoBuilder();
      t.box(0, -e.h, -0.9, e.w, 0, 0.45, { top: true }, 1);
      for (const [builder, mat] of [[b, this.M.semi], [t, this.M.semiTop]]) {
        const geo = builder.build();
        geo.userData.own = true;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        g.add(mesh);
      }
    }
    if (e.type === 'fall') {
      const warn = new THREE.Mesh(new THREE.BoxGeometry(e.w * 0.9, 0.06, 0.05), this.mat('#ff5a5a', { emissive: '#ff2a2a', ei: 0.4 }));
      warn.geometry.userData.own = true;
      warn.position.set(e.w / 2, -e.h + 0.04, 0.42);
      g.add(warn);
    }
    return {
      obj: g,
      update: (en, x, y) => {
        g.visible = !en.gone;
        g.position.set(x + (en.shakeX || 0), -y, 0);
      },
    };
  }

  ballView(color, r, yarn, opacity = 1) {
    const obj = yarn ? this.yarnBall(r) : new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), this.mat(color, { transparent: opacity < 1, opacity, rough: 0.3 }));
    if (!yarn) obj.geometry.userData.own = true;
    const holder = this.wrapGroup(obj);
    obj.position.y = r;
    return {
      obj: holder,
      update: (en, x, y) => {
        holder.position.set(x + en.w / 2, -(y + en.h), 0.1);
        obj.rotation.z = -this.time * 10 * (en.vx >= 0 ? 1 : -1);
      },
    };
  }

  // ---------------------------------------------------------------- enemies
  enemyView(e) {
    let body;
    let anim = null;
    let yawBase = 0;
    switch (e.kind) {
      case 'cucumber':
        body = this.cucumber();
        break;
      case 'vacuum':
        body = this.vacuum(1);
        break;
      case 'dog': {
        const real = this.real;
        body = this.instance(real ? 'dogReal' : 'dogToy', real ? { l: 1.35, colors: { Dog: '#a8784e' } } : { h: 1.05 });
        anim = this.makeMixer(body, real ? { idle: 'DogArmature|Idle', walk: 'DogArmature|Walking' } : { idle: 'static', walk: 'walk', run: 'run' });
        yawBase = real ? 0 : Math.PI / 2;
        break;
      }
      case 'crow': {
        body = this.instance('parrotToy', { h: 0.75, tint: '#4a4a5c' });
        anim = this.makeMixer(body, { idle: 'run', walk: 'run' });
        yawBase = Math.PI / 2;
        break;
      }
      case 'hedgehog':
        body = this.hedgehog();
        break;
      case 'sprayer':
        body = this.sprayer();
        break;
      case 'boss':
        body = this.vacuum(3.1, true);
        break;
      default:
        body = new THREE.Mesh(new THREE.BoxGeometry(e.w, e.h, 0.6), this.mat('#ff00ff'));
    }
    const holder = new THREE.Group();
    const flipper = new THREE.Group();
    const yawG = new THREE.Group();
    yawG.add(body);
    flipper.add(yawG);
    holder.add(flipper);
    const mats = e.kind === 'boss' ? this.ownMaterials(body) : null;
    // models facing +x have their camera side at -90 degrees, Kenney pets face +z
    const front = yawBase ? 0 : -Math.PI / 2;
    let yaw = 0;
    let first = true;
    let dead = false;
    return {
      obj: holder,
      update: (en, x, y, dt) => {
        holder.position.set(x + en.w / 2, -(y + en.h), 0);
        // turn through the camera side: front = yaw that faces the camera
        const turn = Math.PI / 2 - (en.kind === 'dog' || en.kind === 'crow' ? 0.5 : 0.35);
        const tgt = front + (en.facing > 0 ? turn : -turn);
        if (first) {
          yaw = tgt;
          first = false;
        } else yaw = damp(yaw, tgt, 12, dt);
        yawG.rotation.y = yaw;
        flipper.rotation.set(0, 0, 0);
        flipper.scale.set(1, 1, 1);
        flipper.position.set(0, 0, 0);
        if (en.dead && !en.squashed) {
          flipper.rotation.z = Math.PI;
          flipper.position.y = en.h;
        } else if (en.squashed) flipper.scale.set(1.25, 0.32, 1.25);
        if (en.dancing && !en.dead) {
          const b = this.world.wonder.t * Math.PI * 4.07;
          flipper.position.y += Math.abs(Math.sin(b)) * 0.25;
          flipper.rotation.z = Math.sin(b) * 0.2;
        }
        const t = this.time + en.id * 0.7;
        if (anim) {
          const moving = Math.abs(en.vx) > 0.2;
          const fast = en.state === 'charge' || en.state === 'flee';
          anim.play(en.kind === 'crow' ? 'walk' : moving ? (fast && anim.has('run') ? 'run' : 'walk') : 'idle', fast ? 2 : 1);
          anim.mixer.update(dt);
          if (en.state === 'bark') flipper.position.y += Math.abs(Math.sin(t * 14)) * 0.12;
          if (en.state === 'dizzy') flipper.rotation.z = Math.sin(t * 6) * 0.15;
        }
        if (body.userData.animate) body.userData.animate(en, t, dt);
        if (mats && en.kind === 'boss') {
          const hot = en.state === 'overheat' ? 0.5 + Math.sin(t * 18) * 0.3 : 0;
          const fl = en.flash > 0 ? 1 : 0;
          for (const m of mats) if (m.emissive) m.emissive.setRGB(fl + hot, fl + hot * 0.35, fl);
          if (en.state === 'defeated') {
            flipper.position.x = (Math.random() - 0.5) * 0.2;
            if (Math.random() < 0.3) this.spawn(en.cx + (Math.random() - 0.5) * 2, en.cy, 1, { color: ['#6a6070', '#9a9098'], speed: 2, vy: 2, g: -1, life: 1, size: 0.4 });
          }
        }
        if (en.dead && !dead) dead = true;
      },
    };
  }

  makeMixer(obj, names) {
    const clips = obj.userData.anims || [];
    if (!clips.length) return null;
    const mixer = new THREE.AnimationMixer(obj);
    const actions = {};
    for (const [k, n] of Object.entries(names)) {
      const clip = clips.find((c) => c.name === n);
      if (clip) actions[k] = mixer.clipAction(clip);
    }
    let cur = null;
    return {
      mixer,
      has: (k) => !!actions[k],
      play: (k, speed = 1) => {
        const a = actions[k] || actions.walk || actions.idle;
        if (!a) return;
        a.timeScale = speed;
        if (cur === a) return;
        a.reset().play();
        if (cur) cur.crossFadeTo(a, 0.18, false);
        cur = a;
      },
    };
  }

  cucumber() {
    const g = new THREE.Group();
    const green = this.mat('#5fb04a', { rough: 0.6 });
    const dark = this.mat('#3f8a35', { rough: 0.7 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.42, 6, 14), green);
    body.geometry.userData.own = true;
    body.position.y = 0.53;
    body.castShadow = true;
    g.add(body);
    const bump = new THREE.SphereGeometry(0.045, 8, 6);
    bump.userData.own = true;
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const b = new THREE.Mesh(bump, dark);
      b.position.set(Math.cos(a) * 0.29, 0.3 + (i % 4) * 0.13, Math.sin(a) * 0.29);
      g.add(b);
    }
    const white = this.mat('#ffffff', { rough: 0.3 });
    const black = this.mat('#2a2433', { rough: 0.3 });
    const eyes = new THREE.Group();
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), white);
      eye.geometry.userData.own = true;
      eye.position.set(0.24, 0.72, side * 0.11);
      eyes.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), black);
      pupil.geometry.userData.own = true;
      pupil.position.set(0.32, 0.72, side * 0.11);
      eyes.add(pupil);
    }
    g.add(eyes);
    const feet = [];
    for (const side of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), dark);
      f.geometry.userData.own = true;
      f.scale.set(1.3, 0.6, 1);
      f.position.set(0, 0.05, side * 0.14);
      g.add(f);
      feet.push(f);
    }
    g.userData.animate = (en, t) => {
      const w = Math.abs(en.vx) > 0.1 ? t * 10 : 0;
      body.position.y = 0.53 + Math.abs(Math.sin(w)) * 0.04;
      feet[0].position.x = Math.sin(w) * 0.1;
      feet[1].position.x = -Math.sin(w) * 0.1;
      body.rotation.z = Math.sin(w) * 0.06;
    };
    return g;
  }

  vacuum(scale, boss = false) {
    const g = new THREE.Group();
    const s = scale;
    const shell = this.mat(boss ? '#6a5a8a' : '#4a4f5a', { rough: 0.35, metal: 0.5 });
    const top = this.mat(boss ? '#8a7aaa' : '#7a808c', { rough: 0.3, metal: 0.5 });
    const r = boss ? 1.45 : 0.45;
    const h = boss ? 1.5 : 0.32;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 28), shell);
    body.geometry.userData.own = true;
    body.position.y = h / 2 + 0.04;
    body.castShadow = true;
    g.add(body);
    const lidPivot = new THREE.Group();
    lidPivot.position.set(-r * 0.9, h + 0.04, 0);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.92, boss ? 0.25 : 0.06, 28), top);
    lid.geometry.userData.own = true;
    lid.position.set(r * 0.9, boss ? 0.125 : 0.03, 0);
    lid.castShadow = true;
    lidPivot.add(lid);
    g.add(lidPivot);
    const bumper = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, boss ? 0.12 : 0.05, 8, 32), this.mat('#2a2433', { rough: 0.6 }));
    bumper.geometry.userData.own = true;
    bumper.rotation.x = Math.PI / 2;
    bumper.position.y = boss ? 0.35 : 0.1;
    g.add(bumper);
    const lightMat = this.mat('#ff4a4a', { emissive: '#ff2020', ei: 1.2, rough: 0.2 });
    const eye = new THREE.Mesh(new THREE.SphereGeometry(boss ? 0.22 : 0.07, 12, 10), lightMat);
    eye.geometry.userData.own = true;
    eye.position.set(r * 0.85, h * 0.6, 0);
    g.add(eye);
    let button = null;
    if (boss) {
      // red button under the lid, crown on the lid, angry eyes and a nozzle
      button = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 20), this.mat('#ff3a3a', { emissive: '#ff1a1a', ei: 0.8, rough: 0.3 }));
      button.geometry.userData.own = true;
      button.position.y = h + 0.12;
      g.add(button);
      const gold = this.mat('#ffcf3a', { rough: 0.25, metal: 0.9, emissive: '#5a3a00', ei: 0.3 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 6), gold);
        c.geometry.userData.own = true;
        c.position.set(r * 0.9 + Math.cos(a) * 0.65, 0.5, Math.sin(a) * 0.65);
        lidPivot.add(c);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.1, 8, 24), gold);
      ring.geometry.userData.own = true;
      ring.rotation.x = Math.PI / 2;
      ring.position.set(r * 0.9, 0.28, 0);
      lidPivot.add(ring);
      const white = this.mat('#ffffff', { rough: 0.3 });
      const black = this.mat('#2a2433', { rough: 0.3 });
      for (const side of [-1, 1]) {
        const ew = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), white);
        ew.geometry.userData.own = true;
        ew.position.set(r * 0.82, h * 0.72, side * 0.42);
        g.add(ew);
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), black);
        p.geometry.userData.own = true;
        p.position.set(r * 0.82 + 0.17, h * 0.72, side * 0.42);
        g.add(p);
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.42), black);
        brow.geometry.userData.own = true;
        brow.position.set(r * 0.9, h * 0.72 + 0.3, side * 0.42);
        brow.rotation.x = side * 0.45;
        g.add(brow);
      }
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.8, 16), this.mat('#2a2433', { rough: 0.5 }));
      nozzle.geometry.userData.own = true;
      nozzle.rotation.z = -Math.PI / 2;
      nozzle.position.set(r + 0.3, 0.45, 0);
      g.add(nozzle);
      eye.visible = false;
    }
    g.userData.animate = (en, t) => {
      const on = en.state !== 'off';
      eye.visible = !boss && on;
      if (en.state === 'slide') g.rotation.y = t * 14;
      else g.rotation.y = 0;
      if (boss) {
        lidPivot.rotation.z = -(en.lid || 0) * 1.1;
        if (button) button.visible = (en.lid || 0) > 0.2;
        if (en.state === 'suck') g.position.x = Math.sin(t * 40) * 0.03;
        else g.position.x = 0;
      } else {
        body.position.y = h / 2 + 0.04 + (on ? Math.abs(Math.sin(t * 20)) * 0.01 : 0);
        g.rotation.z = en.state === 'off' ? 0.12 : 0;
      }
    };
    return g;
  }

  hedgehog() {
    const g = new THREE.Group();
    const brown = this.mat('#8a5a3a', { rough: 0.9 });
    const spike = this.mat('#4a3022', { rough: 0.9 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), brown);
    body.geometry.userData.own = true;
    body.scale.set(1.1, 0.95, 0.85);
    body.position.y = 0.06;
    body.castShadow = true;
    g.add(body);
    const cone = new THREE.ConeGeometry(0.06, 0.28, 5);
    cone.userData.own = true;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 1.1 - 0.15;
      const b = ((i * 7) % 5) / 5 - 0.5;
      const sp = new THREE.Mesh(cone, spike);
      const dir = new THREE.Vector3(-Math.cos(a), Math.sin(a), b * 0.9).normalize();
      sp.position.copy(dir.clone().multiplyScalar(0.36)).add(new THREE.Vector3(-0.04, 0.08, 0));
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.add(sp);
    }
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), this.mat('#e8c9a0', { rough: 0.8 }));
    snout.geometry.userData.own = true;
    snout.scale.set(1.3, 0.85, 0.9);
    snout.position.set(0.36, 0.2, 0);
    g.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), this.mat('#2a2433'));
    nose.geometry.userData.own = true;
    nose.position.set(0.56, 0.22, 0);
    g.add(nose);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), this.mat('#2a2433'));
      eye.geometry.userData.own = true;
      eye.position.set(0.4, 0.33, side * 0.1);
      g.add(eye);
    }
    g.userData.animate = (en, t) => {
      const w = Math.abs(en.vx) > 0.1 ? t * 12 : 0;
      g.position.y = Math.abs(Math.sin(w)) * 0.03;
    };
    return g;
  }

  sprayer() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.2, 16), this.mat('#5a6070', { rough: 0.5, metal: 0.4 }));
    base.geometry.userData.own = true;
    base.position.y = 0.1;
    base.castShadow = true;
    g.add(base);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 14), this.mat('#3fb06a', { rough: 0.5 }));
    body.geometry.userData.own = true;
    body.position.y = 0.45;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Group();
    head.position.y = 0.78;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), this.mat('#3fb06a', { rough: 0.5 }));
    ball.geometry.userData.own = true;
    head.add(ball);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 10), this.mat('#c9ced8', { rough: 0.3, metal: 0.7 }));
    nozzle.geometry.userData.own = true;
    nozzle.rotation.z = -Math.PI / 2;
    nozzle.position.x = 0.28;
    head.add(nozzle);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), this.mat('#ffffff'));
      eye.geometry.userData.own = true;
      eye.position.set(0.13, 0.08, side * 0.12);
      head.add(eye);
    }
    g.add(head);
    g.userData.animate = (en) => {
      const k = en.shootAnim || 0;
      nozzle.position.x = 0.28 - k * 0.08;
      head.rotation.z = k * 0.15;
    };
    return g;
  }

  // ---------------------------------------------------------------- player
  makePlayerView(p) {
    const real = this.real;
    const look = PLAYER_LOOKS[p.index] || PLAYER_LOOKS[0];
    const root = new THREE.Group();
    const yawG = new THREE.Group();
    root.add(yawG);
    const key = real ? 'catReal' : 'catToy';
    const model = real
      ? this.instance('catReal', { l: 1.2, colors: look.real })
      : this.instance('catToy', look.toy ? { h: 1, tint: look.toy } : { h: 1 });
    const mats = this.ownMaterials(model);
    yawG.add(model);
    const anim = this.makeMixer(model, real ? { idle: 'CatArmature|Idle', walk: 'CatArmature|Walking' } : { idle: 'static', walk: 'walk', run: 'run' });
    const size = model.userData.size;
    // accessories (beanie, dandelion fluff) follow the head: a bone of the realistic cat, the head part of the toy cat
    const headNode = model.getObjectByName(real ? 'Bone003' : 'body');
    const headOff = new THREE.Vector3(real ? 0.05 : 0, real ? 0.11 : 0, 0);
    root.updateMatrixWorld(true);
    if (headNode && !real) {
      const hb = new THREE.Box3().setFromObject(headNode);
      const hp = headNode.getWorldPosition(new THREE.Vector3());
      const hc = hb.getCenter(new THREE.Vector3());
      // the toy cat is one cube: sit on its top, towards the face
      headOff.set(hc.x - hp.x, hb.max.y - hp.y - 0.03, hc.z - hp.z + (hb.max.z - hb.min.z) * 0.18);
    }
    const acc = new THREE.Group();
    acc.position.set(real ? size.x * 0.38 : 0, size.y * 0.8, 0);
    yawG.add(acc);
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), this.mat('#bfe8ff', { transparent: true, opacity: 0.3, rough: 0.05 }));
    bubble.geometry.userData.own = true;
    bubble.visible = false;
    root.add(bubble);
    const glider = this.dandelionPuff(false);
    glider.scale.setScalar(1.15);
    glider.visible = false;
    root.add(glider);
    this.root.add(root);
    const tagMat = this.trackLevel(new THREE.SpriteMaterial({ map: this.tagTexture(p.index), depthTest: false, depthWrite: false, toneMapped: false, transparent: true }));
    const tag = new THREE.Sprite(tagMat);
    tag.scale.set(0.42, 0.525, 1);
    tag.renderOrder = 10;
    tag.visible = false;
    this.root.add(tag);
    return {
      obj: root, yawG, model, mats, anim, acc, accForm: null, bubble, glider, key, headNode, headOff, tag, blob: this.makeBlob(),
      // yaw that faces the camera, and how far Mika turns sideways from it
      front: real ? -Math.PI / 2 : 0,
      turn: real ? Math.PI / 2 - 0.45 : Math.PI / 2 - 0.5,
      yaw: real ? -0.45 : Math.PI / 2 - 0.5,
      base: real ? { small: 0.95, big: 1.4 } : { small: 0.95, big: 1.45 },
      p,
    };
  }

  accessory(form, real) {
    const g = new THREE.Group();
    if (form === 'yarn') {
      const red = this.mat('#e8504a', { rough: 0.95 });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), red);
      cap.geometry.userData.own = true;
      cap.scale.set(1.15, 1, 1.15);
      g.add(cap);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 20), this.mat('#f4f1ec', { rough: 1 }));
      rim.geometry.userData.own = true;
      rim.rotation.x = Math.PI / 2;
      g.add(rim);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), this.mat('#f4f1ec', { rough: 1 }));
      pom.geometry.userData.own = true;
      pom.position.y = 0.22;
      g.add(pom);
    } else if (form === 'dandelion') {
      const fluff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), this.mat('#ffffff', { rough: 1, emissive: '#ffffff', ei: 0.25, flat: true }));
      fluff.geometry.userData.own = true;
      fluff.position.y = 0.06;
      g.add(fluff);
      const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 18), this.mat('#fffbe8', { rough: 1 }));
      ruff.geometry.userData.own = true;
      ruff.rotation.x = Math.PI / 2;
      ruff.position.y = -0.25;
      g.add(ruff);
    }
    g.scale.setScalar(real ? 0.62 : 1.1);
    return g;
  }

  updatePlayer(alpha, dt) {
    const w = this.world;
    if (!this.pvs) this.pvs = [];
    const drop = (v) => {
      this.root.remove(v.obj, v.tag, v.blob);
      disposeObject(v.obj);
      disposeObject(v.blob);
    };
    for (let i = 0; i < w.players.length; i++) {
      const p = w.players[i];
      let v = this.pvs[i];
      if (!v || v.p !== p || v.style !== this.style) {
        if (v) drop(v);
        v = this.makePlayerView(p);
        v.style = this.style;
        this.pvs[i] = v;
      }
      this.updateOnePlayer(v, p, alpha, dt);
    }
    while (this.pvs.length > w.players.length) drop(this.pvs.pop());
  }

  updateOnePlayer(v, p, alpha, dt) {
    const w = this.world;
    const root = v.obj;
    const shown = p.visible && p.state !== 'out';
    root.visible = shown && !(p.hurtTimer > 0 && Math.floor(this.time * 18) % 2 === 0);
    v.tag.visible = false;
    if (!shown) {
      v.blob.visible = false;
      return;
    }
    const g = w.gravityDir;
    const x = lerp(p.prevX, p.x, alpha);
    const y = lerp(p.prevY, p.y, alpha);
    const feet = g > 0 ? y + p.h : y;
    root.position.set(x + p.w / 2, -feet, 0);
    // form and scale
    let form = p.form;
    const giantK = p.giantT;
    if (giantK > 0.02 && form === 'small') form = 'big';
    let s = form === 'small' ? v.base.small : v.base.big;
    s *= 1 + (GIANT_SCALE - 1) * giantK;
    // accessories
    if (v.accForm !== form) {
      v.acc.clear();
      if (form === 'yarn' || form === 'dandelion') v.acc.add(this.accessory(form, this.real));
      v.accForm = form;
    }
    // pose
    let anim = 'idle';
    let speed = 1;
    let tilt = 0;
    let sx = 1;
    let sy = 1;
    let lift = 0;
    let roll = 0;
    if (p.state === 'dead') {
      roll = Math.PI;
      lift = p.h;
    } else if (p.state === 'goal') {
      const ph = p.goalPhase;
      if (ph === 'slide') tilt = Math.PI / 2 * 0.8;
      else anim = ph === 'hop' ? 'idle' : 'walk';
    } else if (p.state === 'tunnel') anim = 'walk';
    else if (p.state === 'pound') {
      if (p.poundPhase === 'spin') roll = (p.spin || 0) * Math.PI * 2;
      else {
        sx = 1.1;
        sy = 0.85;
      }
    } else if (p.crouch) {
      sy = 0.62;
      sx = 1.12;
    } else if (p.wallDir) tilt = 1.0;
    else if (!p.onGround) {
      const vy = p.vy * g;
      tilt = clamp(-vy * 0.035, -0.45, 0.5);
      anim = p.gliding || p.floating ? 'idle' : 'walk';
      speed = 0.4;
    } else if (Math.abs(p.vx) > 6.8) {
      anim = v.anim && v.anim.has('run') ? 'run' : 'walk';
      speed = Math.abs(p.vx) / (v.anim && v.anim.has('run') ? 8 : 4.2);
    } else if (Math.abs(p.vx) > 0.3) {
      anim = 'walk';
      speed = Math.max(0.6, Math.abs(p.vx) / 4.5);
    }
    if (v.anim) {
      v.anim.play(anim, speed);
      v.anim.mixer.update(dt);
    }
    if (v.headNode && v.acc.children.length) {
      v.obj.updateMatrixWorld(true);
      v.headNode.getWorldPosition(this._v);
      v.yawG.worldToLocal(this._v);
      v.acc.position.copy(this._v).add(v.headOff);
    }
    const sq = clamp(p.squash || 0, -0.4, 0.45);
    sx *= 1 + sq * 0.5;
    sy *= 1 - sq * 0.5;
    // facing with a slight turn towards the camera
    const target = v.front + (p.facing > 0 ? v.turn : -v.turn);
    v.yaw = damp(v.yaw, target, 14, dt);
    v.yawG.rotation.y = v.yaw;
    root.scale.set(s * sx, s * sy * g, s);
    root.rotation.set(0, 0, 0);
    root.rotation.z = (tilt * p.facing) + roll;
    if (lift) root.position.y += lift * (g > 0 ? 1 : -1) * 0.5;
    // tunnel: sink into / rise out of the ground
    if (p.state === 'tunnel' && p.tunnel) {
      const tu = p.tunnel;
      const k = clamp(tu.t / 0.45, 0, 1);
      const ref = tu.phase === 'in' ? tu.from : tu.to;
      root.position.y = -(ref.ty + 1) - (tu.phase === 'in' ? k : 1 - k) * p.h * 1.2;
    }
    // star power: rainbow glow
    const star = p.starTimer > 0;
    if (star || v.wasStar) {
      const hue = (this.time * 1.2) % 1;
      for (const m of v.mats) {
        if (!m.emissive) continue;
        if (star) m.emissive.setHSL(hue, 1, 0.35);
        else m.emissive.set('#000000');
      }
      if (star && Math.random() < 0.4) this.spawn(p.cx + (Math.random() - 0.5) * p.w, p.cy + (Math.random() - 0.5) * p.h, 1, { color: `hsl(${Math.floor(hue * 360)},90%,70%)`, speed: 0.5, g: 0, life: 0.4, size: 0.1 });
      v.wasStar = star;
    }
    // rescue bubble and dandelion glider
    v.bubble.visible = p.state === 'rescue' || p.state === 'bubble';
    if (v.bubble.visible) {
      v.bubble.scale.setScalar(p.h * 0.9 / s);
      v.bubble.position.y = p.h * 0.5 / s;
    }
    if (v.glider) {
      v.glider.visible = !!p.gliding;
      v.glider.position.set(0, 0.5, 0);
      v.glider.rotation.z = Math.sin(this.time * 3) * 0.1;
    }
    if (this.playerLight && p === w.player) this.playerLight.position.set(p.cx, -p.cy + 1, 2.5);
    this.updateBlob(v.blob, p, x, y);
    // number tag above the head in multiplayer
    if (w.multi && p.state !== 'dead') {
      const top = g > 0 ? y : y + p.h;
      const lift = (p.state === 'bubble' ? p.h * 0.5 + 0.75 : 0.55) * (1 + (GIANT_SCALE - 1) * p.giantT * 0.6);
      v.tag.visible = true;
      v.tag.position.set(x + p.w / 2, -(top - lift * g), 0.6);
      v.tag.center.set(0.5, g > 0 ? 0 : 1);
      v.tag.material.rotation = g > 0 ? 0 : Math.PI;
    }
  }

  updateBlob(b, p, x, y) {
    if (!b) return;
    const w = this.world;
    const g = w.gravityDir;
    b.visible = false;
    if (!p.visible || p.state === 'dead' || p.state === 'tunnel' || p.state === 'rescue' || p.state === 'bubble' || p.state === 'out') return;
    const tx = Math.floor(x + p.w / 2);
    const feet = g > 0 ? y + p.h : y;
    let surf = null;
    let tile = T.EMPTY;
    if (g > 0) {
      for (let ty = Math.max(0, Math.floor(feet - 0.05)); ty <= Math.floor(feet) + 12 && ty < w.h; ty++) {
        if (w.isStandable(tx, ty) && ty >= feet - 0.06) {
          surf = ty;
          tile = w.tile(tx, ty);
          break;
        }
      }
    } else {
      for (let ty = Math.floor(feet + 0.05); ty >= Math.floor(feet) - 12 && ty >= 0; ty--) {
        if (SOLID.has(w.tile(tx, ty))) {
          surf = ty + 1;
          break;
        }
      }
    }
    if (surf === null) return;
    const k = clamp(1 - Math.abs(surf - feet) / 7, 0.25, 1);
    // grass caps stick out a little above the tile
    const lift = g > 0 && tile === T.GROUND && !STATIC_SOLID.has(w.tile(tx, surf - 1)) ? 0.085 : 0.015;
    b.visible = true;
    b.position.set(x + p.w / 2, g > 0 ? -surf + lift : -surf - 0.015, 0.05);
    b.rotation.x = g > 0 ? 0 : Math.PI;
    const size = (p.giant ? 2.2 : p.big ? 1.15 : 1) * k;
    b.scale.set(size, 1, size * 0.75);
    b.material.opacity = 0.85 * k;
  }

  // ---------------------------------------------------------------- events
  handleEvent(ev) {
    const w = this.world;
    if (!w) return;
    const p = w.player;
    switch (ev.type) {
      case 'jump':
      case 'walljump':
        this.spawn(ev.x, ev.y, 5, { color: '#ffffff', speed: 1.5, flat: true, g: 1, life: 0.35, size: 0.12 });
        break;
      case 'land':
        if (ev.strength > 10) this.spawn(ev.x, ev.y, 7, { color: '#f4efe6', speed: 2, flat: true, g: 1, life: 0.4, size: 0.14 });
        break;
      case 'airjump':
      case 'puff':
        this.spawn(ev.x, ev.y + 0.3, 10, { color: ['#ffffff', '#dff4ff'], speed: 2.4, g: 0, life: 0.45, size: 0.14 });
        break;
      case 'coin':
        this.spawn(ev.x, ev.y, 8, { color: ev.wonder ? ['#e2b8ff', '#ffffff'] : ['#ffe066', '#fff6c0'], speed: 3, g: 2, life: 0.4, size: 0.1 });
        break;
      case 'popCoin':
        this.popCoin(ev.tx + 0.5, ev.down ? ev.ty + 1.5 : ev.ty - 0.5, ev.down);
        break;
      case 'bigcoin':
      case 'stone':
        this.spawn(ev.x, ev.y, 26, { color: ev.type === 'stone' ? ['#fff0b0', '#c4b0ff', '#ffffff'] : ['#ff9fd0', '#ffffff', '#ffe066'], speed: 5, g: 1, life: 0.8, size: 0.14 });
        this.flashScreen('#ffffff', 0.35);
        break;
      case 'stoneAppear':
        this.spawn(ev.x, ev.y, 18, { color: ['#fff0b0', '#ffffff'], speed: 3.5, g: 0, life: 0.6, size: 0.12 });
        break;
      case 'stomp':
      case 'enemyDie':
      case 'kick':
        this.spawn(ev.x ?? p.cx, ev.y ?? p.y + p.h, 10, { color: ['#fff6a8', '#ffffff', '#ffd24a'], speed: 4, g: 2, life: 0.35, size: 0.12 });
        break;
      case 'break':
        this.spawn(ev.tx + 0.5, ev.ty + 0.5, 12, { color: this.real ? ['#b8895a', '#8a6038', '#d8b07a'] : ['#e0a060', '#b87a40', '#ffd08a'], speed: 6, vy: 4, g: 18, life: 0.9, size: 0.2, spread: 0.6, shrink: false });
        break;
      case 'powerup':
        this.spawn(p.cx, p.cy, 22, { color: ['#ffe066', '#ff7fb8', '#7fe8ff', '#ffffff'], speed: 4, g: 0, life: 0.6, size: 0.12 });
        this.flashScreen('#ffffff', 0.25);
        break;
      case 'star':
        this.spawn(p.cx, p.cy, 26, { color: ['#ff5a5a', '#ffd24a', '#5aff8a', '#5ab8ff', '#c45aff'], speed: 5, g: 0, life: 0.7, size: 0.13 });
        break;
      case 'powerdown':
      case 'poof':
      case 'shrink':
        this.spawn(ev.x ?? p.cx, ev.y ?? p.cy, 12, { color: ['#d8d0dc', '#ffffff'], speed: 2.5, g: -1, life: 0.6, size: 0.22 });
        break;
      case 'yarnPop':
        this.spawn(ev.x, ev.y, 8, { color: ['#e8504a', '#ff8a7a'], speed: 3, g: 6, life: 0.4, size: 0.1 });
        break;
      case 'pound':
        this.spawn(ev.x, ev.y, 16, { color: '#f4efe6', speed: 5, flat: true, g: 1, life: 0.5, size: 0.18 });
        break;
      case 'checkpoint':
      case 'goal':
      case 'clear':
        this.spawn(ev.x ?? p.cx, ev.y ?? p.y, 40, { color: ['#ff5a8a', '#ffd24a', '#5ab8ff', '#5aff8a', '#c45aff', '#ffffff'], speed: 7, vy: 3, g: 7, life: 1.6, size: 0.16, shrink: false });
        break;
      case 'life':
        this.spawn(ev.x, ev.y, 14, { color: ['#7dffb0', '#ffffff'], speed: 3, g: -1, life: 0.8, size: 0.12 });
        break;
      case 'wonderStart':
        this.flashScreen('#ffffff', 0.9);
        this.spawn(ev.x, ev.y, 40, { color: ['#ff7fb8', '#c49bff', '#6fd0ff', '#ffe066'], speed: 8, g: 0, life: 1, size: 0.16 });
        break;
      case 'wonderEnd':
        this.flashScreen('#ffffff', 0.4);
        break;
      case 'splash':
      case 'splashSmall':
        this.spawn(ev.x, ev.y, ev.type === 'splash' ? 18 : 6, { color: ['#7cc4ff', '#ffffff'], speed: 4, vy: 4, g: 14, life: 0.6, size: 0.12 });
        break;
      case 'bossHit':
        this.flashScreen('#ffffff', 0.5);
        this.spawn(ev.x ?? p.cx, ev.y ?? p.cy, 20, { color: ['#ffd24a', '#ffffff', '#ff8a3d'], speed: 6, g: 4, life: 0.6, size: 0.16 });
        break;
      case 'bossDefeated':
      case 'bossGone':
        this.flashScreen('#ffffff', 0.7);
        this.spawn(ev.x ?? p.cx, ev.y ?? p.cy, 50, { color: ['#ff8a3d', '#ffd24a', '#6a6070', '#ffffff'], speed: 8, g: 3, life: 1.2, size: 0.25 });
        break;
      case 'steam':
        this.spawn(ev.x ?? p.cx, ev.y ?? p.cy, 10, { color: ['#ffffff', '#e0e0e8'], speed: 2, vy: 3, g: -2, life: 0.9, size: 0.3 });
        break;
      case 'bubble':
      case 'bubblePop':
        this.spawn(p.cx, p.cy, 10, { color: ['#bfe8ff', '#ffffff'], speed: 2.5, g: -1, life: 0.6, size: 0.12 });
        break;
      case 'die':
        this.spawn(ev.x, ev.y, 10, { color: ['#ffffff', '#ffd6e0'], speed: 3, g: 0, life: 0.5, size: 0.14 });
        break;
      case 'tunnel':
        this.spawn(p.cx, p.y + p.h, 8, { color: '#f4efe6', speed: 2, flat: true, g: 1, life: 0.4, size: 0.14 });
        break;
      case 'tileChange': {
        this.syncBlock(ev.tx, ev.ty);
        const idx = ev.ty * w.w + ev.tx;
        const old = this.tileCopy ? this.tileCopy[idx] : T.EMPTY;
        if (this.tileCopy) this.tileCopy[idx] = ev.tile;
        if (TERRAIN.has(old) || TERRAIN.has(ev.tile)) {
          this.rebuildChunkAt(ev.tx);
          if (ev.tx % CHUNK === 0) this.rebuildChunkAt(ev.tx - 1);
          if (ev.tx % CHUNK === CHUNK - 1) this.rebuildChunkAt(ev.tx + 1);
        }
        break;
      }
    }
  }

  popCoin(x, y, down) {
    const obj = this.instance(this.real ? 'coinReal' : 'coinToy', { w: 0.6, center: true });
    obj.position.set(x, -y, 0.2);
    this.root.add(obj);
    this.fx.push({ obj, t: 0, life: 0.55, vy: down ? -6 : 9, y: -y, coin: true });
  }

  updateFx(dt) {
    const keep = [];
    for (const f of this.fx) {
      if (f.keep) {
        if (f.spin) f.obj.rotation.z += f.spin * dt;
        if (f.float) f.obj.position.y = f.float.base + Math.sin(this.time * 0.4 + f.float.ph) * 0.8;
        keep.push(f);
        continue;
      }
      f.t += dt;
      if (f.t >= f.life) {
        this.root.remove(f.obj);
        disposeObject(f.obj);
        if (f.coin) this.spawn(f.obj.position.x, -f.obj.position.y, 6, { color: ['#ffe066', '#ffffff'], speed: 2, g: 0, life: 0.3, size: 0.09 });
        continue;
      }
      f.vy -= 30 * dt;
      f.obj.position.y += f.vy * dt;
      f.obj.rotation.y += dt * 18;
      keep.push(f);
    }
    this.fx = keep;
  }

  // ---------------------------------------------------------------- frame
  render(alpha, dt) {
    const w = this.world;
    if (!w) return;
    this.time += dt;
    const t = this.time;
    const cam = w.camera;
    const camX = lerp(cam.prevX ?? cam.x, cam.x, alpha);
    const camY = lerp(cam.prevY ?? cam.y, cam.y, alpha);
    this.wk = damp(this.wk, w.wonder.active ? 1 : 0, 2.5, dt);
    this.flipK = damp(this.flipK, w.gravityDir < 0 ? 1 : 0, 5, dt);
    let sy = Math.cos(this.flipK * Math.PI);
    if (Math.abs(sy) < 0.03) sy = sy < 0 ? -0.03 : 0.03;
    this.root.scale.y = sy;
    const cx = camX + this.vw / 2;
    const cy = -(camY + this.vh / 2);
    const shake = cam.shake > 0 ? cam.shake * 0.35 : 0;
    const shx = shake ? (Math.random() - 0.5) * shake : 0;
    const shy = shake ? (Math.random() - 0.5) * shake : 0;
    const d = this.dist;
    this.camera.position.set(cx + shx, cy * sy + ELEV + shy, Math.sqrt(Math.max(1, d * d - ELEV * ELEV)));
    this.camera.lookAt(cx + shx, cy * sy + shy, 0);
    this.root.updateMatrixWorld();
    if (this.rs) {
      // screen height of the horizon (the camera looks down a little): the sky backdrop lines up with it
      const pitch = Math.atan2(ELEV, Math.sqrt(Math.max(1, d * d - ELEV * ELEV)));
      const horizon = 0.5 - (0.5 * Math.tan(pitch)) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      this.rs.update(this, dt, camX, horizon);
    }
    // follow light, sky objects and background parallax
    if (this.sun) {
      this.sun.target.position.set(cx, cy, 0);
      this.sun.position.set(cx + this.sunDir.x * 30, cy + this.sunDir.y * 30, this.sunDir.z * 30);
    }
    for (const o of [this.sunSprite, this.moon]) {
      if (!o) continue;
      const f = o.userData.follow;
      o.position.set(cx * 0.9 + f.dx, cy + f.dy, f.z);
    }
    // wonder lighting
    const moonK = w.wonder.type === 'moon' ? this.wk : 0;
    this.scene.backgroundIntensity = 1 - moonK * 0.55;
    if (this.sun) this.sun.intensity = this.sunBase * (1 - moonK * 0.45);
    if (this.hemi) {
      const wt = w.wonder.type;
      this.hemi.color.copy(this.hemiBase.sky);
      this.hemi.groundColor.copy(this.hemiBase.ground);
      this.hemi.intensity = this.hemiBase.i;
      if (this.wk > 0.01) {
        if (wt === 'disco') {
          this._c.setHSL((t * 0.6) % 1, 0.9, 0.6);
          this.hemi.color.lerp(this._c, this.wk * 0.8);
          this.hemi.intensity = this.hemiBase.i * (1 + this.wk * 0.3 * Math.sin(t * 8));
        } else if (wt === 'moon') {
          this._c.set('#9c8cff');
          this.hemi.color.lerp(this._c, this.wk * 0.7);
          this.hemi.intensity = this.hemiBase.i * (1 - this.wk * 0.25);
        } else if (wt === 'giant') {
          this._c.set('#ffe0b0');
          this.hemi.color.lerp(this._c, this.wk * 0.4);
        } else if (wt === 'flip') {
          this._c.set('#b8f0ff');
          this.hemi.color.lerp(this._c, this.wk * 0.5);
        }
      }
    }
    // chunk visibility
    const vx0 = camX - 14;
    const vx1 = camX + this.vw + 14;
    for (const g of this.chunks) g.visible = g.userData.x1 >= vx0 && g.userData.x0 <= vx1;
    // blocks (bump animation, sheen)
    const bumps = w.bumps;
    for (const [idx, b] of this.blocks) {
      const vis = b.x >= vx0 && b.x <= vx1;
      b.obj.visible = vis;
      if (!vis) continue;
      let off = 0;
      const bt = bumps.get(idx);
      if (bt !== undefined) {
        const k = (w.time - bt) / 0.22;
        if (k >= 0 && k < 1) off = Math.sin(k * Math.PI) * 0.32;
      }
      b.obj.position.y = -(b.y + 0.5) + off * w.gravityDir;
      if (b.type === T.PAW) {
        const ph = (t + hash2(b.x, b.y, 5) * 2.6) % 2.6;
        b.obj.material = this.M.paw[ph < 0.32 ? 1 + Math.floor((ph / 0.32) * 4) : 0];
      }
    }
    // entities
    const seen = new Set();
    for (const e of w.entities) {
      if (e.removed) continue;
      let v = this.views.get(e);
      if (!v) {
        v = this.makeView(e);
        if (!v) continue;
        this.views.set(e, v);
        this.root.add(v.obj);
      }
      seen.add(e);
      const near = v.always || (e.x + e.w >= vx0 && e.x <= vx1);
      v.obj.visible = near;
      if (!near) continue;
      const x = e.prevX !== undefined ? lerp(e.prevX, e.x, alpha) : e.x;
      const y = e.prevY !== undefined ? lerp(e.prevY, e.y, alpha) : e.y;
      v.update(e, x, y, dt);
    }
    for (const [e, v] of this.views) {
      if (!seen.has(e)) {
        this.root.remove(v.obj);
        disposeObject(v.obj);
        this.views.delete(e);
      }
    }
    this.updatePlayer(alpha, dt);
    this.updateWonderFx(dt);
    this.updateFx(dt);
    this.updateParticles(dt);
    this.updateAmbient(dt, cx, cy);
    // flash overlay
    if (this.flash > 0.01) {
      this.flashMesh.visible = true;
      this.flashMesh.material.color.copy(this.flashColor);
      this.flashMesh.material.opacity = Math.min(1, this.flash);
      this.flash = Math.max(0, this.flash - dt * 2.2);
    } else this.flashMesh.visible = false;
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
    this.autoResolution(dt);
  }

  /** Lowers the resolution while frames take too long and raises it again when there is room. */
  autoResolution(dt) {
    if (!(dt > 0) || dt >= 0.1) return;
    const p = this.perf;
    p.ema += (dt - p.ema) * 0.05;
    if (p.ema > 1 / 48) {
      p.slow += dt;
      p.fast = 0;
    } else if (p.ema < 1 / 57) {
      p.fast += dt;
      p.slow = 0;
    } else {
      p.slow = 0;
      p.fast = 0;
    }
    if (p.slow > 1.5 && this.dprScale > 0.55) {
      this.dprScale = Math.max(0.55, this.dprScale * 0.85);
      p.slow = 0;
      p.ema = 1 / 55;
      this.resize();
    } else if (p.fast > 5 && this.dprScale < 1) {
      this.dprScale = Math.min(1, this.dprScale * 1.12);
      p.fast = 0;
      this.resize();
    }
  }

  destroy() {
    this.world = null;
    try {
      this.clearLevel();
    } catch {
      /* ignore */
    }
    for (const d of this.disposables) {
      try {
        d.dispose();
      } catch {
        /* ignore */
      }
    }
    for (const m of this.matCache.values()) m.dispose();
    this.matCache.clear();
    if (this.composer && this.composer.dispose) this.composer.dispose();
    this.renderer.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch {
      /* ignore */
    }
    this.renderer.domElement.remove();
  }
}
