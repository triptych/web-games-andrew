#!/usr/bin/env python3
"""Turn the fal paintings into game art. python3 game-197/dev/art/export.py <folder of raw pngs>
<id>-glass.png (16:9) → art/glass/<id>.webp   <id>-field.png (2:3) → art/field/<id>.webp
<id>-tokens.png (3x2 on magenta) → art/tokens/<id>.webp, a 768x512 sheet, keyed and trimmed.   room.png → art/room.webp"""
import sys, os
from PIL import Image, ImageFilter
import numpy as np
from collections import deque
src = sys.argv[1]; out = os.path.join(os.path.dirname(__file__), '../../art')
IDS = 'sunny camp koi rink snow deep tea moon dragon lucky'.split()
for d in ('glass', 'field', 'tokens'): os.makedirs(f'{out}/{d}', exist_ok=True)

def key(im):
    """Magenta → alpha: flood from the border, then big enclosed pockets of pure magenta (a doughnut hole, a mug handle)."""
    a = np.asarray(im.convert('RGB')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = (r > 190) & (b > 170) & (g < 110) & (abs(r - b) < 70)
    alpha = np.where(mag, 0, 255).astype('uint8')
    al = Image.fromarray(alpha).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    # despill the rim
    al2 = np.asarray(al); rim = (al2 > 0) & (al2 < 250); m = np.minimum(r, b); sp = np.clip(m - g, 0, 255)
    c = a.copy(); c[..., 0] = np.where(rim, r - sp * .8, r); c[..., 2] = np.where(rim, b - sp * .8, b)
    return Image.fromarray(np.dstack([np.clip(c, 0, 255).astype('uint8'), al2]), 'RGBA')

def pick(k, cx, cy, cw, ch):
    """Everything whose own centre lies in this cell, however far it reaches out of it (a whale's tail did)."""
    q = 4; m = np.asarray(k.getchannel('A').resize((k.width // q, k.height // q))) > 90; lab = np.zeros(m.shape, int); keep = []; n = 0
    for y, x in zip(*np.nonzero(m)):
        if lab[y, x]: continue
        n += 1; lab[y, x] = n; Q = deque([(y, x)]); P = []
        while Q:
            a, b = Q.popleft(); P.append((a, b))
            for u, v in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= u < m.shape[0] and 0 <= v < m.shape[1] and m[u, v] and not lab[u, v]: lab[u, v] = n; Q.append((u, v))
        P = np.array(P); y0, x0 = P.mean(0) * q
        if len(P) > 6 and abs(x0 - cx) < cw / 2 and abs(y0 - cy) < ch / 2: keep.append(n)
    M = Image.fromarray((np.isin(lab, keep) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).resize(k.size)
    t = k.copy(); t.putalpha(Image.fromarray(np.minimum(np.asarray(k.getchannel('A')), np.asarray(M))))
    return t.crop(t.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox())

def trim(im):
    """Take off a white cut-out edge, then a pixel more."""
    a = np.asarray(im).copy(); A = a[..., 3] > 40; W = a[..., :3].min(-1) > 150
    for _ in range(12): P = np.pad(A, 1); edge = A & ~(P[:-2, 1:-1] & P[2:, 1:-1] & P[1:-1, :-2] & P[1:-1, 2:]); A = A & ~(edge & W)
    im = Image.fromarray(a); im.putalpha(Image.fromarray((A * 255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))); return im.crop(im.getbbox())

def inset(im, f): w, h = im.size; return im.crop((int(w * f), int(h * f), int(w * (1 - f)), int(h * (1 - f))))
CROP = {'glass/moon': .035, 'glass/lucky': .03, 'field/koi': .045, 'field/tea': .012}      # painted-in frames and paper margins

for i in IDS:
    if not os.path.exists(f'{src}/{i}-glass.png'): continue
    im = inset(Image.open(f'{src}/{i}-glass.png').convert('RGB'), CROP.get(f'glass/{i}', 0)).resize((1024, 572), Image.LANCZOS); im.save(f'{out}/glass/{i}.webp', quality=84)
    im = inset(Image.open(f'{src}/{i}-field.png').convert('RGB'), CROP.get(f'field/{i}', 0)).resize((768, 1144), Image.LANCZOS)
    if i == 'koi':                                                      # the paper showed in its two bottom corners
        a = np.asarray(im).copy(); w = a.min(2) > 215; w[: 900] = False; a[np.asarray(Image.fromarray((w * 255).astype('uint8')).filter(ImageFilter.MaxFilter(7))) > 0] = (10, 40, 46); im = Image.fromarray(a)
    im.save(f'{out}/field/{i}.webp', quality=82)
    im = Image.open(f'{src}/{i}-tokens.png'); W, H = im.size; sheet = Image.new('RGBA', (768, 512))
    k = key(im)
    for n in range(6):
        t = pick(k, (n % 3 + .5) * W / 3, (n // 3 + .5) * H / 2, W / 3, H / 2)
        s = 232 / max(t.size); t = t.resize((max(1, round(t.width * s)), max(1, round(t.height * s))), Image.LANCZOS)
        sheet.paste(t, (n % 3 * 256 + (256 - t.width) // 2, n // 3 * 256 + (256 - t.height) // 2))
    sheet.save(f'{out}/tokens/{i}.webp', quality=88)
if os.path.exists(f'{src}/room.png'): Image.open(f'{src}/room.png').convert('RGB').resize((1376, 768)).save(f'{out}/room.webp', quality=78)

# v1.1: wide backglasses (4:1) for wide screens, painted goal icons (4x4 sheet) and arcade props (4x2 sheet)
os.makedirs(f'{out}/wide', exist_ok=True); os.makedirs(f'{out}/props', exist_ok=True)
for i in IDS:
    if os.path.exists(f'{src}/{i}-wide.png'): Image.open(f'{src}/{i}-wide.png').convert('RGB').resize((1280, 318), Image.LANCZOS).save(f'{out}/wide/{i}.webp', quality=84)
def grid(name, cols, rows, size):
    im = Image.open(f'{src}/{name}.png'); W, H = im.size; k = key(im)
    for n in range(cols * rows): t = pick(k, (n % cols + .5) * W / cols, (n // cols + .5) * H / rows, W / cols, H / rows); t.thumbnail((size, size), Image.LANCZOS); yield n, t
if os.path.exists(f'{src}/goals.png'):
    sheet = Image.new('RGBA', (512, 512))
    for n, t in grid('goals', 4, 4, 120): sheet.paste(t, (n % 4 * 128 + (128 - t.width) // 2, n // 4 * 128 + (128 - t.height) // 2))
    sheet.save(f'{out}/goals.webp', quality=90)
if os.path.exists(f'{src}/props.png'):
    for n, t in grid('props', 4, 2, 420): trim(t).save(f'{out}/props/{["jukebox", "gumball", "bear", "greenlamp", "lavalamp", "popcorn", "claw", "claw2"][n]}.webp', quality=86)
# v1.1: a prop for each machine's corner of the room (5x2 sheet)
if os.path.exists(f'{src}/theme.png'):
    os.makedirs(f'{out}/theme', exist_ok=True)
    for n, t in grid('theme', 5, 2, 360): t.save(f'{out}/theme/{"sunny camp koi rink snow deep tea moon dragon lucky".split()[n]}.webp', quality=86)
