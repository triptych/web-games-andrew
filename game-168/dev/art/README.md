# Broadside Bay art

Every picture in `art/` was made with fal (`fal-ai/nano-banana-2`, 1K) and cut out by `export.py`.

## Regenerate

1. `node game-168/dev/art/prompts.mjs > prompts.json` builds every prompt from the game's own tables (`CREW[].art`,
   `ENEMIES[].art`, `TRINKETS[].art`, `EVENTS[].art`, `PROP_ART`), so a new crew member or foe only needs an `art`
   line. Each prompt starts with the shared art-direction paragraph (`SYSTEM`: 1980s Saturday-morning cartoon cels,
   bold ink outlines, flat bright colours, no text).
2. Submit each entry to fal and save the PNGs as `RAW/<name>.png`.
3. `python3 -I game-168/dev/art/export.py RAW` writes `art/` (about 9 s, 1.7 MB).

## What export.py does

- Sprites are painted on a flat key colour: magenta, or green for purple and pink subjects (jelly, siren,
  Morwenna, the kraken). The key is sampled from the corners, since a few renders came back on a dull magenta, then
  flood-filled from the border with a soft alpha edge and a premultiplied shrink to WebP.
- Facing: crew face right and foes face left. The bard came back facing left and is mirrored (`FLIP`).
- Longest side: ship 288, land crew 224, foe 224, elite 288, boss 420, prop 224, hoard 288. Trinket and UI icons
  go into one 4×4 atlas of 96 px cells, `ui/icons.webp` (trinkets 0–11, then gold, hoard, xp, berth).
- `tex/water` and `tex/sand` are 1600×900 and cover the whole 16:9 field; the view masks them per tile.
  `bg/title` is 1600×900, `bg/port` and `bg/chart` 1280×720, and `ev/<id>` 640×480.

## Known quirks

- The port tavern sign reads "Crooked Cutlass" and the earplugs icon "BEESWAX": the prompt said no text.
- The title flags look a little like the Union Jack.
