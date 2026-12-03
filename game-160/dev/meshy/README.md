# Hazelmoor models (Meshy)

Fourteen glTF models in `assets/models/`: the apprentice, Master Orrin, Puck the owl, the five friends, the cauldron, alembic
and moon kiln, and three animals (fox, rabbit, heron). Each was made with Meshy text-to-3D (preview, then refine with a
texture), shrunk to about 12k triangles and 512 px JPEG textures, and is 150–600 KB.

| File | What |
|---|---|
| `prompts.json` | one prompt per model; `pipeline.mjs` adds a shared style line (hand-painted storybook figurine, no base) |
| `pipeline.mjs` | preview → refine → download into `raw/`, resumable through `tasks.json` (the plan queues 10 tasks at a time; a 429 waits) |
| `retexture.mjs` | repaints models whose texture came back as flat clay: the people from their fal portrait (image style reference), the rest from text |
| `shrink.sh` | `raw/<name>.glb` → `assets/models/<name>.glb` with gltf-transform: weld, simplify to `TARGET` triangles (12000), 512 px textures, prune |
| `tasks.json` | Meshy task ids, so a rerun picks up where it stopped |
| `raw/` | full-size downloads, git-ignored |

```bash
node game-160/dev/meshy/pipeline.mjs      # needs the Meshy CLI to be signed in (it runs meshy-cli@0.4.0 through npm exec)
node game-160/dev/meshy/retexture.mjs     # only for the ones that came back untextured
game-160/dev/meshy/shrink.sh orrin puck   # or no names for all of them
node game-160/dev/shot.mjs                # dev/shots/models.png: every model at its in-game height
```

In the game (`js/view/actors.js`) every model is scaled to the height in `CAST`, its feet put on the ground and centred,
and it faces +z. Until it loads, or if it fails, a primitive stand-in in the character's colours takes its place.
