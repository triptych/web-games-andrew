# Aetherial Genesis: dev harnesses

These are plain Node scripts, with no build step and no test framework. Run them from the repo root.

| Command | What it does |
|---|---|
| `node game-187/dev/simtest.mjs` | Runs headless in Node in about 2 seconds. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock. **data**: every class, spell, item, monster, creature, quest, artifact and petition is complete and has its art. **genesis**: painting, the thresholds, the valid biomes for each feature, Inspire, the three steps. **night**: motes, a catch for double, the dawn. **morning**: every petition kind, recruiting, boons, quests, raids, placing a new village. **battle**: turn order, every command, every spell and item, guarding, Divine Intervention, a raid lost. **lord**: the rifts, the march, the siege, all three phases and Oblivion. **save + determinism**: the same seed and commands give the same game, and a save round trip (mid-battle too) plays on identically. **bot + balance**: the bot plays whole games at three skill levels and prints the balance table. `ONLY=purity,data,genesis,night,morning,battle,lord,save,bot`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-187/dev/browsertest.mjs` | Runs in real Chromium. **desktop**: the title and the back link; New World; the narration dismissed with Enter; painting by click and by drag; planting; Inspire and Next through the three steps; catching a mote by click; N for morning. Then the 24 effects and 33 voice lines decode and the morning theme plays. A recruit by click, with the hero's spoken line. A raid fought with real keys (1, Enter, 5) to the result; Save & Quit, then Continue; the bot plays to the victory screen. **phones** (touch only, 390x844 and 844x390): taps through the title and the narration, paint by tap, catch a mote by tap, check every control is at least 44 px, tap a battle command, tap a target on the canvas, and check there is no sideways scroll. **nostorage**: the game plays with `localStorage` throwing. Any console error, page error or failed request fails the run. `ONLY=desktop,phones,nostorage`. Screenshots go to `dev/shots/bt-*.png`. |
| `node game-187/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1` and runs a snippet (`return` prints a value). Saves a screenshot to `dev/shots/name.png`. |
| `node dev/screenshots.mjs game-187` | Makes the catalogue preview (`img/previews/game-187.png`). |
| `python3 -I game-187/dev/art/export.py RAW` | Rebuilds `art/` from the raw fal renders. See [art/README.md](art/README.md). |
| `python3 -I game-187/dev/audio/process.py RAW` | Rebuilds `audio/` from the raw ElevenLabs downloads. See [audio/README.md](audio/README.md). |

The browser scripts need `playwright` and a static server on port 8187:

```bash
python3 -m http.server 8187          # repo root
```

```bash
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
```

```bash
ln -s ../../dev/node_modules game-187/dev/node_modules
```

The tests wait on game state, never on the clock, and open the game with `&fast=4`. Passing tests don't prove the screen
shows anything, so look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__ag` holds:

- `G` (the game), `mode`, `busy` (the view is animating, a dialogue is open or events are pending) and `seen` (a count of every sim event drained).
- `view`, `ui`, `audio` and `input`.
- `start(seed)`: a new world, straight into genesis, with no intro.
- `autoplay(on)`: the bot plays and dialogues dismiss themselves.
- `ff(seconds)`: runs that much sim time at once, with the bot if autoplay is on.
- `act(cmd)`: sends a command as the UI does.
- `ready(seed, lv, faith)`: a finished world on the first morning with a full party at level `lv`.
- `fight(keys, bg, kind, ref)`: starts a battle now; `kind` is `quest`, `raid` or `lord`.
- `save()`, `hasSave()` and `layout()`.

`&fast=N` runs the sim and the battle animations N times faster. It does nothing without `debug=1`.
