# Ink Against the Void: the pictures

Everything was painted with fal: stills with `fal-ai/nano-banana-2` (and `/edit`, with the hero or a companion as the reference, so faces stay the same), and the opening film with `minimax/h3-max/image-to-video` from nine of those stills.

- `prompts.json`: every request, in the order it was sent, including the few that were painted twice.
- `export.py`: cuts the puppets, portraits, icons, buildings and stage out of the raw sheets and writes `art/**/*.webp` and `js/view/pupsize.js`.
- `rig.py`: cuts heads, weapon arms, tails and necks out of the principals and lords, and the stage props and scenery. Writes `art/rig`, `art/prop` and `js/view/rig.js`. It takes about three minutes. Six puppets were painted a second time without what they hold, so there is a body behind it.
- `cine.sh`: makes `art/cine/N.webm`, `N.mp4` (for browsers without VP9) and the still `N.webp`.
- `textures.py`: paper grain, brush swashes and splats for the interface, made in code.

```bash
python3 -I game-193/dev/art/export.py RAW_DIR
python3 -I game-193/dev/art/rig.py RAW_DIR
bash game-193/dev/art/cine.sh RAW_DIR
python3 -I game-193/dev/art/textures.py
```

The raw paintings are not in the repo. A film shot that cannot play is replaced by its still with a slow camera move.
