# Hazelmoor — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-160/dev/simtest.mjs` | Headless, in Node (about 1,400 checks, under a minute). **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, three.js, storage, `Math.random` or the clock. **data**: every recipe makes a real item with real ingredients, fits its device and can meet its aspects; hidden recipes have hints; every found item grows somewhere, every made one has a recipe; every taste, trade, heart scene, heirloom, locket scene and rank-trial goal points at something real. **world**: on `SEEDS` seeds, every place is reachable from the tower, every item grows somewhere, every node has ground beside it, both caves run from entrance to far end, the river never runs uphill, the stations stand on open ground, and a seed always builds the same world. **rules**: walking speed and the clock, picking (XP, regrowth, moonpetal only under a full moon at night), the satchel limit and the pantry overflow, grinding, brewing, the alembic's wait and rank lock, experiments that fizzle or discover a hidden recipe, the cave gates (rank and light), spells that wear off overnight, Raincaller, Puck leading you home, friendship (one talk and one gift a day, loved and disliked gifts, heart scenes once each, heirlooms at six hearts, the 8-heart cap without a locket, one sweetheart at a time, friends' bedtimes), errands, rank trials, bed only at home in the evening, dozing off at 2 am, Grubnik's shop. **determinism**: one seed plays three days the same twice; a save round-trips and plays on identically; an unknown save version is refused. **bot**: whole games on 4 seeds where the bot must become a Magus, find a sweetheart, meet everyone and reach the Underglass Grotto, plus a balance table. `ONLY=purity,data,world,rules,determinism,bot`, `SEEDS=n`. |
| `node game-160/dev/browsertest.mjs` | Real Chromium + WebGL (SwiftShader). **desktop**: the title painting, How to Play / Settings / Credits, New Apprenticeship, Orrin's prologue read with Space (his portrait must load), walking with the arrow keys, picking with Space, I/B/J/M panels and their tabs, a craft at the mortar through the stir game, a talk with Pip (portrait), sleep → day 2 → the morning letter, pause, Save & Quit → Continue restores the day and the satchel. **phones** (touch only) at 390×844 and 844×390: no sideways scroll, tapping through the prologue, an action button of at least 44 px on screen, a drag on the stick walks, tapping ✋ picks, the satchel fits the screen with a reachable Close, the pause button. **nostorage**: `localStorage` throws, the game still plays and quits. Fails on any console error, page error, failed request or HTTP 4xx. `ONLY=desktop,portrait,landscape,nostorage`. Screenshots in `dev/shots/bt-*.png`. |
| `node game-160/dev/play.mjs name "js" [waitMs]` | Starts a game with `?debug=1`, runs a snippet in the page (`return` prints a value), screenshots to `dev/shots/name.png`. `W`, `H` set the viewport, `Q=low` the graphics, `TITLE=1` shoots the title, `TOUCH=1` a touch device, `SEED=n` the world. |
| `node game-160/dev/shot.mjs [models.html] [name]` | Screenshots a dev page once it sets `window.__ready`. `models.html` is every Meshy model at its in-game height. |
| `node game-160/dev/scenes.mjs [prefix]` | The same nine views of seed 7 at 10:00 with the HUD hidden (the tower, the great oak, the densest wood, the ford, the cove, Cragside, Pip's garden, a vista and Glimmerdeep), to judge the look before and after a change: `dev/shots/<prefix>-<place>.png`. Prints the frame rate (SwiftShader, so only useful as a comparison). `Q=low`, `ONLY=tower,oak`, `SEED`, `HOUR`. `python3 game-160/dev/sheet.py <prefix>` tiles them into one sheet. |
| `dev/meshy/`, `dev/art/`, `dev/tex/`, `dev/audio/` | How the models, paintings, textures and sounds were made, and how to rebuild `assets/`. |

## Serving

The browser scripts serve the repo **from disk** through Playwright routing at `http://hazelmoor.local`, so no HTTP server is
needed. Set `BASE=http://localhost:8160` to test a real server instead (`python3 -m http.server 8160` at the repo root). When
unpkg.com is unreachable, three.js is served from `dev/package` (repo root) or `THREE_PKG`:

```bash
npm pack three@0.165.0 && tar xzf three-0.165.0.tgz && mv package dev/package
```

The scripts need `playwright`: `mkdir -p game-160/dev/node_modules && ln -s "$(npm root -g)/playwright" game-160/dev/node_modules/playwright`.

SwiftShader draws a few frames a second, so tests open the game with `&fast=4` and wait on state, never on the clock.
Passing tests don't mean the screen looks right: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__hz`: `G` (the live game), `mode` (`title` / `play` / `paused`), `seen` (a count of every sim event drained), `view`,
`ui` (`ui.stack` is the open screens), `panels` (`panels.kind`), `flows`, `talk`, `audio`, `input`, `start(seed)` (skips the
title), `autoplay(on)` (the bot walks, picks and crafts through the real loop), `ff(seconds)` (the bot runs the sim ahead with
no animation), `act(cmd)` (a command as the UI sends it, e.g. `{ t: 'craft', recipe: 'lavdust' }`), `save()`, `hasSave`,
`quality`, `goal` (the guide's next goal), `walkToGoal()`, `tap(clientX, clientY)` (a click on the world). URL: `&fast=N` runs N× the simulation per frame, `&q=low|high` the graphics level.

The sim modules can be imported in a page (`await import('./js/sim/game.js')`): they are the same instances the game uses, so a
test can call `addItem(__hz.G, 'lavender', 1, 2)` or move `__hz.G.player` and the next frame shows it.
