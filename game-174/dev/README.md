# Lowlight Courier — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-174/dev/simtest.mjs` | Headless, in Node. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock. **world**: the generator's proof on `WORLDS` seeds (every town reachable, a haven in reach of every place, the Choir behind the last haven, six chapter stops). **rules**: driving, fuel, the ditch, the road itself (bend kinds by biome, no road that folds back near itself, level bridges, sliding wide through a hairpin taken fast, potholes under a wheel or between them, a gate pushed open slowly or rammed, bridge railings, Ivy's tip said once), the gun and its modes, pickups, contacts, the shop, upgrades, side jobs, deliveries and chapters, talks, the tow, towns, the haven floor, the Choir. **story**: every line the sim names exists and has a voice file. **determinism**: same seed and inputs → same game; a save mid-leg plays on identically. **bot**: whole runs at three skills on `SEEDS` seeds, with the balance table and bands. `ONLY=purity,world,rules,story,determinism,bot`, `SEEDS=n`, `WORLDS=n`, `VERBOSE=1`. |
| `node game-174/dev/browsertest.mjs` | Real Chromium. **desktop**: title and back link, New Run, the stop screen (map, roads, tabs), Drive, real keys (↑ gas, → steer, G gun, C camera into the car and back, saved to settings, R up the radio dial to CHOIR FM and the news with subtitles, Ivy held off 104.1 with the “Ivy is calling” alert and R straight back to her, every roadside oddity spawned and a lightning flash, a pothole under a wheel and a gate pushed open with the gas held), pause freezes the road, Save & Quit → Continue restores the leg, the bot drives to the next stop and then plays the whole run to the end card, New Run. **phones** (touch only, real CDP touches) at 390×844, 412×740, 375×553 and 844×390: taps through the stop screen, the touch deck, holding GAS, the stick steers, the gun button, the 🎥 camera button both ways, tapping the radio dial, the “Ivy is calling” alert (≥ 44 px, on screen, a tap tunes back), controls ≥ 44 px and on top where they are tapped (nothing, such as the stick's zone, lying over them), the HUD corner clear of the gauges, no sideways scroll, the canvas matches the visible viewport. **nostorage**: the title's attract drive, and a run with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-174/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `node game-174/dev/poptest.mjs [biome] [weather] [hour] [metres] [frames]` | Looks for scenery popping in: steps the camera along a whole leg 1 m a frame (grain, oddities and enemies off), counts the pixels that jump between frames, and prints the frames that stand out from their neighbours with the frame time. Pass frame numbers (`450,806`) to dump them to `dev/shots/pop-*.png` and see whether it is a pop or just a near thing leaving the picture. Needs the dev server. |
| `game-174/dev/viewtest.html` | The renderer alone, no UI: `?seed=3&secs=20&hour=19&biome=forest&weather=rain&final=1&yard=1&quality=medium`. Plays a bot leg for `secs`, draws one frame and sets `window.__done` with the time it took and the triangle count. Good for checking a biome, the weather or the lighting at a given hour. |

The browser scripts need `playwright` and a static server on port 8174:

```bash
python3 -m http.server 8174          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-174/dev/node_modules
```

The picture is drawn on the CPU into a 2D canvas, so no WebGL is needed and headless Chromium runs it at full speed
(about 2 ms a frame at 60 thousand pixels). The tests still open the game with `&fast=4` and wait on state, never on
the clock. Passing tests don't mean the screen shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__lc`: `G` (the run), `mode` (`title`, `stop`, `drive`, `over`), `attract` (the bot's run behind the title),
`seen` (a count of every sim event drained), `view` (`view.odd` is the roadside oddities: `spawn(kind, { car, L, biome })`, and `boltT = 0` strikes lightning now), `ui`, `audio`, `input`, `tuner` (the radio dial: `st`, `tune(i)`, `next()`, `calling`), `Gm` (the sim module), `start(seed)` (skips
the title), `autoplay(on, skill)` (the bot drives and shops), `act(cmd)` and `travel(to)` (as the stop screen does),
`ff(seconds, { untilStop })` (run the road ahead now; with the bot it plays the stops too, unless `untilStop`),
`save()`, `attractNow()`. `&fast=N` runs N× the simulation per frame; it does nothing without `debug=1`.

## The media

[audio/README.md](audio/README.md) and [art/README.md](art/README.md) list every ElevenLabs prompt and how the files were
processed.
