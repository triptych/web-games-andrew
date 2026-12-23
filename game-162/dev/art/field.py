"""The painted field (1.1.0): village buildings, props, crops, dungeon objects and ground, from seven fal images.

    python3 -I dev/art/field.py RAW_DIR        # RAW_DIR holds the PNGs named in README.md

Writes art/field.webp and js/view/field-atlas.js (every upright sprite), art/hearth.webp (Hearthmere's whole ground,
baked from the map in regions.js: run this again if the map changes) and art/dun-<id>.webp (each dungeon's surfaces).
"""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(os.path.dirname(HERE))
RAW = sys.argv[1]
OUT = os.path.join(GAME, 'art')
sys.path.insert(0, HERE)
from blobs import key_mask, fringe_clean  # noqa: E402

HI = 4      # a sprite's frame holds up to this many pixels per game pixel
G = 3       # the grounds hold this many
TILE = 16

# id -> (sheet, column, row, width in game px, mirrored). Buildings also give where the door is, 0..1 across.
BUILD = {
    'I': (0, 0, 108, False, .497), 'G': (1, 0, 108, False, .497), 'K': (2, 0, 106, True, .637),
    'W': (0, 1, 108, False, .64), 'S': (1, 1, 108, False, .40), 'A': (2, 1, 102, False, .46),
    'P': (0, 2, 106, False, .49), 'T': (1, 2, 110, False, .49), 'B': (2, 2, 86, False, .50),
}
PROPS = [('oak', 38), ('pine', 27), ('cherry', 36), ('bush', 20), ('well', 26), ('lamp', 13), ('sign', 18), ('fence', 24),
         ('crates', 30), ('stall', 38), ('hay', 24), ('scarecrow', 22), ('flowerbed', 32), ('bench', 30), ('boat', 34), ('arch', 74)]
OBJECTS = [('chest', 15), ('chest_open', 15), ('vault', 15), ('vault_open', 15), ('down', 16), ('up', 16), ('door', 16), ('lock', 16),
           ('crystal', 11), ('altar', 18), ('boulder', 15), ('brazier', 15), ('spring', 17), ('dry', 17), ('tablet', 13), ('riddle', 16)]
CROPS = [('seedling', 9), ('leafy', 14), ('turnip', 10), ('potato', 14), ('carrot', 13), ('wheat', 13), ('tomato', 13), ('pumpkin', 16),
         ('glowcap', 14), ('ember_pepper', 13), ('frostberry', 15), ('sunfruit', 12), ('moonmelon', 15), ('starbean', 15), ('ore', 16), ('bramble', 16)]
DUNGEONS = ['forest', 'tide', 'ember', 'sky', 'academy', 'desert', 'hush', 'starwell']
# the band of each wall painting that the 24 px wall face shows: top edge, 0..1 (its height is a quarter and a half)
BAND = {'forest': .30, 'tide': .30, 'ember': .10, 'sky': .24, 'academy': .27, 'desert': .24, 'hush': .30, 'starwell': .25}


def cut(sheet, cols, rows, glows=True):
    """Each cell's figure as a cropped RGBA image. The sheets keep to their grid, so a cell is a figure."""
    im = Image.open(os.path.join(RAW, sheet + '.png')).convert('RGB')
    a = np.array(im)
    r, g, b = (a[..., i].astype(int) for i in range(3))
    if glows:
        # a glow painted over the magenta stays pinkish: drop it wherever it is
        fg = fringe_clean(a, nd.binary_opening(key_mask(a)))
        fg &= ~((r > 150) & (b > 150) & (g < 0.72 * np.minimum(r, b)) & (abs(r - b) < 90))
    else:
        # buildings have violet crystals of their own: only what is nearly pure magenta goes
        fg = nd.binary_opening(~((r > 205) & (b > 205) & (g < 70)))
    lab, n = nd.label(nd.binary_dilation(fg, iterations=2))
    H, W = fg.shape
    out = []
    boxes = nd.find_objects(lab)
    cells = {}
    for i, sl in enumerate(boxes):
        m = (lab[sl] == i + 1) & fg[sl]
        if m.sum() < 150:
            continue
        cy, cx = (sl[0].start + sl[0].stop) / 2, (sl[1].start + sl[1].stop) / 2
        cells.setdefault((int(cy * rows / H), int(cx * cols / W)), []).append(i + 1)
    for y in range(rows):
        for x in range(cols):
            m = np.isin(lab, cells[(y, x)]) & fg
            ys, xs = np.nonzero(m)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            out.append(Image.fromarray(np.dstack([a[y0:y1, x0:x1], (m[y0:y1, x0:x1] * 255).astype(np.uint8)]), 'RGBA'))
    return out


def frame(im, gw, flip=False):
    """Shrink to HI times its game size: colours averaged inside the figure only, edges kept hard."""
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    gh = round(im.height * gw / im.width)
    k = min(HI, im.width / gw)
    w, h = round(gw * k), round(gh * k)
    a = np.array(im, np.float32)
    al = a[..., 3:] / 255
    pre = Image.fromarray((a[..., :3] * al).astype(np.uint8)).resize((w, h), Image.BOX)
    sm = np.array(im.split()[3].resize((w, h), Image.BOX), np.float32)[..., None] / 255
    rgb = np.clip(np.array(pre, np.float32) / np.maximum(sm, .02), 0, 255)
    on = sm[..., 0] >= .5
    out = Image.fromarray(np.dstack([rgb.astype(np.uint8) * on[..., None], (on * 255).astype(np.uint8)]), 'RGBA')
    out.game = (gw, gh)
    return out


def pack(frames, width=2048, pad=2):
    x = y = shelf = 0
    rects = {}
    for k, im in sorted(frames.items(), key=lambda kv: -kv[1].height):
        if x + im.width > width:
            x, y, shelf = 0, y + shelf + pad, 0
        rects[k] = [x, y, im.width, im.height, *im.game]
        x += im.width + pad
        shelf = max(shelf, im.height)
    atlas = Image.new('RGBA', (width, y + shelf))
    for k, im in frames.items():
        atlas.paste(im, tuple(rects[k][:2]))
    return atlas, rects


def cells(name, cols, rows, inset=.012):
    im = Image.open(os.path.join(RAW, name + '.png')).convert('RGB')
    w, h = im.width / cols, im.height / rows
    return [im.crop((round((x + inset) * w), round((y + inset) * h), round((x + 1 - inset) * w), round((y + 1 - inset) * h)))
            for y in range(rows) for x in range(cols)]


def seamless(im, size, m=.09):
    """A size x size tile whose left/right and top/bottom edges meet: the last strip fades into the first."""
    n = round(size * (1 + m))
    a = np.array(im.resize((n, n), Image.LANCZOS), np.float32)
    e = n - size
    t = np.linspace(0, 1, e)[None, :, None]
    b = a[:, :size].copy()
    b[:, :e] = a[:, size:] * (1 - t) + a[:, :e] * t
    c = b[:size].copy()
    t = t.transpose(1, 0, 2)
    c[:e] = b[size:] * (1 - t) + b[:e] * t
    return c


def tiled(tex, h, w):
    return np.tile(tex, (h // tex.shape[0] + 1, w // tex.shape[1] + 1, 1))[:h, :w]


def blur_noise(h, w, s, seed):
    n = nd.gaussian_filter(np.random.default_rng(seed).standard_normal((h, w)), s, mode='wrap')
    return n / n.std()


def up(m):
    return np.repeat(np.repeat(m, G, 0), G, 1)


def hearth():
    M = json.loads(subprocess.run(['node', os.path.join(HERE, 'town-map.mjs')], capture_output=True, text=True, check=True).stdout)
    rows = M['rows']
    H, W = len(rows) * TILE, len(rows[0]) * TILE
    grass, dirt, cobble, water, soil, leaves = cells('ground', 3, 2)
    tex = lambda im, tiles: tiled(seamless(im, tiles * TILE * G), H * G, W * G)
    at = lambda f: np.array([[f(ch, x, y) for x, ch in enumerate(r)] for y, r in enumerate(rows)])
    big = lambda m: np.repeat(np.repeat(m, TILE, 0), TILE, 1).astype(np.float32)
    rough = blur_noise(H, W, 2.2, 7)

    def shape(tiles, soft=3.2, wob=.07, cut_at=.5):
        """The tiles' outline with its corners rounded and its edge made ragged, at one game pixel's grain."""
        f = nd.gaussian_filter(np.pad(big(tiles), 32, mode='edge'), soft)[32:-32, 32:-32]
        return f + rough * wob > cut_at

    door = lambda x, y: any(r['x'] + (r['w'] >> 1) == x and y == r['y'] + r['h'] - 1 for r in M['roofs'].values())
    paved = lambda x, y: 18 <= x <= 29 and 13 <= y <= 21
    road = at(lambda ch, x, y: ch == '=' or ch in 'EF' or (ch in 'xw' and paved(x, y)) or (door(x, y))
              or (23 <= x <= 24 and y >= 8 and ch not in 'H'))
    plaza = at(lambda ch, x, y: paved(x, y) and ch in '=xw')
    pond = at(lambda ch, x, y: ch in '~D' or (ch == 'b' and x >= 29 and y >= 24))
    plot = np.zeros(road.shape, bool)
    for x, y in M['plots']:
        plot[y, x] = True
    wood = at(lambda ch, x, y: x < 2 or y < 2 or x >= len(rows[0]) - 2 or (y >= len(rows) - 2 and ch == 't'))

    # calm the grass so the people stand out, with broad patches of lighter and darker meadow
    base = tex(grass, 8)
    base = base * .62 + base.mean((0, 1)) * .38
    base = base * np.array([1.0, 1.02, .96]) * (1.02 + .055 * np.clip(up(blur_noise(H, W, 26, 3)), -2, 2))[..., None]
    img = base

    def lay(t, m, rim, rim_col, rim_a, dark=1.0):
        """Lay a texture inside mask m, with a rim of the ground's own edge `rim` px wide just inside it."""
        nonlocal img
        M3 = up(m)[..., None]
        img = np.where(M3, t * dark, img)
        edge = up(m & ~nd.binary_erosion(m, iterations=rim))[..., None]
        img = np.where(edge, img * (1 - rim_a) + np.array(rim_col, np.float32) * rim_a, img)

    img = np.where(up(shape(wood, 5, .1))[..., None], tex(leaves, 8) * .55, img)
    earth = tex(dirt, 8)
    r = shape(road)
    # a worn verge where grass meets the road
    verge = nd.binary_dilation(r, iterations=1) & ~r
    img = np.where(up(verge)[..., None], img * .72, img)
    lay(earth * .72 + earth.mean((0, 1)) * .28, r, 1, (120, 84, 48), .45)
    stone = tex(cobble, 8)
    lay(stone * .78 + stone.mean((0, 1)) * .22, shape(plaza, 2.2, .05), 1, (92, 76, 62), .6, .97)
    lay(tex(soil, 4), shape(plot, 1.6, .05), 1, (52, 30, 18), .7, .95)
    # the pond: a sandy bank, a dark lip, foam, then water that deepens toward the middle
    bank = shape(pond, 9, .035, .36)
    water_m = shape(pond, 9, .035, .5)
    lay(earth * np.array([1.1, 1.08, .98]), bank, 1, (110, 92, 56), .5)
    deep = np.clip(nd.distance_transform_edt(water_m) / 44, 0, 1)
    wt = tex(water, 8)
    wt = wt * np.array([.62, .82, .9]) * (1.02 - .42 * nd.zoom(deep, G, order=1))[..., None]
    lay(wt, water_m, 1, (38, 66, 96), .9)
    foam = nd.binary_erosion(water_m, iterations=2) & ~nd.binary_erosion(water_m, iterations=3)
    img = np.where(up(foam & (rough > -.6))[..., None], img * .4 + np.array([214, 240, 250]) * .6, img)

    # small things at one game pixel's grain: flowers, tall grass
    px = img.reshape(H, G, W, G, 3)
    rng = np.random.default_rng(5)
    def dot(x, y, col, a=1.0):
        if 0 <= x < W and 0 <= y < H:
            px[y, :, x] = px[y, :, x] * (1 - a) + np.array(col, np.float32) * a
    clear = ~(nd.binary_dilation(r, iterations=2) | bank | up1(plot))
    petals = [(255, 122, 150), (255, 226, 96), (200, 150, 255), (255, 255, 255), (255, 160, 90)]
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == ',':
                for _ in range(7):
                    gx, gy = x * 16 + rng.integers(1, 15), y * 16 + rng.integers(6, 15)
                    if clear[min(gy, H - 1), gx]:
                        for k in range(rng.integers(4, 8)):
                            dot(gx, gy - k, (44, 104, 40) if k < 3 else (150, 206, 84))
                        dot(gx + 1, gy - 2, (98, 164, 62)); dot(gx - 1, gy - 1, (62, 128, 48))
            if ch == 'r' or (ch in '.' and rng.random() < .10):
                for _ in range(5 if ch == 'r' else 2):
                    gx, gy = x * 16 + rng.integers(2, 14), y * 16 + rng.integers(2, 14)
                    if clear[gy, gx]:
                        c = petals[rng.integers(len(petals))]
                        dot(gx, gy + 2, (40, 92, 36)); dot(gx, gy + 1, (40, 92, 36))
                        for dx, dy in ((0, -1), (1, 0), (-1, 0), (0, 1)):
                            dot(gx + dx, gy + dy, c)
                        dot(gx, gy, (250, 200, 60) if c != petals[1] else (220, 130, 40))

    # the pier: planks over the water, posts at its edge
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch not in 'bD':
                continue
            flat = y == 26
            for j in range(16):
                for i in range(16):
                    u, v = (i, j) if flat else (j, i)
                    if v < 1 or v > 14:
                        continue
                    n = rng.random() * 14 - 7
                    c = np.array((150, 104, 62)) + n + (18 if u % 5 == 1 else 0) - (64 if u % 5 == 0 else 0) - (30 if v in (1, 14) else 0)
                    dot(x * 16 + i, y * 16 + j, c)
            if flat:
                for i in range(16):
                    dot(x * 16 + i, y * 16 + 15, (62, 40, 28)); dot(x * 16 + i, y * 16 + 16, (20, 44, 74), .6)
                for i in (3, 4):
                    for j in range(12, 20):
                        dot(x * 16 + i, y * 16 + j, (92, 62, 40) if i == 3 else (66, 44, 30))

    # soft shadows under what stands up: buildings, trees, fences and props
    sh = np.zeros((H, W), np.float32)
    for r_ in M['roofs'].values():
        sh[(r_['y'] + r_['h'] - 2) * 16:(r_['y'] + r_['h']) * 16 + 5, r_['x'] * 16:(r_['x'] + r_['w']) * 16 + 4] = .5
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in 'tcxwF':
                rx, ry = {'t': (13, 6), 'c': (9, 2)}.get(ch, (10, 4))
                yy, xx = np.ogrid[:H, :W]
                y0, y1, x0, x1 = max(0, y * 16), min(H, y * 16 + 28), max(0, x * 16 - 12), min(W, x * 16 + 28)
                e = ((xx[:, x0:x1] - (x * 16 + 9)) / rx) ** 2 + ((yy[y0:y1] - (y * 16 + 14)) / ry) ** 2 <= 1
                sh[y0:y1, x0:x1] = np.maximum(sh[y0:y1, x0:x1], e * .42)
    sh = nd.gaussian_filter(sh, 1.2)
    img = img * (1 - up(sh)[..., None])
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'hearth.webp'), quality=80, method=6)


def up1(tiles):
    return np.repeat(np.repeat(tiles, TILE, 0), TILE, 1)


def dungeons():
    """One picture a dungeon, 8 tiles (384 px) wide: floor 8x8 tiles, then a wall face 24 game px high, then the wall's top 8x4."""
    floors, walls = cells('floors', 4, 2), cells('walls', 4, 2)
    n = 8 * TILE * G
    for d, f, w in zip(DUNGEONS, floors, walls):
        fl = seamless(f, n)
        if d == 'forest':
            fl = fl * .8 + fl.mean((0, 1)) * .2
        if d == 'starwell':
            fl = fl * 1.7 + 8          # the painting is nearly black: lift it clear of its walls
        if d == 'desert':
            fl = fl * .86
        half = seamless(w, n // 2)     # the face at twice the floor's scale would be coarse: two repeats across
        y0 = round(BAND[d] * (n // 2))
        face = np.tile(half, (2, 2, 1))[y0:y0 + 24 * G]
        lit = np.linspace(1.12, .74, 24 * G)[:, None, None]
        top = np.tile(half, (1, 2, 1))
        grey = top.mean(2, keepdims=True)
        top = (top * .5 + grey * .2 + top.mean((0, 1)) * .3) * .34
        a = np.concatenate([fl, face * lit, top])
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(OUT, f'dun-{d}.webp'), quality=82, method=6)
    # what lies in a dungeon's way, seamless: water, lava, sand (4x4 tiles each, side by side)
    k = 4 * TILE * G
    water = seamless(cells('ground', 3, 2)[3], k) * np.array([.34, .58, .72])
    lava = seamless(walls[2], k) * np.array([1.25, 1.0, .8]) + np.array([46, 8, 0])
    sand = seamless(floors[5], k) * np.array([.86, .78, .66])
    shelf = seamless(walls[4], k)
    Image.fromarray(np.clip(np.concatenate([water, lava, sand, shelf], 1), 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'dun-hazard.webp'), quality=84, method=6)


def main():
    frames, doors = {}, {}
    b = cut('buildings', 3, 3, glows=False)
    a = np.array(b[4]); a[:round(.137 * a.shape[0]), round(.7 * a.shape[1]):] = 0    # the painted smoke: the game puffs its own
    b[4] = Image.fromarray(a, 'RGBA').crop(Image.fromarray(a, 'RGBA').getbbox())
    for k, (cx, cy, w, flip, door) in BUILD.items():
        frames['b_' + k] = frame(b[cy * 3 + cx], w, flip)
        doors[k] = door
    for sheet, names in (('props', PROPS), ('objects', OBJECTS), ('crops', CROPS)):
        for (k, w), im in zip(names, cut(sheet, 4, 4)):
            frames[k] = frame(im, w)
    frames['thorn'] = frame(cut('crops', 4, 4)[15], 13)
    atlas, rects = pack(frames)
    atlas.save(os.path.join(OUT, 'field.webp'), quality=90, alpha_quality=100, method=6)
    prev = Image.new('RGB', atlas.size, (90, 110, 90)); prev.paste(atlas, (0, 0), atlas); prev.thumbnail((1024, 1024))
    prev.save(os.path.join(HERE, 'field-preview.png'))
    with open(os.path.join(GAME, 'js', 'view', 'field-atlas.js'), 'w') as f:
        f.write('// Written by dev/art/field.py. FIELD: [x, y, w, h, gameW, gameH] in art/field.webp. DOOR_AT: where a building\'s door is, 0..1 across.\n')
        f.write('export const FIELD = ' + json.dumps(rects, separators=(',', ':')) + ';\nexport const DOOR_AT = ' + json.dumps(doors) + ';\n')
    hearth()
    dungeons()
    for n in sorted(os.listdir(OUT)):
        if n.startswith(('field', 'hearth', 'dun-')):
            print(n, os.path.getsize(os.path.join(OUT, n)) // 1024, 'KiB', Image.open(os.path.join(OUT, n)).size)


if __name__ == '__main__':
    main()
