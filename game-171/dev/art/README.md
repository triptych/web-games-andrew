# One More Spin: the art (ElevenLabs image generation)

Every picture in `../../art/` was generated on 2026-12-12 with **ElevenLabs** (flow "One More Spin art", model
`gemini-nano-banana-2.1`), one take each. `export.py` (Pillow + numpy, about 10 s) then cuts, sizes and exports them:

```bash
python3 -I game-171/dev/art/export.py RAW     # RAW holds the PNGs named in the table, as downloaded
```

Every prompt is in `prompts.json`: the shared style paragraph, the character descriptions (`captain` for the ghost,
`captainAlive` for the living man in memories 4 to 6, `maren`) and one entry per image.
Spend: 15 images, about 3,100 credits.

## What was generated

| Raw file | Becomes | Size | Notes |
|---|---|---|---|
| `title.png` | `title.webp` | 1920×1072 | 16:9 2K. The machine at the end of the fog-bound pier, the ghost leaning on it, the dark lighthouse across the bay; the top third kept clear for the title. |
| `bg.png` | `bg.webp` | 1376×768 | 16:9 1K. The derelict pier arcade. "The middle of the picture is empty, soft and out of focus, dark, because a slot machine is drawn in front of it." CSS `cover` behind the canvas. |
| `symbols.png` | `sym-<id>.webp` ×9 | 192 square | One 2K 3×3 sheet on magenta, cut per cell: doubloon, rum, compass, anchor, bell, lantern, ghost (the wild), skull, letter. "Each one ordinary object with no face unless stated." |
| `captain.png` | `captain.webp` | 720 tall | 3:4, the ghost from the waist up with one hand raised as if pressed to glass, on magenta. The view draws him behind the reel glass, faint, and brighter as unrest rises. |
| `mem-1.png` … `mem-8.png` | `mem-N.webp` | 1280×714 | The eight memories, in the "faded memory" style (`memoryStyle`): the lamp promise, the mutiny, the dice game, the unopened letters, Tobe pleading, the coin flip, the wreck under the dark lighthouse, Maren writing her last letter. |
| `final.png` | `final.webp` | 1280×714 | The final choice: the bundle of letters in the coin tray, a ghostly hand reaching for them. |
| `end-free.png`, `end-bound.png` | `end-*.webp` | 1280×714 | Dawn, the lighthouse lit, the ghost walking home along the beam; or the machine alone on the pier at night, the ghost trapped behind its glass. |

## Cutting out the key

The symbol sheet and the captain were rendered on flat magenta. `key_out()` measures the key from the border and
region-grows the background from the edge. The glowing pieces (the lantern, the ghost symbol, the captain) blend their
glow into the magenta, so a plain cut leaves a wide pink-violet rim. The script unmixes instead. Nothing in this art is
meant to be magenta, so each pixel's magenta excess (min(R, B) above G) measures how much key is mixed in. That gives an
alpha and the original glow colour, across the whole figure and not just at the edge. A second pass fades the
blue-violet that a cyan glow over magenta leaves behind (B and R above G). Check the result on dark, light and teal
backgrounds before shipping a re-render.

## Icon, Pocket Garden avatar and Lounge sprite

Also painted with ElevenLabs, one generation each (about 460 credits together):

- **Icon**: Nano Banana 2.1 with the shared style in `dev/game-icons.json` and this game's entry there. It came back
  16:9, so it was cropped to its centre square and run through `dev/make-icons.py --src` (`icons/`).
- **Avatar**: Nano Banana 2.1 with `dev/avatar-style.json` and `portrait` in `avatar/avatar.json`, centre-cropped and
  run through `dev/make-avatars.py --src` (`avatar/avatar.webp`, `avatar-tiny.webp`). That script marks every painted
  avatar `"art": "fal"`; this one was painted with ElevenLabs.
- **Lounge sprite**: recraft-v4.1-flash with `dev/sprite-style.json` and `sprite.subject`, on magenta (the captain
  glows blue-green), run through `dev/make-sprites.py --src` (`avatar/sprite.png`).
