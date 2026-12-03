# Hazelmoor models (Meshy)

Fourteen glTF models in `assets/models/`: the apprentice, Master Orrin, Puck the owl, the five friends, the cauldron, alembic
and moon kiln, and three animals (fox, rabbit, heron). Each was made with Meshy text-to-3D (preview, then refine with a
texture), shrunk to about 12k triangles and 512 px JPEG textures, and is 150–600 KB.

The seven people (the apprentice, Orrin and the five friends) are **rigged**: Meshy auto-rigging on the game-size model
gives a 24-bone skeleton with walking and running clips, and an idle comes from Meshy's animation library (action 11,
"Idle 1"). Puck, the animals and the devices aren't humanoid, so they keep the procedural bob in `actors.js`.

| File | What |
|---|---|
| `prompts.json` | one prompt per model; `pipeline.mjs` adds a shared style line (hand-painted storybook figurine, no base) |
| `pipeline.mjs` | preview → refine → download into `raw/`, resumable through `tasks.json` (the plan queues 10 tasks at a time; a 429 waits) |
| `retexture.mjs` | repaints models whose texture came back as flat clay: the people from their fal portrait (image style reference), the rest from text |
| `shrink.sh` | `raw/<name>.glb` → `assets/models/<name>.glb` with gltf-transform: weld, simplify to `TARGET` triangles (12000), 512 px textures, prune |
| `rig.mjs` | rigs the seven people from `assets/models/<name>.glb` (sent as a local file) and makes an idle each; resumable through `raw/rig-state.json`. Writes `assets/models/<name>.glb` (skinned) and `<name>-idle/-walk/-run.glb` |
| `clip.py` | strips a Meshy animation GLB to its skeleton and keyframes (1 MB to about 60 KB); from game-147 |
| `pack-rigged.sh` | weld, quantize and prune a rigged model: about 1 MB to 450 KB, skin intact |
| `tasks.json` | Meshy task ids, so a rerun picks up where it stopped |
| `raw/` | full-size downloads, git-ignored |

```bash
node game-160/dev/meshy/pipeline.mjs      # needs the Meshy CLI to be signed in (it runs meshy-cli@0.4.0 through npm exec)
node game-160/dev/meshy/retexture.mjs     # only for the ones that came back untextured
game-160/dev/meshy/shrink.sh orrin puck   # or no names for all of them
node game-160/dev/shot.mjs                # dev/shots/models.png: every model at its in-game height
node game-160/dev/meshy/rig.mjs           # rig the people + idle clips (ONLY=pip,orrin; TAG=v2 for a redo)
game-160/dev/meshy/pack-rigged.sh         # then pack the rigged models
node game-160/dev/shot.mjs "models.html?only=apprentice,orrin,pip&anim=walk&t=0.45&still" rig-walk
```

Rigging cost 5 credits a character and each idle 3 (56 credits for the seven), and every one rigged first time, even
with long robes, a leafy dress and a backpack. Long robes bend with the legs (the apprentice's splits a little at the
hips, Orrin's staff bends with his stride); at the game's camera distance it reads as cloth moving.

In the game (`js/view/actors.js`) every model is scaled to the height in `CAST`, its feet put on the ground and centred,
and it faces +z. Until it loads, or if it fails, a primitive stand-in in the character's colours takes its place. A
model marked `rig: true` is cloned with `SkeletonUtils`, and an `AnimationMixer` crossfades idle, walk and run by speed
(run above 7 units/s, the apprentice's jog); short characters step faster. The clips bind by bone name, and the Hips'
x and z are held at their first frame so the game, not the clip, decides where a character stands.
