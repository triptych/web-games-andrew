# The Trapped Apprentice — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-169/dev/simtest.mjs` | Headless, in Node, 702 checks in about 35 s. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock. **kinds**: each of the ten puzzle kinds' rules, undo, and its solver against hand-made boards. **levels**: all 50 puzzles are solvable with the powers their floor offers and not without the power they need. **world**: five contraptions and one stair per floor, one seal per guardian (each needing an item fetched from elsewhere), every item given by one contraption and needed by another, every cipher lock reading the clue in its item, every loved gift findable. **scripts**: every scene lints, no voiced line says `{name}`, each guardian has her nights (the third offers romance), a freeing scene, a memory and 4+ chats, and every contraption has an intro and an outro. **rules**: entering, solving, hints, leaving, nights, gifts, romance, the door. **determinism**: same seed and commands → same game; a mid-game save round trip plays on identically. **bot**: whole games under many choice and romance policies, with the balance table in [game-plan.md](../game-plan.md). `ONLY=purity,kinds,levels,world,scripts,rules,determinism,bot`, `VERBOSE=1`. |
| `node game-169/dev/browsertest.mjs` | Real Chromium. **assets**: every portrait, backdrop, CG, track, effect and voice clip the scripts use exists. **desktop**: the name screen, a keyboard choice, a board solved with the mouse, the spellbook, Save & Quit → Continue, the bot to the ending, back to the title with no Continue left. **phones** (touch only, real CDP touches) at 390×844 (3×) and 844×390: taps through, controls ≥ 44 px, the 3× phone gets the 3840 backdrop, a ≥ 800 px portrait and a 3× board, no sideways scroll. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=assets,desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-169/dev/play.mjs name "js" [waitMs] [w h] [touch] [dpr]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `cd game-169/dev/levels && node check.mjs ./boards.mjs` | Solves every board in a level file, with and without each needed power. `gen.mjs` and `beamgen.mjs` search for new grid and beam boards; `bake.py` writes the chosen ones into `js/sim/data/levels.js`. |

The media pipelines are in [art/README.md](art/README.md) and [audio/README.md](audio/README.md).

The browser scripts need `playwright` and a static server on port 8169:

```bash
python3 -m http.server 8169          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-169/dev/node_modules
```

Chromium somewhere unusual? Set `PW_CHROMIUM_PATH`. The tests open the game with `&fast=N` and wait on state, never
on the clock. Passing tests don't mean the screen shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__ta`:

- `G` (the game), `mode` (`title`, or the sim's `G.mode`: `scene`, `tower`, `puzzle`, `night`, `gift`, `end`), `screen`
  (the top DOM screen), `seen` (a count of every sim event drained).
- `ui`, `board`, `stage`, `audio`: the view objects. `board.layout` is where the current board sits on screen, which
  the browser test uses to tap a hinted cell.
- `start(seed, name)` skips the title and the name screen.
- `send(cmd)` sends a command (`{ t: 'next' }`, `{ t: 'enter', id: '9a' }`, `{ t: 'p', c: … }`) exactly as a key or
  tap would.
- `auto(on, opts)`: the bot plays FAST commands a frame through the real view.
- `run(n, opts)`: n bot commands at once, quietly.
- `until(mode, n, opts)`: bot commands until `G.mode` is `mode` or the game ends.

`&fast=N` (with `debug=1`) speeds up typing, animations and the bot.
