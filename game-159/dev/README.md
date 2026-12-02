# NEON MEGAPEDE '84 — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-159/dev/simtest.mjs` | Headless, in Node (~300 checks, a few seconds). **purity**: `js/sim/`, `js/rng.js`, `js/config.js` never touch the DOM, a renderer, storage, `Math.random` or the clock. **data**: every tower has stats, every model, painting and sound the game loads exists, 40 wave specs. **rules**: segment turning, body following, the wall, the player-zone bounce, poison dives, splitting, mushrooms, scoring and combo, each of the six towers hitting something in range (and not out of it), Cryo slow, Arc jumps, a walking centipede wrecking a tower, repair at half price, death, respawn, game over, shield, smart bomb, wave clear → perk draft → next wave, boss waves, extra life. **determinism**: same seed same game; a save mid-run resumes to exactly the same place; bad saves are rejected. **bot**: whole games on `SEEDS` seeds × three skill levels with per-step invariants and a balance table. `ONLY=purity,data,rules,determinism,bot`, `SEEDS=n`. |
| `node game-159/dev/browsertest.mjs` | Real Chromium + WebGL (SwiftShader). **desktop**: the attract loop, coin-up (Enter, Enter), building with keys, a real click on a pad, the dock's Upgrade, Space for a bomb, pause, the perk draft (Next Wave locked until a pick), Save & Quit → Continue, the bot playing through the real UI, Game Over → initials typed on the keyboard → the table → Play Again. **phones** (touch only) at 390×844 and 844×390: tap to coin and start, finger-sized buttons that are on top, a tap on a pad, a drag that flies the ship, the draft, no sideways scroll, canvas = visible viewport. **nostorage**: `localStorage` throws. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-159/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. `Q='&fast=4&q=low'` adds URL parameters, `DSF=2` renders at 2× pixel ratio. |
| `node game-159/dev/shot.mjs models.html models` | Screenshots a dev page once it sets `window.__ready`: `models.html` is every model on the game's lights, with an arrow showing which way is "up the screen". |
| `node game-159/dev/preview.mjs` | The 1200×630 preview for the Garden (`garden/img/games/game-159.jpg`). |
| `dev/meshy/`, `dev/art/`, `dev/audio/` | How the models, paintings and sounds were made, and how to rebuild `assets/`. |

The browser scripts need `playwright` and a static server on port 8159:

```bash
python3 -m http.server 8159          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-159/dev/node_modules
```

No network to unpkg.com? `npm pack three@0.165.0 && tar xzf three-0.165.0.tgz && mv package dev/package` (repo root); the scripts
serve three.js from there, or set `THREE_PKG`.

SwiftShader draws a few frames a second, so the tests open the game with `&fast=4&q=low` (simulation four times faster per frame,
no post chain) and wait on state, never on the clock. Passing tests don't mean the screen shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__nm`: `G` (the game, or the attract demo), `app` (mode, credits, selected pad…), `seen` (a count of every sim event
drained), `stage`, `arena`, `ui`, `audio`, `input`, `models`, `start(seed)` (skips the title), `autoplay(on)` (the bot plays
through the real input path), `ff(seconds, until)` (the bot runs the sim ahead, no animation), `cmd(c)` (a command as the UI sends
it), `credits()`. `&fast=N` runs N× the simulation per frame; `&q=low` starts with graphics on low.
