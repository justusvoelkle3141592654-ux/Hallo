// Realistic look for the 3D renderer: Poly Haven ground textures, plant pictures rendered from
// Poly Haven models, sky backdrops, image based lighting and a landscape behind the level.
// Renderer3D creates one RealScenery per world theme and calls build() for every level.
import * as THREE from '../../vendor/three.bundle.min.js';
import { T } from '../config.js';
import { loadTexSet, loadPlants, loadSky } from './assets.js';

const ZF = 0.55; // front face of the level terrain (as in render3d.js)
const ZB = -2.6; // back face of the level terrain
const M2U = 2.2; // metres to game units: Mika is a cat of about half a metre

// ------------------------------------------------------------------ small maths
function hash(x, y, s = 0) {
  let h = Math.imul((x | 0) ^ 0x27d4eb2d, 0x85ebca6b) ^ Math.imul(((y | 0) + 0x165667b1) | 0, 0xc2b2ae35) ^ Math.imul((s | 0) + 7, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s);
  const b = hash(xi + 1, yi, s);
  const c = hash(xi, yi + 1, s);
  const d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(x, y, s = 0) {
  return vnoise(x, y, s) * 0.55 + vnoise(x * 2.07, y * 2.07, s + 1) * 0.28 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.17;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// ------------------------------------------------------------------ theme settings
// Plant sprite groups by name prefix (see assets/real/plants/plants.json).
const GROUPS = {
  grass: ['grass_medium_01_'],
  dead: ['grass_bermuda_01_'],
  flowers: ['dandelion_01_', 'celandine_01_', 'flower_gazania_'],
  ferns: ['fern_02_'],
  lowShrubs: ['shrub_01', 'shrub_04'],
  shrubs: ['shrub_02_'],
  saplings: ['fir_sapling_'],
  decid: ['island_tree_', 'tree_small_'],
  firs: ['fir_tree_01_'],
  logs: ['dead_tree_trunk_', 'tree_stump_'],
};

/**
 * Per theme: Poly Haven texture sets (front face, top, stone blocks, platforms, land behind the level and
 * its steep parts), plant groups, landscape kind and lighting (sun colour, intensity, direction; hemisphere
 * sky, ground, intensity; image based lighting strength).
 */
export const REAL = {
  meadow: {
    tex: { front: 'forest_ground_04', top: 'rocky_terrain_02', stone: 'stone_brick_wall_001', semi: 'weathered_brown_planks', land: 'rocky_terrain_02', steep: 'aerial_rocks_02' },
    pages: ['small', 'bushes', 'trees'],
    land: 'hills', hills: { amp: 0.07, rise: -0.012 },
    grass: ['grass'], grassDensity: 1, flowers: 0.35, ferns: 0.1,
    bushes: ['shrubs', 'shrubs', 'lowShrubs', 'logs'], trees: ['decid'], treeScale: 1.6,
    props: ['rock', 'rock', 'boulder'],
    sun: ['#fff0d8', 3.1, [-0.55, 0.85, 0.62]], hemi: ['#cfe0ff', '#4d5636', 0.3], env: 0.85,
  },
  sky: {
    tex: { front: 'aerial_rocks_02', top: 'rocky_terrain_02', stone: 'stone_brick_wall_001', land: 'rocky_terrain_02', steep: 'aerial_rocks_02' },
    pages: ['small', 'bushes', 'trees'],
    land: 'islands',
    grass: ['grass'], grassDensity: 1, flowers: 0.4, ferns: 0.05,
    bushes: ['shrubs', 'lowShrubs'], trees: ['decid'], treeScale: 1.4,
    props: ['rock', 'boulder'],
    sun: ['#fff3e0', 3.0, [-0.5, 0.85, 0.62]], hemi: ['#d8e6ff', '#7d8aa0', 0.35], env: 0.95,
  },
  cave: {
    tex: { front: 'rock_face_03', top: 'rocks_ground_02', stone: 'mossy_rock', land: 'rocks_ground_02', steep: 'rock_face_03' },
    pages: ['small'],
    land: 'cave',
    grass: [], grassDensity: 0, flowers: 0, ferns: 0.06,
    bushes: [], trees: [], props: ['rock', 'rock'],
    sun: ['#c4b4ff', 1.7, [0.3, 1, 0.55]], hemi: ['#8274c8', '#261d33', 1.0], env: 0.45, fog: '#151121', bg: '#07060c',
  },
  night: {
    tex: { front: 'forest_ground_04', top: 'brown_mud_leaves_01', stone: 'stone_brick_wall_001', semi: 'weathered_brown_planks', land: 'leafy_grass', steep: 'rock_face_03' },
    pages: ['small', 'bushes', 'trees'],
    land: 'hills', hills: { amp: 0.06, rise: -0.02 },
    grass: ['grass'], grassDensity: 0.8, flowers: 0.08, ferns: 0.12,
    bushes: ['shrubs', 'ferns', 'logs'], trees: ['decid'], treeScale: 1.6, lamps: true,
    props: ['rock', 'barrel', 'crate'],
    sun: ['#a9bcff', 1.25, [0.45, 0.9, 0.55]], hemi: ['#3c4c84', '#14121c', 0.5], env: 0.6, fog: '#20222e',
  },
  snow: {
    tex: { front: 'rocks_ground_04', top: 'snow_02', stone: 'stone_tiles_02', semi: 'weathered_brown_planks', land: 'snow_02', steep: 'rocks_ground_04' },
    pages: ['small', 'bushes', 'trees'],
    land: 'hills', hills: { amp: 0.15, rise: 0.02 },
    grass: ['dead'], grassDensity: 0.35, flowers: 0, ferns: 0,
    bushes: ['saplings', 'saplings', 'logs'], trees: ['firs'], treeScale: 0.7,
    props: ['boulder', 'rock'],
    sun: ['#ffffff', 1.9, [-0.5, 0.9, 0.55]], hemi: ['#dfe8f5', '#8d96a4', 0.45], env: 1.0,
  },
  factory: {
    tex: { front: 'concrete_floor_worn_001', top: 'metal_plate', stone: 'rusty_metal_02', land: 'concrete_floor_worn_001', steep: 'rusty_metal_02', wall: 'corrugated_iron' },
    pages: ['small'],
    land: 'factory', hills: { amp: 0.01, rise: 0 },
    grass: ['dead'], grassDensity: 0.25, flowers: 0, ferns: 0,
    bushes: [], trees: [], props: ['barrel', 'barrel', 'crate', 'trash'],
    sun: ['#ffb27a', 2.7, [-0.9, 0.5, 0.5]], hemi: ['#ffd2b0', '#3a2a28', 0.35], env: 0.8,
  },
};

// ------------------------------------------------------------------ shader patches
/**
 * Ground materials: large scale colour variation (hides texture repetition), optional rock on steep
 * slopes and darker block edges for stone blocks.
 */
function patchGround(mat, o) {
  const noise = o.noise ?? 0.2;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLPos;\nvarying vec3 vLNorm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLPos = transformed;\nvLNorm = objectNormal;');
    let decl = `
varying vec3 vLPos;
varying vec3 vLNorm;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;
    let body = `
vec2 gp = abs(vLNorm.y) > 0.5 ? vLPos.xz : (abs(vLNorm.x) > 0.5 ? vLPos.zy : vLPos.xy);
float gn = gNoise(gp * 0.09) * 0.6 + gNoise(gp * 0.31 + 7.0) * 0.4;
diffuseColor.rgb *= mix(${(1 - noise).toFixed(3)}, ${(1 + noise * 0.55).toFixed(3)}, gn);`;
    if (o.steep) {
      decl += '\nuniform sampler2D tSteep;\nuniform float steepScale;';
      body += `
float steepK = smoothstep(0.86, 0.62, normalize(vLNorm).y);
vec3 steepCol = texture2D(tSteep, vMapUv * steepScale).rgb;
diffuseColor.rgb = mix(diffuseColor.rgb, steepCol * mix(0.8, 1.1, gn), steepK);`;
      sh.uniforms.tSteep = { value: o.steep.map };
      sh.uniforms.steepScale = { value: o.steepScale ?? 0.8 };
    }
    if (o.blocks) {
      body += `
vec2 bf = abs(fract(vec2(vLPos.x, abs(vLNorm.z) > 0.5 ? vLPos.y : 0.5)) - 0.5) * 2.0;
float be = smoothstep(0.84, 0.99, max(bf.x, bf.y));
diffuseColor.rgb *= 1.0 - be * 0.45;`;
    }
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + decl).replace('#include <map_fragment>', '#include <map_fragment>\n' + body);
  };
  mat.customProgramCacheKey = () => `ground|${noise}|${o.steep ? 1 : 0}|${o.blocks ? 1 : 0}`;
}

/** Plant pictures: picks the sprite out of the page (per instance) and sways in the wind. */
function patchImpostor(mat, uTime) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRect;\nattribute float aWind;\nuniform float uTime;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
vec2 atlasUv = aRect.xy + uv * aRect.zw;
#ifdef USE_MAP
vMapUv = atlasUv;
#endif
#ifdef USE_NORMALMAP
vNormalMapUv = atlasUv;
#endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
float swayPh = instanceMatrix[3].x * 0.43 + instanceMatrix[3].z * 0.29;
float sway = sin(uTime * 1.35 + swayPh) * 0.7 + sin(uTime * 3.1 + swayPh * 1.7) * 0.3;
transformed.x += sway * aWind * position.y * position.y;
#endif`,
      );
  };
  mat.customProgramCacheKey = () => 'impostor';
}

// ------------------------------------------------------------------ level surface
/** Height of the ground along the level (top of the lowest solid run per column), smoothed, gaps filled. */
function surfaceProfile(w) {
  const z0 = w.zones[0];
  const n = w.w;
  const top = new Array(n).fill(null);
  const bottom = Math.min(w.h, z0.y1) - 1;
  for (let x = 0; x < n; x++) {
    let t = null;
    for (let y = bottom; y >= z0.y0; y--) {
      const k = w.tile(x, y);
      if (k === T.GROUND || k === T.STONE || k === T.ICE) t = y;
      else if (t !== null) break;
    }
    top[x] = t === null ? null : -t;
  }
  const known = top.map((v, i) => [i, v]).filter((e) => e[1] !== null);
  const fallback = -(z0.y1 - 1.5);
  const raw = new Float32Array(n);
  if (!known.length) raw.fill(fallback);
  else {
    let k = 0;
    for (let x = 0; x < n; x++) {
      while (k < known.length - 1 && known[k + 1][0] <= x) k++;
      const a = known[k];
      const b = known[Math.min(k + 1, known.length - 1)];
      if (x <= a[0]) raw[x] = a[1];
      else if (x >= b[0]) raw[x] = b[1];
      else raw[x] = lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
    }
  }
  const sm = new Float32Array(n);
  const R = 3;
  for (let x = 0; x < n; x++) {
    let s = 0;
    let c = 0;
    for (let i = -R; i <= R; i++) {
      const j = clamp(x + i, 0, n - 1);
      s += raw[j];
      c++;
    }
    sm[x] = s / c;
  }
  const sorted = Array.from(raw).sort((a, b) => a - b);
  const base = known.length ? sorted[Math.floor(sorted.length / 2)] : fallback;
  return {
    base,
    empty: !known.length,
    at(x) {
      const xi = clamp(x, 0, n - 1);
      const i = Math.floor(xi);
      const f = xi - i;
      return lerp(sm[i], sm[Math.min(n - 1, i + 1)], f);
    },
  };
}

// ------------------------------------------------------------------ geometry helpers
function ownGeo(g) {
  g.userData.own = true;
  return g;
}

/** Box with texture coordinates in world units (s units per texture repeat). */
function worldBox(w, h, d, s) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // face order: +x, -x, +y, -y, +z, -z (4 vertices each)
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / s, (uv.getY(i) * dims[f][1]) / s);
    }
  }
  return ownGeo(g);
}

let quadGeo = null;
function plantQuad() {
  if (!quadGeo) {
    quadGeo = new THREE.PlaneGeometry(1, 1);
    quadGeo.translate(0, 0.5, 0);
  }
  return quadGeo;
}

function cloudCanvas(seed) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const a = hash(i, 1, seed) * Math.PI * 2;
    const rr = Math.sqrt(hash(i, 2, seed));
    const x = 128 + Math.cos(a) * rr * 92;
    const y = 74 + Math.sin(a) * rr * 26 - (1 - rr) * 14;
    const r = 16 + hash(i, 3, seed) * 26 * (1.2 - rr);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.42)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.18)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // slightly darker underside
  g.globalCompositeOperation = 'source-atop';
  const shade = g.createLinearGradient(0, 40, 0, 120);
  shade.addColorStop(0, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(150,160,180,0.55)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ------------------------------------------------------------------ plant batches
/** Collects plant sprites and turns them into one instanced mesh per texture page. */
class PlantBatch {
  constructor(plants, groups) {
    this.plants = plants;
    this.groups = groups;
    this.items = new Map();
  }

  pick(group, r) {
    const list = this.groups[group];
    if (!list || !list.length) return null;
    return list[Math.floor(r * list.length) % list.length];
  }

  /** Add a sprite standing at (x, y, z). s: metres to units, o: { flip, wind, shadow, tint, maxH } */
  add(name, x, y, z, s, o = {}) {
    const sp = this.plants.sprites[name];
    if (!sp) return null;
    const page = this.plants.pages[sp.page];
    if (!page) return null;
    let w = sp.size[0] * s;
    let h = sp.size[1] * s;
    if (o.maxH && h > o.maxH) {
      w *= o.maxH / h;
      h = o.maxH;
    }
    const [pw, ph] = page.size;
    const [rx, ry, rw, rh] = sp.rect;
    let u0 = rx / pw;
    let du = rw / pw;
    const v0 = 1 - (ry + rh) / ph;
    const dv = rh / ph;
    const ox = o.flip ? 1 - sp.ox : sp.ox;
    if (o.flip) {
      u0 += du;
      du = -du;
    }
    const key = sp.page + (o.shadow ? '|s' : '');
    if (!this.items.has(key)) this.items.set(key, []);
    // pictures include a few pixels of margin below the stem: sink them a little
    this.items.get(key).push({ x: x + (0.5 - ox) * w, y: y - h * 0.015, z, w, h, rect: [u0, v0, du, dv], wind: o.wind ?? 0.03, tint: o.tint ?? 1 });
    return { w, h };
  }

  flush(r, parent, uTime, msaa) {
    const geo = plantQuad();
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const col = new THREE.Color();
    const mats = new Map();
    for (const [key, list] of this.items) {
      if (!list.length) continue;
      const [pageName, shadowFlag] = key.split('|');
      const page = this.plants.pages[pageName];
      let pm = mats.get(pageName);
      if (!pm) {
        const mat = new THREE.MeshStandardMaterial({ map: page.map, normalMap: page.normalMap, alphaTest: 0.5, roughness: 0.86, metalness: 0, envMapIntensity: 0.75 });
        mat.alphaToCoverage = !!msaa;
        patchImpostor(mat, uTime);
        const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: page.map, alphaTest: 0.5, side: THREE.DoubleSide });
        patchImpostor(depth, uTime);
        r.trackLevel(mat);
        r.trackLevel(depth);
        pm = { mat, depth };
        mats.set(pageName, pm);
      }
      const g = new THREE.BufferGeometry();
      g.setIndex(geo.index);
      g.setAttribute('position', geo.attributes.position);
      g.setAttribute('normal', geo.attributes.normal);
      g.setAttribute('uv', geo.attributes.uv);
      const rect = new Float32Array(list.length * 4);
      const wind = new Float32Array(list.length);
      list.forEach((it, i) => {
        rect.set(it.rect, i * 4);
        wind[i] = it.wind;
      });
      g.setAttribute('aRect', new THREE.InstancedBufferAttribute(rect, 4));
      g.setAttribute('aWind', new THREE.InstancedBufferAttribute(wind, 1));
      ownGeo(g);
      const mesh = new THREE.InstancedMesh(g, pm.mat, list.length);
      list.forEach((it, i) => {
        pos.set(it.x, it.y, it.z);
        scl.set(it.w, it.h, 1);
        m4.compose(pos, q, scl);
        mesh.setMatrixAt(i, m4);
        col.setRGB(it.tint, it.tint, it.tint * (0.96 + (i % 5) * 0.01));
        mesh.setColorAt(i, col);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = shadowFlag === 's';
      mesh.receiveShadow = true;
      if (mesh.castShadow) mesh.customDepthMaterial = pm.depth;
      parent.add(mesh);
    }
    this.items.clear();
  }
}

// ------------------------------------------------------------------ scenery
export class RealScenery {
  constructor(theme) {
    this.theme = theme;
    this.cfg = REAL[theme] || REAL.meadow;
    this.sets = {};
    this.plants = null;
    this.sky = null;
    this.ready = false;
    this.promise = null;
  }

  /** Loads everything this theme needs (once). */
  load(aniso, onProgress) {
    if (this.promise) return this.promise;
    const cfg = this.cfg;
    const ids = [...new Set(Object.values(cfg.tex))];
    let done = 0;
    const total = ids.length + 2;
    const step = () => {
      done++;
      if (onProgress) onProgress(done / total);
    };
    this.promise = Promise.all([
      ...ids.map((id) =>
        loadTexSet(id, aniso).then((s) => {
          this.sets[id] = s;
          step();
        }),
      ),
      loadPlants(cfg.pages).then((p) => {
        this.plants = p;
        step();
      }),
      loadSky(this.theme).then((s) => {
        this.sky = s;
        step();
      }),
    ]).then(() => {
      this.groups = {};
      for (const [g, prefixes] of Object.entries(GROUPS)) {
        this.groups[g] = Object.keys(this.plants.sprites)
          .filter((n) => prefixes.some((p) => n.startsWith(p)) && this.plants.pages[this.plants.sprites[n].page])
          .sort();
      }
      this.ready = true;
    });
    return this.promise;
  }

  // ---------------------------------------------------------------- materials
  std(r, set, o = {}) {
    const m = new THREE.MeshStandardMaterial({
      color: o.color || '#ffffff',
      map: set.map,
      normalMap: set.normalMap,
      aoMap: set.arm,
      roughnessMap: set.arm,
      metalnessMap: o.metal ? set.arm : null,
      roughness: o.rough ?? 1,
      metalness: o.metal ? 1 : 0,
      envMapIntensity: o.env ?? 1,
      vertexColors: !!o.vertexColors,
      transparent: !!o.transparent,
      opacity: o.opacity ?? 1,
    });
    if (o.normalScale) m.normalScale.set(o.normalScale, o.normalScale);
    patchGround(m, o);
    return r.trackLevel(m);
  }

  /** Terrain materials for the level (replace the painted ones of Renderer3D). */
  materials(r) {
    const cfg = this.cfg;
    const S = this.sets;
    const tx = cfg.tex;
    const M = {
      dirt: this.std(r, S[tx.front], { noise: 0.24 }),
      cap: this.std(r, S[tx.top], { noise: 0.2, metal: tx.top === 'metal_plate' }),
      stone: this.std(r, S[tx.stone], { noise: 0.1, blocks: true, metal: tx.stone === 'rusty_metal_02' }),
      backWall: this.std(r, S[tx.front], { noise: 0.2, color: '#77716c' }),
      water: r.trackLevel(new THREE.MeshStandardMaterial({ color: '#2b6d84', roughness: 0.07, metalness: 0, transparent: true, opacity: 0.7, envMapIntensity: 1.4, depthWrite: false })),
      waterTop: r.trackLevel(new THREE.MeshStandardMaterial({ color: '#5aa5bf', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.78, envMapIntensity: 1.6, depthWrite: false })),
    };
    if (tx.semi) {
      M.semiKind = 'box';
      M.semi = this.std(r, S[tx.semi], { noise: 0.12 });
      M.semiTop = this.theme === 'snow' ? this.std(r, S[tx.top], { noise: 0.1 }) : this.std(r, S[tx.semi], { noise: 0.12, color: '#f2e6da' });
    }
    if (this.theme === 'sky') {
      const cloud = r.trackLevel(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#dde6f2', emissiveIntensity: 0.16 }));
      M.semiKind = 'cloud';
      M.semi = cloud;
      M.semiTop = cloud;
    }
    return M;
  }

  // ---------------------------------------------------------------- level dressing
  /** Builds plants, props, landscape and backdrop for the renderer's current world. */
  build(r) {
    const w = r.world;
    const cfg = this.cfg;
    this.r = r;
    this.uTime = { value: 0 };
    this.prof = surfaceProfile(w);
    this.hills = cfg.hills || { amp: 0.06, rise: 0 };
    this.group = new THREE.Group();
    r.root.add(this.group);
    this.batch = new PlantBatch(this.plants, this.groups);
    this.density = r.qual.plants;
    this.buildEdges();
    this.buildLevelProps();
    if (cfg.land === 'hills' || cfg.land === 'factory') this.buildLand(-132);
    if (cfg.land === 'hills') this.buildForest();
    if (cfg.land === 'factory') this.buildFactory();
    if (cfg.land === 'islands') this.buildIslands();
    if (cfg.land === 'cave') this.buildCave();
    if (cfg.lamps) this.buildLamps();
    this.batch.flush(r, this.group, this.uTime, r.msaa);
  }

  /** Sky backdrop, fog and lighting values for the scene. */
  applySky(r) {
    const cfg = this.cfg;
    const sky = this.sky;
    const fogColor = cfg.fog || (sky && sky.meta.fog) || '#8a8f99';
    r.scene.background = sky && sky.backdrop ? sky.backdrop : new THREE.Color(cfg.bg || fogColor);
    r.scene.fog = new THREE.Fog(new THREE.Color(fogColor), r.dist + 8, r.dist + (cfg.land === 'cave' ? 60 : 136));
  }

  /** Called every frame: wind, sky backdrop position. */
  update(r, dt, camX, horizon) {
    if (this.uTime) this.uTime.value += dt;
    const sky = this.sky;
    const tex = sky && sky.backdrop;
    if (!tex || r.scene.background !== tex) return;
    const sa = r.cssW / r.cssH;
    const ia = 16 / 9;
    let rx = sa >= ia ? 1 : sa / ia;
    let ry = sa >= ia ? ia / sa : 1;
    rx *= 0.94;
    ry *= 0.94;
    const span = Math.max(1, r.world.w - r.vw);
    const pan = clamp(camX / span, 0, 1);
    // keep the backdrop's anchor row at the height of the 3D horizon
    let oy = 1 - sky.meta.anchor - (1 - horizon) * ry;
    oy = clamp(oy, 0, 1 - ry);
    tex.repeat.set(rx, ry);
    tex.offset.set((1 - rx) * pan, oy);
  }

  /** Grass, flowers and ferns along the top of the ground. */
  buildEdges() {
    const r = this.r;
    const w = r.world;
    const cfg = this.cfg;
    const b = this.batch;
    const dens = (cfg.grassDensity || 0) * this.density;
    const solid = (x, y) => {
      const t = w.tile(x, y);
      return t === T.GROUND || t === T.STONE || t === T.ICE;
    };
    const grassGroup = cfg.grass[0];
    for (let x = 0; x < w.w; x++) {
      for (let y = 1; y < w.h; y++) {
        if (w.tile(x, y) !== T.GROUND || solid(x, y - 1) || w.tile(x, y - 1) === T.WATER) continue;
        const top = -y + 0.05;
        if (grassGroup && dens > 0) {
          // short tufts in front of the play plane, so they never hide Mika's paws
          const nFront = Math.round((2 + hash(x, y, 1) * 2) * dens);
          for (let i = 0; i < nFront; i++) {
            const name = b.pick(grassGroup, hash(x, y, 10 + i));
            b.add(name, x + hash(x, y, 20 + i), top, ZF - 0.02 - hash(x, y, 30 + i) * 0.18, M2U * 0.9, { maxH: 0.2, flip: hash(x, y, 40 + i) > 0.5, wind: 0.05 });
          }
          const nTop = Math.round((3 + hash(x, y, 2) * 3) * dens);
          for (let i = 0; i < nTop; i++) {
            const name = b.pick(grassGroup, hash(x, y, 50 + i));
            const z = -0.35 - hash(x, y, 60 + i) * (-ZB - 0.55);
            b.add(name, x + hash(x, y, 70 + i), top, z, M2U * (0.85 + hash(x, y, 80 + i) * 0.35), { flip: hash(x, y, 90 + i) > 0.5, wind: 0.06, tint: 0.9 + hash(x, y, 95 + i) * 0.15 });
          }
        }
        if (cfg.flowers && hash(x, y, 3) < cfg.flowers * this.density) {
          const name = b.pick('flowers', hash(x, y, 4));
          b.add(name, x + hash(x, y, 5), top, -0.4 - hash(x, y, 6) * 1.4, M2U * 1.15, { flip: hash(x, y, 7) > 0.5, wind: 0.07 });
        }
        if (cfg.ferns && hash(x, y, 8) < cfg.ferns * this.density) {
          const name = b.pick('ferns', hash(x, y, 9));
          b.add(name, x + hash(x, y, 11), top, ZB + 0.25 + hash(x, y, 12) * 0.5, M2U, { flip: hash(x, y, 13) > 0.5, wind: 0.04 });
        }
      }
    }
  }

  /** Trees, bushes and Poly Haven models on top of the level's ground (behind the play plane). */
  buildLevelProps() {
    const r = this.r;
    const w = r.world;
    const cfg = this.cfg;
    const b = this.batch;
    const avoid = [];
    for (const e of w.entities) {
      if (e.kind === 'tunnel' || e.kind === 'checkpoint' || e.kind === 'spring' || e.kind === 'goal') avoid.push([e.x - 1.5, e.x + e.w + (e.kind === 'goal' ? 7 : 1.5)]);
    }
    avoid.push([w.start.x - 1, w.start.x + 2]);
    const blocked = (x) => avoid.some(([a, c]) => x >= a && x <= c);
    for (let x = 1; x < w.w - 1; x++) {
      let sy = -1;
      for (let y = 1; y < w.h; y++) {
        const t = w.tile(x, y);
        if ((t === T.GROUND || t === T.STONE) && w.tile(x, y - 1) === T.EMPTY && w.tile(x, y - 2) === T.EMPTY) {
          sy = y;
          break;
        }
      }
      if (sy < 0) continue;
      const h1 = hash(x, sy, 3);
      const h2 = hash(x, sy, 9);
      const gy = -sy + 0.05;
      if (x % 7 === 0 && h1 < 0.45 && cfg.trees.length) {
        const name = b.pick(cfg.trees[Math.floor(h2 * cfg.trees.length)], hash(x, 1, 5));
        b.add(name, x + 0.5 + (h2 - 0.5), gy, -1.75 - h1 * 0.6, cfg.treeScale * (0.85 + hash(x, 2, 5) * 0.3), { flip: h2 > 0.5, wind: 0.012, shadow: true });
      } else if (h1 > 0.5 && !blocked(x)) {
        const useProp = cfg.props.length && (h2 < 0.38 || !cfg.bushes.length);
        if (useProp) {
          const o = this.prop(cfg.props[Math.floor(hash(x, 3, 1) * cfg.props.length)], hash(x, 4, 1));
          if (o) {
            o.position.set(x + 0.5, gy - 0.05, -0.9 - hash(x, 5, 1) * 1.3);
            o.rotation.y = (hash(x, 6, 1) - 0.5) * 2;
            this.group.add(o);
          }
        } else if (cfg.bushes.length) {
          const name = b.pick(cfg.bushes[Math.floor(hash(x, 7, 1) * cfg.bushes.length)], hash(x, 8, 1));
          b.add(name, x + 0.5, gy, -0.95 - h2 * 1.3, M2U * (0.9 + hash(x, 9, 1) * 0.3), { flip: hash(x, 10, 1) > 0.5, wind: 0.025, shadow: true });
        }
      }
    }
  }

  /** A Poly Haven model, sized in game units. */
  prop(kind, rnd) {
    const r = this.r;
    switch (kind) {
      case 'rock': {
        const set = rnd < 0.5 ? 'phRocks1' : 'phRocks2';
        const ids = set === 'phRocks1' ? ['01', '02', '03', '04', '05', '06'] : ['07', '08', '09', '10', '11', '12', '13'];
        const id = ids[Math.floor(hash(rnd * 1e6, 1) * ids.length)];
        const node = (set === 'phRocks1' ? 'rock_moss_set_01_rock' : 'rock_moss_set_02_rock') + id;
        return r.instance(set, { w: 0.7 + hash(rnd * 1e6, 2) * 0.7, nodes: [node] });
      }
      case 'boulder':
        return r.instance('phBoulder', { h: 1.2 + rnd * 1.2 });
      case 'barrel':
        return r.instance(rnd < 0.5 ? 'phBarrel' : 'phBarrel3', { h: 1.9 });
      case 'crate':
        return r.instance('phCrate', { h: 1.3 + rnd * 0.4 });
      case 'trash':
        return r.instance('phTrash', { h: 1.7, nodes: rnd < 0.5 ? ['metal_trash_can', 'metal_trash_can_lid', 'metal_trash_can_handle_left', 'metal_trash_can_handle_right'] : ['metal_trash_can_rust', 'metal_trash_can_rust_lid', 'metal_trash_can_rust_handle_left', 'metal_trash_can_rust_handle_right'] });
      default:
        return null;
    }
  }

  // ---------------------------------------------------------------- landscape
  landY(x, z) {
    const d = -z;
    const near = this.prof.at(x) - 0.08;
    const t = smooth(2.7, 18, d);
    const n = fbm(x * 0.022, d * 0.028, 7);
    const hill = this.prof.base + (n - 0.45) * (1.5 + d * this.hills.amp) + d * this.hills.rise;
    return lerp(near, hill, t);
  }

  /** Ground behind the level up to the horizon (fades into the fog). */
  buildLand(zEnd) {
    const r = this.r;
    const w = r.world;
    const cfg = this.cfg;
    const step = r.qual.land;
    const x0 = -70;
    const x1 = w.w + 70;
    const zs = [];
    // starts under the back of the level's grass so no gap shows between the two
    for (let d = 2.45; d <= -zEnd; d *= d < 6 ? 1.12 : 1.16) zs.push(-d);
    zs.push(zEnd);
    const nx = Math.ceil((x1 - x0) / step) + 1;
    const n = nx * zs.length;
    const pos = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const col = new Float32Array(n * 3);
    const S = 5;
    for (let j = 0; j < zs.length; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        const x = x0 + i * step;
        const z = zs[j];
        const y = this.landY(x, z);
        pos.set([x, y, z], k * 3);
        uv.set([x / S, -z / S], k * 2);
        const v = 0.82 + fbm(x * 0.06, z * 0.06, 3) * 0.3;
        col.set([v, v * (0.98 + fbm(x * 0.03, z * 0.03, 5) * 0.04), v * 0.97], k * 3);
      }
    }
    const idx = [];
    for (let j = 0; j < zs.length - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i;
        const b = a + 1;
        const c = a + nx;
        const d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    ownGeo(g);
    const mat = this.std(r, this.sets[cfg.tex.land], { noise: 0.22, steep: this.sets[cfg.tex.steep], steepScale: 0.6, vertexColors: true, metal: false });
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    // earth wall under the front edge: seen in pits and beyond both ends of the level
    const sp = [];
    const su = [];
    const si = [];
    const z = zs[0];
    const deep = this.prof.base - 40;
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * step;
      const y = this.landY(x, z);
      sp.push(x, y, z, x, deep, z);
      su.push(x / 4, y / 4, x / 4, deep / 4);
      if (i < nx - 1) {
        const a = i * 2;
        si.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
    sg.setIndex(si);
    sg.computeVertexNormals();
    const skirt = new THREE.Mesh(ownGeo(sg), this.std(r, this.sets[cfg.tex.front], { noise: 0.24, color: '#a49c94' }));
    skirt.receiveShadow = true;
    this.group.add(skirt);
  }

  /** Trees and bushes on the land: one row near the level, then denser rows fading into the haze. */
  buildForest() {
    const r = this.r;
    const w = r.world;
    const cfg = this.cfg;
    const b = this.batch;
    const dens = this.density;
    const x0 = -60;
    const x1 = w.w + 60;
    const bands = [
      { d0: 3.4, d1: 8, step: 3.2, p: 0.55, list: cfg.bushes, scale: M2U, shadow: true, rows: 1 },
      { d0: 5, d1: 12, step: 9, p: 0.6, list: cfg.trees, scale: cfg.treeScale, shadow: true, rows: 1, clump: 0.42 },
      { d0: 14, d1: 36, step: 6, p: 0.75, list: cfg.trees, scale: cfg.treeScale, rows: 1, clump: 0.5 },
      { d0: 38, d1: 110, step: 4, p: 0.8, list: cfg.trees, scale: cfg.treeScale, rows: 2, clump: 0.52 },
    ];
    let seed = 0;
    for (const band of bands) {
      if (!band.list.length) continue;
      const stepX = band.step / Math.max(0.35, dens);
      for (let row = 0; row < band.rows; row++) {
        for (let x = x0; x < x1; x += stepX) {
          seed++;
          if (hash(seed, row, 31) > band.p) continue;
          const xx = x + (hash(seed, row, 32) - 0.5) * stepX;
          const d = band.d0 + ((row + hash(seed, row, 33)) / band.rows) * (band.d1 - band.d0);
          // trees grow in groves with open meadow between them
          if (band.clump && fbm(xx * 0.035, d * 0.05, 41) < band.clump) continue;
          const y = this.landY(xx, -d);
          const name = b.pick(band.list[Math.floor(hash(seed, row, 34) * band.list.length)], hash(seed, row, 35));
          b.add(name, xx, y - 0.1, -d, band.scale * (0.8 + hash(seed, row, 36) * 0.45), { flip: hash(seed, row, 37) > 0.5, wind: band.shadow ? 0.015 : 0.008, shadow: band.shadow, tint: 0.85 + hash(seed, row, 38) * 0.2 });
        }
      }
    }
    // a few Poly Haven rocks near the level
    if (cfg.props.length) {
      for (let x = x0; x < x1; x += 9) {
        const h = hash(x, 77, 1);
        if (h > 0.45) continue;
        const kind = cfg.props.includes('boulder') && h < 0.15 ? 'boulder' : 'rock';
        const o = this.prop(kind, hash(x, 78, 1));
        if (!o) continue;
        const d = 3.3 + hash(x, 79, 1) * 4;
        const xx = x + hash(x, 80, 1) * 6;
        o.position.set(xx, this.landY(xx, -d) - 0.1, -d);
        o.rotation.y = hash(x, 81, 1) * 6;
        o.scale.multiplyScalar(1 + h * 1.2);
        this.group.add(o);
      }
    }
  }

  /** Street lamps with a warm glow on the land behind the level (night). */
  buildLamps() {
    const r = this.r;
    const w = r.world;
    for (let x = 6; x < w.w; x += 17) {
      const o = r.instance('phLamp', { h: 6.2 });
      const d = 3.2;
      o.position.set(x + hash(x, 3) * 3, this.landY(x, -d) - 0.05, -d);
      this.group.add(o);
      const size = o.userData.size;
      const glow = r.glowSprite('#ffd08a', 2.4);
      glow.position.set(o.position.x, o.position.y + size.y * 0.93, o.position.z + 0.3);
      this.group.add(glow);
    }
  }

  /** Factory halls and chimneys behind the level. */
  buildFactory() {
    const r = this.r;
    const w = r.world;
    const S = this.sets;
    const wall = this.std(r, S[this.cfg.tex.wall], { noise: 0.15, metal: true, color: '#c8c2bc' });
    const rust = this.std(r, S[this.cfg.tex.steep], { noise: 0.2, metal: true });
    const concrete = this.std(r, S[this.cfg.tex.land], { noise: 0.25, color: '#9a948e' });
    for (let x = -50; x < w.w + 50; ) {
      const h = hash(x, 1, 9);
      const bw = 10 + h * 12;
      const d = 16 + hash(x, 4, 9) * 46;
      // halls further away may be taller; near ones stay low so the sky shows
      const bh = 5 + hash(x, 2, 9) * (4 + d * 0.22);
      const bd = 7 + hash(x, 3, 9) * 6;
      const cx = x + bw / 2;
      const y = this.landY(cx, -d);
      const hall = new THREE.Mesh(worldBox(bw, bh, bd, 4), h < 0.3 ? concrete : wall);
      hall.position.set(cx, y + bh / 2 - 0.2, -d - bd / 2);
      hall.castShadow = d < 22;
      hall.receiveShadow = true;
      this.group.add(hall);
      const roof = new THREE.Mesh(worldBox(bw + 0.6, 0.5, bd + 0.6, 4), rust);
      roof.position.set(cx, y + bh + 0.05, -d - bd / 2);
      this.group.add(roof);
      if (hash(x, 5, 9) < 0.55) {
        const ch = 14 + hash(x, 6, 9) * 18;
        const rad = 0.8 + hash(x, 7, 9) * 0.7;
        const chimney = new THREE.Mesh(ownGeo(new THREE.CylinderGeometry(rad * 0.85, rad, ch, 18, 1, true)), rust);
        chimney.position.set(cx + (hash(x, 8, 9) - 0.5) * bw * 0.6, y + bh + ch / 2, -d - bd * 0.5);
        this.group.add(chimney);
      }
      x += bw + 2 + hash(x, 9, 9) * 10;
    }
  }

  /** Floating islands, a sea of clouds below and high clouds (sky world). */
  buildIslands() {
    const r = this.r;
    const w = r.world;
    const cfg = this.cfg;
    const S = this.sets;
    const b = this.batch;
    const base = this.prof.base;
    const rockMat = this.std(r, S[cfg.tex.steep], { noise: 0.25 });
    const grassMat = this.std(r, S[cfg.tex.top], { noise: 0.2 });
    for (let x = -40; x < w.w + 40; ) {
      const h = hash(x, 1, 4);
      const rad = 3 + h * 6;
      const d = 16 + hash(x, 2, 4) * 50;
      const y = base + 2 + (hash(x, 3, 4) - 0.5) * 14;
      const cone = new THREE.ConeGeometry(rad, rad * (1.4 + hash(x, 4, 4)), 18, 5);
      const p = cone.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i);
        const vy = p.getY(i);
        const vz = p.getZ(i);
        const k = 1 + (vnoise(vx * 0.8 + x, vz * 0.8 + vy * 0.5, 2) - 0.5) * 0.5;
        p.setXYZ(i, vx * k, vy, vz * k);
      }
      cone.rotateX(Math.PI);
      cone.computeVertexNormals();
      const ch = cone.parameters.height;
      const rock = new THREE.Mesh(ownGeo(cone), rockMat);
      rock.position.set(x, y - ch / 2, -d);
      this.group.add(rock);
      const topGeo = new THREE.CylinderGeometry(rad * 1.04, rad * 0.98, 0.5, 24);
      const tuv = topGeo.attributes.uv;
      const tp = topGeo.attributes.position;
      for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tp.getX(i) / 3, tp.getZ(i) / 3);
      const top = new THREE.Mesh(ownGeo(topGeo), grassMat);
      top.position.set(x, y + 0.2, -d);
      this.group.add(top);
      const nTrees = 1 + Math.floor(hash(x, 5, 4) * 3);
      for (let i = 0; i < nTrees; i++) {
        const name = b.pick('decid', hash(x, 6 + i, 4));
        const ox = (hash(x, 9 + i, 4) - 0.5) * rad * 1.1;
        b.add(name, x + ox, y + 0.4, -d + (hash(x, 12 + i, 4) - 0.5) * rad * 0.6, cfg.treeScale * (0.6 + hash(x, 15 + i, 4) * 0.5), { flip: hash(x, 18 + i, 4) > 0.5, wind: 0.01 });
      }
      for (let i = 0; i < 6; i++) {
        const name = b.pick('shrubs', hash(x, 20 + i, 4));
        b.add(name, x + (hash(x, 30 + i, 4) - 0.5) * rad * 1.5, y + 0.4, -d + rad * 0.5 * (hash(x, 40 + i, 4) - 0.2), M2U * 0.8, { flip: i % 2 === 0, wind: 0.02 });
      }
      x += 20 + hash(x, 50, 4) * 18;
    }
    // clouds: soft lit cards
    const tex = [0, 1, 2].map((s) => r.trackLevel(cloudCanvas(s + 3)));
    const mats = tex.map((t) => r.trackLevel(new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.32, color: '#ffffff' })));
    const card = ownGeo(new THREE.PlaneGeometry(1, 0.5));
    for (let x = -50; x < w.w + 50; x += 9) {
      for (const layer of [0, 1]) {
        const h = hash(x, layer, 8);
        if (layer === 1 && h > 0.45) continue;
        const m = new THREE.Mesh(card, mats[Math.floor(h * 3) % 3]);
        const d = layer === 0 ? 6 + h * 40 : 40 + h * 60;
        const s = (layer === 0 ? 14 : 20) + hash(x, layer + 2, 8) * 16;
        m.position.set(x + hash(x, 5, 8) * 9, layer === 0 ? base - 9 - h * 8 : base + 12 + h * 14, -d);
        m.scale.set(s, s, 1);
        m.renderOrder = -1;
        this.group.add(m);
      }
    }
  }

  /** Cave: rock floor, a rough back wall, stalactites and glowing crystals. */
  buildCave() {
    const r = this.r;
    const w = r.world;
    const cfg = this.cfg;
    const S = this.sets;
    const base = this.prof.base;
    this.hills = { amp: 0.02, rise: 0 };
    this.buildLand(-12);
    const x0 = -40;
    const x1 = w.w + 40;
    const top = -w.zones[0].y0 + 4;
    const bottom = base - 8;
    const nx = Math.ceil((x1 - x0) / 1.5);
    const ny = Math.ceil((top - bottom) / 1.5);
    const g = new THREE.PlaneGeometry(x1 - x0, top - bottom, nx, ny);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (x0 + x1) / 2;
      const y = p.getY(i) + (top + bottom) / 2;
      const n = fbm(x * 0.08, y * 0.08, 11);
      p.setXYZ(i, x, y, (n - 0.5) * 4 + fbm(x * 0.3, y * 0.3, 12) * 0.8);
      uv.setXY(i, x / 6, y / 6);
    }
    g.computeVertexNormals();
    ownGeo(g);
    const wallMat = this.std(r, S[cfg.tex.steep], { noise: 0.3, color: '#b0a4bc' });
    const wall = new THREE.Mesh(g, wallMat);
    wall.position.z = -11;
    wall.receiveShadow = true;
    this.group.add(wall);
    const rockMat = this.std(r, S[cfg.tex.steep], { noise: 0.3, color: '#9c90a8' });
    for (let x = x0; x < x1; x += 2.6) {
      const h = hash(x, 31, 2);
      if (h > 0.7) continue;
      const len = 1.5 + h * 5;
      const cone = new THREE.ConeGeometry(0.35 + h * 0.6, len, 7, 3);
      const cu = cone.attributes.uv;
      for (let i = 0; i < cu.count; i++) cu.setXY(i, cu.getX(i) * 2, cu.getY(i) * len / 3);
      cone.rotateX(Math.PI);
      const m = new THREE.Mesh(ownGeo(cone), rockMat);
      m.position.set(x + h * 2, top - 3 - len / 2, -3.4 - hash(x, 32, 2) * 6);
      this.group.add(m);
      if (h < 0.2) {
        const tint = h < 0.1 ? '#7fe8ff' : '#c9a8ff';
        const c = r.instance('jewel', { h: 0.9 + h * 3, tint, shadow: false });
        const cx = x + 1.3;
        const cd = 4 + hash(x, 33, 2) * 5;
        c.position.set(cx, this.landY(cx, -cd) - 0.1, -cd);
        c.rotation.z = (hash(x, 34, 2) - 0.5) * 0.6;
        for (const mm of r.ownMaterials(c)) {
          if (mm.emissive) {
            mm.emissive.set(tint);
            mm.emissiveIntensity = 0.9;
          }
        }
        this.group.add(c);
        const glow = r.glowSprite(tint, 2.2);
        glow.material.opacity = 0.45;
        glow.position.set(cx, c.position.y + 0.7, -cd + 0.4);
        this.group.add(glow);
      }
    }
  }
}
