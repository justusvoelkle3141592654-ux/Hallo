// Loads the realistic look (Poly Haven skies, ground textures and plant pictures, all CC0).
// Images are fetched and decoded from blob: urls, so pages with a strict content security
// policy (no images from their own address) can still use them. Everything is loaded on
// demand per world theme and cached.
import * as THREE from '../../vendor/three.bundle.min.js';

const BASE = new URL('../../assets/real/', import.meta.url).href;

/** A hosting page may serve files from other addresses: window.MIKA_ASSET_URLS maps 'real/...' to a url. */
export function assetUrl(rel) {
  const map = globalThis.MIKA_ASSET_URLS;
  return (map && map['real/' + rel]) || BASE + rel;
}

const jsonCache = new Map();
export function loadJson(rel) {
  if (!jsonCache.has(rel)) {
    jsonCache.set(
      rel,
      fetch(assetUrl(rel)).then((r) => {
        if (!r.ok) throw new Error(rel + ': ' + r.status);
        return r.json();
      }),
    );
  }
  return jsonCache.get(rel);
}

async function loadImage(rel) {
  const res = await fetch(assetUrl(rel));
  if (!res.ok) throw new Error(rel + ': ' + res.status);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // the decoded pixels stay with the image element
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

const texCache = new Map();
/**
 * Texture from assets/real/<rel>. o: { srgb, repeat, aniso, equirect }
 * Cached per file and options, shared by all levels (never disposed while the game runs).
 */
export function loadTexture(rel, o = {}) {
  const key = rel + '|' + (o.srgb ? 's' : 'l') + (o.repeat ? 'r' : '') + (o.equirect ? 'e' : '');
  if (!texCache.has(key)) {
    texCache.set(
      key,
      loadImage(rel).then((img) => {
        const t = new THREE.Texture(img);
        t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        if (o.equirect) t.mapping = THREE.EquirectangularReflectionMapping;
        t.anisotropy = o.aniso || 1;
        t.needsUpdate = true;
        return t;
      }),
    );
  }
  return texCache.get(key);
}

/** PBR set from assets/real/tex/<id>/: diffuse (sRGB), OpenGL normal map, AO/roughness/metal map. */
export async function loadTexSet(id, aniso = 1) {
  const [map, normalMap, arm] = await Promise.all([
    loadTexture(`tex/${id}/diff.jpg`, { srgb: true, repeat: true }),
    loadTexture(`tex/${id}/nor.jpg`, { repeat: true }),
    loadTexture(`tex/${id}/arm.jpg`, { repeat: true }),
  ]);
  for (const t of [map, normalMap, arm]) {
    if (t.anisotropy !== aniso) {
      t.anisotropy = aniso;
      t.needsUpdate = true;
    }
  }
  return { id, map, normalMap, arm };
}

/** Plant picture pages and their sprite table. */
export async function loadPlants(pageNames) {
  const meta = await loadJson('plants/plants.json');
  const pages = {};
  await Promise.all(
    pageNames.map(async (p) => {
      const [map, normalMap] = await Promise.all([loadTexture(`plants/${p}.webp`, { srgb: true }), loadTexture(`plants/${p}_n.webp`)]);
      pages[p] = { map, normalMap, size: meta.pages[p] };
    }),
  );
  return { sprites: meta.sprites, pages };
}

/** Sky backdrop (flat view) and the small panorama for image based lighting. */
export async function loadSky(theme) {
  const meta = await loadJson('sky/sky.json');
  const m = meta[theme];
  if (!m) return null;
  const [backdrop, env] = await Promise.all([
    m.horizon ? loadTexture(`sky/${theme}.jpg`, { srgb: true }) : null,
    loadTexture(`sky/${theme}_env.jpg`, { srgb: true, equirect: true }),
  ]);
  return { meta: m, backdrop, env };
}
