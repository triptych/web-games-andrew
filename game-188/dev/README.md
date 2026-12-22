# Butterbog dev tools

Serve the repo root first: `python3 -m http.server 8188`. Playwright: `mkdir -p game-188/dev/node_modules && ln -s "$(npm root -g)/playwright" game-188/dev/node_modules/playwright`.

| Tool | What it does |
|---|---|
| `node game-188/dev/simtest.mjs` | Rules in Node: purity, roads and pictures, every rule, saves, and a bot that plays the whole year at two skills. `ONLY=purity,data,rules,village,raid,save,bot`, `SEEDS=1,5` |
| `node game-188/dev/browsertest.mjs` | Real Chromium, five flows side by side: desktop, village, phone (390x844), wide (844x390), nostorage. `ONLY=`, `BASE=` |
| `node game-188/dev/balance.mjs` | One line per raid for a bot. `SKILL=1 SEED=5 TO=34` |
| `node game-188/dev/play.mjs raid village` | Screenshots of chosen moments. `SIZE=390x844 SCALE=2 OUT=` |

Debug hooks with `?debug=1` (`&fast=N` runs N times the simulation): `__bb.G`, `__bb.act(cmd)`, `__bb.start(seed)`, `__bb.skip(n)` (the bot plays to raid n at once), `__bb.autoplay()`, `__bb.ff(seconds)`, `__bb.seen` (a count of every event), `__bb.ui`, `__bb.view`.

Art: [art/README.md](art/README.md). Sound: [audio/README.md](audio/README.md).
