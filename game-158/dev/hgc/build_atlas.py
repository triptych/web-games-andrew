"""build_atlas.py: turn the generated art in dev/hgc/raw (not in git) into assets/hgc/atlas.png + atlas.json.

    python3 -I game-158/dev/hgc/build_atlas.py

Every picture is reduced to the size of a block of text cells (a cell is 9 x 14 px), dithered to true 1-bit
(Floyd-Steinberg) and packed into one transparent-and-white atlas; the game tints it with the monitor's phosphor colour.
  portraits  p.<class>.<face>   81 x 84   (9 x 6 cells)   from a 6 x 4 sheet: columns are classes, rows are faces
  foes       f.<shape>          99 x 56   (11 x 4 cells)  from a 4 x 3 sheet
  items      i.<kind>           45 x 42   (5 x 3 cells)   from a 2 x 2 sheet
  banners    b.<zone>          243 x 112  (27 x 8 cells)  one picture each, cover-cropped
"""
import json
import os
from PIL import Image, ImageDraw, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
OUT = os.path.join(HERE, '..', '..', 'assets', 'hgc')
os.makedirs(OUT, exist_ok=True)

CLASSES = ['knight', 'rogue', 'mage', 'cleric', 'ranger', 'bard']
SHAPES = ['rat', 'slime', 'bot', 'wolf', 'ghost', 'golem', 'serpent', 'skull', 'eye', 'knight', 'spider', 'dragon']
ITEMS = ['blade', 'staff', 'armor', 'charm']
BANNERS = ['boot', 'wires', 'drive', 'marsh', 'wall', 'null', 'root', 'title', 'inn']
sprites = {}


def load(name):
    return Image.open(os.path.join(RAW, name + '.png')).convert('L')


def one_bit(img, gamma=1.0):
    """Stretch the tones, then Floyd-Steinberg to 1-bit; returns an 'LA' image: white where lit, clear elsewhere."""
    img = ImageOps.autocontrast(img, cutoff=1)
    if gamma != 1.0:
        img = img.point(lambda v: int(255 * ((v / 255) ** gamma)))
    bw = img.convert('1')                                  # Floyd-Steinberg
    a = bw.convert('L')
    out = Image.merge('LA', (Image.new('L', a.size, 255), a))
    return out


def contain(img, w, h, trim=True, pad=0.04):
    if trim:
        bb = img.point(lambda v: 255 if v > 40 else 0).getbbox()
        if bb:
            img = img.crop(bb)
    iw, ih = img.size
    s = min(w * (1 - pad) / iw, h * (1 - pad) / ih)
    img = img.resize((max(1, round(iw * s)), max(1, round(ih * s))), Image.LANCZOS)
    canvas = Image.new('L', (w, h), 0)
    canvas.paste(img, ((w - img.width) // 2, (h - img.height) // 2))
    return canvas


def cover(img, w, h):
    iw, ih = img.size
    s = max(w / iw, h / ih)
    img = img.resize((round(iw * s), round(ih * s)), Image.LANCZOS)
    x, y = (img.width - w) // 2, (img.height - h) // 2
    return img.crop((x, y, x + w, y + h))


def clear_paper(cell):
    """Some portrait cells came back on white paper: make that background black (flood from the top and sides)."""
    w, h = cell.size
    border = [cell.getpixel((x, 3)) for x in range(0, w, 8)] + [cell.getpixel((3, y)) for y in range(0, int(h * 0.5), 8)]
    if sum(border) / len(border) < 110:
        return cell
    bw = cell.point(lambda v: 255 if v > 150 else 0)
    seeds = [(x, 2) for x in range(0, w, 6)] + [(2, y) for y in range(0, int(h * 0.55), 6)] + [(w - 3, y) for y in range(0, int(h * 0.55), 6)]
    for s in seeds:
        if bw.getpixel(s) == 255:
            ImageDraw.floodfill(bw, s, 128, thresh=0)
    # everything the flood reached (value 128) becomes background; keep the original tones elsewhere
    mask = bw.point(lambda v: 0 if v == 128 else 255)
    return Image.composite(cell, Image.new('L', cell.size, 0), mask)


def put(name, img):
    sprites[name] = img


# portraits: 6 columns x 4 rows
sheet = load('portraits')
cw, ch = sheet.width / 6, sheet.height / 4
for r in range(4):
    for c in range(6):
        cell = sheet.crop((round(c * cw) + 4, round(r * ch) + 4, round((c + 1) * cw) - 4, round((r + 1) * ch) - 4))
        cell = clear_paper(cell)
        cell = cover(cell, 81, 84) if False else contain(cell, 81, 84, trim=False, pad=0)
        put(f'p.{CLASSES[c]}.{r}', one_bit(cell, 0.9))

# foes: 4 x 3
sheet = load('foes')
cw, ch = sheet.width / 4, sheet.height / 3
for i, name in enumerate(SHAPES):
    r, c = divmod(i, 4)
    cell = sheet.crop((round(c * cw) + 6, round(r * ch) + 6, round((c + 1) * cw) - 6, round((r + 1) * ch) - 6))
    put(f'f.{name}', one_bit(contain(cell, 99, 56), 0.9))

# items: 2 x 2 (the sheet has white grid lines between the cells: inset past them)
sheet = load('items')
cw, ch = sheet.width / 2, sheet.height / 2
for i, name in enumerate(ITEMS):
    r, c = divmod(i, 2)
    cell = sheet.crop((round(c * cw) + 14, round(r * ch) + 14, round((c + 1) * cw) - 14, round((r + 1) * ch) - 14))
    put(f'i.{name}', one_bit(contain(cell, 45, 42), 0.9))

# banners
for name in BANNERS:
    put(f'b.{name}', one_bit(cover(load('banner-' + name), 243, 112), 0.95))

# pack in rows (a shelf packer)
order = sorted(sprites, key=lambda n: (-sprites[n].height, n))
AW = 1024
x = y = rowh = 0
pos = {}
for n in order:
    im = sprites[n]
    if x + im.width > AW:
        x, y, rowh = 0, y + rowh + 1, 0
    pos[n] = [x, y, im.width, im.height]
    x += im.width + 1
    rowh = max(rowh, im.height)
atlas = Image.new('LA', (AW, y + rowh), (0, 0))
for n, (px, py, w, h) in pos.items():
    atlas.paste(sprites[n], (px, py))
atlas.save(os.path.join(OUT, 'atlas.png'), optimize=True)
json.dump(pos, open(os.path.join(OUT, 'atlas.json'), 'w'), separators=(',', ':'), sort_keys=True)
print(len(pos), 'sprites,', atlas.size, os.path.getsize(os.path.join(OUT, 'atlas.png')) // 1024, 'KB')
# a contact sheet to look at (white on black, doubled)
prev = Image.new('L', atlas.size, 0)
prev.paste(atlas.split()[0], mask=atlas.split()[1])
prev.resize((atlas.width * 1, atlas.height * 1), Image.NEAREST).save('/tmp/atlas-preview.png')
