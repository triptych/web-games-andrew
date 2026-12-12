# StoryCrafter — dev harnesses

Everything runs from the repo root. The browser harnesses serve the files from disk through Playwright's request
routing ([serve.mjs](serve.mjs)), so no web server is needed; set `BASE=http://127.0.0.1:8164` to test against a real
one (`python3 -m http.server 8164` in the repo root).

| Command | What it does |
|---|---|
| `node game-164/dev/simtest.mjs` | Node, no browser. **Purity**: nothing in `js/sim/` touches the DOM, the clock, `Math.random` or storage. **Content**: every tale's slots, beats, conditions, tokens, makes and quests refer to things that exist. **Rules**: placing, moving, peeling, refusals with reasons, a royal wedding versus a horse wedding, crafting, quests done once, travel gifts, spells and backfires. **Determinism** and a mid-game save round trip. **Path**: the bot wins on main quests alone, and again while chasing secret endings. **Reach**: every sticker can be got and every quest can be done. Prints the endings per tale. **Studio**: the Sticker Studio offers exactly what is unlocked, keeps every sticker on the page and its size and turn in range, copies, restacks, limits pages and stickers, its geometry round-trips, and its save loads (damaged ones too). |
| `node game-164/dev/artcheck.mjs` | Node. Every sticker, tale scene, place, map and book cover named in the data has its picture in `art/`. Prints the counts and anything missing; exits 1 if a picture is missing. |
| `node game-164/dev/browsertest.mjs` | Chromium. Desktop (1440×900): title → New Book → intro, a real mouse drag and a click-click placement, Enter tells the tale, the caption is clicked through, the result card, the spark, peeling by dragging off the page, the map, contents and album, Save & Close → Continue, then autoplay to the end and free play's sticker box. Phones (touch only) at 390×844 and 844×390: taps place stickers both ways round, tell a tale, controls ≥ 44 px, no sideways scroll. `nostorage`: localStorage throws and the game still plays. Fails on any console error, page error or failed request. Studio (1440×900 and a 390×844 touch phone): S opens it, a click and a real drag from the sheet add stickers, dragging moves, the handles turn and size, the wheel sizes or zooms, keys and toolbar, clicks pass through transparent corners, backdrops, Save PNG downloads a 1600×1000 PNG, Print shows only the page, pages, and the pages are still there reopened from the title; on the phone one finger drags and two fingers size and turn (sent as real touch points over CDP), controls ≥ 44 px, the toolbar below the page. `ONLY=desktop,studio,phones,nostorage`, `SHOTS=1` keeps screenshots in `dev/shots/`. |
| `node game-164/dev/play.mjs <name> "<js>" [waitMs] [w h] [touch]` | One screenshot after a snippet, for visual work. Separate snippets with ` ;; ` for one screenshot after each. Example: `node game-164/dev/play.mjs tale "__sc.start(1); __sc.act({t:'place',tale:'wedding',slot:'A',el:'princess'}); __sc.act({t:'place',tale:'wedding',slot:'B',el:'horse'}); __sc.play()" 2500` |
| `node game-164/dev/art/prompts.mjs`, `grab.mjs`, `export.py` | The art pipeline: see [art/README.md](art/README.md). |
| `python3 -I game-164/dev/audio/process.py RAW` | The audio pipeline: see [audio/README.md](audio/README.md). |

## Debug hooks (`?debug=1`)

`window.__sc`:

- `G`: the live game state (read it; change it only through `act`).
- `mode`: `title`, `book`, `stage` or `studio`. `top`: the id of the topmost open screen, or null.
- `seen`: a count of every sim event so far, by type.
- `start(seed = 1, intro = false)`: a new book (skips the intro by default). `cont()`: load the save.
- `act(cmd)`: send a command through the same wrapper the UI uses (sounds, toasts, saving).
- `play()`: tell the open page's tale. `back()`: close the result card.
- `autoplay(on = true, ms = 60)`: the bot plays: travels, fills pages, tells tales, skips the stage, closes screens. `autoplaying` says whether it still is.
- `book`, `stage`, `audio`, `settings`, `save()`: the live UI objects, for poking at.
- `openStudio(fromTitle = false)`: open the Sticker Studio. `studio`: the live studio: `st` (its pages), `page`, `item` (the picked sticker), `add(id, {x, y})`, `nudge({dx, dy, ds, dr, flip})`, `setBackdrop(bg)`, `toScreen(x, y)` / `toPagePt(x, y)` (canvas px ↔ page units), `handles()`, `picture()` (the PNG's canvas).
