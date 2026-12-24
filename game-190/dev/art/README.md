# Starfallow: the pictures

57 paintings by fal (`google/nano-banana-3/edit`, about $4), all with one key picture as the style reference, cut into the 321 sprites and the flat pictures the game loads.

- `prompts.json`: every request, in the order it was sent.
- `urls.txt`: where the results are. `fetch.sh urls.txt RAWDIR` downloads them (fal deletes files after a while; the raw paintings are not in the repo).
- `export.py`: cuts the sheets, removes the backgrounds, makes the ground textures seamless and writes `art/**/*.webp` and `js/view/sprites.js` (each sprite's width, height and foot).

```bash
sh game-190/dev/art/fetch.sh game-190/dev/art/urls.txt RAWDIR
python3 -I game-190/dev/art/export.py RAWDIR
```

A picture that is missing or still loading is drawn as a simple shape, so the game never waits for one.
