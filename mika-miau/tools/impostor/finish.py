"""Turns the raw impostor passes from make.mjs into game textures.
python3 tools/impostor/finish.py <raw dir> <out dir> [ids...]
Writes <id>.webp (colour, alpha cut-out, with ambient occlusion from the depth pass) and
<id>_n.webp (normal map) and merges sizes into <out dir>/plants.json."""
import json, os, sys, glob
import numpy as np
from PIL import Image

raw, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
ids = sys.argv[3:] or sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(raw, '*.json')))
man_path = os.path.join(out, 'plants.json')
manifest = json.load(open(man_path)) if os.path.exists(man_path) else {}

def blur(a, r):
    # separable box blur (window 2r+1) with edge clamping, via cumulative sums
    a = a.astype(np.float32)
    for axis in (0, 1):
        pad = [(0, 0), (0, 0)]; pad[axis] = (r + 1, r)
        c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis, dtype=np.float64)
        n = a.shape[axis]
        hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis)
        lo = np.take(c, np.arange(0, n), axis=axis)
        a = ((hi - lo) / (2 * r + 1)).astype(np.float32)
    return a

for id_ in ids:
    meta = json.load(open(os.path.join(raw, id_ + '.json')))
    col = np.asarray(Image.open(os.path.join(raw, id_ + '_color.png')).convert('RGBA')).astype(np.float32) / 255
    nor = np.asarray(Image.open(os.path.join(raw, id_ + '_normal.png')).convert('RGB')).astype(np.float32) / 255
    dep = np.asarray(Image.open(os.path.join(raw, id_ + '_depth.png')).convert('L')).astype(np.float32) / 255
    a = col[..., 3]
    m = (a > 0.5).astype(np.float32)
    if m.sum() < 50:
        print('empty', id_); continue
    # ambient occlusion: pixels lying behind their neighbourhood get darker (depth: 1 = near)
    H, W = a.shape
    r = max(2, int(max(H, W) / 90))
    d = dep * m
    near_avg = blur(d, r) / np.maximum(blur(m, r), 1e-3)
    occl = np.clip((near_avg - dep) * 9.0, 0, 1)
    near_avg2 = blur(d, r * 4) / np.maximum(blur(m, r * 4), 1e-3)
    occl2 = np.clip((near_avg2 - dep) * 5.0, 0, 1)
    ao = np.clip(1 - 0.55 * occl - 0.35 * occl2, 0.35, 1)
    rgb = col[..., :3] * ao[..., None]
    # trim to the opaque area
    ys, xs = np.nonzero(m)
    pad = 4
    y0, y1 = max(0, ys.min() - pad), min(H, ys.max() + 1 + pad)
    x0, x1 = max(0, xs.min() - pad), min(W, xs.max() + 1 + pad)
    rgb, a, nor, m = rgb[y0:y1, x0:x1], a[y0:y1, x0:x1], nor[y0:y1, x0:x1], m[y0:y1, x0:x1]
    # premultiplied downscale to the final size
    th, tw = a.shape
    s = meta['maxPx'] / max(th, tw)
    fw, fh = max(4, round(tw * s)), max(4, round(th * s))
    pre = np.dstack([rgb * a[..., None], a])
    small = np.asarray(Image.fromarray((pre * 255).astype(np.uint8), 'RGBA').resize((fw, fh), Image.LANCZOS)).astype(np.float32) / 255
    al = small[..., 3]
    rgb_s = small[..., :3] / np.maximum(al[..., None], 1e-3)
    # bleed colour into transparent pixels so mipmaps do not get dark fringes
    filled = rgb_s * (al[..., None] > 0.02)
    wgt = (al > 0.02).astype(np.float32)
    for k in (2, 4, 8, 16):
        bs = np.dstack([blur(filled[..., c] * 1, k) for c in range(3)])
        bw = blur(wgt, k)
        hole = wgt < 0.5
        filled[hole] = (bs / np.maximum(bw[..., None], 1e-3))[hole]
        wgt = np.maximum(wgt, (bw > 1e-3).astype(np.float32))
    colour = np.dstack([np.clip(filled, 0, 1), al])
    Image.fromarray((colour * 255).astype(np.uint8), 'RGBA').save(os.path.join(out, id_ + '.webp'), quality=82, method=6)
    nm = np.asarray(Image.fromarray((nor * 255).astype(np.uint8), 'RGB').resize((fw, fh), Image.LANCZOS)).astype(np.float32) / 255
    flat = np.array([0.5, 0.5, 1.0], np.float32)
    nm = np.where(al[..., None] > 0.02, nm, flat)
    Image.fromarray((nm * 255).astype(np.uint8), 'RGB').save(os.path.join(out, id_ + '_n.webp'), quality=86, method=6)
    mpp = meta['metersPerPx']
    wM, hM = tw * mpp, th * mpp
    # model origin (x = 0) as a fraction of the width: plants stand on their origin
    ox = (0 - (meta['minX'] + x0 * mpp)) / wM
    manifest[id_] = {'w': round(wM, 3), 'h': round(hM, 3), 'ox': round(float(np.clip(ox, 0, 1)), 3), 'px': [fw, fh], 'source': meta['source']}
    print(id_, f'{wM:.2f}x{hM:.2f} m', f'{fw}x{fh}', os.path.getsize(os.path.join(out, id_ + '.webp')) // 1024, 'KB')
json.dump(manifest, open(man_path, 'w'), indent=1, sort_keys=True)
