# Hearthbloom: art

Eleven pictures, made with the ElevenLabs connector (flow "Hearthbloom game assets"), image model
`gemini-nano-banana-2.1`, one generation each, about 200 credits apiece at 1K.

| File | Size | Where it shows |
|---|---|---|
| `por-pip.webp` … `por-sable.webp` (8) | 1024 × 1024 | villager cards, the Villagers sheet, requests, the codex journal |
| `por-elodie.webp` | 1024 × 1024 | your sweetheart: the Post tab, her letters, the panel's letter card, the Villagers sheet |
| `title.webp` | 1376 × 768 | behind the title menu |
| `worldmap.webp` | 1376 × 768 | the world map, with the destination pins laid over it |

**Kept at full size.** The owner asked that the art not be blurred or downsampled. The PNGs ElevenLabs returned are
stored as lossless WebP, pixel for pixel (`dev/audio/process.sh` converts them and the browser test checks the
decoded sizes), and the page shows them in `<img>` elements with `image-rendering: pixelated`, so any scaling is
nearest-neighbour and done by the browser at the screen's own resolution. Nothing is drawn into the 320 × 192
game canvas.

Everything else you see (the six postcard scenes from her dig sites, item icons, chibis in four facings, the player's creator options, pets, monsters,
tiles, dungeon textures, effects) is drawn in code by [`../src/art.js`](../src/art.js), as the brief asked.

## Prompts

Every portrait starts with the same style block, then one `Character:` line written from the villager's entry in
[`../src/data.js`](../src/data.js):

> Cozy retro 16-bit pixel art character portrait, like a charming SNES fantasy RPG: chunky visible square pixels, crisp dark outlines, a limited warm sunlit palette (cream, honey gold, sage green, rose pink, soft sky blue), gentle cel shading, no blur. A cute chibi villager with a big round head, big shiny friendly eyes and rosy cheeks, head and shoulders, centered, facing the viewer, smiling warmly. Plain flat warm cream background. No text, letters, numbers, frames, borders, user interface or watermark.

| File | Character line |
|---|---|
| `por-pip` | Pip the Baker, a cheerful young baker with strawberry-blonde curly hair, a tall white chef's toque, a dusting of flour on one cheek, a cream apron over a peach shirt, holding a small round loaf of bread. |
| `por-lumi` | Lumi the Alchemist, a curious young alchemist with a lilac bob haircut, round brass goggles pushed up on her forehead, a violet robe sprinkled with tiny gold stars, holding a small round flask of glowing mint-green potion with bubbles. |
| `por-bramble` | Bramble the Blacksmith, a gentle sturdy young blacksmith with warm brown skin, short dark curly hair under a moss-green bandana, a brown leather apron over a rolled-sleeve cream shirt, holding a tiny shiny hammer, a soot smudge on his nose. |
| `por-mochi` | Mochi the Florist, a sweet young florist with pink hair in two round buns, a crown of tiny white and yellow daisies, a mint-green smock with a pocket, holding a bright sunflower close to her cheek. |
| `por-toby` | Toby the Historian, a kindly elderly scholar with fluffy white hair and a small white moustache, round gold spectacles, a tweed vest with a bow tie, holding an old leather-bound book with a ribbon bookmark. |
| `por-juniper` | Juniper the Bard, a playful young travelling musician with wavy auburn hair, a red beret with a small feather, a teal cape, holding a little wooden lute. |
| `por-pebble` | Pebble the Postmaster, an energetic young mail carrier with short black hair, lots of freckles, a sky-blue postal cap, a navy jacket with brass buttons and a leather satchel strap, holding up a sealed envelope with a red heart seal. |
| `por-elodie` | Elodie the Archaeologist, an adventurous young woman with sun-kissed tan skin, freckles, and wavy chestnut hair in a loose braid tucked under a wide-brimmed khaki explorer's hat with a red ribbon, a dusty sage field jacket with many little pockets over a cream blouse, a small brass compass on a cord around her neck, a smudge of sand on her cheek, holding up a tiny golden scarab artifact and a small soft brush. (v1.2.0; `aspect_ratio: 1:1`, `resolution: 1K`.) |
| `por-sable` | Sable the Tailor, a calm elegant young tailor with long dark hair tied with a plum ribbon, a yellow measuring tape draped around her neck, a plum dress with a white lace collar, holding a pincushion shaped like a tomato. |

**title** (`aspect_ratio: 16:9`, `resolution: 1K`)

> Cozy retro 16-bit pixel art landscape, like a charming SNES fantasy RPG title screen: chunky visible square pixels, crisp outlines, a limited warm sunlit palette (cream, honey gold, sage green, rose pink, soft sky blue), gentle cel shading, no blur. A tiny whimsical village at sunrise in a green valley: a few round-roofed cottages with smoking chimneys, a little windmill, flower beds, paper lanterns strung between posts, a cobbled square with a small fountain. Beyond it, a soft forest on the left, a glittering sea on the right, and a friendly ivy-covered castle on a distant hill. Fluffy pink and peach clouds, sun rays. The upper middle third of the sky is calm and empty. Warm, inviting, magical. No people. No text, letters, numbers, logos, frames, borders, user interface or watermark.

**worldmap** (`aspect_ratio: 16:9`, `resolution: 1K`)

> Cozy retro 16-bit pixel art overworld map seen from straight above, like a charming SNES fantasy RPG world map on warm parchment: chunky visible square pixels, crisp outlines, a limited warm sunlit palette (cream, honey gold, sage green, rose pink, soft sky blue). Exact layout: a tiny round village of cottages in the exact center; a dense round green forest with mushrooms in the upper left quarter; a sandy beach and turquoise sea along the bottom left corner; an ivy-covered stone castle on a hill in the upper right quarter; a mossy cave entrance with a glowing doorway in the lower right quarter. Little dirt paths connect the village to each of the four places. Soft grass meadows with flowers between. No people. No text, letters, numbers, labels, compass, logos, frames, borders, user interface or watermark.

The world map's layout (village in the centre, forest upper left, beach lower left, castle upper right, cave lower
right) was asked for in the prompt so the pins could be placed by percentage in `src/shell.html`.

## Rebuilding

1. Add an `image-generation` node per picture to a flow (`creative_add_flow_node`, model `gemini-nano-banana-2.1`,
   `model_parameters: {aspect_ratio, resolution: '1K'}`) and run them (`creative_run_flow_nodes`,
   `generations_count: 1`).
2. Poll `creative_get_flow_run_status`, save its JSON, and download with
   `python3 game-180/dev/art/grab.py status.json raw/ <session_id>=por-pip ...`.
3. `bash game-180/dev/audio/process.sh raw/` writes the WebP files into `dev/media/`; `node game-180/dev/build.mjs`.

## Launcher and Pocket Garden art

Not part of the game, but made for the collection the same way (ElevenLabs, one generation each):

- `game-180/icons/`: the app icon, `gemini-nano-banana-2.1` 1:1 1K with the shared style in `dev/game-icons.json`
  (a thatched cottage with a big pink blossom on its roof), sized by `dev/make-icons.py --src`.
- `game-180/avatar/avatar.webp` (256) and `avatar-tiny.webp` (64): Pip's in-game portrait, scaled with
  **nearest-neighbour** and saved lossless so its pixels stay hard (the repo's `make-avatars.py` uses Lanczos, which
  softens pixel art; these two were written by hand instead).
- `game-180/avatar/sprite.png`: Pip's Lounge sprite, a `recraft-v4.1-flash` turnaround with the prompt in
  `dev/sprite-style.json`, cut by `dev/make-sprites.py`.
- `game-180/avatar/gifts/`: the badge, selfie and postcard, `recraft-v4.1-flash` with the prompts from
  `dev/make-gifts.py --pending`.
- `garden/img/games/game-180.jpg`: a screenshot of the village a few weeks in, by `game-180/dev/preview.mjs`.
