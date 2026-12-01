# THRESHOLD: dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-155/dev/simtest.mjs` | Headless, in Node. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock. **data**: 42 souls used exactly once across nine shifts, every lie comes with a tell that points at the question that exposes it, every shift has clean and faulty souls and meetable quests, the careful clerk's plan proves every fault, nothing before the climb gives away who the player is, every portrait, backdrop and sound file exists. **rules**: asking and its wick cost, the one-wick-per-waiting-soul reserve, decisions and unrest, quests, failing and retrying a shift, coins, the chain and its powers, the Rally. **solvability**: the bot clears all nine shifts with no mistake and restores the river; a clerk who admits everyone fails by shift 3; with no coins taken the Rally is still winnable. **determinism**: same seed and commands give the same game; a save round trip mid-shift plays on identically. **bot**: four skill levels over `SEEDS` seeds with invariants at every command, and a balance table. `ONLY=purity,data,rules,solvability,determinism,bot`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-155/dev/browsertest.mjs` | Real Chromium. **desktop**: boot with no errors; the 42 portraits and 4 backdrops decode; the first click wakes audio, 14 effects decode and the desk music plays; New Game → brief → Begin; real keys ask and pause; Space presses Resume; Escape closes Settings from a focused slider; the Desk; shift one decided with real clicks; a coin is asked for; the chain is strained and a memory returns; Save & Quit → Continue; the climb (the reveal), the Rally with real buttons, the ending music, back to the title. **phones** (touch only, real CDP touches) at 390×844 and 844×390: taps through the menus and a decision, controls ≥ 44 px and on screen, nothing over the HUD buttons, the pinned foot of the brief and of a long Desk reachable at its scroll end, the art and panel never overlap. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-155/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `python3 -I game-155/dev/art/export.py RAW` | Cuts the generated sheets into `art/` (see [art/README.md](art/README.md)). |
| `sh game-155/dev/audio-process.sh RAW` | Encodes the generated music and effects into `audio/` (needs ffmpeg). |

The browser scripts need `playwright` and a static server on port 8155:

```bash
python3 -m http.server 8155          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-155/dev/node_modules
```

Chromium somewhere unusual? Set `PW_CHROMIUM_PATH`. There is no WebGL in this game, so SwiftShader is not needed; `&fast=N` only runs the view's animations N times faster.

## Debug hooks (`?debug=1`)

`window.__th`: `G` (the game), `mode` (`title` or `play`), `ready` (all art decoded), `seen` (a count of every sim event drained), `view`, `ui`, `audio`, `input`, `start(seed)` (skips the title), `cmd(command)` (the real path: sim, then render, events, save), `step(n)` and `until(pred, max)` (take commands from the bot through that same path; they discard unread memory cards), `bot(opts)`, `save()`, `hasSave()`.

The bot (`js/sim/bot.js`) takes `{ skill, coin, chain, seed }`: skill 1 asks what the edicts and the tells point at and stops once a fault is proved; lower skills skip each wanted question with probability `1 - skill`; skill 0 admits everyone.
