#!/usr/bin/env python3
"""Slice the fal icon sheets (raw/icons-N.png, objects on flat magenta) into assets/icons/<id>.webp.
Run from game-160/:  python3 dev/art/slice-icons.py
The magenta is removed by flood-filling from each cell's border, so pink and purple parts inside an
object survive; the edge pixels are then de-spilled so no magenta fringe is left."""
import numpy as np
from PIL import Image, ImageFilter
import os

SHEETS = [
    (4, 'clover lavender dandelion chamomile honeycomb luckyclover fernfrond hazeltwig brambleberry redcap oakmoss owlfeather moonpetal starcap dryadamber willowbark'),
    (4, 'riverreed pebble dewlily kingfisher snailshell silverfin wispmote seasalt kelp seashell driftwood seaglass starfish anemone pearl thyme'),
    (4, 'flint hawkplume glowcap quartz echomoss sulphur amethyst crystaldew ghostcap dragonglass starmetal goldenacorn everbloomseed moonarrow phoenixfeather tideheart'),
    (4, 'lavdust fernpaste berrymash flintspark shellmeal quartzdust dewessence moonwater honeysyrup brine thymeoil amberglow moonsalt charcoal sulphurash clearglass'),
    (4, 'tonic sleepy glowlight featherstep bloomcharm seekerseye tidecall calm greenthumb hearthwarm raincaller starlamp moonmilk courage locket deepbreath'),
    (2, 'dragonfire dreamweave everbloom satchel'),
]
OUT, SIZE = 'assets/icons', 128
os.makedirs(OUT, exist_ok=True)

def key(cell):
    a = np.asarray(cell.convert('RGB')).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lo = np.minimum(r, b)
    magenta = (lo > 140) & (np.abs(r - b) < 70) & (g < lo * 0.72)
    # flood from the cell border through magenta only (repeated dilation inside the mask)
    bg = np.zeros_like(magenta)
    bg[0, :] = magenta[0, :]; bg[-1, :] = magenta[-1, :]; bg[:, 0] = magenta[:, 0]; bg[:, -1] = magenta[:, -1]
    while True:
        grow = bg.copy()
        grow[1:, :] |= bg[:-1, :]; grow[:-1, :] |= bg[1:, :]; grow[:, 1:] |= bg[:, :-1]; grow[:, :-1] |= bg[:, 1:]
        grow &= magenta
        if (grow == bg).all(): break
        bg = grow
    # holes the flood can't reach (a chain loop, a strap) are keyed only where they are unmistakably magenta
    bg |= (lo > 200) & (np.abs(r - b) < 30) & (g < lo * 0.55)
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    # de-spill: pull magenta out of the colour near the edge
    rgb = a.copy()
    spill = np.clip(np.minimum(r, b) - g, 0, None)
    edge = np.asarray(alpha) < 250
    rgb[..., 0] = np.where(edge, r - spill * 0.6, r)
    rgb[..., 2] = np.where(edge, b - spill * 0.6, b)
    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert('RGBA')
    out.putalpha(alpha)
    return out

for n, (grid, ids) in enumerate(SHEETS, 1):
    sheet = Image.open(f'dev/art/raw/icons-{n}.png')
    ids = ids.split(); cw = sheet.width // grid
    for k, id_ in enumerate(ids):
        cx, cy = (k % grid) * cw, (k // grid) * cw
        im = key(sheet.crop((cx, cy, cx + cw, cy + cw)))
        bbox = im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
        if bbox:
            im = im.crop(bbox)
        side = int(max(im.size) * 1.08)
        sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
        sq.resize((SIZE, SIZE), Image.LANCZOS).save(f'{OUT}/{id_}.webp', quality=86, method=6)
print('icons:', len(os.listdir(OUT)))
