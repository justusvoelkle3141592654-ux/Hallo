"""Sky backdrops and lighting maps from Poly Haven panoramas (CC0).
python3 tools/real/sky.py <panorama dir> <out dir>
<panorama dir> holds <id>_tonemapped.jpg (8k equirectangular JPGs from Poly Haven).
For every theme it writes
  <theme>.jpg      a flat perspective view (2560x1440) used as the screen backdrop,
  <theme>_env.jpg  a small equirectangular copy (1024x512) for image based lighting,
and sky.json with 'anchor' (the image row, 0 top .. 1 bottom, that the game keeps at the height of its
own horizon) and 'fog' (the sky colour at that row, so distant land fades into the sky)."""
import json, os, sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)

# theme: panorama, view direction (image column 0..1), vertical field of view, horizon height in the
# backdrop and the anchor row (0 top .. 1 bottom). The game camera looks down a little, so its horizon is
# about a third from the top; the anchor row is placed there.
THEMES = {
    'meadow': ('kloofendal_48d_partly_cloudy_puresky', 0.97, 62, 0.40, 0.36),
    'sky': ('kloppenheim_06_puresky', 0.99, 64, 0.56, 0.36),
    'night': ('rogland_clear_night', 0.70, 74, 0.62, 0.40),
    'snow': ('overcast_soil_puresky', 0.25, 62, 0.40, 0.36),
    'factory': ('industrial_sunset_puresky', 0.66, 62, 0.42, 0.38),
    'cave': ('drachenfels_cellar', None, None, None, None),  # lighting only
}
OUT_W, OUT_H = 2560, 1440

def bilinear(img, x, y):
    H, W = img.shape[:2]
    x = np.mod(x, W)
    y = np.clip(y, 0, H - 1.001)
    x0 = np.floor(x).astype(np.int64); y0 = np.floor(y).astype(np.int64)
    fx = (x - x0)[..., None]; fy = (y - y0)[..., None]
    x1 = (x0 + 1) % W; y1 = y0 + 1
    a = img[y0, x0] * (1 - fx) + img[y0, x1] * fx
    b = img[y1, x0] * (1 - fx) + img[y1, x1] * fx
    return a * (1 - fy) + b * fy

meta = {}
for theme, (pid, col, vfov, horizon, anchor) in THEMES.items():
    pano = Image.open(os.path.join(src, pid + '_tonemapped.jpg')).convert('RGB')
    pano.resize((1024, 512), Image.LANCZOS).save(os.path.join(out, theme + '_env.jpg'), quality=86, optimize=True)
    entry = {'source': pid}
    if col is not None:
        img = np.asarray(pano.resize((8192, 4096), Image.LANCZOS) if pano.size != (8192, 4096) else pano).astype(np.float32)
        H, W = img.shape[:2]
        tv = np.tan(np.radians(vfov) / 2)
        th = tv * OUT_W / OUT_H
        # pitch so the horizon lands at the wanted height: ndc y of the horizon = -tan(pitch) / tv
        pitch = np.arctan((2 * horizon - 1) * tv)
        yaw = (col - 0.5) * 2 * np.pi  # longitude of the view centre, 0 = image centre
        jj, ii = np.mgrid[0:OUT_H, 0:OUT_W].astype(np.float32)
        nx = (ii + 0.5) / OUT_W * 2 - 1
        ny = 1 - (jj + 0.5) / OUT_H * 2
        rx, ry, rz = nx * th, ny * tv, -np.ones_like(nx)
        cp, sp = np.cos(pitch), np.sin(pitch)
        ry2 = ry * cp - rz * sp
        rz2 = ry * sp + rz * cp
        cy, sy = np.cos(yaw), np.sin(yaw)
        rx3 = rx * cy - rz2 * sy
        rz3 = rx * sy + rz2 * cy
        lon = np.arctan2(rx3, -rz3)
        lat = np.arctan2(ry2, np.hypot(rx3, rz3))
        px = (lon / (2 * np.pi) + 0.5) * W - 0.5
        py = (0.5 - lat / np.pi) * H - 0.5
        view = np.clip(bilinear(img, px, py), 0, 255).astype(np.uint8)
        Image.fromarray(view, 'RGB').save(os.path.join(out, theme + '.jpg'), quality=86, optimize=True, progressive=True)
        ay = int(anchor * OUT_H)
        band = view[ay - int(0.01 * OUT_H):ay + int(0.01 * OUT_H), int(0.2 * OUT_W):int(0.8 * OUT_W)].reshape(-1, 3).mean(0)
        entry.update({'horizon': horizon, 'anchor': anchor, 'fog': '#%02x%02x%02x' % tuple(int(round(v)) for v in band), 'vfov': vfov, 'col': col})
    meta[theme] = entry
    print(theme, entry)
json.dump(meta, open(os.path.join(out, 'sky.json'), 'w'), indent=1, sort_keys=True)
