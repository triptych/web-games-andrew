# Butterbog art

Every picture was painted with fal, `google/nano-banana-3` (and its `/edit` form with the title painting as the style reference), 27 images, about $2.45 in all. The exact prompts are in [prompts.json](prompts.json).

- **Roads.** The four roads were drawn first as waypoints (`js/sim/maps.js`), rendered as a flat sketch, and given to the painter as the first reference: "the road exactly follows the tan band". The paintings came back within a few pixels, so raiders walk on the painted road with no tracing afterwards.
- **Sheets.** Characters, buildings, decorations and icons are 4x4, 4x3, 2x2 or 5x5 grids on a transparent background. Raw size 2K.
- **Export.** [export.py](export.py) cuts the sheets: each blob of paint goes to the cell its middle is in, is trimmed, sized and saved as WebP, and its foot position is written to `js/view/sprites.js`. The knight and the dragon were painted facing left and are flipped there.

```bash
python3 -I game-188/dev/art/export.py path/to/raw
```

The raw paintings (about 90 MB) are not in the repo. RAWDIR needs `key tall smell ending map0..3 village village2 village3 towers raiders bosses workers buildings buildings2 decos bits portraits` as `.png`.

The icon, the avatar, the Lounge sprite and the three gifts were painted the same way. `avatar.json` marks the sprite and gifts `"art": "elevenlabs"` because that is the only value the Pocket Garden's tools know for "painted".
