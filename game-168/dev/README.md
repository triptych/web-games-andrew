# Broadside Bay — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-168/dev/simtest.mjs` | Headless, in Node. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, a canvas, storage, `Math.random` or the clock, and import nothing from the front end. **data**: every crew, foe, map, perk, trinket and event table is complete, and every sprite, icon and picture it names exists in `art/`. **maps**: every lane starts on the field's edge, keeps to its own terrain, steps one tile at a time and ends on the hoard; every map has open water and open sand beside its lanes. **rules**: placing and moving crew (ships on water, land crew on sand, never on a lane), waves and the early-call bonus, leaks, kills, gold, armor, splash, slows, experience, level-ups and perks (Stalwart included), charm and the Shanty Singer, KO and revival, every foe's and boss's special. **voyage**: the chart, rewards, ports, events, treasure, the act change and the end of the voyage. **determinism**: the same seed and commands give the same voyage; a save made mid-battle plays on identically; an unknown save version is refused. **bot**: whole voyages on `SEEDS` seeds (default 8) with invariants checked every step, and the balance table (a careful captain must win at least 40%). `ONLY=purity,data,maps,rules,voyage,determinism,bot`, `VERBOSE=1`. |
| `node game-168/dev/browsertest.mjs` | Real Chromium. **desktop**: title and back link → New Voyage → the chart → a battle; the first sailor is selected, and a real mouse click on a legal tile places them; 1 selects, Escape deselects, then Escape pauses and the battle stops (and the HUD under the sheet does nothing). Resume → Set Sail! calls a wave, F speeds up → Save & Quit → Continue restores the battle → the bot plays out the whole voyage → the end sheet → New Voyage. **phones** (touch only, real CDP touches) at 390×844, 844×390 and 780×300 (an iPhone on its side behind Safari's bars): taps through the menus into a battle, a tap on a legal tile places a sailor, the HUD and dock controls are ≥ 44 px and on screen, the field is clear of both, no sideways scroll, the canvas matches the visible viewport, and ❚❚ pauses and stays paused after the finger lifts. On its side the field takes at least 90% of the height and its tiles are at least 1.3× the upright ones. **nostorage**: boots and fights with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-168/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value) and saves a screenshot to `dev/shots/name.png`. |

The browser scripts need `playwright` and a static server at the repo root:

```bash
python3 -m http.server 8168
```

`BASE` points them at another server.

## Debug hooks (`?debug=1`)

`window.__bb` has:

- **State:** `G` (the live voyage), `mode` (`title` or `play`), `screen` (`title`, `chart`, `battle`, `end`,
  `reward`, `port`, `event`, `treasure`, `over`), `sel` (the selected sailor), and `seen` (a count of every sim
  event drained).
- **Modules:** `view`, `ui`, `audio`, `input`.
- **Calls:**
  - `start(seed)` starts a new voyage on the chart.
  - `act(cmd)` sends any sim command, e.g. `{ type: 'go', i: 0 }`, `{ type: 'place', uid, x, y }` or
    `{ type: 'wave' }`, and returns the error string or null.
  - `select(uid)` selects a sailor; `tap(x, y)` taps a tile as a finger would.
  - `ff(seconds)` runs the battle ahead synchronously with the bot captaining.
  - `skip()` cuts the victory or defeat pose short.
  - `autoplay(on)` lets the bot play in real time, sheets included.
  - `save()` and `hasSave()`.

`&fast=N` runs the battle N× faster. For example, the first battle of seed 3, fought for 20 seconds:

```bash
node game-168/dev/play.mjs fight "__bb.start(3); __bb.act({ type: 'go', i: 0 }); __bb.ff(20); return __bb.G.battle.kills" 800
```

## Assets

The art came from fal and the music and sound from ElevenLabs. How they were made, and how to remake them, is in
[art/README.md](art/README.md) and [audio/README.md](audio/README.md).
