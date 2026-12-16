# WYRM ROM: art

Every picture in `game-177/art/` was generated with ElevenLabs (the creative flow tools in the ElevenLabs MCP), model
**gemini-nano-banana-2.1**, then cut out and shrunk to the game's pixel grid by `export.py`. The game still draws a
placeholder when a sheet fails to load (`blob()` in `js/view/sprites.js`), so it never breaks on a missing file.

## Files

| File | What | Cells |
|---|---|---|
| `title.webp`, `ending.webp` | the title and ending pictures | opaque, 960 px wide |
| `dragons.webp` | 4 growth stages × 3 poses (idle, asleep, breath) | 96 px, rows = stages |
| `enemies.webp` | 12 corrupted-data monsters, in `ENEMIES` order | 80 px, 4 × 3 |
| `bosses.webp` | shredder, lich, behemoth, sector, nullwyrm | 160 px, 5 in a row |
| `icons.webp` | the desktop icons | 48 px, 4 × 3 |
| `items.webp` | fragments, potions, keys, eggs, chips | 48 px, 4 × 3 |
| `kingdom.webp` | Bitling buildings and a Bitling | 64 px, 4 × 2 |
| `walls.webp` | dungeon wall textures: docs, games, system, floppy, cdrom | 64 px, 5 in a row |
| `dot.webp` | Old Dot's portrait | 128 px |

Ten files, 572 KB in all. The dragon's element colour is not in the art: `dragonSheet()` tints the periwinkle sheet
with a `color` blend at run time (hybrids get a two-colour gradient), so one sheet serves all 5 elements and 10 hybrids.

## How they were made

`prompts.json` holds every prompt exactly as sent: a shared `style` paragraph (late-1980s EGA/VGA pixel art, no text)
is put in front of each, and sprite sheets add the `key` paragraph (a flat green background, `#00ff00`) or the
`magenta` one for pictures that are themselves green (moss, the kingdom). `ar` and `res` are the aspect ratio and
resolution sent with each.

All the images live on one ElevenLabs flow, `UoBESqo7y6zOP1xTweyQ`, one image-generation node each.

- The three older dragons (`wyrmling`, `drake`, `wyrm`) are **edits** of the hatchling sheet (`creative_edit_image`
  with the hatchling node connected), so the four stages are clearly the same animal. Their `edit` prompts are in
  `prompts.json`.
- The first wyrmling came back almost the same as the hatchling and was re-rolled once; that prompt is under
  `images.wyrmling.reroll`.
- Each boss and each wall texture was its own generation; `export.py` lays them out in a row.

## Export

```bash
python3 -I game-177/dev/art/export.py RAW_DIR
```

`RAW_DIR` holds the downloaded renders named as the keys of `prompts.json` (`title.png`, `hatchling.png`, ...). The
script measures the key colour from the border, removes only the background connected to it (so a green egg inside
an icon survives), pulls the key's tint out of the rim, box-filters each cell down to its grid size and applies a
hard alpha threshold, so sprites stay crisp under nearest-neighbour scaling. It needs Pillow and numpy only.

## Outside the game folder's art/

Also from ElevenLabs, on the same flow, with the repo's shared prompts filled in:

- the app icon (`dev/game-icons.json` style, gemini-nano-banana-2.1, 1:1) → `game-177/icons/` via `dev/make-icons.py`;
- Kibi's Pocket Garden portrait (`dev/avatar-style.json`, gemini-nano-banana-2.1, 1:1) → `avatar/avatar.webp` via
  `dev/make-avatars.py` (the tool marks every painted portrait `"art": "fal"`);
- Kibi's Lounge sprite (`dev/sprite-style.json`, recraft-v4.1-flash, 16:9) → `avatar/sprite.png` via
  `dev/make-sprites.py`. The model drew the three side views facing left, so the SE, E and NE rows were mirrored
  afterwards to face right, as the Lounge expects;
- the badge, selfie and postcard gifts (`dev/gift-style.json`, recraft-v4.1-flash) → `avatar/gifts/` via
  `dev/make-gifts.py`.

Each was four variations; the one used was picked by eye.

## Credits

The game's images and audio together cost about 9,270 ElevenLabs credits (the wyrmling re-roll alone was 305). The
icon, portrait, sprite and gifts above were about 2,400 more (four variations each).
