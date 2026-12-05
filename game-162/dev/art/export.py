"""Turn the raw ElevenLabs images into the game's pixel-art files.

    python3 dev/art/export.py RAW_DIR          # RAW_DIR holds the downloaded PNGs (see README.md)

Writes into game-162/art/ and writes js/view/atlas.js (frame rectangles for every sprite).

Every image is shrunk with an area filter to a small pixel size, its colours cut to a
small palette without dithering, and its alpha hardened to on/off, so the AI painting
becomes crisp 16-bit pixel art drawn with nearest-neighbour scaling in the game.
"""
import sys, os, json
import numpy as np
from scipy import ndimage as nd
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from blobs import blobs  # noqa: E402

RAW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'raw')
OUT = os.path.join(GAME, 'art')
os.makedirs(OUT, exist_ok=True)

# sheet -> list of (id, blob index); blob indices from `blobs.py` reading order (checked by eye)
SPRITES = {
    'mon-forest': ['mosslet', 'thornback', 'bramble_sprite', 'shambler', 'hollow_wolf', 'rootweaver', 'gnarlhorn', 'matriarch', 'sylvan_echo'],
    'mon-tide': ['bubblefin', 'crab_knight', 'chorister', 'lantern_eel', 'coral_golem', 'siren_jelly', 'angler', 'leviathan', 'tide_echo'],
    'mon-ember': {'cinder_imp': 0, 'magma_slug': 1, 'obsidian_golem': 2, 'salamander': 4, 'forge_wraith': 5, 'ember_bats': 6,
                  'molten_drake': 9, 'anvilheart': 11, 'ember_echo': 12},
    'mon-sky': {'zephyr_wisp': 0, 'thunder_hawk': 1, 'cloud_ram': 2, 'sky_pirate': 4, 'harpy': 5, 'storm_kite': 6,
                'roc': 8, 'tempest_seraph': 9, 'sky_echo': 10},
    'mon-academy': ['inkling', 'paper_golem', 'biting_grimoire', 'clock_owl', 'quill_specter', 'runeguard', 'arch_lexicon', 'archivist', 'lore_echo'],
    'mon-desert': ['scarab', 'dune_serpent', 'glass_mummy', 'djinn', 'scorpion', 'sundial', 'sphinx', 'sesh_ankh', 'sand_echo'],
    'mon-hush': {'hushling': 0, 'faceless_knight': 1, 'void_moth': 2, 'silent_choir': 3, 'unmade_beast': 5, 'hero_echo': 6,
                 'hush_warden': 8, 'vesper': 9, 'vesper_unsung': 7},
    'mon-misc': {'mimic': 0, 'goldling': 1, 'bandit': 2, 'goblin': 3, 'dire_rat': 5, 'gargoyle': 6, 'star_wraith': 8,
                 'comet_drake': 9, 'starwell_wyrm': 7},
    'heroes-a': ['fighter_m', 'fighter_f', 'knight_m', 'knight_f', 'thief_m', 'thief_f', 'ranger_m', 'ranger_f', 'monk_m'],
    'heroes-b': ['monk_f', 'mage_m', 'mage_f', 'cleric_m', 'cleric_f', 'druid_m', 'druid_f', 'spellblade_m', 'spellblade_f'],
    'heroes-c': {'paladin_m': 0, 'paladin_f': 1, 'shadow_m': 3, 'shadow_f': 4, 'warden_m': 6, 'warden_f': 7,
                 'sagecaller_m': 8, 'sagecaller_f': 9, 'merchant': 10},
    # Hearthmere's villagers (1.0.2); blob 8 is a second Hilde the model drew in the spare cell
    'villagers': ['v_maribel', 'v_jory', 'v_pell', 'v_odo', 'v_tamsin', 'v_garrick', 'v_wren', 'v_hilde'],
}
# Sprites the model drew facing the wrong way. Monsters must face right, heroes left.
# 1.0.2: knight_f, thief_f and shadow_m joined the list and cleric_m left it; all four had faced the enemies' side.
FLIP = {'fighter_m', 'fighter_f', 'knight_f', 'thief_m', 'thief_f', 'ranger_m', 'ranger_f', 'monk_m', 'monk_f',
        'mage_m', 'mage_f', 'cleric_f', 'druid_m', 'druid_f', 'spellblade_m', 'spellblade_f', 'paladin_m', 'paladin_f',
        'shadow_m', 'warden_f', 'sagecaller_m', 'sagecaller_f', 'merchant', 'bandit', 'gnarlhorn', 'harpy',
        'v_odo', 'v_hilde'}
# Sprites whose cell holds a stray extra (warden_f: the model painted a spare bow beside her): keep the figure only.
MAIN_ONLY = {'warden_f'}
# target size: the longer side in game pixels
SIZE_HERO = 40
# Frames are stored at up to HI times their size in game pixels (never larger than the painting they come from);
# the canvas draws at the screen's own resolution, so a frame meets about as many screen pixels as it has.
HI = 4
VILLAGER_ADULT = 225  # a villager's painted height that maps to a hero's 40 game pixels (children come out shorter)
SIZE = {'normal': 52, 'elite': 70, 'boss': 108, 'final': 124}
BOSSES = {'matriarch', 'leviathan', 'anvilheart', 'tempest_seraph', 'archivist', 'sesh_ankh', 'starwell_wyrm'}
FINALS = {'vesper', 'vesper_unsung'}
ELITES = {'gnarlhorn', 'angler', 'molten_drake', 'roc', 'arch_lexicon', 'sphinx', 'hush_warden', 'comet_drake', 'unmade_beast'}


def pixelize(img, w, h, colors=40, alpha=True):
    """Area-downscale to w x h, harden alpha, quantize without dithering."""
    small = img.resize((w, h), Image.BOX)
    a = np.array(small)
    if alpha:
        on = a[..., 3] >= 128
        a[..., 3] = on * 255
        # un-premultiply the dark halo the box filter makes at the alpha edge
        rgb = a[..., :3].astype(np.float32)
        frac = np.array(img.split()[3].resize((w, h), Image.BOX), np.float32) / 255.0
        frac = np.maximum(frac, 0.5)[..., None]
        a[..., :3] = np.clip(rgb / frac, 0, 255).astype(np.uint8) * on[..., None]
        small = Image.fromarray(a, 'RGBA')
    rgb = small.convert('RGB').quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    if alpha:
        out = Image.new('RGBA', (w, h))
        out.paste(rgb, (0, 0))
        out.putalpha(small.split()[3])
        return out
    return rgb


def fit(w, h, long):
    s = long / max(w, h)
    return max(1, round(w * s)), max(1, round(h * s))


def pack(frames, width=1024, pad=2):
    """Shelf-pack a dict id -> RGBA image. Returns (atlas image, id -> [x,y,w,h])."""
    items = sorted(frames.items(), key=lambda kv: -kv[1].height)
    x = y = shelf = 0
    rects = {}
    for k, im in items:
        if x + im.width > width:
            x, y, shelf = 0, y + shelf + pad, 0
        gw, gh = getattr(im, 'size_game', im.size)
        rects[k] = [x, y, im.width, im.height, gw, gh]
        x += im.width + pad
        shelf = max(shelf, im.height)
    atlas = Image.new('RGBA', (width, y + shelf))
    for k, im in frames.items():
        atlas.paste(im, tuple(rects[k][:2]))
    return atlas, rects


def sprites():
    frames = {}
    for sheet, mapping in SPRITES.items():
        _, bl = blobs(os.path.join(RAW, sheet + '.png'))
        if isinstance(mapping, list):
            mapping = {k: i for i, k in enumerate(mapping)}
        for sid, i in mapping.items():
            im = Image.fromarray(bl[i]['img'], 'RGBA')
            if sid in MAIN_ONLY:
                im = main_only(im)
            if sid in FLIP:
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            if sheet.startswith('heroes'):
                s = SIZE_HERO / im.height  # heroes all the same height
                w, h = max(1, round(im.width * s)), SIZE_HERO
            elif sheet == 'villagers':
                h = min(44, round(SIZE_HERO * im.height / VILLAGER_ADULT))
                w = max(1, round(im.width * h / im.height))
            else:
                kind = 'final' if sid in FINALS else 'boss' if sid in BOSSES else 'elite' if sid in ELITES else 'normal'
                w, h = fit(im.width, im.height, SIZE[kind])
            frames[sid] = hires(im, w, h, colors=64)
    return frames


def main_only(im, gap=6):
    """Keep the biggest piece of a cut-out (pieces closer than `gap` px count as one), cropped to it."""
    a = np.array(im)
    on = a[..., 3] > 0
    lab, n = nd.label(nd.binary_dilation(on, iterations=gap))
    if n < 2:
        return im
    sizes = nd.sum(on, lab, range(1, n + 1))
    keep = (lab == 1 + int(np.argmax(sizes))) & on
    a[..., 3] *= keep
    ys, xs = np.nonzero(keep)
    return Image.fromarray(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 'RGBA')


def hires(im, w, h, colors=64, alpha=True, cap=HI):
    """The frame at up to `cap` times its game size, no larger than its source; .size_game holds (w, h) in game px."""
    k = max(1.0, min(cap, im.width / w, im.height / h))
    out = pixelize(im, max(1, round(w * k)), max(1, round(h * k)), colors=colors, alpha=alpha)
    out.size_game = (w, h)
    return out


def grid(path, cols, rows, inset=0.0):
    im = Image.open(path).convert('RGB')
    W, H = im.size
    cw, ch = W / cols, H / rows
    out = []
    for r in range(rows):
        for c in range(cols):
            ix, iy = cw * inset, ch * inset
            out.append(im.crop((round(c * cw + ix), round(r * ch + iy), round((c + 1) * cw - ix), round((r + 1) * ch - iy))))
    return out


def icons():
    frames = {}
    names = {
        'icons-a': ['sword', 'axe', 'spear', 'dagger', 'bow', 'staff', 'wand', 'mace', 'fist', 'heavy', 'light', 'robe',
                    'ring', 'potion', 'ether', 'elixir'],
        'icons-b': ['phoenix', 'bomb', 'tent', 'wing', 'torch', 'key', 'gem', 'rune', 'seed', 'crop', 'fish', 'meat',
                    'meal', 'mat', 'trade', 'gold'],
    }
    for sheet, ns in names.items():
        src, bl = blobs(os.path.join(RAW, sheet + '.png'))
        cell = src.width / 4
        merged = {}
        for o in bl:  # a pair of gauntlets is two shapes: merge shapes by grid cell
            c = int((o['y'] + o['h'] / 2) // cell) * 4 + int((o['x'] + o['w'] / 2) // cell)
            merged.setdefault(c, []).append(o)
        assert sorted(merged) == list(range(16)), (sheet, sorted(merged))
        for c, n in enumerate(ns):
            os_ = merged[c]
            x0 = min(o['x'] for o in os_); y0 = min(o['y'] for o in os_)
            x1 = max(o['x'] + o['w'] for o in os_); y1 = max(o['y'] + o['h'] for o in os_)
            im = Image.new('RGBA', (x1 - x0, y1 - y0))
            for o in os_:
                part = Image.fromarray(o['img'], 'RGBA')
                im.paste(part, (o['x'] - x0, o['y'] - y0), part)
            w, h = fit(im.width, im.height, 24)
            frames[n] = hires(im, w, h, colors=48, cap=3)
    return frames


def portraits():
    ids = ['sylvara', 'maelis', 'ignar', 'aeris', 'quillon', 'sahra', 'vesper', 'maribel', 'jory']
    frames = {}
    for k, im in zip(ids, grid(os.path.join(RAW, 'portraits.png'), 3, 3, inset=0.01)):
        side = min(im.size)
        im = im.crop(((im.width - side) // 2, 0, (im.width + side) // 2, side))
        f = hires(im.convert('RGBA'), 72, 72, colors=96, alpha=False, cap=3).convert('RGBA')
        f.size_game = (72, 72)
        frames['p_' + k] = f
    return frames


def scenes():
    """Backgrounds, shop interiors, outposts, world map, title, ending: separate lossy webps."""
    out = {}
    bgs = ['meadow', 'forest', 'tide', 'ember', 'sky', 'academy', 'desert', 'hush', 'starwell']
    for k, im in zip(bgs, grid(os.path.join(RAW, 'backgrounds.png'), 3, 3, inset=0.004)):
        out['bg-' + k] = im.resize((896, 504), Image.LANCZOS)   # the whole painted cell (about 2.3x the screen)
    shops = ['inn', 'guild', 'smithy', 'arcanum', 'apothecary', 'trading', 'kitchen', 'workshop', 'docks', 'farm', 'harbor', 'bazaar']
    cells = grid(os.path.join(RAW, 'shops-a.png'), 3, 2, inset=0.03) + grid(os.path.join(RAW, 'shops-b.png'), 3, 2, inset=0.004)
    for k, im in zip(shops, cells):
        w, h = fit(im.width, im.height, 720)
        out['shop-' + k] = im.resize((w, h), Image.LANCZOS)
    towns = ['saltreach', 'emberfall', 'skyharbor', 'quillhaven', 'sunscar', 'hearthmere']
    for k, im in zip(towns, grid(os.path.join(RAW, 'outposts.png'), 3, 2, inset=0.004)):
        w, h = fit(im.width, im.height, 720)
        out['town-' + k] = im.resize((w, h), Image.LANCZOS)
    # the world map keeps its 768x429 game coordinates: the view scales by naturalWidth / 768
    for k, size in (('worldmap', (2304, 1287)), ('title', (1536, 857)), ('ending', (1536, 857))):
        im = Image.open(os.path.join(RAW, k + '.png')).convert('RGB')
        out[k] = im.resize(size, Image.LANCZOS)
    return out


def main():
    atlas_js = {}
    sizes = {}
    for name, frames in (('sprites', sprites()), ('icons', {**icons(), **portraits()})):
        atlas, rects = pack(frames, width=2048 if name == 'sprites' else 1024)
        atlas.save(os.path.join(OUT, name + '.webp'), quality=92, alpha_quality=100, method=6)
        prev = atlas.copy(); prev.thumbnail((1024, 1024)); prev.save(os.path.join(HERE, name + '-preview.png'))
        atlas_js[name] = rects
        sizes[name] = list(atlas.size)
        print(name, atlas.size, len(rects))
    atlas_js['size'] = sizes
    for k, im in scenes().items():
        im.save(os.path.join(OUT, k + '.webp'), quality=86, method=6)
    atlas_js['scenes'] = sorted(k for k in scenes_keys())
    with open(os.path.join(GAME, 'js', 'view', 'atlas.js'), 'w') as f:
        f.write('// Written by dev/art/export.py. Frames [x, y, w, h, gameW, gameH]: a rectangle in art/sprites.webp or\n'
                '// art/icons.webp, and the size it is drawn at in game pixels (the frame holds up to 4x as many). size: atlas sizes.\n')
        f.write('export const ATLAS = ' + json.dumps(atlas_js, separators=(',', ':')) + ';\n')
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print('art/ total', total // 1024, 'KiB')


def scenes_keys():
    return [f[:-5] for f in os.listdir(OUT) if f.endswith('.webp') and f[:-5] not in ('sprites', 'icons')]


if __name__ == '__main__':
    main()
