# Aetherial Genesis: the art pipeline (fal)

Every picture in `../../art/` was generated with [fal](https://fal.ai), then cut, sized and exported by the scripts
here. The scripts need Python 3 with Pillow and numpy; run them with `python3 -I`.

| Script | What it does |
|---|---|
| `prompts.mjs [pilot]` | Prints every request as JSON (`[{ name, input }]`), built from the game's own data in `js/sim/data.js`. The `art` fields of the classes, monsters, creatures and petitioners are the subject of each prompt. `pilot` prints the six-image test set that fixed the style first. |
| `export.py RAW` | Turns the raw renders into `art/`. It cuts sprites out of their key colour and splits the sheets and atlases into cells. It mirrors the sprites that face the wrong way, trims them, and box-filters them down to the game's pixel grid. It writes WebP and `art/sprites.json` (sprite sizes for the view). |

## What was generated

There were 33 requests to `fal-ai/nano-banana-2`, plus the six-image pilot, for about $2.60 in all. The whole `art/`
folder comes to 1.1 MB.

| Raw file | Becomes | Notes |
|---|---|---|
| `god-wisp/winged/deity.png` | `god/<form>.webp`, plus a small `-s` copy for the map and the HUD | The goddess's three forms: a flickering wisp, a winged figure, and a celestial deity with a halo (the view rotates a halo of its own around the deity). |
| `hero-<class>.png` ×4 | `hero/<class>.webp` | Brannoc, Ilsa, Sorel and Vex, facing left. |
| `cre-<id>.png` ×4 | `cre/<id>.webp` | The Forest Stag, Phoenix, Water Dragon and Moon Owl, the quest givers. |
| `sheet-a.png` (3x2), `sheet-b.png` (2x2) | `mon/<id>.webp` ×10 | The common monsters, facing right. |
| `boss-<id>.png` ×7 | `mon/<id>.webp` | The four quest guardians and the Chaos Lord's three phases. |
| `map-objects.png` (4x4) | `map/*.webp` | The shrine, temple, village, town, trees, herb, beasts, party, camp and other overworld objects, in a top-down three-quarter view. |
| `map-fortress.png` | `map/fortress.webp` | The Chaos Lord's obsidian fortress. |
| `terrain.png` (2x2) | `map/terrain.webp` | Seamless plains, forest, mountain and ocean textures. The map cuts them into tiles and blends the seams. |
| `icons.png` (4x4) | `ui/icons.webp` | Herbs, sap, the three artifacts, the Heart of Aether and one icon for each petition. The cell order is `ICON` in `js/assets.js`. |
| `por-heroes.png`, `por-villagers.png` (2x2 each) | `por/<id>.webp` (128 px) | Dialogue portraits. |
| `bg-plains/forest/mountain/ocean/chaos/shrine.png` | `bg/<biome>.webp` (640x360) | Battle backdrops with open ground in the lower third. |
| `bg-title.png` | `bg/title.webp` | The title illustration. |

Every request used one system prompt (`SYSTEM` in `prompts.mjs`):

> You are the art director of AETHERIAL GENESIS, a 16-bit fantasy JRPG in the tradition of the great SNES-era Final
> Fantasy games. Every image is premium 16-bit pixel art: crisp visible square pixels, rich limited palettes with
> hue-shifted shading, clean dark outlines, subtle dithering in shadows, luminous divine golds against deep twilight
> blues. Never include any text, letters, numbers, logos, watermarks, signatures, borders, frames or user-interface
> elements.

Sprites were drawn on a flat key colour that the subject doesn't use:

- magenta by default;
- green for violet subjects (the Chaos Lord, the fortress, the void sheet, the Phoenix);
- blue for the Blighted Elder.

## Things to watch

- **Facing.** Heroes stand on the right and must face left; monsters stand on the left and must face right. The model
  drew the Leviathan, the Hollow King and the Void Hound facing the wrong way, so `export.py` mirrors them (`FLIP`).
  Check any new sprite the same way, at full size.
- **Key colour.** The key colour drifts between cells, so it is measured from each cell's border, not assumed.
  Background connected to the border is removed, and floating fragments far from the figure are dropped.
- **Size.** Sprites are exported at their longest side in game pixels (`SIZE` in `export.py`): monsters 96, guardians
  150, the Lord 196, heroes 74 tall. The battle canvas is 640x360 and the map 512x384, both scaled up with
  nearest-neighbour, so the sprites read as true 16-bit pixels.

## Rebuilding

Keep the raw renders out of the repo. With them in a folder:

```bash
python3 -I game-187/dev/art/export.py RAW
```
