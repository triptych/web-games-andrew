# Night School for Magic: dev harnesses

Plain Node scripts, no build step. Run them from the repo root.

| Command | What it does |
|---|---|
| `node game-198/dev/simtest.mjs` | Headless, about two seconds. **purity**; **story** (every script lints; every look, backdrop, picture, tune, sound and voice exists; the exam only asks what a lecture said); **rules**; **minigames** (fair and solvable over many seeds, good hands score more); **saves** (a round trip at ten different moments plays on the same); **routes** (the bot plays whole terms, reaches every ending and every scene, and prints the balance table). `ONLY=`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-198/dev/browsertest.mjs` | Real Chromium, about 45 seconds, three sections at a time: **games**, **exam**, **desktop**, **phone-portrait**, **phone-landscape** (real touches), **dialogs** (every sheet keeps its buttons on screen), **nostorage**. Fails on any console error, page error or failed request. `ONLY=desktop,exam`, `VERBOSE=1`. Screenshots in `dev/shots/`. |
| `node game-198/dev/play.mjs name "js" [WxH] [touch]` | Opens the game with `?debug=1`, runs a snippet, takes a screenshot. `--set [names...]` shoots the moments listed at the top of the file. |
| `node game-198/dev/preview.mjs` | Writes the Garden's 1200×630 picture. |
| `python3 game-198/dev/art/export.py [names]` | Raw paintings to `art/`. See [art/README.md](art/README.md). |

The browser scripts need `playwright` and a server for the repo root:

```bash
python3 -m http.server 8198
mkdir -p game-198/dev/node_modules && ln -s "$(npm root -g)/playwright" game-198/dev/node_modules/playwright
```

## Debug hooks (`?debug=1`)

`window.__ns`: `G`, `mode`, `seen` (a count of every event drained), `ui`, `vn`, `audio`, `mini`, `album()`, `send(cmd)`,
`start(seed, name)`, `until(stop, { route, hand })` (the bot plays at once until a phase name or a function of `G` is true),
`save()`, `hasSave()`. `&fast=N` runs typing and the mini-games N times faster.

The browser test also has **sound** (recordings play, a line is spoken and stopped, Auto waits, the music loops) and **nosound** (every
recording blocked). How the audio was made: [audio/README.md](audio/README.md).
