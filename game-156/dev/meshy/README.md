# Models (Meshy)

Six text-to-3D models, made with the Meshy CLI 0.4.0 (`text-to-3d` preview, then refine at 2k with PBR off and a
"flat saturated retro arcade colors" texture prompt). Style words on every prompt: *stylized chunky low-poly 1990s arcade
game asset, bold saturated colors, clean readable silhouette, single object, no ground*.

| File | Prompt (shortened) |
|---|---|
| `hero.glb` | teenage pizza courier crouching on a rocket-powered skateboard, red cap backwards, yellow jacket, big insulated backpack |
| `van.glb` | menacing oversized delivery van shaped like a giant anchovy with angry eyes and a toothy grille, dark teal (the bosses) |
| `car.glb` | retro 1990s compact hatchback, pastel teal with a pink stripe (cars and, stretched, trucks) |
| `house.glb` | small colourful suburban house with a glowing yellow front door, porch, mailbox, steep orange roof |
| `pizza.glb` | square cardboard pizza delivery box, red and white with a pizza slice logo (the thrown pizza and the pickups) |
| `hazard.glb` | orange traffic cone stacked on a dented green trash can (cones and barrels) |

Meshy returns 300k to 800k triangles and a 2048 px texture (30 to 45 MB each). They were shrunk with
`@gltf-transform/cli`: `weld`, `simplify --ratio R --error 0.05` (R about 0.006 to 0.05, leaving about 4k to 10k
triangles), `resize --width 256 --height 256` and `prune`. The raw downloads are kept out of git (`dev/meshy/raw/`).
The house's first refine failed with a server error and was retried once. The van and the house were then **retextured** (`retexture` from their refined task, `--enable-original-uv true`, a new text style prompt) because the first texture pass turned the van purple and the house maroon: "dark teal painted metal delivery van with rust-orange racing stripes, bright yellow headlights, silver anchovy-scale pattern" and "cheerful pastel butter-yellow suburban house with a bright orange roof, white trim, glowing warm yellow front door". The vehicles came back drawn side-on (nose toward -x), so `FIT` in `js/view/models.js` turns them by a quarter turn. `js/view/models.js` centres each model on
the ground, scales it to a target height and turns it so +z is the front; every kind has a procedural stand-in.
The task ids are in `tasks.json` (the CLI's per-task JSON dumps hold expiring download links, so they are not kept).
