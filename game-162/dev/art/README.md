# SAGEBOUND art

The painted art was generated with ElevenLabs (MCP `creative_*` tools, an `image-generation` node with
`gemini-nano-banana-2.1`), 22 images in all, then turned into crisp pixel art by the scripts here. The
village and the dungeons are painted too since 1.1.0 (below, from fal); the map's markers, the puzzle tiles and the
battle effects are drawn in code ([js/view/](../../js/view/)).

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

## The painted village and dungeons (1.1.0)

Seven images from fal `fal-ai/nano-banana-2` (2K each, about $0.84), cut and baked by [field.py](field.py). It needs
numpy, scipy and Pillow.

```bash
cd game-162
python3 dev/art/field.py RAW_DIR      # RAW_DIR holds the PNGs below; needs node for town-map.mjs
```

It writes `art/field.webp` with [js/view/field-atlas.js](../../js/view/field-atlas.js) (sprites, and where each house's door
is), `art/hearth.webp` (the whole village ground in one picture), `art/dun-*.webp` (8×8 floor tiles, a wall face and a
wall top per dungeon), `art/dun-hazard.webp` (water, lava, sand, shelves) and [field-preview.png](field-preview.png).
[town-map.mjs](town-map.mjs) hands it the village map, so **run it again after changing the map or `DECOR`** in
[regions.js](../../js/sim/data/regions.js): the paths, the pond and the shadows are in the baked ground.

| Raw file | Aspect | Becomes |
|---|---|---|
| `buildings` | 1:1 | the nine houses (`b_I` … `b_B`) |
| `props` | 1:1 | trees, lamps, benches, the stall and the other props |
| `ground` | 3:2 | grass, road, cobbles, pond, soil and forest, baked into `art/hearth.webp` |
| `floors` | 16:9 | the eight dungeons' floors (`art/dun-*.webp`) |
| `walls` | 16:9 | the eight dungeons' walls (same files) |
| `objects` | 1:1 | chests, stairs, doors, crystal, altar and the rest |
| `crops` | 1:1 | crops at each stage, ore, glowcaps, thorns |

The prompts, in full:

- **buildings**: 16-bit SNES-era fantasy JRPG pixel art, crisp hard-edged pixels, a limited vibrant palette, clean dark outlines and dithered shading, in the style of a classic Super Nintendo role-playing game. A sprite sheet of nine DIFFERENT cosy fantasy village buildings in an exact 3x3 grid on a perfectly flat solid magenta #FF00FF background, wide magenta gaps between them. Every building is seen straight from the front from the classic JRPG town-map camera (a high front view: big sloping roof on top, front wall below), perfectly symmetrical stance, never rotated, wider than tall, with ONE wooden front door exactly in the bottom centre, flat bottom edge, no ground, no grass, no shadow. Row 1: (1) a warm timber-framed INN with a red clay tile roof, two chimneys, glowing windows, flower boxes and a hanging kettle sign; (2) an ADVENTURERS' GUILD of stone and timber with a blue slate roof, crossed-swords shield over the door and blue banners; (3) a TAVERN kitchen with an orange thatched roof, a big copper pot sign, a stone chimney and barrels at the wall. Row 2: (4) a tinker's WORKSHOP with a green shingle roof, brass gears on the wall, a little windmill vane and pipes; (5) a dark stone SMITHY with a charcoal slate roof, glowing orange forge window, an anvil sign and a big smoking chimney; (6) a mage's ARCANUM with a purple roof, a round stained glass star window, small turret and glowing crystals. Row 3: (7) an APOTHECARY with a teal roof covered in ivy, hanging herb bundles and a green potion bottle sign; (8) a TRADING POST with a golden yellow roof, a striped awning, crates and sacks and a scales sign; (9) a tall stone BELL TOWER chapel with a brown roof and a large golden bell visible in an open belfry above the door. No text, letters, numbers, logos, watermarks, borders, frames, grid lines or user-interface elements anywhere.
- **props**: 16-bit SNES-era fantasy JRPG pixel art, crisp hard-edged pixels, a limited vibrant palette, clean dark outlines and dithered shading, in the style of a classic Super Nintendo role-playing game. A sprite sheet of sixteen separate village props in an exact 4x4 grid on a perfectly flat solid magenta #FF00FF background, wide magenta gaps between them, each seen from the classic JRPG town-map camera (high front view), no ground, no cast shadow. Row 1: (1) a big round leafy green oak tree with trunk; (2) a tall dark green pine tree; (3) a blossoming pink cherry tree; (4) a round green bush with red berries. Row 2: (5) a round stone village well with a little wooden roof and bucket; (6) an iron street lamp post with a glowing warm lantern; (7) a wooden signpost with a blank board and a carrot painted on it; (8) a short straight section of wooden fence, two posts and two horizontal rails, seen from the front. Row 3: (9) a stack of barrels and wooden crates; (10) a market stall with a red and white striped awning and fruit; (11) a golden hay bale with a pitchfork; (12) a farm scarecrow with a straw hat. Row 4: (13) a round flower bed with colourful flowers; (14) a wooden park bench seen from the front; (15) a small wooden rowing boat seen from above at an angle; (16) a tall stone gateway arch with ivy and two lanterns, seen from the front, open and see-through in the middle showing the magenta. No text, letters, numbers, logos, watermarks, borders, frames, grid lines or user-interface elements anywhere.
- **ground**: 16-bit SNES-era fantasy JRPG pixel art ground textures, crisp hard-edged pixels, limited vibrant palette, dithered shading. A texture sheet: an exact grid of 3 columns by 2 rows of six square flat seamless tileable ground textures, each filling its whole cell edge to edge, touching each other, seen straight from above, evenly lit, uniform and low contrast with no focal object, small fine detail. Row 1: lush short green meadow grass with tiny blade tufts; packed light-brown dirt path with small pebbles; warm grey-beige cobblestone plaza of small rounded stones. Row 2: clear blue pond water with soft lighter ripples; dark brown ploughed farm soil with horizontal furrows; dense dark green forest floor leaves canopy seen from above. No text, letters, numbers, borders, frames, grid lines, gaps, shadows or vignettes.
- **floors**: 16-bit SNES-era fantasy JRPG pixel art dungeon FLOOR textures, crisp hard-edged pixels, limited palette, dithered shading. A texture sheet: an exact grid of 4 columns by 2 rows of eight flat seamless tileable floor textures, each filling its whole cell edge to edge, seen straight from above, evenly lit, uniform and low contrast, medium brightness, with no focal object, small fine detail. Row 1: (1) mossy green forest floor with roots, leaves and small clover; (2) drowned teal-blue temple flagstones with coral stains; (3) reddish-brown volcanic basalt slabs with thin faint ember cracks; (4) pale blue-grey sky-temple marble paving with worn silver lines. Row 2: (5) warm brown wooden library parquet; (6) golden sandstone paving with drifting sand; (7) desaturated grey cracked stone slabs; (8) deep indigo stone paving with tiny star-like flecks. No text, letters, numbers, borders, frames, gaps, shadows or vignettes.
- **walls**: 16-bit SNES-era fantasy JRPG pixel art dungeon WALL FRONT textures, crisp hard-edged pixels, limited palette, dithered shading. A texture sheet: an exact grid of 4 columns by 2 rows of eight flat horizontally seamless wall surfaces, each filling its whole cell edge to edge, seen straight from the front, evenly lit, uniform with no focal object. Row 1: (1) a dense wall of thick brown tree trunks and thorny green vines; (2) dark teal drowned temple stone blocks with barnacles and coral; (3) dark red-brown volcanic rock blocks with glowing orange seams; (4) slate-blue sky temple stone blocks with silver trim. Row 2: (5) dark purple-brown wood panelling with shelves packed with old books; (6) brown sandstone blocks with simple carved patterns; (7) charcoal grey gothic stone blocks; (8) midnight indigo crystal rock blocks with tiny golden sparkles. No text, letters, numbers, hieroglyphs, borders, frames, gaps, shadows or vignettes.
- **objects**: 16-bit SNES-era fantasy JRPG pixel art, crisp hard-edged pixels, a limited vibrant palette, clean dark outlines and dithered shading, in the style of a classic Super Nintendo role-playing game. A sprite sheet of sixteen separate dungeon objects in an exact 4x4 grid on a perfectly flat solid magenta #FF00FF background, wide magenta gaps between them, each seen from the classic JRPG top-down map camera (high front view), no ground, no cast shadow. Row 1: (1) a closed wooden treasure chest with brass bands; (2) the same wooden treasure chest open and empty; (3) a closed ornate golden treasure chest; (4) the same ornate golden chest open and empty. Row 2: (5) a square stone stairwell leading DOWN into darkness, seen from above; (6) a square flight of stone steps leading UP, seen from the front; (7) a closed arched wooden dungeon door in a stone frame; (8) a closed heavy iron-bound door in a stone frame with a big golden padlock. Row 3: (9) a glowing tall cyan save crystal on a small stone base; (10) a white marble altar with a glowing golden orb; (11) a large round grey boulder; (12) an unlit iron brazier on a stone foot. Row 4: (13) a round stone fountain basin full of glowing blue water; (14) the same round stone fountain basin, dry and empty; (15) a carved stone tablet standing upright with worn lines; (16) a stone face door, a square slab with a carved sleeping face. No text, letters, numbers, logos, watermarks, borders, frames, grid lines or user-interface elements anywhere.
- **crops**: 16-bit SNES-era fantasy JRPG pixel art, crisp hard-edged pixels, a limited vibrant palette, clean dark outlines and dithered shading, in the style of a classic Super Nintendo role-playing game. A sprite sheet of sixteen separate farm crops and gathering plants in an exact 4x4 grid on a perfectly flat solid magenta #FF00FF background, wide magenta gaps between them, each a single plant seen from the classic JRPG farm map camera (high front view), no soil, no pots, no cast shadow. Row 1: (1) a tiny green two-leaf seedling; (2) a bushy half-grown leafy green plant with no fruit; (3) a ripe purple and white turnip with leaves; (4) a ripe potato plant with brown potatoes at its base. Row 2: (5) ripe orange carrots with feathery leaves; (6) a sheaf of ripe golden wheat; (7) a tomato plant with red tomatoes; (8) a big orange pumpkin with a vine leaf. Row 3: (9) a cluster of glowing teal mushrooms; (10) a red hot pepper plant; (11) a frosty pale blue berry bush; (12) a radiant golden sunflower-like fruit plant. Row 4: (13) a pale violet glowing melon with a crescent mark and leaves; (14) a plant with a star shaped glowing yellow bean pod; (15) a sparkling cluster of mineral ore and crystals on rock; (16) a leafy patch of thorny brambles with sharp thorns. No text, letters, numbers, logos, watermarks, borders, frames, grid lines or user-interface elements anywhere.

## The walk cycles (1.2.0)

26 images from fal, `google/nano-banana-3/edit` (4:3, 1K, about $1.59 in all), one per class and look, each made from
that hero's battle sprite. [walk.py](walk.py) cuts the twelve figures out as connected shapes, scales them to a
22 px standing height, puts their feet on one line, and writes `art/walk-<id>.webp` and
[js/view/walk-atlas.js](../../js/view/walk-atlas.js). [walk-preview.png](walk-preview.png) shows every sheet. The model drew
two of the woman knight's steps with the shield in the other hand; `MIRROR` turns them round.

```bash
python3 -I game-162/dev/art/walk.py RAW_DIR           # RAW_DIR holds fighter_m.png ... sagecaller_f.png
```

> Make a walk-cycle sprite sheet of only the character on the LEFT of the reference, for a classic 16-bit Super Nintendo
> role-playing game overworld. Keep the same face, hair, outfit, colours, body proportions and pixel-art style. Exactly 12
> separate full-body sprites in an even grid of 4 columns by 3 rows, all the same height and scale, feet on the same line
> within each row, each centred in its cell with wide empty space around it. Weapons are put away on the back or hip (a
> staff is carried upright close to the body), arms swinging gently; no battle poses. Row 1: walking TOWARD the viewer,
> seen from the front. Row 2: walking to the LEFT, pure side profile facing left. Row 3: walking AWAY, seen from behind
> (no face). In every row the columns are one walk cycle: column 1 left foot stepping far forward, column 2 legs together
> passing, column 3 right foot stepping far forward, column 4 legs together passing. The feet must clearly differ between
> columns 1 and 3. Background: one plain flat solid magenta (#ff00ff), no ground shadows, no grid lines, no text.
