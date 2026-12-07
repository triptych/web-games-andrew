# Models

Nine low-poly parts made with the Meshy CLI (0.4.0): belt, crucible, fork, sieve, bridge, condenser, prism, source and altar.

How they were made (one text prompt each, in a shared "stylized hand-painted cozy fantasy game prop, chunky rounded shapes, low poly, single object centered, sits flat on the ground" style):

1. `meshy text-to-3d create --mode preview` → `refine` (textured)
2. `meshy remesh create --topology triangle --target-polycount 4000` (belt: 2000), GLB
3. A small Pillow script keeps the geometry, downsizes the base-colour texture to a 512 px JPEG, drops the normal map and tangents, and rewrites the GLB (about 150–300 KB each).

The view (`js/view/view.js`) measures each GLB, scales it to its cell and draws direction arrows itself. If a model fails to load, a plain box stands in.
