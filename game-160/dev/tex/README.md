# Hazelmoor textures (fal)

The painted surfaces in `assets/tex/` (v1.3.0). Each was painted by fal (`fal-ai/nano-banana-2`, 1K, prompt *"Seamless
tileable texture of …, hand-painted stylized game texture, cozy storybook gouache, even flat lighting …"*) and made
seamless and small here. The raw 1K PNGs live in `raw/` and stay out of git; `urls.txt` lists where each came from.

| File | What | Used by |
|---|---|---|
| `grass.jpg`, `forest.jpg`, `dirt.jpg`, `sand.jpg`, `rock.jpg` | ground layers, in colour (512 px) | the terrain splat shader |
| `detail-a.jpg` | grey detail: R bark, G leaves, B wood planks (4:4:4, so the channels don't bleed) | `part({ m })` in look.js |
| `detail-b.jpg` | grey detail: R fieldstone, G slate shingles, B rock | 〃 |

Re-making them:

```bash
dev/tex/fetch.sh            # download anything in urls.txt that isn't in raw/ yet
python3 dev/tex/make.py     # raw/*.png → assets/tex/*.jpg
```

`make.py` hides each seam by cross-fading a 96 px band of every edge with the far side and dropping the overlap, takes a
little saturation off the ground layers so they sit with the models, and turns the model textures into detail maps
centred on 0.5 (the shader multiplies a model's vertex colour by twice the detail, so the palette stays in the code).

How they are drawn is in [js/view/paint.js](../../js/view/paint.js): world-space UVs (triplanar on models and cliffs),
a second rotated sample of grass, sand and dirt so the tiling doesn't show, and blend edges made ragged by noise. Each
texture starts as a 64 px noise canvas made in code and is swapped for the JPEG when it loads, so a missing file only
makes the valley plainer.
