# Mad Lab Mash-Up — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-183/dev/simtest.mjs` | Headless, in Node. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, a renderer, storage, `Math.random` or the clock. **rules**: the starter crate, slots and stitching, moving parts between slabs, levelling, scrapping, traits by tier, readiness, expeditions, ZAP! and its cooldown, hits and pops, harvesting, unlocking, losing, retreating, quests (and that none points at a locked area). **determinism**: same seed and commands → same game; a save round trip plays on identically; a save made mid-battle loads into the lab. **bot**: the bot plays the whole game (to Count Cuddlefang) on `SEEDS` seeds at two skills with per-step invariants and prints the balance table. `ONLY=purity,rules,determinism,bot`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-183/dev/browsertest.mjs` | Real Chromium. **desktop**: title and back link, New Game, the talk box by real Space presses, stitching by real clicks (slot → part → Stitch on, and the double-click), key 2, E opens the map, the map's pinned foot at 390×664 with 2000 px of filler, Go!, real Space ZAPs, Escape pauses and freezes the battle, Space on Resume, the result screen, Save & Quit → Continue, Settings above Pause, Escape with a slider focused. **phones** (touch only) at 390×844 and 844×390: taps through the talk, stitching, the map, ZAP!, pause, Run and results; every control ≥ 44 px, on screen and not covered (`elementFromPoint`); no sideways scroll; the canvas matches the visible viewport. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-183/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `node game-183/dev/shot-gallery.mjs` | Screenshots [gallery.html](gallery.html): every family's full monster and every part alone on a neutral background (`gallery.png`), and a dozen random mash-ups (`gallery-mix.png`). Judge the parts here, not in battle. |
| `node game-183/dev/preview.mjs` | The 1200×630 share picture: a hand-stitched mixed squad mid-fight in the graveyard. Copy `dev/shots/preview.jpg` to `garden/img/games/game-183.jpg`. |
| `node game-183/dev/make-icon.mjs` | Screenshots [icon.html](icon.html) (the icon, painted in code) to `/tmp/game-183-icon/game-183.png` for `ONLY=game-183 python3 dev/make-icons.py --src /tmp/game-183-icon`. `AVATAR=1` does Ivy's Pocket Garden portrait ([avatar.html](avatar.html)) for `make-avatars.py`; `AVATAR=sprite` her Lounge turnaround ([sprite.html](sprite.html)) for `make-sprites.py`. These are code-painted stand-ins until ElevenLabs paintings replace them. |

The browser scripts need `playwright` and a static server on port 8183:

```bash
python3 -m http.server 8183          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-183/dev/node_modules
```

Chromium somewhere unusual? Set `PW_CHROMIUM_PATH` (e.g. `/usr/bin/google-chrome`).

SwiftShader draws a few frames a second and the loop caps a frame at 0.05 s, so the tests open the game with `&fast=4` and wait on state, never on the clock. Passing tests don't mean the screen shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__mlm`: `G` (the game), `mode` (title | play), `screen` (the top screen), `seen` (a count of every sim event drained), `view`, `ui`, `audio`, `input`, `start(seed)` (skips the title), `send(cmd)` (a lab command, as the buttons send it), `autoplay(on, { skill })` (the bot plays the real game, menus and all), `ff(seconds)` (the bot plays that many seconds of battle at once and finishes the expedition in progress, leaving you in the lab), `talkAll()` (skips queued dialogue), `save()`, `hasSave()`. `&fast=N` runs N× the battle simulation per frame; it does nothing without `debug=1`.

## Generated media

[art/README.md](art/README.md) and [audio/README.md](audio/README.md) hold the ElevenLabs plan: the asset list, the prompts written from the game's data, and how each file plugs in.
