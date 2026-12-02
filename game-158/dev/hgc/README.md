# Hercules graphics: the upgraded display

Options > Display (unlocked as the reward for resolving any first quest; older saves that already have one qualify at once) switches the whole game between the original ASCII text and **Hercules graphics**: the same screens
drawn as a 720 x 348 one-colour bitmap, the way a program on a Hercules card would draw them (9 x 14 pixel cells, 80
columns = 720 pixels; on a phone about 40 columns = 360 pixels). The choice is saved with the settings.

## How it is built

- `js/view/screens.js` builds every screen once. With `gfx` on, the ASCII art, bars, logo and icons become **tokens**
  (`tok()` in `ascii.js`: `\u0003kind|arg|cols|rows\u0004` followed by the spaces they cover), so the layout in cells is
  identical in both views and a screen cannot be right in one and wrong in the other.
- `js/view/hgc.js` draws the same lines into a canvas: text one cell at a time in DotGothic16 at its native 16 px (a bitmap font: 8 px glyphs, 12 px capitals, so every stroke is exactly one pixel) on the 9-pixel grid, pixel frames
  for the `+--+` boxes, dotted and double rules, an inverse title bar and inverse selected rows, drawn buttons for `[ - ]` and
  `[ + ]`, segmented meters, hand-drawn icons, and the pictures. Then **every pixel is reduced to the phosphor colour or the
  background** (grey text becomes a checkerboard, which is how dim text looks), so the bitmap is truly 1-bit. The browser test
  checks that no pixel is any other colour.
- `js/view/hgcdata.js` holds the ten hand-drawn 9 x 14 icons (coin, key, heart, sword, staff, armor, shield, star, rest, charm).
- Tapping works on the canvas: the renderer records a rectangle for every pickable row and every button.
- The text version stays in the page, visually hidden, for screen readers and the tests.

## Staying sharp

The canvas is only ever scaled by a whole number of **device** pixels (`js/ui.js` `layout`): with the display's pixel ratio `dpr`, each canvas pixel becomes a `k x k` block of screen pixels, `k` being the largest whole number that keeps at least 60 columns with cells no bigger than 18 css px, else the smallest that keeps cells at least 8 css px wide (about 40 columns on a phone). No faked bold (it fills the 1 px letter gap), no scanline overlay. Three layers are thresholded separately: bright (on above half), dim text (three pixels in four) and ghosts (a checkerboard), so antialiasing never speckles. The browser test checks 100%, 125%, 150%, 200% and 300% display scaling.

## The pictures (`assets/hgc/atlas.png`, 81 KB, 49 pictures)

Made with fal (`fal-ai/nano-banana-2`) as white-on-black 1-bit pixel art, then converted by `build_atlas.py`:

| Pictures | Size | Prompt (short) |
|---|---|---|
| 24 portraits `p.<class>.<face>` | 81 x 84 (9 x 6 cells) | one 6 x 4 sheet: six classes by four faces (plain, grinning, stern, masked) |
| 12 foes `f.<shape>` | 99 x 56 (11 x 4 cells) | one 4 x 3 bestiary sheet: rat, slime, bot, wolf, ghost, golem, serpent, skull, eye, knight, spider, dragon |
| 4 items `i.<kind>` | 45 x 42 | a 2 x 2 sheet: blade, staff, armor, charm |
| 9 scenes `b.<zone>` | 243 x 112 (27 x 8 cells) | one each: the seven zones, the title (a desk with a computer and a door ajar), the inn |

Shared style: *1980s monochrome Hercules-graphics DOS game art, 1-bit pixel art, pure white pixels on a solid pure black
background, thick clean outlines, coarse ordered-dither shading, very high contrast, no grey, no colour, no text.*

`python3 -I game-158/dev/hgc/build_atlas.py` rebuilds the atlas from the raw sheets in `dev/hgc/raw/` (not in git): it crops
each cell, turns the portrait cells that came back on white paper into black backgrounds (a flood fill from the top and sides),
fits each picture to its block of cells, dithers it to 1-bit (Floyd-Steinberg) and packs them. The game tints the white pixels
with the monitor's phosphor, so the four colour themes (green, amber, white, blue) all work.
