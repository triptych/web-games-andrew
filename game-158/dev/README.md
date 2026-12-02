# CRYPTDOOR: dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-158/dev/simtest.mjs` | Headless, in Node (about 30 s). **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock. **data**: classes, ASCII art (3 lines, plain ASCII, fixed width), zones, chapters, epics. **rules**: the character application, fighting and growth, class roles, loot and gear, quests (story, epic, side, policy, the boss gate, the retreat), the party (add, bench, rest, auto-swap, retire, study), the Inn, options, the ending. **determinism**: same seed and commands, same game; a save round trip plays on identically. **offline**: `advance(secs)` is exactly `secs` steps, capped at 8 h, runs in milliseconds. **bot**: three skills over `SEEDS` seeds with per-step invariants, and the story finish time must sit in its band. `ONLY=purity,data,rules,determinism,offline,bot`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-158/dev/browsertest.mjs` | Real Chromium. **desktop**: the modem prompt and the handshake playing out, the application with real keys, the BBS, the Door, party, card, Inn (hire, sit out, rest, retire with a confirm), pack, quests, options, log off and back, time away (the saved time is wound back two hours), the Cloud dialog, the sound files decoded and music playing. **phones** (touch only) at 390x844 and 844x390: the same path by finger, every control at least 44 px and not covered, no line wider than the screen. **nostorage**. Fails on any console error. `ONLY=desktop,phones,hercules,nostorage`. **unlock**: the display is locked for a new character, a quest finished for real unlocks it with a toast and a log line, and an old-style save with finished quests but no record of the reward is unlocked on login. **hercules** (desktop and a touch phone): the Options > Display switch, a strictly 1-bit canvas, all 13 screens drawing, taps on canvas rows and buttons, reload persistence and the return to ASCII. Screenshots in `dev/shots/`. |
| `node game-158/dev/hgc/build_atlas.py` (as `python3 -I`) | Rebuilds `assets/hgc/atlas.png` and `atlas.json` from the generated sheets in `dev/hgc/raw/` (not in git): [hgc/README.md](hgc/README.md). |
| `ONLY=game-158 node dev/cloudtest.mjs` | The repo's cloud-save test (mock Supabase). Needs a server on 8147. |
| `node game-158/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `python3 game-158/dev/audio/process.py` | Encodes the raw ElevenLabs downloads (`dev/audio/raw/`, not in git) into `assets/audio/` ([audio/README.md](audio/README.md)). |
| `node game-158/dev/preview.mjs` | The 1200x630 preview for the Garden (`garden/img/games/game-158.jpg`). |

The browser scripts need `playwright` and a static server on port 8158:

```bash
python3 -m http.server 8158          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-158/dev/node_modules
```

The tests open the game with `&fast=20` (the clock runs 20x) and wait on state, never on the clock. Passing tests don't mean the screen
shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__cd`: `G` (the game), `S` (the UI state: screen, selection, stack), `seen` (a count of every sim event drained), `ui`, `audio`, `input`,
`settings`, `cloudUI`, `dispatch(action)`, `key(name)`, `render()`, `start({ name, cls, seed })` (skip to the Door with a ready caller),
`go(screen)`, `ff(seconds)` (run the clock ahead the way time away does), `save()`. `&fast=N` multiplies the clock; it does nothing without `debug=1`.
