# Lanterns of the Deepwood: art

All of the game's pictures were painted with **ElevenLabs** image generation (model `gemini-nano-banana-2.1`,
one generation each) and turned into crisp 16-bit pixel art by the scripts here. Every prompt is in
[prompts.mjs](prompts.mjs), written from the game's own data so a sheet can be remade to match:

```bash
node game-166/dev/art/prompts.mjs          # prints every prompt (images, music, effects, voices) as JSON
```

| Painting | What it became |
|---|---|
| `walk-<name>` (5×3, 1.4.0) | the walk cycles: one sheet each for Wick, the slime, goblin, slinger, beetle, wisp and hexer, and the three guardians (`WALKS` in prompts.mjs) |
| `hero` (2×2 sheet) | Wick the fox walking down, up and sideways, and swinging (the fallback if `actors.png` fails to load) |
| `foes` (3×2) | slime, goblin, slinger, clockwork beetle, shadow wisp, hexer |
| `bosses` (3 in a row) | Mossback the Bramble Troll, Gearmother the Clockwork Queen, the Hollow Warden |
| `props` (4×4) | chests (plain and relic, shut and open), lantern posts, brazier, pillar, mushrooms, bush, pot, crate, stairs, waystone, stump, crystals |
| `icons` | loot and material icons for the satchel, the HUD and the village purse |
| `portraits` | Fennick, Brun and Pip's bust portraits for the villager sheets |
| `village` | Oakhaven Outpost, the backdrop of the hub (`art/village.webp`) |
| `title` | the title screen (`art/title.webp`) |
| `avatar` | Pip's Pocket Garden portrait (`../../avatar/`) |

Every sheet was painted on flat magenta. `export.py` does the rest:

```bash
python3 -I game-166/dev/art/export.py RAW_DIR   # RAW_DIR holds the PNGs named after the keys above
```

- [blobs.py](blobs.py) cuts each figure out as a connected shape (the model doesn't keep to an exact grid).
- Each figure is shrunk with an area filter to its size in game pixels (a tile is 16 px), its alpha hardened to on
  or off and its colours cut to a small palette without dithering, then given a 1 px dark outline.
- Everything is shelf-packed into `art/sprites.png`, with each frame's rectangle and facing in `js/view/atlas.js`;
  the view mirrors sprites at draw time and tints copies white, red and blue for hits, frost and hexes.
- The portraits go to `art/portraits.png`; the village and title are scaled and saved as WebP.

**The walk cycles and the high-detail sheet (1.4.0).** Each `walk-<name>` sheet is five columns of directions
(down, down-right, right, up-right, up) by three rows of steps (left stride, passing pose, right stride; a slime
squashes, rests and stretches; a wisp and the Warden drift). They were painted with a cel-shaded prompt (bold
outlines, flat two-tone shading, no dithering) instead of the pixel-art one, because a painting of fine pixels
turns to mush when shrunk and big flat shapes stay sharp. `export.py` cuts the 15 figures, scales the whole
sheet by one factor (set by the passing poses) so the frames line up, keeps the soft edges (premultiplied
alpha, so no magenta fringe) and stores them at `DENSITY` = 3 sheet pixels per game pixel in `art/actors.png`
as `<name>_<dir>_<step>`, with an anchor at the feet so a tail or a staff doesn't shift the body between
frames. The model sometimes swaps what is held from one shoulder to the other between steps (Wick's staff in the
back and front views), so in those two near-symmetric columns a frame that looks more like its column when
mirrored is mirrored (`SYMMETRIC_COLS`; the export prints which). The props and loot icons go in at the same density. The view draws the Deepwood at the screen's own
resolution, so on a desktop screen (3 device pixels a game pixel) a sheet pixel is a screen pixel, and on a
2× screen it is 2×2; the left-facing directions are the right-facing ones mirrored.

**The places and the action poses (1.7.0, fal).** Three images made with fal; the prompts are `PLACES` in
[prompts.mjs](prompts.mjs):

| Painting | Model | Cost | What it became |
|---|---|---|---|
| `terrain` (3×3 textures) | `fal-ai/nano-banana-2`, 1:1, 2K | about $0.12 | `art/terrain.webp`: floor, wall face and wall top for the ruins, the caverns and the heart, each made to repeat |
| `tall` | `google/nano-banana-3/edit` from `village.webp`, 9:16, 2K | $0.074 | `art/village-tall.webp`: Oakhaven for a phone held upright |
| `poses` (5×3) | `google/nano-banana-3/edit` from Wick's five directions, 3:2, 2K | $0.076 | `art/hero-act.png` and `js/view/atlas-act.js`: slash, cast and leap in five directions |

```bash
python3 -I game-166/dev/art/places.py RAW_DIR   # RAW_DIR holds terrain.png, tall.png and poses.png; needs scipy
```

`js/view/tiles.js` lays the terrain tile by tile over any generated map (8×8 tiles before it repeats, with patches a
little lighter and darker). If the sheet fails to load it draws the floors in code from the palettes, as before 1.7.

The game icon was painted the same way from the subject in [dev/game-icons.json](../../../dev/game-icons.json), and
Pip's Lounge sprite with `recraft-v4.1-flash` from [dev/sprite-style.json](../../../dev/sprite-style.json); the repo's
`make-icons.py`, `make-avatars.py` and `make-sprites.py` wrote `icons/` and `avatar/` from them.

If the sprite sheet fails to load the game still runs (floors, lighting and effects are drawn in code, and Wick
becomes a plain orange block), but foes and props are invisible: there is no full code fallback for the art.
