# SAGEBOUND art

The painted art was generated with ElevenLabs (MCP `creative_*` tools, an `image-generation` node with
`gemini-nano-banana-2.1`), 22 images in all, then turned into crisp pixel art by the scripts here. The town, world
and dungeon tiles, the map and the battle effects are drawn in code ([js/view/](../../js/view/)).

| Files | What | Images |
|---|---|---|
| [prompts.mjs](prompts.mjs) | every prompt, written from the game's data tables (monster `art` lines in [monsters.js](../../js/sim/data/monsters.js), the class looks, the sages, shops and towns) | |
| [blobs.py](blobs.py) | cuts the figures out of a sheet drawn on flat magenta as connected shapes (the model doesn't keep to an exact grid), with an index picture to check them by eye | |
| [export.py](export.py) | shrinks, palette-cuts and packs everything into `art/` and writes [js/view/atlas.js](../../js/view/atlas.js) | |

```bash
node game-162/dev/art/prompts.mjs                     # the monster sheet prompts as JSON
python3 -I game-162/dev/art/blobs.py RAW/mon-tide.png OUT/mon-tide
python3 -I game-162/dev/art/export.py RAW_DIR         # RAW_DIR holds the downloaded PNGs below
```

## The shared style

Every prompt starts with the same line, and every sheet ends with the same "clean" line:

> 16-bit SNES-era fantasy JRPG pixel art, crisp hard-edged pixels, a limited vibrant palette, clean dark outlines and
> dithered shading, in the style of a classic Super Nintendo role-playing game.

> No text, letters, numbers, logos, watermarks, borders, frames, grid lines or user-interface elements anywhere.

## The images

| Raw file | Aspect, size | Becomes |
|---|---|---|
| `mon-forest`, `mon-tide`, `mon-ember`, `mon-sky`, `mon-academy`, `mon-desert`, `mon-hush`, `mon-misc` | 1:1, 2K, 3×3 on magenta | the 72 monsters, facing right (bosses fill their cell) |
| `heroes-a`, `heroes-b`, `heroes-c` | 1:1, 2K, 3×3 on magenta | 13 classes × two looks, facing left, and the merchant |
| `villagers` (1.0.2) | 16:9, 1K, 3×3 on magenta | Hearthmere's eight villagers (`v_maribel` … `v_hilde`), facing left, at the heroes' scale (children shorter); the model drew a spare Hilde in the ninth cell, which is skipped |
| `portraits` | 16:9, 2K, 3×3 | the six sages, Vesper, Maribel and Jory |
| `icons-a`, `icons-b` | 1:1, 1K, 4×4 on magenta | 32 item, gear and menu icons |
| `backgrounds` | 16:9, 2K, 3×3 | nine battle backgrounds (`art/bg-*.webp`, 896×504) |
| `shops-a`, `shops-b` | 16:9, 2K, 3×2 | twelve counters with their keepers (`art/shop-*.webp`, 720×603) |
| `outposts` | 16:9, 2K, 3×2 | the six towns' street views (`art/town-*.webp`, 720×603) |
| `worldmap` | 16:9, 2K | the world map (`art/worldmap.webp`, 2304×1287; the game's map coordinates stay 768×429) |
| `title`, `ending` | 16:9, 2K | the title screen and the ending (1536×857) |

Sprites and icons are packed into `art/sprites.webp` (2048×2324) and `art/icons.webp` (1024×797). `js/view/atlas.js`
gives each frame as `[x, y, w, h, gameW, gameH]`: its rectangle in the sheet, and the size it is drawn at on the
384×216 field. A frame holds up to 4× its game size (icons and portraits 3×), never more than its painting has, and
`size` gives the sheets' own sizes for the DOM's `background-size`, and [sprites-preview.png](sprites-preview.png) and [icons-preview.png](icons-preview.png) show
the packed sheets.

## What the pipeline does, and why

- **Sharp at any screen size** (1.0.2): the canvas holds as many pixels as the screen shows it at (`View.resize`,
  device pixels, up to 2560 wide) and draws the 384×216 field through a scale. Each sprite is shrunk with an area
  filter to up to 4× its game size (a hero is 40 game px tall, a villager 33–44, a monster 52–124 by rank, a
  portrait 72), its colours cut to 64 without dithering and its alpha hardened to on or off, and drawn with smooth
  scaling, so it meets about as many screen pixels as it has. Backgrounds, scenes, the map, the title and the ending
  are kept at their painted size (Lanczos, lossy WebP). Only the code-drawn tiles are drawn nearest-neighbour.
  Before 1.0.2 everything was stored at game size and the 384×216 canvas was stretched by CSS, which on a large
  screen looked blocky and soft.
- **Magenta keys**: the model's "magenta" drifts, so the background is any pixel with red and blue high and green
  low that touches the border. A lavender rim on glowing creatures is dropped near the edge.
- **Facing**: the model ignores "facing right/left" about a third of the time. `export.py` lists the sprites it
  mirrors (`FLIP`), checked by eye on a labelled contact sheet. Judge by the face and the body, not the weapon: 1.0.0
  shipped four heroes facing the wrong way (the Knight and Thief, female; the Shadow and Cleric, male), fixed in 1.0.2.
- **Strays**: a cell can hold an extra prop (the female Warden came with a spare bow beside her). Small pieces join the
  nearest figure, so `MAIN_ONLY` keeps only the biggest piece of those sprites.
- **Order**: a sheet's blobs come back in reading order, but a sheet can hold an extra figure or skip one; the
  sheet → id table in `export.py` names each blob, again checked by eye.
