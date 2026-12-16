#!/usr/bin/env python3
"""make-gifts.py - the pictures for the gifts characters send in Messages.

Every character in the Pocket Garden's Messages app (console/js/messages.js)
sends the player three gifts, listed in its avatar/avatar.json `gifts`: a
badge when you become friends, a selfie when you're Pals and a postcard from
its game's world when you're Buddies (see docs/generic/avatars.md). Until a
gift is painted the console draws it itself (console/js/gifts.js); once
ElevenLabs has painted it, this script writes the painting beside the avatar:

    avatar/gifts/badge.webp      512 px square, the background cleared to transparent
    avatar/gifts/selfie.webp     a 512 px photo in a white polaroid border
    avatar/gifts/postcard.webp   720x480 with a white card border

and marks the gift "art": "elevenlabs", so the console shows the painting.
The shared prompts are in dev/gift-style.json.

Needs Pillow (with WebP):  pip install pillow
    python3 dev/make-gifts.py --pending                 # every gift still to paint, with its full prompt
    python3 dev/make-gifts.py --jobs gifts-jobs.json    # the same, as JSON: one job per painting
    python3 dev/make-gifts.py --src path/to/paintings   # game-NNN-badge.png ... -> avatar/gifts/, marks "art"
    ONLY=game-001,garden python3 dev/make-gifts.py --pending
"""
import argparse
import json
import os
import sys
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STYLE = json.loads((ROOT / "dev" / "gift-style.json").read_text(encoding="utf-8"))

ap = argparse.ArgumentParser()
ap.add_argument("--src", type=Path, help="folder of paintings named game-NNN-<gift id>.png (or .jpg/.webp; garden-<gift id> for the Garden)")
ap.add_argument("--pending", action="store_true", help="list the gifts still to paint, with their full prompts")
ap.add_argument("--jobs", type=Path, help="write the gifts still to paint as a JSON list of generation jobs")
ap.add_argument("--all", action="store_true", help="with --pending/--jobs: include gifts already painted (to repaint them)")
args = ap.parse_args()
only = set(os.environ["ONLY"].split(",")) if os.environ.get("ONLY") else None


def folders():
    for folder in sorted(ROOT.glob("game-*")):
        if folder.is_dir() and (folder / "avatar" / "avatar.json").exists():
            yield folder.name, folder
    yield "garden", ROOT / "garden"


def read(path):
    text = path.read_text(encoding="utf-8")
    return json.loads(text), text.endswith("\n")


def write(path, meta, newline):
    path.write_text(json.dumps(meta, indent=1, ensure_ascii=False) + ("\n" if newline else ""), encoding="utf-8")


def prompt(meta, gift):
    kind = STYLE["kinds"].get(gift.get("kind"), STYLE["kinds"]["badge"])
    subject = meta.get("portrait", {}).get("subject", meta.get("name", ""))
    return kind["style"].replace("{paint}", gift.get("paint", gift.get("name", ""))).replace("{subject}", subject), kind["aspect_ratio"]


# ---------------------------------------------------------------- listing what to paint

if args.pending or args.jobs:
    jobs = []
    for name, folder in folders():
        if only and name not in only:
            continue
        meta, _ = read(folder / "avatar" / "avatar.json")
        for gift in meta.get("gifts", []):
            if gift.get("art") and not args.all:
                continue
            text, ratio = prompt(meta, gift)
            jobs.append({"id": name, "gift": gift["id"], "kind": gift.get("kind"), "file": f"{name}-{gift['id']}.png", "model": STYLE["model"], "aspect_ratio": ratio, "prompt": text})
    if args.jobs:
        args.jobs.write_text(json.dumps(jobs, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"{len(jobs)} gift paintings to make -> {args.jobs}")
    else:
        for j in jobs:
            print(f"\n{j['file']}  ({j['model']}, {j['aspect_ratio']})\n  {j['prompt']}")
        print(f"\n{len(jobs)} gift paintings still to make.")
    sys.exit(0)

if not args.src:
    ap.error("nothing to do: use --pending, --jobs or --src")

# ---------------------------------------------------------------- writing the paintings

from PIL import Image, ImageDraw, ImageFilter  # noqa: E402


def crop(im, ratio):
    """The biggest centred crop of an image at a width:height ratio."""
    w, h = im.size
    if w / h > ratio:
        nw = round(h * ratio)
        return im.crop(((w - nw) // 2, 0, (w + nw) // 2, h))
    nh = round(w / ratio)
    return im.crop((0, (h - nh) // 2, w, (h + nh) // 2))


def clear_background(im, tol=38):
    """Flood-fill the flat background from the edges to transparent (the badge's gold rim stops it)."""
    im = im.convert("RGBA")
    px = im.load()
    w, h = im.size
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.extend(((x, 0), (x, h - 1)))
    for y in range(h):
        q.extend(((0, y), (w - 1, y)))
    ref = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    near = lambda c: any(abs(c[0] - r[0]) + abs(c[1] - r[1]) + abs(c[2] - r[2]) < tol * 3 for r in ref)
    mask = Image.new("L", (w, h), 255)
    mp = mask.load()
    while q:
        x, y = q.popleft()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        if not near(px[x, y]):
            continue
        mp[x, y] = 0
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                q.append((nx, ny))
    im.putalpha(mask.filter(ImageFilter.GaussianBlur(1.2)))
    return im


def badge(im):
    im = crop(im, 1).resize((512, 512), Image.LANCZOS)
    return clear_background(im)


def selfie(im):
    photo = crop(im, 1).convert("RGB").resize((452, 452), Image.LANCZOS)
    card = Image.new("RGB", (512, 600), (251, 248, 240))
    card.paste(photo, (30, 30))
    return card


def postcard(im):
    view = crop(im, 3 / 2).convert("RGB").resize((688, 448), Image.LANCZOS)
    card = Image.new("RGB", (720, 480), (251, 248, 240))
    card.paste(view, (16, 16))
    ImageDraw.Draw(card).rectangle((16, 16, 703, 463), outline=(225, 218, 200), width=1)
    return card


MAKE = {"badge": badge, "selfie": selfie, "postcard": postcard}
made = 0
for name, folder in folders():
    if only and name not in only:
        continue
    meta_path = folder / "avatar" / "avatar.json"
    meta, newline = read(meta_path)
    touched = False
    for gift in meta.get("gifts", []):
        src = next((p for ext in ("png", "jpg", "jpeg", "webp") if (p := args.src / f"{name}-{gift['id']}.{ext}").exists()), None)
        if not src:
            continue
        out = folder / "avatar" / "gifts"
        out.mkdir(exist_ok=True)
        pic = MAKE.get(gift.get("kind"), badge)(Image.open(src))
        pic.save(out / f"{gift['id']}.webp", "WEBP", quality=84, method=6)
        gift["art"] = "elevenlabs"
        touched = True
        made += 1
        print(f"{name}: {gift['id']} <- {src.name}")
    if touched:
        write(meta_path, meta, newline)

print(f"{made} gift painting{'' if made == 1 else 's'} written.")
