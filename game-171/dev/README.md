# ONE MORE SPIN — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-171/dev/simtest.mjs` | Headless, in Node. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock. **rules**: the strips, paylines and wilds, stakes, letters only on played cells, curses, holds, collect and gamble (and its cap), rescue when broke, unrest and every haunting, memories in order, the final choice and both endings, the story data and that every art and voice file it names exists. **determinism**: same seed and commands → same game; a save round trip mid-game plays on identically; every event carries a snapshot of the counters, and the last one of a command matches the game. **bot**: bots at several skills and greeds play the whole story on `SEEDS` seeds with invariants; the base return is 87.2 % at every stake; the balance table is printed with asserted bands. `ONLY=purity,rules,determinism,bot`, `SEEDS=n` (default 12), `VERBOSE=1`. |
| `node game-171/dev/browsertest.mjs` | Real Chromium. **desktop**: title and back link, Drop a Coin, Space spins and a second Space only hurries, the HUD waits for the reels, the stake keys, a click on the lever, a win → Collect/Heads/Tails and a flip, holds by key and click (held reels stay), an armed haunting and a haunted spin, a memory page (Space does not spin under it), pause and Settings over it closed by Escape from a slider, Save & Quit → Continue, the logbook rereads a memory, the walk-away ending, the bound ending, the 43 ElevenLabs clips decode and the music plays. **phones** (touch only) at 390×844 and 844×390: taps on Drop a Coin, SPIN, −, HOLD, Collect, a memory's button and ❚❚; every control ≥ 44 px, on screen and on top; the machine fits between the HUD and the dock; the pause screen survives the lift. **nostorage**: plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-171/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `node game-171/dev/preview.mjs` | The garden preview (`garden/img/games/game-171.jpg`): the machine mid-haunting, with a win on the lines. |
| `python3 -I game-171/dev/art/export.py RAW` | Raw ElevenLabs image renders → `art/*.webp` (see [art/README.md](art/README.md)). |
| `python3 -I game-171/dev/audio/process.py RAW` | Raw ElevenLabs audio → `audio/*.mp3`, voice takes split into lines (see [audio/README.md](audio/README.md)). |

The browser scripts need `playwright` and a static server on port 8171:

```bash
python3 -m http.server 8171          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-171/dev/node_modules
```

Chromium somewhere unusual? Set `PW_CHROMIUM_PATH`.

The tests open the game with `&fast=4` (the reels and the playback run four times as fast) and wait on state, never on
the clock. A real spin can fill the letters and open a memory page at any time; the tests' `idle()` folds it away as a
player would. Passing tests don't mean the screen shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__oms`: `G` (the game), `D` (the display state: the counters as of the event playing now), `mode`
(title / play / over), `blocking` (the story page the playback waits on), `queue` (the events still to play), `seen` (a
count of every sim event drained), `view`, `ui`, `audio`, `input`, `start(seed)`, `act(cmd)` (a command, as the player
sends it: ignored while busy), `story(cmd)` (read / choose on a story page), `busy()`, `instant(on)` (play events back
with no waiting), `autoplay(on, opts)` (a bot plays the real game), `ff(n, botOpts, stop)` (n bot commands at once,
played back instantly, story pages answered by the bot; stops early when `stop(G)` is true), `save()`, `hasSave()`,
`profile()`. `&fast=N` (1–20) speeds the reels and the playback; it does nothing without `debug=1`.
