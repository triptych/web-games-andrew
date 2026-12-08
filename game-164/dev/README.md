# StoryCrafter — dev harnesses

Everything runs from the repo root. The browser harnesses serve the files from disk through Playwright's request
routing ([serve.mjs](serve.mjs)), so no web server is needed; set `BASE=http://127.0.0.1:8164` to test against a real
one (`python3 -m http.server 8164` in the repo root).

| Command | What it does |
|---|---|
| `node game-164/dev/simtest.mjs` | Node, no browser. **Purity**: nothing in `js/sim/` touches the DOM, the clock, `Math.random` or storage. **Content**: every tale's slots, beats, conditions, tokens, makes and quests refer to things that exist. **Rules**: placing, moving, peeling, refusals with reasons, a royal wedding versus a horse wedding, crafting, quests done once, travel gifts, spells and backfires. **Determinism** and a mid-game save round trip. **Path**: the bot wins on main quests alone, and again while chasing secret endings. **Reach**: every sticker can be got and every quest can be done. Prints the endings per tale. |
| `node game-164/dev/artcheck.mjs` | Node. Every sticker, tale scene, place, map and book cover named in the data has its picture in `art/`. Prints the counts and anything missing; exits 1 if a picture is missing. |
| `node game-164/dev/browsertest.mjs` | Chromium. Desktop (1440×900): title → New Book → intro, a real mouse drag and a click-click placement, Enter tells the tale, the caption is clicked through, the result card, the spark, peeling by dragging off the page, the map, contents and album, Save & Close → Continue, then autoplay to the end and free play's sticker box. Phones (touch only) at 390×844 and 844×390: taps place stickers both ways round, tell a tale, controls ≥ 44 px, no sideways scroll. `nostorage`: localStorage throws and the game still plays. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`, `SHOTS=1` keeps screenshots in `dev/shots/`. |
| `node game-164/dev/play.mjs <name> "<js>" [waitMs] [w h] [touch]` | One screenshot after a snippet, for visual work. Separate snippets with ` ;; ` for one screenshot after each. Example: `node game-164/dev/play.mjs tale "__sc.start(1); __sc.act({t:'place',tale:'wedding',slot:'A',el:'princess'}); __sc.act({t:'place',tale:'wedding',slot:'B',el:'horse'}); __sc.play()" 2500` |
| `node game-164/dev/art/prompts.mjs`, `grab.mjs`, `export.py` | The art pipeline: see [art/README.md](art/README.md). |
| `python3 -I game-164/dev/audio/process.py RAW` | The audio pipeline: see [audio/README.md](audio/README.md). |

## Debug hooks (`?debug=1`)

`window.__sc`:

- `G`: the live game state (read it; change it only through `act`).
- `mode`: `title`, `book` or `stage`. `top`: the id of the topmost open screen, or null.
- `seen`: a count of every sim event so far, by type.
- `start(seed = 1, intro = false)`: a new book (skips the intro by default). `cont()`: load the save.
- `act(cmd)`: send a command through the same wrapper the UI uses (sounds, toasts, saving).
- `play()`: tell the open page's tale. `back()`: close the result card.
- `autoplay(on = true, ms = 60)`: the bot plays: travels, fills pages, tells tales, skips the stage, closes screens. `autoplaying` says whether it still is.
- `book`, `stage`, `audio`, `settings`, `save()`: the live UI objects, for poking at.
