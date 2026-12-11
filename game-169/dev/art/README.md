# The Trapped Apprentice — art

Every picture in the game was painted by **Google Nano Banana 2.1** (`gemini-nano-banana-2.1`) through the ElevenLabs
image tools. The backgrounds were cut out by **BiRefNet** (`birefnet-v2-bg-removal`, on ElevenLabs too).
[export.py](export.py) exports everything. Every prompt is in [prompts.mjs](prompts.mjs), written from the cast's `look`
in [cast.js](../../js/sim/data/cast.js) and the floor texts, so the art matches the game and can be painted again.
Nothing is drawn by hand. The puzzle boards are vector-drawn in [board.js](../../js/view/board.js).

The style follows the owner's references (Darkest Dungeon's heavy shadow, Labyrinth of Refrain's spooky-cute
gothic anime). Every character is original.

| Folder | Count | Sizes | What |
|---|---|---|---|
| `art/bg/` | 13 × 4 | 1280, 1920, 2880, 3840 wide, 16:9 WebP q78 | The ten floors (observatory, athanor, library, belfry, gallery, chapel, cistern, clockworks, conservatory, hall), the hearth room for nights, the dawn outside, the title painting |
| `art/cg/` | 8 × 4 | the same | Five memories (arrival, the moths, the Lexicon, the observatory, the door), Orrin's letter, the open door, the Lexicon |
| `art/por/` | 24 × 3 | 480, 800, 1200 wide WebP with alpha | Cinder (neutral, happy, blush, sad, angry, smug); Vesper, Lenore, Nerys, Bryony (neutral, happy, blush, sad); Orrin and Ysolde (neutral) |
| `art/slide/` | 3 | 1200² WebP q84 | The paintings the three slide puzzles cut into tiles: Vesper, Lenore and Nerys over the gallery wall |

## Crisp on every screen

The owner asked for art that is "crisp and clean and high definition even on mobile":

- **Backdrops and CGs** were painted at 4K (5504×3072) and exported at four widths. [stage.js](../../js/view/stage.js)
  `wideUrl` picks the smallest width at least `max(w, h·16/9) × devicePixelRatio`, with the ratio capped at 3. A
  390×844 phone at 3× gets the 3840 image, because a cover-fitted 16:9 picture on a tall screen is about
  1500 CSS px wide.
- **Portraits** were painted at 2K (1696×2528) and exported at three widths, picked by their CSS width × dpr.
- When the window grows, the stage swaps a sharper file in place without a fade (`Fader`).
- The puzzle boards and every line of text are drawn at device resolution. The boards are canvas vectors at a
  dpr up to 3, and all text is DOM in self-hosted Cinzel and Cormorant Garamond.

## How they were made

1. **Portraits first**, from the thighs up on a plain light grey backdrop, 2:3 at 2K. The wingless guardians'
   prompts say "She has no wings": Cinder's first take, asked to fit "horns, ears, wings and hair" in the frame,
   grew a pair. Only Vesper and Ysolde are asked to fit their wings.
2. **Cut-outs**: BiRefNet on each neutral portrait (`cut-<who>.png`).
3. **Expressions** are edits of the neutral portrait (the neutral image connected to a `gemini-nano-banana-2.1` node):
   "same character, same outfit, same pose, same framing … change only the facial expression, now …". They come
   back pixel-aligned. Cinder, the first guardian freed and the loudest, also has angry and smug.
4. **Backdrops**, 16:9 at 4K, "with no people in it" and the important shapes in the middle third, so a tall phone
   can crop to it.
5. **CGs** in the same style. The apprentice is always a small hooded figure seen from behind, so the player can be
   anyone.

## export.py

```bash
python3 -I game-169/dev/art/export.py RAW_DIR [names...]      # needs Pillow and numpy; about 6 minutes for all
```

`RAW_DIR` holds the raw renders (`bg-<id>.png`, `cg-<id>.png`, `<who>-<expr>.png`, `cut-<who>.png`). They are about
350 MB and stay out of git. Names limit the run to some files.

- **Wide pictures** are cover-cropped to 16:9 and resized with Lanczos to each width. Two of the dream memories
  were painted with pale vignette corners, so `INSET` crops 6% off them to keep the letterbox edges dark.
- **Expressions keep the neutral cut-out's alpha.** BiRefNet is run once per character, not per expression. Each
  expression takes only the pixels its edit changed from the edited image: a mask of `|expression − neutral|`,
  blurred, thresholded and grown, so a face, a blush or a raised hand. The rest, edges included, is the cut-out's
  own colour. So no expression grows a grey fringe, and all of one character's images share one crop and swap
  without a jump.
- **Slide art** is a square of the happy portrait (its top at 4–6% of the height), laid over the gallery wall and
  darkened a little toward the board's ink.

Check the output on a contact sheet before committing: a bad mask shows as a grey halo round the hair.
