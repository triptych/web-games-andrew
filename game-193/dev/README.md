# Ink Against the Void: harnesses

Serve the repo root first: `python3 -m http.server 8193` (`BASE=` for another address). Playwright: `ln -s "$(npm root -g)/playwright" game-193/dev/node_modules/playwright`.

| Command | What it does |
|---|---|
| `node game-193/dev/simtest.mjs` | Rules, data, home, journeys, saves and whole lives by a bot, in Node. `ONLY=rules,ways,marks,voices,home` `SEEDS=6` `VERBOSE=1` |
| `node game-193/dev/browsertest.mjs` | The real page: desktop by keys and mouse, the story to the wedding, every tip and tag at seven phone sizes, two touch phones, blocked storage. the village at home, voices on their lines, every road at every echo, reloads in the middle of things. `ONLY=desktop,story,strips,village,voices,roads,reloads,phone1,phone2,nostorage` |
| `node game-193/dev/monkey.mjs` | A random player: buttons, keys, new window sizes, reloads anywhere. Fails when nothing can be pressed, nothing changes for 14 s, or the road has no way on that can be touched. `SEEDS=4` `FROM=1` `SECONDS=50` `START=late,early,both` |
| `node game-193/dev/balance.mjs` | Whole lives as a table: win rate, rounds and levels per stop. `SEEDS` `SKILL` `AWAY` `MERCY` `DIFF` `V=1` |
| `node game-193/dev/ablate.mjs` | What each layer is worth in lord and three-foe battles. `ONLY=level,marks,home,mercy,pairs,each` `N` `LIVES` |
| `node game-193/dev/roadcheck.mjs` | Whether the map's strength reading tells the truth |
| `node game-193/dev/tour.mjs [names] [w h] [touch]` | Screenshots of any screen; `python3 game-193/dev/sheet.py` puts them on one sheet |
| `node game-193/dev/strip.mjs out.jpg "tiger:krampus" "killa2:yeti:killa" "enter:nian"` | Frame strips of strokes and entrances |
| `node game-193/dev/play.mjs name "js" [ms] [w h]` | One screenshot after a snippet |
| `node game-193/dev/preview.mjs` | The share picture |

`?debug=1` puts the game on `window.__iv` (`G`, `do(cmd)`, `start(seed)`, `go()`, `home`, `road`, `bui`, `stage`); `&fast=N` speeds the shows. Art: [art/README.md](art/README.md). Sound: [audio/README.md](audio/README.md).
