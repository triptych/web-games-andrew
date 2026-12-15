# Moss & Marigold — art

Every picture in the game was painted by **Google Nano Banana 2.1** (`gemini-nano-banana-2.1`) through the ElevenLabs
image tools, on one ElevenLabs flow. The portraits' and the item sheet's backgrounds were cut out by **BiRefNet**
(`birefnet-v2-bg-removal`, on ElevenLabs too). [export.py](export.py) turns the raw renders into the game's files.
Every prompt is in [prompts.mjs](prompts.mjs), written from the cast's `look` in
[cast.js](../../js/sim/data/cast.js) and the items' `art` lines in [items.js](../../js/sim/data/items.js), so the
art matches the game and can be painted again. The sprouts, buds, soil and bed frames in the garden are drawn in code
([garden.js](../../js/view/garden.js)); only the ready flowers use the painted icons.

The look the owner asked for: cozy lo-fi fantasy, like the cover of a lo-fi study playlist. The shared `STYLE` at the
top of every prompt asks for soft hand-painted anime linework, gouache texture, film grain and a muted sage, dusty rose,
butter and cream palette, and for no text anywhere. Every character is original.

| Folder | Count | Sizes | What |
|---|---|---|---|
| `art/bg/` | 6 × 3 | 1280, 1920, 2752 wide, 16:9 WebP q78 | The shopfront (title), the back garden (mornings), the shop inside (afternoons and the intro), the shop after closing (evenings and friend visits), the village square in festival dress, the river lane at dusk (evenings out) |
| `art/por/` | 26 × 3 | 480, 800, 1200 wide WebP with alpha | Thirteen people, each neutral and happy: Biscuit the cat, Bramble (fox-kin courier), Cinnabar (dragonkin smith), Thessaly (elf archivist), Pip (fairy), Hollis (bear-kin guard), Old Puffcap (mushroom-folk), Juniper (rabbit-kin girl), Mayor Oakhart (treant); since 1.2.0 Corvin (crow-kin seed trader), Sorrel (otter-kin ferrywoman), Lumi (moth-kin lamplighter) and Pebble (moss golem) |
| `art/items.webp` | 1 | 768×1536, 4 × 8 cells of 192 px | Sheet one (rows 1-4): eight flowers, four feeds, the bouquet, a watering can, a coin purse and the festival rosette. Sheet two (rows 5-8, 1.2.0): eight more flowers, the three bed kits (raised bed, glass cloche, cold frame) and five story pictures (tea, a lantern, a postcard, a journal, a picnic basket). Seed packets are the flower icon with a CSS seed badge |

## How they were made

1. **Backdrops**, 16:9 at 2K (2752×1536). Each prompt keeps the important shapes in the middle third so a tall phone
   can crop to it, and asks for no people. The garden's lower two thirds is open tilled soil: the beds are drawn over it.
2. **Portraits**, 2:3 at 2K (1696×2528), on a plain light grey studio backdrop. Grown-ups from the thighs up; Juniper
   and Puffcap full length (they are small); Pip whole, wings and all; Biscuit whole on his stool.
3. **Cut-outs**: BiRefNet on each neutral portrait (`cut-<who>.png`).
4. **Happy faces** are edits of the neutral portrait (the neutral node wired into a `gemini-nano-banana-2.1` edit with
   `EDIT_HAPPY`: "same character, same outfit, same pose, same framing … change only the facial expression"). They come
   back pixel-aligned, and export.py takes only the changed pixels from them and the alpha from the neutral cut-out, so
   the two looks swap without a jump or a fringe.
5. **Items**: two 4 × 4 sheets at 2K on light grey (`items` and `items2` in prompts.mjs), each cut out with BiRefNet;
   export.py trims each cell to its picture, centres it at 88 % and stacks the two into one 4 × 8 atlas. BiRefNet
   once erased a whole cell (the Moss Marigold, green on grey): when a cut-out cell comes back empty, export.py keys
   the flat grey out of the raw sheet for that cell instead.
6. A contact sheet of every portrait pair and the item sheet was checked by eye before export.

Costs, roughly: a 2K image ~300 credits, an edit ~460, a BiRefNet cut-out 30.

## Rebuild

```bash
node game-173/dev/art/prompts.mjs > prompts.json     # every prompt, with aspect and resolution
# paint them (ElevenLabs flow, one generation each), download into RAW_DIR as bg-<id>.png, <who>-neutral.png,
# cut-<who>.png, <who>-happy.png, items.png, items2.png, cut-items.png and cut-items2.png, then:
python3 -I game-173/dev/art/export.py RAW_DIR          # all of it
python3 -I game-173/dev/art/export.py RAW_DIR pip bg   # just Pip and the backdrops
```

## Crisp on every screen

[stage.js](../../js/view/stage.js) picks the smallest file at least as wide as the picture's CSS width × the device
pixel ratio (capped at 3): a backdrop is cover-fitted, so a 390×844 phone at 3× wants `844 × 16/9 × 3` px and gets the
2752. Portraits are picked by their own CSS width. If the window grows, the sharper file swaps in without a fade.
`ASPECT` in stage.js holds each portrait's width/height from export.py's crops, so a portrait is sized before it loads.
