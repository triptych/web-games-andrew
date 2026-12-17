# Turn raw fal PNGs into game assets: portraits, survivor faces cut from the grid, backdrops,
# the planet map and small seamless retro textures. Run from dev/art: python3 process.py
from PIL import Image, ImageFilter
import os, numpy as np
OUT = '../../assets/art'
os.makedirs(OUT, exist_ok=True)
def jpg(im, name, q=82): im.convert('RGB').save(f'{OUT}/{name}.jpg', quality=q, optimize=True, progressive=True)

for n in ['crew_okafor','crew_reyes','crew_asante','crew_brandt','crew_grieve','crew_nandakumar','varga','sable']:
    jpg(Image.open(f'raw/{n}.png').resize((256,256), Image.LANCZOS), n)

g = Image.open('raw/survivors.png').convert('RGB'); W = g.width // 4
for i in range(16):
    x, y = (i % 4) * W, (i // 4) * W
    c = g.crop((x + W*0.04, y + W*0.04, x + W*0.96, y + W*0.96)).resize((128,128), Image.LANCZOS)
    jpg(c, f'surv_{i:02d}', 80)

for n in ['end_lantern','end_company','end_balance','end_ash','end_dark','biome_storm','biome_ash','biome_volcanic','biome_marsh']:
    jpg(Image.open(f'raw/{n}.png').resize((960,536), Image.LANCZOS), n, 78)
jpg(Image.open('raw/title.png').resize((1280,714), Image.LANCZOS), 'title', 80)

# planet: equirectangular 2:1, seam blended so the sphere has no visible join
p = np.asarray(Image.open('raw/planet.png').convert('RGB').resize((2048,1024), Image.LANCZOS)).astype(np.float32)
b = 128
for i in range(b):
    t = 0.5 + 0.5 * i / b
    l, r = p[:, i].copy(), p[:, -1 - i].copy()
    p[:, i] = l * t + r * (1 - t); p[:, -1 - i] = r * t + l * (1 - t)
jpg(Image.fromarray(p.clip(0,255).astype(np.uint8)), 'planet', 80)

# textures: blend with a half-offset copy under a soft cross mask, so all four edges wrap
def seamless(im, size):
    a = np.asarray(im.convert('RGB').resize((512,512), Image.LANCZOS)).astype(np.float32)
    s = np.roll(np.roll(a, 256, 0), 256, 1)
    yy, xx = np.mgrid[0:512, 0:512] / 511.0
    m = np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy)) * 2   # 0 at edges, 1 at centre
    m = np.clip(m * 2.2, 0, 1)[..., None]
    o = a * m + s * (1 - m)
    return Image.fromarray(o.clip(0,255).astype(np.uint8)).resize((size,size), Image.LANCZOS)
for n in ['tex_rock','tex_ash','tex_basalt','tex_fungus','tex_hull','tex_mud']:
    seamless(Image.open(f'raw/{n}.png'), 128).save(f'{OUT}/{n}.png', optimize=True)
print('ok')
