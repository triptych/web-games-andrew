# LANTERNFALL models (Meshy)

There are twelve glTF models in `assets/models/`. All were made with **Meshy image-to-3D** (`meshy-cli@0.4.0`) from the
fal reference pictures in `../art/raw/ref_*.png`, which have a plain white background and a three-quarter view.

| Model | In the game |
|---|---|
| `skitter`, `spitter`, `brute`, `ray` | The four creature types: the swarming biter, the acid lobber, the charging tank and the gliding ray |
| `raider`, `heavy` | Corsair scavengers: rifle raiders and the heavy with the grenade launcher |
| `sable` | Captain Sable, the boss of the final drop |
| `survivor` | Stranded passengers at the pods |
| `pod` | Crashed escape pods |
| `dropship` | The landing craft at the landing zone |
| `tempest` | The TEMPEST prototype crate |
| `lantern` | The rescue ship *Lantern* in the orbit view |

Every task used the same settings:

```bash
meshy image-to-3d create --image-url dev/art/raw/ref_<name>.png --model-type smart-topology --target-polycount 6000 \
  --should-texture true --enable-pbr false --texture-resolution 2k --pose-mode auto --target-formats glb \
  --async --operation-id lf177-<name> --workspace dev/meshy --output-schema v1 --format json --no-update-check
```

Smart topology at 6,000 polygons keeps the meshes game-sized from the start. Only the textures (2K PNG, 2–4 MB per
model) needed shrinking. `shrink.py` re-encodes them as 512 px JPEG and rebuilds the GLB's binary chunk, which brings
each model to 180–480 KB, about 4 MB for all twelve.

| File | What |
|---|---|
| `tasks.json` | Meshy task id for each model, so downloads can be fetched again without paying twice |
| `shrink.py` | `raw/<name>.glb` → `assets/models/<name>.glb`, with textures at 512 px JPEG. Needs Pillow |
| `raw/` | Full downloads and thumbnails. Git-ignored |

```bash
cd game-179/dev/meshy && for n in $(python3 -c "import json;print(' '.join(json.load(open('tasks.json'))))"); do python3 -I shrink.py raw/$n.glb ../../assets/models/$n.glb 512; done
```

**Spend:** 12 tasks at 15 credits each, 180 credits in all. The plan allows ten pending tasks at a time, so the
lantern's first submission got a 429 (`NoMorePendingTasks`). It was resubmitted once the queue drained, under
operation id `lf177-lantern2`.

**In the game** (`js/view/models.js`, `MODELS`), each model is:

- scaled so its longest side is `len` metres;
- set on the ground and centred;
- turned by `yaw` to face the way the simulation says it faces. The creatures and people need π; this was checked
  model by model in screenshots.

Until a model loads, or if it fails to, a primitive stand-in in its colour takes its place, so the game plays without
them.
