# HOTSLICE HIGHWAY: dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-156/dev/simtest.mjs` | Headless, in Node. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, a renderer, storage, `Math.random` or the clock. **rules**: steering, ollie and tricks, crashes, throwing, deliveries, perfects, streaks, fire, ramps, oil, pickups, bosses, clearing and winning. **determinism**: same seed and inputs, same game; a save round trip mid-run and mid-boss plays on identically. **levels**: no road row is walled off with tall obstacles, stacks and houses appear. **bot**: a good and a reckless bot play every district on `SEEDS` seeds with per-step invariants and a balance table. **story**: every district has its cards. `ONLY=purity,rules,determinism,levels,bot,story`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-156/dev/browsertest.mjs` | Real Chromium + WebGL (SwiftShader). **desktop**: title and back link, the six models and eight effects load, the music plays, Start Delivery, the story card, real keys steer, throw and ollie, pause freezes the sim, Space presses the focused Resume, Escape closes Settings with a slider focused, Save & Quit then Continue, the boss fight, the clear card, the next district, game over and Retry, the ending. **phones** (touch only, real CDP touches) at 390x844 and 844x390: taps through the menus, the touch deck, the stick steers, THROW and OLLIE work, controls are 44 px and uncovered, the dialog button never scrolls away. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=countdown,desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-156/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. Wait for the models first: `await new Promise(r=>setTimeout(r,4000))`. |
| `game-156/dev/models.html` | A neutral page that shows the six Meshy models (or `?stand=1` the stand-ins) with an arrow for +z, `?yaw=` to turn them. Judge a model here before judging it under the game's light. |
| `node game-156/dev/preview.mjs` | Sets up a boss fight and writes the 1200x630 picture for the Garden (`garden/img/games/game-156.jpg`). |

The browser scripts need `playwright` and a static server on port 8156:

```bash
python3 -m http.server 8156          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-156/dev/node_modules
```

SwiftShader draws a few frames a second and the loop caps a frame at 0.05 s of game time. The browser test therefore runs at normal speed (`&fast=1`) while it presses keys and taps buttons (a doorstep must still be in range when the press arrives) and calls `__hh.setFast(8)` only while the bot plays a boss fight. Wait on state, never on the clock.

No network to unpkg.com? `npm pack three@0.165.0 && tar xzf three-0.165.0.tgz && mv package dev/package` (repo root); the scripts serve three.js from there, or set `THREE_PKG`. Chromium somewhere unusual? Set `PW_CHROMIUM_PATH`.



## Debug hooks (`?debug=1`)

`window.__hh`: `G` (the game), `mode` (title | story | play | result | over), `meta` (saved progress), `seen` (a count of every sim event drained), `view`, `ui`, `audio`, `input`, `models`, `start(seed, district)` (skips the title and the story), `autoplay(on, skill)` (the bot plays the real game), `ff(seconds, skill)` (run the sim ahead with the bot), `warp(dist)` (jump along the road, e.g. to the boss), `countdown` (seconds of get-ready left; the harnesses skip it unless `&count=1`), `startDistrict(i)`, `setFast(n)`, `save()`, `hasSave()`. `&fast=N` runs N times the simulation per frame; it does nothing without `debug=1`.

## Making the media

- `dev/meshy/README.md`: the six models, their prompts and how they were shrunk.
- `dev/audio/README.md`: the music and effects and their prompts.
- `dev/art/README.md`: the key art and the portraits.
