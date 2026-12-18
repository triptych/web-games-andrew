# LANTERNFALL art (fal)

There are 38 pictures, all made with **fal `fal-ai/nano-banana-2`** at about $0.08 each, roughly $3 in all. Every one was
looked at before it went in.

| Group | Count | Size | Used for |
|---|---|---|---|
| `title`, `planet` | 2 | 2K | Title backdrop; the planet in the orbit view (an equirectangular map, seam blended by `process.py`) |
| `biome_*` | 4 | 1K, 16:9 | Mission cards and briefings: storm plains, ash wastes, volcanic rift, fungal marsh |
| `crew_*`, `varga`, `sable` | 8 | 1K, 1:1 | Crew portraits, Director Varga (the corporation) and Captain Sable (the Corsairs) |
| `survivors` | 1 | 2K | One 4×4 grid, cut into the sixteen survivor faces `surv_00..15` |
| `end_*` | 5 | 1K, 16:9 | One per ending |
| `tex_*` | 6 | 1K → 128 px | Retro surface textures: rock, ash, basalt, fungus, hull and mud. Made seamless and drawn with nearest filtering |
| `ref_*` | 12 | 1K | White-background references for the Meshy image-to-3D models (see `../meshy/README.md`); not shipped |

| File | What |
|---|---|
| `prompts.json` | Three shared styles (`style`, `objectStyle` for model references, `textureStyle`), plus one prompt, aspect and resolution per picture |
| `build_requests.py` | Prints fal `submit_jobs` request items for the named pictures (or all). The style goes in `system_prompt`. Submission keys are `lf177-<name>-v1` |
| `jobs-*.json` | fal request ids of each batch, so results can be read again without resubmitting |
| `fetch.py` | Downloads every URL in `urls.json` into `raw/<name>.png`, skipping ones already there |
| `process.py` | `raw/` → `../../assets/art/`. Portraits at 256 px, faces at 128 px, backdrops at 960×536, title at 1280, planet at 2048×1024 with the seam blended, textures made tileable and cut to 128 px PNG |
| `raw/`, `urls.json` | Full-size downloads and their links. Both are git-ignored |

```bash
cd game-179/dev/art && python3 build_requests.py title planet   # then submit through the fal MCP tools
python3 fetch.py && python3 process.py                          # needs Pillow and numpy
```

The fungus texture came back pale lavender. The marsh biome's vertex tint (`BIOMES.marsh.tint` in `js/sim/data.js`) greens it, rather than
generating it again.
