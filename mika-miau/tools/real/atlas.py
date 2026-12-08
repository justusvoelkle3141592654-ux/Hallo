"""Packs the plant impostors from tools/impostor/finish.py into a few texture pages.
python3 tools/real/atlas.py <impostor dir> <out dir>
Writes <page>.webp (colour with alpha), <page>_n.webp (normal map) and plants.json:
  { "pages": { page: [w, h] }, "sprites": { name: { "page", "rect": [x, y, w, h] (pixels, y from the top),
    "size": [width, height] in metres, "ox": origin x as a fraction of the width, "source" } }"""
import json, os, sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
man = json.load(open(os.path.join(src, 'plants.json')))

PAGE_W = 2048
PAD = 6
# page -> (name prefixes, longest side in pixels or None to keep)
GROUPS = {
    'trees': (['island_tree_', 'tree_small_', 'fir_tree_'], 1000),
    'bushes': (['fir_sapling_', 'shrub_02_', 'dead_tree_trunk_', 'tree_stump_'], None),
    'small': (['shrub_01', 'shrub_04', 'fern_02_'], 384),
    'grass': (['grass_', 'dandelion_', 'celandine_', 'flower_gazania_'], 256),
}

def page_of(name):
    for page, (prefixes, _) in GROUPS.items():
        if any(name.startswith(p) for p in prefixes):
            return page
    return None

# the two smallest pages share one texture
MERGE = {'small': 'small', 'grass': 'small'}
pages = {}
for name in sorted(man):
    page = page_of(name)
    if not page:
        print('skipped', name)
        continue
    limit = GROUPS[page][1]
    col = Image.open(os.path.join(src, name + '.webp')).convert('RGBA')
    nor = Image.open(os.path.join(src, name + '_n.webp')).convert('RGB')
    if limit and max(col.size) > limit:
        s = limit / max(col.size)
        size = (max(4, round(col.size[0] * s)), max(4, round(col.size[1] * s)))
        # premultiplied resize keeps the bled colours from darkening the edges
        a = np.asarray(col).astype(np.float32) / 255
        pre = np.dstack([a[..., :3] * a[..., 3:4], a[..., 3]])
        small = np.asarray(Image.fromarray((pre * 255).astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)).astype(np.float32) / 255
        al = small[..., 3:4]
        rgb = np.where(al > 0.02, small[..., :3] / np.maximum(al, 1e-3), np.asarray(col.resize(size, Image.LANCZOS))[..., :3] / 255)
        col = Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255).astype(np.uint8), 'RGBA')
        nor = nor.resize(size, Image.LANCZOS)
    pages.setdefault(MERGE.get(page, page), []).append((name, col, nor))

sprites = {}
page_sizes = {}
for page, items in pages.items():
    # first fit decreasing height shelf packing
    items.sort(key=lambda t: (-t[1].size[1], -t[1].size[0]))
    shelves = []  # [y, height, used width]
    placed = []
    for name, col, nor in items:
        w, h = col.size
        for sh in shelves:
            if sh[2] + w + PAD <= PAGE_W:
                break
        else:
            y0 = shelves[-1][0] + shelves[-1][1] if shelves else 0
            sh = [y0, h + PAD, 0]
            shelves.append(sh)
        placed.append((name, col, nor, sh[2] + PAD, sh[0] + PAD))
        sh[2] += w + PAD
    y, shelf_h = shelves[-1][0], shelves[-1][1]
    H = y + shelf_h + PAD
    H = (H + 63) // 64 * 64
    if H > 2048:
        raise SystemExit(f'page {page} too tall: {H}')
    # transparent background in the average leaf colour (no dark fringes in mipmaps)
    avg = np.mean([np.asarray(c.resize((8, 8)))[..., :3].reshape(-1, 3).mean(0) for _, c, _ in items], axis=0)
    colour = Image.new('RGBA', (PAGE_W, H), tuple(int(v) for v in avg) + (0,))
    normal = Image.new('RGB', (PAGE_W, H), (128, 128, 255))
    for name, col, nor, px, py in placed:
        colour.paste(col, (px, py))
        normal.paste(nor, (px, py))
        m = man[name]
        ox = m['ox'] if 0.05 < m['ox'] < 0.95 else 0.5
        sprites[name] = {'page': page, 'rect': [px, py, col.size[0], col.size[1]], 'size': [m['w'], m['h']], 'ox': round(ox, 3), 'source': m['source']}
    colour.save(os.path.join(out, page + '.webp'), quality=84, method=6)
    normal.save(os.path.join(out, page + '_n.webp'), quality=86, method=6)
    page_sizes[page] = [PAGE_W, H]
    kb = (os.path.getsize(os.path.join(out, page + '.webp')) + os.path.getsize(os.path.join(out, page + '_n.webp'))) // 1024
    print(page, PAGE_W, 'x', H, len(placed), 'sprites', kb, 'KB')

json.dump({'pages': page_sizes, 'sprites': sprites}, open(os.path.join(out, 'plants.json'), 'w'), indent=1, sort_keys=True)
