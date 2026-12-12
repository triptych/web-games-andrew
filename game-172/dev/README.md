# Chrome Dragon Dice — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-172/dev/simtest.mjs` | Headless, in Node. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, a renderer, storage, `Math.random` or the clock. **dice**: the five solids are closed and convex, opposite faces add up to sides + 1, every face is read when it is up. **physics**: dropped dice settle flat and are read right, walls hold, ten mixed dice never end a roll inside each other, bumpers kick and add pips, wells swallow a die (it pays its best face and leaves the hand), runes multiply, portals warp, a lucky nudge turns a die up. **rules**: combos and Chrome Hoard, the hot streak, every purchase and its cost, trading in on a full tray, trays and enchants, dragonfire, offline earnings, the offering and its blessings, trophies. **determinism**: same seed and inputs → the same game; a save round trip plays on identically; an unknown save version is rejected. **bot**: 8 minutes on `SEEDS` seeds at skill 1 and 0.4 with per-step invariants. **balance** (`SLOW=1`, about 3 minutes): the perfect bot plays 3 hours; asserts the minute it opens each tray and makes its first offering, in bands. `ONLY=purity,dice,physics,rules,determinism,bot,balance`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-172/dev/browsertest.mjs` | Real Chromium + WebGL (SwiftShader). **desktop**: title and back link, New Hoard, Space rolls and pays, a click on the tray throws at that spot, B opens the shop and the game keeps running, a shop button buys, 3 opens Trays, Escape closes the shop and then pauses (the sim stops), the dragon wakes and a click gives dragonfire, Save & Quit → Continue an hour later shows the gold earned away, an offering gives scales, all 35 effect and voice files decode, the music plays from its file. **phones** (touch only, real taps) at 390×844 and 844×390: ROLL and a tap on the tray throw, the tray fits above the bar and moves out from under the shop, controls ≥ 44 px, on screen and not covered, no sideways scroll, the canvas matches the visible viewport, a menu opened by a tap stays open. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-172/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `node game-172/dev/preview.mjs` | The 1200×630 picture for the Garden and share links (`garden/img/games/game-172.jpg`): a rich hoard mid-roll in the Neon Pinball tray. |
| `python3 -I game-172/dev/art/export.py RAW` | Rebuilds `art/` from the raw ElevenLabs renders. See `dev/art/README.md`. |
| `python3 -I game-172/dev/audio/process.py RAW` | Rebuilds `audio/` from the raw ElevenLabs takes. See `dev/audio/README.md`. |

The browser scripts need `playwright` and a static server on port 8172:

```bash
python3 -m http.server 8172          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-172/dev/node_modules
```

No network to unpkg.com? `npm pack three@0.165.0 && tar xzf three-0.165.0.tgz && mv package dev/package` (repo root); the scripts serve three.js from there, or set `THREE_PKG`. Chromium somewhere unusual? Set `PW_CHROMIUM_PATH`.

SwiftShader draws a few frames a second and the loop caps a frame at 0.05 s, so the tests open the game with `&fast=4` and wait on state, never on the clock. Passing tests don't mean the screen shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__cdd`: `G` (the game), `mode`, `seen` (a count of every sim event drained), `view`, `ui`, `audio`, `input`, `start(seed)` (skips the title), `continue()` (loads the save, with offline earnings), `autoplay(on, skill)` (the bot plays the real game, purchases included), `ff(seconds, skill)` (run the sim ahead with the bot), `act(cmd)` (a shop command, as the UI sends it), `throwAt(x, z)` (a throw at a tray spot, or `null` for a random one), `save(at)` (`at` = the time to stamp, for offline tests), `hasSave()`, `layout()`. `&fast=N` runs N× the simulation per frame; it does nothing without `debug=1`.
