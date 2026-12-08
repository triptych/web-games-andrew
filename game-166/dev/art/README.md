# Lanterns of the Deepwood: art

All of the game's pictures were painted with **ElevenLabs** image generation (model `gemini-nano-banana-2.1`,
one generation each) and turned into crisp 16-bit pixel art by the scripts here. Every prompt is in
[prompts.mjs](prompts.mjs), written from the game's own data so a sheet can be remade to match:

```bash
node game-166/dev/art/prompts.mjs          # prints every prompt (images, music, effects, voices) as JSON
```

| Painting | What it became |
|---|---|
| `hero` (2×2 sheet) | Wick the fox walking down, up and sideways, and swinging |
| `foes` (3×2) | slime, goblin, slinger, clockwork beetle, shadow wisp, hexer |
| `bosses` (3 in a row) | Mossback the Bramble Troll, Gearmother the Clockwork Queen, the Hollow Warden |
| `props` (4×4) | chests (plain and relic, shut and open), lantern posts, brazier, pillar, mushrooms, bush, pot, crate, stairs, waystone, stump, crystals |
| `icons` | loot and material icons for the satchel, the HUD and the village purse |
| `portraits` | Fennick, Brun and Pip's bust portraits for the villager sheets |
| `village` | Oakhaven Outpost, the backdrop of the hub (`art/village.webp`) |
| `title` | the title screen (`art/title.webp`) |
| `avatar` | Pip's Pocket Garden portrait (`../../avatar/`) |

Every sheet was painted on flat magenta. `export.py` does the rest:

```bash
python3 -I game-166/dev/art/export.py RAW_DIR   # RAW_DIR holds the PNGs named after the keys above
```

- [blobs.py](blobs.py) cuts each figure out as a connected shape (the model doesn't keep to an exact grid).
- Each figure is shrunk with an area filter to its size in game pixels (a tile is 16 px), its alpha hardened to on
  or off and its colours cut to a small palette without dithering, then given a 1 px dark outline.
- Everything is shelf-packed into `art/sprites.png`, with each frame's rectangle and facing in `js/view/atlas.js`;
  the view mirrors sprites at draw time and tints copies white, red and blue for hits, frost and hexes.
- The portraits go to `art/portraits.png`; the village and title are scaled and saved as WebP.

The floors and walls are not paintings: `js/view/tiles.js` draws them in code from a palette per depth (mossy
flagstones, root-tangled caverns, the blue heartwood vault) so that any generated map can be tiled.

The game icon was painted the same way from the subject in [dev/game-icons.json](../../../dev/game-icons.json), and
Pip's Lounge sprite with `recraft-v4.1-flash` from [dev/sprite-style.json](../../../dev/sprite-style.json); the repo's
`make-icons.py`, `make-avatars.py` and `make-sprites.py` wrote `icons/` and `avatar/` from them.

If the sprite sheet fails to load the game still runs (floors, lighting and effects are drawn in code, and Wick
becomes a plain orange block), but foes and props are invisible: there is no full code fallback for the art.
