# Hazelmoor art (fal)

Every picture in `assets/art/` and `assets/icons/` was painted with fal (`fal-ai/nano-banana-2`) and then cut up here.
The raw 2K sheets live in `raw/` and stay out of git (see the repo `.gitignore`); `urls.txt` lists where each came from.

| File | What | Made from |
|---|---|---|
| `assets/art/<id>.webp` | talk portraits, 384 px | `raw/portrait-<id>.png` (1K, one per character) |
| `assets/art/title.webp` | the painting the title screen dissolves from | `raw/title.png` (16:9, 2K) |
| `assets/icons/<id>.webp` | 83 item icons + the satchel, 128 px with alpha | `raw/icons-1..6.png` (4×4 grids on flat magenta) |

Re-making them:

```bash
dev/art/fetch.sh                 # download anything in urls.txt that isn't in raw/ yet
python3 dev/art/slice-icons.py   # sheets → assets/icons/*.webp (flood-fills the magenta from each cell's border)
```

The icon sheet order is in `slice-icons.py` (`SHEETS`); it must match the prompt order, row by row.
Portraits: resized to 384 px, Orrin's painted border cropped first (see the session notes in `game-plan.md`).

The style prompt for everything: *cozy storybook watercolour and gouache, soft ink linework, warm dappled light*.
The UI falls back to a lettered disc when an icon or portrait fails to load, so a missing file never breaks a screen.
