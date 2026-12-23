# CLAIM ALL dev tools

Serve the repo root first: `python3 -m http.server 8189`. Playwright: `ln -s "$(npm root -g)" game-189/dev/node_modules`.

| Tool | What it does |
|---|---|
| `node game-189/dev/simtest.mjs` | Rules in Node, about 10 seconds: purity, tables and pictures, every command, days and clocks, red dots, printed odds against 20,000 real draws, saves, and a bot at three levels of attention. `ONLY=purity,data,rules,time,claims,odds,save,bot`, `VERBOSE=1` prints the balance table |
| `node game-189/dev/browsertest.mjs` | Real Chromium, eight flows, about 40 seconds: first, toys, days, phone (390x844), small (360x640), wide (844x390), nostorage, calm. `ONLY=`, `BASE=` |
| `node game-189/dev/play.mjs out.png "js" "js"` | A screenshot after each snippet. `W=390 H=844 LV=20 MS=700` |

Debug hooks with `?debug=1`: `__ca.G`, `__ca.run(cmd)`, `__ca.level(n)`, `__ca.give({ gems: 500 })`, `__ca.skip(ms, away)` moves the clock, `__ca.openSheet(id)`, `__ca.close('sheet')`, `__ca.speed.k` speeds the machines up, `__ca.autoplay()`, `__ca.seen` counts events, `__ca.S` and `__ca.D` are the rules and tables.

Art: [art/README.md](art/README.md). All sound is made in `js/audio.js`.
