# Models (Meshy)

Thirteen models, text-to-3D through the Meshy CLI (`meshy-cli@0.4.0`): `ship`, `head`, `body`, `mushroom`, `flea`, `spider`,
`scorpion` and six towers `t-blaster`, `t-rail`, `t-scatter`, `t-cryo`, `t-arc`, `t-mortar`.

- `prompts.json` — the prompt for each, all sharing the STYLE and TEXTURE strings in `pipeline.mjs` (glossy neon plastic and
  polished chrome, hot magenta / electric cyan / yellow, 1980s arcade cabinet paint job).
- `pipeline.mjs` — resumable: preview → refine (texture) → download to `raw/<name>.glb`; state in `tasks.json`.
  Run: `node game-159/dev/meshy/pipeline.mjs` (needs `meshy auth login --device` first).
- `shrink.sh` — raw output is 300k–1.3M triangles with 2K textures; this welds, simplifies to ~12k triangles (`TARGET=2500`
  for the instanced `body`/`mushroom`), resizes textures to 512 px and writes `assets/models/<name>.glb` (~0.5 MB each,
  6 MB in all). Needs `npx @gltf-transform/cli`.
- `retexture.mjs` — re-run the texture stage on a model that came back clay-coloured.
- `raw/` is git-ignored (≈300 MB). `node game-159/dev/models.html` through a static server (see `../README.md`) shows every
  model next to the primitive stand-in logic; `models.js` in `js/view/` fixes each one's size and facing (`FIT`).

Credits used: about 390 for the whole set.
