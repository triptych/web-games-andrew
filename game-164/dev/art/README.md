# StoryCrafter — the art (fal)

Every picture in `../../art/` was painted by `google/nano-banana-2.1` on fal on 2026-12-07, at 1K (the game is sized
for desktop; stickers show at about 200 px), one take each, from prompts written out of the game's own data.

```bash
node game-164/dev/art/prompts.mjs stickers > requests.json   # or scenes, or all; optional id,id,... filter
node game-164/dev/art/grab.mjs RESULT.txt                    # a saved fal wait_for_jobs result -> raw/<name>.png|jpeg
python3 -I game-164/dev/art/export.py [name ...]             # raw/ -> ../../art/*.webp (Pillow + numpy)
```

## What was made

| Set | Count | Size | Notes |
|---|---|---|---|
| Stickers `el-<id>.webp` | 266 | ≤256 px, transparent | 68 sheets of four (2x2, 1:1 PNG) on a flat key colour |
| Tale backdrops `tale-<id>.webp` | 32 | 1280×714 | 16:9 JPEG, an open stage area across the lower middle |
| Villages `village-<id>.webp` | 7 | 960×720 | 4:3 JPEG |
| `map`, `cover`, `leather` | 3 | | the kingdom map, the title picture, the book's binding |

About 9.8 MB in all. 112 jobs at roughly 8 cents each.

## Sticker sheets

`prompts.mjs` puts every Element's `art` text into a sheet of four, one per quarter, each with a white die-cut sticker
outline, on a key colour its description is unlikely to contain: magenta, else green, else blue (`keyFor`). Changing an
Element's `art` can move it to another key group and renumber the sheets after it; `sheets.json` records which ids each
generated sheet holds, and `export.py` reads that, not the current prompts.

`export.py` cuts each quarter (inset 6 px from the middle lines), measures the key from the quarter's border, flood-fills
it away from the edge, clears enclosed holes that are almost exactly the key (a needle's eye, a ring), keeps the largest
blob, un-mixes the key out of a 3 px fringe (so the white outline stays white), trims and writes WebP. Backdrops that came
with a painted white margin are cropped and scaled back to size.

## Declined and changed

- `sheet-magenta-05` and `sheet-magenta-50` were declined by the safety filter. Two characters' designs were too close to
  famous film versions; their `art` text was rewritten as original designs (a kind princess in a deep red hooded cloak
  with a songbird; a shaggy ram-horned beast in a mustard waistcoat) and the sheets regenerated. The sea witch was made
  original before it was sent.
- `paper` (a plain watercolour-paper texture) was declined, oddly. The page paper is drawn in CSS instead.

`raw/` (the original downloads, ~110 MB) is not in git. `jobs.tsv` maps every fal request id to its name and
`urls.tsv` lists the result URLs.

## 1.1: the new books

`node game-164/dev/art/prompts.mjs new` builds requests only for pictures that `art/` lacks: sticker sheets grouped
by book and key colour (`sheet-<book>-<key>-NN`), the new tale backdrops and places, the four new books' maps
(`map-stars`, `map-monsters`, `map-pirates`, `map-multiverse`, with each place drawn where its `x`, `y` put it) and a
cover for every book (`cover-<book>`, 640 px wide, for the library shelf). Every prompt gets a one-line genre note
(`GENRE` in `prompts.mjs`) so each book keeps its own flavour inside the shared painted style. The 163 requests are
already appended to `sheets.json` and `scenes.json`.

Status: fal ran out of credits after the first 16 sheets, so 63 new stickers are painted (every new Fablemere
sticker and 44 of Starlight's). The other 147 requests are still to run: submit them in groups of 16 with the
`sc164-<name>` submission keys, record `name<TAB>request_id` in `jobs.tsv`, then `grab.mjs` and `export.py` as above.
Until then the game shows a badge in the book's colour with the sticker's name, and paper or cloth colours for a
missing scene, place, map or cover; `dev/browsertest.mjs` lists the unpainted pictures instead of failing on them.
