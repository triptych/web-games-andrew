# Chrome Dragon Dice: the art (ElevenLabs image generation)

Every picture in `../../art/` was generated on 2026-12-12 with **ElevenLabs** (flow "Chrome Dragon Dice art", model
`gemini-nano-banana-2.1`), one take each. `export.py` (Pillow + numpy, a few seconds) cuts, sizes and exports them:

```bash
python3 -I game-172/dev/art/export.py RAW     # RAW holds the PNGs named in the table, as downloaded
```

Every prompt is in `prompts.json`: the shared style paragraph (airbrushed 1980s custom-van mural and pinball backglass,
glossy chrome with star glints, magenta and teal skies, "no text, letters, numbers, logos ... anywhere"), the
description of Argent the chrome dragon, and one entry per image. The model has no system prompt field, so the style
leads every prompt. Spend: 18 images, about 3,900 credits.

## What was generated

| Raw file | Becomes | Size | Notes |
|---|---|---|---|
| `title.png` | `title.webp` | 1920×1072 | 16:9 2K. Argent coiled on a heap of gold and dice in front of a synthwave sunset. The title screen's CSS `cover` background; the menu sits over the darker lower left. |
| `dragon.png` | `dragon.webp` | 448×640 | 3:4, Argent perched on a chrome ledge, awake, on flat chroma green. The HUD's dragon, top right. |
| `dragon-sleep.png` | `dragon-sleep.webp` | 448×640 | An **edit** of `dragon.png` (the awake dragon wired in as the reference): the same dragon and framing, head down, eyes closed, a wisp of smoke. Both are cut to the same box so the swap doesn't jump. |
| `floor-<tray>.png` ×7 | `floor-<tray>.webp` | 1024×687 | 3:2, "looking straight down at a flat surface that fills the whole picture edge to edge: no tray, no rim, no border, no frame". The tray floor's texture, drawn unlit so it shows as painted. The first velvet render came back as a tray with a rim and was redone with that wording. |
| `scene-<tray>.png` ×7 | `scene-<tray>.webp` | 1376×768 | 16:9, the room around each tray, "the middle is empty and darker". A CSS layer behind the transparent canvas, crossfaded on a tray change, and also the dice's reflection map. |

The trays: `velvet` (crimson crushed velvet with a chrome dragon emblem; a casino back room), `arcade` (a pinball
playfield; a neon arcade), `grove` (moss, mushrooms and two stone wells; an enchanted clearing), `forge` (cracked basalt
and lava; a dwarven forge), `cavern` (amethyst and aquamarine crystal; a crystal cave), `void` (a nebula with a black
hole; outer space), `lair` (gold coins, gems and chrome scales; the dragon's mountain lair).

## Matching the sim to the paintings

The grove's wells and the void's black hole are painted into their floors, so `js/sim/data.js` puts the real wells
(holes cut in the 3D floor) where the paint has them: grove `(-2.65, -1.35)` and `(2.9, 1.3)`, void `(1.65, 0.15)`.
A floor image maps onto the 12 × 8 tray with u = (x + 6) / 12 and v measured from the back edge (z = -4).
If a floor is regenerated, check where its painted features landed and move the sim's to match.

## Cutting out the key

The dragons were rendered on flat chroma green, not magenta: the chrome reflects a magenta sky, so a magenta key would
eat the reflections. `key_out()` measures the key from the border and region-grows the background from the edge, then
unmixes the green spill (nothing in the art is meant to be pure green, so each pixel's G above max(R, B) measures the key
mixed in). Checked on dark, light and magenta backgrounds.

## In the view

`js/view/view.js` builds a reflection map per tray from its scene picture on a sphere plus five bright softboxes
(white above, the tray's two neon colours at the sides), so chrome dice and rims have highlights even in a dark room.
Everything else in 3D is made in code: the dice from the physics' own vertices and faces, with face atlases painted on a
canvas for each finish (an airbrushed fade, metal flake, the numbers or pips); bumpers, wells, rune circles, portals,
sparks and the rim.

## Icon, Pocket Garden avatar and Lounge sprite

Also painted with ElevenLabs on 2026-12-12 (flow "tAY72fPYbIhf61ddfHRX"), one generation each (about 460 credits
together):

- **Icon**: Nano Banana 2.1 with the shared style in `dev/game-icons.json` and this game's entry there. It came back
  16:9, so it was cropped to its centre square and run through `dev/make-icons.py --src` (`icons/`).
- **Avatar**: Nano Banana 2.1 with `dev/avatar-style.json` and `portrait` in `avatar/avatar.json`, centre-cropped and
  run through `dev/make-avatars.py --src` (`avatar/avatar.webp`, `avatar-tiny.webp`). That script marks every painted
  avatar `"art": "fal"`; this one was painted with ElevenLabs.
- **Lounge sprite**: recraft-v4.1-flash with `dev/sprite-style.json` and `sprite.subject`, on green (Argent is silver,
  pink and violet), run through `dev/make-sprites.py --src` (`avatar/sprite.png`).
- **Preview**: `garden/img/games/game-172.jpg` is a screenshot, not a painting: `node game-172/dev/preview.mjs`.
