# Figurines (Meshy)

23 text-to-3D models made with the Meshy CLI 0.4.0: 5 heroes and Vaskhar, and 17 creatures shared by the 26 foe kinds (colour variants tint the same model). Prompts are in [prompts.json](prompts.json); every prompt ends with the same style words: *Hand-painted tabletop fantasy miniature figurine, stylized storybook proportions, clean readable silhouette, single subject, full body, no base, no ground.*

| Step | Command | Cost |
|---|---|---|
| Preview + refine + download | `node game-157/dev/meshy/pipeline.mjs` (resumable: ids in `tasks.json`; the plan queues 10 tasks, so the rest wait for a slot). Refine at 2k, PBR off, texture prompt *hand-painted tabletop miniature paint job, rich warm painterly colours…* | 20 + 10 credits each, 690 in all |
| Retexture | `node game-157/dev/meshy/retexture.mjs`: 14 refines came back in one clay colour. The four heroes were repainted from their own fal portraits (`--image-style-url`), the creatures from a text style (the "ice golem" geometry is a cartoon brute; the retexture makes it glacier ice) | 10 credits each, 140 in all |
| Shrink | `game-157/dev/meshy/shrink.sh [names]`: `@gltf-transform/cli` weld → simplify to ~12k triangles (`--error 0.02`) → resize textures to 512 px → prune. 30–56 MB each → 0.4–0.85 MB (13 MB in all) | — |

Raw downloads (GLBs and thumbnails) stay in `raw/`, out of git. `js/view/models.js` fits each model to stand on the ground, centred, facing +z, at a target height (`FIT`), patches every material with the Hollowed shader (`uHollow`: ash grey with a violet rim, flowing back to colour when a foe is restored), and builds a stand-in from primitives for any model that fails to load. Check them on [../models.html](../models.html) (`node game-157/dev/shot.mjs models.html models`; `?hollow=1` for the Hollowed look).

Known: Kestrel came back younger and more lightly dressed than her portrait, and the wisp is a little flame-haired figure rather than a ball of light.
