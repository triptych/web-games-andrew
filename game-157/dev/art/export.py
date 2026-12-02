"""export.py — turn the raw fal paintings (dev/art/raw, not in git) into the game's assets/art.

    python3 game-157/dev/art/export.py

Portraits 384 px WebP (Ilo's came with a painted border: cropped), backdrops and endings 1600x900 WebP, the title
1920 wide, the NPC sheet split into three portraits, and the icon sheets cut into 96 px WebP icons with the
magenta key (and the faint grid lines between cells) made transparent.
"""
from PIL import Image
import os

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
OUT = os.path.join(HERE, '..', '..', 'assets', 'art')
os.makedirs(os.path.join(OUT, 'icons'), exist_ok=True)


def save(im, name, q=82):
    im.save(os.path.join(OUT, name), 'WEBP', quality=q, method=6)


def crop_frac(im, f):
    w, h = im.size
    return im.crop((int(w * f), int(h * f), int(w * (1 - f)), int(h * (1 - f))))


# portraits
for who in ['corwen', 'pell', 'marisol', 'ilo', 'kestrel', 'vaskhar', 'echo', 'wennick']:
    im = Image.open(os.path.join(RAW, f'portrait-{who}.png')).convert('RGB')
    if who == 'ilo':
        im = crop_frac(im, 0.045)
    save(im.resize((384, 384), Image.LANCZOS), f'portrait-{who}.webp')

npc = Image.open(os.path.join(RAW, 'portrait-npcs.png')).convert('RGB')
W, H = npc.size
for i, who in enumerate(['tam', 'gubb', 'nan']):
    cx = int(W * (i + 0.5) / 3)
    s = min(H, W // 3)
    box = (cx - s // 2, (H - s) // 2, cx + s // 2, (H + s) // 2)
    save(npc.crop(box).resize((384, 384), Image.LANCZOS), f'portrait-{who}.webp')

# backdrops, endings, title
for name in ['citadel', 'marches', 'river', 'fen', 'thornwood', 'snow', 'coast', 'saltmere', 'lighthouse', 'camp']:
    save(Image.open(os.path.join(RAW, f'bg-{name}.jpg')).convert('RGB').resize((1600, 893), Image.LANCZOS), f'bg-{name}.webp', 78)
for name in ['marisol', 'ilo', 'kestrel', 'finale']:
    save(Image.open(os.path.join(RAW, f'cg-{name}.jpg')).convert('RGB').resize((1600, 893), Image.LANCZOS), f'cg-{name}.webp', 80)
save(Image.open(os.path.join(RAW, 'title.jpg')).convert('RGB').resize((1920, 1072), Image.LANCZOS), 'title.webp', 80)


# icons
def key(px):
    r, g, b = px[:3]
    # magenta and the darker purple grid lines between cells
    m = min(r - g, b - g)
    if m > 70 and abs(r - b) < 110:
        return 0
    if m > 40 and abs(r - b) < 110:
        return int(255 * (70 - m) / 30)
    return 255


def cut(sheet, cols, rows, names, size=96, margin=0.06):
    im = Image.open(os.path.join(RAW, sheet)).convert('RGBA')
    W, H = im.size
    cw, ch = W / cols, H / rows
    for i, name in enumerate(names):
        if not name:
            continue
        c, r = i % cols, i // cols
        box = (int(c * cw + cw * margin), int(r * ch + ch * margin), int((c + 1) * cw - cw * margin), int((r + 1) * ch - ch * margin))
        cell = im.crop(box)
        px = cell.load()
        for y in range(cell.height):
            for x in range(cell.width):
                a = key(px[x, y])
                if a < 255:
                    p = px[x, y]
                    px[x, y] = (p[0], p[1], p[2], min(p[3], a))
        bb = cell.getbbox()
        if bb:
            cell = cell.crop(bb)
        s = max(cell.width, cell.height)
        sq = Image.new('RGBA', (s, s), (0, 0, 0, 0))
        sq.paste(cell, ((s - cell.width) // 2, (s - cell.height) // 2))
        save(sq.resize((size, size), Image.LANCZOS), os.path.join('icons', name + '.webp'), 90)


cut('icons-kinds.png', 4, 4, ['blade', 'spear', 'bow', 'staff', 'dagger', 'fire', 'frost', 'storm',
                              'light', 'shadow', 'earth', 'tide', 'hp', 'mp', 'ember', 'shell'])
cut('icons-items.png', 4, 4, ['aegis', 'conch', 'lantern', 'ring', 'staffrelic', 'honeycake', 'feather', 'oldmap',
                              'whetstone', 'seaglass', 'pressedflower', 'shell2', 'starchart', 'pipe', 'carvedfox', 'tonic'])
cut('icons-misc.png', 2, 2, ['salts', 'gratitude', 'camp', 'cottage'])
os.replace(os.path.join(OUT, 'icons', 'shell2.webp'), os.path.join(OUT, 'icons', 'whorlshell.webp'))
print('exported to', os.path.relpath(OUT))
