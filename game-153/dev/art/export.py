"""Turn the raw ElevenLabs renders into SPIKEFALL's art/.

    python3 -I game-153/dev/art/export.py RAW      # RAW holds the PNGs named below, as downloaded

Sprite sheets (sheet0/1/2.png, 4x4 at 2048 px) were painted on flat light grey. Each cell is keyed out (flood fill
from the cell border through pixels near the grey, then any exact-grey pixel left), trimmed, and brought back to
its own pixel grid: the renders draw one art pixel as ~8 screen pixels, so the cell is sampled at the centre of
every 8x8 block (nearest neighbour) and alpha is made hard. The game scales them back up with smoothing off.
All sprites go into one atlas, art/sprites.png, with art/sprites.json naming each rectangle.

Icons (icons-a/b.png, 5x4 at 2048x1638) are cut the same way into art/icons.png, 32 px cells in a row of 40.
Backgrounds (bg-<planet>.png) and the title are brought down to their pixel grid too and saved as webp.
"""
import sys, os, json
from collections import deque
from PIL import Image

RAW = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'art')
os.makedirs(OUT, exist_ok=True)
sys.path.insert(0, HERE)

# the sheets' cells, in the order js/sim/data/planets.js gives them (cell = [sheet, index])
CELLS = json.load(open(os.path.join(HERE, 'cells.json')))   # written by cells.mjs: { id: [sheet, index, kind] }
FLIP = set()            # ids drawn facing left that need mirroring (checked on the contact sheet)
PX = 8                  # screen pixels per art pixel in the renders


def key_out(im, tol=26):
    """Grey background → transparent: flood fill from the border, then any near-exact grey left inside."""
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    bg = px[2, 2][:3]
    near = lambda c, t: abs(c[0] - bg[0]) + abs(c[1] - bg[1]) + abs(c[2] - bg[2]) <= t
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x]:
            continue
        seen[y * w + x] = 1
        c = px[x, y]
        if not near(c, tol):
            continue
        px[x, y] = (0, 0, 0, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    for y in range(h):
        for x in range(w):
            c = px[x, y]
            if c[3] and near(c, 8):
                px[x, y] = (0, 0, 0, 0)
    return im


def to_grid(im, px=PX):
    """Sample the centre of every px×px block: back to the art's own pixels, alpha hard."""
    w, h = im.size
    gw, gh = max(1, round(w / px)), max(1, round(h / px))
    out = Image.new('RGBA', (gw, gh))
    s, o = im.load(), out.load()
    for y in range(gh):
        for x in range(gw):
            c = s[min(w - 1, int((x + 0.5) * w / gw)), min(h - 1, int((y + 0.5) * h / gh))]
            o[x, y] = c if c[3] > 127 else (0, 0, 0, 0)
    return out


def trim(im):
    bb = im.getbbox()
    return im.crop(bb) if bb else im


def cut(sheet, cols, rows, idx):
    cw, ch = sheet.width / cols, sheet.height / rows
    c, r = idx % cols, idx // cols
    return sheet.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)))


def pack(items, pad=1, width=1024):
    """Shelf-pack [(id, image)] into one atlas."""
    items = sorted(items, key=lambda t: -t[1].height)
    x = y = shelf = 0
    rects = {}
    for k, im in items:
        if x + im.width > width:
            x, y, shelf = 0, y + shelf + pad, 0
        rects[k] = (x, y, im.width, im.height)
        x += im.width + pad
        shelf = max(shelf, im.height)
    atlas = Image.new('RGBA', (width, y + shelf))
    for k, im in items:
        atlas.paste(im, rects[k][:2])
    return atlas, rects


def main():
    sheets = {i: key_out(Image.open(os.path.join(RAW, f'sheet{i}.png'))) for i in range(3)}
    sprites = []
    for sid, (si, idx, kind) in CELLS.items():
        im = trim(to_grid(trim(cut(sheets[si], 4, 4, idx))))
        if sid in FLIP:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        sprites.append((sid, im))
        print(f'{sid:14s} {im.size}')
    atlas, rects = pack(sprites)
    atlas.save(os.path.join(OUT, 'sprites.png'), optimize=True)
    json.dump(rects, open(os.path.join(OUT, 'sprites.json'), 'w'), separators=(',', ':'))
    print('sprites.png', atlas.size)

    icons = []
    for n, name in enumerate(['icons-a', 'icons-b']):
        sheet = key_out(Image.open(os.path.join(RAW, f'{name}.png')))
        for i in range(20):
            im = trim(to_grid(trim(cut(sheet, 5, 4, i))))
            im.thumbnail((32, 32), Image.NEAREST)
            cell = Image.new('RGBA', (32, 32))
            cell.paste(im, ((32 - im.width) // 2, (32 - im.height) // 2))
            icons.append(cell)
    strip = Image.new('RGBA', (32 * len(icons), 32))
    for i, c in enumerate(icons):
        strip.paste(c, (32 * i, 0))
    strip.save(os.path.join(OUT, 'icons.png'), optimize=True)
    print('icons.png', strip.size)

    for p in ['ferrum', 'verdance', 'mirefen', 'glacia', 'neonprime', 'aurelith']:
        im = Image.open(os.path.join(RAW, f'bg-{p}.png')).convert('RGB')
        im = im.resize((im.width // 4, im.height // 4), Image.BOX)
        im.save(os.path.join(OUT, f'bg-{p}.webp'), 'WEBP', quality=88, method=6)
        print('bg', p, im.size)
    im = Image.open(os.path.join(RAW, 'title.png')).convert('RGB')
    im = im.resize((im.width // 2, im.height // 2), Image.BOX)
    im.save(os.path.join(OUT, 'title.webp'), 'WEBP', quality=86, method=6)
    print('title', im.size)


if __name__ == '__main__':
    main()
