# SAGEBOUND art

The painted art was generated with ElevenLabs (MCP `creative_*` tools, an `image-generation` node with
`gemini-nano-banana-2.1`), 21 images in all, then turned into crisp pixel art by the scripts here. The town, world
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
| `portraits` | 16:9, 2K, 3×3 | the six sages, Vesper, Maribel and Jory |
| `icons-a`, `icons-b` | 1:1, 1K, 4×4 on magenta | 32 item, gear and menu icons |
| `backgrounds` | 16:9, 2K, 3×3 | nine battle backgrounds (`art/bg-*.webp`, 384×216) |
| `shops-a`, `shops-b` | 16:9, 2K, 3×2 | twelve counters with their keepers (`art/shop-*.webp`, 240×201) |
| `outposts` | 16:9, 2K, 3×2 | the six towns' street views (`art/town-*.webp`) |
| `worldmap` | 16:9, 2K | the world map (`art/worldmap.webp`, 768×429) |
| `title`, `ending` | 16:9, 2K | the title screen and the ending (640×357) |

Sprites and icons are packed into `art/sprites.webp` (1024×367) and `art/icons.webp` (512×172); their rectangles are
in `js/view/atlas.js`, and [sprites-preview.png](sprites-preview.png) and [icons-preview.png](icons-preview.png) show
the packed sheets.

## What the pipeline does, and why

- **Pixel art from a painting**: each image is shrunk with an area filter to its game size (a sprite's longer side
  is 40 px for a hero, 52–124 px for a monster by rank, 72 px for a portrait), its colours cut to a small palette without dithering, and its alpha hardened to on or off. The game
  draws them with nearest-neighbour scaling, so they stay crisp at any zoom.
- **Magenta keys**: the model's "magenta" drifts, so the background is any pixel with red and blue high and green
  low that touches the border. A lavender rim on glowing creatures is dropped near the edge.
- **Facing**: the model ignores "facing right/left" about a third of the time. `export.py` lists the sprites it
  mirrors (`FLIP`), checked by eye on a labelled contact sheet.
- **Order**: a sheet's blobs come back in reading order, but a sheet can hold an extra figure or skip one; the
  sheet → id table in `export.py` names each blob, again checked by eye.
