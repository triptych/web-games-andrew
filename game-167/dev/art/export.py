#!/usr/bin/env python3
"""Cut the fighters out of the ElevenLabs line-up sheets.

usage: python3 dev/art/export.py RAW_DIR [PREVIEW.jpg]

RAW_DIR holds pilot01.png (sheet 0) and sheet-01.png ... sheet-21.png as they came
from ElevenLabs: 2752x1536, fighters in a 4x2 (or 4x1) grid on flat magenta.

For each sheet it keys out the magenta, finds the connected shapes, gives each shape
to the grid cell its centre is in, crops each cell's shapes, mirrors the fighters in
FLIP so every sprite faces right, and writes
  art/fighters/<id>.webp   one sprite per fighter, SPRITE_H px tall body
  art/heads.webp           a HEAD px square head crop per fighter, 16 per row
  js/view/spritemeta.js    sizes, foot anchors and atlas slots for the renderer
"""
import json, sys, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '..', '..'))
SPRITE_H = 440          # body height in the exported sprite, px
HEAD = 96               # head atlas cell, px
ATLAS_COLS = 16
MIN_AREA = 180          # shapes smaller than this (at sheet scale) are specks

# Fighters the model drew facing left; mirrored so every sprite faces right.
FLIP = set(json.load(open(os.path.join(HERE, 'flip.json')))) if os.path.exists(os.path.join(HERE, 'flip.json')) else set()


# Hand fixes for cells where a neighbour overlapped: clear slime-green pixels in an x range
# (fractions of the crop width), or keep only an x range of the crop.
FIX = {
    'c001': {'drop_green': (0.0, 1.0)},
    'c089': {'drop_green': (0.0, 0.45)},
    'untitled': {'keep_x': (0.0, 0.64)},
}


def apply_fix(k, crop):
    f = FIX.get(k)
    if not f:
        return crop
    w = crop.shape[1]
    if 'drop_green' in f:
        a, b = (int(v * w) for v in f['drop_green'])
        r, g, bl = (crop[..., i].astype(int) for i in range(3))
        green = (g > r + 30) & (g > bl + 30)
        green[:, :a] = False
        green[:, b:] = False
        crop[..., 3][green] = 0
    if 'keep_x' in f:
        a, b = (int(v * w) for v in f['keep_x'])
        crop[:, :a, 3] = 0
        crop[:, b:, 3] = 0
    return crop


def key_of(i):
    return f'c{i:03d}' if isinstance(i, int) else i


def keyout(rgb):
    """RGBA from an RGB sheet on magenta. Background = magenta-ish pixels connected
    to the border, plus strongly magenta pockets anywhere (gaps between arm and body)."""
    a = rgb.astype(np.float32)
    h, w, _ = a.shape
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(border, axis=0)
    dist = np.sqrt(((a - bg) ** 2).sum(-1))
    loose = dist < 95
    lab, n = ndi.label(loose)
    edge_labels = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    edge_labels = edge_labels[edge_labels > 0]
    back = np.isin(lab, edge_labels)
    # Enclosed pockets: only near-exact background colour, and big enough not to be a detail.
    tight = (dist < 50) & ~back
    plab, pn = ndi.label(tight)
    if pn:
        sizes = ndi.sum(tight, plab, range(1, pn + 1))
        keep = np.zeros(pn + 1, bool)
        keep[1:] = sizes > 120
        back |= keep[plab]
    fg = ~back
    fg = ndi.binary_opening(fg, iterations=1)
    # Soft edge: a 2px band inside the shape gets alpha from its distance to the bg colour.
    inner = ndi.binary_erosion(fg, iterations=2)
    band = fg & ~inner
    alpha = np.where(fg, 255.0, 0.0)
    alpha[band] = np.clip((dist[band] - 40) / 90, 0, 1) * 255
    # Despill: pull the magenta cast out of edge pixels (r and b both above g).
    out = a.copy()
    spill = np.clip(np.minimum(a[..., 0], a[..., 2]) - a[..., 1], 0, None)
    near = ndi.binary_dilation(~fg, iterations=4) & fg
    k = np.where(near, 0.85, 0.0)
    out[..., 0] -= spill * k
    out[..., 2] -= spill * k
    rgba = np.dstack([np.clip(out, 0, 255), alpha]).astype(np.uint8)
    return rgba, fg


def cut_sheet(path, ids, cols, rows):
    rgb = np.array(Image.open(path).convert('RGB'))
    rgba, fg = keyout(rgb)
    h, w = fg.shape
    # Fighters that touch a neighbour would come out as one shape: cut each row of cells at the
    # emptiest column near every cell boundary (a no-op where a clear gap already exists).
    cw, rh = w / cols, h / rows
    for r in range(rows):
        band = fg[int(r * rh):int((r + 1) * rh)]
        prof = band.sum(0)
        for c in range(1, cols):
            x0, x1 = int(c * cw - cw * 0.16), int(c * cw + cw * 0.16)
            x = x0 + int(np.argmin(prof[x0:x1]))
            if prof[x] > 0:
                band[:, max(0, x - 1):x + 2] = False
    lab, n = ndi.label(fg, structure=np.ones((3, 3)))
    objs = ndi.find_objects(lab)
    areas = ndi.sum(fg, lab, range(1, n + 1))
    coms = ndi.center_of_mass(fg, lab, range(1, n + 1))
    cells = {}
    for li in range(n):
        if areas[li] < MIN_AREA:
            continue
        cy, cx = coms[li]
        c = min(cols - 1, int(cx / (w / cols)))
        r = min(rows - 1, int(cy / (h / rows)))
        cells.setdefault(r * cols + c, []).append(li)
    out = {}
    for slot, fid in enumerate(ids):
        parts = cells.get(slot, [])
        if not parts:
            print(f'  !! {path}: no fighter in cell {slot} ({fid})')
            continue
        main = max(parts, key=lambda li: areas[li])
        ms = objs[main]
        y0, y1 = ms[0].start, ms[0].stop
        x0, x1 = ms[1].start, ms[1].stop
        bx0, by0, bx1, by1 = x0, y0, x1, y1
        for li in parts:
            s = objs[li]
            bx0, by0 = min(bx0, s[1].start), min(by0, s[0].start)
            bx1, by1 = max(bx1, s[1].stop), max(by1, s[0].stop)
        mask = np.isin(lab[by0:by1, bx0:bx1], [p + 1 for p in parts])
        crop = rgba[by0:by1, bx0:bx1].copy()
        crop[..., 3] = np.where(mask, crop[..., 3], 0)
        mainmask = lab[by0:by1, bx0:bx1] == main + 1
        bodyH = y1 - y0
        # Foot anchor: centre of the main shape's lowest 8% of rows.
        fy0 = int(y1 - by0 - bodyH * 0.08)
        cols_on = np.nonzero(mainmask[fy0:].any(0))[0]
        footx = (cols_on.min() + cols_on.max()) / 2 if len(cols_on) else (x0 + x1) / 2 - bx0
        # Body centre: mass centre of the main shape.
        mcy, mcx = ndi.center_of_mass(mainmask)
        # Head: mass centre of the top 16% of the main shape.
        hy1 = int(y0 - by0 + bodyH * 0.16)
        top = mainmask[y0 - by0:hy1]
        hx = np.nonzero(top.any(0))[0]
        headx = (hx.min() + hx.max()) / 2 if len(hx) else mcx
        out[fid] = dict(img=crop, bodyH=bodyH, bodyTop=y0 - by0, bodyBot=y1 - by0,
                        footx=footx, cx=mcx, headx=headx, bodyW=x1 - x0)
    return out


def main():
    raw = sys.argv[1]
    preview = sys.argv[2] if len(sys.argv) > 2 else None
    sheets = json.load(open(os.path.join(HERE, 'sheets.json')))
    fdir = os.path.join(GAME, 'art', 'fighters')
    os.makedirs(fdir, exist_ok=True)
    meta = {}
    heads = []
    for s in sheets:
        name = 'pilot01.png' if s['sheet'] == 0 else f"sheet-{s['sheet']:02d}.png"
        path = os.path.join(raw, name)
        if not os.path.exists(path):
            print('missing', path)
            continue
        cols, rows = map(int, s['layout'].split('x'))
        print(name)
        for fid, f in cut_sheet(path, s['ids'], cols, rows).items():
            k = key_of(fid)
            img = Image.fromarray(apply_fix(k, f['img']), 'RGBA')
            sc = SPRITE_H / f['bodyH']
            W, H = max(1, round(img.width * sc)), max(1, round(img.height * sc))
            img = img.resize((W, H), Image.LANCZOS)
            footx, cx, headx = f['footx'] * sc, f['cx'] * sc, f['headx'] * sc
            flip = k in FLIP
            if flip:
                img = img.transpose(Image.FLIP_LEFT_RIGHT)
                footx, cx, headx = W - footx, W - cx, W - headx
            img.save(os.path.join(fdir, k + '.webp'), 'WEBP', quality=80, method=4)
            top, bot = f['bodyTop'] * sc, f['bodyBot'] * sc
            # Head crop: a square the size of 30% of the body, from just above the body top.
            hs = SPRITE_H * 0.30
            hx0, hy0 = headx - hs / 2, top - hs * 0.08
            head = img.crop((round(hx0), round(hy0), round(hx0 + hs), round(hy0 + hs))).resize((HEAD, HEAD), Image.LANCZOS)
            meta[k] = dict(w=W, h=H, fx=round(footx), fy=round(bot), cx=round(cx), top=round(top),
                           bw=round(f['bodyW'] * sc), slot=len(heads))
            heads.append((k, head, img))
    # Head atlas
    rows = (len(heads) + ATLAS_COLS - 1) // ATLAS_COLS
    atlas = Image.new('RGBA', (ATLAS_COLS * HEAD, rows * HEAD), (0, 0, 0, 0))
    for i, (k, head, _) in enumerate(heads):
        atlas.paste(head, ((i % ATLAS_COLS) * HEAD, (i // ATLAS_COLS) * HEAD))
    atlas.save(os.path.join(GAME, 'art', 'heads.webp'), 'WEBP', quality=82, method=4)
    js = ('// Generated by dev/art/export.py: sprite sizes and anchors, in sprite px.\n'
          '// w,h: file size. fx,fy: foot point. cx: body centre x. top: top of the body.\n'
          '// bw: body width. slot: cell in art/heads.webp (' + str(ATLAS_COLS) + ' per row, ' + str(HEAD) + ' px).\n'
          f'export const SPRITE_H = {SPRITE_H};\nexport const HEAD = {HEAD};\nexport const ATLAS_COLS = {ATLAS_COLS};\n'
          'export const SPRITES = ' + json.dumps(meta, separators=(',', ':')) + ';\n')
    os.makedirs(os.path.join(GAME, 'js', 'view'), exist_ok=True)
    open(os.path.join(GAME, 'js', 'view', 'spritemeta.js'), 'w').write(js)
    print(len(meta), 'sprites')
    if preview:
        th = 150
        per = 14
        cw = 120
        rows = (len(heads) + per - 1) // per
        P = Image.new('RGB', (per * cw, rows * (th + 16)), (70, 70, 80))
        d = ImageDraw.Draw(P)
        for i, (k, _, img) in enumerate(heads):
            t = img.copy()
            t.thumbnail((cw - 4, th))
            x, y = (i % per) * cw, (i // per) * (th + 16)
            P.paste(t, (x + 2, y + th - t.height), t)
            d.text((x + 4, y + th + 2), k, fill=(255, 255, 0))
        P.save(preview, quality=85)


if __name__ == '__main__':
    main()
