# Lucky Tilt: dev harnesses

Plain Node, no build step. Run from the repo root. The browser scripts serve the repo from disk themselves, so no server is needed.

| Command | What it does |
|---|---|
| `node game-197/dev/simtest.mjs` | The rules in Node, about 3 s. Purity and machine data, matches and specials, every gadget, every toy, the ball (stays on the table, drains, flippers, skill shot, tilt), endings and the match, wizard mode and the daily twists, lit shots, saving mid-run, determinism and save round trips, and the bot on all ten machines. `ONLY=rules,ball`, `SEEDS=20`, `VERBOSE=1` |
| `node game-197/dev/bal.mjs` | The balance table: wins, swaps used, score spread, ball runs, at three skills. `ONLY=koi SEEDS=40` |
| `node game-197/dev/browsertest.mjs` | Real Chromium. **desktop** (mouse and keys through a whole machine, results, unlock, reload), **field** (what players met: flicker, a cut backglass, slow machines, a bad line), **runs** (nothing freezes a ball), **shop** (prize counter, daily machine, B side, wizard mode), **machines** (the bot plays all ten and the picture must match the board token for token), **phones** (touch only, both ways up), **nostorage**. The sections are independent: run each with `ONLY=` in parallel to finish in under two minutes |
| `node game-197/dev/play.mjs name "js" [wait] [w h] [touch]` | A picture after a snippet. `SHOTS=4 EVERY=300` for a series, `TOYS=1` for the toy gallery |
| `node game-197/dev/film.mjs name w h no "setup" "step" ...` | A strip of pictures with the clock moved by hand, for effects half way through |
| `node game-197/dev/preview.mjs` | The launcher and share picture |
| `python3 game-197/dev/art/export.py <raw>` | fal paintings → `art/`. Prompts in [art/prompts.json](art/prompts.json) |
| `python3 game-197/dev/art/plastic.py <png>` | The art in the boards' gaps → `art/plastic/` |
| `python3 game-197/dev/art/toys.py <glb> <cut>` | The animatronics' meshes and pictures → `art/toys/`, `art/toppers/` |
| `bash game-197/dev/audio/process.sh <voice> <sfx>` | The announcer takes → `audio/voice/`, sound effects → `audio/sfx/` ([sfx.json](audio/sfx.json)) |

They need `playwright` and three.js: see [dev/README.md](../../dev/README.md) (`dev/node_modules`, `dev/package`).

## Debug hooks (`?debug=1`)

`window.__lt`: `G`, `mode`, `busy`, `seen`, `view`, `audio`, `start(id, seed)`, `settle()` (show the board as it is now), `ff(n)`, `autoplay(on)`, `best()`, `moves()`, `act(command)`, `at(cell)` and `hub(n)` (screen positions), `open(n)`.
`halt()` stops the clock, `tick(seconds)` moves it by hand and draws only the last frame, `calm()` runs until the show is over. Under SwiftShader that is the only way to photograph an effect half way through. `&fast=N` speeds up the ball, `&q=low` drops the post-processing.

## Art and voice

All from fal. Images: `fal-ai/nano-banana-2` at 1K, one backglass, one playfield and one sheet of six icons a machine, plus the room and the icon. Voice: `elevenlabs/tts/eleven-v4`, voice Brian, two takes with `[long pause]` between lines, cut by the character timestamps that come back with `timestamps: true`.
