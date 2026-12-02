# EBBTIDE — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-157/dev/simtest.mjs` | Headless, in Node (≈990 checks, ~20 s). **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, a renderer, storage, `Math.random` or the clock; the bot never reads a foe's hidden weaknesses. **data**: every link two-way; every encounter, scene, voice file, backdrop, ending painting, portrait and model exists; every node reachable; every spell and relic has a memory. **battle**: Shells, weaknesses revealed by hits, two-hit spells, Breaks (a lost turn, double damage, the Shell back), Embers and boosts, MP, wind-ups cancelled by a Break, Kestrel's brand and the Ring, Resolve, Let Go. **journey**: the prologue, the first Ebb at 90, relics only to keepers who have joined, camp moments, kindnesses, heart scenes, villages, chapter ends, `reopen`, a scene choice's bond, and a whole game where the level never rises and ends at 0 holding nothing. **determinism**: same seed, same game; save round trips mid-battle, mid-scene, at camp and at an Ebb. **bot**: whole games on `SEEDS` seeds × four policies (wise/foolish release, skill 1/0.45/0.7) with per-step invariants, the balance table and its bands, and every ending reached by spending camp time on that companion. `ONLY=purity,data,battle,journey,determinism,bot`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-157/dev/browsertest.mjs` | Real Chromium + WebGL (SwiftShader). **desktop**: the title, New Journey, Space through the dialogue, Skip, Enter on the focused command, Escape/Resume, E for an Ember, the victory screen, the first Ebb (locked relics, Let it go, the memory card), a real click on a travel option and the walk, the journal (J, Escape), a camp moment, a village restoration, Save & Quit → Continue, Let Go in the last battle, the credits over the ending painting, music playing. **phones** (touch only) at 390×844 and 844×390: taps through the title, dialogue and battle, every battle and road button ≥44 px, on screen and on top (`elementFromPoint`), ❚❚, the Ebb's button, no sideways scroll, the canvas matches the visible viewport. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-157/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. `Q='&fast=10&q=low'` adds URL parameters. |
| `node game-157/dev/shot.mjs models.html models` | Screenshots a dev page once it sets `window.__ready`: `models.html` is every figurine on neutral grey (`?hollow=1` shows them Hollowed). |
| `node game-157/dev/preview.mjs` | The 1200×630 preview for the Garden (`garden/img/games/game-157.jpg`): the road in chapter I. |
| `node game-157/dev/meshy/pipeline.mjs`, `retexture.mjs`, `shrink.sh` | Rebuild the figurines: see [meshy/README.md](meshy/README.md). |
| `python3 game-157/dev/art/export.py` | Rebuild `assets/art` from the raw fal paintings: see [art/README.md](art/README.md). |
| `python3 game-157/dev/audio/process.py` | Rebuild `assets/audio` from the raw ElevenLabs downloads: see [audio/README.md](audio/README.md). |

The browser scripts need `playwright` and a static server on port 8157:

```bash
python3 -m http.server 8157          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-157/dev/node_modules
```

No network to unpkg.com? `npm pack three@0.165.0 && tar xzf three-0.165.0.tgz && mv package dev/package` (repo root); the scripts serve three.js from there, or set `THREE_PKG`.

SwiftShader draws a few frames a second, so the tests open the game with `&fast=6&q=low` (animations six times faster, no post chain) and wait on state, never on the clock. `__eb.ff(n, pred)` runs the sim ahead with the bot and skips the animation; `__eb.autoplay(true)` has the bot play through the real UI's `send()` with all the animation on, which is the run that found the frozen-walk bug. Passing tests don't mean the screen shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__eb`: `G` (the game), `mode` (title/play), `busy` (the presentation gate), `showing` (world/battle), `seen` (a count of every sim event drained), `ui`, `audio`, `world`, `battleView`, `stage`, `models`, `dialogue`, `battleUI`, `start(seed)` (skips the title), `send(cmd)` (a command as the UI sends it), `autoplay(on, opts)` (the bot plays through the UI), `ff(n, pred)` (the bot runs the sim ahead, no animation), `botCommand()`, `save()`, `hasSave()`. `&fast=N` speeds every animation N×; `&q=low` starts with graphics on low.
