# SPIKEFALL — the art (ElevenLabs)

Every picture in `../../art/` was generated on 2026-11-30 with **ElevenLabs** (flow "Spikefall game art"), model
`gemini-nano-banana-2.1` (Nano Banana 2.1) at 2K, one take each, and exported by `export.py` (Pillow):

```bash
node game-153/dev/art/cells.mjs                  # cells.json: every sprite id → [sheet, cell] from the data tables
python3 -I game-153/dev/art/export.py RAW        # RAW holds the PNGs named below, as downloaded
```

Spend: 12 renders × 305 credits ≈ 3,660 credits. The `art/` folder is 0.7 MB; keep the raw renders (≈ 60 MB) out of
the repo.

| Raw file | Becomes | Notes |
|---|---|---|
| `sheet0.png` | 16 sprites in `sprites.png` | 4×4, the creatures of Ferrum, Verdance, Mirefen and Glacia (cells in `js/sim/data/planets.js`). The pilot. |
| `sheet1.png` | 16 sprites | 4×4: Neon Prime and Aurelith creatures, the probe, the four drones, Twin Prism, Aurelith Prime, the baby seed. |
| `sheet2.png` | 16 sprites | 4×4 bosses: 12 bosses and 4 Wardens, "each fills two thirds of its cell". |
| `bg-<planet>.png` ×6 | `bg-<planet>.webp` (512²) | 1:1 top-down backdrops: "a wide open circular clearing fills the middle three quarters… bigger details only around the edges". |
| `icons-a.png`, `icons-b.png` | `icons.png` (40 × 32 px) | 5×4 sheets: "ordinary objects and symbols, NOT characters: no faces". Index = the `icon` numbers in the data tables. |
| `title.png` | `title.webp` (1376×768) | 16:9: the probe landing on Ferrum, creatures peeking, open sky for the logo. |

Every prompt is written from the game's data by `prompts.mjs` (`node game-153/dev/art/prompts.mjs sheet0|sheet1|sheet2|bg-ferrum…`).
The sprite sheets share one style paragraph:

> Crisp 2D pixel art game sprite sheet in the style of a cozy 16-bit SNES era game: chunky visible square pixels, each
> sprite roughly 48 by 48 game pixels scaled up evenly, bold dark outline around every creature, limited palette with
> clear highlights and shading, cute and readable small monsters, three-quarter top-down view, every creature facing
> to the right. Each figure is centred in its own cell with lots of empty space around it and never touches the cell
> edges. The whole background is one plain flat solid light grey (#d8d8d8), no ground, no shadows, no grid lines, no
> borders, no text, no letters, no numbers, no labels anywhere.

## How the sprites are cut

The renders came back as clean pixel art on a flat grey (≈ 206,207,207) with a dark outline round every figure, so
no background-removal model was needed: `key_out` flood-fills from each cell's border through pixels within 26 of the
grey, then clears any near-exact grey left inside. Each art pixel is about 8 screen pixels in the renders, so
`to_grid` samples the centre of every 8×8 block (nearest neighbour) and makes alpha hard: the sprites come back at
their own size (≈ 30–70 px) and the game draws them scaled up with smoothing off. Nothing needed mirroring (`FLIP` is
empty): every creature faced right, as asked. Detached bits (spores, ice crystals, nanite sparkles) survive, because
they are islands the flood fill never reaches.

## Animation

The sheets have one pose each; motion is in code (`js/view/view.js`): walkers waddle (a small rotation) and hop in
time with their speed, fliers float, every creature squashes in when it spawns, flashes white when hit (a baked
silhouette), turns pale blue when frozen and bursts into its own most common colours when it falls. Defenders wear a
teal ring and a level tag, and while they wait to respawn they show as a flickering hologram with a timer ring.
