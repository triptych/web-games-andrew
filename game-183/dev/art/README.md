# Mad Lab Mash-Up - in-game art

Generated via fal MCP with `fal-ai/nano-banana-2` at 1K, using the style and image prompts
in [generate.mjs](../generate.mjs). That script itself targets ElevenLabs, not fal.
The shipped [manifest](../../art/manifest.js) lists 48 interchangeable parts, seven
stage backgrounds and eight dialogue portraits. Code painters remain as fallbacks.

## Re-export without generating new images

Place the original PNGs in the ignored `game-183/dev/raw/` directory:

- 16:9 scenes: lab, patch, woods, yard, pier, crypt, castle.
- Square 2x2 expressions: ivy, doc (happy, think, shock, sad in reading order).
- 3:2 sheets: pumpkin, slime, bat, bone, ghost, fuzz, squid, mummy. Use green for
  bat and squid, magenta elsewhere. Top row: head, torso, arm. Bottom: leg, wing, tail.

Run `python game-183/dev/art/export.py` with Pillow installed from the repository root.
This keys the backgrounds, crops the sheets, sets pivots and scale, and writes WebP
files and the manifest. Crops and pivots are tuned for these particular sheets.
Check both [gallery](../gallery.html) and [mixed builds](../gallery.html?mix=1)
after replacing any sheet. The gallery waits for image loading; normal play does not.

## Original ElevenLabs proposal (historical, not the shipped pipeline)

## Models and cost (ElevenLabs estimates, 2026-12-19)

| What | Model | Settings | Credits each |
|---|---|---|---|
| Part sheets, backdrops, portraits | `gemini-nano-banana-2.1` | 3:2 or 16:9, 2K | ~305 (50% off while the MCP launch discount lasts) |
| Portrait moods | `creative_edit_image` from the pinned happy portrait | same | ~305 |
| Lounge sprite | `recraft-v4.1-flash` | 16:9, one generation ([dev/sprite-style.json](../../../dev/sprite-style.json)) | ~48 |

## The shared style (top of every prompt; there is no system prompt field)

> Painterly storybook illustration for a cosy, goofy Halloween game: soft gouache brush texture, warm rim light from the
> upper left, chunky dark ink outlines, saturated candy colours, cute and funny rather than scary, big expressive googly
> eyes where there are eyes. No text, no letters, no UI, no frame.

## 1. Monster parts: 8 sheets, one per family (the important set)

One 3:2 sheet per family, a 3×2 grid of six separate parts on a flat key colour: **magenta #ff00ff**, except Bat and
Squid, whose pink ears and suckers would be eaten by it: those two go on **green #00ff00**. Measure the key from the
border before cutting (the connector's "magenta" came back as about #d040d0 for game-146). Prompt per family, written from `FAMILIES[fam].art` in [js/sim/data.js](../../js/sim/data.js):

> {style} A sprite sheet of six separate monster body parts from {art}, arranged in a 3 by 2 grid with wide gaps, each
> part alone, centred in its cell, on a plain flat {key} background. Top row, left to right: the HEAD alone (no neck,
> facing the viewer, turned slightly right); the TORSO alone (a round chubby body with no head and no limbs); ONE ARM
> alone hanging down from the shoulder at the top of the cell, hand or claw at the bottom right. Bottom row: ONE LEG alone,
> hip at the top, foot at the bottom pointing right; ONE WING (or fin, leaf, rag) alone, attached at its bottom left and
> spreading up and to the right; the TAIL alone, attached at its right end and sweeping left. Same lighting and scale for
> all six. Nothing touches anything else.

Export (to write as `dev/art/export.py`, after game-126's): flood-fill the key from each cell's border, trim, drop
specks, scale so a torso is ~300 px tall, save `art/parts/<fam>-<type>.webp`, and set each pivot the way
[js/view/parts.js](../../js/view/parts.js) expects:

| Part | Pivot (in the trimmed image) | `s` |
|---|---|---|
| head | bottom centre, 8% up | px per torso height |
| torso | centre | torso height in px |
| arms | top centre, 10% in from the left | the torso's `s` |
| legs | top centre | the torso's `s` |
| back | bottom left, 10% in | the torso's `s` |
| tail | right edge, middle | the torso's `s` |

Then add `'<fam>-<type>': { file, ox, oy, s }` to `ART.parts`. Check every family in
[dev/gallery.html](../gallery.html) (`node game-183/dev/shot-gallery.mjs`) before shipping: wrong-facing arms get
mirrored in the export, not in the renderer (fal and Gemini ignore "facing right" about a third of the time, game-126).

## 2. Backdrops: 7 images, 16:9

`ART.scenes.<id>`, drawn with `cover` behind everything (the slabs, monsters and effects still draw in code on top).
Keep the middle of each battle backdrop's lower half clear: the fight happens there.

| id | Prompt (after the style) |
|---|---|
| lab | a cosy mad scientist's laboratory: plum stone walls, shelves of glowing jars (some with eyeballs), a big arched window with a full moon and bats, a tesla coil, bubbling flasks, string lights, a checkered floor, three empty steel operating slabs in a row in the lower third |
| patch | a pumpkin patch at dusk, rolling hills, a crooked fence, jack-o-lanterns at the sides, orange sky to purple |
| woods | a whispering forest at night, tall dark trees, fireflies, blue moonlight, open clearing in front |
| yard | a gloomy graveyard: tombstones at the sides, a little chapel, an iron fence, mist, a pale moon |
| pier | a soggy wooden pier at night, teal sea, a distant lighthouse, rope and barrels at the sides |
| crypt | a crumbling crypt hall, stone pillars with torches, sarcophagi at the sides, warm gold light |
| castle | Count Cuddlefang's castle courtyard, pink-lit towers, bats, a magenta moon, a cobbled open space in front |

## 3. Portraits: Ivy and the Doctor, 4 moods each (1:1)

`ART.faces['<who>-<mood>']` (happy, think, shock, sad). Paint `happy` first, pin it with `creative_add_flow_asset_node`,
then `creative_edit_image` for each other mood ("same character, same framing, now looking {mood}").

- **ivy**: the subject in [avatar/avatar.json](../../avatar/avatar.json) `portrait.subject`, head and shoulders.
- **doc**: Doctor Mortimer Fizzlebottom, a goofy elderly mad scientist with an explosion of white hair, brass goggles
  pushed up on his forehead, a magnificent curly white mustache, one eye bigger than the other, a white lab coat and a
  crooked pink bow tie, grinning.

## 4. Pocket Garden

`make-avatars.py --src` with Ivy's painted portrait (replaces the code stand-in, sets `"art": "fal"` — edit it to
the real source), the Lounge sprite from `dev/sprite-style.json` with `sprite.subject`, and the three gifts
(`python3 dev/make-gifts.py --pending` prints their prompts).
