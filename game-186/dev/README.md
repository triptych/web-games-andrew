# A Witch on the Line: dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-186/dev/simtest.mjs` | Headless, in Node. **pure**: `js/sim/` never touches the DOM, storage, `Math.random` or the clock. **registry**: every id a story file names exists, every room has a picture. **hints**: following the hints finishes the story, whichever answers are picked. **points**: the best game scores exactly `MAX_SCORE`. **taps**: the whole story from `suggest(G)` alone. **captures**: twelve ways to be caught, each found, rewound and finished from. **enchanting**, **saves**, and **nonsense**: seeded random commands from deep in the story, after which the story can still be finished. `SEED=n`, `RUNS=n` (default 120). |
| `node game-186/dev/browsertest.mjs` | Real Chromium. **desktop**: boot, title, typed and numbered answers, MORE, menus, settings, Continue after a reload, SAVE and RESTORE, a capture, the whole story through the page (every place has a proper name, every sound exists). **pictures**: every scene the story shows is one colour on black, not blank, in whole dots, and doesn't flash; with reduced motion it holds still. **phones** (touch only) at 390×844, 844×390 and 360×640: chapter 1 by taps alone, controls ≥ 44 px, on screen and uncovered, dialogs keep their buttons, room to read. **nostorage**. `ONLY=desktop,pictures,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-186/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1&fast=1`, runs a snippet, screenshots to `dev/shots/name.png`. `DPR=3` for a phone's real sharpness. |
| `node game-186/dev/preview.mjs` | Writes `garden/img/games/game-186.jpg`. |
| `node game-186/dev/make-art.mjs [outdir]` | Saves the icon, Willow's avatar and her Lounge sprite from [art.html](art.html); its header lists the commands that cut the sizes. |

The browser scripts need `playwright` and a static server on port 8186:

```bash
python3 -m http.server 8186          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-186/dev/node_modules
```

## Debug hooks (`?debug=1`)

`window.__wl`: `G`, `mode` (`boot`, `title`, `play`, `over`), `seen` (a count of every sim event drained), `ui`, `view`, `audio`, `settings`, `W` (the story's registry), `start()`, `run(command)` (as if typed), `next()` (the hint's `[hint, command]`), `suggest()`, `until(test)` (plays the straight road until `test(G)` is true and shows that moment). `&fast=1` skips the boot screen and prints at once.
