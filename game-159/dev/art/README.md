# Art (fal)

Seven paintings from `fal-ai/nano-banana-2` (webp, 2K for the title, 1K for the rest). All share one system prompt so they read
as one poster set:

> 1980s arcade cabinet artwork, airbrushed retro sci-fi illustration, synthwave, neon magenta cyan and yellow on deep
> black-purple, glowing vector grid, chrome highlights, lens flares. Absolutely no text, no letters, no logos, no UI.

| File | Aspect | Prompt |
|---|---|---|
| `title.webp` | 16:9 | Arcade cabinet marquee art: a gigantic chrome-and-neon segmented space centipede coiling across a night sky above a glowing magenta wireframe grid horizon, a tiny cyan starfighter below it firing a beam, tower turrets glowing on the grid, hot magenta, electric cyan and yellow on black, dramatic 1984 airbrush poster composition, wide. |
| `bg.webp` | 9:16 | Tall portrait backdrop for a space shooter: a deep purple-black sky full of stars, a huge striped neon sunset (magenta to yellow) sitting on the horizon behind a distant dark city skyline silhouette, a glowing cyan perspective grid plane receding toward the horizon at the bottom. Calm, uncluttered centre, dark enough to put gameplay on top. |
| `teaser-towers.webp` | 3:4 | Teaser poster panel: six different glowing neon laser turrets (blaster, railgun, scatter cannon, cryo emitter, tesla coil, mortar) standing on a glowing grid, all firing at once into a swarm of neon insects, explosions of magenta and cyan sparks, dynamic low angle. |
| `teaser-boss.webp` | 3:4 | Teaser poster panel: the colossal armoured MEGA-CENTIPEDE boss, a fifty-segment chrome and red neon beast with glowing compound eyes and razor mandibles, bursting down through a shattering neon city sky toward the viewer, a tiny starfighter facing it. |
| `teaser-bugs.webp` | 3:4 | Teaser poster panel: a bestiary lineup of neon arcade insects on a dark grid: a flea, a spider with glowing legs, and a scorpion with a violet stinger, plus glowing mushrooms, each lit like a collectible arcade character. |
| `avatar.webp` | 1:1 | Square portrait of a cool 1984 arcade operator character: a friendly woman with big teased hair and neon pink sunglasses, a bomber jacket with star patches, holding a handful of arcade tokens, grinning, standing in front of glowing cabinets. Bust shot, centred. |

(A game-over painting was generated too; it was not used, so it is not in `assets/`.)

`dev/art/raw/` holds the originals (up to 2K). `assets/art/` is the same set resized to ≤1600 px at webp quality 82:

```bash
python3 - <<'PY'
from PIL import Image; import glob, os
for f in glob.glob('game-159/dev/art/raw/*.webp'):
    im = Image.open(f); im.thumbnail((1600, 1600)); im.save('game-159/assets/art/' + os.path.basename(f), quality=82)
PY
```
