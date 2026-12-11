# SUPERNOVA SQUADRON art

Every picture in `art/` was made with ElevenLabs image generation, one take each, and cut out by `export.py`.
The exact prompts, models and sizes are in [prompts.json](prompts.json).

## Regenerate

1. Generate each entry of `prompts.json` (Nano Banana 2, `gemini-nano-banana-2.1`, at the listed aspect ratio and
   resolution; the Pip sprite sheet used `recraft-v4.1-flash`). Each prompt starts with the shared art direction:
   a vibrant painterly 2D illustration for a Saturday-morning-cartoon arcade shooter, with bold ink outlines,
   gouache texture, candy colours, rim light, and no text or UI.
2. Save the PNGs as `RAW/<label>.png` (`ship-player.png`, `enemies-sheet.png`, `boss-crabbo.png`, and so on).
3. `python3 -I game-169/dev/art/export.py RAW` writes `art/` (34 files, about 1.8 MB).

`avatar-pip`, `sprite-pip` and `icon` are not used by the game itself. They feed the repo's avatar, sprite and icon
pipelines (`dev/make-avatars.py`, `dev/make-sprites.py`, `dev/make-icons.py`).

## What export.py does

- Sprites (the ship, enemies, bosses and items) are painted on a flat key colour: magenta, or green for subjects
  with pink or purple in them. The key is measured from the border, and the background connected to the border is
  removed by region growing. Edge pixels are despilled, then the figure is trimmed and scaled down.
- The enemy and item sheets are 4×2 grids. Each cell is cut out the same way and saved on its own:
  `en-{bat,manta,saucer,tusk,gunship,mine,jelly,elite}` and `item-{P,S,B,W,M,L,R,G}`. The Jellybit is drawn as a
  small Wobblejelly.
- Longest side: ship and enemies 180 px, bosses 520, items 96, portraits 384.
- The sector backdrops `bg-{sunny,candy,glacius,scrap,dread}` are 720 px wide and tile vertically: the top 16% is
  cross-faded into the bottom, because the view scrolls them forever. A faint ghost of the band shows if you look
  for it.
- `title` is 1600 px wide and `intro` and `ending` 1376 px; all three are 16:9 and shown with `cover`.

## Known quirks

- The ships in the intro and ending pictures are close to the in-game sprite, but not exact copies: each picture
  was generated on its own.
