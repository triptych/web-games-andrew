# Tideline — art (ElevenLabs)

Every painted picture in the game was made with the ElevenLabs connector, in the flow `WjUdZEqRzKalY4dlecUB`
("Tideline (game-181)"). On the art pieces, a missing or slow icon is drawn as a soft blob in the find's colour
([js/art.js](../../js/art.js)); the 3D finds on the beach are modelled in code and need no pictures at all.

| What | Model | Files |
|---|---|---|
| 48 journal icons: three 4×4 sheets, 16 per sheet in `JOURNAL` order (finds, then creatures), on flat magenta | `gemini-nano-banana-2.1`, 1:1, 2K | `raw/icons-1..3.png` → `assets/icons/<id>.webp` (160 px, alpha) |
| The title painting | `gemini-nano-banana-2.1`, 16:9, 2K | `raw/title.png` → `assets/art/title.webp` |
| Clem's portrait (Pocket Garden), from the shared avatar style | `recraft-v4.1-flash`, 1:1 | `avatar/avatar.webp`, `avatar-tiny.webp` (`dev/make-avatars.py`; it writes `"art": "fal"`, the marker for "painted") |
| Clem's Lounge sprite, from `dev/sprite-style.json` | `recraft-v4.1-flash`, 16:9 | `avatar/sprite.png` (`dev/make-sprites.py`) |
| Clem's three gifts, from `dev/gift-style.json` | `recraft-v4.1-flash` | `avatar/gifts/*.webp` (`dev/make-gifts.py`) |
| The game icon, from `dev/game-icons.json` | `recraft-v4.1-flash`, 1:1 | `icons/*` (`dev/make-icons.py`) |

The prompts for the icon sheets and the title are written from the game's data by [prompts.mjs](prompts.mjs)
(`node game-181/dev/art/prompts.mjs` prints them): one shared watercolour sketchbook style, each find's own `art`
line. [slice.py](slice.py) cuts the sheets: it flood-fills the magenta from each cell's corner, clears pink holes
(the hag stone, the cork float) and magenta fringes, shrinks the alpha by a pixel, crops to the drawing and writes
160 px WebP. It asserts the order against `JOURNAL`, so a change to the data that would shift the cells fails loudly.

`contact.jpg` is every cut icon on one sheet, to check by eye.

The raw 2K sheets (`raw/`, about 24 MB) are not in git (see the repo `.gitignore`); `urls.txt` (also ignored) records
the generation and session ids. To rebuild: generate the sheets again from `prompts.mjs`, save them as
`raw/icons-1.png`… and `raw/title.png`, then `python3 game-181/dev/art/slice.py`.
