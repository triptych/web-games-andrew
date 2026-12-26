# Bulkhead: development tools

| Tool | What it does |
|---|---|
| `simtest.mjs` | Headless checks of the simulation: purity, data, rules, 360 generated decks, every gun, refit, mod, chassis, blueprint and Alert level, the bosses, replay and saves, the bot on real decks, balance. Suites run in parallel, about 60 s. `ONLY=gen,rules`, `DECKSEEDS=200`, `SERIAL=1` |
| `browsertest.mjs` | Plays in Chromium with real keys, mouse and touch: desktop, two phones, blocked storage, every sector and both endings. `ONLY=desktop` |
| `play.mjs` | One screenshot after a snippet: `node dev/play.mjs name "js" [w h touch]` |
| `shots.mjs` | Many screenshots from one page: `node dev/shots.mjs prefix w h [touch] < lines of "name \| js"` |
| `sheet.sh` | Puts screenshots side by side in `dev/shots/sheet.png` |
| `gentest.mjs` | Prints a deck as text (`deck seed`), or times the generator (`ALL=60`, `ROLES=1`) |
| `trace.mjs` | One run, deck by deck: `seed skill upgrades(0..1) maxdeck` |
| `bottest.mjs` | `god seeds decks`, or `run runs skill campaigns firstseed` for whole campaigns |
| `bosstest.mjs` | A decently equipped bot against each boss: `seeds skill`. Prints wins and how long the fights last |
| `winrate.mjs` | How often a bot wins: `skill alert upgrades(0..1) seeds`, four at a time. `BY=1` adds what killed it |
| `wobble.mjs` | Measures Dolly's stride and how much she rocks, bobs and stutters at five walking speeds on 60 and 144 Hz screens |
| `thumbs.mjs` | Samples boss fights on three phone sizes and counts how often Dolly is under a button |
| `stuck.mjs` | Why the bot stalled on a deck: `deck seed seconds`, `AT=x,y` draws the floor round a point |
| `art/` | How the pictures were made, and `export.py`, which turns the originals into `../art` |

The browser tools need Playwright (`dev/node_modules`) and take three.js from `dev/package` when it is there.

`?debug=1` exposes `window.__bh`: `G`, `screen`, `mode`, `seen` (event counts), `start(seed)`, `goto(deck)`, `act(cmd)`, `ui(name)`, `autoplay(on, skill)`, `ff(seconds, skill)`, `hurt(n)`, `save()`. `&fast=N` runs N times the simulation per frame, `&q=low|high` sets the graphics.
