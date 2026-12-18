"""Cut the ElevenLabs icon sheets (raw/icons-1..3.png, 4x4 grids on flat magenta) into
assets/icons/<id>.webp with alpha, and the title painting into assets/art/title.webp.
Run from anywhere:  python3 game-181/dev/art/slice.py
Order: JOURNAL order (finds, then creatures), 16 per sheet, row by row. It must match dev/art/prompts.mjs."""
import json, os, re, subprocess
from collections import deque
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(GAME, 'assets', 'icons')
ART = os.path.join(GAME, 'assets', 'art')
os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)

ids = json.loads(subprocess.check_output(['node', '-e',
    "import('" + os.path.join(GAME, 'js/sim/data/finds.js') + "').then(m=>console.log(JSON.stringify(m.JOURNAL)))"]))
assert len(ids) == 48, len(ids)
SIZE = 160

def is_key(p, key):
    r, g, b = p[:3]
    # magenta-ish: red and blue high, green well below both
    return r > 170 and b > 170 and g < min(r, b) - 70

def cut(cell):
    w, h = cell.size
    px = cell.load()
    key = px[2, 2]
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        i = y * w + x
        if seen[i] or not is_key(px[x, y], key):
            continue
        seen[i] = 1
        px[x, y] = (0, 0, 0, 0)
        if x > 0: q.append((x - 1, y))
        if x < w - 1: q.append((x + 1, y))
        if y > 0: q.append((x, y - 1))
        if y < h - 1: q.append((x, y + 1))
    # pink holes inside (the hag stone, the cork float) and the magenta-tinted rim
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a and r > 200 and b > 200 and g < 150:
                px[x, y] = (0, 0, 0, 0)
            elif a and r > 120 and b > 120 and g < min(r, b) - 45:
                # a fringe pixel: pull the magenta out of it and fade it
                m = min(r, b) - g
                px[x, y] = (min(r, g + 60), g, min(b, g + 60), max(0, 255 - m * 2))
    alpha = cell.getchannel('A').filter(ImageFilter.MinFilter(3))
    cell.putalpha(alpha)
    bbox = cell.getbbox()
    return cell.crop(bbox) if bbox else cell

for s in range(3):
    sheet = Image.open(os.path.join(HERE, 'raw', f'icons-{s + 1}.png')).convert('RGBA')
    W = sheet.size[0] // 4
    for k in range(16):
        r, c = divmod(k, 4)
        cell = sheet.crop((c * W, r * W, c * W + W, r * W + W))
        im = cut(cell)
        side = max(im.size)
        sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        sq.paste(im, ((side - im.size[0]) // 2, (side - im.size[1]) // 2))
        sq = sq.resize((SIZE, SIZE), Image.LANCZOS)
        sq.save(os.path.join(OUT, ids[s * 16 + k] + '.webp'), quality=88, method=6)

# contact sheet for checking by eye
cs = Image.new('RGBA', (8 * SIZE, 6 * SIZE), (236, 228, 214, 255))
for i, n in enumerate(ids):
    im = Image.open(os.path.join(OUT, n + '.webp'))
    cs.alpha_composite(im, ((i % 8) * SIZE, (i // 8) * SIZE))
cs.convert('RGB').save(os.path.join(HERE, 'contact.jpg'), quality=85)

# the title painting: trim the paper border, keep 1600 px wide
t = Image.open(os.path.join(HERE, 'raw', 'title.png')).convert('RGB')
W, H = t.size
t = t.crop((int(W * 0.035), int(H * 0.06), int(W * 0.965), int(H * 0.94))).resize((1600, int(1600 * (H * 0.88) / (W * 0.93))), Image.LANCZOS)
t.save(os.path.join(ART, 'title.webp'), quality=82, method=6)
print('ok', len(ids), 'icons; title', t.size)
